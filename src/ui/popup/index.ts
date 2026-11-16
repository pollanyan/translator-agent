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
import { applyI18n, t } from '../i18n.ts'
import { AI_ASSISTANT_IDS } from '../../shared/providers/catalog-data.ts'

// 静态 HTML 文案按当前浏览器语言替换（保留中文 fallback，见 i18n.ts）。
applyI18n()

function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id)
  if (!node) throw new Error(t('ui_688e24ab', id))
  return node as T
}

const pageStatusEl = el<HTMLDivElement>('page-status')
const pageStatusAnnouncerEl = el<HTMLDivElement>('page-status-announcer')
const statusEl = el<HTMLDivElement>('status')
const serviceSelect = el<HTMLSelectElement>('service')
const targetSelect = el<HTMLSelectElement>('target-lang')
const sourceSelect = el<HTMLSelectElement>('source-lang')
const modeSelect = el<HTMLSelectElement>('mode')
const aiContextToggle = el<HTMLInputElement>('ai-context')
const siteModeSelect = el<HTMLSelectElement>('site-mode')
const assistantSelect = el<HTMLSelectElement>('assistant')
const popupVersion = el<HTMLSpanElement>('popup-version')
const moreDrawer = el<HTMLDivElement>('more-drawer')

/**
 * More 抽屉里的开关（原版常驻 4 项；2026-11-16 全量接线）。
 *
 * 此前 4 个键是**本项目自造**（`forceAll` / `navTranslate` /
 * `cacheTranslate` / `editTranslation`），只存不用 ⇒ 按复刻铁律属缺陷。
 * 现在统一读写原版键：
 * - `force-all`      → `translationArea` (`body` / `main`)
 * - `nav-translate`  → `generalRule.preTranslateLimiter["side.enableTranslate"]`
 * - `cache-translate`→ `cache.enabled`
 * - `edit-translation`→ `enableEditTranslation`
 *
 * 证据：`docs/process/MORE-DRAWER-REPLICA-PLAN.md` §1。
 */
const drawerToggles = {
  forceAll: el<HTMLInputElement>('force-all'),
  navTranslate: el<HTMLInputElement>('nav-translate'),
  cacheTranslate: el<HTMLInputElement>('cache-translate'),
  editTranslation: el<HTMLInputElement>('edit-translation'),
} as const

/** 最近一次读回的配置（开关 patch 需要带上完整的嵌套对象，见 config-store 的浅合并）。 */
let drawerSettings: Record<string, unknown> = {}

/** 由开关的语义键与勾选态生成 config:set 的 patch（原版键名）。 */
function drawerPatch(key: keyof typeof drawerToggles, checked: boolean): Record<string, unknown> {
  const rule = (drawerSettings.generalRule ?? {}) as Record<string, unknown>
  switch (key) {
    // B3：原版 `translationArea: he ? "body" : "main"`（popup.js:93736-93751）
    case 'forceAll':
      return { translationArea: checked ? 'body' : 'main' }
    // B4：原版 `generalRule["preTranslateLimiter.add"]["side.enableTranslate"]`
    // （popup.js:93767-93780）。本项目 background 是浅合并 ⇒ 直接构造完整键。
    case 'navTranslate': {
      const limiter = (rule.preTranslateLimiter ?? {}) as Record<string, unknown>
      return {
        generalRule: {
          ...rule,
          preTranslateLimiter: {
            ...limiter,
            'side.enableTranslate': checked,
          },
        },
      }
    }
    // B5：原版 `{cache: bool}`（popup.js:93786-93796）；本项目 schema 用
    // `cache.enabled` 布尔字段承载同一语义。
    case 'cacheTranslate': {
      const cache = (drawerSettings.cache ?? {}) as Record<string, unknown>
      return { cache: { ...cache, enabled: checked } }
    }
    // B6：原版 `config.enableEditTranslation`（popup.js:93681）
    case 'editTranslation':
      return { enableEditTranslation: checked }
  }
}

/**
 * More 抽屉里的**动作按钮**。
 *
 * 「立即翻译到页面底部」在原版是动作按钮而非开关
 * （popup.js:94051-94054 → `sendMessageToContent("translateToThePageEndImmediately")`）。
 */
const toPageEndBtn = el<HTMLButtonElement>('to-page-end')

/**
 * 快捷键格式化（2026-11-14 按原版 `Hn()` / `Q8()` / `AO` 复刻）。
 *
 * 原版（popup.js:14041-14079）：
 *  - `AO` 映射：Alt → ⌥、Command → ⌘、Ctrl → ⌃、Shift → ⇧；
 *  - 非 Mac 平台把 `Command` 改写为 `Ctrl`；
 *  - 主按钮显示形如「翻译 (⌥+A)」。
 */
const MAC_KEY_SYMBOLS: Record<string, string> = {
  Alt: '⌥',
  Command: '⌘',
  Ctrl: '⌃',
  Shift: '⇧',
}

/** 判断当前平台是否为 macOS（用于快捷键符号）。 */
function isMacPlatform(): boolean {
  return /Mac|iPhone|iPad/i.test(navigator.platform ?? navigator.userAgent ?? '')
}

/**
 * 把配置里的快捷键（如 `Alt+A`）格式化成显示用文本。
 *
 * @param shortcut 快捷键字符串（`Alt+A` / `Command+Shift+K`）
 */
export function formatShortcut(shortcut: string): string {
  const parts = shortcut
    .split('+')
    .map((p) => p.trim())
    .filter(Boolean)
  if (parts.length === 0) return ''
  return parts
    .map((part) => {
      const key = part === 'Command' && !isMacPlatform() ? 'Ctrl' : part
      return MAC_KEY_SYMBOLS[key] ?? key
    })
    .join('+')
}

/**
 * 从 manifest 读某个 command 的快捷键标注（§16.7：快捷键标注不硬编码）。
 *
 * @param commandId manifest.commands 里的键；缺省为翻译主按钮。
 */
function shortcutLabel(commandId = 'toggleTranslatePage'): string {
  try {
    const manifest = chrome.runtime.getManifest()
    const commands = (manifest.commands ?? {}) as Record<
      string,
      { suggested_key?: { default?: string } }
    >
    const shortcut = commands[commandId]?.suggested_key?.default
    if (!shortcut) return ''
    return ` (${formatShortcut(shortcut)})`
  } catch {
    return ''
  }
}

/** `[A]` 模式键的 title：基础文案（i18n）+ manifest 里的 `toggleOnlyTransation` 快捷键。 */
function updateModeButtonTitle(): void {
  toggleModeBtn.title = `${t('ui_010203a1')}${shortcutLabel('toggleOnlyTransation')}`
}

/**
 * 更新主按钮文案（2026-11-14 按原版 `oie()` popup.js:97243-97287）。
 *
 * 原版：未翻译 → 「翻译」；已翻译 / 出错 → 「显示原文」；
 * 并在后面拼快捷键标注（如「翻译 (⌥+A)」）。
 */
function updateTranslateButton(translated: boolean): void {
  const base = translated ? t('ui_1ecb4d10') : t('ui_23141370')
  translateBtn.textContent = `${base}${shortcutLabel()}`
}

/** 渲染 AI 专家下拉（原版 21 个预设；本地只有 id，正文由服务端下发）。 */
function renderAssistantOptions(): void {
  assistantSelect.textContent = ''
  for (const id of AI_ASSISTANT_IDS) {
    const option = document.createElement('option')
    option.value = id
    option.textContent = id === 'common' ? t('ui_8c44ee6a') : id
    assistantSelect.appendChild(option)
  }
}

/** 显示扩展版本号（footer 中间；原版 popup 的 `V {version}`）。 */
function renderPopupVersion(): void {
  try {
    popupVersion.textContent = `V ${chrome.runtime.getManifest().version}`
  } catch {
    popupVersion.textContent = ''
  }
}

const translateBtn = el<HTMLButtonElement>('translate')
const toggleModeBtn = el<HTMLButtonElement>('toggle-mode')
const cancelBtn = el<HTMLButtonElement>('cancel')

/** 当前标签页 id（popup 自己是 active tab，必须显式传给后台）。 */
let currentTabId: number | null = null
/** 当前标签页 URL（站点翻译偏好按 hostname 存）。 */
let currentTabUrl = ''
/** 当前页面翻译状态（主按钮双态用；原版 popup 的 pageStatus）。 */
let pageStatus: PageStatus = { translated: false, mode: 'dual', translatedCount: 0 }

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
  ['zh-CN', t('ui_93659150')],
  ['zh-TW', t('ui_1f7e4a4c')],
  ['en', 'English'],
  ['ja', t('ui_c12140a0')],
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
    return response ?? fail('no_response', t('ui_ab8be259'))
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

/** 用后台支持的服务列表填充「翻译服务」下拉（失败时保留 HTML 里的 google/bing）。 */
async function populateServices(): Promise<void> {
  const response = await send<{
    services: { id: string; name: string; group?: 'free' | 'pro' | 'custom' }[]
  }>({ type: 'services:list', payload: { includeHidden: true } })
  if (!response.ok || !response.data.services?.length) return
  const current = serviceSelect.value
  serviceSelect.textContent = ''
  // 原版按 free / pro / custom 分组渲染（<optgroup>）。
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
      // 显示友好名（原版语义：「微软翻译」「谷歌翻译」与配置好的服务名），
      // 后端缺 name 时回退 id。
      option.textContent = service.name || service.id
      optgroup.appendChild(option)
    }
    serviceSelect.appendChild(optgroup)
  }
  if (response.data.services.some((s) => s.id === current)) {
    serviceSelect.value = current
  }
}

async function resolveTab(): Promise<void> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  currentTabId = tab?.id ?? null
  currentTabUrl = tab?.url ?? ''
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
  drawerSettings = settings
  targetSelect.value = String(settings.targetLanguage ?? 'zh-CN')
  sourceSelect.value = String(settings.sourceLanguage ?? 'auto')
  modeSelect.value = String(settings.translationMode ?? 'dual')
  serviceSelect.value = String(settings.translationService ?? 'bing')
  // AI 专家（原版 popup 的 `field.assistant`）：只存/透传 id
  // （原版 21 个预设的提示词正文由服务端下发，本地没有）。
  assistantSelect.value = String(settings.assistantId ?? 'common')
  // More 抽屉的开关读回：统一用原版键（详见 drawerPatch 的注释）。
  const rule = (settings.generalRule ?? {}) as Record<string, unknown>
  const limiter = (rule.preTranslateLimiter ?? {}) as Record<string, unknown>
  const cache = (settings.cache ?? {}) as Record<string, unknown>
  drawerToggles.forceAll.checked = settings.translationArea === 'body'
  drawerToggles.navTranslate.checked = limiter['side.enableTranslate'] === true
  drawerToggles.cacheTranslate.checked = cache.enabled !== false
  drawerToggles.editTranslation.checked = settings.enableEditTranslation === true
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
        assistantId: assistantSelect.value,
      },
    },
  })
  if (!response.ok) setStatus(response.error.message, true)
}

/**
 * 渲染页面状态。
 *
 * 2026-11-12 无障碍整改：`#page-status` 由 2s 轮询刷新，原先带 `aria-live="polite"`，
 * 会让读屏软件每 2 秒重播一次「已译 N 段」。现在可见区不设 live，且内容未变化时
 * 不写 DOM；只有「开始翻译 / 翻译完成 / 出现错误」这类**状态跃迁**才写入 sr-only
 * 播报区（WCAG 4.1.3 状态消息，且不刷屏）。
 */
let lastStatusHtml = ''
let lastAnnouncedState = ''

function renderPageStatus(status: PageStatus | null): void {
  let html: string
  if (!status) {
    html = t('ui_31cb29a4')
  } else {
    const parts = [
      status.running ? t('ui_0735ecec') : status.translated ? t('ui_028d3d3d') : t('ui_0494f3dc'),
      t('ui_361bb39a', status.translatedCount),
      status.mode === 'dual' ? t('ui_7dc23478') : t('ui_ed3e914b'),
    ]
    if ((status.errorCount ?? 0) > 0) parts.push(t('ui_cff9b104', status.errorCount))
    html = parts.join(' · ')
  }

  // 避免 2s 轮询造成的无意义 DOM 写入（也避免读屏误判内容变化）
  if (html !== lastStatusHtml) {
    pageStatusEl.innerHTML = html
    lastStatusHtml = html
  }
  cancelBtn.disabled = !status?.running

  // 主按钮**双态**（原版 `oie()` popup.js:97243-97287）：
  // 未翻译 → 「翻译 (⌥+A)」；已翻译 → 「显示原文 (⌥+A)」。
  // 原版只有一个主按钮，靠文案本身指示当前动作 ⇒ 这里用 dataset 记录状态。
  pageStatus = status ?? { translated: false, mode: 'dual', translatedCount: 0 }
  updateTranslateButton(pageStatus.translated)
  translateBtn.dataset.state = pageStatus.translated ? 'restore' : 'translate'

  // 只在语义状态跃迁时播报，忽略 translatedCount 的持续增长
  const state = status
    ? `${status.running ? 'running' : status.translated ? 'done' : 'idle'}|${status.errorCount ?? 0}`
    : 'unavailable'
  if (state === lastAnnouncedState) return
  const first = lastAnnouncedState === ''
  lastAnnouncedState = state
  if (first) return // 首次打开不打断，初始文案已在可见区

  const announcement =
    state === 'unavailable'
      ? t('ui_94cf2dfc')
      : !status
        ? ''
        : status.running
          ? t('ui_c1ce4901')
          : (status.errorCount ?? 0) > 0
            ? t('ui_1d16ed84', status.errorCount)
            : status.translated
              ? t('ui_42609aaf', status.translatedCount)
              : t('ui_0494f3dc')
  if (announcement) pageStatusAnnouncerEl.textContent = announcement
}

async function loadPageStatus(): Promise<void> {
  if (currentTabId === null) return
  const status = await fetchStatus()
  renderPageStatus(status)
}

/** 取当前页面状态（失败返回 null）。 */
async function fetchStatus(): Promise<PageStatus | null> {
  if (currentTabId === null) return null
  const response = await send<PageStatus>({
    type: 'status:query',
    payload: { tabId: currentTabId },
  })
  return response.ok ? response.data : null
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
    setStatus(t('ui_fb132ea5'), true)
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
  setStatus(response.ok ? t('ui_8729a063', options.label) : response.error.message, !response.ok)
  await loadPageStatus()
}

/** 还原页面（显示原文）—— 原版主按钮在已翻译态的等价动作。 */
async function restoreOriginal(): Promise<void> {
  const response = await send({
    type: 'translate:cancel',
    payload: { tabId: currentTabId ?? undefined },
  })
  setStatus(response.ok ? t('ui_1ecb4d10') : response.error.message, !response.ok)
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
    setStatus(next === 'dual' ? t('ui_50962e8b') : t('ui_e1f279ff'))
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
        ? t('ui_8fbdf7c5')
        : t('ui_6dc88f3f')
      : response.error.message,
    !response.ok,
  )
  await loadPageStatus()
}

/** 读取 AI 精翻开关状态（原版 popup 的 `toggle-ai-context`）。 */
async function loadAiContext(): Promise<void> {
  // 服务级（2026-11-14）：读**当前服务**的 AI 通用设置。
  const response = await send<{ enableAiContext?: boolean }>({
    type: 'service-ai-settings:get',
    payload: { serviceId: serviceSelect.value },
  })
  // 防御式读取：后台异常返回（缺字段）时不能中断初始化 ——
  // 否则后续的 `loadPageStatus()` 永不执行，页面状态永远停在「正在读取…」。
  aiContextToggle.checked = response.ok && response.data.enableAiContext === true
}

/**
 * 站点翻译偏好（原版 popup 的「始终翻译本站 / 从不翻译本站」）。
 *
 * 原版是一个下拉（始终 / 从不）+ 一个开关，写 URL 规则；
 * 本项目简化为一个三态下拉（默认 / 始终 / 从不），写独立存储。
 */
async function loadSitePreference(): Promise<void> {
  const response = await send<{ current?: 'always' | 'never' | null }>({
    type: 'site-preference:get',
    payload: { hostname: currentHostname() },
  })
  siteModeSelect.value = response.ok ? (response.data.current ?? 'default') : 'default'
}

/** 当前标签页的 hostname（取不到时用空串）。 */
function currentHostname(): string {
  const url = currentTabUrl
  if (!url) return ''
  try {
    return new URL(url).hostname
  } catch {
    return ''
  }
}

/** 写入站点翻译偏好。 */
async function saveSitePreference(): Promise<void> {
  const hostname = currentHostname()
  if (!hostname) {
    setStatus(t('ui_844adab9'), true)
    return
  }
  const mode = siteModeSelect.value as 'always' | 'never' | 'default'
  const response = await send({
    type: 'site-preference:set',
    payload: { hostname, mode },
  })
  if (!response.ok) {
    setStatus(response.error.message, true)
    return
  }
  setStatus(t('ui_cdfab96f'))
  // `always` ⇒ 立即翻译当前页（原版：勾选后本页即翻译）
  if (mode === 'always') {
    await startTranslation({ area: 'body', label: t('ui_5985a1ee') })
  }
}

async function init(): Promise<void> {
  populateLanguages()
  renderAssistantOptions()
  renderPopupVersion()
  // `[A]` 模式键 title 的快捷键标注从 manifest 动态读（§16.7，不硬编码）。
  updateModeButtonTitle()
  await resolveTab()
  // 必须先填充服务列表再回填配置，否则重建 <option> 会丢掉当前值
  await populateServices()
  await loadFromConfig()
  await loadAiContext()
  await loadSitePreference()
  await loadPageStatus()

  translateBtn.addEventListener('click', () => {
    // 主按钮（2026-11-14 按原版 `oie()` 恢复**双态**）：
    // 未翻译 → 「翻译」；已翻译 → 「显示原文」。
    //
    // ⚠️ **点击时重新查一次状态**（原版也这么做），不要用 2s 轮询的缓存 ——
    // 缓存可能过期（刚翻译完 / 刚还原完），会导致点了没反应或动作反了。
    // 按钮文案本身就是双态指示（由 2s 轮询刷新）：
    //   「翻译」⇒ 翻译；「显示原文」⇒ 还原。
    // ⚠️ 不用缓存的 pageStatus 判定 —— 缓存可能过期；
    // 也不用点击时再查状态 —— 那会多消耗一次状态查询（原版没这么做）。
    if (translateBtn.dataset.state === 'restore') {
      void restoreOriginal()
      return
    }
    void startTranslation({ area: 'body', label: t('ui_5985a1ee') })
  })
  toggleModeBtn.addEventListener('click', () => void toggleMode())
  cancelBtn.addEventListener('click', () => void cancelTranslation())
  el<HTMLButtonElement>('open-options').addEventListener('click', () => {
    void chrome.runtime.openOptionsPage()
  })
  // 「翻译服务设置」：直达配置的翻译服务分区（原版 popup 的
  // `openOptionsPage(false, "#services")` 深链口径）。
  el<HTMLButtonElement>('open-services')?.addEventListener('click', () => {
    void (async () => {
      const url = `${chrome.runtime.getURL('options.html')}#services`
      await chrome.tabs.create({ url })
    })()
  })

  // 「更多功能」抽屉（原版 Fm()）
  el<HTMLButtonElement>('open-more').addEventListener('click', () => {
    moreDrawer.hidden = false
  })
  el<HTMLButtonElement>('more-close').addEventListener('click', () => {
    moreDrawer.hidden = true
  })
  // 抽屉开关：按原版键写入配置（B3～B6，详见 drawerPatch）。
  for (const [key, input] of Object.entries(drawerToggles)) {
    input.addEventListener('change', () => {
      void (async () => {
        const response = await send({
          type: 'config:set',
          payload: { patch: drawerPatch(key as keyof typeof drawerToggles, input.checked) },
        })
        if (!response.ok) {
          input.checked = !input.checked
          setStatus(response.error.message, true)
        } else {
          // 更新缓存的 settings，避免下一次开关 patch 丢掉上一次的嵌套改动。
          const value = (response as { data?: { value?: Record<string, unknown> } }).data?.value
          if (value) drawerSettings = value
          // 原版 B4：`setTimeout(() => sendMessageToContent("translatePage"), 100)`
          // —— 侧栏翻译范围变了 ⇒ 100 ms 后重翻一次让改动生效。
          if (key === 'navTranslate' && currentTabId !== null) {
            setTimeout(() => {
              void send({
                type: 'translate:page',
                payload: {
                  to: targetSelect.value,
                  from: sourceSelect.value,
                  service: serviceSelect.value,
                  tabId: currentTabId,
                  area: drawerSettings.translationArea === 'main' ? 'main' : undefined,
                },
              })
            }, 100)
          }
          // 原版 B6：`sendMessageToContent("toggleEnableEditTranslation", false, he)`
          // —— 立即把 contenteditable 状态同步给当前页已有的译文容器。
          if (key === 'editTranslation' && currentTabId !== null) {
            void send({
              type: 'edit:toggle',
              payload: { enabled: input.checked, tabId: currentTabId },
            })
          }
        }
      })()
    })
  }

  // 「立即翻译到页面底部」（原版 More 抽屉动作项，popup.js:94051-94054）
  toPageEndBtn.addEventListener(
    'click',
    () => void startTranslation({ toPageEnd: true, label: t('ui_40acfe5f') }),
  )
  // 「翻译正文」（原版 v1.34.4 已标【已废弃】，popup 无此按钮；
  //   本项目保留后台 area=main 能力，放在 More 抽屉里）
  el<HTMLButtonElement>('main-only').addEventListener(
    'click',
    () => void startTranslation({ area: 'main', label: t('ui_21c2d746') }),
  )

  // 功能按钮组（原版 WR() popup.js:92699-92826）：
  // ⚠️ 原版 4 项 = 文档翻译 / 文本翻译 / 鼠标悬停 / 划词翻译；前两项点开的是
  //    独立页（PDF·ePub 文档翻译、文本翻译工作台）⇒ SPEC §3.2 明确排除
  //    **PDF 翻译** ⇒ 本版只保留「鼠标悬停」「划词翻译」两项。
  // ⚠️ 划词翻译与鼠标悬停的**翻译逻辑**是第二优先级（用户 2026-11-14），
  //    这里先给按钮并给出明确反馈，不摆「点了没反应」的空壳。
  el<HTMLButtonElement>('hover-translate').addEventListener('click', () => {
    setStatus(t('ui_e70a0ef0'))
  })
  el<HTMLButtonElement>('selection-translate').addEventListener('click', () => {
    setStatus(t('ui_e70a0ef0'))
  })

  // AI 精翻开关（原版 popup 的 `toggle-ai-context`；原版是会员功能，
  // 本项目不设门槛 —— 会员才可用的能力直接可用）。
  aiContextToggle.addEventListener('change', () => {
    void (async () => {
      // 2026-11-14 服务级改造：原版 popup 的这个开关写的是
      // `translationServices[当前服务].enableAIContext`（**当前服务那一份**），
      // 不是全局 ⇒ 这里走 `service-ai-settings:set`。
      const response = await send({
        type: 'service-ai-settings:set',
        payload: {
          serviceId: serviceSelect.value,
          patch: { enableAiContext: aiContextToggle.checked },
        },
      })
      if (!response.ok) {
        aiContextToggle.checked = !aiContextToggle.checked
        setStatus(response.error.message, true)
      }
    })()
  })

  for (const select of [targetSelect, sourceSelect, modeSelect, serviceSelect]) {
    select.addEventListener('change', () => void saveSettings())
  }
  // AI 专家（原版 popup 的 `field.assistant` 下拉）：
  // 原版 21 个预设的**提示词正文**由服务端下发，本地只有 id ⇒ 只存/透传 id。
  assistantSelect.addEventListener('change', () => void saveSettings())
  // 站点翻译偏好（原版「始终翻译本站 / 从不翻译本站」）
  siteModeSelect.addEventListener('change', () => void saveSitePreference())

  // popup 打开期间持续刷新状态（关闭即随页面销毁）
  window.setInterval(() => void loadPageStatus(), 2000)
  // 窗口重新获得焦点时也立即刷新一次：popup 常在用户「翻译完页面 → 再打开
  // popup」的场景下复用同一个窗口实例，2s 轮询可能还没跑到。
  window.addEventListener('focus', () => void loadPageStatus())
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void loadPageStatus()
  })
}

void init()
