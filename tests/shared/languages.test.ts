/**
 * 语言码表 / 语言名 / 下拉排序（2026-11-23）。
 *
 * 证据：
 * - 标准语言码表 `ni`（128 个码）：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/Qi.js`
 *   （与 `options/Zi.js` 的 `mi`、`popup/popup.js:10005` 的 `Kr` 逐项一致）
 * - 语言名 6 套：`options/Zi.js` 的 `Xj`/`v1`/`T1`/`x1`/`S1`/`C1`
 * - 标签合成 `Ht()`：`options/nn.js:28-58`；popup 同名副本 `Xi()`：`popup/popup.js:55335`
 * - 下拉排序 `RE()`：`popup/popup.js:55281`；设置页同名副本 `Xl()`：`options/entry.js:36977`
 * - 语言码归一 `We()`：`content_main/jV.js:326-367`
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  LANGUAGES,
  STANDARD_LANGUAGE_CODES,
  languageLabel,
  languageName,
  orderLanguages,
} from '../../src/shared/languages.ts'
import { isSameTargetLang, normalizeLangCode } from '../../src/shared/lang.ts'

test('标准语言码表 = 原版 ni（128 个码，含 auto）', () => {
  assert.equal(STANDARD_LANGUAGE_CODES.length, 128)
  assert.equal(STANDARD_LANGUAGE_CODES[0], 'auto')
  assert.equal(LANGUAGES.length, 128)
  assert.equal(LANGUAGES[0]?.code, 'auto')
  // 原版码表里的几个代表项
  for (const code of ['zh-CN', 'zh-TW', 'zh-HK', 'en', 'ja', 'ko', 'yue', 'ur-roman', 'sw']) {
    assert.ok(STANDARD_LANGUAGE_CODES.includes(code), `缺语言码 ${code}`)
  }
})

test('languageLabel 复刻 Ht()：界面语言名 + 追加原生名', () => {
  // 简体中文界面
  assert.equal(languageLabel('de', 'zh-CN'), '德语 (Deutsch)')
  assert.equal(languageLabel('zh-CN', 'zh-CN'), '简体中文')
  assert.equal(languageLabel('auto', 'zh-CN'), '自动检测')
  // 英文界面（原版：语言码 ≠ 界面语言 ⇒ 追加原生名）
  assert.equal(languageLabel('de', 'en'), 'German (Deutsch)')
  assert.equal(languageLabel('en', 'en'), 'English')
  assert.equal(languageLabel('zh-CN', 'en'), 'Simplified Chinese (简体中文)')
  // 繁体中文界面（zh-HK 与 zh-TW 共用 x1）
  assert.equal(languageLabel('de', 'zh-TW'), '德語 (Deutsch)')
  assert.equal(languageLabel('de', 'zh-HK'), '德語 (Deutsch)')
  // 日文 / 韩文界面
  assert.equal(languageLabel('de', 'ja'), 'ドイツ語 (Deutsch)')
  assert.equal(languageLabel('de', 'ko'), '독일어 (Deutsch)')
  // 界面语言不在 6 种之内 ⇒ 英文名 + 原生名
  assert.equal(languageLabel('de', 'fr'), 'German (Deutsch)')
  // plain：只返回本地化名（原版 Ht() 的第 4 参数 r=true）
  assert.equal(languageLabel('de', 'zh-CN', true), '德语')
  // 未知码原样返回
  assert.equal(languageLabel('xx-YY', 'zh-CN'), 'xx-YY')
})

test('languageName：右键菜单用的中英文名', () => {
  assert.equal(languageName('de'), '德语')
  assert.equal(languageName('de', 'en'), 'German')
  assert.equal(languageName('unknown-code'), 'unknown-code')
})

test('normalizeLangCode 用原版 ni（128 码）做归一，不再把 58 个码折叠成 auto', () => {
  // 原版 `We()`（jV.js:326-367）查的是 ni，不是引擎的 70 项表
  assert.equal(normalizeLangCode('sw'), 'sw')
  assert.equal(normalizeLangCode('SW'), 'sw')
  assert.equal(normalizeLangCode('he'), 'he')
  assert.equal(normalizeLangCode('jw'), 'jw')
  assert.equal(normalizeLangCode('pt-br'), 'pt-br')
  assert.equal(normalizeLangCode('ur-roman'), 'ur-roman')
  // 特殊分支不变
  assert.equal(normalizeLangCode('zh'), 'zh-CN')
  assert.equal(normalizeLangCode('zh-Hans'), 'zh-CN')
  assert.equal(normalizeLangCode('zh-HK'), 'zh-HK')
  assert.equal(normalizeLangCode('zh-Hant-HK'), 'zh-TW')
  assert.equal(normalizeLangCode('yue'), 'zh-TW')
  assert.equal(normalizeLangCode('iw'), 'he')
  assert.equal(normalizeLangCode('jv'), 'jw')
  assert.equal(normalizeLangCode('und'), 'auto')
  // 带前缀时取前缀，仍查不到才 auto
  assert.equal(normalizeLangCode('sw-KE'), 'sw')
  assert.equal(normalizeLangCode('xx-YY'), 'auto')
})

test('同语言判定对原版 128 码生效（早前被折叠成 auto ⇒ 假阳性）', () => {
  assert.equal(isSameTargetLang('sw', 'sw'), true)
  assert.equal(isSameTargetLang('sw', 'en'), false)
  assert.equal(isSameTargetLang('sw', 'sw', { ignoreZhCNandZhTW: true }), true)
  // zh 家族仍按 ignoreZhCNandZhTW 互等
  assert.equal(isSameTargetLang('zh-CN', 'zh-TW'), false)
  assert.equal(isSameTargetLang('zh-CN', 'zh-TW', { ignoreZhCNandZhTW: true }), true)
})

test('orderLanguages 复刻 RE()：界面语言 / 英语优先，其余按本地化名排序', () => {
  const codes = STANDARD_LANGUAGE_CODES
  const ordered = orderLanguages(codes, 'zh-CN')
  // 前 12 码里属于 {auto, 界面语言, 英语} 的，按码表顺序
  assert.deepEqual(ordered.slice(0, 3), ['auto', 'zh-CN', 'en'])
  // 目标语言下拉去掉 auto（原版 Uee()，popup.js:83553）
  const target = ordered.filter((code) => code !== 'auto')
  assert.deepEqual(target.slice(0, 2), ['zh-CN', 'en'])
  assert.equal(target.length, 127)
  // 源语言下拉：priorityLanguages = ["auto","en"]（popup.js:83907）
  const source = orderLanguages(codes, 'zh-CN', { priorityLanguages: ['auto', 'en'] })
  assert.deepEqual(source.slice(0, 2), ['auto', 'en'])
  // 设置页：priorityLanguages = [当前目标语言, 界面语言]（options/entry.js:36977）
  const options = orderLanguages(codes, 'zh-CN', {
    headCount: 15,
    priorityLanguages: ['de', 'zh-CN'],
  })
  assert.deepEqual(options.slice(0, 2), ['de', 'zh-CN'])
  // 全量覆盖，不重不漏
  assert.equal(new Set(ordered).size, ordered.length)
  assert.equal(ordered.length, codes.length)
})

test('orderLanguages 复刻 Q$()：优先语言重复时只保留一份', () => {
  // 原版 `Q$()`（`options/entry.js:250477`）内部用 `Set` 记录已取过的值
  // ⇒ `priorityLanguages: [targetLanguage, interfaceLanguage]` 两者相同时不重复。
  const codes = STANDARD_LANGUAGE_CODES
  const dup = orderLanguages(codes, 'zh-CN', {
    headCount: 15,
    priorityLanguages: ['zh-CN', 'zh-CN'],
  })
  assert.equal(dup.filter((code) => code === 'zh-CN').length, 1)
  assert.equal(dup.length, codes.length)
  assert.equal(new Set(dup).size, dup.length)
  // 最近使用列表同样去重（原版 `PE()`）
  const dupRecent = orderLanguages(codes, 'zh-CN', {
    priorityLanguages: ['en'],
    recentLanguages: ['de', 'de'],
    recentLimit: 5,
  })
  assert.equal(dupRecent.filter((code) => code === 'de').length, 1)
})
