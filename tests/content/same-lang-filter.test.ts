/**
 * 逐段同语言判定（复刻原版 `s2()`，`all-functions.js:10277`）。
 *
 * 覆盖两个判据：
 * 1. 同语言跳过（比较语言 `y` 与目标语言相同）；
 * 2. 排除语言跳过（`y` 命中 `translationLanguagePattern.excludeMatches`），
 *    以及**client 语言特判**（用户显式指定源语言时用 client 语言比较）。
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { resolveSameLangCheckLang, shouldSkipSegment } from '../../src/content/same-lang-filter.ts'

const base = {
  detected: 'auto',
  requestFrom: 'auto',
  targetLanguage: 'zh-CN',
  ignoreZhCNandZhTW: false,
  excludedLanguages: [] as readonly string[],
}

describe('逐段同语言判定（原版 s2()）', () => {
  it('默认（源语言 auto）用检测结果比较', () => {
    assert.equal(resolveSameLangCheckLang('zh-CN', 'auto'), 'zh-CN')
    assert.equal(resolveSameLangCheckLang('auto', 'auto'), 'auto')
    // 目标语言 = zh-CN ⇒ 中文段跳过
    assert.equal(shouldSkipSegment({ ...base, detected: 'zh-CN' }), true)
    // 英文段照发
    assert.equal(shouldSkipSegment({ ...base, detected: 'en' }), false)
    assert.equal(shouldSkipSegment({ ...base, detected: 'ar' }), false)
  })

  it('client 语言特判：用户指定源语言且该段非中文 ⇒ 用 client 语言比较', () => {
    // 原版：`b !== "auto" && (y = p.startsWith("zh") ? p : b)`
    assert.equal(resolveSameLangCheckLang('auto', 'en'), 'en')
    assert.equal(resolveSameLangCheckLang('en', 'fr'), 'fr')
    assert.equal(resolveSameLangCheckLang('fr', 'en'), 'en')
    // 中文段仍用检测结果（原版 `p.startsWith("zh") ? p : b`）
    assert.equal(resolveSameLangCheckLang('zh-CN', 'en'), 'zh-CN')
  })

  it('client 特判的典型效果：源语言 = 目标语言时，未识别的段落不送翻译', () => {
    const params = { ...base, requestFrom: 'en', targetLanguage: 'en' }
    // 检测不出来（auto）⇒ 用 client 语言 'en' ⇒ 与目标相同 ⇒ 跳过
    assert.equal(shouldSkipSegment(params), true)
    // 不带特判时（对照）：'auto' ≠ 'en' ⇒ 会白跑一次翻译
    assert.equal(shouldSkipSegment({ ...params, requestFrom: 'auto' }), false)
  })

  it('排除语言命中 ⇒ 跳过（与目标语言无关）', () => {
    const params = { ...base, detected: 'ja', excludedLanguages: ['ja'] }
    assert.equal(shouldSkipSegment(params), true)
    // 排除语言不是该段语言 ⇒ 照发
    assert.equal(shouldSkipSegment({ ...base, detected: 'en', excludedLanguages: ['ja'] }), false)
  })

  it('排除语言判定同样走 client 特判', () => {
    // 检测不出来 + 用户指定源语言 ja ⇒ 比较语言是 ja ⇒ 命中排除列表
    assert.equal(
      shouldSkipSegment({
        ...base,
        detected: 'auto',
        requestFrom: 'ja',
        excludedLanguages: ['ja'],
      }),
      true,
    )
  })

  it('`ignoreZhCNandZhTW` 打开时 zh-* 之间也算同语言', () => {
    assert.equal(
      shouldSkipSegment({
        ...base,
        detected: 'zh-CN',
        targetLanguage: 'zh-TW',
        ignoreZhCNandZhTW: true,
      }),
      true,
    )
    assert.equal(
      shouldSkipSegment({
        ...base,
        detected: 'zh-CN',
        targetLanguage: 'zh-TW',
        ignoreZhCNandZhTW: false,
      }),
      false,
    )
  })
})
