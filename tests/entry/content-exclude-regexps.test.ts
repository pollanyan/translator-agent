/**
 * 内容脚本：`excludeRegexps` 的文本保护（v0.0.66 · ALIGNMENT F-077）。
 *
 * 原版逐字证据：
 * - `mee()`（`recovery-v1.34.4-unpack/wakaru-unpack/content_main-entry-auto/mK_2.js:10871-10915`）：
 *   ```js
 *   let i = {}; let o = text; let counter = 1001;
 *   let s = (c)=> delimiters.length > 2
 *     ? `<${delimiters[2]}${c}></${delimiters[2]}${c}>`
 *     : `${delimiters[0]}${c}${delimiters[1]}`;
 *   let l = (c, g)=>{ let m = counter++; let p = s(m); i[`${m}`] = HV(g); return c.replace(g, p); };
 *   excludeRegexps.forEach((c)=>{ let g = new RegExp(c, "gi"); o = o.replace(g, l); });
 *   (secretRegexpsV2 || NC).forEach(({ include, exclude })=>{ ... });
 *   ```
 *   调用点 `:23910`：`mee(fe.text, t.rule.excludeRegexps, t.rule.secretRegexpsV2, delimiters)`
 *   ⇒ **只作用于纯文本形态**（HTML 形态发的是没过 `mee()` 的 `s.html`）。
 * - 还原：`RC({text: translatedText, delimiters, variables: ue.variables})`（`:24079`）。
 * - `isOnlyPlaceholder` ⇒ 原版**不发请求**（`:24060` 直接返回 `pureText`）。
 * - 出厂 `generalRule.excludeRegexps`（`recovery-v1.34.4-unpack/original-default-config.json`）：
 *   `["(&lt;\\/?[a-zA-Z0-9]+(?:[^&gt;]*?)&gt;)", "(^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})", "(<canvas>)"]`
 *   ⇒ 段首邮箱会被保护。
 *
 * 本测试固定：**段首邮箱不发给引擎**（换成占位符），译文回来后还原成原文。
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
      <p id="p1">user@example.com Please contact us for more details.</p>
      <p id="p2">support@example.org</p>
    </main>
  </body>
</html>`

let installed: Installed
let dom: ReturnType<typeof installDom>
let state: MockState
const sentTexts: string[] = []

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  switch (msg.type) {
    case 'config:get': {
      const { settings } = parseUserSettings({
        targetLanguage: 'zh-CN',
        translationMode: 'dual',
        generalRule: {},
      })
      return {
        ok: true,
        data: {
          value: settings,
          // Google 形态：分隔符 `{ }`、**不走** HTML 形态
          // （原版 `gc()` mK_2.js:10823 —— 分隔符与形态无关）。
          rich: {
            enableRichTranslate: true,
            placeholderDelimiters: ['{', '}'],
            htmlForm: false,
          },
          batch: DEFAULT_BATCH_LIMITS,
          ruleIds: [],
        },
      }
    }
    case 'translate:with-service': {
      const texts = (msg.payload?.texts as string[]) ?? []
      sentTexts.push(...texts)
      return { ok: true, data: { text: texts.map((t) => `译:${t}`), serviceIds: ['google'] } }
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
  dom = installDom(PAGE_HTML, 'https://example.com/contact')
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

describe('内容脚本：excludeRegexps 文本保护（原版 mee()）', () => {
  it('段首邮箱不发给引擎，译文回来后还原成原文', async () => {
    sentTexts.length = 0
    dispatch({
      type: 'translate:start',
      payload: { to: 'zh-CN', area: 'body', toPageEnd: true },
    })
    await flush(30)

    assert.ok(sentTexts.length > 0, '应发起翻译请求')
    assert.ok(
      sentTexts.some((t) => t.includes('{1001}')),
      `请求文本应含占位符（实际：${JSON.stringify(sentTexts)}）`,
    )
    assert.ok(
      !sentTexts.some((t) => t.includes('user@example.com')),
      `请求文本不应含邮箱原文（实际：${JSON.stringify(sentTexts)}）`,
    )

    const p1 = document.querySelector('#p1')
    assert.ok(p1, '段落应仍在页面上')
    assert.match(p1.parentElement?.textContent ?? '', /user@example\.com/, '译文应把邮箱还原成原文')
  })

  it('整段都是邮箱的段落不发给引擎（原版 isOnlyPlaceholder）', async () => {
    assert.ok(
      !sentTexts.some((t) => t.includes('support@example.org')),
      `整段邮箱不应发给引擎（实际：${JSON.stringify(sentTexts)}）`,
    )
    const wrappers = document.querySelectorAll('#p2 ~ .immersive-translate-target-wrapper')
    assert.equal(wrappers.length, 0, '整段邮箱不应产生译文元素')
  })
})
