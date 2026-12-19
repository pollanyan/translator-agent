/**
 * 用**真实出厂配置**验证规则合并（SPEC §7.4「站点规则 / 术语库 / 配置项」一行）。
 *
 * 该行的 E2E 列为空 —— 但站点规则是**纯数据逻辑**，不需要真浏览器，
 * 真正需要的是「拿 814 条真实规则跑一遍，确认合并不炸、指令都解析对」。
 *
 * 缺 `recovery-v1.36.5-unpack/` 时整组 skip（与其它取证类测试同策）。
 */

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it } from 'node:test'

import type { SiteRule } from '../../src/shared/schema/site-rules.ts'
import { mergeRule, parseMergeDirective } from '../../src/shared/schema/site-rules.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const cfgPath = join(root, 'recovery-v1.36.5-unpack', 'original-1365', 'default_config.json')
const available = existsSync(cfgPath)

interface RealRule {
  id?: string
  [k: string]: unknown
}

function loadRules(): RealRule[] {
  const cfg = JSON.parse(readFileSync(cfgPath, 'utf8')) as Record<string, unknown>
  return (cfg.siteRules ?? cfg.rules ?? []) as RealRule[]
}

describe('真实出厂配置的规则合并', () => {
  it('814 条规则全部可合并，无一抛错', { skip: !available }, () => {
    const rules = loadRules()
    assert.equal(rules.length, 814, '出厂规则数应为 814')
    const base = { translationArea: 'main' }
    for (const rule of rules) {
      assert.doesNotThrow(
        () => mergeRule(base, rule as unknown as SiteRule),
        `规则 ${rule.id} 合并抛错`,
      )
    }
  })

  it('每条 `.add_v.[x.y.z]` 都能解析出 kind / key / minVersion', { skip: !available }, () => {
    const rules = loadRules()
    let checked = 0
    for (const rule of rules) {
      for (const field of Object.keys(rule)) {
        if (!field.includes('add_v')) continue
        const d = parseMergeDirective(field)
        assert.equal(d.kind, 'add-versioned', `${rule.id} 的 ${field} 应解析为 add-versioned`)
        assert.ok(d.key && d.key.length > 0, `${field} 应解析出目标键`)
        assert.ok(typeof d.minVersion === 'number' && d.minVersion > 0, `${field} 应解析出版本号`)
        checked += 1
      }
    }
    assert.ok(checked >= 40, `应检查到至少 40 条版本指令，实测 ${checked}`)
  })

  it('版本门槛真的生效：低于 minVersion 不应用，高于则应用', { skip: !available }, () => {
    // 真实样例：`isEbookBuilder` 的 `preTranslateLimiter.add_v.[1.12.1]`
    const rule = { id: 't', 'preTranslateLimiter.add_v.[1.12.1]': { x: 1 } }
    const low = mergeRule({ preTranslateLimiter: { base: 1 } }, rule, '1.10.0')
    assert.deepEqual(low.preTranslateLimiter, { base: 1 }, '低版本不应合并')
    const high = mergeRule({ preTranslateLimiter: { base: 1 } }, rule, '1.20.0')
    assert.deepEqual(high.preTranslateLimiter, { base: 1, x: 1 }, '高版本应合并')
  })

  it('裸键只替换消费清单里的字段（防止规则污染未知字段）', { skip: !available }, () => {
    // `id` 必须永远被忽略
    // `matches` 是 CONSUMED_RULE_FIELDS 里的真实字段
    const out = mergeRule<Record<string, unknown>>({ matches: ['a'] }, {
      id: 'x',
      matches: ['b'],
    } as SiteRule)
    assert.equal(out.id, undefined, 'id 不应写进配置')
    assert.deepEqual(out.matches, ['b'], '消费清单内的字段应被替换')
    // 未登记的字段应被丢弃
    const out2 = mergeRule<Record<string, unknown>>({}, {
      __evilField__: 'boom',
    } as unknown as SiteRule)
    assert.equal(out2.__evilField__, undefined, '未登记字段不应写进配置')
  })
})

/**
 * 合并**结果**的正确性（不只是「不抛错」）。
 *
 * 上一组验证「814 条都能合并」，这一组验证「合并出来的值对不对」。
 * 三种指令的真实用量（2026-12-06 统计）：
 * `.add` 对象 449 / `.add` 数组 622 / `.remove` 107。
 */
describe('合并指令的语义（真实数据用量支撑）', () => {
  it('`.add` 遇到对象 ⇒ **浅合并**（原版 `Rr()`）', () => {
    const out = mergeRule<Record<string, unknown>>({ bodyRule: { a: 1 } }, {
      id: 't',
      'bodyRule.add': { b: 2 },
    } as unknown as SiteRule)
    assert.deepEqual(out.bodyRule, { a: 1, b: 2 })
  })

  it('`.add` 遇到数组 ⇒ 追加到末尾', () => {
    const out = mergeRule<Record<string, unknown>>({ selectors: ['x'] }, {
      id: 't',
      'selectors.add': ['y'],
    } as unknown as SiteRule)
    assert.deepEqual(out.selectors, ['x', 'y'])
  })

  it('`.add` 遇到缺失的目标键 ⇒ 从空数组起追加', () => {
    const out = mergeRule<Record<string, unknown>>({}, {
      id: 't',
      'selectors.add': ['a'],
    } as unknown as SiteRule)
    assert.deepEqual(out.selectors, ['a'])
  })

  it('`.remove` ⇒ 从数组移除匹配元素（未命中的保留）', () => {
    const out = mergeRule<Record<string, unknown>>({ selectors: ['x', 'y', 'z'] }, {
      id: 't',
      'selectors.remove': ['y'],
    } as unknown as SiteRule)
    assert.deepEqual(out.selectors, ['x', 'z'])
  })

  it(
    '真实数据：`.replace.[1.24.5]` 替换生效（medium / amazon / ft 等 7 处）',
    { skip: !available },
    () => {
      const rules = loadRules()
      const replaceFields: string[] = []
      for (const rule of rules) {
        for (const field of Object.keys(rule)) {
          if (!/\.replace\.\[\d+(?:\.\d+)*\]$/.test(field)) continue
          replaceFields.push(field)
          const d = parseMergeDirective(field)
          assert.equal(d.kind, 'replace', `${rule.id} 的 ${field} 应解析为 replace`)
          assert.ok(d.key && d.key.length > 0)
        }
      }
      assert.equal(replaceFields.length, 7, `真实规则应含 7 处 .replace.[版本]`)

      const medium = rules.find((r) => r.id === 'medium')
      assert.ok(medium)
      const mediumOut = mergeRule<Record<string, unknown>>(
        { selectors: ['h1'] },
        medium as unknown as SiteRule,
      )
      assert.deepEqual(mediumOut.selectors, [], 'medium.selectors.replace ⇒ []')

      const ft = rules.find((r) => r.id === 'ft')
      assert.ok(ft)
      const ftOut = mergeRule<Record<string, unknown>>(
        { excludeSelectors: ['.keep', 'footer'] },
        ft as unknown as SiteRule,
      )
      assert.deepEqual(ftOut.excludeSelectors, [
        'footer',
        '[aria-labelledby=cookie-banner-aria-label]',
      ])

      const amazon = rules.find((r) => r.id === 'amazon')
      assert.ok(amazon)
      const amazonOut = mergeRule<Record<string, unknown>>(
        { paragraphMinTextCount: 2, repeatTranslateNum: 5 },
        amazon as unknown as SiteRule,
      )
      assert.equal(amazonOut.paragraphMinTextCount, 1)
      assert.equal(amazonOut.repeatTranslateNum, 0)
    },
  )

  it(
    '真实数据：`.add` / `.remove` 的三种指令都已出现（防止统计口径漂移）',
    { skip: !available },
    () => {
      const rules = loadRules()
      let addObj = 0
      let addArr = 0
      let rem = 0
      for (const r of rules) {
        for (const k of Object.keys(r)) {
          if (/\.add$/.test(k)) {
            if (typeof r[k] === 'object' && !Array.isArray(r[k])) addObj += 1
            else addArr += 1
          }
          if (/\.remove$/.test(k)) rem += 1
        }
      }
      assert.ok(addObj > 400, `.add 对象应 >400，实测 ${addObj}`)
      assert.ok(addArr > 600, `.add 数组应 >600，实测 ${addArr}`)
      assert.ok(rem > 100, `.remove 应 >100，实测 ${rem}`)
    },
  )
})
