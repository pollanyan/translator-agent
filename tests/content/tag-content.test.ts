/**
 * 任务 B：原版 `Ure()` @1659214 的 tags.content 折叠与递归还原。
 *
 * 原版三段：
 *   ① `u=t.replace(o,...)` 把 `<序号>` 复原为占位标签并栈配对；
 *   ② 再次扫描收集 l（栈 s + {tag,begin,end,times}）；
 *   ③ `l.forEach`：times>0 的项按 `c=u.slice()` **一次性快照**切片存
 *      `e[m].content`，并把原嵌套替换成 `<a id=m></a>` / `<cM></cM>`。
 * 还原：`Hre()` @1660707 命中 content → 去尾闭合标签后递归；
 *       `zre()` @1660423 `<cM>` 有 content → 递归、`</cM>` 有 content → ""。
 *
 * 折叠触发：外层内容**恰好是另一个紧邻空标签对、无任何文本**，
 * 或层层紧邻的纯嵌套（14 实例验证）。含文本 / 单个空对 / 并列空对
 * / 自闭合均不折叠（现有请求体逐字符零回归）。
 *
 * ⚠️ 本文件**不挂载** `globalThis.document`：`sanitizeRichHtml` 在无 DOM
 * 环境降级返回原串，从而把折叠算法与任务 A 的净化隔离，单独验证。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { JSDOM } from 'jsdom'
import {
  buildRichHtml,
  escapePlainTranslation,
  restoreRichTags,
  type RichTag,
} from '../../src/content/rich-text.ts'

const dom = new JSDOM('<!doctype html><body></body>')
const document = dom.window.document
const DELIMITERS = ['{', '}']

interface Part {
  type: 'text'
  node: Text
}

/**
 * 造一个能进入 HTML 形态、且含纯嵌套结构的段落。
 *
 * 关键：折叠结构本身没有文本节点，`parts` 里放最内层元素的**空文本节点**；
 * `buildFlatNodes` 会因「文本 == 父元素 textContent」用父元素替换它，
 * `directChildOf` 再向上找到容器直接子节点 → `Ore` 用 `vre(块)` 拼出完整 HTML。
 */
function makeFold(inner: string, selector: string): { container: Element; parts: Part[] } {
  const container = document.createElement('div')
  container.innerHTML = `Text ${inner} tail`
  document.body.appendChild(container)
  const el = container.querySelector(selector)!
  if (!el.firstChild) el.appendChild(document.createTextNode(''))
  const parts: Part[] = [
    { type: 'text', node: container.childNodes[0] as Text },
    { type: 'text', node: el.firstChild as Text },
    { type: 'text', node: container.childNodes[container.childNodes.length - 1] as Text },
  ]
  return { container, parts }
}

/** 并列空标签（a、b 各自成块）。 */
function makeSiblings(): { container: Element; parts: Part[] } {
  const container = document.createElement('div')
  container.innerHTML = 'Text <a href="/x"></a><b></b> tail'
  document.body.appendChild(container)
  const a = container.querySelector('a')!
  const b = container.querySelector('b')!
  a.appendChild(document.createTextNode(''))
  b.appendChild(document.createTextNode(''))
  const parts: Part[] = [
    { type: 'text', node: container.childNodes[0] as Text },
    { type: 'text', node: a.firstChild as Text },
    { type: 'text', node: b.firstChild as Text },
    { type: 'text', node: container.childNodes[container.childNodes.length - 1] as Text },
  ]
  return { container, parts }
}

/** 混合：一段里既有折叠结构，又有普通占位标签（span 带文本）。 */
function makeMixed(): { container: Element; parts: Part[] } {
  const container = document.createElement('div')
  container.innerHTML = 'Text <a href="/x"><code></code></a> mid <span class="s">plain</span> tail'
  document.body.appendChild(container)
  const code = container.querySelector('code')!
  code.appendChild(document.createTextNode(''))
  const span = container.querySelector('span')!
  const parts: Part[] = [
    { type: 'text', node: container.childNodes[0] as Text },
    { type: 'text', node: code.firstChild as Text },
    { type: 'text', node: container.childNodes[2] as Text },
    { type: 'text', node: span.firstChild as Text },
    { type: 'text', node: container.childNodes[4] as Text },
  ]
  return { container, parts }
}

describe('Ure() 折叠 —— 普通形态（Hre 递归）', () => {
  it('`<a href="/x"><code></code></a>` → `<a id=2></a>` + tags[2].content，restore 得原 HTML', () => {
    const { container, parts } = makeFold('<a href="/x"><code></code></a>', 'code')
    const result = buildRichHtml({ parts, container, delimiters: DELIMITERS })
    assert.equal(result.html, 'Text <a id=2></a> tail')
    assert.equal(result.tags.length, 3)
    // 前两条是 Fre 的普通记录
    assert.deepEqual(result.tags[0], { tag: 'a', attributes: 'href="/x"' })
    assert.deepEqual(result.tags[1], { tag: 'code', attributes: '' })
    // 折叠记录：tag + content + id，不含 attributes
    assert.equal(result.tags[2].tag, 'a')
    assert.equal(result.tags[2].content, '<a id=0><code></code></a>')
    assert.equal(result.tags[2].id, 2)
    assert.equal(result.tags[2].attributes, undefined, '折叠记录不参与属性还原')
    assert.equal(result.variables.length, 0, 'variables 不变')
    assert.equal(
      restoreRichTags(result.html, result.tags),
      'Text <a href="/x"><code></code></a> tail',
    )
  })

  it('三层 `<a><b><i></i></b></a>` 折叠一次 + 递归还原', () => {
    const { container, parts } = makeFold('<a href="/x"><b><i></i></b></a>', 'i')
    const result = buildRichHtml({ parts, container, delimiters: DELIMITERS })
    assert.equal(result.html, 'Text <a id=3></a> tail')
    assert.equal(result.tags.filter((tag) => tag.content).length, 1, '只折叠一次')
    assert.equal(result.tags[3].content, '<a id=0><b><i></i></b></a>')
    assert.equal(
      restoreRichTags(result.html, result.tags),
      'Text <a href="/x"><b><i></i></b></a> tail',
    )
  })
})

describe('Ure() 折叠 —— richTag 形态（zre 递归）', () => {
  it('`<c2></c2>` + tags[2].content，zre 递归还原', () => {
    const { container, parts } = makeFold('<a href="/x"><code></code></a>', 'code')
    const result = buildRichHtml({
      parts,
      container,
      delimiters: DELIMITERS,
      richTag: 'c',
    })
    assert.equal(result.html, 'Text <c2></c2> tail')
    assert.equal(result.tags[2].tag, 'c', 'richTag 形态下新增记录 tag 是 richTag 名')
    assert.equal(result.tags[2].content, '<c0><c1></c1></c0>')
    assert.equal(result.tags[2].id, 2)
    assert.equal(result.tags[2].attributes, undefined)
    assert.equal(
      restoreRichTags(result.html, result.tags, { richTag: 'c' }),
      'Text <a href="/x"><code></code></a> tail',
    )
  })

  it('`</c2>` 有 content → 返回空串（开始标签已展开整段）', () => {
    const tags: RichTag[] = [
      { tag: 'a', attributes: 'href="/x"' },
      { tag: 'code', attributes: '' },
      { tag: 'c', content: '<c0><c1></c1></c0>', id: 2 },
    ]
    assert.equal(
      restoreRichTags('x<c2></c2>y', tags, { richTag: 'c' }),
      'x<a href="/x"><code></code></a>y',
    )
  })
})

describe('递归还原可多层', () => {
  it('Hre() 普通形态：content 里再含 content 占位，递归两层', () => {
    const tags: RichTag[] = [
      { tag: 'a', attributes: 'href="/x"' },
      { tag: 'code', attributes: '' },
      { tag: 'a', content: '<a id=0><code></code></a>', id: 2 },
      { tag: 'a', content: '<a id=2></a>', id: 3 },
    ]
    assert.equal(restoreRichTags('<a id=3></a>', tags), '<a href="/x"><code></code></a>')
  })

  it('zre() richTag 形态：c3 → c2 → c0/c1，递归两层', () => {
    const tags: RichTag[] = [
      { tag: 'a', attributes: 'href="/x"' },
      { tag: 'code', attributes: '' },
      { tag: 'c', content: '<c0><c1></c1></c0>', id: 2 },
      { tag: 'c', content: '<c2>', id: 3 },
    ]
    assert.equal(
      restoreRichTags('<c3></c3>', tags, { richTag: 'c' }),
      '<a href="/x"><code></code></a>',
    )
  })
})

describe('Ure() 边界 —— 不折叠（请求体逐字符零回归）', () => {
  const cases: {
    label: string
    inner: string
    selector: string
    normal: string
    rich: string
  }[] = [
    {
      label: '含文本 `<a><code>foo()</code></a>`',
      inner: '<a href="/x"><code>foo()</code></a>',
      selector: 'code',
      normal: 'Text <a id=0><code>foo()</code></a> tail',
      rich: 'Text <c0><c1>foo()</c1></c0> tail',
    },
    {
      label: '标题锚点 `Numbers<a>¶</a>`',
      inner: 'Numbers<a href="/x">¶</a>',
      selector: 'a',
      normal: 'Text Numbers<a id=0>¶</a> tail',
      rich: 'Text Numbers<c0>¶</c0> tail',
    },
    {
      label: '单个空对 `<a></a>`（times=0）',
      inner: '<a href="/x"></a>',
      selector: 'a',
      normal: 'Text <a id=0></a> tail',
      rich: 'Text <c0></c0> tail',
    },
  ]

  for (const item of cases) {
    it(`普通形态：${item.label} 不折叠`, () => {
      const { container, parts } = makeFold(item.inner, item.selector)
      const result = buildRichHtml({ parts, container, delimiters: DELIMITERS })
      assert.equal(result.html, item.normal)
      assert.ok(
        result.tags.every((tag) => tag.content === undefined),
        'tags 无 content',
      )
    })

    it(`richTag 形态：${item.label} 不折叠`, () => {
      const { container, parts } = makeFold(item.inner, item.selector)
      const result = buildRichHtml({
        parts,
        container,
        delimiters: DELIMITERS,
        richTag: 'c',
      })
      assert.equal(result.html, item.rich)
      assert.ok(
        result.tags.every((tag) => tag.content === undefined),
        'tags 无 content',
      )
    })
  }

  it('并列空标签 `<a></a><b></b>` 不折叠（普通 / richTag 两形态）', () => {
    const { container, parts } = makeSiblings()
    const normal = buildRichHtml({ parts, container, delimiters: DELIMITERS })
    assert.equal(normal.html, 'Text <a id=0></a><b></b> tail')
    assert.ok(normal.tags.every((tag) => tag.content === undefined))
    const rich = buildRichHtml({ parts, container, delimiters: DELIMITERS, richTag: 'c' })
    assert.equal(rich.html, 'Text <c0></c0><c1></c1> tail')
    assert.ok(rich.tags.every((tag) => tag.content === undefined))
  })

  it('自闭合 `<span><img src=x></span>` 不折叠', () => {
    const { container, parts } = makeFold('<span><img src="x"></span>', 'img')
    const result = buildRichHtml({ parts, container, delimiters: DELIMITERS })
    assert.ok(
      result.tags.every((tag) => tag.content === undefined),
      'tags 无 content',
    )
    assert.ok(result.html.includes('<span>'), '结构保持原样')
  })
})

describe('混合场景 —— 折叠 + 普通占位', () => {
  it('编号连续、递归互不串位', () => {
    const { container, parts } = makeMixed()
    const result = buildRichHtml({ parts, container, delimiters: DELIMITERS })
    assert.equal(result.html, 'Text <a id=3></a> mid <span id=2>plain</span> tail')
    assert.equal(result.tags.length, 4, 'Fre 三条 + 折叠一条')
    // 编号连续：id == 数组下标
    result.tags.forEach((tag, index) => {
      if (tag.id !== undefined) assert.equal(tag.id, index)
    })
    assert.deepEqual(result.tags[2], { tag: 'span', attributes: 'class="s"' })
    assert.equal(result.tags[3].content, '<a id=0><code></code></a>')
    assert.equal(
      restoreRichTags(result.html, result.tags),
      'Text <a href="/x"><code></code></a> mid <span class="s">plain</span> tail',
    )
  })
})

describe('引擎改写 + 递归仍生效（Hre 尾部两条修复）', () => {
  function foldedTags(): RichTag[] {
    const { container, parts } = makeFold('<a href="/x"><code></code></a>', 'code')
    return buildRichHtml({ parts, container, delimiters: DELIMITERS }).tags
  }

  it('`< a id=2>`（`<` 后插空格）仍走递归还原', () => {
    assert.equal(
      restoreRichTags('Text < a id=2></a> tail', foldedTags()),
      'Text <a href="/x"><code></code></a> tail',
    )
  })

  it('`<一个 id=2>` 被修成 `<a id=2>`（原版：修复在还原之后，不递归）', () => {
    assert.equal(
      restoreRichTags('Text <一个 id=2></a> tail', foldedTags()),
      'Text <a id=2></a> tail',
    )
  })

  it('一段里既有被改写的标签、又有折叠占位：递归互不串位', () => {
    assert.equal(
      restoreRichTags('Text <一个 id=0>¶</a> <a id=2></a> tail', foldedTags()),
      'Text <a id=0>¶</a> <a href="/x"><code></code></a> tail',
    )
  })
})

describe('与 escapePlainTranslation 的顺序', () => {
  it('含 content 段落 hasRichContent 为真、不做 `< >` 转义', () => {
    const { container, parts } = makeFold('<a href="/x"><code></code></a>', 'code')
    const result = buildRichHtml({ parts, container, delimiters: DELIMITERS })
    assert.ok(
      result.tags.some((tag) => tag.content),
      '段落含折叠记录',
    )
    // index.ts: hasRichContent = useHtml || variables.length>0 || tags.length>0
    const hasRichContent = result.html !== '' || result.tags.length > 0
    assert.equal(hasRichContent, true)
    const translation = 'Text <a id=2>译文 < x > y</a> tail'
    const incoming = escapePlainTranslation(translation, { hasRichContent })
    assert.equal(incoming, translation, '富文本段落不做 < > 转义')
    // 随后的标签还原仍能递归展开折叠内容
    // （译文里的 `< x >` 会被 Hre 尾部第二条修复改写成 `<x>`，属原版行为）
    assert.ok(restoreRichTags(incoming, result.tags).includes('<a href="/x"><code></code>'))
  })
})
