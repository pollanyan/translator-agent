/**
 * CSS 注入与全局样式 / 属性链路（原版 `$h()` 注入编排 + `Xn()` 注入原语 +
 * `T9()` 主题 CSS + `E9()` / `Q3()` / `Sce()` 样式属性施加器）。
 *
 * 逆向证据（本机 v1.34.4 `content_main/`）：
 *
 * - `Xn(e, t, n)`（mK_2.js:11726-11753）：向 `e.head` 追加 `<style>`；
 *   带 `n` 时先移除**整个文档里**同 `data-id` 的旧节点再追加（幂等替换）；
 *   `ShadowRoot` 走无 data-id 的 `appendChild` 分支（**不去重**，与原版一致）；
 *   无 head 的元素兜底新建 `<head>`；异常与空 root 只告警不抛。
 * - `$h(e, t)`（entry.js:16027-16052）：注入总入口，三层顺序固定：
 *   ① 内置样式 `getEnv()["inject.css"]`（id = `${brandId}-default-injected-css`）
 *   → ② `T9()` 主题 CSS（id = `${brandId}-user-custom-style`）
 *   → ③ `t.rule.injectedCss` + `t.rule.additionalInjectedCss` 拼串
 *   （id = `${brandId}-dynamic-injected-css`，仅在拼串非空时注入）。
 *   第 ③ 层拼接口径：数组 `join("\n")`、字符串原样；追加项前置 `"\n"`。
 * - `T9(e, t, n, selectTranslationFont)`（entry.js:15914）→
 *   `wGe()`（15923）→ `$ue()`（15944）：按 `translationThemePatterns` 的
 *   属性名生成 CSS 变量与主题规则，并注入译文字体行。
 *   `brandId = "immersive-translate"`（Se.js:201 `V`）= 本项目 `CLASS_PREFIX`。
 * - `E9(e, globalStyles)`（entry.js:16817-16837）：取键顺序**第一条**
 *   `e.matches(key)` 的 cssText，`e.style.cssText = 原有 + 新值`（原版
 *   `a + o`：先整理原有的结尾分号，再把新值**追加在后**，同属性后者生效）。
 * - `Q3(e, globalAttributes)`（entry.js:16862-16890）：键顺序**第一条**命中后
 *   逐属性写入；值为 `null` → `removeAttribute`；与现值相同则跳过。
 *   两处调用点（entry.js:17274-17278 扫描主循环、17343 过滤器短路分支）。
 * - `Sce(body, initialGlobalAttributes)`（entry.js:16838-16866）：初始化批处理
 *   —— 对每个键 `querySelectorAll` 取**全部**元素逐属性写入（无 selectAll
 *   分支、无侧栏豁免；那是 `Cce` 的事，见 exclude-regexps.ts）。
 *   调用点：`initPage`（entry.js:110615）`if (e.rule.initialGlobalAttributes)`。
 * - `Xue(e, {minContrastRatio})`（entry.js:15885）：深色页面上的文字色对比度
 *   修正 —— 颜色与假定背景（默认 `#222222`）对比度 < 4.5 时，向白色方向
 *   二分求最小满足比例的混色；仍不达标则回退 `#ffffff`。
 *
 * ⚠️ 内置样式（层 ①）的真身是**原插件构建产物 inject.css**（T.js 的
 * `"inject.css"` 键，18458 字符），与 `generalRule.injectedCss` 的 9 条出厂
 * 规则（层 ③）是**两层不同的通道**：原版两层同时注入，出厂规则并不在
 * inject.css 里（已逐条核对：规则 2/3/5/7/8/9 在 T.js 中不存在）。
 * ⚠️ inject.css 属第三方构建产物，按 SPEC §A.5 **不入库、不再分发** ⇒
 * 层 ① 由本项目 `src/styles/inject.css`（行为重写版）承担，
 * **由构建期内联进 content.js、运行时注入页面**（原版是运行时注入）。
 */

import { CLASS_PREFIX } from '../shared/constants.ts'
import type { GlobalAttributeTable } from './exclude-regexps.ts'

/** 选择器 → cssText（原版 `generalRule.globalStyles`）。 */
export type GlobalStyleTable = Record<string, string>

/**
 * 层 ① 内置样式的占位符。
 *
 * 构建期由 `scripts/build.mjs` 用 esbuild `define` 替换成
 * `src/styles/inject.css` 的**文本内容**（原版是 `getEnv()["inject.css"]`
 * 的构建期内联，语义一致）。单测 / 未构建环境下为 `undefined` ⇒ 空串。
 */
declare const __DEFAULT_INJECT_CSS__: string | undefined

/** 层 ① 内置样式文本（构建期内联）。 */
export function defaultInjectCss(): string {
  return typeof __DEFAULT_INJECT_CSS__ === 'string' ? __DEFAULT_INJECT_CSS__ : ''
}

/** 原版 `Xn()`：注入一段 CSS。 */
export function injectCss(
  root: Document | ShadowRoot | Element | null | undefined,
  css: string,
  dataId?: string,
): void {
  try {
    if (root instanceof ShadowRoot) {
      // 原版 ShadowRoot 分支：appendChild、不带 data-id、不去重。
      root.appendChild(document.createElement('style')).textContent = css
      return
    }
    // 原版判据是 `e?.head?.appendChild`（函数引用恒真 ⇒ 实质是「有没有 head」）。
    if (root && (root as Document).head) {
      const doc = root as Document
      const style = doc.createElement('style')
      if (dataId) {
        // 原版在**整个文档**范围查同 data-id 旧节点（不限 head）。
        const old = doc.querySelector(`style[data-id="${dataId}"]`)
        if (old) old.remove()
        style.dataset.id = dataId
      }
      style.textContent = css
      doc.head.appendChild(style)
    } else if (root) {
      // 无 head 的元素兜底：新建 head 再挂 style。
      const head = document.createElement('head')
      const style = document.createElement('style')
      style.textContent = css
      head.appendChild(style)
      ;(root as Element).appendChild?.(head)
    } else {
      console.warn('[style-inject] injectCSS failed, rootDocument does not have head node', root)
    }
  } catch (error) {
    console.warn('[style-inject] injectCSS failed', error, root)
  }
}

/**
 * 拼接动态注入 CSS（原版 `$h()` 第 ③ 层的字符串装配）。
 *
 * 数组 `join("\n")`、字符串原样；`additionalInjectedCss` 非空时前置 `"\n"`。
 * 双方都为空 ⇒ 返回空串 ⇒ 不注入（原版 `if (s)`）。
 */
export function buildDynamicInjectedCss(
  injectedCss: string | readonly string[] | undefined,
  additionalInjectedCss: string | readonly string[] | undefined,
): string {
  let s = ''
  if (injectedCss || additionalInjectedCss) {
    if (Array.isArray(injectedCss) && injectedCss.length > 0) {
      s += (injectedCss as readonly string[]).join('\n')
    } else if (injectedCss) {
      s += injectedCss as string
    }
    if (Array.isArray(additionalInjectedCss) && additionalInjectedCss.length > 0) {
      s += '\n' + (additionalInjectedCss as readonly string[]).join('\n')
    } else if (additionalInjectedCss) {
      s += '\n' + (additionalInjectedCss as string)
    }
  }
  return s
}

/**
 * 主题可定制属性名表（原版 Se.js `i7` = `themeOptions`）。
 *
 * 原表每项是 `{name, required, type}`（options 页 UI 元数据），
 * `$ue()` 消费的只有 `name`，这里只复刻被消费的部分。
 * 共 17 个主题、20 个属性名 —— 逐字对齐原版表。
 */
const THEME_OPTIONS: Record<string, readonly string[]> = {
  underline: ['borderColor'],
  nativeUnderline: ['borderColor'],
  nativeDashed: ['borderColor'],
  nativeDotted: ['borderColor'],
  dotted: ['borderColor'],
  dividingLine: ['borderColor'],
  highlight: ['backgroundColor'],
  marker: ['backgroundColor'],
  dashed: ['borderColor'],
  blockquote: ['borderColor'],
  thinDashed: ['borderColor'],
  dashedBorder: ['borderRadius', 'borderColor'],
  solidBorder: ['borderRadius', 'borderColor'],
  marker2: ['backgroundColor'],
  wavy: ['borderColor'],
  opacity: ['opacity'],
  background: ['backgroundColor', 'backgroundOpacity'],
}

/** `#rrggbb` → r/g/b（原版 `Fee()`，mK_2.js:11853）。 */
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
function parseRgbStrict(value: string): { r: number; g: number; b: number } | null {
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
 * 深色页面的文字色对比度修正（原版 `Xue()`，entry.js:15885）。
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
 * 单主题 CSS 生成（原版 `$ue()`，entry.js:15944-16016）。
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
  const names = THEME_OPTIONS[theme] ?? []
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
 * 主题 CSS 生成（原版 `T9()` + `wGe()`，entry.js:15914-15942）。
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

/** `injectTranslationCss` 的三段 CSS 文本（对应 `$h()` 的三层）。 */
export interface TranslationStyleSources {
  /** 层 ①：内置样式（本项目 = `src/styles/inject.css`，构建期内联）。 */
  defaultCss: string
  /** 层 ②：主题 CSS（`buildThemeCss()` 的输出）。 */
  themeCss: string
  /** 层 ③：动态 CSS（`buildDynamicInjectedCss()` 的输出，可为空）。 */
  dynamicCss: string
}

/**
 * 三层注入编排（原版 `$h()` 的注入部分）。
 *
 * 层 ① 无条件注入；层 ② 仅非空注入（原版 `T9` 的 `if (o)`）；
 * 层 ③ 仅非空注入（原版 `if (s)`）。三个 data-id 与原版一致。
 */
export function injectTranslationCss(
  root: Document | ShadowRoot | Element | null | undefined,
  sources: TranslationStyleSources,
): void {
  injectCss(root, sources.defaultCss, `${CLASS_PREFIX}-default-injected-css`)
  if (sources.themeCss) {
    injectCss(root, sources.themeCss, `${CLASS_PREFIX}-user-custom-style`)
  }
  if (sources.dynamicCss) {
    injectCss(root, sources.dynamicCss, `${CLASS_PREFIX}-dynamic-injected-css`)
  }
}

/**
 * 注入入口（原版 `$h(document, e)`）：从配置装配三段 CSS 再注入。
 *
 * `defaultInjectCss` 为内置样式文本（构建期由 `scripts/build.mjs` 内联；
 * 单测环境缺省为空串）。
 */
export function injectRuleStyles(
  root: Document,
  options: {
    translationTheme: string
    translationThemePatterns?: Record<string, Record<string, unknown>>
    selectTranslationFont: string
    injectedCss?: string | readonly string[]
    additionalInjectedCss?: string | readonly string[]
    defaultInjectCss?: string
  },
): void {
  injectTranslationCss(root, {
    defaultCss: options.defaultInjectCss ?? defaultInjectCss(),
    themeCss: buildThemeCss(
      options.translationTheme,
      options.translationThemePatterns,
      options.selectTranslationFont,
    ),
    dynamicCss: buildDynamicInjectedCss(options.injectedCss, options.additionalInjectedCss),
  })
}

/** 元素是否命中任一选择器（与 exclude-regexps 的 `matchesAnySelector` 同口径）。 */
function matchesAnySelector(element: Element, selectors: readonly string[] | undefined): boolean {
  if (!selectors) return false
  for (const selector of selectors) {
    try {
      if (element.matches(selector)) return true
    } catch {
      // 无效选择器（站点规则可能带扩展语法）→ 跳过
    }
  }
  return false
}

/**
 * 给元素追加全局样式（原版 `E9()`，entry.js:16817-16837）。
 *
 * 键顺序**第一条** `element.matches(key)` 命中的 cssText 追加到
 * `element.style.cssText` **之后**（原版 `e.style.cssText = a + o`：
 * `a` = 原有（整理结尾分号），`o` = 新值；同属性以新值为准）。
 */
export function applyGlobalStyles(
  element: Element,
  globalStyles: GlobalStyleTable | undefined,
): void {
  if (!globalStyles) return
  const keys = Object.keys(globalStyles)
  if (keys.length === 0 || !matchesAnySelector(element, keys)) return
  for (const key of keys) {
    const cssText = globalStyles[key]
    if (!element.matches(key)) continue
    const style = (element as HTMLElement).style
    if (!style) return
    let existing = style.cssText || ''
    if (existing) existing = existing.trim()
    if (existing && !existing.endsWith(';')) existing += ';'
    style.cssText = existing + cssText
    break
  }
}

/**
 * 给元素写全局属性（原版 `Q3()`，entry.js:16862-16890）。
 *
 * 键顺序**第一条** `element.matches(key)` 命中后逐属性写入；
 * 值为 `null` → `removeAttribute`；与现值相同则跳过。
 */
export function applyGlobalAttributes(
  element: Element,
  globalAttributes: GlobalAttributeTable | undefined,
): void {
  if (!globalAttributes) return
  const keys = Object.keys(globalAttributes)
  if (keys.length === 0 || !matchesAnySelector(element, keys)) return
  const key = keys.find((k) => element.matches(k))
  if (!key) return
  const attrs = globalAttributes[key]
  for (const name of Object.keys(attrs)) {
    if (!Object.prototype.hasOwnProperty.call(attrs, name)) continue
    const value = attrs[name]
    if (element.getAttribute(name) !== value) {
      if (value === null || value === undefined) element.removeAttribute(name)
      else element.setAttribute(name, value)
    }
  }
}

/**
 * 初始化批处理写属性（原版 `Sce()`，entry.js:16838-16866）。
 *
 * 对每个键 `querySelectorAll` 取**全部**元素逐属性写入（值相同跳过、
 * `null` 移除）。与 `applyInitialGlobalAttributes`（`Cce`，带 selectAll
 * 与侧栏豁免）是**两个函数**，勿混用。
 */
export function applyBatchGlobalAttributes(
  root: ParentNode,
  table: GlobalAttributeTable | undefined,
): number {
  if (!table) return 0
  let written = 0
  for (const [selector, attrs] of Object.entries(table)) {
    if (!attrs || typeof attrs !== 'object') continue
    let elements: Element[]
    try {
      elements = Array.from(root.querySelectorAll(selector))
    } catch {
      // 选择器非法 → 整条跳过
      continue
    }
    for (const element of elements) {
      for (const name of Object.keys(attrs)) {
        const value = attrs[name]
        if (element.getAttribute(name) !== value) {
          if (value === null || value === undefined) element.removeAttribute(name)
          else element.setAttribute(name, value)
          written += 1
        }
      }
    }
  }
  return written
}
