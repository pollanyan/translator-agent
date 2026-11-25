/**
 * F-082：扫描阶段的长段落自动换行（原版 `F(j)` @17400-17402 → `Ice()`）。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main-entry-auto/entry.js:17400-17402
 * ```js
 * if (lineBreakMaxTextCount > 0 && !filterRule.advanceTransformPreTagNewLine && z.length >= lineBreakMaxTextCount) {
 *     Ice(j, lineBreakMaxTextCount, filterRule.customAbbreviations);
 * }
 * ```
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { JSDOM } from 'jsdom'
import { scanParagraphs } from '../../src/content/scanner.ts'
import { DATA_LONG_BREAK_BR, DATA_LONG_BREAK_HR } from '../../src/shared/constants.ts'

const THRESHOLDS = {
  blockMinWordCount: 4,
  blockMinTextCount: 24,
  paragraphMinTextCount: 2,
  paragraphMinWordCount: 1,
}

function setup(html: string): JSDOM {
  const dom = new JSDOM(html, { pretendToBeVisual: true })
  globalThis.document = dom.window.document
  globalThis.Node = dom.window.Node
  globalThis.NodeFilter = dom.window.NodeFilter
  globalThis.Element = dom.window.Element
  globalThis.HTMLElement = dom.window.HTMLElement
  globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window)
  return dom
}

describe('长段落自动换行（扫描阶段）', () => {
  it('阈值 > 0 且文本够长 ⇒ 插 <br> 切开文本节点，且**每段各自成段**', () => {
    const dom = setup(
      '<!doctype html><body><p id="p">这是第一句。这是第二句！这是第三句？</p></body>',
    )
    const { paragraphs } = scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
      lineBreakMaxTextCount: 6,
    })

    // 原版：`<br>` 是块级（`al()`）⇒ 在 `<br>` 处落段 ⇒ **每段一个段落**。
    // 实测（原版 v1.34.4 · Edge headless · 双语模式 · lineBreakMaxTextCount=20）：
    // 4 段文本 ⇒ 源 DOM 里 4 个文本节点 + 3 个 `<br data-imt-split-line="1">`
    // ⇒ 4 个译文元素。
    assert.equal(paragraphs.length, 3, '三段 ⇒ 三个段落')
    assert.deepEqual(
      paragraphs.map((p) => p.text),
      ['这是第一句。', '这是第二句！', '这是第三句？'],
    )
    assert.equal(paragraphs[0].nodes.length, 1, '每段一个文本节点')

    const brs = dom.window.document.querySelectorAll(`br[${DATA_LONG_BREAK_BR}="1"]`)
    assert.equal(brs.length, 2, '两处 <br>')
    const dividers = dom.window.document.querySelectorAll(`hr[${DATA_LONG_BREAK_HR}="1"]`)
    assert.equal(dividers.length, 2, '块级容器前后各一个 <hr>')
  })

  it('阈值 = 0（原版出厂值）⇒ 不切分', () => {
    const dom = setup(
      '<!doctype html><body><p id="p">这是第一句。这是第二句！这是第三句？</p></body>',
    )
    const { paragraphs } = scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
    })

    assert.equal(paragraphs.length, 1)
    assert.equal(paragraphs[0].nodes.length, 1, '仍是原来的单个文本节点')
    assert.equal(dom.window.document.querySelectorAll('br').length, 0)
  })

  it('文本比阈值短 ⇒ 不切分', () => {
    const dom = setup('<!doctype html><body><p id="p">短句。</p></body>')
    const { paragraphs } = scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
      lineBreakMaxTextCount: 280,
    })

    assert.equal(paragraphs.length, 1)
    assert.equal(paragraphs[0].nodes.length, 1)
    assert.equal(dom.window.document.querySelectorAll('br').length, 0)
  })
})
