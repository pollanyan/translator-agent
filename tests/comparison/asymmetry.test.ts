/**
 * F-032/F-034：页面 DOM 不对称分类的纯函数单测。
 *
 * 该分类**只做取证**，不参与 `judge()` 判定、不改阈值、不删报告行。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { classifyExtraByPageAsymmetry } from './compare.ts'

const item = (source: string, translation = source) => ({ source, translation })

describe('classifyExtraByPageAsymmetry', () => {
  it('没有多译段落 → 两类都为空', () => {
    const result = classifyExtraByPageAsymmetry(['some page text'], [])
    assert.deepEqual(result, { asymmetry: [], real: [] })
  })

  it('对方可见块里有该文本 → 记为真实差异', () => {
    const extra = [item('A paragraph about translation engines')]
    const result = classifyExtraByPageAsymmetry(
      ['A paragraph about translation engines and more'],
      extra,
    )
    assert.equal(result.real.length, 1)
    assert.equal(result.asymmetry.length, 0)
  })

  it('对方可见块里查不到 → 记为页面差异', () => {
    const extra = [item('11 月 7 日：美国读者请注意的重要更新')]
    const result = classifyExtraByPageAsymmetry(['ordinary article text'], extra)
    assert.equal(result.asymmetry.length, 1)
    assert.equal(result.real.length, 0)
  })

  it('长文本只取前 24 字符做探针（与 diagnose 工具同口径）', () => {
    const long =
      'A considerably longer see also link label that exceeds fifty characters in total length'
    const result = classifyExtraByPageAsymmetry(
      ['A considerably longer see also link label is present on their page'],
      [item(long)],
    )
    assert.equal(result.real.length, 1)
  })

  it('空白折叠 + 忽略大小写', () => {
    const result = classifyExtraByPageAsymmetry(
      ['  TRANSLATION   studies  '],
      [item('translation studies')],
    )
    assert.equal(result.real.length, 1)
  })

  it('对方没有任何可见块文本 → 全记为页面差异', () => {
    const result = classifyExtraByPageAsymmetry(['', '', ''], [item('a'), item('b')])
    assert.equal(result.asymmetry.length, 2)
    assert.equal(result.real.length, 0)
  })

  it('混合：一部分页面差异、一部分真实差异', () => {
    const result = classifyExtraByPageAsymmetry(
      ['The article body that both sessions saw.'],
      [
        item('The article body that both sessions saw.'),
        item('Temporary fundraising banner text'),
        item('Another temporary banner line'),
      ],
    )
    assert.equal(result.real.length, 1)
    assert.equal(result.asymmetry.length, 2)
  })

  it('源文本与译文都为空时不误判成页面存在', () => {
    const result = classifyExtraByPageAsymmetry(['anything'], [item('', '')])
    assert.equal(result.asymmetry.length, 1)
  })
})
