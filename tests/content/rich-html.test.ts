/**
 * 富文本的 **HTML 形态**（DESIGN §4.4.1）。
 *
 * 证据：recovery/wakaru-unpack/content_main/entry.js:17891（`t1`）、
 *       mK_2.js:18583（`Ore`）、mK_2.js:18649（`Bre`）、mK_2.js:18683（`Ure`）、
 *       mK_2.js:18809（`Hre`）
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { JSDOM } from 'jsdom'
import { buildRichHtml, restoreRichTags } from '../../src/content/rich-text.ts'

const DELIMITERS = ['{', '}']

/** 造一个带 DOM 的段落（文本节点 + 「保留原文」的行内元素）。 */
function makeParagraph(html: string): {
  container: Element
  parts: { type: 'text'; node: Text }[]
} {
  const dom = new JSDOM(`<body><div id="c">${html}</div></body>`)
  const container = dom.window.document.getElementById('c') as Element
  const parts: { type: 'text'; node: Text }[] = []
  for (const node of Array.from(container.querySelectorAll('*'))) {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === 3 && (child.textContent ?? '').trim()) {
        parts.push({ type: 'text', node: child as Text })
      }
    }
  }
  return { container, parts }
}

describe('buildRichHtml', () => {
  it('单个节点 → 不走 HTML 形态（返回空串）', () => {
    const { container, parts } = makeParagraph('Hello world')
    const result = buildRichHtml({ parts, container, delimiters: DELIMITERS })
    assert.equal(result.html, '')
  })

  it('多个节点 → 保留行内标签的 HTML', () => {
    const { container, parts } = makeParagraph(
      '<span>Hello</span><span>world</span>',
    )
    const result = buildRichHtml({ parts, container, delimiters: DELIMITERS })
    assert.match(result.html, /<span[^>]*>Hello<\/span>/)
    assert.match(result.html, /<span[^>]*>world<\/span>/)
  })

  it('容器是 body/html → 不走 HTML 形态', () => {
    const dom = new JSDOM('<body><p>a</p><p>b</p></body>')
    const container = dom.window.document.body
    const parts = Array.from(container.querySelectorAll('p')).map((p) => ({
      type: 'text' as const,
      node: p.firstChild as Text,
    }))
    const result = buildRichHtml({ parts, container, delimiters: DELIMITERS })
    assert.equal(result.html, '')
  })

  it('「保留原文」的元素 → 换成 token', () => {
    const dom = new JSDOM('<body><div id="c">a<code>x</code>b</div></body>')
    const container = dom.window.document.getElementById('c') as Element
    const code = container.querySelector('code') as Element
    const parts = [
      { type: 'text' as const, node: container.firstChild as Text },
      { type: 'element' as const, element: code },
      { type: 'text' as const, node: code.nextSibling as Text },
    ]
    const result = buildRichHtml({ parts, container, delimiters: DELIMITERS })
    assert.equal(result.variables.length, 1)
    assert.match(result.html, /\{0\}/)
    assert.equal(result.variables[0].html, '<code>x</code>')
  })
})

describe('restoreRichTags', () => {
  it('把 `<tag id=N>` 换回原来的标签与属性', () => {
    // 译后的 HTML 里是 `<a id="0">…</a>`（属性在发送前被剥掉了）
    const tags = [{ tag: 'a', attributes: 'href="https://example.com/"' }]
    assert.equal(
      restoreRichTags('<a id="0">x</a>', tags),
      '<a href="https://example.com/">x</a>',
    )
  })

  it('id 对不上时原样保留', () => {
    const tags = [{ tag: 'a', attributes: 'href="https://example.com/"' }]
    assert.equal(restoreRichTags('<a id="7">x</a>', tags), '<a id="7">x</a>')
  })

  it('没有标签表时原样返回', () => {
    assert.equal(restoreRichTags('<b>x</b>', []), '<b>x</b>')
  })
})
