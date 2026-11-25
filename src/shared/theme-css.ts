/**
 * 译文主题 CSS 生成（共享层）。
 *
 * 原版证据（v1.34.4）：
 * - `T9(e, t, n, selectTranslationFont)`（`content_main/entry.js:15914`）
 *   → `wGe()`（15923）→ `$ue()`（15944）：按 `translationThemePatterns` 的
 *   属性名生成 CSS 变量与主题规则，并注入译文字体行。
 * - `brandId = "immersive-translate"`（`content_main/Se.js:201` `V`）= 本项目
 *   `CLASS_PREFIX`。
 * - options 页的同一套生成器：`rh(e, t, n, selectTranslationFont, i)`
 *   （`options/entry.js:29017`）→ `G7e()`（29024）→ `W$()`（29047）。
 *
 * ⚠️ 本模块**只做字符串生成**（无 DOM 依赖），因此内容脚本与设置页共用同一份
 * 实现 —— 设置页的「自定义颜色和大小」实时预览与页面上的实际译文样式
 * 必须完全一致（原版就是同一个 `$ue()` / `W$()`）。
 */

import { CLASS_PREFIX } from './constants.ts'
import { THEME_OPTION_NAMES } from './theme-variables.ts'

/** `#rrggbb` → r/g/b（原版 `Fee()`，`content_main/mK_2.js:11853`）。 */
function parseHexColor(value: string): { r: number; g: number; b: number } {
  const t = value.replace('#', '')
  return {
    r: parseInt(t.substring(0, 2), 16),
    g: parseInt(t.substring(2, 4), 16),
    b: parseInt(t.substring(4, 6), 16),
  }
}

/** 原版 `fN()`：把通道值夹到 0–255 并取整。 */
function clampChannel(value: number): number {
  return Math.min(255, Math.max(0, Math.round(value)))
}

/** 原版 `Kue()`：`#rrggbb` → rgb 对象；非法格式返回 null。 */
export function parseRgbStrict(value: string): { r: number; g: number; b: number } | null {
  if (!value) return null
  const m = value.trim().match(/^#([0-9a-fA-F]{6})$/)
  if (!m) return null
  const hex = m[1]
  const r = parseInt(hex.slice(0, 2), 16)
  const g = parseInt(hex.slice(2, 4), 16)
  const b = parseInt(hex.slice(4, 6), 16)
  if ([r, g, b].some((v) => Number.isNaN(v))) return null
  return { r, g, b }
}

/** 原版 `CGe()`：rgb → `#rrggbb`。 */
function rgbToHex(color: { r: number; g: number; b: number }): string {
  const r = clampChannel(color.r).toString(16).padStart(2, '0')
  const g = clampChannel(color.g).toString(16).padStart(2, '0')
  const b = clampChannel(color.b).toString(16).padStart(2, '0')
  return `#${r}${g}${b}`
}

/** 原版 `hN()`：sRGB 通道 → 线性化。 */
function linearizeChannel(value: number): number {
  const t = value / 255
  if (t <= 0.04045) return t / 12.92
  return ((t + 0.055) / 1.055) ** 2.4
}

/** 原版 `Jue()`：相对亮度。 */
function relativeLuminance(color: { r: number; g: number; b: number }): number {
  const r = linearizeChannel(color.r)
  const g = linearizeChannel(color.g)
  const b = linearizeChannel(color.b)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** 原版 `yN()`：两色对比度比值。 */
function contrastRatio(
  a: { r: number; g: number; b: number },
  b: { r: number; g: number; b: number },
): number {
  const l1 = relativeLuminance(a)
  const l2 = relativeLuminance(b)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}

/** 原版 `Zue()`：按比例向目标色混色。 */
function mixColors(
  from: { r: number; g: number; b: number },
  to: { r: number; g: number; b: number },
  ratio: number,
): { r: number; g: number; b: number } {
  const r = Math.min(1, Math.max(0, ratio))
  return {
    r: from.r + (to.r - from.r) * r,
    g: from.g + (to.g - from.g) * r,
    b: from.b + (to.b - from.b) * r,
  }
}

/** 深色页面的假定背景色（原版 `SGe = "#222222"`）。 */
const ASSUMED_BACKGROUND = '#222222'

/**
 * 深色页面的文字色对比度修正（原版 `Xue()`，`content_main/entry.js:15885`）。
 *
 * 与假定背景（`#222222`）的对比度不足 `minContrastRatio` 时，向白色方向
 * 二分求满足比例的最小混色；仍不达标则回退 `#ffffff`。
 */
export function ensureContrast(
  color: string,
  options: { assumedBackground?: string; minContrastRatio?: number } = {},
): string {
  const foreground = parseRgbStrict(color)
  const background = parseRgbStrict(options.assumedBackground ?? ASSUMED_BACKGROUND)
  const minRatio = options.minContrastRatio ?? 4.5
  if (!foreground || !background) return color
  if (contrastRatio(foreground, background) >= minRatio) return color

  const white = { r: 255, g: 255, b: 255 }
  let low = 0
  let high = 1
  for (let i = 0; i < 24; i++) {
    const mid = (low + high) / 2
    const candidate = mixColors(foreground, white, mid)
    if (contrastRatio(candidate, background) >= minRatio) {
      high = mid
    } else {
      low = mid
    }
  }
  const result = mixColors(foreground, white, high)
  if (contrastRatio(result, background) < minRatio) return '#ffffff'
  return rgbToHex(result)
}

interface ThemeCssParts {
  variableCss: string
  otherCss: string
}

/**
 * 单主题 CSS 生成（原版 `$ue()`，`content_main/entry.js:15944-16016`）。
 *
 * `withWrapper` = 原版第 5 参 `i`：textColor 规则的选择器是否带上
 * `…-target-wrapper`。
 *
 * ⚠️ 判定口径逐字对齐原版：
 * - 变量值用 **truthy** 判定（`n[name]` 为真才生成，值为 0 / '' 不生成）；
 * - `zoom` / `weight` 也用 truthy 判定（0 不生成规则）；
 * - `textColor` 额外做深色页面对比度修正（`Xue`），修正值与原色不同才
 *   追加 `[data-immersive-translate-page-theme="dark"]` 的两条例外。
 */
function buildThemeParts(
  theme: string,
  pattern: Record<string, unknown> | undefined,
  selectTranslationFont: string,
  withWrapper: boolean,
): ThemeCssParts {
  const names = THEME_OPTION_NAMES[theme] ?? []
  let variableCss = ''
  for (const name of names) {
    const raw = pattern?.[name]
    if (!raw) continue
    let value = String(raw)
    if (name === 'borderRadius') value += 'px'
    variableCss += `--${CLASS_PREFIX}-theme-${theme}-${name}: ${value};\n`
    if (
      (theme === 'marker' || theme === 'background') &&
      name === 'backgroundColor' &&
      typeof raw === 'string'
    ) {
      const { r, g, b } = parseHexColor(value)
      variableCss += `--${CLASS_PREFIX}-theme-${theme}-${name}-rgb: ${r}, ${g}, ${b};\n`
    }
  }
  // 原版把译文字体行**追加进 variableCss**（`wGe` 会整体包进 `:root`）。
  const font = selectTranslationFont || 'inherit'
  variableCss += `\n.${CLASS_PREFIX}-target-inner { font-family: ${font}; }\n`

  let otherCss = ''
  const textColor = pattern?.textColor
  if (textColor) {
    const u = String(textColor)
    const c = `.${CLASS_PREFIX}-target-translation-theme-${theme}-inner`
    const g = (f: string) => {
      const h = [
        `${f} ${c}`,
        `${f} .${CLASS_PREFIX}-target-translation-theme-${theme}.${CLASS_PREFIX}-target-inner`,
      ]
      if (withWrapper) h.push(`${f} .${CLASS_PREFIX}-target-wrapper`)
      return h.join(',')
    }
    const m = g('[imt-state="translation"]')
    const corrected = ensureContrast(u, { minContrastRatio: 4.5 })
    otherCss += `\n[imt-state="dual"] ${c}{color: ${u};}\n`
    otherCss += `\n${m}{color: ${u};}\n`
    if (corrected.toLowerCase() !== u.toLowerCase()) {
      const dark = '[data-immersive-translate-page-theme="dark"]'
      otherCss += `\n${dark}[imt-state="dual"] ${c}{color: ${corrected};}\n`
      otherCss += `\n${g(`${dark}[imt-state="translation"]`)}{color: ${corrected};}\n`
    }
  }
  if (pattern?.zoom) {
    otherCss += `\n[imt-state="dual"] .${CLASS_PREFIX}-target-translation-theme-${theme}-inner{font-size: max(13px, ${pattern.zoom}%);}\n`
  }
  if (pattern?.weight) {
    otherCss += `\n.${CLASS_PREFIX}-target-translation-theme-${theme}-inner{font-weight: ${pattern.weight};}\n`
  }
  if (pattern?.italics) {
    otherCss += `\n[imt-state="dual"] .${CLASS_PREFIX}-target-translation-theme-${theme}-inner{font-style: italic;}\n`
  }
  return { variableCss, otherCss }
}

/**
 * 主题 CSS 生成（原版 `T9()` + `wGe()`，`content_main/entry.js:15914-15942`；
 * options 页同构版本 = `G7e()`，`options/entry.js:29024`）。
 *
 * 主主题（`withWrapper=true`）+ `background` 主题并行生成：变量合并进同一个
 * `:root` 块，otherCss 依次追加。出厂 `translationThemePatterns={}` 时
 * 只产出译文字体行（与原版一致）。
 */
export function buildThemeCss(
  theme: string,
  themePatterns: Record<string, Record<string, unknown>> | undefined,
  selectTranslationFont: string,
): string {
  const n = themePatterns ?? {}
  const main = buildThemeParts(theme, n[theme], selectTranslationFont, true)
  const bg = buildThemeParts('background', n.background, selectTranslationFont, false)
  let s = ''
  if (main.variableCss || bg.variableCss) {
    s = `:root {\n${main.variableCss}\n${bg.variableCss}}\n`
  }
  if (main.otherCss) s += main.otherCss
  if (bg.otherCss) s += bg.otherCss
  return s
}

/**
 * 从**内置样式源码文本**里取主题变量的默认值。
 *
 * 原版 `oX(e, t)`（`options-entry-auto/entry.js:29694-29709`）：
 *
 * ```js
 * function oX(e, t) {
 *     let n = t;
 *     if (!n) { n = dn()["inject.css"] || ""; }
 *     let i = `${`--${H}-${e}`}: (.+?);`;
 *     let o = new RegExp(i);
 *     let a = n.match(o);
 *     if (a) { return a[1]; }
 *     return "";
 * }
 * ```
 *
 * `H` = `immersive-translate-theme`，`e` = `theme-<主题>-<属性>`。
 * ⚠️ 原版读的是**源码文本**（不是 computed style）——设置页的预览 CSS 会把
 * 用户值写回同名变量，若读 computed style 会形成「取值自反馈」的环
 * （用户值被当成默认值 ⇒ 「恢复为默认颜色」清不掉）。
 */
export function themeCssDefaultFromText(cssText: string, theme: string, name: string): string {
  if (!cssText) return ''
  const pattern = new RegExp(`--immersive-translate-theme-${theme}-${name}: (.+?);`)
  const matched = cssText.match(pattern)
  return matched ? matched[1].trim() : ''
}
