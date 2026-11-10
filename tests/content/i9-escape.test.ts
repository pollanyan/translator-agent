/**
 * 原版 `I9()` @2253641 的译前 `<` / `>` 转义。
 *
 * 证据（v1.34.4 content_main.js）：
 *   let a = Object.keys(e.richVariables).length>0 || Object.keys(e.variables).length>0;
 *   !t.rule.encodeHtmlTag && !o && !a &&
 *     (e.targetText = e.targetText.replace(/</g,"&lt;").replace(/>/g,"&gt;"));
 *
 * `o` 由 `enableRenderHtmlTag`（出厂 false）等组合判定。
 * 本项目此前完全没做这一步，纯文本段落的译文经 `template.innerHTML`
 * 插入时，译文里的 `<` 会被当成标签起始并吞掉后续文本。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { escapePlainTranslation } from '../../src/content/rich-text.ts'

describe('I9() 译前转义', () => {
  it('纯文本段落：`<` / `>` 被转义', () => {
    assert.equal(
      escapePlainTranslation('当 a < b 且 c > d 时成立', { hasRichContent: false }),
      '当 a &lt; b 且 c &gt; d 时成立',
    )
  })

  it('不含尖括号时原样返回（零回归）', () => {
    assert.equal(
      escapePlainTranslation('整数类型为 int', { hasRichContent: false }),
      '整数类型为 int',
    )
  })

  it('富文本段落（有变量/标签）不转义，保护编号标签', () => {
    const html = '<span id=0>3.1.1. </span>Numbers<a id=1>¶</a>'
    assert.equal(escapePlainTranslation(html, { hasRichContent: true }), html)
  })

  it('encodeHtmlTag=true 时不转义', () => {
    assert.equal(
      escapePlainTranslation('a < b', { hasRichContent: false, encodeHtmlTag: true }),
      'a < b',
    )
  })

  it('enableRenderHtmlTag=true 时不转义', () => {
    assert.equal(
      escapePlainTranslation('<b>x</b>', { hasRichContent: false, enableRenderHtmlTag: true }),
      '<b>x</b>',
    )
  })

  it('已实体化的内容不重复转义', () => {
    assert.equal(
      escapePlainTranslation('a &lt; b', { hasRichContent: false }),
      'a &lt; b',
    )
  })
})
