/**
 * Service Worker：content script 失联时的**自愈**（2026-12-15 用户反馈）。
 *
 * 现象：扩展重新加载 / 新装后，已打开的标签页里没有监听器 ⇒ popup 一打开就
 * 显示「插件未能连接当前页面，请刷新页面后重试」，用户被迫刷新。
 *
 * 协议：`status:query` 与 `translate:page` 共用 `ensureContentScript()`：
 * 探活 → 失败则 `scripting.executeScript` 注入 `content.js` → 短暂重试探活。
 * 不可注入的页面（chrome:// / 扩展页等）直接判 false，不做无用的注入尝试。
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
/** 已执行的 `scripting.executeScript` 调用。 */
const executed: { files?: string[]; target?: { tabId?: number } }[] = []
/** 前 N 次 `tabs.sendMessage` 抛「Receiving end does not exist」（模拟没注入）。 */
let failPings = 0
/** 模拟旧版 content：ping 不回复（undefined）。 */
let oldPing = false
/** 模拟页面残留旧版 content（有 loaded 标记但没有 cleanup 函数）。 */
let legacyProbe = false

before(async () => {
  installed = installChromeMock({
    tabsSendMessage: (_tabId: number, message: unknown) => {
      if (failPings > 0) {
        failPings -= 1
        throw new Error('Could not establish connection. Receiving end does not exist.')
      }
      if ((message as { type?: string } | undefined)?.type === 'content:ping') {
        return oldPing ? undefined : { ok: true }
      }
      return undefined
    },
  })
  state = installed.state
  // 记录注入调用；注入成功后监听器即可应答（由上面的 failPings 控制）。
  ;(globalThis as unknown as { chrome: { scripting: Record<string, unknown> } }).chrome.scripting[
    'executeScript'
  ] = async (options: { files?: string[]; func?: unknown; target?: { tabId?: number } }) => {
    // 2026-12-22：注入前会先探测旧版残留（func 调用），只记录真正的 content.js 注入。
    if (typeof options?.func === 'function') return [{ result: legacyProbe }]
    if (options?.files?.includes('content.js')) executed.push(options)
    return []
  }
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

describe('content 失联自愈（ensureContentScript）', () => {
  it('status:query 探活失败 ⇒ 注入 content.js 后重试，contentReady 为 true', async () => {
    executed.length = 0
    failPings = 2
    const reply = await dispatch({ type: 'status:query', payload: { tabId: 7 } })
    assert.equal(reply.ok, true)
    assert.equal(reply.data.contentReady, true, '注入后应恢复可达')
    assert.equal(executed.length, 1, '应注入一次 content.js')
    assert.deepEqual(executed[0]?.files, ['content.js'])
    assert.equal(executed[0]?.target?.tabId, 7)
  })

  it('不可注入的页面（chrome://）不尝试注入，contentReady 为 false', async () => {
    executed.length = 0
    failPings = 99
    state.tabs = [{ id: 8, url: 'chrome://settings/' }]
    const reply = await dispatch({ type: 'status:query', payload: { tabId: 8 } })
    assert.equal(reply.ok, true)
    assert.equal(reply.data.contentReady, false)
    assert.equal(executed.length, 0, '浏览器内部页不应尝试注入')
    state.tabs = [{ id: 7, url: 'https://example.com/page' }]
    failPings = 0
  })

  it('translate:page 走同一套自愈逻辑', async () => {
    executed.length = 0
    failPings = 2
    const reply = await dispatch({
      type: 'translate:page',
      payload: { tabId: 7, to: 'zh-CN' },
    })
    assert.equal(reply.ok, true)
    assert.equal(executed.length, 1, 'translate:page 也应注入一次')
    const start = state.tabMessages.find(
      (entry) => (entry.message as Record<string, unknown>)?.type === 'translate:start',
    )
    assert.ok(start, '注入后应发出 translate:start')
    failPings = 0
  })

  it('旧版 content 残留（有 loaded 无 cleanup）⇒ 不注入，contentReady 为 false', async () => {
    executed.length = 0
    failPings = 0
    oldPing = true
    legacyProbe = true
    try {
      const reply = await dispatch({ type: 'status:query', payload: { tabId: 7 } })
      assert.equal(reply.ok, true)
      assert.equal(reply.data.contentReady, false, '旧版残留应提示刷新，而不是注入新副本')
      assert.equal(executed.length, 0, '旧版残留时不得注入 content.js')
    } finally {
      oldPing = false
      legacyProbe = false
    }
  })

  it('toggle:mode 也自愈注入，并返回本次目标模式', async () => {
    executed.length = 0
    failPings = 2
    const reply = await dispatch({
      type: 'toggle:mode',
      payload: { tabId: 7, mode: 'translation' },
    })
    assert.equal(reply.ok, true)
    // ⚠️ 曾经返回写之前的旧值 ⇒ popup 模式图标慢一拍。
    assert.deepEqual(reply.data, { mode: 'translation' })
    assert.equal(executed.length, 1, 'toggle:mode 也应注入一次')
    const changed = state.tabMessages.find(
      (entry) => (entry.message as Record<string, unknown>)?.type === 'mode:changed',
    )
    assert.deepEqual((changed?.message as Record<string, unknown>)?.payload, {
      mode: 'translation',
    })
    failPings = 0
  })
})
