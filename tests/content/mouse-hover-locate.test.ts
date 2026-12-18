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

  it('非文本分支 + elementFromPoint 命中 BUTTON ⇒ 返回按钮自身', () => {
    const btn = dom.window.document.createElement('button')
    btn.id = 'btn'
    dom.window.document.body.appendChild(btn)
    const range = dom.window.document.createRange()
    range.setStart(btn, 0)
    const d = dom.window.document as unknown as Record<string, unknown>
    d.caretRangeFromPoint = () => range
    stubElementAt(btn)
    const out = locateParagraph(0, 0)
    assert.equal(out?.id, 'btn', 'BUTTON 特例应返回自身（原版）')
  })

  it('命中非 BUTTON 且无 shadow ⇒ null（原版返回 undefined）', () => {
    const div = dom.window.document.createElement('div')
    div.id = 'plain'
    dom.window.document.body.appendChild(div)
    const range = dom.window.document.createRange()
    range.setStart(div, 0)
    const d = dom.window.document as unknown as Record<string, unknown>
    d.caretRangeFromPoint = () => range
    stubElementAt(div)
    const out = locateParagraph(0, 0)
    assert.equal(out, null)
  })

  it('两条 caret API 都不可用 ⇒ null（原版不回退 elementFromPoint）', () => {
    const p = dom.window.document.getElementById('p-block')!
    stubElementAt(p)
    const out = locateParagraph(0, 0)
    assert.equal(out, null, '没有 caret API 时原版 Q1e 返回 undefined')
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

  it('`setStartBefore` 抛错时被吞掉；文本矩形不命中 ⇒ null（原版不再回退）', () => {
    const p = dom.window.document.getElementById('p-block')!
    const text = p.firstChild!
    stubCaret(text)
    const rangeProto = dom.window.Range.prototype as unknown as Record<string, unknown>
    const origStart = rangeProto.setStartBefore
    const origRect = rangeProto.getBoundingClientRect
    rangeProto.setStartBefore = () => {
      throw new Error('text node has no siblings')
    }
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
    try {
      assert.equal(locateParagraph(0, 0), null)
    } finally {
      rangeProto.setStartBefore = origStart
      rangeProto.getBoundingClientRect = origRect
    }
  })

  it('elementFromPoint 返回 null ⇒ locateParagraph 返回 null', () => {
    const div = dom.window.document.createElement('div')
    dom.window.document.body.appendChild(div)
    const range = dom.window.document.createRange()
    range.setStart(div, 0)
    const d = dom.window.document as unknown as Record<string, unknown>
    d.caretRangeFromPoint = () => range
    stubElementAt(null)
    assert.equal(locateParagraph(0, 0), null)
    div.remove()
  })

  it('两条 caret API 都不可用且 elementFromPoint 返回 null ⇒ null', () => {
    stubElementAt(null)
    assert.equal(locateParagraph(0, 0), null)
  })

  it('elementFromPoint 命中 shadow 宿主且影子根无元素 ⇒ 原版 resolved===hit 非 BUTTON ⇒ null', () => {
    const host = dom.window.document.createElement('div')
    host.id = 'empty-shadow-host'
    dom.window.document.body.appendChild(host)
    const shadow = host.attachShadow({ mode: 'open' })
    Object.defineProperty(shadow, 'elementFromPoint', { value: () => null, configurable: true })
    const range = dom.window.document.createRange()
    range.setStart(host, 0)
    const d = dom.window.document as unknown as Record<string, unknown>
    d.caretRangeFromPoint = () => range
    stubElementAt(host)
    const out = locateParagraph(0, 0)
    assert.equal(out, null, '原版仅在 resolved 为子元素时提升，命中自身非 BUTTON 返回 undefined')
    host.remove()
  })
})

describe('排除规则（原版 vft / boe）', () => {
  it('translate="no" / .notranslate / exclude-mark ⇒ 排除', async () => {
    const mod = await import('../../src/content/mouse-hover/locate.ts')
    const doc = dom.window.document
    const p1 = doc.createElement('p')
    p1.setAttribute('translate', 'no')
    const p2 = doc.createElement('p')
    p2.className = 'notranslate'
    const p3 = doc.createElement('p')
    p3.setAttribute('data-immersive-translate-exclude-mark', '1')
    assert.equal(mod.isExcludedForLocate(p1), true)
    assert.equal(mod.isExcludedForLocate(p2), true)
    assert.equal(mod.isExcludedForLocate(p3), true)
    assert.equal(mod.isExcludedForLocate(doc.getElementById('p-block')), false)
  })

  it('excludeTags 在定位阶段忽略 stayOriginalTags（原版 vft(...,true)）', async () => {
    const mod = await import('../../src/content/mouse-hover/locate.ts')
    const code = dom.window.document.createElement('code')
    assert.equal(
      mod.isExcludedForLocate(code, { excludeTags: ['code', 'pre'], stayOriginalTags: [] }),
      true,
    )
    assert.equal(
      mod.isExcludedForLocate(code, { excludeTags: ['code'], stayOriginalTags: ['code'] }),
      true,
    )
  })

  it('原文内嵌元素（带 EFFECT_ATTR）在定位排除里不拦截，由 boe 兜底', async () => {
    const mod = await import('../../src/content/mouse-hover/locate.ts')
    const wrapper = dom.window.document.createElement('font')
    wrapper.setAttribute('data-immersive-translate-translation-element-mark', '1')
    assert.equal(mod.isExcludedForLocate(wrapper), false)
  })

  it('isHoverExcludedNode：仅译文元素自身排除（原版 boe 不查祖先）', async () => {
    const mod = await import('../../src/content/mouse-hover/locate.ts')
    const doc = dom.window.document
    const wrapper = doc.createElement('font')
    wrapper.setAttribute('data-immersive-translate-translation-element-mark', '1')
    const child = doc.createElement('span')
    wrapper.appendChild(child)
    assert.equal(mod.isHoverExcludedNode(wrapper), true)
    assert.equal(mod.isHoverExcludedNode(child), false)
    assert.equal(mod.isHoverExcludedNode(doc.getElementById('p-block')), false)
  })
})
