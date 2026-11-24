/**
 * 原版 v1.34.4 `Tt()` 最终判定链的单测。
 *
 * 证据：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/mK_2.js:8045-8122`
 * （`Tt` 本体）、`content_main/yd.js:30`（`rG` = `["caiyun","cai"]`）。
 *
 * 本文件覆盖 `Tt()` 投票之后的**全部**判定：
 *   §1 `l === "auto" && e.serverDetect` ⇒ 服务端兜底（`D0()`）
 *   §2 `l == "auto" && s != "auto"` ⇒ google-model 通道（`s`）
 *   §3 `l.startsWith("zh") && !o.startsWith("zh")` ⇒ `"auto"`
 *   §4 `l == "auto"` ⇒ `chineseFirst` 分支 / `rG` 白名单 / 候选首项
 *   以及投票之前的**中文二次加权**（`a.unshift(o)`）。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  AUTO_FALLBACK_SERVICES,
  buildTtCandidates,
  decideTtLanguage,
} from '../../src/content/language-final.ts'
import { detectLocalLanguages } from '../../src/content/language-detect.ts'

const LONG_EN =
  'This is a long English paragraph that is definitely longer than twenty characters in total length.'

describe('Tt() 最终判定链 · rG 白名单（原版 yd.js:30）', () => {
  it('rG 恰为 ["caiyun","cai"]', () => {
    assert.deepEqual([...AUTO_FALLBACK_SERVICES], ['caiyun', 'cai'])
  })
})

describe('Tt() · 中文二次加权（a.unshift(o)）', () => {
  it('首候选与 o 都是中文 ⇒ o 被插到最前（o 计两票）', () => {
    assert.deepEqual(buildTtCandidates(['zh-CN', 'zh-TW', 'en'], 'zh-TW'), [
      'zh-TW',
      'zh-CN',
      'zh-TW',
      'en',
    ])
  })

  it('首候选不是中文 ⇒ 不加权', () => {
    assert.deepEqual(buildTtCandidates(['en', 'zh-CN', 'en'], 'zh-CN'), ['en', 'zh-CN', 'en'])
  })

  it('o 不是中文（本地中文检测不认）⇒ 不加权', () => {
    assert.deepEqual(buildTtCandidates(['zh-CN', 'auto', 'en'], 'auto'), ['zh-CN', 'auto', 'en'])
  })

  it('不加权会把平票打成 auto，加权后由 zh 胜出（§3 之前的行为对照）', () => {
    const base = ['zh-CN', 'zh-TW', 'en']
    // 不加权：zh-CN 与 zh-TW 各 1 票，max=1 ⇒ tNe 返回 auto
    assert.equal(
      decideTtLanguage({
        cleanText: LONG_EN,
        candidates: base,
        localeChinese: 'zh-TW',
      }),
      'auto',
    )
    // 加权：o=zh-TW 计两票 ⇒ 胜出
    assert.equal(
      decideTtLanguage({
        cleanText: LONG_EN,
        candidates: buildTtCandidates(base, 'zh-TW'),
        localeChinese: 'zh-TW',
      }),
      'zh-TW',
    )
  })
})

describe('Tt() · §1 服务端兜底（serverDetect）', () => {
  it('l=auto 且 serverDetect 开启、服务端给出语言 ⇒ 返回服务端结果', () => {
    assert.equal(
      decideTtLanguage({
        cleanText: LONG_EN,
        candidates: ['auto', 'auto', 'auto'],
        localeChinese: 'auto',
        serverDetect: true,
        serverDetected: 'de',
      }),
      'de',
    )
  })

  it('l=auto 但服务端没结果 ⇒ 继续往下判定（回 auto）', () => {
    assert.equal(
      decideTtLanguage({
        cleanText: LONG_EN,
        candidates: ['auto', 'auto', 'auto'],
        localeChinese: 'auto',
        serverDetect: true,
        serverDetected: null,
      }),
      'auto',
    )
  })

  it('serverDetect 未开启 ⇒ 不看服务端结果', () => {
    assert.equal(
      decideTtLanguage({
        cleanText: LONG_EN,
        candidates: ['auto', 'auto', 'auto'],
        localeChinese: 'auto',
        serverDetected: 'de',
      }),
      'auto',
    )
  })
})

describe('Tt() · §2 google-model 通道（s）', () => {
  it('l=auto 且 s != auto ⇒ 返回 s', () => {
    assert.equal(
      decideTtLanguage({
        cleanText: LONG_EN,
        candidates: ['auto', 'auto', 'auto'],
        localeChinese: 'auto',
        googleModel: 'ja',
      }),
      'ja',
    )
  })

  it('s == auto ⇒ 不走该分支', () => {
    assert.equal(
      decideTtLanguage({
        cleanText: LONG_EN,
        candidates: ['auto', 'auto', 'auto'],
        localeChinese: 'auto',
        googleModel: 'auto',
      }),
      'auto',
    )
  })
})

describe('Tt() · §3 中文守卫', () => {
  it('投票说是中文但本地中文检测不认 ⇒ 回 auto', () => {
    assert.equal(
      decideTtLanguage({
        cleanText: LONG_EN,
        candidates: ['zh-CN', 'auto', 'zh-CN'],
        localeChinese: 'auto',
      }),
      'auto',
    )
  })

  it('投票说是中文且本地中文检测也认 ⇒ 保留中文', () => {
    assert.equal(
      decideTtLanguage({
        cleanText: '这是一段中文文本，用来验证中文守卫不会误伤中文段落。',
        candidates: ['zh-CN', 'zh-CN', 'en'],
        localeChinese: 'zh-CN',
      }),
      'zh-CN',
    )
  })

  it('投票不是中文 ⇒ 不受守卫影响', () => {
    assert.equal(
      decideTtLanguage({
        cleanText: LONG_EN,
        candidates: ['en', 'auto', 'en'],
        localeChinese: 'auto',
      }),
      'en',
    )
  })
})

describe('Tt() · §4 投票无结果时的分支', () => {
  it('chineseFirst 且 o 是中文 ⇒ 返回 o', () => {
    assert.equal(
      decideTtLanguage({
        cleanText: LONG_EN,
        candidates: ['auto', 'auto', 'auto'],
        localeChinese: 'zh-CN',
        chineseFirst: true,
      }),
      'zh-CN',
    )
  })

  it('chineseFirst 但 o 不是中文 ⇒ 继续走 rG 分支', () => {
    assert.equal(
      decideTtLanguage({
        cleanText: LONG_EN,
        candidates: ['de', 'auto', 'en'],
        localeChinese: 'auto',
        chineseFirst: true,
        translateService: 'bing',
      }),
      'auto',
    )
  })

  it('引擎在 rG 白名单内 ⇒ 返回候选首项', () => {
    assert.equal(
      decideTtLanguage({
        cleanText: LONG_EN,
        candidates: ['de', 'auto', 'en'],
        localeChinese: 'auto',
        translateService: 'caiyun',
      }),
      'de',
    )
  })

  it('引擎不在 rG 白名单内 ⇒ 回 auto', () => {
    assert.equal(
      decideTtLanguage({
        cleanText: LONG_EN,
        candidates: ['de', 'auto', 'en'],
        localeChinese: 'auto',
        translateService: 'bing',
      }),
      'auto',
    )
  })

  it('没有 translateService ⇒ 回 auto', () => {
    assert.equal(
      decideTtLanguage({
        cleanText: LONG_EN,
        candidates: ['de', 'auto', 'en'],
        localeChinese: 'auto',
      }),
      'auto',
    )
  })
})

describe('组合器 detectLocalLanguages 走完最终判定链', () => {
  it('英文长段：cld=en + 页面语言 en ⇒ en', () => {
    assert.deepEqual(detectLocalLanguages([LONG_EN], 'en', ['en']), ['en'])
  })

  it('中文段：cld=zh-CN + 本地中文检测 zh-CN ⇒ zh-CN', () => {
    const zh = '这是一段中文文本，用来验证逐段语言判定在中文页面上的结果。'
    assert.deepEqual(detectLocalLanguages([zh], 'en', ['zh-CN']), ['zh-CN'])
  })

  it('cld=zh-CN 但本地中文检测不认 ⇒ 回 auto（§3 守卫）', () => {
    assert.deepEqual(detectLocalLanguages([LONG_EN], 'zh-CN', ['zh-CN']), ['auto'])
  })

  it('translateService 透传：caiyun 允许返回候选首项', () => {
    // 候选 = [cld='de', m0='auto', 页面语言='en'] ⇒ 投票 auto（各 1 票）
    const out = detectLocalLanguages([LONG_EN], 'en', ['de'], { translateService: 'caiyun' })
    assert.deepEqual(out, ['de'])
  })

  it('translateService 透传：bing 不在 rG ⇒ auto', () => {
    const out = detectLocalLanguages([LONG_EN], 'en', ['de'], { translateService: 'bing' })
    assert.deepEqual(out, ['auto'])
  })

  it('去链接后文本为空 ⇒ 原版直接返回 auto', () => {
    // 原版 `Tt()`：`if (!r) { ... return "auto"; }`
    assert.deepEqual(detectLocalLanguages(['https://example.com/a'], 'en', ['en']), ['auto'])
  })
})
