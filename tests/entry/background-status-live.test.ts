/**
 * Service Worker：`status:query` 以 **content 的实时回答**为唯一真源。
 *
 * 2026-12-15 用户反馈：切「仅译文 / 双语对照」后，popup 主按钮仍显示「翻译」，
 * 应为「显示原文」。根因是 tab session 只在后台内存里（SW 闲置回收 /
 * content 自己发起的翻译都没有会话）⇒ 已翻译页面被报成 `translated:false`。
 * 原版 popup 的 `getPageStatus()` 直接问页面（popup.js:106095）。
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
/** content 对 `page:status` 的回答（null = 不回答，模拟旧 content）。 */
let liveAnswer: Record<string, unknown> | null = {
  translated: true,
  mode: 'translation',
  translatedCount: 7,
  running: false,
  errorCount: 0,
}
/** 记录 background 发出的 `chrome.tabs.sendMessage` 选项（2026-12-25）。 */
const sendCalls: { tabId: number; type?: string; frameId?: number }[] = []
/** 模拟「广播时前置子帧抢先应答 translated:false」的开关。 */
let iframeStealsBroadcast = false

before(async () => {
  installed = installChromeMock({
    tabsSendMessage: (tabId: number, message: unknown, sendOptions?: { frameId?: number }) => {
      const type = (message as { type?: string })?.type
      sendCalls.push({ tabId, type, frameId: sendOptions?.frameId })
      if (type === 'content:ping') return { ok: true }
      if (type === 'page:status') {
        if (iframeStealsBroadcast && sendOptions?.frameId === undefined) {
          return {
            translated: false,
            mode: 'dual',
            translatedCount: 0,
            running: false,
            errorCount: 0,
          }
        }
        return liveAnswer ?? undefined
      }
      return undefined
    },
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

describe('status:query 以 content 实时状态为准', () => {
  it('后台没有会话时，也要反映页面已翻译（主按钮才会显示「显示原文」）', async () => {
    const reply = await dispatch({ type: 'status:query', payload: { tabId: 314 } })
    assert.equal(reply.ok, true)
    assert.equal(reply.data.translated, true)
    assert.equal(reply.data.mode, 'translation')
    assert.equal(reply.data.translatedCount, 7)
    assert.equal(reply.data.contentReady, true)
  })

  it('content 回答「未翻译」时如实回落（恢复原文后主按钮回到「翻译」）', async () => {
    liveAnswer = {
      translated: false,
      mode: 'dual',
      translatedCount: 0,
      running: false,
      errorCount: 0,
    }
    const reply = await dispatch({ type: 'status:query', payload: { tabId: 314 } })
    assert.equal(reply.data.translated, false)
    assert.equal(reply.data.mode, 'dual')
  })

  it('content 不回答（旧版本内容脚本）时退回会话/出厂状态，不报错', async () => {
    liveAnswer = null
    const reply = await dispatch({ type: 'status:query', payload: { tabId: 315 } })
    assert.equal(reply.ok, true)
    assert.equal(reply.data.translated, false)
    assert.equal(reply.data.mode, 'dual')
  })

  it('只问顶层帧（frameId:0）：前置 iframe 抢先答 translated:false 也不影响', async () => {
    // 2026-12-25 用户反馈：Popup 翻译按钮翻译后没有变「显示原文」（重犯）。
    // 根因：广播 `page:status` 时页面里排在正文前的子帧（隐藏 iframe）先
    // 应答 `translated:false` ⇒ popup 拿子帧状态当页面状态。
    iframeStealsBroadcast = true
    liveAnswer = {
      translated: true,
      mode: 'dual',
      translatedCount: 2,
      running: false,
      errorCount: 0,
    }
    const before = sendCalls.length
    const reply = await dispatch({ type: 'status:query', payload: { tabId: 4096 } })
    iframeStealsBroadcast = false
    assert.equal(reply.ok, true)
    assert.equal(reply.data.translated, true, '必须是顶层帧的已翻译状态')
    assert.equal(reply.data.translatedCount, 2)
    const statusQueries = sendCalls
      .slice(before)
      .filter((s) => s.tabId === 4096 && s.type === 'page:status')
    assert.ok(statusQueries.length >= 1)
    assert.ok(
      statusQueries.every((s) => s.frameId === 0),
      `page:status 必须指定 frameId:0，实际 ${JSON.stringify(statusQueries)}`,
    )
  })
})
