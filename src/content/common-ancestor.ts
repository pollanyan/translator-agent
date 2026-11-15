/**
 * 原版「段落公共祖先容器」（`commonAncestorContainer`）的计算。
 *
 * 源码出处（v1.34.4）：
 * - `content_main/mK_2.js:11488` `export function GC(e, t, n)`；
 * - 调用点 `content_main/entry.js:17540`（`VGe()` 内）
 *   `let commonAncestorContainer_1 = GC(flatNodes, commonAncestorContainer, filterRule)`，
 *   失败（返回 null）时回退成传入的 `commonAncestorContainer`（W:17542-17544）；
 * - `VGe()` W:17569 把结果作为 `commonAncestorContainer` 字段返回。
 *
 * `GC()` 原文（mK_2.js:11488-11508）：
 * ```js
 * export function GC(e, t, n) {
 *     if (!e.length) return null;
 *     let r = e.map((i)=>{
 *         let o = new Set;
 *         while((i = i.parentNode) && (o.add(i), i !== t));
 *         return o;
 *     });
 *     for (let i of r[0]){
 *         if (i.nodeType === Node.ELEMENT_NODE || i.nodeType === Node.DOCUMENT_FRAGMENT_NODE) {
 *             if (_s(i, n.atomicBlockSelectors)) continue;
 *             if (r.every((o)=>o.has(i))) return i;
 *         }
 *     }
 *     return null;
 * }
 * ```
 *
 * 语义拆解（逐句照抄，不做「等价改写」）：
 * 1. `e` = flatNodes（段落的所有扁平节点）。⚠️ **2026-11-15 走读更正**：
 *    原版 flatNodes **同时含文本节点与元素节点**，不是「只存元素节点」：
 *    - `x(D)`（`entry.js:17321`，`D.nodeType === TEXT_NODE` 分支）push **文本节点**；
 *    - `x(G)`（`entry.js:17290`，`Sr(G, stayOriginalSelectors) && !Y` 分支，
 *      即命中「保留原文」且非块级）push **元素节点** `G`；
 *    - `x()`（`entry.js:17511-17520`）末尾 `p.flatNodes.push(w)` 是**无条件**的；
 *      `wN()` W:16953 只决定 push 前要不要先 `v()` 切段，**不是入列过滤器**。
 *    旧注释把 `wN()` 里的 `nodeType === ELEMENT_NODE || DOCUMENT_FRAGMENT_NODE`
 *    误当成了入列条件，实为「是否取 `Jd(t)`（shadowRoot）」的判定。
 *    `t` = 遍历容器（上界）；`n` = filterRule（用到 `atomicBlockSelectors`）。
 * 2. 每个节点向上收集祖先链。⚠️ **上界 `t` 自身在链里**：
 *    `while((i = i.parentNode) && (o.add(i), i !== t))` 里逗号运算符**先**
 *    执行 `o.add(i)` 再判断 `i !== t` ⇒ `t` 被加入集合后循环才停止，
 *    即链 = 「从 parent 到 t（含 t）」，**不含 t 之上的祖先**。
 *    当 `t` 为 null 时链一路走到 `document`。
 * 3. 遍历**第一个**节点的祖先链（插入顺序 = 由近及远），取第一个
 *    「在**所有**节点的祖先链里都存在」的祖先 ⇒ 即公共祖先中**最深**的那个。
 * 4. 命中 `atomicBlockSelectors` 的祖先**跳过继续向上找**（`continue`），
 *    不是直接返回 —— 这一条与本项目 `commonAncestor()` 不同。
 * 5. 找不到返回 `null`，调用方回退到传入的 `commonAncestorContainer`。
 *
 * 原版 `commonAncestorContainer` 的**初值** = 元素节点的 `parentNode`
 * （`entry.js:17519` `S(p, A, A.computedStyle)` → `w.commonAncestorContainer = A`），
 * 这也是 `VGe()` W:17542-17544 的回退值来源。
 *
 * ⚠️ **与本项目 `scanner.ts` 的 `commonAncestor(nodes)` 不等价**（取证结论）：
 * | | 原版 `GC()` | 本项目 `commonAncestor()` |
 * | --- | --- | --- |
 * | 输入 | flatNodes（**文本节点 + stayOriginal 元素节点**） | 仅 `Text[]` |
 * | 公共祖先 | 所有节点祖先链的公共部分 | 包含**全部**文本节点的最深元素 |
 * | atomic | 命中 `atomicBlockSelectors` 的祖先跳过 | 无此跳过 |
 * | 边界 | 上界 `t` 含在链内，t 之上不再上溯 | 无上界（找不到回 `document.body`） |
 *
 * 因此阶段 2 的稳定窗口判定**不能**复用 `paragraph.container`，
 * 必须另算一个只读字段，且**不得**改 `paragraph.container`
 * （它决定译文落点，改动会动 32/32 快照）。
 *
 * ⚠️ **2026-11-15 定案（F-039）**：原版的译文落点**就是**
 * `VGe()` 返回的 `commonAncestorContainer`（`zp()` 第三参 `n`，
 * `entry.js:22901-22962`），即 `GC(flatNodes, …)` 的结果。
 * 本项目把 `GC()` 结果放进了只读的 `commonAncestorContainer` 字段，
 * 却仍用 `commonAncestor(Text[])` 当落点 ⇒ 当段落含 stayOriginal
 * 元素节点时，两侧公共祖先不同。快照矩阵 P2 唯一 1 条落点差异
 * （`Authority control databases`）就是这个偏差，详见
 * `ALIGNMENT-ORIGINAL.md` F-039。**改落点会动 32/32，须按方案核对后动手，
 * 不得用补丁逐个凑。** 此处只更正取证事实，不改行为。
 */

/** 原版 `GC()` 需要的最小上下文（`n.atomicBlockSelectors`）。 */
export interface CommonAncestorRule {
  atomicBlockSelectors?: readonly string[]
}

const ELEMENT_NODE = 1
const DOCUMENT_FRAGMENT_NODE = 11

/** 原版 `_s(i, n.atomicBlockSelectors)`（mK_2.js 内置选择器匹配，自身命中）。 */
function matchesAtomic(element: Element, selectors: readonly string[] | undefined): boolean {
  if (!selectors || selectors.length === 0) return false
  for (const selector of selectors) {
    try {
      if (element.matches(selector)) return true
    } catch {
      // 无效选择器 → 跳过（原版同样容忍）
    }
  }
  return false
}

/**
 * 原版 `GC(e, t, n)`：求 flatNodes 的公共祖先容器。
 *
 * @param nodes flatNodes（原版 `VGe()` 的 `flatNodes`）。
 * @param bound 上界容器 `t`；祖先链**包含**它自身，但不含它之上的祖先。
 * @param rule filterRule（用 `atomicBlockSelectors`）。
 * @returns 公共祖先容器；找不到返回 `null`（调用方按原版回退）。
 */
export function findCommonAncestorContainer(
  nodes: readonly Node[],
  bound: Node | null,
  rule: CommonAncestorRule | undefined,
): Element | null {
  if (nodes.length === 0) return null
  const chains: Set<Node>[] = []
  for (const node of nodes) {
    const chain = new Set<Node>()
    let current: Node | null = node.parentNode
    // 原版：`(o.add(i), i !== t)` —— 先入链再判上界 ⇒ t 在链内。
    while (current) {
      chain.add(current)
      if (current === bound) break
      current = current.parentNode
    }
    chains.push(chain)
  }
  const first = chains[0] as Set<Node>
  for (const candidate of first) {
    if (candidate.nodeType !== ELEMENT_NODE && candidate.nodeType !== DOCUMENT_FRAGMENT_NODE) {
      continue
    }
    const element = candidate as Element
    if (matchesAtomic(element, rule?.atomicBlockSelectors)) continue
    if (chains.every((chain) => chain.has(candidate))) return element
  }
  return null
}

/**
 * 原版 `VGe()` W:17540-17544 的回退语义：
 * `GC(...)` 返回 null 时用传入的 `commonAncestorContainer` 顶上。
 */
export function resolveCommonAncestorContainer(
  nodes: readonly Node[],
  bound: Node | null,
  fallback: Element,
  rule: CommonAncestorRule | undefined,
): Element {
  return findCommonAncestorContainer(nodes, bound, rule) ?? fallback
}
