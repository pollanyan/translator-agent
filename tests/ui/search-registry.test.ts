/**
 * `ORIGINAL_SEARCH_REGISTRY` 的**日常自包含约束**：id 唯一、route 合法。
 *
 * 与 `recovery-v1.36.5-unpack/original-1365/locales/zh-CN.json` 的逐条文案对齐
 * 属于原版对齐路径（`tests/align/search-registry-locale-align.test.ts`），
 * 仅在 `npm run test:align` / `npm run check:align` 运行。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { ORIGINAL_SEARCH_REGISTRY } from '../../src/ui/options-modern/search-registry.ts'

describe('ORIGINAL_SEARCH_REGISTRY', () => {
  it('id 唯一（重复会让搜索定位到错误元素）', () => {
    const ids = ORIGINAL_SEARCH_REGISTRY.map((e) => e.id)
    const dupes = ids.filter((id, i) => ids.indexOf(id) !== i)
    assert.deepEqual([...new Set(dupes)], [], `重复 id：${[...new Set(dupes)].join(', ')}`)
  })

  it('route 非空且不含 `#`（原版导航哈希去掉 `#`）', () => {
    const bad = ORIGINAL_SEARCH_REGISTRY.filter((e) => !e.route || e.route.includes('#'))
    assert.deepEqual(
      bad.map((e) => e.id),
      [],
      'route 必须非空且不含 #',
    )
  })
})
