/**
 * 简洁模式确认弹窗 —— 复刻原版 `gP()`（`popup/wakaru-unpack/popup/popup.js:87710-87905`）。
 *
 * 原版行为（用户 2026-11-29 报告「原插件点击简洁模式，先弹出来窗口，选择启用的功能，
 * 然后进入简洁模式」）：
 * ```js
 * // pP() 的 onChange（:103106-103115）
 * onChange: () => { if (b) changeMode("full"); else { lockHeight(); openModeDialog() } }
 * // showModeDialog && f(gP, { saving, error, initialDisabledFeatures, initialConfig,
 * //                          onClose: closeModeDialog,
 * //                          onConfirm: (F, H) => void changeMode("simple", F, H) })
 * ```
 *
 * 弹窗结构（`:87784-87903`）：
 * ```
 * div.simple-mode-overlay
 *   └── div.simple-mode-dialog.mode-manager.simple-mode-enablement[role=dialog][aria-modal]
 *       ├── header.mode-manager-header  → h2#mt-simple-mode-title + button.simple-mode-close
 *       ├── div#mt-simple-mode-details.mode-manager-details
 *       │   ├── p.mode-manager-notice   → img + popup.simpleMode.webUnaffected
 *       │   ├── p.mode-manager-description → popup.simpleMode.enabledChoices
 *       │   └── div.simple-mode-feature-choices[role=group]
 *       │       └── label.simple-mode-feature-choice × N
 *       │           → span.mode-feature-icon + span(文案) + input[type=checkbox]
 *       └── footer.simple-mode-dialog-actions
 *           ├── p.simple-mode-error（可选）
 *           ├── button.simple-mode-confirm → popup.simpleMode.confirm
 *           └── p.simple-mode-reversible  → popup.simpleMode.turnOffAnytime
 * ```
 *
 * ⚠️ **可选功能清单必须按本项目实际实现裁剪**：原版 `As`（`:48314`）=
 * `["selection","writing","hover","input","subtitle"]`；其中 `writing`（AI Write）、
 * `input`（输入框翻译）、`subtitle`（视频字幕）都是 SPEC §3.2 排除项 ⇒ 本项目只有
 * `selection` / `hover` 两项可勾（与「功能按钮只有两个」一致）。
 * 出厂「默认禁用」集合 `L2 = As - ["subtitle"]` 相应改为本项目口径。
 */

/** 本项目**真实存在**的可选功能（原版 `As` 按 SPEC §3.2 裁剪）。 */
export const SIMPLE_MODE_FEATURES = ['selection', 'hover'] as const
export type SimpleModeFeature = (typeof SIMPLE_MODE_FEATURES)[number]

/** 出厂默认「简洁模式下禁用」的功能（原版 `L2 = As.filter(e => e !== "subtitle")`）。 */
export const DEFAULT_DISABLED_FEATURES: readonly SimpleModeFeature[] = ['selection', 'hover']

export interface SimpleModeDialogTexts {
  title: string
  webUnaffected: string
  enabledChoices: string
  confirm: string
  saving: string
  turnOffAnytime: string
  featureLabel: (feature: SimpleModeFeature) => string
  closeLabel: string
}

export interface SimpleModeDialogOptions {
  texts: SimpleModeDialogTexts
  /** 当前「简洁模式下禁用」的功能集合（原版 `Cs(config)`）。 */
  disabledFeatures: readonly string[]
  /** 点「开启简洁模式」。 */
  onConfirm: (disabledFeatures: SimpleModeFeature[]) => void
  onClose: () => void
}

/**
 * 构造简洁模式确认弹窗。
 *
 * @returns `{ overlay, setSaving, setError }` —— 保存态 / 错误由调用方驱动
 *   （原版 `saving` / `error` 是响应式 props）。
 */
export function buildSimpleModeDialog(options: SimpleModeDialogOptions): {
  overlay: HTMLElement
  setSaving: (saving: boolean) => void
  setError: (message: string) => void
} {
  const { texts } = options
  // 勾选态 = 该功能**不被禁用**（原版 `checked: !disabledFeatures.includes(b)`）。
  const checked = new Set<SimpleModeFeature>(
    SIMPLE_MODE_FEATURES.filter((feature) => !options.disabledFeatures.includes(feature)),
  )

  const overlay = document.createElement('div')
  overlay.className = 'simple-mode-overlay'

  const dialog = document.createElement('div')
  dialog.className = 'simple-mode-dialog mode-manager simple-mode-enablement'
  dialog.setAttribute('role', 'dialog')
  dialog.setAttribute('aria-modal', 'true')
  dialog.setAttribute('aria-labelledby', 'mt-simple-mode-title')
  dialog.setAttribute('aria-describedby', 'mt-simple-mode-details')
  dialog.tabIndex = -1

  // ── header ──
  const header = document.createElement('header')
  header.className = 'mode-manager-header'
  const title = document.createElement('h2')
  title.id = 'mt-simple-mode-title'
  title.textContent = texts.title
  const close = document.createElement('button')
  close.type = 'button'
  close.className = 'simple-mode-close'
  close.setAttribute('aria-label', texts.closeLabel)
  close.innerHTML =
    '<svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">' +
    '<path d="m4 4 12 12M16 4 4 16" fill="none" stroke="currentColor" ' +
    'stroke-width="1.6" stroke-linecap="round"/></svg>'
  close.addEventListener('click', options.onClose)
  header.appendChild(title)
  header.appendChild(close)

  // ── details ──
  const details = document.createElement('div')
  details.id = 'mt-simple-mode-details'
  details.className = 'mode-manager-details'

  const notice = document.createElement('p')
  notice.className = 'mode-manager-notice'
  notice.textContent = texts.webUnaffected
  details.appendChild(notice)

  const description = document.createElement('p')
  description.className = 'mode-manager-description'
  description.textContent = texts.enabledChoices
  details.appendChild(description)

  const choices = document.createElement('div')
  choices.className = 'simple-mode-feature-choices'
  choices.setAttribute('role', 'group')
  choices.setAttribute('aria-label', texts.enabledChoices)
  for (const feature of SIMPLE_MODE_FEATURES) {
    const label = document.createElement('label')
    label.className = 'simple-mode-feature-choice'
    const text = document.createElement('span')
    text.textContent = texts.featureLabel(feature)
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.value = feature
    input.checked = checked.has(feature)
    input.addEventListener('change', () => {
      if (input.checked) checked.add(feature)
      else checked.delete(feature)
    })
    label.appendChild(text)
    label.appendChild(input)
    choices.appendChild(label)
  }
  details.appendChild(choices)

  // ── footer ──
  const footer = document.createElement('footer')
  footer.className = 'simple-mode-dialog-actions'

  const error = document.createElement('p')
  error.className = 'simple-mode-error'
  error.setAttribute('role', 'alert')
  error.hidden = true
  footer.appendChild(error)

  const confirm = document.createElement('button')
  confirm.type = 'button'
  confirm.className = 'simple-mode-confirm'
  confirm.textContent = texts.confirm
  footer.appendChild(confirm)

  const reversible = document.createElement('p')
  reversible.className = 'simple-mode-reversible'
  reversible.textContent = texts.turnOffAnytime
  footer.appendChild(reversible)

  dialog.appendChild(header)
  dialog.appendChild(details)
  dialog.appendChild(footer)
  overlay.appendChild(dialog)

  // 遮罩点击关闭（原版弹窗没有 overlay 点击关闭，只有关闭按钮 / Esc）⇒ 不绑 overlay。

  let saving = false
  confirm.addEventListener('click', () => {
    if (saving) return
    // 原版 `onConfirm(As.filter(b => disabledFeatures.includes(b)), usageDefaults)`：
    // 只把**未勾选**的功能写进 `simpleModeDisabledFeatures`。
    const disabled = SIMPLE_MODE_FEATURES.filter((feature) => !checked.has(feature))
    options.onConfirm(disabled)
  })

  const setSaving = (next: boolean): void => {
    saving = next
    dialog.setAttribute('aria-busy', String(next))
    confirm.disabled = next
    close.disabled = next
    confirm.textContent = next ? texts.saving : texts.confirm
    for (const input of choices.querySelectorAll<HTMLInputElement>('input')) {
      input.disabled = next
    }
  }

  const setError = (message: string): void => {
    error.hidden = message.length === 0
    error.textContent = message
  }

  return { overlay, setSaving, setError }
}
