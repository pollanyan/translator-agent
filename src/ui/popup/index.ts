/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * 工具栏弹窗（DESIGN §13.3）。
 *
 * 2026-11-07 补齐：5 个网页翻译动作与快捷键**走同一条后台消息**
 * （`translate:page` / `toggle:mode`），新增「翻译到页尾」「翻译正文」
 * 「取消翻译」、源语言、页面状态显示与设置页入口。
 *
 * 本文件不 import 含 zod 的模块（DESIGN §11.2）。
 */

import { fail, type Response } from '../../shared/protocol/response.ts'
import { createSettingsSelect, type SettingsSelectHandle } from '../components/settings-select.ts'
import { attachTooltip } from './tooltip.ts'
import { buildHoverDrawer, buildSelectionDrawer } from './feature-drawers.ts'
import { buildSimpleModeDialog, DEFAULT_DISABLED_FEATURES } from './simple-mode-dialog.ts'
import { applyI18n, loadUiLocale, t } from '../i18n.ts'
import {
  renderMoreServicesIcon,
  renderServiceIconHtml,
} from '../../shared/providers/service-icons.ts'
import { isInterfaceLanguage } from '../../shared/interface-languages.ts'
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
import { matchUrlPattern } from '../../shared/url-pattern.ts'
import { isMacPlatform } from '../../shared/shortcut.ts'
import { STORAGE_KEYS } from '../../shared/constants.ts'
import { getEffectiveSelectionRuleSetting } from '../../shared/selection-service.ts'
import {
  disableAccuratePresetPatch,
  findAccuratePreset,
  setAccuratePresetPatch,
  type AccuratePresetMatch,
} from '../../shared/accurate-config.ts'

// 静态 HTML 文案按当前浏览器语言替换（保留中文 fallback，见 i18n.ts）。
applyI18n()

function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id)
  if (!node) throw new Error(t('ui_688e24ab', id))
  return node as T
}

// 2026-12-13：删除 footer「已译 N 段」（原版 popup 没有这条状态，用户报告
// 「总是显示已译 0 段，不符合实际」）。页面状态只驱动主按钮双态与无障碍播报。
const pageStatusAnnouncerEl = el<HTMLDivElement>('page-status-announcer')
const statusEl = el<HTMLDivElement>('status')
const pageErrorEl = el<HTMLDivElement>('page-error')
const pageErrorTextEl = el<HTMLDivElement>('page-error-text')
const simpleModeToggle = el<HTMLButtonElement>('simple-mode-toggle')
const serviceSelect = el<HTMLSelectElement>('service')
/** 非 AI 翻译服务：AI 精翻 / AI 专家对其无效（原版同样置灰禁用）。 */
const NON_AI_SERVICE_IDS = new Set(['google', 'bing', 'deepl', 'free-model'])
/** 服务 id → 是否 AI 服务（来自 services:list 的 isAI；缺省按已知免费引擎推断）。 */
const serviceAiCapability = new Map<string, boolean>()
function serviceSupportsAi(serviceId = serviceSelect.value): boolean {
  const known = serviceAiCapability.get(serviceId)
  if (typeof known === 'boolean') return known
  return !NON_AI_SERVICE_IDS.has(serviceId)
}
/**
 * 「翻译服务」下拉的**自绘替身**（2026-11-29）。
 *
 * 原版是**自定义下拉**（`Y6()` popup.js:96163-96208）：每个选项渲染
 * `<img class="custom-select-item-img">`（24×24，`margin-right: 8px`，
 * popup.js:1856-1860）+ 名称 ⇒ **原生 `<select>` 放不了图标**。
 * ⇒ 沿用设置页的 `createSettingsSelect`（原生 `<select>` 作为同步载体），
 * 视觉上换成原版的 `.custom-select` 形态。
 */
let serviceSelectHandle: SettingsSelectHandle | null = null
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
const accuratePresetRow = el<HTMLDivElement>('accurate-preset-row')
const accuratePresetToggle = el<HTMLInputElement>('accurate-preset')
const accuratePresetLabel = el<HTMLSpanElement>('accurate-preset-label')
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

/**
 * 简洁模式确认弹窗（原版 `gP()` `popup.js:87710-87905`）。
 *
 * 原版流程：点开关 ⇒ `openModeDialog()` 弹窗（选要保留的功能）⇒ 点「开启简洁模式」
 * ⇒ `changeMode("simple", disabledFeatures)` 写
 * `popupMode: "simple"` + `simpleModeDisabledFeatures`，然后进入简洁模式。
 */
let simpleModeDialogEl: HTMLElement | null = null

function openSimpleModeDialog(): void {
  closeSimpleModeDialog()
  const disabled = Array.isArray(drawerSettings.simpleModeDisabledFeatures)
    ? (drawerSettings.simpleModeDisabledFeatures as string[])
    : [...DEFAULT_DISABLED_FEATURES]
  const { overlay, setSaving, setError } = buildSimpleModeDialog({
    texts: {
      title: t('ui_9b664371'),
      webUnaffected: t('ui_dfafc25f'),
      enabledChoices: t('ui_b509483d'),
      confirm: t('ui_9b664371'),
      saving: t('ui_383c3d39'),
      turnOffAnytime: t('ui_1de55411'),
      closeLabel: t('ui_abffe29b'),
      featureLabel: (feature) => (feature === 'selection' ? t('ui_9b4f2d68') : t('ui_be6288e2')),
    },
    disabledFeatures: disabled,
    onConfirm: (disabledFeatures) => {
      setSaving(true)
      setError('')
      void (async () => {
        const response = await send({
          type: 'config:set',
          payload: {
            // 原版 `fS()`：两个键一起写（`popup.js:48322-48329`）。
            patch: { popupMode: 'simple', simpleModeDisabledFeatures: disabledFeatures },
          },
        })
        if (!response.ok) {
          setSaving(false)
          setError(localizeBackgroundError(response.error) || t('ui_3cecc854'))
          return
        }
        drawerSettings.popupMode = 'simple'
        drawerSettings.simpleModeDisabledFeatures = disabledFeatures
        closeSimpleModeDialog()
        renderSimpleMode('simple')
      })()
    },
    onClose: () => closeSimpleModeDialog(),
  })
  simpleModeDialogEl = overlay
  // ⚠️ 2026-12-03：原版抽屉遮罩是 `.popup-container` 的直接子节点
  //（真机 dump：`div.drawer-overlay` 与 `.popup-content` 同级）⇒ 挂到 container，
  // 否则会被 `.popup-content` 的 `padding:14px 16px` 内缩。
  document.querySelector('.popup-container')?.appendChild(overlay)
}

function closeSimpleModeDialog(): void {
  simpleModeDialogEl?.remove()
  simpleModeDialogEl = null
}

/** 悬停 / 划词设置抽屉（原版 `QB()` `popup.js:97935` / `r1()` `:98366`），懒创建。 */
let hoverDrawerEl: HTMLElement | null = null
let selectionDrawerEl: HTMLElement | null = null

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

/** 「双语 / 仅译文」按钮的 tooltip 句柄（原版 `hr`，`Wde()` 里的 `f(hr, {...})`）。 */
let modeTooltip: ReturnType<typeof attachTooltip> | null = null
/** 当前网站的**建议**模式（原版 `ctx.rule.translationMode`）；`null` = 无建议。 */
let siteSuggestedMode: 'dual' | 'translation' | null = null

/**
 * `[A]` 模式键的 title / tooltip —— 照抄原版 `b()`（popup.js:103261-103275）：
 *
 * ```js
 * function b() {
 *     if (translationMode) {                                  // ctx.rule.translationMode = 站点建议
 *         if (d !== translationMode) {                        // d = rawUserConfig.translationMode
 *             return t_1("translationModeDiffTooltip", { translationMode: A(translationMode) });
 *         }
 *         return t_1("translationModeSameTooltip", { translationMode: A(translationMode) });
 *     }
 *     return t_1(a === "dual" ? "changeToOnlyTempTranslationMode" : "changeToDualTempTranslationMode");
 * }
 * ```
 * 其中 `A(mode)` = 该模式的**本地化名**（`translationMode.dual` = 双语对照 /
 * `translationMode.translation` = 仅译文）。
 *
 * ⚠️ 原版这里是 **hover tooltip**（`f(hr, { text: x, multiple: true, tipStyle: {
 *   left: -20, transform: "unset", fontSize: 13, whiteSpace: "pre" } })`），
 * 不是原生 `title` ⇒ 我们也用 tooltip。
 * ⚠️ 文案含 `\n`（两行）⇒ 气泡必须 `white-space: pre`（原版 `tipStyle.whiteSpace`）。
 */
function updateModeButtonTitle(): void {
  const label = (mode: 'dual' | 'translation'): string =>
    mode === 'dual' ? t('ui_7dc23478') : t('ui_ed3e914b')
  let text: string
  if (siteSuggestedMode) {
    // `d !== translationMode`：用户显式设置的模式与站点建议**不同** ⇒ 提示「仍切换」。
    const userMode = currentMode
    if (userMode !== siteSuggestedMode) {
      text = t('ui_336d520d').replace('{translationMode}', label(siteSuggestedMode))
    } else {
      text = t('ui_6a6c5f5c').replace('{translationMode}', label(siteSuggestedMode))
    }
  } else {
    text = currentMode === 'dual' ? t('ui_b825d10f') : t('ui_f25f0edd')
  }
  if (modeTooltip) {
    modeTooltip.setText(text)
  } else {
    // 首次：把按钮包进 tooltip（原版 tipStyle：left -20 / 取消 transform / 13px / 预格式）。
    const btnParent = toggleModeBtn.parentElement
    const btnNext = toggleModeBtn.nextSibling
    modeTooltip = attachTooltip(toggleModeBtn, {
      text,
      multiple: true,
      tipStyle: {
        left: '-20px',
        transform: 'unset',
        fontSize: '13px',
        whiteSpace: 'pre',
      },
    })
    btnParent?.insertBefore(modeTooltip.root, btnNext)
  }
  // ⚠️ **不设 `title`**：原版这个按钮没有任何 `title` 属性（`Wde()` @popup.js:103283
  // 只渲染 `f(hr, {…children: f("div", {class:"translate-mode", onClick})})`），
  // 悬停提示**只**来自自绘气泡。设了 `title` 会在气泡下方再弹一个浏览器原生提示框，
  // 与原版不符。无障碍名改由 `aria-label` 承载。
  toggleModeBtn.setAttribute('aria-label', text.replace(/\n/g, ' '))
}

/**
 * 读取**站点建议**的翻译模式（原版 popup 的 `ctx.rule.translationMode`）。
 *
 * 原版证据（`recovery-v1.35.4-unpack/wakaru-unpack/popup/popup.js:103232`）：
 * ```js
 * let d = ctx.config.rawUserConfig?.translationMode;   // 用户显式设置
 * let translationMode = ctx.rule.translationMode;      // 站点规则建议（合并后）
 * ```
 * 出厂 808 条规则中只有 `pdf` 与 `mfacebook` 写了 `translationMode: "translation"`；
 * 其余站点 ⇒ `undefined` ⇒ tooltip 走「当前为双语对照 / 仅译文」分支。
 *
 * 与本项目原来算的 `translationModeUrlPattern`（用户自己配的 URL 规则）**不是一回事**：
 * 那是用户配置、在 content 侧生效；这里要的是**站点规则包**给出的建议。
 */
async function loadSiteSuggestedMode(): Promise<void> {
  const url = currentTabUrl
  if (!url) {
    siteSuggestedMode = null
    return
  }
  const response = await send<{ translationMode?: 'dual' | 'translation' | null }>({
    type: 'rule:match',
    payload: { url },
  })
  siteSuggestedMode = response.ok ? (response.data.translationMode ?? null) : null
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

/**
 * 悬停 / 划词设置抽屉（原版 `QB()` `popup.js:97935` / `r1()` `:98366`）。
 *
 * 原版这两个功能按钮点击后**弹出配置抽屉**，不是直接执行翻译
 * （`XB()` `:98821-98852` 的 `d(true)` / `p(true)`）。
 */

/** 读 `generalRule` 的当前值（读回值优先，缺失时用 schema 出厂值）。 */
function currentGeneralRule(): Record<string, unknown> {
  return (drawerSettings.generalRule ?? {}) as Record<string, unknown>
}

/** 悬停抽屉的当前状态（原版 `QB()` 的 `i` / `s` / `c`，`:97937-97944`）。 */
function readHoverState(): { enabled: boolean; trigger: string; effect: string } {
  const rule = currentGeneralRule()
  const holdKey = String(rule.mouseHoverHoldKey ?? 'Off')
  const preferenceKey = String(rule.mouseHoverPreferenceKey ?? 'Ctrl')
  // 原版：`mouseHoverHoldKey !== "Off"` 且与偏好键不同 ⇒ 用 `mouseHoverHoldKey`。
  const trigger = holdKey !== 'Off' && preferenceKey !== holdKey ? holdKey : preferenceKey
  return {
    enabled: holdKey !== 'Off',
    trigger,
    effect: String(rule.mouseHoverEffect ?? 'translateRestore'),
  }
}

/** 划词抽屉的当前状态（原版 `r1()` 的 `g` / `p`，`:98369-98370`）。 */
function readSelectionState(): { enabled: boolean; trigger: string } {
  const selection = getEffectiveSelectionRuleSetting({ generalRule: currentGeneralRule() })
  return {
    enabled: selection.enable === true,
    trigger: String(selection.triggerMode ?? 'icon'),
  }
}

/**
 * 悬停触发方式的显示文案 —— **两个函数，不能合并**（原版也是两个）：
 *
 * - 下拉选项用 `x()`（`popup.js:98040-98057`）：修饰键分支返回 `` `+ ${lr(name)}` ``（**带 `+`**）；
 * - demo 区用 `C()`（`popup.js:98058-98071`）：修饰键分支返回 `lr(name)`（**不带 `+`**）。
 *
 * 2026-11-29 实测发现：keycap 用 `x()` 会显示成 `+ Ctrl`（原版 keycap 只有 `Ctrl`）。
 */
function hoverTriggerLabel(option: string, forOption = true): string {
  switch (option) {
    case 'hover':
      return t('ui_64feb286')
    case 'MouseHoldKeyPressHold':
      return t('ui_3e7c2d89').replace(/^\+\s*/, '')
    case 'Auto':
      return t('ui_dcd0341e')
    case 'OtherCustom':
    case 'Other':
      return t('ui_801de308')
    case 'Off':
      return t('ui_a4698723')
    default:
      return forOption ? `+ ${option}` : option
  }
}

/** 悬停触发效果的显示文案（原版 `b()`，`popup.js:98041-98051`）。 */
function hoverEffectLabel(option: string): string {
  if (option === 'translateRestore') return t('ui_f1cf3786')
  if (option === 'translateOnly') return t('ui_2e7d5c19')
  if (option === 'restoreOnly') return t('ui_6a1f8e34')
  return option
}

/**
 * 划词触发方式的显示文案（原版 `k()`，`popup.js:98512-98523`）：
 * 三个语义项各有专属文案；其余（`Ctrl`/`Alt`/`Shift`）返回 `` `+ ${lr(name)}` ``
 * ⇒ **必须带上键名本身**（此前统一返回「划词快捷键」⇒ 三个选项显示成一样）。
 */
function selectionTriggerLabel(option: string): string {
  if (option === 'direct') return t('ui_d69d8093')
  if (option === 'icon') return t('ui_e105134d')
  if (option === 'mini') return t('ui_875ce882')
  return `+ ${option}`
}

function openHoverDrawer(): void {
  if (!hoverDrawerEl) {
    hoverDrawerEl = buildHoverDrawer({
      texts: {
        title: t('ui_6bf6d8b4'),
        enableLabel: t('ui_8384ee7f'),
        triggerModeLabel: t('ui_7b4e2f19'),
        triggerEffectLabel: t('ui_7a2c9e38'),
        footerText: t('ui_9f4c1d73'),
        triggerLabel: hoverTriggerLabel,
        effectLabel: hoverEffectLabel,
      },
      state: readHoverState(),
      callbacks: {
        onToggleEnabled: (enabled, fallbackKey) => void applyHoverEnabled(enabled, fallbackKey),
        onSelectTrigger: (option) => void applyHoverTrigger(option),
        onSelectEffect: (option) => void applyHoverEffect(option),
        // 原版 `onFooterClick` / 选 `Other` ⇒ 打开设置页 `#shortcuts` 并关闭（`:97937`）。
        onFooterClick: () => {
          closeHoverDrawer()
          void chrome.tabs
            .create({ url: chrome.runtime.getURL('options.html#shortcuts') })
            .catch(() => chrome.runtime.openOptionsPage())
        },
        onClose: () => closeHoverDrawer(),
      },
    })
    document.querySelector('.popup-container')?.appendChild(hoverDrawerEl)
  } else {
    // 状态可能已变（页面切换 / 配置外部改动）⇒ 重建内容。
    hoverDrawerEl.remove()
    hoverDrawerEl = null
    openHoverDrawer()
    return
  }
  hoverDrawerEl.hidden = false
  hoverDrawerEl.classList.add('drawer-visible')
}

function closeHoverDrawer(): void {
  if (!hoverDrawerEl) return
  hoverDrawerEl.hidden = true
  hoverDrawerEl.classList.remove('drawer-visible')
}

function openSelectionDrawer(): void {
  if (selectionDrawerEl) {
    selectionDrawerEl.remove()
    selectionDrawerEl = null
  }
  selectionDrawerEl = buildSelectionDrawer({
    texts: {
      title: t('ui_2d1828de'),
      enableLabel: t('ui_5c1a7d34'),
      triggerModeLabel: t('ui_7b4e2f19'),
      triggerLabel: selectionTriggerLabel,
      selectedContentLabel: t('ui_22666e2f'),
    },
    state: readSelectionState(),
    callbacks: {
      onToggleEnabled: (enabled, fallbackTrigger) =>
        void applySelectionEnabled(enabled, fallbackTrigger),
      onSelectTrigger: (option) => void applySelectionTrigger(option),
      onClose: () => closeSelectionDrawer(),
    },
  })
  document.querySelector('.popup-container')?.appendChild(selectionDrawerEl)
  selectionDrawerEl.hidden = false
  selectionDrawerEl.classList.add('drawer-visible')
}

function closeSelectionDrawer(): void {
  if (!selectionDrawerEl) return
  selectionDrawerEl.hidden = true
  selectionDrawerEl.classList.remove('drawer-visible')
}

/** 写 `generalRule` 的若干键并刷新配置缓存（原版 `setSettings((w) => ({generalRule: ...}))`）。 */
async function patchGeneralRule(patch: Record<string, unknown>): Promise<boolean> {
  const response = await send({
    type: 'config:set',
    payload: { patch: { generalRule: { ...currentGeneralRule(), ...patch } } },
  })
  if (!response.ok) {
    setStatus(localizeBackgroundError(response.error), true)
    return false
  }
  drawerSettings.generalRule = { ...currentGeneralRule(), ...patch }
  return true
}

/**
 * 悬停开关（原版 `h()`，`popup.js:97958-97975`）：
 * 勾上 ⇒ `mouseHoverHoldKey = 偏好键`；取消 ⇒ `"Off"`。
 */
async function applyHoverEnabled(enabled: boolean, fallbackKey: string): Promise<void> {
  const rule = currentGeneralRule()
  const preferenceKey = String(rule.mouseHoverPreferenceKey ?? fallbackKey ?? 'Ctrl')
  if (await patchGeneralRule({ mouseHoverHoldKey: enabled ? preferenceKey : 'Off' })) {
    reopenHoverDrawer()
  }
}

/**
 * 悬停触发方式（原版 `y()`，`popup.js:97976-97998`）：
 * 写 `mouseHoverPreferenceKey`；**已启用**时同步 `mouseHoverHoldKey`。
 * 选 `Other` ⇒ 打开设置页 `#shortcuts` 并关闭抽屉。
 */
async function applyHoverTrigger(option: string): Promise<void> {
  if (option === 'Other') {
    closeHoverDrawer()
    void chrome.tabs
      .create({ url: chrome.runtime.getURL('options.html#shortcuts') })
      .catch(() => chrome.runtime.openOptionsPage())
    return
  }
  if (option === 'OtherCustom') return
  const rule = currentGeneralRule()
  const patch: Record<string, unknown> = { mouseHoverPreferenceKey: option }
  if (String(rule.mouseHoverHoldKey ?? 'Off') !== 'Off') patch.mouseHoverHoldKey = option
  if (await patchGeneralRule(patch)) reopenHoverDrawer()
}

/** 悬停触发效果（原版 `A()`，`popup.js:97999-98011`）：`Auto` 时不可选。 */
async function applyHoverEffect(option: string): Promise<void> {
  if (readHoverState().trigger === 'Auto') return
  if (await patchGeneralRule({ mouseHoverEffect: option })) reopenHoverDrawer()
}

/** 划词开关（原版 `M()`，`popup.js:98424-98438`）：写 `selectionTranslation.enable`。 */
async function applySelectionEnabled(enabled: boolean, fallbackTrigger: string): Promise<void> {
  const rule = currentGeneralRule() as Record<string, unknown>
  const selection = (rule.selectionTranslation ?? {}) as Record<string, unknown>
  const add = (rule['selectionTranslation.add'] ?? {}) as Record<string, unknown>
  const triggerMode = String(selection.triggerMode ?? fallbackTrigger ?? 'icon')
  const patch = {
    selectionTranslation: {
      ...selection,
      enable: enabled,
      triggerMode,
    },
    // 原版 v1.36.5 写 `.add`；与基础对象同步，避免划词弹窗“永久禁用”写入的
    // `.add.enable=false` 覆盖这里的重新开启。
    'selectionTranslation.add': {
      ...add,
      enable: enabled,
      triggerMode,
    },
  }
  if (await patchGeneralRule(patch)) reopenSelectionDrawer()
}

/** 划词触发方式（原版 `D()`，`popup.js:98496-98509`）：写 `triggerMode`。 */
async function applySelectionTrigger(option: string): Promise<void> {
  const rule = currentGeneralRule() as Record<string, unknown>
  const selection = (rule.selectionTranslation ?? {}) as Record<string, unknown>
  const add = (rule['selectionTranslation.add'] ?? {}) as Record<string, unknown>
  if (
    await patchGeneralRule({
      selectionTranslation: { ...selection, triggerMode: option },
      'selectionTranslation.add': { ...add, triggerMode: option },
    })
  ) {
    reopenSelectionDrawer()
  }
}

function reopenHoverDrawer(): void {
  closeHoverDrawer()
  hoverDrawerEl?.remove()
  hoverDrawerEl = null
  openHoverDrawer()
}

function reopenSelectionDrawer(): void {
  closeSelectionDrawer()
  selectionDrawerEl?.remove()
  selectionDrawerEl = null
  openSelectionDrawer()
}

/**
 * AI 专家禁用的原因文案（原版 `qB()` @`popup.js:97797-97802`）：
 * 当前服务是 `"free-model"` ⇒ `popup.useAiTranslationService.free-model`，
 * 否则 ⇒ `popup.useAiTranslationService`。
 */
function assistantDisabledReason(): string {
  const serviceId = serviceSelect?.value ?? ''
  return serviceId === 'free-model' ? t('ui_9b9e1416') : t('ui_1f036008')
}

/**
 * 渲染 AI 专家下拉（原版 `$f` 的 AI 专家分支，`popup.js:97533-97558`）。
 *
 * 原版：没有可选专家时**只有一项**「通用」且 `disabled: true`，外面包一层
 * `hr` tooltip（`clickOnly: true`）说明原因（`qB()` @`:97797`）。
 *
 * ⚠️ 2026-11-29：此前这里渲染 22 个 id（`AI_ASSISTANT_IDS`），提示词正文由服务端
 * 下发、本项目并不实现（SPEC §A.5）⇒ 那是**空壳列表**，应还原成原版的禁用形态。
 */
let assistantTipRef: ReturnType<typeof attachTooltip> | null = null
let currentServiceAssistantId = 'common'

/** 专家显示名：界面语言文案优先，回退 name，再回退 id（原版 `hK()`）。 */
function assistantOptionLabel(item: Record<string, unknown>): string {
  const i18n = item.i18n as Record<string, { name?: unknown }> | undefined
  const localized = i18n?.[interfaceLanguage()]?.name
  return String(localized || item.name || item.id || 'common')
}

/**
 * 按当前服务的 AI 能力渲染「AI 专家」下拉。
 *
 * - 非 AI 服务（Google / Microsoft / DeepL 等）：置灰禁用 + 仅「通用」+ 点击 tooltip 说明原因；
 * - AI 服务：可打开，选项 = 通用 / 自动（>1 个专家）/ 已安装与自定义专家 / 更多 AI 专家。
 */
function renderAssistantOptions(assistantId = currentServiceAssistantId): void {
  const supported = serviceSupportsAi()
  const row = document.getElementById('assistant-row')
  assistantSelect.textContent = ''
  const add = (value: string, label: string): void => {
    const option = document.createElement('option')
    option.value = value
    option.textContent = label
    assistantSelect.appendChild(option)
  }
  add('common', t('ui_8c44ee6a'))
  if (!supported) {
    assistantSelect.value = 'common'
    assistantSelect.disabled = true
    row?.classList.add('is-disabled')
    assistantTipRef?.setText(assistantDisabledReason())
    assistantTipRef?.setDisabled(false)
    assistantTipRef?.root.classList.remove('assistant-enabled')
    const anchor =
      assistantTipRef?.root.querySelector<HTMLElement>('[role="tooltip"]')?.parentElement
    if (anchor) anchor.hidden = true
    return
  }
  const merged = new Map<string, Record<string, unknown>>()
  const settings = drawerSettings as {
    aiAssistants?: unknown
    customAiAssistants?: unknown
  }
  for (const source of [settings.aiAssistants, settings.customAiAssistants]) {
    if (!Array.isArray(source)) continue
    for (const raw of source) {
      if (!raw || typeof raw !== 'object') continue
      const item = raw as Record<string, unknown>
      if (typeof item.id !== 'string' || !item.id || merged.has(item.id)) continue
      merged.set(item.id, item)
    }
  }
  const list = [...merged.values()]
  if (list.length > 1) add('auto', t('ui_a1b2c3d1'))
  for (const item of list) add(String(item.id), assistantOptionLabel(item))
  add('more', t('ui_a1b2c3d2'))
  const keep = assistantId || 'common'
  if (keep !== 'more' && ![...assistantSelect.options].some((option) => option.value === keep)) {
    add(keep, keep)
  }
  assistantSelect.value = [...assistantSelect.options].some((option) => option.value === keep)
    ? keep
    : 'common'
  assistantSelect.disabled = false
  row?.classList.remove('is-disabled')
  assistantTipRef?.root.classList.add('assistant-enabled')
  assistantTipRef?.setDisabled(true)
  const anchor = assistantTipRef?.root.querySelector<HTMLElement>('[role="tooltip"]')?.parentElement
  if (anchor) anchor.hidden = true
}

/** 按当前服务 AI 能力刷新「AI 精翻」与「AI 专家」两行的可用态。 */
function applyServiceAiUi(): void {
  const supported = serviceSupportsAi()
  const aiRow = document.getElementById('ai-context-row')
  aiRow?.classList.toggle('is-disabled', !supported)
  aiContextToggle.disabled = !supported
  if (supported) {
    aiContextToggle.removeAttribute('aria-disabled')
  } else {
    aiContextToggle.checked = false
    aiContextToggle.setAttribute('aria-disabled', 'true')
  }
  renderAssistantOptions()
}

/** 显示扩展版本号（footer 中间；原版 popup 的 `V {version}`）。 */
function renderPopupVersion(): void {
  try {
    popupVersion.textContent = `V ${chrome.runtime.getManifest().version}`
  } catch {
    popupVersion.textContent = ''
  }
}

const translateBtn = el<HTMLButtonElement>('mt-translate-button')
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
  /** content script 是否已在本页就绪（原版 `isContentReady`）。 */
  contentReady?: boolean
}

/**
 * 界面语言（原版 `interfaceLanguage`：未配置时取浏览器界面语言，
 * `content_main/mK_2.js:226-229` `getBrowserInterfaceLanguage()`）。
 * 语言名按它选本地化变体（原版 `Ht()`，`options/nn.js:28-58`）。
 */
/**
 * 当前界面语言。
 *
 * ⚠️ 2026-12-06（F-261）：此前只读 `chrome.i18n.getUILanguage()`（**浏览器**语言），
 * 忽略用户在设置页选的 `interfaceLanguage` ⇒ popup 的语言名（「自动检测」/
 * 「简体中文」/「英语 (English)」）永远按浏览器语言渲染 —— 用户把界面语言切到
 * 英文后，popup 里仍是中文。
 *
 * 原版 `popup.js:83946` 用的是 `ctx.config.interfaceLanguage`（配置项）而非
 * 浏览器语言 ⇒ 这里改为「配置优先、浏览器兜底」，与 `applyConfiguredInterfaceLocale`
 * 的判定顺序一致。配置在 `applyConfiguredInterfaceLocale()` 里读回后缓存进
 * `configuredInterfaceLanguage`，避免每次渲染都发消息。
 */
let configuredInterfaceLanguage = ''

function interfaceLanguage(): string {
  if (configuredInterfaceLanguage) return configuredInterfaceLanguage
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
 * 「暂无权限翻译当前页面」卡片（原版 `Wde` @popup.js:103230-103280）。
 *
 * 原版把这条消息放在主按钮行之后、「更多功能」按钮组之前；样式是
 * 1px 红边 + 圆角 12 + 左侧红点的卡片（`popup.css:2267-2303`）。
 * ⚠️ 2026-12-13 之前我们把它写成 `#status.warn` 的橙色整行、且位于最底部
 * ⇒ 位置与形态都与原版不符。
 */
function showPageError(text: string): void {
  pageErrorTextEl.textContent = text
  pageErrorEl.hidden = false
}

function hidePageError(): void {
  pageErrorTextEl.textContent = ''
  pageErrorEl.hidden = true
}

/**
 * 关闭 popup —— 原版 `Bd()` @popup.js:106471-106500：
 * 所有 `sendMessageToContent(...)`（`t` 缺省 true）在消息发出后
 * `setTimeout(() => globalThis.close(), 100)`。
 *
 * ⇒ 主按钮（翻译 / 显示原文）、模式切换、翻译到页尾点击后都自动关闭。
 */
function closePopupSoon(): void {
  setTimeout(() => {
    try {
      // 单测里 jsdom 的全局对象在测试结束后会被还原 ⇒ 用 `typeof` 守卫，
      // 避免卸载后的定时器抛 ReferenceError（与真实 popup 行为无关）。
      if (typeof window !== 'undefined') globalThis.close()
    } catch {
      /* jsdom 的 window.close 可能未实现；真实 popup 不受影响 */
    }
  }, 100)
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
  // ⚠️ F-261：语言名（`languageLabel(code, uiLanguage)`）也要按配置语言渲染，
  //   不只限于 `data-i18n` 元素 ⇒ 先缓存，再决定是否载入覆盖表。
  configuredInterfaceLanguage = locale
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

/**
 * 后台错误码 → i18n 键。
 *
 * ⚠️ 2026-12-06（F-265）：popup 此前直接显示 `response.error.message`，
 * 而 Service Worker 那边是**固定中文**（没有多语言表）⇒ 英文用户看到中文。
 * 这里按 `error.code` 换成 UI 侧文案；未登记的码回退后台原文。
 */
const POPUP_ERROR_KEYS: Record<string, string> = {
  // ⚠️ 只覆盖**后台固定生成**的错误码（Service Worker 里写死中文的那些）。
  // `send_failed` / `no_response` **不覆盖** —— 它们的 `message` 是
  // `send()` 捕获到的**原始异常文本**（如「后台连接中断」/「消息格式不合法」），
  // 用户需要看到它；换成泛化文案反而丢信息（实测打破了既有测试的语义）。
  no_tab: 'ui_popup_err_no_tab',
  content_unreachable: 'ui_popup_err_unreachable',
  invalid_message: 'ui_popup_err_invalid',
}

/**
 * 把后台返回的错误渲染成本地化文案。
 *
 * `code` 未登记 / 无 `code` 时用后台原文（至少不是空白）。
 */
function localizeBackgroundError(error?: { code?: string; message?: string }): string {
  if (!error) return ''
  const key = error.code ? POPUP_ERROR_KEYS[error.code] : undefined
  if (key) return t(key)
  return error.message ?? ''
}

/** 免费引擎的本地化名（原版 `translationServices.google/bing`）。 */
function freeServiceLabel(id: string): string | null {
  if (id === 'google') return t('ui_68c3025c')
  if (id === 'bing') return t('ui_2d338d66')
  return null
}

/** 用后台支持的服务列表填充「翻译服务」下拉（失败时保留 HTML 里的 google/bing）。 */
async function populateServices(): Promise<void> {
  const response = await send<{
    services: {
      id: string
      name: string
      group?: 'free' | 'pro' | 'custom'
      isAI?: boolean
    }[]
  }>({ type: 'services:list', payload: { includeHidden: false } })
  if (!response.ok || !response.data.services?.length) return
  serviceAiCapability.clear()
  for (const service of response.data.services) {
    serviceAiCapability.set(
      service.id,
      typeof service.isAI === 'boolean' ? service.isAI : !NON_AI_SERVICE_IDS.has(service.id),
    )
  }
  const current = serviceSelect.value
  serviceSelect.textContent = ''
  // 分组：与设置页「翻译服务列表」**一致**（v0.0.83 · 用户要求）。
  //
  // 原版 popup 按四组渲染（`popup/popup.js:51040-51060`）：
  // 免费用户 / Pro 会员模型 / Max 会员模型 / 其他自定义
  // （i18n `freeUser` / `proModel` / `maxModel` / `translationServicesGroup.custom`）。
  // 我们无会员（SPEC §3.2）⇒ Pro / Max / 自定义合并为**「大模型」**，
  // 只剩「免费」与「大模型」两组 —— 与设置页口径相同。
  const groups: { key: string; label: string }[] = [
    { key: 'free', label: t('ui_5c9d1e42') },
    { key: 'model', label: t('ui_7e2f8b13') },
  ]
  const byGroup = new Map<string, { id: string; name: string }[]>()
  // 免费引擎 id（`src/background/services/resolver.ts` 的 `listConfiguredServices`
  // 里前两个：google / bing）—— 其余（内置目录提供商 MiniMax / DeepSeek…、
  // 内置 AI 服务、用户自定义模型 API）一律进「大模型」组。
  const FREE_ENGINE_IDS = new Set(['google', 'bing'])
  for (const service of response.data.services) {
    const key = FREE_ENGINE_IDS.has(service.id) ? 'free' : 'model'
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
      //
      // ⚠️ 2026-12-06（F-261）：免费引擎的名字此前是后台 `FREE_LABELS` 里的
      //   硬编码中文 ⇒ 界面语言切英文后仍是「谷歌翻译」。原版把这两条放在
      //   `locales/*.json` 的 `translationServices.google/bing`
      //   （zh-CN「谷歌翻译」/ en「Google Translate」）⇒ 这里按 id 走 `t()`。
      option.textContent = freeServiceLabel(service.id) ?? (service.name || service.id)
      optgroup.appendChild(option)
    }
    serviceSelect.appendChild(optgroup)
  }
  if (response.data.services.some((s) => s.id === current)) {
    serviceSelect.value = current
  }
  syncServiceSelectVisual()
}

/**
 * 把原生 `<select>` 的内容同步到**自绘下拉**（含服务图标）。
 *
 * 原版的「翻译服务」下拉是自定义组件 `Y6()`（popup.js:96163-96208），
 * 选项 = `<img class="custom-select-item-img">`（24×24）+ 名称
 * ⇒ 原生 `<select>` 无法表达图标，必须由自绘替身承担渲染。
 *
 * ⚠️ 图标是**自绘**的（`src/shared/providers/service-icons.ts`）——
 *   原版用的是插件自带的第三方品牌 PNG（`VG` 表 popup.js:11266），
 *   按 SPEC §A.1 / §A.5 与禁区规则**不搬运**。
 */
/**
 * 「更多翻译服务」导航项的哨兵值（原版 `value:"more"`，`popup.js` @1856098）。
 * 不是真实服务 id（`services:list` 不会返回它）。
 */
const MORE_SERVICES_VALUE = 'more'

/** 打开设置页并定位到指定分区（原版 `openOptionsPage(undefined, hash)`）。 */
function openOptionsAt(hash: string): void {
  void chrome.tabs
    .create({ url: chrome.runtime.getURL(`options.html${hash}`) })
    .catch(() => chrome.runtime.openOptionsPage())
}

function setupServiceSelect(): void {
  if (serviceSelectHandle) return
  // 原生 `<select>` 降级为**隐藏的同步载体**（选项与值仍走它 ⇒ 零行为风险）。
  serviceSelect.classList.add('visually-hidden-select')
  serviceSelectHandle = createSettingsSelect(
    {
      variant: 'compact',
      items: [],
      value: serviceSelect.value,
      ariaLabel: t('ui_0e785211'),
      // ⚠️ 不能用 `imt-dropdown`：`common.css` 里它是 `display: none`
      //   （语言下拉面板的默认隐藏态）⇒ 服务下拉面板会被强制隐藏。
      panelClass: 'popup-service-select-options',
      // popup 容器 `overflow: hidden`：服务多时底部（含「更多翻译服务」）
      // 会被裁掉 ⇒ 让面板按可用高度收缩 / 必要时向上展开。
      fitViewport: true,
      // 「更多翻译服务」是**导航项**：选中它不该改当前服务
      // （原版 `aoe()` 的 `if (c.value == "more") { openOptionsPage(...); return }`
      // 同样是"什么都没配置就跳走"）。
      isNavigationItem: (value) => value === MORE_SERVICES_VALUE,
      onChange: (value) => {
        // 原版 `aoe()` 的 `u`（`popup.js` @1856098）：
        // ```js
        // if (c.value == "more") { d?.openOptionsPage(!1, "#services"); return }
        // ```
        // ⇒ 「更多翻译服务」不是真的服务，是一个**导航项**：不写配置、
        //   不重绘服务名，直接平级打开设置页的「翻译服务」分区。
        if (value === MORE_SERVICES_VALUE) {
          openOptionsAt('#services')
          // 组件已按 `isNavigationItem` 判定跳过 setValue ⇒ 触发器与
          // 原生 select 都还是当前服务，什么都不用回滚。
          return
        }
        serviceSelect.value = value
        serviceSelect.dispatchEvent(new Event('change', { bubbles: true }))
        void populateLanguages(value)
      },
    },
    serviceSelect,
  )
  serviceSelect.parentElement?.insertBefore(serviceSelectHandle.element, serviceSelect.nextSibling)
}

function syncServiceSelectVisual(): void {
  if (!serviceSelectHandle) return
  const items: {
    value: string
    label: string
    icon: string
    group?: string
    synthetic?: boolean
  }[] = []
  for (const option of serviceSelect.options) {
    if (!option.value) continue // optgroup 的占位 option
    // 分组标题来自原生 `<select>` 的 `<optgroup>`（免费 / 大模型），
    // 自绘下拉按组渲染分段标题（原版 popup 的四段样式，本项目合并为三段）。
    const parent = option.parentElement
    const group =
      parent && parent.tagName === 'OPTGROUP' ? (parent as HTMLOptGroupElement).label : undefined
    items.push({
      value: option.value,
      label: option.textContent?.trim() ?? option.value,
      icon: renderServiceIconHtml(option.value),
      group,
    })
  }
  // 原版 `aoe()` 在**最后一个分组**（`b.id === "custom"`）末尾追加：
  // ```js
  // b.id==="custom" && A.push({ label:a("moreTranslationServices"), value:"more",
  //   selected:!1, isShowGoSetting:!1, isShowProOnly:!1, img:Qa("more") })
  // ```
  // 本项目把 Pro / Max / 自定义合并成「大模型」组 ⇒「更多翻译服务」单独成
  // 「自定义」段（用户 2026-12-13 要求：免费 / 大模型 / 自定义 三段）。
  items.push({
    value: MORE_SERVICES_VALUE,
    label: t('ui_c3d4e5f6'),
    icon: renderMoreServicesIcon(),
    group: t('ui_a1b2c3d3'),
    // 合成项：原生 <select> 里没有它，组件重建 items 时必须保留
    synthetic: true,
  })
  serviceSelectHandle.setItems(items)
  serviceSelectHandle.setValue(serviceSelect.value)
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
 * 当前 URL 是否可翻译（原版 `Wi()`，popup.js:99335-99345）。
 *
 * 原版口径：
 * - 协议必须是 http/https/file/data 之一（`g0e` 集合，popup.js:99300-99305）；
 * - 不能是 PDF（`kd()`：pathname 以 .pdf 结尾，或 data:application/pdf）；
 * - 不能是 Edge 扩展商店 / Chrome 网上应用店 / Firefox 的 mozilla.org 页面。
 *
 * ⚠️ 原版对「扩展自身页面」**返回 true**（`n5()` 单独判），本项目扩展页
 * 已在 `resolveTab()` 里过滤 ⇒ 此处不需要重复判。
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
 * 「当前页面能不能翻译」的分类（原版 `zF()`，popup.js:105529-105545）。
 *
 * 原版在翻译失败时（`gt()` popup.js:105915-105956）按这个分类给出**各自的提示**
 * 并**禁用主按钮**，而不是笼统报「网络错误」：
 *
 * | 分类 | 触发条件 | 原版提示文案 |
 * | :- | :- | :- |
 * | `local-file` | `file:` 协议 | `noPermissionForLocalFile` |
 * | `extension-page` | 扩展自身页面（hostname === 扩展页 hostname） | 无文案（静默禁用） |
 * | `restricted-page` | 协议不在 http/https/file/data，或是 PDF/商店页 | `noPermissionForThisPage` |
 * | `extension-disabled` | 扩展被停用（`config.enabled === false`） | `popup.extensionDisabled` |
 * | `site-disabled` | 当前网址命中 `userBlockUrls` | `popup.siteDisabled` |
 * | `reload-page` | 以上都不是 ⇒ content script 没注入（需刷新） | `reloadCurrentPage` |
 *
 * 本项目缺这条链路（此前只在 `startTranslation()` 里报后端原始错误）⇒ 补齐。
 */
type TranslatableFailure =
  | 'local-file'
  | 'extension-page'
  | 'restricted-page'
  | 'extension-disabled'
  | 'site-disabled'
  | 'reload-page'

/** 失败分类 → 提示文案（i18n 键见 `tools/i18n-source.json`）。 */
const FAILURE_MESSAGE: Record<TranslatableFailure, string> = {
  'local-file': 'ui_3b1f8a08',
  'extension-page': 'ui_3b1f8a07',
  'restricted-page': 'ui_3b1f8a07',
  'extension-disabled': 'ui_3b1f8a04',
  'site-disabled': 'ui_3b1f8a05',
  'reload-page': 'ui_3b1f8a06',
}

/**
 * 网址是否命中一条匹配规则（原版 `tt()`，popup.js:11046）。
 *
 * 原版的匹配语义是「域名/通配符」级（站点规则的 `matches` 用同一算法），
 * 本项目复用 `src/shared/site-url-pattern.ts` 的 `matchUrlPattern()`。
 */
function urlMatchesPattern(url: string, pattern: string): boolean {
  try {
    return matchUrlPattern(url, pattern)
  } catch {
    return false
  }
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
    setStatus(localizeBackgroundError(response.error), true)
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
  // ⚠️ 2026-12-15（用户反馈「翻译按钮左边的仅译文/双语图标没有变化」）：
  // 原版 `nie()`（popup.js:97129-97207）的图标直接由 `ctx.state.translationMode`
  // 渲染 —— `a === "dual" ? h(xu) : h(vu)`，**双语 = 3 条路径的书页箭头、
  // 仅译文 = 2 条路径的双页 A 字**，两个完全不同的 24×24 图标。
  // 此前只有初始化与点主按钮时才 `renderModeIcon()`；从抽屉里选
  // 「双语对照 / 仅译文」只更新选中态 ⇒ 左侧图标停在旧模式，看起来像同一个。
  currentMode = mode
  renderModeIcon(mode)
}

async function applyTranslationPreference(mode: TranslationMode): Promise<void> {
  // 原版 `Qde()`（popup.js:103251）是
  // `sendMessageToContent("switchTranslationMode", true, {mode})`
  // ⇒ `Bd(…, true, …)`：**消息发出后** 100ms `globalThis.close()`。
  //
  // ⚠️ 2026-12-15 用户反馈「卡顿半天才关」：此前先 `await` 后台的
  //   `toggle:mode`，而它要等 content 把整页重渲染完才返回 ⇒ popup 被拖住。
  //   现在**不等待**：先把 UI 状态切好、立刻安排关闭，再异步收结果
  //   （失败只记日志，popup 已关，不再展示错误卡片）。
  const pending = send({
    type: 'toggle:mode',
    payload: { mode, tabId: currentTabId ?? undefined },
  })
  currentMode = mode
  renderTranslationPreference(mode)
  setStatus(mode === 'dual' ? t('ui_50962e8b') : t('ui_e1f279ff'))
  closePopupSoon()
  void pending.then(
    (response) => {
      if (!response.ok) console.warn('[popup] 切换翻译模式失败', response.error)
    },
    (error: unknown) => console.warn('[popup] 切换翻译模式失败', error),
  )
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
    setStatus(localizeBackgroundError(response.error), true)
    return
  }
  renderSiteMode(mode)
  // 原版联动（popup.js:93866-93877）
  if (mode === 'always' && !pageStatus?.translated) {
    setTimeout(() => {
      void startTranslation({ label: t('ui_2d8f6a43') })
    }, 100)
  } else if (mode === 'never' && pageStatus?.translated) {
    setTimeout(() => {
      void restoreOriginal()
    }, 100)
  }
}

/**
 * 简洁模式（原版 `Nu()`/`BX()` popup.js:48312-48320、`pP()` :87913）。
 * 开关状态存顶层 `popupMode`（full/simple）；开启时容器加 `popup-simple-mode`
 * class，隐藏横幅 / 功能按钮 / 服务与精翻区，只留核心翻译控件。
 */
function renderSimpleMode(mode: string): void {
  const simple = mode === 'simple'
  simpleModeToggle.setAttribute('aria-checked', simple ? 'true' : 'false')
  document.body.classList.toggle('popup-simple-mode', simple)
}

/** 当前站点命中的精翻预设（popup 开关回显用）。 */
let currentAccuratePreset: AccuratePresetMatch | null = null
let accuratePresetTip: ReturnType<typeof attachTooltip> | null = null

/** 按当前站点 URL 渲染精翻预设开关（原版 popup v1.36.5 `tpe()`）。 */
function renderAccuratePreset(settings: Record<string, unknown>): void {
  const preset = findAccuratePreset(settings, currentTabUrl ?? '')
  currentAccuratePreset = preset
  if (!preset) {
    accuratePresetRow.hidden = true
    accuratePresetToggle.checked = false
    serviceSelect.disabled = false
    accuratePresetTip?.setText('')
    accuratePresetTip?.setDisabled(true)
    return
  }
  accuratePresetRow.hidden = false
  accuratePresetLabel.textContent = t('ui_fb6b81db').replace('{site}', preset.key)
  accuratePresetToggle.checked = preset.enabled
  serviceSelect.disabled = preset.enabled
  if (accuratePresetTip) {
    accuratePresetTip.setText(preset.enabled ? t('ui_9a76fbf6').replace('{site}', preset.key) : '')
    accuratePresetTip.setDisabled(!preset.enabled)
  }
}

/** 读取配置并回填 UI。 */
async function loadFromConfig(): Promise<void> {
  const response = await send<{ value: Record<string, unknown> }>({
    type: 'config:get',
    payload: {},
  })
  if (!response.ok) {
    setStatus(localizeBackgroundError(response.error), true)
    return
  }
  const settings = response.data.value
  drawerSettings = settings
  const serviceId = String(settings.translationService ?? 'bing')
  serviceSelect.value = serviceId
  // ⚠️ 2026-12-01 用户报告「popup 显示微软翻译，设置页当前默认是 opentoken」：
  // 自绘下拉（`createSettingsSelect`）的值只在 `setValue()` 时渲染，
  // 原生 `<select>` 的 `.value` 赋值**不会**回写组件（组件只监听 change 事件，
  // 程序赋值不发 change）⇒ 必须显式同步一次，否则下拉文案永远停在上次
  // `populateServices()` 时的旧值（HTML 初始的 bing）。
  // 原版 `aoe()` 是直接从 `ctx.config` 取当前服务渲染 ⇒ 没有这层脱节。
  if (serviceSelectHandle) serviceSelectHandle.setValue(serviceId)
  targetPicker.setValue(String(settings.targetLanguage ?? 'zh-CN'))
  sourcePicker.setValue(String(settings.sourceLanguage ?? 'auto'))
  // 2026-11-24（D-028 部分对齐）：目标语言下拉按当前服务过滤，
  // 必须在**设好选中值之后**重填，否则当前语言会从选项里消失。
  populateLanguages(serviceId)
  currentMode = settings.translationMode === 'translation' ? 'translation' : 'dual'
  renderTranslationPreference(currentMode)
  // 站点**建议**的翻译模式（原版 `ctx.rule.translationMode`，popup.js:103232）：
  // 来自命中站点规则的合并结果，只有 `pdf` / `mfacebook` 两条出厂规则设置它。
  // ⇒ 「双语/仅译文」按钮 tooltip 据此在同一条（Same）与不同（Diff / 仍切换）间切换。
  await loadSiteSuggestedMode()
  updateModeButtonTitle()
  // 站点精翻预设（原版 v1.36.5 `accurateConfigs`）：命中当前站点时显示开关并锁定服务。
  renderAccuratePreset(settings)
  // AI 精翻 / AI 专家状态由 `loadAiContext()` 按**当前服务**的 AI 设置回显。
  renderSimpleMode(String(settings.popupMode ?? 'full'))
  // More 抽屉的开关读回：统一用原版键（详见 drawerPatch 的注释）。
  const rule = (settings.generalRule ?? {}) as Record<string, unknown>
  const limiter = (rule.preTranslateLimiter ?? {}) as Record<string, unknown>
  const cache = (settings.cache ?? {}) as Record<string, unknown>
  drawerToggles.forceAll.checked = settings.translationArea === 'body'
  drawerToggles.navTranslate.checked = limiter['side.enableTranslate'] === true
  syncNavTranslateAvailability()
  drawerToggles.cacheTranslate.checked = cache.enabled !== false
  drawerToggles.editTranslation.checked = settings.enableEditTranslation === true
  // 「总是翻译 {语言} 页面」的勾选态依赖 `translationLanguagePattern.matches`（原版 `P`）。
  renderAlwaysTranslateLang()
}

let popupConfigRefreshTimer: ReturnType<typeof setTimeout> | null = null
let popupConfigRefreshSeq = 0

/**
 * 重新从 canonical config 回填 popup（option 页面或其他窗口写入后即时刷新，无需 F5）。
 */
async function refreshPopupFromConfig(): Promise<void> {
  const seq = ++popupConfigRefreshSeq
  await applyConfiguredInterfaceLocale()
  await populateServices()
  if (seq !== popupConfigRefreshSeq) return
  await loadFromConfig()
  if (seq !== popupConfigRefreshSeq) return
  await loadAiContext()
  if (seq !== popupConfigRefreshSeq) return
  // 打开中的悬停/划词抽屉按最新配置重建；更多抽屉刷新缓存大小与站点偏好。
  if (hoverDrawerEl && !hoverDrawerEl.hidden) openHoverDrawer()
  if (selectionDrawerEl && !selectionDrawerEl.hidden) openSelectionDrawer()
  if (!moreDrawer.hidden) {
    void refreshCacheSize()
    void loadSitePreference()
  }
}

function schedulePopupConfigRefresh(delay = 80): void {
  if (popupConfigRefreshTimer !== null) clearTimeout(popupConfigRefreshTimer)
  popupConfigRefreshTimer = setTimeout(() => {
    popupConfigRefreshTimer = null
    void refreshPopupFromConfig()
  }, delay)
}

function installPopupConfigSync(): void {
  try {
    chrome.storage?.onChanged?.addListener((changes, areaName) => {
      if (areaName !== 'local') return
      if (!changes || !Object.prototype.hasOwnProperty.call(changes, STORAGE_KEYS.config)) return
      schedulePopupConfigRefresh()
    })
  } catch {
    // 单元测试或受限环境没有 storage.onChanged 时忽略
  }
}

/**
 * 「强制翻译所有内容」= `translationArea: body` 时，`preTranslateLimiter` 不参与扫描
 * ⇒ 「直接翻译网页侧边导航」无论开关都不会改变结果（内容脚本只在 `main` 口径读取它），
 * 因此该行置灰禁用，避免看似可点但无效果。
 */
function syncNavTranslateAvailability(): void {
  const disabled = drawerToggles.forceAll.checked
  drawerToggles.navTranslate.disabled = disabled
  if (disabled) drawerToggles.navTranslate.setAttribute('aria-disabled', 'true')
  else drawerToggles.navTranslate.removeAttribute('aria-disabled')
  drawerToggles.navTranslate.closest('.drawer-item')?.classList.toggle('is-disabled', disabled)
}

/** 保存下拉框改动。 */
async function saveSettings(extraPatch: Record<string, unknown> = {}): Promise<void> {
  const response = await send<{ value: Record<string, unknown> }>({
    type: 'config:set',
    payload: {
      patch: {
        targetLanguage: targetPicker.getValue(),
        sourceLanguage: sourcePicker.getValue(),
        translationService: serviceSelect.value,
        ...extraPatch,
      },
    },
  })
  if (!response.ok) {
    setStatus(localizeBackgroundError(response.error), true)
    return
  }
  if (response.data?.value) {
    // `config:set` 返回原始设置（不含站点规则合并 / 精翻预设的服务覆盖）：
    // 只同步与精翻预设相关的字段，保留 `drawerSettings` 里按 URL 合并后的其余字段。
    const value = response.data.value
    drawerSettings = {
      ...(drawerSettings as Record<string, unknown>),
      accurateConfigs: value.accurateConfigs,
      'accurateConfigs.add': value['accurateConfigs.add'],
    }
    renderAccuratePreset(drawerSettings)
  }
}

/**
 * 渲染页面状态。
 *
 * 状态由 2s 轮询刷新。2026-12-13 起 footer 不再显示「已译 N 段」（原版 popup
 * 没有这条状态）；可见区只有主按钮双态，状态跃迁写 sr-only 播报区
 * （WCAG 4.1.3 状态消息，且不刷屏）。
 */
let lastAnnouncedState = ''

function renderPageStatus(status: PageStatus | null): void {
  // 主按钮**双态**（原版 `oie()` popup.js:97243-97287）：
  // 未翻译 → 「翻译 (⌥+A)」；已翻译 → 「显示原文 (⌥+A)」。
  // 原版只有一个主按钮，靠文案本身指示当前动作 ⇒ 这里用 dataset 记录状态。
  pageStatus = status ?? { translated: false, mode: 'dual', translatedCount: 0 }
  updateTranslateButton(pageStatus.translated)
  translateBtn.dataset.state = pageStatus.translated ? 'restore' : 'translate'
  /*
   * ⚠️ 2026-11-29（对齐原版 popup.js:102973）：
   * `M = T && !!e.isContentReady && !e.isExtensionPage`
   * ⇒ content script 没注入时（原版 `isContentReady` 为 false），
   *   **主按钮是禁用的**（`disabled: disabledButton || pageStatus === "Translating"`，
   *   popup.js:103376，其中 `disabledButton` 含 `!e.isContentReady`）。
   *
   * ⚠️ 但**已翻译**时不能置灰 —— 那时要能点「显示原文」还原。
   */
  translateBtn.disabled = pageStatus.contentReady === false && !pageStatus.translated
  // 原版 `xn()` 收到 `content_ready` 后 `Se({ errorMsg: "", disableButton: false })`
  // ⇒ content 一旦就绪，撤掉 reload-page 卡片（gate 类卡片不撤）。
  if (pageErrorKind === 'reload' && status?.contentReady === true) {
    pageErrorKind = null
    hidePageError()
    pageGateHidesRow = false
    setPageGateActive(false)
  }
  // 功能按钮组同样跟随 contentReady（原版 `disabled: !ctx`）。
  for (const btn of [
    el<HTMLButtonElement>('hover-translate'),
    el<HTMLButtonElement>('selection-translate'),
  ]) {
    const ready = pageStatus.contentReady !== false
    btn.disabled = !ready
    if (ready) btn.removeAttribute('aria-disabled')
    else btn.setAttribute('aria-disabled', 'true')
  }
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
 * content 未注入 ⇒ 「请刷新当前页面」卡片。
 *
 * 原版 `zF()` 的最后一路 `reload-page`（popup.js:105529-105545），由 `gt()` 在
 * `content_ready_probe` / context 失败时写入（`errorMsg = reloadCurrentPage`），
 * content 一旦就绪由 `xn()` 清空。
 * ⚠️ 刚打开的页面可能还在注入 content script ⇒ 延迟 300ms 复查一次，避免误报。
 */
function scheduleReloadPageCheck(): void {
  setTimeout(() => {
    void (async () => {
      const status = await fetchStatus()
      if (!status || status.contentReady !== false || status.translated) return
      if (!currentTabUrl || !isTranslatableUrl(currentTabUrl)) return
      pageGateHidesRow = false
      pageErrorKind = 'reload'
      showPageError(t(FAILURE_MESSAGE['reload-page']))
      setPageGateActive(true)
    })()
  }, 300)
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
  /*
   * ⚠️ 2026-11-29（对齐原版 `gt()` popup.js:105915-105956）：
   * 原版在**翻译请求失败后**才分类「为什么不能翻」并给出**对应的提示**
   * （`zF()` popup.js:105529-105545 的六个分类），而不是笼统报「网络错误」。
   *
   * 但有两类**不必等失败**就能判定（纯 URL 判断，零副作用）：
   *   - local-file（`file:` 协议，原版 `rj()`）
   *   - restricted-page（协议/扩展商店/PDF，原版 `Wi()` 为 false）
   * ⇒ 先短路这两类，避免「明知不能翻还发一次请求」。
   */
  const urlFailure = classifyUrlOnlyFailure(currentTabUrl)
  if (urlFailure) {
    setStatus(t(FAILURE_MESSAGE[urlFailure]), true)
    translateBtn.disabled = true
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
  if (response.ok) {
    setStatus(t('ui_8729a063', options.label))
    // 原版 `Bd()` @popup.js:106471-106500：消息发出后 100ms 关掉 popup。
    closePopupSoon()
  } else {
    // ⚠️ 失败时按原版分类给出对应提示（原版 `gt()` + `zF()`）。
    const failure = await classifyTranslationFailure(response.error.message)
    setStatus(failure ? t(FAILURE_MESSAGE[failure]) : response.error.message, true)
  }
  await loadPageStatus()
}

/**
 * 只看 URL 就能判定的两类失败（原版 `zF()` 的前两支，零副作用）。
 *
 * - `local-file`：`file:` 协议（原版 `rj()`，popup.js:105530）
 * - `restricted-page`：协议不在 http/https/file/data，或是 PDF / 扩展商店页
 *   （原版 `Wi()` 为 false，popup.js:105536）
 */
function classifyUrlOnlyFailure(url: string | null): TranslatableFailure | null {
  if (!url) return 'restricted-page'
  try {
    if (new URL(url).protocol === 'file:') return 'local-file'
  } catch {
    /* 交给下面的判定 */
  }
  if (!isTranslatableUrl(url)) return 'restricted-page'
  return null
}

/**
 * 取当前活动标签页的 URL（**排除扩展自身页面**）。
 *
 * ⚠️ 2026-11-29：popup 有时会作为独立标签页打开（开发调试 / 某些 headless 场景），
 * 此时 `chrome.tabs.query({active:true})` 返回的**就是 popup 自己** ⇒
 * 必须先剔除扩展页，否则会把 popup 自己当成「当前页面」判定（原版也不会这样）。
 */
async function queryActivePageUrl(): Promise<string | null> {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true })
  const selfPrefix = chrome.runtime.getURL('')
  const page = tabs.find((t) => t.url && !t.url.startsWith(selfPrefix))
  // ⚠️ 调试 / headless 场景下 popup 自己可能就是 active tab ⇒ 上面的查找会返回 null。
  //   回退到 `resolveTab()` 已解析出的 `currentTabUrl`（它同样排除了扩展页），
  //   保证真实浏览器与调试环境行为一致。
  return page?.url ?? currentTabUrl
}

/** 站点级 gate 是否应隐藏主按钮行（原版 `M` 为真时 `K_` 不渲染）。 */
let pageGateHidesRow = false
/** 当前错误卡片的来源：gate（页面不可翻）或 reload（content 未注入）。 */
let pageErrorKind: 'gate' | 'reload' | null = null

/**
 * 打开 popup 时**立即判定**「当前页面能不能翻」，不能翻就显示提示 + 禁用主按钮
 * （原版 `gt()` popup.js:105915-105956 的 IE 回调 —— 在 content context 到达时
 * 就跑 `zF()` 分类，而不是等用户点翻译）。
 *
 * 原版渲染（modern popup 的 `Vde`，popup.js:103173-103204）：
 * ```jsx
 * (!errorMsg || e.type === "popup" && !M) && f(K_, { …主按钮行… }),
 * f(Wde, { message: errorMsg }),   // ← 红边圆角卡片，位于主按钮之后、widgets 之前
 * ```
 * 其中 `M = T && !!e.isContentReady && !e.isExtensionPage` ——
 * 受权限限制的页面（新标签页 / 特权页）content 未注入 ⇒ `!M` ⇒ **主按钮行仍然渲染**
 * （禁用态），错误卡片在它下方；site-disabled / extension-disabled 时 content 就绪
 * ⇒ 主按钮行**不渲染**。
 *
 * ⚠️ 2026-12-13 之前：提示是 `#status.warn` 的橙色整行，且 `setPageGateActive()`
 * 会把主按钮行与功能按钮组一起隐藏 ⇒ 与用户截图 2/3 的原版形态不符。
 *
 * @returns `true` = 页面不可翻译（已写提示并禁用按钮）
 */
async function applyPageGate(): Promise<boolean> {
  // 原版 `zF()`（popup.js:105529-105545）的分类顺序：
  //   local-file → extension-page → restricted-page → extension-disabled → site-disabled → reload-page
  const pageUrl = await queryActivePageUrl()

  // ① 没有可判定的真实页面（新标签页 / 特权页 / 只有 popup 自己）⇒ restricted-page。
  if (!pageUrl) {
    showPageError(t(FAILURE_MESSAGE['restricted-page']))
    pageErrorKind = 'gate'
    translateBtn.disabled = true
    // content 不可用 ⇒ 主按钮行照原版渲染（禁用态）。
    pageGateHidesRow = false
    setPageGateActive(true)
    return true
  }
  // ② 纯 URL 判定（local-file / restricted-page / 扩展商店 / PDF）。
  const urlFailure = classifyUrlOnlyFailure(pageUrl)
  if (urlFailure) {
    showPageError(t(FAILURE_MESSAGE[urlFailure]))
    pageErrorKind = 'gate'
    translateBtn.disabled = true
    pageGateHidesRow = false
    setPageGateActive(true)
    return true
  }
  // ③ 需要配置的判定（extension-disabled / site-disabled）。
  const configResponse = await send<{ value?: Record<string, unknown> }>({
    type: 'config:get',
    payload: {},
  })
  const config = configResponse.ok
    ? ((configResponse.data.value ?? {}) as { enabled?: boolean; userBlockUrls?: string[] })
    : null
  if (config?.enabled === false) {
    showPageError(t(FAILURE_MESSAGE['extension-disabled']))
    pageErrorKind = 'gate'
    translateBtn.disabled = true
    // content 已就绪（只是扩展被关掉）⇒ 原版 `M` 为真 ⇒ 主按钮行不渲染。
    pageGateHidesRow = true
    setPageGateActive(true)
    return true
  }
  if (config?.userBlockUrls?.some((p) => urlMatchesPattern(pageUrl, p))) {
    showPageError(t(FAILURE_MESSAGE['site-disabled']))
    pageErrorKind = 'gate'
    translateBtn.disabled = true
    pageGateHidesRow = true
    setPageGateActive(true)
    return true
  }
  // ⚠️ 「content 未注入 ⇒ reload-page」在 init() 的 loadPageStatus() 之后单独判
  //   （要给 content_ready 一点时间，避免刚打开的页面误报）。
  hidePageError()
  pageErrorKind = null
  pageGateHidesRow = false
  setPageGateActive(false)
  return false
}

/**
 * gate 态开关（原版 `errorMsg` + `disableButton`）。
 *
 * ⚠️ 2026-12-13：不再隐藏功能按钮组 —— 原版 `Vde` 里 widgets（`!b && f(Fs, {children: f(XB…)})`）
 * 始终渲染，只是按 `T` 加 `inert`；受权限限制页的截图里「文档翻译/文本翻译/鼠标悬停/划词翻译」
 * 四格都在（禁用态）。
 */
function setPageGateActive(active: boolean): void {
  translateBtn.classList.toggle('is-gated', active)
  const translateRow = document.querySelector<HTMLElement>('.translate-row')
  // 原版 `(!errorMsg || e.type === "popup" && !M) && f(K_, …)`。
  if (translateRow) translateRow.hidden = active && pageGateHidesRow
}

/**
 * 翻译请求失败后的分类（原版 `zF()` popup.js:105529-105545）。
 *
 * @param errorMessage 后台返回的原始错误信息
 * @returns 失败分类；`null` = 不是「页面不能翻」类问题（照原样显示原始错误）。
 */
async function classifyTranslationFailure(
  errorMessage: string,
): Promise<TranslatableFailure | null> {
  const configResponse = await send<{ value?: Record<string, unknown> }>({
    type: 'config:get',
    payload: {},
  })
  const config = configResponse.ok
    ? ((configResponse.data.value ?? {}) as { enabled?: boolean; userBlockUrls?: string[] })
    : null
  // ⚠️ 后台在 content 不可达时报 `content_unreachable`
  //   （background/index.ts 的 `fail('content_unreachable', …)`）⇒ 对应原版的
  //   `reload-page`（content script 没注入，需要刷新页面）。
  if (/content_unreachable|Receiving end does not exist|未响应/i.test(errorMessage)) {
    return 'reload-page'
  }
  if (config?.enabled === false) return 'extension-disabled'
  if (currentTabUrl && config?.userBlockUrls?.some((p) => urlMatchesPattern(currentTabUrl!, p))) {
    return 'site-disabled'
  }
  return null
}

/** 还原页面（显示原文）—— 原版主按钮在已翻译态的等价动作。 */
async function restoreOriginal(): Promise<void> {
  const response = await send({
    type: 'translate:cancel',
    payload: { tabId: currentTabId ?? undefined },
  })
  setStatus(response.ok ? t('ui_1ecb4d10') : response.error.message, !response.ok)
  if (response.ok) closePopupSoon()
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
    renderModeIcon(currentMode)
    setStatus(next === 'dual' ? t('ui_50962e8b') : t('ui_e1f279ff'))
    // 原版 `Qde()` 的 `sendMessageToContent("switchTranslationMode", true, …)`
    // ⇒ `Bd(e, true, …)` 发完即关 popup。
    closePopupSoon()
  } else {
    setStatus(localizeBackgroundError(response.error), true)
  }
  await loadPageStatus()
}

/**
 * 切换模式按钮的图标（原版 `Qde()` popup.js:103220-103300）。
 *
 * 原版按当前模式渲染**两个不同的 24×24 SVG**：
 * - `dual`（双语对照）⇒ `Xu()` popup.js:56352；
 * - `translation`（仅译文）⇒ `$u()` popup.js:56420。
 *
 * ⚠️ 此前我们用文字「[A]」占位 ⇒ 形态与原版不符（2026-11-29 用户截图对比）。
 */
function renderModeIcon(mode: 'dual' | 'translation'): void {
  const svg = toggleModeBtn.querySelector('svg.mode-glyph')
  if (!svg) return
  for (const group of svg.querySelectorAll<SVGGElement>('[data-mode-icon]')) {
    // SVG 元素没有 `hidden` 属性（HTMLElement 才有）⇒ 用 style.display。
    group.style.display = group.dataset.modeIcon === mode ? '' : 'none'
  }
}

/** 读取 AI 精翻开关状态（原版 popup 的 `toggle-ai-context`）。 */
async function loadAiContext(): Promise<void> {
  // 服务级（2026-11-14）：读**当前服务**的 AI 通用设置（含 AI 专家 assistantId）。
  const serviceId = serviceSelect.value
  const response = await send<{
    enableAiContext?: boolean
    assistantId?: string
    value?: { assistantId?: string }
  }>({
    type: 'service-ai-settings:get',
    payload: { serviceId },
  })
  // 切换服务后旧响应晚到 ⇒ 丢弃，避免把新服务的开关状态冲掉。
  if (serviceSelect.value !== serviceId) return
  // 防御式读取：后台异常返回（缺字段）时不能中断初始化 ——
  // 否则后续的 `loadPageStatus()` 永不执行，页面状态永远停在「正在读取…」。
  // ⚠️ 后台返回的完整设置放在 `data.value`（`assistantId` 在 `value` 里），
  //    顶层只额外冗余了 `enableAiContext`；兼容直接返回顶层字段的旧形状。
  const assistantId = response.ok
    ? typeof response.data.value?.assistantId === 'string'
      ? response.data.value.assistantId
      : typeof response.data.assistantId === 'string'
        ? response.data.assistantId
        : ''
    : ''
  currentServiceAssistantId = assistantId || 'common'
  aiContextToggle.checked =
    serviceSupportsAi(serviceId) && response.ok && response.data.enableAiContext === true
  applyServiceAiUi()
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
  setupServiceSelect()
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
  renderModeIcon(currentMode)
  await resolveTab()
  // ⚠️ 2026-11-29（对齐原版 `gt()` popup.js:105915-105956）：
  // **打开 popup 就判定**当前页面能不能翻；不能翻 ⇒ 立即显示橙色提示 + 禁用主按钮。
  // 原版在 content context 到达时就跑 `zF()`，不等用户点翻译。
  const gated = await applyPageGate()
  // 必须先填充服务列表再回填配置，否则重建 <option> 会丢掉当前值
  await populateServices()
  await loadFromConfig()
  await loadAiContext()
  await loadPageStatus()
  if (gated) {
    // gate 态下主按钮保持禁用；行/卡片可见性已在 applyPageGate 里按原版 `M` 决定。
    translateBtn.disabled = true
    setPageGateActive(true)
  } else {
    // 原版 `reload-page`：content 未注入时给「请刷新当前页面」卡片。
    scheduleReloadPageCheck()
  }

  // 「启用 AI 精翻」的「?」= 原版 **`hr` tooltip**（`Gce()` @popup.js:3575949）：
  //   ```js
  //   f(hr, { width: 300, multiple: true,
  //           text: t_1("popup.aiContextToolTip"),
  //           enableMobile: true, disable: !!x,
  //           children: f(Gk, { style: { marginLeft: 4, cursor: "pointer", verticalAlign: "text-top" } }) })
  //   ```
  // ⇒ **hover 即弹黑底白字气泡**（不是点击展开小字）。
  //   ⚠️ 2026-11-29 用户报告「原插件鼠标停留在？上会弹框提示」⇒ 改为 hover tooltip。
  const aiInfo = el<HTMLElement>('ai-context-info')
  // ⚠️ 必须先记下原位置：`attachTooltip()` 会把 `aiInfo` 移进自己的容器。
  const aiInfoParent = aiInfo.parentElement
  const aiInfoNext = aiInfo.nextSibling
  const aiTooltip = attachTooltip(aiInfo, {
    text: t('ui_fd114692'),
    multiple: true,
    width: 300,
  })
  aiInfoParent?.insertBefore(aiTooltip.root, aiInfoNext)
  // 键盘可达：焦点进入时也显示（原版 `enableFocus`，这里用同等无障碍语义）。
  aiInfo.addEventListener('focus', () => aiTooltip.root.dispatchEvent(new Event('mouseenter')))
  aiInfo.addEventListener('blur', () => aiTooltip.root.dispatchEvent(new Event('mouseleave')))

  // 站点精翻预设的 tooltip（原版 `hr` 组件：仅开启时显示锁定提示）。
  const accurateInfo = el<HTMLElement>('accurate-preset-info')
  const accurateInfoParent = accurateInfo.parentElement
  const accurateInfoNext = accurateInfo.nextSibling
  accuratePresetTip = attachTooltip(accurateInfo, {
    text: '',
    multiple: true,
    width: 300,
    disabled: true,
  })
  accurateInfoParent?.insertBefore(accuratePresetTip.root, accurateInfoNext)
  accurateInfo.addEventListener('focus', () =>
    accuratePresetTip?.root.dispatchEvent(new Event('mouseenter')),
  )
  accurateInfo.addEventListener('blur', () =>
    accuratePresetTip?.root.dispatchEvent(new Event('mouseleave')),
  )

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
    void startTranslation({ area: 'body', label: t('ui_2d8f6a43') })
  })
  toggleModeBtn.addEventListener('click', () => void toggleMode())
  el<HTMLButtonElement>('mt-open-options').addEventListener('click', () => {
    // 用户反馈「进入配置界面自动定位到翻译服务，应定位到基本设置」。
    // 原版 popup 的「设置」按钮调 `openOptionsPage()`（不带路由，
    // `popup.js` 的 `openOptionsPage()` 两处 onClick）；原版 options 侧
    // 默认 hash 即 **#general**（`options_v2.js`：无 hash 时回落 `"#general"`）。
    // 但 `chrome.runtime.openOptionsPage()` 会恢复浏览器上次的 options URL
    // （可能停在 #services）⇒ 显式带 #general 打开，保证落基本设置。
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
      if (key === 'forceAll') syncNavTranslateAvailability()
      void (async () => {
        const response = await send({
          type: 'config:set',
          payload: { patch: drawerPatch(key as keyof typeof drawerToggles, input.checked) },
        })
        if (!response.ok) {
          input.checked = !input.checked
          if (key === 'forceAll') syncNavTranslateAvailability()
          setStatus(localizeBackgroundError(response.error), true)
        } else {
          // 更新缓存的 settings，避免下一次开关 patch 丢掉上一次的嵌套改动。
          const value = (response as { data?: { value?: Record<string, unknown> } }).data?.value
          if (value) drawerSettings = value
          // 原版 H：切「强制翻译所有内容」后立即让内容脚本按新口径整页/正文重翻。
          if (key === 'forceAll' && currentTabId !== null) {
            setTimeout(() => {
              void send({
                type: 'translate:page',
                payload: {
                  to: targetPicker.getValue(),
                  from: sourcePicker.getValue(),
                  service: serviceSelect.value,
                  tabId: currentTabId,
                  area: input.checked ? 'body' : 'main',
                },
              })
            }, 100)
          }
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
    () => void startTranslation({ toPageEnd: true, label: t('ui_3e7a5c91') }),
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
  // 2026-11-17：删除「翻译正文」「取消翻译」按钮（原版 popup 无此二者，
  // 正文口径由 translationArea 配置、取消由主按钮翻转「显示原文」实现）。

  // 功能按钮组（原版 WR() popup.js:92699-92826）：
  // ⚠️ 原版 4 项 = 文档翻译 / 文本翻译 / 鼠标悬停 / 划词翻译；前两项点开的是
  //    独立页（PDF·ePub 文档翻译、文本翻译工作台）⇒ SPEC §3.2 明确排除
  //    **PDF 翻译** ⇒ 本版只保留「鼠标悬停」「划词翻译」两项。
  //
  // ⚠️ 2026-11-29（对齐原版 popup.js:98821 / 98846）：原版这两个按钮都带
  //   `disabled: !ctx`（没有 content 上下文时**置灰不可点**）⇒ 本版照做：
  //   content 没注入时，鼠标悬停 / 划词翻译都点不动。
  //
  // v0.0.82：两条链路的实现已落地（ALIGNMENT F-090）⇒ 按钮真正接线：
  // - 「鼠标悬停」⇒ 切换「直接悬停翻译」模式（原版命令
  //   `toggleMouseHoverTranslateDirectly`，`popup/popup.js:7172`）；
  // - 「划词翻译」⇒ 翻译当前选区（原版 `selectionTranslate`，
  //   `content_main/entry.js:117025-117045`）。
  //
  // ⚠️ 2026-11-29 修正（用户报告「原插件是再弹出做进一步配置，新插件直接就是执行功能了」）：
  //   原版 `XB()` `popup.js:98821-98852` 里这两个按钮的 onClick 都是
  //   **打开设置抽屉**（`d(true)` / `p(true)` ⇒ `f(QB,…)` / `f(r1,…)`），
  //   **不是**直接执行翻译。⇒ 改为打开抽屉。
  el<HTMLButtonElement>('hover-translate').addEventListener('click', () => openHoverDrawer())
  el<HTMLButtonElement>('selection-translate').addEventListener('click', () =>
    openSelectionDrawer(),
  )

  // ⚠️ 2026-11-29（对齐原版 popup.js:98821 / 98846）：
  //   原版的「鼠标悬停」「划词翻译」在**没有 content 上下文**时是禁用态
  //   （`disabled: !ctx`）⇒ 本版按 contentReady 置灰。
  const hoverBtn = el<HTMLButtonElement>('hover-translate')
  const selectionBtn = el<HTMLButtonElement>('selection-translate')
  const applyWidgetReady = (): void => {
    const ready = pageStatus.contentReady !== false
    for (const btn of [hoverBtn, selectionBtn]) {
      btn.disabled = !ready
      if (ready) btn.removeAttribute('aria-disabled')
      else btn.setAttribute('aria-disabled', 'true')
    }
  }
  applyWidgetReady()

  // AI 精翻开关（原版 popup 的 `toggle-ai-context`；原版是会员功能，
  // 本项目不设门槛 —— 会员才可用的能力直接可用）。
  aiContextToggle.addEventListener('change', () => {
    if (!serviceSupportsAi()) {
      aiContextToggle.checked = false
      return
    }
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
        setStatus(localizeBackgroundError(response.error), true)
      }
    })()
  })

  // 2026-11-25（D-028）：语言选择器已在组件内部处理「选中即回调」，
  // 「最近使用」记录与重排由 `onChange` 完成（原版 `J3(a[0], "source")`，
  // `popup.js:83920`；目标语言由 `jee()` 写 `saveRecentLanguage(value, "target")`，
  // `:83806`）⇒ 这里不再监听原生 `<select>` 的 change。
  // 站点精翻预设开关（原版 popup v1.36.5 `tpe()`）：写
  // `accurateConfigs.add[key].enable`；页面已翻译时立即让内容脚本按新配置重翻。
  accuratePresetToggle.addEventListener('click', (event) => {
    event.preventDefault()
    if (!currentAccuratePreset) return
    const next = !currentAccuratePreset.enabled
    const patch = setAccuratePresetPatch(drawerSettings, currentTabUrl ?? '', next)
    if (!patch) return
    accuratePresetToggle.checked = currentAccuratePreset.enabled
    void (async () => {
      const response = await send<{ value: Record<string, unknown> }>({
        type: 'config:set',
        payload: { patch },
      })
      if (!response.ok) {
        setStatus(localizeBackgroundError(response.error), true)
        return
      }
      // 重拉配置以获得 config:get 按 URL 合并站点规则 + 精翻预设后的有效服务 /
      // AI 设置（`config:set` 只返回原始设置）。
      await loadFromConfig()
      await loadAiContext()
      if (currentTabId !== null && pageStatus.translated) {
        void send({
          type: 'translate:page',
          payload: {
            to: targetPicker.getValue(),
            from: sourcePicker.getValue(),
            service: serviceSelect.value,
            tabId: currentTabId,
          },
        })
      }
    })()
  })
  // 2026-11-24（D-028 部分对齐）：切换服务后目标语言下拉要按新服务重新过滤。
  serviceSelect.addEventListener('change', () => {
    populateLanguages(serviceSelect.value)
    applyServiceAiUi()
    // 原版 popup `v7()`：用户改选翻译服务 ⇒ 解除当前站点的精翻预设锁定。
    const disablePatch = disableAccuratePresetPatch(drawerSettings, currentTabUrl ?? '')
    if (disablePatch) {
      drawerSettings = {
        ...(drawerSettings as Record<string, unknown>),
        ...disablePatch,
      }
    }
    void saveSettings(disablePatch ?? {})
    void loadAiContext()
  })
  // AI 专家：禁用下拉 + 点击弹原版 tooltip（`popup.js:97533-97558` 的
  //   `f(hr, { children: f(J6, {disabled: true}) })`，`hr` 的 `clickOnly: true`）。
  // ⚠️ `attachTooltip` 会**移动**触发节点 ⇒ 这里显式指定包裹范围，避免
  //   「先记 parent 再 insertBefore」在容器已是父节点时抛 HierarchyRequestError
  //   （2026-11-29 实测：popup 初始化中断，整页只剩静态 HTML）。
  const assistantRow = el<HTMLDivElement>('assistant-row')
  assistantTipRef = attachTooltip(el<HTMLElement>('assistant'), {
    text: assistantDisabledReason(),
    multiple: true,
    width: 300,
    containerClass: 'assistant-tooltip',
    // 原版 `hr` 的 `clickOnly: true`（`popup.js:97547`）⇒ **点击**才弹。
    // ⚠️ 2026-11-30 用户报告「鼠标停在翻译服务上却提示此功能不支持在非 AI 翻译
    // 服务中使用」：hover 触发时气泡 `bottom:100%` 正好盖住上一行 ⇒ 看着像在报
    // 翻译服务的错。改成点击触发后，这个误读消失（且与原版一致）。
    clickOnly: true,
  })
  // 触发节点（`select`）被移进 tooltip 容器后，放回原来在行里的位置。
  const tipHolder = assistantTipRef.root
  const label = assistantRow.querySelector('label')
  assistantRow.appendChild(tipHolder)
  if (label) assistantRow.insertBefore(label, tipHolder)
  // 原版 `hr` 的 `clickOnly: true`：点击才显示（不是 hover）。
  // ⚠️ 监听挂在整个行上（`select` 被禁用后自身的 click 不一定触发），
  //   且 `stopPropagation` 防止与文档级关闭逻辑互相干扰。
  assistantRow.addEventListener('click', (event) => {
    event.stopPropagation()
    if (serviceSupportsAi()) return
    const anchor = tipHolder.querySelector<HTMLElement>('[role="tooltip"]')?.parentElement
    if (anchor) anchor.hidden = !anchor.hidden
  })
  // AI 专家下拉变更：`more` 是导航项（跳设置页 `#ai`，不写配置）；其余写服务级 AI 设置。
  assistantSelect.addEventListener('change', () => {
    const value = assistantSelect.value
    if (value === 'more') {
      assistantSelect.value = currentServiceAssistantId || 'common'
      openOptionsAt('#ai')
      return
    }
    const previous = currentServiceAssistantId
    currentServiceAssistantId = value
    if (!serviceSupportsAi()) {
      renderAssistantOptions(previous)
      return
    }
    const serviceId = serviceSelect.value
    void (async () => {
      const response = await send({
        type: 'service-ai-settings:set',
        payload: { serviceId, patch: { assistantId: value } },
      })
      if (!response.ok) {
        if (serviceSelect.value === serviceId) {
          currentServiceAssistantId = previous
          renderAssistantOptions(previous)
        }
        setStatus(localizeBackgroundError(response.error), true)
      }
    })()
  })
  // tooltip 建立后按当前服务能力补一次状态（loadAiContext 早于这里执行）。
  applyServiceAiUi()
  // 点击**行外**关闭（原版 tooltip 的常规行为）。
  // ⚠️ 必须判 `contains`：行内点击的冒泡会被 `stopPropagation` 挡在行上，但
  //   外层 document 监听仍会在**同一事件**的捕获路径里跑（EventTarget 自上而下）
  //   —— 若不排除，点开气泡的同一次点击立刻又把它关掉（2026-11-30 实测）。
  document.addEventListener('click', (event) => {
    if (assistantRow.contains(event.target as Node)) return
    const anchor = tipHolder.querySelector<HTMLElement>('[role="tooltip"]')?.parentElement
    if (anchor && !anchor.hidden) anchor.hidden = true
  })

  // 简洁模式开关（原版 `pP()` onChange，`popup.js:103106-103115`）：
  //   **开** ⇒ 先弹「开启简洁模式」确认窗（选择要保留的功能），确认后才切 simple；
  //   **关** ⇒ 直接切回 full。
  //
  // 原版：`if (b) changeMode("full"); else { lockHeight(); openModeDialog() }`
  // 弹窗确认：`onConfirm: (F, H) => void changeMode("simple", F, H)`
  // ⇒ `fS("simple", setSettings, disabledFeatures)` 同时写
  //    `popupMode: "simple"` + `simpleModeDisabledFeatures`（`:48322-48329`）。
  simpleModeToggle.addEventListener('click', () => {
    const isSimple = simpleModeToggle.getAttribute('aria-checked') === 'true'
    if (isSimple) {
      void (async () => {
        const response = await send({
          type: 'config:set',
          payload: { patch: { popupMode: 'full' } },
        })
        if (response.ok) renderSimpleMode('full')
        else setStatus(localizeBackgroundError(response.error), true)
      })()
      return
    }
    openSimpleModeDialog()
  })

  // popup 打开期间持续刷新状态（关闭即随页面销毁）
  window.setInterval(() => void loadPageStatus(), 2000)
  // 与 options/其它窗口共享同一份配置：storage 变化即时回填；重新聚焦也补刷一次。
  installPopupConfigSync()
  window.addEventListener('focus', () => {
    void loadPageStatus()
    schedulePopupConfigRefresh(0)
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      void loadPageStatus()
      schedulePopupConfigRefresh(0)
    }
  })
}

// ⚠️ 2026-12-06（F-296）：此前是裸 `void init()` —— `init()` 一旦在**前半段**
//   抛错（例如 `applyConfiguredInterfaceLocale()` 读不到 `chrome.storage`），
//   后面的**全部事件绑定**（「更多功能」抽屉、关闭、语言下拉…）都**不会执行**，
//   而页面上**没有任何报错** —— 用户看到的是一个「点了没反应」的 popup。
//
//   真机复现路径（`file://` 打开 popup，无 `chrome`）：19 个按钮里
//   「更多功能」点击无效、`#service` 下拉只剩 2 个 option、`#assistant` 只剩 1 个。
//   真实扩展里 `chrome` 一定存在，但 `chrome.storage` / `chrome.tabs` 也可能
//   因权限或配额抛错 ⇒ **同样会半死**。
//
//   修法：把错误打出来 + 在页面上显示一行状态，而不是静默吞掉。
//   （原版是 React 渲染，错误由框架边界处理，没有可照抄的等价写法。）
void init().catch((error: unknown) => {
  // ⚠️ 详细原因**只进控制台**，界面给固定文案 ——
  //   `tests/ui/no-raw-error-in-ui.test.ts`（F-213）明确禁止把 `error.message`
  //   写进可见元素：内部栈/类名对用户无意义，还可能泄露实现细节。
  console.error('[popup] init 失败', error)
  try {
    const status = document.getElementById('status')
    if (status) {
      status.textContent = t('ui_275a83e3')
      status.hidden = false
    }
  } catch {
    // 连 status 都拿不到就只留控制台
  }
})
