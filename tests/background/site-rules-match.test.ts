/**
 * `src/background/site-rules.ts` · **成功加载 + 全部导出分支**。
 *
 * 与 `site-rules-load.test.ts`（失败降级）分开成独立文件：
 * 两个文件是独立进程 ⇒ 各自拿到**独立的模块实例** ⇒ 模块级 `cached`
 * 互不干扰；同时两个文件用**同一 URL** ⇒ Node 原生覆盖率会正确合并。
 *
 * ⚠️ 不要再用 `?scenario=N` 造多个实例：Node 覆盖率对不同 URL 的同名模块
 * **只保留其中一条**，会把其它实例的覆盖数据丢掉（实测已证）。
 */

import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import type { UserSettings } from '../../src/shared/schema/user-settings.ts'

import {
  applySiteRules,
  matchSiteRuleIds,
  matchSiteRules,
} from '../../src/background/site-rules.ts'

type ChromeStub = { runtime: { getURL: (path: string) => string } }

const g = globalThis as unknown as { chrome?: ChromeStub }
const originalChrome = g.chrome
const originalFetch = globalThis.fetch

/** 规则集：覆盖 URL 命中、excludeMatches 排除、数组 matches、以及无 id 的兜底分支。 */
const RULES = [
  { id: 'wiki', matches: 'en.wikipedia.org', selectors: ['#mw-content'] },
  { id: 'docs', matches: 'example.com/docs/*', excludeMatches: 'example.com/docs/private*' },
  { id: 'multi', matches: ['a.example.org', 'b.example.org'] },
  { matches: 'noid.example.net' },
  // 站点**建议**的翻译模式（原版 `pdf` / `mfacebook` 两条规则的做法）。
  { id: 'pdf', matches: 'pdf.example.com/*', translationMode: 'translation' },
  // 后命中的规则覆盖前一条（mergeRule 裸键语义）。
  { id: 'dual-force', matches: 'pdf.example.com/*', translationMode: 'dual' },
]

const settings = { generalRule: { selectors: ['original'] } } as unknown as UserSettings

afterEach(() => {
  if (originalChrome === undefined) delete g.chrome
  else g.chrome = originalChrome
  globalThis.fetch = originalFetch
})

describe('site-rules.ts · 成功加载并缓存 + 全部导出分支', () => {
  it('只读一次（fetch / getURL 均仅一次），并覆盖 applySiteRules / matchSiteRuleIds / matchSiteRules', async () => {
    const fetchCalls = { n: 0 }
    const getUrlCalls = { n: 0 }
    g.chrome = {
      runtime: {
        getURL: (path: string) => {
          getUrlCalls.n += 1
          return `chrome-extension://test/${path}`
        },
      },
    }
    globalThis.fetch = (async () => {
      fetchCalls.n += 1
      return new Response(JSON.stringify(RULES))
    }) as typeof fetch

    const wikiUrl = 'https://en.wikipedia.org/wiki/Foo'

    // 首次调用（带 url）触发加载；命中规则后进入 mergeRule 合并循环
    const applied = await applySiteRules(settings, wikiUrl)
    assert.deepEqual(applied.generalRule.selectors, ['#mw-content'])
    assert.notEqual(applied, settings)

    // 后续全部命中缓存，不再 fetch
    assert.deepEqual(await matchSiteRuleIds(wikiUrl), ['wiki'])
    assert.deepEqual(await matchSiteRules(wikiUrl), {
      total: 6,
      matched: [{ id: 'wiki', matches: [] }], // matches 为字符串 → []
      translationMode: null,
    })

    // applySiteRules：url 为空 / 无匹配 / 被 excludeMatches 排除 → 原样返回同一对象
    assert.equal(await applySiteRules(settings, undefined), settings)
    assert.equal(await applySiteRules(settings, 'https://unrelated.com'), settings)
    assert.equal(
      await applySiteRules(settings, 'https://example.com/docs/private-secret'),
      settings,
    )

    // matchSiteRuleIds：url 为空 → []
    assert.deepEqual(await matchSiteRuleIds(undefined), [])

    // 数组 matches → map(String) 分支；docs 命中（字符串 matches → []）
    assert.deepEqual(await matchSiteRuleIds('https://a.example.org/page'), ['multi'])
    assert.deepEqual(await matchSiteRules('https://a.example.org/page'), {
      total: 6,
      matched: [{ id: 'multi', matches: ['a.example.org', 'b.example.org'] }],
      translationMode: null,
    })
    assert.deepEqual(await matchSiteRuleIds('https://example.com/docs/getting-started'), ['docs'])
    assert.deepEqual(await matchSiteRules('https://example.com/docs/getting-started'), {
      total: 6,
      matched: [{ id: 'docs', matches: [] }],
      translationMode: null,
    })

    // 无 id 规则 → String(rule.id ?? '') 的兜底分支
    assert.deepEqual(await matchSiteRuleIds('https://noid.example.net/anything'), [''])
    assert.deepEqual(await matchSiteRules('https://noid.example.net/anything'), {
      total: 6,
      matched: [{ id: '', matches: [] }],
      translationMode: null,
    })

    // matchSiteRules：url 为空 → total=rules.length, matched=[]
    assert.deepEqual(await matchSiteRules(undefined), {
      total: 6,
      matched: [],
      translationMode: null,
    })

    // 关键断言：只读一次，getURL 也只调一次
    assert.equal(fetchCalls.n, 1)
    assert.equal(getUrlCalls.n, 1)
  })
})

describe('site-rules.ts · 站点建议的翻译模式（translationMode）', () => {
  it('命中规则时返回合并后的 translationMode（后者覆盖前者）', async () => {
    g.chrome = { runtime: { getURL: (path: string) => `chrome-extension://test/${path}` } }
    globalThis.fetch = (async () => new Response(JSON.stringify(RULES))) as typeof fetch

    const reply = await matchSiteRules('https://pdf.example.com/a')
    assert.equal(reply.translationMode, 'dual', '后命中的规则应覆盖前一条')
    assert.deepEqual(
      reply.matched.map((r) => r.id),
      ['pdf', 'dual-force'],
    )
  })
})
