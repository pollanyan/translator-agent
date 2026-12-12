/**
 * AI 专家的「站点规则」表（原版 `options_v2.js` 的 `O0()` @4319362 + `yu()` @4165341）。
 *
 * 原版是一个通用表格组件 `yu()`（全站所有可编辑规则表共用），`O0()` 把它包成
 * 「标题 + 描述 + 内联动作（保存 / 添加）+ 表格」的一节，并负责：
 * - **行 id 稳定**（同一 value 复用旧 id，新增才 `website-N`）；
 * - **提交语义**（`onCommit` 优先；否则 `onChange` + `onTextDraft` / `onTextFinish`）；
 * - 「值 + 行为」两列合一，`columnWidths: minmax(0, 1fr)`。
 *
 * 逐字要点（不是自由发挥）：
 * - 行 = `div.settings-v2-table-row[role=row]`（编辑中加 `.is-editing`）；
 * - 单元格 = `div.settings-v2-table-content[role=presentation]` >
 *   `div.settings-v2-table-cell[role=cell]` > （首列勾选框）+ `div.settings-v2-table-value`；
 * - 表头勾选框支持半选（`indeterminate` + `aria-checked="mixed"`）；
 * - 行内编辑：`Esc` 取消、`Enter`（INPUT 上）提交、失焦提交（`setTimeout 0` 后
 *   若焦点不在本行内）、IME 组合中不提交（`isComposing` / `keyCode 229`）；
 * - 删除：选中行含「已持久化」项时先弹确认框；
 * - 提交中 `busy` ⇒ 全部控件禁用；失败显示 `errorLabel`。
 *
 * ⚠️ 本模块**不持有 i18n**：所有文案由调用方传入（`labels` / `title` / …），
 * 与原版「组件只收 props」的分工一致，也保证 `sync-locales.mjs` 的扫描面不变。
 */

/** 表格内用到的固定文案（原版 `settingsV2.common.*` / `settingsV2.rules.batchDelete`）。 */
export interface RulesTableLabels {
  save: string
  cancel: string
  edit: string
  delete: string
  actions: string
  batchDelete: string
}

/** 一行的身份（`O0()` 的 `u`）。 */
export interface WebsiteRulesRow {
  id: string
  value: string
  /** `false` = 尚未落库的新行，删除时**不**弹确认框（原版 `persisted !== false`）。 */
  persisted: boolean
}

/** 编辑中的行拿到的受控句柄（原版 `H`）。 */
export interface WebsiteRulesEditor {
  value: string
  disabled: boolean
  update(value: string): void
  /** 原版 `onSelectOpenChange`：下拉展开期间**不**因失焦提交。 */
  onSelectOpenChange?(open: boolean): void
}

export interface WebsiteRulesColumn {
  key: string
  label: string
  /** `editor` 为 `undefined` ⇒ 只读态。 */
  render(value: string, editor: WebsiteRulesEditor | undefined): Node
}

export interface RulesTableOptions {
  label: string
  rows: WebsiteRulesRow[]
  columns: WebsiteRulesColumn[]
  columnWidths?: string
  disabled?: boolean
  hideSaveAction?: boolean
  createValue?: () => string
  isEmptyNewValue?: (value: string) => boolean
  onSave?: (value: string, previous: WebsiteRulesRow | undefined) => boolean | Promise<boolean>
  onDelete?: (rows: WebsiteRulesRow[], batch: boolean) => boolean | Promise<boolean>
  renderActions?: (row: WebsiteRulesRow, disabled: boolean) => Node | null
  errorLabel: string
  empty?: string
  labels: RulesTableLabels
  /** 删除确认（原版 `Tk()` 的 `n.confirm()`）。 */
  confirmDelete: () => Promise<boolean>
  onAnalytics?: (action: 'add' | 'edit' | 'cancel') => void
}

export interface RulesTableHandle {
  /** 开始新增一行（原版 `N()`）；已有编辑中的行会先提交。 */
  add(): Promise<boolean>
  /** 提交当前编辑中的行（原版 `D()`）。 */
  finish(): Promise<boolean>
  /** 父级改了 `options.disabled` 后重渲染（原版靠 React 重渲染，我们靠显式调用）。 */
  refresh(): void
}

/** 原版 `y4e()`：按钮类名（`variant` 缺省 neutral、`actionSize` 缺省 regular）。 */
function actionButton(options: {
  label: string
  variant?: 'neutral' | 'primary' | 'danger'
  actionSize?: 'compact' | 'regular'
  className?: string
  disabled?: boolean
  /** 原版 `onMouseDown: _` —— 防止点按钮时输入框先失焦（失焦会触发提交）。 */
  keepFocus?: boolean
  onClick?: () => void
}): HTMLButtonElement {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = [
    'settings-v2-action',
    `settings-v2-action--${options.variant ?? 'neutral'}`,
    `settings-v2-action--${options.actionSize ?? 'regular'}`,
    options.className,
  ]
    .filter(Boolean)
    .join(' ')
  button.disabled = !!options.disabled
  button.textContent = options.label
  if (options.keepFocus) {
    button.addEventListener('mousedown', (event) => event.preventDefault())
  }
  if (options.onClick) button.addEventListener('click', options.onClick)
  return button
}

/** 原版 `yu()`。 */
export function createRulesTable(options: RulesTableOptions): {
  element: HTMLElement
  handle: RulesTableHandle
} {
  const root = document.createElement('div')
  /** 每次渲染重新取（原版 `e.rows` 是 prop，父级重渲染即刷新）。 */
  const rowsOf = (): WebsiteRulesRow[] => options.rows
  const hasDelete = !!options.onDelete
  const hasActions = !!(options.onSave || options.onDelete || options.renderActions)

  let editing: { value: string; previous: WebsiteRulesRow | undefined } | null = null
  let selected: string[] = []
  let busy = false
  let error = false
  let running = false
  let composing = false
  let deleting = false
  let selectOpenCount = 0
  let editingRowEl: HTMLElement | null = null
  let blurTimer: ReturnType<typeof setTimeout> | null = null
  let finishPromise: Promise<boolean> | null = null

  const isDisabled = (): boolean => !!(options.disabled || busy)

  function render(): void {
    root.textContent = ''
    editingRowEl = null

    const table = document.createElement('div')
    table.className = [
      'settings-v2-table',
      'settings-v2-rule-table',
      hasActions ? 'has-actions' : '',
      options.columns.length > 1 ? 'has-multiple-values' : '',
      hasDelete ? 'is-selectable' : '',
    ]
      .filter(Boolean)
      .join(' ')
    table.setAttribute('role', 'table')
    table.setAttribute('aria-label', options.label)
    table.setAttribute('aria-busy', String(busy))
    table.style.setProperty(
      '--settings-table-columns',
      options.columnWidths ?? `repeat(${options.columns.length}, minmax(0, 1fr))`,
    )

    // —— 表头 ——
    const header = document.createElement('div')
    header.className = 'settings-v2-table-header'
    header.setAttribute('role', 'row')
    const rows = rowsOf()
    const visibleSelection = rows.filter((row) => selected.includes(row.id))
    const allSelected = rows.length > 0 && visibleSelection.length === rows.length
    for (const [index, column] of options.columns.entries()) {
      const heading = document.createElement('div')
      heading.setAttribute('role', 'columnheader')
      heading.className = 'settings-v2-table-heading'
      if (index === 0 && hasDelete) {
        const checkbox = document.createElement('input')
        checkbox.type = 'checkbox'
        checkbox.className = 'settings-v2-website-rules-checkbox'
        checkbox.checked = allSelected
        checkbox.indeterminate = visibleSelection.length > 0 && !allSelected
        checkbox.setAttribute(
          'aria-checked',
          visibleSelection.length > 0 && !allSelected ? 'mixed' : String(allSelected),
        )
        checkbox.setAttribute('aria-label', options.label)
        checkbox.disabled = isDisabled() || rows.length === 0
        checkbox.addEventListener('mousedown', (event) => event.preventDefault())
        checkbox.addEventListener('change', () => {
          selected = checkbox.checked ? rows.map((row) => row.id) : []
          render()
        })
        heading.appendChild(checkbox)
      }
      heading.appendChild(document.createTextNode(column.label))
      header.appendChild(heading)
    }
    if (hasActions) {
      const operation = document.createElement('div')
      operation.setAttribute('role', 'columnheader')
      operation.className = 'settings-v2-table-heading settings-v2-table-operation'
      if (visibleSelection.length > 0) {
        operation.appendChild(
          actionButton({
            label: options.labels.batchDelete,
            variant: 'danger',
            disabled: isDisabled(),
            keepFocus: true,
            onClick: () => void remove(visibleSelection, true),
          }),
        )
      } else {
        operation.textContent = options.labels.actions
      }
      header.appendChild(operation)
    }
    table.appendChild(header)

    // —— 表体 ——
    const body = document.createElement('div')
    body.setAttribute('role', 'rowgroup')
    if (editing && !editing.previous) body.appendChild(renderRow(undefined))
    if (editing?.previous && !rowsOf().some((row) => row.id === editing?.previous?.id)) {
      body.appendChild(renderRow(editing.previous))
    }
    for (const row of rows) body.appendChild(renderRow(row))
    if (rows.length === 0 && !editing && options.empty) {
      const emptyRow = document.createElement('div')
      emptyRow.setAttribute('role', 'row')
      const cell = document.createElement('div')
      cell.className = 'settings-v2-table-empty'
      cell.setAttribute('role', 'cell')
      cell.textContent = options.empty
      emptyRow.appendChild(cell)
      body.appendChild(emptyRow)
    }
    table.appendChild(body)
    root.appendChild(table)

    if (error) {
      const alert = document.createElement('p')
      alert.setAttribute('role', 'alert')
      alert.className = 'settings-v2-status'
      alert.dataset.state = 'error'
      alert.textContent = options.errorLabel
      root.appendChild(alert)
    }
  }

  function renderRow(row: WebsiteRulesRow | undefined): HTMLElement {
    const isEditing = !!(editing && (row ? editing.previous?.id === row.id : !editing.previous))
    const value = isEditing ? editing!.value : (row?.value ?? '')
    const editor: WebsiteRulesEditor | undefined = isEditing
      ? {
          get value() {
            return editing?.value ?? ''
          },
          disabled: isDisabled(),
          update(next: string) {
            if (busy || !editing) return
            editing = { ...editing, value: next }
          },
          onSelectOpenChange(open: boolean) {
            selectOpenCount = Math.max(0, selectOpenCount + (open ? 1 : -1))
            if (!open) scheduleBlurCommit()
          },
        }
      : undefined

    const rowEl = document.createElement('div')
    rowEl.className = `settings-v2-table-row${isEditing ? ' is-editing' : ''}`
    rowEl.setAttribute('role', 'row')
    if (isEditing) {
      editingRowEl = rowEl
      // ⚠️ **必须用 `focusout`，不能用 `blur`** —— 原生 `blur` **不冒泡**，
      // 挂在行上根本不会触发 ⇒ 失焦提交是死代码（实测：jsdom 里
      // `input.blur()` ⇒ 行上 `blur` 监听 0 次、`focusout` 1 次）。
      // 原版 `yu()`（`options_v2.js` @4167904）用的是 **React 的 `onBlur`**，
      // React 把 `onBlur` 映射到原生 `focusout`（冒泡）⇒ 等价于 `focusout`。
      rowEl.addEventListener('focusout', () => scheduleBlurCommit())
      rowEl.addEventListener('compositionstart', () => {
        composing = true
      })
      rowEl.addEventListener('compositionend', () => {
        composing = false
      })
      rowEl.addEventListener('keydown', (event) => {
        if (event.isComposing || composing || event.keyCode === 229) return
        if (event.key === 'Escape') {
          event.preventDefault()
          event.stopPropagation()
          cancel()
        } else if (event.key === 'Enter' && (event.target as HTMLElement).tagName === 'INPUT') {
          event.preventDefault()
          void finish()
        }
      })
    }

    const content = document.createElement('div')
    content.className = 'settings-v2-table-content'
    content.setAttribute('role', 'presentation')
    for (const [index, column] of options.columns.entries()) {
      const cell = document.createElement('div')
      cell.className = 'settings-v2-table-cell'
      cell.setAttribute('role', 'cell')
      if (index === 0 && hasDelete) {
        const checkbox = document.createElement('input')
        checkbox.type = 'checkbox'
        checkbox.className = 'settings-v2-website-rules-checkbox'
        checkbox.checked = !!row && selected.includes(row.id)
        checkbox.disabled = isDisabled() || !row
        checkbox.setAttribute('aria-label', String(column.label))
        checkbox.addEventListener('mousedown', (event) => event.preventDefault())
        checkbox.addEventListener('change', () => {
          if (!row) return
          selected = selected.includes(row.id)
            ? selected.filter((id) => id !== row.id)
            : [...selected, row.id]
          render()
        })
        cell.appendChild(checkbox)
      }
      const valueCell = document.createElement('div')
      valueCell.className = 'settings-v2-table-value'
      valueCell.appendChild(column.render(value, editor))
      cell.appendChild(valueCell)
      content.appendChild(cell)
    }
    rowEl.appendChild(content)

    if (hasActions) {
      const actions = document.createElement('div')
      actions.className = 'settings-v2-table-actions'
      actions.setAttribute('role', 'cell')
      if (isEditing) {
        if (!options.hideSaveAction) {
          actions.appendChild(
            actionButton({
              label: options.labels.save,
              disabled: isDisabled(),
              keepFocus: true,
              onClick: () => void finish(),
            }),
          )
        }
        actions.appendChild(
          actionButton({
            label: options.labels.cancel,
            disabled: isDisabled(),
            keepFocus: true,
            onClick: cancel,
          }),
        )
      } else {
        if (options.renderActions && row) {
          const extra = options.renderActions(row, isDisabled())
          if (extra) actions.appendChild(extra)
        }
        if (options.onSave) {
          actions.appendChild(
            actionButton({
              label: options.labels.edit,
              disabled: isDisabled(),
              keepFocus: true,
              onClick: () => void startEdit(row),
            }),
          )
        }
        if (options.onDelete && row) {
          actions.appendChild(
            actionButton({
              label: options.labels.delete,
              variant: 'danger',
              disabled: isDisabled(),
              keepFocus: true,
              onClick: () => void remove([row], false),
            }),
          )
        }
      }
      rowEl.appendChild(actions)
    }
    return rowEl
  }

  /** 原版 `P()`：统一包一层 busy / error。 */
  async function runSave(action: () => boolean | Promise<boolean>): Promise<boolean> {
    if (options.disabled || running) return false
    running = true
    busy = true
    error = false
    render()
    try {
      const ok = await action()
      error = !ok
      return ok
    } catch {
      error = true
      return false
    } finally {
      running = false
      busy = false
      render()
    }
  }

  /** 原版 `O()`：提交当前编辑行。 */
  async function commitEditing(): Promise<boolean> {
    if (running || composing) return false
    const current = editing
    if (!current) return true
    if (!current.previous && options.isEmptyNewValue?.(current.value)) {
      editing = null
      error = false
      render()
      return true
    }
    if (
      options.onSave &&
      ((current.previous &&
        JSON.stringify(current.value) === JSON.stringify(current.previous.value)) ||
        (await runSave(() => options.onSave!(current.value, current.previous))))
    ) {
      editing = null
      render()
      return true
    }
    return false
  }

  /** 原版 `D()`：并发去重。 */
  function finish(): Promise<boolean> {
    if (finishPromise) return finishPromise
    const promise = commitEditing()
    finishPromise = promise
    void promise.finally(() => {
      if (finishPromise === promise) finishPromise = null
    })
    return promise
  }

  /** 原版 `N()`：开始编辑 / 新增。 */
  async function startEdit(row: WebsiteRulesRow | undefined): Promise<boolean> {
    if (isDisabled() || !options.onSave) return false
    if (!(await finish())) return false
    if (!row && !options.createValue) return false
    error = false
    editing = { value: row ? row.value : options.createValue!(), previous: row }
    options.onAnalytics?.(row ? 'edit' : 'add')
    render()
    focusEditingRow()
    return true
  }

  /** 原版 `L()`。 */
  function cancel(): void {
    if (running) return
    editing = null
    error = false
    options.onAnalytics?.('cancel')
    render()
  }

  /** 原版 `U()`。 */
  async function remove(targets: WebsiteRulesRow[], batch: boolean): Promise<void> {
    if (!options.onDelete || isDisabled() || targets.length === 0 || deleting) return
    deleting = true
    try {
      if (targets.some((row) => row.persisted !== false) && !(await options.confirmDelete())) {
        return
      }
      if (await runSave(() => options.onDelete!(targets, batch))) {
        const removed = new Set(targets.map((row) => row.id))
        selected = selected.filter((id) => !removed.has(id))
        if (editing?.previous && removed.has(editing.previous.id)) editing = null
      }
    } finally {
      deleting = false
      render()
    }
  }

  /** 原版 `I()`：失焦后延迟一拍再提交（焦点还在本行内则不提交）。 */
  function scheduleBlurCommit(): void {
    if (blurTimer !== null) clearTimeout(blurTimer)
    blurTimer = setTimeout(() => {
      blurTimer = null
      if (deleting || selectOpenCount > 0 || !editing) return
      if (editingRowEl?.contains(document.activeElement)) return
      void finish()
    }, 0)
  }

  function focusEditingRow(): void {
    const target = editingRowEl?.querySelector<HTMLElement>(
      '.settings-v2-table-cell input:not([type="checkbox"]), .settings-v2-table-cell textarea, .settings-v2-table-cell button',
    )
    target?.focus()
  }

  render()

  return {
    element: root,
    handle: {
      add: () => startEdit(undefined),
      finish,
      refresh: render,
    },
  }
}

/** 原版 `ts()` @4323503 附近：新增按逗号拆多值，编辑只取整串。 */
export function parseWebsiteValues(value: string, mode: 'add' | 'edit'): string[] {
  const trimmed = value.trim()
  if (!trimmed) return []
  return mode === 'edit'
    ? [trimmed]
    : trimmed
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean)
}

export interface WebsiteRulesSectionOptions {
  title: string
  description?: string
  sectionClassName?: string
  itemLabel?: string
  placeholder?: string
  addLabel: string
  saveLabel?: string
  hideSaveAction?: boolean
  disabled?: boolean
  value: readonly string[]
  /** 已落库的值（用于「删除要不要确认」）。 */
  persistedValues?: readonly string[]
  parseWebsiteValues?: (value: string, mode: 'add' | 'edit') => string[]
  discardEmptyNewValue?: boolean
  onChange?: (next: string[]) => void | Promise<void>
  onTextDraft?: (next: string[]) => void | Promise<void>
  onTextFinish?: () => void | Promise<void>
  onCommit?: (
    next: string[],
    mode: 'add' | 'edit' | 'delete' | 'batch_delete',
  ) => boolean | Promise<boolean>
  /** 段级「保存」按钮（原版 `O0()` 的 `e.onSave`）。 */
  onSave?: (value: string[]) => void | Promise<void>
  errorLabel: string
  labels: RulesTableLabels
  confirmDelete: () => Promise<boolean>
  onAnalytics?: (action: 'add' | 'edit' | 'cancel') => void
}

export interface WebsiteRulesSectionHandle {
  add(): Promise<boolean>
  finish(): Promise<boolean>
  /** 父级改了 `options.disabled` 后重渲染（表头按钮 + 表格）。 */
  refresh(): void
}

/** 原版 `O0()` @4319362。 */
export function createWebsiteRulesSection(options: WebsiteRulesSectionOptions): {
  element: HTMLElement
  handle: WebsiteRulesSectionHandle
} {
  const parse = options.parseWebsiteValues ?? parseWebsiteValues
  let values = [...options.value]
  /** 上一次提交成功的值（原版 `i.current.value`）。 */
  let committed = [...options.value]
  let idSeed = 0
  let previousRows: WebsiteRulesRow[] = []
  /** 编辑后被新值替换掉的行（原版 `s.current`）—— 提交失败时回滚。 */
  const stashed = new Map<string, WebsiteRulesRow>()

  const section = document.createElement('section')
  section.className = `settings-v2-catalog-drawer-section ${options.sectionClassName ?? ''}`.trim()
  /** 表头按钮（`refresh()` 时同步 `disabled`）。 */
  const headerButtons: HTMLButtonElement[] = []
  if (options.title || options.description || options.onSave || options.addLabel) {
    const header = document.createElement('header')
    const copy = document.createElement('span')
    if (options.title) {
      const h3 = document.createElement('h3')
      h3.textContent = options.title
      copy.appendChild(h3)
    }
    if (options.description) {
      const p = document.createElement('p')
      p.textContent = options.description
      copy.appendChild(p)
    }
    header.appendChild(copy)
    const actions = document.createElement('span')
    actions.className = 'settings-v2-catalog-inline-actions'
    if (options.onSave) {
      const saveButton = actionButton({
        label: options.saveLabel ?? options.labels.save,
        disabled: options.disabled,
        keepFocus: true,
        onClick: () => {
          void (async () => {
            if (await table.handle.finish()) await options.onSave?.(committed)
          })()
        },
      })
      headerButtons.push(saveButton)
      actions.appendChild(saveButton)
    }
    const addButton = actionButton({
      label: options.addLabel,
      disabled: options.disabled,
      keepFocus: true,
      onClick: () => void table.handle.add(),
    })
    headerButtons.push(addButton)
    actions.appendChild(addButton)
    header.appendChild(actions)
    section.appendChild(header)
  }

  /** 原版 `d(g, m)`：新增 / 编辑一行的提交。 */
  async function commitRow(value: string, previous: WebsiteRulesRow | undefined): Promise<boolean> {
    const mode: 'add' | 'edit' = previous ? 'edit' : 'add'
    const parsed = parse(value, mode)
    const index = previous ? currentRows().findIndex((row) => row.id === previous.id) : -1
    const next = [...new Set(parsed)].filter(
      (item) => item && !values.some((existing, at) => at !== index && existing.trim() === item),
    )
    if (next.length === 0 || (previous && index < 0)) return false
    const [head] = next
    if (previous && values[index] === head) return true
    const merged = [...values]
    if (previous) {
      merged[index] = head
      stashed.set(head, { ...previous, value: head })
    } else {
      merged.unshift(...next)
    }
    let ok = false
    try {
      if (options.onCommit) {
        ok = await options.onCommit(merged, mode)
      } else {
        const writer = (previous && options.onTextDraft) || options.onChange
        if (!writer) return false
        await writer(merged)
        if (previous) await options.onTextFinish?.()
        ok = true
      }
      if (ok) {
        values = merged
        committed = merged
      }
      return ok
    } finally {
      if (!ok) stashed.delete(head)
    }
  }

  /** 由当前 `values` 推导行（原版 `u`），尽量复用旧 id。 */
  function currentRows(): WebsiteRulesRow[] {
    const pool = [...previousRows]
    const next = values.map((value) => {
      const at = pool.findIndex((row) => row.value === value)
      const reused = at >= 0 ? pool.splice(at, 1)[0] : stashed.get(value)
      if (reused) stashed.delete(value)
      return {
        id: reused?.id ?? `website-${++idSeed}`,
        value,
        persisted: !!(
          reused?.persisted ||
          options.onCommit ||
          options.persistedValues?.includes(value)
        ),
      }
    })
    previousRows = next
    return next
  }

  const table = createRulesTable({
    label: String(options.title),
    // 原版每次渲染都用最新的 `e.value` 重新推导行；这里用 getter 等价。
    get rows() {
      return currentRows()
    },
    columns: [
      {
        key: 'website',
        label: options.itemLabel ?? options.title,
        render(value, editor) {
          if (!editor) {
            const span = document.createElement('span')
            span.dir = 'auto'
            span.title = value
            span.textContent = value
            return span
          }
          const input = document.createElement('input')
          input.dir = 'auto'
          input.value = value
          input.placeholder = options.placeholder ?? ''
          input.setAttribute('aria-label', String(options.itemLabel ?? options.title))
          input.readOnly = editor.disabled
          input.addEventListener('input', () => editor.update(input.value))
          return input
        },
      },
    ],
    columnWidths: 'minmax(0, 1fr)',
    disabled: options.disabled,
    hideSaveAction: options.hideSaveAction,
    createValue: () => '',
    isEmptyNewValue: options.discardEmptyNewValue ? (value) => !value.trim() : undefined,
    onSave: commitRow,
    onDelete: async (targets, batch) => {
      const removed = new Set(targets.map((row) => row.id))
      const rest = currentRows()
        .filter((row) => !removed.has(row.id))
        .map((row) => row.value)
      if (options.onCommit) {
        const ok = await options.onCommit(rest, batch ? 'batch_delete' : 'delete')
        if (ok) {
          values = rest
          committed = rest
        }
        return ok
      }
      if (!options.onChange) return false
      await options.onChange(rest)
      values = rest
      committed = rest
      return true
    },
    errorLabel: options.errorLabel,
    labels: options.labels,
    confirmDelete: options.confirmDelete,
    onAnalytics: options.onAnalytics,
  })

  section.appendChild(table.element)

  return {
    element: section,
    handle: {
      add: () => table.handle.add(),
      finish: () => table.handle.finish(),
      refresh: () => {
        for (const button of headerButtons) button.disabled = !!options.disabled
        table.handle.refresh()
      },
    },
  }
}
