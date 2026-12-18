/**
 * 快捷键字符串的规范化 / 展示格式化 / 键盘事件解析。
 *
 * 对照原版 v1.36.5 商店 CRX 解包（manifest `version=1.36.5`，`options_v2.js`）：
 * - 规范化 `Os()`：展开 `⌥⌘⌃⇧` 符号与 `MacCtrl`、折叠多余 `+`、统一键名别名
 *   （`arrowup`→`Up`、`esc`/`escape`→`Esc`、`return`→`Enter` 等），
 *   修饰键固定顺序 `Ctrl, Command, Alt, Shift`（不在这里去重）；
 * - 冲突比较 `pm()` 与展示格式化 `qo()`：非 macOS 先把 `Command` 归一成 `Ctrl`
 *   并去重；格式化再在 macOS 上把修饰键映射成 `⌥` / `⇧` / `⌃` / `⌘`；
 * - 校验 `q3()`：空串合法；只有修饰键 ⇒ `modifier-only`；必须至少含一个修饰键
 *   （`Ctrl`/`Command`/`Alt`/`Shift` 任一，故 `Shift+A` 合法）、恰好一个普通按键、
 *   修饰键不重复，且普通按键在白名单内（`A-Z`/`0-9`/`F1-F12`/符号/功能键）；
 * - 录制器 `ug()`（原版 `options_v2.js` 字符偏移约 2570488）：`input.value` 是
 *   **展示值**（`qo(value)`），提交给配置的是规范化值；提交失败时输入框保留
 *   尝试值（`g` 状态）直到下一次录制或配置值变化。
 *
 * 本模块是纯函数（不依赖 DOM / chrome），options / content 共用，
 * 保证「设置页存进去的键」与「内容脚本匹配的键」口径一致。
 */

/** 规范化后的修饰键顺序（原版 `Os()` 末尾 `["Ctrl","Command","Alt","Shift"]`）。 */
const MODIFIER_ORDER = ['Ctrl', 'Command', 'Alt', 'Shift'] as const

const MODIFIER_SET = new Set<string>(MODIFIER_ORDER)

/** 原版 `lJe`：小写别名 → 规范修饰键名。 */
const MODIFIER_ALIASES: Record<string, string> = {
  alt: 'Alt',
  option: 'Alt',
  ctrl: 'Ctrl',
  control: 'Ctrl',
  command: 'Command',
  cmd: 'Command',
  meta: 'Command',
  shift: 'Shift',
}

/** 原版 `uJe`：小写别名 → 规范按键名（注意 `Esc`/`Up` 等短名）。 */
const KEY_ALIASES: Record<string, string> = {
  arrowdown: 'Down',
  arrowleft: 'Left',
  arrowright: 'Right',
  arrowup: 'Up',
  backspace: 'Backspace',
  capslock: 'CapsLock',
  del: 'Delete',
  delete: 'Delete',
  down: 'Down',
  end: 'End',
  enter: 'Enter',
  esc: 'Esc',
  escape: 'Esc',
  home: 'Home',
  ins: 'Insert',
  insert: 'Insert',
  left: 'Left',
  pagedown: 'PageDown',
  pageup: 'PageUp',
  return: 'Enter',
  right: 'Right',
  space: 'Space',
  spacebar: 'Space',
  tab: 'Tab',
  up: 'Up',
}

/** 原版 `jbt`：`KeyboardEvent.code` → 规范按键名。 */
const CODE_KEY_ALIASES: Record<string, string> = {
  ArrowDown: 'Down',
  ArrowLeft: 'Left',
  ArrowRight: 'Right',
  ArrowUp: 'Up',
  Backquote: '`',
  Backslash: '\\',
  Backspace: 'Backspace',
  BracketLeft: '[',
  BracketRight: ']',
  CapsLock: 'CapsLock',
  Comma: ',',
  Delete: 'Delete',
  End: 'End',
  Enter: 'Enter',
  Equal: '=',
  Escape: 'Esc',
  Home: 'Home',
  Insert: 'Insert',
  Minus: '-',
  PageDown: 'PageDown',
  PageUp: 'PageUp',
  Period: '.',
  Quote: "'",
  Semicolon: ';',
  Slash: '/',
  Space: 'Space',
  Tab: 'Tab',
}

/** 原版 `Ubt`：允许作为普通按键的功能键名（用于 `q3()` 校验）。 */
const SPECIAL_KEYS = [
  'Backspace',
  'Tab',
  'Enter',
  'Return',
  'CapsLock',
  'Esc',
  'Escape',
  'Space',
  'PageUp',
  'PageDown',
  'End',
  'Home',
  'Left',
  'Up',
  'Right',
  'Down',
  'Insert',
  'Delete',
]

/** 平台判定（原版 `_u()`：`navigator.userAgent` 含 `Mac`）。 */
export function isMacPlatform(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  return ua.indexOf('Mac') !== -1
}

/** 键盘事件 → 旧式键码（原版 `S3` 兼容口径；单测/无 DOM 环境也安全）。 */
export function eventKeyCode(event: { keyCode?: number; key?: string; which?: number }): number {
  if (typeof event.keyCode === 'number' && event.keyCode > 0) return event.keyCode
  const key = event.key
  if (key === 'Control') return 17
  if (key === 'Alt') return 18
  if (key === 'Shift') return 16
  if (key === 'Meta' || key === 'OS') return 91
  return event.which ?? 0
}

/**
 * 规范化按键串（原版 `Os()`）。
 *
 * 例：`shift+alt+t` → `Alt+Shift+T`；`Option+W` → `Alt+W`；
 * `⌥+⇧+T` → `Alt+Shift+T`；`arrowup` → `Up`；`escape` → `Esc`。
 * 无法识别的 token 原样保留（交由 `shortcutError()` 判定无效）；
 * 重复修饰键保留（与 `Os()` 一致，由 `shortcutError()` 判为 `invalid`）。
 */
export function normalizeShortcut(raw: string): string {
  if (!raw) return ''
  const tokens = raw
    .trim()
    .replace(/MacCtrl/gi, 'Ctrl')
    .replace(/⌥/g, 'Alt+')
    .replace(/⌘/g, 'Command+')
    .replace(/⌃/g, 'Ctrl+')
    .replace(/⇧/g, 'Shift+')
    .replace(/\s*\+\s*/g, '+')
    .replace(/\+{2,}/g, '+')
    .replace(/^\+|\+$/g, '')
    .split('+')
    .map((token) => {
      const lower = token.toLowerCase()
      const modifier = MODIFIER_ALIASES[lower]
      if (modifier) return modifier
      const alias = KEY_ALIASES[lower]
      if (alias) return alias
      return token.length === 1 ? token.toUpperCase() : token
    })
  const ordered = MODIFIER_ORDER.flatMap((mod) => tokens.filter((token) => token === mod))
  const keys = tokens.filter((token) => !MODIFIER_SET.has(token))
  return [...ordered, ...keys].join('+')
}

/**
 * 冲突比较口径（原版 `pm()`）：非 macOS 把 `Command` 归一成 `Ctrl` 并去重，
 * macOS 只做规范化。
 */
export function shortcutCompareKey(raw: string, mac: boolean = isMacPlatform()): string {
  const canonical = normalizeShortcut(raw)
  if (!canonical || mac) return canonical
  const parts = canonical.split('+').map((part) => (part === 'Command' ? 'Ctrl' : part))
  return [...new Set(parts)].join('+')
}

/**
 * 展示格式化（原版 `qo()`）：先按冲突口径归一（非 macOS 去重 + `Command`→`Ctrl`），
 * macOS 再把修饰键换成符号（`⌥+⇧+T`），其余平台保持 `Alt+Shift+T` 形式。
 */
export function formatShortcut(raw: string, mac: boolean = isMacPlatform()): string {
  const canonical = shortcutCompareKey(raw, mac)
  if (!canonical) return ''
  if (!mac) return canonical
  const symbols: Record<string, string> = {
    Ctrl: '⌃',
    Command: '⌘',
    Alt: '⌥',
    Shift: '⇧',
  }
  return canonical
    .split('+')
    .map((part) => symbols[part] ?? part)
    .join('+')
}

/** 校验结果：`modifier-only` = 只有修饰键；`invalid` = 不合法；`null` = 通过。 */
export type ShortcutError = 'modifier-only' | 'invalid' | null

/** 原版 `zbt()`：普通按键是否在允许集合内。 */
function isAllowedShortcutKey(key: string): boolean {
  if (/^[A-Z0-9]$/.test(key)) return true
  if (/^F(?:[1-9]|1[0-2])$/i.test(key)) return true
  if (/^[,./;'[\]\\`=-]$/.test(key)) return true
  return SPECIAL_KEYS.some((name) => name.toLowerCase() === key.toLowerCase())
}

/**
 * 校验快捷键（原版 `q3()`）：
 * - 空串 ⇒ 合法（清空）；
 * - 只有修饰键 ⇒ `modifier-only`（「快捷键需要包含一个普通按键」）；
 * - 至少含一个修饰键（`Ctrl`/`Command`/`Alt`/`Shift`）、恰好一个普通按键、
 *   修饰键不重复且普通按键在白名单内，否则 ⇒ `invalid`。
 */
export function shortcutError(raw: string): ShortcutError {
  const canonical = normalizeShortcut(raw)
  if (!canonical) return null
  const parts = canonical.split('+')
  const modifiers = parts.filter((part) => MODIFIER_SET.has(part))
  const keys = parts.filter((part) => !MODIFIER_SET.has(part))
  if (keys.length === 0) return 'modifier-only'
  if (
    modifiers.length === 0 ||
    keys.length !== 1 ||
    new Set(modifiers).size !== modifiers.length ||
    !isAllowedShortcutKey(keys[0] ?? '')
  ) {
    return 'invalid'
  }
  return null
}

/** 键盘事件 → 规范化按键串的结果。 */
export interface ShortcutCaptureResult {
  /** `ignored` = 不处理；`modifier-only` = 仅按住修饰键；`complete` = 完整组合。 */
  kind: 'ignored' | 'modifier-only' | 'complete'
  /** 规范化后的按键串（`modifier-only` 时只有修饰键）。 */
  value: string
}

/** 键盘事件的最小形状（worker / 单测类型环境没有 DOM `KeyboardEvent`）。 */
export interface ShortcutKeyboardEventLike {
  ctrlKey: boolean
  altKey: boolean
  shiftKey: boolean
  metaKey: boolean
  key: string
  code: string
  repeat?: boolean
  isComposing?: boolean
}

/** 原版 `dAe()`：把键盘事件转成规范按键 token（未知键回退 `Os(e.key)`）。 */
function keyTokenFromEvent(event: Pick<ShortcutKeyboardEventLike, 'code' | 'key'>): string {
  const code = event.code || ''
  if (/^Key[A-Z]$/.test(code)) return code.slice(3)
  if (/^Digit[0-9]$/.test(code)) return code.slice(5)
  if (/^F(?:[1-9]|1[0-2])$/.test(code)) return code
  const mapped = CODE_KEY_ALIASES[code]
  if (mapped) return mapped
  return normalizeShortcut(event.key || '')
}

/**
 * 把真实键盘事件转成规范化快捷键（录制器与内容脚本共用，原版 `lAe()`）。
 *
 * - `repeat` / `isComposing` / `AltGraph` / 非 macOS 的 `metaKey` ⇒ `ignored`；
 * - 只按修饰键（或没有可识别普通按键）⇒ `modifier-only` + 修饰键串（用于回显）；
 * - 其余 ⇒ `complete` + 规范化组合串。
 */
export function shortcutFromKeyboardEvent(
  event: ShortcutKeyboardEventLike,
  mac: boolean = isMacPlatform(),
): ShortcutCaptureResult {
  if (event.repeat || event.isComposing || event.key === 'AltGraph') {
    return { kind: 'ignored', value: '' }
  }
  if (event.metaKey && !mac) {
    return { kind: 'ignored', value: '' }
  }
  const modifiers: string[] = []
  if (event.ctrlKey) modifiers.push('Ctrl')
  if (event.metaKey) modifiers.push('Command')
  if (event.altKey) modifiers.push('Alt')
  if (event.shiftKey) modifiers.push('Shift')

  const key = keyTokenFromEvent(event)
  // 原版白名单只到 F12；F13+ 若继续录成 `Ctrl+F13` 会落入校验 invalid，直接忽略该事件。
  if (/^F\d+$/i.test(key) && !/^F(?:[1-9]|1[0-2])$/.test(key.toUpperCase())) {
    return { kind: 'ignored', value: '' }
  }
  if (!key || MODIFIER_SET.has(key)) {
    return { kind: 'modifier-only', value: normalizeShortcut(modifiers.join('+')) }
  }
  return {
    kind: 'complete',
    value: normalizeShortcut([...modifiers, key].join('+')),
  }
}
