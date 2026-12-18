/**
 * 鼠标悬停翻译（原版 v1.36.5）。
 *
 * 原版证据（`v1.36.5 content_main.js`）：
 * - 挂载 `E5` @4157644 / `MB` @4157936：simple 模式禁用（`fn(config,"hover")`）、
 *   设备门槛 `Eg()`、`Bx()` 每次先 `DWe()` 清理再重判。
 * - 监听：
 *   - `mousemove` 走 lodash `Uo(..., s ? 700 : 300)` 节流（leading + trailing），
 *     3px 位移阈值；`s = directOnHover || holdKey === "Auto"`；
 *   - `blur`：Auto 取消节流，其它模式清修饰键状态 `Hh = false`；
 *   - `keyup` `LWe`：清 `Hh`；修饰键模式 `d`：按 keydown 记录的键码，
 *     单修饰键抬起后等 `mouseModifierKeyPressTimeout`（400ms），窗口内
 *     按过组合键则不算；单修饰键延迟后 `Hh = true` 并调 `c`（restore 方向）；
 *   - 自定义组合键（`Alt+Z` / `Cmd+Alt+E` 等）由 `ho(r.mouseHoverHoldKey)` 直接触发 `c`；
 *   - `MouseHoldKeyPressHold` → `cFt` @4164159：按住左键延迟
 *     `mousePressHoldTranslateDelay`（非数字 1000，falsy 禁用），
 *     且当前无选中文本才触发。
 * - 定位 `RWe` @4162662 / `uFt` @4162706 / `Q1e` @1393720 / `_We` @4163669 /
 *   `PWe` @4163493 / `boe` @4163239。
 * - 触发效果 `CWe` @4157088：`translateRestore` / `translateOnly` / `restoreOnly`；
 *   `wWe` @4156988：`trigger === "auto"` 且 `data-imt_insert_failed_reason === "same_text"`
 *   时直接跳过。
 * - 翻译 `j2` @4160043：段落组 `[data-imt-p]`、服务覆盖
 *   `mouseHoverTranslationService`（inherit 用网页服务）、完整网页引擎、
 *   loading wrapper、失败重试；无专用浮层/提示词。
 *
 * 排除项（SPEC §3.2）：图片悬停翻译（`yoe`）、power-user 长句试用（`dFt`）。
 */

import { locateParagraph } from './locate.ts'

/** 悬停段落组信息（原版 `foe` + 段落状态映射）。 */
export interface MouseHoverContainerInfo {
  /** `closest('[data-imt-p]') || querySelector('[data-imt-p]') || container`。 */
  root: HTMLElement
  /** 组内是否已有解析出的段落（原版 `paragraphs.length > 0`）。 */
  hasParagraphs: boolean
  /** 组内是否有段落不是 original（即已译/翻译中）。 */
  anyTranslated: boolean
  /** 原版 `data-imt_insert_failed_reason`（如 `same_text`）。 */
  failed: boolean
}

export interface MouseHoverRule {
  mouseHoverHoldKey?: string
  mouseHoverEffect?: 'translateRestore' | 'translateOnly' | 'restoreOnly'
  mousePressHoldTranslateDelay?: number
  mouseHoverCustomKey?: string
  mouseHoverPreferenceKey?: string
  mouseHoverExcludeSelectors?: string[]
  // 定位规则（locate 的排除 / 块级判定用）
  excludeTags?: string[]
  stayOriginalTags?: string[]
  blockSelectors?: string[]
  extraInlineSelectors?: string[]
  extraBlockSelectors?: string[]
  atomicBlockSelectors?: string[]
  [key: string]: unknown
}

/** 悬停翻译的依赖（由 content/index.ts 注入）。 */
export interface MouseHoverDeps {
  getSettings: () => {
    targetLanguage: string
    sourceLanguage: string
    translationService: string
    mouseHoverTranslationService: string
    mouseModifierKeyPressTimeout: number
    popupMode?: 'full' | 'simple'
    simpleModeDisabledFeatures?: string[]
    confirmSupportMouse?: boolean
    generalRule: MouseHoverRule
  } | null
  /**
   * 翻译容器（完整网页引擎的悬停入口）。
   * 返回 true / 非空译文表示成功；false / null 表示失败或无可译段落。
   */
  translateContainer: (
    container: HTMLElement,
    options?: { trigger?: string; restoreFlag?: boolean },
  ) => Promise<boolean | string | null>
  /** 兼容旧接口：判断容器是否已译。 */
  isTranslated: (container: HTMLElement) => boolean
  /** 还原整个 `[data-imt-p]` 组。 */
  restoreContainer: (container: HTMLElement) => void
  /** 当前页面语言。 */
  getPageLanguage: () => string
  /** 悬停组信息（内容脚本实现，按 `state.renders` 精确判定）。 */
  inspectContainer?: (
    container: HTMLElement,
    options?: { trigger?: string },
  ) => MouseHoverContainerInfo
  /** 原版 `boe`：节点自身/祖先是否是译文元素。 */
  isExcludedNode?: (node: Node | null) => boolean
  /** 定位注入（单测用；生产走 `locateParagraph`）。 */
  locate?: (x: number, y: number, rule?: MouseHoverRule) => HTMLElement | null
}

/** 直接悬停翻译开关（原版 `state.isTranslateDirectlyOnHover`）。 */
let directOnHover = false
/** 已翻译容器集合（与内容脚本 state 配合的本地缓存）。 */
const translatedContainers = new WeakSet<HTMLElement>()
/** 依赖。 */
let deps: MouseHoverDeps | null = null
/** 是否已挂载监听。 */
let mounted = false
/** 清理栈。 */
const cleanups: (() => void)[] = []

/** 最近一次“真正生效”的 mouse 位置（原版 `A5` / `M5`）。 */
let lastX = 0
let lastY = 0
/** `Hh`：修饰键单键释放后进入「可悬停」态。 */
let modifierHeld = false
/** 原版 `AB`：最近一次 keydown 记录的按下键码。 */
let lastKeydownCodes: number[] = []
/** 实际按下的键码集合（供自定义组合键判定）。 */
const pressedKeyCodes = new Set<number>()
/** 原版 `$c`：修饰键组合判定计时器。 */
let comboTimer: ReturnType<typeof setTimeout> | null = null
/** 原版 `kWe`：多键按下时刻。 */
let multiKeyAt = 0
/** `MouseHoldKeyPressHold` 计时器与按住状态。 */
let holdTimer: ReturnType<typeof setTimeout> | null = null
let holdingMouse = false

/** 修饰键 → 键码（原版 `S3`，`content_main.js:164372`）。 */
const MODIFIER_KEY_CODES: Record<string, number> = {
  ctrl: 17,
  alt: 18,
  shift: 16,
  cmd: 91,
  command: 91,
  option: 18,
  control: 17,
}
const MODIFIER_NAMES = ['ctrl', 'alt', 'shift', 'cmd', 'command', 'option', 'control']

function eventKeyCode(event: KeyboardEvent): number {
  if (typeof event.keyCode === 'number' && event.keyCode > 0) return event.keyCode
  const key = event.key
  if (key === 'Control') return 17
  if (key === 'Alt') return 18
  if (key === 'Shift') return 16
  if (key === 'Meta' || key === 'OS') return 91
  return (event as unknown as { which?: number }).which ?? 0
}

/** 原版 `Eg()`：桌面鼠标设备门槛（触屏设备不挂监听）。 */
function supportsMouse(settings: NonNullable<ReturnType<MouseHoverDeps['getSettings']>>): boolean {
  if (typeof settings.confirmSupportMouse === 'boolean') return settings.confirmSupportMouse
  const media = (globalThis as unknown as { matchMedia?: (query: string) => MediaQueryList })
    .matchMedia
  if (typeof media !== 'function') return true
  try {
    return media.call(globalThis, '(pointer: fine)').matches
  } catch {
    return true
  }
}

/** 原版 `fn(config, "hover")`：simple 模式禁用悬停。 */
function hoverDisabledBySimpleMode(
  settings: NonNullable<ReturnType<MouseHoverDeps['getSettings']>>,
): boolean {
  if (settings.popupMode !== 'simple') return false
  return (settings.simpleModeDisabledFeatures ?? []).includes('hover')
}

/** lodash throttle（leading + trailing），返回 `{call, cancel}`。 */
function createThrottle<Args extends unknown[]>(
  fn: (...args: Args) => void,
  wait: number,
): { call: (...args: Args) => void; cancel: () => void } {
  let lastCallTime = 0
  let timer: ReturnType<typeof setTimeout> | null = null
  let lastArgs: Args | null = null
  const invoke = (): void => {
    if (!lastArgs) return
    const args = lastArgs
    lastArgs = null
    lastCallTime = Date.now()
    fn(...args)
  }
  const call = (...args: Args): void => {
    lastArgs = args
    const now = Date.now()
    const remaining = wait - (now - lastCallTime)
    if (remaining <= 0 || remaining > wait) {
      if (timer) {
        clearTimeout(timer)
        timer = null
      }
      invoke()
    } else if (!timer) {
      timer = setTimeout(() => {
        timer = null
        invoke()
      }, remaining)
    }
  }
  const cancel = (): void => {
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
    lastArgs = null
    lastCallTime = 0
  }
  return { call, cancel }
}

/** 当前规则。 */
function currentRule(
  settings: NonNullable<ReturnType<MouseHoverDeps['getSettings']>>,
): MouseHoverRule {
  return settings.generalRule ?? {}
}

/** 原版 `CWe`：决定 parse / restore / skip。 */
export function decideHoverAction(
  hasParagraphs: boolean,
  anyTranslated: boolean,
  effect: string,
  restoreFlag: boolean,
): 'parse' | 'restore' | 'skip' {
  if (!hasParagraphs) return 'parse'
  if (effect === 'restoreOnly') return restoreFlag && anyTranslated ? 'restore' : 'skip'
  if (effect === 'translateOnly') return anyTranslated ? 'skip' : 'parse'
  if (anyTranslated) return restoreFlag ? 'restore' : 'skip'
  return 'parse'
}

/** 组合键解析：`Alt+Z` → tokens `['alt','z']`。 */
function parseComboTokens(holdKey: string): string[] {
  return holdKey
    .split('+')
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean)
}

function isSingleModifierKey(holdKey: string): boolean {
  return MODIFIER_NAMES.includes(holdKey.toLowerCase())
}

/** 原版 hotkeys 默认 filter（`uut` / `djt`）：输入框 / 可编辑区不触发悬停快捷键。 */
function isHoverHotkeyFiltered(event: Event): boolean {
  const target = event.target
  if (!target || typeof (target as HTMLElement).tagName !== 'string') return false
  const element = target as HTMLElement
  if (element.isContentEditable) return true
  const tag = element.tagName
  if (
    (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') &&
    !element.hasAttribute('readonly')
  ) {
    return true
  }
  return false
}

/** 判断 keydown 事件是否命中自定义组合键。 */
function matchesCombo(event: KeyboardEvent, tokens: string[]): boolean {
  const modifiers = tokens.filter((token) => MODIFIER_NAMES.includes(token))
  const keys = tokens.filter((token) => !MODIFIER_NAMES.includes(token))
  for (const modifier of modifiers) {
    if (modifier === 'ctrl' || modifier === 'control') {
      if (!event.ctrlKey) return false
    } else if (modifier === 'alt' || modifier === 'option') {
      if (!event.altKey) return false
    } else if (modifier === 'shift') {
      if (!event.shiftKey) return false
    } else if (modifier === 'cmd' || modifier === 'command') {
      if (!event.metaKey) return false
    }
  }
  if (keys.length === 0) return false
  const eventKey = (event.key || '').toLowerCase()
  for (const token of keys) {
    if (token === 'space' && (eventKey === ' ' || event.code === 'Space')) continue
    if (eventKey === token) continue
    if (event.code && event.code.toLowerCase() === token) continue
    if (token.length === 1 && eventKey === token) continue
    return false
  }
  return true
}

/**
 * 挂载鼠标悬停翻译监听（对齐原版 `E5` / `MB`）。
 */
export function mountMouseHover(dependencies: MouseHoverDeps): void {
  if (mounted) return
  deps = dependencies
  const settings = dependencies.getSettings()
  if (!settings) return
  if (hoverDisabledBySimpleMode(settings)) return
  if (!supportsMouse(settings)) return

  const rule = currentRule(settings)
  const holdKey = rule.mouseHoverHoldKey ?? 'Off'
  const timeout = settings.mouseModifierKeyPressTimeout || 400
  const isDirect = directOnHover === true
  // 原版 `o = holdKey === "Off"`；directOnHover === true 时 o = false
  const disabledByKey = holdKey === 'Off' && !isDirect
  // `s = directOnHover || holdKey === "Auto"`
  const isAuto = isDirect || holdKey === 'Auto'

  const locateAt = (x: number, y: number, ruleNow: MouseHoverRule): HTMLElement | null => {
    if (dependencies.locate) return dependencies.locate(x, y, ruleNow)
    return locateParagraph(x, y, document, {
      ...ruleNow,
      excludeTags: ruleNow.excludeTags ?? [],
      stayOriginalTags: ruleNow.stayOriginalTags ?? [],
    })
  }

  // ---- MouseHoldKeyPressHold（原版 cFt，先于 `if (o) return` 注册） ----
  if (holdKey === 'MouseHoldKeyPressHold') {
    const delayRaw = rule.mousePressHoldTranslateDelay as unknown
    if (delayRaw) {
      const delay = typeof delayRaw === 'number' ? delayRaw : 1000
      const onHoldMouseDown = (event: MouseEvent): void => {
        if (event.button !== 0) return
        holdingMouse = true
        holdTimer = setTimeout(() => {
          holdTimer = null
          const selectionText = window.getSelection()?.toString().trim() ?? ''
          if (holdingMouse && selectionText === '') {
            void triggerPoint(lastX, lastY, 'mouse_hover', true, isAuto)
          }
        }, delay)
      }
      const onHoldMouseUp = (): void => {
        holdingMouse = false
        if (holdTimer) {
          clearTimeout(holdTimer)
          holdTimer = null
        }
      }
      window.addEventListener('mousedown', onHoldMouseDown)
      window.addEventListener('mouseup', onHoldMouseUp)
      cleanups.push(
        () => window.removeEventListener('mousedown', onHoldMouseDown),
        () => window.removeEventListener('mouseup', onHoldMouseUp),
      )
    }
  }

  // 原版 `o`（holdKey Off 且非直接模式）⇒ 只保留前面的 ky / cFt，后续全不注册。
  if (disabledByKey) {
    mounted = true
    return
  }

  // 原版 `ky`：文档自定义事件切换「直接悬停翻译」；内容脚本也直接调用 toggleDirectOnHover。
  const onToggleDirectEvent = (): void => {
    toggleDirectOnHover()
  }
  const directEventName = 'immersiveTranslateToggleMouseHoverTranslateDirectly'
  document.addEventListener(directEventName, onToggleDirectEvent)
  cleanups.push(() => document.removeEventListener(directEventName, onToggleDirectEvent))

  /** 原版 `c`：对当前指针位置的段落执行 restore 方向动作。 */
  const onHotkeyAction = (
    event: Event,
    settingsNow: NonNullable<ReturnType<MouseHoverDeps['getSettings']>>,
  ): void => {
    const target = event.target
    if (target instanceof Node && dependencies.isExcludedNode?.(target)) return
    void triggerPoint(lastX, lastY, 'mouse_hover', true, isAuto, settingsNow)
  }

  /**
   * `d`（原版修饰键状态机）与自定义组合键处理，以及 `LWe`（keyup 清 Hh）。
   */
  const onKeyDown = (event: KeyboardEvent): void => {
    if (isHoverHotkeyFiltered(event)) return
    const code = eventKeyCode(event)
    if (code > 0) pressedKeyCodes.add(code)
    lastKeydownCodes = [...pressedKeyCodes]

    if (isAuto) return
    const settingsNow = dependencies.getSettings()
    if (!settingsNow) return
    const hold = currentRule(settingsNow).mouseHoverHoldKey ?? 'Off'
    if (
      hold === 'Off' ||
      hold === 'Auto' ||
      hold === 'MouseHoldKeyPressHold' ||
      isSingleModifierKey(hold)
    ) {
      return
    }
    const tokens = parseComboTokens(hold)
    if (tokens.length > 0 && matchesCombo(event, tokens) && !event.repeat) {
      onHotkeyAction(event, settingsNow)
    }
  }

  const onKeyUp = (event: KeyboardEvent): void => {
    const code = eventKeyCode(event)
    pressedKeyCodes.delete(code)
    // 原版 `LWe`：任意 keyup ⇒ Hh = false（同步）
    if (!isAuto) modifierHeld = false
    const codes = lastKeydownCodes.length > 0 ? [...lastKeydownCodes] : []
    lastKeydownCodes = []

    if (isHoverHotkeyFiltered(event)) return
    if (isAuto) return
    const settingsNow = dependencies.getSettings()
    if (!settingsNow) return
    const hold = currentRule(settingsNow).mouseHoverHoldKey ?? 'Off'
    const modifierKey = MODIFIER_KEY_CODES[(hold.toLowerCase() || 'alt') as string]
    if (modifierKey === undefined) return
    const startsWithModifier = codes[0] === modifierKey
    const now = Date.now()
    if (codes.length > 1 && startsWithModifier) {
      multiKeyAt = now
      modifierHeld = false
    }
    if (codes.length === 1 && startsWithModifier) {
      modifierHeld = true
      if (comboTimer) clearTimeout(comboTimer)
      comboTimer = setTimeout(() => {
        comboTimer = null
        const delta = multiKeyAt - now
        if (delta > 0 && delta <= timeout) {
          modifierHeld = false
          return
        }
        onHotkeyAction(event, settingsNow)
      }, timeout)
    }
  }

  // 原版 `u = Uo(handler, s ? 700 : 300)`
  const moveHandler = (event: MouseEvent): void => {
    const distance = Math.abs(event.clientX - lastX) + Math.abs(event.clientY - lastY)
    if (distance <= 3) return
    lastX = event.clientX
    lastY = event.clientY
    if (modifierHeld && !comboTimer) {
      // 原版此处先调 `yoe`（图片悬停，属排除项）——不实现。
    }
    if (!(isAuto || (modifierHeld && !comboTimer))) return
    const settingsNow = dependencies.getSettings()
    if (!settingsNow) return
    if (hoverDisabledBySimpleMode(settingsNow)) return
    const ruleNow = currentRule(settingsNow)
    const container = locateAt(lastX, lastY, ruleNow)
    if (!container) return
    if (dependencies.isExcludedNode?.(container)) return
    void handleContainer(container, isAuto ? 'auto' : 'mouse_hover', false, settingsNow)
  }
  const moveThrottle = createThrottle(moveHandler, isAuto ? 700 : 300)
  const onMouseMove = (event: MouseEvent): void => {
    moveThrottle.call(event)
  }

  const onBlur = (): void => {
    // 原版 `g()`：`s ? u.cancel() : Hh = !1`
    if (isAuto) moveThrottle.cancel()
    else modifierHeld = false
  }

  window.addEventListener('mousemove', onMouseMove)
  window.addEventListener('blur', onBlur)
  if (!isAuto) {
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
  }
  cleanups.push(
    () => window.removeEventListener('mousemove', onMouseMove),
    () => window.removeEventListener('blur', onBlur),
    () => window.removeEventListener('keydown', onKeyDown),
    () => window.removeEventListener('keyup', onKeyUp),
  )
  mounted = true
}

/** 卸载鼠标悬停翻译的监听（原版 `DWe`）。 */
export function unmountMouseHover(): void {
  for (const cleanup of cleanups) cleanup()
  cleanups.length = 0
  if (comboTimer) clearTimeout(comboTimer)
  if (holdTimer) clearTimeout(holdTimer)
  comboTimer = null
  holdTimer = null
  modifierHeld = false
  lastKeydownCodes = []
  pressedKeyCodes.clear()
  holdingMouse = false
  mounted = false
  deps = null
}

/**
 * 在指定点定位并处理一次悬停动作。
 */
async function triggerPoint(
  x: number,
  y: number,
  trigger: string,
  restoreFlag: boolean,
  isAuto: boolean,
  settingsOverride?: NonNullable<ReturnType<MouseHoverDeps['getSettings']>>,
): Promise<void> {
  const dependencies = deps
  if (!dependencies) return
  const settings = settingsOverride ?? dependencies.getSettings()
  if (!settings) return
  if (hoverDisabledBySimpleMode(settings)) return
  const rule = currentRule(settings)
  const container = dependencies.locate
    ? dependencies.locate(x, y, rule)
    : locateParagraph(x, y, document, {
        ...rule,
        excludeTags: rule.excludeTags ?? [],
        stayOriginalTags: rule.stayOriginalTags ?? [],
      })
  if (!container) return
  if (dependencies.isExcludedNode?.(container)) return
  void isAuto
  await handleContainer(container, trigger, restoreFlag, settings)
}

/**
 * 处理一个悬停容器（原版 `j2` 的决策 + 翻译/还原）。
 */
async function handleContainer(
  container: HTMLElement,
  trigger: string,
  restoreFlag: boolean,
  settings: NonNullable<ReturnType<MouseHoverDeps['getSettings']>>,
): Promise<void> {
  const dependencies = deps
  if (!dependencies) return
  if (hoverDisabledBySimpleMode(settings)) return
  const rule = currentRule(settings)
  const effect = rule.mouseHoverEffect ?? 'translateRestore'

  // 原版：`a = r || RWe(...)`；悬停时额外排除 `mouseHoverExcludeSelectors`
  const excludeSelectors = rule.mouseHoverExcludeSelectors ?? []
  for (const selector of excludeSelectors) {
    try {
      if (selector && container.closest(selector)) return
    } catch {
      // 非法选择器忽略
    }
  }

  const info: MouseHoverContainerInfo = dependencies.inspectContainer
    ? dependencies.inspectContainer(container, { trigger })
    : {
        root: container,
        hasParagraphs: true,
        anyTranslated: translatedContainers.has(container) || dependencies.isTranslated(container),
        failed: false,
      }

  // 原版 `wWe(l, trigger)`：Auto 模式下 same_text 失败直接跳过。
  if (info.failed && trigger === 'auto') {
    const failedRoot = info.root ?? container
    if (failedRoot.getAttribute('data-imt_insert_failed_reason') === 'same_text') return
  }

  // 原版 `if (!!l?.paragraphs?.length && !!l.getAttribute("data-imt_insert_failed_reason"))`
  if (info.failed && info.hasParagraphs) {
    // note: `restoreFlag` = 原版 j2 的第二参 `t`
    if (restoreFlag && effect !== 'translateOnly') {
      dependencies.restoreContainer(container)
      translatedContainers.delete(container)
    }
    return
  }

  const action = decideHoverAction(info.hasParagraphs, info.anyTranslated, effect, restoreFlag)
  if (action === 'skip') return
  if (action === 'restore') {
    dependencies.restoreContainer(container)
    translatedContainers.delete(container)
    return
  }
  // 原版 `if (s === "restoreOnly") return;`
  if (effect === 'restoreOnly') return

  // 原版：若已有 `[data-imt-p]` 根，先清理标记/队列，再以该根为容器重扫/翻译。
  const result = await dependencies.translateContainer(container, { trigger, restoreFlag })
  if (result === false || result === null) return
  // 与 `destroy`/`has` 保持同一键（container），避免 root !== container 时缓存失效。
  translatedContainers.add(container)
}

/**
 * 判断悬停翻译是否启用。
 */
export function isMouseHoverEnabled(): boolean {
  const settings = deps?.getSettings()
  if (!settings) return directOnHover
  if (hoverDisabledBySimpleMode(settings)) return false
  if (!supportsMouse(settings)) return false
  if (directOnHover) return true
  return (settings.generalRule.mouseHoverHoldKey ?? 'Off') !== 'Off'
}

/**
 * 切换「直接悬停翻译」模式（原版 `l()`）。
 */
export function toggleDirectOnHover(): boolean {
  const dependencies = deps
  directOnHover = !directOnHover
  if (!dependencies) return directOnHover
  unmountMouseHover()
  mountMouseHover(dependencies)
  return directOnHover
}

/** 供测试：设置/读取直接悬停状态。 */
export function setDirectOnHover(value: boolean): void {
  directOnHover = value
}

export function isDirectOnHover(): boolean {
  return directOnHover
}

/** 供测试：清空内部状态。 */
export function resetMouseHoverState(): void {
  directOnHover = false
  lastX = 0
  lastY = 0
  modifierHeld = false
  lastKeydownCodes = []
  pressedKeyCodes.clear()
  multiKeyAt = 0
  if (comboTimer) clearTimeout(comboTimer)
  if (holdTimer) clearTimeout(holdTimer)
  comboTimer = null
  holdTimer = null
  holdingMouse = false
}
