/**
 * `src/content/selection/capture.ts`（169 行，此前**零覆盖**）。
 *
 * F-227 把它标为「待补（依赖 canvas API）」，但本轮核实：
 * **该模块没有任何 canvas 依赖** —— 只有 `Range` / `DOMRect` / HTML 元素。
 * jsdom 完全可测。补齐 F-227 遗留的最后一个零覆盖模块。
 *
 * ## 写测试时踩的两个坑（都已修正，值得记住）
 *
 * 1. **全局构造器**：模块里用 `instanceof Element`，node 里没有 `Element`
 *    ⇒ 必须把 jsdom 的 `Element` / `Node` / `Range` 也挂到 `globalThis`。
 * 2. **range 要落在内联元素上**：`buildContextText` 取的是
 *    `range.startContainer.parentElement` 的**兄弟段**。若 range 落在 `<p>`
 *    的文本节点上，`parentElement` 是 `<body>` ⇒ 取到整页文本
 *    （实测输出 `"\n前一段本段后一段\n"`）。正确做法是 range 落在
 *    `<p>` 内的 `<span>` 上。
 */

import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { afterEach, beforeEach, describe, it } from 'node:test'

import {
  buildContextText,
  captureSelection,
  isInsideEditable,
  selectableRects,
} from '../../src/content/selection/capture.ts'

let dom: JSDOM
let document: Document
let window: Window

beforeEach(() => {
  dom = new JSDOM('<!doctype html><html><body></body></html>')
  document = dom.window.document
  window = dom.window as unknown as Window
  const g = globalThis as unknown as Record<string, unknown>
  g.document = document
  g.window = window
  g.Element = dom.window.Element
  g.HTMLElement = dom.window.HTMLElement
  g.Node = dom.window.Node
  g.Range = dom.window.Range
  g.DOMRect = dom.window.DOMRect
  // captureSelection 用 instanceof HTMLTextAreaElement / HTMLInputElement
  g.HTMLTextAreaElement = dom.window.HTMLTextAreaElement
  g.HTMLInputElement = dom.window.HTMLInputElement
  g.HTMLDivElement = dom.window.HTMLDivElement
  g.HTMLParagraphElement = dom.window.HTMLParagraphElement
})

afterEach(() => {
  dom.window.close()
})

function setup(html: string): void {
  document.body.innerHTML = html
}

/** 对某元素的唯一文本子节点建 range。 */
function rangeOf(el: Element, start = 0, end?: number): Range {
  const node = el.firstChild as Text
  const r = document.createRange()
  r.setStart(node, start)
  r.setEnd(node, end ?? node.length)
  return r
}

describe('buildContextText（原版 UV() @47559）', () => {
  it('null range ⇒ 空串', () => {
    assert.equal(buildContextText(null, 'imt-target'), '')
  })

  it('取「前一段 + 本段 + 后一段」用换行拼接', () => {
    setup('<p>前一段</p><p><span id="x">本段</span></p><p>后一段</p>')
    const out = buildContextText(rangeOf(document.getElementById('x')!), 'imt-target')
    assert.equal(out, ['前一段', '本段', '后一段'].join('\n'))
  })

  it('首段没有前兄弟 ⇒ 前为空，仍三段结构', () => {
    setup('<p><span id="x">本段</span></p><p>后一段</p>')
    const out = buildContextText(rangeOf(document.getElementById('x')!), 'imt-target')
    assert.equal(out, ['', '本段', '后一段'].join('\n'))
  })

  it('末段没有后兄弟 ⇒ 后为空', () => {
    setup('<p>前一段</p><p><span id="x">本段</span></p>')
    const out = buildContextText(rangeOf(document.getElementById('x')!), 'imt-target')
    assert.equal(out, ['前一段', '本段', ''].join('\n'))
  })

  it('每段截断 200 字（原版 slice(0,200)）', () => {
    const long = 'x'.repeat(500)
    setup(`<p><span id="x">${long}</span></p>`)
    const out = buildContextText(rangeOf(document.getElementById('x')!), 'imt-target')
    const self = out.split('\n')[1]
    assert.equal(self.length, 200, `本段应截到 200，实测 ${self.length}`)
  })

  it('剔除译文容器（wrapperClass 对应的 font）避免上下文被译文污染', () => {
    setup('<p><span id="x">本段</span><font class="imt-target">译文内容</font></p>')
    const out = buildContextText(rangeOf(document.getElementById('x')!), 'imt-target')
    assert.ok(!out.includes('译文内容'), `译文应被剔除：${JSON.stringify(out)}`)
    assert.ok(out.includes('本段'))
  })
})

describe('isInsideEditable（原版 Fhe() @3516）', () => {
  it('selection range 的 commonAncestor 在 [contenteditable] 内 ⇒ true', () => {
    setup('<div contenteditable="true" id="e">可编辑文字</div>')
    const el = document.getElementById('e')!
    const r = document.createRange()
    r.selectNodeContents(el)
    assert.equal(isInsideEditable(r), true)
  })

  it('普通段落 ⇒ false', () => {
    setup('<p id="p">普通文字</p>')
    const el = document.getElementById('p')!
    const r = document.createRange()
    r.selectNodeContents(el)
    assert.equal(isInsideEditable(r), false)
  })

  it('null range ⇒ false', () => {
    assert.equal(isInsideEditable(null), false)
  })
})

describe('selectableRects（选区外接矩形）—— jsdom 不可测，只验边界', () => {
  /**
   * ⚠️ 这个函数需要**真实布局引擎**：
   * - `Range.getClientRects()` —— jsdom 未实现
   * - `document.elementFromPoint()` —— jsdom 未实现
   * - `getComputedStyle(el).userSelect` —— jsdom 恒为空串
   *
   * 这才是 F-227 标注「依赖 canvas API」的真实含义（实为**布局 API**）。
   * ⇒ 只测能测的：`null` 边界 + 缺 API 时抛错的**已知行为**。
   * 真机行为由 `tests/e2e/selection.test.ts` 覆盖（需 GUI 环境，见 F-267）。
   */
  it('null range ⇒ 空数组（纯边界，不需要布局）', () => {
    assert.deepEqual(selectableRects(null), [])
  })

  it('jsdom 没有 getClientRects ⇒ 抛 TypeError（已知限制，非缺陷）', () => {
    setup('<p id="p">文字</p>')
    const r = rangeOf(document.getElementById('p')!)
    assert.equal(
      typeof (r as unknown as { getClientRects?: unknown }).getClientRects,
      'undefined',
      'jsdom 本就不实现布局 API',
    )
    assert.throws(() => selectableRects(r), TypeError, '缺 API 时应抛 TypeError 而非静默返回')
  })
})

describe('captureSelection（原版 @47347 的两条分支）', () => {
  it('无选区 ⇒ null', () => {
    setup('<p>文字</p>')
    assert.equal(captureSelection('imt-target'), null)
  })

  it('普通段落选中 ⇒ 带 text / range / inTextField=false', () => {
    setup('<p id="p">hello world</p>')
    const r = rangeOf(document.getElementById('p')!, 0, 5)
    // jsdom 没有布局 ⇒ stub getBoundingClientRect / getClientRects，
    // 才能走到「构造 CapturedSelection」的分支。
    ;(r as unknown as { getBoundingClientRect: () => DOMRect }).getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 10, height: 10 }) as DOMRect
    ;(r as unknown as { getClientRects: () => DOMRect[] }).getClientRects = () => [
      { left: 0, top: 0, width: 10, height: 10 } as DOMRect,
    ]
    const sel = window.getSelection()!
    sel.removeAllRanges()
    sel.addRange(r)

    const out = captureSelection('imt-target')
    assert.ok(out, '应有捕获结果')
    assert.equal(out!.text, 'hello')
    assert.equal(out!.inTextField, false)
    assert.ok(out!.range, '普通段落应带 range')
  })

  /**
   * ⚠️ `inTextField` 的判据是 **`document.activeElement instanceof HTMLTextAreaElement`**
   * 且 `selectionStart !== selectionEnd`（原版 @47347-47360）。
   * **不是** `[contenteditable]`（那是 `isInsideEditable()` 的职责）。
   * 我在第一版测试里把两者混为一谈（实测失败后查源码才发现）。
   */
  it('<textarea> 内选中 ⇒ inTextField=true，range=null，context=整个 value', () => {
    setup('<textarea id="t">hello world</textarea>')
    const ta = document.getElementById('t') as HTMLTextAreaElement
    ta.focus()
    // jsdom 的 setSelectionRange 会同步 selectionStart/End
    ta.setSelectionRange(0, 5)
    assert.equal(document.activeElement, ta, '前提：textarea 必须是 activeElement')

    const out = captureSelection('imt-target')
    assert.ok(out, '应有捕获结果')
    assert.equal(out!.text, 'hello')
    assert.equal(out!.inTextField, true, 'textarea 内应判为输入框')
    assert.equal(out!.range, null, 'textarea 分支不带 range')
    assert.equal(out!.contextText, 'hello world', '上下文是整个 value')
  })

  it('contenteditable 里选中 ⇒ **不是** inTextField（那是 isInsideEditable 的职责）', () => {
    setup('<div contenteditable="true" id="e">editable text</div>')
    const el = document.getElementById('e')!
    const r = document.createRange()
    r.selectNodeContents(el)
    ;(r as unknown as { getBoundingClientRect: () => DOMRect }).getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 10, height: 10 }) as DOMRect
    const sel = window.getSelection()!
    sel.removeAllRanges()
    sel.addRange(r)

    const out = captureSelection('imt-target')
    assert.ok(out, '应有捕获结果')
    assert.equal(out!.inTextField, false, 'contenteditable 不归 inTextField 管')
  })
})
