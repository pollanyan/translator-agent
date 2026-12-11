/**
 * 「切换译文蒙层」命令的**判定逻辑**（原版 `eI()` @4539567 的纯函数部分）。
 *
 * ## 原版逐字（`recovery-v1.35.4-unpack/original-1354/content_main.js`）
 *
 * ```js
 * async function eI(e){
 *   let t = Ge();                                  // 当前页面上下文
 *   if (Ut() === "Original") {                    // ← 未译
 *     t = await Qt(nr(), {});
 *     sD ||= (sD = t.state.translationTheme);      // 记住初始主题（只记一次）
 *     let n = "mask";
 *     t.state.translationTheme === "opacity" && (n = "opacity");
 *     t = await Qt(nr(), { translationTheme: n }); // 用新主题重建上下文
 *     await Fo(t, Sp(e, "config_change"));        // 触发重译
 *   } else if (Ut() === "Translated") {           // ← 已译
 *     let n = "mask";
 *     t?.state?.translationTheme === "opacity" && (n = "opacity");
 *     // 遍历所有 frame 的 body（主 frame + 同源 iframe）
 *     let r = ls().filter(a => a.contentDocument?.body).map(a => a.contentDocument.body);
 *     let i = [t.mainFrame, ...r];
 *     let o = t?.state.translationTheme;
 *     for (let a of i) {
 *       let s = kne(a, Lp, true);                 // 读 dataset.RootTranslationTheme
 *       (o === "mask" || o === "opacity")
 *         ? (s !== "none" ? ei(a, Lp, "none", true) : ei(a, Lp, n, true))
 *         : (s !== "mask" && s !== "opacity" ? ei(a, Lp, n, true) : ei(a, Lp, "none", true));
 *     }
 *   }
 * }
 * ```
 *
 * ## 常量还原
 *
 * - `Lp = \`${Ue}RootTranslationTheme\``，`Ue = "immersiveTranslate"`
 *   ⇒ dataset 键 = **`immersiveTranslateRootTranslationTheme`**（完整前缀！）
 *   ⇒ 浏览器把 dataset 键映射成属性名：
 *   `data-immersive-translate-root-translation-theme`（`q = "immersive-translate"`）。
 *   ⚠️ **易错**：只写 `RootTranslationTheme` 会映射成 `data--root-translation-theme`
 *   （多一个连字符）⇒ 原版 CSS 一条都命中不了。已用浏览器实测确认。
 * - `kne(e, t, true)` = `e.dataset[t]`（读 **dataset**）。
 * - `ei(e, t, n, true)` = `e.dataset[t] = n`（写 **dataset**，不是 `setAttribute`）。
 *
 * ## 两条路径的语义（为什么要分开）
 *
 * | 页面状态 | 原版行为 | 副作用范围 |
 * | :--- | :--- | :--- |
 * | `Original`（未译） | 改 `translationTheme` ⇒ 存配置 ⇒ **重译整页** | 落盘 + 重新请求翻译 |
 * | `Translated`（已译） | **不动配置**，直接改根元素的 dataset | 仅 DOM，立即生效 |
 *
 * ⇒ 只实现一条路径 = 行为只对一半。
 *
 * ## 主题选择的语义
 *
 * `n`（目标主题）：
 * - 当前主题是 `"opacity"` ⇒ `n = "opacity"`；
 * - 否则（`"none"` / `"mask"` / 其它）⇒ `n = "mask"`。
 *
 * 即：**opacity 与 mask 互为对偶**，其余（none）⇒ mask。
 *
 * `Translated` 态的写入值（设 `s` = 该 frame 当前根属性值）：
 *
 * | 当前配置主题 `o` | `s` | 写入 |
 * | :--- | :--- | :--- |
 * | `mask` / `opacity` | ≠ `none` | `none`（**关掉**蒙层） |
 * | `mask` / `opacity` | = `none` | `n`（**开**蒙层） |
 * | 其它 | ≠ `mask` 且 ≠ `opacity` | `n`（开） |
 * | 其它 | = `mask` / `opacity` | `none`（关） |
 *
 * ⇒ 语义就是**开关**：当前开着就关，没开就开。
 */

/** 原版主题取值域（`translationTheme`）。 */
export type TranslationTheme = 'none' | 'mask' | 'opacity'

/**
 * 原版 `Lp` 常量对应的 dataset 键。
 *
 * 原版逐字：`Lp = \`${Ue}RootTranslationTheme\``，`Ue = "immersiveTranslate"`
 * ⇒ **`immersiveTranslateRootTranslationTheme`**。
 *
 * ⚠️ 浏览器把 dataset 键映射成属性名时，会把 camelCase 段拆开并加连字符：
 * `immersiveTranslateRootTranslationTheme`
 * ⇒ `data-immersive-translate-root-translation-theme`
 * —— 正是原版 CSS 选择器用的那个属性名。
 */
export const ROOT_TRANSLATION_THEME_DATASET_KEY = 'immersiveTranslateRootTranslationTheme'

/**
 * 原版根属性的**完整属性名**（`q = "immersive-translate"` + `-root-translation-theme`）。
 *
 * 注：dataset 键 `RootTranslationTheme` ⇒ 属性名
 * `data-immersive-translate-root-translation-theme`（小写 + 连字符）。
 */
export const ROOT_TRANSLATION_THEME_ATTR = 'data-immersive-translate-root-translation-theme'

/** 原版 `sD`：记住的**初始**主题（只记一次）。 */
export interface MaskToggleMemory {
  /** 已记住的初始主题（`null` = 还没记住）。 */
  initialTheme: string | null
}

/**
 * 目标主题（`n`）：`opacity` ⇒ `opacity`，否则 ⇒ `mask`。
 *
 * 证据：原版 `let n="mask"; t.state.translationTheme==="opacity"&&(n="opacity")`。
 */
export function resolveMaskTargetTheme(currentTheme: string | undefined): TranslationTheme {
  return currentTheme === 'opacity' ? 'opacity' : 'mask'
}

/**
 * `Translated` 态：给定「配置主题」与「该 frame 当前根属性值」，算出要写入的值。
 *
 * 证据：原版 `eI()` 的 `Translated` 分支（逐字见本文件头部）。
 */
export function resolveRootThemeWrite(
  configuredTheme: string | undefined,
  currentRootValue: string | undefined,
  targetTheme: TranslationTheme,
): 'none' | TranslationTheme {
  const isMaskLike = configuredTheme === 'mask' || configuredTheme === 'opacity'
  if (isMaskLike) {
    // 当前开着（≠ none）⇒ 关掉；当前关着（= none）⇒ 开
    return currentRootValue !== 'none' ? 'none' : targetTheme
  }
  // 配置主题不是 mask/opacity ⇒ 默认开着；只有已经开着才关
  const currentlyOn = currentRootValue === 'mask' || currentRootValue === 'opacity'
  return currentlyOn ? 'none' : targetTheme
}

/**
 * 记住初始主题（`sD ||= t.state.translationTheme`）。
 *
 * @returns 记住后的值（首次调用写入，返回新值；后续调用返回原值）。
 */
export function rememberInitialTheme(
  memory: MaskToggleMemory,
  currentTheme: string | undefined,
): string {
  if (!memory.initialTheme) memory.initialTheme = currentTheme ?? 'none'
  return memory.initialTheme
}
