/**
 * 站点精翻预设（原版顶层 `accurateConfigs` / `accurateConfigs.add`）。
 *
 * 原版证据（v1.36.5）：
 * - `popup.js` `zI()` @1331927：命中的站点预设启用时，覆盖
 *   `translationService`，并把预设的 `serviceConfig` 合进该服务配置
 *   （`applyAccurateKey` 标记 + `enableAIContext` / `aiBatch.mode` 用户覆盖）。
 * - `popup.js` `v7()` @1251838：用户在 popup 改选了翻译服务 ⇒ 把当前站点
 *   预设写 `enable:false`（解除锁定）。
 * - `content_main.js` @2243746：popup 在站点命中预设时显示开关
 *   `accurateConfigs.label`（`{site} 精翻`），开启时 tooltip 为
 *   `accurateConfigs.tooltip`；开关写 `{"accurateConfigs.add":{[key]:{enable}}}`。
 *
 * 本模块为纯函数（不依赖 zod），content / background / popup 共用。
 */

import { matchUrlPattern } from './url-match.ts'

/** 单个站点预设条目（原版 `accurateConfigs[key]`）。 */
export interface AccurateConfigEntry {
  enable?: boolean
  enableAIContext?: boolean
  glossaryId?: string
  matches?: readonly string[]
  translationService?: string
  serviceConfig?: Record<string, unknown>
}

/** 用户对预设的覆盖（原版 `accurateConfigs.add[key]`）。 */
export interface AccurateConfigOverride {
  enable?: boolean
  serviceConfig?: Record<string, unknown>
}

/** 命中的站点预设（用于 popup 开关回显与文案）。 */
export interface AccuratePresetMatch {
  key: string
  entry: AccurateConfigEntry
  /** 生效的启用状态（`override.enable ?? entry.enable === true`）。 */
  enabled: boolean
  override: AccurateConfigOverride | null
}

/** 解析后的运行时覆盖结果。 */
export interface ResolvedAccuratePreset {
  key: string
  /** 预设指定的翻译服务 id。 */
  translationService: string | null
  /** 预设的 AI 上下文开关（`enableAIContext`）。 */
  enableAIContext: boolean | null
  /** 预设的 AI 专家 id（`serviceConfig.assistantId`）。 */
  assistantId: string | null
  /** 预设的术语库 id（`glossaryId`）。 */
  glossaryId: string | null
  /** 预设的 AI 批量模式覆盖（`serviceConfig.aiBatch.mode`）。 */
  aiBatchMode: string | null
  /** 合并后的 serviceConfig（原版条目 + 用户覆盖）。 */
  serviceConfig: Record<string, unknown>
}

type LooseRecord = Record<string, unknown>

function isRecord(value: unknown): value is LooseRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readRecord(settings: unknown): LooseRecord {
  return isRecord(settings) ? settings : {}
}

function readEntries(settings: unknown): Record<string, AccurateConfigEntry> {
  const result: Record<string, AccurateConfigEntry> = {}
  const raw = readRecord(settings).accurateConfigs
  if (!isRecord(raw)) return result
  for (const [key, value] of Object.entries(raw)) {
    if (!isRecord(value)) continue
    result[key] = value as AccurateConfigEntry
  }
  return result
}

function readOverrides(settings: unknown): Record<string, AccurateConfigOverride> {
  const result: Record<string, AccurateConfigOverride> = {}
  const raw = readRecord(settings)['accurateConfigs.add']
  if (!isRecord(raw)) return result
  for (const [key, value] of Object.entries(raw)) {
    if (!isRecord(value)) continue
    result[key] = value as AccurateConfigOverride
  }
  return result
}

function matchesSite(entry: AccurateConfigEntry, url: string): boolean {
  const matches = Array.isArray(entry.matches) ? entry.matches : []
  if (matches.length === 0) return false
  try {
    return matchUrlPattern(url, matches as string[])
  } catch {
    return false
  }
}

/** 找到 URL 命中的第一个站点预设（不看是否启用；popup 用它显示开关）。 */
export function findAccuratePreset(settings: unknown, url: string): AccuratePresetMatch | null {
  if (!url) return null
  const entries = readEntries(settings)
  const overrides = readOverrides(settings)
  for (const [key, entry] of Object.entries(entries)) {
    if (!matchesSite(entry, url)) continue
    const override = overrides[key] ?? null
    const enabled = typeof override?.enable === 'boolean' ? override.enable : entry.enable === true
    return { key, entry, enabled, override }
  }
  return null
}

/** 找到 URL 命中的**已启用**预设并解析出运行时覆盖；未命中返回 null。 */
export function resolveAccuratePreset(
  settings: unknown,
  url: string,
): ResolvedAccuratePreset | null {
  const match = findAccuratePreset(settings, url)
  if (!match || !match.enabled) return null
  const { key, entry, override } = match
  const baseConfig = isRecord(entry.serviceConfig) ? entry.serviceConfig : {}
  const overrideConfig = isRecord(override?.serviceConfig) ? override.serviceConfig : {}
  const serviceConfig: Record<string, unknown> = { ...baseConfig, ...overrideConfig }
  const overrideContext = overrideConfig.enableAIContext
  if (typeof overrideContext === 'boolean') serviceConfig.enableAIContext = overrideContext
  const overrideBatch = isRecord(overrideConfig.aiBatch) ? overrideConfig.aiBatch : null
  const baseBatch = isRecord(baseConfig.aiBatch) ? baseConfig.aiBatch : null
  if (overrideBatch && typeof overrideBatch.mode === 'string' && overrideBatch.mode) {
    serviceConfig.aiBatch = { ...(baseBatch ?? {}), ...overrideBatch }
  }
  const enableAIContext =
    typeof serviceConfig.enableAIContext === 'boolean'
      ? serviceConfig.enableAIContext
      : typeof entry.enableAIContext === 'boolean'
        ? entry.enableAIContext
        : null
  const assistantId =
    typeof serviceConfig.assistantId === 'string' && serviceConfig.assistantId
      ? serviceConfig.assistantId
      : null
  const aiBatch = isRecord(serviceConfig.aiBatch) ? serviceConfig.aiBatch : null
  const aiBatchMode = typeof aiBatch?.mode === 'string' && aiBatch.mode ? aiBatch.mode : null
  return {
    key,
    translationService:
      typeof entry.translationService === 'string' && entry.translationService
        ? entry.translationService
        : null,
    enableAIContext,
    assistantId,
    glossaryId: typeof entry.glossaryId === 'string' && entry.glossaryId ? entry.glossaryId : null,
    aiBatchMode,
    serviceConfig,
  }
}

/**
 * 用户改选翻译服务时解除当前站点预设锁定（原版 popup `v7()` 语义）。
 * 返回可直接传给 `config:set` 的 patch；无命中预设返回 null。
 */
export function disableAccuratePresetPatch(
  settings: unknown,
  url: string,
): { 'accurateConfigs.add': Record<string, unknown> } | null {
  const match = findAccuratePreset(settings, url)
  if (!match) return null
  const overrides = readOverrides(settings)
  const next = {
    ...overrides,
    [match.key]: { ...(overrides[match.key] ?? {}), enable: false },
  }
  return { 'accurateConfigs.add': next }
}

/** 生成 popup 开关写入的 patch（保留其它站点的覆盖）。 */
export function setAccuratePresetPatch(
  settings: unknown,
  url: string,
  enable: boolean,
): { 'accurateConfigs.add': Record<string, unknown> } | null {
  const match = findAccuratePreset(settings, url)
  if (!match) return null
  const overrides = readOverrides(settings)
  const next = {
    ...overrides,
    [match.key]: { ...(overrides[match.key] ?? {}), enable },
  }
  return { 'accurateConfigs.add': next }
}

/**
 * 把站点精翻预设的服务配置覆盖套到 AI 通用设置上。
 *
 * - `enableAIContext` → 本项目 `enableAiContext`
 * - `assistantId` → 本项目 `assistantId`
 * - `aiBatch.mode` → 本项目 `aiBatch.mode`（若合法）
 */
export function applyAccurateToAiCommon<
  T extends { enableAiContext?: boolean; assistantId?: string; aiBatch?: Record<string, unknown> },
>(aiCommon: T, preset: ResolvedAccuratePreset | null): T {
  if (!preset) return aiCommon
  const next: T = { ...aiCommon }
  if (typeof preset.enableAIContext === 'boolean') next.enableAiContext = preset.enableAIContext
  if (preset.assistantId) next.assistantId = preset.assistantId
  if (preset.aiBatchMode && next.aiBatch) {
    next.aiBatch = { ...next.aiBatch, mode: preset.aiBatchMode }
  }
  return next
}
