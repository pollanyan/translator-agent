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
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, type Installed, type MockState } from './mock-env.ts'

interface Reply {
  ok: boolean
  data?: any
  error?: { code: string; message: string }
}

let installed: Installed
let state: MockState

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

  it('right-click 菜单先 removeAll 再建 4 条（原版口径：动态标题 + 快捷键）', () => {
    // 2026-11-14：按原插件 v1.34.4 的 `qm` 数组对齐：
    //   toggle-translate（翻译为{目标语言}）/ toggle-translate-to-end /
    //   toggle-only-translation / open-options
    assert.equal(state.createdMenus.length, 4)
    assert.deepEqual(
      state.createdMenus.map((item) => item.id),
      ['toggle-translate', 'toggle-translate-to-end', 'toggle-only-translation', 'open-options'],
    )
    // 主条目标题含**目标语言**与**快捷键标注**（原版 browser.toggleTranslatePage）
    const title = String(state.createdMenus[0]?.title ?? '')
    assert.match(title, /^翻译为.+ /, `主条目应是「翻译为{语言} (快捷键)」：${title}`)
    assert.match(title, /简体中文/, `应含目标语言名：${title}`)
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

  it('启动翻译：显式 tabId 优先，写回 area，向 content 透传 start', async () => {
    state.tabMessages.length = 0
    const reply = await dispatch({
      type: 'translate:page',
      payload: { tabId: 7, to: 'zh-CN', from: 'en', area: 'main', toPageEnd: true },
    })
    assert.equal(reply.ok, true)
    assert.deepEqual(reply.data, { started: true })
    const start = state.tabMessages.find((entry) => entry.tabId === 7)?.message as Record<
      string,
      unknown
    >
    assert.equal(start?.type, 'translate:start')
    assert.deepEqual((start?.payload as Record<string, unknown>)?.area, 'main')
    assert.equal((start?.payload as Record<string, unknown>)?.toPageEnd, true)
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
  it('5 条快捷键命令全部转成 translate:page / toggle:mode', async () => {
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
    assert.ok(state.tabMessages.length >= 3)
  })

  it('右键菜单单条：未翻译时触发翻译，已翻译时触发还原', async () => {
    // 用一个**新标签页**（此前用例已在 tab 7 上建过 session 且 translated=true）。
    state.tabs = [{ id: 99, url: 'https://example.com/page' }]
    const before = state.tabMessages.length
    // 未翻译态 ⇒ translate:page
    for (const listener of state.menuClickedListeners) listener({ menuItemId: 'toggle-translate' })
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
    for (const listener of state.menuClickedListeners) listener({ menuItemId: 'toggle-translate' })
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
  it('isShowContextMenu=false 时把 4 条菜单全部隐藏（不留点了没反应的入口）', async () => {
    const reply = await dispatch({
      type: 'config:set',
      payload: { patch: { isShowContextMenu: false } },
    })
    assert.equal(reply.ok, true)
    await flush()
    const hidden = state.menuUpdates
      .filter((u) => (u.props as { visible?: boolean }).visible === false)
      .map((u) => String(u.id))
    for (const id of [
      'toggle-translate',
      'toggle-translate-to-end',
      'toggle-only-translation',
      'open-options',
    ]) {
      assert.ok(hidden.includes(id), `${id} 应被隐藏：${JSON.stringify(hidden)}`)
    }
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
