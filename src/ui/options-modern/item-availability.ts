/**
 * 设置页搜索条目的**可用性表**（对应原版 `options_v2/entry.js` 的 `BPe` @4501384）。
 *
 * ## 为什么需要这张表
 *
 * 原版 `_Pe(e)` @4547104 构建搜索索引时有两道过滤：
 *
 * ```js
 * for (let r of l3){
 *     if (e.itemAvailability?.[r.id] === false || r.gate && !e.gates[r.gate]) continue;
 *     let i = n.get(r.route); if (!i) continue;   // 导航页不存在 ⇒ 跳过
 *     ...
 * }
 * ```
 *
 * 我们此前只实现了第二道（`pageLabels.get(record.route)`），**没有第一道** ⇒
 * 「导航页存在、但目标控件不存在」的条目会漏进搜索 ⇒ 用户搜得到、点下去
 * `applyRouteTarget()` 的 `querySelector` 取不到 ⇒ **静默无反应**。
 *
 * 实测（真机，`tools/audit-search-registry-runtime.mjs`）13 条死条目。
 *
 * ## 与原版的差异（**不是**照抄）
 *
 * 原版 `BPe` 的 `t = aiWritingAvailable`（AI Write 是否可用）控制着**大部分**
 * 命令条目 —— 因为原版把「AI Write 可用」当作「整套命令体系可用」的开关。
 *
 * ⚠️ **我们不能照抄 `t=false`** —— 我们**没有** AI Write，但
 * `toggleTranslatePage` / `toggleOnlyTransation` 等命令**确实实现并可用**
 * （`public/manifest.json` 有对应 `commands`，`src/background/index.ts` 有分支）。
 * ⇒ 原版 `t` 的语义在��方是「**该功能是否存在**」，
 *   我们按**自己的实现清单**逐条给值，而不是沿用原版的 AI Write 开关。
 *
 * ## 取值口径
 *
 * - `true`  ⇒ 该功能在本项目**已实现**且目标控件存在 ⇒ 条目进搜索。
 * - `false` ⇒ 该功能在本项目**未实现**（SPEC §3.2 排除项）或目标控件不存在
 *             ⇒ 条目**不进搜索**（不摆空壳）。
 * - **未列出的 id** ⇒ 默认可用（与原版一致：原版只在 `BPe` 里覆盖需要条件判断的项）。
 *
 * 证据：
 * - 原版 `BPe`：`recovery-v1.35.4-unpack/wakaru-unpack/options_v2/entry.js:4501384`
 * - 原版过滤点 `_Pe`：`options_v2/entry.js:4547104`
 * - 原版 `shortcutGroups` 常量：`options_v2/ve.js:10901`（`rP = [...]`）
 */

/**
 * 搜索条目的可用性覆盖表。键 = 原版搜索注册表 `l3` 的 `id`。
 * 值为 `false` 的条目**不进搜索**（原版 `itemAvailability[id] === false` 的语义）。
 */
export const ITEM_AVAILABILITY: Readonly<Record<string, boolean>> = {
  // ── 触屏手势（原版 `shortcuts.touch.*` = `e.isMobile`）────────────────
  // 我们**没有**移动端触屏手势实现（`src/content/touch-shortcuts.ts` 之外无对应设置项）
  // ⇒ 恒不可用。
  'shortcuts.touch.touchShortcutsToggleTranslatePage': false,
  'shortcuts.touch.touchShortcutsInputTranslate': false,
  'shortcuts.touch.touchShortcutsToggleTranslateTouchElement': false,
  'shortcuts.touch.touchShortcutsToggleTranslationMask': false,
  'shortcuts.touch.touchShortcutsToggleTranslatePageOnlyTranslation': false,

  // ── 圈选翻译（原版 `shortcuts.area` / `services.area-translation`）────
  // 原版条件 `t && !e.isCN && !e.isMonkey`；我们**没有**圈选 / 图像翻译
  // （SPEC §3.2 排除项）⇒ 恒不可用。
  'shortcuts.area': false,
  'services.area-translation': false,

  // ── 指定翻译服务（原版 `shortcuts.services` = `t`）────────────────────
  // 原版依赖「按服务绑定快捷键」机制（`shortcutGroups` 的
  // `shortcutsForTranslationServices` 组），我们**未实现** ⇒ 恒不可用。
  'shortcuts.services': false,

  // ── 侧边栏（原版 `shortcuts.command.toggleSidePanel` = `t`）──────────
  // 我们**没有**侧边栏（`src/` 无 sidePanel 实现）⇒ 恒不可用。
  'shortcuts.command.toggleSidePanel': false,

  // ── 字幕 / 输入框（原版对应独立分区，我们未实现）────────────────────
  // SPEC §3.2 排除项 ⇒ 恒不可用。
  'services.subtitle': false,
  'services.input': false,

  // ── AI 精翻开关（原版 `ai-refined.enabled`）──────────────────────────
  // ⚠️ 我们有「AI 精翻」**页**（`data-section="ai_refined"`），但**没有**
  //   原版那条 `ai-refined.enabled`（popup 上下文里的开关）对应的设置项
  //   ⇒ 该注册项指向不存在的目标 ⇒ 恒不可用。
  //   （真机取证：`tools/audit-search-registry-runtime.mjs` → 目标不存在）
  'ai-refined.enabled': false,
}

/**
 * 某条目是否可用（进搜索）。
 *
 * 与原版 `_Pe` 的判定顺序一致：**先看可用性，再看导航页**。
 *
 * @param id 原版搜索注册表条目的 `id`。
 */
export function isItemAvailable(id: string): boolean {
  return ITEM_AVAILABILITY[id] !== false
}
