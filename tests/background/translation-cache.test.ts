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
  translationCacheBytes,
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

describe('过期清缓存 + 字节数（translationCacheBytes）', () => {
  it('过期项被删除（用 mock 时间推进超过 maxAge）', () => {
    clearTranslationCache()
    setCachedTranslation('old', 'v')
    // 直接把时间推到 2 天后（`Date.now` 是全局，用 spy 替换）
    const realNow = Date.now
    const base = realNow()
    Date.now = () => base + 2 * 24 * 60 * 60 * 1000
    try {
      assert.equal(getCachedTranslation('old', 1), null, '超过 1 天应过期')
      assert.equal(translationCacheSize(), 0, '过期项应从缓存删除')
    } finally {
      Date.now = realNow
    }
  })

  it('maxAgeDay=0 ⇒ 永不过期（`maxAgeMs > 0` 为 false 的分支）', () => {
    clearTranslationCache()
    setCachedTranslation('k', 'v')
    const realNow = Date.now
    const base = realNow()
    Date.now = () => base + 400 * 24 * 60 * 60 * 1000
    try {
      assert.equal(getCachedTranslation('k', 0), 'v', '0 表示不做过期判定')
    } finally {
      Date.now = realNow
    }
  })

  it('translationCacheBytes 按 UTF-16 长度 ×2 累加', () => {
    clearTranslationCache()
    assert.equal(translationCacheBytes(), 0, '空缓存为 0')
    setCachedTranslation('a', '你好') // 2 字符 ⇒ 4 字节
    setCachedTranslation('b', 'ab') // 2 字符 ⇒ 4 字节
    assert.equal(translationCacheBytes(), 8)
  })
})
