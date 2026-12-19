/**
 * 译前净化接线回归（team-lead 方案 b）。
 *
 * 背景：`escapePlainTranslation` 若在 `hasRichContent=true`（富文本译文，
 * 含 `<cN>` / `<a id=N>` 编号占位标签）分支**无条件**调用 `sanitizeRichHtml`，
 * DOMPurify 会把 `<c0></c0>` 这类未知空标签解包删除 ⇒ `restoreRichTags`
 * 收不到占位 ⇒ 行内标签永久丢失（`Hello <c0>x</c0> world` 退化成
 * `Hello x world`）。方案 b：Wre + 净化只留在纯文本转义分支；富文本分支
 * 只做 Wre 规范化，把占位标签完整交给 `restoreRichTags`。
 *
 * 本文件挂载 jsdom 的 `document`，让 `sanitizeRichHtml` 走**真实净化路径**
 * （生产浏览器恒有 document），验证净化与分支接线，而非降级路径。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { JSDOM } from 'jsdom'
import {
  buildRichHtml,
  escapePlainTranslation,
  restoreRichTags,
  restoreRichVariables,
  type RichTag,
} from '../../src/content/rich-text.ts'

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

/** Bing 形态：`delimiters[2]='b'`、richTag='c'。 */
const BING_DELIMITERS = ['<code>', '</code>', 'b']
const ENGINE_BODY = 'Hello <c0>x</c0> world with enough words to translate here'

function buildBingParagraph(html: string): {
  container: Element
  parts: { type: 'text'; node: Text }[]
} {
  const container = document.createElement('div')
  container.innerHTML = html
  document.body.appendChild(container)
  const parts: { type: 'text'; node: Text }[] = []
  const collect = (node: Node): void => {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === 3 && (child.textContent ?? '').trim()) {
        parts.push({ type: 'text', node: child as Text })
      } else if (child.nodeType === 1) {
        collect(child)
      }
    }
  }
  collect(container)
  return { container, parts }
}

describe('方案 b —— 富文本分支绝不净化（保护编号占位标签）', () => {
  it('`Hello <c0>x</c0> world…` 经 escapePlainTranslation 后仍含 `<c0>`/`</c0>`', () => {
    const incoming = escapePlainTranslation(ENGINE_BODY, {
      hasRichContent: true,
      domPurifyAddTags: ADD_TAGS,
    })
    assert.equal(incoming, ENGINE_BODY)
    assert.ok(incoming.includes('<c0>'), '<c0> 开始占位必须保留')
    assert.ok(incoming.includes('</c0>'), '</c0> 闭合占位必须保留')
  })

  it('串上 restoreRichTags 后还原出 `<code>x</code>`', () => {
    const incoming = escapePlainTranslation(ENGINE_BODY, {
      hasRichContent: true,
      domPurifyAddTags: ADD_TAGS,
    })
    const tags: RichTag[] = [{ tag: 'code', attributes: '' }]
    assert.equal(
      restoreRichTags(incoming, tags, { richTag: 'c' }),
      'Hello <code>x</code> world with enough words to translate here',
    )
  })

  it('端到端：Bing 形态 buildRichHtml → 译前处理 → 还原，最终含 `<code>x</code>`', () => {
    const { container, parts } = buildBingParagraph(
      '<p>Hello <code>x</code> world with enough words to translate here</p>',
    )
    const form = buildRichHtml({
      parts,
      container,
      delimiters: BING_DELIMITERS,
      richTag: 'c',
      purifyRichHtml: true,
      domPurifyAddTags: ADD_TAGS,
    })
    assert.ok(form.html.includes('<c'), '请求体含 <cN> 编号占位')
    assert.ok(
      form.tags.some((tag) => tag.tag === 'code'),
      'tags 表含 code 记录',
    )

    // 把请求体当引擎返回的译文（引擎通常原样带回占位标签）
    const hasRichContent = form.html !== '' || form.tags.length > 0
    assert.equal(hasRichContent, true)
    const incoming = escapePlainTranslation(form.html, {
      hasRichContent,
      domPurifyAddTags: ADD_TAGS,
    })
    assert.equal(incoming, form.html, '富文本分支不改动请求体/占位符')

    const withVariables = restoreRichVariables(form.variables, incoming, BING_DELIMITERS)
    const final = restoreRichTags(withVariables, form.tags, { richTag: 'c' })
    assert.ok(final.includes('<code>x</code>'), `最终还原应含 <code>x</code>：${final}`)
  })

  it('purifyRichHtml 开关不影响富文本分支的占位符保护', () => {
    for (const purifyRichHtml of [true, false]) {
      const { container, parts } = buildBingParagraph(
        '<p>Hello <code>x</code> world with enough words to translate here</p>',
      )
      const form = buildRichHtml({
        parts,
        container,
        delimiters: BING_DELIMITERS,
        richTag: 'c',
        purifyRichHtml,
        domPurifyAddTags: ADD_TAGS,
      })
      const incoming = escapePlainTranslation(form.html, {
        hasRichContent: true,
        domPurifyAddTags: ADD_TAGS,
      })
      assert.ok(incoming.includes('<c'), `purifyRichHtml=${purifyRichHtml} 占位符应保留`)
      assert.ok(
        restoreRichTags(incoming, form.tags, { richTag: 'c' }).includes('<code>x</code>'),
        `purifyRichHtml=${purifyRichHtml} 应能还原 <code>x</code>`,
      )
    }
  })
})

describe('方案 b —— 纯文本分支仍净化并转义', () => {
  it('`<script>alert(1)</script>` 被中性化（不再是可执行标签）、`<`/`>` 全转义', () => {
    const output = escapePlainTranslation('a <script>alert(1)</script> b < c', {
      hasRichContent: false,
      domPurifyAddTags: ADD_TAGS,
    })
    assert.ok(!output.includes('<script'), 'script 不再是可执行标签')
    assert.ok(output.includes('&lt;script&gt;'), '<script> 被转义成文本')
    assert.ok(output.includes('&lt;') && output.includes('&gt;'), '< > 被转义')
    assert.equal(output, 'a &lt;script&gt;alert(1)&lt;/script&gt; b &lt; c')
  })

  it('净化确实在该分支执行：DOMPurify 序列化把裸 `&` 规范化成 `&amp;`', () => {
    assert.equal(escapePlainTranslation('a & b', { hasRichContent: false }), 'a &amp; b')
  })

  it('Wre 规范化 + `<`/`>` 转义组合仍生效', () => {
    assert.equal(
      escapePlainTranslation('代码 CLASS=FOO>BAR</代码', { hasRichContent: false }),
      '代码 CLASS=FOO&gt;BAR&lt;/代码',
    )
  })
})

describe('方案 b —— 含文本的占位标签不被折叠（与短 CODE 路径不冲突）', () => {
  it('`Hello <c0>x</c0> world…` 的 tags 无 content、请求体零回归', () => {
    for (const purifyRichHtml of [true, false]) {
      const { container, parts } = buildBingParagraph(
        '<p>Hello <code>x</code> world with enough words to translate here</p>',
      )
      const form = buildRichHtml({
        parts,
        container,
        delimiters: BING_DELIMITERS,
        richTag: 'c',
        purifyRichHtml,
        domPurifyAddTags: ADD_TAGS,
      })
      assert.ok(
        form.tags.every((tag) => tag.content === undefined),
        '含文本的 <cN>x</cN> 不满足「紧邻空标签对」条件，不折叠',
      )
      assert.ok(
        form.tags.some((tag) => tag.tag === 'code'),
        '短 CODE 由 tags 编号还原',
      )
    }
  })
})
