/**
 * 划词翻译选区捕获（原版 `gxe()` / `UV()` / `Fhe()` / `u1e()`）。
 *
 * 此前**完全无测试**（169 行）。这里覆盖可在 jsdom 验证的纯逻辑：
 * - `buildContextText()`：上下文窗口（前段 / 本段 / 后段）+ 剔除译文容器
 * - `isInsideEditable()`：可编辑元素判定
 *
 * ⚠️ 未覆盖的（需真浏览器）：`captureSelection()` 的选区获取、
 * `selectableRects()` 的 `getClientRects()` —— jsdom 不实现 Range 几何。
 */

import assert from 'node:assert/strict'
import { before, beforeEach, describe, it } from 'node:test'
import { JSDOM } from 'jsdom'

type CaptureMod = typeof import('../../src/content/selection/capture.ts')
let buildContextText: CaptureMod['buildContextText']
let isInsideEditable: CaptureMod['isInsideEditable']

let dom: JSDOM

before(async () => {
  dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true })
  const g = globalThis as unknown as Record<string, unknown>
  g.document = dom.window.document
  g.Node = dom.window.Node
  g.HTMLElement = dom.window.HTMLElement
  g.Element = dom.window.Element
  g.Range = dom.window.Range
  g.Text = dom.window.Text
  g.getComputedStyle = dom.window.getComputedStyle.bind(dom.window)
  // 动态 import：源码里的 `instanceof Element` 用模块加载时的全局构造器
  const mod = await import('../../src/content/selection/capture.ts')
  buildContextText = mod.buildContextText
  isInsideEditable = mod.isInsideEditable
})

beforeEach(() => {
  dom.window.document.body.innerHTML = ''
})

describe('buildContextText（原版 UV）', () => {
  it('null range ⇒ 空串', () => {
    assert.equal(buildContextText(null, 'imt-target'), '')
  })

  it('前段 / 本段 / 后段 用换行拼接', () => {
    const doc = dom.window.document
    // ⚠️ 源码取的是 `range.startContainer.parentElement` 的**兄弟**，
    // 所以「本段」必须是某个容器的直接子元素（三 <p> 同级）。
    doc.body.innerHTML = `<div>
      <p id="prev">前一段</p>
      <p id="self">当前段</p>
      <p id="next">后一段</p>
    </div>`
    const self = doc.getElementById('self')!
    const range = doc.createRange()
    // ⚠️ 必须选**文本节点**（`selectNodeContents(p)` 会让 startContainer 变成 <p>
    // 本身，parentElement 就成了外层 div ⇒ 前/后段取不到）。
    range.setStart(self.firstChild!, 0)
    range.setEnd(self.firstChild!, (self.firstChild as Text).length)
    const out = buildContextText(range, 'imt-target')
    assert.match(out, /前一段/)
    assert.match(out, /当前段/)
    assert.match(out, /后一段/)
    // HTML 里的缩进会带进 textContent ⇒ 只验「三段都在且顺序正确」
    assert.ok(
      out.indexOf('前一段') < out.indexOf('当前段') &&
        out.indexOf('当前段') < out.indexOf('后一段'),
      `顺序应为 前→本→后，实际：${JSON.stringify(out)}`,
    )
  })

  it('剔除译文容器（font.wrapperClass）', () => {
    const doc = dom.window.document
    doc.body.innerHTML = `
      <div>
        <p id="self">原文<font class="imt-target">译文</font></p>
      </div>`
    const self = doc.getElementById('self')!
    const range = doc.createRange()
    range.setStart(self.firstChild!, 0)
    range.setEnd(self.firstChild!, (self.firstChild as Text).length)
    const out = buildContextText(range, 'imt-target')
    assert.match(out, /原文/)
    assert.equal(out.includes('译文'), false, '译文容器必须被剔除')
  })

  it('没有兄弟节点 ⇒ 仍返回本段（前后为空行）', () => {
    const doc = dom.window.document
    doc.body.innerHTML = `<div><p id="only">唯一段</p></div>`
    const only = doc.getElementById('only')!
    const range = doc.createRange()
    range.setStart(only.firstChild!, 0)
    range.setEnd(only.firstChild!, (only.firstChild as Text).length)
    const out = buildContextText(range, 'imt-target')
    assert.equal(out, '\n唯一段\n', '前后段为空')
  })
})

describe('isInsideEditable（原版 Fhe）', () => {
  it('null range ⇒ false', () => {
    assert.equal(isInsideEditable(null), false)
  })

  it('contenteditable="" 内 ⇒ true', () => {
    const doc = dom.window.document
    doc.body.innerHTML = `<div contenteditable=""><p id="in">文字</p></div>`
    const range = doc.createRange()
    range.selectNodeContents(doc.getElementById('in')!)
    assert.equal(isInsideEditable(range), true)
  })

  it('contenteditable="true" 内 ⇒ true', () => {
    const doc = dom.window.document
    doc.body.innerHTML = `<div contenteditable="true"><p id="in">文字</p></div>`
    const range = doc.createRange()
    range.selectNodeContents(doc.getElementById('in')!)
    assert.equal(isInsideEditable(range), true)
  })

  it('普通元素内 ⇒ false', () => {
    const doc = dom.window.document
    doc.body.innerHTML = `<div><p id="in">文字</p></div>`
    const range = doc.createRange()
    range.selectNodeContents(doc.getElementById('in')!)
    assert.equal(isInsideEditable(range), false)
  })
})
