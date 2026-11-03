/**
 * 段落扫描的单元测试。
 *
 * 口径：docs/DESIGN.md §12.3（行内 / 块级判定）、§12.4（落点 = 公共祖先容器）。
 * 证据：recovery/wakaru-unpack/content_main-entry-auto/chunk_kce.js:117-125
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { JSDOM } from 'jsdom'
import {
  isDropCapLetter,
  isInlineText,
  meetsParagraphThreshold,
  scanParagraphs,
  type ParagraphThresholds,
} from '../../src/content/scanner.ts'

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
    assert.equal(
      (elements[0] as { element: Element }).element.textContent,
      '+',
      '代码内容没丢',
    )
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
    const dom = setup('<!doctype html><body><p id="p">Original paragraph text that is long enough.</p></body>')
    const { paragraphs } = scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
      idOffset: 1000,
      allBlockTags: ['P', 'DIV', 'LI', 'TD', 'H1', 'H2'],
    })
    assert.equal(paragraphs[0].id, 1000)
  })
})
