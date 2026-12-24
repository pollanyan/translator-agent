# Options 设置页精修方案（2026-11-17 · 对齐原版 + 美化）

> 用户要求：Popup 搞完后继续 Options，遵循方法论（先读规格+源码取证 → 对比验证 → 改代码）。
> 依据：只读审计清单（子代理，2026-11-17）+ 真浏览器截图 `/tmp/ui-shots/options.png`
> + 规格 `UI-REPLICA-PLAN.md §1` / `SPEC.md §4` / `DESIGN.md §16`
> + 原版 `~/translator-agent-original-plugin/styles/{options,pico}.css` + `options/entry.js`。

## 0. 现状（截图观察）

Options 当前"小而密、横线多"，像后台管理表格；且可见开发文案
（「配置按原插件 v1.34.4 字段对齐」「类名取自 src/styles/inject.css」等）。

## 1. 本轮范围（按严重度，量力而行，不盲目全做 17 项）

### P0 真 bug（必做）

| # | 问题 | 修法 |
|---|---|---|
| 1 | `cai-save`/`cai-restore`（操作自定义模型字段）却在 `pane-catalog`（第三方 Tab）；`pane-custom` 反而无 AI 按钮 | 把这组按钮移到 `pane-custom` 的 AI 块内 |
| 2 | `cai-assistant` 下拉永远为空（只填充了 `a-assistant`） | `renderAssistantOptions()` 同时填充 `cAiFields.assistant` |
> ⚠️ **现状（v0.0.101 起）**：第 3 项的「站点区域」下拉已**整体删除**（不再加徽标）——
> 区域体现在提供商名称与 API 地址里，另一站地址由 `alternateBaseUrl` 提示。
> 见 `ALIGNMENT-ORIGINAL.md` F-111。以下保留为当时的方案流水。

| 3 | 「站点区域」下拉零消费（resolver 不读 region） | 按铁律加「开发中」徽标 |
| 4 | 主题/字体在基本设置卡，保存却在术语库卡 | `saveGeneral()` 一并写 `translationTheme`/`selectTranslationFont`/`enableTranslationTheme` |

### P1 观感（必做，对齐原版 + modern-web-guidance）

| # | 问题 | 修法 |
|---|---|---|
| 5 | `.row` 三子项（label/field/hint）flex 布局，控件被挤中间、说明占右列，逐行分隔线密集 | 改 CSS：`.field` 靠右单列，`.hint` 与 label 同列（flex column 包 label+hint）；去逐行 border，改原版 `padding:1rem 0` 舒展间距 |
| 6 | 原生方形 checkbox（原版是圆角 switch） | options 的 `role=switch` checkbox 套用 Popup 已做的精致 switch 样式（复用） |
| 7 | 开发口径文案泄漏（源码路径、内部实现说明） | 改为产品化文案（保留信息量但去掉「原版/源码/class名」字样） |
| 8 | 主题选择器显示 camelCase id（`dashedBorder` 等） | 用 i18n 友好名映射（新增 24 主题键或规则化显示） |

### P2 本轮不做（登记）

- 服务列表状态点、基本设置加翻译服务下拉、重试策略下拉、站点规则增删编辑、
  深色模式手动覆盖、搜索隐藏面板过滤、标题联动、死 CSS 清理 —— 工作量/风险大，
  且部分属规格缺口而非 UI bug，本轮聚焦 P0+P1，**逐项登记到 ALIGNMENT**，不摆空壳。

## 2. 验收口径

- 真浏览器截图对照原版观感（舒展卡片、switch、无开发文案）；
- `check` / `test:ui` options 16 断言 / e2e 30/30 全绿；
- 不破坏已接线功能（服务配置、AI 设置、导入导出、快捷键只读）。

## 3. 实施记录（2026-11-17 · 已完成 P0 + P1）

### P0 真 bug（已修）

1. `cai-save`/`cai-restore`/`cai-status` 从 `pane-catalog`（第三方 Tab）移到
   `pane-custom`（自定义 Tab）——此前操作自定义字段的按钮却在第三方 Tab，
   自定义 Tab 反而无保存入口。
2. `renderAssistantOptions()` 同时填充 `a-assistant` 与 `cai-assistant`，
   此前 `cai-assistant` 永远是空下拉。
3. `#b-region-row`（站点区域）加「开发中」徽标——`region` 仅配置保真，
   resolver 不读，运行时零消费，按「不实现不空壳」标注。
4. `saveGeneral()` 一并写 `generalRule.translationTheme`（含启用态）与
   `selectTranslationFont`——此前这些在 `#general` 卡却由术语库卡的 `#p-save`
   才落盘，点本卡「保存通用设置」改主题不生效。

### P1 观感（已修）

5. 新增 `.section .row` 布局：label+hint 同列、控件靠右单列，去逐行分隔线，
   `padding:14px 0` 舒展间距（对齐原版 `.nav-left/.nav-right` + padding:1rem 0）。
6. 14 个 options checkbox 加 `role="switch"`，复用 Popup 的精致圆角 switch 样式
   （`.section input[role=switch]`，含 focus-visible + forced-colors 兜底）。
7. 清理 11 处开发文案（i18n source + HTML fallback）：「原版 browser.xxx」、
   「类名取自 src/styles/inject.css」、「原版基类 {limit:7...}」、
   「translator-agent · 配置按原插件…」等改为产品化表述；删 7 个失效 i18n 键。
8. `themeLabel()` 规则化驼峰→友好名（`dashedBorder`→`Dashed Border`）。
9. `#panel-title` 随导航/滚动联动（`setPanelTitle()` 在 setActive 中调用）。

### 验证

- 真浏览器截图 `/tmp/ui-shots/options.png`：观感从「小而密的后台表格」变为
  「舒展的设置卡片」（圆角 switch、无横线、说明与标题同列、产品化文案）；
- `npm run check` 1502/1502、`test:e2e` 30/30、`test:ui` options 16+12、
  lint/format/build 全绿；i18n 22 语言 × 252 键 0 死键。

### P2 本轮未做（登记，非 UI bug）

服务列表状态点 / 基本设置加翻译服务下拉 / 重试策略下拉 / 站点规则增删 /
深色模式手动覆盖 / 搜索隐藏面板过滤 / 死 CSS 清理 —— 属规格缺口或低优先级，
逐项留作后续，不在本轮「UI 精修」范围。
