/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * 文本工具：HTML 实体反转义、计数、空白处理。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/DP.js（Google 响应解析）
 *       —— 实体反转义链必须逐字照搬，否则对比测试的「措辞差异」会虚高。
 * 参见 docs/delivery/DESIGN.md §4.2。
 */

/**
 * Google 翻译响应的实体反转义。
 *
 * 证据：EP.js 的 `translateList`：
 * ```js
 * .map((u)=>u.replace(/％3C/ig, "&lt;").replace(/％3E/ig, "&gt;"))
 * .map((u)=>u.replace(/&lt;/ig, "<").replace(/&gt;/ig, ">")
 *             .replace(/&amp;/ig, "&").replace(/&quot;/ig, '"')
 *             .replace(/&#39;/ig, "'").replace(/&#34;/ig, '"')
 *             .replace(/&#38;/ig, "&").replace(/&#60;/ig, "<")
 *             .replace(/&#62;/ig, ">").replace(/&#160;/ig, " "))
 * ```
 *
 * 注意顺序：先还原**全角**百分号编码的 `％3C` / `％3E`，
 * 再依次做实体替换。`&amp;` 必须早于 `&#38;`，
 * 否则 `&amp;#38;` 会被二次解码。
 */
export function decodeGoogleEntities(text: string): string {
  return text
    .replace(/％3C/gi, '&lt;')
    .replace(/％3E/gi, '&gt;')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#34;/gi, '"')
    .replace(/&#38;/gi, '&')
    .replace(/&#60;/gi, '<')
    .replace(/&#62;/gi, '>')
    .replace(/&#160;/gi, ' ')
}

/** 转义纯文本 → 可安全塞进 innerHTML 的片段（content 各弹窗共用）。 */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** 统计词数（按空格切分）。证据：chunk_kce.js:117 的 `text.split(" ").length`。 */
export function countWords(text: string): number {
  return text.split(' ').length
}

/** 统计行数（按换行切分）。证据：chunk_kce.js:118 的 `text.split("\n").length`。 */
export function countLines(text: string): number {
  return text.split('\n').length
}

/** 折叠连续空白为单个空格并去除首尾空白。 */
export function collapseWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

/**
 * 判断文本是否「无需翻译」。
 *
 * 证据：qn.js 的 `formatAndTranslateList` 调用判定函数 `Zd`，
 * 参数含 `text` / `delimiters` / `minTextCount` / `minWordCount` / `noTranslateRegexp`。
 * 原版规则见 default_config.json → `generalRule.noTranslateRegexp`：
 * ```
 * ["^\\d+.+ago$","^\\d+\\s+MIN\\s+READ$","^[\\u200B\\u200C\\u200D\\u2060\\uFEFF]+$",
 *  "^[\\uD800-\\uDBFF][\\uDC00-\\uDFFF]$","^[a-zA-Z]{1}$","^[ •↓ · ]$",
 *  "<img id=0>","<canvas id=0>","•••"]
 * ```
 */
export const NO_TRANSLATE_REGEXPS: readonly RegExp[] = Object.freeze([
  /^\d+.+ago$/,
  /^\d+\s+MIN\s+READ$/,
  /^[‌‍⁠﻿]+$/,
  /^[\uD800-\uDBFF][\uDC00-\uDFFF]$/,
  /^[a-zA-Z]{1}$/,
  /^[ •↓ · ]$/,
  /^<img id=0>$/,
  /^<canvas id=0>$/,
  /^•••$/,
])

/** 文本长度是否低于最小可译长度（基类默认 `minTextCount = 2`）。 */
export function isTooShort(text: string, minTextCount = 2): boolean {
  return text.trim().length < minTextCount
}

/** 文本是否命中「无需翻译」规则。 */
export function matchesNoTranslate(text: string): boolean {
  return NO_TRANSLATE_REGEXPS.some((re) => re.test(text.trim()))
}

/**
 * 判断文本是否需要翻译（长度达标且不命中排除规则）。
 * 证据：qn.js `formatAndTranslateList` 中 `Zd({text, delimiters, minTextCount, minWordCount, noTranslateRegexp})` 的语义。
 */
export function shouldTranslate(
  text: string,
  minTextCount = 2,
  noTranslateRegexp: readonly RegExp[] = NO_TRANSLATE_REGEXPS,
): boolean {
  if (!text.trim()) return false
  if (isTooShort(text, minTextCount)) return false
  return !noTranslateRegexp.some((re) => re.test(text.trim()))
}

/** 按分隔符切分多段落文本（`%%`）。 */
export function splitBySeparator(text: string, separator = '%%'): string[] {
  return text.split(separator)
}

/** 用分隔符连接多段译文。 */
export function joinBySeparator(parts: readonly string[], separator = '%%'): string {
  return parts.join(separator)
}

/** 是否全是 ASCII（字符码 ≤ 127）。原版 `Nee()`（mK_2.js:11589）。 */
export function isAscii(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    if (text.charCodeAt(i) > 127) return false
  }
  return true
}

/**
 * 判断一段文本是否达到段落门槛（原版 `F0()`，mK_2.js:11568）。
 *
 * ```js
 * export function F0(e, t, n) {   // e = 文本, t = minTextCount, n = minWordCount
 *   if (!e) return false;
 *   let r = e.trim();
 *   return !Nee(r) && r.length >= n || r.length >= t;
 * }
 * ```
 *
 * 即：**纯 ASCII 文本只看长度**（`minTextCount`）；
 * **含非 ASCII 字符的文本**用 `minWordCount` 当长度下限
 * （⚠️ 不是「词数」—— 原版就是 `r.length`）。
 *
 * 两处复用：
 * - 扫描段落门槛（`scanner.ts` 的 `meetsParagraphThreshold`，`force` 时门槛抬到 3）；
 * - 侧栏豁免的 `bce()` 单段阈值判定（`exclude-regexps.ts` 的
 *   `elementExceedsAsideLimit`，传 `asideMax*PerParagraph`）。
 */
export function meetsParagraphThreshold(
  text: string,
  thresholds: { paragraphMinTextCount: number; paragraphMinWordCount: number },
  force = false,
): boolean {
  const minTextCount = force ? 3 : thresholds.paragraphMinTextCount
  const minWordCount = thresholds.paragraphMinWordCount
  const trimmed = text.trim()
  if (!trimmed) return false
  const ascii = isAscii(trimmed)
  if (!ascii && trimmed.length >= minWordCount) return true
  return trimmed.length >= minTextCount
}
