# Popup UI 精修方案（2026-11-17 · 对齐原插件 + 美化）

> 用户给出三张验收图（图1 原插件 / 图2 我们 / 图3 我们的 More 抽屉）并在截图上标注修改建议。
> 按方法论：**先读规格 + 源码取证 → 真浏览器截图验证 → 定方案 → 再改代码**。
> 参照 `modern-web-guidance` 的 `switch` / `color` / `brand-consistent-forms` 指南。

## 0. 现状取证（已完成）

- 真浏览器截图 `/tmp/ui-shots/popup.png` = 图2，确认冗长简陋。
- 规格 `UI-REPLICA-PLAN.md §2.1`：原版 popup 结构 = 语言行 / 翻译服务+AI专家 /
  启用AI精翻 / 主按钮 / 功能按钮 / footer（图1 逐项印证）。
- 源码：`public/popup.html` + `src/ui/popup/index.ts` + `src/styles/common.css`。

## 1. 用户截图标注 → 具体改动（分母）

### 确定项（无歧义，照图1 原插件）

| # | 图2标注 | 改动 | 依据 |
|---|---|---|---|
| 1 | 状态条「尚未翻译·已译0段」建议移下面 | 移到 footer 上方 / 主按钮下，样式改为轻量单行 | 图1 顶部无状态条；状态反馈保留但降级 |
| 2 | "原文语言/目标语言"文字标签重复 | 删除两个 `<label>`，靠下拉值自解释（图1 就是「英语 → 简体中文」胶囊） | 用户标注 + 图1 |
| 3 | "更多翻译服务"按钮完全冗余 | 删除 `#open-services` 按钮（图1 无） | 用户标注 + 图1 |
| 4 | "译文偏好"移到设置页 | 删除 `#mode` 行（设置页已有 translationMode 真实入口） | 用户标注 |
| 5 | "本站翻译"冗余 | ⚠️ 见 §2 歧义项 | — |
| 6 | "启用 AI 精翻"建议不显示 / 点ⓘ显示 | ⚠️ 见 §2 歧义项 | 图1 有此开关 |

### 图3 More 抽屉确定项

| # | 图3标注 | 改动 | 依据 |
|---|---|---|---|
| 7 | "翻译正文"冗余 | 删除 `#main-only` | 用户标注（area=main 在设置页 translationArea 可配） |
| 8 | "取消翻译"冗余 | ⚠️ 见 §2 歧义项 | — |

### 美化项（对齐图1 原插件视觉）

- 顶部加**品牌色头像 + 已登录**行（图1 有；本项目无会员 ⇒ 改为品牌标识 + "简洁模式"可省，
  但可用一个紧凑 header 提升观感）——⚠️ 见 §2 歧义。
- 语言对：两个下拉改成图1 的**圆角胶囊单行**，去掉独立 label。
- 翻译服务：加彩色服务图标（Google/Bing），对齐图1。
- AI 精翻开关：从丑陋方形 checkbox 改为**精致圆角 switch**（`brand-consistent-forms` + `switch` 指南：
  Chrome/Edge 不支持原生 `switch` 属性 ⇒ 保留 `checkbox + role=switch`，用 `appearance:none`
  自定义轨道 + 滑块，`accent-color` 兜底，`:focus-visible` 3:1 焦点环）。
- 卡片圆角 / 间距 / 配色：对照图1，用 `color-mix(in oklab, ...)` 生成 tint，
  维持 4.5:1 文本对比 / 3:1 控件边界对比（color 指南）。
- 功能按钮：对齐图1 的带图标 + 标签的大圆角按钮（当前已是，微调）。

## 2. 歧义项（需用户确认，不擅自决定）

- **本站翻译（site-mode）**：用户标注"冗余删除"，但它是 popup 里**唯一**的
  "始终/从不翻译本站"入口（options 无等价可编辑控件）。删了功能就没入口。
  → 建议：保留但收纳进"更多功能"抽屉（既精简主界面，又不丢功能）。
- **启用 AI 精翻**：用户标注"不建议显示，点ⓘ显示"，但图1 原插件**有**这个开关。
  → 建议：保留（对齐图1），但美化成精致 switch + ⓘ tooltip。
- **取消翻译**：图3标注"冗余删除"，但翻译中取消是常用操作。
  → 建议：保留在抽屉（主界面已不显示），翻译中时启用。
- **顶部品牌行**：图1 有"已登录 + 简洁模式"，本项目无会员功能。
  → 建议：加一个纯展示的品牌 header（图标 + 扩展名），不做登录态（SPEC §3.2 排除）。

## 3. 验收口径

- 真浏览器截图（screencapture 权限已开）对照图1 逐项核对结构 + 观感。
- `npm run test:ui`（popup 12 断言）+ e2e（popup 结构测试）+ check 全绿。
- 不能因为美化破坏已接线的功能（B3-B6 开关、AI精翻、site-mode、主按钮双态）。

## 4. 用户确认结论（2026-11-17）

| 歧义项 | 用户答复 | 最终处理 |
|---|---|---|
| 本站翻译 | 「原插件有没有入口，入口在哪？」 | 源码查证：原版 `hB()` 有 `always-translate-this-site-select`，但在 **More 抽屉(Fm)** ⇒ **移到我们的「更多功能」抽屉**（不删，对齐原版） |
| 启用 AI 精翻小字 | 「看错了，是不显示那段小字，小字移到点击问号之后显示」 | **保留开关**，把 hint 小字移到 ⓘ 图标 tooltip（点/悬停才显示） |
| 取消翻译 | 「原插件就没有，翻译按钮会改为显示原文，参考原插件」 | **删除独立取消按钮**；翻译中主按钮翻转「显示原文」（原版 `oie()` 逻辑：`t==="Translated"\|\|"Error" → show-original`） |
| 顶部 | 「加纯展示品牌行（推荐）」 | 加品牌 header（图标+扩展名），不做登录态/简洁模式 |

## 5. 实施记录（2026-11-17 · 已完成）

### 已落地的结构改动（public/popup.html）

- 加顶部**纯展示品牌行**（`.brand-head`：图标 + 名称 + AI 标），无登录态/简洁模式；
- 语言对：删除「原文语言/目标语言」label，靠下拉值自解释；
- 删除 3 行冗余：`#open-services`（更多翻译服务）、`#mode`（译文偏好）、
  主界面的 `#site-mode`（本站翻译）；
- 状态条 `#page-status` 从顶部移到底部（功能按钮下方）；
- AI 精翻：保留开关，说明小字移到 `#ai-context-info`（ⓘ）点击后展开；
- More 抽屉：把 `#site-mode` 移入（对齐原版 `hB()` 在 Fm() 里的位置），
  删除 `#main-only`「翻译正文」与 `#cancel`「取消翻译」（原版 popup 无）。

### 对应 JS 改动（src/ui/popup/index.ts）

- `modeSelect` → 模块变量 `currentMode`（[A] 按钮通过 `toggle:mode` 维护）；
  `saveSettings()` 不再写 translationMode；
- 移除 `cancelBtn` / `cancelTranslation()` / `#open-services` / `#main-only` 的绑定；
- 新增 ⓘ 说明的 click/keydown（Enter/Space）展开逻辑，含 `aria-expanded`。

### 美化（src/styles/common.css，参照 modern-web-guidance）

- 品牌行、ⓘ 按钮（18px 点击区 + focus-visible）、
  精致圆角 switch（`appearance:none` 轨道+滑块 + `accent-color` 兜底 +
  `:focus-visible` 3:1 + `forced-colors` 系统色兜底）、
  抽屉内 site-mode 选择器、状态条底部轻量样式。
  ⚠️ Chrome/Edge 不支持原生 `<input switch>`（Safari 17.4+ only）⇒ 保留 checkbox+role=switch。

### 验证

- 真浏览器截图 `/tmp/ui-shots/popup.png`：外观对齐图1（品牌行 + 紧凑胶囊 + 服务卡片
  + 精致 switch + 粉红主按钮 + 2 功能按钮 + 底部状态条 + footer）；
- ui-smoke 断言更新（品牌行存在、无会员入口、抽屉动作 >=1）；
- popup 单测适配新结构（4 下拉→3、删取消/正文/深链用例的旧控件引用）。
