/**
 * 工具栏弹窗。
 *
 * 证据：DESIGN §13.3 —— 快捷键与 popup 按钮动作必须等价（同一条消息）。
 */

import { fail, ok, type Response } from '../../shared/protocol/response.ts'

/** DOM 引用。 */
function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id)
  if (!node) throw new Error(`缺少元素 #${id}`)
  return node as T
}

const statusEl = el<HTMLDivElement>('status')
const serviceSelect = el<HTMLSelectElement>('service')
const targetSelect = el<HTMLSelectElement>('target-lang')
const modeSelect = el<HTMLSelectElement>('mode')
const translateBtn = el<HTMLButtonElement>('translate')
const toggleModeBtn = el<HTMLButtonElement>('toggle-mode')

/** 当前标签页 id。 */
let currentTabId: number | null = null

/** 语言列表（常见语言即可，完整列表由 options 提供）。 */
const LANGUAGES: [string, string][] = [
  ['zh-CN', '简体中文'],
  ['zh-TW', '繁體中文'],
  ['en', 'English'],
  ['ja', '日本語'],
  ['ko', '한국어'],
  ['fr', 'Français'],
  ['de', 'Deutsch'],
  ['es', 'Español'],
  ['ru', 'Русский'],
  ['pt', 'Português'],
  ['it', 'Italiano'],
  ['ar', 'العربية'],
]

/** 初始化下拉框。 */
function populateLanguages(): void {
  for (const [code, label] of LANGUAGES) {
    const option = document.createElement('option')
    option.value = code
    option.textContent = label
    targetSelect.appendChild(option)
  }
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

/** 查询当前标签页。 */
async function resolveTab(): Promise<void> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  currentTabId = tab?.id ?? null
}

/** 读取当前配置并回填 UI。 */
async function loadFromConfig(): Promise<void> {
  const response = await send<{ value: Record<string, unknown> }>({
    type: 'config:get',
    payload: {},
  })
  if (!response.ok) {
    statusEl.textContent = response.error.message
    return
  }
  const settings = response.data.value
  const target = String(settings.targetLanguage ?? 'zh-CN')
  const mode = String(settings.translationMode ?? 'dual')
  const service = String(settings.translationService ?? 'bing')

  targetSelect.value = target
  modeSelect.value = mode
  serviceSelect.value = service
  updateStatus(mode)
}

/** 更新状态文案。 */
function updateStatus(mode: string): void {
  statusEl.textContent = mode === 'dual' ? '当前：双语模式' : '当前：仅译文模式'
}

/** 翻译当前页。 */
async function translate(): Promise<void> {
  if (currentTabId === null) return
  translateBtn.disabled = true
  statusEl.textContent = '翻译中…'
  const response = await send({
    type: 'translate:page',
    payload: {
      to: targetSelect.value,
      from: 'auto',
      service: serviceSelect.value,
      // 显式带上目标页：popup 自己是 active tab，靠 background 查询会找错页面
      tabId: currentTabId ?? undefined,
    },
  })
  translateBtn.disabled = false
  statusEl.textContent = response.ok ? '已开始翻译' : response.error.message
}

/** 切换模式。 */
async function toggleMode(): Promise<void> {
  const next = modeSelect.value === 'dual' ? 'translation' : 'dual'
  const response = await send({
    type: 'toggle:mode',
    payload: { mode: next, tabId: currentTabId ?? undefined },
  })
  if (response.ok) {
    modeSelect.value = next
    updateStatus(next)
  } else {
    statusEl.textContent = response.error.message
  }
}

/** 保存设置。 */
async function saveSettings(): Promise<void> {
  await send({
    type: 'config:set',
    payload: {
      patch: {
        targetLanguage: targetSelect.value,
        translationMode: modeSelect.value,
        translationService: serviceSelect.value,
      },
    },
  })
}

/** 初始化。 */
async function init(): Promise<void> {
  populateLanguages()
  await resolveTab()
  await loadFromConfig()

  translateBtn.addEventListener('click', () => void translate())
  toggleModeBtn.addEventListener('click', () => void toggleMode())
  targetSelect.addEventListener('change', () => void saveSettings())
  modeSelect.addEventListener('change', () => void saveSettings())
  serviceSelect.addEventListener('change', () => void saveSettings())
}

void init()
