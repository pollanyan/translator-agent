/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * URL / 选择器 模式匹配（复刻原版 `dy()` 与 `dh()`）。
 *
 * ## 原版证据
 * - `dy(e, t)`：`recovery-v1.34.4-functions/deobfuscated/content_main/all-functions.js:673`
 *   （可读副本 `recovery-v1.34.4-unpack/wakaru-unpack/options/cG.js:655-740`）。
 *   返回**命中的模式**或 `null`。
 * - `dh(e, t)`：`all-functions.js:6290` ——
 *   ```js
 *   function dh(e, t) {
 *     if (!t) return false;
 *     let { matches: n, excludeMatches: r, selectorMatches: i, excludeSelectorMatches: o } = t;
 *     return r && r.length > 0 && gt(e, r) ? false
 *          : n && n.length > 0 && gt(e, n) ? true
 *          : o && o.length > 0 && QC(o) ? false
 *          : !!(i && i.length > 0 && QC(i));
 *   }
 *   ```
 *   （`gt(e, t) = dy(e, t) !== null`；`QC(e)` = `document.querySelector(e) !== null`，
 *   字符串或字符串数组都支持。）
 * - 常量（原版 `recovery-v1.34.4-unpack/wakaru-unpack/options/dr.js:14-19`）：
 *   `uz`（= `BG`）= 三项全匹配模式（`*://*` 追加 `/*`、单独的 `*`、`*://*`）；
 *   `dz`（= `UG`）= `"immersive-translate-wildcard-placeholder.com"`（`*` 的占位符，
 *   替换后 URL 才能被 `new URL()` 解析，再由 `cz()`/`FG()` 还原成 `*`）。
 * - 正则拼装 `a8e(e, t, n)`（`all-functions.js:679`）/ `eve()`（cG.js:744）：
 *   `e` = scheme（含冒号），`t` = host，`n` = path。
 *
 * ## 与本项目 `matchUrl()`（`src/shared/schema/site-rules.ts`）的关系
 * `matchUrl()` 是**站点规则**的匹配口径（DESIGN §5.3，801 条规则）；
 * 本模块是原版**语言 / URL 模式**的匹配口径（`dy()`），两者**不是同一套算法**，
 * 不混用。
 *
 * ## 分层（2026-12-10）
 * 纯 URL 判定（原版 `dy` / `gt`）已拆到 **`src/shared/url-match.ts`**（无 DOM 依赖，
 * 供 background / content / options 共用 —— Service Worker 的 tsconfig 没有 DOM lib）。
 * 本文件保留**选择器相关**函数（需 `Document`）并 re-export 纯函数，
 * 现有导入方（`content` / `popup` / `site-url-pattern`）零改动。
 */

import { matchUrlPattern, toPatternList, type UrlPatternList } from './url-match.ts'

export { findMatchingUrlPattern, matchUrlPattern, type UrlPatternList } from './url-match.ts'

/** 原版 `QC(e)`：选择器是否命中（支持字符串或字符串数组）。 */
export function hasSelectorMatch(selectors: UrlPatternList, doc?: Document | null): boolean {
  const list = toPatternList(selectors)
  if (list.length === 0) return false
  const target = doc ?? (typeof document !== 'undefined' ? document : null)
  if (!target) return false
  for (const selector of list) {
    try {
      if (target.querySelector(selector) !== null) return true
    } catch {
      // 非法选择器：原版 `document.querySelector` 会抛错；这里跳过（安全偏离）
    }
  }
  return false
}

/** 原版 `translationParagraphLanguagePattern` 的形状。 */
export interface UrlAndSelectorPattern {
  matches?: string[]
  excludeMatches?: string[]
  selectorMatches?: string[]
  selectorExcludeMatches?: string[]
}

/**
 * 原版 `dh(e, t)`：URL 模式 + 选择器模式的组合判定。
 *
 * 判定顺序（原版逐字）：excludeMatches(URL) → matches(URL) → excludeSelectorMatches(DOM) → selectorMatches(DOM)。
 */
export function matchUrlAndSelectorPattern(
  url: string,
  pattern: UrlAndSelectorPattern | undefined | null,
  doc?: Document | null,
): boolean {
  if (!pattern) return false
  const excludeMatches = pattern.excludeMatches ?? []
  const matches = pattern.matches ?? []
  const selectorExcludeMatches = pattern.selectorExcludeMatches ?? []
  const selectorMatches = pattern.selectorMatches ?? []
  if (excludeMatches.length > 0 && matchUrlPattern(url, excludeMatches)) return false
  if (matches.length > 0 && matchUrlPattern(url, matches)) return true
  if (selectorExcludeMatches.length > 0 && hasSelectorMatch(selectorExcludeMatches, doc))
    return false
  return selectorMatches.length > 0 && hasSelectorMatch(selectorMatches, doc)
}
