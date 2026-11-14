/**
 * DeepL 翻译服务。
 *
 * 证据：recovery-v1.34.4-unpack/original-default-config.json → `translationServices.deepl`
 * - `requestTimeout: 30000`、`limit: 10`
 * - `maxTextGroupLengthPerRequest: 50`、`maxTextLengthPerRequest: 1800`
 * - `placeholderDelimiters: ["{{","}}","b"]`
 * - `richIdName: "data-dl-uid"`（富文本 id 属性名）
 *
 * 端点：https://api-free.deepl.com/v2/translate（免费版）
 * 参见 docs/delivery/DESIGN.md §4.1。
 */

import {
  BaseTranslationService,
  TranslationError,
  withRequestTimeout,
  type ServiceConfig,
  type TranslateRequest,
  type TranslateResult,
} from './base.ts'

/** DeepL 免费版端点。 */
export const DEEPL_API_URL = 'https://api-free.deepl.com/v2/translate'

export class DeeplTranslationService extends BaseTranslationService {
  private readonly apiUrl: string

  constructor(serviceConfig: ServiceConfig) {
    super(serviceConfig)
    this.apiUrl = String(serviceConfig.apiUrl ?? DEEPL_API_URL)
  }

  async translateList(request: TranslateRequest): Promise<TranslateResult> {
    const { text, from, to, signal } = request
    if (text.length === 0) {
      return { text: [], from, to }
    }

    const body = {
      text,
      source_lang: from === 'auto' ? 'auto' : from.split('-')[0].toUpperCase(),
      target_lang: to.split('-')[0].toUpperCase(),
      ...(this.serviceConfig.bodyConfigs ?? {}),
    }

    let response: Response
    // 请求超时（原版 `qn.js:91-93` 的 `requestTimeout`）
    const timeout = withRequestTimeout(signal, this.requestTimeout)
    try {
      response = await fetch(this.apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(this.serviceConfig.headerConfigs ?? {}),
        },
        body: JSON.stringify(body),
        signal: timeout.signal,
      })
    } catch (error) {
      if (signal?.aborted) {
        throw new TranslationError('aborted', '请求已取消')
      }
      throw new TranslationError('fetchError', `deepl NETWORK_ERROR: ${String(error)}`, {
        retryable: true,
      })
    } finally {
      timeout.dispose()
    }

    if (!response.ok) {
      throw new TranslationError('httpError', `deepl HTTP ${response.status}`, {
        retryable: response.status >= 500 || response.status === 429,
        status: response.status,
      })
    }

    const payload = (await response.json()) as { translations?: { text: string }[] }
    const translations = payload.translations
    if (!Array.isArray(translations) || translations.length !== text.length) {
      throw new TranslationError(
        'parseResponseError',
        `deepl 返回 ${translations?.length ?? 0} 条，期望 ${text.length} 条`,
      )
    }

    return { text: translations.map((t) => t.text), from, to }
  }
}
