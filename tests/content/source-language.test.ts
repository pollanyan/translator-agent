/**
 * 源语言判定（DESIGN §3.5）。
 *
 * 证据：recovery/wakaru-unpack/content_main/entry.js:24102 / 24124-24125
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { guessLanguage, pageLanguage } from '../../src/content/source-language.ts'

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
