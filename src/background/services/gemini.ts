/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * Google Gemini 翻译服务。
 *
 * 证据：recovery-v1.34.4-unpack/original-default-config.json → `translationServices.gemini`
 * - `extends: "ai"`（继承 AI 基类的提示词与批次逻辑）
 * - `maxTextGroupLengthPerRequest: 4`、`maxTextLengthPerRequest: 3000`
 * - `limit: 0.2`、`interval: 1050`（小数限流）
 * 参见 docs/delivery/DESIGN.md §4.1、§4.5。
 */

import {
  AI_BATCH_PLAIN_TEXT_PROTOCOL_PROMPT,
  AI_BATCH_PROTOCOL_SYSTEM_PROMPT,
  AI_BATCH_TASK_SYSTEM_PROMPT,
  AI_BATCH_USER_PROMPT,
  AI_PROMPT,
} from '../../shared/schema/ai-common-settings.ts'
import { PARAGRAPH_SEPARATOR } from '../../shared/constants.ts'
import {
  buildMarkerBatchText,
  hasMarkerCollision,
  parseMarkerBatchResponse,
  type AiBatchItem,
} from './ai-batch-protocol.ts'
import {
  BaseTranslationService,
  TranslationError,
  withRequestTimeout,
  type ServiceConfig,
  type TranslateRequest,
  type TranslateResult,
  parseJsonResponse,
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
    // ⚠️ **2026-11-21**：原版 `gemini` 服务 `extends: "ai"` ⇒ 走**同一套**
    // `[[pN]]` 标记协议（原版 `_translate()` / `Sh()` / `Uz()`），
    // 不是 `%%` 分隔符。详见 `ai-batch-protocol.ts`。
    const items: AiBatchItem[] = text.map((value, index) => ({ id: `p${index}`, text: value }))
    const useMarkers = isMultiple && !items.some((item) => hasMarkerCollision(item.text))
    const taskSystemPrompt = String(
      this.serviceConfig.aiBatch?.taskSystemPrompt ??
        this.serviceConfig.systemPrompt ??
        AI_BATCH_TASK_SYSTEM_PROMPT,
    )
    const protocolSystemPrompt = String(
      this.serviceConfig.aiBatch?.protocolSystemPrompt ?? AI_BATCH_PROTOCOL_SYSTEM_PROMPT,
    )
    const batchUserPrompt = String(
      this.serviceConfig.aiBatch?.userPrompt ?? this.serviceConfig.prompt ?? AI_BATCH_USER_PROMPT,
    )
    const userPrompt = useMarkers ? batchUserPrompt : String(this.serviceConfig.prompt ?? AI_PROMPT)
    const systemPrompt = useMarkers
      ? `${taskSystemPrompt}\n${protocolSystemPrompt}`
      : `${taskSystemPrompt}${AI_BATCH_PLAIN_TEXT_PROTOCOL_PROMPT}`
    const userText = useMarkers
      ? buildMarkerBatchText(items)
      : text.join(`\n\n${PARAGRAPH_SEPARATOR}\n\n`)

    const interpolate = (template: string): string =>
      template
        .replaceAll('{{to}}', to)
        .replaceAll('{{from}}', from)
        .replaceAll('{{text}}', userText)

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

    const payload = (await parseJsonResponse(response)) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[]
    }
    const content = payload.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? '')
      .join('')
      .trim()

    if (!content) {
      throw new TranslationError('parseResponseError', 'gemini 响应解析失败')
    }

    const parsed = parseMarkerBatchResponse(content)
    if (parsed.length > 0) {
      const byId = new Map(parsed.map((item) => [item.id, item.text]))
      return {
        text: Array.from({ length: text.length }, (_, index) => byId.get(`p${index}`) ?? ''),
        from,
        to,
      }
    }
    const parts = content
      .split(`\n\n${PARAGRAPH_SEPARATOR}\n\n`)
      .map((p) => p.trim())
      .filter((p) => p.length > 0)

    return { text: parts.length > 0 ? parts : [content], from, to }
  }
}
