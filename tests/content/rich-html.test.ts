/**
 * 富文本的 **HTML 形态**（DESIGN §4.4.2）。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js:17891（`t1`）、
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
        'BODY',
        'P',
        'DIV',
        'LI',
        'UL',
        'OL',
        'TABLE',
        'TBODY',
        'TR',
        'TD',
        'TH',
        'H1',
        'H2',
        'H3',
        'H4',
        'H5',
        'H6',
        'SECTION',
        'NAV',
        'HEADER',
        'FOOTER',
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
    assert.match(result.html, /history, \{0\} \{1\} {2}wey ebe/)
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
    // 修复后短 CODE 连变量表都不进（此前只在替换时跳过，仍占编号 ⇒
    // 后续变量 id 整体 +1，双侧抓包实证 `<b1>` vs 原版 `<b0>`）。
    assert.equal(result.variables.length, 0)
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
    const { container, parts } = makeParagraph('<span class="a">Hello</span><span>world</span>')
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
    const { container, parts } = makeParagraph('<span data-x="1">Hello</span><span>world</span>')
    const result = buildRichHtml({ parts, container, delimiters: DELIMITERS })
    assert.equal(result.html, '<span id=0>Hello</span><span>world</span>')
  })

  it('实体转义：`&lt;` → `%3C`（原版 `Fre` 尾部）', () => {
    const { container, parts } = makeParagraph('<span>a &lt; b</span><span>c</span>')
    const result = buildRichHtml({ parts, container, delimiters: DELIMITERS })
    assert.match(result.html, /%3C/)
  })

  it('`richTag` 形态：标签换成 `<c0>`（Bing）', () => {
    const { container, parts } = makeParagraph('<span class="a">Hello</span><span>world</span>')
    const result = buildRichHtml({
      parts,
      container,
      delimiters: ['<code>', '</code>', 'b'],
      richTag: 'c',
    })
    assert.equal(result.html, '<c0>Hello</c0><c1>world</c1>')
  })

  it('`richIdName` 形态：`data-dl-uid`（DeepL）', () => {
    const { container, parts } = makeParagraph('<span class="a">Hello</span><span>world</span>')
    const result = buildRichHtml({
      parts,
      container,
      delimiters: ['{{', '}}', 'b'],
      richIdName: 'data-dl-uid',
      richIdSymbol: '"',
    })
    assert.equal(result.html, '<span data-dl-uid="0">Hello</span><span>world</span>')
  })

  it('richMoreWordPercent：部件多但词数少超过阈值 ⇒ 退回纯文本（html 为空）', () => {
    const dom = new JSDOM(
      '<body><div id="c"><span>a</span><span>b</span><span>c</span><span>d</span><span>e</span></div></body>',
    )
    const container = dom.window.document.getElementById('c') as Element
    const spans = Array.from(container.querySelectorAll('span'))
    const parts = spans.map((span) => ({
      type: 'text' as const,
      node: span.firstChild as Text,
    }))
    const normal = buildRichHtml({ parts, container, delimiters: DELIMITERS })
    assert.notEqual(normal.html, '')
    const reduced = buildRichHtml({
      parts,
      container,
      delimiters: DELIMITERS,
      richMoreWordPercent: 0.5,
    })
    assert.equal(reduced.html, '')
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
    assert.ok(rich.text.includes('{0}'), `含 token 的文本应有占位符：${JSON.stringify(rich.text)}`)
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
    assert.equal(restoreRichTags('<a id="0">x</a>', tags), '<a href="https://example.com/">x</a>')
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

  // 原版 Hre() @1660707 尾部的两条引擎译文修复（第二十一轮补齐）。
  // Google 会把 `<a id=0>` 的 `a` 误译成中文「一个」，形成非法标签
  // `<一个 id=0>¶</a>` → 浏览器丢弃整段 ⇒ P1 标题的 `¶` 消失（D-021）。
  it('原版 Hre：修 `<一个 id=0>` → `<a id=0>`，保住标签内容', () => {
    const tags: RichTag[] = [{ tag: 'a', attributes: 'href="#numbers"' }]
    assert.equal(restoreRichTags('<一个 id=0>¶</a>', tags), '<a id=0>¶</a>')
  })

  it('原版 Hre：修 `< a>` 多余空格后仍可正常还原', () => {
    const tags: RichTag[] = [{ tag: 'a', attributes: 'href="#numbers"' }]
    assert.equal(restoreRichTags('< a id=0>¶</a>', tags), '<a href="#numbers">¶</a>')
  })
})

/**
 * D-026 / F-029：维基引用标记 `[N]` 前后的空格，究竟是不是我们请求体里丢的？
 *
 * 证据（本机 `~/translator-agent-original-plugin/content_main.js`，v1.34.4）：
 * - `t1()` @2251968：variable 分支 `if(A===" ")N=N.trimStart();
 *   else if(!N.startsWith(" ")){let L=Rb(h.previousSibling)[1];
 *   L===""&&(L=" "),N=L+N}` —— **无条件补前导空格**；
 *   text 分支只对 `A` / `CODE` 补空格（`k===""&&(h.nodeName==="A"||…)`）。
 * - `t1()` @2252600 附近：文本形态 `f += w + v.text.trim() + A`，
 *   `w`/`A` 由相邻条目是否已有空格决定 ⇒ **token 前后各补一个**。
 * - `Bre()` @1658694：`return t.replace(Vre(n,i)||"",r)` —— HTML 形态把
 *   元素的 outerHTML **整个**换成 `v.text`（只带前导空格，不带尾随空格）。
 *
 * ⇒ 我们发出的请求体里 token 前**一定有**空格，不是 D-026 里少的那一个；
 *   两侧若要定案，只能抓「原版真实请求 + 引擎返回」逐字符比对。
 *   本组用例锁定这个行为，防止未来误改 `buildTextEntries()` 把它弄丢。
 */
describe('D-026 引用标记前后空格（请求体构造，F-029 定案）', () => {
  const html =
    '<p>Translation conveys the meaning of a source-language text.' +
    '<sup class="reference"><a href="#cite_note-1">[1]</a></sup>' +
    'English terminology is different here.</p>'

  it('文本形态：token 前后各补一个空格（原版 `f` 的 w/A 规则）', () => {
    const paragraph = scan(html)[0]!
    const result = buildRichText({ parts: paragraph.parts, delimiters: DELIMITERS })
    assert.equal(
      result.text,
      'Translation conveys the meaning of a source-language text. {0} English terminology is different here.',
    )
    assert.equal(result.variables.length, 1)
    assert.match(result.variables[0]!.html, /^<sup /)
  })

  it('HTML 形态：token 前补空格、后面紧跟原文（原版 `Bre` 整块替换）', () => {
    const paragraph = scan(html)[0]!
    const result = buildRichHtml({
      parts: paragraph.parts,
      container: paragraph.container,
      delimiters: DELIMITERS,
    })
    assert.equal(
      result.html,
      'Translation conveys the meaning of a source-language text. {0}English terminology is different here.',
    )
    assert.equal(result.variables.length, 1)
  })

  it('原文已带空格：走 `trimStart` 分支，不重复补前导空格', () => {
    const spaced = html
      .replace('text.<sup', 'text. <sup')
      .replace('</sup>English', '</sup> English')
    const paragraph = scan(spaced)[0]!
    const result = buildRichHtml({
      parts: paragraph.parts,
      container: paragraph.container,
      delimiters: DELIMITERS,
    })
    assert.match(result.html, /text\. \{0\} {2}English/)
  })

  it('短 CODE 不占用变量编号：后续 sup 拿到 {0} 而不是 {1}', () => {
    // 双侧离线抓包实证（tools/compare-request-bodies.mjs）：
    //   原版 `<c0>buildRichHtml</c0> ... <b0></b0>`
    //   我方 `<c0>buildRichHtml</c0> ... <b1></b1>`  ← 编号偏移
    // 原因：D-017 只在替换循环里跳过短 CODE，但变量表 / variableCount
    // 已经把它算进去了。修复后 shortCode 在 buildFlatNodes 里就不是变量。
    const withCode =
      '<p>The <code>buildRichHtml</code> helper turns inline markup into numbered ' +
      'tags, and the engine returns them <sup class="reference"><a href="#n1">[1]</a></sup> ' +
      'in the translated string.</p>'
    const paragraph = scan(withCode)[0]!
    const result = buildRichHtml({
      parts: paragraph.parts,
      container: paragraph.container,
      delimiters: DELIMITERS,
    })
    assert.equal(result.variables.length, 1)
    assert.match(result.html, /\{0\}/)
    assert.doesNotMatch(result.html, /\{1\}/)
    // 短 CODE 仍以普通标签形式内联（编号由 `Fre` 给，不是变量 token）
    assert.match(result.html, /<code[^>]*>buildRichHtml<\/code>/)
  })

  it('文本形态不受影响：短 CODE 仍是变量（原版 t1 的 f 拼接口径）', () => {
    const withCode =
      '<p>The <code>buildRichHtml</code> helper turns inline markup into numbered ' +
      'tags, and the engine returns them <sup class="reference"><a href="#n1">[1]</a></sup> ' +
      'in the translated string.</p>'
    const paragraph = scan(withCode)[0]!
    const result = buildRichText({ parts: paragraph.parts, delimiters: DELIMITERS })
    assert.equal(result.variables.length, 2)
    assert.match(result.text, /\{0\}/)
    assert.match(result.text, /\{1\}/)
  })
})

/**
 * 第二十一轮：原版 `Ore()` 开头的两个「整段退回纯文本」判定。
 *
 * 证据（v1.34.4 content_main.js @1657923）：
 *   if(!e||n.length<=1)return"";
 *   for(let h of r||[])if(t?.querySelector(h))return"";   // ignoreRichSelectors
 *   let o=n[n.length-1]; if(nFe(t,o))return"";            // @1661825
 */
describe('Ore() 纯文本回退判定', () => {
  const opts = (parts: { type: 'text'; node: Text }[], container: Element, extra = {}) => ({
    parts,
    container,
    delimiters: DELIMITERS,
    ...extra,
  })

  it('容器内命中 ignoreRichSelectors（ruby）→ 整段退回纯文本', () => {
    const { container, parts } = makeParagraph(
      '<p>A long sentence with <ruby>漢<rt>kan</rt></ruby> and more words to translate.</p>',
    )
    const result = buildRichHtml(opts(parts, container, { ignoreRichSelectors: ['ruby'] }))
    assert.equal(result.html, '')
    assert.equal(result.tags.length, 0)
  })

  it('未传 ignoreRichSelectors 时不回退（零回归）', () => {
    const { container, parts } = makeParagraph(
      '<p>A long sentence with <ruby>漢<rt>kan</rt></ruby> and more words to translate.</p>',
    )
    const result = buildRichHtml(opts(parts, container))
    assert.notEqual(result.html, '')
  })

  it('nFe 结构：末文本节点的父元素恰有一个紧邻兄弟元素 → 回退', () => {
    const dom = new JSDOM(
      '<body><div id="c"><p>Long source text for the translation pipeline here</p><div>tail</div></div></body>',
    )
    const container = dom.window.document.getElementById('c') as Element
    const p = container.querySelector('p')!
    const parts = [{ type: 'text' as const, node: p.firstChild as Text }]
    const result = buildRichHtml(opts(parts, container))
    assert.equal(result.html, '')
  })

  it('nFe 不成立（父元素没有紧邻兄弟）→ 正常生成 HTML', () => {
    const { container, parts } = makeParagraph(
      '<p>Long source text for the translation pipeline here <b>bold</b></p>',
    )
    const result = buildRichHtml(opts(parts, container))
    assert.notEqual(result.html, '')
  })
})

describe('Ure 第二遍：同名标签嵌套折叠（DESIGN §4.4 曾误记为「未实现」）', () => {
  /**
   * 原版 `Ure()` 第二段（本项目 `rich-text.ts:861-927`）：栈 + `pairs` 记录，
   * `times > 0` 的成对标签被**折叠**成一条 `content` 记录，译后 `restoreRichTags()`
   * **递归还原**。触发条件是「同名标签层层紧邻的纯嵌套」。
   *
   * ⚠️ 必须走真实 `scan()` 拿段落 `parts`：手搓 parts 会因缺少「保留原文」标记
   * 而不进富文本路径（实测 `tags` 恒空）。
   */
  function build(html: string, stayOriginal: string[] = []) {
    const paragraphs = scan(html, stayOriginal)
    assert.ok(paragraphs.length > 0, '前提：应扫出至少一个段落')
    const out = buildRichHtml({
      parts: paragraphs[0].parts,
      container: paragraphs[0].container,
      delimiters: DELIMITERS,
      richTag: 'c',
    })
    return out
  }

  it('同名标签纯嵌套 ⇒ 产生带 content 的折叠记录', () => {
    // 两层同名 <a> 紧邻包裹同一段文本（原版注释「层层紧邻升级为外层记录」）
    const out = build('<p>aaa <code><code></code></code> bbb</p>')
    const folded = out.tags.filter((t) => typeof t.content === 'string' && t.content.length > 0)
    assert.ok(
      folded.length > 0,
      `应至少有一条折叠记录（第二遍折叠未生效？），实际 tags=${JSON.stringify(out.tags)} html=${out.html}`,
    )
    assert.ok(folded[0].content!.includes('<c0>'), '折叠记录必须保存折叠前的占位内容')
    assert.ok(
      out.html.includes(`<c${folded[0].id}></c${folded[0].id}>`),
      `折叠占位应写进 HTML，实际 html=${out.html}`,
    )
  })

  it('折叠记录能被 restoreRichTags 递归还原回原标签', () => {
    const out = build('<p>aaa <code><code></code></code> bbb</p>')
    const folded = out.tags.find((t) => typeof t.content === 'string' && t.content.length > 0)
    assert.ok(folded, '前提：存在折叠记录')
    const restored = restoreRichTags(out.html, out.tags, { richTag: 'c' })
    assert.ok(!/<c\d+>/.test(restored), `还原后不应残留占位标签，实际=${restored}`)
    assert.ok(/<code/.test(restored), '应还原出真实 <code> 标签')
    assert.ok(restored.includes('aaa') && restored.includes('bbb'), '原文文本必须保留')
  })

  it('无嵌套 ⇒ 不产生折叠记录（times 恒 0）', () => {
    const out = build('<p>aaa <code></code> bbb</p>')
    const folded = out.tags.filter((t) => typeof t.content === 'string' && t.content.length > 0)
    assert.equal(folded.length, 0, '单层标签不应被折叠')
  })
})
