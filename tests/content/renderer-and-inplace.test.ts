/**
 * renderer / in-place / exclude-regexps / rich-text 的边界与错误分支补齐。
 *
 * 只补已有同名测试没覆盖到的行：
 * - renderer: buildTargetWrapper（整个函数）、块级非 smart 前缀、样式分号/空串、clampSpacing 非有限值；
 * - in-place: collectSourceTextNodes 尾部噪声 pop、空节点、spare 耗尽的 unpaired target；
 * - exclude-regexps: 非法选择器 catch、非对象 rule、null 值 removeAttribute；
 * - rich-text: buildBlockHtml 的换行块回退、vre 的超长/含换行分支、nFe 的兄弟元素回退。
 */

import assert from 'node:assert/strict'
import { describe, it, afterEach } from 'node:test'
import { JSDOM } from 'jsdom'

import {
  buildTargetWrapper,
  buildTranslationHtml,
  buildBlockStyle,
  clampSpacing,
} from '../../src/content/renderer.ts'
import { collectSourceTextNodes, pairTextNodes } from '../../src/content/in-place.ts'
import { applyInitialGlobalAttributes } from '../../src/content/exclude-regexps.ts'
import { buildRichHtml } from '../../src/content/rich-text.ts'
import type { ParagraphPart } from '../../src/content/scanner.ts'

const DOM_KEYS = ['document', 'Node', 'Element', 'HTMLElement', 'NodeFilter'] as const

let domSnapshot: Record<string, PropertyDescriptor | undefined> | null = null

/** 安装 jsdom 全局；afterEach 按原始描述符精确还原。 */
function installDom(): void {
  domSnapshot = {}
  for (const key of DOM_KEYS) {
    domSnapshot[key] = Object.getOwnPropertyDescriptor(globalThis, key)
  }
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    pretendToBeVisual: true,
  })
  const globals = globalThis as Record<string, unknown>
  globals.document = dom.window.document
  globals.Node = dom.window.Node
  globals.Element = dom.window.Element
  globals.HTMLElement = dom.window.HTMLElement
  globals.NodeFilter = dom.window.NodeFilter
}

afterEach(() => {
  if (!domSnapshot) return
  for (const key of DOM_KEYS) {
    const descriptor = domSnapshot[key]
    if (descriptor) Object.defineProperty(globalThis, key, descriptor)
    else Reflect.deleteProperty(globalThis, key)
  }
  domSnapshot = null
})

function textParts(nodes: Node[]): ParagraphPart[] {
  return nodes.map((node) => ({ type: 'text', node: node as Text }))
}

const base = {
  targetWrapperTag: 'font',
  innerClassList: ['notranslate', 'immersive-translate-target-inner'],
  classList: ['notranslate', 'immersive-translate-target-translation-block-wrapper'],
  html: '译文',
  wrapperPrefix: 'smart',
  wrapperSuffix: 'smart',
  translationPosition: 'after' as const,
  translationMode: 'dual' as const,
}

describe('renderer · buildTargetWrapper（原版 Rt 层）', () => {
  it('默认（非 rtl、无额外类名）组装三层标记与 lang', () => {
    const html = buildTargetWrapper({
      targetWrapperTag: 'font',
      html: '<br/>译文',
      targetLanguage: 'zh-CN',
    })
    assert.equal(
      html,
      '<font class="notranslate immersive-translate-target-wrapper" ' +
        'data-immersive-translate-translation-element-mark="1" data-imt-agent="1" ' +
        'lang="zh-CN"><br/>译文</font>',
    )
  })

  it('rtl=true 追加 dir，extraClasses 追加到类名', () => {
    const html = buildTargetWrapper({
      targetWrapperTag: 'font',
      html: 'X',
      targetLanguage: 'ar',
      rtl: true,
      extraClasses: ['a', 'b'],
    })
    assert.equal(
      html,
      '<font class="notranslate immersive-translate-target-wrapper a b" ' +
        'data-immersive-translate-translation-element-mark="1" data-imt-agent="1" ' +
        'lang="ar" dir="rtl">X</font>',
    )
  })
})

describe('renderer · 剩余分支', () => {
  it('buildTranslationHtml 块级 + 非 smart 前缀 → 字面前缀在前', () => {
    const html = buildTranslationHtml({ ...base, inline: false, wrapperPrefix: 'PREFIX' })
    assert.ok(html.startsWith('PREFIX'), '非 smart 块级前缀应作为第一个 part')
    assert.ok(html.includes('译文'))
  })

  it('buildBlockStyle 已以分号结尾 → 不重复补分号', () => {
    assert.equal(
      buildBlockStyle('color:red;', 1),
      'color:red;--immersive-translate-translation-spacing:8px;',
    )
  })

  it('buildBlockStyle 空 style → 无前导分号', () => {
    assert.equal(buildBlockStyle('', 1), '--immersive-translate-translation-spacing:8px;')
  })

  it('clampSpacing 非有限 / null 输入 → undefined', () => {
    assert.equal(clampSpacing(null as unknown as number), undefined)
    assert.equal(clampSpacing(Infinity), undefined)
    assert.equal(clampSpacing(NaN), undefined)
    assert.equal(clampSpacing(-Infinity), undefined)
  })

  it('clampSpacing 下界钳制', () => {
    assert.equal(clampSpacing(-5), 0.5)
    assert.equal(clampSpacing(0.5), 0.5)
    assert.equal(clampSpacing(10), 10)
  })
})

describe('in-place · 边界分支', () => {
  it('collectSourceTextNodes 尾部噪声文本部件被 pop（原版 bqe）', () => {
    installDom()
    const doc = document
    const p = doc.createElement('p')
    const first = doc.createTextNode('hello')
    const noise = doc.createTextNode('...')
    p.appendChild(first)
    p.appendChild(noise)
    doc.body.appendChild(p)

    const out = collectSourceTextNodes(textParts([first, noise]), p)
    assert.equal(out.length, 1)
    assert.equal(out[0].nodeValue, 'hello')
  })

  it('pairTextNodes 空源节点 → no source text nodes', () => {
    installDom()
    assert.deepEqual(pairTextNodes([], []), {
      ok: false,
      reason: 'no source text nodes',
      coverage: 0,
      pairs: [],
    })
  })

  it('pairTextNodes 剩余源耗尽 → unpaired target node', () => {
    installDom()
    const doc = document
    // 4 个源位置全部指向同一个 detached 文本节点（nodeKey 均为 unknown），
    // 3 个 tA 全部按 key 配对，剩下 tB 的 key 不在分组里且 spare 已空。
    const shared = doc.createTextNode('aaaa')
    const sourceNodes = [shared, shared, shared, shared]
    const tA = doc.createTextNode('bbbb')
    const holder = doc.createElement('p')
    const tB = doc.createTextNode('cccc')
    holder.appendChild(tB)
    const targetNodes = [tA, tA, tA, tB]

    const result = pairTextNodes(sourceNodes, targetNodes)
    assert.equal(result.ok, false)
    assert.equal(result.reason, 'unpaired target node')
    assert.equal(result.coverage, 0)
    assert.deepEqual(result.pairs, [])
  })
})

describe('exclude-regexps · applyInitialGlobalAttributes 异常分支', () => {
  it('非法选择器（querySelector 抛错）→ 整条跳过，其余规则仍写入', () => {
    installDom()
    const doc = document
    doc.body.innerHTML = '<a id="x">link</a>'
    const realQuery = doc.body.querySelector.bind(doc.body)
    const root = {
      querySelector: (selector: string) => {
        if (selector === '[[[') throw new SyntaxError('bad selector')
        return realQuery(selector)
      },
      querySelectorAll: (selector: string) => {
        if (selector === '[[[') throw new SyntaxError('bad selector')
        return doc.body.querySelectorAll(selector)
      },
    } as unknown as ParentNode

    const written = applyInitialGlobalAttributes(root, {
      '[[[': { foo: '1' },
      a: { 'data-ok': 'yes' },
    })
    assert.equal(written, 1)
    assert.equal(doc.getElementById('x')?.getAttribute('data-ok'), 'yes')
  })

  it('rule 不是对象 → 跳过该条', () => {
    installDom()
    document.body.innerHTML = '<a id="x"></a>'
    const written = applyInitialGlobalAttributes(document.body, {
      a: null,
      b: 'nope',
      '#x': { 'data-x': '1' },
    } as unknown as Record<string, Record<string, string>>)
    assert.equal(written, 1)
    assert.equal(document.getElementById('x')?.getAttribute('data-x'), '1')
  })

  it('属性值为 null → removeAttribute 而非 setAttribute', () => {
    installDom()
    document.body.innerHTML = '<a id="x" data-old="1"></a>'
    const written = applyInitialGlobalAttributes(document.body, {
      a: { 'data-old': null as unknown as string },
    })
    assert.equal(written, 1)
    assert.equal(document.getElementById('x')?.hasAttribute('data-old'), false)
  })
})

describe('rich-text · buildRichHtml 内部块/换行分支', () => {
  it('块文本以换行结尾（Ore 501-504）→ 发累计纯文本而非块 HTML', () => {
    installDom()
    const doc = document
    const container = doc.createElement('div')
    container.innerHTML = '<p>AAA\n</p><span>BBB</span>'
    const p = container.querySelector('p')!
    const span = container.querySelector('span')!
    const result = buildRichHtml({
      parts: textParts([p.firstChild!, span.firstChild!]),
      container,
      delimiters: ['{', '}'],
      purifyRichHtml: false,
    })
    assert.ok(!result.html.includes('<p'), '尾换行块应退化成纯文本')
    assert.ok(result.html.includes('AAA\n'))

    // 对照：无换行的同结构会走 vre(block) 生成 <p> 标签
    const plain = doc.createElement('div')
    plain.innerHTML = '<p>AAA</p><span>BBB</span>'
    const plainResult = buildRichHtml({
      parts: textParts([
        plain.querySelector('p')!.firstChild!,
        plain.querySelector('span')!.firstChild!,
      ]),
      container: plain,
      delimiters: ['{', '}'],
      purifyRichHtml: false,
    })
    assert.ok(plainResult.html.includes('<p'), '无换行块应保留块 HTML')
  })

  it('元素含中间换行（Vre 331-332）→ 删掉标签之间的换行', () => {
    installDom()
    const doc = document
    const container = doc.createElement('div')
    container.innerHTML = '<p><b>AAA</b>\n<i>BBB</i></p>'
    const b = container.querySelector('b')!
    const i = container.querySelector('i')!
    const newline = buildRichHtml({
      parts: textParts([b.firstChild!, i.firstChild!]),
      container,
      delimiters: ['{', '}'],
      purifyRichHtml: false,
    })
    assert.ok(!newline.html.includes('\n'))
    assert.ok(!newline.html.includes('</b> <i>'), '换行分支不应折叠成空格')
    assert.ok(newline.html.includes('</b><i>'), '标签间换行被删除')

    // 对照：普通空格走 else 分支，\s+ → 单空格
    const spaced = doc.createElement('div')
    spaced.innerHTML = '<p><b>AAA</b> <i>BBB</i></p>'
    const spacedResult = buildRichHtml({
      parts: textParts([
        spaced.querySelector('b')!.firstChild!,
        spaced.querySelector('i')!.firstChild!,
      ]),
      container: spaced,
      delimiters: ['{', '}'],
      purifyRichHtml: false,
    })
    assert.ok(spacedResult.html.includes('</b> <i>'), '无换行时空格被保留')
  })

  it('元素文本 >= 500 字符（Vre 319-320）→ 直接发纯文本', () => {
    installDom()
    const doc = document
    const container = doc.createElement('div')
    const p = doc.createElement('p')
    const first = doc.createTextNode('x'.repeat(260))
    const second = doc.createTextNode('x'.repeat(260))
    p.appendChild(first)
    p.appendChild(second)
    container.appendChild(p)

    const result = buildRichHtml({
      parts: textParts([first, second]),
      container,
      delimiters: ['{', '}'],
      purifyRichHtml: false,
    })
    assert.equal(result.html, 'x'.repeat(520))
    assert.ok(!result.html.includes('<'))
  })

  it('最后文本节点的父元素有唯一紧邻兄弟（nFe 582-583）→ 整段退回纯文本', () => {
    installDom()
    const doc = document
    const a = doc.createElement('span')
    a.appendChild(doc.createTextNode('AAA'))
    a.appendChild(doc.createTextNode('BBB'))
    const sibling = doc.createElement('span')
    sibling.appendChild(doc.createTextNode('CCC'))
    const container = doc.createElement('div')
    container.appendChild(a)
    container.appendChild(sibling)

    const fallback = buildRichHtml({
      parts: textParts([a.firstChild!, a.lastChild!]),
      container,
      delimiters: ['{', '}'],
      purifyRichHtml: false,
    })
    assert.equal(fallback.html, '')
    assert.deepEqual(fallback.variables, [])
    assert.deepEqual(fallback.tags, [])

    // 对照：去掉紧邻兄弟后正常产出 HTML
    const alone = doc.createElement('div')
    alone.appendChild(a.cloneNode(true))
    const only = alone.firstChild as Element
    const normal = buildRichHtml({
      parts: textParts([only.firstChild!, only.lastChild!]),
      container: alone,
      delimiters: ['{', '}'],
      purifyRichHtml: false,
    })
    assert.equal(normal.html, '<span>AAABBB</span>')
  })
})
