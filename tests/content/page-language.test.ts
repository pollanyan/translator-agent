/**
 * 页面级语言投票（批 3 · 原版 `Sge()` / `tYe()` / `v9()` / `QV()` / `We()`）。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js:25988-26049
 *       （Sge + tYe）、16071-16083（v9）、jV.js:326-371（We / QV）。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  detectBodyLanguage,
  detectPageLanguage,
  isMonkeyOrSafari,
  votePageLanguage,
} from '../../src/content/page-language.ts'
// ⚠️ 2026-11-23（F-066 补齐）：`normalizeLangCode` 已从 `page-language.ts` 移除，
// 改为复用 `src/shared/lang.ts` 的实现（标准码表 = 原版 `ni` 128 项，
// 此前本文件自带的副本用 70 项引擎表 ⇒ 58 个码被折叠成 `auto`）。
import { normalizeLangCode } from '../../src/shared/lang.ts'

/** 最小 Document 桩（够 `page-language.ts` 用）。 */
function fakeDoc(lang: string, bodyText: string, selectorText = bodyText): Document {
  const body = { innerText: bodyText, textContent: bodyText }
  return {
    documentElement: { getAttribute: () => lang },
    body,
    querySelector: (selector: string) =>
      selector === 'article' ? { ...body, innerText: selectorText } : body,
  } as unknown as Document
}

describe('normalizeLangCode（原版 We）', () => {
  it('und / 非字符串 ⇒ auto', () => {
    assert.equal(normalizeLangCode('und'), 'auto')
    assert.equal(normalizeLangCode(''), 'auto')
    assert.equal(normalizeLangCode(null), 'auto')
    assert.equal(normalizeLangCode(undefined), 'auto')
  })

  it('中文各变体（原版特例）', () => {
    assert.equal(normalizeLangCode('zh'), 'zh-CN')
    assert.equal(normalizeLangCode('zh-Hans'), 'zh-CN')
    assert.equal(normalizeLangCode('zh-CN'), 'zh-CN')
    assert.equal(normalizeLangCode('zh-HK'), 'zh-HK')
    assert.equal(normalizeLangCode('zh-Hant'), 'zh-TW')
    assert.equal(normalizeLangCode('zh-TW'), 'zh-TW')
    assert.equal(normalizeLangCode('yue'), 'zh-TW')
  })

  it('iw → he / jv → jw', () => {
    assert.equal(normalizeLangCode('iw'), 'he')
    assert.equal(normalizeLangCode('jv'), 'jw')
  })

  it('地区码取主语言（en-US → en），未识别 ⇒ auto', () => {
    assert.equal(normalizeLangCode('en-US'), 'en')
    assert.equal(normalizeLangCode('FR-ca'), 'fr')
    assert.equal(normalizeLangCode('gpe'), 'auto') // 原版查支持语言表 ⇒ auto
  })

  it('标准码表（`ni` 128 项）里的码不被折叠成 auto（F-066 补齐）', () => {
    // 此前本文件自带的副本用引擎表 `GOOGLE_LANG_MAP`（70 项）⇒ 这些码全变 auto。
    assert.equal(normalizeLangCode('sw'), 'sw')
    assert.equal(normalizeLangCode('he'), 'he')
    assert.equal(normalizeLangCode('jw'), 'jw')
    assert.equal(normalizeLangCode('pt-br'), 'pt-br')
    assert.equal(normalizeLangCode('ur-roman'), 'ur-roman')
    assert.equal(normalizeLangCode('xh'), 'xh')
  })
})

describe('votePageLanguage（原版 tYe）', () => {
  it('优先级 +1 累加进权重；严格大于才替换 ⇒ 权重相等时第一个候选胜出', () => {
    // 出厂权重 html=1 / body=1 ⇒ 两边都是 2 ⇒ body（order[0]）胜出
    const scores: Record<string, number> = { en: 1, fr: 1 }
    assert.equal(votePageLanguage(scores, ['fr', 'en']), 'fr')
    assert.deepEqual(scores, { en: 2, fr: 2 })
  })

  it('权重更高者胜出（即使不是 order 里的候选）', () => {
    const scores: Record<string, number> = { en: 1, ja: 5 }
    assert.equal(votePageLanguage(scores, ['en', 'auto']), 'ja')
  })

  it('order 里的 auto / 空串不参与加分', () => {
    const scores: Record<string, number> = {}
    assert.equal(votePageLanguage(scores, ['auto', '', 'de']), 'de')
    assert.deepEqual(scores, { de: 1 })
  })

  it('全部 auto ⇒ 返回 order[0]（原版 `let n = t[0]`）', () => {
    assert.equal(votePageLanguage({}, ['auto', 'auto']), 'auto')
  })
})

describe('detectBodyLanguage（原版 v9）', () => {
  it('取 body 容器的文本跑检测；无正文 ⇒ auto', async () => {
    const seen: string[][] = []
    const detectText = async (texts: string[]) => {
      seen.push(texts)
      return ['en']
    }
    assert.equal(await detectBodyLanguage({ doc: fakeDoc('en', 'hello world'), detectText }), 'en')
    assert.deepEqual(seen, [['hello world']])
    assert.equal(await detectBodyLanguage({ doc: fakeDoc('en', '   '), detectText }), 'auto')
    assert.equal(seen.length, 1, '空正文不调用检测')
  })

  it('bodySelector 指定时取该容器的文本', async () => {
    let received = ''
    const detectText = async (texts: string[]) => {
      received = texts[0]
      return ['de']
    }
    assert.equal(
      await detectBodyLanguage({
        bodySelector: 'article',
        doc: fakeDoc('en', 'nav text', 'article body text'),
        detectText,
      }),
      'de',
    )
    assert.equal(received, 'article body text')
  })
})

describe('detectPageLanguage（原版 Sge）', () => {
  const settings = { sourceLanguage: 'auto' }
  const detectText = async (texts: string[]) => (texts[0].includes('中文') ? ['zh-CN'] : ['en'])

  it('正文语言为 auto ⇒ 整体 auto（原版提前 return）', async () => {
    const result = await detectPageLanguage({
      rule: { pageLangDetectWeight: { html: 1, body: 1 } },
      settings,
      doc: fakeDoc('en', '   '),
      fallbackPageLang: 'auto',
      detectText,
    })
    // 注意这里注入的 detectText 不会返回 auto，但空正文由 v9 直接返回 auto
    assert.equal(result, 'auto')
  })

  it('出厂权重 html=1 / body=1 ⇒ body 语言胜出（严格大于时 body 优先）', async () => {
    const result = await detectPageLanguage({
      rule: { pageLangDetectWeight: { html: 1, body: 1 } },
      settings,
      // <html lang=en>，正文是中文 ⇒ 投票结果 zh-CN
      doc: fakeDoc('en', '这是一段中文正文，包含了很多词。'),
      fallbackPageLang: 'auto',
      detectText,
    })
    assert.equal(result, 'zh-CN')
  })

  it('html 权重更高 ⇒ html 语言胜出', async () => {
    const result = await detectPageLanguage({
      rule: { pageLangDetectWeight: { html: 5, body: 1 } },
      settings,
      doc: fakeDoc('en', '这是一段中文正文'),
      fallbackPageLang: 'auto',
      detectText,
    })
    assert.equal(result, 'en')
  })

  it('权重缺失 ⇒ 只有优先级 +1，仍按 order 顺序取最大', async () => {
    const result = await detectPageLanguage({
      rule: {},
      settings,
      doc: fakeDoc('en', 'english body text'),
      fallbackPageLang: 'auto',
      detectText,
    })
    assert.equal(result, 'en')
  })
})

describe('isMonkeyOrSafari', () => {
  it('Chromium 扩展恒 false（分支不可达，照抄但不伪造环境）', () => {
    assert.equal(isMonkeyOrSafari(), false)
  })
})
