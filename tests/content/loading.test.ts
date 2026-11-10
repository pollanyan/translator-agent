/**
 * D-027 loading 指示器（改造期 M-004）的 DOM 契约单测。
 *
 * 证据见 `src/content/loading.ts` 头部：原版 v1.34.4 `content_main.js`
 * 的 `Qm()` / `RL()` / `KNe()` / `NL()` 与常量定义。
 */

import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import { JSDOM } from 'jsdom'
import {
  clearAllLoading,
  clearLoadingByIds,
  createLoadingElement,
  isLoadingElement,
  LOADING_ATTR,
  LOADING_SPINNER_CLASS,
  showLoadingFor,
  TARGET_WRAPPER_CLASS,
} from '../../src/content/loading.ts'

let dom: JSDOM

beforeEach(() => {
  dom = new JSDOM('<!doctype html><body><main id="root"></main></body>')
  ;(globalThis as Record<string, unknown>).document = dom.window.document
  ;(globalThis as Record<string, unknown>).Element = dom.window.Element
})

/** 造 N 个段落容器。 */
function makeParagraphs(count: number): { id: number; container: Element }[] {
  const root = dom.window.document.getElementById('root')!
  root.innerHTML = Array.from(
    { length: count },
    (_, i) => `<p id="p${i}">paragraph ${i}</p>`,
  ).join('')
  return Array.from({ length: count }, (_, i) => ({
    id: i,
    container: dom.window.document.getElementById(`p${i}`)!,
  }))
}

const loadingCount = (): number =>
  dom.window.document.querySelectorAll(`[${LOADING_ATTR}]`).length

describe('createLoadingElement：原版 Qm() 的 DOM 契约', () => {
  it('标签 / 类 / 属性逐项对齐', () => {
    const element = createLoadingElement('7', 'zh-CN')
    assert.equal(element.tagName, 'FONT')
    assert.ok(element.classList.contains('notranslate'))
    assert.ok(element.classList.contains(TARGET_WRAPPER_CLASS))
    assert.equal(element.getAttribute('translate'), 'no')
    assert.equal(element.getAttribute('lang'), 'zh-CN')
    assert.equal(element.getAttribute(LOADING_ATTR), '7')
    assert.equal(element.id, 'imt-loading-7')
  })

  it('内容含 NBSP 与 spinner（原版 RL / KNe）', () => {
    const element = createLoadingElement('1', 'zh-CN')
    assert.ok(element.textContent?.includes('\u00a0'))
    const spinner = element.querySelector(`.${LOADING_SPINNER_CLASS}`)
    assert.ok(spinner, '应有 spinner 子元素')
    assert.ok(spinner!.classList.contains('notranslate'))
    assert.equal(spinner!.tagName, 'FONT')
  })

  it('isLoadingElement 只认带 loading 属性的元素', () => {
    assert.equal(isLoadingElement(createLoadingElement('1', 'zh-CN')), true)
    assert.equal(isLoadingElement(dom.window.document.createElement('font')), false)
    assert.equal(isLoadingElement(null), false)
  })
})

describe('showLoadingFor / clearLoadingByIds / clearAllLoading', () => {
  it('插在段落容器的下一个兄弟，不进容器内部', () => {
    const paragraphs = makeParagraphs(2)
    showLoadingFor(paragraphs, 'zh-CN')
    assert.equal(loadingCount(), 2)
    const container = paragraphs[0]!.container
    assert.equal(container.querySelectorAll(`[${LOADING_ATTR}]`).length, 0)
    assert.equal(container.nextElementSibling?.getAttribute(LOADING_ATTR), '0')
    assert.equal(container.textContent, 'paragraph 0', '不应改变段落内部文本')
  })

  it('幂等：同 id 重复调用不重复插', () => {
    const paragraphs = makeParagraphs(1)
    showLoadingFor(paragraphs, 'zh-CN')
    showLoadingFor(paragraphs, 'zh-CN')
    assert.equal(loadingCount(), 1)
  })

  it('按 id 精确清除，不影响其它批次', () => {
    const paragraphs = makeParagraphs(3)
    showLoadingFor(paragraphs, 'zh-CN')
    clearLoadingByIds(['0', '2'])
    assert.equal(loadingCount(), 1)
    assert.equal(
      dom.window.document.querySelector(`[${LOADING_ATTR}]`)?.getAttribute(LOADING_ATTR),
      '1',
    )
  })

  it('会话结束全清（原版 NL(document)）', () => {
    showLoadingFor(makeParagraphs(4), 'zh-CN')
    assert.equal(loadingCount(), 4)
    clearAllLoading()
    assert.equal(loadingCount(), 0)
  })

  it('没有 parentNode 的段落不抛错', () => {
    const orphan = dom.window.document.createElement('p')
    assert.doesNotThrow(() => showLoadingFor([{ id: 9, container: orphan }], 'zh-CN'))
    assert.equal(loadingCount(), 0)
  })
})
