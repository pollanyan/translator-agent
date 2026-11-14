/**
 * Google Gemini 翻译服务。
 *
 * 证据：recovery-v1.34.4-unpack/original-default-config.json → `translationServices.gemini`
 * - `extends: "ai"`（继承 AI 基类的提示词与批次逻辑）
 * - `maxTextGroupLengthPerRequest: 4`、`maxTextLengthPerRequest: 3000`
 * - `limit: 0.2`、`interval: 1050`（小数限流）
 * 参见 docs/delivery/DESIGN.md §4.1、§4.5。
 */

import {
  AI_MULTIPLE_PROMPT,
  AI_MULTIPLE_SYSTEM_PROMPT,
  AI_PROMPT,
  AI_SYSTEM_PROMPT,
} from '../../shared/schema/ai-common-settings.ts'
import { PARAGRAPH_SEPARATOR } from '../../shared/constants.ts'
import {
  BaseTranslationService,
  TranslationError,
  withRequestTimeout,
  type ServiceConfig,
  type TranslateRequest,
  type TranslateResult,
} from './base.ts'

/** Gemini 端点。 */
export const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models'

export class GeminiTranslationService extends BaseTranslationService {
  override readonly isAI = true

  private readonly apiUrl: string

  constructor(serviceConfig: ServiceConfig) {
    super(serviceConfig)
    this.apiUrl = String(serviceConfig.apiUrl ?? GEMINI_API_URL).replace(/\/+$/, '')
  }

  private getModel(): string {
    return String(this.serviceConfig.model ?? 'gemini-2.5-flash')
  }

  /** 端点（含模型名与 :generateContent）。 */
  getEndpoint(): string {
    return `${this.apiUrl}/${this.getModel()}:generateContent`
  }

  /** 请求头（Gemini 用 x-goog-api-key 头，或 ?key= 查询参数；此处用头）。 */
  protected buildHeaders(): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      ...(this.serviceConfig.apiKey ? { 'x-goog-api-key': this.serviceConfig.apiKey } : {}),
      ...(this.serviceConfig.headerConfigs ?? {}),
    }
  }

  async translateList(request: TranslateRequest): Promise<TranslateResult> {
    const { text, from, to, signal } = request
    if (text.length === 0) {
      return { text: [], from, to }
    }

    const isMultiple = text.length > 1
    const systemPrompt = String(
      (isMultiple ? this.serviceConfig.multipleSystemPrompt : this.serviceConfig.systemPrompt) ??
        (isMultiple ? AI_MULTIPLE_SYSTEM_PROMPT : AI_SYSTEM_PROMPT),
    )
    const userPrompt = String(
      (isMultiple ? this.serviceConfig.multiplePrompt : this.serviceConfig.prompt) ??
        (isMultiple ? AI_MULTIPLE_PROMPT : AI_PROMPT),
    )

    const interpolate = (template: string): string =>
      template
        .replaceAll('{{to}}', to)
        .replaceAll('{{from}}', from)
        .replaceAll('{{text}}', text.join(`\n\n${PARAGRAPH_SEPARATOR}\n\n`))

    const body = {
      systemInstruction: { parts: [{ text: interpolate(systemPrompt) }] },
      contents: [{ role: 'user', parts: [{ text: interpolate(userPrompt) }] }],
      generationConfig: { temperature: 0 },
      ...(this.serviceConfig.bodyConfigs ?? {}),
    }

    let response: Response
    // 请求超时（原版 `qn.js:91-93` 的 `requestTimeout`）
    const timeout = withRequestTimeout(signal, this.requestTimeout)
    try {
      response = await fetch(this.getEndpoint(), {
        method: 'POST',
        headers: this.buildHeaders(),
        body: JSON.stringify(body),
        signal: timeout.signal,
      })
    } catch (error) {
      if (signal?.aborted) {
        throw new TranslationError('aborted', '请求已取消')
      }
      throw new TranslationError('fetchError', `gemini NETWORK_ERROR: ${String(error)}`, {
        retryable: true,
      })
    } finally {
      timeout.dispose()
    }

    if (!response.ok) {
      throw new TranslationError('httpError', `gemini HTTP ${response.status}`, {
        retryable: response.status >= 500 || response.status === 429,
        status: response.status,
      })
    }

    const payload = (await response.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[]
    }
    const content = payload.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? '')
      .join('')
      .trim()

    if (!content) {
      throw new TranslationError('parseResponseError', 'gemini 响应解析失败')
    }

    const parts = content
      .split(`\n\n${PARAGRAPH_SEPARATOR}\n\n`)
      .map((p) => p.trim())
      .filter((p) => p.length > 0)

    return { text: parts.length > 0 ? parts : [content], from, to }
  }
}
