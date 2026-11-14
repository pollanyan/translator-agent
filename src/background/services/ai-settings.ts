/**
 * **服务级** AI 通用设置解析（2026-11-14）。
 *
 * 原版把 AI 通用字段挂在**服务名下**：`translationServices[id].enableAIContext`
 * 等（popup 的「启用 AI 精翻」写的也是同一个字段 ⇒ 每个服务互不影响）。
 * 我们此前用**全局** `aiCommonSettings`，等于「在 A 服务上打开会影响 B 服务」，
 * 与原版不符。
 *
 * 本模块是**唯一**的解析入口：
 *  1. 服务自带 `aiSettings` ⇒ 用它（服务级优先）；
 *  2. 没有 ⇒ 回退到全局 `aiCommonSettings`（迁移兼容，见 SPEC 决策 (a)：
 *     一次性迁移后废弃全局项，但迁移前的老用户数据仍能读到）。
 *
 * 存储位置：
 *  - 自定义提供商 ⇒ `customProviders[i].aiSettings`
 *  - 内置目录提供商 ⇒ `builtinOverrides[id].aiSettings`
 *  - 免费引擎（bing / google）⇒ 无 AI 设置，用全局值即可。
 */

import {
  aiCommonSettingsSchema,
  type AiCommonSettings,
} from '../../shared/schema/ai-common-settings.ts'
import type { CustomProvider } from '../../shared/schema/custom-provider.ts'
import type { BuiltinProviderOverride } from './resolver.ts'

/**
 * 解析某个服务的 AI 通用设置。
 *
 * @param serviceId 服务 id（内置目录 providerId / 自定义 providerId / 免费引擎 id）
 * @param globalSettings 全局值（迁移兼容回退用）
 * @param customProviders 已创建的自定义提供商
 * @param builtinOverrides 内置目录覆盖配置
 */
export function resolveAiSettings(
  serviceId: string | undefined,
  globalSettings: AiCommonSettings,
  customProviders: readonly CustomProvider[],
  builtinOverrides: Readonly<Record<string, BuiltinProviderOverride>>,
): AiCommonSettings {
  if (!serviceId) return globalSettings

  // 自定义提供商
  const custom = customProviders.find((p) => p.providerId === serviceId)
  if (custom?.aiSettings) {
    const parsed = aiCommonSettingsSchema.safeParse(custom.aiSettings)
    if (parsed.success) return parsed.data
  }

  // 内置目录提供商
  const override = builtinOverrides[serviceId]
  const overrideAi = override?.aiSettings
  if (overrideAi && typeof overrideAi === 'object') {
    const parsed = aiCommonSettingsSchema.safeParse(overrideAi)
    if (parsed.success) return parsed.data
  }

  return globalSettings
}
