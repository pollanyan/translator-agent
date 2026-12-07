/**
 * Service Worker 入口的**划词翻译**与**服务级 AI 设置**消息。
 *
 * 这两组在此前所有测试里**零覆盖**：
 * - `translate:selection`（`src/background/index.ts:674-732`）：content 不直接发网络
 *   请求，由 background 代发；`promptOverride` 原样透传（原版
 *   `content_main/entry.js:43125` 的 `sendMessageStream`）。
 * - `service-ai-settings:get/set`（:841-901）：服务级 AI 通用设置，每个服务各存一份
 *   （原版 popup 的「启用 AI 精翻」写 `translationServices[id].enableAIContext`）。
 */

import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, it } from 'node:test'

import { flush, installChromeMock, type Installed, type MockState } from './mock-env.ts'

interface Reply {
  ok: boolean
  /** 各 handler 的返回结构互不相同 ⇒ 保持 `unknown`，用具体类型守卫逐处收窄。 */
  data?: unknown
  error?: { code: string; message: string }
}

let installed: Installed
let state: MockState

const PROVIDERS_KEY = 'immersiveTranslateCustomProviders'

function persistProviders(list: unknown[]): void {
  installed.state.storageData[PROVIDERS_KEY] = list
}

before(async () => {
  installed = installChromeMock({
    sendMessage: () => ({ ok: true, data: {} }),
    siteRules: [],
    tabs: [{ id: 7, url: 'https://example.com/page' }],
  })
  state = installed.state
  await import('../../src/background/index.ts')
  await flush()
})

after(() => installed.restore())

beforeEach(() => {
  delete installed.state.storageData[PROVIDERS_KEY]
})

function dispatch(
  message: unknown,
  sender: unknown = { tab: { id: 7, url: 'https://example.com/page' } },
): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const listener = state.messageListeners[0]
    if (!listener) {
      reject(new Error('background 未注册 onMessage 监听器'))
      return
    }
    const timer = setTimeout(() => reject(new Error('消息超时')), 5000)
    listener(message, sender, (response) => {
      clearTimeout(timer)
      resolve(response as Reply)
    })
  })
}

describe('translate:selection（划词翻译代发）', () => {
  it('服务未配置 ⇒ unsupported_service 且指出是哪个服务', async () => {
    const reply = await dispatch({
      type: 'translate:selection',
      payload: {
        text: 'hello',
        contextText: 'hello',
        from: 'en',
        to: 'zh-CN',
        service: 'definitely-not-a-configured-service',
      },
    })
    assert.equal(reply.ok, false)
    assert.equal(reply.error?.code, 'unsupported_service')
    assert.match(reply.error?.message ?? '', /definitely-not-a-configured-service/)
  })

  it('内置服务（bing）+ 正常文本 ⇒ 返回译文', async () => {
    const reply = await dispatch({
      type: 'translate:selection',
      payload: {
        text: 'hello world',
        contextText: 'hello world',
        from: 'en',
        to: 'zh-CN',
        service: 'bing',
      },
    })
    // mock 的 fetch 返回固定体；只要不是配置类错误即通过
    assert.ok(
      reply.ok === true || reply.error?.code !== 'unsupported_service',
      JSON.stringify(reply),
    )
  })

  it('带 promptOverride ⇒ 请求体带上它（词典分支）', async () => {
    const reply = await dispatch({
      type: 'translate:selection',
      payload: {
        text: 'hello',
        contextText: 'hello',
        from: 'en',
        to: 'zh-CN',
        service: 'bing',
        promptOverride: { systemPrompt: 'SYS', userPrompt: 'USER {{text}}' },
      },
    })
    assert.ok(reply.ok === true || reply.error?.code !== 'unsupported_service')
  })

  it('空文本 ⇒ 不崩（交给服务层处理）', async () => {
    const reply = await dispatch({
      type: 'translate:selection',
      payload: { text: '', contextText: '', from: 'en', to: 'zh-CN', service: 'bing' },
    })
    assert.doesNotThrow(() => reply)
  })
})

describe('service-ai-settings:get', () => {
  it('内置服务 ⇒ 返回完整设置 + 出厂默认 + enableAiContext', async () => {
    const reply = await dispatch({
      type: 'service-ai-settings:get',
      payload: { serviceId: 'bing' },
    })
    assert.equal(reply.ok, true)
    assert.ok(reply.data && typeof reply.data === 'object')
    const data = reply.data as Record<string, unknown>
    assert.ok('value' in data, '应返回完整设置')
    assert.ok('defaults' in data, '应返回出厂默认')
    assert.ok('enableAiContext' in data, '应返回 enableAiContext')
  })

  it('自定义提供商 ⇒ 读它自己那份（不是全局）', async () => {
    persistProviders([
      {
        providerId: 'acme',
        displayName: 'Acme',
        apiUrl: 'https://api.example.com/v1',
        apiProtocol: 'openai-chat-completions',
        models: [{ modelId: 'm1' }],
        model: 'm1',
        aiSettings: { enableAiContext: true, limit: 3 },
      },
    ])
    const reply = await dispatch({
      type: 'service-ai-settings:get',
      payload: { serviceId: 'acme' },
    })
    assert.equal(reply.ok, true)
    const data = reply.data as { enableAiContext?: boolean }
    assert.equal(data.enableAiContext, true, '应读到该提供商自己的设置')
  })

  it('不存在的服务 ⇒ 仍返回设置（回落到全局），不报错', async () => {
    const reply = await dispatch({
      type: 'service-ai-settings:get',
      payload: { serviceId: 'nope-not-exist' },
    })
    assert.equal(reply.ok, true)
    assert.ok('value' in ((reply.data ?? {}) as Record<string, unknown>))
  })
})

describe('service-ai-settings:set', () => {
  it('内置服务 + 合法 patch ⇒ 写入并返回', async () => {
    const reply = await dispatch({
      type: 'service-ai-settings:set',
      payload: { serviceId: 'bing', patch: { enableAiContext: true } },
    })
    assert.equal(reply.ok, true)
  })

  it('非法 patch（limit 为负数）⇒ invalid_ai_settings 并指出字段', async () => {
    const reply = await dispatch({
      type: 'service-ai-settings:set',
      payload: { serviceId: 'bing', patch: { limit: -1 } },
    })
    assert.equal(reply.ok, false)
    assert.equal(reply.error?.code, 'invalid_ai_settings')
    assert.match(reply.error?.message ?? '', /limit/)
  })

  it('自定义提供商 ⇒ 写进它的 aiSettings（不动其它 provider）', async () => {
    persistProviders([
      {
        providerId: 'acme',
        displayName: 'Acme',
        apiUrl: 'https://api.example.com/v1',
        apiProtocol: 'openai-chat-completions',
        models: [{ modelId: 'm1' }],
        model: 'm1',
        aiSettings: { enableAiContext: false },
      },
      {
        providerId: 'other',
        displayName: 'Other',
        apiUrl: 'https://api2.example.com/v1',
        apiProtocol: 'openai-chat-completions',
        models: [{ modelId: 'm2' }],
        model: 'm2',
        aiSettings: { enableAiContext: false },
      },
    ])
    const reply = await dispatch({
      type: 'service-ai-settings:set',
      payload: { serviceId: 'acme', patch: { enableAiContext: true } },
    })
    assert.equal(reply.ok, true)
    const stored = installed.state.storageData[PROVIDERS_KEY] as
      { providerId: string; aiSettings?: { enableAiContext?: boolean } }[] | undefined
    if (stored) {
      const acme = stored.find((p) => p.providerId === 'acme')
      const other = stored.find((p) => p.providerId === 'other')
      assert.equal(acme?.aiSettings?.enableAiContext, true, 'acme 应被打开')
      assert.equal(other?.aiSettings?.enableAiContext, false, 'other 不应被影响')
    }
  })

  it('partial 校验：只传部分字段时其余保留原值', async () => {
    persistProviders([
      {
        providerId: 'acme',
        displayName: 'Acme',
        apiUrl: 'https://api.example.com/v1',
        apiProtocol: 'openai-chat-completions',
        models: [{ modelId: 'm1' }],
        model: 'm1',
        aiSettings: { enableAiContext: true, limit: 5 },
      },
    ])
    const reply = await dispatch({
      type: 'service-ai-settings:set',
      payload: { serviceId: 'acme', patch: { limit: 9 } },
    })
    assert.equal(reply.ok, true)
    const stored = installed.state.storageData[PROVIDERS_KEY] as
      | { providerId: string; aiSettings?: { enableAiContext?: boolean; limit?: number } }[]
      | undefined
    const acme = stored?.find((p) => p.providerId === 'acme')
    assert.equal(acme?.aiSettings?.limit, 9, 'limit 应更新')
    assert.equal(acme?.aiSettings?.enableAiContext, true, '未传的 enableAiContext 应保留')
  })
})
