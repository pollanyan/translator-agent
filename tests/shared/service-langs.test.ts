/**
 * 服务语言支持表（原版服务类的 `static langMap`）。
 *
 * 证据：`recovery-v1.34.4-unpack/wakaru-unpack/background/entry.js`
 * - DeepL：`ld = new Map(aI)`（@30089，`aI` @29715，93 条；`ja`/`pl` 各重复一次 ⇒ Map 取先出现者，实际 91 个键）
 * - Claude：`rD = new Map(gs)`（@39168）
 * - Gemini：`eD = new Map(gs)`（@38863）
 * - `gs`：116 条（`background/Ra.js:976`）
 * - OpenAI：`Ky`（@34033）extends `Qy`（@33862），**两者都没有 langMap**
 *   ⇒ 原版 `EP()` 对 OpenAI 一律放行。
 *
 * 原版消费链：`EP()` @77637 → `W9()` @77635 → `kP()` @77652（popup.js）。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  CLAUDE_LANG_MAP,
  DEEPL_LANG_MAP,
  GEMINI_LANG_MAP,
  SERVICE_LANG_MAPS,
  filterTargetLanguagesForService,
  serviceSupportsLanguage,
} from '../../src/shared/service-langs.ts'

test('服务语言表规模与原版一致', () => {
  assert.equal(DEEPL_LANG_MAP['en'], 'EN')
  assert.equal(DEEPL_LANG_MAP['zh-CN'], 'ZH')
  assert.equal(DEEPL_LANG_MAP['ja'], 'JA')
  // 原表 93 条里 `ja`/`pl` 各出现两次 ⇒ Map 去重后 91 个键
  assert.equal(Object.keys(DEEPL_LANG_MAP).length, 91)
  assert.equal(Object.keys(CLAUDE_LANG_MAP).length, 116)
  assert.equal(CLAUDE_LANG_MAP['zh-CN'], 'Simplified Chinese')
  assert.equal(GEMINI_LANG_MAP, CLAUDE_LANG_MAP)
})

test('服务注册表覆盖原版有 langMap 的服务', () => {
  assert.deepEqual(Object.keys(SERVICE_LANG_MAPS).sort(), [
    'bing',
    'claude',
    'deepl',
    'gemini',
    'google',
  ])
  // 原版 openai 无 langMap ⇒ 不在表里（EP() 一律放行）
  assert.equal(SERVICE_LANG_MAPS['openai'], undefined)
})

test('serviceSupportsLanguage 复刻 EP()', () => {
  assert.equal(serviceSupportsLanguage('google', 'zh-CN'), true)
  assert.equal(serviceSupportsLanguage('google', 'xx-XX'), false)
  assert.equal(serviceSupportsLanguage('bing', 'zh-CN'), true)
  assert.equal(serviceSupportsLanguage('bing', 'xx-XX'), false)
  assert.equal(serviceSupportsLanguage('deepl', 'zh-TW'), true)
  assert.equal(serviceSupportsLanguage('claude', 'zh-CN'), true)
  // 无语言表的服务（原版 openai / 自定义）⇒ 一律支持
  assert.equal(serviceSupportsLanguage('openai', 'xx-XX'), true)
  assert.equal(serviceSupportsLanguage('__custom__', 'xx-XX'), true)
})

test('filterTargetLanguagesForService 复刻 kP()', () => {
  const all = ['auto', 'zh-CN', 'zh-TW', 'en', 'xx-XX']

  // 无语言表的服务 ⇒ 不过滤，原样返回
  assert.deepEqual(filterTargetLanguagesForService('openai', all, 'zh-CN'), all)

  // 有语言表的服务 ⇒ 只保留支持的
  const google = filterTargetLanguagesForService('google', all, 'zh-CN')
  assert.ok(google.includes('zh-CN'))
  assert.ok(google.includes('en'))
  assert.ok(!google.includes('xx-XX'))

  // 当前目标语言不被支持 ⇒ 原版 unshift("placeholder") 保住选中项；
  // 本项目插入的是当前语言码本身（原生 <select> 不能存 "placeholder"）。
  const bing = filterTargetLanguagesForService('bing', all, 'xx-XX')
  assert.equal(bing[0], 'xx-XX')
  assert.ok(bing.includes('zh-CN'))
  assert.ok(bing.includes('auto'))
})
