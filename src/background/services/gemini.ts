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
import { ensureProviderHeaderRule } from '../request-headers.ts'
import {
  AI_BATCH_TERMINOLOGY_PROMPT,
  buildMarkerBatchText,
  filterAiBatchTerms,
  hasMarkerCollision,
  parseMarkerBatchResponse,
  parseMarkerBatchTerms,
  type AiBatchItem,
} from './ai-batch-protocol.ts'
import {
  isSameTextFallbackActive,
  isSameTextResult,
  normalizeAiBatchPolicy,
} from '../../shared/ai-batch-policy.ts'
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

  private async requestContent(
    texts: string[],
    from: string,
    to: string,
    signal?: AbortSignal,
  ): Promise<string> {
    const isMultiple = texts.length > 1
    // ⚠️ **2026-11-21**：原版 `gemini` 服务 `extends: "ai"` ⇒ 走**同一套**
    // `[[pN]]` 标记协议（原版 `_translate()` / `Sh()` / `Uz()`），
    // 不是 `%%` 分隔符。详见 `ai-batch-protocol.ts`。
    const items: AiBatchItem[] = texts.map((value, index) => ({ id: `p${index}`, text: value }))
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
      : texts.join(`\n\n${PARAGRAPH_SEPARATOR}\n\n`)
    const policy = normalizeAiBatchPolicy(this.serviceConfig.aiBatchPolicy)
    const terminologyPrompt = policy.enableArticleTerminology ? AI_BATCH_TERMINOLOGY_PROMPT : ''

    const interpolate = (template: string): string =>
      template
        .replaceAll('{{to}}', to)
        .replaceAll('{{from}}', from)
        .replaceAll('{{text}}', userText)
        .replaceAll('{{ai_batch_terminology_prompt}}', terminologyPrompt)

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
      const endpoint = this.getEndpoint()
      await ensureProviderHeaderRule(endpoint)
      response = await fetch(endpoint, {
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
    return content
  }

  private mapContentToItems(content: string, count: number): string[] {
    const parsed = parseMarkerBatchResponse(content)
    if (parsed.length > 0) {
      const byId = new Map(parsed.map((item) => [item.id, item.text]))
      return Array.from({ length: count }, (_, index) => byId.get(`p${index}`) ?? '')
    }
    const parts = content
      .split(`\n\n${PARAGRAPH_SEPARATOR}\n\n`)
      .map((p) => p.trim())
      .filter((p) => p.length > 0)
    return parts.length > 0 ? parts : [content]
  }

  async translateList(request: TranslateRequest): Promise<TranslateResult> {
    const { text, from, to, signal } = request
    if (text.length === 0) {
      return { text: [], from, to }
    }

    const policy = normalizeAiBatchPolicy(this.serviceConfig.aiBatchPolicy)
    const sameTextMin = isSameTextFallbackActive(policy, from, to)
      ? policy.sameTextMinCharacters
      : undefined
    const collectTerms = policy.enableArticleTerminology
    const terms: Array<{ source: string; target: string }> = []

    const sanitize = (items: string[], sources: string[]): string[] =>
      items.map((value, index) =>
        value &&
        sameTextMin !== undefined &&
        isSameTextResult(sources[index] ?? '', value, sameTextMin)
          ? ''
          : value,
      )
    const collectAcceptedTerms = (
      content: string,
      sources: string[],
      translations: string[],
    ): void => {
      if (!collectTerms) return
      const parsedTerms = parseMarkerBatchTerms(content)
      if (parsedTerms.length === 0) return
      for (const term of filterAiBatchTerms(parsedTerms, sources, translations)) {
        if (!terms.some((item) => item.source === term.source && item.target === term.target)) {
          terms.push(term)
        }
      }
    }

    const content = await this.requestContent(text, from, to, signal)
    const translated = sanitize(this.mapContentToItems(content, text.length), text)
    collectAcceptedTerms(content, text, translated)

    // 仅在启用同文回退时做恢复重试（默认策略关闭 ⇒ 既有 Gemini 路径零变化）。
    const maxRecovery = Number(this.serviceConfig.aiBatch?.maxRecoveryNodeRequests ?? 0)
    if (
      sameTextMin !== undefined &&
      this.serviceConfig.aiBatch?.recoveryPolicy !== 'none' &&
      maxRecovery > 0
    ) {
      let missing = translated
        .map((value, index) => (value ? -1 : index))
        .filter((index) => index >= 0)
      for (let round = 0; round < maxRecovery && missing.length > 0; round++) {
        if (signal?.aborted) break
        try {
          const retrySources = missing.map((index) => text[index])
          const retryContent = await this.requestContent(retrySources, from, to, signal)
          const retryItems = sanitize(
            this.mapContentToItems(retryContent, missing.length),
            retrySources,
          )
          collectAcceptedTerms(retryContent, retrySources, retryItems)
          if (retryItems.every((value) => !value)) break
          retryItems.forEach((value, position) => {
            if (value) translated[missing[position]] = value
          })
        } catch {
          break
        }
        missing = translated
          .map((value, index) => (value ? -1 : index))
          .filter((index) => index >= 0)
      }
    }

    return { text: translated, from, to, ...(terms.length > 0 ? { terms } : {}) }
  }
}
