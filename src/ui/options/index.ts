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
import {
  CATALOG_BASE_URL,
  type CatalogItem,
  loadCatalog,
  resolveCatalogText,
} from './catalog-source.ts'
import {
  aiAssistantSchema,
  applyAssistantMatches,
  createCustomAssistant,
  diffAssistantMatches,
  isOnlyTranslation,
  mergeAssistantAiBatch,
  saveCustomAssistant,
  setOnlyTranslation,
  sortAssistantsByPriority,
  syncAssistantIds,
  type AiAssistant,
  type AiAssistantsMatches,
} from '../../shared/schema/ai-assistant.ts'
import { createAssistantPromptSection, type AssistantPromptHandle } from './ai-assistant-prompt.ts'
import {
  createWebsiteRulesSection,
  type WebsiteRulesSectionHandle,
  type WebsiteRulesSectionOptions,
} from './ai-assistant-rules.ts'
import { confirmDialog } from '../components/confirm-dialog.ts'
import { setupDrawerResize } from './drawer-resize.ts'
import {
  createServiceIconElement,
  getBrandIconUrl,
  renderServiceIconSvg,
  svgToDataUri,
} from '../../shared/providers/service-icons.ts'
import { createSelectReplacement } from '../options-modern/general-layout.ts'
import { STORAGE_KEYS } from '../../shared/constants.ts'
import {
  isValidCustomProviderId,
  parseCustomProviders,
} from '../../shared/schema/custom-provider.ts'
import { aiCommonSettingsSchema } from '../../shared/schema/ai-common-settings.ts'
import { LANGUAGES, languageLabel, languageName, orderLanguages } from '../../shared/languages.ts'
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
import type { AiCommonSettings } from '../../shared/schema/ai-common-settings.ts'
import type { CustomProvider } from '../../shared/schema/custom-provider.ts'
import {
  richTranslateModeKey,
  readRichTranslateDisplayValue,
  type ServiceRichTranslateOverride,
} from '../../shared/schema/service-rich-translate.ts'
import type { ConfigHistoryEntry } from '../../shared/schema/config-history.ts'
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
  const configured = String(response.data.value.interfaceLanguage ?? '').trim()
  // 目录条目（AI 专家 / 术语库）的文案回退也按这个语言（原版 `hK()`，
  // `entry.js:128375-128381` 传的是 `config.interfaceLanguage`）。
  interfaceLanguage =
    configured && isInterfaceLanguage(configured) ? configured : optionsInterfaceLanguage()
  if (!configured || !isInterfaceLanguage(configured)) {
    renderAiBuiltinExperts()
    renderTermsCatalog()
    return
  }
  if (configured === optionsInterfaceLanguage()) {
    renderAiBuiltinExperts()
    renderTermsCatalog()
    return
  }
  if (await loadUiLocale(configured)) {
    applyI18n(document)
    // ⚠️ 2026-12-06（F-260）：`i18n.ts` 被 esbuild **分别**打进 `options.js` 与
    //   `options-modern-shell.js` 两个 bundle，各自有独立的 `overrideMessages`
    //   模块状态 ⇒ 外壳的 `t()` 读不到这里的覆盖表，卡片标题仍走浏览器语言。
    //   用 localStorage 把已解析的语言传给外壳（与 `settingsPageTheme` 同法）。
    try {
      localStorage.setItem(STORAGE_KEYS.interfaceLanguage, configured)
    } catch {
      /* localStorage 不可用时忽略 */
    }
  }
  renderAiBuiltinExperts()
  renderTermsCatalog()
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
  /** 默认模型（用于翻译；其余仅列出）。2026-11-29 用户要求 9。 */
  model?: string
  /**
   * 该提供商自己的 AI 通用设置（存 `builtinProviderOverrides[id].aiSettings`，
   * 由 `service-ai-settings:set` 写入）。此处只读，用来判断「用户是否已保存过
   * 该服务的设置」（决定要不要叠加出厂默认值）。
   */
  aiSettings?: Record<string, unknown>
  /**
   * 服务显示名称（用户 2026-11-30 要求 3）。
   *
   * 第三方模型提供商同样允许自定义名称，「翻译服务」列表与 popup 服务下拉
   * 都以它列出；留空 ⇒ 回退目录里的 `entry.name`（原版服务名）。
   */
  displayName?: string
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
/** 后台的结构化失败原因（`provider-models.ts:classifyFetchError`）。 */
interface FetchErrorInfo {
  code:
    | 'auth'
    | 'no_models_endpoint'
    | 'rate_limited'
    | 'server_error'
    | 'timeout'
    | 'network'
    | 'generic'
    | 'empty_list'
    | 'no_endpoint_protocol'
  params?: { status?: number; message?: string }
  fallback: string
}

/** 键 → `code` 的 i18n 映射（`server_error` / `generic` 需要插值，单独处理）。 */
const FETCH_ERROR_KEYS: Record<string, string> = {
  auth: 'ui_eef52429',
  no_models_endpoint: 'ui_3dcc249b',
  rate_limited: 'ui_c62c7bc0',
  timeout: 'ui_6606fcb0',
  network: 'ui_168dc8dc',
  empty_list: 'ui_e2c0ab1b',
  no_endpoint_protocol: 'ui_6fc597f1',
}

/**
 * 把后台的结构化失败原因渲染成本地化文案。
 *
 * 返回 `null` 表示无法本地化（调用方用后台的 `fallback` 中文）。
 */
function localizeFetchError(info?: FetchErrorInfo): string | null {
  if (!info) return null
  const key = FETCH_ERROR_KEYS[info.code]
  if (key) return t(key)
  if (info.code === 'server_error') {
    return t('ui_0ae52314', String(info.params?.status ?? ''))
  }
  if (info.code === 'generic') {
    return info.params?.message ? t('ui_c9694d0a', info.params.message) : t('ui_c1d5f838')
  }
  return null
}

interface FetchModelsData {
  models: string[]
  /** 模型能力信息（OpenRouter 等提供；只用于选择弹窗展示）。 */
  metas?: {
    id: string
    name?: string
    contextLength?: number
    reasoning?: boolean
    vision?: boolean
  }[]
  error?: string
  /** 失败原因的结构化描述（F-264：UI 按 code 选 i18n 键）。 */
  errorInfo?: FetchErrorInfo
}

// —— 会话状态 ——
let builtinOverrides: BuiltinOverrides = {}
let credentialIds: string[] = []
let customProviders: CustomProvider[] = []
/** 正在编辑的自定义 Provider ID；null = 创建模式。 */
let editingId: string | null = null

// —— 通用 DOM ——
// ⚠️ 2026-12-05（F-184）：原版 v2 **没有「保存通用设置」按钮**（改即存），
// 但保存失败必须可见 ⇒ 保留 `#save-status` 作为错误出口（不占布局）。
// 仍用可空写法：`el()` 找不到元素会 throw 并中断整个 `init()`（已踩过）。
const statusEl = document.getElementById('save-status') as HTMLSpanElement | null
const bProvider = el<HTMLSelectElement>('b-provider')
const bName = el<HTMLInputElement>('b-name')
const bKey = el<HTMLInputElement>('b-key')
const bUrl = el<HTMLInputElement>('b-url')
const bProtocol = el<HTMLSelectElement>('b-protocol')
const bRegionHint = el<HTMLDivElement>('b-region-hint')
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

/** 当前选中的内置提供商。 */
function currentEntry(): ProviderCatalogEntry {
  const entry = BUILTIN_PROVIDER_CATALOG.find((p) => p.id === bProvider.value)
  return entry ?? BUILTIN_PROVIDER_CATALOG[0]
}

/**
 * 渲染模型目录表格。
 *
 * @param models 模型清单
 * @param defaultModelId 默认模型（用于翻译；其余仅列出）—— 用户 2026-11-29 要求 9
 */
function renderModelRows(
  tbody: HTMLTableSectionElement,
  models: readonly ModelRow[],
  defaultModelId?: string,
): void {
  tbody.textContent = ''
  // 未指定默认时取第一个（与原版 `models[0]` 的既有语义一致）
  const fallback = models[0]?.modelId
  for (const model of models) {
    addModelRow(tbody, model, (defaultModelId ?? fallback) === model.modelId)
  }
  if (models.length === 0) {
    const tr = document.createElement('tr')
    const td = document.createElement('td')
    td.colSpan = 3
    td.className = 'empty'
    // ⚠️ 2026-12-12（F-362）：原文案是「目录为空（仍可直接发送目录外的模型 ID）」——
    //   那条**已被 F-360 的裁决作废**（保存时至少要有一个模型）⇒ 改成
    //   「尚未添加模型」的**操作指引**，不再讲协议层的事。
    td.textContent = t('ui_36ff4521')
    tr.appendChild(td)
    tbody.appendChild(tr)
  }
}

/**
 * 追加一行模型编辑控件。
 *
 * @param isDefault 该行是否为「默认模型」（用户 2026-11-29 要求 9：默认模型用于
 *   翻译，其余仅列出 —— 原版服务配置里的 `model` 字段是单值 `Dg.model`，
 *   目录 `models` 只是候选清单）。
 */
function addModelRow(tbody: HTMLTableSectionElement, model?: ModelRow, isDefault = false): void {
  // 空目录的占位行先移除
  const placeholder = tbody.querySelector('.empty')
  if (placeholder) tbody.textContent = ''

  const tr = document.createElement('tr')
  if (isDefault) tr.dataset.modelDefault = 'true'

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

  // ⚠️ 2026-12-12（F-362，用户要求「选择模型 ID 后，显示名称请自动填写为模型 ID」）：
  //   模型 ID 一变，显示名称**自动同步**成它。
  //
  //   判据 = 「显示名称为空 **或** 仍等于**上一个**模型 ID」⇒
  //   - 用户刚输入 ID、显示名还空 ⇒ 填成新 ID ✓
  //   - 自动填过一次后用户又改了 ID ⇒ 显示名仍等于旧 ID ⇒ 跟着更新 ✓
  //   - 用户**手动**填了显示名（不等于旧 ID）⇒ **不覆盖** ✓
  //
  //   ⇒ 只需要记住「上一个模型 ID」，不需要额外的标记位。
  let lastModelId = idInput.value
  idInput.addEventListener('input', () => {
    const nextId = idInput.value
    const currentName = nameInput.value
    if (!currentName || currentName === lastModelId) {
      nameInput.value = nextId
    }
    lastModelId = nextId
  })

  const actionTd = document.createElement('td')
  actionTd.className = 'model-actions'

  // 「设为默认」（用户要求 9）：默认模型用于翻译，其余仅列出。
  // 原版 `Dg.model`（服务级单值）决定实际请求的模型。
  const markDefault = document.createElement('button')
  markDefault.type = 'button'
  markDefault.className = 'small model-default'
  markDefault.textContent = isDefault ? t('ui_a351bdf3') : t('ui_536a009a')
  markDefault.setAttribute('aria-label', t('ui_8b9a52b3'))
  markDefault.setAttribute('aria-pressed', isDefault ? 'true' : 'false')
  if (isDefault) markDefault.disabled = true
  markDefault.addEventListener('click', () => {
    // 单选语义：清掉其它行的默认标记
    for (const other of Array.from(tbody.querySelectorAll<HTMLTableRowElement>('tr'))) {
      delete other.dataset.modelDefault
      const btn = other.querySelector<HTMLButtonElement>('.model-default')
      if (!btn) continue
      btn.disabled = false
      btn.textContent = t('ui_536a009a')
      btn.setAttribute('aria-pressed', 'false')
    }
    tr.dataset.modelDefault = 'true'
    markDefault.disabled = true
    markDefault.textContent = t('ui_a351bdf3')
    markDefault.setAttribute('aria-pressed', 'true')
  })

  const remove = document.createElement('button')
  remove.type = 'button'
  remove.className = 'danger small'
  remove.textContent = t('ui_3755f56f')
  remove.setAttribute('aria-label', t('ui_6beba5a3'))
  remove.addEventListener('click', () => {
    const wasDefault = tr.dataset.modelDefault === 'true'
    tr.remove()
    if (tbody.querySelectorAll('tr').length === 0) {
      renderModelRows(tbody, [])
      return
    }
    // 默认模型被删 ⇒ 顺位给第一行（不留「无默认」状态）
    if (wasDefault) {
      const first = tbody.querySelector<HTMLTableRowElement>('tr:not(.empty)')
      const btn = first?.querySelector<HTMLButtonElement>('.model-default')
      if (first && btn) {
        first.dataset.modelDefault = 'true'
        btn.disabled = true
        btn.textContent = t('ui_a351bdf3')
        btn.setAttribute('aria-pressed', 'true')
      }
    }
  })
  actionTd.append(markDefault, remove)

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
  /**
   * 用户在界面上标为「默认」的模型 ID（用户 2026-11-29 要求 9）。
   *
   * `undefined` = 目录里没有默认标记（调用方回退到第一个模型，与原版
   * `models[0]` 的既有行为一致）。
   */
  defaultModelId?: string
} {
  const rows = Array.from(tbody.querySelectorAll('tr')).filter((tr) => !tr.querySelector('.empty'))
  const models: ModelRow[] = []
  const errors: string[] = []
  const invalidRows: HTMLTableRowElement[] = []
  let defaultModelId: string | undefined
  rows.forEach((tr, index) => {
    const id = (tr.querySelector('.m-id') as HTMLInputElement | null)?.value.trim() ?? ''
    const name = (tr.querySelector('.m-name') as HTMLInputElement | null)?.value.trim() ?? ''
    if (!id && !name) return
    if (!id) {
      errors.push(t('ui_e0cf1adc', index + 1))
      invalidRows.push(tr)
      return
    }
    if (tr.dataset.modelDefault === 'true') defaultModelId = id
    models.push(name ? { modelId: id, displayName: name } : { modelId: id })
  })
  // 再走一次规格校验器（保证错误文案与单测一致）
  const validation = validateModelCatalog(models)
  if (!validation.ok) errors.push(...validation.errors)
  return { models, errors, invalidRows, defaultModelId }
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
  const { models, defaultModelId } = collectModels(tbody)
  const existing = new Set(models.map((m) => m.modelId))
  const additions = fetched.filter((id) => !existing.has(id))
  // ⚠️ 2026-12-12（F-362，用户要求「选择模型 ID 后，显示名称请自动填写为模型 ID」）：
  //   从「获取可用模型」勾选进来的模型**已经有 ID** ⇒ 显示名称直接填成它。
  renderModelRows(
    tbody,
    [...models, ...additions.map((modelId) => ({ modelId, displayName: modelId }))],
    defaultModelId,
  )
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
  const { models, error, errorInfo } = response.data
  if (error) {
    // ⚠️ 失败时**不清空、不覆盖**用户已填写的模型目录。
    // ⚠️ 2026-12-06（F-264）：`error` 是后台给的中文回退；能拿到 `errorInfo`
    //   就按 `code` 走 UI 侧的 `t()` 渲染（后台没有多语言表）。
    errorEl.textContent = localizeFetchError(errorInfo) ?? error
    return
  }
  // 空列表没有可选项 ⇒ 不必弹一个全是「取消」的弹窗。
  if (models.length === 0) {
    errorEl.className = 'ok'
    errorEl.textContent = t('ui_f7534646', 0, 0)
    window.setTimeout(() => {
      errorEl.className = 'error'
      errorEl.textContent = ''
    }, 5000)
    return
  }
  // 用户 2026-11-30 要求 A：先把候选列出来让用户勾选，**确定**后才写进目录。
  const picked = await pickModels(models, collectModels(tbody).models, response.data.metas)
  if (picked === null) return // 取消 ⇒ 目录一格不动
  const added = mergeFetchedModels(tbody, picked)
  errorEl.className = 'ok'
  errorEl.textContent = t('ui_f7534646', models.length, added)
  window.setTimeout(() => {
    errorEl.className = 'error'
    errorEl.textContent = ''
  }, 5000)
}

// —— 「选择模型」弹窗（用户 2026-11-30 要求 A）——

const modelPicker = el<HTMLDialogElement>('model-picker')
const modelPickerList = el<HTMLDivElement>('model-picker-list')
const modelPickerError = el<HTMLDivElement>('model-picker-error')
const modelPickerCount = el<HTMLSpanElement>('model-picker-count')

/** 弹窗关闭时交给调用方的结果（`null` = 取消）。 */
let modelPickerResolve: ((value: string[] | null) => void) | null = null

function syncPickerCount(): void {
  const boxes = [...modelPickerList.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')]
  const checked = boxes.filter((box) => box.checked).length
  const onlySelected = el<HTMLButtonElement>('model-picker-only-selected')
  // 没有勾选时「只看已选」点了也是空列表 ⇒ 置灰
  onlySelected.disabled = checked === 0 && onlySelected.getAttribute('aria-pressed') !== 'true'
  // 目标版式：「已选 162/共 162」
  modelPickerCount.textContent = t('ui_5a9b3c47', checked, boxes.length)
  const apply = el<HTMLButtonElement>('model-picker-apply')
  apply.disabled = checked === 0
}

function closePicker(value: string[] | null): void {
  const resolve = modelPickerResolve
  modelPickerResolve = null
  if (typeof modelPicker.close === 'function') modelPicker.close()
  resolve?.(value)
}

/** 选择弹窗里的模型条目（id + 接口给的能力信息）。 */
interface PickerModel {
  id: string
  name?: string
  contextLength?: number
  reasoning?: boolean
  vision?: boolean
}

/** 当前弹窗的完整候选（搜索过滤只改 DOM 显隐，勾选状态不丢）。 */
let pickerModels: PickerModel[] = []

/**
 * 「128K」「1M」这类紧凑上下文长度文案（弹窗空间小，不写全数字）。
 *
 * ⚠️ 按 **1024** 进制换算：接口返回的是 `131072` / `1048576` 这类 2 的幂，
 * 用 1000 会显示成「131K」—— 与厂商宣传的「128K」对不上，用户会以为读错了数。
 */
function formatContext(tokens: number | undefined): string {
  if (!tokens || !Number.isFinite(tokens) || tokens <= 0) return ''
  const units: [number, string][] = [
    [1024 * 1024, 'M'],
    [1024, 'K'],
  ]
  for (const [size, suffix] of units) {
    if (tokens >= size) {
      const value = tokens / size
      const shown = value >= 10 ? Math.round(value) : Math.round(value * 10) / 10
      return `${shown}${suffix}`
    }
  }
  return String(tokens)
}

/**
 * 建一行候选：复选框 + 名称（+ 模型 id）+ 能力标签。
 *
 * 行的 `dataset.search` 存好待搜索的小写串（名称 + id），
 * 过滤时只切 `hidden`，不重建 DOM ⇒ 勾选状态不会因输入而丢。
 */
function buildPickerRow(model: PickerModel, isExisting: boolean): HTMLLabelElement {
  const label = document.createElement('label')
  label.className = 'model-picker-item'
  if (isExisting) label.classList.add('is-existing')
  label.dataset.search = `${model.name ?? ''} ${model.id}`.toLowerCase()

  const box = document.createElement('input')
  box.type = 'checkbox'
  box.value = model.id
  // 已在目录的不预勾：本次勾选才代表「要加进目录」
  box.checked = false
  box.addEventListener('change', syncPickerCount)

  // 中间槽：名称 + 能力标签**同行**（目标版式「名称  1M·推理·图片」）
  const body = document.createElement('div')
  body.className = 'model-picker-body'

  const title = document.createElement('span')
  title.className = 'model-picker-name'
  // 名称与 id 不同时主标题用名称（OpenRouter：「DeepSeek: V4.1 Flash」），
  // 否则用 id —— 名称列永远有可见文字。
  title.textContent = model.name || model.id
  title.title = model.name && model.name !== model.id ? `${model.name}\n${model.id}` : model.id
  body.appendChild(title)

  const chips: string[] = []
  if (model.contextLength) chips.push(formatContext(model.contextLength))
  if (model.reasoning) chips.push(t('ui_6f2a8b41'))
  if (model.vision) chips.push(t('ui_7b3c9d52'))
  if (chips.length > 0) {
    const tags = document.createElement('span')
    tags.className = 'model-picker-tags'
    for (const chip of chips) {
      const tag = document.createElement('span')
      tag.className = 'model-picker-tag'
      tag.textContent = chip
      tags.appendChild(tag)
    }
    body.appendChild(tags)
  }

  // 右侧来源列：**永远渲染**。网关只回 `{id}`（无能力字段）时，
  // 这列就是这一行唯一的额外信息 —— 否则整行只剩一个 id，看着像空行
  // （用户 2026-11-30：「每行能力标签也没看到」）。
  const side = document.createElement('span')
  side.className = 'model-picker-side'
  side.textContent = isExisting ? t('ui_4c7d9e12') : t('ui_8d1f2a63')

  label.append(box, body, side)
  return label
}

/** 按当前搜索词 + 「只看已选」开关重刷列表显隐。 */
function refreshPickerFilter(): void {
  filterPickerRows(el<HTMLInputElement>('model-picker-search').value)
}

/** 按搜索框的值过滤已渲染的行（包含式、忽略大小写；可叠加「只看已选」）。 */
function filterPickerRows(keyword: string): void {
  const needle = keyword.trim().toLowerCase()
  const onlySelected =
    el<HTMLButtonElement>('model-picker-only-selected').getAttribute('aria-pressed') === 'true'
  let visible = 0
  for (const row of modelPickerList.querySelectorAll<HTMLElement>('.model-picker-item')) {
    const box = row.querySelector<HTMLInputElement>('input[type="checkbox"]')
    const keywordHit = needle === '' || (row.dataset.search ?? '').includes(needle)
    const selectedHit = !onlySelected || box?.checked === true
    const hit = keywordHit && selectedHit
    row.hidden = !hit
    if (hit) visible += 1
  }
  const empty = modelPickerList.querySelector<HTMLElement>('.model-picker-empty')
  if (empty) empty.hidden = visible > 0
  else if (visible === 0 && pickerModels.length > 0) {
    const hint = document.createElement('div')
    hint.className = 'model-picker-empty'
    hint.dataset.filterEmpty = 'true'
    hint.textContent = t('ui_3c6d7e89', keyword.trim())
    modelPickerList.appendChild(hint)
  }
  if (visible > 0) modelPickerList.querySelector('[data-filter-empty]')?.remove()
}

/**
 * 列出候选模型让用户勾选（用户 2026-11-30 要求：搜索 + 能力标签）。
 *
 * 已在目录里的模型照样列出、但**默认不勾**并标注「已在目录」
 * —— 用户想补哪几个就勾哪几个；全选会把重复项也勾上，
 * 由 `mergeFetchedModels()` 去重（它按 modelId 过滤）。
 *
 * @returns 勾选的模型 id；取消返回 `null`
 */
function pickModels(
  models: readonly string[],
  existing: readonly { modelId: string }[],
  metas?: readonly {
    id: string
    name?: string
    contextLength?: number
    reasoning?: boolean
    vision?: boolean
  }[],
): Promise<string[] | null> {
  return new Promise((resolve) => {
    // 上一次没关干净（极端时序）⇒ 先结算旧的，避免 Promise 悬挂
    modelPickerResolve?.(null)
    modelPickerResolve = resolve
    modelPickerError.textContent = ''
    modelPickerList.textContent = ''

    const byId = new Map((metas ?? []).map((m) => [m.id, m]))
    pickerModels = models.map((id) => {
      const meta = byId.get(id)
      return meta ? { ...meta, id } : { id }
    })

    const known = new Set(existing.map((m) => m.modelId))
    if (pickerModels.length === 0) {
      const empty = document.createElement('div')
      empty.className = 'model-picker-empty'
      empty.textContent = t('ui_2a8b4c61')
      modelPickerList.appendChild(empty)
    }
    const fragment = document.createDocumentFragment()
    for (const model of pickerModels) {
      fragment.appendChild(buildPickerRow(model, known.has(model.id)))
    }
    modelPickerList.appendChild(fragment)

    const search = el<HTMLInputElement>('model-picker-search')
    search.value = ''
    el<HTMLButtonElement>('model-picker-only-selected').setAttribute('aria-pressed', 'false')
    filterPickerRows('')
    syncPickerCount()
    if (typeof modelPicker.showModal === 'function') modelPicker.showModal()
    // 打开即聚焦搜索框：100+ 模型时用户第一动作几乎总是搜名字
    search.focus()
  })
}

function setupModelPicker(): void {
  // 搜索：包含式、忽略大小写（用户要求「支持包含式模糊匹配」）。
  el<HTMLInputElement>('model-picker-search').addEventListener('input', () => {
    refreshPickerFilter()
  })
  // 全选 / 取消全选只作用于**当前可见**的行 —— 搜「gemini」后点全选，
  // 不该把 400 多个无关模型一起勾上（用户按名字筛完就要批量选那几个）。
  el<HTMLButtonElement>('model-picker-all').addEventListener('click', () => {
    for (const row of modelPickerList.querySelectorAll<HTMLElement>('.model-picker-item')) {
      if (row.hidden) continue
      const box = row.querySelector<HTMLInputElement>('input[type="checkbox"]')
      if (box) box.checked = true
    }
    syncPickerCount()
    refreshPickerFilter()
  })
  el<HTMLButtonElement>('model-picker-none').addEventListener('click', () => {
    for (const row of modelPickerList.querySelectorAll<HTMLElement>('.model-picker-item')) {
      if (row.hidden) continue
      const box = row.querySelector<HTMLInputElement>('input[type="checkbox"]')
      if (box) box.checked = false
    }
    syncPickerCount()
    refreshPickerFilter()
  })
  // 「只看已选」是个开关（目标版式里跟在全不选后面）：按下后列表只剩
  // 已勾选的行，方便核对「我到底选了哪些」再点应用。
  const onlySelectedBtn = el<HTMLButtonElement>('model-picker-only-selected')
  onlySelectedBtn.addEventListener('click', () => {
    const next = onlySelectedBtn.getAttribute('aria-pressed') !== 'true'
    onlySelectedBtn.setAttribute('aria-pressed', String(next))
    refreshPickerFilter()
    syncPickerCount()
  })
  el<HTMLButtonElement>('model-picker-apply').addEventListener('click', () => {
    const picked = [
      ...modelPickerList.querySelectorAll<HTMLInputElement>('input[type="checkbox"]:checked'),
    ].map((box) => box.value)
    closePicker(picked)
  })
  for (const id of ['model-picker-cancel', 'model-picker-close']) {
    el<HTMLButtonElement>(id).addEventListener('click', () => closePicker(null))
  }
  // 原生 dialog 的关闭路径（Esc / closedby=any 点外部）不经过上面的按钮
  // ⇒ 在这里结算成「取消」，Promise 才不悬挂。
  modelPicker.addEventListener('close', () => {
    if (modelPickerResolve) {
      const resolve = modelPickerResolve
      modelPickerResolve = null
      resolve(null)
    }
  })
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

  // 2026-11-29（用户要求 4）：不再有「站点区域」下拉 —— 区域直接体现在
  // 提供商名称与 API 地址里。这里只把「另一站地址」作为提示给出，
  // 用户想换站直接改上面的 API 地址。
  bRegionHint.textContent =
    entry.alternateBaseUrl && entry.region
      ? t(entry.region === 'global' ? 'ui_7b133234' : 'ui_80dfa00c', entry.alternateBaseUrl)
      : ''

  // 用户 2026-11-30 要求 3：显示名称可自定义（留空 ⇒ 用提供商名称）。
  bName.value = override.displayName ?? ''
  bName.placeholder = entry.name

  const models: ModelRow[] = override.models ?? entry.defaultModels.map((modelId) => ({ modelId }))
  renderModelRows(bModels, models, override.model)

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

/**
 * **显示名称唯一性**校验（2026-12-12 · F-362，用户要求）。
 *
 * ## 为什么需要
 *
 * 用户 2026-12-12：「显示名称也必须唯一，不然界面不好区分」。
 * 「翻译服务」列表里所有 provider 并排显示（分组只有「免费」/「大模型」，
 * 见 `collectServiceRows()`）⇒ 两个 provider 显示同一个名字 ⇒ 两行长得一样，
 * 用户分不清哪个是自己配的那个。
 *
 * ## 参与比较的范围
 *
 * **用户可改名的两类 provider，且跨两类互斥**：
 *
 * | 集合           | 最终显示名                                        |
 * | -------------- | ------------------------------------------------- |
 * | 自定义 provider | `displayName ?? providerId`                        |
 * | 内置目录 provider | `builtinOverrides[id].displayName ?? entry.name`  |
 *
 * ⚠️ **不参与**：① 免费引擎（谷歌/微软/免费翻译服务）—— 在**另一个分组**里
 *   （不同的 `<details>` 折叠块），且显示名固定不可改；
 *   ② 内置 AI 服务（openai / claude / gemini / deepl）—— 我方**没有**它们的
 *   密钥输入界面 ⇒ 用户拿不到凭据 ⇒ 它们**永不出现在列表**里
 *   （`listConfiguredServices()` 要求 `credentials[id].apiKey` 存在）。
 *   ⇒ 这两类不构成「用户造成的重名」。
 *
 * ⚠️ **未配置的内置目录 provider 不参与**：它们不出现在列表里（同样要求
 *   凭据或 override）⇒ 界面上看不见 ⇒ 无需区分。
 *
 * ## 与 Provider ID 唯一性的分工
 *
 * - **Provider ID 唯一**：后端已有校验（`provider:create` / `provider:update`
 *   返回 `duplicate_provider`）⇒ 前端补**预检**（不等后端往返）。
 * - **显示名称唯一**：**纯前端**校验（唯一性的判据需要「全部 provider 的
 *   最终显示名」，前端拿得到全；后端拿不到内置目录的**未配置**项，
 *   而那些项本就不该参与比较）。
 *
 * @param name       待校验的显示名（空 ⇒ 视为「用 id / 目录名」，交由调用方传入最终名）
 * @param selfIds    要**排除自己**的 provider id 集合（编辑态）
 * @returns 冲突的 provider 名（无冲突 ⇒ `null`）
 */
function conflictingDisplayName(name: string, selfIds: string[]): string | null {
  const target = name.trim()
  if (!target) return null
  const self = new Set(selfIds)
  // ① 自定义 provider
  for (const provider of customProviders) {
    if (self.has(provider.providerId)) continue
    const label = (provider.displayName ?? provider.providerId).trim()
    if (label && label === target) return label
  }
  // ② 内置目录 provider（**已配置**的才在列表里 ⇒ 才需要区分）
  for (const entry of BUILTIN_PROVIDER_CATALOG) {
    if (self.has(entry.id)) continue
    const configured = credentialIds.includes(entry.id) || Boolean(builtinOverrides[entry.id])
    if (!configured) continue
    const label = (builtinOverrides[entry.id]?.displayName ?? entry.name).trim()
    if (label && label === target) return label
  }
  return null
}

/**
 * 第三方模型提供商表单的**参数校验**（F-360）。
 *
 * ⚠️ 2026-12-12：此前「第三方模型提供商」点保存**没有任何校验**，
 *   直接就退出了（用户 2026-12-12 反馈）。校验口径取自原版的**必填字段定义**：
 *   `recovery-v1.35.4-unpack/wakaru-unpack/background/ei.js` 的服务属性表里
 *   `apiKey` 与 `model` 都是 `required: true`
 *   （例：`qwen-mt` 的 `apiKey` / `model` 两项；`qwen` 的 `APIKEY` 同样 `required: true`）。
 *   ⚠️ 原版是「字段即时保存 + 浏览器原生 `required` 校验」，
 *   而我方是「保存按钮」⇒ 校验必须显式做。
 *
 * 返回 `ok=false` 时**不改动任何持久状态**，错误文案已写进 `#b-error`。
 */
function validateBuiltinForm(): {
  ok: boolean
  models: ModelRow[]
  defaultModelId?: string
} {
  bError.textContent = ''
  markModelRowErrors(bModels, [], 'b-error')
  const entry = currentEntry()
  const { models, errors, invalidRows, defaultModelId } = collectModels(bModels)
  if (errors.length > 0) {
    bError.textContent = errors.join('\n')
    markModelRowErrors(bModels, invalidRows, 'b-error')
    return { ok: false, models }
  }
  // ① 模型目录必须非空（原版 `model` prop `required: true`）。
  //   ⚠️ 这**收紧了 SPEC §4.2**（「目录为空时目录外的模型 ID 仍可直接发送」）：
  //   那条讲的是**协议层**允许目录为空，**保存表单**这一层要求先配好模型
  //   （用户 2026-12-12 裁决）。SPEC 已同步刷新。
  if (models.length === 0) {
    bError.textContent = t('ui_609eef8e')
    return { ok: false, models }
  }
  // ② API 密钥必填 —— 但**编辑态留空 = 沿用已保存的密钥**（与原版一致）。
  const typedKey = bKey.value.trim()
  const hasStoredKey = credentialIds.includes(entry.id)
  if (!typedKey && !hasStoredKey) {
    bError.textContent = t('ui_e561da9e')
    return { ok: false, models }
  }
  // ③ API 地址若填了必须合法（留空 = 用目录默认地址）。
  const typedUrl = bUrl.value.trim()
  if (typedUrl && !/^https?:\/\//.test(typedUrl)) {
    bError.textContent = t('ui_4f77c3b0')
    return { ok: false, models }
  }
  // ④ **显示名称唯一**（2026-12-12 · F-362，用户要求）：
  //   两个 provider 显示同一个名字 ⇒ 列表里两行长得一样，分不清。
  //   范围 = 用户可改名的两类 provider（自定义 + 内置目录），跨两类互斥。
  //   ⚠️ 留空 ⇒ 用目录名（`entry.name`）⇒ 天然不冲突（目录名彼此不同）
  //   ⇒ 只在**用户填了自定义名**时才需要查重。
  const typedName = bName.value.trim()
  if (typedName) {
    const conflict = conflictingDisplayName(typedName, [entry.id])
    if (conflict) {
      bError.textContent = t('ui_e1dd37d0', conflict)
      return { ok: false, models }
    }
  }
  return { ok: true, models, ...(defaultModelId ? { defaultModelId } : {}) }
}

/** 保存内置提供商配置 + 密钥。返回是否成功（供「保存后自动测速」串联）。 */
async function saveBuiltin(): Promise<boolean> {
  // ⚠️ 2026-12-12（F-360）：**不要清 `#b-status`** ——
  //   保存流程是「校验 → 测速 → 测通了才保存并退出」⇒ 测速提示
  //   （「服务可用，译文示例：…」）才是用户该看到的最后反馈；
  //   此处清空会让它消失。
  const validation = validateBuiltinForm()
  if (!validation.ok) return false
  const entry = currentEntry()
  const models = validation.models
  const defaultModelId = validation.defaultModelId
  const typedKey = bKey.value.trim()
  const typedUrl = bUrl.value.trim()

  const customName = bName.value.trim()
  const override: BuiltinOverride = {
    apiUrl: typedUrl || entry.baseUrl,
    apiProtocol: bProtocol.value as ApiProtocol,
    // 留空 ⇒ 不写该键 ⇒ resolver 回退目录名称（`entry.name`）
    ...(customName ? { displayName: customName } : {}),
    models,
    // 默认模型（用于翻译）；空目录时留空，交由 resolver 回退
    ...(defaultModelId ? { model: defaultModelId } : {}),
  }
  const next: BuiltinOverrides = { ...builtinOverrides, [entry.id]: override }

  const response = await send({
    type: 'config:set',
    payload: { patch: { builtinProviderOverrides: next } },
  })
  if (!response.ok) {
    bError.textContent = t('ui_e9ddd7c3')
    return false
  }
  builtinOverrides = next

  if (typedKey) {
    const cred = await send({
      type: 'credential:set',
      payload: { providerId: entry.id, apiKey: typedKey },
    })
    if (!cred.ok) {
      bError.textContent = t('ui_e9ddd7c3')
      return false
    }
    if (!credentialIds.includes(entry.id)) credentialIds.push(entry.id)
    bKey.value = ''
  }
  return true
}

/**
 * 用户验收路径：对指定服务发一条最小翻译请求，立即验证「配置真的可用」。
 * 走与整页翻译完全相同的后台解析链路（服务 → 凭据注入 → 限流 → 响应解析）。
 *
 * 2026-11-27：按用户要求改为「测速」语义 —— 成功后显示**响应时间**
 * （原版 `options_v2/entry.js:121731`：`Math.max(1, Math.round(performance.now() - 起测点))`
 * ⇒ `${ms} ms`），并把服务名后的状态点置绿；失败则置红并显示错误信息。
 * 「响应时间」列与状态点不是只靠颜色区分（WCAG 1.4.1）：失败时列里显示错误文案。
 */
/**
 * 场景页（划词 / 悬停）的「测试服务」。
 *
 * 原版 `options_v2/entry.js:121260-121320` 的 `verification.onVerify`：
 * 用当前场景服务发一条最小翻译请求，成功显示「服务可用，译文示例：…」+ 时延，
 * 失败显示错误信息。`inherit` 表示跟随网页翻译 ⇒ 用当前默认服务测。
 */
async function verifySceneService(serviceId: string, status: HTMLElement | null): Promise<void> {
  const target = serviceId === 'inherit' ? currentTranslationService : serviceId
  if (status) {
    status.dataset.state = 'busy'
    status.textContent = t('ui_49562bf1')
  }
  const response = await send<{ sample: string; latencyMs?: number }>({
    type: 'service:test',
    payload: { serviceId: target },
  })
  if (!status) return
  if (response.ok) {
    status.dataset.state = 'success'
    // 用户 2026-12-04 要求：「末尾的提示要提示具体的哪个服务名可用」
    // ⇒ 文案改为「{服务名} 服务可用，译文示例：{译文}」。
    const name = configuredServices.find((s) => s.id === target)?.name ?? target
    status.textContent = t('ui_8311c7af', name, response.data.sample)
  } else {
    status.dataset.state = 'error'
    status.textContent = response.error.message
  }
}

/**
 * 读「当前编辑器表单」的配置覆盖值（未保存也生效）。
 *
 * 原版测速走 `_0()`（`options_v2/entry.js:3718698`），它从
 * `ctx.config.rawUserConfig?.translationServices?.[id]` 取当前 UI 状态；
 * 我们此前只传 `serviceId`、由 background 从 storage 读 ⇒ 用户改完表单
 * 点「测速」测的是旧值（F-327）。
 *
 * 判断「哪个表单对应这个 id」：目录提供商看 `b-provider` 的当前值；
 * 自定义提供商看 `cId`。
 */
function currentFormOverride(serviceId: string): {
  apiUrl?: string
  apiProtocol?: string
  model?: string
  apiKey?: string
  models?: { modelId: string }[]
} | null {
  // ⚠️ 2026-12-12（F-360）：模型目录的取法**此前是错的** ——
  //   原实现读 `[data-model-row]` 的 `data-model-id`，
  //   但 `renderModelRows()` 生成的行**没有**这两个属性
  //   （行内是 `input.model-id.m-id`）⇒ 取到的永远是空数组
  //   ⇒ 测速时用不到用户刚填的模型 ⇒ 必然失败。
  //   ⇒ 统一用 `collectModels()`（它读的也是 `.m-id`，与保存路径同源），
  //     **默认模型**也由它一并返回（`defaultModelId`）
  //     —— `data-model-default` 标在 `<tr>` 上、没有 `data-model-id`，
  //     原实现读 `dataset.modelId` 必然是 undefined。
  const readModelRows = (
    tbody: HTMLTableSectionElement,
  ): { models: { modelId: string }[]; defaultModelId?: string } => {
    const { models, defaultModelId } = collectModels(tbody)
    return {
      models: models.map((m) => ({ modelId: m.modelId })),
      ...(defaultModelId ? { defaultModelId } : {}),
    }
  }

  if (editingId !== null && editingId === serviceId) {
    // ⚠️ 2026-12-12（F-361）：只在「**正在编辑的就是这个 provider**」时
    //   才返回自定义表单的当前值。此前条件是
    //   `customProviders.some(p => p.providerId === serviceId)`
    //   ⇒ 只要**任意**自定义 provider 命中就返回**共享表单**的当前值
    //   （`cUrl`/`cKey`/`cModels` 全局只有一张表）
    //   ⇒ 测 A 服务时读到 B 的编辑态表单值（实测：点 PY 的测速，
    //   请求打到了 PX 编辑表单里的地址 8803，而 PY 自己配的是 8802）。
    //   原版口径：`_0()`（`options_v2.js` @4206121）第一句
    //   `if(!n) throw new Error("serviceItem is undefined")`
    //   ⇒ 测速**只认该服务项自己的 config**。
    const apiUrl = cUrl.value.trim()
    const protocol = cProtocol.value
    const key = cKey.value.trim()
    const { models, defaultModelId } = readModelRows(cModels)
    const picked = defaultModelId ?? models[0]?.modelId
    return {
      ...(apiUrl ? { apiUrl } : {}),
      ...(protocol ? { apiProtocol: protocol } : {}),
      ...(key ? { apiKey: key } : {}),
      ...(models.length > 0 ? { models } : {}),
      ...(picked ? { model: picked } : {}),
    }
  }
  if (bProvider.value === serviceId) {
    const apiUrl = bUrl.value.trim()
    const protocol = bProtocol.value
    const key = bKey.value.trim()
    const { models, defaultModelId } = readModelRows(bModels)
    const picked = defaultModelId ?? models[0]?.modelId
    return {
      ...(apiUrl ? { apiUrl } : {}),
      ...(protocol ? { apiProtocol: protocol } : {}),
      ...(key ? { apiKey: key } : {}),
      ...(models.length > 0 ? { models } : {}),
      ...(picked ? { model: picked } : {}),
    }
  }
  return null
}

async function testService(
  serviceId: string,
  status: HTMLElement,
  latency?: HTMLElement,
  dot?: HTMLElement,
  /**
   * 表单当前值（未保存也生效）。
   *
   * ⚠️ 2026-12-08（F-327）：原版测速用 UI 状态
   * （`_0()` 读 `ctx.config.rawUserConfig?.translationServices?.[id]`，
   * `options_v2/entry.js:3718698`），不是落盘配置。此前我们只传 serviceId
   * ⇒ 用户填完密钥/URL/模型点「测速」测的是**旧配置**，必然失败。
   */
  formOverride?: {
    apiUrl?: string
    apiProtocol?: string
    model?: string
    apiKey?: string
    endpointPath?: string
    /** ⚠️ 2026-12-12（F-360）：模型目录（新建态尚未落盘 ⇒ 必须随表单带上）。 */
    models?: { modelId: string }[]
  },
): Promise<boolean> {
  status.textContent = t('ui_49562bf1')
  status.classList.remove('error')
  if (latency) {
    latency.dataset.state = 'busy'
    latency.textContent = t('ui_49562bf1')
  }
  const response = await send<{ sample: string; latencyMs?: number }>({
    type: 'service:test',
    payload: { serviceId, ...(formOverride ? { override: formOverride } : {}) },
  })
  if (response.ok) {
    // 用户 2026-12-04 要求：提示里要写明是哪个服务可用。
    const name = configuredServices.find((s) => s.id === serviceId)?.name ?? serviceId
    status.textContent = t('ui_8311c7af', name, response.data.sample)
    const latencyText = `${response.data.latencyMs ?? 0} ms`
    if (latency) {
      latency.dataset.state = 'success'
      latency.textContent = latencyText
    }
    if (dot) dot.dataset.state = 'ok'
    // 记录结果 ⇒ 列表重绘后绿点**保持**（用户 2026-11-27 明确要求）。
    serviceTestStates.set(serviceId, {
      dotState: 'ok',
      latencyState: 'success',
      latencyText,
    })
    void persistServiceTestStates()
    // ⚠️ 2026-12-12（F-360）：返回**测试是否成功**。
    //   「保存」按钮的串联语义（用户 2026-12-12 要求）：
    //   **校验参数 → 测试成功 → 才退出**。
    //   此前 `testService()` 返回 `void` ⇒ 调用方无法判断
    //   ⇒ 测速失败也 `close()` ⇒ 用户看不到失败原因、以为保存成功。
    return true
  } else {
    status.textContent = response.error.message
    status.classList.add('error')
    if (latency) {
      latency.dataset.state = 'error'
      // ALLOWED-RAW-ERROR: 测速失败要让用户知道**原因**（如「密钥无效」），
      //   这是「用户主动查询类」操作（`service:test`）⇒ 门禁允许显示细节。
      latency.textContent = response.error.message // ALLOWED-RAW-ERROR: 同上
      latency.title = response.error.message // ALLOWED-RAW-ERROR: 同上
    }
    if (dot) dot.dataset.state = 'error'
    // 记录失败 ⇒ 红点保持，直到下次测速成功。
    serviceTestStates.set(serviceId, {
      dotState: 'error',
      latencyState: 'error',
      latencyText: response.error.message,
    })
    void persistServiceTestStates()
    return false
  }
}

/**
 * 设置某个服务的可见性（原版 `translationServices.<id>.visible`）。
 *
 * 原版证据：`options_v2/entry.js:121624` 的 `K(ee, checked)` →
 * `saveSettings({ translationServices: { [id]: { visible: checked } } })`。
 * 本项目把可见性放在用户设置的 `hiddenServices` 列表里（不混进服务定义），
 * 语义等价：关闭后该服务不再出现在 popup 服务下拉 / 功能选择器。
 */
async function setServiceVisible(serviceId: string, visible: boolean): Promise<void> {
  const next = new Set(hiddenServiceIds)
  if (visible) next.delete(serviceId)
  else next.add(serviceId)
  const response = await send({
    type: 'config:set',
    payload: { patch: { hiddenServices: [...next] } },
  })
  if (!response.ok) {
    svcStatus.textContent = t('ui_e9ddd7c3')
    svcStatus.classList.add('error')
    return
  }
  hiddenServiceIds.clear()
  for (const id of next) hiddenServiceIds.add(id)
  svcStatus.classList.remove('error')
  svcStatus.textContent = ''
  renderServiceList(currentTranslationService)
}

/**
 * 设置某个服务的「启用富文本翻译」（2026-12-12 · F-363）。
 *
 * 原版证据：`translationServices.<id>.enableRichTranslate`
 * —— 免费引擎（bing / google）唯一的可配字段（`qi.bing.allProps = [r$]`）。
 *
 * ⚠️ 本项目存在用户设置 `serviceRichTranslate`（服务 id → 三态对象），
 * **各键缺省 = 不覆盖**（用服务出厂值）。
 *
 * ⚠️ **2026-12-12（F-363 续）：原版每个翻译模式各存一份**
 * —— 写入 `NDe()`（`options_v2.js` @4247526）：
 * ```js
 * let i = wSt(e.translationMode, n)   // wSt @4256829：模式 → 键名
 * let o = {translationServices:{[t]:{[n]: r, [i]: r}}}   // ← 同时写两个键
 * ```
 * ⇒ 写一个值时**同时**写「基础键」与「当前模式专属键」。
 * 显示 `HDe()`（@4254326）读的也是「模式专属键优先，缺失才回落基础键」：
 * ```js
 * t.translationMode == "dual" ? (n.dualEnableRichTranslate ?? n.enableRichTranslate)
 *                            : (n.translationEnableRichTranslate ?? n.enableRichTranslate)
 * ```
 * ⇒ **不能只写一个键**：否则会丢掉另一模式已显式设过的值。
 *
 * @param value `undefined` ⇒ **删除**该服务的覆盖（= 原版「恢复为默认设置」
 *   的 `b = {}`：把 `translationServices[id]` 的用户配置清空，回到出厂值）。
 */
async function setServiceRichTranslate(
  serviceId: string,
  value: boolean | undefined,
): Promise<void> {
  const next: Record<string, ServiceRichTranslateOverride> = {
    ...serviceRichTranslate,
  }
  if (value === undefined) {
    delete next[serviceId]
  } else {
    // ⚠️ 对齐原版 `NDe()`：基础键 + 当前模式专属键**一起**写。
    const modeKey = richTranslateModeKey(currentTranslationMode)
    next[serviceId] = {
      ...next[serviceId],
      enableRichTranslate: value,
      [modeKey]: value,
    }
  }
  const response = await send({
    type: 'config:set',
    payload: { patch: { serviceRichTranslate: next } },
  })
  if (!response.ok) {
    svcStatus.textContent = t('ui_e9ddd7c3')
    svcStatus.classList.add('error')
    return
  }
  for (const key of Object.keys(serviceRichTranslate)) delete serviceRichTranslate[key]
  Object.assign(serviceRichTranslate, next)
  svcStatus.classList.remove('error')
  svcStatus.textContent = ''
}

/**
 * 取某个服务「启用富文本翻译」的**显示值**（对齐原版 `HDe()` @4254326）。
 *
 * 模式专属键优先，缺失才回落基础键，最后回落服务出厂值。
 */
function readServiceRichTranslate(
  serviceId: string,
  mode: 'dual' | 'translation',
  fallback: boolean,
): boolean {
  return readRichTranslateDisplayValue(serviceRichTranslate[serviceId], mode, fallback)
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
/** 场景服务分配列表容器（2026-11-27 新增）。 */
const svcAssignmentList = el<HTMLDivElement>('svc-assignment-list')
/** 当前默认服务 id（用于标记「当前默认」）。 */
let currentTranslationService = 'bing'
/**
 * 已隐藏的服务 id 集合（2026-11-27 新增）。
 *
 * 原版证据：`translationServices.<id>.visible`（`options_v2/entry.js:121624` 的 `K()`）
 * —— 关闭后该服务不再出现在 popup 的服务下拉 / 功能选择器。
 */
const hiddenServiceIds = new Set<string>()

/**
 * **服务级「启用富文本翻译」覆盖**（2026-12-12 · F-363）。
 *
 * 原版证据：`translationServices.<id>.enableRichTranslate`
 * （`options_v2.js` 的 `qi.bing.allProps = [r$]`，`r$.name = "enableRichTranslate"`）
 * —— 免费引擎（bing / google）**唯一的可配字段**。
 *
 * ⚠️ **三态**（2026-12-12 · F-363 续）：原版每个翻译模式各存一份 ⇒
 * 值是 `{enableRichTranslate?, dualEnableRichTranslate?, translationEnableRichTranslate?}`，
 * **各键缺省 = 不覆盖**（用服务出厂值，bing / google 均 `true`）。
 */
const serviceRichTranslate: Record<string, ServiceRichTranslateOverride> = {}

/**
 * **当前翻译模式**（`dual` 双语 / `translation` 仅译文）。
 *
 * ⚠️ 原版富文本开关**按模式分叉**（`HDe()` @4254326）⇒ 写入时要知道当前模式。
 * 来源：`settings.translationMode`（`s-mode` 下拉）。
 */
let currentTranslationMode: 'dual' | 'translation' = 'dual'

/**
 * **各服务的测速结果**（2026-11-27 新增）。
 *
 * ⚠️ 用户要求：「点击测速，如果正常，那个绿圆点**一直保持**，除非下次测试发生异常，
 * 反之依然」⇒ 测速结果必须**跨重绘存活**（列表会因保存/新增/删除而重绘）。
 *
 * 原版对照：原版把测速状态放在 `overlay`（`options_v2/entry.js:121950` 的
 * `overlay.visible` / `overlay.defaultId` 等），也**跨重绘存活** ⇒ 语义一致。
 */
const serviceTestStates = new Map<
  string,
  {
    /** 状态点：'ok'（绿）/ 'error'（红）/ 'idle'。 */
    dotState: string
    /** 响应时间列的 `data-state`：'success' / 'error' / 'idle'。 */
    latencyState: string
    /** 响应时间列的文案（`N ms` 或错误信息）。 */
    latencyText: string
  }
>()

/**
 * 从 `chrome.storage.local` 读回**上次会话**的测速结果。
 *
 * ⚠️ 用户 2026-11-27：「绿点一直保持，除非下次测试发生异常」⇒
 * 页面刷新后也要保持 ⇒ 必须落盘（独立键 `STORAGE_KEYS.serviceTestStates`）。
 */
async function loadServiceTestStates(): Promise<void> {
  try {
    const stored = await chrome.storage.local.get(STORAGE_KEYS.serviceTestStates)
    const raw = stored[STORAGE_KEYS.serviceTestStates]
    if (!raw || typeof raw !== 'object') return
    for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
      if (!value || typeof value !== 'object') continue
      const entry = value as Record<string, unknown>
      if (typeof entry.dotState !== 'string') continue
      serviceTestStates.set(id, {
        dotState: entry.dotState,
        latencyState: typeof entry.latencyState === 'string' ? entry.latencyState : 'idle',
        latencyText: typeof entry.latencyText === 'string' ? entry.latencyText : '-',
      })
    }
  } catch {
    // 读不到就当没有测速记录（不影响其它功能）
  }
}

/** 把测速结果写回 `chrome.storage.local`（落盘 ⇒ 刷新后仍在）。 */
async function persistServiceTestStates(): Promise<void> {
  try {
    const plain: Record<string, { dotState: string; latencyState: string; latencyText: string }> =
      {}
    for (const [id, value] of serviceTestStates) plain[id] = { ...value }
    await chrome.storage.local.set({ [STORAGE_KEYS.serviceTestStates]: plain })
  } catch {
    // 写失败不影响界面（本次会话内仍有内存态）
  }
}

/** 服务列表一行。 */
interface ServiceRow {
  id: string
  name: string
  /**
   * 分组：`free`（免费引擎）/ `model`（大模型）。
   *
   * ⚠️ **2026-11-27 用户裁决**：分组只有「免费」与「大模型」两个。
   * - 免费引擎（谷歌 / 微软）⇒ `free`；
   * - **所有大模型**（内置目录提供商 MiniMax / DeepSeek / GLM / Kimi…、
   *   内置 AI 服务 OpenAI / Claude / Gemini / DeepL、用户自定义模型 API）
   *   ⇒ `model`。
   *
   * 原版的四组（免费用户 / Pro 会员模型 / Max 会员模型 / 其他自定义）
   * 见 `recovery-v1.35.4-unpack/wakaru-unpack/options_v2/entry.js:121160-121171`
   * （`freeUser` / `proModel` / `maxModel` / `translationServicesGroup.custom`）；
   * 我们无会员（SPEC §3.2）⇒ Pro / Max 合并进「大模型」。
   */
  kind: 'free' | 'model'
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
  // 免费引擎 id（`src/background/services/resolver.ts` 的 `listConfiguredServices`
  // 里前两个：google / bing）—— 它们的 group 是 'free'。
  const FREE_ENGINE_IDS = new Set(['google', 'bing'])
  // ⚠️ 2026-12-12（F-363）：**删除「免费翻译服务」聚合行**。
  //
  //   原版证据：
  //   ① 原版免费组**只有 2 行**（谷歌翻译 / 微软翻译）——
  //      真机 dump（`tools/probe-service-list-rows.mjs original`）：
  //      `免费用户` 组 = 谷歌翻译 / 微软翻译，**没有**「免费翻译服务」行。
  //   ② 原版**确实有** `free-model` 这个服务（`default_config.json`：
  //      `{"type":"free-model","group":"free","visible":true,...}`），
  //      但它被 `Fa()` 的 `l.filter(u=>Qv(i,u)?!1:...)` **过滤出列表** ——
  //      `Qv()` = `e.isFreeModelMode ? $J(t,...) : t===jt`
  //      ⇒ 非免费模型模式下 `free-model` 一律被剔除（`options_v2.js` @938611）。
  //   ③ 此前我方那行的 id 取「当前首选免费引擎」（bing / google），
  //      **与下面两行重复**，且名字恒为「免费翻译服务」
  //      ⇒ 用户看到「点『设为默认』会切换它指向谁」的怪现象。
  //
  //   ⇒ 免费组就是「谷歌翻译 + 微软翻译」两行，与原版一致。
  const rows: ServiceRow[] = []
  if (configuredServices.length > 0) {
    for (const s of configuredServices) {
      rows.push({
        id: s.id,
        name: s.name || s.id,
        // ⚠️ **只有免费引擎在「免费」组**；其余（内置目录提供商 MiniMax / DeepSeek…、
        // 内置 AI 服务、用户自定义模型 API）一律进「大模型」组。
        // 此前按 `group === 'custom'` 判定 ⇒ MiniMax（group='pro'）落到「免费服务」组。
        kind: FREE_ENGINE_IDS.has(s.id) ? 'free' : 'model',
        configured: true,
      })
    }
    return rows
  }
  for (const entry of BUILTIN_PROVIDER_CATALOG) {
    const configured = credentialIds.includes(entry.id) || Boolean(builtinOverrides[entry.id])
    if (!configured) continue
    rows.push({ id: entry.id, name: entry.name, kind: 'model', configured: true })
  }
  for (const provider of customProviders) {
    rows.push({
      id: provider.providerId,
      name: provider.displayName ?? provider.providerId,
      kind: 'model',
      configured: true,
    })
  }
  return rows
}

/** 渲染服务列表（表格形态，原版 v1.35.4 现代设置页口径）。
 *
 * 原版证据：`recovery-v1.35.4-unpack/wakaru-unpack/options_v2/entry.js:121966-122080`
 *  - `.settings-v2-service-table-header` = 翻译服务 / 响应时间 / 操作（:121966）；
 *  - 每组一个 `<details class="settings-v2-service-group">`，summary = 分组名；
 *  - 每行 `.settings-v2-service` 三列（grid）：identity（图标+服务名）/
 *    latency（响应时间，`data-state` = success|error）/ actions（设为默认/配置/可见开关）。
 *  - 可见性开关写 `translationServices.<id>.visible`（entry.js:121624 的 `K()`）。
 *
 * 本项目的差异（已在 ALIGNMENT 登记）：
 *  - 原版分 4 组（免费用户 / Pro 会员模型 / Max 会员模型 / 其他自定义，
 *    `options_v2/entry.js:121160-121171`），本项目无会员（SPEC §3.2）⇒
 *    按用户 2026-11-27 裁决合并为**「免费」与「大模型」**两组；
 *  - 原版有「测试全部」批量按钮，本项目只有单行「测速」（用户 2026-11-27 明确）；
 *  - 原版「配置」跳到 `#services/<id>` 详情页，本项目点「配置」打开模型编辑 dialog。
 */
function renderServiceList(currentService: string): void {
  const rows = collectServiceRows()
  svcList.textContent = ''
  svcEmpty.style.display = rows.length === 0 ? '' : 'none'

  // 分组：免费 / 大模型（用户 2026-11-27 裁决；原版的 Pro / Max / 自定义合并）
  const groups: { key: 'free' | 'model'; label: string }[] = [
    { key: 'free', label: t('ui_5c9d1e42') },
    { key: 'model', label: t('ui_7e2f8b13') },
  ]

  for (const group of groups) {
    const list = rows.filter((row) => row.kind === group.key)
    if (list.length === 0) continue

    const section = document.createElement('details')
    section.className = 'settings-v2-service-group'
    section.open = true

    const summary = document.createElement('summary')
    summary.textContent = group.label
    section.appendChild(summary)

    for (const row of list) {
      const item = document.createElement('div')
      item.className = 'settings-v2-service'
      item.dataset.configed = 'true'
      if (row.id === currentService) item.dataset.selected = 'true'

      // 第一列：服务图标 + 服务名
      const identity = document.createElement('div')
      identity.className = 'settings-v2-service-identity'
      // ⚠️ 2026-12-12：原版服务列表行**有 32×32 图标**
      //   （`options_v2.js` @4223572：`De=q.icon||Ei(q.config?.type||q.id)`
      //    ⇒ `c("img",{src:De,width:"32",height:"32",alt:""})`；
      //    CSS `options-v2.css:441` = 32×32 圆形）。
      //   ⚠️ 原版 `Ei()` 查不到时**静默返回 undefined** ⇒ 渲染端 `De && c("img",…)`
      //   判空 ⇒ **不显示图标**（不是破图）⇒ 我方同样：无图标就不插 `<img>`。
      //   图标内容是**自绘**的（不搬运原版第三方品牌 PNG，见 service-icons.ts）。
      const identityIcon = createServiceIconElement(row.id, 32)
      identity.appendChild(identityIcon)
      const name = document.createElement('strong')
      name.textContent = row.name
      identity.appendChild(name)

      // 状态点（2026-11-27 用户要求：测速后服务名后显示绿/红圆点）。
      // 状态同时有文字（响应时间列 / 提示），不只靠颜色 —— WCAG 1.4.1。
      //
      // ⚠️ **测速结果要保持**（用户明确）：测速成功 ⇒ 绿点**一直保持**，
      // 直到下次测速出现异常才变红；反之（上次异常）⇒ 红点保持，
      // 直到下次测速成功才变绿。
      // ⇒ 状态存在**模块级 map**里（`serviceTestStates`），重绘列表时读回来。
      const known = serviceTestStates.get(row.id)
      const dot = document.createElement('span')
      dot.className = 'svc-dot'
      dot.dataset.state = known?.dotState ?? 'idle'
      dot.setAttribute('aria-hidden', 'true')
      identity.appendChild(dot)
      item.appendChild(identity)

      // 第二列：响应时间（原版 `.settings-v2-service-latency`，data-state=busy|success|error）
      const latency = document.createElement('span')
      latency.className = 'settings-v2-service-latency'
      latency.dataset.state = known?.latencyState ?? 'idle'
      latency.dataset.serviceId = row.id
      latency.textContent = known?.latencyText ?? '-'
      item.appendChild(latency)

      // 第三列：操作
      const actions = document.createElement('div')
      actions.className = 'settings-v2-service-actions'

      if (row.id === currentService) {
        const current = document.createElement('span')
        current.className = 'settings-v2-service-default'
        current.textContent = t('ui_a351bdf3')
        actions.appendChild(current)
      } else {
        const setDefault = document.createElement('button')
        setDefault.type = 'button'
        // 原版的按钮体系：`settings-v2-action` + `--compact` 变体
        // （`options-v2.css:87-88`）⇒ 4 个控件一行放得下。
        setDefault.className = 'settings-v2-action settings-v2-action--compact'
        setDefault.textContent = t('ui_536a009a')
        setDefault.addEventListener('click', () => void setDefaultService(row.id))
        actions.appendChild(setDefault)
      }

      // 配置（打开模型编辑 dialog）
      const configure = document.createElement('button')
      configure.type = 'button'
      configure.className = 'settings-v2-action settings-v2-action--compact'
      configure.textContent = t('ui_8e2f5c61')
      configure.setAttribute('aria-label', t('ui_8e2f5c61'))
      configure.addEventListener('click', () => openServiceEditor(row))
      actions.appendChild(configure)

      // 删除（用户 2026-11-29 要求：「配置」按钮后面加一个删除按钮，可删除该模型）。
      //
      // ⚠️ **当前默认的模型不能删除** —— 判据是「该行是否就是当前用于翻译的服务」
      // （`translationService` 指向它）。原版的当前默认由 `Zn(config,
      // "translationService", id)` 判定（`options_v2/entry.js:122048`），
      // 与这里同一个口径。免费引擎（谷歌 / 微软）不是模型，不给删除入口。
      if (row.kind === 'model') {
        const remove = document.createElement('button')
        remove.type = 'button'
        remove.className =
          'settings-v2-action settings-v2-action--compact settings-v2-action--danger'
        remove.setAttribute('aria-label', t('ui_208885bd'))
        remove.textContent = t('ui_3755f56f')
        const isDefaultModel = row.id === currentService
        if (isDefaultModel) {
          remove.disabled = true
          remove.title = t('ui_2c4f4af6')
          remove.setAttribute('aria-disabled', 'true')
        } else {
          remove.addEventListener('click', () => void deleteServiceModel(row.id))
        }
        actions.appendChild(remove)
      }

      // 测速（原版是「批量测速」按钮；本项目按用户要求做成单行「测速」，
      // 成功后显示时延，异常显示错误信息）
      //
      // ⚠️ 2026-12-12（F-361）：**不传表单 override** ——
      //   列表行测速要测的是**该行自己已保存的配置**。
      //   原版证据：`options_v2.js` 的 `_0()`（@4206121）第一句就是
      //   `if(!n) throw new Error("serviceItem is undefined")`，
      //   随后 `let s = e.config.rawUserConfig?.translationServices?.[n.id] || {}`
      //   ⇒ 原版测速**取的是该服务项 `n` 自己的 config**，
      //   绝不读别的 provider 的表单状态。
      //   此前传 `currentFormOverride(row.id)` ⇒ 它读的是**共享表单 DOM**
      //   （`cUrl`/`cKey`/`cModels` 属自定义表单、`bUrl`/`bKey`/`bModels`
      //   属第三方表单，两张表全局唯一）
      //   ⇒ 点 A 行的测速会读到 B 的编辑态表单值（实测：点 PY 的测速，
      //   请求打到了 PX 编辑表单里的地址）。
      //   弹窗内的测速才该用表单当前值（那里改的值还没落盘）。
      const test = document.createElement('button')
      test.type = 'button'
      test.className = 'settings-v2-action settings-v2-action--compact'
      test.textContent = t('ui_c4d8f7a3')
      test.addEventListener('click', () => void testService(row.id, svcStatus, latency, dot))
      actions.appendChild(test)

      // 可见性开关（原版 `.settings-v2-service-visibility`：关闭后该服务
      // 不出现在功能选择器 / popup 服务下拉；当前默认服务不能关闭）。
      const visibleLabel = document.createElement('label')
      visibleLabel.className = 'settings-v2-service-visibility'
      const visibleInput = document.createElement('input')
      visibleInput.type = 'checkbox'
      visibleInput.checked = !hiddenServiceIds.has(row.id)
      // ⚠️ 2026-12-12（F-363）：「免费翻译服务」聚合行已删除 ⇒
      //   不再需要「聚合行不可隐藏」的特殊判定（原版该条目是 `free-model`，
      //   而 `free-model` 根本不在列表里）。
      visibleInput.disabled = row.id === currentService
      visibleInput.addEventListener('change', () => {
        void setServiceVisible(row.id, visibleInput.checked)
      })
      visibleLabel.appendChild(visibleInput)
      visibleLabel.appendChild(
        Object.assign(document.createElement('span'), { textContent: t('ui_5b93e7d0') }),
      )
      actions.appendChild(visibleLabel)

      item.appendChild(actions)
      section.appendChild(item)
    }

    svcList.appendChild(section)
  }
}

/** SVG 命名空间（场景行的图标用）。 */
const SVG_NS = 'http://www.w3.org/2000/svg'

/**
 * 16×16 线性图标（场景服务分配行用）。
 *
 * 原版在场景名前放 16px 图标（`options-v2.css:414-421`：
 * `[data-settings-target="services.webpage"] h3::before { background-image: url("../icons/settings-v2-nav/webpage.svg") }`）。
 * 原插件图标属禁区不搬运 ⇒ 这里用同风格的通用几何符号（与设置页侧栏同源）。
 */
function sceneIcon(name: string): SVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('viewBox', '0 0 16 16')
  svg.setAttribute('width', '16')
  svg.setAttribute('height', '16')
  svg.setAttribute('fill', 'none')
  svg.setAttribute('stroke', 'currentColor')
  svg.setAttribute('stroke-width', '1.4')
  svg.setAttribute('aria-hidden', 'true')
  const path = document.createElementNS(SVG_NS, 'path')
  const d: Record<string, string> = {
    webpage: 'M2 3h12v10H2V3Zm0 3h12M5 9h6M5 11h4',
    selection: 'M2 3h5v2H2V3Zm7 8h5v2H9v-2ZM4 6h8M6 10h8',
    hover: 'M3 2l4 12 2-5 5-2L3 2Z',
  }
  path.setAttribute('d', d[name] ?? d.webpage)
  svg.appendChild(path)
  return svg
}

/**
 * 场景服务分配面板（2026-11-27 新增，按原版 v1.35.4 现代设置页复刻）。
 *
 * 原版证据：
 * - 面板 `options_v2/entry.js:121770-121775`：`<details class="settings-v2-service-assignment" open>`，
 *   summary = 标题 `settingsV2.services.sceneAssignment` + 说明 `settingsV2.services.legacyDetails`；
 * - 每个场景一行 `.settings-v2-scene-service-row`（`options-v2.css:409-411`）：
 *   左边场景名（带图标），右边服务下拉 `.settings-v2-service-select`；
 * - 场景取值 `target`：`services.webpage`（:121786）、`services.selection-translation`（:121836）、
 *   `services.mouse-hover`（:121911）；
 * - 写入走 `Li()`（`options_v2/$ee.js:4902`）→ `state[serviceType] = serviceId`，
 *   `serviceType` 分别是 `translationService` / `mouseHoverTranslationService`
 *   （划词翻译在本项目用 `selectionTranslationService`，与原版
 *   `generalRule["selectionTranslation.add"].service` 语义对齐）。
 *
 * 本项目实现 3 个场景（用户 2026-11-27 指定）；字幕 / 输入框翻译属
 * SPEC §3.2 排除范围，不出现空壳行。
 */
interface SceneServiceConfig {
  /** 原版 target（`services.*`）。 */
  target: string
  /** 场景名（i18n key）。 */
  labelKey: string
  /** 场景图标（modern 侧栏同款路径）。 */
  icon: string
  /** 配置字段名（写入 userSettings）。 */
  field: 'translationService' | 'selectionTranslationService' | 'mouseHoverTranslationService'
  /** `inherit` 选项的显示名（跟随网页翻译）。 */
  inheritLabelKey: string
  /**
   * 「当前使用: X」说明行的文案键（原版 `kd()` 的 `resolvedLabel`，
   * `options_v2/entry.js:121234-121262` 的 compact 变体最后那个 `<small>`）。
   * ⚠️ 网页翻译场景**没有**这一行（原版 `services.webpage` 的 `kd()` 不传
   * `resolvedLabel`）⇒ 留空字符串表示不显示。
   */
  resolvedLabelKey: string
}

/**
 * 场景服务分配（原版 `options_v2/entry.js:121770-121900` 的
 * `settings-v2-service-assignment` 折叠块）。
 *
 * ⚠️ 原版有 **7 个**场景（网页翻译 / 视频字幕 / 划词翻译 / 圈选翻译 /
 *   输入框翻译 / 鼠标悬停 / AI Write），但由 `availability[...]` 门控 ——
 *   字幕 / 圈选 / 输入框 / AI Write 我们**不实现**（SPEC §3.2）
 *   ⇒ 那几个场景**不出现**（不摆改了不生效的空壳）。
 *   我们保留的 3 个：网页翻译 / 划词翻译 / 鼠标悬停。
 */
const SCENE_SERVICES: SceneServiceConfig[] = [
  {
    target: 'services.webpage',
    labelKey: 'ui_5e1c8a73',
    icon: 'webpage',
    field: 'translationService',
    inheritLabelKey: 'ui_5e1c8a73',
    resolvedLabelKey: 'ui_4b7e9c15',
  },
  {
    target: 'services.selection-translation',
    labelKey: 'ui_9b4f2d68',
    icon: 'selection',
    field: 'selectionTranslationService',
    inheritLabelKey: 'ui_7c2d9e51',
    resolvedLabelKey: 'ui_5c9e3f27',
  },
  {
    target: 'services.mouse-hover',
    labelKey: 'ui_33e9becc',
    icon: 'hover',
    field: 'mouseHoverTranslationService',
    inheritLabelKey: 'ui_7c2d9e51',
    resolvedLabelKey: 'ui_6d8f2a31',
  },
]

/** 场景 → 当前服务 id 的缓存（渲染下拉用）。 */
let sceneServiceValues: Record<string, string> = {}

/**
 * 渲染「自定义 AI 专家」列表。
 *
 * 原版 v1.35.4 的「AI 专家」分区（`options_v2.js` 的 `j7e()` @4338955）：
 * - 页头 `B7()` = 标题 + 描述；
 * - 「自定义 AI 专家」折叠卡 `cv()` + 「+ 添加自定义 AI 专家」；
 * - 「内置 AI 专家」卡 = 远端目录条目；
 * - 每个专家一张卡 `F7e()` @4338166 = 名称 + 描述 + 「编辑 / 详情」+「删除 / 安装卸载」。
 *
 * 2026-12-11（F-350）：本栏改为渲染 `customAiAssistants`（原版口径），
 * 不再借用「自定义模型提供商」列表。
 */
/**
 * 渲染单个目录条目。
 *
 * 结构照原版 `F7()`（`options_v2/entry.js:128258-128298`）：
 * ```
 * article.settings-v2-catalog-row
 *   ├ a|div.settings-v2-catalog-identity
 *   │   ├ span.settings-v2-catalog-avatar（img 或首字母回退）
 *   │   └ span.settings-v2-catalog-copy > strong + small
 *   └ div.settings-v2-catalog-actions > button.settings-v2-catalog-button
 * ```
 * CSS 证据：`options-v2.css:620-635`（row `min-height:65`、avatar 32、
 * copy `gap:2`、strong 14/500/21、small 12/400/18 clamp 2 行）。
 */
function createCatalogRow(options: {
  name: string
  description: string
  avatar?: string
  href?: string
  actions: Array<{
    label: string
    danger?: boolean
    disabled?: boolean
    onClick?: () => void
    href?: string
  }>
}): HTMLElement {
  const row = document.createElement('article')
  row.className = 'settings-v2-catalog-row'

  const identity = document.createElement(options.href ? 'a' : 'div')
  identity.className = 'settings-v2-catalog-identity'
  if (options.href && identity instanceof HTMLAnchorElement) {
    identity.href = options.href
    // 原版 `F7()` 的 identity 是页内深链（`tw(id)` = `#ai/<id>`），**不开新窗口**；
    // 术语库那边没有页内详情，才开新窗口。区分：hash 开头 ⇒ 页内。
    if (!options.href.startsWith('#')) {
      identity.target = '_blank'
      identity.rel = 'noreferrer'
    }
  }
  const avatar = document.createElement('span')
  avatar.className = 'settings-v2-catalog-avatar'
  avatar.setAttribute('aria-hidden', 'true')
  if (options.avatar) {
    const img = document.createElement('img')
    img.src = options.avatar
    img.alt = ''
    img.loading = 'lazy'
    // 头像加载失败就退回首字母（原版 `F7()` 的 `fallbackAvatar`）。
    img.addEventListener('error', () => {
      img.remove()
      avatar.textContent = options.name.slice(0, 1)
    })
    avatar.appendChild(img)
  } else {
    avatar.textContent = options.name.slice(0, 1)
  }
  const copy = document.createElement('span')
  copy.className = 'settings-v2-catalog-copy'
  const strong = document.createElement('strong')
  strong.textContent = options.name
  copy.appendChild(strong)
  if (options.description) {
    const small = document.createElement('small')
    small.textContent = options.description
    copy.appendChild(small)
  }
  identity.append(avatar, copy)

  const actions = document.createElement('div')
  actions.className = 'settings-v2-catalog-actions'
  for (const action of options.actions) {
    const button = document.createElement('button')
    button.type = 'button'
    // 原版 `dv`（`options_v2.js` 的 `settings-v2-catalog-button`）把
    // `variant: neutral|danger` 交给共享按钮组件 `He` ⇒ 实际类名是
    // `settings-v2-action settings-v2-action--{variant} settings-v2-action--regular
    //  settings-v2-catalog-button`（真机 82×40）。
    button.className =
      `settings-v2-action settings-v2-action--${action.danger ? 'danger' : 'neutral'}` +
      ' settings-v2-action--regular settings-v2-catalog-button'
    if (action.danger) button.dataset.variant = 'danger'
    button.disabled = !!action.disabled
    button.textContent = action.label
    if (action.onClick) button.addEventListener('click', action.onClick)
    actions.appendChild(button)
  }
  row.append(identity, actions)
  return row
}

/**
 * 渲染「自定义 AI 专家」列表（原版 `j7e()` @4338955 的 `z.map(F7e)`）。
 *
 * ⚠️ 2026-12-11（F-350）：此前这里渲染的是**自定义模型提供商**（`customProviders`），
 * 与原版不符 —— 原版这一栏渲染 `customAiAssistants`（真正的「自定义 AI 专家」，
 * 有名称 / 站点规则 / 提示词 / 开关），自定义模型提供商只在「翻译服务」页出现。
 *
 * 原版行（`F7e()` @4338166）：
 * - identity = `<a href="#ai/<id>">`（`tw()`），头像 + 名称 + 描述（`hK()` 按界面语言）；
 * - actions = 「编辑」（`settingsV2.common.edit`）+「删除」（`settingsV2.services.delete`，danger）。
 */
function renderAiCustomExperts(): void {
  const list = document.getElementById('ai-custom-list')
  if (!list) return
  list.textContent = ''
  for (const assistant of aiCustomAssistants) {
    const text = resolveAssistantText(assistant)
    list.appendChild(
      createCatalogRow({
        name: text.name,
        description: text.description,
        avatar: assistant.avatar ?? undefined,
        href: `#ai/${encodeURIComponent(assistant.id)}`,
        actions: [
          {
            label: t('ui_4c8e1a92'),
            disabled: aiDeletingAssistantId !== null,
            onClick: () => {
              location.hash = `#ai/${encodeURIComponent(assistant.id)}`
            },
          },
          {
            label: t('ui_7f3a9c15'),
            danger: true,
            disabled: aiDeletingAssistantId !== null,
            onClick: () => void deleteCustomAssistant(assistant),
          },
        ],
      }),
    )
  }
}

/**
 * 「内置 AI 专家」目录 + 已安装专家管理。
 *
 * 证据（v1.35.4 `recovery-v1.35.4-unpack/original-1354/options_v2.js`）：
 * - 目录：远端 `api/plugins/meta.json`（`e6()` @995225 附近），先读缓存立即渲染、
 *   再并发刷新（`U7()`）；刷新失败且无缓存 ⇒ `catalogFallback` 提示。
 *   条目文案按界面语言回退（`hK()`）。
 * - 行结构 `F7e()` @4338524：identity 是 `<a href="#ai/<id>">`（`tw()` @4326676），
 *   actions = 「详情」+「安装 / 卸载」（`installed` 时文案「卸载」且 danger）。
 * - 安装 / 卸载 `P7e()` @4325921：
 *   ```js
 *   let o = (r.aiAssistants || []).filter(l => l.id !== t.id)
 *   e === "install" && o.push(t)
 *   o.sort((l, u) => (l.priority || 0) - (u.priority || 0))
 *   let a = { ...r, aiAssistants: o }
 *   let s = { ...i, aiAssistantIds: KM(i.aiAssistantIds, o, e === "uninstall" ? t.id : void 0) }
 *   ```
 *   ⇒ 安装的**对象**来自 `api/plugins/<id>.json`（`t6()` @995225），不是目录摘要。
 *   兼容性：`JM(e)` = `un(Ar(), e.extensionVersion)` ⇒ 不兼容 ⇒ `versionNoMatch` 提示。
 */
let aiBuiltinCatalog: CatalogItem[] | null = null
let aiBuiltinRequestId = 0
let interfaceLanguage = 'zh-CN'

/** 已安装专家（原版 localConfig 的 `aiAssistants`）与 id 清单（userConfig）。 */
let aiInstalledAssistants: AiAssistant[] = []
let aiAssistantIdList: string[] = []
/** 自定义专家（原版 userConfig 的 `customAiAssistants`）。 */
let aiCustomAssistants: AiAssistant[] = []
/** 站点规则补丁（原版 userConfig 的 `aiAssistantsMatches`）。 */
let aiAssistantsMatches: AiAssistantsMatches = {}
/** 新建专家要继承的服务配置（原版 `x7e(e.config, …)` 读 `translationServices.openai/.ai`）。 */
let aiOpenaiService: Record<string, unknown> | undefined
let aiCommonService: Record<string, unknown> | undefined
/**
 * 提示词区用的服务级 AI 配置（原版 `G = bi().translationServices.ai`，@4331000）。
 *
 * 本项目把同一份数据存在 AI 通用设置里（`service-ai-settings:get`）；键名与原版
 * 服务配置一致，只有 `prompt` / `multiplePrompt` 在本项目叫 `userPrompt` /
 * `multipleUserPrompt`（映射口径见 `src/background/services/registry.ts`）⇒ 这里按
 * 原版键名还原，供只读态的回退（`T7e()` / `Y()`）使用。
 */
let aiPromptService: Record<string, unknown> | undefined
/** 正在安装 / 卸载的专家 id（原版 `busy: w === re.id` ⇒ 按钮禁用）。 */
let aiBusyAssistantId: string | null = null

/**
 * 读取已安装专家、id 清单、自定义专家与站点规则补丁
 * （原版 `D1()` / `hm()` 读 localConfig + userConfig）。
 *
 * @returns `false` = 读配置失败（调用方据此决定要不要报错）。
 */
async function loadInstalledAssistants(): Promise<boolean> {
  const response = await send<{ value?: Record<string, unknown> }>({
    type: 'config:get',
    payload: {},
  })
  if (!response.ok) return false
  const value = response.data?.value ?? {}
  const installed = value.aiAssistants
  const ids = value.aiAssistantIds
  const custom = value.customAiAssistants
  const patches = value.aiAssistantsMatches
  aiInstalledAssistants = Array.isArray(installed) ? (installed as AiAssistant[]) : []
  aiAssistantIdList = Array.isArray(ids) ? (ids as string[]) : []
  aiCustomAssistants = Array.isArray(custom) ? (custom as AiAssistant[]) : []
  aiAssistantsMatches = (patches ?? {}) as AiAssistantsMatches
  // 新建专家要继承的服务配置（原版 `x7e(e.config, …)` 读 `translationServices.openai/.ai`）。
  const services = value.translationServices as Record<string, Record<string, unknown>> | undefined
  aiOpenaiService = services?.openai
  aiCommonService = services?.ai
  // 提示词区的服务级回退（原版 `G`）；读不到就留空（只读态退回专家自身取值）。
  const aiResponse = await send<{ value?: Record<string, unknown> }>({
    type: 'service-ai-settings:get',
    payload: { serviceId: 'ai' },
  })
  const aiValue = aiResponse.ok ? (aiResponse.data?.value ?? {}) : {}
  aiPromptService = {
    ...aiValue,
    prompt: aiValue.userPrompt,
    multiplePrompt: aiValue.multipleUserPrompt,
  }
  return true
}

/**
 * 专家的显示文案（原版 `hK()` @4323633，逐字）：
 * ```js
 * function hK(e, t) {
 *   let n = e.i18n?.[t]
 *   return { name: n?.name || e.name || e.id, description: n?.description || e.description || "", details: n?.details || e.details || "" }
 * }
 * ```
 * ⚠️ 自定义专家**不走** i18n 覆盖（原版 `M7e(e, t, n, r)` 的 `n ? {} : hK(e, t)`）。
 */
function resolveAssistantText(assistant: AiAssistant): {
  name: string
  description: string
  details: string
} {
  const localized = (assistant.i18n as Record<string, Record<string, string>> | undefined)?.[
    interfaceLanguage
  ]
  return {
    name: localized?.name || assistant.name || assistant.id,
    description: localized?.description || assistant.description || '',
    details: localized?.details || assistant.details || '',
  }
}

/** 专家是否已安装（原版 `G.has(re.id)`）。 */
function isAssistantInstalled(id: string): boolean {
  return aiInstalledAssistants.some((a) => a.id === id)
}

/** 已安装列表里取完整专家对象（原版 `b.find(le => le.id === re.id) || re`）。 */
function findInstalledAssistant(id: string): AiAssistant | undefined {
  return aiInstalledAssistants.find((a) => a.id === id)
}

/**
 * 启动对账：把 `aiAssistantIds` 里**声明但未安装**的专家补齐
 * （原版 `content_main.js` `cqe()` @1407138 + `uqe()` @1407xxx）。
 *
 * ```js
 * function cqe(e, t, n = !0, r) {
 *   let i = t.aiAssistants || []
 *   if (go && i.length > 0) return                    // 已对账过
 *   let o = (e.aiAssistantIds || []).filter(l => !i.find(u => u.id === l))
 *   let a = []; if (n) { let l = await pae(); a = await gqe(t, l) }   // 目录版本不兼容项
 *   let s = [...new Set([...o, ...a])].filter(l => !l.startsWith("custom"))
 *   s.length !== 0 && await uqe(s, t, r)
 * }
 * async function uqe(e, t, n) {
 *   let r = await Promise.allSettled(e.map(i => at({ url: `${W.BASE_AI_URL}api/plugins/${i}.json` })))
 *   for (let i of r) if (i.status === "fulfilled") { let o = i.value; o && (await $3("add", o, t)) }
 * }
 * ```
 *
 * ⇒ 出厂 22 个预装 id 靠这里补齐；**拉取失败静默跳过**（原版 `allSettled`
 * 只处理 `fulfilled`）⇒ 离线时仍是空列表 + 目录兜底提示。
 *
 * ⚠️ 本项目**只补「声明未安装」项**，不复刻 `gqe()` 的「目录版本不兼容 ⇒ 重装」
 * 分支（那需要 `un(version)` 语义比对，本轮不引入）。
 */
async function reconcilePreinstalledAssistants(): Promise<void> {
  const missing = aiAssistantIdList
    .filter((id) => !id.startsWith('custom') && !isAssistantInstalled(id))
    .filter((id, index, list) => list.indexOf(id) === index)
  if (missing.length === 0) return
  const results = await Promise.allSettled(missing.map((id) => fetchAssistantDetail(id)))
  const fetched = results
    .filter((r): r is PromiseFulfilledResult<AiAssistant | null> => r.status === 'fulfilled')
    .map((r) => r.value)
    .filter((a): a is AiAssistant => a !== null)
  if (fetched.length === 0) return
  const nextList = sortAssistantsByPriority([
    ...aiInstalledAssistants.filter((a) => !fetched.some((f) => f.id === a.id)),
    ...fetched,
  ])
  const nextIds = syncAssistantIds(aiAssistantIdList, nextList)
  const response = await send({
    type: 'config:set',
    payload: { patch: { aiAssistants: nextList, aiAssistantIds: nextIds } },
  })
  if (!response.ok) return
  aiInstalledAssistants = nextList
  aiAssistantIdList = nextIds
}

/**
 * 安装 / 卸载（原版 `ge()` + `P7e()`）。
 *
 * - 安装：先拉完整专家对象（`t6(id)` = `api/plugins/<id>.json`）；
 *   兼容判定通过后写 `aiAssistants`（去同 id → push → 按 `priority` 升序）
 *   与 `aiAssistantIds`（`KM()`）。
 * - 卸载：从 `aiAssistants` 移除 + `aiAssistantIds` 删该 id。
 */
async function operateAssistant(id: string, uninstall: boolean): Promise<void> {
  if (aiBusyAssistantId) return
  aiBusyAssistantId = id
  setAiPageError('')
  renderAiBuiltinExperts()
  try {
    let expert: AiAssistant | undefined
    if (uninstall) {
      const installed = findInstalledAssistant(id)
      if (!installed) return
      expert = installed
    } else {
      const fetched = await fetchAssistantDetail(id)
      if (!fetched) {
        setAiPageError(t('ui_a1e2b005'))
        return
      }
      expert = fetched
    }
    const nextList = sortAssistantsByPriority([
      ...aiInstalledAssistants.filter((a) => a.id !== id),
      ...(uninstall ? [] : [expert]),
    ])
    const nextIds = syncAssistantIds(aiAssistantIdList, nextList, uninstall ? id : undefined)
    const response = await send({
      type: 'config:set',
      payload: { patch: { aiAssistants: nextList, aiAssistantIds: nextIds } },
    })
    if (!response.ok) {
      setAiPageError(t('ui_a1e2b006'))
      return
    }
    aiInstalledAssistants = nextList
    aiAssistantIdList = nextIds
  } finally {
    aiBusyAssistantId = null
    renderAiBuiltinExperts()
  }
}

/** 页面级错误提示（原版 `j7e()` 的 `L` / `U()`，渲染在目录卡片下方）。 */
function setAiPageError(message: string): void {
  const node = document.getElementById('ai-page-error')
  if (!node) return
  node.textContent = message
  node.hidden = !message
}

/** 正在删除的专家 id（原版 `j7e()` 的 `D` ⇒ 目录按钮与抽屉一起禁用）。 */
let aiDeletingAssistantId: string | null = null

/* ── 自动保存队列（原版 `lv` / `d7e` / `zSt` / `m7e` / `pK` / `_7` / `$C` / `p7e`
 *    / `f7e` / `h7e` / `g7e` / `mK`，`options_v2.js` @4314605-4316600）─────────── */

const assistantDrafts = new Map<string, { draft: AiAssistant; revision: number }>()
const assistantQueues = new Map<string, AssistantSaveQueue>()
let assistantDraftSeed = 0

/** 原版 `m7e()`：把当前草稿记进模块仓并换一个 revision。 */
function rememberAssistantDraft(assistant: AiAssistant): number {
  const revision = ++assistantDraftSeed
  assistantDrafts.set(assistant.id, { draft: assistant, revision })
  return revision
}
/** 原版 `pK()`。 */
function readAssistantDraft(id: string): AiAssistant | undefined {
  return assistantDrafts.get(id)?.draft
}
/** 原版 `_7()`。 */
function readAssistantRevision(id: string): number | undefined {
  return assistantDrafts.get(id)?.revision
}
/** 原版 `$C()`：只有 revision 对得上才删（期间又改了草稿就不删）。 */
function releaseAssistantDraft(id: string, revision: number): void {
  if (assistantDrafts.get(id)?.revision === revision) assistantDrafts.delete(id)
}
/** 原版 `p7e()`。 */
function dropAssistantDraft(id: string): void {
  assistantDrafts.delete(id)
}

/** 原版 `h7e()`：入队前规范化（name trim、matches trim + 去空）。 */
function normalizeAssistantForSave(assistant: AiAssistant): AiAssistant {
  return {
    ...assistant,
    name: (assistant.name ?? '').trim(),
    matches: (assistant.matches ?? []).map((value) => value.trim()).filter(Boolean),
  }
}
/** 原版 `g7e()`。 */
function assistantSaveKey(assistant: AiAssistant): string {
  return JSON.stringify(normalizeAssistantForSave(assistant))
}

type AssistantSaveStatus = 'saving' | 'saved' | 'error' | null
type AssistantSaveFn = (
  draft: AiAssistant,
  revision: number | undefined,
  complete: boolean,
) => Promise<boolean>

/** 原版 `mK`（自动保存队列：串行、合并、失败保留 pending）。 */
class AssistantSaveQueue {
  private committed: string
  private pending: {
    draft: AiAssistant
    key: string
    revision: number | undefined
    complete: boolean
  } | null = null
  private inFlight: string | null = null
  private latestKey: string | null = null
  private stopped = false
  private idleResolvers: Array<() => void> = []
  private save: AssistantSaveFn
  private onStatus: (status: AssistantSaveStatus) => void

  constructor(
    initial: AiAssistant,
    save: AssistantSaveFn,
    onStatus: (status: AssistantSaveStatus) => void,
  ) {
    this.committed = assistantSaveKey(initial)
    this.save = save
    this.onStatus = onStatus
  }

  isCommitted(assistant: AiAssistant): boolean {
    return !this.inFlight && !this.pending && assistantSaveKey(assistant) === this.committed
  }

  isBusy(): boolean {
    return !!(this.inFlight || this.pending)
  }

  attach(save: AssistantSaveFn, onStatus: (status: AssistantSaveStatus) => void): void {
    this.save = save
    this.onStatus = onStatus
    this.stopped = false
  }

  enqueue(draft: AiAssistant, revision: number | undefined, complete: boolean): void {
    if (this.stopped) return
    const normalized = normalizeAssistantForSave(draft)
    const key = JSON.stringify(normalized)
    this.latestKey = normalized.name ? key : null
    if (!normalized.name) {
      this.pending = null
      this.onStatus('error')
      this.resolveIdle()
      return
    }
    if (key === this.committed && !this.inFlight) {
      this.pending = null
      this.onStatus(null)
      this.resolveIdle()
      return
    }
    this.pending = key === this.inFlight ? null : { draft: normalized, key, revision, complete }
    this.onStatus('saving')
    queueMicrotask(() => void this.pump())
  }

  async drain(): Promise<void> {
    if (!this.inFlight && !this.pending) return
    await new Promise<void>((resolve) => {
      this.idleResolvers.push(resolve)
      void this.pump()
    })
  }

  stop(): void {
    this.stopped = true
    if (this.pending) queueMicrotask(() => void this.pump())
    this.resolveIdle()
  }

  discardPending(): void {
    this.pending = null
    this.resolveIdle()
  }

  private resolveIdle(): void {
    if (this.inFlight || this.pending) return
    for (const resolve of this.idleResolvers.splice(0)) resolve()
  }

  private async pump(): Promise<void> {
    if (this.inFlight) return
    while (this.pending) {
      const next = this.pending
      this.pending = null
      if (next.key === this.committed) continue
      this.inFlight = next.key
      let ok = false
      try {
        ok = await this.save(next.draft, next.revision, next.complete)
      } catch {
        ok = false
      }
      this.inFlight = null
      if (ok) this.committed = next.key
      if (!this.stopped && !this.pending && this.latestKey === next.key) {
        this.onStatus(ok ? 'saved' : 'error')
      }
    }
    this.resolveIdle()
  }
}

/**
 * 原版 `f7e()`：同一 id 复用已有队列（草稿还在或仍在写），
 * 否则新建 —— 这样「关掉抽屉再打开」不会丢掉未保存的改动。
 */
function acquireAssistantQueue(
  id: string,
  initial: AiAssistant,
  save: AssistantSaveFn,
  onStatus: (status: AssistantSaveStatus) => void,
): AssistantSaveQueue {
  const existing = assistantQueues.get(id)
  if (existing && (readAssistantDraft(id) || existing.isBusy())) {
    existing.attach(save, onStatus)
    return existing
  }
  const queue = new AssistantSaveQueue(initial, save, onStatus)
  assistantQueues.set(id, queue)
  return queue
}

/* ── 页面级写操作（原版 `j7e()` 的 `Te` / `De` / `Ee`）────────────────────── */

/**
 * 原版 `Te()`：把抽屉里的专家对象写回 `customAiAssistants` + `aiAssistantsMatches`。
 *
 * ```js
 * let Te = async (re, Q = !1) => { ... await vu.runOperation(() => o(de => {
 *   let Me = de?.customAiAssistants?.find(Pe => Pe.id === re.id)
 *   let Ce = I7e(de, re, Q)            // Q = mustExist（自动保存时为 true）
 *   ...
 * })) ? (...) : !1 } catch { return !1 }
 * ```
 *
 * ⚠️ 与原版的差异：原版 `saveSettings(fn)` 是**原子**的（读改写一把锁）；
 * 本项目 `config:set` 只收 patch，所以这里先 `config:get` 再 `config:set`。
 * 抽屉同一时刻只有一个写入者，窗口内没有并发写。
 */
async function saveCustomAssistantToConfig(
  next: AiAssistant,
  mustExist: boolean,
): Promise<boolean> {
  try {
    const response = await send<{ value?: Record<string, unknown> }>({
      type: 'config:get',
      payload: {},
    })
    if (!response.ok) return false
    const value = response.data?.value ?? {}
    const computed = saveCustomAssistant(
      {
        customAiAssistants: value.customAiAssistants as AiAssistant[] | undefined,
        aiAssistantsMatches: value.aiAssistantsMatches as AiAssistantsMatches | undefined,
      },
      next,
      mustExist,
    )
    const write = await send({ type: 'config:set', payload: { patch: computed } })
    if (!write.ok) return false
    aiCustomAssistants = computed.customAiAssistants
    aiAssistantsMatches = computed.aiAssistantsMatches ?? aiAssistantsMatches
    renderAiCustomExperts()
    return true
  } catch {
    return false
  }
}

/** 原版 `De()`：确认后从 `customAiAssistants` 移除，并丢掉模块草稿。 */
async function deleteCustomAssistant(
  assistant: AiAssistant,
): Promise<'deleted' | 'failed' | 'cancelled'> {
  if (aiDeletingAssistantId) return 'cancelled'
  aiDeletingAssistantId = assistant.id
  setAiPageError('')
  renderAiCustomExperts()
  try {
    const confirmed = await confirmDialog(t('ui_078e1f0a'), t('ui_f526c899'), t('ui_3c9e1f58'))
    if (!confirmed) return 'cancelled'
    const response = await send<{ value?: Record<string, unknown> }>({
      type: 'config:get',
      payload: {},
    })
    if (!response.ok) {
      setAiPageError(t('ui_a1e2b006'))
      return 'failed'
    }
    const current = response.data?.value?.customAiAssistants
    const list = Array.isArray(current) ? (current as AiAssistant[]) : []
    const nextList = list.filter((item) => item.id !== assistant.id)
    const write = await send({
      type: 'config:set',
      payload: { patch: { customAiAssistants: nextList } },
    })
    if (!write.ok) {
      setAiPageError(t('ui_a1e2b006'))
      return 'failed'
    }
    aiCustomAssistants = nextList
    dropAssistantDraft(assistant.id)
    assistantQueues.delete(assistant.id)
    renderAiCustomExperts()
    if (location.hash.startsWith('#ai/')) location.hash = '#ai'
    return 'deleted'
  } catch {
    setAiPageError(t('ui_a1e2b006'))
    return 'failed'
  } finally {
    aiDeletingAssistantId = null
    renderAiCustomExperts()
  }
}

/**
 * 原版 `Ee()`（`k7e()` 写补丁 → `F()` 覆盖 → `refreshShell()`）。
 *
 * ⚠️ `k7e(e, t, n)` 用的是**原始**专家对象的 `matches`（不是套过补丁的展示值），
 * 否则补丁会自我叠加。
 */
async function saveBuiltinAssistantMatches(
  raw: AiAssistant,
  submitted: string[],
): Promise<{ saved: boolean; refreshFailed?: boolean }> {
  const patch = diffAssistantMatches(raw.matches ?? [], submitted)
  const response = await send({
    type: 'config:set',
    payload: {
      patch: { aiAssistantsMatches: { ...aiAssistantsMatches, [raw.id]: patch } },
    },
  })
  if (!response.ok) {
    setAiPageError(t('ui_a1e2b006'))
    return { saved: false }
  }
  aiAssistantsMatches = { ...aiAssistantsMatches, [raw.id]: patch }
  try {
    await refreshAssistantShell()
  } catch {
    return { saved: true, refreshFailed: true }
  }
  return { saved: true }
}

/** 原版 `j7e()` 的 `ue()` / `r()`：重新读配置并重渲染两个目录。 */
async function refreshAssistantShell(): Promise<void> {
  if (!(await loadInstalledAssistants())) throw new Error('config:get failed')
  renderAiCustomExperts()
  renderAiBuiltinExperts()
}

type RulesCommitMode = 'add' | 'edit' | 'delete' | 'batch_delete'

interface AssistantDrawerOptions {
  mode: 'create' | 'detail'
  /** 原版 `j7e()` 的 `q` / `ae`：已套 i18n 与补丁的**展示**对象。 */
  assistant: AiAssistant
  /** 原版 `j7e()` 的 `$`：未套补丁的原始对象（`onDelete` / `onSaveMatches` / `onOperate` 用）。 */
  raw: AiAssistant
  editable: boolean
  installed: boolean
  onClose: () => void
  onSave: (assistant: AiAssistant) => Promise<boolean>
  onAutoSave?: (assistant: AiAssistant) => Promise<boolean>
  onDelete?: () => Promise<'deleted' | 'failed' | 'cancelled'>
  onOperate?: () => void
  onSaveMatches?: (
    values: string[],
    mode: RulesCommitMode,
  ) => Promise<{ saved: boolean; refreshFailed?: boolean }>
}

/** 当前抽屉会话（关闭 / 换 id 时 `dispose()`）。 */
let aiDrawerSession: { id: string; dispose: () => void } | null = null

/**
 * 打开专家抽屉（原版 `_7e()` @4326742 的外壳 + `HSt()` @4327332 的内容）。
 *
 * 三种形态（原版 `mode` / `editable` 组合）：
 * - `create`：只有「保存」按钮，无自动保存；
 * - `detail` + 自定义专家：字段可编辑 + 自动保存队列 + 「删除」按钮；
 * - `detail` + 内置专家：只读（头像 / 名称 / 简介 / details + 安装卸载），
 *   规则表走 `onCommit` ⇒ 写 `aiAssistantsMatches` 补丁。
 */
function mountAssistantDrawer(options: AssistantDrawerOptions): void {
  const drawer = document.getElementById('ai-detail-drawer') as HTMLDialogElement | null
  const body = document.getElementById('ai-detail-body')
  const titleNode = document.getElementById('ai-detail-title')
  if (!drawer || !body || !titleNode) return

  aiDrawerSession?.dispose()

  const id = options.assistant.id
  /** 原版 `h`：`editable && mode === 'detail'` ⇒ 走自动保存。 */
  const autoSave = options.editable && options.mode === 'detail'
  /** 原版 `R = !o.editable`。 */
  const readOnly = !options.editable

  const draft = autoSave ? readAssistantDraft(id) : undefined
  let assistant = draft ?? options.assistant
  const fieldValues = {
    name: options.assistant.name,
    maxTextLengthPerRequest: options.assistant.maxTextLengthPerRequest,
  }
  let deleted = false
  let ruleSaving = false
  let ruleError = false
  let ruleRefreshError = false
  let persistedMatches = [...(options.assistant.matches ?? [])]
  let status: AssistantSaveStatus = null
  let saving = false
  const dirtyFields = new Set<string>()
  let queue: AssistantSaveQueue | null = null
  let rulesHandle: WebsiteRulesSectionHandle | null = null
  let rulesOptions: WebsiteRulesSectionOptions | null = null
  let promptHandle: AssistantPromptHandle | null = null
  let sessionToken = 0

  const drawerBusy = (): boolean =>
    aiDeletingAssistantId !== null || (options.mode === 'detail' && aiBusyAssistantId === id)
  /** 原版 `u = saving || ruleSaving || busy`。 */
  const displayBusy = (): boolean => saving || ruleSaving || drawerBusy()

  titleNode.textContent =
    options.mode === 'create'
      ? t('ui_8e3c5a61')
      : readOnly
        ? t('ui_a1e2b003')
        : `${t('ui_78ea07f0')} ${t('ui_26670dda')}`
  drawer.className = [
    'settings-v2-drawer',
    'settings-v2-catalog-detail-drawer',
    'settings-v2-ai-assistant-drawer',
    options.mode === 'create' ? 'is-create' : '',
    readOnly ? 'settings-v2-ai-assistant-detail' : '',
  ]
    .filter(Boolean)
    .join(' ')
  // 原版 `Kn` 的 `is-open` 是组件 state，换 className 不会把它带掉。
  if (drawer.open) drawer.classList.add('is-open')

  /* —— 状态 / 底栏（原版 `W`）—— */
  const inlineActions = document.createElement('div')
  inlineActions.className = 'settings-v2-catalog-inline-actions'
  const statusNode = document.createElement('span')
  statusNode.className = 'settings-v2-status'
  statusNode.style.marginTop = '0'
  inlineActions.appendChild(statusNode)
  const retryButton = document.createElement('button')
  retryButton.type = 'button'
  retryButton.className =
    'settings-v2-action settings-v2-action--neutral settings-v2-action--compact'
  retryButton.textContent = t('ui_cb5bba7f')
  const discardButton = document.createElement('button')
  discardButton.type = 'button'
  discardButton.className =
    'settings-v2-action settings-v2-action--neutral settings-v2-action--compact'
  discardButton.textContent = t('ui_d14176a8')
  inlineActions.append(retryButton, discardButton)

  const createSaveButton = document.createElement('button')
  createSaveButton.type = 'button'
  createSaveButton.className =
    'settings-v2-action settings-v2-action--neutral settings-v2-action--regular'
  createSaveButton.textContent = t('ui_fadf24db')

  const footer = document.createElement('div')
  footer.className = 'settings-v2-catalog-drawer-actions'
  const deleteButton = document.createElement('button')
  deleteButton.type = 'button'
  deleteButton.className =
    'settings-v2-action settings-v2-action--danger settings-v2-action--regular is-danger'
  deleteButton.textContent = t('ui_7f3a9c15')
  const footerSaveButton = document.createElement('button')
  footerSaveButton.type = 'button'
  footerSaveButton.className =
    'settings-v2-action settings-v2-action--primary settings-v2-action--regular is-primary'
  footerSaveButton.textContent = t('ui_fadf24db')
  footer.append(deleteButton, footerSaveButton)
  // 原版 `W` 是条件渲染：`o.mode === "create" ? <He 保存> : <O7>` ——
  // 用 `hidden` 会被 `.settings-v2-catalog-drawer-actions { display:flex }` 压过。
  inlineActions.append(options.mode === 'create' ? createSaveButton : footer)

  /* —— 规则错误提示（原版 `A` / `k`）—— */
  const ruleErrorNode = document.createElement('p')
  ruleErrorNode.setAttribute('role', 'alert')
  ruleErrorNode.className = 'settings-v2-ai-assistant-rule-error'
  ruleErrorNode.textContent = t('ui_a1e2b006')
  const ruleRefreshErrorNode = document.createElement('p')
  ruleRefreshErrorNode.setAttribute('role', 'alert')
  ruleRefreshErrorNode.className = 'settings-v2-ai-assistant-rule-error'
  ruleRefreshErrorNode.textContent = t('ui_7e5f84cc')

  /* —— 原版 `O()`：入队（`h` 为假 / 已删除时直接返回）—— */
  const enqueue = (next: AiAssistant): void => {
    if (!autoSave || deleted) return
    const current = queue
    const complete = !dirtyFields.size && !next.matches?.some((value) => !value.trim())
    const revision = readAssistantRevision(id)
    const payload: AiAssistant = {
      ...next,
      name: dirtyFields.has('name') ? fieldValues.name : next.name,
      maxTextLengthPerRequest: dirtyFields.has('maxTextLengthPerRequest')
        ? fieldValues.maxTextLengthPerRequest
        : next.maxTextLengthPerRequest,
    }
    if (complete && revision !== undefined && current?.isCommitted(payload)) {
      releaseAssistantDraft(id, revision)
    }
    current?.enqueue(payload, revision, complete)
  }

  /** 原版 `D(K, se = true)`。 */
  const applyUpdate = (mutator: (current: AiAssistant) => AiAssistant, flush = true): void => {
    const next = mutator(assistant)
    assistant = next
    if (autoSave && !deleted) rememberAssistantDraft(next)
    status = null
    renderStatus()
    if (flush) enqueue(next)
  }

  /** 原版 `N(K, se, $ = true)`。 */
  const setField = (key: string, value: unknown, flush = true): void => {
    applyUpdate((current) => ({ ...current, [key]: value }) as AiAssistant, flush)
  }

  /** 原版 `L()`：显式保存（create 态 + 只读态可达 —— `O7` 的 `onSave: h ? void 0 : L`）。 */
  const saveNow = async (): Promise<void> => {
    if (saving || (await rulesHandle?.finish()) === false) return
    const current = assistant
    const trimmedName = (current.name ?? '').trim()
    if (!trimmedName) return
    status = null
    saving = true
    renderStatus()
    try {
      const ok = await options.onSave({
        ...current,
        name: trimmedName,
        matches: (current.matches ?? []).map((value) => value.trim()).filter(Boolean),
      })
      status = ok ? 'saved' : 'error'
    } catch {
      status = 'error'
    } finally {
      saving = false
      renderStatus()
    }
  }

  /** 原版 `U()`。 */
  const remove = async (): Promise<void> => {
    if (!options.onDelete || saving) return
    const currentQueue = queue
    const token = sessionToken
    status = null
    saving = true
    renderStatus()
    try {
      await currentQueue?.drain()
      if (token !== sessionToken || queue !== currentQueue) return
      const result = await options.onDelete()
      if (result === 'deleted') {
        deleted = true
        currentQueue?.stop()
      } else if (result === 'failed') {
        status = 'error'
      }
    } catch {
      status = 'error'
    } finally {
      saving = false
      renderStatus()
    }
  }

  /** 原版 `I()`：关闭前的守卫（未提交的改动会挡住关闭）。 */
  const closeGuard = async (): Promise<boolean> => {
    if ((await rulesHandle?.finish()) === false) return false
    const currentQueue = queue
    if (!currentQueue) return true
    const token = sessionToken
    saving = true
    renderStatus()
    try {
      await currentQueue.drain()
      if (token !== sessionToken || queue !== currentQueue) return false
      if (!currentQueue.isCommitted(assistant) || dirtyFields.size) {
        status = 'error'
        saving = false
        renderStatus()
        return false
      }
      return true
    } catch {
      status = 'error'
      saving = false
      renderStatus()
      return false
    }
  }

  /** 原版 `_()`：丢弃未保存的改动并关闭。 */
  const discardAndClose = async (): Promise<void> => {
    const currentQueue = queue
    if (!currentQueue) return
    const token = sessionToken
    const revision = readAssistantRevision(id)
    deleted = true
    saving = true
    renderStatus()
    currentQueue.discardPending()
    currentQueue.stop()
    await currentQueue.drain()
    if (revision !== undefined) releaseAssistantDraft(id, revision)
    if (token === sessionToken && queue === currentQueue) options.onClose()
  }

  /** 原版 `z()`：只读态规则表提交 ⇒ 写补丁。 */
  const commitMatches = async (values: string[], mode: RulesCommitMode): Promise<boolean> => {
    if (!options.onSaveMatches || displayBusy() || ruleSaving) return false
    ruleError = false
    ruleRefreshError = false
    const deduped = [...new Set(values.map((value) => value.trim()).filter(Boolean))]
    const current = assistant.matches ?? []
    if (
      deduped.length === current.length &&
      deduped.every((value, index) => value === current[index])
    ) {
      return true
    }
    ruleSaving = true
    renderStatus()
    try {
      const result = await options.onSaveMatches(deduped, mode)
      if (result.saved) {
        setField('matches', deduped)
        ruleRefreshError = !!result.refreshFailed
        return true
      }
      ruleError = true
      return false
    } catch {
      ruleError = true
      return false
    } finally {
      ruleSaving = false
      renderStatus()
    }
  }

  function renderStatus(): void {
    const busy = displayBusy()
    statusNode.hidden = !status
    if (status) {
      statusNode.setAttribute('role', status === 'error' ? 'alert' : 'status')
      statusNode.dataset.state = status
      statusNode.textContent =
        status === 'saving'
          ? t('ui_fadf24db')
          : status === 'saved'
            ? t('ui_7e68eb62')
            : t('ui_2aa466a8')
    }
    const showRecovery = autoSave && status === 'error'
    retryButton.hidden = !showRecovery
    discardButton.hidden = !showRecovery
    retryButton.disabled = busy
    discardButton.disabled = busy
    createSaveButton.disabled = busy
    deleteButton.hidden = !options.onDelete
    deleteButton.disabled = busy
    footerSaveButton.hidden = autoSave
    footerSaveButton.disabled = busy
    if (rulesOptions) {
      rulesOptions.disabled = readOnly ? busy || !options.onSaveMatches : busy
      rulesHandle?.refresh()
    }
    promptHandle?.setDisabled(readOnly || busy)
    ruleErrorNode.hidden = !ruleError
    ruleRefreshErrorNode.hidden = !ruleRefreshError
  }

  /* —— 队列挂载（原版 `HSt` 的第一个 `ie()`）—— */
  if (autoSave && options.onAutoSave) {
    const autoSaveFn = options.onAutoSave
    queue = acquireAssistantQueue(
      id,
      options.assistant,
      async (next, revision, complete) => {
        const ok = await autoSaveFn(next)
        if (ok) persistedMatches = [...(next.matches ?? [])]
        if (ok && complete && revision !== undefined) releaseAssistantDraft(id, revision)
        return ok
      },
      (next) => {
        status = next
        if (
          next === 'saved' &&
          !dirtyFields.size &&
          !assistant.matches?.some((value) => !value.trim()) &&
          queue?.isCommitted(assistant)
        ) {
          const revision = readAssistantRevision(id)
          if (revision !== undefined) releaseAssistantDraft(id, revision)
        }
        renderStatus()
      },
    )
    status = draft ? (queue.isBusy() ? 'saving' : queue.isCommitted(draft) ? null : 'error') : null
  }

  /* —— DOM —— */
  body.textContent = ''

  // ① 身份段（原版 `Xg({actions: W, ...})`）
  const identitySection = document.createElement('section')
  identitySection.className = 'settings-v2-catalog-drawer-section'
  if (options.editable) {
    const header = document.createElement('header')
    header.appendChild(document.createElement('span'))
    header.appendChild(inlineActions)
    identitySection.appendChild(header)
  }
  if (readOnly) {
    const identity = document.createElement('div')
    identity.className = 'settings-v2-catalog-drawer-identity'
    const avatar = document.createElement('span')
    avatar.className = 'settings-v2-catalog-avatar'
    if (assistant.avatar) {
      const img = document.createElement('img')
      img.src = assistant.avatar
      img.alt = ''
      avatar.appendChild(img)
    } else {
      const letter = document.createElement('span')
      letter.textContent = (assistant.name ?? '').slice(0, 1).toUpperCase()
      avatar.appendChild(letter)
    }
    const nameBox = document.createElement('span')
    const strong = document.createElement('strong')
    strong.textContent = assistant.name ?? null
    nameBox.appendChild(strong)
    identity.append(avatar, nameBox)
    if (options.onOperate) {
      const operate = document.createElement('button')
      operate.type = 'button'
      operate.className =
        'settings-v2-action settings-v2-action--neutral settings-v2-action--compact settings-v2-ai-assistant-install'
      operate.textContent = options.installed ? t('ui_a1e2b002') : t('ui_a1e2b001')
      operate.addEventListener('click', () => options.onOperate?.())
      identity.appendChild(operate)
    }
    identitySection.appendChild(identity)
    if (assistant.description) {
      const description = document.createElement('p')
      description.className = 'settings-v2-ai-assistant-description'
      description.textContent = assistant.description
      identitySection.appendChild(description)
    }
    if (assistant.details) {
      // ⚠️ 原版 `details` 走 `cn.sanitize()` + `dangerouslySetInnerHTML`；
      // 本项目**不渲染 HTML**（远端内容注入面）⇒ 纯文本呈现。
      const details = document.createElement('div')
      details.className = 'settings-v2-ai-assistant-details'
      details.textContent = assistant.details
      identitySection.appendChild(details)
    }
  }
  body.appendChild(identitySection)

  // ② 字段段（原版 `Xg({className: 'settings-v2-ai-assistant-fields-section'})`）
  if (options.editable) {
    const fieldsSection = document.createElement('section')
    fieldsSection.className =
      'settings-v2-catalog-drawer-section settings-v2-ai-assistant-fields-section'
    const nameField = document.createElement('label')
    nameField.className = 'settings-v2-catalog-drawer-field'
    const nameLabel = document.createElement('span')
    nameLabel.textContent = t('ui_89f1556b')
    const nameInput = document.createElement('input')
    nameInput.value = assistant.name ?? ''
    nameInput.maxLength = 80
    nameInput.addEventListener('input', () => {
      dirtyFields.add('name')
      fieldValues.name = nameInput.value
      setField('name', nameInput.value, false)
    })
    nameInput.addEventListener('blur', () => {
      if (!dirtyFields.delete('name')) return
      fieldValues.name = assistant.name
      enqueue(assistant)
    })
    nameField.append(nameLabel, nameInput)
    fieldsSection.appendChild(nameField)

    if (assistant.maxTextLengthPerRequest != null) {
      const lengthField = document.createElement('label')
      lengthField.className = 'settings-v2-catalog-drawer-field'
      const lengthLabel = document.createElement('span')
      lengthLabel.textContent = t('ui_f91a1d66')
      const lengthInput = document.createElement('input')
      lengthInput.type = 'number'
      lengthInput.min = '1'
      lengthInput.value = String(assistant.maxTextLengthPerRequest)
      lengthInput.addEventListener('input', () => {
        dirtyFields.add('maxTextLengthPerRequest')
        fieldValues.maxTextLengthPerRequest = Number(lengthInput.value)
        setField('maxTextLengthPerRequest', Number(lengthInput.value), false)
      })
      lengthInput.addEventListener('blur', () => {
        if (!dirtyFields.delete('maxTextLengthPerRequest')) return
        fieldValues.maxTextLengthPerRequest = assistant.maxTextLengthPerRequest
        enqueue(assistant)
      })
      lengthField.append(lengthLabel, lengthInput)
      fieldsSection.appendChild(lengthField)
    }
    body.appendChild(fieldsSection)
  }

  // ③ 规则段（原版 `R ? div.settings-v2-ai-assistant-rules : O0`）
  const rulesLabels = {
    save: t('ui_fadf24db'),
    cancel: t('ui_3c9e1f58'),
    edit: t('ui_4c8e1a92'),
    delete: t('ui_7f3a9c15'),
    actions: t('ui_5c1e9a72'),
    batchDelete: t('ui_362aedce'),
  }
  const baseRulesOptions: WebsiteRulesSectionOptions = {
    title: t('ui_e808b87e'),
    description: t('ui_dfec9318'),
    sectionClassName: 'settings-v2-ai-assistant-rules-section',
    itemLabel: t('ui_9155ff65'),
    placeholder: '*.example.com',
    addLabel: readOnly ? t('ui_59843db4') : t('ui_2b9e6d73'),
    saveLabel: t('ui_fadf24db'),
    discardEmptyNewValue: true,
    disabled: readOnly ? displayBusy() || !options.onSaveMatches : displayBusy(),
    value: assistant.matches ?? [],
    errorLabel: t('ui_e9ddd7c3'),
    labels: rulesLabels,
    confirmDelete: () => confirmDialog(t('ui_5aefbfec'), t('ui_7f3a9c15'), t('ui_3c9e1f58')),
  }
  rulesOptions = readOnly
    ? { ...baseRulesOptions, onCommit: commitMatches }
    : {
        ...baseRulesOptions,
        persistedValues: options.mode === 'detail' ? persistedMatches : [],
        onChange: (next) => setField('matches', next),
        ...(autoSave
          ? {
              onTextDraft: (next: string[]) => setField('matches', next, false),
              onTextFinish: () => enqueue(assistant),
            }
          : {}),
      }
  const rules = createWebsiteRulesSection(rulesOptions)
  rulesHandle = rules.handle
  if (readOnly) {
    const rulesWrapper = document.createElement('div')
    rulesWrapper.className = 'settings-v2-ai-assistant-rules'
    rulesWrapper.append(rules.element, ruleErrorNode, ruleRefreshErrorNode)
    body.appendChild(rulesWrapper)
  } else {
    body.appendChild(rules.element)
  }

  // ④ 开关组（原版 `div.settings-v2-ai-assistant-switch-group`）
  if (options.editable) {
    const group = document.createElement('div')
    group.className = 'settings-v2-ai-assistant-switch-group'
    const makeRow = (
      label: string,
      description: string,
      checked: boolean,
      onChange: (value: boolean) => void,
    ): HTMLElement => {
      const row = document.createElement('div')
      row.className = 'settings-v2-catalog-drawer-switch-row'
      const copy = document.createElement('span')
      const strong = document.createElement('strong')
      strong.textContent = label
      const small = document.createElement('small')
      small.textContent = description
      copy.append(strong, small)
      const switchLabel = document.createElement('label')
      switchLabel.className = 'settings-v2-catalog-switch'
      const input = document.createElement('input')
      input.type = 'checkbox'
      input.setAttribute('role', 'switch')
      input.setAttribute('aria-label', label)
      input.checked = checked
      input.addEventListener('change', () => onChange(input.checked))
      switchLabel.appendChild(input)
      row.append(copy, switchLabel)
      return row
    }
    group.append(
      makeRow(t('ui_3c0cf2ea'), t('ui_6f516f18'), isOnlyTranslation(assistant), (value) =>
        applyUpdate((current) => setOnlyTranslation(current, value)),
      ),
      makeRow(t('ui_869b73af'), t('ui_f094544a'), assistant.enableRenderHtmlTag === true, (value) =>
        setField('enableRenderHtmlTag', value),
      ),
    )
    body.appendChild(group)
  }

  // ⑤ 提示词区（原版 `Xg({ title: a("settingsV2.aiAssistant.promptDetails") })`，
  //    @4335982 —— **恒渲染**，且是抽屉主体的最后一个子节点）。
  const serviceName = t('ui_560040c5')
  const prompt = createAssistantPromptSection({
    labels: {
      title: t('ui_2f0bb123'),
      mode: t('ui_d515d40f'),
      modeRecommended: t('ui_998318cf'),
      modeCustom: t('ui_8e45de6a'),
      modeHintRecommended: t('ui_be3022e5'),
      modeHintCustom: t('ui_bc39fa2c'),
      taskSystemPrompt: t('ui_19398128'),
      taskSystemPromptDescription: t('ui_de9b4699'),
      userPrompt: t('ui_d6786462'),
      userPromptDescription: t('ui_74f9063f'),
      itemsPerRequest: t('ui_b74772de'),
      itemsPerRequestDescription: t('ui_853c6cd5'),
      systemPrompt: t('ui_19398128'),
      // ⚠️ 这两条说明的原文用**具名占位符** `{service}`（原版 `description.systemPrompt` /
      //    `description.prompt` 逐字如此）⇒ 本项目 `t()` 只认 `{1}`..`{9}`，传参**不会**替换，
      //    必须按项目既有的具名占位符口径 `.replace('{name}', v)` 处理
      //    （同 `src/ui/popup/index.ts` 的 `{translationMode}` 写法）。
      systemPromptDescription: t('ui_82b704a4').replace('{service}', serviceName),
      systemPromptPlaceholder: t('ui_dcd86795'),
      prompt: t('ui_396b8f78'),
      promptDescription: t('ui_756c33b2').replace('{service}', serviceName),
      multiplePrompt: t('ui_1348c8f8'),
      multiplePromptDescription: t('ui_2d8cc87a'),
      maxTextGroupLengthPerRequest: t('ui_01bba3a5'),
      maxTextGroupLengthPerRequestDescription: t('ui_1a2e0d7b'),
    },
    getAssistant: () => assistant,
    service: aiPromptService,
    editable: options.editable,
    disabled: readOnly || displayBusy(),
    onAiBatchChange: (patch) => applyUpdate((current) => mergeAssistantAiBatch(current, patch)),
    // 原版 `onLegacyChange`：`se === undefined` ⇒ **删除**该键（继承服务设置）。
    onLegacyChange: (key, value) =>
      applyUpdate((current) => {
        const next = { ...current, [key]: value } as Record<string, unknown>
        if (value === undefined) delete next[key]
        return next as AiAssistant
      }),
  })
  promptHandle = prompt
  body.appendChild(prompt.element)

  /* —— 事件 —— */
  retryButton.addEventListener('click', () => enqueue(assistant))
  discardButton.addEventListener('click', () => void discardAndClose())
  createSaveButton.addEventListener('click', () => void saveNow())
  footerSaveButton.addEventListener('click', () => void saveNow())
  deleteButton.addEventListener('click', () => void remove())

  renderStatus()

  const requestClose = async (): Promise<void> => {
    if (displayBusy() || drawer.classList.contains('is-closing')) return
    if (options.mode === 'detail' && !(await closeGuard())) return
    closeDrawerShell(drawer, () => options.onClose())
  }
  for (const closer of drawer.querySelectorAll('[data-ai-close]')) {
    closer.addEventListener('click', (event) => {
      event.preventDefault()
      void requestClose()
    })
  }
  drawer.onclose = null
  drawer.oncancel = (event) => {
    event.preventDefault()
    void requestClose()
  }
  openDrawerShell(drawer)

  aiDrawerSession = {
    id,
    dispose: () => {
      sessionToken++
      queue?.stop()
      promptHandle?.dispose()
      promptHandle = null
      const active = document.activeElement
      if (active instanceof HTMLElement && drawer.contains(active)) active.blur()
    },
  }
}

/**
 * 原版 `_7e()` 在 `assistant` 还没到（loading / getDataError）时仍然按
 * `mode="detail"` + `editable=false` 渲染外壳 ⇒ 标题是「AI 专家详情」，
 * 类名带 `settings-v2-ai-assistant-detail`。
 */
function applyReadOnlyDrawerShell(drawer: HTMLDialogElement): void {
  const titleNode = document.getElementById('ai-detail-title')
  if (titleNode) titleNode.textContent = t('ui_a1e2b003')
  drawer.className =
    'settings-v2-drawer settings-v2-catalog-detail-drawer settings-v2-ai-assistant-drawer settings-v2-ai-assistant-detail'
  if (drawer.open) drawer.classList.add('is-open')
}

/** 抽屉加载态（原版 `_7e()` 的 `loading` 分支）。 */
function showAssistantDrawerLoading(): void {
  const drawer = document.getElementById('ai-detail-drawer') as HTMLDialogElement | null
  const body = document.getElementById('ai-detail-body')
  if (!drawer || !body) return
  aiDrawerSession?.dispose()
  aiDrawerSession = null
  applyReadOnlyDrawerShell(drawer)
  body.textContent = ''
  const area = document.createElement('div')
  area.className = 'settings-v2-loading-area'
  area.setAttribute('aria-busy', 'true')
  const status = document.createElement('p')
  status.className = 'settings-v2-status'
  status.textContent = t('ui_a1e2b004')
  area.appendChild(status)
  body.appendChild(area)
  openDrawerShell(drawer)
}

/** 抽屉取数失败（原版 `_7e()` 的 `getDataError` 分支）。 */
function showAssistantDrawerError(): void {
  const drawer = document.getElementById('ai-detail-drawer') as HTMLDialogElement | null
  const body = document.getElementById('ai-detail-body')
  if (!drawer || !body) return
  applyReadOnlyDrawerShell(drawer)
  body.textContent = ''
  const status = document.createElement('p')
  status.className = 'settings-v2-status'
  status.setAttribute('role', 'alert')
  status.dataset.state = 'error'
  status.textContent = t('ui_a1e2b005')
  body.appendChild(status)
  openDrawerShell(drawer)
}

/** 关闭抽屉（原版 `onClose`）。 */
function closeAssistantDrawer(): void {
  const drawer = document.getElementById('ai-detail-drawer') as HTMLDialogElement | null
  aiDrawerSession?.dispose()
  aiDrawerSession = null
  if (!drawer) return
  cancelPendingDrawerClose(drawer)
  drawer.classList.remove('is-open', 'is-closing')
  releaseDrawerScrollLock(drawer)
  if (drawer.open) drawer.close()
}

/* —— 抽屉外壳（原版 `Kn`，`options_v2.js` @2379101-2384400）—— */

let scrollLockCount = 0
let scrollLockRestore: (() => void) | null = null

/** 原版 `ult()`：引用计数的滚动锁（`overflow:hidden` + 滚动条宽度补偿）。 */
function lockPageScroll(): () => void {
  if (scrollLockCount++ === 0) {
    const root = document.documentElement
    const body = document.body
    const prevOverflow = root.style.overflow
    const prevPadding = body.style.paddingRight
    const gap = Math.max(0, globalThis.innerWidth - root.clientWidth)
    root.style.overflow = 'hidden'
    if (gap > 0) {
      const current = Number.parseFloat(getComputedStyle(body).paddingRight) || 0
      body.style.paddingRight = `${current + gap}px`
    }
    scrollLockRestore = () => {
      root.style.overflow = prevOverflow
      body.style.paddingRight = prevPadding
    }
  }
  let released = false
  return () => {
    if (released) return
    released = true
    scrollLockCount = Math.max(0, scrollLockCount - 1)
    if (scrollLockCount === 0) {
      scrollLockRestore?.()
      scrollLockRestore = null
    }
  }
}

const drawerScrollReleases = new WeakMap<HTMLElement, () => void>()
const pendingDrawerCloses = new WeakMap<HTMLElement, () => void>()
const drawerOpeners = new WeakMap<HTMLElement, HTMLElement>()

function releaseDrawerScrollLock(drawer: HTMLElement): void {
  drawerScrollReleases.get(drawer)?.()
  drawerScrollReleases.delete(drawer)
}

function cancelPendingDrawerClose(drawer: HTMLElement): void {
  pendingDrawerCloses.get(drawer)?.()
  pendingDrawerCloses.delete(drawer)
}

/**
 * 原版 `Kn` 的挂载 effect：`showModal()` 之后下一帧才加 `is-open`
 * （面板 `translateX(100%) → 0` 滑入 + 遮罩淡入），并锁住页面滚动。
 */
function openDrawerShell(drawer: HTMLElement): void {
  cancelPendingDrawerClose(drawer)
  drawer.classList.remove('is-closing')
  const dialog = drawer as HTMLDialogElement
  if (typeof dialog.showModal === 'function') {
    if (!dialog.open) dialog.showModal()
  } else {
    drawer.hidden = false
  }
  if (!drawerScrollReleases.has(drawer)) drawerScrollReleases.set(drawer, lockPageScroll())
  if (!drawerOpeners.has(drawer)) {
    const active = document.activeElement
    if (active instanceof HTMLElement) drawerOpeners.set(drawer, active)
  }
  requestAnimationFrame(() => {
    if (!drawer.classList.contains('is-closing')) drawer.classList.add('is-open')
  })
}

/** 原版 `Kn` 的 `_()` + 卸载清理：放滚动锁、把焦点还给打开前的元素，再回调 `onClose`。 */
function finalizeDrawerClose(drawer: HTMLElement, onClose: () => void): void {
  drawer.classList.remove('is-closing')
  releaseDrawerScrollLock(drawer)
  const opener = drawerOpeners.get(drawer)
  drawerOpeners.delete(drawer)
  onClose()
  if (opener?.isConnected) opener.focus()
}

/**
 * 原版 `Kn` 的 `R()` + 关闭 effect：去掉 `is-open` → 等面板 `transform` 过渡结束
 * （`llt = 350ms` 兜底；`prefers-reduced-motion` 立即收尾）→ 回调 `onClose`。
 */
function closeDrawerShell(drawer: HTMLElement, onClose: () => void): void {
  if (!drawer.classList.contains('is-open')) {
    finalizeDrawerClose(drawer, onClose)
    return
  }
  drawer.classList.add('is-closing')
  drawer.classList.remove('is-open')
  const panel = drawer.querySelector<HTMLElement>('.settings-v2-drawer-panel')
  if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    finalizeDrawerClose(drawer, onClose)
    return
  }
  let finished = false
  const finish = (): void => {
    if (finished) return
    finished = true
    pendingDrawerCloses.delete(drawer)
    panel?.removeEventListener('transitionend', onTransitionEnd)
    clearTimeout(timer)
    finalizeDrawerClose(drawer, onClose)
  }
  const onTransitionEnd = (event: TransitionEvent): void => {
    if (event.target === panel && event.propertyName === 'transform') finish()
  }
  const timer = setTimeout(finish, 350)
  panel?.addEventListener('transitionend', onTransitionEnd)
  pendingDrawerCloses.set(drawer, () => {
    finished = true
    panel?.removeEventListener('transitionend', onTransitionEnd)
    clearTimeout(timer)
  })
}

/**
 * 打开 `#ai/<id>` 详情（原版 `j7e()` 的 `H` / `V` / `W` / `$` / `q`）。
 *
 * - 自定义专家（`customAiAssistants` 命中）⇒ 直接用本地对象，可编辑；
 * - 内置专家 ⇒ 先显示 loading，再拉远端完整对象；拉不到回退「已安装 / 目录」条目。
 */
async function openAssistantDetail(id: string): Promise<void> {
  const custom = aiCustomAssistants.find((item) => item.id === id)
  if (custom) {
    mountAssistantDrawer({
      mode: 'detail',
      assistant: {
        ...custom,
        matches: applyAssistantMatches(custom.matches ?? [], aiAssistantsMatches[custom.id]),
      },
      raw: custom,
      editable: true,
      installed: true,
      onClose: () => {
        closeAssistantDrawer()
        if (location.hash.startsWith('#ai/')) location.hash = '#ai'
      },
      onSave: (next) => saveCustomAssistantToConfig(next, false),
      onAutoSave: (next) => saveCustomAssistantToConfig(next, true),
      onDelete: () => deleteCustomAssistant(custom),
    })
    return
  }

  showAssistantDrawerLoading()
  const fetched = await fetchAssistantDetail(id)
  const raw = fetched ?? findInstalledAssistant(id) ?? parseCatalogAssistant(id)
  if (!raw) {
    showAssistantDrawerError()
    return
  }
  const text = resolveAssistantText(raw)
  mountAssistantDrawer({
    mode: 'detail',
    assistant: {
      ...raw,
      ...text,
      matches: applyAssistantMatches(raw.matches ?? [], aiAssistantsMatches[raw.id]),
    },
    raw,
    editable: false,
    installed: isAssistantInstalled(raw.id),
    onClose: () => {
      closeAssistantDrawer()
      if (location.hash.startsWith('#ai/')) location.hash = '#ai'
    },
    // 原版 `j7e()` **无条件**传 `onSave: Te`，而 `HSt` 的 `O7` 用
    // `onSave: h ? void 0 : L`（`h` = 自动保存）⇒ 只读态也有「保存」按钮，
    // 点击后按原版 `Te()` 把它写进 `customAiAssistants`。
    onSave: (next) => saveCustomAssistantToConfig(next, false),
    onOperate: () => {
      const installed = isAssistantInstalled(raw.id)
      void operateAssistant(raw.id, installed).then(() => {
        const next = findInstalledAssistant(raw.id)
        if (next) void openAssistantDetail(raw.id)
        else closeAssistantDrawer()
      })
    },
    onSaveMatches: (values) => saveBuiltinAssistantMatches(raw, values),
  })
}

/** 打开「添加自定义 AI 专家」（原版 `j7e()` 的 `te()` + `_(true)` + `me(ae)`）。 */
function openAssistantCreate(): void {
  const created = createCustomAssistant(
    aiOpenaiService,
    aiCommonService,
    `custom-${crypto.randomUUID().slice(0, 8)}`,
    `${t('ui_6b4e9f27')}-${aiCustomAssistants.length + 1}`,
  )
  mountAssistantDrawer({
    mode: 'create',
    assistant: created,
    raw: created,
    editable: true,
    installed: true,
    onClose: () => {
      closeAssistantDrawer()
      if (location.hash.startsWith('#ai/')) location.hash = '#ai'
    },
    onSave: async (next) => {
      const ok = await saveCustomAssistantToConfig(next, false)
      // 原版 `Te()` 成功分支：退出 create 态并把 hash 复位到 `#ai`。
      if (ok) {
        closeAssistantDrawer()
        location.hash = '#ai'
      }
      return ok
    },
  })
}

/**
 * 绑定详情抽屉的关闭与 `#ai/<id>` 深链（原版 `R7e()` @4326389：
 * `t.split("?")[0].startsWith("#ai/") && decodeURIComponent(t.slice(4))`）。
 */
function bindAssistantDetail(): void {
  const applyHash = (): void => {
    const raw = location.hash.split('?')[0] ?? ''
    if (!raw.startsWith('#ai/')) return
    const id = decodeURIComponent(raw.slice(4)).trim()
    if (id) void openAssistantDetail(id)
  }
  window.addEventListener('hashchange', applyHash)
  applyHash()
}

/**
 * 拉取专家完整对象（原版 `t6()` @995225：`api/plugins/<id>.json`）。
 *
 * ⚠️ 远端不可用时返回 `null`（原版 `getDataError` 提示），不写入半成品数据。
 */
async function fetchAssistantDetail(id: string): Promise<AiAssistant | null> {
  try {
    const response = await fetch(`${CATALOG_BASE_URL}api/plugins/${encodeURIComponent(id)}.json`)
    if (!response.ok) return null
    const raw: unknown = await response.json()
    // 远端 JSON ⇒ 走 schema 校验（`aiAssistantSchema` 是 looseObject，
    // 未识别字段保留）；`id` 缺省时用请求的 id 兜底（原版按 URL 里的 id 安装）。
    const parsed = aiAssistantSchema.safeParse(
      raw && typeof raw === 'object' && !('id' in raw) ? { ...raw, id } : raw,
    )
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

/**
 * 目录摘要兜底（原版 `j7e()` 的 `W.assistant || b.find(le => le.id === n) || se`）。
 *
 * 目录条目（`meta.json`）只带摘要字段、没有 `matches`；过一遍 `aiAssistantSchema`
 * （`looseObject`，未识别字段保留）把它规整成专家对象。
 */
function parseCatalogAssistant(id: string): AiAssistant | null {
  const item = (aiBuiltinCatalog ?? []).find((entry) => entry.id === id)
  if (!item) return null
  const parsed = aiAssistantSchema.safeParse(item)
  return parsed.success ? parsed.data : null
}

function renderAiBuiltinExperts(): void {
  const list = document.getElementById('ai-builtin-list')
  const area = document.getElementById('ai-builtin-area')
  const error = document.getElementById('ai-builtin-error')
  if (!list) return
  list.textContent = ''
  // ⚠️ `null` = **还没开始加载**（`init()` 里语言回退会先调一次渲染），
  //   此时不能动 `aria-busy` 与错误提示，否则会闪出「远端目录暂不可用」。
  const items = aiBuiltinCatalog
  if (!items) return
  for (const item of items) {
    const text = resolveCatalogText(item, interfaceLanguage)
    const installed = isAssistantInstalled(item.id)
    const busy = aiBusyAssistantId === item.id
    list.appendChild(
      createCatalogRow({
        name: text.name,
        description: text.description,
        avatar: item.avatar,
        // 原版 identity 的 href 是页内深链（`tw()` = `#ai/<id>`）。
        href: `#ai/${encodeURIComponent(item.id)}`,
        actions: [
          {
            label: t('ui_4f55ee1e'), // 详情
            onClick: () => {
              void openAssistantDetail(item.id)
            },
          },
          {
            // 原版 `F7e()`：内置行第二个按钮 —— 已安装 ⇒「卸载」(danger) / 否则「安装」。
            label: installed ? t('ui_a1e2b002') : t('ui_a1e2b001'),
            danger: installed,
            disabled: busy,
            onClick: () => {
              void operateAssistant(item.id, installed)
            },
          },
        ],
      }),
    )
  }
  if (area) area.setAttribute('aria-busy', 'false')
  if (error) error.hidden = items.length > 0
}

function loadAiBuiltinCatalog(): void {
  const requestId = ++aiBuiltinRequestId
  const error = document.getElementById('ai-builtin-error')
  if (error) error.hidden = true
  void loadCatalog('ai-assistants', {
    isCurrent: () => requestId === aiBuiltinRequestId,
    onCache: (items) => {
      aiBuiltinCatalog = items
      renderAiBuiltinExperts()
    },
    onRefresh: (items) => {
      aiBuiltinCatalog = items
      renderAiBuiltinExperts()
    },
    onError: () => {
      aiBuiltinCatalog = aiBuiltinCatalog ?? []
      renderAiBuiltinExperts()
      const node = document.getElementById('ai-builtin-error')
      if (node) node.hidden = false
      const area = document.getElementById('ai-builtin-area')
      if (area) area.setAttribute('aria-busy', 'false')
    },
  })
}

/**
 * 「内置术语库」目录。
 *
 * 原版：远端 `<termsBaseUrl>meta/index.json`（`T0()`，`entry.js:65521-65527`），
 * 结构与 AI 专家不同 —— **顶层数组**，字段 `{ id, name, description, author,
 * glossary, langs, i18ns }`（实采），语言字段是 **`i18ns`**（复数）。
 * 加载编排同 `U7()`：先缓存后刷新，失败且有缓存则不报错。
 */
let termsBuiltinCatalog: CatalogItem[] | null = null
let termsBuiltinRequestId = 0

function renderTermsCatalog(): void {
  const list = document.getElementById('terms-builtin-list')
  const area = document.getElementById('terms-builtin-area')
  const error = document.getElementById('terms-builtin-error')
  if (!list) return
  list.textContent = ''
  // 同 AI 专家：`null` = 尚未加载，不动 busy/错误提示。
  const items = termsBuiltinCatalog
  if (!items) return
  for (const item of items) {
    const text = resolveCatalogText(item, interfaceLanguage)
    list.appendChild(
      createCatalogRow({
        name: text.name,
        description: text.description,
        actions: [
          {
            label: t('ui_4c8e1a92'), // 编辑
            onClick: () => {
              window.open(
                `${CATALOG_BASE_URL}glossaries/${encodeURIComponent(item.id)}`,
                '_blank',
                'noreferrer',
              )
            },
          },
        ],
      }),
    )
  }
  if (area) area.setAttribute('aria-busy', 'false')
  if (error) error.hidden = items.length > 0
}

function loadTermsCatalog(): void {
  const requestId = ++termsBuiltinRequestId
  const error = document.getElementById('terms-builtin-error')
  if (error) error.hidden = true
  void loadCatalog('terms', {
    isCurrent: () => requestId === termsBuiltinRequestId,
    onCache: (items) => {
      termsBuiltinCatalog = items
      renderTermsCatalog()
    },
    onRefresh: (items) => {
      termsBuiltinCatalog = items
      renderTermsCatalog()
    },
    onError: () => {
      termsBuiltinCatalog = termsBuiltinCatalog ?? []
      renderTermsCatalog()
      const node = document.getElementById('terms-builtin-error')
      if (node) node.hidden = false
      const area = document.getElementById('terms-builtin-area')
      if (area) area.setAttribute('aria-busy', 'false')
    },
  })
}

/**
 * **批量测速**（原版 `settingsV2.services.batchVerify` = "Test all"，
 * `options_v2/entry.js:121968-121977`）。
 *
 * 逐个服务调 `service:test` ⇒ 每行的时延列各自更新
 * （`testService()` 会把结果记进 `serviceTestStates` ⇒ 列表重绘后保持）。
 */
async function testAllServices(): Promise<void> {
  const button = document.getElementById('svc-test-all') as HTMLButtonElement | null
  if (button) button.disabled = true
  try {
    for (const service of configuredServices) {
      await testService(service.id, svcStatus)
    }
    renderServiceList(currentTranslationService)
  } finally {
    if (button) button.disabled = false
  }
}

/**
 * 渲染场景服务分配面板。
 *
 * @param values 场景字段 → 服务 id（`inherit` = 跟随网页翻译）。
 */
function renderSceneServices(values: Record<string, string>): void {
  sceneServiceValues = values
  svcAssignmentList.textContent = ''
  for (const scene of SCENE_SERVICES) {
    const row = document.createElement('div')
    row.className = 'settings-v2-scene-service-row'
    row.dataset.settingsTarget = scene.target
    // ⚠️ 原版渲染时就给可定位节点写 `tabIndex:-1`（`c("section",{…,tabIndex:-1})`），
    //   `En()` 的 `focus()` 依赖它。此处是**运行时生成**的节点，
    //   不走 `modernizeRow()` ⇒ 必须自己补，否则搜索跳过来有高亮但没焦点。
    row.tabIndex = -1

    const label = document.createElement('h3')
    const iconEl = sceneIcon(scene.icon)
    iconEl.classList.add('settings-v2-nav-icon')
    label.appendChild(iconEl)
    label.appendChild(document.createTextNode(t(scene.labelKey)))
    row.appendChild(label)

    const select = document.createElement('select')
    select.className = 'settings-v2-service-select'
    select.id = `scene-service-${scene.target}`
    select.setAttribute('aria-label', t(scene.labelKey))

    // 「跟随网页翻译」选项（划词 / 悬停）
    if (scene.field !== 'translationService') {
      const inherit = document.createElement('option')
      inherit.value = 'inherit'
      inherit.textContent = t(scene.inheritLabelKey)
      select.appendChild(inherit)
    }
    for (const service of configuredServices) {
      const option = document.createElement('option')
      option.value = service.id
      option.textContent = service.name || service.id
      select.appendChild(option)
    }
    select.value =
      values[scene.field] ?? (scene.field === 'translationService' ? 'bing' : 'inherit')
    // 服务列表里没有当前值（例如服务已被删）⇒ 补一个占位项，避免下拉显示空白。
    if (![...select.options].some((o) => o.value === select.value)) {
      const fallback = document.createElement('option')
      fallback.value = select.value
      fallback.textContent = select.value
      select.appendChild(fallback)
    }

    select.addEventListener('change', () => {
      void setSceneService(scene.field, select.value)
    })
    row.appendChild(select)

    // 「当前使用: X」说明行（原版 `kd()` compact 变体的 `resolvedLabel`，
    // `options_v2/entry.js:121258-121261`）。
    if (scene.resolvedLabelKey) {
      const resolved = document.createElement('small')
      resolved.className = 'settings-v2-scene-service-resolved'
      // ⚠️ `t()` 用 `{1}` 序号占位符（`src/ui/i18n.ts:79`）⇒ 传**位置参数**。
      resolved.textContent = t(scene.resolvedLabelKey, resolveSceneServiceName(select.value))
      row.appendChild(resolved)
    }
    svcAssignmentList.appendChild(row)
  }
}

/**
 * 场景服务下拉里某个值的**显示名**（原版 `resolvedLabel` 的 `{service}` 插值）。
 *
 * `inherit` ⇒ 显示「跟随网页翻译」；否则显示服务名。
 */
function resolveSceneServiceName(serviceId: string): string {
  if (serviceId === 'inherit') return t('ui_7c2d9e51')
  // ⚠️ 2026-12-06（F-262）：免费引擎名走 i18n（原版 `translationServices.google`
  //   =「谷歌翻译」/ en「Google Translate」）。后台的 `FREE_LABELS` 是固定中文，
  //   Service Worker 里读不到多语言表 ⇒ 必须在前端按 id 解析。
  const free = freeEngineLabel(serviceId)
  if (free) return free
  const service = configuredServices.find((s) => s.id === serviceId)
  return service?.name || serviceId
}

/** 免费引擎的本地化名（原版 `translationServices.google/bing`）。 */
function freeEngineLabel(id: string): string | null {
  if (id === 'google') return t('ui_68c3025c')
  if (id === 'bing') return t('ui_2d338d66')
  return null
}

/**
 * 写入场景服务（原版 `Li()` 的语义：`state[serviceType] = serviceId`）。
 *
 * @param field 配置字段名。
 * @param serviceId 服务 id；`inherit` = 跟随网页翻译。
 */
async function setSceneService(
  field: SceneServiceConfig['field'],
  serviceId: string,
): Promise<void> {
  const response = await send({
    type: 'config:set',
    payload: { patch: { [field]: serviceId } },
  })
  if (!response.ok) {
    svcStatus.textContent = t('ui_e9ddd7c3')
    svcStatus.classList.add('error')
    return
  }
  svcStatus.classList.remove('error')
  svcStatus.textContent = ''
  sceneServiceValues = { ...sceneServiceValues, [field]: serviceId }
  // 网页翻译场景 = 默认服务 ⇒ 列表里的「当前默认」标记要跟着变。
  if (field === 'translationService') {
    currentTranslationService = serviceId
    renderServiceList(currentTranslationService)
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
  // ⚠️ 2026-12-12（F-363）：抽屉的**打开态**靠 `.is-open` 类
  // （原版 `Kn()` @2379374 的 React 状态：`.settings-v2-drawer.is-open`
  // ⇒ 面板 `translateX(0)` + 遮罩 `opacity: 1`）。
  // 我方没有 React 状态机 ⇒ 打开时加类、关闭时移除。
  svcEditor.classList.add('is-open')
}
const svcAddButton = el<HTMLButtonElement>('svc-add')

/**
 * **抽屉当前正在编辑的服务 id**（2026-12-12 · F-363 续）。
 *
 * 用途：翻译模式切换时刷新抽屉里的富文本开关显示值
 * （原版 `HDe()` @4254326 的显示值**随翻译模式变**）。
 */
let editingServiceId: string | null = null

/**
 * 刷新抽屉里「启用富文本翻译」开关的显示值。
 *
 * 原版证据：`HDe()`（`options_v2.js` @4254326）——
 * `mode === "dual" ? (dual ?? enable) : (translation ?? enable)`
 * ⇒ 模式专属键优先，缺失才回落基础键，最后回落出厂值。
 */
function syncFreeRichToggleValue(): void {
  if (editingServiceId === null) return
  const rich = document.getElementById('free-rich') as HTMLInputElement | null
  if (!rich) return
  rich.checked = readServiceRichTranslate(
    editingServiceId,
    currentTranslationMode,
    FREE_ENGINE_RICH_DEFAULT,
  )
}

/**
 * 免费引擎（bing / google）的说明文案与出厂富文本值。
 *
 * 原版证据（`options_v2.js`）：
 *  - introduction 走 i18n 键 `translationServices.<type>.introduction`：
 *    - bing = 「Edge 浏览器默认的翻译服务，支持多种语言的翻译。」
 *    - google = 「Chrome 浏览器默认的翻译服务，在免费翻译服务中表现较好。」
 *    （`JC()` @4260327 组装：`` `translationServices.${t?.type}.introduction` ``）
 *  - 富文本出厂值：`r$` 的 `default: !0` ⇒ **默认开**。
 */
const FREE_ENGINE_INTRO: Record<string, string> = {
  bing: 'ui_20a94911',
  google: 'ui_53eb4049',
}
/** 免费引擎「启用富文本翻译」的出厂值（原版 `r$.default = true`）。 */
const FREE_ENGINE_RICH_DEFAULT = true

/**
 * 打开「配置模型」表单（新增与修改共用；DeepSeek 第二步）。
 *
 * 内置目录提供商 ⇒ 切到「第三方模型提供商」Tab 并预选该提供商；
 * 自定义提供商 ⇒ 切到「自定义模型 API」Tab 并载入该提供商。
 */
function openServiceEditor(row: ServiceRow): void {
  // ⚠️ 2026-12-08（F-325）：**不要拦截免费引擎**。
  //   原版每个服务的「配置」都是同一个 `href: '#services/<id>'`
  //   （`options_v2/entry.js` 服务行：`href: \`#services/${q.id}\``），
  //   详情页 `e7e()` 对**所有**服务都渲染同一个编辑器 `XDe()`
  //   （`entry.js:3897074` / `:3876919`）；只是免费引擎的
  //   `providers` / `explicitProps` / `optionalProps` 全空 ⇒ `T=false`
  //   （`entry.js` `XDe` 内 `let T = !b && (!!providers?.length || …)`）
  //   ⇒ **不渲染字段区**，但头部（图标 + 服务名 + 测速按钮 `BSt()`，
  //   `entry.js:3890242`）照常出现。
  //   此前我们在这里插了 `openFreeEngineInfo()`（只弹一行「无需配置」自造文案）
  //   ⇒ 用户点谷歌/微软/DeepL 的「配置」得到「无需配置」，与原版不符。
  openServiceDialog()
  // ⚠️ 判据是「**是不是用户自建的模型 API**」，不是分组（v0.0.82 起
  // 分组只有「免费」/「大模型」，`kind` 不再区分目录提供商与自定义提供商）。
  const provider = customProviders.find((p) => p.providerId === row.id)
  const isFreeEngine = row.kind === 'free'
  // ⚠️ 2026-12-12（F-363 续）：记下当前编辑的服务 id ⇒ 翻译模式切换时
  //   能刷新抽屉里的富文本开关显示值（原版 `HDe()` 的显示值随模式变）。
  editingServiceId = row.id
  // ⚠️ 2026-12-12（F-363）：抽屉头部（服务名 + 描述）**所有服务都要填**
  //   （原版 `BSt()`：`<h3>` = 服务名，`.service-setting-header-introduction`
  //   = introduction 描述）。抽屉**标题**恒为「翻译服务配置」。
  const editorTitle = document.getElementById('svc-editor-title')
  if (editorTitle) editorTitle.textContent = t('ui_9233c0f8')
  const editorName = document.getElementById('svc-editor-name')
  if (editorName) editorName.textContent = row.name
  // ⚠️ 2026-12-12：原版抽屉头**有 48×48 图标**
  //   （`options_v2.css:514`：
  //    `.service-setting-header > div:first-child > div:first-child > img`
  //    = 48×48；免费组卡片是 `.free-model-service-card-icon`，`options-v2.css:586`）。
  //   HTML 里已有 `<img id="svc-editor-icon" hidden>` 这个槽位，
  //   此前**从未被填** ⇒ 图标恒不显示 ⇒ 与原版不符。
  //   图标是**自绘**的（不搬运原版第三方品牌 PNG，见 service-icons.ts）。
  const editorIcon = document.getElementById('svc-editor-icon') as HTMLImageElement | null
  if (editorIcon) {
    // ⚠️ 2026-12-12（规格修正后）：**有官方品牌图标就用真图标**
    //   （`public/icons/services/`）⇒ 与原版一致（用户能认出是哪个服务）。
    //   ⚠️ `free`（原插件自身的「LA」logo）**不搬** ⇒ 走自绘兜底。
    const brandUrl = getBrandIconUrl(row.id)
    editorIcon.src = brandUrl ?? svgToDataUri(renderServiceIconSvg(row.id, 48))
    editorIcon.alt = ''
    editorIcon.width = 48
    editorIcon.height = 48
    editorIcon.hidden = false
  }
  const editorIntro = document.getElementById('svc-editor-intro')
  if (editorIntro) {
    const key = isFreeEngine ? FREE_ENGINE_INTRO[row.id] : undefined
    editorIntro.textContent = key ? t(key) : ''
    editorIntro.hidden = !key
  }
  if (isFreeEngine) {
    // ⚠️ 2026-12-12（F-363）：原版免费引擎的详情页是**抽屉**，含
    //   ① 标题「翻译服务配置」（`e7e()` @4282900 的 `settingsV2.services.editorTitle`）
    //      **不是**服务名 —— 服务名在抽屉**正文里**（`BSt()` 的 `<h3>`）；
    //   ② 服务名（微软翻译 / 谷歌翻译）；
    //   ③ 「点此测试服务」按钮（`verifyService`，`BSt()` 的
    //      `service-setting-verify-button`）；
    //   ④ introduction 描述（`JC()` @4260327 组装
    //      `translationServices.<type>.introduction`）；
    //   ⑤ 「启用富文本翻译」开关 + 说明（免费引擎唯一的可配字段，
    //      `qi.bing.allProps = [r$]`，`r$` = `enableRichTranslate`）。
    //   真机 DOM 快照（`tools/probe-editor-dom.mjs original`）逐项对上。
    svcEditor.dataset.mode = 'free'
    // 头部的「点此测试服务」按原版 `BSt()` 出现。
    const verify = document.getElementById('svc-editor-verify') as HTMLButtonElement | null
    if (verify) {
      verify.hidden = false
      verify.onclick = () => void testService(row.id, svcStatus, undefined, undefined, undefined)
    }
    // 「恢复为默认设置」（原版 `VDe()` @4257229）：
    //   - 免费引擎**显示**（原版 DOM 快照确认：`<a>恢复为默认设置</a>` 可见）；
    //   - 非 custom 组点击 ⇒ 把该服务的用户覆盖**清空**（`b = {}`）⇒ 回到出厂值；
    //   - custom 组 ⇒ 只保留 `["type","name","extends","apiUrl","APIKEY"]`。
    //   本项目免费引擎唯一的用户覆盖就是「启用富文本翻译」⇒ 清空即可回出厂 `true`。
    const reset = document.getElementById('svc-editor-reset') as HTMLAnchorElement | null
    if (reset) {
      reset.hidden = false
      reset.onclick = (event) => {
        event.preventDefault()
        void confirmDialog(t('ui_2d6227b4'), t('ui_64d8cb5b'), t('ui_4d0b4688')).then((ok) => {
          if (!ok) return
          // ⚠️ 原版 `VDe()` 对非 custom 组是 `b = {}` ⇒ **清空**该服务的
          //   用户覆盖（不是写一个值）⇒ 我方传 `undefined` = 删除该键。
          void setServiceRichTranslate(row.id, undefined).then(() => {
            const rich = document.getElementById('free-rich') as HTMLInputElement | null
            if (rich) {
              rich.checked = readServiceRichTranslate(
                row.id,
                currentTranslationMode,
                FREE_ENGINE_RICH_DEFAULT,
              )
            }
          })
        })
      }
    }
    const rich = document.getElementById('free-rich') as HTMLInputElement | null
    if (rich) {
      // ⚠️ 原版 `HDe()`（@4254326）：显示值 = 模式专属键 ?? 基础键 ?? 出厂值。
      rich.checked = readServiceRichTranslate(
        row.id,
        currentTranslationMode,
        FREE_ENGINE_RICH_DEFAULT,
      )
      rich.onchange = () => {
        void setServiceRichTranslate(row.id, rich.checked)
      }
    }
    // ⚠️ 免费引擎走**专用面板**（没有 tab 按钮）⇒ `activateTab('pane-free')`
    //   会把两个配置 tab 都置为非激活，正好符合原版「无页签」。
    activateTab('pane-free')
    return
  }
  {
    delete svcEditor.dataset.mode
    const verify = document.getElementById('svc-editor-verify') as HTMLButtonElement | null
    if (verify) {
      verify.hidden = true
      verify.onclick = null
    }
    // ⚠️ 2026-12-12（F-363）：「恢复为默认设置」本轮**只对免费引擎**实现
    //   （原版 `VDe()` 对所有服务都有，但它清的是 `translationServices[id]` 的
    //   全部用户覆盖；我方大模型的用户覆盖在 `builtinProviderOverrides[id]`
    //   里，清空逻辑与「保存」路径耦合，**另开一轮**做）。
    //   ⇒ 大模型分支先隐藏，避免留下点了没反应的**死控件**。
    const reset = document.getElementById('svc-editor-reset') as HTMLAnchorElement | null
    if (reset) {
      reset.hidden = true
      reset.onclick = null
    }
  }
  if (provider) {
    // ⚠️ 2026-12-08（F-326）：用户要求「点配置默认进『第三方模型提供商』」。
    //
    // ⚠️ 但**自定义提供商不能停在目录页签**：`b-provider` 的选项来自
    //   `BUILTIN_PROVIDER_CATALOG`，没有自定义 id ⇒ 面板会显示**上一个
    //   提供商**的表单，用户以为在配 TokenFree、实际在配 MiniMax，
    //   测速也打到别人身上（这就是「之前是好的、现在有问题」的机理）。
    //   ⇒ 自定义提供商仍进自己的表单页签，但先切目录页签满足默认态，
    //     再切回它自己的表单（用户看到的是它自己的配置）。
    activateTab('pane-catalog')
    startEditCustom(provider)
    // 自定义提供商的 AI 通用设置（服务级）
    void loadAiSettingsFor(cAiFields, row.id)
  } else {
    // 用户 2026-12-04 要求：「大模型列表中，点击配置按钮，打开的窗口
    // 默认要切换到第三方模型提供商页签」。
    // ⚠️ `activateTab` 只切高亮；如果上一次停在「自定义模型 API」，
    // 且 `b-provider` 里没有该 id（目录提供商），面板会显示成上一个
    // 提供商的表单 ⇒ 必须显式强制切到目录页签并重载面板。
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
    svcStatus.textContent = t('ui_e9ddd7c3')
    return
  }
  // 2026-11-27：设为默认 ⇒ 该服务**必须可见**。
  // 原版证据：`options_v2/entry.js:121607-121640` 的 `sDe({ service })` 在写默认服务时
  // 一并写 `translationServices[service.id].visible = true`；
  // popup 侧 `popup.js:14799` 按 `visible == false` 过滤 ⇒ 隐藏的服务不该当默认。
  // 本项目把可见性放在 `hiddenServices` ⇒ 设为默认时从该列表移除。
  if (hiddenServiceIds.has(serviceId)) {
    await setServiceVisible(serviceId, true)
  }
  svcStatus.textContent = t('ui_cdfab96f')
  await loadGeneral()
}

// —— Tab 二：自定义模型 API ——
// 2026-11-29（用户要求 8）：删除「已创建的提供商」列表 —— 它与「翻译服务」
// 分区的服务表重复（同一批提供商在两处维护）。自定义提供商仍可从
// 「翻译服务」列表点「配置」进入编辑、点「删除」移除。

/**
 * 由显示名称 / API 地址派生 Provider ID。
 *
 * 2026-12-07 放开命名限制后，派生规则也放宽：
 * - 若源文本本身就是**合法**命名（无空白 / 引号 / 控制字符），直接用它
 *   （保留大小写与汉字，用户填 `MyService` 或 `我的服务` 都原样保留）；
 * - 否则做安全化：空白与危险标点折成 `-`，仍不合法则回落到时间戳串。
 */
function deriveProviderId(source: string): string {
  const trimmed = source.trim()
  if (trimmed && isValidCustomProviderId(trimmed)) return trimmed
  const safe = trimmed.replace(/[\s"'`\\/]+/gu, '-').replace(/^-+|-+$/g, '')
  if (safe && isValidCustomProviderId(safe)) return safe
  return `provider-${Date.now().toString(36)}`
}

/**
 * 清空自定义表单并回到创建模式。
 *
 * @param keepStatus ⚠️ 2026-12-12（F-360）：保存流程是
 *   「校验 → 测速 → 测通了才保存并退出」⇒ 测速提示（`#c-status`）是
 *   用户该看到的最后反馈；`submitCustom()` 里的表单重置**不能**把它清掉
 *   （否则用户只看到空白状态栏）。用户主动点「取消」时照旧清空。
 */
function resetCustomForm(keepStatus = false): void {
  editingId = null
  cId.value = ''
  cId.disabled = false
  cId.placeholder = 'acme-gateway'
  cName.value = ''
  cUrl.value = ''
  cProtocol.value = 'openai-chat-completions'
  cKey.value = ''
  renderModelRows(cModels, [])
  cError.textContent = ''
  if (!keepStatus) cStatus.textContent = ''
  cSubmit.textContent = t('ui_fadf24db')
}

/** 把已有记录填回表单，进入编辑模式。 */
function startEditCustom(provider: CustomProvider, switchTab = true): void {
  editingId = provider.providerId
  cId.value = provider.providerId
  // 编辑态 id 只读：改 id 会让已存凭据 / 默认服务引用失联（原版服务名可改、
  // 服务 id 不可改）。
  cId.disabled = true
  cName.value = provider.displayName ?? ''
  cUrl.value = provider.apiUrl
  cProtocol.value = provider.apiProtocol
  cKey.value = ''
  cKey.placeholder = t('ui_5e564276')
  renderModelRows(cModels, (provider.models ?? []) as ModelRow[], provider.model)
  cError.textContent = ''
  cStatus.textContent = ''
  cSubmit.textContent = t('ui_fadf24db')
  // 切到自定义 Tab，确保用户能看到表单
  // ⚠️ 2026-12-08（F-326）：从服务列表点「配置」进来时**不切**
  //   （用户要求默认停在「第三方模型提供商」页签）⇒ 由调用方传 `false`。
  if (switchTab) activateTab('pane-custom')
  // ⚠️ 能力检测：jsdom 等无 `scrollIntoView` 的环境（单测）会抛错。
  if (typeof cId.scrollIntoView === 'function') {
    cId.scrollIntoView({ block: 'nearest' })
  }
}

/**
 * 删除「翻译服务」列表里的某个模型（用户 2026-11-29 要求）。
 *
 * 语义：
 * - 自定义模型 API ⇒ 删除整个提供商（`provider:delete`，连同凭据）；
 * - 内置目录提供商 ⇒ 只清掉用户覆盖 + 凭据，回到「未配置」状态
 *   （目录是常量，删不掉也没必要删）。
 *
 * ⚠️ **当前默认模型不能删除**：调用方已把按钮 `disabled`，这里再做一次兜底
 * （防键盘触发 / 竞态）。
 *
 * ⚠️ 2026-12-12（F-362，用户要求「缺少删除确认」）：**删除前必须确认**。
 *   原版证据：`options_v2.js` 的 `lK()`（@4253644）——
 *   ```js
 *   let l = zo(s("settingsV2.common.cancel"), s("settingsV2.common.delete"));
 *   ...
 *   (o ? await l.confirm(s("translationServices.deleteConfirm"))
 *      : globalThis.confirm(s("translationServices.deleteConfirm")))
 *     && (await n(f => { ... delete h[u] ... }))
 *   ```
 *   ⇒ 原版用**两键确认框**（`zo()` = 我方 `confirmDialog()` 的原版对应物），
 *   文案 `确定要删除该翻译服务吗？`，按钮「取消 / 删除」。
 *   ⚠️ 取消 ⇒ **什么都不做**（不删、不提示成功）。
 */
async function deleteServiceModel(serviceId: string): Promise<void> {
  if (serviceId === currentTranslationService) {
    svcStatus.textContent = t('ui_2c4f4af6')
    svcStatus.classList.add('error')
    return
  }
  // ⚠️ 2026-12-12（F-362）：先确认，再删。
  const confirmed = await confirmDialog(t('ui_d05750e6'), t('ui_3755f56f'), t('ui_3c9e1f58'))
  if (!confirmed) return
  if (customProviders.some((p) => p.providerId === serviceId)) {
    const before = customProviders.length
    await deleteCustom(serviceId)
    // deleteCustom 失败时只写 cError、列表不变 ⇒ 不能谎报「已删除」。
    if (customProviders.length === before) return
    await refreshServiceList()
    svcStatus.classList.remove('error')
    svcStatus.textContent = t('ui_7aa1097c', serviceId)
    return
  }
  // 内置目录提供商：清覆盖 + 删凭据
  const next: BuiltinOverrides = { ...builtinOverrides }
  delete next[serviceId]
  const response = await send({
    type: 'config:set',
    payload: { patch: { builtinProviderOverrides: next } },
  })
  if (!response.ok) {
    svcStatus.textContent = t('ui_e9ddd7c3')
    svcStatus.classList.add('error')
    return
  }
  builtinOverrides = next
  const cred = await send({ type: 'credential:delete', payload: { providerId: serviceId } })
  if (cred.ok) credentialIds = credentialIds.filter((id) => id !== serviceId)
  await refreshServiceList()
  svcStatus.classList.remove('error')
  svcStatus.textContent = t('ui_7aa1097c', serviceId)
}

/** 删除自定义提供商（同时删凭据，由后台处理）。 */
async function deleteCustom(providerId: string): Promise<void> {
  const response = await send<{ providers: CustomProvider[] }>({
    type: 'provider:delete',
    payload: { providerId },
  })
  if (!response.ok) {
    cError.textContent = t('ui_e9ddd7c3')
    return
  }
  customProviders = Array.isArray(response.data.providers) ? response.data.providers : []
  credentialIds = credentialIds.filter((id) => id !== providerId)
  if (editingId === providerId) resetCustomForm()
  renderAiCustomExperts() // 「AI 专家」分区的自定义专家卡片同步更新
  await refreshServiceList() // 删除后刷新服务列表，移除已删服务
  cStatus.textContent = t('ui_7aa1097c', providerId)
}

/**
 * 创建 / 更新自定义提供商。
 *
 * @returns 成功时返回 providerId（供「保存后测速」串联）；失败返回 `null`。
 *   ⚠️ 不要返回 boolean —— 成功后 `resetCustomForm()` 会清空 `cId`，调用方
 *   再读表单就取不到 id（2026-11-29 实测会退化成「请先选择服务」）。
 */
/**
 * 自定义模型 API 表单的**参数校验**（F-360）。
 *
 * ⚠️ 2026-12-12：用户要求「自定义模型 API，点击保存按钮，首先要校验参数，
 *   并且测试成功，然后直接退出」；此前只有 Provider ID / API 地址两项校验，
 *   **模型目录与 API 密钥都不校验** ⇒ 能保存出一个**没有任何模型的服务**
 *   （用户看到的「新增一空白页面」：服务行在、但没有模型、测速必然失败）。
 *
 * 校验口径取自原版的**必填字段定义**：
 * `recovery-v1.35.4-unpack/wakaru-unpack/background/ei.js` 的服务属性表里
 * `apiKey` 与 `model` 都是 `required: true`。
 *
 * 返回 `ok=false` 时**不改动任何持久状态**，错误文案已写进 `#c-error`。
 */
function validateCustomForm(): {
  ok: boolean
  providerId: string
  apiUrl: string
  models: ModelRow[]
  defaultModelId?: string
} {
  cError.textContent = ''
  markModelRowErrors(cModels, [], 'c-error')

  // 2026-11-30（用户要求 4）：Provider ID 提到表单第一行并**重新可见**。
  // 优先级：编辑态沿用原 id（改名不该改 id，否则凭据 / 服务引用会断）
  // → 用户填的 id → 由显示名称 / API 地址派生。
  const providerId =
    editingId ?? (cId.value.trim() || deriveProviderId(cName.value.trim() || cUrl.value.trim()))
  cId.value = providerId
  // 2026-12-07（用户要求）：只拒绝**非法**命名（空 / 空白 / 引号 / 反引号 /
  // 反斜杠 / 斜杠 / 控制字符），大小写与汉字等一律放行。
  if (!isValidCustomProviderId(providerId)) {
    cError.textContent = t('ui_83e68c46')
    return { ok: false, providerId, apiUrl: '', models: [] }
  }
  const apiUrl = cUrl.value.trim()
  if (!/^https?:\/\//.test(apiUrl)) {
    cError.textContent = t('ui_4f77c3b0')
    return { ok: false, providerId, apiUrl, models: [] }
  }
  const { models, errors, invalidRows, defaultModelId } = collectModels(cModels)
  if (errors.length > 0) {
    cError.textContent = errors.join('\n')
    markModelRowErrors(cModels, invalidRows, 'c-error')
    return { ok: false, providerId, apiUrl, models: [] }
  }
  // ① 模型目录必须非空（原版 `model` prop `required: true`）。
  if (models.length === 0) {
    cError.textContent = t('ui_609eef8e')
    return { ok: false, providerId, apiUrl, models: [] }
  }
  // ② API 密钥必填 —— **编辑态留空 = 沿用已保存的密钥**（与原版一致）。
  const typedKey = cKey.value.trim()
  const hasStoredKey = editingId !== null && credentialIds.includes(editingId)
  if (!typedKey && !hasStoredKey) {
    cError.textContent = t('ui_e561da9e')
    return { ok: false, providerId, apiUrl, models: [] }
  }
  // ③ **Provider ID 唯一**（2026-12-12 · F-362）。
  //   ⚠️ 后端已有校验（`provider:create` / `provider:update` → `duplicate_provider`），
  //   这里补**前端预检** ⇒ 用户当场看到冲突，不必等一次后端往返。
  //   ⚠️ **必须排除自己**：编辑态的 `providerId` 就是 `editingId`
  //   （`cId` 在编辑态是只读的）⇒ 不排除的话，编辑保存会被误判成「重名」。
  if (customProviders.some((p) => p.providerId === providerId && p.providerId !== editingId)) {
    cError.textContent = t('ui_b942bed3', providerId)
    return { ok: false, providerId, apiUrl, models: [] }
  }
  // ④ **显示名称唯一**（2026-12-12 · F-362，用户要求）：
  //   两个 provider 显示同一个名字 ⇒ 列表里两行长得一样，分不清。
  //   ⚠️ 显示名留空 ⇒ 回退 providerId ⇒ 与 id 唯一性等价（上面已查）。
  const typedName = cName.value.trim() || providerId
  const conflict = conflictingDisplayName(typedName, editingId ? [editingId] : [])
  if (conflict) {
    cError.textContent = t('ui_e1dd37d0', conflict)
    return { ok: false, providerId, apiUrl, models: [] }
  }
  return {
    ok: true,
    providerId,
    apiUrl,
    models,
    ...(defaultModelId ? { defaultModelId } : {}),
  }
}

async function submitCustom(): Promise<string | null> {
  // ⚠️ 2026-12-12（F-360）：**不要清 `#c-status`** ——
  //   保存流程是「校验 → 测速 → 测通了才保存并退出」⇒ 测速提示
  //   （「服务可用，译文示例：…」）才是用户该看到的最后反馈；
  //   此处清空会让它消失（实测 c-status 变空）。
  const validation = validateCustomForm()
  if (!validation.ok) return null
  const { providerId, apiUrl, models, defaultModelId } = validation

  // ⚠️ 2026-12-12（F-360）：**规格已改** —— 此处原注释「规格允许目录为空
  //   （SPEC §4.2），这里直接用实际收集到的 models」**已失效**：
  //   用户 2026-12-12 裁决「模型列表为空 ⇒ 保存时报错」，
  //   与原版 `model` prop `required: true` 一致 ⇒ 见 `validateCustomForm()` ①。
  //   SPEC §4.2 已同步刷新（协议层仍允许目录外模型 ID 直发）。
  const provider: CustomProvider = {
    providerId,
    // 用户反馈：新增模型时显示名称不要留空 —— 默认与模型 ID 一致。
    displayName: cName.value.trim() || providerId,
    apiUrl,
    apiProtocol: cProtocol.value as ApiProtocol,
    models,
    ...(defaultModelId ? { model: defaultModelId } : {}),
  }

  const isEdit = editingId !== null
  const response = await send<{ providers: CustomProvider[] }>({
    type: isEdit ? 'provider:update' : 'provider:create',
    payload: isEdit ? { providerId: editingId, provider } : { provider },
  })
  if (!response.ok) {
    // ⚠️ 这里**保留后台原文案**（不同于其它保存类）：`provider:create` /
    // `provider:update` 的失败是**可读的校验结果**（「ID 重复」「API 地址被
    // 拒绝」），用户需要据此改正输入；换成「保存未完成」会把用户卡死。
    // 原版没有自定义提供商功能（本项目自加），按「用户需要知道原因」处理。
    cError.textContent = response.error.message // ALLOWED-RAW-ERROR: 表单校验原因
    return null
  }
  customProviders = Array.isArray(response.data.providers) ? response.data.providers : []

  const typedKey = cKey.value.trim()
  if (typedKey) {
    const cred = await send({
      type: 'credential:set',
      payload: { providerId, apiKey: typedKey },
    })
    if (!cred.ok) {
      cError.textContent = t('ui_e9ddd7c3')
      return null
    }
    if (!credentialIds.includes(providerId)) credentialIds.push(providerId)
  }

  cKey.placeholder = ''
  resetCustomForm(true)
  renderAiCustomExperts() // 「AI 专家」分区的自定义专家卡片同步更新
  await refreshServiceList() // 新建/编辑后刷新服务列表（含新服务的显示名）
  // ⚠️ 2026-12-12（F-360）：**不再写「已保存」提示**。
  //   新流程是「校验 → 测速 → 测通了才保存并退出」（用户 2026-12-12 要求）
  //   ⇒ 测速提示（「服务可用，译文示例：…」）才是用户该看到的最后反馈；
  //   此处再写一条会**覆盖**它。
  return providerId
}

// —— 翻译通用设置（SPEC §4.5） ——

/**
 * 翻译通用设置的字段集合。
 *
 * 原版把 AI 通用字段挂在**服务名下** ⇒ 每个模型各一份（随模型配置展示）。
 * 本项目有两处模型编辑表单，故有**两套** DOM：
 *  - `builtin`：`a-*`（第三方模型提供商 Tab）
 *  - `custom`：`cai-*`（自定义模型 API Tab）
 *
 * 2026-11-29（用户要求）：
 *  - 「启用 AI 智能上下文」**删除** —— 原版已改为统一的 `aiRefined` 开关
 *    （`options_v2/entry.js:132975-133077` 的 `pLe()`；服务详情页把它从
 *    props 里 filter 掉：`explicitProps.filter(N => N.name !== "enableAIContext")`
 *    `:125521-125522`），popup 的「启用 AI 精翻」写的就是同一个
 *    `translationServices[id].enableAIContext`（`$St()` `:132995-133005`）。
 *    ⇒ 设置页不再重复提供，避免两个入口争同一字段。
 *  - 「并发数」新增（原版 `JDe` `options_v2/entry.js:125365-125372`）。
 *  - 「AI 批量翻译模式」统领两组提示词（原版 `E7()` `:122795-122975`）。
 */
interface AiFields {
  rate: HTMLInputElement
  concurrency: HTMLInputElement
  rich: HTMLInputElement
  batchMode: HTMLSelectElement
  /** recommended：增强模式的系统提示词（`aiBatch.taskSystemPrompt`）。 */
  system: HTMLTextAreaElement
  /** recommended：增强模式的用户提示词（`aiBatch.userPrompt`）。 */
  user: HTMLTextAreaElement
  /** recommended：每批最大段落数（`aiBatch.itemsPerRequest`）。 */
  batchSize: HTMLInputElement
  /** custom：系统提示词（服务级 `systemPrompt`）。 */
  legacySystem: HTMLTextAreaElement
  /** custom：单段提示词（服务级 `prompt`）。 */
  legacyPrompt: HTMLTextAreaElement
  /** custom：多段提示词（服务级 `multiplePrompt`）。 */
  legacyMultiple: HTMLTextAreaElement
  /**
   * custom：每次请求最大段落数（服务级 `maxTextGroupLengthPerRequest`）。
   *
   * ⚠️ 字幕相关字段（`itemsPerRequestForSubtitle` / `subtitlePrompt` /
   * `maxTextGroupLengthPerRequestForSubtitle`）**2026-11-30 从界面删除**：
   * 新插件不实现视频字幕场景（SPEC §3.2）⇒ 控件无消费方。存储层字段保留
   * （原版出厂值 4 / 8 仍随 `applyAiCommonSettings` 写入），只是不可编辑。
   */
  legacyBatchSize: HTMLInputElement
  /** 批量模式说明行（原版 `description.aiBatchRecommended/Custom`）。 */
  batchHint: HTMLElement
}

/** 取某套 AI 设置字段（按 id 前缀）。 */
function aiFields(prefix: 'a-' | 'cai-'): AiFields {
  return {
    rate: el<HTMLInputElement>(`${prefix}rate`),
    concurrency: el<HTMLInputElement>(`${prefix}concurrency`),
    rich: el<HTMLInputElement>(`${prefix}rich`),
    batchMode: el<HTMLSelectElement>(`${prefix}batch-mode`),
    system: el<HTMLTextAreaElement>(`${prefix}system`),
    user: el<HTMLTextAreaElement>(`${prefix}user`),
    batchSize: el<HTMLInputElement>(`${prefix}batch-size`),
    legacySystem: el<HTMLTextAreaElement>(`${prefix}legacy-system`),
    legacyPrompt: el<HTMLTextAreaElement>(`${prefix}legacy-prompt`),
    legacyMultiple: el<HTMLTextAreaElement>(`${prefix}legacy-multiple`),
    legacyBatchSize: el<HTMLInputElement>(`${prefix}legacy-batch-size`),
    batchHint: el<HTMLElement>(`${prefix}batch-mode-hint`),
  }
}

/** 内置模型 Tab 的 AI 设置字段。 */
const aFields = aiFields('a-')
/** 自定义模型 Tab 的 AI 设置字段。 */
const cAiFields = aiFields('cai-')

/**
 * 切换批量模式后显示哪一组提示词（原版 `E7()` 的 `mode === "recommended"`
 * / `mode === "custom"` 两个条件分支，`options_v2/entry.js:122855-122975`）。
 *
 * `[hidden]` 必须靠 CSS 兜底 —— `.row { display: flex }` 会盖掉 UA 的
 * `[hidden] { display: none }`（本项目已踩过两次，见 common.css 的 `.row[hidden]`）。
 */
function syncBatchGroups(fields: AiFields): void {
  const mode = fields.batchMode.value === 'custom' ? 'custom' : 'recommended'
  const block = fields.batchMode.closest('.ai-settings-body')
  if (block) {
    for (const group of Array.from(block.querySelectorAll<HTMLElement>('.ai-batch-group'))) {
      group.hidden = group.dataset.batchGroup !== mode
    }
  }
  fields.batchHint.textContent = mode === 'recommended' ? t('ui_be3022e5') : t('ui_bc39fa2c')
}

/**
 * 回填 AI 通用设置。
 *
 * ⚠️ 2026-12-01：界面上**不再有「AI 专家」下拉** —— 原版在 AI 专家不可用时
 * 用 `U7e()` 只渲染一行说明（「当前版本未启用 AI 专家功能。」），
 * 不摆空转控件。`assistantId` 仍随 `collectAiPatch()` 原样写回
 * （配置保真：出厂 `common`，不因为 UI 改了形态而丢字段）。
 */
/**
 * 读回的 `assistantId`（原版 `assistantId`，出厂 `common`）。
 *
 * 界面不再提供「AI 专家」下拉（原版不可用时 `U7e()` 也不提供）⇒
 * 保存时原样带回，不覆盖用户既有配置。
 */
let currentAssistantId = 'common'

function fillAiForm(fields: AiFields, settings: AiCommonSettings): void {
  currentAssistantId = settings.assistantId
  // 原版 options 的「每秒最大请求数」直接编辑 `limit`（`field.limitPerSecond`
  // → `field.limit`，`options_v2/jl.js:906-913`），不做 interval 换算。
  fields.rate.value = String(settings.limit)
  // 原版 `concurrencyLimit`：留空 ⇒ 用服务默认（占位符显示默认值）
  fields.concurrency.value =
    typeof settings.concurrencyLimit === 'number' ? String(settings.concurrencyLimit) : ''
  // 占位符 = 「服务类默认并发」。原版 `options_v2/entry.js:125526` 的
  // `Jh[D.type]?.prototype.getDefaultConcurrencyLimit()` ⇒ placeholder 按服务类取。
  // AI 基类 `Dg` 未覆写 ⇒ 继承 `Re` 的 200（`background/entry.js:18239`）。
  // （浏览器翻译服务 `Mg` 才是 4，`:21245` —— 与本面板无关。）
  fields.concurrency.placeholder = String(aiConcurrencyDefault)
  fields.rich.checked = settings.enableRichTranslate
  // 对齐原版有效默认：未显式选模式时显示「增强」（recommended）
  const mode = settings.aiBatch?.mode ?? 'recommended'
  fields.batchMode.value = mode
  fields.batchSize.value = String(settings.maxTextGroupLengthPerRequest)
  // recommended 组：
  // ⚠️ 原版 options 的「系统提示词」字段就是 `aiBatch.taskSystemPrompt`
  // （`jl.js:74-79` 的 `l$ = { name: "aiBatch.taskSystemPrompt",
  // labelKey: "field.systemPrompt" }`），「用户提示词」就是 `aiBatch.userPrompt`
  // —— AI 批量请求实际用的也是这两个（原版 `_generate()`：
  // `g = this.aiBatchTaskSystemPrompt`）。
  fields.system.value = settings.aiBatch?.taskSystemPrompt ?? ''
  fields.user.value = settings.aiBatch?.userPrompt ?? ''
  // custom 组（原版 `E7()` 的 custom 分支）：服务级传统提示词 + 每次请求段落数。
  fields.legacySystem.value = settings.systemPrompt
  fields.legacyPrompt.value = settings.userPrompt
  fields.legacyMultiple.value = settings.multipleUserPrompt
  fields.legacyBatchSize.value = String(settings.maxTextGroupLengthPerRequest)
  syncBatchGroups(fields)
}

/** AI 服务类的默认并发数（`Re.getDefaultConcurrencyLimit()` = 200，
 * `background/entry.js:18239`；AI 基类 `Dg` 未覆写 ⇒ 继承）。 */
const aiConcurrencyDefault = 200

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
  currentAiBatch = value.aiBatch ?? {}
  fillAiForm(fields, withServiceDefaults(serviceId, value))
}

/**
 * 把「该服务的出厂默认值」叠加到服务级设置上（用户 2026-11-30 要求 5）。
 *
 * 背景：`resolveAiSettings()` 在服务没有自己的 `aiSettings` 时回退**全局**
 * `aiCommonSettings`（默认 10 / 1300 / 富文本开）。但原版每个 AI 服务的出厂
 * `limit` / `enableRichTranslate` 各不相同（如 DeepSeek `limit=10,
 * enableRichTranslate=false`、MiMo `limit=4, enableRichTranslate=true`，
 * `original-1354/default_config.json`）⇒ 设置页应按**该服务**的出厂值展示，
 * 否则用户看到的默认值与原插件不一致。
 *
 * 只在用户没保存过该服务的 `aiSettings` 时生效；保存过则用户值优先。
 */
function withServiceDefaults(serviceId: string, value: AiCommonSettings): AiCommonSettings {
  const hasOwn = Boolean(
    builtinOverrides[serviceId]?.aiSettings ??
    customProviders.find((p) => p.providerId === serviceId)?.aiSettings,
  )
  if (hasOwn) return value
  const entry = BUILTIN_PROVIDER_CATALOG.find((p) => p.id === serviceId)
  if (!entry) return value
  return {
    ...value,
    limit: entry.defaultLimit ?? value.limit,
    enableRichTranslate: entry.defaultEnableRichTranslate ?? value.enableRichTranslate,
  }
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
    bStatus.textContent = t('ui_ed51c986')
    return
  }
  const value = response.data.value ?? {}
  currentAiBatch = value.aiBatch ?? {}
  fillAiForm(aFields, withServiceDefaults(bProvider.value, value))
}

/** 收集某套 AI 设置字段要写入的 patch（保存与测速共用）。 */
function collectAiPatch(fields: AiFields): Record<string, unknown> {
  const mode = fields.batchMode.value === 'custom' ? 'custom' : 'recommended'
  const concurrency = Number(fields.concurrency.value)
  const patch: Record<string, unknown> = {
    // 界面不再提供「AI 专家」下拉（原版不可用时也不提供）⇒ 保留已读回的值，
    // 不写死 `common`，避免把用户既有配置冲掉。
    assistantId: currentAssistantId,
    // 原版直接写 limit；interval 沿用服务类默认（AI 为 1300）或读回值。
    limit: Number(fields.rate.value) > 0 ? Number(fields.rate.value) : 10,
    // 原版 `concurrencyLimit`：留空 ⇒ null（沿用服务默认 4）
    concurrencyLimit:
      fields.concurrency.value.trim() !== '' && Number.isFinite(concurrency) && concurrency >= 1
        ? Math.trunc(concurrency)
        : null,
    enableRichTranslate: fields.rich.checked,
    aiBatch: {
      ...(currentAiBatch ?? {}),
      mode,
      // recommended 组用 `aiBatch.*`；custom 组用服务级传统提示词
      taskSystemPrompt: mode === 'recommended' ? fields.system.value : fields.system.value,
      userPrompt: mode === 'recommended' ? fields.user.value : fields.legacyPrompt.value,
      itemsPerRequest:
        mode === 'recommended'
          ? Number(fields.batchSize.value) || 8
          : Number(fields.legacyBatchSize.value) || 4,
      // 字幕每批数量 / 字幕提示词不再有界面控件 ⇒ 不写（保留读回的原值，
      // 通过上面展开的 `...currentAiBatch` 透传）。
    },
    // 原版 custom 模式的每批段数（UI 上限 1–32）
    maxTextGroupLengthPerRequest:
      mode === 'recommended'
        ? Number(fields.batchSize.value) || 8
        : Number(fields.legacyBatchSize.value) || 4,
    systemPrompt: fields.legacySystem.value,
    userPrompt: fields.legacyPrompt.value,
    multipleUserPrompt: fields.legacyMultiple.value,
  }
  return patch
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
): Promise<boolean> {
  if (!serviceId) {
    if (statusEl) statusEl.textContent = t('ui_c018e24b')
    return false
  }
  const response = await send({
    type: 'service-ai-settings:set',
    payload: { serviceId, patch: collectAiPatch(fields) },
  })
  // ⚠️ 2026-12-12（F-360）：**成功时不写「已保存」**。
  //   保存流程是「校验 → 测速 → 测通了才保存并退出」⇒ 测速提示
  //   （「服务可用，译文示例：…」）才是用户该看到的最后反馈；
  //   此处再写一条会**覆盖**它。
  //   失败时仍写错误（用户要据此知道没保存成）。
  if (statusEl && !response.ok) statusEl.textContent = t('ui_e9ddd7c3')
  return response.ok
}

/** 保存内置模型的 AI 设置。 */
async function saveAiSettings(): Promise<boolean> {
  return saveAiSettingsFor(aFields, bProvider.value, bStatus)
}

/** 保存自定义模型的 AI 设置。`serviceId` 缺省读表单（保存流程会显式传入）。 */
async function saveCustomAiSettings(serviceId?: string): Promise<boolean> {
  return saveAiSettingsFor(cAiFields, serviceId ?? cId.value.trim(), cStatus)
}

/**
 * 读回的 `aiBatch` 原值（用于**保留**用户没在界面上编辑的字段：
 * `itemsPerRequestLimit` / `textLengthPerItem` / `recoveryPolicy` /
 * `protocolSystemPrompt` 等）。故意用宽松记录类型 —— 它是「原样带回」的
 * 载体，不是被校验的配置对象。
 */
let currentAiBatch: Record<string, unknown> | null = null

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
  // ⚠️ 2026-12-06（F-260）：幂等保护。`#s-interface-language` 里曾出现**两个**
  // `.options-lang-select-container`（实测 `containers: 2`），后建的那个在
  // `fillInterfaceLanguages()` 之前就把 `state.value` 定成 `'zh-CN'`，
  // 导致 `interfacePicker` 指向错误实例、用户选择读不回来。
  // 这里先清空容器再挂，保证只有一个实例。
  for (const host of [sTarget, sInterfaceLanguage]) host.replaceChildren()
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
/**
 * 「默认翻译服务」的取值代理。
 *
 * ⚠️ 原版 v1.35.4 的「基本设置」**没有**「翻译服务」行（实测 `data-settings-target`
 * 顺序：`general.target-language` → `general.interface-language` → `general.appearance`）。
 * 服务的归属只有一处：`翻译服务` 页的场景分配（`services.webpage` 等）。
 * 本项目早期在基本设置里多摆了一个下拉，用户指出「新插件比原插件多了翻译服务」。
 * ⇒ 该下拉已从 `options.html` 删除，这里保留一个**内存代理**，
 * 让既有的读写路径（保存、目标语言过滤、渲染服务列表）全部照旧工作。
 */
const sService = { value: 'bing' } as { value: string }
const sMode = el<HTMLSelectElement>('s-mode')
/**
 * 「插件外观」三选一（原版 `options_v2/entry.js:41290-41322`，
 * 写 `localStorage["side-panel-theme"]`，取值 auto/light/dark，出厂 auto）。
 */
const sThemeMode = el<HTMLSelectElement>('s-theme-mode')
/**
 * 「开启学习模式」开关（原版 `options_v2/entry.js:134548-134566`）：
 * `checked: translationTheme === "mask"`，与「译文主题」是**同一个字段**的两个入口。
 */
const sLearningMode = el<HTMLInputElement>('s-learning-mode')
const sPosition = el<HTMLSelectElement>('s-position')
const sArea = el<HTMLSelectElement>('s-area')

/**
 * 「网页翻译范围」三态 ↔ 配置（原版 `SLe()` / `xLe()`，`entry.js:133190-133213`）。
 *
 * ```js
 * function SLe(e) {                                   // 配置 → UI 三态
 *   if (e.translationArea === "body") return "body";
 *   if (e.generalRule.preTranslateLimiter?.["side.enableTranslate"]) return "main-side";
 *   return "main";
 * }
 * function xLe(e, t) {                                // UI 三态 → 配置
 *   if (t === "body") return { ...e, translationArea: "body" };
 *   return { ...e, translationArea: "main", generalRule: { ...e.generalRule,
 *     preTranslateLimiter: { ...e.generalRule.preTranslateLimiter,
 *       "side.enableTranslate": t === "main-side" } } };
 * }
 * ```
 *
 * ⚠️ 这里的「侧边栏 / 侧边区域」= **待翻译网页自身的 `<aside>` / `nav` /
 *   `#sidenav`**（出厂 `side.selectors`），由 content 侧的
 *   `preTranslateLimiter` 决定翻译范围。
 *   它与 SPEC §3.2 排除的「扩展 Side Panel 入口」是**两件事** —— 不要混同。
 */
function resolveTranslationScope(settings: {
  translationArea?: unknown
  generalRule?: Record<string, unknown>
}): 'main' | 'main-side' | 'body' {
  if (settings.translationArea === 'body') return 'body'
  const limiter = (settings.generalRule?.preTranslateLimiter ?? {}) as Record<string, unknown>
  return limiter['side.enableTranslate'] === true ? 'main-side' : 'main'
}

/** UI 三态 → 要写入配置的字段（`translationArea` + `preTranslateLimiter`）。 */
function splitTranslationScope(scope: string): {
  translationArea: 'main' | 'body'
  preTranslateLimiter?: Record<string, unknown>
} {
  if (scope === 'body') return { translationArea: 'body' }
  return {
    translationArea: 'main',
    preTranslateLimiter: { 'side.enableTranslate': scope === 'main-side' },
  }
}
const sSameLang = el<HTMLInputElement>('s-same-lang')
const sSameLangTheme = el<HTMLInputElement>('same-language-family-translation-theme')
const sameLangThemeRow = el<HTMLDivElement>('same-lang-theme-row')

/**
 * 填充 #general 的「翻译服务」下拉（规格 §1.4，原版 entry.js:35152-35362）。
 *
 * 数据源是 services:list —— 与 popup 服务下拉、§1.3 服务列表**同一份**
 * 「已配置的服务」（免费引擎 + 内置目录/AI 服务 + 自定义提供商）。
 * 这样 #general 的下拉只负责「引用/选择用哪个服务」，配置入口在 §1.3，
 * 二者分工明确；选中值写入 settings.translationService，与「设为默认」等价。
 */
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
  // 原版「基本设置」无默认服务下拉 ⇒ 这里只保证**内存值**始终有效：
  // 已配置就用它，否则退回出厂 `bing`（与背景 `translationService` 出厂值一致）。
  const ids = configuredServices.map((x) => x.id)
  sService.value = ids.includes(current) ? current : current || 'bing'
}

/**
 * 填「场景独立服务」下拉（悬停翻译 / 划词翻译用）。
 *
 * 原版证据：`options_v2/entry.js:138441` 附近的 `mouse-hover.translation-service`
 * 与 `:39780` 附近的 `selection-translation.service` ——
 * 二者都是 `settingsV2.common.translationService` 组件，选项 = 已配置服务
 * + 「继承网页翻译服务」（`"inherit"`）。
 *
 * @param select 目标下拉。
 * @param current 当前值（`"inherit"` 或服务 id）。
 */
function fillSceneServiceSelect(
  select: HTMLSelectElement,
  current: string,
  /** 网页翻译当前用的服务 id —— 用于渲染原版样式的首项 `{名字} （跟随网页翻译）`。 */
  webpageServiceId?: string,
): void {
  select.textContent = ''
  // ⚠️ 2026-12-07（F-321）：原版的第一项不是独立的「跟随网页翻译服务」文案，
  //   而是**当前网页翻译服务的名字 + 括号后缀**：
  //   真机 `options-modern.html#services` 的划词/悬停下拉首项实测为
  //   `微软翻译 （跟随网页翻译）` —— 后缀 key 是 `settingsV2.selection.followsWebpage`
  //   （=「（跟随网页翻译）」）。若网页服务未定则退回纯后缀。
  const inherit = document.createElement('option')
  inherit.value = 'inherit'
  const webpageServiceName = configuredServices.find(
    (service) => service.id === String(webpageServiceId ?? ''),
  )?.name
  inherit.textContent = webpageServiceName
    ? `${webpageServiceName} ${t('ui_8f2b0d41')}`
    : t('ui_5a7c9e13')
  select.appendChild(inherit)

  // 用户 2026-12-04 要求：「网页翻译、划词翻译、悬停翻译，下拉选择没有对齐，
  // 下拉列表要分类，谷歌翻译与微软翻译归在免费服务，大模型归在大模型」。
  //
  // 原版 `entry.js:121160-121185` 的 `optionGroups` 是
  // `[free→freeUser, pro→proModel, max→maxModel, custom→translationServicesGroup.custom]`；
  // 本项目无会员分级（SPEC §3.2）⇒ 按用户口径合并成两组：
  //   「免费服务」= 免费引擎（google / bing），「大模型」= 其余（目录提供商 / 自定义）。
  const FREE_ENGINE_IDS = new Set(['google', 'bing'])
  const groups: { key: 'free' | 'model'; label: string }[] = [
    { key: 'free', label: t('ui_e767c73a') },
    { key: 'model', label: t('ui_39c70dda') },
  ]
  for (const group of groups) {
    const list = configuredServices.filter((s) =>
      group.key === 'free' ? FREE_ENGINE_IDS.has(s.id) : !FREE_ENGINE_IDS.has(s.id),
    )
    if (list.length === 0) continue
    const optgroup = document.createElement('optgroup')
    optgroup.label = group.label
    for (const service of list) {
      const option = document.createElement('option')
      option.value = service.id
      option.textContent = service.name || service.id
      optgroup.appendChild(option)
    }
    select.appendChild(optgroup)
  }
  select.value = configuredServices.some((s) => s.id === current) ? current : 'inherit'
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

/**
 * 「总是翻译 / 永不翻译」的**语言**列表
 * （原版顶层 `translationLanguagePattern`，见 schema 注释）。
 */
let languagePatternLists: { matches: string[]; excludeMatches: string[] } = {
  matches: [],
  excludeMatches: [],
}

function toStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string')
}

async function patchConfig(patch: Record<string, unknown>): Promise<void> {
  const response = await send({ type: 'config:set', payload: { patch } })
  // ⚠️ 2026-12-05（F-213）：失败时用**固定文案**，不把 `error.message` 甩给用户。
  // 原版 `settingsV2.general.saveError` =「保存未完成，请重试。」
  // （`options_v2.js:2400701` 的 `data-state="error"` 分支）。
  // 原版全仓只有 **2 处**带 `{error}` 插值（导入部分失败 / 删除术语快照失败）——
  // 那两类用户需要知道细节；「保存失败」不需要。
  // 此前直接把 `Cannot read properties of undefined` 之类内部错误显示在设置页上。
  if (statusEl) {
    statusEl.textContent = response.ok ? t('ui_cdfab96f') : t('ui_e9ddd7c3')
  }
}

/**
 * 划词翻译的「屏蔽网站」列表（原版 `selection-translation.rules`，
 * `options_v2/entry.js:126496-126533`）。
 * 写入 `generalRule.selectionTranslation.urlPattern.excludeMatches`
 * （content 侧只看 `excludeMatches`，`content_main/ose.js:1643-1651`）。
 */
/**
 * 「翻译规则」分区的表格状态（原版 v1.35.4 v2 的 `translation-rules` 路由）。
 *
 * 原版证据：`options_v2/entry.js:136568-136830`（页面结构）+
 * `:135966-136100`（`lw()` 表格组件：工具栏 = 筛选标签页 + 搜索 + 添加；
 * 列 = 值 | 行为 | 操作）+ `:136540-136560`（网址规则的两种行为：
 * `matches` = 总是翻译 / `excludeMatches` = 不自动翻译）。
 */
const rulesWebFilter = { side: 'all', search: '' }
const rulesLangFilter = { side: 'all', search: '' }
const rulesSelFilter = { search: '' }
/** ② 翻译范围网址的搜索词（原版 `translation-rules.translate-area-websites`）。 */
const rulesAreaFilter = { search: '' }
/** ⑤ 显示模式覆盖：当前标签页（`urls` / `languages`）。 */
const rulesModeTab = { mode: 'urls' as 'urls' | 'languages' }
const rulesModeWebFilter = { search: '' }
const rulesModeLangFilter = { search: '' }
/** ⑥ 译文样式适用网址的搜索词（原版 `translation-rules.theme-websites`）。 */
const rulesThemeFilter = { search: '' }

/** ② 翻译范围网址（写 `translationBodyAreaPattern.matches`）。 */
let translationAreaUrls: string[] = []
/** ⑤ 显示模式覆盖 —— 网址侧（写 `translationModeUrlPattern.translationMatches`）。 */
let modeUrlPattern: { dualMatches: string[]; translationMatches: string[] } = {
  dualMatches: [],
  translationMatches: [],
}
/** ⑤ 显示模式覆盖 —— 语言侧（写 `translationModeLanguagePattern.translationMatches`）。 */
let modeLanguagePattern: { dualMatches: string[]; translationMatches: string[] } = {
  dualMatches: [],
  translationMatches: [],
}
/** ⑥ 译文样式适用网址（写 `translationThemePatterns[theme].matches`）。 */
let themeSiteUrls: string[] = []
/** ⑥ 当前生效的译文主题（原版 `d` = `rawSettings?.translationTheme ?? config.translationTheme`）。 */
let currentThemeName = 'none'
/** ⑤ 语言规则表的「添加」内联草稿行（原版 `lw()` 的内联 `createValue` 行）。 */
let rulesLangDraft: HTMLElement | null = null
/** ⑥ 现有的 `translationThemePatterns` 全表（原版 `HLe()` 只改当前主题的 `matches`）。 */
let themePatternsState: Record<string, Record<string, unknown>> = {}
/** ⑦ 「始终双语显示」的网址 / 语言标签页（原版 `KLe()` 的 `T` 状态）。 */
const rulesDualTab = { mode: 'urls' as 'urls' | 'languages' }
const rulesDualWebFilter = { search: '' }
const rulesDualLangFilter = { search: '' }
/** ⑦ 语言对的推导名单（原版 `xie()`，`options_v2/$ee.js:7277-7291`）。 */
let modeLanguagePairSources: string[] = []
/** ①b 「不使用插件的网址」的搜索词（原版 `general.disabled-websites`）。 */
const rulesBlockedFilter = { search: '' }
/** ①b 「不使用插件的网址」列表（写 `userBlockUrls`，整页不翻）。 */
let userBlockUrlsState: string[] = []

/** 划词翻译的屏蔽网址（写 `selectionTranslation.urlPattern.excludeMatches`）。 */
let selectionBlockedUrls: string[] = []

/**
 * 语言规则表可选择的语言码（原版 `J6()`，`options_v2/Ln.js:26`）：
 * 全部语言码**去掉 `auto`**。
 */
const RULE_LANGUAGE_CODES: readonly string[] = Object.freeze(
  LANGUAGES.map((entry) => entry.code).filter((code) => code !== 'auto'),
)

/** 行为列的下拉选项（原版 `sides`，`:136540-136560`）。 */
function ruleSideOptions(lang: boolean): { value: string; label: string }[] {
  return [
    {
      value: 'matches',
      label: t(lang ? 'ui_2d6f8c14' : 'ui_3d9c6e24'), // 总是翻译
    },
    {
      value: 'excludeMatches',
      label: t(lang ? 'ui_9c4a7e35' : 'ui_8b2f5a71'), // 永不翻译 / 不自动翻译
    },
  ]
}

/** 画一行规则表（网址或语言）。 */
function renderRulesRow(
  body: HTMLElement,
  value: string,
  side: string,
  lang: boolean,
  onChange: (value: string, side: string) => void,
  onDelete: (value: string) => void,
): void {
  // ⚠️ 2026-12-05（F-190）：原版行是 **`div[role=row].settings-v2-table-row`**
  // + 网格布局（`options-v2.css`：`display:grid; grid-template-columns:
  // var(--settings-table-columns); gap:12px; padding:12px 16px`）⇒ 行高 **65**。
  // 我方此前用 `<tr>.settings-v2-rule-row`（无 padding），行高只有 **51**
  // ⇒ 7 行累计少 98（整段 526 vs 原版 624）。
  // 原版结构（`options_v2.js`）：
  //   div.settings-v2-table-row[role=row]
  //     ├ div.settings-v2-table-value      （值）
  //     └ div.settings-v2-table-actions[role=cell]（操作）
  const row = document.createElement('div')
  row.className = 'settings-v2-table-row'
  row.setAttribute('role', 'row')

  // ⚠️ 2026-12-05（F-190）：原版把「值 + 行为」两列包进**一个**
  // `div.settings-v2-table-content`（`options_v2.js` 的 `c("div",{class:"settings-v2-table-content"})`），
  // 行只有 2 个子元素（content / actions）。我方此前直接放 3 个单元格
  // ⇒ 网格列数对不上、行高 57 而非 65。
  const content = document.createElement('div')
  content.className = 'settings-v2-table-content'
  const valueCell = document.createElement('div')
  valueCell.className = 'settings-v2-table-value'
  const strong = document.createElement('strong')
  strong.textContent = value
  strong.title = value
  valueCell.appendChild(strong)
  content.appendChild(valueCell)

  if (lang) {
    // 语言规则：行为列（原版 `languageColumn` + `behaviorColumn`）。
    const sideCell = document.createElement('div')
    sideCell.className = 'settings-v2-table-value'
    const select = document.createElement('select')
    select.className = 'settings-v2-rule-side-select'
    select.setAttribute('aria-label', t('ui_2f8b6d19'))
    for (const option of ruleSideOptions(true)) {
      const opt = document.createElement('option')
      opt.value = option.value
      opt.textContent = option.label
      select.appendChild(opt)
    }
    select.value = side
    select.addEventListener('change', () => onChange(value, select.value))
    sideCell.appendChild(select)
    content.appendChild(sideCell)
  }

  // 「自动翻译行为」列（原版网址规则：`自动翻译` / `不自动翻译`）。
  // ⚠️ 2026-12-05（F-185）：此前网址规则行**只有值 + 删除**，缺这一列和「编辑」，
  // 真机行文本是「twitter.com删除」，而原版是「twitter.com自动翻译编辑删除」。
  if (!lang) {
    const sideCell = document.createElement('div')
    sideCell.className = 'settings-v2-table-value'
    sideCell.textContent = side === 'excludeMatches' ? t('ui_8b2f5a71') : t('ui_0825b4b0')
    content.appendChild(sideCell)
  }

  const actionCell = document.createElement('div')
  actionCell.className = 'settings-v2-table-actions'
  actionCell.setAttribute('role', 'cell')
  // 「编辑」（原版每行两个操作：编辑 / 删除）。网址规则的可编辑形态是
  // 打开内联输入改网址；默认规则（出厂列表）不可编辑，故仅在用户规则上给。
  if (!lang) {
    const edit = document.createElement('button')
    edit.type = 'button'
    edit.className = 'settings-v2-action settings-v2-action--compact'
    edit.textContent = t('ui_4c8e1a92')
    edit.setAttribute('aria-label', `${t('ui_4c8e1a92')} ${value}`)
    edit.addEventListener('click', () => onEditUrlRule(value, body))
    actionCell.appendChild(edit)
  }
  const remove = document.createElement('button')
  remove.type = 'button'
  remove.className = 'settings-v2-action settings-v2-action--compact'
  remove.textContent = t('ui_7f3a9c15')
  remove.setAttribute('aria-label', `${t('ui_7f3a9c15')} ${value}`)
  remove.addEventListener('click', () => onDelete(value))
  actionCell.appendChild(remove)
  row.appendChild(content)
  row.appendChild(actionCell)

  body.appendChild(row)
}

/**
 * 网址规则「编辑」：把该行换成内联输入框，回车提交（原版同样是行内编辑）。
 * 空值 / 取消 ⇒ 不改。
 */
function onEditUrlRule(value: string, body: HTMLElement): void {
  // ⚠️ F-338：行由 `renderRulesRow()` 生成，是 `div.settings-v2-table-row`
  //    （`settings-v2-table-body` 也是 `<div role="rowgroup">`，不是 `<tbody>`）。
  //    此前这里查 `tr.settings-v2-rule-row` ⇒ **永远匹配不到** ⇒ 点「编辑」无任何反应。
  const rows = [...body.querySelectorAll<HTMLElement>('div.settings-v2-table-row')]
  const row = rows.find((r) => r.querySelector('strong')?.textContent === value)
  if (!row) return
  const cell = row.querySelector('.settings-v2-table-value')
  if (!cell) return
  cell.textContent = ''
  const input = document.createElement('input')
  input.type = 'text'
  input.value = value
  input.className = 'settings-v2-rule-input'
  input.setAttribute('aria-label', `${t('ui_4c8e1a92')} ${value}`)
  cell.appendChild(input)
  input.focus()
  input.select()
  const commit = (): void => {
    const next = input.value.trim()
    if (!next || next === value) {
      renderRulesWebsiteTable()
      return
    }
    const side = urlPatternLists.excludeMatches.includes(value) ? 'excludeMatches' : 'matches'
    const list = {
      matches: urlPatternLists.matches.map((v) => (v === value ? next : v)),
      excludeMatches: urlPatternLists.excludeMatches.map((v) => (v === value ? next : v)),
    }
    urlPatternLists = list
    void patchConfig({ translationUrlPattern: list })
    renderRulesWebsiteTable()
    void side
  }
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') commit()
    if (event.key === 'Escape') renderRulesWebsiteTable()
  })
  input.addEventListener('blur', commit)
}

/**
 * 渲染「网址规则」表（原版 `translation-rules.websites`）。
 *
 * ⚠️ 我们的「禁用的网站」（`userBlockUrls`）在原版 v2 的规则页里**没有**对应列
 * （原版 v2 的网址规则只有「总是翻译 / 不自动翻译」两种行为；
 * `userBlockUrls` 是 legacy 形态）⇒ 本表只呈现原版的两种行为。
 */
function renderRulesWebsiteTable(): void {
  const body = document.getElementById('rules-web-body')
  if (!body) return
  body.textContent = ''
  const all = [
    ...urlPatternLists.matches.map((v) => ({ value: v, side: 'matches' as const })),
    ...urlPatternLists.excludeMatches.map((v) => ({ value: v, side: 'excludeMatches' as const })),
  ]
  const search = rulesWebFilter.search.trim().toLowerCase()
  const rows = all.filter(
    (r) =>
      (rulesWebFilter.side === 'all' || r.side === rulesWebFilter.side) &&
      (!search || r.value.toLowerCase().includes(search)),
  )
  for (const row of rows) {
    renderRulesRow(
      body,
      row.value,
      row.side,
      false,
      (value, side) => {
        // 原版 `br()` / `Wn()`：加入一侧时从另一侧剔除同一条。
        urlPatternLists = {
          matches:
            side === 'matches'
              ? [...new Set([...urlPatternLists.matches, value])]
              : urlPatternLists.matches.filter((v) => v !== value),
          excludeMatches:
            side === 'excludeMatches'
              ? [...new Set([...urlPatternLists.excludeMatches, value])]
              : urlPatternLists.excludeMatches.filter((v) => v !== value),
        }
        void patchConfig({ translationUrlPattern: urlPatternLists })
        renderRulesWebsiteTable()
      },
      (value) => {
        urlPatternLists = {
          matches: urlPatternLists.matches.filter((v) => v !== value),
          excludeMatches: urlPatternLists.excludeMatches.filter((v) => v !== value),
        }
        void patchConfig({ translationUrlPattern: urlPatternLists })
        renderRulesWebsiteTable()
      },
    )
  }
}

/** 渲染「语言规则」表（原版 `translation-rules.languages`）。 */
/**
 * 渲染「语言规则」表（原版 `translation-rules.languages`）。
 *
 * ⚠️ 原版 `lw()`（`:136000-136120`）的**值列是语言下拉**，不是自由文本：
 * ```js
 * valueOptions: se ? J6().map((te)=>({
 *     value: te, label: sn(te, lang), searchText: sn(te, "en")
 * })) : undefined,
 * ```
 * `J6()`（`options_v2/Ln.js:26`）= 全部语言码去掉 `auto`。
 * ⇒ 我们用 `<select>` 承载（原版是自定义可下拉，已登记 D-028）。
 */
function renderRulesLanguageTable(): void {
  const body = document.getElementById('rules-lang-body')
  if (!body) return
  body.textContent = ''
  const all = [
    ...languagePatternLists.matches.map((v) => ({ value: v, side: 'matches' as const })),
    ...languagePatternLists.excludeMatches.map((v) => ({
      value: v,
      side: 'excludeMatches' as const,
    })),
  ]
  const search = rulesLangFilter.search.trim().toLowerCase()
  const rows = all.filter(
    (r) =>
      (rulesLangFilter.side === 'all' || r.side === rulesLangFilter.side) &&
      (!search ||
        r.value.toLowerCase().includes(search) ||
        languageName(r.value, 'zh').toLowerCase().includes(search) ||
        languageName(r.value, 'en').toLowerCase().includes(search)),
  )
  for (const row of rows) {
    const tr = document.createElement('tr')
    tr.className = 'settings-v2-rule-row'

    // 值列 = 语言下拉（原版 `valueOptions` = 全部语言码）。
    const valueCell = document.createElement('td')
    const select = document.createElement('select')
    select.className = 'settings-v2-rule-side-select'
    select.setAttribute('aria-label', t('ui_4d8c2f61'))
    for (const code of RULE_LANGUAGE_CODES) {
      const opt = document.createElement('option')
      opt.value = code
      opt.textContent = languageName(code, 'zh')
      select.appendChild(opt)
    }
    if (!RULE_LANGUAGE_CODES.includes(row.value)) {
      // 已在配置里但不在语言码表里的值（原版允许手输？⇒ 保留显示）。
      const opt = document.createElement('option')
      opt.value = row.value
      opt.textContent = row.value
      select.appendChild(opt)
    }
    select.value = row.value
    valueCell.appendChild(select)
    tr.appendChild(valueCell)

    // 行为列（原版 `sides` = 总是翻译 / 永不翻译）。
    const sideCell = document.createElement('td')
    const sideSelect = document.createElement('select')
    sideSelect.className = 'settings-v2-rule-side-select'
    sideSelect.setAttribute('aria-label', t('ui_2f8b6d19'))
    for (const option of ruleSideOptions(true)) {
      const opt = document.createElement('option')
      opt.value = option.value
      opt.textContent = option.label
      sideSelect.appendChild(opt)
    }
    sideSelect.value = row.side
    sideCell.appendChild(sideSelect)
    tr.appendChild(sideCell)

    const actionCell = document.createElement('td')
    const remove = document.createElement('button')
    remove.type = 'button'
    remove.className = 'settings-v2-action settings-v2-action--compact'
    remove.textContent = t('ui_7f3a9c15')
    remove.setAttribute('aria-label', `${t('ui_7f3a9c15')} ${row.value}`)
    remove.addEventListener('click', () => {
      languagePatternLists = {
        matches: languagePatternLists.matches.filter((v) => v !== row.value),
        excludeMatches: languagePatternLists.excludeMatches.filter((v) => v !== row.value),
      }
      void patchConfig({ translationLanguagePattern: languagePatternLists })
      renderRulesLanguageTable()
    })
    actionCell.appendChild(remove)
    tr.appendChild(actionCell)

    // 改值 / 改行为 ⇒ 重写配置（原版 `onSave` / `onCommit`）。
    const commit = (value: string, side: string): void => {
      languagePatternLists = {
        matches:
          side === 'matches'
            ? [...new Set([...languagePatternLists.matches.filter((v) => v !== row.value), value])]
            : languagePatternLists.matches.filter((v) => v !== row.value),
        excludeMatches:
          side === 'excludeMatches'
            ? [
                ...new Set([
                  ...languagePatternLists.excludeMatches.filter((v) => v !== row.value),
                  value,
                ]),
              ]
            : languagePatternLists.excludeMatches.filter((v) => v !== row.value),
      }
      void patchConfig({ translationLanguagePattern: languagePatternLists })
      renderRulesLanguageTable()
    }
    select.addEventListener('change', () => commit(select.value, sideSelect.value))
    sideSelect.addEventListener('change', () => commit(select.value, sideSelect.value))

    body.appendChild(tr)
  }
}

/** 渲染「划词翻译规则」表（原版 `translation-rules.selection-translation`）。 */
function renderRulesSelectionTable(): void {
  const body = document.getElementById('rules-sel-body')
  if (!body) return
  body.textContent = ''
  const search = rulesSelFilter.search.trim().toLowerCase()
  for (const value of selectionBlockedUrls.filter(
    (v) => !search || v.toLowerCase().includes(search),
  )) {
    const row = document.createElement('tr')
    row.className = 'settings-v2-rule-row'
    const valueCell = document.createElement('td')
    const strong = document.createElement('strong')
    strong.textContent = value
    strong.title = value
    valueCell.appendChild(strong)
    row.appendChild(valueCell)
    const actionCell = document.createElement('td')
    const remove = document.createElement('button')
    remove.type = 'button'
    remove.className = 'settings-v2-action settings-v2-action--compact'
    remove.textContent = t('ui_7f3a9c15')
    remove.setAttribute('aria-label', `${t('ui_7f3a9c15')} ${value}`)
    remove.addEventListener('click', () => {
      selectionBlockedUrls = selectionBlockedUrls.filter((v) => v !== value)
      void patchConfig({
        generalRule: {
          ...currentGeneralRule,
          selectionTranslation: {
            ...((currentGeneralRule.selectionTranslation as Record<string, unknown> | undefined) ??
              {}),
            urlPattern: {
              ...((currentGeneralRule.selectionTranslation as Record<string, unknown> | undefined)
                ?.urlPattern as Record<string, unknown> | undefined),
              excludeMatches: selectionBlockedUrls,
            },
          },
        },
      })
      renderRulesSelectionTable()
    })
    actionCell.appendChild(remove)
    row.appendChild(actionCell)
    body.appendChild(row)
  }
}

/**
 * 渲染一张**只有「值 + 操作」两列**的网址表。
 *
 * 原版 `lw()`（`:136000-136120`）在 `sides` 为空时的形态 ——
 * `columnWidths: "minmax(0, 1fr)"`（只有一列），
 * 但我们保留「网址 | 操作」两列（与已实现的网址规则表一致）。
 *
 * 用途：② 翻译范围网址 / ⑤ 显示模式覆盖 / ⑥ 译文样式适用网址。
 */
function renderSimpleUrlTable(
  bodyId: string,
  values: readonly string[],
  search: string,
  onDelete: (value: string) => void,
  /** 可选：行内「编辑」提交新值（原版每行都有编辑）。缺省则不给编辑按钮。 */
  onEdit?: (oldValue: string, newValue: string) => void,
): void {
  const body = document.getElementById(bodyId)
  if (!body) return
  body.textContent = ''
  const needle = search.trim().toLowerCase()
  for (const value of values) {
    if (needle && !value.toLowerCase().includes(needle)) continue
    // ⚠️ 2026-12-05（F-192）：与 `renderRulesRow` 同一处修复 —— 原版行是
    // `div[role=row].settings-v2-table-row` + 网格 + `padding:12px 16px`（行高 65）。
    // 此处仍用 `<tr>.settings-v2-rule-row`（行高 51、无「编辑」）⇒ 表格 107 vs 原版 121。
    const row = document.createElement('div')
    row.className = 'settings-v2-table-row'
    row.setAttribute('role', 'row')
    const content = document.createElement('div')
    content.className = 'settings-v2-table-content'
    const valueCell = document.createElement('div')
    valueCell.className = 'settings-v2-table-value'
    const strong = document.createElement('strong')
    strong.textContent = value
    strong.title = value
    valueCell.appendChild(strong)
    content.appendChild(valueCell)
    row.appendChild(content)
    const actionCell = document.createElement('div')
    actionCell.className = 'settings-v2-table-actions'
    actionCell.setAttribute('role', 'cell')
    // 「编辑」（原版每行两个操作：编辑 / 删除）。仅在调用方给了 `onEdit` 时渲染。
    if (onEdit) {
      const edit = document.createElement('button')
      edit.type = 'button'
      edit.className = 'settings-v2-action settings-v2-action--compact'
      edit.textContent = t('ui_4c8e1a92')
      edit.setAttribute('aria-label', `${t('ui_4c8e1a92')} ${value}`)
      edit.addEventListener('click', () => {
        const input = document.createElement('input')
        input.type = 'text'
        input.value = value
        input.className = 'settings-v2-rule-input'
        valueCell.textContent = ''
        valueCell.appendChild(input)
        input.focus()
        input.select()
        let done = false
        const reset = (): void => {
          done = true
          renderSimpleUrlTable(bodyId, values, search, onDelete, onEdit)
        }
        const commit = (): void => {
          if (done) return
          const next = input.value.trim()
          if (!next || next === value) {
            reset()
            return
          }
          done = true
          onEdit(value, next)
        }
        input.addEventListener('keydown', (event) => {
          if (event.key === 'Enter') commit()
          if (event.key === 'Escape') reset()
        })
        input.addEventListener('blur', commit)
      })
      actionCell.appendChild(edit)
    }
    const remove = document.createElement('button')
    remove.type = 'button'
    remove.className = 'settings-v2-action settings-v2-action--compact'
    remove.textContent = t('ui_7f3a9c15')
    remove.setAttribute('aria-label', `${t('ui_7f3a9c15')} ${value}`)
    remove.addEventListener('click', () => onDelete(value))
    actionCell.appendChild(remove)
    row.appendChild(actionCell)
    body.appendChild(row)
  }
}

/**
 * ①b 渲染「不使用插件的网址」表（原版 `general.disabled-websites`）。
 *
 * 原版 `gxt()`（`options_v2/entry.js:136270-136303`）用 `NK()` 渲染，
 * 写入 `userBlockUrls`（`DLe()`）—— **整页不翻**（原版 content_guard 的 `We()`）。
 */
function renderRulesBlockedTable(): void {
  renderSimpleUrlTable(
    'rules-blocked-body',
    userBlockUrlsState,
    rulesBlockedFilter.search,
    (value) => {
      userBlockUrlsState = userBlockUrlsState.filter((v) => v !== value)
      void patchConfig({ userBlockUrls: userBlockUrlsState })
      renderRulesBlockedTable()
    },
  )
}

/** ② 渲染「翻译范围网址」表（原版 `translation-rules.translate-area-websites`）。 */
function renderRulesAreaTable(): void {
  const setArea = (next: string[]): void => {
    translationAreaUrls = next
    void patchConfig({ translationBodyAreaPattern: { matches: translationAreaUrls } })
    renderRulesAreaTable()
  }
  renderSimpleUrlTable(
    'rules-area-body',
    translationAreaUrls,
    rulesAreaFilter.search,
    (value) => setArea(translationAreaUrls.filter((v) => v !== value)),
    (oldValue, newValue) =>
      setArea(translationAreaUrls.map((v) => (v === oldValue ? newValue : v))),
  )
}

/**
 * ⑤ 渲染「显示模式覆盖」的网址表（原版 `Y("mode-websites")`）。
 *
 * 原版 `ixt()`（`:135555-135587`）写 `translationModeUrlPattern`，
 * 两侧互斥（加一侧时从另一侧剔除）。
 */
function renderRulesModeWebTable(): void {
  const setModeUrl = (next: string[]): void => {
    modeUrlPattern = { dualMatches: modeUrlPattern.dualMatches, translationMatches: next }
    void patchConfig({ translationModeUrlPattern: modeUrlPattern })
    renderRulesModeWebTable()
  }
  renderSimpleUrlTable(
    'rules-mode-web-body',
    modeUrlPattern.translationMatches,
    rulesModeWebFilter.search,
    (value) => setModeUrl(modeUrlPattern.translationMatches.filter((v) => v !== value)),
    (oldValue, newValue) =>
      setModeUrl(modeUrlPattern.translationMatches.map((v) => (v === oldValue ? newValue : v))),
  )
}

/**
 * ⑤ 渲染「显示模式覆盖」的语言表（原版 `Y("mode-languages")`）。
 *
 * ⚠️ 原版 `PK()`（`:135366-135396`）在 `mode-languages` 场景下用
 * `xie()`（`options_v2/$ee.js:7277-7291`）取值：
 * ```js
 * let i = translationLanguagePairs.map((o) => o.split(":"))
 *     .filter(([o, a]) => targetLanguage == a).map(([o]) => o);
 * return [...new Set([...translationMatches, ...i])];
 * ```
 * ⇒ 列表 = 用户配的「仅译文语言」**加上**语言对里指向目标语言的源语言。
 */

/**
 * 语言规则的**内联添加行**（原版 `lw()` 的 `createValue` + `onSave`）。
 *
 * ⚠️ 不能用 `window.prompt` 收自由文本：用户输「英语」会存成 `"英语"`，
 * 而 `matchLanguagePattern()` 拿它跟真实语言码比 ⇒ **永远匹配不上**（死规则）。
 * 值列必须是语言下拉（只有 `RULE_LANGUAGE_CODES` 里的合法码）。
 *
 * 由 `rules-lang-add`（F-... 已修的同类）抽出，供「显示模式覆盖」与
 * 「始终双语显示」两张语言表复用。
 */
function openLanguageDraft(
  bodyId: string,
  defaultSide: 'dualMatches' | 'translationMatches',
  onSave: (code: string) => void,
): void {
  const body = document.getElementById(bodyId)
  if (!body) return
  body.querySelector('.settings-v2-rule-row--draft')?.remove()
  const draft = document.createElement('tr')
  draft.className = 'settings-v2-rule-row settings-v2-rule-row--draft'
  const valueCell = document.createElement('td')
  const select = document.createElement('select')
  select.className = 'settings-v2-rule-side-select'
  select.setAttribute('aria-label', t('ui_2f7b6c48'))
  for (const code of RULE_LANGUAGE_CODES) {
    const opt = document.createElement('option')
    opt.value = code
    opt.textContent = languageName(code, 'zh')
    select.appendChild(opt)
  }
  valueCell.appendChild(select)
  draft.appendChild(valueCell)
  const actionCell = document.createElement('td')
  const save = document.createElement('button')
  save.type = 'button'
  save.className = 'settings-v2-action settings-v2-action--compact'
  save.textContent = t('ui_4b7c9e62')
  save.addEventListener('click', () => {
    onSave(select.value)
    draft.remove()
  })
  const cancel = document.createElement('button')
  cancel.type = 'button'
  cancel.className = 'settings-v2-action settings-v2-action--compact'
  cancel.textContent = t('ui_3c9e1f58')
  cancel.addEventListener('click', () => draft.remove())
  actionCell.append(save, cancel)
  draft.appendChild(actionCell)
  body.prepend(draft)
  void defaultSide
}

function renderRulesModeLangTable(): void {
  renderSimpleUrlTable(
    'rules-mode-lang-body',
    [...new Set([...modeLanguagePattern.translationMatches, ...modeLanguagePairSources])],
    rulesModeLangFilter.search,
    (value) => {
      modeLanguagePattern = {
        dualMatches: modeLanguagePattern.dualMatches.filter((v) => v !== value),
        translationMatches: modeLanguagePattern.translationMatches.filter((v) => v !== value),
      }
      void patchConfig({ translationModeLanguagePattern: modeLanguagePattern })
      renderRulesModeLangTable()
    },
  )
}

/** ⑦ 渲染「始终双语显示的网址」表（原版 `Y("dual-websites")`）。 */
function renderRulesDualWebTable(): void {
  renderSimpleUrlTable(
    'rules-dual-web-body',
    modeUrlPattern.dualMatches,
    rulesDualWebFilter.search,
    (value) => {
      modeUrlPattern = {
        dualMatches: modeUrlPattern.dualMatches.filter((v) => v !== value),
        translationMatches: modeUrlPattern.translationMatches.filter((v) => v !== value),
      }
      void patchConfig({ translationModeUrlPattern: modeUrlPattern })
      renderRulesDualWebTable()
    },
  )
}

/** ⑦ 渲染「始终双语显示的语言」表（原版 `Y("dual-languages")`）。 */
function renderRulesDualLangTable(): void {
  renderSimpleUrlTable(
    'rules-dual-lang-body',
    modeLanguagePattern.dualMatches,
    rulesDualLangFilter.search,
    (value) => {
      modeLanguagePattern = {
        dualMatches: modeLanguagePattern.dualMatches.filter((v) => v !== value),
        translationMatches: modeLanguagePattern.translationMatches.filter((v) => v !== value),
      }
      void patchConfig({ translationModeLanguagePattern: modeLanguagePattern })
      renderRulesDualLangTable()
    },
  )
}

/** ⑥ 渲染「译文样式适用网址」表（原版 `translation-rules.theme-websites`）。 */
function renderRulesThemeTable(): void {
  renderSimpleUrlTable('rules-theme-body', themeSiteUrls, rulesThemeFilter.search, (value) => {
    themeSiteUrls = themeSiteUrls.filter((v) => v !== value)
    void patchConfig({ translationThemePatterns: buildThemePatterns(themeSiteUrls) })
    renderRulesThemeTable()
  })
}

/**
 * 构造 `translationThemePatterns`（原版 `HLe()`，`options_v2/entry.js:135610-135629`）。
 *
 * 原版只改当前主题的 `matches`，其余主题的键**保留** ⇒ 这里在现有表上合并。
 */
function buildThemePatterns(matches: string[]): Record<string, Record<string, unknown>> {
  const current = themePatternsState[currentThemeName] ?? {}
  return {
    ...themePatternsState,
    [currentThemeName]: { ...current, matches },
  }
}

/** 渲染「翻译规则」分区的全部表格。 */
function renderRulesTables(): void {
  renderRulesBlockedTable()
  renderRulesAreaTable()
  renderRulesWebsiteTable()
  renderRulesLanguageTable()
  renderRulesModeWebTable()
  renderRulesModeLangTable()
  renderRulesThemeTable()
  renderRulesDualWebTable()
  renderRulesDualLangTable()
  renderRulesSelectionTable()
}

/** 从配置回填网址类三块。 */
function fillUrlLists(settings: Record<string, unknown>): void {
  const raw = settings.translationUrlPattern
  const record = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  // ⚠️ 2026-12-05（F-185）：原版「按网址自动翻译」表除了用户规则，还展示
  // 出厂默认「总是翻译」站点（`defaultAlwaysTranslatedUrls`，7 条；真机实测
  // 原版表的 7 行就是它们，而 `translationUrlPattern.matches` 出厂为 `[]`）。
  // 本项目此前没有这个字段 ⇒ 表格只有表头（高 56 vs 原版 511）。
  // 语义：`enableDefaultAlwaysTranslatedUrls !== false` 时，默认列表**并入**
  // 展示与匹配（原版把它同时作为请求参数透传给服务端）。
  const defaultsEnabled = settings.enableDefaultAlwaysTranslatedUrls !== false
  const defaults = defaultsEnabled ? toStringList(settings.defaultAlwaysTranslatedUrls) : []
  const userMatches = toStringList(record.matches)
  urlPatternLists = {
    matches: [...new Set([...defaults, ...userMatches])],
    excludeMatches: toStringList(record.excludeMatches),
  }
  userBlockUrlsState = toStringList(settings.userBlockUrls)

  // 「翻译规则」分区的语言规则表（原版 `translation-rules.languages`）。
  const langRaw = settings.translationLanguagePattern
  const langRecord = (langRaw && typeof langRaw === 'object' ? langRaw : {}) as Record<
    string,
    unknown
  >
  languagePatternLists = {
    matches: toStringList(langRecord.matches),
    excludeMatches: toStringList(langRecord.excludeMatches),
  }
  // 划词翻译的屏蔽网址（原版 `translation-rules.selection-translation`）。
  const selectionRule =
    settings.generalRule &&
    typeof settings.generalRule === 'object' &&
    (settings.generalRule as Record<string, unknown>).selectionTranslation &&
    typeof (settings.generalRule as Record<string, unknown>).selectionTranslation === 'object'
      ? ((settings.generalRule as Record<string, unknown>).selectionTranslation as Record<
          string,
          unknown
        >)
      : {}
  const selectionUrlPattern =
    selectionRule.urlPattern && typeof selectionRule.urlPattern === 'object'
      ? (selectionRule.urlPattern as Record<string, unknown>)
      : {}
  selectionBlockedUrls = toStringList(selectionUrlPattern.excludeMatches)

  // ② 翻译范围网址（原版 `translationBodyAreaPattern`，`:135508-135552` `nxt()`）。
  const areaRaw = settings.translationBodyAreaPattern
  const areaRecord = (areaRaw && typeof areaRaw === 'object' ? areaRaw : {}) as Record<
    string,
    unknown
  >
  translationAreaUrls = toStringList(areaRecord.matches)

  // ⑤ 显示模式覆盖（原版 `translationModeUrlPattern` / `translationModeLanguagePattern`）。
  const modeUrlRaw = settings.translationModeUrlPattern
  const modeUrlRecord = (modeUrlRaw && typeof modeUrlRaw === 'object' ? modeUrlRaw : {}) as Record<
    string,
    unknown
  >
  modeUrlPattern = {
    dualMatches: toStringList(modeUrlRecord.dualMatches),
    translationMatches: toStringList(modeUrlRecord.translationMatches),
  }
  const modeLangRaw = settings.translationModeLanguagePattern
  const modeLangRecord = (
    modeLangRaw && typeof modeLangRaw === 'object' ? modeLangRaw : {}
  ) as Record<string, unknown>
  modeLanguagePattern = {
    dualMatches: toStringList(modeLangRecord.dualMatches),
    translationMatches: toStringList(modeLangRecord.translationMatches),
  }
  // 原版 `xie()`（`options_v2/$ee.js:7277-7291`）：语言对里**指向目标语言**的
  // 源语言也算「始终仅显示译文」⇒ 一并列进语言表。
  const targetLanguage = String(settings.targetLanguage ?? 'zh-CN')
  modeLanguagePairSources = toStringList(settings.translationLanguagePairs)
    .map((entry) => entry.split(':'))
    .filter((pair) => pair.length === 2 && pair[1] === targetLanguage)
    .map((pair) => pair[0])

  // ⑥ 译文样式适用网址（原版 `translationThemePatterns[theme].matches`）。
  const themeRaw = settings.translationThemePatterns
  themePatternsState =
    themeRaw && typeof themeRaw === 'object'
      ? (themeRaw as Record<string, Record<string, unknown>>)
      : {}
  const ruleRaw = settings.generalRule
  const ruleRecord = (ruleRaw && typeof ruleRaw === 'object' ? ruleRaw : {}) as Record<
    string,
    unknown
  >
  currentThemeName =
    typeof ruleRecord.translationTheme === 'string' ? ruleRecord.translationTheme : 'none'
  const currentPattern = themePatternsState[currentThemeName] ?? {}
  themeSiteUrls = toStringList(currentPattern.matches)

  renderRulesTables()
}

/**
 * 填回**划词翻译**的配置（v0.0.82）。
 *
 * 原版证据：`recovery-v1.35.4-unpack/wakaru-unpack/content_main/entry.js:47421-47470`
 * （触发方式分发）、`:47488-47500`（同语言开关）。
 * 出厂：`enable=false`、`triggerMode="mini"`、`triggerModeForIcon="hover"`、
 * `enableWhenSameLanguage=true`。
 */
function fillSelectionSettings(settings: Record<string, unknown>): void {
  const rule =
    settings.generalRule && typeof settings.generalRule === 'object'
      ? (settings.generalRule as Record<string, unknown>)
      : {}
  const selection =
    rule.selectionTranslation && typeof rule.selectionTranslation === 'object'
      ? (rule.selectionTranslation as Record<string, unknown>)
      : {}
  selEnable.checked = selection.enable === true
  // ⚠️ 原版 `x7()`（`options_v2/entry.js:120690`）把存储值映射成卡片：
  //   `direct` → direct；快捷键名 → shortcut；**其余（含 `mini`）→ icon**
  //   ⇒ 存储值 `mini` 在 UI 上显示为「图标」卡片（我们照此归一）。
  // ⚠️ 出厂默认是 `mini`（原版 `default_config.json`），不是 `icon`。
  const rawTrigger = String(selection.triggerMode ?? 'mini')
  selTrigger.value = rawTrigger === 'mini' ? 'icon' : rawTrigger
  selIconMode.value = String(selection.triggerModeForIcon ?? 'hover')
  // 原版 `enableWhenSameLanguage` 为 `true` ⇒ **永远翻译**；`false` ⇒ 同语言跳过。
  selSameLang.value = selection.enableWhenSameLanguage === false ? 'skip' : 'always'
  if (selSameLangSwitch) selSameLangSwitch.checked = selSameLang.value === 'always'
  // 原版 `options_v2/entry.js:126421` 附近：划词图标样式（mini / logo）。
  selIconStyle.value = String(selection.iconStyle ?? 'mini')
  // 原版 `options_v2/entry.js:126495` 附近：自动朗读译文。
  // 实现用浏览器内置 SpeechSynthesis（`src/content/selection/index.ts:405-437`）。
  selAutoRead.checked = selection.enableAutoRead === true
  // 划词翻译的独立服务（原版 `selection-translation.service`，`:126279-126295`）。
  fillSceneServiceSelect(
    selService,
    String(settings.selectionTranslationService ?? 'inherit'),
    String(settings.translationService ?? ''),
  )
  syncSelectionTriggerRows()
}

/**
 * 划词翻译的**条件显示行**（原版 `options_v2/entry.js:126394-126495`）：
 * - 「图标触发」（悬停 / 点击）只在触发方式是**图标模式**时出现
 *   （原版 `triggerModeForIcon` 只在图标模式下有意义）；
 *   ⚠️ `mini` 是 v1.34.4 的旧值（= 图标模式的另一种样式）⇒ 同样显示。
 * - 「触发快捷键」只在触发方式是**快捷键**时出现
 *   （原版 `selection-translation.shortcut` 区块）。
 */
function syncSelectionTriggerRows(): void {
  const mode = selTrigger.value
  const isIconMode = mode === 'icon' || mode === 'mini'
  const isShortcut = mode === 'Ctrl' || mode === 'Alt' || mode === 'Shift'
  selIconModeRow.hidden = !isIconMode
  const shortcutRow = document.getElementById('sel-shortcut-row')
  if (shortcutRow) shortcutRow.hidden = !isShortcut
  const shortcut = document.getElementById('sel-shortcut') as HTMLSelectElement | null
  if (shortcut && isShortcut) shortcut.value = mode

  // 划词翻译未启用 ⇒ 场景段变灰/禁用（照抄原版 `r7e()`，`options_v2.js:4287183`）：
  //   `m = selectionTranslation?.enable || false`
  //   `D = m ? "" : " is-disabled"`         → 段上的 `is-disabled`（trigger-mode / rules / auto-read）
  //   `p = !isReady || isSaving || verifying || !m` → 段上的 `aria-disabled`
  //   `fieldset[disabled]={p}`              → trigger-mode / auto-read 的 fieldset
  //   服务段由 `bu` 组件拼 `is-disabled` 并接收 `disabled:p`（维护 `self` 的开关键仍可用）。
  // ⚠️ 2026-12-09（F-345 同类）：此前用 `[data-v2-card-group="selection-translation.usage"]`
  //   去找卡片，但 HTML 里静态段只带 `data-settings-target` ⇒ 循环全部 `continue`，
  //   禁用态一次都没生效（真机 `aria-disabled=null`、opacity=1）。
  const enabled = selEnable.checked
  const disabled = !enabled
  const target = (name: string) =>
    document.querySelector<HTMLElement>(`[data-settings-target="selection-translation.${name}"]`)

  for (const name of ['trigger-mode', 'rules', 'auto-read', 'service']) {
    const sec = target(name)
    if (!sec) continue
    sec.classList.toggle('is-disabled', disabled)
    sec.setAttribute('aria-disabled', String(disabled))
  }

  // 原版 `fieldset` 的 `disabled:p`（`entry.js:4290163` trigger-mode、
  // `:4293826` auto-read）；「规则与例外」是 `div`，没有 fieldset。
  for (const name of ['trigger-mode', 'auto-read']) {
    const sec = target(name)
    sec?.querySelectorAll<HTMLFieldSetElement>('fieldset').forEach((fs) => {
      fs.disabled = disabled
    })
  }

  // 服务段：原版把 `disabled:p` 传给服务选择器组件（trigger 按钮 disabled）。
  const svcTrigger = target('service')?.querySelector<HTMLButtonElement>(
    '.settings-v2-select-trigger',
  )
  if (svcTrigger) svcTrigger.disabled = disabled
  const selServiceEl = document.getElementById('sel-service') as HTMLSelectElement | null
  if (selServiceEl) selServiceEl.disabled = disabled

  // 规则卡：「翻译规则」链接 `aria-disabled` + 禁止点击
  // （原版 `entry.js:4293580`：`aria-disabled:p, onClick -> p && e.preventDefault()`；
  //   CSS `options-v2.css:917` 还有 `pointer-events:none`）。
  document.getElementById('sel-rules-link')?.setAttribute('aria-disabled', String(disabled))
}

/**
 * 划词触发方式的**写回值**（照抄原版 `gDe(mode, current)`，
 * `options_v2/entry.js:120699-120713`）：
 *
 * ```js
 * function gDe(e, t) {
 *     if (e === "direct") return "direct";
 *     if (e === "shortcut") {
 *         if (SelectionTranslationShortcutKeys.includes(t)) return t;
 *         return SelectionTranslationShortcutKeys[0];
 *     }
 *     if (t === "icon" || t === "mini") return t;   // 图标模式：保留原值
 *     return "mini";
 * }
 * ```
 *
 * ⇒ **图标模式保留当前存储值**（`mini` / `icon` 都原样留下）；
 * 快捷键模式写入键名（不在快捷键列表里则取第一个）；其余一律 `mini`。
 */
function selectionTriggerModeToSave(mode: string, current: string): string {
  if (mode === 'direct') return 'direct'
  if (mode === 'Ctrl' || mode === 'Alt' || mode === 'Shift') {
    // 原版 `SelectionTranslationShortcutKeys`（`options_v2/Ce.js:643-647`）=
    // Ctrl / Alt / Shift；当前值不在列表里时取第一个（= `Ctrl`）。
    if (current === 'Ctrl' || current === 'Alt' || current === 'Shift') return current
    return 'Ctrl'
  }
  if (current === 'icon' || current === 'mini') return current
  return 'mini'
}

/**
 * 保存**划词翻译**的配置（v0.0.82）。
 *
 * 写入 `generalRule.selectionTranslation`（原版同名键）。
 */
async function saveSelectionSettings(): Promise<void> {
  const rule =
    currentGeneralRule && typeof currentGeneralRule === 'object' ? { ...currentGeneralRule } : {}
  const previous =
    rule.selectionTranslation && typeof rule.selectionTranslation === 'object'
      ? (rule.selectionTranslation as Record<string, unknown>)
      : {}
  rule.selectionTranslation = {
    ...previous,
    enable: selEnable.checked,
    // ⚠️ 原版 `gDe(mode, current)`（`options_v2/entry.js:120699-120713`）：
    //   图标模式下**保留当前存储值**（`icon` 或 `mini` 都原样留下），
    //   只有切到快捷键/直显才写新值 ⇒ 我们照此实现，
    //   免得用户只是看了一眼「图标」卡片就把 `mini` 改成 `icon`
    //   （两者图标偏移差 10px，见 `edt()` `content_main/entry.js:47647`）。
    triggerMode: selectionTriggerModeToSave(selTrigger.value, String(previous.triggerMode ?? '')),
    triggerModeForIcon: selIconMode.value,
    enableWhenSameLanguage: selSameLang.value === 'always',
    // 原版 `options_v2/entry.js:126421` / `:126495` 附近
    iconStyle: selIconStyle.value,
    enableAutoRead: selAutoRead.checked,
    // ⚠️ 「屏蔽网站」列表（`urlPattern.excludeMatches`）现在**只在**
    // 「翻译规则 › 划词翻译规则」表里编辑（原版 v2 的形态，
    // `options_v2/entry.js:126496-126533`）⇒ 保存划词设置时**不动**它
    // （否则会把规则页里的编辑结果覆盖掉）。
  }
  const response = await send({
    type: 'config:set',
    payload: {
      patch: {
        generalRule: rule,
        // 划词翻译的独立服务（原版顶层 `selectionTranslationService`）。
        selectionTranslationService: selService.value || 'inherit',
      },
    },
  })
  if (!response.ok) {
    if (!selStatus) return
    selStatus.textContent = t('ui_e9ddd7c3')
    selStatus.classList.add('error')
    return
  }
  if (!selStatus) return
  selStatus.classList.remove('error')
  selStatus.textContent = t('ui_cdfab96f')
}

/**
 * 填回**鼠标悬停翻译**的配置（v0.0.82）。
 *
 * 原版证据：`content_main/entry.js:37989`（`mouseHoverHoldKey`）、
 * `:38160`（`mouseHoverEffect`，出厂默认 `translateRestore`）。
 */
function fillMouseHoverSettings(settings: Record<string, unknown>): void {
  const rule =
    settings.generalRule && typeof settings.generalRule === 'object'
      ? (settings.generalRule as Record<string, unknown>)
      : {}
  // 原版 `k8e()`：`displayedKey = enabled ? activeKey : (preferenceKey || "Ctrl")`
  // ⇒ 禁用时下拉显示「上次记住的键」，而不是 Off。见 `mhHoldKeyEnabled` 注释。
  const holdKey = String(rule.mouseHoverHoldKey ?? 'Off')
  const preferenceKey = String(rule.mouseHoverPreferenceKey ?? 'Ctrl') || 'Ctrl'
  mhHoldKeyEnabled = holdKey !== 'Off'
  mhPreferenceKey = preferenceKey
  formatHoldKeyOptions()
  mhTrigger.value = mhHoldKeyEnabled ? holdKey : preferenceKey
  // 「快捷键」页的同一字段（原版 `shortcuts.hoverHoldTitle` 行，`entry.js:116450`）
  // 与「鼠标悬停」页共用 `mouseHoverHoldKey` ⇒ 两处下拉保持同值。
  const mhShortcut = document.getElementById('mh-trigger-shortcut') as HTMLSelectElement | null
  if (mhShortcut) {
    if (mhShortcut.options.length === 0) {
      for (const opt of Array.from(mhTrigger.options)) {
        mhShortcut.appendChild(opt.cloneNode(true))
      }
    }
    // ⚠️ 2026-12-12（F-358）：原版**快捷键页**这一行的下拉值是
    //   `config.generalRule.mouseHoverHoldKey || "Off"`
    //   （`options_v2/entry.js:116414`）—— **字段原值**，
    //   不是「鼠标悬停」页 `k8e()` 的 `displayedKey`
    //   （禁用时回落到 `mouseHoverPreferenceKey`）。
    //   ⇒ 两页口径**本就不同**（原版如此）：
    //     鼠标悬停页 = `k8e().displayedKey`（禁用 ⇒ 显示上次记住的键）
    //     快捷键页   = `mouseHoverHoldKey`（禁用 ⇒ 显示「不做任何事情」）
    //   原版真机实测：快捷键页出厂显示「不做任何事情」，
    //   我方此前显示「+ Ctrl 翻译/还原该段」⇒ 与原版不符。
    mhShortcut.value = holdKey
    // ⚠️ 2026-12-12（F-358）：**这里才包装**成自绘下拉 ——
    //   `general-layout.ts` 的 `modernizeRow` 特意跳过了这个 select
    //   （选项要等设置加载完才填得上，早包装会得到空 items）。
    //   形态按原版：非 compact（`options_v2.css:1418-1419`，
    //   实测原版 108×40、`settings-v2-select` 无 `is-compact`）。
    if (mhShortcut.dataset.settingsSelectCarrier !== '1' && !mhShortcut.hidden) {
      // ⚠️ `createSelectReplacement` 会把原生 `<select>` **移进**它新建的
      //   `.settings-v2-select` 容器里 ⇒ 包装完成后 select 的父已变成容器自身。
      //   ⇒ 必须**先**记住 select 原来的父与位置，再包装、最后把容器插回去。
      //   （直接 `insertBefore(trigger, mhShortcut)` 会抛
      //   `HierarchyRequestError`：新节点包含了它的父。）
      const host = mhShortcut.parentElement
      const anchor = mhShortcut.nextSibling
      const trigger = createSelectReplacement(mhShortcut)
      if (host) {
        if (anchor && anchor.parentElement === host) host.insertBefore(trigger, anchor)
        else host.appendChild(trigger)
      }
    }
    // ⚠️ 2026-12-07（F-320）：option 填充**发生在上面的包装之后**
    //   （`options-modern/index.ts` 的 `createSettingsSelect` 包装时 options 还是空的）。
    //   `<select hidden>` 的 `<option>` 文本照样计入**父节点 `textContent`** ⇒
    //   快捷键页「按住按键翻译」行泄漏成
    //   「…不做任何事情不做任何事情+ Ctrl 翻译/还原该段+ Alt…+ Shift…+ 直接翻译该段+ 自定义快捷键」，
    //   而原版自绘 `tn` 只显示选中项。
    //
    //   ⚠️ 不能清空 `option.textContent` —— 自绘 trigger 的文案由组件内部
    //   `items` 驱动，清空后下拉里变成空白（实测选中后 trigger 仍显示旧文案）。
    //   ⇒ 把包装后的载体（`.settings-v2-select`）**移出该行容器**（与 F-319 同法）：
    //     文本不再参与行文本，组件自身的 items / value / change 全不受影响。
    //   载体挪到**页面末尾的隐藏容器**（不在任何 section 内）：
    //   这样它既不参与行文本、也不参与 section 文本，而 `<select id>` 本身
    //   仍在文档里 ⇒ `options.js` 按 id 读写、自绘 trigger 的 onChange 全部不变。
    //   且把**自绘 trigger** 留在段内 —— 原版 `tn` 组件就渲染在
    //   `settings-v2-shortcut-setting` 里，显示「不做任何事情」。
    const carrier = (mhShortcut.closest('.settings-v2-select') ?? mhShortcut) as HTMLElement
    let sink = document.getElementById('settings-carrier-sink')
    if (!sink) {
      sink = document.createElement('div')
      sink.id = 'settings-carrier-sink'
      sink.hidden = true
      sink.setAttribute('aria-hidden', 'true')
      sink.style.display = 'none'
      document.body.appendChild(sink)
    }
    //   ⇒ 只把**原生 select 本身**移进 sink（`root`/trigger/list 留在原地，
    //     组件文案与交互完全不受影响）。
    if (mhShortcut.parentElement !== sink) sink.appendChild(mhShortcut)
    if (carrier !== mhShortcut && carrier.parentElement && !carrier.querySelector('select')) {
      // `root` 里已经没有 select ⇒ 它只是普通下拉容器，保留可见。
    }
  }
  mhEffect.value = String(rule.mouseHoverEffect ?? 'translateRestore')
  // 原版 `options_v2/entry.js:138561`：长按延迟（只在「+ 长按鼠标左键」时显示）。
  mhDelay.value = String(rule.mousePressHoldTranslateDelay ?? 800)
  // 原版 `options_v2/entry.js:138479`：自定义快捷键（只在触发键 = Other 时显示）。
  mhCustomKey.value = String(rule.mouseHoverCustomKey ?? '')
  fillSceneServiceSelect(
    mhService,
    String(settings.mouseHoverTranslationService ?? 'inherit'),
    String(settings.translationService ?? ''),
  )
  syncMouseHoverRows()
}

/**
 * 悬停翻译的**条件显示行**（原版 `options_v2/entry.js:138479` / `:138561`）：
 * - 「鼠标长按延迟」只在触发键 = `MouseHoldKeyPressHold` 时出现；
 * - 「自定义快捷键」只在触发键 = `Other` / `OtherCustom` 时出现。
 */
function syncMouseHoverRows(): void {
  // macOS 下把触发键选项换成 ⌃/⇧/⌥/⌘ 符号（原版 `Lo()`）。
  // ⚠️ 放在这里而不是只在 `fillMouseHoverSettings()`：外壳的 `applyI18n()`
  //   会把 `<option data-i18n>` 重置回 `+ Ctrl …`，必须在其后重跑（F-345）。
  formatHoldKeyOptions()
  // ⚠️ modern 外壳转换行之后会派发这个事件（`options-modern-shell.js`）
  // ⇒ 那时需要**再同步一次**（init 是异步的，可能晚于外壳转换）。
  //
  // ⚠️ **按 id 现查**，不能用模块加载时捕获的元素引用 ——
  // modern 外壳（`options-modern-shell.js`）会把每个 `.row` **替换**成
  // `.settings-v2-general-row`（旧节点被 remove）⇒ 捕获的引用会失效。
  const delayRow = document.getElementById('mh-delay-row')
  const customRow = document.getElementById('mh-custom-row')
  if (delayRow) delayRow.hidden = mhTrigger.value !== 'MouseHoldKeyPressHold'
  if (customRow) customRow.hidden = mhTrigger.value !== 'Other' && mhTrigger.value !== 'OtherCustom'

  // 悬停翻译未启用 ⇒ 「翻译服务」「使用方式」两张卡变灰且不可交互。
  // 原版 `options_v2/entry.js:138409`：`enabled` 决定
  //   `class="settings-v2-section settings-v2-hover-block${enabled ? "" : " is-disabled"}"`
  // 与 `aria-disabled`；`k8e()`（:115773-115784）判定
  //   `enabled = generalRule.mouseHoverHoldKey !== "Off"`。
  // CSS：`.settings-v2-hover-block.is-disabled { opacity: .5 }`（options-v2.css:884）。
  const enabled = mhHoldKeyEnabled
  // F-150：原版 enable 卡的开关（`entry.js:138434` 的 `c(wo,{checked:enabled})`）
  //   就是「是否启用」，由 `I8e()`（`:138404`）写入 `mouseHoverHoldKey`：
  //   开 ⇒ 上次按键（`mouseHoverPreferenceKey`，默认 Ctrl），关 ⇒ `"Off"`。
  //   ⇒ 它和触发键下拉是同一状态的两个视图，这里保持同步。
  const enableSwitch = document.getElementById('mh-enable') as HTMLInputElement | null
  if (enableSwitch) enableSwitch.checked = enabled
  // F-150：原版卡底摘要条（`hover-summary`，`entry.js:138520` 的 `D`）：
  //   `currentCombination` = 「当前组合：按住 {key} + 悬停文本」，key 取当前触发键文案。
  const summary = document.getElementById('mh-summary')
  if (summary) {
    // 原版 `k8e()`（`entry.js:115773`）：`displayedKey = enabled ? activeKey : preferenceKey`
    // ⇒ 未启用时显示「上次记住的键」（缺省 Ctrl），而不是「不做任何事情」。
    // 原版 `D = o("settingsV2.mouseHover.currentCombination", { key: O })`，
    // `O = sPe(o, displayedKey)` = 触发键文案（含「+ ⌃」前缀，**不剥掉**）。
    // ⚠️ 此前用 `.replace('{key}', …)`，但本项目 i18n 占位符是 `{1}`（`t()` 只认 {1}..{9}）
    // ⇒ 摘要原样显示 `{key}`。改用 `t(key, value)`。
    const shown = mhTrigger.selectedOptions[0]?.textContent ?? ''
    // 文案源保留原版的 `{key}` 命名占位符（`audit:text-parity` 逐字比对；
    // 本项目约定：**命名占位符手动替换**，`t()` 只处理 `{1}..{9}`）。
    summary.textContent = t('ui_73cd1ab0').replace('{key}', shown)
  }
  // ⚠️ 2026-12-09（F-345）：此前按 `[data-v2-card-group="mouse_hover.*"]` 找卡片，
  //   但悬停页的三段是**原版静态结构**（`section[data-settings-target]`），
  //   HTML 里根本没有 `data-v2-card-group` ⇒ 循环全部 `continue`，
  //   `is-disabled` / `aria-disabled` / `fieldset[disabled]` **一次都没生效**。
  //   真机取证：原版未启用时两段 `opacity:0.5`、`aria-disabled="true"`、
  //   `fieldset[disabled]`；我方当时仍是 `opacity:1`、可交互。
  //   原版这两段的标识属性就是 `data-settings-target`
  //   （`options_v2.js`：`section` 上的 `"data-settings-target":"mouse-hover.…"`）。
  for (const target of ['mouse-hover.translation-service', 'mouse-hover.trigger']) {
    const card = document.querySelector<HTMLElement>(`section[data-settings-target="${target}"]`)
    if (!card) continue
    card.classList.toggle('is-disabled', !enabled)
    card.setAttribute('aria-disabled', String(!enabled))
    // 原版「使用方式」卡是 `fieldset.settings-v2-hover-trigger-card[disabled]`
    // ⇒ 不仅逐个控件，连 fieldset 本身也要跟着禁用。
    for (const fs of card.querySelectorAll<HTMLFieldSetElement>('fieldset')) {
      fs.disabled = !enabled
    }
    for (const control of card.querySelectorAll<HTMLElement>('select, input, button')) {
      control.toggleAttribute('disabled', !enabled)
    }
  }
}

/**
 * 保存**鼠标悬停翻译**的配置（v0.0.82）。
 *
 * 写入 `generalRule.mouseHoverHoldKey` / `generalRule.mouseHoverEffect`
 * （原版同名键）。
 */
async function saveMouseHoverSettings(): Promise<void> {
  const rule =
    currentGeneralRule && typeof currentGeneralRule === 'object' ? { ...currentGeneralRule } : {}
  // 原版 `nv(config, key)`：
  //   key === "Off" ⇒ 只写 mouseHoverHoldKey="Off"（**保留** preferenceKey）
  //   否则         ⇒ mouseHoverHoldKey=key 且 mouseHoverPreferenceKey=key（记住）
  // ⚠️ 2026-12-09（F-345）：`mhTrigger.value` 在禁用态显示的是 preferenceKey，
  //   不能直接当「启用后的键」——要按上面的规则分流。
  const picked = mhExplicitPick ?? mhTrigger.value
  mhExplicitPick = null
  if (picked === 'Off') {
    rule.mouseHoverHoldKey = 'Off'
  } else {
    rule.mouseHoverHoldKey = picked
    rule.mouseHoverPreferenceKey = picked
    mhPreferenceKey = picked
  }
  mhHoldKeyEnabled = picked !== 'Off'
  syncMouseHoverRows()
  rule.mouseHoverEffect = mhEffect.value
  // 原版 `options_v2/entry.js:138561` / `:138479` 附近
  rule.mousePressHoldTranslateDelay = Number(mhDelay.value) || 0
  rule.mouseHoverCustomKey = mhCustomKey.value.trim()
  const response = await send({
    type: 'config:set',
    payload: {
      patch: {
        generalRule: rule,
        // 悬停翻译的独立服务（原版顶层 `mouseHoverTranslationService`）。
        mouseHoverTranslationService: mhService.value || 'inherit',
      },
    },
  })
  if (!mhStatus) return
  if (!response.ok) {
    mhStatus.textContent = t('ui_e9ddd7c3')
    mhStatus.classList.add('error')
    return
  }
  mhStatus.classList.remove('error')
  mhStatus.textContent = t('ui_cdfab96f')
  // 原版渲染时 `displayedKey = enabled ? activeKey : (preferenceKey || "Ctrl")`
  // ⇒ 写入 `Off` 之后，下拉显示要回到 preferenceKey（否则停在「不做任何事情」）。
  if (picked === 'Off') {
    mhTrigger.value = mhPreferenceKey || 'Ctrl'
    syncMouseHoverRows()
  }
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
  const response = await send<{
    value: Record<string, unknown>
    diagnostics?: { path: string; message: string; code?: string }[]
  }>({
    type: 'config:get',
    payload: {},
  })
  if (!response.ok) {
    if (statusEl) statusEl.textContent = t('ui_72f524f1')
    return
  }
  // ⚠️ 2026-12-07（F-311）：**配置损坏会静默重置为出厂值** ——
  //   `parseUserSettings()`（`user-settings.ts:1771`）在 zod 校验失败时
  //   `return { settings: userSettingsSchema.parse({}), diagnostics }`
  //   ⇒ 用户的翻译设置/语言偏好/站点规则**全部丢失**，而 UI 上**没有任何提示**。
  //   原版没有这个场景（它的配置校验更宽松），但这不等于我们应该静默丢数据。
  //   ⇒ 首次读到 diagnostics 非空时，在状态栏给出明确说明。
  //   （`getSettings()` 缓存命中时 diagnostics 恒为 `[]` ⇒ 只有首次能拿到。）
  const diags = response.data?.diagnostics
  if (Array.isArray(diags) && diags.length > 0) {
    console.warn('[options] 配置校验失败，已恢复出厂值：', diags.slice(0, 5))
    if (statusEl) {
      statusEl.textContent = t('ui_24254ee9')
      statusEl.dataset.state = 'error'
    }
  }
  // ⚠️ 2026-12-06（F-260）：回填期间禁保存（见 `bindEvents` 里 s-mode/s-area/s-position 的守卫）。
  loadingSettings = true
  const settings = response.data.value
  fillTargetLanguages(String(settings.targetLanguage ?? 'zh-CN'))
  fillInterfaceLanguages(String(settings.interfaceLanguage ?? '') || optionsInterfaceLanguage())
  sMode.value = String(settings.translationMode ?? 'dual')
  sPosition.value = String(settings.translationPosition ?? 'after')
  // 「网页翻译范围」是三态单选（原版 `entry.js:133190-133210` 的 `SLe()`）：
  //   body                                     → body
  //   main + side.enableTranslate === true      → main-side
  //   main + side.enableTranslate === false     → main
  // ⚠️ 这里的「侧边栏」是**网页自身的侧边区域**（aside/nav/#sidenav），
  //   不是扩展自己的 Side Panel —— 后者才是 SPEC §3.2 排除项。
  sArea.value = resolveTranslationScope(settings)
  // ⚠️ 卡片单选是从 `s-area` 的值同步的，而 `bindChoiceGroup` 只在 `change`
  // 事件上同步 ⇒ 程序赋值不会触发（组件级缺陷：`el.value = x` 不发 change）。
  // modern 外壳的 `bindChoiceGroup` 已监听 `change`，这里补一次派发，
  // 让「主要内容与侧边栏」这类**非首项**的默认值也能正确高亮。
  //
  // ⚠️ 2026-12-06（F-260）：**不能 `bubbles: true`** —— 该事件会冒泡到
  //   `#s-area` 自己的 change 监听（`bindEvents()` 里为保存而绑的那个），
  //   在 `loadGeneral()` 回填阶段就触发 `saveGeneral()`。
  //   此时 `interfacePicker.getValue()` 还没被 `fillInterfaceLanguages()` 回填，
  //   仍是初值 `'zh-CN'` ⇒ **每次打开设置页都把用户的界面语言重置成中文**。
  //   实测：启动 234ms 时自动发出 `config:set {patch:{interfaceLanguage:"zh-CN"}}`。
  //   修复：只派发不冒泡的事件（`bindChoiceGroup` 就绑在 `s-area` 上，能收到）。
  sArea.dispatchEvent(new Event('change'))
  sSameLang.checked = settings.sameLangCheck !== false
  // 原版 `YNe()`（options/entry.js:37915-37950）：同语系背景主题开关
  // 只在译文主题为 none 时显示；出厂 `sameLangTranslationTheme=background`。
  const themeForToggle = String(settings.translationTheme ?? 'none')
  sameLangThemeRow.hidden = themeForToggle !== 'none' && themeForToggle !== ''
  sSameLangTheme.checked = settings.sameLangTranslationTheme !== 'none'
  fillPreferences(settings)
  fillAdvanced(settings)
  fillUrlLists(settings)
  // 「开启学习模式」（原版 options_v2/entry.js:134548-134566）：
  // 与「译文主题」是**同一个字段**（`translationTheme`）的两个入口 ⇒
  // 勾选 = `mask`，取消 = `none`。
  sLearningMode.checked = String(settings.translationTheme ?? 'none') === 'mask'
  // 原版 `ILe()`：仅译文模式 ⇒ 学习模式与 reading-details 一起禁用（F-335）。
  syncReadingModeDisabled()
  // 学习模式已开 ⇒ 下拉要显示「模糊效果（学习模式）」、近似语言项禁用（F-338）。
  // ⚠️ 回填阶段 `pTheme.value` 已由 `fillPreferences()` 写好，这里只做联动，
  //   不重复写配置（`syncLearningModeUi()` 只改 DOM + 依赖 pTheme 现值）。
  syncLearningModeUi()
  // 「插件外观」（原版 options_v2/entry.js:41290-41322）。
  const themeMode = String(settings.settingsPageTheme ?? 'auto')
  sThemeMode.value = themeMode === 'light' || themeMode === 'dark' ? themeMode : 'auto'
  // 传给 options-modern 外壳（另一个 bundle ⇒ 用 localStorage 传递，与原版一致）。
  try {
    localStorage.setItem(STORAGE_KEYS.settingsPageTheme, sThemeMode.value)
  } catch {
    // localStorage 不可用时忽略（外壳会退回「跟随系统」）
  }
  // 翻译服务列表（原版「服务列表」页口径）：当前默认服务来自配置。
  currentTranslationService = String(settings.translationService ?? 'bing')
  // 2026-11-27：已隐藏的服务（原版 `translationServices.<id>.visible`）。
  const hidden = settings.hiddenServices
  hiddenServiceIds.clear()
  if (Array.isArray(hidden)) {
    for (const id of hidden) {
      if (typeof id === 'string') hiddenServiceIds.add(id)
    }
  }
  // 2026-12-12（F-363）：服务级「启用富文本翻译」覆盖
  // （原版 `translationServices.<id>.enableRichTranslate`）。
  // ⚠️ 值是**三态对象**（F-363 续）：各键缺省 = 不覆盖。
  for (const key of Object.keys(serviceRichTranslate)) delete serviceRichTranslate[key]
  const richMap = settings.serviceRichTranslate
  if (richMap && typeof richMap === 'object') {
    for (const [id, value] of Object.entries(richMap)) {
      if (!value || typeof value !== 'object') continue
      const override: ServiceRichTranslateOverride = {}
      if (typeof value.enableRichTranslate === 'boolean') {
        override.enableRichTranslate = value.enableRichTranslate
      }
      if (typeof value.dualEnableRichTranslate === 'boolean') {
        override.dualEnableRichTranslate = value.dualEnableRichTranslate
      }
      if (typeof value.translationEnableRichTranslate === 'boolean') {
        override.translationEnableRichTranslate = value.translationEnableRichTranslate
      }
      if (Object.keys(override).length > 0) serviceRichTranslate[id] = override
    }
  }
  // ⚠️ 当前翻译模式（富文本开关按模式分叉 ⇒ 写入时要知道当前模式）。
  currentTranslationMode = settings.translationMode === 'translation' ? 'translation' : 'dual'
  // 先拉 services:list 缓存（同时填下拉与列表），再渲染列表 —— 此前顺序颠倒，
  // renderServiceList 在缓存填充前跑 ⇒ 配置过的服务列表为空（用户反馈 #1）。
  await fillServiceSelect(currentTranslationService)
  // ⚠️ 顺序：悬停 / 划词的**场景服务下拉**要等 `services:list` 缓存就绪
  // （`configuredServices`）⇒ 回填放在 `fillServiceSelect` **之后**。
  fillSelectionSettings(settings)
  fillMouseHoverSettings(settings)
  // v0.0.83：读回**上次会话**的测速结果 ⇒ 页面刷新后绿点/时延仍在。
  await loadServiceTestStates()
  // 2026-11-24（D-028 部分对齐）：服务确定后按该服务重新过滤目标语言下拉。
  fillTargetLanguages(String(settings.targetLanguage ?? 'zh-CN'), currentTranslationService)
  renderServiceList(currentTranslationService)
  // 2026-11-27：场景服务分配面板（网页翻译 / 划词翻译 / 鼠标悬停）。
  renderSceneServices({
    translationService: currentTranslationService,
    selectionTranslationService: String(settings.selectionTranslationService ?? 'inherit'),
    mouseHoverTranslationService: String(settings.mouseHoverTranslationService ?? 'inherit'),
  })
  // 内置提供商覆盖配置同在该对象里（userSettings 为 looseObject，保留未知键）
  const overrides = settings.builtinProviderOverrides
  builtinOverrides =
    overrides && typeof overrides === 'object' ? (overrides as BuiltinOverrides) : {}
  loadingSettings = false
}

async function saveGeneral(): Promise<void> {
  // 原版 `xLe()`：三态拆回 `translationArea` + `preTranslateLimiter`。
  const scopeUpdate = splitTranslationScope(sArea.value)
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
        // 原版 `xLe()`（`entry.js:133198-133213`）：三态拆回两个字段
        //   body      → { translationArea:"body" }
        //   main-side → { translationArea:"main", preTranslateLimiter:{side.enableTranslate:true} }
        //   main      → { translationArea:"main", preTranslateLimiter:{side.enableTranslate:false} }
        translationArea: scopeUpdate.translationArea,
        sameLangCheck: sSameLang.checked,
        // 原版 `YNe()`：同语系背景主题开关写顶层 `sameLangTranslationTheme`。
        sameLangTranslationTheme: sSameLangTheme.checked ? 'background' : 'none',
        // 2026-11-17：主题/字体/启用主题控件**在本卡（#general）**，
        // 但此前由术语库卡的「保存翻译偏好」才落盘 ⇒ 用户点本卡「保存通用设置」
        // 改了主题却不生效。现一并写入，本卡保存即生效（术语卡保存仍幂等写入）。
        generalRule: {
          ...currentGeneralRule,
          // 学习模式（mask）与「译文主题」是同一个字段的两个入口
          // （原版 options_v2/entry.js:134548-134566）⇒ 学习模式优先。
          // ⚠️ 2026-11-29（D-033）：原先还有第三层「启用译文主题」开关
          // （`pThemeEnable`）—— **原版 v1.35.4 modern 页没有这个开关**
          // （grep `options_v2/entry.js` 零命中），关闭主题靠下拉选「无」
          // （`translationTheme.none` = 「无」，`translationThemes` 首项）
          // ⇒ 删掉该开关，主题值直接取下拉。
          translationTheme: sLearningMode.checked ? 'mask' : pTheme.value,
          // ⚠️ **2026-11-28（F-095）**：进阶项并入「基本设置」页后，
          // 它们的 `generalRule` 子字段也必须跟着本卡一起存
          // （原版 v2 逐项即时保存；我们合并成一个保存按钮）。
          ...paragraphMinTextFrom(adMinCount.value),
          isTranslateTitle: adTranslateTitle.checked,
          enableSiteAutoTranslate: adSiteAuto.checked,
          // 原版 `WBe()`：开 = 280 / 关 = 0（entry.js:48193）；
          // 数字框（`QBe()`）可改具体值 ⇒ 开时取数字框的值。
          lineBreakMaxTextCount: (() => {
            const cb = lineBreakControls()
            return cb.toggle?.checked ? Number(cb.count?.value) || 280 : 0
          })(),
          // 原版 `xLe()`：三态里的 `side.enableTranslate` 落在 `preTranslateLimiter`
          // （其余键保持不变 —— 站点规则可能已追加过 `side.selectors`）。
          ...(scopeUpdate.preTranslateLimiter
            ? {
                preTranslateLimiter: {
                  ...((currentGeneralRule.preTranslateLimiter as Record<string, unknown>) ?? {}),
                  ...scopeUpdate.preTranslateLimiter,
                },
              }
            : {}),
        },
        selectTranslationFont: currentFont(),
        // 2026-11-25（F-079）：「自定义颜色和大小」的主题变量表（原版顶层
        // `translationThemePatterns`）。
        translationThemePatterns: themePatterns,
        // 插件外观（原版 `options_v2/entry.js:41290-41322` 写
        // `localStorage["side-panel-theme"]`，取值 auto/light/dark，出厂 auto）。
        // 本项目放用户设置里（settingsPageTheme）⇒ 顺带进导入/导出。
        settingsPageTheme: sThemeMode.value,
        // ⚠️ **2026-11-28（F-095）：原版 v2 没有独立的「进阶设置」路由** ——
        // 进阶项都在「基本设置」页里（`options_v2/entry.js:134474-135000`），
        // 且原版 v2 是**逐项即时保存**（每个控件 onChange 即落盘）。
        // 我们仍用「保存」按钮 ⇒ 但**一个按钮必须存全**：
        // 否则用户改完「高级选项」里的项点了 basic 设置的保存 ⇒ 丢配置。
        // ⇒ 这里把进阶字段并入本卡的保存。
        immediateTranslationTextCount: firstScreenFrom(adBeforeChars.value),
        isShowContextMenu: adContextMenu.checked,
        loadingTheme: pLoading.value,
        tempTranslateDomainMinutes: Number(adTempDomain.value) || 0,
        translationStartMode: adStartMode.checked ? 'immediate' : 'dynamic',
      },
    },
  })
  if (statusEl) statusEl.textContent = response.ok ? t('ui_cdfab96f') : t('ui_e9ddd7c3')
  if (response.ok) {
    // 下拉改了默认服务 ⇒ 同步服务列表的「当前默认」标记（两个入口同一份状态）。
    currentTranslationService = sService.value || 'bing'
    renderServiceList(currentTranslationService)
    // ⚠️ 2026-11-28（F-095）：进阶项并入本卡 ⇒ 保存后同步 `currentGeneralRule`，
    // 否则下一次保存会用**旧的** generalRule 覆盖刚存的进阶字段。
    currentGeneralRule = {
      ...currentGeneralRule,
      ...paragraphMinTextFrom(adMinCount.value),
      isTranslateTitle: adTranslateTitle.checked,
      enableSiteAutoTranslate: adSiteAuto.checked,
      lineBreakMaxTextCount: (() => {
        const cb = lineBreakControls()
        return cb.toggle?.checked ? Number(cb.count?.value) || 280 : 0
      })(),
      translationTheme: sLearningMode.checked ? 'mask' : pTheme.value,
      // 三态里的 side 开关也要留在缓存里，否则下一次保存会用旧值覆盖。
      ...(scopeUpdate.preTranslateLimiter
        ? {
            preTranslateLimiter: {
              ...((currentGeneralRule.preTranslateLimiter as Record<string, unknown>) ?? {}),
              ...scopeUpdate.preTranslateLimiter,
            },
          }
        : {}),
    }
    // 「插件外观」改完**立即生效**（不必刷新）：直接落
    // `html[data-settings-v2-theme]`（原版 `options_v2/entry.js:41290-41322`）。
    // ⚠️ options 页与 modern 外壳是**两个 bundle** ⇒ 这里不 import 外壳的函数，
    // 直接改同一个 DOM 属性（外壳读的就是这个属性）。
    applySettingsPageTheme()
  }
}

/**
 * 把「插件外观」落到 `html[data-settings-v2-theme]`（当前选中的值）。
 *
 * 原版证据：`options_v2/entry.js:41290-41322`（三选一）+ `options-v2.css:1264-1284`
 * （`html[data-settings-v2-theme='dark']` 提供暗色变量）。
 */
function applySettingsPageTheme(): void {
  const preference = sThemeMode.value
  const dark =
    preference === 'dark' ||
    (preference !== 'light' &&
      (window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false))
  document.documentElement.dataset.settingsV2Theme = dark ? 'dark' : 'light'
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
 * **划词翻译**配置控件（v0.0.82）。
 *
 * 对应原版 `generalRule.selectionTranslation`：
 * `enable` / `triggerMode` / `triggerModeForIcon` / `enableWhenSameLanguage`。
 */
const selEnable = el<HTMLInputElement>('sel-enable')
const selTrigger = el<HTMLSelectElement>('sel-trigger')
const selIconMode = el<HTMLSelectElement>('sel-icon-mode')
const selIconModeRow = el<HTMLDivElement>('sel-icon-mode-row')
const selSameLang = el<HTMLSelectElement>('sel-same-lang')
// ⚠️ F-155：原版「原文与目标语言相同时仍翻译」是**开关**（`entry.js:126567-126600`
//   的 `c(wo,{type:'checkbox',role:'switch'})`），不是下拉。
//   `#sel-same-lang` 降级为隐藏载体（配置读写不动）；可见开关写回它。
const selSameLangSwitch = document.getElementById('sel-same-lang-switch') as HTMLInputElement | null
// ⚠️ F-151：原版划词页同样逐控件自动保存，没有保存按钮/状态行 ⇒ 节点已移除。
const selStatus = document.getElementById('sel-status') as HTMLSpanElement | null
/** 划词图标样式（原版 `selectionTranslation.iconStyle`）。 */
const selIconStyle = el<HTMLSelectElement>('sel-icon-style')
/**
 * 自动朗读译文（原版 `selectionTranslation.enableAutoRead`）。
 *
 * ⚠️ 2026-12-05（F-226）：原注释写「本项目未实现 TTS」——**已过时**。
 * 实现走浏览器内置 `SpeechSynthesis`（`src/content/selection/index.ts:405-437`），
 * 不用远端 TTS 服务（SPEC §3.2 排除远端语音；语言/音色可能与原版不同，已登记）。
 */
const selAutoRead = el<HTMLInputElement>('sel-auto-read')
/** 划词翻译的独立服务（原版 `selection-translation.service`）。 */
const selService = el<HTMLSelectElement>('sel-service')

/**
 * **鼠标悬停翻译**配置控件（v0.0.82）。
 *
 * 对应原版 `generalRule.mouseHoverHoldKey` / `generalRule.mouseHoverEffect`。
 */
const mhTrigger = el<HTMLSelectElement>('mh-trigger')
const mhEffect = el<HTMLSelectElement>('mh-effect')
/**
 * 悬停翻译当前是否启用（`mouseHoverHoldKey !== "Off"`）。
 *
 * ⚠️ 2026-12-09（F-345）：**不能用 `mhTrigger.value !== "Off"` 判定**。
 * 原版 `k8e()`（`options_v2.js`）返回：
 *   `activeKey = mouseHoverHoldKey || "Off"`、`enabled = activeKey !== "Off"`、
 *   `displayedKey = enabled ? activeKey : (mouseHoverPreferenceKey || "Ctrl")`
 * ⇒ 禁用时下拉里显示的是**上次记住的键**（默认 Ctrl），而不是 Off。
 * 真机取证：未启用时原版下拉文案为 `+ ⌃ 翻译/还原该段`，我方当时是「不做任何事情」。
 * 因此启用状态单独存这里，`select.value` 只表示「显示中的键」。
 */
let mhHoldKeyEnabled = false
/** 上次记住的触发键（原版 `mouseHoverPreferenceKey`，缺省 Ctrl）。 */
let mhPreferenceKey = 'Ctrl'
/** 一次性显式写入值（关开关时需写 `Off`，但显示仍要回到 preferenceKey）。 */
let mhExplicitPick: string | null = null
/** macOS 下按键符号表（原版 `sVe`：`Ctrl→⌃ / Shift→⇧ / Alt→⌥ / Command→⌘`）。 */
const HOLD_KEY_SYMBOLS: Record<string, string> = { Ctrl: '⌃', Shift: '⇧', Alt: '⌥', Command: '⌘' }
/** 原版 `Kl()`：`navigator.userAgent` 含 `Mac` ⇒ 按键显示符号。 */
function isMacPlatform(): boolean {
  return /Mac/i.test(navigator.userAgent)
}
/** 把「+ Ctrl 翻译/还原该段」之类的文案在 macOS 下换成 `+ ⌃ 翻译/还原该段`（原版 `Lo`）。 */
function formatHoldKeyLabel(label: string): string {
  if (!isMacPlatform()) return label
  return label.replace(/Ctrl|Shift|Alt|Command/g, (m) => HOLD_KEY_SYMBOLS[m] ?? m)
}
/** 同步 `#mh-trigger` 选项文案（macOS 符号）。对已格式化的文本幂等。 */
function formatHoldKeyOptions(): void {
  if (!isMacPlatform()) return
  for (const opt of Array.from(mhTrigger.options)) {
    const formatted = formatHoldKeyLabel(opt.textContent ?? '')
    if (formatted !== opt.textContent) opt.textContent = formatted
  }
}
// ⚠️ F-150：原版悬停页**没有保存按钮/状态行**（逐项自动保存）⇒ 该节点已移除。
const mhStatus = document.getElementById('mh-status') as HTMLSpanElement | null
/** 「启用悬停翻译」开关（原版 `generalRule.mouseHoverEnable`）。 */
/** 鼠标长按延迟（原版 `generalRule.mousePressHoldTranslateDelay`）。 */
const mhDelay = el<HTMLInputElement>('mh-delay')
/** 自定义鼠标悬停快捷键（原版 `generalRule.mouseHoverCustomKey`）。 */
const mhCustomKey = el<HTMLInputElement>('mh-custom-key')
/** 悬停翻译的独立服务（原版 `mouse-hover.translation-service`）。 */
const mhService = el<HTMLSelectElement>('mh-service')
/**
 * 「开启长段落自动换行」（原版 `WBe()`，options/entry.js:48175-48209）。
 *
 * 原版开关写 `generalRule.lineBreakMaxTextCount`：**开 = 280 / 关 = 0**。
 */
/**
 * 「换行后，每句话允许的最大字符数量」（原版 `QBe()`，options/entry.js:48211-48249）。
 *
 * 原版**只在开关打开时**（`ctx.rule.lineBreakMaxTextCount > 0`）才渲染这个数字框。
 */
const adTranslateTitle = el<HTMLInputElement>('ad-translate-title')
const adContextMenu = el<HTMLInputElement>('ad-context-menu')
const adSiteAuto = el<HTMLInputElement>('ad-site-auto')
/**
 * 手动翻译后的站内自动翻译时长（原版 `tempTranslateDomainMinutes`，出厂 0）。
 * 证据：`options_v2/entry.js:134833-134875`。
 */
const adTempDomain = el<HTMLSelectElement>('ad-temp-domain')
/**
 * 进入网页后立即翻译到页面底部（原版 `translationStartMode`，出厂 `dynamic`）。
 * 证据：`options_v2/entry.js:134963-134978`。
 */
const adStartMode = el<HTMLInputElement>('ad-start-mode')

function fillAdvanced(settings: Record<string, unknown>): void {
  const rule =
    settings.generalRule && typeof settings.generalRule === 'object'
      ? (settings.generalRule as Record<string, unknown>)
      : {}
  adMinCount.value = String(rule.paragraphMinTextCount ?? 2)
  adBeforeChars.value = String(settings.immediateTranslationTextCount ?? 4999)
  // 原版 `WBe()`：`checked: ctx.rule.lineBreakMaxTextCount > 0`
  const lineBreakCount = Number(rule.lineBreakMaxTextCount ?? 0)
  {
    const cb = lineBreakControls()
    if (cb.toggle) cb.toggle.checked = lineBreakCount > 0
    if (cb.count) cb.count.value = String(lineBreakCount > 0 ? lineBreakCount : 280)
  }
  // 原版 `QBe()`：数字框只在开关打开时出现（值 = 当前的 lineBreakMaxTextCount）
  syncLineBreakCountRow()
  adTranslateTitle.checked = rule.isTranslateTitle !== false
  adContextMenu.checked = settings.isShowContextMenu !== false
  adSiteAuto.checked = rule.enableSiteAutoTranslate !== false
  // 原版 `options_v2/entry.js:134833-134875`：顶层 `tempTranslateDomainMinutes`
  // （0 / 5 / 10 / 15 / 30 / 60），出厂 0（不限时）。
  adTempDomain.value = String(settings.tempTranslateDomainMinutes ?? 0)
  syncTempDomainOptionLabels()
  // 原版 `options_v2/entry.js:134963-134978`：顶层 `translationStartMode`
  // （`dynamic` / `immediate`），出厂 **`dynamic`**。
  adStartMode.checked = settings.translationStartMode === 'immediate'
}

/**
 * 「手动翻译后的站内自动翻译时长」的**选项文案**。
 *
 * 原版 `options_v2/entry.js:134846-134855`：
 * ```js
 * options: fLe.map((count) => ({
 *   value: String(count),
 *   label: count === 0
 *     ? t_1("settingsV2.common.disabled")
 *     : t_1("settingsV2.webpage.xMinutes", { count }),
 * })),
 * ```
 * ⇒ `0` 显示「**禁用**」，其余显示「**N 分钟**」。
 * 我们此前：`0` 显示「不限时」、其余显示**裸数字**（单位靠行尾的「分钟」提示）
 * ⇒ 与原版不符。
 *
 * ⚠️ 选项文案是**动态**的（「N 分钟」）⇒ 不能写死在 HTML 里，
 *   在每次同步设置时重刷（`options.js` 的 `t()` 用 `{1}` 序号占位符）。
 */
function syncTempDomainOptionLabels(): void {
  for (const option of adTempDomain.options) {
    const count = Number(option.value)
    option.textContent = count === 0 ? t('ui_8b3c7f52') : t('ui_5d2f8a31', String(count))
  }
}

/**
 * 原版 `QBe()` 的显示条件：`ctx.rule.lineBreakMaxTextCount > 0` 才渲染数字框。
 * 开关打开时数字框的默认值 = 280（原版 `WBe()` 的 onChange 写 280）。
 */
/**
 * 原版「阅读方式 = 仅译文」时禁用学习模式与整个 `reading-details` fieldset。
 *
 * 证据：原版 `ILe()`（`options_v2.js`）里
 * ```js
 * A = g || i || p.translationMode !== "dual"      // g=!isReady, i=isSaving
 * c("fieldset", { class:"settings-v2-webpage-reading-details", disabled: A, … })
 * c(tm, { target:"advanced.learning-mode", …, disabled: A, … })
 * ```
 * ⇒ 学习模式开关**与**「原译文排序 / 近似语言译文区分」等子项一起被禁用。
 *
 * 真机取证（原版 Edge v1.35.4）：勾选学习模式 → 切「仅译文」后实测
 * `lmDisabled: true`、`detailsDisabled: true`（切换前都是 `false`）。
 * 我们此前**完全没有这条联动** ⇒ 仅译文模式下仍能点学习模式（F-335）。
 */
function syncReadingModeDisabled(): void {
  resyncReadingDependents()
}

/**
 * 同步「换行后每句最大字符数」行的可见性。
 *
 * ⚠️ 2026-12-08（F-334）：**必须每次按 id 现查**，不能用模块顶层的
 *   `adLineBreakCountRow`。原因：`modernizeRow()` 会**新建**行元素
 *   （`createEl(...)` + 搬子节点），`buildGeneralSections()` 跑完之后
 *   DOM 里的行是新节点，而模块顶层 `el('ad-line-break-count-row')` 抓的是
 *   转换前的旧节点 ⇒ 改旧节点的 `hidden` **不生效**
 *   （真机复现：`change` 已触发、`checked:true`、新行仍 `hidden:true`）。
 *   同理 `adLineBreak` / `adLineBreakCount` 也统一现查，避免同类脱钩。
 */
/**
 * 现查「长段落自动换行」三个控件（`options.js` 顶层变量在 modern 重构后
 * 会指向**脱离文档树的旧节点**，见 `syncLineBreakCountRow()` 的说明）。
 */
function lineBreakControls(): {
  toggle: HTMLInputElement | null
  countRow: HTMLElement | null
  count: HTMLInputElement | null
} {
  return {
    toggle: document.getElementById('ad-line-break') as HTMLInputElement | null,
    countRow: document.getElementById('ad-line-break-count-row'),
    count: document.getElementById('ad-line-break-count') as HTMLInputElement | null,
  }
}

/**
 * 原版 `DK()` 的两个数字设置行 —— 保存语义（`options_v2.js`）。
 *
 * ```js
 * // advanced.paragraph-min-text
 * onSave: M => S(k => ({...k, generalRule: {...k.generalRule,
 *   paragraphMinTextCount: M === 0 ? 1 : M,                       // ← 0 存成 1
 *   paragraphMinWordCount: M === 0 ? 1 : Math.max(2, Math.floor(M / 2)),
 * }}), () => s.setParagraphMinTextCount(M)))
 *
 * // advanced.first-screen-characters
 * onSave: M => S(k => ({...k, immediateTranslationTextCount: M}), ...)
 * ```
 *
 * ⚠️ 我们此前是 `Number(input.value) || 0` —— 空值 / 非法输入**直接存 0**，
 *   而原版**永远不存 0**（最少 1）。这正是用户看到「0 与 100」的原因
 *   （F-339）。同时原版会**联动** `paragraphMinWordCount`，我们完全没写。
 */
function paragraphMinTextFrom(value: string): {
  paragraphMinTextCount: number
  paragraphMinWordCount: number
} {
  const parsed = Number(value)
  const count = Number.isFinite(parsed) ? Math.max(0, Math.trunc(parsed)) : 0
  if (count === 0) return { paragraphMinTextCount: 1, paragraphMinWordCount: 1 }
  return {
    paragraphMinTextCount: count,
    paragraphMinWordCount: Math.max(2, Math.floor(count / 2)),
  }
}

/** 首屏预翻译字符数：原版直接写值（不兜底、不改写）。 */
function firstScreenFrom(value: string): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? Math.max(0, Math.trunc(parsed)) : 0
}

/**
 * 学习模式 ↔ 译文显示样式的**双向联动**（原版 `tm` 组件 + `CK()`）。
 *
 * 证据（原版 `options_v2.js`，`ILe()` 内的学习模式行）：
 * ```js
 * c(tm, {
 *   target: "advanced.learning-mode",
 *   checked: w === "mask",
 *   disabled: A,
 *   onChange: M => {
 *     let k = M ? "mask" : "none"
 *     return S(P => ({...P, translationTheme: k}), () => a(P => CK(P, k)))
 *   }
 * })
 * // 紧随其后的「近似语言译文区分」：
 * c(tm, {
 *   target: "advanced.same-language-style",
 *   disabled: A || w !== "none",   // ← 学习模式开着 ⇒ 禁用
 * })
 * ```
 * 且 `function CK(e,t){ return {...e, translationTheme:t} }` —— 学习模式就是
 * 把 `translationTheme` 写成 `mask` / `none`。
 *
 * **真机取证**（Edge v1.35.4，点开学习模式前后）：
 * | | 学习模式关 | 学习模式开 |
 * |:--|:--|:--|
 * | 译文显示样式下拉的**显示文案** | 默认样式 | **模糊效果（学习模式）** |
 * | `advanced.same-language-style` | 可用 | **禁用** |
 *
 * 我们此前只把 `sLearningMode.checked` 写进配置，**下拉与预览都不动**
 * ⇒ 用户看到「学习模式开了但什么都没变」（F-338）。
 */
function syncLearningModeUi(): void {
  const learning = sLearningMode.checked
  // ① 学习模式 = `translationTheme` 的 `mask`；关闭时回到「非 mask 的当前值」。
  if (learning) {
    if (pTheme.value !== 'mask') pTheme.value = 'mask'
  } else if (pTheme.value === 'mask') {
    // 关闭学习模式 ⇒ 回落「默认样式」（原版写 `none`）。
    pTheme.value = 'none'
  }
  // ② 预览、变量表单、同语系背景开关都要跟着刷（原版 pTheme 的 change 副作用）。
  renderThemeVariableFields()
  updateThemePreview()
  sameLangThemeRow.hidden = pTheme.value !== 'none'
  // ③ 近似语言译文区分：学习模式开着时禁用（原版 `disabled: A || w !== "none"`）。
  const sameLangStyle = document.getElementById(
    'same-language-family-translation-theme',
  ) as HTMLInputElement | null
  if (sameLangStyle) sameLangStyle.disabled = learning
}

/**
 * 构建/重建之后重跑所有「随状态变化」的联动（F-341 / F-342）。
 *
 * ⚠️ `buildGeneralSections()` 每次都会**新建** `fieldset.settings-v2-webpage-reading-details`
 *   与若干行节点（`modernizeRow()` 会 `createEl` 出新元素并搬子节点）。
 *   这些新节点的 `disabled` 只按**构建那一刻**的快照设一次；若此后状态变化
 *   （切「仅译文」、开关学习模式），必须重新同步一遍，否则新节点保持旧值。
 *   这是「React 重渲染」与「命令式 DOM 重建」的等价性缺口。
 */
function resyncReadingDependents(): void {
  const onlyTranslation =
    (document.getElementById('s-mode') as HTMLSelectElement | null)?.value === 'translation'
  const details = document.querySelector<HTMLFieldSetElement>(
    '.settings-v2-webpage-reading-details',
  )
  if (details) details.disabled = onlyTranslation
  const learning = document.getElementById('s-learning-mode') as HTMLInputElement | null
  if (learning) learning.disabled = onlyTranslation
  // 原版 `tm()` 把 `disabled: A` **直接设在 input 上**
  // （`c("input",{type:"checkbox",role:"switch",checked:e.checked,disabled:e.disabled})`），
  // 不只靠 `fieldset[disabled]` 继承 ⇒ 两处都要设，`input.disabled` 才与原版一致。
  // 真机实测原版：切「仅译文」后 `input.disabled === true`。
  const sameLang = document.getElementById(
    'same-language-family-translation-theme',
  ) as HTMLInputElement | null
  // 原版 `disabled: A || w !== "none"`（学习模式开启时也禁用）。
  if (sameLang) {
    const theme = (document.getElementById('p-theme') as HTMLSelectElement | null)?.value
    sameLang.disabled = onlyTranslation || (theme !== 'none' && theme !== '')
  }
}

function syncLineBreakCountRow(): void {
  const toggle = document.getElementById('ad-line-break') as HTMLInputElement | null
  const row = document.getElementById('ad-line-break-count-row')
  const input = document.getElementById('ad-line-break-count') as HTMLInputElement | null
  if (!toggle || !row || !input) return
  const visible = toggle.checked
  row.hidden = !visible
  if (visible && (!input.value || Number(input.value) <= 0)) input.value = '280'
}

// —— 快捷键（原版 options/entry.js:119419 `JF()`）——
//
// 原版 `toggleTranslatePage` 属于 browserManaged（`Wy.js:20-24`）：UI 里 disabled，
// 点击跳 chrome://extensions/shortcuts，**不写配置**。MV3 也没有 `commands.update`
// API，所以本版把 5 条显示成只读的 manifest 默认键，不提供「改了没用」的输入框。

// 原版快捷键页 12 行（`options_v2.js` @4134552-4137200 的 3 个 section）；
// 其中圈选翻译 / 指定翻译服务两组属 SPEC §3.2 排除，未实现。
// ⚠️ 2026-12-12（F-356）：`translateInputBox`（输入框翻译，§3.2）那一行
//   也已删除 ⇒ 本项目现为 **7 行**（原版 12 − 圈选 2 − 指定服务 ? − 输入框 1
//   + 侧边栏 / AI Write 各 1）。
const SHORTCUT_INPUTS: readonly [string, string][] = [
  ['k-toggle-page', 'toggleTranslatePage'],
  ['k-hover-direct', 'toggleMouseHoverTranslateDirectly'],
  ['k-toggle-whole', 'toggleTranslateTheWholePage'],
  ['k-main-page', 'toggleTranslateTheMainPage'],
  ['k-mask', 'toggleTranslationMask'],
  ['k-to-page-end', 'toggleTranslateToThePageEndImmediately'],
  ['k-toggle-only', 'toggleOnlyTransation'],
  // ⚠️ 2026-12-12（F-356）：`k-input-box` / `k-video-sub` 两行已从
  //   `public/options.html` 删除（输入框翻译 / 视频字幕属 SPEC §3.2）⇒
  //   这两个 id 不存在，映射是死代码，删除。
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
  // 原版「悬停翻译」段第一行（`settingsV2.shortcuts.hoverHoldTitle`）展示的是
  // **`mouseHoverHoldKey`** 的值（内容脚本监听的按键，不是 Chrome 命令），
  // `Off` 时显示「不做任何事情」（`mouseHoldKeyOff`）。
  void send<{ value?: { generalRule?: { mouseHoverHoldKey?: string } } }>({
    type: 'config:get',
    payload: {},
  }).then((response) => {
    if (!response.ok) return
    const input = document.getElementById('k-hover-hold') as HTMLInputElement | null
    if (!input) return
    const key = response.data?.value?.generalRule?.mouseHoverHoldKey ?? 'Off'
    input.value = key === 'Off' ? t('ui_ffb2b1da') : key
  })
}

// —— 导入 / 导出 / 重置（原版 options/entry.js:46022 `O_()`）——
//
// 云端同步依赖原版账号体系 ⇒ SPEC §3.2 排除；本地文件导入导出/重置是真实可用的：
// 导出读 chrome.storage.local（**不含凭据与诊断**，SPEC §4.7），
// 导入经 `config:set` 走后台 ConfigStore（不会留下后台缓存与存储不一致），
// 重置走新增的 `config:reset`，由后台用 schema 默认值全量覆盖。

const ieExportTerms = el<HTMLInputElement>('ie-export-terms')
// ⚠️ 原版把文件输入放在 `.settings-v2-form-section` 下、**卡片外面**，
// 且带 `hidden`（`options_v2.js` @4182228）⇒ 行内只有按钮，
// 按钮 `onClick` 走 `r.current?.click()`（@4182765）。
const ieImportFile = el<HTMLInputElement>('ie-import-file')
const ieStatus = el<HTMLParagraphElement>('ie-status')

/**
 * 写状态行。原版是**条件渲染**（`entry.js:119435-119445`）：只有状态文本非空
 * 才渲染那个 `<p class="settings-v2-status">`，否则整行不存在 ⇒ 不多占一个 gap。
 * 常驻节点用 `hidden` 表达同一效果。
 */
function setIeStatus(text: string): void {
  ieStatus.textContent = text
  ieStatus.hidden = text === ''
}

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
  // ⚠️ 原版导出行**没有**任何文本框（`options_v2.js` @4182611：行内只有按钮，
  // 导出走 `Dy.saveAs(...)`）⇒ 不再把文件名写进一个原版没有的输入框。
  setIeStatus(t('ui_c893536c'))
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
    setIeStatus(t('ui_54418891'))
    return
  }
  const response = await send({
    type: 'config:set',
    payload: { patch: payload.config as Record<string, unknown> },
  })
  if (!response.ok) {
    setIeStatus(response.error.message)
    return
  }
  // ⚠️ 2026-12-07（F-314）：此前这里**直接 `storage.local.set(extras)`，零校验** ——
  //   导入一份含畸形 `customProviders` 的文件会把**全部 AI 服务配置覆盖成脏数据**，
  //   下次 `getCustomProviders()` 静默丢弃它们（`parseCustomProviders` 逐条 safeParse，
  //   失败就跳过）⇒ 用户的 provider 列表**全部消失**，UI 上只显示「导入成功」。
  //
  //   实测（真实扩展）：beforeProviders: ["good"] → 导入脏数据后 afterProviders: []。
  //   ⇒ 先用 `parseCustomProviders` 校验，**任何一条不合法就整体拒绝**，
  //     并保持原数据不动（宁可导不进来，也不能把已有的弄丢）。
  const extras: Record<string, unknown> = {}
  if (payload.customProviders !== undefined) {
    const checked = parseCustomProviders(payload.customProviders)
    if (checked.diagnostics.length > 0) {
      // 用固定文案 + 第一条原因（原版 `importExport.partialTerms` 也是这种形态：
      // 「配置已导入，但…：{error}」）。这里**不**用 `ui_24254ee9`
      // （那是「配置读取异常」），单独说明是导入的自定义提供商不合法。
      setIeStatus(`${t('ui_54418891')}（自定义提供商：${checked.diagnostics[0]?.message ?? ''}）`)
      return
    }
    extras[STORAGE_KEYS.customProviders] = checked.providers
  }
  // ⚠️ 2026-12-07（F-315）：与 `customProviders` 同理 —— 导入的 `aiCommonSettings`
  //   此前**零校验**直接写。虽然 `getAiSettings()` 有 `safeParse` 兜底
  //   （坏数据只会让 AI 设置回出厂值，不丢其他数据），但**写路径就该严格**：
  //   校验失败的条目不该进 storage，否则会在下一次读取时静默降级。
  if (payload.aiCommonSettings !== undefined) {
    const checked = aiCommonSettingsSchema.safeParse(payload.aiCommonSettings)
    if (!checked.success) {
      setIeStatus(`${t('ui_54418891')}（AI 通用设置：${checked.error.issues[0]?.message ?? ''}）`)
      return
    }
    extras[STORAGE_KEYS.aiCommonSettings] = checked.data
  }
  if (Object.keys(extras).length > 0) await chrome.storage.local.set(extras)
  setIeStatus(t('ui_425516b3'))
  await loadGeneral()
}

async function resetConfig(): Promise<void> {
  // 原版 `settingsV2.importExport.resetConfirm`（真机取证：两键对话框）。
  // F-333：此前文案是自创的「确定重置全部设置吗？此操作不可撤销」。
  if (!(await confirmDialog(t('ui_dc9e7309'), t('ui_f526c899'), t('ui_3c9e1f58')))) return
  const response = await send({ type: 'config:reset', payload: {} })
  setIeStatus(response.ok ? t('ui_0d63452d') : t('ui_e9ddd7c3'))
  if (!response.ok) return
  /*
   * ⚠️ 2026-12-08（F-343）：点「确定」后**整页先灰一下再恢复**。
   *
   * 真机取证（CDP `Page.startScreencast`，`options.html#import-export`）：
   *   f000-f008 确认框遮罩渐显 → **f009-f012 整屏单色 #33333d 占 91%**
   *   → f013 恢复。同时 `PerformanceObserver('longtask')` 测到
   *   **一个 89ms 的同步长任务**。
   *
   * 原因：`confirmDialog()` 的 `dialog.close()` 与随后的 `loadGeneral()`
   * （重新拉语言表、重建服务列表、重填全部控件）落在**同一帧**里。
   * 遮罩已关但新一帧还没画出来 ⇒ 合成器继续显示上一帧（含遮罩）
   * ⇒ 用户看到「灰屏」。
   *
   * 原版的做法（`options_v2.js` 的 `De`）：
   * ```js
   * await tS()                    // 重置存储
   * let re = await At()           // 读回
   * await e.saveSettings(re,{replace:true,syncToRemote:false})
   * await e.refreshShell()        // ← **只刷外壳**，内容页已有数据
   * await W()                     // 更新状态文案
   * ```
   * `refreshShell()` 不会把整页拆掉重建，所以没有空白帧。
   *
   * 我们无法省掉 `loadGeneral()`（它承担语言表 / 服务列表等真实刷新），
   * 但可以**先让遮罩那一帧画出去**再跑重活：
   * 用两次 `requestAnimationFrame` 等到「遮罩已关闭」的画面真正上屏。
   * 实测长任务仍存在（89ms），但它落在**内容已可见**的帧之后 ⇒ 不再有灰屏。
   */
  /*
   * 让「遮罩已关闭」的那一帧**真正上屏之后再**跑重活。
   *
   * 实测（rAF 探针，175 帧逐帧记录中心点最上层元素）：
   *   `settings-v2-confirm-dialog-backdrop` → `settings-v2-basic-page`，
   *   **中间没有任何过渡帧** —— 说明 DOM 层没有空白态；
   *   用户看到的「灰一下」是**合成器在 89ms 长任务期间重复呈献遮罩帧**。
   *
   * 所以关键是：把长任务推迟到「无遮罩画面已经提交」之后。
   * rAF 只是「下一帧开始」，回调仍会与该帧的绘制同批执行；
   * 必须再加一次宏任务 + 一个真实的时间片，让合成器完成提交。
   */
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      // 第一个 rAF 之后遮罩帧已进入绘制队列
      setTimeout(resolve, 34) // 等约两帧（60Hz）的提交窗口
    })
  })
  await loadGeneral()
}

// —— 导入/导出「历史与高级」（原版 `entry.js:119576-119600`）——
//
// 原版两个抽屉：`settings-v2-import-export-history-drawer`（本地配置历史）
// 与 `settings-v2-import-export-preview-drawer`（当前配置预览）。
//
// 本项目 4 段里没有「术语库冲突记录」（需冲突快照子系统），
// 也没有 Google Drive 段（需 OAuth）—— 均按「不摆空壳」不渲染。

/** 打开/关闭一个抽屉（原版这两个弹层同样走 `Kn`：遮罩 / Esc / 关闭按钮都关）。 */
function bindDrawer(openId: string, drawerId: string): void {
  const open = document.getElementById(openId)
  const drawer = document.getElementById(drawerId) as HTMLElement | null
  if (!open || !drawer) return
  const setOpen = (on: boolean): void => {
    if (on === !drawer.hidden) return
    open.setAttribute('aria-expanded', String(on))
    if (on) {
      openDrawerShell(drawer)
      drawer.querySelector<HTMLElement>('.settings-v2-drawer-close')?.focus()
    } else {
      closeDrawerShell(drawer, () => {
        drawer.hidden = true
      })
    }
  }
  open.addEventListener('click', () => setOpen(true))
  for (const closer of drawer.querySelectorAll('[data-ie-close]')) {
    closer.addEventListener('click', () => setOpen(false))
  }
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !drawer.hidden) setOpen(false)
  })
}

/** 渲染本地配置历史列表。 */
async function renderHistoryList(): Promise<void> {
  const box = document.getElementById('ie-history-list')
  if (!box) return
  const response = await send<{ entries: ConfigHistoryEntry[] }>({
    type: 'config-history:list',
    payload: {},
  })
  if (!response.ok) {
    box.textContent = t('ui_e9ddd7c3')
    return
  }
  const entries = response.data.entries
  box.replaceChildren()
  if (entries.length === 0) {
    const p = document.createElement('p')
    p.className = 'settings-v2-import-export-note'
    p.textContent = t('ui_bee8e32f')
    box.appendChild(p)
    return
  }
  for (const entry of entries) {
    const row = document.createElement('div')
    row.className = 'settings-v2-form-row'
    const copy = document.createElement('span')
    copy.className = 'settings-v2-form-copy'
    const strong = document.createElement('strong')
    strong.textContent = new Date(entry.createdAt).toLocaleString()
    const small = document.createElement('small')
    small.textContent = t(HISTORY_REASON_KEY[entry.reason])
    copy.append(strong, small)
    const restore = document.createElement('button')
    restore.type = 'button'
    restore.className = 'settings-v2-form-action'
    restore.textContent = t('ui_79748ca1')
    restore.addEventListener('click', () => {
      if (!window.confirm(t('ui_322ddbf5'))) return
      void (async () => {
        const restored = await send({
          type: 'config-history:restore',
          payload: { id: entry.id },
        })
        setIeStatus(restored.ok ? t('ui_850c6f9f') : restored.error.message)
        if (restored.ok) {
          await loadGeneral()
          await renderHistoryList()
        }
      })()
    })
    const del = document.createElement('button')
    del.type = 'button'
    del.className = 'settings-v2-form-action'
    del.textContent = t('ui_3755f56f')
    del.addEventListener('click', () => {
      if (!window.confirm(t('ui_7ff71fd8'))) return
      void (async () => {
        await send({ type: 'config-history:delete', payload: { id: entry.id } })
        await renderHistoryList()
      })()
    })
    row.append(copy, restore, del)
    box.appendChild(row)
  }
}

/** 渲染「当前配置预览」：把合并后的实际配置直接读出来（脱敏）。 */
async function renderConfigPreview(): Promise<void> {
  const body = document.getElementById('ie-preview-body')
  if (!body) return
  const response = await send<{ value: unknown }>({ type: 'config:get', payload: {} })
  body.textContent = response.ok
    ? JSON.stringify(redactSecrets(response.data.value), null, 2)
    : response.error.message
}

/** 去掉 API Key / Token / 密码等敏感字段（原版 `> secretsDefault` 文案）。 */
function redactSecrets(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactSecrets)
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [key, inner] of Object.entries(value as Record<string, unknown>)) {
      out[key] = SECRET_KEY_RE.test(key) ? '[已隐藏]' : redactSecrets(inner)
    }
    return out
  }
  return value
}

const SECRET_KEY_RE = /apikey|api_key|token|secret|password/i
const HISTORY_REASON_KEY: Record<ConfigHistoryEntry['reason'], string> = {
  reset: 'ui_5999aadf',
  import: 'ui_4870aa96',
  restore: 'ui_215b8cbe',
}

// —— 关于（原版 options/entry.js:47134 `F_()`）——
//
// 只显示真实数据：manifest 版本 + 后台内置规则条数。
//
// ⚠️ 2026-12-02（F-127）：原注释写「缓存开关 / 清除缓存依赖本地缓存子系统，
//   本版没有」—— **这是错的**。缓存后端一直在：`cache:clear` 消息
//   （`src/background/index.ts`）与出厂 `cache.enabled = true`
//   （`user-settings.ts:1402` 的 `cache` schema，注释即原版 `config.cache`）。
//   所以「缓存与隐私」卡里的开关与清除按钮是**真实可用**的，不是空壳。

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
  // 原版 `settingsV2.about.cacheSize`「缓存大小：」+ 真实字节数
  // （`entry.js:120197-120204`；数值来自 `FB()` 即缓存占用查询，
  //  对应我方 `cache:size` 消息）。原版显示 `0 B` / `3.3 KB` 这种单位缩写。
  const size = document.getElementById('ab-cache-size')
  if (size) {
    void send<{ bytes: number }>({ type: 'cache:size', payload: {} }).then((response) => {
      size.textContent = response.ok ? formatBytes(response.data.bytes) : '—'
    })
  }
}

/** 字节数 → 原版那样的 `0 B` / `3.3 KB` / `1.2 MB`（十进制，非 1024 进制）。 */
function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  let value = bytes
  let unit = 0
  while (value >= 1000 && unit < units.length - 1) {
    value /= 1000
    unit += 1
  }
  const text = unit === 0 ? String(Math.round(value)) : value.toFixed(1)
  return `${text} ${units[unit]}`
}

/**
 * 「缓存与隐私」卡的开关与清除按钮（原版 `settingsV2.about.cachePrivacy`）。
 *
 * 配置：`config:set` 的 `cache.enabled`（出厂 true）；清除走 `cache:clear`
 * （与「基本设置」维护条里的那个按钮**同一条消息链**，行为一致）。
 */
function bindAboutCache(): void {
  const status = document.getElementById('ab-cache-status')
  // ⚠️ **必须用事件委托**。`options.js` 先于 `options-modern-shell.js` 执行
  //   （两个独立 bundle，脚本顺序见 `public/options.html`），而
  //   `groupSectionCards()` 会把 `about` 分区的行**搬进新的卡片容器** ⇒
  //   直接 `getElementById` 绑在旧节点上的监听随旧节点一起失效
  //   （实测：开关点了不持久化、清除按钮无回显）。
  let currentCache: Record<string, unknown> = {}
  // 全局总开关（原版 `config.enabled`，`options_v2/entry.js:120098-120101` 在
  // 「关于 › 运行提醒」第一行）。关掉后内容脚本不再初始化翻译
  // （`entry.js:110770`），与「禁用的网站」同类但作用全站。
  // 「关于 › 运行提醒」三个顶层布尔开关：`enabled` / `isEnableGuideTips` /
  // `isEnableNotification`。原版 `options_v2/entry.js:120096-120124` 的 `U`
  // 数组对三者**只做同一件事**——`saveSettings({ [key]: checked })`
  // （`:120052-120066` 的 `N()`），所以这里也共用一条通道。
  const ABOUT_TOP_LEVEL_SWITCHES: Record<string, string> = {
    'ab-enabled': 'enabled',
    'ab-guide-tips': 'isEnableGuideTips',
    'ab-notification': 'isEnableNotification',
    'ab-telemetry': 'telemetry',
  }
  document.addEventListener('change', (event) => {
    const target = event.target
    if (!(target instanceof HTMLInputElement)) return
    const key = ABOUT_TOP_LEVEL_SWITCHES[target.id]
    if (!key) return
    void (async () => {
      const response = await send({
        type: 'config:set',
        payload: { patch: { [key]: target.checked } },
      })
      if (response.ok) {
        if (status) {
          status.textContent = ''
          status.classList.remove('error')
        }
        return
      }
      if (status) {
        status.textContent = t('ui_e9ddd7c3')
        status.classList.add('error')
      }
    })()
  })
  document.addEventListener('change', (event) => {
    const target = event.target
    if (!(target instanceof HTMLInputElement) || target.id !== 'ab-cache-enabled') return
    void (async () => {
      const response = await send({
        type: 'config:set',
        payload: { patch: { cache: { ...currentCache, enabled: target.checked } } },
      })
      if (response.ok) {
        currentCache = { ...currentCache, enabled: target.checked }
        if (status) {
          status.textContent = ''
          status.classList.remove('error')
        }
        return
      }
      if (status) {
        status.textContent = t('ui_e9ddd7c3')
        status.classList.add('error')
      }
    })()
  })
  document.addEventListener('click', (event) => {
    const target = event.target
    if (!(target instanceof HTMLElement) || target.id !== 'ab-cache-clear') return
    void (async () => {
      // 同一条确认链路（原版「关于」页与「基本设置」维护条共用 `cleanCacheConfirm`）。
      const ok = await confirmDialog(t('ui_05a0cf08'), t('ui_f526c899'), t('ui_3c9e1f58'))
      if (!ok) return
      const response = await send({ type: 'cache:clear', payload: {} })
      if (!status) return
      status.textContent = response.ok ? t('ui_3f0a7ade') : t('ui_e9ddd7c3')
      status.classList.toggle('error', !response.ok)
    })()
  })
  // 初始勾选状态：`config:get` 返回 `{ value: <settings> }`（不是 `{ config }`）。
  const syncToggle = (): void => {
    const master = document.getElementById('ab-enabled') as HTMLInputElement | null
    const toggle = document.getElementById('ab-cache-enabled') as HTMLInputElement | null
    if (!master || !toggle) return
    // ⚠️ 消息**必须带 `payload`**：协议对 `config:get` 要求 payload 存在，
    //   缺了会返回 `invalid_message`（实测），开关就永远读不到真实状态。
    void send<{ value?: Record<string, unknown> }>({
      type: 'config:get',
      payload: {},
    }).then((response) => {
      if (!response.ok) return
      const value = response.data?.value ?? {}
      currentCache = (value.cache as Record<string, unknown> | undefined) ?? {}
      toggle.checked = currentCache.enabled !== false
      // 四个顶层布尔开关（原版均 `?? false`，见 `entry.js:120100-120113`；
      // 出厂值 `default_config.json` 全为 `true`）。
      for (const [id, key] of Object.entries(ABOUT_TOP_LEVEL_SWITCHES)) {
        const input = document.getElementById(id) as HTMLInputElement | null
        if (input) input.checked = value[key] !== false
      }
      master.checked = value.enabled !== false
    })
  }
  syncToggle()
  // 外壳分组完成后行会被重建 ⇒ 再同步一次（`buildShell` 派发该事件）。
  document.addEventListener('imt-refresh-conditional-rows', syncToggle)
  document.addEventListener('settings-v2-card-grouped', syncToggle)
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
const pFontList = el<HTMLDivElement>('p-font-list')
const pFontAddTrigger = el<HTMLButtonElement>('p-font-add-trigger')
const pFontAdd = el<HTMLButtonElement>('p-font-add')
const pFontCustomRow = el<HTMLDivElement>('p-font-custom-row')
const pFontCustomInput = el<HTMLInputElement>('p-font-custom-input')
const pFontError = el<HTMLDivElement>('p-font-error')
const pThemeVars = el<HTMLDivElement>('p-theme-vars')
const pThemeVarsReset = el<HTMLButtonElement>('p-theme-vars-reset')
const pThemeAll = el<HTMLDivElement>('p-theme-all')
const pLoading = el<HTMLSelectElement>('p-loading')
/**
 * 「译文样式」卡的三个弹出层（原版 `kLe()` 的 `actions`：`mv` popover × 2
 * + 「更多译文样式」抽屉，`options_v2/entry.js:133990-134070`）。
 *
 * ⚠️ 2026-11-29（D-033）：原先这三块是竖排 `<details>` 折叠，
 * 原版是**底部横排按钮 + 浮层** ⇒ 折叠体改成浮层，id 保留。
 */
const stylePopovers = {
  appearance: el<HTMLElement>('p-theme-vars-details'),
  font: el<HTMLElement>('p-font-details'),
  all: el<HTMLElement>('p-theme-all-details'),
}
const pTermsEnable = el<HTMLInputElement>('p-terms-enable')
const pTermsSelf = el<HTMLInputElement>('p-terms-self')
const pTerms = el<HTMLTableSectionElement>('p-terms')
const pPairs = el<HTMLTextAreaElement>('p-pairs')
// ⚠️ v0.0.158：原版 v2 的「高级选项」段**没有**「查询当前页面命中的规则」
//（那是本项目自加的诊断工具，`grep -rn p-rule-query recovery-v1.35.4-unpack/` 零命中）
// ⇒ 按「复刻原版，除非明确变更」移除该行。两个容器随之不存在，
// 必须用 `getElementById`（`el()` 找不到会抛错并**中断整个 init**）。
const pRuleInfo = document.getElementById('p-rule-info') as HTMLSpanElement | null
const pRuleList = document.getElementById('p-rule-list') as HTMLDivElement | null
// v0.0.149：原版术语库页没有「保存翻译偏好」条，`p-status` 也随之移除
// ⇒ 必须用 `getElementById`（`el()` 找不到会抛错并中断整个 `init()`）。
const pStatus = document.getElementById('p-status') as HTMLSpanElement | null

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
  // ⚠️ 2026-11-29（D-033）：「启用译文主题」开关已删（原版 modern 页没有），
  // 主题是否生效**只**由下拉值决定（`none` = 不加主题类）。
  const enabled = Boolean(theme) && theme !== 'none'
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
  // ⚠️ 2026-12-02：结构逐项照抄原版 `XSt()`（`options_v2/entry.js:133891-133940`）+ `ELe(compact)`：
  //   fieldset.settings-v2-translation-style-list      （flex column; gap:24px）
  //     label.settings-v2-translation-style-option[.is-selected]   （display:block）
  //       span.settings-v2-translation-style-option-heading          （flex; gap:10px）
  //         input[type=radio][name=translation-theme-drawer]         （16×16; accent #ea4c89）
  //         strong                                                   （14px/21px; 500）
  //       例文本块（原版是 iframe.settings-v2-theme-preview-frame.is-compact，
  //                见 `options-v2.css:681`：display:block; width:100%; min-height:60px，实测 544×81）
  // CSS 见 `options-v2-webpage.css:445-491`。
  const list = document.createElement('fieldset')
  list.className = 'settings-v2-translation-style-list'
  for (const theme of TRANSLATION_THEMES) {
    const row = document.createElement('label')
    row.className = 'settings-v2-translation-style-option'
    if (theme === pTheme.value) row.classList.add('is-selected')

    const heading = document.createElement('span')
    heading.className = 'settings-v2-translation-style-option-heading'
    const radio = document.createElement('input')
    radio.type = 'radio'
    radio.name = 'translation-theme-drawer'
    radio.value = theme
    radio.checked = theme === pTheme.value
    radio.dataset.theme = theme
    radio.addEventListener('change', () => {
      if (!radio.checked) return
      pTheme.value = theme
      pTheme.dispatchEvent(new Event('change'))
    })
    const name = document.createElement('strong')
    name.textContent = themeLabel(theme)
    heading.append(radio, name)

    // 示例文本：原版用 iframe 隔离样式，我方直接借 `inject.css` 的主题类
    // （等价的可观察结果，且避免 24 个 iframe 的开销）。
    const preview = document.createElement('div')
    preview.className = 'settings-v2-theme-preview-frame is-compact'
    preview.dataset.preview = 'themes-compact'
    const outer = document.createElement('font')
    outer.className = themeOuterClasses(theme).join(' ')
    const inner = document.createElement('font')
    inner.className = themeInnerClasses(theme).join(' ')
    inner.textContent = sample
    outer.append(inner)
    preview.append(outer)

    row.append(heading, preview)
    list.append(row)
  }
  pThemeAll.append(list)
}

/** 让「预览全部样式」里的 radio 与当前主题保持一致。 */
function syncThemeAllRadios(): void {
  const radios = pThemeAll.querySelectorAll<HTMLInputElement>(
    'input[type="radio"][name="translation-theme-drawer"]',
  )
  for (const radio of radios) {
    radio.checked = radio.value === pTheme.value
    radio
      .closest('.settings-v2-translation-style-option')
      ?.classList.toggle('is-selected', radio.checked)
  }
}

// ---------------------------------------------------------------------------
// 「设置字体」（原版 `options/entry.js:37778` `qNe({config})` + `:37785` `WNe({config,isOpen})`）
// ---------------------------------------------------------------------------

/** 原版字体支持性判定的样本文字：`t("sampleTargetText").charAt(0) + "a"`（:37789）。 */
const FONT_SAMPLE = '长a'

/** 当前字体清单（已按本机安装情况过滤；由 `renderFontList()` 渲染成原版列表）。 */
let fontItems: LanguagePickerItem[] = []

/** 当前生效的字体名（空串 = 跟随网页字体）。 */
function currentFont(): string {
  return pFont.value.trim()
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
  // 原版 `defaultLabel: t_1("settingsV2.webpage.defaultFont")` = 「默认字体」
  // （`options_v2/entry.js:134036`），不是 `translationTheme.none` 的「无」。
  if (supported.length) items.unshift({ value: '', label: t('ui_622e51a5') })
  return items
}

/**
 * 渲染原版的字体**选项列表**（`nL()`，`options_v2/entry.js:133630-133690`）。
 *
 * ```js
 * c("div", { class: "settings-v2-style-font-list", children: [
 *   c("div", { role: "listbox", "aria-label": label, "aria-busy": T }),
 *   L.map(... => c("div", { class: "settings-v2-style-font-row" }, [
 *     c("button", { role: "option", "aria-selected": currentFont === I,
 *                   class: currentFont === I ? "is-selected" : "" }, label),
 *     …自定义字体还有删除按钮… ]))
 * ]})
 * ```
 * 顺序：自定义字体（去掉默认值）→ 默认值 → 出厂清单（`:133608-133612`）。
 */
function renderFontList(): void {
  const listbox = pFontList.querySelector<HTMLElement>('[role="listbox"]')
  if (!listbox) return
  const current = pFont.value.trim()
  listbox.replaceChildren()
  for (const item of fontItems) {
    const row = document.createElement('div')
    row.className = 'settings-v2-style-font-row'
    row.setAttribute('role', 'presentation')
    const option = document.createElement('button')
    option.type = 'button'
    option.setAttribute('role', 'option')
    option.setAttribute('aria-selected', String(item.value === current))
    if (item.value === current) option.classList.add('is-selected')
    option.textContent = item.label
    option.addEventListener('click', () => {
      pFont.value = item.value
      if (pStatus?.textContent === t('ui_e3d17c6c')) pStatus.textContent = ''
      updateThemePreview()
      renderFontList()
      void saveGeneral()
    })
    row.appendChild(option)
    listbox.appendChild(row)
  }
}

/**
 * 字体变更（原版 `WNe()` 的 `d(selectTranslationFont)`）。
 *
 * 原版：字体不受支持时弹 `translationFont.notSupportErrorMessage` 提示，
 * **但仍然生效**（`jm()` 只提示不阻断）⇒ 用状态行提示（无 toast 组件）。
 */
function onFontChanged(font: string): void {
  if (font !== '' && !isFontSupported(font, FONT_SAMPLE)) {
    if (pStatus) pStatus.textContent = t('ui_e3d17c6c')
  }
  updateThemePreview()
  void saveGeneral()
}

/** 构建 / 回填字体列表（设置页载入时调用）。 */
function setupFontPicker(settings: {
  translationFonts?: string[]
  selectTranslationFont?: string
}): void {
  const fonts = Array.isArray(settings.translationFonts) ? settings.translationFonts : []
  fontItems = buildFontItems(fonts)
  const current = String(settings.selectTranslationFont ?? '').trim()
  pFont.value = current
  renderFontList()
}

/** 「+ 自定义字体」/「添加」两个按钮（原版 `nL()` 的 footer，`:133680-133730`）。 */
function bindFontFooter(): void {
  pFontAddTrigger.addEventListener('click', () => {
    pFontCustomRow.hidden = false
    pFontAddTrigger.hidden = true
    pFontCustomInput.value = ''
    pFontCustomInput.focus()
  })
  const add = (): void => {
    const name = pFontCustomInput.value.trim()
    if (!name) return
    if (!isFontSupported(name, FONT_SAMPLE)) {
      // 原版 `xC(I, p)` 失败时 `rn(notSupportErrorMessage)` 并**中止**（`:133602-133606`）。
      pFontError.hidden = false
      pFontError.textContent = t('ui_e3d17c6c')
      return
    }
    pFontError.hidden = true
    if (!fontItems.some((item) => item.value === name)) {
      fontItems.push({ value: name, label: fontDisplayName(name, optionsInterfaceLanguage()) })
    }
    pFont.value = name
    pFontCustomRow.hidden = true
    pFontAddTrigger.hidden = false
    renderFontList()
    void saveGeneral()
  }
  pFontAdd.addEventListener('click', add)
  pFontCustomInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.isComposing) {
      event.preventDefault()
      add()
    }
  })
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

/**
 * 渲染「颜色和字号」的字段组。
 *
 * 原版 `ext({theme, pattern, disabled, onChange, onReset})`
 * （`options_v2/entry.js:134075-134188`）的**确切顺序**是：
 *   1. `textColor`（`MLe`，占位「默认与原文相同」、fallback `#333333`）
 *   2. `(themeOptions[theme] || [])` 里当前主题的专属字段
 *   3. `[['weight','400'], ['spacingScale','1'], ['zoom','100']]` 三项数字
 *   4. `italics`（switch）
 *   5. 重置链接（`settingsV2.subtitle.resetStyle`）
 *
 * 每行的类名是 `label.settings-v2-style-popover-row`，颜色类字段的控件包在
 * `span.settings-v2-style-color-control`（CSS 见原版
 * `styles/options-v2-webpage.css:297-373`：行 `space-between` + `gap:16px` +
 * 14px/21px；`input` 宽 **200** 高 **40**；取色器 40×40 圆角 8）。
 */
function renderThemeVariableFields(): void {
  const theme = pTheme.value
  const pattern = themePatterns[theme] ?? {}
  pThemeVars.textContent = ''

  // 1. 文字颜色（原版第一项，先于主题专属字段）
  pThemeVars.appendChild(
    renderThemeVariableField(theme, { name: 'textColor', type: 'color' }, pattern),
  )

  // 2. 主题专属字段
  for (const descriptor of themeVariables(theme)) {
    if (descriptor.name === 'textColor' || descriptor.name === 'weight') continue
    if (descriptor.name === 'spacingScale' || descriptor.name === 'zoom') continue
    if (descriptor.name === 'italics') continue
    pThemeVars.appendChild(renderThemeVariableField(theme, descriptor, pattern))
  }

  // 3. weight / spacingScale / zoom（原版写死的三项，顺序照抄）
  for (const name of ['weight', 'spacingScale', 'zoom'] as const) {
    const descriptor = themeVariables(theme).find((d) => d.name === name)
    if (descriptor) pThemeVars.appendChild(renderThemeVariableField(theme, descriptor, pattern))
  }

  // 4. 设置为斜体（switch）
  const italics = themeVariables(theme).find((d) => d.name === 'italics')
  if (italics) pThemeVars.appendChild(renderThemeVariableField(theme, italics, pattern))
}

/**
 * 渲染单个变量字段（原版 `Ur()` 的 color / number / boolean 三种形态）。
 *
 * 三种形态的行结构完全一致：`label.settings-v2-style-popover-row` >
 * `span`（标签）+ 控件。原版没有给 number 标签补冒号，也不是右对齐 ——
 * 那是本项目的自造样式（`theme-var-row`），v0.0.125 起按原版对齐。
 */
function renderThemeVariableField(
  theme: string,
  descriptor: ThemeVariableDescriptor,
  pattern: Record<string, unknown>,
): HTMLElement {
  const row = document.createElement('label')
  row.className = 'settings-v2-style-popover-row'
  const label = document.createElement('span')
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
    // 原版 `MLe`：`span.settings-v2-style-color-control` 内是 text + color 两个 input。
    const control = document.createElement('span')
    control.className = 'settings-v2-style-color-control'

    const text = document.createElement('input')
    text.type = 'text'
    text.value = String(value ?? '')
    // 原版 `MLe`：`placeholder` 由调用方传入 —— textColor 是「默认与原文相同」，
    // 主题专属颜色字段是 `#FFFFFF`（:134098 / :134110）。
    text.placeholder = descriptor.name === 'textColor' ? t('ui_b3569787') : '#FFFFFF'
    text.addEventListener('input', () => setThemeVariable(theme, descriptor.name, text.value))

    const picker = document.createElement('input')
    picker.type = 'color'
    picker.setAttribute('aria-label', label.textContent ?? '')
    // 原版 `MLe`：`a = /^#[0-9a-f]{6}$/i.test(value) ? value : fallback`，
    // textColor 的 fallback 是 `#333333`（:134095-134099）。
    const fallback =
      descriptor.name === 'textColor'
        ? '#333333'
        : themeCssDefault(theme, descriptor.name) || '#FFFFFF'
    picker.value = /^#[0-9a-f]{6}$/i.test(String(value ?? '')) ? String(value) : fallback
    picker.addEventListener('input', () =>
      setThemeVariable(theme, descriptor.name, picker.value.toUpperCase()),
    )

    control.append(text, picker)
    row.appendChild(control)
    return row
  }

  if (descriptor.type === 'number') {
    const input = document.createElement('input')
    input.type = 'number'
    if (descriptor.min !== undefined) input.min = String(descriptor.min)
    if (descriptor.max !== undefined) input.max = String(descriptor.max)
    input.step = descriptor.name === 'spacingScale' ? '0.1' : '1'
    // 原版：`String(pattern[s] ?? s.default ?? "")`，但 weight/spacingScale/zoom
    // 走单独那组、用 `pattern[s] || "<出厂值>"`（:134076-134089）。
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
  if (response.ok && pStatus) pStatus.textContent = t('ui_cdfab96f')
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
  // ⚠️ 2026-11-29（D-033）：「启用译文主题」开关已删（原版 modern 页没有），
  // 主题回填只剩这一条规则（用户先选了主题、后收到配置 ⇒ 不覆盖用户选择）。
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
  // 原版语义是 `!== false`（出厂 true），不是 `=== true`。
  const extraction = document.getElementById('p-terms-extraction') as HTMLInputElement | null
  if (extraction) extraction.checked = settings.enableArticleTerminology !== false
  const extractionResults = document.getElementById(
    'p-terms-extraction-results',
  ) as HTMLInputElement | null
  if (extractionResults) {
    extractionResults.checked = settings.showArticleTerminologyExtractionResults !== false
  }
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
  const extractionToggle = document.getElementById('p-terms-extraction') as HTMLInputElement | null
  const extractionResultsToggle = document.getElementById(
    'p-terms-extraction-results',
  ) as HTMLInputElement | null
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
          // ⚠️ 2026-11-29（D-033）：「启用译文主题」开关已删 ⇒ 主题值直接取下拉。
          translationTheme: pTheme.value,
          glossaries: terms,
        },
        glossaries: terms,
        selectTranslationFont: currentFont(),
        translationThemePatterns: themePatterns,
        loadingTheme: pLoading.value,
        enableMachineTranslateTerms: pTermsEnable.checked,
        termsDomainWithSelf: pTermsSelf.checked,
        // 原版 `content_main/entry.js:23977-23978` 的两个字段
        // （`!== false` 语义 ⇒ 出厂 true）。
        enableArticleTerminology: extractionToggle?.checked ?? true,
        showArticleTerminologyExtractionResults: extractionResultsToggle?.checked ?? true,
        translationLanguagePairs: pairs,
      },
    },
  })
  if (pStatus) pStatus.textContent = response.ok ? t('ui_cdfab96f') : t('ui_e9ddd7c3')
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
  if (!pRuleList) return
  pRuleList.textContent = ''
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  const url = tab?.url ?? ''
  const response = await send<{
    ruleIds: string[]
    total: number
    matched: { id: string; matches: string[] }[]
  }>({ type: 'rule:match', payload: { url } })
  if (!response.ok) {
    pRuleList.textContent = t('ui_e9ddd7c3')
    return
  }
  const { total, matched } = response.data
  if (pRuleInfo) pRuleInfo.textContent = t('ui_dedb95fc', total)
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
    cError.textContent = t('ui_e9ddd7c3')
    return
  }
  // 防御式读取：后台异常返回（缺字段）时不能崩掉整个设置页
  // （2026-11-13 用户验收发现：字段缺失 ⇒ `undefined.length` ⇒ 页面全白）。
  customProviders = Array.isArray(response.data.providers) ? response.data.providers : []
  credentialIds = Array.isArray(response.data.credentialIds) ? response.data.credentialIds : []
  renderAiCustomExperts() // 「AI 专家」分区的自定义专家卡片同步更新
}

/** `loadGeneral()` 回填期间为 true ⇒ 程序派发的 change 不得触发保存（F-260）。 */
let loadingSettings = false

function bindEvents(): void {
  // ── 三个 legacy `<select>` 的 change → 保存（v0.0.163）──
  // ⚠️ 真 BUG：现代外壳的「阅读方式」「翻译范围」「原译文排序」是**自绘单选/触发器**，
  //    它们的 onChange 只做「写回 `#s-mode` / `#s-area` 并派发 change」
  //    （`options-modern/index.ts:683-694` 的 `onReadingModeChange` / `onAreaChange`）。
  //    但 `#s-mode` / `#s-area` / `#s-position` **本身没有 change 监听**
  //    ⇒ 真机点「网页全部区域」后 `translationArea` 仍是 `main`（实测）。
  //    这三个 select 是 legacy 载体，但正是它们的 change 才是唯一的保存入口。
  for (const id of ['s-mode', 's-area', 's-position']) {
    document.getElementById(id)?.addEventListener('change', () => {
      // ⚠️ 2026-12-06（F-260）：`loadGeneral()` 回填 `sArea.value` 后会派发一次
      // `change` 让卡片单选高亮（见 `loadGeneral` 内注释）。若不拦，该事件会
      // 立刻触发 `saveGeneral()`，而此时其余控件（尤其 `interfacePicker`）还没
      // 回填 ⇒ **每次打开设置页都把用户的界面语言重置成 `zh-CN`**
      // （实测：启动 234ms 就发出 `config:set {interfaceLanguage:"zh-CN"}`）。
      if (loadingSettings) return
      void saveGeneral()
    })
  }

  // 新增模型显示名称不留空：在 submitCustom 里用 `cName.value.trim() || providerId` 兜底
  // （不在 c-id 的 input 里自动填 —— 那会干扰用户随后手填名称，导致 "acmeAcme 网关" 拼接）。
  // 清除缓存（原版 general 顶部操作）：清同会话内存译文缓存。
  el<HTMLButtonElement>('cache-clear').addEventListener('click', () => {
    void (async () => {
      // 原版 `settingsV2.about.cleanCacheConfirm`（真机取证：两键对话框，取消/确定）。
      // F-333：此前**没有任何确认**，点一下直接清。
      const ok = await confirmDialog(t('ui_05a0cf08'), t('ui_f526c899'), t('ui_3c9e1f58'))
      if (!ok) return
      const response = await send({ type: 'cache:clear', payload: {} })
      if (statusEl) statusEl.textContent = response.ok ? t('ui_3f0a7ade') : t('ui_e9ddd7c3')
    })()
  })
  bProvider.addEventListener('change', () => {
    loadBuiltinPanel()
    // 切换提供商 ⇒ 该服务的 AI 通用设置也要跟着换（用户 2026-11-30 要求 5）。
    // 原版每个服务各存一份 `enableAIContext` / `limit` 等
    // （`translationServices[id]`），详情面板显示的就是**当前服务**那一份。
    void loadAiSettingsFor(aFields, bProvider.value)
  })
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
  // 第三方模型 Tab 的统一「保存」：**先校验参数 → 再测速 → 测通了才落盘并退出**
  // （用户 2026-12-12 要求：「第三方模型提供商，点击保存按钮，没有任何校验，直接就退出了」）。
  //
  // ⚠️ 2026-12-12（F-360）改动的三点：
  //   ① **先校验**：`saveBuiltin()` 里新增模型目录 / API 密钥 / API 地址校验
  //      （口径取原版必填字段 `background/ei.js` 的 `apiKey` / `model` 均
  //      `required: true`）⇒ 不合法时**停在原地**并显示错误。
  //   ② **再测速**：测速用**表单当前值**（`currentFormOverride`），
  //      不是已落盘的旧配置 ⇒ 用户刚填的密钥 / 地址 / 模型立刻生效。
  //   ③ **测通了才落盘并退出**：测速失败 ⇒ **不保存、不关弹窗**，
  //      错误留在弹窗里让用户改（此前是「失败也 close()」⇒ 用户看不到原因）。
  el<HTMLButtonElement>('b-save').addEventListener('click', () => {
    void (async () => {
      // ① 校验（不改动任何持久状态 ⇒ 失败即停）。
      //    ⚠️ `validateBuiltinForm()` 返回的是**对象** `{ ok, ... }`
      //    ⇒ 必须判 `!validation.ok`，不能判 `!validation`（对象恒为真）。
      const validation = validateBuiltinForm()
      if (!validation.ok) return
      // ② 测速（用表单当前值）。
      const serviceId = currentEntry().id
      const passed = await testService(serviceId, bStatus, undefined, undefined, {
        ...(currentFormOverride(serviceId) ?? {}),
      })
      if (!passed) return
      // ③ 测通了才落盘。
      const ok = await saveBuiltin()
      if (!ok) return
      // 翻译通用设置保存失败 ⇒ 停在此处（不测速，避免「服务可用」盖掉真实错误）
      if (!(await saveAiSettings())) return
      if (typeof svcEditor.close === 'function') svcEditor.close()
    })()
  })
  // 「批量测速」（原版 `settingsV2.services.batchVerify`，`:121968-121977`）：
  // 依次测速**所有**已配置服务 ⇒ 每行的时延列各自更新。
  el<HTMLButtonElement>('svc-test-all').addEventListener('click', () => void testAllServices())

  // —— 「翻译规则」分区的表格交互（原版 `lw()` 的工具栏）——
  // 筛选标签页（全部 / 总是翻译 / 不自动翻译）。
  el<HTMLDivElement>('rules-web-tabs').addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest<HTMLElement>('button[data-side]')
    if (!button) return
    rulesWebFilter.side = button.dataset.side ?? 'all'
    for (const b of document.querySelectorAll<HTMLElement>('#rules-web-tabs button')) {
      b.classList.toggle('is-active', b === button)
    }
    renderRulesWebsiteTable()
  })
  el<HTMLDivElement>('rules-lang-tabs').addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest<HTMLElement>('button[data-side]')
    if (!button) return
    rulesLangFilter.side = button.dataset.side ?? 'all'
    for (const b of document.querySelectorAll<HTMLElement>('#rules-lang-tabs button')) {
      b.classList.toggle('is-active', b === button)
    }
    renderRulesLanguageTable()
  })
  // 搜索框。
  el<HTMLInputElement>('rules-web-search').addEventListener('input', (event) => {
    rulesWebFilter.search = (event.target as HTMLInputElement).value
    renderRulesWebsiteTable()
  })
  el<HTMLInputElement>('rules-lang-search').addEventListener('input', (event) => {
    rulesLangFilter.search = (event.target as HTMLInputElement).value
    renderRulesLanguageTable()
  })
  el<HTMLInputElement>('rules-sel-search').addEventListener('input', (event) => {
    rulesSelFilter.search = (event.target as HTMLInputElement).value
    renderRulesSelectionTable()
  })
  // 「添加」：原版是**弹窗输入**（`ao()`），我们用行内提示（已登记的 D-028 系列 UI 差异）。
  el<HTMLButtonElement>('rules-web-add').addEventListener('click', () => {
    const value = window.prompt(t('ui_4e9c2a71'))
    if (!value) return
    const url = value.trim()
    if (!url) return
    urlPatternLists = {
      matches: [...new Set([...urlPatternLists.matches, url])],
      excludeMatches: urlPatternLists.excludeMatches.filter((v) => v !== url),
    }
    void patchConfig({ translationUrlPattern: urlPatternLists })
    renderRulesWebsiteTable()
  })
  // ⚠️ 原版的「添加」是**内联行**（`lw()` 的 `createValue` + `onSave`），
  // 值列是语言下拉 ⇒ 只会写入**合法语言码**。
  // 我们此前用 `window.prompt` 存自由文本 ⇒ 用户输「英语」会存成 `"英语"`，
  // 而 `matchLanguagePattern()` 拿它跟真实语言码比 ⇒ **永远匹配不上**（死规则）。
  // ⇒ 改成内联添加行（语言下拉 + 行为下拉 + 保存/取消）。
  el<HTMLButtonElement>('rules-lang-add').addEventListener('click', () => {
    if (rulesLangDraft) {
      rulesLangDraft.remove()
      rulesLangDraft = null
    }
    const draft = document.createElement('tr')
    draft.className = 'settings-v2-rule-row settings-v2-rule-row--draft'
    const valueCell = document.createElement('td')
    const select = document.createElement('select')
    select.className = 'settings-v2-rule-side-select'
    select.setAttribute('aria-label', t('ui_4d8c2f61'))
    for (const code of RULE_LANGUAGE_CODES) {
      const opt = document.createElement('option')
      opt.value = code
      opt.textContent = languageName(code, 'zh')
      select.appendChild(opt)
    }
    valueCell.appendChild(select)
    draft.appendChild(valueCell)
    const sideCell = document.createElement('td')
    const sideSelect = document.createElement('select')
    sideSelect.className = 'settings-v2-rule-side-select'
    sideSelect.setAttribute('aria-label', t('ui_2f8b6d19'))
    for (const option of ruleSideOptions(true)) {
      const opt = document.createElement('option')
      opt.value = option.value
      opt.textContent = option.label
      sideSelect.appendChild(opt)
    }
    sideSelect.value = rulesLangFilter.side === 'excludeMatches' ? 'excludeMatches' : 'matches'
    sideCell.appendChild(sideSelect)
    draft.appendChild(sideCell)
    const actionCell = document.createElement('td')
    const save = document.createElement('button')
    save.type = 'button'
    save.className = 'settings-v2-action settings-v2-action--compact'
    save.textContent = t('ui_4b7c9e62')
    save.addEventListener('click', () => {
      const lang = select.value
      const side = sideSelect.value
      languagePatternLists = {
        matches:
          side === 'matches'
            ? [...new Set([...languagePatternLists.matches, lang])]
            : languagePatternLists.matches.filter((v) => v !== lang),
        excludeMatches:
          side === 'excludeMatches'
            ? [...new Set([...languagePatternLists.excludeMatches, lang])]
            : languagePatternLists.excludeMatches.filter((v) => v !== lang),
      }
      void patchConfig({ translationLanguagePattern: languagePatternLists })
      rulesLangDraft = null
      renderRulesLanguageTable()
    })
    actionCell.appendChild(save)
    draft.appendChild(actionCell)
    const body = document.getElementById('rules-lang-body')
    if (body) body.prepend(draft)
    rulesLangDraft = draft
  })
  // ①b 「不使用插件的网址」（原版 `general.disabled-websites`）。
  el<HTMLInputElement>('rules-blocked-search').addEventListener('input', (event) => {
    rulesBlockedFilter.search = (event.target as HTMLInputElement).value
    renderRulesBlockedTable()
  })
  el<HTMLButtonElement>('rules-blocked-add').addEventListener('click', () => {
    const value = window.prompt(t('ui_6b4e9c27'))
    if (!value) return
    const url = value.trim()
    if (!url) return
    userBlockUrlsState = [...new Set([...userBlockUrlsState, url])]
    void patchConfig({ userBlockUrls: userBlockUrlsState })
    renderRulesBlockedTable()
  })
  // ② 翻译范围网址（原版 `translation-rules.translate-area-websites`）。
  el<HTMLInputElement>('rules-area-search').addEventListener('input', (event) => {
    rulesAreaFilter.search = (event.target as HTMLInputElement).value
    renderRulesAreaTable()
  })
  el<HTMLButtonElement>('rules-area-add').addEventListener('click', () => {
    const value = window.prompt(t('ui_5e9c2a73'))
    if (!value) return
    const url = value.trim()
    if (!url) return
    translationAreaUrls = [...new Set([...translationAreaUrls, url])]
    void patchConfig({ translationBodyAreaPattern: { matches: translationAreaUrls } })
    renderRulesAreaTable()
  })
  // ⑤ 显示模式覆盖的标签页（原版 `KLe()`，`:136317-136334`）。
  el<HTMLDivElement>('rules-mode-tabs').addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest<HTMLElement>('button[data-mode]')
    if (!button) return
    rulesModeTab.mode = button.dataset.mode === 'languages' ? 'languages' : 'urls'
    for (const b of document.querySelectorAll<HTMLElement>('#rules-mode-tabs button')) {
      b.classList.toggle('is-active', b === button)
    }
    const webBox = document.getElementById('rules-mode-websites')
    const langBox = document.getElementById('rules-mode-languages')
    if (webBox) webBox.hidden = rulesModeTab.mode !== 'urls'
    if (langBox) langBox.hidden = rulesModeTab.mode !== 'languages'
  })
  el<HTMLInputElement>('rules-mode-web-search').addEventListener('input', (event) => {
    rulesModeWebFilter.search = (event.target as HTMLInputElement).value
    renderRulesModeWebTable()
  })
  el<HTMLInputElement>('rules-mode-lang-search').addEventListener('input', (event) => {
    rulesModeLangFilter.search = (event.target as HTMLInputElement).value
    renderRulesModeLangTable()
  })
  el<HTMLButtonElement>('rules-mode-web-add').addEventListener('click', () => {
    const value = window.prompt(t('ui_9c4b7e51'))
    if (!value) return
    const url = value.trim()
    if (!url) return
    // 原版 `ixt()`：加一侧时从另一侧剔除同一条。
    modeUrlPattern = {
      dualMatches: modeUrlPattern.dualMatches.filter((v) => v !== url),
      translationMatches: [...new Set([...modeUrlPattern.translationMatches, url])],
    }
    void patchConfig({ translationModeUrlPattern: modeUrlPattern })
    renderRulesModeWebTable()
  })
  el<HTMLButtonElement>('rules-mode-lang-add').addEventListener('click', () => {
    // 同上：内联语言下拉，避免写出死规则。
    openLanguageDraft('rules-mode-lang-body', 'translationMatches', (lang) => {
      modeLanguagePattern = {
        dualMatches: modeLanguagePattern.dualMatches.filter((v) => v !== lang),
        translationMatches: [...new Set([...modeLanguagePattern.translationMatches, lang])],
      }
      void patchConfig({ translationModeLanguagePattern: modeLanguagePattern })
      renderRulesModeLangTable()
    })
  })
  // ⑦ 「始终双语显示」的标签页（原版 `KLe()` 的 `T` 状态）。
  el<HTMLDivElement>('rules-dual-tabs').addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest<HTMLElement>('button[data-mode]')
    if (!button) return
    rulesDualTab.mode = button.dataset.mode === 'languages' ? 'languages' : 'urls'
    for (const b of document.querySelectorAll<HTMLElement>('#rules-dual-tabs button')) {
      b.classList.toggle('is-active', b === button)
    }
    const webBox = document.getElementById('rules-dual-websites')
    const langBox = document.getElementById('rules-dual-languages')
    if (webBox) webBox.hidden = rulesDualTab.mode !== 'urls'
    if (langBox) langBox.hidden = rulesDualTab.mode !== 'languages'
  })
  el<HTMLInputElement>('rules-dual-web-search').addEventListener('input', (event) => {
    rulesDualWebFilter.search = (event.target as HTMLInputElement).value
    renderRulesDualWebTable()
  })
  el<HTMLInputElement>('rules-dual-lang-search').addEventListener('input', (event) => {
    rulesDualLangFilter.search = (event.target as HTMLInputElement).value
    renderRulesDualLangTable()
  })
  el<HTMLButtonElement>('rules-dual-web-add').addEventListener('click', () => {
    const value = window.prompt(t('ui_2a6f8c37'))
    if (!value) return
    const url = value.trim()
    if (!url) return
    // 原版 `ixt()`：加一侧时从另一侧剔除同一条。
    modeUrlPattern = {
      dualMatches: [...new Set([...modeUrlPattern.dualMatches, url])],
      translationMatches: modeUrlPattern.translationMatches.filter((v) => v !== url),
    }
    void patchConfig({ translationModeUrlPattern: modeUrlPattern })
    renderRulesDualWebTable()
  })
  el<HTMLButtonElement>('rules-dual-lang-add').addEventListener('click', () => {
    // 原版 `lw()` 的内联行：值列必须是语言下拉（合法语言码），
    // 不能用 `window.prompt` 收自由文本（会写出永远匹配不上的死规则）。
    openLanguageDraft('rules-dual-lang-body', 'dualMatches', (lang) => {
      modeLanguagePattern = {
        dualMatches: [...new Set([...modeLanguagePattern.dualMatches, lang])],
        translationMatches: modeLanguagePattern.translationMatches.filter((v) => v !== lang),
      }
      void patchConfig({ translationModeLanguagePattern: modeLanguagePattern })
      renderRulesDualLangTable()
    })
  })
  // ⑥ 译文样式适用网址（原版 `translation-rules.theme-websites`）。
  el<HTMLInputElement>('rules-theme-search').addEventListener('input', (event) => {
    rulesThemeFilter.search = (event.target as HTMLInputElement).value
    renderRulesThemeTable()
  })
  el<HTMLButtonElement>('rules-theme-add').addEventListener('click', () => {
    const value = window.prompt(t('ui_6c9d2e47'))
    if (!value) return
    const url = value.trim()
    if (!url) return
    themeSiteUrls = [...new Set([...themeSiteUrls, url])]
    void patchConfig({ translationThemePatterns: buildThemePatterns(themeSiteUrls) })
    renderRulesThemeTable()
  })
  el<HTMLButtonElement>('rules-sel-add').addEventListener('click', () => {
    const value = window.prompt(t('ui_2f7b6c48'))
    if (!value) return
    const url = value.trim()
    if (!url) return
    selectionBlockedUrls = [...new Set([...selectionBlockedUrls, url])]
    void patchConfig({
      generalRule: {
        ...currentGeneralRule,
        selectionTranslation: {
          ...((currentGeneralRule.selectionTranslation as Record<string, unknown> | undefined) ??
            {}),
          urlPattern: {
            ...((currentGeneralRule.selectionTranslation as Record<string, unknown> | undefined)
              ?.urlPattern as Record<string, unknown> | undefined),
            excludeMatches: selectionBlockedUrls,
          },
        },
      },
    })
    renderRulesSelectionTable()
  })
  // 「+ 添加自定义 AI 专家」⇒ 打开专家创建抽屉（原版 `j7e()` 的
  // `me(te())` + `_(true)`；`te()` = `x7e(config, 'custom-<uuid8>', '<自定义 AI 专家>-N')`）。
  el<HTMLButtonElement>('ai-add').addEventListener('click', () => {
    setAiPageError('')
    openAssistantCreate()
  })
  el<HTMLButtonElement>('b-cancel').addEventListener('click', () => {
    loadBuiltinPanel()
    if (typeof svcEditor.close === 'function') svcEditor.close()
  })
  // ⚠️ 2026-12-12（F-360）：测速用**表单当前值**（密钥 / 地址 / 模型），
  //   否则用户刚填的东西不生效（F-327 的口径，目录分支此前漏了）。
  bTest.addEventListener('click', () => {
    const id = currentEntry().id
    void testService(id, bModelsHint, undefined, undefined, {
      ...(currentFormOverride(id) ?? {}),
    })
  })

  el<HTMLButtonElement>('c-add').addEventListener('click', () => addModelRow(cModels))
  // 自定义表单上的「测试服务」：测**正在编辑/新建**的提供商。
  // 已保存的提供商在下方列表里逐行有测试按钮（原版「每个服务卡片一个验证按钮」）。
  //
  // ⚠️ 2026-12-12（F-360）：此前新建态会**先落盘再测**
  //   （`submitCustom()`）⇒ 用户只是「点一下测试」就多了一个空服务条目
  //   （用户反馈的「新增一空白页面」）。
  //   ⇒ 现在改为**不落盘**：测速用表单当前值，
  //   background 用表单值临时构造 provider 来测（F-360 的 `service:test` 分支）。
  el<HTMLButtonElement>('c-test').addEventListener('click', () => {
    void (async () => {
      const validation = validateCustomForm()
      if (!validation.ok) return
      const id = validation.providerId
      await testService(id, cStatus, undefined, undefined, {
        apiUrl: validation.apiUrl,
        apiProtocol: cProtocol.value,
        ...(cKey.value.trim() ? { apiKey: cKey.value.trim() } : {}),
        models: validation.models.map((m) => ({ modelId: m.modelId })),
        ...(validation.defaultModelId ? { model: validation.defaultModelId } : {}),
      })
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
  // 自定义模型 Tab 的统一「保存」：**先校验参数 → 再测速 → 测通了才落盘并退出**
  // （用户 2026-12-12 要求：「自定义模型 API，点击保存按钮，首先要校验参数，
  //   并且测试成功，然后直接退出」）。
  //
  // ⚠️ 2026-12-12（F-360）改动的三点：
  //   ① **先校验**（`validateCustomForm()`）：Provider ID / API 地址 / 模型目录 /
  //      API 密钥 —— 不合法时**停在原地**并显示错误，不落盘。
  //   ② **再测速**：测速用**表单当前值**（`currentFormOverride`），
  //      且**新建态尚未落盘** ⇒ background 用表单值临时构造 provider 来测
  //      （`background/index.ts` 的 `service:test` 分支）。
  //   ③ **测通了才落盘并退出**：测速失败 ⇒ **不保存、不关弹窗**，
  //      错误留在弹窗里让用户改（此前是「失败也 close()」）。
  cSubmit.addEventListener('click', () => {
    void (async () => {
      // ① 校验（不改动任何持久状态 ⇒ 失败即停）。
      const validation = validateCustomForm()
      if (!validation.ok) return
      // ② 测速（用表单当前值；新建态用 providerId 当服务 id）。
      const serviceId = validation.providerId
      const passed = await testService(serviceId, cStatus, undefined, undefined, {
        apiUrl: validation.apiUrl,
        apiProtocol: cProtocol.value,
        ...(cKey.value.trim() ? { apiKey: cKey.value.trim() } : {}),
        models: validation.models.map((m) => ({ modelId: m.modelId })),
        ...(validation.defaultModelId ? { model: validation.defaultModelId } : {}),
      })
      if (!passed) return
      // ③ 测通了才落盘（`submitCustom()` 内部再校验一次 ⇒ 幂等）。
      const id = await submitCustom()
      if (!id) return
      // 同上：AI 设置失败时不退出（错误留在弹窗里）。
      if (!(await saveCustomAiSettings(id))) return
      // 保存成功后关闭弹窗；jsdom 等无 dialog 的环境安全退化（测试桩无 close）。
      if (typeof svcEditor.close === 'function') svcEditor.close()
    })()
  })
  el<HTMLButtonElement>('c-cancel').addEventListener('click', () => {
    resetCustomForm()
    if (typeof svcEditor.close === 'function') svcEditor.close()
  })

  // 批量模式切换 ⇒ 切换 recommended / custom 两组提示词（原版 `E7()` 条件分支）。
  aFields.batchMode.addEventListener('change', () => syncBatchGroups(aFields))
  cAiFields.batchMode.addEventListener('change', () => syncBatchGroups(cAiFields))
  // ⚠️ 2026-12-05（F-184）：原版 v2 **没有保存按钮**（改即存）⇒ `#save` 已删。
  // 但 `el()` 找不到元素会 throw ⇒ 必须可空；否则 `init()` 从这里整段中断
  // （5 个集成单测因此失败，实测确认）。
  const saveBtn = document.getElementById('save') as HTMLButtonElement | null
  saveBtn?.addEventListener('click', () => void saveGeneral())
  // 原本只在「保存」点击时收集的进阶字段 ⇒ 补 change 监听，实现改即存。
  for (const node of [adTempDomain, adStartMode, adContextMenu, adBeforeChars, sThemeMode]) {
    node?.addEventListener('change', () => void saveGeneral())
  }
  // 原版两个数字设置行（`DK()`）是**即时保存**（`onSave`），不是等「保存」按钮。
  // ⇒ 补 change 监听（`saveGeneral()` 已按 `paragraphMinTextFrom()` 规范化值）。
  for (const node of [adMinCount, adBeforeChars]) {
    node?.addEventListener('change', () => void saveGeneral())
  }
  // 原版 `WBe()` 的开关：打开时数字框（`QBe()`）出现、默认值 280；关闭时数字框隐藏。
  lineBreakControls().toggle?.addEventListener('change', () => syncLineBreakCountRow())
  // 原版 `ILe()`：`translationMode !== "dual"` ⇒ 学习模式 + reading-details 禁用（F-335）。
  sMode.addEventListener('change', () => {
    // ⚠️ 2026-12-12（F-363 续）：富文本开关**按翻译模式分叉**
    //   （原版 `wSt()` @4256829 的键名映射）⇒ 写入时要知道当前模式。
    //   ⚠️ 我方 `translationMode` 走「保存」按钮落盘（原版是即时保存），
    //   但**内存态**必须立刻跟上，否则用户在抽屉里写开关会写错键。
    currentTranslationMode = sMode.value === 'translation' ? 'translation' : 'dual'
    // ⚠️ 原版 `HDe()`（@4254326）：抽屉里的富文本开关**显示值随模式变**
    //   ⇒ 抽屉开着时切模式也要刷新它（否则显示的是旧模式的值）。
    syncFreeRichToggleValue()
    syncReadingModeDisabled()
    // 切到仅译文时也要刷「近似语言译文区分」的禁用态（原版 `disabled:A||w!=="none"`）。
    syncLearningModeUi()
  })
  // ⚠️ 外壳 `buildGeneralSections()` 每次重建都会**新建** fieldset 与行节点
  //   （`modernizeRow()`），新节点只带构建时的快照 ⇒ 必须在重建后再同步一次。
  //   两个 bundle 不能互相 import，故沿用 `settings-v2-card-grouped` 事件（F-341）。
  document.addEventListener('settings-v2-card-grouped', () => {
    resyncReadingDependents()
    syncLearningModeUi()
  })
  document.addEventListener('imt-refresh-conditional-rows', () => {
    resyncReadingDependents()
    syncLearningModeUi()
  })
  // 原版学习模式 `onChange`：写 `translationTheme` + 刷下拉/预览 + 禁用近似语言项（F-338）。
  sLearningMode.addEventListener('change', () => {
    syncLearningModeUi()
    resyncReadingDependents()
  })
  document.getElementById('ie-export')?.addEventListener('click', () => void exportConfig())
  document.getElementById('ie-reset')?.addEventListener('click', () => void resetConfig())
  ieImportFile.addEventListener('change', () => {
    const file = ieImportFile.files?.[0]
    if (file) void importConfig(file)
  })
  // 原版「选择文件」是独立按钮（`chooseFileAction`），点它触发隐藏的
  // `<input type=file>`（`entry.js:119481-119492` 的 `r.current?.click()`）。
  document.getElementById('ie-import')?.addEventListener('click', () => ieImportFile.click())
  bindDrawer('ie-history', 'ie-history-drawer')
  bindDrawer('ie-preview', 'ie-preview-drawer')
  document.getElementById('ie-history')?.addEventListener('click', () => {
    void renderHistoryList()
  })
  document.getElementById('ie-preview')?.addEventListener('click', () => void renderConfigPreview())

  // ── AI 精翻（原版 `pLe()` `132975-133080`，写 `translationServices[id].enableAIContext`）──
  // 本项目服务级 AI 设置存 `customProviders[i].aiSettings` / `builtinOverrides[id].aiSettings`
  // （`src/background/services/ai-settings.ts` 是唯一解析入口）⇒ 走 `service-ai-settings:set`。
  const airToggle = document.getElementById('air-enabled') as HTMLInputElement | null
  const airStatus = document.getElementById('air-status')
  const syncAiRefined = (): void => {
    if (!airToggle) return
    void send<{
      value?: { customProviders?: CustomProvider[]; builtinProviderOverrides?: BuiltinOverrides }
    }>({ type: 'config:get', payload: {} }).then((response) => {
      if (!response.ok) return
      const value = response.data?.value ?? {}
      // 服务级优先，回退全局（同 `resolveAiSettings` 的语义）。
      const own =
        value.customProviders?.find((p) => p.providerId === currentTranslationService)
          ?.aiSettings ?? value.builtinProviderOverrides?.[currentTranslationService]?.aiSettings
      airToggle.checked =
        (own as { enableAIContext?: boolean } | undefined)?.enableAIContext === true
    })
  }
  airToggle?.addEventListener('change', () => {
    void (async () => {
      const response = await send({
        type: 'service-ai-settings:set',
        payload: {
          serviceId: currentTranslationService,
          patch: { enableAIContext: airToggle.checked },
        },
      })
      if (airStatus) {
        airStatus.textContent = response.ok ? t('ui_cdfab96f') : t('ui_e9ddd7c3')
        airStatus.classList.toggle('error', !response.ok)
      }
    })()
  })
  // ── 开发者设置（原版 `entry.js:40472-40660`）：两个真实开关 `config.debug` / `config.beta`
  //     + 三个编辑入口（用户规则 / 注入 CSS / 完整配置）+ 运行时数据查看。──
  const devDebug = document.getElementById('dev-debug') as HTMLInputElement | null
  const devBeta = document.getElementById('dev-beta') as HTMLInputElement | null
  const devStatus = document.getElementById('dev-status')
  const saveDevFlag = (key: 'debug' | 'beta', checked: boolean): void => {
    void (async () => {
      const response = await send({ type: 'config:set', payload: { patch: { [key]: checked } } })
      if (devStatus) {
        devStatus.textContent = response.ok ? t('ui_cdfab96f') : t('ui_e9ddd7c3')
        devStatus.classList.toggle('error', !response.ok)
      }
    })()
  }
  devDebug?.addEventListener('change', () => saveDevFlag('debug', devDebug.checked))
  devBeta?.addEventListener('change', () => saveDevFlag('beta', devBeta.checked))
  const syncDeveloper = (): void => {
    void send<{ value?: { debug?: boolean; beta?: boolean } }>({
      type: 'config:get',
      payload: {},
    }).then((response) => {
      if (!response.ok) return
      const value = response.data?.value ?? {}
      if (devDebug) devDebug.checked = value.debug === true
      if (devBeta) devBeta.checked = value.beta === true
    })
  }
  syncDeveloper()
  document.addEventListener('imt-refresh-conditional-rows', syncDeveloper)
  // 「运行时数据」⇒ 复用「完整配置预览」抽屉（同一份合并后的配置）。
  document.getElementById('dev-runtime')?.addEventListener('click', () => {
    const preview = document.getElementById('ie-preview') as HTMLElement | null
    if (preview) {
      preview.click()
      return
    }
    // 兜底：切到导入/导出页并打开预览。
    document
      .querySelector<HTMLElement>('.settings-v2-nav-item[data-section-target="import_export"]')
      ?.click()
  })
  // 三个「编辑」入口：原版打开对应的编辑器抽屉；本项目把「完整配置」指向
  // 导入/导出的配置预览，「用户规则 / 注入 CSS」目前没有对应编辑器 ⇒ 按钮禁用，
  // 不留点了没反应的假按钮（在 syncDeveloper 里按能力设置）。

  syncAiRefined()
  document.addEventListener('imt-refresh-conditional-rows', syncAiRefined)
  document.addEventListener('settings-v2-card-grouped', syncAiRefined)

  // 「+ 添加模型提供商」：展开编辑表单（新建走「自定义模型 API」这条路径）
  svcAddButton.addEventListener('click', () => {
    openServiceDialog()
    activateTab('pane-custom')
    resetCustomForm()
    // 新建 ⇒ 以**全局**设置为起点（此时还没有服务 id）
    void loadAiSettingsFor(cAiFields, '')
  })
  // 关闭按钮 + 点遮罩关闭（原版 `Kn()` 的 `.settings-v2-drawer-mask` onClick ⇒ `R("overlay")`）。
  // `closedby=any` 在支持的浏览器自动处理；这里给关闭按钮兜底，
  // 并在不支持 closedby 时补 light-dismiss。
  el<HTMLButtonElement>('svc-editor-close').addEventListener('click', () => {
    if (typeof svcEditor.close === 'function') svcEditor.close()
  })
  // ⚠️ 2026-12-12（F-363）：抽屉遮罩点击关闭（原版 `Kn()` @2379374：
  //   `c("div",{class:"settings-v2-drawer-mask",onClick:()=>void R("overlay")})`）。
  const svcEditorMask = document.getElementById('svc-editor-mask')
  svcEditorMask?.addEventListener('click', () => {
    if (typeof svcEditor.close === 'function') svcEditor.close()
  })
  // ⚠️ 2026-12-12（F-363）：抽屉关闭时移除 `.is-open`
  //   （原版 `Kn()` 的 `is-closing` / 关闭态：面板滑回 `translateX(100%)`）。
  svcEditor.addEventListener('close', () => {
    svcEditor.classList.remove('is-open')
    // ⚠️ 2026-12-12（F-363 续）：抽屉关闭 ⇒ 没有正在编辑的服务了。
    editingServiceId = null
  })
  // ⚠️ 2026-12-12（F-363 续）：抽屉**可拖拽调宽**
  //   （原版 `Kn()` @2379374 的 `resizable:!0` + `resizeStorageKey:FSt`，
  //   `FSt = "settings-v2-service-editor-width"` @4282855）。
  //   ⚠️ 原版**只有服务编辑器抽屉**带把手（`e7e()` @4283107 传 `resizable:!0`）。
  const svcEditorResizeHandle = document.getElementById('svc-editor-resize-handle')
  const svcEditorPanel = document.getElementById('svc-editor-panel')
  if (svcEditorResizeHandle && svcEditorPanel) {
    // ⚠️ 宽度基准是**面板**（原版 `F()` 量 `S.current` = panel ref），
    //   不是 dialog（dialog 是 `inset:0` 的全屏层，量它会拿到 100vw）。
    setupDrawerResize(
      svcEditor,
      svcEditorPanel,
      svcEditorResizeHandle,
      STORAGE_KEYS.serviceEditorWidth,
    )
  }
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

  // ⚠️ v0.0.149：术语库页的「保存翻译偏好」按钮已删除 —— 原版该页
  // **没有**保存按钮（`options_v2/entry.js:132638-132900` 每个控件 onChange
  // 立即写配置）。用 `getElementById` 而非 `el()`，否则会抛「缺少元素」
  // 中断整个 `init()`（详见 skill 的「删除节点 = 中断 init」）。
  // 逐控件自动保存（原版 `entry.js:132638-132900`：每个开关/输入 onChange 即
  // `saveSettings`）。`p-terms-add` 加行、两个开关、语言对文本域都会触发。
  for (const id of [
    'p-terms-enable',
    'p-terms-self',
    'p-terms-extraction',
    'p-terms-extraction-results',
    'p-pairs',
    'p-theme',
    'p-loading',
  ]) {
    document.getElementById(id)?.addEventListener('change', () => void savePreferences())
  }
  // 术语行是动态生成的 `<input class="t-k / t-v">` ⇒ 用事件委托（原版同样在
  // 每次编辑后写配置，`options_v2/entry.js:132638-132900`）。
  pTerms.addEventListener('change', (event) => {
    if (event.target instanceof HTMLInputElement && /\bt-[kv]\b/.test(event.target.className)) {
      void savePreferences()
    }
  })
  document.getElementById('p-terms-add')?.addEventListener('click', () => {
    addTermRow()
    void savePreferences()
  })
  // v0.0.82：划词翻译 / 鼠标悬停翻译的配置保存。
  // F-151：原版划词页逐控件自动保存（`entry.js:126279` 附近的 `saveSettings`），
  //   没有保存按钮 ⇒ 与悬停页同处置：绑定改可选 + 给控件挂 change 自动保存。
  for (const id of ['sel-trigger', 'sel-service', 'sel-auto-read', 'sel-same-lang']) {
    document.getElementById(id)?.addEventListener('change', () => void saveSelectionSettings())
  }
  // ⚠️ F-155：可见开关是 `#sel-same-lang-switch`（原版是 switch 不是下拉），
  //   它把值写回隐藏载体 `#sel-same-lang` 再走同一条自动保存。
  selSameLangSwitch?.addEventListener('change', () => {
    selSameLang.value = selSameLangSwitch.checked ? 'always' : 'skip'
    void saveSelectionSettings()
  })
  // 原版场景页的「测试服务」按钮（`entry.js:121306` 的 `verifyButton`）：
  // 用当前选中服务发一条最小翻译请求，把结果显示在同组的 `service-verification`。
  // `service:test` 是**后台**消息（`src/background/index.ts` 的 `case 'service:test'`）。
  for (const btn of Array.from(document.querySelectorAll<HTMLElement>('[data-service-verify]'))) {
    btn.addEventListener('click', () => {
      const scene = btn.dataset.serviceVerify ?? ''
      const select = document.getElementById(
        scene.includes('mouse_hover') ? 'mh-service' : 'sel-service',
      ) as HTMLSelectElement | null
      const status = btn
        .closest('.settings-v2-service-test-group')
        ?.querySelector<HTMLElement>('.settings-v2-service-verification')
      const serviceId = select?.value ?? 'inherit'
      void verifySceneService(serviceId, status ?? null)
    })
  }
  document.getElementById('sel-save')?.addEventListener('click', () => void saveSelectionSettings())
  // ⚠️ F-150：原版悬停页**没有保存按钮**（`uPe()` 的 `A()` 逐项自动保存，
  //   `entry.js:138420`）。该按钮已从 HTML 移除 ⇒ 绑定改为可选，
  //   否则 `el()` 抛「缺少元素」会中断整个 init()。
  // F-150：原版悬停页**逐控件自动保存**（`uPe()` 的 `A()` → `saveSettings`，
  //   `entry.js:138415`；每个 `onChange` 都调它）⇒ 没有「保存」按钮。
  //   这里把同样的行为挂到控件上（保留 `mh-save` 的历史接线以防万一）。
  // ⚠️ 2026-12-07（F-320）：`mh-trigger-shortcut`（快捷键页「按住按键翻译」的下拉）
  //   此前**没有绑定 change** —— 选了新按键后既不回写 `mh-trigger` 也不保存。
  //   原版这一行的 `tn.onChange` 是 `R("hover-trigger", …)`，与悬停页同一字段
  //   ⇒ 这里改 `mh-trigger` 再走同一条 `saveMouseHoverSettings()`。
  document.getElementById('mh-trigger-shortcut')?.addEventListener('change', (event) => {
    const picked = (event.target as HTMLSelectElement | null)?.value
    if (picked !== undefined) mhTrigger.value = picked
    void saveMouseHoverSettings()
  })
  for (const id of ['mh-trigger', 'mh-effect', 'mh-delay', 'mh-custom-key', 'mh-service']) {
    document.getElementById(id)?.addEventListener('change', () => void saveMouseHoverSettings())
  }
  document.getElementById('mh-save')?.addEventListener('click', () => void saveMouseHoverSettings())
  el<HTMLSelectElement>('sel-trigger').addEventListener('change', () => syncSelectionTriggerRows())
  // 启用开关变了 ⇒ 四张后续卡的禁用态跟着变（原版 `:126273` 的 `is-disabled`）。
  el<HTMLInputElement>('sel-enable').addEventListener('change', () => syncSelectionTriggerRows())
  // 悬停翻译的触发键变了 ⇒ 条件显示的行跟着变（原版 options_v2/entry.js:138479）。
  el<HTMLSelectElement>('mh-trigger').addEventListener('change', () => {
    // 选了具体按键 ⇒ 启用；选 Off ⇒ 关闭。同步状态后再重算禁用态。
    mhHoldKeyEnabled = mhTrigger.value !== 'Off'
    syncMouseHoverRows()
  })
  // F-150：enable 开关（原版 `entry.js:138434`）与触发键是同一状态的两种视图：
  //   开 ⇒ 触发键设为「上次记住的键」（`mouseHoverPreferenceKey`，缺省 Ctrl），
  //   关 ⇒ 触发键设 `"Off"`（原版 `I8e()`，`:138404`）。
  document.getElementById('mh-enable')?.addEventListener('change', (event) => {
    const on = (event.target as HTMLInputElement).checked
    // ⚠️ 2026-12-09（F-345）：必须先更新 `mhHoldKeyEnabled`，否则
    //   `syncMouseHoverRows()` 会用旧状态把开关 checkbox 拨回去（实测点不动）。
    mhHoldKeyEnabled = on
    if (on) {
      mhTrigger.value = mhPreferenceKey || 'Ctrl'
    }
    syncMouseHoverRows()
    // 原版 `I8e(config, on)` 立即写回 `mouseHoverHoldKey`（开=上次按键 / 关=Off）。
    // ⚠️ 关时显式写 `Off`，但**显示**要回到 preferenceKey（原版 `k8e` 的
    //   `displayedKey = enabled ? activeKey : preferenceKey`）⇒ 用 `mhExplicitPick`
    //   把「写入值」与「显示值」分开。
    if (!on) mhExplicitPick = 'Off'
    void saveMouseHoverSettings()
  })
  // modern 外壳转换行后派发 ⇒ 重新同步条件显示行。
  document.addEventListener('imt-refresh-conditional-rows', () => {
    syncMouseHoverRows()
    syncSelectionTriggerRows()
  })
  // v0.0.158：该行已按「复刻原版」移除（原版 v2 无此诊断工具）⇒ 绑定改可选，
  // 否则 `el()` 抛「缺少元素」会中断整个 init（级联所有表单都读不到值）。
  document
    .getElementById('p-rule-query-btn')
    ?.addEventListener('click', () => void querySiteRules())
  // 译文显示样式：主题 / 字体 / 加载动画（2026-11-13）
  pTheme.addEventListener('change', () => {
    renderThemeVariableFields()
    updateThemePreview()
    // 原版 `YNe()`：主题非 none 时隐藏同语系背景开关。
    // ⚠️ 2026-11-29（D-033）：「启用译文主题」开关已删 ⇒ 只看下拉值。
    sameLangThemeRow.hidden = pTheme.value !== 'none'
  })
  // 「自定义颜色和大小」的重置链接（原版 options/entry.js:36725）。
  pThemeVarsReset.addEventListener('click', (event) => {
    event.preventDefault()
    resetThemeVariables()
  })
  // 字体（原版 `nL()`：列表 + 底部「+ 自定义字体」，`:133630-133730`）。
  pFont.addEventListener('input', () => updateThemePreview())
  pFont.addEventListener('change', () => onFontChanged(pFont.value.trim()))
  bindFontFooter()
  // 「译文样式」卡的三个弹出层（原版 `kLe()` 的 `actions` 三个按钮，
  // `options_v2/entry.js:133990-134070`）。
  bindStylePopovers()
}

/**
 * 「译文样式」卡底部三个按钮 ⇒ 打开对应浮层。
 *
 * 原版：`mv` popover（颜色和字号 / 字体）+ `XSt()` 抽屉（更多译文样式）。
 * 我们用同一个浮层组件承载三种内容；浮层定位在触发按钮下方。
 */
function bindStylePopovers(): void {
  const entries: [string, HTMLElement, HTMLElement][] = [
    ['style-appearance', stylePopovers.appearance, el('p-theme-vars-open')],
    ['style-font', stylePopovers.font, el('p-font-open')],
    ['style-all', stylePopovers.all, el('p-theme-all-open')],
  ]
  let unbindPosition: (() => void) | null = null
  const closeAll = (except?: HTMLElement): void => {
    for (const [, popover, trigger] of entries) {
      if (popover === except) continue
      popover.hidden = true
      trigger.setAttribute('aria-expanded', 'false')
    }
    if (except === undefined && unbindPosition) {
      unbindPosition()
      unbindPosition = null
    }
  }
  for (const [action, popover, trigger] of entries) {
    trigger.addEventListener('click', (event) => {
      event.stopPropagation()
      const wasOpen = !popover.hidden
      closeAll()
      if (unbindPosition) {
        unbindPosition()
        unbindPosition = null
      }
      if (wasOpen) return
      popover.hidden = false
      trigger.setAttribute('aria-expanded', 'true')
      // 原版 `mv()`：`open && !narrow` ⇒ 浮层按位置翻转；
      // `narrow`（<600px）⇒ 抽屉。第三个「更多译文样式」原版
      // **始终**是抽屉（`XSt()`），因此铺满整个内容区（F-342）。
      if (action === 'style-all') {
        popover.classList.add('is-drawer-fill')
        popover.style.left = ''
        popover.style.top = ''
        popover.style.maxHeight = ''
        popover.style.maxWidth = ''
        popover.style.padding = ''
        popover.style.visibility = 'visible'
        return
      }
      popover.classList.remove('is-drawer-fill')
      unbindPosition = positionStylePopover(popover, trigger)
    })
    // 关闭按钮（浮层右上角 ×）。
    popover
      .querySelector<HTMLButtonElement>(`[data-settings-action="${action}-close"]`)
      ?.addEventListener('click', () => closeAll())
  }
  // 点击别处 ⇒ 关闭全部浮层（原版 popover 的 outside-click 行为）。
  document.addEventListener('click', (event) => {
    const target = event.target as Node | null
    if (!target) return
    for (const [, popover, trigger] of entries) {
      if (popover.contains(target) || trigger.contains(target)) return
    }
    closeAll()
  })
  // Esc ⇒ 关闭（原版抽屉的键盘行为）。
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeAll()
  })
}

/**
 * 浮层定位 —— 逐行照抄原版 `mv()`（`options_v2.js` @ 4397289）。
 *
 * 原版算法（`mv` 的 `s()` 闭包，`useEffect` 在 `e.open` 时执行）：
 * ```js
 * const p = trigger.getBoundingClientRect(), f = innerWidth, h = innerHeight
 * const g = 8, m = 16                       // 视口边距 / 触发点间隙
 * pop.style.maxWidth = `${Math.max(0, f - g*2)}px`
 * pop.style.maxHeight = 'none'; pop.style.padding = ''
 * const b = pop.getBoundingClientRect().height            // 未受限的自然高度
 * const v = Math.max(0, h - p.bottom - m - g)            // 下方可用空间
 * const S = Math.max(0, p.top - m - g)                   // 上方可用空间
 * const T = b > v && S > v                               // 下方放不下且上方更宽裕 ⇒ 向上翻
 * const x = Math.max(S, v) < 48                           // 上下都不足 48 ⇒ 贴边撑满整屏
 * const C = x ? Math.max(0, h - g*2) : T ? S : v          // 最终可用高度
 * // padding 按可用高度收缩（最多各 24）
 * pop.style.padding = `${Math.min(w, C/4)}px ${Math.min(A, C/4)}px`
 * pop.style.maxHeight = `${C}px`
 * const M = pop.getBoundingClientRect()
 * pop.style.left = `${Math.max(g, Math.min(p.left, f - M.width - g))}px`
 * pop.style.top  = `${x ? g : T ? Math.max(g, p.top - m - M.height) : p.bottom + m}px`
 * pop.style.visibility = 'visible'
 * ```
 * 另外原版在 `ResizeObserver`（观察触发点与浮层）、`window.resize`、
 * 以及**页面滚动**（`document.addEventListener('scroll', s, true)`）时重算。
 *
 * ⚠️ 我方此前是**纯静态 CSS**：`top: calc(100% + 16px)` 永远向下弹、
 *   `max-height: 70vh`。用户实测「一直向下、容易被遮挡」（F-342）。
 *
 * @returns 解绑函数（重新定位的监听器一并移除）。
 */
function positionStylePopover(popover: HTMLElement, trigger: HTMLElement): (() => void) | null {
  const EDGE = 8 // 原版 `g`
  const GAP = 16 // 原版 `m`
  const MIN_SPACE = 48 // 原版 `x` 的阈值
  // 原版 `panelPadding ?? [24, 24]`；字体浮层是 `[12, 8]`。
  const [padY, padX] = popover.classList.contains('settings-v2-style-font-popover')
    ? [12, 8]
    : [24, 24]

  const place = (): void => {
    if (popover.hidden) return
    const p = trigger.getBoundingClientRect()
    const vw = window.innerWidth
    const vh = window.innerHeight

    popover.style.maxWidth = `${Math.max(0, vw - EDGE * 2)}px`
    // 量自然高度前必须撤掉上一轮的限制（原版同样先清空）。
    popover.style.maxHeight = 'none'
    popover.style.padding = ''
    popover.style.visibility = 'hidden'

    const natural = popover.getBoundingClientRect().height
    const spaceBelow = Math.max(0, vh - p.bottom - GAP - EDGE)
    const spaceAbove = Math.max(0, p.top - GAP - EDGE)
    const flipUp = natural > spaceBelow && spaceAbove > spaceBelow
    const fillScreen = Math.max(spaceAbove, spaceBelow) < MIN_SPACE
    const available = fillScreen ? Math.max(0, vh - EDGE * 2) : flipUp ? spaceAbove : spaceBelow

    popover.style.padding = `${Math.min(padY, available / 4)}px ${Math.min(padX, available / 4)}px`
    popover.style.maxHeight = `${available}px`

    const box = popover.getBoundingClientRect()
    // 水平：左对齐触发点，但不越过视口右边与左边。
    popover.style.left = `${Math.max(EDGE, Math.min(p.left, vw - box.width - EDGE))}px`
    popover.style.top = `${
      fillScreen ? EDGE : flipUp ? Math.max(EDGE, p.top - GAP - box.height) : p.bottom + GAP
    }px`
    popover.style.visibility = 'visible'
  }

  // 原版每次打开都重新挂监听（`useEffect` 依赖 `e.open`）。
  place()
  const observer = new ResizeObserver(place)
  observer.observe(trigger)
  observer.observe(popover)
  window.addEventListener('resize', place)
  // 原版用**捕获阶段**监听滚动：内容列滚动时浮层跟着按钮走。
  const onScroll = (event: Event): void => {
    if (event.target instanceof Node && popover.contains(event.target)) return
    place()
  }
  document.addEventListener('scroll', onScroll, true)
  return () => {
    observer.disconnect()
    window.removeEventListener('resize', place)
    document.removeEventListener('scroll', onScroll, true)
  }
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
  // ⚠️ 2026-12-03（F-153）：原版形态的行**不是** `.row`。
  //   导入/导出页是 `div.settings-v2-form-row`（`options-v2.css:1520`），
  //   快捷键页是 `.settings-v2-shortcut-row`，场景页是 `.settings-v2-switch-row`。
  //   只收 `.card .row` 会让这些页的行**永远搜不到**（实测「重置设置」
  //   在导入/导出页零命中 ⇒ 侧栏高亮不切换）。
  const rowSelectors = [
    '.card .row',
    '.settings-v2-form-row',
    '.settings-v2-shortcut-row',
    '.settings-v2-switch-row',
  ].join(', ')
  for (const row of Array.from(document.querySelectorAll<HTMLElement>(rowSelectors))) {
    // 说明文案有两种：legacy `.hint` 与原版 `.settings-v2-form-copy small`。
    const label =
      row.querySelector('label')?.textContent?.trim() ||
      row.querySelector('.settings-v2-form-copy strong')?.textContent?.trim() ||
      ''
    const hint =
      row.querySelector('.hint')?.textContent?.trim() ||
      row.querySelector('.settings-v2-form-copy small')?.textContent?.trim() ||
      ''
    // ⚠️ 2026-12-03：行的**动作按钮**文案也要可搜 —— 原版「恢复默认设置」行
    // 右侧按钮是「重置设置」（`settingsV2.importExport.resetAction`），
    // 用户按按钮上的字搜是很自然的；只搜 label/hint 会漏。
    const action = [...row.querySelectorAll('button')]
      .map((b) => b.textContent?.trim() ?? '')
      .filter(Boolean)
      .join(' ')
    rows.push({ row, text: `${label} ${hint} ${action}`.replace(/\s+/g, ' ').trim() })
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
  renderThemeOptions()
  renderAllThemePreviews()
  setupTabs()
  setupModelPicker()
  setupNav()
  renderAppVersion()
  fillShortcuts()
  fillAbout()
  bindAboutCache()
  // 配置全盘搜索（2026-11-13 用户要求）
  searchInput.addEventListener('input', () => runConfigSearch())
  bindEvents()
  resetCustomForm()

  await loadGeneral()
  loadBuiltinPanel()
  await loadCustomProviders()
  await loadAiSettings()
  // 远端目录（AI 专家 / 术语库）：先读缓存立即渲染，再并发刷新
  // 已安装专家（`aiAssistants` / `aiAssistantIds`）先读，目录渲染时才知道
  // 哪些行显示「卸载」（原版 `G = new Set(...)` 同样在渲染前算好）。
  await loadInstalledAssistants()
  bindAssistantDetail()
  // 远端目录（AI 专家 / 术语库）：先读缓存立即渲染，再并发刷新
  // （原版 `U7()`，`entry.js:129247-129275`）。放在最后是为了不阻塞首屏。
  loadAiBuiltinCatalog()
  renderAiBuiltinExperts()
  // 启动对账：补齐出厂预装 id（`aiAssistantIds`）里未安装的专家
  // （原版 `cqe()` / `uqe()`）。放最后、不阻塞首屏；失败静默跳过。
  void reconcilePreinstalledAssistants().then(() => renderAiBuiltinExperts())
  loadTermsCatalog()
}

void init()
