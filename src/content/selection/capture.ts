/**
 * 划词翻译的**选区捕获**（原版 v1.35.4）。
 *
 * 原版证据（`recovery-v1.35.4-unpack/wakaru-unpack/content_main/entry.js`）：
 * - 捕获选区 `gxe()`（:47342-47403）：
 *   ```js
 *   let a = n ?? e.getSelection();
 *   if (a && (o || !a?.isCollapsed)) {
 *     let s = a.toString();
 *     if (s.trim() === "") { ep(); Bo = null; return; }
 *     let l = a.rangeCount > 0 ? a.getRangeAt(0) : null;
 *     if (!l) { ep(); Bo = null; return; }
 *     if (s !== Bo?.text) {
 *       let u = UV(a);
 *       Bo = { text: s, range: l, rect: l.getBoundingClientRect(), contextText: u };
 *     }
 *   }
 *   ```
 *   ⇒ 文本取 `getSelection().toString()`（**不是** `range.text`），
 *   定位取 `rangeCount` 的**第 0 个** range。
 * - 上下文窗口 `UV()`（:47559-47590）：
 *   ```js
 *   let o = (d)=>{ let g = d.cloneNode(true);
 *     g.querySelectorAll(`font.${jt}`).forEach((p)=>p.remove());
 *     return g?.textContent?.slice(0,200) || ""; };
 *   let l = o(n_parentElement.previousElementSibling);
 *   let u = o(n_parentElement.nextElementSibling);
 *   let c = o(n_parentElement) || n_textContent;
 *   return `${l}\n${c}\n${u}`;
 *   ```
 *   ⇒ 前一个兄弟 + 自身 + 后一个兄弟，各截 **200 字**，用 `\n` 拼接；
 *   克隆节点后剔除 `font.<targetWrapperClass>`（避免译文污染上下文）。
 * - `<textarea>` 内选中是**另一条分支**（:47347-47360）：
 *   ```js
 *   let l = s.value, u = s.selectionStart||0, c = s.selectionEnd||0;
 *   if (u !== c) { let d = l.substring(u,c);
 *     if (d.trim() !== "") { Bo = { text: d, range: null, rect, contextText: l }; return; } }
 *   ```
 *   ⇒ 取 `value.substring(selectionStart, selectionEnd)`，上下文 = 整个 value。
 * - contenteditable 判定 `Fhe()`（:3516-3522）：选区落在
 *   `[contenteditable="true"]` 内 ⇒ 视为「输入框」，不是划词。
 */

/** 捕获到的选区。 */
export interface CapturedSelection {
  /** 选中的原文（`getSelection().toString()`）。 */
  text: string
  /** 选区 range（textarea 内选中时为 null）。 */
  range: Range | null
  /** 选区外接矩形（视口坐标）。 */
  rect: DOMRect | null
  /** 上下文窗口（前一段 + 本段 + 后一段）。 */
  contextText: string
  /** 是否落在 `<textarea>` / `<input>` 里。 */
  inTextField: boolean
}

/** 上下文窗口每段的截断长度（原版 `UV()` 的 `slice(0,200)`）。 */
const CONTEXT_SEGMENT_LIMIT = 200

/**
 * 本扩展自己的 shadow root 宿主 id 前缀。
 *
 * 原版是 `q = "immersive-translate"`，本项目按 D-173 用户裁决用 `imt-`
 * （`#imt-modal-root` 等）。原版 `Qct()` 用它**排除自己的 UI shadow root**，
 * 不让用户的划词落到 toast / modal 上。
 */
const OWN_PREFIX = 'imt-'

/**
 * 取选区所在节点的上下文窗口（前一段 + 本段 + 后一段）。
 *
 * 对齐原版 `UV()`（`entry.js:47559-47590`）。
 *
 * @param range 选区 range。
 * @param wrapperClass 我们译文容器的 class（用于从克隆节点里剔除）。
 */
export function buildContextText(range: Range | null, wrapperClass: string): string {
  if (!range) return ''
  const baseNode = range.startContainer
  const element = baseNode instanceof Element ? baseNode : baseNode.parentElement
  if (!element) return ''
  const parent = element.parentElement
  const segment = (node: Element | null): string => {
    if (!node) return ''
    const clone = node.cloneNode(true) as Element
    // 原版剔除 `font.${jt}`（译文容器）⇒ 克隆节点里不能带译文。
    clone.querySelectorAll(`font.${wrapperClass}`).forEach((n) => n.remove())
    return clone.textContent?.slice(0, CONTEXT_SEGMENT_LIMIT) ?? ''
  }
  const previous = parent ? segment(parent.previousElementSibling) : ''
  const self = segment(parent) || element.textContent?.slice(0, CONTEXT_SEGMENT_LIMIT) || ''
  const next = parent ? segment(parent.nextElementSibling) : ''
  return `${previous}\n${self}\n${next}`
}

/**
 * 判断选区是否落在可编辑元素里（原版 `Fhe()`，`entry.js:3516-3522`）。
 *
 * 原版：
 * ```js
 * return !!(e_commonAncestorContainer instanceof Element &&
 *   e_commonAncestorContainer.closest('[contenteditable="true"], [contenteditable=""]'));
 * ```
 */
export function isInsideEditable(range: Range | null): boolean {
  if (!range) return false
  const node = range.commonAncestorContainer
  if (!(node instanceof Element)) return false
  return Boolean(node.closest('[contenteditable="true"], [contenteditable=""]'))
}

/**
 * 判断一个节点是不是**本扩展自己的** shadow root（原版 `Qct()`）。
 *
 * 原版：`let n = e.host?.id || ""; return n.startsWith(`${q}-`) && n !== `${q}-caption-window``
 * （`q = "immersive-translate"`）。语义 = 「宿主 id 以本扩展前缀开头，
 * 且不是选区浮标那个根」——**排除自己的 UI**，不让用户的划词落在 toast / modal 里。
 *
 * 本项目前缀是 `imt-`（D-173 用户裁决），浮标根不启用 Shadow DOM ⇒ 只需前缀判据。
 */
function isOwnShadowRoot(root: ShadowRoot): boolean {
  return (root.host?.id ?? '').startsWith(OWN_PREFIX)
}

/** 原版 `OV(e)`：`nodeType === 11 && 'host' in e`（DocumentFragment 且有 host）。 */
function isShadowRootLike(node: unknown): node is ShadowRoot {
  return (
    typeof node === 'object' &&
    node !== null &&
    (node as { nodeType?: number }).nodeType === 11 &&
    'host' in (node as Record<string, unknown>)
  )
}

/**
 * 原版 `RV(e, t)`：把一个节点的 **open shadow root** 推入候选表。
 * （`closed` 模式的 shadow root 取不到 `getSelection()` ⇒ 跳过。）
 */
function pushShadowRoot(list: Array<ShadowRoot | Document>, node: unknown): void {
  const root = (node as { shadowRoot?: ShadowRoot | null } | null)?.shadowRoot
  if (root && root.mode === 'open') pushUnique(list, root)
}

/** 原版 `Q8(e, t)`：去重推入，但**排除本扩展自己的 shadow root**。 */
function pushUnique(list: Array<ShadowRoot | Document>, node: unknown): void {
  if (!node) return
  if (list.includes(node as ShadowRoot | Document)) return
  if (isShadowRootLike(node) && isOwnShadowRoot(node)) return
  list.push(node as ShadowRoot | Document)
}

/**
 * 原版 `Yct(e, t)`：收集**能查到当前选区**的所有根。
 *
 * ```js
 * function Yct(e, t) {
 *   let n = [], r = e.composedPath?.() || [];
 *   for (let i of r) {
 *     OV(i) && Q8(n, i), RV(n, i);                    // path 项若是 shadow root ⇒ 收；再收它的 shadowRoot
 *     let o = i;
 *     if (typeof o.getRootNode != "function") continue;
 *     let a = o.getRootNode();
 *     OV(a) && Q8(n, a)                              // 该节点所属的 shadow root ⇒ 收
 *   }
 *   return RV(n, e.target), RV(n, t.document.elementFromPoint(e.clientX, e.clientY)), Q8(n, t.document), n
 * }
 * ```
 *
 * 用途（由调用方 `Zct()` 证实）：选区在 Shadow DOM 里时
 * `document.getSelection()` 取不到 ⇒ 要逐个 shadow root 试 `getSelection()`。
 * 收集顺序 = `composedPath()` 顺序（最内层在前）⇒ 最内层选区优先。
 */
export function collectSelectionRoots(event: Event, doc: Document): Array<ShadowRoot | Document> {
  const list: Array<ShadowRoot | Document> = []
  const path = event.composedPath?.() ?? []
  for (const node of path) {
    if (isShadowRootLike(node)) pushUnique(list, node)
    pushShadowRoot(list, node)
    const target = node as { getRootNode?: () => Node }
    if (typeof target.getRootNode !== 'function') continue
    let root: Node
    try {
      root = target.getRootNode()
    } catch {
      continue
    }
    if (isShadowRootLike(root)) pushUnique(list, root)
  }
  pushShadowRoot(list, event.target)
  // 原版 `t.document.elementFromPoint(e.clientX, e.clientY)` —— 事件可能是
  // `Event`（`selectionchange`，没有坐标），此时按 `0,0` 兜底（与原版不同的事件源，
  // 但不影响主路径：`mouseup` 一定带坐标）。
  const point = event as MouseEvent
  pushShadowRoot(list, doc.elementFromPoint?.(point.clientX ?? 0, point.clientY ?? 0) ?? null)
  pushUnique(list, doc)
  return list
}

/**
 * 原版 `Zct(e, t)`：在候选根里逐个取 `getSelection()`，
 * **返回第一个非空选区**；都空则回退 `t.getSelection()`。
 *
 * ```js
 * function Zct(e, t) {
 *   let n = null;
 *   for (let r of Yct(e, t)) {
 *     let i = Kct(r, t);                    // r.getSelection()
 *     if (n || (n = i), i && i.rangeCount > 0 && i.toString().trim() !== "") return i
 *   }
 *   return n ?? t.getSelection()
 * }
 * ```
 *
 * ⚠️ 注意原版的「记住第一个」：`n || (n = i)` ⇒ 若所有根都空，返回**第一个**根的
 * selection（而不是 `document` 的）—— 这里逐字照抄。
 */
export function resolveSelection(event: Event, doc: Document): Selection | null {
  const roots = collectSelectionRoots(event, doc)
  let first: Selection | null = null
  for (const root of roots) {
    const getSelection = (root as { getSelection?: () => Selection | null }).getSelection
    const selection = typeof getSelection === 'function' ? getSelection.call(root) : null
    if (!first) first = selection
    if (selection && selection.rangeCount > 0 && selection.toString().trim() !== '')
      return selection
  }
  return first ?? doc.getSelection()
}

/**
 * 捕获当前选区。
 *
 * 对齐原版 `gxe()`（`entry.js:47342-47403`）。
 *
 * @param wrapperClass 我们译文容器的 class（剔除译文用）。
 * @param event 触发捕获的事件（`mouseup` / `selectionchange`）。
 *   传入时按原版 `Zct()` 走 `composedPath()` 收集候选根（**Shadow DOM 内选得中**）；
 *   不传则退回 `document.getSelection()`（原版 popup / 右键菜单的
 *   `globalThis.getSelection()` 路径）。
 * @returns 捕获到的选区；没有有效选区时返回 null。
 */
export function captureSelection(wrapperClass: string, event?: Event): CapturedSelection | null {
  const docForRoots = typeof document === 'undefined' ? null : document
  const selection =
    event && docForRoots ? resolveSelection(event, docForRoots) : document.getSelection()
  if (!selection) return null

  // `<textarea>` / `<input>` 内选中（:47347-47360）。
  const active = document.activeElement
  if (active instanceof HTMLTextAreaElement && active.selectionStart !== active.selectionEnd) {
    const value = active.value
    const start = active.selectionStart ?? 0
    const end = active.selectionEnd ?? 0
    const text = value.substring(start, end)
    if (text.trim() !== '') {
      return {
        text,
        range: null,
        rect: active.getBoundingClientRect(),
        contextText: value,
        inTextField: true,
      }
    }
  }

  if (selection.isCollapsed) return null
  const text = selection.toString()
  if (text.trim() === '') return null
  const range = selection.rangeCount > 0 ? selection.getRangeAt(0) : null
  if (!range) return null

  return {
    text,
    range,
    rect: range.getBoundingClientRect(),
    contextText: buildContextText(range, wrapperClass),
    inTextField: false,
  }
}

/**
 * 选区的**可点击矩形**列表（原版浮标定位用）。
 *
 * 原版 `edt()`（`entry.js:47645-47705`）：遍历 `getClientRects()`，
 * 过滤掉 `user-select: none` 的矩形（那些不可选、不该放浮标）。
 *
 * @param range 选区 range。
 */
export function selectableRects(range: Range | null): DOMRect[] {
  if (!range) return []
  const out: DOMRect[] = []
  for (const rect of Array.from(range.getClientRects())) {
    if (rect.width === 0 && rect.height === 0) continue
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
    if (!hit) continue
    const style = getComputedStyle(hit)
    if (style.userSelect === 'none') continue
    out.push(rect)
  }
  return out
}
