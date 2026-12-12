/**
 * `src/ui/options/ai-assistant-rules.ts` 的单测。
 *
 * 复刻对象：原版 `options_v2.js` 的 `yu()` @4165341（通用可编辑规则表）
 * + `O0()` @4319362（「站点规则」节：标题 + 描述 + 内联动作 + 表格）。
 *
 * 覆盖：表格渲染（role / class / 表头半选）/ 行内编辑（Esc / Enter / 失焦 /
 * IME）/ 新增与提交语义 / 提交失败回滚 / 删除（确认框 + 批量 + 未落库不确认）/
 * 站点规则节（值去重 / 行 id 复用 / 编辑只取整串 / 新增按逗号拆多值）。
 *
 * ⚠️ **本文件发现并修掉一个真 bug**：行上的失焦提交监听用的是原生 `blur`，
 * 而原生 `blur` **不冒泡** ⇒ 挂在行上永远不触发 ⇒ 失焦提交是死代码。
 * 原版 `yu()` 用的是 **React 的 `onBlur`**（React 映射到原生 `focusout`，
 * 会冒泡）⇒ 已改成 `focusout`。见 `ai-assistant-rules.ts` 里的注释。
 */

import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it } from 'node:test'
import { JSDOM } from 'jsdom'

import { installFakeTimers, flushMicrotasks, type TimerQueue } from './async-helpers.ts'
import {
  createRulesTable,
  createWebsiteRulesSection,
  parseWebsiteValues,
  type RulesTableHandle,
  type RulesTableLabels,
  type RulesTableOptions,
  type WebsiteRulesRow,
} from '../../src/ui/options/ai-assistant-rules.ts'

let dom: JSDOM
let timers: TimerQueue

beforeEach(() => {
  dom = new JSDOM('<!doctype html><html><body></body></html>')
  const g = globalThis as unknown as Record<string, unknown>
  g.document = dom.window.document
  g.window = dom.window
  g.Element = dom.window.Element
  g.HTMLElement = dom.window.HTMLElement
  g.HTMLInputElement = dom.window.HTMLInputElement
  g.HTMLButtonElement = dom.window.HTMLButtonElement
  g.Node = dom.window.Node
  g.Event = dom.window.Event
  g.KeyboardEvent = dom.window.KeyboardEvent
  g.MouseEvent = dom.window.MouseEvent
  timers = installFakeTimers()
})

afterEach(() => {
  timers.restore()
  dom.window.close()
})

/** 跑完所有待触发的定时器 + 微任务（零真实延时）。 */
async function settle(): Promise<void> {
  await timers.flush()
  await flushMicrotasks()
  await timers.flush()
}

const LABELS: RulesTableLabels = {
  save: '保存',
  cancel: '取消',
  edit: '编辑',
  delete: '删除',
  actions: '操作',
  batchDelete: '批量删除',
}

/** 造一个最小表格：单列「值」+ 可选删除。 */
function makeTable(
  overrides: Partial<RulesTableOptions> = {},
  rows: WebsiteRulesRow[] = [],
): { element: HTMLElement; handle: RulesTableHandle } {
  const table = createRulesTable({
    label: '站点规则',
    rows,
    columns: [
      {
        key: 'website',
        label: '网站',
        render(value, editor) {
          if (!editor) {
            const span = document.createElement('span')
            span.textContent = value
            return span
          }
          const input = document.createElement('input')
          input.value = value
          input.addEventListener('input', () => editor.update(input.value))
          return input
        },
      },
    ],
    errorLabel: '保存失败',
    labels: LABELS,
    confirmDelete: async () => true,
    ...overrides,
  })
  document.body.append(table.element)
  return { element: table.element, handle: table.handle }
}

const rowEls = (root: HTMLElement): HTMLElement[] =>
  Array.from(root.querySelectorAll<HTMLElement>('.settings-v2-table-row'))

/** **编辑态的文本输入框**（排除勾选框 —— 勾选框也是 `input`）。 */
const editingInput = (root: HTMLElement): HTMLInputElement => {
  const found = root.querySelector<HTMLInputElement>(
    '.settings-v2-table-cell input:not([type="checkbox"])',
  )
  assert.ok(found, '找不到编辑态输入框')
  return found
}

/**
 * 「操作区」里的所有按钮。
 *
 * ⚠️ 三处位置都算：表头操作列（`.settings-v2-table-operation`）、
 * 行内操作列（`.settings-v2-table-actions`）、节级内联动作
 * （`.settings-v2-catalog-inline-actions`）。`renderActions` 注入的按钮
 * **未必**带 `.settings-v2-action`（原版允许调用方塞任意节点）。
 */
const actionButtons = (root: HTMLElement): HTMLButtonElement[] =>
  Array.from(
    root.querySelectorAll<HTMLButtonElement>(
      '.settings-v2-table-operation button, .settings-v2-table-actions button, .settings-v2-catalog-inline-actions button',
    ),
  )

const buttonByLabel = (root: HTMLElement, label: string): HTMLButtonElement => {
  const found = actionButtons(root).find((b) => b.textContent === label)
  assert.ok(found, `找不到按钮「${label}」`)
  return found
}

/** 勾选框（表头 + 行内）。 */
const checkboxes = (root: HTMLElement): HTMLInputElement[] =>
  Array.from(root.querySelectorAll<HTMLInputElement>('.settings-v2-website-rules-checkbox'))

describe('createRulesTable · 渲染', () => {
  it('表格带 role=table / aria-label / 列宽变量，行为 row', () => {
    const { element } = makeTable({}, [{ id: 'r1', value: 'a.com', persisted: true }])
    const table = element.querySelector<HTMLElement>('.settings-v2-table')
    assert.ok(table)
    assert.equal(table.getAttribute('role'), 'table')
    assert.equal(table.getAttribute('aria-label'), '站点规则')
    assert.equal(table.getAttribute('aria-busy'), 'false')
    assert.equal(
      table.style.getPropertyValue('--settings-table-columns'),
      'repeat(1, minmax(0, 1fr))',
    )
    assert.equal(rowEls(element).length, 1)
  })

  it('只读行渲染文本，不渲染输入框', () => {
    const { element } = makeTable({}, [{ id: 'r1', value: 'a.com', persisted: true }])
    assert.equal(element.querySelector('input'), null)
    assert.equal(element.querySelector('.settings-v2-table-value')?.textContent, 'a.com')
  })

  it('有删除能力时才渲染行内勾选框', () => {
    const { element } = makeTable({ onDelete: async () => true }, [
      { id: 'r1', value: 'a.com', persisted: true },
    ])
    // 表头 1 个 + 行内 1 个
    assert.equal(checkboxes(element).length, 2)
    assert.equal(checkboxes(element)[1].checked, false)
  })

  it('无 onDelete ⇒ 没有勾选框，也没有 has-actions 类', () => {
    const { element } = makeTable({}, [{ id: 'r1', value: 'a.com', persisted: true }])
    assert.equal(element.querySelector('.settings-v2-website-rules-checkbox'), null)
    assert.ok(!element.querySelector('.settings-v2-table')?.className.includes('has-actions'))
  })

  it('多列时加 has-multiple-values；空表显示空态文案', () => {
    const { element } = makeTable({
      columns: [
        { key: 'a', label: 'A', render: () => document.createElement('span') },
        { key: 'b', label: 'B', render: () => document.createElement('span') },
      ],
      empty: '还没有规则',
    })
    assert.ok(
      element.querySelector('.settings-v2-table')?.className.includes('has-multiple-values'),
    )
    assert.equal(element.querySelector('.settings-v2-table-empty')?.textContent, '还没有规则')
  })

  it('提交失败时显示 errorLabel（role=alert）', async () => {
    const { element, handle } = makeTable({
      onSave: async () => false,
      createValue: () => '',
    })
    await handle.add()
    await handle.finish()
    await settle()
    const alert = element.querySelector('.settings-v2-status')
    assert.ok(alert)
    assert.equal(alert.getAttribute('role'), 'alert')
    assert.equal(alert.textContent, '保存失败')
  })
})

describe('createRulesTable · 表头全选 / 半选', () => {
  const twoRows: WebsiteRulesRow[] = [
    { id: 'r1', value: 'a.com', persisted: true },
    { id: 'r2', value: 'b.com', persisted: true },
  ]

  it('全选勾选框把全部行选中', () => {
    const { element } = makeTable({ onDelete: async () => true }, twoRows)
    const header = checkboxes(element)[0]
    header.checked = true
    header.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    assert.deepEqual(
      checkboxes(element)
        .slice(1)
        .map((b) => b.checked),
      [true, true],
    )
  })

  it('取消全选 ⇒ 清空所有行的选中态', () => {
    const { element } = makeTable({ onDelete: async () => true }, twoRows)
    const header = checkboxes(element)[0]
    header.checked = true
    header.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    const header2 = checkboxes(element)[0]
    header2.checked = false
    header2.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    assert.deepEqual(
      checkboxes(element)
        .slice(1)
        .map((b) => b.checked),
      [false, false],
    )
  })

  it('部分选中时表头为半选（indeterminate + aria-checked=mixed）', () => {
    const { element } = makeTable({ onDelete: async () => true }, twoRows)
    const rowBox = checkboxes(element)[1]
    rowBox.checked = true
    rowBox.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    const header = checkboxes(element)[0]
    assert.equal(header.indeterminate, true)
    assert.equal(header.getAttribute('aria-checked'), 'mixed')
  })

  it('有选中项时表头出现「批量删除」按钮，点击走 batch 删除', async () => {
    const deleted: Array<{ rows: WebsiteRulesRow[]; batch: boolean }> = []
    const { element } = makeTable(
      {
        onDelete: async (rows, batch) => {
          deleted.push({ rows, batch })
          return true
        },
      },
      twoRows,
    )
    const rowBox = checkboxes(element)[1]
    rowBox.checked = true
    rowBox.dispatchEvent(new dom.window.Event('change', { bubbles: true }))

    const batchButton = actionButtons(element).find((b) => b.textContent === LABELS.batchDelete)
    assert.ok(batchButton, '选中后表头应出现批量删除按钮')
    batchButton.click()
    await settle()
    assert.equal(deleted.length, 1)
    assert.equal(deleted[0].batch, true)
    assert.deepEqual(
      deleted[0].rows.map((r) => r.value),
      ['a.com'],
    )
  })

  it('无选中项时表头操作列显示「操作」文案', () => {
    const { element } = makeTable({ onDelete: async () => true }, [])
    const operation = element.querySelector('.settings-v2-table-operation')
    assert.equal(operation?.textContent, LABELS.actions)
  })
})

describe('createRulesTable · 行内编辑', () => {
  it('点「编辑」进入编辑态：行加 is-editing，出现输入框与保存/取消', async () => {
    const { element } = makeTable({ onSave: async () => true }, [
      { id: 'r1', value: 'a.com', persisted: true },
    ])
    buttonByLabel(element, LABELS.edit).click()
    await settle()
    const row = rowEls(element)[0]
    assert.ok(row.className.includes('is-editing'))
    assert.equal(editingInput(element).value, 'a.com')
    assert.deepEqual(
      actionButtons(element).map((b) => b.textContent),
      [LABELS.save, LABELS.cancel],
    )
  })

  it('Esc 取消编辑（不提交）', async () => {
    const saved: string[] = []
    const { element } = makeTable({ onSave: async (v) => (saved.push(v), true) }, [
      { id: 'r1', value: 'a.com', persisted: true },
    ])
    buttonByLabel(element, LABELS.edit).click()
    await settle()
    const input = editingInput(element)
    input.value = 'changed.com'
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    input.dispatchEvent(
      new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    )
    await settle()
    assert.deepEqual(saved, [])
    assert.equal(rowEls(element)[0].className.includes('is-editing'), false)
  })

  it('Enter（INPUT 上）提交', async () => {
    const saved: string[] = []
    const { element } = makeTable({ onSave: async (v) => (saved.push(v), true) }, [
      { id: 'r1', value: 'a.com', persisted: true },
    ])
    buttonByLabel(element, LABELS.edit).click()
    await settle()
    const input = editingInput(element)
    input.value = 'changed.com'
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    input.dispatchEvent(
      new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
    )
    await settle()
    assert.deepEqual(saved, ['changed.com'])
  })

  it('IME 组合中（keyCode 229）不响应 Enter', async () => {
    const saved: string[] = []
    const { element } = makeTable({ onSave: async (v) => (saved.push(v), true) }, [
      { id: 'r1', value: 'a.com', persisted: true },
    ])
    buttonByLabel(element, LABELS.edit).click()
    await settle()
    const input = editingInput(element)
    const ev = new dom.window.KeyboardEvent('keydown', {
      key: 'Enter',
      bubbles: true,
      cancelable: true,
    })
    Object.defineProperty(ev, 'keyCode', { value: 229 })
    input.dispatchEvent(ev)
    await settle()
    assert.deepEqual(saved, [])
    assert.ok(rowEls(element)[0].className.includes('is-editing'))
  })

  it('compositionstart / compositionend 期间的按键不提交', async () => {
    const saved: string[] = []
    const { element } = makeTable({ onSave: async (v) => (saved.push(v), true) }, [
      { id: 'r1', value: 'a.com', persisted: true },
    ])
    buttonByLabel(element, LABELS.edit).click()
    await settle()
    const input = editingInput(element)
    input.value = 'composed.com'
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    const row = rowEls(element)[0]
    row.dispatchEvent(new dom.window.Event('compositionstart', { bubbles: true }))
    input.dispatchEvent(
      new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
    )
    await settle()
    assert.deepEqual(saved, [])
    row.dispatchEvent(new dom.window.Event('compositionend', { bubbles: true }))
    input.dispatchEvent(
      new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
    )
    await settle()
    assert.deepEqual(saved, ['composed.com'])
  })

  it('失焦提交（focusout 冒泡到行）', async () => {
    const saved: string[] = []
    const { element } = makeTable({ onSave: async (v) => (saved.push(v), true) }, [
      { id: 'r1', value: 'a.com', persisted: true },
    ])
    buttonByLabel(element, LABELS.edit).click()
    await settle()
    const input = editingInput(element)
    input.value = 'blurred.com'
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    // ⚠️ 必须**真的**失焦：jsdom 的 `blur()` 才会冒泡 `focusout`
    //    （手工 dispatch 一个 focusout 事件不算「焦点离开」⇒
    //    `document.activeElement` 仍在那行里 ⇒ 不该提交）。
    input.focus()
    input.blur()
    await settle()
    assert.deepEqual(saved, ['blurred.com'])
  })

  it('焦点仍在本行内 ⇒ 不提交', async () => {
    const saved: string[] = []
    const { element } = makeTable({ onSave: async (v) => (saved.push(v), true) }, [
      { id: 'r1', value: 'a.com', persisted: true },
    ])
    buttonByLabel(element, LABELS.edit).click()
    await settle()
    const input = editingInput(element)
    input.focus()
    // 焦点离开本行，但**移到了别处**（body）⇒ 应当提交。
    // 这里先验证「focusout 冒泡到行」这条链路本身是通的。
    input.dispatchEvent(new dom.window.Event('focusout', { bubbles: true }))
    await settle()
    // 焦点仍在行内 ⇒ 不提交
    assert.deepEqual(saved, [])
  })

  it('值没改 ⇒ 提交时不调用 onSave（幂等）', async () => {
    const calls: string[] = []
    const { element, handle } = makeTable({ onSave: async (v) => (calls.push(v), true) }, [
      { id: 'r1', value: 'a.com', persisted: true },
    ])
    buttonByLabel(element, LABELS.edit).click()
    await settle()
    await handle.finish()
    assert.deepEqual(calls, [])
  })

  it('hideSaveAction 时编辑态只有「取消」', async () => {
    const { element } = makeTable({ onSave: async () => true, hideSaveAction: true }, [
      { id: 'r1', value: 'a.com', persisted: true },
    ])
    buttonByLabel(element, LABELS.edit).click()
    await settle()
    assert.deepEqual(
      actionButtons(element).map((b) => b.textContent),
      [LABELS.cancel],
    )
  })

  it('renderActions 注入自定义行内动作', async () => {
    const { element } = makeTable(
      {
        onSave: async () => true,
        renderActions: () => {
          const button = document.createElement('button')
          button.textContent = '自定义'
          return button
        },
      },
      [{ id: 'r1', value: 'a.com', persisted: true }],
    )
    assert.ok(
      actionButtons(element).some((b) => b.textContent === '自定义'),
      '自定义动作应出现',
    )
  })

  it('renderActions 返回 null ⇒ 不插入空按钮', () => {
    const { element } = makeTable(
      {
        onSave: async () => true,
        renderActions: () => null,
      },
      [{ id: 'r1', value: 'a.com', persisted: true }],
    )
    assert.ok(!actionButtons(element).some((b) => b.textContent === ''))
  })
})

describe('createRulesTable · 新增行', () => {
  it('add() 开一行空输入，点保存调用 onSave(value, undefined)', async () => {
    const calls: Array<[string, WebsiteRulesRow | undefined]> = []
    const { element, handle } = makeTable({
      onSave: async (value, previous) => {
        calls.push([value, previous])
        return true
      },
      createValue: () => '',
    })
    await handle.add()
    await settle()
    // 表本来没有行 ⇒ 新增后是 1 行（不是 2 行）
    assert.equal(rowEls(element).length, 1)
    const input = editingInput(element)
    input.value = 'new.com'
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    await handle.finish()
    await settle()
    assert.equal(calls.length, 1)
    assert.equal(calls[0][0], 'new.com')
    assert.equal(calls[0][1], undefined)
  })

  it('isEmptyNewValue 命中 ⇒ 丢弃新行，不调用 onSave', async () => {
    const calls: string[] = []
    const { element, handle } = makeTable({
      onSave: async (value) => (calls.push(value), true),
      createValue: () => '',
      isEmptyNewValue: (value) => !value.trim(),
    })
    await handle.add()
    await settle()
    assert.equal(rowEls(element).length, 1)
    await handle.finish()
    await settle()
    assert.deepEqual(calls, [])
    assert.equal(rowEls(element).length, 0, '空值新行应被丢弃')
  })

  it('没有 createValue ⇒ add() 不新增行', async () => {
    const { element, handle } = makeTable({ onSave: async () => true })
    const before = rowEls(element).length
    const ok = await handle.add()
    assert.equal(ok, false)
    assert.equal(rowEls(element).length, before)
  })
})

describe('createRulesTable · 删除', () => {
  it('删除已落库的行 ⇒ 先弹确认框；取消则不删', async () => {
    let confirmed = 0
    const deleted: string[] = []
    const { element } = makeTable(
      {
        onDelete: async (rows) => {
          deleted.push(...rows.map((r) => r.value))
          return true
        },
        confirmDelete: async () => {
          confirmed++
          return false
        },
      },
      [{ id: 'r1', value: 'a.com', persisted: true }],
    )
    buttonByLabel(element, LABELS.delete).click()
    await settle()
    assert.equal(confirmed, 1)
    assert.deepEqual(deleted, [])
  })

  it('确认后调用 onDelete(rows, false)', async () => {
    const deleted: Array<{ rows: WebsiteRulesRow[]; batch: boolean }> = []
    const { element } = makeTable(
      {
        onDelete: async (rows, batch) => {
          deleted.push({ rows, batch })
          return true
        },
      },
      [{ id: 'r1', value: 'a.com', persisted: true }],
    )
    buttonByLabel(element, LABELS.delete).click()
    await settle()
    assert.equal(deleted.length, 1)
    assert.equal(deleted[0].batch, false)
  })

  it('删除未落库的行（persisted === false）⇒ 不弹确认框', async () => {
    let confirmed = 0
    const { element } = makeTable(
      {
        onDelete: async () => true,
        confirmDelete: async () => {
          confirmed++
          return true
        },
      },
      [{ id: 'r1', value: 'a.com', persisted: false }],
    )
    buttonByLabel(element, LABELS.delete).click()
    await settle()
    assert.equal(confirmed, 0)
  })
})

describe('parseWebsiteValues', () => {
  it('新增模式：按逗号拆多值、去空白、丢空项', () => {
    assert.deepEqual(parseWebsiteValues(' a.com , b.com ,, ', 'add'), ['a.com', 'b.com'])
  })

  it('编辑模式：只取整串（不拆逗号）', () => {
    assert.deepEqual(parseWebsiteValues(' a.com , b.com ', 'edit'), ['a.com , b.com'])
  })

  it('空串 ⇒ 空数组', () => {
    assert.deepEqual(parseWebsiteValues('   ', 'add'), [])
    assert.deepEqual(parseWebsiteValues('', 'edit'), [])
  })
})

describe('createWebsiteRulesSection', () => {
  it('渲染标题、描述与「添加」按钮', () => {
    const section = createWebsiteRulesSection({
      title: '站点规则',
      description: '按站点生效',
      itemLabel: '网站',
      placeholder: 'example.com',
      addLabel: '添加',
      value: [],
      errorLabel: '保存失败',
      labels: LABELS,
      confirmDelete: async () => true,
    })
    document.body.append(section.element)
    assert.equal(section.element.querySelector('h3')?.textContent, '站点规则')
    assert.equal(section.element.querySelector('header p')?.textContent, '按站点生效')
    assert.ok(
      actionButtons(section.element).some((b) => b.textContent === '添加'),
      '应有添加按钮',
    )
  })

  it('新增一行并提交：值去重后写进 onChange', async () => {
    const changes: string[][] = []
    const section = createWebsiteRulesSection({
      title: '站点规则',
      addLabel: '添加',
      value: ['a.com'],
      errorLabel: '保存失败',
      labels: LABELS,
      confirmDelete: async () => true,
      onChange: (next) => {
        changes.push(next)
      },
    })
    document.body.append(section.element)
    await section.handle.add()
    await settle()
    const input = editingInput(section.element)
    input.value = 'b.com, c.com'
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    await section.handle.finish()
    await settle()
    assert.equal(changes.length, 1)
    assert.deepEqual(changes[0], ['b.com', 'c.com', 'a.com'])
  })

  it('新增时与已有值重复 ⇒ 被过滤掉', async () => {
    const changes: string[][] = []
    const section = createWebsiteRulesSection({
      title: '站点规则',
      addLabel: '添加',
      value: ['a.com'],
      errorLabel: '保存失败',
      labels: LABELS,
      confirmDelete: async () => true,
      onChange: (next) => {
        changes.push(next)
      },
    })
    document.body.append(section.element)
    await section.handle.add()
    await settle()
    const input = editingInput(section.element)
    input.value = 'a.com'
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    await section.handle.finish()
    await settle()
    assert.deepEqual(changes, [], '全是重复值 ⇒ 不应提交')
  })

  it('编辑已有行：只取整串（不拆逗号），并写回原位', async () => {
    const changes: string[][] = []
    const section = createWebsiteRulesSection({
      title: '站点规则',
      addLabel: '添加',
      value: ['a.com', 'b.com'],
      errorLabel: '保存失败',
      labels: LABELS,
      confirmDelete: async () => true,
      onChange: (next) => {
        changes.push(next)
      },
    })
    document.body.append(section.element)
    assert.equal(rowEls(section.element).length, 2)
    buttonByLabel(rowEls(section.element)[1], LABELS.edit).click()
    await settle()
    const input = editingInput(section.element)
    input.value = 'b.com, c.com'
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    await section.handle.finish()
    await settle()
    assert.equal(changes.length, 1)
    assert.deepEqual(changes[0], ['a.com', 'b.com, c.com'])
  })

  it('onCommit 优先于 onChange：模式 add 正确', async () => {
    const commits: Array<{ next: string[]; mode: string }> = []
    const section = createWebsiteRulesSection({
      title: '站点规则',
      addLabel: '添加',
      value: [],
      errorLabel: '保存失败',
      labels: LABELS,
      confirmDelete: async () => true,
      onChange: () => {
        throw new Error('onCommit 存在时不该走 onChange')
      },
      onCommit: (next, mode) => {
        commits.push({ next, mode })
        return true
      },
    })
    document.body.append(section.element)
    await section.handle.add()
    await settle()
    const input = editingInput(section.element)
    input.value = 'x.com'
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    await section.handle.finish()
    await settle()
    assert.equal(commits.length, 1)
    assert.equal(commits[0].mode, 'add')
    assert.deepEqual(commits[0].next, ['x.com'])
  })

  it('onCommit 优先于 onChange：模式 edit 正确', async () => {
    const commits: Array<{ next: string[]; mode: string }> = []
    const section = createWebsiteRulesSection({
      title: '站点规则',
      addLabel: '添加',
      value: ['a.com'],
      errorLabel: '保存失败',
      labels: LABELS,
      confirmDelete: async () => true,
      onCommit: (next, mode) => {
        commits.push({ next, mode })
        return true
      },
    })
    document.body.append(section.element)
    buttonByLabel(rowEls(section.element)[0], LABELS.edit).click()
    await settle()
    const input = editingInput(section.element)
    input.value = 'b.com'
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    await section.handle.finish()
    await settle()
    assert.equal(commits.length, 1)
    assert.equal(commits[0].mode, 'edit')
    assert.deepEqual(commits[0].next, ['b.com'])
  })

  it('onCommit 返回 false ⇒ 提交失败，显示错误提示', async () => {
    const section = createWebsiteRulesSection({
      title: '站点规则',
      addLabel: '添加',
      value: ['a.com'],
      errorLabel: '保存失败',
      labels: LABELS,
      confirmDelete: async () => true,
      onCommit: () => false,
    })
    document.body.append(section.element)
    await section.handle.add()
    await settle()
    const input = editingInput(section.element)
    input.value = 'x.com'
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    await section.handle.finish()
    await settle()
    assert.equal(section.element.querySelector('.settings-v2-status')?.textContent, '保存失败')
  })

  it('删除走 onCommit(next, "delete")', async () => {
    const commits: Array<{ next: string[]; mode: string }> = []
    const section = createWebsiteRulesSection({
      title: '站点规则',
      addLabel: '添加',
      value: ['a.com', 'b.com'],
      persistedValues: ['a.com', 'b.com'],
      errorLabel: '保存失败',
      labels: LABELS,
      confirmDelete: async () => true,
      onCommit: (next, mode) => {
        commits.push({ next, mode })
        return true
      },
    })
    document.body.append(section.element)
    buttonByLabel(rowEls(section.element)[0], LABELS.delete).click()
    await settle()
    assert.equal(commits.length, 1)
    assert.equal(commits[0].mode, 'delete')
    assert.deepEqual(commits[0].next, ['b.com'])
  })

  it('段级「保存」按钮：把已提交值交给 onSave', async () => {
    const saves: string[][] = []
    const section = createWebsiteRulesSection({
      title: '站点规则',
      addLabel: '添加',
      saveLabel: '保存全部',
      value: ['a.com'],
      errorLabel: '保存失败',
      labels: LABELS,
      confirmDelete: async () => true,
      onChange: () => {},
      onSave: (next) => {
        saves.push(next)
      },
    })
    document.body.append(section.element)
    buttonByLabel(section.element, '保存全部').click()
    await settle()
    assert.deepEqual(saves, [['a.com']])
  })

  it('discardEmptyNewValue：空值新增被丢弃', async () => {
    const changes: string[][] = []
    const section = createWebsiteRulesSection({
      title: '站点规则',
      addLabel: '添加',
      value: ['a.com'],
      discardEmptyNewValue: true,
      errorLabel: '保存失败',
      labels: LABELS,
      confirmDelete: async () => true,
      onChange: (next) => {
        changes.push(next)
      },
    })
    document.body.append(section.element)
    await section.handle.add()
    await settle()
    await section.handle.finish()
    await settle()
    assert.deepEqual(changes, [])
  })

  it('refresh() 后按新的 disabled 状态禁用表头按钮', () => {
    const options = {
      title: '站点规则',
      addLabel: '添加',
      value: [] as string[],
      errorLabel: '保存失败',
      labels: LABELS,
      confirmDelete: async () => true,
    }
    const section = createWebsiteRulesSection(options)
    document.body.append(section.element)
    const addButton = actionButtons(section.element).find((b) => b.textContent === '添加')
    assert.ok(addButton)
    assert.equal(addButton.disabled, false)
    ;(options as { disabled?: boolean }).disabled = true
    section.handle.refresh()
    assert.equal(addButton.disabled, true)
  })
})

describe('createRulesTable · 边界分支', () => {
  it('提交进行中（busy）⇒ 编辑器的 update 被忽略', async () => {
    let release: (() => void) | undefined
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const seen: string[] = []
    const { element } = makeTable(
      {
        onSave: async (value) => {
          seen.push(value)
          await gate
          return true
        },
      },
      [{ id: 'r1', value: 'a.com', persisted: true }],
    )
    buttonByLabel(element, LABELS.edit).click()
    await settle()
    const input = editingInput(element)
    input.value = 'first.com'
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    // 触发提交 ⇒ 进入 busy（此时 `editor.update` 应当被忽略）
    buttonByLabel(element, LABELS.save).click()
    await flushMicrotasks()
    const input2 = element.querySelector<HTMLInputElement>('.is-editing input')
    assert.ok(input2, '提交中仍渲染编辑行')
    input2.value = 'second.com'
    input2.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    release?.()
    await settle()
    // 只提交了第一次的值 ⇒ busy 期间的第二次 update 被忽略
    assert.deepEqual(seen, ['first.com'])
  })

  it('提交时抛异常 ⇒ 显示错误提示且不抛出', async () => {
    const { element, handle } = makeTable({
      onSave: async () => {
        throw new Error('boom')
      },
      createValue: () => '',
    })
    await handle.add()
    await settle()
    const input = editingInput(element)
    input.value = 'x.com'
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    const ok = await handle.finish()
    await settle()
    assert.equal(ok, false)
    assert.equal(element.querySelector('.settings-v2-status')?.textContent, '保存失败')
  })

  it('onAnalytics 记录 add / edit / cancel', async () => {
    const actions: string[] = []
    const { element, handle } = makeTable(
      {
        onSave: async () => true,
        createValue: () => '',
        onAnalytics: (action) => actions.push(action),
      },
      [{ id: 'r1', value: 'a.com', persisted: true }],
    )
    await handle.add()
    await settle()
    assert.deepEqual(actions, ['add'])
    // ⚠️ 新增行渲染在**前面**（原版 `render()`：新增行先 append）
    buttonByLabel(rowEls(element)[0], LABELS.cancel).click()
    await settle()
    assert.deepEqual(actions, ['add', 'cancel'])
    buttonByLabel(rowEls(element)[0], LABELS.edit).click()
    await settle()
    assert.deepEqual(actions, ['add', 'cancel', 'edit'])
  })

  it('重复调用 finish() 只提交一次（并发去重）', async () => {
    const calls: string[] = []
    const { element, handle } = makeTable({ onSave: async (v) => (calls.push(v), true) }, [
      { id: 'r1', value: 'a.com', persisted: true },
    ])
    buttonByLabel(element, LABELS.edit).click()
    await settle()
    const input = editingInput(element)
    input.value = 'once.com'
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    const [a, b] = await Promise.all([handle.finish(), handle.finish()])
    await settle()
    assert.deepEqual(calls, ['once.com'])
    assert.equal(a, true)
    assert.equal(b, true)
  })

  it('编辑态的行被删除 ⇒ 提交被跳过（行已不在表里）', async () => {
    const calls: string[] = []
    const rows: WebsiteRulesRow[] = [{ id: 'r1', value: 'a.com', persisted: true }]
    const { element, handle } = makeTable({ onSave: async (v) => (calls.push(v), true) }, rows)
    buttonByLabel(element, LABELS.edit).click()
    await settle()
    // 父级把行删了（options.rows 是 getter ⇒ 直接改数组）
    rows.length = 0
    await handle.finish()
    await settle()
    assert.deepEqual(calls, [], '行已不存在 ⇒ 不应提交')
  })

  it('取消按钮清掉编辑态', async () => {
    const { element } = makeTable({ onSave: async () => true }, [
      { id: 'r1', value: 'a.com', persisted: true },
    ])
    buttonByLabel(element, LABELS.edit).click()
    await settle()
    buttonByLabel(element, LABELS.cancel).click()
    await settle()
    assert.equal(rowEls(element)[0].className.includes('is-editing'), false)
  })

  it('disabled 时不渲染行内动作按钮的可用态', async () => {
    const { element } = makeTable({ onSave: async () => true, disabled: true }, [
      { id: 'r1', value: 'a.com', persisted: true },
    ])
    for (const button of actionButtons(element)) {
      assert.equal(button.disabled, true)
    }
  })

  it('无 onSave ⇒ 没有「编辑」按钮（只读表）', () => {
    const { element } = makeTable({}, [{ id: 'r1', value: 'a.com', persisted: true }])
    assert.ok(!actionButtons(element).some((b) => b.textContent === LABELS.edit))
  })
})
