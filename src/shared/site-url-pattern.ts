/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * 「总是翻译此网站 / 从不翻译此网站」的**网址模式**语义
 * （原版顶层配置 `translationUrlPattern`，运行时默认见
 * `recovery-v1.34.4-unpack/wakaru-unpack/content_main/MG.js:57-60`：
 * `{ matches: [], excludeMatches: [] }`）。
 *
 * 原版逐字证据（`recovery-v1.34.4-unpack/wakaru-unpack/`）：
 *
 * - **判定「当前站点是否设为总是翻译」**
 *   - popup `hk()`（`popup-entry-auto/popup.js:82142-82147`）：
 *     `return st(currentUrl, translationUrlPattern.matches) && !st(currentUrl, translationUrlPattern.excludeMatches);`
 *   - 内容脚本 `u1e()`（`content_main/entry.js:48792-48797`）：同款。
 * - **判定「从不翻译」**（内容脚本 `Dot()`，`content_main/entry.js:64377-64378`）：
 *   `isAlwaysTranslateDomain = !!translationUrlPattern.matches.find(c => gt(currentUrl, c))`
 *   `isNeverTranslateDomain  = !!translationUrlPattern.excludeMatches.find(c => gt(currentUrl, c))`
 * - **自动翻译的最终语义**（`content_main/entry.js:111725-111744` `ppt()` +
 *   `111701-111724` `mpt()`）：
 *   - `ppt()` 末项 `e.isTranslateUrl` = `dh(url, translationUrlPattern)`
 *     （`content_main/mK_2.js:18516-18531`）⇒ 命中 `matches` 且未命中
 *     `excludeMatches` ⇒ **自动翻译**；
 *   - `mpt()` 末行 `if (r && gt(e.url, e.config.translationUrlPattern.excludeMatches)) r = false;`
 *     ⇒ 命中 `excludeMatches` ⇒ **关闭自动翻译**（只关自动，**不拦手动翻译**）。
 * - **写入**（popup `H(he)`，`popup-entry-auto/popup.js:93838-93852`）：
 *   - always：`excludeMatches = Bm(currentUrl, excludeMatches)`、
 *     `matches = ca(hostname, matches)`；
 *   - never：`matches = Bm(currentUrl, matches)`、
 *     `excludeMatches = ca(hostname, excludeMatches)`；
 *   - 跟随全局：两边都 `Bm(currentUrl, …)`。
 *   - `Bm()`（`popup.js:94096-94105`）= `list.filter(n => !st(currentUrl, n))`
 *     （**按当前网址**删，不是按 hostname 删）；
 *   - `ca()`（`popup.js:8390-8400`）= `Array.from(new Set([...list, hostname]))`。
 */

import { findMatchingUrlPattern, matchUrlPattern } from './url-pattern.ts'

/** `translationUrlPattern` 的两个列表（去重、字符串化）。 */
export interface UrlPatternLists {
  matches: string[]
  excludeMatches: string[]
}

/** 站点三态（对齐 popup 抽屉「当前网站翻译设置」）。 */
export type SiteUrlPatternMode = 'always' | 'never' | 'default'

function toList(value: unknown): string[] {
  if (typeof value === 'string') return value ? [value] : []
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string' && item.length > 0)
}

/** 把任意形状的 `translationUrlPattern` 规整成两个字符串列表。 */
export function normalizeUrlPatternLists(pattern: unknown): UrlPatternLists {
  const source = (pattern ?? {}) as { matches?: unknown; excludeMatches?: unknown }
  return {
    matches: toList(source.matches),
    excludeMatches: toList(source.excludeMatches),
  }
}

/**
 * 当前网址是否命中「总是翻译」列表、且**未**命中「从不翻译」列表。
 *
 * 对齐原版 `hk()` / `u1e()`。
 */
export function isAlwaysTranslateUrl(url: string, pattern: unknown): boolean {
  if (!url || !/^https?:/.test(url)) return false
  const lists = normalizeUrlPatternLists(pattern)
  return matchUrlPattern(url, lists.matches) && !matchUrlPattern(url, lists.excludeMatches)
}

/**
 * 当前网址是否命中「从不翻译」列表。
 *
 * 对齐原版 `Dot()` 的 `isNeverTranslateDomain`
 * （`content_main/entry.js:64378`）。
 */
export function isNeverTranslateUrl(url: string, pattern: unknown): boolean {
  if (!url || !/^https?:/.test(url)) return false
  const lists = normalizeUrlPatternLists(pattern)
  return lists.excludeMatches.some((entry) => matchUrlPattern(url, [entry]))
}

/**
 * 按站点三态算出新的 `translationUrlPattern` 列表。
 *
 * 对齐原版 popup `H(he)`（`popup-entry-auto/popup.js:93838-93852`）：
 * always ⇒ hostname 进 `matches`、并把命中当前网址的条目从 `excludeMatches` 剔除；
 * never ⇒ hostname 进 `excludeMatches`、并把命中当前网址的条目从 `matches` 剔除；
 * 跟随全局 ⇒ 两边都把命中当前网址的条目剔除。
 */
export function applySiteUrlPatternMode(
  current: unknown,
  url: string,
  mode: SiteUrlPatternMode,
): UrlPatternLists {
  const lists = normalizeUrlPatternLists(current)
  const hostname = (() => {
    try {
      return new URL(url).hostname
    } catch {
      return ''
    }
  })()
  // 原版 `Bm(currentUrl, list)`：按**当前网址**剔除命中项。
  const removeMatching = (list: string[]): string[] =>
    list.filter((entry) => !matchUrlPattern(url, [entry]))
  // 原版 `ca(hostname, list)`：去重追加。
  const appendHostname = (list: string[]): string[] =>
    hostname ? Array.from(new Set([...list, hostname])) : list

  if (mode === 'always') {
    return {
      matches: appendHostname(removeMatching(lists.matches)),
      excludeMatches: removeMatching(lists.excludeMatches),
    }
  }
  if (mode === 'never') {
    return {
      matches: removeMatching(lists.matches),
      excludeMatches: appendHostname(removeMatching(lists.excludeMatches)),
    }
  }
  return {
    matches: removeMatching(lists.matches),
    excludeMatches: removeMatching(lists.excludeMatches),
  }
}

/**
 * 按网址覆写**源语言**的配置形状（原版顶层 `sourceLanguageUrlPattern`）：
 * `{ [语言码]: { matches: string[] } }`。
 */
export interface SourceLanguageUrlPattern {
  readonly [language: string]: { readonly matches?: readonly string[] } | undefined
}

/**
 * 当前网址命中的**强制源语言**（原版 `Lr()`，`content_main/mK_2.js:18377-18394`）。
 *
 * 原版逐字：
 * ```js
 * let L = Object.keys(sourceLanguageUrlPattern);
 * let O = {};
 * for (let re of L) {
 *     let le = sourceLanguageUrlPattern[re];
 *     if (le && le.matches) {
 *         for (let ge of le.matches) { O[ge] = re; }
 *     }
 * }
 * let _ = Object.keys(O);
 * let U = dy(url, _);
 * if (U) { o = O[U] ?? "auto"; }
 * ```
 * ⇒ 把各语言的 `matches` 汇总成「模式 → 语言码」映射，再取**第一个命中的模式**。
 * 未命中 ⇒ `"auto"`（表示「不强制」，由页面语言检测决定）。
 */
export function resolveSourceLanguageForUrl(
  url: string,
  pattern: SourceLanguageUrlPattern | undefined,
): string {
  if (!url || !/^https?:/.test(url)) return 'auto'
  const map = new Map<string, string>()
  for (const [language, entry] of Object.entries(pattern ?? {})) {
    const matches = entry?.matches
    if (!Array.isArray(matches)) continue
    for (const item of matches) {
      if (typeof item === 'string' && item) map.set(item, language)
    }
  }
  if (map.size === 0) return 'auto'
  const hit = findMatchingUrlPattern(url, [...map.keys()])
  return hit ? (map.get(hit) ?? 'auto') : 'auto'
}

/**
 * 按网址覆写**翻译模式**（原版顶层 `translationModeUrlPattern`）。
 *
 * 原版 `See()`（`content_main/mK_2.js:11253-11271`）：
 * ```js
 * let o = e.config.translationModeUrlPattern?.dualMatches?.find((s) => gt(e.url, s));
 * if (e.config.translationModeUrlPattern?.translationMatches?.find((s) => gt(e.url, s))) {
 *     return "translation";
 * }
 * if (o) { return "dual"; }
 * ```
 * ⇒ **`translationMatches` 优先于 `dualMatches`**；都没命中 ⇒ 返回 `null`
 * （调用方保留用户设定的模式）。
 */
export function resolveTranslationModeForUrl(
  url: string,
  pattern:
    | {
        readonly dualMatches?: readonly string[]
        readonly translationMatches?: readonly string[]
      }
    | undefined,
  current: 'dual' | 'translation',
): 'dual' | 'translation' {
  if (!url || !/^https?:/.test(url)) return current
  const translation = (pattern?.translationMatches ?? []).some((entry) =>
    matchUrlPattern(url, [entry]),
  )
  if (translation) return 'translation'
  const dual = (pattern?.dualMatches ?? []).some((entry) => matchUrlPattern(url, [entry]))
  if (dual) return 'dual'
  return current
}

/**
 * 按**语言**覆写翻译模式（原版顶层 `translationModeLanguagePattern`）。
 *
 * 原版逐字（`recovery-v1.35.4-unpack/wakaru-unpack/content_main/Tte_2.js:8668-8700`）：
 * ```js
 * export function Hoe(e, t) {
 *     let n = t;                                             // t = 页面源语言
 *     let r = e.config.translationModeLanguagePattern?.dualMatches?.find((s) => s == n);
 *     let i = VGe(e).find((s) => s == n);                    // translationMatches + 语言对
 *     let o = e.config.translationModeUrlPattern?.dualMatches?.find((s) => st(e.url, s));
 *     if (e.config.translationModeUrlPattern?.translationMatches?.find((s) => st(e.url, s))) {
 *         return "translation";
 *     }
 *     if (o) { return "dual"; }
 *     if (i) { return "translation"; }
 *     if (r) { return "dual"; }
 *     return null;
 * }
 * function VGe(e) {
 *     let { translationLanguagePairs, translationMatches } = e.config.translationModeLanguagePattern;
 *     let { targetLanguage } = e;
 *     let i = translationLanguagePairs
 *         .map((o) => o.split(":"))
 *         .filter(([o, a]) => targetLanguage == a)
 *         .map(([o]) => o);
 *     return [...new Set([...translationMatches, ...i])];
 * }
 * ```
 * ⇒ **网址规则优先于语言规则**；网址的 `translation` 又优先于网址的 `dual`。
 *
 * `VGe()` 的语言对部分：`translationLanguagePairs` 形如 `"zh-CN:zh-TW"`，
 * 当**目标语言**等于冒号右侧时，把左侧（源语言）也纳入「仅译文」名单。
 */
export function resolveTranslationModeForLanguage(
  sourceLanguage: string,
  pattern:
    | {
        readonly dualMatches?: readonly string[]
        readonly translationMatches?: readonly string[]
      }
    | undefined,
  languagePairs: readonly string[] | undefined,
  targetLanguage: string,
): 'dual' | 'translation' | null {
  if (!sourceLanguage || sourceLanguage === 'auto') return null
  const pairSources = (languagePairs ?? [])
    .map((entry) => entry.split(':'))
    .filter((pair) => pair.length === 2 && pair[1] === targetLanguage)
    .map((pair) => pair[0])
  const translationNames = new Set([...(pattern?.translationMatches ?? []), ...pairSources])
  if (translationNames.has(sourceLanguage)) return 'translation'
  if ((pattern?.dualMatches ?? []).includes(sourceLanguage)) return 'dual'
  return null
}

/**
 * 完整的翻译模式覆写判定（原版 `Hoe()`，`Tte_2.js:8668-8685`）。
 *
 * 优先级（与原版逐字一致）：
 * 1. 网址 `translationMatches` ⇒ `"translation"`；
 * 2. 网址 `dualMatches` ⇒ `"dual"`；
 * 3. 语言 `translationMatches`（含语言对推导）⇒ `"translation"`；
 * 4. 语言 `dualMatches` ⇒ `"dual"`；
 * 5. 都没命中 ⇒ `null`（保留用户设定的模式）。
 */
export function resolveTranslationMode(
  url: string,
  sourceLanguage: string,
  urlPattern:
    | {
        readonly dualMatches?: readonly string[]
        readonly translationMatches?: readonly string[]
      }
    | undefined,
  languagePattern:
    | {
        readonly dualMatches?: readonly string[]
        readonly translationMatches?: readonly string[]
      }
    | undefined,
  languagePairs: readonly string[] | undefined,
  targetLanguage: string,
): 'dual' | 'translation' | null {
  if (url && /^https?:/.test(url)) {
    const translation = (urlPattern?.translationMatches ?? []).some((entry) =>
      matchUrlPattern(url, [entry]),
    )
    if (translation) return 'translation'
    const dual = (urlPattern?.dualMatches ?? []).some((entry) => matchUrlPattern(url, [entry]))
    if (dual) return 'dual'
  }
  return resolveTranslationModeForLanguage(
    sourceLanguage,
    languagePattern,
    languagePairs,
    targetLanguage,
  )
}
