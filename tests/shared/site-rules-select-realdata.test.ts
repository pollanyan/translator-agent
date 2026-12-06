/**
 * 用**真实出厂配置**验证规则选择链路（`selectMatchingRules`）。
 *
 * 上一轮（F-268）修好 `matchUrl` 的通配后，这里验证**端到端**：
 * 每条规则能否用自己的 `matches` 模式推导出的 URL **选回自己**。
 *
 * 这比单测「某个模式匹配某个 URL」强得多 —— 它跑的是全部 784 条真实规则。
 */

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it } from 'node:test'

import { selectMatchingRules } from '../../src/shared/schema/site-rules.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const cfgPath = join(root, 'recovery-v1.35.4-unpack', 'original-1354', 'default_config.json')
const available = existsSync(cfgPath)

interface Rule {
  id?: string
  matches?: string | string[]
  excludeMatches?: string | string[]
  [k: string]: unknown
}

function loadRules(): Rule[] {
  const cfg = JSON.parse(readFileSync(cfgPath, 'utf8')) as Record<string, unknown>
  return (cfg.siteRules ?? cfg.rules ?? []) as unknown as Rule[]
}

/**
 * 把 `matches` 里的第一个模式变成**必然命中**的 URL。
 *
 * ⚠️ **不加末尾斜杠** —— 原版模式本身不带（如 `old.reddit.com` 后接通配段
 * 再 `.compact`），加了反而失配（实测 `oldReddit` 因此被误判为「选不中自己」）。
 */
function concretize(rule: Rule): string | null {
  const v = rule.matches
  if (!v) return null
  const first = Array.isArray(v) ? v[0] : v
  if (!first) return null
  const replaced = String(first).replace(/\*/g, 'alpha')
  return replaced.includes('://') ? replaced : `https://${replaced}`
}

describe('真实出厂配置的规则选择', () => {
  it('每条含 matches 的规则都能用自己推导的 URL 选回自己', { skip: !available }, () => {
    const rules = loadRules()
    const withMatches = rules.filter((r) => r.matches)
    assert.ok(withMatches.length >= 780, `应有至少 780 条含 matches，实测 ${withMatches.length}`)

    const missed: string[] = []
    for (const rule of withMatches) {
      const url = concretize(rule)
      if (!url) continue
      const selected = selectMatchingRules(rules as never, url, null)
      if (!selected.some((x) => (x as Rule).id === rule.id)) {
        missed.push(`${rule.id} ← ${url.slice(0, 50)}`)
      }
    }
    assert.deepEqual(missed.slice(0, 5), [], `${missed.length} 条规则选不中自己`)
  })

  it('selectorMatches 传 null 不抛错（F-269）', { skip: !available }, () => {
    const rules = loadRules()
    // 默认参数 `= []` 只在 undefined 时生效 ⇒ 显式 null 曾导致
    // `selectorMatches.includes` 抛「Cannot read properties of null」
    assert.doesNotThrow(() => selectMatchingRules(rules as never, 'https://example.com/', null))
    assert.doesNotThrow(() => selectMatchingRules(rules as never, 'https://example.com/', []))
    assert.doesNotThrow(() => selectMatchingRules(rules as never, 'https://example.com/'))
  })

  it('selectorMatches 命中时选中该规则', { skip: !available }, () => {
    const rules = loadRules()
    const rule = rules.find((r) => r.selectorMatches)
    assert.ok(rule, '出厂配置里应有含 selectorMatches 的规则')
    const selectors = (
      Array.isArray(rule.selectorMatches) ? rule.selectorMatches : [rule.selectorMatches as string]
    ) as string[]
    const selected = selectMatchingRules(rules as never, 'https://unmatched.example/', selectors)
    assert.ok(
      selected.some((x) => (x as Rule).id === rule.id),
      `selectorMatches 命中时应选中 ${rule.id}`,
    )
  })
})
