/**
 * F-083：`<br>` 是**段落边界**（原版 `al()` 把 `br` 显式判为块级）。
 *
 * 原版证据：
 * ```js
 * // al()（mK_2.js:10728-10762）
 * if (_s(e, extraBlockSelectors) || ["br","input"].includes(e.nodeName.toLowerCase())) return true;
 * // 主循环（entry.js:17292-17296）：遇块级元素即落段
 * if (!wN(p, G) || Y) { v(G); ... }
 * ```
 *
 * 实测（原版 v1.34.4 · Edge headless · 双语模式 · Google）：
 * `<p>Hello<br>world</p>` 翻译后源 DOM =
 *   #text("Hello") + <font>译文</font> + <br> + #text("world") + <font>译文</font>
 * ⇒ **2 个段落 / 2 次翻译 / 2 个译文元素**。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { JSDOM } from 'jsdom'
import { scanParagraphs } from '../../src/content/scanner.ts'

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

describe('<br> 是段落边界', () => {
  it('<p>a<br>b</p> ⇒ 两段（此前被并成一段 "ab"）', () => {
    const dom = setup('<!doctype html><body><p id="p">Hello<br>world</p></body>')
    const { paragraphs } = scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
    })

    assert.equal(paragraphs.length, 2, '<br> 两侧各自成段')
    assert.deepEqual(
      paragraphs.map((p) => p.text),
      ['Hello', 'world'],
    )
  })

  it('多个 <br> ⇒ 多段', () => {
    const dom = setup('<!doctype html><body><p id="p">alpha<br>beta<br>gamma</p></body>')
    const { paragraphs } = scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
    })

    assert.equal(paragraphs.length, 3)
    assert.deepEqual(
      paragraphs.map((p) => p.text),
      ['alpha', 'beta', 'gamma'],
    )
  })

  it('行内容器里的 <br> 也切段（scope 仍是最近的块级祖先）', () => {
    const dom = setup('<!doctype html><body><p id="p"><span>alpha<br>beta</span></p></body>')
    const { paragraphs } = scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
    })

    assert.equal(paragraphs.length, 2)
    assert.deepEqual(
      paragraphs.map((p) => p.text),
      ['alpha', 'beta'],
    )
  })

  it('没有 <br> 的段落不受影响（仍是一段）', () => {
    const dom = setup('<!doctype html><body><p id="p">Hello world</p></body>')
    const { paragraphs } = scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
    })

    assert.equal(paragraphs.length, 1)
    assert.equal(paragraphs[0].text, 'Hello world')
  })
})
