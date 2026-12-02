/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * 服务定义 schema。
 *
 * 证据：recovery-v1.34.4-unpack/original-default-config.json → `translationServices`
 *       （103 个服务；我们严格校验 6 类，其余 loose 承载并跳过）
 * 参见 docs/delivery/DESIGN.md §4、§10、SPEC §5.3。
 */

import { z } from 'zod'

/**
 * 富文本占位符定界符。
 *
 * 证据：各服务的 `placeholderDelimiters`，例如
 *   google  → ["{", "}"]
 *   bing    → ["<code>", "</code>", "b"]
 *   deepl   → ["{{", "}}", "b"]
 *   claude  → ["{{", "}}", "code"]
 */
export const placeholderDelimitersSchema = z.array(z.string())

/** 所有服务共有的可选字段。 */
const commonServiceFields = {
  /** 每批最大段落数。原版 `maxTextGroupLengthPerRequest`。 */
  maxTextGroupLengthPerRequest: z.number().int().positive().nullish(),
  /** 字幕场景的每批最大段落数。原版 `maxTextGroupLengthPerRequestForSubtitle`。 */
  maxTextGroupLengthPerRequestForSubtitle: z.number().int().positive().nullish(),
  /** 单请求最大字符数。原版 `maxTextLengthPerRequest`。 */
  maxTextLengthPerRequest: z.number().int().positive().nullish(),
  /** 请求超时（毫秒）。原版 `requestTimeout`。 */
  requestTimeout: z.number().int().positive().nullish(),
  /** 重试次数。原版 `retry`。 */
  retry: z.number().int().min(0).nullish(),
  /** 每秒请求数上限。原版 `limit`（支持小数，见 DESIGN §2.2）。 */
  limit: z.number().positive().nullish(),
  /** 限流间隔（毫秒）。原版 `interval`。 */
  interval: z.number().int().positive().nullish(),
  /** 并发上限。原版 `concurrencyLimit`。 */
  concurrencyLimit: z.number().int().positive().nullish(),
  /** 是否启用富文本翻译。原版 `enableRichTranslate`。 */
  enableRichTranslate: z.boolean().nullish(),
  /** 占位符定界符。 */
  placeholderDelimiters: placeholderDelimitersSchema.nullish(),
  /** 是否在 UI 可见。原版 `defaultVisible` / `visible`。 */
  defaultVisible: z.boolean().nullish(),
  /** 继承的基服务 id。原版 `extends`。 */
  extends: z.string().nullish(),
  /** 服务分组。原版 `group`。 */
  group: z.string().nullish(),
  /** 厂商分组（pro/free）。原版 `provider`。 */
  provider: z.string().nullish(),
  /** API 地址（原版含完整路径）。原版 `apiUrl`。 */
  apiUrl: z.string().nullish(),
  /** API 路径后缀。原版 `baseUrlApiPath`。 */
  baseUrlApiPath: z.string().nullish(),
  /** 默认模型。原版 `model`。 */
  model: z.string().nullish(),
  /**
   * 运行时注入的凭据。原版把它存在用户配置 `translationServices.<id>.apiKey`；
   * 本项目密钥独立存凭据存储（SPEC §4.7），由 background 服务解析器注入，
   * 不写入服务定义持久层 —— 声明此字段是为了让解析路径不剥离它。
   */
  apiKey: z.string().nullish(),
  /** 模型清单（`|` 分隔）。原版 `models`。 */
  models: z.string().nullish(),
  /** Pro 模型。原版 `proModel`。 */
  proModel: z.string().nullish(),
  /** 额外请求头。原版 `headerConfigs`。 */
  headerConfigs: z.record(z.string(), z.string()).nullish(),
  /** 额外请求体字段。原版 `bodyConfigs`。 */
  bodyConfigs: z.record(z.string(), z.unknown()).nullish(),
  /** 拒答过滤正则。原版 `ignoreResRegexs`。 */
  ignoreResRegexs: z.array(z.string()).nullish(),
  /** 移除型过滤正则。原版 `removeResRegexs`。 */
  removeResRegexs: z.array(z.string()).nullish(),
  /** 是否启用 AI 上下文分析。原版 `enableAIContext`。 */
  enableAIContext: z.boolean().nullish(),
  /** 是否启用浏览器 API（Google 富文本模式）。原版 `enableBrowserApi`。 */
  enableBrowserApi: z.boolean().nullish(),
  /** 批量翻译配置。原版 `aiBatch`。 */
  aiBatch: z
    .looseObject({
      mode: z.enum(['custom', 'recommended']).nullish(),
      itemsPerRequest: z.number().int().positive().nullish(),
      itemsPerRequestForSubtitle: z.number().int().positive().nullish(),
      itemsPerRequestLimit: z.number().int().positive().nullish(),
      textLengthPerItem: z.number().int().positive().nullish(),
    })
    .nullish(),
  /** 其它未识别字段用 loose object 承载（SPEC §5.3：跳过而非报错）。 */
  ...({} as Record<string, never>),
}

/** Google 免费引擎。 */
export const googleServiceSchema = z.looseObject({
  ...commonServiceFields,
  type: z.literal('google').optional(),
  publicKey: z.string().nullish(),
})

/** Bing 免费引擎（Edge 端点）。 */
export const bingServiceSchema = z.looseObject({
  ...commonServiceFields,
  type: z.literal('bing').optional(),
  richTag: z.string().nullish(),
})

/** DeepL。 */
export const deeplServiceSchema = z.looseObject({
  ...commonServiceFields,
  type: z.literal('deepl').optional(),
  richIdName: z.string().nullish(),
  richIdSymbol: z.string().nullish(),
  qualityMinTextLengthV3: z.number().nullish(),
})

/** OpenAI 兼容协议。 */
export const openaiServiceSchema = z.looseObject({
  ...commonServiceFields,
  type: z.literal('openai').optional(),
})

/** Anthropic Messages 协议。 */
export const claudeServiceSchema = z.looseObject({
  ...commonServiceFields,
  type: z.literal('claude').optional(),
})

/** Google Gemini。 */
export const geminiServiceSchema = z.looseObject({
  ...commonServiceFields,
  type: z.literal('gemini').optional(),
})

/**
 * 服务定义的 discriminated union。
 *
 * SPEC §5.3：只对**已支持的 provider** 施加严格校验，
 * 其余用 loose object 承载并跳过。
 */
export const serviceDefinitionSchema = z.discriminatedUnion('type', [
  googleServiceSchema,
  bingServiceSchema,
  deeplServiceSchema,
  openaiServiceSchema,
  claudeServiceSchema,
  geminiServiceSchema,
])

export type ServiceDefinition = z.infer<typeof serviceDefinitionSchema>
export type GoogleService = z.infer<typeof googleServiceSchema>
export type BingService = z.infer<typeof bingServiceSchema>
export type DeeplService = z.infer<typeof deeplServiceSchema>
export type OpenAiService = z.infer<typeof openaiServiceSchema>
export type ClaudeService = z.infer<typeof claudeServiceSchema>
export type GeminiService = z.infer<typeof geminiServiceSchema>

/**
 * 未识别服务的宽松承载（SPEC §5.3）。
 *
 * 原版 `translationServices` 的每个条目**不含** `id` 字段（id 是对象的 key），
 * 故此处 `id` 可选。
 */
export const unknownServiceSchema = z.looseObject({
  id: z.string().optional(),
})
export type UnknownService = z.infer<typeof unknownServiceSchema>

/**
 * 服务注册表：id → 服务定义。
 *
 * 我们支持的 6 类之外，其余以 `unknownServiceSchema` 承载（跳过而非报错）。
 */
export const serviceRegistrySchema = z.record(
  z.string(),
  z.union([serviceDefinitionSchema, unknownServiceSchema]),
)
export type ServiceRegistry = z.infer<typeof serviceRegistrySchema>

/** 解析服务注册表，逐项诊断失败项。 */
export function parseServiceRegistry(input: unknown): {
  registry: ServiceRegistry
  diagnostics: Diagnostic[]
} {
  const registry: ServiceRegistry = {}
  const diagnostics: Diagnostic[] = []
  if (typeof input !== 'object' || input === null) {
    diagnostics.push({ path: '', code: 'not_an_object', message: '服务注册表不是对象' })
    return { registry, diagnostics }
  }
  for (const [id, value] of Object.entries(input as Record<string, unknown>)) {
    const parsed = serviceDefinitionSchema.safeParse(value)
    if (parsed.success) {
      registry[id] = parsed.data
      continue
    }
    const loose = unknownServiceSchema.safeParse({ id, ...(value as object) })
    if (loose.success) {
      registry[id] = loose.data
      diagnostics.push({
        path: id,
        code: 'unsupported_service',
        message: `未支持的服务类型，已跳过：${parsed.error.issues[0]?.message ?? '未知原因'}`,
      })
      continue
    }
    diagnostics.push({ path: id, code: 'invalid_service', message: '服务定义无法解析，已跳过' })
  }
  return { registry, diagnostics }
}

/** 诊断条目（SPEC §5.3：诊断信息必须带字段路径）。 */
export interface Diagnostic {
  path: string
  code: string
  message: string
}
