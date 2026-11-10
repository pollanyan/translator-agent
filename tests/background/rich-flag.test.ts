/**
 * 服务层 `Mb()`（中英空格后处理）的 `isRichTranslate` 标志接线。
 *
 * 缺陷背景：原版 `mK_2.js:17591` 传的是 `translationInstance.isRichTranslate`
 * （`wc()` 按服务配置 + 站点规则 + 翻译模式算出的结果），而本项目此前用
 * 裸 `serviceConfig.enableRichTranslate`。站点规则把富文本关掉时两者不同，
 * 译文里标签边界的中英空格位置就会与原版不一致（措辞差异）。
 *
 * 修复：`TranslateRequest.rich` 由 background 的 `translate:with-service`
 * 用 `applySiteRules()` + `getServiceRichConfig()` 算出并传入服务层。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { getServiceRichConfig } from '../../src/background/services/registry.ts'
import { insertCjkSpacing } from '../../src/shared/spacing.ts'

const TAG_BOUNDARY = '<span>中文</span>Wikipedia'

describe('htmlForm 与裸 enableRichTranslate 的区别', () => {
  it('免费引擎默认：两者一致 ⇒ 对比矩阵零回归', () => {
    const google = getServiceRichConfig('google', 'dual')
    const bing = getServiceRichConfig('bing', 'translation')
    assert.ok(google && bing)
    assert.equal(google.htmlForm, true)
    assert.equal(bing.htmlForm, true)
    assert.equal(google.enableRichTranslate, true)
    // 旧实现用裸 enableRichTranslate === true，新实现用 htmlForm
    assert.equal(google.htmlForm, google.enableRichTranslate === true)
    assert.equal(bing.htmlForm, bing.enableRichTranslate === true)
  })

  it('站点规则关闭富文本：htmlForm=false，裸配置仍是 true', () => {
    const config = getServiceRichConfig('google', 'dual', false)
    assert.ok(config)
    assert.equal(config.htmlForm, false)
    assert.equal(config.enableRichTranslate, true)
    // 这条正是旧实现会选错分支的场景
    assert.notEqual(config.htmlForm, config.enableRichTranslate === true)
  })

  it('翻译模式分支：deepseek 双语关、仅译文开（原版 wc 的 dual/translation 覆盖）', () => {
    // openai / claude / gemini / deepl: enableRichTranslate 视服务而定，
    // 但都有 dualEnableRichTranslate=false + translationEnableRichTranslate=true
    const dual = getServiceRichConfig('openai', 'dual', true)
    const translation = getServiceRichConfig('openai', 'translation', true)
    assert.ok(dual && translation)
    assert.equal(dual.htmlForm, false)
    assert.equal(translation.htmlForm, true)
    // 裸配置恒为 false，两个模式都判错 ⇒ 正说明必须传 htmlForm
    const dualForm: boolean = dual.htmlForm
    const translationForm: boolean = translation.htmlForm
    assert.notEqual(dualForm, translationForm)
  })
})

describe('rich 标志确实改变 Mb() 的输出', () => {
  it('标签边界：rich=true 在闭合标签前补空格，rich=false 不补', () => {
    const rich = insertCjkSpacing(TAG_BOUNDARY, 'zh-CN', true)
    const plain = insertCjkSpacing(TAG_BOUNDARY, 'zh-CN', false)
    assert.equal(rich, '<span>中文 </span>Wikipedia')
    assert.equal(plain, TAG_BOUNDARY)
    assert.notEqual(rich, plain)
  })

  it('默认（无站点规则）仍走 rich=true 分支，与修复前一致', () => {
    const config = getServiceRichConfig('google', 'dual')
    assert.ok(config)
    assert.equal(
      insertCjkSpacing(TAG_BOUNDARY, 'zh-CN', config.htmlForm),
      '<span>中文 </span>Wikipedia',
    )
  })
})
