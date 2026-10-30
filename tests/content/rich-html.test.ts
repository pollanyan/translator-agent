/**
 * 富文本的 **HTML 形态**（DESIGN §4.4.2）。
 *
 * 证据：recovery/wakaru-unpack/content_main/entry.js:17891（`t1`）、
 *       mK_2.js:18583（`Ore`）、mK_2.js:18649（`Bre`）、mK_2.js:18663（`Fre`）、
 *       mK_2.js:18683（`Ure`）、mK_2.js:18790（`zre`）、mK_2.js:18809（`Hre`）
 *
 * **黄金样本**：原版 v1.34.4 的真实请求体
 * （`tests/comparison/results/network/original-google.json`，
 *  页面 `https://gpe.wikipedia.org/wiki/Wikipedia`）。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { JSDOM } from 'jsdom'
import {
  buildRichHtml,
  buildRichText,
  restoreRichTags,
  type RichTag,
} from '../../src/content/rich-text.ts'
import { meetsParagraphThreshold, scanParagraphs } from '../../src/content/scanner.ts'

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

/**
 * 用扫描器扫一个页面片段，返回段落。
 *
 * 参数与内容脚本一致（DESIGN §12.4.1）。
 */
function scan(
  html: string,
  stayOriginalSelectors: string[] = [],
): ReturnType<typeof scanParagraphs>['paragraphs'] {
  const dom = new JSDOM(`<body>${html}</body>`)
  const previousNode = globalThis.Node
  const previousDocument = globalThis.document
  ;(globalThis as Record<string, unknown>).Node = dom.window.Node
  ;(globalThis as Record<string, unknown>).document = dom.window.document
  try {
    return scanParagraphs({
      root: dom.window.document.body,
      blockMinWordCount: 4,
      blockMinTextCount: 24,
      paragraphMinTextCount: 4,
      paragraphMinWordCount: 2,
      stayOriginalTags: ['CODE', 'TT', 'IMG', 'SUP', 'SUB', 'SAMP'],
      excludeTags: [],
      stayOriginalSelectors,
      extraInlineSelectors: [],
      extraBlockSelectors: [],
      selectors: [],
      excludeSelectors: [],
      inlineTags: ['A', 'B', 'I', 'SPAN', 'IMG', 'CODE', 'SUP', 'SUB'],
      allBlockTags: [
        'BODY', 'P', 'DIV', 'LI', 'UL', 'OL', 'TABLE', 'TBODY', 'TR', 'TD', 'TH',
        'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'SECTION', 'NAV', 'HEADER', 'FOOTER',
      ],
    }).paragraphs
  } finally {
    ;(globalThis as Record<string, unknown>).Node = previousNode
    ;(globalThis as Record<string, unknown>).document = previousDocument
  }
}

describe('buildRichHtml —— 黄金样本（原版真实请求体）', () => {
  it('维基信息框的单元格', () => {
    // 抓包原文：
    // <span><span>15 January 2001</span></span><span>&nbsp;</span><span id=3><a id=4>{0}</a></span>
    const html =
      '<table><tbody><tr><td>' +
      '<span><span>15 January 2001</span></span>' +
      '<span typeof="mw:Entity">&nbsp;</span>' +
      '<span class="mw-valign-baseline noviewer" typeof="mw:File" data-mw=\'{"caption":"Edit"}\'>' +
      '<a href="https://www.wikidata.org/wiki/Q52#P571" title="Edit">' +
      '<img src="//thumb/y.png" decoding="async" loading="lazy" width="12" height="12" class="mw-file-element"/>' +
      '</a></span>' +
      '</td></tr></tbody></table>'
    const paragraphs = scan(html)
    assert.equal(paragraphs.length, 1)
    const result = buildRichHtml({
      parts: paragraphs[0].parts,
      container: paragraphs[0].container,
      delimiters: DELIMITERS,
    })
    assert.equal(
      result.html,
      '<span><span>15 January 2001</span></span><span>&nbsp;</span><span id=3><a id=4>{0}</a></span>',
    )
    // 变量 = 那个 img（译后原地还原）
    assert.equal(result.variables.length, 1)
    assert.match(result.variables[0].html, /^<img /)
  })

  it('维基参考文献（`nowrap` 是「保留原文」→ 变成 token）', () => {
    // 抓包原文：
    // <a id=0>"Most Visited Websites in Worldwide 2024"</a>. Semrush. August 2024<span id=1>. Retrieved {0}  2024</span>.
    const html =
      '<li><cite class="citation web cs1">' +
      '<a rel="mw:ExtLink nofollow" href="https://www.semrush.com/x" class="external text">"Most Visited Websites in Worldwide 2024"</a>. Semrush. August 2024' +
      '<span class="reference-accessdate">. Retrieved <span class="nowrap">September 14,</span> 2024</span>.' +
      '</cite></li>'
    const paragraphs = scan(html, ['.nowrap'])
    const paragraph = paragraphs.find((item) => item.text.includes('Most Visited'))
    assert.ok(paragraph)
    const result = buildRichHtml({
      parts: paragraph.parts,
      container: paragraph.container,
      delimiters: DELIMITERS,
    })
    assert.equal(
      result.html,
      '<a id=0>"Most Visited Websites in Worldwide 2024"</a>. Semrush. August 2024<span id=1>. Retrieved {0}  2024</span>.',
    )
  })

  it('首段：`<b id=0>` —— 有属性才补 id，token 带前后空格', () => {
    // 抓包原文：<b id=0>Wikipedi</b> be a free-content … history, {0} {1}  wey ebe …
    const html =
      '<p id="mwAw"><b id="mwBA">Wikipedi</b> be a free-content online encyclopedia wey community of volunteers, ' +
      'dem know as Wikipedians, dey wrep den dey maintain am, thru open collaboration den de wiki software MediaWiki. ' +
      'Wikipedia be de largest den most-read reference work insyd history,' +
      '<sup about="#mwt4" class="mw-ref reference" id="cite_ref-1"><a href="#cite_note-1">[1]</a></sup>' +
      '<sup about="#mwt7" class="mw-ref reference" id="cite_ref-2"><a href="#cite_note-2">[2]</a></sup>' +
      ' wey ebe consistently ranked among de ten most visited websites.</p>'
    const paragraphs = scan(html)
    assert.equal(paragraphs.length, 1)
    const result = buildRichHtml({
      parts: paragraphs[0].parts,
      container: paragraphs[0].container,
      delimiters: DELIMITERS,
    })
    assert.match(result.html, /^<b id=0>Wikipedi<\/b> be a free-content/)
    // 两个 sup → 两个 token，第一个前有空格、第二个前后都有空格
    assert.match(result.html, /history, \{0\} \{1\}  wey ebe/)
  })
})

describe('buildRichHtml —— 规则', () => {
  it('单个节点 → 不走 HTML 形态（返回空串）', () => {
    const { container, parts } = makeParagraph('Hello world')
    const result = buildRichHtml({ parts, container, delimiters: DELIMITERS })
    assert.equal(result.html, '')
  })

  it('多个节点 → 保留行内标签的 HTML', () => {
    const { container, parts } = makeParagraph('<span>Hello</span><span>world</span>')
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

  it('短的「保留原文」代码**保持内联**（原版 `smallCodeLength`，默认 30）', () => {
    // 原版 entry.js:18000：`isRichTranslate` 且元素是 CODE 且
    // `textContent.length < smallCodeLength` → 不做 Bre 替换。
    // 抓包实证（github README）：原版发 `Install <code>Node.js</code>, then run:`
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
    assert.match(result.html, /<code>x<\/code>/)
    assert.doesNotMatch(result.html, /\{0\}/)
  })

  it('超过 smallCodeLength 的代码 → 换成 token', () => {
    const long = 'a'.repeat(40)
    const dom = new JSDOM(`<body><div id="c">a<code>${long}</code>b</div></body>`)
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
  })

  it('没有属性的标签**不补 id**（原版 `Ure`：无属性 → `<tag>`）', () => {
    const { container, parts } = makeParagraph('<span>Hello</span><span>world</span>')
    const result = buildRichHtml({ parts, container, delimiters: DELIMITERS })
    assert.equal(result.html, '<span>Hello</span><span>world</span>')
  })

  it('有属性的标签剥掉属性并补 `id=N`（原版 `Fre`/`Ure`）', () => {
    const { container, parts } = makeParagraph(
      '<span class="a">Hello</span><span>world</span>',
    )
    const result = buildRichHtml({ parts, container, delimiters: DELIMITERS })
    assert.equal(result.html, '<span id=0>Hello</span><span>world</span>')
    assert.deepEqual(result.tags[0], { tag: 'span', attributes: 'class="a"' })
  })

  it('白名单外的属性被净化掉 → 该标签就没有 id（原版 DOMPurify）', () => {
    const { container, parts } = makeParagraph(
      '<span typeof="mw:Entity">Hello</span><span>world</span>',
    )
    const result = buildRichHtml({ parts, container, delimiters: DELIMITERS })
    assert.equal(result.html, '<span>Hello</span><span>world</span>')
  })

  it('`data-*` / `aria-*` 属性保留（DOMPurify 默认允许）', () => {
    const { container, parts } = makeParagraph(
      '<span data-x="1">Hello</span><span>world</span>',
    )
    const result = buildRichHtml({ parts, container, delimiters: DELIMITERS })
    assert.equal(result.html, '<span id=0>Hello</span><span>world</span>')
  })

  it('实体转义：`&lt;` → `%3C`（原版 `Fre` 尾部）', () => {
    const { container, parts } = makeParagraph('<span>a &lt; b</span><span>c</span>')
    const result = buildRichHtml({ parts, container, delimiters: DELIMITERS })
    assert.match(result.html, /%3C/)
  })

  it('`richTag` 形态：标签换成 `<c0>`（Bing）', () => {
    const { container, parts } = makeParagraph(
      '<span class="a">Hello</span><span>world</span>',
    )
    const result = buildRichHtml({
      parts,
      container,
      delimiters: ['<code>', '</code>', 'b'],
      richTag: 'c',
    })
    assert.equal(result.html, '<c0>Hello</c0><c1>world</c1>')
  })

  it('`richIdName` 形态：`data-dl-uid`（DeepL）', () => {
    const { container, parts } = makeParagraph(
      '<span class="a">Hello</span><span>world</span>',
    )
    const result = buildRichHtml({
      parts,
      container,
      delimiters: ['{{', '}}', 'b'],
      richIdName: 'data-dl-uid',
      richIdSymbol: '"',
    })
    assert.equal(result.html, '<span data-dl-uid="0">Hello</span><span>world</span>')
  })
})

describe('buildRichText —— 文本形态', () => {
  it('token 前后按邻居补空格', () => {
    const dom = new JSDOM('<body><div id="c">a<code>x</code>b</div></body>')
    const container = dom.window.document.getElementById('c') as Element
    const code = container.querySelector('code') as Element
    const parts = [
      { type: 'text' as const, node: container.firstChild as Text },
      { type: 'element' as const, element: code },
      { type: 'text' as const, node: code.nextSibling as Text },
    ]
    const result = buildRichText({ parts, delimiters: DELIMITERS })
    assert.equal(result.text, 'a {0} b')
    assert.equal(result.variables.length, 1)
  })
})

describe('段落门槛（按「含 token 的文本」判）', () => {
  it('扫描器不再按门槛过滤 —— 门槛在内容脚本里判', () => {
    // 原文「PHP」只有 3 个字符（维基规则的门槛是 4），
    // 但该单元格还带一个「保留原文」的元素（编辑链接的图标），
    // 加上 `{0}` token 后是 8 个字符 → 原版照译（抓包实测）。
    const html =
      '<table><tbody><tr><td><span><span>PHP</span></span>' +
      '<span typeof="mw:Entity">&nbsp;</span>' +
      '<span class="mw-valign-baseline noviewer">' +
      '<a href="https://example.com" title="Edit"><img src="//x.png" width="12" height="12"/></a>' +
      '</span></td></tr></tbody></table>'
    const paragraphs = scan(html)
    assert.equal(paragraphs.length, 1, '扫描器不该按门槛丢掉这个段落')

    const rich = buildRichText({ parts: paragraphs[0].parts, delimiters: DELIMITERS })
    // 门槛判的是含 token 的文本
    assert.ok(
      rich.text.includes('{0}'),
      `含 token 的文本应有占位符：${JSON.stringify(rich.text)}`,
    )
    assert.equal(
      meetsParagraphThreshold('PHP', {
        paragraphMinTextCount: 4,
        paragraphMinWordCount: 2,
      }),
      false,
      '纯文本过不了门槛',
    )
    assert.equal(
      meetsParagraphThreshold(rich.text, {
        paragraphMinTextCount: 4,
        paragraphMinWordCount: 2,
      }),
      true,
      '含 token 的文本过得了门槛（原版照译）',
    )
  })
})

describe('restoreRichTags', () => {
  it('把 `<tag id=N>` 换回原来的标签与属性', () => {
    // 译后的 HTML 里是 `<a id="0">…</a>`（属性在发送前被剥掉了）
    const tags: RichTag[] = [{ tag: 'a', attributes: 'href="https://example.com/"' }]
    assert.equal(
      restoreRichTags('<a id="0">x</a>', tags),
      '<a href="https://example.com/">x</a>',
    )
  })

  it('id 对不上时原样保留', () => {
    const tags: RichTag[] = [{ tag: 'a', attributes: 'href="https://example.com/"' }]
    assert.equal(restoreRichTags('<a id="7">x</a>', tags), '<a id="7">x</a>')
  })

  it('没有标签表时原样返回', () => {
    assert.equal(restoreRichTags('<b>x</b>', []), '<b>x</b>')
  })

  it('`richTag` 形态：`<c0>` → `<tag 属性>`、`</c0>` → `</tag>`', () => {
    const tags: RichTag[] = [{ tag: 'a', attributes: 'href="https://example.com/"' }]
    assert.equal(
      restoreRichTags('<c0>x</c0>', tags, { richTag: 'c' }),
      '<a href="https://example.com/">x</a>',
    )
  })

  it('`richIdName` 形态：`data-dl-uid` 属性名', () => {
    const tags: RichTag[] = [{ tag: 'a', attributes: 'href="https://example.com/"' }]
    assert.equal(
      restoreRichTags('<a data-dl-uid="0">x</a>', tags, { richIdName: 'data-dl-uid' }),
      '<a href="https://example.com/">x</a>',
    )
  })
})
