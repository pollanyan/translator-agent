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
>          : !!(i && i.length > 0 && QC(i));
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
 */

/** 原版 `dz`（`UG`）：`*` 的占位符。 */
const WILDCARD_PLACEHOLDER = 'immersive-translate-wildcard-placeholder.com'

/** 原版 `uz`（`BG`）：全匹配模式。 */
const MATCH_ALL_PATTERNS = ['*://*/*', '*', '*://*']

/** 模式列表（`matches` / `excludeMatches`）的形状。 */
export type UrlPatternList = readonly string[] | string | undefined

/** 把模式列表规整成数组（原版：`!Array.isArray(t) ? [t] : t`）。 */
function toPatternList(patterns: UrlPatternList): string[] {
  if (!patterns) return []
  return typeof patterns === 'string' ? [patterns] : [...patterns]
}

/** 原版 `s8e(e, t)`：整 URL 逐项比对（protocol / host / path / port）。 */
function sameUrl(a: string, b: string): boolean {
  try {
    const ua = new URL(a)
    const ub = new URL(b)
    return (
      ua.hostname === ub.hostname &&
      ua.pathname === ub.pathname &&
      ua.protocol === ub.protocol &&
      ua.port === ub.port
    )
  } catch {
    return false
  }
}

/** 原版 `a8e(e, t, n)` / `eve()`：按 scheme / host / path 拼正则。 */
function buildPatternRegex(scheme: string, host: string, path: string): RegExp {
  let r = '^'
  if (scheme === '*:') r += '(http:|https:|file:)'
  else r += scheme
  r += '//'
  if (host) {
    if (scheme === 'file:') {
      // 原版：`e === "file:" || (...)` ⇒ file: 方案**跳过** host 部分
    } else if (host === '*') {
      r += '[^/]+?'
    } else {
      let h = host
      if (/^\*\./.test(h)) {
        r += '[^/]*?'
        h = h.substring(1)
      }
      r += h.replace(/\./g, '\\.').replace(/\*/g, '[^/]*')
    }
  }
  if (path) {
    if (path === '*' || path === '/*') r += '(/.*)?'
    else if (path.includes('*')) {
      r += path.replace(/\*/g, '.*?')
      r += '/?'
    } else {
      r += path.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&')
      r += '/?'
    }
  }
  r += '$'
  return new RegExp(r)
}

/**
 * 原版 `dy(e, t)`：返回**命中的模式**或 `null`。
 *
 * 判定顺序（原版逐字）：
 * 1. 模式列表为空 ⇒ `null`；
 * 2. 列表含全匹配模式（`*://*` 追加 `/*` / 单独的 `*` / `*://*`）⇒ 命中；
 * 3. 逐模式：
 *    - 模式 === 主机名 ⇒ 命中；
 *    - 含 `://` 且不含 `*` ⇒ 按 URL 解析后比主机名(+端口)，
 *      路径非根则整 URL 逐项比对；
 *    - 否则（裸主机名 / 含 `*`）⇒ 把 `*` 换成占位符后解析成 URL，
 *      再用 scheme/host/path 拼正则去测原始 URL。
 */
export function findMatchingUrlPattern(url: string, patterns: UrlPatternList): string | null {
  try {
    const list = toPatternList(patterns)
    if (list.length === 0) return null
    if (list.some((s) => MATCH_ALL_PATTERNS.includes(s))) return url

    const parsed = new URL(url)
    parsed.hash = ''
    parsed.search = ''
    const href = parsed.href
    const hostname = parsed.hostname
    const port = parsed.port

    for (const pattern of list) {
      if (!pattern) continue
      if (pattern === hostname) return pattern
      if (MATCH_ALL_PATTERNS.includes(pattern)) return pattern

      if (!pattern.includes('*') && pattern.includes('://')) {
        try {
          const u = new URL(pattern)
          if (u.pathname === '/' && !pattern.endsWith('/')) {
            const hostMatch = u.hostname === hostname
            const portMatch = u.port === port
            const matched = u.port ? hostMatch && portMatch : hostMatch
            if (matched) return pattern
            continue
          }
          if (sameUrl(href, pattern)) return pattern
          continue
        } catch {
          continue
        }
      }

      // 通配分支
      const raw = pattern
      let scheme: string
      let target = pattern
      if (target.includes('://')) {
        const parts = target.split('://')
        scheme = parts[0]
        if (scheme === '*' && parts.length > 1) {
          scheme = '*'
          target = `https://${parts[1]}`
        }
      } else {
        scheme = '*'
        target = `https://${target}`
      }
      let m: URL
      try {
        m = new URL(target.replace(/\*/g, WILDCARD_PLACEHOLDER))
      } catch {
        continue
      }
      const host = m.host.replaceAll(WILDCARD_PLACEHOLDER, '*')
      let path = m.pathname.replaceAll(WILDCARD_PLACEHOLDER, '*')
      if (path === '/' && !raw.replace('://', '').includes('/')) path = '/*'
      const regex = buildPatternRegex(`${scheme}:`, host, path)
      if (regex.test(url)) return pattern
    }
    return null
  } catch {
    return null
  }
}

/** 原版 `gt(e, t)`：`dy(e, t) !== null`。 */
export function matchUrlPattern(url: string, patterns: UrlPatternList): boolean {
  return findMatchingUrlPattern(url, patterns) !== null
}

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
