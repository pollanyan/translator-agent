/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * 语言下拉组件（复刻原版 Immersive Translate v1.34.4 的**可搜索**语言选择器）。
 *
 * 取证（`recovery-v1.34.4-unpack/wakaru-unpack/`）：
 * - popup 触发器 + 面板：`Y9()`（`popup-entry-auto/popup.js:83576`）——
 *   `div.select-languages`（variant=popup 时加 `select-languages--popup`）
 *   → `div.select-languages-box` → `div.select-languages-text` + 箭头图标 `xp()`；
 *   面板由 `gm()`（同文件 `:82972`）渲染：`presentation: 'drawer' | 'dropdown'`；
 * - 搜索过滤：`gm()` 内 `options.filter(U => { const Q = q.value.trim();
 *   return Q ? (U.label?.includes(Q) || U.value.includes(Q)) : true })`；
 * - 列表项：`li[role=option]` + `label.checkbox-label` + `span.imt-dropdown-option-label`，
 *   选中态 `class="active"`（`gm()` 的 `li` 渲染块）；
 * - 键盘：`ArrowDown/ArrowUp` 移动、`Home/End` 首尾、`Enter/Space` 选中、`Escape` 关闭
 *   （`gm()` 的 `li.onKeyDown` 与 document 级 `keydown` 监听）；
 * - 抽屉形态：`Tr()`（`popup.js:78256`）—— `.drawer-overlay` + `.drawer-panel.select-drawer-panel`
 *   + `.drawer-header`（`.drawer-title` / `.drawer-close`）+ `.drawer-body.select-drawer-body`；
 * - 设置页目标语言：`RNe()`（`options-entry-auto/entry.js:36945`）用**按钮触发器**
 *   `.options-lang-select-trigger`（内含 `.options-lang-select-text`）+ `Ot()` 下拉
 *   （同文件 `:30844`，`className: 'options-language-dropdown'`）；
 * - 样式：popup `FP`（`popup.js:83428`）与 `_P`（`popup.js:82572`）、
 *   options 的 `.options-language-dropdown` 段（`options-entry-auto/entry.js:30691`）。
 *
 * ⚠️ 本组件只做**单选**（原版 popup 源/目标语言 `multiple: false`，
 * 设置页目标语言 `multiple: false`；原版多选只用于「输入翻译」面板与
 * 「总是翻译的语言」列表，本项目无对应子系统）。
 */

const SVG_NS = 'http://www.w3.org/2000/svg'

export interface LanguagePickerItem {
  /** 语言码（如 `zh-CN`、`auto`） */
  value: string
  /** 显示名（本地化名） */
  label: string
}

export interface LanguagePickerConfig {
  /**
   * 渲染形态：
   * - `popup` = 底部抽屉（popup 源/目标语言，原版 `Y9()` + `gm()`）；
   * - `dropdown` = 锚定下拉（`div.select-languages` + `.imt-dropdown`）；
   * - `options` = 设置页形态（原版 `RNe()`：`<button class="select options-lang-select-trigger">`
   *   + `<span class="options-lang-select-text">` + `.options-language-dropdown` 下拉，
   *   选项内容为 `div.options-lang-dropdown-option`）。
   */
  variant: 'popup' | 'dropdown' | 'options'
  /** 触发器附加类名（原版 `popup-source-language` / `options-lang-select-trigger`） */
  className?: string
  items: LanguagePickerItem[]
  value: string
  /** 搜索框 placeholder */
  searchPlaceholder: string
  /**
   * 不显示搜索框（原版 `Ot`（popup.js:82972）的 `hideSearch` 选项 ——
   * 字体下拉 `bw()` 就是这种形态）。
   */
  hideSearch?: boolean
  /** 抽屉标题（仅 `variant='popup'` 用） */
  drawerTitle?: string
  /** 触发器的无障碍标签 */
  ariaLabel?: string
  /**
   * 组件根节点的 id（原版 popup 里语言选择器本身就是语言行的直接子节点，
   * 没有额外包裹层 ⇒ 我们的根节点也直接承担 id）。
   */
  id?: string
  /**
   * 触发器禁用（原版 `ka()` 的 `disabled`：`button.select.options-lang-select-trigger[disabled]`，
   * 点击 / 键盘都不展开，`options_v2.js` @4237586）。
   */
  disabled?: boolean
  /**
   * 下拉面板的**额外类名**（原版 `Ma` 的 `className` prop —— `ka()` 在 AI 批量卡片里
   * 传 `"options-language-dropdown settings-v2-select-options"`，`options_v2.js` @4237586）。
   */
  dropdownClassName?: string
  onChange: (value: string) => void
}

export interface LanguagePickerHandle {
  readonly element: HTMLElement
  setItems(items: LanguagePickerItem[]): void
  setValue(value: string): void
  getValue(): string
  /** 动态启停触发器（原版 `ka()` 的 `disabled` 是响应式的）。 */
  setDisabled(disabled: boolean): void
  open(): void
  close(): void
  destroy(): void
}

/** 原版箭头图标 `xp()`（`popup.js:54888`）：8×8 三角，填充 #999999。 */
function arrowDownIcon(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('width', '8')
  svg.setAttribute('height', '8')
  svg.setAttribute('viewBox', '0 0 8 8')
  svg.setAttribute('fill', 'none')
  svg.setAttribute('class', 'arrow-down')
  const group = document.createElementNS(SVG_NS, 'g')
  group.setAttribute('opacity', '0.8')
  const path = document.createElementNS(SVG_NS, 'path')
  path.setAttribute(
    'd',
    'M3.47973 6.38643L0.729297 3.32216C0.61688 3.19694 0.554695 3.03459 0.554688 2.8663C0.554688 2.48924 0.860547 2.18359 1.23784 2.18359H6.73871C6.90707 2.18358 7.06951 2.24572 7.19488 2.35809C7.47574 2.60986 7.49919 3.04148 7.24726 3.32216L4.49682 6.38644C4.48032 6.40482 4.46283 6.42229 4.44444 6.43878C4.16358 6.69055 3.73166 6.66711 3.47973 6.38643Z',
  )
  path.setAttribute('fill', '#999999')
  group.append(path)
  svg.append(group)
  return svg
}

/**
 * 原版设置页箭头 `Pn()`（`options/J0.js:4348`，同 `options_v2.js` 的 `Oi()` @1407163）：
 * **16×16**、`fill: currentColor`（颜色跟随触发器）。
 *
 * ⚠️ 与 popup 的 8×8 `xp()` 不是同一个图标：原版设置页所有
 * `.options-lang-select-trigger` 都用 `Pn()`（`options/entry.js` @795487 等 7 处；
 * 8×8 的 `_A()` 只在 `useCustomArrow` 时用，@29125）。
 */
function optionsArrowDownIcon(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('width', '16')
  svg.setAttribute('height', '16')
  svg.setAttribute('viewBox', '0 0 16 16')
  svg.setAttribute('fill', 'none')
  svg.setAttribute('class', 'arrow-down')
  const path = document.createElementNS(SVG_NS, 'path')
  path.setAttribute(
    'd',
    'M8.0023 9.68007L3.83278 5.51245L3.02478 6.32007L8.00268 11.2953L12.9756 6.32007L12.1673 5.51245L8.0023 9.68007Z',
  )
  path.setAttribute('fill', 'currentColor')
  svg.append(path)
  return svg
}

/** 原版搜索图标 `dE()`（`popup.js:54560`）：14×15 放大镜，填充 #CCCCCC。 */
function searchIcon(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('class', 'imt-search-icon')
  svg.setAttribute('width', '14')
  svg.setAttribute('height', '15')
  svg.setAttribute('viewBox', '0 0 14 15')
  const path = document.createElementNS(SVG_NS, 'path')
  path.setAttribute(
    'd',
    'M5.11652 10.3036C3.81805 10.3036 2.7134 9.84823 1.80256 8.93753C0.89187 8.0267 0.436523 6.92225 0.436523 5.6242C0.436523 4.32614 0.89187 3.2217 1.80256 2.31087C2.7134 1.40017 3.81784 0.944824 5.1159 0.944824C6.41395 0.944824 7.5184 1.40017 8.42923 2.31087C9.33993 3.2217 9.79527 4.32635 9.79527 5.62482C9.79527 6.16969 9.70583 6.69066 9.52694 7.18774C9.34791 7.68496 9.10562 8.13385 8.80007 8.53441L13.3867 13.1211C13.5021 13.2364 13.5612 13.3605 13.5638 13.4936C13.5665 13.6266 13.5074 13.7535 13.3867 13.8742C13.266 13.9949 13.137 14.0552 12.9996 14.0552C12.8624 14.0552 12.7335 13.9949 12.6128 13.8742L8.02611 9.30837C7.60944 9.62462 7.15257 9.86955 6.65548 10.0432C6.1584 10.2168 5.64541 10.3036 5.11652 10.3036ZM5.1159 9.22045C6.1202 9.22045 6.97062 8.87212 7.66715 8.17545C8.36382 7.47892 8.71215 6.6285 8.71215 5.6242C8.71215 4.61989 8.36382 3.76948 7.66715 3.07295C6.97062 2.37628 6.1202 2.02795 5.1159 2.02795C4.11159 2.02795 3.26118 2.37628 2.56465 3.07295C1.86798 3.76948 1.51965 4.61989 1.51965 5.6242C1.51965 6.6285 1.86798 7.47892 2.56465 8.17545C3.26118 8.87212 4.11159 9.22045 5.1159 9.22045Z',
  )
  path.setAttribute('fill', '#CCCCCC')
  svg.append(path)
  return svg
}

/** 原版抽屉关闭按钮（`Tr()`，`popup.js:78318`）：20×20 叉，描边 #999999。 */
function closeIcon(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('width', '20')
  svg.setAttribute('height', '20')
  svg.setAttribute('viewBox', '0 0 20 20')
  svg.setAttribute('fill', 'none')
  for (const d of ['M15 5L5 15', 'M5 5L15 15']) {
    const path = document.createElementNS(SVG_NS, 'path')
    path.setAttribute('d', d)
    path.setAttribute('stroke', '#999999')
    path.setAttribute('stroke-width', '1.5')
    path.setAttribute('stroke-linecap', 'round')
    path.setAttribute('stroke-linejoin', 'round')
    svg.append(path)
  }
  return svg
}

/**
 * 挂载语言下拉。
 *
 * @param container 挂载点（组件会把自己的 `div.select-languages` 放进去）
 */
export function mountLanguagePicker(
  container: HTMLElement,
  config: LanguagePickerConfig,
  /**
   * 挂载位置：把根节点插到该节点之前（`null`/省略 ⇒ 追加到末尾）。
   * 原版 popup 的语言行是
   * `div.translate-language-row > [源选择器, img.translate-language-arrow, 目标选择器]`
   * （`popup-entry-auto/popup.js:3111350` 的 `h(jP, {...})`）⇒ 两个选择器
   * 必须**直接**是 flex 行的子节点（中间夹箭头），不能各裹一层容器。
   */
  mountBefore?: Node | null,
): LanguagePickerHandle {
  const state = {
    items: config.items,
    value: config.value,
    query: '',
    open: false,
  }
  let disabled = config.disabled === true

  const root = document.createElement('div')
  if (config.id) root.id = config.id
  if (config.variant === 'options') {
    // 设置页：原版 `RNe()`（`options-entry-auto/entry.js:36945`）用的是
    // `<button type="button" class="select options-lang-select-trigger">`。
    root.className = 'options-lang-select-container'
  } else {
    root.className = `select-languages${config.variant === 'popup' ? ' select-languages--popup' : ''}`
  }

  const box: HTMLElement =
    config.variant === 'options'
      ? Object.assign(document.createElement('button'), { type: 'button' })
      : document.createElement('div')
  if (config.variant === 'options') {
    box.className = `select options-lang-select-trigger${config.className ? ` ${config.className}` : ''}`
  } else {
    box.className = `select-languages-box${config.className ? ` ${config.className}` : ''}`
  }
  box.setAttribute('role', 'button')
  box.setAttribute('aria-haspopup', 'listbox')
  box.setAttribute('aria-expanded', 'false')
  box.tabIndex = 0
  if (config.ariaLabel) box.setAttribute('aria-label', config.ariaLabel)
  /** `variant='options'` 的触发器是 `<button>`（原版 `ka()` 的 `button.select`）。 */
  const trigger = config.variant === 'options' ? (box as HTMLButtonElement) : null
  if (trigger) trigger.disabled = disabled

  const textEl = document.createElement(config.variant === 'options' ? 'span' : 'div')
  textEl.className =
    config.variant === 'options' ? 'options-lang-select-text' : 'select-languages-text'
  box.append(textEl, config.variant === 'options' ? optionsArrowDownIcon() : arrowDownIcon())
  root.append(box)
  if (mountBefore) container.insertBefore(root, mountBefore)
  else container.append(root)

  // ── 面板（按需创建）──────────────────────────────────────────────────
  let overlay: HTMLElement | null = null
  let panel: HTMLElement | null = null
  /** 下拉主体（`.imt-dropdown`）—— 原版 `gm()` 的内联 `display` 作用在这个元素上。 */
  let dropdownEl: HTMLElement | null = null
  let listEl: HTMLUListElement | null = null
  let searchInput: HTMLInputElement | null = null
  let activeIndex = -1

  const selectedLabel = (): string =>
    state.items.find((item) => item.value === state.value)?.label ?? ''

  const renderTrigger = (): void => {
    textEl.textContent = selectedLabel()
    box.setAttribute('aria-expanded', state.open ? 'true' : 'false')
    // 测试 / e2e 可观测钩子：当前值 + 列表（不引入隐藏原生 select）。
    root.dataset.langValue = state.value
    root.dataset.langItems = JSON.stringify(state.items)
  }

  /** 过滤规则与原版 `gm()` 一致：命中 label 或 value 即保留。 */
  const filteredItems = (): LanguagePickerItem[] => {
    const query = state.query.trim()
    if (!query) return state.items
    return state.items.filter((item) => item.label.includes(query) || item.value.includes(query))
  }

  const renderList = (): void => {
    if (!listEl) return
    const items = filteredItems()
    listEl.textContent = ''
    items.forEach((item, index) => {
      const li = document.createElement('li')
      li.setAttribute('role', 'option')
      li.setAttribute('aria-selected', item.value === state.value ? 'true' : 'false')
      li.tabIndex = item.value === state.value ? 0 : -1
      li.className = item.value === state.value ? 'active' : ''
      li.dataset.value = item.value
      const label = document.createElement('label')
      label.className = 'checkbox-label'
      const span = document.createElement('span')
      span.className = 'imt-dropdown-option-label'
      span.title = item.label
      span.textContent = item.label
      label.append(span)
      li.append(
        config.variant === 'options'
          ? (() => {
              // 原版设置页 `RNe()` 的 `renderOption`（`entry.js:36945`）：
              // `<div class="options-lang-dropdown-option">{S}</div>`。
              const option = document.createElement('div')
              option.className = 'options-lang-dropdown-option'
              option.textContent = item.label
              return option
            })()
          : label,
      )
      li.addEventListener('click', (event) => {
        event.stopPropagation()
        select(item.value)
      })
      li.addEventListener('keydown', (event) => {
        const key = event.key
        if (key === 'ArrowDown' || key === 'ArrowUp') {
          event.preventDefault()
          event.stopPropagation()
          const next = index + (key === 'ArrowDown' ? 1 : -1)
          if (next >= 0 && next < items.length) {
            activeIndex = next
            focusActive()
          }
          return
        }
        if (key === 'Home' || key === 'End') {
          event.preventDefault()
          event.stopPropagation()
          activeIndex = key === 'Home' ? 0 : items.length - 1
          focusActive()
          return
        }
        if (key === 'Enter' || key === ' ' || key === 'Spacebar') {
          event.preventDefault()
          event.stopPropagation()
          select(item.value)
        }
      })
      listEl?.append(li)
    })
    if (activeIndex >= items.length) activeIndex = items.length - 1
  }

  const focusActive = (): void => {
    if (!listEl) return
    const items = Array.from(listEl.querySelectorAll('li'))
    const target = items[activeIndex] as (HTMLElement & { focus: () => void }) | undefined
    // 不能用 `instanceof HTMLElement`：单测只注入 `globalThis.document`，
    // jsdom 的 `HTMLElement` 全局并未注入 ⇒ 运行时会抛 ReferenceError。
    // `querySelectorAll('li')` 的结果必然可聚焦，直接调用即可。
    if (target) target.focus()
  }

  const select = (value: string): void => {
    state.value = value
    renderTrigger()
    renderList()
    config.onChange(value)
    close()
  }

  const buildPanel = (): void => {
    if (panel) return
    const dropdown = document.createElement('div')
    dropdown.className = [
      config.variant === 'popup'
        ? 'imt-dropdown imt-dropdown--drawer'
        : 'imt-dropdown options-language-dropdown',
      config.dropdownClassName,
    ]
      .filter(Boolean)
      .join(' ')

    const searchBox = document.createElement('div')
    searchBox.className = 'imt-search-box'
    const input = document.createElement('input')
    input.type = 'text'
    input.placeholder = config.searchPlaceholder
    input.setAttribute('aria-label', config.searchPlaceholder)
    searchBox.append(searchIcon(), input)
    // 原版 `Ot`（popup.js:82972）有 `hideSearch` 选项（字体下拉就是这种）。
    // ⚠️ 不能用 `hidden` 属性：`.imt-search-box { display: flex }` 的特异性高于
    // UA 的 `[hidden] { display: none }` ⇒ 必须走行内样式。
    if (config.hideSearch) searchBox.style.display = 'none'

    const list = document.createElement('ul')
    list.setAttribute('role', 'listbox')

    dropdown.append(searchBox, list)
    searchInput = input
    listEl = list
    dropdownEl = dropdown

    input.addEventListener('input', () => {
      state.query = input.value
      activeIndex = -1
      renderList()
    })
    input.addEventListener('click', (event) => event.stopPropagation())
    input.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown') {
        event.preventDefault()
        activeIndex = 0
        focusActive()
        return
      }
      if (event.key === 'Escape') {
        event.preventDefault()
        close()
      }
    })

    if (config.variant === 'popup') {
      // 抽屉形态：遮罩 + 面板 + 标题栏 + 主体（原版 `Tr()`）。
      overlay = document.createElement('div')
      overlay.className = 'drawer-overlay select-drawer-overlay'
      const drawerPanel = document.createElement('div')
      drawerPanel.className = 'drawer-panel select-drawer-panel'
      const header = document.createElement('div')
      header.className = 'drawer-header'
      const title = document.createElement('span')
      title.className = 'drawer-title'
      title.textContent = config.drawerTitle ?? ''
      const closeBtn = document.createElement('div')
      closeBtn.className = 'drawer-close'
      closeBtn.setAttribute('role', 'button')
      closeBtn.setAttribute('aria-label', config.drawerTitle ?? '')
      closeBtn.append(closeIcon())
      closeBtn.addEventListener('click', (event) => {
        event.stopPropagation()
        close()
      })
      header.append(title, closeBtn)
      const body = document.createElement('div')
      body.className = 'drawer-body select-drawer-body'
      body.append(dropdown)
      drawerPanel.append(header, body)
      overlay.append(drawerPanel)
      overlay.addEventListener('click', (event) => {
        if (event.target === overlay) close()
      })
      panel = overlay
    } else {
      // 锚定下拉（原版设置页 `Ot()`）：挂在触发器容器内，绝对定位。
      root.append(dropdown)
      panel = dropdown
    }
  }

  const open = (): void => {
    if (state.open || disabled) return
    state.open = true
    state.query = ''
    buildPanel()
    renderTrigger()
    renderList()
    if (panel) {
      // 原版 `gm()` 的内联样式：`display: show ? "flex" : "none"`
      // （`popup-entry-auto/popup.js` 的 `gm()` 内 `display: show ? "flex" : "none"`）
      // ⇒ 下拉主体默认 CSS 是 `display:none`，必须用内联样式覆盖。
      if (dropdownEl) dropdownEl.style.display = 'flex'
      if (config.variant === 'popup') {
        overlay?.classList.add('drawer-visible')
        // 原版抽屉挂到 popup 容器内（`portalTarget: C.current?.closest(".popup-container")`，
        // `popup.js:83685`）⇒ 有就挂进去，没有才挂 body。
        const portal = root.closest('.popup-container') ?? document.body
        portal.append(overlay as HTMLElement)
      }
    }
    if (searchInput) {
      searchInput.value = ''
      searchInput.focus()
    }
    if (config.variant !== 'popup' && listEl) {
      // 原版设置页 `RNe()`（`options/entry.js:36945`）在打开时算：
      //   `maxListHeight = max(innerHeight - rect.bottom - 20 - 48, 100)`
      //   （`Ot()` 内部再用 `min(..., maxListHeight, 550)` 夹住列表高度）
      // v2 的 `ka()`（`options_v2.js` @4237586）在 `hideSearch` 时**不减 48**
      //   （`F = p.hideSearch ? 0 : 48` —— 那 48 是搜索框的高度）。
      const rect = box.getBoundingClientRect()
      // `window` 在只注入 `globalThis.document` 的单测环境里未定义 ⇒ 用
      // `typeof window !== 'undefined'` 兜底（否则 ReferenceError）。
      const viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 0
      const searchBoxHeight = config.hideSearch ? 0 : 48
      const maxListHeight = Math.max(viewportHeight - rect.bottom - 20 - searchBoxHeight, 100)
      listEl.style.maxHeight = `${Math.min(maxListHeight, 550)}px`
    }
  }

  const close = (): void => {
    if (!state.open) return
    state.open = false
    state.query = ''
    if (panel) {
      if (config.variant === 'popup') {
        overlay?.classList.remove('drawer-visible')
        overlay?.remove()
      }
      if (dropdownEl) dropdownEl.style.display = 'none'
      panel.style.display = 'none'
    }
    renderTrigger()
  }

  const onDocumentPointerDown = (event: Event): void => {
    if (!state.open) return
    const target = event.target
    if (!(target instanceof Node)) return
    if (root.contains(target) || panel?.contains(target)) return
    close()
  }

  const onDocumentKeyDown = (event: KeyboardEvent): void => {
    if (!state.open) return
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
      box.focus()
    }
  }

  box.addEventListener('click', (event) => {
    event.stopPropagation()
    if (disabled) return
    if (state.open) close()
    else open()
  })
  box.addEventListener('keydown', (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      if (disabled) return
      if (!state.open) open()
    }
  })
  document.addEventListener('pointerdown', onDocumentPointerDown)
  document.addEventListener('keydown', onDocumentKeyDown)

  renderTrigger()

  return {
    element: root,
    setItems(items: LanguagePickerItem[]): void {
      state.items = items
      renderTrigger()
      if (state.open) renderList()
    },
    setValue(value: string): void {
      state.value = value
      renderTrigger()
      if (state.open) renderList()
    },
    getValue(): string {
      return state.value
    },
    setDisabled(next: boolean): void {
      disabled = next
      if (trigger) trigger.disabled = next
      if (next) close()
    },
    open,
    close,
    destroy(): void {
      document.removeEventListener('pointerdown', onDocumentPointerDown)
      document.removeEventListener('keydown', onDocumentKeyDown)
      if (config.variant === 'popup') overlay?.remove()
      else panel?.remove()
      root.remove()
    },
  }
}
