/**
 * 段落扫描的单元测试。
 *
 * 口径：docs/delivery/DESIGN.md §12.3（行内 / 块级判定）、§12.4（落点 = 公共祖先容器）。
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main-entry-auto/chunk_kce.js:117-125
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { JSDOM } from 'jsdom'
import {
  isDropCapLetter,
  isInlineText,
  isBareLinkParagraph,
  isWordPressCodeTable,
  findDisplayLineHeadings,
  looksLikeCodeBlockText,
  meetsParagraphThreshold,
  scanParagraphs,
  type BodyRule,
  type ParagraphThresholds,
} from '../../src/content/scanner.ts'
import { mergeRule, type SiteRule } from '../../src/shared/schema/site-rules.ts'

const THRESHOLDS: ParagraphThresholds = {
  blockMinWordCount: 4,
  blockMinTextCount: 24,
  paragraphMinTextCount: 2,
  paragraphMinWordCount: 1,
}

describe('行内 / 块级判定（DESIGN §12.3）', () => {
  it('短文本行内：词数 ≤4 且字符数 ≤24 且只有一行', () => {
    assert.equal(isInlineText('hide am', THRESHOLDS), true)
    assert.equal(isInlineText('15 January 2001', THRESHOLDS), true)
    assert.equal(isInlineText('IPA transcription', THRESHOLDS), true)
  })

  it('超过 24 字符 → 块级', () => {
    assert.equal(isInlineText('Demma headquarters location', THRESHOLDS), false)
  })

  it('超过 4 个词 → 块级', () => {
    assert.equal(isInlineText('a b c d e', THRESHOLDS), false)
  })

  it('多行 → 块级', () => {
    assert.equal(isInlineText('first line\nsecond line', THRESHOLDS), false)
  })

  it('flex 布局强制行内', () => {
    assert.equal(isInlineText('a rather long text here', THRESHOLDS, 'inline-flex'), true)
  })
})

describe('段落门槛（DESIGN §12.3）', () => {
  it('少于 paragraphMinTextCount 字符 → 不翻译', () => {
    assert.equal(meetsParagraphThreshold('a', THRESHOLDS), false)
  })

  it('达到门槛 → 翻译', () => {
    assert.equal(meetsParagraphThreshold('ab', THRESHOLDS), true)
  })
})

describe('扫描段落', () => {
  const setup = (html: string) => {
    const dom = new JSDOM(html, { pretendToBeVisual: true })
    globalThis.document = dom.window.document
    globalThis.Node = dom.window.Node
    globalThis.NodeFilter = dom.window.NodeFilter
    globalThis.Element = dom.window.Element
    globalThis.HTMLElement = dom.window.HTMLElement
    return dom
  }

  const scan = (dom: JSDOM) =>
    scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
      inlineTags: ['A', 'B', 'SPAN', 'EM', 'STRONG'],
      allBlockTags: ['P', 'DIV', 'LI', 'TD', 'H1', 'H2'],
    })

  it('短段落行内、长段落块级（按原文长度，不按标签）', () => {
    const dom = setup(
      '<!doctype html><body><article><p id="a">hide am</p>' +
        '<p id="b">This paragraph is definitely longer than twenty four characters.</p></article></body>',
    )
    const { paragraphs } = scan(dom)
    const a = paragraphs.find((p) => p.text.includes('hide am'))
    const b = paragraphs.find((p) => p.text.includes('definitely longer'))
    assert.equal(a?.inline, true, '短段落行内')
    assert.equal(b?.inline, false, '长段落块级')
  })

  it('段落类型按标签判定，与渲染形态分开', () => {
    const dom = setup(
      '<!doctype html><body><p id="p">A paragraph that is long enough to be a block one.</p></body>',
    )
    const { paragraphs } = scan(dom)
    assert.equal(paragraphs.length, 1)
    assert.equal(paragraphs[0].kind, 'block')
  })

  it('排除选择器命中的子树不翻译', () => {
    const dom = setup(
      '<!doctype html><body><p id="ok">This paragraph is long enough to be translated.</p>' +
        '<p id="no" class="skip">This paragraph is also long enough to be translated.</p></body>',
    )
    const { paragraphs } = scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
      excludeSelectors: ['.skip'],
    })
    assert.equal(paragraphs.length, 1)
    assert.match(paragraphs[0].text, /This paragraph is long enough/)
  })

  // v1.36.5 复证：原版不再翻译隐藏容器里的 `<select><option>`
  // （v1.35.4 的 F-024 放行行为已消失；P1-C1 实采原版 option 63 → 21）。
  it('隐藏容器里的 <select><option> 也整块跳过（v1.36.5）', () => {
    const dom = setup(
      '<!doctype html><body>' +
        '<div id="mobile" style="display:none">' +
        '<select id="lang"><option>German | Deutsch</option><option>English</option></select>' +
        '<p id="no">This hidden paragraph must not be translated at all.</p>' +
        '</div>' +
        '<p id="yes">This visible paragraph is long enough to be translated.</p>' +
        '</body>',
    )
    const texts = scan(dom).paragraphs.map((p) => p.text)
    assert.ok(
      !texts.some((t) => t.includes('German')),
      '隐藏下拉的 option 不应被扫描（v1.36.5 行为）',
    )
    assert.ok(
      !texts.some((t) => t.includes('must not be translated')),
      '隐藏容器里的非 select 内容仍整块跳过',
    )
    assert.ok(
      texts.some((t) => t.includes('visible paragraph')),
      '可见段落不受影响',
    )
  })

  it('隐藏容器里没有 <select> 时行为不变（整块跳过）', () => {
    const dom = setup(
      '<!doctype html><body>' +
        '<div style="display:none"><p>This hidden paragraph must not appear.</p></div>' +
        '<p>This visible paragraph is long enough to be translated.</p>' +
        '</body>',
    )
    const texts = scan(dom).paragraphs.map((p) => p.text)
    assert.equal(
      texts.some((t) => t.includes('must not appear')),
      false,
    )
    assert.ok(texts.some((t) => t.includes('visible paragraph')))
  })

  it('嵌套隐藏容器里的 select 不产生任何段落', () => {
    const dom = setup(
      '<!doctype html><body><div style="display:none">' +
        '<div style="display:none"><select><option>German | Deutsch</option></select></div>' +
        '</div></body>',
    )
    const texts = scan(dom).paragraphs.map((p) => p.text)
    assert.equal(texts.filter((t) => t.includes('German')).length, 0)
  })
})

describe('块级判定按计算样式（原版 al()，mK_2.js:10728-10762）', () => {
  const setup = (html: string) => {
    const dom = new JSDOM(html, { pretendToBeVisual: true })
    globalThis.document = dom.window.document
    globalThis.Node = dom.window.Node
    globalThis.NodeFilter = dom.window.NodeFilter
    globalThis.Element = dom.window.Element
    globalThis.HTMLElement = dom.window.HTMLElement
    return dom
  }

  // 两个兄弟 span：第一个是 display:block，第二个是行内
  const TWO_SPANS =
    '<!doctype html><body><div id="a">' +
    '<span id="s1" style="display:block">first text</span>' +
    '<span id="s2">second text</span>' +
    '</div></body>'

  it('display:block 的行内标签 → 自己成段（计算样式优先于标签名）', () => {
    const dom = setup(TWO_SPANS)
    const { paragraphs } = scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
      allBlockTags: ['P', 'DIV'],
    })
    assert.equal(paragraphs.length, 2, '块级 span 独立成段')
    assert.equal(paragraphs[0].text, 'first text')
    assert.equal(paragraphs[1].text, 'second text')
  })

  it('extraBlockSelectors 命中 → 强制块级（即便 display 是 inline-block）', () => {
    const dom = setup(
      '<!doctype html><body><div id="a">' +
        '<span id="s1" style="display:inline-block">first text</span>' +
        '<span id="s2">second text</span>' +
        '</div></body>',
    )
    const { paragraphs } = scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
      extraBlockSelectors: ['#s1'],
    })
    assert.equal(paragraphs.length, 2, '强制块级 → 独立成段')
  })

  it('atomicBlockSelectors 命中 → 块级判定被推翻，回到父级聚合', () => {
    const dom = setup(TWO_SPANS)
    const { paragraphs } = scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
      atomicBlockSelectors: ['#s1'],
    })
    assert.equal(paragraphs.length, 1, '块级被推翻 → 两个 span 聚成一段')
    assert.equal(paragraphs[0].text, 'first textsecond text')
  })

  it('extraInlineSelectors 命中 → 强制行内', () => {
    const dom = setup(TWO_SPANS)
    const { paragraphs } = scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
      extraInlineSelectors: ['#s1'],
    })
    assert.equal(paragraphs.length, 1, '强制行内 → 两个 span 聚成一段')
  })
})

describe('「保留原文」的元素只并入一次', () => {
  const setup = (html: string) => {
    const dom = new JSDOM(html, { pretendToBeVisual: true })
    globalThis.document = dom.window.document
    globalThis.Node = dom.window.Node
    return dom
  }

  it('段落开头的「保留原文」元素不会被重复并入', () => {
    // 原版：同一个元素只能出现一次 —— 重复会让富文本形态多发一个 token，
    // 译文里多出一段原文（实测 P3 的 `pnpm run build` 段落）。
    const dom = setup(
      '<!doctype html><body><p id="p"><code>pnpm run build</code> prepares the repository artifacts. ' +
        '<code>pnpm dsh web</code> uses those built artifacts without rebuilding.</p></body>',
    )
    const { paragraphs } = scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
      stayOriginalTags: ['CODE'],
      inlineTags: ['A', 'B', 'SPAN', 'EM', 'STRONG', 'CODE'],
      allBlockTags: ['P', 'DIV', 'LI', 'TD', 'H1', 'H2'],
    })
    assert.equal(paragraphs.length, 1)
    const elements = paragraphs[0].parts.filter((part) => part.type === 'element')
    assert.equal(elements.length, 2, '两个 code 元素各出现一次')
  })
})

describe('排除项与「保留原文」的优先关系（原版 M9，ALIGNMENT F-005）', () => {
  const setup = (html: string) => {
    const dom = new JSDOM(html, { pretendToBeVisual: true })
    globalThis.document = dom.window.document
    globalThis.Node = dom.window.Node
    return dom
  }

  it('命中排除项的「保留原文」元素不被排除（变成变量部件）', () => {
    // 原版 `M9()`（entry.js:16700）：排除项命中时，
    // 「保留原文」的元素**仍然不排除**。
    // 实测（python 文档站）：`<code class="docutils literal notranslate">`
    // 同时命中 `.notranslate`（排除项）与 `code`（stayOriginalTags）
    // → 原版把它变成占位符，我们此前整块丢掉（连文字一起）。
    const dom = setup(
      '<!doctype html><body><p id="p">The operators <code class="notranslate">+</code> can be used ' +
        'to perform arithmetic in this example.</p></body>',
    )
    const { paragraphs } = scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
      excludeSelectors: ['.notranslate'],
      stayOriginalTags: ['CODE'],
      allBlockTags: ['P', 'DIV', 'LI', 'TD', 'H1', 'H2'],
    })
    assert.equal(paragraphs.length, 1)
    const elements = paragraphs[0].parts.filter((part) => part.type === 'element')
    assert.equal(elements.length, 1, 'code 元素作为变量部件保留')
    assert.equal((elements[0] as { element: Element }).element.textContent, '+', '代码内容没丢')
  })

  it('命中排除项的普通元素仍被排除', () => {
    const dom = setup(
      '<!doctype html><body><p id="p">Keep this paragraph long enough to be translated.</p>' +
        '<p id="q" class="skip">Drop this paragraph because it matches the exclusion.</p></body>',
    )
    const { paragraphs } = scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
      excludeSelectors: ['.skip'],
      stayOriginalTags: ['CODE'],
      allBlockTags: ['P', 'DIV', 'LI', 'TD', 'H1', 'H2'],
    })
    assert.equal(paragraphs.length, 1)
    assert.match(paragraphs[0].text, /Keep this paragraph/)
  })

  it('排除标签里的「保留原文」元素不被排除（原版 M9 的判定顺序）', () => {
    // 原版把 `excludeTags` 折进 `excludeSelectors`（entry.js:595565），
    // 而 `M9()`（entry.js:522454）在命中排除项时**还要看是否命中「保留原文」**：
    // 命中 → 不排除。
    // `<kbd>` 正好两边都有（`excludeTags` 有 KBD，
    // `generalRule.additionalStayOriginalSelectors` 有 `kbd`）
    // → 原版把它当「保留原文」（占位符 → 译后还原），
    // 实测 MDN：原版译文里保留着 `Shift` / `Enter`。
    // 我们此前没实现 additionalStayOriginalSelectors → `<kbd>` 被整棵跳过
    // → 译文变成「按住 键的同时按下 键」（键名丢了）。
    const dom = setup(
      '<!doctype html><body><p id="p">If you hold down <kbd>Shift</kbd> while pressing ' +
        '<kbd>Enter</kbd>, the console will treat this as a line break.</p></body>',
    )
    const { paragraphs } = scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
      excludeTags: ['KBD'],
      stayOriginalSelectors: ['kbd'],
      allBlockTags: ['P', 'DIV', 'LI', 'TD', 'H1', 'H2'],
    })
    assert.equal(paragraphs.length, 1)
    const elements = paragraphs[0].parts.filter((part) => part.type === 'element')
    assert.equal(elements.length, 2, '两个 kbd 元素都作为变量部件保留')
    assert.equal((elements[0] as { element: Element }).element.textContent, 'Shift')
    assert.equal((elements[1] as { element: Element }).element.textContent, 'Enter')
  })

  it('排除标签里非「保留原文」的元素仍被整棵跳过', () => {
    // `<pre>` 在 excludeTags 里、也不在「保留原文」里 → 整棵跳过（代码不译）。
    const dom = setup(
      '<!doctype html><body><p id="p">This paragraph is long enough to be translated.</p>' +
        '<pre id="c">const x = 1</pre></body>',
    )
    const { paragraphs } = scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
      excludeTags: ['PRE'],
      allBlockTags: ['P', 'DIV', 'LI', 'TD', 'H1', 'H2', 'PRE'],
    })
    assert.equal(paragraphs.length, 1)
    assert.equal(paragraphs[0].text.includes('const x'), false, 'pre 的内容没进段落')
  })
})

describe('正文白名单（原版 rule.selectors）', () => {
  const setup = (html: string) => {
    const dom = new JSDOM(html, { pretendToBeVisual: true })
    globalThis.document = dom.window.document as never
    globalThis.Node = dom.window.Node as never
    globalThis.NodeFilter = dom.window.NodeFilter as never
    globalThis.Element = dom.window.Element as never
    globalThis.HTMLElement = dom.window.HTMLElement as never
    return dom
  }

  it('有白名单时只翻白名单命中的范围', () => {
    const dom = setup(
      '<!doctype html><body>' +
        '<div class="markdown-body"><p id="in">This paragraph is inside the white list.</p></div>' +
        '<div class="sidebar"><p id="out">This paragraph is outside the white list.</p></div>' +
        '</body>',
    )
    const { paragraphs } = scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
      selectors: ['.markdown-body'],
    })
    assert.equal(paragraphs.length, 1)
    assert.match(paragraphs[0].text, /white list/)
  })

  it('白名单优先于排除项（原版 A9）', () => {
    const dom = setup(
      '<!doctype html><body>' +
        '<div class="skip markdown-body"><p id="p">This paragraph is excluded but white listed.</p></div>' +
        '</body>',
    )
    const { paragraphs } = scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
      selectors: ['.markdown-body'],
      excludeSelectors: ['.skip'],
    })
    assert.equal(paragraphs.length, 1)
  })

  it('白名单里的后代也算命中（原版 Zh：s 或 s *）', () => {
    const dom = setup(
      '<!doctype html><body>' +
        '<div class="markdown-body"><section><p id="p">This paragraph is a descendant.</p></section></div>' +
        '</body>',
    )
    const { paragraphs } = scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
      selectors: ['.markdown-body'],
    })
    assert.equal(paragraphs.length, 1)
  })
})

describe('首字下沉（DESIGN §12.9）', () => {
  it('字号 ≥ 阈值、单个单字符文本节点的块级元素算首字下沉', () => {
    const dom = new JSDOM(
      '<!doctype html><html><body><p id="cap" style="font-size:40px">L</p></body></html>',
    )
    globalThis.document = dom.window.document as never
    globalThis.Node = dom.window.Node as never
    globalThis.Element = dom.window.Element as never
    globalThis.HTMLElement = dom.window.HTMLElement as never
    const cap = dom.window.document.getElementById('cap') as unknown as Element
    assert.equal(isDropCapLetter(cap, 35), true)
    assert.equal(isDropCapLetter(cap, 80), false, '阈值更高时不成立')
    assert.equal(isDropCapLetter(cap, 0), false, '阈值为 0 时不启用')
  })

  it('多字符或含子元素的不算首字下沉', () => {
    const dom = new JSDOM(
      '<!doctype html><html><body><p id="a" style="font-size:40px">Lo</p><p id="b" style="font-size:40px"><b>L</b></p></body></html>',
    )
    globalThis.document = dom.window.document as never
    globalThis.Node = dom.window.Node as never
    globalThis.Element = dom.window.Element as never
    globalThis.HTMLElement = dom.window.HTMLElement as never
    const a = dom.window.document.getElementById('a') as unknown as Element
    const b = dom.window.document.getElementById('b') as unknown as Element
    assert.equal(isDropCapLetter(a, 35), false)
    assert.equal(isDropCapLetter(b, 35), false)
  })
})

describe('动态重扫：跳过我们自己的译文', () => {
  const setup = (html: string) => {
    const dom = new JSDOM(html, { pretendToBeVisual: true })
    globalThis.document = dom.window.document
    globalThis.Node = dom.window.Node
    return dom
  }

  it('带 data-imt-agent 的译文元素不被扫成段落', () => {
    // 动态重扫时会再扫一遍整页 ⇒ 必须跳过**我们自己**插入的译文，
    // 否则译文会被当成原文再翻一遍（ALIGNMENT D-024）。
    const dom = setup(
      '<!doctype html><body><p id="p">Original paragraph text that is long enough to translate.</p>' +
        '<font class="immersive-translate-target-wrapper" data-imt-agent="1">' +
        '<font class="immersive-translate-target-inner">译文内容</font></font></body>',
    )
    const { paragraphs } = scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
      skipOwnTranslations: true,
      allBlockTags: ['P', 'DIV', 'LI', 'TD', 'H1', 'H2', 'FONT'],
    })
    assert.equal(paragraphs.length, 1)
    assert.match(paragraphs[0].text, /Original paragraph/)
  })

  it('不带该开关时译文元素照常被扫到（默认行为不变）', () => {
    const dom = setup(
      '<!doctype html><body><p id="p">Original paragraph text that is long enough to translate.</p>' +
        '<font class="immersive-translate-target-wrapper" data-imt-agent="1">' +
        '<font class="immersive-translate-target-inner">译文内容</font></font></body>',
    )
    const { paragraphs } = scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
      allBlockTags: ['P', 'DIV', 'LI', 'TD', 'H1', 'H2', 'FONT'],
    })
    assert.ok(paragraphs.length >= 2)
  })

  it('idOffset 让动态那一轮的 id 不与首轮撞车', () => {
    const dom = setup(
      '<!doctype html><body><p id="p">Original paragraph text that is long enough.</p></body>',
    )
    const { paragraphs } = scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
      idOffset: 1000,
      allBlockTags: ['P', 'DIV', 'LI', 'TD', 'H1', 'H2'],
    })
    assert.equal(paragraphs[0].id, 1000)
  })
})
/**
 * D-019 第二步（2026-11-25）：`main` 口径的**扫描根不收窄**。
 *
 * 原版 `mge()`（`recovery-v1.34.4-unpack/wakaru-unpack/content_main-entry-auto/entry.js:24784-24827`）：
 * 先 `jp(bodyNode)` 建容器，之后（除非 `bodyIsRoot`，出厂 `false`）**仍然
 * `jp(document.body)`** ⇒ `bodyNode` / `articleSelector` 不收窄扫描根；
 * `main` 与 `body` 的差别只在**排除项**（`Si()`）。
 *
 * 实测（edge 快照 P4-C1，main 口径两侧对照）：原版 main 译文 421 段、
 * body 424 段（只差 3 段），且原版照译 `#bodyContent` 之外的 `<NAV>` 12 段
 * ⇒ 我们此前按 `articleSelector` 收敛 ⇒ 漏译 12/421 (2.9%) > 2.0% 门限。
 *
 * 站点规则的 `bodyRule.add` 仍然**合并进** `generalRule.bodyRule`
 * （原版 `Fr()`，`content_main/MG.js:672`），只是不再用于选扫描根。
 */
describe('站点规则正文容器（D-019 第二步：扫描根不收窄）', () => {
  const HTML =
    '<!doctype html><body>' +
    '<header id="siteHeader"><a>Donate</a><a>Search</a><a>Log in</a></header>' +
    '<div id="content"><nav id="nav">Contents menu here</nav>' +
    '<div id="bodyContent">' +
    '<p id="lead">This is the article lead paragraph with enough words to translate.</p>' +
    '<p id="more">Another paragraph inside the article body container.</p>' +
    '</div></div>' +
    '<footer id="footer"><p>Help improve MDN and learn how to contribute.</p></footer>' +
    '</body>'

  const setup = () => {
    const dom = new JSDOM(HTML, { pretendToBeVisual: true })
    globalThis.document = dom.window.document
    globalThis.Node = dom.window.Node
    globalThis.NodeFilter = dom.window.NodeFilter
    globalThis.Element = dom.window.Element
    globalThis.HTMLElement = dom.window.HTMLElement
    return dom
  }

  const scan = (root: Element) =>
    scanParagraphs({
      root,
      ...THRESHOLDS,
      inlineTags: ['A', 'B', 'SPAN', 'EM', 'STRONG'],
      allBlockTags: ['P', 'DIV', 'LI', 'TD', 'H1', 'H2', 'HEADER', 'FOOTER', 'NAV'],
    })
      .paragraphs.map((p) => p.text)
      .join(' ')

  it('main 口径的扫描根仍是整页（含正文容器之外的导航与页脚）', () => {
    const doc = setup().window.document
    const mainText = scan(doc.body)
    assert.match(mainText, /article lead paragraph/)
    assert.match(mainText, /Contents menu here/, '导航不在正文容器内，但原版 main 口径照译')
    assert.match(mainText, /Help improve MDN/, '页脚不在正文容器内，但原版 main 口径照扫')
  })

  it('body 口径同样扫整页（原版整页口径也译页头 UI）', () => {
    const doc = setup().window.document
    const bodyText = scan(doc.body)
    assert.match(bodyText, /Help improve MDN/, '整页口径仍扫页脚')
    assert.match(bodyText, /Donate/, '整页口径仍扫页头 UI')
  })

  it('真实维基规则经 mergeRule 合并后仍写入 bodyRule（供 AI 术语上下文等用途）', () => {
    const base: Record<string, unknown> = {
      bodyRule: {
        enable: true,
        articleChildTags: ['P'],
        articleChildTagsNum: 4,
        minTextLength: 800,
        bodyIsRoot: false,
      },
    }
    const wikiRule: SiteRule = {
      id: 'wikipedia',
      matches: '*.wikipedia.org',
      'bodyRule.add': { bodySelector: '#content', articleSelector: '#bodyContent' },
    }
    const merged = mergeRule(base, wikiRule)
    const bodyRule = merged.bodyRule as BodyRule
    assert.equal(bodyRule.bodySelector, '#content')
    assert.equal(bodyRule.articleSelector, '#bodyContent')
    assert.equal(bodyRule.enable, true)
  })
})

describe('U-007 整段裸链接不成段（双侧离线抓包实证）', () => {
  const scanHtml = (fragment: string) => {
    const dom = new JSDOM(`<!doctype html><body>${fragment}</body>`, {
      pretendToBeVisual: true,
    })
    globalThis.document = dom.window.document
    globalThis.Node = dom.window.Node
    globalThis.NodeFilter = dom.window.NodeFilter
    globalThis.Element = dom.window.Element
    globalThis.HTMLElement = dom.window.HTMLElement
    return scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
      inlineTags: ['A', 'B', 'SPAN', 'CODE', 'SUP'],
      allBlockTags: ['P', 'DIV', 'LI', 'TD', 'TH', 'TABLE', 'TR', 'H1', 'H2'],
    }).paragraphs
  }

  it('表格里的裸 URL 不成段，同一行的普通文字照译', () => {
    const paragraphs = scanHtml(
      '<table><tr><td>https://example.com/docs/a</td>' +
        '<td>JavaScript is a programming language widely used today.</td></tr></table>',
    )
    assert.ok(!paragraphs.some((p) => p.text.includes('example.com')))
    assert.ok(paragraphs.some((p) => p.text.includes('JavaScript')))
  })

  it('PHP 这类短大写词仍成段（原版抓包里确实发了）', () => {
    const paragraphs = scanHtml('<table><tr><td>PHP</td></tr></table>')
    assert.ok(paragraphs.some((p) => p.text.trim() === 'PHP'))
  })

  it('句子里夹带 URL 不受影响（保守口径）', () => {
    const paragraphs = scanHtml(
      '<p>Read the docs at https://example.com/guide for more details today.</p>',
    )
    assert.ok(paragraphs.some((p) => p.text.includes('example.com')))
  })

  // 第二十六轮：P2 快照漏译 10/197 全是「<a class=external free>URL</a>
  // + &nbsp; + 编辑图片」的富文本段落。原版把它们送进引擎并产生译文元素；
  // 我方因为 `text.trim()` 抹掉 NBSP 而误判成整段裸 URL，在扫描级删掉。
  // 双侧同页抓包：tools/capture-original-network.mjs --page=u007 --offline
  it('P2 富文本 URL 段落保留，纯文本 / 纯 <a> 裸 URL 仍不成段', () => {
    const url = 'https://example.com/anchor-gamma'
    const paragraphs = scanHtml(
      '<table><tr>' +
        '<td>https://example.com/plain-alpha</td>' +
        '<td><a rel="mw:ExtLink" href="https://example.com/anchor-beta" class="external free">https://example.com/anchor-beta</a></td>' +
        `<td><span><span><a rel="mw:ExtLink" href="${url}" class="external free">${url}</a></span></span>` +
        '<span typeof="mw:Entity">&nbsp;</span>' +
        '<span class="mw-valign-baseline noviewer" typeof="mw:File"><a href="#"><img src="data:image/png;base64,AAAA" width="12" height="12" alt="Edit"></a></span></td>' +
        '<td>JavaScript</td></tr></table>',
    )
    assert.ok(
      !paragraphs.some((p) => p.text.includes('plain-alpha')),
      '纯文本裸 URL 仍不成段（第十八轮请求体基线）',
    )
    assert.ok(!paragraphs.some((p) => p.text.includes('anchor-beta')), '纯 <a> 裸 URL 仍不成段')
    assert.ok(
      paragraphs.some((p) => p.text.includes('anchor-gamma')),
      '带 &nbsp; + 编辑图片的富文本 URL 段落必须保留（原版成段并翻译）',
    )
    assert.ok(
      paragraphs.some((p) => p.text.includes('JavaScript')),
      '同表普通短词仍成段',
    )
  })

  it('isBareLinkParagraph 不得用 trim() 抹掉 NBSP', () => {
    assert.equal(isBareLinkParagraph('https://example.com/x'), true)
    assert.equal(isBareLinkParagraph('  https://example.com/x  '), true, 'ASCII 空白仍剥离')
    assert.equal(
      isBareLinkParagraph('https://example.com/x '),
      false,
      '尾部 NBSP 是富文本内容，不是可剥离的首尾空白',
    )
    assert.equal(isBareLinkParagraph(' https://example.com/x'), false)
    assert.equal(isBareLinkParagraph('https://example.com/x &nbsp;'), false)
  })
})

describe('skipTrailTextRegex（原版 v1.36.5 段落聚合）', () => {
  const setup = (html: string) => {
    const dom = new JSDOM(html, { pretendToBeVisual: true })
    globalThis.document = dom.window.document
    globalThis.Node = dom.window.Node
    globalThis.NodeFilter = dom.window.NodeFilter
    globalThis.Element = dom.window.Element
    globalThis.HTMLElement = dom.window.HTMLElement
    return dom
  }

  it('尾部命中正则的节点从段落剔除（facebook / skool 规则）', () => {
    const dom = setup('<body><p id="p">Hello world<span>…</span></p></body>')
    const base = {
      root: dom.window.document.body,
      ...THRESHOLDS,
      allBlockTags: ['P', 'SPAN'],
    }
    const before = scanParagraphs(base).paragraphs
    assert.ok(before.some((p) => p.text.includes('…')))
    const after = scanParagraphs({ ...base, skipTrailTextRegex: '…' }).paragraphs
    assert.ok(after.length > 0)
    assert.ok(after.every((p) => !p.text.includes('…')))
    assert.equal(after[0].text, 'Hello world')
  })

  it('尾部不匹配时停止回溯；句中命中正则的文本保留（正则锚定尾部）', () => {
    const dom = setup('<body><p id="p">Hello… world<span>…</span></p></body>')
    const { paragraphs } = scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
      allBlockTags: ['P', 'SPAN'],
      skipTrailTextRegex: '…$',
    })
    assert.ok(paragraphs.length > 0)
    assert.equal(paragraphs[0].text, 'Hello… world')
  })
})

describe('isInlineText（原版 ib() 的三条件 + flex）', () => {
  // 出厂值（`default_config.json` generalRule）：blockMinWordCount=4、blockMinTextCount=24
  const T: ParagraphThresholds = {
    blockMinWordCount: 4,
    blockMinTextCount: 24,
    paragraphMinTextCount: 2,
    paragraphMinWordCount: 1,
  }

  it('三条件全成立 ⇒ 行内（短词、短字符、单行）', () => {
    assert.equal(isInlineText('Types', T), true) // 1 词 / 5 字 / 单行
    assert.equal(isInlineText('Nupedia', T), true)
  })

  it('词数超限 ⇒ 块级（`g <= blockMinWordCount` 失败）', () => {
    // 5 个词 > 4
    assert.equal(isInlineText('one two three four five', T), false)
  })

  it('字符数超限 ⇒ 块级（`d.length <= blockMinTextCount` 失败）', () => {
    // 1 个词但 25 字 > 24
    assert.equal(isInlineText('a'.repeat(25), T), false)
  })

  it('含换行 ⇒ 块级（`p < 2` 失败）', () => {
    // 词数 2 / 字符 5，但 split("\n").length = 2 ⇒ 不算行内
    assert.equal(isInlineText('a\nb', T), false)
  })

  it('**不折叠空白**：原文带换行就按换行算（原版直接 `d.split("\\n")`）', () => {
    // "Blog" 判 inline；"\n  Blog\n  " 含换行 ⇒ 判 block。
    // 这正是 F-044 记录的「偏差二」方向，语义必须保持原版口径：
    // 不做 `replace(/\s+/g," ")` 归一化，换行原样参与判定。
    assert.equal(isInlineText('Blog', T), true)
    assert.equal(isInlineText('\n      Blog\n    ', T), false)
  })

  it('display 含 flex ⇒ 强制行内（即使三条件不成立）', () => {
    assert.equal(isInlineText('one two three four five', T, 'flex'), true)
    assert.equal(isInlineText('one two three four five', T, 'inline-flex'), true)
  })

  it('display 不含 flex ⇒ 不改变判定', () => {
    assert.equal(isInlineText('one two three four five', T, 'block'), false)
    assert.equal(isInlineText('Types', T, 'block'), true)
  })

  it('没有 display 输入 ⇒ 等同空串（不误判 flex）', () => {
    assert.equal(isInlineText('one two three four five', T, undefined), false)
    assert.equal(isInlineText('one two three four five', T, ''), false)
  })

  it('阈值恰好在边界上 ⇒ 仍算行内（`<=` 不是 `<`）', () => {
    // 恰好 4 词 / 恰好 24 字 / 单行
    const exactly4Words = 'aa bb cc dd' // 4 词、11 字
    assert.equal(exactly4Words.split(' ').length, 4)
    assert.equal(isInlineText(exactly4Words, T), true, '词数 = 4（`<=`）应算行内')
    const exactly24 = 'a'.repeat(24)
    assert.equal(isInlineText(exactly24, T), true, '字符 = 24（`<=`）应算行内')
  })
})

describe('WordPress wp-block-table 代码块不翻译（2026-12-25 · 用户反馈 linux.com）', () => {
  const setup = (html: string) => {
    const dom = new JSDOM(html, { pretendToBeVisual: true })
    globalThis.document = dom.window.document
    globalThis.Node = dom.window.Node
    globalThis.NodeFilter = dom.window.NodeFilter
    globalThis.Element = dom.window.Element
    globalThis.HTMLElement = dom.window.HTMLElement
    return dom
  }

  const scan = (dom: JSDOM) =>
    scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
      inlineTags: ['A', 'B', 'SPAN', 'EM', 'STRONG'],
      allBlockTags: ['P', 'DIV', 'LI', 'TD', 'H1', 'H2'],
    }).paragraphs

  it('looksLikeCodeBlockText：命令/脚本为 true，正常句子与两词小写随笔为 false', () => {
    assert.equal(looksLikeCodeBlockText('sudo apt-get update'), true)
    assert.equal(looksLikeCodeBlockText('python3 -m venv litellm_env'), true)
    assert.equal(looksLikeCodeBlockText('curl -fsSL https://ollama.com/install.sh | sh'), true)
    assert.equal(looksLikeCodeBlockText('model_list: - model_name: codegemma'), true)
    assert.equal(looksLikeCodeBlockText('This is a normal English sentence.'), false)
    assert.equal(looksLikeCodeBlockText('hello world'), false)
  })

  it('linux.com 16 条真实脚本块文本全部被识别为代码块', () => {
    const samples = [
      'sudo apt-get update',
      'pip \u2013version',
      'sudo apt-get install python3-pip',
      'dpkg -s python3-venv | grep \u201cStatus: install ok installed\u201d',
      'sudo apt install python3-venv -y',
      'python3 -m venv litellm_envsource litellm_env/bin/activate',
      'pip install \u2018litellm[proxy]\u2019',
      'mkdir ~/litellm_configcd ~/litellm_confignano config.yaml',
      'model_list:\u00a0\u00a0\u2013 model_name: codegemma litellm_params:\u00a0\u00a0 model: ollama/codegemma:2b',
      'curl -fsSL https://ollama.com/install.sh | sh',
      'ollama pull codegemma:2b',
      'litellm \u2013config ~/litellm_config/config.yaml',
      'import openai\u00a0client = openai.OpenAI(api_key=\u201canything\u201d)',
      'python3 ./test_script.py',
      'litellm \u2013config ~/litellm_config/config.yaml \u2013num_requests 5',
    ]
    for (const sample of samples) {
      assert.equal(looksLikeCodeBlockText(sample), true, `应识别为代码块：${sample}`)
    }
  })

  it('figure.wp-block-table 单格命令块不成段，普通段落照译', () => {
    const dom = setup(`<!doctype html><html><body>
      <p>This paragraph is a normal sentence that should definitely be translated into Chinese.</p>
      <figure class="wp-block-table"><table class="has-fixed-layout"><tbody><tr><td>sudo apt-get update</td></tr></tbody></table></figure>
      <figure class="wp-block-table"><table class="has-fixed-layout"><tbody><tr><td>curl -fsSL https://ollama.com/install.sh | sh</td></tr></tbody></table></figure>
    </body></html>`)
    const texts = scan(dom).map((p) => p.text)
    assert.deepEqual(texts, [
      'This paragraph is a normal sentence that should definitely be translated into Chinese.',
    ])
    const table = dom.window.document.querySelector('figure.wp-block-table table')
    assert.ok(table)
    assert.equal(isWordPressCodeTable(table), true)
  })

  it('单格散文（带句号）仍照译；普通多列表格、非 wp-block-table 表格不误杀', () => {
    const dom = setup(`<!doctype html><html><body>
      <figure class="wp-block-table"><table class="has-fixed-layout"><tbody><tr><td>This table cell is a normal sentence with period.</td></tr></tbody></table></figure>
      <table><tbody><tr><td>sudo apt-get update</td><td>sudo apt-get install curl</td></tr></tbody></table>
      <table><tbody><tr><td>sudo apt-get update</td></tr></tbody></table>
    </body></html>`)
    const texts = scan(dom).map((p) => p.text)
    assert.ok(
      texts.some((t) => t.includes('This table cell is a normal sentence with period.')),
      `单格散文应照译：${JSON.stringify(texts)}`,
    )
    assert.ok(
      texts.some((t) => t.includes('sudo apt-get update')) &&
        texts.some((t) => t.includes('sudo apt-get install curl')),
      `普通多列表格应照译：${JSON.stringify(texts)}`,
    )
    // 非 wp-block-table 包裹的单格 table：不是 WordPress 代码块形态 ⇒ 不按本规则跳过
    assert.ok(
      texts.includes('sudo apt-get update'),
      `非 wp-block-table 表格不误杀：${JSON.stringify(texts)}`,
    )
  })
})

describe('展示分行标题合并（F-383）', () => {
  const setup = (html: string) => {
    const dom = new JSDOM(html, { pretendToBeVisual: true })
    globalThis.document = dom.window.document
    globalThis.Node = dom.window.Node
    globalThis.NodeFilter = dom.window.NodeFilter
    globalThis.Element = dom.window.Element
    globalThis.HTMLElement = dom.window.HTMLElement
    return dom
  }

  const blockDisplay = (dom: JSDOM) => {
    for (const el of Array.from(dom.window.document.querySelectorAll('h1 span'))) {
      ;(el as HTMLElement).style.display = 'block'
    }
  }

  const scan = (dom: JSDOM) =>
    scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
      inlineTags: ['A', 'B', 'SPAN', 'EM', 'STRONG'],
      allBlockTags: ['P', 'DIV', 'LI', 'TD', 'H1', 'H2'],
    })

  it('两个 display:block 的 H1 视觉行合并为整句一段', () => {
    const dom = setup(`<!doctype html><html><body>
      <h1><span class="first-line">Pulse of the</span><span class="second-line">financial web</span></h1>
    </body></html>`)
    blockDisplay(dom)
    const { paragraphs } = scan(dom)
    assert.equal(paragraphs.length, 1)
    assert.equal(paragraphs[0]?.text, 'Pulse of thefinancial web')
    assert.equal(paragraphs[0]?.container?.tagName, 'H1')
    const spans = Array.from(dom.window.document.querySelectorAll('h1 span'))
    assert.equal(findDisplayLineHeadings(dom.window.document.body, () => true).length, 1)
    assert.equal(spans.length, 2)
  })

  it('三行展示标题同样合并；普通多行块不合并', () => {
    const dom = setup(`<!doctype html><html><body>
      <h2><span>One</span><span>Two</span><span>Three</span></h2>
      <div><span>Block</span><span>lines</span></div>
    </body></html>`)
    for (const el of Array.from(dom.window.document.querySelectorAll('h2 span, div span'))) {
      ;(el as HTMLElement).style.display = 'block'
    }
    const texts = scan(dom).paragraphs.map((p) => p.text)
    assert.ok(texts.includes('OneTwoThree'), `三行标题应合并：${JSON.stringify(texts)}`)
    assert.ok(
      texts.includes('Block') && texts.includes('lines'),
      `普通 div 不合并：${JSON.stringify(texts)}`,
    )
  })

  it('含链接 / <code> / <br> 的标题不合并（保留独立段落）', () => {
    for (const inner of [
      '<a href="https://example.com">Link</a>',
      '<code>snippet</code>',
      '<br>',
    ]) {
      const dom = setup(`<!doctype html><html><body>
        <h1><span>First line ${inner}</span><span>Second line</span></h1>
      </body></html>`)
      blockDisplay(dom)
      assert.equal(findDisplayLineHeadings(dom.window.document.body, () => true).length, 0)
    }
  })
})
