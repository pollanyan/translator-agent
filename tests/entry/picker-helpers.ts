/**
 * 语言下拉测试助手（2026-11-25，D-028 收尾）。
 *
 * popup / 设置页的源/目标语言从原生 `<select>` 换成**可搜索自定义下拉**
 * （`src/ui/components/language-picker.ts`，复刻原版 `Y9()` / `gm()` / `RNe()`），
 * ⇒ 测试改用组件暴露的 `data-lang-value` / `data-lang-items` 钩子，
 * 并用**真实点击流程**（点开面板 → 点选项）驱动交互。
 */

import assert from 'node:assert/strict'

export interface PickerItem {
  value: string
  label: string
}

/**
 * 取组件根节点（popup 形态 `div.select-languages`，设置页 `div.options-lang-select-container`）。
 *
 * popup 里组件根节点**自己**就是 `#source-lang-cell` / `#target-lang-cell`
 * （原版 popup 的语言选择器直接是语言行的子节点）；
 * 设置页里根节点在 `#s-target` 容器内 ⇒ 两种写法都支持。
 */
export function pickerRoot(cellId: string): HTMLElement {
  const root =
    document.querySelector(`#${cellId}[data-lang-items]`) ??
    document.querySelector(`#${cellId} [data-lang-items]`)
  assert.ok(root instanceof HTMLElement, `找不到语言下拉：#${cellId}`)
  return root
}

/** 当前选中值。 */
export function pickerValue(cellId: string): string {
  return pickerRoot(cellId).dataset.langValue ?? ''
}

/** 当前列表项（按显示顺序）。 */
export function pickerItems(cellId: string): PickerItem[] {
  const raw = pickerRoot(cellId).dataset.langItems ?? '[]'
  return JSON.parse(raw) as PickerItem[]
}

/** 触发器显示文本（`.select-languages-text` / `.options-lang-select-text` / `.settings-v2-select-label`）。 */
export function pickerText(cellId: string): string {
  const root = pickerRoot(cellId)
  return (
    root.querySelector(
      '.select-languages-text, .options-lang-select-text, .settings-v2-select-label',
    )?.textContent ?? ''
  )
}

function click(el: Element): void {
  const win = document.defaultView
  assert.ok(win, '缺少 document.defaultView')
  el.dispatchEvent(new win.MouseEvent('click', { bubbles: true }))
}

/** 点开面板（点触发器）。 */
export function openPicker(cellId: string): void {
  const box = pickerRoot(cellId).querySelector(
    '.select-languages-box, .options-lang-select-trigger, .settings-v2-select-trigger',
  )
  assert.ok(box, `找不到语言下拉触发器：#${cellId}`)
  click(box)
}

/** 点开面板并选中某个语言（等价用户点选）。 */
export function pickLanguage(cellId: string, value: string): void {
  openPicker(cellId)
  const option = document.querySelector(`.imt-dropdown li[data-value="${value}"]`)
  assert.ok(option, `找不到语言选项：${value}`)
  click(option)
}
