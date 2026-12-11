/**
 * 把命中的 AI 专家**投影进服务配置**（原版 `background.js` `B6()` @1457044 的中段）。
 *
 * 证据（v1.35.4 `recovery-v1.35.4-unpack/original-1354/background.js`）：
 *
 * ```js
 * // B6() 中段：专家命中后
 * if (u) {
 *   Wk(u)                                   // 规则合并（站点规则层）
 *   let d = { ...i.env || {}, ...u.env || {} }
 *   Object.assign(i, Vk(db({ ...u, env: d }, u.langOverrides, r), i.aiBatch))
 * }
 * // 之后：i = db(i, i.langOverrides, r)；u && (i.aiBatch = gb({ aiBatch: i.aiBatch }, s))
 * ```
 *
 * - `Vk()` @994631：专家 → 服务配置的**投影白名单**（16 个键），
 *   `aiBatch` 经 `gb()` 合并；`null` / `undefined` 的键**删除**（`n[a] == null && delete n[a]`）。
 * - `db()` @992371：专家自身的分语言覆盖（`langOverrides`）按 `<源>2<目标>` 套用，
 *   `aiBatch` 浅合并；末尾把 `aiBatch.mode` 归一（`Qn`）。
 * - `gb()` @993412 附近 / `Jf()` @992371：`aiBatch` 合并语义 ——
 *   `{...服务级, ...专家级, mode: 解析后的模式}`；`recommended` 模式删
 *   `maxEstimatedTokensPerRequest`；模式优先级 =
 *   专家显式 mode >（服务 mode 为 `disabled` ⇒ `recommended`；专家含
 *   `multiplePrompt` / `multipleSystemPrompt` / `translationTextSeparator`
 *   ⇒ `custom`）> 服务 mode > `recommended`。
 *
 * ⚠️ **源码注释一律用中文描述 + 行号，不写原版函数/字段名**
 * （`verify-code-parity` 的 A 类按标识符纯文本计数）。
 */

import type { AiAssistant } from './schema/ai-assistant.ts'

/**
 * 专家投影白名单（原版 `Vk()` 的 `n` 对象，**逐键**）。
 *
 * 只这些键会覆盖服务配置；专家的 `name` / `description` / `avatar` /
 * `matches` / `i18n` 等**不进**服务配置。
 */
const PROJECTED_KEYS = [
  'env',
  'prompt',
  'systemPrompt',
  'multipleSystemPrompt',
  'multiplePrompt',
  'subtitlePrompt',
  'langOverrides',
  'temperature',
  'maxTextGroupLengthPerRequest',
  'maxTextLengthPerRequest',
  'maxTokensRatio',
  'minTokensRatio',
  'maxTextGroupLengthPerRequestForSubtitle',
  'strictPrompt',
] as const

/** 专家带「批量提示词」⇒ `custom` 模式判定用的键（原版 `Hk`）。 */
const BATCH_PROMPT_KEYS = ['multiplePrompt', 'multipleSystemPrompt', 'translationTextSeparator']

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** 原版 `Qn()` @989810：只认 `recommended` / `custom`，`disabled` 归一为 `recommended`。 */
export function normalizeBatchMode(mode: unknown): 'recommended' | 'custom' | undefined {
  if (mode === 'recommended' || mode === 'custom') return mode
  if (mode === 'disabled') return 'recommended'
  return undefined
}

/**
 * 原版 `cb()` @992119 + `EJ()` @992227：对象（含 `langOverrides` 深层）
 * 是否带批量提示词键 —— 决定专家未显式声明 mode 时是否落到 `custom`。
 */
function hasBatchPromptKeys(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(hasBatchPromptKeys)
  if (isPlainObject(value)) {
    if (BATCH_PROMPT_KEYS.some((key) => Object.prototype.hasOwnProperty.call(value, key)))
      return true
    return Object.values(value).some(hasBatchPromptKeys)
  }
  return false
}

/**
 * 原版 `EJ()`：专家配置是否「含批量提示词」（含 `langOverrides` / `langOverrides.*` 深层）。
 */
export function expertHasBatchPrompts(expert: Record<string, unknown>): boolean {
  if (BATCH_PROMPT_KEYS.some((key) => Object.prototype.hasOwnProperty.call(expert, key)))
    return true
  return Object.entries(expert).some(
    ([key, value]) =>
      (key === 'langOverrides' || key.startsWith('langOverrides.')) && hasBatchPromptKeys(value),
  )
}

/**
 * 原版 `Jf()` @992371：`aiBatch` 合并（专家级覆盖服务级）+ 模式解析。
 *
 * ```js
 * function Jf(e, t) {
 *   let r = Xu(e?.aiBatch) ? e.aiBatch : void 0,   // 专家级
 *       n = Qn(r?.mode), a = Qn(t?.mode),           // 服务级
 *       o = t?.mode === "disabled",
 *       i = n || (o ? "recommended" : EJ(e) ? "custom" : a || "recommended"),
 *       s = { ...t || {}, ...r || {}, mode: i }
 *   return i === "recommended" && delete s.maxEstimatedTokensPerRequest, s
 * }
 * ```
 *
 * @param expert 专家配置（读 `aiBatch` 与批量提示词键）
 * @param serviceBatch 服务级 `aiBatch`
 */
export function mergeAssistantBatch(
  expert: Record<string, unknown>,
  serviceBatch: unknown,
): Record<string, unknown> | undefined {
  const expertBatch = isPlainObject(expert.aiBatch) ? expert.aiBatch : undefined
  const expertMode = normalizeBatchMode(expertBatch?.mode)
  const serviceMode = normalizeBatchMode(
    isPlainObject(serviceBatch) ? serviceBatch.mode : undefined,
  )
  const mode =
    expertMode ??
    (isPlainObject(serviceBatch) && serviceBatch.mode === 'disabled'
      ? 'recommended'
      : expertHasBatchPrompts(expert)
        ? 'custom'
        : (serviceMode ?? 'recommended'))
  const merged: Record<string, unknown> = {
    ...(isPlainObject(serviceBatch) ? serviceBatch : {}),
    ...(expertBatch ?? {}),
    mode,
  }
  if (mode === 'recommended') delete merged.maxEstimatedTokensPerRequest
  return merged
}

/**
 * 原版 `Vk()` @994631：专家 → 服务配置的投影（`null` / `undefined` 的键删除）。
 *
 * ```js
 * function Vk(e, t) {
 *   let r = gb(e, t),
 *       n = { env: e?.env, prompt: e?.prompt, /* …16 键… *\/, aiBatch: r }
 *   for (let a in n) n[a] == null && delete n[a]
 *   return n
 * }
 * ```
 *
 * @param expert 命中的专家（已套过 `env` 合并）
 * @param serviceBatch 服务级 `aiBatch`（`gb()` 的第二参）
 * @returns 只含**非空**投影键的对象（可直接 `Object.assign` 进服务配置）
 */
export function projectAssistantToServiceConfig(
  expert: AiAssistant,
  serviceBatch: unknown,
): Record<string, unknown> {
  const source = expert as unknown as Record<string, unknown>
  const projected: Record<string, unknown> = {}
  for (const key of PROJECTED_KEYS) {
    const value = source[key]
    if (value === null || value === undefined) continue
    projected[key] = value
  }
  const batch = mergeAssistantBatch(source, serviceBatch)
  if (batch !== undefined) projected.aiBatch = batch
  return projected
}

/**
 * 原版 `B6()` 中段的专家应用：`env` 合并 + 投影 + `Object.assign` 进服务配置。
 *
 * ```js
 * let d = { ...i.env || {}, ...u.env || {} }
 * Object.assign(i, Vk(db({ ...u, env: d }, u.langOverrides, r), i.aiBatch))
 * ```
 *
 * ⚠️ `env` 是**合并**（服务级 `env` 打底、专家级覆盖），其余投影键是**覆盖**。
 * `db()`（专家自身 `langOverrides`）本项目已有等价物 `applyLangOverrides`
 * ⇒ 由调用方在投影**之前**套用（见 background 接线）。
 *
 * @param serviceConfig 当前服务配置（会被浅拷贝，不原地改）
 * @param expert 命中的专家
 * @returns 新的服务配置
 */
export function applyAssistantToServiceConfig<T extends Record<string, unknown>>(
  serviceConfig: T,
  expert: AiAssistant,
): T {
  const next: Record<string, unknown> = { ...serviceConfig }
  const expertRecord = expert as unknown as Record<string, unknown>

  // `env` 合并：服务级打底、专家级覆盖。
  const mergedEnv = {
    ...(isPlainObject(serviceConfig.env) ? serviceConfig.env : {}),
    ...(isPlainObject(expertRecord.env) ? expertRecord.env : {}),
  }
  const projected = projectAssistantToServiceConfig(
    { ...expert, env: mergedEnv } as AiAssistant,
    serviceConfig.aiBatch,
  )
  Object.assign(next, projected)
  return next as T
}

/**
 * 专家 + 服务级批量配置 ⇒ **抽屉展示用的有效批量配置**
 * （原版 `options_v2.js` @991825，返回的是合并后的 `aiBatch` 对象）。
 *
 * 逐条语义（行号 = 原版 `options_v2.js` 偏移）：
 * - @991825：专家自带模式 >（服务模式为 `disabled` ⇒ `recommended`；专家含批量
 *   提示词 ⇒ `custom`）> 服务模式 > `recommended`；合并顺序 `{...服务级, ...专家级}`。
 * - 自定义专家（`custom === true`）**没写模式、没写 `aiBatch.taskSystemPrompt` /
 *   `userPrompt`、但根上带传统提示词** ⇒ 先补 `mode: "custom"`（@991825 的第一分支）；
 *   否则服务有模式而专家没有 ⇒ 先继承服务模式（第二分支）。
 * - 合并后若专家没写任务系统提示词、而服务级有 ⇒ 用服务级的（@991825 末尾）。
 * - `protocolSystemPrompt`：服务级有则覆盖，**没有则从结果里删掉**（@991825 最后两行）。
 *
 * ⚠️ 原版在 `recommended` 模式下会先剔除专家根上的两个「每批段数」键再合并一次
 * （@991825 的 `d` 分支）—— 合并函数只读 `aiBatch` 与批量提示词键，剔除这两个键
 * 对结果**无影响**（可验证的恒等），故此处不重复实现。
 *
 * @param assistant 专家（读 `aiBatch` / `custom` / 四个传统提示词键）
 * @param serviceBatch 服务级 `aiBatch`
 */
export function resolveAssistantBatch(
  assistant: Record<string, unknown>,
  serviceBatch: unknown,
): Record<string, unknown> {
  const own = isPlainObject(assistant.aiBatch) ? assistant.aiBatch : undefined
  const ownMode = normalizeBatchMode(own?.mode)
  const service = isPlainObject(serviceBatch) ? serviceBatch : undefined
  const serviceMode = normalizeBatchMode(service?.mode)
  const hasLegacyPrompts = [
    'prompt',
    'systemPrompt',
    'multiplePrompt',
    'multipleSystemPrompt',
  ].some(
    (key) => typeof assistant[key] === 'string' && (assistant[key] as string).trim().length > 0,
  )
  const hasOwnBatchPrompts =
    own !== undefined &&
    (Object.hasOwn(own, 'taskSystemPrompt') || Object.hasOwn(own, 'userPrompt'))

  let source = assistant
  if (assistant.custom === true && !ownMode && !hasOwnBatchPrompts && hasLegacyPrompts) {
    source = { ...assistant, aiBatch: { ...(own ?? {}), mode: 'custom' } }
  } else if (serviceMode && !ownMode) {
    source = { ...assistant, aiBatch: { ...(own ?? {}), mode: serviceMode } }
  }

  const resolved: Record<string, unknown> = { ...(mergeAssistantBatch(source, serviceBatch) ?? {}) }
  const ownTaskPrompt = resolved.taskSystemPrompt
  const serviceTaskPrompt = service?.taskSystemPrompt
  if (
    !(typeof ownTaskPrompt === 'string' && ownTaskPrompt.trim()) &&
    typeof serviceTaskPrompt === 'string' &&
    serviceTaskPrompt.trim()
  ) {
    resolved.taskSystemPrompt = serviceTaskPrompt
  }
  if (service?.protocolSystemPrompt !== undefined) {
    resolved.protocolSystemPrompt = service.protocolSystemPrompt
  } else {
    delete resolved.protocolSystemPrompt
  }
  return resolved
}
