/**
 * 设置页（SPEC §4 / docs/DESIGN.md §7、§10）。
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
import type { AiCommonSettings } from '../../shared/schema/ai-common-settings.ts'
import type { CustomProvider } from '../../shared/schema/custom-provider.ts'

/** DOM 引用（元素缺失立即抛错，便于开发期发现 HTML/JS 不同步）。 */
function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id)
  if (!node) throw new Error(`缺少元素 #${id}`)
  return node as T
}

/** 向 background 发消息。 */
async function send<T>(message: unknown): Promise<Response<T>> {
  try {
    const response = (await chrome.runtime.sendMessage(message)) as Response<T>
    return response ?? fail('no_response', '后台无响应')
  } catch (error) {
    return fail('send_failed', error instanceof Error ? error.message : String(error))
  }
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
function renderModelRows(
  tbody: HTMLTableSectionElement,
  models: readonly ModelRow[],
): void {
  tbody.textContent = ''
  for (const model of models) addModelRow(tbody, model)
  if (models.length === 0) {
    const tr = document.createElement('tr')
    const td = document.createElement('td')
    td.colSpan = 3
    td.className = 'empty'
    td.textContent = '目录为空（仍可直接发送目录外的模型 ID）'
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
  idInput.placeholder = '模型 ID（必填）'
  idInput.value = model?.modelId ?? ''
  idTd.appendChild(idInput)

  const nameTd = document.createElement('td')
  const nameInput = document.createElement('input')
  nameInput.type = 'text'
  nameInput.className = 'model-id m-name'
  nameInput.placeholder = '显示名称（可选）'
  nameInput.value = model?.displayName ?? ''
  nameTd.appendChild(nameInput)

  const actionTd = document.createElement('td')
  const remove = document.createElement('button')
  remove.className = 'danger small'
  remove.textContent = '删除'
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
} {
  const rows = Array.from(tbody.querySelectorAll('tr')).filter(
    (tr) => !tr.querySelector('.empty'),
  )
  const models: ModelRow[] = []
  const errors: string[] = []
  rows.forEach((tr, index) => {
    const id = (tr.querySelector('.m-id') as HTMLInputElement | null)?.value.trim() ?? ''
    const name = (tr.querySelector('.m-name') as HTMLInputElement | null)?.value.trim() ?? ''
    if (!id && !name) return
    if (!id) {
      errors.push(`模型 ${index + 1}: 模型 ID 不能为空。`)
      return
    }
    models.push(name ? { modelId: id, displayName: name } : { modelId: id })
  })
  // 再走一次规格校验器（保证错误文案与单测一致）
  const validation = validateModelCatalog(models)
  if (!validation.ok) errors.push(...validation.errors)
  return { models, errors }
}

/** 合并拉取到的模型（去重追加，不覆盖用户已填目录）。 */
function mergeFetchedModels(tbody: HTMLTableSectionElement, fetched: string[]): number {
  const { models } = collectModels(tbody)
  const existing = new Set(models.map((m) => m.modelId))
  const additions = fetched.filter((id) => !existing.has(id))
  renderModelRows(tbody, [
    ...models,
    ...additions.map((modelId) => ({ modelId })),
  ])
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
  errorEl.textContent = `已获取 ${models.length} 个模型，新增 ${added} 个（已保留原有目录）`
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

  const models: ModelRow[] =
    override.models ?? entry.defaultModels.map((modelId) => ({ modelId }))
  renderModelRows(bModels, models)

  const hasCredential = credentialIds.includes(entry.id)
  bKey.value = ''
  bKey.placeholder = hasCredential ? '已保存密钥，留空则保持不变' : entry.apiKeyEnvVar
  bEnvHint.textContent = hasCredential
    ? '已在本机保存该提供商的 API 密钥；留空不修改。'
    : `未检测到环境变量。请填写 API 密钥，或设置环境变量 ${entry.apiKeyEnvVar}。`
  bCredentialHint.textContent = hasCredential
    ? '✓ 已保存凭据（密钥不会回显）'
    : ''
  bUrlHint.textContent = entry.endpointPath
    ? `默认地址：${entry.baseUrl}；端点路径：${entry.endpointPath}`
    : `默认地址：${entry.baseUrl}`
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
    ? 'Anthropic Messages 协议不提供模型列表端点，请从内置清单选择或手动添加模型。'
    : entry.supportsModelListing
      ? '调用提供商 /models 接口拉取可用模型'
      : '该提供商未提供模型列表端点，请手动添加模型'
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
  const entry = currentEntry()
  const { models, errors } = collectModels(bModels)
  if (errors.length > 0) {
    bError.textContent = errors.join('\n')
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
  bStatus.textContent = '已保存'
  loadBuiltinPanel()
  bStatus.textContent = '已保存'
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
    edit.className = 'small'
    edit.textContent = '编辑'
    edit.addEventListener('click', () => startEditCustom(provider))

    const remove = document.createElement('button')
    remove.className = 'danger small'
    remove.textContent = '删除'
    remove.addEventListener('click', () => void deleteCustom(provider.providerId))

    actionTd.append(edit, document.createTextNode(' '), remove)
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
  cSubmit.textContent = '创建提供商'
}

/** 把已有记录填回表单，进入编辑模式。 */
function startEditCustom(provider: CustomProvider): void {
  editingId = provider.providerId
  cId.value = provider.providerId
  cName.value = provider.displayName ?? ''
  cUrl.value = provider.apiUrl
  cProtocol.value = provider.apiProtocol
  cKey.value = ''
  cKey.placeholder = '留空则保持已保存的密钥不变'
  renderModelRows(cModels, (provider.models ?? []) as ModelRow[])
  cError.textContent = ''
  cStatus.textContent = ''
  cSubmit.textContent = '保存修改'
  // 切到自定义 Tab，确保用户能看到表单
  activateTab('pane-custom')
  cId.scrollIntoView({ block: 'nearest' })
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
  customProviders = response.data.providers
  credentialIds = credentialIds.filter((id) => id !== providerId)
  if (editingId === providerId) resetCustomForm()
  renderCustomList()
  cStatus.textContent = `已删除 ${providerId}`
}

/** 创建 / 更新自定义提供商。 */
async function submitCustom(): Promise<void> {
  cError.textContent = ''
  cStatus.textContent = ''

  const providerId = cId.value.trim()
  if (!/^[a-z][a-z0-9-]*$/.test(providerId)) {
    cError.textContent = 'Provider ID 必须以小写字母开头。'
    return
  }
  const apiUrl = cUrl.value.trim()
  if (!/^https?:\/\//.test(apiUrl)) {
    cError.textContent = 'API 地址不合法，请以 http(s):// 开头。'
    return
  }
  const { models, errors } = collectModels(cModels)
  if (errors.length > 0) {
    cError.textContent = errors.join('\n')
    return
  }

  // ⚠️ 修复：旧实现用 `[{modelId:''}]` 做校验，必然失败并 return。
  // 规格允许目录为空（SPEC §4.2），这里直接用实际收集到的 models。
  const provider: CustomProvider = {
    providerId,
    displayName: cName.value.trim() || undefined,
    apiUrl,
    apiProtocol: cProtocol.value as ApiProtocol,
    models,
  }

  const isEdit = editingId !== null
  const response = await send<{ providers: CustomProvider[] }>({
    type: isEdit ? 'provider:update' : 'provider:create',
    payload: isEdit
      ? { providerId: editingId, provider }
      : { provider },
  })
  if (!response.ok) {
    cError.textContent = response.error.message
    return
  }
  customProviders = response.data.providers

  if (cKey.value.trim()) {
    const cred = await send({
      type: 'credential:set',
      payload: { providerId, apiKey: cKey.value.trim() },
    })
    if (!cred.ok) {
      cError.textContent = cred.error.message
      return
    }
    if (!credentialIds.includes(providerId)) credentialIds.push(providerId)
  }

  cKey.placeholder = ''
  resetCustomForm()
  renderCustomList()
  cStatus.textContent = isEdit ? `已保存 ${providerId}` : `已创建 ${providerId}`
}

// —— AI 翻译通用设置（SPEC §4.5） ——

const aContext = el<HTMLInputElement>('a-context')
const aAssistant = el<HTMLSelectElement>('a-assistant')
const aRate = el<HTMLInputElement>('a-rate')
const aRich = el<HTMLInputElement>('a-rich')
const aBatchMode = el<HTMLSelectElement>('a-batch-mode')
const aBatchSize = el<HTMLInputElement>('a-batch-size')
const aSystem = el<HTMLTextAreaElement>('a-system')
const aUser = el<HTMLTextAreaElement>('a-user')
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
  aAssistant.textContent = ''
  for (const id of AI_ASSISTANT_IDS) {
    const option = document.createElement('option')
    option.value = id
    option.textContent = id === 'common' ? '通用（common）' : id
    aAssistant.appendChild(option)
  }
}

function fillAiForm(settings: AiCommonSettings): void {
  aContext.checked = settings.enableAiContext
  aAssistant.value = settings.assistantId
  aRate.value = String(toRate(settings))
  aRich.checked = settings.enableRichTranslate
  aBatchMode.value = settings.aiBatch?.mode ?? 'custom'
  aBatchSize.value = String(settings.maxTextGroupLengthPerRequest)
  aSystem.value = settings.systemPrompt
  aUser.value = settings.userPrompt
}

async function loadAiSettings(): Promise<void> {
  const response = await send<AiSettingsData>({
    type: 'ai-settings:get',
    payload: {},
  })
  if (!response.ok) {
    aStatus.textContent = response.error.message
    return
  }
  aiDefaults = response.data.defaults
  currentAiInterval = response.data.value.interval
  currentAiBatch = response.data.value.aiBatch
  fillAiForm(response.data.value)
}

async function saveAiSettings(): Promise<void> {
  const response = await send({
    type: 'ai-settings:set',
    payload: {
      patch: {
        enableAiContext: aContext.checked,
        assistantId: aAssistant.value,
        // interval 沿用原值，只把「每秒请求数」换算回 limit
        limit: fromRate(Number(aRate.value) || 5.6, currentAiInterval),
        enableRichTranslate: aRich.checked,
        aiBatch: { ...(currentAiBatch ?? {}), mode: aBatchMode.value },
        maxTextGroupLengthPerRequest: Number(aBatchSize.value) || 8,
        systemPrompt: aSystem.value,
        userPrompt: aUser.value,
      },
    },
  })
  aStatus.textContent = response.ok ? '已保存' : response.error.message
}

/** 保存时需要保留的 interval / aiBatch 细节（从后台读回）。 */
let currentAiInterval = 1250
let currentAiBatch: AiCommonSettings['aiBatch'] | null = null

async function restoreAiDefaults(): Promise<void> {
  if (!aiDefaults) return
  currentAiInterval = aiDefaults.interval
  currentAiBatch = aiDefaults.aiBatch
  fillAiForm(aiDefaults)
  const response = await send({
    type: 'ai-settings:set',
    payload: { patch: aiDefaults },
  })
  aStatus.textContent = response.ok ? '已恢复默认' : response.error.message
}

// —— 通用设置 ——

const sTarget = el<HTMLInputElement>('s-target')
const sSource = el<HTMLInputElement>('s-source')
const sMode = el<HTMLSelectElement>('s-mode')
const sPosition = el<HTMLSelectElement>('s-position')
const sArea = el<HTMLSelectElement>('s-area')
const sSameLang = el<HTMLInputElement>('s-same-lang')
const sAiTranslated = el<HTMLInputElement>('s-ai-translated')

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
  sTarget.value = String(settings.targetLanguage ?? 'zh-CN')
  sSource.value = String(settings.sourceLanguage ?? 'auto')
  sMode.value = String(settings.translationMode ?? 'dual')
  sPosition.value = String(settings.translationPosition ?? 'after')
  sArea.value = String(settings.translationArea ?? 'body')
  sSameLang.checked = settings.sameLangCheck !== false
  sAiTranslated.checked = settings.aiTranslatedCheck !== false
  fillPreferences(settings)
  // 内置提供商覆盖配置同在该对象里（userSettings 为 looseObject，保留未知键）
  const overrides = settings.builtinProviderOverrides
  builtinOverrides =
    overrides && typeof overrides === 'object'
      ? (overrides as BuiltinOverrides)
      : {}
}

async function saveGeneral(): Promise<void> {
  const response = await send({
    type: 'config:set',
    payload: {
      patch: {
        targetLanguage: sTarget.value.trim() || 'zh-CN',
        sourceLanguage: sSource.value.trim() || 'auto',
        translationMode: sMode.value,
        translationPosition: sPosition.value,
        translationArea: sArea.value,
        sameLangCheck: sSameLang.checked,
        aiTranslatedCheck: sAiTranslated.checked,
      },
    },
  })
  statusEl.textContent = response.ok ? '已保存' : response.error.message
}

// —— 翻译偏好（SPEC §3.1：术语库 / 主题样式 / 语言对 / 站点规则） ——

/**
 * 译文主题取值。
 * 逐项取自 `src/styles/inject.css` 里实际定义的
 * `…-translation-theme-<name>-inner` / `…-wrapper-theme-<name>` 类名；
 * `none` 为原版出厂默认（`generalRule.translationTheme`）。
 */
const TRANSLATION_THEMES: readonly string[] = Object.freeze([
  'none',
  'background',
  'bold',
  'dashedBorder',
  'dotted',
  'grey',
  'highlight',
  'italic',
  'solidBorder',
  'underline',
  'wavy',
  'weakening',
])

const pTheme = el<HTMLSelectElement>('p-theme')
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

function renderThemeOptions(): void {
  pTheme.textContent = ''
  for (const theme of TRANSLATION_THEMES) {
    const option = document.createElement('option')
    option.value = theme
    option.textContent = theme === 'none' ? '无（默认）' : theme
    pTheme.appendChild(option)
  }
}

function renderTermRows(entries: readonly GlossaryEntry[]): void {
  pTerms.textContent = ''
  for (const entry of entries) addTermRow(entry)
  if (entries.length === 0) {
    const tr = document.createElement('tr')
    const td = document.createElement('td')
    td.colSpan = 3
    td.className = 'empty'
    td.textContent = '术语库为空（启用后将回退到内置默认术语表）'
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
  kInput.placeholder = '原文'
  kInput.value = entry?.k ?? ''
  kTd.appendChild(kInput)

  const vTd = document.createElement('td')
  const vInput = document.createElement('input')
  vInput.type = 'text'
  vInput.className = 'model-id t-v'
  vInput.placeholder = '译文'
  vInput.value = entry?.v ?? ''
  vTd.appendChild(vInput)

  const actionTd = document.createElement('td')
  const remove = document.createElement('button')
  remove.className = 'danger small'
  remove.textContent = '删除'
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
  const rows = Array.from(pTerms.querySelectorAll('tr')).filter(
    (tr) => !tr.querySelector('.empty'),
  )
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
  pTheme.value = String(generalRule.translationTheme ?? 'none')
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
          translationTheme: pTheme.value,
          glossaries: terms,
        },
        glossaries: terms,
        enableMachineTranslateTerms: pTermsEnable.checked,
        termsDomainWithSelf: pTermsSelf.checked,
        translationLanguagePairs: pairs,
      },
    },
  })
  pStatus.textContent = response.ok ? '已保存' : response.error.message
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
  pRuleInfo.textContent = `内置规则共 ${total} 条`
  if (!url) {
    pRuleList.textContent = '当前没有可查询的页面'
    return
  }
  if (matched.length === 0) {
    pRuleList.textContent = `当前页面未命中站点规则（${url.slice(0, 70)}）`
    return
  }
  pRuleList.textContent = matched
    .map((rule) => `• ${rule.id} — ${rule.matches.join(', ') || '（无 matches 字段）'}`)
    .join('\n')
  pRuleList.style.whiteSpace = 'pre-wrap'
}

// —— Tab / 初始化 ——

function activateTab(panelId: string): void {
  for (const tab of Array.from(document.querySelectorAll<HTMLElement>('.tab'))) {
    tab.classList.toggle('active', tab.dataset.panel === panelId)
  }
  for (const panel of Array.from(document.querySelectorAll<HTMLElement>('.panel'))) {
    panel.classList.toggle('active', panel.id === panelId)
  }
}

function setupTabs(): void {
  for (const tab of Array.from(document.querySelectorAll<HTMLElement>('.tab'))) {
    tab.addEventListener('click', () => activateTab(tab.dataset.panel ?? ''))
  }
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
  customProviders = response.data.providers
  credentialIds = response.data.credentialIds
  renderCustomList()
}

function bindEvents(): void {
  bProvider.addEventListener('change', () => loadBuiltinPanel())
  bProtocol.addEventListener('change', () => updateFetchAvailability())
  el<HTMLButtonElement>('b-restore').addEventListener('click', () => {
    renderModelRows(
      bModels,
      currentEntry().defaultModels.map((modelId) => ({ modelId })),
    )
    bStatus.textContent = '已恢复默认模型（记得点保存）'
  })
  el<HTMLButtonElement>('b-add').addEventListener('click', () => addModelRow(bModels))
  bFetch.addEventListener('click', () =>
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

  el<HTMLButtonElement>('c-add').addEventListener('click', () => addModelRow(cModels))
  el<HTMLButtonElement>('c-fetch').addEventListener('click', () =>
    void fetchModels(cModels, cError, {
      providerId: cId.value.trim() || undefined,
      apiUrl: cUrl.value.trim(),
      apiProtocol: cProtocol.value,
      apiKey: cKey.value.trim() || undefined,
    }),
  )
  cSubmit.addEventListener('click', () => void submitCustom())
  el<HTMLButtonElement>('c-cancel').addEventListener('click', () => resetCustomForm())

  el<HTMLButtonElement>('a-save').addEventListener('click', () => void saveAiSettings())
  el<HTMLButtonElement>('a-restore').addEventListener('click', () => void restoreAiDefaults())
  el<HTMLButtonElement>('save').addEventListener('click', () => void saveGeneral())

  el<HTMLButtonElement>('p-terms-add').addEventListener('click', () => addTermRow())
  el<HTMLButtonElement>('p-save').addEventListener('click', () => void savePreferences())
  el<HTMLButtonElement>('p-rule-query').addEventListener('click', () => void querySiteRules())
}

/**
 * 侧栏分区导航（第三十六轮 UI 重做）：点击或滚动时高亮当前卡片。
 * 纯展示层，不参与配置读写；`.nav-item` 缺失时安全退化（老模板兼容）。
 */
function setupNav(): void {
  const links = Array.from(document.querySelectorAll<HTMLElement>('.nav-item'))
  if (links.length === 0) return
  const setActive = (id: string): void => {
    for (const link of links) link.classList.toggle('active', link.dataset.nav === id)
  }
  for (const link of links) {
    link.addEventListener('click', () => setActive(link.dataset.nav ?? ''))
  }
  if (typeof IntersectionObserver === 'undefined') return
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) setActive(entry.target.id)
      }
    },
    { rootMargin: '-8% 0px -78% 0px', threshold: 0 },
  )
  for (const link of links) {
    const target = document.getElementById(link.dataset.nav ?? '')
    if (target) observer.observe(target)
  }
}

async function init(): Promise<void> {
  renderProviderOptions()
  renderAssistantOptions()
  renderThemeOptions()
  setupTabs()
  setupNav()
  bindEvents()
  resetCustomForm()

  await loadGeneral()
  loadBuiltinPanel()
  await loadCustomProviders()
  await loadAiSettings()
}

void init()
