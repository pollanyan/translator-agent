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
import { applyI18n, loadUiLocale, t } from '../i18n.ts'
import { isInterfaceLanguage } from '../../shared/interface-languages.ts'
import { AI_ASSISTANT_IDS } from '../../shared/providers/catalog-data.ts'
import { LANGUAGES, languageLabel, orderLanguages } from '../../shared/languages.ts'
import { normalizeLangCode } from '../../shared/lang.ts'
import { filterTargetLanguagesForService } from '../../shared/service-langs.ts'
import { readRecentLanguages, rememberRecentLanguage } from '../../shared/recent-languages.ts'
import {
  mountLanguagePicker,
  type LanguagePickerHandle,
  type LanguagePickerItem,
} from '../components/language-picker.ts'
import {
  applySiteUrlPatternMode,
  isAlwaysTranslateUrl,
  isNeverTranslateUrl,
} from '../../shared/site-url-pattern.ts'

// 静态 HTML 文案按当前浏览器语言替换（保留中文 fallback，见 i18n.ts）。
applyI18n()

function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id)
  if (!node) throw new Error(t('ui_688e24ab', id))
  return node as T
}

// 2026-11-17：状态从独立条目精简为 footer 中栏「已译 N 段」
const pageStatusCompact = el<HTMLSpanElement>('page-status-compact')
const pageStatusAnnouncerEl = el<HTMLDivElement>('page-status-announcer')
const statusEl = el<HTMLDivElement>('status')
const serviceSelect = el<HTMLSelectElement>('service')
// 2026-11-25（D-028）：原版 popup 的源/目标语言是**自定义可搜索下拉**
// （`Y9()` popup.js:83576 + `gm()` :82972，底部抽屉形态），不是原生 `<select>`。
// DOM 逐字对齐原版 `h(jP, {...})`（`popup-entry-auto/popup.js:3111350`）：
// `div.translate-language-row > [源选择器, img.translate-language-arrow, 目标选择器]`
// ⇒ 两个选择器直接挂在语言行上（中间是箭头），不裹额外容器。
const langPair = el<HTMLDivElement>('lang-pair')
const langArrow = langPair.querySelector('.lang-arrow')

/**
 * 源/目标语言选择器（原版 popup `Y9()`，`popup.js:83576`）。
 *
 * - 源语言：原版 `zee()`（`:83893`）—— 列表 = 完整码表 `Kr`（含 auto），
 *   `priorityLanguages: ['auto','en']`、`recentLanguageScope: 'source'`、
 *   `pinCheckedLanguages: false`、抽屉标题 = 「源语言」；
 * - 目标语言：原版 `Hee()`（`:83927`）—— 列表 = **当前服务支持的语言去掉 auto**，
 *   `strictSupportedLanguages: true`、`priorityLanguages: [界面语言]`、
 *   `recentLanguageLimit: 5`、抽屉标题 = 「目标语言」。
 *
 * ⚠️ 原版 `pm()`（`:83845`）的怪癖：若目标语言支持列表 ≤ 30 条，
 * **源语言列表也收敛成同一份**（`a = o.indexOf('auto') >= 0 ? o : ['auto', ...o]`）。
 */
/**
 * 源/目标语言选择器句柄。
 *
 * 2026-11-25（F-078）：**不在模块顶层创建**，改由 `setupLanguagePickers()` 在
 * `init()` 里创建 —— 面板文案语言由 `config.interfaceLanguage` 决定
 * （原版 `background/KC.js:1692-1698` + `options/entry.js:204076`），
 * 必须先载入 locale 覆盖表再建，否则搜索框 placeholder / aria-label 会是旧语言。
 */
let sourcePicker: LanguagePickerHandle
let targetPicker: LanguagePickerHandle

function setupLanguagePickers(): void {
  sourcePicker = mountLanguagePicker(
    langPair,
    {
      id: 'source-lang-cell',
      variant: 'popup',
      className: 'popup-source-language',
      items: [],
      value: 'auto',
      searchPlaceholder: t('ui_4b7e91c3'),
      drawerTitle: t('ui_7f3a91c2'),
      ariaLabel: t('ui_7f3a91c2'),
      onChange: (value) => {
        void (async () => {
          recentLanguages.source = await rememberRecentLanguage('source', value)
          populateLanguages(serviceSelect.value)
          await saveSettings()
        })()
      },
    },
    langArrow,
  )
  targetPicker = mountLanguagePicker(langPair, {
    id: 'target-lang-cell',
    variant: 'popup',
    className: 'popup-target-language',
    items: [],
    value: 'zh-CN',
    searchPlaceholder: t('ui_4b7e91c3'),
    drawerTitle: t('ui_1d3f8a52'),
    ariaLabel: t('ui_1d3f8a52'),
    onChange: (value) => {
      void (async () => {
        recentLanguages.target = await rememberRecentLanguage('target', value)
        populateLanguages(serviceSelect.value)
        await saveSettings()
      })()
    },
  })
}
// 2026-11-17：popup 不再有「译文偏好」下拉（移到设置页）；翻译模式由 [A] 按钮
// 通过 toggle:mode 维护，这里用一个变量跟踪当前值，避免依赖已删除的 DOM。
let currentMode: 'dual' | 'translation' = 'dual'
const aiContextToggle = el<HTMLInputElement>('ai-context')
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

/**
 * 「最近使用的语言」（原版 `RE()` 的 `d` 段 —— 见
 * `src/shared/languages.ts::orderLanguages`）。
 *
 * 原版 popup 打开时读一次（`Z3()`，`popup.js:83612`），选中语言时写一次
 * （`J3(a[0], "source")`，`:83920`；目标语言由 `jee()` 写 `saveRecentLanguage(value,
 * "target")`，`:83806`）。存储键见 `src/shared/recent-languages.ts`。
 */
const recentLanguages: { source: string[]; target: string[] } = { source: [], target: [] }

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

/** 当前标签页 id（popup 自己是 active tab，必须显式传给后台）。 */
let currentTabId: number | null = null
/** 当前标签页 URL（原版 popup 的 `currentUrl`；站点偏好按 hostname 存）。 */
let currentTabUrl: string | null = null
/** 当前标签页 URL（站点翻译偏好按 hostname 存）。 */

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

/**
 * 界面语言（原版 `interfaceLanguage`：未配置时取浏览器界面语言，
 * `content_main/mK_2.js:226-229` `getBrowserInterfaceLanguage()`）。
 * 语言名按它选本地化变体（原版 `Ht()`，`options/nn.js:28-58`）。
 */
function interfaceLanguage(): string {
  try {
    return chrome.i18n.getUILanguage() || 'zh-CN'
  } catch {
    return 'zh-CN'
  }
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

function setStatus(text: string, isError = false): void {
  statusEl.textContent = text
  statusEl.classList.toggle('error', isError)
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
  const browser = chrome.i18n.getUILanguage()
  if (locale === browser) return
  if (await loadUiLocale(locale)) applyI18n(document)
}

/**
 * 填充源/目标语言下拉（原版 `Kr`，`popup/popup.js:10005`，128 个语言码；
 * 标签用 `Ht()` 同款规则 —— 见 `src/shared/languages.ts`）。
 *
 * 排序与内容对齐原版：
 * - 源语言下拉：原版 `zee()`（`popup.js:83893-83921`）——
 *   `priorityLanguages: ["auto","en"]`、`recentLanguageScope: "source"`、
 *   **不传** `recentLanguageLimit` ⇒ 最近使用不限条数（存储本身封顶 10），
 *   且含「自动检测」；
 * - 目标语言下拉：原版 `pm()`（`popup.js:83845-83858`）+ `Hee()`（`:83927-83952`）——
 *   ① 先按**当前服务支持的语言**过滤（`kP()` → `W9()`/`EP()`，
 *   `popup.js:77652` / `:77635-77650`，查服务类的 `static langMap`
 *   ⇒ `src/shared/service-langs.ts`；服务没有语言表（原版 openai）⇒ 不过滤）；
 *   ② 再**去掉 `auto`**（原版 `i = o.filter((c) => c !== "auto")`）；
 *   ③ 最后按 `RE()` 排序：`priorityLanguages: [界面语言]`、`recentLanguageLimit: 5`。
 *
 * 原版两处下拉都是**自定义**组件（带搜索框，`popup.js:83680` 的
 * `imt-search-languages-css`）⇒ 2026-11-25 起由
 * `src/ui/components/language-picker.ts` 渲染（D-028 收尾）。
 */
function populateLanguages(serviceId = serviceSelect.value): void {
  const uiLanguage = interfaceLanguage()
  // 原版的优先段用**界面语言**（`ctx.config.interfaceLanguage`，
  // `popup.js:83946`），我们没有这个配置项 ⇒ 取浏览器界面语言并归一到码表
  // （`normalizeLangCode`：en-US → en、zh-CN → zh-CN……）。
  const uiLanguageCode = normalizeLangCode(uiLanguage)
  const codes = LANGUAGES.map((lang) => lang.code)
  // 当前目标语言（重填选项时不能丢）
  const currentTarget = targetPicker.getValue()
  const supportedTargets = filterTargetLanguagesForService(serviceId, codes, currentTarget)
  // 原版 `pm()`（`popup.js:83845`）的怪癖：目标语言支持列表 ≤ 30 条时，
  // **源语言列表也收敛成同一份**（`a = o.indexOf('auto') >= 0 ? o : ['auto', ...o]`）。
  const sourceScope =
    supportedTargets.length <= 30
      ? supportedTargets.includes('auto')
        ? supportedTargets
        : ['auto', ...supportedTargets]
      : codes
  const sourceCodes = orderLanguages(sourceScope, uiLanguage, {
    priorityLanguages: ['auto', 'en'],
    recentLanguages: recentLanguages.source,
    recentLimit: 10,
  })
  const targetCodes = orderLanguages(
    supportedTargets.filter((code) => code !== 'auto'),
    uiLanguage,
    {
      priorityLanguages: [uiLanguageCode],
      recentLanguages: recentLanguages.target,
      recentLimit: 5,
    },
  )
  const toItems = (list: readonly string[]): LanguagePickerItem[] =>
    list.map((code) => ({ value: code, label: sourceItemLabel(code, uiLanguage) }))
  sourcePicker.setItems(toItems(sourceCodes))
  targetPicker.setItems(toItems(targetCodes))
  if (currentTarget) targetPicker.setValue(currentTarget)
}

/**
 * 源语言列表项的显示名（原版 `Y9()` 的 `W` 变量，`popup.js:83590-83600`）：
 * - 普通语言码：`Xi(code, interfaceLanguage)`（本地化名 + 原生名后缀）；
 * - 选中「自动检测」且已知页面语言：**`${页面语言名} (${t("languages.auto")})`**
 *   （原版 `autoDetectDisplayStyle: "parentheses"`，`popup.js:83903`）。
 *
 * 原版 `languages.auto`：zh-CN =「自动检测」/ en =「Auto」
 * （`~/translator-agent-original-plugin/locales.json`）。
 */
/** 上一次渲染时已知的页面语言（避免 2s 轮询重复重建语言列表）。 */
let lastDetectedSourceLanguage = ''

function sourceItemLabel(code: string, uiLanguage: string): string {
  const detected = pageStatus?.sourceLanguage ?? ''
  if (code === 'auto' && detected && detected !== 'auto') {
    return `${languageLabel(detected, uiLanguage)} (${languageLabel('auto', uiLanguage)})`
  }
  return languageLabel(code, uiLanguage)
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
  // ⚠️ 2026-11-17 回归修复：扩展页面自身不能当翻译目标。
  // 当 popup 作为独立页面打开（或某些 headless/多窗口场景），active tab 查询
  // 可能返回 chrome-extension:// 页面 ⇒ 给它发 translate:start 会报
  // "Could not establish connection. Receiving end does not exist."（content 未注入）。
  // 过滤扩展页 + 无网址页，只保留真正可注入 content script 的网页标签。
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true })
  const target = tabs.find(
    (t) => t.id !== undefined && t.url && !t.url.startsWith('chrome-extension://'),
  )
  currentTabId = target?.id ?? null
  currentTabUrl = target?.url ?? null
}

/**
 * 当前 URL 是否可翻译（原版 `yi()`，popup.js:93263-93275）。
 *
 * 原版口径：
 * - 协议必须是 http/https/file/data 之一（`woe` 集合，popup.js:93228）；
 * - 不能是 PDF（`x0()`：pathname 以 .pdf 结尾，或 data:application/pdf）；
 * - 不能是 Edge 扩展商店 / Chrome 网上应用店 / Firefox 的 mozilla.org 页面。
 * 原版对「扩展自身页面」返回 true（`O6()`），本项目扩展页已被 resolveTab 过滤。
 */
function isTranslatableUrl(url: string | null): boolean {
  if (!url) return false
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return false
  }
  if (!['http:', 'https:', 'file:', 'data:'].includes(parsed.protocol)) return false
  // PDF：路径以 .pdf 结尾，或 data:application/pdf
  if (parsed.protocol === 'data:') {
    const head = (parsed.pathname.split(',')[0] ?? '').toLowerCase().split(';')[0]
    return head !== 'application/pdf'
  }
  if (parsed.pathname.toLowerCase().endsWith('.pdf')) return false
  // 扩展商店页（Edge / Chrome）
  if (url.startsWith('https://microsoftedge.microsoft.com/addons/')) return false
  if (url.startsWith('https://chromewebstore.google.com/')) return false
  return true
}

/**
 * 「当前网站翻译设置」三态（跟随全局 / 自动翻译 / 不自动翻译）。
 *
 * 原版 `Fm()` 抽屉第一行（popup.js:93946-93958）用 `na()` 分段选择器，
 * 状态来自 `translationUrlPattern.matches/excludeMatches`，
 * 写入走 `H(he)`（popup.js:93829-93869）：
 * - always  ⇒ 移除当前 URL 的排除项 + 把 hostname 加进 matches；
 * - never   ⇒ 移除当前 URL 的匹配项 + 把 hostname 加进 excludeMatches；
 * - nothing ⇒ 两边都移除当前 URL。
 * 本项目用独立的站点偏好存储（hostname → always/never/default）承载同一语义
 * （见 `src/background/config-store.ts::setSitePreference`）。
 *
 * 原版联动（popup.js:93866-93877）：
 * - always + 页面未翻译 ⇒ 100 ms 后翻整页；
 * - never  + 页面已翻译 ⇒ 100 ms 后还原（显示原文）。
 */
const siteTranslateSection = el<HTMLDivElement>('site-translate-setting')
const siteTranslateOptions = el<HTMLDivElement>('site-translate-options')
type SiteMode = 'nothing' | 'always' | 'never'

/**
 * 「译文偏好」（原版 More 抽屉**第二行**，`popup/popup.js:93959-93980`）。
 *
 * 原版行序（`Fm()`）：
 * `currentSiteTranslateSetting` → `translationPreference` → `alwaysTranslateSomeLanguage`
 * → `autoEnableSubtitle` → `forceTranslateAll` → `enableFloatBall` → `enableNavTranslate`
 * → 缓存行 → `tempEditTranslation` → Side Panel → `translateToThePageEndImmediately`
 * → `aiTermsSetting`。
 *
 * 本行 = 双语对照 / 仅译文 两个选项（原版 `x`：`{name:"dual",icon:xu}` /
 * `{name:"translation",icon:vu}`，标签取 `translationMode.dual` / `translationMode.translation`）。
 * 点选行为原版 `ge(he)`（popup.js:93965）：写 `translationMode` 配置 +
 * 给内容脚本发 `switchTranslationMode` —— 本项目走同一条 `toggle:mode` 消息
 * （后台 `toggle:mode` 同样写 `translationMode` 并广播 `mode:changed`）。
 *
 * ⚠️ 原版两个选项**带 24×24 SVG 图标**，但项目禁区不允许搬运原插件图标
 * ⇒ 本项目用纯文字标签（主区的 `[A]` 模式按钮同样是自有字形）。
 */
const translationPreferenceOptions = el<HTMLDivElement>('translation-preference-options')
type TranslationMode = 'dual' | 'translation'

/**
 * 「总是翻译 {语言} 页面」（原版 More 抽屉**第三行**，`popup/popup.js:93982-93988`）。
 *
 * 原版逻辑（popup.js:93946-93988 的 `Ae` / `P` / `O`）：
 * - 整行**仅在「当前页语言 ≠ auto」时出现**（`Ae = currentLang && currentLang !== "auto"`）；
 * - 勾选状态 = `translationLanguagePattern.matches.includes(currentLang)`（`P`）；
 * - 标签 = `t_1("alwaysTranslateSomeLanguage", {language})`，其中 `language` 取
 *   `Xi(currentLang, ctx.config.interfaceLanguage, false, true)` = **本地化语言名**（不带原生名后缀）；
 * - 勾上（`O` 的 true 分支）：`matches` 加该语言（`ca` 去重追加）+ `excludeMatches` 删该语言（`da`）；
 * - 取消（`O` 的 false 分支）：`matches` 与 `excludeMatches` **都**删该语言。
 *
 * 本项目对应字段 = 顶层 `translationLanguagePattern`（原版同名，出厂两个数组都是空的
 * ⇒ 默认不生效）；内容脚本侧已接线：
 * - 页面级：命中 `matches` 且页面语言 ≠ 目标语言 ⇒ 自动翻译（`mpt()` @111705-111710 + `Ahe()` @46930）；
 * - 段落级：段落语言命中 `excludeMatches` ⇒ 该段不翻译（`s2()` @10277 的 `h.some(...)`）。
 */
const alwaysTranslateLangRow = el<HTMLDivElement>('always-translate-lang-row')
const alwaysTranslateLangText = el<HTMLSpanElement>('always-translate-lang-text')
const alwaysTranslateLangToggle = el<HTMLInputElement>('always-translate-lang')

function renderAlwaysTranslateLang(): void {
  const lang = pageStatus?.sourceLanguage ?? ''
  const visible = !!lang && lang !== 'auto'
  alwaysTranslateLangRow.hidden = !visible
  if (!visible) return
  const pattern = (drawerSettings?.translationLanguagePattern ?? {}) as {
    matches?: string[]
    excludeMatches?: string[]
  }
  alwaysTranslateLangToggle.checked = (pattern.matches ?? []).includes(lang)
  alwaysTranslateLangText.textContent = t(
    'ui_0e61bb6e',
    languageLabel(lang, interfaceLanguage(), true),
  )
}

async function applyAlwaysTranslateLang(enabled: boolean): Promise<void> {
  const lang = pageStatus?.sourceLanguage ?? ''
  if (!lang || lang === 'auto') return
  const pattern = (drawerSettings?.translationLanguagePattern ?? {}) as {
    matches?: string[]
    excludeMatches?: string[]
  }
  const matches = new Set(pattern.matches ?? [])
  const excludeMatches = new Set(pattern.excludeMatches ?? [])
  if (enabled) {
    matches.add(lang)
    excludeMatches.delete(lang)
  } else {
    matches.delete(lang)
    excludeMatches.delete(lang)
  }
  const response = await send({
    type: 'config:set',
    payload: {
      patch: {
        translationLanguagePattern: {
          matches: [...matches],
          excludeMatches: [...excludeMatches],
        },
      },
    },
  })
  if (!response.ok) {
    setStatus(response.error.message, true)
    return
  }
  drawerSettings.translationLanguagePattern = {
    matches: [...matches],
    excludeMatches: [...excludeMatches],
  }
  renderAlwaysTranslateLang()
}

function renderTranslationPreference(mode: TranslationMode): void {
  for (const option of translationPreferenceOptions.querySelectorAll<HTMLElement>(
    '.popup-drawer-trigger-option',
  )) {
    const selected = option.dataset.translationMode === mode
    option.classList.toggle('popup-drawer-trigger-option-selected', selected)
    option.setAttribute('aria-checked', String(selected))
  }
}

async function applyTranslationPreference(mode: TranslationMode): Promise<void> {
  const response = await send({
    type: 'toggle:mode',
    payload: { mode, tabId: currentTabId ?? undefined },
  })
  if (!response.ok) {
    setStatus(response.error.message, true)
    return
  }
  currentMode = mode
  renderTranslationPreference(mode)
  setStatus(mode === 'dual' ? t('ui_50962e8b') : t('ui_e1f279ff'))
  await loadPageStatus()
}

function renderSiteMode(mode: SiteMode): void {
  for (const option of siteTranslateOptions.querySelectorAll<HTMLElement>(
    '.popup-drawer-trigger-option',
  )) {
    const selected = option.dataset.siteMode === mode
    option.classList.toggle('popup-drawer-trigger-option-selected', selected)
    option.setAttribute('aria-checked', String(selected))
  }
}

/**
 * 「当前网站翻译设置」三态（always / never / nothing）。
 *
 * 2026-11-25：载体从**独立的站点偏好存储**改为**顶层配置**
 * `translationUrlPattern`（原版机制）。
 *
 * 原版逐字证据（`recovery-v1.34.4-unpack/wakaru-unpack/`）：
 * - 判定：`hk()`（`popup-entry-auto/popup.js:82142-82147`）
 *   ⇒ `st(currentUrl, matches) && !st(currentUrl, excludeMatches)`；
 *   「从不翻译」判定见内容脚本 `Dot()`（`content_main/entry.js:64378`）。
 * - 写入：`H(he)`（`popup-entry-auto/popup.js:93838-93852`）
 *   always ⇒ hostname 进 `matches`、并剔除命中当前网址的 `excludeMatches` 项；
 *   never  ⇒ hostname 进 `excludeMatches`、并剔除命中当前网址的 `matches` 项；
 *   跟随全局 ⇒ 两边都剔除。
 */
async function loadSitePreference(): Promise<void> {
  // 原版整行只在「当前 URL 可翻译」时出现（`De = currentUrl && yi(currentUrl)`，
  // popup.js:93947）。
  const translatable = isTranslatableUrl(currentTabUrl)
  siteTranslateSection.hidden = !translatable
  if (!translatable) return
  const url = currentTabUrl ?? ''
  let hostname = ''
  try {
    hostname = new URL(url).hostname
  } catch {
    hostname = ''
  }
  if (!hostname) {
    siteTranslateSection.hidden = true
    return
  }
  const response = await send<{ value: Record<string, unknown> }>({
    type: 'config:get',
    payload: {},
  })
  if (!response.ok) return
  const pattern = (response.data.value as { translationUrlPattern?: unknown }).translationUrlPattern
  renderSiteMode(
    isAlwaysTranslateUrl(url, pattern)
      ? 'always'
      : isNeverTranslateUrl(url, pattern)
        ? 'never'
        : 'nothing',
  )
}

async function applySitePreference(mode: SiteMode): Promise<void> {
  if (!currentTabUrl) return
  let hostname = ''
  try {
    hostname = new URL(currentTabUrl).hostname
  } catch {
    return
  }
  if (!hostname) return
  const current = await send<{ value: Record<string, unknown> }>({
    type: 'config:get',
    payload: {},
  })
  if (!current.ok) {
    setStatus(current.error.message, true)
    return
  }
  const pattern = (current.data.value as { translationUrlPattern?: unknown }).translationUrlPattern
  const next = applySiteUrlPatternMode(
    pattern,
    currentTabUrl,
    mode === 'nothing' ? 'default' : mode,
  )
  const response = await send({
    type: 'config:set',
    payload: { patch: { translationUrlPattern: next } },
  })
  if (!response.ok) {
    setStatus(response.error.message, true)
    return
  }
  renderSiteMode(mode)
  // 原版联动（popup.js:93866-93877）
  if (mode === 'always' && !pageStatus?.translated) {
    setTimeout(() => {
      void startTranslation({ label: t('ui_5985a1ee') })
    }, 100)
  } else if (mode === 'never' && pageStatus?.translated) {
    setTimeout(() => {
      void restoreOriginal()
    }, 100)
  }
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
  const serviceId = String(settings.translationService ?? 'bing')
  serviceSelect.value = serviceId
  targetPicker.setValue(String(settings.targetLanguage ?? 'zh-CN'))
  sourcePicker.setValue(String(settings.sourceLanguage ?? 'auto'))
  // 2026-11-24（D-028 部分对齐）：目标语言下拉按当前服务过滤，
  // 必须在**设好选中值之后**重填，否则当前语言会从选项里消失。
  populateLanguages(serviceId)
  currentMode = settings.translationMode === 'translation' ? 'translation' : 'dual'
  renderTranslationPreference(currentMode)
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
  // 「总是翻译 {语言} 页面」的勾选态依赖 `translationLanguagePattern.matches`（原版 `P`）。
  renderAlwaysTranslateLang()
}

/** 保存下拉框改动。 */
async function saveSettings(): Promise<void> {
  const response = await send({
    type: 'config:set',
    payload: {
      patch: {
        targetLanguage: targetPicker.getValue(),
        sourceLanguage: sourcePicker.getValue(),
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
 * 2026-11-12 无障碍整改：状态（现为 `#page-status-compact`）由 2s 轮询刷新，原先带 `aria-live="polite"`，
 * 会让读屏软件每 2 秒重播一次「已译 N 段」。现在可见区不设 live，且内容未变化时
 * 不写 DOM；只有「开始翻译 / 翻译完成 / 出现错误」这类**状态跃迁**才写入 sr-only
 * 播报区（WCAG 4.1.3 状态消息，且不刷屏）。
 */
let lastStatusHtml = ''
let lastAnnouncedState = ''

function renderPageStatus(status: PageStatus | null): void {
  // 2026-11-17：原版 popup 无状态条，用户要求 footer 只显示精简「已译 N 段」。
  const count = status?.translatedCount ?? 0
  const html = status ? `已译 ${count} 段` : t('ui_31cb29a4')

  // 避免 2s 轮询造成的无意义 DOM 写入
  if (html !== lastStatusHtml) {
    pageStatusCompact.textContent = html
    lastStatusHtml = html
  }

  // 主按钮**双态**（原版 `oie()` popup.js:97243-97287）：
  // 未翻译 → 「翻译 (⌥+A)」；已翻译 → 「显示原文 (⌥+A)」。
  // 原版只有一个主按钮，靠文案本身指示当前动作 ⇒ 这里用 dataset 记录状态。
  pageStatus = status ?? { translated: false, mode: 'dual', translatedCount: 0 }
  updateTranslateButton(pageStatus.translated)
  translateBtn.dataset.state = pageStatus.translated ? 'restore' : 'translate'
  // 「总是翻译 {语言} 页面」整行的可见性/勾选态依赖页面语言（原版 `Ae` / `P`）。
  renderAlwaysTranslateLang()
  // 原版 popup 的源语言触发器在「自动检测」时显示 `页面语言 (自动检测)`
  // （`Y9()` 的 `W`，`popup.js:83590-83600`）⇒ 页面语言到位后要刷新源语言列表标签。
  // 只在**页面语言变化**时重填（状态是 2s 轮询，不能每次都重建列表）。
  const detected = pageStatus?.sourceLanguage ?? ''
  if (detected !== lastDetectedSourceLanguage) {
    lastDetectedSourceLanguage = detected
    populateLanguages()
  }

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
      to: targetPicker.getValue(),
      from: sourcePicker.getValue(),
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
  const next = currentMode === 'dual' ? 'translation' : 'dual'
  const response = await send({
    type: 'toggle:mode',
    payload: { mode: next, tabId: currentTabId ?? undefined },
  })
  if (response.ok) {
    currentMode = next
    setStatus(next === 'dual' ? t('ui_50962e8b') : t('ui_e1f279ff'))
  } else {
    setStatus(response.error.message, true)
  }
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

// 2026-11-17：删除「本站翻译」控件（原版 hB() 是死代码、Fm() 无此控件）。
// 站点偏好能力仍由站点规则（ALWAYS/NEVER）配置，不因删除 UI 而丢失。

/**
 * 刷新 More 抽屉里显示的缓存大小（对齐原版「翻译缓存 (N Byte)」）。
 * 缓存实际存在 SW 内存，popup 通过 cache:size 查询。
 */
async function refreshCacheSize(): Promise<void> {
  const sizeEl = document.getElementById('cache-size')
  if (!sizeEl) return
  try {
    const response = await send<{ bytes: number; size: number }>({
      type: 'cache:size',
      payload: {},
    })
    if (response.ok && response.data) {
      sizeEl.textContent = `(${response.data.bytes} Byte)`
    }
  } catch {
    // 查询失败不阻塞抽屉
  }
}

async function init(): Promise<void> {
  // 2026-11-25（F-078）：先按配置里的 `interfaceLanguage` 载入面板文案，
  // 再建语言选择器（placeholder / aria-label 都要用新语言）。
  await applyConfiguredInterfaceLocale()
  setupLanguagePickers()
  // 2026-11-24（D-028）：先读「最近使用的语言」（原版 `Z3(recentLanguageScope)`，
  // `popup.js:83612`），再填充下拉 ⇒ 排序里带最近使用段。
  const [recentSource, recentTarget] = await Promise.all([
    readRecentLanguages('source'),
    readRecentLanguages('target'),
  ])
  recentLanguages.source = recentSource
  recentLanguages.target = recentTarget
  populateLanguages()
  renderAssistantOptions()
  renderPopupVersion()
  // 快捷键标注与页面状态无关：init 时同步设置一次，不能依赖 loadPageStatus()
  // （它在 currentTabId=null 时会 early return ⇒ 主按钮标注永不出）。
  // 与 updateModeButtonTitle() 并列，对齐原版 oie() 主按钮「翻译 (⌥+A)」。
  updateTranslateButton(false)
  updateModeButtonTitle()
  await resolveTab()
  // 必须先填充服务列表再回填配置，否则重建 <option> 会丢掉当前值
  await populateServices()
  await loadFromConfig()
  await loadAiContext()
  await loadPageStatus()

  // 「启用 AI 精翻」说明：点 ⓘ 展开/收起（2026-11-17 用户建议，小字不再常驻）。
  const aiInfo = el<HTMLElement>('ai-context-info')
  const aiHint = el<HTMLElement>('ai-context-hint')
  const toggleAiHint = (): void => {
    const willShow = aiHint.hidden
    aiHint.hidden = !willShow
    aiInfo.setAttribute('aria-expanded', String(willShow))
  }
  aiInfo.addEventListener('click', toggleAiHint)
  aiInfo.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      toggleAiHint()
    }
  })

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
  el<HTMLButtonElement>('open-options').addEventListener('click', () => {
    // 用户反馈「进入配置界面自动定位到翻译服务，应定位到基本设置」。
    // 原版 m3e() 默认 hash=#general；openOptionsPage() 会恢复浏览器上次的
    // options URL（可能停在 #services）⇒ 显式带 #general 打开，保证落基本设置。
    // 不 import options/index.ts（避免把整个设置页 bundle 打进 popup），内联等价实现。
    void chrome.tabs
      .create({ url: chrome.runtime.getURL('options.html#general') })
      .catch(() => chrome.runtime.openOptionsPage())
  })

  // 「更多功能」抽屉（原版 Fm()）
  el<HTMLButtonElement>('open-more').addEventListener('click', () => {
    moreDrawer.hidden = false
    void refreshCacheSize()
    // 原版抽屉打开时读取当前站点偏好（`re` = 当前三态）。
    void loadSitePreference()
  })
  el<HTMLButtonElement>('more-close').addEventListener('click', () => {
    moreDrawer.hidden = true
  })
  // 清除缓存链接（对齐原版 More 抽屉「翻译缓存 (N) 清除缓存」）。
  el<HTMLAnchorElement>('cache-clean').addEventListener('click', (event) => {
    event.preventDefault()
    void (async () => {
      const response = await send({ type: 'cache:clear', payload: {} })
      setStatus(response.ok ? t('ui_cdfab96f') : response.error.message, !response.ok)
      if (response.ok) await refreshCacheSize()
    })()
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
                  to: targetPicker.getValue(),
                  from: sourcePicker.getValue(),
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
  // 「当前网站翻译设置」三态（原版 Fm() 抽屉第一行，popup.js:93946-93958）
  for (const option of siteTranslateOptions.querySelectorAll<HTMLElement>(
    '.popup-drawer-trigger-option',
  )) {
    option.addEventListener('click', () => {
      const mode = (option.dataset.siteMode ?? 'nothing') as SiteMode
      void applySitePreference(mode)
    })
  }
  // 「译文偏好」双语 / 仅译文（原版 Fm() 抽屉第二行，popup.js:93959-93980）
  for (const option of translationPreferenceOptions.querySelectorAll<HTMLElement>(
    '.popup-drawer-trigger-option',
  )) {
    option.addEventListener('click', () => {
      const mode = (option.dataset.translationMode ?? 'dual') as TranslationMode
      void applyTranslationPreference(mode)
    })
  }
  // 「总是翻译 {语言} 页面」（原版 Fm() 抽屉第三行，popup.js:93982-93988）：
  // 勾上 ⇒ `matches` 加该语言、`excludeMatches` 删该语言；
  // 取消 ⇒ 两个列表都删该语言（原版 `O()`）。
  alwaysTranslateLangToggle.addEventListener('change', () => {
    void applyAlwaysTranslateLang(alwaysTranslateLangToggle.checked)
  })
  // 「AI 术语库设置」（原版 More 抽屉最后一个动作项，popup.js:93753-93760：
  // `openOptionsPage(undefined, "#terms")` + 关闭抽屉）。
  el<HTMLButtonElement>('ai-terms-setting').addEventListener('click', () => {
    moreDrawer.hidden = true
    void chrome.tabs
      .create({ url: chrome.runtime.getURL('options.html#terms') })
      .catch(() => chrome.runtime.openOptionsPage())
  })
  // 抽屉 footer「自定义网站设置」（原版 popup.js:93919-93936 `div.drawer-footer-actions`
  // 的第二项 `moreCustomSiteSettings`）：打开设置页（`openOptionsPage(undefined, "")`）
  // + 关闭抽屉。第一项「问题反馈」属 SPEC §3.2 排除项，不做。
  el<HTMLButtonElement>('custom-site-settings').addEventListener('click', () => {
    moreDrawer.hidden = true
    void chrome.tabs
      .create({ url: chrome.runtime.getURL('options.html') })
      .catch(() => chrome.runtime.openOptionsPage())
  })
  // 2026-11-17：删除「翻译正文」「取消翻译」按钮（原版 popup 无此二者，
  // 正文口径由 translationArea 配置、取消由主按钮翻转「显示原文」实现）。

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

  // 2026-11-25（D-028）：语言选择器已在组件内部处理「选中即回调」，
  // 「最近使用」记录与重排由 `onChange` 完成（原版 `J3(a[0], "source")`，
  // `popup.js:83920`；目标语言由 `jee()` 写 `saveRecentLanguage(value, "target")`，
  // `:83806`）⇒ 这里不再监听原生 `<select>` 的 change。
  // 2026-11-24（D-028 部分对齐）：切换服务后目标语言下拉要按新服务重新过滤。
  serviceSelect.addEventListener('change', () => {
    populateLanguages(serviceSelect.value)
    void saveSettings()
  })
  // AI 专家（原版 popup 的 `field.assistant` 下拉）：
  // 原版 21 个预设的**提示词正文**由服务端下发，本地只有 id ⇒ 只存/透传 id。
  assistantSelect.addEventListener('change', () => void saveSettings())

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
