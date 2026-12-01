/**
 * 鼠标悬停翻译的**段落定位**（原版 v1.35.4）。
 *
 * 原版证据（`recovery-v1.35.4-unpack/wakaru-unpack/content_main/entry.js`）：
 * - 入口 `q3e()`（:38332-38372）：
 *   ```js
 *   function q3e(rule, t, n) { return Ult(Nx, Ox, rule, t, n); }
 *   ```
 *   （`Nx` / `Ox` = 最近的 mouse clientX / clientY）
 * - `Ult()`（:38332-38372）：
 *   ```js
 *   let o = Lne(e, t, rule, i);           // caretPositionFromPoint / caretRangeFromPoint
 *   if (o == null) { return; }
 *   if (o instanceof HTMLElement) { return o; }
 *   let a = ()=>{
 *     let u = i.document.elementFromPoint(e, t);
 *     if (!u) { return; }
 *     let c = UR(u, e, t);               // shadowRoot.elementFromPoint 递归（最多 100 层）
 *     if (c === u) {
 *       if (u.nodeName === "BUTTON") { return u; }
 *       return undefined;
 *     }
 *     return G3e(c, r);
 *   };
 *   let s = ()=>{
 *     try {
 *       o.setStartBefore(o.startContainer);
 *       o.setEndAfter(o.startContainer);
 *     } catch (error) { _.debug("get mouse over word fail", error); }
 *     let u = o.getBoundingClientRect();
 *     if (!(u.left > e || u.right < e || u.top > t || u.bottom < t)) {
 *       return G3e(o.startContainer, r);
 *     }
 *   };
 *   let l;
 *   if (o.startContainer.nodeType !== Node.TEXT_NODE) { l = a(); } else { l = s(); }
 *   return l;
 *   ```
 * - `caretPositionFromPoint` 实现 `Lne()`（`content_main/Tte_2.js:2757-2795`）：
 *   Chromium 用 `document.caretPositionFromPoint`；Firefox 退化到
 *   `document.caretRangeFromPoint`。
 * - 向上提升到块级容器 `V3e()`（:38374-38410）：
 *   ```js
 *   function V3e(e, t) {
 *     let e_parentNode = e.parentNode;
 *     if (e_parentNode.nodeName === "BODY" || dV(e_parentNode)) { return e; }
 *     while (e_parentNode && e_parentNode.nodeName !== "BODY" && !dV(e_parentNode) && BR(e_parentNode, t)) {
 *       let r = e_parentNode.parentNode;
 *       if (r && dV(r)) { break; }
 *       e_parentNode = r;
 *     }
 *     return e_parentNode;
 *   }
 *   ```
 *   ⇒ 沿父链向上，**跳过行内元素**（`BR()` = 「不是块级元素」），
 *   停在第一个块级祖先。
 *
 * ⚠️ **作用范围是整段**（原版把容器子树重新交给段落引擎 `Sh()` 切分），
 * 鼠标只用来定位「哪一段」。
 */

/** 块级元素判定（行内元素继续向上提升）。 */
const INLINE_TAGS = new Set([
  'A',
  'ABBR',
  'B',
  'BDI',
  'BDO',
  'BR',
  'CITE',
  'CODE',
  'DATA',
  'DFN',
  'EM',
  'I',
  'KBD',
  'MARK',
  'Q',
  'RP',
  'RT',
  'RUBY',
  'S',
  'SAMP',
  'SMALL',
  'SPAN',
  'STRONG',
  'SUB',
  'SUP',
  'TIME',
  'U',
  'VAR',
  'WBR',
])

/**
 * 判断元素是否**不是**块级元素（原版 `BR()`，`Tte_2.js:2434-2443`）。
 */
function isInlineElement(element: Element): boolean {
  if (INLINE_TAGS.has(element.tagName)) return true
  const display = getComputedStyle(element).display
  return display === 'inline' || display === 'inline-block'
}

/**
 * 向上提升到块级容器（原版 `V3e()` + `G3e()`，`entry.js:38374-38410`）。
 *
 * 原版逐字：
 * ```js
 * function V3e(e, t) {
 *   let e_parentNode = e.parentNode;
 *   if (e_parentNode.nodeName === "BODY" || dV(e_parentNode)) { return e; }   // ← 返回 e 本身
 *   while (e_parentNode && e_parentNode.nodeName !== "BODY" && !dV(e_parentNode) && BR(e_parentNode, t)) {
 *     let r = e_parentNode.parentNode;
 *     if (r && dV(r)) { break; }
 *     e_parentNode = r;
 *   }
 *   return e_parentNode;
 * }
 * function G3e(e, t) {
 *   if (e.nodeType === Node.TEXT_NODE || BR(e, t)) { return V3e(e, t); }
 *   return e;
 * }
 * ```
 * ⇒ **从 `e.parentNode` 起步**：父节点是 BODY ⇒ 返回 `e` 自己；
 * 否则沿父链**跳过行内元素**（`BR()` = 不是块级元素），停在第一个块级祖先。
 *
 * @param node 起始节点（文本节点或元素）。
 */
export function liftToBlockContainer(node: Node): HTMLElement | null {
  // 原版 `G3e()`：文本节点 ⇒ 走提升；元素且已是块级 ⇒ 直接用它。
  const isText = node.nodeType === Node.TEXT_NODE
  const element = isText ? node.parentNode : node
  if (!(element instanceof HTMLElement)) return null
  if (!isText && !isInlineElement(element)) return element

  let parent: HTMLElement | null = element.parentElement
  if (!parent) return element
  if (parent.nodeName === 'BODY') {
    // 原版：父节点是 BODY ⇒ 返回**自己**（不是 BODY）。
    return element
  }
  while (
    parent &&
    parent.nodeName !== 'BODY' &&
    parent instanceof HTMLElement &&
    isInlineElement(parent)
  ) {
    const next: HTMLElement | null = parent.parentElement
    if (next instanceof HTMLElement && next.tagName === 'BODY') {
      parent = next
      break
    }
    parent = next
  }
  return parent instanceof HTMLElement ? parent : element
}

/**
 * 在 shadow DOM 里递归找命中点（原版 `UR()`，`Tte_2.js:2797-2815`）。
 *
 * @param element 起始元素。
 * @param x 视口横坐标。
 * @param y 视口纵坐标。
 * @param depth 递归深度（上限 100，原版同）。
 */
function resolveShadowElement(
  element: Element,
  x: number,
  y: number,
  depth = 0,
): HTMLElement | null {
  if (depth > 100) return element instanceof HTMLElement ? element : null
  const root = element.shadowRoot
  if (!root) return element instanceof HTMLElement ? element : null
  const hit = root.elementFromPoint(x, y)
  if (!hit || hit === element) return element instanceof HTMLElement ? element : null
  return resolveShadowElement(hit, x, y, depth + 1)
}

/**
 * 定位鼠标所在的段落容器（原版 `q3e()` / `Ult()`）。
 *
 * @param x 视口横坐标。
 * @param y 视口纵坐标。
 * @param doc 目标文档（iframe 用）。
 * @returns 段落容器元素；定位不到返回 null。
 */
export function locateParagraph(
  x: number,
  y: number,
  doc: Document = document,
): HTMLElement | null {
  // 1) Chromium：`caretPositionFromPoint`（原版 `Lne()`，:2757-2795）
  const docWithCaret = doc as Document & {
    caretPositionFromPoint?: (x: number, y: number) => CaretPosition | null
    caretRangeFromPoint?: (x: number, y: number) => Range | null
  }
  let range: Range | null = null
  if (typeof docWithCaret.caretPositionFromPoint === 'function') {
    const position = docWithCaret.caretPositionFromPoint(x, y)
    if (position) {
      const offsetNode = position.offsetNode
      if (offsetNode instanceof HTMLElement) {
        // 原版：命中元素本身 ⇒ 直接用（shadowRoot 场景另走 `UR()`）。
        const parent = offsetNode.parentNode
        // 原版 `Lne()`：`if (a?.parentNode?.shadowRoot) { return a.parentNode; }`
        // ⇒ 命中点在 shadow root 里 ⇒ 返回其宿主（light DOM 里的那个元素）。
        if (parent instanceof ShadowRoot) {
          return parent.host instanceof HTMLElement ? parent.host : null
        }
        const shadowChild = [...offsetNode.childNodes].find(
          (node): node is HTMLElement => node instanceof HTMLElement && Boolean(node.shadowRoot),
        )
        if (shadowChild) {
          return resolveShadowElement(shadowChild, x, y)
        }
        if (offsetNode.nodeType !== Node.TEXT_NODE) return null
      }
      try {
        const created = doc.createRange()
        created.setStart(offsetNode, position.offset)
        created.setEnd(offsetNode, position.offset)
        range = created
      } catch {
        range = null
      }
    }
  } else if (typeof docWithCaret.caretRangeFromPoint === 'function') {
    // 2) Firefox 退化路径（原版 `Lne()` 的 else 分支）
    range = docWithCaret.caretRangeFromPoint(x, y)
  }

  if (range) {
    // 原版 `Ult()` 的 `s()` 分支：文本节点 ⇒ 用「整节点」的 range，
    // 命中鼠标才返回。
    //
    // ⚠️ 原版逐字是 `o.setStartBefore(o.startContainer); o.setEndAfter(o.startContainer);`
    // —— 对**文本节点**调用 `setStartBefore` 会抛（文本节点没有兄弟），
    // 原版用 try/catch 吞掉（`entry.js:38357-38360` 的 `_.debug("get mouse over word fail")`），
    // 于是 range 仍是「光标位置」⇒ `getBoundingClientRect()` 给出**光标处**的矩形，
    // 用它判断鼠标是否命中。
    if (range.startContainer.nodeType === Node.TEXT_NODE) {
      try {
        range.setStartBefore(range.startContainer)
        range.setEndAfter(range.startContainer)
      } catch {
        // 原版吞掉异常继续（range 保持光标位置）
      }
      const rect = range.getBoundingClientRect()
      const hit = !(rect.left > x || rect.right < x || rect.top > y || rect.bottom < y)
      if (hit) return liftToBlockContainer(range.startContainer)
      // 光标矩形没命中（零宽高）⇒ 退化到 `elementFromPoint` 分支。
    }
    // 原版 `Ult()` 的 `a()` 分支：非文本节点 ⇒ `elementFromPoint`。
    const hit = doc.elementFromPoint(x, y)
    if (!hit) return null
    const resolved = resolveShadowElement(hit, x, y)
    if (!resolved || resolved === hit) {
      // 原版：`BUTTON` 直接返回；其它元素返回 undefined（不翻译）。
      if (hit instanceof HTMLElement && hit.tagName === 'BUTTON') return hit
      return null
    }
    return liftToBlockContainer(resolved)
  }

  // 3) 两条 caret API 都不可用 ⇒ 退化到 `elementFromPoint`。
  const fallbackHit = doc.elementFromPoint(x, y)
  if (!fallbackHit) return null
  const fallbackResolved = resolveShadowElement(fallbackHit, x, y)
  return fallbackResolved ? liftToBlockContainer(fallbackResolved) : null
}
