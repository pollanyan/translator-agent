/**
 * AI 批量策略（原版 `generalRule.aiBatchPolicy`）纯函数单测。
 *
 * 证据：`default_config.json` → `generalRule.aiBatchPolicy`；原版 `Vw()` / `yj()`、
 * `Bfe()` / `Ofe()` / `Fg()`、`Pie()` / `Die()`。
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  AI_BATCH_SAME_TEXT_DEFAULT_IGNORED_LANGUAGE_PAIRS,
  AI_BATCH_SAME_TEXT_DEFAULT_MIN_CHARACTERS,
  isSameTextFallbackActive,
  isSameTextIgnoredLanguagePair,
  isSameTextResult,
  normalizeAiBatchPolicy,
} from '../../src/shared/ai-batch-policy.ts'

describe('normalizeAiBatchPolicy（原版 Vw() / yj()）', () => {
  it('空输入/非法值走兜底（false / 4 / 出厂默认语言对 / false）', () => {
    assert.deepEqual(normalizeAiBatchPolicy(undefined), {
      sameTextFallback: false,
      sameTextMinCharacters: AI_BATCH_SAME_TEXT_DEFAULT_MIN_CHARACTERS,
      sameTextIgnoredLanguagePairs: [...AI_BATCH_SAME_TEXT_DEFAULT_IGNORED_LANGUAGE_PAIRS],
      enableArticleTerminology: false,
    })
    assert.equal(AI_BATCH_SAME_TEXT_DEFAULT_MIN_CHARACTERS, 4)
    assert.deepEqual(
      normalizeAiBatchPolicy({
        sameTextFallback: 'yes',
        sameTextMinCharacters: 0,
        sameTextIgnoredLanguagePairs: ['ok', 3, null, 'also'],
        enableArticleTerminology: 1,
      }),
      {
        sameTextFallback: false,
        sameTextMinCharacters: 4,
        sameTextIgnoredLanguagePairs: ['ok', 'also'],
        enableArticleTerminology: false,
      },
    )
  })

  it('sameTextMinCharacters 向下取整；NaN/小于 1 回退 4', () => {
    assert.equal(normalizeAiBatchPolicy({ sameTextMinCharacters: 7.9 }).sameTextMinCharacters, 7)
    assert.equal(normalizeAiBatchPolicy({ sameTextMinCharacters: 1 }).sameTextMinCharacters, 1)
    assert.equal(normalizeAiBatchPolicy({ sameTextMinCharacters: '5' }).sameTextMinCharacters, 5)
    assert.equal(
      normalizeAiBatchPolicy({ sameTextMinCharacters: Number.NaN }).sameTextMinCharacters,
      4,
    )
    assert.equal(normalizeAiBatchPolicy({ sameTextMinCharacters: 0.5 }).sameTextMinCharacters, 4)
  })

  it('四个开关/默认数组逐项保留', () => {
    assert.deepEqual(
      normalizeAiBatchPolicy({
        sameTextFallback: true,
        sameTextMinCharacters: 2,
        sameTextIgnoredLanguagePairs: ['fr2de'],
        enableArticleTerminology: true,
      }),
      {
        sameTextFallback: true,
        sameTextMinCharacters: 2,
        sameTextIgnoredLanguagePairs: ['fr2de'],
        enableArticleTerminology: true,
      },
    )
    assert.deepEqual(AI_BATCH_SAME_TEXT_DEFAULT_IGNORED_LANGUAGE_PAIRS, [
      'en2auto',
      'zh-CN2zh-TW',
      'zh-TW2zh-CN',
    ])
  })
})

describe('isSameTextIgnoredLanguagePair / isSameTextFallbackActive（原版 Bfe / Ofe）', () => {
  const base = {
    sameTextFallback: true,
    sameTextIgnoredLanguagePairs: [...AI_BATCH_SAME_TEXT_DEFAULT_IGNORED_LANGUAGE_PAIRS],
  }

  it('同语言码豁免（原版 Fg(ignoreZhCNandZhTW:false)）', () => {
    assert.equal(isSameTextIgnoredLanguagePair(base, 'en', 'en'), true)
    assert.equal(isSameTextIgnoredLanguagePair(base, 'zh', 'zh-CN'), true)
    assert.equal(isSameTextIgnoredLanguagePair(base, 'zh-TW', 'zh-TW'), true)
    assert.equal(isSameTextFallbackActive(base, 'fr', 'fr'), false)
  })

  it('出厂豁免语言对：en2auto / zh-CN2zh-TW / zh-TW2zh-CN', () => {
    assert.equal(isSameTextIgnoredLanguagePair(base, 'en', 'auto'), true)
    assert.equal(isSameTextIgnoredLanguagePair(base, 'zh-CN', 'zh-TW'), true)
    assert.equal(isSameTextIgnoredLanguagePair(base, 'zh-TW', 'zh-CN'), true)
    assert.equal(isSameTextIgnoredLanguagePair(base, 'zh-TW', 'zh-CN'), true)
  })

  it('非豁免语言对且开关打开 ⇒ 启用同文回退', () => {
    assert.equal(isSameTextIgnoredLanguagePair(base, 'en', 'ja'), false)
    assert.equal(isSameTextFallbackActive(base, 'en', 'ja'), true)
  })

  it('sameTextFallback=false ⇒ 恒不启用（即使语言对非豁免）', () => {
    assert.equal(
      isSameTextFallbackActive(
        { sameTextFallback: false, sameTextIgnoredLanguagePairs: [] },
        'en',
        'ja',
      ),
      false,
    )
  })
})

describe('isSameTextResult（原版 Pie / Die）', () => {
  it('trim + 小写比较且原文长度达标才算同文', () => {
    assert.equal(isSameTextResult('  Hello  ', ' hello ', 4), true)
    assert.equal(isSameTextResult('Hello', '你好', 4), false)
    assert.equal(isSameTextResult('Hi', 'hi', 4), false, '不足 minCharacters 不算')
    assert.equal(isSameTextResult('Hi!!', 'hi!!', 4), true, '长度按原文 trim 后计算')
  })

  it('undefined 阈值 ⇒ 恒 false（原版未传 sameTextMinCharacters）', () => {
    assert.equal(isSameTextResult('Hello', 'Hello', undefined), false)
  })
})
