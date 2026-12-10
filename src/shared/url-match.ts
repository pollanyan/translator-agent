/**
 * 纯 URL 模式匹配（**无 DOM 依赖**，background / content / options 三套上下文共用）。
 *
 * 本模块是 `src/shared/url-pattern.ts` 的**纯函数部分**（原版 `dy()` / `gt()`）。
 * 拆出来的原因：Service Worker 的 tsconfig 只有 `ES2022 + WebWorker` lib
 * （`tsconfig.worker.json`），而 `url-pattern.ts` 里的选择器判定用 `Document`
 * ⇒ background 无法 import 它。AI 专家的站点匹配（`matches` / `excludeMatches`）
 * 只需要 URL 判定 ⇒ 走本模块。
 *
 * 证据与算法说明见 `url-pattern.ts` 文件头（原版 `dy(e, t)` 的逐字判定顺序）。
 * ⚠️ **不要在这里加 DOM 依赖** —— 加了就回到「worker 不能 import」的坑。
 */

/** 原版 `dz`（`UG`）：`*` 的占位符。 */
const WILDCARD_PLACEHOLDER = 'immersive-translate-wildcard-placeholder.com'

/** 原版 `uz`（`BG`）：全匹配模式。 */
const MATCH_ALL_PATTERNS = ['*://*/*', '*', '*://*']

/** 模式列表（`matches` / `excludeMatches`）的形状。 */
export type UrlPatternList = readonly string[] | string | undefined

/** 把模式列表规整成数组（原版：`!Array.isArray(t) ? [t] : t`）。 */
export function toPatternList(patterns: UrlPatternList): string[] {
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
