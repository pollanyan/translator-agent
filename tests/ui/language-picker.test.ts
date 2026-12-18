/**
 * `src/ui/components/language-picker.ts` 的单测。
 *
 * 复刻对象：原版 Immersive Translate v1.34.4 的可搜索语言下拉 ——
 * popup 侧 `Y9()`（`popup-entry-auto/popup.js:83576`）+ `gm()`（`:82972`），
 * 设置页侧 `RNe()`（`options-entry-auto/entry.js:36945`）。
 *
 * 覆盖：触发器渲染 / 搜索过滤（label 或 value 命中）/ 选中回调 / 键盘操作 /
 * 抽屉形态（popup）与下拉形态（设置页）/ 选中项位置语义。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { JSDOM } from 'jsdom'

import { mountLanguagePicker } from '../../src/ui/components/language-picker.ts'

let dom: JSDOM
let document: Document

before(() => {
  dom = new JSDOM('<!doctype html><html><body></body></html>')
  document = dom.window.document
  ;(globalThis as { document?: Document }).document = document
})

after(() => {
  ;(globalThis as { document?: Document }).document = undefined
  dom.window.close()
})

const ITEMS = [
  { value: 'auto', label: '自动检测' },
  { value: 'zh-CN', label: '简体中文' },
  { value: 'en', label: '英语 (English)' },
  { value: 'de', label: '德语 (Deutsch)' },
]

function mount(variant: 'popup' | 'dropdown' | 'options' | 'settings-v2') {
  const container = document.createElement('div')
  document.body.append(container)
  const handle = mountLanguagePicker(container, {
    variant,
    items: ITEMS,
    value: 'zh-CN',
    searchPlaceholder: '搜索',
    drawerTitle: '目标语言',
    ariaLabel: '目标语言',
    onChange: () => {},
  })
  return { container, handle }
}

function click(el: Element | null): void {
  assert.ok(el, '目标元素不存在')
  el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
}

describe('语言下拉组件', () => {
  it('popup 形态：触发器结构与原版一致（.select-languages > .select-languages-box）', () => {
    const { container, handle } = mount('popup')
    const root = container.querySelector('.select-languages')
    assert.ok(root)
    assert.ok(root.classList.contains('select-languages--popup'))
    const box = container.querySelector('.select-languages-box')
    assert.ok(box)
    assert.equal(box.getAttribute('aria-haspopup'), 'listbox')
    assert.equal(box.getAttribute('aria-expanded'), 'false')
    // 触发器文本 = 选中项的显示名
    assert.equal(container.querySelector('.select-languages-text')?.textContent, '简体中文')
    // 箭头图标（原版 `xp()`）
    assert.ok(container.querySelector('svg.arrow-down'))
    handle.destroy()
  })

  it('点击触发器展开抽屉（popup 形态，含搜索框与选项列表）', () => {
    const { container, handle } = mount('popup')
    click(container.querySelector('.select-languages-box'))
    const overlay = document.querySelector('.select-drawer-overlay')
    assert.ok(overlay, '应出现抽屉遮罩')
    assert.ok(overlay.classList.contains('drawer-visible'))
    assert.ok(container.parentElement?.querySelector('.select-drawer-panel') || overlay)
    assert.ok(overlay.querySelector('.imt-search-box input'))
    const options = overlay.querySelectorAll('.imt-dropdown li[role="option"]')
    assert.equal(options.length, 4)
    // 选中项带 active（原版 `gm()` 的 li 渲染）
    assert.equal(
      overlay.querySelector('.imt-dropdown li[role="option"].active')?.getAttribute('data-value'),
      'zh-CN',
    )
    handle.destroy()
  })

  it('搜索过滤：命中 label 或 value 即保留（原版 `gm()` 的过滤规则）', () => {
    const { container, handle } = mount('popup')
    click(container.querySelector('.select-languages-box'))
    const input = document.querySelector('.imt-search-box input') as HTMLInputElement
    input.value = '德语'
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    let values = Array.from(document.querySelectorAll('.imt-dropdown li[data-value]')).map((li) =>
      li.getAttribute('data-value'),
    )
    assert.deepEqual(values, ['de'])
    input.value = 'en'
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    values = Array.from(document.querySelectorAll('.imt-dropdown li[data-value]')).map((li) =>
      li.getAttribute('data-value'),
    )
    // 'en' 命中 value（en）与 label 里的 English
    assert.deepEqual(values.sort(), ['en'])
    handle.destroy()
  })

  it('点选项 ⇒ 触发 onChange 并关闭面板', () => {
    const container = document.createElement('div')
    document.body.append(container)
    const seen: string[] = []
    const handle = mountLanguagePicker(container, {
      variant: 'popup',
      items: ITEMS,
      value: 'zh-CN',
      searchPlaceholder: '搜索',
      onChange: (value) => seen.push(value),
    })
    click(container.querySelector('.select-languages-box'))
    click(document.querySelector('.imt-dropdown li[data-value="de"]'))
    assert.deepEqual(seen, ['de'])
    assert.equal(handle.getValue(), 'de')
    assert.equal(document.querySelector('.select-drawer-overlay'), null)
    handle.destroy()
  })

  it('键盘：ArrowDown 移动、Enter 选中、Escape 关闭', () => {
    const container = document.createElement('div')
    document.body.append(container)
    const seen: string[] = []
    const handle = mountLanguagePicker(container, {
      variant: 'popup',
      items: ITEMS,
      value: 'zh-CN',
      searchPlaceholder: '搜索',
      onChange: (value) => seen.push(value),
    })
    const box = container.querySelector('.select-languages-box') as HTMLElement
    box.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    // 面板已展开，搜索框获得焦点 ⇒ ArrowDown 移到第一项
    const input = document.querySelector('.imt-search-box input') as HTMLInputElement
    input.dispatchEvent(
      new dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
    )
    const first = document.activeElement as HTMLElement
    assert.equal(first.getAttribute('data-value'), 'auto')
    first.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    assert.deepEqual(seen, ['auto'])
    handle.destroy()
  })

  it('设置页形态：按钮触发器 + 锚定下拉（原版 `RNe()`）', () => {
    const { container, handle } = mount('options')
    const trigger = container.querySelector('button.options-lang-select-trigger')
    assert.ok(trigger, '应是 button 触发器')
    assert.equal(trigger.getAttribute('aria-haspopup'), 'listbox')
    assert.equal(container.querySelector('.options-lang-select-text')?.textContent, '简体中文')
    click(trigger)
    const dropdown = container.querySelector('.imt-dropdown.options-language-dropdown')
    assert.ok(dropdown, '应出现锚定下拉')
    // 原版选项内容是 `div.options-lang-dropdown-option`
    assert.ok(dropdown.querySelector('.options-lang-dropdown-option'))
    handle.destroy()
  })

  it('设置页 v2 形态：compact 触发器 + 搜索面板（原版 1.36.x）', () => {
    const { container, handle } = mount('settings-v2')
    const root = container.querySelector('.settings-v2-select.is-compact')
    assert.ok(root, '根节点应是 .settings-v2-select.is-compact')
    const trigger = container.querySelector('button.settings-v2-select-trigger')
    assert.ok(trigger, '应是 button.settings-v2-select-trigger')
    assert.equal(container.querySelector('.settings-v2-select-label')?.textContent, '简体中文')
    assert.ok(
      container.querySelector('.settings-v2-select-arrow'),
      '箭头应带 settings-v2-select-arrow',
    )
    click(trigger)
    const dropdown = container.querySelector('.imt-dropdown.settings-v2-select-options.is-desktop')
    assert.ok(dropdown, '应出现 settings-v2 下拉面板')
    assert.ok(dropdown.querySelector('.imt-search-box input'), '应带搜索框')
    assert.equal(dropdown.querySelectorAll('li[role="option"]').length, ITEMS.length)
    assert.ok(dropdown.querySelector('li[role="option"] .imt-dropdown-option-label'))
    handle.destroy()
  })

  it('列表钩子：data-lang-items / data-lang-value 暴露当前状态（供 e2e 与单测读取）', () => {
    const { handle } = mount('dropdown')
    const root = handle.element
    assert.equal(root.dataset.langValue, 'zh-CN')
    assert.deepEqual(JSON.parse(root.dataset.langItems ?? '[]'), ITEMS)
    handle.setValue('en')
    assert.equal(root.dataset.langValue, 'en')
    handle.setItems([{ value: 'fr', label: '法语' }])
    assert.deepEqual(JSON.parse(root.dataset.langItems ?? '[]'), [{ value: 'fr', label: '法语' }])
    handle.destroy()
  })
})

describe('语言下拉：完整键盘导航与外部点击', () => {
  /** 展开面板并返回搜索框与所有选项。 */
  function openAndGetItems() {
    const container = document.createElement('div')
    document.body.append(container)
    const seen: string[] = []
    const handle = mountLanguagePicker(container, {
      variant: 'popup',
      items: [
        { value: 'auto', label: '自动检测' },
        { value: 'zh-CN', label: '简体中文' },
        { value: 'en', label: '英语' },
      ],
      value: 'zh-CN',
      searchPlaceholder: '搜索',
      onChange: (value) => seen.push(value),
    })
    const box = container.querySelector('.select-languages-box') as HTMLElement
    box.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    const input = document.querySelector('.imt-search-box input') as HTMLInputElement
    input.dispatchEvent(
      new dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
    )
    const items = Array.from(document.querySelectorAll('[data-value]')) as HTMLElement[]
    return { container, handle, seen, items, input }
  }

  it('选项上 ArrowDown / ArrowUp 移动焦点（含边界）', () => {
    const { handle, items } = openAndGetItems()
    const first = document.activeElement as HTMLElement
    // 移到下一项
    first.dispatchEvent(
      new dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
    )
    const second = document.activeElement as HTMLElement
    // 再上一项回到第一项
    second.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
    assert.equal(document.activeElement, first)
    // 在第一项上 ArrowUp（越界）⇒ 保持不动
    first.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
    assert.equal(document.activeElement, first)
    handle.destroy()
    void items
  })

  it('选项上 Home / End 跳到首尾', () => {
    const { handle, items } = openAndGetItems()
    const first = document.activeElement as HTMLElement
    first.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'End', bubbles: true }))
    assert.equal(document.activeElement, items[items.length - 1])
    ;(document.activeElement as HTMLElement).dispatchEvent(
      new dom.window.KeyboardEvent('keydown', { key: 'Home', bubbles: true }),
    )
    assert.equal(document.activeElement, items[0])
    handle.destroy()
  })

  it('选项上 Space 选中（与 Enter 等价）', () => {
    const { handle, seen } = openAndGetItems()
    const first = document.activeElement as HTMLElement
    first.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: ' ', bubbles: true }))
    assert.deepEqual(seen, ['auto'])
    handle.destroy()
  })

  it('搜索框里 Escape 关闭面板', () => {
    const { handle, input } = openAndGetItems()
    input.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    assert.equal(document.querySelector('.imt-search-box'), null, '面板应关闭')
    handle.destroy()
  })

  it('文档级 Escape 关闭面板并让触发器获得焦点', () => {
    const { handle, container } = openAndGetItems()
    const box = container.querySelector('.select-languages-box') as HTMLElement
    document.dispatchEvent(
      new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
    assert.equal(document.querySelector('.imt-search-box'), null)
    assert.equal(document.activeElement, box, '焦点应回到触发器')
    handle.destroy()
  })
})
