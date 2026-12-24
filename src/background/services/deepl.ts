/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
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
  parseJsonResponse,
} from './base.ts'
import { ensureProviderHeaderRule } from '../request-headers.ts'

/** DeepL 免费版端点。 */
export const DEEPL_API_URL = 'https://api-free.deepl.com/v2/translate'

export class DeeplTranslationService extends BaseTranslationService {
  private readonly apiUrl: string

  constructor(serviceConfig: ServiceConfig) {
    super(serviceConfig)
    this.apiUrl = String(serviceConfig.apiUrl ?? DEEPL_API_URL)
  }

  async translateList(request: TranslateRequest): Promise<TranslateResult> {
    const { text, from, to, signal, rich } = request
    if (text.length === 0) {
      return { text: [], from, to }
    }

    // 原版 `DeepL` 服务类的请求体（`background.js` @「tag_handling:"html",
    // model_type:"quality_optimized"」）逐字：
    // ```js
    // let c = { tag_handling: "html", model_type: "quality_optimized" }
    // // tag_handling 按服务配置：
    // //   "smart"  → this.isRichTranslate ? 保留 "html" : delete
    // //   "none"   → delete
    // //   其它值   → 直接用它
    // ```
    // ⇒ 默认（未配置 `tag_handling`）就是 **`"html"`**，让 DeepL 保留标签结构；
    //   `model_type: "quality_optimized"` 是 v1.35.4 新增的固定值。
    //
    // ⚠️ 这两项此前缺失 ⇒ 富文本段落发给 DeepL 时被当作纯文本处理，
    // 标签边界的中英空格与断句都与原版不一致（影响译文措辞）。
    const tagHandlingConfigured = this.serviceConfig.tag_handling as string | undefined
    const tagHandling: string | null =
      tagHandlingConfigured === undefined
        ? 'html'
        : tagHandlingConfigured === 'smart'
          ? rich
            ? 'html'
            : null
          : tagHandlingConfigured === 'none'
            ? null
            : tagHandlingConfigured

    const body = {
      text,
      source_lang: from === 'auto' ? 'auto' : from.split('-')[0].toUpperCase(),
      target_lang: to.split('-')[0].toUpperCase(),
      model_type: 'quality_optimized',
      ...(tagHandling ? { tag_handling: tagHandling } : {}),
      ...(this.serviceConfig.bodyConfigs ?? {}),
    }

    let response: Response
    // 请求超时（原版 `qn.js:91-93` 的 `requestTimeout`）
    const timeout = withRequestTimeout(signal, this.requestTimeout)
    try {
      await ensureProviderHeaderRule(this.apiUrl)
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

    const payload = await parseJsonResponse<{ translations?: { text: string }[] }>(response)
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
