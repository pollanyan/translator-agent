/**
 * **抽屉可拖拽调宽**（2026-12-12 · F-363 续）。
 *
 * 原版证据：`recovery-v1.35.4-unpack/original-1354/options_v2.js`
 * - `Kn()`（@2379374）：抽屉外壳，`resizable:!0` + `resizeStorageKey` 时渲染
 *   `div.settings-v2-drawer-resize-handle`（`role="separator"`），
 *   并把宽度写在行内 style：`{"--settings-v2-drawer-width": `${N}px`}`。
 * - `hk(e)`（@2377849）：`max(480, e - 48)` ⇒ **最大宽度 = 视口宽 - 48**。
 * - `yk(e,t)`（@2377890）：`min(hk(t), max(480, e))` ⇒ **钳制到 [480, 视口宽-48]**。
 * - `N4e()`（@2377946）：从 `localStorage` 读宽度（`Number(...)`，非有限或 ≤0 ⇒ null）。
 * - `gV()`（@2378083）：写 `localStorage`（`String(Math.round(n))`）。
 * - 拖拽 `z`（@2382200 附近）：`pointerdown` 记 `{pointerId, startX, startWidth,
 *   currentWidth, isRtl}`；`pointermove` 算 `startWidth + (clientX - startX) * (isRtl?1:-1)`
 *   再钳制；`pointerup` / `pointercancel` 落盘。
 * - 键盘 `G`：`ArrowLeft` / `ArrowRight` ±24px（RTL 反向）、`Home` ⇒ 480、
 *   `End` ⇒ `hk(innerWidth)`；带 `altKey`/`ctrlKey`/`metaKey` 时忽略。
 * - 窄屏（`matchMedia("(max-width: 600px)")`）不启用拖拽。
 *
 * ⚠️ 我方**没有 React 状态机** ⇒ 把 React 的 `useState`/`useEffect` 拆成
 * 显式函数：状态放在 CSS 变量 + 类名上，事件直接绑 DOM。
 */

/** 抽屉把手最小宽度（原版 `yk()` / `hk()` 的下界 480）。 */
export const DRAWER_MIN_WIDTH = 480

/**
 * 最大宽度：视口宽 - 48（原版 `hk(e) = max(480, e - 48)`）。
 */
export function drawerMaxWidth(viewportWidth: number): number {
  return Math.max(DRAWER_MIN_WIDTH, viewportWidth - 48)
}

/**
 * 把宽度钳制到合法区间（原版 `yk(e,t) = min(hk(t), max(480, e))`）。
 */
export function clampDrawerWidth(width: number, viewportWidth: number): number {
  return Math.min(drawerMaxWidth(viewportWidth), Math.max(DRAWER_MIN_WIDTH, width))
}

/**
 * 从 `localStorage` 读回宽度（原版 `N4e()`）。
 *
 * ⚠️ 原版：非有限数或 ≤0 ⇒ `null`（用默认宽度）；读出来也要过一遍钳制。
 */
export function readStoredDrawerWidth(
  storage: Pick<Storage, 'getItem'> | null,
  key: string,
  viewportWidth: number,
): number | null {
  if (!storage || !key) return null
  try {
    const raw = storage.getItem(key)
    if (raw === null) return null
    const value = Number(raw)
    if (!Number.isFinite(value) || value <= 0) return null
    return clampDrawerWidth(value, viewportWidth)
  } catch {
    return null
  }
}

/**
 * 写入宽度（原版 `gV()`：`String(Math.round(n))`）。
 */
export function writeStoredDrawerWidth(
  storage: Pick<Storage, 'setItem'> | null,
  key: string,
  width: number,
): void {
  if (!storage || !key) return
  try {
    storage.setItem(key, String(Math.round(width)))
  } catch {
    /* localStorage 不可用时忽略（原版同样吞掉异常） */
  }
}

/** 拖拽过程中的状态（原版 `k.current`）。 */
interface DragState {
  pointerId: number
  startX: number
  startWidth: number
  currentWidth: number
  isRtl: boolean
}

/**
 * 取元素的计算样式（**不依赖裸 `getComputedStyle`**）。
 *
 * ⚠️ 裸 `getComputedStyle` 只存在于浏览器全局 ⇒ 在 jsdom / Node 里会
 * `ReferenceError` ⇒ 用元素的 `ownerDocument.defaultView` 取，
 * 取不到时回退 `{}`（`direction` 缺失 ⇒ 按 LTR 处理）。
 */
function computedDirection(element: HTMLElement): string {
  const view = element.ownerDocument?.defaultView
  if (!view) return 'ltr'
  try {
    return view.getComputedStyle(element).direction
  } catch {
    return 'ltr'
  }
}

/**
 * 当前是否处于窄屏（原版 `matchMedia("(max-width: 600px)")`）。
 *
 * ⚠️ 同样不依赖裸 `matchMedia` ⇒ 取不到时按**不窄屏**处理（桌面端）。
 */
function isNarrowViewport(element: HTMLElement): boolean {
  const view = element.ownerDocument?.defaultView
  if (!view?.matchMedia) return false
  try {
    return view.matchMedia('(max-width: 600px)').matches
  } catch {
    return false
  }
}

/** 把宽度写到抽屉的行内 style（CSS 变量）。 */
function applyWidth(drawer: HTMLElement, width: number): void {
  drawer.style.setProperty('--settings-v2-drawer-width', `${width}px`)
}

/**
 * 给抽屉装上可拖拽调宽能力。
 *
 * ⚠️ **量的是「面板」不是「dialog」**：原版 `F()`（@2382200 附近）读
 * `S.current.getBoundingClientRect().width`，`S` 是
 * `.settings-v2-drawer-panel` 的 ref（`Kn()` 里 `c("div",{ref:S,class:"settings-v2-drawer-panel"})`）
 * ⇒ 面板宽度才是抽屉宽度。
 * ⚠️ 误量 dialog 会拿到 **100vw**（`inset:0` 的全屏层）⇒ 起点就错 ⇒ 拖一下直接撞上界。
 *
 * @param drawer 抽屉元素（`.settings-v2-drawer`）
 * @param panel 面板元素（`.settings-v2-drawer-panel`，**宽度基准**）
 * @param handle 把手元素（`.settings-v2-drawer-resize-handle`）
 * @param storageKey `localStorage` 键（原版 `FSt`）
 * @param getViewportWidth 取视口宽（默认 `window.innerWidth`）
 * @returns 卸载函数
 */
export function setupDrawerResize(
  drawer: HTMLElement,
  panel: HTMLElement,
  handle: HTMLElement,
  storageKey: string,
  getViewportWidth: () => number = () => drawer.ownerDocument?.defaultView?.innerWidth ?? 0,
): () => void {
  // ⚠️ 取 `ownerDocument.defaultView.localStorage`（而不是裸 `globalThis.localStorage`）
  //   ⇒ ① jsdom / Node 里不炸；② 跟随文档所属的窗口（多窗口场景正确）。
  const view = drawer.ownerDocument?.defaultView
  const storage = (() => {
    try {
      return view?.localStorage ?? null
    } catch {
      return null
    }
  })()

  // 原版 `Kn()`：初始宽度来自 `localStorage`（`N4e()`），无则用默认 800px。
  const stored = readStoredDrawerWidth(storage, storageKey, getViewportWidth())
  if (stored !== null) applyWidth(drawer, stored)

  const syncAria = (width: number | null): void => {
    const max = drawerMaxWidth(getViewportWidth())
    // ⚠️ 原版 `Kn()`：`aria-valuemin: 480`（常量）、`aria-valuemax: hk(innerWidth)`
    //   —— **由 JS 写入**，不是 HTML 里的静态值 ⇒ 这里补上（HTML 里也写了，
    //   两边一致，缺 JS 时仍可用）。
    handle.setAttribute('aria-valuemin', String(DRAWER_MIN_WIDTH))
    handle.setAttribute('aria-valuemax', String(max))
    // ⚠️ 原版 `Kn()`：`aria-valuenow: N ?? void 0` ⇒ **没有存过宽度时该属性不存在**
    //   （不是 0）。`N` 只在拖拽 / 键盘调整后才有值。
    if (width === null) handle.removeAttribute('aria-valuenow')
    else handle.setAttribute('aria-valuenow', String(Math.round(width)))
  }

  const currentWidth = (): number => {
    const rect = panel.getBoundingClientRect()
    return Math.round(rect.width)
  }

  syncAria(stored)

  // —— 拖拽（原版 `z` + `pointermove`/`pointerup` 监听）——
  let drag: DragState | null = null

  const onPointerDown = (event: PointerEvent): void => {
    // 原版 `z`：窄屏（`max-width: 600px`）不启用拖拽。
    if (isNarrowViewport(handle)) return
    const width = currentWidth()
    if (!width) return
    const isRtl = computedDirection(panel) === 'rtl'
    drag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startWidth: width,
      currentWidth: width,
      isRtl,
    }
    handle.setPointerCapture?.(event.pointerId)
    applyWidth(drawer, width)
    drawer.classList.add('is-resizing')
    syncAria(width)
    event.preventDefault()
    event.stopPropagation()
  }

  const onPointerMove = (event: PointerEvent): void => {
    if (!drag || event.pointerId !== drag.pointerId) return
    const delta = (event.clientX - drag.startX) * (drag.isRtl ? 1 : -1)
    const width = clampDrawerWidth(drag.startWidth + delta, getViewportWidth())
    drag.currentWidth = width
    applyWidth(drawer, width)
    syncAria(width)
    event.preventDefault()
  }

  const endDrag = (event: PointerEvent): void => {
    if (!drag || event.pointerId !== drag.pointerId) return
    writeStoredDrawerWidth(storage, storageKey, drag.currentWidth)
    drag = null
    drawer.classList.remove('is-resizing')
  }

  // —— 键盘（原版 `G`）——
  const onKeyDown = (event: KeyboardEvent): void => {
    // 原版 `G`：带修饰键时忽略（留给浏览器快捷键）。
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const width = currentWidth()
    const isRtl = computedDirection(panel) === 'rtl'
    let next: number | undefined
    if (event.key === 'ArrowLeft') next = width + 24 * (isRtl ? -1 : 1)
    else if (event.key === 'ArrowRight') next = width + 24 * (isRtl ? 1 : -1)
    else if (event.key === 'Home') next = DRAWER_MIN_WIDTH
    else if (event.key === 'End') next = drawerMaxWidth(getViewportWidth())
    if (next === undefined) return
    const clamped = clampDrawerWidth(next, getViewportWidth())
    applyWidth(drawer, clamped)
    writeStoredDrawerWidth(storage, storageKey, clamped)
    syncAria(clamped)
    event.preventDefault()
  }

  handle.addEventListener('pointerdown', onPointerDown)
  handle.addEventListener('keydown', onKeyDown)
  document.addEventListener('pointermove', onPointerMove, { passive: false })
  document.addEventListener('pointerup', endDrag)
  document.addEventListener('pointercancel', endDrag)

  return () => {
    handle.removeEventListener('pointerdown', onPointerDown)
    handle.removeEventListener('keydown', onKeyDown)
    document.removeEventListener('pointermove', onPointerMove)
    document.removeEventListener('pointerup', endDrag)
    document.removeEventListener('pointercancel', endDrag)
  }
}
