/**
 * AI / Claude / DeepL / Gemini 翻译服务的真实行为单测。
 *
 * 通过替换全局 fetch 断言请求 URL / 头 / 体，并覆盖空输入、成功（单段 + 多段）、
 * 自定义配置、多段分隔、响应解析与各类错误路径（fetchError / aborted /
 * httpError / parseResponseError）。仅新建本测试文件，不改动任何源码或配置。
 */

import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'

import {
  AiTranslationService,
  ClaudeTranslationService,
  interpolatePrompt,
} from '../../../src/background/services/ai.ts'
import { TranslationError } from '../../../src/background/services/base.ts'
import { DEEPL_API_URL, DeeplTranslationService } from '../../../src/background/services/deepl.ts'
import {
  GEMINI_API_URL,
  GeminiTranslationService,
} from '../../../src/background/services/gemini.ts'
import { PARAGRAPH_SEPARATOR } from '../../../src/shared/constants.ts'

const LONG_TIMEOUT = 60_000
const SEP = `\n\n${PARAGRAPH_SEPARATOR}\n\n`
const BASE_REQ = { text: ['Hello'], from: 'en', to: 'zh-CN' }

type Config = ConstructorParameters<typeof AiTranslationService>[0]

interface CapturedRequest {
  url: string
  method?: string
  headers: Record<string, string>
  body: string
  signal?: AbortSignal | null
}

const originalFetch = globalThis.fetch
const captured: CapturedRequest[] = []

function record(url: string, init?: RequestInit): CapturedRequest {
  const headers: Record<string, string> = {}
  for (const [key, value] of Object.entries((init?.headers ?? {}) as Record<string, string>)) {
    headers[key.toLowerCase()] = value
  }
  return {
    url: String(url),
    method: init?.method,
    headers,
    body: String(init?.body ?? ''),
    signal: init?.signal,
  }
}

/** 返回固定 JSON 响应（status 默认 200）。 */
function mockJson(payload: unknown, status = 200): void {
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    captured.push(record(url, init))
    return new Response(JSON.stringify(payload), {
      status,
      headers: { 'content-type': 'application/json' },
    })
  }) as typeof fetch
}

/** 让 fetch 抛错。 */
function mockThrow(error: unknown): void {
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    captured.push(record(url, init))
    throw error
  }) as typeof fetch
}

function parsedBody(index = 0): Record<string, unknown> {
  return JSON.parse(captured[index].body) as Record<string, unknown>
}

function aiContent(content: string) {
  return { choices: [{ message: { content } }] }
}

function claudeContent(...parts: string[]) {
  return { content: parts.map((text) => ({ type: 'text', text })) }
}

function geminiContent(text: string) {
  return { candidates: [{ content: { parts: [{ text }] } }] }
}

function makeAi(config: Config = {}): AiTranslationService {
  return new AiTranslationService({ ...config, requestTimeout: LONG_TIMEOUT })
}

function makeClaude(config: Config = {}): ClaudeTranslationService {
  return new ClaudeTranslationService({ ...config, requestTimeout: LONG_TIMEOUT })
}

function makeDeepl(config: Config = {}): DeeplTranslationService {
  return new DeeplTranslationService({ ...config, requestTimeout: LONG_TIMEOUT })
}

function makeGemini(config: Config = {}): GeminiTranslationService {
  return new GeminiTranslationService({ ...config, requestTimeout: LONG_TIMEOUT })
}

async function expectError(
  action: () => Promise<unknown>,
  code: string,
  retryable: boolean,
  status?: number,
): Promise<void> {
  const error = await action().then(
    () => undefined,
    (e: unknown) => e,
  )
  assert.ok(
    error instanceof TranslationError,
    `期望 TranslationError(${code})，实际 ${String(error)}`,
  )
  assert.equal(error.code, code)
  assert.equal(error.retryable, retryable)
  assert.equal(error.status, status)
}

afterEach(() => {
  globalThis.fetch = originalFetch
  captured.length = 0
})

describe('interpolatePrompt（提示词插值纯函数）', () => {
  it('替换提供的变量', () => {
    assert.equal(interpolatePrompt('Translate to {{to}}', { to: 'zh-CN' }), 'Translate to zh-CN')
    assert.equal(interpolatePrompt('{{from}} -> {{to}}', { from: 'en', to: 'zh' }), 'en -> zh')
  })

  it('清空未提供的 {{xxx}} 占位符', () => {
    assert.equal(interpolatePrompt('A{{title_prompt}}B{{summary_prompt}}C', {}), 'ABC')
  })

  it('undefined 值跳过：占位符被清空且不出现 undefined 字面量', () => {
    assert.equal(interpolatePrompt('A{{foo}}B', { foo: undefined }), 'AB')
  })

  it('多个同名占位符用 replaceAll 全部替换', () => {
    assert.equal(interpolatePrompt('{{x}}-{{x}}-{{x}}', { x: 'X' }), 'X-X-X')
  })

  it('已提供与未提供混合', () => {
    assert.equal(interpolatePrompt('{{a}} / {{b}} / {{c}}', { a: 'A', b: 'B' }), 'A / B / ')
  })
})

describe('AiTranslationService（OpenAI 兼容）', () => {
  it('空 text 直接返回，不发 fetch', async () => {
    mockJson(aiContent('unused'))
    const result = await makeAi().translateList({ text: [], from: 'en', to: 'zh-CN' })
    assert.deepEqual(result, { text: [], from: 'en', to: 'zh-CN' })
    assert.equal(captured.length, 0)
  })

  it('单段成功：URL/method/头/请求体关键字段 + withRequestTimeout 接入 signal', async () => {
    mockJson(aiContent('你好'))
    const result = await makeAi().translateList(BASE_REQ)
    const request = captured[0]
    assert.equal(request.url, 'https://api.openai.com/v1/chat/completions')
    assert.equal(request.method, 'POST')
    assert.equal(request.headers['content-type'], 'application/json')
    const body = parsedBody()
    assert.equal(body.model, 'gpt-4o-mini')
    assert.equal(body.temperature, 0)
    assert.equal(body.stream, false)
    assert.equal('max_tokens' in body, false)
    const messages = body.messages as { role: string; content: string }[]
    assert.equal(messages[0].role, 'system')
    assert.equal(messages[1].role, 'user')
    assert.match(messages[1].content, /Hello/)
    assert.match(messages[1].content, /zh-CN/)
    const sentSignal = request.signal
    assert.ok(sentSignal instanceof AbortSignal)
    assert.equal(sentSignal.aborted, false)
    assert.deepEqual(result.text, ['你好'])
    assert.equal(result.from, 'en')
    assert.equal(result.to, 'zh-CN')
  })

  it('多段成功：请求体用 SEP 拼接，响应按 SEP 切回', async () => {
    mockJson(aiContent(`译A${SEP}译B`))
    const result = await makeAi().translateList({ ...BASE_REQ, text: ['A', 'B'] })
    const messages = parsedBody().messages as { role: string; content: string }[]
    assert.match(messages[1].content, /A[\s\S]*B/)
    assert.equal(messages[1].content.includes(SEP), true)
    assert.deepEqual(result.text, ['译A', '译B'])
  })

  it('多段切分容忍「%% 前后换行数不一」（国产模型常见，对齐原版归一化）· v0.0.29', async () => {
    // 原版 entry.js:38662 用 replace(/(\n)?\n%%\n\n/g, ...) 把 1~2 个换行的 %%
    // 归一化成标准 \n\n%%\n\n 再切。本项目此前只认严格 \n\n%%\n\n，导致国产模型
    // （如 MiniMax）返回「译A\n%%\n译B」时整批合并成 1 段 ⇒ 译文错位/漏译。
    mockJson(aiContent('译A\n%%\n译B'))
    const result = await makeAi().translateList({ ...BASE_REQ, text: ['A', 'B'] })
    assert.deepEqual(result.text, ['译A', '译B'], '单换行 %% 也应切成两段')

    mockJson(aiContent('译A%%译B'))
    assert.deepEqual(
      (await makeAi().translateList({ ...BASE_REQ, text: ['A', 'B'] })).text,
      ['译A', '译B'],
      '无换行 %% 也应切成两段',
    )
  })

  it('响应切回时 trim 并过滤空段；全空白响应回退为 [content]', async () => {
    mockJson(aiContent(` 译A ${SEP}   ${SEP} 译B `))
    assert.deepEqual((await makeAi().translateList(BASE_REQ)).text, ['译A', '译B'])

    mockJson(aiContent('   '))
    assert.deepEqual((await makeAi().translateList(BASE_REQ)).text, ['   '])
  })

  it('apiUrl 去尾部斜杠 + baseUrlApiPath 覆盖 + 自定义 model', async () => {
    mockJson(aiContent('X'))
    const service = makeAi({
      apiUrl: 'https://example.com/v1///',
      baseUrlApiPath: '/custom/path',
      model: 'my-model',
    })
    assert.equal(service.getEndpoint(), 'https://example.com/v1/custom/path')
    await service.translateList(BASE_REQ)
    assert.equal(captured[0].url, 'https://example.com/v1/custom/path')
    assert.equal(parsedBody().model, 'my-model')
  })

  it('单段自定义 systemPrompt/prompt 与占位符插值（含 terms_prompt、清空未用占位符）', async () => {
    mockJson(aiContent('X'))
    await makeAi({
      systemPrompt: 'SYS {{to}}/{{from}}/{{target_language}}/{{terms_prompt}}/{{ghost}}',
      prompt: 'USR [{{text}}] {{to}}',
      termsPrompt: 'T',
    }).translateList(BASE_REQ)
    const messages = parsedBody().messages as { role: string; content: string }[]
    assert.equal(messages[0].content, 'SYS zh-CN/en/zh-CN/T/')
    assert.equal(messages[1].content, 'USR [Hello] zh-CN')
  })

  it('多段走 multipleSystemPrompt/multiplePrompt 分支', async () => {
    mockJson(aiContent('X'))
    await makeAi({
      multipleSystemPrompt: 'MSYS {{to}} {{terms_prompt}} {{leftover}}',
      multiplePrompt: 'MUSR {{text}} {{to}}',
      termsPrompt: 'TERMS',
    }).translateList({ ...BASE_REQ, text: ['a', 'b'] })
    const messages = parsedBody().messages as { role: string; content: string }[]
    assert.equal(messages[0].content, 'MSYS zh-CN TERMS ')
    assert.equal(messages[1].content, `MUSR a${SEP}b zh-CN`)
  })

  it('temperature/max_tokens/headerConfigs/bodyConfigs 合并', async () => {
    mockJson(aiContent('X'))
    await makeAi({
      temperature: 0.7,
      max_tokens: 1234,
      headerConfigs: { Authorization: 'Bearer k', 'X-Extra': 'v' },
      bodyConfigs: { top_p: 0.9, extra: 'yes' },
    }).translateList(BASE_REQ)
    const request = captured[0]
    assert.equal(request.headers['authorization'], 'Bearer k')
    assert.equal(request.headers['x-extra'], 'v')
    const body = parsedBody()
    assert.equal(body.temperature, 0.7)
    assert.equal(body.max_tokens, 1234)
    assert.equal(body.top_p, 0.9)
    assert.equal(body.extra, 'yes')
    assert.equal(body.model, 'gpt-4o-mini')
    assert.equal(body.stream, false)
  })

  it('fetch 抛错 → fetchError 且可重试', async () => {
    mockThrow(new Error('boom'))
    await expectError(() => makeAi().translateList(BASE_REQ), 'fetchError', true)
  })

  it('signal 已取消且 fetch 抛错 → aborted', async () => {
    mockThrow(new Error('boom'))
    const controller = new AbortController()
    controller.abort()
    await expectError(
      () => makeAi().translateList({ ...BASE_REQ, signal: controller.signal }),
      'aborted',
      false,
    )
  })

  it('429/500 可重试、400/401 不可重试，且带 status', async () => {
    const cases: { status: number; retryable: boolean }[] = [
      { status: 429, retryable: true },
      { status: 500, retryable: true },
      { status: 400, retryable: false },
      { status: 401, retryable: false },
    ]
    for (const c of cases) {
      mockJson(aiContent('X'), c.status)
      await expectError(() => makeAi().translateList(BASE_REQ), 'httpError', c.retryable, c.status)
    }
  })

  it('响应解析失败 → parseResponseError', async () => {
    mockJson({})
    await expectError(() => makeAi().translateList(BASE_REQ), 'parseResponseError', false)
  })
})

describe('ClaudeTranslationService（Anthropic Messages）', () => {
  it('空 text 直接返回，不发 fetch', async () => {
    mockJson(claudeContent('unused'))
    const result = await makeClaude().translateList({ text: [], from: 'en', to: 'zh-CN' })
    assert.deepEqual(result, { text: [], from: 'en', to: 'zh-CN' })
    assert.equal(captured.length, 0)
  })

  it('单段成功：/messages 路径、anthropic 头、system 提取、messages 只剩 user、max_tokens 默认 4096', async () => {
    mockJson(claudeContent('你好'))
    const result = await makeClaude({
      systemPrompt: 'SYS {{to}}',
      prompt: 'USR {{text}}',
    }).translateList(BASE_REQ)
    const request = captured[0]
    assert.equal(request.url, 'https://api.openai.com/v1/messages')
    assert.equal(request.method, 'POST')
    assert.equal(request.headers['content-type'], 'application/json')
    assert.equal(request.headers['anthropic-version'], '2023-06-01')
    assert.equal(request.headers['anthropic-dangerous-direct-browser-access'], 'true')
    const body = parsedBody()
    assert.equal(body.system, 'SYS zh-CN')
    assert.deepEqual(body.messages, [{ role: 'user', content: 'USR Hello' }])
    assert.equal('temperature' in body, false)
    assert.equal(body.max_tokens, 4096)
    assert.equal(body.model, 'gpt-4o-mini')
    assert.equal(body.stream, false)
    assert.deepEqual(result.text, ['你好'])
  })

  it('多段：user 内容用 SEP 拼接，响应按 SEP 切回', async () => {
    mockJson(claudeContent(`译A${SEP}译B`))
    const result = await makeClaude({ multiplePrompt: 'MUSR {{text}}' }).translateList({
      ...BASE_REQ,
      text: ['A', 'B'],
    })
    assert.deepEqual(parsedBody().messages, [{ role: 'user', content: `MUSR A${SEP}B` }])
    assert.deepEqual(result.text, ['译A', '译B'])
  })

  it('自定义 apiUrl/baseUrlApiPath/model/max_tokens/headerConfigs/bodyConfigs', async () => {
    mockJson(claudeContent('X'))
    const service = makeClaude({
      apiUrl: 'https://anthropic.example.com/v1///',
      baseUrlApiPath: '/v1/messages',
      model: 'claude-3',
      max_tokens: 2048,
      headerConfigs: { 'x-api-key': 'K' },
      bodyConfigs: { top_k: 5 },
    })
    // 对齐原版 Ks()（entry.js:9927）：apiUrl=/v1 + baseUrlApiPath=/v1/messages
    // 不视为重复 ⇒ 拼成 /v1/v1/messages（原版同样如此，用户应填不含 /v1 的 apiUrl）。
    assert.equal(service.getEndpoint(), 'https://anthropic.example.com/v1/v1/messages')
    await service.translateList(BASE_REQ)
    assert.equal(captured[0].url, 'https://anthropic.example.com/v1/v1/messages')
    assert.equal(captured[0].headers['x-api-key'], 'K')
    const body = parsedBody()
    assert.equal(body.model, 'claude-3')
    assert.equal(body.max_tokens, 2048)
    assert.equal(body.top_k, 5)
  })

  it('bodyConfigs 覆盖 messages 时 system/user 回退为空串', async () => {
    mockJson(claudeContent('X'))
    await makeClaude({ bodyConfigs: { messages: [] } }).translateList(BASE_REQ)
    const body = parsedBody()
    assert.equal(body.system, '')
    assert.deepEqual(body.messages, [{ role: 'user', content: '' }])
    assert.equal(body.max_tokens, 4096)
  })

  it('parseAnthropicResponse：多个 text 块拼接', async () => {
    mockJson({
      content: [
        { type: 'text', text: '你' },
        { type: 'text', text: '好' },
      ],
    })
    assert.deepEqual((await makeClaude().translateList(BASE_REQ)).text, ['你好'])
  })

  it('parseAnthropicResponse：空 content → parseResponseError', async () => {
    mockJson({ content: [] })
    await expectError(() => makeClaude().translateList(BASE_REQ), 'parseResponseError', false)
  })

  it('parseAnthropicResponse：非 text 块被过滤 → 无文本 → parseResponseError', async () => {
    mockJson({ content: [{ type: 'tool_use', text: 'ignored' }] })
    await expectError(() => makeClaude().translateList(BASE_REQ), 'parseResponseError', false)
  })

  it('响应切回 trim/过滤空段；全空白回退 [content]', async () => {
    mockJson(claudeContent(` 译A ${SEP}   ${SEP} 译B `))
    assert.deepEqual((await makeClaude().translateList(BASE_REQ)).text, ['译A', '译B'])

    mockJson(claudeContent('   '))
    assert.deepEqual((await makeClaude().translateList(BASE_REQ)).text, ['   '])
  })

  it('fetch 抛错 → fetchError 且可重试', async () => {
    mockThrow(new Error('boom'))
    await expectError(() => makeClaude().translateList(BASE_REQ), 'fetchError', true)
  })

  it('signal 已取消 → aborted', async () => {
    mockThrow(new Error('boom'))
    const controller = new AbortController()
    controller.abort()
    await expectError(
      () => makeClaude().translateList({ ...BASE_REQ, signal: controller.signal }),
      'aborted',
      false,
    )
  })

  it('429/500 可重试、400/401 不可重试，且带 status', async () => {
    const cases: { status: number; retryable: boolean }[] = [
      { status: 429, retryable: true },
      { status: 500, retryable: true },
      { status: 400, retryable: false },
      { status: 401, retryable: false },
    ]
    for (const c of cases) {
      mockJson(claudeContent('X'), c.status)
      await expectError(
        () => makeClaude().translateList(BASE_REQ),
        'httpError',
        c.retryable,
        c.status,
      )
    }
  })

  it('解析失败 → parseResponseError', async () => {
    mockJson({})
    await expectError(() => makeClaude().translateList(BASE_REQ), 'parseResponseError', false)
  })
})

describe('DeeplTranslationService', () => {
  it('空 text 直接返回，不发 fetch', async () => {
    mockJson({ translations: [] })
    const result = await makeDeepl().translateList({ text: [], from: 'en', to: 'zh-CN' })
    assert.deepEqual(result, { text: [], from: 'en', to: 'zh-CN' })
    assert.equal(captured.length, 0)
  })

  it('单段成功：URL/method/头/请求体（语言代码大写）', async () => {
    mockJson({ translations: [{ text: '你好' }] })
    const result = await makeDeepl().translateList(BASE_REQ)
    const request = captured[0]
    assert.equal(DEEPL_API_URL, 'https://api-free.deepl.com/v2/translate')
    assert.equal(request.url, DEEPL_API_URL)
    assert.equal(request.method, 'POST')
    assert.equal(request.headers['content-type'], 'application/json')
    assert.deepEqual(JSON.parse(request.body), {
      text: ['Hello'],
      source_lang: 'EN',
      target_lang: 'ZH',
    })
    assert.deepEqual(result.text, ['你好'])
    assert.equal(result.from, 'en')
    assert.equal(result.to, 'zh-CN')
  })

  it('from=auto 保留 auto，多段返回 translations 数组', async () => {
    mockJson({ translations: [{ text: '译1' }, { text: '译2' }] })
    const result = await makeDeepl().translateList({ text: ['a', 'b'], from: 'auto', to: 'zh-CN' })
    assert.deepEqual(JSON.parse(captured[0].body), {
      text: ['a', 'b'],
      source_lang: 'auto',
      target_lang: 'ZH',
    })
    assert.deepEqual(result.text, ['译1', '译2'])
  })

  it('自定义 apiUrl / headerConfigs / bodyConfigs', async () => {
    mockJson({ translations: [{ text: '译' }] })
    await makeDeepl({
      apiUrl: 'https://api.deepl.com/v2/translate',
      headerConfigs: { Authorization: 'DeepL-Auth-Key K' },
      bodyConfigs: { formality: 'more', model_type: 'prefers_more' },
    }).translateList(BASE_REQ)
    assert.equal(captured[0].url, 'https://api.deepl.com/v2/translate')
    assert.equal(captured[0].headers['authorization'], 'DeepL-Auth-Key K')
    const body = parsedBody()
    assert.equal(body.formality, 'more')
    assert.equal(body.model_type, 'prefers_more')
    assert.equal(body.source_lang, 'EN')
  })

  it('fetch 抛错 → fetchError 且可重试', async () => {
    mockThrow(new Error('boom'))
    await expectError(() => makeDeepl().translateList(BASE_REQ), 'fetchError', true)
  })

  it('signal 已取消 → aborted', async () => {
    mockThrow(new Error('boom'))
    const controller = new AbortController()
    controller.abort()
    await expectError(
      () => makeDeepl().translateList({ ...BASE_REQ, signal: controller.signal }),
      'aborted',
      false,
    )
  })

  it('429/500 可重试、400/401 不可重试，且带 status', async () => {
    const cases: { status: number; retryable: boolean }[] = [
      { status: 429, retryable: true },
      { status: 500, retryable: true },
      { status: 400, retryable: false },
      { status: 401, retryable: false },
    ]
    for (const c of cases) {
      mockJson({ translations: [{ text: 'X' }] }, c.status)
      await expectError(
        () => makeDeepl().translateList(BASE_REQ),
        'httpError',
        c.retryable,
        c.status,
      )
    }
  })

  it('translations 缺失 → parseResponseError', async () => {
    mockJson({})
    await expectError(() => makeDeepl().translateList(BASE_REQ), 'parseResponseError', false)
  })

  it('translations 条数与输入不一致 → parseResponseError', async () => {
    mockJson({ translations: [{ text: '译1' }] })
    await expectError(
      () => makeDeepl().translateList({ ...BASE_REQ, text: ['a', 'b'] }),
      'parseResponseError',
      false,
    )
  })
})

describe('GeminiTranslationService', () => {
  it('空 text 直接返回，不发 fetch', async () => {
    mockJson(geminiContent('unused'))
    const result = await makeGemini().translateList({ text: [], from: 'en', to: 'zh-CN' })
    assert.deepEqual(result, { text: [], from: 'en', to: 'zh-CN' })
    assert.equal(captured.length, 0)
  })

  it('单段成功：端点含模型名与 :generateContent、systemInstruction/contents/generationConfig', async () => {
    mockJson(geminiContent('你好'))
    const result = await makeGemini().translateList(BASE_REQ)
    const request = captured[0]
    assert.equal(GEMINI_API_URL, 'https://generativelanguage.googleapis.com/v1beta/models')
    assert.equal(request.url, `${GEMINI_API_URL}/gemini-2.5-flash:generateContent`)
    assert.equal(request.method, 'POST')
    assert.equal(request.headers['content-type'], 'application/json')
    const body = parsedBody()
    assert.ok(body.systemInstruction)
    assert.ok(body.contents)
    assert.deepEqual(body.generationConfig, { temperature: 0 })
    assert.deepEqual(result.text, ['你好'])
  })

  it('自定义 prompt/systemPrompt 插值 + generationConfig + headerConfigs/bodyConfigs', async () => {
    mockJson(geminiContent('你好'))
    await makeGemini({
      systemPrompt: 'SYS {{to}}/{{from}}/{{ghost}}',
      prompt: 'USR {{text}} {{to}}',
      bodyConfigs: { maxOutputTokens: 100 },
      headerConfigs: { 'x-goog-api-key': 'KEY' },
    }).translateList(BASE_REQ)
    assert.equal(captured[0].headers['x-goog-api-key'], 'KEY')
    const body = parsedBody()
    assert.deepEqual(body.systemInstruction, { parts: [{ text: 'SYS zh-CN/en/{{ghost}}' }] })
    assert.deepEqual(body.contents, [{ role: 'user', parts: [{ text: 'USR Hello zh-CN' }] }])
    assert.deepEqual(body.generationConfig, { temperature: 0 })
    assert.equal(body.maxOutputTokens, 100)
  })

  it('多段默认提示词走 multiple 分支，响应按 SEP 切回', async () => {
    mockJson(geminiContent(`译A${SEP}译B`))
    const result = await makeGemini().translateList({ ...BASE_REQ, text: ['A', 'B'] })
    const body = parsedBody()
    assert.ok(body.systemInstruction)
    assert.ok(body.contents)
    assert.deepEqual(result.text, ['译A', '译B'])
  })

  it('多段：multiplePrompt/multipleSystemPrompt + 自定义 model 端点', async () => {
    mockJson(geminiContent(`译A${SEP}译B`))
    const result = await makeGemini({
      multipleSystemPrompt: 'MSYS {{to}}',
      multiplePrompt: 'MUSR {{text}}',
      model: 'gemini-custom',
    }).translateList({ ...BASE_REQ, text: ['A', 'B'] })
    assert.equal(captured[0].url, `${GEMINI_API_URL}/gemini-custom:generateContent`)
    const body = parsedBody()
    assert.deepEqual(body.systemInstruction, { parts: [{ text: 'MSYS zh-CN' }] })
    assert.deepEqual(body.contents, [{ role: 'user', parts: [{ text: `MUSR A${SEP}B` }] }])
    assert.deepEqual(result.text, ['译A', '译B'])
  })

  it('apiUrl 尾部斜杠去除', async () => {
    mockJson(geminiContent('X'))
    const service = makeGemini({ apiUrl: 'https://proxy.example.com/v1beta/models///' })
    assert.equal(
      service.getEndpoint(),
      'https://proxy.example.com/v1beta/models/gemini-2.5-flash:generateContent',
    )
    await service.translateList(BASE_REQ)
    assert.equal(
      captured[0].url,
      'https://proxy.example.com/v1beta/models/gemini-2.5-flash:generateContent',
    )
  })

  it('多个 parts 拼接，缺失 text 的 part 视为空串', async () => {
    mockJson({ candidates: [{ content: { parts: [{ text: '你' }, {}, { text: '好' }] } }] })
    assert.deepEqual((await makeGemini().translateList(BASE_REQ)).text, ['你好'])
  })

  it('响应切回 trim 并过滤空段', async () => {
    mockJson(geminiContent(` 译A ${SEP}   ${SEP} 译B `))
    assert.deepEqual((await makeGemini().translateList(BASE_REQ)).text, ['译A', '译B'])
  })

  it('candidates 各层缺失/为空 → parseResponseError', async () => {
    const badPayloads: unknown[] = [
      {},
      { candidates: [] },
      { candidates: [{}] },
      { candidates: [{ content: {} }] },
      { candidates: [{ content: { parts: [] } }] },
    ]
    for (const payload of badPayloads) {
      mockJson(payload)
      await expectError(() => makeGemini().translateList(BASE_REQ), 'parseResponseError', false)
    }
  })

  it('fetch 抛错 → fetchError 且可重试', async () => {
    mockThrow(new Error('boom'))
    await expectError(() => makeGemini().translateList(BASE_REQ), 'fetchError', true)
  })

  it('signal 已取消 → aborted', async () => {
    mockThrow(new Error('boom'))
    const controller = new AbortController()
    controller.abort()
    await expectError(
      () => makeGemini().translateList({ ...BASE_REQ, signal: controller.signal }),
      'aborted',
      false,
    )
  })

  it('429/500 可重试、400/401 不可重试，且带 status', async () => {
    const cases: { status: number; retryable: boolean }[] = [
      { status: 429, retryable: true },
      { status: 500, retryable: true },
      { status: 400, retryable: false },
      { status: 401, retryable: false },
    ]
    for (const c of cases) {
      mockJson(geminiContent('X'), c.status)
      await expectError(
        () => makeGemini().translateList(BASE_REQ),
        'httpError',
        c.retryable,
        c.status,
      )
    }
  })
})
