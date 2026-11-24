/**
 * 内容脚本：网址强制的**源语言**（v0.0.63 · ALIGNMENT F-076）。
 *
 * 原版逐字证据：
 * - `Lr()`（`content_main/mK_2.js:18377-18394`）：把各语言的 `matches`
 *   汇总成「模式 → 语言码」映射，`dy(url, keys)` 命中 ⇒
 *   `o = O[U] ?? "auto"`，并调 `xa(O[U])`。
 * - `xa(e)`（`mK_2.js:2866-2868`）= `_S = e` ⇒ **改写用户指定的源语言**；
 *   `RS()`（`mK_2.js:2875-2877`）返回 `_S` ⇒ 请求的 `from` 用它；
 *   `xr()`（`mK_2.js:2869-2874`）也优先返回它 ⇒ 它是 `Tt()` 的第三候选。
 * - `entry.js:110641-110644`：`e_sourceLanguage = e.sourceLanguage;`
 *   非 `"auto"` ⇒ **不再做页面语言检测**。
 *
 * 本测试固定：网址命中 `sourceLanguageUrlPattern` ⇒ 请求的 `from` = 该语言码
 * （而不是用户设置，也不是页面语言检测结果）。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { DEFAULT_BATCH_LIMITS } from '../../src/shared/batching.ts'
import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import { flush, installChromeMock, installDom, type Installed, type MockState } from './mock-env.ts'

const PAGE_HTML = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>Original page title</title></head>
  <body>
    <main>
      <h1>Article heading</h1>
      <p>This is the first paragraph with enough words to be translated.</p>
      <p>Here is another paragraph that should also go through the pipeline.</p>
    </main>
  </body>
</html>`

let installed: Installed
let dom: ReturnType<typeof installDom>
let state: MockState
let translateCalls = 0
const requestedFrom: string[] = []

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  switch (msg.type) {
    case 'config:get': {
      const { settings } = parseUserSettings({
        targetLanguage: 'zh-CN',
        sourceLanguage: 'auto',
        sourceLanguageUrlPattern: { ja: { matches: ['example.com'] } },
      })
      return {
        ok: true,
        data: { value: settings, rich: null, batch: DEFAULT_BATCH_LIMITS, ruleIds: [] },
      }
    }
    case 'translate:with-service': {
      translateCalls++
      requestedFrom.push(String((msg.payload?.from as string) ?? ''))
      const texts = (msg.payload?.texts as string[]) ?? []
      return { ok: true, data: { text: texts.map((t) => `译:${t}`), serviceIds: ['bing'] } }
    }
    case 'detect:language':
      return {
        ok: true,
        data: {
          results: ((msg.payload?.texts as string[]) ?? []).map((text) => ({ text, lang: 'en' })),
        },
      }
    default:
      return { ok: true, data: {} }
  }
}

before(async () => {
  installed = installChromeMock({ sendMessage: respond })
  state = installed.state
  dom = installDom(PAGE_HTML, 'https://example.com/page')
  await import('../../src/content/index.ts')
  await flush(8)
})

after(() => {
  dom.restore()
  installed.restore()
})

function dispatch(message: unknown): boolean | void {
  const listener = state.messageListeners[0]
  if (!listener) throw new Error('content 未注册 onMessage 监听器')
  return listener(message, {}, () => {})
}

describe('内容脚本：网址强制的源语言（原版 Lr() + xa()）', () => {
  it('命中 sourceLanguageUrlPattern ⇒ 请求的 from 用强制语言', async () => {
    translateCalls = 0
    requestedFrom.length = 0
    dispatch({
      type: 'translate:start',
      payload: { to: 'zh-CN', area: 'body', toPageEnd: true },
    })
    await flush(30)
    assert.ok(translateCalls >= 1, '应发起翻译请求')
    assert.ok(
      requestedFrom.every((from) => from === 'ja'),
      `请求的 from 应全部是强制语言 ja，实际：${JSON.stringify(requestedFrom)}`,
    )
  })
})
