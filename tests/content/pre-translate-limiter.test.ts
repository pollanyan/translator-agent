/**
 * 原版 preTranslateLimiter 键表语义（More 抽屉 B4）。
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js:19095-19106
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { applyPreTranslateLimiter } from '../../src/content/pre-translate-limiter.ts'

describe('applyPreTranslateLimiter', () => {
  it('无 preTranslateLimiter ⇒ 原样返回（不改动数组）', () => {
    const r = applyPreTranslateLimiter({}, ['.a'], ['.b'])
    assert.deepEqual(r, { selectors: ['.a'], excludeSelectors: ['.b'] })
  })

  it('enableTranslate=false ⇒ 选择器推入排除并从白名单移除', () => {
    const r = applyPreTranslateLimiter(
      {
        preTranslateLimiter: {
          keys: ['side'],
          'side.enableTranslate': false,
          'side.selectors': ['aside', '#sidenav'],
        },
      },
      ['article', 'aside'],
      ['.ad'],
    )
    assert.deepEqual(r.selectors, ['article'])
    assert.deepEqual(r.excludeSelectors, ['.ad', 'aside', '#sidenav'])
  })

  it('enableTranslate=true 且白名单非空 ⇒ 并入选择器', () => {
    const r = applyPreTranslateLimiter(
      {
        preTranslateLimiter: {
          keys: ['side'],
          'side.enableTranslate': true,
          'side.selectors': ['aside'],
        },
      },
      ['article'],
      [],
    )
    assert.deepEqual(r.selectors, ['article', 'aside'])
    assert.deepEqual(r.excludeSelectors, [])
  })

  it('enableTranslate=true 但白名单为空 ⇒ 不并入（原版 `if (selectors.length)` 照抄）', () => {
    const r = applyPreTranslateLimiter(
      {
        preTranslateLimiter: {
          keys: ['side'],
          'side.enableTranslate': true,
          'side.selectors': ['aside'],
        },
      },
      [],
      [],
    )
    assert.deepEqual(r.selectors, [])
  })

  it('多个 key 按 keys 顺序处理', () => {
    const r = applyPreTranslateLimiter(
      {
        preTranslateLimiter: {
          keys: ['header', 'side'],
          'header.enableTranslate': true,
          'header.selectors': ['header'],
          'side.enableTranslate': false,
          'side.selectors': ['aside'],
        },
      },
      ['article', 'aside'],
      [],
    )
    assert.deepEqual(r.selectors, ['article', 'header'])
    assert.deepEqual(r.excludeSelectors, ['aside'])
  })

  it('不修改入参数组（纯函数）', () => {
    const selectors = ['article']
    const exclude = ['.ad']
    applyPreTranslateLimiter(
      { preTranslateLimiter: { keys: ['side'], 'side.selectors': ['aside'] } },
      selectors,
      exclude,
    )
    assert.deepEqual(selectors, ['article'])
    assert.deepEqual(exclude, ['.ad'])
  })
})
