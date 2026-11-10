/**
 * 工具栏弹窗（DESIGN §13.3）。
 *
 * 2026-11-07 补齐：5 个网页翻译动作与快捷键**走同一条后台消息**
 * （`translate:page` / `toggle:mode`），新增「翻译到页尾」「翻译正文」
 * 「取消翻译」、源语言、页面状态显示与设置页入口。
 *
 * 本文件不 import 含 zod 的模块（DESIGN §11.2）。
 */

import { fail, type Response } from '../../shared/protocol/response.ts'

function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id)
  if (!node) throw new Error(`缺少元素 #${id}`)
  return node as T
}

const pageStatusEl = el<HTMLDivElement>('page-status')
const statusEl = el<HTMLDivElement>('status')
const serviceSelect = el<HTMLSelectElement>('service')
const targetSelect = el<HTMLSelectElement>('target-lang')
const sourceSelect = el<HTMLSelectElement>('source-lang')
const modeSelect = el<HTMLSelectElement>('mode')
const translateBtn = el<HTMLButtonElement>('translate')
const toEndBtn = el<HTMLButtonElement>('to-end')
const mainOnlyBtn = el<HTMLButtonElement>('main-only')
const toggleModeBtn = el<HTMLButtonElement>('toggle-mode')
const cancelBtn = el<HTMLButtonElement>('cancel')

/** 当前标签页 id（popup 自己是 active tab，必须显式传给后台）。 */
let currentTabId: number | null = null

interface PageStatus {
  translated: boolean
  mode: 'dual' | 'translation'
  translatedCount: number
  running?: boolean
  errorCount?: number
  sourceLanguage?: string
  targetLanguage?: string
}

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

/** 向 background 发消息。 */
async function send<T>(message: unknown): Promise<Response<T>> {
  try {
    const response = (await chrome.runtime.sendMessage(message)) as Response<T>
    return response ?? fail('no_response', '后台无响应')
  } catch (error) {
    return fail('send_failed', error instanceof Error ? error.message : String(error))
  }
}

function setStatus(text: string, isError = false): void {
  statusEl.textContent = text
  statusEl.classList.toggle('error', isError)
}

function populateLanguages(): void {
  for (const [code, label] of LANGUAGES) {
    const option = document.createElement('option')
    option.value = code
    option.textContent = label
    targetSelect.appendChild(option)
  }
}

/** 用后台支持的服务列表填充引擎下拉（失败时保留 HTML 里的 google/bing）。 */
async function populateServices(): Promise<void> {
  const response = await send<{
    services: { id: string }[]
  }>({ type: 'services:list', payload: { includeHidden: true } })
  if (!response.ok || !response.data.services?.length) return
  const current = serviceSelect.value
  serviceSelect.textContent = ''
  for (const service of response.data.services) {
    const option = document.createElement('option')
    option.value = service.id
    option.textContent = service.id
    serviceSelect.appendChild(option)
  }
  if (response.data.services.some((s) => s.id === current)) {
    serviceSelect.value = current
  }
}

async function resolveTab(): Promise<void> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  currentTabId = tab?.id ?? null
}

/** 读取配置并回填 UI。 */
async function loadFromConfig(): Promise<void> {
  const response = await send<{ value: Record<string, unknown> }>({
    type: 'config:get',
    payload: {},
  })
  if (!response.ok) {
    setStatus(response.error.message, true)
    return
  }
  const settings = response.data.value
  targetSelect.value = String(settings.targetLanguage ?? 'zh-CN')
  sourceSelect.value = String(settings.sourceLanguage ?? 'auto')
  modeSelect.value = String(settings.translationMode ?? 'dual')
  serviceSelect.value = String(settings.translationService ?? 'bing')
}

/** 保存下拉框改动。 */
async function saveSettings(): Promise<void> {
  const response = await send({
    type: 'config:set',
    payload: {
      patch: {
        targetLanguage: targetSelect.value,
        sourceLanguage: sourceSelect.value,
        translationMode: modeSelect.value,
        translationService: serviceSelect.value,
      },
    },
  })
  if (!response.ok) setStatus(response.error.message, true)
}

/** 渲染页面状态。 */
function renderPageStatus(status: PageStatus | null): void {
  if (!status) {
    pageStatusEl.textContent = '当前页面不可翻译（浏览器内部页面）'
    return
  }
  const parts = [
    status.running ? '<b>翻译中…</b>' : status.translated ? '<b>已翻译</b>' : '尚未翻译',
    `已译 <b>${status.translatedCount}</b> 段`,
    status.mode === 'dual' ? '双语对照' : '仅译文',
  ]
  if ((status.errorCount ?? 0) > 0) parts.push(`错误 ${status.errorCount}`)
  pageStatusEl.innerHTML = parts.join(' · ')
  cancelBtn.disabled = !status.running
}

async function loadPageStatus(): Promise<void> {
  if (currentTabId === null) return
  const response = await send<PageStatus>({
    type: 'status:query',
    payload: { tabId: currentTabId },
  })
  renderPageStatus(response.ok ? response.data : null)
}

/**
 * 触发翻译。
 *
 * popup 与快捷键等价（DESIGN §13.3）：`area` / `toPageEnd` 都由后台
 * `translate:page` 分支统一写回设置并透传给 content。
 */
async function startTranslation(options: {
  area?: 'body' | 'main'
  toPageEnd?: boolean
  label: string
}): Promise<void> {
  if (currentTabId === null) {
    setStatus('无法确定目标标签页', true)
    return
  }
  translateBtn.disabled = true
  setStatus(`${options.label}…`)
  const response = await send({
    type: 'translate:page',
    payload: {
      to: targetSelect.value,
      from: sourceSelect.value,
      service: serviceSelect.value,
      tabId: currentTabId,
      ...(options.area ? { area: options.area } : {}),
      ...(options.toPageEnd ? { toPageEnd: true } : {}),
    },
  })
  translateBtn.disabled = false
  setStatus(response.ok ? `${options.label}：已开始` : response.error.message, !response.ok)
  await loadPageStatus()
}

/** 切换双语 / 仅译文（与快捷键 `toggleOnlyTransation` 等价）。 */
async function toggleMode(): Promise<void> {
  const next = modeSelect.value === 'dual' ? 'translation' : 'dual'
  const response = await send({
    type: 'toggle:mode',
    payload: { mode: next, tabId: currentTabId ?? undefined },
  })
  if (response.ok) {
    modeSelect.value = next
    setStatus(next === 'dual' ? '已切换为双语对照' : '已切换为仅译文')
  } else {
    setStatus(response.error.message, true)
  }
  await loadPageStatus()
}

async function cancelTranslation(): Promise<void> {
  const response = await send<{ cancelled: boolean }>({
    type: 'translate:cancel',
    payload: { tabId: currentTabId ?? undefined },
  })
  setStatus(
    response.ok
      ? response.data.cancelled
        ? '已取消翻译'
        : '当前没有在途翻译'
      : response.error.message,
    !response.ok,
  )
  await loadPageStatus()
}

async function init(): Promise<void> {
  populateLanguages()
  await resolveTab()
  // 必须先填充服务列表再回填配置，否则重建 <option> 会丢掉当前值
  await populateServices()
  await loadFromConfig()
  await loadPageStatus()

  translateBtn.addEventListener('click', () =>
    void startTranslation({ area: 'body', label: '翻译整页' }),
  )
  toEndBtn.addEventListener('click', () =>
    void startTranslation({ toPageEnd: true, label: '翻译到页尾' }),
  )
  mainOnlyBtn.addEventListener('click', () =>
    void startTranslation({ area: 'main', label: '翻译正文' }),
  )
  toggleModeBtn.addEventListener('click', () => void toggleMode())
  cancelBtn.addEventListener('click', () => void cancelTranslation())
  el<HTMLButtonElement>('open-options').addEventListener('click', () => {
    void chrome.runtime.openOptionsPage()
  })

  for (const select of [targetSelect, sourceSelect, modeSelect, serviceSelect]) {
    select.addEventListener('change', () => void saveSettings())
  }

  // popup 打开期间持续刷新状态（关闭即随页面销毁）
  window.setInterval(() => void loadPageStatus(), 2000)
}

void init()
