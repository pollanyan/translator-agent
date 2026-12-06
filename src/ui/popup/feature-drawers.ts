/**
 * popup 的两个「功能设置」抽屉 —— **悬停翻译设置** 与 **划词翻译设置**。
 *
 * 原版证据（`recovery-v1.35.4-unpack/wakaru-unpack/popup/popup.js`）：
 *
 * **功能按钮点击后的行为是打开抽屉，不是执行翻译**（用户 2026-11-29 报告）：
 * ```js
 * // XB() @:98821-98852 的 buttons 列表
 * C = { key: "hover", title: t_1("mouse-translate"), onClick: () => { l("hover"); d(true) } }
 * g.push({ title: t_1("widget.selectionTranslation"), onClick: () => { l("true"); p(true) } })
 * // 渲染：ctx && (y ? f(QB,{visible:c,...}) : f(WB,{visible:c,...}))   ← 悬停抽屉
 * //       !any && ctx && f(r1,{visible:g,...})                        ← 划词抽屉
 * ```
 *
 * **悬停抽屉** `QB({visible,onClose,ctx,actionsRef})` @`:97935-98178`：
 * - `f(jr, { title: hoverTranslateSettingsTitle, bodyClassName: "drawer-body-hover",
 *            footerText: hoverTranslateCustomShortcutText, onFooterClick })`
 * - body = `div.popup-drawer-container`
 *   ├── `div.popup-drawer-card`
 *   │   ├── `popup-drawer-card-header`（`hoverTranslateEnableLabel` + `input[role=switch]`）
 *   │   ├── `popup-drawer-card-divider`
 *   │   └── `popup-drawer-demo-region-min`
 *   │        `Auto` ⇒ `e1({icon: el, text: mouseHoldKeyAuto})`（"直接翻译该段"）
 *   │        否则 ⇒ `popup-drawer-demo`：icon + "+" + keycap(键名) + "=" + 效果名
 *   ├── `wa({label: triggerMode,     options: d, currentMode: g, onSelect: y, getLabel: x})`
 *   └── `wa({label: triggerEffect,   options: p, currentMode: u ? "" : c, onSelect: A,
 *            getLabel: b, isOptionDisabled: () => u})`
 * - 开关写 `generalRule.mouseHoverHoldKey`（勾上 = 偏好键，取消 = `"Off"`，`:97964-97975`）；
 * - 触发方式写 `mouseHoverPreferenceKey` + （已启用时才同步）`mouseHoverHoldKey`
 *   （`:97976-97998`）；选 `Other` ⇒ 打开设置页 `#shortcuts` 并关闭抽屉；
 * - 触发效果写 `mouseHoverEffect`，`Auto` 时**不可选**（`:97999-98011`）。
 *
 * **划词抽屉** `r1({visible,onClose,ctx,actionsRef,...})` @`:98366-98742`：
 * - `f(jr, { title: widget.selectionTranslation, bodyClassName: "drawer-body-selection" })`
 * - body = `popup-drawer-container`：可选 `popup-drawer-tabs`（划词翻译 / 圈选翻译）
 *   + `popup-drawer-card`（`enableSelectionTranslationTitle` + switch + divider
 *     + demo 区 + `wa({label: triggerMode, options: T, currentMode: p, onSelect: D})`）
 * - 开关写 `generalRule["selectionTranslation.add"].enable`（`:98424-98438`）；
 * - 触发方式写 `["selectionTranslation.add"].triggerMode`（`:98496-98509`）。
 *
 * 枚举常量（照抄原版）：
 * ```js
 * // :7298 / :7308 / :7331
 * ao = ["Ctrl","Shift","Alt","MouseHoldKeyPressHold","Auto","Off","OtherCustom","Other"]
 * h4 = ["translateRestore","translateOnly","restoreOnly"]
 * rc = ["Ctrl","Alt","Shift"]
 * // :98409-98421 划词触发方式
 * T = [direct, icon, mini, ...rc]（labelKey 分别为
 *      selectionTranslationTriggerModeDescriptionForDirect / …ForIcon / …ForMini /
 *      selectionTranslationShortcut）
 * ```
 *
 * ⚠️ 本项目**不实现**（与 SPEC 一致，显式说明避免被当成漏做）：
 * - 圈选翻译 tab / 截图区域翻译 ⇒ 图片翻译族，SPEC §3.2 排除；
 * - 会员图标（`fa` = pro 徽章）⇒ SPEC §3.2 排除会员；
 * - `onReport` 埋点 ⇒ 本项目无上报链路。
 */

import { t } from '../i18n.ts'

/** 原版 `ao`（popup.js:7298）—— 悬停触发方式全集。 */
export const HOVER_TRIGGER_OPTIONS = [
  'Ctrl',
  'Shift',
  'Alt',
  'MouseHoldKeyPressHold',
  'Auto',
  'Off',
  'OtherCustom',
  'Other',
] as const

/** 原版 `h4`（popup.js:7308）—— 悬停触发效果全集。 */
export const HOVER_EFFECT_OPTIONS = ['translateRestore', 'translateOnly', 'restoreOnly'] as const

/** 原版 `rc`（popup.js:7331）—— 划词抽屉的快捷键选项。 */
export const SELECTION_SHORTCUT_OPTIONS = ['Ctrl', 'Alt', 'Shift'] as const

/** 划词触发方式（原版 `T` @popup.js:98409-98421）。 */
export const SELECTION_TRIGGER_OPTIONS = [
  'direct',
  'icon',
  'mini',
  ...SELECTION_SHORTCUT_OPTIONS,
] as const

export type HoverTrigger = (typeof HOVER_TRIGGER_OPTIONS)[number]
export type HoverEffect = (typeof HOVER_EFFECT_OPTIONS)[number]
export type SelectionTrigger = (typeof SELECTION_TRIGGER_OPTIONS)[number]

/**
 * 悬停抽屉「触发方式」可选项（原版 `d`，`popup.js:97946-97955`）：
 * `ao.filter(M => !(M === "Off" || (l && M === "OtherCustom")))`
 * 其中 `l = ao.includes(s)`（偏好键是三个修饰键之一时隐藏 `OtherCustom`）。
 */
export function hoverTriggerChoices(preferenceKey: string): readonly HoverTrigger[] {
  const isModifier = (SELECTION_SHORTCUT_OPTIONS as readonly string[]).includes(preferenceKey)
  return HOVER_TRIGGER_OPTIONS.filter(
    (option) => !(option === 'Off' || (isModifier && option === 'OtherCustom')),
  )
}

/** 文案映射：与 `DrawerLabels` 配合，把枚举值渲染成原版本地化文案。 */
export interface DrawerTexts {
  title: string
  enableLabel: string
  triggerModeLabel: string
  triggerEffectLabel?: string
  footerText?: string
  triggerLabel: (option: string, forOption?: boolean) => string
  /** 划词 demo 的结果文案（原版 `translateSelectedContent` = 「翻译选中内容」）。 */
  selectedContentLabel?: string
  effectLabel?: (option: string) => string
}

export interface HoverDrawerState {
  /** 原版 `i`：`generalRule.mouseHoverHoldKey !== "Off"`。 */
  enabled: boolean
  /** 原版 `s`：偏好键（与 `mouseHoverHoldKey` 不一致时用后者）。 */
  trigger: string
  /** 原版 `c`：`mouseHoverEffect || "translateRestore"`。 */
  effect: string
}

export interface HoverDrawerCallbacks {
  onToggleEnabled: (enabled: boolean, fallbackKey: string) => void
  onSelectTrigger: (option: HoverTrigger) => void
  onSelectEffect: (option: HoverEffect) => void
  onFooterClick: () => void
  onClose: () => void
}

export interface SelectionDrawerState {
  /** 原版 `g`：`ctx.rule.selectionTranslation?.enable ?? false`。 */
  enabled: boolean
  /** 原版 `p`：`triggerMode || "icon"`。 */
  trigger: string
}

export interface SelectionDrawerCallbacks {
  onToggleEnabled: (enabled: boolean, fallbackTrigger: string) => void
  onSelectTrigger: (option: SelectionTrigger) => void
  onClose: () => void
}

/**
 * 原版 `wa()` 选择器（`popup.js:97877-97900`）：
 * ```
 * div.popup-drawer-trigger
 *   ├── div.popup-drawer-trigger-label
 *   └── div.popup-drawer-trigger-options > div.popup-drawer-trigger-option[.selected][.disabled]
 * ```
 */
export function buildDrawerTrigger(options: {
  label: string
  items: readonly { name: string; label: string }[]
  current: string
  /** 原版 `isOptionDisabled(option)`：该选项置灰不可点。 */
  isOptionDisabled?: (name: string) => boolean
  onSelect: (name: string) => void
}): HTMLElement {
  const root = document.createElement('div')
  root.className = 'popup-drawer-trigger'

  const label = document.createElement('div')
  label.className = 'popup-drawer-trigger-label'
  label.textContent = options.label
  root.appendChild(label)

  const list = document.createElement('div')
  list.className = 'popup-drawer-trigger-options'
  list.setAttribute('role', 'radiogroup')
  list.setAttribute('aria-label', options.label)

  for (const item of options.items) {
    const disabled = options.isOptionDisabled?.(item.name) === true
    // 原版用 `div` + onClick；这里用 `button` 以获得键盘可达性（原有代码同口径）。
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'popup-drawer-trigger-option'
    button.setAttribute('role', 'radio')
    button.dataset.option = item.name
    button.textContent = item.label
    const selected = item.name === options.current
    if (selected) button.classList.add('popup-drawer-trigger-option-selected')
    button.setAttribute('aria-checked', String(selected))
    if (disabled) {
      button.disabled = true
      button.classList.add('popup-drawer-trigger-option-disabled')
      button.setAttribute('aria-disabled', 'true')
    } else {
      button.addEventListener('click', () => options.onSelect(item.name))
    }
    list.appendChild(button)
  }
  root.appendChild(list)
  return root
}

/**
 * 原版 `jr()` 抽屉外壳（`popup.js:83443-83560`）：
 * `div.drawer-overlay[.drawer-visible] > div.drawer-panel[style.maxHeight=90%]`
 *   → `.drawer-header`（`.drawer-title` + `.drawer-close`）
 *   → `.drawer-body <bodyClassName>`
 *   → 可选 `.drawer-footer > .drawer-footer-text`
 *
 * ⚠️ 与原版一致：遮罩点击 / Esc 关闭。`hidden` 控制显隐（`drawer-visible` 供动画）。
 */
export function buildDrawerShell(options: {
  title: string
  bodyClassName: string
  footerText?: string
  onFooterClick?: () => void
  onClose: () => void
}): { overlay: HTMLElement; body: HTMLElement; panel: HTMLElement } {
  const overlay = document.createElement('div')
  overlay.className = 'drawer-overlay'
  overlay.hidden = true

  const panel = document.createElement('div')
  panel.className = 'drawer-panel'
  panel.style.maxHeight = '90%'
  panel.setAttribute('role', 'dialog')
  panel.setAttribute('aria-modal', 'true')
  panel.setAttribute('aria-label', options.title)

  const header = document.createElement('div')
  header.className = 'drawer-header'
  const title = document.createElement('span')
  title.className = 'drawer-title'
  title.textContent = options.title
  const close = document.createElement('button')
  close.type = 'button'
  close.className = 'drawer-close'
  close.setAttribute('aria-label', t('ui_abffe29b'))
  // 原版 `drawer-close` 的 20×20 双线 X（`popup.js:83490-83520` 的 `<path d="M15 5L5 15"/>`）。
  close.innerHTML =
    '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">' +
    '<path d="M15 5L5 15" stroke="#999999" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M5 5L15 15" stroke="#999999" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</svg>'
  close.addEventListener('click', options.onClose)
  header.appendChild(title)
  header.appendChild(close)

  const body = document.createElement('div')
  body.className = `drawer-body ${options.bodyClassName}`

  panel.appendChild(header)
  panel.appendChild(body)

  if (options.footerText) {
    const footer = document.createElement('div')
    footer.className = 'drawer-footer'
    const text = document.createElement('span')
    text.className = 'drawer-footer-text'
    text.textContent = options.footerText
    text.addEventListener('click', () => options.onFooterClick?.())
    footer.appendChild(text)
    panel.appendChild(footer)
  }

  overlay.appendChild(panel)
  // 原版 `jr()` 的 `onClick: y` —— `event.target === event.currentTarget` 才关闭（`:83447`）。
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) options.onClose()
  })
  return { overlay, body, panel }
}

/** `popup-drawer-card-header`（原版 `:2643-2662`）。 */
function buildCardHeader(
  title: string,
  checked: boolean,
  onChange: (value: boolean) => void,
): HTMLElement {
  const header = document.createElement('div')
  header.className = 'popup-drawer-card-header'
  const label = document.createElement('span')
  label.className = 'popup-drawer-card-title'
  label.textContent = title
  const toggle = document.createElement('input')
  toggle.type = 'checkbox'
  toggle.setAttribute('role', 'switch')
  toggle.checked = checked
  toggle.addEventListener('change', () => onChange(toggle.checked))
  header.appendChild(label)
  header.appendChild(toggle)
  return header
}

function buildDivider(): HTMLElement {
  const divider = document.createElement('div')
  divider.className = 'popup-drawer-card-divider'
  return divider
}

/**
 * 悬停 demo 区（原版 `popup.js:98101-98128`）：
 * ```
 * div.popup-drawer-demo-region-min
 *   Auto  ⇒ e1({icon, text: mouseHoldKeyAuto})
 *   其他  ⇒ div.popup-drawer-demo
 *            > .popup-drawer-demo-icon + .popup-drawer-demo-plus("+")
 *            + keycap(键名) + .popup-drawer-demo-equal("=") + .popup-drawer-demo-result(效果)
 * ```
 */
function buildHoverDemo(state: HoverDrawerState, texts: DrawerTexts): HTMLElement {
  const region = document.createElement('div')
  region.className = 'popup-drawer-demo-region-min'

  if (state.trigger === 'Auto') {
    const row = document.createElement('div')
    row.className = 'popup-drawer-demo'
    const text = document.createElement('span')
    text.className = 'popup-drawer-demo-result'
    text.textContent = texts.triggerLabel('Auto', false)
    row.appendChild(text)
    region.appendChild(row)
    return region
  }

  const demo = document.createElement('div')
  demo.className = 'popup-drawer-demo'

  const icon = document.createElement('div')
  icon.className = 'popup-drawer-demo-icon'
  // 原版是 `el` 图标（鼠标指针）。用简化矢量占位避免搬运原插件图标资源。
  icon.innerHTML =
    '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
    '<path d="M6 3l12 8-5 1.5L15 19l-2 1-2.2-6.5L6 17z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>' +
    '</svg>'
  demo.appendChild(icon)

  const plus = document.createElement('span')
  plus.className = 'popup-drawer-demo-plus'
  plus.textContent = '+'
  demo.appendChild(plus)

  // 原版 `Ed`（keycap，`:97821-97827`）。
  const keycap = document.createElement('div')
  keycap.className = 'popup-drawer-demo-keycap'
  const keycapText = document.createElement('span')
  keycapText.className = 'popup-drawer-demo-keycap-text'
  keycapText.textContent = texts.triggerLabel(state.trigger, false)
  keycap.appendChild(keycapText)
  demo.appendChild(keycap)

  const equal = document.createElement('span')
  equal.className = 'popup-drawer-demo-equal'
  equal.textContent = '='
  demo.appendChild(equal)

  const result = document.createElement('span')
  result.className = 'popup-drawer-demo-result'
  result.textContent = texts.effectLabel?.(state.effect) ?? state.effect
  demo.appendChild(result)

  region.appendChild(demo)
  return region
}

/** 悬停翻译设置抽屉（原版 `QB()` @`popup.js:97935`）。 */
export function buildHoverDrawer(options: {
  texts: DrawerTexts
  state: HoverDrawerState
  callbacks: HoverDrawerCallbacks
}): HTMLElement {
  const { texts, state, callbacks } = options
  const { overlay, body } = buildDrawerShell({
    title: texts.title,
    bodyClassName: 'drawer-body-hover',
    footerText: texts.footerText,
    onFooterClick: callbacks.onFooterClick,
    onClose: callbacks.onClose,
  })

  const container = document.createElement('div')
  container.className = 'popup-drawer-container'

  const card = document.createElement('div')
  card.className = 'popup-drawer-card'
  card.appendChild(
    buildCardHeader(texts.enableLabel, state.enabled, (next) =>
      // 原版：勾上时把**偏好键**写进 `mouseHoverHoldKey`（`:97964-97975`）。
      callbacks.onToggleEnabled(next, state.trigger),
    ),
  )
  card.appendChild(buildDivider())
  card.appendChild(buildHoverDemo(state, texts))
  container.appendChild(card)

  // 触发方式（原版 `wa` #1，`:98130-98138`）。
  const isAuto = state.trigger === 'Auto'
  container.appendChild(
    buildDrawerTrigger({
      label: texts.triggerModeLabel,
      items: hoverTriggerChoices(state.trigger).map((name) => ({
        name,
        label: texts.triggerLabel(name),
      })),
      current: state.trigger,
      onSelect: (name) => callbacks.onSelectTrigger(name as HoverTrigger),
    }),
  )

  // 触发效果（原版 `wa` #2，`:98139-98146`）：`Auto` 时全部禁用。
  if (texts.effectLabel) {
    container.appendChild(
      buildDrawerTrigger({
        label: texts.triggerEffectLabel ?? '',
        items: HOVER_EFFECT_OPTIONS.map((name) => ({
          name,
          label: texts.effectLabel?.(name) ?? name,
        })),
        current: isAuto ? '' : state.effect,
        isOptionDisabled: () => isAuto,
        onSelect: (name) => callbacks.onSelectEffect(name as HoverEffect),
      }),
    )
  }

  body.appendChild(container)
  return overlay
}

/** 划词翻译设置抽屉（原版 `r1()` @`popup.js:98366`）。 */
export function buildSelectionDrawer(options: {
  texts: DrawerTexts
  state: SelectionDrawerState
  callbacks: SelectionDrawerCallbacks
}): HTMLElement {
  const { texts, state, callbacks } = options
  const { overlay, body } = buildDrawerShell({
    title: texts.title,
    bodyClassName: 'drawer-body-selection',
    onClose: callbacks.onClose,
  })

  const container = document.createElement('div')
  container.className = 'popup-drawer-container'

  const card = document.createElement('div')
  card.className = 'popup-drawer-card'
  card.appendChild(
    buildCardHeader(texts.enableLabel, state.enabled, (next) =>
      // 原版：勾上时把**当前触发方式**写进 `selectionTranslation.enable`（`:98424-98438`）。
      callbacks.onToggleEnabled(next, state.trigger),
    ),
  )
  card.appendChild(buildDivider())

  // demo 区（原版 `:98558-58592`）：`direct` ⇒ 单行结果；否则 icon + "+" + 键名 + "=" + 结果。
  const region = document.createElement('div')
  region.className = 'popup-drawer-demo-region-fixed'
  const demo = document.createElement('div')
  demo.className = 'popup-drawer-demo popup-drawer-demo-selection'
  if (state.trigger === 'direct') {
    // 原版 `e1({icon: Is, text: translateSelectedContent, ...})`（`:98558-98566`）。
    const result = document.createElement('span')
    result.className = 'popup-drawer-demo-result popup-drawer-demo-result-ellipsis'
    result.textContent = texts.selectedContentLabel ?? texts.triggerLabel('direct')
    demo.appendChild(result)
  } else {
    const icon = document.createElement('div')
    icon.className = 'popup-drawer-demo-icon'
    icon.innerHTML =
      '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
      '<rect x="4" y="4" width="16" height="16" rx="3" stroke="currentColor" stroke-width="1.4"/>' +
      '</svg>'
    demo.appendChild(icon)
    const plus = document.createElement('span')
    plus.className = 'popup-drawer-demo-plus'
    plus.textContent = '+'
    demo.appendChild(plus)
    const mode = document.createElement('span')
    mode.className = 'popup-drawer-demo-result'
    mode.textContent = texts.triggerLabel(state.trigger)
    demo.appendChild(mode)
    const equal = document.createElement('span')
    equal.className = 'popup-drawer-demo-equal'
    equal.textContent = '='
    demo.appendChild(equal)
    const result = document.createElement('span')
    result.className = 'popup-drawer-demo-result popup-drawer-demo-result-ellipsis'
    result.textContent = texts.selectedContentLabel ?? texts.triggerLabel('direct')
    demo.appendChild(result)
  }
  region.appendChild(demo)
  card.appendChild(region)

  // 触发方式（原版 `wa`，`:98593-98599`）。
  card.appendChild(
    buildDrawerTrigger({
      label: texts.triggerModeLabel,
      items: SELECTION_TRIGGER_OPTIONS.map((name) => ({
        name,
        label: texts.triggerLabel(name),
      })),
      current: state.trigger,
      onSelect: (name) => callbacks.onSelectTrigger(name as SelectionTrigger),
    }),
  )

  container.appendChild(card)
  body.appendChild(container)
  return overlay
}
