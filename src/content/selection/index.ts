/**
 * 划词翻译的**主流程**（原版 v1.35.4）。
 *
 * 原版证据（`recovery-v1.35.4-unpack/wakaru-unpack/content_main/entry.js`）：
 * - 入口注册 `Vx()`（:47227-47248）：
 *   ```js
 *   t.document.addEventListener("selectionchange", r);
 *   t.document.addEventListener("mouseup", n);
 *   t.document.addEventListener("mousedown", i);
 *   ```
 *   ⇒ `mouseup` 是**主触发点**，`selectionchange` 只维护「当前选区」缓存。
 * - `mouseup` 处理 `Xct()`（:47547-47570）：
 *   ```js
 *   if (!dve(r)) { ep(); if (Yne()) {...return;} if (!m1()) {
 *     ig = {x:e.clientX, y:e.clientY};      // ← 记录鼠标位置（浮标定位用）
 *     gxe(n, t, Zct(e, n));                 // ← 捕获选区
 *     Jct(t);                               // ← 300ms 防抖后触发
 *   } }
 *   ```
 * - 300ms 防抖 `Jct()`（:47405-47470）：`var Jct = ai(async (e)=>{...}, 300);`
 * - 模式分发（:47421-47470）：
 *   ```js
 *   let r = n.rule.selectionTranslation?.triggerMode;
 *   if (r === "direct") { if (o.text) { zV({lastSelection:o, ctx:n, trigger:"direct"}); … } }
 *   if (r !== "icon" && r !== "mini") { Bo = o; … return; }   // ← 快捷键模式
 *   if (o) { lxe({lastSelection:o, ctx:n}); }                  // ← 图标模式
 *   ```
 * - 快捷键模式 `$ct()`（:47598-47640）：`keydown` 记 pressed keycodes、
 *   `keyup` 比对，**只允许同时按一个修饰键**（`h.length === 1`）。
 * - 打开模态 `zV()`（:47865-47877）/ `Gx()`（:47879-47990）：
 *   同语言检查 `jV()`（:47488-47500）—— `enableWhenSameLanguage` 为 `true`
 *   时**永远翻译**，为 `false` 时检测源语言，源==目标则跳过。
 * - 图标触发 `lxe()`（:47705-47835）：`triggerModeForIcon === "click"` ⇒ 点击；
 *   否则 `mouseover` 起 **200ms** 延迟计时器、`mouseout` 清。
 *
 * ⚠️ **架构差异（有意）**：原版划词的 HTTP 请求由 content script 直接发起
 * （`entry.js:43125` 的 `sendMessageStream`）。本项目的分层约束是
 * 「content 不直接发网络请求」⇒ 由 background 代发（`translate:selection`），
 * **提示词原样透传** ⇒ 请求体与原版同构。
 */

import { captureSelection, isInsideEditable, selectableRects } from './capture.ts'
import { buildSelectionPrompts, type SelectionPrompts } from './prompt.ts'
import { isSingleWord } from './word-detect.ts'
import {
  computeButtonPosition,
  parseSelectionResult,
  removeSelectionButton,
  removeSelectionModal,
  showSelectionButton,
  showSelectionModal,
  WRAPPER_CLASS,
  type SelectionResult,
} from './ui.ts'
import { detectLocalLanguages } from '../source-language.ts'
import { isSameTargetLang } from '../../shared/lang.ts'

/** 划词翻译的依赖（由 content/index.ts 注入，避免模块间循环引用）。 */
export interface SelectionDeps {
  /** 当前设置。 */
  getSettings: () => {
    targetLanguage: string
    sourceLanguage: string
    translationService: string
    selectionTranslationService: string
    generalRule: {
      selectionTranslation?: {
        enable?: boolean
        urlPattern?: { matches?: string[]; excludeMatches?: string[] }
        enableWhenSameLanguage?: boolean
        triggerMode?: string
        triggerModeForIcon?: 'hover' | 'click'
        iconStyle?: 'mini' | 'icon'
        enableAutoRead?: boolean
        prompts?: SelectionPrompts
      }
    }
  } | null
  /** 当前页面语言（语言检测的兜底候选）。 */
  getPageLanguage: () => string
  /** 向 background 发消息。 */
  send: <T>(message: {
    type: string
    payload?: Record<string, unknown>
  }) => Promise<{ ok: true; data: T } | { ok: false; error: { code: string; message: string } }>
  /** 提示文案。 */
  t: (key: string) => string
}

/** 捕获到的当前选区（原版的 `Bo`）。 */
let currentSelection: ReturnType<typeof captureSelection> = null
/** 最近一次鼠标位置（原版的 `ig`）。 */
let pointer = { x: 0, y: 0 }
/** 300ms 防抖定时器（原版的 `Jct`）。 */
let debounceTimer: ReturnType<typeof setTimeout> | null = null
/** 图标 hover 触发的 200ms 计时器（原版的 `lxe`）。 */
let iconTimer: ReturnType<typeof setTimeout> | null = null
/** 按下的修饰键码（原版的 `W8`）。 */
let pressedKeys: number[] = []
/** 组合键判定的挂起计时器（原版的 `Tu`）。 */
let comboTimer: ReturnType<typeof setTimeout> | null = null
/** 是否已挂载监听。 */
let mounted = false
/** 依赖。 */
let deps: SelectionDeps | null = null

/** 修饰键 → 键码（原版 `ModifierKeysMap`，`content_main/Ce.js:637-644`）。 */
const MODIFIER_KEY_CODES: Record<string, number> = {
  ctrl: 17,
  alt: 18,
  shift: 16,
  cmd: 91,
  command: 91,
  option: 18,
  control: 17,
}

/**
 * 划词功能是否启用（总开关 + URL 屏蔽）。
 *
 * 原版证据：
 * - 总开关 `generalRule.selectionTranslation.enable`（出厂 `false`）；
 * - URL 屏蔽 `ose.js:1481` / `:1643-1651` 的 `PO()`：
 *   **只看 `excludeMatches`**（`matches` 在划词场景被忽略）。
 */
export function isSelectionEnabled(): boolean {
  const settings = deps?.getSettings()
  if (!settings) return false
  const rule = settings.generalRule.selectionTranslation
  if (!rule?.enable) return false
  const exclude = rule.urlPattern?.excludeMatches ?? []
  if (exclude.length > 0 && matchUrlPattern(location.href, exclude)) return false
  return true
}

/**
 * URL 模式匹配（复用项目已有的实现，语义与原版 `st()` 一致）。
 *
 * 原版的 `excludeMatches` 支持 `*` 通配与 `||` 分隔。
 */
function matchUrlPattern(url: string, patterns: string[]): boolean {
  for (const raw of patterns) {
    for (const pattern of raw.split('||')) {
      const trimmed = pattern.trim()
      if (!trimmed) continue
      const escaped = trimmed.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')
      if (new RegExp(`^${escaped}$`, 'i').test(url)) return true
      if (new RegExp(escaped, 'i').test(url)) return true
    }
  }
  return false
}

/** 事件监听器的清理函数。 */
const cleanups: (() => void)[] = []

/**
 * 挂载划词翻译的监听。
 *
 * 对齐原版 `qct()`（`entry.js:47245-47268`）。
 */
export function mountSelectionTranslation(dependencies: SelectionDeps): void {
  if (mounted) return
  mounted = true
  deps = dependencies

  const onSelectionChange = (event: Event): void => {
    // 原版 `selectionchange` 只维护选区缓存（`gxe(t, e)`），不触发翻译。
    // 原版传入事件 ⇒ 走 `Zct()` 的 `composedPath()` 收集候选根（Shadow DOM 内可选中）。
    currentSelection = captureSelection(WRAPPER_CLASS, event)
  }
  const onMouseUp = (event: MouseEvent): void => {
    pointer = { x: event.clientX, y: event.clientY }
    currentSelection = captureSelection(WRAPPER_CLASS, event)
    if (!currentSelection) {
      removeSelectionButton()
      return
    }
    // 原版 `Xct()`：300ms 防抖后走模式分发。
    clearTimeout(debounceTimer ?? undefined)
    debounceTimer = setTimeout(() => {
      debounceTimer = null
      void dispatchByMode()
    }, 300)
  }
  const onMouseDown = (): void => {
    // 原版 `mousedown` 用于收起浮标（点别处即消失）。
    removeSelectionButton()
  }
  const onKeyDown = (event: KeyboardEvent): void => {
    // 原版 `$ct()`（:47609）：keydown 记 pressed keycodes。
    pressedKeys = [event.keyCode].filter((code) => code > 0)
  }
  const onKeyUp = (event: KeyboardEvent): void => {
    // 原版 `$ct()`（:47609-47635）：keyup 比对，**只允许同时按一个修饰键**。
    const settings = deps?.getSettings()
    const mode = settings?.generalRule.selectionTranslation?.triggerMode ?? 'icon'
    const modifier = MODIFIER_KEY_CODES[mode.toLowerCase()]
    if (modifier === undefined) {
      pressedKeys = []
      return
    }
    const codes = pressedKeys.length > 0 ? pressedKeys : [event.keyCode]
    pressedKeys = []
    if (codes.length !== 1) return
    if (codes[0] !== modifier) return
    if (!currentSelection?.text) return
    void runSelectionTranslation(currentSelection, mode)
  }

  document.addEventListener('selectionchange', onSelectionChange)
  document.addEventListener('mouseup', onMouseUp)
  document.addEventListener('mousedown', onMouseDown)
  document.addEventListener('keydown', onKeyDown)
  document.addEventListener('keyup', onKeyUp)
  cleanups.push(
    () => document.removeEventListener('selectionchange', onSelectionChange),
    () => document.removeEventListener('mouseup', onMouseUp),
    () => document.removeEventListener('mousedown', onMouseDown),
    () => document.removeEventListener('keydown', onKeyDown),
    () => document.removeEventListener('keyup', onKeyUp),
  )
}

/** 卸载划词翻译的监听。 */
export function unmountSelectionTranslation(): void {
  for (const cleanup of cleanups) cleanup()
  cleanups.length = 0
  clearTimeout(debounceTimer ?? undefined)
  clearTimeout(iconTimer ?? undefined)
  clearTimeout(comboTimer ?? undefined)
  debounceTimer = null
  iconTimer = null
  comboTimer = null
  pressedKeys = []
  currentSelection = null
  removeSelectionButton()
  removeSelectionModal()
  mounted = false
  deps = null
}

/**
 * 按 `triggerMode` 分发（原版 :47421-47470）。
 */
async function dispatchByMode(): Promise<void> {
  const settings = deps?.getSettings()
  if (!settings || !isSelectionEnabled()) return
  const mode = settings.generalRule.selectionTranslation?.triggerMode ?? 'icon'
  if (!currentSelection?.text) return

  if (mode === 'direct') {
    await runSelectionTranslation(currentSelection, mode)
    return
  }
  if (mode !== 'icon' && mode !== 'mini') {
    // 快捷键模式：等 keyup（见 `onKeyUp`）。
    return
  }
  // 图标模式：显示浮标，等用户点击（或 hover 延迟触发）。
  showFloatingIcon(mode)
}

/**
 * 显示浮标（原版 `lxe()`，`entry.js:47705-47835`）。
 *
 * `triggerModeForIcon === "click"` ⇒ 点击触发；
 * 否则 `mouseover` 起 **200ms** 延迟触发、`mouseout` 清。
 */
function showFloatingIcon(mode: string): void {
  const settings = deps?.getSettings()
  if (!settings || !currentSelection) return
  const rects = selectableRects(currentSelection.range)
  const position = computeButtonPosition(rects, mode, pointer.x, pointer.y)
  // v0.0.86：原版「划词图标」样式（`selectionTranslation.iconStyle`，
  // `options_v2/entry.js:126421` 附近）—— `mini`（小圆点）/ `icon`（logo）。
  const iconStyle = settings.generalRule.selectionTranslation?.iconStyle ?? 'mini'
  const iconMode = iconStyle === 'icon' ? 'icon' : mode
  const triggerModeForIcon =
    settings.generalRule.selectionTranslation?.triggerModeForIcon ?? 'hover'

  const activate = (): void => {
    removeSelectionButton()
    void runSelectionTranslation(currentSelection!, mode)
  }

  showSelectionButton(position.x, position.y, iconMode, null, activate)

  if (triggerModeForIcon === 'click') return
  // hover 触发：200ms 后自动翻译（原版 `entry.js:47718-47730`）。
  const button = document.getElementById('imt-selection-translation-button')
  if (!button) return
  const onOver = (): void => {
    clearTimeout(iconTimer ?? undefined)
    iconTimer = setTimeout(() => {
      iconTimer = null
      activate()
    }, 200)
  }
  const onOut = (): void => {
    clearTimeout(iconTimer ?? undefined)
    iconTimer = null
  }
  button.addEventListener('mouseover', onOver)
  button.addEventListener('mouseout', onOut)
}

/**
 * 执行一次划词翻译（原版 `Gx()`，`entry.js:47879-47990`）。
 *
 * @param selection 捕获到的选区。
 * @param trigger 触发方式（原版的 `trigger`）。
 */
export async function runSelectionTranslation(
  selection: NonNullable<ReturnType<typeof captureSelection>>,
  trigger: string,
): Promise<void> {
  const dependencies = deps
  if (!dependencies) return
  const settings = dependencies.getSettings()
  if (!settings) return
  if (!isSelectionEnabled()) return
  // contenteditable 内的选区属于「输入框翻译」，不是划词（原版 `Fhe()`）。
  if (isInsideEditable(selection.range)) return

  const text = selection.text.trim()
  if (!text) return

  // 源语言：对**上下文**做检测（原版 `Il()` 的调用点传 `contextText`，
  // `entry.js:43062`）—— 短单词在上下文里才有正确语种。
  const sourceLanguage = await resolveSourceLanguage(selection.contextText)

  // 同语言检查（原版 `jV()`，:47488-47500）：
  // `enableWhenSameLanguage === true` ⇒ 永远翻译；否则源==目标 ⇒ 跳过。
  const rule = settings.generalRule.selectionTranslation
  if (
    rule?.enableWhenSameLanguage === false &&
    isSameTargetLang(sourceLanguage, settings.targetLanguage)
  ) {
    return
  }

  const service = resolveSelectionService(
    settings.selectionTranslationService,
    settings.translationService,
  )
  const isWord = isSingleWord(sourceLanguage, text)

  const anchor = computeButtonPosition(
    selectableRects(selection.range),
    'mini',
    pointer.x,
    pointer.y,
  )
  showSelectionModal(anchor, text, null, {
    isWord,
    onClose: () => removeSelectionModal(),
  })

  let promptOverride: { systemPrompt: string; userPrompt: string } | undefined
  if (isWord) {
    // 原版：单词 ⇒ AI 词典分支（`entry.js:43097-43160`）。
    // ⚠️ `bing-free` 永远走普通翻译（原版 :43064 的显式例外）。
    const prompts = rule?.prompts ?? {
      selectionSystemPrompt: '',
      selectionPrompt: '',
    }
    if (prompts.selectionSystemPrompt) {
      promptOverride = buildSelectionPrompts(
        prompts,
        sourceLanguage,
        settings.targetLanguage,
        text,
        selection.contextText,
      )
    }
  }

  const response = await dependencies.send<{ text: string; isAI?: boolean }>({
    type: 'translate:selection',
    payload: {
      text,
      contextText: selection.contextText,
      from: sourceLanguage,
      to: settings.targetLanguage,
      service,
      ...(promptOverride ? { promptOverride } : {}),
    },
  })

  removeSelectionModal()
  if (!response.ok) return
  const raw = response.data.text
  // 单词模式解析词典 JSON；句子模式直接用译文。
  // 单词模式期望 AI 返回词典 JSON；**非 AI 服务**（免费引擎）只回纯文本
  // ⇒ 原版对 `bing-free` 也走普通翻译分支（`entry.js:43064`），
  // 这里同样降级为「纯译文」，不丢掉结果。
  const parsed: SelectionResult | null =
    isWord && response.data.isAI === true ? parseSelectionResult(raw) : { translation: raw }
  if (!parsed) return
  showSelectionModal(anchor, text, parsed, {
    isWord,
    onClose: () => removeSelectionModal(),
    onCopy: (value) => {
      void navigator.clipboard?.writeText(value)
    },
  })
  // v0.0.86：原版「自动朗读译文」（`selectionTranslation.enableAutoRead`，
  // `options_v2/entry.js:126495` 附近）—— 结果出现后自动播放译文语音。
  // ⚠️ 原版用**远端 TTS 服务**；本项目用浏览器内置 `SpeechSynthesis`
  // （无远端子系统，SPEC §3.2）⇒ 语言/音色可能与原版不同（有意差异）。
  if (settings.generalRule.selectionTranslation?.enableAutoRead) {
    speakTranslation(parsed.translation)
  }
  void trigger
}

/**
 * 朗读译文（浏览器内置 TTS）。
 *
 * 原版证据：原版把朗读交给**远端 TTS 服务**（`entry.js:42203-42208`）——
 * 本项目无远端子系统（SPEC §3.2）⇒ 改用 `window.speechSynthesis`
 * （同语言时读不出 ⇒ 静默跳过，不报错）。
 */
export function speakTranslation(text: string): void {
  const trimmed = text.trim()
  if (!trimmed) return
  try {
    const synthesis = window.speechSynthesis
    if (!synthesis) return
    const utterance = new SpeechSynthesisUtterance(trimmed)
    utterance.lang = document.documentElement.lang || 'zh-CN'
    synthesis.speak(utterance)
  } catch {
    // 浏览器不支持 TTS ⇒ 静默忽略（不影响翻译结果）
  }
}

/**
 * 触发一次划词翻译（供 popup 按钮 / 右键菜单调用）。
 *
 * 原版证据：`content_main/entry.js:117025-117045` 的 `selectionTranslate`：
 * ```js
 * function selectionTranslate(e, { text, trigger }) {
 *   let r = globalThis.getSelection();
 *   let i = r.rangeCount > 0 ? r.getRangeAt(0) : null;
 *   let o = UV(r);
 *   Gx({ selection: { text, range: i, rect: i.getBoundingClientRect(), contextText: o }, ctx: e, trigger });
 * }
 * ```
 * ⇒ 取当前选区 → 直接进主流程（不等 `mouseup`）。
 */
export async function triggerSelectionTranslation(): Promise<void> {
  if (!currentSelection) {
    // 没有缓存的选区 ⇒ 现场捕获一次。
    currentSelection = captureSelection(WRAPPER_CLASS)
  }
  if (!currentSelection?.text) return
  await runSelectionTranslation(currentSelection, 'popup')
}

/**
 * 解析划词用的服务（原版 `l9()`，`entry.js:3420-3446`）。
 *
 * 原版回退链：显式指定 → `inherit`（跟随页面服务）→ 免费组第一个 →
 * `commonService` → Pro 组。
 * 本项目简化为：显式指定 → `inherit` → 页面服务。
 *
 * @param configured 用户配置的场景服务。
 * @param fallback 页面翻译服务。
 */
export function resolveSelectionService(configured: string, fallback: string): string {
  if (configured && configured !== 'inherit' && configured !== 'auto') return configured
  return fallback
}

/**
 * 检测划词的源语言（原版 `Il()`，`entry.js:3447-3465`）。
 *
 * 原版对 `contextText` 做检测；上下文为空时退回选区文本。
 */
async function resolveSourceLanguage(contextText: string): Promise<string> {
  const dependencies = deps
  if (!dependencies) return 'auto'
  const settings = dependencies.getSettings()
  if (!settings) return 'auto'
  const text = contextText.trim()
  if (!text) return settings.sourceLanguage || 'auto'
  try {
    const languages = await detectLocalLanguages([text], settings, dependencies.getPageLanguage())
    const detected = languages[0]
    return detected && detected !== 'auto' ? detected : settings.sourceLanguage || 'auto'
  } catch {
    return settings.sourceLanguage || 'auto'
  }
}

/** 供测试：清空内部状态。 */
export function resetSelectionTranslationState(): void {
  currentSelection = null
  pointer = { x: 0, y: 0 }
  pressedKeys = []
  clearTimeout(debounceTimer ?? undefined)
  clearTimeout(iconTimer ?? undefined)
  clearTimeout(comboTimer ?? undefined)
  debounceTimer = null
  iconTimer = null
  comboTimer = null
}
