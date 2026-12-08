/**
 * 鼠标悬停翻译（原版 v1.35.4）。
 *
 * 原版证据（`recovery-v1.35.4-unpack/wakaru-unpack/content_main/entry.js`）：
 * - 入口 `Bx()`（:37952-37978）：simple 模式下禁用；触摸设备不装监听；
 *   对 window + 所有 iframe 装监听。
 * - 监听注册 `k8()`（:37981-38112）：
 *   ```js
 *   let o = n_rule.mouseHoverHoldKey === "Off";              // Off ⇒ 完全不注册
 *   let a = n_config.mouseModifierKeyPressTimeout || 400;    // 组合键判定窗口
 *   let s = n.state.isTranslateDirectlyOnHover === true || n_rule.mouseHoverHoldKey === "Auto";
 *   if (n_rule.mouseHoverHoldKey === "MouseHoldKeyPressHold") { zlt(n, t); }
 *   …
 *   if (o) { return; }                 // ← Off ⇒ 后面全部不注册
 *   Rx("mousemove", u, t);             // window
 *   Rx("blur", g, t);                  // window，失焦复位
 *   if (!s) { Rx("keyup", H3e, t); … }  // window，修饰键状态机
 *   ```
 * - `mousemove` 处理器（:38007-38112）：
 *   ```js
 *   let u = vo((p)=>{
 *     if (!(Math.abs(p.clientX - Nx) + Math.abs(p.clientY - Ox) <= 3) &&
 *         (Nx = p.clientX, Ox = p.clientY, …, s || Jm && !Tu)) {
 *       let f = Hi(n);
 *       let h = q3e(n.rule, f, t);      // ← 定位段落容器
 *       if (h) {
 *         if (gV(h)) { return; }        // ← 已译节点 ⇒ 跳过
 *         xb(n, false, t, h, { trigger: s ? "auto" : "mouse_hover" });
 *       }
 *     }
 *   }, s ? 700 : 300);                 // ← 节流：普通 300ms / Auto 700ms
 *   ```
 *   ⇒ **3px 位移阈值**去抖；`Auto` 模式不需要修饰键。
 * - 修饰键状态机（:38031-38073）：`keydown` 记 pressed keycodes →
 *   `keyup` 比对；单修饰键抬起后等 `mouseModifierKeyPressTimeout`（400ms），
 *   窗口内又按了别的键 ⇒ 视为组合键 ⇒ 不触发。
 * - `MouseHoldKeyPressHold`（:38432-38466）：按住鼠标左键
 *   `mousePressHoldTranslateDelay`（800ms），且**当前没有选中文本**才触发。
 * - 三种触发效果 `O3e()`（:37889-37911）：
 *   `translateRestore`（默认）/ `translateOnly` / `restoreOnly`。
 * - 译文 DOM：与网页翻译**完全同构**
 *   （`font.immersive-translate-target-wrapper.notranslate`，插在段落末/首）。
 * - **无专用提示词** —— 复用所选服务的普通翻译提示词。
 *
 * ⚠️ **出厂默认关闭**（`mouseHoverHoldKey = "Off"`）⇒ 默认不注册任何监听。
 */

import { locateParagraph } from './locate.ts'

/** 悬停翻译的依赖（由 content/index.ts 注入）。 */
export interface MouseHoverDeps {
  /** 当前设置（每次调用时读取，保证配置变更立即生效）。 */
  getSettings: () => {
    targetLanguage: string
    sourceLanguage: string
    translationService: string
    mouseHoverTranslationService: string
    mouseModifierKeyPressTimeout: number
    generalRule: {
      mouseHoverHoldKey?: string
      mouseHoverEffect?: 'translateRestore' | 'translateOnly' | 'restoreOnly'
      mousePressHoldTranslateDelay?: number
      mouseHoverCustomKey?: string
      mouseHoverExcludeSelectors?: string[]
    }
  } | null
  /** 翻译一个段落容器，返回译文（`null` = 失败）。 */
  translateContainer: (container: HTMLElement) => Promise<string | null>
  /** 判断容器是否已译过（原版 `gV()`：带译文 class 的节点跳过）。 */
  isTranslated: (container: HTMLElement) => boolean
  /** 还原容器的译文。 */
  restoreContainer: (container: HTMLElement) => void
  /** 当前页面语言。 */
  getPageLanguage: () => string
  /**
   * 定位鼠标下的段落容器。
   *
   * 生产环境由 `locateParagraph(x, y)` 提供（`caretPositionFromPoint` →
   * 块级祖先，原版 `q3e()` / `Ult`）。留成可注入是为了单测：jsdom 没有
   * 真实布局（`caretPositionFromPoint` / `getBoundingClientRect` 全为零），
   * 无法走通定位；注入一个固定容器即可覆盖 `triggerAt` 的三种 effect 分支。
   */
  locate?: (x: number, y: number) => HTMLElement | null
}

/**
 * 「直接悬停翻译」的开关状态（原版 `state.isTranslateDirectlyOnHover`）。
 *
 * 原版证据：`content_main/entry.js:38000-38010` 的 `l()`：
 * ```js
 * function l() {
 *   s = !s;
 *   if (s) { n.state.isTranslateDirectlyOnHover = true; k8(n, t); }
 *   else { n.state.isTranslateDirectlyOnHover = false; k8(n, t); }
 * }
 * t.document.addEventListener(documentMessageTypeToggleMouseHoverTranslateDirectly, l);
 * ```
 * ⇒ popup 的「鼠标悬停」按钮切换这个模式（不需要按住修饰键）。
 */
let directOnHover = false

/** 已翻译的容器集合（悬停语境下的记忆，避免重复翻译同一段）。 */
const translatedContainers = new WeakSet<HTMLElement>()
/** 依赖。 */
let deps: MouseHoverDeps | null = null
/** 是否已挂载。 */
let mounted = false
/** 清理栈。 */
const cleanups: (() => void)[] = []

/** 最近的鼠标位置（原版的 `Nx` / `Ox`）。 */
let lastX = 0
let lastY = 0
/** 修饰键是否已按住（原版的 `Jm`）。 */
let modifierHeld = false
/** 按下的键码（原版的 `I8`）。 */
let pressedKeys: number[] = []
/** 组合键判定的挂起计时器（原版的 `Tu`）。 */
let comboTimer: ReturnType<typeof setTimeout> | null = null
/** 记录「多键按下」的时刻（原版的 `j3e`）。 */
let multiKeyAt = 0
/** 上次触发悬停翻译的时刻（节流）。 */
let lastTriggerAt = 0
/** 长按左键的计时器。 */
let holdTimer: ReturnType<typeof setTimeout> | null = null
/** 长按左键是否仍在按住。 */
let holdingMouse = false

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
 * 节流窗口（原版 `entry.js:38007`：`s ? 700 : 300`）。
 */
function throttleWindow(holdKey: string): number {
  return holdKey === 'Auto' ? 700 : 300
}

/**
 * 挂载鼠标悬停翻译的监听。
 *
 * 对齐原版 `k8()`（`entry.js:37981-38112`）。
 */
export function mountMouseHover(dependencies: MouseHoverDeps): void {
  if (mounted) return
  deps = dependencies
  const settings = dependencies.getSettings()
  if (!settings) return

  const holdKey = settings.generalRule.mouseHoverHoldKey ?? 'Off'
  // ⚠️ **原版出厂默认关闭**（`Off`）⇒ 完全不注册监听（`entry.js:38121`）。
  // 例外：「直接悬停翻译」模式（popup 按钮切换，原版 `state.isTranslateDirectlyOnHover`）
  // 会把 `Off` 变成可用（原版 `entry.js:37992`：`if (n.state.isTranslateDirectlyOnHover === true) { o = false; }`）。
  //
  // ⚠️ **2026-11-28**：原版**没有**独立的「启用悬停翻译」开关
  // （`grep -rn "mouseHoverEnable" recovery-v1.35.4-unpack/wakaru-unpack/`
  //  零命中）⇒ 禁用**只**由触发键决定：`mouseHoverHoldKey === "Off"`。
  // 原版判定式 `k8e()`（`options_v2/entry.js:115773-115784`）：
  // `enabled = (generalRule.mouseHoverHoldKey !== "Off")`。
  //
  // ⚠️ 2026-12-06（F-234）：这里**不能**设 `mounted = true`。
  // 原版 `Bx()`（`entry.js:37952-37972`）**没有** `mounted` 守卫：它每次都先
  // `z3e()`（清理）再重新判断，所以「先 Off 后改 Auto」能正常挂上。
  // 本项目此前写成 `mounted = true; return` ⇒ **第一次以 `Off` 调用后就永久
  // 挂不上**（后续配置变成 `Auto` 也被第 2 行的 `if (mounted) return` 挡掉）。
  // 实测症状：手动翻译（`translate:page`）后悬停/划词完全不工作，
  // 且往 dist 注入 `[M] called` 只能看到一次。
  if (holdKey === 'Off' && !directOnHover) {
    return
  }

  // 原版 `s = isTranslateDirectlyOnHover || mouseHoverHoldKey === "Auto"`
  // ⇒ 这两种模式下**不需要按住修饰键**，且节流窗口更长（700ms）。
  const isAuto = directOnHover || holdKey === 'Auto'
  const windowMs = throttleWindow(isAuto ? 'Auto' : holdKey)

  const onMouseMove = (event: MouseEvent): void => {
    // 3px 位移阈值（原版 `entry.js:38009`）。
    if (Math.abs(event.clientX - lastX) + Math.abs(event.clientY - lastY) <= 3) return
    lastX = event.clientX
    lastY = event.clientY

    // Auto 模式不需要修饰键；其它模式需要修饰键已按住且组合键判定未挂起。
    const ready = isAuto || (modifierHeld && comboTimer === null)
    if (!ready) return

    // 节流。
    const now = Date.now()
    if (now - lastTriggerAt < windowMs) return
    lastTriggerAt = now

    void triggerAt(event.clientX, event.clientY, isAuto ? 'auto' : 'mouse_hover')
  }

  const onKeyDown = (event: KeyboardEvent): void => {
    pressedKeys = [event.keyCode].filter((code) => code > 0)
  }

  const onKeyUp = (event: KeyboardEvent): void => {
    const current = deps?.getSettings()
    if (!current) return
    const key = (current.generalRule.mouseHoverHoldKey ?? 'Off').toLowerCase()
    const modifier = MODIFIER_KEY_CODES[key]
    if (modifier === undefined) {
      pressedKeys = []
      return
    }
    const codes = pressedKeys.length > 0 ? pressedKeys : [event.keyCode]
    const isModifier = codes[0] === modifier
    if (!isModifier) {
      pressedKeys = []
      return
    }
    if (codes.length > 1) {
      // 多键同时按下 ⇒ 记录时刻，等组合键窗口判定（原版 :38052-38055）。
      multiKeyAt = Date.now()
      modifierHeld = false
      pressedKeys = []
      return
    }
    // 单修饰键抬起 ⇒ 等组合键窗口（原版 :38056-38068）。
    const timeout = current.mouseModifierKeyPressTimeout || 400
    const pressedAt = Date.now()
    modifierHeld = true
    clearTimeout(comboTimer ?? undefined)
    comboTimer = setTimeout(() => {
      comboTimer = null
      const delta = multiKeyAt - pressedAt
      // 窗口内又按了别的键 ⇒ 组合键 ⇒ 不就绪。
      //
      // ⚠️ 2026-12-08（F-329）：**这里此前把 `modifierHeld` 也设成了 `false`**
      //   （两个分支都设 false，注释却写「允许后续 mousemove 触发」）⇒ 单修饰键
      //   松开后永远不就绪 ⇒ **鼠标悬停翻译完全不可用**（真机：按住/点按 Ctrl
      //   再悬停段落，无任何反应，`wrappers` 恒为 0）。
      //
      //   原版 `content_main/entry.js`（`mouseModifierKeyPressTimeout` 附近）：
      //   ```js
      //   Tu = setTimeout(()=>{
      //       let v = j3e - b;
      //       if (v > 0 && v <= a) { Jm = false; }   // 组合键 ⇒ 不就绪
      //       else { c(p); }                          // 单修饰键 ⇒ 立即触发一次
      //       Tu = undefined;                          // ← Jm 保持 true
      //   }, a);
      //   ```
      //   `Jm`（= 本项目的 `modifierHeld`）在单修饰键分支**保持 true**，
      //   于是后续 `mousemove` 的 `s || Jm && !Tu` 成立 ⇒ 悬停即译。
      //   `c(p)` 还会**立即触发一次**（原版 `xb(n, true, …, {trigger:"mouse_hover"})`）。
      if (delta > 0 && delta <= timeout) {
        modifierHeld = false
        return
      }
      modifierHeld = true
      // 原版 `c(p)`：松开修饰键的瞬间先对指针处的段落执行一次动作。
      // ⚠️ `c` 里调的是 `xb(n, true, …)`（第二参 = **restore**），
      //   语义交给 `mouseHoverEffect` 决定 —— 本项目的 `triggerAt()` 内部
      //   完全按 `mouseHoverEffect` 分支（translateOnly / restoreOnly /
      //   translateRestore），与原版 `O3e()` 一致，故这里直接复用。
      void triggerAt(lastX, lastY, 'mouse_hover')
    }, timeout)
  }

  const onBlur = (): void => {
    // 原版 `g()`（:38146-38148）：Auto 模式取消节流，其余模式清修饰键状态。
    modifierHeld = false
    pressedKeys = []
  }

  const onMouseDown = (event: MouseEvent): void => {
    if (holdKey !== 'MouseHoldKeyPressHold') return
    if (event.button !== 0) return
    const current = deps?.getSettings()
    const delay = current?.generalRule.mousePressHoldTranslateDelay ?? 800
    holdingMouse = true
    clearTimeout(holdTimer ?? undefined)
    holdTimer = setTimeout(() => {
      holdTimer = null
      if (!holdingMouse) return
      // 原版：必须**没有选中文本**才触发（`entry.js:38455`）。
      if (document.getSelection()?.toString().trim() !== '') return
      void triggerAt(lastX, lastY, 'mouse_hover')
    }, delay)
  }

  const onMouseUp = (): void => {
    holdingMouse = false
    clearTimeout(holdTimer ?? undefined)
    holdTimer = null
  }

  window.addEventListener('mousemove', onMouseMove)
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('blur', onBlur)
  window.addEventListener('mousedown', onMouseDown)
  window.addEventListener('mouseup', onMouseUp)
  cleanups.push(
    () => window.removeEventListener('mousemove', onMouseMove),
    () => window.removeEventListener('keydown', onKeyDown),
    () => window.removeEventListener('keyup', onKeyUp),
    () => window.removeEventListener('blur', onBlur),
    () => window.removeEventListener('mousedown', onMouseDown),
    () => window.removeEventListener('mouseup', onMouseUp),
  )
  mounted = true
}

/** 卸载鼠标悬停翻译的监听。 */
export function unmountMouseHover(): void {
  for (const cleanup of cleanups) cleanup()
  cleanups.length = 0
  clearTimeout(comboTimer ?? undefined)
  clearTimeout(holdTimer ?? undefined)
  comboTimer = null
  holdTimer = null
  modifierHeld = false
  pressedKeys = []
  holdingMouse = false
  mounted = false
  deps = null
}

/**
 * 触发一次悬停翻译（原版 `xb()`，`entry.js:38198-38332`）。
 *
 * @param x 视口横坐标。
 * @param y 视口纵坐标。
 * @param trigger 触发方式（原版的 `trigger`）。
 */
async function triggerAt(x: number, y: number, trigger: string): Promise<void> {
  const dependencies = deps
  if (!dependencies) return
  const settings = dependencies.getSettings()
  if (!settings) return
  const holdKey = settings.generalRule.mouseHoverHoldKey ?? 'Off'
  // ⚠️ 2026-11-28：禁用**只**由触发键决定（见上）。
  if (holdKey === 'Off') return

  const container = (dependencies.locate ?? locateParagraph)(x, y)
  if (!container) return
  // 原版：悬停时**额外**排除 `mouseHoverExcludeSelectors` 命中的元素。
  const excludeSelectors = settings.generalRule.mouseHoverExcludeSelectors ?? []
  if (excludeSelectors.length > 0) {
    for (const selector of excludeSelectors) {
      try {
        if (container.closest(selector)) return
      } catch {
        // 非法选择器忽略（原版也会因无效选择器报错）
      }
    }
  }

  const effect = settings.generalRule.mouseHoverEffect ?? 'translateRestore'
  // 原版 `O3e()`（:37889-37911）的「已译」判据 = 该段**已有译文**。
  // 原版用 `e.some(i => i.state !== "original")`（段落状态），
  // 我们用「容器内已有译文 wrapper」+ 自己的记忆集合，两者取或。
  const alreadyTranslated =
    translatedContainers.has(container) || dependencies.isTranslated(container)

  // 原版 `O3e()`（:37889-37911）：
  // - restoreOnly：已译 ⇒ 还原；未译 ⇒ 跳过
  // - translateOnly：已译 ⇒ 跳过；未译 ⇒ 翻译
  // - translateRestore（默认）：未译 ⇒ 翻译；已译 ⇒ 还原
  if (effect === 'restoreOnly') {
    if (!alreadyTranslated) return
    dependencies.restoreContainer(container)
    translatedContainers.delete(container)
    return
  }
  if (effect === 'translateOnly') {
    if (alreadyTranslated) return
  } else if (alreadyTranslated) {
    dependencies.restoreContainer(container)
    translatedContainers.delete(container)
    return
  }

  const translation = await dependencies.translateContainer(container)
  if (translation === null) return
  translatedContainers.add(container)
  void trigger
}

/**
 * 判断悬停翻译是否启用（供设置页与 popup 查询）。
 *
 * 原版 `k8()`（`entry.js`）：
 * ```js
 * let o = r.mouseHoverHoldKey === "Off"
 * n.state.isTranslateDirectlyOnHover === !0 && (o = !1)   // ← 直接悬停模式覆盖 Off
 * ```
 * ⇒ **`directOnHover === true` 时即使 `mouseHoverHoldKey === "Off"` 也算启用**。
 * 此前只读 `mouseHoverHoldKey` ⇒ 与 `mountMouseHover()` 的实际挂载判定不一致
 * （挂载认 `directOnHover`，查询不认）。
 */
export function isMouseHoverEnabled(): boolean {
  const settings = deps?.getSettings()
  if (!settings) return directOnHover
  if (directOnHover) return true
  return (settings.generalRule.mouseHoverHoldKey ?? 'Off') !== 'Off'
}

/**
 * 切换「直接悬停翻译」模式（原版 `l()`，`entry.js:38000-38010`）。
 *
 * 原版：`s = !s; … k8(n, t);` ⇒ 切状态后**重装监听**（因为节流窗口与
 * 「是否需要修饰键」都依赖这个状态）。
 *
 * @returns 切换后的状态。
 */
export function toggleDirectOnHover(): boolean {
  const dependencies = deps
  directOnHover = !directOnHover
  if (!dependencies) return directOnHover
  unmountMouseHover()
  // `unmountMouseHover()` 不清 `directOnHover`（它不是监听的一部分），
  // 这里重新挂载即可让新的模式生效。
  mountMouseHover(dependencies)
  return directOnHover
}
