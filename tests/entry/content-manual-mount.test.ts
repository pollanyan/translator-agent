/**
 * F-233 回归：**手动翻译**（`translate:start`）必须挂载悬停监听。
 *
 * 缺陷背景（v0.0.232 修复）：`mountInteractiveTranslation()` 此前只在
 * `clearTransientUi()`（取消）与 `init()` 的自动翻译分支调用，
 * `translatePage()`（手动翻译）里没有 ⇒ 用户点 popup 翻译后悬停/划词完全不工作。
 *
 * 原版证据（`entry.js:115745-115760`）：
 *   `initPage()` = `e7(e,"init"); initialize(e); ADe(e); Vx(e); b9(e); await bw(e)`
 *   ⇒ `Vx(e)`（挂载悬停+划词）**每次翻译都执行**。
 *
 * 可观测代理：`mountMouseHover()` 会 `window.addEventListener('mousemove', …)`。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import { flush, installChromeMock, installDom, type MockState } from './mock-env.ts'

const PAGE_HTML = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>Manual translate fixture</title></head>
  <body>
    <main>
      <p>This paragraph has enough words to be picked up by the paragraph scanner.</p>
      <p>A second paragraph also long enough for the translation pipeline to handle.</p>
    </main>
  </body>
</html>`

const SETTINGS = parseUserSettings({
  service: 'google',
  targetLanguage: 'zh-CN',
  sourceLanguage: 'auto',
  generalRule: { mouseHoverHoldKey: 'Auto' },
  selectionTranslation: { enable: true },
}).settings

describe('手动翻译必须挂载交互监听（F-233 回归）', () => {
  it('translate:start 后 window 上出现 mousemove 监听（悬停已挂载）', async () => {
    // 首次 `config:get`（`init()` 的 `loadSettings()`）返回 **null**：
    // 模拟「自动翻译关闭 / 用户从 popup 手动触发」的真实场景 —— 此时
    // `init()` 的 `if (settings)` 分支不执行，`mountInteractiveTranslation()`
    // 只在 `translatePage()` 里被调用（正是 F-233 补的那行）。
    let configGetCount = 0
    const state: MockState = installChromeMock({
      sendMessage: (message) => {
        const msg = message as { type: string; payload?: Record<string, unknown> }
        if (msg.type === 'config:get') {
          configGetCount += 1
          if (configGetCount === 1) return { ok: true, data: { value: null } }
          return { ok: true, data: { value: SETTINGS } }
        }
        if (msg.type === 'translate:request') {
          const texts = (msg.payload?.texts as string[] | undefined) ?? []
          return { ok: true, data: { translations: texts.map(() => '译文') } }
        }
        return { ok: true, data: {} }
      },
    }).state
    installDom(PAGE_HTML)

    const registered: string[] = []
    const original = window.addEventListener.bind(window)
    window.addEventListener = ((type: string, ...rest: unknown[]) => {
      registered.push(String(type))
      return (original as unknown as (...a: unknown[]) => void)(type, ...rest)
    }) as typeof window.addEventListener

    try {
      await import('../../src/content/index.ts')
      await flush(200)

      const listener = state.messageListeners[0]
      assert.ok(listener, 'content 应注册 onMessage 监听器')

      // 手动翻译（不是自动翻译分支）。
      listener({ type: 'translate:start', payload: { toPageEnd: true } }, {}, () => {})
      await flush(300)

      const types = [...new Set(registered)]
      assert.ok(
        types.includes('mousemove'),
        `手动翻译后应注册 mousemove 监听（实际注册：${types.join(',') || '无'}）`,
      )
    } finally {
      window.addEventListener = original
    }
  })
})
