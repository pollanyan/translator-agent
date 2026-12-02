/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * 仅译文模式的 **in-place mapping**：把译文写回原文的文本节点。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js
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
 * 参见 docs/delivery/DESIGN.md §12.8。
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
 * 段落的**源文本节点**（原版 `nde(rootNodes, ctx, true)` 的口径）。
 *
 * 原版 in-place 映射用 `nde(paragraph.rootNodes, ctx, true)` 收集源节点：
 * 段落 rootNodes **真实 DOM 子树**里**所有**有内容的文本节点 ——
 * 含行内包装（维基 editsection 的 `[` `]` 括号）内部的，按文档顺序；
 * 空白节点跳过，尾部噪声节点剔除（`bqe()`）。
 *
 * 关键：原版遍历的是真实 DOM 子树，不是「部件列表」。`parts` 只会列出
 * 扫描器关心的文本/保留原文部件，**不会**列出 editsection 那种纯行内
 * 包装里的文本（`[` `]`）——但那些文本是译文引擎实际吐回、且原版 in-place
 * 成功配对的一部分。若只按 `parts` 重建源节点，源节点数系统性偏少 →
 * `Cqe()` 判「node count mismatch」→ 退化成 classic replacement（摘除原文
 * rootNodes + 插入译文），把原版本应保留的标题也解包成 span（F-033 / P4-C3 漏译）。
 *
 * 故此处做法（与原版一致、且与 `collectRootNodes` 同口径）：
 * 先从 `parts` 反推 rootNodes —— 每个部件向上回溯到 `container` 的**直接子节点**
 * （与 `collectRootNodes` 完全相同，保证「摘除 / 收集」同源）；
 * 再对每棵 root 子树跑 `nde` 口径递归收集，从而把 `parts` 没列出来的
 * 行内包装文本也一并收进来。root 互为 `container` 的同级子节点，不会嵌套，
 * 故不会重复计数。
 */
export function collectSourceTextNodes(
  parts: readonly ParagraphPart[],
  container: Element,
): Text[] {
  const roots = new Set<Node>()
  for (const part of parts) {
    const start: Node = part.type === 'text' ? part.node : part.element
    if (!container.contains(start)) continue
    let current: Node = start
    while (current.parentElement && current.parentElement !== container) {
      current = current.parentElement
    }
    // 直达 container 的直接子节点（文本节点其父即 container；元素节点其父也是）
    if (current !== container && current.parentNode === container) roots.add(current)
  }
  const ordered = Array.from(container.childNodes).filter((node) => roots.has(node))
  const result: Text[] = []
  for (const root of ordered) {
    collectTextNodesInto(root, result)
  }
  // 尾部噪声节点剔除（原版 `while (r.length && bqe(r[r.length - 1])) r.pop()`）
  while (result.length > 0 && isNoiseText(result[result.length - 1])) {
    result.pop()
  }
  return result
}

/**
 * 递归收集有内容的文本节点（原版 `nde` 的树遍历，不含尾部噪声剔除）。
 * 与 `collectTextNodes` 的区别：后者会对**单次调用**的结果做尾部噪声裁剪，
 * 这里由上层 `collectSourceTextNodes` 在合并多棵 root 子树后统一裁剪一次，
 * 避免把中段合法的噪声节点误删。
 */
function collectTextNodesInto(root: Node, out: Text[]): void {
  if (root.nodeType === 3) {
    const text = root as Text
    if ((text.nodeValue || '').trim()) out.push(text)
    return
  }
  for (const child of Array.from(root.childNodes)) collectTextNodesInto(child, out)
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
    if (
      signature.includes('href:') &&
      startsWithMention(original) &&
      !startsWithMention(translated)
    ) {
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

/**
 * 译文 DOM 里的标题标签解包为行内 `<span>`（仅译文模式失败退路用）。
 *
 * 原版 `Lce()` @2247950 / `LN()` @2256833 把译文包进
 * `<font class="…">`（行内容器）；实测原版仅译文模式的 `visible` 里
 * **0 个 FONT 块**，即译文 wrapper 内不产生 `p/li/h1-h6` 等内容块元素
 * （采集器 `COLLECT_SCRIPT` 的 `SEL_BLOCK` 口径）。
 *
 * 翻译引擎会把原文的 `<h2 id=…>` 结构随译文一起返回（P4 的章节标题），
 * 若原样塞进 `<font>`，页面上就多出 H2/H3/H4 内容块；仅译文模式阈值是
 * 0 容差，这些块会被判成「多译」。解包后译文文本一字不少，只是不再
 * 冒充页面内容块 —— 与原版 DOM 形态一致。
 */
export function unwrapTranslationHeadings(root: ParentNode): void {
  for (const heading of Array.from(root.querySelectorAll('h1,h2,h3,h4,h5,h6'))) {
    const span = (heading.ownerDocument ?? document).createElement('span')
    while (heading.firstChild) span.appendChild(heading.firstChild)
    heading.replaceWith(span)
  }
}

/** 被摘除的原文 rootNode 及其还原位置（原版 `os()` / `nO()` 的配对记录）。 */
export interface RemovedRootNode {
  node: Node
  parent: Node
  /** 摘除前的下一个兄弟节点；还原时用来插回原位。 */
  nextSibling: Node | null
}

/**
 * 段落的原文 rootNodes（原版 `wce()` @16927 的口径）。
 *
 * 原版从段落第一个文本节点起沿 `nextSibling` 收集到最后一个，因此
 * rootNodes 是**公共祖先容器下的一组连续兄弟节点**（元素或文本节点），
 * 而不是逐个文本节点；`os()` @22883 摘除的正是这一组。
 *
 * 我们扫描时只留 `parts`，故按每个 part 向上回溯到 `container` 的直接子节点，
 * 去重后按文档顺序返回。`container` 本身、非其后代的 part 都不会被摘除。
 */
export function collectRootNodes(parts: readonly ParagraphPart[], container: Element): Node[] {
  const found = new Set<Node>()
  for (const part of parts) {
    const start: Node = part.type === 'text' ? part.node : part.element
    if (!container.contains(start)) continue
    let current: Node = start
    while (current.parentElement && current.parentElement !== container) {
      current = current.parentElement
    }
    if (current !== container && current.parentNode === container) found.add(current)
  }
  return Array.from(container.childNodes).filter((node) => found.has(node))
}

/**
 * 摘除原文 rootNodes（原版 `os()` @22883：`t.parentNode?.removeChild(t)`）。
 *
 * ⚠️ 必须**真正从 DOM 摘除**：仅清空文本节点、或设 `display:none`，
 * 都会留下空壳元素；采集器按内容块遍历 DOM，空壳仍会被计入可见文本
 * （Edge P4-C4 的 31 段空 H2/H3/H4 多译即由此而来）。
 * 原版 in-place 失败走 `o1()` 插入译文 + `os(rootNodes)` 摘除原文，
 * 而成功路径只 `os(targetNodes)` 删自己的 wrapper —— 两侧不可混用。
 */
export function removeRootNodes(nodes: readonly Node[]): RemovedRootNode[] {
  const removed: RemovedRootNode[] = []
  for (const node of nodes) {
    const parent = node.parentNode
    if (!parent || node === parent) continue
    removed.push({ node, parent, nextSibling: node.nextSibling })
    parent.removeChild(node)
  }
  return removed
}

/**
 * 插回原文 rootNodes（原版 `nO()` @21940 的 DOM 回归动作）。
 *
 * 必须**倒序**还原：连续兄弟 A/B/C 一起摘除时，A 记住的 `nextSibling`
 * 是 B、B 记住的是 C，只有先放回 C 再放回 B、A，三次 `insertBefore`
 * 才有有效的锚点，否则会退化为 `appendChild` 把顺序打乱。
 *
 * @param before 译文 wrapper（可选）。原版 `nO()` 把原文插到 wrapper
 *   之前/之后（`translationPosition` 决定），不会让后插入的 wrapper
 *   把原文挤到末尾。`nextSibling` 已失效时用它当锚点。
 */
export function restoreRootNodes(
  removed: readonly RemovedRootNode[],
  before: Node | null = null,
): void {
  for (let i = removed.length - 1; i >= 0; i -= 1) {
    const { node, parent, nextSibling } = removed[i]
    if (node.isConnected) continue
    if (nextSibling && nextSibling.parentNode === parent) {
      parent.insertBefore(node, nextSibling)
    } else if (before && before.parentNode === parent) {
      parent.insertBefore(node, before)
    } else {
      parent.appendChild(node)
    }
  }
}
