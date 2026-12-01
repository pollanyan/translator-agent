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
 * 捕获当前选区。
 *
 * 对齐原版 `gxe()`（`entry.js:47342-47403`）。
 *
 * @param wrapperClass 我们译文容器的 class（剔除译文用）。
 * @returns 捕获到的选区；没有有效选区时返回 null。
 */
export function captureSelection(wrapperClass: string): CapturedSelection | null {
  const selection = document.getSelection()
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
