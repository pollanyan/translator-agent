/**
 * AI 批量翻译策略（原版 v1.36.5 `generalRule.aiBatchPolicy`）。
 *
 * 证据：`recovery-v1.36.5-unpack/original-1365/default_config.json` →
 * `generalRule.aiBatchPolicy`；原版归一化函数 `Vw()` / `yj()`：
 * ```js
 * function Vw(e){
 *   let t=Number(e?.sameTextMinCharacters);
 *   return {
 *     sameTextFallback: e?.sameTextFallback === true,
 *     sameTextMinCharacters: Number.isFinite(t) && t >= 1 ? Math.floor(t) : 4,
 *     sameTextIgnoredLanguagePairs: Array.isArray(e?.sameTextIgnoredLanguagePairs)
 *       ? e.sameTextIgnoredLanguagePairs.filter(n => typeof n === "string")
 *       : [],
 *   }
 * }
 * ```
 *
 * `enableArticleTerminology` 在归一化函数里不出现 —— 原版直接以
 * `e.rule.aiBatchPolicy?.enableArticleTerminology === true` 判定。
 * 本项目把它并入本结构，供 AI 批量协议层读取（见 ALIGNMENT D-239）。
 */

import { isSameTargetLang } from './lang.ts'

/** 原版 `sameTextMinCharacters` 兜底值（`Nfe()` 的 `?? 4`）。 */
export const AI_BATCH_SAME_TEXT_DEFAULT_MIN_CHARACTERS = 4

/** 原版出厂 `sameTextIgnoredLanguagePairs`。 */
export const AI_BATCH_SAME_TEXT_DEFAULT_IGNORED_LANGUAGE_PAIRS: readonly string[] = Object.freeze([
  'en2auto',
  'zh-CN2zh-TW',
  'zh-TW2zh-CN',
])

/** 归一化后的 AI 批量策略。 */
export interface AiBatchPolicy {
  sameTextFallback: boolean
  sameTextMinCharacters: number
  sameTextIgnoredLanguagePairs: string[]
  enableArticleTerminology: boolean
}

/**
 * 归一化 `generalRule.aiBatchPolicy`（对齐原版 `Vw()` / `yj()`）。
 *
 * `sameTextIgnoredLanguagePairs` 缺省（undefined/非数组）时给出厂默认数组：
 * 原版 `Vw()` 对 undefined 返回 `[]`，但正常链路里 zod schema 已先补齐出厂默认；
 * 这里直接兜底可避免漏传数组时把默认豁免语言对（如 `zh-CN2zh-TW`）丢掉。
 */
export function normalizeAiBatchPolicy(input: unknown): AiBatchPolicy {
  const record = input && typeof input === 'object' ? (input as Record<string, unknown>) : undefined
  const rawMin = Number(record?.sameTextMinCharacters)
  return {
    sameTextFallback: record?.sameTextFallback === true,
    sameTextMinCharacters:
      Number.isFinite(rawMin) && rawMin >= 1
        ? Math.floor(rawMin)
        : AI_BATCH_SAME_TEXT_DEFAULT_MIN_CHARACTERS,
    sameTextIgnoredLanguagePairs: Array.isArray(record?.sameTextIgnoredLanguagePairs)
      ? record.sameTextIgnoredLanguagePairs.filter(
          (item): item is string => typeof item === 'string',
        )
      : [...AI_BATCH_SAME_TEXT_DEFAULT_IGNORED_LANGUAGE_PAIRS],
    enableArticleTerminology: record?.enableArticleTerminology === true,
  }
}

/**
 * 原版 `Sbt()` / `Ofe()` + `Fg()`：语言对是否豁免同文检测。
 *
 * - 同语言（按原版 `Or()` 归一后的语言码相同）⇒ 豁免；
 * - 或命中 `sameTextIgnoredLanguagePairs` 的 `${from}2${to}`（原始码拼接，
 *   原版就是直接 `r.includes(`${t}2${n}`)`）。
 */
export function isSameTextIgnoredLanguagePair(
  policy: Pick<AiBatchPolicy, 'sameTextIgnoredLanguagePairs'>,
  from: string,
  to: string,
): boolean {
  // 原版 `Fg(from, to, { ignoreZhCNandZhTW: false })`：仅归一码相同才算同语言。
  if (isSameTargetLang(from, to, { ignoreZhCNandZhTW: false })) return true
  return policy.sameTextIgnoredLanguagePairs.includes(`${from}2${to}`)
}

/**
 * 本次请求是否启用「同文回退」判定（原版 `Bfe()`）：
 * `sameTextFallback === true && !ignoredPair(from, to)`。
 */
export function isSameTextFallbackActive(
  policy: Pick<AiBatchPolicy, 'sameTextFallback' | 'sameTextIgnoredLanguagePairs'>,
  from: string,
  to: string,
): boolean {
  return policy.sameTextFallback === true && !isSameTextIgnoredLanguagePair(policy, from, to)
}

/**
 * 原版 `Pie()` + 校验器 `Die()` 的同文判定：
 * 去首尾空白后转小写相等，且原文长度 ≥ `minCharacters`。
 *
 * `minCharacters === undefined` ⇒ 不启用同文检测（恒 false）。
 */
export function isSameTextResult(
  source: string,
  translation: string,
  minCharacters: number | undefined,
): boolean {
  if (minCharacters === undefined) return false
  const sourceTrimmed = source.trim()
  if (sourceTrimmed.length < minCharacters) return false
  return sourceTrimmed.toLocaleLowerCase() === translation.trim().toLocaleLowerCase()
}
