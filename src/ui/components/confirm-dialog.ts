/**
 * 原版两键确认对话框（`Ip` 组件 / `zo()` 工厂）。
 *
 * 证据：原版 `options_v2.js` 的 `zo(cancelLabel, confirmLabel)` 返回
 * `{ confirm(title), dialog }`，内部渲染 `<dialog class="settings-v2-confirm-dialog">`
 * 并用 `showModal()` 打开。
 *
 * 真机取证（Edge v1.35.4，`options-modern.html#general`，点「清除缓存」）：
 * ```html
 * <dialog class="settings-v2-confirm-dialog" role="alertdialog" aria-modal="true"
 *         aria-labelledby="mt-settings-v2-confirm-dialog-title" open>
 *   <button class="settings-v2-confirm-dialog-backdrop" type="button"
 *           aria-label="取消" tabindex="-1"></button>
 *   <div class="settings-v2-confirm-dialog-panel">
 *     <div class="settings-v2-confirm-dialog-copy">
 *       <h2 id="mt-settings-v2-confirm-dialog-title">清除本地翻译缓存？之后遇到相同内容时可能需要重新请求翻译。</h2>
 *     </div>
 *     <div class="settings-v2-confirm-dialog-actions">
 *       <button class="settings-v2-action settings-v2-action--neutral settings-v2-action--regular">取消</button>
 *       <button class="settings-v2-action settings-v2-action--primary settings-v2-action--regular is-primary">确定</button>
 *     </div>
 *   </div>
 * </dialog>
 * ```
 * 面板实测：宽 273 · gap 24 · 圆角 16。CSS 见 `src/styles/options-modern.css`
 * （逐行照抄原版 `options-v2.css:243-257`）。
 *
 * ⚠️ 为什么单独成模块：`src/ui/options/index.ts` 与
 *   `src/ui/options-modern/general-layout.ts` 会**分别**打成两个独立 bundle
 *   （`options.js` / `options-modern-shell.js`），两边都要用这个对话框，
 *   而它们**不能互相 import**（会形成跨 bundle 依赖）。放在 `components/` 下
 *   由各自 bundle 内联即可。
 */

/** 建元素（本模块自带，避免依赖任一 bundle 的私有工具函数）。 */
function createEl<T extends HTMLElement = HTMLElement>(tag: string, className = ''): T {
  const node = document.createElement(tag) as T
  if (className) node.className = className
  return node
}

/**
 * 弹出确认框。
 *
 * @param title        标题（原版把整句文案放在 `<h2>` 里，没有 description）。
 * @param confirmLabel 「确定」按钮文案（原版 `settingsV2.services.consent.confirmButtonText`）。
 * @param cancelLabel  「取消」按钮文案（原版 `settingsV2.common.cancel`）。
 * @returns `true` = 用户点了「确定」；`false` = 取消 / 点遮罩 / Esc。
 */
export function confirmDialog(
  title: string,
  confirmLabel: string,
  cancelLabel: string,
): Promise<boolean> {
  return new Promise((resolve) => {
    const dialog = createEl<HTMLDialogElement>('dialog', 'settings-v2-confirm-dialog')
    dialog.setAttribute('role', 'alertdialog')
    dialog.setAttribute('aria-modal', 'true')
    dialog.setAttribute('aria-labelledby', 'mt-settings-v2-confirm-dialog-title')

    let settled = false
    const settle = (value: boolean): void => {
      if (settled) return
      settled = true
      if (dialog.open) dialog.close()
      dialog.remove()
      resolve(value)
    }

    const backdrop = createEl<HTMLButtonElement>('button', 'settings-v2-confirm-dialog-backdrop')
    backdrop.type = 'button'
    backdrop.tabIndex = -1
    backdrop.setAttribute('aria-label', cancelLabel)
    backdrop.addEventListener('click', () => settle(false))

    const panel = createEl('div', 'settings-v2-confirm-dialog-panel')
    const copy = createEl('div', 'settings-v2-confirm-dialog-copy')
    const heading = createEl('h2')
    heading.id = 'mt-settings-v2-confirm-dialog-title'
    heading.textContent = title
    copy.appendChild(heading)
    panel.appendChild(copy)

    const actions = createEl('div', 'settings-v2-confirm-dialog-actions')
    const cancel = createEl<HTMLButtonElement>(
      'button',
      'settings-v2-action settings-v2-action--neutral settings-v2-action--regular',
    )
    cancel.type = 'button'
    cancel.textContent = cancelLabel
    cancel.addEventListener('click', () => settle(false))

    const confirm = createEl<HTMLButtonElement>(
      'button',
      'settings-v2-action settings-v2-action--primary settings-v2-action--regular is-primary',
    )
    confirm.type = 'button'
    confirm.textContent = confirmLabel
    confirm.addEventListener('click', () => settle(true))

    actions.append(cancel, confirm)
    panel.appendChild(actions)
    dialog.append(backdrop, panel)

    // 原版：Esc（原生 `cancel` 事件）与点遮罩都关；默认聚焦**第一个**按钮（取消）。
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault()
      settle(false)
    })

    document.body.appendChild(dialog)
    // ⚠️ jsdom / 老浏览器没有 `HTMLDialogElement.showModal`（单测环境即是）。
    //   有原生 `<dialog>` 就用它（样式、焦点陷阱、Esc 都由浏览器给）；
    //   没有则退回 `window.confirm` —— 保证「确认」语义在任何环境都成立，
    //   而不是抛错把整个 `init()` 打断。
    if (typeof dialog.showModal === 'function') {
      dialog.showModal()
      cancel.focus()
      return
    }
    dialog.remove()
    if (window.confirm(title)) {
      settled = true
      resolve(true)
      return
    }
    settled = true
    resolve(false)
  })
}
