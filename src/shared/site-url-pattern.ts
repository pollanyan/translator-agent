/**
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

import { matchUrlPattern } from './url-pattern.ts'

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
