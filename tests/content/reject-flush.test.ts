/**
 * `Tce()` REJECT 切段的单测（content_main.js @2234257 + `v()` @2245437）。
 *
 * 原版 TreeWalker 回调：
 *   z===FILTER_ACCEPT ? mark(j) : Tce(j,z,n) && v(), z
 * `Tce` = 被 REJECT + 元素 + childNodes[0].childNodes.length>=1 + al() 块级。
 * ⇒ 被排除的块级嵌套元素会结束当前累积段落，前后文本分成两段。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { JSDOM } from 'jsdom'
import { scanParagraphs } from '../../src/content/scanner.ts'

const OPTIONS = {
  blockMinWordCount: 4,
  blockMinTextCount: 24,
  paragraphMinTextCount: 2,
  paragraphMinWordCount: 1,
  inlineTags: ['A', 'B', 'SPAN', 'IMG', 'CODE', 'SUP', 'SUB'],
  allBlockTags: [
    'BODY',
    'P',
    'DIV',
    'LI',
    'UL',
    'OL',
    'TABLE',
    'SECTION',
    'NAV',
    'HEADER',
    'FOOTER',
  ],
  excludeSelectors: ['.notranslate', '[data-skip]'],
}

function scan(html: string) {
  const dom = new JSDOM(`<!doctype html><body>${html}</body>`, { pretendToBeVisual: true })
  globalThis.document = dom.window.document
  globalThis.Node = dom.window.Node
  globalThis.NodeFilter = dom.window.NodeFilter
  globalThis.Element = dom.window.Element
  globalThis.HTMLElement = dom.window.HTMLElement
  return scanParagraphs({ root: dom.window.document.body, ...OPTIONS }).paragraphs.map((p) =>
    p.text.replace(/\s+/g, ' ').trim(),
  )
}

describe('Tce() 排除块切段', () => {
  it('被排除的块级嵌套元素 → 前后文本切成两段', () => {
    const rows = scan(
      '<div>Before the excluded nested block there is ordinary prose. ' +
        '<div class="notranslate"><div><span>excluded nested content</span></div></div> ' +
        'After the excluded nested block the ordinary prose continues here.</div>',
    )
    assert.equal(rows.length, 2, `应切成两段，实际 ${rows.length}: ${JSON.stringify(rows)}`)
    assert.match(rows[0], /^Before the excluded/)
    assert.match(rows[1], /^After the excluded/)
    assert.doesNotMatch(rows[0], /After the excluded/)
  })

  it('零回归：没有排除元素的同一容器文本仍合成一段', () => {
    const rows = scan(
      '<div>First half of an ordinary sentence in one container. Second half continues here.</div>',
    )
    assert.equal(rows.length, 1)
  })

  it('排除元素无嵌套结构（childNodes[0] 无子节点）→ 不切段', () => {
    const rows = scan(
      '<div>Before the flat excluded block. <div class="notranslate">flat excluded text</div> After the flat excluded block.</div>',
    )
    assert.equal(rows.length, 1, `Tce 要求嵌套结构，不应切段：${JSON.stringify(rows)}`)
  })

  it('排除元素是行内 → 不切段', () => {
    const rows = scan(
      '<div>Before <span class="notranslate"><span>excluded inline</span></span> after the inline excluded element.</div>',
    )
    assert.equal(rows.length, 1, `行内元素不是块级，不应切段：${JSON.stringify(rows)}`)
  })

  it('两个连续的排除嵌套块 → 三段', () => {
    const rows = scan(
      '<div>First part. <div class="notranslate"><div><span>x</span></div></div> ' +
        'Second part. <div data-skip><div><span>y</span></div></div> Third part.</div>',
    )
    assert.equal(rows.length, 3, `实际 ${rows.length}: ${JSON.stringify(rows)}`)
  })

  it('被排除内容本身不出现在任何段落里', () => {
    const rows = scan(
      '<div>Before. <div class="notranslate"><div><span>SECRET EXCLUDED TEXT</span></div></div> After.</div>',
    )
    assert.ok(rows.every((row) => !row.includes('SECRET')))
  })
})
