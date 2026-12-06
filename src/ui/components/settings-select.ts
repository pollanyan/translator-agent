/**
 * 设置页通用的**自绘下拉**（复刻原版 Immersive Translate v1.35.4 的
 * `.settings-v2-select`）。
 *
 * 取证：`recovery-v1.35.4-unpack/original-1354/styles/options-v2.css`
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

const SVG_NS = 'http://www.w3.org/2000/svg'

export interface SettingsSelectItem {
  value: string
  label: string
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
  svg.setAttribute('viewBox', '0 0 16 16')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('focusable', 'false')
  const path = document.createElementNS(SVG_NS, 'path')
  path.setAttribute('d', 'M3.5 6L8 10.5 12.5 6z')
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

  const valueIcon = document.createElement('span')
  valueIcon.className = 'settings-v2-select-icon'
  valueIcon.setAttribute('aria-hidden', 'true')
  valueIcon.hidden = true
  const valueSpan = document.createElement('span')
  valueSpan.className = 'settings-v2-select-label'
  trigger.appendChild(valueIcon)
  trigger.appendChild(valueSpan)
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
  /** 组件自身在写隐藏载体时置位，避免 `value` setter 回环。 */
  let writingCarrier = false

  const labelOf = (v: string): string =>
    items.find((it) => it.value === v)?.label ?? items[0]?.label ?? ''

  function renderOptions(): void {
    list.replaceChildren()
    options = []
    for (const item of items) {
      const li = document.createElement('li')
      li.setAttribute('role', 'option')
      li.className = 'settings-v2-select-option'
      li.dataset.value = item.value
      if (item.value === value) li.setAttribute('aria-selected', 'true')
      if (item.disabled) li.setAttribute('aria-disabled', 'true')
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
      li.addEventListener('click', () => {
        if (item.disabled) return
        // 导航项：不改内部值、不写原生 <select>，交给调用方去跳转。
        if (!config.isNavigationItem?.(item.value)) setValue(item.value)
        config.onChange(item.value)
        close()
      })
      list.appendChild(li)
      options.push(li)
    }
  }

  function renderValue(): void {
    valueSpan.textContent = labelOf(value)
    const item = items.find((it) => it.value === value)
    if (item?.icon) {
      valueIcon.innerHTML = item.icon
      valueIcon.hidden = false
    } else {
      valueIcon.innerHTML = ''
      valueIcon.hidden = true
    }
  }

  function open(): void {
    // ⚠️ 2026-12-07（F-320）：**打开时才渲染选项**（懒渲染）。
    //   原版 `tn()` 的选项列表是展开时才渲染的 —— 真机实测原版
    //   `shortcuts.hover` 段的 `textContent` 里选项文案只出现**一次**
    //   （即 trigger 的当前值），不出现全部候选。
    //   而此前 `renderOptions()` 在初始化就填充 `<ul>` ⇒ 全部候选文本进入
    //   `textContent`（即使 `ul.hidden`），实测泄漏成
    //   「不做任何事情+ Ctrl 翻译/还原该段+ Alt…+ Shift…+ 直接翻译该段+ 自定义快捷键」。
    if (list.childElementCount === 0) renderOptions()
    list.hidden = false
    trigger.setAttribute('aria-expanded', 'true')
    document.addEventListener('click', onDocClick, true)
    document.addEventListener('keydown', onKeyDown, true)
  }

  function close(): void {
    list.hidden = true
    trigger.setAttribute('aria-expanded', 'false')
    document.removeEventListener('click', onDocClick, true)
    document.removeEventListener('keydown', onKeyDown, true)
  }

  function onDocClick(event: Event): void {
    if (!root.contains(event.target as Node)) close()
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      close()
      return
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const current = options.findIndex((li) => li.getAttribute('aria-selected') === 'true')
    const delta = event.key === 'ArrowDown' ? 1 : -1
    const next = options[(current + delta + options.length) % options.length]
    if (!next) return
    setValue(next.dataset.value ?? value)
  }

  function setValue(next: string): void {
    value = next
    renderValue()
    for (const li of options) {
      if (li.dataset.value === next) li.setAttribute('aria-selected', 'true')
      else li.removeAttribute('aria-selected')
    }
    if (hiddenSelect) {
      writingCarrier = true
      try {
        hiddenSelect.value = next
      } finally {
        writingCarrier = false
      }
    }
  }

  trigger.addEventListener('click', () => {
    if (list.hidden) open()
    else close()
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
      const next = [...hiddenSelect.options].map((option, i) => ({
        value: option.value,
        label: option.textContent?.trim() ?? option.value,
        disabled: option.disabled,
        // 原生 `<select>` 放不了图标 ⇒ 沿用调用方已给的图标（按位置对齐）。
        icon: items[i]?.icon,
      }))
      // 合成项（原生 <select> 里没有）必须原样带回，否则每次都丢。
      const synthetic = items.filter((item) => item.synthetic)
      const merged = [...next, ...synthetic]
      const same =
        merged.length === items.length &&
        merged.every(
          (item, i) =>
            item.value === items[i]?.value &&
            item.label === items[i]?.label &&
            item.icon === items[i]?.icon,
        )
      if (same) return
      items = merged
      // ⚠️ 2026-12-07（F-320）：关闭态下**不**填充 `<ul>`（懒渲染）——
      //   否则候选文本进入父节点 `textContent`，与原版不一致。
      if (list.hidden) list.replaceChildren()
      else renderOptions()
      renderValue()
    })
    observer.observe(hiddenSelect, { childList: true, subtree: true })
    hiddenSelect.addEventListener('change', () => setValue(hiddenSelect.value))
  }

  return {
    element: root,
    trigger,
    setItems,
    setValue,
    getValue: () => value,
    destroy,
  }
}
