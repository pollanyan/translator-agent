/**
 * 自定义模型 API 提供商 schema + 凭据管理。
 *
 * 证据：SPEC §4.2（自定义模型 API）、§4.7（凭据与环境变量）、
 *       docs/delivery/DESIGN.md §7.3、§7.4（区域与凭据绑定）。
 */

import { z } from 'zod'
import { aiCommonSettingsSchema } from './ai-common-settings.ts'
import { apiProtocolSchema, providerRegionSchema } from './provider-catalog.ts'
import { validateModelCatalog, type ModelCatalogItem } from '../providers/model-catalog.ts'

/** 模型目录项（SPEC §4.1/§4.2 的「模型条目」）。 */
export const modelCatalogEntrySchema = z.looseObject({
  /** 模型 ID（必填）。校验错误文案：`模型 N: 模型 ID 不能为空。` */
  modelId: z.string().min(1, '模型 ID 不能为空。'),
  /** 显示名称。 */
  displayName: z.string().optional(),
  /** 详情（展开查看）。 */
  detail: z.string().optional(),
})

export type ModelCatalogEntry = z.infer<typeof modelCatalogEntrySchema>

/**
 * 自定义模型 API 提供商记录。
 *
 * SPEC §4.2：Provider ID 用于在请求中唯一标识该提供商，并用于派生凭据名
 * （如 `acme-gateway`）。
 *
 * **2026-12-07 用户要求放开命名限制**（原话：「只要合法的命名就让通过」）：
 * 此前强制 `/^[a-z][a-z0-9-]*$/`（必须以小写字母开头），自定义服务被拒；
 * 现在只拒绝**非法**命名——空串、纯空白、含控制字符、含引号 / 反引号 /
 * 控制符等会破坏凭据名与请求头的字符。大小写、汉字、下划线、点号等均可。
 */
export const CUSTOM_PROVIDER_ID_PATTERN = /^[^\s"'`\\/]+$/u

/**
 * Provider ID 是否合法。
 *
 * 规则：非空、无空白、无引号 / 反引号 / 反斜杠 / 斜杠、无控制字符。
 * ⚠️ 控制字符用 `charCodeAt` 判（不在正则里写字面量，避免 `no-control-regex`
 * 与「正则可读性」两个问题）；大小写、汉字、下划线、点号、数字开头一律放行。
 */
export function isValidCustomProviderId(id: string): boolean {
  if (!id) return false
  if (!CUSTOM_PROVIDER_ID_PATTERN.test(id)) return false
  for (let i = 0; i < id.length; i += 1) {
    const code = id.charCodeAt(i)
    if (code <= 0x1f || code === 0x7f) return false
  }
  return true
}

export const customProviderSchema = z.looseObject({
  /** Provider ID：非空、无空白、无控制字符（允许大小写 / 汉字 / 下划线 / 点号）。 */
  providerId: z
    .string()
    .min(1, 'Provider ID 不能为空。')
    .refine(isValidCustomProviderId, 'Provider ID 含非法字符（空白 / 引号 / 控制字符）。'),
  /** UI 显示名称。 */
  displayName: z.string().optional(),
  /** API 地址（必填）。 */
  apiUrl: z.url('API 地址不合法。'),
  /** API 协议（必填）。 */
  apiProtocol: apiProtocolSchema,
  /** 模型目录。 */
  models: z.array(modelCatalogEntrySchema).default([]),
  /**
   * 默认模型（用于翻译）。
   *
   * 2026-11-29（用户要求 9）：目录里的模型可「设为默认」，只有默认模型参与
   * 翻译，其余仅列出。原版服务配置是单值 `model`（`Dg.model`），目录 `models`
   * 只是候选 ⇒ 等价于在目录上再记一个选择。未设置时回退到 `models[0].modelId`。
   */
  model: z.string().min(1).optional(),
  /** 站点区域（双域名场景）。 */
  region: providerRegionSchema.optional(),
  /** 覆盖协议推导的端点路径。 */
  endpointPath: z.string().optional(),
  /**
   * **该提供商自己的** AI 通用设置（2026-11-14 服务级改造）。
   *
   * 原版把 AI 通用字段挂在**服务名下**（`translationServices[id].enableAIContext`
   * 等），popup 的「启用 AI 精翻」写的也是同一个字段 ⇒ 每个服务互不影响。
   * 我们此前用**全局** `aiCommonSettings`，等于「在 A 服务上打开会影响 B 服务」，
   * 与原版不符 ⇒ 改为每个提供商各存一份。
   *
   * 未设置时由 `resolveAiSettings()` 回退到全局值（迁移兼容）。
   */
  aiSettings: aiCommonSettingsSchema.optional(),
})

export type CustomProvider = z.infer<typeof customProviderSchema>

/** 自定义提供商集合。 */
export const customProvidersSchema = z.array(customProviderSchema)
export type CustomProviders = z.infer<typeof customProvidersSchema>

export { validateModelCatalog }
export type { ModelCatalogItem }

/**
 * 凭据记录（存 `chrome.storage.local`，**不进 sync**，SPEC §4.7）。
 */
export const credentialSchema = z.looseObject({
  /** 凭据名（内置提供商用 providerId；自定义用 providerId，见 SPEC §4.7）。 */
  name: z.string().min(1),
  /** API 密钥。 */
  apiKey: z.string(),
  /** 更新时间戳。 */
  updatedAt: z.number().int().nonnegative().optional(),
})

export type Credential = z.infer<typeof credentialSchema>

/** 凭据集合。 */
export const credentialsSchema = z.record(z.string(), credentialSchema)
export type Credentials = z.infer<typeof credentialsSchema>

/**
 * 从 Provider ID 派生凭据名（SPEC §4.2、§4.7）。
 *
 * 例：`acme-gateway` → `acme-gateway`
 */
export function deriveCredentialName(providerId: string): string {
  return providerId
}

/**
 * 校验凭据集合格式。
 */
export function parseCredentials(input: unknown): {
  credentials: Credentials
  diagnostics: { path: string; message: string }[]
} {
  const parsed = credentialsSchema.safeParse(input)
  if (parsed.success) {
    return { credentials: parsed.data, diagnostics: [] }
  }
  return {
    credentials: {},
    diagnostics: parsed.error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    })),
  }
}

/**
 * 校验自定义提供商列表。
 *
 * 失败时逐条返回诊断（含 Provider ID），不中断（SPEC §5.3）。
 */
export function parseCustomProviders(input: unknown): {
  providers: CustomProvider[]
  diagnostics: { path: string; message: string }[]
} {
  if (!Array.isArray(input)) {
    return { providers: [], diagnostics: [{ path: '', message: '自定义提供商不是数组' }] }
  }
  const providers: CustomProvider[] = []
  const diagnostics: { path: string; message: string }[] = []
  const seen = new Set<string>()
  input.forEach((item, index) => {
    const parsed = customProviderSchema.safeParse(item)
    if (!parsed.success) {
      diagnostics.push({
        path: `customProviders[${index}]`,
        message: parsed.error.issues[0]?.message ?? '自定义提供商格式不合法',
      })
      return
    }
    if (seen.has(parsed.data.providerId)) {
      diagnostics.push({
        path: `customProviders[${index}].providerId`,
        message: `Provider ID 重复：${parsed.data.providerId}`,
      })
      return
    }
    seen.add(parsed.data.providerId)
    providers.push(parsed.data)
  })
  return { providers, diagnostics }
}
