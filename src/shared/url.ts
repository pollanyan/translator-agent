/**
 * URL 工具。
 *
 * 证据：站点规则匹配算法见 docs/delivery/DESIGN.md §5.3；
 *       实现见 src/shared/schema/site-rules.ts 的 `matchUrl`。
 */

/** 判断 URL 是否可注入内容脚本（排除浏览器内部页）。 */
export function isInjectableUrl(url: string): boolean {
  if (!url) return false
  const blocked = [
    'chrome://',
    'chrome-extension://',
    'edge://',
    'about:',
    'devtools://',
    'view-source:',
    'https://chromewebstore.google.com',
    'https://microsoftedge.microsoft.com/addons',
  ]
  return !blocked.some((prefix) => url.startsWith(prefix))
}

/** 取 URL 的主机名。 */
export function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname
  } catch {
    const m = /^(?:[a-z]+:\/\/)?([^/:?#]+)/i.exec(url)
    return m?.[1] ?? ''
  }
}

/** 判断两个 URL 是否同源（协议 + 主机 + 端口）。 */
export function isSameOrigin(a: string, b: string): boolean {
  try {
    const ua = new URL(a)
    const ub = new URL(b)
    return ua.origin === ub.origin
  } catch {
    return false
  }
}

/** 取 URL 的 path（不含 query 与 hash）。 */
export function pathnameOf(url: string): string {
  try {
    return new URL(url).pathname
  } catch {
    return url
  }
}
