/**
 * 「切换译文蒙层」的 **DOM 侧**（原版 `eI()` 的 `Translated` 分支）。
 *
 * 原版逐字（`content_main.js` @4539567）：
 *
 * ```js
 * } else if (Ut() === "Translated") {
 *   let n = "mask";
 *   t?.state?.translationTheme === "opacity" && (n = "opacity");
 *   let r = ls().filter(a => a.contentDocument?.body).map(a => a.contentDocument.body);
 *   let i = [t.mainFrame, ...r];
 *   let o = t?.state.translationTheme;
 *   for (let a of i) {
 *     let s = kne(a, Lp, true);                 // 读 dataset.RootTranslationTheme
 *     (o === "mask" || o === "opacity")
 *       ? (s !== "none" ? ei(a, Lp, "none", true) : ei(a, Lp, n, true))
 *       : (s !== "mask" && s !== "opacity" ? ei(a, Lp, n, true) : ei(a, Lp, "none", true));
 *   }
 * }
 * ```
 *
 * ## 关键事实（易踩坑）
 *
 * 1. **写的是 `body`，不是 `documentElement`** —— `t.mainFrame` 就是
 *    `document.body`（`Xn()` 里 `mainFrame: document.body`，可被
 *    `rule.mainFrameSelector` 覆盖）。`ei(e, t, n, true)` 写的是
 *    `e.dataset[t]`，即 **`body.dataset.RootTranslationTheme`**。
 *    ⚠️ 原版 `XPe`（`${q}-root-translation-theme`）这个**属性名常量在 v1.35.4
 *    里没有任何 `setAttribute` 调用点** —— 只有 dataset 键 `Lp` 在用。
 *    ⇒ 我们按 dataset 写（与原版逐字一致），CSS 用后代选择器，
 *    `[data-…-root-translation-theme] .immersive-translate-target-inner`
 *    在 `<body>` 上同样能命中译文元素。
 *
 * 2. **同源 iframe 也要写** —— `ls()` 取全部 iframe，用 `d1()` 过滤出
 *    **同源且有 body** 的（`d1()` 逐字见下），再 map 成 body 列表。
 *    ⚠️ `d1()` 不只是「同源」：它还要求 `contentDocument.body` 存在，
 *    并**排除浏览器注入的 iframe**（`contentWindow.document.querySelector(
 *    '[data-id="…"]')` 命中 ⇒ 视为「浏览器注入」⇒ 不算 inline）。
 *    我们复刻**同源 + 有 body** 两条判据（浏览器注入的判定涉及原版内部
 *    注入标记 `U4`，本项目无对应物，且那种 iframe 也没有可写的 body）。
 *
 * 3. **每次写前都重读该 frame 的当前值** —— 所以「开→关→开」能正确交替。
 */
import {
  resolveMaskTargetTheme,
  resolveRootThemeWrite,
  ROOT_TRANSLATION_THEME_ATTR,
  ROOT_TRANSLATION_THEME_DATASET_KEY,
} from './mask-toggle.ts'

/** 一个可写根属性的宿主（`document.body` 或同源 iframe 的 body）。 */
export interface RootThemeHost {
  dataset: Record<string, string | undefined>
}

/**
 * 读某 frame 的当前根主题值（对应原版 `kne(a, Lp, true)`）。
 */
export function readRootTheme(host: RootThemeHost): string | undefined {
  return host.dataset[ROOT_TRANSLATION_THEME_DATASET_KEY]
}

/**
 * 写某 frame 的根主题值（对应原版 `ei(a, Lp, value, true)`）。
 *
 * ⚠️ 原版写的是 **dataset**（`e.dataset[t] = n`），不是 `setAttribute`。
 * 但 dataset 写出来的属性名是 `data-immersive-translate-root-translation-theme`
 * （dataset 键 `RootTranslationTheme` → 小写 + 连字符），与原版 CSS 选择器一致。
 */
export function writeRootTheme(host: RootThemeHost, value: string): void {
  host.dataset[ROOT_TRANSLATION_THEME_DATASET_KEY] = value
}

/**
 * 判断 iframe 是否**同源**（原版 `d1()` 的第一条判据）。
 *
 * 原版逐字：
 * ```js
 * let t = globalThis.location?.href || "about:blank";
 * let n = globalThis.location?.origin || new URL(t).origin;
 * let r = e.getAttribute("src");
 * if (r && r !== "about:blank") {
 *   let l = new URL(r, t);
 *   if (l.origin !== n) return false;        // 跨源 ⇒ 不处理
 * }
 * ```
 *
 * ⚠️ **没有 `src`（或 `src="about:blank"`）的 iframe 不做跨源判定** ——
 * 原版只在「有 src 且不是 about:blank」时才比对 origin。
 */
export function isSameOriginFrame(frame: HTMLIFrameElement, pageUrl?: string): boolean {
  const src = frame.getAttribute('src')
  if (!src || src === 'about:blank') return true
  const base = pageUrl ?? globalThis.location?.href ?? 'about:blank'
  try {
    const resolved = new URL(src, base)
    const baseOrigin = globalThis.location?.origin || new URL(base).origin
    return resolved.origin === baseOrigin
  } catch {
    // 原版：`invalid_src` ⇒ 返回 false
    return false
  }
}

/**
 * 取同源 iframe 的 body 列表（对应原版 `ls()` + `d1()` 过滤 + map）。
 *
 * @param doc 默认 `document`
 * @param pageUrl 判定同源时的基准 URL（默认 `location.href`）
 */
export function collectFrameBodies(doc: Document = document, pageUrl?: string): RootThemeHost[] {
  const bodies: RootThemeHost[] = []
  for (const frame of doc.querySelectorAll('iframe')) {
    if (!isSameOriginFrame(frame, pageUrl)) continue
    const body = frame.contentDocument?.body
    if (body) bodies.push(body)
  }
  return bodies
}

/**
 * 把根主题写到主 frame + 所有同源 iframe（对应原版 `eI()` 的 `Translated` 分支）。
 *
 * @param configuredTheme 当前配置的译文主题（原版 `t.state.translationTheme`）
 * @param doc 默认 `document`
 * @param mainHost 主 frame 的宿主（默认 `document.body`；原版可被
 *   `rule.mainFrameSelector` 覆盖 ⇒ 调用方可传入）
 * @returns 实际写入的宿主数量
 */
export function applyRootThemeToggle(
  configuredTheme: string | undefined,
  doc: Document = document,
  mainHost: RootThemeHost | null = doc.body,
): number {
  const target = resolveMaskTargetTheme(configuredTheme)
  const hosts: RootThemeHost[] = []
  if (mainHost) hosts.push(mainHost)
  hosts.push(...collectFrameBodies(doc))

  let written = 0
  for (const host of hosts) {
    const current = readRootTheme(host)
    const next = resolveRootThemeWrite(configuredTheme, current, target)
    writeRootTheme(host, next)
    written += 1
  }
  return written
}

/**
 * 清除所有 frame 上的根主题属性（用于「还原原文」时收尾）。
 *
 * 原版 `_c()`（还原）里**没有**清除根属性的动作 —— 原版 `eI()` 写的
 * `body.dataset.RootTranslationTheme` 在还原后会**残留**。
 * ⇒ 我们保持与原版一致（不清），但提供这个函数供测试与调试使用；
 * 取消翻译时**不调用**它（避免与原版行为不一致）。
 */
export function clearRootTheme(doc: Document = document): void {
  const hosts: RootThemeHost[] = []
  if (doc.body) hosts.push(doc.body)
  hosts.push(...collectFrameBodies(doc))
  for (const host of hosts) {
    delete host.dataset[ROOT_TRANSLATION_THEME_DATASET_KEY]
  }
}

/** 供测试断言用：根属性名。 */
export { ROOT_TRANSLATION_THEME_ATTR }
