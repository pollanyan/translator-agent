/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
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
import { isAscii, meetsParagraphThreshold } from '../shared/text.ts'

/** 选择器 → 属性名 → 属性值（`null` = 移除该属性，原版 `Q3` / `Sce` 口径）。 */
export type GlobalAttributeTable = Record<string, Record<string, string | null>>
/** 选择器 → 正则字符串数组。 */
export type ExcludeRegexpTable = Record<string, readonly string[]>

/**
 * `M9()` / `bce()` 的过滤规则（原版 `Si()` 返回值里被 `bce` 消费的四个字段）。
 *
 * 证据：entry.js:16746-16751（`bce` 的 TreeWalker 过滤器只取这四项）。
 */
export interface M9FilterRule {
  /** 正文白名单（命中即不排除）。 */
  selectors?: readonly string[]
  /** 排除选择器（含 `Si()` 折入的 excludeTags）。 */
  excludeSelectors?: readonly string[]
  /** 按选择器分组的正则排除表。 */
  excludeSelectorsRegexes?: ExcludeRegexpTable
  /** 保留原文选择器（含 `Si()` 折入的 stayOriginalTags）。 */
  stayOriginalSelectors?: readonly string[]
}

/**
 * 侧栏豁免阈值（原版 `Cce` / `bce` / `Ree` 的四个 `asideMax*` 参数）。
 *
 * 出厂值（`original-default-config.content.json` → generalRule）：
 * `asideMaxTextCount=1000` / `asideMaxWordCount=200` /
 * `asideMaxTextCountPerParagraph=67` / `asideMaxWordCountPerParagraph=12`。
 */
export interface AsideExemptOptions {
  asideMaxTextCount: number
  asideMaxWordCount: number
  asideMaxTextCountPerParagraph: number
  asideMaxWordCountPerParagraph: number
  /** 原版 `Si(e)` 的输出（`bce` 的第 4 参 `a`）。 */
  filterRule: M9FilterRule
}

/** 按 `Si()`（entry.js:19070-19135）的口径合成 `bce` 用的过滤规则。 */
export function buildAsideFilterRule(rule: {
  selectors?: readonly string[]
  excludeTags?: readonly string[]
  excludeSelectors?: readonly string[]
  additionalExcludeSelectors?: readonly string[]
  excludeSelectorsRegexes?: ExcludeRegexpTable
  stayOriginalTags?: readonly string[]
  stayOriginalSelectors?: readonly string[]
  additionalStayOriginalSelectors?: readonly string[]
}): M9FilterRule {
  // entry.js:19121：excludeTags 小写化、滤掉 code/img，再拼
  // excludeSelectors + additionalExcludeSelectors。
  // entry.js:19126：stayOriginalTags 小写化，再拼
  // stayOriginalSelectors + additionalStayOriginalSelectors。
  // ⚠️ `Cce()` 只在 main 口径被调用（DQe，entry.js:24756-24769），
  // 所以这里不复述 `Si()` 的 body 口径清空分支。
  return {
    selectors: rule.selectors ? [...rule.selectors] : [],
    excludeSelectors: [
      ...(rule.excludeTags ?? [])
        .map((tag) => tag.toLowerCase())
        .filter((tag) => tag !== 'code' && tag !== 'img'),
      ...(rule.excludeSelectors ?? []),
      ...(rule.additionalExcludeSelectors ?? []),
    ],
    excludeSelectorsRegexes: rule.excludeSelectorsRegexes,
    stayOriginalSelectors: [
      ...(rule.stayOriginalTags ?? []).map((tag) => tag.toLowerCase()),
      ...(rule.stayOriginalSelectors ?? []),
      ...(rule.additionalStayOriginalSelectors ?? []),
    ],
  }
}

/** 元素是否命中任一选择器（原版 `Sr` / `_s`，mK_2.js:10711 —— `element.matches` 带缓存）。 */
function matchesAnySelector(element: Element, selectors: readonly string[] | undefined): boolean {
  if (!selectors) return false
  for (const selector of selectors) {
    try {
      if (element.matches(selector)) return true
    } catch {
      // 无效选择器（站点规则可能带扩展语法）→ 跳过
    }
  }
  return false
}

/**
 * 元素是否应被排除（原版 `M9()`，`content_main.js` 扫描器过滤器）。
 *
 * 原版完整形态（v1.35.4）：
 * ```js
 * function M9(e, t) {
 *   let {rule: r, excludeTags: i} = t, o = []
 *   ...
 *   return !!(
 *     (e.nodeType === Node.ELEMENT_NODE &&
 *       (e.getAttribute("translate") === "no" || e.classList.contains("notranslate")))
 *     || QHe(e.nodeName, o)
 *   )
 * }
 * ```
 *
 * ⚠️ **第一条（`translate="no"` / `.notranslate`）是「跳过自家译文」的关键**：
 * 译文 wrapper 本身就是 `<font class="notranslate" translate="no">`
 * （原版 `Af()`：`i.classList.add("notranslate", jt); i.setAttribute("translate","no")`）。
 * 缺了它，动态重扫 / 嵌套 Shadow DOM 会把刚插入的译文当原文再翻一次
 * —— 实测 shadow 根内同一段落出现 **2 个 wrapper**（原版 1 个）。
 *
 * 判定顺序：**`translate=no`/`.notranslate` → 正则表 → excludeSelectors
 * （白名单 / 保留原文豁免）**。
 * ⚠️ `excludeSelectors` 里含 `Si()` 折入的 excludeTags、
 * `stayOriginalSelectors` 里含折入的 stayOriginalTags —— 调用方必须先过
 * `buildAsideFilterRule()`，不得把 tags 单独传进来。
 */
export function isExcludedByM9(element: Element, rule: M9FilterRule): boolean {
  // 「保留原文」元素豁免 `translate="no"`（原版 `WHe()` 的 `o = i.filter(a => !r.includes(a))`：
  // stayOriginalTags 会先从待排除集合里剔除，所以 `<code class="notranslate">`
  // 仍然被当成变量部件保留，而不是整块丢掉）。
  const stayOriginal = matchesAnySelector(element, rule.stayOriginalSelectors)
  if (
    !stayOriginal &&
    (element.getAttribute('translate') === 'no' || element.classList.contains('notranslate'))
  ) {
    return true
  }
  if (matchesExcludeRegexps(element, rule.excludeSelectorsRegexes)) return true
  if (matchesAnySelector(element, rule.excludeSelectors)) {
    if (matchesAnySelector(element, rule.selectors)) return false
    return !stayOriginal
  }
  return false
}

/**
 * 文本是否「够短可豁免」（原版 `Ree()`，mK_2.js:11575-11588）。
 *
 * ```js
 * export function Ree(e, t, n) {   // e = 文本, t = asideMaxTextCount, n = asideMaxWordCount
 *   let r = e.trim();
 *   if (r.length <= t) return true;
 *   if (Nee(r)) {
 *     if (r.split(" ").length <= n) return true;
 *   } else if (r.length <= n) return true;
 *   return false;
 * }
 * ```
 *
 * ⚠️ 与 `F0()`（`meetsParagraphThreshold`）**方向相反**：
 * `F0` 是「够长才算段落」，`Ree` 是「够短就豁免」。
 * 纯 ASCII 长文本看**词数**（`split(" ").length`，不是字符数）；
 * 非 ASCII 长文本看字符数（已 > `maxTextCount` 时实际上恒 false）。
 */
export function textWithinAsideLimit(
  text: string,
  maxTextCount: number,
  maxWordCount: number,
): boolean {
  const trimmed = text.trim()
  if (trimmed.length <= maxTextCount) return true
  if (isAscii(trimmed)) {
    return trimmed.split(' ').length <= maxWordCount
  }
  return trimmed.length <= maxWordCount
}

/**
 * 元素内是否含「够长该翻译」的段落（原版 `bce()`，entry.js:16744-16769）。
 *
 * ```js
 * function bce(e, asideMaxTextCountPerParagraph, asideMaxWordCountPerParagraph, r) {
 *   let i = document.createTreeWalker(e, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, (o)=>{
 *     if (o.nodeType === Node.ELEMENT_NODE && M9(o, {excludeSelectors, selectors, excludeSelectorsRegexes, stayOriginalSelectors})) {
 *       return NodeFilter.FILTER_REJECT;
 *     }
 *     return NodeFilter.FILTER_ACCEPT;
 *   });
 *   while(i.nextNode()){
 *     let o = i.currentNode;
 *     if (o.nodeType === Node.TEXT_NODE && parent) {   // ← `parent` 自由变量 = window.parent，恒真
 *       let a = o.textContent || "";
 *       if (a.includes("Copyright")) continue;
 *       if (F0(a, asideMaxTextCountPerParagraph, asideMaxWordCountPerParagraph)) return true;
 *     }
 *   }
 *   return false;
 * }
 * ```
 *
 * 语义：`true` = 该元素里有超单段阈值的文本（**该翻译**）⇒ `Cce` 不打
 * `translate="no"`。`Copyright` 文本节点整条跳过；`M9` 命中的元素
 * **整棵子树**被 `FILTER_REJECT` 排除。
 */
export function elementExceedsAsideLimit(
  element: Element,
  maxTextCountPerParagraph: number,
  maxWordCountPerParagraph: number,
  filterRule: M9FilterRule = {},
): boolean {
  const doc = element.ownerDocument
  if (!doc) return false
  const walker = doc.createTreeWalker(
    element,
    NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
    (node) => {
      if (node.nodeType === Node.ELEMENT_NODE && isExcludedByM9(node as Element, filterRule)) {
        return NodeFilter.FILTER_REJECT
      }
      return NodeFilter.FILTER_ACCEPT
    },
  )
  while (walker.nextNode()) {
    const node = walker.currentNode
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent || ''
      if (text.includes('Copyright')) continue
      // 原版 `F0(a, t, n)` 逐字复刻（shared/text.ts）：
      // `t` = asideMaxTextCountPerParagraph、`n` = asideMaxWordCountPerParagraph
      if (
        meetsParagraphThreshold(text, {
          paragraphMinTextCount: maxTextCountPerParagraph,
          paragraphMinWordCount: maxWordCountPerParagraph,
        })
      ) {
        return true
      }
    }
  }
  return false
}

/**
 * 扫描前给页面元素打全局属性（原版 `Cce`）。
 *
 * @param root 通常为 `document.body`
 * @param table `generalRule.initialSelectorGlobalAttributes`
 * @param options 侧栏豁免参数（原版 `Cce` 的 4 个 `asideMax*` + `Si(e)`）。
 *   缺省用出厂阈值 1000/200/67/12 与空过滤规则。
 * @returns 实际写入的属性个数（便于单测与诊断）
 */
export function applyInitialGlobalAttributes(
  root: ParentNode,
  table: GlobalAttributeTable | undefined,
  options?: Partial<AsideExemptOptions>,
): number {
  if (!table) return 0
  const aside: AsideExemptOptions = {
    asideMaxTextCount: 1000,
    asideMaxWordCount: 200,
    asideMaxTextCountPerParagraph: 67,
    asideMaxWordCountPerParagraph: 12,
    filterRule: {},
    ...options,
  }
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
        // 原版 `Cce` 的侧栏豁免（entry.js:16904-16908）——
        // **只对字面 `translate="no"` 生效**（出厂表用的是
        // `default-translate`，不走豁免）：
        // ```js
        // if (f === "translate" && h === "no") {
        //   let y = p.innerText || p.textContent || "";
        //   if (!y.trim() || bce(p, tPer, wPer, a) || !Ree(y, t, w)) continue;
        // }
        // ```
        // 顺序：空文本 → 含超单段阈值段落（该译）→ 总量不够短 ⇒ 不打标。
        // 即「短侧栏不译、长侧栏照译」。
        if (name === 'translate' && value === 'no') {
          const y = (element as HTMLElement).innerText || element.textContent || ''
          if (!y.trim()) continue
          if (
            elementExceedsAsideLimit(
              element,
              aside.asideMaxTextCountPerParagraph,
              aside.asideMaxWordCountPerParagraph,
              aside.filterRule,
            )
          ) {
            continue
          }
          if (!textWithinAsideLimit(y, aside.asideMaxTextCount, aside.asideMaxWordCount)) continue
        }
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

/**
 * 移除 `applyInitialGlobalAttributes()` 写过的全局属性（整页 `body` 口径用）。
 *
 * 原版 `uot()`（`entry.js:25894-25900`）**只在 `translationArea === "main"`
 * 时**调 `uye()` 打标，`body` 口径下从不写、也就不需要清理。本项目在同一
 * 页面先跑 `main`（默认口径）再切 `body`（整页命令）时，上一轮的
 * `default-translate="no"` / `header="1"` / `side="1"` 会留在 DOM 上
 * ⇒ `<header>` 里的标题被 `[default-translate]` 判成排除项 ⇒ 标题漏译。
 *
 * 清除范围严格等于 `table` 里**我们可能写过**的属性名：不碰页面原有属性，
 * 也不碰不在本表里的属性。
 *
 * @returns 实际移除的属性个数（便于单测与诊断）
 */
export function clearInitialGlobalAttributes(
  root: ParentNode,
  table: GlobalAttributeTable | undefined,
): number {
  if (!table) return 0
  const names = new Set<string>()
  for (const rule of Object.values(table)) {
    if (!rule || typeof rule !== 'object') continue
    for (const name of Object.keys(rule)) {
      if (name !== 'selectAll') names.add(name)
    }
  }
  if (names.size === 0) return 0
  let removed = 0
  for (const element of root.querySelectorAll('[default-translate], [header], [side]')) {
    for (const name of names) {
      if (element.hasAttribute(name)) {
        element.removeAttribute(name)
        removed += 1
      }
    }
  }
  return removed
}
