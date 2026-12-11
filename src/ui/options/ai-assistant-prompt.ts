/**
 * AI 专家抽屉的「提示词」区（原版 `options_v2.js` 的 `E7()` @4234430，
 * 抽屉调用点 @4335982）。
 *
 * 逐条证据（偏移 = `recovery-v1.35.4-unpack/original-1354/options_v2.js`）：
 * - `E7()` @4234430：模式选择 + 模式说明 + 按模式分组的字段；
 *   `defaultMode="custom"`、`inheritFromService=o.editable`（@4335982）。
 * - `v7e()` @4316614：可编辑态的 `value`（专家自身 `aiBatch` + 解析后的 mode）。
 * - `T7e()` @4316614：只读态的 `value`（服务级 `aiBatch` 打底 + 专家覆盖）。
 * - `ka()` @4237586：select 分支（`div.flex.justify-between.items-center.mt-5.mb-6`
 *   > `label.text-16.mb-2` + `div.options-lang-select-container`）。
 * - `N0()` @4225607：字段行（`div.service-input-row.mt-3.flex.mb-[var(--spacing)]`
 *   > `div.flex` > `label` + 说明 + 控件；数字走 `div.service-number-stepper`）。
 * - `RDe()` @4234430：textarea 行数（3 / 14 / 5）。
 * - `kDe()` @4225241 / `dSt()` @4225475 / `oK()` @4234064 / `rK()` @4234287 /
 *   `pSt()` @4234148：数值归一、范围提示、上限。
 * - 字段定义 @491300 起（模式 / 批量任务系统提示词 / 用户提示词 / 每批段数 /
 *   多段提示词 / 每次请求最大段落数）与 `_f` @493832（传统提示词字段）。
 *
 * ⚠️ 本模块**不含 i18n**：`scripts/sync-locales.mjs` 只扫 6 个入口文件
 * （含 `src/ui/options/index.ts`）⇒ 文案一律由调用方用 `t()` 取好传进来。
 * ⚠️ 字幕相关字段（`aiBatch.itemsPerRequestForSubtitle` / `subtitlePrompt` /
 * `maxTextGroupLengthPerRequestForSubtitle`）按 SPEC §3.2 的既有口径**不复刻**。
 * ⚠️ 原版的说明图标是 SVG（禁区：不搬运原插件图标）⇒ 用项目既有的
 * `.info-dot` 文字字形 + `attachTooltip`（与 `docs/process/ALIGNMENT-ORIGINAL.md`
 * 的图标偏差口径一致）。
 */

import { AI_BATCH_USER_PROMPT } from '../../shared/schema/ai-common-settings.ts'
import { normalizeBatchMode, resolveAssistantBatch } from '../../shared/assistant-projection.ts'
import { mountLanguagePicker, type LanguagePickerHandle } from '../components/language-picker.ts'
import { attachTooltip, type TooltipHandle } from '../popup/tooltip.ts'
import type { AiAssistant } from '../../shared/schema/ai-assistant.ts'

/** 调用方用 `t()` 取好的全部文案。 */
export interface AssistantPromptLabels {
  title: string
  mode: string
  modeRecommended: string
  modeCustom: string
  modeHintRecommended: string
  modeHintCustom: string
  taskSystemPrompt: string
  taskSystemPromptDescription: string
  userPrompt: string
  userPromptDescription: string
  itemsPerRequest: string
  itemsPerRequestDescription: string
  systemPrompt: string
  systemPromptDescription: string
  systemPromptPlaceholder: string
  prompt: string
  promptDescription: string
  multiplePrompt: string
  multiplePromptDescription: string
  maxTextGroupLengthPerRequest: string
  maxTextGroupLengthPerRequestDescription: string
}

export interface AssistantPromptOptions {
  labels: AssistantPromptLabels
  /** 读取当前专家（原版 `s` 是组件 state ⇒ 渲染时取最新值）。 */
  getAssistant: () => AiAssistant
  /** 服务级 AI 配置（原版 `G = bi().translationServices.ai`）。 */
  service: Record<string, unknown> | undefined
  /** 原版 `inheritFromService = o.editable`。 */
  editable: boolean
  /** 原版 `disabled = !o.editable || n`。 */
  disabled: boolean
  /** 原版 `b`：`onAIBatchChange`（`undefined` 表示清空该键）。 */
  onAiBatchChange: (patch: Record<string, unknown>) => void
  /** 原版 `v`：`onLegacyChange`（`undefined` 表示删除该键）。 */
  onLegacyChange: (key: string, value: string | number | undefined) => void
}

export interface AssistantPromptHandle {
  element: HTMLElement
  /** 原版 `disabled` 是响应式的（`!o.editable || n`）。 */
  setDisabled(disabled: boolean): void
  dispose(): void
}

interface PromptField {
  name: string
  label: string
  description?: string
  type: 'textarea' | 'number'
  placeholder: string
  min?: number
  max?: number
  showRangeHint?: boolean
  /** 原版 `emptyNumberValue`：失焦时空串回填的值（未传 ⇒ 保持空串）。 */
  emptyNumberValue?: number
}

interface FieldControl {
  element: HTMLElement
  setDisabled(disabled: boolean): void
  dispose(): void
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** 原版 `oK()` @4234064：≥1 的有限数 ⇒ 向下取整，否则 `undefined`。 */
function toPositiveInt(value: unknown): number | undefined {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed >= 1 ? Math.floor(parsed) : undefined
}

/** 原版 `rK()` @4234287：非法 / <1 ⇒ 回落 `fallback`，再按 `max` 夹住。 */
function clampInt(value: unknown, fallback: number, max?: number): number {
  const parsed = Number(value)
  const base = Number.isFinite(parsed) && parsed >= 1 ? Math.floor(parsed) : fallback
  return max === undefined ? base : Math.min(base, max)
}

/** 原版 `kDe()` @4225241：数字输入的归一（`onBlur` 时才夹 `min`）。 */
function normalizeNumberInput(
  raw: string,
  field: PromptField,
  onBlur: boolean,
  emptyNumberValue: number | undefined,
): string {
  if (field.type !== 'number') return raw
  let text = raw
  if (raw === '') {
    if (emptyNumberValue === undefined) return raw
    text = String(emptyNumberValue)
  }
  const parsed = Number(text)
  if (!Number.isFinite(parsed)) return text
  if (field.max !== undefined && parsed > field.max) return String(field.max)
  if (onBlur && field.min !== undefined && parsed < field.min) return String(field.min)
  return text
}

/** 原版 `dSt()` @4225475：只在 `showRangeHint` 且 min / max 都有时给 `min–max`。 */
function rangeHint(field: PromptField): string {
  if (!field.showRangeHint || field.min === undefined || field.max === undefined) return ''
  return `${field.min}–${field.max}`
}

/** 原版 `RDe()` @4234430。 */
function rowsFor(name: string): number {
  if (['multiplePrompt', 'prompt', 'aiBatch.userPrompt'].includes(name)) return 3
  if (['systemPrompt', 'aiBatch.taskSystemPrompt'].includes(name)) return 14
  return 5
}

/** 原版 `v7e()` @4316614：可编辑态的 `value`。 */
function resolveEditableBatch(assistant: Record<string, unknown>): Record<string, unknown> {
  const own = isPlainObject(assistant.aiBatch) ? assistant.aiBatch : {}
  const withoutMode = { ...assistant, aiBatch: { ...own, mode: undefined } }
  const recommended = resolveAssistantBatch(withoutMode, { mode: 'recommended' })
  const custom = resolveAssistantBatch(withoutMode, { mode: 'custom' })
  const canInheritMode = recommended.mode !== custom.mode
  return {
    ...own,
    mode: normalizeBatchMode(own.mode) ?? (canInheritMode ? undefined : recommended.mode),
  }
}

/** 原版 `T7e()` @4316614：只读态的 `value`。 */
function resolveReadOnlyBatch(
  assistant: Record<string, unknown>,
  serviceBatch: Record<string, unknown> | undefined,
): Record<string, unknown> {
  const resolved = resolveAssistantBatch(assistant, serviceBatch)
  return {
    ...(serviceBatch ?? {}),
    ...resolved,
    taskSystemPrompt: resolved.taskSystemPrompt || serviceBatch?.taskSystemPrompt,
  }
}

function toText(value: unknown): string {
  if (Array.isArray(value)) return value.join(',')
  if (value === null || value === undefined) return ''
  return String(value)
}

/**
 * 一个字段行（原版 `ka()` 的 textarea / number 分支 → `N0()` @4225607）。
 *
 * 改动语义照原版：输入中只更新本地态（`deferChangeUntilFinish` 默认 true），
 * **失焦**才回调；失焦时若无改动且未编辑过则**不回调**。
 */
function createFieldRow(
  field: PromptField,
  initialValue: string,
  disabled: boolean,
  onChange: (next: string) => void,
): FieldControl {
  const isTextarea = field.type === 'textarea'
  // 原版 `ka()` 把 `N0` 包在一个裸 `div` 里。
  const wrapper = document.createElement('div')
  const row = document.createElement('div')
  row.className = `service-input-row mt-3 flex mb-[var(--spacing)] ${
    isTextarea ? 'flex-col' : 'justify-between items-center'
  }`
  const head = document.createElement('div')
  head.className = `flex ${isTextarea ? 'items-center mb-2' : 'flex-col'}`
  const label = document.createElement('label')
  label.htmlFor = field.name
  const hint = rangeHint(field)
  label.textContent = `${field.label}${hint ? ` (${hint})` : ''}：`
  head.appendChild(label)

  const tooltips: TooltipHandle[] = []
  if (field.description && isTextarea) {
    // 原版 `Un({ containerStyle: { display: "inline-flex" }, text, tipStyle: { width: 200 },
    // multiple: true, enableMobile: true, children: <Y2 /> })`。
    const dot = document.createElement('span')
    dot.className = 'info-dot'
    dot.setAttribute('role', 'button')
    dot.tabIndex = 0
    dot.setAttribute('aria-label', field.description)
    dot.textContent = 'i'
    const tooltip = attachTooltip(dot, {
      text: field.description,
      multiple: true,
      tipStyle: { width: '200px' },
    })
    tooltip.root.style.display = 'inline-flex'
    tooltips.push(tooltip)
    head.appendChild(tooltip.root)
  } else if (field.description) {
    // 原版 `small.my-2`（`dangerouslySetInnerHTML`；本项目文案为纯文本 ⇒ `textContent`）。
    const small = document.createElement('small')
    small.className = 'my-2'
    small.style.display = 'block'
    small.style.color = 'var(--muted-color)'
    small.textContent = field.description
    head.appendChild(small)
  }
  row.appendChild(head)

  let state = initialValue
  let dirty = false
  const commit = (next: string, changed: boolean): void => {
    if (!dirty && !changed) return
    dirty = false
    onChange(next)
  }
  const dispose = (): void => {
    for (const tooltip of tooltips) tooltip.dispose()
  }

  if (isTextarea) {
    const textarea = document.createElement('textarea')
    textarea.className = 'input'
    textarea.rows = rowsFor(field.name)
    textarea.placeholder = field.placeholder
    textarea.autocomplete = 'off'
    textarea.value = state
    textarea.disabled = disabled
    textarea.addEventListener('input', () => {
      state = textarea.value
      dirty = true
    })
    textarea.addEventListener('blur', () => commit(textarea.value, false))
    row.appendChild(textarea)
    wrapper.appendChild(row)
    return {
      element: wrapper,
      setDisabled(next: boolean): void {
        textarea.disabled = next
      },
      dispose,
    }
  }

  const stepper = document.createElement('div')
  stepper.className = 'service-number-stepper'
  const input = document.createElement('input')
  input.type = 'number'
  input.className = 'ml-4'
  input.name = field.name
  input.autocomplete = 'off'
  input.placeholder = field.placeholder
  input.value = state
  if (field.min !== undefined) input.min = String(field.min)
  if (field.max !== undefined) input.max = String(field.max)
  input.disabled = disabled

  const step = (delta: number): void => {
    if (input.disabled) return
    input.focus()
    input.stepUp(delta)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }
  const makeStepButton = (text: string, delta: number): HTMLButtonElement => {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = text
    button.setAttribute('aria-label', `${field.label} ${text}`)
    button.disabled = disabled
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault()
      input.focus()
    })
    button.addEventListener('click', () => step(delta))
    return button
  }
  const minus = makeStepButton('−', -1)
  const plus = makeStepButton('+', 1)

  input.addEventListener('input', () => {
    const normalized = normalizeNumberInput(input.value, field, false, field.emptyNumberValue)
    if (normalized !== input.value) input.value = normalized
    state = normalized
    dirty = true
  })
  input.addEventListener('blur', () => {
    const normalized = normalizeNumberInput(input.value, field, true, field.emptyNumberValue)
    const changed = normalized !== input.value
    if (changed) {
      input.value = normalized
      state = normalized
    }
    commit(normalized, changed)
  })

  stepper.append(minus, input, plus)
  row.appendChild(stepper)
  wrapper.appendChild(row)
  return {
    element: wrapper,
    setDisabled(next: boolean): void {
      input.disabled = next
      minus.disabled = next
      plus.disabled = next
    },
    dispose,
  }
}

/**
 * 挂载「提示词」区（原版 `Xg({title: a("settingsV2.aiAssistant.promptDetails")})`
 * > `div.settings-v2-service-editor-content.settings-v2-ai-assistant-prompt-scope`
 * > `div.general-advanced-settings.border-none.settings-v2-ai-batch-card`
 * > `div.general-advanced-settings-content` > `Cs.Provider` > `E7`）。
 */
export function createAssistantPromptSection(
  options: AssistantPromptOptions,
): AssistantPromptHandle {
  const { labels, editable, service } = options
  const serviceBatch = isPlainObject(service?.aiBatch) ? service.aiBatch : undefined
  let disabled = options.disabled

  const section = document.createElement('section')
  section.className = 'settings-v2-catalog-drawer-section'
  const header = document.createElement('header')
  const titleWrap = document.createElement('span')
  const title = document.createElement('h3')
  title.textContent = labels.title
  titleWrap.appendChild(title)
  header.appendChild(titleWrap)
  section.appendChild(header)

  const scope = document.createElement('div')
  scope.className = 'settings-v2-service-editor-content settings-v2-ai-assistant-prompt-scope'
  const card = document.createElement('div')
  card.className = 'general-advanced-settings border-none settings-v2-ai-batch-card'
  const content = document.createElement('div')
  content.className = 'general-advanced-settings-content'
  const batch = document.createElement('div')
  batch.className = 'ai-batch-settings'
  const headerBox = document.createElement('div')
  headerBox.className = 'ai-batch-settings-header'
  const body = document.createElement('div')
  body.className = 'ai-batch-settings-body'
  batch.append(headerBox, body)
  content.appendChild(batch)
  card.appendChild(content)
  scope.appendChild(card)
  section.appendChild(scope)

  /* —— 头部：模式选择 + 模式说明（原版 `U`）—— */
  const modeRow = document.createElement('div')
  modeRow.className = 'flex justify-between items-center mt-5 mb-6'
  const modeLabel = document.createElement('label')
  modeLabel.className = 'text-16 mb-2'
  modeLabel.textContent = `${labels.mode}：`
  modeRow.appendChild(modeLabel)

  let picker: LanguagePickerHandle | null = null
  const modeHint = document.createElement('small')
  modeHint.className = 'my-2 ai-batch-settings-description'
  modeHint.style.display = 'block'
  modeHint.style.color = 'var(--muted-color)'
  headerBox.append(modeRow, modeHint)

  let controls: FieldControl[] = []

  /** 读取当前值并重建字段区（原版 `I`：`w === "recommended" ? … : …`）。 */
  const renderBody = (): void => {
    for (const control of controls) control.dispose()
    controls = []
    body.textContent = ''

    const assistant = options.getAssistant() as unknown as Record<string, unknown>
    const value = editable
      ? resolveEditableBatch(assistant)
      : resolveReadOnlyBatch(assistant, serviceBatch)
    const mode = normalizeBatchMode(value.mode) ?? 'custom'
    modeHint.textContent =
      mode === 'recommended' ? labels.modeHintRecommended : labels.modeHintCustom
    picker?.setValue(mode)

    // 原版 `Y(K) = o.editable ? s[K] || "" : s[K] || G[K] || ""`。
    const legacyValue = (key: string): string => {
      const own = assistant[key]
      if (own) return toText(own)
      if (editable) return ''
      const fallback = service?.[key]
      return fallback ? toText(fallback) : ''
    }
    // 原版 `M`：`inheritFromService` 时只看专家自己的 `itemsPerRequestLimit`。
    const maxItems = editable
      ? Object.hasOwn(value, 'itemsPerRequestLimit')
        ? (toPositiveInt(value.itemsPerRequestLimit) ?? 32)
        : undefined
      : (toPositiveInt(serviceBatch?.itemsPerRequestLimit) ??
        toPositiveInt(value.itemsPerRequestLimit) ??
        32)

    const specs: Array<{
      field: PromptField
      initial: string
      onChange: (next: string) => void
    }> = []

    if (mode === 'recommended') {
      const ownUserPrompt = value.userPrompt
      const legacyPrompt = legacyValue('prompt')
      specs.push(
        {
          field: {
            name: 'aiBatch.taskSystemPrompt',
            label: labels.taskSystemPrompt,
            description: labels.taskSystemPromptDescription,
            type: 'textarea',
            placeholder: 'aiBatch.taskSystemPrompt',
          },
          initial: toText(value.taskSystemPrompt ?? ''),
          onChange: (next) => options.onAiBatchChange({ taskSystemPrompt: next }),
        },
        {
          field: {
            name: 'aiBatch.userPrompt',
            label: labels.userPrompt,
            description: labels.userPromptDescription,
            type: 'textarea',
            placeholder: 'aiBatch.userPrompt',
          },
          // 原版：`n?.userPrompt?.trim() ? n.userPrompt : u?.trim() ? u : BP.default`。
          initial:
            typeof ownUserPrompt === 'string' && ownUserPrompt.trim()
              ? ownUserPrompt
              : legacyPrompt.trim()
                ? legacyPrompt
                : AI_BATCH_USER_PROMPT,
          onChange: (next) => options.onAiBatchChange({ userPrompt: next }),
        },
        {
          field: {
            name: 'aiBatch.itemsPerRequest',
            label: labels.itemsPerRequest,
            description: labels.itemsPerRequestDescription,
            type: 'number',
            placeholder: editable ? String(clampInt(undefined, 16, maxItems)) : '16',
            min: 1,
            max: maxItems,
            showRangeHint: true,
            emptyNumberValue: editable ? undefined : 16,
          },
          initial: String(clampInt(value.itemsPerRequest, 16, maxItems)),
          onChange: (next) =>
            options.onAiBatchChange({
              itemsPerRequest:
                editable && next === '' ? undefined : Number(clampInt(next, 16, maxItems)),
            }),
        },
      )
    } else {
      specs.push(
        {
          field: {
            name: 'systemPrompt',
            label: labels.systemPrompt,
            description: labels.systemPromptDescription,
            type: 'textarea',
            placeholder: labels.systemPromptPlaceholder,
          },
          initial: legacyValue('systemPrompt'),
          onChange: (next) => options.onLegacyChange('systemPrompt', next),
        },
        {
          field: {
            name: 'prompt',
            label: labels.prompt,
            description: labels.promptDescription,
            type: 'textarea',
            placeholder: 'prompt',
          },
          initial: legacyValue('prompt'),
          onChange: (next) => options.onLegacyChange('prompt', next),
        },
        {
          field: {
            name: 'multiplePrompt',
            label: labels.multiplePrompt,
            description: labels.multiplePromptDescription,
            type: 'textarea',
            placeholder: 'multiplePrompt',
          },
          initial: legacyValue('multiplePrompt'),
          onChange: (next) => options.onLegacyChange('multiplePrompt', next),
        },
        {
          field: {
            name: 'maxTextGroupLengthPerRequest',
            label: labels.maxTextGroupLengthPerRequest,
            description: labels.maxTextGroupLengthPerRequestDescription,
            type: 'number',
            placeholder: '4',
            min: 1,
          },
          // 原版 `value: p ?? 4`（`p = s.maxTextGroupLengthPerRequest`，**无**服务回退）。
          initial: String(assistant.maxTextGroupLengthPerRequest ?? 4),
          onChange: (next) =>
            options.onLegacyChange(
              'maxTextGroupLengthPerRequest',
              editable && next === '' ? undefined : Number(next),
            ),
        },
      )
    }

    for (const spec of specs) {
      const control = createFieldRow(spec.field, spec.initial, disabled, spec.onChange)
      controls.push(control)
      body.appendChild(control.element)
    }
  }

  picker = mountLanguagePicker(modeRow, {
    variant: 'options',
    items: [
      { value: 'recommended', label: labels.modeRecommended },
      { value: 'custom', label: labels.modeCustom },
    ],
    value: 'custom',
    searchPlaceholder: '',
    hideSearch: true,
    disabled,
    dropdownClassName: 'settings-v2-select-options',
    onChange: (next) => {
      if (disabled) return
      const resolved = normalizeBatchMode(next)
      if (!resolved) return
      options.onAiBatchChange({ mode: resolved })
      renderBody()
    },
  })

  renderBody()

  return {
    element: section,
    setDisabled(next: boolean): void {
      disabled = next
      picker?.setDisabled(next)
      for (const control of controls) control.setDisabled(next)
    },
    dispose(): void {
      for (const control of controls) control.dispose()
      controls = []
      picker?.destroy()
      section.remove()
    },
  }
}
