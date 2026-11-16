/**
 * 页面级语言投票（批 3 · 原版 `Sge()` / `tYe()` / `v9()` / `QV()`）。
 *
 * 本项目此前只有**逐段**语言投票（`language-vote.ts` 的 `tNe()`），
 * 页面级只取 `<html lang>`（`source-language.ts` 的 `pageLanguage()`）。
 * 原版的**页面级语言**（`mZ`）是两路来源加权投票：
 * - ① `QV()` = `<html lang>` 经 `We()` 归一；
 * - ② `v9()` = **正文容器**（`bodyRule.bodySelector`）文本的 `Tt()` 检测；
 * - 按 `pageLangDetectWeight` 加权、`tYe()` 取最大。
 *
 * ⚠️ **为什么重要**：`xr()` = `_S !== "auto" ? _S : mZ`
 * （`mK_2.js:2869`）—— 用户没指定源语言时，**逐段投票的第三候选**
 * 用的是 `mZ`（`Sge()` 的结果），**不是** `<html lang>`。
 * 同语言 toast（`entry.js:24948`）、标题翻译的 `guessLanguage()` 兜底
 * 同样吃 `xr()` ⇒ 这些地方此前都用错了输入。
 *
 * 出处：
 * - `Sge()` — `recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js:25988-26026`
 * - `tYe()` — `entry.js:26030-26049`
 * - `v9()`  — `entry.js:16071-16083`
 * - `QV()` / `We()` — `content_main/jV.js:326-371`
 * - `xr()` / `pZ()` — `content_main/mK_2.js:2862-2875`
 *
 * 实施记录见 `docs/process/ALIGNMENT-ORIGINAL.md` F-054。
 */

import { GOOGLE_LANG_MAP } from '../shared/lang.ts'
import { detectLocalLanguages } from './source-language.ts'

/**
 * 原版 `We()`（`jV.js:326-364`）：语言码归一。
 *
 * ⚠️ 与本项目 `pageLanguage()` 的差别：
 * - 原版会查**支持语言表**（`ni`）⇒ 未识别的码（如 `gpe` 根西语）返回
 *   `auto`，而 `pageLanguage()` 返回 `gpe`（靠 `guessLanguage()` 再兜底）；
 * - 原版把 `iw` → `he`、`jv` → `jw`、`zh-hk` → `zh-HK` 等特例显式列出。
 */
export function normalizeLangCode(lang: string | null | undefined): string {
  if (typeof lang !== 'string') return 'auto'
  const lower = lang.toLowerCase()
  if (lower === 'und') return 'auto'
  if (lower === 'zh' || lower.startsWith('zh-hans')) return 'zh-CN'
  if (lower.startsWith('zh-hk')) return 'zh-HK'
  if (lower.startsWith('zh-hant') || lower.startsWith('zh-tw') || lower.startsWith('yue')) {
    return 'zh-TW'
  }
  if (lower.startsWith('zh-')) return 'zh-CN'
  if (lower === 'iw') return 'he'
  if (lower === 'jv') return 'jw'
  // 原版查 `ni`（支持语言表）⇒ 本项目用 `GOOGLE_LANG_MAP`（同一份清单）。
  if (GOOGLE_LANG_MAP[lower]) return GOOGLE_LANG_MAP[lower]
  if (lower.includes('-')) {
    const primary = lower.split('-')[0]
    return GOOGLE_LANG_MAP[primary] ?? 'auto'
  }
  return 'auto'
}

/**
 * 原版 `tYe()`（`entry.js:26030-26049`）：按权重 + 优先级投票。
 *
 * ```js
 * function tYe(e, t) {
 *     t.forEach((i)=>{ if (i && i != "auto") e[i] = (e[i] || 0) + 1; }); // 优先级 +1
 *     let n = t[0], r = 0;
 *     for (let i of t) { if (!i || i === "auto") continue;
 *                        let o = e[i] || 0; if (o > r) { n = i; r = o; } }
 *     Object.entries(e).forEach(([i, o])=>{ if (o > r) { n = i; r = o; } });
 *     return n;
 * }
 * ```
 *
 * ⚠️ **不可「优化」的细节**：
 * - 优先级 +1 **累加**进权重表（不是单独的一票）；
 * - 默认结果是 `order[0]`（body 语言），**严格大于**才替换 ⇒
 *   权重相等时**第一个候选胜出**；
 * - 最后还会遍历权重表的所有 key（可能来自别的来源），
 *   得分更高者胜出。
 */
export function votePageLanguage(scores: Record<string, number>, order: string[]): string {
  for (const lang of order) {
    if (lang && lang !== 'auto') {
      scores[lang] = (scores[lang] ?? 0) + 1
    }
  }
  let best = order[0] ?? 'auto'
  let bestScore = 0
  for (const lang of order) {
    if (!lang || lang === 'auto') continue
    const score = scores[lang] ?? 0
    if (score > bestScore) {
      best = lang
      bestScore = score
    }
  }
  for (const [lang, score] of Object.entries(scores)) {
    if (score > bestScore) {
      best = lang
      bestScore = score
    }
  }
  return best
}

/**
 * 原版 `isMonkey() || isSafari()`（`Sge()` 的顺序调整分支）。
 *
 * 两者都是**构建期环境变量**：
 * - `isMonkey()` = `env.IMMERSIVE_TRANSLATE_USERSCRIPT === "1"`（`$H.js:65`）；
 * - `isSafari()` = `env.IMMERSIVE_TRANSLATE_SAFARI === "1"` 或 manifest
 *   `_isSafari`（`$H.js:80`）。
 *
 * ⚠️ 本项目是 **Chromium 扩展**（Manifest V3 + `chrome.*`）⇒
 * 两者**恒 false**，该分支不可达。保留判定与分支语义（照抄），
 * 但**不伪造**一个永远为 true 的环境。
 */
export function isMonkeyOrSafari(): boolean {
  return false
}

/** 原版 `v9()`（`entry.js:16071-16083`）：正文容器的语言。 */
export async function detectBodyLanguage(options: {
  bodySelector?: string
  /** 逐段 `Tt()` 检测（本项目复用 `detectLocalLanguages`）。 */
  detectText: (texts: string[]) => Promise<string[]>
  doc: Document
}): Promise<string> {
  const selector = options.bodySelector || 'body'
  const node = options.doc.querySelector(selector) ?? options.doc.body
  // 原版 `Oee(n)` = `(innerText || textContent || "").trim()`
  const raw = (node as HTMLElement | null)?.innerText ?? node?.textContent ?? ''
  const text = (raw || '').trim()
  if (!text) return 'auto'
  const [lang] = await options.detectText([text])
  return lang ?? 'auto'
}

/**
 * 原版 `Sge()`（`entry.js:25988-26026`）：页面级语言投票。
 *
 * @returns 页面语言（对应原版写入 `mZ` 的值）
 */
export async function detectPageLanguage(options: {
  rule: {
    pageLangDetectWeight?: { html?: number; body?: number; tab?: number }
    bodyRule?: { bodySelector?: string }
  }
  settings: { sourceLanguage?: string | null }
  doc: Document
  /** 第三候选的页面语言（原版递归时的 `xr()`，首次调用时 `mZ` 未定 ⇒ auto） */
  fallbackPageLang: string
  /** 逐段 `Tt()` 检测；生产走 `detectLocalLanguages`，单测可注入桩。 */
  detectText?: (texts: string[]) => Promise<string[]>
}): Promise<string> {
  const { rule, settings, doc } = options
  const weights = rule.pageLangDetectWeight
  // ① `QV()` = `<html lang>` 经 `We()` 归一
  const htmlLang = normalizeLangCode(doc.documentElement?.getAttribute('lang'))
  // ② `v9()` = 正文容器文本的 `Tt()` 检测
  const bodyLang = await detectBodyLanguage({
    bodySelector: rule.bodyRule?.bodySelector,
    detectText:
      options.detectText ??
      ((texts) => detectLocalLanguages(texts, settings, options.fallbackPageLang)),
    doc,
  })
  // 原版：`if (i == "auto") return "auto"` —— 正文语言检测不出来 ⇒ 整体 auto
  if (bodyLang === 'auto') return 'auto'

  const scores: Record<string, number> = {}
  if (weights?.html) {
    scores[htmlLang] = (scores[htmlLang] ?? 0) + weights.html
  }
  if (weights?.body) {
    scores[bodyLang] = (scores[bodyLang] ?? 0) + weights.body
  }

  const order = [bodyLang, htmlLang] // 原版 `o = [i, r]`
  if (isMonkeyOrSafari()) {
    const lang = doc.querySelector('[lang]')?.getAttribute('lang') ?? ''
    if (!['en', 'zh'].includes(lang.split('-')[0])) {
      order[0] = htmlLang // 原版 `o = [r, i]`
      order[1] = bodyLang
    }
  }
  return votePageLanguage(scores, order)
}
