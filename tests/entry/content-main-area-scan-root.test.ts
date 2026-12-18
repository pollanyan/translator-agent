/**
 * 内容脚本：`"main"` 口径的**扫描根**不收窄（v0.0.65 · ALIGNMENT D-019 第二步）。
 *
 * 原版逐字证据：
 * - `mge()`（`recovery-v1.34.4-unpack/wakaru-unpack/content_main-entry-auto/entry.js:24784-24827`）：
 *   ```js
 *   let { bodyIsRoot, bodyNode, articleNode, preElements } = await hp("body_filter_ms", () => pge(e, Si(e.ctx)));
 *   if (bodyNode && articleNode) { ...preElements...; await hp("build_container_ms", () => jp(bodyNode, e)); }
 *   if (bodyIsRoot) { return; }                       // ← 只有 bodyIsRoot 才提前结束
 *   let l = rule.mainFrameSelector ? [...document.querySelectorAll(rule.mainFrameSelector || "")] : [];
 *   if (l.length <= 0) { l = [document.body]; }
 *   for (let u of l) { await hp("build_container_ms", () => jp(u, e)); }
 *   ```
 *   ⇒ `bodyNode` / `articleNode` **不收窄扫描根**：先 `jp(bodyNode)` 建容器，
 *   之后（除非 `bodyIsRoot`，出厂 `false`）仍然 `jp(document.body)` 扫整页。
 *   `bodyNode` 只用于 ① 容器构建顺序 ② AI 术语上下文分组（`a2()` 的
 *   `inArticleContext`）③ 长页复用（`oqe()`）。
 * - `Si()`（同文件 `:19069-19152`）：`main` 与 `body` 的差别只在**排除项**
 *   （`body` 清空 `selectors` / `excludeSelectors` / `excludeSelectorsRegexes`），
 *   **不在扫描根**。
 *
 * 实测证据（2026-11-25，edge 快照 P4-C1，main 口径两侧对照）：
 * - 原版 main 口径译文段落 **421**，body 口径 **424**（只差 3 段）⇒ 原版 main ≈ body；
 * - 原版 main 口径**照译** `#bodyContent` 之外的 TOC / 外观设置侧栏 `<NAV>`
 *   （12 段：`hide` / `(Top)` / `Bibliography` / `Appearance` / `Dark` …）；
 * - 我们此前按 `articleSelector`（维基 = `#bodyContent`）收敛扫描根
 *   ⇒ 这 12 段全漏，官方比较器判定 **漏译 12/421 (2.9%) > 2.0% 门限**。
 *
 * 本测试固定：**`main` 口径下 `#bodyContent` 之外的 `<nav>` 段落照样翻译**。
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
  type MockState,
} from './mock-env.ts'

const PAGE_HTML = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>Original page title</title></head>
  <body>
    <main id="content">
      <article id="bodyContent">
        <p>This paragraph lives inside the article container of the page.</p>
      </article>
      <nav id="toc">
        <p>This paragraph lives outside the article container in the side navigation.</p>
      </nav>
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
      // 模拟「generalRule + 维基站点规则」的**合并结果**：
      // - `bodyRule.add` ⇒ `bodySelector: '#content'` / `articleSelector: '#bodyContent'`
      //   （原版 `recovery-v1.34.4-unpack/original-default-config.json` rules[].id=wikipedia）；
      // - 站点规则的**裸键** `excludeSelectors` **替换** general 的 `["[default-translate]"]`
      //   （原版 `Fr()`，`content_main/MG.js:672`）⇒ `[default-translate]` 排除项
      //   在合并后不存在 ⇒ 原版 main 口径**照译** `<nav>`。
      const { settings } = parseUserSettings({
        targetLanguage: 'zh-CN',
        translationMode: 'dual',
        generalRule: {
          bodyRule: {
            enable: true,
            bodySelector: '#content',
            articleSelector: '#bodyContent',
          },
          excludeSelectors: [
            '.mw-editsection',
            '.mw-cite-backlink',
            '#p-lang-btn',
            '#right-navigation',
            '#p-associated-pages',
            '.vector-header',
          ],
        },
      })
      return {
        ok: true,
        data: { value: settings, rich: null, batch: DEFAULT_BATCH_LIMITS, ruleIds: ['wikipedia'] },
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
  dom = installDom(PAGE_HTML, 'https://en.wikipedia.org/wiki/Some_Article')
  installVisibleIntersectionObserver()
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

describe('内容脚本：main 口径的扫描根（原版 mge()）', () => {
  it('正文容器之外的 <nav> 段落照样翻译（扫描根恒为整页）', async () => {
    translateCalls = 0
    dispatch({
      type: 'translate:start',
      payload: { to: 'zh-CN', area: 'main', toPageEnd: true },
    })
    // D-219：自动翻译恢复 `dynamic` 后可能与本用例的 `translate:start` 并发；
    // 等译文容器真正落位（原版批次窗口 250ms）。
    const deadline = Date.now() + 2000
    while (
      Date.now() < deadline &&
      document.querySelectorAll('.immersive-translate-target-wrapper').length < 2
    ) {
      await new Promise<void>((resolve) => setTimeout(resolve, 20))
      await flush(4)
    }
    assert.ok(translateCalls >= 1, '应发起翻译请求')

    const article = document.querySelector('#bodyContent p')
    const nav = document.querySelector('#toc p')
    assert.ok(article, '正文段落应仍在页面上')
    assert.ok(nav, '侧栏段落应仍在页面上')

    const wrappers = document.querySelectorAll('.immersive-translate-target-wrapper')
    assert.equal(
      wrappers.length,
      2,
      `main 口径应翻译正文与侧栏两段（实际 ${wrappers.length} 个译文容器）`,
    )
    assert.match(
      nav.parentElement?.textContent ?? '',
      /译:This paragraph lives outside the article container/,
      '正文容器之外的侧栏段落应被翻译',
    )
  })
})
