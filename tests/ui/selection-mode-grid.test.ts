/**
 * 划词翻译「触发方式」三卡片单选（`buildSelectionModeGrid`）。
 *
 * 原版 `gDe()` / `$g()`（`options_v2/entry.js:120699-120738`）：3 个大卡片单选，
 * 选中后把**键名**写进隐藏 `<select id="sel-trigger">`。
 *
 * 关键语义（此前零覆盖）：
 * - `shortcut` ⇒ `select.value` 取 `#sel-shortcut` 的值（键名，如 `Ctrl`），
 *   并显示「触发快捷键」行；
 * - `icon` ⇒ **保留当前存储值**（`icon` / `mini` 原样留下），
 *   只在不是这两者时才改成 `mini`（两者只差浮标偏移 20px / 10px）；
 * - `direct` ⇒ `select.value = 'direct'`，且把 `#sel-shortcut` 重置为 `Ctrl`；
 * - 非「快捷键」模式时，「触发快捷键」行隐藏。
 */

import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import { JSDOM } from 'jsdom'

let dom: JSDOM
type Layout = typeof import('../../src/ui/options-modern/general-layout.ts')
let layout: Layout

function makeDom(): void {
  dom = new JSDOM('<!doctype html><body></body>', { url: 'https://example.com/page' })
  const g = globalThis as Record<string, unknown>
  g.window = dom.window
  g.document = dom.window.document
  g.Node = dom.window.Node
  g.Element = dom.window.Element
  g.HTMLElement = dom.window.HTMLElement
  g.HTMLSelectElement = dom.window.HTMLSelectElement
  g.Event = dom.window.Event
  g.getComputedStyle = dom.window.getComputedStyle.bind(dom.window)
}

/** 造一套 UI：grid + 隐藏 select + 快捷键 select + 快捷键行。 */
function build(opts: { withShortcut?: boolean } = {}) {
  const grid = document.createElement('div')
  grid.id = 'sel-mode-grid'
  document.body.appendChild(grid)

  const select = document.createElement('select')
  select.id = 'sel-trigger'
  for (const v of ['direct', 'icon', 'mini', 'shortcut', 'Ctrl', 'Alt']) {
    const o = document.createElement('option')
    o.value = v
    select.appendChild(o)
  }
  select.value = 'mini'
  document.body.appendChild(select)

  let shortcutSelect: HTMLSelectElement | null = null
  let shortcutRow: HTMLElement | null = null
  if (opts.withShortcut !== false) {
    shortcutRow = document.createElement('div')
    shortcutRow.id = 'sel-shortcut-row'
    shortcutRow.hidden = true
    document.body.appendChild(shortcutRow)
    shortcutSelect = document.createElement('select')
    shortcutSelect.id = 'sel-shortcut'
    for (const v of ['Ctrl', 'Alt']) {
      const o = document.createElement('option')
      o.value = v
      shortcutSelect.appendChild(o)
    }
    shortcutSelect.value = 'Ctrl'
    document.body.appendChild(shortcutSelect)
  }

  layout.buildSelectionModeGrid(grid, select, shortcutSelect, shortcutRow)
  return { grid, select, shortcutSelect, shortcutRow }
}

/** 取某个模式卡片对应的 radio。 */
function radioOf(mode: string): HTMLInputElement {
  const input = document.querySelector<HTMLInputElement>(
    `input[type="radio"][name="selectionTranslationUsageMode"][value="${mode}"]`,
  )
  assert.ok(input, `应存在 value=${mode} 的 radio`)
  return input
}

/** 选中某个卡片（模拟用户点击：checked=true 再派发 change）。 */
function pick(mode: string): void {
  const input = radioOf(mode)
  input.checked = true
  input.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
}

beforeEach(async () => {
  makeDom()
  layout = await import('../../src/ui/options-modern/general-layout.ts')
})

describe('buildSelectionModeGrid（原版 gDe / $g）', () => {
  it('渲染出 3 个大卡片，每个含 strong + small', () => {
    const { grid } = build()
    const tiles = grid.querySelectorAll('.settings-v2-selection-mode-tile')
    assert.equal(tiles.length, 3, '应有 3 个卡片（图标 / 快捷键 / 直接显示结果）')
    for (const tile of tiles) {
      assert.ok(tile.querySelector('strong'), '卡片应有标题 strong')
      assert.ok(tile.querySelector('small'), '卡片应有说明 small')
      assert.ok(tile.querySelector('input[type="radio"]'), '卡片内应有 radio')
    }
  })

  it('三个卡片的 value 是 shortcut / icon / direct', () => {
    build()
    const values = [
      ...document.querySelectorAll<HTMLInputElement>('input[name="selectionTranslationUsageMode"]'),
    ].map((i) => i.value)
    assert.deepEqual(values, ['icon', 'shortcut', 'direct'], '原版顺序：图标 / 快捷键 / 直接显示')
  })

  it('初始选中态由 select.value 决定，并打 is-selected 类', () => {
    build()
    const icon = radioOf('icon')
    // select 初值是 mini ⇒ icon 卡片应被选中
    assert.equal(icon.checked, true, 'mini 应高亮「图标」卡片')
    assert.ok(icon.closest('label')?.classList.contains('is-selected'))
  })

  it('选中 shortcut ⇒ select 取快捷键下拉的值，并显示快捷键行', () => {
    const { select, shortcutRow } = build()
    pick('shortcut')
    assert.equal(select.value, 'Ctrl', '快捷键模式应写键名')
    assert.equal(shortcutRow?.hidden, false, '应显示「触发快捷键」行')
  })

  it('选中 shortcut 且下拉是 Alt ⇒ select 写 Alt', () => {
    const { select, shortcutSelect, shortcutRow } = build()
    shortcutSelect!.value = 'Alt'
    pick('shortcut')
    assert.equal(select.value, 'Alt')
    assert.equal(shortcutRow?.hidden, false)
  })

  it('选中 icon 且当前是 mini ⇒ **保留 mini**（不改成 icon）', () => {
    const { select } = build()
    select.value = 'mini'
    pick('icon')
    assert.equal(select.value, 'mini', '原版：图标模式保留当前存储值')
  })

  it('选中 icon 且当前是 icon ⇒ 保留 icon', () => {
    const { select } = build()
    select.value = 'icon'
    pick('icon')
    assert.equal(select.value, 'icon')
  })

  it('选中 icon 但当前既不是 icon 也不是 mini ⇒ 回落 mini', () => {
    const { select } = build()
    select.value = 'Ctrl' // 非 icon/mini
    pick('icon')
    assert.equal(select.value, 'mini', '非 icon/mini 时回落到 mini')
  })

  it('选中 direct ⇒ select 写 direct，并把快捷键下拉重置为 Ctrl', () => {
    const { select, shortcutSelect, shortcutRow } = build()
    shortcutSelect!.value = 'Alt'
    pick('direct')
    assert.equal(select.value, 'direct')
    assert.equal(shortcutSelect?.value, 'Ctrl', 'direct 应重置快捷键为 Ctrl')
    assert.equal(shortcutRow?.hidden, true, '非快捷键模式应隐藏快捷键行')
  })

  it('没有快捷键下拉时，选中 direct 也不抛错', () => {
    const { select } = build({ withShortcut: false })
    assert.doesNotThrow(() => pick('direct'))
    assert.equal(select.value, 'direct')
  })

  it('没有快捷键下拉时，选中 shortcut 也不抛错', () => {
    const { select } = build({ withShortcut: false })
    assert.doesNotThrow(() => pick('shortcut'))
    assert.ok(select.value.length > 0)
  })

  it('未选中的 radio 触发 change ⇒ 什么都不改（`if (!radio.checked) return`）', () => {
    const { select } = build()
    select.value = 'mini'
    const direct = radioOf('direct')
    direct.checked = false
    direct.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    assert.equal(select.value, 'mini', '未选中时不应改写 select')
  })

  it('切换卡片时 is-selected 只留一个', () => {
    build()
    pick('direct')
    const selected = [...document.querySelectorAll('.settings-v2-selection-mode-tile.is-selected')]
    assert.equal(selected.length, 1, '同时只能有一个卡片高亮')
    assert.ok(selected[0].querySelector('input[value="direct"]'))
  })

  it('重复渲染会清空旧内容（grid.textContent = ""）', () => {
    const { grid, select } = build()
    layout.buildSelectionModeGrid(grid, select, null, null)
    assert.equal(
      grid.querySelectorAll('.settings-v2-selection-mode-tile').length,
      3,
      '重复渲染后仍只有 3 个卡片（不累加）',
    )
  })

  /**
   * 2026-12-16 用户截图：点「显示划词图标」后**没有任何卡片处于选中态**。
   *
   * 根因：icon 分支调用 `sync(select.value)` —— `select.value` 是**存储值**
   * （`mini`），而卡片值是 `icon`/`shortcut`/`direct` ⇒ 全不匹配。
   */
  it('从快捷键切到「显示划词图标」⇒ 图标卡片保持选中（回归）', () => {
    const { select } = build()
    pick('shortcut')
    assert.equal(radioOf('shortcut').checked, true, '先切到快捷键卡片')
    pick('icon')
    assert.equal(select.value, 'mini', '图标模式写回 mini')
    assert.equal(radioOf('icon').checked, true, '图标卡片必须选中（回归点）')
    assert.ok(
      radioOf('icon').closest('label')?.classList.contains('is-selected'),
      '图标卡片必须有 is-selected',
    )
    assert.equal(radioOf('shortcut').checked, false, '快捷键卡片应取消选中')
    assert.equal(
      document.querySelectorAll('.settings-v2-selection-mode-tile.is-selected').length,
      1,
      '同时只能有一个卡片高亮',
    )
  })

  it('改快捷键下拉 ⇒ 「快捷键」卡片仍保持选中（回归）', () => {
    const { shortcutSelect } = build()
    pick('shortcut')
    shortcutSelect!.value = 'Alt'
    shortcutSelect!.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    assert.equal(radioOf('shortcut').checked, true, '选键名不应让卡片失去选中态')
  })

  it('syncSelectionModeTiles：按存储值点亮卡片（异步回填后调用）', () => {
    const { select } = build()
    select.value = 'direct'
    layout.syncSelectionModeTiles(select)
    assert.equal(radioOf('direct').checked, true)
    select.value = 'Alt'
    layout.syncSelectionModeTiles(select)
    assert.equal(radioOf('shortcut').checked, true, '键名 ⇒ 快捷键卡片')
    select.value = 'mini'
    layout.syncSelectionModeTiles(select)
    assert.equal(radioOf('icon').checked, true, 'mini ⇒ 图标卡片')
  })
})
