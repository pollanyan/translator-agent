/**
 * `<pre>` 内连续空行的压缩（原版 `aye()`，`entry.js:25177-25220`）。
 *
 * 原版行为：遍历 DOM 时，若元素命中 `filterRule.likePreSelectors`
 * （出厂 `["pre"]`）且 `isTransformPreTagNewLine` 为真，就把元素内
 * **连续两个及以上换行**（含 `&nbsp;` 变体）压成一个占位符
 * `<br data-imt /><br data-imt/>`，并把原 HTML 存进 `imtRawHtml` 以便还原。
 *
 * 证据：`entry.js:25470`
 * ```js
 * if (H.nodeType === Node.ELEMENT_NODE && Yr(H, filterRule.likePreSelectors)
 *     && isTransformPreTagNewLine) {
 *   if (!isLongHtml) { Ep(H); aye(H, filterRule) }
 * }
 * ```
 * 占位符常量：`entry.js:25176` `const Qz = "<br data-imt /><br data-imt/>"`。
 *
 * ⚠️ 出厂 `isTransformPreTagNewLine = false`，但 **808 条站点规则里 30 条
 * 显式置 true**（`dist/site-rules.json` 实测）⇒ 这不是「默认无影响」的死配置。
 * 本项目此前完全不读该字段 ⇒ 那 30 个站点的 pre 空行压缩缺失。
 */

/** 占位符。逐字取自原版 `entry.js:25176` 的 `Qz`。 */
export const PRE_NEWLINE_PLACEHOLDER = '<br data-imt /><br data-imt/>'

/** 原版 `aye()` 用的两条正则（`entry.js:25182-25184`）。 */
const CONSECUTIVE_BLANK_LINES = /\n\r? *\n\r?/g
const CONSECUTIVE_NBSP_LINES = /\n\r?&nbsp;*\n\r?/g

/** 该元素是否命中 `likePreSelectors`（原版 `Yr()`）。 */
export function matchesLikePreSelectors(element: Element, selectors: readonly string[]): boolean {
  for (const selector of selectors) {
    if (!selector) continue
    try {
      if (element.matches(selector)) return true
    } catch {
      // 非法选择器（站点规则里的拼写错误）⇒ 跳过，不让整页崩。
    }
  }
  return false
}

/**
 * 压缩 `<pre>` 里连续的空行。
 *
 * @returns 是否改写了内容（`false` = 无需改动，调用方可跳过）。
 */
export function transformPreTagNewLines(
  element: HTMLElement,
  options: { forceFormatPre?: boolean } = {},
): boolean {
  const original = element.innerHTML
  // ⚠️ 原版把原 HTML 存成**元素上的 JS 属性** `e.imtRawHtml`（不是 DOM 属性），
  // 外加 `data-imt-pre="1"`（`entry.js:25179-25181`）⇒ 还原时用
  // `delete e.imtRawHtml`（`entry.js:24828-24829`）。这里照做。
  const holder = element as HTMLElement & { imtRawHtml?: string }
  const replaced = original
    .replace(CONSECUTIVE_BLANK_LINES, PRE_NEWLINE_PLACEHOLDER)
    .replace(CONSECUTIVE_NBSP_LINES, PRE_NEWLINE_PLACEHOLDER)
  // 原版 v1.36.5 `k9e()` @2553595：`i===n && !forceFormatPre` 才提前返回；
  // 置 forceFormatPre 的规则即使内容未变也会保存原 HTML、打 `data-imt-pre`
  // 并重写 innerHTML。
  if (replaced === original && !options.forceFormatPre) return false
  if (!holder.imtRawHtml) {
    holder.imtRawHtml = original
    element.setAttribute('data-imt-pre', '1')
  }
  if (replaced === original) return false
  element.innerHTML = replaced
  return true
}
