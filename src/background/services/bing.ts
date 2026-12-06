/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * Bing（Edge）免费翻译引擎。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/I6.js:21,369
 * ```js
 * PBe = "https://edge.microsoft.com/translate/translatetext";
 * // URL 参数：?from=<lang>&to=<lang>&isEnterpriseClient=false
 * // 请求体：纯文本数组
 * // 响应：[{ translations: [{ text }] }]，条数必须与请求一致
 * ```
 * 参见 docs/delivery/DESIGN.md §4.3。
 */

import { parseBingResponse } from '../../shared/schema/translate-response.ts'
import { toBingLang, toBingSourceLang } from '../../shared/lang.ts'
import {
  BaseTranslationService,
  TranslationError,
  withRequestTimeout,
  type ServiceConfig,
  type TranslateRequest,
  type TranslateResult,
  parseJsonResponse,
} from './base.ts'

/** Bing（Edge）翻译端点。 */
export const BING_API_URL = 'https://edge.microsoft.com/translate/translatetext'

export class BingTranslationService extends BaseTranslationService {
  private readonly apiUrl: string

  constructor(serviceConfig: ServiceConfig) {
    super(serviceConfig)
    this.apiUrl = String(serviceConfig.apiUrl ?? BING_API_URL)
  }

  /**
   * 执行翻译。
   *
   * 证据：k6.js 的 `translateList`
   * ```js
   * let s = new URL(PBe);
   * if (o && o !== "auto") s.searchParams.set("from", o);
   * s.searchParams.set("to", a);
   * s.searchParams.set("isEnterpriseClient", "false");
   * let l = this.buildRequestBody(text, o, a);
   * let u = await this.request({ url: s.toString(), headers: this.buildRequestHeaders(),
   *                              body: JSON.stringify(l), method: "POST", timeout, retry,
   *                              credentials: "omit", signal });
   * if (!this.isValidResult(u, text.length)) throw new he("bingInvalidResponse", ...);
   * return { text: u.map((c) => c.translations[0].text), from, to };
   * ```
   */
  async translateList(request: TranslateRequest): Promise<TranslateResult> {
    const { text, from, to, signal } = request
    if (text.length === 0) {
      return { text: [], from, to }
    }

    const url = new URL(this.apiUrl)
    // 源语言走「未登记 ⇒ 空串」的口径（原版 `I6.js:396` `HP.get(from) ?? ""`），
    // 空串时原版不写 `from` 参数（= 自动检测）。
    const sourceLang = toBingSourceLang(from)
    if (sourceLang && sourceLang !== 'auto') {
      url.searchParams.set('from', sourceLang)
    }
    // 目标语言要走 Bing 的语言表（证据：I6.js:25-355 的 `UBe`）——
    // `zh-CN` → `zh-Hans`、`zh-TW` → `zh-Hant`。
    // 抓包实测：原版发往 edge.microsoft.com 的 `to` 参数是 `zh-Hans`。
    url.searchParams.set('to', toBingLang(to))
    url.searchParams.set('isEnterpriseClient', 'false')

    let response: Response
    // 请求超时（原版 `qn.js:91-93` 的 `requestTimeout`）——
    // 不设超时的话，引擎挂起会让 fetch 永不返回，整页翻译永久卡住。
    const timeout = withRequestTimeout(signal, this.requestTimeout)
    try {
      response = await fetch(url.toString(), {
        method: 'POST',
        headers: {
          accept: '*/*',
          'content-type': 'application/json',
          ...(this.serviceConfig.headerConfigs ?? {}),
        },
        body: JSON.stringify(text),
        credentials: 'omit',
        signal: timeout.signal,
      })
    } catch (error) {
      if (signal?.aborted) {
        throw new TranslationError('aborted', '请求已取消')
      }
      throw new TranslationError('fetchError', `bing translate NETWORK_ERROR: ${String(error)}`, {
        retryable: true,
      })
    } finally {
      timeout.dispose()
    }

    if (!response.ok) {
      throw new TranslationError('httpError', `bing translate HTTP ${response.status}`, {
        retryable: response.status >= 500 || response.status === 429,
        status: response.status,
      })
    }

    const payload = await parseJsonResponse(response)
    const translations = parseBingResponse(payload, text.length)
    if (!translations) {
      // 条数不匹配或解析失败 —— 原版抛 bingInvalidResponse（不可重试）
      throw new TranslationError(
        'bingInvalidResponse',
        `Microsoft translate returned ${Array.isArray(payload) ? payload.length : 0} results for ${text.length} texts`,
      )
    }

    return { text: translations, from, to }
  }
}
