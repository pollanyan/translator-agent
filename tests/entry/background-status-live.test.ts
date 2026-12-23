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

before(async () => {
  installed = installChromeMock({
    tabsSendMessage: (_tabId: number, message: unknown) => {
      const type = (message as { type?: string })?.type
      if (type === 'content:ping') return { ok: true }
      if (type === 'page:status') return liveAnswer ?? undefined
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
})
