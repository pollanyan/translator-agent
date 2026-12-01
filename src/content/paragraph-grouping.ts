/**
 * 段落二次切分（原版 `paragraphGroupingRules`，v1.35.4 新增）。
 *
 * 证据：recovery-v1.35.4-unpack/wakaru-unpack/content_main/entry.js
 *   - 规则解析 `nz()` @18325 / `hnt()` @18373 / 选择器校验 `fnt()` @18300
 *   - 预算匹配 `rz` @18400 / 祖先链 `ynt()` @18428
 *   - 分组计划 `Tnt()` @18445 / 顶层判定 `bye()` @18550
 *   - 计划校验 `Mnt()` @18687 / 应用保护 `xye()` @18843
 *   - 调用点 `onParagraph` @23008
 *
 * 出厂 `paragraphGroupingRules = []` ⇒ 默认不生效（保持零差异）；
 * 1.35.4 有 2 条站点规则启用（sordum.org 与本地夹具），
 * 语义「导航/表格行按链接/单元格分成独立段落」。
 *
 * ⚠️ 逐字复刻：选择器按原版自绘解析器校验（只接受简单选择器，≤8 段），
 * 不直接用浏览器 `querySelector`（那会放行原版拒绝的复杂选择器）。
 */

import type { Paragraph } from './scanner.ts'
import { collectRootNodes } from './in-place.ts'

/** 原版 `gnt`：分组项与容器之间不允许出现的「正文流」标签。 */
const BODY_FLOW_TAGS: Record<string, true> = {
  H1: true,
  H2: true,
  H3: true,
  H4: true,
  H5: true,
  H6: true,
}

/** 原版 `Nv`：规则解析缓存（≤256 条，溢出清空）。 */
const parseCache = new Map<string, ParsedRule | null>()

export interface ParsedRule {
  containers: string[]
  items: string[]
}

interface GroupingPlan {
  groups: { owner: Element; flatNodes: Node[] }[]
  preservedNodes: Node[]
  rule: string
}

type PlanResult =
  | { status: 'keep' | 'no_match' | 'blocked'; reason: string }
  | { status: 'unknown'; reason: string }
  | { status: 'valid'; plan: GroupingPlan }

// —— 选择器词法（逐字复刻 aE/sE/pnt/fnt/nz/hnt） ——

function escapeAt(s: string, t: number): number {
  if (s[t] !== '\\' || t + 1 >= s.length) return -1
  const n = s[t + 1]
  if (n === '\n' || n === '\r' || n === '\f') return -1
  if (/[0-9a-fA-F]/.test(n)) {
    let r = t + 1
    while (r < s.length && r - t <= 6 && /[0-9a-fA-F]/.test(s[r])) r++
    if (r < s.length && /\s/.test(s[r])) r++
    return r
  }
  return t + 2
}

const NAME_START = /[a-zA-Z_\u0080-\uFFFF-]/
const NAME_CHAR = /[a-zA-Z0-9_\u0080-\uFFFF-]/

function identEnd(s: string, t: number): number {
  let n = t
  if (s[n] === '\\') {
    n = escapeAt(s, n)
  } else if (s[n] === '-') {
    const r = s[n + 1] || ''
    if (!NAME_START.test(r) && r !== '\\') return -1
    n++
  } else if (NAME_START.test(s[n] || '')) {
    n++
  } else {
    return -1
  }
  if (n < 0) return -1
  while (n < s.length) {
    if (s[n] === '\\') {
      const r = escapeAt(s, n)
      if (r < 0) return -1
      n = r
    } else if (NAME_CHAR.test(s[n])) {
      n++
    } else {
      break
    }
  }
  return n
}

function attrEnd(s: string, t: number): number {
  let n = t + 1
  while (/\s/.test(s[n] || '') && n < s.length) n++
  n = identEnd(s, n)
  if (n < 0) return -1
  while (/\s/.test(s[n] || '') && n < s.length) n++
  if (s[n] === ']') return n + 1
  if (s[n] !== '=') return -1
  for (n++; /\s/.test(s[n] || '') && n < s.length; n++) {
    // skip whitespace
  }
  if (s[n] === "'" || s[n] === '"') {
    const quote = s[n++]
    while (n < s.length && s[n] !== quote) {
      if (s[n] === '\n' || s[n] === '\r' || s[n] === '\f') return -1
      if (s[n] === '\\') {
        n = escapeAt(s, n)
        if (n < 0) return -1
      } else {
        n++
      }
    }
    if (s[n] !== quote) return -1
    n++
  } else {
    n = identEnd(s, n)
    if (n < 0) return -1
  }
  while (/\s/.test(s[n] || '') && n < s.length) n++
  return s[n] === ']' ? n + 1 : -1
}

/** 原版 `fnt`：只接受 ≤8 段的简单选择器（tag/.class/#id/[attr]）。 */
function isValidSelector(s: string): boolean {
  let t = 0
  let n = 0
  if (s[t] !== '.' && s[t] !== '#' && s[t] !== '[') {
    t = identEnd(s, t)
    if (t < 0) return false
    n++
  }
  while (t < s.length) {
    const r = s[t++]
    if (r === '[') {
      t = attrEnd(s, t - 1)
    } else if (r === '.' || r === '#') {
      t = identEnd(s, t)
    } else {
      return false
    }
    if (t < 0 || ++n > 8) return false
  }
  return n > 0
}

/** 原版 `nz`：按分隔符切分，尊重引号与方括号，转义跳过。 */
function splitRespectingBrackets(s: string, sep: string): string[] | null {
  const out: string[] = []
  let r = 0
  let quote = ''
  let bracket = false
  for (let a = 0; a < s.length; a++) {
    const ch = s[a]
    if (ch === '\\') {
      a = escapeAt(s, a) - 1
      if (a < 0) return null
    } else if (quote) {
      if (ch === quote) quote = ''
    } else if (ch === "'" || ch === '"') {
      if (!bracket) return null
      quote = ch
    } else if (ch === '[') {
      if (bracket) return null
      bracket = true
    } else if (ch === ']') {
      if (!bracket) return null
      bracket = false
    } else if (!bracket && s.startsWith(sep, a)) {
      out.push(s.slice(r, a).trim())
      a += sep.length - 1
      r = a + 1
    }
  }
  if (quote || bracket) return null
  out.push(s.slice(r).trim())
  return out.every(Boolean) ? out : null
}

/** 原版 `hnt`：解析 "容器选择器,列表 => 项选择器,列表"。 */
export function parseRule(rule: string): ParsedRule | null {
  if (parseCache.has(rule)) return parseCache.get(rule) ?? null
  let result: ParsedRule | null = null
  if (rule.length <= 512) {
    const halves = splitRespectingBrackets(rule, '=>')
    if (halves?.length === 2) {
      const containers = splitRespectingBrackets(halves[0], ',')
      const items = splitRespectingBrackets(halves[1], ',')
      if (
        containers &&
        items &&
        containers.length <= 8 &&
        items.length <= 8 &&
        [...containers, ...items].every(isValidSelector)
      ) {
        result = { containers, items }
      }
    }
  }
  if (parseCache.size >= 256) parseCache.clear()
  parseCache.set(rule, result)
  return result
}

/** 原版 `ynt`：元素自身 + 所有元素祖先（≤64 层）。 */
function ancestorChain(node: Node): Element[] | null {
  const out: Element[] = []
  let n: Node | null = node.nodeType === 1 ? node : node.parentNode
  while (n) {
    if (n.nodeType === 1) out.push(n as Element)
    if (out.length > 64) return null
    n = n.parentNode
  }
  return out
}

/** 原版 `rz`：带预算（8192）的 `matches` 缓存。 */
class MatchBudget {
  private remaining = 8192
  private cache = new WeakMap<Element, Map<string, boolean>>()

  matches(el: Element, selectors: readonly string[]): boolean {
    for (const sel of selectors) {
      let bySelector = this.cache.get(el)
      if (!bySelector) this.cache.set(el, (bySelector = new Map()))
      let value = bySelector.get(sel)
      if (value === undefined) {
        if (--this.remaining < 0) throw new Error('match budget exceeded')
        try {
          value = el.matches(sel)
        } catch {
          throw new Error('selector evaluation failed')
        }
        bySelector.set(sel, value)
      }
      if (value) return true
    }
    return false
  }
}

/** 原版 `Tnt`：为一个规则算分组计划。 */
function planForRule(
  flatNodes: Node[],
  rootNodes: Node[],
  rule: string,
  parsed: ParsedRule,
  extraInlineSelectors: string[],
  budget: MatchBudget,
): PlanResult {
  const chains = flatNodes.map(ancestorChain)
  if (chains.some((c) => !c)) return { status: 'unknown', reason: 'ancestor budget exceeded' }
  const typedChains = chains as Element[][]

  const matched = typedChains.map((chain) =>
    chain.find((el) => budget.matches(el, parsed.containers)),
  )
  const container = matched[0]
  if (!container || matched.some((m) => m !== container)) {
    return { status: 'no_match', reason: 'sources have no common nearest container' }
  }
  if (rootNodes.some((r) => r !== container && !container.contains(r))) {
    return { status: 'no_match', reason: 'container does not cover candidate roots' }
  }

  const owners: (Element | null)[] = []
  for (let p = 0; p < typedChains.length; p++) {
    const chain = typedChains[p]
    const at = chain.indexOf(container)
    if (at < 0) return { status: 'no_match', reason: 'source left container' }
    const inner = chain.slice(0, at).filter((el) => budget.matches(el, parsed.items))
    if (inner.length > 1) return { status: 'blocked', reason: 'nested items' }
    const owner = inner[0] ?? null
    if (
      owner &&
      chain.slice(chain.indexOf(owner) + 1, at + 1).some((el) => BODY_FLOW_TAGS[el.tagName])
    ) {
      return { status: 'blocked', reason: 'body flow between item and container' }
    }
    if (owner && extraInlineSelectors.length && budget.matches(owner, extraInlineSelectors)) {
      return { status: 'blocked', reason: 'item is protected by extraInline' }
    }
    owners.push(owner)
  }

  const groups: { owner: Element; flatNodes: Node[] }[] = []
  const preservedNodes: Node[] = []
  const seenOwners = new Set<Element>()
  let lastOwner: Element | null = null
  for (let p = 0; p < owners.length; p++) {
    const owner = owners[p]
    const node = flatNodes[p]
    if (!owner) {
      if (!/^[\p{N}\p{P}\p{S}\s]*$/u.test(node.textContent || '')) {
        return { status: 'blocked', reason: 'language text outside items' }
      }
      preservedNodes.push(node)
      lastOwner = null
      continue
    }
    const last = groups[groups.length - 1]
    if (last?.owner === owner && lastOwner === owner) {
      last.flatNodes.push(node)
    } else {
      if (seenOwners.has(owner)) return { status: 'blocked', reason: 'discontinuous item' }
      seenOwners.add(owner)
      groups.push({ owner, flatNodes: [node] })
    }
    lastOwner = owner
  }
  if (groups.length < 2) return { status: 'no_match', reason: 'fewer than two items' }
  if (groups.some((g) => !g.flatNodes.some((n) => n.textContent?.trim()))) {
    return { status: 'blocked', reason: 'empty item' }
  }
  return {
    status: 'valid',
    plan: { groups, preservedNodes, rule },
  }
}

function plansEqual(a: GroupingPlan, b: GroupingPlan): boolean {
  return (
    a.groups.length === b.groups.length &&
    a.preservedNodes.length === b.preservedNodes.length &&
    a.groups.every(
      (g, i) =>
        g.owner === b.groups[i].owner &&
        g.flatNodes.length === b.groups[i].flatNodes.length &&
        g.flatNodes.every((n, j) => n === b.groups[i].flatNodes[j]),
    ) &&
    a.preservedNodes.every((n, i) => n === b.preservedNodes[i])
  )
}

/** 原版 `bye`：对所有规则求计划，一致才 split。 */
export function computeGroupingPlan(
  flatNodes: Node[],
  rootNodes: Node[],
  rules: readonly string[],
  extraInlineSelectors: readonly string[] = [],
): { status: 'split'; plan: GroupingPlan } | { status: 'keep' | 'unknown'; reason: string } {
  if (!rules.length) return { status: 'keep', reason: 'no grouping rules' }
  if (rules.length > 64) return { status: 'unknown', reason: 'rule count exceeded' }
  if (!flatNodes.length || !rootNodes.length || flatNodes.length > 512) {
    return { status: 'unknown', reason: 'candidate source is unsupported or exceeds budget' }
  }
  const budget = new MatchBudget()
  let plan: GroupingPlan | null = null
  let blocked = false
  let invalid = 0
  try {
    for (const rule of rules) {
      if (typeof rule !== 'string') {
        invalid++
        continue
      }
      const parsed = parseRule(rule)
      if (!parsed) {
        invalid++
        continue
      }
      const result = planForRule(
        flatNodes,
        rootNodes,
        rule,
        parsed,
        [...extraInlineSelectors],
        budget,
      )
      if (result.status === 'blocked') blocked = true
      if (result.status === 'valid') {
        if (plan && !plansEqual(plan, result.plan)) {
          return { status: 'unknown', reason: 'conflicting grouping plans' }
        }
        plan ??= result.plan
      }
    }
  } catch (error) {
    return { status: 'unknown', reason: (error as Error).message }
  }
  if (plan) return { status: 'split', plan }
  if (blocked) return { status: 'unknown', reason: 'grouping protection blocked candidate' }
  return {
    status: 'keep',
    reason: invalid ? `${invalid} invalid grouping rule(s)` : 'no grouping rule matched',
  }
}

/** 原版 `Mnt`：计划结构完整性校验。 */
export function validatePlan(paragraph: Paragraph, plan: GroupingPlan): boolean {
  const flat: Node[] = paragraph.parts.map((p) => (p.type === 'element' ? p.element : p.node))
  const roots = collectRootNodes(paragraph.parts, paragraph.container)
  if (
    plan.groups.length < 2 ||
    flat.length < 2 ||
    new Set(flat).size !== flat.length ||
    flat.some((n) => !n.parentNode)
  )
    return false
  const flatSet = new Set(flat)
  const ancestors = new Set<Node>()
  const rootSet = new Set<Node>(roots)
  for (const node of flat) {
    let cur: Node | null = node
    let depth = 0
    while (cur && !rootSet.has(cur)) {
      ancestors.add(cur)
      cur = cur.parentNode
      if (++depth > 64) return false
    }
    if (!cur) return false
    ancestors.add(cur)
  }
  const ordered: Node[] = []
  const walk = (node: Node): void => {
    if (ancestors.has(node)) {
      if (flatSet.has(node)) {
        ordered.push(node)
        return
      }
      for (const child of node.childNodes) walk(child)
    }
  }
  for (const root of roots) walk(root)
  if (ordered.length !== flat.length || ordered.some((n, i) => n !== flat[i])) return false
  for (let p = 0; p < flat.length; p++) {
    for (let q = p + 1; q < flat.length; q++) {
      if (flat[p].contains(flat[q]) || flat[q].contains(flat[p])) return false
    }
  }
  const index = new Map(flat.map((n, i) => [n, i]))
  const usedOwners = new Set<Element>()
  const usedNodes = new Set<Node>()
  let lastIndex = -1
  for (const group of plan.groups) {
    const owner = group.owner
    if (
      !owner ||
      owner.nodeType !== 1 ||
      usedOwners.has(owner) ||
      group.flatNodes.length === 0 ||
      [...usedOwners].some((o) => o.contains(owner) || owner.contains(o))
    )
      return false
    usedOwners.add(owner)
    for (const node of group.flatNodes) {
      const idx = index.get(node)
      if (idx === undefined || idx <= lastIndex || usedNodes.has(node) || !owner.contains(node))
        return false
      usedNodes.add(node)
      lastIndex = idx
    }
  }
  for (const node of plan.preservedNodes) {
    if (!index.has(node) || usedNodes.has(node)) return false
    usedNodes.add(node)
  }
  if (usedNodes.size !== flat.length) return false
  const ungrouped = flat.filter((n) => !plan.groups.some((g) => g.flatNodes.includes(n)))
  if (
    ungrouped.length !== plan.preservedNodes.length ||
    ungrouped.some((n, i) => n !== plan.preservedNodes[i])
  )
    return false
  for (const group of plan.groups) {
    const first = index.get(group.flatNodes[0]) ?? -1
    if (
      (index.get(group.flatNodes[group.flatNodes.length - 1]) ?? -1) - first + 1 !==
      group.flatNodes.length
    )
      return false
  }
  return true
}
