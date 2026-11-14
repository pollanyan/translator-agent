/**
 * 文本工具测试。
 *
 * 对照证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/EP.js（实体反转义链）
 * 参见 docs/delivery/DESIGN.md §4.2。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  countLines,
  countWords,
  decodeGoogleEntities,
  matchesNoTranslate,
  shouldTranslate,
  splitBySeparator,
} from '../../src/shared/text.ts'

describe('decodeGoogleEntities', () => {
  it('还原基本实体', () => {
    assert.equal(decodeGoogleEntities('&lt;p&gt;'), '<p>')
    assert.equal(decodeGoogleEntities('&amp;'), '&')
    assert.equal(decodeGoogleEntities('&quot;x&quot;'), '"x"')
    assert.equal(decodeGoogleEntities('&#39;'), "'")
  })

  it('还原全角百分号编码的尖括号', () => {
    assert.equal(decodeGoogleEntities('％3Cp％3E'), '<p>')
  })

  it('还原数字实体', () => {
    assert.equal(decodeGoogleEntities('&#60;'), '<')
    assert.equal(decodeGoogleEntities('&#62;'), '>')
    assert.equal(decodeGoogleEntities('&#38;'), '&')
    assert.equal(decodeGoogleEntities('&#34;'), '"')
    assert.equal(decodeGoogleEntities('&#160;'), ' ')
  })

  it('&amp; 先解码，随后 &#38; 又解码（原版行为，照搬）', () => {
    // 原版 EP.js 的替换链顺序：&amp; → "&" 在前，&#38; → "&" 在后。
    // 因此 `&amp;#38;` 会被**二次解码**成 `&`。
    // 这是原版既有行为，复刻期零改进 —— 照搬，不修正。
    assert.equal(decodeGoogleEntities('&amp;#38;'), '&')
  })
})

describe('countWords / countLines', () => {
  it('按空格切分计词（与原版 split(" ") 一致）', () => {
    assert.equal(countWords('a b c'), 3)
    assert.equal(countWords('single'), 1)
    assert.equal(countWords(''), 1)
  })

  it('按换行切分计行', () => {
    assert.equal(countLines('a\nb'), 2)
    assert.equal(countLines('single'), 1)
  })
})

describe('matchesNoTranslate', () => {
  it('单字符不翻译', () => {
    assert.ok(matchesNoTranslate('a'))
    assert.ok(matchesNoTranslate('Z'))
  })

  it('省略号不翻译', () => {
    assert.ok(matchesNoTranslate('•••'))
  })

  it('正常句子要翻译', () => {
    assert.ok(!matchesNoTranslate('这是一段正常的中文文本'))
  })
})

describe('shouldTranslate', () => {
  it('短文本不翻译（minTextCount=2）', () => {
    assert.equal(shouldTranslate('a'), false)
    assert.equal(shouldTranslate('ab'), true)
  })

  it('空白文本不翻译', () => {
    assert.equal(shouldTranslate('   '), false)
  })

  it('命中排除规则不翻译', () => {
    assert.equal(shouldTranslate('•••'), false)
  })
})

describe('splitBySeparator', () => {
  it('按 %% 切分', () => {
    assert.deepEqual(splitBySeparator('A%%B%%C'), ['A', 'B', 'C'])
  })

  it('无分隔符时返回单元素', () => {
    assert.deepEqual(splitBySeparator('A'), ['A'])
  })
})
