/**
 * 服务注册表与降级链测试。
 *
 * 对照证据：docs/delivery/DESIGN.md §4.1（支持的 6 类）、§4.6.1（降级链）
 * 参见 recovery-v1.34.4-unpack/wakaru-unpack/content_main/lse.js（`sendMessageStreamByFallback`）。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  FREE_ENGINE_FALLBACK_CHAIN,
  FREE_SERVICE_CONFIGS,
  FallbackExhaustedError,
  createService,
  isRefusalResponse,
  isSupportedService,
  translateWithFallback,
} from '../../../src/background/services/registry.ts'
import { DEFAULT_IGNORE_RES_REGEXS } from '../../../src/shared/schema/ai-common-settings.ts'

describe('isSupportedService', () => {
  it('支持的 6 类（DESIGN §4.1）', () => {
    for (const id of ['google', 'bing', 'deepl', 'openai', 'claude', 'gemini']) {
      assert.ok(isSupportedService(id), `${id} 应被支持`)
    }
  })

  it('未支持的服务返回 false', () => {
    assert.equal(isSupportedService('volc'), false)
    assert.equal(isSupportedService('free-model'), false)
  })
})

describe('createService', () => {
  it('支持的服务返回实例', () => {
    const service = createService('google', FREE_SERVICE_CONFIGS.google)
    assert.ok(service)
    assert.equal(service?.constructor.name, 'GoogleTranslationService')
  })

  it('不支持的服务返回 null', () => {
    assert.equal(createService('volc', {}), null)
  })
})

describe('降级链', () => {
  it('免费引擎降级链为 google → bing（DESIGN §4.6.1）', () => {
    assert.deepEqual([...FREE_ENGINE_FALLBACK_CHAIN], ['google', 'bing'])
  })

  it('首选引擎成功时不降级', async () => {
    // 用 stub fetch 隔离网络（单测不打真网络）
    const originalFetch = globalThis.fetch
    let callCount = 0
    globalThis.fetch = (async () => {
      callCount++
      // 原版 Google 响应结构：{ data: [ [ [text, ...] ] ] }
      // 证据：EP.js —— s.data.map(u => Array.isArray(u) ? u[0] : u)
      return new Response(JSON.stringify({ data: [[['译文', '原文', null, null, 1]]] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }) as typeof fetch

    try {
      const outcome = await translateWithFallback(
        FREE_ENGINE_FALLBACK_CHAIN,
        FREE_SERVICE_CONFIGS,
        { text: ['hello'], from: 'en', to: 'zh-CN' },
      )
      assert.equal(outcome.serviceId, 'google')
      assert.deepEqual(outcome.attempted, ['google'], '首选成功就不该再试 bing')
      assert.equal(callCount, 1, '只应发起一次请求')
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  it('首选失败时降级到备用引擎', async () => {
    const originalFetch = globalThis.fetch
    const called: string[] = []
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('googleapis.com') || url.includes('google.com')) {
        called.push('google')
        return new Response('{}', { status: 500 })
      }
      called.push('bing')
      return new Response(JSON.stringify([{ translations: [{ text: '译文' }] }]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }) as typeof fetch

    try {
      const outcome = await translateWithFallback(
        FREE_ENGINE_FALLBACK_CHAIN,
        FREE_SERVICE_CONFIGS,
        { text: ['hello'], from: 'en', to: 'zh-CN' },
      )
      assert.equal(outcome.serviceId, 'bing')
      assert.deepEqual(outcome.attempted, ['google', 'bing'])
      assert.equal(outcome.errors.length, 1, '应记录 google 的失败')
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  it('全部失败时抛 FallbackExhaustedError', async () => {
    const originalFetch = globalThis.fetch
    globalThis.fetch = (async () => new Response('{}', { status: 500 })) as typeof fetch

    try {
      await assert.rejects(
        () =>
          translateWithFallback(['google'], FREE_SERVICE_CONFIGS, {
            text: ['x'],
            from: 'en',
            to: 'zh-CN',
          }),
        FallbackExhaustedError,
      )
    } finally {
      globalThis.fetch = originalFetch
    }
  })
})

describe('isRefusalResponse', () => {
  it('命中拒答正则（DESIGN §4.5.4）', () => {
    assert.ok(isRefusalResponse('抱歉，我无法完成这个请求', DEFAULT_IGNORE_RES_REGEXS))
    assert.ok(isRefusalResponse("I'm sorry, but I cannot help", DEFAULT_IGNORE_RES_REGEXS))
  })

  it('正常译文不命中', () => {
    assert.equal(isRefusalResponse('这是正常的译文内容', DEFAULT_IGNORE_RES_REGEXS), false)
  })

  it('无效正则不影响其它匹配', () => {
    assert.equal(isRefusalResponse('正常内容', ['[invalid', '^正常$']), false)
    assert.ok(isRefusalResponse('正常', ['[invalid', '^正常$']))
  })
})
