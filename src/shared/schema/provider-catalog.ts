/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * 内置提供商目录 schema。
 *
 * 证据：docs/delivery/DESIGN.md §7（2026-10-25 官方文档一手来源核实）+ 原版
 *       `recovery-v1.34.4-unpack/original-default-config.json` → `translationServices.<id>`
 * 参见 SPEC §4.3、§4.4。
 *
 * **数据与 schema 分离**：目录数据与类型在 `src/shared/providers/catalog-data.ts`
 * （无 zod），本文件只做运行时校验。UI 侧引用前者即可，避免打包 zod。
 */

import { z } from 'zod'
import {
  BUILTIN_PROVIDER_CATALOG,
  type ApiProtocol,
  type ProviderCatalogEntry,
  type ProviderRegion,
} from '../providers/catalog-data.ts'

export { BUILTIN_PROVIDER_CATALOG }
export type { ApiProtocol, ProviderCatalogEntry, ProviderRegion }

/**
 * API 协议（SPEC §4.4）。
 *
 * - `openai-chat-completions`：`POST {base}/chat/completions`
 * - `openai-responses`：`POST {base}/responses`
 * - `anthropic-messages`：`POST {base}/messages`
 */
export const apiProtocolSchema = z.enum([
  'openai-chat-completions',
  'openai-responses',
  'anthropic-messages',
])

/** 站点区域（MiniMax / Kimi 双域名）。DESIGN §7.3、§7.4。 */
export const providerRegionSchema = z.enum(['global', 'cn'])

/** 内置提供商目录项。 */
export const providerCatalogEntrySchema = z.looseObject({
  /** 提供商 id（小写字母开头，SPEC §4.2）。 */
  id: z.string().regex(/^[a-z][a-z0-9-]*$/),
  /** UI 显示名。 */
  name: z.string(),
  /** 默认 base URL（不含协议路径）。 */
  baseUrl: z.url(),
  /** 默认可选协议；用户在 UI 中可切换到其它已支持协议。 */
  defaultProtocol: apiProtocolSchema,
  /** 该提供商支持的协议集合。 */
  supportedProtocols: z.array(apiProtocolSchema).min(1),
  /** 密钥环境变量名。 */
  apiKeyEnvVar: z.string(),
  /** 默认模型清单。 */
  defaultModels: z.array(z.string()).default([]),
  /** 是否支持「获取可用模型」。 */
  supportsModelListing: z.boolean().default(true),
  /** 站点区域（双域名提供商需要）。 */
  region: providerRegionSchema.optional(),
  /**
   * 覆盖协议推导的端点路径。
   *
   * OpenCode Zen 必需 —— 其模型按族分路径（DESIGN §7.1）。
   */
  endpointPath: z.string().optional(),
  /** 官方文档地址（证据来源）。 */
  docsUrl: z.string().optional(),
})

/** 内置提供商目录。 */
export const providerCatalogSchema = z.array(providerCatalogEntrySchema)
export type ProviderCatalog = z.infer<typeof providerCatalogSchema>

/**
 * 解析提供商目录：失败时回退内置目录并返回诊断（SPEC §5.3）。
 */
export function parseProviderCatalog(input: unknown): {
  catalog: ProviderCatalog
  diagnostics: { path: string; message: string }[]
} {
  const parsed = providerCatalogSchema.safeParse(input)
  if (parsed.success) {
    return { catalog: parsed.data, diagnostics: [] }
  }
  return {
    catalog: BUILTIN_PROVIDER_CATALOG,
    diagnostics: parsed.error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    })),
  }
}
