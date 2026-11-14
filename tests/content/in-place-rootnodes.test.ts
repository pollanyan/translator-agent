/**
 * `src/content/in-place.ts` 的 rootNodes 摘除/还原补测。
 *
 * 对应原版 `wce()` @16927（收集连续兄弟节点）、`os()` @22883（removeChild）、
 * `nO()` @21940（插回）。这是仅译文模式 in-place 配对失败后的
 * classic replacement 的核心，Edge P4-C4 的空壳标题多译由此修复。
 */

import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import { JSDOM } from 'jsdom'

import {
  collectRootNodes,
  removeRootNodes,
  restoreRootNodes,
  unwrapTranslationHeadings,
} from '../../src/content/in-place.ts'
import type { ParagraphPart } from '../../src/content/scanner.ts'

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
  const instance = new JSDOM(`<!doctype html><body>${html}</body>`)
  const g = globalThis as Record<string, unknown>
  g.document = instance.window.document
  g.Node = instance.window.Node
  g.Element = instance.window.Element
  g.HTMLElement = instance.window.HTMLElement
  return instance.window.document
}

const textParts = (container: Element): ParagraphPart[] =>
  Array.from(container.childNodes)
    .filter((node) => node.nodeType === 3)
    .map((node) => ({ type: 'text' as const, node: node as Text }))

describe('collectRootNodes 的回溯与去重', () => {
  it('文本节点直接挂在 container 下 → 返回这些文本节点，按文档顺序', () => {
    const doc = dom('<div id="c">alpha<br>beta</div>')
    const container = doc.querySelector('#c') as Element
    const parts = textParts(container)
    assert.deepEqual(
      collectRootNodes(parts, container).map((n) => n.nodeValue),
      ['alpha', 'beta'],
    )
  })

  it('文本节点在子元素内 → 回溯到 container 的直接子节点（元素）', () => {
    const doc = dom('<div id="c"><h2>Etymology</h2><span><b>edit</b></span></div>')
    const container = doc.querySelector('#c') as Element
    const parts: ParagraphPart[] = [
      { type: 'text', node: doc.querySelector('h2')!.firstChild as Text },
      { type: 'text', node: doc.querySelector('b')!.firstChild as Text },
    ]
    assert.deepEqual(
      collectRootNodes(parts, container).map((n) => (n as Element).tagName),
      ['H2', 'SPAN'],
    )
  })

  it('「保留原文」element 部件也回溯，且同一 rootNode 的多个 part 去重', () => {
    const doc = dom('<p id="c"><sup>[1]</sup>tail</p>')
    const container = doc.querySelector('#c') as Element
    const sup = doc.querySelector('sup') as Element
    const parts: ParagraphPart[] = [
      { type: 'element', element: sup },
      { type: 'text', node: sup.firstChild as Text },
      { type: 'text', node: container.lastChild as Text },
    ]
    const nodes = collectRootNodes(parts, container)
    assert.equal(nodes.length, 2)
    assert.equal((nodes[0] as Element).tagName, 'SUP')
    assert.equal(nodes[1].nodeValue, 'tail')
  })

  it('不属于 container 后代的 part 被忽略', () => {
    const doc = dom('<div id="c">inside</div><div id="other">outside</div>')
    const container = doc.querySelector('#c') as Element
    const outside = doc.querySelector('#other') as Element
    const parts: ParagraphPart[] = [
      { type: 'text', node: container.firstChild as Text },
      { type: 'text', node: outside.firstChild as Text },
    ]
    assert.deepEqual(
      collectRootNodes(parts, container).map((n) => n.nodeValue),
      ['inside'],
    )
  })

  it('part 就是 container 自身时不会把 container 摘掉', () => {
    const doc = dom('<div id="c">text</div>')
    const container = doc.querySelector('#c') as Element
    const parts: ParagraphPart[] = [{ type: 'element', element: container }]
    assert.deepEqual(collectRootNodes(parts, container), [])
  })

  it('空 parts → 空数组', () => {
    const doc = dom('<div id="c">x</div>')
    assert.deepEqual(collectRootNodes([], doc.querySelector('#c') as Element), [])
  })
})

describe('removeRootNodes / restoreRootNodes 的对称性与顺序', () => {
  it('真正从 DOM 摘除连续兄弟，倒序插回后顺序完全还原', () => {
    const doc = dom('<div id="c"><h2>A</h2><span>B</span><p>C</p><footer>D</footer></div>')
    const container = doc.querySelector('#c') as Element
    const before = container.innerHTML
    const roots = Array.from(container.childNodes).slice(0, 3)
    const removed = removeRootNodes(roots)

    assert.equal(removed.length, 3)
    assert.equal(container.children.length, 1)
    assert.equal(container.querySelector('h2'), null)
    assert.equal(removed[0].parent, container)
    assert.equal(removed[0].nextSibling, roots[1])

    restoreRootNodes(removed)
    assert.equal(container.innerHTML, before)
  })

  it('摘除后再插入译文 wrapper，还原只插回原文、不碰 wrapper', () => {
    const doc = dom('<div id="c"><h2>Title</h2></div>')
    const container = doc.querySelector('#c') as Element
    const parts: ParagraphPart[] = [
      { type: 'text', node: doc.querySelector('h2')!.firstChild as Text },
    ]
    const removed = removeRootNodes(collectRootNodes(parts, container))
    const wrapper = doc.createElement('font')
    wrapper.textContent = '译文'
    container.appendChild(wrapper)

    // 原版 `nO()` 把原文插回 wrapper 之前；调用方在移除 wrapper 前传它当锚点。
    restoreRootNodes(removed, wrapper)
    assert.equal(container.children.length, 2)
    assert.equal((container.firstChild as Element).tagName, 'H2')
    assert.equal((container.lastChild as Element).tagName, 'FONT')
  })

  it('before 锚点已脱离 parent 时退化为 appendChild 兜底', () => {
    const doc = dom('<div id="c"><h2>Title</h2></div>')
    const container = doc.querySelector('#c') as Element
    const parts: ParagraphPart[] = [
      { type: 'text', node: doc.querySelector('h2')!.firstChild as Text },
    ]
    const removed = removeRootNodes(collectRootNodes(parts, container))
    const stray = doc.createElement('font')
    restoreRootNodes(removed, stray)
    assert.equal(container.children.length, 1)
    assert.equal((container.firstChild as Element).tagName, 'H2')
  })

  it('nextSibling 已脱离 parent 时走 appendChild 兜底', () => {
    const doc = dom('<div id="c"><b>x</b><i>y</i></div>')
    const container = doc.querySelector('#c') as Element
    const b = doc.querySelector('b') as Element
    const i = doc.querySelector('i') as Element
    const removed = removeRootNodes([b])
    i.remove()
    restoreRootNodes(removed)
    assert.equal((container.firstChild as Element).tagName, 'B')
  })

  it('已连接的节点不会被重复插入（幂等）', () => {
    const doc = dom('<div id="c"><b>x</b></div>')
    const container = doc.querySelector('#c') as Element
    const b = doc.querySelector('b') as Element
    const removed = [{ node: b, parent: container, nextSibling: null }]
    restoreRootNodes(removed)
    assert.equal(container.children.length, 1)
  })

  it('游离节点（无 parentNode）直接跳过，空数组互不报错', () => {
    const doc = dom('<div id="c">x</div>')
    const detached = doc.createTextNode('orphan')
    assert.deepEqual(removeRootNodes([detached]), [])
    assert.doesNotThrow(() => restoreRootNodes([]))
  })
})

describe('unwrapTranslationHeadings（原版 font wrapper 不产生内容块）', () => {
  it('把 H2/H3/H4 解包为 span，译文文本一字不少', () => {
    const doc = dom('<div id="c"></div>')
    const fragment = doc.createDocumentFragment()
    const font = doc.createElement('font')
    font.innerHTML =
      '<h2 id="Fidelity">保真度与透明度 </h2><h4>来源与目标文本</h4><span class="mw-editsection">[编辑]</span>'
    fragment.appendChild(font)

    unwrapTranslationHeadings(fragment)

    assert.equal(fragment.querySelectorAll('h1,h2,h3,h4,h5,h6').length, 0)
    assert.equal(fragment.querySelectorAll('span').length, 3)
    assert.equal((font.textContent ?? '').trim(), '保真度与透明度 来源与目标文本[编辑]')
  })

  it('标题是 fragment 顶层节点时也能解包（旧 nodes 引用不会残留）', () => {
    const doc = dom('<div id="c"></div>')
    const fragment = doc.createDocumentFragment()
    const h3 = doc.createElement('h3')
    h3.textContent = '书籍标题'
    fragment.appendChild(h3)

    unwrapTranslationHeadings(fragment)
    const after = Array.from(fragment.childNodes)

    assert.equal(after.length, 1)
    assert.equal((after[0] as Element).tagName, 'SPAN')
    assert.equal(after[0].textContent, '书籍标题')
  })

  it('没有标题时原样保留，空 fragment 不报错', () => {
    const doc = dom('<div id="c"></div>')
    const fragment = doc.createDocumentFragment()
    const font = doc.createElement('font')
    font.innerHTML = '<a href="/x">链接</a> 普通文本'
    fragment.appendChild(font)

    unwrapTranslationHeadings(fragment)
    assert.equal(fragment.querySelector('a')?.getAttribute('href'), '/x')
    assert.doesNotThrow(() => unwrapTranslationHeadings(doc.createDocumentFragment()))
  })
})
