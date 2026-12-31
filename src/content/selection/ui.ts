/**
 * 划词翻译的**浮标与结果弹窗**（原版 v1.36.5）。
 *
 * 证据：`v1.36.5 content_main.js`：
 * - 浮标 `MUt` @4289114、挂载 `jYe` @4288951、样式 `EUt` @4325723、定位 `ujt` @4323850；
 * - 弹窗 `UYe` @4288070 / `SUt` @4269400、原文卡 `Uoe` @4263604、结果 `KQe` @4248511、
 *   菜单 `oYe` @4259500、样式 `zWe` @4166827；
 * - 浮标 / 弹窗都挂在各自 host 的 **open ShadowRoot** 中（`$a` @2861211、`UB` @4262802）。
 */

import { contentText, loadActiveContentLocale } from '../locale-messages.ts'
import {
  getBrandIconUrl,
  hasBrandIcon,
  renderServiceIconSvg,
  svgToDataUri,
} from '../../shared/providers/service-icons.ts'
import { SELECTION_BUTTON_CSS, SELECTION_MODAL_CSS } from './styles.ts'
import { escapeHtml } from '../../shared/text.ts'
import { FREE_SELECTION_SERVICE_ID } from '../../shared/constants.ts'
import { isSingleWord } from './word-detect.ts'

/** 译文容器 class（原版 `zt`）。 */
export const WRAPPER_CLASS = 'immersive-translate-target-wrapper'

export const SELECTION_BUTTON_HOST_ID = 'immersive-translate-selection-translation-button'
export const SELECTION_MODAL_HOST_ID = 'immersive-translate-modal-selection-root'

const DISPLAY_MODE_STORAGE_KEY = 'selectionTranslation:sentenceDisplayMode:v1'

/**
 * 载入划词弹窗与内容脚本共用文案（与原版 `ue(key)` 等价）。
 *
 * 无扩展 API / 语言包缺失 ⇒ 保持空表，调用方回退到源码里的中文 fallback。
 */
export async function loadSelectionLocale(interfaceLanguage?: string): Promise<void> {
  return loadActiveContentLocale(interfaceLanguage)
}

/** 读取划词文案（缺键/未载入时回退中文）。 */
export function selectionText(key: string, fallback: string): string {
  return contentText(key, fallback)
}

/** 读取带 `{1}`` 占位符的划词文案并替换（兼容文案源 `$1` 形态）。 */
function selectionTextWithArg(key: string, fallback: string, arg: string): string {
  return selectionText(key, fallback).replace(/\{1\}|\$1/g, () => arg)
}

/** 弹窗内的一条划词记录（原版 `$` 数组元素）。 */
export interface SelectionRecord {
  id: number
  originalText: string
  contextText: string
  selectionRect: DOMRect | null
  /** direct / icon / mini / Ctrl / Alt / Shift / right_menu / screenshot_area */
  source: string
  trigger?: string
  service?: string
  structure: 'loading' | 'result' | 'error'
  result?: SelectionResult
  errorMessage?: string
  /** 是否按单词词典分支请求（UI 句子/单词判断仍按 `result` 内容）。 */
  isWord?: boolean
  sourceLanguage?: string
  targetLanguage?: string
  displayOnlyTarget?: boolean
  /** 原版 `params.sourceRecovery`：选中已译文本时用 AI 反查原文。 */
  sourceRecovery?: SelectionSourceRecovery
}

/** 原版 `bUt` 返回的选区源恢复对象。 */
export interface SelectionSourceRecovery {
  /** 完整原文段落（原版 `e.sourceText`）。 */
  contextText: string
  /** 调用 AI 提取选中译文对应的原文片段；失败/无法匹配返回 undefined。 */
  resolveSource: (signal?: AbortSignal) => Promise<string | undefined>
}

export interface SelectionDefinition {
  pos: string
  meaning: string
  example?: { source?: string; target?: string }
}

export interface SelectionResult {
  translation: string
  phonetic?: string
  /** 有道词典美 / 英音标（`US /.../`、`UK /.../`）；存在时在单词卡分别展示并可点播。 */
  us_phonetic?: string
  uk_phonetic?: string
  phonetic_source?: string
  phonetic_notation?: string
  phonetic_confidence?: string
  definitions?: SelectionDefinition[]
  contextual_analysis?: string
  blocks?: string[]
}

export interface SelectionServiceItem {
  id: string
  name: string
  group?: string
  icon?: string
  /** 是否为 AI 服务（源恢复只对 AI 服务启用，原版 `hUt`）。 */
  isAI?: boolean
}

export interface SelectionUiHooks {
  onClose?: () => void
  onRetry?: (record: SelectionRecord) => void
  onServiceChange?: (record: SelectionRecord, serviceId: string) => void
  onSpeak?: (
    text: string,
    lang: string,
    source: 'original' | 'translation',
    accent?: 'us' | 'uk',
  ) => void
  onStopSpeak?: () => void
  onCopy?: (text: string) => void
  onToggleAutoRead?: (enabled: boolean) => void
  onToggleDisplayMode?: (mode: 'dual' | 'translation_only') => void
  onBanOnce?: () => void
  onBanSite?: () => void
  onBanForever?: () => void
  onOpenOptions?: () => void
  /** 源恢复失败时原版 `tu/LYe`：清掉源恢复并回退普通翻译。 */
  onSourceRecoveryFailure?: (record: SelectionRecord) => void
  getAutoRead?: () => boolean
  isDark?: () => boolean
  isPinned?: () => boolean
  /** 原版 `JS()`：当前是否有划词翻译请求进行中。 */
  isBusy?: () => boolean
  services?: SelectionServiceItem[]
}

export interface SelectionModalAnchor {
  pointer?: { x: number; y: number }
  button?: { x: number; y: number }
}

interface SelectionUiState {
  host: HTMLDivElement
  shadow: ShadowRoot
  modal: HTMLDivElement
  hooks: SelectionUiHooks
  records: SelectionRecord[]
  index: number
  anchor: SelectionModalAnchor
  sentenceDisplayMode: 'dual' | 'translation_only'
  sourceExpanded: boolean
  menuOpen: boolean
  serviceMenuOpen: boolean
  pinned: boolean
  width?: number
  height?: number
  /** 用户手动拖拽 resize 后的固定尺寸；未设置时按原版 bYe/FYe 自适应测量。 */
  manualWidth?: number
  manualHeight?: number
  drag?: { startX: number; startY: number; left: number; top: number }
  resize?: { startX: number; startY: number; width: number; height: number }
  /** 源恢复状态（原版 `xUt` 局部 state：loading / 已解析文本）。 */
  recovery: Map<number, { status: 'loading' | 'ready'; text: string }>
  recoveryControllers: Map<number, AbortController>
  disposers: (() => void)[]
}

let uiState: SelectionUiState | null = null
/** 原版 HM()/Ute()：固定态全局持久，关闭按钮才会清除。 */
let pinnedPersisted = false

/** 浮标状态 */
interface ButtonState {
  host: HTMLDivElement
  button: HTMLDivElement
  guide?: HTMLDivElement
  hoverTimer: ReturnType<typeof setTimeout> | null
  onClick: () => void
}
let buttonState: ButtonState | null = null

function createShadowHost(
  id: string,
  className = 'imt-notranslate notranslate',
): {
  host: HTMLDivElement
  shadow: ShadowRoot
} {
  const host = document.createElement('div')
  host.id = id
  host.className = className
  host.setAttribute('style', 'all: initial; user-select: none; -webkit-user-select: none;')
  host.setAttribute('translate', 'no')
  const shadow = host.attachShadow({ mode: 'open' })
  document.documentElement.appendChild(host)
  return { host, shadow }
}

/** 项目自有 Logo 地址（`public/icons/icon.svg`，象译 · 翻页通事）。 */
function getExtensionIconUrl(): string {
  try {
    const runtime = (globalThis as { chrome?: { runtime?: { getURL?: (path: string) => string } } })
      .chrome?.runtime
    if (typeof runtime?.getURL === 'function') return runtime.getURL('icons/icon.svg')
  } catch {
    // 非扩展环境（单测）回退相对路径
  }
  return 'icons/icon.svg'
}

/** 项目自有 Logo（`public/icons/icon.svg`）。 */
function renderLogo(): string {
  return `<img class="logo" src="${escapeHtml(getExtensionIconUrl())}" alt="" style="display:block;object-fit:contain" />`
}
const ICON_SERVICE_ARROW = `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true"><path d="m4 6 4 4 4-4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`

/** 工具小图标（简单自绘 SVG）。 */
const ICON_SPEAK = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12"/></svg>`
const ICON_COPY = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>`
const ICON_PIN = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4h6l-1 6 3 3H7l3-3-1-6ZM12 13v7"/></svg>`
const ICON_MENU = `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/></svg>`
const ICON_CLOSE = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>`
const ICON_ARROW_RIGHT = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>`
const ICON_TOGGLE_ON = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="7" width="18" height="10" rx="5"/><circle cx="16" cy="12" r="2.5" fill="currentColor"/></svg>`
const ICON_TOGGLE_OFF = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="7" width="18" height="10" rx="5"/><circle cx="8" cy="12" r="2.5" fill="currentColor"/></svg>`
const ICON_DISPLAY_DUAL = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="4" y="5" width="16" height="6" rx="2"/><rect x="4" y="13" width="16" height="6" rx="2"/></svg>`
const ICON_DISPLAY_ONLY = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="2"/></svg>`
const ICON_BAN = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="m6.5 17.5 11-11"/></svg>`
const ICON_SETTINGS = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.2a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.2a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.2a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9v.1a1.7 1.7 0 0 0 1.5 1h.2a2 2 0 1 1 0 4h-.2a1.7 1.7 0 0 0-1.5 1Z"/></svg>`

/** 服务图标 HTML（原版 `<img class="service-icon">`；无品牌图时用自绘 SVG data URI）。 */
function renderSelectionServiceIcon(serviceId: string): string {
  if (serviceId === FREE_SELECTION_SERVICE_ID) {
    return `<img src="${escapeHtml(getExtensionIconUrl())}" class="service-icon" alt="" style="border-radius:50%" />`
  }
  let url: string | null = null
  try {
    const runtime = (globalThis as { chrome?: { runtime?: { getURL?: (path: string) => string } } })
      .chrome?.runtime
    if (hasBrandIcon(serviceId) && typeof runtime?.getURL === 'function') {
      url = getBrandIconUrl(serviceId)
    }
  } catch {
    url = null
  }
  const src = url ?? svgToDataUri(renderServiceIconSvg(serviceId, 24))
  return `<img src="${escapeHtml(src)}" class="service-icon" alt="" />`
}

function isDarkMode(): boolean {
  const custom = uiState?.hooks.isDark?.()
  if (typeof custom === 'boolean') return custom
  return Boolean(
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches,
  )
}

function readSentenceDisplayMode(): 'dual' | 'translation_only' {
  try {
    const value = localStorage.getItem(DISPLAY_MODE_STORAGE_KEY)
    if (value === 'translation_only' || value === 'dual') return value
  } catch {
    // ignore
  }
  return 'dual'
}

function writeSentenceDisplayMode(mode: 'dual' | 'translation_only'): void {
  try {
    localStorage.setItem(DISPLAY_MODE_STORAGE_KEY, mode)
  } catch {
    // ignore
  }
}

/* -------------------------------------------------------------------------- */
/*                                 浮标                                       */
/* -------------------------------------------------------------------------- */

/**
 * 显示划词浮标（原版 `TKe` 内浮标挂载 + `ujt` 定位）。
 *
 * 注意：原版浮标在 open ShadowRoot 内；`triggerModeForIcon === "click"` 时才监听 click，
 * `hover` 模式只监听 mouseover/mouseout（200ms 延迟）。
 */
export function showSelectionButton(options: {
  x: number
  y: number
  mode: 'mini' | 'icon'
  triggerModeForIcon: 'hover' | 'click'
  showGuide: boolean
  onClick: () => void
}): HTMLElement {
  removeSelectionButton()
  const { host, shadow } = createShadowHost(SELECTION_BUTTON_HOST_ID)
  const style = document.createElement('style')
  style.textContent = SELECTION_BUTTON_CSS
  shadow.appendChild(style)
  const button = document.createElement('div')
  button.className = `imt-selection-translation-button ${
    options.mode === 'icon' ? 'icon-btn' : 'mini-btn'
  }`
  if (options.mode === 'icon') {
    button.innerHTML = renderLogo()
  } else if (options.showGuide) {
    const guide = document.createElement('div')
    guide.className = 'imt-selection-translation-guide'
    guide.textContent = selectionText('ui_f01ed65b', '悬停小圆点翻译')
    button.appendChild(guide)
  }
  button.style.left = `${options.x}px`
  button.style.top = `${options.y}px`
  button.style.display = 'block'
  shadow.appendChild(button)

  // ⚠️ 必须把 timer 存进同一个可变状态对象：此前 `buttonState = { ..., hoverTimer }`
  //   捕获的是当时的 null，`removeSelectionButton()` 清不掉挂起的 200ms 计时器，
  //   浮标已移除后仍可能触发 onClick 发起翻译。
  const state: ButtonState = {
    host,
    button,
    hoverTimer: null,
    onClick: options.onClick,
  }
  if (options.triggerModeForIcon === 'click') {
    button.addEventListener('click', (event) => {
      event.preventDefault()
      event.stopPropagation()
      options.onClick()
    })
  } else {
    button.addEventListener('mouseover', () => {
      if (state.hoverTimer) clearTimeout(state.hoverTimer)
      state.hoverTimer = setTimeout(() => {
        state.hoverTimer = null
        options.onClick()
      }, 200)
    })
    button.addEventListener('mouseout', () => {
      if (state.hoverTimer) clearTimeout(state.hoverTimer)
      state.hoverTimer = null
    })
  }
  buttonState = state
  return host
}

export function removeSelectionButton(): void {
  if (!buttonState) return
  if (buttonState.hoverTimer) clearTimeout(buttonState.hoverTimer)
  buttonState.host.remove()
  buttonState = null
}

export function getSelectionButtonElement(): HTMLElement | null {
  return buttonState?.button ?? null
}

/**
 * 浮标定位（原版 `ujt()` @4323850）。
 *
 * 返回文档坐标（含 `scrollX/scrollY`）与模式。
 */
export function computeSelectionButtonPosition(params: {
  text: string
  rects: DOMRect[]
  pointer: { x: number; y: number } | null
  mode: string
  textareaRect?: DOMRect | null
}): { x: number; y: number } | null {
  const offset = params.mode === 'icon' ? 20 : 10
  const scrollX = window.scrollX || 0
  const scrollY = window.scrollY || 0
  if (params.textareaRect) {
    if (params.pointer) {
      return {
        x: params.pointer.x + scrollX + 20,
        y: params.pointer.y + scrollY + 30,
      }
    }
    return {
      x: params.textareaRect.right + scrollX,
      y: params.textareaRect.bottom + scrollY + offset,
    }
  }
  const rects = params.rects
  if (rects.length === 0) {
    if (params.text.trim().length > 0 && params.pointer) {
      return {
        x: params.pointer.x + scrollX + offset,
        y: params.pointer.y + scrollY + offset,
      }
    }
    return null
  }
  let left = Number.POSITIVE_INFINITY
  let top = Number.POSITIVE_INFINITY
  let right = Number.NEGATIVE_INFINITY
  let bottom = Number.NEGATIVE_INFINITY
  for (const rect of rects) {
    if (rect.top < top) top = rect.top
    if (rect.left < left) left = rect.left
    if (rect.bottom > bottom) {
      bottom = rect.bottom
      if (rect.right > right) right = rect.right
    } else if (rect.bottom === bottom && rect.right > right) {
      right = rect.right
    }
  }
  if (right - left < 150) {
    return { x: right + scrollX, y: bottom + scrollY + offset }
  }
  if (params.pointer) {
    const mid = (left + right) / 2
    if (params.pointer.x < mid) {
      return { x: left + scrollX, y: top + scrollY - offset }
    }
    return { x: right + scrollX, y: bottom + scrollY + offset }
  }
  return { x: right + scrollX, y: bottom + scrollY + offset }
}

/* -------------------------------------------------------------------------- */
/*                             结果解析                                       */
/* -------------------------------------------------------------------------- */

function stripFence(raw: string): string {
  let text = raw.trim()
  if (text.startsWith('```json\n')) text = text.slice(8)
  else if (text.startsWith('```json')) text = text.slice(7)
  else if (text.startsWith('```')) text = text.slice(3)
  if (text.endsWith('\n```')) text = text.slice(0, -4)
  else if (text.endsWith('```')) text = text.slice(0, -3)
  return text.trim()
}

function extractJsonField(raw: string, field: string): string | undefined {
  const pattern = new RegExp(`"${field}"\\s*:\\s*"((?:\\\\.|[^"\\\\])*)(?:"|$)`, 's')
  const match = pattern.exec(raw)
  if (!match) return undefined
  try {
    return JSON.parse(`"${match[1]}"`) as string
  } catch {
    return match[1].replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\\\/g, '\\')
  }
}

function normalizeSelectionResult(parsed: Record<string, unknown>): SelectionResult | null {
  const translation = typeof parsed.translation === 'string' ? parsed.translation : ''
  const phonetic = typeof parsed.phonetic === 'string' ? parsed.phonetic : undefined
  const definitions = Array.isArray(parsed.definitions)
    ? parsed.definitions
        .map((item): SelectionDefinition | null => {
          if (!item || typeof item !== 'object') return null
          const def = item as Record<string, unknown>
          const pos = typeof def.pos === 'string' ? def.pos : ''
          const meaning = typeof def.meaning === 'string' ? def.meaning : ''
          if (!pos && !meaning) return null
          let example: SelectionDefinition['example']
          if (def.example && typeof def.example === 'object') {
            const ex = def.example as Record<string, unknown>
            example = {
              source: typeof ex.source === 'string' ? ex.source : undefined,
              target: typeof ex.target === 'string' ? ex.target : undefined,
            }
          }
          return { pos, meaning, ...(example ? { example } : {}) }
        })
        .filter((item): item is SelectionDefinition => item !== null)
    : undefined
  const contextual =
    typeof parsed.contextual_analysis === 'string' ? parsed.contextual_analysis : undefined
  const blocks = Array.isArray(parsed.blocks)
    ? parsed.blocks.map((b) => (typeof b === 'string' ? b : '')).filter(Boolean)
    : undefined
  if (!translation && !phonetic && !contextual && !(definitions && definitions.length > 0))
    return null
  return {
    translation,
    phonetic,
    phonetic_source:
      typeof parsed.phonetic_source === 'string' ? parsed.phonetic_source : undefined,
    phonetic_notation:
      typeof parsed.phonetic_notation === 'string' ? parsed.phonetic_notation : undefined,
    phonetic_confidence:
      typeof parsed.phonetic_confidence === 'string' ? parsed.phonetic_confidence : undefined,
    definitions,
    contextual_analysis: contextual,
    blocks,
  }
}

/** 单条结果解析（纯 JSON 失败时走原版风格的字段容错）。 */
export function parseSelectionResult(raw: unknown): SelectionResult {
  if (raw && typeof raw === 'object') {
    const normalized = normalizeSelectionResult(raw as Record<string, unknown>)
    if (normalized) return normalized
  }
  const text = stripFence(String(raw ?? ''))
  if (!text) return { translation: '' }
  try {
    const parsed = JSON.parse(text) as unknown
    if (parsed && typeof parsed === 'object') {
      const normalized = normalizeSelectionResult(parsed as Record<string, unknown>)
      if (normalized) return normalized
    }
  } catch {
    // fall through to tolerant parsing
  }
  // 原版 `NB()`：先容错解析增量 JSON，再正则补 `translation` / `contextual_analysis`
  const start = text.indexOf('{')
  if (start >= 0) {
    const lastBrace = text.lastIndexOf('}')
    for (let end = lastBrace; end > start; end -= 1) {
      if (text[end] !== '}') continue
      try {
        const parsed = JSON.parse(text.slice(start, end + 1)) as unknown
        if (parsed && typeof parsed === 'object') {
          const normalized = normalizeSelectionResult(parsed as Record<string, unknown>)
          if (normalized) return normalized
        }
      } catch {
        // attempt next
      }
    }
  }
  const translation = extractJsonField(text, 'translation')
  const contextual = extractJsonField(text, 'contextual_analysis')
  if (translation || contextual) {
    return { translation: translation ?? '', contextual_analysis: contextual }
  }
  // 非 JSON：当作普通译文（原版非 AI 服务直接返回纯文本）
  return { translation: text }
}

/** 按 `rawText` 组装高亮 HTML（原版 `O()` @4250300 同类逻辑）。 */
export function highlightText(text: string, query: string): string {
  const safeText = escapeHtml(text)
  const safeQuery = escapeHtml(query.trim())
  if (!safeQuery) return safeText
  const lower = safeText.toLowerCase()
  const q = safeQuery.toLowerCase()
  let out = ''
  let index = 0
  while (index < safeText.length) {
    const found = lower.indexOf(q, index)
    if (found === -1) {
      out += safeText.slice(index)
      break
    }
    out += safeText.slice(index, found)
    out += `<span class="highlight">${safeText.slice(found, found + q.length)}</span>`
    index = found + q.length
  }
  return out
}

/* -------------------------------------------------------------------------- */
/*                                 弹窗                                       */
/* -------------------------------------------------------------------------- */

export function getSelectionModalRecords(): SelectionRecord[] {
  return uiState ? uiState.records.map((record) => ({ ...record })) : []
}

const modalHooks: { hooks: SelectionUiHooks } = { hooks: {} }

function ensureModal(options: {
  record: SelectionRecord
  anchor?: SelectionModalAnchor
  hooks?: SelectionUiHooks
}): SelectionUiState {
  if (uiState) return uiState
  const hooks = options.hooks ?? modalHooks.hooks
  const { host, shadow } = createShadowHost(SELECTION_MODAL_HOST_ID)
  const style = document.createElement('style')
  style.textContent = SELECTION_MODAL_CSS
  shadow.appendChild(style)
  const modal = document.createElement('div')
  modal.className = 'immersive-translate-modal selection-text-modal'
  modal.setAttribute('style', 'position: fixed; display: block;')
  shadow.appendChild(modal)
  const state: SelectionUiState = {
    host,
    shadow,
    modal,
    hooks,
    records: [options.record],
    index: 0,
    anchor: options.anchor ?? {},
    sentenceDisplayMode: readSentenceDisplayMode(),
    sourceExpanded: false,
    menuOpen: false,
    serviceMenuOpen: false,
    pinned: hooks.isPinned?.() ?? pinnedPersisted,
    recovery: new Map(),
    recoveryControllers: new Map(),
    disposers: [],
  }
  uiState = state

  modal.addEventListener('click', onModalClick)
  modal.addEventListener('mousedown', onModalMouseDown)

  const onDocumentMouseDown = (event: MouseEvent): void => {
    if (!uiState) return
    const path = event.composedPath?.() ?? []
    if (path.includes(uiState.host)) return
    // 原版 CKe：翻译进行中 JS() 为真时，外部点击不关闭弹窗。
    if (uiState.hooks.isBusy?.()) return
    if (uiState.pinned) return
    closeSelectionModal({ notify: true })
  }
  const onKeyDown = (event: KeyboardEvent): void => {
    if (!uiState) return
    if (event.key === 'Escape' && !uiState.pinned) {
      event.preventDefault()
      closeSelectionModal({ notify: true })
    }
  }
  const onDragMove = (event: MouseEvent): void => {
    if (!uiState) return
    if (uiState.drag) {
      const { startX, startY, left, top } = uiState.drag
      uiState.modal.style.left = `${left + event.clientX - startX}px`
      uiState.modal.style.top = `${top + event.clientY - startY}px`
    } else if (uiState.resize) {
      const { startX, startY, width, height } = uiState.resize
      const nextWidth = Math.max(
        280,
        Math.min(window.innerWidth - 24, width + event.clientX - startX),
      )
      const nextHeight = Math.max(
        160,
        Math.min(window.innerHeight - 24, height + event.clientY - startY),
      )
      uiState.width = nextWidth
      uiState.height = nextHeight
      uiState.manualWidth = nextWidth
      uiState.manualHeight = nextHeight
      uiState.modal.style.width = `${nextWidth}px`
      uiState.modal.style.height = `${nextHeight}px`
      uiState.modal.style.setProperty(
        '--selection-translation-body-min-height',
        `${Math.max(40, nextHeight - 120)}px`,
      )
      updateSourceToggle(uiState)
    }
  }
  const onDragUp = (): void => {
    if (!uiState) return
    if (uiState.drag) {
      uiState.drag = undefined
      uiState.modal.classList.remove('is-dragging')
      clampModalIntoViewport(uiState)
    }
    if (uiState.resize) {
      uiState.resize = undefined
      uiState.modal.classList.remove('is-resizing')
      uiState.modal.classList.remove('selection-translation-measuring')
      updateSourceToggle(uiState)
    }
  }
  const onViewportResize = (): void => {
    if (!uiState) return
    positionSelectionModal()
  }
  document.addEventListener('mousedown', onDocumentMouseDown, true)
  document.addEventListener('keydown', onKeyDown, true)
  document.addEventListener('mousemove', onDragMove)
  document.addEventListener('mouseup', onDragUp)
  window.addEventListener('resize', onViewportResize)
  state.disposers.push(
    () => document.removeEventListener('mousedown', onDocumentMouseDown, true),
    () => document.removeEventListener('keydown', onKeyDown, true),
    () => document.removeEventListener('mousemove', onDragMove),
    () => document.removeEventListener('mouseup', onDragUp),
    () => window.removeEventListener('resize', onViewportResize),
  )
  return state
}

function clampModalIntoViewport(state: SelectionUiState): void {
  const rect = state.modal.getBoundingClientRect?.()
  if (!rect || (rect.width === 0 && rect.height === 0)) return
  const gap = 20
  let left = Number.parseFloat(state.modal.style.left || `${rect.left}`) || rect.left
  let top = Number.parseFloat(state.modal.style.top || `${rect.top}`) || rect.top
  if (left + rect.width > window.innerWidth - gap) {
    left = Math.max(gap, window.innerWidth - rect.width - gap)
  }
  if (left < gap) left = gap
  if (top + rect.height > window.innerHeight - gap) {
    top = Math.max(gap, window.innerHeight - rect.height - gap)
  }
  if (top < gap) top = gap
  state.modal.style.left = `${left}px`
  state.modal.style.top = `${top}px`
}

/**
 * 打开划词结果弹窗（原版 `UYe` @4288070）。
 *
 * 若弹窗已存在，则按原版 `selection_update_params` 行为追加一条记录。
 */
export function openSelectionModal(options: {
  record: SelectionRecord
  anchor?: SelectionModalAnchor
  hooks?: SelectionUiHooks
}): void {
  if (uiState) {
    appendSelectionRecord(options.record, { hooks: options.hooks, anchor: options.anchor })
    return
  }
  if (options.hooks) modalHooks.hooks = { ...modalHooks.hooks, ...options.hooks }
  const state = ensureModal({
    record: options.record,
    anchor: options.anchor,
    hooks: options.hooks ?? modalHooks.hooks,
  })
  if (options.anchor) state.anchor = options.anchor
  renderSelectionModal()
  positionSelectionModal()
  startSourceRecovery(state, options.record)
}

/** 原版 `xUt`：开始（或复用）某条记录的 AI 源恢复请求。 */
function startSourceRecovery(state: SelectionUiState, record: SelectionRecord): void {
  const recovery = record.sourceRecovery
  if (!recovery) return
  if (state.recovery.has(record.id)) return
  const controller = new AbortController()
  state.recovery.set(record.id, { status: 'loading', text: '' })
  state.recoveryControllers.set(record.id, controller)
  const fail = (): void => {
    if (controller.signal.aborted || uiState !== state) return
    state.recovery.delete(record.id)
    state.recoveryControllers.delete(record.id)
    state.hooks.onSourceRecoveryFailure?.(record)
  }
  void recovery
    .resolveSource(controller.signal)
    .then((text) => {
      if (controller.signal.aborted || uiState !== state) return
      if (!text) {
        fail()
        return
      }
      state.recovery.set(record.id, { status: 'ready', text })
      state.recoveryControllers.delete(record.id)
      if (state.records[state.index]?.id === record.id) {
        renderSelectionModal()
        positionSelectionModal()
      }
    })
    .catch(() => fail())
}

/** 追加一条记录并切到最新记录（原版同弹窗历史分页）。 */
export function appendSelectionRecord(
  record: SelectionRecord,
  options: { hooks?: SelectionUiHooks; anchor?: SelectionModalAnchor } = {},
): void {
  if (!uiState) {
    openSelectionModal({ record, anchor: options.anchor, hooks: options.hooks })
    return
  }
  if (options.hooks) uiState.hooks = { ...uiState.hooks, ...options.hooks }
  if (options.anchor) uiState.anchor = options.anchor
  uiState.records.push(record)
  uiState.index = uiState.records.length - 1
  uiState.sourceExpanded = false
  uiState.menuOpen = false
  uiState.serviceMenuOpen = false
  uiState.width = undefined
  uiState.height = undefined
  uiState.manualWidth = undefined
  uiState.manualHeight = undefined
  renderSelectionModal()
  positionSelectionModal()
  startSourceRecovery(uiState, record)
}

/** 更新某条记录并重渲染当前弹窗。 */
export function updateSelectionRecord(id: number, patch: Partial<SelectionRecord>): void {
  if (!uiState) return
  const record = uiState.records.find((item) => item.id === id)
  if (!record) return
  Object.assign(record, patch)
  const index = uiState.records.findIndex((item) => item.id === id)
  if (index >= 0 && index === uiState.index) {
    renderSelectionModal()
    positionSelectionModal()
  }
}

export function getSelectionModalElement(): HTMLElement | null {
  return uiState?.modal ?? null
}

/** 关闭弹窗。 */
export function closeSelectionModal(options: { notify?: boolean } = {}): void {
  if (!uiState) return
  const state = uiState
  uiState = null
  for (const controller of state.recoveryControllers.values()) controller.abort()
  state.recoveryControllers.clear()
  state.recovery.clear()
  clearCopyFeedback()
  for (const dispose of state.disposers) dispose()
  state.host.remove()
  if (options.notify) state.hooks.onClose?.()
}

/** 兼容旧导出：移除弹窗（不触发 onClose）。 */
export function removeSelectionModal(): void {
  closeSelectionModal({ notify: false })
}

/* -------------------------------------------------------------------------- */
/*                       弹窗渲染与交互                                       */
/* -------------------------------------------------------------------------- */

function isRtlLanguage(lang?: string): boolean {
  if (!lang) return false
  const base = lang.toLowerCase()
  return (
    base.startsWith('ar') ||
    base.startsWith('he') ||
    base.startsWith('fa') ||
    base.startsWith('ur') ||
    base.startsWith('ps') ||
    base.startsWith('yi')
  )
}

function renderReenableTip(): string {
  const settings = escapeHtml(selectionText('ui_7debf9cb', '设置'))
  return selectionTextWithArg(
    'ui_0904ca10',
    '可在$1中重新开启',
    `<span class="link" id="mt-open-options">${settings}</span>`,
  )
}

/** 原版 `Foe`：选中的不是英文单个单词即按句子布局处理。 */
function isSelectionSentenceRecord(record: SelectionRecord): boolean {
  return record.source !== 'screenshot_area' && !isSingleWord('en', record.originalText)
}

/**
 * 原版 `$Qe`：菜单展开时按触发按钮右侧剩余空间决定菜单/子菜单向左还是向右展开。
 * 右侧空间 <200px ⇒ 菜单与子菜单都向左；200~400px ⇒ 菜单向右、子菜单向左；
 * ≥400px ⇒ 菜单与子菜单都向右。
 */
function updateMenuPlacement(state: SelectionUiState): void {
  if (!state.menuOpen) return
  const root = state.modal.querySelector<HTMLElement>('.immersive-translate-dropdown')
  const menu = state.modal.querySelector<HTMLElement>('.immersive-translate-dropdown-menu')
  if (!root || !menu) return
  const submenu = state.modal.querySelector<HTMLElement>('.immersive-translate-dropdown-submenu')
  let menuPlacement: 'bottomLeft' | 'bottomRight' = 'bottomLeft'
  let submenuPlacement: 'bottomLeft' | 'bottomRight' = 'bottomLeft'
  if (
    typeof root.getBoundingClientRect === 'function' &&
    typeof window !== 'undefined' &&
    Number.isFinite(window.innerWidth)
  ) {
    const rect = root.getBoundingClientRect()
    const rightSpace = window.innerWidth - rect.right
    if (rightSpace < 200) {
      menuPlacement = 'bottomRight'
      submenuPlacement = 'bottomRight'
    } else if (rightSpace >= 200 && rightSpace < 400) {
      menuPlacement = 'bottomLeft'
      submenuPlacement = 'bottomRight'
    }
  }
  menu.classList.remove('bottomLeft', 'bottomRight')
  menu.classList.add(menuPlacement)
  if (submenu) {
    submenu.classList.remove('bottomLeft', 'bottomRight')
    submenu.classList.add(submenuPlacement)
  }
}

function renderTitleBar(state: SelectionUiState, record: SelectionRecord): string {
  const total = state.records.length
  const pagination =
    total > 1
      ? `<div class="selection-history-pagination selection-history-pagination-header">
          <span class="icon-wrapper-no-bg toggle-icon" data-action="history-prev" style="${
            state.index <= 0 ? 'opacity:.4;cursor:default' : ''
          }">‹</span>
          <span class="toggle-text">${state.index + 1}/${total}</span>
          <span class="icon-wrapper-no-bg toggle-icon" data-action="history-next" style="${
            state.index >= total - 1 ? 'opacity:.4;cursor:default' : ''
          }">›</span>
        </div>`
      : ''
  const services = state.hooks.services ?? []
  const currentService = services.find((item) => item.id === record.service)
  const resolveGroup = (service: SelectionServiceItem): string =>
    service.group || (service.id === 'google' || service.id === 'bing' ? 'free' : 'pro')
  const serviceGroups = [
    { id: 'free', name: selectionText('ui_72615a0e', '免费服务') },
    { id: 'pro', name: selectionText('ui_651c4b4f', 'AI 模型服务') },
    { id: 'custom', name: selectionText('ui_b598fff8', '自定义服务') },
  ]
    .map((group) => ({
      ...group,
      services: services.filter((service) => resolveGroup(service) === group.id),
    }))
    .filter((group) => group.services.length > 0)
  // 原版 `at`：存在已配置的模型服务时，下拉底部显示「设置划词默认模型」入口。
  const hasServiceFooter = serviceGroups.some((group) => group.id !== 'free')
  const serviceDropdown =
    record.service && services.length > 0
      ? `<div class="immersive-translate-service-dropdown">
          <button type="button" class="immersive-translate-service-select" data-action="service-toggle" aria-expanded="${
            state.serviceMenuOpen
          }">
            <span class="service-select-content">
              ${renderSelectionServiceIcon(currentService?.id ?? record.service)}
              <span class="select-service-name">${escapeHtml(currentService?.name ?? record.service)}</span>
            </span>
            <span class="immersive-translate-arrow${state.serviceMenuOpen ? ' rotate-180' : ''}" style="display:inline-flex;align-items:center;justify-content:center">${ICON_SERVICE_ARROW}</span>
          </button>
          <div class="immersive-translate-service-dropdown-menu immersive-translate-service-dropdown-menu-bottom${
            hasServiceFooter ? ' has-footer' : ''
          }" style="display:${state.serviceMenuOpen ? 'block' : 'none'}; left:auto; right:0;">
            ${serviceGroups
              .map(
                (group) =>
                  `<div class="group-name">${escapeHtml(group.name)}</div>${group.services
                    .map(
                      (service) =>
                        `<button type="button" class="service-item" data-action="service-select" data-service-id="${escapeHtml(
                          service.id,
                        )}"${
                          service.id === record.service ? ' aria-current="true"' : ''
                        }>${renderSelectionServiceIcon(service.id)}<span class="service-name">${escapeHtml(
                          service.name,
                        )}</span></button>`,
                    )
                    .join('')}`,
              )
              .join('')}
            ${
              hasServiceFooter
                ? `<div class="selection-service-menu-footer">
                    <button type="button" class="selection-service-settings" data-action="open-default-model">
                      ${ICON_SETTINGS}
                      <span class="selection-service-settings-label">${selectionText(
                        'ui_a3c5c102',
                        '设置划词默认模型',
                      )}</span>
                      <span aria-hidden="true">↗</span>
                    </button>
                  </div>`
                : ''
            }
          </div>
        </div>`
      : ''
  const menu = state.menuOpen
    ? `<div class="immersive-translate-dropdown-menu bottomRight">
        <div class="immersive-translate-dropdown-item" data-action="toggle-auto-read">
          <span class="immersive-translate-dropdown-item-label">
            <div class="label-item"><div class="label-item-left">
              <div class="icon-wrapper-no-bg">${
                state.hooks.getAutoRead?.() ? ICON_TOGGLE_ON : ICON_TOGGLE_OFF
              }</div>
              <div>${state.hooks.getAutoRead?.() ? selectionText('ui_24cb77aa', '自动朗读已开启') : selectionText('ui_5eb3bc70', '自动朗读已关闭')}</div>
            </div></div>
          </span>
        </div>
        ${
          isSelectionSentenceRecord(record)
            ? `<div class="immersive-translate-dropdown-item" data-action="toggle-display-mode">
                <span class="immersive-translate-dropdown-item-label">
                  <div class="label-item"><div class="label-item-left">
                    <div class="icon-wrapper-no-bg selection-display-mode-icon">${
                      state.sentenceDisplayMode === 'dual' ? ICON_DISPLAY_DUAL : ICON_DISPLAY_ONLY
                    }</div>
                    <div>${state.sentenceDisplayMode === 'dual' ? selectionText('ui_f450115f', '仅显示译文') : selectionText('ui_043b03fa', '显示双语对照')}</div>
                  </div></div>
                </span>
              </div>`
            : ''
        }
        <div class="immersive-translate-dropdown-item has-children" data-action="ban-toggle">
          <span class="immersive-translate-dropdown-item-label">
            <div class="label-item">
              <div class="label-item-left">
                <div class="icon-wrapper-no-bg">${ICON_BAN}</div>
                <div>${selectionText('ui_3fc1b970', '禁用划词翻译')}</div>
              </div>
              <div class="label-item-right arrow-icon-wrapper">${ICON_ARROW_RIGHT}</div>
            </div>
          </span>
          <div class="immersive-translate-dropdown-submenu bottomRight">
            <div class="immersive-translate-dropdown-group">
              <div class="immersive-translate-dropdown-item" data-action="ban-once"><span class="immersive-translate-dropdown-item-label">${selectionText('ui_887d239b', '本次关闭直到下次访问')}</span></div>
              <div class="immersive-translate-dropdown-item" data-action="ban-site"><span class="immersive-translate-dropdown-item-label">${selectionText('ui_06e0d79f', '在当前网站禁用')}</span></div>
              <div class="immersive-translate-dropdown-item" data-action="ban-forever"><span class="immersive-translate-dropdown-item-label">${selectionText('ui_91616420', '永久关闭')}</span></div>
            </div>
            <div class="immersive-translate-dropdown-item" data-action="open-options">
              <span class="immersive-translate-dropdown-item-label">
                <div class="label-tip">${renderReenableTip()}</div>
              </span>
            </div>
          </div>
        </div>
      </div>`
    : ''
  return `<div class="immersive-translate-modal-title imt-notranslate">
    <div class="immersive-translate-modal-title-left">
      ${renderLogo()}
      ${pagination}
    </div>
    <div class="immersive-translate-modal-title-right">
      ${serviceDropdown}
      <span class="icon-wrapper-no-bg header-icon pin-icon${
        state.pinned ? ' active' : ''
      }" data-action="toggle-pin" title="${selectionText('ui_f34fcf6d', '固定')}">${ICON_PIN}</span>
      <div class="immersive-translate-dropdown">
        <span class="icon-wrapper-no-bg menu-icon header-icon" data-action="menu-toggle" title="${selectionText('ui_138c9372', '菜单')}">${ICON_MENU}</span>
        ${menu}
      </div>
      <span class="icon-wrapper-no-bg close-icon header-icon" data-action="close" title="${selectionText('ui_abffe29b', '关闭')}">${ICON_CLOSE}</span>
    </div>
  </div>`
}

function renderSourceCard(state: SelectionUiState, record: SelectionRecord): string {
  // 原版 `Io`：单词划词不显示原文卡（原文在结果区 `.word-original` 抬头里）；
  // 句子划词仅在双语对照模式显示原文卡。
  if (!record.sourceRecovery) {
    if (!isSelectionSentenceRecord(record)) return ''
    if (state.sentenceDisplayMode === 'translation_only') return ''
  }
  let text = record.originalText
  if (record.sourceRecovery) {
    const recoveryState = state.recovery.get(record.id)
    if (!recoveryState || recoveryState.status === 'loading') {
      // 原版 `Uoe` loading 分支：原文卡位置显示转圈，不渲染底部操作按钮。
      return `<div class="selection-translation-source-card">
        <div class="selection-translation-source-text collapsed" dir="auto"><div class="immersive-translate-loading" aria-label="${selectionText('ui_45235e0f', '翻译中')}"></div></div>
      </div>`
    }
    text = recoveryState.text
  }
  const expanded = state.sourceExpanded
  const textClass = `selection-translation-source-text ${expanded ? 'expanded' : 'collapsed'}`
  return `<div class="selection-translation-source-card">
    <div class="${textClass}" dir="auto">${escapeHtml(text)}</div>
    <div class="selection-translation-source-footer">
      <div class="selection-translation-source-actions">
        <span class="icon-wrapper" data-action="speak-source" title="${selectionText('ui_8f84b8a0', '朗读')}">${ICON_SPEAK}</span>
        <span class="icon-wrapper" data-action="copy-source" title="${selectionText('ui_4edd1d00', '复制')}">${ICON_COPY}</span>
      </div>
      <button type="button" class="selection-translation-source-toggle" style="display:none" aria-expanded="${expanded}" data-action="source-toggle">
        <span>${expanded ? selectionText('ui_bf5d42c8', '折叠内容') : selectionText('ui_82f07680', '显示全部')}</span>
        <span class="selection-translation-source-toggle-icon" style="transform:rotate(${
          expanded ? 180 : 0
        }deg)">⌄</span>
      </button>
    </div>
  </div>`
}

/** 原版 `Uoe` 的 `ResizeObserver` 口径：原文超过两行才显示折叠按钮。 */
function updateSourceToggle(state: SelectionUiState): void {
  const textElement = state.modal.querySelector<HTMLElement>('.selection-translation-source-text')
  const toggle = state.modal.querySelector<HTMLElement>('[data-action="source-toggle"]')
  if (!textElement || !toggle) return
  const getComputedStyle = window.getComputedStyle
  if (typeof getComputedStyle !== 'function') return
  try {
    const style = getComputedStyle.call(window, textElement)
    const lineHeight = Number.parseFloat(style.lineHeight)
    if (!Number.isFinite(lineHeight)) return
    // 原版 `mUt(e,t) = e > t*2 + 0.5`
    if (textElement.scrollHeight > lineHeight * 2 + 0.5) {
      toggle.style.display = ''
    } else {
      toggle.style.display = 'none'
    }
  } catch {
    // 取不到布局信息时保持隐藏（原版同样在无法测量时不显示）
  }
}

function renderActionButtons(): string {
  return `<div class="translation-action">
    <span class="icon-wrapper" data-action="speak-target" title="${selectionText('ui_8f84b8a0', '朗读')}">${ICON_SPEAK}</span>
    <span class="icon-wrapper" data-action="copy-target" title="${selectionText('ui_4edd1d00', '复制')}">${ICON_COPY}</span>
  </div>`
}

/** 原版 `KQe` 的 `.word-dictionary` 块：单词抬头 + 音标 + 词性释义/例句。 */
function renderDictionaryBlock(record: SelectionRecord, result: SelectionResult): string {
  const definitions = result.definitions ?? []
  const phoneticSourceAi =
    result.phonetic_source === 'ai' ? '<span class="word-phonetic-source">AI</span>' : ''
  const definitionsHtml = definitions
    .map((def) => {
      const example = def.example
      const exampleHtml =
        example && (example.source || example.target)
          ? `<div class="word-example">
              ${
                example.source
                  ? `<span>${highlightText(example.source, record.originalText)}</span>`
                  : ''
              }
              ${
                example.target
                  ? `<span class="word-example-target">${escapeHtml(example.target)}</span>`
                  : ''
              }
            </div>`
          : ''
      return `<div class="word-dictionary-item">
        <div class="word-dictionary-definition">
          <div class="word-dictionary-pos">${escapeHtml(def.pos)}</div>
          <div class="word-dictionary-meaning">${escapeHtml(def.meaning)}</div>
        </div>
        ${exampleHtml}
      </div>`
    })
    .join('')
  // 有道返回美 / 英两条音标时，按「美 /xxx/ [🔊]  英 /xxx/ [🔊]」并排展示，
  // 由用户主动点播；否则退回原有单条音标 + 朗读按钮。
  const usPhonetic = result.us_phonetic
  const ukPhonetic = result.uk_phonetic
  const dualPhonetics =
    usPhonetic || ukPhonetic
      ? `<div class="word-phonetics">
          ${
            usPhonetic
              ? `<span class="word-phonetic-item"><span>${selectionText('ui_9c2b7e41', '美')}</span> ${escapeHtml(usPhonetic)}<span class="icon-wrapper speaker-icon" data-action="speak-us" title="${selectionText('ui_9c2b7e42', '朗读美音')}">${ICON_SPEAK}</span></span>`
              : ''
          }
          ${
            ukPhonetic
              ? `<span class="word-phonetic-item"><span>${selectionText('ui_9c2b7e43', '英')}</span> ${escapeHtml(ukPhonetic)}<span class="icon-wrapper speaker-icon" data-action="speak-uk" title="${selectionText('ui_9c2b7e44', '朗读英音')}">${ICON_SPEAK}</span></span>`
              : ''
          }
        </div>`
      : result.phonetic
        ? `<span class="word-phonetic">${escapeHtml(result.phonetic)}${phoneticSourceAi}</span>`
        : ''
  return `<div class="word-dictionary">
      <div class="word-original">
        <span class="word-original-text">${escapeHtml(record.originalText)}</span>
        ${dualPhonetics}
        ${
          usPhonetic || ukPhonetic
            ? ''
            : `<span class="icon-wrapper" data-action="speak-source" title="${selectionText('ui_8f84b8a0', '朗读')}">${ICON_SPEAK}</span>`
        }
      </div>
      ${definitionsHtml}
    </div>`
}

/** 原版 `KQe` 的 `.word-translation` 卡片（与 `.word-dictionary` 同级，不在其内部）。 */
function renderWordTranslationBlock(result: SelectionResult): string {
  if (!result.translation) return ''
  return `<div class="word-translation">
    <div class="word-translation-text">
      <span>${escapeHtml(result.translation)}</span>
      ${renderActionButtons()}
    </div>
    ${
      result.contextual_analysis
        ? `<div class="word-contextual-meaning">${escapeHtml(result.contextual_analysis)}</div>`
        : ''
    }
  </div>`
}

function renderSentenceResult(
  state: SelectionUiState,
  record: SelectionRecord,
  result: SelectionResult,
  contextualInsideText = false,
): string {
  const text = result.blocks?.length ? result.blocks.join('\n') : result.translation
  // 原版 `KQe`：`selection-translation-card-layout` 只在「仅显示译文」时加。
  const cardLayout =
    state.sentenceDisplayMode === 'translation_only' ? ' selection-translation-card-layout' : ''
  const contextual = result.contextual_analysis
    ? `<div class="word-contextual-meaning">${escapeHtml(result.contextual_analysis)}</div>`
    : ''
  // 原版 `oUt`：译文文字必须包在 `.sentences-translation-text` 里（粗体 16px 等排版）；
  // 此前直接裸文本塞进 `.selection-translation-result-text`，导致只剩普通正文样式。
  const textHtml = `<div class="sentences-translation-text" dir="auto">${escapeHtml(text)}</div>`
  return `<div class="sentences-translation${cardLayout}">
    <div class="selection-translation-result-card">
      <div class="selection-translation-result-text" dir="auto">${
        contextualInsideText ? `${textHtml}${contextual}` : textHtml
      }</div>
      ${renderActionButtons()}
      ${contextualInsideText ? '' : contextual}
    </div>
  </div>`
}

function renderResultArea(
  state: SelectionUiState,
  record: SelectionRecord,
  options: { sentenceLayout: boolean },
): string {
  const result = record.result
  const hasDefinitions = Boolean(result?.definitions?.length)
  const hasDictionaryHeader = Boolean(result && (result.phonetic || hasDefinitions))
  // 原版 `L`：仅译文且没有词典释义时，结果容器才加 sentence-result 类。
  const sentenceOnly = state.sentenceDisplayMode === 'translation_only' && !hasDefinitions
  const containerClass = `translation-result-container${
    sentenceOnly ? ' selection-translation-sentence-result-container' : ''
  }`
  let inner = ''
  if (record.structure === 'loading') {
    inner = `<div class="selection-translation-loading-card">
      <div class="immersive-translate-loading" aria-label="${selectionText('ui_45235e0f', '翻译中')}"></div>
    </div>`
  } else if (record.structure === 'error') {
    inner = `<div class="immersive-translate-error">
      <div class="error-message">${escapeHtml(record.errorMessage || selectionText('ui_cd2b825a', '翻译失败'))}</div>
      <button type="button" class="selection-translation-retry" data-action="retry">${selectionText('ui_cb5bba7f', '点此重试')}</button>
    </div>`
  } else if (result) {
    if (!options.sentenceLayout || hasDefinitions) {
      // 单词划词统一用原版词典版式（抬头 + 译文卡 + 操作图标）：
      // 谷歌/微软没有音标/释义时仅省略释义内容，但格式与免费划词服务一致。
      inner = renderDictionaryBlock(record, result)
      if (result.translation) inner += renderWordTranslationBlock(result)
    } else {
      // 句子没有释义时（即使有音标，也先渲染抬头）走 sentences-translation 分支。
      if (hasDictionaryHeader) inner = renderDictionaryBlock(record, result)
      inner += renderSentenceResult(state, record, result, options.sentenceLayout && sentenceOnly)
    }
  }
  return `<div class="${containerClass}">${inner}</div>`
}

function renderSelectionModal(): void {
  if (!uiState) return
  const state = uiState
  const record = state.records[state.index]
  if (!record) return
  const dark = isDarkMode()
  const isSentenceLayout = isSelectionSentenceRecord(record)
  const rtl = isRtlLanguage(record.targetLanguage)
  state.modal.className = [
    'immersive-translate-modal',
    'selection-text-modal',
    'imt-notranslate',
    isSentenceLayout ? 'selection-translation-sentence-modal' : '',
    dark ? 'dark' : '',
    rtl ? 'modal-rtl' : '',
  ]
    .filter(Boolean)
    .join(' ')
  state.modal.setAttribute('dir', rtl ? 'rtl' : 'ltr')
  const widthStyle =
    state.width !== undefined ? `width:${state.width}px;height:${state.height}px;` : ''
  const resizeHandle = isSentenceLayout
    ? `<div class="selection-translation-resize-handle" title="${selectionText('ui_30b2d34d', '调整划词翻译窗口大小')}" data-action="resize">
        <span></span><span></span><span></span>
      </div>`
    : ''
  // 原版弹窗 DOM 层级（v1.36.5 `KQe`）：
  //   modal > [modal-title,
  //            .selection-translation-content > [source-card, .immersive-translate-modal-body],
  //            .selection-translation-resize-handle]
  // `.selection-translation-content` 必须是 modal 的**直接子节点**，结果区/滚动区
  // 必须位于 `.immersive-translate-modal-body` 内部；旧结构把 content 塞进
  // modal-body，导致大量 CSS 层级选择器全部失配（用户反馈「划词弹窗风格明显不同」）。
  const hasResult = Boolean(record.result?.translation)
  const hasDefinitions = Boolean(record.result?.definitions?.length)
  const sentenceOnly = state.sentenceDisplayMode === 'translation_only' && !hasDefinitions
  const sentenceScrollOutside = isSentenceLayout && sentenceOnly
  const resultArea = renderResultArea(state, record, { sentenceLayout: isSentenceLayout })
  const resultRegion = sentenceScrollOutside
    ? `<div class="selection-translation-result-scroll-region${
        hasResult ? ' has-sentence-result' : ''
      }">${resultArea}</div>`
    : resultArea
  state.modal.innerHTML = `${renderTitleBar(state, record)}
    <div class="selection-translation-content">
      ${renderSourceCard(state, record)}
      <div class="immersive-translate-modal-body imt-notranslate${
        rtl ? ' modal-body-rtl' : ''
      }">${resultRegion}</div>
    </div>
    ${resizeHandle}`
  // 重渲染（服务下拉开合、菜单开合、切换服务…）必须保留现有几何：
  // 旧实现每次 setAttribute('style', ...) 都把 `left/top/width/height` 抹掉，
  // 弹窗会跳到静态位置，服务下拉菜单随之跑到错误位置，用户表现为
  // 「翻译服务不能下拉选择切换」且弹窗位置乱跳。
  const prevLeft = state.modal.style.left
  const prevTop = state.modal.style.top
  const prevWidth = state.modal.style.width
  const prevHeight = state.modal.style.height
  state.modal.setAttribute('style', `position: fixed; display: block; ${widthStyle}`)
  if (!widthStyle) {
    if (prevWidth) state.modal.style.width = prevWidth
    if (prevHeight) state.modal.style.height = prevHeight
  }
  if (prevLeft) state.modal.style.left = prevLeft
  if (prevTop) state.modal.style.top = prevTop
  updateSourceToggle(state)
  updateMenuPlacement(state)
}

const MODAL_WIDTH_TIERS = [450, 520, 600, 680]

interface ModalViewportBounds {
  minWidth: number
  preferredMaxWidth: number
  preferredMaxHeight: number
  hardMaxWidth: number
  hardMaxHeight: number
}

/** 原版 `bYe`：按视口推导划词弹窗的宽度档位与最大高度。 */
function computeModalBounds(viewportWidth: number, viewportHeight: number): ModalViewportBounds {
  const hardMaxWidth = Math.max(0, viewportWidth - 40)
  const hardMaxHeight = Math.max(0, viewportHeight - 20 * 2)
  const minWidth = Math.min(450, hardMaxWidth)
  const preferredMaxWidth = Math.max(
    minWidth,
    Math.min(680, Math.floor(viewportWidth * 0.66), hardMaxWidth),
  )
  const preferredMaxHeight = Math.min(
    hardMaxHeight,
    Math.max(Math.min(280, hardMaxHeight), Math.min(640, Math.floor(viewportHeight * 0.72))),
  )
  return { minWidth, preferredMaxWidth, preferredMaxHeight, hardMaxWidth, hardMaxHeight }
}

/** 原版 `yYe`：在 min/max 之间补齐 450/520/600/680 档位。 */
function expandModalWidthCandidates(minWidth: number, maxWidth: number): number[] {
  const candidates = MODAL_WIDTH_TIERS.filter((width) => width >= minWidth && width <= maxWidth)
  if (!candidates.includes(minWidth)) candidates.unshift(minWidth)
  if (!candidates.includes(maxWidth)) candidates.push(maxWidth)
  return [...new Set(candidates)].sort((a, b) => a - b)
}

/** 原版 `FYe/vYe`：按宽度档位测量自然高度，选第一个不超过高度上限的档位。 */
function measureResponsiveModalSize(
  state: SelectionUiState,
  bounds: ModalViewportBounds,
): { width: number; height: number } | null {
  const modal = state.modal
  if (typeof modal.getBoundingClientRect !== 'function') return null
  const sourceExpanded = state.sourceExpanded
  const fixedWidth = sourceExpanded ? (state.width ?? state.manualWidth) : state.manualWidth
  const heightLimit = sourceExpanded
    ? bounds.hardMaxHeight
    : Math.min(state.manualHeight ?? bounds.preferredMaxHeight, bounds.hardMaxHeight)
  if (heightLimit <= 0 || bounds.hardMaxWidth <= 0) return null
  let candidates: number[]
  if (fixedWidth !== undefined) {
    const clamped = Math.max(1, Math.min(fixedWidth, bounds.hardMaxWidth))
    candidates = [clamped]
  } else {
    candidates = expandModalWidthCandidates(bounds.minWidth, bounds.preferredMaxWidth)
  }
  const style = modal.style
  const saved = {
    display: style.display,
    width: style.width,
    height: style.height,
    minWidth: style.minWidth,
    minHeight: style.minHeight,
    maxWidth: style.maxWidth,
    maxHeight: style.maxHeight,
    visibility: style.visibility,
    transition: style.transition,
  }
  modal.classList.add('selection-translation-measuring')
  style.display = 'block'
  style.height = 'auto'
  style.minWidth = '0'
  style.minHeight = '0'
  style.maxWidth = 'none'
  style.maxHeight = 'none'
  style.visibility = 'hidden'
  style.transition = 'none'
  try {
    const measurements = candidates.map((width) => {
      style.width = `${width}px`
      return {
        width,
        naturalHeight: Math.ceil(modal.getBoundingClientRect().height || 0),
      }
    })
    if (measurements.every((item) => item.naturalHeight <= 0)) return null
    const sorted = [...measurements].sort((a, b) => a.width - b.width)
    const chosen =
      sorted.find((item) => item.naturalHeight <= heightLimit) ?? sorted[sorted.length - 1]
    return {
      width: Math.round(chosen.width),
      height: Math.min(heightLimit, Math.ceil(chosen.naturalHeight)),
    }
  } finally {
    style.display = saved.display
    style.width = saved.width
    style.height = saved.height
    style.minWidth = saved.minWidth
    style.minHeight = saved.minHeight
    style.maxWidth = saved.maxWidth
    style.maxHeight = saved.maxHeight
    style.visibility = saved.visibility
    style.transition = saved.transition
    modal.classList.remove('selection-translation-measuring')
  }
}

function isTextareaFocused(): boolean {
  const active = document.activeElement
  return Boolean(
    active &&
    active.tagName === 'TEXTAREA' &&
    'selectionStart' in active &&
    'selectionEnd' in active,
  )
}

/** 按原版 `BWe/OWe`：先按 `bYe/FYe` 自适应尺寸，再按指针/选区定位。 */
export function positionSelectionModal(): void {
  if (!uiState) return
  const state = uiState
  const record = state.records[state.index]
  if (!record) return
  const gap = 10
  const viewportWidth = window.innerWidth
  const viewportHeight = window.innerHeight
  const bounds = computeModalBounds(viewportWidth, viewportHeight)
  const measured = measureResponsiveModalSize(state, bounds)
  if (measured) {
    state.width = measured.width
    state.height = measured.height
    state.modal.style.width = `${measured.width}px`
    state.modal.style.height = `${measured.height}px`
  } else if (state.manualWidth !== undefined && state.manualHeight !== undefined) {
    state.width = state.manualWidth
    state.height = state.manualHeight
    state.modal.style.width = `${state.manualWidth}px`
    state.modal.style.height = `${state.manualHeight}px`
  }
  const width =
    state.width ?? Math.min(state.modal.offsetWidth || 450, Math.max(0, viewportWidth - 40))
  const height =
    state.height ?? Math.min(state.modal.offsetHeight || 480, Math.max(0, viewportHeight - 40))

  const sourceRect = record.selectionRect
  const anchor = state.anchor.button ?? state.anchor.pointer
  const hasSelectionRect = Boolean(sourceRect && sourceRect.width > 0 && sourceRect.height > 0)
  // 原版 BWe：textarea 选区无指针锚点时，把选区矩形水平居中到弹窗宽度。
  const positionedRect =
    sourceRect && hasSelectionRect && isTextareaFocused() && !anchor
      ? {
          ...sourceRect,
          left: sourceRect.left + Math.max(0, (sourceRect.width - width) / 2),
        }
      : sourceRect

  let left: number
  if (anchor) left = anchor.x - width / 2
  else if (positionedRect) left = positionedRect.left
  else left = (viewportWidth - width) / 2
  if (left + width + gap > viewportWidth) left = viewportWidth - width - gap
  left = Math.max(0, left)

  let top: number
  if (positionedRect && hasSelectionRect) {
    const bottom =
      positionedRect.bottom ??
      ('top' in positionedRect && 'height' in positionedRect
        ? positionedRect.top + positionedRect.height
        : 0)
    const below = bottom + gap
    const maxTop = Math.max(0, viewportHeight - height - gap)
    top = Math.max(0, Math.min(below, maxTop))
  } else {
    let desired = Math.max(0, (viewportHeight - height) / 2)
    if (anchor) {
      const below = anchor.y + gap
      if (below + height <= viewportHeight) desired = below
      else {
        const above = anchor.y - height - gap
        desired = above >= 0 ? above : viewportHeight - height
      }
    }
    top = Math.max(0, desired)
  }
  state.modal.style.left = `${left}px`
  state.modal.style.top = `${top}px`
}

function findActionTarget(event: Event): HTMLElement | null {
  const path = event.composedPath?.() ?? []
  for (const node of path) {
    if (node instanceof HTMLElement && node.dataset?.action) return node
  }
  return null
}

function copyText(text: string): void {
  try {
    void navigator.clipboard?.writeText(text).catch(() => undefined)
  } catch {
    // ignore
  }
  try {
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    document.execCommand('copy')
    textarea.remove()
  } catch {
    // ignore
  }
}

/** 复制按钮的 tooltip 反馈（原版 `mg`：点击后 2 秒内显示「已复制」）。 */
const copyFeedbackTimers = new Map<HTMLElement, ReturnType<typeof setTimeout>>()

function flashCopiedLabel(element: HTMLElement): void {
  const copied = selectionText('ui_e381a576', '已复制')
  const original = selectionText('ui_4edd1d00', '复制')
  const previous = copyFeedbackTimers.get(element)
  if (previous) clearTimeout(previous)
  element.title = copied
  copyFeedbackTimers.set(
    element,
    setTimeout(() => {
      copyFeedbackTimers.delete(element)
      element.title = original
    }, 2000),
  )
}

function clearCopyFeedback(): void {
  for (const timer of copyFeedbackTimers.values()) clearTimeout(timer)
  copyFeedbackTimers.clear()
}

/** 当前记录「原文卡」展示的文本（源恢复就绪后是反查出的原文片段）。 */
function getDisplayedSourceText(state: SelectionUiState, record: SelectionRecord): string {
  if (record.sourceRecovery) {
    const recoveryState = state.recovery.get(record.id)
    return recoveryState?.status === 'ready' ? recoveryState.text : ''
  }
  return record.originalText
}

function onModalClick(event: Event): void {
  if (!uiState) return
  const state = uiState
  const target = findActionTarget(event)
  if (!target) return
  const action = target.dataset.action
  const record = state.records[state.index]
  if (!record) return
  switch (action) {
    case 'close':
      // 原版 wg: g(!1), Ute(!1), i()
      pinnedPersisted = false
      state.pinned = false
      closeSelectionModal({ notify: true })
      break
    case 'history-prev':
      if (state.hooks.isBusy?.()) break
      if (state.index > 0) {
        state.index -= 1
        state.sourceExpanded = false
        state.menuOpen = false
        renderSelectionModal()
        positionSelectionModal()
      }
      break
    case 'history-next':
      if (state.hooks.isBusy?.()) break
      if (state.index < state.records.length - 1) {
        state.index += 1
        state.sourceExpanded = false
        state.menuOpen = false
        renderSelectionModal()
        positionSelectionModal()
      }
      break
    case 'toggle-pin':
      // 原版 Xl: g(!d), Ute(!d)
      state.pinned = !state.pinned
      pinnedPersisted = state.pinned
      renderSelectionModal()
      break
    case 'menu-toggle':
      state.menuOpen = !state.menuOpen
      state.serviceMenuOpen = false
      renderSelectionModal()
      break
    case 'service-toggle':
      state.serviceMenuOpen = !state.serviceMenuOpen
      state.menuOpen = false
      renderSelectionModal()
      break
    case 'service-select': {
      const serviceId = target.dataset.serviceId
      if (!serviceId) break
      state.serviceMenuOpen = false
      renderSelectionModal()
      state.hooks.onServiceChange?.(record, serviceId)
      break
    }
    case 'open-default-model':
      state.serviceMenuOpen = false
      renderSelectionModal()
      state.hooks.onOpenOptions?.()
      break
    case 'toggle-auto-read': {
      const next = !(state.hooks.getAutoRead?.() ?? false)
      state.hooks.onToggleAutoRead?.(next)
      state.menuOpen = false
      renderSelectionModal()
      break
    }
    case 'toggle-display-mode': {
      const next = state.sentenceDisplayMode === 'dual' ? 'translation_only' : 'dual'
      state.sentenceDisplayMode = next
      writeSentenceDisplayMode(next)
      state.hooks.onToggleDisplayMode?.(next)
      state.menuOpen = false
      renderSelectionModal()
      positionSelectionModal()
      break
    }
    case 'ban-once':
      closeSelectionModal({ notify: true })
      state.hooks.onBanOnce?.()
      break
    case 'ban-site':
      closeSelectionModal({ notify: true })
      state.hooks.onBanSite?.()
      break
    case 'ban-forever':
      closeSelectionModal({ notify: true })
      state.hooks.onBanForever?.()
      break
    case 'open-options':
      state.hooks.onOpenOptions?.()
      break
    case 'source-toggle':
      state.sourceExpanded = !state.sourceExpanded
      renderSelectionModal()
      positionSelectionModal()
      break
    case 'speak-source':
    case 'speak-us':
    case 'speak-uk': {
      const sourceText = getDisplayedSourceText(state, record)
      const accent = action === 'speak-us' ? 'us' : action === 'speak-uk' ? 'uk' : undefined
      if (sourceText) {
        state.hooks.onSpeak?.(sourceText, record.sourceLanguage || 'auto', 'original', accent)
      }
      break
    }
    case 'speak-target': {
      const result = record.result
      const text = result?.translation || result?.blocks?.join('\n') || ''
      if (text) state.hooks.onSpeak?.(text, record.targetLanguage || 'zh-CN', 'translation')
      break
    }
    case 'copy-source': {
      const sourceText = getDisplayedSourceText(state, record)
      if (sourceText) {
        copyText(sourceText)
        flashCopiedLabel(target)
        state.hooks.onCopy?.(sourceText)
      }
      break
    }
    case 'copy-target': {
      const result = record.result
      const text = result?.translation || result?.blocks?.join('\n') || ''
      if (text) {
        copyText(text)
        flashCopiedLabel(target)
        state.hooks.onCopy?.(text)
      }
      break
    }
    case 'retry':
      state.hooks.onRetry?.(record)
      break
    default:
      break
  }
}

function onModalMouseDown(event: Event): void {
  if (!uiState) return
  const state = uiState
  const mouse = event as MouseEvent
  const path = event.composedPath?.() ?? []
  const target = findActionTarget(event)
  if (target?.dataset.action === 'resize') {
    mouse.preventDefault()
    const rect = state.modal.getBoundingClientRect()
    state.resize = {
      startX: mouse.clientX,
      startY: mouse.clientY,
      width: rect.width || state.modal.offsetWidth || 450,
      height: rect.height || state.modal.offsetHeight || 480,
    }
    state.modal.classList.add('is-resizing')
    state.modal.classList.add('selection-translation-measuring')
    return
  }
  // 标题栏拖动（排除按钮/分页/下拉/菜单）
  const inRight = path.some(
    (node) =>
      node instanceof HTMLElement &&
      node.classList?.contains('immersive-translate-modal-title-right'),
  )
  const inPagination = path.some(
    (node) =>
      node instanceof HTMLElement && node.classList?.contains('selection-history-pagination'),
  )
  const inTitle = path.some(
    (node) =>
      node instanceof HTMLElement && node.classList?.contains('immersive-translate-modal-title'),
  )
  if (inTitle && !inRight && !inPagination) {
    mouse.preventDefault()
    const styleLeft = Number.parseFloat(state.modal.style.left || '0')
    const styleTop = Number.parseFloat(state.modal.style.top || '0')
    state.drag = {
      startX: mouse.clientX,
      startY: mouse.clientY,
      left: styleLeft,
      top: styleTop,
    }
    state.modal.classList.add('is-dragging')
    state.menuOpen = false
    state.serviceMenuOpen = false
  }
}
