/**
 * 内容脚本入口：content:ping 新协议 + 扩展上下文失效处理。
 *
 * 2026-12-22 用户反馈：扩展重载后旧页面执行翻译/划词报
 * `[content] 消息发送失败 Error: Extension context invalidated.`。
 * 新协议：content:ping 同步回复 `{ok:true}`；上下文失效时回复
 * `{ok:false,stale:true}` 并弹出「刷新页面」提示、卸载旧监听。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { DEFAULT_BATCH_LIMITS } from '../../src/shared/batching.ts'
import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import { flush, installChromeMock, installDom, type Installed, type MockState } from './mock-env.ts'

const PAGE_HTML = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>Context test</title></head>
  <body><main><p>This is a paragraph with enough words to be translated.</p></main></body>
</html>`

let installed: Installed
let dom: ReturnType<typeof installDom>
let state: MockState

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  switch (msg.type) {
    case 'config:get': {
      const { settings } = parseUserSettings({ targetLanguage: 'zh-CN' })
      return {
        ok: true,
        data: { value: settings, rich: null, batch: DEFAULT_BATCH_LIMITS, ruleIds: [] },
      }
    }
    default:
      return { ok: true, data: {} }
  }
}

before(async () => {
  installed = installChromeMock({ sendMessage: respond })
  state = installed.state
  dom = installDom(PAGE_HTML)
  await import('../../src/content/index.ts')
  await flush(8)
})

after(async () => {
  // 等内容脚本初始化期的异步任务 / 定时器跑完，再拆 DOM。
  await flush(20)
  await new Promise((resolve) => setTimeout(resolve, 600))
  dom.restore()
  installed.restore()
})

function dispatchWithResponse(message: unknown): { result: boolean | void; response: unknown } {
  const listener = state.messageListeners[0]
  if (!listener) throw new Error('content 未注册 onMessage 监听器')
  let response: unknown
  const result = listener(message, {}, (value) => {
    response = value
  })
  return { result, response }
}

describe('内容脚本：扩展上下文失效', () => {
  it('content:ping 同步回复 {ok:true} 且返回 false（不挂起通道）', () => {
    const { result, response } = dispatchWithResponse({ type: 'content:ping', payload: {} })
    assert.equal(result, false)
    assert.deepEqual(response, { ok: true, runtimeId: 'translator-agent-test' })
  })

  it('上下文失效 ⇒ 回复 stale、弹出刷新提示且幂等', () => {
    const runtime = (globalThis as unknown as { chrome: { runtime: { id?: string } } }).chrome
      .runtime
    const previousId = runtime.id
    runtime.id = undefined
    try {
      const first = dispatchWithResponse({ type: 'content:ping', payload: {} })
      assert.equal(first.result, false)
      assert.deepEqual(first.response, { ok: false, stale: true })

      const root = document.getElementById('immersive-translate-modal-root')
      assert.ok(root, '应弹出错误弹窗')
      const sr = root!.shadowRoot!
      assert.match(
        sr.querySelector('.immersive-translate-modal-body')?.textContent ?? '',
        /插件上下文失效请刷新页面重试/,
      )
      assert.equal(sr.querySelector('.immersive-translate-btn')?.textContent, '刷新页面')

      const second = dispatchWithResponse({ type: 'content:ping', payload: {} })
      assert.deepEqual(second.response, { ok: false, stale: true })
      assert.equal(
        document.querySelectorAll('#immersive-translate-modal-root').length,
        1,
        '重复失效不应叠加弹窗',
      )
    } finally {
      runtime.id = previousId
    }
  })
})
