/**
 * F-072：译文 / loading 的**插入锚点**与**重复 wrapper 检测**单测。
 *
 * 证据：原版 v1.34.4 `content_main-entry-auto/entry.js`
 * - `u1()` @22873-22881（锚点）
 * - `zp()` @22901-22964（插入 + `o=true` 重复检测）
 * - `du()` @22842-22855（找「有意义的」相邻节点）
 * - `H9()` @22829-22834（是不是译文 wrapper）
 *
 * ⚠️ 旧实现把译文 wrapper 直接插到容器开头 / 末尾，与原版「紧邻 rootNodes」
 * 不一致 ⇒ 落点与原版不同；且完全没有 `o=true` 的重复检测。
 *
 * ⚠️ 原版 `du(e, t)` **起点含 e 自身**：文本节点只要 `trim()` 非空就直接命中
 * ⇒ 重复检测实际只在「锚点是纯空白文本节点」时才会走到相邻节点。
 * 本文件的用例按这个真实语义写，不臆造「更强」的检测。
 */

import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import { JSDOM } from 'jsdom'
import { insertAtAnchor, resolveInsertAnchor } from '../../src/content/dom-insert.ts'
import { TARGET_WRAPPER } from '../../src/shared/constants.ts'

let dom: JSDOM

beforeEach(() => {
  dom = new JSDOM('<!doctype html><body><main id="root"></main></body>')
  ;(globalThis as Record<string, unknown>).document = dom.window.document
  ;(globalThis as Record<string, unknown>).Element = dom.window.Element
})

/** 造一个 `<p>` 容器，里面有两个子节点（文本 + 元素）。 */
function makeContainer(): { container: Element; text: Node; span: Element } {
  const container = dom.window.document.createElement('p')
  container.appendChild(dom.window.document.createTextNode('hello'))
  const span = dom.window.document.createElement('span')
  span.textContent = 'world'
  container.appendChild(span)
  return { container, text: container.firstChild!, span }
}

/** 造一个带译文 wrapper 类的元素。 */
function makeWrapper(text = '译文'): Element {
  const wrapper = dom.window.document.createElement('font')
  wrapper.classList.add(TARGET_WRAPPER)
  wrapper.textContent = text
  return wrapper
}

describe('resolveInsertAnchor：原版 u1() 的锚点', () => {
  it('before ⇒ 锚点是第一个 rootNode 本身', () => {
    const { container, text, span } = makeContainer()
    const anchor = resolveInsertAnchor(container, [text, span], 'before')
    assert.equal(anchor.kind, 'before')
    assert.equal(anchor.kind === 'before' ? anchor.node : null, text)
  })

  it('after 且最后一个 rootNode 就是容器末子 ⇒ 追加到容器末尾（原版 zp 的 else 分支）', () => {
    // 原版 `u1()`：after ⇒ `t[last].nextSibling` = null；
    // `zp()` 收到 sibling=null 且 position≠before ⇒ 走 else（append）分支。
    const { container, text, span } = makeContainer()
    const anchor = resolveInsertAnchor(container, [text, span], 'after')
    assert.equal(anchor.kind, 'append')
  })

  it('after 且最后一个 rootNode 不是末子 ⇒ 锚点是它的 nextSibling', () => {
    const { container, text, span } = makeContainer()
    const tail = dom.window.document.createElement('i')
    container.appendChild(tail)
    const anchor = resolveInsertAnchor(container, [text, span], 'after')
    assert.equal(anchor.kind, 'before')
    assert.equal(anchor.kind === 'before' ? anchor.node : null, tail)
  })

  it('before 且没有 rootNodes ⇒ 锚点是容器第一个子节点（原版 zp 的 before 分支）', () => {
    const { container } = makeContainer()
    const anchor = resolveInsertAnchor(container, [], 'before')
    assert.equal(anchor.kind, 'before')
    assert.equal(anchor.kind === 'before' ? anchor.node : null, container.firstChild)
  })

  it('after 且没有 rootNodes ⇒ 追加到容器末尾', () => {
    const { container } = makeContainer()
    const anchor = resolveInsertAnchor(container, [], 'after')
    assert.equal(anchor.kind, 'append')
  })
})

describe('insertAtAnchor：原版 zp() 的插入', () => {
  it('before ⇒ 插到锚点之前', () => {
    const { container, text, span } = makeContainer()
    const anchor = resolveInsertAnchor(container, [text, span], 'before')
    const inserted = dom.window.document.createElement('font')
    assert.equal(insertAtAnchor(container, anchor, inserted), true)
    assert.equal(container.firstChild, inserted)
  })

  it('after ⇒ 追加到容器末尾', () => {
    const { container, text, span } = makeContainer()
    const anchor = resolveInsertAnchor(container, [text, span], 'after')
    const inserted = dom.window.document.createElement('font')
    assert.equal(insertAtAnchor(container, anchor, inserted), true)
    assert.equal(container.lastChild, inserted)
  })

  it('追加多个节点时保持顺序', () => {
    const { container, text, span } = makeContainer()
    const anchor = resolveInsertAnchor(container, [text, span], 'after')
    const a = dom.window.document.createElement('font')
    const b = dom.window.document.createElement('font')
    assert.equal(insertAtAnchor(container, anchor, [a, b]), true)
    assert.equal(container.lastChild, b)
    assert.equal(container.lastChild?.previousSibling, a)
  })

  it('没有节点可插时返回 false', () => {
    const { container, text } = makeContainer()
    const anchor = resolveInsertAnchor(container, [text], 'after')
    assert.equal(insertAtAnchor(container, anchor, []), false)
  })

  it('锚点有父节点时插到锚点之前（原版 sibling.parentNode.insertBefore）', () => {
    const { container, text, span } = makeContainer()
    const tail = dom.window.document.createElement('i')
    container.appendChild(tail)
    const anchor = resolveInsertAnchor(container, [text, span], 'after')
    const inserted = dom.window.document.createElement('font')
    assert.equal(insertAtAnchor(container, anchor, inserted), true)
    assert.equal(tail.previousSibling, inserted)
  })
})

describe('insertAtAnchor：原版 zp() 的 o=true 重复 wrapper 检测', () => {
  /**
   * 原版 `du(e, t)` 的真实语义：起点含 `e` 自身，文本节点只要 `trim()` 非空
   * 就直接命中 ⇒ 重复检测只有在「锚点是**纯空白**文本节点」时才会
   * 沿兄弟链走到相邻节点。
   */
  it('锚点是纯空白文本节点且其前一个兄弟是译文 wrapper ⇒ 跳过插入', () => {
    const container = dom.window.document.createElement('p')
    container.appendChild(makeWrapper())
    const blank = dom.window.document.createTextNode('  \n ')
    container.appendChild(blank)
    const anchor = resolveInsertAnchor(container, [blank], 'before')
    const inserted = dom.window.document.createElement('font')
    assert.equal(insertAtAnchor(container, anchor, inserted, { checkDuplicate: true }), false)
    assert.equal(container.querySelectorAll(`.${TARGET_WRAPPER}`).length, 1)
  })

  it('append 分支：容器末尾是纯空白文本、其前是译文 wrapper ⇒ 跳过插入', () => {
    const container = dom.window.document.createElement('p')
    container.appendChild(makeWrapper())
    container.appendChild(dom.window.document.createTextNode('  '))
    // after + 无 rootNodes ⇒ sibling=null ⇒ 原版 zp 的 else（append）分支，
    // 探针 = `du(n.lastChild, -1)`。
    const anchor = resolveInsertAnchor(container, [], 'after')
    const inserted = dom.window.document.createElement('font')
    assert.equal(insertAtAnchor(container, anchor, inserted, { checkDuplicate: true }), false)
    assert.equal(container.querySelectorAll(`.${TARGET_WRAPPER}`).length, 1)
  })

  it('纯空白文本节点不算「有意义的」相邻节点（会继续沿链走）', () => {
    const container = dom.window.document.createElement('p')
    const blank = dom.window.document.createTextNode('  \n ')
    container.appendChild(blank)
    const text = dom.window.document.createTextNode('正文')
    container.appendChild(text)
    // 探针起点 = `text`（有内容）⇒ 直接命中 text ⇒ 不是 wrapper ⇒ 不跳过。
    const anchor = resolveInsertAnchor(container, [text], 'before')
    const inserted = dom.window.document.createElement('font')
    assert.equal(insertAtAnchor(container, anchor, inserted, { checkDuplicate: true }), true)
  })

  it('不开 checkDuplicate 时照常插入（原版 o 缺省）', () => {
    const container = dom.window.document.createElement('p')
    container.appendChild(makeWrapper())
    const blank = dom.window.document.createTextNode('  ')
    container.appendChild(blank)
    const anchor = resolveInsertAnchor(container, [blank], 'before')
    const inserted = dom.window.document.createElement('font')
    assert.equal(insertAtAnchor(container, anchor, inserted), true)
    assert.equal(container.children.length, 2)
  })
})
