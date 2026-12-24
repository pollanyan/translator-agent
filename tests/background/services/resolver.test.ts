/**
 * `src/background/services/resolver.ts` 单元测试（2026-11-13）。
 *
 * 用户验收暴露的断链根因之一：动态服务（自定义提供商 / 目录提供商）
 * 没有任何「服务 id → 可执行配置」的解析入口。本文件锁定解析语义：
 * 免费引擎、内置服务定义、目录提供商（含协议覆盖与凭据注入）、
 * 自定义提供商、未知服务显式返回 null（不得静默降级）。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  listConfiguredServices,
  resolveService,
} from '../../../src/background/services/resolver.ts'
import { AiTranslationService } from '../../../src/background/services/ai.ts'
import { createService } from '../../../src/background/services/registry.ts'
import type { CustomProvider } from '../../../src/shared/schema/custom-provider.ts'

const BASE_CTX = {
  customProviders: [] as CustomProvider[],
  credentials: {} as Record<string, { apiKey: string }>,
  builtinOverrides: {} as Record<
    string,
    {
      apiUrl?: string
      apiProtocol?: 'openai-chat-completions' | 'openai-responses' | 'anthropic-messages'
      models?: { modelId: string }[]
    }
  >,
}

/** 自定义提供商样本（多处复用）。 */
const ACME: CustomProvider = {
  providerId: 'acme',
  displayName: 'Acme 网关',
  apiUrl: 'https://gw.acme.io/v1',
  apiProtocol: 'openai-chat-completions',
  models: [{ modelId: 'acme-large' }],
}

describe('resolveService：免费引擎', () => {
  it('google / bing 直接命中且不需要凭据', () => {
    for (const id of ['google', 'bing']) {
      const resolved = resolveService(id, BASE_CTX)
      assert.ok(resolved)
      assert.equal(resolved.factory, id)
      assert.equal(resolved.requiresCredential, false)
      assert.ok(resolved.label.length > 0)
    }
  })
})

describe('resolveService：内置服务定义', () => {
  it('openai / claude / gemini / deepl 命中且注入凭据', () => {
    const ctx = { ...BASE_CTX, credentials: { openai: { name: 'openai', apiKey: 'sk-oai' } } }
    const resolved = resolveService('openai', ctx)
    assert.ok(resolved)
    assert.equal(resolved.factory, 'openai')
    assert.equal(resolved.config.apiKey, 'sk-oai')
    assert.equal(resolved.config.extends, 'ai')
  })

  it('无凭据时不注入 apiKey 字段', () => {
    const resolved = resolveService('claude', BASE_CTX)
    assert.ok(resolved)
    assert.equal(resolved.config.apiKey, undefined)
  })
})

describe('resolveService：内置目录提供商', () => {
  it('deepseek 默认 openai 协议：端点路径 /chat/completions，模型取目录首个', () => {
    const ctx = { ...BASE_CTX, credentials: { deepseek: { name: 'deepseek', apiKey: 'sk-ds' } } }
    const resolved = resolveService('deepseek', ctx)
    assert.ok(resolved)
    assert.equal(resolved.factory, 'openai')
    assert.equal(resolved.label, 'DeepSeek')
    assert.equal(resolved.config.baseUrlApiPath, '/chat/completions')
    assert.equal(resolved.config.model, 'deepseek-flash')
    assert.equal(resolved.config.apiKey, 'sk-ds')
    assert.equal(resolved.config.headerConfigs, undefined)
  })

  it('覆盖为 anthropic 协议：切 claude 工厂并带 Anthropic 头', () => {
    const ctx = {
      ...BASE_CTX,
      credentials: { minimax: { name: 'minimax', apiKey: 'sk-mm' } },
      builtinOverrides: {
        minimax: {
          apiProtocol: 'anthropic-messages' as const,
          models: [{ modelId: 'MiniMax-M3' }],
        },
      },
    }
    const resolved = resolveService('minimax', ctx)
    assert.ok(resolved)
    assert.equal(resolved.factory, 'claude')
    assert.equal(resolved.config.baseUrlApiPath, '/messages')
    assert.equal(resolved.config.model, 'MiniMax-M3')
    assert.equal(
      (resolved.config.headerConfigs as Record<string, string>)['anthropic-version'],
      '2023-06-01',
    )
    assert.equal(resolved.config.placeholderDelimiters?.join(','), '{{,}},code')
  })

  it('apiUrl 可被用户覆盖', () => {
    const ctx = {
      ...BASE_CTX,
      credentials: { deepseek: { name: 'deepseek', apiKey: 'k' } },
      builtinOverrides: { deepseek: { apiUrl: 'https://proxy.example/v1' } },
    }
    const resolved = resolveService('deepseek', ctx)
    assert.equal(resolved?.config.apiUrl, 'https://proxy.example/v1')
  })
})

describe('resolveService：自定义提供商', () => {
  it('按 providerId 匹配并构造 openai 工厂配置', () => {
    const ctx = { ...BASE_CTX, customProviders: [ACME] }
    const resolved = resolveService('acme', ctx)
    assert.ok(resolved)
    assert.equal(resolved.factory, 'openai')
    assert.equal(resolved.label, 'Acme 网关')
    assert.equal(resolved.config.apiUrl, 'https://gw.acme.io/v1')
    assert.equal(resolved.config.model, 'acme-large')
  })

  it('注入凭据', () => {
    const ctx = {
      ...BASE_CTX,
      customProviders: [ACME],
      credentials: { acme: { name: 'acme', apiKey: 'sk-acme' } },
    }
    assert.equal(resolveService('acme', ctx)?.config.apiKey, 'sk-acme')
  })
})

describe('resolveService：未知服务', () => {
  it('返回 null（调用方必须显式报错，不得静默降级）', () => {
    assert.equal(resolveService('never-configured', BASE_CTX), null)
  })
})

/** 端点断言只对 AI 服务成立 ⇒ 先断言类型再取端点（避免 `as unknown as` 强转）。 */
function endpointOf(service: ReturnType<typeof createService>): string {
  assert.ok(service instanceof AiTranslationService, '应为 AiTranslationService 实例')
  return service.getEndpoint()
}

describe('内置 openai / claude 默认端点（2026-12-24 修复回归）', () => {
  it('openai 默认 apiUrl 是不含端点路径的基址，避免 /chat/completions 重复', () => {
    const resolved = resolveService('openai', BASE_CTX)
    assert.ok(resolved)
    assert.equal(resolved.config.apiUrl, 'https://api.openai.com/v1')
    assert.equal(resolved.config.baseUrlApiPath, '/chat/completions')
    assert.equal(
      endpointOf(createService(resolved.factory, resolved.config)),
      'https://api.openai.com/v1/chat/completions',
    )
  })

  it('claude 默认 apiUrl 是 Anthropic 域名，而非回退到 api.openai.com', () => {
    const resolved = resolveService('claude', BASE_CTX)
    assert.ok(resolved)
    assert.equal(resolved.config.apiUrl, 'https://api.anthropic.com/v1')
    assert.equal(resolved.config.baseUrlApiPath, '/messages')
    assert.equal(
      endpointOf(createService(resolved.factory, resolved.config)),
      'https://api.anthropic.com/v1/messages',
    )
  })

  it('ClaudeTranslationService 缺省 apiUrl 时也不回退到 OpenAI 域名', () => {
    assert.equal(
      endpointOf(createService('claude', { requestTimeout: 1000 })),
      'https://api.anthropic.com/v1/messages',
    )
  })
})

describe('listConfiguredServices：下拉合并语义', () => {
  it('免费引擎恒在前，其后是已配置服务', () => {
    const ctx = {
      customProviders: [ACME],
      credentials: { deepseek: { name: 'deepseek', apiKey: 'k' } },
      builtinOverrides: {},
    }
    const services = listConfiguredServices(ctx)
    assert.deepEqual(
      services.slice(0, 2).map((s) => s.id),
      ['google', 'bing'],
    )
    const ids = services.map((s) => s.id)
    assert.ok(ids.includes('deepseek'))
    assert.ok(ids.includes('acme'))
    // 未配置凭据的目录提供商 / 内置 AI 服务不出现
    assert.ok(!ids.includes('kimi'))
    assert.ok(!ids.includes('openai'))
  })
})
