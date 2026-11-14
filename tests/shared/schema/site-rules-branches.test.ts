/**
 * `src/shared/schema/site-rules.ts` **分支覆盖**补测。
 *
 * 已有 `tests/shared/site-rules.test.ts` 覆盖了主干路径；这里补边界分支：
 *   - `matchUrl`：空 pattern、无效正则、超长 URL 截断、`hostOf` 兜底；
 *   - `matchHost`：空 host、`*.` 前缀为空 / 含点；
 *   - `selectMatchingRules`：`excludeMatches` 排除、`selectorMatches` 命中。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  hostOf,
  matchUrl,
  selectMatchingRules,
  toArray,
  type SiteRule,
} from '../../../src/shared/schema/site-rules.ts'

describe('matchUrl 的边界分支', () => {
  it('空 pattern → false（不进入任何匹配逻辑）', () => {
    assert.equal(matchUrl('', 'https://example.com'), false)
  })

  it('hostOf 解析失败时用正则兜底', () => {
    // 不是合法 URL ⇒ new URL 抛错 ⇒ 走正则分支
    assert.equal(hostOf('example.com/path'), 'example.com')
    assert.equal(hostOf(''), '')
  })

  it('hostOf 解析失败且正则也不匹配 → 空串', () => {
    assert.equal(hostOf('///'), '')
  })

  it('无 scheme 的 URL 自动补 https 后匹配', () => {
    assert.equal(matchUrl('example.com/path', 'example.com/path'), true)
  })

  it('超长 URL 被截断到 MAX_TEST_TEXT_LENGTH 后再匹配', () => {
    const long = `https://example.com/${'a'.repeat(5000)}`
    // 截断后前缀仍匹配 ⇒ true（走到 length > MAX 的分支）
    assert.equal(matchUrl('https://example.com/*', long), true)
  })

  it('非法正则源（safeWildcard 返回 null）→ false', () => {
    // 括号不闭合 ⇒ safeWildcard 构造失败
    assert.equal(matchUrl('https://example.com/[a-', 'https://example.com/x'), false)
  })

  it('主机名模式对空 host → false', () => {
    assert.equal(matchUrl('example.com', ''), false)
  })

  it('*. 通配：前缀为空（host 恰为后缀）→ false', () => {
    assert.equal(matchUrl('*.example.com', 'https://example.com/'), false)
  })

  it('*. 通配：前缀含点（多级子域）→ false', () => {
    assert.equal(matchUrl('*.example.com', 'https://a.b.example.com/'), false)
  })

  it('*. 通配：单段前缀 → true', () => {
    assert.equal(matchUrl('*.example.com', 'https://api.example.com/x'), true)
  })

  it('精确主机名不匹配子域', () => {
    assert.equal(matchUrl('example.com', 'https://api.example.com/'), false)
  })
})

describe('selectMatchingRules 的排除与选择器分支', () => {
  const rules: SiteRule[] = [
    { id: 'keep', matches: 'example.com' },
    { id: 'excluded', matches: 'example.com', excludeMatches: 'example.com/private*' },
    { id: 'by-selector', selectorMatches: ['#main'] },
    { id: 'no-match' },
  ]

  it('excludeMatches 命中 → 该规则被排除', () => {
    const matched = selectMatchingRules(rules, 'https://example.com/private/secret')
    assert.deepEqual(
      matched.map((r) => r.id),
      ['keep'],
    )
  })

  it('selectorMatches 命中 → 规则被应用', () => {
    const matched = selectMatchingRules(rules, 'https://other.com/', ['#main'])
    assert.deepEqual(
      matched.map((r) => r.id),
      ['by-selector'],
    )
  })

  it('selectorMatches 不命中且 URL 不命中 → 规则被排除', () => {
    const matched = selectMatchingRules(rules, 'https://other.com/', [])
    assert.deepEqual(matched, [])
  })

  it('excludeMatches 为数组时同样生效', () => {
    const arrayRules: SiteRule[] = [
      {
        id: 'multi-exclude',
        matches: 'example.com',
        excludeMatches: ['example.com/a*', 'example.com/b*'],
      },
    ]
    assert.deepEqual(selectMatchingRules(arrayRules, 'https://example.com/a/x'), [])
    assert.equal(selectMatchingRules(arrayRules, 'https://example.com/c/x').length, 1)
  })

  it('matches 为数组时任一命中即算命中', () => {
    const arrayRules: SiteRule[] = [{ id: 'multi', matches: ['a.example.org', 'b.example.org'] }]
    assert.equal(selectMatchingRules(arrayRules, 'https://b.example.org/x').length, 1)
  })

  it('空规则数组 → 空结果', () => {
    assert.deepEqual(selectMatchingRules([], 'https://example.com/'), [])
  })
})

describe('toArray 的边界', () => {
  it('空字符串 → 单元素数组（空串）', () => {
    assert.deepEqual(toArray(''), [''])
  })

  it('空数组 → 空数组', () => {
    assert.deepEqual(toArray([]), [])
  })
})
