/**
 * 仅译文模式的 **in-place mapping**：把译文写回原文的文本节点。
 *
 * 证据：recovery/wakaru-unpack/content_main/entry.js
 *   - `ode()`  (19768)：收集源/目标文本节点 → 配对 → 写回 `source.nodeValue`
 *   - `Cqe()`  (19673)：配对算法（结构键优先 + 顺序兜底 + 长度方向自检）
 *   - `Sqe()`  (19660)：按结构键分组
 *   - `zN()`  (19641)：结构键 = 父元素签名 + 元素序号 + 文本序号
 *   - `ide()`  (19589)：元素签名（tag / role / href / type / aria-label / title）
 *   - `nde()`  (19590)：收集文本节点（跳过纯空白，剔除尾部噪声）
 *   - `bqe()`  (19548)：噪声文本判定
 *   - `Tqe()`  (19551)：源文本与目标文本的合并（保留原文换行结构）
 *   - `tde()`  (19543)：「@ 开头」判定（社交平台 @提及）
 *   - `Z3()`  (19890)：还原（切回双语/原文模式时）
 *   - `wqe()`  (19859)：in-place 成功后给公共祖先加主题类与
 *     `data-imt-translation-only="1"`
 * 参见 docs/DESIGN.md §12.8。
 *
 * **为什么要做**：仅译文模式下原版**不插入译文元素**，
 * 而是把译文直接写进原文的文本节点（原文位置变成译文），
 * 再把自己的 wrapper 删掉。我们此前是「插入译文 + 原文照旧显示」，
 * 页面上会同时出现原文和译文。
 */

import type { ParagraphPart } from './scanner.ts'
import { AGENT_MARK_ATTR, TRANSLATION_ONLY_ATTR } from '../shared/constants.ts'

/**
 * in-place 成功后，公共祖先上的两个「归属标记」必须**成对**添加/移除。
 *
 * 原版 `wqe()` @19859 只加 `data-imt-translation-only`；本扩展额外加
 * `AGENT_MARK_ATTR` 供对比采集器区分两侧译文（`collect.ts` @148/@491）。
 * ⚠️ 采集器依赖的是**译文元素**上的标记，还原态容器不应残留 ——
 * 否则 `scanner.isOwnTranslation()` 会把该容器判成「自有译文」，
 * 切换模式 / 重新翻译时整段被永久跳过（2026-11-08 代码审查发现）。
 */
export function applyInPlaceOwnMarks(container: Element): void {
  container.setAttribute(TRANSLATION_ONLY_ATTR, '1')
  container.setAttribute(AGENT_MARK_ATTR, '1')
}

/** 与 `applyInPlaceOwnMarks()` 严格对称；原版 `Z3()` @19890 的 attributeAdjustments。 */
export function restoreInPlaceOwnMarks(container: Element): void {
  container.removeAttribute(TRANSLATION_ONLY_ATTR)
  container.removeAttribute(AGENT_MARK_ATTR)
}

/** 一个被改写的文本节点及其还原信息。 */
export interface InPlaceItem {
  /** 原文文本节点。 */
  node: Text
  /** 改写前的原文（还原用）。 */
  value: string
  /** 改写后写入的译文（还原前的一致性校验）。 */
  mapValue: string
}

/** in-place 结果。 */
export interface InPlaceResult {
  /** 是否成功（成功才写回）。 */
  ok: boolean
  /** 失败原因（对齐原版的 `reason`）。 */
  reason?: string
  /** 配对覆盖率 = 已配对源节点数 / 源节点总数。 */
  coverage: number
  /** 改写记录（`ok` 为真时有效）。 */
  items: InPlaceItem[]
}

/**
 * 元素签名（原版 `ide`）。
 *
 * ```js
 * let t = e.tagName.toLowerCase();
 * let n = t;
 * if (role) n += `|role:${role}`;
 * if (t === "a") n += `|href:${href}`;
 * if (t === "button" || t === "input") { if (type) n += `|type:${type}`; }
 * if (ariaLabel) n += `|aria:${ariaLabel}`;
 * if (title) n += `|title:${title}`;
 * ```
 */
export function elementSignature(element: Element): string {
  const tag = element.tagName.toLowerCase()
  let signature = tag
  const role = element.getAttribute('role')
  if (role) signature += `|role:${role}`
  if (tag === 'a') {
    signature += `|href:${element.getAttribute('href') || ''}`
  }
  if (tag === 'button' || tag === 'input') {
    const type = element.getAttribute('type')
    if (type) signature += `|type:${type}`
  }
  const ariaLabel = element.getAttribute('aria-label')
  if (ariaLabel) signature += `|aria:${ariaLabel}`
  const title = element.getAttribute('title')
  if (title) signature += `|title:${title}`
  return signature
}

/**
 * 结构键（原版 `zN`）：父元素签名 + 父元素在祖父里的序号 + 文本序号。
 *
 * 用于把「结构相同」的源文本节点与目标文本节点优先配对
 * （例如原文里的第 2 个 `<b>` 对上译文里的第 2 个 `<b>`）。
 */
export function nodeKey(node: Text): string {
  const parent = node.parentElement
  if (!parent) return 'unknown'
  const signature = elementSignature(parent)
  let textIndex = 0
  for (const child of parent.childNodes) {
    if (child === node) break
    if (child.nodeType === Node.TEXT_NODE) textIndex += 1
  }
  const elementIndex = parent.parentElement
    ? Array.prototype.indexOf.call(parent.parentElement.children || [], parent)
    : -1
  return `${signature}|eidx:${elementIndex}|tidx:${textIndex}`
}

/**
 * 噪声文本判定（原版 `bqe`）。
 *
 * 纯空白、全空白不间断空格、或连续三个以上的省略号/句点类标点。
 */
export function isNoiseText(node: Text): boolean {
  const text = node.nodeValue || ''
  const trimmed = text.trim()
  if (!trimmed) return true
  if (/^[\s\u00A0]+$/.test(text) && text.includes('\u00A0')) return true
  if (/^(?:\.|\u2026|\u22EF|\u3002|\u00B7|\u2022|\uFE19){3,}$/.test(trimmed)) return true
  return false
}

/**
 * 收集文本节点（原版 `nde(root, ctx, true)`）。
 *
 * 与原版的差别：原版还会在 `n === false` 时按排除项过滤
 * （`xqe`），in-place 路径恒为 `true`，故此处不重复该过滤。
 */
export function collectTextNodes(root: Node): Text[] {
  const result: Text[] = []
  const visit = (node: Node): void => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node as Text
      if (!(text.nodeValue || '').trim()) return
      result.push(text)
      return
    }
    for (const child of Array.from(node.childNodes)) visit(child)
  }
  visit(root)
  // 尾部噪声节点剔除（原版 `while (r.length && bqe(r[r.length - 1])) r.pop()`）
  while (result.length > 0 && isNoiseText(result[result.length - 1])) {
    result.pop()
  }
  return result
}

/**
 * 段落的**源文本节点**（原版 `nde()` 的口径）。
 *
 * 原版的 in-place 映射用 `nde(paragraph.rootNodes, ctx, true)` 收集源节点：
 * 段落里**所有**有内容的文本节点 —— **含「保留原文」元素内部的** ——
 * 按文档顺序；空白节点跳过，尾部噪声节点剔除（`bqe()`）。
 *
 * 我们扫描时把「保留原文」元素的文字排除在 `paragraph.nodes` 之外
 * （它们变成变量部件），所以这里按 `parts` 重建：
 * 文本部件取它自己，「保留原文」部件取它**内部的文本节点**。
 *
 * 两处偏差都会让源节点数对不上 → `Cqe()` 判「node count mismatch」
 * → in-place 全部退路（插入译文元素 + 清空原文）：
 * 1. 漏了「保留原文」元素内部的文本节点 → 源比目标**少**；
 * 2. 把空白文本节点也算进去 → 源比目标**多**。
 */
export function collectSourceTextNodes(parts: readonly ParagraphPart[]): Text[] {
  const result: Text[] = []
  for (const part of parts) {
    if (part.type === 'text') {
      if ((part.node.nodeValue ?? '').trim() !== '') result.push(part.node)
      continue
    }
    // 「保留原文」元素内部的文本节点（原版 `nde()` 会递归进去）
    for (const node of collectTextNodes(part.element)) result.push(node)
  }
  while (result.length > 0 && isNoiseText(result[result.length - 1])) {
    result.pop()
  }
  return result
}

/**
 * 源文本与目标文本的合并（原版 `Tqe`）。
 *
 * 原文有换行、译文没有换行时：译文替换**第一行**，
 * 其余行清空（换行符保留）—— 即译文落到第一行的位置，行数结构不变。
 */
export function mergeText(source: string, target: string): string {
  if (!source.includes('\n') || target.includes('\n')) return target
  const parts = source.split(/(\n+)/)
  const output: string[] = []
  let replaced = false
  for (const part of parts) {
    if (part.startsWith('\n')) {
      output.push(part)
    } else if (replaced) {
      output.push('')
    } else {
      output.push(target)
      replaced = true
    }
  }
  return output.join('')
}

/** 「@ 开头」判定（原版 `tde`）。 */
export function startsWithMention(text: string): boolean {
  return text.trim().startsWith('@')
}

/**
 * 配对（原版 `Cqe`）。
 *
 * 1. 源/目标节点数不等 → 直接失败（原版：文本节点必须一一对应）。
 * 2. 先按结构键配对（`Sqe` + `zN`）。
 * 3. 剩下的目标节点按顺序吃掉剩下的源节点。
 * 4. 自检：源长度差与目标长度差的**符号必须一致**，
 *    否则说明配错位（原文长的那句译文也该长）。
 */
export function pairTextNodes(
  sourceNodes: Text[],
  targetNodes: Text[],
): { ok: boolean; reason?: string; coverage: number; pairs: { source: Text; target: Text }[] } {
  if (sourceNodes.length !== targetNodes.length) {
    return {
      ok: false,
      reason: 'node count mismatch',
      coverage: 0,
      pairs: [],
    }
  }
  if (sourceNodes.length === 0) {
    return { ok: false, reason: 'no source text nodes', coverage: 0, pairs: [] }
  }

  // 阶段一：按结构键配对
  const groups = new Map<string, Text[]>()
  for (const node of sourceNodes) {
    const key = nodeKey(node)
    const list = groups.get(key)
    if (list) list.push(node)
    else groups.set(key, [node])
  }

  const byKey: { source: Text; target: Text }[] = []
  const usedSource = new Set<Text>()
  const usedTarget = new Set<Text>()
  for (const target of targetNodes) {
    const list = groups.get(nodeKey(target))
    if (list && list.length > 0) {
      const source = list.shift() as Text
      byKey.push({ source, target })
      usedSource.add(source)
      usedTarget.add(target)
    }
  }

  const leftoverSource = sourceNodes.filter((node) => !usedSource.has(node))
  const leftoverTarget = targetNodes.filter((node) => !usedTarget.has(node))

  // 阶段二：剩余目标按顺序吃掉剩余源
  const spare = [...leftoverSource]
  const pairs: { source: Text; target: Text }[] = []
  for (const target of targetNodes) {
    const matched = byKey.find((pair) => pair.target === target)
    if (matched) {
      pairs.push(matched)
      continue
    }
    const source = spare.shift()
    if (!source) {
      return { ok: false, reason: 'unpaired target node', coverage: 0, pairs: [] }
    }
    pairs.push({ source, target })
  }

  const coverage = pairs.length / sourceNodes.length
  const ok = pairs.length === sourceNodes.length && leftoverSource.length === leftoverTarget.length

  if (ok && pairs.length === sourceNodes.length) {
    const sourceLengths = pairs.map((pair) => (pair.source.nodeValue || '').length)
    const targetLengths = pairs.map((pair) => (pair.target.nodeValue || '').length)
    for (let i = 0; i < sourceLengths.length; i += 1) {
      for (let j = i + 1; j < sourceLengths.length; j += 1) {
        const sourceDelta = sourceLengths[i] - sourceLengths[j]
        const targetDelta = targetLengths[i] - targetLengths[j]
        const sourceDiffers =
          Math.abs(sourceDelta) > Math.max(Math.max(sourceLengths[i], sourceLengths[j]) * 0.4, 15)
        const targetDiffers =
          Math.abs(targetDelta) > Math.max(Math.max(targetLengths[i], targetLengths[j]) * 0.4, 15)
        if (sourceDiffers && targetDiffers && Math.sign(sourceDelta) !== Math.sign(targetDelta)) {
          return { ok: false, reason: 'length order mismatch', coverage: 0, pairs: [] }
        }
      }
    }
  }

  return { ok, coverage, pairs }
}

/**
 * 把译文写回原文文本节点。
 *
 * 成功条件与原版一致：节点数相等、配对自检通过。
 * 写回时：
 * - 链接里的「@ 提及」且译文为空 → 保留原文（原版 `ide(parent)` 含 `href:` 的分支）；
 * - 否则 `source.nodeValue = mergeText(原文, 译文)`。
 *
 * @param options.sourceNodes 段落的源文本节点（**需先剔除纯空白节点**）
 * @param options.targetNodes 译文容器里的文本节点
 */
export function mapTranslationInPlace(options: {
  sourceNodes: Text[]
  targetNodes: Text[]
}): InPlaceResult {
  const sourceNodes = options.sourceNodes.filter((node) => (node.nodeValue || '').trim())
  const targetNodes = options.targetNodes.filter((node) => (node.nodeValue || '').trim())

  const paired = pairTextNodes(sourceNodes, targetNodes)
  if (!paired.ok) {
    return { ok: false, reason: paired.reason, coverage: paired.coverage, items: [] }
  }

  const items: InPlaceItem[] = []
  for (const { source, target } of paired.pairs) {
    const original = source.nodeValue || ''
    const translated = target.nodeValue || ''
    const parent = source.parentElement
    const signature = parent ? elementSignature(parent) : ''
    // 链接里的 @提及：译文为空时保留原文（原版行为）
    if (signature.includes('href:') && startsWithMention(original) && !startsWithMention(translated)) {
      continue
    }
    const merged = mergeText(original, translated)
    source.nodeValue = merged
    items.push({ node: source, value: original, mapValue: merged })
  }

  return { ok: true, coverage: paired.coverage, items }
}

/**
 * 还原被 in-place 改写的文本节点（原版 `Z3`）。
 *
 * 只有当节点当前内容仍等于写入的译文时才还原
 * （页面若已被其它脚本改动过，就不覆盖）。
 */
export function restoreInPlace(items: InPlaceItem[]): void {
  for (const item of items) {
    if (!item.node.isConnected) continue
    if ((item.node.nodeValue ?? '').trim() === item.mapValue.trim()) {
      item.node.nodeValue = item.value
    }
  }
}
