/**
 * 动态段落稳定窗口判定（原版 vO/rge/hQe/yQe，常量取自 1.34.4 原始
 * content_main.js 顶层 `Dde=3,pWe=3,Bde=1e3,Lde=3`）。
 *
 * 注意：本项目目前**只复刻判定内核、未接线**（理由见模块头注释）。
 * 这些测试锁定「开关只控制 shouldSkip、不控制 shouldDelay」等易抄错的语义。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  decideParagraphParsing,
  DELAY_RETRY_MS,
  GROWTH_MIN_SAMPLES,
  GROWTH_WINDOW_MS,
  isGrowing,
  isRepeatTranslateLimited,
  isStableWindow,
  recordParagraphLength,
  STABLE_WINDOW_DELTA,
  STABLE_WINDOW_HISTORY_LIMIT,
  STABLE_WINDOW_SAMPLES,
  toParagraphRuntimeStats,
  type ParagraphLengthStats,
} from '../../src/content/paragraph-stability.ts'

/** 按原版 vO() 逐次喂长度，构造 stats。 */
function statsOf(lengths: number[], startAt = 0, step = 100): ParagraphLengthStats {
  let stats: ParagraphLengthStats | undefined
  lengths.forEach((length, index) => {
    stats = recordParagraphLength(stats, length, startAt + index * step)
  })
  assert.ok(stats)
  return stats
}

describe('原版常量', () => {
  it('Dde=3 / pWe=3 / Bde=1000 / Lde=3 / 重试 1100ms', () => {
    assert.deepEqual(
      [
        STABLE_WINDOW_SAMPLES,
        STABLE_WINDOW_DELTA,
        GROWTH_WINDOW_MS,
        GROWTH_MIN_SAMPLES,
        DELAY_RETRY_MS,
      ],
      [3, 3, 1000, 3, 1100],
    )
  })
})

describe('recordParagraphLength（原版 vO）', () => {
  it('首次记录的 history 是 [1]，不是 [0]', () => {
    const stats = recordParagraphLength(undefined, 42, 1000)
    assert.deepEqual(stats.contentLengthHistory, [1])
    assert.deepEqual(stats.contentLengthValueHistory, [42])
    assert.deepEqual(stats.contentLengthHistoryAt, [1000])
    assert.equal(stats.firstParsedAt, 1000)
    assert.equal(stats.lastChangedAt, 1000)
  })

  it('后续记录 |Δ|、长度、时间戳，firstParsedAt 不变', () => {
    const first = recordParagraphLength(undefined, 10, 1000)
    const second = recordParagraphLength(first, 13, 1100)
    assert.deepEqual(second.contentLengthHistory, [1, 3])
    assert.deepEqual(second.contentLengthValueHistory, [10, 13])
    assert.deepEqual(second.contentLengthHistoryAt, [1000, 1100])
    assert.equal(second.firstParsedAt, 1000)
    assert.equal(second.lastChangedAt, 1100)
    assert.equal(second.contentLength, 13)
  })

  it('不修改传入的 stats（纯函数）', () => {
    const first = recordParagraphLength(undefined, 10, 1000)
    recordParagraphLength(first, 20, 1100)
    assert.deepEqual(first.contentLengthHistory, [1])
    assert.equal(first.contentLength, 10)
  })
})

describe('isStableWindow（原版 hQe）', () => {
  it('样本不足 3 次 ⇒ 不稳定', () => {
    assert.equal(isStableWindow(statsOf([10, 10])), false)
  })

  it('最近 3 次变化量之和 < 3 ⇒ 稳定（shouldSkip）', () => {
    assert.equal(isStableWindow(statsOf([10, 10, 10, 10])), true)
    // [1, 0, 0] 之和 = 1 < 3
    assert.equal(isStableWindow(statsOf([10, 10, 10])), true)
  })

  it('最近 3 次里有大变化 ⇒ 不稳定', () => {
    assert.equal(isStableWindow(statsOf([10, 10, 10, 60])), false)
  })

  it('只看最近 3 次，早期变化不影响', () => {
    assert.equal(isStableWindow(statsOf([10, 500, 500, 500, 500])), true)
  })

  it('enableStableWindow=false ⇒ 恒不 skip', () => {
    assert.equal(isStableWindow(statsOf([10, 10, 10, 10]), false), false)
  })
})

describe('isGrowing（原版 yQe）', () => {
  it('1 秒内 ≥3 次记录且长度递增 ⇒ delay', () => {
    const stats = statsOf([10, 12, 14, 16], 0, 100)
    assert.equal(isGrowing(stats, 300), true)
  })

  it('窗口内只比首末值：最后一次持平、整体仍增长 ⇒ 仍 delay', () => {
    // 原版 `yQe()` 是 `o[o.length-1] > o[0]`，不是「最后一次是否增长」。
    // 这条容易抄错，专门留作反例。
    assert.equal(isGrowing(statsOf([10, 12, 14, 14]), 300), true)
  })

  it('长度下降 ⇒ 不 delay', () => {
    assert.equal(isGrowing(statsOf([16, 14, 12, 10]), 300), false)
  })

  it('记录都在 1 秒窗口之外 ⇒ 窗口内样本不足', () => {
    const stats = statsOf([10, 12, 14, 16], 0, 100)
    assert.equal(isGrowing(stats, 5000), false)
  })

  it('窗口内只有 2 次记录 ⇒ 不 delay', () => {
    // 0/600/1200/1800，now=1800 时窗口 [800,1800] 只含后两次
    const stats = statsOf([10, 12, 14, 16], 0, 600)
    assert.equal(isGrowing(stats, 1800), false)
  })

  it('样本总数不足 3 ⇒ 不 delay', () => {
    assert.equal(isGrowing(statsOf([10, 12], 0, 100), 100), false)
  })
})

describe('vO() 的 mWe=12 历史上限（W:24195-24205）', () => {
  it('常量取自原版顶层 mWe=12', () => {
    assert.equal(STABLE_WINDOW_HISTORY_LIMIT, 12)
  })

  it('恰好 12 次记录不截断', () => {
    const stats = statsOf(Array.from({ length: 12 }, (_, i) => i))
    assert.equal(stats.contentLengthHistory.length, 12)
    assert.equal(stats.contentLengthValueHistory.length, 12)
    assert.equal(stats.contentLengthHistoryAt.length, 12)
    assert.equal(stats.contentLengthValueHistory[0], 0)
  })

  it('第 13 次记录后三个数组各 shift 一次，丢最早的样本', () => {
    const stats = statsOf(Array.from({ length: 13 }, (_, i) => i))
    assert.equal(stats.contentLengthHistory.length, 12)
    assert.equal(stats.contentLengthValueHistory.length, 12)
    assert.equal(stats.contentLengthHistoryAt.length, 12)
    assert.equal(stats.contentLengthValueHistory[0], 1, '首值 0 已被丢弃')
    assert.equal(stats.contentLengthValueHistory[11], 12)
    assert.equal(stats.contentLengthHistoryAt[0], 100)
    assert.equal(stats.contentLengthHistoryAt[11], 1200)
    assert.equal(stats.contentLength, 12)
  })

  it('连续 30 次记录仍保持 12 条且对齐', () => {
    const stats = statsOf(Array.from({ length: 30 }, (_, i) => i))
    assert.equal(stats.contentLengthHistory.length, 12)
    assert.equal(stats.contentLengthValueHistory[0], 18)
    assert.equal(stats.contentLengthValueHistory[11], 29)
    assert.equal(stats.contentLengthHistoryAt[11], 2900)
  })
})

describe('vO() 写进节点的 imtParagraphStats（W:24186-24191 / W:24208-24214）', () => {
  it('只含 3 个字段，且 history 是副本', () => {
    const stats = statsOf([10, 13, 13])
    const runtime = toParagraphRuntimeStats(stats)
    assert.deepEqual(Object.keys(runtime).sort(), [
      'contentLength',
      'contentLengthHistory',
      'lastChangedAt',
    ])
    assert.equal(runtime.contentLength, 13)
    assert.deepEqual(runtime.contentLengthHistory, [1, 3, 0])
    runtime.contentLengthHistory.push(99)
    assert.equal(stats.contentLengthHistory.length, 3, '不应回写完整 stats')
  })
})

describe('isRepeatTranslateLimited（原版 vge().h()，W:25499-25507）', () => {
  const runtime = toParagraphRuntimeStats(statsOf([10, 13, 13]))

  it('repeatTranslateNum <= 0 或缺失 ⇒ 不限制', () => {
    assert.equal(isRepeatTranslateLimited(runtime, 0), false)
    assert.equal(isRepeatTranslateLimited(runtime, undefined), false)
    assert.equal(isRepeatTranslateLimited(runtime, -1), false)
  })

  it('节点还没有 imtParagraphStats ⇒ 不限制', () => {
    assert.equal(isRepeatTranslateLimited(undefined, 5), false)
  })

  it('R >= 已记录次数 ⇒ 该 root 不再入队', () => {
    assert.equal(isRepeatTranslateLimited(runtime, 3), true)
    assert.equal(isRepeatTranslateLimited(runtime, 99), true)
  })

  it('R < 已记录次数 ⇒ 仍入队', () => {
    assert.equal(isRepeatTranslateLimited(runtime, 2), false)
  })
})

describe('decideParagraphParsing（原版 rge）', () => {
  it('没有 stats ⇒ 两个判定都 false', () => {
    assert.deepEqual(decideParagraphParsing(undefined, 0, true), {
      shouldSkip: false,
      shouldDelay: false,
    })
  })

  it('paragraphStableWindow 只控制 shouldSkip，不控制 shouldDelay', () => {
    // 稳定 ⇒ skip=true；流式增长 ⇒ delay=true，二者可同时为真，
    // 但 skip 优先（原版 shouldParseParagraph 先判 shouldSkip）。
    // 最近三次 |Δ| = [1,1,0]（和 2 < 3 ⇒ 稳定），同时窗口内长度 10→12 递增
    const stats = statsOf([10, 10, 11, 12, 12], 0, 100)
    const on = decideParagraphParsing(stats, 400, true)
    const off = decideParagraphParsing(stats, 400, false)
    assert.equal(on.shouldSkip, true)
    assert.equal(off.shouldSkip, false)
    assert.equal(on.shouldDelay, off.shouldDelay, '开关不影响 shouldDelay')
    assert.equal(on.shouldDelay, true)
  })
})
