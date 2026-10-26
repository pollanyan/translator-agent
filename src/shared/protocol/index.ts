/**
 * 消息协议。
 *
 * 证据：原版消息封装 recovery/wakaru-unpack/content_main/gK_2.js（`Me` / `xPe`）。
 * 本项目按 docs/DESIGN.md §11.2 改为**单对象 discriminated union**（有意差异 D-003）。
 */

import { z } from 'zod'
import { translationModeSchema } from '../schema/user-settings.ts'

/** 翻译模式。 */
export const translationModePayloadSchema = z.object({
  mode: translationModeSchema.optional(),
})

/** 翻译整页。 */
export const translatePagePayloadSchema = z.object({
  /** 目标语言。 */
  to: z.string().optional(),
  /** 源语言（`auto` = 自动检测）。 */
  from: z.string().optional(),
  /** 指定服务 id；省略则用当前设置。 */
  service: z.string().optional(),
  /** 是否强制整页（而非仅可见部分）。 */
  forceFullPage: z.boolean().optional(),
  /** 目标标签页；省略则取当前活动标签页。 */
  tabId: z.number().int().optional(),
})

/** 取消在途翻译。 */
export const cancelPayloadSchema = z.object({
  tabId: z.number().int().optional(),
})

/** 查询页面翻译状态。 */
export const statusQueryPayloadSchema = z.object({
  tabId: z.number().int().optional(),
})

/** 页面翻译状态。 */
export const pageStatusSchema = z.object({
  /** 目标标签页；省略则取当前活动标签页。 */
  tabId: z.number().int().optional(),
  /** 是否已翻译。 */
  translated: z.boolean(),
  /** 当前模式。 */
  mode: translationModeSchema,
  /** 已翻译的段落数。 */
  translatedCount: z.number().int().nonnegative(),
  /** 检测到的源语言。 */
  sourceLanguage: z.string().optional(),
  /** 目标语言。 */
  targetLanguage: z.string().optional(),
  /** 是否正在翻译中。 */
  running: z.boolean().optional(),
  /** 累计错误数。 */
  errorCount: z.number().int().nonnegative().optional(),
})

/** 配置读取。 */
export const configGetPayloadSchema = z.object({
  key: z.string().optional(),
})

/** 配置写入。 */
export const configSetPayloadSchema = z.object({
  patch: z.record(z.string(), z.unknown()),
})

/** 引擎列表。 */
export const servicesListPayloadSchema = z.object({
  includeHidden: z.boolean().optional(),
})

/** 凭据写入。 */
export const credentialSetPayloadSchema = z.object({
  providerId: z.string().min(1),
  apiKey: z.string(),
})

/** 凭据删除。 */
export const credentialDeletePayloadSchema = z.object({
  providerId: z.string().min(1),
})

/** 语言检测。 */
export const detectLanguagePayloadSchema = z.object({
  texts: z.array(z.string()).min(1),
})

/** 指定引擎翻译（划词等）。 */
export const translateWithServicePayloadSchema = z.object({
  texts: z.array(z.string()).min(1),
  to: z.string(),
  from: z.string().optional(),
  service: z.string(),
})

/** 切换显示模式。 */
export const toggleModePayloadSchema = z.object({
  mode: translationModeSchema,
  /** 目标标签页；省略则取当前活动标签页。 */
  tabId: z.number().int().optional(),
})

/** 查询命中的站点规则。 */
export const ruleMatchPayloadSchema = z.object({
  url: z.string(),
})

/**
 * 消息类型 —— discriminated union（DESIGN §11.2）。
 */
export const messageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('translate:page'), payload: translatePagePayloadSchema }),
  z.object({ type: z.literal('translate:cancel'), payload: cancelPayloadSchema }),
  z.object({ type: z.literal('status:query'), payload: statusQueryPayloadSchema }),
  z.object({ type: z.literal('status:changed'), payload: pageStatusSchema }),
  z.object({ type: z.literal('config:get'), payload: configGetPayloadSchema }),
  z.object({ type: z.literal('config:set'), payload: configSetPayloadSchema }),
  z.object({ type: z.literal('services:list'), payload: servicesListPayloadSchema }),
  z.object({
    type: z.literal('credential:set'),
    payload: credentialSetPayloadSchema,
  }),
  z.object({
    type: z.literal('credential:delete'),
    payload: credentialDeletePayloadSchema,
  }),
  z.object({ type: z.literal('detect:language'), payload: detectLanguagePayloadSchema }),
  z.object({
    type: z.literal('translate:with-service'),
    payload: translateWithServicePayloadSchema,
  }),
  z.object({ type: z.literal('toggle:mode'), payload: toggleModePayloadSchema }),
  z.object({ type: z.literal('rule:match'), payload: ruleMatchPayloadSchema }),
])

export type Message = z.infer<typeof messageSchema>
export type MessageType = Message['type']
export type PageStatus = z.infer<typeof pageStatusSchema>

/** 统一响应（DESIGN §11.2）。 */
export const responseSchema = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), data: z.unknown() }),
  z.object({
    ok: z.literal(false),
    error: z.object({
      code: z.string(),
      message: z.string(),
      path: z.string().optional(),
    }),
  }),
])

// 响应工具单独成文件（无 zod 依赖），供 UI 侧引用而不引入 zod。
export * from './response.ts'
