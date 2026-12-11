/**
 * 通用 hover tooltip —— 复刻原版 Immersive Translate v1.35.4 的 `hr` 组件。
 *
 * 原版证据（`recovery-v1.35.4-unpack/wakaru-unpack/popup/popup.js`）：
 * - 组件本体 `var _ce = ({...}) => {…}` @**`:96405`**，`var hr = _ce;` @`:96750`。
 * - **DOM 是两层**（`te()` @`:96681` + 返回节点 @`:96707`）：
 *   ```
 *   div.tooltip-container             ← 外层：position relative / pointerEvents all / inline-block
 *     ├── div                          ← children（触发内容）
 *     └── div[style=H]                 ← 定位层：absolute / z-index 1000 / padding 10 / bottom 100% …
 *           └── div[role=tooltip][style=F]   ← 气泡：padding 6px 20px / #000 底 / #fff 字 / 8px 圆角 / 12px
 *                 └── span            ← innerHTML 载体
 *   ```
 * - 气泡样式 `F`（@`:96462`）：
 *   ```js
 *   { padding: "6px 20px", backgroundColor: "#000000", color: "#ffffff",
 *     borderRadius: "8px", fontSize: "12px" }
 *   if (multiple) { me.maxWidth = "200px"; if (width) me.width = `${width}px`;
 *                   if (maxWidth) me.maxWidth = `${maxWidth}px`; me.whiteSpace = "normal" }
 *   ```
 * - 定位样式 `H`（@`:96499`，`position: "top"` 分支）：
 *   `{ position: "absolute", whiteSpace: "nowrap", zIndex: 1000, padding: 10,
 *      bottom: "100%", left: "50%", transform: "translate(calc(-50% + 0px), 0px)",
 *      marginBottom: "0px", ...tipStyle（剔除 width / maxWidth） }`
 *   ⇒ ⚠️ **`tipStyle` 作用在定位层，不是气泡**（双语切换的 `fontSize: 13` 因此被
 *     气泡自身的 12px 覆盖，只有 `left` / `transform` / `whiteSpace` 生效 —— 原版行为）。
 * - 触发（@`:96727`）：`onMouseEnter: _` / `onMouseLeave: J`；`enableFocus` 时才有
 *   `onFocus`/`onBlur`/`tabIndex`/`role="group"`。
 * - 气泡只在显示时渲染（`ee && f("div", …)`）。
 *
 * ⚠️ 本项目只复刻 popup 实际用到的路径：`multiple` / `position: "top"` / hover /
 * 无箭头 / 无 offset / `autoAdjust` 由 CSS 天然满足。未用到的分支不实现。
 */

/** 气泡样式（照抄原版 `F` 的固定部分）。 */
const TIP_BUBBLE_STYLE = {
  padding: '6px 20px',
  backgroundColor: '#000000',
  color: '#ffffff',
  borderRadius: '8px',
  fontSize: '12px',
} as const

/** 定位层样式（照抄原版 `H` 的 `position: "top"` 分支）。 */
const TIP_ANCHOR_STYLE = {
  position: 'absolute',
  whiteSpace: 'nowrap',
  zIndex: '1000',
  padding: '10px',
  bottom: '100%',
  left: '50%',
  transform: 'translate(-50%, 0px)',
  marginBottom: '0px',
} as const

export interface TooltipOptions {
  /** 气泡文本（允许含 HTML，与原版 `dangerouslySetInnerHTML` 一致）。 */
  text: string
  /** 原版 `multiple: true`（多行文本：`max-width: 200px` + `white-space: normal`）。 */
  multiple?: boolean
  /** 气泡固定宽度（px）。原版 AI 精翻传 `width: 300`。 */
  width?: number
  /** 气泡最大宽度（px），覆盖 `multiple` 的默认 200。 */
  maxWidth?: number
  /** 原版 `tipStyle`：**作用在定位层**（`left` / `transform` / `whiteSpace` …）。 */
  tipStyle?: Record<string, string>
  /**
   * 原版 `clickOnly: true` —— **点击**触发节点才显示，hover 不显示
   * （`popup.js:97547` 的 AI 专家 tooltip 就是这种）。
   *
   * ⚠️ 2026-11-30 用户报告：鼠标停在「翻译服务」上却弹出「此功能不支持在非 AI
   * 翻译服务中使用」。真机取证：该文案属于 **AI 专家行**的 tooltip，而鼠标从
   * 下方移向「翻译服务」时会先掠过 AI 专家行 ⇒ hover 触发后气泡（`bottom:100%`）
   * 正好盖住上一行，看起来像「翻译服务也被报错」。
   * 原版这两者都是 `clickOnly` ⇒ 只点击才弹。
   */
  clickOnly?: boolean
  /** 附加到外层容器的 class。 */
  containerClass?: string
  /** 禁用时不显示（原版 `disable`）。 */
  disabled?: boolean
  /** 气泡从「隐藏 → 显示」时的回调。 */
  onShow?: () => void
  /** 气泡从「显示 → 隐藏」时的回调。 */
  onHidden?: () => void
  /** 点击触发节点时的回调（原版 `onClick`）。 */
  onClick?: () => void
}

export interface TooltipHandle {
  /** 外层容器（含触发内容 + 定位层）。 */
  root: HTMLElement
  /** 更新气泡文本（双语切换的文案随模式 / 站点建议变化）。 */
  setText: (text: string) => void
  /** 动态启停（原版 `disable` 是响应式的）。 */
  setDisabled: (disabled: boolean) => void
  /** 销毁（移除监听）。 */
  dispose: () => void
}

/**
 * 把 `trigger` 包进 tooltip 容器（hover 显示气泡）。
 *
 * ⚠️ 会**移动** `trigger` 节点 ⇒ 调用方若在意位置，须先记 `parentElement` /
 * `nextSibling`，再 `insertBefore(handle.root, 原 nextSibling)`。
 */
export function attachTooltip(trigger: HTMLElement, options: TooltipOptions): TooltipHandle {
  const root = document.createElement('div')
  root.className = `tooltip-container${options.containerClass ? ` ${options.containerClass}` : ''}`
  root.style.position = 'relative'
  root.style.pointerEvents = 'all'
  root.style.display = 'inline-block'

  // 原版 `children: f("div", { children })`。
  const contentWrap = document.createElement('div')
  contentWrap.appendChild(trigger)
  root.appendChild(contentWrap)

  // 定位层（原版 `H`）：tipStyle 覆盖它（width / maxWidth 不属于定位层）。
  const anchor = document.createElement('div')
  Object.assign(anchor.style, TIP_ANCHOR_STYLE)
  // ⚠️ 原版用 `Xf({ floatingRef, containerSelector: ".popup-container", autoAdjust })`
  // 这套漂浮定位把气泡按**整个 popup** 的可用宽度摆放；纯 CSS 的 `position: absolute`
  // 会把包含块缩到触发按钮自身（「双语/仅译文」按钮仅 ~24px 宽）⇒ 气泡被压成
  // min-content（实测 52×282px，逐字换行）。用 `width: max-content` 断开这个收缩，
  // 宽度仍受气泡 `max-width` 约束 ⇒ 与原版可观察结果一致（可读的多行气泡）。
  anchor.style.width = 'max-content'
  if (options.tipStyle) {
    for (const [prop, value] of Object.entries(options.tipStyle)) {
      // 原版 `H` 会 `delete xe.width / xe.maxWidth`（那两个只属于气泡）。
      if (prop === 'width' || prop === 'maxWidth') continue
      anchor.style.setProperty(
        prop.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`),
        value,
      )
    }
  }
  root.appendChild(anchor)

  // 气泡（原版 `F` + `role="tooltip"`）。
  const bubble = document.createElement('div')
  bubble.setAttribute('role', 'tooltip')
  Object.assign(bubble.style, TIP_BUBBLE_STYLE)
  if (options.multiple) {
    bubble.style.maxWidth = '200px'
    bubble.style.whiteSpace = 'normal'
    if (options.width) bubble.style.width = `${options.width}px`
    if (options.maxWidth) bubble.style.maxWidth = `${options.maxWidth}px`
  }
  // 原版 `F` 末尾：`tipStyle` 的 width / maxWidth / whiteSpace **也**作用在气泡上
  // （`popup.js:96490` 附近 / `options_v2.js` 的 `$lt` @2453826）——
  // AI 批量卡片的说明气泡就是靠 `tipStyle: { width: 200 }` 撑到 200px 的。
  if (options.tipStyle?.width) bubble.style.width = options.tipStyle.width
  if (options.tipStyle?.maxWidth) bubble.style.maxWidth = options.tipStyle.maxWidth
  if (options.tipStyle?.whiteSpace) bubble.style.whiteSpace = options.tipStyle.whiteSpace
  const inner = document.createElement('span')
  bubble.appendChild(inner)
  anchor.appendChild(bubble)

  // 原版气泡只在 `ee`（可见）时存在；这里保留节点用 `hidden` 控制（等价可观察行为）。
  anchor.hidden = true

  let visible = false
  let disabled = options.disabled === true
  let text = options.text

  const render = (): void => {
    // 原版 `dangerouslySetInnerHTML`（AI tooltip 里含 `<1>…</1>` 这类占位）。
    inner.innerHTML = text
  }

  const show = (): void => {
    if (disabled || visible) return
    visible = true
    anchor.hidden = false
    options.onShow?.()
  }

  const hide = (): void => {
    if (!visible) return
    visible = false
    anchor.hidden = true
    options.onHidden?.()
  }

  const onEnter = (): void => show()
  const onLeave = (): void => hide()
  const onClick = (): void => options.onClick?.()
  // 原版 `clickOnly` ⇒ 不注册 hover 监听（只有调用方自己的 click 逻辑能显示）。
  if (!options.clickOnly) {
    root.addEventListener('mouseenter', onEnter)
    root.addEventListener('mouseleave', onLeave)
  }
  root.addEventListener('click', onClick)

  render()

  return {
    root,
    setText(next: string) {
      text = next
      render()
    },
    setDisabled(next: boolean) {
      disabled = next
      if (disabled) hide()
    },
    dispose() {
      root.removeEventListener('mouseenter', onEnter)
      root.removeEventListener('mouseleave', onLeave)
      root.removeEventListener('click', onClick)
      root.remove()
    },
  }
}
