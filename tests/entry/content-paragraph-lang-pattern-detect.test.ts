/**
 * 内容脚本：URL 命中 `translationParagraphLanguagePattern` ⇒ 强制逐段语言检测（v0.0.55）。
 *
 * 原版口径：
 * - `dh(e, t)`（`all-functions.js:6290`）= URL 模式 + 选择器模式判定。
 * - `Lr()`（`mK_2.js:18343-18370`）用 `dh(url, translationParagraphLanguagePattern)`
 *   得出 `isDetectParagraphLanguage`。
 * - `entry.js:23185`：`isDetectParagraphLanguage: rule.detectParagraphLanguage || ctx.state.isDetectParagraphLanguage`
 * - `s2()`（`all-functions.js:10277`）：`if (r.isDetectParagraphLanguage) b = "auto";`
 *   ⇒ 请求的 `from` 用**逐段检测结果**，而不是用户指定的源语言。
 *
 * 本测试：URL = `https://www.reddit.com/r/test`（命中出厂 patterns 里的 `www.reddit.com`），
 * 用户把源语言固定成 `en`。
 * ⇒ 段落请求的 `from` 必须是逐段检测的 `'auto'`，而不是用户指定的 `'en'`。
 * （对照组见 `content-paragraph-lang-pattern-off.test.ts`：URL 不命中 ⇒ from = 'en'。）
 *
 * ⚠️ 页面**标题**走独立路径（原版 `SN()`，`entry.js:16327`）⇒ 标题请求仍用用户指定的
 * 源语言 `en`，与原版一致 —— 故断言只针对段落文本。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { DEFAULT_BATCH_LIMITS } from '../../src/shared/batching.ts'
import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import {
  flush,
  installChromeMock,
  installDom,
  installVisibleIntersectionObserver,
  type Installed,
} from './mock-env.ts'

const PAGE_HTML = `<!doctype html>
<html lang="ja">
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
const requests: { text: string; from: string }[] = []

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  switch (msg.type) {
    case 'config:get': {
      // 源语言固定为 `en`（client 侧指定）；`translationParagraphLanguagePattern` 用出厂默认值。
      // `translationLanguagePattern.matches: ['en']` 只是为了让页面**自动翻译**
      // （页面语言 = 用户指定的 en ≠ 目标语言 zh-CN）—— 与本测试要验证的「逐段检测」无关。
      const { settings } = parseUserSettings({
        targetLanguage: 'zh-CN',
        sourceLanguage: 'en',
        translationLanguagePattern: { matches: ['en'], excludeMatches: [] },
      })
      return {
        ok: true,
        data: { value: settings, rich: null, batch: DEFAULT_BATCH_LIMITS, ruleIds: [] },
      }
    }
    case 'translate:with-service': {
      const from = String(msg.payload?.from ?? '')
      const texts = (msg.payload?.texts as string[]) ?? []
      for (const text of texts) requests.push({ text, from })
      return { ok: true, data: { text: texts.map((t) => `译:${t}`), serviceIds: ['bing'] } }
    }
    case 'detect:language':
      return {
        ok: true,
        data: {
          // 逐段检测返回 `ja`（**故意不同于**用户指定的源语言 `en`）⇒
          // 「用逐段检测结果」与「用用户指定的源语言」在请求的 `from` 上可区分。
          results: ((msg.payload?.texts as string[]) ?? []).map((text) => ({ text, lang: 'ja' })),
        },
      }
    default:
      return { ok: true, data: {} }
  }
}

before(async () => {
  installed = installChromeMock({ sendMessage: respond })
  dom = installDom(PAGE_HTML, 'https://www.reddit.com/r/test')
  installVisibleIntersectionObserver()
  await import('../../src/content/index.ts')
  const deadline = Date.now() + 3000
  while (Date.now() < deadline && !requests.some((item) => item.text.includes('first paragraph'))) {
    await new Promise((resolve) => setTimeout(resolve, 20))
    await flush(4)
  }
  await flush(30)
})

after(() => {
  dom.restore()
  installed.restore()
})

describe('内容脚本：URL 命中 translationParagraphLanguagePattern ⇒ 强制逐段检测', () => {
  it('发起了段落翻译请求', () => {
    const paragraph = requests.find((item) => item.text.includes('first paragraph'))
    assert.ok(paragraph, `应发起段落翻译请求，实际请求：${JSON.stringify(requests)}`)
  })

  it('段落请求的 from 是逐段检测结果（auto），不是用户指定的源语言（en）', () => {
    const paragraph = requests.find((item) => item.text.includes('first paragraph'))
    assert.ok(paragraph)
    assert.equal(
      paragraph.from,
      'auto',
      '命中 translationParagraphLanguagePattern ⇒ from 用逐段检测结果（原版 s2() 的 b="auto"）',
    )
  })
})
