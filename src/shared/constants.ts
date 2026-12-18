/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * 全局常量。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/Se.js:195-320
 *       （原版常量表；本文件的类名与前缀逐字对齐原版）
 * 参见 docs/delivery/DESIGN.md §12.1、§12.7。
 */

/** CSS 类名前缀。原版常量 `V = "immersive-translate"`（Se.js:201）。 */
export const CLASS_PREFIX = 'immersive-translate'

/**
 * 划词专用免费服务 id（原版 `selectionTranslationFreeService` 的本地实现）。
 *
 * 底层使用免费翻译引擎 + 公开词典接口；仅出现在划词场景的服务列表里，
 * 不进入网页翻译/popup 的通用服务下拉。
 */
export const FREE_SELECTION_SERVICE_ID = 'free-selection'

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

/**
 * 译文方向属性，挂在 `<html>` 上。取值 `rtl` / `ltr`。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js:24925
 * `document.documentElement?.setAttribute("imt-translation-dir",
 * yn(e.config.rtlLanguages, e.targetLanguage) ? "rtl" : "ltr")`（`AO()`，
 * 与 `imt-state` / `imt-trans-position` 同点写入）。
 * 出厂注入 CSS 规则 3（`[imt-translation-dir=rtl] [data-imt-translation-only]`）
 * 依赖此属性；不写则该规则永不命中。
 */
export const TRANSLATION_DIR_ATTR = 'imt-translation-dir'

/** 段落标记属性。原版常量 `$we`（Se.js:261）。 */
export const PARAGRAPH_ATTR = `data-${CLASS_PREFIX}-paragraph`

/**
 * **已译段落标记**（原版字面量 `data-imt-p="1"`）。
 *
 * 证据：`content_main/entry.js:23193`
 * `t_commonAncestorContainer.setAttribute("data-imt-p", "1")` ——
 * 原版在**解析段落、准备渲染译文**时给**公共祖先容器**打这个标记。
 *
 * 用途（动态重扫队列）：
 * - `vge().g()` W:25445 `let P = U.closest('[data-imt-p="1"]')`
 *   ⇒ 译文插入位置落在**已译段落内**时，mutation 被折算成「段落 dirty root」
 *   而不是「新段落」，从而不会把刚插入的译文当成新内容再翻一遍；
 * - `S()` W:25623/W:25628 用它判断子树里哪些是「已译段落」。
 *
 * ⚠️ 原版是**字面量 `data-imt-p`**，不是 `data-immersive-translate-*` 前缀
 * —— 采集器与快照对比都按这个字面量识别，故照抄。
 */
export const TRANSLATED_PARA_ATTR = 'data-imt-p'

/**
 * **本扩展自有的「刚被我们改过」临时标记**（原版 `node.immersive` 的等价物）。
 *
 * 证据：原版插入译文 / 改写原文时会给节点打**临时**属性 `immersive = true`
 * （`content_main/entry.js:17003`、`:17110`、`:17138`），
 * 由 `AN()`（`:16998-17015`）在 `setTimeout(..., 0)` 后清除。
 * 作用：`XQe()`（`:25393`）里的 `X9(t) || X9(e.target)` 会看到该标记 ⇒
 * **忽略这批由我们自己造成的 mutation**，避免「插译文 → 触发重扫 → 再插译文」循环。
 *
 * ⚠️ 与 `AGENT_MARK_ATTR` 的区别（别混用）：
 * - `AGENT_MARK_ATTR`：打在**译文 wrapper** 上，供采集器区分归属，**长期**存在；
 * - 本标记：打在**原文容器**上，只为让 mutation 过滤器认出「这是我们自己弄的」，
 *   **下一轮宏任务即清除** ⇒ 不影响扫描器（扫描器不认它）。
 */
export const OWN_MUTATION_ATTR = 'data-imt-own-mutation'

/**
 * 长段落自动换行插入的 `<br>` 标记（原版 `DATA_LONG_BREAK_BR`）。
 *
 * 原版取值证据：`recovery-v1.34.4-unpack/wakaru-unpack/content_main-entry-auto/Se.js`
 * 里 `dm = "data-imt-split-line"`（`kV.js` 以 `dm as DATA_LONG_BREAK_BR` 再导出）。
 *
 * 消费点（原版 `KWe()` `entry.js:22835-22842`）：
 * ```js
 * function KWe(e) {
 *   if (!e || e.nodeType !== Node.ELEMENT_NODE) return false;
 *   let t = e;
 *   return t.getAttribute(DATA_LONG_BREAK_BR) === "1" || t.getAttribute(DATA_LONG_BREAK_HR) === "1";
 * }
 * ```
 * ⇒ `du()` 的元素分支要求 `!KWe(n)` ⇒ **长换行元素不算「相邻内容节点」**。
 */
export const DATA_LONG_BREAK_BR = 'data-imt-split-line'

/**
 * 长段落自动换行插入的 `<hr>` 分割线标记（原版 `DATA_LONG_BREAK_HR`）。
 *
 * 原版取值证据：同文件 `gd = "data-imt-split-divider"`。
 */
export const DATA_LONG_BREAK_HR = 'data-imt-split-divider'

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
   * **各翻译服务的测速结果**（2026-11-27）。
   *
   * ⚠️ 用户要求：「点击测速，如果正常，那个绿圆点**一直保持**，除非下次测试发生异常，
   * 反之依然」⇒ 光存在内存里不够 —— **页面一刷新就没了** ⇒ 必须落盘。
   *
   * 放在**独立键**（不混进 `config`）⇒ ① 不会污染配置导出（`exportConfig()`
   * 只读 config / customProviders / aiCommonSettings 三个键）；
   * ② 测速是**运行时状态**（不是用户配置），不该跟着「导入/导出」走。
   *
   * 原版对照：原版把测速状态放在内存 `overlay`
   * （`options_v2/entry.js:121950`）⇒ 原版刷新就没了；
   * 本项目按用户要求**加强**为持久化（登记为有意差异）。
   */
  serviceTestStates: `${STORAGE_PREFIX}ServiceTestStates`,
  /**
   * **「插件外观」偏好的跨 bundle 传递键**（`localStorage`，不是 `chrome.storage`）。
   *
   * 原版证据：`options_v2/entry.js:41290-41322` —— 「插件外观」三选一
   * （跟随系统 / 浅色 / 深色）写 `localStorage["side-panel-theme"]`，
   * **不是**配置字段（原版因此不进配置导出）。
   *
   * ⚠️ 我们的设置页是两个 bundle（`options.js` 读配置 + `options-modern-shell.js`
   * 建外壳）⇒ 外壳拿不到配置 ⇒ 用 `localStorage` 传递（与原版的存储位置一致）。
   */
  settingsPageTheme: 'immersiveTranslateSettingsPageTheme',
  /** 界面语言传给 options-modern 外壳（两个 bundle 无共享内存态，F-260）。 */
  interfaceLanguage: 'immersiveTranslateInterfaceLanguage',
  /**
   * **服务配置抽屉的宽度**（`localStorage`，不是 `chrome.storage`）。
   *
   * 原版证据：`options_v2.js` 的 `FSt = "settings-v2-service-editor-width"`
   * （@4282855）—— `Kn()`（@2379374）用它作 `resizeStorageKey`，
   * 由 `N4e()`（@2377946）读取、`gV()`（@2378083）写入。
   *
   * ⚠️ **原版键名就是 `settings-v2-service-editor-width`**（不带前缀）⇒
   * 照抄，不加 `immersiveTranslate` 前缀（保持与原版一致）。
   */
  serviceEditorWidth: 'settings-v2-service-editor-width',
  /**
   * **本地配置历史快照**（导入/导出页「本地配置历史」）。
   *
   * 原版证据：`options_v2/entry.js:119576-119600` —— 原版该段有
   * 「本地配置历史 / 查看、恢复或删除保存在此设备上的配置快照。」，
   * 抽屉 `settings-v2-import-export-history-drawer`。
   * 原版把快照存哪里在打包产物里不可直接读（`historyEntries` 零命中，
   * 走的是它自己的 backup 子系统），本项目用**独立存储键**保存有限条数。
   *
   * 语义（与原版 `resetWarning` / `historyConfirm` 文案一致）：
   * 「重置会保存当前配置历史」⇒ 重置与导入前先把旧配置压入历史。
   */
  configHistory: `${STORAGE_PREFIX}ConfigHistory`,
  // ⚠️ 2026-11-25：站点翻译偏好的独立存储键已**退役**。
  // 原版 popup 的「始终翻译本站 / 从不翻译本站」写的是**顶层配置**
  // `translationUrlPattern`（`matches` / `excludeMatches`），
  // 本项目现在完全对齐该机制 ⇒ 不再有独立的站点偏好存储。
  // 证据：`popup-entry-auto/popup.js:93838-93852`（`H(he)`）。
} as const
