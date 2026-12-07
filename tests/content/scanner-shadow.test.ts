/**
 * **Shadow DOM 段落扫描**（F-327 / F-330）。
 *
 * 背景：原版遍历器 `il()`（`content_main.js`）显式支持影子根——
 * ```js
 * i.shadowRoot?.firstElementChild && n.push({node: i.shadowRoot.firstElementChild, depth: o + 1})
 * ```
 * 本项目此前只走 `node.childNodes`（宿主元素的 `childNodes` **不含**影子树）
 * ⇒ Web Components 里的文本完全不翻。
 *
 * ⚠️ **穿透之后暴露的真实缺陷（F-331，2026-12-07）**：
 * 影子根里的段落看起来「翻了两次」（wrapper 计数 2 vs 原版 1），
 * 但第二个并不是译文——它是**没被清掉的 loading 占位**：
 * ```html
 * <font class="notranslate immersive-translate-target-wrapper" translate="no"
 *       data-immersive-translate-loading-id="2" id="imt-loading-2">
 *   &nbsp; <font class="immersive-translate-loading-spinner notranslate"></font>
 * </font>
 * ```
 * 根因：`clearLoadingByIds()` / `clearAllLoading()` 用 `document.querySelectorAll`，
 * **不穿透影子根**，而原版遍历器 `il()` 是自建 DFS（显式支持 `shadowRoot`）
 * ⇒ 影子树里的 loading 永久残留。修复见 `src/content/loading.ts` 的
 * `queryAllDeep()`；对应用例在 `tests/content/loading.test.ts`。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { JSDOM } from 'jsdom'
import { scanParagraphs, type ParagraphThresholds } from '../../src/content/scanner.ts'

const THRESHOLDS: ParagraphThresholds = {
  blockMinWordCount: 4,
  blockMinTextCount: 24,
  paragraphMinTextCount: 2,
  paragraphMinWordCount: 1,
}

function makeDom(bodyHtml: string) {
  const dom = new JSDOM(`<!doctype html><html><body>${bodyHtml}</body></html>`)
  // 扫描器用 `Node.TEXT_NODE` / `Node.ELEMENT_NODE` 等全局常量（浏览器语义），
  // node --test 环境里没有 ⇒ 每个用例挂一次 jsdom 的实现（同仓其它测试的做法）。
  ;(globalThis as unknown as { Node: unknown }).Node = dom.window.Node
  ;(globalThis as unknown as { Element: unknown }).Element = dom.window.Element
  ;(globalThis as unknown as { HTMLElement: unknown }).HTMLElement = dom.window.HTMLElement
  return dom
}

describe('Shadow DOM 扫描', () => {
  it('开放影子根里的段落会被扫到（对照 F-327）', () => {
    const dom = makeDom('<div id="host"></div>')
    const doc = dom.window.document
    const host = doc.getElementById('host')!
    const shadow = host.attachShadow({ mode: 'open' })
    shadow.innerHTML = '<p>This paragraph lives inside an open shadow root.</p>'

    const { paragraphs } = scanParagraphs({
      root: doc.body,
      ...THRESHOLDS,
      skipOwnTranslations: true,
    })
    const texts = paragraphs.map((p) => p.text.replace(/\s+/g, ' ').trim())
    assert.equal(
      texts.filter((t) => t.includes('inside an open shadow root')).length,
      1,
      `shadow 段落应恰好出现 1 次，实际：${JSON.stringify(texts)}`,
    )
  })

  it('嵌套影子根（两层）同样被扫到', () => {
    const dom = makeDom('<div id="outer"></div>')
    const doc = dom.window.document
    const outerHost = doc.getElementById('outer')!
    const outer = outerHost.attachShadow({ mode: 'open' })
    outer.innerHTML = '<div id="inner"></div>'
    const innerHost = outer.getElementById('inner')!
    const inner = innerHost.attachShadow({ mode: 'open' })
    inner.innerHTML = '<p>This paragraph is two shadow roots deep.</p>'

    const { paragraphs } = scanParagraphs({
      root: doc.body,
      ...THRESHOLDS,
      skipOwnTranslations: true,
    })
    const texts = paragraphs.map((p) => p.text.replace(/\s+/g, ' ').trim())
    assert.equal(texts.filter((t) => t.includes('two shadow roots deep')).length, 1)
  })

  it('`translate="no"` 元素整棵跳过（原版 M9 第一条）', () => {
    const dom = makeDom(`
      <p translate="no">This paragraph is explicitly marked untranslatable.</p>
      <p>This normal paragraph should still be collected by the scanner.</p>
    `)
    const doc = dom.window.document
    const { paragraphs } = scanParagraphs({
      root: doc.body,
      ...THRESHOLDS,
      skipOwnTranslations: true,
    })
    const texts = paragraphs.map((p) => p.text.replace(/\s+/g, ' ').trim())
    assert.equal(
      texts.some((t) => t.includes('explicitly marked untranslatable')),
      false,
    )
    assert.equal(
      texts.some((t) => t.includes('should still be collected')),
      true,
    )
  })

  it('`.notranslate` 元素整棵跳过（原版 M9 第一条）', () => {
    const dom = makeDom(`
      <p class="notranslate">This paragraph carries the notranslate class.</p>
      <p>This other paragraph remains translatable for the scanner.</p>
    `)
    const doc = dom.window.document
    const { paragraphs } = scanParagraphs({
      root: doc.body,
      ...THRESHOLDS,
      skipOwnTranslations: true,
    })
    const texts = paragraphs.map((p) => p.text.replace(/\s+/g, ' ').trim())
    assert.equal(
      texts.some((t) => t.includes('carries the notranslate class')),
      false,
    )
    assert.equal(
      texts.some((t) => t.includes('remains translatable')),
      true,
    )
  })
})
