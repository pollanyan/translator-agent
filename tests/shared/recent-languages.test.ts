/**
 * 「最近使用的语言」持久化与排序（ALIGNMENT D-028）。
 *
 * 原版证据：
 * - `vY()` / `Y7e()`：置顶 + 去重 + 截断 10，`auto`/`placeholder` 不动
 *   （`popup/popup.js:55262`、`options/entry.js:9890`）；
 * - 存储键 `recentUsedLanguages` / `recentUsedSourceLanguages` /
 *   `recentUsedTargetLanguages` / `recentUsedInterfaceLanguages`
 *   （`options/nn.js:19-23`，popup 与设置页共用）；
 * - 排序里最近使用段的规则（`RE()`/`Xl()` 的 `d` 段）：
 *   在候选里、不是 auto/placeholder、不在优先段里，且受 `recentLanguageLimit` 限制
 *   （`popup/popup.js:55281-55320`、`options/entry.js:36977`）。
 */

import { strict as assert } from 'node:assert'
import { test } from 'node:test'

import {
  promoteRecentLanguage,
  RECENT_LANGUAGE_KEYS,
  RECENT_LANGUAGE_LIMIT,
} from '../../src/shared/recent-languages.ts'
import { orderLanguages } from '../../src/shared/languages.ts'

test('RECENT_LANGUAGE_KEYS 与原版 nn.js:19-23 一致', () => {
  assert.equal(RECENT_LANGUAGE_KEYS.default, 'recentUsedLanguages')
  assert.equal(RECENT_LANGUAGE_KEYS.source, 'recentUsedSourceLanguages')
  assert.equal(RECENT_LANGUAGE_KEYS.target, 'recentUsedTargetLanguages')
  assert.equal(RECENT_LANGUAGE_KEYS.interface, 'recentUsedInterfaceLanguages')
})

test('promoteRecentLanguage：新语言置顶（原版 vY）', () => {
  assert.deepEqual(promoteRecentLanguage(['zh-CN', 'en'], 'ja'), ['ja', 'zh-CN', 'en'])
})

test('promoteRecentLanguage：去重（原版 vY 的 filter(o => o !== t)）', () => {
  assert.deepEqual(promoteRecentLanguage(['zh-CN', 'en', 'zh-CN'], 'zh-CN'), ['zh-CN', 'en'])
})

test('promoteRecentLanguage：auto / placeholder 不改列表（原版 vY 的提前返回）', () => {
  assert.deepEqual(promoteRecentLanguage(['zh-CN', 'en'], 'auto'), ['zh-CN', 'en'])
  assert.deepEqual(promoteRecentLanguage(['zh-CN', 'en'], 'placeholder'), ['zh-CN', 'en'])
})

test('promoteRecentLanguage：截断到 10 条（原版 vY 的 n = 10）', () => {
  const list = Array.from({ length: 12 }, (_, i) => `l${i}`)
  const next = promoteRecentLanguage(list, 'new')
  assert.equal(next.length, RECENT_LANGUAGE_LIMIT)
  assert.equal(next[0], 'new')
})

test('orderLanguages：最近使用排在优先段之后、其余之前', () => {
  const codes = ['auto', 'zh-CN', 'en', 'ja', 'ko', 'fr', 'de', 'es', 'ru', 'pt', 'it', 'ar']
  const ordered = orderLanguages(codes, 'zh-CN', {
    priorityLanguages: ['auto', 'en'],
    recentLanguages: ['ja', 'ko'],
    recentLimit: 5,
  })
  assert.deepEqual(ordered.slice(0, 4), ['auto', 'en', 'ja', 'ko'])
})

test('orderLanguages：最近使用受 recentLanguageLimit 限制', () => {
  const codes = ['auto', 'zh-CN', 'en', 'ja', 'ko', 'fr', 'de', 'es', 'ru', 'pt', 'it', 'ar']
  const ordered = orderLanguages(codes, 'zh-CN', {
    priorityLanguages: ['auto', 'en'],
    recentLanguages: ['ja', 'ko', 'fr'],
    recentLimit: 2,
  })
  assert.deepEqual(ordered.slice(0, 4), ['auto', 'en', 'ja', 'ko'])
  assert.ok(!ordered.slice(0, 4).includes('fr'))
})

test('orderLanguages：最近使用里的 auto / placeholder / 不在候选中的码被忽略', () => {
  const codes = ['auto', 'zh-CN', 'en', 'ja', 'ko', 'fr', 'de', 'es', 'ru', 'pt', 'it', 'ar']
  const ordered = orderLanguages(codes, 'zh-CN', {
    priorityLanguages: ['auto', 'en'],
    recentLanguages: ['auto', 'placeholder', 'xx-YY', 'ja'],
    recentLimit: 5,
  })
  assert.deepEqual(ordered.slice(0, 3), ['auto', 'en', 'ja'])
  assert.ok(!ordered.includes('xx-YY'))
  assert.ok(!ordered.includes('placeholder'))
})
