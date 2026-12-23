/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * 译文 / loading 元素的**插入锚点**计算与插入。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main-entry-auto/entry.js
 *
 * - `u1()` @22873-22881 —— 算出插入锚点：
 *   ```js
 *   function u1(e, t, n) {
 *     if (t) {
 *       if ((n || e.config.translationPosition) == "before") return t[0];
 *       return t[t.length - 1].nextSibling;
 *     }
 *     return null;
 *   }
 *   ```
 *   `t` = 段落的 rootNodes（源文本节点的顶层元素）。
 *   - `before` ⇒ 锚点 = **第一个** rootNode；
 *   - `after`  ⇒ 锚点 = **最后一个 rootNode 的 nextSibling**。
 *
 * - `zp()` @22901-22964 —— 按锚点插入（唯一的 DOM 插入函数）：
 *   ```js
 *   function zp(e, sibling, n, r, i, o) {
 *     let translationPosition = i || e.config.translationPosition;
 *     if (!n) return false;
 *     if (o && sibling) {
 *       let s = du(sibling, -1);
 *       if (H9(s)) { I.warn("[imt-insert-skip] duplicate wrapper detected", {...}); return false; }
 *     }
 *     if (translationPosition == "before" && !sibling && n.childNodes.length) {
 *       let firstChild = n.childNodes[0];
 *       if (o) {
 *         let l = du(firstChild, 1);
 *         if (H9(l)) { I.warn("[imt-insert-skip] duplicate wrapper detected", {...}); return false; }
 *       }
 *       r.forEach((l) => { Et("dom_insert_count"); n.insertBefore(l, firstChild); });
 *       return true;
 *     }
 *     if (sibling) { r.forEach((s) => { sibling.parentNode?.insertBefore(s, sibling); }); }
 *     else {
 *       if (o) {
 *         let s = du(n.lastChild, -1);
 *         if (H9(s)) { I.warn("[imt-insert-skip] duplicate wrapper detected", {...}); return false; }
 *       }
 *       r.forEach((s) => { n.appendChild(s); });
 *     }
 *     return true;
 *   }
 *   ```
 *   ⇒ 第 6 参 `o` = 「重复译文 wrapper 检测」开关，共**三处**探针：
 *   ① `sibling` 存在 ⇒ `du(sibling, -1)`；
 *   ② `before` 分支内 ⇒ `du(firstChild, 1)`；
 *   ③ `else`（append）分支 ⇒ `du(n.lastChild, -1)`。
 *
 * - `du()` @22842-22855 —— 沿指定方向找第一个「有意义的」相邻节点
 *   （跳过纯空白文本节点）：
 *   ```js
 *   function du(e, t) {
 *     let n = e;
 *     while (n) {
 *       if (n.nodeType === Node.TEXT_NODE) { if ((n.textContent || "").trim()) return n; }
 *       else if (n.nodeType === Node.ELEMENT_NODE && !KWe(n)) return n;
 *       n = t === -1 ? n.previousSibling : n.nextSibling;
 *     }
 *     return null;
 *   }
 *   ```
 *   ⚠️ 原版的元素分支还要求 `!KWe(n)`（`KWe()` = 带 `DATA_LONG_BREAK_BR/HR`
 *   属性的长换行元素）。那两个常量在原版 `Se.js` 里没有字面定义、只以别名导入，
 *   **v0.0.70 之前本项目不产生长换行标记** ⇒ 该条件恒为真；
 *   **v0.0.71（补 F-082 长段落自动换行）之后本项目也会产生这两个标记**
 *   ⇒ 这里接上等价判定。
 *
 * - `H9()` @22829-22834 —— 「是不是译文 wrapper」：
 *   ```js
 *   function H9(e) { if (!e || !eg(e)) return false; return e.classList.contains(Rt); }
 *   ```
 *   `Rt` = `immersive-translate-target-wrapper` = 本项目 `TARGET_WRAPPER`。
 *
 * ⚠️ **与旧实现的差别（v0.0.56 / F-072，2026-11-24）**：
 * 旧实现把 loading 插到**段落容器外面**（容器的下一个兄弟）、
 * 把译文 wrapper 直接 `appendChild` 到容器末尾 ⇒ 与原版「紧邻 rootNodes」
 * 不一致。后果（实测，对比矩阵 P2-C1）：
 * loading 插入引起的 MutationObserver 变更，其 target 落在**段落容器之外**
 * ⇒ 原版 `vge()` 的 dirty-root 折算（`closest('[data-imt-p="1"]')`）命中**更大的祖先**
 * ⇒ `c2()` 把那一大片容器的译文全部清掉（实测 307 个 wrapper）
 * ⇒ **视口外的段落永久丢译文**（「漏译 7/197」）。
 * 原版 loading 与译文都插在**容器内部**（`zp` 的 `n` = `commonAncestorContainer`），
 * 且 loading 走 `o=true`（重复 wrapper 检测）。
 */

import { DATA_LONG_BREAK_BR, DATA_LONG_BREAK_HR, TARGET_WRAPPER } from '../shared/constants.ts'

/**
 * 插入锚点。
 *
 * - `before` = 插到 `node` 之前；
 * - `append` = 追加到容器末尾。
 *
 * `duplicateProbeDirection` 记录原版 `zp()` 在这条分支上用于
 * 「重复译文 wrapper 检测」的 `du()` 方向（`-1` = previousSibling / `1` = nextSibling）。
 */
export type InsertAnchor =
  | { kind: 'before'; node: Node; duplicateProbeDirection: -1 | 1 }
  | { kind: 'append'; duplicateProbeDirection: -1 | 1 }

/** 原版 `H9()`：元素且带译文 wrapper 类（`Rt`）。 */
function isTargetWrapper(node: Node | null): boolean {
  return !!node && node.nodeType === 1 && (node as Element).classList.contains(TARGET_WRAPPER)
}

/**
 * 原版 `KWe()`（entry.js:22835-22842）：元素带长换行标记（`<br>` / `<hr>`）。
 *
 * ```js
 * function KWe(e) {
 *   if (!e || e.nodeType !== Node.ELEMENT_NODE) return false;
 *   let t = e;
 *   return t.getAttribute(DATA_LONG_BREAK_BR) === "1" || t.getAttribute(DATA_LONG_BREAK_HR) === "1";
 * }
 * ```
 */
function isLongBreakElement(node: Node): boolean {
  if (node.nodeType !== 1) return false
  const element = node as Element
  return (
    element.getAttribute(DATA_LONG_BREAK_BR) === '1' ||
    element.getAttribute(DATA_LONG_BREAK_HR) === '1'
  )
}

/**
 * 原版 `du()`：从 `node` 起沿指定方向找第一个「有意义的」相邻节点。
 * 纯空白文本节点跳过；**长换行元素跳过**（原版 `!KWe(n)`）；其它元素直接命中。
 */
function meaningfulSibling(node: Node | null, direction: -1 | 1): Node | null {
  let current = node
  while (current) {
    if (current.nodeType === 3) {
      if ((current.textContent ?? '').trim()) return current
    } else if (current.nodeType === 1) {
      if (!isLongBreakElement(current)) return current
    }
    current = direction === -1 ? current.previousSibling : current.nextSibling
  }
  return null
}

/**
 * 原版 `u1()` + `zp()` 的锚点判定。
 *
 * @param container 段落公共祖先容器（原版 `commonAncestorContainer`）
 * @param rootNodes 段落的 rootNodes（原版 `paragraph.rootNodes`）
 * @param position  `translationPosition`：`before` / `after`
 */
export function resolveInsertAnchor(
  container: Element,
  rootNodes: readonly Node[],
  position: 'before' | 'after',
): InsertAnchor {
  const first = rootNodes.length > 0 ? rootNodes[0] : undefined
  const last = rootNodes.length > 0 ? rootNodes[rootNodes.length - 1] : undefined
  let sibling: Node | null = null
  if (position === 'before') {
    sibling = first ?? null
  } else if (last) {
    sibling = last.nextSibling
  }
  // 原版 `zp()` 第一分支：`before` 且没有 sibling ⇒ 插到容器第一个子节点之前；
  // 重复检测探针 = `du(firstChild, 1)`。
  const firstChild = container.childNodes.length > 0 ? container.childNodes[0] : undefined
  if (position === 'before' && !sibling && firstChild) {
    return { kind: 'before', node: firstChild, duplicateProbeDirection: 1 }
  }
  // 原版 `zp()` 的 `sibling` 分支 ⇒ 插到 sibling 之前；
  // 重复检测探针 = `du(sibling, -1)`。
  if (sibling) {
    return { kind: 'before', node: sibling, duplicateProbeDirection: -1 }
  }
  // 原版 `zp()` 的 `else`（append）分支 ⇒ 追加到容器末尾；
  // 重复检测探针 = `du(n.lastChild, -1)`。
  return { kind: 'append', duplicateProbeDirection: -1 }
}

/** 原版 `zp()` 第 6 参 `o` 的等价开关。 */
export interface InsertOptions {
  /**
   * 原版 `zp()` 的 `o`：**开启「重复译文 wrapper」检测**。
   * 命中即跳过插入（原版 `I.warn("[imt-insert-skip] duplicate wrapper detected")`）。
   */
  checkDuplicate?: boolean
}

/**
 * 原版 `zp()` 的「重复译文 wrapper」检测（`du()` + `H9()`）。
 *
 * 探针基准：append 分支取容器最后一个子节点，其余分支取锚点节点本身；
 * 再按 `duplicateProbeDirection` 沿兄弟链找第一个有意义的节点，
 * 命中译文 wrapper 类 ⇒ 判定为重复。
 */
function hasDuplicateWrapper(container: Element, anchor: InsertAnchor): boolean {
  const base = anchor.kind === 'append' ? container.lastChild : anchor.node
  const probe = meaningfulSibling(base, anchor.duplicateProbeDirection)
  return isTargetWrapper(probe)
}

/**
 * 原版 `zp()` 的告警载荷（三个分支各不相同）。
 *
 * 原版（`content_main.js` @2551921 / @2552132 / @2552449）：
 * - sibling 分支：`{translationPosition:a, sibling:t, meaningfulSibling:s}`
 * - firstChild 分支：`{translationPosition:a, firstChild:s, meaningfulSibling:l}`
 * - append 分支：`{translationPosition:a, lastChild:n.lastChild, meaningfulSibling:s}`
 *
 * ⚠️ 2026-12-12（F-365）：此前我方只给 `{anchor, probeDirection}` ——
 * 既**字段名对不上**，也让调试面板把对象显示成 `[object Object]`
 * （用户截图：问题标题是 `[imt-insert-skip] duplicate wrapper detected [object Object]`）。
 * ⇒ 改成与原版**同名同义**的字段，并给出**可读**的节点描述。
 */
function describeNode(node: Node | null): string | null {
  if (!node) return null
  if (node.nodeType === 1) {
    const element = node as Element
    const className = element.className?.toString().trim()
    return `<${element.tagName.toLowerCase()}${className ? ` class="${className}"` : ''}>`
  }
  if (node.nodeType === 3) return `#text(${JSON.stringify((node.textContent ?? '').slice(0, 60))})`
  return `#${node.nodeType}`
}

/**
 * 构造与原版一致的告警载荷。
 *
 * ⚠️ 原版三个分支的**探针基准不同**，载荷字段也不同 ⇒ 这里按分支分别给。
 */
function duplicateWarningPayload(
  container: Element,
  anchor: InsertAnchor,
  probe: Node | null,
): Record<string, unknown> {
  const base: Record<string, unknown> = {
    translationPosition: anchor.kind === 'append' ? 'after' : 'before',
    meaningfulSibling: describeNode(probe),
  }
  if (anchor.kind === 'append') {
    // 原版 append 分支：`lastChild: n.lastChild`
    base.lastChild = describeNode(container.lastChild)
  } else if (anchor.duplicateProbeDirection === 1) {
    // 原版 firstChild 分支：`firstChild: s`（= 容器第一个子节点）
    base.firstChild = describeNode(container.firstChild)
  } else {
    // 原版 sibling 分支：`sibling: t`（= 锚点节点本身）
    base.sibling = describeNode(anchor.node)
  }
  return base
}

/**
 * 原版 `zp()` 的插入动作：按锚点把节点插进去（保持传入顺序）。
 *
 * 原版 `zp()` 是 `sibling.parentNode.insertBefore(s, sibling)` ——
 * 锚点的父节点才是真正的落点（rootNodes 都是容器的直接子节点 ⇒ 父节点即容器）。
 *
 * @returns 是否真的插入了（`false` = 被重复检测拦下或没有节点可插）。
 */
export function insertAtAnchor(
  container: Element,
  anchor: InsertAnchor,
  nodes: Node | Node[],
  options: InsertOptions = {},
): boolean {
  const list = Array.isArray(nodes) ? nodes : [nodes]
  if (list.length === 0) return false
  if (options.checkDuplicate && hasDuplicateWrapper(container, anchor)) {
    const base = anchor.kind === 'append' ? container.lastChild : anchor.node
    const probe = meaningfulSibling(base, anchor.duplicateProbeDirection)
    // ⚠️ 2026-12-23（F-378）：不要把对象直接作为第二个实参 —— Chrome 的
    // `chrome://extensions/?errors=` 会把对象实参 `String()` 成 `[object Object]`
    // 并拼进错误标题（用户截图即此症状）；而且该页会收集 `console.warn` / `console.error`。
    // 改为把可读载荷格式化进消息本身，且用 `console.debug`（该页不收集 debug）
    // —— 诊断仍留在 DevTools。
    const payload = duplicateWarningPayload(container, anchor, probe)
    console.debug(`[imt-insert-skip] duplicate wrapper detected ${JSON.stringify(payload)}`)
    return false
  }
  if (anchor.kind === 'before') {
    const parent = anchor.node.parentNode
    if (!parent) {
      container.append(...list)
      return true
    }
    for (const node of list) parent.insertBefore(node, anchor.node)
    return true
  }
  container.append(...list)
  return true
}
