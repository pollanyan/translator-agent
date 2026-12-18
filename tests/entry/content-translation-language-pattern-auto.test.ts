/**
 * 内容脚本：页面级「总是翻译 {语言} 页面」（v0.0.52 · ALIGNMENT F-068）。
 *
 * 原版口径（`content_main/entry.js:111701-111724` 的 `mpt()`）：
 * ```js
 * if (!r && t != "auto" && !Yr(t, e.targetLanguage, {ignoreZhCNandZhTW: e.rule.ignoreZhCNandZhTW})
 *     && Ahe(t, e.config.translationLanguagePattern)) r = true;
 * ```
 * ⇒ 页面语言命中 `translationLanguagePattern.matches` 且**不等于目标语言**
 * ⇒ 打开页面即自动翻译。
 *
 * `Ahe()`（`entry.js:46930-46950`）：`excludeMatches` 优先（命中 ⇒ 不自动翻译）、
 * `<all>` = 全语言、含 `*` 的项按正则匹配。
 *
 * 出厂两个数组都是空的 ⇒ 默认不生效（本测试覆盖命中后的行为）。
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
let translateCalls = 0

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  switch (msg.type) {
    case 'config:get': {
      const { settings } = parseUserSettings({
        targetLanguage: 'zh-CN',
        translationLanguagePattern: { matches: ['en'], excludeMatches: [] },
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
  dom = installDom(PAGE_HTML, 'https://example.com/page')
  installVisibleIntersectionObserver()
  await import('../../src/content/index.ts')
  // 初始化要过 domready 门（原版 `init_page_daily`，最多 100 ms）+ 主框架文本门槛
  // + 页面级语言投票 + 原版动态渲染批次窗口（250ms）⇒ 轮询等译文落位。
  const deadline = Date.now() + 3000
  while (Date.now() < deadline && !/译:/.test(document.body.innerHTML)) {
    await new Promise((resolve) => setTimeout(resolve, 20))
    await flush(4)
  }
  await flush(30)
})

after(() => {
  dom.restore()
  installed.restore()
})

describe('内容脚本：translationLanguagePattern.matches 命中 ⇒ 自动翻译', () => {
  it('页面语言命中 matches 且 ≠ 目标语言 ⇒ 打开页面即自动翻译', () => {
    assert.ok(
      translateCalls >= 1,
      '页面语言 en 命中 matches 且目标语言是 zh-CN ⇒ 应自动发起翻译（原版 mpt()）',
    )
  })

  it('译文落到页面上', () => {
    assert.match(document.body.innerHTML, /译:/, '译文应落到页面上')
  })
})
