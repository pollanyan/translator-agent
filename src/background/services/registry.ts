/**
 * 服务工厂 + 降级链。
 *
 * 证据：DESIGN §4.6 —— 降级顺序取 `generalRule.detectionServiceOrder` 的同构；
 *       原版 `lse.js` 的 `sendMessageStreamByFallback`（切换备用引擎时中止原请求）。
 */

import { AiTranslationService, ClaudeTranslationService } from './ai.ts'
import { BingTranslationService } from './bing.ts'
import { DeeplTranslationService } from './deepl.ts'
import { GeminiTranslationService } from './gemini.ts'
import { GoogleTranslationService } from './google.ts'
import { safeTest } from '../../shared/safe-regex.ts'
import { DEFAULT_BATCH_LIMITS, type BatchLimits } from '../../shared/batching.ts'
import {
  BaseTranslationService,
  TranslationError,
  type ServiceConfig,
  type TranslateRequest,
  type TranslateResult,
} from './base.ts'

/** 服务 id → 构造器。DESIGN §4.1：本项目实现 6 类，其余跳过。 */
const SERVICE_FACTORIES: Record<string, (config: ServiceConfig) => BaseTranslationService> = {
  google: (config) => new GoogleTranslationService(config),
  bing: (config) => new BingTranslationService(config),
  deepl: (config) => new DeeplTranslationService(config),
  openai: (config) => new AiTranslationService(config),
  claude: (config) => new ClaudeTranslationService(config),
  gemini: (config) => new GeminiTranslationService(config),
}

/** 是否是本项目支持的服务 id。 */
export function isSupportedService(serviceId: string): boolean {
  return serviceId in SERVICE_FACTORIES
}

/**
 * 取服务的富文本占位符配置（供内容脚本使用）。
 *
 * 证据：recovery/original-default-config.json → `translationServices.*`
 *   `placeholderDelimiters` / `richTag` / `richIdName` / `enableRichTranslate`
 * 参见 docs/DESIGN.md §4.4。
 *
 * **是否走 HTML 形态**由原版 `wc()`（mK_2.js:18904）决定：
 * ```js
 * export function wc(e, t, n, r) {
 *     let e_rule = e.rule;
 *     let o = n?.[t];
 *     if (!o) return false;
 *     let a = e_rule.enableRichTranslate ?? true;
 *     if (e.state.translationMode == "dual" && !o.dualEnableRichTranslate) {
 *         if (o.dualEnableRichTranslate == null) return o.enableRichTranslate && a;
 *         return false;
 *     }
 *     if (e.state.translationMode == "translation" && !o.translationEnableRichTranslate) {
 *         if (o.translationEnableRichTranslate == null) return o.enableRichTranslate && a;
 *         return false;
 *     }
 *     if (r) return !!r.enableRichTranslate && a;
 *     return a;
 * }
 * ```
 *
 * ⚠️ `a` 来自**站点规则**（`generalRule.enableRichTranslate`）——
 * 站点规则可以改它；`.add_v.[版本]` 合并后是**数组**
 * （例：github 的 `enableRichTranslate: false` +
 * `enableRichTranslate.add_v.[1.12.1]: true` → `[true]`，**真值**），
 * 所以判定用**真值**而不是 `=== true`。
 *
 * @param serviceId 服务 id
 * @param mode 翻译模式（双语 / 仅译文）
 * @param ruleEnableRichTranslate 站点规则里的 `generalRule.enableRichTranslate`
 */
export function getServiceRichConfig(
  serviceId: string,
  mode: 'dual' | 'translation' = 'dual',
  ruleEnableRichTranslate?: unknown,
): {
  enableRichTranslate: boolean
  placeholderDelimiters: string[]
  richTag?: string
  richIdName?: string
  richIdSymbol?: string
  /** 该服务是否走 **HTML 形态**（把段落 HTML 发给引擎）。 */
  htmlForm: boolean
} | null {
  const config = getServiceConfig(serviceId)
  if (!config) return null
  // 原版 `wc()` 的 `a`：站点规则的值，缺省为 true
  const a = ruleEnableRichTranslate ?? true
  // 原版 `wc()` 的 `o`：服务配置
  const o = config.enableRichTranslate
  const dual = config.dualEnableRichTranslate
  const translation = config.translationEnableRichTranslate

  let htmlForm: boolean
  if (mode === 'dual') {
    if (!dual) {
      htmlForm = dual == null ? Boolean(o && a) : false
    } else {
      htmlForm = Boolean(a)
    }
  } else if (!translation) {
    htmlForm = translation == null ? Boolean(o && a) : false
  } else {
    htmlForm = Boolean(a)
  }

  return {
    enableRichTranslate: Boolean(o),
    placeholderDelimiters: config.placeholderDelimiters ?? [],
    richTag: config.richTag ?? undefined,
    richIdName: config.richIdName ?? undefined,
    richIdSymbol: config.richIdSymbol ?? undefined,
    htmlForm,
  }
}

/**
 * **运行时**服务配置与内置配置的差异。
 *
 * 原版的「内置配置」（`default_config.json`）与服务端**运行时下发**的配置
 * 并不一致（ALIGNMENT E-002）。我们只能照抄内置配置（配置保真度校验要求），
 * 但**运行时行为**要跟原版实测的一致 —— 差异记在这里。
 *
 * **Bing**（证据：2026-10-31 真浏览器抓包，python 文档站）：
 * - 原版**双语**模式发给 Bing 的请求没有 html 标签，只有 `@N#` 占位符
 *   （`the operators @0# , @1# , @2# and @3# can be used …`）；
 * - 原版**仅译文**模式仍走 HTML 形态（原版 `wc()` 的两个分支，
 *   `mK_2.js:18904`：`dualEnableRichTranslate` 为 false → 双语走文本，
 *   仅译文分支回落到 `enableRichTranslate` → 走 HTML）；
 * - 占位符分隔符：运行时 Bing 的服务配置**没有**这个字段
 *   → 落到默认值 `["@", "#"]`（原版 `Se.js` 的 `om`、`mK_2.js` 的 `_o()`）。
 *
 * 登记见 ALIGNMENT-ORIGINAL D-020。
 */
export const RUNTIME_SERVICE_OVERRIDES: Record<string, Partial<ServiceConfig>> = {
  bing: {
    placeholderDelimiters: ['@', '#'],
    dualEnableRichTranslate: false,
  },
}

/** 取服务配置（内置配置 + 运行时覆盖）。 */
export function getServiceConfig(serviceId: string): ServiceConfig | undefined {
  const base = FREE_SERVICE_CONFIGS[serviceId] ?? OTHER_SERVICE_CONFIGS[serviceId]
  if (!base) return undefined
  const override = RUNTIME_SERVICE_OVERRIDES[serviceId]
  return override ? { ...base, ...override } : base
}

/** 构造服务实例；不支持的服务返回 null。 */
export function createService(
  serviceId: string,
  config: ServiceConfig,
): BaseTranslationService | null {
  const factory = SERVICE_FACTORIES[serviceId]
  if (!factory) return null
  return factory(config)
}

/**
 * 免费引擎的服务配置。
 *
 * 证据：recovery/original-default-config.json → `translationServices.google` / `.bing`
 * 参见 docs/DESIGN.md §4.2、§4.3。
 */
export const FREE_SERVICE_CONFIGS: Record<string, ServiceConfig> = {
  google: {
    requestTimeout: 15_000,
    retry: 1,
    limit: 20,
    concurrencyLimit: 50,
    maxTextGroupLengthPerRequest: 50,
    enableRichTranslate: true,
    // 原版 `translationServices.google.enableBrowserApi = true`
    // （recovery/original-default-config.json）
    enableBrowserApi: true,
    placeholderDelimiters: ['{', '}'],
  },
  bing: {
    requestTimeout: 10_000,
    retry: 2,
    limit: 20,
    concurrencyLimit: 50,
    maxTextLengthPerRequest: 1800,
    enableRichTranslate: true,
    placeholderDelimiters: ['<code>', '</code>', 'b'],
    richTag: 'c',
  },
}

/**
 * 其它已支持服务的配置。
 *
 * 证据：recovery/original-default-config.json → `translationServices.<id>`
 * 参见 docs/DESIGN.md §4.1、§4.5。
 */
export const OTHER_SERVICE_CONFIGS: Record<string, ServiceConfig> = {
  deepl: {
    requestTimeout: 30_000,
    limit: 10,
    maxTextGroupLengthPerRequest: 50,
    maxTextLengthPerRequest: 1800,
    enableRichTranslate: false,
    dualEnableRichTranslate: false,
    translationEnableRichTranslate: true,
    placeholderDelimiters: ['{{', '}}', 'b'],
    richIdName: 'data-dl-uid',
    richIdSymbol: '"',
  },
  openai: {
    extends: 'ai',
    requestTimeout: 101_000,
    interval: 1350,
    maxTextGroupLengthPerRequest: 4,
    enableRichTranslate: true,
    dualEnableRichTranslate: false,
    translationEnableRichTranslate: true,
    placeholderDelimiters: ['{', '}'],
    model: 'gpt-6-luna',
    apiUrl: 'https://api.openai.com/v1/chat/completions',
    baseUrlApiPath: '/chat/completions',
  },
  claude: {
    extends: 'ai',
    requestTimeout: 101_000,
    limit: 0.3,
    interval: 1050,
    maxTextGroupLengthPerRequest: 4,
    maxTextLengthPerRequest: 2000,
    enableRichTranslate: true,
    dualEnableRichTranslate: false,
    translationEnableRichTranslate: true,
    placeholderDelimiters: ['{{', '}}', 'code'],
    model: 'claude-haiku-4-5',
    baseUrlApiPath: '/messages',
    headerConfigs: {
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    bodyConfigs: { max_tokens: 4096 },
  },
  gemini: {
    extends: 'ai',
    requestTimeout: 101_000,
    retry: 1,
    limit: 0.2,
    interval: 1050,
    maxTextGroupLengthPerRequest: 4,
    maxTextLengthPerRequest: 3000,
    enableRichTranslate: false,
    dualEnableRichTranslate: false,
    translationEnableRichTranslate: true,
    placeholderDelimiters: ['{', '}'],
    model: 'gemini-2.5-flash',
    apiUrl: 'https://generativelanguage.googleapis.com/v1beta/models',
  },
}

/**
 * 免费引擎降级链。
 *
 * 证据：DESIGN §4.6.1 —— 原版 `generalRule.detectionServiceOrder`：
 * `["free-model","google","bing","babel-lite-free","siliconcloud","zhipu"]`。
 * 本项目只实现 Google / Bing 两个免费引擎，故降级链为 `google → bing`。
 */
export const FREE_ENGINE_FALLBACK_CHAIN: readonly string[] = ['google', 'bing']

/**
 * 取服务的批次限额（单请求字符上限 / 段数上限）。
 *
 * 内容脚本按它把整页段落切成与原版一致的请求批次
 * （证据：`Y$` mK_2.js:9660；抓包 `tests/comparison/results/network/`）。
 * background 侧再切一次（幂等）作为兜底。
 */
export function getServiceBatchLimits(serviceId: string): BatchLimits {
  const config = getServiceConfig(serviceId)
  if (!config) return DEFAULT_BATCH_LIMITS
  const service = createService(serviceId, config)
  if (!service) return DEFAULT_BATCH_LIMITS
  const limits = service.getTextLengthLimits()
  return {
    maxTextLength: limits.maxTextLength,
    maxTextGroupLength: limits.maxTextGroupLength,
  }
}

/** 降级结果。 */
export interface FallbackResult {
  /** 成功产出译文的引擎 id。 */
  serviceId: string
  /** 译文。 */
  result: TranslateResult
  /** 尝试过的引擎 id（按顺序）。 */
  attempted: string[]
  /** 各引擎的失败原因。 */
  errors: { serviceId: string; code: string; message: string }[]
}

/**
 * 按降级链依次尝试，直到某个引擎成功。
 *
 * 证据：DESIGN §4.6.1 —— 切换备用引擎时**中止原请求**。
 *
 * @param chain 降级链（引擎 id 列表）
 * @param configs 各引擎的服务配置
 * @param request 翻译请求
 * @param signal 取消信号
 */
export async function translateWithFallback(
  chain: readonly string[],
  configs: Record<string, ServiceConfig>,
  request: TranslateRequest,
  signal?: AbortSignal,
): Promise<FallbackResult> {
  const attempted: string[] = []
  const errors: { serviceId: string; code: string; message: string }[] = []

  for (const serviceId of chain) {
    if (signal?.aborted) {
      throw new TranslationError('aborted', '请求已取消')
    }
    const config = configs[serviceId]
    if (!config) continue
    const service = createService(serviceId, config)
    if (!service) continue

    attempted.push(serviceId)
    try {
      const result = await service.translateWithRetry({ ...request, signal })
      return { serviceId, result, attempted, errors }
    } catch (error) {
      errors.push({
        serviceId,
        code: error instanceof TranslationError ? error.code : 'unknown',
        message: error instanceof Error ? error.message : String(error),
      })
      // 继续降级
    }
  }

  throw new FallbackExhaustedError(attempted, errors)
}

/** 全部引擎都失败。 */
export class FallbackExhaustedError extends Error {
  readonly attempted: string[]
  readonly errors: { serviceId: string; code: string; message: string }[]

  constructor(
    attempted: string[],
    errors: { serviceId: string; code: string; message: string }[],
  ) {
    super(
      `所有翻译引擎均失败（尝试 ${attempted.length} 个）：${errors
        .map((e) => `${e.serviceId}(${e.code})`)
        .join(', ')}`,
    )
    this.name = 'FallbackExhaustedError'
    this.attempted = attempted
    this.errors = errors
  }
}

/**
 * 判断响应是否命中拒答过滤正则。
 *
 * 证据：DESIGN §4.5.4 —— 原版 `ignoreResRegexs` 命中即判定引擎失败。
 *
 * 用 `safeTest` 而非 `new RegExp`：模式来自配置，需防 ReDoS
 * （semgrep: detect-non-literal-regexp）。
 */
export function isRefusalResponse(text: string, regexps: readonly string[]): boolean {
  return regexps.some((pattern) => safeTest(pattern, text))
}
