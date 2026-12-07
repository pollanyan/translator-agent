/**
 * 触摸快捷键（原版 `content_main.js` 的 `Bxe()` / `kdt` 注册表）。
 *
 * 证据坐标（原始压缩偏移，grep 可直接定位）：
 *  - 手势注册表：`@「var Idt={touchShortcutsOff」`
 *    ```js
 *    var Idt = {
 *      touchShortcutsOff: () => {},
 *      "multipleClick.2"|"multipleClick.3"|"multipleClick.4": WV,
 *      "slide.left"|"slide.right": Nxe,
 *      "fingers.2"|"fingers.3"|"fingers.4"|"fingers.5": $8,
 *    }
 *    ```
 *  - 绑定器 `Bxe(e, t)`: 逐条 `shortcuts` 读 `Ddt()` 解析出手势串，
 *    再取 `kdt[手势串]` 注册监听，回调统一进 `_dt(command, …)`。
 *  - 值解析 `Ddt()`: 优先 `generalRule[command]`；对三个 `touchShortcuts*`
 *    还有 `fingerCountTo*` 回退 ⇒ `fingers.<n>`；最后回落
 *    `config.generalRule[command]`。
 *  - 全局节流 `_dt()`: `if (new Date().getTime() - Oxe < 200) return;`
 *    ⇒ **任意两次触摸触发间隔 < 200ms 的第二次被丢弃**。
 *
 * ⚠️ 与 `mouse-hover` / `selection` 一样，本模块只负责**识别手势**并回调，
 * 不直接操作翻译流程 —— 由 `index.ts` 接线到 `translatePage` 等动作。
 */

/** 手势串（原版 `kdt` 的键）。 */
export type TouchGesture =
  | 'touchShortcutsOff'
  | `multipleClick.${2 | 3 | 4}`
  | `slide.left`
  | `slide.right`
  | `fingers.${2 | 3 | 4 | 5}`

/** 触摸快捷键的命令名（原版 `rP` 里 `name:"touch"` 分区的 5 条）。 */
export type TouchCommand =
  | 'touchShortcutsToggleTranslatePage'
  | 'touchShortcutsToggleTranslationMask'
  | 'touchShortcutsToggleTranslatePageOnlyTranslation'
  | 'touchShortcutsToggleTranslateTouchElement'
  | 'touchShortcutsInputTranslate'

/** `generalRule` 里参与触摸快捷键的字段（`Ddt()` 读取的那几个）。 */
export interface TouchShortcutSettings {
  touchShortcutsToggleTranslatePage?: string
  touchShortcutsToggleTranslationMask?: string
  touchShortcutsToggleTranslatePageOnlyTranslation?: string
  touchShortcutsToggleTranslateTouchElement?: string
  touchShortcutsToggleTranslateTouchElementPreferenceKey?: string
  touchShortcutsInputTranslate?: string
  fingerCountToToggleTranslagePageWhenTouching?: number
  fingerCountToToggleTranslationMaskWhenTouching?: number
  fingerCountToToggleTranslagePageOnlyTranslationWhenTouching?: number
}

/** 指数回退字段（原版 `Ddt()` 的 `r` 映射表，逐字照搬）。 */
const FINGER_FALLBACK: Partial<Record<TouchCommand, keyof TouchShortcutSettings>> = {
  touchShortcutsToggleTranslatePage: 'fingerCountToToggleTranslagePageWhenTouching',
  touchShortcutsToggleTranslationMask: 'fingerCountToToggleTranslationMaskWhenTouching',
  touchShortcutsToggleTranslatePageOnlyTranslation:
    'fingerCountToToggleTranslagePageOnlyTranslationWhenTouching',
}

const GESTURE_RE =
  /^(touchShortcutsOff|multipleClick\.[234]|slide\.(?:left|right)|fingers\.[2345])$/

/**
 * 解析某条触摸命令最终生效的手势串（原版 `Ddt()`）。
 *
 * ```js
 * function Ddt(e, t, n) {
 *   if (!t.generalRule) return e.config.generalRule[n]
 *   if (t.generalRule[n]) return t.generalRule[n]
 *   const r = { touchShortcutsToggleTranslatePage: "fingerCountToToggleTranslagePageWhenTouching", … }
 *   return r[n] && t.generalRule[r[n]] ? `fingers.${t.generalRule[r[n]]}` : e.config.generalRule[n] || ""
 * }
 * ```
 */
export function resolveTouchGesture(
  rule: TouchShortcutSettings | undefined,
  command: TouchCommand,
  fallbackRule?: TouchShortcutSettings,
): TouchGesture {
  const direct = rule?.[command]
  if (direct && GESTURE_RE.test(direct)) return direct as TouchGesture
  const fallbackKey = FINGER_FALLBACK[command]
  if (fallbackKey) {
    const count = rule?.[fallbackKey]
    if (typeof count === 'number' && count >= 2 && count <= 5) {
      return `fingers.${count}` as TouchGesture
    }
  }
  const base = fallbackRule?.[command]
  if (base && GESTURE_RE.test(base)) return base as TouchGesture
  return 'touchShortcutsOff'
}

/** 手势识别返回的拆除函数（与原版 `qx.push(() => removeEventListener)` 对应）。 */
export type Unbind = () => void

/** 3 次点击的判定窗口（原版 `WV`: `l - n < 300`）。 */
const MULTI_CLICK_WINDOW_MS = 300
/** 多击触发前的静默期（原版 `WV`: `setTimeout(…, 400)`）。 */
const MULTI_CLICK_SETTLE_MS = 400
/** 滑动最短距离（原版 `Nxe`: `> 50`）。 */
const SLIDE_MIN_PX = 50
/** 滑动最长时长（原版 `Nxe`: `> 1e3` 视为无效）。 */
const SLIDE_MAX_MS = 1000
/** 指数触摸的确认延时（原版 `$8`: `setTimeout(…, 200)`）。 */
const FINGER_CONFIRM_MS = 200

interface TouchPointLike {
  clientX: number
  clientY: number
}

/** 原版 `WV(e, t)`：`e` 秒内连续点击 `e` 次（300ms 间隔、400ms 后结算）。 */
function bindMultipleClicks(count: number, onFire: () => void): Unbind {
  let last = 0
  let hits = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  const settle = (): void => {
    clearTimeout(timer)
    if (hits === count) {
      timer = setTimeout(() => {
        hits = 0
        onFire()
      }, MULTI_CLICK_SETTLE_MS)
    }
  }
  const onClick = (): void => {
    const now = Date.now()
    hits += 1
    if (now - last < MULTI_CLICK_WINDOW_MS) settle()
    else hits = 1
    last = now
  }
  document.addEventListener('click', onClick)
  return () => {
    clearTimeout(timer)
    document.removeEventListener('click', onClick)
  }
}

/**
 * 原版 `Nxe(direction, t)`：横向滑动 > 50px、纵向 < 50px、耗时 ≤ 1s。
 *
 * ```js
 * function Nxe(e, t) {
 *   let n = 0, r = 0, i = 0
 *   const o = (s) => { const l = s.changedTouches[0]; n = Date.now(); r = l.clientX; i = l.clientY }
 *   const a = (s) => {
 *     const l = s.changedTouches[0]
 *     if (Date.now() - n > 1e3 || Math.abs(i - l.clientY) > 50) return
 *     if (e === "left" && l.clientX - r > 50) t(s.changedTouches[0])
 *     if (e === "right" && l.clientX - r < -50) t(s.changedTouches[0])
 *   }
 *   document.addEventListener("touchstart", o, { passive: true })
 *   document.addEventListener("touchend", a)
 * }
 * ```
 *
 * ⚠️ 方向语义与直觉相反（原版即如此，照搬）：`"left"` 判的是
 * `clientX` **增大**（手指向右拖）⇒ 原版把「向右滑」叫 `slide.left`。
 */
function bindSlide(direction: 'left' | 'right', onFire: (point: TouchPointLike) => void): Unbind {
  let startAt = 0
  let startX = 0
  let startY = 0
  const onStart = (event: TouchEvent): void => {
    const touch = event.changedTouches[0]
    if (!touch) return
    startAt = Date.now()
    startX = touch.clientX
    startY = touch.clientY
  }
  const onEnd = (event: TouchEvent): void => {
    const touch = event.changedTouches[0]
    if (!touch) return
    if (Date.now() - startAt > SLIDE_MAX_MS) return
    if (Math.abs(startY - touch.clientY) > SLIDE_MIN_PX) return
    const dx = touch.clientX - startX
    if (direction === 'left' && dx > SLIDE_MIN_PX) onFire(touch)
    if (direction === 'right' && dx < -SLIDE_MIN_PX) onFire(touch)
  }
  document.addEventListener('touchstart', onStart, { passive: true })
  document.addEventListener('touchend', onEnd)
  return () => {
    document.removeEventListener('touchstart', onStart)
    document.removeEventListener('touchend', onEnd)
  }
}

/**
 * 原版 `$8(fingers, t)`：`touchstart` 时触摸点数**恰好**等于设定值，
 * 200ms 后触发（期间无第二次 touchstart）。
 *
 * ```js
 * function $8(e, t) {
 *   let n
 *   const r = (i) => {
 *     clearTimeout(n)
 *     if (i.touches.length === parseInt(e)) n = setTimeout(() => t(i.changedTouches[0]), 200)
 *   }
 *   document.addEventListener("touchstart", r, { passive: true })
 * }
 * ```
 */
function bindFingers(count: number, onFire: (point: TouchPointLike | undefined) => void): Unbind {
  let timer: ReturnType<typeof setTimeout> | undefined
  const onStart = (event: TouchEvent): void => {
    clearTimeout(timer)
    if (event.touches.length !== count) return
    const point = event.changedTouches[0]
    timer = setTimeout(() => onFire(point), FINGER_CONFIRM_MS)
  }
  document.addEventListener('touchstart', onStart, { passive: true })
  return () => {
    clearTimeout(timer)
    document.removeEventListener('touchstart', onStart)
  }
}

/** 一条已生效的触摸绑定：命令 → 拆除函数。 */
export interface TouchBinding {
  command: TouchCommand
  gesture: TouchGesture
  unbind: Unbind
}

/**
 * 按配置把 5 条触摸命令绑成实际手势监听（原版 `Bxe()`）。
 *
 * @param rule     生效的 `generalRule`（含站点规则合并结果）
 * @param onCommand 触发回调：`(command, point?) => void`
 * @param fallbackRule 出厂 `generalRule`（原版 `Ddt()` 的 `e.config.generalRule` 回落）
 * @returns 每条命令的绑定，供卸载时逐个 `unbind()`
 */
export function bindTouchShortcuts(
  rule: TouchShortcutSettings | undefined,
  onCommand: (command: TouchCommand) => void,
  fallbackRule?: TouchShortcutSettings,
): TouchBinding[] {
  const commands: TouchCommand[] = [
    'touchShortcutsToggleTranslatePage',
    'touchShortcutsToggleTranslationMask',
    'touchShortcutsToggleTranslatePageOnlyTranslation',
    'touchShortcutsToggleTranslateTouchElement',
    'touchShortcutsInputTranslate',
  ]
  const bindings: TouchBinding[] = []
  // 原版 `_dt()`：所有命令共用同一个 200ms 节流时间戳。
  let lastFire = 0
  const fire = (command: TouchCommand): void => {
    const now = Date.now()
    if (now - lastFire < 200) return
    lastFire = now
    onCommand(command)
  }
  for (const command of commands) {
    let gesture = resolveTouchGesture(rule, command, fallbackRule)
    // 原版对 `TouchElement` 用的是 `PreferenceKey`（`slide.left` / `slide.right`）
    // 而不是 `touchShortcutsToggleTranslateTouchElement` 本身的取值。
    if (command === 'touchShortcutsToggleTranslateTouchElement') {
      const preferred = rule?.touchShortcutsToggleTranslateTouchElementPreferenceKey
      if (preferred && /^slide\.(?:left|right)$/.test(preferred)) {
        gesture = preferred as TouchGesture
      }
    }
    if (gesture === 'touchShortcutsOff') continue
    const [, param] = gesture.split('.')
    let unbind: Unbind | undefined
    if (gesture.startsWith('multipleClick.')) {
      unbind = bindMultipleClicks(Number(param), () => fire(command))
    } else if (gesture.startsWith('slide.')) {
      const dir = param === 'right' ? 'right' : 'left'
      unbind = bindSlide(dir, () => fire(command))
    } else if (gesture.startsWith('fingers.')) {
      unbind = bindFingers(Number(param), () => fire(command))
    }
    if (unbind) bindings.push({ command, gesture, unbind })
  }
  return bindings
}
