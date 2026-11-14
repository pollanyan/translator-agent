/**
 * D-021：标题 `<a class="headerlink">¶</a>` 的请求体形态（原版 `Ore()` 语义）。
 *
 * ## 根因（对着 v1.34.4 `content_main.js` 的 `t1()` @2251236、`Ore()` @1657923）
 *
 * ```js
 * let o = t.original || t,                       // ← 原始节点数组（未上提）
 *     a = Ore(i, e, o, n.ignoreRichSelectors||[], n.domPurifyAddTags);
 * ...
 * for (let f = 0; f < o.length; f++) {
 *   let h = o[f], b = h.parentNode, v = h.textContent || "", x = b?.textContent || "";
 *   if (h.nodeType === Node.TEXT_NODE && b && v === x && (h = b), c) ...  // ← 上提
 * ```
 *
 * 「文本节点内容 == 父元素 textContent 时，把该节点换成父元素」(`(h=b)`)
 * **只发生在构造 `g`（文本形态）的循环里**，`Ore()` 拿到的是 `o`（上提前）。
 * `Ore()` 的 `p()` 对元素取 `innerText`、对文本节点取 `textContent`；隐藏的
 * `<a class="headerlink">` 的 `innerText` 是空串，而它的 `¶` 文本节点
 * `textContent` 是 `"¶"` ⇒ `f()` 里 `m(p(s)) !== m(l)` ⇒ **发纯文本 `¶`**。
 *
 * 本项目此前把上提后的 `flat` 同时喂给 `buildBlockHtml()`（Ore 等价物）：
 * `¶` 被上提成 `<a>` 后，`p(s)` 与 `l` **同源都是 `""`** ⇒ 误判「块文本 ==
 * 累计文本」⇒ 走 `Vre(<a>)` 发 `<a>¶</a>` ⇒ 编号成 `<c1>¶</c1>`，
 * 译后还原回隐藏锚点 ⇒ 可见译文少一个 `¶`（P1 页 6 个标题段）。
 *
 * ## 双侧抓包（硬证据）
 * - `tests/comparison/results/network/original-google-offline.json`
 *   `<span id=0>3.1. </span>Using Python as a Calculator¶`（¶ 纯文本）
 * - `tests/comparison/results/network/ours-google-offline.json`
 *   `<c0>3.1.1. </c0>Numbers<c1>¶</c1>`（¶ 被编号）
 *
 * 本文件同时用「可见锚点」做反例：修复不是「一刀切把 ¶ 变纯文本」，
 * 而是严格复刻 `Ore()` 的 `m(p(s)) == m(l)` 判定 —— 锚点可见
 * （innerText === "¶"）时原版同样会发 `<a>¶</a>`。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { JSDOM } from 'jsdom'
import { buildRichHtml, restoreRichTags } from '../../src/content/rich-text.ts'
import type { ParagraphPart } from '../../src/content/scanner.ts'

const ADD_TAGS: readonly string[] = [
  'iframe',
  'button',
  'select',
  'option',
  'mjx-container',
  'mjx-math',
  'use',
  'd-math',
  'mathml',
  'asciimath',
  'latex',
  'mathmlword',
  'semantics',
  'annotation-xml',
  'annotation',
  'ci',
]

/** 原版 Bing 形态：delimiters[2]='b'（token 前缀）+ richTag='c'。 */
const BING_DELIMITERS = ['<code>', '</code>', 'b']
/** 原版 Google 形态：无 delimiters[2]、无 richTag → `id=N`。 */
const GOOGLE_DELIMITERS = ['{', '}']

/**
 * 造 P1 标题段落（docs.python.org 的真实 DOM 形态）。
 *
 * @param anchorVisible 隐藏锚点的 `innerText` 是否为 `"¶"`。
 *   - `false`（线上实际）：CSS `visibility:hidden` ⇒ `innerText === ""`；
 *   - `true`（对照）：`innerText === "¶"`，用来证明 Ore 的判定条件。
 */
function makeHeading(anchorVisible: boolean): {
  container: Element
  parts: ParagraphPart[]
} {
  const dom = new JSDOM(
    '<!doctype html><html><body><h2 id="c">' +
      '<span class="section-number">3.1.1. </span>Numbers' +
      '<a class="headerlink" href="#numbers" title="Permalink to this heading">¶</a>' +
      '</h2></body></html>',
  )
  const document = dom.window.document
  // 真实净化链路（purifyRichHtml 出厂 true）需要 document。
  ;(globalThis as Record<string, unknown>).document = document

  const container = document.getElementById('c')!
  const span = container.querySelector('span')!
  const anchor = container.querySelector('a')!
  // jsdom 不实现 innerText；显式定义，模拟浏览器对 visibility:hidden 的取值。
  Object.defineProperty(anchor, 'innerText', {
    value: anchorVisible ? '¶' : '',
    configurable: true,
  })

  const parts: ParagraphPart[] = [
    { type: 'text', node: span.firstChild as Text },
    { type: 'text', node: container.childNodes[1] as Text },
    { type: 'text', node: anchor.firstChild as Text },
  ]
  return { container, parts }
}

function build(anchorVisible: boolean, delimiters: string[], richTag?: string) {
  const { container, parts } = makeHeading(anchorVisible)
  return buildRichHtml({
    parts,
    container,
    delimiters,
    richTag,
    purifyRichHtml: true,
    domPurifyAddTags: ADD_TAGS,
    smallCodeLength: 30,
  })
}

describe('D-021：隐藏 headerlink 的 ¶ 必须是纯文本（对齐原版 Ore）', () => {
  it('Google 形态：`¶` 不带标签编号，且 section-number 仍正常编号', () => {
    const form = build(false, GOOGLE_DELIMITERS)
    assert.equal(
      form.html,
      '<span id=0>3.1.1. </span>Numbers¶',
      '¶ 必须是纯文本；<span class=section-number> 仍应编号',
    )
    assert.equal(form.variables.length, 0, '标题里没有「保留原文」变量')
  })

  it('Bing 形态：`¶` 不带 `<cN>`，且 `<c0>` 仍在', () => {
    const form = build(false, BING_DELIMITERS, 'c')
    assert.equal(form.html, '<c0>3.1.1. </c0>Numbers¶')
  })

  it('译后还原：¶ 是纯文本，不受 restoreRichTags 影响', () => {
    const form = build(false, GOOGLE_DELIMITERS)
    const restored = restoreRichTags(form.html, form.tags)
    assert.ok(restored.includes('Numbers¶'), `译文应保留 ¶：${restored}`)
    assert.ok(!restored.includes('<c1>') && !restored.includes('id=1'), '¶ 不应被编号')
  })
})

describe('D-021 反例：不是一刀切，锚点可见时原版也发 `<a>¶</a>`', () => {
  it('Google 形态：innerText === "¶" ⇒ Ore 判定相等 ⇒ 编号成 `<a id=1>`', () => {
    const form = build(true, GOOGLE_DELIMITERS)
    assert.equal(form.html, '<span id=0>3.1.1. </span>Numbers<a id=1>¶</a>')
  })

  it('Bing 形态：innerText === "¶" ⇒ 编号成 `<c1>¶</c1>`', () => {
    const form = build(true, BING_DELIMITERS, 'c')
    assert.equal(form.html, '<c0>3.1.1. </c0>Numbers<c1>¶</c1>')
  })
})
