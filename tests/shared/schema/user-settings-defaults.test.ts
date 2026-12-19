/**
 * 用户设置的**出厂默认值**（ALIGNMENT D-019，2026-11-24 定案）。
 *
 * 证据：
 *   - 原版默认配置 `recovery-v1.34.4-unpack/wakaru-unpack/content_main/MG.js:71`
 *     → `translationArea: "main"`（出厂 `default_config.content.json` 里没有这个字段，
 *     运行时默认值就来自 `MG.js` 的这行覆盖）。
 *   - 原版 popup 的「翻译全部」开关 `popup.js:93736-93751`
 *     → `translationArea: he ? "body" : "main"`（默认 `he=false` ⇒ `"main"`）。
 *   - 对比采集两侧都跑**整页**命令（我们侧在 `tests/comparison/collect.ts`
 *     显式带 `area: 'body'`），所以默认值不再影响矩阵口径。
 */

import assert from 'node:assert/strict'
import { test } from 'node:test'

import { parseUserSettings } from '../../../src/shared/schema/user-settings.ts'

test('D-019：translationArea 出厂默认 = "main"（原版 MG.js:71）', () => {
  const { settings, diagnostics } = parseUserSettings({})
  assert.deepEqual(diagnostics, [])
  assert.equal(settings.translationArea, 'main')
})

test('D-019：显式传 "body" 时保持 "body"（用户主动选整页翻译）', () => {
  const { settings } = parseUserSettings({ translationArea: 'body' })
  assert.equal(settings.translationArea, 'body')
})

test('D-019：非法值回退默认 "main"', () => {
  const { settings, diagnostics } = parseUserSettings({ translationArea: 'nope' })
  assert.equal(settings.translationArea, 'main')
  assert.equal(diagnostics.length, 1)
})

test('D-219：immediateTranslationPattern 出厂默认与原版 default_config 一致', () => {
  const { settings, diagnostics } = parseUserSettings({})
  assert.deepEqual(diagnostics, [])
  assert.deepEqual(settings.immediateTranslationPattern, {
    matches: [],
    excludeMatches: [],
    selectorMatches: ["meta[property='al:ios:url'][content^='medium://']"],
    selectorExcludeMatches: [],
  })
})

test('D-219：translationStartMode 出厂 dynamic，可显式设 immediate', () => {
  assert.equal(parseUserSettings({}).settings.translationStartMode, 'dynamic')
  assert.equal(
    parseUserSettings({ translationStartMode: 'immediate' }).settings.translationStartMode,
    'immediate',
  )
})

test('D-239：generalRule.aiBatchPolicy 出厂默认对齐原版 default_config', () => {
  const { settings, diagnostics } = parseUserSettings({})
  assert.deepEqual(diagnostics, [])
  assert.deepEqual(settings.generalRule.aiBatchPolicy, {
    sameTextFallback: false,
    sameTextMinCharacters: 4,
    sameTextIgnoredLanguagePairs: ['en2auto', 'zh-CN2zh-TW', 'zh-TW2zh-CN'],
    enableArticleTerminology: false,
  })
})
