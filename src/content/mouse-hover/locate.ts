/**
 * 鼠标悬停翻译的段落定位（原版 v1.36.5）。
 *
 * 原版证据（`v1.36.5 content_main.js`）：
 * - `RWe` @4162662 → `uFt` @4162706：`Q1e`（caretPoint）→ 若返回 HTMLElement
 *   直接用；否则若 startContainer 是文本节点走 `s()`（整节点 range 矩形命中），
 *   非文本节点走 `a()`（`elementFromPoint` + Shadow 递归 `DG`，命中自身仅
 *   BUTTON 可用，否则 undefined）。
 * - `Q1e` @1393720：Chromium `caretPositionFromPoint` / Firefox
 *   `caretRangeFromPoint`；先过 `vft(a, rule, true)` 排除判定。
 * - `PWe` @4163493 / `_We` @4163669：向上提升到块级容器（`EG` → `Dl`）。
 * - `boe` @4163239：排除译文元素/非元素文本节点对 mouseup 的事件判断。
 */

import { EFFECT_ATTR, EXCLUDE_MARK_ATTR } from '../../shared/constants.ts'

/** 定位用规则子集（原版 `e.rule`）。 */
export interface LocateRule {
  excludeTags?: string[]
  stayOriginalTags?: string[]
  blockSelectors?: string[]
  extraInlineSelectors?: string[]
  extraBlockSelectors?: string[]
  atomicBlockSelectors?: string[]
  [key: string]: unknown
}

/** 原版 `S3` 对应的标签集合（`mft`，非块级 display）。 */
const NON_BLOCK_DISPLAYS = new Set([
  'inline',
  'inline-block',
  'inline-flex',
  'inline-grid',
  'inline-table',
  'contents',
  'ruby',
  'ruby-base',
  'ruby-base-container',
  'ruby-text',
  'ruby-text-container',
  'math',
  'inline-math',
])

function matchesAnySelector(element: Element, selectors: string[] | undefined): boolean {
  if (!selectors || selectors.length === 0) return false
  for (const selector of selectors) {
    if (!selector) continue
    try {
      if (element.matches(selector)) return true
    } catch {
      // 非法选择器忽略
    }
  }
  return false
}

/** 原版 `OI(e, ij, true)`：排除标记（dataset 形态）。 */
function hasExcludeMark(element: Element): boolean {
  if (element.hasAttribute(EXCLUDE_MARK_ATTR)) return true
  const dataset = (element as HTMLElement).dataset as Record<string, string | undefined> | undefined
  return dataset?.immersiveTranslateExcludeMark === '1'
}

/**
 * 原版 `vft(e, rule, true)`：定位候选节点是否应排除。
 */
export function isExcludedForLocate(node: Node | null, rule: LocateRule = {}): boolean {
  if (!node) return true
  if (node.nodeType !== Node.ELEMENT_NODE && node.nodeType !== Node.TEXT_NODE) return true
  if (node.nodeType !== Node.ELEMENT_NODE) return false
  const element = node as Element
  // 原版 `vft(e,t,true)`：`OI(e,ij,true)` ⇒ 排除标记；不检查译文元素标记 `tj`。
  if (hasExcludeMark(element)) return true
  // 指定容器（原版 `ZU` 标记），本项目还没有对应常量；保持不拦截
  const translateAttr = element.getAttribute('translate')
  if (translateAttr === 'no' || element.classList.contains('notranslate')) return true
  const excludeTags = rule.excludeTags ?? []
  if (excludeTags.length > 0) {
    // 原版 Q1e 以 `n=true` 调用 vft：忽略 stayOriginalTags，excludeTags 全排除。
    const tag = element.nodeName.toLowerCase()
    if (excludeTags.some((item) => item.toLowerCase() === tag)) return true
  }
  return false
}

/** 原版 `Dl()`：元素是否块级（用于 `EG`）。 */
function isBlockLevel(element: Element, rule: LocateRule): boolean {
  if (matchesAnySelector(element, rule.extraInlineSelectors)) return false
  if (matchesAnySelector(element, rule.extraBlockSelectors)) return true
  const tag = element.nodeName.toLowerCase()
  if (tag === 'br' || tag === 'input') return true
  // 原版 `Dl` 只认扫描阶段缓存的父级 computed style，不做实时测量。
  const parent = element.parentElement as
    (HTMLElement & { immersiveTranslateComputedStyle?: { display?: string } }) | null
  if (parent?.immersiveTranslateComputedStyle?.display === 'inline-flex') return false
  let style: CSSStyleDeclaration | null = null
  try {
    const view = element.ownerDocument?.defaultView
    style = view ? view.getComputedStyle(element) : null
  } catch {
    style = null
  }
  if (style?.display) {
    if (style.display === 'none') return false
    if (!NON_BLOCK_DISPLAYS.has(style.display)) {
      return !matchesAnySelector(element, rule.atomicBlockSelectors)
    }
    return false
  }
  return (
    matchesAnySelector(element, rule.blockSelectors) &&
    !matchesAnySelector(element, rule.atomicBlockSelectors)
  )
}

/** 原版 `EG(e, rule)`：元素是否不是块级（可继续向上提升）。 */
function isInlineForLift(element: Element, rule: LocateRule): boolean {
  if (element.nodeType !== Node.ELEMENT_NODE) return false
  return !isBlockLevel(element, rule)
}

/** 原版 `hoe(e)`：node 是否是 ShadowRoot（有 host 与 mode）。 */
function isShadowRootNode(node: Node | null): boolean {
  return Boolean(
    node &&
    (node as ShadowRoot & { host?: Element }).host &&
    (node as ShadowRoot & { mode?: string }).mode,
  )
}

/**
 * 向上提升到块级容器（原版 `G3e` / `V3e` / `PWe` @4163493）。
 *
 * `PWe(e, rule)`：
 * - 父节点是 BODY 或 ShadowRoot ⇒ 返回 e 自己；
 * - 沿父链跳过块级以下元素（`EG`），ShadowRoot 处停止。
 */
export function liftToBlockContainer(node: Node, rule: LocateRule = {}): HTMLElement | null {
  const lift = (start: Node): Node => {
    let parent: Node | null = start.parentNode
    if (!parent || parent.nodeName === 'BODY' || isShadowRootNode(parent)) return start
    while (
      parent &&
      parent.nodeName !== 'BODY' &&
      !isShadowRootNode(parent) &&
      parent instanceof HTMLElement &&
      isInlineForLift(parent, rule)
    ) {
      const next: Node | null = parent.parentNode
      if (next && isShadowRootNode(next)) break
      if (!next) break
      parent = next
    }
    return parent ?? start
  }
  const lifted = lift(node)
  if (lifted instanceof HTMLElement) return lifted
  // 原版 `_We` 对文本节点可能返回 Text（父节点是 BODY 时）；对外仍返回容器。
  const fallback = node.parentElement
  return fallback instanceof HTMLElement ? fallback : null
}

/** 原版 `_We(e, rule)`：文本或内联 ⇒ 提升；块级 ⇒ 自身。 */
export function hoverLift(node: Node, rule: LocateRule = {}): HTMLElement | null {
  if (node.nodeType === Node.TEXT_NODE || isInlineForLift(node as Element, rule)) {
    return liftToBlockContainer(node, rule)
  }
  return node instanceof HTMLElement ? node : null
}

/** 原版 `DG()`：ShadowRoot 递归 `elementFromPoint`（最多 100 层）。 */
function resolveShadowElement(element: Element, x: number, y: number, depth = 0): Element | null {
  if (depth > 100) return element
  const root = element.shadowRoot
  if (!root || typeof root.elementFromPoint !== 'function') return element
  const hit = root.elementFromPoint(x, y)
  if (!hit) return element
  if (hit === element) return element
  return resolveShadowElement(hit, x, y, depth + 1)
}

/**
 * 原版 `Q1e(e, t, rule, target)`：按坐标取 caret range / 命中元素。
 */
function rangeFromPoint(
  x: number,
  y: number,
  rule: LocateRule,
  doc: Document,
): Range | HTMLElement | null {
  const docWithCaret = doc as Document & {
    caretPositionFromPoint?: (x: number, y: number) => CaretPosition | null
    caretRangeFromPoint?: (x: number, y: number) => Range | null
  }
  if (typeof docWithCaret.caretPositionFromPoint === 'function') {
    const position = docWithCaret.caretPositionFromPoint(x, y)
    if (!position) return null
    const offsetNode = position.offsetNode
    if (offsetNode instanceof HTMLElement) {
      const parent = offsetNode.parentNode
      if (parent && (parent as ShadowRoot).host) {
        return (parent as ShadowRoot).host as HTMLElement
      }
      const shadowChild = [...offsetNode.childNodes].find(
        (node): node is HTMLElement => node instanceof HTMLElement && Boolean(node.shadowRoot),
      )
      if (shadowChild) {
        const resolved = resolveShadowElement(shadowChild, x, y)
        return resolved instanceof HTMLElement ? resolved : null
      }
      if (offsetNode.nodeType !== Node.TEXT_NODE) return null
    }
    if (isExcludedForLocate(offsetNode, rule)) return null
    try {
      const range = doc.createRange()
      range.setStart(offsetNode, position.offset)
      range.setEnd(offsetNode, position.offset)
      return range
    } catch {
      return null
    }
  }
  if (typeof docWithCaret.caretRangeFromPoint === 'function') {
    return docWithCaret.caretRangeFromPoint(x, y)
  }
  return null
}

/**
 * 定位鼠标所在的段落容器（原版 `RWe` / `uFt` @4162706）。
 */
export function locateParagraph(
  x: number,
  y: number,
  doc: Document = document,
  rule: LocateRule = {},
): HTMLElement | null {
  const range = rangeFromPoint(x, y, rule, doc)
  if (range == null) return null
  if (range instanceof HTMLElement) return range

  const elementFromPointBranch = (): HTMLElement | null => {
    if (typeof doc.elementFromPoint !== 'function') return null
    const hit = doc.elementFromPoint(x, y)
    if (!hit) return null
    const resolved = resolveShadowElement(hit, x, y)
    if (resolved === hit) {
      return hit.nodeName === 'BUTTON' && hit instanceof HTMLElement ? hit : null
    }
    if (!resolved) return null
    return hoverLift(resolved, rule)
  }

  const textBranch = (): HTMLElement | null => {
    try {
      range.setStartBefore(range.startContainer)
      range.setEndAfter(range.startContainer)
    } catch {
      // 原版吞掉异常继续（range 保持光标位置）
    }
    const rect = range.getBoundingClientRect()
    const hit = !(rect.left > x || rect.right < x || rect.top > y || rect.bottom < y)
    if (hit) {
      return hoverLift(range.startContainer, rule)
    }
    // 原版文本节点分支只返回 undefined（不回退 elementFromPoint）
    return null
  }

  if (range.startContainer.nodeType !== Node.TEXT_NODE) {
    return elementFromPointBranch()
  }
  return textBranch()
}

/**
 * 原版 `boe(e)`：mouseover/事件目标是否应跳过（译文元素或非元素/文本节点）。
 */
export function isHoverExcludedNode(node: Node | null): boolean {
  if (!node) return true
  if (node.nodeType !== Node.ELEMENT_NODE && node.nodeType !== Node.TEXT_NODE) return true
  // 原版 `boe(e)`：只检查节点自身是否带译文元素标记 `tj`，不向上查祖先。
  if (node.nodeType === Node.ELEMENT_NODE) {
    return (node as Element).hasAttribute(EFFECT_ATTR)
  }
  return false
}
