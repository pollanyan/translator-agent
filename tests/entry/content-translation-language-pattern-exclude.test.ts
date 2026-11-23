/**
 * 内容脚本：段落级「从不翻译 {语言}」（v0.0.52 · ALIGNMENT F-068）。
 *
 * 原版口径（`s2()`，`all-functions.js:10277`）：
 * ```js
 * let h = r.excludeLanguages || [];
 * ...
 * Yr(y, f, {ignoreZhCNandZhTW: r.ignoreZhCNandZhTW})
 *   || (h.length > 0 && h.some(S => Yr(y, S, {ignoreZhCNandZhTW: r.ignoreZhCNandZhTW})))
 *   ? (complete(m, t, ""), null)   // 命中 ⇒ 该段不翻译
 *   : (complete(m, t, u || s || ""), t)
 * ```
 * `h` 来自 `bO()`（`all-functions.js:10196`）的
 * `excludeLanguages: n ? [] : u.config.translationLanguagePattern.excludeMatches`
 * ⇒ 段落语言命中 `excludeMatches` ⇒ 该段**不发给引擎**。
 *
 * 出厂两个数组都是空的 ⇒ 默认不生效（本测试覆盖命中后的行为）。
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
const requestedTexts: string[] = []

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  switch (msg.type) {
    case 'config:get': {
      const { settings } = parseUserSettings({
        targetLanguage: 'zh-CN',
        translationLanguagePattern: { matches: [], excludeMatches: ['en'] },
      })
      return {
        ok: true,
        data: { value: settings, rich: null, batch: DEFAULT_BATCH_LIMITS, ruleIds: [] },
      }
    }
    case 'translate:with-service': {
      const texts = (msg.payload?.texts as string[]) ?? []
      requestedTexts.push(...texts)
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
  // 初始化要过 domready 门（最多 100 ms）+ 主框架文本门槛 + 页面级语言投票。
  await new Promise((resolve) => setTimeout(resolve, 500))
  await flush(30)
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

describe('内容脚本：translationLanguagePattern.excludeMatches 命中 ⇒ 该段不翻译', () => {
  it('页面启动时不自动翻译（matches 为空 ⇒ Ahe() 不命中）', () => {
    assert.deepEqual(requestedTexts, [], 'matches 为空 ⇒ 页面语言命中不了 ⇒ 不自动翻译')
  })

  it('手动翻译时命中 excludeMatches 的段落不发给引擎（原版 s2()）', async () => {
    requestedTexts.length = 0
    dispatch({
      type: 'translate:start',
      payload: { to: 'zh-CN', from: 'en', area: 'body', toPageEnd: true },
    })
    await flush(30)
    // ⚠️ 页面**标题**走独立路径（原版 `SN()`，entry.js:16327），
    // 原版的 `excludeMatches` 只作用在段落级（`s2()`）⇒ 标题仍会单独翻一次。
    const paragraphRequests = requestedTexts.filter((text) => text !== 'Original page title')
    assert.deepEqual(
      paragraphRequests,
      [],
      '段落语言 en 命中 excludeMatches ⇒ 不应发出任何段落翻译请求（原版 s2() 命中即跳过）',
    )
    assert.doesNotMatch(document.body.innerHTML, /译:/, '页面上不应出现译文')
  })
})
