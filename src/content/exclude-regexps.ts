/**
 * 原版 `generalRule.excludeSelectorsRegexes` / `initialSelectorGlobalAttributes`。
 *
 * 逆向证据（本机 v1.34.4 `content_main.js`）：
 *
 * - `DQe()` @2361719：
 *   ```js
 *   if (e.state.translationArea === "main" && t)
 *     Cce(document.body, t, asideMax..., Si(e))
 *   ```
 *   ⇒ **只在正文 `main` 口径**给页面元素打全局属性；
 *   整页 `body` 口径不打标。
 * - `Cce()` @2236072：遍历 `initialSelectorGlobalAttributes` 的 CSS 选择器，
 *   `selectAll` 为真时 `querySelectorAll`，否则只取 `querySelector` 的第一个；
 *   对每个元素设置表里除 `selectAll` 外的属性（值相同则跳过）。
 * - `Si()` @2269350：`let a = {...n.excludeSelectorsRegexes}`，
 *   `translationArea === "body" ? (r=[], o=[], a={}) : ...`
 *   ⇒ **整页口径清空正则排除表**，正文口径保留。
 * - `M9()` @2233255：`OGe(e, t.excludeSelectorsRegexes) ? true : ...`
 *   ⇒ 正则表命中即排除，优先级**高于**白名单 / 保留原文。
 * - `OGe()` @2233433：对每个 `selector → patterns`，
 *   `Sr(element,[selector])` 命中且 `HC(patterns, element.textContent.trim())`
 *   命中就排除该元素。
 * - `HC()` @1373569：`"/pattern/flags"` 形态拆开编译，
 *   普通字符串用 `new RegExp(raw, "gi")`。
 *
 * 原版默认值（`recovery-v1.34.4-unpack/original-default-config.json`）：
 * ```json
 * "initialSelectorGlobalAttributes": {
 *   "header": {"header":"1","default-translate":"no"},
 *   "footer:last-of-type": {"default-translate":"no"},
 *   "nav:last-of-type": {"side":"1","default-translate":"no"},
 *   "nav": {"side":"1","default-translate":"no"}
 * },
 * "excludeSelectorsRegexes": {
 *   "td,th": ["...短文本规则..."],
 *   "[default-translate] a": ["/^.{0,50}$/"],
 *   ".breadcrumbs": ["/^.{0,50}$/"]
 * }
 * ```
 * 服务端下发的 generalRule 与内置**内容一致**（仅键顺序不同），
 * 见 `recovery-v1.34.4-unpack/original-server-config-2026-11-04.json`。
 *
 * ⚠️ 复刻期曾把这两项整体漏掉，只在 `excludeSelectors` 里保留了
 * `"[default-translate]"`，但**从不打这个标记** ⇒ 用户切到原版默认的
 * `main` 口径时，页头/页脚/导航短链接会照译，行为低于原版。本模块补齐。
 */

import { safeTestWithFlags } from '../shared/safe-regex.ts'

/** 选择器 → 属性名 → 属性值。 */
export type GlobalAttributeTable = Record<string, Record<string, string>>
/** 选择器 → 正则字符串数组。 */
export type ExcludeRegexpTable = Record<string, readonly string[]>

/**
 * 扫描前给页面元素打全局属性（原版 `Cce`）。
 *
 * @param root 通常为 `document.body`
 * @param table `generalRule.initialSelectorGlobalAttributes`
 * @returns 实际写入的属性个数（便于单测与诊断）
 */
export function applyInitialGlobalAttributes(
  root: ParentNode,
  table: GlobalAttributeTable | undefined,
): number {
  if (!table) return 0
  let written = 0
  for (const [selector, rule] of Object.entries(table)) {
    if (!rule || typeof rule !== 'object') continue
    const attributes = Object.entries(rule).filter(([name]) => name !== 'selectAll')
    const selectAll = Object.prototype.hasOwnProperty.call(rule, 'selectAll')
    let elements: Element[]
    try {
      elements = selectAll
        ? Array.from(root.querySelectorAll(selector))
        : [root.querySelector(selector)].filter((el): el is Element => el !== null)
    } catch {
      // 选择器非法（站点规则可能带扩展语法）→ 整条跳过，不影响其余规则
      continue
    }
    for (const element of elements) {
      for (const [name, value] of attributes) {
        if (element.getAttribute(name) === value) continue
        if (value === null || value === undefined) element.removeAttribute(name)
        else element.setAttribute(name, String(value))
        written += 1
      }
    }
  }
  return written
}

/**
 * 把原版 `HC()` 的正则字符串拆成 pattern + flags。
 *
 * - `"/^.{0,50}$/"` → `{ source: "^.{0,50}$", flags: "" }`
 * - `"/^[A-Z0-9\\-_.]+$/g"` → `{ source: "^[A-Z0-9\\-_.]+$", flags: "g" }`
 * - `"^Model$"` → `{ source: "^Model$", flags: "gi" }`（原版普通字符串用 `gi`）
 */
export function parseExcludePattern(raw: string): { source: string; flags: string } {
  const literal = /^\/(.+)\/([a-z]{0,4})$/.exec(raw)
  if (literal && literal.length > 2) {
    return { source: literal[1], flags: literal[2] }
  }
  return { source: raw, flags: 'gi' }
}

/**
 * 元素是否命中按选择器分组的正则排除表（原版 `OGe`）。
 *
 * 用 `element.matches(selector)` 对齐原版 `Sr(element,[selector])`：
 * 后代选择器（如 `[default-translate] a`）在祖先带该属性时对 `<a>` 返回 true。
 */
export function matchesExcludeRegexps(
  element: Element,
  table: ExcludeRegexpTable | undefined,
): boolean {
  if (!table) return false
  const text = (element.textContent ?? '').trim()
  for (const [selector, patterns] of Object.entries(table)) {
    if (!Array.isArray(patterns) || patterns.length === 0) continue
    let hit = false
    try {
      hit = element.matches(selector)
    } catch {
      continue
    }
    if (!hit) continue
    for (const raw of patterns) {
      if (typeof raw !== 'string') continue
      const { source, flags } = parseExcludePattern(raw)
      if (safeTestWithFlags(source, flags, text)) return true
    }
  }
  return false
}
