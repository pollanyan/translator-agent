/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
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
import {
  AI_PROMPT,
  AI_SYSTEM_PROMPT,
  type AiCommonSettings,
} from '../../shared/schema/ai-common-settings.ts'
import type { UserSettings } from '../../shared/schema/user-settings.ts'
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
 * 证据：recovery-v1.34.4-unpack/original-default-config.json → `translationServices.*`
 *   `placeholderDelimiters` / `richTag` / `richIdName` / `enableRichTranslate`
 * 参见 docs/delivery/DESIGN.md §4.4。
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
  return computeRichConfig(config, mode, ruleEnableRichTranslate)
}

/**
 * `getServiceRichConfig` 的核心（基于已解析的服务配置）。
 *
 * 动态服务（自定义提供商 / 目录提供商）没有内置服务 id，由
 * `resolver.resolveService()` 构造 config 后直接调本函数。
 */
export function computeRichConfig(
  config: ServiceConfig,
  mode: 'dual' | 'translation' = 'dual',
  ruleEnableRichTranslate?: unknown,
): {
  enableRichTranslate: boolean
  placeholderDelimiters: string[]
  richTag?: string
  richIdName?: string
  richIdSymbol?: string
  htmlForm: boolean
} {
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
 * 取服务配置（内置配置）。
 *
 * **为什么不用「服务端运行时配置」**（ALIGNMENT E-002）：
 * 原版启动时会拉 `https://config.immersivetranslate.com/default_config.json`
 * 覆盖内置配置，但**服务定义部分与我们内置的逐字段相同**
 * （2026-11-01 实拉比对：google / bing / deepl / openai / claude / gemini
 * 六个服务全字段一致；只有 `qwen-pro` 一项不同，我们不实现它）。
 * 真正不同的是**站点规则**（服务端下发版 vs 内置 808 条，条数与差异数随版本变化），
 * 那是 E-002 登记的外部差异。
 *
 * ⚠️ **不要**据 2026-10-31 的一次抓包给 Bing 加 `dualEnableRichTranslate: false`
 * 或把 `placeholderDelimiters` 改成 `["@", "#"]` ——
 * 那次抓包**把 ours 侧的请求当成了原版的**（ALIGNMENT D-020 已撤回）。
 * 原版实抓（2026-11-01 08:27，同轮 ours 对照）证据：
 * - 原版双语模式发的是 **HTML 形态**：`<c0><c1>+</c1></c0>`；
 * - 文本形态 + `@N#` 占位符是**我们**（曾被误标为原版）的形态。
 */
export function getServiceConfig(serviceId: string): ServiceConfig | undefined {
  return FREE_SERVICE_CONFIGS[serviceId] ?? OTHER_SERVICE_CONFIGS[serviceId]
}

/**
 * 由用户术语库生成 `{{terms_prompt}}` 内容（SPEC §3.1「术语库」）。
 *
 * 原版开关 `enableMachineTranslateTerms` 出厂 `false` ⇒ 默认返回空串，
 * 不改变现有请求。术语内容优先取顶层 `glossaries`（用户自定义），
 * 为空时回退 `generalRule.glossaries`（内置默认术语表）。
 *
 * ⚠️ 提示词模板正文由原版服务端下发（`termsBaseUrl`），本地配置中
 * **没有模板文本**；本项目按 §3.2 不实现远端术语子系统，故用最小
 * 清单模板填充，登记为有意差异（ALIGNMENT）。
 */
export function buildTermsPrompt(settings: UserSettings): string {
  if (!settings.enableMachineTranslateTerms) return ''
  const top = Array.isArray(settings.glossaries) ? settings.glossaries : []
  const ruleGlossaries = settings.generalRule?.glossaries
  const fallback = Array.isArray(ruleGlossaries) ? ruleGlossaries : []
  const list = top.length > 0 ? top : fallback
  const pairs = list
    .filter(
      (item) =>
        item &&
        typeof item.k === 'string' &&
        typeof item.v === 'string' &&
        item.k.trim() &&
        item.v.trim(),
    )
    .map((item) => `- ${item.k.trim()} → ${item.v.trim()}`)
  if (pairs.length === 0) return ''
  return `## Terminology\nFollow these translations where applicable:\n${pairs.join('\n')}`
}

/**
 * 把**用户级** AI 通用设置合并进服务配置（SPEC §4.5 / §4.6）。
 *
 * 只作用于 `extends === 'ai'` 的服务 —— Google / Bing 免费引擎的配置
 * 原样保持不变，确保对比矩阵的整页口径零回归。
 *
 * 字段对齐：
 *  - `systemPrompt` / `multipleSystemPrompt` / `userPrompt` /
 *    `multipleUserPrompt` / `subtitlePrompt` → `AiServiceConfig` 的同名项
 *  - `limit` / `interval` → 限流（原版 ai 基类 `{limit:7, interval:1250}`）
 *  - `enableRichTranslate` / `ignoreResRegexs` → 富文本与拒答过滤
 *  - `aiBatch`：`custom` 取服务级 `maxTextGroupLengthPerRequest`（AI 服务为 4）；
 *    `recommended` 才用 UI 的 `maxTextGroupLengthPerRequest`（默认 8，上限 32；
 *    对齐原版出厂 `aiBatch.itemsPerRequest=8`）
 */
export function applyAiCommonSettings(config: ServiceConfig, ai: AiCommonSettings): ServiceConfig {
  if (config.extends !== 'ai') return config
  return {
    ...config,
    limit: ai.limit,
    interval: ai.interval,
    // 并发数（原版 `concurrencyLimit`）：界面上留空 ⇒ 不写 ⇒ 走基类默认
    // （`background/entry.js:21237` 的 AI 基类 4）。`getConcurrencyLimit()`
    // 是唯一消费点（`base.ts:276`）。
    ...(typeof ai.concurrencyLimit === 'number' ? { concurrencyLimit: ai.concurrencyLimit } : {}),
    systemPrompt: ai.systemPrompt,
    multipleSystemPrompt: ai.multipleSystemPrompt,
    prompt: ai.userPrompt,
    multiplePrompt: ai.multipleUserPrompt,
    subtitlePrompt: ai.subtitlePrompt,
    enableRichTranslate: ai.enableRichTranslate,
    ignoreResRegexs: ai.ignoreResRegexs.length > 0 ? ai.ignoreResRegexs : config.ignoreResRegexs,
    aiBatch: {
      mode: ai.aiBatch.mode,
      itemsPerRequest: ai.maxTextGroupLengthPerRequest,
      itemsPerRequestForSubtitle: ai.aiBatch.itemsPerRequestForSubtitle,
      itemsPerRequestLimit: ai.aiBatch.itemsPerRequestLimit,
      textLengthPerItem: ai.aiBatch.textLengthPerItem,
      recoveryPolicy: ai.aiBatch.recoveryPolicy,
      maxRecoveryNodeRequests: ai.aiBatch.maxRecoveryNodeRequests,
      // 原版 `_translate()`（background.js @1364684）：批量请求的系统提示词
      // 取 `aiBatch.taskSystemPrompt`，**不是** `systemPrompt` /
      // `multipleSystemPrompt`（那两个只在非批量路径用）。
      //
      // ⚠️ **用户改过服务级提示词时以用户为准**：原版 options 同时提供
      // `systemPrompt`（旧）与 `aiBatch.taskSystemPrompt`（新，实际生效）
      // 两个字段；本项目沿用同一口径 —— 用户显式改过服务级字段就沿用它，
      // 否则用 `aiBatch` 的出厂值（与原版一致）。
      taskSystemPrompt:
        ai.systemPrompt !== AI_SYSTEM_PROMPT ? ai.systemPrompt : ai.aiBatch.taskSystemPrompt,
      userPrompt: ai.userPrompt !== AI_PROMPT ? ai.userPrompt : ai.aiBatch.userPrompt,
      protocolSystemPrompt: ai.aiBatch.protocolSystemPrompt,
    },
  }
}

/**
 * 解析某个服务的并发上限（原版 `BaseTranslationService.getConcurrencyLimit()`
 * 的等价物）。
 *
 * 证据：
 *  - 基类 `Re` 默认 200（`background/entry.js:18239`）；
 *  - AI 基类 `Dg`（`:25051-26912`）**没有覆写** `getDefaultConcurrencyLimit()`
 *    ⇒ AI 服务同样是 200。`background/entry.js:21237` / `options_v2/$U.js:988`
 *    的 `4` 属于**浏览器翻译服务**（`Mg` / `ux extends Vt`），与本项目实现的
 *    AI 服务无关（2026-11-30 复核纠正此前误引）；
 *  - 服务配置 `concurrencyLimit` 覆盖默认值（`background/entry.js:18242-18252`）。
 *
 * 翻译链路（`background/index.ts` 的 `translate:with-service`）不能直接持有
 * 实例（要按批拆分后再发），因此在这里用工厂 + 配置复现同一判定。
 * 服务工厂缺失时退回配置里的值或 200。
 */
export function resolveConcurrencyLimit(serviceId: string, config: ServiceConfig): number {
  const service = createService(serviceId, config)
  if (service) return service.getConcurrencyLimit()
  const configured = Number(config.concurrencyLimit)
  if (Number.isFinite(configured) && configured > 0) return configured
  return 200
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
 * 证据：recovery-v1.34.4-unpack/original-default-config.json → `translationServices.google` / `.bing`
 * 参见 docs/delivery/DESIGN.md §4.2、§4.3。
 */
export const FREE_SERVICE_CONFIGS: Record<string, ServiceConfig> = {
  google: {
    requestTimeout: 15_000,
    // v1.35.4：原版 google.retry 1 → 2（default_config.content.json）。
    retry: 2,
    limit: 20,
    concurrencyLimit: 50,
    maxTextGroupLengthPerRequest: 50,
    // ⚠️ **单请求上限 = 1200**（原版 google 类 `jy` 的类默认值：
    // `maxTextLength=1200; maxTextGroupLength=25`）。
    // 原版 google 的**服务配置**没声明 `maxTextLengthPerRequest` ⇒ 用类默认 1200；
    // 而 `maxTextGroupLengthPerRequest=50`（服务配置）**覆盖**类默认的 25
    // ⇒ 每批段数 50、单请求字符 1200（两者取自不同来源）。
    // 本项目此前沿用基类默认 1800 ⇒ 2026-11-22 对齐为 1200。
    maxTextLengthPerRequest: 1200,
    enableRichTranslate: true,
    // 原版 `translationServices.google.enableBrowserApi = true`
    // （recovery-v1.34.4-unpack/original-default-config.json）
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
 * 证据：recovery-v1.34.4-unpack/original-default-config.json → `translationServices.<id>`
 * 参见 docs/delivery/DESIGN.md §4.1、§4.5。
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

/**
 * `getServiceBatchLimits` 的核心（基于已解析的服务配置 + 工厂键）。
 *
 * 动态服务（自定义提供商 / 目录提供商）由 `resolver.resolveService()`
 * 给出 factory 与 config 后直接调本函数。
 */
export function batchLimitsFor(factory: string, config: ServiceConfig): BatchLimits {
  const service = createService(factory, config)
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

  constructor(attempted: string[], errors: { serviceId: string; code: string; message: string }[]) {
    super(
      `所有翻译引擎均失败（尝试 ${attempted.length} 个）：${errors
        // 用户反馈：只显示 service(code)（如 claude(httpError)）看不出真实原因。
        // 把 errors[].message（含 HTTP 状态码、限流提示等）一并带上，用户可据此
        // 判断是密钥失效(401)、地址错误(404) 还是限流(429)。
        .map((e) => `${e.serviceId}(${e.code}: ${e.message})`)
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
