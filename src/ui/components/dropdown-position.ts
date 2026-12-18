/**
 * 设置页 / popup 的**锚定下拉面板**定位（原版 `Ma()` / `tn()` 的简化等价物）。
 *
 * 原版 `options_v2` 的下拉面板（`Ma()`，`options_v2/entry.js:36883-36930`）在展开时
 * 会按可用空间决定：
 * - 下方放得下 ⇒ 向下展开（`top: calc(100% + 0px)`）；
 * - 下方放不下、上方更宽裕 ⇒ 向上翻（`top: auto; bottom: calc(100% + 0px)`）；
 * - `max-height` 夹在可用空间内（原版上限 550），列表自身滚动。
 *
 * 我方此前是**静态 CSS**：`top: calc(100% + 4px)` 永远向下 ⇒ 位于视口底部附近
 * 的下拉（例如「连续翻译 → 手动翻译后的站内自动翻译时长」）展开后面板落到
 * 屏幕外，看不到也点不到（用户 2026-12-16 反馈，要求全站排查）。
 */

export interface DropdownPositionOptions {
  /**
   * 面板必须落在其中的容器边界（如 popup 的 `.popup-container`，它是
   * `overflow: hidden`）。缺省用整个视口。
   */
  boundary?: { top: number; bottom: number } | null
  /** `max-height` 上限（原版设置页 550；popup 既有实现 320）。 */
  maxHeight?: number
  /** 距边界的最小留白（px）。 */
  margin?: number
}

/**
 * 按触发器当前位置，把面板风格化为「向下 / 向上」并夹紧 `max-height`。
 *
 * ⚠️ 调用前面板必须已经可见（`hidden = false` / `display: flex`），否则量不到
 *   自然高度。
 */
export function positionDropdownPanel(
  panel: HTMLElement,
  anchor: HTMLElement,
  options: DropdownPositionOptions = {},
): void {
  const viewWindow =
    typeof window !== 'undefined'
      ? window
      : typeof document !== 'undefined'
        ? document.defaultView
        : null
  if (!viewWindow) return
  const viewportHeight = viewWindow.innerHeight || 0
  const boundsTop = options.boundary?.top ?? 0
  const boundsBottom = options.boundary?.bottom ?? viewportHeight
  const margin = options.margin ?? 8
  const maxHeight = options.maxHeight ?? 550

  const rect = anchor.getBoundingClientRect()
  const below = Math.max(0, boundsBottom - rect.bottom - margin)
  const above = Math.max(0, rect.top - boundsTop - margin)

  // 先清掉上一轮的限制再量自然高度（原版同样先清空）。
  panel.style.maxHeight = 'none'
  panel.style.top = ''
  panel.style.bottom = ''
  const natural = Math.max(panel.scrollHeight, panel.getBoundingClientRect().height)

  // 下方放不下且上方更宽裕 ⇒ 向上翻。
  // ⚠️ 保留原有的「下方不足 140px」兜底：老用例（jsdom 里面板自然高度为 0）
  //    依赖它仍能翻上去。
  const flipUp = (natural > below && above > below) || (below < 140 && above > below)
  const available = Math.max(60, flipUp ? above : below)

  if (flipUp) {
    panel.style.top = 'auto'
    // 原版 `options_v2.js`：`bottom: calc(100% + ${p}px)`，常规 p=0（紧贴触发器）。
    panel.style.bottom = 'calc(100% + 0px)'
  }
  panel.style.maxHeight = `${Math.min(maxHeight, available)}px`
}
