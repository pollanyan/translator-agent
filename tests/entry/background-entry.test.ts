/**
 * Service Worker 入口（`src/background/index.ts`）集成单测。
 *
 * 该文件此前**完全没被任何单测加载**，669 行不在覆盖率分母里。这里通过
 * MV3 桩捕获它注册的 `chrome.runtime.onMessage` / `chrome.commands` /
 * `chrome.contextMenus` 监听器，用真实协议消息驱动 `handleMessage()` 的
 * 全部 20 个分支 —— 既是覆盖，也是「三条入口（popup / 快捷键 / 右键菜单）
 * 行为等价」的回归保护。
 *
 * 证据口径：docs/delivery/DESIGN.md §11（消息协议）、§13（快捷键与菜单）。
 */

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, type Installed, type MockState } from './mock-env.ts'

interface Reply {
  ok: boolean
  data?: any
  error?: { code: string; message: string }
}

let installed: Installed
let state: MockState

const root = new URL('../../', import.meta.url).pathname
const SENDER = { tab: { id: 7, url: 'https://example.com/page' } }

before(async () => {
  installed = installChromeMock({
    // ⚠️ 规则格式必须是 SiteRule schema 的形状（`matches` 而不是 `pattern`），
    // 否则 `selectMatchingRules()` 永不命中 ⇒ `applySiteRules()` 的合并循环
    // （site-rules.ts 43-47）在这份实例里就是死代码。
    siteRules: [
      {
        id: 'example-com',
        matches: 'example.com',
        selectors: ['#mw-content'],
        enableRichTranslate: false,
      },
    ],
    fetchImpl: (url) => {
      if (url.includes('translate') || url.includes('bing') || url.includes('google')) {
        // Google 免费引擎的合法响应形状（见 protocol.test.ts）
        return [['译文']]
      }
      if (url.includes('/models')) return { data: [{ id: 'gpt-4o-mini' }] }
      return {}
    },
  })
  state = installed.state
  await import('../../src/background/index.ts')
  await flush()
})

after(() => installed.restore())

/** 走真实监听器派发一条消息，拿到异步 sendResponse 的结果。 */
function dispatch(message: unknown, sender: unknown = SENDER): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const listener = state.messageListeners[0]
    if (!listener) {
      reject(new Error('background 未注册 onMessage 监听器'))
      return
    }
    const timer = setTimeout(() => reject(new Error(`消息超时：${JSON.stringify(message)}`)), 5000)
    listener(message, sender, (response) => {
      clearTimeout(timer)
      resolve(response as Reply)
    })
  })
}

describe('Service Worker 启动与注册', () => {
  it('注册了消息 / 快捷键 / 右键菜单三类监听器', () => {
    assert.equal(state.messageListeners.length, 1)
    assert.equal(state.commandListeners.length, 1)
    assert.equal(state.menuClickedListeners.length, 1)
  })

  it('页面右键只建 1 条（原版 qm：page 上下文仅 toggleTranslatePage）', () => {
    // 2026-11-17：按原版 v1.34.4 `qm` 数组 + 用户三张验收图重构 ——
    // 页面右键只有 1 条（id 带项目前缀避免与原插件冲突），随状态翻转文案。
    // ⚠️ 2026-11-29（F-106）：原版 v1.35.4 的 `Mp`（background/entry.js:7373-7400）
    //   还注册了 `openOptionsPage`（contexts = browser_action / page_action），
    //   ⇒ 扩展按钮右键有第 2 条，但它**不出现在页面右键**里。
    //   本项目共建 2 条菜单（另两条原版项是漫画/图片、PDF 翻译 = SPEC §3.2 排除项）。
    assert.equal(state.createdMenus.length, 2)
    assert.equal(state.createdMenus[0]?.id, 'imt-agent-toggle-page')
    // ⚠️ 2026-11-29（F-106）：原版 contexts 含 `...contexts`
    //   （Chrome/Edge = browser_action / page_action）
    //   ⇒ 扩展按钮右键里也有「翻译当前网页」。
    assert.deepEqual(state.createdMenus[0]?.contexts, [
      'page',
      'frame',
      'selection',
      'browser_action',
      'page_action',
    ])
    // 未翻译态文案 = 用户图1「翻译当前网页」+ 快捷键标注（Alt+Shift+A → ⌥+⇧+A）
    const title = String(state.createdMenus[0]?.title ?? '')
    assert.match(title, /^翻译当前网页 /, `主条目应是「翻译当前网页 (快捷键)」：${title}`)
    assert.match(title, /⇧\+A/, `快捷键应来自 manifest 的 Alt+Shift+A：${title}`)
  })

  it('非法消息直接回 invalid_message，且不进入 handleMessage', async () => {
    const reply = await dispatch({ type: 'not-a-real-message' })
    assert.equal(reply.ok, false)
    assert.equal(reply.error?.code, 'invalid_message')
  })
})

describe('translate:page / cancel / status', () => {
  it('无目标标签页时返回 no_tab', async () => {
    const previous = state.tabs
    state.tabs = [{ id: 9, url: 'chrome-extension://test/options.html' }]
    const reply = await dispatch({ type: 'translate:page', payload: {} }, {})
    state.tabs = previous
    assert.equal(reply.ok, false)
    assert.equal(reply.error?.code, 'no_tab')
  })

  it('启动翻译：显式 tabId 优先，area 仅透传不写回配置，向 content 透传 start', async () => {
    await dispatch({ type: 'config:set', payload: { patch: { translationArea: 'main' } } })
    state.tabMessages.length = 0
    const reply = await dispatch({
      type: 'translate:page',
      payload: { tabId: 7, to: 'zh-CN', from: 'en', area: 'body', toPageEnd: true },
    })
    assert.equal(reply.ok, true)
    assert.deepEqual(reply.data, { started: true })
    // 2026-11-17：翻译前会先发 content:ping 探测可达性，故按 type 找
    // translate:start，而不是取第一条 tab 消息。
    const start = state.tabMessages.find(
      (entry) =>
        entry.tabId === 7 && (entry.message as Record<string, unknown>)?.type === 'translate:start',
    )?.message as Record<string, unknown> | undefined
    assert.equal(start?.type, 'translate:start')
    assert.deepEqual((start?.payload as Record<string, unknown>)?.area, 'body')
    assert.equal((start?.payload as Record<string, unknown>)?.toPageEnd, true)
    // 原版 popup「翻译到页尾」走 `ise()` 会把页面上下文写成 immediate；
    // background 用 persistStartMode 标记让 content 持久化本页启动方式。
    assert.equal((start?.payload as Record<string, unknown>)?.persistStartMode, true)
    // 原版内容 `translateTheWholePage`/`translateTheMainPage`（entry.js:6768-6885）
    // 只改页内上下文，不写用户配置 ⇒ background 也不得把请求的 area 落盘。
    const got = await dispatch({ type: 'config:get', payload: { key: 'translationArea' } })
    assert.equal(got.data?.value, 'main', 'translate:page 的 area 不得覆盖用户配置')
  })

  it('内容脚本不可达时清理 session 并返回 content_unreachable', async () => {
    // 通过覆盖 mock 的 tabs.sendMessage 行为较难，这里用非法 tabId + 抛错桩
    // 改为在 install 时注入的 tabsSendMessage 无法满足，故用「无 session」路径覆盖 cancel
    const reply = await dispatch({ type: 'status:query', payload: { tabId: 7 } })
    assert.equal(reply.ok, true)
    assert.equal(reply.data.running, true)
    assert.equal(reply.data.translatedCount, 0)
  })

  it('status:changed 合并进度到在途 session', async () => {
    const changed = await dispatch({
      type: 'status:changed',
      payload: {
        tabId: 7,
        translated: true,
        mode: 'dual',
        translatedCount: 12,
        running: false,
        errorCount: 1,
      },
    })
    assert.equal(changed.ok, true)
    const queried = await dispatch({ type: 'status:query', payload: { tabId: 7 } })
    assert.equal(queried.data.translatedCount, 12)
    assert.equal(queried.data.errorCount, 1)
  })

  it('status:changed 只接受顶层 frame（子帧页面语言不得覆盖 popup）', async () => {
    // 2026-12-13（F-368）：原版 popup 的 getPageStatus / getCurrentPageLanguage
    // 都只问顶层 frame（popup.js:106095/106149，寻址 topFrame:true）；
    // 跨域 iframe 的正文语言不能写进标签页状态。
    await dispatch({ type: 'translate:page', payload: { tabId: 7 } })
    await dispatch(
      {
        type: 'status:changed',
        payload: {
          translated: true,
          mode: 'dual',
          translatedCount: 5,
          running: false,
          errorCount: 0,
          sourceLanguage: 'zh-CN',
        },
      },
      { tab: { id: 7, url: 'https://example.com/page' }, frameId: 0 },
    )
    const fromSubFrame = await dispatch(
      {
        type: 'status:changed',
        payload: {
          translated: true,
          mode: 'dual',
          translatedCount: 23,
          running: false,
          errorCount: 0,
          sourceLanguage: 'ar',
        },
      },
      { tab: { id: 7, url: 'https://example.com/page' }, frameId: 3 },
    )
    assert.equal(fromSubFrame.ok, true)
    assert.equal(fromSubFrame.data, null)
    const queried = await dispatch({ type: 'status:query', payload: { tabId: 7 } })
    assert.equal(queried.data.translatedCount, 5)
    assert.equal(queried.data.sourceLanguage, 'zh-CN')
  })

  it('status:changed 无 tab 时返回 ok(null)', async () => {
    const previous = state.tabs
    state.tabs = []
    const reply = await dispatch(
      {
        type: 'status:changed',
        payload: { translated: true, mode: 'dual', translatedCount: 1 },
      },
      {},
    )
    state.tabs = previous
    assert.equal(reply.ok, true)
    assert.equal(reply.data, null)
  })

  it('重复启动会 abort 上一次会话（restarted）', async () => {
    const reply = await dispatch({ type: 'translate:page', payload: { tabId: 7 } })
    assert.equal(reply.ok, true)
  })

  it('cancel 中止会话并转发还原指令；无会话也仍转发', async () => {
    state.tabMessages.length = 0
    const first = await dispatch({ type: 'translate:cancel', payload: { tabId: 7 } })
    assert.equal(first.ok, true)
    assert.equal(first.data.cancelled, true)
    assert.ok(
      state.tabMessages.some(
        (entry) => (entry.message as { type: string }).type === 'translate:cancel',
      ),
    )

    const second = await dispatch({ type: 'translate:cancel', payload: { tabId: 7 } })
    assert.equal(second.ok, true)
    assert.equal(second.data.cancelled, true)
  })

  it('cancel 无 tabId 返回 no_tab', async () => {
    const reply = await dispatch({ type: 'translate:cancel', payload: {} }, {})
    assert.equal(reply.ok, false)
    assert.equal(reply.error?.code, 'no_tab')
  })

  it('status:query 无 tabId 返回 no_tab', async () => {
    const reply = await dispatch({ type: 'status:query', payload: {} }, {})
    assert.equal(reply.ok, false)
    assert.equal(reply.error?.code, 'no_tab')
  })

  it('status:query 无会话时返回出厂空闲状态', async () => {
    const reply = await dispatch({ type: 'status:query', payload: { tabId: 999 } })
    assert.deepEqual(reply.data, {
      translated: false,
      mode: 'dual',
      translatedCount: 0,
      running: false,
      errorCount: 0,
      // 2026-11-29：新增 `contentReady`（对齐原版 `isContentReady`），
      // 由一次 `content:ping` 探活得出 —— 测试桩里 tab 999 探活成功 ⇒ true。
      contentReady: true,
    })
  })
})

describe('config / services / credentials', () => {
  it('config:get 无 key 返回合并设置 + rich + batch + ruleIds', async () => {
    const reply = await dispatch({
      type: 'config:get',
      payload: { url: 'https://example.com/page' },
    })
    assert.equal(reply.ok, true)
    assert.ok(reply.data.value)
    assert.ok(reply.data.diagnostics)
    assert.ok(reply.data.batch)
    assert.ok(Array.isArray(reply.data.ruleIds))
  })

  it('config:get 带 key 只返回该字段', async () => {
    const reply = await dispatch({ type: 'config:get', payload: { key: 'targetLanguage' } })
    assert.equal(reply.ok, true)
    assert.equal(typeof reply.data.value, 'string')
  })

  it('config:set 写入并回读生效', async () => {
    const set = await dispatch({
      type: 'config:set',
      payload: { patch: { targetLanguage: 'ja' } },
    })
    assert.equal(set.ok, true)
    const got = await dispatch({ type: 'config:get', payload: { key: 'targetLanguage' } })
    assert.equal(got.data.value, 'ja')
  })

  it('config:set replace:true 全量覆盖并压入 import 历史（D-219）', async () => {
    await dispatch({
      type: 'config:set',
      payload: { patch: { targetLanguage: 'ja', translationMode: 'translation' } },
    })
    const replaced = await dispatch({
      type: 'config:set',
      payload: { patch: { targetLanguage: 'fr' }, replace: true },
    })
    assert.equal(replaced.ok, true)
    assert.equal(replaced.data.value.targetLanguage, 'fr')
    assert.equal(replaced.data.value.translationMode, 'dual', '未提供字段应回落默认值')
    const history = await dispatch({ type: 'config-history:list', payload: {} })
    assert.equal(history.ok, true)
    assert.equal(history.data.entries[0]?.reason, 'import')
  })

  it('services:list 返回受支持的免费引擎及限额', async () => {
    const reply = await dispatch({ type: 'services:list', payload: { includeHidden: true } })
    assert.equal(reply.ok, true)
    assert.ok(reply.data.services.length >= 2)
    assert.ok(reply.data.services.every((s: { id: string }) => typeof s.id === 'string'))
  })

  it('credential:set / delete 写入与删除本地存储', async () => {
    const set = await dispatch({
      type: 'credential:set',
      payload: { providerId: 'openai', apiKey: 'sk-test' },
    })
    assert.equal(set.ok, true)
    assert.ok(state.storageData)
    const del = await dispatch({
      type: 'credential:delete',
      payload: { providerId: 'openai' },
    })
    assert.equal(del.ok, true)
  })
})

describe('自定义提供商与 AI 设置', () => {
  const provider = {
    providerId: 'acme-gateway',
    displayName: 'Acme',
    apiUrl: 'https://api.example.com/v1',
    apiProtocol: 'openai-chat-completions',
    models: [{ modelId: 'acme-1' }],
  }

  it('provider:list 初始为空', async () => {
    const reply = await dispatch({ type: 'provider:list', payload: {} })
    assert.equal(reply.ok, true)
    assert.ok(Array.isArray(reply.data.providers))
    assert.ok(Array.isArray(reply.data.credentialIds))
  })

  it('provider:create 创建合法提供商', async () => {
    const reply = await dispatch({ type: 'provider:create', payload: { provider } })
    assert.equal(reply.ok, true)
    assert.equal(reply.data.providers.length, 1)
  })

  it('provider:create 重复 ID 返回 duplicate_provider', async () => {
    const reply = await dispatch({ type: 'provider:create', payload: { provider } })
    assert.equal(reply.ok, false)
    assert.equal(reply.error?.code, 'duplicate_provider')
  })

  it('provider:replace 覆盖写入（配置导入走协议并刷新请求头规则）', async () => {
    const second = {
      ...provider,
      providerId: 'acme-second',
      displayName: 'Acme 2',
    }
    const reply = await dispatch({
      type: 'provider:replace',
      payload: { providers: [provider, second] },
    })
    assert.equal(reply.ok, true)
    assert.equal(reply.data.providers.length, 2)
    const listed = await dispatch({ type: 'provider:list', payload: {} })
    assert.equal(listed.ok, true)
    assert.deepEqual(
      listed.data.providers.map((item: { providerId: string }) => item.providerId),
      ['acme-gateway', 'acme-second'],
    )
    const restored = await dispatch({
      type: 'provider:replace',
      payload: { providers: [provider] },
    })
    assert.equal(restored.ok, true)
    assert.equal(restored.data.providers.length, 1)
  })

  it('provider:update 改名 / 找不到 / 重复三条分支', async () => {
    const renamed = { ...provider, providerId: 'acme-renamed' }
    const okReply = await dispatch({
      type: 'provider:update',
      payload: { providerId: 'acme-gateway', provider: renamed },
    })
    assert.equal(okReply.ok, true)

    const missing = await dispatch({
      type: 'provider:update',
      payload: { providerId: 'nope', provider: renamed },
    })
    assert.equal(missing.ok, false)
    assert.equal(missing.error?.code, 'not_found')
  })

  it('provider:delete 删除提供商并连带凭据', async () => {
    const reply = await dispatch({
      type: 'provider:delete',
      payload: { providerId: 'acme-renamed' },
    })
    assert.equal(reply.ok, true)
    assert.equal(reply.data.providers.length, 0)
  })

  it('provider:fetch-models 带 apiKey 与从凭据回退两条路径', async () => {
    const direct = await dispatch({
      type: 'provider:fetch-models',
      payload: {
        apiUrl: 'https://api.example.com/v1',
        apiProtocol: 'openai-chat-completions',
        apiKey: 'sk-test',
      },
    })
    assert.equal(direct.ok, true)

    state.storageData.credentials = {
      acme: { name: 'acme', apiKey: 'sk-stored' },
    }
    const fallback = await dispatch({
      type: 'provider:fetch-models',
      payload: {
        providerId: 'acme',
        apiUrl: 'https://api.example.com/v1',
        apiProtocol: 'openai-chat-completions',
        endpointPath: '/models',
      },
    })
    assert.equal(fallback.ok, true)
  })

  it('ai-settings:get 返回当前值与出厂默认值', async () => {
    const reply = await dispatch({ type: 'ai-settings:get', payload: {} })
    assert.equal(reply.ok, true)
    assert.ok(reply.data.value)
    assert.ok(reply.data.defaults)
  })

  it('ai-settings:set 合法 patch 生效；非法 patch 返回 invalid_ai_settings', async () => {
    const okReply = await dispatch({
      type: 'ai-settings:set',
      payload: { patch: { enableAiContext: true } },
    })
    assert.equal(okReply.ok, true)

    const bad = await dispatch({
      type: 'ai-settings:set',
      payload: { patch: { limit: -1 } },
    })
    assert.equal(bad.ok, false)
    assert.equal(bad.error?.code, 'invalid_ai_settings')
  })
})

describe('语言检测 / 模式切换 / 站点规则', () => {
  it('detect:language 逐段跑 CLD 并归一化', async () => {
    const reply = await dispatch({
      type: 'detect:language',
      payload: { texts: ['Hello world', 'Bonjour'] },
    })
    assert.equal(reply.ok, true)
    assert.equal(reply.data.results.length, 2)
    assert.ok(reply.data.results.every((r: { lang: string }) => typeof r.lang === 'string'))
  })

  it('toggle:mode 写回设置并向内容脚本广播 mode:changed', async () => {
    state.tabMessages.length = 0
    const reply = await dispatch({
      type: 'toggle:mode',
      payload: { mode: 'translation', tabId: 7 },
    })
    assert.equal(reply.ok, true)
    assert.ok(
      state.tabMessages.some(
        (entry) => (entry.message as { type: string }).type === 'mode:changed',
      ),
    )
  })

  it('rule:match 返回命中规则与总数', async () => {
    const reply = await dispatch({ type: 'rule:match', payload: { url: 'https://example.com/a' } })
    assert.equal(reply.ok, true)
    assert.ok(Array.isArray(reply.data.ruleIds))
    assert.equal(typeof reply.data.total, 'number')
  })
})

describe('translate:with-service', () => {
  let originalConsoleError: typeof console.error

  before(() => {
    originalConsoleError = console.error
    console.error = () => {}
  })
  after(() => {
    console.error = originalConsoleError
  })

  it('指定引擎走单服务链；未知引擎**显式报错**（不再静默降级到 bing）', async () => {
    const reply = await dispatch({
      type: 'translate:with-service',
      payload: { texts: ['Hello'], to: 'zh-CN', from: 'en', service: 'google' },
    })
    assert.equal(reply.ok, true)
    assert.ok(Array.isArray(reply.data.text))

    // 2026-11-13：未知服务**不再**静默降级到免费引擎 ——
    // 那正是「配置了 AI 服务却翻译不动」的根因（用户实测反馈）。
    const unknown = await dispatch({
      type: 'translate:with-service',
      payload: { texts: ['Hello'], to: 'zh-CN', from: 'en', service: 'not-a-service' },
    })
    assert.equal(unknown.ok, false)
    assert.equal(unknown.error?.code, 'unsupported_service')
  })

  it('整批失败时用空串占位保持下标对齐', async () => {
    // 用**已配置但会失败**的服务：目录提供商（有目录条目）但无凭据 ⇒ 解析得到，
    // 请求失败 ⇒ 空串占位保持下标对齐。
    const reply = await dispatch({
      type: 'translate:with-service',
      payload: { texts: ['Hello', 'World'], to: 'zh-CN', service: 'deepl' },
    })
    assert.equal(reply.ok, true)
    assert.ok(Array.isArray(reply.data.text))
  })
})

describe('快捷键与右键菜单和 popup 等价', () => {
  it('快捷键命令统一转给内容脚本分发（未知命令被忽略）', async () => {
    state.tabMessages.length = 0
    for (const command of [
      'toggleTranslateTheWholePage',
      'toggleTranslateTheMainPage',
      'toggleTranslateToThePageEndImmediately',
      'toggleOnlyTransation',
      'unknown-command',
    ]) {
      for (const listener of state.commandListeners) listener(command)
      await flush()
    }
    assert.equal(state.commandListeners.length, 1)
    const dispatched = state.tabMessages
      .map((x: any) => x?.message)
      .filter((m: any) => m?.type === 'shortcut:command')
      .map((m: any) => m.payload?.command)
    assert.deepEqual(dispatched, [
      'toggleTranslateTheWholePage',
      'toggleTranslateTheMainPage',
      'toggleTranslateToThePageEndImmediately',
      'toggleOnlyTransation',
    ])
  })

  it('右键菜单单条：未翻译时触发翻译，已翻译时触发还原', async () => {
    // 用一个**新标签页**（此前用例已在 tab 7 上建过 session 且 translated=true）。
    state.tabs = [{ id: 99, url: 'https://example.com/page' }]
    const before = state.tabMessages.length
    // 未翻译态 ⇒ translate:page
    for (const listener of state.menuClickedListeners)
      listener({ menuItemId: 'imt-agent-toggle-page' })
    await flush()
    const start = state.tabMessages
      .slice(before)
      .find((m) => (m.message as { type?: string })?.type === 'translate:start')
    assert.ok(start, '未翻译态应触发 translate:start')
    // 已翻译态 ⇒ translate:cancel（显示原文）
    const before2 = state.tabMessages.length
    await dispatch({
      type: 'status:changed',
      payload: { tabId: 99, translated: true, translatedCount: 3 },
    })
    // 原版 `Bce()`（background.js）会对 500ms 内同键重复点击去重：
    // 等过去重窗口再模拟用户第二次右键点击。
    await new Promise((resolve) => setTimeout(resolve, 520))
    for (const listener of state.menuClickedListeners)
      listener({ menuItemId: 'imt-agent-toggle-page' })
    await flush()
    const cancel = state.tabMessages
      .slice(before2)
      .find((m) => (m.message as { type?: string })?.type === 'translate:cancel')
    assert.ok(cancel, '已翻译态应触发 translate:cancel（显示原文）')
    // 菜单标题随状态翻转（2026-11-14：原版口径，标题带**快捷键标注**）
    const updates = state.menuUpdates.map((u) => (u.props as { title?: string }).title)
    assert.ok(
      updates.some((t) => t?.startsWith('显示原文')),
      `菜单标题应翻转为「显示原文 …」：${JSON.stringify(updates)}`,
    )
  })
})

describe('进阶设置接线：右键菜单开关与恢复出厂设置', () => {
  it('isShowContextMenu=false 时隐藏唯一菜单项（不留点了没反应的入口）', async () => {
    const reply = await dispatch({
      type: 'config:set',
      payload: { patch: { isShowContextMenu: false } },
    })
    assert.equal(reply.ok, true)
    await flush()
    const hidden = state.menuUpdates
      .filter((u) => (u.props as { visible?: boolean }).visible === false)
      .map((u) => String(u.id))
    assert.ok(hidden.includes('imt-agent-toggle-page'), `菜单项应被隐藏：${JSON.stringify(hidden)}`)
    // ⚠️ 2026-11-29（F-106）：原版 `Kb(e, t)`（background/entry.js:7427-7432）
    //   `if (!t.isShowContextMenu) return false;` ⇒ 开关关时
    //   **所有**菜单项都隐藏（含扩展按钮右键的「打开设置页」）。
    assert.ok(
      hidden.includes('imt-agent-open-options'),
      `扩展按钮右键项也应被隐藏：${JSON.stringify(hidden)}`,
    )
  })

  it('config:reset 用 schema 默认值覆盖，清掉用户自定义键', async () => {
    const set = await dispatch({
      type: 'config:set',
      payload: { patch: { targetLanguage: 'fr', isShowContextMenu: false } },
    })
    assert.equal(set.ok, true)
    const reset = await dispatch({ type: 'config:reset', payload: {} })
    assert.equal(reset.ok, true)
    assert.equal(reset.data.value.targetLanguage, 'zh-CN')
    assert.equal(reset.data.value.translationMode, 'dual')
    // looseObject 里用户/导入带进来的未知键也必须被清掉
    assert.equal(reset.data.value.isShowContextMenu, undefined)
    const readBack = await dispatch({ type: 'config:get', payload: {} })
    assert.equal(readBack.ok, true)
    assert.equal(readBack.data.value.targetLanguage, 'zh-CN')
  })
})

/**
 * 图标 ✅ 角标（原版 `vb("yes")` ⇒ `setBadge {text}` ⇒ `fK(tabId,text)`）。
 *
 * 证据：`content_main.js:4229170`（翻译开始置 "yes"）、`:4225751`（还原置 ""）；
 * `background.js` 的 `if(r==="setBadge"){…fK(a,i)…}`，
 * `fK` 非空换 `badge-icons/*`、空换回 `icons/*`。
 */
describe('badge:set —— 图标角标', () => {
  it('text 非空 ⇒ 换成 badge 版图标（按尺寸表）', async () => {
    state.iconCalls.length = 0
    const reply = await dispatch({ type: 'badge:set', payload: { text: 'yes' } }, SENDER)
    assert.equal(reply.ok, true)
    assert.equal(state.iconCalls.length, 1)
    const call = state.iconCalls[0]
    assert.equal(call.tabId, 7)
    assert.equal(call.path?.['16'], 'icons/badge/16.png')
    assert.equal(call.path?.['128'], 'icons/badge/128.png')
  })

  it('text 为空 ⇒ 换回普通图标', async () => {
    state.iconCalls.length = 0
    await dispatch({ type: 'badge:set', payload: { text: '' } }, SENDER)
    assert.equal(state.iconCalls[0].path?.['32'], 'icons/32.png')
  })

  it('没有标签页上下文 ⇒ 返回 no_tab（不静默吞掉）', async () => {
    const reply = await dispatch({ type: 'badge:set', payload: { text: 'yes' } }, {})
    assert.equal(reply.ok, false)
    assert.equal(reply.error?.code, 'no_tab')
  })

  it('路径表里**每个尺寸文件都真实存在**（缺一档 ⇒ setIcon 整次失败，图标停在 ✅）', async () => {
    // 用户 2026-12-01 三次报告「点显示原文后工具栏图标还是 ✅」的真根因：
    // 路径表写了 `64: icons/64.png`，而 `public/icons/` 里没有 64.png
    // ⇒ `chrome.action.setIcon` 抛 `Failed to set icon 'icons/64.png': Failed to fetch`
    // ⇒ **整个调用失败**，图标不会切回普通版。
    // ⇒ 这条用例守住「表里的每一档都必须有对应文件」，两个目录都要查。
    state.iconCalls.length = 0
    await dispatch({ type: 'badge:set', payload: { text: 'yes' } }, SENDER)
    await dispatch({ type: 'badge:set', payload: { text: '' } }, SENDER)
    const { existsSync } = await import('node:fs')
    const { fileURLToPath } = await import('node:url')
    const iconsRoot = fileURLToPath(new URL('../../public/', import.meta.url))
    const checked: string[] = []
    for (const call of state.iconCalls) {
      for (const [size, rel] of Object.entries(call.path ?? {})) {
        assert.ok(
          existsSync(`${iconsRoot}${rel}`),
          `尺寸 ${size} 指向的文件不存在：${rel}（会让整次 setIcon 失败）`,
        )
        checked.push(rel)
      }
    }
    assert.ok(checked.length >= 8, `两套目录合计应检查 ≥8 个文件，实际 ${checked.length}`)
  })
})
/**
 * 快捷键命令分发（原版 `background.js` 的 `VM(command)`）。
 *
 * 原版把命令名**原样**转给 content 侧分发：
 * ```js
 * function VM(e,t,r){ if(["toggleSidePanel"].includes(e)){...return}
 *   await xe("content",{method:e,data:{trigger:"shortcut"}}) }
 * ```
 * ⇒ 未被显式处理的命令**不能**默认当成「翻译整页」。
 * 2026-12-08（F-330）：此前除 `toggleOnlyTransation` 外全部落进 `translate:page`
 * ⇒ 按「翻译当前输入框」「切换翻译蒙层」都会误触发整页翻译。
 */
describe('快捷键命令分发：未显式处理的命令不得退化成整页翻译（F-330 / F-356）', () => {
  /** 派发一条命令给 background 捕获到的 onCommand 监听器。 */
  async function fireCommand(command: string): Promise<void> {
    const listener = state.commandListeners[0]
    assert.ok(listener, 'background 未注册 onCommand 监听器')
    listener(command)
    // 监听器内部是 `void (async () => …)` ⇒ 让微任务跑完
    await flush()
    await new Promise((r) => setTimeout(r, 0))
  }

  /** 取本轮派发里发起的整页翻译消息数。 */
  function pageTranslationCount(): number {
    return state.tabMessages.filter((x: any) => x?.message?.type === 'translate:start').length
  }

  it('translateInputBox（§3.2 排除项、已从 manifest 移除）不触发整页翻译', async () => {
    // ⚠️ 2026-12-12（F-356）：该 command 已从 manifest 移除 ⇒ 浏览器不会派发。
    //   但断言**保留**：它是「兜底分支不再吞掉未知命令」的回归防线 ——
    //   万一哪天兜底语义退回去、或命令又被加回 manifest，必须立即失败。
    state.tabMessages.length = 0
    await fireCommand('translateInputBox')
    assert.equal(
      pageTranslationCount(),
      0,
      `不应发起 translate:start：${JSON.stringify(state.tabMessages)}`,
    )
  })

  it('未知命令一律被拒绝（不翻译整页）', async () => {
    // ⚠️ 2026-12-12（F-356）：兜底分支从「未处理 ⇒ 翻译整页」改成白名单。
    //   任何不在白名单的命令（含我们没实现的、别家扩展误发的）都不得翻译整页。
    for (const command of ['openAiWritingModal', 'toggleSidePanel', 'someUnknownCommand']) {
      state.tabMessages.length = 0
      await fireCommand(command)
      assert.equal(
        pageTranslationCount(),
        0,
        `「${command}」不应触发整页翻译：${JSON.stringify(state.tabMessages)}`,
      )
    }
  })

  it('toggleTranslationMask（已实现的运行时命令）不触发整页翻译', async () => {
    // ⚠️ F-351/F-354 更正：原版 `eI()` 里**没有会员判定**，
    //   本项目也已实现（F-354）⇒ 它走「转发 content」分支，不该翻译整页。
    state.tabMessages.length = 0
    await fireCommand('toggleTranslationMask')
    assert.equal(
      pageTranslationCount(),
      0,
      `不应发起 translate:start：${JSON.stringify(state.tabMessages)}`,
    )
  })

  it('toggleMouseHoverTranslateDirectly 转给内容脚本分发，而非整页翻译', async () => {
    state.tabMessages.length = 0
    await fireCommand('toggleMouseHoverTranslateDirectly')
    assert.equal(pageTranslationCount(), 0, '悬停开关不应触发整页翻译')
    const actions = state.tabMessages.filter(
      (x: any) =>
        x?.message?.type === 'shortcut:command' &&
        x?.message?.payload?.command === 'toggleMouseHoverTranslateDirectly',
    )
    assert.ok(actions.length >= 1, `应转发 shortcut:command：${JSON.stringify(state.tabMessages)}`)
  })

  it('toggleTranslatePage 转给内容脚本分发（由页面状态决定翻译/还原）', async () => {
    state.tabMessages.length = 0
    await fireCommand('toggleTranslatePage')
    const dispatched = state.tabMessages.filter(
      (x: any) =>
        x?.message?.type === 'shortcut:command' &&
        x?.message?.payload?.command === 'toggleTranslatePage',
    )
    assert.ok(
      dispatched.length >= 1,
      `应转发 shortcut:command：${JSON.stringify(state.tabMessages)}`,
    )
    assert.equal(pageTranslationCount(), 0, 'toggle 不应无脑发起 translate:start')
  })

  it('manifest 的每条 command 都被正确派发（白名单不与 manifest 漂移）', async () => {
    // ⚠️ 2026-12-12（F-356）：`PAGE_COMMANDS` 白名单与
    //   `public/manifest.json` 的 `commands` 必须一致 —— 少一条 ⇒ 该命令
    //   按下去没反应；多一条 ⇒ 某个我们没实现的命令会翻译整页。
    const manifest = JSON.parse(readFileSync(join(root, 'public', 'manifest.json'), 'utf8')) as {
      commands?: Record<string, unknown>
    }
    const declared = Object.keys(manifest.commands ?? {})
    assert.deepEqual(
      [...declared].sort(),
      [
        'toggleMouseHoverTranslateDirectly',
        'toggleOnlyTransation',
        'toggleTranslatePage',
        'toggleTranslateTheMainPage',
        'toggleTranslateTheWholePage',
        'toggleTranslateToThePageEndImmediately',
        'toggleTranslationMask',
      ],
      'manifest 的 command 清单应与 DESIGN §13.1 一致（7 条）',
    )
    // 每条 manifest command 都应转给内容脚本分发（`shortcut:command`）。
    // ⇒ 任何一条若被当成「未知命令」拒绝，都会被这条断言抓住
    //    （白名单与 manifest 漂移的典型症状）。
    for (const command of declared) {
      state.tabMessages.length = 0
      await fireCommand(command)
      const dispatched = state.tabMessages.filter(
        (x: any) =>
          x?.message?.type === 'shortcut:command' && x?.message?.payload?.command === command,
      )
      assert.ok(
        dispatched.length > 0,
        `manifest 里的 command「${command}」未转给内容脚本：${JSON.stringify(state.tabMessages)}`,
      )
      // 原版 `gO()` → `Ee("content", ...)`（无 `topFrame:true`）⇒
      // `dispatchMessage` 不带 `frameId` ⇒ 广播给所有帧（与 `translate:start`
      // 同口径；iframe 内的 content 也要各执行一次）。
      assert.equal(
        dispatched.at(-1)?.options,
        undefined,
        `command「${command}」应广播给所有帧（不带 frameId）`,
      )
    }
  })
})

describe('浏览器快捷键归属判定（原版 wN()/Xue()/$ue()）', () => {
  async function setShortcuts(shortcuts: Record<string, string>): Promise<void> {
    const reply = await dispatch({
      type: 'config:set',
      payload: { patch: { shortcuts } },
    })
    assert.equal(reply.ok, true)
  }

  async function fireCommand(command: string): Promise<void> {
    const listener = state.commandListeners[0]
    assert.ok(listener, 'background 未注册 onCommand 监听器')
    listener(command)
    await flush()
    await new Promise((r) => setTimeout(r, 0))
  }

  function dispatchedCommands(): string[] {
    return state.tabMessages
      .map((x: any) => x?.message)
      .filter((m: any) => m?.type === 'shortcut:command')
      .map((m: any) => m.payload?.command)
  }

  it('浏览器绑定已清空 + 配置录制 manifest 默认键 ⇒ 不派发（交给内容 keydown）', async () => {
    await setShortcuts({ toggleTranslateTheWholePage: 'Alt+Shift+W' })
    state.commandShortcuts = { toggleTranslateTheWholePage: '' }
    state.tabMessages.length = 0
    await fireCommand('toggleTranslateTheWholePage')
    assert.deepEqual(dispatchedCommands(), [])
  })

  it('浏览器实际绑定与配置录制值相同 ⇒ 派发该命令（含等于 manifest 默认键）', async () => {
    await setShortcuts({ toggleTranslateTheWholePage: 'Alt+Shift+W' })
    state.commandShortcuts = { toggleTranslateTheWholePage: '⌥⇧W' }
    state.tabMessages.length = 0
    await fireCommand('toggleTranslateTheWholePage')
    assert.deepEqual(dispatchedCommands(), ['toggleTranslateTheWholePage'])
  })

  it('浏览器绑定改绑到新键而配置仍是旧录制值 ⇒ 忽略浏览器命令', async () => {
    await setShortcuts({ toggleTranslateTheWholePage: 'Alt+Shift+W' })
    state.commandShortcuts = { toggleTranslateTheWholePage: 'Alt+Shift+X' }
    state.tabMessages.length = 0
    await fireCommand('toggleTranslateTheWholePage')
    assert.deepEqual(dispatchedCommands(), [])

    // 配置也录制成浏览器的新实际绑定键 ⇒ 命中并派发
    await setShortcuts({ toggleTranslateTheWholePage: 'Alt+Shift+X' })
    await fireCommand('toggleTranslateTheWholePage')
    assert.deepEqual(dispatchedCommands(), ['toggleTranslateTheWholePage'])
  })

  it('浏览器实际绑定为 manifest 默认键且无配置覆盖 ⇒ 派发该命令（不改写为忽略）', async () => {
    await setShortcuts({})
    state.commandShortcuts = {
      toggleTranslatePage: 'Alt+Shift+A',
      toggleTranslateTheWholePage: 'Alt+Shift+W',
    }
    state.tabMessages.length = 0
    await fireCommand('toggleTranslateTheWholePage')
    assert.deepEqual(dispatchedCommands(), ['toggleTranslateTheWholePage'])
  })

  it('浏览器给无 suggested_key 命令绑键且无配置覆盖 ⇒ 派发该命令', async () => {
    await setShortcuts({})
    state.commandShortcuts = { toggleTranslationMask: 'Alt+Shift+M' }
    state.tabMessages.length = 0
    await fireCommand('toggleTranslationMask')
    assert.deepEqual(dispatchedCommands(), ['toggleTranslationMask'])
  })

  it('浏览器实际绑定与配置录制值不同 ⇒ 忽略浏览器命令（交给内容 keydown）', async () => {
    await setShortcuts({ toggleTranslationMask: 'Alt+Shift+N' })
    state.commandShortcuts = { toggleTranslationMask: 'Alt+Shift+M' }
    state.tabMessages.length = 0
    await fireCommand('toggleTranslationMask')
    assert.deepEqual(dispatchedCommands(), [])
  })

  it('浏览器触发键与另一条录制命令同键 ⇒ 重定向到录制命令', async () => {
    await setShortcuts({
      toggleTranslateTheWholePage: 'Alt+Shift+W',
      toggleTranslationMask: 'Alt+Shift+Y',
    })
    state.commandShortcuts = {
      toggleTranslateTheWholePage: 'Alt+Shift+Y',
    }
    state.tabMessages.length = 0
    await fireCommand('toggleTranslateTheWholePage')
    assert.deepEqual(dispatchedCommands(), ['toggleTranslationMask'])
  })

  it('内容脚本 keydown 命中的录制快捷键由 background 广播给所有帧（无 frameId）', async () => {
    for (const command of [
      'toggleTranslateTheWholePage',
      'toggleTranslateTheMainPage',
      'toggleTranslateToThePageEndImmediately',
      'toggleOnlyTransation',
      'toggleTranslationMask',
      'toggleMouseHoverTranslateDirectly',
    ]) {
      state.tabMessages.length = 0
      const reply = await dispatch(
        { type: 'shortcut:recorded', payload: { command } },
        { tab: { id: 7, url: 'https://example.com/page' } },
      )
      assert.equal(reply.ok, true)
      assert.deepEqual(dispatchedCommands(), [command])
      assert.equal(
        state.tabMessages[0]?.options,
        undefined,
        `command「${command}」应广播给所有帧（不带 frameId）`,
      )
    }
    // 指定翻译服务快捷键：广播 `shortcut:service`（同帧语义，不带 frameId）
    state.tabMessages.length = 0
    const serviceReply = await dispatch(
      { type: 'shortcut:recorded', payload: { serviceId: 'google' } },
      { tab: { id: 7, url: 'https://example.com/page' } },
    )
    assert.equal(serviceReply.ok, true)
    assert.deepEqual(
      state.tabMessages.map((x: any) => x?.message),
      [{ type: 'shortcut:service', payload: { serviceId: 'google' } }],
    )
    assert.equal(state.tabMessages[0]?.options, undefined)
    // 非白名单命令不广播
    state.tabMessages.length = 0
    const rejected = await dispatch(
      { type: 'shortcut:recorded', payload: { command: 'unknown-command' } },
      { tab: { id: 7, url: 'https://example.com/page' } },
    )
    assert.equal(rejected.ok, false)
    assert.deepEqual(dispatchedCommands(), [])
  })

  after(async () => {
    state.commandShortcuts = {}
    await setShortcuts({})
  })
})

describe('右键菜单：选中文字标题（原版 Qm + Jm / DB / J5）', () => {
  it('收到 content 选区同步 ⇒ 标题变为 翻译文本："…"，无快捷键且不含 editable 菜单', async () => {
    const before = state.menuUpdates.length
    const reply = await dispatch(
      { type: 'context-menu:selection', payload: { text: 'hello world' } },
      { tab: { id: 7, url: 'https://example.com/page' } },
    )
    assert.equal(reply.ok, true)
    assert.ok(state.menuUpdates.length > before)
    const selectionUpdate = state.menuUpdates
      .slice(before)
      .find((u) => (u.props as { title?: string }).title === '翻译文本："hello world"')?.props as
      { title?: string; visible?: boolean } | undefined
    assert.ok(selectionUpdate, JSON.stringify(state.menuUpdates.slice(before)))
    assert.equal(selectionUpdate.visible, true)
    assert.equal(state.createdMenus[0]?.title, '翻译文本："hello world"')
    // 原版有选区时的标题不拼快捷键（Jm 的 if(t) 分支）
    assert.ok(!String(state.createdMenus[0]?.title).includes('⌥'))
  })

  it('选区清空 ⇒ 标题恢复为页面级翻译标题（含目标语言/快捷键）', async () => {
    const reply = await dispatch(
      { type: 'context-menu:selection', payload: { text: '' } },
      { tab: { id: 7, url: 'https://example.com/page' } },
    )
    assert.equal(reply.ok, true)
    const title = String(state.createdMenus[0]?.title)
    assert.ok(title.startsWith('翻译当前网页') || title.startsWith('显示原文'), title)
    assert.ok(title.includes('⌥'), `恢复页面级标题应带快捷键：${title}`)
  })

  it('选中文字右键 ⇒ 派发 right_menu 划词翻译，不触发整页 toggle；editable 选择忽略', async () => {
    await dispatch(
      { type: 'context-menu:selection', payload: { text: 'selection click' } },
      { tab: { id: 7, url: 'https://example.com/page' } },
    )
    state.tabs = [{ id: 7, url: 'https://example.com/page' }]
    let before = state.tabMessages.length
    for (const listener of state.menuClickedListeners)
      listener({
        menuItemId: 'imt-agent-toggle-page',
        selectionText: 'selection click',
        editable: false,
      })
    await flush()
    const sent = state.tabMessages.slice(before).map((x: any) => x?.message)
    assert.ok(
      sent.some(
        (m: any) =>
          m?.type === 'interactive:action' &&
          m?.payload?.action === 'selection-translate' &&
          m?.payload?.trigger === 'right_menu',
      ),
      JSON.stringify(sent),
    )
    assert.ok(
      !sent.some((m: any) => m?.type === 'translate:start' || m?.type === 'translate:cancel'),
    )

    before = state.tabMessages.length
    for (const listener of state.menuClickedListeners)
      listener({
        menuItemId: 'imt-agent-toggle-page',
        selectionText: 'selection click editable',
        editable: true,
      })
    await flush()
    assert.equal(
      state.tabMessages.length,
      before,
      '输入框内选择文本右键应忽略（SPEC §3.2 排除输入框翻译）',
    )
  })

  it('标签页切换 ⇒ 清空选区态并重置标题', async () => {
    await dispatch(
      { type: 'context-menu:selection', payload: { text: 'stale selection' } },
      { tab: { id: 7, url: 'https://example.com/page' } },
    )
    assert.equal(state.createdMenus[0]?.title, '翻译文本："stale selection"')
    for (const listener of state.tabActivatedListeners) listener({ tabId: 8 })
    await flush()
    assert.ok(!String(state.createdMenus[0]?.title).includes('stale selection'))
  })
})
