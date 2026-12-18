/**
 * 站点规则 `matchUrl()` 的通配语义（F-268）。
 *
 * ## 缺陷（2026-12-06 发现）
 *
 * `matchUrl()` 对**不含 `/` 的模式**只调 `matchHost()`，而它仅处理
 * `*.example.com`（前缀）与精确匹配 ⇒ 出厂规则里 **45 条纯主机模式含
 * 后缀/中间通配**（`shopee.*`、`www.amazon.*`、`pubmed*.pubmed*`…）
 * **永远不命中**，那些站点的规则形同不存在。
 *
 * 实测（真实出厂配置，142 条「纯主机 + 通配」模式）：
 * ```
 * shopee.*        → https://shopee.co.id/   修复前 false / 修复后 true
 * www.amazon.*    → https://www.amazon.de/  修复前 false / 修复后 true
 * pubmed*.pubmed* → …                       修复前 false / 修复后 true
 * ```
 *
 * ## 修复
 *
 * 含 `*` 的纯主机模式改走与「含路径」分支同一套 `safeWildcard` 展开，只比主机名。
 * 不含 `*` 时仍保留原语义（`example.com` 不匹配子域）。
 */

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it } from 'node:test'

import { matchUrl } from '../../src/shared/schema/site-rules.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')

describe('matchUrl 的通配语义', () => {
  it('后缀通配 `shopee.*` 命中各区域域名', () => {
    assert.equal(matchUrl('shopee.*', 'https://shopee.co.id/x'), true)
    assert.equal(matchUrl('shopee.*', 'https://shopee.sg/'), true)
  })

  it('后缀通配 `www.amazon.*` 命中各国站点', () => {
    assert.equal(matchUrl('www.amazon.*', 'https://www.amazon.de/'), true)
    assert.equal(matchUrl('www.amazon.*', 'https://www.amazon.co.jp/dp/1'), true)
  })

  it('中间通配 `funbe*.com` / `pubmed*.pubmed*` 命中', () => {
    assert.equal(matchUrl('funbe*.com', 'https://funbe123.com/'), true)
    // 模式含两段 `pubmed` ⇒ 域名也要两段
    assert.equal(matchUrl('pubmed*.pubmed*', 'https://pubmed1.pubmed2.com/'), true)
  })

  it('前缀通配 `*.wikipedia.org` 仍要求至少一段前缀（原语义不变）', () => {
    assert.equal(matchUrl('*.wikipedia.org', 'https://en.wikipedia.org/wiki/X'), true)
    // `*` 要求至少一段前缀 ⇒ 裸域不匹配（DESIGN §5.3）
    assert.equal(matchUrl('*.wikipedia.org', 'https://wikipedia.org/'), false)
  })

  it('无通配的纯主机名仍是精确匹配（不隐式匹配子域）', () => {
    assert.equal(matchUrl('example.com', 'https://example.com/'), true)
    assert.equal(matchUrl('example.com', 'https://sub.example.com/'), false)
  })

  it('含路径的模式行为不变（走 URL 分支）', () => {
    assert.equal(matchUrl('https://github.com/a/*', 'https://github.com/a/b'), true)
    assert.equal(matchUrl('twitter.com/settings*', 'https://twitter.com/settings/account'), true)
    assert.equal(matchUrl('https://github.com/a/*', 'https://github.com/c/d'), false)
  })

  it('真实出厂配置：每条纯主机+通配模式都能命中它自己推导出的域名', () => {
    const cfgPath = join(root, 'recovery-v1.36.5-unpack', 'original-1365', 'default_config.json')
    if (!existsSync(cfgPath)) return
    const cfg = JSON.parse(readFileSync(cfgPath, 'utf8')) as Record<string, unknown>
    const rules = (cfg.siteRules ?? cfg.rules ?? []) as Record<string, unknown>[]
    const patterns: string[] = []
    for (const r of rules) {
      for (const key of ['matches', 'excludeMatches']) {
        const v = r[key]
        if (!v) continue
        for (const p of Array.isArray(v) ? v : [v]) patterns.push(String(p))
      }
    }
    const hostOnlyWildcard = patterns.filter((p) => !p.includes('/') && p.includes('*'))
    assert.ok(
      hostOnlyWildcard.length >= 140,
      `应至少有 140 条纯主机+通配模式，实测 ${hostOnlyWildcard.length}`,
    )
    const failing = hostOnlyWildcard.filter((p) => {
      // 把 `*` 换成具体标签，得到「必然命中」的域名
      const host = p.replace(/\*/g, 'alpha')
      return !matchUrl(p, `https://${host}/`)
    })
    assert.deepEqual(failing.slice(0, 5), [], `${failing.length} 条模式无法命中自身域名`)
  })
})
