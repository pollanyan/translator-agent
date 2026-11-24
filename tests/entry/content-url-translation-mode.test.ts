/**
 * 内容脚本：网址覆写**翻译模式**（v0.0.63 · ALIGNMENT F-076）。
 *
 * 原版逐字证据：
 * - `See()`（`content_main/mK_2.js:11253-11271`）：
 *   ```js
 *   let o = e.config.translationModeUrlPattern?.dualMatches?.find((s) => gt(e.url, s));
 *   if (e.config.translationModeUrlPattern?.translationMatches?.find((s) => gt(e.url, s))) {
 *       return "translation";
 *   }
 *   if (o) { return "dual"; }
 *   ```
 *   ⇒ **`translationMatches` 优先于 `dualMatches`**；都没命中 ⇒ `null`（保留用户设定）。
 * - 调用点 `content_main/entry.js:110646-110651`：
 *   ```js
 *   let r = See(e, e_sourceLanguage);
 *   if (r) { e = await getGlobalContext(Un(), { translationMode: r }); }
 *   ```
 *   ⇒ **网址命中时覆写用户设定的模式**。
 *
 * 本测试固定：网址命中 `translationModeUrlPattern.translationMatches`
 * ⇒ 即使用户设定为「双语」，也按「仅译文」渲染（原文被摘除）。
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
    </main>
  </body>
</html>`

let installed: Installed
let dom: ReturnType<typeof installDom>
let state: MockState
let translateCalls = 0

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  switch (msg.type) {
    case 'config:get': {
      const { settings } = parseUserSettings({
        targetLanguage: 'zh-CN',
        translationMode: 'dual',
        translationModeUrlPattern: {
          dualMatches: [],
          translationMatches: ['example.com'],
        },
      })
      return {
        ok: true,
        data: { value: settings, rich: null, batch: DEFAULT_BATCH_LIMITS, ruleIds: [] },
      }
    }
    case 'translate:with-service': {
      translateCalls++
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

describe('内容脚本：网址覆写翻译模式（原版 See()）', () => {
  it('命中 translationMatches ⇒ 按「仅译文」渲染（原文被摘除）', async () => {
    translateCalls = 0
    dispatch({
      type: 'translate:start',
      payload: { to: 'zh-CN', area: 'body', toPageEnd: true },
    })
    await flush(30)
    assert.ok(translateCalls >= 1, '应发起翻译请求')
    const paragraph = document.querySelector('main p')
    assert.ok(paragraph, '段落应仍在页面上')
    // 仅译文模式：段落本身被改写成译文（原版 `rO()` in-place 或 classic
    // replacement 两条路都会把原文摘除），并打上「仅译文」标记。
    assert.equal(
      paragraph.getAttribute('data-imt-translation-only'),
      '1',
      '命中 translationMatches ⇒ 段落应按仅译文模式改写',
    )
    assert.match(paragraph.textContent ?? '', /译:/, '段落内应是译文')
    assert.equal(
      document.querySelectorAll('main p').length,
      1,
      '仅译文模式不应额外插入并排的双语译文段落',
    )
  })
})
