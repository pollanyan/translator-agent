/**
 * 自定义提供商的请求头修正规则（`declarativeNetRequest`）单测。
 *
 * 背景（用户 2026-12-01 主诉）：扩展内 `fetch` 到第三方网关会带
 * `Origin: chrome-extension://<id>`，很多 WAF 直接回 403 ——
 * 表现为「能获取可用模型（GET /models 不带 Origin），但测速 403」。
 *
 * 原版用**静态** DNR 规则枚举删除/改写这些头
 * （`~/translator-agent-original-plugin/request_modifier_rule.json` 的 3/4/5/315/316），
 * 本项目按用户配置**动态**生成等价规则。
 */

import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import {
  buildProviderHeaderRules,
  syncProviderHeaderRules,
  urlFilterForApiUrl,
} from '../../src/background/request-headers.ts'

describe('urlFilterForApiUrl', () => {
  it('保留端口号', () => {
    // ⚠️ 关键：`||` 域名锚后紧跟的是端口。
    // `||127.0.0.1/v1*` 匹配不到 `http://127.0.0.1:18096/v1/chat/completions`，
    // 本地网关 / 自建端口会全部失效（实测过，见 request-headers.ts 注释）。
    assert.equal(urlFilterForApiUrl('http://127.0.0.1:18096/v1'), '||127.0.0.1:18096/v1*')
  })

  it('去掉尾部斜杠', () => {
    assert.equal(urlFilterForApiUrl('https://api.example.com/v1/'), '||api.example.com/v1*')
    assert.equal(urlFilterForApiUrl('https://api.example.com/v1//'), '||api.example.com/v1*')
  })

  it('只填根路径时不留下多余的斜杠', () => {
    assert.equal(urlFilterForApiUrl('https://api.example.com'), '||api.example.com*')
    assert.equal(urlFilterForApiUrl('https://api.example.com/'), '||api.example.com*')
  })

  it('非 http(s) 地址返回 null（不是可请求的端点）', () => {
    assert.equal(urlFilterForApiUrl('ftp://x.test/v1'), null)
    assert.equal(urlFilterForApiUrl(''), null)
    assert.equal(urlFilterForApiUrl('not a url'), null)
  })
})

describe('buildProviderHeaderRules', () => {
  it('每个提供商一条规则，删除 origin 与 referer', () => {
    const rules = buildProviderHeaderRules(['https://api.example.com/v1'])
    assert.equal(rules.length, 1)
    const rule = rules[0]
    assert.equal(rule.action.type, 'modifyHeaders')
    assert.deepEqual(rule.action.requestHeaders, [
      { header: 'origin', operation: 'remove' },
      { header: 'referer', operation: 'remove' },
    ])
    assert.deepEqual(rule.condition.resourceTypes, ['xmlhttprequest'])
  })

  it('相同域名去重（用户可能配了同一网关的多个提供商）', () => {
    const rules = buildProviderHeaderRules([
      'https://api.example.com/v1',
      'https://api.example.com/v1/',
      'https://other.example.com/v1',
    ])
    assert.equal(rules.length, 2)
  })

  it('规则 id 从 1000 起连续分配（避开原版静态规则的 1-326）', () => {
    const rules = buildProviderHeaderRules([
      'https://a.test/v1',
      'https://b.test/v1',
      'https://c.test/v1',
    ])
    assert.deepEqual(
      rules.map((r) => r.id),
      [1000, 1001, 1002],
    )
  })

  it('跳过非法地址，不影响其余提供商', () => {
    const rules = buildProviderHeaderRules(['ftp://bad.test', 'https://good.test/v1'])
    assert.equal(rules.length, 1)
    assert.equal(rules[0].condition.urlFilter, '||good.test/v1*')
  })

  it('空输入返回空数组', () => {
    assert.deepEqual(buildProviderHeaderRules([]), [])
  })
})

describe('syncProviderHeaderRules', () => {
  const original = (globalThis as { chrome?: unknown }).chrome
  afterEach(() => {
    ;(globalThis as { chrome?: unknown }).chrome = original
  })

  /** 装一个最小 DNR 桩，记录调用。 */
  function installDnrStub(existing: { id: number }[]): {
    removed: number[]
    added: unknown[]
  } {
    const state = { removed: [] as number[], added: [] as unknown[] }
    ;(globalThis as { chrome?: unknown }).chrome = {
      declarativeNetRequest: {
        async getDynamicRules() {
          return existing
        },
        async updateDynamicRules(options: { removeRuleIds?: number[]; addRules?: unknown[] }) {
          state.removed = options.removeRuleIds ?? []
          state.added = options.addRules ?? []
        },
      },
    }
    return state
  }

  it('只清理自己那一段 id（>= 1000），不动别人的规则', async () => {
    // 原版静态规则 id 1-326 必须留下；只有动态段（>=1000）由我们清理。
    const state = installDnrStub([{ id: 3 }, { id: 315 }, { id: 1000 }, { id: 1005 }])
    const count = await syncProviderHeaderRules(['https://api.example.com/v1'])
    assert.deepEqual(state.removed, [1000, 1005])
    assert.equal(count, 1)
    assert.equal((state.added as unknown[]).length, 1)
  })

  it('浏览器没有 DNR API 时静默返回 0（不抛错，主流程不受影响）', async () => {
    ;(globalThis as { chrome?: unknown }).chrome = {}
    assert.equal(await syncProviderHeaderRules(['https://api.example.com/v1']), 0)
  })

  it('updateDynamicRules 抛错时返回 0（权限被拒也不影响翻译）', async () => {
    ;(globalThis as { chrome?: unknown }).chrome = {
      declarativeNetRequest: {
        async getDynamicRules() {
          return []
        },
        async updateDynamicRules() {
          throw new Error('permission denied')
        },
      },
    }
    assert.equal(await syncProviderHeaderRules(['https://api.example.com/v1']), 0)
  })
})
