/**
 * 元素级「又扁又窄」过滤的单测（原版 `hce()`，content_main.js @2233109）。
 *
 * ```js
 * function pce(e,t){ return e>0&&e<4 || t>0&&t<4 }
 * function fce(e){ let t=e.trim(); return t.length>0 && /^\p{P}+$/u.test(t) }
 * function hce(e,t,n,r){ return !r && pce(e,t) && n.trim().length<2 && !fce(n) }
 * ```
 * 复刻期曾漏掉 `r`（pre 语境）与 `fce(n)`（纯标点）两个例外。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { JSDOM } from 'jsdom'
import { rejectsThinElement, isThinElement } from '../../src/content/scanner.ts'

function setup(html: string, rect = { width: 2, height: 1 }, whiteSpace = 'normal') {
  const dom = new JSDOM(`<!doctype html><body>${html}</body>`, {
    pretendToBeVisual: true,
  })
  globalThis.document = dom.window.document
  globalThis.Node = dom.window.Node
  globalThis.Element = dom.window.Element
  globalThis.HTMLElement = dom.window.HTMLElement
  const element = dom.window.document.body.firstElementChild as Element
  Object.defineProperty(element, 'getBoundingClientRect', {
    value: () => ({ ...rect, x: 0, y: 0, top: 0, left: 0, right: rect.width, bottom: rect.height }),
    configurable: true,
  })
  if (whiteSpace !== 'normal') {
    const original = dom.window.getComputedStyle.bind(dom.window)
    dom.window.getComputedStyle = ((el: Element, pseudo?: string) => {
      const style = original(el, pseudo)
      return new Proxy(style, {
        get: (target, key) => (key === 'whiteSpace' ? whiteSpace : Reflect.get(target, key)),
      })
    }) as typeof dom.window.getComputedStyle
  }
  return element
}

describe('isThinElement（原版 pce）', () => {
  it('宽或高在 (0,4) 区间 → 又扁又窄', () => {
    assert.equal(isThinElement(setup('<span>a</span>', { width: 2, height: 1 })), true)
    assert.equal(isThinElement(setup('<span>a</span>', { width: 100, height: 2 })), true)
  })
  it('尺寸为 0 或 ≥4 → 不是', () => {
    assert.equal(isThinElement(setup('<span>a</span>', { width: 0, height: 0 })), false)
    assert.equal(isThinElement(setup('<span>a</span>', { width: 80, height: 40 })), false)
  })
})

describe('rejectsThinElement（原版 hce）', () => {
  it('又扁又窄 + 单个非标点字符 → 拒绝', () => {
    assert.equal(rejectsThinElement(setup('<span>a</span>')), true)
  })

  it('纯标点例外：又扁又窄的「。」不拒绝', () => {
    assert.equal(rejectsThinElement(setup('<span>。</span>')), false)
    assert.equal(rejectsThinElement(setup('<span>,</span>')), false)
  })

  it('pre 语境例外：不拒绝', () => {
    assert.equal(rejectsThinElement(setup('<span>a</span>', { width: 2, height: 1 }, 'pre')), false)
  })

  it('文本长度 ≥2 → 不拒绝（不管是否又扁又窄）', () => {
    assert.equal(rejectsThinElement(setup('<span>ab</span>')), false)
  })

  it('不扁不窄 → 不拒绝', () => {
    assert.equal(rejectsThinElement(setup('<span>a</span>', { width: 80, height: 40 })), false)
  })

  it('空文本：fce 要求 length>0，仍拒绝（与原版一致）', () => {
    assert.equal(rejectsThinElement(setup('<span></span>')), true)
  })
})
