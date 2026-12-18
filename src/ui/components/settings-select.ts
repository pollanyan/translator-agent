/**
 * 设置页通用的**自绘下拉**（复刻原版 Immersive Translate v1.36.5 的
 * `.settings-v2-select`；键盘交互对照 `options_v2.js` 的 `un()`/`qa()`/`Vf`/`T3e`/`U3`）。
 *
 * 取证：现行基线 v1.36.5 解包 `styles/options-v2.css`（历史资产的旧基线坐标见《BASELINE-HISTORY》）
 * ```css
 * .settings-v2-select { position: relative; min-width: 0; color: var(--settings-text); }
 * .settings-v2-select-trigger { display: flex; width: 100%; min-height: 40px;
 *   align-items: center; justify-content: flex-end; gap: 8px; padding: 8px 12px;
 *   box-sizing: border-box; color: inherit; font: inherit; text-align: left;
 *   background: var(--settings-surface); border: 1px solid var(--settings-control-border);
 *   border-radius: 8px; cursor: pointer; }
 * .settings-v2-select-trigger:hover { background: var(--settings-hover); }
 * .settings-v2-select-trigger:disabled { cursor: not-allowed; opacity: .55; }
 * .settings-v2-select-trigger > span { overflow: hidden; min-width: 0;
 *   text-overflow: ellipsis; white-space: nowrap; }
 * .settings-v2-select-arrow { display: block; flex: 0 0 16px; }
 *
 * /* 行内紧凑形态（原版 general / webpage 卡里的那一批） *\/
 * .settings-v2-select.is-compact { flex: 0 1 auto; width: auto; max-width: 55%; }
 * .settings-v2-select.is-compact .settings-v2-select-trigger {
 *   justify-content: flex-end; min-height: 32px; padding: 5px 8px;
 *   font-size: 14px; font-weight: 500; line-height: 21px; text-align: right;
 *   background: transparent; border: 0; border-radius: 6px; }
 * .settings-v2-select.is-compact .settings-v2-select-trigger:hover:not(:disabled)
 *   { background: var(--settings-hover); }
 * ```
 *
 * 下拉面板（原版 `.settings-v2-select-options`）：
 * ```css
 * .settings-v2-select-options { color: var(--settings-text);
 *   background: var(--settings-surface); border: 0; border-radius: 16px;
 *   box-shadow: 0 3px 7px rgb(0 0 0 / 8%); }
 * .settings-v2-select-options li[role="option"] { min-height: 40px; padding: 8px 12px; }
 * .settings-v2-select-options li[role="option"][aria-selected="true"]:not([aria-disabled="true"])
 *   { color: var(--settings-text); background-color: var(--settings-hover); }
 * .settings-v2-select-options li[role="option"]:not([aria-disabled="true"]):hover
 *   { background-color: var(--settings-hover); }
 * .settings-v2-select-options.is-desktop { width: max-content;
 *   max-width: min(360px, calc(100vw - 12px)); }
 * ```
 *
 * ⚠️ 2026-11-29（F-105）：原版 options-v2 **整页零原生 `<select>`**
 *   （实测 `document.querySelectorAll('select').length === 0`），
 *   全部用本组件的 `button.settings-v2-select-trigger`。
 *   我们此前 general / advanced 页有 6 处**可见的原生 `<select>`**
 *   （120×37、实底描边、13px 字号）⇒ 与原版形态不符，本组件用于替换。
 *
 * **保留原生 `<select>` 作为隐藏同步载体**：选项的读写仍走原生 `<select>`
 * （`options.js` 用 `document.getElementById(id)` 拿到的节点与绑定全部保留），
 * 本组件只是它的**可视替身** ⇒ 零行为风险。
 */

import { positionDropdownPanel } from './dropdown-position.ts'

const SVG_NS = 'http://www.w3.org/2000/svg'

export interface SettingsSelectItem {
  value: string
  label: string
  /**
   * 触发器上显示的文案（缺省用 `label`）。
   *
   * 原版 `tn()` 的触发器文案是 `selectedLabel || p?.label`：设置页「翻译服务」
   * 的「跟随网页翻译」项在列表里写 `{服务名} （跟随网页翻译）`，
   * 但触发器只显示**服务名**（真机 dump 原版悬停页：trigger=「免费翻译服务」、
   * 列表首项=「免费翻译服务 （跟随网页翻译）」）。
   */
  triggerLabel?: string
  disabled?: boolean
  /**
   * 追加在原生 `<select>` 之外的**合成项**（如 popup 的「更多翻译服务」导航项）。
   *
   * 原生 `<select>` 里没有它，而本组件的 MutationObserver 会**按原生
   * `<select>` 重建 items** ⇒ 不声明就会被冲掉。
   * `synthetic: true` 的项在每次重建后原样保留在末尾。
   */
  synthetic?: boolean
  /**
   * 选项**前置图标**（SVG 源码字符串，内联渲染）。
   *
   * 原版 popup「翻译服务」下拉：`f(Y6, { item: r, isDefault: true })`
   * （`popup.js:95744`）⇒ 选中项也渲染 `<img class="custom-select-item-img">`
   * + 名称；尺寸 24×24 / `margin-right: 8px`（`popup.js:1856-1860`）。
   * ⇒ 自绘下拉需要一个能放图标的位（原生 `<option>` 放不了）。
   */
  icon?: string
  /** 选项附加徽标 HTML（原版 `showSelectedMeta` 的 Pro/Max 徽标）。 */
  badge?: string
  /**
   * 选项**分组标题**（原版 popup 服务下拉的「免费 / 大模型 / 自定义」三段）。
   *
   * 同组连续项只渲染**一条**分组头（`li.settings-v2-select-group`，
   * `role="presentation"`、不可选、不参与键盘上下键导航）。
   */
  group?: string
}

export interface SettingsSelectConfig {
  /**
   * 形态：
   * - `compact`（默认）= 原版 `.settings-v2-select.is-compact`
   *   （行内右侧：min-height 32、padding 5px 8px、**透明底、无描边**、圆角 6）；
   * - `default` = 原版 `.settings-v2-select`（**描边**、min-height 40、
   *   padding 8px 12px、圆角 8）—— 用于「译文显示样式」的主题下拉
   *   （原版 `kLe()` 的 `settings-v2-webpage-style-heading` 里那个 `tn`，
   *   `options_v2/entry.js:134619-134636`，**未传 `variant: "compact"`**）。
   */
  variant?: 'compact' | 'default'
  items: SettingsSelectItem[]
  value: string
  ariaLabel?: string
  onChange: (value: string) => void
  /**
   * 判定某个 value 是**导航项**（不是真正可选项，例如 popup 的
   * 「更多翻译服务」）。
   *
   * 导航项被点击时：**不修改**内部 `value`、**不写**原生 `<select>`、
   * 触发器保持原样，只把 value 交给 `onChange` 让调用方去跳转。
   * 否则触发器会显示成导航项的名称（或退化成第一项）。
   */
  isNavigationItem?: (value: string) => boolean
  /**
   * 下拉面板的**额外类名**（追加在 `settings-v2-select-options` 之后）。
   *
   * ⚠️ 2026-11-29：**不要**在 popup 里用 `imt-dropdown`。
   *   `common.css` 的 `.imt-dropdown { display: none }`（:3143）是**语言下拉
   *   面板**的默认隐藏态（由 JS 切 `display`）⇒ 服务下拉面板若带这个类，
   *   会被强制 `display: none`（实测展开后仍不可见）。
   */
  panelClass?: string
  /**
   * 让下拉面板**自动适配最近的裁剪容器**（popup 的 `.popup-container` 是
   * `overflow: hidden`）。
   *
   * 2026-12-13 用户报告：服务较多时下拉底部（「更多翻译服务」）被 popup 容器
   * 裁掉 ⇒ 看不到也点不到。开启后：
   * - 优先向下展开，`max-height` = 容器底部到触发器的可用高度；
   * - 下方空间不足且上方更宽裕时向上展开；
   * - 面板始终落在容器内，超出部分由面板自身 `overflow-y: auto` 滚动。
   */
  fitViewport?: boolean
  /** 展开后的选项面板顶部是否显示搜索框（原版语言下拉：选项数 ≥ 阈值即出现）。 */
  searchable?: boolean
  /** 搜索框占位/无障碍文案（由调用方给本地化文案）。 */
  searchPlaceholder?: string
}

export interface SettingsSelectHandle {
  readonly element: HTMLElement
  readonly trigger: HTMLButtonElement
  setItems(items: SettingsSelectItem[]): void
  setValue(value: string): void
  getValue(): string
  destroy(): void
}

/** 原版箭头：`img.settings-v2-select-arrow`，16×16（`flex: 0 0 16px`）。 */
function createArrow(): SVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('class', 'settings-v2-select-arrow')
  svg.setAttribute('width', '16')
  svg.setAttribute('height', '16')
  svg.setAttribute('viewBox', '0 0 16 16')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('focusable', 'false')
  const path = document.createElementNS(SVG_NS, 'path')
  // 原版设置页下拉箭头 `Pn()`（16×16 折线 chevron，fill: currentColor），
  // 与 language-picker 的 `optionsArrowDownIcon()` 同一路径；此前误用了 popup 的实心三角。
  path.setAttribute(
    'd',
    'M8.0023 9.68007L3.83278 5.51245L3.02478 6.32007L8.00268 11.2953L12.9756 6.32007L12.1673 5.51245L8.0023 9.68007Z',
  )
  path.setAttribute('fill', 'currentColor')
  svg.appendChild(path)
  return svg
}

let uid = 0

/**
 * 创建一个自绘下拉。
 *
 * @param hiddenSelect 隐藏的原生 `<select>`（**可选**）：给出时它会被作为
 *   **同步载体** —— 组件的值变化会回写它，选项也由它驱动。
 *   我们的 `options.js` 全部按 id 读原生 `<select>` ⇒ 这样零行为风险。
 */
export function createSettingsSelect(
  config: SettingsSelectConfig,
  hiddenSelect?: HTMLSelectElement | null,
): SettingsSelectHandle {
  const root = document.createElement('div')
  // 原版 `tn()`：`class: \`settings-v2-select${e.variant === "compact" ? " is-compact" : ""}\``
  root.className =
    config.variant === 'default' ? 'settings-v2-select' : 'settings-v2-select is-compact'

  const trigger = document.createElement('button')
  trigger.type = 'button'
  trigger.className = 'settings-v2-select-trigger'
  trigger.setAttribute('aria-haspopup', 'listbox')
  trigger.setAttribute('aria-expanded', 'false')
  if (config.ariaLabel) trigger.setAttribute('aria-label', config.ariaLabel)
  let carrierObserver: MutationObserver | null = null
  const syncCarrierDisabled = (): void => {
    if (!hiddenSelect) return
    trigger.disabled = hiddenSelect.disabled
    if (hiddenSelect.disabled) trigger.setAttribute('aria-disabled', 'true')
    else trigger.removeAttribute('aria-disabled')
  }
  syncCarrierDisabled()

  const valueIcon = document.createElement('span')
  valueIcon.className = 'settings-v2-select-icon'
  valueIcon.setAttribute('aria-hidden', 'true')
  valueIcon.hidden = true
  const valueSpan = document.createElement('span')
  valueSpan.className = 'settings-v2-select-label'
  const valueBadge = document.createElement('span')
  valueBadge.className = 'settings-v2-select-badge-slot'
  valueBadge.hidden = true
  trigger.appendChild(valueIcon)
  trigger.appendChild(valueSpan)
  trigger.appendChild(valueBadge)
  trigger.appendChild(createArrow())
  root.appendChild(trigger)

  const list = document.createElement('ul')
  list.className = ['settings-v2-select-options', config.panelClass].filter(Boolean).join(' ')
  list.setAttribute('role', 'listbox')
  list.hidden = true
  root.appendChild(list)

  const id = `settings-v2-select-${++uid}`
  list.id = `${id}-list`
  trigger.setAttribute('aria-controls', list.id)

  let items = config.items.slice()
  let value = config.value
  let options: HTMLLIElement[] = []
  let query = ''
  /** 键盘导航的当前焦点项（原版 `qa` 的 `activeValue`；打开时重置为已选值）。 */
  let activeValue: string | null = null
  /** 打开下拉前的焦点元素（原版 `X.current`，关闭/选中后归还焦点）。 */
  let previouslyFocused: HTMLElement | null = null
  /** 组件自身在写隐藏载体时置位，避免 `value` setter 回环。 */
  let writingCarrier = false

  const labelOf = (v: string): string =>
    items.find((it) => it.value === v)?.label ?? items[0]?.label ?? ''

  /** 对应原版 `U3()`：当前活动项 = 键盘 activeValue（若仍存在）否则已选值。 */
  function activeOptionValue(): string | null {
    if (activeValue && items.some((it) => it.value === activeValue && !it.disabled)) {
      return activeValue
    }
    if (items.some((it) => it.value === value && !it.disabled)) return value
    return items.find((it) => !it.disabled)?.value ?? null
  }

  function syncOptionFocusAttrs(): void {
    const active = activeOptionValue()
    for (const li of options) {
      const item = items.find((it) => it.value === li.dataset.value)
      li.setAttribute('aria-selected', li.dataset.value === value ? 'true' : 'false')
      li.tabIndex = item?.disabled ? -1 : li.dataset.value === active ? 0 : -1
    }
  }

  function focusOptionValue(target: string | null): void {
    if (!target) return
    activeValue = target
    syncOptionFocusAttrs()
    const li = options.find((option) => option.dataset.value === target)
    if (li) li.focus()
  }

  function focusActiveOption(): void {
    focusOptionValue(activeOptionValue())
  }

  /** 方向键移动：按原版 `T3e()` 夹在两端、跳过禁用项、不循环。 */
  function moveActiveOption(delta: number): void {
    const enabled = items.filter((it) => !it.disabled)
    if (enabled.length === 0) return
    const currentValue = activeOptionValue()
    let index = enabled.findIndex((it) => it.value === currentValue)
    if (index < 0) index = 0
    let nextIndex = Math.min(enabled.length - 1, Math.max(0, index + delta))
    while (nextIndex !== index && enabled[nextIndex]?.disabled) {
      nextIndex = Math.min(enabled.length - 1, Math.max(0, nextIndex + delta))
    }
    const next = enabled[nextIndex]
    if (!next) return
    focusOptionValue(next.value)
  }

  function renderOptions(): void {
    list.replaceChildren()
    options = []
    if (config.searchable) {
      const searchLi = document.createElement('li')
      searchLi.className = 'settings-v2-select-search'
      searchLi.setAttribute('role', 'presentation')
      const input = document.createElement('input')
      input.type = 'search'
      input.className = 'settings-v2-select-search-input'
      input.value = query
      if (config.searchPlaceholder) {
        input.placeholder = config.searchPlaceholder
        input.setAttribute('aria-label', config.searchPlaceholder)
      }
      input.addEventListener('input', () => {
        query = input.value
        const caret = input.value.length
        renderOptions()
        const next = list.querySelector<HTMLInputElement>('.settings-v2-select-search-input')
        next?.focus()
        next?.setSelectionRange(caret, caret)
      })
      searchLi.appendChild(input)
      list.appendChild(searchLi)
    }
    const needle = query.trim().toLowerCase()
    const visibleItems = needle
      ? items.filter(
          (it) =>
            it.label.toLowerCase().includes(needle) || it.value.toLowerCase().includes(needle),
        )
      : items
    let lastGroup: string | undefined
    for (const item of visibleItems) {
      // 分组头：只在组变化时插入一条（原版 popup 的分段标题）。
      if (item.group && item.group !== lastGroup) {
        const header = document.createElement('li')
        header.className = 'settings-v2-select-group'
        header.setAttribute('role', 'presentation')
        header.textContent = item.group
        list.appendChild(header)
      }
      lastGroup = item.group
      const li = document.createElement('li')
      li.setAttribute('role', 'option')
      li.className = 'settings-v2-select-option'
      li.dataset.value = item.value
      // 原版 `qa`：`aria-selected` 对每个项都显式写 true/false。
      li.setAttribute('aria-selected', item.value === value ? 'true' : 'false')
      if (item.disabled) li.setAttribute('aria-disabled', 'true')
      li.tabIndex = -1
      if (item.icon) {
        // 内联 SVG：图标由调用方提供源码字符串（自绘，不引第三方素材）。
        const iconSpan = document.createElement('span')
        iconSpan.className = 'settings-v2-select-icon'
        iconSpan.setAttribute('aria-hidden', 'true')
        iconSpan.innerHTML = item.icon
        li.appendChild(iconSpan)
      }
      const labelSpan = document.createElement('span')
      labelSpan.className = 'settings-v2-select-label'
      labelSpan.textContent = item.label
      li.appendChild(labelSpan)
      if (item.badge) {
        const badge = document.createElement('span')
        badge.className = 'settings-v2-select-badge-slot'
        badge.innerHTML = item.badge
        li.appendChild(badge)
      }
      // 原版 label 的 onMouseDown 阻止默认（保持焦点在触发按钮上）。
      li.addEventListener('mousedown', (event) => event.preventDefault())
      li.addEventListener('focus', () => {
        activeValue = item.value
        syncOptionFocusAttrs()
      })
      li.addEventListener('click', () => chooseItem(item))
      list.appendChild(li)
      options.push(li)
    }
    syncOptionFocusAttrs()
  }

  /** 选中一个条目：写值 → 通知调用方 → 关闭并把焦点还给打开前的元素（原版 `le()`）。 */
  function chooseItem(item: SettingsSelectItem): void {
    if (item.disabled) return
    activeValue = item.value
    // 导航项：不改内部值、不写原生 <select>，交给调用方去跳转。
    if (!config.isNavigationItem?.(item.value)) setValue(item.value)
    config.onChange(item.value)
    close(true)
  }

  function chooseOptionElement(li: HTMLLIElement): void {
    const item = items.find((it) => it.value === li.dataset.value)
    if (item) chooseItem(item)
  }

  function renderValue(): void {
    const item = items.find((it) => it.value === value)
    valueSpan.textContent = item?.triggerLabel ?? labelOf(value)
    if (item?.icon) {
      valueIcon.innerHTML = item.icon
      valueIcon.hidden = false
    } else {
      valueIcon.innerHTML = ''
      valueIcon.hidden = true
    }
    if (item?.badge) {
      valueBadge.innerHTML = item.badge
      valueBadge.hidden = false
    } else {
      valueBadge.innerHTML = ''
      valueBadge.hidden = true
    }
  }

  /**
   * 面板展开方向 / 高度按视口与最近的裁剪容器自适应（向上或向下）。
   *
   * - `fitViewport: true`（popup）：边界取 `.popup-container`（`overflow: hidden`），
   *   `max-height` 上限沿用 320；
   * - 其他（设置页）：边界取视口，上限 550（原版 `Ma()` 的口径）。
   */
  function positionPanel(): void {
    if (list.hidden) return
    const host = config.fitViewport
      ? (root.closest('.popup-container') as HTMLElement | null)
      : null
    const hostRect = host?.getBoundingClientRect()
    positionDropdownPanel(list, root, {
      boundary: hostRect ? { top: hostRect.top, bottom: hostRect.bottom } : null,
      maxHeight: config.fitViewport ? 320 : 550,
      margin: 8,
    })
  }

  /** 打开期间视口变化（滚动 / resize）⇒ 重新判断向上还是向下。 */
  const onViewportChange = (event?: Event): void => {
    if (event?.target && list.contains(event.target as unknown as Node)) return
    positionPanel()
  }

  function open(focusSelected = false): void {
    // ⚠️ 2026-12-07（F-320）：**打开时才渲染选项**（懒渲染）。
    //   原版 `tn()` 的选项列表是展开时才渲染的 —— 真机实测原版
    //   `shortcuts.hover` 段的 `textContent` 里选项文案只出现**一次**
    //   （即 trigger 的当前值），不出现全部候选。
    //   而此前 `renderOptions()` 在初始化就填充 `<ul>` ⇒ 全部候选文本进入
    //   `textContent`（即使 `ul.hidden`），实测泄漏成
    //   「不做任何事情+ Ctrl 翻译/还原该段+ Alt…+ Shift…+ 直接翻译该段+ 自定义快捷键」。
    previouslyFocused = trigger
    activeValue = value
    if (config.searchable) {
      query = ''
      renderOptions()
    } else if (list.childElementCount === 0) renderOptions()
    else syncOptionFocusAttrs()
    list.hidden = false
    // 必须先可见再量尺寸（hidden 时 getBoundingClientRect 为 0）。
    positionPanel()
    if (typeof window !== 'undefined') window.addEventListener('resize', onViewportChange)
    document.addEventListener('scroll', onViewportChange, true)
    trigger.setAttribute('aria-expanded', 'true')
    document.addEventListener('click', onDocClick, true)
    document.addEventListener('keydown', onKeyDown, true)
    // 原版 `qa` 打开后的 effect：只有键盘触发（焦点可见）才把焦点移进面板，
    // 鼠标点击展开时焦点留在触发按钮（否则 Enter 会直接选中而非关闭）。
    if (focusSelected) {
      if (config.searchable) {
        list.querySelector<HTMLInputElement>('.settings-v2-select-search-input')?.focus()
      } else {
        focusActiveOption()
      }
    }
  }

  function close(restoreFocus = false): void {
    const wasOpen = !list.hidden
    list.hidden = true
    activeValue = null
    if (typeof window !== 'undefined') window.removeEventListener('resize', onViewportChange)
    document.removeEventListener('scroll', onViewportChange, true)
    trigger.setAttribute('aria-expanded', 'false')
    document.removeEventListener('click', onDocClick, true)
    document.removeEventListener('keydown', onKeyDown, true)
    if (restoreFocus && wasOpen) {
      const target = previouslyFocused
      // 原版 `queueMicrotask(()=>X.current?.focus())`。
      const focusBack = (): void => {
        if (target && target.isConnected) target.focus()
      }
      if (typeof queueMicrotask === 'function') queueMicrotask(focusBack)
      else focusBack()
    }
    previouslyFocused = null
  }

  function onDocClick(event: Event): void {
    if (!root.contains(event.target as Node)) close(false)
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault()
      close(true)
      return
    }
    // 不用 `instanceof HTMLElement/HTMLInputElement`：jsdom 单测没有注入这些全局。
    const active = document.activeElement as HTMLElement | null
    const inList = !!active && list.contains(active)
    const inSearch = !!active && !!active.classList?.contains('settings-v2-select-search-input')
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!inList) {
        // 原版：焦点在触发按钮/搜索框时，方向键先把焦点落到当前活动项（不移动选中值）。
        event.preventDefault()
        focusActiveOption()
        return
      }
      event.preventDefault()
      moveActiveOption(event.key === 'ArrowDown' ? 1 : -1)
      return
    }
    if ((event.key === 'Home' || event.key === 'End') && inList) {
      event.preventDefault()
      const enabled = items.filter((it) => !it.disabled)
      const next = event.key === 'Home' ? enabled[0] : enabled[enabled.length - 1]
      focusOptionValue(next?.value ?? null)
      return
    }
    if ((event.key === 'Enter' || event.key === ' ') && inList) {
      event.preventDefault()
      const li = (active as HTMLElement).closest<HTMLLIElement>('li.settings-v2-select-option')
      if (li) chooseOptionElement(li)
      return
    }
    if (event.key === 'Tab' && (inList || inSearch)) {
      // 原版真机实测：列表内按 Tab 关闭下拉、**不拦截默认行为**，焦点自然
      // 移到下一个可聚焦控件（触发按钮之后的录制器输入框等）。
      close(false)
    }
  }

  function setValue(next: string): void {
    value = next
    renderValue()
    for (const li of options) {
      li.setAttribute('aria-selected', li.dataset.value === next ? 'true' : 'false')
    }
    syncOptionFocusAttrs()
    if (hiddenSelect) {
      writingCarrier = true
      try {
        hiddenSelect.value = next
      } finally {
        writingCarrier = false
      }
    }
  }

  function isTriggerKeyboardFocused(): boolean {
    try {
      return trigger.matches(':focus-visible')
    } catch {
      return false
    }
  }

  trigger.addEventListener('click', () => {
    if (list.hidden) {
      // 原版 `qa` 打开后的 effect：靠触发按钮是否 `:focus-visible` 判断是
      // 键盘展开（焦点移进选中项 / 搜索框）还是鼠标展开（焦点留在按钮上）。
      open(isTriggerKeyboardFocused())
    } else {
      close()
    }
  })
  trigger.addEventListener('keydown', (event) => {
    // 原版 `Vf`：焦点在触发按钮上按 ArrowDown / ArrowUp 直接展开。
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    if (list.hidden) open(true)
  })

  function setItems(next: SettingsSelectItem[]): void {
    items = next.slice()
    // ⚠️ 2026-12-07（F-320）：只**标记需要重渲染**，不在关闭态填充 `<ul>` ——
    //   否则候选文本会进入父节点 `textContent`（原版只在展开时渲染）。
    if (list.hidden) list.replaceChildren()
    else renderOptions()
    renderValue()
  }

  function destroy(): void {
    close()
    carrierObserver?.disconnect()
    carrierObserver = null
    root.remove()
  }

  // 懒渲染（见 `open()`）：这里**不**预填 `<ul>`，避免候选文本进入
  // 父节点的 `textContent`（F-320）。`setItems()` 仍然立即渲染 ——
  // 那是**明确要求更新**的路径（例如服务列表变化）。
  renderValue()
  if (hiddenSelect) {
    hiddenSelect.value = value
    // 原生 `<select>` 的变化也要反映到自绘触发器上（例如代码直接改 value）。
    hiddenSelect.addEventListener('change', () => setValue(hiddenSelect.value))
    // ⚠️ 2026-12-02（用户实测）：**程序化写 `select.value` 不触发 `change`**，
    //   而 `MutationObserver` 只看子节点 ⇒ 触发器文案停在旧值。
    //   症状：重载设置页后下拉显示「默认样式」，但预览已是「引用样式」
    //   （`options.js` 的 `fillPreferences()` 直接赋值 `pTheme.value = storedTheme`）。
    //   ⇒ 劫持实例上的 `value` setter，让「代码直接写 value」也同步触发器。
    //   组件内部回写用 `writing` 守卫，避免 `setValue` → setter 递归。
    const desc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')
    if (desc?.get && desc.set) {
      Object.defineProperty(hiddenSelect, 'value', {
        configurable: true,
        get: () => desc.get!.call(hiddenSelect) as string,
        set: (next: string) => {
          desc.set!.call(hiddenSelect, next)
          if (writingCarrier) return
          setValue(hiddenSelect.value)
        },
      })
    }
    // ⚠️ 选项是**异步填充**的（例：翻译服务下拉的数据来自 `services:list` 消息，
    //   `options.js` 在收到消息后才 append option）⇒ 组件创建时快照的选项
    //   可能是空的 ⇒ 用 MutationObserver 跟随原生 `<select>` 的选项变化。
    const observer = new MutationObserver(() => {
      syncCarrierDisabled()
      const next = [...hiddenSelect.options].map((option, i) => {
        // 原生 `<select>` 的 `<optgroup>` 就是分组来源（popup 的免费 / 大模型）。
        const parent = option.parentElement
        const group =
          parent && parent.tagName === 'OPTGROUP'
            ? (parent as HTMLOptGroupElement).label
            : undefined
        return {
          value: option.value,
          // ⚠️ 2026-12-15：`option.textContent` 可能被**主动清空**（F-320：隐藏载体
          //   的 `<option>` 文本会计入父节点 `textContent`，导致行文本泄漏
          //   「不做任何事情＋Ctrl＋Alt…」⇒ 包装后清空文本）。此时不能把
          //   标签读成空串，否则自绘下拉的**所有选项与触发器都变成空白**
          //   （真机：划词「快捷键 / 划词图标 / 图标触发结果方式」三个下拉只剩箭头）。
          //   ⇒ 空文本时沿用上一次的 label，再退回 value。
          label: option.textContent?.trim() || items[i]?.label || option.value,
          disabled: option.disabled,
          // 原生 `<select>` 放不了图标 ⇒ 沿用调用方已给的图标（按位置对齐）。
          icon: items[i]?.icon,
          // 触发器文案与列表文案可能不同（「跟随网页翻译」项）：由调用方写在
          // option 的 `data-trigger-label` 上，重建时原样带回。
          triggerLabel: option.dataset.triggerLabel || items[i]?.triggerLabel,
          group,
        }
      })
      // 合成项（原生 <select> 里没有）必须原样带回，否则每次都丢。
      const synthetic = items.filter((item) => item.synthetic)
      const merged = [...next, ...synthetic]
      const same =
        merged.length === items.length &&
        merged.every(
          (item, i) =>
            item.value === items[i]?.value &&
            item.label === items[i]?.label &&
            item.icon === items[i]?.icon &&
            item.triggerLabel === items[i]?.triggerLabel &&
            item.group === items[i]?.group,
        )
      if (same) return
      items = merged
      // ⚠️ 2026-12-07（F-320）：关闭态下**不**填充 `<ul>`（懒渲染）——
      //   否则候选文本进入父节点 `textContent`，与原版不一致。
      if (list.hidden) list.replaceChildren()
      else renderOptions()
      renderValue()
    })
    observer.observe(hiddenSelect, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['disabled'],
    })
    carrierObserver = observer
    hiddenSelect.addEventListener('change', () => setValue(hiddenSelect.value))
  }

  const handle: SettingsSelectHandle = {
    element: root,
    trigger,
    setItems,
    setValue,
    getValue: () => value,
    destroy,
  }
  // 供 options.js（另一个 bundle）在动态改选项文案时更新自绘下拉，
  // 无需回写原生 `<option>.textContent`（避免行文本泄漏，见 F-320 / D-192）。
  if (hiddenSelect) {
    ;(
      hiddenSelect as HTMLSelectElement & {
        __imtSettingsSelectHandle?: SettingsSelectHandle
      }
    ).__imtSettingsSelectHandle = handle
  }
  return handle
}
