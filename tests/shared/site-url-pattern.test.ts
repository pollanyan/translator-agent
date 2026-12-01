/**
 * 「总是翻译此网站 / 从不翻译此网站」的网址模式语义
 * （原版顶层配置 `translationUrlPattern`）。
 *
 * 原版证据见 `src/shared/site-url-pattern.ts` 头部逐字引用。
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  applySiteUrlPatternMode,
  isAlwaysTranslateUrl,
  isNeverTranslateUrl,
  normalizeUrlPatternLists,
  resolveSourceLanguageForUrl,
  resolveTranslationMode,
  resolveTranslationModeForLanguage,
  resolveTranslationModeForUrl,
} from '../../src/shared/site-url-pattern.ts'

test('normalizeUrlPatternLists：规整任意形状（对齐原版配置读取）', () => {
  assert.deepEqual(normalizeUrlPatternLists(undefined), { matches: [], excludeMatches: [] })
  assert.deepEqual(normalizeUrlPatternLists({ matches: ['a.com'], excludeMatches: 'b.com' }), {
    matches: ['a.com'],
    excludeMatches: ['b.com'],
  })
  assert.deepEqual(normalizeUrlPatternLists({ matches: [1, 'a.com', ''] }), {
    matches: ['a.com'],
    excludeMatches: [],
  })
})

test('isAlwaysTranslateUrl：命中 matches 且未命中 excludeMatches 才为真（原版 hk()）', () => {
  const pattern = { matches: ['example.com'], excludeMatches: [] }
  assert.equal(isAlwaysTranslateUrl('https://example.com/article', pattern), true)
  assert.equal(isAlwaysTranslateUrl('https://other.com/article', pattern), false)
  assert.equal(
    isAlwaysTranslateUrl('https://example.com/article', {
      matches: ['example.com'],
      excludeMatches: ['example.com'],
    }),
    false,
  )
})

test('isAlwaysTranslateUrl：非 http(s) 网址一律为假', () => {
  assert.equal(isAlwaysTranslateUrl('about:blank', { matches: ['*'] }), false)
  assert.equal(isAlwaysTranslateUrl('', { matches: ['*'] }), false)
})

test('isNeverTranslateUrl：命中 excludeMatches 即为真（原版 Dot()）', () => {
  assert.equal(
    isNeverTranslateUrl('https://example.com/x', { excludeMatches: ['example.com'] }),
    true,
  )
  assert.equal(
    isNeverTranslateUrl('https://other.com/x', { excludeMatches: ['example.com'] }),
    false,
  )
  assert.equal(isNeverTranslateUrl('https://example.com/x', { excludeMatches: [] }), false)
})

test('applySiteUrlPatternMode：always 把 hostname 加进 matches 并清掉 excludeMatches 命中项', () => {
  const current = { matches: ['other.com'], excludeMatches: ['example.com'] }
  const next = applySiteUrlPatternMode(current, 'https://example.com/a', 'always')
  assert.deepEqual(next.matches, ['other.com', 'example.com'])
  assert.deepEqual(next.excludeMatches, [])
})

test('applySiteUrlPatternMode：never 把 hostname 加进 excludeMatches 并清掉 matches 命中项', () => {
  const current = { matches: ['example.com'], excludeMatches: ['other.com'] }
  const next = applySiteUrlPatternMode(current, 'https://example.com/a', 'never')
  assert.deepEqual(next.matches, [])
  assert.deepEqual(next.excludeMatches, ['other.com', 'example.com'])
})

test('applySiteUrlPatternMode：跟随全局只清命中项、不追加 hostname', () => {
  const current = { matches: ['example.com'], excludeMatches: ['example.com'] }
  const next = applySiteUrlPatternMode(current, 'https://example.com/a', 'default')
  assert.deepEqual(next.matches, [])
  assert.deepEqual(next.excludeMatches, [])
})

test('applySiteUrlPatternMode：追加去重（hostname 已在列表里不重复）', () => {
  const current = { matches: ['example.com'], excludeMatches: [] }
  const next = applySiteUrlPatternMode(current, 'https://example.com/a', 'always')
  assert.deepEqual(next.matches, ['example.com'])
})

test('resolveSourceLanguageForUrl：命中网址模式 ⇒ 取该语言码（原版 Lr()）', () => {
  const pattern = {
    'zh-CN': { matches: ['zh.example.com'] },
    en: { matches: ['en.example.com', '*.en.example.org'] },
  }
  assert.equal(resolveSourceLanguageForUrl('https://zh.example.com/a', pattern), 'zh-CN')
  assert.equal(resolveSourceLanguageForUrl('https://en.example.com/a', pattern), 'en')
  assert.equal(resolveSourceLanguageForUrl('https://sub.en.example.org/a', pattern), 'en')
  assert.equal(resolveSourceLanguageForUrl('https://other.example.com/a', pattern), 'auto')
  assert.equal(resolveSourceLanguageForUrl('https://other.example.com/a', undefined), 'auto')
  assert.equal(resolveSourceLanguageForUrl('about:blank', pattern), 'auto')
})

test('resolveSourceLanguageForUrl：多个语言命中同一个网址 ⇒ 取模式归属的那个语言', () => {
  const pattern = {
    'zh-CN': { matches: ['example.com'] },
    ja: { matches: ['example.com'] },
  }
  // 原版 `O[ge] = re` ⇒ 后写入的同名模式覆盖先写入的
  assert.equal(resolveSourceLanguageForUrl('https://example.com/', pattern), 'ja')
})

test('resolveTranslationModeForUrl：translationMatches 优先于 dualMatches（原版 See()）', () => {
  const pattern = {
    dualMatches: ['dual.example.com'],
    translationMatches: ['only.example.com'],
  }
  assert.equal(
    resolveTranslationModeForUrl('https://only.example.com/', pattern, 'dual'),
    'translation',
  )
  assert.equal(
    resolveTranslationModeForUrl('https://dual.example.com/', pattern, 'translation'),
    'dual',
  )
  // 都没命中 ⇒ 保留当前模式
  assert.equal(resolveTranslationModeForUrl('https://other.example.com/', pattern, 'dual'), 'dual')
  assert.equal(
    resolveTranslationModeForUrl('https://other.example.com/', pattern, 'translation'),
    'translation',
  )
  assert.equal(
    resolveTranslationModeForUrl('https://other.example.com/', undefined, 'dual'),
    'dual',
  )
  assert.equal(resolveTranslationModeForUrl('about:blank', pattern, 'dual'), 'dual')
})

/**
 * 按**语言**覆写翻译模式（原版顶层 `translationModeLanguagePattern`）。
 *
 * 原版逐字：`recovery-v1.35.4-unpack/wakaru-unpack/content_main/Tte_2.js:8668-8700`
 * （`Hoe()` + `VGe()`）；`options_v2/$ee.js:7277-7291` 是同款 `xie()`。
 */
test('resolveTranslationModeForLanguage：translationMatches 与语言对推导（原版 Hoe/VGe）', () => {
  const pattern = {
    dualMatches: ['fr'],
    translationMatches: ['de'],
  }
  // 用户配的「仅译文语言」
  assert.equal(resolveTranslationModeForLanguage('de', pattern, [], 'zh-CN'), 'translation')
  assert.equal(resolveTranslationModeForLanguage('fr', pattern, [], 'zh-CN'), 'dual')
  // 语言对推导：`"zh-CN:zh-TW"` ⇒ 目标语言是 zh-TW 时，zh-CN 也算「仅译文」
  assert.equal(
    resolveTranslationModeForLanguage('zh-CN', pattern, ['zh-CN:zh-TW'], 'zh-TW'),
    'translation',
  )
  // 目标语言不匹配 ⇒ 不推导
  assert.equal(resolveTranslationModeForLanguage('zh-CN', pattern, ['zh-CN:zh-TW'], 'zh-CN'), null)
  // 源语言未知 ⇒ 不判定
  assert.equal(resolveTranslationModeForLanguage('auto', pattern, [], 'zh-CN'), null)
  assert.equal(resolveTranslationModeForLanguage('', pattern, [], 'zh-CN'), null)
})

test('resolveTranslationMode：网址规则优先于语言规则（原版 Hoe() 的判定顺序）', () => {
  const urlPattern = {
    dualMatches: ['dual.example.com'],
    translationMatches: ['only.example.com'],
  }
  const languagePattern = {
    dualMatches: ['fr'],
    translationMatches: ['de'],
  }
  // 网址 translationMatches ⇒ 仅译文
  assert.equal(
    resolveTranslationMode(
      'https://only.example.com/',
      'de',
      urlPattern,
      languagePattern,
      [],
      'zh-CN',
    ),
    'translation',
  )
  // 网址 dualMatches ⇒ 双语（**优先于**语言的 translation）
  assert.equal(
    resolveTranslationMode(
      'https://dual.example.com/',
      'de',
      urlPattern,
      languagePattern,
      [],
      'zh-CN',
    ),
    'dual',
  )
  // 网址没命中 ⇒ 看语言规则
  assert.equal(
    resolveTranslationMode(
      'https://other.example.com/',
      'de',
      urlPattern,
      languagePattern,
      [],
      'zh-CN',
    ),
    'translation',
  )
  assert.equal(
    resolveTranslationMode(
      'https://other.example.com/',
      'fr',
      urlPattern,
      languagePattern,
      [],
      'zh-CN',
    ),
    'dual',
  )
  // 都没命中 ⇒ null（调用方保留用户设定的模式）
  assert.equal(
    resolveTranslationMode(
      'https://other.example.com/',
      'es',
      urlPattern,
      languagePattern,
      [],
      'zh-CN',
    ),
    null,
  )
})
