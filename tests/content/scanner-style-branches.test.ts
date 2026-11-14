/**
 * `src/content/scanner.ts` · **隐藏 / 扁窄 / 首字下沉**判定的边界补测。
 *
 * 已有 `scanner.test.ts` 与 `scanner-branches.test.ts` 覆盖了扫描主干与正文发现；
 * 这里补依赖**计算样式**与**几何尺寸**的分支：
 *   - `isHiddenElement`：`display:none` / `opacity:0` / 无 view / 样式抛错；
 *   - `rejectsThinElement`：纯标点例外、`pre` 语境例外；
 *   - `isDropCapLetter`：阈值、单节点、单字符、字号判定；
 *   - `createBlockJudge`：计算样式不可得时退回标签白名单。
 */

import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import { JSDOM } from 'jsdom'

import {
  createBlockJudge,
  isDropCapLetter,
  isHiddenElement,
  rejectsThinElement,
  type BlockJudgeSelectors,
} from '../../src/content/scanner.ts'

const savedGlobals: Record<string, unknown> = {}
for (const key of ['document', 'Node', 'Element', 'HTMLElement']) {
  savedGlobals[key] = (globalThis as Record<string, unknown>)[key]
}

afterEach(() => {
  for (const [key, value] of Object.entries(savedGlobals)) {
    if (value === undefined) delete (globalThis as Record<string, unknown>)[key]
    else (globalThis as Record<string, unknown>)[key] = value
  }
})

function dom(html: string): Document {
  const instance = new JSDOM(`<!doctype html><html><body>${html}</body></html>`)
  const g = globalThis as Record<string, unknown>
  g.document = instance.window.document
  g.Node = instance.window.Node
  g.Element = instance.window.Element
  g.HTMLElement = instance.window.HTMLElement
  return instance.window.document
}

/** 给元素打上计算样式（jsdom 不支持内联 display 之外的复杂样式，用 stub 覆盖）。 */
function stubStyle(element: Element, style: Record<string, string>): void {
  const view = element.ownerDocument?.defaultView
  if (!view) return
  const original = view.getComputedStyle.bind(view)
  ;(view as unknown as { getComputedStyle: unknown }).getComputedStyle = (el: Element) => {
    if (el === element) {
      return { ...original(el), ...style } as CSSStyleDeclaration
    }
    return original(el)
  }
}

/** 打上几何尺寸（jsdom 的 getBoundingClientRect 恒为 0×0）。 */
function stubRect(element: Element, width: number, height: number): void {
  element.getBoundingClientRect = () =>
    ({ width, height, top: 0, left: 0, right: width, bottom: height }) as DOMRect
}

const BASE_SELECTORS: BlockJudgeSelectors = {
  extraInlineSelectors: [],
  extraBlockSelectors: [],
  blockSelectors: ['div', 'p', 'section'],
  atomicBlockSelectors: [],
}

describe('isHiddenElement', () => {
  it('display:none → 隐藏', () => {
    const doc = dom('<div>x</div>')
    const el = doc.querySelector('div') as Element
    stubStyle(el, { display: 'none' })
    assert.equal(isHiddenElement(el), true)
  })

  it('opacity:0 → 隐藏', () => {
    const doc = dom('<div>x</div>')
    const el = doc.querySelector('div') as Element
    stubStyle(el, { display: 'block', opacity: '0' })
    assert.equal(isHiddenElement(el), true)
  })

  it('普通可见元素 → 不隐藏', () => {
    const doc = dom('<div>x</div>')
    const el = doc.querySelector('div') as Element
    stubStyle(el, { display: 'block', opacity: '1' })
    assert.equal(isHiddenElement(el), false)
  })

  it('没有 defaultView（游离文档）→ 不隐藏', () => {
    const doc = dom('<div>x</div>')
    const el = doc.querySelector('div') as Element
    // 去掉 ownerDocument.defaultView，模拟「无 view」分支
    Object.defineProperty(el, 'ownerDocument', {
      value: { defaultView: null },
      configurable: true,
    })
    assert.equal(isHiddenElement(el), false)
  })

  it('计算样式抛错 → 不隐藏（catch 分支）', () => {
    const doc = dom('<div>x</div>')
    const el = doc.querySelector('div') as Element
    const view = el.ownerDocument?.defaultView
    assert.ok(view)
    ;(view as unknown as { getComputedStyle: unknown }).getComputedStyle = () => {
      throw new Error('style error')
    }
    assert.equal(isHiddenElement(el), false)
  })
})

describe('rejectsThinElement 的两个例外', () => {
  it('又扁又窄 + 少于 2 字 + 非纯标点 → 拒绝', () => {
    const doc = dom('<div>a</div>')
    const el = doc.querySelector('div') as Element
    stubRect(el, 1, 1)
    assert.equal(rejectsThinElement(el), true)
  })

  it('纯标点 → 不拒绝（原版 fce 例外）', () => {
    const doc = dom('<div>。</div>')
    const el = doc.querySelector('div') as Element
    stubRect(el, 1, 1)
    assert.equal(rejectsThinElement(el), false)
  })

  it('pre 语境 → 不拒绝（原版 p.isPreWhitespace 例外）', () => {
    const doc = dom('<div>a</div>')
    const el = doc.querySelector('div') as Element
    stubRect(el, 1, 1)
    stubStyle(el, { whiteSpace: 'pre' })
    assert.equal(rejectsThinElement(el), false)
  })

  it('break-spaces 也算 pre 语境', () => {
    const doc = dom('<div>a</div>')
    const el = doc.querySelector('div') as Element
    stubRect(el, 1, 1)
    stubStyle(el, { whiteSpace: 'break-spaces' })
    assert.equal(rejectsThinElement(el), false)
  })

  it('文本 ≥2 字 → 不拒绝', () => {
    const doc = dom('<div>ab</div>')
    const el = doc.querySelector('div') as Element
    stubRect(el, 1, 1)
    assert.equal(rejectsThinElement(el), false)
  })

  it('尺寸不小 → 不拒绝', () => {
    const doc = dom('<div>a</div>')
    const el = doc.querySelector('div') as Element
    stubRect(el, 100, 100)
    assert.equal(rejectsThinElement(el), false)
  })
})

describe('isDropCapLetter', () => {
  it('阈值 ≤ 0 → false', () => {
    const doc = dom('<p>A</p>')
    const el = doc.querySelector('p') as Element
    assert.equal(isDropCapLetter(el, 0), false)
    assert.equal(isDropCapLetter(el, -1), false)
  })

  it('子节点不是单个 → false', () => {
    const doc = dom('<p>A<b>x</b></p>')
    const el = doc.querySelector('p') as Element
    assert.equal(isDropCapLetter(el, 20), false)
  })

  it('单个子节点但不是文本节点 → false', () => {
    const doc = dom('<p><b>A</b></p>')
    const el = doc.querySelector('p') as Element
    assert.equal(isDropCapLetter(el, 20), false)
  })

  it('文本长度 ≠ 1 → false', () => {
    const doc = dom('<p>AB</p>')
    const el = doc.querySelector('p') as Element
    assert.equal(isDropCapLetter(el, 20), false)
  })

  it('单字符 + 字号 ≥ 阈值 → true', () => {
    const doc = dom('<p>A</p>')
    const el = doc.querySelector('p') as Element
    stubStyle(el, { fontSize: '48px' })
    assert.equal(isDropCapLetter(el, 20), true)
  })

  it('单字符 + 字号 < 阈值 → false', () => {
    const doc = dom('<p>A</p>')
    const el = doc.querySelector('p') as Element
    stubStyle(el, { fontSize: '12px' })
    assert.equal(isDropCapLetter(el, 20), false)
  })

  it('没有 defaultView → false', () => {
    const doc = dom('<p>A</p>')
    const el = doc.querySelector('p') as Element
    Object.defineProperty(el, 'ownerDocument', {
      value: { defaultView: null },
      configurable: true,
    })
    assert.equal(isDropCapLetter(el, 20), false)
  })
})

describe('createBlockJudge 的兜底分支', () => {
  it('拿不到计算样式 → 退回标签白名单', () => {
    const doc = dom('<div>x</div><span>y</span>')
    const view = doc.defaultView
    assert.ok(view)
    ;(view as unknown as { getComputedStyle: unknown }).getComputedStyle = () => {
      throw new Error('style error')
    }
    const judge = createBlockJudge(BASE_SELECTORS)
    const div = doc.querySelector('div') as Element
    const span = doc.querySelector('span') as Element
    assert.equal(judge(div), true, 'div 在标签白名单里 ⇒ 块级')
    assert.equal(judge(span), false, 'span 不在白名单 ⇒ 行内')
  })

  it('计算样式可用时以样式为准（display:inline 的 div 是行内）', () => {
    const doc = dom('<div>x</div>')
    const div = doc.querySelector('div') as Element
    stubStyle(div, { display: 'inline' })
    const judge = createBlockJudge(BASE_SELECTORS)
    assert.equal(judge(div), false)
  })

  it('display:none → 非块级', () => {
    const doc = dom('<div>x</div>')
    const div = doc.querySelector('div') as Element
    stubStyle(div, { display: 'none' })
    const judge = createBlockJudge(BASE_SELECTORS)
    assert.equal(judge(div), false)
  })

  it('atomicBlockSelectors 命中 → 非块级', () => {
    const doc = dom('<div>x</div>')
    const div = doc.querySelector('div') as Element
    stubStyle(div, { display: 'block' })
    const judge = createBlockJudge({ ...BASE_SELECTORS, atomicBlockSelectors: ['div'] })
    assert.equal(judge(div), false)
  })

  it('extraInlineSelectors 命中 → 行内', () => {
    const doc = dom('<div class="inline-x">x</div>')
    const div = doc.querySelector('div') as Element
    stubStyle(div, { display: 'block' })
    const judge = createBlockJudge({ ...BASE_SELECTORS, extraInlineSelectors: ['.inline-x'] })
    assert.equal(judge(div), false)
  })

  it('extraBlockSelectors 命中 → 块级', () => {
    const doc = dom('<span class="block-x">x</span>')
    const span = doc.querySelector('span') as Element
    stubStyle(span, { display: 'inline' })
    const judge = createBlockJudge({ ...BASE_SELECTORS, extraBlockSelectors: ['.block-x'] })
    assert.equal(judge(span), true)
  })

  it('父级是 inline-flex → 自己不是块级', () => {
    const doc = dom('<div class="flex"><span>x</span></div>')
    const flex = doc.querySelector('.flex') as Element
    const span = doc.querySelector('span') as Element
    stubStyle(flex, { display: 'inline-flex' })
    stubStyle(span, { display: 'block' })
    const judge = createBlockJudge(BASE_SELECTORS)
    assert.equal(judge(span), false)
  })
})
