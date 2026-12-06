/**
 * 「获取可用模型」单测（SPEC §4.1 / §4.2、DESIGN §10.0）。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  classifyFetchError,
  fetchProviderModels,
  modelsEndpoint,
  parseModelMetas,
  parseModelsResponse,
} from '../../src/background/provider-models.ts'

/** 构造一个假的 fetch 响应。 */
function fakeFetch(
  impl: (
    url: string,
    init?: RequestInit,
  ) => {
    ok: boolean
    status?: number
    payload?: unknown
    error?: Error
  },
): typeof fetch {
  return (async (url: string | URL | Request, init?: RequestInit) => {
    const result = impl(String(url), init)
    if (result.error) throw result.error
    return {
      ok: result.ok,
      status: result.status ?? 200,
      json: async () => result.payload,
    } as unknown as globalThis.Response
  }) as unknown as typeof fetch
}

describe('parseModelsResponse', () => {
  it('解析 OpenAI 兼容 {data:[{id}]}', () => {
    assert.deepEqual(parseModelsResponse({ data: [{ id: 'gpt-a' }, { id: 'gpt-b' }] }), [
      'gpt-a',
      'gpt-b',
    ])
  })
  it('解析 {models:[string | {id}]}', () => {
    assert.deepEqual(parseModelsResponse({ models: ['m1', { id: 'm2' }] }), ['m1', 'm2'])
  })
  it('解析顶层数组', () => {
    assert.deepEqual(parseModelsResponse([{ id: 'a' }, 'b']), ['a', 'b'])
  })
  it('忽略空 id 与无法识别的结构', () => {
    assert.deepEqual(parseModelsResponse({ data: [{ id: '' }, {}, null] }), [])
    assert.deepEqual(parseModelsResponse({}), [])
    assert.deepEqual(parseModelsResponse(null), [])
  })
})

describe('modelsEndpoint', () => {
  it('去掉尾部斜杠再拼 /models', () => {
    assert.equal(modelsEndpoint('https://api.example.com/v1/'), 'https://api.example.com/v1/models')
  })
  it('endpointPath 取所在 API 根（OpenCode Zen）', () => {
    assert.equal(
      modelsEndpoint('https://opencode.ai/inference', '/openai/v1/chat/completions'),
      'https://opencode.ai/inference/openai/v1/models',
    )
  })
})

describe('classifyFetchError', () => {
  // ⚠️ 2026-12-06（F-264）：返回值从 `string` 改为 `{code, params?, fallback}` ——
  // Service Worker 读不到 `_locales` ⇒ 只给类别，文案由 UI 用 `t()` 渲染。
  it('按状态码给出分类 + 中文回退', () => {
    assert.equal(classifyFetchError(401).code, 'auth')
    assert.equal(classifyFetchError(403).code, 'auth')
    assert.equal(classifyFetchError(404).code, 'no_models_endpoint')
    assert.equal(classifyFetchError(429).code, 'rate_limited')
    assert.equal(classifyFetchError(503).code, 'server_error')
    assert.equal(classifyFetchError(503).params?.status, 503)
    // 回退文案仍是原中文（非 UI 场景如日志 / 测试按它断言）
    assert.match(classifyFetchError(401).fallback, /密钥/)
    assert.match(classifyFetchError(404).fallback, /models/)
    assert.match(classifyFetchError(503).fallback, /服务端/)
  })
  it('网络/超时错误也有明确提示', () => {
    assert.match(classifyFetchError(undefined, 'Failed to fetch').fallback, /网络/)
    assert.match(classifyFetchError(undefined, 'The operation timed out').fallback, /超时/)
  })
})

describe('fetchProviderModels', () => {
  it('Anthropic Messages 不请求、直接提示降级', async () => {
    let called = false
    const result = await fetchProviderModels({
      apiUrl: 'https://api.anthropic.com/v1',
      apiProtocol: 'anthropic-messages',
      fetchImpl: fakeFetch(() => {
        called = true
        return { ok: true }
      }),
    })
    assert.equal(called, false)
    assert.deepEqual(result.models, [])
    assert.match(result.error ?? '', /Anthropic/)
  })

  it('非法 API 地址不发请求', async () => {
    const result = await fetchProviderModels({
      apiUrl: 'not-a-url',
      apiProtocol: 'openai-chat-completions',
      fetchImpl: fakeFetch(() => ({ ok: true })),
    })
    assert.deepEqual(result.models, [])
    assert.match(result.error ?? '', /地址/)
  })

  it('成功时带上 Bearer 密钥并去重', async () => {
    let seenAuth = ''
    let seenUrl = ''
    const result = await fetchProviderModels({
      apiUrl: 'https://api.example.com/v1',
      apiProtocol: 'openai-chat-completions',
      apiKey: 'sk-test',
      fetchImpl: fakeFetch((url, init) => {
        seenUrl = url
        seenAuth = String((init?.headers as Record<string, string>)?.Authorization ?? '')
        return {
          ok: true,
          payload: { data: [{ id: 'm1' }, { id: 'm2' }, { id: 'm1' }] },
        }
      }),
    })
    assert.equal(seenUrl, 'https://api.example.com/v1/models')
    assert.equal(seenAuth, 'Bearer sk-test')
    assert.deepEqual(result.models, ['m1', 'm2'])
    assert.equal(result.error, undefined)
  })

  it('HTTP 失败返回 error + 空 models（UI 据此保留已填目录）', async () => {
    const result = await fetchProviderModels({
      apiUrl: 'https://api.example.com/v1',
      apiProtocol: 'openai-chat-completions',
      fetchImpl: fakeFetch(() => ({ ok: false, status: 401 })),
    })
    assert.deepEqual(result.models, [])
    assert.match(result.error ?? '', /密钥/)
  })

  it('空列表与网络异常都不覆盖用户目录', async () => {
    const empty = await fetchProviderModels({
      apiUrl: 'https://api.example.com/v1',
      apiProtocol: 'openai-chat-completions',
      fetchImpl: fakeFetch(() => ({ ok: true, payload: { data: [] } })),
    })
    assert.deepEqual(empty.models, [])
    assert.ok(empty.error)

    const failed = await fetchProviderModels({
      apiUrl: 'https://api.example.com/v1',
      apiProtocol: 'openai-chat-completions',
      fetchImpl: fakeFetch(() => ({ ok: false, error: new Error('Failed to fetch') })),
    })
    assert.deepEqual(failed.models, [])
    assert.match(failed.error ?? '', /网络/)
  })
})

describe('parseModelMetas（选择弹窗的能力标签）', () => {
  it('抽出 OpenRouter 的 name / 上下文 / 推理 / 图片', () => {
    const metas = parseModelMetas({
      data: [
        {
          id: 'vendor/vision-reasoner',
          name: 'Vendor: Vision Reasoner',
          context_length: 131072,
          architecture: { input_modalities: ['text', 'image'] },
          reasoning: { mandatory: false },
        },
      ],
    })
    assert.deepEqual(metas[0], {
      id: 'vendor/vision-reasoner',
      name: 'Vendor: Vision Reasoner',
      contextLength: 131072,
      vision: true,
      reasoning: true,
    })
  })

  it('只有 {id} 的网关（DeepSeek 等）⇒ meta 只带 id，不瞎猜能力', () => {
    assert.deepEqual(parseModelMetas({ data: [{ id: 'deepseek-chat' }] }), [
      { id: 'deepseek-chat' },
    ])
  })

  it('reasoning 也可由 supported_parameters 判定', () => {
    const metas = parseModelMetas({ data: [{ id: 'x', supported_parameters: ['reasoning'] }] })
    assert.equal(metas[0].reasoning, true)
  })

  it('context_length 回退 top_provider.context_length', () => {
    const metas = parseModelMetas({ data: [{ id: 'y', top_provider: { context_length: 200000 } }] })
    assert.equal(metas[0].contextLength, 200000)
  })

  it('字符串数组 / 空值 / null 都不炸', () => {
    assert.deepEqual(parseModelMetas(['m1']), [{ id: 'm1' }])
    assert.deepEqual(parseModelMetas({ data: [null, {}, { id: '  ' }] }), [])
    assert.deepEqual(parseModelMetas(null), [])
  })
})
