# CSS 注入与全局属性链路复刻方案（F-043 第 1 组）

> 创建：2026-11-16 · 状态：**✅ 已实现（2026-11-16，F-048）**
> 实施记录：见 `ALIGNMENT-ORIGINAL.md` F-048 与本文 §6。
> 方法论：先读规格 + 走读原版源码取证 → 出「依据 + 复刻清单 + 取舍」→
> 照抄原版链路；测试只用于验证，绝不反推设计。
> 触发来源：`ALIGNMENT-ORIGINAL.md` F-043（`verify:parity` B 类 35 个字段里
> **28 个原版确实消费**），本方案只覆盖其中**出厂默认值非空、
> 会影响默认可观察行为**的 4 项。

## 0. 为什么先做这一组

F-043 把 35 个 B 类字段分成三类：28 个真缺口、10 个出厂死配置、其余出厂默认无影响。
28 项跨 6+ 个子系统，一次性铺开不可控。按「出厂值非空 + 影响默认行为」筛，
第一组是**样式与属性链路**——它直接决定译文长什么样：

| 字段 | 出厂值 | 影响 | 本项目现状（实施前） | 实施后 |
|---|---|---|---|---|
| `injectedCss` | **非空数组** | 译文 wrapper 的 CSS（RTL、字号、间距…） | ❌ 零消费，且**无 CSS 注入机制** | ✅ 层③ 已消费 |
| `additionalInjectedCss` | `[]` | 追加在 `injectedCss` 之后 | ❌ 零消费 | ✅ 层③ 已消费 |
| `globalAttributes` | **`{x-p:{translate:"unset;"}}`** | 给命中选择器的元素写属性 | ❌ 零消费 | ✅ 两处调用点已接 |
| `initialGlobalAttributes` | `{}` | 页面加载时批量写属性 | ❌ 零消费 | ✅ `Sce()` 已接 |
| `globalStyles` | `{}` | 给命中选择器的元素追加 cssText | ❌ 零消费 | ✅ `E9()` 已接 |

⚠️ `injectedCss` 与 `globalAttributes` **出厂值非空** ⇒ 出厂状态下就生效，
实施前本项目完全没接 ⇒ 这是**默认可观察差异**，不是「用户改了配置才有」。
**已于 2026-11-16 全部补齐（F-048）**。

## 1. 依据（规格边界 + 源码位置）

### 1.1 规格

- `docs/delivery/SPEC.md` §3.1：整页翻译、译文样式属「要实现」。
- `docs/delivery/DESIGN.md` §4.4：富文本占位符与译文外壳规格。
- `docs/delivery/SPEC.md` §3.2：Side Panel 明确不实现（与本组无关）。

### 1.2 原版逐项取证（v1.34.4）

| # | 原版事实 | 出处 |
|---|---|---|
| 1 | `Xn(e, t, n)`：往 `e.head` 追加 `<style>`；带 `n` 时先移除同 `data-id` 的旧节点再追加；`ShadowRoot` 走 `appendChild` 分支 | `mK_2.js:11726-11753` |
| 2 | `$h(e, t)` 是 CSS 注入总入口：先注入 `getEnv()["inject.css"]`（id = `${brandId}-default-injected-css`），再 `T9()` 注入译文主题 CSS，最后按 `injectedCss` / `additionalInjectedCss` 拼串注入（id = `${brandId}-dynamic-injected-css`） | `entry.js:16027-16052` |
| 3 | `injectedCss` 为**数组**时 `join("\n")`，为**字符串**时直接用；`additionalInjectedCss` 同理并以 `\n` 前置 | `entry.js:16036-16050` |
| 4 | `E9(e, globalStyles)`：取 `Object.keys(globalStyles)`，用 `Sr(e, n)`（即 `matches`，**只匹配自身**）判定；命中后找**第一条** `e.matches(i)` 的键，把其 cssText **前置**到 `e.style.cssText` | `entry.js:16817-16837` |
| 5 | `Q3(e, globalAttributes)`：`Sr(e, n)` 判定后找**第一条** `e.matches(o)` 的键，逐属性写 `setAttribute`；值为 `null` 时 `removeAttribute`；值相同则跳过 | `entry.js:16868-16890` |
| 6 | `Sce(body, initialGlobalAttributes)`：**一次性批处理** —— 对每个键用 `querySelectorAll` 取出全部元素，逐属性写 | `entry.js:16838-16866` |
| 7 | `E9()` / `Q3()` 的调用点在**扫描遍历中**，对每个元素节点调用（`Np()` 的 TreeWalker 回调里） | `entry.js:17274-17280` |
| 8 | `Q3()` 另有第二处调用点（`$n.isMarked` 判定的短路分支里） | `entry.js:17343` |
| 9 | `Sce()` 的调用点：初始化阶段，`if (e.rule.initialGlobalAttributes) Sce(document.body, e.rule.initialGlobalAttributes)` | `entry.js:110613-110616` |

### 1.3 本项目现状（逐项对照表 = 分母）

| # | 项目现状 | 文件 | 与原版关系 |
|---|---|---|---|
| B1 | `injectedCss` / `additionalInjectedCss` 只在 schema 声明 | `src/shared/schema/user-settings.ts:575` | ❌ 零消费 |
| B2 | `globalStyles` / `initialGlobalAttributes` / `globalAttributes` 只在 schema 声明 | `src/shared/schema/user-settings.ts` | ❌ 零消费 |
| B3 | **无任何 CSS 注入机制**：`injectCss` / `insertCSS` / `appendCss` / `styleSheet` 在 `src/` 全部 0 命中 | 全 `src/` | ❌ 缺整条链路 |
| B4 | 译文样式由 `src/styles/inject.css`（静态文件，随包发布）提供 | `src/styles/` | ⚠️ **机制不同**：原版是运行时按配置注入，本项目是构建期静态 CSS |
| B5 | 扫描遍历的元素分支在 `scanner.ts` 的 walk 里（`nodeType !== ELEMENT_NODE` 早退之后） | `src/content/scanner.ts:920` | ⚠️ 接线点已定位，但**语义不同**：原版在**扫描中**改 DOM，本项目扫描是**只读**的（除 `modifyImage` 的 width/height） |
| B6 | `rule` 传参链：`buildScanOptions()` 把 `rule` 交给 `scanParagraphs()` | `src/content/index.ts:1103+` | ✅ 链路存在，可直接扩展 |

## 2. 复刻清单（✅ 已全部实现，2026-11-16）

> 逐项照抄原版链路，不掺自造设计；每项都有源码出处与本项目落点。

| # | 复刻项 | 原版出处 | 本项目落点 | 状态 |
|---|---|---|---|---|
| 1 | **CSS 注入原语** `injectCss(root, css, dataId)`：追加 `<style>`；带 `dataId` 时先移除**整个文档**同 id 旧节点（幂等替换）；`ShadowRoot` 分支照抄（不带 data-id、不去重）；无 head 兜底新建 `<head>`；异常只 warn 不抛 | `mK_2.js:11726-11753`（`Xn`） | `src/content/style-inject.ts::injectCss()` | ✅ |
| 2 | **三层注入编排**：层①内置样式（`${brandId}-default-injected-css`）→ 层②主题 CSS（`${brandId}-user-custom-style`，仅非空注入）→ 层③动态 CSS（`${brandId}-dynamic-injected-css`，仅非空注入） | `entry.js:16027-16052`（`$h`） | `injectTranslationCss()` / `injectRuleStyles()` | ✅ |
| 3 | **层③ 拼接口径**：数组 `join("\n")`、字符串原样；`additionalInjectedCss` 前置 `"\n"` | `entry.js:16036-16050` | `buildDynamicInjectedCss()` | ✅ |
| 4 | **主题 CSS 生成**：`themeOptions` 17 主题 / 20 属性名；变量值 truthy 判定；`zoom`/`weight` truthy；`borderRadius` 补 `px`；`marker`/`background` 额外 `-rgb` 变量；译文字体行并入 `variableCss` | `entry.js:15914-16016`（`T9`/`wGe`/`$ue`）+ `Se.js:336`（`i7`） | `buildThemeCss()` / `buildThemeParts()` / `THEME_OPTIONS` | ✅ |
| 5 | **深色页面对比度修正**：假定背景 `#222222`；对比度 < 4.5 向白色方向二分 **24 次**；仍不达标回退 `#ffffff` | `entry.js:15885-15910`（`Xue`）+ `SGe`@15822 + `Kue/CGe/Zue/hN/Jue/yN`@15826-15883 | `ensureContrast()` | ✅ |
| 6 | **`E9()` 等价物**：键顺序第一条命中；`cssText = 原有(补分号) + 新值`（新值**追加在后**） | `entry.js:16817-16837` | `applyGlobalStyles()` | ✅ |
| 7 | **`Q3()` 等价物**：键顺序第一条命中后逐属性写；`null` → `removeAttribute`；同值跳过 | `entry.js:16862-16890` | `applyGlobalAttributes()` | ✅ |
| 8 | **`Q3()` 两处调用点**：扫描主循环（先 E9 后 Q3）+ 过滤器短路分支（早于 isMarked / 排除判定） | `entry.js:17274-17278` + `17343` | `scanner.ts:928` + `scanner.ts:1026-1027` | ✅ |
| 9 | **`Sce()` 等价物**：初始化阶段对 `document.body` 批量写（`querySelectorAll` + 逐属性） | `entry.js:16838-16866` + 调用点 `110615` | `applyBatchGlobalAttributes()` + `index.ts` 页面启动 IIFE | ✅ |
| 10 | **`imt-translation-dir`**：`<html>` 写 `rtl`/`ltr`；`yn()` 默认表 9 项 | `entry.js:24925`（`AO`）+ `mK_2.js:14320`（`yn`） | `applyTranslationDir()` + `DEFAULT_RTL_LANGUAGES` | ✅ |
| 11 | **层① 内置样式落到页面**：构建期内联 `src/styles/inject.css` → 运行时注入 | 原版 `getEnv()["inject.css"]`（构建期内联） | `scripts/build.mjs` 的 `__DEFAULT_INJECT_CSS__` define | ✅ |
| 12 | **单测**：injectCss 幂等 / E9 追加顺序 / Q3 同值跳过与 null 移除 / Sce 批处理覆盖多元素 / 主题 CSS / 对比度 | — | `tests/content/style-inject.test.ts`（32 个） | ✅ |
| 13 | **真浏览器 E2E**：三层 style 节点存在、主题变量 computed 生效、`imt-translation-dir` 写入、重复翻译不累积节点 | — | `tests/e2e/translate.test.ts`（F-048 用例） | ✅ |

## 3. 取舍说明（✅ 已定案并实施）

### 3.1 静态 CSS vs 运行时注入 → **选 (a) 全量改运行时注入**

原 §3.2 的取舍表列了 (a)/(b)/(c) 三个选项。**实际实施按 (a) 走**，并按
「结构契约重写」而非「整份搬运」落地：

- 原版 `inject.css` 是原插件构建产物（T.js `"inject.css"` 键，18458 字符），
  按 SPEC §A.5 **不入库、不再分发** ⇒ 不能整份搬。
- 本项目 `src/styles/inject.css` 改为**行为重写版**：`:root` 主题变量
  **23 条与原版逐条一致**（脚本对账，名称 + 值零差异）；主题规则选择器与
  声明逐条对齐。
- ⚠️ **原 §3.2 列的「9 条出厂规则」表已被更精确的取证取代**：那 9 条是
  `generalRule.injectedCss`（**层③**），与 `inject.css`（**层①**）是**两条
  独立通道**，原版两层同时注入。已逐条核对：出厂 `injectedCss` 的规则
  2/3/5/7/8/9 **不在** T.js 的 `inject.css` 里 ⇒ 两层都要，缺一不可。
- 出厂 `injectedCss` 第 7/8 条（`data-imt-clamp-unlocked`）与第 9 条
  （`data-imt-split-divider`）依赖本项目**尚不存在的功能**
  ⇒ 这两条**随功能一起补**，本轮照原版原样注入（层③整体注入 ⇒ 出厂值
  9 条**全部**落到页面，与原版一致），但对应功能未实现时它们不产生效果
  —— 这与原版行为一致，不是本项目的额外偏差。

### 3.2 「重复注入 / 层叠顺序」风险 → **已消除**

原 §3.2 的最大风险点是「静态 CSS + 运行时注入并存导致层叠顺序变化」。
**采用 (a) 之后该风险不存在**：`src/styles/inject.css` 不再作为静态资源
随包发布生效，而是**只作为层①的文本来源**，由 `injectRuleStyles()` 在
页面里注入 —— 页面上的 CSS **只有一份**，且 data-id 与原版一致。

### 3.3 扫描变成「带副作用」→ **已确认安全**

原版 `E9`/`Q3` 本来就在扫描中改 DOM，本项目照抄。
MutationObserver 只观察 `childList` / `subtree` / `characterData`
（**不观察 attributes**）⇒ CSS 注入与属性写入**不会自激重扫**。

### 3.4 `globalAttributes` 改页面元素属性 → **照抄原版，出厂值生效**

出厂值 `{x-p: {translate: "unset;"}}` 的作用是让 `x-p` 标签不被浏览器自动翻译。
本项目**支持 `x-p`**（原版 `ignoreRichSelectors` 含 `x-p`）⇒ 需要接，已接。

### 3.5 落点副作用（块级保留原文元素）→ **照抄原版口径**

原版块级「保留原文」元素在**过滤器**里 FILTER_REJECT，**先于**主循环的
E9/Q3 ⇒ 不施加全局样式。本项目 `scanner.ts:1021` 在 E9/Q3 之前 return，
与原版一致。

### 3.6 未覆盖项 → **照抄原版，不凭空补**

- `root-translation-theme` 属性写入：原版**只在 `toggleTranslationMask()`**
  （entry.js:110802-110812）写，常规翻译路径不写 ⇒ 本项目同样不补。
- `immediatelyInjectedCss`（原版 `initPage` @110681）：本项目 schema 无此字段
  ⇒ 不补（不实现的东西不出现空壳）。

## 4. 验收口径（✅ 已达成）

- 分母 = 本文 §1.2 的 9 项原版事实 + §1.3 的 B1–B6，每项标注
  「已复刻 / 有意差异（ALIGNMENT 登记）/ 不实现（SPEC 出处）」。
- 必跑：`npm run check`、`npm run verify:snapshot`、`npm run test:e2e`、
  `npm run test:ui`、lint / format / build；
  **改动后必须 `FORCE=1` 全量重采 16 组**并逐行核对五维
  （措辞率不参与判定），另**额外核对译文外壳样式与 `x-p` 属性**。
- 不得改归一化 / 比较器 / 阈值去「刷」矩阵达标（F-029）。
- 采集期间**禁止 build**（前后半段产物会混杂）。
- 回滚点：当前本地提交（`main`，无远端）。

## 5. §5 原「待用户确认的问题」→ 已定案

| 原问题 | 定案 | 落地 |
|---|---|---|
| 1. 是否开工本组？ | **开工**（2026-11-16，F-048） | §2 全部 13 项 ✅ |
| 2. 静态 CSS 与运行时注入如何取舍？ | 选 **(a)**：静态文件只作层①的**文本来源**，页面上的 CSS 只有一份，由 `injectRuleStyles()` 注入 | §3.1 / §3.2 |
| 3. 与落点 / 分片的先后？ | 批 2 先做（改动面最小、不触请求体）；**落点接线与按行分片落地后再统一 `FORCE=1` 全量重采 16 组** | `F-043-CONFIG-GAP-MASTER-PLAN.md` §2 |

## 6. 实施结果（2026-11-16 · F-048）

- 新增文件：`src/content/style-inject.ts`（批 2 全部原版等价物）、
  `tests/content/style-inject.test.ts`（32 个单测）。
- 修改：`src/content/index.ts`（接线 `$h` / `AO` / `Sce` 等价路径）、
  `src/content/scanner.ts`（两处 `Q3` 调用点 + `E9`）、
  `src/content/exclude-regexps.ts`（`GlobalAttributeTable` 值类型放宽为
  `string | null`）、`src/shared/schema/user-settings.ts`（schema 对齐原版）、
  `src/shared/constants.ts`（`TRANSLATION_DIR_ATTR`）、
  `src/styles/inject.css`（变量驱动重写 + 23 条 `:root` 变量）、
  `scripts/build.mjs`（层①构建期内联）、`tests/e2e/translate.test.ts`（F-048 用例）。
- 门禁：`npm run check` **1421/1421**、`npm run test:e2e` **30/30**、
  `npm run test:ui` options 16/16 + popup 12/12、
  `npm run verify:snapshot` 16 组 0 不可比、lint / format / build 全绿。
- `verify:parity` B 类零消费 **37 → 32**（同口径 worktree 对比，零新增）。
- ⚠️ 顺带修了 `scripts/verify-code-parity.mjs` 的**声明识别误报**：
  旧正则 `^\s{2}(name)\s*:\s*z\.` 只认**单行**声明 ⇒ 多行写法的
  26 个 schema 字段**根本没进统计**（声明数虚报 85，实际 110）。
  F-048 改 schema 格式时暴露 ⇒ 已改为容忍换行。**这是门禁自身的 bug，
  不是产品问题**；修完后 B 类基线从 28 变成 37（真实值）。

