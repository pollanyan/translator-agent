/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * 逐段同语言判定（复刻原版 `s2()`，`recovery-v1.34.4-functions/deobfuscated/content_main/all-functions.js:10277`）。
 *
 * ## 原版逐字（节选）
 * ```js
 * let h = r.excludeLanguages || [], b = RS();          // b = 用户指定源语言（client）
 * if (r.isDetectParagraphLanguage) b = "auto";
 * let p = await o({ text: c, minLength: 15, ... });     // p = 逐段检测到的语言
 * let y = p;
 * b !== "auto" && (y = p.startsWith("zh") ? p : b);      // ← client 语言特判
 * Yr(y, f, { ignoreZhCNandZhTW: r.ignoreZhCNandZhTW }) ||
 *   (h.length > 0 && h.some(S => Yr(y, S, { ignoreZhCNandZhTW: r.ignoreZhCNandZhTW })))
 *   ? (complete(m, t, ""), null)                        // 命中 ⇒ 该段不翻译
 *   : (complete(m, t, u || s || ""), t)
 * ```
 *
 * ## 两个判据
 * 1. **同语言跳过**：比较用的语言 `y` 与目标语言相同 ⇒ 该段不翻译（请求级）。
 * 2. **排除语言跳过**：`y` 命中 `excludeLanguages`
 *    （原版来自 `translationLanguagePattern.excludeMatches`，`bO()` @10196 传入）⇒ 该段不翻译。
 *
 * ## client 语言特判的含义
 * 用户**显式指定**源语言（`requestFrom !== 'auto'`）且该段**不是中文**时，
 * 比较用的语言改用 **client 语言**（用户指定的源语言）而不是检测结果 ——
 * 检测不出来（`'auto'`）的短段也走这条路。
 * ⇒ 典型效果：源语言 = 目标语言时，未能识别的段落**不会**被无意义地送去翻译。
 */
import { isSameTargetLang } from '../shared/lang.ts'

/** 求原版的比较语言 `y`（client 语言特判）。 */
export function resolveSameLangCheckLang(detected: string, requestFrom: string): string {
  // 原版：`b !== "auto" && (y = p.startsWith("zh") ? p : b)`
  if (requestFrom !== 'auto' && !detected.startsWith('zh')) return requestFrom
  return detected
}

/** 该段是否应当**不翻译**（同语言 或 命中排除语言）。 */
export function shouldSkipSegment(params: {
  /** 逐段检测到的语言（`auto` = 检测不出来） */
  detected: string
  /** 用户指定的源语言；`'auto'` = 未指定（逐段检测） */
  requestFrom: string
  /** 目标语言 */
  targetLanguage: string
  /** `ignoreZhCNandZhTW`（zh-* 之间也算同语言） */
  ignoreZhCNandZhTW: boolean
  /** 永不翻译的语言（原版 `translationLanguagePattern.excludeMatches`） */
  excludedLanguages: readonly string[]
}): boolean {
  const lang = resolveSameLangCheckLang(params.detected, params.requestFrom)
  const options = { ignoreZhCNandZhTW: params.ignoreZhCNandZhTW }
  if (isSameTargetLang(lang, params.targetLanguage, options)) return true
  return params.excludedLanguages.some((excluded) => isSameTargetLang(lang, excluded, options))
}
