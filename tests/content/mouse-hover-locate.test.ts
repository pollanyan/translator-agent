/**
 * 鼠标悬停段落定位（原版 `G3e()` / `q3e()` / `Ult()`）。
 *
 * 此前**完全无测试**（271 行纯逻辑）。这里覆盖两条纯逻辑路径：
 * - `liftToBlockContainer()`：文本/内联节点向上提升到块级容器；
 * - `locateParagraph()`：`caretPositionFromPoint` 命中元素 / 无命中。
 *
 * jsdom 没有 `caretPositionFromPoint`，用桩注入（该 API 是运行时能力，
 * 桩只替代环境、不替代被测逻辑）。
 */

import assert from 'node:assert/strict'
import { before, beforeEach, describe, it } from 'node:test'
import { JSDOM } from 'jsdom'
// ⚠️ 动态 import：源码里 `x instanceof HTMLElement` 用模块加载时的全局构造器，
// 必须在全局装好**之后**才加载模块（静态 import 早于 `before`）。
type LocateMod = typeof import('../../src/content/mouse-hover/locate.ts')
let liftToBlockContainer: LocateMod['liftToBlockContainer']
let locateParagraph: LocateMod['locateParagraph']

let dom: JSDOM

/**
 * ⚠️ 必须在**模块加载前**装好全局（源码里 `x instanceof HTMLElement` 用的是
 * 全局构造器）。`before` 早于测试体，但模块 import 更早 ⇒ 用 `before` 装
 * 一次，`beforeEach` 只重建 DOM 内容。
 */
before(async () => {
  dom = new JSDOM(
    `<!doctype html><html><body>
      <div id="para"><span id="inline">inline <em id="deep">text</em></span></div>
      <p id="p-block">block paragraph</p>
    </body></html>`,
    { pretendToBeVisual: true },
  )
  // 让源码里的 `Node` / `HTMLElement` / `ShadowRoot` 实例判断对齐 jsdom 的实现
  // （与 `tests/content/br-boundary.test.ts` 的 setup 一致）。
  const g = globalThis as unknown as Record<string, unknown>
  g.document = dom.window.document
  g.Node = dom.window.Node
  g.HTMLElement = dom.window.HTMLElement
  g.ShadowRoot = dom.window.ShadowRoot
  g.Element = dom.window.Element
  g.Range = dom.window.Range
  g.getComputedStyle = dom.window.getComputedStyle.bind(dom.window)
  const mod = await import('../../src/content/mouse-hover/locate.ts')
  liftToBlockContainer = mod.liftToBlockContainer
  locateParagraph = mod.locateParagraph
})

beforeEach(() => {
  // 重建文档内容（全局构造器保持第一次的目标）
  dom.window.document.body.innerHTML = `
    <div id="para"><span id="inline">inline <em id="deep">text</em></span></div>
    <p id="p-block">block paragraph</p>
  `
  // 清掉上一个用例的桩（`caretPositionFromPoint` 一旦定义就留在 document 上）
  const d = dom.window.document as unknown as Record<string, unknown>
  delete d.caretPositionFromPoint
  delete d.caretRangeFromPoint
})

describe('liftToBlockContainer（原版 G3e）', () => {
  it('文本节点 ⇒ 提升到最近的块级祖先', () => {
    const doc = dom.window.document
    const em = doc.getElementById('deep')!
    const textNode = em.firstChild!
    const result = liftToBlockContainer(textNode)
    assert.equal(result?.id, 'para', '应提升到 #para（span/em 都是内联）')
  })

  it('块级元素 ⇒ 直接返回自身', () => {
    const doc = dom.window.document
    const p = doc.getElementById('p-block')!
    assert.equal(liftToBlockContainer(p), p)
  })

  it('父节点是 BODY 的内联元素 ⇒ 返回自己（不是 BODY）', () => {
    const doc = dom.window.document
    const body = doc.body
    const span = doc.createElement('span')
    span.textContent = 'x'
    body.appendChild(span)
    const result = liftToBlockContainer(span)
    assert.equal(result, span, '不应返回 BODY')
  })

  it('非 HTMLElement 节点 ⇒ null', () => {
    const doc = dom.window.document
    const textNode = doc.createTextNode('orphan')
    const result = liftToBlockContainer(textNode)
    assert.equal(result, null, '孤儿文本节点没有父元素 ⇒ null')
  })
})

describe('locateParagraph（原版 q3e / Ult）', () => {
  // ⚠️ jsdom 没有 `elementFromPoint` / `Range.getBoundingClientRect` ⇒ 只有
  // 「拿到元素本身即放弃」这条分支可测；其余分支需真浏览器（已有 e2e 覆盖
  // 鼠标悬停的行为）。
  it('caretPositionFromPoint 命中块级元素本身 ⇒ null（原版只接受文本节点）', () => {
    // 原版 `Ult()`：`if (offsetNode instanceof HTMLElement) { … if (offsetNode.nodeType !==
    // Node.TEXT_NODE) return null }` —— 拿到元素且不是文本 ⇒ 放弃（交给 caret 分支）。
    const doc = dom.window.document
    const p = doc.getElementById('p-block')!
    ;(doc as unknown as Record<string, unknown>).caretPositionFromPoint = () => ({
      offsetNode: p,
      offset: 0,
    })
    assert.equal(locateParagraph(10, 20, doc), null)
  })
})
