# 旧基线重新对齐差异清单与执行计划

> **历史存档（已失效）**：本文件记录旧基线阶段的差异清单，不再作为现行对齐依据；现行基线为 **v1.36.5**（见 SPEC/DESIGN/ALIGNMENT）。


> 2026-11-26 建立。用户确认原版已升级到 **旧基线**（此前"3.5.4"为口误）。
> 目标：重新对齐原版旧基线的 **UI / 配置 / 代码逻辑**；规格明确"不做/改方式"的按规格，
> 其余尽可能复刻。方法论不变：**先源码 → 再对比测试 → 发现差异 → 逐项复刻 → 做完即验**。

## 0. 取证资产（已就绪）

- `recovery-*-unpack/original-*/`：从 Chrome Web Store CRX 解包（163 文件，manifest `version=旧基线`）。
- `recovery-*-unpack/wakaru-unpack/`：7 个 bundle 的 strict + entry-auto 解包树（wakaru 1.14.0）。
- `recovery-*-unpack/README.md`：来源、获取方法、差异概览。
- ⚠️ 混淆器对函数**重新命名**（同名集合 diff 无意义）⇒ 按**代码内容**定位函数，不按名字。
- 截图：`/tmp/ui-legacy/orig-{popup,options}.png` 与 `ours-{popup,options}.png`。

## 1. 差异分类（分母 = 旧基线相对 1.34.4 的变更 + 本项目相对 1.34.4 的既有偏差）

> **进度（2026-11-26 建立 · 2026-12-11 更新）**：v0.0.73 配置出厂值 → v0.0.74 站点规则 808 +
> popup 简洁模式 → v0.0.75 服务排序 → v0.0.76 段落二次切分 → **v0.0.77 modern 设置页外壳
> （用户裁决）** → …… → **v0.0.429 设置页 10/10 页全量复刻完毕**
> （F-349「AI 专家」界面+功能 → F-350 抽屉外壳 → F-351 提示词编辑器 `E7`）。
> `verify:config` 现行基线全绿（2026-12-18：站点规则已从旧基线 808 条迁至 v1.36.5 814 条，
> 单测 **3195/3195**、当前门禁 13 步全绿；历史数字 2734/2734 为当时口径）。
> **剩余**：modern 各分区内容沿用本项目既有设置（规格按新方式实现）；翻译主链路语义差异
> 已核对为纯混淆重命名 ⇒ 核心逻辑未变。
> ⚠️ 原文的「check 1856/1856、e2e 31/31」是**当时**口径，当前见 `package.json` 与 `docs/process/HANDOFF.md` 顶部。

| 项 | 旧基线变化 | 本项目口径 |
|---|---|---|
| `enableSubtitleAutoAdapt` / `enableSubtitleAutoAdaptCheck` / `subtitleAutoAdaptPromptBlockUrls` / `supportedVideoSubtitleSites`(214→215) | 字幕自动适配新增 | SPEC §3.2 视频字幕排除，不实现 |
| 登录 / 会员 / 奖励横幅 / 账户信息 / 立即登录 | UI 大面积会员化 | SPEC §3.2 登录会员排除 |
| 文档翻译 / 文本翻译 / AI Write / 输入框翻译 | options 导航新增入口 | SPEC §3.2 排除 |
| `browser-translator` 服务 | 新服务（group=pro，依赖浏览器内置 Translator API / 需下载语言模型） | SPEC §3.1 引擎范围（Google/Bing + 自定义 AI）不含浏览器内置翻译 API ⇒ 不实现；仅在 schema 服务顺序里保留 id 作配置保真 |
| `runtimePressureToast` | 性能压力提示（出厂 false） | 出厂关闭，默认无影响；不实现 toast（本项目无 toast 通道） |
| `articleTerminologyPreparationNoticeCheck` | 术语准备提示（出厂 false） | 出厂关闭；按术语库现有实现决定 |
| `translationServices.*.name/proModel`（Gemini 4 Neon / GPT-6.2 Sol / Qwen3.8-Flash） | 服务端运营数据（`translationServices.*` 在 verify:config 整体豁免） | 本项目 `src/shared/providers/catalog-data.ts` 是 SPEC §4.3 自定义提供商目录，与之无关 ⇒ 不搬运 |

### B. 配置字段（出厂值变更 / 新增，需逐项对齐 schema）

| 字段 | 1.34.4 | 旧基线 | 影响 | 处理 |
|---|---|---|---|---|
| `sameLangCheck` | `true` | **`false`** | 默认不再弹同语言 toast | 改 schema 默认值（判定逻辑已对齐） |
| `defaultTranslationServicesOrder` | 22 项 | 23 项 | 服务排序/显隐 | 与 F-043 的 `defaultTranslationServicesOrder` 缺口合并处理 |
| `settingsPageVariant` | 无 | `"legacy"`（用户可切 modern） | 决定 options 布局 | **见 C.1** |
| `generalRule.paragraphGroupingRules` | 无 | `[]` | 空数组默认不生效 | schema 登记（配置保真），逻辑按 `bye()` 复刻（低优先） |
| `generalRule.advanceMergeConfig` | 2 项 | 3 项 | AB 灰度，D-001 不实现 | schema 登记即可 |
| `advanceMergeConfig` | 29 项 | 30 项 | 同上 | 不实现 |
| `accurateConfigs.AO3.enableAIContext` | 无 | `true` | 精准配置，默认未消费 | 核对后登记 |
| `translationServices.google.retry` | 1 | 2 | Google 重试次数 | 消费点核对后对齐 |
| 模型名 / 型号（gemini-max / openai-max / qwen-pro） | 旧 | 新（Gemini 4 Neon / GPT-6.2 Sol / Qwen3.8-Flash） | 目录显示 | 按模型清单更新（需核对是否属厂商标注） |
| `translationServices.browser-translator.*` | 无 | 新服务字段 | 见 A | 按 §3.1 决定 |

### C. UI 差异（截图比对，modern 布局为 旧基线主界面）

#### C.1 options 整体布局（最大项）
- 旧基线默认展示 **modern**：左侧分组导航（基础功能 / 翻译入口 / 服务及能力 / 便捷操作）、
  顶部搜索框（⌘K）、账户信息区、登录 banner、底部「安装手机 APP」「旧版设置页」。
- 本项目是 1.34.4 的 10 项通览式布局（恰好对应 旧基线的 `legacy` 模式）。
- **决策（2026-11-26，用户裁决）：已复刻 modern 布局外壳**（v0.0.77，F-088）——
  完整复刻外壳，但 SPEC §3.2 排除的功能（字幕/漫画/悬浮球/输入/AI Write/圈选/账户会员）
  标 disabled 不出现；规格明确按新方式实现的 UI（本项目设置内容）沿用既有实现。
  `options-modern.html` 为新入口，`options.html` 侧栏可切换。

#### C.2 popup
- 新增顶部「简洁模式」开关（旧基线新控件）。
- 服务行带图标；AI 专家 / 启用 AI 精翻 改为折叠区（旧基线视觉变化）。
- 快捷键标注 `⌥+A`（原版），本项目 `⌥+⇧+T`（有意差异，避免与本机原版冲突）。
- 登录奖励横幅（SPEC 排除）。
- 「翻译」按钮文案变化不大；底部「隐私持续保护中」(SPEC 排除)。

### D. 代码逻辑（需按代码内容定位，逐函数对照）

| 子系统 | 旧基线证据 | 本项目现状 | 优先级 |
|---|---|---|---|
| `sameLangCheck` 出厂 false | `entry.js:26123`（`e.config.sameLangCheck === true`） | 判定语义已对齐，默认值旧 | 高（配置） |
| `paragraphGroupingRules` | `entry.js:18550` `bye()` / `:23008`；出厂空 ⇒ 默认不生效 | 无 | 低（配置保真） |
| 翻译主链路（扫描/分批/请求/渲染） | bundle +7%，新增 ~495 函数（多数为会员/字幕/新服务） | 基于 1.34.4 | **需逐函数按内容定位后判断**（可能大多属 A 类） |
| 服务排序/显隐 | `defaultTranslationServicesOrder` 22→23 | 零消费（F-043 已登记） | 中（与 B 合并） |

## 2. 执行顺序（一次一件，做完即验）

1. **纯配置默认值**：`sameLangCheck` → false、模型清单更新、`google.retry`→2、新字段 schema 登记（paragraphGroupingRules / settingsPageVariant / runtimePressureToast / 字幕字段只在 schema 保真、不接空壳）。验证：`verify:config` + 单测。
2. **popup UI**：补「简洁模式」开关 + 服务行图标 + 折叠区形态（按源码逐字取证）。验证：截图比对 + UI smoke。
3. **options 布局**：评估 modern 布局复刻范围，先做导航与分区结构，再逐分区补字段。验证：截图比对。
4. **代码逻辑**：按代码内容定位 旧基线相对 1.34.4 真正影响翻译主链路的函数差异，逐项复刻 + 对比测试。
5. **服务排序**：与 `defaultTranslationServicesOrder` 一起接（注意不破坏"配置的服务必须可用"硬要求）。

## 3. 每轮验收（沿用既有口径）

`npm run check`（单测/类型/配置/i18n/parity）+ `npm run test:e2e` + `npm run test:ui` +
真浏览器截图与原版逐张比对 + 对比矩阵（涉及翻译主链路时）。版本按 patch 递增，四处一致。
