/**
 * `<pre>` 连续空行压缩（原版 `aye()`，`entry.js:25177-25220`）。
 *
 * 为什么要给这段补测试：出厂 `isTransformPreTagNewLine = false`，
 * 但 **808 条站点规则里 30 条显式置 true** ⇒ 这是真实生效路径，
 * 此前本项目完全不读该字段（`verify:parity` 的 B 类缺口）。
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  PRE_NEWLINE_PLACEHOLDER,
  matchesLikePreSelectors,
  transformPreTagNewLines,
} from '../../src/content/pre-newline.ts'

/** 最小 `<pre>` 桩（jsdom 未安装 ⇒ 手写，只实现本模块用到的 API）。 */
function fakePre(innerHTML: string): HTMLElement & { imtRawHtml?: string } {
  const attrs = new Map<string, string>()
  const el = {
    innerHTML,
    dataset: {} as Record<string, string>,
    setAttribute: (k: string, v: string) => attrs.set(k, v),
    getAttribute: (k: string) => attrs.get(k) ?? null,
    matches: (sel: string) => sel === 'pre',
  } as unknown as HTMLElement & { imtRawHtml?: string }
  return el
}

describe('pre 空行压缩（原版 aye()）', () => {
  it('连续空行 ⇒ 压成占位符', () => {
    // ⚠️ 原版正则 `\n\r? *\n\r?` 每次只吃**两个**换行：
    //   3 个 \n ⇒ 占位符 + 剩余 1 个 \n；4 个 ⇒ 两个占位符。
    //   这是原版实测行为（`entry.js:25182`），照抄不改。
    const three = fakePre('a\n\n\nb')
    assert.equal(transformPreTagNewLines(three), true)
    assert.equal(three.innerHTML, `a${PRE_NEWLINE_PLACEHOLDER}\nb`)

    const four = fakePre('a\n\n\n\nb')
    transformPreTagNewLines(four)
    assert.equal(four.innerHTML, `a${PRE_NEWLINE_PLACEHOLDER}${PRE_NEWLINE_PLACEHOLDER}b`)

    const two = fakePre('a\n\nb')
    transformPreTagNewLines(two)
    assert.equal(two.innerHTML, `a${PRE_NEWLINE_PLACEHOLDER}b`)
  })

  it('单个换行 ⇒ 不动（只压「两个及以上」）', () => {
    const el = fakePre('a\nb')
    assert.equal(transformPreTagNewLines(el), false)
    assert.equal(el.innerHTML, 'a\nb')
  })

  it('&nbsp; 变体也压', () => {
    const el = fakePre('a\n&nbsp;\nb')
    assert.equal(transformPreTagNewLines(el), true)
    assert.ok(el.innerHTML.includes(PRE_NEWLINE_PLACEHOLDER))
  })

  it('首次处理时把原 HTML 存进 imtRawHtml + data-imt-pre（供还原）', () => {
    const el = fakePre('a\n\nb')
    transformPreTagNewLines(el)
    assert.equal(el.imtRawHtml, 'a\n\nb', '应保存原始 HTML')
    assert.equal(el.getAttribute('data-imt-pre'), '1')
  })

  it('重复调用不覆盖 imtRawHtml（还原点必须是最初的原文）', () => {
    const el = fakePre('a\n\nb')
    transformPreTagNewLines(el)
    const first = el.imtRawHtml
    transformPreTagNewLines(el)
    assert.equal(el.imtRawHtml, first, '第二次不应覆盖')
  })

  it('forceFormatPre：单个换行不改内容也会保存原 HTML 并打 data-imt-pre', () => {
    const el = fakePre('a\nb')
    assert.equal(transformPreTagNewLines(el, { forceFormatPre: true }), false)
    assert.equal(el.imtRawHtml, 'a\nb')
    assert.equal(el.getAttribute('data-imt-pre'), '1')
    assert.equal(el.innerHTML, 'a\nb')
  })

  it('matchesLikePreSelectors 命中 / 未命中 / 非法选择器不抛错', () => {
    const el = fakePre('x')
    assert.equal(matchesLikePreSelectors(el, ['pre']), true)
    assert.equal(matchesLikePreSelectors(el, ['div']), false)
    // 站点规则里可能有拼写错误的选择器 ⇒ 必须跳过而不是整页崩
    assert.equal(matchesLikePreSelectors(el, ['pre', '::bad::']), true)
    assert.equal(matchesLikePreSelectors(el, []), false)
  })
})
