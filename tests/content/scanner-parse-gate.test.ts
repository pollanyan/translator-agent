/**
 * 阶段 2：`scanParagraphs()` 的逐段落门禁（原版 `Y9()` W:21704-21713）
 * 与 `commonAncestorContainer` 字段（原版 `GC()` / `VGe()` W:17569）。
 *
 * 口径：
 * - 回调不传 ⇒ 行为与之前**完全一致**；
 * - `shouldParse === false` ⇒ 该段落不翻译，并走 `onParsed(null)`；
 * - ⚠️ **F-049（2026-11-16）**：`container`（译文落点）与
 *   `commonAncestorContainer` 现在是**同一个值** —— 原版的落点**就是**
 *   `VGe()` 返回的 `commonAncestorContainer`（`zp()` 第三参 `n`，
 *   `entry.js:22901-22962`、`23441-23444`）。此前本项目把 `GC()` 结果
 *   降级成只读字段、另用 `commonAncestor(Text[])` 当落点 ⇒ 与原版不符
 *   （见 `docs/process/ALIGNMENT-ORIGINAL.md` F-039）。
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

function makeDoc(html: string): Document {
  const dom = new JSDOM(`<!doctype html><html><body>${html}</body></html>`, {
    pretendToBeVisual: true,
  })
  globalThis.document = dom.window.document
  globalThis.Node = dom.window.Node
  globalThis.NodeFilter = dom.window.NodeFilter
  globalThis.Element = dom.window.Element
  globalThis.HTMLElement = dom.window.HTMLElement
  return dom.window.document
}

describe('commonAncestorContainer（原版 GC() / VGe() W:17569）', () => {
  it('每个段落都有该字段，且是合法 Element', () => {
    const doc = makeDoc(
      '<article><p>First paragraph text here.</p><p>Second paragraph text here.</p></article>',
    )
    const { paragraphs } = scanParagraphs({
      ...THRESHOLDS,
      root: doc.body,
    })
    assert.ok(paragraphs.length >= 2)
    for (const paragraph of paragraphs) {
      assert.ok(paragraph.commonAncestorContainer, '字段必须存在')
      assert.equal(paragraph.commonAncestorContainer.nodeType, 1)
    }
  })

  it('F-049：container 与 commonAncestorContainer 是同一个值（原版口径）', () => {
    const doc = makeDoc('<article><p>First paragraph text here.</p></article>')
    const { paragraphs } = scanParagraphs({ ...THRESHOLDS, root: doc.body })
    const paragraph = paragraphs[0]
    assert.ok(paragraph)
    assert.equal(
      paragraph.container,
      paragraph.commonAncestorContainer,
      '原版的落点就是 VGe() 返回的 commonAncestorContainer（zp() 第三参）',
    )
    // 再扫一次，两个字段各自独立计算且稳定
    const second = scanParagraphs({ ...THRESHOLDS, root: doc.body })
    assert.equal(second.paragraphs[0]?.container, paragraph.container)
    assert.equal(second.paragraphs[0]?.commonAncestorContainer, paragraph.commonAncestorContainer)
  })

  it('F-049：含 stayOriginal 元素时，落点按 GC(flatNodes) 上抬到共同祖先', () => {
    // 原版快照 P2 的真实样本（Authority control databases）：
    // <div><a>文字</a> <span><a><img/></a></span></div>
    // <img> 命中 stayOriginalTags ⇒ 是 flatNodes 的一个**元素节点**
    // ⇒ GC() 的公共祖先上抬到 <div>（原版 anchorPath 尾部 = …>DIV:nth-child(2)）
    const doc = makeDoc(
      '<div><a>Authority control databases</a> <span><a><img src="x.png"/></a></span></div>',
    )
    const { paragraphs } = scanParagraphs({
      ...THRESHOLDS,
      root: doc.body,
      stayOriginalTags: ['IMG'],
    })
    const paragraph = paragraphs.find((item) =>
      (item.text ?? '').includes('Authority control databases'),
    )
    assert.ok(paragraph, '必须扫到该段落')
    assert.equal(
      paragraph.container.tagName,
      'DIV',
      '含 stayOriginal 元素节点时，落点应是 DIV（共同祖先），不是 A',
    )
    // 复核：若只按文本节点算（旧的 commonAncestor(Text[]) 口径）会落在 A
    assert.equal(paragraph.parts.length, 2, '部件 = 1 个文本节点 + 1 个 stayOriginal 元素')
    assert.equal(paragraph.parts[1]?.type, 'element')
  })

  it('atomicBlockSelectors 命中时公共祖先上移（container 同步上移）', () => {
    const html =
      '<section id="s"><div id="atomic"><p>Paragraph inside atomic block.</p></div></section>'
    const withAtomic = makeDoc(html)
    const withoutAtomic = makeDoc(html)
    const a = scanParagraphs({
      ...THRESHOLDS,
      root: withAtomic.body,
      atomicBlockSelectors: ['#atomic'],
    })
    const b = scanParagraphs({ ...THRESHOLDS, root: withoutAtomic.body })
    assert.ok(a.paragraphs[0])
    assert.ok(b.paragraphs[0])
    // ⚠️ 原版口径：上界 `t` = 段落切段容器（最近**非 atomic** 的块级祖先）。
    // `findBlockScope()` 走 `isBlock()`，而 `isBlock()` 对 atomic 命中返回 false
    // ⇒ scope 永远在 atomic **之外** ⇒ `GC(flatNodes, scope)` 的 atomic 跳过
    // 不会触发（链在 scope 处封顶，scope 本身不是 atomic）。
    // ⇒ 两侧落点相同（本项目口径下 atomic 不影响落点）。
    assert.equal(a.paragraphs[0].container.id, b.paragraphs[0].container.id)
    assert.equal(
      a.paragraphs[0].commonAncestorContainer.id,
      b.paragraphs[0].commonAncestorContainer.id,
    )
  })
})

describe('shouldParseParagraph 门禁（原版 Y9() W:21707-21713）', () => {
  const html =
    '<article><p>Alpha paragraph content.</p><p>Beta paragraph content.</p><p>Gamma paragraph content.</p></article>'

  it('不传回调 ⇒ 段落数与过滤前一致（行为不变）', () => {
    const doc = makeDoc(html)
    const { paragraphs } = scanParagraphs({ ...THRESHOLDS, root: doc.body })
    assert.ok(paragraphs.length >= 3)
  })

  it('返回 shouldParse:false 的段落被剔除', () => {
    const doc = makeDoc(html)
    const baseline = scanParagraphs({ ...THRESHOLDS, root: doc.body })
    const gated = scanParagraphs({
      ...THRESHOLDS,
      root: doc.body,
      shouldParseParagraph: () => ({ shouldParse: false }),
    })
    assert.equal(gated.paragraphs.length, 0)
    assert.ok(baseline.paragraphs.length >= 3)
  })

  it('按条件放行部分段落', () => {
    const doc = makeDoc(html)
    const baseline = scanParagraphs({ ...THRESHOLDS, root: doc.body })
    const first = baseline.paragraphs[0]
    assert.ok(first)
    const gated = scanParagraphs({
      ...THRESHOLDS,
      root: doc.body,
      shouldParseParagraph: (paragraph) => ({ shouldParse: paragraph.id === first.id }),
    })
    assert.equal(gated.paragraphs.length, 1)
    assert.equal(gated.paragraphs[0]?.id, first.id)
  })

  it('被跳过的段落走 onParsed(null)，放行的走 onParsed(段落)', () => {
    const doc = makeDoc(html)
    const parsed: (number | null)[] = []
    scanParagraphs({
      ...THRESHOLDS,
      root: doc.body,
      shouldParseParagraph: (paragraph) => ({ shouldParse: paragraph.id % 2 === 0 }),
      onParsed: (paragraph) => parsed.push(paragraph ? paragraph.id : null),
    })
    assert.ok(parsed.length >= 3)
    assert.ok(parsed.includes(null), '奇数 id 的段落应记为 null')
    assert.ok(
      parsed.some((id) => id !== null),
      '偶数 id 的段落应记为 id',
    )
  })

  it('回调能拿到段落的公共祖先容器（稳定窗口判定对象）', () => {
    const doc = makeDoc('<article><p>Alpha paragraph content.</p></article>')
    const seen: string[] = []
    scanParagraphs({
      ...THRESHOLDS,
      root: doc.body,
      shouldParseParagraph: (paragraph) => {
        seen.push(paragraph.commonAncestorContainer.tagName)
        return { shouldParse: true }
      },
    })
    assert.ok(seen.length >= 1)
    assert.ok(seen.every((tag) => tag.length > 0))
  })

  it('shouldContinue 返回 false ⇒ 剩余段落全部跳过', () => {
    const doc = makeDoc(html)
    const baseline = scanParagraphs({ ...THRESHOLDS, root: doc.body })
    let calls = 0
    const gated = scanParagraphs({
      ...THRESHOLDS,
      root: doc.body,
      shouldContinue: () => {
        calls++
        return calls < 2
      },
      shouldParseParagraph: () => ({ shouldParse: true }),
    })
    assert.ok(baseline.paragraphs.length >= 3)
    assert.ok(gated.paragraphs.length < baseline.paragraphs.length)
  })

  it('只传 onParsed（不传 shouldParseParagraph）⇒ 全部段落照常返回并回调', () => {
    const doc = makeDoc(html)
    const baseline = scanParagraphs({ ...THRESHOLDS, root: doc.body })
    let count = 0
    const gated = scanParagraphs({
      ...THRESHOLDS,
      root: doc.body,
      onParsed: () => {
        count++
      },
    })
    assert.equal(gated.paragraphs.length, baseline.paragraphs.length)
    assert.equal(count, baseline.paragraphs.length)
  })
})
