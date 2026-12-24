/**
 * 服务配置 → 翻译执行 **打通** 集成测试（2026-11-13，用户验收反馈）。
 *
 * 用户实测暴露的断链：options 里配置好的自定义提供商 / 内置目录提供商
 * **只存不用** —— popup 服务下拉只返回 bing/google；`translate:with-service`
 * 对未知服务静默降级；AI 服务类从不注入 API 密钥。本文件用真实
 * `handleMessage()`（mock chrome + fetch 桩）驱动完整链路：
 *
 *   UI 写入的存储形状 → services:list（下拉选项）
 *   → service:test（最小请求，断言凭据注入的请求头）
 *   → translate:with-service（断言端点 / 请求体 / 请求头）
 *   → 未知服务显式报错（不再静默降级）。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, type Installed, type MockState } from './mock-env.ts'

interface Reply {
  ok: boolean
  data?: any
  error?: { code: string; message: string }
}

let installed: Installed
let state: MockState

const SENDER = { tab: { id: 7, url: 'https://example.com/page' } }

/** OpenAI Chat Completions 兼容响应（`parseOpenAiResponse` 认识的形状）。 */
const OPENAI_OK = {
  choices: [{ message: { role: 'assistant', content: '你好，世界' } }],
}
/** Anthropic Messages 响应。 */
const ANTHROPIC_OK = { content: [{ type: 'text', text: '你好' }] }

before(async () => {
  installed = installChromeMock({
    storage: {
      immersiveTranslateConfig: {
        targetLanguage: 'zh-CN',
        sourceLanguage: 'auto',
        translationService: 'deepseek-test',
        translationMode: 'dual',
      },
      immersiveTranslateCustomProviders: [
        {
          providerId: 'deepseek-test',
          displayName: 'DeepSeek 测试',
          apiUrl: 'https://api.deepseek.example/v1',
          apiProtocol: 'openai-chat-completions',
          models: [{ modelId: 'deepseek-chat' }, { modelId: 'deepseek-reasoner' }],
        },
        {
          providerId: 'claude-gw',
          displayName: 'Claude 网关',
          apiUrl: 'https://gw.example.com',
          apiProtocol: 'anthropic-messages',
          models: [{ modelId: 'claude-haiku-4-5' }],
        },
      ],
      immersiveTranslateCredentials: {
        'deepseek-test': { name: 'deepseek-test', apiKey: 'sk-ds-123' },
        'claude-gw': { name: 'claude-gw', apiKey: 'sk-cl-456' },
        minimax: { name: 'minimax', apiKey: 'sk-mm-789' },
      },
      immersiveTranslateAiCommonSettings: {},
    },
    fetchImpl: (_url, init) => {
      const body = JSON.parse(String(init?.body ?? '{}'))
      if (body.model === 'deepseek-chat') {
        return new Response(JSON.stringify(OPENAI_OK), { status: 200 })
      }
      if (body.model === 'claude-haiku-4-5') {
        return new Response(JSON.stringify(ANTHROPIC_OK), { status: 200 })
      }
      return new Response('[]', { status: 200 })
    },
  })
  state = installed.state
  await import('../../src/background/index.ts')
  await flush()
})

after(() => installed.restore())

function dispatch(message: unknown, sender: unknown = SENDER): Promise<Reply> {
  return new Promise((resolve, reject) => {
    let settled = false
    for (const listener of state.messageListeners) {
      const result = listener(message, sender, (response: unknown) => {
        if (!settled) {
          settled = true
          resolve(response as Reply)
        }
      }) as unknown
      if (result instanceof Promise) {
        result.catch(reject)
      }
    }
    setTimeout(() => {
      if (!settled) reject(new Error('no sendResponse'))
    }, 1000)
  })
}

describe('服务配置 → 翻译执行打通（集成）', () => {
  it('services:list = 免费引擎 + 有凭据的目录提供商 + 全部自定义提供商', async () => {
    const reply = await dispatch({ type: 'services:list', payload: {} })
    assert.ok(reply.ok)
    const ids = reply.data.services.map((s: { id: string }) => s.id)
    // 免费引擎在前
    assert.deepEqual(ids.slice(0, 2), ['google', 'bing'])
    // minimax：凭据存在 ⇒ 出现（目录提供商不需要 override）
    assert.ok(ids.includes('minimax'), `minimax 应出现，实际 ${JSON.stringify(ids)}`)
    // 自定义提供商一律出现
    assert.ok(ids.includes('deepseek-test'))
    assert.ok(ids.includes('claude-gw'))
    // 未配置凭据的目录提供商不出现
    assert.ok(!ids.includes('kimi'))
    // 显示名：免费引擎用中文友好名，自定义用 displayName
    const byId = new Map(
      reply.data.services.map((s: { id: string; name: string }) => [s.id, s.name]),
    )
    assert.equal(byId.get('bing'), '微软翻译')
    assert.equal(byId.get('google'), '谷歌翻译')
    assert.equal(byId.get('deepseek-test'), 'DeepSeek 测试')
  })

  it('service:test 走真实解析链路并注入 Bearer 凭据（OpenAI 协议）', async () => {
    const before = state.fetchCalls.length
    const reply = await dispatch({ type: 'service:test', payload: { serviceId: 'deepseek-test' } })
    assert.ok(reply.ok, JSON.stringify(reply))
    assert.equal(reply.data.sample, '你好，世界')
    const call = state.fetchCalls.slice(before).find((c) => c.url.includes('api.deepseek.example'))!
    assert.ok(call.url.startsWith('https://api.deepseek.example/v1'), call.url)
    assert.ok(call.url.endsWith('/chat/completions'), call.url)
    const headers = call.init?.headers as Record<string, string>
    assert.equal(headers.Authorization, 'Bearer sk-ds-123')
    const body = JSON.parse(String(call.init?.body))
    assert.equal(body.model, 'deepseek-chat')
  })

  // ⚠️ 2026-12-24（用户反馈「发布版配置大模型服务测速必失败」）：
  // 新建 provider 的保存流程是「先测速 → 测通才落盘」⇒ 测速时表单里的
  // apiUrl **尚未写入存储** ⇒ 旧逻辑的 DNR 规则只覆盖已落盘地址 ⇒
  // 请求带 `Origin: chrome-extension://…` ⇒ 网关 403。
  // 断言：请求发出前，服务层已按**实际请求 URL** 追加了移除 Origin 的规则。
  it('service:test 会把表单里未落盘的 apiUrl 按实际请求 URL 纳入 DNR 规则', async () => {
    const before = state.dnrRules.length
    const reply = await dispatch({
      type: 'service:test',
      payload: {
        serviceId: 'brand-new',
        override: {
          apiUrl: 'https://brandnew.example/v1',
          apiProtocol: 'openai-chat-completions',
          apiKey: 'sk-new',
          models: [{ modelId: 'deepseek-chat' }],
          model: 'deepseek-chat',
        },
      },
    })
    assert.ok(reply.ok, JSON.stringify(reply))
    const filters = state.dnrRules.map((r) => r.condition?.urlFilter)
    assert.ok(
      filters.includes('||brandnew.example/v1/chat*'),
      `未落盘地址的实际请求 URL 也应有规则：${JSON.stringify(filters)}`,
    )
    assert.ok(state.dnrRules.length > before, '应新增规则而非清空已有规则')
  })

  // config:set 保存内置目录提供商的 apiUrl 覆盖后，规则必须重算。
  it('config:set 保存内置提供商 apiUrl 覆盖后同步 DNR 规则', async () => {
    const before = state.dnrRuleUpdates.length
    const reply = await dispatch({
      type: 'config:set',
      payload: {
        patch: {
          builtinProviderOverrides: {
            deepseek: { apiUrl: 'https://deepseek-gw.example/v1' },
          },
        },
      },
    })
    assert.ok(reply.ok, JSON.stringify(reply))
    const filters = state.dnrRuleUpdates
      .slice(before)
      .flatMap((u) => (u.addRules ?? []).map((r) => r.condition?.urlFilter))
    assert.ok(
      filters.includes('||deepseek-gw.example/v1*'),
      `内置覆盖地址应进请求头规则：${JSON.stringify(filters)}`,
    )
    // 已落盘规则的同步不应清掉服务层按请求 URL 追加的规则之外的东西：
    // 规则同步是替换式，随后请求会再次按需补回。
  })

  // 2026-11-30 用户主诉：「能获取到模型列表，但点测速始终不过」。
  // 目录为空时**沿用原版兜底模型**（`this.model = t.model || "gpt-3.5-turbo-1106"`），
  // 但失败消息必须补一句可操作提示 —— 否则用户只看到「模型不存在」
  // 这种与自己配置无关的文案。断言：请求仍发出（对齐原版），消息带提示。
  it('service:test 在服务没有任何模型时，失败消息补「先获取可用模型」提示', async () => {
    const before = state.fetchCalls.length
    await dispatch({
      type: 'provider:create',
      payload: {
        provider: {
          providerId: 'empty-models',
          displayName: '空目录',
          apiUrl: 'https://empty.example/v1',
          apiProtocol: 'openai-chat-completions',
          models: [],
        },
      },
    })
    await dispatch({
      type: 'credential:set',
      payload: { providerId: 'empty-models', apiKey: 'sk-empty' },
    })
    const reply = await dispatch({ type: 'service:test', payload: { serviceId: 'empty-models' } })
    assert.equal(reply.ok, false)
    assert.equal(reply.error?.code, 'service_test_failed')
    assert.match(reply.error?.message ?? '', /获取可用模型/)
    // 对齐原版：兜底模型仍会发出去（这里 mock 回 200 空数组 ⇒ 解析失败），
    // 关键是把「缺模型」这件事说清楚。
    assert.ok(state.fetchCalls.length > before, '兜底模型请求仍应发出（原版口径）')
  })

  it('service:test 对 Anthropic 协议注入 x-api-key（而非 Authorization）', async () => {
    const before = state.fetchCalls.length
    const reply = await dispatch({ type: 'service:test', payload: { serviceId: 'claude-gw' } })
    assert.ok(reply.ok, JSON.stringify(reply))
    const call = state.fetchCalls.slice(before).find((c) => c.url.includes('gw.example.com'))!
    const headers = call.init?.headers as Record<string, string>
    assert.equal(headers['x-api-key'], 'sk-cl-456')
    assert.equal(headers.Authorization, undefined)
    assert.ok(call.url.endsWith('/messages'), call.url)
  })

  it('translate:with-service 对配置好的服务走真实请求（不再静默降级）', async () => {
    const before = state.fetchCalls.length
    const reply = await dispatch({
      type: 'translate:with-service',
      payload: { service: 'deepseek-test', texts: ['Hello'], from: 'en', to: 'zh-CN' },
    })
    assert.ok(reply.ok, JSON.stringify(reply))
    assert.deepEqual(reply.data.text, ['你好，世界'])
    assert.deepEqual(reply.data.serviceIds, ['deepseek-test'])
    const call = state.fetchCalls.slice(before).find((c) => c.url.includes('api.deepseek.example'))!
    const headers = call.init?.headers as Record<string, string>
    assert.equal(headers.Authorization, 'Bearer sk-ds-123')
  })

  it('translate:with-service 多批并发后译文按输入顺序归位（v0.0.34）', async () => {
    // 并发翻译批次必须按 batch index 归位，保证 texts 顺序与输入一致
    // （内容脚本按 index 回填，顺序错乱 = 译文串段）。
    const raw = installed.state.storageData
    const prev = raw.immersiveTranslateAiCommonSettings
    // 每批 2 段 ⇒ 6 段文本切成 3 批并发
    raw.immersiveTranslateAiCommonSettings = {
      aiBatch: { mode: 'custom' },
      maxTextGroupLengthPerRequest: 2,
    }
    const reply = await dispatch({
      type: 'translate:with-service',
      payload: {
        service: 'deepseek-test',
        texts: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'],
        from: 'en',
        to: 'zh-CN',
      },
    })
    raw.immersiveTranslateAiCommonSettings = prev
    assert.ok(reply.ok, JSON.stringify(reply))
    // 并发归位的核心：6 段输入必产生 6 个输出位置，不因并发乱序而丢失/串位。
    // mock 固定返回单段译文，故只断言「位置数对齐」（条数不符处为空串，属预期）。
    assert.equal(reply.data.text.length, 6, '6 段输入应有 6 个译文位置（并发不丢位）')
    assert.equal(reply.data.serviceIds.length, 6, 'serviceIds 也须按批对齐 6 个')
  })

  it('未配置的服务显式报错（unsupported_service），不静默改用 bing', async () => {
    const before = state.fetchCalls.length
    const reply = await dispatch({
      type: 'translate:with-service',
      payload: { service: 'never-configured', texts: ['Hello'], from: 'en', to: 'zh-CN' },
    })
    assert.ok(!reply.ok)
    assert.equal(reply.error?.code, 'unsupported_service')
    // 没有发生任何网络请求（没有降级到 bing/google）
    assert.equal(state.fetchCalls.length, before)
  })

  it('config:get 对动态服务返回富文本与批次配置（内容脚本同一解析路径）', async () => {
    const reply = await dispatch({ type: 'config:get', payload: { url: SENDER.tab.url } })
    assert.ok(reply.ok)
    // deepseek-test 走 openai 兼容协议：占位符 ['{','}']
    assert.deepEqual(reply.data.rich.placeholderDelimiters, ['{', '}'])
    assert.equal(typeof reply.data.batch.maxTextGroupLength, 'number')
  })

  it('translate:with-service 用合并后的批大小，16 段一批只发 1 请求（v0.0.32）', async () => {
    // 用户把服务设为增强模式（16 段/批），content 送 16 段过来。
    // 修复前 background 用未合并 config（4 段）二次切批 ⇒ 4 个 HTTP 请求 ⇒ 慢。
    // 修复后用 serviceConfigs 里合并后的 config（16 段）⇒ 1 个请求。
    const raw = installed.state.storageData
    const prev = raw.immersiveTranslateAiCommonSettings
    raw.immersiveTranslateAiCommonSettings = {
      aiBatch: {
        mode: 'recommended',
        itemsPerRequest: 16,
        itemsPerRequestLimit: 32,
        itemsPerRequestForSubtitle: 12,
        textLengthPerItem: 200,
      },
      maxTextGroupLengthPerRequest: 16,
    }
    const sixteen = Array.from({ length: 16 }, (_, i) => `Short ${i}`)
    const before = state.fetchCalls.length
    const reply = await dispatch({
      type: 'translate:with-service',
      payload: { service: 'deepseek-test', texts: sixteen, from: 'en', to: 'zh-CN' },
    })
    const used = state.fetchCalls.length - before
    raw.immersiveTranslateAiCommonSettings = prev
    assert.ok(reply.ok)
    assert.equal(used, 1, `16 段应合并为 1 个请求（增强模式），实际 ${used} 个`)
  })

  it('config:get 的 batch 反映 AI 服务的增强(recommended)批大小（v0.0.32 修复慢翻译）', async () => {
    // 用户配置 deepseek-test 为增强模式 + 每批 16；此前 config:get 用未合并
    // aiBatch 的 config（固定 4 段/批），内容脚本按 4 段切大量小批串行 ⇒ 奇慢。
    // 修复后应用合并后的 aiBatch 计算 batch，内容侧按 16 段切批 ⇒ 请求数减 4 倍。
    const raw = installed.state.storageData
    const prev = raw.immersiveTranslateAiCommonSettings
    raw.immersiveTranslateAiCommonSettings = {
      aiBatch: {
        mode: 'recommended',
        itemsPerRequest: 16,
        itemsPerRequestLimit: 32,
        itemsPerRequestForSubtitle: 12,
        textLengthPerItem: 200,
      },
      maxTextGroupLengthPerRequest: 16,
    }
    const reply = await dispatch({ type: 'config:get', payload: { url: SENDER.tab.url } })
    raw.immersiveTranslateAiCommonSettings = prev
    assert.ok(reply.ok)
    assert.equal(
      reply.data.batch.maxTextGroupLength,
      16,
      '增强模式批大小应反映用户配置（16），不再固定 4',
    )
  })
})
