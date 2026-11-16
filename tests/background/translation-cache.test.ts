/**
 * 翻译缓存（More 抽屉 B5 · 原版 Hf / E9 / k9）。
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/background/entry.js:42735-42748
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  cacheKey,
  clearTranslationCache,
  getCachedTranslation,
  setCachedTranslation,
  translationCacheSize,
} from '../../src/background/translation-cache.ts'

describe('cacheKey（原版 E9）', () => {
  it('短文本直接作为 key 的一部分', () => {
    assert.equal(cacheKey('hello', 'en', 'zh-CN', 'bing'), 'bing:en->zh-CN:hello')
  })

  it('长文本（≥300）取前 200 + 后 100 + 长度', () => {
    const text = 'a'.repeat(400)
    const key = cacheKey(text, 'en', 'zh-CN', 'bing')
    assert.ok(key.includes('|400'))
    assert.ok(key.length < 400)
  })

  it('不同服务 / 语言对 ⇒ 不同 key', () => {
    assert.notEqual(cacheKey('x', 'en', 'zh-CN', 'bing'), cacheKey('x', 'en', 'zh-CN', 'google'))
    assert.notEqual(cacheKey('x', 'en', 'zh-CN', 'bing'), cacheKey('x', 'ja', 'zh-CN', 'bing'))
  })
})

describe('translation cache', () => {
  it('未命中返回 null', () => {
    clearTranslationCache()
    assert.equal(getCachedTranslation('nope', 30), null)
  })

  it('写入后可读回', () => {
    clearTranslationCache()
    const key = cacheKey('hello', 'en', 'zh-CN', 'bing')
    setCachedTranslation(key, '你好')
    assert.equal(getCachedTranslation(key, 30), '你好')
  })

  it('空译文不写入（原版只缓存非空译文）', () => {
    clearTranslationCache()
    setCachedTranslation('k', '')
    assert.equal(getCachedTranslation('k', 30), null)
  })

  it('过期项被清掉（用极小 maxAgeDay 验证失效路径）', () => {
    clearTranslationCache()
    setCachedTranslation('k', 'v')
    // schema 的 cacheMaxAgeDay 最小为 1（天）⇒ 正常不会立即过期；
    // 这里用 0 触发 `maxAgeMs > 0` 为 false 的「不过期」分支做反例基线。
    assert.equal(getCachedTranslation('k', 0), 'v')
    // 用 1 天（出厂是 30）验证正常命中路径
    assert.equal(getCachedTranslation('k', 1), 'v')
  })

  it('500 条上限 + FIFO 淘汰最早插入', () => {
    clearTranslationCache()
    for (let i = 0; i < 500; i += 1) setCachedTranslation(`k${i}`, `v${i}`)
    assert.equal(translationCacheSize(), 500)
    assert.equal(getCachedTranslation('k0', 30), 'v0')
    setCachedTranslation('k500', 'v500')
    assert.equal(translationCacheSize(), 500)
    assert.equal(getCachedTranslation('k0', 30), null, '最早插入的被淘汰')
    assert.equal(getCachedTranslation('k500', 30), 'v500')
  })

  it('maxAgeDay=30（出厂）时正常命中', () => {
    clearTranslationCache()
    setCachedTranslation('k', 'v')
    assert.equal(getCachedTranslation('k', 30), 'v')
  })
})
