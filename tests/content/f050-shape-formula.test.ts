/**
 * F-050：原版形态判据（`I9()`）的输入口径接线测试。
 *
 * 原版 `I9(e, t)`（`entry.js:18053`、判据 `18090-18096`）：
 * ```js
 * let e_text = e.text;
 * let length   = e_text.split(" ").length;
 * let length_1 = e_text.split("\n").length;
 * if (length <= rule.blockMinWordCount
 *     && e_text.length <= rule.blockMinTextCount
 *     && length_1 < 2) { inline = true; }
 * if (e.display?.includes("flex")) { inline = true; }
 * ```
 *
 * `e.text` = `t1()` 的 **text 字段**（`entry.js:17995-18022`）：
 * - 变量部件 `f += \`${w}${v.text.trim()}${A}\`` ⇒ **`<cN>` 占位符计入长度**；
 * - 文本部件 `f += v.text` ⇒ 已是折叠后的纯文本（**不含标签**）。
 *
 * F-045 定案：模型「保留 `<cN>`、去掉其它标签」逐样本复现原版形态
 * （342/343 = 99.7%）。
 *
 * 取证：`docs/process/ALIGNMENT-ORIGINAL.md` F-040 / F-044 / F-045。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { JSDOM } from 'jsdom'

import {
  buildRichText,
  isInlineByOriginalText,
  originalShapeText,
} from '../../src/content/rich-text.ts'
import type { ParagraphPart } from '../../src/content/scanner.ts'

const BLOCK_MIN_WORD_COUNT = 4
const BLOCK_MIN_TEXT_COUNT = 24

function makeDoc(html: string): Document {
  const dom = new JSDOM(`<!doctype html><html><body>${html}</body></html>`, {
    pretendToBeVisual: true,
  })
  globalThis.document = dom.window.document
  globalThis.Node = dom.window.Node
  globalThis.Element = dom.window.Element
  globalThis.HTMLElement = dom.window.HTMLElement
  return dom.window.document
}

function partsOf(html: string): ParagraphPart[] {
  const doc = makeDoc(html)
  const parts: ParagraphPart[] = []
  const walk = (node: Node): void => {
    if (node.nodeType === 3) {
      const text = node as Text
      if ((text.nodeValue ?? '').trim()) parts.push({ type: 'text', node: text })
      return
    }
    if (node.nodeType !== 1) return
    const element = node as Element
    if (element.tagName === 'IMG' || element.tagName === 'CODE') {
      parts.push({ type: 'element', element })
      return
    }
    for (const child of Array.from(node.childNodes)) walk(child)
  }
  walk(doc.body)
  return parts
}

describe('F-050 形态判据公式（原版 I9() / t1() 的 text 字段）', () => {
  it('三条件：词数 ≤ 4 且字符数 ≤ 24 且行数 < 2 ⇒ 行内', () => {
    assert.equal(
      isInlineByOriginalText('Numbers', BLOCK_MIN_WORD_COUNT, BLOCK_MIN_TEXT_COUNT),
      true,
    )
    // 字符数超 24 ⇒ 块级
    assert.equal(
      isInlineByOriginalText(
        'This is a fairly long single line of text over twenty four chars',
        BLOCK_MIN_WORD_COUNT,
        BLOCK_MIN_TEXT_COUNT,
      ),
      false,
    )
    // 词数超 4 ⇒ 块级
    assert.equal(
      isInlineByOriginalText('one two three four five', BLOCK_MIN_WORD_COUNT, BLOCK_MIN_TEXT_COUNT),
      false,
    )
    // 换行 ⇒ 行数 ≥ 2 ⇒ 块级
    assert.equal(
      isInlineByOriginalText('one\ntwo', BLOCK_MIN_WORD_COUNT, BLOCK_MIN_TEXT_COUNT),
      false,
    )
  })

  it('变量占位符计入长度（F-045 模型 A）', () => {
    // 原版抓包逐字样本（F-045 表）：
    // '<c0>3.1.1. </c0>Numbers<c1>¶</c1>' = 33 字符 ⇒ 判 block
    const sent = '<c0>3.1.1. </c0>Numbers<c1>¶</c1>'
    assert.equal(sent.length, 33)
    assert.equal(
      isInlineByOriginalText(sent, BLOCK_MIN_WORD_COUNT, BLOCK_MIN_TEXT_COUNT),
      false,
      '含 <cN> 占位符的串超过 24 字符 ⇒ block',
    )
    // 去掉占位符后只有 14 字符 ⇒ 会误判 inline —— 这就是 F-045 的核心结论
    const stripped = '3.1.1. Numbers¶'
    assert.equal(
      isInlineByOriginalText(stripped, BLOCK_MIN_WORD_COUNT, BLOCK_MIN_TEXT_COUNT),
      true,
      '去掉占位符后判 inline —— 证明占位符必须计入',
    )
  })

  it('originalShapeText 输出含占位符，且等于 buildRichText 的 text', () => {
    const parts = partsOf('<span>Hello <code>x</code> world</span>')
    const delimiters = ['<', '>', 'c']
    const viaHelper = originalShapeText(parts, delimiters)
    const viaDirect = buildRichText({ parts, delimiters }).text
    assert.equal(viaHelper, viaDirect)
    assert.ok(viaHelper.includes('<c0>'), `应含变量占位符，实际：${viaHelper}`)
  })

  it('无占位符配置时退化为纯文本（原版同样无 token）', () => {
    const parts = partsOf('<span>Hello <code>x</code> world</span>')
    const text = originalShapeText(parts, [])
    assert.ok(!text.includes('<c0>'), '没有 delimiters ⇒ 不产生 token')
    assert.ok(text.includes('Hello'))
  })

  it('原版样本复现：Nupedia（超 24 字符 ⇒ block）', () => {
    // F-045 表：'<c0><c1>Nupedia</c1></c0><c2>&nbsp;</c2><c5></c5>'
    // ⇒ 含占位符后长度 > 24 ⇒ 原版判 block
    const sent = '<c0><c1>Nupedia</c1></c0><c2>&nbsp;</c2><c5></c5>'
    assert.ok(sent.length > BLOCK_MIN_TEXT_COUNT, `实际长度 ${sent.length}`)
    assert.equal(isInlineByOriginalText(sent, BLOCK_MIN_WORD_COUNT, BLOCK_MIN_TEXT_COUNT), false)
    // 对照：去掉占位符只剩 'Nupedia&nbsp;' ⇒ 会误判 inline
    assert.equal(
      isInlineByOriginalText('Nupedia&nbsp;', BLOCK_MIN_WORD_COUNT, BLOCK_MIN_TEXT_COUNT),
      true,
      '去掉占位符后判 inline —— 证明占位符必须计入',
    )
  })
})
