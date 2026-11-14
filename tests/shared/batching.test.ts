/**
 * 批次切分与分组（DESIGN §2.7）。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/mK_2.js:9660（`Y$`）
 * 抓包实测：tests/comparison/results/network/original-google.json
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  DEFAULT_BATCH_LIMITS,
  groupByKey,
  splitByLimits,
  splitItemsByLimits,
} from '../../src/shared/batching.ts'

describe('splitByLimits', () => {
  it('默认限额是 1800 字符 / 50 段', () => {
    assert.deepEqual(DEFAULT_BATCH_LIMITS, { maxTextLength: 1800, maxTextGroupLength: 50 })
  })

  it('字符上限：累加超限前收批（抓包实测的贪心口径）', () => {
    const limits = { maxTextLength: 10, maxTextGroupLength: 50 }
    // 6 + 6 = 12 > 10 → 第二段另起一批
    assert.deepEqual(splitByLimits(['aaaaaa', 'bbbbbb', 'cc'], limits), [
      ['aaaaaa'],
      ['bbbbbb', 'cc'],
    ])
  })

  it('段数上限：满 50 段收批', () => {
    const limits = { maxTextLength: 100000, maxTextGroupLength: 2 }
    assert.deepEqual(splitByLimits(['a', 'b', 'c', 'd'], limits), [
      ['a', 'b'],
      ['c', 'd'],
    ])
  })

  it('单段超过字符上限时单独成批', () => {
    const limits = { maxTextLength: 3, maxTextGroupLength: 50 }
    assert.deepEqual(splitByLimits(['aaaaa', 'b'], limits), [['aaaaa'], ['b']])
  })

  it('空输入返回空数组', () => {
    assert.deepEqual(splitByLimits([], DEFAULT_BATCH_LIMITS), [])
  })

  it('切分是幂等的：已切好的批再切一次不变', () => {
    const texts = ['a'.repeat(900), 'b'.repeat(900), 'c'.repeat(10)]
    const once = splitByLimits(texts, DEFAULT_BATCH_LIMITS)
    for (const batch of once) {
      assert.deepEqual(splitByLimits(batch, DEFAULT_BATCH_LIMITS), [batch])
    }
  })
})

describe('splitItemsByLimits', () => {
  it('按条目自己的长度切分，顺序不变', () => {
    const items = [{ text: 'a'.repeat(6) }, { text: 'b'.repeat(6) }, { text: 'c'.repeat(2) }]
    const batches = splitItemsByLimits(items, (item) => item.text.length, {
      maxTextLength: 10,
      maxTextGroupLength: 50,
    })
    assert.equal(batches.length, 2)
    assert.equal(batches[0][0].text[0], 'a')
    assert.equal(batches[1][0].text[0], 'b')
    assert.equal(batches[1][1].text[0], 'c')
  })
})

describe('groupByKey', () => {
  it('按 key 分组：组内保持原顺序，组按首次出现排序', () => {
    const items = [
      { id: 1, lang: 'en' },
      { id: 2, lang: 'auto' },
      { id: 3, lang: 'en' },
      { id: 4, lang: 'auto' },
    ]
    const groups = groupByKey(items, (item) => item.lang)
    assert.equal(groups.length, 2)
    assert.deepEqual(
      groups[0].map((item) => item.id),
      [1, 3],
    )
    assert.deepEqual(
      groups[1].map((item) => item.id),
      [2, 4],
    )
  })

  it('空输入返回空数组', () => {
    assert.deepEqual(
      groupByKey([], () => 'en'),
      [],
    )
  })
})
