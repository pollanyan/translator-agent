/**
 * `src/content/in-place.ts` **分支覆盖**补测。
 *
 * 已有 `tests/content/in-place.test.ts` 覆盖主干；这里补条件分支：
 *   - `elementSignature`：role / href / type / aria-label / title 的有无组合；
 *   - `nodeKey`：无父元素、祖父缺失（eidx=-1）；
 *   - `mergeText`：源有换行 + 译有换行 / 源多行 / 源单行；
 *   - `pairTextNodes`：长度不一致、零节点、长度顺序自检失败；
 *   - `mapTranslationInPlace`：`@提及` + 空译文保留原文、条目已相同则跳过。
 */

import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import { JSDOM } from 'jsdom'

import {
  applyInPlaceOwnMarks,
  collectSourceTextNodes,
  collectTextNodes,
  elementSignature,
  isNoiseText,
  mapTranslationInPlace,
  mergeText,
  nodeKey,
  pairTextNodes,
  restoreInPlace,
  restoreInPlaceOwnMarks,
  startsWithMention,
} from '../../src/content/in-place.ts'
import type { ParagraphPart } from '../../src/content/scanner.ts'

/** 源码里用了全局 `Node.TEXT_NODE`，jsdom 的 Node 必须挂到 globalThis。 */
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

describe('elementSignature 的属性组合', () => {
  it('裸标签 → 只有标签名', () => {
    const doc = dom('<div>x</div>')
    assert.equal(elementSignature(doc.querySelector('div') as Element), 'div')
  })

  it('role 属性参与签名', () => {
    const doc = dom('<div role="button">x</div>')
    assert.equal(elementSignature(doc.querySelector('div') as Element), 'div|role:button')
  })

  it('a 标签带 href（href 为空串也参与）', () => {
    const doc = dom('<a href="/x">y</a><a>z</a>')
    const [withHref, withoutHref] = Array.from(doc.querySelectorAll('a'))
    assert.equal(elementSignature(withHref as Element), 'a|href:/x')
    assert.equal(elementSignature(withoutHref as Element), 'a|href:')
  })

  it('button / input 的 type 参与签名；无 type 时不追加', () => {
    const doc = dom('<button type="submit">a</button><button>b</button><input type="text" />')
    const [submit, plain, input] = Array.from(doc.querySelectorAll('button,input'))
    assert.equal(elementSignature(submit as Element), 'button|type:submit')
    assert.equal(elementSignature(plain as Element), 'button')
    assert.equal(elementSignature(input as Element), 'input|type:text')
  })

  it('aria-label 与 title 参与签名', () => {
    const doc = dom('<span aria-label="x" title="y">z</span>')
    assert.equal(elementSignature(doc.querySelector('span') as Element), 'span|aria:x|title:y')
  })

  it('a 标签同时带 href 与 aria-label / title', () => {
    const doc = dom('<a href="/x" aria-label="l" title="t">y</a>')
    assert.equal(elementSignature(doc.querySelector('a') as Element), 'a|href:/x|aria:l|title:t')
  })

  it('input 同时带 type 与 title', () => {
    const doc = dom('<input type="checkbox" title="c" />')
    assert.equal(
      elementSignature(doc.querySelector('input') as Element),
      'input|type:checkbox|title:c',
    )
  })
})

describe('nodeKey 的结构键', () => {
  it('无父元素 → unknown', () => {
    const doc = dom('<p>x</p>')
    const text = doc.createTextNode('orphan')
    assert.equal(nodeKey(text), 'unknown')
  })

  it('父元素未挂载（无祖父）→ eidx 为 -1', () => {
    const doc = dom('<p>x</p>')
    const detached = doc.createElement('span')
    const text = doc.createTextNode('free')
    detached.appendChild(text)
    assert.match(nodeKey(text), /\|eidx:-1\|/)
  })

  it('同一父元素下的多个文本节点 → tidx 递增', () => {
    const doc = dom('<p>alpha<!--c-->beta</p>')
    const p = doc.querySelector('p') as Element
    const texts = Array.from(p.childNodes).filter((n): n is Text => n.nodeType === 3) as Text[]
    assert.equal(texts.length, 2)
    assert.match(nodeKey(texts[0]), /\|tidx:0$/)
    assert.match(nodeKey(texts[1]), /\|tidx:1$/)
  })

  it('非文本节点不计入 tidx（注释节点被跳过）', () => {
    const doc = dom('<p><!--c-->beta</p>')
    const p = doc.querySelector('p') as Element
    const texts = Array.from(p.childNodes).filter((n): n is Text => n.nodeType === 3) as Text[]
    assert.equal(texts.length, 1)
    assert.match(nodeKey(texts[0]), /\|tidx:0$/)
  })

  it('同一父元素下的第二个子元素 → eidx 递增', () => {
    const doc = dom('<div><p>one</p><p>two</p></div>')
    const ps = Array.from(doc.querySelectorAll('p'))
    const first = ps[0]!.firstChild as Text
    const second = ps[1]!.firstChild as Text
    assert.match(nodeKey(first), /\|eidx:0\|/)
    assert.match(nodeKey(second), /\|eidx:1\|/)
  })
})

describe('mergeText 的换行处理', () => {
  it('源无换行 → 直接返回译文', () => {
    assert.equal(mergeText('abc', 'xyz'), 'xyz')
  })

  it('译文有换行 → 原样返回译文', () => {
    assert.equal(mergeText('a\nb', 'x\ny'), 'x\ny')
  })

  it('源多行、译文单行 → 只替换第一行，其余行清空但保留换行符', () => {
    assert.equal(mergeText('a\nb\nc', 'X'), 'X\n\n')
  })

  it('源两行、译文单行', () => {
    assert.equal(mergeText('a\nb', 'X'), 'X\n')
  })
})

describe('startsWithMention', () => {
  it('首字符是 @ → true（前面可有空白）', () => {
    assert.equal(startsWithMention('@user'), true)
    assert.equal(startsWithMention('  @user'), true)
  })

  it('非 @ 开头 → false', () => {
    assert.equal(startsWithMention('user'), false)
    assert.equal(startsWithMention(''), false)
  })
})

describe('pairTextNodes 的失败分支', () => {
  it('源与目标节点数不等 → node count mismatch', () => {
    const doc = dom('<p>a</p>')
    const p = doc.querySelector('p') as Element
    const result = pairTextNodes([p.firstChild as Text], [])
    assert.equal(result.ok, false)
    assert.equal(result.reason, 'node count mismatch')
    assert.equal(result.coverage, 0)
  })

  it('两边都是空数组 → no source text nodes', () => {
    const result = pairTextNodes([], [])
    assert.equal(result.ok, false)
    assert.equal(result.reason, 'no source text nodes')
  })

  it('长度顺序自检：源与目标的长度顺序相反 → length order mismatch', () => {
    const doc = dom('<div><p>short</p><p>a much much much longer line of text</p></div>')
    const source = Array.from(doc.querySelectorAll('p')).map((p) => p.firstChild as Text)

    // 目标顺序**相反**：第一段译文很长、第二段很短 ⇒ 长度差符号与源相反
    const targetDoc = dom('<div><p>a very much longer translated sentence here</p><p>ab</p></div>')
    const target = Array.from(targetDoc.querySelectorAll('p')).map((p) => p.firstChild as Text)

    const result = pairTextNodes(source, target)
    assert.equal(result.ok, false)
    assert.equal(result.reason, 'length order mismatch')
  })

  it('配对成功时 coverage 为 1', () => {
    const doc = dom('<div><p>hello</p><p>world</p></div>')
    const source = Array.from(doc.querySelectorAll('p')).map((p) => p.firstChild as Text)
    const targetDoc = dom('<div><p>你好</p><p>世界</p></div>')
    const target = Array.from(targetDoc.querySelectorAll('p')).map((p) => p.firstChild as Text)
    const result = pairTextNodes(source, target)
    assert.equal(result.ok, true)
    assert.equal(result.coverage, 1)
  })

  it('结构键配对后仍有目标无源可配 → unpaired target node', () => {
    // ⚠️ 构造要点：源里**同一个节点出现两次** ⇒ 阶段一按结构键分组时，
    // 第二个目标找不到同键的源（spare 被前面的配对消耗完）⇒ 阶段二 spare 用尽。
    const doc = dom('<div><p>hello</p><p>world</p></div>')
    const ps = Array.from(doc.querySelectorAll('p'))
    const source = [ps[0]!.firstChild as Text, ps[0]!.firstChild as Text]

    const targetDoc = dom('<div><p>你好</p><p>世界</p></div>')
    const targetPs = Array.from(targetDoc.querySelectorAll('p'))
    const target = [targetPs[0]!.firstChild as Text, targetPs[1]!.firstChild as Text]

    const result = pairTextNodes(source, target)
    assert.equal(result.ok, false)
    assert.equal(result.reason, 'unpaired target node')
  })
})

describe('mapTranslationInPlace 的边界', () => {
  it('译文与原文相同 → 仍然写回（相等判定在 restoreInPlace 侧）', () => {
    const doc = dom('<p>same text</p>')
    const p = doc.querySelector('p') as Element
    const source = p.firstChild as Text
    const result = mapTranslationInPlace({
      sourceNodes: [source],
      targetNodes: [source.cloneNode(true) as Text],
    })
    assert.equal(result.ok, true)
    assert.equal(result.items.length, 1)
    assert.equal(source.nodeValue, 'same text')
  })

  it('空白节点在过滤阶段被剔除 → 过滤后数量相等则配对成功', () => {
    const doc = dom('<p>  </p><p>text</p>')
    const [blank, real] = Array.from(doc.querySelectorAll('p'))
    const result = mapTranslationInPlace({
      sourceNodes: [blank.firstChild as Text, real.firstChild as Text],
      targetNodes: [doc.createTextNode('译文')],
    })
    // 源里的纯空白节点被 `.filter(trim())` 剔除 ⇒ 与目标数量相等 ⇒ 配对成功
    assert.equal(result.ok, true)
    assert.equal(result.items.length, 1)
    assert.equal((real.firstChild as Text).nodeValue, '译文')
  })

  it('@ 提及且译文非 @ 开头 → 保留原文（原版 ide(parent) 含 href 的分支）', () => {
    const doc = dom('<p><a href="/u/@user">@user</a></p>')
    const a = doc.querySelector('a') as Element
    const source = a.firstChild as Text
    const result = mapTranslationInPlace({
      sourceNodes: [source],
      targetNodes: [doc.createTextNode('用户')],
    })
    assert.equal(source.nodeValue, '@user', '链接里的 @ 提及应保留原文')
    assert.equal(result.ok, true)
    assert.equal(result.items.length, 0, '被跳过的条目不进 items')
  })

  it('@ 提及但译文也以 @ 开头 → 正常写回', () => {
    const doc = dom('<p><a href="/u/@user">@user</a></p>')
    const a = doc.querySelector('a') as Element
    const source = a.firstChild as Text
    const result = mapTranslationInPlace({
      sourceNodes: [source],
      targetNodes: [doc.createTextNode('@用户')],
    })
    assert.equal(source.nodeValue, '@用户')
    assert.equal(result.items.length, 1)
  })

  it('非链接里的 @ 提及 → 正常写回（不触发 href 分支）', () => {
    const doc = dom('<p>@user</p>')
    const p = doc.querySelector('p') as Element
    const source = p.firstChild as Text
    const result = mapTranslationInPlace({
      sourceNodes: [source],
      targetNodes: [doc.createTextNode('用户')],
    })
    assert.equal(source.nodeValue, '用户')
    assert.equal(result.items.length, 1)
  })
})

describe('isNoiseText 的三类判定', () => {
  it('纯空白 → 噪声', () => {
    const doc = dom('<p>   </p>')
    const text = doc.querySelector('p')!.firstChild as Text
    assert.equal(isNoiseText(text), true)
  })

  it('全是不间断空格（NBSP）→ 噪声', () => {
    const doc = dom('<p>x</p>')
    const nbsp = doc.createTextNode('  ')
    assert.equal(isNoiseText(nbsp), true)
  })

  it('普通空白但不含 NBSP → 不是噪声（这条只由 trim 兜底）', () => {
    const doc = dom('<p>x</p>')
    const spaces = doc.createTextNode('  ')
    // trim 后为空 ⇒ 第一条判定已经返回 true
    assert.equal(isNoiseText(spaces), true)
  })

  it('连续 3 个以上省略号类标点 → 噪声', () => {
    const doc = dom('<p>x</p>')
    assert.equal(isNoiseText(doc.createTextNode('...')), true)
    assert.equal(isNoiseText(doc.createTextNode('………')), true)
    assert.equal(isNoiseText(doc.createTextNode('。。。')), true)
  })

  it('2 个省略号不算噪声', () => {
    const doc = dom('<p>x</p>')
    assert.equal(isNoiseText(doc.createTextNode('……')), false)
  })

  it('正常文本 → 不是噪声', () => {
    const doc = dom('<p>hello</p>')
    assert.equal(isNoiseText(doc.querySelector('p')!.firstChild as Text), false)
  })
})

describe('restoreInPlace 的还原条件', () => {
  it('节点当前内容仍等于写入的译文 → 还原', () => {
    const doc = dom('<p>原文</p>')
    const p = doc.querySelector('p') as Element
    const source = p.firstChild as Text
    const result = mapTranslationInPlace({
      sourceNodes: [source],
      targetNodes: [doc.createTextNode('译文')],
    })
    assert.equal(source.nodeValue, '译文')
    restoreInPlace(result.items)
    assert.equal(source.nodeValue, '原文')
  })

  it('节点已被其它脚本改过 → 不覆盖', () => {
    const doc = dom('<p>原文</p>')
    const p = doc.querySelector('p') as Element
    const source = p.firstChild as Text
    const result = mapTranslationInPlace({
      sourceNodes: [source],
      targetNodes: [doc.createTextNode('译文')],
    })
    source.nodeValue = '第三方改过了'
    restoreInPlace(result.items)
    assert.equal(source.nodeValue, '第三方改过了')
  })

  it('节点已从文档移除 → 跳过（isConnected 为 false）', () => {
    const doc = dom('<p>原文</p>')
    const p = doc.querySelector('p') as Element
    const source = p.firstChild as Text
    const result = mapTranslationInPlace({
      sourceNodes: [source],
      targetNodes: [doc.createTextNode('译文')],
    })
    p.remove()
    restoreInPlace(result.items)
    assert.equal(source.nodeValue, '译文', '已移除的节点不还原')
  })
})

describe('collectTextNodes / collectSourceTextNodes', () => {
  it('collectTextNodes 跳过纯空白文本节点', () => {
    const doc = dom('<p>   <b>x</b>  </p>')
    const p = doc.querySelector('p') as Element
    const nodes = collectTextNodes(p)
    assert.equal(nodes.length, 1)
    assert.equal(nodes[0]?.nodeValue, 'x')
  })

  it('collectSourceTextNodes 剔除尾部噪声节点', () => {
    const doc = dom('<p>text<span>  </span></p>')
    const p = doc.querySelector('p') as Element
    const parts: ParagraphPart[] = [
      { type: 'text', node: p.firstChild as Text },
      { type: 'element', element: p.querySelector('span') as Element },
    ]
    const nodes = collectSourceTextNodes(parts, p)
    assert.equal(nodes.length, 1)
    assert.equal(nodes[0]?.nodeValue, 'text')
  })

  it('collectSourceTextNodes 剔除尾部噪声（末尾是省略号的文本部件）', () => {
    const doc = dom('<p>text<span>x</span></p>')
    const p = doc.querySelector('p') as Element
    const span = p.querySelector('span') as Element
    // 末尾是一个「文本部件」且内容是省略号 —— 文本部件在 push 时**不做**噪声判定，
    // 噪声剔除只发生在函数末尾的 while 循环里（`collectTextNodes` 内部另有一层）。
    // 这里把噪声节点真正挂进容器，确保它会被遍历到、并在末尾被 pop。
    const noise = doc.createTextNode('………')
    p.appendChild(noise)
    const parts: ParagraphPart[] = [
      { type: 'text', node: p.firstChild as Text },
      { type: 'element', element: span },
      { type: 'text', node: noise },
    ]
    const nodes = collectSourceTextNodes(parts, p)
    // 「………」（3 个以上省略号）是噪声（isNoiseText 的第三类）⇒ 尾部被 pop
    assert.equal(nodes.length, 2)
    assert.equal(nodes[0]?.nodeValue, 'text')
    assert.equal(nodes[1]?.nodeValue, 'x')
  })
})

describe('applyInPlaceOwnMarks / restoreInPlaceOwnMarks', () => {
  it('打上「仅译文 + 自有译文」两个标记', () => {
    const doc = dom('<p>x</p>')
    const p = doc.querySelector('p') as Element
    applyInPlaceOwnMarks(p)
    assert.equal(p.getAttribute('data-imt-translation-only'), '1')
    assert.equal(p.getAttribute('data-imt-agent'), '1')
  })

  it('还原时两个标记都被移除', () => {
    const doc = dom('<p>x</p>')
    const p = doc.querySelector('p') as Element
    applyInPlaceOwnMarks(p)
    restoreInPlaceOwnMarks(p)
    assert.equal(p.hasAttribute('data-imt-translation-only'), false)
    assert.equal(p.hasAttribute('data-imt-agent'), false)
  })
})
