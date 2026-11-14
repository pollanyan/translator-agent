/**
 * 重复采样会话一致性的单元测试。
 *
 * 锁住 2026-11-09 修的那个真 bug：P4-C1 的 r2/r3（11-07 另一套 DOM 口径）
 * 混进 11-09 新采 r1 的五维中位数。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  parseRunFileName,
  runIdsFromFileNames,
  staleRunFiles,
  structurallyDeviantSide,
} from './run-sessions.ts'

const P4_FILES = [
  'P4-C1.original.r1.json',
  'P4-C1.original.r1.console.log',
  'P4-C1.ours.r1.json',
  'P4-C1.ours.r1.console.log',
  'P4-C1.original.r2.json',
  'P4-C1.original.r2.console.log',
  'P4-C1.ours.r2.json',
  'P4-C1.original.r3.json',
  'P4-C1.original.json', // 主文件，不在 runs/ 语义内
  'P1-C1.ours.r1.json', // 别的组合
  'README.md',
]

describe('parseRunFileName()', () => {
  it('解析 json 与 console 日志', () => {
    assert.deepEqual(parseRunFileName('P4-C1.ours.r2.json'), {
      pageCombo: 'P4-C1',
      side: 'ours',
      runId: 2,
      suffix: 'json',
    })
    assert.deepEqual(parseRunFileName('P1-C4.original.r10.console.log'), {
      pageCombo: 'P1-C4',
      side: 'original',
      runId: 10,
      suffix: 'console.log',
    })
  })

  it('主文件 / 归档目录 / 无关文件都不算采样', () => {
    assert.equal(parseRunFileName('P4-C1.original.json'), null)
    assert.equal(parseRunFileName('P4-C1.ours.r1.json.bak'), null)
    assert.equal(parseRunFileName('runs-archive/P4-C1.ours.r1.json'), null)
    assert.equal(parseRunFileName('P4-C1.dual.r1.json'), null)
  })
})

describe('runIdsFromFileNames()', () => {
  it('升序去重，只数 json，且不串组', () => {
    assert.deepEqual(runIdsFromFileNames(P4_FILES, 'P4-C1'), [1, 2, 3])
    assert.deepEqual(runIdsFromFileNames(P4_FILES, 'P1-C1'), [1])
    assert.deepEqual(runIdsFromFileNames(P4_FILES, 'P2-C3'), [])
  })

  it('归档后的目录只看到本轮采样（回归：旧 r2/r3 不再污染中位数）', () => {
    const afterArchive = P4_FILES.filter((f) => !staleRunFiles(P4_FILES, 'P4-C1').includes(f))
    assert.deepEqual(runIdsFromFileNames(afterArchive, 'P4-C1'), [])
    // 本轮重新写入 r1 后
    const current = [...afterArchive, 'P4-C1.original.r1.json', 'P4-C1.ours.r1.json']
    assert.deepEqual(runIdsFromFileNames(current, 'P4-C1'), [1])
  })
})

describe('staleRunFiles()', () => {
  it('把该组合的全部旧采样连 console 日志一起归档', () => {
    assert.deepEqual(
      staleRunFiles(P4_FILES, 'P4-C1').sort(),
      [
        'P4-C1.original.r1.json',
        'P4-C1.original.r1.console.log',
        'P4-C1.ours.r1.json',
        'P4-C1.ours.r1.console.log',
        'P4-C1.original.r2.json',
        'P4-C1.original.r2.console.log',
        'P4-C1.ours.r2.json',
        'P4-C1.original.r3.json',
      ].sort(),
    )
  })

  it('不动主文件、别的组合、无关文件', () => {
    const stale = staleRunFiles(P4_FILES, 'P4-C1')
    for (const untouched of ['P4-C1.original.json', 'P1-C1.ours.r1.json', 'README.md']) {
      assert.equal(stale.includes(untouched), false, `${untouched} 不该被归档`)
    }
  })

  it('空目录 / 只有别组的结果时不归档任何文件', () => {
    assert.deepEqual(staleRunFiles([], 'P4-C1'), [])
    assert.deepEqual(staleRunFiles(['P1-C1.ours.r1.json', 'P2-C4.original.r2.json'], 'P4-C1'), [])
  })
})

describe('structurallyDeviantSide（快照仅译文结构可比性，F-034）', () => {
  it('两侧可见块数相等 → 可比，不重采', () => {
    assert.equal(structurallyDeviantSide(1110, 1110), null)
    assert.equal(structurallyDeviantSide(186, 186), null)
  })

  it('原版降级态（标题元素被摘除，块数偏少）→ 重采原版侧', () => {
    // 2026-11-13 实测：Edge P4-C4 可比态 1110/1110，降级态 1110/1076。
    assert.equal(structurallyDeviantSide(1110, 1076), 'original')
    assert.equal(structurallyDeviantSide(1110, 1078), 'original')
  })

  it('我方降级态 → 对称地重采我方侧', () => {
    assert.equal(structurallyDeviantSide(1076, 1110), 'ours')
  })
})
