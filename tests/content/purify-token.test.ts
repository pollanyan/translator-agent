/**
 * 方案 c：请求体整段净化对「变量 token 占位标签」的显式豁免。
 *
 * 回归背景（team-lead 有变量对照实验）：`t1()` 的净化发生在 **Bre 之后**，
 * 此时 `<b0></b0>`（delimiters[2] 形态的 token）已在 HTML 里；DOMPurify 把
 * 它当未知空标签解包删除 ⇒ 变量占位丢失 ⇒ `restoreRichVariables` 无处还原
 * ⇒ 长 CODE / SUP 脚注 / IMG 等「保留原文」行内元素永久丢失。
 * `purifyRichHtml` 出厂 true，属默认链路缺陷。
 *
 * 修正：`sanitizeRichHtml(html, addTags, preserveTagPrefixes)` 第三参数，
 * 豁免「前缀 + 纯数字」占位标签（b0 / c0 …）；`buildRichHtml` 传入
 * `delimiters[2]` 与 `richTag` 组成的小写前缀数组。豁免是显式开关：
 * `preserveTagPrefixes=[]` 时 `b0` 仍按 DOMPurify 语义删除。
 *
 * 本文件挂载 jsdom `document`，走**真实净化路径**（生产浏览器恒有 document）。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { JSDOM } from 'jsdom'
import { sanitizeRichHtml } from '../../src/content/html-sanitize.ts'
import { buildRichHtml, restoreRichVariables } from '../../src/content/rich-text.ts'

const dom = new JSDOM('<!doctype html><html><body></body></html>')
const document = dom.window.document
;(globalThis as Record<string, unknown>).document = document

/** 原版 `generalRule.domPurifyAddTags` 的 16 项（`recovery-v1.36.5-unpack/original-1365/default_config.json`）。 */
const ADD_TAGS: readonly string[] = [
  'iframe',
  'button',
  'select',
  'option',
  'mjx-container',
  'mjx-math',
  'use',
  'd-math',
  'mathml',
  'asciimath',
  'latex',
  'mathmlword',
  'semantics',
  'annotation-xml',
  'annotation',
  'ci',
]

/** Bing 形态：`delimiters[2]='b'`（token 前缀）、richTag='c'。 */
const BING_DELIMITERS = ['<code>', '</code>', 'b']
const PRESERVE_PREFIXES = ['b', 'c']

const LONG_CODE = 'this_is_a_very_long_code_snippet_over_thirty_chars'
const A_INNER = `Hello <code>${LONG_CODE}</code> world with enough words to translate here`
const B_INNER =
  'Translation conveys the meaning of a source-language text.' +
  '<sup class="reference"><a href="#n1">[1]</a></sup>' +
  'English terminology is different here.'

/** 造一个「含保留原文变量」的段落：变量元素作为 element part（非短 CODE）。 */
function makeVariableParagraph(
  inner: string,
  selector: string,
): {
  container: Element
  parts: ({ type: 'text'; node: Text } | { type: 'element'; element: Element })[]
} {
  const container = document.createElement('div')
  container.innerHTML = inner
  document.body.appendChild(container)
  const element = container.querySelector(selector)!
  const parts: ({ type: 'text'; node: Text } | { type: 'element'; element: Element })[] = [
    { type: 'text', node: element.previousSibling as Text },
    { type: 'element', element },
    { type: 'text', node: element.nextSibling as Text },
  ]
  return { container, parts }
}

function build(inner: string, selector: string, purifyRichHtml: boolean) {
  const { container, parts } = makeVariableParagraph(inner, selector)
  return buildRichHtml({
    parts,
    container,
    delimiters: BING_DELIMITERS,
    richTag: 'c',
    purifyRichHtml,
    domPurifyAddTags: ADD_TAGS,
    smallCodeLength: 30,
  })
}

describe('方案 c —— 净化不再吞掉 `<b0></b0>` 变量 token', () => {
  it('段落 A（长 CODE）：purify=true 仍含 `<b0></b0>`，且与 false 逐字符一致', () => {
    const on = build(A_INNER, 'code', true)
    const off = build(A_INNER, 'code', false)
    assert.equal(on.variables.length, 1, '长 CODE 是保留原文变量')
    assert.ok(on.html.includes('<b0></b0>'), '请求体必须保留 token')
    assert.equal(on.html, off.html, '净化开/关请求体逐字符一致')
    assert.equal(on.html, 'Hello <b0></b0>  world with enough words to translate here')
  })

  it('段落 B（SUP 脚注）：purify=true 仍含 `<b0></b0>`，且与 false 逐字符一致', () => {
    const on = build(B_INNER, 'sup', true)
    const off = build(B_INNER, 'sup', false)
    assert.equal(on.variables.length, 1, 'SUP 脚注是保留原文变量')
    assert.ok(on.html.includes('<b0></b0>'), '请求体必须保留 token')
    assert.equal(on.html, off.html, '净化开/关请求体逐字符一致')
    assert.equal(
      on.html,
      'Translation conveys the meaning of a source-language text. ' +
        '<b0></b0>English terminology is different here.',
    )
  })
})

describe('方案 c —— 端到端还原', () => {
  it('段落 A：含 `<b0></b0>` 的译文经 restoreRichVariables 还原出长 CODE', () => {
    const form = build(A_INNER, 'code', true)
    const restored = restoreRichVariables(form.variables, form.html, BING_DELIMITERS)
    assert.ok(restored.includes(`<code>${LONG_CODE}</code>`), `还原后应含长 CODE：${restored}`)
    assert.ok(!restored.includes('<b0>'), 'token 应已还原')
  })

  it('段落 B：含 `<b0></b0>` 的译文经 restoreRichVariables 还原出 SUP 脚注', () => {
    const form = build(B_INNER, 'sup', true)
    const restored = restoreRichVariables(form.variables, form.html, BING_DELIMITERS)
    assert.ok(
      restored.includes('<sup class="reference"><a href="#n1">[1]</a></sup>'),
      `还原后应含 SUP 脚注：${restored}`,
    )
    assert.ok(!restored.includes('<b0>'), 'token 应已还原')
  })
})

describe('方案 c —— 豁免是显式开关、不放宽到任意未知标签', () => {
  it('`preserveTagPrefixes=[]`（含不传第三参数）时 `<b0></b0>` 仍被删', () => {
    assert.equal(sanitizeRichHtml('<b0></b0>', ADD_TAGS, []), '')
    assert.equal(sanitizeRichHtml('<b0></b0>', ADD_TAGS), '')
    assert.equal(sanitizeRichHtml('<c0>x</c0>', ADD_TAGS), 'x')
  })

  it('传入前缀后 `<b0></b0>` / `<c0>x</c0>` 完整存活', () => {
    assert.equal(sanitizeRichHtml('<b0></b0>', ADD_TAGS, PRESERVE_PREFIXES), '<b0></b0>')
    assert.equal(sanitizeRichHtml('<c0>x</c0>', ADD_TAGS, PRESERVE_PREFIXES), '<c0>x</c0>')
  })

  it('`<script>` 连内容删、`<foo>` 解包：反例仍按 DOMPurify 语义处理', () => {
    assert.equal(
      sanitizeRichHtml('<script>alert(1)</script> ok', ADD_TAGS, PRESERVE_PREFIXES),
      ' ok',
    )
    assert.equal(sanitizeRichHtml('<foo>x</foo>', ADD_TAGS, PRESERVE_PREFIXES), 'x')
  })

  it('只有「前缀 + 纯数字」才豁免：`<bar1>`（前缀后非纯数字）仍解包', () => {
    assert.equal(sanitizeRichHtml('<bar1>y</bar1>', ADD_TAGS, PRESERVE_PREFIXES), 'y')
  })

  it('占位标签不剥属性，且子节点仍递归净化', () => {
    assert.equal(
      sanitizeRichHtml('<b12 a="1">z</b12>', ADD_TAGS, PRESERVE_PREFIXES),
      '<b12 a="1">z</b12>',
    )
    assert.equal(
      sanitizeRichHtml('<b0><script>evil()</script></b0>', ADD_TAGS, PRESERVE_PREFIXES),
      '<b0></b0>',
    )
  })

  it('前缀大小写不敏感（小写化比较）', () => {
    assert.equal(sanitizeRichHtml('<b0></b0>', ADD_TAGS, ['B', 'C']), '<b0></b0>')
    assert.equal(sanitizeRichHtml('<c0>x</c0>', ADD_TAGS, ['B', 'C']), '<c0>x</c0>')
  })
})
