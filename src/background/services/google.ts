/**
 * Google 免费翻译引擎。
 *
 * 证据：recovery/wakaru-unpack/content_main/EP.js:487
 * ```js
 * this.apiUrl = this.enableBrowserApi
 *   ? "https://translate-pa.googleapis.com/v1/translateHtml"
 *   : "https://translate.googleapis.com/translate_a/t";
 * this.publicKey = "AIzaSyATBXajvzQLTDHEQbcpq0Ihe0vWDHmO520";
 * ```
 * 响应解析见同文件 `translateList`。
 * 参见 docs/DESIGN.md §4.2。
 */

import { decodeGoogleEntities } from '../../shared/text.ts'
import { toGoogleLang } from '../../shared/lang.ts'
import { parseGoogleResponse } from '../../shared/schema/translate-response.ts'
import {
  BaseTranslationService,
  TranslationError,
  type ServiceConfig,
  type TranslateRequest,
  type TranslateResult,
} from './base.ts'

/** Google 纯文本端点。 */
export const GOOGLE_API_URL = 'https://translate.googleapis.com/translate_a/t'
/** Google 富文本（浏览器 API）端点。 */
export const GOOGLE_BROWSER_API_URL = 'https://translate-pa.googleapis.com/v1/translateHtml'
/** 原版内置的公开密钥。证据：EP.js:484。 */
export const GOOGLE_PUBLIC_KEY = 'AIzaSyATBXajvzQLTDHEQbcpq0Ihe0vWDHmO520'

export class GoogleTranslationService extends BaseTranslationService {
  private readonly apiUrl: string
  private readonly enableBrowserApi: boolean
  private readonly publicKey: string

  constructor(serviceConfig: ServiceConfig) {
    super(serviceConfig)
    this.enableBrowserApi = Boolean(serviceConfig.enableBrowserApi)
    this.publicKey = String(serviceConfig.publicKey ?? GOOGLE_PUBLIC_KEY)
    this.apiUrl = this.enableBrowserApi ? GOOGLE_BROWSER_API_URL : GOOGLE_API_URL
  }

  /**
   * 执行翻译。
   *
   * 请求体形态（证据：EP.js 的 `fetchWithoutToken`）：
   * ```js
   * [[...texts], from, to]   // 纯文本
   * ```
   */
  async translateList(request: TranslateRequest): Promise<TranslateResult> {
    const { text, from, to, signal } = request
    if (!text || text.length === 0) {
      return { text: [], from, to }
    }

    const sourceLang = toGoogleLang(from)
    const targetLang = toGoogleLang(to)

    const body = this.enableBrowserApi
      ? [[...text], sourceLang, targetLang]
      : [[...text], sourceLang, targetLang, 'te_lib']

    let response: Response
    try {
      response = await fetch(this.apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(this.enableBrowserApi ? { 'x-goog-api-key': this.publicKey } : {}),
        },
        body: JSON.stringify(body),
        signal,
      })
    } catch (error) {
      if (signal?.aborted) {
        throw new TranslationError('aborted', '请求已取消')
      }
      throw new TranslationError('fetchError', `google translate NETWORK_ERROR: ${String(error)}`, {
        retryable: true,
      })
    }

    if (!response.ok) {
      throw new TranslationError(
        'httpError',
        `google translate HTTP ${response.status}`,
        { retryable: response.status >= 500 || response.status === 429, status: response.status },
      )
    }

    const payload = await response.json()
    const translations = parseGoogleResponse(payload)
    if (!translations) {
      throw new TranslationError('apiServerError', 'google translate API_SERVER_ERROR')
    }

    return {
      // 实体反转义链逐字照搬原版（EP.js）
      text: translations.map((t) => decodeGoogleEntities(t)),
      from,
      to,
    }
  }
}
