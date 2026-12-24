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

  it('多段成功：请求体用 `[[pN]]` 标记协议（原版 `Bz()`），响应按 id 切回', async () => {
    // 2026-11-21：原版 v1.34.4 多段 AI 请求用**逐项编号**的标记协议
    // （`Bz()` @840414），不是 `%%` 拼接。响应按 id 回填 ⇒ 不会错位。
    mockJson(aiContent(['[[p0]]', '译A', '[[p1]]', '译B', '[[end]]'].join('\n')))
    const result = await makeAi().translateList({ ...BASE_REQ, text: ['A', 'B'] })
    const messages = parsedBody().messages as { role: string; content: string }[]
    assert.match(messages[1].content, /\[\[p0\]\]\nA\n\[\[p1\]\]\nB\n\[\[source_end\]\]/)
    assert.equal(messages[1].content.includes(SEP), false, '不再用 %% 拼接')
    assert.match(messages[0].content, /Multi-item processing protocol/)
    assert.deepEqual(result.text, ['译A', '译B'])
  })

  it('模型漏回某个 id ⇒ 该段拿空串（**不把别的段的译文错位给它**）', async () => {
    // 这是用户主诉「只有一部分段落翻译」的根因修复点：
    // 旧实现按下标回填 ⇒ 模型少回一条时，后面所有段全部错位成空。
    mockJson(aiContent(['[[p0]]', '译A', '[[end]]'].join('\n')))
    const service = makeAi({ aiBatch: { maxRecoveryNodeRequests: 0 } })
    const result = await service.translateList({ ...BASE_REQ, text: ['A', 'B'] })
    assert.deepEqual(result.text, ['译A', ''])
  })

  it('模型漏回某个 id ⇒ 按原版 `recoveryPolicy` 把缺失项合成一批重发补齐', async () => {
    // 原版 `recoveryPolicy: "budgeted_fallback"`：未解决的条目重新请求。
    // 本项目把缺失项**合成一批**重发（一轮只多一个请求）。
    let call = 0
    globalThis.fetch = (async (url: string, init?: RequestInit) => {
      captured.push(record(url, init))
      call += 1
      const payload =
        call === 1 ? aiContent(['[[p0]]', '译A', '[[end]]'].join('\n')) : aiContent('译B')
      return new Response(JSON.stringify(payload), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    }) as typeof fetch
    const service = makeAi({ aiBatch: { maxRecoveryNodeRequests: 2 } })
    const result = await service.translateList({ ...BASE_REQ, text: ['A', 'B'] })
    assert.deepEqual(result.text, ['译A', '译B'])
    assert.equal(captured.length, 2, '缺失项应被合成一批重发一次')
    // 只剩 1 条缺失 ⇒ 重发走**单条纯文本协议**（原版 `Sh()` 的 single 分支）
    const retryBody = parsedBody(1).messages as { role: string; content: string }[]
    assert.match(retryBody[1].content, /\nB$/)
  })

  it('多段兼容路径：模型无视标记协议 ⇒ 退回 `%%` 切分（v0.0.29 的归一化仍生效）', async () => {
    // 原版 entry.js:38662 用 replace(/(\n)?\n%%\n\n/g, ...) 把 1~2 个换行的 %%
    // 归一化成标准 \n\n%%\n\n 再切。
    mockJson(aiContent('译A\n%%\n译B'))
    const result = await makeAi({ aiBatch: { maxRecoveryNodeRequests: 0 } }).translateList({
      ...BASE_REQ,
      text: ['A', 'B'],
    })
    assert.deepEqual(result.text, ['译A', '译B'], '单换行 %% 也应切成两段')

    mockJson(aiContent('译A%%译B'))
    assert.deepEqual(
      (
        await makeAi({ aiBatch: { maxRecoveryNodeRequests: 0 } }).translateList({
          ...BASE_REQ,
          text: ['A', 'B'],
        })
      ).text,
      ['译A', '译B'],
      '无换行 %% 也应切成两段',
    )
  })

  it('单条响应：整段就是这一条的译文（原版 `jz()` 的 single 分支）', async () => {
    // 原版：单条请求时响应**不再按 %% 切分**（标记协议只用于多条）。
    mockJson(aiContent(` 译A ${SEP} 译B `))
    assert.deepEqual((await makeAi().translateList(BASE_REQ)).text, [`译A ${SEP} 译B`])

    mockJson(aiContent('   '))
    assert.deepEqual((await makeAi().translateList(BASE_REQ)).text, [''])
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
    // 系统提示词末尾会追加原版的「单条纯文本协议」补充指令（`l7`）。
    assert.ok(messages[0].content.startsWith('SYS zh-CN/en/zh-CN/T/'))
    assert.match(messages[0].content, /Return only the processed text/)
    assert.equal(messages[1].content, 'USR [Hello] zh-CN')
  })

  it('多段走**标记协议**分支：系统提示词 = aiBatch.taskSystemPrompt + 协议说明', async () => {
    // 原版 `_translate()`：批量路径的系统提示词恒为 `aiBatch.taskSystemPrompt`
    // （**不是** `systemPrompt` / `multipleSystemPrompt`）。
    mockJson(aiContent('X'))
    await makeAi({
      aiBatch: { taskSystemPrompt: 'TASK {{to}}' },
      systemPrompt: 'SINGLE {{to}}',
      multipleSystemPrompt: 'MULTI {{to}}',
      termsPrompt: 'TERMS',
    }).translateList({ ...BASE_REQ, text: ['a', 'b'] })
    const messages = parsedBody().messages as { role: string; content: string }[]
    assert.ok(messages[0].content.startsWith('TASK zh-CN'))
    assert.match(messages[0].content, /Multi-item processing protocol/)
    assert.equal(messages[0].content.includes('MULTI'), false)
    assert.match(messages[1].content, /\[\[p0\]\]\na\n\[\[p1\]\]\nb\n\[\[source_end\]\]/)
  })

  it('单段走纯文本协议分支：系统提示词 = taskSystemPrompt + 纯文本补充指令', async () => {
    mockJson(aiContent('X'))
    await makeAi({
      aiBatch: { taskSystemPrompt: 'TASK {{to}}' },
      prompt: 'USR {{text}}',
    }).translateList(BASE_REQ)
    const messages = parsedBody().messages as { role: string; content: string }[]
    assert.ok(messages[0].content.startsWith('TASK zh-CN'))
    assert.match(messages[0].content, /Return only the processed text/)
    assert.equal(messages[1].content, 'USR Hello')
  })

  it('aiBatchPolicy.sameTextFallback=true：同文响应触发恢复重试并采用重试译文', async () => {
    let call = 0
    globalThis.fetch = (async (url: string, init?: RequestInit) => {
      captured.push(record(url, init))
      call += 1
      const payload = aiContent(call === 1 ? 'Hello world' : '你好世界')
      return new Response(JSON.stringify(payload), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    }) as typeof fetch
    const service = makeAi({
      aiBatch: { maxRecoveryNodeRequests: 1 },
      aiBatchPolicy: { sameTextFallback: true, sameTextMinCharacters: 4 },
    })
    const result = await service.translateList({ ...BASE_REQ, text: ['Hello world'] })
    assert.deepEqual(result.text, ['你好世界'])
    assert.equal(captured.length, 2)
    const retryBody = parsedBody(1).messages as { role: string; content: string }[]
    assert.match(retryBody[1].content, /\nHello world$/)
  })

  it('aiBatchPolicy 默认关闭：同文响应原样接受，不触发重试', async () => {
    mockJson(aiContent('Hello world'))
    const result = await makeAi({ aiBatch: { maxRecoveryNodeRequests: 2 } }).translateList({
      ...BASE_REQ,
      text: ['Hello world'],
    })
    assert.deepEqual(result.text, ['Hello world'])
    assert.equal(captured.length, 1)
  })

  it('aiBatchPolicy：豁免语言对（zh-CN→zh-TW）与短于阈值的文本不触发同文回退', async () => {
    mockJson(aiContent('你好世界'))
    const service = makeAi({
      aiBatch: { maxRecoveryNodeRequests: 2 },
      aiBatchPolicy: { sameTextFallback: true },
    })
    const ignored = await service.translateList({
      text: ['你好世界'],
      from: 'zh-CN',
      to: 'zh-TW',
    })
    assert.deepEqual(ignored.text, ['你好世界'], '默认豁免 zh-CN2zh-TW')
    assert.equal(captured.length, 1)

    captured.length = 0
    mockJson(aiContent('Hello'))
    const tooShort = await makeAi({
      aiBatch: { maxRecoveryNodeRequests: 2 },
      aiBatchPolicy: { sameTextFallback: true, sameTextMinCharacters: 10 },
    }).translateList({ ...BASE_REQ, text: ['Hello'] })
    assert.deepEqual(tooShort.text, ['Hello'], '原文 5 字符 < 最小字符数 10')
    assert.equal(captured.length, 1)

    captured.length = 0
    mockJson(aiContent('Hello'))
    const strict = await makeAi({
      aiBatch: { maxRecoveryNodeRequests: 0 },
      aiBatchPolicy: { sameTextFallback: true, sameTextMinCharacters: 5 },
    }).translateList({ ...BASE_REQ, text: ['Hello'] })
    assert.deepEqual(strict.text, [''], '阈值降到 5 后同样响应被判定同文 ⇒ 失败')
  })

  it('aiBatchPolicy：恢复轮次后仍同文 ⇒ 该条按失败（空串）返回', async () => {
    mockJson(aiContent('Hello world'))
    const result = await makeAi({
      aiBatch: { maxRecoveryNodeRequests: 2 },
      aiBatchPolicy: { sameTextFallback: true, sameTextMinCharacters: 4 },
    }).translateList({ ...BASE_REQ, text: ['Hello world'] })
    assert.deepEqual(result.text, [''])
    assert.equal(captured.length, 2, '首次 + 第 1 轮重试均同文后不再继续')
  })

  it('aiBatchPolicy：批次中仅同文条目进入重试，其余译文保留', async () => {
    let call = 0
    globalThis.fetch = (async (url: string, init?: RequestInit) => {
      captured.push(record(url, init))
      call += 1
      const content =
        call === 1 ? ['[[p0]]', 'Alpha same', '[[p1]]', '乙', '[[end]]'].join('\n') : '甲'
      return new Response(JSON.stringify(aiContent(content)), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    }) as typeof fetch
    const service = makeAi({
      aiBatch: { maxRecoveryNodeRequests: 1 },
      aiBatchPolicy: { sameTextFallback: true, sameTextMinCharacters: 4 },
    })
    const result = await service.translateList({
      text: ['Alpha same', 'Beta'],
      from: 'en',
      to: 'zh-CN',
    })
    assert.deepEqual(result.text, ['甲', '乙'])
    assert.equal(captured.length, 2)
    const retryBody = parsedBody(1).messages as { role: string; content: string }[]
    assert.match(retryBody[1].content, /\nAlpha same$/)
    assert.equal(retryBody[1].content.includes('Beta'), false)
  })

  it('aiBatchPolicy.enableArticleTerminology：关闭时不注入术语协议提示且不返回 terms', async () => {
    mockJson(
      aiContent(
        [
          '[[p0]]',
          '本郷聡は仮面ライダーだ',
          '[[p1]]',
          '仮面ライダー',
          '[[terms]]',
          '[[term]]',
          'Satoshi Hongo',
          '本郷聡',
          '[[end]]',
        ].join('\n'),
      ),
    )
    const result = await makeAi({ aiBatch: { maxRecoveryNodeRequests: 0 } }).translateList({
      text: ['Satoshi Hongo is Kamen Rider', 'Kamen Rider'],
      from: 'en',
      to: 'ja',
    })
    assert.deepEqual(result.text, ['本郷聡は仮面ライダーだ', '仮面ライダー'])
    assert.equal(result.terms, undefined)
    const messages = parsedBody().messages as { role: string; content: string }[]
    assert.equal(messages[0].content.includes('In the [[terms]] section'), false)
    assert.equal(messages[0].content.includes('{{ai_batch_terminology_prompt}}'), false)
  })

  it('aiBatchPolicy.enableArticleTerminology：注入术语协议并从 [[terms]] 解析证据术语', async () => {
    const content = [
      '[[p0]]',
      '本郷聡は仮面ライダーだ',
      '[[p1]]',
      '仮面ライダー',
      '[[terms]]',
      '[[term]]',
      'Satoshi Hongo',
      '本郷聡',
      '[[term]]',
      'Ghost',
      '幽灵',
      '[[end]]',
    ].join('\n')
    mockJson(aiContent(content))
    const service = makeAi({
      aiBatch: { maxRecoveryNodeRequests: 0 },
      aiBatchPolicy: { enableArticleTerminology: true },
    })
    const result = await service.translateList({
      text: ['Satoshi Hongo is Kamen Rider', 'The Ghost appears'],
      from: 'en',
      to: 'ja',
    })
    assert.deepEqual(result.text, ['本郷聡は仮面ライダーだ', '仮面ライダー'])
    assert.deepEqual(result.terms, [{ source: 'Satoshi Hongo', target: '本郷聡' }])
    const messages = parsedBody().messages as { role: string; content: string }[]
    assert.match(messages[0].content, /In the \[\[terms\]\] section/)
    assert.match(messages[0].content, /\[\[terms\]\]/)
    assert.equal(messages[0].content.includes('{{ai_batch_terminology_prompt}}'), false)
  })

  it('aiBatchPolicy 不作用于显式 promptOverride（划词）路径', async () => {
    mockJson(aiContent('Hello world'))
    const result = await makeAi({
      aiBatch: { maxRecoveryNodeRequests: 1 },
      aiBatchPolicy: {
        sameTextFallback: true,
        sameTextMinCharacters: 2,
        enableArticleTerminology: true,
      },
    }).translateList({
      ...BASE_REQ,
      text: ['Hello world'],
      promptOverride: { systemPrompt: 'SYS', userPrompt: 'PROMPT' },
    })
    assert.deepEqual(result.text, ['Hello world'])
    assert.equal(result.terms, undefined)
    assert.equal(captured.length, 1)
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

  // 2026-11-30 用户主诉：「获取可用模型能成功，但点测速始终不过」。
  // 原版非 2xx 分支把**响应体前 500 字**当错误消息（`background.js`
  // `h.slice(0,500)` ⇒ `new F("fetchError", y)`）⇒ 用户能看到网关真实原因
  // （如「模型不存在」/「Key 无效」），而不是只有 `HTTP 404`。
  it('非 2xx 把提供商错误正文带给用户（不是只有状态码）', async () => {
    mockJson(
      { error: { message: 'No endpoints found for model m1', type: 'invalid_request_error' } },
      404,
    )
    const error = await makeAi()
      .translateList(BASE_REQ)
      .then(
        () => undefined,
        (e: unknown) => e,
      )
    assert.ok(error instanceof TranslationError)
    assert.equal(error.code, 'httpError')
    assert.equal(error.message, 'No endpoints found for model m1')
  })

  it('非 2xx 且响应体不是 JSON → 原样截断给出', async () => {
    globalThis.fetch = (async () =>
      new Response('<html>502 Bad Gateway</html>', { status: 502 })) as typeof fetch
    const error = await makeAi()
      .translateList(BASE_REQ)
      .then(
        () => undefined,
        (e: unknown) => e,
      )
    assert.ok(error instanceof TranslationError)
    assert.match(error.message, /502 Bad Gateway/)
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
    assert.equal(request.url, 'https://api.anthropic.com/v1/messages')
    assert.equal(request.method, 'POST')
    assert.equal(request.headers['content-type'], 'application/json')
    assert.equal(request.headers['anthropic-version'], '2023-06-01')
    assert.equal(request.headers['anthropic-dangerous-direct-browser-access'], 'true')
    const body = parsedBody()
    assert.ok(String(body.system).startsWith('SYS zh-CN'))
    assert.match(String(body.system), /Return only the processed text/)
    assert.deepEqual(body.messages, [{ role: 'user', content: 'USR Hello' }])
    assert.equal('temperature' in body, false)
    assert.equal(body.max_tokens, 4096)
    assert.equal(body.model, 'gpt-4o-mini')
    assert.equal(body.stream, false)
    assert.deepEqual(result.text, ['你好'])
  })

  it('多段：user 内容用 `[[pN]]` 标记协议，响应按 id 切回', async () => {
    mockJson(claudeContent(['[[p0]]', '译A', '[[p1]]', '译B', '[[end]]'].join('\n')))
    const result = await makeClaude().translateList({
      ...BASE_REQ,
      text: ['A', 'B'],
    })
    const messages = parsedBody().messages as { role: string; content: string }[]
    assert.match(messages[0].content, /\[\[p0\]\]\nA\n\[\[p1\]\]\nB\n\[\[source_end\]\]/)
    assert.match(String(parsedBody().system), /Multi-item processing protocol/)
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

  it('单条响应：整段就是这一条的译文（原版 `jz()` 的 single 分支）', async () => {
    mockJson(claudeContent(` 译A ${SEP} 译B `))
    assert.deepEqual((await makeClaude().translateList(BASE_REQ)).text, [`译A ${SEP} 译B`])

    mockJson(claudeContent('   '))
    assert.deepEqual((await makeClaude().translateList(BASE_REQ)).text, [''])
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
    // 原版 DeepL 请求体固定带 `tag_handling: "html"` + `model_type: "quality_optimized"`
    // （`background.js` @「tag_handling:"html",model_type:"quality_optimized"」）。
    assert.deepEqual(JSON.parse(request.body), {
      text: ['Hello'],
      source_lang: 'EN',
      target_lang: 'ZH',
      model_type: 'quality_optimized',
      tag_handling: 'html',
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
      model_type: 'quality_optimized',
      tag_handling: 'html',
    })
    assert.deepEqual(result.text, ['译1', '译2'])
  })

  // 原版 `serviceConfig.tag_handling` 的三种语义
  // （`background.js` 的 DeepL 服务类）：
  //   "smart" → isRichTranslate ? "html" : 不带
  //   "none"  → 不带
  //   其它    → 直接使用该值
  it('tag_handling="none" ⇒ 请求体不带 tag_handling', async () => {
    mockJson({ translations: [{ text: '译' }] })
    await makeDeepl({ tag_handling: 'none' }).translateList(BASE_REQ)
    const body = parsedBody()
    assert.equal('tag_handling' in body, false)
    assert.equal(body.model_type, 'quality_optimized')
  })

  it('tag_handling="smart" ⇒ 按 rich 决定（false 时不带，true 时 html）', async () => {
    mockJson({ translations: [{ text: '译' }] })
    await makeDeepl({ tag_handling: 'smart' }).translateList({ ...BASE_REQ, rich: false })
    assert.equal('tag_handling' in parsedBody(), false)

    mockJson({ translations: [{ text: '译' }] })
    await makeDeepl({ tag_handling: 'smart' }).translateList({ ...BASE_REQ, rich: true })
    // 第二次请求 ⇒ captured[1]（ 是测试文件级的累积数组）
    assert.equal(parsedBody(captured.length - 1).tag_handling, 'html')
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
    assert.deepEqual(body.systemInstruction, {
      parts: [
        {
          text: 'SYS zh-CN/en/{{ghost}}\nReturn only the processed text, without source text, markers, titles,\nexplanations, or an enclosing Markdown fence. Preserve fenced code blocks that\nbelong to the processed content.',
        },
      ],
    })
    assert.deepEqual(body.contents, [{ role: 'user', parts: [{ text: 'USR Hello zh-CN' }] }])
    assert.deepEqual(body.generationConfig, { temperature: 0 })
    assert.equal(body.maxOutputTokens, 100)
  })

  it('多段走 `[[pN]]` 标记协议（原版 gemini `extends: "ai"` ⇒ 同一套协议）', async () => {
    mockJson(geminiContent(['[[p0]]', '译A', '[[p1]]', '译B', '[[end]]'].join('\n')))
    const result = await makeGemini().translateList({ ...BASE_REQ, text: ['A', 'B'] })
    const body = parsedBody()
    assert.ok(body.systemInstruction)
    assert.ok(body.contents)
    const instruction = (body.systemInstruction as { parts: { text: string }[] }).parts[0].text
    assert.match(instruction, /Multi-item processing protocol/)
    const user = (body.contents as { parts: { text: string }[] }[])[0].parts[0].text
    assert.match(user, /\[\[p0\]\]\nA\n\[\[p1\]\]\nB\n\[\[source_end\]\]/)
    assert.deepEqual(result.text, ['译A', '译B'])
  })

  it('多段：自定义 model 端点 + 标记协议', async () => {
    mockJson(geminiContent(['[[p0]]', '译A', '[[p1]]', '译B', '[[end]]'].join('\n')))
    const result = await makeGemini({ model: 'gemini-custom' }).translateList({
      ...BASE_REQ,
      text: ['A', 'B'],
    })
    assert.equal(captured[0].url, `${GEMINI_API_URL}/gemini-custom:generateContent`)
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

  it('Gemini 同文回退 + 批量术语协议（aiBatchPolicy 同样作用于 Gemini）', async () => {
    let call = 0
    globalThis.fetch = (async (url: string, init?: RequestInit) => {
      captured.push(record(url, init))
      call += 1
      const content =
        call === 1
          ? [
              '[[p0]]',
              'Hello world',
              '[[p1]]',
              '本郷聡は仮面ライダーだ',
              '[[terms]]',
              '[[term]]',
              'Hongo',
              '本郷',
              '[[end]]',
            ].join('\n')
          : '你好世界'
      return new Response(JSON.stringify(geminiContent(content)), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    }) as typeof fetch
    const service = makeGemini({
      aiBatch: { maxRecoveryNodeRequests: 1 },
      aiBatchPolicy: {
        sameTextFallback: true,
        sameTextMinCharacters: 4,
        enableArticleTerminology: true,
      },
    })
    const result = await service.translateList({
      text: ['Hello world', 'Satoshi Hongo is Kamen Rider'],
      from: 'en',
      to: 'zh-CN',
    })
    assert.deepEqual(result.text, ['你好世界', '本郷聡は仮面ライダーだ'])
    assert.deepEqual(result.terms, [{ source: 'Hongo', target: '本郷' }])
    assert.equal(captured.length, 2)
    const body = parsedBody() as {
      systemInstruction: { parts: { text: string }[] }
      contents: { parts: { text: string }[] }[]
    }
    assert.match(body.systemInstruction.parts[0].text, /In the \[\[terms\]\] section/)
    assert.equal(
      body.systemInstruction.parts[0].text.includes('{{ai_batch_terminology_prompt}}'),
      false,
    )
    const retryBody = parsedBody(1) as { contents: { parts: { text: string }[] }[] }
    assert.match(retryBody.contents[0].parts[0].text, /Hello world/)
    assert.equal(retryBody.contents[0].parts[0].text.includes('Satoshi Hongo'), false)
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
