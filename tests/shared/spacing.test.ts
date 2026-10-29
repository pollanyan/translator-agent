/**
 * 译文里的中英空格（DESIGN §4.8）。
 *
 * 证据：recovery/wakaru-unpack/content_main/mK_2.js:10204（`Mb`）、
 *       mK_2.js:10242（`UNe`）
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { insertCjkSpacing } from '../../src/shared/spacing.ts'

describe('insertCjkSpacing', () => {
  it('拉丁/数字 与中文之间插空格', () => {
    assert.equal(insertCjkSpacing('IPA转录', 'zh-CN', false), 'IPA 转录')
    assert.equal(insertCjkSpacing('2001年1月15日', 'zh-CN', false), '2001 年 1 月 15 日')
    assert.equal(insertCjkSpacing('Claude开发者平台', 'zh-CN', false), 'Claude 开发者平台')
  })

  it('纯中文 / 纯拉丁不变', () => {
    assert.equal(insertCjkSpacing('维基百科', 'zh-CN', false), '维基百科')
    assert.equal(insertCjkSpacing('Wikipedia', 'zh-CN', false), 'Wikipedia')
  })

  it('非富文本：无条件做正则插空格', () => {
    // 目标语言不是中文也照插（原版 `if (!n) return i(e)`）
    assert.equal(insertCjkSpacing('IPA转录', 'en', false), 'IPA 转录')
  })

  it('富文本：目标语言不是中文 → 原样返回', () => {
    assert.equal(insertCjkSpacing('IPA转录', 'en', true), 'IPA转录')
    assert.equal(insertCjkSpacing('IPA转录', 'ja', true), 'IPA转录')
  })

  it('富文本：译文里没有拉丁字母 → 原样返回', () => {
    assert.equal(insertCjkSpacing('维基百科', 'zh-CN', true), '维基百科')
  })

  it('富文本：标签边界按中英判断插空格', () => {
    // 前一段以中文结尾、后一段不是中文开头 → 空格加在**前一段末尾**
    // （即闭合标签之前，原版 `Mb` 的行为）
    assert.equal(
      insertCjkSpacing('<span>中文</span>Wikipedia', 'zh-CN', true),
      '<span>中文 </span>Wikipedia',
    )
    // 前一段不是中文结尾、后一段以中文开头 → 空格加在**后一段开头**
    assert.equal(
      insertCjkSpacing('<b>Wiki</b>中文', 'zh-CN', true),
      '<b>Wiki</b> 中文',
    )
  })

  it('富文本：标签内的文本也做段内插空格', () => {
    assert.equal(
      insertCjkSpacing('<span>IPA转录</span>', 'zh-CN', true),
      '<span>IPA 转录</span>',
    )
  })
})
