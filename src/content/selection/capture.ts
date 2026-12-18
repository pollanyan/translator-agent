/**
 * 划词翻译的**选区捕获**（原版 v1.36.5）。
 *
 * 证据：`v1.36.5 content_main.js`：
 * - `wKe()` @4322100、`Xoe()` 上下文 @4323380、`rjt/ojt` Shadow DOM 根收集、
 *   `nR()` 跳过规则 @1371453。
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
  /** 是否落在 `<textarea>` 里。 */
  inTextField: boolean
}

const CONTEXT_SEGMENT_LIMIT = 200

/** 原版自有 UI 的 host id 前缀（含本项目历史 `imt-` 前缀）。 */
const OWN_HOST_PREFIXES = ['immersive-translate-', 'imt-']
const CAPTION_WINDOW_ID = 'immersive-translate-caption-window'

/** 原版 `nR()` 的跳过正则。 */
const SKIP_EMAIL_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/gi
const SKIP_LONG_DIGITS_RE = /^\d{11,}$/gi
const SKIP_THOUSANDS_RE = /^\d{1,3}(,\d{3})*(\.\d+)?$/gi

/** 判断文本是否应跳过划词（邮箱 / 11 位以上纯数字 / 千分位数字）。 */
export function shouldSkipSelectionText(text: string): boolean {
  const trimmed = text.trim()
  if (!trimmed) return true
  return (
    new RegExp(SKIP_EMAIL_RE.source, 'i').test(trimmed) ||
    new RegExp(SKIP_LONG_DIGITS_RE.source, 'i').test(trimmed) ||
    new RegExp(SKIP_THOUSANDS_RE.source, 'i').test(trimmed)
  )
}

/**
 * 取选区所在节点的上下文窗口（前一段 + 本段 + 后一段）。
 *
 * 对齐原版 `Xoe()` @4323380（以 `selection.baseNode` 的 `parentElement` 为自身节点）。
 */
export function buildContextText(
  range: Range | null,
  wrapperClass: string,
  selection?: Selection | null,
): string {
  if (!range) return ''
  const baseNode =
    (selection as (Selection & { baseNode?: Node | null }) | null | undefined)?.baseNode ??
    range.startContainer
  const rawBase =
    (baseNode as Node & { textContent?: string | null }).textContent ??
    range.startContainer.textContent ??
    ''
  const element = baseNode instanceof Element ? baseNode : (baseNode as Node).parentElement
  if (!element) return rawBase
  const segment = (node: Element | null): string => {
    if (!node) return ''
    const clone = node.cloneNode(true) as Element
    clone.querySelectorAll(`font.${wrapperClass}`).forEach((n) => n.remove())
    return clone.textContent?.slice(0, CONTEXT_SEGMENT_LIMIT) ?? ''
  }
  const previous = segment(element.previousElementSibling)
  const next = segment(element.nextElementSibling)
  const self = segment(element) || rawBase.slice(0, CONTEXT_SEGMENT_LIMIT)
  return `${previous}\n${self}\n${next}`
}

function isOwnShadowRoot(root: ShadowRoot): boolean {
  const id = root.host?.id ?? ''
  if (id === CAPTION_WINDOW_ID) return false
  return OWN_HOST_PREFIXES.some((prefix) => id.startsWith(prefix))
}

function isShadowRootLike(node: unknown): node is ShadowRoot {
  return (
    typeof node === 'object' &&
    node !== null &&
    (node as { nodeType?: number }).nodeType === 11 &&
    'host' in (node as Record<string, unknown>)
  )
}

function pushShadowRoot(list: Array<ShadowRoot | Document>, node: unknown): void {
  const root = (node as { shadowRoot?: ShadowRoot | null } | null)?.shadowRoot
  if (root && root.mode === 'open') pushUnique(list, root)
}

function pushUnique(list: Array<ShadowRoot | Document>, node: unknown): void {
  if (!node) return
  if (list.includes(node as ShadowRoot | Document)) return
  if (isShadowRootLike(node) && isOwnShadowRoot(node)) return
  list.push(node as ShadowRoot | Document)
}

/** 原版 `Yct()`：收集能查到当前选区的所有根（含 open shadow root）。 */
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
  const point = event as MouseEvent
  pushShadowRoot(list, doc.elementFromPoint?.(point.clientX ?? 0, point.clientY ?? 0) ?? null)
  pushUnique(list, doc)
  return list
}

/** 原版 `Zct()`/`ojt()`：在候选根里取第一个非空选区。 */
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
 * 捕获当前选区（原版 `wKe()` @4322100）。
 *
 * @param wrapperClass 译文容器 class（剔除上下文里的译文）。
 * @param event 传入时按原版走 `composedPath()` 收集 ShadowRoot 根。
 * @param options 可选 `ignoreSelectionCollapsed`；`selection` 可直接指定。
 */
export function captureSelection(
  wrapperClass: string,
  event?: Event,
  options: { ignoreSelectionCollapsed?: boolean; selection?: Selection | null } = {},
): CapturedSelection | null {
  const doc = typeof document === 'undefined' ? null : document
  if (!doc) return null

  // `<textarea>` 内选中（原版 :4322280 起）
  const active = doc.activeElement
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

  const selection =
    options.selection !== undefined
      ? options.selection
      : event
        ? resolveSelection(event, doc)
        : doc.getSelection()
  if (!selection) return null

  // 原版 `ignoreSelectionCollapsed` 允许折叠选区（只用于状态缓存）
  if (!options.ignoreSelectionCollapsed && selection.isCollapsed) return null
  const text = selection.toString()
  if (text.trim() === '') return null
  const range = selection.rangeCount > 0 ? selection.getRangeAt(0) : null
  if (!range) return null

  return {
    text,
    range,
    rect: range.getBoundingClientRect(),
    contextText: buildContextText(range, wrapperClass, selection),
    inTextField: false,
  }
}

/** 选区的可点击矩形列表（原版 `ujt()` 中的 rects 过滤）。 */
export function selectableRects(range: Range | null): DOMRect[] {
  if (!range) return []
  const out: DOMRect[] = []
  for (const rect of Array.from(range.getClientRects())) {
    if (rect.width === 0 && rect.height === 0) continue
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
    if (!hit) continue
    const style = getComputedStyle(hit)
    if (style.userSelect === 'none' || style.webkitUserSelect === 'none') continue
    out.push(rect)
  }
  return out
}
