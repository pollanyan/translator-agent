/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * 译文主题的「可自定义变量」描述符表。
 *
 * 证据：原版 v1.34.4
 * - `recovery-v1.34.4-unpack/wakaru-unpack/options/entry.js:37714` `VNe(e)`：
 *   公共 5 个变量 —— `textColor`(color) / `zoom`(number, 100) /
 *   `spacingScale`(number, 1, min 0.5, max 10, step 0.1) /
 *   `weight`(number, 400) / `italics`(boolean, false)。
 * - `recovery-v1.34.4-unpack/wakaru-unpack/options/de.js:327` `m1`：
 *   每个主题**额外**的变量（borderColor / backgroundColor / backgroundOpacity /
 *   borderRadius / opacity），`VNe()` 里先 `concat(m1[theme])` 再追加公共 5 项。
 * - 取值顺序（`options/entry.js:36680`）：
 *   `pattern[name] || oX('theme-<主题>-<name>') || descriptor.default || undefined`，
 *   其中 `oX()`（`options/entry.js:29696`）从内置主题 CSS（`:root` 的
 *   `--immersive-translate-theme-<主题>-<属性>`）里取默认值。
 *
 * 本模块是**唯一事实来源**：`src/content/style-inject.ts` 的主题变量表
 * （原版 `m1`）也从这里取，避免两处漂移。
 */

/** 变量编辑器的字段类型（与原版 `field.type` 一致）。 */
export type ThemeVariableType = 'color' | 'number' | 'boolean'

/** 单个可自定义变量的描述符（原版 `VNe()` / `m1[]` 里的元素）。 */
export interface ThemeVariableDescriptor {
  /** 变量名（原版 `name`），同时是 CSS 变量 `--…-theme-<主题>-<name>` 的后缀。 */
  name: string
  /** 字段类型（原版 `type`）。 */
  type: ThemeVariableType
  /** 原版 `required`（出厂全 false）。 */
  required?: boolean
  /** 原版 `default`（无默认值时缺省）。 */
  default?: number | string | boolean
  /** 数字字段的下限（原版 `min`）。 */
  min?: number
  /** 数字字段的上限（原版 `max`）。 */
  max?: number
  /** 数字字段的步进（原版 `step`）。 */
  step?: number
}

/**
 * 公共 5 个变量（原版 `VNe()` 末尾 `t.push(...)` 的 5 项，顺序照抄）。
 */
export const THEME_COMMON_VARIABLES: readonly ThemeVariableDescriptor[] = Object.freeze([
  { name: 'textColor', type: 'color', required: false },
  { name: 'zoom', type: 'number', default: 100, required: false },
  {
    name: 'spacingScale',
    type: 'number',
    default: 1,
    min: 0.5,
    max: 10,
    step: 0.1,
    required: false,
  },
  { name: 'weight', type: 'number', default: 400, required: false },
  { name: 'italics', type: 'boolean', default: false, required: false },
])

/**
 * 每个主题**额外**的变量（原版 `m1`，`options/de.js:327`）。
 *
 * ⚠️ `borderRadius` 的默认值在原版里是**字符串** `"0"`（不是数字），
 * 这里照抄（`dashedBorder` / `solidBorder` 两个主题）。
 */
export const THEME_EXTRA_VARIABLES: Readonly<Record<string, readonly ThemeVariableDescriptor[]>> =
  Object.freeze({
    underline: [{ name: 'borderColor', required: false, type: 'color' }],
    nativeUnderline: [{ name: 'borderColor', required: false, type: 'color' }],
    nativeDashed: [{ name: 'borderColor', required: false, type: 'color' }],
    nativeDotted: [{ name: 'borderColor', required: false, type: 'color' }],
    dotted: [{ name: 'borderColor', required: false, type: 'color' }],
    dividingLine: [{ name: 'borderColor', required: false, type: 'color' }],
    highlight: [{ name: 'backgroundColor', required: false, type: 'color' }],
    marker: [{ name: 'backgroundColor', required: false, type: 'color' }],
    dashed: [{ name: 'borderColor', required: false, type: 'color' }],
    blockquote: [{ name: 'borderColor', required: false, type: 'color' }],
    thinDashed: [{ name: 'borderColor', required: false, type: 'color' }],
    dashedBorder: [
      { name: 'borderRadius', required: false, type: 'number', default: '0' },
      { name: 'borderColor', required: false, type: 'color' },
    ],
    solidBorder: [
      { name: 'borderRadius', required: false, type: 'number', default: '0' },
      { name: 'borderColor', required: false, type: 'color' },
    ],
    marker2: [{ name: 'backgroundColor', required: false, type: 'color' }],
    wavy: [{ name: 'borderColor', required: false, type: 'color' }],
    opacity: [{ name: 'opacity', required: false, type: 'number', default: 10 }],
    background: [
      { name: 'backgroundColor', required: false, type: 'color' },
      { name: 'backgroundOpacity', required: false, type: 'number', default: 12 },
    ],
  })

/**
 * 主题 → 该主题**额外**变量名列表（原版 `m1` 的值域）。
 *
 * `src/content/style-inject.ts` 的主题 CSS 生成（原版 `W$()`）只消费这一层 ——
 * 公共 5 项在原版里是单独分支处理的（`textColor` / `zoom` / `weight` / `italics`）。
 */
export const THEME_OPTION_NAMES: Readonly<Record<string, readonly string[]>> = Object.freeze(
  Object.fromEntries(
    Object.entries(THEME_EXTRA_VARIABLES).map(([theme, vars]) => [
      theme,
      Object.freeze(vars.map((v) => v.name)),
    ]),
  ),
)

/**
 * 某主题的完整变量描述符列表（原版 `VNe(theme)`：先主题额外项，后公共 5 项）。
 */
export function themeVariables(theme: string): ThemeVariableDescriptor[] {
  return [...(THEME_EXTRA_VARIABLES[theme] ?? []), ...THEME_COMMON_VARIABLES]
}

/**
 * 原版 `Fb()`：把 `spacingScale` 规整成数字，非法/缺省回落 1。
 * （`options/entry.js:36681`：`T.name === "spacingScale" ? Fb(w) ?? 1 : w`）
 */
export function normalizeSpacingScale(value: unknown): number {
  const parsed = typeof value === 'number' ? value : Number.parseFloat(String(value ?? ''))
  return Number.isFinite(parsed) ? parsed : 1
}
