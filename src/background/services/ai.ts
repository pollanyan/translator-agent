/**
 * AI 引擎（OpenAI 兼容 / Anthropic Messages / Gemini）。
 *
 * 证据：
 *   - 请求体与端点：recovery-v1.34.4-unpack/original-default-config.json → `translationServices.ai`
 *     （`baseUrlApiPath` 默认 "/chat/completions"；claude 为 "/messages"）
 *   - 提示词与占位符：同文件 `ai.systemPrompt` / `ai.multipleSystemPrompt` 等
 *   - 响应解析：src/shared/schema/translate-response.ts
 * 参见 docs/delivery/DESIGN.md §4.5。
 */

import {
  AI_MULTIPLE_PROMPT,
  AI_MULTIPLE_SYSTEM_PROMPT,
  AI_PROMPT,
  AI_SYSTEM_PROMPT,
} from '../../shared/schema/ai-common-settings.ts'
import {
  parseAnthropicResponse,
  parseOpenAiResponse,
} from '../../shared/schema/translate-response.ts'
import { PARAGRAPH_SEPARATOR } from '../../shared/constants.ts'

/**
 * 把 AI 服务返回的译文按 %% 切回多段（OpenAI / Anthropic 两分支共用）。
 *
 * 2026-11-18（v0.0.29）对齐原版 normalize（entry.js:38662）：国产模型常返回
 * 「译A\n%%\n译B」或「译A%%译B」，%% 前后换行数不固定，先归一化成标准 SEP
 * 再切，避免整批合并成 1 段导致译文错位/漏译。
 */
function splitTranslatedParts(content: string): string[] {
  const normalized = content.replace(/\s*%%\s*/g, `\n\n${PARAGRAPH_SEPARATOR}\n\n`)
  return normalized
    .split(`\n\n${PARAGRAPH_SEPARATOR}\n\n`)
    .map((p) => p.trim())
    .filter((p) => p.length > 0)
}
import {
  BaseTranslationService,
  TranslationError,
  withRequestTimeout,
  type ServiceConfig,
  type TranslateRequest,
  type TranslateResult,
} from './base.ts'

/** AI 服务的公共字段（对应原版 `ai` 基类定义）。 */
export interface AiServiceConfig extends ServiceConfig {
  baseUrlApiPath?: string | null
  systemPrompt?: string | null
  multipleSystemPrompt?: string | null
  prompt?: string | null
  multiplePrompt?: string | null
  model?: string | null
  temperature?: number | null
  max_tokens?: number | null
  /** 由用户术语库生成的 `{{terms_prompt}}` 内容（未启用时为空串）。 */
  termsPrompt?: string | null
}

/**
 * 提示词占位符插值（纯函数，便于单测）。
 *
 * ⚠️ 原版 `ai.systemPrompt` 含 `{{title_prompt}}` / `{{summary_prompt}}` /
 * `{{terms_prompt}}` 等占位符（SPEC §4.5 占位符全集）。这些由上下文分析
 * 或服务端模板填充；本项目无该子系统（§3.2 排除项），对应值为空串。
 * 旧实现只替换 to/from/text ⇒ 请求体里残留字面量 `{{terms_prompt}}`。
 * 现在未提供的占位符一律清空。
 */
export function interpolatePrompt(
  template: string,
  vars: Record<string, string | undefined>,
): string {
  let result = template
  for (const [key, value] of Object.entries(vars)) {
    if (value === undefined) continue
    result = result.replaceAll(`{{${key}}}`, value)
  }
  return result.replace(/\{\{[a-zA-Z_]+\}\}/g, '')
}

/**
 * AI 翻译通用实现（OpenAI 兼容协议为默认）。
 *
 * 证据：DESIGN §4.5.1 —— 端点 `POST {base}/chat/completions`，
 * 分隔符 `%%`，每批段数取 `maxTextGroupLengthPerRequest`。
 */
export class AiTranslationService extends BaseTranslationService {
  /** AI 服务标记（影响批次计算逻辑）。 */
  override readonly isAI = true

  protected readonly aiConfig: AiServiceConfig

  constructor(serviceConfig: ServiceConfig) {
    super(serviceConfig)
    this.aiConfig = serviceConfig as AiServiceConfig
  }

  /** API 基址（去掉尾部斜杠）。 */
  protected getBaseUrl(): string {
    const apiUrl = String(this.aiConfig.apiUrl ?? 'https://api.openai.com/v1')
    return apiUrl.replace(/\/+$/, '')
  }

  /** API 路径。 */
  protected getApiPath(): string {
    return this.aiConfig.baseUrlApiPath ?? '/chat/completions'
  }

  /** 完整端点。对齐原版 Ks()（entry.js:9927）：baseUrl（去尾斜杠）+ apiPath。
   * ⚠️ 原版不做「apiUrl 已含 apiPath」去重：apiUrl=/v1 + path=/v1/messages
   * ⇒ /v1/v1/messages 是原版行为（见 ai-translate.test.ts 的 claude 用例），
   * 用户配置时应填不含重复的 apiUrl。
   */
  getEndpoint(): string {
    return `${this.getBaseUrl()}${this.getApiPath()}`
  }

  /** 默认模型。 */
  protected getModel(): string {
    return String(this.aiConfig.model ?? 'gpt-4o-mini')
  }

  /** 构建请求体。 */
  protected buildBody(texts: string[], from: string, to: string): Record<string, unknown> {
    const isMultiple = texts.length > 1
    const systemPrompt = String(
      (isMultiple ? this.aiConfig.multipleSystemPrompt : this.aiConfig.systemPrompt) ??
        (isMultiple ? AI_MULTIPLE_SYSTEM_PROMPT : AI_SYSTEM_PROMPT),
    )
    const userPrompt = String(
      (isMultiple ? this.aiConfig.multiplePrompt : this.aiConfig.prompt) ??
        (isMultiple ? AI_MULTIPLE_PROMPT : AI_PROMPT),
    )

    // 多段用 %% 连接（SPEC §4.4：原版 AI 服务以 %% 分隔同一请求内的多个段落）
    const joined = texts.join(`\n\n${PARAGRAPH_SEPARATOR}\n\n`)

    const termsPrompt = String(this.aiConfig.termsPrompt ?? '')
    const body: Record<string, unknown> = {
      model: this.getModel(),
      messages: [
        {
          role: 'system',
          content: this.interpolate(systemPrompt, {
            to,
            from,
            target_language: to,
            terms_prompt: termsPrompt,
          }),
        },
        { role: 'user', content: this.interpolate(userPrompt, { to, from, text: joined }) },
      ],
      temperature: this.aiConfig.temperature ?? 0,
      stream: false,
    }
    const maxTokens = this.aiConfig.max_tokens
    if (typeof maxTokens === 'number') body.max_tokens = maxTokens

    // 合并 bodyConfigs（原版 `bodyConfigs`）
    for (const [key, value] of Object.entries(this.aiConfig.bodyConfigs ?? {})) {
      body[key] = value
    }
    return body
  }

  /** 提示词占位符插值（委托给纯函数 `interpolatePrompt`）。 */
  protected interpolate(template: string, vars: Record<string, string | undefined>): string {
    return interpolatePrompt(template, vars)
  }

  /** 请求头。 */
  protected buildHeaders(): Record<string, string> {
    const apiKey = this.aiConfig.apiKey
    return {
      'Content-Type': 'application/json',
      // OpenAI 兼容协议用 Bearer；密钥为空时不注入（免费网关场景）。
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      ...(this.aiConfig.headerConfigs ?? {}),
    }
  }

  async translateList(request: TranslateRequest): Promise<TranslateResult> {
    const { text, from, to, signal } = request
    if (text.length === 0) {
      return { text: [], from, to }
    }

    let response: Response
    // 请求超时（原版 `qn.js:91-93` 的 `requestTimeout`）
    const timeout = withRequestTimeout(signal, this.requestTimeout)
    try {
      response = await fetch(this.getEndpoint(), {
        method: 'POST',
        headers: this.buildHeaders(),
        body: JSON.stringify(this.buildBody(text, from, to)),
        signal: timeout.signal,
      })
    } catch (error) {
      if (signal?.aborted) {
        throw new TranslationError('aborted', '请求已取消')
      }
      throw new TranslationError('fetchError', `AI 服务 NETWORK_ERROR: ${String(error)}`, {
        retryable: true,
      })
    } finally {
      timeout.dispose()
    }

    if (!response.ok) {
      throw new TranslationError('httpError', `AI 服务 HTTP ${response.status}`, {
        retryable: response.status >= 500 || response.status === 429,
        status: response.status,
      })
    }

    const payload = await response.json()
    const content = parseOpenAiResponse(payload)
    if (content === null) {
      throw new TranslationError('parseResponseError', 'AI 服务响应解析失败')
    }

    const parts = splitTranslatedParts(content)
    return { text: parts.length > 0 ? parts : [content], from, to }
  }
}

/**
 * Anthropic Messages 协议。
 *
 * 证据：default_config.json → `translationServices.claude`
 * - `baseUrlApiPath: "/messages"`
 * - `headerConfigs`: anthropic-version + anthropic-dangerous-direct-browser-access
 */
export class ClaudeTranslationService extends AiTranslationService {
  protected override getApiPath(): string {
    return this.aiConfig.baseUrlApiPath ?? '/messages'
  }

  protected override buildHeaders(): Record<string, string> {
    const apiKey = this.aiConfig.apiKey
    return {
      'Content-Type': 'application/json',
      // 原版 claude.headerConfigs（DESIGN §4.5.1）
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
      // Anthropic Messages 协议用 x-api-key 而非 Authorization。
      ...(apiKey ? { 'x-api-key': apiKey } : {}),
      ...(this.aiConfig.headerConfigs ?? {}),
    }
  }

  protected override buildBody(texts: string[], from: string, to: string): Record<string, unknown> {
    const body = super.buildBody(texts, from, to)
    // Anthropic 用 max_tokens 而非 max_completion_tokens
    const messages = body.messages as { role: string; content: string }[]
    const system = messages.find((m) => m.role === 'system')?.content ?? ''
    const user = messages.find((m) => m.role === 'user')?.content ?? ''
    delete body.messages
    delete body.temperature
    return {
      ...body,
      system,
      messages: [{ role: 'user', content: user }],
      max_tokens: this.aiConfig.max_tokens ?? 4096,
    }
  }

  override async translateList(request: TranslateRequest): Promise<TranslateResult> {
    const { text, from, to, signal } = request
    if (text.length === 0) {
      return { text: [], from, to }
    }

    let response: Response
    // 请求超时（原版 `qn.js:91-93` 的 `requestTimeout`）
    const timeout = withRequestTimeout(signal, this.requestTimeout)
    try {
      response = await fetch(this.getEndpoint(), {
        method: 'POST',
        headers: this.buildHeaders(),
        body: JSON.stringify(this.buildBody(text, from, to)),
        signal: timeout.signal,
      })
    } catch (error) {
      if (signal?.aborted) {
        throw new TranslationError('aborted', '请求已取消')
      }
      throw new TranslationError('fetchError', `claude NETWORK_ERROR: ${String(error)}`, {
        retryable: true,
      })
    } finally {
      timeout.dispose()
    }

    if (!response.ok) {
      throw new TranslationError('httpError', `claude HTTP ${response.status}`, {
        retryable: response.status >= 500 || response.status === 429,
        status: response.status,
      })
    }

    const payload = await response.json()
    const content = parseAnthropicResponse(payload)
    if (content === null) {
      throw new TranslationError('parseResponseError', 'claude 响应解析失败')
    }

    const parts = splitTranslatedParts(content)
    return { text: parts.length > 0 ? parts : [content], from, to }
  }
}
