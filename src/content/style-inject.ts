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
import { buildThemeCss } from '../shared/theme-css.ts'
import { defaultInjectCss } from '../shared/default-inject-css.ts'
// 主题 CSS 生成与对比度修正已下沉到 shared（设置页的「自定义颜色和大小」预览复用同一实现）。
export { buildThemeCss, ensureContrast } from '../shared/theme-css.ts'
import type { GlobalAttributeTable } from './exclude-regexps.ts'

/** 选择器 → cssText（原版 `generalRule.globalStyles`）。 */
export type GlobalStyleTable = Record<string, string>

/**
 * 层 ① 内置样式的占位符已下沉到 `src/shared/default-inject-css.ts`
 * （设置页也要读同一段 CSS 文本，见原版 `oX()`）。
 */
export { defaultInjectCss } from '../shared/default-inject-css.ts'

/** 原版 `Xn()`：注入一段 CSS。 */
export function injectCss(
  root: Document | ShadowRoot | Element | null | undefined,
  css: string,
  dataId?: string,
): void {
  try {
    // ⚠️ `ShadowRoot` 是**浏览器全局**；在 jsdom 未装该构造器、
    // 或不支持 Shadow DOM 的环境里直接 `instanceof` 会抛 `ReferenceError`
    // （实测 `tests/entry/content-entry-branches3.test.ts` 整组失败）。
    // 改用鸭子判据：影子根有 `host` 且 `nodeType === DOCUMENT_FRAGMENT_NODE(11)`。
    const shadow = ((): ShadowRoot | null => {
      if (!root) return null
      if (typeof ShadowRoot !== 'undefined') {
        return root instanceof ShadowRoot ? root : null
      }
      // 无该构造器时用鸭子判据：DOCUMENT_FRAGMENT_NODE(11) + 有 `host`。
      return (root as ShadowRoot).nodeType === 11 ? (root as ShadowRoot) : null
    })()
    if (shadow) {
      // 原版 ShadowRoot 分支：appendChild、不带 data-id、不去重。
      shadow.appendChild(document.createElement('style')).textContent = css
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
    // 非法选择器（站点规则可能带扩展语法）⇒ 跳过该条，不抛给调用方。
    // 与 `matchesAnySelector()` 同口径；原版把整块包在 `try {} catch {}` 里
    // （`Eh()`：`try { let c = document.createTreeWalker(...) } catch {}`），
    // 一条非法规则不该让整页样式注入失败。
    let matched = false
    try {
      matched = element.matches(key)
    } catch {
      matched = false
    }
    if (!matched) continue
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
  const key = keys.find((k) => {
    try {
      return element.matches(k)
    } catch {
      // 非法选择器 ⇒ 该条不命中（同上，一条坏规则不该让整块属性注入失败）。
      return false
    }
  })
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
