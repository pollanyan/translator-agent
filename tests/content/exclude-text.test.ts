/**
 * `excludeRegexps` 文本保护的单元测试。
 *
 * 对照证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main-entry-auto/
 *   `mee()`（mK_2.js:10871-10915，调用点 :23910）
 *   `NC`（PL_2.js:11-27）= 内置「秘密正则」
 *   `HV()`（jV.js:39-41）= 变量值的 `<`/`>` 实体转义
 *
 * 参见 docs/delivery/DESIGN.md §12.4.0k、ALIGNMENT F-077。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  applyExcludeRegexps,
  DEFAULT_SECRET_REGEXPS,
  restoreRichVariables,
} from '../../src/content/rich-text.ts'

/** 出厂 `generalRule.excludeRegexps`（逐字抄 recovery 原厂配置）。 */
const FACTORY_EXCLUDE_REGEXPS = [
  '(&lt;\\/?[a-zA-Z0-9]+(?:[^&gt;]*?)&gt;)',
  '(^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})',
  '(<canvas>)',
]

describe('applyExcludeRegexps（原版 mee）', () => {
  it('段首邮箱 → 占位符 + 变量表存原文', () => {
    const result = applyExcludeRegexps({
      text: 'user@example.com 请联系我们',
      excludeRegexps: FACTORY_EXCLUDE_REGEXPS,
      delimiters: ['{', '}'],
    })
    assert.equal(result.text, '{1001} 请联系我们')
    assert.equal(result.variables.length, 1)
    assert.equal(result.variables[0].id, 1001)
    assert.equal(result.variables[0].html, 'user@example.com')
  })

  it('占位符 id 从 1001 起（避开富文本变量的 0…n）', () => {
    const result = applyExcludeRegexps({
      text: 'a@b.com and c@d.com',
      excludeRegexps: ['(^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})'],
      delimiters: ['{', '}'],
    })
    // 段首锚点只命中第一处 ⇒ 只有 1001
    assert.equal(result.variables.length, 1)
    assert.equal(result.variables[0].id, 1001)
  })

  it('变量值做 < > 实体转义（原版 HV）', () => {
    const result = applyExcludeRegexps({
      text: '前面 <canvas> 后面',
      excludeRegexps: ['(<canvas>)'],
      delimiters: ['{', '}'],
    })
    assert.equal(result.text, '前面 {1001} 后面')
    assert.equal(result.variables[0].html, '&lt;canvas&gt;')
  })

  it('出厂的标签正则只匹配实体形态（忠实原版出厂值）', () => {
    const escaped = applyExcludeRegexps({
      text: '示例 &lt;div&gt; 结束',
      excludeRegexps: FACTORY_EXCLUDE_REGEXPS,
      delimiters: ['{', '}'],
    })
    assert.equal(escaped.text, '示例 {1001} 结束')

    const raw = applyExcludeRegexps({
      text: '示例 <div> 结束',
      excludeRegexps: FACTORY_EXCLUDE_REGEXPS,
      delimiters: ['{', '}'],
    })
    assert.equal(raw.text, '示例 <div> 结束')
  })

  it('内置秘密正则：整串邮箱 / 11 位数字 / 千分位数字都被保护', () => {
    const email = applyExcludeRegexps({
      text: 'user@example.com',
      excludeRegexps: [],
      delimiters: ['{', '}'],
    })
    assert.equal(email.text, '{1001}')
    assert.equal(email.onlyPlaceholder, true)

    const phone = applyExcludeRegexps({
      text: '13800138000',
      excludeRegexps: [],
      delimiters: ['{', '}'],
    })
    assert.equal(phone.text, '{1001}')

    const grouped = applyExcludeRegexps({
      text: '1,234,567',
      excludeRegexps: [],
      delimiters: ['{', '}'],
    })
    assert.equal(grouped.text, '{1001}')
  })

  it('不是整串时秘密正则不命中', () => {
    const result = applyExcludeRegexps({
      text: '拨打 13800138000 咨询',
      excludeRegexps: [],
      delimiters: ['{', '}'],
    })
    assert.equal(result.text, '拨打 13800138000 咨询')
    assert.equal(result.variables.length, 0)
  })

  it('onlyPlaceholder：去掉占位符后只剩空白', () => {
    const only = applyExcludeRegexps({
      text: 'user@example.com',
      excludeRegexps: FACTORY_EXCLUDE_REGEXPS,
      delimiters: ['{', '}'],
    })
    assert.equal(only.onlyPlaceholder, true)

    const mixed = applyExcludeRegexps({
      text: 'user@example.com 谢谢',
      excludeRegexps: FACTORY_EXCLUDE_REGEXPS,
      delimiters: ['{', '}'],
    })
    assert.equal(mixed.onlyPlaceholder, false)
  })

  it('译文回来后能还原成原文', () => {
    const result = applyExcludeRegexps({
      text: 'user@example.com 请联系我们',
      excludeRegexps: FACTORY_EXCLUDE_REGEXPS,
      delimiters: ['{', '}'],
    })
    const restored = restoreRichVariables(result.variables, '译文 {1001} 请联系我们', ['{', '}'])
    assert.equal(restored, '译文 user@example.com 请联系我们')
  })

  it('Bing 的标签形态分隔符也适用', () => {
    const result = applyExcludeRegexps({
      text: 'user@example.com hi',
      excludeRegexps: FACTORY_EXCLUDE_REGEXPS,
      delimiters: ['<code>', '</code>', 'b'],
    })
    assert.equal(result.text, '<b1001></b1001> hi')
  })

  it('内置秘密正则是三条（原版 NC）', () => {
    assert.equal(DEFAULT_SECRET_REGEXPS.length, 3)
    assert.match(DEFAULT_SECRET_REGEXPS[0].include, /@/)
  })
})
