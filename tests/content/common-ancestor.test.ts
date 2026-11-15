/**
 * 原版 `GC()`（`content_main/mK_2.js:11488`）公共祖先容器复刻的对照单测。
 *
 * 用 jsdom 手工构造 DOM，不依赖本项目扫描器，锁原版语义：
 * ① 公共祖先取「所有节点祖先链的公共部分中最深的那个」；
 * ② 上界 `bound` 自身**不入**祖先链；
 * ③ 命中 `atomicBlockSelectors` 的祖先**跳过继续向上**；
 * ④ 找不到返回 null，调用方按 VGe() W:17542-17544 回退。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { JSDOM } from 'jsdom'
import {
  findCommonAncestorContainer,
  resolveCommonAncestorContainer,
} from '../../src/content/common-ancestor.ts'

function build(html: string): { root: Element; doc: Document } {
  const dom = new JSDOM(`<!doctype html><html><body>${html}</body></html>`, {
    pretendToBeVisual: true,
  })
  globalThis.document = dom.window.document
  globalThis.Node = dom.window.Node
  globalThis.Element = dom.window.Element
  const doc = dom.window.document
  return { root: doc.body, doc }
}

describe('GC()：公共祖先取最深公共元素', () => {
  it('单节点 ⇒ 其父元素', () => {
    const { root } = build('<div id="p"><span id="s">hello</span></div>')
    const span = root.querySelector('#s') as Element
    const result = findCommonAncestorContainer([span], root, undefined)
    assert.equal(result?.id, 'p')
  })

  it('多节点 ⇒ 共同父元素', () => {
    const { root } = build('<div id="p"><span id="a">A</span><span id="b">B</span></div>')
    const a = root.querySelector('#a') as Element
    const b = root.querySelector('#b') as Element
    const result = findCommonAncestorContainer([a, b], root, undefined)
    assert.equal(result?.id, 'p')
  })

  it('跨两层 ⇒ 更外层的共同祖先', () => {
    const { root } = build(
      '<section id="s"><div id="d1"><span id="a">A</span></div><div id="d2"><span id="b">B</span></div></section>',
    )
    const a = root.querySelector('#a') as Element
    const b = root.querySelector('#b') as Element
    const result = findCommonAncestorContainer([a, b], root, undefined)
    assert.equal(result?.id, 's')
  })

  it('节点本身不参与祖先链（只看 parentNode）', () => {
    const { root } = build('<div id="p"><span id="s">x</span></div>')
    const span = root.querySelector('#s') as Element
    const result = findCommonAncestorContainer([span], root, undefined)
    assert.notEqual(result?.id, 's', '不能返回节点自身')
  })
})

describe('GC()：上界 bound 在链内、其上不再上溯', () => {
  it('bound 自身在祖先链里（逗号运算符先 add 再判上界）', () => {
    const { root } = build('<div id="p"><span id="s">x</span></div>')
    const p = root.querySelector('#p') as Element
    const span = root.querySelector('#s') as Element
    // ⚠️ 原版 `while((i = i.parentNode) && (o.add(i), i !== t))`：
    // 逗号运算符**先** `o.add(i)` 再判 `i !== t` ⇒ bound 自身在链内。
    const result = findCommonAncestorContainer([span], p, undefined)
    assert.equal(result?.id, 'p')
  })

  it('bound 之上的祖先不会被选为公共祖先', () => {
    const { root } = build('<main id="m"><div id="d"><span id="s">x</span></div></main>')
    const m = root.querySelector('#m') as Element
    const span = root.querySelector('#s') as Element
    const result = findCommonAncestorContainer([span], m, undefined)
    assert.equal(result?.id, 'd')
  })

  it('bound = null 时链一路走到 document', () => {
    const { root } = build('<main id="m"><div id="d"><span id="s">x</span></div></main>')
    const span = root.querySelector('#s') as Element
    const result = findCommonAncestorContainer([span], null, undefined)
    assert.equal(result?.id, 'd')
  })
})

describe('GC()：atomicBlockSelectors 跳过并继续向上', () => {
  it('命中 atomic 的祖先被跳过，取更外层的公共祖先', () => {
    const { root } = build('<section id="s"><div id="atomic"><span id="a">A</span></div></section>')
    const section = root.querySelector('#s') as Element
    const atomic = root.querySelector('#atomic') as Element
    const span = root.querySelector('#a') as Element
    const result = findCommonAncestorContainer([span], root, {
      atomicBlockSelectors: ['#atomic'],
    })
    assert.notEqual(result?.id, 'atomic')
    assert.equal(result?.id, 's')
    assert.ok(section)
    assert.ok(atomic)
  })

  it('未命中 atomic 时照常返回最近的公共祖先', () => {
    const { root } = build('<section id="s"><div id="d"><span id="a">A</span></div></section>')
    const span = root.querySelector('#a') as Element
    const result = findCommonAncestorContainer([span], root, {
      atomicBlockSelectors: ['#not-exist'],
    })
    assert.equal(result?.id, 'd')
  })

  it('atomicBlockSelectors 缺失 ⇒ 视为空，不跳过', () => {
    const { root } = build('<section id="s"><div id="d"><span id="a">A</span></div></section>')
    const span = root.querySelector('#a') as Element
    assert.equal(findCommonAncestorContainer([span], root, undefined)?.id, 'd')
    assert.equal(findCommonAncestorContainer([span], root, {})?.id, 'd')
  })

  it('无效选择器被容忍，不抛错', () => {
    const { root } = build('<section id="s"><div id="d"><span id="a">A</span></div></section>')
    const span = root.querySelector('#a') as Element
    const result = findCommonAncestorContainer([span], root, {
      atomicBlockSelectors: [':::bad'],
    })
    assert.equal(result?.id, 'd')
  })
})

describe('GC()：空输入与回退语义', () => {
  it('空数组 ⇒ null（VGe() 随后回退）', () => {
    const { root } = build('<div id="p"></div>')
    const p = root.querySelector('#p') as Element
    assert.equal(findCommonAncestorContainer([], root, undefined), null)
    assert.ok(p)
  })

  it('resolveCommonAncestorContainer 在 GC 失败时回退到 fallback', () => {
    const { root } = build('<div id="p"></div>')
    const p = root.querySelector('#p') as Element
    const resolved = resolveCommonAncestorContainer([], root, p, undefined)
    assert.equal(resolved.id, 'p')
  })

  it('GC 成功时用 GC 的结果，不用 fallback', () => {
    const { root } = build('<div id="p"><span id="s">x</span></div>')
    const p = root.querySelector('#p') as Element
    const span = root.querySelector('#s') as Element
    const resolved = resolveCommonAncestorContainer([span], root, p, undefined)
    assert.equal(resolved.id, 'p')
  })
})
