/**
 * 仅译文模式 in-place mapping 的单元测试。
 *
 * 对照证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js
 *   `ode()`(19768) / `Cqe()`(19673) / `Sqe()`(19660) / `zN()`(19641) /
 *   `ide()`(19589) / `nde()`(19590) / `Tqe()`(19551) / `tde()`(19543) / `Z3()`(19890)
 * 参见 docs/delivery/DESIGN.md §12.8。
 */

import assert from 'node:assert/strict'
import { describe, it, beforeEach } from 'node:test'
import { JSDOM } from 'jsdom'

import type { ParagraphPart } from '../../src/content/scanner.ts'
import {
  collectSourceTextNodes,
  collectTextNodes,
  elementSignature,
  mapTranslationInPlace,
  mergeText,
  nodeKey,
  pairTextNodes,
  restoreInPlace,
  startsWithMention,
} from '../../src/content/in-place.ts'

let dom: JSDOM

beforeEach(() => {
  dom = new JSDOM('<!doctype html><html><body></body></html>')
  globalThis.document = dom.window.document as never
  globalThis.Node = dom.window.Node as never
  globalThis.Element = dom.window.Element as never
  globalThis.HTMLElement = dom.window.HTMLElement as never
})

/** 建一个 DOM 并返回段落里的源文本节点与译文文本节点。 */
function setup(html: string, translation: string): { source: Text[]; target: Text[] } {
  document.body.innerHTML = html
  const source = Array.from(document.body.querySelectorAll('p')).flatMap((p) => collectTextNodes(p))
  const holder = document.createElement('div')
  holder.innerHTML = translation
  const target = collectTextNodes(holder)
  return { source, target }
}

describe('elementSignature（原版 ide）', () => {
  it('标签 + role + href + type + aria-label + title', () => {
    const link = document.createElement('a')
    link.setAttribute('href', '/x')
    assert.equal(elementSignature(link), 'a|href:/x')

    const button = document.createElement('button')
    button.setAttribute('type', 'submit')
    assert.equal(elementSignature(button), 'button|type:submit')

    const plain = document.createElement('p')
    assert.equal(elementSignature(plain), 'p')
  })
})

describe('nodeKey（原版 zN）', () => {
  it('同一父元素下的第 1、2 个文本节点键不同', () => {
    document.body.innerHTML = '<p>one<b>x</b>two</p>'
    const p = document.querySelector('p') as Element
    const texts = Array.from(p.childNodes).filter((n) => n.nodeType === 3) as Text[]
    assert.notEqual(nodeKey(texts[0]), nodeKey(texts[1]))
  })
})

describe('collectTextNodes（原版 nde）', () => {
  it('跳过纯空白节点，保留有内容的节点', () => {
    document.body.innerHTML = '<div> <span>hello</span> </div>'
    const nodes = collectTextNodes(document.body)
    assert.equal(nodes.length, 1)
    assert.equal(nodes[0].nodeValue, 'hello')
  })

  it('剔除尾部的省略号噪声', () => {
    document.body.innerHTML = '<div>hello<span>...</span></div>'
    const nodes = collectTextNodes(document.body)
    assert.equal(nodes.length, 1)
  })
})

describe('collectSourceTextNodes（原版 nde(rootNodes) 的口径）', () => {
  const build = (html: string) => {
    document.body.innerHTML = html
    const container = document.body.firstElementChild as Element
    const parts: ParagraphPart[] = []
    for (const child of Array.from(container.childNodes)) {
      if (child.nodeType === 3) parts.push({ type: 'text', node: child as Text })
      else parts.push({ type: 'element', element: child as Element })
    }
    return { container, parts }
  }

  it('跳过空白文本节点，保留有内容的节点与行内元素内部的文本', () => {
    const { container, parts } = build('<p>text <span>more</span> </p>')
    const filtered = collectSourceTextNodes(parts, container)
    // 「text 」有内容 → 保留；span 内部的「more」也保留；
    // 末尾的「 」是空白 → 跳过
    assert.equal(filtered.length, 2)
  })

  it('补回行内元素内部的文本节点（原版 nde 会递归进去）', () => {
    const { container, parts } = build('<p>The operators <code>+</code> can be used.</p>')
    const filtered = collectSourceTextNodes(parts, container)
    // 文本节点 2 个 + code 内部的 1 个
    assert.equal(filtered.length, 3)
    assert.equal(filtered[1].nodeValue, '+')
  })

  it('遍历真实 root 子树，收进 parts 没列出的行内包装文本', () => {
    // h2 的真实 DOM 含 editsection 的 `[` `]` 括号，但 parts 只列了
    // 标题文本与 edit 链接文本；原版 nde 遍历整棵 h2 子树能拿到 4 个节点。
    const { container, parts } = build(
      '<h2><span class="mw-headline">Etymology</span>' +
        '<span class="mw-editsection"><span class="mw-editsection-bracket">[</span>' +
        '<a>edit</a><span class="mw-editsection-bracket">]</span></span></h2>',
    )
    const nodes = collectSourceTextNodes(parts, container)
    assert.equal(nodes.length, 4)
    assert.equal(nodes[0].nodeValue, 'Etymology')
    assert.equal(nodes[1].nodeValue, '[')
    assert.equal(nodes[2].nodeValue, 'edit')
    assert.equal(nodes[3].nodeValue, ']')
  })

  it('剔除尾部噪声节点', () => {
    const { container, parts } = build('<p>hello<span>...</span></p>')
    assert.equal(collectSourceTextNodes(parts, container).length, 1)
  })
})

describe('mergeText（原版 Tqe）', () => {
  it('原文无换行 → 直接用译文', () => {
    assert.equal(mergeText('hello', '你好'), '你好')
  })

  it('原文有换行、译文无 → 译文占第一行，其余行清空', () => {
    assert.equal(mergeText('line1\nline2', '译文'), '译文\n')
  })

  it('译文自身有换行 → 原样使用', () => {
    assert.equal(mergeText('line1\nline2', '译文1\n译文2'), '译文1\n译文2')
  })
})

describe('startsWithMention（原版 tde）', () => {
  it('@ 开头为真', () => {
    assert.equal(startsWithMention('@someone'), true)
    assert.equal(startsWithMention('hello'), false)
  })
})

describe('pairTextNodes（原版 Cqe）', () => {
  it('节点数不等 → 失败', () => {
    const { source, target } = setup('<p>hello</p>', '<div>a</div><div>b</div>')
    const result = pairTextNodes(source, target)
    assert.equal(result.ok, false)
    assert.equal(result.reason, 'node count mismatch')
  })

  it('结构相同的多节点按顺序配对', () => {
    const { source, target } = setup('<p>one<b>x</b>two</p>', '<div>一<b>二</b>三</div>')
    const result = pairTextNodes(source, target)
    assert.equal(result.ok, true)
    assert.equal(result.pairs.length, 3)
    assert.equal(result.pairs[0].target.nodeValue, '一')
    assert.equal(result.pairs[2].target.nodeValue, '三')
  })
})

describe('mapTranslationInPlace（原版 ode）', () => {
  it('单文本节点：译文写回原位', () => {
    const { source, target } = setup('<p>hello world</p>', '<div>你好世界</div>')
    const result = mapTranslationInPlace({ sourceNodes: source, targetNodes: target })
    assert.equal(result.ok, true)
    assert.equal(source[0].nodeValue, '你好世界')
    assert.equal(result.items.length, 1)
    assert.equal(result.items[0].value, 'hello world')
  })

  it('节点数不等 → 不改写', () => {
    const { source, target } = setup('<p>hello</p>', '<div>a</div><div>b</div>')
    const result = mapTranslationInPlace({ sourceNodes: source, targetNodes: target })
    assert.equal(result.ok, false)
    assert.equal(source[0].nodeValue, 'hello')
  })

  it('纯空白源节点不参与配对', () => {
    const { source, target } = setup('<p> <b>x</b></p>', '<div>译</div>')
    assert.equal(source.length, 1, '纯空白节点不进配对')
    const result = mapTranslationInPlace({ sourceNodes: source, targetNodes: target })
    assert.equal(result.ok, true)
    assert.equal(source[0].nodeValue, '译')
  })

  it('长度方向相反 → 判定为配错位，拒绝改写', () => {
    // 源：第一个节点很长、第二个很短；目标：第一个很短、第二个很长
    const { source, target } = setup(
      `<p>${'a'.repeat(100)}<b>b</b></p>`,
      `<div>短<b>${'长'.repeat(100)}</b></div>`,
    )
    const result = mapTranslationInPlace({ sourceNodes: source, targetNodes: target })
    assert.equal(result.ok, false)
    assert.equal(result.reason, 'length order mismatch')
    assert.equal(source[0].nodeValue, 'a'.repeat(100))
  })

  it('链接里的 @提及且译文不以 @ 开头 → 保留原文', () => {
    document.body.innerHTML = '<p><a href="/u">@someone</a></p>'
    const source = Array.from(document.querySelector('a')!.childNodes).filter(
      (n) => n.nodeType === 3,
    ) as Text[]
    const holder = document.createElement('div')
    holder.innerHTML = '<div>你好</div>'
    const target = collectTextNodes(holder)
    const result = mapTranslationInPlace({ sourceNodes: source, targetNodes: target })
    assert.equal(result.ok, true)
    assert.equal(source[0].nodeValue, '@someone')
    assert.equal(result.items.length, 0)
  })
})

describe('restoreInPlace（原版 Z3）', () => {
  it('还原原文', () => {
    const { source, target } = setup('<p>hello world</p>', '<div>你好世界</div>')
    const result = mapTranslationInPlace({ sourceNodes: source, targetNodes: target })
    assert.equal(result.ok, true)
    restoreInPlace(result.items)
    assert.equal(source[0].nodeValue, 'hello world')
  })

  it('节点内容被改动过则不还原', () => {
    const { source, target } = setup('<p>hello world</p>', '<div>你好世界</div>')
    const result = mapTranslationInPlace({ sourceNodes: source, targetNodes: target })
    source[0].nodeValue = '别的内容'
    restoreInPlace(result.items)
    assert.equal(source[0].nodeValue, '别的内容')
  })
})
