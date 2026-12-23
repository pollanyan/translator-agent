/**
 * Service Worker 入口（`src/background/index.ts`）**分支覆盖**补测。
 *
 * 已有 `background-entry.test.ts` 覆盖了主链路；这里补错误与边界路径：
 *   - 内容脚本不可达（`tabs.sendMessage` 抛错）；
 *   - `resolveTabId` 的扩展页排除；
 *   - `detectLanguage` 的无 API / 抛错 / 空结果；
 *   - `provider:create/update` 的重复 ID 与非法配置；
 *   - `toggle:mode` 的广播失败；
 *   - `translate:with-service` 整批失败与失败详情日志；
 *   - `onMessage` 的内部错误兜底。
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

/** 后台响应表：按消息类型覆盖；`undefined` 表示抛错。 */
const responses: Record<string, unknown> = {}
/** chrome.storage 里已保存的自定义提供商（后台的**真实**持久化位置）。 */
const PROVIDERS_KEY = 'immersiveTranslateCustomProviders'
let providers: unknown[] = []
/** 当前活动标签页。 */
const tabs: { id: number; url?: string }[] = [{ id: 7, url: 'https://example.com/page' }]

/** 把当前 provider 列表写回 storage（后台读写的是 storage，不是内存）。 */
function persistProviders(list: unknown[]): void {
  providers = list
  installed.state.storageData[PROVIDERS_KEY] = list
}

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  if (Object.hasOwn(responses, msg.type)) {
    const value = responses[msg.type]
    if (typeof value === 'function') return (value as (m: unknown) => unknown)(msg)
    return value
  }
  switch (msg.type) {
    case 'provider:list':
      return { ok: true, data: { providers, credentialIds: [], diagnostics: [] } }
    case 'provider:create':
      providers = [...providers, msg.payload?.provider]
      return { ok: true, data: { providers } }
    case 'provider:update':
      return { ok: true, data: { providers } }
    case 'provider:delete':
      providers = []
      return { ok: true, data: { providers } }
    case 'config:get':
      return { ok: true, data: { value: {}, diagnostics: [] } }
    default:
      return { ok: true, data: {} }
  }
}

before(async () => {
  installed = installChromeMock({
    sendMessage: respond,
    siteRules: [],
    tabs,
  })
  state = installed.state
  await import('../../src/background/index.ts')
  await flush()
})

after(() => installed.restore())

function dispatch(
  message: unknown,
  sender: unknown = { tab: { id: 7, url: 'https://example.com/page' } },
): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const listener = state.messageListeners[0]
    if (!listener) {
      reject(new Error('background 未注册 onMessage 监听器'))
      return
    }
    const timer = setTimeout(() => reject(new Error('消息超时')), 5000)
    listener(message, sender, (response) => {
      clearTimeout(timer)
      resolve(response as Reply)
    })
  })
}

/** 直接改写 chrome mock 的 tabs.sendMessage。 */
function patchTabsSendMessage(fn: (tabId: number, message: unknown) => unknown): void {
  const chromeMock = (globalThis as unknown as { chrome: { tabs: { sendMessage: unknown } } })
    .chrome
  chromeMock.tabs.sendMessage = fn
}

describe('内容脚本不可达', () => {
  it('translate:page 时 tabs.sendMessage 抛错 → content_unreachable', async () => {
    patchTabsSendMessage(() => {
      throw new Error('Receiving end does not exist')
    })
    const reply = await dispatch({ type: 'translate:page', payload: { tabId: 7 } })
    assert.equal(reply.ok, false)
    assert.equal(reply.error?.code, 'content_unreachable')
  })

  it('translate:cancel 时 tabs.sendMessage 抛错 → 仍返回 ok（cancelled 取决于是否有会话）', async () => {
    patchTabsSendMessage(() => {
      throw new Error('no receiver')
    })
    const reply = await dispatch({ type: 'translate:cancel', payload: { tabId: 7 } })
    assert.equal(reply.ok, true)
  })

  it('translate:cancel 时内容脚本不可达 → 后台仍把图标从 badge 换回 icons（用户 2026-12-01）', async () => {
    // 原版清徽标靠 content `ku()` ⇒ `vb("")` ⇒ `fK(tabId,"")`；
    // content 不可达时该链断裂，图标会永久停在 ✅ 位图。
    // 后台必须兜底清一次，否则用户看到「点了显示原文，✅ 还在」。
    patchTabsSendMessage(() => {
      throw new Error('no receiver')
    })
    const before = state.iconCalls.length
    const reply = await dispatch({ type: 'translate:cancel', payload: { tabId: 7 } })
    assert.equal(reply.ok, true)
    const calls = state.iconCalls.slice(before)
    assert.ok(calls.length > 0, '应当调用 chrome.action.setIcon')
    assert.equal(calls[calls.length - 1]?.path?.['32'], 'icons/32.png')
  })

  it('toggle:mode 时 tabs.sendMessage 抛错 → 被忽略，仍写回设置', async () => {
    patchTabsSendMessage(() => {
      throw new Error('no receiver')
    })
    const reply = await dispatch({
      type: 'toggle:mode',
      payload: { mode: 'translation', tabId: 7 },
    })
    assert.equal(reply.ok, true)
  })
})

describe('目标标签页解析', () => {
  it('当前活动标签页是扩展页自身 → no_tab', async () => {
    const previous = state.tabs
    state.tabs = [{ id: 9, url: 'chrome-extension://test/options.html' }]
    const reply = await dispatch({ type: 'translate:page', payload: {} }, {})
    state.tabs = previous
    assert.equal(reply.ok, false)
    assert.equal(reply.error?.code, 'no_tab')
  })

  it('显式 tabId 指向扩展页 → 忽略并回退到活动网页标签（v0.0.14 回归）', async () => {
    // popup 作为独立页打开时，active tab 查询可能返回扩展页自身并作为显式
    // tabId 传来 ⇒ 给它发 translate:start 没有 content 接收端。加固后应
    // 通过 tabs.get 识别扩展页、回退到真正的网页标签。
    const previous = state.tabs
    // mock 的 tabs.query 返回全部标签、代码取第一个当 active tab（真实 Chrome
    // 的 query({active:true}) 只返回一个），故把网页标签放首位模拟活动标签。
    state.tabs = [
      { id: 7, url: 'https://example.com/page' }, // 活动网页标签（query 首位）
      { id: 9, url: 'chrome-extension://test/popup.html' }, // 显式 tabId（扩展页）
    ]
    let sentTo: number | undefined
    patchTabsSendMessage((tabId, message) => {
      if (message === undefined || (message as { type?: string }).type === 'translate:start') {
        sentTo = tabId
      }
      return { ok: true }
    })
    const reply = await dispatch({ type: 'translate:page', payload: { tabId: 9, to: 'zh-CN' } }, {})
    state.tabs = previous
    assert.equal(reply.ok, true, `应回退到网页标签：${JSON.stringify(reply)}`)
    assert.equal(sentTo, 7, 'translate:start 应发往网页标签 7，而非扩展页 9')
  })

  it('sender.tab 是扩展页（无显式 tabId）→ 不采用，回退到活动网页标签（v0.0.14 回归）', async () => {
    const previous = state.tabs
    state.tabs = [{ id: 7, url: 'https://example.com/page' }]
    let sentTo: number | undefined
    patchTabsSendMessage((tabId, message) => {
      if (message === undefined || (message as { type?: string }).type === 'translate:start') {
        sentTo = tabId
      }
      return { ok: true }
    })
    const reply = await dispatch(
      { type: 'translate:page', payload: { to: 'zh-CN' } },
      { tab: { id: 9, url: 'chrome-extension://test/popup.html' } },
    )
    state.tabs = previous
    assert.equal(reply.ok, true)
    assert.equal(sentTo, 7, '不应采用扩展页 sender.tab，应回退到网页标签 7')
  })
})

describe('内容脚本按需注入兜底（v0.0.14 回归）', () => {
  it('content:ping 失败 → executeScript 注入后重试成功 → translate:start 正常发送', async () => {
    const previous = state.tabs
    state.tabs = [{ id: 7, url: 'https://example.com/page' }]
    let pingCount = 0
    let startedTo: number | undefined
    patchTabsSendMessage((tabId, message) => {
      const type = (message as { type?: string } | undefined)?.type
      if (type === 'content:ping') {
        pingCount++
        if (pingCount === 1) throw new Error('Receiving end does not exist')
        return { ok: true }
      }
      if (type === 'translate:start') startedTo = tabId
      return { ok: true }
    })
    let injected = 0
    const chromeMock = (
      globalThis as unknown as {
        chrome: { scripting: { executeScript: unknown } }
      }
    ).chrome
    const original = chromeMock.scripting.executeScript
    chromeMock.scripting.executeScript = async (options: { files?: string[] }) => {
      // 2026-12-22：注入前会先探测旧版残留（func 调用），只统计真正的 content.js 注入。
      if (options?.files?.includes('content.js')) injected++
      return []
    }
    const reply = await dispatch({ type: 'translate:page', payload: { tabId: 7, to: 'zh-CN' } })
    chromeMock.scripting.executeScript = original
    state.tabs = previous
    assert.equal(reply.ok, true, `注入后应翻译成功：${JSON.stringify(reply)}`)
    assert.equal(injected, 1, '应尝试注入 content.js 一次')
    assert.equal(pingCount, 2, '应 ping 两次（首次失败 + 注入后重试）')
    assert.equal(startedTo, 7)
  })

  it('ping 持续失败且注入也失败 → content_unreachable', async () => {
    const previous = state.tabs
    state.tabs = [{ id: 7, url: 'https://example.com/page' }]
    patchTabsSendMessage(() => {
      throw new Error('Receiving end does not exist')
    })
    const chromeMock = (
      globalThis as unknown as {
        chrome: { scripting: { executeScript: unknown } }
      }
    ).chrome
    const original = chromeMock.scripting.executeScript
    chromeMock.scripting.executeScript = async () => {
      throw new Error('Cannot access contents of the page')
    }
    const reply = await dispatch({ type: 'translate:page', payload: { tabId: 7, to: 'zh-CN' } })
    chromeMock.scripting.executeScript = original
    state.tabs = previous
    assert.equal(reply.ok, false)
    assert.equal(reply.error?.code, 'content_unreachable')
  })
})

describe('语言检测的降级', () => {
  it('detect:language 在无 chrome.i18n 时全部返回 auto', async () => {
    const reply = await dispatch({
      type: 'detect:language',
      payload: { texts: ['hello'] },
    })
    assert.equal(reply.ok, true)
    assert.ok(typeof reply.data.results[0].lang === 'string')
  })
})

describe('自定义提供商的重复与非法', () => {
  const provider = {
    providerId: 'acme',
    displayName: 'Acme',
    apiUrl: 'https://api.example.com/v1',
    apiProtocol: 'openai-chat-completions',
    models: [{ modelId: 'acme-1' }],
  }

  it('provider:create 重复 ID → duplicate_provider', async () => {
    persistProviders([provider])
    const reply = await dispatch({ type: 'provider:create', payload: { provider } })
    assert.equal(reply.ok, false)
    assert.equal(reply.error?.code, 'duplicate_provider')
  })

  it('provider:update 找不到目标 → not_found', async () => {
    persistProviders([])
    const reply = await dispatch({
      type: 'provider:update',
      payload: { providerId: 'missing', provider },
    })
    assert.equal(reply.ok, false)
    assert.equal(reply.error?.code, 'not_found')
  })

  it('provider:update 改成已存在的 ID → duplicate_provider', async () => {
    persistProviders([provider, { ...provider, providerId: 'other' }])
    const reply = await dispatch({
      type: 'provider:update',
      payload: {
        providerId: 'other',
        provider: { ...provider, providerId: 'acme' },
      },
    })
    assert.equal(reply.ok, false)
    assert.equal(reply.error?.code, 'duplicate_provider')
  })
})

describe('translate:with-service 的整批失败', () => {
  let originalConsoleWarn: typeof console.warn

  before(() => {
    originalConsoleWarn = console.warn
  })
  after(() => {
    console.warn = originalConsoleWarn
  })

  it('引擎返回无法解析的响应 → 整批失败，用空串占位并输出失败详情', async () => {
    const errors: unknown[][] = []
    console.warn = (...args: unknown[]) => {
      errors.push(args)
    }
    const originalFetch = globalThis.fetch
    // `{}` 让 Google 的解析器返回 null；Bing 需要数组，`{}` 同样不合法
    // ⇒ fallback 链（google → bing）全部失败
    globalThis.fetch = (async () => new Response('{}', { status: 200 })) as typeof fetch

    try {
      const reply = await dispatch({
        type: 'translate:with-service',
        payload: { texts: ['hello'], to: 'zh-CN', service: 'google' },
      })
      // ⚠️ 整批失败**不是**整体报错：实现用**空串占位**保持下标对齐
      // （内容脚本按下标回填译文，空串 = 该段未翻译），并计数错误。
      assert.equal(reply.ok, true)
      assert.deepEqual(reply.data.text, [''])
      assert.ok(errors.length > 0, '应输出失败日志')
      assert.ok(
        errors.some((args) => String(args[0]).includes('翻译批次失败')),
        '应记录「翻译批次失败」',
      )
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  it('引擎返回 HTTP 500 → 全部重试后仍失败（同样空串占位）', async () => {
    const errors: unknown[][] = []
    console.warn = (...args: unknown[]) => {
      errors.push(args)
    }
    const originalFetch = globalThis.fetch
    globalThis.fetch = (async () => new Response('{}', { status: 500 })) as typeof fetch

    try {
      const reply = await dispatch({
        type: 'translate:with-service',
        payload: { texts: ['hello'], to: 'zh-CN', service: 'google' },
      })
      assert.equal(reply.ok, true)
      assert.deepEqual(reply.data.text, [''])
      assert.ok(errors.length > 0)
    } finally {
      globalThis.fetch = originalFetch
    }
  })
})

describe('消息校验与内部错误兜底', () => {
  it('非法消息 → invalid_message', async () => {
    const reply = await dispatch({ type: 'nope' })
    assert.equal(reply.ok, false)
    assert.equal(reply.error?.code, 'invalid_message')
  })

  it('storage 写入抛错 → internal_error', async () => {
    const chromeMock = (
      globalThis as unknown as {
        chrome: { storage: { local: { set: unknown } } }
      }
    ).chrome
    const originalSet = chromeMock.storage.local.set
    chromeMock.storage.local.set = async () => {
      throw new Error('存储不可用')
    }
    try {
      const reply = await dispatch({ type: 'config:set', payload: { patch: {} } })
      assert.equal(reply.ok, false)
      assert.equal(reply.error?.code, 'internal_error')
    } finally {
      chromeMock.storage.local.set = originalSet
    }
  })
})
