/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * 翻译服务基类。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/qn.js（`Bt` 基类，64-250 行）
 *       recovery-v1.34.4-unpack/wakaru-unpack/content_main/mK_2.js（`iBe` 批处理调度器）
 * 参见 docs/delivery/DESIGN.md §2、§4。
 *
 * 关键参数与原版一致：
 *   maxTextLength = 1800 / maxTextGroupLength = 50 / requestTimeout = 30_000
 *   retry = 2 / minTextCount = 2
 *   默认限流 { limit: 7, interval: 1250 } / 默认并发 200
 */

import { splitByLimits } from '../../shared/batching.ts'
import { insertCjkSpacing } from '../../shared/spacing.ts'
import { safeTest } from '../../shared/safe-regex.ts'
import type { AiBatchPolicy } from '../../shared/ai-batch-policy.ts'

/** 服务配置（来自 `serviceDefinition` schema）。 */
export interface ServiceConfig {
  maxTextGroupLengthPerRequest?: number | null
  maxTextGroupLengthPerRequestForSubtitle?: number | null
  maxTextLengthPerRequest?: number | null
  requestTimeout?: number | null
  retry?: number | null
  limit?: number | null
  interval?: number | null
  concurrencyLimit?: number | null
  enableRichTranslate?: boolean | null
  placeholderDelimiters?: string[] | null
  /** 富文本还原用的标签前缀（原版 `richTag`，如 Bing 的 `c`）。 */
  richTag?: string | null
  /** 富文本还原用的 id 属性名（原版 `richIdName`，如 DeepL 的 `data-dl-uid`）。 */
  richIdName?: string | null
  /** 富文本还原用的 id 属性值的引号（原版 `richIdSymbol`，如 DeepL 的 `"`）。 */
  richIdSymbol?: string | null
  /** 双语模式下是否走富文本（原版 `dualEnableRichTranslate`）。 */
  dualEnableRichTranslate?: boolean | null
  /** 仅译文模式下是否走富文本（原版 `translationEnableRichTranslate`）。 */
  translationEnableRichTranslate?: boolean | null
  apiUrl?: string | null
  baseUrlApiPath?: string | null
  model?: string | null
  /**
   * 运行时注入的凭据（来自 credential store，**不落盘到服务定义**）。
   * 原版把密钥存在用户配置的 `translationServices.<id>.apiKey`；
   * 本项目密钥独立存 `immersiveTranslateCredentials`（SPEC §4.7），
   * 由 background 的服务解析器在构造 ServiceConfig 时注入。
   */
  apiKey?: string | null
  headerConfigs?: Record<string, string> | null
  bodyConfigs?: Record<string, unknown> | null
  /**
   * DeepL 的 `tag_handling`（原版 `serviceConfig.tag_handling`）。
   *
   * 取值语义（`background.js` 的 DeepL 服务类）：
   * `"smart"` ⇒ 按 `isRichTranslate` 决定是否带 `"html"`；
   * `"none"` ⇒ 不带；缺省 ⇒ 固定 `"html"`。
   */
  tag_handling?: string | null
  ignoreResRegexs?: string[] | null
  /** AI 批量配置（原版 `translationServices.ai.aiBatch`）。 */
  aiBatch?: {
    mode?: 'custom' | 'recommended' | null
    itemsPerRequest?: number | null
    itemsPerRequestForSubtitle?: number | null
    itemsPerRequestLimit?: number | null
    textLengthPerItem?: number | null
    /** 缺内容的恢复策略（原版 `budgeted_fallback`）。 */
    recoveryPolicy?: 'none' | 'budgeted_fallback' | null
    /** 恢复请求的最大次数（原版 2）。 */
    maxRecoveryNodeRequests?: number | null
    /**
     * 批量任务的系统提示词（原版 `aiBatch.taskSystemPrompt`）。
     * ⚠️ AI 批量请求**实际用的就是它**（原版 `_translate()`），不是
     * `systemPrompt` / `multipleSystemPrompt`。
     */
    taskSystemPrompt?: string | null
    /** 批量任务的用户提示词（原版 `aiBatch.userPrompt`）。 */
    userPrompt?: string | null
    /** 多项协议说明（原版 `aiBatch.protocolSystemPrompt`）。 */
    protocolSystemPrompt?: string | null
  } | null
  /**
   * AI 批量翻译策略（原版 `generalRule.aiBatchPolicy`，经站点规则合并后注入）。
   * 服务层用 `normalizeAiBatchPolicy()` 归一化（同文回退 + 批量术语协议）。
   */
  aiBatchPolicy?: Partial<AiBatchPolicy> | null
  [key: string]: unknown
}

/** 限流参数。 */
export interface RateLimit {
  limit: number
  interval: number
}

/** 单次翻译请求的输入。 */
export interface TranslateRequest {
  /** 待翻译文本数组（一个请求可含多段）。 */
  text: string[]
  /** 源语言。 */
  from: string
  /** 目标语言。 */
  to: string
  /**
   * 本次请求是否走 **HTML 形态**（原版 `translationInstance.isRichTranslate`，
   * 由 `wc()` 按「服务配置 + 站点规则 + 翻译模式」算出）。
   * 服务层的中英空格后处理 `Mb()` 用它选分支；缺省时回退裸服务配置。
   */
  rich?: boolean
  /**
   * **本次请求的自定义提示词**（划词翻译的「词典式」提示词）。
   *
   * 原版证据：划词翻译走**独立**的提示词
   * （`generalRule.selectionTranslation.prompts.selectionSystemPrompt` /
   * `selectionPrompt`，见 `recovery-v1.36.5-unpack/original-1365/default_config.json`），
   * 且请求体是 `messages: [system, user]` 形状、**不带**批量标记协议
   * （原版 `content_main/rc.js:1376-1436` 的 `handleAiOptions`）。
   *
   * 提供这个字段时，服务层**原样使用**它构造请求体，不再套用
   * `aiBatch.taskSystemPrompt` / `[[pN]]` 标记协议 / 纯文本协议。
   */
  promptOverride?: {
    systemPrompt: string
    userPrompt: string
  }
  /** 取消信号。 */
  signal?: AbortSignal
}

/** 单次翻译请求的结果。 */
export interface TranslateResult {
  /** 译文数组（与输入等长）。 */
  text: string[]
  from: string
  to: string
  /**
   * AI 批量协议中提取的新术语（原版 `newTerms`；仅
   * `aiBatchPolicy.enableArticleTerminology === true` 时返回）。
   */
  terms?: Array<{ source: string; target: string }>
}

/** 翻译失败错误。 */
export class TranslationError extends Error {
  readonly code: string
  readonly retryable: boolean
  readonly status?: number

  constructor(
    code: string,
    message: string,
    options: { retryable?: boolean; status?: number } = {},
  ) {
    super(message)
    this.name = 'TranslationError'
    this.code = code
    this.retryable = options.retryable ?? false
    this.status = options.status
  }
}

/**
 * 把**请求超时**与外部取消信号合成一个 signal。
 *
 * 证据：原版 `qn.js:91-93` —— 每个服务都有 `requestTimeout`
 * （`BaseTranslationService.requestTimeout`，缺省 30 s），
 * 原版用它给翻译请求设超时。
 *
 * ⚠️ **我们此前只读不用**：`requestTimeout` 的 getter 存在，但没接到 `fetch`
 * → 引擎挂起（连接被中间层吃掉）时 `fetch` **永不返回**
 * → 整页翻译**永久卡住**。
 * 2026-11-01 实测：Chrome P4（en.wikipedia，仅译文×Bing）我们侧采集
 * **卡住 > 30 分钟**，页面无任何译文、Chrome 空闲（0% CPU）——
 * 典型症状：某个批次里的请求既不 resolve 也不 reject。
 *
 * 超时后 fetch 抛 `AbortError` → 上层按**可重试**处理（与网络错误同路径）。
 */
export function withRequestTimeout(
  signal: AbortSignal | undefined,
  timeoutMs: number,
): { signal: AbortSignal; dispose: () => void } {
  const controller = new AbortController()
  const timer = setTimeout(() => {
    controller.abort(
      new TranslationError('timeout', `请求超时（${timeoutMs} ms）`, { retryable: true }),
    )
  }, timeoutMs)
  const onAbort = (): void => {
    controller.abort(signal?.reason)
  }
  if (signal) {
    if (signal.aborted) onAbort()
    else signal.addEventListener('abort', onAbort, { once: true })
  }
  return {
    signal: controller.signal,
    dispose: () => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', onAbort)
    },
  }
}

/** 服务基类。 */
export abstract class BaseTranslationService {
  readonly serviceConfig: ServiceConfig

  /**
   * 默认单请求文本上限。证据：qn.js:69（原版基类 `De`：`maxTextLength=1800`）。
   *
   * ⚠️ **AI 服务基类是 1200，不是 1800**（原版 `cd` 类：`maxTextLength=1200;
   * maxTextGroupLength=1`）⇒ AI 子类覆写本字段（见 `ai.ts`）。
   */
  readonly maxTextLength: number = 1800
  /**
   * 默认每批段数上限。证据：qn.js:70（原版基类 `De`：`maxTextGroupLength=50`）。
   *
   * ⚠️ 同上：原版 **AI 基类是 1** ⇒ AI 子类覆写。
   */
  readonly maxTextGroupLength: number = 50
  /** 默认请求超时（ms）。证据：qn.js:71。 */
  readonly defaultRequestTimeout = 30_000
  /** 默认重试次数。证据：qn.js:72。 */
  readonly defaultRetry = 2
  /** 最小可译文本长度。证据：qn.js:73。 */
  readonly minTextCount = 2

  /** 是否支持数组批量。证据：qn.js:74。 */
  readonly isSupportList = true
  /** 是否是 AI 服务（影响批次计算逻辑，见 DESIGN §4.5.3）。子类可覆盖。 */
  readonly isAI: boolean = false

  constructor(serviceConfig: ServiceConfig) {
    this.serviceConfig = serviceConfig
  }

  /** 请求超时（ms）。证据：qn.js:91-93。 */
  get requestTimeout(): number {
    const configured = this.serviceConfig.requestTimeout
    if (configured) return Number(configured)
    return this.defaultRequestTimeout
  }

  /** 重试次数。证据：qn.js:88-90。 */
  get retry(): number {
    const configured = this.serviceConfig.retry
    if (configured !== null && configured !== undefined) return Number(configured)
    return this.defaultRetry
  }

  /**
   * 限流参数。
   *
   * 证据：qn.js:205-225
   * ```js
   * getRateLimiter() {
   *   let t = this.getDefaultRateLimit() || { limit: 7, interval: 1250 };
   *   if (serviceConfig?.limit) t.limit = Number(serviceConfig.limit);
   *   if (serviceConfig?.interval) t.interval = Number(serviceConfig.interval);
   *   return t;
   * }
   * formatRateLimit(t) {
   *   if (t.limit < 1) { t.interval = Math.round(1000 / t.limit); t.limit = 1; }
   *   return t;
   * }
   * ```
   *
   * 注意 `limit < 1` 的换算支持**小数限流**（如 claude 的 `limit: 0.3`）。
   */
  getRateLimit(): RateLimit {
    const rateLimit: RateLimit = this.getDefaultRateLimit()
    const configuredLimit = this.serviceConfig.limit
    if (configuredLimit) rateLimit.limit = Number(configuredLimit)
    const configuredInterval = this.serviceConfig.interval
    if (configuredInterval) rateLimit.interval = Number(configuredInterval)

    if (rateLimit.limit < 1) {
      rateLimit.interval = Math.round(1000 / rateLimit.limit)
      rateLimit.limit = 1
    }
    return rateLimit
  }

  /** 默认限流。证据：qn.js:226-231。 */
  protected getDefaultRateLimit(): RateLimit {
    return { limit: 7, interval: 1250 }
  }

  /**
   * 默认并发上限。
   *
   * 证据：`background/entry.js:18239`（基类 `Re`）⇒ 200。
   * AI 基类 `Dg` 覆盖为 4（`background/entry.js:21237` /
   * `content_main/Vde.js:92`）—— 见 `AiTranslationService`。
   */
  protected getDefaultConcurrencyLimit(): number {
    return 200
  }

  /**
   * 并发上限。
   *
   * 证据：qn.js:232-245 —— 默认取 `getDefaultConcurrencyLimit()`，
   * 服务配置可覆盖（需 > 0 且有限）。
   */
  getConcurrencyLimit(): number {
    const defaultLimit = this.getDefaultConcurrencyLimit()
    const configured = this.serviceConfig.concurrencyLimit
    if (configured) {
      const n = Number(configured)
      if (Number.isFinite(n) && n > 0) return n
    }
    return defaultLimit
  }

  /**
   * 批次限制。
   *
   * 证据：qn.js:156-191（`getTextLengthLimits`）。
   * AI 服务走 `aiBatch` 分支（DESIGN §4.5.3）。
   */
  getTextLengthLimits(): {
    maxTextLength: number
    maxTextGroupLength: number
    maxGroupTextLength: number
  } {
    let maxTextLength = this.maxTextLength
    if (this.serviceConfig.maxTextLengthPerRequest) {
      maxTextLength = Number(this.serviceConfig.maxTextLengthPerRequest)
    }
    let maxTextGroupLength: number
    let maxGroupTextLength = maxTextLength

    if (this.isAI) {
      maxTextGroupLength = this.getAiBatchGroupLength()
      if (this.getAiBatchMode() === 'recommended') {
        // 原版 entry.js:787110（AI recommended 分支）：
        //   let u = li(s?.textLengthPerItem) ?? 200;
        //   maxTextLength = maxTextGroupLength * u;
        //   maxGroupTextLength = maxTextLength;
        // 原版出厂 8 段 × 200 ⇒ 单请求上限 1600 字符（v0.0.40 定稿）。
        const perItem = Number(this.serviceConfig.aiBatch?.textLengthPerItem ?? 200)
        maxTextLength = maxTextGroupLength * perItem
        maxGroupTextLength = maxTextLength
      }
    } else {
      maxTextGroupLength = Number(
        this.serviceConfig.maxTextGroupLengthPerRequest ?? this.maxTextGroupLength,
      )
    }
    return { maxTextLength, maxTextGroupLength, maxGroupTextLength }
  }

  /**
   * AI 服务的每批段数。
   *
   * 证据：gK_2.js 的 `eBe()`：
   * ```js
   * if (mode === "recommended") {
   *   const limit = aiBatch.itemsPerRequestLimit ?? 32;
   *   const n = aiBatch.itemsPerRequest ?? 16;
   *   return Math.min(n, limit);
   * }
   * return config.maxTextGroupLengthPerRequest ?? 4;   // custom
   * ```
   */
  protected getAiBatchGroupLength(): number {
    const mode = this.getAiBatchMode()
    if (mode === 'recommended') {
      const limit = Number(this.serviceConfig.aiBatch?.itemsPerRequestLimit ?? 32)
      const n = Number(this.serviceConfig.aiBatch?.itemsPerRequest ?? 16)
      return Math.min(n, limit)
    }
    return Number(this.serviceConfig.maxTextGroupLengthPerRequest ?? 4)
  }

  /** AI 批量模式。 */
  getAiBatchMode(): 'custom' | 'recommended' {
    const mode = this.serviceConfig.aiBatch?.mode
    // 对齐原版 SDK Ic()=pn??recommended：未设/无效值默认 recommended（entry.js:10954）。
    return mode === 'custom' ? 'custom' : 'recommended'
  }

  /**
   * 把文本切成批次。
   *
   * 先按 `maxTextLength` 切（单请求字符上限），
   * 再按 `maxTextGroupLength` 分组（每批段数）。
   *
   * 证据：`Y$`（mK_2.js:9660）；实现见 `src/shared/batching.ts`。
   */
  splitIntoBatches(texts: string[]): string[][] {
    const { maxTextLength, maxTextGroupLength } = this.getTextLengthLimits()
    return splitByLimits(texts, { maxTextLength, maxTextGroupLength })
  }

  /** 抽象：执行一次翻译。 */
  abstract translateList(request: TranslateRequest): Promise<TranslateResult>

  /**
   * 带重试的翻译。
   *
   * 证据：DESIGN §2.6 —— 原版**未实现指数退避**，直接重试。
   */
  async translateWithRetry(request: TranslateRequest): Promise<TranslateResult> {
    let lastError: unknown
    for (let attempt = 0; attempt <= this.retry; attempt++) {
      if (request.signal?.aborted) {
        throw new TranslationError('aborted', '请求已取消')
      }
      try {
        const result = await this.translateList(request)
        // **译文里的中英空格**（原版 `Mb`，mK_2.js:10204）：
        // 引擎返回「Claude开发者平台」，原版渲染成「Claude 开发者平台」。
        // 原版在服务层对每句译文做这一步（mK_2.js:17591），传的是
        // `translationInstance.isRichTranslate`（`wc()` 的结果），**不是**
        // 裸的 `serviceConfig.enableRichTranslate`：站点规则把
        // `enableRichTranslate` 设成 false 时两者不同，用裸值会选错分支
        // ⇒ 标签边界的中英空格位置与原版不一致（措辞差异）。
        const rich = request.rich ?? this.serviceConfig.enableRichTranslate === true
        return {
          ...result,
          text: result.text.map((text) => insertCjkSpacing(text, request.to, rich)),
        }
      } catch (error) {
        lastError = error
        const retryable =
          error instanceof TranslationError ? error.retryable : isRetryableError(error)
        if (!retryable || attempt === this.retry) break
      }
    }
    throw lastError instanceof Error
      ? lastError
      : new TranslationError('unknown', String(lastError))
  }
}

/** 判断错误是否可重试（网络错误 / 5xx / 429）。 */
/**
 * 安全解析响应 JSON（F-274）。
 *
 * ⚠️ 裸 `await response.json()` 在服务端返回畸形 JSON / 半截响应时抛
 * **`SyntaxError`**，而 `isRetryableError()` 只认 `TypeError`（fetch 网络错误）
 * ⇒ 该段落被归为 `unknown` 错误、**不重试**。
 * 但「服务端返回了坏 JSON」正是**最该重试**的瞬时故障（CDN 截断、网关错误页）。
 *
 * ⇒ 统一包成 `TranslationError('apiServerError', …, { retryable: true })`。
 *
 * @throws TranslationError（retryable）
 */
export async function parseJsonResponse<T>(response: {
  json(): Promise<unknown>
  status?: number
}): Promise<T> {
  try {
    return (await response.json()) as T
  } catch (error) {
    throw new TranslationError('apiServerError', `响应不是合法 JSON：${String(error)}`, {
      // 与原版 `Lr()` 同口径：解析失败按服务端错误处理，可重试
      retryable: true,
      status: response.status,
    })
  }
}

export function isRetryableError(error: unknown): boolean {
  if (error instanceof TranslationError) return error.retryable
  if (error instanceof TypeError) return true // fetch 网络错误
  return false
}

/**
 * 限流器：控制请求发起速率。
 *
 * 证据：DESIGN §2.2 —— 限流等待发生在每批任务发起前（gK_2.js 的 `iBe`）。
 */
export class RateLimiter {
  private readonly limit: number
  private readonly interval: number
  private nextSlot = 0

  constructor(rateLimit: RateLimit) {
    this.limit = rateLimit.limit
    this.interval = rateLimit.interval
  }

  /** 等待到可以发起下一个请求。 */
  async wait(): Promise<void> {
    const now = Date.now()
    const earliest = Math.max(now, this.nextSlot)
    this.nextSlot = earliest + this.interval
    const wait = earliest - now
    if (wait > 0) {
      await new Promise((resolve) => setTimeout(resolve, wait))
    }
  }
}

/**
 * 判断响应是否命中拒答过滤正则。
 *
 * 证据：DESIGN §4.5.4 —— 原版 `ignoreResRegexs` 命中即判定引擎失败。
 *
 * 用 `safeTest` 而非 `new RegExp`：模式来自配置，需防 ReDoS
 * （semgrep: detect-non-literal-regexp）。
 *
 * ⚠️ 放在 `base.ts` 而不是 `registry.ts`：AI 服务（`ai.ts`）要在
 * **解析响应后**过滤拒答，而 `registry.ts` 反过来 import `ai.ts`
 * ⇒ 放 registry 会形成循环依赖。
 */
export function isRefusalResponse(text: string, regexps: readonly string[]): boolean {
  return regexps.some((pattern) => safeTest(pattern, text))
}
