/**
 * 设置页（SPEC §4 / docs/delivery/DESIGN.md §7、§10）。
 *
 * 2026-11-07 补齐：原实现只是「只读目录表格 + 内存里的自定义提供商」，
 * 且 `createCustomProvider()` 用 `[{modelId:''}]` 做校验 → 必然失败并
 * return，**自定义提供商永远创建不了**；列表也从不持久化，刷新即丢。
 * 现按 SPEC §4 完整实现两个 Tab + AI 通用设置，全部经后台 ConfigStore
 * 持久化，并把 AI 设置接入翻译链路（`applyAiCommonSettings`）。
 *
 * 约束：本文件**不得 import 含 zod 的模块的运行时值**（DESIGN §11.2），
 * 只从 `catalog-data.ts` / `model-catalog.ts` / `response.ts` 取运行时值，
 * 其余一律 `import type`（编译期擦除，不进 bundle）。
 */

import {
  AI_ASSISTANT_IDS,
  BUILTIN_PROVIDER_CATALOG,
  type ApiProtocol,
  type ProviderCatalogEntry,
  type ProviderRegion,
} from '../../shared/providers/catalog-data.ts'
import {
  validateModelCatalog,
  type ModelCatalogItem,
} from '../../shared/providers/model-catalog.ts'
import { fail, type Response } from '../../shared/protocol/response.ts'
import { STORAGE_KEYS } from '../../shared/constants.ts'
import { LANGUAGES, languageLabel, orderLanguages } from '../../shared/languages.ts'
import { INTERFACE_LANGUAGES, isInterfaceLanguage } from '../../shared/interface-languages.ts'
import { normalizeLangCode } from '../../shared/lang.ts'
import { filterTargetLanguagesForService } from '../../shared/service-langs.ts'
import { readRecentLanguages, rememberRecentLanguage } from '../../shared/recent-languages.ts'
import {
  normalizeSpacingScale,
  themeVariables,
  type ThemeVariableDescriptor,
} from '../../shared/theme-variables.ts'
import { buildThemeCss, ensureContrast, themeCssDefaultFromText } from '../../shared/theme-css.ts'
import { defaultInjectCss } from '../../shared/default-inject-css.ts'
import { isFontSupported } from '../../shared/font-support.ts'
import { fontDisplayName } from '../../shared/translation-fonts.ts'
import {
  mountLanguagePicker,
  type LanguagePickerHandle,
  type LanguagePickerItem,
} from '../components/language-picker.ts'
import { createLanguagePatternEditor, type LanguagePattern } from './language-pattern-editor.ts'
import { createUrlListEditor } from './url-list-editor.ts'
import type { AiCommonSettings } from '../../shared/schema/ai-common-settings.ts'
import type { CustomProvider } from '../../shared/schema/custom-provider.ts'
import { applyI18n, loadUiLocale, t } from '../i18n.ts'

// 2026-11-18（v0.0.30）：在模块加载的最早时机禁用浏览器滚动恢复。
// 否则刷新 options 时 Chrome 会在 load 阶段恢复上次滚动位置（常停在翻译服务），
// 与 applyHashRoute 的定位竞态 ⇒ 用户看到「带 #general 却停在翻译服务」。
// 放在顶层（早于 DOMContentLoaded / init），保证 disable 早于 Chrome 恢复。
if (typeof history !== 'undefined' && 'scrollRestoration' in history) {
  try {
    history.scrollRestoration = 'manual'
  } catch {
    /* 忽略只读环境 */
  }
}

// 静态 HTML 文案按当前浏览器语言替换（保留中文 fallback，见 i18n.ts）。
applyI18n()

/** DOM 引用（元素缺失立即抛错，便于开发期发现 HTML/JS 不同步）。 */
function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id)
  if (!node) throw new Error(t('ui_688e24ab', id))
  return node as T
}

/** 向 background 发消息。 */
async function send<T>(message: unknown): Promise<Response<T>> {
  try {
    const response = (await chrome.runtime.sendMessage(message)) as Response<T>
    return response ?? fail('no_response', t('ui_ab8be259'))
  } catch (error) {
    return fail('send_failed', error instanceof Error ? error.message : String(error))
  }
}

/**
 * 按配置里的 `interfaceLanguage` 载入面板文案（原版等价物）。
 *
 * 原版证据：
 * - `background/KC.js:1692-1698` —— 未配置 `interfaceLanguage` 时取**浏览器界面语言**；
 * - `options/entry.js:204076` 附近 —— 面板文案语言由 `config.interfaceLanguage` 决定
 *   （原版拉自己的 `locales.json`；我们用 `_locales/<dir>/messages.json` 做同一件事）。
 *
 * ⚠️ 有意差异：manifest 级文案（扩展名称、右键菜单）由浏览器决定，改不了。
 */
async function applyConfiguredInterfaceLocale(): Promise<void> {
  const response = await send<{ value: Record<string, unknown> }>({
    type: 'config:get',
    payload: {},
  })
  if (!response.ok) return
  const locale = String(response.data.value.interfaceLanguage ?? '').trim()
  if (!locale || !isInterfaceLanguage(locale)) return
  if (locale === optionsInterfaceLanguage()) return
  if (await loadUiLocale(locale)) applyI18n(document)
}

/** 模型目录行。 */
interface ModelRow extends ModelCatalogItem {
  displayName?: string
  detail?: string
  /** 与 zod looseObject 推断的 `CustomProvider.models` 兼容。 */
  [key: string]: unknown
}

/** 内置提供商的用户覆盖配置（存在 userSettings 的 loose 字段里）。 */
interface BuiltinOverride {
  apiUrl?: string
  apiProtocol?: ApiProtocol
  region?: ProviderRegion
  models?: ModelRow[]
}
type BuiltinOverrides = Record<string, BuiltinOverride>

interface ProviderListData {
  providers: CustomProvider[]
  credentialIds: string[]
}
interface AiSettingsData {
  value: AiCommonSettings
  defaults: AiCommonSettings
}
interface FetchModelsData {
  models: string[]
  error?: string
}

// —— 会话状态 ——
let builtinOverrides: BuiltinOverrides = {}
let credentialIds: string[] = []
let customProviders: CustomProvider[] = []
let aiDefaults: AiCommonSettings | null = null
/** 正在编辑的自定义 Provider ID；null = 创建模式。 */
let editingId: string | null = null

// —— 通用 DOM ——
const statusEl = el<HTMLSpanElement>('save-status')
const bProvider = el<HTMLSelectElement>('b-provider')
const bKey = el<HTMLInputElement>('b-key')
const bUrl = el<HTMLInputElement>('b-url')
const bProtocol = el<HTMLSelectElement>('b-protocol')
const bRegion = el<HTMLSelectElement>('b-region')
const bRegionRow = el<HTMLDivElement>('b-region-row')
const bModels = el<HTMLTableSectionElement>('b-models')
const bError = el<HTMLDivElement>('b-error')
const bStatus = el<HTMLSpanElement>('b-status')
const bEnvHint = el<HTMLDivElement>('b-env-hint')
const bUrlHint = el<HTMLDivElement>('b-url-hint')
const bCredentialHint = el<HTMLDivElement>('b-credential-hint')
const bFetch = el<HTMLButtonElement>('b-fetch')
const bModelsHint = el<HTMLSpanElement>('b-models-hint')
const bTest = el<HTMLButtonElement>('b-test')

const cId = el<HTMLInputElement>('c-id')
const cName = el<HTMLInputElement>('c-name')
const cUrl = el<HTMLInputElement>('c-url')
const cProtocol = el<HTMLSelectElement>('c-protocol')
const cKey = el<HTMLInputElement>('c-key')
const cModels = el<HTMLTableSectionElement>('c-models')
const cError = el<HTMLDivElement>('c-error')
const cStatus = el<HTMLDivElement>('c-status')
const cSubmit = el<HTMLButtonElement>('c-submit')
const cRows = el<HTMLTableSectionElement>('c-rows')
const cEmpty = el<HTMLDivElement>('c-empty')

/** 当前选中的内置提供商。 */
function currentEntry(): ProviderCatalogEntry {
  const entry = BUILTIN_PROVIDER_CATALOG.find((p) => p.id === bProvider.value)
  return entry ?? BUILTIN_PROVIDER_CATALOG[0]
}

/** 渲染模型目录表格。 */
function renderModelRows(tbody: HTMLTableSectionElement, models: readonly ModelRow[]): void {
  tbody.textContent = ''
  for (const model of models) addModelRow(tbody, model)
  if (models.length === 0) {
    const tr = document.createElement('tr')
    const td = document.createElement('td')
    td.colSpan = 3
    td.className = 'empty'
    td.textContent = t('ui_4ddfc6c8')
    tr.appendChild(td)
    tbody.appendChild(tr)
  }
}

/** 追加一行模型编辑控件。 */
function addModelRow(tbody: HTMLTableSectionElement, model?: ModelRow): void {
  // 空目录的占位行先移除
  const placeholder = tbody.querySelector('.empty')
  if (placeholder) tbody.textContent = ''

  const tr = document.createElement('tr')

  const idTd = document.createElement('td')
  const idInput = document.createElement('input')
  idInput.type = 'text'
  idInput.className = 'model-id m-id'
  idInput.placeholder = t('ui_986874ac')
  idInput.setAttribute('aria-label', t('ui_2b7c96b2'))
  idInput.value = model?.modelId ?? ''
  idTd.appendChild(idInput)

  const nameTd = document.createElement('td')
  const nameInput = document.createElement('input')
  nameInput.type = 'text'
  nameInput.className = 'model-id m-name'
  nameInput.placeholder = t('ui_8e759b92')
  nameInput.setAttribute('aria-label', t('ui_75ae6a8a'))
  nameInput.value = model?.displayName ?? ''
  nameTd.appendChild(nameInput)

  const actionTd = document.createElement('td')
  const remove = document.createElement('button')
  remove.type = 'button'
  remove.className = 'danger small'
  remove.textContent = t('ui_3755f56f')
  remove.setAttribute('aria-label', t('ui_6beba5a3'))
  remove.addEventListener('click', () => {
    tr.remove()
    if (tbody.querySelectorAll('tr').length === 0) renderModelRows(tbody, [])
  })
  actionTd.appendChild(remove)

  tr.append(idTd, nameTd, actionTd)
  tbody.appendChild(tr)
}

/**
 * 收集模型目录。
 *
 * SPEC §4.1：模型 ID 不能为空，错误定位到具体条目；
 * SPEC §4.2：自定义 API 的目录**允许为空**。
 * ⇒ 完全空白行忽略；只填了显示名称的行报错。
 */
function collectModels(tbody: HTMLTableSectionElement): {
  models: ModelRow[]
  errors: string[]
  /** 缺模型 ID 的行（DOM 引用），供行级 aria-invalid 定位；不随 .empty 占位行错位。 */
  invalidRows: HTMLTableRowElement[]
} {
  const rows = Array.from(tbody.querySelectorAll('tr')).filter((tr) => !tr.querySelector('.empty'))
  const models: ModelRow[] = []
  const errors: string[] = []
  const invalidRows: HTMLTableRowElement[] = []
  rows.forEach((tr, index) => {
    const id = (tr.querySelector('.m-id') as HTMLInputElement | null)?.value.trim() ?? ''
    const name = (tr.querySelector('.m-name') as HTMLInputElement | null)?.value.trim() ?? ''
    if (!id && !name) return
    if (!id) {
      errors.push(t('ui_e0cf1adc', index + 1))
      invalidRows.push(tr)
      return
    }
    models.push(name ? { modelId: id, displayName: name } : { modelId: id })
  })
  // 再走一次规格校验器（保证错误文案与单测一致）
  const validation = validateModelCatalog(models)
  if (!validation.ok) errors.push(...validation.errors)
  return { models, errors, invalidRows }
}

/**
 * SPEC §4.1「错误定位到具体条目」：把校验结果落到 DOM 行上。
 *
 * 之前错误只拼成文本塞进 `#b-error` / `#c-error`（role=status aria-live），
 * 读屏用户能听到「模型 N 缺 ID」却无法从表格里定位是哪一行。这里给对应
 * `.m-id` 加 `aria-invalid="true"` + `aria-describedby` 指向播报容器，
 * 聚焦输入框时即可听到具体错误；修正后（或保存成功）统一清除。
 *
 * 传空数组即可做全量清除，避免残留上一次校验的标记。
 */
function markModelRowErrors(
  tbody: HTMLTableSectionElement,
  invalidRows: readonly HTMLTableRowElement[],
  errorId: string,
): void {
  const invalid = new Set<HTMLTableRowElement>(invalidRows)
  for (const tr of Array.from(tbody.querySelectorAll('tr'))) {
    const input = tr.querySelector<HTMLInputElement>('.m-id')
    if (!input) continue
    if (invalid.has(tr)) {
      input.setAttribute('aria-invalid', 'true')
      input.setAttribute('aria-describedby', errorId)
    } else {
      input.removeAttribute('aria-invalid')
      input.removeAttribute('aria-describedby')
    }
  }
}

/** 合并拉取到的模型（去重追加，不覆盖用户已填目录）。 */
function mergeFetchedModels(tbody: HTMLTableSectionElement, fetched: string[]): number {
  const { models } = collectModels(tbody)
  const existing = new Set(models.map((m) => m.modelId))
  const additions = fetched.filter((id) => !existing.has(id))
  renderModelRows(tbody, [...models, ...additions.map((modelId) => ({ modelId }))])
  return additions.length
}

/** 调用后台「获取可用模型」。失败时保留现有目录并给出明确提示。 */
async function fetchModels(
  tbody: HTMLTableSectionElement,
  errorEl: HTMLElement,
  params: {
    providerId?: string
    apiUrl: string
    apiProtocol: string
    apiKey?: string
    endpointPath?: string
  },
): Promise<void> {
  errorEl.textContent = ''
  const response = await send<FetchModelsData>({
    type: 'provider:fetch-models',
    payload: params,
  })
  if (!response.ok) {
    errorEl.textContent = response.error.message
    return
  }
  const { models, error } = response.data
  if (error) {
    // ⚠️ 失败时**不清空、不覆盖**用户已填写的模型目录
    errorEl.textContent = error
    return
  }
  const added = mergeFetchedModels(tbody, models)
  errorEl.textContent = ''
  errorEl.className = 'ok'
  errorEl.textContent = t('ui_f7534646', models.length, added)
  window.setTimeout(() => {
    errorEl.className = 'error'
    errorEl.textContent = ''
  }, 5000)
}

// —— Tab 一：第三方模型提供商 ——

function renderProviderOptions(): void {
  bProvider.textContent = ''
  for (const entry of BUILTIN_PROVIDER_CATALOG) {
    const option = document.createElement('option')
    option.value = entry.id
    option.textContent = entry.name
    bProvider.appendChild(option)
  }
}

/** 按当前选中项回填整个内置面板。 */
function loadBuiltinPanel(): void {
  const entry = currentEntry()
  const override = builtinOverrides[entry.id] ?? {}

  bUrl.value = override.apiUrl ?? entry.baseUrl
  bProtocol.textContent = ''
  for (const protocol of entry.supportedProtocols) {
    const option = document.createElement('option')
    option.value = protocol
    option.textContent = protocolLabel(protocol)
    bProtocol.appendChild(option)
  }
  bProtocol.value = override.apiProtocol ?? entry.defaultProtocol

  bRegionRow.style.display = entry.region ? '' : 'none'
  bRegion.value = override.region ?? entry.region ?? 'global'

  const models: ModelRow[] = override.models ?? entry.defaultModels.map((modelId) => ({ modelId }))
  renderModelRows(bModels, models)

  const hasCredential = credentialIds.includes(entry.id)
  bKey.value = ''
  bKey.placeholder = hasCredential ? t('ui_010f69ea') : entry.apiKeyEnvVar
  bEnvHint.textContent = hasCredential ? t('ui_41aab056') : t('ui_6f200b47', entry.apiKeyEnvVar)
  bCredentialHint.textContent = hasCredential ? t('ui_dfeb92a1') : ''
  bUrlHint.textContent = entry.endpointPath
    ? t('ui_070730ec', entry.baseUrl, entry.endpointPath)
    : t('ui_9e65274d', entry.baseUrl)
  bError.textContent = ''
  bStatus.textContent = ''
  updateFetchAvailability()
}

/** Anthropic Messages 无 /models 端点 → 按钮禁用并提示降级（DESIGN §10.0）。 */
function updateFetchAvailability(): void {
  const entry = currentEntry()
  const anthropic = bProtocol.value === 'anthropic-messages'
  const disabled = anthropic || !entry.supportsModelListing
  bFetch.disabled = disabled
  bFetch.title = anthropic
    ? t('ui_6fc597f1')
    : entry.supportsModelListing
      ? t('ui_d41662c1')
      : t('ui_0812df83')
  // 2026-11-13（用户反馈）：禁用原因此前只在 hover title 里，用户不知道
  // 按钮为什么是灰的。同步写进行内提示区，肉眼可见。
  if (disabled) bModelsHint.textContent = bFetch.title
  else if (
    bModelsHint.textContent === t('ui_6fc597f1') ||
    bModelsHint.textContent === t('ui_0812df83')
  )
    bModelsHint.textContent = ''
}

function protocolLabel(protocol: ApiProtocol): string {
  switch (protocol) {
    case 'openai-chat-completions':
      return 'OpenAI Chat Completions'
    case 'openai-responses':
      return 'OpenAI Responses'
    case 'anthropic-messages':
      return 'Anthropic Messages'
  }
}

/** 保存内置提供商配置 + 密钥。 */
async function saveBuiltin(): Promise<void> {
  bError.textContent = ''
  bStatus.textContent = ''
  markModelRowErrors(bModels, [], 'b-error')
  const entry = currentEntry()
  const { models, errors, invalidRows } = collectModels(bModels)
  if (errors.length > 0) {
    bError.textContent = errors.join('\n')
    markModelRowErrors(bModels, invalidRows, 'b-error')
    return
  }

  const override: BuiltinOverride = {
    apiUrl: bUrl.value.trim() || entry.baseUrl,
    apiProtocol: bProtocol.value as ApiProtocol,
    models,
  }
  if (entry.region) override.region = bRegion.value as ProviderRegion
  const next: BuiltinOverrides = { ...builtinOverrides, [entry.id]: override }

  const response = await send({
    type: 'config:set',
    payload: { patch: { builtinProviderOverrides: next } },
  })
  if (!response.ok) {
    bError.textContent = response.error.message
    return
  }
  builtinOverrides = next

  if (bKey.value.trim()) {
    const cred = await send({
      type: 'credential:set',
      payload: { providerId: entry.id, apiKey: bKey.value.trim() },
    })
    if (!cred.ok) {
      bError.textContent = cred.error.message
      return
    }
    if (!credentialIds.includes(entry.id)) credentialIds.push(entry.id)
    bKey.value = ''
  }
  bStatus.textContent = t('ui_cdfab96f')
  loadBuiltinPanel()
  bStatus.textContent = t('ui_cdfab96f')
}

/**
 * 用户验收路径：对指定服务发一条最小翻译请求，立即验证「配置真的可用」。
 * 走与整页翻译完全相同的后台解析链路（服务 → 凭据注入 → 限流 → 响应解析）。
 */
async function testService(serviceId: string, status: HTMLElement): Promise<void> {
  status.textContent = t('ui_49562bf1')
  status.classList.remove('error')
  const response = await send<{ sample: string }>({
    type: 'service:test',
    payload: { serviceId },
  })
  if (response.ok) {
    status.textContent = t('ui_8311c7af', response.data.sample)
  } else {
    status.textContent = response.error.message
    status.classList.add('error')
  }
}

/**
 * 翻译服务列表（2026-11-14 按原版 `options/entry.js` 的
 * `translation-service-list` 复刻）。
 *
 * 原版结构（entry.js:39492-39704 / 行组件 `ww` 39077-39207）：
 *   ┌ 分组标题（可折叠；空组显示「此分组中没有服务」）
 *   │  行 = [显示开关 checkbox] + [32px 服务图标] + [服务名] + [状态链接]
 *   └ 分组…
 * 分组固定 4 组（`Ka()` entry.js:5674-5704）：免费用户 / Pro 会员模型 /
 * Max 会员模型 / 自定义。
 *
 * 本项目的取舍（对齐 SPEC §3.2「不实现登录与会员」+ 用户反馈
 * 「我设置哪个模型，就把哪个放到列表了」）：
 *  - 只保留 **免费** 与 **自定义** 两组（无会员组）；
 *  - **只列用户实际配置过的服务**（有凭据 / 已创建），未配置的不占位；
 *  - 每行右侧状态链接：当前默认 / 设为默认 / 测试服务；
 *  - 点行进入该服务的**详情表单**（原版是右栏 `translation-service-setting`，
 *    我们用「第三方模型提供商 / 自定义模型 API」两个 Tab 承载，等价）。
 */
const svcList = el<HTMLDivElement>('svc-list')
const svcEmpty = el<HTMLDivElement>('svc-empty')
/** 当前默认服务 id（用于标记「当前默认」）。 */
let currentTranslationService = 'bing'

/** 服务列表一行。 */
interface ServiceRow {
  id: string
  name: string
  kind: 'builtin' | 'custom'
  configured: boolean
}

/**
 * 收集服务列表行。
 *
 * 2026-11-18 修复（用户反馈「配置了服务但配置页没列出来」）：此前只看
 * BUILTIN_PROVIDER_CATALOG + customProviders，漏掉免费引擎（google/bing），
 * 且 loadGeneral() 先于 loadCustomProviders() 跑 ⇒ 列表常空。
 * 改为优先用 services:list 缓存（与 #general 下拉**同一份**已配置服务，
 * 含免费引擎），保证「下拉能选到的，配置页也列得出」。缓存为空时回退旧逻辑。
 */
function collectServiceRows(): ServiceRow[] {
  if (configuredServices.length > 0) {
    const isCustom = (id: string) => customProviders.some((p) => p.providerId === id)
    return configuredServices.map((s) => ({
      id: s.id,
      name: s.name || s.id,
      kind: (isCustom(s.id) || s.group === 'custom' ? 'custom' : 'builtin') as 'builtin' | 'custom',
      configured: true,
    }))
  }
  const rows: ServiceRow[] = []
  for (const entry of BUILTIN_PROVIDER_CATALOG) {
    const configured = credentialIds.includes(entry.id) || Boolean(builtinOverrides[entry.id])
    if (!configured) continue
    rows.push({ id: entry.id, name: entry.name, kind: 'builtin', configured: true })
  }
  for (const provider of customProviders) {
    rows.push({
      id: provider.providerId,
      name: provider.displayName ?? provider.providerId,
      kind: 'custom',
      configured: true,
    })
  }
  return rows
}

/** 渲染服务列表（分组 + 行卡片，原版形态）。 */
function renderServiceList(currentService: string): void {
  const rows = collectServiceRows()
  svcList.textContent = ''
  svcEmpty.style.display = rows.length === 0 ? '' : 'none'

  // 分组：免费 / 自定义（原版的 pro / max 组因不实现会员而去掉）
  const groups: { key: 'builtin' | 'custom'; label: string }[] = [
    { key: 'builtin', label: t('ui_e767c73a') },
    { key: 'custom', label: t('ui_b61ef356') },
  ]

  for (const group of groups) {
    const list = rows.filter((row) => row.kind === group.key)
    if (list.length === 0) continue

    const section = document.createElement('section')
    section.className = 'svc-group'

    const heading = document.createElement('h4')
    heading.className = 'svc-group-title'
    heading.textContent = group.label
    section.appendChild(heading)

    const groupList = document.createElement('div')
    groupList.className = 'svc-group-list'

    for (const row of list) {
      const item = document.createElement('div')
      item.className = 'svc-item'
      item.dataset.configed = 'true'
      if (row.id === currentService) item.dataset.selected = 'true'

      // 状态点（2026-11-17：规格 §4.0 / UI-REPLICA §1.3.1 明文要求；
      // CSS 的 .svc-dot* 此前是死代码）。状态同时有文字（当前项/操作），
      // 不只靠颜色 —— WCAG 1.4.1。
      const dot = document.createElement('span')
      dot.className = `svc-dot ${row.id === currentService ? 'svc-dot-on' : 'svc-dot-off'}`
      dot.setAttribute('aria-hidden', 'true')
      item.appendChild(dot)

      // 服务名
      const name = document.createElement('span')
      name.className = 'svc-item-name'
      name.textContent = row.name
      item.appendChild(name)

      // 右侧状态 / 操作
      const actions = document.createElement('div')
      actions.className = 'svc-item-actions'

      if (row.id === currentService) {
        const current = document.createElement('span')
        current.className = 'svc-item-state'
        current.textContent = t('ui_a351bdf3')
        actions.appendChild(current)
      } else {
        const setDefault = document.createElement('button')
        setDefault.type = 'button'
        setDefault.className = 'link'
        setDefault.textContent = t('ui_536a009a')
        setDefault.addEventListener('click', () => void setDefaultService(row.id))
        actions.appendChild(setDefault)
      }

      const test = document.createElement('button')
      test.type = 'button'
      test.className = 'link'
      test.textContent = t('ui_eb3f7e30')
      test.addEventListener('click', () => void testService(row.id, svcStatus))

      // 编辑（DeepSeek 风格：点「编辑」进入第二态表单）
      const edit = document.createElement('button')
      edit.type = 'button'
      edit.className = 'link'
      edit.textContent = t('ui_a7f814c0')
      edit.addEventListener('click', () => openServiceEditor(row))

      // 删除（规格 §4.0 / §1.3.1：自定义服务行含「删除」；内置目录服务不可删除）。
      // 用户 2026-11-17 明确：删除入口**只在服务行**，不再在「自定义模型 API」
      // 表格里重复提供 —— 单一入口，避免两处维护同一动作。
      if (row.kind === 'custom') {
        const remove = document.createElement('button')
        remove.type = 'button'
        remove.className = 'link danger'
        remove.setAttribute('aria-label', t('ui_208885bd'))
        remove.textContent = t('ui_3755f56f')
        remove.addEventListener('click', () => void deleteCustom(row.id))
        actions.appendChild(remove)
      }

      actions.append(test, edit)
      item.appendChild(actions)
      groupList.appendChild(item)
    }

    section.appendChild(groupList)
    svcList.appendChild(section)
  }
}

const svcStatus = el<HTMLSpanElement>('svc-status')
/** 模型配置弹窗（原生 dialog，2026-11-18 由内嵌面板改为弹窗）。 */
const svcEditor = el<HTMLDialogElement>('svc-editor')
/** 打开模型配置弹窗（幂等）。
 *  原生 dialog 提供焦点管理/Esc 关闭/top-layer；showModal 而非 show。 */
function openServiceDialog(): void {
  // jsdom 等环境的 dialog 桩没有 showModal/open ⇒ 安全退化（仅真浏览器生效弹窗）。
  if (typeof svcEditor.showModal !== 'function') return
  if (!svcEditor.open) svcEditor.showModal()
}
const svcAddButton = el<HTMLButtonElement>('svc-add')

/**
 * 打开「编辑模型」表单（DeepSeek 第二步）。
 *
 * 内置目录提供商 ⇒ 切到「第三方模型提供商」Tab 并预选该提供商；
 * 自定义提供商 ⇒ 切到「自定义模型 API」Tab 并载入该提供商。
 */
function openServiceEditor(row: ServiceRow): void {
  openServiceDialog()
  if (row.kind === 'custom') {
    const provider = customProviders.find((p) => p.providerId === row.id)
    activateTab('pane-custom')
    if (provider) startEditCustom(provider)
    // 自定义提供商的 AI 通用设置（服务级）
    void loadAiSettingsFor(cAiFields, row.id)
  } else {
    activateTab('pane-catalog')
    const select = el<HTMLSelectElement>('b-provider')
    if ([...select.options].some((o) => o.value === row.id)) {
      select.value = row.id
      loadBuiltinPanel()
    }
    // 内置目录提供商的 AI 通用设置（服务级）
    void loadAiSettingsFor(aFields, row.id)
  }
  // dialog 在 top-layer，无需滚动定位（原内嵌面板才需要 scrollIntoView）。
}

/** 把某个服务设为默认（写入 `settings.translationService`）。 */
async function setDefaultService(serviceId: string): Promise<void> {
  const response = await send({
    type: 'config:set',
    payload: { patch: { translationService: serviceId } },
  })
  if (!response.ok) {
    svcStatus.textContent = response.error.message
    return
  }
  svcStatus.textContent = t('ui_cdfab96f')
  await loadGeneral()
}

// —— Tab 二：自定义模型 API ——
function renderCustomList(): void {
  cRows.textContent = ''
  cEmpty.style.display = customProviders.length === 0 ? '' : 'none'
  for (const provider of customProviders) {
    const tr = document.createElement('tr')
    const values = [
      provider.providerId,
      provider.displayName ?? '—',
      provider.apiUrl,
      protocolLabel(provider.apiProtocol),
      String(provider.models?.length ?? 0),
    ]
    for (const value of values) {
      const td = document.createElement('td')
      td.textContent = value
      tr.appendChild(td)
    }
    const actionTd = document.createElement('td')

    const edit = document.createElement('button')
    edit.type = 'button'
    edit.className = 'small'
    edit.setAttribute('aria-label', t('ui_03f28cda'))
    edit.textContent = t('ui_a7f814c0')
    edit.addEventListener('click', () => startEditCustom(provider))

    // 原版每个服务卡片带「验证服务」按钮（options/entry.js 的 `verifyService`）。
    // 这里对**已保存**的提供商逐个提供测试入口（用已存凭据，无需重填表单）。
    const test = document.createElement('button')
    test.type = 'button'
    test.className = 'small'
    test.setAttribute('aria-label', t('ui_eb3f7e30'))
    test.textContent = t('ui_eb3f7e30')
    test.addEventListener('click', () => void testService(provider.providerId, cStatus))

    // 2026-11-17：删除按钮已移到「翻译服务」分区的服务行（规格 §4.0 /
    // 用户明确单一入口），此表格不再重复提供删除，避免两处维护同一动作。
    actionTd.append(edit, document.createTextNode(' '), test)
    tr.appendChild(actionTd)
    cRows.appendChild(tr)
  }
}

/** 清空自定义表单并回到创建模式。 */
function resetCustomForm(): void {
  editingId = null
  cId.value = ''
  cId.disabled = false
  cName.value = ''
  cUrl.value = ''
  cProtocol.value = 'openai-chat-completions'
  cKey.value = ''
  renderModelRows(cModels, [])
  cError.textContent = ''
  cStatus.textContent = ''
  cSubmit.textContent = t('ui_432be91b')
}

/** 把已有记录填回表单，进入编辑模式。 */
function startEditCustom(provider: CustomProvider): void {
  editingId = provider.providerId
  cId.value = provider.providerId
  cName.value = provider.displayName ?? ''
  cUrl.value = provider.apiUrl
  cProtocol.value = provider.apiProtocol
  cKey.value = ''
  cKey.placeholder = t('ui_5e564276')
  renderModelRows(cModels, (provider.models ?? []) as ModelRow[])
  cError.textContent = ''
  cStatus.textContent = ''
  cSubmit.textContent = t('ui_60b4ae90')
  // 切到自定义 Tab，确保用户能看到表单
  activateTab('pane-custom')
  // ⚠️ 能力检测：jsdom 等无 `scrollIntoView` 的环境（单测）会抛错。
  if (typeof cId.scrollIntoView === 'function') {
    cId.scrollIntoView({ block: 'nearest' })
  }
}

/** 删除自定义提供商（同时删凭据，由后台处理）。 */
async function deleteCustom(providerId: string): Promise<void> {
  const response = await send<{ providers: CustomProvider[] }>({
    type: 'provider:delete',
    payload: { providerId },
  })
  if (!response.ok) {
    cError.textContent = response.error.message
    return
  }
  customProviders = Array.isArray(response.data.providers) ? response.data.providers : []
  credentialIds = credentialIds.filter((id) => id !== providerId)
  if (editingId === providerId) resetCustomForm()
  renderCustomList()
  await refreshServiceList() // 删除后刷新服务列表，移除已删服务
  cStatus.textContent = t('ui_7aa1097c', providerId)
}

/** 创建 / 更新自定义提供商。返回是否成功（供「测试服务」串联调用）。 */
async function submitCustom(): Promise<boolean> {
  cError.textContent = ''
  cStatus.textContent = ''
  markModelRowErrors(cModels, [], 'c-error')

  const providerId = cId.value.trim()
  if (!/^[a-z][a-z0-9-]*$/.test(providerId)) {
    cError.textContent = t('ui_83e68c46')
    return false
  }
  const apiUrl = cUrl.value.trim()
  if (!/^https?:\/\//.test(apiUrl)) {
    cError.textContent = t('ui_4f77c3b0')
    return false
  }
  const { models, errors, invalidRows } = collectModels(cModels)
  if (errors.length > 0) {
    cError.textContent = errors.join('\n')
    markModelRowErrors(cModels, invalidRows, 'c-error')
    return false
  }

  // ⚠️ 修复：旧实现用 `[{modelId:''}]` 做校验，必然失败并 return。
  // 规格允许目录为空（SPEC §4.2），这里直接用实际收集到的 models。
  const provider: CustomProvider = {
    providerId,
    // 用户反馈：新增模型时显示名称不要留空 —— 默认与模型 ID 一致。
    displayName: cName.value.trim() || providerId,
    apiUrl,
    apiProtocol: cProtocol.value as ApiProtocol,
    models,
  }

  const isEdit = editingId !== null
  const response = await send<{ providers: CustomProvider[] }>({
    type: isEdit ? 'provider:update' : 'provider:create',
    payload: isEdit ? { providerId: editingId, provider } : { provider },
  })
  if (!response.ok) {
    cError.textContent = response.error.message
    return false
  }
  customProviders = Array.isArray(response.data.providers) ? response.data.providers : []

  if (cKey.value.trim()) {
    const cred = await send({
      type: 'credential:set',
      payload: { providerId, apiKey: cKey.value.trim() },
    })
    if (!cred.ok) {
      cError.textContent = cred.error.message
      return false
    }
    if (!credentialIds.includes(providerId)) credentialIds.push(providerId)
  }

  cKey.placeholder = ''
  resetCustomForm()
  renderCustomList()
  await refreshServiceList() // 新建/编辑后刷新服务列表（含新服务的显示名）
  cStatus.textContent = isEdit ? t('ui_b05cbba3', providerId) : t('ui_08f4f39e', providerId)
  return true
}

// —— AI 翻译通用设置（SPEC §4.5） ——

/**
 * AI 翻译通用设置的字段集合（2026-11-14 服务级改造）。
 *
 * 原版把 AI 通用字段挂在**服务名下** ⇒ 每个模型各一份（随模型配置展示）。
 * 本项目有两处模型编辑表单，故有**两套** DOM：
 *  - `builtin`：`a-*`（第三方模型提供商 Tab）
 *  - `custom`：`cai-*`（自定义模型 API Tab）
 */
interface AiFields {
  context: HTMLInputElement
  assistant: HTMLSelectElement
  rate: HTMLInputElement
  rich: HTMLInputElement
  batchMode: HTMLSelectElement
  batchSize: HTMLInputElement
  system: HTMLTextAreaElement
  user: HTMLTextAreaElement
}

/** 取某套 AI 设置字段（按 id 前缀）。 */
function aiFields(prefix: 'a-' | 'cai-'): AiFields {
  return {
    context: el<HTMLInputElement>(`${prefix}context`),
    assistant: el<HTMLSelectElement>(`${prefix}assistant`),
    rate: el<HTMLInputElement>(`${prefix}rate`),
    rich: el<HTMLInputElement>(`${prefix}rich`),
    batchMode: el<HTMLSelectElement>(`${prefix}batch-mode`),
    batchSize: el<HTMLInputElement>(`${prefix}batch-size`),
    system: el<HTMLTextAreaElement>(`${prefix}system`),
    user: el<HTMLTextAreaElement>(`${prefix}user`),
  }
}

/** 内置模型 Tab 的 AI 设置字段。 */
const aFields = aiFields('a-')
/** 自定义模型 Tab 的 AI 设置字段。 */
const cAiFields = aiFields('cai-')
/** 自定义模型 Tab 的 AI 设置状态提示元素。 */
const cAiStatus = el<HTMLSpanElement>('cai-status')

const aStatus = el<HTMLSpanElement>('a-status')

/** 把 limit/interval 换算成「每秒请求数」展示值。 */
function toRate(settings: AiCommonSettings): number {
  const interval = settings.interval || 1250
  return Math.round((settings.limit / (interval / 1000)) * 10) / 10
}

/** 把 UI 的每秒请求数换算回 limit（interval 保持原值）。 */
function fromRate(rate: number, interval: number): number {
  return Math.max(1, Math.round((rate * interval) / 1000))
}

function renderAssistantOptions(): void {
  // 2026-11-17：两个 Tab 的 AI 专家下拉都要填充（此前只填 a-assistant，
  // cai-assistant 永远是空下拉 —— 用户看到空白控件）。
  for (const select of [aFields.assistant, cAiFields.assistant]) {
    select.textContent = ''
    for (const id of AI_ASSISTANT_IDS) {
      const option = document.createElement('option')
      option.value = id
      option.textContent = id === 'common' ? t('ui_8c44ee6a') : id
      select.appendChild(option)
    }
  }
}

function fillAiForm(fields: AiFields, settings: AiCommonSettings): void {
  fields.context.checked = settings.enableAiContext
  fields.assistant.value = settings.assistantId
  fields.rate.value = String(toRate(settings))
  fields.rich.checked = settings.enableRichTranslate
  // 对齐原版有效默认：未显式选模式时显示「增强」（recommended）
  fields.batchMode.value = settings.aiBatch?.mode ?? 'recommended'
  fields.batchSize.value = String(settings.maxTextGroupLengthPerRequest)
  // ⚠️ 原版 options 的「系统提示词」字段就是 `aiBatch.taskSystemPrompt`
  // （原版 options.js 的 `Ez = { name: "aiBatch.taskSystemPrompt", labelKey:
  // "field.systemPrompt" }`），「批量用户提示词」就是 `aiBatch.userPrompt`
  // —— AI 批量请求实际用的也是这两个（原版 `_translate()`：
  // `g = this.aiBatchTaskSystemPrompt`）。
  // ⇒ 显示与保存都走 `aiBatch.*`；服务级 `systemPrompt` / `userPrompt` 仅作兼容回退。
  fields.system.value = settings.aiBatch?.taskSystemPrompt ?? settings.systemPrompt
  fields.user.value = settings.aiBatch?.userPrompt ?? settings.userPrompt
}

/**
 * 读取某套 AI 设置字段（**服务级**，2026-11-14）。
 *
 * @param fields 要填充的字段集合（内置 `a-*` / 自定义 `cai-*`）
 * @param serviceId 服务 id（空 ⇒ 用全局值）
 */
async function loadAiSettingsFor(fields: AiFields, serviceId: string): Promise<void> {
  // 代次保护：只有**最新一次**请求的回填才生效。
  // ⚠️ 否则会出现竞态 —— 用户改完表单后，先前发起的回填才返回，把用户的
  // 输入冲成默认值（2026-11-14 E2E 实测：限流值改 3.2 被冲回 5.6）。
  const seq = ++aiLoadSeq
  const response = await send<AiSettingsData>({
    type: 'service-ai-settings:get',
    payload: { serviceId },
  })
  if (!response.ok) return
  if (seq !== aiLoadSeq) return
  const value = response.data.value ?? {}
  aiDefaults = response.data.defaults ?? {}
  currentAiInterval = value.interval ?? 1250
  currentAiBatch = value.aiBatch ?? {}
  fillAiForm(fields, value)
}

/** AI 设置回填代次（防止过期回填覆盖用户输入）。 */
let aiLoadSeq = 0

/** 读取全局（迁移兼容回退用）。 */
async function loadAiSettings(): Promise<void> {
  const response = await send<AiSettingsData>({
    type: 'ai-settings:get',
    payload: {},
  })
  if (!response.ok) {
    aStatus.textContent = response.error.message
    return
  }
  const value = response.data.value ?? {}
  aiDefaults = response.data.defaults ?? {}
  currentAiInterval = value.interval ?? 1250
  currentAiBatch = value.aiBatch ?? {}
  fillAiForm(aFields, value)
}

/**
 * 保存某套 AI 设置（**服务级**，2026-11-14）。
 *
 * @param fields 要保存的字段集合
 * @param serviceId 目标服务 id
 * @param statusEl 状态提示元素
 */
async function saveAiSettingsFor(
  fields: AiFields,
  serviceId: string,
  statusEl: HTMLElement,
): Promise<void> {
  if (!serviceId) {
    statusEl.textContent = t('ui_c018e24b')
    return
  }
  const response = await send({
    type: 'service-ai-settings:set',
    payload: {
      serviceId,
      patch: {
        enableAiContext: fields.context.checked,
        assistantId: fields.assistant.value,
        // interval 沿用原值，只把「每秒请求数」换算回 limit
        limit: fromRate(Number(fields.rate.value) || 5.6, currentAiInterval),
        enableRichTranslate: fields.rich.checked,
        aiBatch: {
          ...(currentAiBatch ?? {}),
          mode: fields.batchMode.value,
          // 原版「系统提示词」= `aiBatch.taskSystemPrompt`、「用户提示词」=
          // `aiBatch.userPrompt`（这两个才是批量请求实际使用的字段）。
          taskSystemPrompt: fields.system.value,
          userPrompt: fields.user.value,
        },
        // 原版出厂每批条数 8
        maxTextGroupLengthPerRequest: Number(fields.batchSize.value) || 8,
        systemPrompt: fields.system.value,
        userPrompt: fields.user.value,
      },
    },
  })
  statusEl.textContent = response.ok ? t('ui_cdfab96f') : response.error.message
}

/** 保存内置模型的 AI 设置。 */
async function saveAiSettings(): Promise<void> {
  await saveAiSettingsFor(aFields, bProvider.value, aStatus)
}

/** 保存自定义模型的 AI 设置。 */
async function saveCustomAiSettings(): Promise<void> {
  await saveAiSettingsFor(cAiFields, cId.value.trim(), cAiStatus)
}

/** 保存时需要保留的 interval / aiBatch 细节（从后台读回）。 */
let currentAiInterval = 1250
let currentAiBatch: AiCommonSettings['aiBatch'] | null = null

/**
 * 恢复某套 AI 设置为出厂默认（**服务级**，与 `saveAiSettingsFor()` 对偶）。
 *
 * ⚠️ 2026-11-16 修正：此前两处 bug ——
 * ① 自定义模型 Tab 的 `cai-restore` 按钮**没有任何事件绑定**（空壳）；
 * ② 内置模型 Tab 的 `a-restore` 写的是**全局** `ai-settings:set`，
 *    而保存走服务级 `service-ai-settings:set` ⇒ 恢复的和保存的不是同一份。
 * ⇒ 统一改为按服务写入，与保存路径对称。
 */
async function restoreAiDefaultsFor(
  fields: AiFields,
  serviceId: string,
  statusEl: HTMLElement,
): Promise<void> {
  if (!serviceId) {
    statusEl.textContent = t('ui_c018e24b')
    return
  }
  const defaults = aiDefaults
  if (!defaults) return
  currentAiInterval = defaults.interval
  currentAiBatch = defaults.aiBatch
  fillAiForm(fields, defaults)
  const response = await send({
    type: 'service-ai-settings:set',
    payload: { serviceId, patch: defaults },
  })
  statusEl.textContent = response.ok ? t('ui_4c82d899') : response.error.message
}

/** 恢复内置模型 AI 设置为出厂默认。 */
async function restoreAiDefaults(): Promise<void> {
  await restoreAiDefaultsFor(aFields, bProvider.value, aStatus)
}

/** 恢复自定义模型 AI 设置为出厂默认。 */
async function restoreCustomAiDefaults(): Promise<void> {
  await restoreAiDefaultsFor(cAiFields, cId.value.trim(), cAiStatus)
}

// —— 通用设置 ——

const sTarget = el<HTMLDivElement>('s-target')
/**
 * 界面语言选择器挂载点（原版 `INe({config})`，`options/entry.js:36425-36500`：
 * `div.options-lang-select-container > button.select.options-lang-select-trigger`
 * + `.options-language-dropdown`）。
 */
const sInterfaceLanguage = el<HTMLDivElement>('s-interface-language')
/**
 * 「最近使用的语言」（原版 `RE()`/`Xl()` 的 `d` 段 —— 见
 * `src/shared/languages.ts::orderLanguages`）。
 *
 * 原版设置页读一次（`ml("target")`，`options/entry.js:36953`），选中目标语言时
 * 写一次（`Es(T, "target")`，`:36966`）。存储键见 `src/shared/recent-languages.ts`。
 * 界面语言同理（`Es(interfaceLanguage, "interface")`）。
 */
const recentLanguages: { target: string[]; interface: string[] } = { target: [], interface: [] }
/**
 * 目标语言选择器（原版 `RNe()`，`options-entry-auto/entry.js:36945`）——
 * **可搜索自定义下拉**（不是原生 `<select>`）：
 * 触发器 `<button class="select options-lang-select-trigger">` 内含
 * `<span class="options-lang-select-text">`，面板 `.options-language-dropdown`。
 *
 * 原版选中即写配置（`f(T[0])`，`:36966` 同段）⇒ 这里选中后重填列表（最近使用排序）
 * 并落盘。
 *
 * 2026-11-25（F-078）：改由 `setupLanguagePickers()` 在 `init()` 里创建 ——
 * 面板文案语言由 `config.interfaceLanguage` 决定（原版 `background/KC.js:1692-1698`），
 * 必须先载入 locale 覆盖表再建，否则 placeholder / aria-label 会是旧语言。
 */
let targetPicker: LanguagePickerHandle
/**
 * 界面语言选择器（原版 `INe({config})`，`options/entry.js:36425-36500`）。
 * 选项表 = 原版 `wv`（`options/OM.js`，22 项）；排序 = 原版
 * `Xl(wv, 3, config.interfaceLanguage, recent, { priorityLanguages: ["en", interfaceLanguage], recentLanguageLimit: 5 })`。
 */
let interfacePicker: LanguagePickerHandle

function setupLanguagePickers(): void {
  targetPicker = mountLanguagePicker(sTarget, {
    variant: 'options',
    items: [],
    value: 'zh-CN',
    searchPlaceholder: t('ui_4b7e91c3'),
    ariaLabel: t('ui_e686eb75'),
    onChange: (value) => {
      void (async () => {
        recentLanguages.target = await rememberRecentLanguage('target', value)
        fillTargetLanguages(value, sService.value)
        await saveGeneral()
      })()
    },
  })
  interfacePicker = mountLanguagePicker(sInterfaceLanguage, {
    variant: 'options',
    items: [],
    value: optionsInterfaceLanguage(),
    searchPlaceholder: t('ui_4b7e91c3'),
    ariaLabel: t('ui_5b8c7d21'),
    onChange: (value) => {
      void (async () => {
        recentLanguages.interface = await rememberRecentLanguage('interface', value)
        fillInterfaceLanguages(value)
        await saveGeneral()
        // 2026-11-25（F-078）：切换界面语言 ⇒ 载入新 locale 的文案并整页重载。
        // 原版是原地重渲染整个面板（`options/entry.js:204076` 附近重新取
        // `locales.json` 再渲染）；我们页面里还有 80+ 处动态 `t('ui_…')`，
        // 整页重载可保证全部文案一致（终态与原版一致）。
        if (await loadUiLocale(value)) {
          applyI18n(document)
          if (typeof location !== 'undefined') location.reload()
        }
      })()
    },
  })
}
const sService = el<HTMLSelectElement>('s-service')
const sMode = el<HTMLSelectElement>('s-mode')
const sPosition = el<HTMLSelectElement>('s-position')
const sArea = el<HTMLSelectElement>('s-area')
const sSameLang = el<HTMLInputElement>('s-same-lang')
const sAiTranslated = el<HTMLInputElement>('s-ai-translated')

/**
 * 填充 #general 的「翻译服务」下拉（规格 §1.4，原版 entry.js:35152-35362）。
 *
 * 数据源是 services:list —— 与 popup 服务下拉、§1.3 服务列表**同一份**
 * 「已配置的服务」（免费引擎 + 内置目录/AI 服务 + 自定义提供商）。
 * 这样 #general 的下拉只负责「引用/选择用哪个服务」，配置入口在 §1.3，
 * 二者分工明确；选中值写入 settings.translationService，与「设为默认」等价。
 */
/**
 * 追加「更多翻译服务」选项（对齐原版 Zd() entry.js:35268 的 `more`：
 * 文案 t_1("moreTranslationServices")="更多翻译服务"，选中跳 #services）。
 * 这是**平级跳转**到「翻译服务」菜单项，不是上下级配置关系。
 */
function appendMoreOption(): void {
  const more = document.createElement('option')
  more.value = '__more__'
  more.textContent = t('ui_c3d4e5f6')
  sService.appendChild(more)
}

/** services:list 的缓存（与下拉、配置页服务列表共用同一份「已配置服务」）。 */
let configuredServices: { id: string; name: string; group?: 'free' | 'pro' | 'custom' }[] = []

/**
 * 刷新服务列表缓存并重渲染（创建/删除服务后调用）。
 * 此前只在 init 拉一次 ⇒ 新建的服务配置了却不在列表显示（用户反馈 #1）。
 */
async function refreshServiceList(): Promise<void> {
  const response = await send<{
    services: { id: string; name: string; group?: 'free' | 'pro' | 'custom' }[]
  }>({ type: 'services:list', payload: { includeHidden: true } })
  if (response.ok && Array.isArray(response.data.services)) {
    configuredServices = response.data.services
  }
  renderServiceList(currentTranslationService)
}

async function fillServiceSelect(current: string): Promise<void> {
  const response = await send<{
    services: { id: string; name: string; group?: 'free' | 'pro' | 'custom' }[]
  }>({ type: 'services:list', payload: { includeHidden: true } })
  if (response.ok && Array.isArray(response.data.services)) {
    configuredServices = response.data.services
  }
  if (!response.ok || !response.data.services?.length) {
    // 无服务时至少保留当前值，避免下拉空白导致保存时丢失配置
    sService.textContent = ''
    const fallback = document.createElement('option')
    fallback.value = current || 'bing'
    fallback.textContent = current || 'bing'
    sService.appendChild(fallback)
    appendMoreOption()
    return
  }
  sService.textContent = ''
  const groups: { key: string; label: string }[] = [
    { key: 'free', label: t('ui_e767c73a') },
    { key: 'pro', label: t('ui_a7836c9c') },
    { key: 'custom', label: t('ui_b61ef356') },
  ]
  const byGroup = new Map<string, { id: string; name: string }[]>()
  for (const service of response.data.services) {
    const key = service.group ?? 'free'
    const list = byGroup.get(key) ?? []
    list.push(service)
    byGroup.set(key, list)
  }
  for (const group of groups) {
    const list = byGroup.get(group.key)
    if (!list?.length) continue
    const optgroup = document.createElement('optgroup')
    optgroup.label = group.label
    for (const service of list) {
      const option = document.createElement('option')
      option.value = service.id
      option.textContent = service.name || service.id
      optgroup.appendChild(option)
    }
    sService.appendChild(optgroup)
  }
  // 回选当前默认服务；若它已不在列表（如凭据被删）则保留当前值作为首项
  if (response.data.services.some((s) => s.id === current)) {
    sService.value = current
  } else if (current) {
    const extra = document.createElement('option')
    extra.value = current
    extra.textContent = current
    sService.insertBefore(extra, sService.firstChild)
    sService.value = current
  }
  appendMoreOption()
}

/**
 * 下拉 change：选中「更多翻译服务」⇒ 平级跳转到 #services（对齐原版
 * `location.href.replace(/#.+/,"#services")`，本项目用导航点击复用滚动+高亮）。
 * 关键：无论走哪条路径，都必须先把下拉从哨兵值恢复回当前服务 —— 否则
 * 用户随后点「保存通用设置」会把 '__more__' 写进 translationService（曾犯此错）。
 */
function onServiceSelectChange(): void {
  if (sService.value === '__more__') {
    sService.value = currentTranslationService || 'bing'
    const nav = document.querySelector<HTMLElement>('.nav-item[data-nav="services"]')
    if (nav) {
      nav.click()
    } else if (typeof location !== 'undefined') {
      location.hash = '#services'
    }
    return
  }
  // 2026-11-24（D-028 部分对齐）：换服务后目标语言下拉要按新服务重新过滤。
  fillTargetLanguages(targetPicker.getValue(), sService.value)
}

/**
 * 界面语言（原版 `interfaceLanguage`：未配置时取浏览器界面语言，
 * `content_main/mK_2.js:226-229` `getBrowserInterfaceLanguage()`）。
 */
function optionsInterfaceLanguage(): string {
  try {
    return chrome.i18n.getUILanguage() || 'zh-CN'
  } catch {
    return 'zh-CN'
  }
}

/**
 * 「总是翻译的语言 / 永不翻译的语言」两块编辑器（v0.0.53）。
 *
 * 原版：`N4()`（options/entry.js:33060）+ 写入语义 `Aae()`（:37332）。
 * 见 `src/ui/options/language-pattern-editor.ts` 的取证注释。
 */
const langPatternEditor = createLanguagePatternEditor({
  matchesList: el<HTMLDivElement>('always-lang-list'),
  excludeList: el<HTMLDivElement>('never-lang-list'),
  matchesButton: el<HTMLButtonElement>('always-lang-edit'),
  excludeButton: el<HTMLButtonElement>('never-lang-edit'),
  interfaceLanguage: optionsInterfaceLanguage,
  closeLabel: t('ui_6c14bd7f'),
  searchPlaceholder: t('ui_9c40281e'),
  onChange: (pattern) => {
    void (async () => {
      const response = await send({
        type: 'config:set',
        payload: {
          patch: {
            translationLanguagePattern: {
              matches: pattern.matches,
              excludeMatches: pattern.excludeMatches,
            },
          },
        },
      })
      statusEl.textContent = response.ok ? t('ui_cdfab96f') : response.error.message
    })()
  },
})

/** 从配置回填两个语言列表（出厂两个数组都是空 ⇒ 不显示任何 chip）。 */
function fillLangPatterns(settings: Record<string, unknown>): void {
  const raw = settings.translationLanguagePattern
  const pattern: LanguagePattern = { matches: [], excludeMatches: [] }
  if (raw && typeof raw === 'object') {
    const record = raw as Record<string, unknown>
    if (Array.isArray(record.matches)) {
      pattern.matches = record.matches.filter((item): item is string => typeof item === 'string')
    }
    if (Array.isArray(record.excludeMatches)) {
      pattern.excludeMatches = record.excludeMatches.filter(
        (item): item is string => typeof item === 'string',
      )
    }
  }
  langPatternEditor.setValue(pattern)
}

/**
 * 网址类三块（v0.0.62）：禁用的网站 / 总是翻译的网站 / 从不翻译的网站。
 *
 * 原版：`FNe()`（options/entry.js:37121，写 `userBlockUrls`）、
 * `UNe()`（:37171，写 `translationUrlPattern.matches`）、
 * `jNe()`（:37263，写 `translationUrlPattern.excludeMatches`）。
 * 写入语义：加进「总是翻译」时把**同一条**从「从不翻译」剔除，反之亦然
 * （原版 `br()` / `Wn()`）。
 */
let urlPatternLists: { matches: string[]; excludeMatches: string[] } = {
  matches: [],
  excludeMatches: [],
}

function toStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string')
}

async function patchConfig(patch: Record<string, unknown>): Promise<void> {
  const response = await send({ type: 'config:set', payload: { patch } })
  statusEl.textContent = response.ok ? t('ui_cdfab96f') : response.error.message
}

const disabledSitesEditor = createUrlListEditor({
  list: el<HTMLDivElement>('disabled-sites-list'),
  input: el<HTMLInputElement>('disabled-sites-input'),
  addButton: el<HTMLButtonElement>('disabled-sites-add'),
  closeLabel: t('ui_6c14bd7f'),
  onChange: (urls) => {
    void patchConfig({ userBlockUrls: urls })
  },
})

const alwaysSitesEditor = createUrlListEditor({
  list: el<HTMLDivElement>('always-sites-list'),
  input: el<HTMLInputElement>('always-sites-input'),
  addButton: el<HTMLButtonElement>('always-sites-add'),
  closeLabel: t('ui_6c14bd7f'),
  onChange: (urls) => {
    // 原版 `UNe()`：加进 `matches` 的同时从 `excludeMatches` 剔除同一条。
    urlPatternLists = {
      matches: urls,
      excludeMatches: urlPatternLists.excludeMatches.filter((url) => !urls.includes(url)),
    }
    void patchConfig({ translationUrlPattern: urlPatternLists })
  },
})

const neverSitesEditor = createUrlListEditor({
  list: el<HTMLDivElement>('never-sites-list'),
  input: el<HTMLInputElement>('never-sites-input'),
  addButton: el<HTMLButtonElement>('never-sites-add'),
  closeLabel: t('ui_6c14bd7f'),
  onChange: (urls) => {
    // 原版 `jNe()`：加进 `excludeMatches` 的同时从 `matches` 剔除同一条。
    urlPatternLists = {
      matches: urlPatternLists.matches.filter((url) => !urls.includes(url)),
      excludeMatches: urls,
    }
    void patchConfig({ translationUrlPattern: urlPatternLists })
  },
})

/** 从配置回填网址类三块。 */
function fillUrlLists(settings: Record<string, unknown>): void {
  const raw = settings.translationUrlPattern
  const record = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  urlPatternLists = {
    matches: toStringList(record.matches),
    excludeMatches: toStringList(record.excludeMatches),
  }
  alwaysSitesEditor.setValue(urlPatternLists.matches)
  neverSitesEditor.setValue(urlPatternLists.excludeMatches)
  disabledSitesEditor.setValue(toStringList(settings.userBlockUrls))
}

/**
 * 填充目标语言下拉（原版 defaultCase entry.js:36945：`RNe()` —— **可搜索自定义下拉**，
 * 触发器 `<button class="select options-lang-select-trigger">` + 下拉
 * `.options-language-dropdown`，选项内容 `div.options-lang-dropdown-option`）。
 *
 * 排序复刻 `Xl()`，`options/entry.js:36977`：当前目标语言 + 界面语言优先，
 * 其余按本地化名排序。
 * 若配置里的代码不在预设列表（历史/自定义值），补一个选项保住原值，不丢配置。
 *
 * 2026-11-24（D-028）：对齐原版的**三步顺序** ——
 * ① `vl()`（`options/entry.js:36974`）先按当前服务支持的语言过滤；
 * ② `Xl(h, 15, 界面语言, 最近使用, { priorityLanguages: [当前目标语言, 界面语言],
 *    recentLanguageLimit: 5 })` 排序（`headCount` = 15，不是 12）；
 * ③ 排序后去掉 `auto`（原版 `.filter((T) => T !== "auto")`）。
 */
function fillTargetLanguages(current: string, serviceId = sService.value): void {
  // 原版的优先段用**界面语言**（`config.interfaceLanguage`，
  // `options/entry.js:36982`），未配置时取浏览器界面语言并归一到码表。
  const uiLanguage = optionsInterfaceLanguage()
  const uiLanguageCode = normalizeLangCode(uiLanguage)
  const supported = filterTargetLanguagesForService(
    serviceId,
    LANGUAGES.map((lang) => lang.code),
    current,
  )
  const codes = orderLanguages(supported, uiLanguage, {
    headCount: 15,
    priorityLanguages: [current, uiLanguageCode],
    recentLanguages: recentLanguages.target,
    recentLimit: 5,
  }).filter((code) => code !== 'auto')
  const items: LanguagePickerItem[] = codes.map((code) => ({
    value: code,
    label: languageLabel(code, uiLanguage),
  }))
  if (current && !LANGUAGES.some((l) => l.code === current)) {
    // 原版 `vl()` → `kP()`：当前目标语言不受服务支持时，`unshift("placeholder")`
    // 把它保留在列表里（我们直接用代码本身）。
    items.push({ value: current, label: current })
  }
  targetPicker.setItems(items)
  targetPicker.setValue(current || 'zh-CN')
}

/**
 * 填充「界面语言」下拉（原版 `INe({config})`，`options/entry.js:36425-36500`）。
 *
 * 原版选项来源：`Xl(wv, 3, config.interfaceLanguage, recentInterfaceLangs,
 * { priorityLanguages: ["en", config.interfaceLanguage], recentLanguageLimit: 5 })`
 * ⇒ 选项表 = `wv`（22 项，`options/OM.js`）、`headCount` = 3、优先段 = ['en', 当前界面语言]。
 */
function fillInterfaceLanguages(current: string): void {
  const uiLanguage = optionsInterfaceLanguage()
  const codes = orderLanguages(INTERFACE_LANGUAGES, uiLanguage, {
    headCount: 3,
    priorityLanguages: ['en', current],
    recentLanguages: recentLanguages.interface,
    recentLimit: 5,
  })
  const items: LanguagePickerItem[] = codes.map((code) => ({
    value: code,
    label: languageLabel(code, uiLanguage),
  }))
  interfacePicker.setItems(items)
  interfacePicker.setValue(current || optionsInterfaceLanguage())
}

async function loadGeneral(): Promise<void> {
  const response = await send<{ value: Record<string, unknown> }>({
    type: 'config:get',
    payload: {},
  })
  if (!response.ok) {
    statusEl.textContent = response.error.message
    return
  }
  const settings = response.data.value
  fillTargetLanguages(String(settings.targetLanguage ?? 'zh-CN'))
  fillInterfaceLanguages(String(settings.interfaceLanguage ?? '') || optionsInterfaceLanguage())
  sMode.value = String(settings.translationMode ?? 'dual')
  sPosition.value = String(settings.translationPosition ?? 'after')
  sArea.value = String(settings.translationArea ?? 'main')
  sSameLang.checked = settings.sameLangCheck !== false
  sAiTranslated.checked = settings.aiTranslatedCheck !== false
  fillPreferences(settings)
  fillAdvanced(settings)
  fillLangPatterns(settings)
  fillUrlLists(settings)
  // 翻译服务列表（原版「服务列表」页口径）：当前默认服务来自配置。
  currentTranslationService = String(settings.translationService ?? 'bing')
  // 先拉 services:list 缓存（同时填下拉与列表），再渲染列表 —— 此前顺序颠倒，
  // renderServiceList 在缓存填充前跑 ⇒ 配置过的服务列表为空（用户反馈 #1）。
  await fillServiceSelect(currentTranslationService)
  // 2026-11-24（D-028 部分对齐）：服务确定后按该服务重新过滤目标语言下拉。
  fillTargetLanguages(String(settings.targetLanguage ?? 'zh-CN'), currentTranslationService)
  renderServiceList(currentTranslationService)
  // 内置提供商覆盖配置同在该对象里（userSettings 为 looseObject，保留未知键）
  const overrides = settings.builtinProviderOverrides
  builtinOverrides =
    overrides && typeof overrides === 'object' ? (overrides as BuiltinOverrides) : {}
}

async function saveGeneral(): Promise<void> {
  // 2026-11-24（D-028）：保存即视为「选中目标语言」⇒ 记入最近使用
  // （原版 `Es(T, "target")`，`options/entry.js:36966`）。
  void (async () => {
    recentLanguages.target = await rememberRecentLanguage('target', targetPicker.getValue())
    fillTargetLanguages(targetPicker.getValue(), sService.value)
  })()
  const response = await send({
    type: 'config:set',
    payload: {
      patch: {
        targetLanguage: targetPicker.getValue().trim() || 'zh-CN',
        // 2026-11-25（F-078）：界面语言（原版 `config.interfaceLanguage`，
        // `options/entry.js:36425-36500`）—— 未配置时跟随浏览器界面语言
        // （原版 `background/KC.js:1692-1698`）⇒ 这里只在用户选过时写。
        ...(interfacePicker.getValue()
          ? { interfaceLanguage: interfacePicker.getValue().trim() }
          : {}),
        // 源语言在原版 general 无此字段、规格 §1.4 未列 ⇒ 已删；
        // sourceLanguage 配置入口在 popup 的「自动检测」下拉，此处不再写、不覆盖。
        // §1.4 翻译服务下拉：引用 §1.3 配置的服务，写入默认服务（与「设为默认」等价）。
        translationService: sService.value || 'bing',
        translationMode: sMode.value,
        translationPosition: sPosition.value,
        translationArea: sArea.value,
        sameLangCheck: sSameLang.checked,
        aiTranslatedCheck: sAiTranslated.checked,
        // 2026-11-17：主题/字体/启用主题控件**在本卡（#general）**，
        // 但此前由术语库卡的「保存翻译偏好」才落盘 ⇒ 用户点本卡「保存通用设置」
        // 改了主题却不生效。现一并写入，本卡保存即生效（术语卡保存仍幂等写入）。
        generalRule: {
          ...currentGeneralRule,
          translationTheme: pThemeEnable.checked ? pTheme.value : 'none',
        },
        selectTranslationFont: currentFont(),
        // 2026-11-25（F-079）：「自定义颜色和大小」的主题变量表（原版顶层
        // `translationThemePatterns`）。
        translationThemePatterns: themePatterns,
      },
    },
  })
  statusEl.textContent = response.ok ? t('ui_cdfab96f') : response.error.message
  if (response.ok) {
    // 下拉改了默认服务 ⇒ 同步服务列表的「当前默认」标记（两个入口同一份状态）。
    currentTranslationService = sService.value || 'bing'
    renderServiceList(currentTranslationService)
  }
}

// —— 进阶设置（原版 options/entry.js:47938 `U_()`）——
//
// ⚠️ 只保留**运行时真实消费**的字段：配置键与消费点逐一核对过
// （`generalRule.paragraphMinTextCount` → content/scanner.ts；
//   `immediateTranslationTextCount` → content/viewport-margin.ts；
//   `generalRule.isTranslateTitle` / `enableSiteAutoTranslate` → content/index.ts；
//   `generalRule.lineBreakMaxTextCount` → content/scanner.ts（长段落自动换行，v0.0.71 F-082）；
//   `loadingTheme` → content/loading.ts；`isShowContextMenu` → background/index.ts）。
// 原版另有「侧边栏翻译」等，本项目链路未消费 ⇒ **不摆空壳开关**
// （见 docs/process/ALIGNMENT-ORIGINAL.md）。

const adMinCount = el<HTMLInputElement>('ad-min-count')
const adBeforeChars = el<HTMLInputElement>('ad-before-chars')
/**
 * 「开启长段落自动换行」（原版 `WBe()`，options/entry.js:48175-48209）。
 *
 * 原版开关写 `generalRule.lineBreakMaxTextCount`：**开 = 280 / 关 = 0**。
 */
const adLineBreak = el<HTMLInputElement>('ad-line-break')
/**
 * 「换行后，每句话允许的最大字符数量」（原版 `QBe()`，options/entry.js:48211-48249）。
 *
 * 原版**只在开关打开时**（`ctx.rule.lineBreakMaxTextCount > 0`）才渲染这个数字框。
 */
const adLineBreakCount = el<HTMLInputElement>('ad-line-break-count')
const adLineBreakCountRow = el<HTMLDivElement>('ad-line-break-count-row')
const adPosition = el<HTMLSelectElement>('ad-position')
const adTranslateTitle = el<HTMLInputElement>('ad-translate-title')
const adSameLang = el<HTMLInputElement>('ad-same-lang')
const adContextMenu = el<HTMLInputElement>('ad-context-menu')
const adSiteAuto = el<HTMLInputElement>('ad-site-auto')
const adStatus = el<HTMLSpanElement>('ad-status')

function fillAdvanced(settings: Record<string, unknown>): void {
  const rule =
    settings.generalRule && typeof settings.generalRule === 'object'
      ? (settings.generalRule as Record<string, unknown>)
      : {}
  adMinCount.value = String(rule.paragraphMinTextCount ?? 2)
  adBeforeChars.value = String(settings.immediateTranslationTextCount ?? 4999)
  // 原版 `WBe()`：`checked: ctx.rule.lineBreakMaxTextCount > 0`
  const lineBreakCount = Number(rule.lineBreakMaxTextCount ?? 0)
  adLineBreak.checked = lineBreakCount > 0
  // 原版 `QBe()`：数字框只在开关打开时出现（值 = 当前的 lineBreakMaxTextCount）
  adLineBreakCount.value = String(lineBreakCount > 0 ? lineBreakCount : 280)
  syncLineBreakCountRow()
  adPosition.value = String(settings.translationPosition ?? 'after')
  adTranslateTitle.checked = rule.isTranslateTitle !== false
  adSameLang.checked = settings.sameLangCheck !== false
  adContextMenu.checked = settings.isShowContextMenu !== false
  adSiteAuto.checked = rule.enableSiteAutoTranslate !== false
}

/**
 * 原版 `QBe()` 的显示条件：`ctx.rule.lineBreakMaxTextCount > 0` 才渲染数字框。
 * 开关打开时数字框的默认值 = 280（原版 `WBe()` 的 onChange 写 280）。
 */
function syncLineBreakCountRow(): void {
  const visible = adLineBreak.checked
  adLineBreakCountRow.hidden = !visible
  if (visible && (!adLineBreakCount.value || Number(adLineBreakCount.value) <= 0)) {
    adLineBreakCount.value = '280'
  }
}

async function saveAdvanced(): Promise<void> {
  const rulePatch = {
    ...currentGeneralRule,
    paragraphMinTextCount: Number(adMinCount.value) || 0,
    isTranslateTitle: adTranslateTitle.checked,
    enableSiteAutoTranslate: adSiteAuto.checked,
    // 原版 `WBe()`：开 = 280 / 关 = 0（entry.js:48193）；
    // 数字框（`QBe()`）可改具体值 ⇒ 开时取数字框的值。
    lineBreakMaxTextCount: adLineBreak.checked ? Number(adLineBreakCount.value) || 280 : 0,
  }
  const response = await send({
    type: 'config:set',
    payload: {
      patch: {
        generalRule: rulePatch,
        immediateTranslationTextCount: Number(adBeforeChars.value) || 0,
        translationPosition: adPosition.value,
        sameLangCheck: adSameLang.checked,
        isShowContextMenu: adContextMenu.checked,
        loadingTheme: pLoading.value,
      },
    },
  })
  adStatus.textContent = response.ok ? t('ui_cdfab96f') : response.error.message
  if (response.ok) {
    currentGeneralRule = rulePatch
    // 基本设置里有同名字段，保存后同步，避免下次打开两个分区显示不一致。
    sPosition.value = adPosition.value
    sSameLang.checked = adSameLang.checked
  }
}

// —— 快捷键（原版 options/entry.js:119419 `JF()`）——
//
// 原版 `toggleTranslatePage` 属于 browserManaged（`Wy.js:20-24`）：UI 里 disabled，
// 点击跳 chrome://extensions/shortcuts，**不写配置**。MV3 也没有 `commands.update`
// API，所以本版把 5 条显示成只读的 manifest 默认键，不提供「改了没用」的输入框。

const SHORTCUT_INPUTS: readonly [string, string][] = [
  ['k-toggle-page', 'toggleTranslatePage'],
  ['k-toggle-whole', 'toggleTranslateTheWholePage'],
  ['k-toggle-only', 'toggleOnlyTransation'],
  ['k-to-page-end', 'toggleTranslateToThePageEndImmediately'],
  ['k-main-page', 'toggleTranslateTheMainPage'],
]

function fillShortcuts(): void {
  let commands: Record<string, { suggested_key?: { default?: string } }> = {}
  try {
    commands = (chrome.runtime.getManifest().commands ?? {}) as typeof commands
  } catch {
    commands = {}
  }
  for (const [elementId, commandId] of SHORTCUT_INPUTS) {
    const input = document.getElementById(elementId) as HTMLInputElement | null
    if (input) input.value = commands[commandId]?.suggested_key?.default ?? ''
  }
}

// —— 导入 / 导出 / 重置（原版 options/entry.js:46022 `O_()`）——
//
// 云端同步依赖原版账号体系 ⇒ SPEC §3.2 排除；本地文件导入导出/重置是真实可用的：
// 导出读 chrome.storage.local（**不含凭据与诊断**，SPEC §4.7），
// 导入经 `config:set` 走后台 ConfigStore（不会留下后台缓存与存储不一致），
// 重置走新增的 `config:reset`，由后台用 schema 默认值全量覆盖。

const ieExportTerms = el<HTMLInputElement>('ie-export-terms')
const ieFile = el<HTMLInputElement>('ie-file')
const ieImportFile = el<HTMLInputElement>('ie-import-file')
const ieStatus = el<HTMLSpanElement>('ie-status')

function configFileName(): string {
  const now = new Date()
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate(),
  ).padStart(2, '0')}`
  return `translator-agent-config-${stamp}.json`
}

async function exportConfig(): Promise<void> {
  const stored = await chrome.storage.local.get([
    STORAGE_KEYS.config,
    STORAGE_KEYS.customProviders,
    STORAGE_KEYS.aiCommonSettings,
  ])
  const config = { ...((stored[STORAGE_KEYS.config] as Record<string, unknown>) ?? {}) }
  if (!ieExportTerms.checked) {
    delete config.glossaries
    const rule = config.generalRule as Record<string, unknown> | undefined
    if (rule && typeof rule === 'object') {
      config.generalRule = { ...rule, glossaries: [] }
    }
  }
  const payload = {
    format: 'translator-agent-config',
    version: 1,
    config,
    customProviders: stored[STORAGE_KEYS.customProviders] ?? [],
    aiCommonSettings: stored[STORAGE_KEYS.aiCommonSettings] ?? {},
  }
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = configFileName()
  anchor.click()
  URL.revokeObjectURL(url)
  ieFile.value = anchor.download
  ieStatus.textContent = t('ui_c893536c')
}

function readTextFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(new Error('read_failed'))
    reader.readAsText(file)
  })
}

async function importConfig(file: File): Promise<void> {
  let payload: Record<string, unknown>
  try {
    const parsed = JSON.parse(await readTextFile(file)) as unknown
    if (!parsed || typeof parsed !== 'object') throw new Error('bad_format')
    payload = parsed as Record<string, unknown>
    if (!payload.config || typeof payload.config !== 'object') throw new Error('bad_format')
  } catch {
    ieStatus.textContent = t('ui_54418891')
    return
  }
  const response = await send({
    type: 'config:set',
    payload: { patch: payload.config as Record<string, unknown> },
  })
  if (!response.ok) {
    ieStatus.textContent = response.error.message
    return
  }
  const extras: Record<string, unknown> = {}
  if (payload.customProviders) extras[STORAGE_KEYS.customProviders] = payload.customProviders
  if (payload.aiCommonSettings) extras[STORAGE_KEYS.aiCommonSettings] = payload.aiCommonSettings
  if (Object.keys(extras).length > 0) await chrome.storage.local.set(extras)
  ieStatus.textContent = t('ui_425516b3')
  await loadGeneral()
}

async function resetConfig(): Promise<void> {
  if (!window.confirm(t('ui_f2e63922'))) return
  const response = await send({ type: 'config:reset', payload: {} })
  ieStatus.textContent = response.ok ? t('ui_cdfab96f') : response.error.message
  if (response.ok) await loadGeneral()
}

// —— 关于（原版 options/entry.js:47134 `F_()`）——
//
// 只显示真实数据：manifest 版本 + 后台内置规则条数。原版的「启用扩展 /
// 缓存开关 / 清除缓存」依赖本地缓存子系统，本版没有 ⇒ 不留假开关。

function fillAbout(): void {
  const version = el<HTMLSpanElement>('ab-version')
  try {
    version.textContent = `v${chrome.runtime.getManifest().version}`
  } catch {
    version.textContent = '—'
  }
  const topChip = document.getElementById('app-version')
  if (topChip) topChip.textContent = version.textContent
  void send<{ total: number }>({ type: 'rule:match', payload: { url: '' } }).then((response) => {
    if (response.ok) {
      el<HTMLSpanElement>('ab-rule-version').textContent = t('ui_dedb95fc', response.data.total)
    }
  })
}

// —— 翻译偏好（SPEC §3.1：术语库 / 主题样式 / 语言对 / 站点规则） ——

/**
 * 译文主题取值。
 *
 * 逐项取自 `src/styles/inject.css` 里实际定义的
 * `…-translation-theme-<name>-inner` / `…-wrapper-theme-<name>` 类名；
 * `none` 为原版出厂默认（`generalRule.translationTheme`）。
 *
 * 2026-11-13：按原插件 v1.34.4 的 24 个主题全集补齐
 * （原版枚举见 recovery 的 content_main/Se.js `vAe`）。
 */
const TRANSLATION_THEMES: readonly string[] = Object.freeze([
  'none',
  'dashed',
  'underline',
  'dashedBorder',
  'solidBorder',
  'mask',
  'opacity',
  'dotted',
  'dividingLine',
  'highlight',
  'marker',
  'marker2',
  'blockquote',
  'weakening',
  'grey',
  'paper',
  'italic',
  'bold',
  'thinDashed',
  'wavy',
  'nativeDotted',
  'nativeDashed',
  'nativeUnderline',
  'background',
])

const pTheme = el<HTMLSelectElement>('p-theme')
const pThemePreviewOuter = el<HTMLFontElement>('p-theme-preview-outer')
const pThemePreviewInner = el<HTMLFontElement>('p-theme-preview-inner')
const pThemePreviewText = el<HTMLSpanElement>('p-theme-preview-text')
const pFont = el<HTMLInputElement>('p-font')
const pFontCustom = el<HTMLInputElement>('p-font-custom')
const pFontSelect = el<HTMLDivElement>('p-font-select')
const pThemeVars = el<HTMLDivElement>('p-theme-vars')
const pThemeVarsReset = el<HTMLAnchorElement>('p-theme-vars-reset')
const pThemeAll = el<HTMLDivElement>('p-theme-all')
const pLoading = el<HTMLSelectElement>('p-loading')
const pThemeEnable = el<HTMLInputElement>('p-theme-enable')
/** 用户是否主动点过「启用译文主题」开关（回填时不覆盖用户选择）。 */
let themeEnableUserSet = false
const pTermsEnable = el<HTMLInputElement>('p-terms-enable')
const pTermsSelf = el<HTMLInputElement>('p-terms-self')
const pTerms = el<HTMLTableSectionElement>('p-terms')
const pPairs = el<HTMLTextAreaElement>('p-pairs')
const pRuleInfo = el<HTMLSpanElement>('p-rule-info')
const pRuleList = el<HTMLDivElement>('p-rule-list')
const pStatus = el<HTMLSpanElement>('p-status')

/** 保存时必须带回完整的 generalRule（schema 有几十个字段，不能只传 patch 片段）。 */
let currentGeneralRule: Record<string, unknown> = {}

interface GlossaryEntry {
  k: string
  v: string
}

/**
 * 主题 id → 显示名（原版 translationTheme.* 文案，中文环境显示中文名）。
 * 此前用 camelCase→英文（"Dashed Border"）是自造的、非原版 —— 用户反馈
 「译文主题列表为啥搞成英文了」，改用原版随包 locales.json 的对应文案键。
 */
const THEME_LABEL_KEYS: Record<string, string> = {
  none: 'ui_51a6d415',
  grey: 'ui_7e321f5c',
  dashed: 'ui_c246b95a',
  dotted: 'ui_9b6a7dd1',
  dashedBorder: 'ui_2b6ce945',
  solidBorder: 'ui_6fca265a',
  underline: 'ui_7ca9154c',
  mask: 'ui_0fcafbcf',
  opacity: 'ui_a4466018',
  paper: 'ui_02052f8a',
  dividingLine: 'ui_9660e40e',
  highlight: 'ui_7bfd9f4f',
  marker: 'ui_1c1e51c4',
  marker2: 'ui_e9a68835',
  blockquote: 'ui_db72d9ab',
  weakening: 'ui_365abc05',
  italic: 'ui_edf62772',
  bold: 'ui_d2a0f121',
  thinDashed: 'ui_487f0e15',
  nativeDashed: 'ui_81846752',
  nativeDotted: 'ui_71f2315f',
  nativeUnderline: 'ui_423d3f2e',
  wavy: 'ui_afa64490',
  background: 'ui_941ba416',
}

function themeLabel(theme: string): string {
  const key = THEME_LABEL_KEYS[theme]
  return key ? t(key) : theme
}

function renderThemeOptions(): void {
  pTheme.textContent = ''
  for (const theme of TRANSLATION_THEMES) {
    const option = document.createElement('option')
    option.value = theme
    option.textContent = themeLabel(theme)
    pTheme.appendChild(option)
  }
  updateThemePreview()
}

/**
 * 主题预览（2026-11-13）。
 *
 * 原版 options 的主题选择器带**实时预览**（`sampleSourceText` /
 * `sampleTargetText` + 主题网格），用户选主题时能立刻看到效果。
 * 这里用同一套类名约定在预览元素上渲染，等价且零依赖。
 *
 * 2026-11-25（F-081）：改成原版的**两层 `<font>`** 结构 ——
 * 外层 `ih(theme, false, [], false)`、内层 `oh(theme)`
 * （`options/entry.js:36600` 的 `v()`；类名常量见 `options/de.js:290-300`：
 * `cj` = `immersive-translate-target-inner`、
 * `dj` = `immersive-translate-target-translation-block-wrapper`、
 * `H` = `immersive-translate`）。
 */
function updateThemePreview(): void {
  const theme = pTheme.value
  // 复刻真实译文 DOM 的主题类名（content/renderer.ts 的 4 个形态）：
  // 原版主题 CSS 分散在 -translation-theme-X / -block-wrapper-theme-X /
  // -inline-wrapper-theme-X / -translation-theme-X-inner 四类选择器上。
  // 此前只加了 -translation-theme-X-inner ⇒ blockquote 等 wrapper 类主题
  // （用户截图「引用样式」）预览无样式变化（假阳性：class 名有、样式没生效）。
  const enabled = pThemeEnable.checked && theme && theme !== 'none'
  pThemePreviewOuter.className = enabled
    ? themeOuterClasses(theme).join(' ')
    : 'theme-preview-outer'
  pThemePreviewInner.className = enabled
    ? themeInnerClasses(theme).join(' ')
    : 'theme-preview-inner'
  // 字体预览：跟随用户选择的字体（原版 `rh()` 会把字体一并应用到译文）
  pThemePreviewInner.style.fontFamily = currentFont()
  // 原版 `v()`：设置页处于**深色模式**且当前主题有用户自定义 `textColor` 时，
  // 预览里的译文用 `Lb(textColor, {minContrastRatio: 4.5})` 提亮后展示
  // （原版 `options-entry-auto/entry.js:36619-36625`）。
  // 否则不写内联 color（让主题 CSS 的默认色生效）。
  const previewPattern = themePatterns[theme]
  const userTextColor =
    typeof previewPattern?.textColor === 'string' ? previewPattern.textColor.trim() : ''
  pThemePreviewInner.style.color =
    isDarkMode() && userTextColor ? ensureContrast(userTextColor, { minContrastRatio: 4.5 }) : ''
  // 主题变量（「自定义颜色和大小」）生成的 CSS 与实际译文同源（原版 `rh()`）。
  applyThemePreviewCss()
  // 「预览全部样式」里的选中项要跟着当前主题走（原版 `LNe()` 的 radio 绑定）。
  syncThemeAllRadios()
}

/** 外层 `<font>` 的类名（原版 `ih(theme, false, [], false)`）。
 *
 * ⚠️ 原版的预览只加**块级** wrapper 类（`ih` 的第 2 参 `t=false` ⇒
 * `themeInnerBlockWrapper` + `dj`）。但 `dashedBorder` / `solidBorder` /
 * `dividingLine` 三个主题的样式只挂在**行内** wrapper 类上
 * （`styles/inject.css` 与原版 `inject.css` 一致）⇒ 只加块级类会让这三个主题的
 * 预览「看不出变化」（v0.0.26 用户反馈过这个问题）。
 * ⇒ 这里取「块级 + 行级」的并集：与原版预览的**可观察效果**一致
 * （原文的行内样式能显示出来），类名仍是原版那 4 个。 */
function themeOuterClasses(theme: string): string[] {
  return [
    'notranslate',
    `immersive-translate-target-translation-theme-${theme}`,
    `immersive-translate-target-translation-block-wrapper-theme-${theme}`,
    `immersive-translate-target-translation-inline-wrapper-theme-${theme}`,
    'immersive-translate-target-translation-block-wrapper',
  ]
}

/** 内层 `<font>` 的类名（原版 `oh(theme)`）。 */
function themeInnerClasses(theme: string): string[] {
  return [
    'notranslate',
    'immersive-translate-target-inner',
    `immersive-translate-target-translation-theme-${theme}-inner`,
  ]
}

/**
 * 「预览全部样式」（原版 `LNe({selectedTheme, translationThemes, selectDisplay})`，
 * `options/entry.js:36786-36772`）。
 *
 * 原版结构：`<details>` > `summary`（`t("previewAllThemes")`）+ 每个主题一行：
 * `label` > `input[type=radio][name=theme][value=<主题>]` + 主题名，
 * 下面跟一段带主题类名的示例文本（`ih(theme)` / `oh(theme)`）。
 * 选中 radio ⇒ `selectDisplay(theme)`（切主题）。
 *
 * 预览样式直接来自页头已引入的 `styles/inject.css`（主题样式类都在里面）。
 */
function renderAllThemePreviews(): void {
  pThemeAll.textContent = ''
  const sample = pThemePreviewText.textContent?.trim() ?? ''
  for (const theme of TRANSLATION_THEMES) {
    const row = document.createElement('div')
    row.className = 'theme-all-row'

    const label = document.createElement('label')
    label.className = 'theme-all-label'
    const radio = document.createElement('input')
    radio.type = 'radio'
    radio.name = 'theme'
    radio.value = theme
    radio.checked = theme === pTheme.value
    radio.dataset.theme = theme
    radio.addEventListener('change', () => {
      if (!radio.checked) return
      pTheme.value = theme
      pTheme.dispatchEvent(new Event('change'))
    })
    const name = document.createElement('span')
    name.className = 'theme-all-name'
    name.textContent = themeLabel(theme)
    label.append(radio, name)

    const preview = document.createElement('p')
    preview.className = 'theme-all-preview'
    const outer = document.createElement('font')
    outer.className = themeOuterClasses(theme).join(' ')
    const inner = document.createElement('font')
    inner.className = themeInnerClasses(theme).join(' ')
    inner.textContent = sample
    outer.append(inner)
    preview.append(outer)

    row.append(label, preview)
    pThemeAll.append(row)
  }
}

/** 让「预览全部样式」里的 radio 与当前主题保持一致。 */
function syncThemeAllRadios(): void {
  const radios = pThemeAll.querySelectorAll<HTMLInputElement>('input[type="radio"][name="theme"]')
  for (const radio of radios) radio.checked = radio.value === pTheme.value
}

// ---------------------------------------------------------------------------
// 「设置字体」（原版 `options/entry.js:37778` `qNe({config})` + `:37785` `WNe({config,isOpen})`）
// ---------------------------------------------------------------------------

/** 原版字体支持性判定的样本文字：`t("sampleTargetText").charAt(0) + "a"`（:37789）。 */
const FONT_SAMPLE = '长a'

/** 字体下拉（`language-picker` 的 options 形态，无搜索框 —— 原版 `Ot` 的 `hideSearch`）。 */
let fontPicker: LanguagePickerHandle | null = null

/** 当前字体清单（已按本机安装情况过滤）。 */
let fontItems: LanguagePickerItem[] = []

/** 当前生效的字体名（自定义输入优先；空串 = 跟随网页字体）。 */
function currentFont(): string {
  if (pFontCustom.checked) return pFont.value.trim()
  return (fontPicker?.getValue() ?? '').trim()
}

/**
 * 按本机安装情况生成字体选项。
 *
 * 原版 `options/entry.js:37789`：
 * ```js
 * let g = config.translationFonts.filter((p)=>jm(p, `${t("sampleTargetText").charAt(0)}a`));
 * if (g.length) { g.unshift("none"); }
 * ```
 * ⇒ 只列出**本机装了的**字体；列表非空时把「无」（= 空串 = 跟随网页字体）置顶。
 */
function buildFontItems(fonts: readonly string[]): LanguagePickerItem[] {
  const ui = optionsInterfaceLanguage()
  const supported = fonts.filter((font) => isFontSupported(font, FONT_SAMPLE))
  const items: LanguagePickerItem[] = supported.map((font) => ({
    value: font,
    label: fontDisplayName(font, ui),
  }))
  if (supported.length) items.unshift({ value: '', label: fontDisplayName('none', ui) })
  return items
}

/** 切换「字体下拉 / 自定义输入」两种形态（原版 `bw()` 的 checkbox）。 */
function applyFontMode(): void {
  const custom = pFontCustom.checked
  pFontSelect.hidden = custom
  pFont.hidden = !custom
}

/**
 * 字体变更（原版 `WNe()` 的 `d(selectTranslationFont)`）。
 *
 * 原版：字体不受支持时弹 `translationFont.notSupportErrorMessage` 提示，
 * **但仍然生效**（`jm()` 只提示不阻断）⇒ 我们用状态行提示（无 toast 组件）。
 */
function onFontChanged(font: string): void {
  if (font !== '' && !isFontSupported(font, FONT_SAMPLE)) {
    pStatus.textContent = t('ui_e3d17c6c')
  }
  updateThemePreview()
  void saveGeneral()
}

/** 构建 / 回填字体下拉（设置页载入时调用）。 */
function setupFontPicker(settings: {
  translationFonts?: string[]
  selectTranslationFont?: string
}): void {
  const fonts = Array.isArray(settings.translationFonts) ? settings.translationFonts : []
  fontItems = buildFontItems(fonts)
  const current = String(settings.selectTranslationFont ?? '').trim()
  if (!fontPicker) {
    fontPicker = mountLanguagePicker(pFontSelect, {
      variant: 'options',
      items: fontItems,
      value: '',
      searchPlaceholder: t('ui_4b7e91c3'),
      hideSearch: true,
      ariaLabel: t('ui_0fae8ca5'),
      onChange: (value) => onFontChanged(value),
    })
  } else {
    fontPicker.setItems(fontItems)
  }
  fontPicker.setValue(fontItems.some((item) => item.value === current) ? current : '')
  pFont.value = current
  // 原版 `bw()`：当前值不在清单里 ⇒ 默认进「自定义输入」形态。
  pFontCustom.checked = !fontItems.some((item) => item.value === current)
  applyFontMode()
}

// ---------------------------------------------------------------------------
// 「自定义颜色和大小」（原版 `options/entry.js:36654` `y()`，父组件 `DNe` :36540）
// ---------------------------------------------------------------------------

/** `config.translationThemePatterns`（顶层设置，原版同名）的当前值。 */
let themePatterns: Record<string, Record<string, unknown>> = {}

/** 变量名 → i18n 键（原版 `customThemeLabel.<name>`）。 */
const THEME_VARIABLE_LABEL_KEYS: Record<string, string> = {
  textColor: 'ui_07f568da',
  zoom: 'ui_d5697984',
  spacingScale: 'ui_8248b783',
  weight: 'ui_0e9a2a82',
  italics: 'ui_653dba26',
  borderColor: 'ui_84b640c8',
  borderRadius: 'ui_f3486e92',
  backgroundColor: 'ui_4a2d8a28',
  backgroundOpacity: 'ui_8772229a',
  opacity: 'ui_8270d33e',
}

/**
 * 原版 `oX('theme-<主题>-<name>')`（`options/entry.js:29696`）：从内置主题 CSS
 * 的 `:root` 变量里取默认值（正则 `--immersive-translate-theme-<主题>-<属性>`）。
 * 本项目用 `getComputedStyle` 读同一批变量（options 页已加载 styles/inject.css）。
 */
function themeCssDefault(theme: string, name: string): string {
  return themeCssDefaultFromText(defaultInjectCss(), theme, name)
}

/** 页面是否处于暗色主题（原版 options 页的 `He` 主题上下文）。 */
function isDarkMode(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

/** 原版 `hRe()`：把颜色值拆成 hex + 不透明度（供 `<input type="color">` 使用）。 */
function parseThemeColor(value: string): { hex: string; opacity: number } {
  const text = value.trim()
  const short = /^#?([0-9a-f]{3})$/i.exec(text)
  if (short) {
    const hex = short[1]
    const expanded = `${hex[0]}${hex[0]}${hex[1]}${hex[1]}${hex[2]}${hex[2]}`
    return { hex: `#${expanded}`.toLowerCase(), opacity: 1 }
  }
  const long = /^#?([0-9a-f]{6})$/i.exec(text)
  if (long) return { hex: `#${long[1]}`.toLowerCase(), opacity: 1 }
  const rgba = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(text)
  if (rgba) {
    const hex = [rgba[1], rgba[2], rgba[3]]
      .map((part) => Number(part).toString(16).padStart(2, '0'))
      .join('')
    return { hex: `#${hex}`, opacity: rgba[4] === undefined ? 1 : Number(rgba[4]) }
  }
  return { hex: '#000000', opacity: 1 }
}

/** 渲染「自定义颜色和大小」的字段组（按当前主题的变量表）。 */
function renderThemeVariableFields(): void {
  const theme = pTheme.value
  const pattern = themePatterns[theme] ?? {}
  pThemeVars.textContent = ''
  for (const descriptor of themeVariables(theme)) {
    pThemeVars.appendChild(renderThemeVariableField(theme, descriptor, pattern))
  }
}

/** 渲染单个变量字段（原版 `Ur()` 的 color / number / boolean 三种形态）。 */
function renderThemeVariableField(
  theme: string,
  descriptor: ThemeVariableDescriptor,
  pattern: Record<string, unknown>,
): HTMLElement {
  const row = document.createElement('div')
  row.className = 'theme-var-row'
  const label = document.createElement('label')
  label.className = 'theme-var-label'
  label.textContent = t(THEME_VARIABLE_LABEL_KEYS[descriptor.name] ?? descriptor.name)
  row.appendChild(label)

  // 取值顺序（原版 :36680）：pattern → CSS 默认 → 描述符默认。
  const stored = pattern[descriptor.name]
  const value =
    (stored !== undefined && stored !== null && stored !== ''
      ? stored
      : themeCssDefault(theme, descriptor.name)) ||
    descriptor.default ||
    ''

  if (descriptor.type === 'color') {
    // 原版 :36684：暗色主题下文字色对比度不足时，标签旁挂一个「已提亮」提示。
    if (descriptor.name === 'textColor' && isDarkMode() && typeof value === 'string') {
      const corrected = ensureContrast(value, { minContrastRatio: 4.5 })
      if (corrected.toLowerCase() !== value.toLowerCase()) {
        const tip = document.createElement('span')
        tip.className = 'theme-var-tip'
        tip.title = t('ui_7fe2d7c6')
        tip.setAttribute('aria-label', t('ui_7fe2d7c6'))
        tip.textContent = 'ⓘ'
        label.appendChild(tip)
      }
    }
    const text = document.createElement('input')
    text.type = 'text'
    text.className = 'theme-var-text'
    text.value = String(value ?? '')
    // 原版 :32838：值为空时文本框占位 `#FFFFFF`，取色器也用 `#FFFFFF`。
    if (!text.value) text.placeholder = '#FFFFFF'
    text.addEventListener('input', () => setThemeVariable(theme, descriptor.name, text.value))
    const picker = document.createElement('input')
    picker.type = 'color'
    picker.className = 'theme-var-color'
    const parsed = parseThemeColor(String(value ?? '') || '#FFFFFF')
    picker.value = parsed.hex
    picker.style.opacity = String(parsed.opacity)
    picker.addEventListener('input', () => setThemeVariable(theme, descriptor.name, picker.value))
    row.append(text, picker)
    return row
  }

  if (descriptor.type === 'number') {
    // 原版 `Om()` 的标签末尾带全角冒号（options/entry.js:31980 附近）。
    label.textContent = `${label.textContent}：`
    const input = document.createElement('input')
    input.type = 'number'
    input.className = 'theme-var-number'
    if (descriptor.min !== undefined) input.min = String(descriptor.min)
    if (descriptor.max !== undefined) input.max = String(descriptor.max)
    if (descriptor.step !== undefined) input.step = String(descriptor.step)
    input.value = String(value ?? '')
    input.addEventListener('input', () => {
      const next =
        descriptor.name === 'spacingScale'
          ? normalizeSpacingScale(input.value)
          : input.value === ''
            ? ''
            : Number(input.value)
      setThemeVariable(theme, descriptor.name, next)
    })
    row.appendChild(input)
    return row
  }

  const input = document.createElement('input')
  input.type = 'checkbox'
  input.className = 'inline'
  input.setAttribute('role', 'switch')
  input.checked = value === true || value === 'true'
  input.addEventListener('change', () => setThemeVariable(theme, descriptor.name, input.checked))
  row.appendChild(input)
  return row
}

/** 写入一个主题变量（原版 `h()`）并触发预览 + 延时保存。 */
function setThemeVariable(theme: string, name: string, value: unknown): void {
  const pattern = { ...(themePatterns[theme] ?? {}) }
  if (value === '' || value === undefined || value === null) delete pattern[name]
  else pattern[name] = value
  themePatterns = { ...themePatterns, [theme]: pattern }
  applyThemePreviewCss()
  scheduleThemePatternSave()
}

/** 原版 `fo(..., 400)`：400ms 防抖后自动保存（不必点「保存」）。 */
let themePatternSaveTimer: ReturnType<typeof setTimeout> | null = null

function scheduleThemePatternSave(): void {
  if (themePatternSaveTimer) clearTimeout(themePatternSaveTimer)
  themePatternSaveTimer = setTimeout(() => {
    themePatternSaveTimer = null
    void saveThemePatterns()
  }, 400)
}

async function saveThemePatterns(): Promise<void> {
  const response = await send({
    type: 'config:set',
    payload: { patch: { translationThemePatterns: themePatterns } },
  })
  if (response.ok) pStatus.textContent = t('ui_cdfab96f')
}

/**
 * 把主题变量的 CSS 注入到设置页文档（原版 `rh(document, l, {[l]: d}, font, true)`，
 * `options/entry.js:29017`）：样式 id = `immersive-translate-user-custom-style`。
 *
 * 用的是与内容脚本**同一份** `buildThemeCss()`（原版同一套 `$ue()` / `W$()`），
 * 保证预览与页面实际译文完全一致。
 */
function applyThemePreviewCss(): void {
  const styleId = 'immersive-translate-user-custom-style'
  const old = document.querySelector(`style[data-id="${styleId}"]`)
  if (old) old.remove()
  const css = buildThemeCss(pTheme.value, themePatterns, currentFont())
  if (!css) return
  const style = document.createElement('style')
  style.dataset.id = styleId
  style.textContent = css
  document.head.appendChild(style)
}

/**
 * 「恢复为默认颜色」（原版 :36725 的重置链接）。
 *
 * 原版保留 `zoom` / `spacingScale`，其余（颜色类）变量清空；
 * 另外把 `matches` / `excludeMatches` 置空数组（本项目无这两个字段，
 * 仍按原版写入，属无消费者的空键）。
 */
function resetThemeVariables(): void {
  const theme = pTheme.value
  const pattern = themePatterns[theme] ?? {}
  const next: Record<string, unknown> = {}
  if (pattern.zoom) next.zoom = pattern.zoom
  if (pattern.spacingScale) next.spacingScale = pattern.spacingScale
  next.matches = []
  next.excludeMatches = []
  themePatterns = { ...themePatterns, [theme]: next }
  renderThemeVariableFields()
  applyThemePreviewCss()
  scheduleThemePatternSave()
}

function renderTermRows(entries: readonly GlossaryEntry[]): void {
  pTerms.textContent = ''
  for (const entry of entries) addTermRow(entry)
  if (entries.length === 0) {
    const tr = document.createElement('tr')
    const td = document.createElement('td')
    td.colSpan = 3
    td.className = 'empty'
    td.textContent = t('ui_3c92f787')
    tr.appendChild(td)
    pTerms.appendChild(tr)
  }
}

function addTermRow(entry?: GlossaryEntry): void {
  const placeholder = pTerms.querySelector('.empty')
  if (placeholder) pTerms.textContent = ''

  const tr = document.createElement('tr')
  const kTd = document.createElement('td')
  const kInput = document.createElement('input')
  kInput.type = 'text'
  kInput.className = 'model-id t-k'
  kInput.placeholder = t('ui_4d69dbdf')
  kInput.setAttribute('aria-label', t('ui_986b4511'))
  kInput.value = entry?.k ?? ''
  kTd.appendChild(kInput)

  const vTd = document.createElement('td')
  const vInput = document.createElement('input')
  vInput.type = 'text'
  vInput.className = 'model-id t-v'
  vInput.placeholder = t('ui_647e0016')
  vInput.setAttribute('aria-label', t('ui_d8baca08'))
  vInput.value = entry?.v ?? ''
  vTd.appendChild(vInput)

  const actionTd = document.createElement('td')
  const remove = document.createElement('button')
  remove.type = 'button'
  remove.className = 'danger small'
  remove.textContent = t('ui_3755f56f')
  remove.setAttribute('aria-label', t('ui_668a04c9'))
  remove.addEventListener('click', () => {
    tr.remove()
    if (pTerms.querySelectorAll('tr').length === 0) renderTermRows([])
  })
  actionTd.appendChild(remove)
  tr.append(kTd, vTd, actionTd)
  pTerms.appendChild(tr)
}

/** 收集术语行（完全空白行忽略；只填一半的行仍保留，由用户自行修正）。 */
function collectTerms(): GlossaryEntry[] {
  const rows = Array.from(pTerms.querySelectorAll('tr')).filter((tr) => !tr.querySelector('.empty'))
  const out: GlossaryEntry[] = []
  for (const tr of rows) {
    const k = (tr.querySelector('.t-k') as HTMLInputElement | null)?.value.trim() ?? ''
    const v = (tr.querySelector('.t-v') as HTMLInputElement | null)?.value.trim() ?? ''
    if (!k && !v) continue
    out.push({ k, v })
  }
  return out
}

function fillPreferences(settings: Record<string, unknown>): void {
  const generalRule =
    settings.generalRule && typeof settings.generalRule === 'object'
      ? (settings.generalRule as Record<string, unknown>)
      : {}
  currentGeneralRule = { ...generalRule }
  // ⚠️ 主题回填的时序：用户可能**先**在 UI 上选了主题（`select` 事件），
  // **后**才等到配置回填（异步 `config:get`）—— 此时不能把用户的选择覆盖掉。
  // 判据：当前主题值不是出厂默认 'none' ⇒ 视为用户已选，保留。
  const storedTheme = String(generalRule.translationTheme ?? 'none')
  if (pTheme.value === 'none' || storedTheme !== 'none') {
    pTheme.value = storedTheme
  }
  // 主题开关：原版主题由 `translationTheme` 直接决定（"none" 即关闭）。
  // 这里额外提供显式开关（用户要求「译文显示样式」可见可调）。
  // ⚠️ 默认**勾选**，且**不**被配置回填覆盖：未勾选时保存会把主题写成 'none'，
  // 用户刚选的主题被静默丢弃（2026-11-13 E2E 实测复现）。
  // 只有用户**主动**点过开关，才以用户的选择为准。
  if (!themeEnableUserSet) pThemeEnable.checked = true
  setupFontPicker({
    translationFonts: Array.isArray(settings.translationFonts)
      ? (settings.translationFonts as string[])
      : [],
    selectTranslationFont:
      typeof settings.selectTranslationFont === 'string' ? settings.selectTranslationFont : '',
  })
  pLoading.value = String(settings.loadingTheme ?? 'spinner')
  // 「自定义颜色和大小」：顶层 `translationThemePatterns`（原版同名）。
  const patterns = settings.translationThemePatterns
  themePatterns =
    patterns && typeof patterns === 'object'
      ? { ...(patterns as Record<string, Record<string, unknown>>) }
      : {}
  renderThemeVariableFields()
  updateThemePreview()
  pTermsEnable.checked = settings.enableMachineTranslateTerms === true
  pTermsSelf.checked = settings.termsDomainWithSelf === true
  const glossaries = Array.isArray(settings.glossaries)
    ? (settings.glossaries as GlossaryEntry[])
    : []
  renderTermRows(glossaries)
  const pairs = Array.isArray(settings.translationLanguagePairs)
    ? (settings.translationLanguagePairs as string[])
    : []
  pPairs.value = pairs.join('\n')
}

async function savePreferences(): Promise<void> {
  const terms = collectTerms()
  const pairs = pPairs.value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  const response = await send({
    type: 'config:set',
    payload: {
      patch: {
        // generalRule 必须整体回传：zod 会用字段默认值补齐，
        // 只传片段会把其余几十个字段重置成默认值。
        generalRule: {
          ...currentGeneralRule,
          translationTheme: pThemeEnable.checked ? pTheme.value : 'none',
          glossaries: terms,
        },
        glossaries: terms,
        selectTranslationFont: currentFont(),
        translationThemePatterns: themePatterns,
        loadingTheme: pLoading.value,
        enableMachineTranslateTerms: pTermsEnable.checked,
        termsDomainWithSelf: pTermsSelf.checked,
        translationLanguagePairs: pairs,
      },
    },
  })
  pStatus.textContent = response.ok ? t('ui_cdfab96f') : response.error.message
  if (response.ok) {
    currentGeneralRule = {
      ...currentGeneralRule,
      translationTheme: pTheme.value,
      glossaries: terms,
    }
  }
}

/** 查询当前活动页面命中的站点规则（与 config:get 的合并共用同一算法）。 */
async function querySiteRules(): Promise<void> {
  pRuleList.textContent = ''
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  const url = tab?.url ?? ''
  const response = await send<{
    ruleIds: string[]
    total: number
    matched: { id: string; matches: string[] }[]
  }>({ type: 'rule:match', payload: { url } })
  if (!response.ok) {
    pRuleList.textContent = response.error.message
    return
  }
  const { total, matched } = response.data
  pRuleInfo.textContent = t('ui_dedb95fc', total)
  if (!url) {
    pRuleList.textContent = t('ui_f47e9b15')
    return
  }
  if (matched.length === 0) {
    pRuleList.textContent = t('ui_abc9c529', url.slice(0, 70))
    return
  }
  pRuleList.textContent = matched
    .map((rule) => t('ui_65fe1092', rule.id, rule.matches.join(', ') || t('ui_8c369e55')))
    .join('\n')
  pRuleList.style.whiteSpace = 'pre-wrap'
}

// —— Tab / 初始化 ——

function activateTab(panelId: string, focusTab = false): void {
  for (const tab of Array.from(document.querySelectorAll<HTMLElement>('.tab'))) {
    const active = tab.dataset.panel === panelId
    tab.classList.toggle('active', active)
    tab.setAttribute('aria-selected', active ? 'true' : 'false')
    tab.tabIndex = active ? 0 : -1
    if (active && focusTab) tab.focus()
  }
  // 切到模型编辑 Tab ⇒ 加载该模型的 AI 通用设置（服务级，2026-11-14）。
  // ⚠️ 只在**编辑态可见**时加载（否则会在页面初始化时无谓回填）。
  if (svcEditor.open === true) {
    if (panelId === 'pane-catalog') {
      void loadAiSettingsFor(aFields, el<HTMLSelectElement>('b-provider').value)
    } else if (panelId === 'pane-custom') {
      const id = el<HTMLInputElement>('c-id').value.trim()
      void loadAiSettingsFor(cAiFields, id)
    }
  }
  for (const panel of Array.from(document.querySelectorAll<HTMLElement>('.panel'))) {
    panel.classList.toggle('active', panel.id === panelId)
  }
}

function setupTabs(): void {
  const tabs = Array.from(document.querySelectorAll<HTMLElement>('.tab'))
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => activateTab(tab.dataset.panel ?? ''))
    tab.addEventListener('keydown', (event) => {
      let next = -1
      if (event.key === 'ArrowRight') next = (index + 1) % tabs.length
      else if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length
      else if (event.key === 'Home') next = 0
      else if (event.key === 'End') next = tabs.length - 1
      if (next < 0) return
      event.preventDefault()
      activateTab(tabs[next].dataset.panel ?? '', true)
    })
  })
}

async function loadCustomProviders(): Promise<void> {
  const response = await send<ProviderListData>({
    type: 'provider:list',
    payload: {},
  })
  if (!response.ok) {
    cError.textContent = response.error.message
    return
  }
  // 防御式读取：后台异常返回（缺字段）时不能崩掉整个设置页
  // （2026-11-13 用户验收发现：字段缺失 ⇒ `undefined.length` ⇒ 页面全白）。
  customProviders = Array.isArray(response.data.providers) ? response.data.providers : []
  credentialIds = Array.isArray(response.data.credentialIds) ? response.data.credentialIds : []
  renderCustomList()
}

function bindEvents(): void {
  // 新增模型显示名称不留空：在 submitCustom 里用 `cName.value.trim() || providerId` 兜底
  // （不在 c-id 的 input 里自动填 —— 那会干扰用户随后手填名称，导致 "acmeAcme 网关" 拼接）。
  // #general 翻译服务下拉：更多翻译服务 → 平级跳 #services
  sService.addEventListener('change', onServiceSelectChange)
  // 清除缓存（原版 general 顶部操作）：清同会话内存译文缓存。
  el<HTMLButtonElement>('cache-clear').addEventListener('click', () => {
    void (async () => {
      const response = await send({ type: 'cache:clear', payload: {} })
      statusEl.textContent = response.ok ? t('ui_a1b2c3f0') : response.error.message
    })()
  })
  bProvider.addEventListener('change', () => loadBuiltinPanel())
  bProtocol.addEventListener('change', () => updateFetchAvailability())
  el<HTMLButtonElement>('b-restore').addEventListener('click', () => {
    renderModelRows(
      bModels,
      currentEntry().defaultModels.map((modelId) => ({ modelId })),
    )
    bStatus.textContent = t('ui_8e755ef4')
  })
  el<HTMLButtonElement>('b-add').addEventListener('click', () => addModelRow(bModels))
  bFetch.addEventListener(
    'click',
    () =>
      void fetchModels(bModels, bError, {
        providerId: currentEntry().id,
        apiUrl: bUrl.value.trim(),
        apiProtocol: bProtocol.value,
        apiKey: bKey.value.trim() || undefined,
        endpointPath: currentEntry().endpointPath,
      }),
  )
  el<HTMLButtonElement>('b-save').addEventListener('click', () => void saveBuiltin())
  el<HTMLButtonElement>('b-cancel').addEventListener('click', () => loadBuiltinPanel())
  bTest.addEventListener('click', () => void testService(currentEntry().id, bModelsHint))

  el<HTMLButtonElement>('c-add').addEventListener('click', () => addModelRow(cModels))
  // 自定义表单上的「测试服务」：测**正在编辑/新建**的提供商。
  // 已保存的提供商在下方列表里逐行有测试按钮（原版「每个服务卡片一个验证按钮」）。
  el<HTMLButtonElement>('c-test').addEventListener('click', () => {
    const id = editingId ?? cId.value.trim()
    if (!id) {
      cError.textContent = t('ui_83e68c46')
      return
    }
    // 新建态：先临时保存再测（service:test 走凭据存储的已存凭据）。
    void (async () => {
      if (editingId === null) {
        const created = await submitCustom()
        if (!created) return
      }
      await testService(id, cStatus)
    })()
  })
  el<HTMLButtonElement>('c-fetch').addEventListener(
    'click',
    () =>
      void fetchModels(cModels, cError, {
        providerId: cId.value.trim() || undefined,
        apiUrl: cUrl.value.trim(),
        apiProtocol: cProtocol.value,
        apiKey: cKey.value.trim() || undefined,
      }),
  )
  cSubmit.addEventListener('click', () => {
    void submitCustom().then((ok) => {
      // 保存成功后关闭弹窗；jsdom 等无 dialog 的环境安全退化（测试桩无 close）。
      if (ok && typeof svcEditor.close === 'function') svcEditor.close()
    })
  })
  el<HTMLButtonElement>('c-cancel').addEventListener('click', () => resetCustomForm())

  el<HTMLButtonElement>('a-save').addEventListener('click', () => void saveAiSettings())
  el<HTMLButtonElement>('a-restore').addEventListener('click', () => void restoreAiDefaults())
  // AI 翻译通用设置（2026-11-14 服务级）：随模型配置保存。
  el<HTMLButtonElement>('cai-save').addEventListener('click', () => void saveCustomAiSettings())
  // 自定义模型 Tab 的「恢复默认」：2026-11-16 补绑（此前是空壳按钮）。
  el<HTMLButtonElement>('cai-restore').addEventListener(
    'click',
    () => void restoreCustomAiDefaults(),
  )
  el<HTMLButtonElement>('save').addEventListener('click', () => void saveGeneral())
  el<HTMLButtonElement>('ad-save').addEventListener('click', () => void saveAdvanced())
  // 原版 `WBe()` 的开关：打开时数字框（`QBe()`）出现、默认值 280；关闭时数字框隐藏。
  adLineBreak.addEventListener('change', () => syncLineBreakCountRow())
  el<HTMLButtonElement>('ie-export').addEventListener('click', () => void exportConfig())
  el<HTMLButtonElement>('ie-reset').addEventListener('click', () => void resetConfig())
  ieImportFile.addEventListener('change', () => {
    const file = ieImportFile.files?.[0]
    if (file) void importConfig(file)
  })

  // 「+ 添加模型提供商」：展开编辑表单（新建走「自定义模型 API」这条路径）
  svcAddButton.addEventListener('click', () => {
    openServiceDialog()
    activateTab('pane-custom')
    resetCustomForm()
    // 新建 ⇒ 以**全局**设置为起点（此时还没有服务 id）
    void loadAiSettingsFor(cAiFields, '')
  })
  // 关闭按钮 + 点 backdrop 关闭（closedby=any 在支持的浏览器自动处理；
  // 这里给关闭按钮兜底，并在不支持 closedby 时补 light-dismiss）。
  el<HTMLButtonElement>('svc-editor-close').addEventListener('click', () => {
    if (typeof svcEditor.close === 'function') svcEditor.close()
  })
  if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
    svcEditor.addEventListener('click', (event) => {
      if (event.target !== svcEditor) return
      const rect = svcEditor.getBoundingClientRect()
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.bottom &&
        rect.left <= event.clientX &&
        event.clientX <= rect.right
      if (!inside) svcEditor.close()
    })
  }

  el<HTMLButtonElement>('p-terms-add').addEventListener('click', () => addTermRow())
  el<HTMLButtonElement>('p-save').addEventListener('click', () => void savePreferences())
  el<HTMLButtonElement>('p-rule-query').addEventListener('click', () => void querySiteRules())
  // 译文显示样式：主题 / 字体 / 加载动画（2026-11-13）
  pTheme.addEventListener('change', () => {
    renderThemeVariableFields()
    updateThemePreview()
  })
  // 「自定义颜色和大小」的重置链接（原版 options/entry.js:36725）。
  pThemeVarsReset.addEventListener('click', (event) => {
    event.preventDefault()
    resetThemeVariables()
  })
  pThemeEnable.addEventListener('change', () => {
    themeEnableUserSet = true
    updateThemePreview()
  })
  pFont.addEventListener('input', () => updateThemePreview())
  // 自定义字体输入（原版 `bw()` 的文本输入：失焦即生效）。
  pFont.addEventListener('change', () => onFontChanged(pFont.value.trim()))
  // 「输入自定义字体」勾选框（原版 `bw()` 的 checkbox）：切换两种形态。
  pFontCustom.addEventListener('change', () => {
    applyFontMode()
    if (!pFontCustom.checked) onFontChanged(fontPicker?.getValue() ?? '')
    else updateThemePreview()
  })
}

/**
 * 配置全盘搜索（2026-11-13 用户要求）。
 *
 * 行为：输入关键词 ⇒ 遍历所有配置行（`.row`）与卡片标题，
 * 命中的**保留并高亮**，未命中的**隐藏**；同时给出命中数量。
 * 空关键词 ⇒ 恢复全部显示。
 *
 * 设计约束：
 * - 纯展示层，不触碰配置读写；
 * - 用 CSS 类切换（`.config-hit` / `.config-hidden`）而不是直接改 style，
 *   便于样式集中在 common.css；
 * - 命中结果用 `scrollIntoView` 定位到第一个命中项（forms 指南的
 *   “结果可见”要求）。
 */
const searchInput = el<HTMLInputElement>('config-search-input')
const searchStatus = el<HTMLParagraphElement>('config-search-status')

/** 收集可搜索的配置项（每行配置的标签文字 + 其说明）。 */
function collectSearchableRows(): { row: HTMLElement; text: string }[] {
  const rows: { row: HTMLElement; text: string }[] = []
  for (const row of Array.from(document.querySelectorAll<HTMLElement>('.card .row'))) {
    const label = row.querySelector('label')?.textContent?.trim() ?? ''
    const hint = row.querySelector('.hint')?.textContent?.trim() ?? ''
    rows.push({ row, text: `${label} ${hint}`.trim() })
  }
  return rows
}

/** 卡片标题（用于「按分组名搜索」）。 */
function cardTitle(card: HTMLElement): string {
  return card.querySelector('h2')?.textContent?.trim() ?? ''
}

function runConfigSearch(): void {
  const keyword = searchInput.value.trim().toLowerCase()
  const rows = collectSearchableRows()
  const cards = Array.from(document.querySelectorAll<HTMLElement>('.card'))

  if (keyword === '') {
    for (const { row } of rows) {
      row.classList.remove('config-hidden')
      row.classList.remove('config-hit')
    }
    for (const card of cards) {
      card.classList.remove('config-hidden')
      card.classList.remove('config-hit')
    }
    searchStatus.textContent = ''
    return
  }

  let hits = 0
  let firstHit: HTMLElement | null = null
  for (const { row, text } of rows) {
    const hit = text.toLowerCase().includes(keyword)
    row.classList.toggle('config-hidden', !hit)
    row.classList.toggle('config-hit', hit)
    if (hit) {
      hits += 1
      firstHit ??= row
    }
  }
  // 卡片级命中：卡片标题命中 ⇒ 整卡显示；否则按行级命中决定显隐。
  for (const card of cards) {
    const titleHit = cardTitle(card).toLowerCase().includes(keyword)
    const rowHits = card.querySelectorAll('.row.config-hit').length
    const visible = titleHit || rowHits > 0
    card.classList.toggle('config-hidden', !visible)
    card.classList.toggle('config-hit', titleHit)
    if (titleHit && !firstHit) firstHit = card
  }

  searchStatus.textContent = hits > 0 ? t('ui_7eae5177', String(hits)) : t('ui_c315f6a0')
  // 命中项可能在**别的分区**（分区聚焦布局）⇒ 命中时切到该分区，
  // 否则用户「搜到了 2 项」却看不到内容。
  if (hits > 0 && firstHit) {
    const panel = firstHit.closest<HTMLElement>('.section')
    // ⚠️ 2026-11-16 修正：section 的分区键是 `data-section`（见 options.html），
    // 此前误读 `dataset.panel`（那是 AI 设置 Tab 的键）⇒ 跨分区定位分支
    // **永远不触发**。改为读 `dataset.section`，命中后切侧栏高亮 + 滚动。
    const sectionId = panel?.dataset.section
    if (sectionId && !panel?.classList.contains('active')) {
      const link = document.querySelector<HTMLElement>(`.nav-item[data-nav="${sectionId}"]`)
      link?.click()
    }
  }
  // 定位到第一个命中项（让用户看见结果，而不是只看到数字）
  // ⚠️ 能力检测：jsdom 等无 `scrollIntoView` 的环境（单测）会抛错。
  if (firstHit && typeof firstHit.scrollIntoView === 'function') {
    firstHit.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }
}

/**
 * 深链定位（2026-11-13）：原版 popup 的「打开设置」可直达具体分区
 * （`openOptionsPage(false, "#services")` / `"#terms"` / `"#shortcuts"`）。
 * Chrome 的 `openOptionsPage()` 不接受 hash，因此这里用
 * `chrome.tabs.create({ url: chrome.runtime.getURL('options.html#services') })`。
 */
export const OPTION_SECTIONS = {
  /** 基本设置（目标语言 / 译文样式 / 翻译偏好）。 */
  general: 'general',
  /** 翻译服务（模型列表 + 编辑表单）。 */
  services: 'services',
  /** AI 专家（AI 通用设置）。 */
  ai: 'ai',
  /** AI 术语库。 */
  terms: 'terms',
  /** 划词翻译。 */
  selection_translation: 'selection_translation',
  /** 鼠标悬停。 */
  mouse_hover: 'mouse_hover',
  /** 快捷键。 */
  shortcuts: 'shortcuts',
  /** 进阶设置。 */
  advanced: 'advanced',
  /** 导入 / 导出。 */
  import_export: 'import_export',
  /** 关于。 */
  about: 'about',
} as const

export type OptionSection = keyof typeof OPTION_SECTIONS

/** popup 侧：打开设置并定位到指定分区。 */
export async function openOptionsAt(section?: OptionSection): Promise<void> {
  if (!section) {
    await chrome.runtime.openOptionsPage()
    return
  }
  const url = `${chrome.runtime.getURL('options.html')}#${section}`
  await chrome.tabs.create({ url })
}

/** options 侧：按 hash 滚动到对应分区并高亮。 */
/**
 * 初始定位到 hash 指定的分区（默认 general）。
 * 2026-11-18 修复（用户截图：带 #general 进入却停在翻译服务）：
 *  - 先禁用浏览器滚动恢复，否则刷新时 Chrome 先恢复上次位置，与滚动竞态；
 *  - 用精确 scrollTo(top - offset) 而非 smooth scrollIntoView：后者在配置异步
 *    回填改变 DOM 高度后落点会偏，且 block:'start' 会把标题顶到 sticky 搜索条下被遮挡；
 *  - 无论有无 hash 都定位（无 hash / 无效 hash 一律回 general，即第一个菜单）。
 */
function applyHashRoute(): boolean {
  // 禁用滚动恢复（所有进入路径都做，避免刷新恢复旧位置）
  if (typeof history !== 'undefined' && 'scrollRestoration' in history) {
    try {
      history.scrollRestoration = 'manual'
    } catch {
      /* 老浏览器只读，忽略 */
    }
  }

  const key =
    typeof location.hash === 'string' && location.hash.length >= 2
      ? (location.hash.slice(1) as OptionSection)
      : 'general'
  const targetId = OPTION_SECTIONS[key] ?? 'general'
  const target = document.getElementById(targetId)
  if (!target) return false

  const scrollToTop = (top: number): void => {
    if (typeof window === 'undefined' || typeof window.scrollTo !== 'function') return
    try {
      window.scrollTo({ top: Math.max(0, top), behavior: 'instant' })
    } catch {
      try {
        window.scrollTo(0, Math.max(0, top))
      } catch {
        /* jsdom 桩忽略 */
      }
    }
  }
  // 搜索框已移入侧栏（VS Code 风格），主内容区无 sticky 遮挡，
  // 只需留 12px 顶部间距让分区标题不从视口最顶端贴边。
  const offset = 12
  scrollToTop(target.getBoundingClientRect().top + window.scrollY - offset)

  // 侧栏自身在较矮视口下可滚动（overflow-y:auto）：强制滚到顶，确保第一项
  // 「基本设置」可见（用户截图：刷新后侧栏停在「翻译服务」）。
  const sidebar = document.querySelector<HTMLElement>('.sidebar')
  if (sidebar && typeof sidebar.scrollTo === 'function') {
    try {
      sidebar.scrollTo({ top: 0, behavior: 'instant' })
    } catch {
      try {
        sidebar.scrollTop = 0
      } catch {
        /* ignore */
      }
    }
  }

  target.classList.add('config-hit')
  for (const link of Array.from(document.querySelectorAll<HTMLElement>('.nav-item'))) {
    link.classList.toggle('active', link.dataset.nav === targetId)
  }
  return true
}

/**
 * 显示扩展版本号（2026-11-14 用户反馈「插件版本没变化」）。
 *
 * 直接从 `chrome.runtime.getManifest().version` 读 —— **不硬编码**，
 * 这样每次发布只要改 manifest 版本号，界面自动跟着变。
 */
function renderAppVersion(): void {
  const el = document.getElementById('app-version')
  if (!el) return
  try {
    const manifest = chrome.runtime.getManifest()
    el.textContent = `v${manifest.version}`
    el.title = `${manifest.name} ${manifest.version}`
  } catch {
    el.textContent = ''
  }
}

/**
 * 侧栏分区导航（2026-11-14 重做 · **整页通览 + 滚动联动**）。
 *
 * 用户 2026-11-14 明确选定：「除了分区聚焦，当前滚动右边左边自动滚动到不同分区
 * 这种模式就很好」⇒ 所有分区自上而下排在一页：
 *  - 点导航 → 平滑滚动到该分区；
 *  - 滚动内容 → 导航高亮跟随当前所在分区（IntersectionObserver）。
 *
 * 纯展示层，不参与配置读写；`.nav-item` 缺失时安全退化（老模板兼容）。
 */
function setupNav(): void {
  const links = Array.from(document.querySelectorAll<HTMLElement>('.nav-item'))
  if (links.length === 0) return

  // 2026-11-17：深链/点击定位后的短暂抑制期，避免 observer 覆盖刚定位的高亮。
  // 声明提到函数顶部 —— 点击处理器闭包会引用它，若声明在 `IO undefined` 的
  // 提前 return 之后，无 IO 环境下点击会抛 ReferenceError（TDZ）。
  let suppressUntil = 0

  /** 高亮某个分区（页头为静态页面标题，不再随分区联动 —— 消除两套头部）。 */
  const setActive = (id: string): void => {
    for (const link of links) link.classList.toggle('active', link.dataset.nav === id)
  }

  for (const link of links) {
    link.addEventListener('click', (event) => {
      event.preventDefault()
      const target = document.getElementById(link.dataset.nav ?? '')
      if (!target) return
      setActive(link.dataset.nav ?? '')
      suppressUntil = Date.now() + 800
      // 平滑滚动到该分区（顶部顶栏是 sticky，留出高度避免遮挡标题）
      const offset = 76
      const top = target.getBoundingClientRect().top + window.scrollY - offset
      window.scrollTo({ top, behavior: 'smooth' })
      // 2026-11-18：点击导航**不再写 hash**。此前 replaceState(#services) 会在
      // 刷新后残留 ⇒ 用户重新进入配置界面直接落到翻译服务（用户反馈）。
      // 分区 hash 只保留给外部明确深链（popup 设置入口带 #general、原版深链行为），
      // 内部滚动切换不污染地址栏 ⇒ 刷新回到基本设置。
    })
  }

  // 滚动联动：高亮当前视口内的分区
  if (typeof IntersectionObserver === 'undefined') return
  // 深链/点击定位后的短暂抑制期：避免 observer 把「刚定位到的高亮」覆盖掉
  // （原版的 hash 路由没有这个竞态；我们通览模式才有）。声明见函数顶部。
  const observer = new IntersectionObserver(
    (entries) => {
      if (Date.now() < suppressUntil) return
      // 取当前与顶栏下方最接近的可见分区
      let best: { id: string; top: number } | null = null
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        const top = Math.abs(entry.boundingClientRect.top - 76)
        if (!best || top < best.top) best = { id: entry.target.id, top }
      }
      if (best) setActive(best.id)
    },
    // 上边界贴顶栏下方 ⇒ 只有进入这一带的分区才算「当前」
    { rootMargin: '-76px 0px -70% 0px', threshold: 0 },
  )
  for (const link of links) {
    const target = document.getElementById(link.dataset.nav ?? '')
    if (target) observer.observe(target)
  }

  // 深链定位（`options.html#services` 等）：先按 hash 滚动并高亮，
  // 并抑制 observer 一小段时间，避免它把刚定位到的高亮覆盖掉。
  if (applyHashRoute()) {
    // 抑制 observer 到配置异步加载完（load 会改 DOM 高度触发 observer），
    // 避免把刚定位好的高亮/滚动位置覆盖掉。
    suppressUntil = Date.now() + 1500
  } else {
    // 分区元素尚不存在（异常路径）⇒ 高亮第一项兜底
    setActive(links[0]?.dataset.nav ?? 'general')
  }
}

async function init(): Promise<void> {
  // 2026-11-25（F-078）：先按配置里的 `interfaceLanguage` 载入面板文案，
  // 再建语言选择器（placeholder / aria-label 都要用新语言）。
  await applyConfiguredInterfaceLocale()
  setupLanguagePickers()
  // 2026-11-24（D-028）：先读「最近使用的语言」（原版 `ml("target")`，
  // `options/entry.js:36953`）⇒ 下拉排序里带最近使用段。
  recentLanguages.target = await readRecentLanguages('target')
  recentLanguages.interface = await readRecentLanguages('interface')
  renderProviderOptions()
  renderAssistantOptions()
  renderThemeOptions()
  renderAllThemePreviews()
  setupTabs()
  setupNav()
  renderAppVersion()
  fillShortcuts()
  fillAbout()
  // 配置全盘搜索（2026-11-13 用户要求）
  searchInput.addEventListener('input', () => runConfigSearch())
  bindEvents()
  resetCustomForm()

  await loadGeneral()
  loadBuiltinPanel()
  await loadCustomProviders()
  await loadAiSettings()
}

void init()
