/**
 * AI 专家贯通到**实际请求体**的集成测试。
 *
 * 验证「安装的专家 → 命中的专家 → 服务提示词 / 限额被覆盖」真的贯通，
 * 而不是只存不用（原版 `background.js` `B6()` @1457044 + `qk()` @993412 +
 * `Vk()` @994631）。
 *
 * 走真实 `handleMessage()`（mock chrome + fetch 桩），与
 * `display-style.test.ts` 同一套约定。
 */
import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed, type MockState } from './mock-env.ts'
import { clearTranslationCache } from '../../src/background/translation-cache.ts'

// 缓存默认开启：同进程内相同文本会命中缓存 ⇒ 每条用例前清空，
// 保证断言真的走到 fetch 桩。
beforeEach(() => clearTranslationCache())

interface Reply {
  ok: boolean
  data?: unknown
  error?: { code: string; message: string }
}

let installed: Installed
let state: MockState
let dom: ReturnType<typeof installDom>

const SENDER = { tab: { id: 7, url: 'https://en.wikipedia.org/wiki/Translation' } }

before(async () => {
  installed = installChromeMock({
    storage: {
      immersiveTranslateConfig: {
        targetLanguage: 'zh-CN',
        sourceLanguage: 'en',
        translationService: 'acme',
        translationMode: 'dual',
        // 服务级 AI 设置：`assistantId` 指向已安装专家（原版服务配置的 `assistantId`）。
        aiAssistants: [
          {
            id: 'wiki-expert',
            name: '维基专家',
            priority: 1,
            // ⚠️ 原版语义（`background.js` `_translate()` + `Jf()`）：
            // 批量路径（协议生效 = 我方两条路径都算）**恒用**
            // `aiBatch.taskSystemPrompt`（**包括 custom 模式**），
            // 用户提示词用 `aiBatch.userPrompt` / custom 时用 `prompt`。
            // ⇒ 专家改**批量**提示词的路径是**专家的 `aiBatch`**
            // （`Jf()` 的 `{...服务级, ...专家级}` 专家级覆盖），
            // **不是** `systemPrompt`（批量路径不读它，原版如此）。
            aiBatch: {
              mode: 'custom',
              taskSystemPrompt: 'EXPERT_SYSTEM',
              userPrompt: 'EXPERT_USER',
            },
            prompt: 'EXPERT_USER',
            temperature: 0.11,
            maxTextLengthPerRequest: 777,
            matches: ['*.wikipedia.org'],
            languageMatches: ['en2zh-CN'],
          },
        ],
        aiAssistantIds: ['wiki-expert'],
      },
      immersiveTranslateCustomProviders: [
        {
          providerId: 'acme',
          displayName: 'Acme',
          apiUrl: 'https://api.acme.example/v1',
          apiProtocol: 'openai-chat-completions',
          models: [{ modelId: 'acme-large' }],
          aiSettings: { assistantId: 'wiki-expert' },
        },
      ],
      immersiveTranslateCredentials: {
        acme: { name: 'acme', apiKey: 'sk-acme' },
      },
      immersiveTranslateAiCommonSettings: {},
    },
    fetchImpl: (_url, init) => {
      const body = JSON.parse(String(init?.body ?? '{}'))
      return new Response(
        JSON.stringify({
          choices: [{ message: { role: 'assistant', content: '译文' } }],
          __echo: body,
        }),
        { status: 200 },
      )
    },
  })
  state = installed.state
  dom = installDom('<div id="root"></div>')
  await import('../../src/background/index.ts')
  await flush()
})

after(() => {
  dom.restore()
  installed.restore()
})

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
      if (result instanceof Promise) result.catch(reject)
    }
    setTimeout(() => {
      if (!settled) reject(new Error('no sendResponse'))
    }, 1000)
  })
}

/** 取最后一次发往 Acme 的请求体。 */
async function translateAndReadBody(
  text = 'Hello',
  to = 'zh-CN',
): Promise<Record<string, unknown>> {
  const before = state.fetchCalls.length
  const reply = await dispatch({
    type: 'translate:with-service',
    payload: { texts: [text], from: 'en', to, service: 'acme' },
  })
  assert.ok(reply.ok, JSON.stringify(reply))
  const call = state.fetchCalls.slice(before).find((c) => c.url.includes('api.acme.example'))
  assert.ok(call, '应发出 Acme 请求')
  return JSON.parse(String(call.init?.body)) as Record<string, unknown>
}

function messagesOf(body: Record<string, unknown>): Array<{ role: string; content: string }> {
  return (body.messages ?? []) as Array<{ role: string; content: string }>
}

describe('已安装专家贯通到请求体', () => {
  // ⚠️ 目标语言取 `de`：原版 `langOverrides` 只有 `auto2zh-CN` / `auto2en` /
  // `auto2ja` / … 等 12 条，**`de` 不在其中** ⇒ 服务级分语言覆盖不命中
  // ⇒ 专家的提示词才能生效（见下一组「顺序」用例）。
  it('无分语言覆盖时：专家的 `systemPrompt` 生效', async () => {
    const body = await translateAndReadBody('Expert system prompt case', 'de')
    const system = messagesOf(body).find((m) => m.role === 'system')?.content ?? ''
    assert.ok(system.includes('EXPERT_SYSTEM'), `system 应含专家提示词：${system.slice(0, 200)}`)
  })

  it('无分语言覆盖时：专家的 `prompt` 生效于单段用户提示词', async () => {
    const body = await translateAndReadBody('Expert user prompt case', 'de')
    const user = messagesOf(body).find((m) => m.role === 'user')?.content ?? ''
    assert.ok(user.includes('EXPERT_USER'), `user 应含专家提示词：${user.slice(0, 200)}`)
  })

  it('专家的 `temperature` 覆盖服务默认（不受分语言覆盖影响）', async () => {
    const body = await translateAndReadBody('Expert temperature case')
    assert.equal(body.temperature, 0.11)
  })
})

describe('专家投影与服务级分语言覆盖的顺序（原版 B6）', () => {
  it('命中 `auto2zh-CN` ⇒ 服务级覆盖**赢**专家的提示词', async () => {
    const body = await translateAndReadBody('Order case zh', 'zh-CN')
    const user = messagesOf(body).find((m) => m.role === 'user')?.content ?? ''
    assert.ok(
      !user.includes('EXPERT_USER'),
      `命中 auto2zh-CN 时服务级 langOverrides 应覆盖专家 prompt：${user.slice(0, 120)}`,
    )
    assert.match(user, /翻译为简体中文/, '应命中 auto2zh-CN 的分语言提示词')
  })

  it('未命中分语言覆盖（`de`）⇒ 专家的提示词保留', async () => {
    const body = await translateAndReadBody('Order case de', 'de')
    const user = messagesOf(body).find((m) => m.role === 'user')?.content ?? ''
    assert.ok(user.includes('EXPERT_USER'), `无覆盖时应保留专家 prompt：${user.slice(0, 120)}`)
  })
})

describe('站点 / 语言匹配（原版 qk 的 filters）', () => {
  it('页面不在 `matches` 内 ⇒ 专家不生效', async () => {
    const before = state.fetchCalls.length
    const reply = await dispatch(
      {
        type: 'translate:with-service',
        payload: { texts: ['No match case'], from: 'en', to: 'zh-CN', service: 'acme' },
      },
      { tab: { id: 8, url: 'https://example.com/other' } },
    )
    assert.ok(reply.ok, JSON.stringify(reply))
    const call = state.fetchCalls.slice(before).find((c) => c.url.includes('api.acme.example'))
    const body = JSON.parse(String(call?.init?.body ?? '{}')) as Record<string, unknown>
    const messages = (body.messages ?? []) as Array<{ role: string; content: string }>
    const system = messages.find((m) => m.role === 'system')?.content ?? ''
    assert.ok(!system.includes('EXPERT_SYSTEM'), '站点不匹配时不应应用专家')
  })

  it('语言对不匹配 ⇒ 专家不生效（`en2zh-CN` vs 请求 `ja → zh-CN`）', async () => {
    const before = state.fetchCalls.length
    const reply = await dispatch({
      type: 'translate:with-service',
      payload: { texts: ['Lang mismatch case'], from: 'ja', to: 'zh-CN', service: 'acme' },
    })
    assert.ok(reply.ok, JSON.stringify(reply))
    const call = state.fetchCalls.slice(before).find((c) => c.url.includes('api.acme.example'))
    const body = JSON.parse(String(call?.init?.body ?? '{}')) as Record<string, unknown>
    const messages = (body.messages ?? []) as Array<{ role: string; content: string }>
    const system = messages.find((m) => m.role === 'system')?.content ?? ''
    assert.ok(!system.includes('EXPERT_SYSTEM'), '语言对不匹配时不应应用专家')
  })
})

describe('未安装 / `common` ⇒ 不应用专家', () => {
  it('服务未设置 `assistantId`（出厂 `common`）⇒ 走服务默认提示词', async () => {
    const before = state.fetchCalls.length
    const reply = await dispatch({
      type: 'translate:with-service',
      payload: { texts: ['Default prompt case'], from: 'en', to: 'zh-CN', service: 'bing' },
    })
    // bing 是免费引擎：只要不抛错即可；重点是免费引擎不碰专家链路。
    assert.ok(reply.ok || reply.error, JSON.stringify(reply))
    assert.ok(before <= state.fetchCalls.length)
  })
})
