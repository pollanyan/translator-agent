/**
 * 设置页。
 *
 * 证据：SPEC §4（AI 引擎配置界面，参照 DSH 的双 Tab 结构）、
 *       docs/DESIGN.md §7（内置提供商目录表）。
 */

import { BUILTIN_PROVIDER_CATALOG, type ApiProtocol } from '../../shared/providers/catalog-data.ts'
import { validateModelCatalog } from '../../shared/providers/model-catalog.ts'
import { fail, type Response } from '../../shared/protocol/response.ts'

/** DOM 引用。 */
function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id)
  if (!node) throw new Error(`缺少元素 #${id}`)
  return node as T
}

const catalogRows = el<HTMLTableSectionElement>('catalog-rows')
const customRows = el<HTMLTableSectionElement>('custom-rows')
const customError = el<HTMLDivElement>('c-error')
const saveStatus = el<HTMLSpanElement>('save-status')

const targetInput = el<HTMLInputElement>('s-target')
const sourceInput = el<HTMLInputElement>('s-source')
const modeSelect = el<HTMLSelectElement>('s-mode')
const sameLangCheck = el<HTMLInputElement>('s-same-lang')

const customId = el<HTMLInputElement>('c-id')
const customName = el<HTMLInputElement>('c-name')
const customUrl = el<HTMLInputElement>('c-url')
const customProtocol = el<HTMLSelectElement>('c-protocol')
const customKey = el<HTMLInputElement>('c-key')

/** 自定义提供商列表（本次会话内）。 */
const customProviders: {
  providerId: string
  displayName?: string
  apiUrl: string
  apiProtocol: ApiProtocol
  models: { modelId: string; displayName?: string }[]
}[] = []

/** 向 background 发消息。 */
async function send<T>(message: unknown): Promise<Response<T>> {
  try {
    const response = (await chrome.runtime.sendMessage(message)) as Response<T>
    return response ?? fail('no_response', '后台无响应')
  } catch (error) {
    return fail('send_failed', error instanceof Error ? error.message : String(error))
  }
}

/** 渲染内置提供商目录。 */
function renderCatalog(): void {
  catalogRows.textContent = ''
  for (const provider of BUILTIN_PROVIDER_CATALOG) {
    const tr = document.createElement('tr')

    const nameTd = document.createElement('td')
    nameTd.textContent = provider.name
    const envHint = document.createElement('div')
    envHint.className = 'hint'
    envHint.textContent = `环境变量：${provider.apiKeyEnvVar}`
    nameTd.appendChild(envHint)

    const keyTd = document.createElement('td')
    const keyInput = document.createElement('input')
    keyInput.type = 'password'
    keyInput.placeholder = provider.apiKeyEnvVar
    keyInput.dataset.providerId = provider.id
    keyTd.appendChild(keyInput)

    const protocolTd = document.createElement('td')
    const protocolSelect = document.createElement('select')
    for (const protocol of provider.supportedProtocols) {
      const option = document.createElement('option')
      option.value = protocol
      option.textContent = protocol
      if (protocol === provider.defaultProtocol) option.selected = true
      protocolSelect.appendChild(option)
    }
    protocolTd.appendChild(protocolSelect)

    const modelsTd = document.createElement('td')
    modelsTd.textContent = provider.defaultModels.join('、') || '—'
    const modelsHint = document.createElement('div')
    modelsHint.className = 'hint'
    modelsHint.textContent = provider.supportsModelListing
      ? '支持「获取可用模型」'
      : '不支持「获取可用模型」（仅使用内置清单）'
    modelsTd.appendChild(modelsHint)

    tr.append(nameTd, keyTd, protocolTd, modelsTd)
    catalogRows.appendChild(tr)
  }
}

/** 渲染自定义提供商列表。 */
function renderCustomProviders(): void {
  customRows.textContent = ''
  for (const provider of customProviders) {
    const tr = document.createElement('tr')
    const cells = [
      provider.providerId,
      provider.displayName ?? '',
      provider.apiUrl,
      provider.apiProtocol,
    ]
    for (const value of cells) {
      const td = document.createElement('td')
      td.textContent = value
      tr.appendChild(td)
    }
    customRows.appendChild(tr)
  }
}

/** 读取通用设置并回填。 */
async function loadSettings(): Promise<void> {
  const response = await send<{ value: Record<string, unknown> }>({
    type: 'config:get',
    payload: {},
  })
  if (!response.ok) {
    saveStatus.textContent = response.error.message
    return
  }
  const settings = response.data.value
  targetInput.value = String(settings.targetLanguage ?? 'zh-CN')
  sourceInput.value = String(settings.sourceLanguage ?? 'auto')
  modeSelect.value = String(settings.translationMode ?? 'dual')
  sameLangCheck.checked = settings.sameLangCheck !== false
}

/** 保存通用设置。 */
async function saveSettings(): Promise<void> {
  const response = await send({
    type: 'config:set',
    payload: {
      patch: {
        targetLanguage: targetInput.value.trim(),
        sourceLanguage: sourceInput.value.trim() || 'auto',
        translationMode: modeSelect.value,
        sameLangCheck: sameLangCheck.checked,
      },
    },
  })
  saveStatus.textContent = response.ok ? '已保存' : response.error.message
}

/** 保存各提供商的 API 密钥。 */
async function saveCredentials(): Promise<void> {
  const inputs = Array.from(
    catalogRows.querySelectorAll<HTMLInputElement>('input[type=password]'),
  )
  for (const input of inputs) {
    const providerId = input.dataset.providerId
    if (!providerId) continue
    if (input.value) {
      await send({
        type: 'credential:set',
        payload: { providerId, apiKey: input.value },
      })
      input.value = ''
    }
  }
}

/** 创建自定义提供商。 */
async function createCustomProvider(): Promise<void> {
  customError.textContent = ''

  const providerId = customId.value.trim()
  if (!/^[a-z][a-z0-9-]*$/.test(providerId)) {
    customError.textContent = 'Provider ID 必须以小写字母开头。'
    return
  }
  if (customProviders.some((p) => p.providerId === providerId)) {
    customError.textContent = `Provider ID 重复：${providerId}`
    return
  }
  const apiUrl = customUrl.value.trim()
  if (!/^https?:\/\//.test(apiUrl)) {
    customError.textContent = 'API 地址不合法。'
    return
  }

  const models = [{ modelId: '' }]
  const validation = validateModelCatalog(models)
  if (!validation.ok) {
    customError.textContent = validation.errors.join('；')
    return
  }

  customProviders.push({
    providerId,
    displayName: customName.value.trim() || undefined,
    apiUrl,
    apiProtocol: customProtocol.value as ApiProtocol,
    models: [],
  })
  renderCustomProviders()

  if (customKey.value) {
    await send({
      type: 'credential:set',
      payload: { providerId, apiKey: customKey.value },
    })
    customKey.value = ''
  }

  customId.value = ''
  customName.value = ''
  customUrl.value = ''
}

/** Tab 切换。 */
function setupTabs(): void {
  const tabs = Array.from(document.querySelectorAll<HTMLDivElement>('.tab'))
  for (const tab of tabs) {
    tab.addEventListener('click', () => {
      for (const other of tabs) other.classList.remove('active')
      tab.classList.add('active')
      for (const panel of Array.from(document.querySelectorAll<HTMLDivElement>('.panel'))) {
        panel.classList.toggle('active', panel.id === tab.dataset.panel)
      }
    })
  }
}

/** 初始化。 */
async function init(): Promise<void> {
  renderCatalog()
  renderCustomProviders()
  setupTabs()
  await loadSettings()

  el<HTMLButtonElement>('save').addEventListener('click', () => {
    void (async () => {
      await saveSettings()
      await saveCredentials()
    })()
  })
  el<HTMLButtonElement>('c-create').addEventListener('click', () => void createCustomProvider())
  el<HTMLButtonElement>('c-cancel').addEventListener('click', () => {
    customId.value = ''
    customName.value = ''
    customUrl.value = ''
    customKey.value = ''
    customError.textContent = ''
  })
}

void init()
