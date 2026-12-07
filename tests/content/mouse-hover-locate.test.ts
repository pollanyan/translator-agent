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

describe('locateParagraph：shadow / BUTTON / fallback 分支', () => {
  /** 给 document 装一个返回固定 offsetNode 的 caret 桩。 */
  const stubCaret = (offsetNode: Node, offset = 0) => {
    const d = dom.window.document as unknown as Record<string, unknown>
    d.caretPositionFromPoint = () => ({ offsetNode, offset })
  }

  /** 给 document 装 elementFromPoint 桩。 */
  const stubElementAt = (el: Element | null) => {
    const d = dom.window.document as unknown as Record<string, unknown>
    d.elementFromPoint = () => el
  }

  it('文本节点在矩形内 ⇒ 提升到块级容器', () => {
    const p = dom.window.document.getElementById('p-block')!
    const text = p.firstChild!
    stubCaret(text)
    // 让 range 的矩形「命中」鼠标点：把光标矩形设为包含 (0,0)
    const rangeProto = dom.window.Range.prototype as unknown as Record<string, unknown>
    const origRect = rangeProto.getBoundingClientRect
    rangeProto.getBoundingClientRect = () => ({
      left: -10,
      right: 10,
      top: -10,
      bottom: 10,
      width: 20,
      height: 20,
      x: -10,
      y: -10,
    })
    try {
      const out = locateParagraph(0, 0)
      assert.equal(out?.id, 'p-block', '文本节点矩形命中 ⇒ 落在块级容器')
    } finally {
      rangeProto.getBoundingClientRect = origRect
    }
  })

  it('偏移节点在 shadow root 里 ⇒ 返回其宿主', () => {
    const host = dom.window.document.createElement('div')
    host.id = 'shadow-host'
    dom.window.document.body.appendChild(host)
    const shadow = host.attachShadow({ mode: 'open' })
    const inner = dom.window.document.createElement('p')
    inner.textContent = 'shadow text'
    shadow.appendChild(inner)
    // ⚠️ 该分支要求 `offsetNode` 是 **HTMLElement** 且其父是 ShadowRoot
    // （原版 `Lne()`：`if (a?.parentNode?.shadowRoot) return a.parentNode`）
    // ⇒ 传元素本身，不是它的文本节点。
    stubCaret(inner)
    const out = locateParagraph(0, 0)
    assert.equal(out?.id, 'shadow-host', '影子树内命中 ⇒ 返回宿主')
  })

  it('偏移节点的子节点带 shadowRoot ⇒ 递归解析', () => {
    const wrapper = dom.window.document.createElement('div')
    wrapper.id = 'wrapper'
    const host = dom.window.document.createElement('div')
    host.id = 'deep-host'
    wrapper.appendChild(host)
    dom.window.document.body.appendChild(wrapper)
    const shadow = host.attachShadow({ mode: 'open' })
    const inner = dom.window.document.createElement('p')
    inner.id = 'inner-p'
    inner.textContent = 'x'
    shadow.appendChild(inner)
    // shadow.elementFromPoint 命中 inner-p
    Object.defineProperty(shadow, 'elementFromPoint', { value: () => inner, configurable: true })
    stubCaret(wrapper)
    const out = locateParagraph(0, 0)
    assert.equal(out?.id, 'inner-p', '应递归进影子根并提升到 p')
  })

  it('命中 BUTTON ⇒ 返回按钮自身', () => {
    const btn = dom.window.document.createElement('button')
    btn.id = 'btn'
    dom.window.document.body.appendChild(btn)
    const text = dom.window.document.createTextNode('btn')
    btn.appendChild(text)
    stubCaret(text)
    stubElementAt(btn)
    const rangeProto = dom.window.Range.prototype as unknown as Record<string, unknown>
    const origRect = rangeProto.getBoundingClientRect
    // 让光标矩形**不命中** ⇒ 走 elementFromPoint 分支
    rangeProto.getBoundingClientRect = () => ({
      left: 1000,
      right: 1001,
      top: 1000,
      bottom: 1001,
      width: 1,
      height: 1,
      x: 1000,
      y: 1000,
    })
    try {
      const out = locateParagraph(0, 0)
      assert.equal(out?.id, 'btn', 'BUTTON 特例应返回自身（原版）')
    } finally {
      rangeProto.getBoundingClientRect = origRect
    }
  })

  it('命中非 BUTTON 且无 shadow ⇒ null（原版返回 undefined）', () => {
    const div = dom.window.document.createElement('div')
    div.id = 'plain'
    dom.window.document.body.appendChild(div)
    stubCaret(div)
    stubElementAt(div)
    const out = locateParagraph(0, 0)
    assert.equal(out, null)
  })

  it('两条 caret API 都不可用 ⇒ 退化到 elementFromPoint', () => {
    const p = dom.window.document.getElementById('p-block')!
    stubElementAt(p)
    const out = locateParagraph(0, 0)
    assert.equal(out?.id, 'p-block', 'fallback 路径应返回元素')
  })
})

describe('locateParagraph：剩余边界', () => {
  const stubCaret = (offsetNode: Node, offset = 0) => {
    const d = dom.window.document as unknown as Record<string, unknown>
    d.caretPositionFromPoint = () => ({ offsetNode, offset })
  }
  const stubElementAt = (el: Element | null) => {
    const d = dom.window.document as unknown as Record<string, unknown>
    d.elementFromPoint = () => el
  }

  it('`setStartBefore` 抛错时被吞掉并继续（range 保持光标位置）', () => {
    const p = dom.window.document.getElementById('p-block')!
    const text = p.firstChild!
    stubCaret(text)
    const rangeProto = dom.window.Range.prototype as unknown as Record<string, unknown>
    const origStart = rangeProto.setStartBefore
    const origRect = rangeProto.getBoundingClientRect
    rangeProto.setStartBefore = () => {
      throw new Error('text node has no siblings')
    }
    // 矩形不命中 ⇒ 走 elementFromPoint 分支
    rangeProto.getBoundingClientRect = () => ({
      left: 999,
      right: 1000,
      top: 999,
      bottom: 1000,
      width: 1,
      height: 1,
      x: 999,
      y: 999,
    })
    const target = dom.window.document.createElement('button')
    target.id = 'btn-after-throw'
    dom.window.document.body.appendChild(target)
    stubElementAt(target)
    try {
      const out = locateParagraph(0, 0)
      assert.equal(out?.id, 'btn-after-throw', '抛错后应继续走 elementFromPoint')
    } finally {
      rangeProto.setStartBefore = origStart
      rangeProto.getBoundingClientRect = origRect
      target.remove()
    }
  })

  it('`elementFromPoint` 返回 null ⇒ locateParagraph 返回 null', () => {
    const div = dom.window.document.createElement('div')
    dom.window.document.body.appendChild(div)
    stubCaret(div)
    stubElementAt(null)
    assert.equal(locateParagraph(0, 0), null)
    div.remove()
  })

  it('两条 caret API 都不可用且 elementFromPoint 返回 null ⇒ null', () => {
    stubElementAt(null)
    assert.equal(locateParagraph(0, 0), null)
  })

  it('fallback 路径命中带 shadowRoot 的宿主但影子根里没有元素 ⇒ 返回宿主', () => {
    const host = dom.window.document.createElement('div')
    host.id = 'empty-shadow-host'
    dom.window.document.body.appendChild(host)
    const shadow = host.attachShadow({ mode: 'open' })
    Object.defineProperty(shadow, 'elementFromPoint', { value: () => null, configurable: true })
    stubElementAt(host)
    const out = locateParagraph(0, 0)
    assert.equal(out?.id, 'empty-shadow-host', '影子根空时返回宿主自身')
    host.remove()
  })
})
