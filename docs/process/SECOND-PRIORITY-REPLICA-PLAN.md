# 第二优先级复刻方案 · 划词/悬停翻译 + More 抽屉 4 开关

> 创建：2026-11-15 · 状态：**已落地**（⚠️ 2026-12-11 更正：原写「方案待用户核对，未开工」已过时）
>
> **落地记录**：
> - **More 抽屉 4 开关** ⇒ **F-055**（2026-11-16，B3/B4/B5/B6 完成），
>   4 个开关接到原版键（`translationArea` / `preTranslateLimiter` / `cache.enabled` /
>   `enableEditTranslation`）+ 真实运行时，**无「开发中」徽标**。
> - **划词 / 鼠标悬停翻译的翻译链路** ⇒ **F-090**（v0.0.82），
>   实现见 `src/content/mouse-hover/`（`index.ts` / `locate.ts`）与
>   `src/content/selection/`（`capture.ts` / `index.ts` / `prompt.ts` / `ui.ts` / `word-detect.ts`）。
>   ⚠️ 期间 F-055 曾定「暂不实现」，后被 **F-090 推翻**（见 ALIGNMENT 7283 行起）。
> - **划词翻译分区按原版 v2 重排** ⇒ **F-097**（v0.0.87）。
>
> ⇒ 本文件从「待核对的方案」转为**已落地的方案存档**；下方正文保留原样只为可追溯，
> **现状以 ALIGNMENT F-055 / F-090 / F-097 与 `docs/delivery/DESIGN.md` 为准**。
> 方法论：先读规格 + 走读原版源码取证 → 出「依据 + 复刻清单 + 取舍」→
> **待确认后**照抄结构与文案；测试只用于验证，绝不反推设计。
> 取证由纯取证子代理完成（只给事实），本文不掺推测。

## 1. 依据（规格边界）

- `docs/delivery/SPEC.md` **§3.1 要实现**：整页翻译、段落切分、引擎层、
  配置项、UI（popup/options）、5 条快捷键、内容脚本 + MutationObserver。
  **未列**划词/悬停翻译。
- `docs/delivery/SPEC.md` **§3.2 明确不实现**：登录与会员、AI Write、
  视频字幕、漫画/图片翻译、输入框翻译、悬浮球、价格、教程、更新日志、
  隐私持续保护中、客服、**PDF 翻译**、**Side Panel**。
  **划词/悬停不在排除清单内**；但其依赖的「悬浮球」「视频字幕」「会员 AI」
  在排除清单内。
- `docs/delivery/DESIGN.md`：全文无 `划词` / `悬停` / `mouseHover` /
  `selectionTranslation` 相关规格条目 ⇒ **这两项没有规格定义**。
- 用户 2026-11-14 口头授权：划词/悬停翻译逻辑、More 抽屉 4 开关逻辑列为
  **第二优先级**（第一优先级 = 按原版完整复刻整页翻译，当前在做阶段 4）。

⚠️ **结论**：开工前必须由用户确认边界 —— 原版划词翻译是**一整套 AI 流式
浮层子系统**（见 §2-A），不是「接一个开关」；且部分依赖 §3.2 排除项。

## 2. 原版逐项对照表（每项有出处）

取证文件前缀 `R = recovery-v1.34.4-unpack/wakaru-unpack/`，
`F = recovery-v1.34.4-functions/original-default-config.content.json`。

### A. 划词 / 悬停翻译

| # | 原版事实 | 出处 | 本项目现状 |
|---|---|---|---|
| A1 | popup 主界面 4 个 `widget-item`：`hover`(i18n `mouse-translate`) / `selection`(`widget.selectionTranslation`) / 文件 / 文本 | `R/popup/popup.js:92757-92793` | 本项目按用户截图**只保留 2 项**（鼠标悬停 / 划词），文件与文本按 §3.2 PDF 排除已删 ✅ |
| A2 | 划词抽屉写 `generalRule["selectionTranslation.add"].{enable,triggerMode,screenshotArea}`；读 `ctx.rule.selectionTranslation.{enable,triggerMode}`；模式 `direct`/`icon`/`mini` | `R/popup/popup.js:92300-92301, 92358-92367, 92431-92439` | 本项目**无** `selectionTranslation` 键 |
| A3 | 悬停抽屉写 `generalRule.mouseHoverHoldKey`（`"Off"` = 关）、`mouseHoverPreferenceKey`、`mouseHoverEffect` | `R/popup/popup.js:91867, 91904, 91926, 91941-91948` | 本项目**无** `mouseHoverHoldKey` 键 |
| A4 | 出厂默认：`selectionTranslation.enable=false`、`triggerMode="mini"`、`triggerModeForIcon="hover"`、`mouseHoverHoldKey="Off"`、`mouseHoverPreferenceKey="Ctrl"`、`mousePressHoldTranslateDelay=800`、`mouseModifierKeyPressTimeout=400` | `F`（单行 JSON） | 本项目 schema 无这些键 |
| A5 | 事件：`selectionchange`→`The()`、`mouseup`→`b$e()`、`mousedown`→`xhe()`；`dblclick` **未找到** | `R/content_main/entry.js:45745-45768` | 无 |
| A6 | 判定：忽略 collapsed 选区、空文本、扩展自身 shadow DOM（`v0e`）、输入框/textarea/select/contenteditable（`S$e`）；`R5()` 走正则表 `NC` 而非字符数阈值；**未找到最小字符数判定** | `R/content_main/entry.js:45843-45899, 46047-46063, 46490-46504, 3052-3081` | 无 |
| A7 | 防抖 `y$e = fi(..., 300)`；按 `triggerMode` 分派 `direct`/`icon`/`mini` | `R/content_main/entry.js:45905, 45950-45989` | 无 |
| A8 | 呈现：**浮层 modal** + 图标按钮；容器 id `${brandId}-selection-translation-button` / `${brandId}-modal-selection-root`；class `selection-translation-{loading-card,footer,result-card,result-text,source-card,content,resize-handle}`、`selection-translation-sentence-modal` | `R/content_main/entry.js:42574-42575, 41747-41941, 42691, 43816-43915, 46244-46259` | 无 |
| A9 | 图标按钮 `triggerModeForIcon === "click"` 走 click，否则 `mouseover`/`mouseout` + **200ms** setTimeout | `R/content_main/entry.js:46284-46308` | 无 |
| A10 | 协议：background → content 消息 `type="content"`，`{ method:"selectionTranslate", data:{ text, trigger:"right_menu" } }`；content 侧 `C9e()` 分发；浮层内部 `SELECTION_UPDATE_PARAMS` CustomEvent | `R/background/entry.js:16185-16190, 16314-16319`；`R/content_main/entry.js:26494-26495, 111856-111875, 46448-46472`；`R/content_main/Se.js:732` | 无 |
| A11 | 翻译链路是 **AI 流式**：`sendMessageStream({systemPrompt, userPrompt, from, to, selectionText, contextText, responseMode:"dictionary_or_translation", signal, onMessage, onFinish})`，`yo(A)` 解析 JSON | `R/content_main/entry.js:41142-41160, 41639-41654` | 本项目引擎层只做 Google/Bing 免费 + 自定义 AI 配置（§3.1），**无流式/词典提示词子系统** |
| A12 | 悬停 `Qw()`：`mouseHoverHoldKey==="Off"` 关闭；`Zi(..., s ? 700 : 300)` 延迟（自动 700ms / 修饰键 300ms）；`mouseModifierKeyPressTimeout=400` | `R/content_main/entry.js:36526-36571` | 无 |
| A13 | 悬停排除：`mouseHoverExcludeSelectors` 出厂含 19 条（`[contenteditable=true] *`、`rp`/`rt`、代码块类、图标字体、`[aria-hidden=true]`、`.imt-fb-container *` 等） | `F`；`R/content_main/entry.js:36752-36754` | 无 |
| A14 | 长按模式 `sJe()`：`mousePressHoldTranslateDelay`（默认 800，非 number 兜底 1000），按下左键且选区为空才触发 | `R/content_main/entry.js:36980-37010` | 无 |
| A15 | 悬停效果 `mouseHoverEffect` 默认 `translateRestore`；目标上溯到 `[data-imt-p]` 段落容器 | `R/content_main/entry.js:36703, 36924, 36943` | 无 |

### B. More 抽屉 4 开关

| # | 原版事实 | 出处 | 本项目现状 |
|---|---|---|---|
| B1 | 抽屉 = **2 个分区**（`currentSiteTranslateSetting` / `translationPreference`）+ **7 个开关**（3 个条件显示）+ 3 个动作按钮；开关组件 `ss` 是纯 label+checkbox，**无图标** | `R/popup/popup.js:93939-94056`, `91834-91862` | 本项目只有 **4 个**开关，且标「开发中」 |
| B2 | 本项目 4 开关对应原版常驻 4 项：`forceTranslateAll`(93995) / `enableNavTranslate`(94005) / `localCache`(94016) / `tempEditTranslation`(94043) | `R/popup/popup.js:93995-94043`；`src/ui/popup/index.ts:38-43` | 键名是**本项目自造**：`forceAll` / `navTranslate` / `cacheTranslate` / `editTranslation` |
| B3 | `forceTranslateAll` → `translationArea: "body" \| "main"`；`=== "body"` 时清空选择器/排除规则 | `R/popup/popup.js:93736-93751`；`R/content_main/entry.js:18920-18924, 19090-19094, 24756` | ⚠️ 本项目 `translationArea` **已有完整运行时实现**（`resolveScanRoot()` `src/content/index.ts:1091`、`buildScanOptions()`）；但 popup 开关写的是 `forceAll`，**与它完全没连上** |
| B4 | `enableNavTranslate` → `preTranslateLimiter["side.enableTranslate"]`；按 key 把 selectors 加入翻译/排除范围 | `R/popup/popup.js:93767-93780`；`R/content_main/entry.js:19095-19106` | `preTranslateLimiter` 在 `src/` **零出现** |
| B5 | `localCache` → `config.cache`；background `state.cache === false && beta` 时走不同路径；`cacheMaxAgeDay` | `R/popup/popup.js:93786-93796`；`R/background/entry.js:45182, 46169`；`R/content_main/entry.js:59555` | `cache` 在 `src/` **零出现** |
| B6 | `tempEditTranslation` → `config.enableEditTranslation`；开启后给译文容器设 `contenteditable="true"`；消息 `toggleEnableEditTranslation` | `R/popup/popup.js:93681`；`R/content_main/entry.js:23989-23991, 26402-26403, 110735-110743` | `enableEditTranslation` 在 `src/` **零出现** |
| B7 | 原版另有 3 个开关：`alwaysTranslateSomeLanguage`(93983)、`autoEnableSubtitle`(93990)、`enableFloatBall`(94000) | `R/popup/popup.js:93983-94000` | 本项目无 |

**`src/shared/` 与 `src/background/` 中 `forceAll`/`navTranslate`/`cacheTranslate`/
`editTranslation` 全部零出现** ⇒ 这是典型的「配置只存不用」（F-036 同类），
且键名并非原版键名 ⇒ 按复刻铁律属于**复刻缺陷**，不是「待接线的开关」。

## 3. 取舍说明（待用户确认）

1. **B3 优先且零风险**：`translationArea` 运行时已存在，只需把 popup 的
   `forceAll` 改成读写 `translationArea`（`"body"`/`"main"`）。按原版键名对齐，
   不改扫描器、不动译文落点 ⇒ 32/32 快照风险低。
2. **B7 的 3 项不补**：`enableFloatBall`（悬浮球）、`autoEnableSubtitle`
   （视频字幕）属 §3.2 **明确不实现** ⇒ 不出现空壳；
   `alwaysTranslateSomeLanguage` 需先核对与本项目已实现的
   `immersiveTranslateSitePreferences`（F-037）是否重叠，不擅自新增。
3. **B4/B5/B6 是新子系统**：`preTranslateLimiter` 范围收敛、翻译缓存层、
   译文 `contenteditable` 编辑态，各自都要新增运行时逻辑与消息协议；
   `cache` 还牵涉 background 的缓存策略。**是否在本阶段实现需用户定夺**。
4. **A（划词/悬停）最大的取舍**：原版 A11 是 AI 流式 + 词典提示词链路，
   依赖会员能力（§3.2 排除）与本项目尚不存在的流式翻译子系统；A8 浮层
   有 10+ 个 class 与完整交互。可选口径：
   - **(a) 完整复刻**：新增浮层 UI + 事件链 + 流式 AI 请求链 + 消息协议，
     工程量接近一个独立子系统，且会与 §3.2「会员」边界冲突；
   - **(b) 只复刻触发链，译文走现有免费引擎**：保留
     `selectionchange`/`mouseup`/防抖/修饰键/排除选择器/浮层，
     但把 `sendMessageStream` 换成现有 `translate` 请求 —— **这是「参考原版
     做一个类似的东西」，按方法论铁律应明确登记为有意差异**（ALIGNMENT），
     不能冒充复刻；
   - **(c) 按 §3.2 精神判为不实现**：但 popup 已有按钮 ⇒ 必须同步删除，
     否则是「不实现却留空壳」，同样违反铁律。
5. **排序建议（不作为已决定）**：先做 B3（零风险、修真缺口）→ 再定 A 的
   口径 → 最后 B4/B5/B6。每一步都要先按原版逐项对照表核对，再动代码。

## 4. 验收口径（若确认开工）

- 分母 = 本文 §2 的**逐项对照表**，每项标注「已复刻 / 有意差异（ALIGNMENT
  登记）/ 不实现（§3.2 出处）」，不看「我觉得像」。
- 每项改动后必跑：`npm run check`、`verify:snapshot`、`npm run test:e2e`
  （含 7 个用户验收场景）、`npm run test:ui`；UI 改动额外按
  `DESIGN §16.4` 逐块对照。
- 不得改归一化 / 比较器 / 阈值去「刷」矩阵达标（F-029）。
- 回归基线 `3298632`；当前阶段 4 全量重采进行中，**重采期间禁止 build**。

## 5. 待用户确认的问题

1. A 采用 (a) / (b) / (c) 哪个口径？
2. B4/B5/B6 是否本阶段实现，还是只修 B3 + 登记其余为已知缺口？
3. 4 个开关是否统一改回原版键名（会影响 popup 持久化与 schema）？
