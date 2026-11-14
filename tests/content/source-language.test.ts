/**
 * 源语言判定（DESIGN §3.5）。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js:24102 / 24124-24125
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  detectParagraphLanguages,
  guessLanguage,
  pageLanguage,
} from '../../src/content/source-language.ts'

describe('pageLanguage', () => {
  it('读 <html lang>，缺省/auto → auto', () => {
    const doc = (lang: string | null) =>
      ({
        documentElement: {
          getAttribute: (name: string) => (name === 'lang' ? lang : null),
        },
      }) as unknown as Document
    assert.equal(pageLanguage(doc('en')), 'en')
    assert.equal(pageLanguage(doc('EN')), 'en')
    assert.equal(pageLanguage(doc('auto')), 'auto')
    assert.equal(pageLanguage(doc(null)), 'auto')
  })

  it('地区码归一成主语言码（引擎只认主语言码）', () => {
    const doc = (lang: string | null) =>
      ({
        documentElement: {
          getAttribute: (name: string) => (name === 'lang' ? lang : null),
        },
      }) as unknown as Document
    // MDN 的 `<html lang="en-US">` → 引擎只认 `en`
    assert.equal(pageLanguage(doc('en-US')), 'en')
    assert.equal(pageLanguage(doc('fr-CA')), 'fr')
    // 中文要保留地区（zh-CN / zh-TW 的译文不同）
    assert.equal(pageLanguage(doc('zh-CN')), 'zh-CN')
    assert.equal(pageLanguage(doc('zh-TW')), 'zh-TW')
    assert.equal(pageLanguage(doc('zh-Hant')), 'zh-TW')
    assert.equal(pageLanguage(doc('zh')), 'zh-CN')
  })
})

describe('guessLanguage', () => {
  it('非拉丁文字按字符集判定', () => {
    assert.equal(guessLanguage('这是中文', 'en'), 'zh')
    assert.equal(guessLanguage('これは日本語', 'en'), 'ja')
    assert.equal(guessLanguage('한국어 문장', 'en'), 'ko')
    assert.equal(guessLanguage('Это русский текст', 'en'), 'ru')
    assert.equal(guessLanguage('هذه عربية', 'en'), 'ar')
    assert.equal(guessLanguage('זה עברית', 'en'), 'he')
    assert.equal(guessLanguage('นี่คือภาษาไทย', 'en'), 'th')
    assert.equal(guessLanguage('Αυτά είναι ελληνικά', 'en'), 'el')
  })

  it('拉丁文字用页面声明的语言', () => {
    assert.equal(guessLanguage('Hello world', 'fr'), 'fr')
    assert.equal(guessLanguage('Hello world', 'en'), 'en')
  })

  it('页面没声明语言 → 兜底 en', () => {
    assert.equal(guessLanguage('Hello world', 'auto'), 'en')
  })

  it('页面声明的语言不在引擎支持表里 → 兜底 en', () => {
    // gpe.wikipedia.org 声明 lang="gpe"（根西语），原版照样按英语翻译；
    // 把 gpe 发给引擎会 400（实测整页 0 译文）
    assert.equal(guessLanguage('Hello world', 'gpe'), 'en')
  })

  it('空文本 → auto', () => {
    assert.equal(guessLanguage('   ', 'en'), 'auto')
  })
})

describe('detectParagraphLanguages', () => {
  const fakeDoc = (lang: string) =>
    ({
      documentElement: {
        getAttribute: (name: string) => (name === 'lang' ? lang : null),
      },
    }) as unknown as Document

  /** 装一个只回固定检测结果的 chrome 桩。 */
  async function withModel(langs: string[], run: () => Promise<void>): Promise<void> {
    const globals = globalThis as unknown as { chrome?: unknown }
    const original = globals.chrome
    globals.chrome = {
      runtime: {
        sendMessage: async () => ({
          ok: true,
          data: {
            results: langs.map((lang, index) => ({ text: `t${index}`, lang })),
          },
        }),
      },
    }
    try {
      await run()
    } finally {
      globals.chrome = original
    }
  }

  it('模型返回 und → 回退脚本判定（绝不把 und 发给引擎）', async () => {
    // 实测 2026-11-03：Chrome 的 LanguageDetector 对判不出来的段落返回 `und`
    // → 原样发给 Bing → `?from=und` → 400 → 那一批段落一个都没译。
    await withModel(['und'], async () => {
      const out = await detectParagraphLanguages(
        ['Hello world'],
        { sourceLanguage: null },
        fakeDoc('en'),
      )
      assert.equal(out[0], 'en')
    })
  })

  it('模型返回 auto / unknown → 回退脚本判定', async () => {
    await withModel(['auto'], async () => {
      const out = await detectParagraphLanguages(
        ['Hello world'],
        { sourceLanguage: null },
        fakeDoc('en'),
      )
      assert.equal(out[0], 'en')
    })
    await withModel(['unknown'], async () => {
      const out = await detectParagraphLanguages(
        ['Hello world'],
        { sourceLanguage: null },
        fakeDoc('en'),
      )
      assert.equal(out[0], 'en')
    })
  })

  it('模型给出的正常语言码原样采用', async () => {
    await withModel(['de'], async () => {
      const out = await detectParagraphLanguages(
        ['Guten Tag'],
        { sourceLanguage: null },
        fakeDoc('en'),
      )
      assert.equal(out[0], 'de')
    })
  })

  it('用户显式指定源语言 → 不做逐段检测', async () => {
    await withModel(['de'], async () => {
      const out = await detectParagraphLanguages(
        ['Hello world'],
        { sourceLanguage: 'fr' },
        fakeDoc('en'),
      )
      assert.equal(out[0], 'fr')
    })
  })
})
