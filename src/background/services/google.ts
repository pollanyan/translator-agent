/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * Google 免费翻译引擎。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/DP.js:487
 * ```js
 * this.apiUrl = this.enableBrowserApi
 *   ? "https://translate-pa.googleapis.com/v1/translateHtml"
 *   : "https://translate.googleapis.com/translate_a/t";
 * this.publicKey = "AIzaSyATBXajvzQLTDHEQbcpq0Ihe0vWDHmO520";
 * ```
 * 响应解析见同文件 `translateList`。
 * 参见 docs/delivery/DESIGN.md §4.2。
 */

import { decodeGoogleEntities } from '../../shared/text.ts'
import { toGoogleLang, toGoogleSourceLang } from '../../shared/lang.ts'
import { parseGoogleResponse } from '../../shared/schema/translate-response.ts'
import {
  BaseTranslationService,
  TranslationError,
  withRequestTimeout,
  type ServiceConfig,
  type TranslateRequest,
  type TranslateResult,
  parseJsonResponse,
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
  /** 富文本翻译（gtx 端点要加 `format=html`）。原版 `isRichTranslate`。 */
  private readonly enableRichTranslate: boolean

  constructor(serviceConfig: ServiceConfig) {
    super(serviceConfig)
    this.enableBrowserApi = Boolean(serviceConfig.enableBrowserApi)
    this.publicKey = String(serviceConfig.publicKey ?? GOOGLE_PUBLIC_KEY)
    this.enableRichTranslate = Boolean(serviceConfig.enableRichTranslate)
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

    // 源语言走「未登记 ⇒ auto」的口径（原版 `DP.js:505`
    // `e.langMap.get(from) || "auto"`）；目标语言走「未登记 ⇒ 原样透传」
    // （原版 `DP.js:506` `e.langMap.get(to) || to`）。
    const sourceLang = toGoogleSourceLang(from)
    const targetLang = toGoogleLang(to)

    // 请求形态逐条对齐原版 `EP.js` 的 `fetchWithoutToken`：
    //   浏览器 API → body = [[texts], sl, tl, "te_lib"]，content-type 为
    //                `application/json+protobuf`，带 `x-goog-api-key`
    //   gtx 端点 → 查询参数 client=gtx&dt=t&sl&tl（富文本再加 format=html），
    //                body 为 `q=文本` 的表单，`content-type` 为
    //                `application/x-www-form-urlencoded`
    let url: string
    let headers: Record<string, string>
    let body: string
    if (this.enableBrowserApi) {
      url = this.apiUrl
      headers = {
        'content-type': 'application/json+protobuf',
        'x-goog-api-key': this.publicKey,
      }
      // 原版 `EP.js`：`[[[...q], sl, tl], "te_lib"]`（**两层**）
      body = JSON.stringify([[[...text], sourceLang, targetLang], 'te_lib'])
    } else {
      const params = new URLSearchParams({
        client: 'gtx',
        dt: 't',
        sl: sourceLang,
        tl: targetLang,
      })
      if (this.enableRichTranslate) params.set('format', 'html')
      url = `${this.apiUrl}?${params.toString()}`
      headers = { 'content-type': 'application/x-www-form-urlencoded' }
      // 每段一个 q 参数（原版 body = { q }，URLSearchParams 序列化后即 q=a&q=b）
      const form = new URLSearchParams()
      for (const item of text) form.append('q', item)
      body = form.toString()
    }

    let response: Response
    // 请求超时（原版 `qn.js:91-93` 的 `requestTimeout`）——
    // 不设超时的话，引擎挂起会让 fetch 永不返回，整页翻译永久卡住。
    const timeout = withRequestTimeout(signal, this.requestTimeout)
    try {
      response = await fetch(url, {
        method: 'POST',
        headers,
        body,
        signal: timeout.signal,
      })
    } catch (error) {
      if (signal?.aborted) {
        throw new TranslationError('aborted', '请求已取消')
      }
      throw new TranslationError('fetchError', `google translate NETWORK_ERROR: ${String(error)}`, {
        retryable: true,
      })
    } finally {
      timeout.dispose()
    }

    if (!response.ok) {
      throw new TranslationError('httpError', `google translate HTTP ${response.status}`, {
        retryable: response.status >= 500 || response.status === 429,
        status: response.status,
      })
    }

    const payload = await parseJsonResponse(response)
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
