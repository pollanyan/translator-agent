/**
 * 全局常量。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/Se.js:195-320
 *       （原版常量表；本文件的类名与前缀逐字对齐原版）
 * 参见 docs/delivery/DESIGN.md §12.1、§12.7。
 */

/** CSS 类名前缀。原版常量 `V = "immersive-translate"`（Se.js:201）。 */
export const CLASS_PREFIX = 'immersive-translate'

/** 存储键 / 消息通道前缀。原版常量 `Ue = "immersiveTranslate"`（Se.js:198）。 */
export const STORAGE_PREFIX = 'immersiveTranslate'

/** 译文外层 wrapper。原版常量 `Rt`（Se.js:297）。 */
export const TARGET_WRAPPER = `${CLASS_PREFIX}-target-wrapper`

/** 译文正文容器。原版常量 `ZE`（Se.js:299）。 */
export const TARGET_INNER = `${CLASS_PREFIX}-target-inner`

/** 块级译文容器。原版常量 `JE`（Se.js:301）。 */
export const BLOCK_WRAPPER = `${CLASS_PREFIX}-target-translation-block-wrapper`

/** 行内译文容器。原版常量 `e7`（Se.js:309）。 */
export const INLINE_WRAPPER = `${CLASS_PREFIX}-target-translation-inline-wrapper`

/** 原文容器。原版常量 `mAe`（Se.js:300）。 */
export const SOURCE_WRAPPER = `${CLASS_PREFIX}-source-wrapper`

/** 前导空白标记。原版常量 `$E`（Se.js:308）。 */
export const PRE_WHITESPACE = `${CLASS_PREFIX}-target-translation-pre-whitespace`

/** 翻译元素标记属性。原版常量 `em`（Se.js:262）。 */
export const EFFECT_ATTR = `data-${CLASS_PREFIX}-translation-element-mark`

/**
 * **本扩展专属**的归属标记（2026-11-02）。
 *
 * 原版的译文元素标记（`immersive-translate-target-wrapper` +
 * `data-immersive-translate-translation-element-mark`）我们是**照原版复刻**的，
 * → 同一页面里装了两个插件时，DOM 上分不清哪份译文是谁的。
 * ⇒ 我们的译文元素额外带这个自有标记，采集器据此区分两侧。
 *
 * ⚠️ 它只影响「区分归属」，不参与任何样式与逻辑。
 */
export const AGENT_MARK_ATTR = 'data-imt-agent'

/** 仅译文模式标记。原版常量 `ha`（Se.js:263）。 */
export const TRANSLATION_ONLY_ATTR = 'data-imt-translation-only'

/** 翻译模式状态属性，挂在 `<html>` 上。取值 `dual` / `translation`。 */
export const STATE_ATTR = 'imt-state'

/** 译文插入位置属性，挂在 `<html>` 上。取值 `before` / `after`。 */
export const POSITION_ATTR = 'imt-trans-position'

/** 段落标记属性。原版常量 `$we`（Se.js:261）。 */
export const PARAGRAPH_ATTR = `data-${CLASS_PREFIX}-paragraph`

/** 已遍历标记属性。原版常量 `Xwe`（Se.js:260）。 */
export const WALKED_ATTR = `data-${CLASS_PREFIX}-walked`

/** 加载中标记属性。原版常量 `wv`（Se.js:265）。 */
export const LOADING_ID_ATTR = `data-${CLASS_PREFIX}-loading-id`

/** 错误标记属性。原版常量 `wf`（Se.js:267）。 */
export const ERROR_ID_ATTR = `data-${CLASS_PREFIX}-error-id`

/** 排除标记属性。原版常量 `tAe`（Se.js:269）。 */
export const EXCLUDE_MARK_ATTR = `data-${CLASS_PREFIX}-exclude-mark`

/** 保留原文标记属性。原版常量 `nAe`（Se.js:271）。 */
export const STAY_ORIGINAL_MARK_ATTR = `data-${CLASS_PREFIX}-stay-original-mark`

/** 前导空白标记属性。原版常量 `rAe`（Se.js:272）。 */
export const PRE_WHITESPACE_MARK_ATTR = `data-${CLASS_PREFIX}-pre-whitespace-mark`

/** 行内标记属性。原版常量 `iAe`（Se.js:273）。 */
export const INLINE_MARK_ATTR = `data-${CLASS_PREFIX}-inline-mark`

/** 块级标记属性。原版常量 `oAe`… 实为 `iAe` 的块级对应（Se.js:274）。 */
export const BLOCK_MARK_ATTR = `data-${CLASS_PREFIX}-block-mark`

/** 多段落分隔符。原版 AI 服务统一用 `%%`（SPEC §4.4）。 */
export const PARAGRAPH_SEPARATOR = '%%'

/**
 * 存储键。
 *
 * 原为 4 个（DESIGN §11.4），2026-11-07 补齐 SPEC §4 的配置闭环后增加 2 个：
 * `customProviders`（§4.2 自定义模型 API 记录）与 `aiCommonSettings`
 * （§4.5 AI 翻译通用字段）。这两类原先只存在于 options 页内存里，
 * 刷新即丢，且从未被翻译链路消费 —— 现统一由 ConfigStore 持久化。
 */
export const STORAGE_KEYS = {
  config: `${STORAGE_PREFIX}Config`,
  credentials: `${STORAGE_PREFIX}Credentials`,
  paragraphCache: `${STORAGE_PREFIX}ParagraphCache`,
  diagnostics: `${STORAGE_PREFIX}Diagnostics`,
  customProviders: `${STORAGE_PREFIX}CustomProviders`,
  aiCommonSettings: `${STORAGE_PREFIX}AiCommonSettings`,
  /**
   * 站点翻译偏好（原版 popup 的「始终翻译本站 / 从不翻译本站」）。
   *
   * 形如 `{ "example.com": "always" | "never" }`：
   * - `always`：该域名的页面**自动翻译**；
   * - `never`：该域名的页面**不翻译**。
   *
   * 原版用 `handleTranslationUrlPatternSelected(pattern, hostname)` 写 URL 规则；
   * 本项目改用独立存储（更简单、可读），但**语义等价**。
   */
  sitePreferences: `${STORAGE_PREFIX}SitePreferences`,
} as const
