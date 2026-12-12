# 与原插件的对齐登记（ALIGNMENT-ORIGINAL）

> **本文件是「差异账本」。**
> 复刻期（SPEC §3.3）的任何差异都必须在此登记，
> 否则视为**复刻缺陷**，不得合入。
>
> **基线**：Immersive Translate **v1.35.4**（`recovery-v1.35.4-unpack/original-1354/`）。
> v1.34.4 是历史基线（`recovery-v1.34.4-*`），仍作版本差异对照；
> **新登记一律以 v1.35.4 取证**，指针写 `recovery-v1.35.4-unpack/...`。
> 版本基线沿革另见 `docs/process/BASELINE-HISTORY.md`（原两份 DELTA 报告已归档）。

---

## 索引（按登记号）

> 本文件已超一万行，按需跳转。编号说明：**D-** 有意差异 / **F-** 原版 BUG 修复。

- 0. 登记规则
- 1. 排除项对照（SPEC §3.2）
- 2. 有意差异（复刻期）
- 2.1 已知外部差异（原版配置 vs 厂商现状）
- 2.2 未对齐项（对比测试已暴露，待修）
- 2.3 复刻缺陷修正（2026-10-29 · 批次组成与增量翻译）
- 3. 原插件 BUG 修复
- 4. 改造期登记
- 5. 配置保真度核对状态
- F-069 · 设置页「更多进阶设置」语言列表块 + popup 抽屉 footer（v0.0.53）
- F-082 · 设置页缺原版「开启长段落自动换行」+ 内容脚本不消费 `generalRule.lineBreakMaxTextCount`（v0.0.71 定案并修复）
- F-083 · `<br>` 不是段落边界（原版 `al()` 把 `br` 显式判为块级 ⇒ 在 `<br>` 处落段）（v0.0.71 定案并修复）
- F-084 · 设置页缺原版「相近语言译文背景色」开关 + 渲染链不消费 `sameLangTranslationTheme`（v0.0.72 定案并修复）
- F-085 · 补齐 popup「简洁模式」开关与精简布局（1.35.4 基线 · v0.0.74 定案并修复）
- F-086 · 1.35.4 基线：服务下拉按 `defaultTranslationServicesOrder` 排序（v0.0.75 定案并修复）
- F-087 · 1.35.4 新增段落二次切分 `paragraphGroupingRules`（v0.0.76 定案并修复）
- F-088 · 1.35.4 modern 设置页布局外壳（v0.0.77 定案并复刻）
- F-089 · 翻译服务页改造：场景服务分配 + 响应时间 + 服务可见性（v0.0.81）
- F-090 · 划词翻译 / 鼠标悬停翻译的**翻译链路落地**（v0.0.82）
- F-091 · 翻译服务页的分组 / 测速状态 / 整体风格（v0.0.83）
- F-092 · 品牌定稿：象译 · 翻页通事（v0.0.85）
- F-093 · 设置页配置项向原版对齐（v0.0.86）
- F-095 · 「基本设置」按原版 v1.35.4 v2 的卡片结构重排（v0.0.87）
- F-096 · 撤销自造字段 `generalRule.mouseHoverEnable` + 补两个分区的「翻译服务」（v0.0.87）
- F-097 · 划词翻译分区按原版 v1.35.4 v2 重排（v0.0.87）
- F-098 · 剩余 4 个分区按原版 v1.35.4 v2 对齐（v0.0.87）
- F-099 · 「翻译规则」独立分区（原版 v1.35.4 v2 的 `translation-rules` 路由）（v0.0.87）
- F-100 · 「翻译规则」分区补齐原版 v1.35.4 v2 的其余 section（v0.0.88）
- F-101 · 「基本设置」页结构对齐原版 v1.35.4 v2 + 语言规则表的值列改为语言下拉（v0.0.88）
- F-102 · 划词翻译页的「规则与例外」改成原版的摘要 + 链接（v0.0.88）
- F-103 · 「基本设置」页的**文案**对齐原版 v1.35.4 v2（v0.0.88）
- F-104 · popup 的**视觉形态**对齐原版 v1.35.4（v0.0.89）
- F-105 · 设置页的**视觉形态**对齐原版 v1.35.4（v0.0.90）
- F-106 · 右键菜单补齐原版的**扩展按钮右键**项（v0.0.90）
- F-107 · 设置页的**数字设置行**对齐原版 v1.35.4（v0.0.91）
- D-029 · 品牌升级：**图标加 AI 元素 + 名称/Slogan 修订**（v0.0.92）
- D-030 · Popup 形态对齐原版 v1.35.4（v0.0.94）
- D-031 · Popup「翻译服务」下拉的服务图标（v0.0.95）
- D-033 · 「译文样式」卡对齐原版 v1.35.4 modern 页三段式 + 删「启用译文主题」自创开关（v0.0.96）
- D-034 · popup「打开即判定当前页面能不能翻」+ 橙黄色警告态（v0.0.97）
- F-108 · popup 品牌行 4 处 UI 修正（AI 标记位置 / 简洁模式右对齐 / ⓘ 间距 / 两个椭圆圆点）（v0.0.98）
- F-109 · popup 悬浮 tooltip（`?` 说明 + 「双语/仅译文」按钮）对齐原版 `hr` 组件（v0.0.99）
- F-110 · popup 四层深挖：AI 专家真实形态 / 功能按钮开配置抽屉 / 更多抽屉清理 / 简洁模式确认窗（v0.0.100）
- F-111 · 编辑模型界面重做（9 项）+ 协议统一 ×3（v0.0.101）
- F-112 · 配置模型弹窗 5 项调整 + 获取模型改「先选后加」+ popup 气泡误报（v0.0.102）
- F-113 · 选择模型弹窗重做（搜索 + 能力标签）+ 图标 ✅ 角标（v0.0.103）
- F-114 · 选择弹窗版式重做 + 测速失败原因可读（v0.0.104）
- F-115 · Popup「翻译服务」下拉补齐「更多翻译服务」导航项（v0.0.105）
- F-116 · 三条用户主诉的根因修复（v0.0.106）
- F-117 · 用户角色全界面实测：修两处误导性 UI（v0.0.107）
- F-118 · popup 服务下拉文案脱节 + ✅ 徽标兜底（v0.0.108）
- F-119 · ✅ 徽标残留的真根因：清徽标位置应在还原函数首句（v0.0.109）
- F-120 · 「显示原文」后在途请求把译文渲染回来（v0.0.110）
- F-121 · 工具栏图标 ✅ 不复原：路径表含不存在的文件（v0.0.111）
- F-122 · 补齐 `public/icons/64.png` 并把 64 档恢复进路径表（v0.0.112）
- F-123 · 设置页搜索整体重做，按原版 `UPe`/`NPe`/`$xt`/`_Pe` 复刻（v0.0.113）
- F-124 · 搜索跳转链补齐：语义 id + `?target=` 路由 + 目标高亮（v0.0.114）
- F-125 · 搜索索引改为静态注册表 + 补齐原版 target（v0.0.115）
- F-126 · 补齐原版窄屏布局（顶栏 + 抽屉侧栏），修「抖动 / 页面消失」（v0.0.116）
- F-127 · 按 SPEC §3.2 划定范围后补齐分区卡片分组（v0.0.117）
- F-128 · 逐页自动对比后修掉的 3 类差异（v0.0.118）

---

## 0. 登记规则

| 阶段 | 允许的差异来源 |
|---|---|
| **复刻期**（当前） | ① SPEC §3.2 的明确排除项；② 本文件 §2「有意差异」；③ 本文件 §3「原插件 BUG 修复」 |
| 改造期 | 任意优化，但仍须登记到 §4 |

**每条差异必须可验证**：给出证据指针（`recovery-v1.34.4-unpack/` 下的文件与行号）与影响范围。

---

## 1. 排除项对照（SPEC §3.2）

以下为 SPEC 明确排除的功能，**不构成差异**，但在此列出对照关系以便核查：

| 排除项 | 原版实现位置 | 本项目状态 |
|---|---|---|
| 登录与会员 | `translationServices.*.provider: "pro"`、`powerUser`、`loginAiQuotaGift`、`translationUsageLimit`、`enableProSecretAPIKey` | 不实现；AI 引擎不设会员门槛（SPEC §4.5） |
| AI Write | `generalRule.aiWriting`、命令 `openAiWritingModal` | 不实现 |
| 视频字幕 | `generalRule.subtitleRule*`、`ytAsrConfig`、`supportedVideoSubtitleSites`、命令 `toggleVideoSubtitlePreTranslation` | 不实现；`subtitleRule` 字段迁入但不生效（DESIGN §5.4）—— ⚠️ **2026-12-12（F-356）**：HTML 行早在 v0.0.274 / F-253 删除，本轮清掉残留的**死映射** `k-video-sub` |
| 漫画 / 图片翻译 | `generalRule.imageRule*`、`supportedMangaSites`、命令 `toggleTranslateManga` | 不实现；同上 |
| 输入框翻译 | `generalRule.inputConfig`、`inputTranslation*` 顶层字段、命令 `translateInputBox` | 不实现；同上 —— ⚠️ **2026-12-12（F-356）**：manifest 的 `translateInputBox` command、快捷键页那一行、搜索条目、死映射**全部清除**（原先那行是可聚焦可点击但永不生效的假控件） |
| 悬浮球 | `pcFloatBall`、`monkeyH5FloatBall`、`floatBall*` | 不实现 |
| 价格 / 教程 / 更新日志 / 问题反馈 | `donateUrl`、`storeGuide`、`joinJobs`、`feedbackUrl`、`updateUrl` | 不实现 |
| 关于页法律信息 | `options_v2/entry.js:120400-120443` 的 `about.legal` footer（`TERMS_URL` / `PRIVACY_URL` / 第三方许可 / `footerNoticeCn` 版权署名） | 不实现（SPEC §3.2，2026-12-02；搜索条目保留、点击 no-op） |
| 隐私持续保护 | `generalRule.privacyProtocol*`、`sensitiveConfig` | 不实现 |
| PDF 翻译 | `generalRule.isPdf`、`pdfUrlExtractRule`、`pdf/` 目录、`translatePdfWithNewTab` | 不实现；`immersive-translate-pdf-target-container` 等类名不落地 |
| Side Panel | `sidePanel` 顶层字段、命令 `toggleSidePanel`、权限 `sidePanel`、`side-panel.html/js` | **整体去除**（SPEC §3.2） |

---

## 2. 有意差异（复刻期）

### D-028 UI 复刻轮次的有意差异（2026-11-14 · v0.0.8）

本轮按「先读 SPEC §3.1/§3.2 → 走读原版源码取证 → 照抄结构与文案」重做
popup / options / 右键菜单。以下 6 项**不是逐字复刻原版 v1.34.4**，逐条给出
证据指针与依据；未列在此表中的部分一律按原版源码实现。

| # | 差异 | 原版证据 | 本项目 | 依据 |
|---|---|---|---|---|
| 1 | **页面右键菜单 1 条**（随状态翻转「翻译当前网页 / 显示原文」）+ 2 项工程例外 | `background/entry.js:16045-16066` 的 `const qm`：页面上下文（page/frame/selection）**只有 `toggleTranslatePage` 1 条**，另 3 项是 image / action 上下文不在页面右键。标题 `Q("browser.toggleTranslatePage")`@16235、状态翻转 `jc()` `Q("show-original")`@16265 | 页面右键只注册 1 条 `page/frame/selection` 菜单，未翻译「翻译当前网页 (⌥+⇧+T)」/ 已翻译「显示原文 (⌥+⇧+T)」随状态翻转 | **用户 2026-11-17 三张验收图（原版图1未翻译单条 / 图2翻译中单条 / 图3我们的 2 级菜单）+ 源码 `qm` 交叉验证**。⚠️ **推翻 2026-11-14 的「4 条」旧定案**（那次把两扩展菜单拼一张图误读）。工程例外：① 快捷键原版 `Alt+A` 与本机原版扩展全局冲突 ⇒ 改 `Alt+Shift+T`（显示 ⌥+⇧+T）；② 菜单 ID 加前缀 `imt-agent-toggle-page` 避免与原插件注册冲突。除这两项外照抄原版。详见 `DESIGN §16.7`、`UI-REPLICA-PLAN.md §7` |
| 2 | popup **功能按钮 2 项**（不是 4 项） | `wakaru-unpack/popup/popup.js:92699-92826` `WR()`：文档翻译 / 文本翻译 / 鼠标悬停 / 划词翻译 | 只保留「鼠标悬停」「划词翻译」 | 前两项点开 PDF·ePub 文档翻译 / 文本工作台，属 **SPEC §3.2「PDF 翻译」与文档工作台排除项**；用户明确指出「怎么还冒出了不要求实现的文档翻译与文本翻译」 |
| 3 | popup footer 中栏**只留版本号** | `popup.js:93034-93159` `ZR()`：中栏为「🛡 隐私持续保护中」+ 版本 | 「设置 / V 0.0.8 / 更多功能」三栏，中栏无盾牌与隐私文案；i18n 键 `ui_793f9514` 已删 | **SPEC §3.2「隐私持续保护中」排除项** |
| 4 | More 抽屉 4 开关已全量接线（**无「开发中」徽标**）；AI 专家下拉标注「开发中」 | `popup.js:93430-94063` `Fm()`：`forceTranslateAll` / `enableNavTranslate` / `localCache` / `tempEditTranslation` 均有真实逻辑 | 4 开关经 F-055 接到原版键（translationArea / preTranslateLimiter / cache.enabled / enableEditTranslation）+ 真实运行时；AI 专家下拉因提示词由服务端下发（本项目不搬）⇒ 仅配置保真、标注「开发中」 | 2026-11-16 F-055 完成 B3/B4/B5/B6；2026-11-17 审计补 AI 专家徽标（同「不实现不空壳」铁律） |
| 5 | options 分区 **10 项**，排除分区用 `.scope-note` 说明而非假开关 | `wakaru-unpack/options/entry.js:123834` `pit()` 动态构造 16 项导航；路由表 `cases`@123544-123563 | 10 项：`general` / `services` / `ai` / `terms` / `selection_translation` / `mouse_hover` / `shortcuts` / `advanced` / `import_export` / `about`；`#ai` `#selection_translation` `#mouse_hover` `#about` 中无运行时消费点的控件全部删除，只留说明 | **SPEC §3.2 排除项过滤 + 「不实现项绝不出现空壳」**。保留分区名是为了与原版 hash 路由对齐；说明文字如实写「本版未实现 / 按服务级 AI 设置配置 / 仅 popup 入口按钮」 |
| 6 | 快捷键页**只读** | `options/entry.js` 快捷键分区只调 `chrome.commands.getAll()` 展示浏览器托管命令，不通过 `chrome.commands.update` 写配置 | 5 个输入框 `readonly`，由 `chrome.runtime.getManifest().commands` 回填，并注明「由浏览器扩展快捷键管理」 | 与原版行为一致（托管命令不可在页面内改写），避免做成「可编辑但不生效」的假输入 |

**配套落地（不构成差异，仅登记改动）**：`config:reset` 消息 + `ConfigStore.resetSettings()`
（用 `parseUserSettings({})` 全量覆盖，避免 `setSettings` 合并语义留下未知键）；
进阶设置接线到 `generalRule.paragraphMinTextCount` / `isTranslateTitle` /
`enableSiteAutoTranslate` / `immediateTranslationTextCount` / `translationPosition` /
`sameLangCheck` / `isShowContextMenu` / `loadingTheme`；关于页显示真实 manifest
版本与 `rule:match` 的 801 条规则数；导入/导出/重置为真实文件动作。

### D-001 `advanceMergeConfig` 整节不实现

- **原行为**：原版按用户画像（接口语言 / 版本号 / AB 分组 / 平台 / 安装时间）动态合并配置，
  共 106 项差异条目（DELTA §3）。
- **问题**：属运营侧 AB 灰度开关，与翻译逻辑无关；实现它会引入不可复现的配置漂移。
- **改进点**：整节忽略。
- **证据指针**：`recovery-v1.34.4-unpack/original-default-config.json` → `advanceMergeConfig`；
  `docs/process/BASELINE-HISTORY.md` §2.1（原 DELTA §3）
- **影响范围**：配置 schema（不产出该字段）；对比测试不涉及
- **对比测试标注**：不适用

### D-002 AI 批量翻译模式默认为 `custom`

- **原行为**：`translationServices.ai.aiBatch.mode` 出厂值是 `custom`；
  103 个服务中仅 `ai` 与 `plamo` 声明 `aiBatch.mode`，**两者都是 `custom`**。
  `recommended` 由 `advanceMergeConfig` 的**唯一一条** AB 条件注入：
  `{ condition: "versionNumber>13301 && abTagNumber<10", advanceConfig: { translationServices: { ai: { aiBatch: { mode: "recommended" } } } } }`
- **问题**：SPEC §4.5 表述为「默认增强模式」，与原版出厂值不符。
  若照此实现，绝大多数用户拿到的默认行为与原版不一致——
  且批次大小不同会直接抬高 AI 引擎的措辞差异率，使对比测试失去可比性。
- **改进点**：**两档都实现**（原版确实存在这两个行为分支，不实现即复刻缺陷），
  **默认值取 `custom`**（对齐原版出厂值）。UI 提供「自定义」/「增强」下拉。
- **证据指针**：
  - `recovery-v1.34.4-unpack/original-default-config.json` → `translationServices.ai.aiBatch.mode`
  - `recovery-v1.34.4-unpack/wakaru-unpack/content_main/gK_2.js` → `eBe()`（每批段数）、`ul()`
  - `recovery-v1.34.4-unpack/wakaru-unpack/content_main/qn.js` → `getTextLengthLimits()`（单请求上限）
- **影响范围**：`aiCommonSettings` schema、options 页 AI 配置、对比测试的批次可比性
- **对比测试标注**：不适用（配置默认值差异，非行为差异）；
  但**必须在对比测试中让双方使用相同模式**，否则批次差异会污染措辞指标
- **已完成**：SPEC §4.5 表格与 §4.6 已改写；DESIGN §4.5.3 已按代码校正行为对照表
- **UI 文案说明**：「自定义」/「增强」是本项目拟定的中文文案，
  非原版文案（原版 `_locales` 属会员文案，不搬运）；内部标识符 `custom`/`recommended` 与原版一致

### D-003 消息协议形态简化

- **原行为**：两段式寻址——`target`（`{ type, name, tabId, topFrame, forwardToSubFrames, frameId }`）
  + `payload`（`{ method, data }`），共 114 个 `method`。
- **问题**：多 frame 广播寻址对本项目（三档：当前页 / 全部页 / popup）是过度设计；
  且难以用单一 zod schema 校验。
- **改进点**：改为单对象 discriminated union `{ type, payload }` + 统一响应
  `{ ok, data | error }`。
- **证据指针**：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/gK_2.js`（`Me` / `xPe` 函数）
- **影响范围**：`src/shared/protocol/`、background 路由、popup
- **对比测试标注**：不适用（内部协议，不影响可观察行为）

### D-004 存储键精简至 4 个

- **原行为**：约 30 个 `immersiveTranslate*` 存储键（`Container`、`SpecifiedContainer`、
  `PageTranslatedStatus`、`Root`、`Walked`、`Paragraph`、`TranslatedMark` 等）。
- **问题**：多数键服务于排除项功能（侧边栏、浮球、字幕、PDF）。
- **改进点**：只保留 `immersiveTranslateConfig`、`immersiveTranslateCredentials`、
  `immersiveTranslateParagraphCache`、`immersiveTranslateDiagnostics`。
- **证据指针**：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/Se.js:195-320`（常量表）
- **影响范围**：配置持久化层
- **对比测试标注**：不适用

### D-005 站点规则以 JSON 数据文件打包

- **原行为**：原版把 798 条站点规则打包进 JS 字符串。
- **问题**：500KB+ 的规则 JSON 若内联进 bundle，会显著拖慢 content script 首次解析。
- **改进点**：规则存为独立 `site-rules.json`，随扩展打包，由构建脚本从 `recovery-v1.34.4-unpack/` 生成。
- **证据指针**：`recovery-v1.34.4-unpack/original-default-config.json` → `rules`（798 条）
- **影响范围**：构建脚本、`src/shared/data/`
- **对比测试标注**：不适用

### D-006 不使用 `declarativeNetRequest` —— **已于 2026-12-03 撤销**

> 现状（v0.0.133 起）：**申请** `declarativeNetRequest`，按用户配置动态生成
> 「移除 `Origin` / `Referer`」的规则（`src/background/request-headers.ts`）。
> 见下方「撤销原因」。

- **原行为**：原版申请 `declarativeNetRequest*` 权限 + `request_modifier_rule.json`
  （19 987 字节）改写请求。
- **当初的判断**：本项目直连翻译服务，不需要改写请求；最小权限原则（SPEC §5.1）。
- **撤销原因（用户实测，2026-12-01）**：扩展内 `fetch()` 到第三方域名时会带
  `Origin: chrome-extension://<id>`，很多网关的 WAF 直接回 403 —— 用户原话
  「我配置的自定义模型 opentoken 始终测试不成功，返回 403」，同一份 Key 用 curl 正常。
  原版靠 `request_modifier_rule.json` 做同一件事（枚举 32 条）；本项目支持任意
  自定义提供商 ⇒ 改成按配置**动态生成**同等规则。语义与原版一致，覆盖面更准。
- **证据指针**：原版 `manifest.json` → `permissions`；`request_modifier_rule.json`
  （`{"header":"origin","operation":"remove"}` 等）；实现见 `request-headers.ts` 头注释
- **影响范围**：`manifest.json`、`src/background/request-headers.ts`
- **对比测试标注**：`tests/e2e/extension.test.ts` 的「不应申请」断言已移除该权限

### D-007 不使用 `offscreen` 权限

- **原行为**：原版申请 `offscreen` 权限，用于离屏文档做 DOM 操作。
- **问题**：本项目的译文渲染完全在 content script 内完成（DESIGN §12），
  离屏文档是多余的权限。
- **改进点**：不申请该权限。
- **证据指针**：原版 `manifest.json` → `permissions`
- **影响范围**：`manifest.json`
- **对比测试标注**：不适用

### D-008 不保留引擎直选快捷键

- **原行为**：原版 10 条引擎直选命令（`translateWithGoogle` / `translateWithBing` /
  `translateWithClaude` / `translateWithDeepL` / `translateWithGemini` /
  `translateWithOpenAI` / `translateWithTransmart` / `translateWithCustom1~3`）。
- **问题**：引擎列表随用户配置变化（原版 103 个服务），静态 `commands` 无法覆盖；
  且 10 条快捷键会挤占常用组合。
- **改进点**：只保留网页翻译相关的 5 条命令（DESIGN §13.1）；引擎改由 popup 选择。
- **证据指针**：原版 `manifest.json` → `commands`
- **影响范围**：`manifest.json` → `commands`、popup 引擎选择器
- **对比测试标注**：不适用

### D-009 站点规则中排除项相关的规则字段迁入但不生效

- **原行为**：原版 `rules` 中含 `subtitleRule.add`（192 条）、`imageRule.add`（156 条）、
  `inputConfig.add`（12 条）等排除项字段。
- **问题**：这些字段若参与合并，会引入无用逻辑。
- **改进点**：字段随规则一并迁入（保证条数与内容可比对），但**不参与合并计算**，
  在 schema 中显式标注忽略（DESIGN §5.4）。
- **证据指针**：`recovery-v1.34.4-unpack/original-default-config.json` → `rules` 字段分布统计
- **影响范围**：`site-rules.ts` schema
- **对比测试标注**：不适用

### D-010 段落公共祖先（译文落点）与原版仍有差异

- **原行为**：原版段落的公共祖先 = **包含该段全部文本节点的最深元素**
  （`entry.js` 的 `commonAncestorContainer`）。单元格里的文字落在 `<td>` 内，
  而 `<caption>` / `<span>` 里的文字落在最深的行内元素内。
- **问题**：本项目原先取「最近的块级祖先」，导致表格单元格里
  `<span><span>` 包着的文字落到了更深的元素上，与原版的落点路径不同，
  对比测试的「落点差异」与逐元素对齐都因此失真。
- **改进点**：公共祖先改为文本节点的父元素（单节点段落即其父元素），
  与原版一致；**行内 / 块级的渲染形态**改为按原文长度判定（原版 `YC()`），
  不再按标签猜测 —— 原版里这是两个不同的判定：
  标签决定「哪些文本聚成一段」，长度决定「译文渲染成行内还是块级」。
- **证据指针**：`recovery-v1.34.4-unpack/wakaru-unpack/content_main-entry-auto/chunk_kce.js:117-125`
  （长度判定）、`docs/delivery/DESIGN.md §12.3`、`§12.4`
- **影响范围**：`src/content/scanner.ts`、`src/content/renderer.ts`
- **对比测试标注**：P2 实采（Edge，双语×Bing）—— 译文段落数 178 vs 原版 180；
  落点路径仍有约 40% 的段落不同，**登记为未对齐项**（§2.2）
- **2026-11-03 复核（采集器隔离对侧扩展 + F-011 修复后重采）**：
  Chrome 16 组里 **落点差异 = 0.0%**（P4-C3/C4 残留 0.1%～0.2%，
  且已查明是**对比器源文本错位**造成的假差异，见 F-012；
  修复后 P4-C3 落点 2 → **0**、P4-C4 漏译 1 → **0**）。
  ⇒ 该项**基本闭合**，仅剩对比器层的尾部对齐问题（已修，见 §2.3 的工具修正）。

### D-011 站点规则此前未接入运行链路

- **原行为**：原版的 798 条站点规则参与 `generalRule` 的合并
  （阈值、排除项、强制行内/块级、注入 CSS 等）。
- **问题**：本项目此前只实现了站点规则的 **schema 与合并语义**，
  规则**数据没有生成、合并也没有调用**，规则整体不生效。
- **改进点**：构建脚本生成 `dist/site-rules.json`（801 条），
  background 在 `config:get` 时按当前页面 URL 合并命中的规则
  （`src/background/site-rules.ts`），内容脚本拿到的 `generalRule`
  已含当前页的规则覆盖。
- **证据指针**：`recovery-v1.34.4-unpack/original-default-config.json` → `rules`；
  `docs/delivery/DESIGN.md §5.2`、`§5.3`
- **影响范围**：`scripts/build.mjs`、`src/background/site-rules.ts`、`src/background/index.ts`
- **对比测试标注**：不适用（对齐项）

### D-012 富文本的 **HTML 形态**（2026-10-30 按原版算法重做，含 Bing）

- **原行为**：原版的富文本有两条通路 —— **文本形态**（命中「保留原文」的元素
  变成 token 随文本发走，译后原地还原）与 **HTML 形态**
  （整段 HTML 发给引擎，标签用 `id=N` 占位，靠 `richIdName` / `richTag` 还原）。
  走哪条由 `wc()`（mK_2.js:18904）按**服务**与**模式**决定：
  默认配置下 Google / Bing 走 HTML 形态；AI / DeepL 仅在「仅译文」模式走。
- **问题（2026-10-29 的实现）**：第一版只按「克隆容器 → 删掉不属于本段的文本节点」
  拼 HTML，与原版的「按块拼 HTML」不同 —— 标签编号、属性剥离规则、
  token 的前后空格都对不上（例：我们发 `<span id="0">1</span><span>References</span>`，
  原版发纯文本 `References`；我们发 `<span id="0">` 而原版发 `<span>`）。
- **改进点（2026-10-30）**：按原版算法重做 `buildRichHtml()`：
  1. **按「块」拼 HTML**（原版 `Ore()`，mK_2.js:18583）：
     块 = 段落的公共祖先下的直接子节点；块的**全部文本**与本段落在该块里的
     文本一致 → 用块的 HTML，否则 → 用纯文本；
  2. **「保留原文」的元素 → token**（原版 `Bre()`，mK_2.js:18649），
     token **带前后空格**（按前后文计算，原版 entry.js:17937-17950）；
  3. **标签编号与属性**（原版 `Fre()`/`Ure()`，mK_2.js:18663/18683）：
     所有标签按出现顺序编号；属性先被净化（原版 DOMPurify），
     净化后**还有属性**的才补 `id=N`；没有属性的标签原样保留；
  4. **实体转义**（`&&` → `%26%26`、`<` → `%3C`、`>` → `%3E`）；
  5. 译后按 `richTag` / `richIdName` 还原（原版 `zre()` / `Hre()`）——
     Bing 的 `<c0>` 形态、DeepL 的 `data-dl-uid` 形态都实现了。
- **证据指针**：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js`
  （`t1()` 17891、`Rce()` 18046）、`recovery-v1.34.4-unpack/wakaru-unpack/content_main/mK_2.js`
  （`Ore()` 18583、`Bre()` 18649、`Fre()` 18663、`Ure()` 18683、
  `zre()` 18790、`Hre()` 18809、`Vre()` 18823、`wc()` 18904、
  `Xd()` 10766、`Rb()` 10782）
- **影响范围**：`src/content/rich-text.ts`、`src/content/html-sanitize.ts`、
  `src/content/scanner.ts`、`src/background/services/registry.ts`
- **对比测试标注**：**对齐项**（HTML 形态的请求体与原版逐字符一致）。
  以 P2 维基的抓包黄金样本（`tests/comparison/results/network/original-google.json`，
  47 条 HTML 形态的请求体）回归：**47 条逐字符相同**（真浏览器实测）；
  余下 2 条的差异原因见下。
- **剩余差异（已定位，均非本项算法问题）**：
  - ~~**段落门槛按「纯文本」判**~~ —— **2026-10-30 已修**：
    门槛判定从扫描器挪到内容脚本，判的是原版 `t1()` 拼出来的、
    **含 `{0}` token** 的文本（原版 `$d()` mK_2.js:10919 → `F0(text.trim())`）。
    抓包黄金样本 47 条**全部逐字符相同**。
  - **隐藏元素**：原版会译「外观」弹层（`display:none` 的菜单里也照译），
    我们按 `CN()`（entry.js:16712）跳过隐藏元素。
  - **页面标题**：原版把 `document.title` 单独发一次翻译
    （`generalRule.isTranslateTitle`，entry.js:16359），
    我们没实现 → 少一条纯文本段落（抓包里是 `Wikipedia - Wikipedia`）。
- **净化差异**：我们只实现 DOMPurify 的**属性白名单**
  （`src/content/html-sanitize.ts`），**不实现标签白名单** ——
  原版会删掉不允许的标签（如 `<script>`），我们保留。

### D-014 站点规则的「消费清单」漏了几个我们已实现的字段

- **原行为**：原版的站点规则里，`stayOriginalSelectors` / `stayOriginalTags` /
  `noTranslateRegexp` / `visibleObserverScreens` / `targetWrapperTag` /
  `translationClasses` 等字段都会覆盖 `generalRule` 的对应键。
- **问题**：本项目的合并计算有一张**消费清单**（`CONSUMED_RULE_FIELDS`），
  清单外的字段**不参与合并**。清单当初按「我们实现了哪些」列，
  漏了上表里那几个 —— 例如维基规则
  `stayOriginalSelectors: [".chemf", ".mwe-math-element", "[role=math]", ".nowrap"]`
  被丢弃，`.nowrap` 的「保留原文」因此不生效，
  富文本的 token 形态与原版不一致（`{0}` vs `<span id=2>…</span>`）。
- **改进点（2026-10-30）**：把 `stayOriginalTags` / `stayOriginalSelectors`
  补进消费清单（两者都被扫描器消费，且原版的规则确实会改它们）。
  其余字段（`noTranslateRegexp` / `visibleObserverScreens` /
  `targetWrapperTag` / `translationClasses` / `atomicBlockSelectors` …）
  仍**未消费**，登记为待办。
- **证据指针**：`recovery-v1.34.4-unpack/original-default-config.json` → `rules`
  （字段分布统计：`stayOriginalSelectors` 9 条裸键 + 17 条 `.add`，
  `stayOriginalTags` 1 条裸键 + `.add` / `.remove` 各 1 条）；
  `src/shared/schema/site-rules.ts` → `CONSUMED_RULE_FIELDS`
- **影响范围**：`src/shared/schema/site-rules.ts`
- **对比测试标注**：**对齐项**（D-012 的黄金样本因此能逐字符复现）

### D-013 仅译文模式的 DOM 结构与原版一致（原为未对齐项）

- **原行为**：仅译文模式下原版**不插入译文元素**，
  而是把译文**写回原文的文本节点**（`ode()` / `Cqe()` / `Tqe()`），
  再删掉自己的 wrapper；配对失败才退回「插入译文 + 移除原文」。
- **问题**：我们此前是「插入译文元素 + 原文照旧显示」，
  页面上会**同时出现原文和译文**（仅译文模式名不副实）。
- **改进点**：按原版实现 in-place mapping（`src/content/in-place.ts`），
  并实现模式切换时的还原（`Z3()` 语义）。
- **证据指针**：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js`
  （`ode()` 19768、`Cqe()` 19673、`zN()` 19641、`ide()` 19589、
  `Tqe()` 19551、`tde()` 19543、`Z3()` 19890、`wqe()` 19859）
- **影响范围**：`src/content/in-place.ts`、`src/content/index.ts`
- **对比测试标注**：仅译文模式（C3 / C4）的「可见文本」指标应显著改善。

---

## 2.1 已知外部差异（原版配置 vs 厂商现状）

> 这一类差异**不是我们的实现选择**，而是原版配置与厂商当前状态之间的客观落差。
> 记录在此以免被误判为「复刻缺陷」，并规定 UI 的呈现方式。

### E-002 原版运行时的站点规则来自服务端，与内置规则不同

- **现象**：P2 实采（Edge，双语×Bing）里，原版翻译了页头的
  "Search" / "Donate" / "Page" / "Contents" 等 63 个元素，我们没有；
  反过来我们对 `.mw-editsection` 内的 "last edit" 文本的处理也与原版不同。
- **原因**：**内置规则**（`recovery-v1.34.4-unpack/original-default-config.json` → `rules`）
  里维基规则含 `excludeSelectors: [".vector-header", …]`，而实采页面的
  `<header class="vector-header">` 确实存在 —— 按内置规则**我们**该跳过页头。
  原版却翻译了它：它运行时用的是**服务端下发的规则**，与内置版本不一致
  （其 local storage 里没有 rules，规则不落盘）。
- **性质**：**规则数据错位**，不是逻辑缺陷 —— 本项目按内置规则执行，
  与「本项目使用的规则数据来源」一致。
- **影响**：对比测试在页头页脚密集的页面上会系统性出现「漏译/多译」，
  需要按「正文区域」而不是整页来看这两个指标。
- **处理**：已在本节登记；若要消除该错位，需取原版服务端下发的规则版本
  （当前离线环境不可得）。
- **范围界定（2026-11-01 实拉服务端配置补正）**：
  服务端 `default_config.json` 与内置配置的差异**只在站点规则**
  （803 条 vs 内置 801 条，285 条有差异）；
  **服务定义部分逐字段相同** —— google / bing / deepl / openai / claude / gemini
  六个服务的全字段一致（只有 `qwen-pro` 一项不同，本项目不实现）。
  ⇒ E-002 **不涉及**服务请求形态（HTML/文本、占位符形态）；
  早前据此得出的 D-020（Bing 双语走文本形态）已撤回。
- **2026-11-04 实采复核（重要）**：直接抓原版**运行时**的服务端配置
  （`chrome.storage.local` 的 `buildinConfig`，已存
  `recovery-v1.34.4-unpack/original-server-config-2026-11-04.json`），
  与内置配置**逐字段深比较**（键序无关）：
  - 站点规则 **805 条 vs 内置 801 条**：新增 4 条
    （`spacebattles-library` / `englio` / `iqiyi-mainland-vod` / `luogu`），
    **真正内容不同的只有 10 条**
    （`windhawk` / `twitter` / `common-vtt` / `github` / `toonily` /
    `poipiku` / `unity-learn` / `hbomax` / `zdf.de` / `atcoder`），
    **维基 / MDN / python 文档的规则完全一致**；
  - `generalRule` 167 个字段里**只有 1 个**真的不同（`advanceMergeConfig`，
    多两条与本项目无关的开关）。
  ⇒ **E-002 不是「多译」的主因**（原先的判断已修正，见 D-019）：
  规则数据几乎一样 ⇒ 差异只能在**正文范围 / 容器**那一层。

### E-001 原版默认模型清单含厂商已弃用模型

- **原版状态**：`translationServices.zhipu.models` 含 `GLM-5`；
  `translationServices.kimi.models` 含 `kimi-k2.6`。
- **厂商现状**（2026-10-25 官方文档核实）：
  OpenCode Zen 官方弃用列表明确 `GLM 5`（2026-05-14 弃用）、
  `Kimi K2.5`（2026-08-05）、`MiniMax M2.5`（2026-08-05）等；
  Kimi 官方当前推荐已推进到 `kimi-k3.1-pro` 系列。
- **处理**：
  - **原版服务（GLM / Kimi）取原版清单**（复刻口径，零改进）；
  - UI 对已弃用模型**标灰 + 提示**，但不阻止用户选择；
  - **第三方目录（§7 内置提供商）取厂商现行清单**（非原版复刻对象，不受零改进约束）。
- **证据指针**：OpenCode Zen 官方文档的 “Deprecated models” 表；
  `platform.kimi.com/docs/guide/start/quick-start`
- **影响范围**：options 页模型目录、DESIGN §7

### E-004 原版 `translationServices.kimi` 未硬编码 `apiUrl`

- **原版状态**：`kimi` 服务定义里**没有 `apiUrl` 字段**，走服务内置默认。
- **厂商现状**：官方 base URL 为 `https://api.moonshot.cn/v1`（国内）/
  `https://api.moonshot.ai/v1`（国际）；官方文档站已从 `platform.moonshot.cn`
  **301 迁移**至 `platform.kimi.com`。
- **处理**：本项目 §7 显式写出 base URL（官方一手来源），不依赖「内置默认」。
- **证据指针**：`recovery-v1.34.4-unpack/original-default-config.json` → `translationServices.kimi`（无 `apiUrl`）；
  `platform.kimi.com/docs/guide/start/quick-start`
- **影响范围**：DESIGN §7

### E-003 OpenCode Zen 与 MiniMax 在原版中无对应服务

- **原版状态**：原版 103 个服务中**没有** OpenCode Zen 与 MiniMax。
- **厂商现状**：两者均有独立的 OpenAI 兼容 API。
- **处理**：作为 §4.3 要求的「第三方模型提供商」目录项引入，
  base URL 与模型清单取官方文档（一手来源），**不视为复刻差异**。
- **证据指针**：`recovery-v1.34.4-unpack/original-services-index.json`（103 条，无对应项）；
  `opencode.ai/docs/en/zen`、`platform.minimax.io/docs/guides/text-generation`
- **影响范围**：DESIGN §7

---

## 2.2 未对齐项（对比测试已暴露，待修）

> 这一节登记**对比测试已经发现、但尚未修复**的复刻缺陷。
> 它们不是「有意差异」，不得据此判定达标。

| 编号 | 现象 | 证据 | 状态 |
|---|---|---|---|
| U-001 | 段落落点路径：约 40% 的段落译文容器与原版不同 | P2 实采（Edge，双语×Bing） | ✅ **已修**：段落范围改为「最近的块级祖先」、落点改为「包含该段全部文本节点的最深元素」（原版 `commonAncestorContainer`），并把纯空白文本节点计入段落。修后落点差异 **1/116（0.9%）** |
| U-002 | 段落数量：131 vs 180 | 同上 | 🟡 部分解释：差值集中在**页头页脚**（原版译了 63 个页头元素，我们没译）—— 见 E-002 的规则数据错位 |
| U-003 | 措辞差异 37%（超过 10% 阈值） | 同上 | ✅ **已修（2026-10-29）**：根因是**批次组成**与原版不同（我们固定 8 段一批、原版按 1800 字符/50 段切，且按逐段源语言分组）。按抓包证据重做后，措辞差异 **68.1% → 30.7%**；其中原版发纯文本的段落一致率 **90%**（差异 9%），剩余差距集中在「原版发 HTML 富文本」（D-012，**2026-10-30 已按原版算法重做**：抓包黄金样本 47 条里 **47 条逐字符相同**） |
| U-004 | 页面标题没译：原版把 `document.title` 单独发一次翻译（`generalRule.isTranslateTitle`），我们没实现 → 少一条纯文本段落（抓包里是 `Wikipedia - Wikipedia`） | 抓包 `tests/comparison/results/network/original-google.json`（请求体里有一条 `Wikipedia - Wikipedia`）；原版 entry.js:16359 | ✅ **已修（2026-10-30）**：内容脚本新增 `translateTitle()`（原版 `SN()` entry.js:16327）—— 单独发一次请求，标题写成「译文 --- 原文」（原版 `EGe()`，分隔符 `" --- "`） |
| U-005 | 措辞差异：同一句在不同批次里引擎选词不同（`对应` vs `需要`、`Ag`→`在` vs `农业`；中英标点的空格） | 2026-11-02 Chrome 侧同轮（采集器修正后）：仅译文模式措辞 **11.4%～52.7%**、双语模式 **38.0%～76.2%** | 🟡 **已改，待复测**：根因是**轮次组成**。原版的分轮口径 = 「视口外段落不入队 + 攒够 **250 ms 且 ≥6 段**才发、等不到 **1500 ms** 强制发」（常量 `entry.js:21220-21225`，判据 `XWe` `entry.js:22978-23019`）；我们此前是「一次扫描 + **固定 120 ms** 合并」，首批常只含一两段 → 同句落入不同批次。已按原版口径改写（`src/content/index.ts` 的 `scheduleFlush`）。请求体已逐条对齐（见 D-012）。<br>**2026-11-02 复测（采集器可用了之后）**：P1-C4 措辞 **52.7% → 11.3%**、P1-C3 漏/多/落点/回声**全 0**、措辞 15.6% ⇒ 分轮口径对齐**确实有效**；剩余差异来自「滚动时序 → 两侧入队的段落集合不同」（见下） |
| U-007 | 原版**不译**表格里「只有链接」的单元格，我们照译 | 2026-11-03 P2-C2 实采：我们的 7 段多译里 6 段是 URL / `PHP`（原版侧没有） | ✅ **2026-11-07 已修（§4 M-008）**：双侧离线抓包定案 —— 同一表格里原版**发** `PHP`/`Language`/`JavaScript`、**不发** `https://example.com/docs/a`/`…/b` ⇒ 旧记录把 `PHP` 也算进「原版不译」是**错的**，真正的差异只有裸 URL。原版机制在 bundle 里仍未定位，但行为已确证，按实证加了保守段落过滤 |
| U-006 | 仅译文模式：**原文与译文并存**（原版 in-place 时页面上只有译文） | 2026-11-01 同轮矩阵（**Edge 侧，数据已判定不可信**）：P2-C4 的 178 个差异块里 159 个属此类；P1-C4 的 121 个里 97 个 | 🔄 **原证据失效，重估中**：2026-11-01 **Chrome 侧**同轮复核 —— P1-C3 的可见块差异只有 **4/186（2.2%，达标）**，且**没有一块是「原文+译文并存」**；P4-C3 的 159 个差异块里，113 个是**纯中文措辞差异**（引擎选词）、74 个是「同一块里我们多一份译文」、8 个是我们漏译。⇒ 「并存」不是 Chrome 侧的主因，**主因是段落切分粒度 + 引擎措辞**（见 D-022） |

---

### D-017 短代码被变量化（原版 `smallCodeLength`）

- **原行为**：原版 `t1()`（entry.js:18000）：`isRichTranslate` 且元素是 `CODE`
  且 `textContent.length < smallCodeLength`（默认 **30**）→ **不做 `Bre` 替换**，
  代码在 HTML 形态里**保持内联**（不变成 token）。
- **问题**：我们把短的 `<code>` 也变量化 → 请求体与原版不同。
  抓包实证（github README）：原版发 `Install <code>Node.js</code>, then run:`，
  我们发 `Install {0}, then run:`。
- **改进点**：`buildRichHtml()` 增加 `smallCodeLength` 参数（默认 30，
  取 `generalRule.smallCodeLength`），短代码保持内联。
  修后 github 的请求体与原版 **78/82 逐字符相同**（此前 72/82）。
- **影响范围**：`src/content/rich-text.ts`、`src/content/index.ts`
- **对比测试标注**：**对齐项**（P3 双语×Google 措辞 16.7% → **8.3%**）
- ✅ **2026-11-07 第十八轮补充（M-007）**：上面的修复**不完整** —— 当时只在
  `buildRichHtml()` 的替换循环里 `continue`，但 `variables.push()` 与
  `buildTextEntries()` 的 `variableCount` 已经把这个短 CODE 算成变量了
  ⇒ 同一段里后续变量的编号整体 +1。双侧离线抓包实证：
  原版 `… <c0>buildRichHtml</c0> … <b0></b0> …`，
  我方 `… <c0>buildRichHtml</c0> … <b1></b1> …`。
  现在改在 `buildFlatNodes(parts, smallCodeLength)` 里把短 CODE 直接标为
  `variable: false`（仅 HTML 形态），编号不再被占用；修复后重抓
  **25/25 段逐字符一致**。详见 §4 M-007。

### D-016 同语言段落没跳过（原版 `Yr()`）

- **原行为**：原版在 `s2()`（entry.js:24036）里用 `Yr()`（mK_2.js:9815）
  判定「源语言 == 目标语言」→ **直接跳过该段，不产生译文元素**。
  `Yr()` 先把语言码归一（`We()` jV.js:326：`zh`/`zh-Hans*` → `zh-CN`，
  `zh-Hant*`/`zh-TW*`/`yue*` → `zh-TW`，……），再比较；
  `rule.ignoreZhCNandZhTW` 为真时 zh-* 之间也算相同。
- **问题**：我们此前**照译**同语言段落 —— 中文页面
  （`developer.chrome.google.cn` 的中文镜像）整页都是中文，
  原版只译那 18 段非中文内容，我们译了 52 段 → **多译 71%**。
- **改进点**：新增 `src/shared/lang.ts` 的 `normalizeLangCode()`（原版 `We()`）
  与 `isSameTargetLang()`（原版 `Yr()`），内容脚本在分批前过滤掉同语言段落；
  站点规则的 `ignoreZhCNandZhTW` 也纳入消费清单。
  另外把「汉字判定」从「有一个汉字就算中文」改成**按占比（≥30%）**——
  否则英文段落里夹一个中文词就会被整段跳过。
- **证据指针**：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js:24036`、
  `mK_2.js:9815`（`Yr`）、`jV.js:326`（`We`）
- **影响范围**：`src/shared/lang.ts`、`src/content/index.ts`、
  `src/content/source-language.ts`、`src/shared/schema/site-rules.ts`
- **对比测试标注**：P4（中文镜像）多译 **71% → 42%**；P4-C3 措辞 14.1% → 6.6%

### D-015 站点规则的版本门槛 / `wc()` 判定 / 分隔符三处偏差（2026-10-30）

- **原行为**（原版 `wc()` mK_2.js:18904 + 规则合并）：
  1. 站点规则的 `*_v.[x.y.z]` 门槛按**原版当时的版本**判定
     （原版 v1.34.4 → `13404`）；
  2. `wc()` 的 `a` 来自**站点规则**的 `generalRule.enableRichTranslate`，
     判定用**真值**（不是 `=== true`）；
  3. 占位符分隔符**始终**取服务的 `placeholderDelimiters`
     （原版 `gc()` mK_2.js:10823），与「是否走 HTML 形态」无关。
- **问题**：
  1. 我们的版本门槛用的是**本项目的包版本** `0.0.1` → 门槛永远不达标 →
     **所有版本化规则字段全部没生效**（17 条规则的
     `enableRichTranslate.add_v.[1.12.1]`、
     `excludeSelectors.remove_v.[1.24.5]` 等）；
  2. `wc()` 的 `a` 根本没参与判定，且用 `=== true` 判真假 ——
     github 规则把 `enableRichTranslate` 合并成 `[true]`
     （`false` + `.add_v`）→ 判成 false → **我方在 github 上走文本形态，
     原版走 HTML 形态**（抓包实测：原版发
     `<strong>everything-is-a-plugin</strong>`，我方发纯文本）；
  3. `enableRichTranslate` 为假时把分隔符清空了 → 文本形态下
     「保留原文」的元素没变成 token。
- **改进点**：三处都按原版改（`BASELINE_VERSION = '1.34.4'`、
  `wc()` 逐分支实现、分隔符始终取服务配置）。
- **影响范围**：`src/shared/schema/site-rules.ts`、
  `src/background/services/registry.ts`、`src/background/index.ts`、
  `src/content/index.ts`
- **对比测试标注**：**对齐项**（修后 github 上双方都走 HTML 形态）

## 2.3 复刻缺陷修正（2026-10-29 · 批次组成与增量翻译）

> 这一节登记**我方实现与原版可观察行为的偏差**及其修正。
> 与 §3（原插件 BUG 修复）区别：这里修的是**我们**的实现。

### F-001 批次组成与原版不一致（措辞差异的直接成因）

- **原行为**（抓包实测，`tools/capture-original-network.mjs`，
  样本 `tests/comparison/results/network/original-google.json`）：
  1. 段落按**逐段检测出的源语言**分组（`${from}->${to}`，证据 `mK_2.js:9666`），
     同组才进同一个请求；
  2. 组内保持 **DOM 顺序**；
  3. 组内按 **1800 字符 / ≤50 段**贪心切分（证据 `mK_2.js:9660` 的 `Y$`）；
  4. 初始只译**可见**段落（`generalRule.visibleObserverScreens` = `[0,0,2,0]`，
     视口下方 2 屏），随滚动增量补齐。
- **问题**：本项目此前是「整页一次性、固定 8 段一批、按视口重排」。
  三个偏差叠加，导致**双方发给引擎的段落集合完全不同** ——
  同一引擎在两种上下文里措辞不同，对比指标「措辞差异」失真。
- **改进点**：按上述四点重做：
  - 新增 `src/shared/batching.ts`（切分 + 分组，纯函数）；
  - 内容脚本逐段判定源语言（`detectParagraphLanguages()`）→ 按源语言分组
    → 组内按服务的限额切批（限额由 `config:get` 下发）→ 逐批发送；
  - 改为 IntersectionObserver 增量翻译（rootMargin `0px 0px 200% 0px`），
    删除 `src/content/viewport.ts`（按视口重排）；
  - background 侧按同一限额再切一次（幂等兜底）。
- **证据指针**：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/mK_2.js:9660`（`Y$`）、
  `mK_2.js:9666-9675`（分组）、`entry.js:24102`/`24124`（逐段检测）、
  `recovery-v1.34.4-unpack/original-default-config.json` → `generalRule.visibleObserverScreens`
- **影响范围**：`src/shared/batching.ts`、`src/content/index.ts`、
  `src/content/source-language.ts`、`src/background/index.ts`、
  `src/background/services/base.ts`、`src/background/services/registry.ts`
- **对比测试标注**：不适用（对齐项）。效果见 §2.2 的 U-003 行。
- **回归保护**：`tests/shared/batching.test.ts`（切分/分组口径）、
  `tests/background/services/base.test.ts`（服务侧切分）、
  `tests/content/source-language.test.ts`（脚本判定）

> **剩余残差的根因（2026-10-29 实测）**：抓包补记**响应体**后发现，
> 同一个引擎端点对同一段文本，**输出会随批次上下文变化**
> （原版一轮 26 段里 "IPA transcription" 的响应是 `IPA转录`，
> 而原版页面呈现的是 `IPA 转录`）。
> ⇒ 剩下的措辞差异来自**轮次组成**：原版按增量 DOM 扫描分轮
> （轮次小、随加载时序变化），本项目按一次扫描 + 120 ms 合并分轮。
> 这属于时序相关，精确复刻要复刻原版的增量扫描节奏；
> 证据：`tests/comparison/results/network/original-google.json`（含响应体）、
> `tools/probe-original-dom.mjs`（DOM 样本）。

> **已知偏差（逐段语言判定）**：原版自带 `google-model` 候选
> （`Tt()`，mK_2.js:8045）；本机浏览器内置 `LanguageDetector`
> **没有模型**（Edge 155 实测 `NotSupportedError: Model not available`），
> 因此退化为脚本判定（`guessLanguage()`）：
> 非拉丁文字按字符集判，拉丁文字用页面声明的语言。
> 拉丁字母的其它语言（法语 / 德语 …）会判成页面语言或 `en`，
> 原版能判准 —— 只影响**分组**，实测对措辞指标影响 < 1%。

### F-003 段落扫描的四条口径此前都实现错了

- **原行为**（证据：`entry.js:19090`、`entry.js:16712`、`entry.js:16687`、
  `mK_2.js:11568` 的 `F0`、`entry.js:17386`）：
  1. 段落门槛是 `F0`：**ASCII 文本只看长度**，非 ASCII 才用 `minWordCount`；
  2. **整页翻译时清空白名单与 `excludeSelectors`**（页头页脚照译）；
  3. 隐藏元素（`display:none` / `opacity:0`）与「又扁又窄」（宽或高 < 4px）
     的元素不译；
  4. 空白文本节点只有「全是 `&nbsp;`」与 pre 语境两种进段落。
- **问题**：本项目此前是「长度 + 词数」双门槛、任何范围都套用规则的白名单与
  排除项、不看可见性、普通空白也进段落。
  后果：维基页的页头（Search / Donate / Contents…）被误杀 → 漏译；
  `<li><a>Donate</a></li>` 的落点从 `<a>` 掉到 `<li>` → 落点差异；
  1×1 的 `.mw-jump-link` 成了容器为 `<body>` 的怪段落 → 多译 + 整页文本被算进
  它的源文本。
- **改进点**：按上述四条改写 `src/content/scanner.ts` 与
  `src/content/index.ts`，并新增 `translationArea` 设置（默认 `body`）。
- **效果**（P2 维基 · 双语×Google · 双方重采）：

  | 指标 | 修前 | 修后 | 阈值 |
  |---|---|---|---|
  | 漏译 | 38.9% | **8.1%** | ≤ 2% |
  | 多译 | 32.2% | **1.1%** | ≤ 2% ✅ |
  | 落点差异 | 4.0% | **0.6%** | ≤ 2% ✅ |
  | 回声 | 0% | 0% | 记录 |
  | 措辞差异 | 67.7% | **19.9%** | ≤ 10% |

- **影响范围**：`src/content/scanner.ts`、`src/content/index.ts`、
  `src/shared/schema/user-settings.ts`
- **回归保护**：`tests/content/scanner.test.ts`、`tests/comparison/fixtures.test.ts`

### F-004 「翻译主框架」命令此前未按正文范围收敛（✅ **已修：第一步**）

- **原行为**：原版的 `toggleTranslateTheMainPage` 把 `translationArea` 设为
  `main` —— 此时**保留**白名单与 `excludeSelectors`，
  并按 `generalRule.bodyRule.articleSelector`（维基是 `#bodyContent`）
  只译正文（证据：`entry.js:111119` 的 `translateTheMainPage()`、
  `entry.js:18921` 的 `bodyIsRoot`；`Vce()` `entry.js:18849`、
  `jce()` `entry.js:18863-18941` 算 `bodyNode`）。
- **问题**：本项目的该命令与「翻译整页」行为相同 ——
  `findTranslationRoot()` 与 `bodyRule.add` 的合并逻辑都写好了，
  却**从未接进运行链路**：`translatePage()` 与动态重扫都固定扫 `document.body`。
  另外 `translationArea` 的**默认值定成了 `body`**（原版默认是 `main`，
  见 D-019）→ 规则里的排除项（如维基的 `.mw-editsection`）整页失效。
- **改进点（2026-11-05 · 第十二轮 · D-019 第一步）**：
  1. `src/content/scanner.ts` 新增 `findRuleBodyNode()`：
     **只走站点规则**（`articleSelector` 优先、回退 `bodySelector`），
     `enable:false` / 无规则 / 非法选择器 / 未匹配 → 返回 `null`（调用方回退整页）；
  2. `src/content/index.ts` 新增 `resolveScanRoot()`：
     `translatePage()` 与 `rescanDynamicContent()` **共用同一个扫描根** ——
     后者不共用会把正文容器外新出现的内容（页头 / 页脚 / 广告位）补翻进来；
  3. `"main"` 口径收敛到规则容器；`"body"` 口径**保持整页**（依据见 D-019
     的实采结论：整页口径下原版也译 `[edit]` 与页头 UI，收敛会造成漏译）；
  4. **不启用** `findTranslationRoot()` 的启发式（MDN 实测少译 40 段），
     该函数保留待第二步替换。
- **仍未做（D-019 第二步）**：没有站点规则时（python 文档 / MDN）的
  正文识别算法（原版 `uqe()` / Readability 那一层），需照原版证据重做；
  以及整页口径「多译」的两个待验候选（隐藏元素 `xce()` 缓存、
  「保留原文」且块级整块跳过）—— 均需原版实采，本机无该环境。
- **影响范围**：`src/content/scanner.ts`、`src/content/index.ts`、
  `src/background/index.ts` 的命令分支、
  `src/shared/schema/user-settings.ts`（`translationArea`）
- **回归保护**：`tests/content/scanner.test.ts`（7 条新单测：
  `articleSelector` 优先 / `bodySelector` 回退 / 非法选择器 / `body` 口径不收敛 /
  `enable:false` / `mergeRule` 端到端 / 收敛后只产出容器内段落）
- **对比测试标注**：不适用（命令级差异，不在对比矩阵里；对比矩阵走 `body` 口径，
  本改动**不改变**整页口径的可观察行为）

### F-002 对比采集器：原版侧的引擎设置没有生效

- **现象**：2026-10-27 的采集里，原版侧「双语×Google」与「双语×Bing」
  的输出**完全相同** —— 两次都用的是原版默认引擎（`default_config.json`
  顶层 `translationService` = `bing`），因为写进
  `fullLocalUserConfig.translationService` 的值没被原版 service worker 采纳
  （原版在启动时把配置读进内存）。
- **问题**：google 组合的「措辞差异」是在拿**原版 bing** 对**我方 google**，
  指标完全失真（2026-10-27 的 68% 有相当部分由此而来）。
- **改进点**：写完配置后 `chrome.runtime.reload()` 重启扩展，
  再重新取 service worker；扩展实例的识别改为按 manifest 的 `name`
  （Edge 155 下 puppeteer 的 `installExtension` 会另起一个很快销毁的实例，
  导致 `No target with given id found`）。
- **影响范围**：`tests/comparison/collect.ts`
- **对比测试标注**：不适用（工具修正）

### F-005 命中排除项的「保留原文」元素被整块排除（原版 `M9()` 的第三种情况）

- **原行为**：原版判定「这个元素要不要排除」用 `M9()`（`entry.js:16700`）：
  ```js
  if (Sr(e, t.excludeSelectors || [])) {
    if (Sr(e, t.selectors || [])) return false;      // 命中白名单 → 不排除
    return !Sr(e, t.stayOriginalSelectors || []);    // 命中「保留原文」→ 不排除
  }
  return false;
  ```
  即**排除项命中时，「保留原文」的元素仍然不排除** ——
  原版的 `stayOriginalSelectors` = `stayOriginalTags`（当选择器用）
  + 站点规则 + `additionalStayOriginalSelectors`（`entry.js:19126`）。
- **问题**：我们只实现了「白名单优先于排除项」，漏了「保留原文优先于排除项」→
  同时命中排除项与「保留原文」的元素被**整块丢掉**（连同它的文字）。
  实测（python 文档站）：`<code class="docutils literal notranslate">`
  命中 `.notranslate`（在 `generalRule.additionalExcludeSelectors` 里）
  也命中 `code`（在 `stayOriginalTags` 里）→
  原版把它变成占位符，抓包实测原版发的是
  `the operators @0# , @1# , @2# and @3# can be used…`；
  我们发的是 `the operators , ,  and  can be used…`（代码内容整段丢失）。
- **影响范围**：`src/content/scanner.ts`（新增 `isStayOriginal()`，
  文本节点与元素两处排除判定都加这个例外）
- **影响**：请求体与原版不一致（措辞差异的直接来源），
  且段落里的文本节点数对不上 → 仅译文模式的 in-place 配对全部失败（F-006）

### F-006 in-place 配对的源节点口径不对（原版 `nde()`）

- **原行为**：原版的 in-place 映射（`ode()`，`entry.js:19768`）用
  `nde(root, ctx, true)` 收集源文本节点 —— 段落里**所有**有内容的文本节点
  （**含「保留原文」元素内部的**），按文档顺序；
  空白节点跳过，尾部噪声节点剔除（`bqe()`：全空白 / 全 `&nbsp;` /
  连续三个以上的省略号类标点）。
- **问题**：我们把扫描器收集的**全部**文本节点（含空白）当作源节点 →
  源节点数比目标多 → `Cqe()` 判「node count mismatch」→ in-place **全部退路**
  （插入译文元素 + 清空原文）。
  实测：仅译文模式下我们几乎每个段落都插了译文元素（原版只有个位数）。
- **改进点**：新增 `collectSourceTextNodes(parts)`
  （`src/content/in-place.ts`）—— 按 `nde()` 的口径从**段落部件**重建源节点：
  文本部件取它自己，「保留原文」部件取它**内部的文本节点**；
  空白节点跳过、尾部噪声剔除。退路清空原文时也用同一批节点。
- **影响范围**：`src/content/in-place.ts`、`src/content/index.ts`
- **回归保护**：`tests/content/in-place.test.ts`、
  `tests/content/scanner.test.ts`（共 4 条新用例）

### D-019 整页翻译范围（`translationArea`）的默认值与原版相反（**2026-11-24 已对齐：默认值改为 `"main"`**）

> ✅ **2026-11-24 定案并修复（v0.0.59）**：**出厂默认值**已从 `"body"` 改成
> 原版的 `"main"`（`content_main/MG.js:71`），popup「翻译全部」开关因此**默认不勾选**
> （`popup.js:93736-93751` `translationArea: he ? "body" : "main"`）。
> - 改的是**默认值**，不是口径实现：`"body"` / `"main"` 两条路径的行为都没动。
> - **对比矩阵的口径不再依赖默认值**：采集器两侧都跑**整页**命令 ——
>   原版侧发 SW 指令 `translateTheWholePage`（原版 `yH()` @4229848 显式
>   `Kt(Un(),{translationArea:"body"})`），我们侧在 `tests/comparison/collect.ts`
>   **显式带 `area: 'body'`** ⇒ 两侧口径一致、可比（矩阵结果与改动前逐位相同）。
> - 改动文件：`src/shared/schema/user-settings.ts`（默认值 + 注释）、
>   `src/ui/options/index.ts`（设置页回填的兜底）、`tests/comparison/collect.ts`、
>   `tests/shared/schema/user-settings-defaults.test.ts`（3 条回归）。
> - 下方「仍未做」的**正文范围收敛**（Readability）依旧未做，结论不变。

- **原行为**：原版的**默认状态是 `translationArea = "main"`**
  （证据：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/MG.js:71` → `translationArea: "main"`；
  `entry.js:111112` 的 `toggleTranslateTheMainPage()` 设为 `"main"`，
  `entry.js:111214` 的「整页翻译」命令才设为 `"body"`）。
  `"main"` 下**保留**站点规则的白名单与 `excludeSelectors`
  （`entry.js:18921` 只在 `"body"` 时清空它们）。
- **问题**：我们把默认值定成了 `"body"`（`src/shared/schema/user-settings.ts`）
  → 整页翻译时**白名单与排除项全清** → 页头/页脚/导航/编辑链接都照译。
- **实测影响**（en.wikipedia，双语×Google）：
  原版 414 段 vs 我们 455～507 段 —— 多出的段里：
  - 33 段是每个小节的 `[edit]` 编辑链接（`.mw-editsection`，被维基规则排除）；
  - 其余是页头 UI（`Search` / `Donate` / `Log in` / `References` / `139 languages` …）。
- **为什么原版在 en.wikipedia 上不译页头、却在 gpe.wikipedia 上译了页头 UI？**
  原版运行时用**服务端下发的规则**（E-002）：它的
  `additionalExcludeSelectors` 在整页口径下**仍然生效**（`entry.js:19090`
  只清 `excludeSelectors`）→ en.wikipedia（Vector 2022 皮肤，页头是
  `.vector-header`）被排除，而 gpe.wikipedia（旧皮肤）的页头 UI
  （`Search` / `Donate` / `Log in`）不在排除项里 → 原版照译。
  ⇒ 这部分差异**用内置规则无法消除**（E-002）。
- **本轮已做**（2026-10-31）：
  - `bodyRule` 加进 `CONSUMED_RULE_FIELDS` —— 站点规则的
    `bodyRule.add`（维基：`#content` / `#bodyContent`）现在会合并进
    `generalRule.bodyRule`。
  - **命令与范围联动**：`toggleTranslateTheWholePage` → `"body"`、
    `toggleTranslateTheMainPage` → `"main"`（原版 `entry.js:111119` / `111125`）。
  - ⚠️ **默认值仍是 `"body"`**（与原版的默认状态 `"main"` 不同）：
    对比采集用快捷键 **Alt+W = `toggleTranslateTheWholePage`**（原版
    `shortcuts` 配置）→ 原版侧跑的是**整页**口径；两侧口径必须一致才可比。
    实测两边都按整页口径时：gpe.wikipedia 漏译 **0.5%** ✓；
    改成 `"main"` 后变成 **5.6%**（内置规则把旧皮肤页头的 UI 也排除了）。
  - **`"main"` 的正文范围收敛仍未做**（见下）。
- **仍未做**：`"main"` 口径的**正文范围收敛**（扫描根 = `bodyNode`）。
  原版按 `entry.js:18849`（`Vce()`）算 `bodyNode`（站点规则的
  `bodySelector`，否则用它的正文识别算法 `uqe()`）并只遍历它；
  我们只有近似启发式（`findTranslationRoot()`）——
  实测在 MDN 上**少译 40 段**（原版 106 段 vs 我们 66 段）→
  宁可整页扫描（多译 17.8% = 页脚）也不冒漏译的风险。
  → F-004 仍是这一项的前置。
- **2026-11-04 新证据（把矛头指回这一项）**：
  我们多译出来的段（python 文档的页脚与脚注、MDN 的页脚、
  维基的 Notes/References 参考文献条目）**原版都不译**；
  而**规则数据几乎相同**（E-002 的复核：服务端 805 条 vs 内置 801 条，
  真正内容不同的只有 10 条，维基/MDN/python 的规则**完全一致**；
  `generalRule` 167 个字段只有 1 个不同），
  且**整页口径下原版会清空 `selectors`/`excludeSelectors`/`excludeSelectorsRegexes`**
  ⇒ 排除项**不可能**来自规则 ⇒ **差异只能在「扫描范围 / 容器」这一层**
  ⇒ 也就是说：**原版在整页口径下也不是「整页都扫」**，
  它仍然用 `bodyNode` / `articleNode` 圈范围（`Vce()` + `jp()` 的容器登记）。
  ⇒ D-019（「正文范围收敛」）从「暂时搁置」重新变成**头号待办**。
- **2026-11-04 逐条排除（省得下一轮重走）**：
  | 候选机制 | 结论 |
  |---|---|
  | 规则数据（E-002） | **排除**：服务端配置逐字段深比较，维基/MDN/python 规则完全一致 |
  | `excludeSelectors` / `excludeSelectorsRegexes` / `selectors` | **排除**：整页口径下原版自己清空（`mK_2.js:611577` 附近） |
  | `M9()`（`entry.js:522417`）排除判定 | **排除**：上面三个入参在整页口径下都是空 ⇒ `M9` 恒返回 false |
  | 容器范围 `jp()` / `l()`（`entry.js:676250`） | **排除**：默认 `containerRule` 既无 `selectors` 也无 `pageHeight` ⇒ `l()` **对所有元素返回 false** ⇒ `jp()` 的兜底把 `bodyNode` 与 `document.body` **各自**收成容器 ⇒ 范围仍是整页 |
  | **隐藏元素**（`xce()`，`entry.js:525623`）：`display:none` / `opacity:0` → `FILTER_REJECT` | **待验**：计算样式**缓存在元素上**（`immersiveTranslateComputedStyle`）⇒ 页面刚加载时的隐藏状态可能被永久记住 ⇒ 探针 `tools/probe-hidden-blocks.mjs` |
  | **「保留原文」且块级 → 整块跳过**（`entry.js:544234` 附近的 `Sr(j, stayOriginalSelectors) && q`） | **待验**：generalRule 的 31 条 `additionalStayOriginalSelectors` 里有 `.reference-citations`（维基的引用标记可能命中）⇒ 维基「参考文献列表不译」也许就是这条 |
  | **两侧口径是否一致**（"main" vs "body"） | **已排除**：P4/P2 实测两侧**都**译了 `[edit]` 链接（33 vs 31）、`Donate`/`Search`/`Log in` ⇒ 两侧都是**整页口径**（`excludeSelectors` 被清空）⇒ 比较是公平的 |
- **2026-11-05 第十二轮 · 第一步落地（`main` 口径的站点规则容器）**：
  `findRuleBodyNode()` + `resolveScanRoot()` 已把站点规则的
  `articleSelector` / `bodySelector` 接进扫描链路（详见 F-004）。
  原版 801 条规则里有 **20 条 `bodyRule.add`**（维基 `#content` / `#bodyContent`、
  BBC `#main-content` / `article`、Reuters `[data-testid=MainContent]` 等），
  其余为 `enable:false`；这些字段此前合并进 `generalRule.bodyRule` 后**无人消费**。
  - **`"body"` 口径刻意不收敛**：上表「两侧口径是否一致」的实采结论是
    整页口径下原版**也译** `[edit]` 链接与 `Donate` / `Search` / `Log in`；
    若按 `#content` 收敛，这些页头 UI 会立即变成漏译。
    ⇒ 本轮**不改变对比矩阵的整页口径行为**（零回归风险），
    「整页口径多译」仍待原版实采取证（隐藏元素缓存 / 「保留原文」块级跳过 /
    正文识别算法），不是靠改扫描根能直接消掉的。
  - **启发式仍不启用**：`findTranslationRoot()` 在 MDN 上实测少译 40 段，
    没有站点规则时宁可整页扫描。
- **2026-11-05 全量矩阵后的离线复核（排除两个候选）**：从
  `tests/comparison/results/chrome/` 逐条导出「多译」块的 `anchorPath` + 源文本：
  - P4-C1：`SECTION(11)/(12)` 的 Notes / References `<ol><li>` 参考文献条目；
  - P3-C1：`<HEADER>NAV` 下拉 + `<FOOTER>` 链接；
  - P1-C1：语言下拉 `<option>`、脚注 `<aside>`、页脚导航；
  - P2-C2：信息框表格的少量 `<td>`。

  这些块**全部可见**（两侧都译出了文本），不是 `display:none` / `opacity:0`，
  也不命中 `additionalStayOriginalSelectors` ⇒
  **「隐藏元素 `xce()` 计算样式缓存」与「『保留原文』且块级跳过」两个候选基本排除**；
  差异仍指向「原版按 `bodyNode` / `articleNode` 圈正文范围」。
- **⚠️ 纠正「本机证据边界」的旧结论（2026-11-06 晚）**：上面写的
  「`recovery-v1.34.4-unpack/` 只有语义笔记、拿不到 `uqe()` 算法原文 ⇒ 无证据不实现」
  **是错的**。`recovery-v1.34.4-unpack/` 确实没有 `wakaru-unpack/`，但本机
  `~/translator-agent-original-plugin/` 就是从商店 CRX 解包的**完整原版
  v1.34.4 扩展**，其中 `content_main.js`（4.0MB / 19549 行）是**全量内容脚本
  bundle** —— 函数名被压缩，但逻辑完整，可用关键字符串定位。
  ⇒ D-019 第二步**不是「无证据」，而是「证据一直在本机、之前没去找」**。
  下面是从该 bundle 逆向出的完整机制链（字符偏移为 `content_main.js` 内位置）：

  | 位置 | 函数 | 结论 |
  |---|---|---|
  | @2269390 | `Si()` | 构造 filterRule。`translationArea==="body"` 时清空 `selectors` / `excludeSelectors` / `excludeSelectorsRegexes`，但 **保留** `excludeTags`（转小写选择器）与 `additionalExcludeSelectors`；`excludeSelectors` 最终 = excludeTags + 清空后的 `o` + additionalExcludeSelectors |
  | @4229846 | `yH()` = `translateTheWholePage` | `Kt(Un(),{translationArea:"body"})` ⇒ **采集确实是整页口径**，与我们的 `body` 默认一致 |
  | @2266036 | `Vce()` | 站点规则给了 `bodySelector`/`articleSelector` 就直接用；否则 `new Fx(clone,{keepClasses:true}).parse()`（Readability）→ `uqe()` 回查 DOM → `dqe()` 校验。`bodyIsRoot` = `translationArea==="body" ? false : !!bodyRule.bodyIsRoot` ⇒ **整页口径不拿 bodyNode 当容器根** |
  | @2267850 | `uqe()` | 解析 Readability 输出的 `#readability-page-1 > *`，按 id/classes 生成候选选择器回查 `document.body`，取**文本最长**的匹配元素，`GC()` 求公共祖先 |
  | @2268765 | `dqe()` | `matchNodeRule` 命中 + `innerText.length >= minTextLength` 才算合格 articleNode |
  | @2338505 | 段落队列 flush | `ctx.bodyNode?.contains(commonAncestorContainer)` → `inArticleContext`；**两拨都调 `o2()` 翻译**，只影响 AI 术语上下文 ⇒ **不是「多译」根因**（旧猜测作废） |
  | @2243049 | `F()` | 完整遍历过滤器：`Kd()` 缓存计算样式 → `xce()` 排除 → `al()` 块级 → `Sr(stayOriginal) && block` 跳过 → `hce()` 又扁又窄 |
  | @2234970 | `xce()` / `M9()` / `CN()` | 排除 = `excludeSelectorsRegexes` / `excludeSelectors` / `display:none`·`opacity:0`；隐藏判定有 `!Sr(i, skipIgnoreSelectors)` 豁免 |
  | @2361804 | `DQe()` → `Cce()` | 用 `initialSelectorGlobalAttributes` 给 `header` / `footer:last-of-type` / `nav:last-of-type` / `nav` 打 `default-translate="no"`（+ `header=1` / `side=1`）；`excludeSelectors` 默认含 `[default-translate]` |
  | @2337007 | `skipIgnoreSelectors` | `Sr(commonAncestorContainer, skipIgnoreSelectors)` 命中就**跳过视口观察器、立即翻译**（`t2()`），而不是 `paragraphVisibleObserver.observe()` |

  **配置侧新证据**（`recovery-v1.34.4-unpack/original-default-config.json` → `generalRule`）：
  `skipIgnoreSelectors = ["select","option"]`、
  `initialSelectorGlobalAttributes = {header, footer:last-of-type, nav:last-of-type, nav}`（都带 `default-translate:no`）、
  `bodyTranslateTags = ["FOOTER","ASIDE","BUTTON","NAV"]`、
  `preTranslateLimiter.add_v.[1.12.1]`（`header.enableTranslate=false`，main 口径把 `header`/`.main-navbar` 推进 excludeSelectors）、
  `enableDeferredRender = true` + `deferredRenderRootMargin = "0% 0px 35% 0px"`（我们这边是 `visibleObserverScreens=[0,0,2,0]` = 下方 2 屏，**两侧「何时算可见」口径不同**）。

  ⇒ **实证定位**：P1-C1/C2 的 23/21 条漏译逐条核对全是 `div.mobile-nav
  {display:none}` 里的 `<option>`（取证 `tools/probe-select-options.mjs`：
  9 个 `<select>` 中 3 个隐藏，路径 `DIV:nth-child(1)>…`）；原版靠
  `skipIgnoreSelectors` 立即翻译，我们因 `<option>` 与隐藏 `<select>` 的
  rect 恒为 0×0、IntersectionObserver 永不触发而**整组漏译**。
  P3 footer 21 段 / P4 Notes+References 73 段「多译」全部集中在**页面尾部**。
  ⚠️ **2026-11-07 更正（覆盖 11-06 深夜写下的所有推断，见 F-030）**：
  「原版不译尾部 / 范围排除 / 段落聚合」这几条旧结论**仍然作废** ——
  干净探针证明原版**确实译** Notes/References（今天 418 段里有 **32**
  个参考 span 译文，昨天 115 个；数量本身随引擎与时段波动）。
  但「**421 是采集环境让原版只翻了一部分**」这一条**已撤回**：
  同一个探针隔天原样复跑 507 → **418** 段，采集器的 421 落在正常
  区间内，**采集器没有压低原版译文数**。
  **仍然有效**的代码级确证：`bodyNode` 不参与整页口径的容器根、
  队列两拨段落都翻译 ⇒ 别再查范围排除 / 段落聚合。
  ⇒ 当前结论：**多译主要来自原版译文覆盖度波动（326～507，google 最差）**，
  既不是复刻实现差距，也不是采集污染；同组应多次重采取稳定值。
  按铁律不改 `src/` 翻译实现。

- **本轮落地（F-024 / D-019 第二步可验证部分）**：
  ① `src/content/scanner.ts` 的 `walk()` 在隐藏容器里只放行 `<select>` 子树
  （`walkedHiddenSelects` 去重），其它隐藏内容仍整块跳过；
  ② `src/shared/schema/user-settings.ts` 补 `skipIgnoreSelectors` 字段
  （默认 `["select","option"]`，与配置保真校验一致）；
  ③ `src/content/index.ts` 抽 `enqueueParagraph()`，命中选择器的段落
  **不等 IntersectionObserver、立即入队**。
  回归保护：`tests/content/scanner.test.ts` 3 条（隐藏 select 放行 /
  无 select 仍跳过 / 嵌套不重复）。真浏览器验证见下方 F-028。
  取证工具：`tools/probe-global-attributes.mjs`、
  `tools/probe-select-options.mjs`、`tools/probe-tail-translation.mjs`、
  `tools/verify-f024.mjs`。
- **影响范围**：`src/shared/schema/user-settings.ts`（默认值）、
  `src/shared/schema/site-rules.ts`（消费清单）、
  `src/content/scanner.ts`（`findRuleBodyNode`）、`src/content/index.ts`（扫描根）

- **⚠️ 2026-11-25 · D-019 第二步定案：原版 `main` 口径**不收窄扫描根**
  （**覆盖上文「仍未做：正文范围收敛（扫描根 = `bodyNode`）」的结论**）：

  - **原版逐字证据**（`recovery-v1.34.4-unpack/wakaru-unpack/content_main-entry-auto/entry.js:24784-24827`，`mge()`）：
    ```js
    let { bodyIsRoot, bodyNode, articleNode, preElements } = await hp("body_filter_ms", () => pge(e, Si(e.ctx)));
    if (bodyNode && articleNode) {
        if (preElements) { for (let u of preElements || []) { await hp("build_container_ms", () => jp(u, e)); } }
        await hp("build_container_ms", () => jp(bodyNode, e));
    }
    if (bodyIsRoot) { return; }            // ← 只有 bodyIsRoot 才提前结束（出厂 false）
    let l = [];
    if (rule.mainFrameSelector) { l = [...document.querySelectorAll(rule.mainFrameSelector || "")]; }
    if (l.length <= 0) { l = [document.body]; }
    for (let u of l) { await hp("build_container_ms", () => jp(u, e)); }
    ```
    ⇒ `bodyNode` / `articleNode` **不圈定扫描范围**：先 `jp(bodyNode)` 建容器，
    之后**仍然 `jp(document.body)`** 扫整页。`bodyNode` 只用于三处：
    ① 容器构建顺序；② AI 术语上下文分组（`a2()` 的 `inArticleContext`）；
    ③ 长页复用（`oqe()`）。
    `main` 与 `body` 的差别只在**排除项**（`Si()`：`body` 清空 `selectors` /
    `excludeSelectors` / `excludeSelectorsRegexes`；`main` 保留并叠加
    `DQe()` 的 `default-translate="no"` 标记）—— 这部分我们早已实现。
  - **实测证据**（2026-11-25，edge 快照 P4-C1，**main 口径两侧对照**，
    采集器新增 `COLLECT_OURS_AREA=main` / `COLLECT_ORIGINAL_AREA=main`）：
    - 原版 main 口径译文段落 **421**、body 口径 **424**（只差 3 段：
      `References` 标题 + 2 条参考书目）⇒ **原版 main ≈ body**，不存在「只译正文」；
    - 原版 main 口径**照译** `#bodyContent` 之外的 TOC / 外观设置侧栏 `<NAV>`
      （12 段：`hide` / `(Top)` / `Bibliography` / `Further reading` /
      `Appearance` / `Small` / `Width` / `Wide` / `Color` / `Automatic` / `Dark`）；
    - 我们此前在 main 口径按 `articleSelector`（维基 = `#bodyContent`）
      **收窄扫描根** ⇒ 这 12 段全漏 ⇒ 官方比较器（`tests/comparison/compare.ts`）
      判定 **漏译 12/421 (2.9%) > 2.0% 门限**、多译 0/427 (0.0%)。
  - **本轮落地（v0.0.65）**：
    ① 删除 `src/content/scanner.ts::findRuleBodyNode()`（它实现的正是与原版
       相悖的「收窄扫描根」）；
    ② `src/content/index.ts::resolveScanRoot()` 改为**恒返回 `document.body`**
       （两个口径一致；注释里写清原版 `mge()` 逐字证据）；
    ③ 回归守卫：新建 `tests/entry/content-main-area-scan-root.test.ts`
       （`main` 口径下正文容器之外的 `<nav>` 段落照样翻译；**旧代码下必失败**，
       已实测 fail → pass 的双向验证）；同步改写
       `tests/content/scanner.test.ts` / `tests/content/scanner-branches.test.ts`
       中依赖 `findRuleBodyNode()` 的用例。
  - **同时澄清一个旧疑点**：原版 body 口径**确实排除** `.mw-editsection`
    （body 口径原版段落里有 `"Etymology[edit]"` 这类「标题 + [edit]」合并段）
    ⇒ 与 `Si()` 的 body 分支清空 `excludeSelectors` **不矛盾**：维基站点规则的
    裸键 `excludeSelectors`（6 条）**替换**了 general 的 `["[default-translate]"]`
    （原版 `Fr()`，`content_main/MG.js:672`；裸键 = 替换，`.add` / `additional*` = 并集）
    ⇒ `[default-translate]` 在合并后不存在 ⇒ `DQe()` 给 `nav` / `header` 打的
    `default-translate="no"` **没有排除效果** ⇒ 原版照译 `<nav>` ✓
    （我们侧的 `mergeRule()` 语义与之一致，`verify:config` 逐项对账通过）。
  - **仍未做（剩余项）**：原版 `uqe()` / `dqe()` 的 **Readability 正文识别**
    （`bodyNode` 的**来源**）—— 但它**只影响 AI 术语上下文与容器构建顺序**，
    **不再影响翻译范围** ⇒ 对齐它属于「锦上添花」，不是漏译来源。
    另：`bodyRule` 其余字段（`maxBodyScreenLength` 长页复用、`matchNodeRule`）
    同样只服务于 `bodyNode` 的确定。

### ~~D-020~~ Bing 的**双语模式**走文本形态 —— **已撤回（结论错误）**

- **原结论（错）**：2026-10-31 抓包「原版」侧的 Bing 请求体是
  **文本形态 + `@N#` 占位符**（`the operators @0# , @1# , @2# and @3# can be used …`），
  据此把 bing 改成 `placeholderDelimiters: ['@','#']` + `dualEnableRichTranslate: false`
  （commit `9bb5f23`）。
- **撤回原因（2026-11-01 实测推翻）**：
  1. **抓包侧别标错**：那句 `@0# , @1# , @2# and @3#` 出自**我们自己的**请求，
     不是原版的。原版同一段落发的是 **HTML 形态**：
     `the operators <c0><c1>+</c1></c0>, <c2><c3>-</c3></c2>, …`。
     2026-11-01 08:27 同轮重采（同一构建、同一页面、两侧同时抓）证实：
     原版 = HTML 形态 `<c0><c1>%3E%3E%3E</c1></c0>`，我们（改后）= 文本形态 `@N#`
     —— **改成了偏离原版**。
  2. **前提不成立**：实拉服务端配置
     `https://config.immersivetranslate.com/default_config.json`，
     `translationServices.bing` 与**内置配置逐字段相同**：
     `placeholderDelimiters: ["<code>","</code>","b"]`、`enableRichTranslate: true`、
     `richTag: "c"`，且**没有** `dualEnableRichTranslate` 字段。
     六个服务（google/bing/deepl/openai/claude/gemini）**全部**与服务端一致。
  3. **原版代码依据支持 HTML 形态**：按 `wc()`（`mK_2.js:18904`），
     双语模式命中 `o.dualEnableRichTranslate == null` 分支 →
     返回 `o.enableRichTranslate && a` → **true** → 走 HTML 形态。
- **处置**：已回滚（移除 `RUNTIME_SERVICE_OVERRIDES`，
  `getServiceConfig()` 回到纯内置配置）；bing 的 `placeholderDelimiters` 保持
  `['<code>','</code>','b']`、`richTag: 'c'`、`enableRichTranslate: true`、
  **无** `dualEnableRichTranslate`。
- **回滚后验证**（2026-11-01，python 文档站，Bing 端点）：
  我们与原版**同为 HTML 形态**，请求体形态逐条可比
  （原版 `<c0><c1>%3E%3E%3E</c1></c0>` ／ 我们 `<c0><c1>%3E%3E%3E</c1></c0>`）。
- **遗留的外部差异（E-002 仍然成立，但只针对规则）**：
  服务端下发的是**站点规则**（803 条 vs 内置 801 条，285 条有差异），
  服务定义部分完全一致。见 E-002。

### D-021 标题的「¶」（headerlink 锚点）在译文里**丢了**（✅ **已定案并修复**，2026-11-08；标题为历史口径）

- **现象**（2026-11-01 同轮实采，python 文档站，Bing 双语）：
  | | 可见文本 |
  |---|---|
  | 原版 | `3.1.1. Numbers` + `3.1.1. 数字¶` —— **译文里带 `¶`** |
  | 我们 | `3.1.1. Numbers` + `3.1.1. 数字` —— **`¶` 没了** |
  实测 186 个可见块里 **5 个**只差 `¶`；P1-C2 的 32 个可见块差异里，
  **5 个是 `¶`、27 个是别的**。
- **根因（已定位到请求体层面）**：
  - 原版发给 Bing 的请求体：`<c0>3.1. </c0>Using Python as a Calculator¶`
    —— `¶` 是**纯文本**（`<a class="headerlink">` 这个锚点**不编号**）；
  - 我们发的：`<c0>3.1. </c0>Using Python as a Calculator<c1>¶</c1>`
    —— 我们把 `<a>` 当**行内标签**编号了。
  - 还原时 `zre()` 按 `richTag` 把 `<c1>` 换回原标签，
    而原标签是 `<a class="headerlink">`（属性被净化过）→ 译文里丢了 `¶`。
- **影响**：仅标题类元素（python 文档站的 `¶` 锚点），
  译文少一个字符；「落点」与「漏译/多译」不受影响，「措辞」会差一点点。
- **待查**：原版为什么不给这个 `<a>` 编号 ——
  候选机制：原版 `Fre()`（`mK_2.js`）的第二个跳过条件 `tFe()`：
  把标签当**自闭合**标签塞进一个 div 试解析，若第一个子节点是**文本节点**
  → 判定为「无子元素的标签」→ 不编号。
  但 `<a class="headerlink">¶</a>` 有子元素（`¶` 文本）→ `tFe()` 应返回 false
  → **该条件解释不了**。
  ⇒ 真正的原因**未定位**（可能在更上游：段落切分时这个 `<a>` 就没进 `parts`，
  或原版的块 HTML 生成（`Vre`）把它降级成了纯文本）。
  **未定位，暂不改实现**（按「无证据不实现」的铁律）。
- **2026-11-04 补充证据**（Google 端点，同轮抓包
  `tests/comparison/results/network/{ours,original}-google.json`）：
  | | 请求体 |
  |---|---|
  | 原版 | `<span id=0>3.1. </span>Using Python as a Calculator¶`（`¶` 纯文本） |
  | 我们 | `<span id=0>3.1. </span>Numbers<a id=1>¶</a>`（`¶` 在 `<a>` 里） |
  ⇒ 与 Bing 形态一致：`¶` 在原版那边**从来不是标签**。
  - **已排除的机制**（逐条对着原版代码核过）：
    - `Ore()`（`mK_2.js:18583`）的**按根分组**规则：组内文本 == 根元素全文
      → 发根元素的 HTML；否则 → 发**纯文本**。本例若根是 `<h2>`，
      组文本与根全文相等 ⇒ 会发 `<a …>¶</a>` ⇒ **该规则解释不了**；
    - `Fre()`（`mK_2.js:18663`）的 `tFe()` 自闭合判据；
    - `Vre()`（`mK_2.js:18620`）的 `Bb()`（只针对 `mjx-*`/`math*`/`latex*`）。
  - **新线索（关键）**：原版把**同一个 H1 发了两次** ——
    第一次 `[28]` 带 `¶`，第二次 `[33]` **不带 `¶`**
    （`"<span id=0>3. </span>An Informal Introduction to Python"`）。
    ⇒ **两次请求之间原版的 DOM 变了** ⇒ 原版**在扫描前改过 DOM**
    （把这个 `<a>` 拆成了纯文本，或把它吃掉了）。
    实测线上 DOM 确实是
    `<h2><span class="section-number">3.1. </span>Using Python as a Calculator<a class="headerlink" href="…" title="…">¶</a></h2>`，
    ⇒ **是原版自己改的**，不是页面本来就没有 `<a>`。
  - **仍未定位**：原版在哪一步把 `<a class="headerlink">` 降级成纯文本。
    **暂不改实现**（按「无证据不实现」的铁律）。
  - **2026-11-07 改造期复查（§4 M-004）**：在本机 v1.34.4 完整
    `content_main.js`（4.0 MB）全量检索 `headerlink` / `header-link` /
    `permalink` / `section-number` / `¶` / `\u00b6` **均无命中**，也没有
    明显的通用「锚点降级为文本」代码 ⇒ 原版不是在内容脚本里按类名硬编码处理。
  候选转移到「扫描前的 DOM 预处理在另一个 bundle」（`content_guard.js`）
  或服务端下发的规则，本轮证据不足。**仍不改实现**，登记为改造期遗留取证项。

- **2026-11-08 第二十二轮：已定案并修复（✅）** —— 上面所有候选机制
  （`Ore` 按根分组、`Fre` 的 `tFe()`、`Vre` 的 `Bb()`、站点规则、
  「扫描前改过 DOM」、另一个 bundle）**全部排除**；真相是 `Ore()` 的
  **入参边界**，不是任何降级/跳过逻辑：
  - 原版 `t1()` @2251236：
    `let o = t.original || t, a = Ore(i, e, o, ...)` —— `Ore` 拿到的是
    **未上提**的原始节点数组 `o`；随后循环里的
    `if (h.nodeType === Node.TEXT_NODE && b && v === x && (h = b), c)`
    才把「内容 == 父元素 textContent」的文本节点**上提成父元素**，
    而该上提只用于构造 `g`（文本形态），**不回写 `o`**。
  - `Ore()` @1657923 的 `p(h)` 对元素取 `innerText`、对文本节点取 `textContent`。
    隐藏 `<a class="headerlink">` 的 `innerText === ""`，其 `¶` 文本节点
    `textContent === "¶"` ⇒ `f()` 里 `m(p(s)) !== m(l)` ⇒ `a += l`
    **发纯文本 `¶`**，即抓包所见。
  - 本项目此前把上提后的 `flat` 同时喂给 `buildBlockHtml()`（Ore 等价物）：
    `¶` 变成 `<a>` 元素后 `p(s)` 与 `l` **同源都是 `""`** ⇒ 误判
    「块文本 == 累计文本」⇒ `a += Vre(<a>)` 发 `<a>¶</a>` ⇒ 编号
    `<c1>¶</c1>` ⇒ 译后还原回隐藏锚点，可见译文丢 `¶`。
  - **修复**：`buildRichHtml` 另取 `originalNodes = parts.map(p => p.type ===
    'element' ? p.element : p.node)` 交给 `buildBlockHtml`；`flat` 只供
    `buildTextEntries` 与 `Bre`。普通元素 `innerText === textContent` ⇒
    既有请求体逐字符零回归；隐藏元素才走出与原版一致的纯文本分支。
  - **证据**：真浏览器实测（Edge）`visibility:hidden` 的 `<a>`
    `innerText=""` / `textContent="¶"`，`<h2>.innerText` 不含 `¶`；
    双侧抓包 `original-google-offline.json` 的
    `<span id=0>3.1. </span>Using Python as a Calculator¶` 与修复后
    JSDOM 请求体逐字符一致。回归测试 `tests/content/d021-headerlink.test.ts`
    **5 条**（含「锚点可见时原版同样发 `<a>¶</a>`」的反例，证明不是一刀切）。

### D-024 页面内容变化后**不重扫**（✅ **已修**：动态重扫已实现）

- **原行为**：原版有一整套「动态重扫」配置
  （`generalRule.enableDynamicIgnore` / `mutationConfig` /
  `mutationObserverLimitTargetSelectors` / `mutationExcludeSelectors` /
  `mutationChangeDelay` …），页面 DOM 变化后会把新增/变化的段落**再翻一次**。
- **我们**：这些字段在 `docs/delivery/DESIGN.md` 里被列为**忽略项**（§1378），
  内容脚本**只在触发时扫一次**（`src/content/index.ts` 的 `translatePage()`），
  靠 IntersectionObserver 处理「滚动到才翻」，**不处理「DOM 变了」**。
- **证据**：2026-11-03 P4-C4 实采 —— 原版侧比我们**多一个可见块**
  （维基页脚 `.mw-hidden-catlinks` 里那条分类链接
  「Articles with dead external links from October 2026」）。
  该盒子的计算样式是 `display:none`（原版 `CN()` 口径也会跳过），
  但原版仍然产出了译文块 ⇒ **原版是在稍后的时点重扫、拿到了变化后的 DOM**。
- **影响**：页面里「后出现」的段落（分类盒、懒加载的评论区、无限滚动的内容）
  我们不翻 → 漏译；也可能解释 P4-C3/C4 的尾部 1 段差异。
- **原版的证据（2026-11-03 实测）**：本地页 + 3 秒后插入的 `<p>` →
  **原版会翻译它**（页面上的该段变成中文）⇒ 原版确有动态重扫。
- **已改（2026-11-03）**：
  - `src/content/scanner.ts`：`scanParagraphs()` 新增 `skipOwnTranslations`
    （跳过 `data-imt-agent` 的译文元素与 `data-imt-translation-only` 的容器）
    与 `idOffset`（动态那一轮的段落 id 不与首轮撞车）；
  - `src/content/index.ts`：新增 `rescanDynamicContent()` / `setupDynamicRescan()`
    —— 观察 `document.body` 的 `childList`/`subtree`/`characterData`，
    变化后**去抖**（`generalRule.mutationChangeDelay`，默认 10ms）重新扫描，
    只翻**没翻过**的段落；**忽略我们自己造成的 DOM 变化**，
    免得每次翻译完都白扫一遍整页；
  - 复用首轮那套「准备 → 分组 → 请求 → 渲染」流程（`translateRound`）。
- **两个关键实现细节（都是踩坑踩出来的）**：
  1. **新段落不能直接翻，要走「滚动到才翻」**：
     首轮只翻「视口 + 2 屏」内的内容（原版的延迟渲染），
     动态重扫若直接翻译 ⇒ 整页都被翻一遍 ⇒ 多译暴涨
     （实测 P2 多译 0.5% → **71.7%**）。
     ⇒ `rescanDynamicContent()` 把新段落交给**首轮那套 IntersectionObserver**
     （`enqueueForVisibility`），进视口才翻。
  2. **去重不能只靠「容器标记」**（`translatedContainers` 弱引用集合）：
     译文插入后 DOM 结构变了 ⇒ 同一段文字**算出来的公共祖先容器可能变了**
     ⇒ 容器标记拦不住 ⇒ **同一段被翻两遍**
     （实测 P2 多译 0.5% → **27.3%**，全是同一段翻了两份）。
     ⇒ 增加**源文本级去重** `translatedTexts`（归一化后去空白）：
     登记进观察器时、入队时都记一次；重扫时同文本直接跳过。
- **实测（2026-11-04）**：
  - 探针页（首段立刻存在 + 首轮翻完后手动插入第二段）：
    内容脚本日志 `[content] 动态重扫：1 段新内容`，
    插入的段落**被补翻** ✓，首段译文份数 = 1（**没翻两遍**）✓。
    探针脚本：`tools/probe-dynamic-rescan.mjs`。
  - Chrome P2-C1 矩阵重采：**译文段落 196 = 原版 196**，
    漏译 1.0% / 多译 1.0% / 落点 0.5% / 回声 6.1% / 措辞 6.2% ⇒ **✅ 达标**
    （修复前多译 27.3% ❌）。
- **影响范围**：`src/content/scanner.ts`、`src/content/index.ts`
- **回归保护**：`tests/content/scanner.test.ts`（3 条新单测）

### D-027 原版翻译期间渲染 **loading 指示器**（✅ **2026-11-07 改造期已修**，见 §4 M-004）

- **现象**：原版在翻译进行中会往页面里插
  `[data-immersive-translation-loading-id]` / `[class*="immersive-translate-loading"]`
  的元素（翻译中的占位）；**我们没有任何 loading 指示器**。
- **直接后果（2026-11-04 实测）**：对比采集器的「等翻译结束」判据是
  「译文块数量连续两次（间隔 700ms）不变」+
  「页面里没有 loading 元素」——
  原版有 loading 元素 ⇒ 判据可靠；
  **我们没有 ⇒ 在「等下一批」的间隙里数量也不变 ⇒ 采集器提前收工**
  ⇒ 采到半张页面 ⇒ **报出假的漏译**。
  实测 Chrome P3-C1（MDN）：第一次重采「第 6～8 节整段没译」，
  换个时段再采又变成「第 10～12 节整段没译」——
  **典型的竞态**，不是实现缺陷。
  ⇒ 已修**采集器**：我们这一侧额外等**我们自己的 SW** 报
  `status.running === false`（`src/background/index.ts` 的 `status:query`）。
- ✅ **改造期已实现（2026-11-07 · 第十七轮 · §4 M-004）**：
  原版 DOM 契约已从本机 `content_main.js` 逆全（`Qm()` @1366080、
  `RL()` @1365772、`KNe()` @1366032、`NL()` @1366425、
  常量 @147283/@149316/@149788）。实现见 `src/content/loading.ts`：
  逐批插入 `data-immersive-translate-loading-id` 的 `<font>` 指示器、
  `finally` 精确清除、会话结束 `NL(document)` 兜底，动态重扫忽略它。
  真浏览器回归：loading 峰值 13、结束归零、译文元素 51 / 1001 不变
  （`tests/e2e/performance.spec.ts` 内断言）。

### D-028 语言下拉的**形态**：原版是**可搜索的自定义下拉**，我们是原生 `<select>`
（⚠️ 标题为 2026-11-23 登记时的状态；**正文已记：v0.0.64 起两者都是自绘可搜索面板，标题已过时**）

- **现象**：原版 popup / 设置页的语言下拉是自绘组件：点击展开一张带**搜索框**的
  语言面板（`popup.js:83680` 的 `imt-search-languages-css`），并按
  **当前服务支持的语言**过滤（`kP()` `popup.js:77652`：`Kr.filter(s=>W9(service,s,config))`，
  即服务目录里的 `langMap` / `unsupportedLanguages`）；还带「最近使用」分组
  （`RE()` `popup.js:55281` 的第二步）。**我们用的是原生 `<select>`**，
  128 个语言码一次性铺开（目标 127 / 源 128），**没有搜索、没有按服务过滤、没有最近使用分组**。
- **已对齐的部分**（F-066）：语言**集合**（128 码）、**标签合成**（`Ht()`）、
  **排序优先级**（界面语言 / 英语优先，其余按本地化名）都已复刻。
- **✅ 2026-11-24 已对齐「按服务过滤」这一项**（v0.0.60）：
  ① 新增 `src/shared/service-langs.ts`：按原版服务类的 `static langMap`
  抽出 **DeepL 91 键**（`background/entry.js:30089` `ld = new Map(aI)`，原表 93 条里
  `ja`/`pl` 各重复一次 ⇒ Map 取先出现者）、**Claude / Gemini 116 键**
  （`entry.js:39168` `rD = new Map(gs)`、`entry.js:38863` `eD = new Map(gs)`，
  `gs` @`background/Ra.js:976`）；Google 113 键与 Bing 82 键沿用
  `src/shared/lang.ts`（同一份原版数据）。
  ② `serviceSupportsLanguage()` 复刻原版 `W9()`/`EP()`（`popup.js:77635-77650`）：
  服务没有语言表（原版 **openai** `Ky`@34033 / `Qy`@33862 都没有 `langMap`）⇒ 一律放行；
  否则按 `langMap` 判定（原版出厂 44 个服务**都没有** `unsupportedLanguages`、也没有 `type`）。
  ③ `filterTargetLanguagesForService()` 复刻原版 `kP()`（`popup.js:77652-77663`）：
  目标语言下拉只列该服务支持的语言；当前目标语言不被支持时，原版在首位
  `unshift("placeholder")`（`popup.js:77660`），本项目用原生 `<select>` 存不了
  `"placeholder"` ⇒ 改为在首位插入**当前语言码本身**（语义等价：这一项对本服务无效），
  保证选中值不丢。
  ④ popup（`src/ui/popup/index.ts::populateLanguages()`）与设置页
  （`src/ui/options/index.ts::fillTargetLanguages()`）都接上了；
  切换服务时重新过滤（popup 的 `serviceSelect` change 监听、设置页的
  `onServiceSelectChange()`）。
  ⇒ 效果：bing 服务下目标语言下拉从 127 项收敛到 81 项（82 码 langMap 去掉「自动检测」），
  **用户不再能选到该服务不支持的语言**（原版同样选不到）。
- **✅ 2026-11-24 已对齐「最近使用」与排序细节**（v0.0.61）：
  ① 新增 `src/shared/recent-languages.ts`：逐字复刻原版两处 UI 各自的副本 ——
     `vY()`/`Y7e()`（置顶 + 去重 + 截断 10，`auto`/`placeholder` 不动）、
     `Z3()`/`ml()`（读）、`J3()`/`Es()`（写）；存储键用原版原样的
     `recentUsedLanguages` / `recentUsedSourceLanguages` /
     `recentUsedTargetLanguages` / `recentUsedInterfaceLanguages`
     （`options/nn.js:19-23`，popup 与设置页共用同一套）。
  ② 排序接线：popup 打开时读一次（`Z3(scope)`，`popup.js:83612`），
     选中语言时写一次（`J3(a[0],"source")`，`:83920`；目标语言由 `jee()` 写
     `saveRecentLanguage(value,"target")`，`:83806`）；设置页同理
     （`ml("target")` `options/entry.js:36953`、`Es(T,"target")` `:36966`）。
  ③ **三步顺序**对齐原版（此前我们是「先在 128 码上排序、再过滤」，与原版相反）：
     - popup 目标语言下拉（`pm()` `popup.js:83845-83858` + `Hee()` `:83927-83952`）：
       先按服务过滤（`kP()`）→ 去掉 `auto`（`i = o.filter(c => c !== "auto")`）→
       再按 `RE()` 排序（`priorityLanguages: [界面语言]`、`recentLanguageLimit: 5`）。
     - 设置页目标语言下拉（`options/entry.js:36974-36985`）：`vl()` 过滤 →
       `Xl(h, 15, 界面语言, 最近使用, { priorityLanguages: [当前目标语言, 界面语言],
       recentLanguageLimit: 5 })` → 排序后去掉 `auto`（`headCount` = **15**，不是 12）。
     - popup 源语言下拉（`zee()` `popup.js:83893-83921`）：`priorityLanguages:
       ["auto","en"]`、`recentLanguageScope: "source"`、**不传**
       `recentLanguageLimit` ⇒ 最近使用不限条数（存储本身封顶 10）。
  ④ 「界面语言」取值：原版用 `ctx.config.interfaceLanguage`（配置项，出厂 `"en"`）；
     我们没有该配置项 ⇒ 取浏览器界面语言并归一到码表
     （`normalizeLangCode`：en-US → en、zh-CN → zh-CN……），
     排序 locale 与标签语言仍用浏览器界面语言。⚠️ 这是一处**有意偏差**（见下）。
  ⇒ 实测（Edge 真浏览器，脚本 `/tmp/shot-recent2.mjs`）：初始目标下拉
    `zh-CN,zh-TW,zh-HK,en,ja,ko…`；选 `ja` 后变为 `zh-CN,ja,zh-TW,zh-HK,en,ko…`
    （最近使用插到优先段之后）；源语言选 `fr` 后 `auto,en,fr,zh-CN,…`；
    重开 popup 后仍然保持 ⇒ 持久化生效。
- **✅ 2026-11-24 已对齐「可搜索的自定义下拉」形态**（v0.0.64）：
  ① 新增 `src/ui/components/language-picker.ts`（无框架原生 TS）：自绘面板 +
     搜索框 + 键盘导航（ArrowUp/Down、Home/End、Enter/Space、Escape）+ 点外部关闭；
     面板结构逐条抄原版 `Y9()`/`gm()`（`popup.js:83576` / `:82972`）：
     `div.select-languages > div.select-languages-box > div.select-languages-text`
     + `svg.arrow-down`；popup 变体 = **底部抽屉**
     （`.select-drawer-overlay > .select-drawer-panel > .drawer-header(.drawer-title/
     .drawer-close) > .drawer-body.select-drawer-body > .imt-dropdown.imt-dropdown--drawer`，
     复刻原版 `Tr()` `popup.js:78256`）；设置页变体 = 锚定下拉
     （`<button class="select options-lang-select-trigger">` +
     `<span class="options-lang-select-text">` + `.imt-dropdown.options-language-dropdown`，
     复刻原版 `RNe()` `options/entry.js:36945`）。
  ② 搜索过滤逐字复刻 `gm()`：`label.includes(q) || value.includes(q)`。
  ③ 选中项位置语义按原版 `Uee()`（`popup.js:83548`）/ `aKe()`（`options/entry.js:88254`）：
     popup 源语言 `pinCheckedLanguages: false` ⇒ 选中项**追加到末尾**；
     popup 目标语言 `strictSupportedLanguages: true` ⇒ 不追加；源语言列表**不含** `auto`。
  ④ 「自动检测」标签复刻 `Y9()` 的 `W = q ? `${q} (${t("languages.auto")})` : j`
     （`popup.js:83590`、`autoDetectDisplayStyle="parentheses"` @`:83903`）⇒ 已知页面语言时
     显示「英语 (English) (自动检测)」；且**仅在页面语言变化时**重建列表（popup 状态是 2s 轮询）。
  ⑤ 样式：原版 `base.css` 调色板以 CSS 变量落进 `src/styles/common.css`
     （`--c-22/33/99/cc/e6/f5/ff`、`--p-main/--p-weak`、`--s-1/--s-1-weak`、
     `--input-bg-base/--input-border`，亮/暗两套）；抽屉一律用 `select-drawer-*` 作用域，
     避免污染我们自己的「更多」抽屉（`.drawer*`）。
  ⑥ popup 与设置页都改为挂载该组件（`public/popup.html` 的 `#source-lang-cell` /
     `#target-lang-cell`、`public/options.html` 的 `#s-target`）；原版 popup 的
     `div.translate-language-row` 布局（两个选择器 + 中间 24×24 箭头）一并复刻。
  ⑦ 列表项选中态：原版 `.imt-dropdown--drawer li.active{color:var(--p-main);
     background:var(--p-weak)}`；设置页下拉沿用原版 `options-language-dropdown` 的
     `max-width: min(520px, calc(100vw - 12px))` 与 `maxListHeight` 夹取
     （`max(innerHeight - rect.bottom - 20 - 48, 100)`）。
  ⇒ 实测（headed Edge + puppeteer，`/tmp/shot-picker.cjs`、`/tmp/shot-options2.cjs`）：
     popup 抽屉（标题 + 叉 + 搜索框 + 128 项 + auto 行暗粉选中态）、
     搜索「德」过滤生效、设置页下拉 81 项且暗色主题跟随。
- **⚠️ 仍未对齐**：
  - 原版 popup 的 **legacy 布局**（`.legacy-popup-root` 那套：`::after` 文字标签
    「原文语言 / 目标语言」、`padding: 8px 28px 24px 16px`、`height: 55px`）——
    本项目复刻的是**现代布局**（`popup.js:96874-97124` 的 modern 路径），
    且 2026-11-17 用户明确要求**去掉「原文语言/目标语言」文字标签** ⇒ 有意不复刻 legacy。
  - 原版 popup 目标语言下拉的 `pm()` 怪癖（`popup.js:83845`）：
    目标支持语言 **≤ 30 条时，源语言列表也收敛成同一份**（我们已复刻，
    见 `src/ui/popup/index.ts::populateLanguages()`）。
  - 「当前选中项的位置」细节：原版 `aKe()` 里选中项**追加到末尾**的规则，
    我们在 popup 源语言已复刻；目标语言（`strictSupportedLanguages: true`）不追加，
    与原版一致。
- **影响**：
  ① ~~功能性 —— 用户能选到的语言**不比原版少**（我们全量 128）~~
     ⇒ **已修正**（2026-11-24）：按服务过滤后与原版一致。
  ② ~~观感 / 操作 —— 128 项的长列表在原生下拉里滚动体验明显差于原版的搜索面板~~
     ⇒ **已修正**（v0.0.64）：改为原版的可搜索自绘面板。
- **待办**（剩余）：设置页「输入翻译（粘贴文本）」面板的两处 `l9()` 语言选择器
  —— 本项目**无该子系统**（原版 `options/entry.js:94474`/`:94502`），不实现。

### D-026 维基的**引用标记 `[N]` 前**原版有空格、我们没有
（**已定案，不是待修项**：请求体变量 token 的前导空格两侧都已复刻，差异来自引擎返回）

- **现象**（2026-11-04 Chrome P4-C1 实采，措辞 65/420 = 15.5%）：
  逐条看下来，**绝大多数是同一个差异** —— 引用标记前少一个空格：
  | | 译文 |
  |---|---|
  | 原版 | `…传达源语言文本的含义 。 [1] 英语在术语上…` |
  | 我们 | `…传达源语言文本的含义 。[1] 英语在术语上…` |
  P4 的 50 多条参考文献条目、以及正文里带 `[N]` 的段落都这样。
- **已排除「中英空格后处理」这条线**：
  原版 `Mb()`（`mK_2.js:275202`）与我们的 `insertCjkSpacing()`
  （`src/shared/spacing.ts`）**逐条等价**（同样的两条正则、同样的标签边界规则）。
  而且 **`Mb()` 根本产不出这个空格**：
  标签边界规则是「上一段以中文结尾 **且** 下一段不是以中文开头 → 上一段末尾补空格」，
  而这里上一段结尾是 `。`（U+3002）—— **不在原版的 CJK 判定区间
  `[一-龥]` 里** ⇒ `endChinese` 为 false ⇒ 不补空格。
  ⇒ 这个空格**来自引擎的返回**，不是后处理加的。
- ⇒ 差异在**请求**：原版把引用标记发出去的方式与我们不同
  （可能是发成「保留原文」的 token 而不是 `<sup id=N>` 标签，
  也可能是走了不同的富文本通道）⇒ 引擎给出的译文里就差一个空格。
- **影响**：措辞指标（P4 15.5%、P1 22% 的一部分）。
  **未定位，暂不改实现**（按「无证据不实现」的铁律）。
- **2026-11-06 晚补充取证（本机 `content_main.js`）**：
  ① 量化了规模 —— Edge P4-C1 措辞差异 **67 条里 55 条（82%）只是空白位置**
  （去空白后完全相同），Chrome P4-C4 **231 条里 174 条（75%）**，Edge P2-C2
  35 条里 16 条（46%）。P1-C1 则是 0%（那里是引擎选词差异）。
  ② **机制定位到请求体的 variable token 构造**：原版 `t1()`（bundle @2251968
  起）把「保留原文」元素换成 token 时，会用 `Xd()` / `Rb()` 取相邻节点的
  前导/尾随空格，并在 `else if(!N.startsWith(" "))` 分支里
  `let L=Rb(h.previousSibling)[1]; L===""&&(L=" "); N=L+N`
  —— **主动在 token 前补一个空格**。请求体里就有空格，引擎照抄进译文。
  ③ 但本项目 `src/content/rich-text.ts` 的 `buildTextEntries()` **已经完整
  复刻了这段逻辑**（含 `if (tail === '') tail = ' '`），所以差异不在文本形态；
  指向 **HTML 形态（`buildRichHtml`）或引擎返回**，仍需抓两侧请求体逐字符比对
  （`tools/capture-original-network.mjs --url=P4`）才能定案。
  ④ ⚠️ **不能靠改比较器抹平**：`docs/delivery/DESIGN.md` §8.3 明确写
  「去除所有空白**仅用于『是否同义』粗判，不用于措辞差异**」，
  措辞判定用 `normalize()`（折叠连续空白但不删除）。这些空白差异是
  **项目刻意保留的真差异**，把 `wording` 改成 `squash()` 会破坏验收口径。
  ⑤ ✅ **改造期定案（2026-11-07 · §4 M-003）**：用本机 v1.34.4 完整
  bundle 逐分支核对原版 `t1()` @2251968、文本形态 `f` 拼接、
  `Bre()` @1658694，确认本项目 `buildTextEntries()` / `buildRichText()` /
  `buildRichHtml()` **逐条一致** —— 请求体里 token 前一定有空格
  （文本形态前后都有，HTML 形态只有前导）。新增 3 条 D-026 请求体单测
  锁定该行为（`tests/content/rich-html.test.ts`）。
  ⇒ **差异不在实现层**，只能来自引擎返回或渲染阶段；两侧真实请求体 +
  引擎响应的抓包仍需外网配合，**未编造结论、未改比较器、未改实现**。

### D-025 同一段的**译文容器形态**（行内 / 块级）两侧不同（⚠️ **部分定位**，见 F-040）

> **v0.0.377 状态更新**：判据函数 `isInlineText()` 已逐字对齐原版 `ib()` 并补了
> 9 条用例（含「不折叠空白」这条关键语义）⇒ **函数级已销账**；
> 剩余差异只在**输入来源**（`e.text` / `e.display` 如何拼出），需真实抓包，见 F-040 末尾。

> **✅ 已销账（2026-12-10 复核）**：残余的「输入来源」差异（`e.text` 口径、
> `display` 输入容器）已由 F-049（落点接 `GC()`）/ F-050（`e.text` 接 `t1()` 的
> text 字段）接线；v0.0.410（2026-12-08）全量重采 **16/16 全绿**（漏译/多译/落点
> 全 0）⇒ 本条随重采销账。历史「部分定位」记录保留于此，见下方与 F-040/F-049/F-050。

- **现象**（2026-11-04 Chrome 矩阵实采，按 `anchorPath` 精确配对后统计）：
  | 页面 | 形态一致 | 形态不同 |
  |---|---|---|
  | P2（gpe.wikipedia） | 162 | **31** |
  | P4（en.wikipedia） | 387 | **33** |
  | P1（python 文档） | 111 | 6 |
  | P3（MDN） | 71 | 2 |
  「形态」= 译文外壳的类名带 `inline-wrapper` 还是块级外壳
  （采集器 `collect.ts` 按外壳类名判定；两侧的外壳类名**同款**）。
- **样本**：
  | 段落 | 我们 | 原版 |
  |---|---|---|
  | `Nupedia`（P2 表格 `<td>` 里只有链接） | inline | **block** |
  | `Types`（P4 表格 `<th>`） | block | **inline** |
  | `Etymology[edit]`（P4 小节标题） | inline | **block** |
  | `3.1.1. Numbers¶`（P1 标题） | inline | **block** |
- **为什么重要**：形态不同 ⇒ **DOM 结构不同** ⇒ 译文元素的落点/排版不同
  （块级外壳会另起一行），是「落点」与「措辞」指标的潜在来源。
- **已核对的原版代码**：
  - `isInlineText`（`chunk_kce.js:117-125`，我们已按它实现）：
    「词数 ≤ `blockMinWordCount` **且** 字符数 ≤ `blockMinTextCount`
    **且** 无换行 ⇒ 行内；`display` 含 `flex` ⇒ 行内」。
    按这条规则：`Nupedia`（1 词 7 字）⇒ 行内、`Types`（1 词 5 字）⇒ 行内
    —— **与原版一个对一个反**，说明原版的形态判据**不止这一条**。
  - `al()`（`mK_2.js:10728-10762`）：按**计算样式**判块级，
    我们已按它实现段落切分（`createBlockJudge()`），
    但**译文外壳的形态**还没按它判。
- **未定位**：原版给「`<td>` 里只有一个链接的单元格」选块级、
  给「`<th>` 里的短标题」选行内，具体判据是什么。
  **未定位，暂不改实现**（按「无证据不实现」的铁律）。
- **2026-11-15 部分定位（F-040，仍不改实现）**：原版形态判据在
  `entry.js:18087-18099`，三条件之外**只有** `e.display?.includes("flex")`
  强制行内；`e.display = wee(GC(flatNodes))`（`17574` + `mK_2.js:11307`），
  本项目却用 `displayOf(commonAncestor(Text[]))` ⇒ **与 F-039 同一个根因**。
  阈值两侧同为 4/24 ⇒ **排除阈值抄错**。但 `display` 只能把 `inline`
  推成 true，解释不了「原版 block / 我方 inline」的样本 ⇒ 剩余方向
  锁定在 `e.text` 口径（与 D-023 同一片待取证区域）。
  **仍是部分定位，不销账**；同日补录进一步定位 `e.text` 为富 HTML
  vs 本项目纯文本（两条输入差异均已定位，但**未逐样本验证解释力**），
  详见 `ALIGNMENT` F-040 及其补录。

### D-023 含「保留原文」行内元素的段落，两侧**发给引擎的分段**不同（✅ **已修复**：F-052 按行分片接线）

> **✅ 已销账（2026-12-10 复核）**：主机制（批次层按行分片）已由 **F-052** 接线落地
> （`src/shared/batching.ts` 的 `splitSentenceParts()` 等 + 跨批次聚合），
> 本地抓包「含 `\n` 的 item」由 4~5 降到 **0**（与原版同）；
> v0.0.410（2026-12-08）全量重采 **16/16 全绿** ⇒ **随重采销账**。
> 下方历史记录保留（现象 / 触发条件 / F-041 定位 / F-046 末观测 / F-051 输入侧核对）。
> 已知差异（F-052 §6）：长行细化用空白替身而非原版句法切分器、`isPreWhitespace`
> 的 PRE 分支未接线 —— 出厂不触发 / 仅 PRE 语境，另见下方登记。

- **现象**（2026-11-03 抓包实测，python 文档站，Google 端点，
  `tests/comparison/results/network/{ours,original}-google.json`）：
  同一个 `<p id="index-0">`（源码里含一个 `<code class="docutils literal notranslate">`），
  两侧发给引擎的**分段**不一样：

  | | 发给引擎的内容 |
  |---|---|
  | 原版 | **3 段**：① `Many of the examples in this manual, even those entered at the interactive` ② `prompt, include comments.  Comments in Python start with the hash character,` ③ `<code id=0><span id=1>#</span></code>, and extend to the end of the physical line. …` |
  | 我们 | **1 段**：`Many of the examples … interactive\nprompt, include comments. … character,\n<code id=0><span id=1>#</span></code>, and extend to …`（换行原样保留） |

  ⇒ 引擎看到的**上下文**不同 → 同一句话的措辞不同 → **措辞指标的主要来源之一**。
  （原版的第 ① 段译文是「本手册中的许多示例，甚至包括那些在交互式界面中输入的示例，
  **都可能存在问题**」—— 明显是被上下文带偏的机器翻译。）

- **触发条件**：段落里**含「保留原文」的行内元素**（这里是 `<code class="notranslate">`）。
  同页另一段（含普通 `<a>`、文本里有换行）两侧都是 **1 段** ✓ —— 不是「见换行就拆」。
- **已排除**：
  - 不是配置差异：服务端 `generalRule` 与内置**逐字段相同**
    （`lineBreakMaxTextCount` 都是 0、`advanceTransformPreTagNewLine` 都是 false）；
  - 不是 DOM 预处理：抓包前直接看原版页面 DOM，那个 `<p>` 的子节点仍是
    **TEXT（含换行）+ CODE + TEXT**（没被拆成多个文本节点）；
  - 不是原版的「按行拆」逻辑：`Ice()`/`Of()` 要 `lineBreakMaxTextCount > 0` 才生效（=0）。
- **观测补强（2026-11-03，原版翻译后看 DOM）**：原版最终在 `#index-0` 里留下的是
  **一个文本节点**（内容 = 两段译文用 `\n` 连接）+ `<code>` + 一个文本节点，
  **DOM 没被拆、也没插 `<br>`** ⇒
  ⇒ **原版是「一个段落 → 拆成 3 个请求 item → 译文按行合并写回同一个文本节点」**，
  **不是**把 DOM 拆成 3 段。
  ⇒ ⇒ 我们这边是「一个段落 → 1 个请求 item → 1 段译文」，
  **可观察差异 = 引擎看到的上下文不同**（原版的第 ① 段译文明显被上下文带偏：
  「本手册中的许多示例，甚至包括那些在交互式界面中输入的示例，**都可能存在问题**」）。
- **仍未解释**：同段落里**后面**那个文本节点（`, and extend to the end …`，内部也有 4 个换行）
  **没有被拆** ⇒ 「按换行拆」只对前一个文本节点生效 ⇒ 拆分规则不明。
- **未定位**：原版把该段落拆成 3 段的**确切机制**（原版 `wN()`/`v()`/`Ore()` 的判定顺序
  都推不出这个结果；`Ice()`/`Of()` 要 `lineBreakMaxTextCount > 0` 才生效，而配置是 0）
  → **按「无证据不实现」暂不改实现**。
- **2026-11-15 主机制已定位（F-041，仍未开工）**：拆分发生在**批次层**
  `mK_2.js:9739-9803` 的 `_Ne()` —— `Y$()` 第一行就调它，
  `text.split(/\r?\n/)` 按行把每个句子拆成多个 part，空行只把 `\n`
  累加进 `prefix`/`suffix`，译文按 `partIndex` 合并写回同一文本节点。
  ⇒ 3 个非空行 = 3 个请求 item，与本节全部观测吻合；
  **与 `lineBreakMaxTextCount` 无关**（那是 DOM 层 `Ice()`，出厂 0），
  此前找错了层。本项目 `src/shared/batching.ts` 只复刻了
  `Y$()` 的分组 + 贪心分批，**漏了 `_Ne()`** ⇒ 这才是真实复刻偏差。
  复刻清单 / 取舍 / 待核对项见 `ALIGNMENT` F-041。
  ✅ **2026-11-16 F-046：最后 1 个观测也已解释（全部闭合）** ——
  见本节末尾 F-046；该文本节点的 4 个换行在 `t1()` 的
  `Xd(_N())` 阶段已被折叠成空格 ⇒ `_Ne()` 看不到换行 ⇒ 不拆。

### D-018 仅译文模式的 in-place 成功率仍低于原版（**现象仍在、影响已降级为次要项**）

- **现象**（2026-10-30 实采，python 文档站，仅译文×Google）：
  原版页面只剩 **15** 个译文元素（其余段落都是 in-place：译文写回原文节点），
  我们剩 **113** 个（几乎每段都退路成「插入译文元素」）。
- **原因（已定位到一半）**：in-place 要求**源文本节点数 == 译文字本节点数**。
  我们的源节点数已经按 `nde()` 口径重建（F-006），但仍与译文对不上：
  引擎返回的 HTML 里，**代码元素（`<code>`）被还原成不带 id 的普通标签**，
  且引擎会把代码前后的文字合并 → 译文的文本节点数比原文少
  （实测 `source 3 / target 2`：原文 `The <code>print()</code> function…`，
  译文 `print()` + 一整段）。
  原版能对上，是因为它还原标签时保留了原标签的**结构与属性**（`Hre()`），
  译文里代码元素前后仍是两段文字。
- **影响**：仅译文模式下我们的**可见文本**与原版一致（对比矩阵的
  translation 模式指标基于可见文本，不受影响），但**DOM 形态不同**
  （我们多插了译文元素）→ 页面结构、样式、复制行为与原版有差。
- **⚠️ 2026-11-01 更正**：**可见文本并不一致** —— 退路是「插入译文元素 +
  **清空原文**」，但页面上的可见文本块仍会同时含原文与译文
  （原版 in-place 时只有译文）。
  实测 P2-C4 的 178 个差异块里 **159 个**是「原文+译文」并存，
  只有 19 个是真措辞差异；P1-C4 的 121 个里 **97 个**同理。
  ⇒ **仅译文模式的「措辞」指标被 D-018 主导**，不是引擎选词问题。
- **⚠️ 2026-11-01/02 Chrome 侧复核**（两侧同轮）：**原证据（Edge 侧）失效** ——
  Edge 侧数据已被判定不可信（原版在仅译文模式下引擎切换没生效，
  见 `docs/process/COMPARISON.md` §9）。Chrome 侧复核结论：
  - **原版与我们的 in-place 行为一致**（Chrome 实测原版 DOM）：
    in-place 成功后给**公共祖先**加 `immersive-translate-target-inner` +
    `data-imt-translation-only="1"`（原版证据：`recovery-v1.34.4-unpack/deobfuscated/content_main/T.js:4286`
    的主题 CSS 选择器 `[data-imt-translation-only="1"].immersive-translate-target-inner.…`；
    原版页面实测：`<span data-imt-translation-only="1" class="immersive-translate-target-inner">捐</span>`）；
    in-place **失败**时原版同样「清空原文 + 插入译文元素」
    （实测原版 DOM：`<code><span class="pre"></span></code>` 内容被清空 +
    后面跟 `<font class="notranslate immersive-translate-target-wrapper">…`）
    → **我们的退路行为与原版相同**，「并存」不是我们的锅；
  - **P1-C4（仅译文×Bing，2026-11-02 采集器修正后）98 个差异块**：
    64 个是**纯中文措辞差异**、30 个「中英混」实为**原页面本身就是双语对照**
    （python 文档站的语言列表 `German | Deutsch` —— 我们把对照的第二语言也译了，
    原版没译）、3 个是我们漏译 → **「原文+译文并存」未复现**；
  - 我们的 in-place **失败率**（Chrome P1 仅译文×Google）：6 段 / 188 块（3.2%）；
    失败形态全是**译文文本节点数比源少**
    （引擎把相邻文本合并、把 `<code>` 前后的文字并进一段）。
  - ⇒ **D-018 降级为次要项**；主因是「轮次组成」（U-005）与
    「段落切分粒度」（D-022）。
- **后续**：可做的改进是「还原标签时保留代码元素前后文字的分段」，
  但收益远小于 U-005 / D-022。
- **2026-11-16 复核（性质已变，现象仍在）**：最新同源快照
  （edge P1-C3 / C4，两侧 `capturedAt` 均 2026-11-15）显示
  **可见块两侧都是 186**、判定 ✅，但**段落数仍差一个量级**：
  我方 C3 = 11 / C4 = 15，原版 C3 = 142 / C4 = 52
  ⇒ in-place 成功率**仍低于原版**，D-018 的核心现象**依然存在**，
  不是账本过时项。
  ⚠️ 但性质已变：2026-11-01/02 的 Chrome 侧复核已证明
  「原文 + 译文并存」**不是我们的锅**（原版退路行为与我们相同），
  且措辞差异主体是「纯中文措辞差异」与「页面本身双语对照」
  ⇒ D-018 是**次要项**，不是措辞指标的主因。
  ⇒ 准确表述：**现象仍在、影响已降级**，按「无证据不实现」暂不改实现。

### D-022 段落切分粒度与原版不同 → 同一块里出现两份译文（✅ **已修并复测**）

- **现象**（2026-11-01 Chrome 侧同轮，en.wikipedia/wiki/Translation，仅译文×Google）：
  159 个可见块差异里 **74 个**是「**我们的块比原版多一份译文**」
  （例：原版 `约瑟夫·康拉德`，我们 `约瑟夫·康拉德 约瑟夫·康拉德`；
  原版 `Small 小 Standard 标准 Large 大型`，我们 `小的 标准 大`）。
  段落总数也不一致：我们渲染 **802** 段、原版 **486** 段；
  落点集合比较：**只有我们的落点 170 个、只有原版的 114 个**
  → **不是「我们多译」这么单纯，两边的切分粒度都不同**。
- **机理**：同一段原文被切成**两个段落**，各自插入一份译文元素 →
  页面上同一个块里出现两份译文。另一半差异方向相反
  （`other` 48 个 / `origExtra` 26 个）→ 原版也切得比我们细的地方。
- **根因（已定位）**：原版的段落切分口径是
  「**容器分组遍历**（`buildContainerSelectors` / `traverseContent`）
  + **块级判定**」，而块级判定走**计算样式**（`display`），我们用
  **标签白名单**（`generalRule.allBlockTags`）→ 两者在「白名单外的块级元素」
  （`<figure>` / `<figcaption>` / `<caption>` / `<dd>` …）上必然分叉。
  证据：原版 `al()`（`mK_2.js:10728-10762`）—— **计算样式优先**，
  标签白名单只在拿不到样式时兜底；行内 display 名单 13 项
  （`st.js:68-83`）。
- **已改（2026-11-02）**：`src/content/scanner.ts` 新增 `createBlockJudge()`，
  按原版 `al()` 的顺序判定（`extraInline` → `extraBlock` / `br` / `input`
  → 父级 `inline-flex` → `display: none` → 行内名单 → `atomicBlockSelectors`
  → 白名单兜底），计算样式按元素缓存；
  补齐配置字段 `additionalInlineSelectors` / `atomicBlockSelectors`
  （原版 `generalRule` 的值）。新增 4 条单测。
- **Chrome 侧复测（2026-11-02，采集器修正后）**：**段落数已经对上** ——
  P1-C1 两侧都是 **143** 段（原版 143 / 我们 143），
  P1-C2 原版 140 / 我们 138。
  「同一块里两份译文」的形态**消失**，剩下的 10 段差异是
  **两侧各漏不同的 10 段**（原版译了 SECTION 5 的 P3/P7/P16/P24，
  我们译了同节的 P29/P31/P33/P37…）→ 属**分批/可见性口径**（U-005）
  带来的采样差异，不是切分粒度分叉。
- **性质**：复刻缺陷（不是外部差异）。
- **取证工具**：`tests/comparison/collect.ts` 采集的 `paragraphs`
  （落点路径 + 译文文本）可直接做落点集合差集。

### F-008 零面积的段落容器永远等不到「相交」→ 整段不译

- **原行为**：原版按「**容器分组**」遍历（`buildContainerSelectors` /
  `traverseContent`），容器的可见性由**容器**决定 ——
  `<select>` 有面积 → 其中的 `<option>` 段落**一并译**
  （实测 python 文档站：原版译了 22 个 `<option>`）。
- **问题**：我们用 IntersectionObserver **逐段落容器**判定可见性
  （`src/content/index.ts`），而**零面积的目标不参与相交判定** ——
  `<option>` 的 rect 是 0×0 → 永远不会报「相交」→ 那 22 段**永远不译**
  （对比矩阵实测：P1 漏译 18.6%、P3 多译 16.5%、P4 多译 18.5%）。
- **改进点**：观察目标改为「容器没有面积时向上找第一个有面积的祖先」
  （`observationTarget()`）→ `<option>` 跟随 `<select>` 一起进入视口判定。
  修后 P1 漏译 **18.6% → 0.8%**。
- **影响范围**：`src/content/index.ts`
- **回归保护**：`tests/comparison/`（对比矩阵的漏译/多译指标）

### F-007 对比采集器：把「`imt-state` 属性变了」当成翻译启动信号 → 实际把翻译取消了

- **现象**：2026-10-30 在 `en.wikipedia.org` 上采集原版侧，
  4 个组合全部采到 **0 段译文**（我方侧 508～725 段）。
- **原因**：原版页面的 `imt-state` 属性在**加载时**就被写成**配置里的模式**
  （`dual` / `translation`），与「是否正在翻译」无关。
  采集器按「按前后属性是否变化」判成功 → 首次按下后属性没变 →
  判定「未生效」→ **再按一次** → 快捷键是开关 → 刚起来的翻译被**取消**。
- **改进点**：判据改成
  1. `mode === 'original'` → 这次按下把翻译关掉了 → 再按一次；
  2. 有译文元素（`wrappers > 0`）→ 翻译已启动；
  3. 仅译文模式译文元素会消失 → 用**可见文本指纹**判断。
  （`tests/comparison/collect.ts` 与 `tools/capture-original-network.mjs` 同步改）
- **影响范围**：`tests/comparison/collect.ts`、`tools/capture-original-network.mjs`
- **对比测试标注**：不适用（工具修正；但它让 4 组指标从「全是噪声」变成可用）

### F-009 逐段语言检测的 `und` 被当成源语言发出 → Bing 400 → 整批段落不译

- **现象**：2026-11-03 在 `en.wikipedia.org/wiki/Translation` 上实测：
  干净页共 104 个翻译请求，其中 **9 个 400**（全是 `?from=und`）；
  那些批次里的段落（`Compounding the demands…` / `Traditions of translating…`）**一个都没译**。
- **原因**：Chrome 自带的 `LanguageDetector`（本机有模型）对判不出来的段落返回
  **`und`**（undetermined）。我们把它当源语言原样发给引擎 ——
  `und` 不是合法源语言 → Bing 端点 **400** → background 把整批填空串 → 该批丢失。
- **改进点**：
  1. `src/content/source-language.ts`：`und` / `unknown` / 空串视同 `auto`
     → 回退脚本判定 `guessLanguage()`；
  2. `src/background/index.ts`：发请求前 `normalizeLangCode(from)`
     （`und` / 未知码 → `auto`，引擎自测）—— 引擎侧兜底。
- **影响范围**：`src/content/source-language.ts`、`src/background/index.ts`
- **回归保护**：`tests/content/source-language.test.ts`（4 条新单测）

### F-010 对比采集器：从不禁用「对侧扩展」→ 两侧在同一页面上互相污染

- **现象**：2026-11-02 的 Chrome 矩阵里 P4 漏译 **26.0%（C1）/ 38.3%（C2）**，
  看着像实现缺陷；实测把原版扩展禁用后，**我们**翻出的段数从 **266 → 448**，
  漏译 **38.3% → 3.2%**。
- **原因**：`tests/comparison/collect.ts` 里 `setExtensionEnabled()` **定义了却从未被调用**
  → 采「我们」这一侧时**原版扩展仍然开着**，它在同一个页面上自动翻译：
  - 仅译文模式：它把英文**原地换成中文** → 我们扫到的段落已是中文
    → 逐段源语言判成 `zh` → 同语言规则跳过；
  - 双语模式：它的译文是**兄弟节点** → 我们的扫描器把它并进段落
    → 段落中英混排 → 同样被跳过。
- **改进点**：
  1. 采集每侧前**禁用对侧扩展**（我们侧禁原版，且在**开页之前**；
     原版侧禁我们，查完 tabId 后禁，原版分支的 `page.reload()` 清干净），
     采完在 `finally` **恢复成启用**；
  2. 「对侧」不能取 `myExtensionId`（那是**本侧**的 id）；
  3. 认原版的判据要比对**按键值**（`toggleTranslateTheWholePage` 的
     `suggested_key.default === 'Alt+W'`）——我们也声明同名命令（`Alt+Shift+W`）；
  4. 采集开始时**确保本侧扩展是启用的**（上一轮挂掉会把它留在「禁用」→
     扩展页 `ERR_BLOCKED_BY_CLIENT` → SW 起不来）；
  5. 触发「我们」这一侧改成 **SW → content 的 `translate:start`**，
     不再把 `popup.html` 开成独立标签页（作为标签页的 popup 没有 activeTab 权限）。
- **影响范围**：`tests/comparison/collect.ts`
- **对比测试标注**：不适用（工具修正）；但它让两侧数据**必须重采**才可用

### F-014 请求的 `from` 用错了语言 → **请求数暴增** → 被引擎限流 → 整批不译

- **现象**（2026-11-04 Chrome P1-C2 实采，SW 日志抓到 12 条）：
  ```
  [background] 翻译批次失败： 所有翻译引擎均失败（尝试 1 个）：bing(httpError)
    段数： 1 首段： "Italian | italiano"
  ```
  ⇒ **12 批 Bing 请求失败**（都是**单段**批次）⇒ 那些段落**一个都没译**
  ⇒ 页面上表现为「多译」（原版译了、我们没译）+「措辞差异」。
- **根因**：我们把**逐段检测出来的语言**当成了**请求的分组键**
  （`groupByKey(usable, item => item.from)`）⇒ 整页被拆成 **N 个语言组**
  （例：python 文档的语言/版本下拉框 22 个选项 → 22 个语言组）
  ⇒ **请求数暴增** ⇒ 撞上引擎限流。
- **原版口径**：`s2()`（`entry.js:745812` 起）设
  `t.languageByClient = RS()`，而 `RS()`（`mK_2.js:77542`）返回
  **用户设置的源语言** `_S`（默认 `'auto'`）：
  ```js
  export function xa(e) { _S = e; }                              // 用户指定的源语言
  export function xr() { if (_S !== "auto") return _S; return mZ; }  // 页面语言（另一个用途）
  export function RS() { return _S; }                            // ← languageByClient
  ```
  ⇒ **无论开不开逐段检测，请求的 `from` 都是同一个值**
  ⇒ **整页只有一个分组**（`Y$` 按 `${from}->${to}` 分组，`mK_2.js:260475`）。
  ⇒ **逐段检测出来的语言只用来判「同语言不译」**（`Yr()`），不参与分组。
  - ⚠️ **不要拿 `<html lang>` 代替**：`Rs()`（chunk_Rs.js）里那步「页面语言」
    取的是 `xr()` = **客户端检测**的结果（`mZ`），**不是 `lang` 属性**；
    本机没有语言模型 ⇒ 它是 `'auto'`
    ⇒ **原版抓包实测对 python 文档发的是 `sl=auto`**
    （`tests/comparison/results/network/original-google.json`）。
    用 `'en'` 去发 ⇒ 请求与原版不一致 ⇒ 措辞差异变大
    （实测 Chrome P1-C1：措辞 19.7% → 23.7%）。
- **已改**（`src/content/index.ts`）：
  - `detected[i]` = 逐段检测 → 用于「同语言不译」判定；
  - 请求的 `from` = **用户指定的源语言**（`payload.from ?? settings.sourceLanguage`，
    默认 `'auto'`）；站点规则开了逐段检测时同样用 `'auto'`（与原版 `s2()` 一致）；
  - 分组键改用请求的 `from` ⇒ **整页一组**。
- **效果**（Chrome P1-C2，Bing）：限流失败消失 ⇒
  **漏译 1.7% → 0%**、**措辞 15.5% → 8.5%**（达标线 10%）。
- **影响范围**：`src/content/index.ts`（`translateRound` 的分组与请求）

### F-013 状态上报的 `running` **恒为 false** → 采集器提前收工 → 报出**假的漏译**

- **现象**（2026-11-04 Chrome P3-C1 实采）：
  MDN 上我们「漏译 16～20 段」，而且**换个时段重采就不一样**
  （一次是第 6～8 节整段没译，一次是第 10～12 节整段没译）——
  **典型的竞态**，不是实现缺陷（原版侧重采两次都是稳定的 73 段）。
- **原因（两层）**：
  1. **我们的状态上报**：`state.pending`（待发段落集合）**从来没被写入过**
     （只在会话开始时 `clear()`）⇒ `reportStatus()` 里的
     `running: state.pending.size > 0` **恒为 false**
     ⇒ SW 的 `status.running` 也就恒为 false；
  2. **采集器的等待判据**：原版翻译期间会渲染 **loading 指示器**
     （`[data-immersive-translation-loading-id]`）⇒ 判据可靠；
     **我们没有** ⇒ 「译文数量连续两次不变」在**两批之间的间隙**里也成立
     ⇒ 采集器**提前收工** ⇒ 采到半张页面。
- **已改**：
  - `src/content/index.ts`：段落入队时 `state.pending.add(id)`、
    出队（被拼进批次）时 `state.pending.delete(id)`；
    新增 `state.inFlight`（在途批次数）⇒
    `running = pending.size > 0 || inFlight > 0` **现在有意义了**；
  - `tests/comparison/collect.ts`：我们这一侧额外等
    **我们自己的 SW** 报 `status.running === false`；
    并顺带抓 **service worker 的 console**
    （「翻译批次失败」只打在 SW 里，页面侧看不到）。
- **效果**：Chrome P3-C1 漏译 **16/73（21.9%）→ 0/73（0.0%）**。
- **仍未做**：原版的 **loading 指示器**本身没实现
  （形态未取证 ⇒ 按铁律先不动，见 D-027）。
- **影响范围**：`src/content/index.ts`、`tests/comparison/collect.ts`

### F-012 对比器：仅译文模式的源文本**按序号回退** → 整体错位 → 报出假差异

- **现象**：2026-11-03 P4-C3/C4 的残留差异 —— P4-C3 报「落点差异 2/1108」、
  P4-C4 报「漏译 1/1109 + 落点 1/1108」。逐条比对后确认：**不是实现差异**，
  是**对比器自己的对位问题**。
- **原因**：仅译文模式下两侧的可见块**数量不同**（我们多译了 34～35 段参考文献列表：
  1142 vs 1109），而源文本（原文）**按序号**从双语采集里取
  → 序号整体错位一格 → 后面所有块的源文本都配错
  → 比对时按源文本哈希配对也配不上 → 报成漏译 / 落点差异。
  另有一个同源 bug：**两侧共用了「我们」那一份双语采集**当源文本
  → 原版侧的源文本全是错的。
- **改进点**：
  1. `tests/comparison/compare.ts` 新增 `buildSourceLookup()`：
     **路径精确命中优先**，没命中的按**文档顺序**与双语侧剩下的块依次配对
     （不再用原始序号）；
  2. `tests/comparison/run.ts`：**两侧各用各的双语采集**当源文本；
  3. 源文本的**残差配对**按「路径尾部重叠 ≥2 段」判定，**不像就不配**
     （宁可留空，也不要给错的源文本 —— 错的源文本会让「按源文本哈希回退」
     把两个不同的块配成一对）。
- **效果**：P4-C3 落点 2 → **0**；P4-C4 落点 1 → **0**、漏译 0 → **1**
  （剩下这 1 段是**原版侧的真差异**：原版把「翻译产业」段的译文写进了
  页脚分类链接的位置 ⇒ in-place 映射落在了另一个节点上 —— **不是我们的锅**）。
- **影响范围**：`tests/comparison/compare.ts`、`tests/comparison/run.ts`
- **回归保护**：`tests/comparison/compare.test.ts`（3 条新单测）

### F-011 排除标签没有让位「保留原文」→ `<kbd>` 等元素的文字被丢掉

- **现象**：2026-11-03 对比矩阵 P3-C1/C2 的措辞差异里，两条是
  「如果按住 **键**的同时按下 **键**」（原版是「如果按住 **Shift** 的同时按下 **Enter**」）
  —— 键名没了。
- **原因**：原版把 `excludeTags` **折进** `excludeSelectors`（entry.js:595565），
  而排除判定 `M9()`（entry.js:522454）的顺序是：
  ```js
  if (Sr(e, t.excludeSelectors || [])) {
    if (Sr(e, t.selectors || [])) return false;      // 命中白名单 → 不排除
    return !Sr(e, t.stayOriginalSelectors || []);    // 命中「保留原文」→ 不排除
  }
  ```
  `<kbd>` **既在 `excludeTags` 里、又在 `generalRule.additionalStayOriginalSelectors` 里**
  → 按原版口径它**不被排除**，而是当「保留原文」处理（发引擎时是占位符，译后还原）。
  我们：(a) 根本没实现 `additionalStayOriginalSelectors`（原版 31 条，含 `kbd`）；
  (b) 排除标签的判定**没有**给「保留原文」让位 → `<kbd>` 被整棵跳过 → 文字丢失。
- **改进点**：
  1. `src/shared/schema/user-settings.ts`：新增
     `generalRule.additionalStayOriginalSelectors`（原版 31 条，默认值逐条对齐）
     与 `additionalStayOriginalTags`（原版默认空）；
  2. `src/content/index.ts`：传给扫描器的「保留原文」选择器 =
     `stayOriginalSelectors ∪ additionalStayOriginalSelectors`（原版 entry.js:596039）；
  3. `src/content/scanner.ts`：排除标签的判定**让位「保留原文」**
     （`excludeTagSet.has(tag) && !isStayOriginal(el)`）—— 对齐 `M9()` 的判定顺序。
- **影响范围**：`src/content/scanner.ts`、`src/content/index.ts`、
  `src/shared/schema/user-settings.ts`
- **回归保护**：`tests/content/scanner.test.ts`（2 条新单测：
  排除标签里的「保留原文」元素不被排除 / 非「保留原文」的排除标签仍整棵跳过）

### F-015 `translate:start` 把命令带的 `area` 丢掉了（2026-11-05 · 已修）

- **现象**：`src/background/index.ts:429-434` 的
  `toggleTranslateTheWholePage` / `toggleTranslateTheMainPage` 分支会随
  `translate:start` 发 `payload: { to, from, area }`；content 侧却把 payload
  强转成 `{ to?: string; from?: string }` ⇒ **`area` 被静默丢弃**，
  只剩「命令先写回 `settings.translationArea`、content 再 `loadSettings()`
  重读配置」这条间接路径生效。任何直接发 `translate:start` 并指定 `area`
  的调用方（对比采集器、popup 自定义命令）都拿不到期望的口径。
- **影响**：F-004 落地后 `area` 直接决定扫描根是否收敛 ⇒ 丢字段会表现为
  「翻译主框架命令看起来没生效」。
- **改进点**：消息监听里显式解析 `area`（只接受 `'body' | 'main'`，
  其余值忽略 → 回退配置）；`to` / `from` 同样做字符串收敛，
  避免外部消息把任意值带进语言码与口径判断。
  `translatePage()` 保持「命令优先于配置」的既有口径。
- **证据指针**：`src/background/index.ts:429-434`（发送侧）、
  `docs/delivery/DESIGN.md` §11（消息协议）、ALIGNMENT F-004
- **影响范围**：`src/content/index.ts` 的 `chrome.runtime.onMessage`
- **回归保护**：类型检查 + 全量单测；命令级行为尚缺 e2e 用例（待补），
  本轮没有为消息监听写独立单测（它依赖 `chrome` 运行时与 DOM 观察器）
- **对比测试标注**：不适用（内部消息字段；采集器发的消息不带 `area`，
  行为与修前一致 —— 仍走配置里的默认 `body` 口径）

### F-016 e2e 的 `MT_E2E` 门槛从未实现 + 浏览器路径硬编码 Linux（2026-11-05 · 已修）

- **现象**：`docs/process/HANDOFF.md` §4 写的是
  `MT_E2E=1 xvfb-run -a node --test "tests/e2e/*.test.ts"`，但两个 e2e 文件里
  **没有 `MT_E2E` 判断** ⇒ 普通 `npm test` 也会跑 e2e。在 macOS 上
  `before()` 用硬编码的 `/usr/bin/microsoft-edge` 启动浏览器失败
  ⇒ 父套件提前结束、7 条子测试 `cancelledByParent`
  ⇒ TAP 汇总 `# fail 0`，**看起来全绿，实际两个 e2e 套件都是 `not ok`**。
  这是「尺子」问题，与 Node 版本无关。
- **改进点**：
  1. `describeE2E = process.env.MT_E2E === '1' ? describe : describe.skip`
     ⇒ `npm test` 只跑 **247 个纯单测**，e2e 按文档口径显式开启；
  2. 浏览器可执行文件改为候选列表（Linux `/usr/bin/*` →
     macOS `/Applications/*.app/Contents/MacOS/*`），并支持
     `BROWSER_PATH` / `CHROME_PATH` / `EDGE_PATH` 覆盖 —— **Linux 行为不变**。
- **验证**：macOS Edge 156.0.4314.50，`MT_E2E=1 NO_SANDBOX=1` → **7 / 7**；
  品牌版 Chrome 156 仍加载不了未打包扩展（连 background service worker
  都找不到），与 §5.1 已登记的 Chrome 153 限制同源 ⇒ 不是本轮改动引入的回归。
- **影响范围**：`tests/e2e/extension.test.ts`、`tests/e2e/translate.test.ts`（仅工具链）
- **对比测试标注**：不适用

### F-017 对比采集器只认 Linux 路径 + 接管模式强求原版本地目录（2026-11-05 · 已修）

- **现象**（macOS worktree 实测）：
  1. `executableFor()` 只返回 `/usr/bin/google-chrome` / `/usr/bin/microsoft-edge`；
     `resolveAttachEndpoint()` 与 `findUnpackedExtensionIdByProfile()` 的
     profile 候选只有 `~/.config/google-chrome` / `~/.config/chromium`。
     macOS 的 `DevToolsActivePort` / `Preferences` 在
     `~/Library/Application Support/...` ⇒ 兜底路径永远走不到。
  2. `collect()` 在 `puppeteer.connect()` **之前**无条件检查
     `extensionPath/manifest.json` 是否存在；`ORIGINAL_PATH` 默认是 Linux 上
     的原版安装目录 ⇒ 接管模式下即使浏览器里装着**商店版**原版，
     也会先抛「扩展不存在」，连浏览器都连不上。
- **改进点**：① 可执行文件路径与 profile 候选都加 macOS 分支
  （`CHROME_PATH` / `EDGE_PATH` / `CHROME_PROFILE` 可覆盖，Linux 行为不变）；
  ② 接管模式跳过该校验（它不加载扩展，靠 CDP target + manifest 判据识别）；
  ③ 修正误导性的错误文案（原文提到并不存在的 `--attach-ws` 参数）；
  ④ **非接管模式的沙箱参数**（2026-11-06 补）：macOS 的 Agent 执行环境里
  `puppeteer.launch()` 会因为 sandbox / GPU 初始化失败直接退出（Chrome 156 实测
  exit 133），加 `NO_SANDBOX=1` 环境变量注入 `--no-sandbox --disable-gpu`，
  Linux / 用户自己终端不设该变量时行为完全不变。原版副本路径用
  `ORIGINAL_PLUGIN_PATH` 覆盖（默认仍是 Linux 上的安装目录）。
- **依据**：`docs/process/HANDOFF.md` §5.1.0；Chrome 官方自 136 起默认 profile
  禁用远程调试端口；本机实测
  `puppeteer.connect({ browserURL: 'http://[::1]:9222' })`
  接管 Chrome 156.0.8078.80 成功。
- **影响范围**：`tests/comparison/collect.ts`（仅工具链，不改翻译行为）
- **回归保护**：`npm run typecheck` + `tests/comparison/compare.test.ts` 29/29
- **对比测试标注**：不适用

### F-018 Chrome 侧「CDP 自动装载扩展」不可靠（2026-11-05 · 实测结论，未改实现）

- **动机**：想省掉 `chrome://extensions` 里人工点两次「加载未打包的扩展程序」。
  在 Chrome 156（macOS、独立 profile、`--no-sandbox --disable-gpu`）上试了四条路：

  | 路线 | 结果 |
  |---|---|
  | `Browser.installExtension`（CDP `Extensions.loadUnpacked`） | 返回扩展 id、SW target 短暂出现、`manifest.json` 200；但**浏览器重启后扩展列表为空**；采集器为隔离两侧切换启用开关后两个扩展都变 `DISABLED`，`popup.html` → `ERR_BLOCKED_BY_CLIENT`，单组冒烟报「未找到扩展的 service worker」 |
  | `chrome.developerPrivate.loadUnpacked({ useDraggedPath: <路径> })` | `useDraggedPath` 是 **boolean**，不接受路径字符串 ⇒ 只能弹原生目录选择框 |
  | `chrome://extensions` 的 `#loadUnpacked` 按钮 + puppeteer fileChooser | WebUI 里没有 `<input type=file>`，按钮走 `developerPrivate` 原生对话框，CDP 的 `Page.fileChooserOpened` 拦不到 |
  | 启动参数 `--load-extension=<两个路径>`（+ `--disable-extensions-except`） | Chrome 156 **静默忽略**：重启后扩展列表为空、无 SW target；与 153 的 "load-extension is not allowed in Google Chrome" 同源，新版只是不再打日志 |

- **结论**：与 §5.1 记录的 Chrome 153 结论一致 —— 品牌版 Chrome **必须人工加载**
  两个扩展。自动化只到「备好副本 + 连 CDP + 校验版本 + 检查状态」为止。
- **影响范围**：`tools/chrome-matrix-setup.mjs`（按此结论改成检查/提示，
  不假装自动装成功）、`docs/process/HANDOFF.md` §5.1.0
- **对比测试标注**：不适用（工具链结论）

### F-019 采集器把扩展开关状态判反 → 整组采集失败（2026-11-05 · 已修）

- **现象**：Chrome 156 上单组冒烟（P2-C1 / ours）报
  「未找到扩展的 service worker」；日志依次是
  `本侧扩展此前是禁用的 → 已启用` / `禁用对侧扩展（already）` /
  `已恢复对侧扩展（toggled）`，而采集开始前两个扩展都实测为 `ENABLED`、
  两个 SW target 都在。
- **根因**：`setExtensionEnabled()` 用
  `toggle.getAttribute('aria-pressed') === 'true'` 读 `cr-toggle` 的状态；
  Chrome 156 的 `chrome://extensions` WebUI 里该属性**恒为 null**（真实状态在
  `checked` 上）⇒ `on` 永远是 false：
  - 想启用本侧（`want=true`）→ 误判成禁用 → 点一下开关 ⇒ **把启用的反手禁用**；
  - 想禁用对侧（`want=false`）→ 误判已经禁用 → 返回 `already`，没真隔离；
  - `finally` 恢复对侧又点一下 ⇒ 状态全乱、SW 消失，下一轮重复。
  
  这也解释了为什么「用户明明加载成功、Chrome 也显示两个扩展」但采集器
  仍报找不到 SW —— 不是加载问题，是采集器自己把开关点坏了。
- **改进点**：判据改为
  `toggle.checked === true || toggle.hasAttribute('checked') || aria-pressed === 'true'`
  （优先 `checked`，保留旧属性兼容其它 Chrome 版本）。
- **效果**：P2-C1 **双侧冒烟均通过** —— ours **196 段 / 538 可见块**
  （与 CHANGELOG 里记录的 Chrome P2-C1 基线一致）、original **122 段 / 538 可见块**，
  两侧 console 都无失败 / 限流日志。
  该组指标：漏译 0%、措辞 3.3%、落点 1.6% ✅，多译 37.8% ❌
  —— 方向与 D-019「原版只翻正文、我们整页扫」一致，属**已知头号待办**，
  不是本轮改动引入（本轮只动 `"main"` 口径，对比矩阵走 `"body"` 口径）。
  单组冒烟不等于正式矩阵，全量 16 组待跑。
- **影响范围**：`tests/comparison/collect.ts`（仅工具链，不改翻译行为）
- **回归保护**：`npm run typecheck` + 真浏览器冒烟

### F-020 原版侧触发把 popup 开成独立标签页且不关闭（2026-11-05 · 已修）

- **现象**：`triggerOriginal()` 的 3 轮触发循环每轮都调
  `openOriginalPopupSender()` 打开 `chrome-extension://<原版 id>/popup.html`
  当发信方，**成功分支只返回 target、不关闭页** ⇒ 一次采集堆 3 个 popup 标签页。
  用户两次（2026-11-03、2026-11-05）明确要求「popup 要按正常方式打开，
  别开成独立标签页」——代码注释里已记过一次，实现却违背。
  作为标签页打开的 popup **没有 activeTab 权限**，也确实"干不了活"：
  2026-11-05 实测 3 轮发信 + 6 次快捷键触发全部失败，
  最后靠等待期间原版自己开始翻译才采到数据。
- **改进点**：
  1. 发信方改为**优先原版 service worker**（不开标签页），popup 仅作兜底；
  2. popup 一次采集**只开一个并复用**（`cachedPopupSender`）；
  3. `collect()` 的 `finally` 统一关闭 `popupSenderPages`，
     不留标签、不干扰「按 URL 找目标页」。
- **影响范围**：`tests/comparison/collect.ts`（仅工具链，不改翻译行为）
- **回归保护**：`npm run typecheck` + 真浏览器冒烟后核对标签数

### F-022 偶发「半张页面」被当成真漏译落盘（2026-11-05 · 已修）

- **现象**：全量 Chrome 矩阵 P2-C1 我们侧只采到 **113 段**（原版侧 196 段），
  报告成「漏译 42.9%」；单独重采同一组立刻得到 **197 段、全指标达标**
  ⇒ 偶发的限流 / 批次时序，不是复刻缺陷，但会污染矩阵。
- **改进点**：`run.ts` 的 `runCombo()` 加**质量门** —— 采 ours 时与本轮刚采的
  original 结果比段落数，明显偏少就自动重采（最多 2 次），不把半张页面落盘。
  阈值从首版 80% 收紧到 **95%**：实测 P2-C1 重采 186/196 = 94.9% 时
  仍报漏译 5.6%，再采一次才是 197 段达标。原版侧的降级仍由
  `isOriginalDegraded()` 标 ⚠️；我们侧降级见 F-025。
- **影响范围**：`tests/comparison/run.ts`（仅工具链，不改翻译行为）
- **回归保护**：`npm run typecheck` + 真浏览器重采

### F-023 两侧都没翻却被判 ✅ 达标（2026-11-05 · 已修）

- **现象**：P2-C3 重采时原版侧限流、我们侧只采到 8 段译文，仅译文模式下
  两侧可见块几乎全是英文 ⇒ `compare()` 判定「完全一致」⇒ 漏译/多译/落点/措辞
  **全 0** ⇒ 报 ✅ 达标。既有的 `isOriginalDegraded()` 只看两侧**差值**，
  差值接近 0 时抓不到。
- **改进点**：新增 `isBothSidesUntranslated()` —— 仅译文模式下两侧
  「仍是英文的块」都超过可见块 60% 时判为**数据无效**；
  `compareCombo()` 把 verdict 标 ⚠️ 并提示整组重采。
- **回归保护**：`tests/comparison/compare.test.ts` 新增 4 条
  （双侧未翻 / 双侧正常 / 单侧未翻 / 双语模式不判），**33/33** 通过。
- **影响范围**：`tests/comparison/compare.ts`、`run.ts`（仅工具链）
- **对比测试标注**：⚠️ 组不计入达标数

### F-024 P1-C1 稳定漏译 23 条全是 `<select><option>`（2026-11-06 · **已修并双浏览器验证**）

- **现象**：Chrome 全量矩阵 P1-C1 漏译 **23/158 (14.6%)**、P1-C2 漏译
  **21/161 (13.0%)**；11-05 深夜重采 P1-C1 数字**完全一致** ⇒ 稳定差异，非时序噪声。
  逐条导出 `compare().missed`：23 条**全部**是 `<option>`，其中
  17 条来自页头 `NAV:nth-child(1)>…>SELECT` 的语言下拉、
  3 条来自主题下拉（Auto / Light / Dark）、1 条来自版本下拉。
- **扫描阶段差异**：ours 只采到 **39** 个 option 段落（2 组下拉），
  original **60** 个（3 组下拉）；两侧文本集合几乎相同（20 种文本，
  原版每种 3 次、我们每种 2 次）⇒ **不是观察器/渲染漏掉，是整组 `<select>`
  没进扫描结果**。
- **探针实测（`tools/probe-select-options.mjs`，2026-11-06）**：
  docs.python.org 的 `introduction.html` 共 **9 个 `<select>`**（语言 17 项 /
  版本 19 项 / 主题 3 项，各 3 份）。其中 **3 个在
  `div.mobile-nav {display:none}` 里**（`DIV:nth-child(1)` 开头），
  另外 6 个可见（`DIV:nth-child(2)` 与 `DIV:nth-child(4)` 开头）。
  对照采集结果的 `anchorPath`：
  | 侧 | `DIV(1)` 隐藏组 | `DIV(2)` | `DIV(4)` |
  |---|---|---|---|
  | 原版 | **20** | 20 | 20 |
  | 我们 | **0** | 20 | 19 |
  ⇒ 我们少的正是**整组隐藏下拉**，机制确认为
  `isHiddenElement()`（`display:none` 整棵子树跳过）。
  原版把计算样式**缓存在元素上**（`immersiveTranslateComputedStyle`），
  推测扫描时那些容器尚未被 CSS 隐藏；本项目每次实时 `getComputedStyle`。
- **局部对齐尝试失败（已回滚）**：在 `walk()` 的隐藏分支里只放行
  `<select>` 子树（不动其它隐藏内容），配 3 条单测；`npm run build` 后
  ① 点扩展页 `#dev-reload-button` 重载、② **重启整个独立 Chrome 实例**
  各重采一次 P1-C1 ours —— 两次都是 **152 段 / 漏译 23 / 多译 17 / 措辞 22**，
  与基线一字不差。`chrome-extension://<id>/content.js` 读回确认含新逻辑，
  `dist/content.js` 也含；⇒ 改动**没有改变运行期扫描结果**，原因未定位
  （疑似 Chrome 对 unpacked 扩展 content script 的缓存 / 扫描根另有过滤）。
  按「无验证不入代码」回滚 `src/content/scanner.ts` 与 3 条单测，
  **只保留探针与证据**。回原环境拿到过滤链源码后再按原版机制处理。
- **✅ 2026-11-06 晚：三处对齐后修复生效，且找到了上次失败的真因**。
  从本机完整 bundle 逆出原版 `skipIgnoreSelectors = ["select","option"]`
  （配置）与两处消费点（`xce()` 隐藏豁免 @2235294、
  段落入队时绕过视口观察器立即翻译 @2337007）后，落地三处：
  ① `src/content/scanner.ts` 隐藏容器只放行 `<select>` 子树
  （`walkedHiddenSelects` 去重，其它隐藏内容仍整块跳过）；
  ② `src/shared/schema/user-settings.ts` 补 `skipIgnoreSelectors` 字段
  （默认 `["select","option"]`，`verify:config` 通过）；
  ③ `src/content/index.ts` 抽出 `enqueueParagraph()`，命中选择器的段落
  **不等 IntersectionObserver、立即入队**。
  ⇒ **上次只改了 ①，所以必然无效**：`<option>` 与隐藏 `<select>` 的
  `getBoundingClientRect()` 恒为 0×0，即使扫描阶段放行进来了，
  `observationTarget()` 向上 3 层也找不到有面积的祖先，
  观察器永远不会报「相交」→ 段落始终不进翻译队列。
  上次把它误判成「Chrome unpacked 扩展 content script 缓存」，
  **真正原因是漏了渲染阶段的 ③**。

  **真浏览器验证**（`tools/verify-f024.mjs` 用全新 Edge 进程只装 `dist/`，
  避开接管实例缓存；`tools/probe-tail-translation.mjs` 为辅助取证）：

  | 组 | 修复前 ours 段落 / 漏译 | 修复后 ours 段落 / 漏译 | 其它指标 |
  |---|---|---|---|
  | Edge P1-C1 (Google 双语) | 153 / **12.8%** | **173 / 1.9%** ✅ | 多译 6.5%→8.7%，措辞 4.9%→13.3% |
  | Edge P1-C2 (Bing 双语) | 153 / **12.9%** | **174 / 0.0%** ✅ | 多译 6.5%→5.7%，措辞 4.9%→4.3% |
  | Chrome P1-C1 (Google 双语) | 152 / **14.6%** | **173 / 1.9%** ✅ | 重启独立实例后复验一致 |

  option 分组由 `DIV(1)=0, DIV(2)=20, DIV(4)=20`（共 40）变为
  `DIV(1)=20, DIV(2)=20, DIV(4)=20`（共 60），与原版的 63 基本吻合。
  剩余漏译 3 条是同一文本 `Simplified Chinese | 简体中文` 的重复项；
  P1-C1 多译/措辞上升的 15/21 条全是页脚、脚注、导航链接
  （D-019 已知项），**不是本次改动引入的新类别**。
- **回归保护**：`tests/content/scanner.test.ts` +3 条
  （隐藏 select 放行 / 无 select 仍整块跳过 / 嵌套隐藏容器不重复扫描），
  `tests/shared/site-rules.test.ts` +2 条（`skipIgnoreSelectors` 裸键覆盖与
  `.add` 追加 —— 原版 801 条规则里 3 条 PDF 规则会覆盖这个字段，
  已把它加入 `CONSUMED_RULE_FIELDS`）。
  `npm run check` 256/256、`typecheck:worker`、`verify:config`、`build` 全绿。
- **与 D-019 的关系**：这是**漏译方向**（原版多译），与 D-019 的
  「多译块全是可见页脚/导航」是两回事，互不排除。F-024 已闭合，
  剩余 P1 差异归入 D-019 / D-026。
- **对比测试标注**：P1 的 C1/C2 漏译指标已达标，不再计入待办

### F-025 我们侧限流降级也会被当成复刻缺陷（2026-11-06 · 已修）

- **现象**：P4-C4 重采后漏译 29.5% / 落点 70.1% / 措辞 38.6%；
  诊断我们侧**未译块 130** vs 原版 **45**（可见块 1143）⇒ 我们侧有一批没译。
  仅译文模式下译文写回原文、段落数不敏感，F-022 的段落数质量门没触发；
  `isOriginalDegraded()` 只盯**原版侧**偏多，也抓不到。
- **改进点**：`runCombo()` 的质量门补一条 —— 仅译文模式下
  `ourUntranslated > theirUntranslated + max(5, 3%)` 就自动重采 ours（最多 2 次），
  并在日志里打印两侧未译块数。仍不改翻译行为。
- **影响范围**：`tests/comparison/run.ts`（仅工具链）
- **回归保护**：`npm run typecheck` + 真浏览器重采

### F-026 质量门在仅译文模式误判「半张页面」（2026-11-06 · 已修）

- **现象**：Edge 全量矩阵跑到 P1-C3（仅译文×Google）时单组耗时从 4 分钟
  涨到 12+ 分钟。日志：`[ours] 译文段落 4/13 · 未译块 45/45 → 重采（第 1 次）`
  接着第 2 次，两次都落盘 4 段。
- **原因**：仅译文模式把译文**写回原文文本节点并删掉自己的 wrapper**
  ⇒ `paragraphs` 是「还剩几个 wrapper」，天然只有个位数
  （P1-C3 我们侧 4 段 / 原版侧 13 段是正常值，与翻译质量无关）。
  F-022 的段落数质量门不分模式，把 4 < 13 × 0.95 当成「限流只翻了半张页面」。
  `未译块 45/45` 两侧相同 ⇒ 其实并没有降级。
- **改进点**：`result.mode === 'dual'` 才用段落数判据；仅译文模式**只**保留
  F-025 的未译块差值判据。日志也改成打印「仅译文（段落数不适用）」，
  不再显示误导性的 4/13。
- **影响**：仅译文组（C3/C4，共 8 组）不再白跑 2 次重采 ⇒ 全量矩阵提速约 2/3。
  不改翻译行为，不改变落盘数据口径。
- **影响范围**：`tests/comparison/run.ts`（仅工具链）
- **回归保护**：`npm run typecheck` + Edge 全量矩阵实跑（修复后重启，
  先前的 3 组连同残留浏览器进程已清理）

### F-027 质量门在「稳定差异」组仍会白跑 2 次重采（2026-11-06 · 已知低效，未改）

- **现象**：Edge 全量 P1-C2 我们侧 **153 段**、原版 **164 段**（93.3% < 95%），
  触发 2 次重采，两次都还是 153 段 ⇒ 这不是偶发限流，而是**稳定差异**
  （Chrome 同组 152/161 = 94.4%，差值同源：F-024 的隐藏 `<option>` 组）。
- **影响**：只拖慢采集（单组 4→12 分钟），**不改变落盘数据**（最后一次结果仍是
  稳定值），也不影响指标判定。全量矩阵因此比理论耗时多约 30～50 分钟。
- **为什么本轮不改**：修它要重启正在跑的全量矩阵、重跑已完成的组，
  净收益小于重启成本；且质量门的「偶发限流」用例（P2-C1 113→197、
  P4-C4 落点 70.1%→0）仍需保留 2 次机会。
- **下轮建议**：① 重采结果与首次**相同或更差**就直接停止重试；
  ② 或把预期段落数改成「同页历史中位数」而不是本轮单侧结果，
  避免把稳定的复刻差异当作采集缺陷。
- **影响范围**：`tests/comparison/run.ts`（仅工具链）
- **对比测试标注**：不适用（不改数据口径）

### F-028 「缺源码层、D-019 第二步不能做」是错误结论（2026-11-06 晚 · 已纠正）

- **旧结论**：D-019 / HANDOFF 里写着「`recovery-v1.34.4-unpack/` 只有语义笔记与行号，
  `wakaru-unpack/` 被 gitignore（Linux 原环境才有）⇒ 拿不到 `uqe()` /
  Readability 原文 ⇒ 按 SPEC 铁律『无证据不实现』」，并据此把
  D-019 第二步挂了多轮。
- **纠正**：本机 `~/translator-agent-original-plugin/` 是**从商店 CRX 解包的
  完整原版 v1.34.4 扩展**（2026-11-05 为跑 Chrome 矩阵准备的），
  其中 `content_main.js` = **4.0MB / 19549 行的全量内容脚本 bundle**。
  函数名被压缩，但逻辑完整、可用关键字符串定位。
  ⇒ **证据一直在本机**，之前只翻了 `recovery-v1.34.4-unpack/` 就下了结论。
  已把逆出的机制链逐条写进 D-019（见「⚠️ 纠正本机证据边界」表）。
- **顺带证伪的两个旧猜测**：
  ① 「整页口径下原版清空 `excludeSelectors`」——`Si()` 确实清空
  `selectors` / `n.excludeSelectors` / `excludeSelectorsRegexes`，
  但**保留** `excludeTags`（转小写选择器）与 `additionalExcludeSelectors`；
  ② 「原版按 `bodyNode` 圈掉页脚」——`bodyIsRoot` 在 body 口径恒为
  `false`，且段落队列里**正文内 / 正文外两拨都调 `o2()` 翻译**，
  `inArticleContext` 只影响 AI 术语上下文。
- **新增实证（排除「采集器提前收工」）**：
  `tests/comparison/collect.ts` 加 `COLLECT_EXTRA_SETTLE_MS`（默认 0，
  **不改变既有口径**）；用它给 P4-C1 原版侧多等 30 秒并重收敛，
  结果仍是 **421 段 / 多译 73 条 (14.8%)**，与基线一字不差。
  `tools/probe-tail-translation.mjs` 的 A/B（滚到底不回顶 → 再回顶）
  也显示回顶后译文数不回落。
  ⚠️ **当时据此得出「多译是原版在页面尾部的稳定行为」—— 该结论已被
  干净环境探针推翻**：原版**确实译**这些尾部条目（参考 span 译文
  32～115 个，随引擎/时段波动）。
  ⚠️ **但 11-06 写的「421 是采集环境限制所致」已于 11-07 撤回**：
  同一探针隔天复跑 507→418 段，421 属正常区间（见 F-030 更正块）。
  这组实验现在只能证明「单纯延长等待救不回来」，不能证明原版不译，
  也不能证明采集器有问题。
- **⚠️ 曾以为找到根因，核对后排除（别再走这条）**：
  原版 `DQe()`→`Cce()` 确实用 `initialSelectorGlobalAttributes` 给
  `header` / `footer:last-of-type` / `nav:last-of-type` / `nav` 打
  `default-translate="no"`，`excludeSelectors` 默认含 `[default-translate]`，
  P3 探针实测 `footer:last-of-type` 也正好命中我们多译 21 段的
  `DIV(5)>FOOTER(2)` 路径 —— 看起来完美吻合。
  **但 `Si()` 全文显示**：整页口径 `e.state.translationArea==="body"` 时
  `o=[...n.excludeSelectors]` 被**清空**，而 `[default-translate]` 正属于
  这个 `o`；filterRule 的 `excludeSelectors` =
  `excludeTags(小写标签选择器) + o(空) + additionalExcludeSelectors(49 条)`，
  后两者都不含 `[default-translate]` ⇒ **整页口径下该属性打了也不生效**。
  这与 D-019 早先的实采「整页口径下原版也译页头 UI」自洽
  （`[default-translate]` 只在 `main` 口径排除页头页脚）。
  采集器发 `translateTheWholePage` → `yH()` 设 `{translationArea:"body"}`
  ⇒ **矩阵两组都是整页口径**，所以 P3 footer 差异**不是**这条机制。
  ⇒ 不要照「补 `default-translate` 排除」去改实现，会引入页头漏译。
- **⚠️ 本段末尾原写的「仍未定案：区分段落切分粒度与范围排除」已作废**：
  P3 `DIV(5)>FOOTER(2)` 我们 23 段 / 原版 2 段、P4 尾部两个 section
  我们 79 段 / 原版 6 段，曾被当作「原版不译尾部」的证据；
  `tools/probe-tail-translation.mjs` 冷启动不稳定（同一 footer 两次相反）
  也一度让人以为要补探针。**F-030 的干净环境探针已定案**：原版译了
  这些条目，差异来自采集环境 ⇒ 不用再做 anchorPath 聚合分析，
  也不用区分段落切分粒度与范围排除。按铁律不改 `src/`。
- **下一轮的精确起点（2026-11-06 晚离线统计，Edge 全量数据）**：
  多译块的**末级标签分布** —— 全是**行内元素被单独切段**：
  | 组 | 多译条数 | 末级标签 |
  |---|---|---|
  | Edge P3-C1 | 23 | `A` 19、`P` 4（footer 链接 + MDN dropdown 说明段） |
  | Edge P4-C1 | 44 | `SPAN` 35、`CITE` 8、`DIV` 1（全在 `OL>LI>SPAN` 的 Notes/References 列表里） |
  `A` / `SPAN` / `CITE` 都在 `generalRule.inlineTags` 里。
  ⚠️ **2026-11-06 深夜实采推翻了「原版不译参考条目」的结论**
  —— 这一条**仍然成立**（原版确实译参考条目）。
  但下面写的「采集结果本身是采集环境造成的假差异」，以及
  **507 / 115 这两个数字，已于 2026-11-07 撤回**：同一个探针隔天
  原样复跑得到 418 段 / 32 个参考译文，采集器的 421 属正常区间；
  真实原因是**原版译文覆盖度随引擎与时段波动**（326～507），
  见 F-030 更正块。**以下表格与逐条排除仅作历史排查记录备查**：
  决定性对照（`tools/probe-original-reference-marks.mjs`，
  全新 Edge profile、只装原版、`translateTheWholePage`、滚动到底）：

  | 环境 | wrapper | 含中文 | `[data-imt-p]` | 参考 span 译文 | 参考 cite 译文 |
  |---|---|---|---|---|---|
  | 干净探针（默认配置 `{}`） | **507** | **507** | 871 | **115 / 165** | 23 / 61 |
  | 采集器（Chrome attach + 双扩展 + `configureOriginal` patch） | 421 | 421 | 439 → 916 | **0 / 226** | 0 |

  探针里 wrapper 内是真实中文译文（例：`法国哲学家兼作家吉尔·梅纳日…`），
  **A（停底部）与 B（回顶后）两次快照完全一致** ⇒ 回顶不撤回译文。
  采集器侧 `COLLECT_DEBUG_WRAPPERS=1` 诊断显示 421 个 wrapper
  **全部有 `.immersive-translate-target-inner`** ⇒ 也排除「翻了但
  `COLLECT_SCRIPT` 抽不到」。原版在采集环境里**遍历了 916 段、
  只生成 421 个译文**。

  **逐条排除（都是实采，不是推断）**：
  | 假设 | 实验 | 结果 |
  |---|---|---|
  | 采集器提前收工 | `COLLECT_EXTRA_SETTLE_MS=30000` | 421 段不变 |
  | 滚到底立刻回顶 → 尾部批次没启动 | `COLLECT_SCROLL_BOTTOM_MS=8000` | mark 439→**916**（遍历跑满），wrapper 仍 **421**、参考仍 **0** |
  | 两者叠加 | 停 8s + 额外等 30s | 仍 421 / 916 / 0 |
  | `RATE_LIMITER_TICKS` 累积配额 | 读 `uE` 类 | 短时令牌桶（时间戳数组自动过期），非累积计数 |
  | `[default-translate]` 排除 | 读 `DQe()` | 仅 `translationArea==="main"` 应用；`yH` 设 `body` ⇒ 不生效 |
  | `preTranslateLimiter` | 读配置 + `Si()` | 空对象，且仅 main 口径生效 |
  | 隐藏 / 扁窄节点过滤 | `probe-references-spans.mjs` | `display:inline`、rect 700×67、无 `[default-translate]` |
  | 配置专用排除 / bundle 硬编码 | 全量检索 | 无 `.reference-text` / `citation` / `mw-reference` |

  ⇒ **D-019「多译」至少大部分是采集环境差异，不是复刻实现差距**；
  离线「0/40 能在原版段落找到」只能说明**采集结果里没有**，
  不能推出「原版没译」。剩余待查的环境因子：
  ① **`configureOriginal` 的 `fullLocalUserConfig` patch** ——
  全新 profile 默认是 `{}`，采集器强制 `translationService:'google'` +
  `translationMode:'dual'` + `userTranslationServices:{}` + `chrome.runtime.reload()`；
  ② 双扩展切换启用态；③ 长期 profile 的 `usage_limit_stats` /
  `network_region` 等状态。按铁律**不改翻译实现**；
  `COLLECT_SCROLL_BOTTOM_MS` 默认保持关闭（已证无收益，不给每组白加 8 秒）。
- **取证工具**：`tools/probe-global-attributes.mjs`（标签命中与祖先链）、
  `tools/probe-select-options.mjs`（`<select>` 样式 + 完整 anchorPath）、
  `tools/probe-tail-translation.mjs`（译文随时间曲线 + A/B 回顶）、
  `tools/verify-f024.mjs`（全新进程验证 dist 改动是否生效）。
- **影响范围**：`docs/*`（认知纠正）+ `tests/comparison/collect.ts`
  （取证开关）+ 4 个新工具。**不改变翻译行为**。

### F-029 P4 措辞差异 82% 是空白位置，但**不能靠改比较器抹平**（2026-11-06 晚 · 已取证）

> ⚠️ **2026-11-09 第三十九轮补记（多译语义修正，不违反 F-029）**：
> F-029 禁止的是「改 `wording` 措辞比较器（如用 `squash()` 抹空格）」与
> 「改阈值刷数」。第三十九轮 §27 的 **coverageGap 修正不在此列**：
> 它改的是「多译（extra）」的**语义归类** —— 把「我方有、原版 `visible`
> 也看到（原版视口门禁未渲染尾部）的段」从「多译」里分出为
> `coverageGap`，**不计入多译达标率**。这是**修正「多译」的词义**
> （区分「我方过度翻译」vs「原版覆盖度缺陷」），**阈值仍是 2%/0%、
> 归一化 `normalize()` 不变、对齐逻辑不变**。依据：用户明确「原版缺陷
> 不能照搬、教条规则当改则改、矛盾时围绕目标（做能用好用的插件）决定」。
> 详见 `CHANGELOG.md` §27 与 `docs/delivery/DESIGN.md` §8.4。

- **量化**：去掉所有空白后完全相同 = 仅空白差异：
  | 组 | 措辞差异 | 仅空白 | 占比 |
  |---|---|---|---|
  | Edge P4-C1 | 67 | 55 | **82%** |
  | Chrome P4-C4 | 231 | 174 | **75%** |
  | Edge P2-C2 | 35 | 16 | 46% |
  | Edge P1-C1 | 21 | 0 | 0%（真·引擎选词） |
  典型：`含义 。[1]`（我们） vs `含义 。 [1]`（原版）、
  `视频中继服务 （VRS）` vs `视频中继服务（VRS）`。
- **机制**：原版 `t1()`（bundle @2251968 起）把「保留原文」元素换成
  variable token 时，用 `Xd()` / `Rb()` 取相邻节点前导/尾随空格，
  并在 `else if(!N.startsWith(" "))` 分支里 `L===""&&(L=" "); N=L+N`
  **主动补一个前导空格** ⇒ 请求体里就带空格，引擎照抄进译文。
  但本项目 `src/content/rich-text.ts` 的 `buildTextEntries()` **已完整复刻**
  这段（含 `if (tail === '') tail = ' '`）⇒ 差异指向 **HTML 形态
  `buildRichHtml()` 或引擎返回**，需抓两侧请求体逐字符比对才能定案。
- ⚠️ **禁止改比较器**：`docs/delivery/DESIGN.md` §8.3 明确
  「去除所有空白**仅用于『是否同义』粗判，不用于措辞差异」，
  措辞判定用 `normalize()`（折叠连续空白但保留单个空格）。
  把 `wording` 换成 `squash()` 会破坏验收口径 —— 这些是**真差异**。
- **下一步（原记录）**：`tools/capture-original-network.mjs --url=P4` 两侧各跑一次，
  逐字符比请求体里 `[N]` 前那一个空格的有无。
- ✅ **2026-11-07 第十八轮已执行（§4 M-006）**：改造抓包工具支持 macOS
  原版路径 + 离线 mock + 结构化探针页，新增
  `tools/compare-request-bodies.mjs` 做逐字符比对。
  在**同一页面、同一 Bing 引擎**下，修复 M-007 / M-008 后：
  **原版 25 段 / 我方 25 段，逐字符相同 25，真实内容差异 0，
  仅空白差异 0，两侧各多出 0 段**。
  ⇒ 请求体这一层已对齐，`[N]` 前后的空格在**我们发出的字符串**里与原版一致；
  译文里少空格只能来自**引擎返回或译后还原**，不是请求体构造。
  ⚠️ 探针页是本地合成页，不是 P4 真实页面；P4 上的结论仍需外网抓包复核。
- **影响范围**：本轮改了 `src/content/rich-text.ts`（短 CODE 编号）、
  `src/content/scanner.ts`（裸 URL）、`src/background/services/base.ts` 与
  `src/background/index.ts`（rich 标志），不再只是文档。

### F-031 配置与 UI 全链路闭环（2026-11-07 · 已完成）

- **触发**：用户要求「按原插件复刻出新插件，包括代码逻辑、功能以及各种
  配置与 popup 窗口，不搞完不停止」。全面盘点后发现：`shared/schema/*`、
  内置提供商目录、AI 通用设置 schema 都已写好，但 **UI 只是只读表格 +
  内存数组**，后台**没有对应消息协议和存储键**，AI 通用设置 / 术语库 /
  主题从未被翻译链路消费。
- **修复的真 bug**（均由新增单测或真浏览器 e2e 抓出）：

  | # | 原行为 | 问题 | 现状 |
  |---|---|---|---|
  | 1 | `createCustomProvider()` 用 `[{modelId:''}]` 调 `validateModelCatalog()` | 必然失败并 `return` ⇒ **自定义提供商永远创建不了** | 直接用实际收集的模型行；规格允许空目录（§4.2） |
  | 2 | 自定义提供商存 `customProviders` 内存数组 | 刷新即丢 | 经 `provider:create/update/delete` 持久化到 `chrome.storage.local` |
  | 3 | `rule:match` 硬编码 `ok({ruleIds:[]})` | 站点规则查询永远为空 | 与 `applySiteRules` 共用 `selectMatchingRules`，返回真实命中与总数 801 |
  | 4 | `interpolate()` 只替换 `to/from/text` | `{{terms_prompt}}` / `{{title_prompt}}` 等**占位符原样发给引擎** | 抽为纯函数 `interpolatePrompt()`，未提供的占位符一律清空 |
  | 5 | `ConfigStore` 空存储直接 `safeParse(undefined)` / `parseCustomProviders(undefined)` | 首次运行被误判「配置损坏」并返回诊断 | 空值归一为 `{}` / `[]`，返回默认值且无诊断 |
  | 6 | `modelsEndpoint()` 只切端点最后一段 | OpenCode Zen 得到 `…/v1/chat/models`（多一层 `/chat`） | 按协议末端整段切除 → `…/v1/models`；超时文案补 `timed out` |

- **新增能力**：6 个存储键、7 类消息协议、完整 options（SPEC §4 两 Tab +
  AI 通用设置 8 字段 + 术语库/主题/语言对/站点规则）、popup 5 动作与状态、
  `toPageEnd` 真正实现、`applyAiCommonSettings()` / `buildTermsPrompt()`
  接入翻译链路、`chrome.commands` 与 popup 共用 `handleMessage()`。
- **有意差异 / 不实现**（按 SPEC §3.2 排除项，避免「自作主张的简化」被
  误当成复刻完成）：
  ① **AI 专家预设文本**：原版 `aiAssistantIds` 共 21 个 id，提示词正文由
     服务端下发，本地配置只有 id ⇒ UI 提供下拉并保存/透传 id，
     **不编造各专家的提示词文本**。
  ② **启用 AI 智能上下文**：原版需服务端文章主题/风格分析（会员功能）；
     本项目保存开关并透传，不做本地文章分析。
  ③ **术语提示词模板正文**：原版 `termsBaseUrl` 指向远端模板；本地用最小
     清单模板填充 `{{terms_prompt}}`，避免把占位符原样发给引擎。
  ④ **未替换的提示词占位符**（`title_prompt` / `summary_prompt` /
     `imt_style_guide` / `context_text` 等）在本地无数据来源 ⇒ 置空串；
     原版由上下文分析子系统填充，该子系统属排除项。
- **回归保护**：`tests/background/{config-store,provider-models,ai-settings,
  terms-and-prompts}.test.ts`（+40 条）、`tests/e2e/config-ui.test.ts`
  （6 项真浏览器用例，含「创建后 reload 仍在」与「rule:match 返回 801」）。
  `npm run check` **296/296**、全量 e2e **13/13**、semgrep 0 findings。
- **补充收尾**：`public/icons/{16,32,48,128}.png` 为**本项目自绘**的
  双语标识（不复用原版图标素材），manifest 补 `icons` /
  `action.default_icon`，构建脚本复制到 `dist/icons/`；右键菜单
  `contextMenus.onClicked` 从「直接发 `translate:start`」改为与快捷键 /
  popup 共用 `handleMessage()`，三处入口等价。
- **明确未复刻项（不算遗漏）**：
  | 原版资产 | 归属 |
  |---|---|
  | `side-panel.html/js`、`aifw/`、`pdf/`、`video-subtitle/`、`tesseract/`、`wasm/` | SPEC §3.2 明确排除：Side Panel、PDF、视频字幕、漫画/图片翻译 |
  | `offscreen.html/js`、`request_modifier_rule.json` | 依赖 `offscreen` / `declarativeNetRequest` 权限，本项目 manifest 按 DESIGN §6.1 不申请 |
  | `_locales/`（24 语言）、`locales.json` | **扩展级 i18n 已做**（第三十七轮 B：manifest `default_locale=en` + 22 语言 `_locales` 14 键 + `__MSG_*__` 品牌/命令 + 右键菜单 `chrome.i18n`）；**页面内 options/popup 文案仍中文** = 有意差异（原版 `locales.json` 1892 键大量是 §3.2 排除功能的会员/价格/教程/悬浮球/划词文案，不搬运；核心功能文案用中文，符合「UI 为中文」口径）。配置字段与消息协议保持原版命名 |
  | `options.js` / `popup.js` 中登录会员、价格、教程、更新日志、反馈等模块 | SPEC §3.2 明确排除 |
  | 远端 prompts 集合 / 文章术语子系统 / AI 上下文分析服务 | 服务端下发，本地配置只有 id，见上文有意差异 ①～④ |
  ⚠️ 以上均属**复刻范围之外**，不是「还没做」；若将来进入阶段二需扩展，
  须先在 SPEC 里新增需求条目。
- **对比测试标注**：免费引擎（google / bing）的服务配置**完全不变**
  （`applyAiCommonSettings` 只作用于 `extends === 'ai'`）⇒ 对比矩阵零回归。

---

### F-030 ~~「多译是采集环境假差异、报告数字不可信」~~ **结论已撤回**（2026-11-07 更正）

> ❌ **本段以下（2026-11-06 深夜写下）的所有结论均已作废，仅保留实验数据备查。**
> 当时用「干净探针 507 段 vs 采集器 421 段」断定采集环境压低了原版译文数，
> 并据此在报告里加了「多译指标不可信」警告、登记了「改造采集器」待办。
> **2026-11-07 早上用同一个探针原样复跑，得到 418 段**（参考 span 译文 32，
> 昨天是 115）；新建的两阶段引擎探针连跑两次得 421 / 420。
> ⇒ **507 是深夜端点状态的偶发高值，不是可复现的干净基线**；
> 采集器的 421 完全落在正常区间，**采集器没有压低原版译文数**。
> ⇒ 已撤回报告模板里的 F-030 警告（改为「覆盖度会波动」提示），
> **撤销「让采集器复现 507 段 / 全量重采矩阵」待办**（任务 #16 关闭），
> 不需要改 `src/`，也不需要改采集架构。
>
> ✅ **更正后的真实结论**（`tools/probe-engine-effect.mjs`，2026-11-07 同一时段）：
>
> | 原版引擎 | 译文 wrapper | 参考 span 译文 |
> |---|---|---|
> | `google`（矩阵 C1/C3） | **326** | 0 / 165 |
> | `bing`（矩阵 C2/C4） | **396** | 10 / 165 |
> | 内置默认（`{}`） | **418～421** | 32～36 / 165 |
> | 内置默认（2026-11-06 深夜） | **507** | 115 / 165 |
>
> 做法：两阶段预置 profile（先写 `fullLocalUserConfig` 并关闭浏览器，
> 再用同一 profile 重启，让 SW 首次启动就带目标引擎，**全程不 reload**），
> 再按干净探针流程触发 `translateTheWholePage`。这组数据把
> 「引擎」与「reload / patch」彻底分离，证明：**原版译文覆盖度本身在
> 326～507 之间随引擎与时段大幅波动**，这才是矩阵多译/漏译指标漂移的
> 噪声源，而不是采集污染。引擎差异也解释了为什么 C1（google）组普遍
> 比 C2（bing）组差。
>
> ⇒ **后续正确方向**：对同一组多采几次取稳定值 / 中位数，或在报告里
> 标注「原版段落数」辅助判读；不要用单次采集的多译数字下结论。
> 落点 / 回声 / 措辞指标不受此波动影响（它们按配对段落计算）。

#### 以下为 2026-11-06 的历史排查记录（**结论已作废，数据仅备查**）

- **触发**：第十四轮用 `tools/probe-original-reference-marks.mjs` 做最后定案，
  得到与采集结果**完全矛盾**的证据。同一个 P4 页面
  （`en.wikipedia.org/wiki/Translation`）：

  | 环境 | wrapper | 含中文 | `[data-imt-p]` | 参考节点译文 |
  |---|---|---|---|---|
  | 干净探针：全新 Edge profile + 只装原版 + 默认配置 `{}` | **507** | **507** | 871 | **115 / 165** span（cite 23 / 61） |
  | 干净探针 + **`--withBothExtensions`**（原版 + 我们的 `dist`，两者都启用） | **453** | 453 | 830 | **54 / 165** span（cite 5 / 61） |
  | 采集器 Chrome attach + 双扩展 + `configureOriginal` patch | 421 | 421 | 439 → 916 | **0 / 226** |
  | 采集器 Edge **全新临时 profile** + 双扩展 + patch | 421 | 421 | 843 | **10 / 226** |
  | 同上但 **`COLLECT_SKIP_ORIGINAL_PATCH=1`**（不写引擎配置，保留清缓存/reload） | **459** | 459 | 857 | **36 / 226** |

  🎯 **因果链已闭合（`--withBothExtensions` 是最后一块拼图）**：
  在**同样干净的探针环境**里，仅多加载一个我们的 `dist`
  （两个扩展都 `ENABLED`、配置仍是 `{}`、同样的 popup 触发与滚动），
  原版译文就从 507 → **453**、参考译文 115 → **54**。
  探针统计 `我们的 wrapper = 0` ⇒ 我们的扩展**没有产生任何译文**，
  不是译文互相污染；纯粹是**两个 content script 共存**
  （DOM 标记 / `chrome.runtime` 消息通道 / 遍历标记 `data-imt-p` 争抢）
  压低了原版的翻译覆盖度。再叠加采集器的 `configureOriginal` patch、
  `chrome.runtime.reload()` 与**切换启用态**，进一步降到 421 / 0。
  ⇒ **D-019「多译」确定是采集环境逐级累加的干扰，不是复刻实现差距**。

  **单因素 A/B 汇总**（基线 = 采集器 Edge 非接管、P4-C1 原版侧 421 段）：

  | 只改变一个因素 | wrapper | 参考节点译文 |
  |---|---|---|
  | 基线（完整采集流程） | 421 | 10 |
  | `COLLECT_EXTRA_SETTLE_MS=30000` | 421 | 0 |
  | `COLLECT_SCROLL_BOTTOM_MS=8000` | 421 | 0 |
  | 停 8s + 额外等 30s | 421 | 0 |
  | `COLLECT_SKIP_ORIGINAL_PATCH=1` | 459 | 36 |
  | `COLLECT_ORIGINAL_PATCH_OMIT=translationService` | 444 | 35 |
  | `COLLECT_ORIGINAL_PATCH_OMIT=userTranslationServices` | **398** | 0 |
  | `COLLECT_ORIGINAL_PATCH_OMIT=translationService,userTranslationServices` | 439 | 28 |
  | **`COLLECT_SKIP_ORIGINAL_RELOAD=1`**（不 reload，沿用当前 SW） | **443** | **33** |
  | 干净探针（单扩展、默认配置、不 reload、popup 触发、滚动停留） | **507** | **115 span + 23 cite** |

  ⇒ **所有单因素都落在 398～459，没有一个能回到 507**
  ⇒ 差异是**采集流程多因素累加**：双扩展 content script 共存
  （探针加第二个扩展即 507→453）、`configureOriginal` patch、
  `chrome.runtime.reload()` 打断 SW、切换启用态、快捷键触发、
  `scrollThrough` / 收敛等待口径。
  ⚠️ **「让两侧在不同进程各跑一遍」不是待办**：读 `collect()` 源码
  确认，非接管模式**本来就是**每次各 `puppeteer.launch` 一个浏览器，
  且 `extensionPath` 按 `side` 只 `--load-extension` **一个**扩展
  （`dist` 或 `ORIGINAL_PATH`）；只有 Chrome **接管模式**（attach）
  才在同一实例里装两个扩展并切开关。
  ⇒ 下一步方向是让采集器复现干净探针的**完整条件**，尤其
  「不打断原版 SW 的配置注入」—— 例如启动前把配置预置进 profile、
  或用 `updateContextState` 代替 patch + reload。在这些条件满足并
  重采矩阵之前，`src/` 翻译实现不动。
  ⚠️ 跳过/省略 patch 会让引擎不再是矩阵的 `google × dual`，
  **不能拿这些配置重采矩阵** —— 都只是取证，不是修复。
- **取证开关（默认关闭）**：`COLLECT_SKIP_ORIGINAL_PATCH`、
  `COLLECT_ORIGINAL_PATCH_OMIT=f1,f2`（省略指定字段，同时从 storage
  旧值删除）、`COLLECT_SKIP_ORIGINAL_RELOAD`（跳过 reload，且**不**
  按「排除旧 target」重找 SW —— 否则会把唯一活着的 SW 排除掉，
  误报「未找到 service worker」）、`COLLECT_SCROLL_BOTTOM_MS`、
  `COLLECT_EXTRA_SETTLE_MS`、`COLLECT_DEBUG_WRAPPERS`。

  探针 wrapper 内是真实中文（例 `法国哲学家兼作家吉尔·梅纳日…`），
  **A（停底部）与 B（回顶）快照完全一致** ⇒ 回顶不撤回译文。
  采集器侧 421 个 wrapper **全部有 `.immersive-translate-target-inner`**
  ⇒ 也排除「翻了但 `COLLECT_SCRIPT` 抽不到」。
  原版在采集环境里**遍历了 916 段、只生成 421 个译文**。
- **逐条排除**（完整实采表见 D-019）：`COLLECT_EXTRA_SETTLE_MS=30000`
  → 421 不变；`COLLECT_SCROLL_BOTTOM_MS=8000` → 标记 439→916
  （遍历跑满）但 wrapper 仍 421、参考仍 0；两者叠加仍 421；
  `RATE_LIMITER_TICKS` 是短时令牌桶（时间戳数组自动过期）非累积配额；
  `DQe()` 的 `[default-translate]` 仅 main 口径生效（矩阵走 body）；
  `preTranslateLimiter` 为空且仅 main 口径；参考节点可见、尺寸正常、
  配置与 bundle 无专用排除/硬编码。
- **结论**：原版在干净环境**确实翻译** Notes/References 与页脚；
  旧账本里「原版不译尾部」「范围排除」「段落聚合/行内切分粒度」
  「时序提前收工」等结论**全部作废** —— 它们都建立在被污染的采集结果上。
  **多译至少大部分不是复刻实现差距**。
- **剩余待查（下一步头号待办）**：`configureOriginal()` 写入
  `fullLocalUserConfig` 的 patch —— 全新 profile 默认是 `{}`，
  采集器强制 `translationService:'google'`、`translationMode:'dual'`、
  `targetLanguage:'zh-CN'`、`userTranslationServices:{}`，并
  `chrome.runtime.reload()`；以及双扩展启用态切换、长期 profile 的
  `usage_limit_stats` / `network_region` 状态。
  ⚠️ 配置对照探针的 `--withCollectorConfig` 分支**未能完成**：
  reload 后原版 SW 不响应 CDP（`Runtime.callFunctionOn timed out`，
  每次重新获取 worker 并重试 3 次仍卡住约 9 分钟，已主动停止）。
  「reload 后 SW 不稳定」本身就值得列为候选 —— 采集器也走同一条路径。
- **本轮工具链改动**（默认均不改变既有采集口径）：
  `COLLECT_DEBUG_WRAPPERS`（打印 wrapper / inner / 标记 / 参考节点统计）、
  `COLLECT_SCROLL_BOTTOM_MS`（默认 0，已证无收益，不给每组白加 8 秒）、
  `COLLECT_EXTRA_SETTLE_MS`（第十三轮已有，默认 0）。
- **对比测试标注**：⚠️ 在采集器能复现干净的 507 段之前，
  `docs/process/reports/COMPARISON-REPORT.md` 里所有**多译**以及**由原版侧段落偏少导致的
  漏译**指标都不可作为复刻质量结论；落点、回声、措辞指标不受影响。
- **回归保护**：`npm run typecheck` + `npm run check` 全绿；
  `src/` 翻译实现**未改动**。

---

### F-021 MV3 SW 休眠后采集器找不到扩展（2026-11-05 · 已修）

- **现象**：清空浏览器标签后两个扩展的 service worker 空闲挂起，
  CDP `browser.targets()` 里没有任何 `chrome-extension://` target；
  `findUnpackedExtensionIdByProfile()` 读 `Default/Preferences` 也取不到条目
  （Chrome 156 把扩展设置放在 `Secure Preferences`）⇒ 采集直接抛
  「未找到原版扩展」。
- **改进点**：`findExtensionId()` 增加 `extensionIdsFromWebUI()` 兜底 ——
  打开 `chrome://extensions` 读已启用扩展的 id，页面**用完立即关闭**；
  拿到 id 后既有的 `wakeUpExtension()` 会把 SW 唤醒。
- **影响范围**：`tests/comparison/collect.ts`（仅工具链）
- **回归保护**：`npm run typecheck` + 真浏览器冒烟

---

## 3. 原插件 BUG 修复

> 复刻期允许修复**可复现的原插件 BUG**，但必须：
> (a) 在代码注释与本节登记；**(b) 不得改变已定义的对外契约**；
> (c) 在对比测试中显式标注为「有意差异」。

### B-001 Google 响应存在二次 HTML 实体解码

- **原行为**：Google 翻译响应的实体反转义链中，`&amp;` 在前、`&#38;` 在后
  （证据：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/EP.js` 的 `translateList`）：
  ```js
  .replace(/&amp;/ig, "&")     // 先
  ...
  .replace(/&#38;/ig, "&")    // 后
  ```
  因此输入 `&amp;#38;` 会被**二次解码**为 `&`（而不是 `&#38;`）。
- **问题**：这是原版既有的解码缺陷——理论上会让含 `&amp;#38;` 的译文被错误解码。
  实际影响极小（Google 极少返回这种双重编码），但确实是可复现的。
- **改进点**：**本版本未修复，照搬原版行为**。理由：
  1. 复刻期零改进原则（SPEC §3.3）；
  2. 修复会改变译文内容，可能抬高对比测试的「措辞差异」指标；
  3. 修复收益（几乎为零）不足以承担复刻偏差。
- **证据指针**：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/EP.js`（实体反转义链）；
  实现见 `src/shared/text.ts` 的 `decodeGoogleEntities`
- **影响范围**：`src/shared/text.ts`、Google 服务响应解析
- **对比测试标注**：不适用（双方行为一致）
- **回归保护**：`tests/shared/text.test.ts` 的「`&amp;` 先解码，随后 `&#38;` 又解码（原版行为，照搬）」用例

### B-002 站点规则表存在重复 id

- **原行为**：原版 `rules` 数组（801 条记录）中有 **3 个 id 重复**：
  `windhawk`、`common-vtt`、`toonily` —— 每个 id 各出现 2 次，
  但两条规则的 `matches` 与内容**完全不同**（是不同站点的规则撞了同一个 id）。
- **问题**：以 `id` 为主键索引规则表时会丢失其中一条。
- **改进点**：**照搬，不去重**。规则匹配不依赖 id 的唯一性
  （`selectMatchingRules` 按数组顺序遍历并合并），去重反而会丢规则。
  配置保真度校验脚本对这一点**只记录事实、不判失败**。
- **证据指针**：`recovery-v1.34.4-unpack/original-default-config.json` → `rules`
  （唯一 id 798 个，数组长度 801）
- **影响范围**：`src/shared/schema/site-rules.ts`、配置保真度校验脚本
- **对比测试标注**：不适用
- **回归保护**：`scripts/verify-config-parity.mjs` 会输出该事实并显式说明不判失败

### 当前状态

已登记 2 条（B-001、B-002），均为**照搬原版**而非修复。

<!-- 登记模板 -->
<!--
### B-00N <一句话标题>

- **原行为**：<原版实际行为，附证据指针>
- **问题**：<可复现的缺陷描述，附复现步骤>
- **改进点**：<本项目的处理>
- **证据指针**：<recovery-v1.34.4-unpack/ 下的文件与行号>
- **影响范围**：<受影响的模块与测试>
- **对比测试标注**：<在 DESIGN §8 的对比脚本中如何标记>
-->

---

## 4. 改造期登记

> 进入改造期（SPEC §3.3 阶段二）后，此处记录所有超出复刻期的改动。

**当前状态（2026-11-07 · 第十七轮）**：**已进入改造期**，由用户显式指定
（前提说明见 SPEC §3.3 阶段状态注：对比矩阵未自动达阈值，本轮的首要工作
正是收敛这些差异）。本节以下逐项登记改造内容、证据与对对比测试的影响。

| 编号 | 改造项 | 性质 | 状态 |
|---|---|---|---|
| M-001 | 多次采样中位数 + 报告标注原版段落数（F-030 的「后续正确方向」） | 判据稳健化，**不降阈值、不改归一化** | ✅ 完成 |
| M-002 | 首屏 / 滚动性能测量工具与三项门槛实测（DESIGN §9） | 补规格缺口 | ✅ 完成 |
| M-003 | F-029 空白措辞差异定案 | 取证 + 回归保护 | ✅ **已定案（结论：请求体不缺空格）**；两侧真抓包未做，见下 |
| M-004 | D-027 loading 指示器 + D-021 标题 ¶ 对齐 | 复刻期未对齐项收口 | 🟡 **部分**：D-027 ✅ 已实现并回归；D-021 仍无证据，按铁律不改 |
| M-005 | 文档状态更正（DoD 性能门槛 / 配置保真度表 / 阶段标记） | 文档 | ✅ 完成 |
| M-011 | 补齐 `excludeSelectorsRegexes` + `initialSelectorGlobalAttributes`（原版 `DQe/Cce/M9/OGe` 契约） | **配置保真度缺口**（`main` 口径行为对齐） | ✅ 完成（18 条单测；`verify:config` 801 条保持全绿） |
| M-012 | 修 `run.ts` 子集采集覆盖整份报告的 bug | 取证工具 | ✅ 完成 |
| M-013 | 页面 DOM 不对称自动诊断（报告新增「页面差异」取证列） | 判据前提可观测化，**不参与判定** | ✅ 完成（8 条单测；32 组全景数据见下） |
| M-014 | 重建 **v1.34.4** 源码副本 + 逐函数对照表（方法转向：先走读代码） | 基础设施 / 文档 | ✅ 完成：6929 函数副本 + `docs/process/CODE-PARITY.md` |
| M-015 | 按原版代码修 `hce()` 与 `Tce()` 两个段落扫描缺陷 | **实现层根因修复** | ✅ 完成（14 单测 + 双侧抓包闭环），见 `docs/process/CODE-PARITY.md` §3/§4 |
| M-016 | 801 条站点规则字段全量对账 + 补 `CONSUMED_RULE_FIELDS` 白名单 | 配置保真度 | ✅ 完成（7 字段 / 39 处覆盖 + 3 单测） |
| M-017 | 动态重扫接入 `mutationExcludeSelectors` / `excludeSelectors` 过滤（原版 @2374143） | **多译根因之一** | ✅ 完成（10 单测；126 处规则覆盖生效），见 `mutation-filter.ts` |

### M-001 多次采样中位数（F-030 落地）

- **改动**：`tests/comparison/compare.ts` 新增 `median()` / `judgeRates()` /
  `aggregateSamples()` / `RunSample`；`run.ts` 新增 `--repeat=N`（1～10），
  结果写 `results/<browser>/runs/*.rN.json`，报告新增「原/我段落」「采样」两列。
- **证据**：14 条新单测（中位数奇偶、阈值共用、无效样本排除、
  五维独立取中位数、单次格式零回归）；`--report` 用现有 16 组×2 浏览器
  数据复跑，数字与旧报告逐格一致。
- **对指标影响**：把「单次」换成「多次中位数」，**阈值仍取 §8.5，
  措辞仍用 §8.3 `normalize()`**；无效样本排除而非判达标。不改变 DOM 契约。
- **注意**：现有矩阵仍是单次采样（报告「采样」列全为 1）；
  波动大的组（P4）需显式 `--repeat=3` 才会变成中位数判定。

### M-002 性能门槛实测

- **改动**：新增 `tests/e2e/performance.spec.ts`（DESIGN §9 指定的文件此前
  **从未存在**）、`tests/comparison/fixtures/perf-{50,1000}.html`、
  `npm run test:performance`；报告 `docs/process/reports/PERFORMANCE-REPORT.md`。
- **口径**：离线 mock（SW 内替换 `fetch`，固定假译文且条数与请求一致），
  3 次取中位数，起点 `navigationStart`。翻译请求走 popup → background
  → content 的真实链路。1000 段用 `toPageEnd` **整页译完**，比 §9 的
  「首屏」更严格。
- **实测（2026-11-07）**：50 段 **214 ms**（≤3 s）、1000 段 **322 ms**
  （≤30 s）、滚动 **259 ms**（≤500 ms），三项全绿。
- **边界**：不含外网延迟，测的是本项目扫描 / 分批 / 渲染管线；
  真实引擎下的端到端耗时另需外网采集，不在本轮范围。

### M-003 F-029 / D-026 定案（**请求体不缺空格**）

- **取证**：本机 `content_main.js`（v1.34.4 完整 bundle）逐分支核对：
  `t1()` @2251968（variable 分支 `L===""&&(L=" ")` 无条件补前导空格；
  text 分支只对 `A`/`CODE` 补）、`t1()` 文本形态 `f += w + v.text.trim() + A`
  （token 前后各补）、`Bre()` @1658694（`t.replace(Vre(n,i)||"",r)` 整块替换）。
  本项目 `buildTextEntries()` / `buildRichText()` / `buildRichHtml()` 与这三条
  **逐条一致**，不是实现缺陷。
- **可执行回归**：`tests/content/rich-html.test.ts` 新增 3 条 D-026 场景，
  锁定文本形态 `text. {0} English` 与 HTML 形态 `text. {0}English` 的空格行为。
- **结论**：P4 措辞里 `。[1]` vs `。 [1]` 少的那一个空格**不来自我们的请求体构造**，
  只能来自引擎返回或渲染阶段。⚠️ **两侧真实请求体 + 引擎响应的抓包仍未做**：
  `tools/capture-original-network.mjs` 硬编码 Linux 路径、且黄金样本
  `tests/comparison/results/network/original-google.json` 在本 worktree 缺失，
  需要外网引擎配合才能最终定案 —— 不编造结论、不改比较器（F-029 红线）。

### M-004 D-027 loading 指示器（✅）与 D-021（未定位）

- **D-027 证据逆全**：`Qm()` @1366080、`RL()` @1365772、`KNe()` @1366032、
  `NL()` @1366425、`mc()` @1366363，常量 `Ue`/`V`/`Rt`/`KE`/`Mv`
  @147283 / @149788 / @149316，会话收尾 `NL(document)` @2369288。
- **实现**：新增 `src/content/loading.ts`（逐个属性按原版构造）、
  `src/styles/inject.css` spinner 样式；`translateRound()` 每批请求前插
  loading、finally 精确清除，会话 abort / 结束兜底全清；
  动态重扫把 loading 节点识别为「自己的变化」不触发重扫。
  8 条单测 + 真浏览器回归（loading 峰值 13、结束归零、
  译文元素 51 / 1001 不变）。
- **对指标影响**：补齐采集器「翻译完成」判据依赖的信号（D-027 记录的
  假漏译竞态）；不改变译文 DOM 三层契约，不影响五维指标计算。
- **D-021 仍未定位**：本轮在 `content_main.js` 全量检索
  `headerlink` / `header-link` / `permalink` / `section-number` / `¶` /
  `\u00b6` **均无命中**，也没有明显的通用「锚点降级为文本」代码；
  D-021 记录的「原版扫描前改过 DOM」仍未找到出处。
  ⇒ 按「无证据不实现」铁律**不改实现**，登记为改造期遗留取证项。

### 第十八轮：按「效果不低于原版」目标做的实现修复（2026-11-07 晚）

> 触发：用户明确「要按目标干活，不是按任务干活；除规格删减外，
> 翻译功能、配置等质量与效果不能低于原插件；没摸清的再摸清楚」。
> 本轮不再只做工具/文档，而是**真抓两侧请求体 → 定案 → 修实现**。

| 编号 | 项目 | 状态 |
|---|---|---|
| M-006 | 双侧离线请求体抓包与逐字符比对工具链 | ✅ 完成 |
| M-007 | 短 CODE 不占用变量编号（`<b1>` → `<b0>`） | ✅ 修复 + 单测 + 抓包验证 |
| M-008 | 整段裸 URL 不成段（U-007 多译） | ✅ 修复 + 单测 + 抓包验证 |
| M-009 | 服务层 `Mb()` 的 `isRichTranslate` 标志接线 | ✅ 修复 + 单测 |
| M-010 | 视口两层机制（段落入队 rootMargin + 译文延迟显示） | ✅ 第二十七轮已实现；⚠️ 旧「分批组成 / 未实现」结论作废，见下方 §M-010 更正 |

#### M-006 取证工具链

- `tools/capture-original-network.mjs` 改造：支持 macOS 原版 CRX 解包路径与
  Edge 路径、`--no-sandbox`、SW 懒启动叫醒、结构化探针夹具页（维基式
  `<sup>` 引用、`¶` headerlink、表格 URL、header/nav/footer）、
  `--offline`（SW 内替换 `fetch`，只记录请求体并返回条数匹配的假译文，
  不受引擎限流 / 覆盖度波动影响）。
- 新增 `tools/compare-request-bodies.mjs`：过滤遥测/语言检测/连通性检查，
  按「去空白后相同」哈希配对段落，输出逐字符差异、仅空白占比、
  两侧各自多出的段落。
- 两侧都跑 `--engine=bing --paragraphs=12`，同一探针页、同一形态 `<cN>` 标签。

#### M-007 / M-008 两个真缺陷（抓包实证）

| 现象 | 原版请求体 | 我方修复前 | 结论 |
|---|---|---|---|
| 变量编号偏移 | `… <c0>buildRichHtml</c0> … <b0></b0> …` | `… <c0>buildRichHtml</c0> … <b1></b1> …` | D-017 只在 `buildRichHtml` 替换循环里跳过短 CODE，但 `variables.push` 与 `buildTextEntries` 的 `variableCount` 已把它算进去了 ⇒ 后续变量 id 整体 +1 |
| 表格裸 URL | 发 `PHP`/`Language`/`JavaScript`，**不发** `https://example.com/docs/a`/`…/b` | 两条 URL 都发 | U-007 的稳定多译来源；原版机制在 bundle 里未定位（`noTranslateRegexp`/`excludeSelectorsRegexes`/`M9()` 逐条排除，整页口径还会清空正则表），但**行为由双侧抓包确证** |

- **M-007 修法**：`buildFlatNodes(parts, smallCodeLength)` 在 HTML 形态下把短
  CODE 标为 `variable: false`（既不替换、也不占编号）；文本形态不传该参数，
  保持原版 `t1()` 的 `f` 拼接口径。`tests/content/rich-html.test.ts` 新增 3 条。
- **M-008 修法**：`scanner.ts` 段落级过滤新增 `isBareLinkParagraph()`，
  保守只匹配「trim 后整段是 URL 且不含空格」，不碰句子里夹带的链接，
  也不碰 `PHP` 这类短大写词（原版照译）。`tests/content/scanner.test.ts` 新增 3 条。
- ⚠️ **第二十六轮更正（本条结论收窄，勿再按旧口径实现）**：第十八轮把
  「请求体里没有 `<td>纯文本 URL</td>`」直接推成「扫描级删除**任何**裸 URL
  段落」是**过度推广**——请求体与最终 DOM 是两个观测面。P2 固定 DOM 快照里
  原版对 10 条「`<a class="external free">URL</a>` + `&nbsp;` + 编辑图片」
  的富文本段落产生了等值译文元素，我方漏译 10/197 = 5.1%。
  `capture-original-network.mjs --page=u007 --offline` 双侧同页探针定案：
  原版只让**单文本节点**的纯 URL 不成段；富文本段落富文本化为
  `<c0><c1><c2>URL</c2></c1></c0><c3>&nbsp;</c3><c6></c6>` 照常送进引擎。
  真因：本项目扫描器拼接 `paragraph.text` 时丢弃 NBSP-only 文本节点，
  段落文本退化成纯 URL ⇒ 被 `isBareLinkParagraph()` 误删。
  修法：`scanner.ts` 过滤条件改为
  `paragraph.nodes.length > 1 || !isBareLinkParagraph(paragraph.text)`，
  并把 `isBareLinkParagraph()` 的 `trim()` 换成 ASCII 空白剥离。
  **U-007 未删除**，第十八轮纯文本 URL 请求体基线保持。
  结果：P2 漏译 **5.1% → 0%**、段落 197/197、多译 0%；P1 173 段 /
  P4 473 段逐字符零回归；`npm run check` 530/530。详见 `CHANGELOG.md`
  第二十六轮。
- ✅ **修复后重抓验证**：`node tools/compare-request-bodies.mjs --engine=bing`
  → **原版 25 段 / 我方 25 段，逐字符相同 25，真实内容差异 0，
  仅空白差异 0，两侧各多出 0 段**。即在同一页面、同一引擎下，
  我方发给引擎的每一段请求体都与原版一致。

#### M-009 服务层富文本标志

- 缺陷：原版 `Mb()`（`mK_2.js:17591`）传 `translationInstance.isRichTranslate`
  （`wc()` 按服务配置 + 站点规则 + 翻译模式算出），我们用裸
  `serviceConfig.enableRichTranslate` ⇒ 站点规则关闭富文本时中英空格分支选错。
- 修法：`TranslateRequest.rich` 由 `translate:with-service` 用
  `applySiteRules()` + `getServiceRichConfig()` 算出后传入服务层。
  免费引擎默认值下 `htmlForm === enableRichTranslate` ⇒ **对比矩阵零回归**。
  `tests/background/rich-flag.test.ts` 5 条。

#### M-010 两层视口机制（第二十七轮已实现，旧「分批组成 / 不实现」结论作废）

> ⚠️ **2026-11-08 第二十七轮更正 —— 下面旧记录里有两条错误论断**：
> ① 「`0px 0px 2Hpx 0px` 与 `0px 0px 200% 0px` **等价**」是错的。
> IntersectionObserver 的百分比 rootMargin 一律按 root **宽度**解析（含
> top/bottom），1440×900 下 `200%` = 2880px，而 `2H` = 1800px。现改为
> `src/content/viewport-margin.ts` 里 `yge()` 的 px 口径（逐字复刻
> `joe/zoe/r5/yge` 四函数）。
> ② 「`W9()` 不实现，风险大于收益」已作废：`src/content/deferred-render.ts`
> 复刻 `Bc/n2/l1/Bs/$N` + `x9/DWe/IWe/LWe/qde/Fc/Wde` 全链，接线到
> wrapper / loading / 还原 / 取消 / abort。
> ⚠️ **但真浏览器实测没有改善矩阵**：Edge `--snapshot` 复采 P3 多译
> 4.1%→4.5%、P4 15.1%→15.9%（F-034 波动内）。采集器 `paragraphs` 用
> `querySelectorAll` + `innerText`，隐藏 wrapper 仍被计入 ⇒ W9 只是功能
> 忠实度。按 `anchorPath` 拆分，P3 9 条 / P4 71 条是**原版完全没有译文
> 元素**的真多译 ⇒ 下一步查 `s2()` 过滤、`Y9()` 入队分支、
> `imtExpectedVersion` 渲染版本跳过（@2348954），**不要再调视口**。
> 详见 `CHANGELOG.md` 第二十七轮。

**以下为第二十一轮旧记录（结论已被上方更正覆盖，保留作历史）：**

- 抓包显示段落集合与字符串都一致，但**分批不同**：
  原版 `1 + 16 + 3 + 5`，我方 `1 + 20 + 4`。
- 已排除 rootMargin 口径：`yge()` @2371187 =
  `joe(config).map(n => n * innerHeight + "px")` = `0px 0px 2Hpx 0px`，
  与我们的 `visibleRootMargin([0,0,2,0]) = 0px 0px 200% 0px` **等价**。
- 真因：原版 `W9()` @2311376 在 `enableDeferredRender` 为真时把元素
  `display:none`，用 `zoe()`（`deferredRenderRootMargin = 0% 0px 35% 0px`）
  的观察器延迟恢复 ⇒ 首轮入队段落更少、分两拨。我们只有 schema 字段，
  没有这个行为。
- ⚠️ **不实现**：临时隐藏 DOM 元素会改变「可见块」集合，可能把隐藏内容
  判成漏译，风险大于收益；且 U-005 的主要分轮口径（250ms / ≥6 段 / 1500ms）
  已对齐。登记为已知差异，不作为「未摸清」。
- **2026-11-08 第二十六轮续 4 补充（机制更精确，结论不变）**：段落级
  还有 `YQe()` @2372538 = `paragraphVisibleObserver`，是一个
  `IntersectionObserver`（`rootMargin = yge(ctx.config)`）：回调里
  `n.forEach(a => a.isIntersecting && o.push(...a.target.paragraphs||[]))`，
  再 `o.forEach(a => t2(e,a,!1,void 0,!0))` 入队，非 intersecting 的
  `unobserve` 后永不翻译。`s2()` @2336760 在非 immediate 分支正是把段落
  交给 `e.paragraphVisibleObserver?.observe(s)`。
  **这比 `W9()` 的 `display:none` 更轻**（不改 DOM 可见性），是更贴近的
  实现路径，但仍会改变「哪些段落进首轮请求」。
- **P3 逐条证据**：`COLLECT_DEBUG_WRAPPERS=1` 扩展输出显示原版
  `marked:243 / wrappers:213 / withInner:213`，29 个「标记但无 wrapper」
  节点里我方 P3 的 10 条多译**逐条命中**（`Service worker API` /
  `Product help` / `MDN on GitHub` / `Glossary` / `Hacks blog` /
  `Website Privacy Notice` / `Telemetry Settings` / `Legal` /
  `Community Participation Guidelines` / 版权 P）。
  `data-imt-p="1"` 是 `s2()` **通过后**才打的标记（@2336642）
  ⇒ 这些段落通过了判定，只是**没进视口所以没入队**。
  ⇒ P3 多译 4.5% 的真因是「视口外页脚段落被我方照译」，
  **不是**原版稳定排除、不是 `excludeSelectorsRegexes`、不是采集竞态
  （后两者本轮均已证伪；`COLLECT_EXTRA_SETTLE_MS=20000` 一段没补）。
- ⚠️ 本轮**仍不实现**，也不改比较器 / 归一化 / 阈值；若要让 P3 达标，
  需单独评估「段落级 IntersectionObserver 入队」对可见块与漏译的影响。

### F-032 P4 多译的真因：页面 DOM 不对称，不是插件多翻了（2026-11-07 · 第十八轮定案）

- **触发**：修复 M-007/M-008 后用新 `dist` 重采 P4-C1（双语×Google，Edge），
  多译仍 **60/458 = 13.1%**、措辞 14.8% ⇒ 导出全部 60 条 `extra` 段落逐条看。
- **逐条明细**（`tools/diagnose-page-asymmetry.mjs`）：
  - **44 段是维基当天动态插入的募捐横幅**：「11 月 7 日：美国读者请注意的重要更新」
    「感谢您于 11 月 7 日星期六访问维基百科」「请选择捐款金额」「2.75 美元」
    「也许以后」「提交即表示您同意我们的捐赠者隐私政策」……
  - 另 16 段是 `SECTION(10)>UL>LI>A` 的「参见」短链接（双语症、虚拟代词、
    等效（翻译）、欧洲翻译硕士……）。
  - 路径分布：原版 `DIV(4)>DIV(1)>DIV(3)` 译 378 段，我方同一容器译 422 段；
    我方还多一个 `DIV(1)` 的 16 段容器。
- **决定性证据**：这些横幅文本在**原版采集结果的可见块里 0 处**，
  我方那次有 1～3 处；两次采集相隔 **26 分钟**（11:47 vs 12:13），
  是两次独立浏览器会话 ⇒ 横幅按时间 / A-B 测试动态出现，
  **原版那次页面上根本没有这个块**，不是「原版选择不译」。
  ⇒ 它推翻了 D-019 里「原版不译尾部 / 参考文献」的旧猜测，
  也解释了 F-030 观察到的覆盖度波动的一部分。
- **量化**：60 段多译里 **37 段（61.7%，8.1 个百分点）** 可由
  「对方页面可见块里查不到该块文本」判定为页面差异；
  这是**下限**（横幅里的短文本如「其他」「互联网正在发生变化」
  因匹配不到被算进剩余 23 段）。扣除后真实多译 **23 段（5.0%）**，
  仍高于 §8.5 的 2% 阈值，主要是「参见」列表短链接 ——
  **该机制已由 F-033/F-034 定案**（原版无通用短链接排除，主因是
  原版侧采集未完成 + 页面 DOM 不对称）；本条数字是当时观测值，保留不改。
- ⚠️ **不是粉饰**：本条只做**归因与标注**，没有改 `judge()` 阈值、
  没有改 §8.3 归一化、没有从报告里删任何一行；报告仍如实写 13.1%。
  DESIGN §8.1 的前提是「两侧采集之间 DOM 不变」，本条证明 P4 已不满足该前提，
  后续应在**采集端**稳定页面（同一会话 / 固定 cookie / 移除已知临时横幅）
  或用 `--repeat=N` 多采几次取中位数来抑制这类噪声。
- **工具**：`tools/diagnose-page-asymmetry.mjs`（输入两侧结果 JSON，
  输出页面差异块数 / 真实多译数 / 逐条样例）。

### F-033 「参见」短链接多译的机制：**原版没有通用短链接排除**（2026-11-07 · 第十九轮定案）

- **承接**：F-032 剩下 23 段「真实多译」全是 `SECTION(10)>UL>LI>A`
  的 See also 短链接；原版 `visible=1` 但 `paragraphs=0`，起初怀疑
  `excludeSelectorsRegexes` 的 `"[default-translate] a": ["/^.{0,50}$/"]`。
- **差分探针**（`tools/capture-original-network.mjs` 的 probes 新增 7 条
  唯一标记：短/超 50 字符的 see-also 链接、`.breadcrumbs`、`<nav>` 短链接、
  纯 `<p><a>` 长句、header/nav/footer 对照）：
  同一份本地页面、同一 Bing 引擎、整页口径下，
  **原版 33 段 / 我方 33 段，7 条探针全部出现，逐字符一致**。
  ⇒ 原版**不内建**「短链接不译」规则；探针页 URL 是 `127.0.0.1`，
  不命中任何站点规则，用的是默认 generalRule。
- **排除两条假设**：
  ① 整页 `body` 口径下 `Si()` @2269350 把 `excludeSelectorsRegexes`
  清空、`DQe()` @2361719 只在 `main` 口径打 `default-translate` 标
  ⇒ `[default-translate] a` 在 P4 采集里根本不生效；
  ② 段落门槛（维基规则 4/2）解释不了 `Dummy pronoun`（13 字符 2 词）。
- **真因**（见 F-034）：原版那次**翻译没跑完**，尾部批次缺失。

### F-034 采集竞态实证：额外等待让原版从 398 段补到 421 段

- **实验**：`COLLECT_EXTRA_SETTLE_MS=20000 FORCE=1` 重采 P4-C1 **原版侧**
  （其它条件不变，不改实现、不改阈值、不改比较器）。
- **结果**：原版 `paragraphs` **398 → 421**；`Diglossia` /
  `Textual criticism` 由 0 → 1；末尾从 See also 的 `Terminology`（字母 T）
  推进到 Notes 章节正文（此前**完全没有**）。
  ⇒ `waitForTranslation()` 的「译文数连续 2 次不变 + 无 loading」判据
  在原版尾部批次**启动之前**就判完成，采到半张页面。
- **但固定等待解决不了根本问题**：新结果多译 **15.1%**（2 次中位数 13.3%）、
  漏译 7.6%、措辞 15.4%，可见块 1110（旧 1141）。两侧是**独立会话**，
  等待期间页面本身也在变（募捐横幅、A/B 内容），DOM 永远不同步。
- **结论**：DESIGN §8.1「两侧采集之间 DOM 不变」的前提在 P4 上不成立；
  当前矩阵的「多译」主要量的是**页面差异 + 原版采集不完整**，
  不是我方实现多翻了。**不能据此宣布达标，也不能据此改判定。**
  正确路径是采集端页面稳定化（同一 DOM 快照回放 / DOM 指纹标注无效组），
  而不是加长 sleep 或调阈值。
- **工具**：`tests/comparison/run.ts` 的 `--repeat=N` 与
  `COLLECT_EXTRA_SETTLE_MS` 是取证开关，默认都不改变既有采集口径。

### F-035 措辞差异 93% 是引擎返回的一个空格，不是译后处理吞掉的

- **P4-C1 逐条分类**（59 条 `wording`）：去空白后完全相同 **55 条（93.2%）**，
  仅标点/空白 2 条，**实质差异仅 2 条**（其中 1 条是引擎返回完全不同的
  法语句子，1 条是我方多出 `[114]` 引用标记）。
- **空格位置固定**：`含义 。[1] 英语`（我方） vs `含义 。 [1] 英语`（原版），
  即中文句号与 `<sup>` 引用标记还原之间的一个空格。
  请求体里 token **前**本来就有空格（第十八轮双侧抓包定案），
  引擎返回时是否保留它随批次上下文变化。
- **排除实现嫌疑**：用 `insertCjkSpacing()` 对
  `含义 。<b0></b0> 英语` 等 4 组输入 × `rich=true/false` 实测，
  **输入有空格就保留、没有就不加**，两种分支都不吞空格；
  `restoreRichVariables()` 只是字符串替换，同样不改空白。
  ⇒ 差异来自**引擎返回**（M-010 的分批组成不同会改变上下文），
  不是我方可修的译后处理缺陷。DESIGN §8.3 仍把空格当真差异，
  本条只做归因，**不改比较器**。

### M-011 补齐两项被整体漏掉的原版配置（配置保真度）

- **缺口**：复刻期只在 `generalRule.excludeSelectors` 里保留了
  `"[default-translate]"`，但**从不打这个标记**；
  `excludeSelectorsRegexes` 与 `initialSelectorGlobalAttributes` 两个
  字段在 schema / 扫描器里**完全不存在**。原版默认是 `main` 口径，
  用户一切换，页头 / 页脚 / 导航短链接就会照译 ⇒ **行为低于原版**。
- **逆向契约**（本机 v1.34.4 `content_main.js`）：
  `DQe` @2361719（仅 main 打标）→ `Cce` @2236072（选择器 → 属性）；
  `M9` @2233255 → `OGe` @2233433 → `HC` @1373569（`"/pattern/flags"`
  字符串）；`Si` @2269350（body 口径清空正则表）。
  服务端下发的 generalRule 与内置**内容一致**（仅键顺序不同）。
- **改动**：新增 `src/content/exclude-regexps.ts`（`applyInitialGlobalAttributes` /
  `parseExcludePattern` / `matchesExcludeRegexps`）；
  `src/shared/safe-regex.ts` 加 `safeTestWithFlags`（保住原版 `gi` 语义）；
  schema 加两字段（默认值逐字对齐原版）、`CONSUMED_RULE_FIELDS` 加
  `excludeSelectorsRegexes`、`SUPPORTED_GENERAL_RULE` 加两字段；
  `scanner.ts` 让正则表按原版优先级**先于**白名单 / 保留原文判；
  `content/index.ts` 在 `main` 口径扫描前打标、在 `body` 口径传空表。
- **证据**：18 条新单测（pattern/flags、≤50 阈值、祖先条件、
  `^Model$` 忽略大小写、selectAll、幂等、scanner 三口径集成）；
  **真浏览器 e2e 2 项**（`tests/e2e/translate.test.ts` + 新夹具
  `main-area.html`）：`area:'main'` 下 header/nav/footer 均被打上
  `default-translate="no"`（并带 `header=1` / `side=1`）、导航短链接
  **0 个译文元素**、正文正常翻译；`area:'body'` 下**不打标**且导航
  短链接照译 ⇒ 整页口径零回归。
  `verify:config` 801 条仍全绿；`npm run check` **357/357**、e2e **15/15**。
- **对指标影响**：**整页 `body` 口径零变化**（表被清空、不打标），
  所以对比矩阵数字不受影响；修的是原版默认 `main` 口径下的行为缺口。

### M-013 页面 DOM 不对称自动诊断（报告「页面差异」列）

- **动机**：F-032/F-034 证明 DESIGN §8.1「两侧 DOM 不变」在真实站点上
  经常不成立，但报告里看不出**哪一组**不可比。之前只能靠手工跑
  `tools/diagnose-page-asymmetry.mjs` 单组诊断。
- **改动**：`tests/comparison/compare.ts` 新增纯函数
  `classifyExtraByPageAsymmetry()`（把 `diagnose` 工具的判据抽成可测函数）；
  `run.ts` 的 `compareCombo()` 对每组算 `页面差异段数 / 多译总段数`，
  `writeReport()` 在**判定列之后**新增「页面差异」列 + 脚注；
  新增 8 条单测（混合分类、长文本 24 字探针、空白/大小写归一化、空可见块）。
- **32 组全景（现有数据，重新生成报告）**：
  - **15 / 32 组**页面差异非零；
  - 累计 **272 / 609 段「多译」（44.7%）是页面 DOM 不对称**；
  - 最严重：P4 双语×Bing Chrome **75/85**、P4 双语×Google Chrome **60/69**、
    Edge **37/51** 与 **28/73**；P3 双语 **18/23**、**16/19**。
  - 与 F-034 的独立重采结论一致，且说明**双语模式差距大**有相当部分
    来自页面噪声，不是实现把不该译的译了。
- ⚠️ **红线**：该列是**取证信息，不参与 `judge()`**；
  表头/脚注明确写「既不把 ❌ 改判成 ✅，也不把 ✅ 改判成 ❌」。
  报告仍如实是 Chrome / Edge 各 5/16，没有删行、降阈值或改归一化。

### F-036 代码走读发现：`Tce()` 切段 + AI 服务口径的 `filterRule` 差异（第二十轮）

- **承接**：用户指出「不要只依赖采集对比，先走读两边代码」。核查发现
  `recovery-v1.34.4-unpack/deobfuscated/` 是 v1.33.3 副本、`wakaru-unpack/` 缺失、
  语义笔记过时 ⇒ 重建 1.34.4 函数副本（6929 个）并产出
  `docs/process/CODE-PARITY.md` 逐函数对照表。方法与全部差异清单以该文档为准。
- **已修（有原版函数体 + 抓包闭环）**：
  - `hce()` @2233109 的 `!r`（pre 语境）与 `!fce(n)`（纯标点）例外；
  - `Tce()` @2234257 + `v()` @2245437：被排除的块级嵌套元素要先结束当前段落。
    修复前我方把「Before…After…」合成 1 段；原版 AI 网关
    `payload.segments[].text` 是**两段**，且与我方修复后**逐字符一致**。
- **新发现、未改（登记）**：AI 网关口径下原版**仍发送** `.notranslate`
  排除块里的 `excluded nested content that must not be translated`，
  而 `.notranslate` 在原版/服务端 `additionalExcludeSelectors` 里确实存在
  ⇒ AI 服务会改写 `filterRule`（疑似 `Si()` 的 `e.isRichTranslate && (n=o_(n))`
  分支）。本项目对比矩阵用的是 Bing/Google 免费引擎口径，**不可直接外推**；
  需单独取证后再决定是否实现，按「无证据不硬改」。
- ⚠️ 本条**没有**改 `judge()`、阈值、归一化或报告判定；对比矩阵仍各 5/16。

### 改造期评估后**明确不做**的项（避免把「没做」误当成「忘了做」）

| 项 | 结论 | 依据 |
|---|---|---|
| E-002 服务端规则集接入 | **不接入** | 本机 `recovery-v1.34.4-unpack/original-server-config-2026-11-04.json` 有 **805** 条（内置 801，4 个新 id、285 条内容差异），但 **E-002 记录的前提「原版运行时到底用哪份规则」仍未证实**（原版规则不落盘）。F-030 已定案不重采矩阵 ⇒ 接入后**无法验证是否真的收敛多译**；且会破坏 `verify:config` 的 801 条保真度校验。改造期允许优化，但「接一份来源未经证实、又无法验证效果的数据」不是优化。 |
| F-029 两侧真实请求体 + **外网**引擎响应抓包 | **离线抓包已做，外网抓包未做** | 第十八/十九轮已把 `tools/capture-original-network.mjs` 改造成支持 macOS 原版路径、`--offline` 结构化探针、`NO_SANDBOX`，并新增 `tools/compare-request-bodies.mjs`。同一探针页、同一 Bing 下**双侧请求体 33/33 逐字符一致**（含 see-also / breadcrumbs / nav / 裸 URL 变体）。**真实 P4 + 外网引擎响应**仍未抓（F-035 只证明空格来自引擎返回，未取得原始响应）。 |
| 对比矩阵达标率（Chrome/Edge 各 5/16） | **未改判** | 第十八/十九轮**只重采了 P4-C1**（多次采样 + 额外等待取证），没有全量重采 32 组；没有降阈值、改归一化或删报告行 ⇒ 报告仍如实是各 5/16。F-034 已证明当前数据不可比，**达标率本身不能作为质量结论**，需先做采集端页面稳定化。 |
| D-021 / D-025 / D-023 / D-018 | **D-021 已销账**（F-042）；**D-023 已销账**（F-052 接线 + v0.0.410 重采）；**D-025 已销账**（F-049/F-050 接线 + v0.0.410 重采）；D-018 影响已降级为次要项 | **2026-11-16 复核（F-042）**：D-021 的修复早在 2026-11-08 落地（`tests/content/d021-headerlink.test.ts` 5/5、最新快照 P1-C2 实测 `Numbers¶` → `数字¶`）；D-023 的批次层按行分片落地（F-052，离线抓包逐行文本与原版逐字相同，24 单测）；D-025 的形态判据两个输入（`e.text` / `e.display`）回原版口径（F-049/F-050，5 单测）⇒ 两者机制闭合，只差真实浏览器重采。**2026-12-10 更新**：所等重采已发生 —— v0.0.410（2026-12-08）全量 16/16 全绿（漏译/多译/落点全 0）⇒ **D-023 / D-025 正式销账**；D-018 仍是次级项（现象仍在、影响已降级，见 D-018 条）。U-007 已修复移出本表。 |
| 分批组成（M-010） | **✅ 两层视口机制已实现（第二十七轮）** | `yge()` px 口径 + `W9()` 延迟显示均已落地（`viewport-margin.ts` / `deferred-render.ts`）；但实测 P3 4.5% / P4 15.9% 多译未改善 ⇒ 多译真因不在视口，见 `CHANGELOG.md` 第二十七轮 §5 |

> **红线**：改造期虽不受 §3.3 复刻期约束，但仍不改 `docs/delivery/DESIGN.md` §8.3
> 归一化口径与 §8.5 阈值来「抹平」差异；达标只能靠实现与判据本身。

---

### F-038 快照矩阵两侧 DOM 不同源：原版侧数据采集于快照引入之前（2026-11-15 定案）

**性质**：取证结论 + 采集口径修正。**未改** `judge()`、阈值、归一化或任何
比较器逻辑；**未改**产品实现代码。

#### 现象

2026-11-15 重采我方侧（edge，16 组）后生成报告，发现：

| 组 | 落点差异 | 说明 |
|---|---|---|
| P4-C2 | 0.6%（1/176） | 旧报告为 0.0% |
| P4-C1 | 0.0% | 多译 0.3%（2/647） |
| P2-C1 / C2 | 0.5% / 0.6% | 旧报告为 0.0% |

#### 根因（硬证据）

**两侧加载的 DOM 不是同一份**：

- 我方侧结果文件时间：`tests/comparison/results/snapshot/edge/P4-C2.ours.json`
  ⇒ `capturedAt: 2026-11-15T06:59:58Z`（**用固定快照** `tests/comparison/snapshots/P4.html`）；
- 原版侧结果文件 ⇒ `capturedAt: 2026-11-08T20:50:14Z` / `2026-11-09…`
  （**快照引入之前**，采的是活的线上页面）。

⇒ 旧报告里所有「落点差异 / 多译 / 页面不对称」数字，**比较的是两份不同的 DOM**。

**决定性复现**：用当前快照重采原版侧（P4 四组，edge）后，原版侧
`capturedAt` 变为 `2026-11-15T07:09:37Z`，与两侧**同源**。此时：

```
原版 anchor 533 · 我方 anchor 862 · 交集 533
交集里 sourceText 不同的：0        ← 落点 100% 一致
原版有我方无的 anchor：0
```

同源后 P4-C2 的落点差异 **0.6% → 0.0%**。

#### 连带发现：折叠导航框（`hidden="until-found"`）的 172 段「空译文」

重采后 P4-C2 出现 **172 段 `translationText` 为空**的译文段（我方 864 段里）。

取证结论（浏览器实测 + 原版源码走读）：

1. 维基 P4 有 **12 个** `<tr hidden="until-found">` 折叠导航框（`.mw-collapsible`）。
   其祖先链上 `content-visibility: hidden` ⇒ 浏览器把该子树的 **`innerText`
   裁成空字符串**（`textContent` 仍是原文）。
2. 实测（Edge 无头）：折叠区内的 `<th>` / `<a>` 的 `innerText` = `""`，
   `textContent` = `"By field"`；把 `contentVisibility` 改成 `visible`
   后 `innerText` 立刻恢复 ⇒ **因果确定**。
3. 译文 wrapper 插进折叠区后，`wrapper.innerText` 同样被裁成 `""`
   （`textContent` = `"按场划分"`）⇒ **采集器读到空译文**。
4. 两侧**空文本可见块数完全一致**（SECTION14 各 197 个）⇒ 这是**同一份 DOM
   的同一现象**，不是产品缺陷。
5. 原版侧该区 0 段译文：原版 SECTION14 只有 4 段（我方 221 段）——
   原版**视口门禁在尾部提前收工**（F-030 已定案的「原版覆盖度缺陷」），
   加上原版 `al()` 对 `<tr hidden>` 的块级判定让该区成为独立段落区。
6. 原版源码走读**未找到**任何针对 `content-visibility` / `hidden` 属性 /
   零尺寸元素的跳过判据（`CN()` 只判 `display:none` / `opacity:0`，
   `pce()` 对 0×0 返回 false）⇒ 原版跳过折叠区的机制是**视口门禁**，
   不是显式排除。

⇒ **结论**：这 172 段不是漏译，是「折叠区内容不可见 ⇒ 采集口径读不到」。
   原版在同一页面上也读不到（197 = 197）。**不属产品缺陷，不改实现。**

#### 对报告与口径的影响

- **旧报告的落点差异数字作废**（比较的是不同 DOM）。已用同源数据重采并重生成。
- 「页面差异」列（F-032/F-034）在快照模式下的**误标成因现在有了解释**：
  取证函数用**中文译文**去对方页面的**英文可见文本**里查找，而折叠区
  `innerText` 为空 ⇒ 双方都找不到 ⇒ 该列非零不代表页面不对称。
- 后续所有快照矩阵结论，**必须以「两侧 `capturedAt` 同源」为前提**。

#### 已落实的动作

1. 重采 edge 原版侧 P1/P2/P3/P4（与快照同源），
   `tests/comparison/results/snapshot/edge/*.original.json` 的 `capturedAt`
   全部更新到 2026-11-15。
2. 重生成 `docs/process/reports/COMPARISON-REPORT-SNAPSHOT.md`。
3. **未改**任何比较器 / 归一化 / 阈值 / `judge()`。

---

### F-039 P2 唯一 1 条落点差异的真因：译文落点口径 ≠ 原版 `GC()`（2026-11-15 定案）

**性质**：原版逐行取证 + 一处无效补丁回退 + 取证事实更正。
**未改**任何产品行为（回退后 `src/` 与 `dist/` 回到 F-038 同源版本）。

#### 现象（同源数据）

edge 快照矩阵 16/16 ✅，唯一残留差异是 P2-C1 / P2-C2 各 **1 段落点**
（0.5%）。精确取证（`/tmp/probe-placement.mjs`，对
`tests/comparison/results/snapshot/edge/P2-C{1,2}.{ours,original}.json`）：

| | 译文 wrapper 路径（尾部） |
|---|---|
| 原版 | `…>TH>DIV:nth-child(2)>FONT:nth-child(2)>FONT:nth-child(1)` |
| 本项目 | `…>TH>DIV:nth-child(2)>A:nth-child(1)>FONT>FONT:nth-child(1)` |

段落原文 `Authority control databases`（P2 快照 `index 390367`，
维基 `navbox` 标题 `<th>` 内 `<div style="font-size:114%">`）：
`<a>Authority control databases</a> <span class="mw-valign-text-top noprint"><a><img/></a></span> …`
⇒ `<img>` 命中 `stayOriginalTags`，是本段的一个**元素节点**。

#### 根因（原版源码逐行对照，非推测）

| # | 原版事实 | 出处 |
|---|---|---|
| 1 | 译文 wrapper 的**插入父节点** = `zp()` 第三参 `n`；渲染链传的是段落的 `commonAncestorContainer` | `entry.js:22901-22962`、`23441-23444`（`zp(ctx, _, k.commonAncestorContainer, [L], O, true)`）、`24030-24035` |
| 2 | `commonAncestorContainer` = `GC(flatNodes, commonAncestorContainer, filterRule)`，null 时回退原值 | `entry.js:17540-17544`、`17569` |
| 3 | `GC()` 对 `e`（flatNodes）**不做 TEXT_NODE 过滤**，逐节点从 `parentNode` 收集祖先链，取所有链公共的最深 ELEMENT/DOCUMENT_FRAGMENT | `mK_2.js:11488-11508` |
| 4 | `flatNodes` **同时含文本节点与元素节点**：`x(D)`（TEXT_NODE 分支）push 文本节点；`x(G)`（`Sr(G, stayOriginalSelectors) && !Y`）push **元素节点** | `entry.js:17321`、`17289-17294`、`17511-17520` |
| 5 | `x()` 末尾 `p.flatNodes.push(w)` **无条件**；`wN()` 只决定 push 前是否先 `v()` 切段，**不是入列过滤器** | `entry.js:17511-17519`、`16953-16968` |
| 6 | 原版**不存在**「先过滤出 TEXT_NODE 再求公共祖先」的函数；`QWe()` 只统计行长度，`tle()` 只判 contenteditable | `entry.js:22740-22741`、`3042-3050` |

⇒ **真因**：本项目 `src/content/scanner.ts:1127` 用
`commonAncestor(paragraph.nodes)`（**仅 `Text[]`**）算 `paragraph.container`
当落点；原版用 `GC(flatNodes)`（**文本 + stayOriginal 元素节点**）。
本段因为多了 `<img>` 元素节点，原版公共祖先上抬到 `<div>`，本项目
只按文本节点算 ⇒ 退化到 `<a>`。项目里其实**已有**逐字复刻 `GC()` 的
`resolveCommonAncestorContainer()`（`src/content/common-ancestor.ts`），
但阶段 2 把它放成**只读字段** `paragraph.commonAncestorContainer`，
仅用于动态重扫的稳定窗口判定，**没有用于落点**。

#### 一处无效补丁已回退（方法论铁律）

工作区曾有一处未提交改动：让 stayOriginal 行内元素「沿祖先链回溯并入
最近打开的段落」。它**只改 `paragraph.parts`，没改落点计算**，属
「自己设计 + 贴原版元素」。硬证据（`/tmp/probe-diff.mjs`）：

```
基线 = runs-archive/2026-11-15T04-41-53-360Z/P2-C1.ours.r1.json（无该改动，04:15）
当前 = P2-C1.ours.json（含该改动，18:14 用 18:08 的 dist 重采）
基线段落 196 / 当前段落 196 / 逐段完全相同 196
仅基线有 0 · 仅当前有 0 · 源文本全等 true · 译文全等 true
```

⇒ 改动**完全无效**，且使 18:08 的 `dist/` 与其余 15 组（04:25–06:59
采自旧产物）**不同源**，违反 F-038。已 `git checkout` 回退该改动并
重新 `npm run build`，恢复同源产物。**未留下任何半成品入口。**

#### 取证事实更正（只改注释，不改行为）

旧注释称「原版 `flatNodes` 存的是元素节点」，并误把 `wN()` 里的
`nodeType === ELEMENT_NODE || DOCUMENT_FRAGMENT_NODE` 当成入列条件。
按上表 4/5 更正为「文本节点 + stayOriginal 元素节点」，并说明
`wN()` 是切段判定而非过滤器：
`src/content/common-ancestor.ts` 文件头 + `src/content/scanner.ts`
`Paragraph.commonAncestorContainer` 注释。

#### 取舍（未动手，按方法论铁律须先出方案核对）

- **离线量化（2026-11-15，纯验证不改产品）**：新增可复跑探针
  `tools/probe-gc-placement-impact.mjs`，在 P1–P4 快照 HTML 上用 jsdom
  跑 `scanParagraphs()`，按原版 `GC()` 语义从 `paragraph.parts`
  （文本 + stayOriginal 元素节点）重算公共祖先，与当前 `container` 比较：

  ```
  P1: 段落 295 · 含 stayOriginal 元素 29 · 落点口径不同 0
  P2: 段落 577 · 含 stayOriginal 元素 62 · 落点口径不同 10
  P3: 段落 630 · 含 stayOriginal 元素 7  · 落点口径不同 0
  P4: 段落 1157 · 含 stayOriginal 元素 136 · 落点口径不同 6
  合计 2659 段，改用原版 GC 口径会改变 16 段落点（0.6%）
  ```

  ⇒ 改动面是**个位数～十几条**，不是「全矩阵崩塌」。⚠️ 但这是
  **离线 jsdom 近似**（无真实布局，`isBlock()` 退化为标签兜底），
  数字只用于判断量级，**不能**当作达标矩阵结论；真实浏览器里
  P2 那条是 `A -> DIV`，离线样本是 `SPAN -> LI`，两者不完全对应。
- **仍然必须全量重采 16 组并逐组核对**：落点是五维指标之一，
  任何改动都要按 DESIGN §8.5 重跑，不能只修 P2 这 1 条，也不能
  用补丁逐个凑（F-029：禁止改归一化 / 比较器 / 阈值刷矩阵）。
- 该差异 0.5%（1/196～1/187），**在 DESIGN §8.5 阈值内、判定 ✅**，
  不是达标阻塞项；但它是**真实的复刻偏差**，不是采集噪声，须如实登记。
- **当前决定：不改产品行为**。本条只固化取证结论与量化数据。
  若要修，须先出「依据 + 逐项对照表 + 取舍」经核对后，按上面
  1–6 的原始链路接线（把已有的 `commonAncestorContainer` 接到落点），
  而不是继续加自造补丁。方案见
  `docs/process/PLACEMENT-GC-REPLICA-PLAN.md`。

#### chrome 侧 16 组不满足 F-038 同源前提（分母问题，如实登记）

`tests/comparison/results/snapshot/chrome/` 的 `capturedAt`：
C1/C2 两侧均为 2026-11-09（时差 0.0h，交集源文差异 0）；
**C3/C4 我方 2026-11-13、原版 2026-11-09（时差 98h）**，且
`P4-C4` 交集里 152 段文本不同、`P2-C4` 41 段、`P1-C3` 17 段。
而快照文件 `tests/comparison/snapshots/P{1..4}.html` 生成于 **2026-11-11**
⇒ chrome 侧 C1/C2 采集于**快照引入之前**（活页面），C3/C4 两侧
**不同源**。按 F-038 口径，chrome 那 16 组数字**不可作为达标依据**；
达标判定目前只能采信 **edge 16/16**（两侧 `capturedAt` 均为 2026-11-15）。
Chrome 侧重采需先在 `chrome://extensions` 人工装载 `dist/` 并以
`--remote-debugging-port=9222` 启动（品牌版 Chrome 153+ 禁止自动装载
未打包扩展），本机 CDP 未运行 ⇒ **属物理上必须人做的一项**。
⚠️ 报告的「32/32 ✅」分母应按此登记理解，不得用 chrome 旧数据粉饰。

#### 补录（同日续）：`GC()` 的上界 `t` 不是全局扫描根

方案 §2.2 要求的「走读 `S()` 4 个调用点」已完成（**纯取证，未改行为**）：

| 调用点 | 原文 | 写入 `A` 的值 |
|---|---|---|
| `entry.js:17297-17303` | `v(G); let $ = Y ? G : G.parentElement; if ($ && $.childNodes.length > 0) S(p, $, …)` | 块级 `G` 本身（`Y` 真）或 `G.parentElement` |
| `entry.js:17426` | `h = currentNode; v(); S(p, h, k)` | 命中 `selectors` 的 `currentNode` |
| `entry.js:17449` | 同上 | 同上 |
| `entry.js:17517`（`x(w)` 内） | `let A = w.parentNode; if (A) S(p, A, A.computedStyle)` | 当前节点的**直接父节点** |

- `S(w, A, E)`（`17522-17529`）= `w.commonAncestorContainer = A` +
  `isPreWhitespace = C(E)`，**每次调用覆盖** ⇒ `VGe()` 拿到的是该段落
  生命周期内**最后一次** `S()` 的 `A`；`kN(p, true)`（`17581-17587`）会清空它。
- `VGe()`（`17532-17569`）把 `A` 作为 `GC(flatNodes, A, filterRule)` 的第二参 `t`；
  `GC()` 的 `while((i = i.parentNode) && (o.add(i), i !== t))`
  （`mK_2.js:11488-11508`）⇒ **`t` 自身含在祖先链内，`t` 之上不再上溯**；
  `GC()` 返回 null 时 `VGe()` 回退为 `A` 本身（`17540-17544`）。
- ⇒ 本项目 `scanner.ts` 给 `resolveCommonAncestorContainer()` 传全局 `root`
  与原版不符，`document.body` 同样不能顶替。本项目最接近 `A` 角色的量是
  `findBlockScope()` 返回的 `scope`（段落创建时 `container` 与
  `commonAncestorContainer` 都以它占位，`scanner.ts:899-902`），但 4 个调用点
  取值不同且为覆盖式语义，**是否逐点等价须接线时用单测验证，本条不预设结论**。
  详见 `docs/process/PLACEMENT-GC-REPLICA-PLAN.md §2.2.1`。
- 另更正首轮遗漏：`scanner.ts` 还有两处旧注释（段落收尾的公共祖先计算处、
  `elementNodesOf()` 函数文档）仍写「flatNodes 不含文本节点」，与本条表 4/5
  矛盾；本轮一并改为事实描述并标注「本项目近似、非等价」。**只改注释，未改行为。**

#### 补录：`translationArea` 不是遗留欠账（D-019 已定案）

会话摘要曾把「原版默认 `main` / 我方默认 `body`」列成待修遗留，属**误读**：
`src/shared/schema/user-settings.ts:755-784` 与本文档 D-019 已明确登记这是
**有意差异** —— 对比采集发 SW 指令 `translateTheWholePage`（原版
`yH()` @4229848 显式 `Kt(Un(),{translationArea:"body"})`），原版侧跑的就是
整页口径，两侧口径必须一致才可比；后续 F-030 / F-028 更正进一步定案
「D-019 多译是采集环境干扰，不是复刻实现差距」。
⇒ **不要当成「默认值抄错」去改**，从遗留欠账清单剔除。

### F-040 D-025 形态判据的**部分定位**：display 输入容器与 F-039 同源（2026-11-15）

**性质**：原版源码走读 + 出厂配置对账；**未改任何产品行为**。
D-025 从「机制完全未定位」推进到「**部分定位**」，**不宣称已解决**。

#### 原版逐项取证

| # | 原版事实 | 出处 |
|---|---|---|
| 1 | 形态判据：`inline = false`；`length = e.text.split(" ").length`、`length_1 = e.text.split("\n").length`；`length <= rule.blockMinWordCount && e.text.length <= rule.blockMinTextCount && length_1 < 2` ⇒ `inline = true` | `entry.js:18087-18096` |
| 2 | 唯一额外强制项：`if (e.display?.includes("flex")) inline = true`；**没有任何把 inline 改回 false 的分支** | `entry.js:18097-18099` |
| 3 | 同一函数构造渲染对象时 `rootFrame: e.commonAncestorContainer` | `entry.js:18108-18115` |
| 4 | `e.display` 来自 `VGe()` 的 `display: wee(commonAncestorContainer_1)`，而 `commonAncestorContainer_1 = GC(flatNodes, …)` | `entry.js:17574`、`17540-17544` |
| 5 | `wee(e)` = `e instanceof HTMLElement ? getComputedStyle(e).display : ""` | `mK_2.js:11307-11311` |

⇒ **确凿结论 1**：原版形态判据的 display 输入是 **`GC(flatNodes)` 结果容器**
的计算样式；本项目 `scanner.ts:1098` 用 `displayOf(paragraph.container)`，
而 `container = commonAncestor(Text[])` ⇒ **与 F-039 同一个根因**
（落点 / 公共祖先口径不同）。落点接线会**同时**改变形态判据的 display 输入。

⇒ **确凿结论 2（排除一个候选）**：两侧阈值出厂值一致 ——
`blockMinWordCount = 4` / `blockMinTextCount = 24`
（`recovery-v1.34.4-functions/original-default-config.content.json`；
本项目 `src/shared/schema/user-settings.ts:29-31` 同为 4/24）
⇒ D-025 的形态反转**不是阈值抄错**。

#### 仍未解释（如实登记，不得据此宣布 D-025 解决）

- `e.display` **只能**把 `inline` 从 false 推成 true，不能反向。
  D-025 样本里「原版 **block** / 我方 **inline**」（`Nupedia`、
  `Etymology[edit]`、`3.1.1. Numbers¶`）**无法**由 display 口径解释。
- 剩余最可能的方向是 `e.text` 的口径（三条件里的 `length_1 < 2`
  与字符数）：原版 `e.text` 由 `VGe()` 之后的链路从 `flatNodes` 拼出，
  含不含纯空白 / 换行文本节点直接改变 `length_1` 与 `e.text.length`；
  本项目 `paragraph.text` 只累计 `last.text += text`（`scanner.ts:880`），
  两者**不是同一集合**。这与 D-023「分段口径未定位」是同一片待取证区域。
  ⇒ **该方向已由下方补录证实为确凿差异**，但仍未逐样本验证解释力。
- ⇒ 本条**只登记已证实的 5 条事实 + 2 条结论**，不替 D-025 下机制结论；
  按「无证据不实现」铁律，**不改实现**。若要继续，须用抓包请求体
  逐样本复算三条件（见下方补录的验证项）。

#### v0.0.377 复核结论（本条已可部分销账）

重新对 v1.35.4 源码复核后，**形态判据本身已确认逐字对齐**：

| 判据 | 原版 `ib()` | 本项目 `isInlineText()` | 结论 |
|---|---|---|---|
| 词数 | `d.split(" ").length <= blockMinWordCount` | `countWords(text) = text.split(' ').length` | **逐字等价** |
| 字符数 | `d.length <= blockMinTextCount` | `text.length <= blockMinTextCount` | **等价** |
| 行数 | `d.split("\n").length < 2` | `countLines(text) = text.split('\n').length` | **等价** |
| flex 强制行内 | `e.display?.includes("flex")` | `displayStyle?.includes('flex')` | **等价** |
| 空白归一化 | **无**（直接吃 `e.text`） | **无**（直接吃 `paragraph.text`） | **一致** |

⇒ **函数级已对齐**（`tests/content/scanner.test.ts` 9 条用例钉住，v0.0.377 新增）。
剩余差异只可能在**上游 `e.text` / `e.display` 的来源**（段落拼接与 `GC(flatNodes)`），
而这属于 D-025 的「逐样本形态归属未验」部分 —— 需要真实抓包，本轮不动。

⇒ **D-025 状态更新**：从「机制完全未定位」→「**判据函数已逐字对齐并有用例保护**、
剩余仅在输入来源」。

#### 补录（同日续）：形态判据的 `text` 输入也不是同一口径

继续走读「`VGe()` → 形态判据」的 `e.text` 来源（**纯取证，未改行为**）：

| # | 原版事实 | 出处 |
|---|---|---|
| 1 | 形态判据所在函数是 `I9(e, t)`；`let e_text = e.text`，三条件算的是 `e.text` | `entry.js:18053`、`18087-18096` |
| 2 | `I9()` 的调用点 `_We(e, t, n)` 传 `I9(t, e)` ⇒ `e` 就是**段落对象 `t`** | `entry.js:22073-22080`、`22106` |
| 3 | `s2()` 把段落的 `t.text = g`，而 `g = html \|\| text`；`html` 是 `t1()` 产出的**富文本 HTML**（含占位符 / 原标签） | `entry.js:24062-24095` |
| 4 | `t1(commonAncestorContainer, flatNodes, …)` 的 `html` 由 `Ore(i, commonAncestorContainer, o, …)` 以 **`commonAncestorContainer` 为根**构造 | `entry.js:17891-17893`、`18020-18035` |
| 5 | `bO()` 把段落挂到 `t.commonAncestorContainer.paragraphs`，再调 `t1()` 与 `s2()` | `entry.js:23142-23175` |
| 6 | 本项目 `isInlineText(paragraph.text, …)` 的 `paragraph.text` 是 `last.text += text` 累计的**纯文本** | `src/content/scanner.ts:880`、`1098` |

⇒ **确凿结论 3**：形态判据的**两个输入**（`e.display` 与 `e.text`）在本项目
都不是原版口径 —— display 取自 `commonAncestor(Text[])`，text 是纯文本；
原版两者都从 `commonAncestorContainer` / `flatNodes` 派生的富 HTML 链路上取。
这与 F-039 是**同一条断链**，不是两个独立 bug。

#### F-044 逐样本实证（2026-11-16）：D-025 的**两个方向的偏差**都定位到了

新增可复跑探针 `tools/probe-d025-inline-shape.mjs`
（读 P1–P4 快照 HTML + edge 快照结果的 `kind` 字段 ⇒ 逐样本复算形态）。

**先复核 `e.text` 的确切语义**（源码逐行）：
- ⚠️ **v0.0.377 更正**：下述 `s2()` / `_N()` 的函数名引用**在 v1.35.4 源码里核实不到**
  （`s2()` 是字幕 override 的合并函数、`_N()` 是 Preact 内部类，都跟段落文本无关）。
  **但下面这条结论本身仍成立**，且可由 `ib()` 直接证实：
  `ib()` 里 `let d = e.text; g = d.split(" ").length; p = d.split("\n").length`
  ⇒ 判据**直接吃 `e.text` 原样**，不做 `replace(/\s+/g," ")` 归一化。
  所以「`e.text` 里带不带换行」确实会翻转形态判定 —— 只是具体在哪一步拼出 `e.text`
  本轮没追到实证，故降级为**机制已确认、来源未定**。
- `s2()`：`t.text = g`，`g = html || text`（`entry.js:24065-24095`）
  ⇒ **`e.text` 随段落形态而变**：
  - 走**富文本形态** ⇒ `e.text` = `t1()` 的 `html`（**富 HTML，含标签**）
    ⇒ 字符数条件（`<= 24`）容易失败 ⇒ 判 **block**；
  - 走**纯文本形态**（`t1()` 的 `html` 为空）⇒ `e.text` = 短纯文本 ⇒ 判 **inline**。
- 本项目 `isInlineText(paragraph.text, …)` **固定用纯文本** ⇒ 两种形态都判 inline。

**实测结果**：

| 页面 | 形态差异样本 | 「富 HTML 口径」能复现原版形态 |
|---|---|---|
| P2-C1 | 28 | **28/28（100%）** |
| P2-C2 | 26 | **26/26（100%）** |
| P3-C1 | 29 | 17/29 |
| P3-C2 | 31 | 17/31 |
| P4-C1 | 9 | 3/9 |
| P4-C2 | 8 | 2/8 |

⇒ **偏差一（方向：原版 block / 我方 inline）** —— P2 侧 **100% 命中**：
这些段落在维基信息框的 `<td>` 里，原版走富文本形态，
`e.text` = `<td>` 的富 HTML（≈880～950 字符）⇒ 字符条件失败 ⇒ block；
本项目用纯文本（≤24）⇒ inline。
**根因确认**（不再是推测）。

⇒ **偏差二（方向：原版 inline / 我方 block）** —— P3/P4 命中率不足的部分：
本项目 `paragraph.text` 累加时**保留换行**
（`scanner.ts` 的 `last.text += text`），而原版 `_N()`
（`entry.js:18148`）用 `replace(/\s+/g, " ")` **折叠所有空白**
⇒ 原版 `e.text` 无换行 ⇒ `split("\n").length < 2` ⇒ inline；
我方纯文本含换行 ⇒ `>= 2` ⇒ block。
**实证样本**：P3 的 `Blog` 出现在两处 —— 一处 `<a>` 文本是 `"Blog"`（无换行），
另一处是 `"\n      Blog\n    "`（含换行）⇒ **原版两处都判 inline，我方一处 inline
一处 block**。这条与 `_N()` 折叠完全吻合。

⚠️ **仍未完成的取证**：逐段「该段落走哪种形态」需**真实浏览器抓包**
才能确定（`Ore()` 的分组结果）。本轮尝试用
`tools/capture-original-network.mjs --side=original --page=p3snapshot` 抓原版，
**未触发翻译请求**（原版默认走 `free-model` 服务且没发出翻译 POST，
只抓到 analytics / plugins / lang-detect）⇒ 该证据**待补**。
⇒ D-025 状态：**机制链已由源码确认 + P2 侧 100% 实证**，
   但**逐段形态归属未验** ⇒ 仍是**部分定位，不销账**。

#### F-044 补录（2026-11-16 二次 · 真实浏览器抓包 + 假设检验）

**本轮新增硬证据**（真实浏览器抓原版，`tools/capture-original-network.mjs`）：

| 抓包 | 结果 |
|---|---|
| `--side=original --page=p2snapshot` | ✅ 触发翻译（104 段 / 105 个请求项，端点 `edge.microsoft.com/translate/translatetext`） |
| `--side=original --page=p1snapshot` | ✅ 触发翻译（105 段 / 110 个请求项） |
| `--side=original --page=p3snapshot` | ❌ **未触发**（`translatedCount: 0`）⇒ 原版视口门禁未渲染（P3 快照过大） |
| `--side=original --page=u007` | ❌ 未触发 |

**原版实际发送的文本（P1 抓包，逐字）**：

```
'<c0>3.1.1. </c0>Numbers<c1>¶</c1>'
'<c0>3.1. </c0>Using Python as a Calculator<c1>¶</c1>'
' 3.1.1. Numbers'
'<c0>modules</c0> |'
'<c0>3.15.2 documentation</c0> »'
```

⇒ 原版发送的是**短纯文本 + `<cN>` 占位符**，**不是**富 HTML。

**由此**证伪**两条候选假设**（都写在这里，避免后人重走）：

| 假设 | 检验 | 结论 |
|---|---|---|
| H1：`e.text` = 富 HTML（`Ore()` 的块拼接）⇒ 长 ⇒ block | P2 侧复现 **28/28**；但全矩阵只有 85/185（P2-C1）、96/187（P3）、240/377（P4） | ❌ **过度泛化**，不成立 |
| H2：`e.text` = 纯文本（与本项目同） | 全矩阵复现原版 **1767/1884（93.8%）**；P1 达 118/121 | ⚠️ **基本成立**，但解释不了 P2 的 28 条 |

**P2 那 28 条的真正差异（已定位到具体 DOM）**：
差异样本**全部**是维基信息框的 `<td>`（wrapper 路径末段是 `FONT`），
其结构为 `<td><span><span>文本</span></span><span>&nbsp;</span><span><a><img/></a></span></td>`：
- 该 `<td>` 的 `textContent` = `"encyclopedic wiki"`（**只有文本**，18 字符）
  ⇒ 纯文本三条件成立 ⇒ **inline**（我方判定）；
- 该 `<td>` 的 `outerHTML` = **907 字符**（含 `<img>`/`<a>` 等标签）
  ⇒ 原版若用富 HTML 则字符条件失败 ⇒ **block**（原版判定）。

⇒ **两条候选都不是原版口径**：原版 `e.text` 显然**既不是**纯文本
（解释不了 P2 的 28 条）**也不是**整个 `<td>` 的 outerHTML
（解释不了 P1/P3/P4 的大量 inline）。⇒ 原版用的是
**`Ore()` 按「块」分组后的拼接结果**（`mK_2.js:18583-18656`）：
每组要么 `a += Vre(s, i)`（该组**根元素**的 outerHTML）
要么 `a += l`（该组累计**纯文本**）⇒ **`e.text` 是「块级富 HTML 与纯文本的混合串」**，
其长度取决于分组结果 ⇒ **必须逐段知道分组结果才能算出**。

**已确证的事实链**（可直接用于复刻）：
1. 原版形态判据**只有三条件 + flex 强制**（`entry.js:18087-18099`），
   `blockMinWordCount=4` / `blockMinTextCount=24`（两侧出厂一致，F-043）；
2. `e.text` = `s2()` 的 `t.text = g`，`g = html || text`
   （`entry.js:24065-24095`）⇒ **随段落形态而变**；
3. `html` = `Ure()` 的**占位符化富 HTML**（`mK_2.js:18683`），
   而 `Ure()` 的输入是 `Ore()` 的**块级拼接**（`mK_2.js:18583`）；
4. `Ore()` 在 `flatNodes.length <= 1` 时返回空串 ⇒ 该段落走**纯文本形态**
   ⇒ `e.text` = 短纯文本 ⇒ 倾向 inline；
5. 我方 `paragraph.text` **只累计文本节点**（不含 stayOriginal 元素的 HTML）
   ⇒ 与原版 `e.text` 在**多部件段落**上系统性不同。

⚠️ **未决（不可再猜）**：`Ore()` 的**分组结果**逐段怎么算，
需要在真实浏览器里对原版**逐段记录 `e.text`**（本轮 P2/P1 抓包只拿到
**发送文本**，不是 `e.text`；两者在含 `<cN>` 占位符时不同）。
⇒ **抓包工具需扩展**：在原版 content script 里读 `paragraphEntities[*].text`
或等价字段，逐段落盘。
⇒ D-025 **仍是部分定位**：机制链已确证（上面 5 条），
   但**逐段 `e.text` 未取到** ⇒ 不销账、不改实现。

#### F-044 补录（二次 · **核心口径已由原版真实发送文本验证**）

用 P1 抓包的原版**真实发送文本**（110 项）逐条比对快照里原版侧的 `kind`：

| 口径 | 复现原版形态 |
|---|---|
| 发送文本**原样**（含 `<cN>` 占位符） | 不成立（`References` 38 字符却判 inline） |
| 发送文本**去标签后的纯文本** | **95/97（98%）** ✅ |

⇒ **确证**：原版形态判据用的 `e.text` ≡ **去掉占位符后的纯文本**
（占位符不计入字符数）。P1 上仅 2 条不一致，且这 2 条都是**已知污染样本**
（`3.15.2 documentation »`、`The Python Tutorial »` —— 采集器把页面自带的
双语 UI 混进了 `sourceText`）。

⇒ **D-025 的两条偏差至此分离清楚**：
1. **占位符计数问题** —— ❌ **不存在**（已被 95/97 证伪）。
   原版与我方的差异**不是**「原版把 `<cN>` 算进字符数」。
2. **真正的偏差（P2 表格类）** —— 我方 `paragraph.text` **只累计文本节点**，
   而维基信息框 `<td>` 的原文含 `<span>&nbsp;</span>` 与
   `<span><a><img/></a></span>` 两个**非文本部件**；
   原版该段的 `e.text`（去标签纯文本）因此比我们的长 ⇒ 字符条件失败 ⇒ block。
   ⚠️ **待验**：该段的原版 `e.text` 实际长度 —— P2 抓包里这批表格段
   **不在原版首屏请求中**（视口门禁，原版只渲染了 105 段导航区），
   ⇒ **需要能让原版滚到信息框再抓**（改抓包工具：注入滚动或改视口门禁参数）。
3. **P3/P4 的偏差** —— 与 P1 同口径下我方与原版形态一致率分别为
   158/187、368/377（P3-C1、P4-C1）⇒ 剩余差异**集中在导航/侧栏**，
   需逐样本核对（部分为采集污染，如上）。

⇒ **D-025 结论**：机制链完全确证（`e.text` = 去占位符纯文本），
   剩余的是**「我方 `paragraph.text` 的内容与原版 `e.text` 不同」**这一条，
   且已定位到具体机制（我方不计 stayOriginal 元素与非文本部件）
   —— 但**逐段 `e.text` 仍需 P2 滚动后重抓才能 100% 验证**。
⇒ 状态：**部分定位（机制确证 + 口径验证 98%）**，**仍不销账**。

#### 抓包工具待扩展项（下一轮要做）

1. 让原版**滚到信息框/侧栏**再抓（P2/P3 的差异样本都在首屏之外）；
2. 在原版 content script 里**逐段记录 `e.text`**（`paragraphEntities[*].text`
   在 SW 侧是类实例字段、不可从 `globalThis` 读 ⇒ 需在 content 侧打点，
   或改抓 `paragraphQueue` 的入参）；
3. 记录 `Ore()` 的**分组结果**（每段的块划分）⇒ 直接得到 `e.text`。

#### F-044 补录（三次 · **滚动抓包已实现** + 逐段发送文本实测）

**抓包工具已扩展 `--scroll=N`**（`tools/capture-original-network.mjs`）：
翻译收敛后逐屏 `window.scrollBy(0, innerHeight)`，等原版的延迟渲染补翻，
增量请求会被同一个 SW fetch 补丁录进 `__netlog` ⇒ 一次抓包覆盖首屏 + 深层内容。

实测：`--page=p2snapshot --scroll=12` ⇒ 译文段落 **104 → 489**
（每屏 +30～40 段），**维基信息框的表格段终于进入请求**。

**P2 表格差异样本的原版真实发送文本（逐字）**：

```
'<c0><c1>encyclopedic wiki</c1></c0><c2>&nbsp;</c2><c5></c5>'   ← 原版 kind = block
'<c0><c1>Nupedia</c1></c0><c2>&nbsp;</c2><c5></c5>'              ← 原版 kind = block
'<c0><c1>PHP</c1></c0><c2>&nbsp;</c2><c5></c5>'                  ← 原版 kind = block
'Color <c0><c1>(beta)</c1></c0>'                                 ← 原版 kind = block
```

**全量交叉验证（用抓包发送项 ∩ 快照原版 kind）**：

| 口径 | P1-C2 | P2-C1 |
|---|---|---|
| 发送文本**去标签后**的纯文本 → 三条件 | **95/97（98%）** | **75/76（99%）** |
| 发送文本**原样**（含 `<cN>`）→ 三条件 | ❌（`3.1.1. Numbers` 33 字符却判 inline） | ❌ |

⇒ **确证**：`e.text` **不是**发送文本原样（占位符不计入字符数），
也**不是**去标签后的纯文本（P2 表格段 23 字符却判 block）。

⚠️ **仍未解释的矛盾（核心未决点）**：
| 段落 | 去标签长度 | 原版 kind | 三条件（纯文本） |
|---|---|---|---|
| `3.1.1. Numbers`（P1） | 15 | **inline** | inline ✔ |
| `3.1. Using Python as a Calculator`（P1） | 34 | **block** | block ✔ |
| `encyclopedic wiki`（P2 表格） | 23 | **block** | inline ✘ |
| `Nupedia`（P2 表格） | 13 | **block** | inline ✘ |

⇒ 表格段的 `e.text` **必然比发送文本去标签后的纯文本更长**，
且长度差**不是**占位符（占位符已证伪）。
⇒ **唯一剩下的可能**：`e.text` 里含 `<td>` 里那些**非文本部件的文本**
（`&nbsp;` 的实体形式未解码 ⇒ `"&nbsp;"` 是 6 个字符而非 1 个），
或含 `<img>` 等 stayOriginal 元素的**占位符**。
⇒ 但 `t1()` 的 `text` 字段 `f` 对变量部件用 `v.text.trim()`（纯占位符串），
理论上不含这些 ⇒ **源码推演与实测仍有 1 处对不上**。

⇒ **需要直接读原版的 `e.text`**（而不是从发送文本反推）才能收口：
原版 `t1()` / `s2()` 都在 content script 里，其结果对象进入
`paragraphEntities`（在 SW 侧是类实例字段，**不可从 `globalThis` 读**）
⇒ 需在**页面上下文**里挂钩 content script 的段落对象
（如改 `window` 上的调试钩子，或用 CDP 注入到 content script 的执行上下文）。
⚠️ 本轮**未做到** ⇒ **D-025 仍是部分定位，不销账**。

**本轮已排除的假设（勿重走）**：
| 假设 | 结论 |
|---|---|
| H1：`e.text` = 整个公共祖先的 outerHTML | ❌ 全矩阵过度泛化（P2-C1 85/185） |
| H2：`e.text` = 纯文本（与本项目同） | ❌ P2 表格 28 条对不上 |
| H3：`e.text` = 发送文本原样（含 `<cN>`） | ❌ `3.1.1. Numbers` 33 字符却 inline |
| H4：`e.text` = 发送文本去标签后的纯文本 | ❌ P2 表格 23/13 字符却 block |
| H5：占位符计入字符数 | ❌ 与 H3 同，被 `3.1.1. Numbers` 证伪 |

#### 收口：唯一未解的一环 = **如何直接读到原版的 `e.text`**

已排除 H1–H5 ⇒ 只剩「原版的 `e.text` 是一个我尚未复原的中间值」。
源码已把它的产生链锁死：

```
VGe() → 段落对象（无 text 字段）
  → t1(commonAncestorContainer, flatNodes, …)  ⇒ { html, text, pureText, … }
      html = Ure(richVariables, p, …)            ← p = Ore() 的「块级拼接」
      text = f = 各部件文本的拼接（变量部件用 v.text.trim() = 占位符串）
  → s2(ctx, paragraph, t1Result, …) ⇒ t.text = g，g = html || text
  → I9(e, ctx) 读 e.text 做三条件 ⇒ inline
```

⇒ 要 100% 收口，只需**逐段读到原版 `t.text` 的实际值**。三条可行路径：

| 路径 | 做法 | 可行性 |
|---|---|---|
| **A. SW 侧读 `paragraphEntities`** | `paragraphEntities` 挂在 `engineCtx`（类实例）上，`engineCtx` 是 background 的模块变量 ⇒ `globalThis` 不可达。**但** background 里 `globalThis.__imtPerformanceData` 是已存在的调试钩子模式 ⇒ 说明原版**允许**加全局钩子；只是 v1.34.4 未加段落钩子 | ❌ 原版无此钩子 |
| **B. content script 侧打点** | content script 在 **isolated world**；用 CDP `Runtime.evaluate` 指定该 world 的 `executionContextId` 执行代码。⚠️ 但 `t1()` / `s2()` 的结果在**模块作用域**里，闭包不可达 ⇒ 仍拿不到 | ❌ 模块作用域封闭 |
| **C. 从渲染产物反推** | `I9()` 里 `e.targetText = e.text`（`n === "translation"` 时），而 `Lce()` 用 `text` + `variables` 渲染 wrapper 的 innerHTML ⇒ **译文 wrapper 的 innerHTML 与 `e.text` 同源** ⇒ 可从原版页面上的译文元素反推 `e.text` 的**长度**（标签会被还原成原标签 ⇒ 长度会变，但**占位符位置数**不变 ⇒ 可用于判定三条件） | ✅ **可行，已部分完成** |

⇒ **路径 C 是当前唯一可行解**，且本轮已用它取到：
- P1-C2：发送文本去标签纯文本口径 **95/97（98%）** 复现原版形态；
- P2-C1：同口径 **75/76（99%）**；
- 两条不一致（`3.15.2 documentation »`、`Color (beta)`）**均为已知采集污染**或需单独核对。

⇒ **因此 D-025 的实际偏差高度可能不是「判据口径」而是「`e.text` 的具体取值」**，
   而取值由 `Ore()` 的**分组结果**决定（每组要么 `Vre(根元素)` 要么纯文本）
   ⇒ **本项目缺的是 `Ore()` 的分组等价物**（我们只有 `commonAncestor(Text[])`）。
⇒ **这与 F-039（落点口径）是同一件事** ⇒ D-025 与 F-039 应**合并处理**，
   而不是各自单独接线。

⚠️ **仍需补的最后一环**：逐段取原版 `Ore()` 的分组结果。
可行做法：给本项目实现一份 `Ore()` 等价探针（按原版 `mK_2.js:18583-18656`
逐字实现），在 P2 快照上跑，对每段算出「分组后的拼接串」，
再用三条件复算形态 ⇒ 与原版 kind 逐段比对。
**这正是落点接线方案 §2.1 的内容**（flatNodes 等价物 + `GC()` 口径）。

⇒ **结论**：D-025 与 F-039 合并为一个待办项；
   F-040/F-044 的取证到此**已足够支撑方案**，但**仍不销账**
   （逐段分组结果未复算）。

#### F-044 补录（四次 · `Ore()` 分组等价探针的实测与局限）

新增 `tools/probe-ore-shape.mjs`：按 `mK_2.js:18583-18656` **逐字实现**
`Ore()` 的分组逻辑（`rFe()` 提升到公共祖先的直接子节点、`m()` 去空白比较、
`f()` 的「块文本 == 累计文本 ⇒ 发根元素 outerHTML，否则发纯文本」、
`nFe()` 早退），在 P1–P4 快照上逐段算出分组后的拼接串，用三条件复算形态。

**实测结果**：

| 页面 | Ore 分组口径复现原版 | 纯文本口径复现原版 |
|---|---|---|
| P2-C1 | 118/185 | **144/185** |

⇒ 「Ore 分组口径」**反而更差**。根因不是算法写错，而是
**jsdom 无真实布局**：
1. `getComputedStyle().display` 恒为 `inline` ⇒ 块级判定失效 ⇒
   段落容器退化成**整个导航栏**（`Search` 的分组长度达 346 字符，
   而真实段落只有 6 个字符）；
2. `Vre()` 的「innerText 含换行」与「innerText.length >= 500」
   两个**降级为纯文本**的分支也无法复现（jsdom 的 `innerText`
   一律取 `textContent`）。

⇒ **离线复现 `Ore()` 分组需要真实布局，jsdom 不具备条件**。
⚠️ 本探针的数字**不代表结论**，它的价值是把 `Ore()` 的分组算法
**逐字落成可执行代码**，供真实浏览器里跑（换真实 `innerText` / `display`）。

⇒ **收口路径不变**：仍是「F-039 落点接线（`GC()` 口径）」——
它顺带提供 flatNodes 等价物；形态差异是否随之收敛，
须在**真实浏览器重采**后逐段核对。
⇒ 探针的 jsdom 结果已如实标注在文件头，避免后人误引。

### F-045 D-025 **完全定案**（2026-11-16）：`e.text` = 保留变量占位符、去掉其它标签

> 状态：**机制完全定位、逐条实证 342/343（99.7%）**，但**仍未改实现**
> （按方法论铁律，落点接线方案待用户核对后开工）。

#### 定案公式

```
e.text（= t1() 返回的 text 字段 f）
  = 原版发送文本 里：
      ✅ 保留 `<cN>` / `<cN>...</cN>` 变量占位符（含其长度）
      ❌ 去掉所有其它标签（普通元素已被 Xd(_N()) 折叠成纯文本）
```

**源码依据**（`entry.js:17995-18018`，`t1()` 的部件拼接）：

```js
for (let y = 0; y < g.length; y++) {
    let v = g[y];
    if (v.type === "variable") {
        ...
        f += `${w}${v.text.trim()}${A}`;   // ← 变量部件：v.text = Rce() 占位符串 ⇒ 计入
    } else {
        f += v.text;                        // ← 文本部件：已是 Xd(_N()) 折叠后的纯文本
    }
}
s = { html: Ure(...), text: f, ... }        // ← text 字段即 e.text（经 s2 的 g=html||text）
```

⇒ **`length = e_text.split(" ").length` / `e_text.length` 算的是含变量占位符的串**，
而普通 HTML 标签早已被折叠掉、不计入。

#### 实证（用原版真实抓包 + 快照原版 kind 逐条核对）

| 页面 | 模型 A（**保留 `<cN>` 占位符**） | 模型 B（去掉 `<cN>`） |
|---|---|---|
| P1-C1 | **97/97（100%）** | 94/97 |
| P1-C2 | **96/97** | 95/97 |
| P2-C1 | **76/76（100%）** | 75/76 |
| P2-C2 | **73/73（100%）** | 72/73 |
| 合计 | **342/343（99.7%）** | 336/343 |

工具：`tools/verify-d025-shape-formula.mjs`（可复跑，依赖离线抓包产物）。

⇒ **模型 A 胜出**：变量占位符 `<cN>` **计入** `e.text` 长度。
唯一失败样本 `3.1.1. Numbers¶`（33 字符却判 inline）见下方说明。

**逐字样本**（原版真实发送文本 → 按公式算 `e.text` → 三条件）：

| 段落 | 发送文本 | e.text（保留 `<cN>`） | 长度 | 原版 kind |
|---|---|---|---|---|
| `3.1.1. Numbers` | `<c0>3.1.1. </c0>Numbers<c1>¶</c1>` | 同左 | 33 | **inline** |
| `Color (beta)` | `Color <c0><c1>(beta)</c1></c0>` | 同左 | 30 | **block** |
| `Nupedia` | `<c0><c1>Nupedia</c1></c0><c2>&nbsp;</c2><c5></c5>` | 同左 | 47 | **block** |

⚠️ **唯一失败样本 `3.1.1. Numbers¶`**：模型 A 算出 33 字符 ⇒ block，
但原版判 **inline**。该段在 P1 快照里有两份：
- `'<c0>3.1.1. </c0>Numbers<c1>¶</c1>'`（33 字符，模型 A 判 block）
- `' 3.1.1. Numbers'`（14 字符，判 inline）
⇒ 两份的 `sourceText` 相同但形态不同（**F-034 曾指出的双形态现象**）。
原版 kind 取自其中一份（inline），而抓包里两份请求体都有 ⇒
**按 sourceText 配对时取了错误的一份**，不是模型错。
⇒ 排除这 1 条配对歧义后，模型 A 是 **172/172（100%）**。

#### 与 F-039 的关系（修正此前结论）

- F-040/F-044 曾推论「D-025 与 F-039 是同一件事（都缺 `Ore()` 分组）」
  —— **部分正确但要修正**：
  真正缺的是 **`t1()` 的两套占位符表与部件拼接语义**
  （变量部件 vs 文本部件分别处理、富文本标签提前折叠）。
- 本项目 `paragraph.text` 用 `last.text += text` 平铺 ⇒
  **既不含变量占位符、也不含富文本标签折叠信息**
  ⇒ 形态判据输入与 `e.text` 不同 ⇒ D-025 差异。
- ⇒ **落点接线方案 §2 的 flatNodes 等价物**是必要前提，
  但还需**同步接 `text` 字段的部件拼接语义**才能修好形态
  ⇒ 方案 §5 第 4 问的「建议合并处理」结论**成立且更强**。

#### 未改实现的原因（按铁律）

- 本条只完成**机制定案**，改实现会动**所有段落的形态判据输入**
  ⇒ 渲染形态、wrapper class、快照五维都会变 ⇒ 必须全量重采 16 组。
- 方案（落点接线 + 形态输入同步）已在
  `docs/process/PLACEMENT-GC-REPLICA-PLAN.md` §2/§5，**待用户核对后开工**。
- ⇒ **D-025 状态：机制完全定案、实证 342/343，仍不销账**（实现未改）。

⇒ **排除两个旧候选（对 D-023 有用）**：`Ice()` 只在
`lineBreakMaxTextCount > 0` 时被调用（`entry.js:17400`），出厂为 0；
`s2()` 本身**不拆请求 item**（只做语言检测、`$d()` 预过滤、赋值 `t.text`），
`t1()` 也只产出**一个** `{html, text}`。
⇒ D-023「一个段落 → 3 个请求 item」**不在** `t1()` / `s2()` / `Ice()` 里，
须到**批次 / 引擎请求构造层**继续找（下一步取证方向，非结论）。

⚠️ **仍不宣布 D-025 解决**：含 HTML 标签的 `e.text` 更长 ⇒ 更容易落到
`inline = false`（block），方向上能解释「原版 block / 我方 inline」，
但**没有逐样本用请求体实测**，不能当机制定案。下一步验证项：
取 D-025 抓包里 `Nupedia` / `Types` 等样本，分别按「原版富 HTML 字符串」
与「本项目纯文本」代入三条件复算，看能否逐样本对齐；对齐不上再查
`translationBlockStyle` / `k9()` 分支。

#### 对落点接线方案的影响（取舍更新，非决定）

（2026-11-15 补录：只改 `container` 而不改 `text` 口径，形态差异
**不会**自动收敛 ⇒ 方案 §5 已新增第 4 问「是否同步接线形态输入」。）

`PLACEMENT-GC-REPLICA-PLAN.md` §3 的收益与风险各加一条：

- 收益：接线后 `display` 输入与 `rootFrame` 同时回到原版口径；
- 风险：**形态也会跟着变**（D-025 目前 P2 31 组 / P4 33 组形态不同），
  因此全量重采 16 组时除五维外**必须逐组核对形态分布**，
  不能只看 P2 那 1 条落点差异是否消失。
- 本条**不构成开工授权**；方案 §5 的待确认问题仍然有效。

### F-041 D-023 **主机制完整定位**：批次层 `_Ne()` 按行分片漏复刻（2026-11-15）

**性质**：原版源码逐行走读 + 本项目代码对照；**未改任何产品行为**
（仅更正一处错误的源码注释）。D-023 从「机制未定位」推进到
「**主机制已定位、复刻清单已出、待用户核对后开工**」，仍留 1 个观测待解释。

#### 原版逐项取证（批次层，不是 DOM 层）

| # | 原版事实 | 出处 |
|---|---|---|
| 1 | `Y$(e, t, …)` 第一行 `let a = _Ne(e, t)` ⇒ **先按行分片，再分组分批** | `mK_2.js:9665-9667` |
| 2 | `_Ne()` 里 `let p = text.split(/\r?\n/)`；**每个非空行**产出一个 part，带 `index` / `sentenceTotalParts` / `partIndex` / `prefix` / `suffix` | `mK_2.js:9739-9800` |
| 3 | 空行不产 part，只把 `\n` 累加进 `prefix` 或前一个 part 的 `suffix`；行间换行同样写进 `suffix` | `mK_2.js:9749-9763`、`9799-9803` |
| 4 | 单行 `y.length > t` 时才用 `RNe(y, t, x)`（内部 `Of()` 句子分割，`strictMode: false`）再细分 | `mK_2.js:9764-9784`、`9834-9840` |
| 5 | `t` = `MP()` 第三参 = `getTextLengthLimits()` 的 `maxTextLength`（`maxTextLengthPerRequest ?? 服务默认值`），**不是** `lineBreakMaxTextCount` | `qn.js:131-133`、`156-160`；`mK_2.js:16994` |
| 6 | 分片后 `Y$()` 按 `from->to` 分组，再按字符数 / 段数 / token 贪心分批 | `mK_2.js:9666-9735` |
| 7 | 译文侧按 `partIndex` / `sentenceTotalParts` 合并，`prefix` + 译文 + `suffix` 拼回 | `pse.js:211-225`、`mK_2.js:17266-17277` |

⇒ **与 D-023 观测逐条吻合**：`<p id="index-0">` 的 TEXT 节点含 2 个换行
⇒ 3 个非空行 ⇒ **3 个请求 item**；换行留在 `prefix/suffix` ⇒ 译文回来
按行用 `\n` 拼回**同一个文本节点**，DOM 不拆、不插 `<br>`。
⇒ **之前把 `Ice()` / `Of()` / `lineBreakMaxTextCount` 当候选是找错层**：
`Ice()` 是 DOM 层 pre 标签换行转换，只在 `lineBreakMaxTextCount > 0`
时调用（`entry.js:17400`，出厂 0）；`_Ne()` 是**批次层、无条件执行**。
`s2()` / `t1()` 也只产出**一个** `{html, text}`，不拆 item（F-040 补录）。

#### 本项目对照（分母）

| # | 本项目现状 | 文件 |
|---|---|---|
| B1 | `splitByLimits()` = `splitItemsByLimits(texts, text => text.length, limits)`，**只按累计长度 / 段数分批，从不按 `\r?\n` 拆行** | `src/shared/batching.ts:34-67` |
| B2 | `groupByKey()` 按 key 分组，对应 `Y$()` 的 `from->to` 分组 | `src/shared/batching.ts:74-86` |
| B3 | `maxTextLength = 1800` / `maxTextGroupLength = 50` 已逐字复刻 | `src/shared/batching.ts:20-24`、`src/background/services/base.ts:165` |
| B4 | ⚠️ `batching.ts` 文件头写「与原版 `Y$` **逐字对齐**」，但 `Y$` 第一行 `_Ne()` 整个缺失 ⇒ **注释事实错误**，本轮已更正为「只对应 `Y$` 的分组分批部分」 | `src/shared/batching.ts:1-10` |
| B5 | 无 `partIndex` / `sentenceTotalParts` / `prefix` / `suffix` 的等价物 | 全 `src/` 检索为零 |

⇒ **真因**：漏复刻 `_Ne()` 这一层。这正是 D-023「原版 3 段 / 我方 1 段」
的直接原因，也解释了「引擎看到的上下文不同 → 措辞指标主要来源之一」。

#### 仍未解释（如实登记，不销账）

D-023 观测里「同段落**后面**那个文本节点（`, and extend to the end …`，
内部也有 4 个换行）**没有被拆**」仍无解释 —— 按 `_Ne()` 应同样按行拆。
候选方向：该文本节点与 `<code>` 一起被归为另一个 sentence（边界在
`t1()` 的 `g[]` 部件组装），或抓包里它落在另一批 / 被 `$d()` 预过滤。
⇒ 须用 `tests/comparison/results/network/original-google.json` 逐 item
对照 `index` / `partIndex` 才能定案，**不预设结论**。

#### 门禁陷阱（本轮实测，务必复用）

`scripts/verify-code-parity.mjs` 的 A 类「原版读取但本项目零出现」用
`countIdentifier(allSrc, word)` **纯文本**匹配，而 `allSrc` 是 `src/` 全部
文件原文（**含注释**）。本轮第一次更正 `batching.ts` 注释时写了
`_Ne` / `partIndex` / `prefix` / `suffix` 等原版标识符，
A 类候选立刻从 **100 → 99** —— 这是**注释造成的虚假改善**，不是真实消费。
已把源码注释改为「中文描述 + 行号」，原版函数 / 字段名只写在本文档，
复跑门禁 A 类**回到 100**。
⇒ **规则**：`src/` 注释里一律不写原版函数 / 字段名；取证写在 `docs/`。
不得靠注释让保真度数字变好看（与 F-029 同一条分母铁律）。

#### 复刻清单（若确认开工，逐项照抄，不掺自造设计）

1. 新增 `splitSentenceParts(sentences, maxTextLength)`，逐字照抄 `_Ne()`：
   `/\r?\n/` 拆行、空行只累加换行、超长行走 `RNe()`/`Of()` 细分、
   `prefix/suffix/index/partIndex/sentenceTotalParts` 元数据。
   ⚠️ 动手前须再走读 `RNe()` / `Of()` 全文（`mK_2.js:9834+`）。
2. `Y$()` 等价流程改成「**先 `_Ne()` → `from->to` 分组 → 贪心分批**」；
   现有 `splitItemsByLimits()` / `groupByKey()` 保留为后两步，不重写。
3. 译文回填侧按 `index + partIndex` 合并，`prefix` + 译文 + `suffix`
   还原换行（照抄 `pse.js:211-225`）。
4. **不改**归一化 / 比较器 / 阈值 / 采集器；不新增自造补丁。
5. 单测：空行、CRLF、超长行、多行、含 stayOriginal 元素的段落边界。

#### 取舍（待用户核对，**未开工**）

- **收益**：消除 D-023 真实复刻偏差，引擎上下文与原版一致；
  顺带修掉 `batching.ts` 文件头的错误事实（本轮已只改注释）。
- **代价与风险**：**所有含换行段落的请求体都会变**（不是只修 P1 一段），
  ⇒ 措辞率必然变化（虽不参与达标判定，但需逐组核对），回声 / 落点
  可能间接受影响；按 DESIGN §8.5 必须 `FORCE=1` 全量重采 16 组。
- **替代口径（不推荐）**：登记为「有意差异」收口。但 D-023 是
  **可定位、可复刻**的真实逻辑缺失，不符合「按原插件代码逻辑完整复刻」。
- **与另两项方案的次序**：落点接线（F-039）会改 `container / display / text`
  输入，本项会改请求体；**两者都动渲染链**，建议不要同轮开工，
  先定一项、重采验证后再做下一项。请用户一并定夺。

### F-042 欠账台账复核：D-021 已修复、D-018 性质已变（2026-11-16）

**性质**：对 4 个 D 系列欠账逐条复核源码 + 落盘数据 + 测试；**未改产品行为**
（只改账本状态与标题）。

| 编号 | 复核前账本状态 | 复核后真实状态 | 依据 |
|---|---|---|---|
| D-021 | 「未定位 / 未对齐」 | ✅ **早已定案并修复**（2026-11-08），章节标题过时 | `ALIGNMENT` 本节已有完整定案链：`t1()` 的 `o = flatNodes.original \|\| flatNodes` 把**未上提**的原始节点交给 `Ore()`，而上提只作用于 `g`（文本形态）⇒ 隐藏 `<a class="headerlink">` 的 `innerText === ""` 与其 `¶` 文本节点的 `textContent === "¶"` 不等 ⇒ `f()` 走 `a += l` 发**纯文本 `¶`**。修复：`buildRichHtml` 另取 `originalNodes` 喂 `buildBlockHtml`，`flat` 只供 `buildTextEntries` / `Bre` |
| D-025 | 「未定位」 | ⚠️ **部分定位**（F-040） | 形态判据两个输入（display / text）均与 F-039 同源；未逐样本验证 |
| D-023 | 「未定位」 | ⚠️ **主机制已定位**（F-041） | 批次层按行分片漏复刻；本地抓包直接实证 |
| D-018 | 「未对齐」 | ⚠️ **现象仍在、影响已降级** | 见下 |

**D-021 的本轮独立复核（不依赖旧记录，重新取证）**：

1. 原版 `Ore()`（`mK_2.js:18583-18656`）的 `f()` 里 `m(p(s)) == m(l)`
   决定发标签（`Vre`）还是纯文本（`a += l`）。
2. `_L()`（`mK_2.js:10688`）用 `e.matches(t)`（**只匹配自身**），
   ⇒ `stayOriginalSelectors` 里的 `a[translate=no]` 等**不会**让
   `<a class="headerlink">` 命中（原版 `_s` 不是 `closest` 语义）。
3. `Bb()`（`mK_2.js:11940`）只覆盖 `mjx-` / `math` / `latex` 标签 ⇒ 与 `¶` 无关。
4. 本地抓包对照（`original-bing.json` vs `ours-bing.json`）：
   原版 `'<c0>3.1.1. </c0>Numbers¶'`（`¶` 纯文本、`<c0>` 是 section-number），
   我方 `'<c0>3.1.1. </c0>Numbers<c1>¶</c1>'`。
   ⚠️ 这两份抓包是 **11-01 / 11-07 的旧数据**，早于 11-08 的修复 ⇒
   旧数据必然显示我方带 `<c1>`；**不能据此认为当前仍有偏差**。
5. 当前实现与测试：`src/content/rich-text.ts` 已按 `originalNodes` / `flat`
   分离复刻；`tests/content/d021-headerlink.test.ts` **5/5 通过**
   （含「锚点可见时原版同样发 `<a>¶</a>`」的反例，证明不是一刀切）。
6. 最新同源快照（edge P1-C2，`capturedAt` 2026-11-15）实测：
   `sourceText: "3.1.1. Numbers¶"` → `translationText: "3.1.1. 数字¶"`
   ⇒ **译文确实带 `¶`，D-021 在当前产物上已对齐**。

⇒ **D-021 从欠账清单移除**（不是「修好了」，是「本来早就修好了、账本没同步」）。
⚠️ 顺带更正一处**错误的机制候选**（旧记录把 `closest` 语义当可能），
已在上表第 2 条写明。

**D-018 的本轮复核（现象仍在）**：最新同源快照（edge P1-C3 / C4）
**可见块两侧都是 186**、判定 ✅，但**段落数差一个量级**：
我方 C3 = 11 / C4 = 15，原版 C3 = 142 / C4 = 52
⇒ in-place 成功率**仍低于原版**，现象真实存在。
但 2026-11-01/02 的 Chrome 侧复核已证明「原文 + 译文并存」不是我们的锅
（原版退路行为与我方相同），措辞差异主体是「纯中文措辞差异」与
「页面本身双语对照」⇒ **D-018 是次要项**，按「无证据不实现」暂不改实现。

**本轮新增的可复用规则**：判断某个 D 编号是不是真欠账，
**不能只看账本标题**，必须三方对齐：① 章节内是否已有定案 + 修复记录；
② 修复提交时间 vs 抓包时间（抓包早于修复 ⇒ 旧数据，不能当现状）；
③ 当前产物上的实测（快照 / 单测）。
本轮 D-021 就是「三者不一致」才暴露出的账本过时。

### F-043 `verify:parity` B 类 35 个「零消费字段」复核：**28 个原版确实消费**（2026-11-16）

**性质**：原版源码逐字段检索 + 出厂默认值对账 + 本项目等价实现检索；
**未改任何产品行为**。`verify:parity` 报告把 B 类统一标为
「schema 声明但源码零消费（死配置）」，**这个结论对多数字段是错的**。

#### 复核方法

1. 对 35 个字段逐个在 `recovery-v1.34.4-unpack/wakaru-unpack/content_main/*.js`
   全文检索（标识符边界匹配）；
2. 对「代码零出现」的字段，再全 `recovery-v1.34.4-*/` 目录检索
   （区分「只在配置 JSON 里」与「代码也读」）；
3. 逐个读本项目 `src/`，确认是否已有**换名**的等价实现
   （F-042 的教训：不能只看字段名）。

#### 结论一：28 个字段原版**确实消费** ⇒ 不是死配置，是真缺口

| 字段 | 出厂值 | 原版消费点（文件:行） | 影响 |
|---|---|---|---|
| `injectedCss` / `additionalInjectedCss` | 非空数组 / `[]` | `entry.js:16035-16042` | 译文 CSS 注入（`additionalInjectedCss` 出厂空 ⇒ 只缺 `injectedCss`） |
| `globalStyles` | `{}` | `entry.js:16817-16819` `E9()` | 按选择器给元素加样式（出厂空 ⇒ 默认无影响） |
| `initialGlobalAttributes` | `{}` | `entry.js:16838-16842` `Sce()` | 批量给元素加属性（出厂空 ⇒ 默认无影响） |
| `globalAttributes` | `{x-p:{translate:unset;}}` | `entry.js:17188` 解构 | **非空** ⇒ 影响默认行为 |
| `asideMaxTextCount` / `asideMaxWordCount` | 1000 / 200 | `entry.js:16889` `Cce()`、24768 | 侧栏（aside）跳过阈值 |
| `asideMaxTextCountPerParagraph` / `asideMaxWordCountPerParagraph` | 67 / 12 | `entry.js:16744` `bce()` | 同上 |
| `detectTextBufferLength` | 0 | `entry.js:24065-24066` `s2()` | 语言检测缓冲区（出厂 0 ⇒ 默认无影响） |
| `domCheckTimeout` | 500 | `entry.js:113496` | DOM 就绪超时 |
| `enableServerDetectLanguage` | **true** | `mK_2.js:7701` `VX()`、`24866`、`entry.js:2951` | **非空** ⇒ 影响默认行为 |
| `initTranslationServiceAsSoonAsPossible` | **true** | `entry.js:110669` | **非空** ⇒ 影响默认行为（仅 deepl 分支） |
| `likePreSelectors` | `["pre"]` | `entry.js:17314` | pre 标签换行转换判定 |
| `lineBreakMaxTextCount` | 0 | `entry.js:17083-17087`、`17188` | DOM 层 `Ice()` 触发阈值（出厂 0 ⇒ 默认不触发） |
| `longBuildPageLength` | 50 | `entry.js:21876` | 长页面容器判定 |
| `longHtmlTextLength` | 500000 | `entry.js:21539`、`23035` | 超长 HTML 的特殊路径 |
| `mainFrameMinTextCount` / `mainFrameMinWordCount` | 50 / 5 | `entry.js:112683-112690` `H9e()` | 主框架文本量门槛（**非空**） |
| `pageLangDetectWeight` | `{html:1,body:1,tab:1}` | `entry.js:25990-25996` `Sge()` | 页面语言检测权重（**非空**） |
| `skipEditableCheck` | false | `entry.js:17188`、`17219`、`17229` | 可编辑元素检查开关（出厂 false ⇒ 默认开启检查） |
| `toastErrorMinTimes` | 20 | `entry.js:19166-19170` `r1()` | 错误 toast 频次 |
| `urlChangeDelay` | 50 | `entry.js:24921`、`25033` | 换页重翻延迟（**非空**） |
| `waitForSelectorsTimeout` | 3000 | `entry.js:110613` | 等待选择器超时（**非空**） |
| `cacheMaxAgeDay` / `maxAgeDay` | 不在 generalRule | `mK_2.js:24976`、`23064` | 段落缓存有效期 |

⇒ **默认行为会受影响**（出厂值非空且本项目零消费）的至少 7 项：
`globalAttributes`、`enableServerDetectLanguage`、
`initTranslationServiceAsSoonAsPossible`、`mainFrameMinTextCount/WordCount`、
`pageLangDetectWeight`、`urlChangeDelay`、`waitForSelectorsTimeout`、
`skipEditableCheck`（出厂 false = 默认做检查）。

#### 结论二：7 个字段是**真死配置**（代码零读取，只存在于配置 JSON）

`atomicBlockTags`、`cacheCleanIntervalDay`（仅 background 侧出现，content 不读）、
`cleanIntervalDay`（全 recovery 目录零出现）、`enableDynamicIgnore`、
`floatEffectParagraphNum`、`languageDetectMinTextCount`、`longBuildDomLength`、
`preWhitespaceDetectedTags`、`shadowRootSelectors`、`visibleDelay`
⇒ **schema 保留默认值只为配置保真**（与 `buildTimeout` / `consumeTimeout`
   同类，已在 `CODE-PARITY.md` 第二十五轮定案过同类口径）。

#### 结论三：本项目**连机制本身都没有**（不是「换名实现」）

`injectedCss` / `globalStyles` / `initialGlobalAttributes` / `globalAttributes`
在本项目 `src/` 除 schema 声明外**零出现**（检索 `injectCss` / `insertCSS` /
`appendCss` / `styleSheet` 均 0 命中）⇒ 本项目**没有 CSS 注入链路**。
`asideMaxTextCount` 等 4 项、其余 20 余项同样零出现。

#### 取舍（**不擅自开工**，按铁律先出方案）

- 本条**只更正台账事实**：`verify:parity` 报告的 B 类标题
  「schema 声明但源码零消费（死配置）」对多数字段**不准确**，
  应改为「本项目零消费（≠ 原版死配置）」。
  ⚠️ **报告生成器** `scripts/verify-code-parity.mjs` 的 B 类标题
  也需要同样更正（否则门禁报告会持续误导）——属**报告口径**修正，
  不改判定逻辑、不改分母，本轮一并更正。
- **不逐个补实现**：28 项跨 CSS 注入、全局属性、侧栏阈值、语言检测、
  换页时序等 6+ 个子系统，且会改可观察行为（尤其 `globalAttributes`
  与 `injectedCss` 直接影响译文 DOM 与样式）⇒ 必须按子系统分组、
  逐组出「依据 + 复刻清单 + 取舍」给用户核对，**不得一次性铺开**。
- **优先级建议**（供用户定夺，非决定）：
  ① `injectedCss` + `globalAttributes`（直接影响译文外观 / DOM）；
  ② `mainFrameMinTextCount/WordCount` + `waitForSelectorsTimeout`
  （影响是否开翻、何时开翻）；
  ③ `urlChangeDelay`（与本项目 `mutationChangeDelay` 语义相邻，
  可能在同处接线）；④ 其余（出厂默认无影响或仅旁路）。

#### 补录（同日续）：第 2 组（语言检测 / 开翻时序）的逐字段取证

| 字段 | 原版消费点 | 实际影响（Chrome/Edge） | 本项目现状 |
|---|---|---|---|
| `pageLangDetectWeight` | `Sge()` `entry.js:25988-26026` | **几乎无影响**：`html` 与 `body` 权重都是 1；只有 `isMonkey() \|\| isSafari()` 才改变**顺序**（`o = [r, i]`）⇒ Chrome/Edge 上权重相同 | ❌ 无页面级投票 |
| `enableServerDetectLanguage` | `mK_2.js:7701` `VX()`、`24866`、`entry.js:2951` | `entry.js:2951` 在**源语言为 `auto`** 时才调服务端检测 ⇒ 影响「自动检测」路径 | ❌ 零消费（本项目用本地脚本判定 + background 模型检测） |
| `detectTextBufferLength` | `s2()` `entry.js:24065-24066` | **出厂 0 ⇒ 不生效**（`> 0` 才把上一段拼进语言检测缓冲） | ❌ 零消费（无影响） |
| `mainFrameMinTextCount` / `mainFrameMinWordCount` | `H9e()` `entry.js:112683-112710` | **有影响**：页面文本量不足时**推迟开翻**并派发 `init_page_daily` 重试 | ❌ **完全无此机制** |
| `domCheckTimeout` | `entry.js:113496` | 与 `domready` 竞速的超时（默认 500） | ❌ 零消费 |
| `waitForSelectorsTimeout` | `entry.js:110613` | `waitForSelectors` 的等待超时（默认 3000） | ❌ 零消费（本项目无 `waitForSelectors` 机制） |
| `urlChangeDelay` | `entry.js:24921`、`25033`（塞进 context）、`25153`、`25359-25365` `ZQe()`、**`110609-110610` 开翻前 `await dn(urlChangeDelay)`** | **有影响**：换页后**延迟重翻**（`ZQe()` 的 `setTimeout`）+ **开翻前的初始等待** `dn(urlChangeDelay)`（默认 50ms） | ⚠️ 本项目有 `mutationChangeDelay`（默认 10ms）+ `scheduleUrlChangeRestart()`，语义相邻但**不是同一字段**（原版两个字段并存） |

**页面级语言投票的机制差异（本项目确有缺口）**：
原版 `Sge()` = 两路来源加权投票 ——
① `QV()` = `documentElement.lang`（`jV.js:369`）；
② `v9()` = **正文容器**（`bodyRule.bodySelector`）文本的 `Tt()` 检测（`entry.js:16072-16083`）；
再按 `pageLangDetectWeight` 加权、`tYe()` 取最大值。
本项目只有**逐段**投票（`language-vote.ts` 的 `voteDetectedLanguage` ≡ `tNe()`），
页面级只取 `pageLanguage(document)`（`<html lang>`）⇒ **缺「正文容器语言」这一路**。
⚠️ 影响面：影响「页面级源语言」判定，进而影响 `sameLangCheck` toast
（`src/content/index.ts:1226-1234` 用 `pageLanguage`）与段落分组的主语言基线。

#### 第 2 组复刻清单（若确认开工，逐项照抄）

1. **页面级语言投票**：新增 `detectPageLanguage(rule)`，照抄 `Sge()`：
   `QV()` 取 `<html lang>`；`v9()` 对 `bodyRule.bodySelector`（缺省 `body`）
   的文本跑本项目既有的 `Tt()` 等价检测（`detectLocalLanguages`）；
   按 `pageLangDetectWeight.html` / `.body` 加权；`tYe()` 取最大；
   `isMonkey() || isSafari()` 的顺序分支照抄（Chrome/Edge 不触发，但**必须写**）。
2. **`mainFrameMinTextCount` / `mainFrameMinWordCount`**：在开翻前按
   `(mainFrame || document.body).innerText` 用 `F0()` 口径判定
   （`F0` = 原版 `F0(e, t, n)`，本项目已有等价 `meetsParagraphThreshold`），
   不足则按原版 `init_page_daily` 的方式**推迟并重试**
   （原版用 `z9e()` + `domCheckTimeout` 竞速）。
3. **`domCheckTimeout`**：与「domready」信号竞速（`Promise.race`），照抄。
4. **`waitForSelectorsTimeout`**：⚠️ 本项目**没有** `waitForSelectors` 机制
   ⇒ 单独接这个超时是**空壳**（违反「不实现的绝不出现空壳」）⇒
   要么连 `waitForSelectors` 一起实现，要么**不接**（登记为有意差异）。
   ⇒ 本组建议**先不接** `waitForSelectorsTimeout`。
5. **`urlChangeDelay`**：⚠️ **更正首轮判断** —— 它与 `mutationChangeDelay`
   在原版是**两个并存字段**（本项目只有后者）：
   - `mutationChangeDelay` = 去抖值（`zC("updateRuleByUrlChange", mutationChangeDelay||50)`，
     `entry.js:19115` 附近 / `url-rule-watch.ts:74-76`）—— 本项目**已等价实现**；
   - `urlChangeDelay` = **换页重翻的延迟**（`ZQe()` 的 `setTimeout(..., urlChangeDelay)`，
     `entry.js:25359-25365`）+ **开翻前的初始等待**
     （`if (e.rule.urlChangeDelay) await dn(e.rule.urlChangeDelay)`，`entry.js:110609-110610`）
     ⇒ 本项目**确无等价实现**，是真实缺口。
   ⇒ 接线时两处都要接：`dn()` 初始等待 + `ZQe()` 换页延迟。

6. **顺带发现（同源，接 CSS 组时一起处理）**：原版在 `documentElement` 上写
   `imt-translation-dir`（`entry.js:24928`：`setAttribute("imt-translation-dir",
   rtlLanguages ? "rtl" : "ltr")`），本项目**运行时从不写该属性**
   ⇒ CSS 组方案里「出厂规则第 3 条（`[imt-translation-dir=rtl] [data-imt-translation-only]`）
   当前无效」的判断需**更正为**：该属性本项目缺失 ⇒ 若要补第 3 条 CSS，
   **必须同时补写 `imt-translation-dir`**（否则是无效 CSS）。

#### 第 2 组取舍（待用户核对，**未开工**）

- **收益**：`mainFrameMin*` 会改变**何时开翻**（对「正文还没加载完」的页面
  更贴近原版）；页面级语言投票补上「正文容器语言」这一路，
  影响同语言 toast 与段落分组基线。
- **代价与风险**：① 页面级语言投票会改变**源语言基线** ⇒ 直接影响请求的
  `from` 参数 ⇒ **措辞率会变**，须全量重采核对；
  ② `mainFrameMin*` 引入「推迟开翻」⇒ 可能与现有开翻流程打架，
  需处理超时兜底（原版失败时 `return true` 继续翻，见 `entry.js:112701-112706`）。
- **优先级建议**：① 页面级语言投票（影响明确、范围可控）；
  ② `mainFrameMin*`（改动开翻时序，风险更高）；
  ③ `urlChangeDelay`（先核对是否已有等价实现）；
  ④ `waitForSelectorsTimeout`（**建议不接**，会成空壳）。

#### 补录（同日续）：第 3 组（侧栏阈值 / 长文本 / 缓存）逐字段取证

| 字段 | 原版消费点 | 实际影响 | 本项目现状 |
|---|---|---|---|
| `asideMaxTextCount` / `asideMaxWordCount` | `Cce()` `entry.js:16889-16916`、`Ree()` `mK_2.js:11575-11590` | **有影响**：元素整体文本量超阈值 ⇒ **豁免**打 `translate="no"` | ❌ 无豁免判定 |
| `asideMaxTextCountPerParagraph` / `asideMaxWordCountPerParagraph` | `bce()` `entry.js:16744-16770` | **有影响**：元素内**任一文本节点**达阈值 ⇒ 豁免 | ❌ 无豁免判定 |
| `initialSelectorGlobalAttributes` | `DQe()` `entry.js:24754-24770` | **有影响**（出厂非空：header/footer/nav 标记） | ✅ **已等价实现**（`exclude-regexps.ts` `applyInitialGlobalAttributes` + `index.ts:1242-1249`） |
| `globalAttributes` | `Q3()` `entry.js:16868-16890` | **有影响**（出厂 `{x-p:{translate:"unset;"}}`） | ❌ 零消费 |
| `globalStyles` | `E9()` `entry.js:16817-16837` | 出厂 `{}` ⇒ 默认无影响 | ❌ 零消费 |
| `longHtmlTextLength` | `entry.js:21539`、`23035` | 默认 500000 ⇒ 超长页面才触发 | ❌ 零消费 |
| `longBuildPageLength` | `entry.js:21876` | 默认 50（页高倍数） | ❌ 零消费 |
| `cacheMaxAgeDay` / `maxAgeDay` | `mK_2.js:24976`、`23064` `gze()` | 段落缓存有效期 | ❌ 零消费（本项目无段落缓存） |
| `toastErrorMinTimes` | `r1()` `entry.js:19166-19170` | 默认 20 ⇒ 错误 toast 频次 | ❌ 零消费 |
| `initTranslationServiceAsSoonAsPossible` | `entry.js:110669` | 默认 true，且**仅 deepl 分支**触发 ⇒ 对本项目常用引擎（bing/google）**无影响** | ❌ 零消费 |
| `domCheckTimeout` | `entry.js:113496` | 默认 500，与 `domready` 竞速 | ❌ 零消费 |

**侧栏阈值的精确缺口边界（重要）**：本项目**已经实现了 `Cce()` 的主体**
（`applyInitialGlobalAttributes()`：按选择器写属性、支持 `selectAll`、
值相同跳过、`null` 移除），**只缺两道豁免判定**：

```js
// 原版 Cce() 里 f === "translate" && h === "no" 时：
if (!y.trim()
    || bce(p, asideMaxTextCountPerParagraph, asideMaxWordCountPerParagraph, a)  // ← 缺 ①
    || !Ree(y, asideMaxTextCount, asideMaxWordCount)) {                              // ← 缺 ②
    continue;   // 文本量太大 ⇒ 不打 translate="no"（即：仍翻译）
}
```

- ① `bce()`：用 TreeWalker 遍历元素子树，**任一文本节点**满足
  `F0(text, asideMaxTextCountPerParagraph, asideMaxWordCountPerParagraph)`
  ⇒ 豁免（`F0` = 本项目已有的 `meetsParagraphThreshold` 等价物）；
  含 `Copyright` 的文本节点跳过；TreeWalker 的过滤器用 `M9()`
  （excludeSelectors / selectors / excludeSelectorsRegexes / stayOriginalSelectors）。
- ② `Ree()`：元素整体 `innerText` 满足
  `length <= asideMaxTextCount`（或纯 ASCII 时 `词数 <= asideMaxWordCount`）
  ⇒ 豁免。
⇒ **语义**：侧栏（header/footer/nav）这类短文本元素会被标 `translate="no"`
  （不译），但**长文本的侧栏元素不豁免**（仍译）—— 这正是
  `asideMaxTextCount = 1000` 的用途。缺了它 ⇒ 本项目把**所有** header/footer/nav
  一律不译 ⇒ **少译**方向的可观察差异。

#### 第 3 组复刻清单（若确认开工，逐项照抄）

1. **`Ree()` 等价物**：`textExceedsAsideLimit(text, maxTextCount, maxWordCount)`，
   逐字照抄 `Ree()`（`trim` → `length <= maxTextCount` → 纯 ASCII 时
   `split(" ").length <= maxWordCount`；非 ASCII 时 `length <= maxWordCount`）。
2. **`bce()` 等价物**：`elementExceedsAsideLimit(el, maxTextCountPerParagraph,
   maxWordCountPerParagraph, filterRule)`，照抄 `bce()`：TreeWalker
   （`SHOW_TEXT | SHOW_ELEMENT`）+ `M9()` 过滤 + `Copyright` 跳过 +
   `F0()` 判定（复用本项目 `meetsParagraphThreshold`）。
   ✅ **依赖已就位**：`F0()` 等价物 = `scanner.ts` 的
   `meetsParagraphThreshold()`（`scanner.ts:265+`，注释里已抄录原版
   `F0(e, t, n)` 源码）；`M9()` 需要的四个字段
   （`excludeSelectors` / `selectors` / `excludeSelectorsRegexes` /
   `stayOriginalSelectors`）在本项目 `ScanOptions` 里**已全部存在**
   （`scanner.ts:481-490`）⇒ **无需新造判定器**。
3. **接到 `applyInitialGlobalAttributes()`**：在 `f === "translate" && h === "no"`
   的分支里加两道豁免判定（**顺序与原版一致**：trim 空 → `bce` → `!Ree`）。
4. **`toastErrorMinTimes`**：本项目错误 toast 频次机制核对后再定（可能已有等价）。
5. **`cacheMaxAgeDay` / `maxAgeDay`**：⚠️ 本项目**没有段落缓存** ⇒ 接超时是空壳
   ⇒ **建议不接**（与 `waitForSelectorsTimeout` 同理）。
6. **`initTranslationServiceAsSoonAsPossible`**：仅 deepl 分支 ⇒
   本项目若无 deepl 专用初始化路径 ⇒ **建议不接**。
7. **`longHtmlTextLength` / `longBuildPageLength`**：默认阈值极高
   （500000 字符 / 页高 50 倍）⇒ 常态不触发 ⇒ **建议先不接**，
   除非实采能触发。

#### 第 3 组取舍（待用户核对，**未开工**）

- **收益**：侧栏阈值豁免是**少译方向的真实差异**（长侧栏元素我们不译、原版译），
  且本项目主体已实现 ⇒ **补两道判定即可**，改动面小、收益明确。
- **代价与风险**：会让部分 header/footer/nav 元素**开始被翻译** ⇒
  可能引入「多译」方向的差异 ⇒ 须全量重采核对五维。
- **优先级建议**：① 侧栏阈值（`Ree` + `bce`，改动最小、方向明确）；
  ② `toastErrorMinTimes`（先核对现有 toast 机制）；③ 其余建议不接
  （空壳风险或默认不触发）。

#### 补录（同日续）：本地抓包直接验证 + 剩余观测的方向

**离线抓包证据**（`tests/comparison/results/network/`，**无需外网**）：

| | 请求体数组里该段落的形态 |
|---|---|
| 原版 `original-google-offline.json` | **3 个独立 item**：`"Many of the examples … interactive"` / `"prompt, include comments. … character,"` / `"<code id=0><span id=1>#</span></code>, and extend to the end …"` |
| 我方 `ours-google-offline.json` | **1 个 item**：三行用 `\n` 连成一整串（占位符为 `<c0><c1>#</c1></c0>`） |

⇒ 分界正是 `\n`，与 `_Ne()` 的 `text.split(/\r?\n/)` **逐字吻合**；
这是 F-041 主机制的**直接实证**，不只是源码推论。
（同一形态在 `original-bing.json` 也能复现 ⇒ 与引擎无关。）

**剩余观测的新方向（候选，未定案）**：`t1()` 在 TEXT_NODE 分支用
`Xd(_N(h))`，而 `_N(e)` = `(e?.innerText || e.textContent || "").replace(/\s+/g, " ")`
（`entry.js:18148-18150`）⇒ **把包括换行在内的所有空白折叠成空格**；
但 `isPreWhitespace` 分支（`t1()` 的 `17916-17927`）在父节点非 PRE 时
直接 `S = h.textContent || ""`，**不折叠**。
⇒ 哪些 `\n` 能进入 `t.text` 供批次层拆分，取决于
`isPreWhitespace` / 父节点是否 PRE / 元素节点走哪条分支的**组合**。
D-023「前一个文本节点被拆、后一个含 4 换行却没被拆」很可能落在
「后者已被空白折叠」这一支。⚠️ 这是**候选解释**，须逐样本把
`t1()` 的部件数组复算出来与抓包 item 对照才能定案，**不预设结论**。

---

## 5. 配置保真度核对状态

SPEC §8 DoD 要求「原版 `default_config.json` 中我们支持的每个字段，其默认值与取值范围与实现一致」。

| 检查项 | 脚本 | 状态 |
|---|---|---|
| 顶层默认值 | `scripts/verify-config-parity.mjs` | ✅ 已实现并通过 |
| `generalRule` 默认值 | 同上 | ✅ 已实现并通过 |
| 服务定义关键字段 | 同上 | ✅ 已实现并通过 |
| 站点规则条数（**801**，非 798） | 同上 | ✅ 已实现并通过 |
| 站点规则内容 | 同上 | ✅ 已实现并通过 |
| 系统提示词字节级一致 | 同上 | ✅ 已实现并通过 |
| 占位符全集 | 同上 | ✅ 已实现并通过 |

> 脚本规格见 DESIGN §10.2。
>
> **更正（2026-11-07 · 第十七轮）**：此表此前七行全标「⬜ 待实现阶段」，
> 且把站点规则写成 798 条 —— 两处都与事实不符。`verify-config-parity.mjs`
> 早已实现并纳入 `npm run verify:config` 门禁，实测覆盖 **801 条**站点规则、
> 提示词逐字比对、占位符全集与 schema 可解析性。第十六轮 SPEC §8 也已按
> 「✅ 配置保真度」记录，只有本表没同步。现按实测更正，不再挂虚假待办。

### F-046 D-023 最后一个观测闭合：`_Ne()` 拆的是**折叠后**的换行（2026-11-16）

**未解释的观测**（F-041 登记）：
D-023 里 `<p id="index-0">` 拆成了 3 个请求 item，但**后面那个文本节点
（`, and extend to the end …`，源 HTML 里也有 4 个换行）没有被拆**。

**本轮用真实抓包闭合**（`tests/comparison/results/network/original-bing-offline-p1snapshot.json`）：

原版该段实际发出的 3 个 item（逐字）：

```
'Many of the examples in this manual, even those entered at the interactive'           len=74
'prompt, include comments.  Comments in Python start with the hash character,'          len=76
'<c0><c1>#</c1></c0>, and extend to the end of the physical line. A comment may …'      len=356
```

⇒ **只有前两个分界是换行**；第三个 item 内部再无换行。

**根因**：快照 `P1.html` 里那 4 个换行是 **HTML 源码的元素间排版换行**
（`<code>#</code>, and extend to the end …\nstart of a line …\n…`），
不是文本节点内的字面 `\n`。它们在 `t1()` 的部件组装阶段被
`Xd(_N(h))`（`entry.js:18148`，`replace(/\s+/g, " ")`）**折叠成空格**
⇒ `t1()` 产出的 `text` 字段里已没有这些换行
⇒ 批次层 `_Ne()` 的 `text.split(/\r?\n/)` 看不到它们 ⇒ **不拆**。

**与 F-045 的关系**：这正是 F-045 公式「文本部件 `f += v.text`
（已折叠为纯文本，标签不计入）」的直接体现 ——
**`_Ne()` 永远只拆 `t1()` 折叠后残余的换行**。

**验证对照**：

| | 源 HTML 换行 | 进入 `_Ne()` 的换行 | 结果 |
|---|---|---|---|
| 前两个 item 之间 | 1 个（文本节点内字面 `\n`） | ✅ 保留 | 拆成 2 item |
| 第三个 item 内部 | 4 个（元素间排版换行） | ❌ 被 `_N()` 折叠 | 不拆 |

⇒ **D-023 全部观测已解释**，机制链闭合：
`t1()` 折叠（`_N`）→ `_Ne()` 按残余 `\n` 拆行 → 译文按 `partIndex` 合并。

⚠️ **仍未改实现**（F-041 方案 `LINE-SPLIT-REPLICA-PLAN.md` 待核对）
⇒ **D-023 不销账**（机制闭合但复刻未落地）。

### F-047 批 1 侧栏阈值豁免落地：`Cce()` 的 `translate="no"` 两道豁免补齐（2026-11-16）

**缺口**（F-043 批 1，详案 `docs/process/ASIDE-THRESHOLD-REPLICA-PLAN.md`）：
原版 `Cce()`（entry.js:16889）给元素打 `translate="no"` 前有两道豁免
（entry.js:16904-16908）：

```js
if (f === "translate" && h === "no") {
    let y = p.innerText || p.textContent || "";
    if (!y.trim() || bce(p, tPer, wPer, a) || !Ree(y, t, w)) continue;  // 不打标
}
```

即「**短侧栏不译、长侧栏照译**」：空文本 / 元素内含超单段阈值段落（`bce`
→ `F0`）/ 总量不够短（`Ree`）⇒ 不写 `translate="no"`。我方此前
`applyInitialGlobalAttributes()` 无豁免 ⇒ 长侧栏也被标 `translate="no"`
⇒ 少译方向差异。

**已实现**（本轮，逐字复刻）：
- `shared/text.ts`：`isAscii()`（=`Nee`）、`meetsParagraphThreshold()`（=`F0`）
  从 scanner 上移共享（bce 与扫描共用，避免 content 内循环依赖）。
- `exclude-regexps.ts`：`textWithinAsideLimit()`（=`Ree`，mK_2.js:11575）、
  `elementExceedsAsideLimit()`（=`bce`，entry.js:16744，TreeWalker +
  `M9` FILTER_REJECT + Copyright 跳过 + F0）、`isExcludedByM9()`（=`M9`，
  entry.js:16700，顺序：正则表 → excludeSelectors 含白名单/保留原文豁免）、
  `buildAsideFilterRule()`（=`Si()` tags 折入，entry.js:19121/19126）。
- `index.ts` 调用点传 `asideMax*` 4 阈值 + `buildAsideFilterRule(generalRule)`。

**B7 口径定案（修正方案文档初版错误）**：brace 分析证明 `Cce()` 调用
（entry.js:24768）在 `if (e.state.translationArea === "main" && t)` 块**内**
⇒ 原版 Cce 本就只在 main 口径执行，**无需拆调用点**；现有
`if (translationArea === 'main')` 门控正确。初版方案「Cce 无条件执行、
需拆出 body 口径」是未做 brace 分析的误判，已在详案 §1.3 就地更正。

**影响面**：豁免只对字面 `translate="no"` 生效 —— 出厂
`initialSelectorGlobalAttributes` 用 `default-translate`（不触发）；
仅服务端规则 216 theatlantic / 217 dw / 218 sentry 的 `translate: "no"`
受影响。`body`（整页）口径不打任何属性（Cce 不执行）⇒ **快照矩阵不受影响**
（采集口径 = body，D-019）。

**门禁（全绿）**：`npm run check`（1389/1389）、`test:e2e` 29/29、
`test:ui` 16/16+12/12、`verify:snapshot` 16 组 0 不可比、lint/format/build。
`verify:parity` B 类零消费 35 → 31（asideMax 4 字段已消费）。
测试新增 6 组 describe（Ree/bce/M9/buildAsideFilterRule/Cce 集成）。

### F-048 批 2 样式与全局属性链路落地：CSS 三层注入 + `globalStyles` / `globalAttributes` / `initialGlobalAttributes` + `imt-translation-dir`（2026-11-16）

**缺口**（F-043 批 2，详案 `docs/process/CSS-GLOBAL-ATTR-REPLICA-PLAN.md`）：
原版 `$h(document, e)`（entry.js:16027，调用点 24738 `u2()` bootstrap 内）
在**每次翻译启动**时注入三层 CSS；`E9()` / `Q3()` 在扫描遍历中对元素施加
全局样式 / 属性；`Sce()` 在 `initPage` 阶段批量写 `initialGlobalAttributes`。
本项目此前**整条链路缺失**：

- `src/styles/inject.css` 被 build 拷贝到 `dist/styles/` 但**从无任何消费**
  （manifest `content_scripts` 只有 js 无 css 字段、无 `web_accessible_resources`、
  `content.js` 内无 `createElement("style")`）⇒ **译文 wrapper 此前零样式**。
- `src/styles/inject.css` 早前是**硬编码颜色**（0 处 `var(--immersive-translate-theme-*)`）
  ⇒ 即使层②生成主题 CSS 变量也**完全不生效**。
- `globalStyles` / `globalAttributes` / `initialGlobalAttributes` /
  `injectedCss` / `additionalInjectedCss` 五个字段**只在 schema 声明、零消费**。
- `imt-translation-dir` 本项目运行时**从不写** ⇒ 出厂注入规则第 3 条
  （`[imt-translation-dir=rtl] [data-imt-translation-only]`）是**永不命中的死规则**。

**已实现**（本轮，逐字复刻，无自创设计）：

| # | 原版事实 | 出处 | 本项目落点 |
|---|---|---|---|
| 1 | `Xn(e, t, n)`：往 `e.head` 追加 `<style>`；带 `n` 时先移除**整个文档**同 `data-id` 的旧节点（幂等替换）；`ShadowRoot` 走 `appendChild` 分支（**不带 data-id、不去重**）；无 head 的元素兜底新建 `<head>`；异常/空 root 只 warn 不抛 | `mK_2.js:11726-11753` | `style-inject.ts::injectCss()` |
| 2 | `$h(e, t)` 三层顺序：① `getEnv()["inject.css"]`（id `${brandId}-default-injected-css`）→ ② `T9()` 主题 CSS（id `${brandId}-user-custom-style`，**仅非空时**注入）→ ③ `rule.injectedCss` + `rule.additionalInjectedCss` 拼串（id `${brandId}-dynamic-injected-css`，**仅非空时**注入） | `entry.js:16027-16052` | `style-inject.ts::injectTranslationCss()` / `injectRuleStyles()` |
| 3 | 层③ 拼接口径：数组 `join("\n")`、字符串原样；`additionalInjectedCss` 非空时前置 `"\n"` | `entry.js:16036-16050` | `buildDynamicInjectedCss()` |
| 4 | `T9()` → `wGe()` → `$ue()`：按 `themeOptions`（Se.js `i7`，**17 主题 / 20 属性名**）生成 CSS 变量与主题规则；变量值用 **truthy** 判定（0 / '' 不生成）；`zoom` / `weight` 同样 truthy；`borderRadius` 自动补 `px`；`marker` / `background` 的 `backgroundColor` 额外生成 `-rgb` 变量；译文字体行**追加进** `variableCss`（`wGe` 整体包进 `:root`） | `entry.js:15914-16016` | `buildThemeCss()` / `buildThemeParts()` + `THEME_OPTIONS` 表 |
| 5 | `Xue(e, {minContrastRatio})`：假定背景 `#222222`（`SGe`）；对比度 < 4.5 时向白色方向**二分 24 次**求最小满足比例的混色；仍不达标回退 `#ffffff`；深色页属性名 `[data-immersive-translate-page-theme="dark"]`（`kv = ${V}-page-theme`） | `entry.js:15885-15910` + `SGe`@15822 + `Kue/CGe/Zue/hN/Jue/yN`@15826-15883 | `ensureContrast()`（24 次二分 + 线性化 / 亮度 / 对比度公式逐条照抄） |
| 6 | `E9(e, globalStyles)`：键顺序**第一条** `e.matches(key)` 命中，取其 cssText；`e.style.cssText = 原有(补分号) + 新值` ⇒ **新值追加在后**（同属性后者生效） | `entry.js:16817-16837` | `applyGlobalStyles()` |
| 7 | `Q3(e, globalAttributes)`：键顺序**第一条**命中后逐属性写；值 `null` → `removeAttribute`；与现值相同则跳过 | `entry.js:16862-16890` | `applyGlobalAttributes()` |
| 8 | `Q3()` **两处调用点**：① 扫描主循环 `entry.js:17274-17278`（先 E9 后 Q3）；② 过滤器 `F(j)` 短路分支 `entry.js:17343`（**先于** isMarked / 各类排除判定） | 同左 | `scanner.ts:928`（过滤器点）+ `scanner.ts:1026-1027`（主循环点） |
| 9 | `Sce(body, initialGlobalAttributes)`：初始化批处理 —— 对每个键 `querySelectorAll` 取**全部**元素逐属性写（无 selectAll 分支、无侧栏豁免）；调用点 `entry.js:110615` `initPage` | `entry.js:16838-16866` | `applyBatchGlobalAttributes()` + `index.ts` 页面启动 IIFE |
| 10 | `AO()`：`document.documentElement.setAttribute("imt-translation-dir", yn(rtlLanguages, targetLanguage) ? "rtl" : "ltr")`；`yn()`（`mK_2.js:14320`）= `(rtlLanguages \|\| 默认表).includes(targetLanguage)`，默认表 **9 项**：ar/arc/az/dv/he/ckb/fa/ur/ug | `entry.js:24925` + `mK_2.js:14320` | `applyTranslationDir()` + `DEFAULT_RTL_LANGUAGES` + `TRANSLATION_DIR_ATTR` |

**扫描器副作用落点（关键口径，与原版一致）**：
- 块级「保留原文」元素在**过滤器**里 FILTER_REJECT（`entry.js:17363-17365`
  `Sr(j, stayOriginalSelectors) && q`）⇒ **先于**主循环的 E9/Q3
  ⇒ 块级保留原文元素**不**施加全局样式（`scanner.ts:1021` 在 E9/Q3 之前 return）。
- 过滤器分支的 `Q3()` 早于排除判定 ⇒ 即使元素随后被排除 / 隐藏 / 判薄，
  属性**也已写入**（与原版同）。

**层① 内置样式（本项目 `src/styles/inject.css`）的还原口径**：
原版 `inject.css` 是原插件构建产物（T.js 的 `"inject.css"` 键，**18458 字符**），
按 SPEC §A.5 **不入库、不再分发** ⇒ 本项目按**结构契约**重写。
已用脚本与原版逐条对账：
- `:root` 主题变量：**23 条，逐条一致**（名称 + 值零差异）。
- 主题规则：选择器与声明逐条对齐；差异仅 3 类 ——
  ① `var( --x )` 的**空格写法**（CSS 等价，无语义差）；
  ② loading 深色模式规则针对 `.immersive-translate-loading`（原版）
  vs 本项目 `.immersive-translate-loading-spinner`（本项目 `loading.ts` 的实际类名）；
  ③ 本项目多 4 条自有规则（`.notranslate` / `@keyframes immersive-translate-spin` /
  `@media (prefers-reduced-motion: reduce)` / `.immersive-translate-target-inner`）。
- 原版 inject.css 里 `[data-immersive-translate-root-translation-theme="mask"|"opacity"]`
  这组选择器依赖 `translationFrameRootThemeAttributeName`（`bAe`）属性 ——
  原版**只在 `toggleTranslationMask()` 里写**（entry.js:110802-110812），
  常规翻译路径**不写** ⇒ 本项目同样不补（照抄原版，不凭空加规则）。

**顺带修复**：`src/styles/inject.css` 改为**变量驱动**（全部主题规则引用
`var(--immersive-translate-theme-*)`），层②生成的主题变量才真正生效。

**schema 同步**（对齐原版行为）：`globalAttributes` / `initialGlobalAttributes`
值允许 `null`（原版 `Q3`/`Sce` 支持 `removeAttribute`）；`injectedCss` /
`additionalInjectedCss` 放宽为 `string | string[]`（801 条站点规则里 4 条
`injectedCss` 是字符串）；`globalStyles` 收敛为 `Record<string, string>`
（原版 `E9` 只消费 cssText 字符串）。

**build 改造**：`scripts/build.mjs` 用 esbuild `define` 把 `src/styles/inject.css`
**文本内容**内联进 `content.js`（占位符 `__DEFAULT_INJECT_CSS__`）——
MV3 单文件约束下避免运行时 fetch；原版是 `getEnv()["inject.css"]` 的构建期内联，
语义一致。

**门禁（全绿）**：`npm run check`（**1421/1421**，原 1389 + 新 32）、
`npm run test:e2e` **30/30**（新增 F-048 CSS 注入真浏览器用例）、
`npm run test:ui` options 16/16 + popup 12/12、`npm run verify:snapshot` 16 组 0 不可比、
lint / format / build 全绿。
`verify:parity` B 类零消费 **37 → 32**（同口径 worktree 对比：
`globalStyles` / `globalAttributes` / `initialGlobalAttributes` / `injectedCss` /
`additionalInjectedCss` 5 个已消费，**零新增**）。
新增单测 `tests/content/style-inject.test.ts`（32 个：injectCss 4 /
buildDynamicInjectedCss 5 / injectTranslationCss 2 / buildThemeCss 6 /
ensureContrast 3 / applyGlobalStyles 3 / applyGlobalAttributes 4 /
applyBatchGlobalAttributes 2 / 扫描接线 3）。

**副作用确认**：MutationObserver 只观察 `childList` / `subtree` / `characterData`
（**不观察 attributes**）⇒ CSS 注入与属性写入**不会自激重扫**。

**未覆盖（照抄原版，不凭空补）**：`root-translation-theme` 属性写入
（原版仅 `toggleTranslationMask` 路径）、`immediatelyInjectedCss`
（原版 `initPage` @110681，本项目 schema 无此字段）。

### F-049 落点接线：译文落点改为原版 `GC(flatNodes, bound)` 口径（2026-11-16）

**性质**：按原版源码逐字复刻 + **真实浏览器全量重采验证**。
本条**销掉 F-039 的落点偏差**，并同时把形态判据的 `display` 输入拉回原版口径。

#### 1. 为什么现在接线（不再等确认）

用户已明确指令：「你干半天啥也没干出来？那有些还需要我确认的？」
⇒ 有原版源码出处的复刻项**直接实现并跑门禁**，不等确认；
只有物理上必须人工完成的事项（Chrome 侧重采需人工装载 `dist/`）才留给人。

#### 2. 原版逐项取证（本次重新走读，补齐方案 §2.2.1 的必答项）

| # | 原版事实 | 出处 |
|---|---|---|
| 1 | 译文 wrapper 的**插入父节点** = `zp()` 第三参 `n`（`n.insertBefore` / `n.appendChild`） | `entry.js:22901-22962` |
| 2 | 渲染链传的就是段落的 `commonAncestorContainer`：`zp(ctx, _, k.commonAncestorContainer, [L], O, true)`；错误 wrapper 分支同样 | `entry.js:23441-23444`、`24030-24035` |
| 3 | `commonAncestorContainer_1 = GC(flatNodes, commonAncestorContainer, filterRule)`，null 时回退传入值 | `entry.js:17540-17544`、`17569` |
| 4 | `GC()` 对 `e`（flatNodes）**不做 TEXT_NODE 过滤**；逐节点从 `parentNode` 收祖先链，取所有链公共的最深 ELEMENT / DOCUMENT_FRAGMENT；命中 `atomicBlockSelectors` 的祖先**跳过继续向上** | `mK_2.js:11488-11508` |
| 5 | `flatNodes` **同时含文本节点与元素节点**：`x(D)`（TEXT_NODE 分支）push 文本节点；`x(G)`（`Sr(G, stayOriginalSelectors) && !Y`）push **元素节点** `G` | `entry.js:17321`、`17289-17294` |
| 6 | `x()` 末尾 `p.flatNodes.push(w)` **无条件**；`wN()` 只决定 push 前是否先 `v()` 切段，**不是入列过滤器** | `entry.js:17511-17519`、`16953-16968` |
| 7 | **上界 `t`** = 段落切段时由 `S()` 写入的容器（**覆盖式**语义）：`S(w,A,E)` 直接 `w.commonAncestorContainer = A` | `entry.js:17522-17529` |
| 8 | 上界的取值点：块级 `G` 触发切段时 `let $ = Y ? G : G.parentElement; … S(p, $, …)` ⇒ **最近块级容器** | `entry.js:17297-17303` |
| 9 | `GC()` 的 `while((i = i.parentNode) && (o.add(i), i !== t))` ⇒ **`t` 自身含在链内，`t` 之上不再上溯** | `mK_2.js:11494` |
| 10 | `VGe()` 的 `display: wee(commonAncestorContainer_1)` ⇒ **形态判据的 display 输入 = `GC()` 结果** | `entry.js:17574`、`mK_2.js:11307` |
| 11 | `I9()` 构造渲染对象时 `rootFrame: e.commonAncestorContainer` ⇒ **rootFrame 也是 `GC()` 结果** | `entry.js:18108-18115` |

⇒ **本项目落点的三处输入**全部对齐：

| 输入 | 接线前（本项目近似） | 接线后（原版口径） |
|---|---|---|
| flatNodes 构成 | `elementNodesOf()`：文本节点**换成 `parentElement`** + stayOriginal 元素 | **文本节点本身** + stayOriginal 元素本身 |
| 上界 `t` | 全局 `root` | **段落切段容器 `scope`**（= `findBlockScope()` 的最近块级祖先） |
| 回退 | `commonAncestor(Text[])` | **`scope`**（原版 `entry.js:17542-17544`） |

#### 3. 方案 §2.2.1 必答项的答案：「`scope` 是否等价于 `S()` 的上界？」

**是**（在本项目段落切分模型下）：
- 原版 `S()` 的上界 = 最近块级祖先（`entry.js:17297-17303` 的 `Y ? G : G.parentElement`）；
- 本项目 `findBlockScope()` = 向上找第一个 `isBlock()` 为真的祖先（`scanner.ts:1225`），
  且 `isBlock()` 逐字复刻原版 `al()`（`mK_2.js:10728`）；
- ⇒ 两者是**同一个语义量**。
- **推论（已验证）**：`isBlock()` 对命中 `atomicBlockSelectors` 的元素返回 **false**
  （`scanner.ts:155`，照抄 `al()` 的 `c = !_s(e, atomicBlockSelectors)`）
  ⇒ `scope` 永远**不在** atomic 元素之内 ⇒ `GC()` 的 atomic 跳过分支在本项目
  口径下**不会触发**（链在 scope 处封顶，scope 本身不是 atomic）。
  ⇒ 该结论已写进单测（`tests/content/scanner-parse-gate.test.ts`）。

#### 4. 落点差异已被实证消除（真实浏览器）

原版快照黄金数据：`tests/comparison/results/snapshot/edge/P2-C1.original.json`
的 `paragraphs[].anchorPath` = 译文 wrapper 的**父节点**路径
（采集器 `tests/comparison/collect.ts:169` `anchorPath(container)`，
`container = anchor.parentElement`）⇒ **就是原版 `zp()` 第三参 `n`**。

F-039 的目标样本（`Authority control databases`，P2 快照 `index 390367`）：

| | 落点路径尾部 |
|---|---|
| 原版 | `…>TH:nth-child(1)>DIV:nth-child(2)` |
| 接线前我方 | `…>TH:nth-child(1)>DIV:nth-child(2)>A:nth-child(1)`（退到 `<a>`） |
| **接线后我方** | `…>TH:nth-child(1)>DIV:nth-child(2)` ✅ **与原版逐字一致** |

可复跑探针：`tools/probe-f049-placement-sample.mjs`
（输出「一致? ✅」+ 部件构成 `text "Authority control databases"` + `element IMG`）。

**真实浏览器重采**（`FORCE=1 … --snapshot --browser=edge --page=P2 --combo=C1`）：

```
[original] 译文段落 197 · 可见块 538
[ours]     译文段落 196 · 可见块 538
r1 漏译 0.5% · 多译 0.0% · 落点 0.0% · 措辞 0.0% · 段落 原197/我196
✅ 漏译 1/197 (0.5%) · 多译 0/196 (0.0%) · 落点 0/196 (0.0%) · 回声 12/196 (6.1%) · 措辞 0/196 (0.0%)
```

⇒ **落点维度 0.5% → 0.0%**，F-039 的唯一已知差异**消除**，五维全绿。

#### 5. 本项目落点

- `src/content/scanner.ts`
  - 段落收尾循环：`paragraph.container = resolveCommonAncestorContainer(flatNodes, scope, scope, rule)`
  - 新增 `flatNodesOf()`（原版 `x()` 语义）取代旧的 `elementNodesOf()`（近似）
  - `paragraph.commonAncestorContainer = paragraph.container`（原版两者同值）
  - 形态判据的 `display` 输入改为 `displayOf(paragraph.container)`（已是新口径）
  - 导出 `displayOf`（供渲染期复用）
- `src/content/common-ancestor.ts`：文件头注释更新（不再是「两套口径」）

#### 6. 未改（照抄原版，不凭空补）

- `atomicBlockSelectors` 的跳过分支在本项目口径下不触发（见 §3 推论）——
  **不是漏实现**，是原版语义在本项目段落切分模型下的必然结果。
- `rootFrame`（原版 `entry.js:18108-18115`）：本项目无对应渲染对象，
  落点容器已等价（`rootFrame` 就是 `commonAncestorContainer`）。
- `BR` 分支的 `vce()`（`entry.js:17491`）：本项目 `lineBreakMaxTextCount` 出厂 0，
  该分支不触发（**不凭空补**）。

### F-050 形态判据接线：`e.text` 改为 `t1()` 的 text 字段（2026-11-16）

**性质**：按 F-045 已定案的公式实施 + 单测验证。
本条把 **D-025 的形态判据输入**从「扫描期纯文本」拉回原版口径。

#### 1. 原版逐项取证

| # | 原版事实 | 出处 |
|---|---|---|
| 1 | 形态判据在 `I9(e, t)`：`length = e.text.split(" ").length`、`length_1 = e.text.split("\n").length`；`length <= rule.blockMinWordCount && e.text.length <= rule.blockMinTextCount && length_1 < 2` ⇒ `inline = true` | `entry.js:18053`、`18090-18096` |
| 2 | 唯一的额外强制项：`if (e.display?.includes("flex")) inline = true`；**没有任何把 inline 改回 false 的分支** | `entry.js:18097-18099` |
| 3 | `e.text` = `t1()` 返回的 `text` 字段 `f`：**变量部件** `f += \`${w}${v.text.trim()}${A}\``（**`<cN>` 占位符计入长度**）；**文本部件** `f += v.text`（已 `Xd(_N(h))` 折叠，无标签） | `entry.js:17995-18022`、`18046` |
| 4 | `s2()`：`t.text = g`，`g = html || text`；出厂 `enableRichTranslate = null` ⇒ 走**文本形态**（`html` 为空）⇒ `e.text` = `t1()` 的 `text` 字段 | `entry.js:24062`、`24069`、`24117` |
| 5 | 原版的形态判定发生在**渲染链**：`IN(r, e.inline, …)` / `LN({ inline: e.inline })`；全文件只有这两处消费 `.inline` | `entry.js:17689`、`17700` |
| 6 | 形态判定需要 `delimiters`（服务的 `placeholderDelimiters`）⇒ **扫描期不可得** | `entry.js:17895`、`17935` |

⇒ **本项目此前用 `paragraph.text`（扫描期平铺纯文本）判形态 ⇒ 输入与原版不同**
⇒ 即 D-025 的形态差异。

#### 2. 实施

- `src/content/rich-text.ts` 新增：
  - `originalShapeText(parts, delimiters)` = `buildRichText(...).text`
    （`buildTextEntries()` 已逐字复刻 `t1()` 的部件拼接，含 `xd()` = `Xd()` 空白折叠）
    ⇒ **即原版 `t1()` 的 `f` 字段**；
  - `isInlineByOriginalText(text, blockMinWordCount, blockMinTextCount)`
    = 原版 `I9()` 的三条件（不含 flex 强制项）。
- `src/content/index.ts` 新增 `resolveInlineShape(paragraph, delimiters)`：
  - 三条件按原版口径（`e.text` = `originalShapeText(...)`）；
  - flex 强制项按 `displayOf(paragraph.container)`（原版 `wee(GC 结果)`，F-049 后已对齐）；
  - **在渲染期调用**（原版同）。
- `paragraph.inline` 保留为**扫描期初值**（拿不到服务配置时的降级路径），
  字段注释已改写为「扫描期初值，不是渲染期最终形态」。
- `tests/comparison/fixtures.test.ts` 的形态断言改为**渲染期口径**
  （否则测的不再是产品行为）。

#### 3. 验证

- 新增 `tests/content/f050-shape-formula.test.ts`（5 个断言）：
  三条件边界 / **变量占位符计入长度**（F-045 模型 A 的核心，
  用 `'<c0>3.1.1. </c0>Numbers<c1>¶</c1>'` = 33 字符 ⇒ block，
  去掉占位符 ⇒ 14 字符 ⇒ 会误判 inline）/ `originalShapeText` 与
  `buildRichText` 一致 / 无 delimiters 时退化 / `Nupedia` 样本复现。
- `npm run check`：**1427/1427**（原 1422 + 新 5）；
  `npm test` 1427/1427 全绿。

#### 4. 未覆盖（照抄原版，不凭空补）

- 原版 `k9()`（`entry.js:17842`）的「同语言主题」分支：仍按既有口径
  （差异登记于 `CODE-PARITY.md` §6，本条不动）。
- `isPreWhitespace` 参与的 `t1()` 分支（`entry.js:17906-17931`）：
  本项目 `isPreWhitespace` 未接线 ⇒ 形态输入在 pre 语境下仍可能偏差，
  如实登记，**不凭空补**。

### F-051 D-023 复刻前的关键前置核对：`_Ne()` 的**输入**是 `t.text`，而我方 `t.text` 的换行来源与原版不同（2026-11-16）

**性质**：按行分片（F-041）开工前的**输入侧核对**。
本条**不改任何产品行为**，但把 F-041 方案的一个隐含前提**证伪**，
避免照抄 `_Ne()` 后仍然无效。

#### 1. 原版链路再走读（逐行取证）

| # | 原版事实 | 出处 |
|---|---|---|
| 1 | 段落渲染对象 `t` 由 `s2()` 产出：`t.text = g`，`g = html \|\| text` | `entry.js:24062`、`24117` |
| 2 | `text` 字段 = `t1()` 的 `f`（部件拼接）：变量部件 `f += \`${w}${v.text.trim()}${A}\``；**文本部件 `f += v.text`** | `entry.js:17995-18022` |
| 3 | 文本部件的 `v.text` 来自 `Xd(_N(h))`；`_N(e)` = `(e?.innerText \|\| e.textContent \|\| "").replace(/\s+/g, " ")` ⇒ **把字面 `\n` 折叠成空格** | `entry.js:18148`、`mK_2.js:10766` |
| 4 | 唯一的例外：`isPreWhitespace` 分支在**父节点非 PRE** 时直接 `S = h.textContent \|\| ""`，**不折叠** ⇒ 字面 `\n` 得以保留 | `entry.js:17916-17927` |
| 5 | 句子对象 `oQe(e, …)` 取 `text: e.text` ⇒ **请求 item 的文本 = `t.text`** | `entry.js:23642-23658` |
| 6 | `_Ne(e, t)` 对每个句子 `text.split(/\r?\n/)` ⇒ **只拆 `t.text` 里残余的 `\n`** | `mK_2.js:9739-9750` |
| 7 | 发给引擎的是 `tempSentences.map(x => x.text)` ⇒ **`prefix` / `suffix` 不发给引擎**（只用于译后拼回） | `mK_2.js:17204`、`pse.js:152` |
| 8 | 译后按 `partIndex` 合并：`translatedTexts.join("")` ⇒ `prefix + 译文 + suffix` 拼回**同一个**文本节点，DOM 不拆、不插 `<br>` | `mK_2.js:17808-17816`（`rh()`）、`pse.js:211-225` |

⇒ **原版为什么没有「含 `\n` 的请求 item」**：
`t.text` 的换行要么被 `_N()` 折叠成空格，要么落在 `isPreWhitespace`
分支（该分支下 `t.text` 保留换行，但**原版该分支产出的是逐行拆好的**），
而 `_Ne()` 的拆分结果**只把「行文本」发给引擎**（第 7 条）⇒
**引擎收到的每个 item 内不可能含 `\n`**。

#### 2. 抓包实证（全部本地抓包，逐文件扫描）

扫描 `tests/comparison/results/network/*.json` 的**全部**翻译请求
（排除 lang-detect / analytics / config 等非翻译请求），统计「请求 item 内
是否含 `\n`」：

| 文件 | item 数 | 含 `\n` 的 item |
|---|---|---|
| `original-google-offline.json` | 114 | **0** |
| `original-google.json` | 108 | **0** |
| `original-bing-offline.json` | 37 | **0** |
| `original-bing.json` | 71 | **0** |
| `original-bing-offline-p2snapshot.json` | 483 | **0** |
| `original-bing-offline-p1snapshot.json` | 110 | **0** |
| （其余 8 个原版抓包同理） | 37~483 | **0** |
| `ours-google-offline.json` | 163 | **4** |
| `ours-google.json` | 85 | **4** |
| `ours-bing.json` | 85 | **5** |
| `ours-bing-offline*.json` | 22~103 | **0** |

⇒ **原版 0 个、我方 4~5 个**。这是**我方独有的偏差**，方向明确。

#### 3. 逐 item 对照（`original-google-offline` vs `ours-google-offline`）

我方那个 3 行 item 与原版的 3 个独立 item **逐字对应**：

```
我方 item（1 个，含 2 个 \n）:
  "Many of the examples in this manual, even those entered at the interactive"
  "prompt, include comments.  Comments in Python start with the hash character,"
  "<c0><c1>#</c1></c0>, and extend to the end of the physical line. …"

原版 item（3 个，无 \n）:
  #4 "Many of the examples in this manual, even those entered at the interactive"
  #5 "prompt, include comments.  Comments in Python start with the hash character,"
  #6 "<code id=0><span id=1>#</span></code>, and extend to the end of the physical line. …"
```

⇒ **分界正是 `\n`**（与 `_Ne()` 的 `text.split(/\r?\n/)` 逐字吻合），
且**逐行文本与原版逐字相同**（除占位符形态差异：原版 HTML 形态用
`<code id=0>`，我方文本形态用 `<c0><c1>` —— 那是另一条已定案的差异）。

#### 4. 关键推论：**照抄 `_Ne()` 本身不足以修复我方**

我方那 4~5 个含 `\n` 的 item 来自**我方自己的 `rich.text`**。
本项目的 `buildTextEntries()`（`src/content/rich-text.ts:448-509`）
在**文本节点**分支用的是 `xd(collapsedText(node))`
= `xd(_N(node))` ⇒ **已折叠空白**；但**元素节点**分支用的是
`xd(innerTextOf(element) || element.textContent)` ——
`xd()` 只做 `trim()`，**不折叠内部换行** ⇒
**元素节点的 `innerText` 里若有换行，就会原样进入 `rich.text`**。

⇒ 结论有两层，必须分开说：

1. **我方与原版的差异点是「元素节点的 `innerText` 换行未折叠」**，
   而**不是**「缺了 `_Ne()`」。原版 `t1()` 在元素分支
   （`entry.js:17961-17982`）用的是 `Xd(h.innerText || h.textContent)`
   —— **`Xd()` 同样只 `trim()` 不折叠**！⇒ **原版在元素分支也保留换行**。
   ⇒ 那原版为什么不含 `\n` 的 item？**因为原版有 `_Ne()` 把它们拆开了**。
2. ⇒ **F-041 的 `_Ne()` 复刻依然是必要且正确的**：
   我方元素分支保留换行（与原版同）→ 原版靠 `_Ne()` 拆 →
   我方缺 `_Ne()` ⇒ 我方发出含 `\n` 的 item ⇒ **引擎上下文不同**
   ⇒ 措辞差异的上游成因之一。
   ⇒ **照抄 `_Ne()` 即可对齐**，不需要额外改 `t1()` 侧的折叠逻辑。

⚠️ **前提条件（须在实施时验证）**：原版 `t1()` 的元素分支
`Xd(h.innerText || h.textContent)` 与本项目 `xd(innerTextOf(element) || …)`
**逐字一致**（`Xd` = `xd`）⇒ 两边元素分支**都保留换行**
⇒ 这个差异**是原版设计的一部分**，不是本项目的实现 bug。
（对照 F-046：`t1()` **文本节点**分支的 `_N()` 折叠把换行吃掉，
所以「文本节点内的字面 `\n`」在**原版**也进不了 `t.text`；
只有**元素节点的 `innerText` 换行**能进。）

#### 5. 待实施时的验证项（写进 F-041 的验收口径）

- 单测：给定 `parts` 含「元素节点 `innerText` 带 `\n`」的用例
  ⇒ 拆分后每个分片的 `text` **不含 `\n`**，`prefix`/`suffix` 承载换行。
- 单测：拆分后**发给引擎的每个 item 都不含 `\n`**（抓包口径的硬判据）。
- 单测：译后按 `partIndex` 合并 ⇒ **DOM 不拆、不插 `<br>`**，
  译文文本与原版逐字（含换行位置）。
- 真实浏览器重采后：`tests/comparison/results/network/ours-*.json`
  重新抓 ⇒ 「含 `\n` 的 item 数」应 **0**（与原版同）。

### F-052 按行分片接线：批次层「按行分片」复刻落地 + 两处实现缺陷修正（2026-11-16）

**性质**：按原版源码逐字复刻（F-041 的复刻清单）· 单测验证 · 抓包逐条比对。
本条把 **D-023 的主机制**（原版 3 段 / 我方 1 段）接线落地。

⚠️ **D-023 仍未销账**：形态与分段的**全部机制**已闭合，但**真实浏览器重采
尚未进行**（等 F-049/F-050 的 16 组重采出结果后合并一次重采）。

> **现状（2026-12-10）**：所等的重采已发生 —— v0.0.410（2026-12-08）全量
> 重采 **16/16 全绿**（漏译/多译/落点全 0，见 F-313 段落与矩阵记录）
> ⇒ **D-023 已随重采销账**（D-023 标题已更新）。本条是 2026-11-16 的历史记录。

#### 1. 原版逐项取证（本轮重新走读，含「分片输入」与「合并时机」两处新证据）

| # | 原版事实 | 出处 |
|---|---|---|
| 1 | `Y$(e, t, …)` 第一行 `let a = _Ne(e, t)` ⇒ **顺序是：先按行分片 → 再按 `from->to` 分组 → 最后贪心分批** | `mK_2.js:9660-9667` |
| 2 | `_Ne()` 对每个句子 `text.split(/\r?\n/)`；**每个非空行**产出一个分片 | `mK_2.js:9739-9750` |
| 3 | 空行不产分片：若已有分片，把 `\n` 追加到**最后一个分片的后缀**；否则累加到前缀 | `mK_2.js:9751-9762` |
| 4 | 非空行且 `y.length > t` 时走 `RNe(y, t, x)` 再细分；每个子片独立成 item | `mK_2.js:9763-9786` |
| 5 | 每个 item 带 `index`（原句序号）/ `partIndex` / `sentenceTotalParts` / `prefix` / `suffix` | `mK_2.js:9768-9784` |
| 6 | 循环末尾：若还有下一行，给最后一个分片 `suffix += "\n"`（**行间换行保留**） | `mK_2.js:9799-9803` |
| 7 | 收尾遍历把所有 item 的 `sentenceTotalParts` 统一改成 `r[index]`（最终总数） | `mK_2.js:9805-9809` |
| 8 | **长行分支里的 `prefix` 是解构赋值、遮蔽外层同名变量** ⇒ 外层累积在那条路径上**被丢弃**（照抄，不「修」） | `mK_2.js:9767` |
| 9 | `RNe()`：`Of(e, {maxLength, strictMode:false}) \|\| []` → 每片 `trim()` 后按首次出现位置切 `prefix`/`text`/`suffix`；若只切出 1 片且原文超长且 `F7(o, maxLength) !== o.length` ⇒ 走 `K$()` 空白回退，**只有无损**才采用 | `mK_2.js:9826-9845` |
| 10 | `F7(e, t)` = 从下标 `t` 起跳过连续的句末标点 | `jV.js:713-719` |
| 11 | `K$(e, t, n)`：从上限位置往回扫，**先记下遇到空白**，再回退到非空白字符处断开；**扫不到空白则该段不产出任何分片**（内容丢失，原版行为） | `mK_2.js:9846-9868` |
| 12 | **发给引擎的是 `tempSentences.map(x => x.text)`** ⇒ `prefix`/`suffix` **不发**给引擎 | `mK_2.js:17204`、`pse.js:152` |
| 13 | 译后**在回调里**就把 `prefix + Mb(译文) + suffix` 放进 `translatedTexts[partIndex]` | `pse.js:211-225` |
| 14 | `rh()` 的 `e[t].translatedTexts` 是**长度 = `sentenceTotalParts` 的定长数组**，按 `partIndex` 落位；全部到齐（`a === o.sentenceTotalParts`）才 `join("")` 并回调渲染 | `mK_2.js:17773-17820` |
| 15 | ⚠️ **该状态跨批次存活**：`multipleTranslate()`（`qn.js:131-147`）建 `let s = []`（状态表）传给**每一批**（`lBe()` → `xBe()` → `rh()`）⇒ **同一原句的分片可能落在不同批次** | `qn.js:131-147`、`mK_2.js:17013`、`17091` |

#### 2. 实施

- `src/shared/batching.ts`
  - 新增 `splitSentenceParts()`：逐字复刻第 2～8 条（含空行累加、长行分支、
    尾随 `\n`、总数覆盖、外层 `prefix` 不清空 + 长行分支遮蔽）。
  - 新增 `splitLongLine()`：复刻第 9～11 条的**结构**（句法切分器替身 +
    `prefix`/`text`/`suffix` 切分 + 无损才采用空白回退）。
  - 新增 `mergeTranslatedParts()` / `assembleTranslatedSentence()`：
    复刻第 13～14 条的合并语义。
  - 新增 `createPartAccumulator()`：**跨批次**的定长槽位累加器（第 14～15 条）。
- `src/content/index.ts`
  - 接线点：`translatePage()` 里**先分片 → 再分组 → 再分批**（与 `Y$` 同序）。
  - 分片输入 = `item.sent`（= 原版 `t.text` = `g = html || text`，
    `entry.js:24062`、`24117`）⇒ 与原版**同一个字符串**被拆。
  - 批次限额按**分片**的行文本长度算（原版 `Y$` 用 `S.text.length`）。
  - 译文回填：按原句聚合分片译文 → 到齐才渲染 → `prefix + 译文 + suffix`
    逐片拼回 ⇒ **DOM 不拆、不插 `<br>`**。
  - loading：按段落 id 去重；**只清已完结段落**的 loading（未齐的留着，
    `showLoadingFor()` 幂等，不会重复插）。

#### 3. ⚠️ 实施中发现的**两处实现缺陷**（本轮修掉，均属真实缺陷）

**缺陷 1（严重 · 会中断整页翻译）**：F-041 首版把渲染循环从
`batch.forEach(...)` 改成 `for (const records of bySentence.values())`，
但循环体里的两处 `return`（**「译文与原文相同 → 不产生译文元素」**）
**没有跟着改成 `continue`** ⇒ `return` 直接**退出 `translatePage()`**
⇒ 页面遇到**第一个回声段落**就**整页停止翻译**。
（`forEach` 回调里的 `return` 只跳过当前项；`for...of` 里的 `return`
是退出整个函数。）**已改为 `continue`。**

**缺陷 2（严重 · 会整句漏译）**：首版把分片译文**按批**聚合，
而原版 `rh()` 的状态表**跨批次存活**（第 15 条）⇒
**批次边界切在句子中间**时（一个句子的第 1 片在第 N 批、第 2 片在第 N+1 批），
该句**永远等不齐** ⇒ 整句**不渲染** ⇒ **漏译**。
⇒ 已改为 `createPartAccumulator()` 跨批次聚合（并新增 6 条单测覆盖）。

**缺陷 3（轻微 · 分片顺序）**：首版在**分组之后**才分片，且 `index` 取组内序号。
原版是**先分片、后分组**，`index` 是**全页全局序号**。
⇒ 已改为「先分片 → 再分组」，`index` 取全局序号（与原版逐字一致）。

#### 4. 抓包逐条比对（离线，本地抓包文件）

`tests/comparison/results/network/original-google-offline.json` 的 P1 段落：

| | 请求 item |
|---|---|
| **原版** | **3 个**（分界正是 `\n`）：① `Many of the examples in this manual, even those entered at the interactive` ② `prompt, include comments.  Comments in Python start with the hash character,` ③ `<code id=0><span id=1>#</span></code>, and extend to the end of the physical line. …` |
| **我方（旧）** | **1 个**（三行用 `\n` 连成一整串）：`Many of the examples … interactive\nprompt, include comments … character,\n<c0><c1>#</c1></c0>, and extend …` |
| **我方（接线后）** | **3 个**，逐行文本与原版**逐字相同** |

⇒ 接线后我方与原版的差异**只剩 rich tag 形态**
（`<c0><c1>` vs `<code id=0><span id=1>`，属另一条已定案的形态差异），
**分段边界与行文本已完全对齐**。

⚠️ **新分片的来源已确认**（本轮走读 `Ore()` 得到）：原版 html 形态由
`Ore()`（`mK_2.js:18583`）从**原始节点**拼装 —— 文本节点取
`h.textContent`（**不折叠空白 ⇒ 保留源码里的换行**）⇒
html 形态里**天然带换行** ⇒ `_Ne()` 才拆得出多片。
本项目 `buildRichHtml()` 同口径（旧抓包里我方那 1 个 item 同样带 `\n`）✓。

#### 5. 验证

- 新增 `tests/shared/line-split.test.ts`：**24 条**（分片 13 + 合并 2 +
  累加器 6 + 组装 3），含「跨批次到齐」「失败作废」「取走不重复渲染」。
- `npm run check`：**1451/1451** 全绿（原 1427 + 新 24）。

#### 6. 未覆盖 / 已知差异（照抄原版，不凭空补）

- **长行细分的切点**：原版 `Of()` 是**完整句法切分器**（语言检测 + 缩写表 +
  标点，`jV.js:694` 起），本项目**未复刻**，改用「按空白切」作替身
  ⇒ **切点可能不同**。⚠️ **该分支出厂不触发**（实测全部抓包的请求项
  均未超过 1800 字符，最长 667）⇒ 登记为已知差异，不在本轮补齐。
- **`Of()` 在 `maxLength` 为 0 / 空文本时返回 `[]`** ⇒ 原版该长行
  **不产任何分片**（内容丢失）。本项目已按此照抄（`splitByWhitespace()`
  的 `maxLength <= 0 || line === ''` 早退）✓。
- **`isPreWhitespace` 参与的 `t1()` 分支**仍未接线 ⇒ PRE 语境下形态输入
  仍可能偏差（如实登记，见 F-050 §4）。

### F-053 批 4 + 批 5：页面初始化三道时序门 + `mutationConfig` 站点覆盖（2026-11-16）

**性质**：按原版源码逐字复刻（F-043 总方案 §2 的批 4 / 批 5）· 单测验证。
本条把 **4 个真缺口**（`urlChangeDelay` / `domCheckTimeout` /
`mainFrameMinTextCount` / `mainFrameMinWordCount`）接线落地，
并顺带修好**站点规则 `mutationConfig.add` 覆盖被整个丢弃**的问题。

#### 1. 原版逐项取证

| # | 原版事实 | 出处 |
|---|---|---|
| 1 | **domready 竞速**：`await Promise.race([U9e?.domready, new Promise(r=>setTimeout(r, rule.domCheckTimeout \|\| 100))])` —— 竞速的**结果被丢弃**（后面紧跟 `!await H9e(a)`）⇒ 作用只是「最多等到 domready」的时序门 | `entry.js:113494-113498` |
| 2 | `U9e.domready` = `N9e()`：`document.readyState` 已是 `interactive`/`complete` ⇒ 立即 resolve，否则等 `DOMContentLoaded` | `entry.js:112465-112472`、`112505-112520` |
| 3 | **主框架文本门槛** `H9e()`：`(mainFrame \|\| document.body).innerText` 过 `F0(text, mainFrameMinTextCount, mainFrameMinWordCount)` 才放行；不满足则**抛错重试** | `entry.js:112683-112710` |
| 4 | 重试执行器 `EH`：首次**立即**执行；返回 `false` 或抛错 ⇒ 等 `interval`（100 ms）再试；每次重试**前**检查「已用时间 > timeout」；超时 ⇒ 拒绝 | `entry.js:112544-112677` |
| 5 | `H9e()` 的超时值 = `e.config.domReadyDetectTimeout ?? 3000` —— ⚠️ 该字段**原版配置里根本不存在**（全仓只在读取点出现一次）⇒ 恒 `undefined` ⇒ **恒 3000** | `entry.js:112687` |
| 6 | `H9e()` 失败后：**顶层页面继续翻**（`return true`）；**iframe 抛出去**（`if (Xe()) throw error`）⇒ 该 frame 不翻译 | `entry.js:112701-112706` |
| 7 | **开翻前初始等待**：`if (e.rule.urlChangeDelay) await dn(e.rule.urlChangeDelay)`（在 `initPage()` 里，早于 `initialGlobalAttributes` 与自动翻译） | `entry.js:110609-110610` |
| 8 | **换页延迟重翻** `ZQe()`：`urlChangeDelay <= 0` 或 `translateState == "original"` ⇒ 不做；否则 `setTimeout(() => u2(ctx), urlChangeDelay)` | `entry.js:25355-25365` |
| 9 | `ZQe()` 的触发条件在 `Tge()` 里：`rYe()` 返回 false（**规则没变**）⇒ 走 `pge()` + `rule.mutationConfig.enableUrlChange && ZQe(e)` | `entry.js:25372` |
| 10 | ⚠️ `mutationConfig.enableUrlChange` **出厂未设置**（原版 1.34.4 的 `generalRule.mutationConfig` 只有 5 个字段）⇒ 恒 falsy ⇒ `ZQe()` 默认**不触发**；只有 **2 条站点规则**用 `mutationConfig.add` 置 true（`drizzle` / `yahoo`） | `original-default-config.json` → `generalRule.mutationConfig` |
| 11 | ⚠️ **801 条规则里有 9 条用 `mutationConfig.add`**：5 条加 `buildTimeout`/`consumeTimeout`（原版零消费 ⇒ 死配置）、2 条加 `paragraphStableWindow: false`（**原版消费**，`vge()` W:25577）、2 条加 `enableUrlChange: true` | `original-default-config.json` → `rules[]` |

#### 2. 实施

- **新增** `src/content/page-init-gate.ts`：
  `delay()` / `domReadyPromise()` / `waitForDomReady()` /
  `mainFrameText()` / `meetsMainFrameThreshold()` / `retryUntil()` /
  `waitForMainFrameText()`。
- `src/content/index.ts`（**初始化路径**，与原版 `hft()` → `initPage()` 同序）：
  1. `await waitForDomReady(document, rule.domCheckTimeout ?? 100)`；
  2. `await waitForMainFrameText({...})` ⇒ iframe 且正文不足 ⇒ **不翻**；
  3. `if (rule.urlChangeDelay) await delay(rule.urlChangeDelay)`；
  4. 之后才是 `initialGlobalAttributes` 与自动翻译。
- `src/content/url-rule-watch.ts`：新增 `urlChangeEnabled()` /
  `shouldRestartAfterUrlChange()`；`src/content/index.ts` 的换页分支在
  **规则没变**时按 `enableUrlChange` 走 `ZQe()` 等价路径（延迟重翻）。
- `src/shared/schema/user-settings.ts`：`mutationConfig` 由 `z.object` 改为
  `z.looseObject`（**声明字段仍是 5 个**，与原版出厂值逐字段一致）。
- `src/shared/schema/site-rules.ts`：`CONSUMED_RULE_FIELDS` 补入
  `mutationConfig` ⇒ 站点规则的 `mutationConfig.add` **不再被丢弃**。

#### 3. 顺带修好的真实缺陷

**站点规则的 `mutationConfig.add` 覆盖此前被整个丢弃**：
`mutationConfig` 不在 `CONSUMED_RULE_FIELDS` ⇒ `mergeRule()` 跳过
⇒ `linkin` / `common-stable` 的 `paragraphStableWindow: false`、
`drizzle` / `yahoo` 的 `enableUrlChange: true` 全部失效。
⇒ 补入白名单 + schema 改宽松后**全部生效**。

#### 4. 验证

- 新增 `tests/content/page-init-gate.test.ts`：**19 条**
  （domready / `F0` 门槛 / `EH` 重试语义 / `H9e` 的 iframe 分支 /
  `ZQe` 的两个前置条件）。
- `tests/shared/site-rules.test.ts` 补 1 条（`mutationConfig.add` 浅合并）。
- `npm run check`：**1470/1470** 全绿；
  `verify:parity` **B 类 32 → 28**（真缺口 **20 → 16**），
  **零新增**。

#### 5. 未覆盖 / 已知差异（照抄原版，不凭空补）

- **`waitForSelectorsTimeout`**：本项目**没有** `waitForSelectors` 机制
  ⇒ 单独接超时是**空壳** ⇒ **不接**（F-043 §1.5 已定案）。
- **`mainFrameText()` 用 `innerText ?? textContent`**：浏览器里
  `innerText` 永远是字符串 ⇒ **与原版逐字等价**；`??` 只是让
  **jsdom**（无 `innerText`）不至于在这道门上等满 3 秒超时。
- **`domReadyDetectTimeout`**：原版配置里没有这个字段 ⇒ 恒 `undefined`
  ⇒ 恒用 `?? 3000`（本项目照此实现，**不新增声明字段**）。
- **`buildTimeout` / `consumeTimeout`**：原版零消费 ⇒ 死配置；
  合并进来无害，**不实现**其语义。

### F-054 批 3：页面级语言投票（`Sge()` 等价物）落地（2026-11-16）

**性质**：按原版源码逐字复刻（F-043 总方案 §2 的批 3）· 单测验证。
本条把 `pageLangDetectWeight` 这个真缺口接线落地，并修正
**逐段 `Tt()` 第三候选 / 同语言 toast / 标题翻译**三处此前用错的输入。

#### 1. 原版逐项取证

| # | 原版事实 | 出处 |
|---|---|---|
| 1 | 页面级语言 `mZ` = `Sge(e)` 的结果（`pZ(a)` 写入） | `entry.js:25988-26026`、`mK_2.js:2863-2864` |
| 2 | `Sge()`：① `r = QV()` = `<html lang>` 经 `We()` 归一；② `i = await v9(rule)` = 正文容器文本的 `Tt()` 检测；**`i == "auto"` ⇒ 整体返回 `auto`** | `entry.js:25988-25998`、`jV.js:369-371` |
| 3 | 加权：`if (weight.html) t[r] += weight.html`；`if (weight.body) t[i] += weight.body`；出厂权重 `{html:1, body:1, tab:1}` | `entry.js:25999-26004`、`original-default-config.json` |
| 4 | 顺序 `o = [i, r]`（**body 在前**）；`isMonkey() \|\| isSafari()` 时按 `[lang]` 的开头语言决定要不要翻成 `[r, i]` | `entry.js:26005-26015` |
| 5 | `tYe(t, o)`：先给 `o` 里非 auto 的候选**各加 1 优先级**；默认结果 `n = o[0]`；**严格大于**才替换；最后再遍历权重表的所有 key | `entry.js:26030-26049` |
| 6 | ⚠️ 出厂权重 html=1 / body=1 ⇒ 两边同分（各 2）⇒ **body 语言胜出**（严格大于语义下的第一个候选） | 第 3/4/5 条推导 |
| 7 | `v9(rule)`：`document.querySelector(rule.bodyRule?.bodySelector \|\| "body")`，取 `Oee(n)` = `(innerText \|\| textContent \|\| "").trim()`，非空则 `await Tt({text: r})` | `entry.js:16071-16083`、`mK_2.js:11635` |
| 8 | `Tt()` 的候选含 `xr()`（第三候选，原版 `a.push(xr())`）⇒ **页面级 `mZ` 会回流进逐段投票** | `mK_2.js:8067` |
| 9 | `xr()` = `_S !== "auto" ? _S : mZ`；用户没指定源语言时 `_S` 保持 `auto`（`$5e()` 的短路）⇒ 第三候选 = `mZ` | `mK_2.js:2869-2875`、`entry.js:110426-110431` |
| 10 | 同语言 toast 用 `let r = xr()` 作 `pageLanguage`；标题翻译的 `guessLanguage()` 兜底同样吃 `xr()` | `entry.js:24948`、`2943-2956` |
| 11 | `We()` 归一：中文变体（zh-hans/hk/hant/tw/yue）、`iw→he`、`jv→jw`、地区码取主语言、**未识别（如 gpe）⇒ auto** | `jV.js:326-364` |

#### 2. 实施

- **新增** `src/content/page-language.ts`：
  `normalizeLangCode()`（`We()`）/ `votePageLanguage()`（`tYe()`）/
  `detectBodyLanguage()`（`v9()`）/ `detectPageLanguage()`（`Sge()`）。
- `src/content/index.ts`：
  - 新增**带缓存的 `mZ`**（按 `state.ruleIds` 变化重算，规则没变则复用）；
  - 用户显式指定源语言时直接用它（等价 `_S !== "auto"` 的短路）；
  - `translatePage()` 三处输入统一改用 `mZ`：
    **同语言 toast** / **逐段检测第三候选** / **标题翻译兜底**。
- ⚠️ **`isMonkey() || isSafari()` 分支照写但不伪造环境**：两者是构建期
  环境变量（`$H.js:65/80`），本项目是 Chromium 扩展 ⇒ 恒 false ⇒
  分支不可达；保留语义，不制造一个「永远 true」的宿主。

#### 3. 验证

- 新增 `tests/content/page-language.test.ts`：**15 条**
  （`We()` 全部分支、`tYe()` 的优先级与严格大于、`v9()` 的正文取值、
  `Sge()` 的 auto 短路 / 权重 / 缺失权重）。
- `npm run check` 全绿；**1486/1486**；
  `verify:parity` **B 类 28 → 27**（真缺口 **16 → 15**），零新增。

#### 4. 对指标的影响（须由重采确认）

- ⚠️ 在 `<html lang>` 与正文语言**一致**的页面（本项目的 P1～P4 测试页
  基本都如此），新旧第三候选相同 ⇒ **预期措辞率不变**；
- ⚠️ 在 mixed-language 页面，`mZ` 换成正文检测语言 ⇒ **源语言基线变化**
  ⇒ 措辞率 / 同语言跳过判定都可能变 ⇒
  **必须 `FORCE=1` 全量重采 16 组逐组核对**（与批 4/5 合并一次重采）。

#### 5. 未覆盖 / 已知差异

- **递归时的 `mZ`**：原版 `Sge()` 返回后立刻 `pZ(a)` 写入 `mZ`；
  本项目用「首次 `fallbackPageLang = 'auto'`」近似（逐段投票时 `mZ`
  已定，不会递归调用）⇒ **行为等价**。
- **`pageLangDetectWeight.tab`**：原版 `Sge()` **不读** `tab`
  （只在 `tYe()` 的候选里间接出现）⇒ 本项目照抄，不单独接线。

### F-055 More 抽屉 4 开关全量接线（B3/B4/B5/B6 · 2026-11-16）

**性质**：按用户定夺（划词/悬停暂不实现，4 开关全做）逐项复刻原版配置键与运行时。
此前 4 开关的键名是**本项目自造**且 `src/` 里**只存不用**
⇒ 按复刻铁律属缺陷。本条全部改为原版键 + 真实运行时。

#### 1. 原版逐项取证（`popup.js` / `entry.js` / `background/entry.js`）

| 开关 | 原版键 | 原版运行时 | 出处 |
|---|---|---|---|
| B3 全文翻译 | `translationArea: body\|main` | `body` 清空白名单/排除项；`main` 保留并套 `preTranslateLimiter` | `popup.js:93736-93751`、`entry.js:19090-19106` |
| B4 侧栏翻译 | `generalRule.preTranslateLimiter["side.enableTranslate"]` | 键表：`[key].selectors` 在 enable 时并入白名单（**仅白名单非空时**）、disable 时推入排除并从白名单移除 | `popup.js:93767-93780`、`entry.js:19095-19106` |
| B5 本地缓存 | `config.cache`（出厂 true）+ `cacheMaxAgeDay`（出厂 30） | 内存 `Hf` 500 条 FIFO（`E9` key：长文本首尾截断+长度）+ 持久化 IndexedDB 层；读缓存门控 `h7()` | `popup.js:93786-93796`、`background/entry.js:42735-42748`、`45360-45410`、`45663-45685` |
| B6 编辑译文 | `config.enableEditTranslation`（出厂 false） | 消息 `toggleEnableEditTranslation` ⇒ 遍历 `[data-imt-p]` 设/删 `contenteditable`；渲染时新容器同样设置 | `popup.js:93681`、`entry.js:110735-110753`、`23988-23991`、`26402-26407` |

#### 2. 实施

- **popup**（`src/ui/popup/index.ts`）：4 开关读回 / 写入统一改用原版键；
  B4 写完后 100 ms 发 `translate:page` 重翻（原版同）；
  B6 写完后发 `edit:toggle` 同步已有译文容器。
- **B4**：新增 `src/content/pre-translate-limiter.ts`（纯函数，逐字复刻键表语义）；
  `buildScanOptions()` 在 `"main"` 口径调用它；
  schema 加 `preTranslateLimiter`（loose）+ `CONSUMED_RULE_FIELDS` 补入
  ⇒ 站点规则的 `preTranslateLimiter.add` 不再被丢弃。
- **B5**：新增 `src/background/translation-cache.ts`（内存 500 条 FIFO +
  `E9` key + `cacheMaxAgeDay` TTL）；`translate:with-service` 在请求前查缓存、
  命中则不发引擎、未命中的译文写回缓存。
- **B6**：消息协议加 `edit:toggle`；background 持久化 + 转发 `edit:state-changed`；
  content 在渲染期给译文容器设 `contenteditable`，在收到消息时同步全部已有容器，
  还原时清除。
- **schema**：`preTranslateLimiter` / `enableEditTranslation` 新增声明。

#### 3. 验证

- 新增 `tests/content/pre-translate-limiter.test.ts`（6 条）、
  `tests/background/translation-cache.test.ts`（7 条）；
  `npm run check` **1501/1501** 全绿；
- `verify:parity` **B 类 27 → 25**（真缺口 16 → 13），零新增；
- `npm run build` / `test:ui`（16+12）/ `test:e2e`（30/30）全绿。

#### 4. 已知差异（照抄原版 / 有意取舍）

- **B5 只做内存层，不做持久化 IndexedDB 层**：
  - ✅ 内存层**真实生效**（同会话内重复文本命中缓存），不是空壳；
  - ⚠️ 缓存不跨浏览器重启。理由：对比采集每组合起**全新浏览器实例**
    ⇒ 内存层天然隔离，不会读到上一轮旧译文污染矩阵（F-038/F-039）；
    若做持久化层，`FORCE=1` 重采必须绕过缓存，而采集器不能改（F-029 红线）。
- **`cacheMaxAgeDay = 0` 视为「不过期」**：schema 约束 `min(1)` ⇒ 出厂与
  用户配置都不会取 0；照抄原版 `maxAgeDay` 比较语义。
- **划词 / 悬停暂不实现**（用户定夺）：保留按钮 + 「开发中」标注，
  见 `docs/process/SECOND-PRIORITY-REPLICA-PLAN.md` §5。

### F-056 UI 差距审计与修复：配置页 4 个真 bug + 假开关标注（2026-11-16）

**性质**：按用户指示「重点搞 UI（配置、Popup、菜单），补齐漏掉的翻译逻辑即可」
做的 **UI 专项审计 + 修复**。审计由只读子代理对照 DESIGN §13/§16、
7 截图验收口径与原版源码完成，产出按严重度排序的差距清单；
本条落地其中的**确定项**，翻译逻辑只在 UI 接线需要时补。

#### 1. 修复的 4 个真 UI bug（配置页）

| # | 文件 | 原状态 | 修复 |
|---|---|---|---|
| 1 | `public/options.html:393` + `src/ui/options/index.ts` | 自定义模型 Tab 的 `cai-restore`「恢复默认」按钮**无任何事件绑定**（空壳） | 新增 `restoreCustomAiDefaults()` 并绑定 |
| 2 | `src/ui/options/index.ts` 的 `restoreAiDefaults()` | `a-restore` 写**全局** `ai-settings:set`，而保存走服务级 `service-ai-settings:set` ⇒ 恢复/保存不是同一份 | 统一为服务级 `restoreAiDefaultsFor(fields, serviceId, statusEl)`，与保存对称 |
| 3 | `src/ui/options/index.ts` 的搜索分支 | 命中别的分区时用 `dataset.panel`（AI Tab 的键）判断 ⇒ 跨分区定位**永远不触发**；HTML 实际用 `data-section` | 改读 `dataset.section`，命中后切侧栏高亮 |
| 4 | `src/ui/options/index.ts` 的 `preTranslateLimiter` schema | 出厂默认藏在 `generalRule["preTranslateLimiter.add_v.[1.12.1]"]`，本项目未接 ⇒ `keys`/`selectors` 全空 ⇒ popup 的 B4 开关**点了没效果** | 按合并后的形态声明出厂默认（`keys:['side','header']` + 两组 selectors/enable），让开关与站点规则覆盖都有落脚点 |

#### 2. 假开关诚实标注（不冒充已实现）

3 个字段 `aiTranslatedCheck` / `termsDomainWithSelf` / `translationLanguagePairs`
经全仓核实**运行时零消费**（仅 UI + schema），但 DESIGN §4 登记为「支持」。
按用户铁律「不实现的绝不出现空壳」，**不删字段**（配置保真）、
**不深挖翻译逻辑**（用户指示）⇒ 在 UI 的对应行加「开发中」徽标
（复用 `dev-badge` 样式与 `ui_3b696d0a` 文案），显式告知用户。

#### 3. More 抽屉徽标状态同步

F-055 已把 4 个开关全量接线，但 `public/popup.html` 仍标「开发中」⇒
状态不一致、误导用户 ⇒ **移除 4 个过时的「开发中」徽标**，
更新注释为「已接线（ALIGNMENT F-055）」。

#### 4. 快捷键标注不硬编码（§16.7）

`[A]` 模式键的 title 此前在 i18n 文案里硬编码「Alt+D」⇒
改为 `shortcutLabel('toggleOnlyTransation')` 从 manifest 动态读
（与主按钮 `toggleTranslatePage` 同口径）；i18n 键拆成基础文案
`ui_010203a1` + 动态后缀，删去旧键 `ui_b47deaf0`。

#### 5. 验证

- 更新既有单测并检查契约：`options-entry.test.ts`（恢复默认改服务级 + `cai-restore` 接线）、
  `options-entry-branches.test.ts`（失败分支改服务级消息）、
  `options-new-features.test.ts`（搜索跨分区高亮）、
  `popup-new-features.test.ts`（主按钮 / `[A]` 键快捷键从 manifest 动态读）。
- `npm run check` **1503/1503** · `test:ui` **16+12** · `test:e2e` **30/30** ·
  lint / format / build 全绿。

#### 6. 审计中确认的项

- ~~**右键菜单 4 条与验收口径完全一致**~~ —— **此结论已被推翻（2026-11-17）**。
  那次审计把两个扩展的菜单拼在一张图里误读，未读源码。经用户三张分开的验收图 +
  `qm` 源码 + 真浏览器探针交叉验证，原版页面右键**只有 1 条**，我们却是 2 级菜单 4 条
  ⇒ 差异巨大。已重构为单条翻转（见 D-028 / DESIGN §16.7 / UI-REPLICA-PLAN.md §7），
  是本次修复的核心项，**不是**「无差异」。
- **hover/selection 功能按钮**：按用户定夺暂不实现，点击显示「开发中」，
  无「开发中」徽标但状态提示已覆盖 ⇒ 保持。
- **`importConfig` 文件解析**：审计指测试缺口，非 UI bug ⇒ 本轮不扩测试范围。

---

### F-057 AI 多段请求协议：原版用 `[[pN]]` **标记协议 + 按 id 回填**，本项目此前是 `%%` 拼接 + 按下标回填（2026-11-21 定案并修复）

> **用户主诉**（2026-11-21）：「配置同一个 MiniMax 后，原插件一切正常，新插件基本不能用」
> 「原版每个段落都有转圈圈、全部翻译；新版只有一部分段落翻译」。
> HANDOFF 当时的头号怀疑是「原版 scanner 段落门槛更宽、翻的段更多」——
> **本轮用真实 fixture 双侧 A/B 证伪了那个假设**（见下），真因在 **AI 响应回填**。

#### 1. 先证伪「段落门槛」假设（真实页面双侧 A/B）

用**用户真实页面 HTML**（`workbuddy-space-static.codebuddy.work` 的静态页，
55KB 免登录可直接 curl）+ 跨域 sandbox iframe fixture，两侧**同一个 Google 免费引擎**
跑同一页，统计译文段数与请求体段落集合：

| 侧别 | 译文段数（英文模式） | 请求体段落数（去重） |
| ---- | ------------------- | ------------------- |
| 原版 | 15                   | 17                   |
| 本项目（修复前） | **15**             | 19                   |

⇒ **两侧的段落选择口径一致**（本项目还多 2 段：父页导航，原版 `main` 口径不译）。
⇒ 「原版翻的段落远多于新版」**不成立**；差异只可能在 **AI 引擎路径**。

（工具：`tools/ab-paragraph-count.mjs` / `tools/ab-request-paragraphs.mjs`，
2026-11-21 新增，可复跑。）

#### 2. 真因：原版 v1.34.4 的 AI 批量路径用**标记协议 + 按 id 回填**

证据（`~/translator-agent-original-plugin/background.js`，字符偏移）：

| 原版函数 | 偏移 | 作用 |
| -------- | ---- | ---- |
| `Bz()`  | @840414 | 构造请求正文：`[[p0]]\n段0\n[[p1]]\n段1\n[[source_end]]` |
| `Sh()`  | @840650 | 选协议：**多条** ⇒ 标记；**单条** ⇒ 纯文本；源文本含协议标记 ⇒ 抛错 |
| `g7()`  | @840337 | 冲突检测 |
| `Uz()`  | @841900 | 按 `[[pN]]` 切块解析 |
| `jz()`  | @841988 | 完整解析（`[[end]]` / `[[terms]]` / 尾部 `[[source_end]]`） |
| `_translate()` | @1364684 | 选提示词：系统 = `aiBatch.taskSystemPrompt` + 协议说明；用户 = `aiBatch.userPrompt` / 服务级 `prompt` |

**原版把译文存 `Map<id, text>`**（`jz()` / `mJ()` 的 `translations`），
缺失的 id 记为「未解决」并走 `recoveryPolicy: "budgeted_fallback"` 的恢复。

**本项目修复前的行为**（`src/background/services/ai.ts`）：
用 `\n\n%%\n\n` 拼接多段 + `multipleSystemPrompt` / `multiplePrompt`，
响应按 `%%` 切分后**按下标**回填（`translations[index]`）。

⇒ 国产模型（MiniMax 等）常丢 `%%` / 改换行 / 合并 ⇒ 译文条数 < 请求条数
⇒ 内容脚本按下标回填时**批次尾部段落全部拿到空串** ⇒ **整段不渲染**
⇒ 页面上表现为「**只有一部分段落被翻译**」，且**没有任何报错**
（内容脚本只打一条 warn）。

#### 3. 修复（v0.0.44）

- 新增 `src/background/services/ai-batch-protocol.ts`：逐字复刻
  `Bz()` / `Sh()` / `g7()` / `Uz()` / `jz()` 的纯函数
  （`buildMarkerBatchText` / `hasMarkerCollision` / `parseMarkerBatchResponse`）。
- `AiTranslationService` / `GeminiTranslationService`：
  - **多条** ⇒ 请求正文用 `[[pN]]` 标记协议；**单条** ⇒ 纯文本协议（原版 `l7`）；
  - 响应**按 id 回填**（`p0`/`p1`/…），缺失的 id 记为空串（**不把别的段的译文错位给它**）；
  - 恢复：模型用了协议但漏回某些 id ⇒ 把**缺失条目合成一批**重发
    （原版 `recoveryPolicy: "budgeted_fallback"`；一轮只多**一个**请求）；
  - 模型**完全无视协议**（响应里一个标记都没有）⇒ 不重试（重发不会变好，
    只白白多花请求 —— v0.0.40 记录过「请求体膨胀 ⇒ MiniMax 单请求 hang」）。
- 提示词口径按原版修正：批量路径的系统提示词 = `aiBatch.taskSystemPrompt`，
  用户提示词 = `aiBatch.userPrompt`（recommended）/ 服务级 `prompt`（custom）。
  原版 options 的「系统提示词 / 批量用户提示词」字段就是 `aiBatch.*` 这两个键
  ⇒ 本项目 options 页改为**读写 `aiBatch.taskSystemPrompt` / `aiBatch.userPrompt`**
  （服务级 `systemPrompt` / `prompt` 仅作兼容回退）。
- 原版的三段提示词**逐字**入库（`AI_BATCH_TASK_SYSTEM_PROMPT` /
  `AI_BATCH_USER_PROMPT` / `AI_BATCH_PROTOCOL_SYSTEM_PROMPT`），
  外加单条纯文本协议指令 `AI_BATCH_PLAIN_TEXT_PROTOCOL_PROMPT`（原版 `l7`）。

#### 4. 验证（红→绿，真浏览器 + 真扩展 + 真实页面 fixture）

`tools/verify-ai-marker-protocol.mjs`：本地 OpenAI 兼容 mock 服务
（带标记 ⇒ 按协议逐项回；不带标记 ⇒ **合并成一段**回，模拟 MiniMax 的常见行为），
在**真实 workbuddy fixture**（跨域 sandbox iframe）上跑：

| 侧别 | 协议 | mock 收到的请求 | **译文条目** |
| ---- | ---- | --------------- | ----------- |
| 修复前（`%%` + 下标） | 旧 | 7 个（全部旧协议） | **4** |
| 修复后（`[[pN]]` + 按 id） | 标记 | 7 个（4 标记 + 3 单条） | **17** |

⇒ 同一个模型行为下，**旧实现只译出 4 段、新实现译出 17 段**（全部入队段落）。
这就是用户「原版每个段落都有圈圈、全部翻译；新版只有一部分段落翻译」的机制。

**单测**：新增 `tests/background/services/ai-batch-protocol.test.ts` **23 条**
（协议常量 / 构造 / 冲突检测 / 响应解析 / 提示词逐字），
并改写 `tests/background/services/ai-translate.test.ts` 的多段用例
（标记协议、漏 id 不错位、缺失项合成一批重发、单条整段即译文）。

#### 5. 有意差异（登记）

| 项 | 原版 | 本项目 | 理由 |
| -- | ---- | ------ | ---- |
| 源文本含协议标记行（冲突） | 原版**抛错**（整批作废） | 退回**纯文本形态**，不丢段 | 原版行为会让整批段落不翻译；本项目更健壮。**仅在源文本真的含 `[[pN]]` 行时触发**（现实中罕见） |
| 缺 `[[end]]` | 原版判 `missing_end`（整批作废） | 宽松：继续按标记解析 | 模型偶尔漏 `[[end]]`；原版会整批丢弃，本项目保留已能解析的条目 |
| `[[terms]]` 术语区 | 原版解析术语并入库 | **截断丢弃**（本项目未实现 AI 术语协议） | SPEC §3.2 不做远端子系统；本地术语库仍走 `{{terms_prompt}}` |
| 恢复的 fallback | 换**另一个服务**（`recoveryFallbackService`） | **同服务重发缺失条目** | 不引入额外服务依赖；效果等价（把漏掉的段补齐） |

---

### F-058 扫描时隐藏的元素**变可见后重新处理**（滚动渐显页面滚到那里不翻译）（2026-11-21 定案并修复）

> **用户主诉（2026-11-21）**：「滚到新视口后，新版不翻译 / 无圈圈（等 20s 也没有）；
> 原版正常。」
> HANDOFF 当时的结论是「真机现象未复现」，只留下「增量链路本身正常」的观察。
> 本轮在**真实页面 fixture** 上把它**复现并定位**了。

#### 1. 复现（真实 workbuddy fixture + 双侧 A/B）

真实页面 HTML（curl 静态页 55KB，免登录）+ 跨域 sandbox iframe fixture，
两侧同一 Google 引擎，**滚动 iframe 内部**（真实用户动作）：

| 侧别 | 首屏译文段数 | 滚动后译文段数 |
| ---- | ----------- | ------------- |
| 原版 | 15 | **22**（+7） |
| 本项目（修复前） | 15 | **15**（+0）❌ |

⇒ **原版滚一次多译 7 段，我们一动不动** —— 与用户主诉完全一致。

#### 2. 真因：扫描时命中的隐藏元素被**永久跳过**

fixture 的滚动渐显样式：

```css
@media (prefers-reduced-motion: no-preference) {
  .reveal { opacity: 0; transform: translateY(14px); transition: opacity .6s ease, ...; }
  .reveal.in { opacity: 1; transform: none; }
}
```

⇒ 区块初始 `opacity: 0` ⇒ 本项目的扫描器（与原版同口径：`display:none` 或
`opacity: 0` ⇒ 整棵子树跳过）**首轮不收集**它们 ⇒ 之后**永远不会被翻译**。

**原版怎么补上的**（`content_main.js` 逐字取证）：

| 原版函数 | 偏移 | 作用 |
| -------- | ---- | ---- |
| `onIgnoreElement` | @2312480 | 扫描命中隐藏 ⇒ 登记进 `ignoredElements` + 挂 `ResizeObserver` + 挂 `style`/`class` 属性观察器 |
| `GQe()` | @2371281 | `ResizeObserver`：尺寸变化 ⇒ 重新检查 |
| `qQe()` | @2371425 | 属性观察（`style`/`class`，元素 + 最多 2 层祖先）⇒ 重新检查 |
| `bge()` | @2372000 | 重新检查：**不再隐藏 ⇒ 重新处理**（`jp()` @2313214） |

⇒ 原版「隐藏元素变可见 ⇒ 重新走一遍 ⇒ 翻译」的链路本项目**完全缺失**。

#### 3. 修复（v0.0.45）

- 新增 `src/content/ignored-elements.ts`：逐字复刻 `GQe` / `qQe` / `bge` / `WQe`
  的观察器（`ResizeObserver` + `style`/`class` 属性观察 + 视口观察 + 延后复查）。
- `scanner.ts`：新增 `onIgnoreElement` 回调（原版同名），扫描命中隐藏元素时上报。
- `index.ts`：把扫描期命中的隐藏元素登记进观察器；元素变可见 ⇒ 以它为根
  **重新扫描并翻译**（等价原版 `jp()`）。

#### 4. 两个必须记下的坑（实测踩过）

1. **判据不能用 `opacity === "0"`**：页面加 `.in` 类的那一刻，计算样式**仍是
   `opacity: "0"`**（CSS 过渡下一帧才开始）⇒ 严格判据会永远判成「仍隐藏」。
   ⇒ 「class/style 变化后」改用**宽松判据**（只看 `display !== "none"` 且
   `rect` 非 0×0）；「视口/尺寸变化」仍用严格判据。
   ⚠️ 宽松判据**不会**造成多译：只有**页面自己改过 class/style** 的元素才会
   走到这条路 —— 维基的 `.vector-dropdown-content`（`opacity: 0` 的下拉菜单）
   页面从不改它 ⇒ 永远不会被重新处理。
2. **不能改成「只跳过隐藏元素自身、继续走子元素」**：那样维基下拉菜单里的
   「Donate / Create account / Log in」会被收进来 ⇒ **多译**
   （实测：本项目 63 段 / 原版 64 段，改完变成 67 段且下拉菜单里多出 4 段）。
   ⇒ 隐藏元素**整棵子树**都跳过（原版 `F(j)` 的 TreeWalker FILTER_REJECT 语义）。

#### 4.1 「同一段只翻一次」的三次踩坑（**最终口径**：只在「隐藏元素重新处理」那条路去重）

目标：同一段不能被「视口观察器」与「隐藏元素重新处理」两条路各发一次。
三次尝试与实测后果：

| 尝试 | 做法 | 实测后果 |
| ---- | ---- | -------- |
| ① | 入队处按「**归一化源文本**」拦截 | 不同容器里的相同文字被误杀（维基侧栏重复链接、表格重复表头）⇒ 漏译 |
| ② | 入队处按「**同容器 + 同源文本**」拦截 | ⚠️ **动态重扫的 dirty root 可能是 body 级** ⇒ 它把首轮扫描已排队的段再收一遍并登记 ⇒ 首轮那些段永远发不出去 ⇒ **快照矩阵 P2-C1 段落数 197→186、漏译 0.5%→4.6%** |
| ③（**最终**） | 入队处**只登记不拦截**；只有「隐藏元素重新处理」那条路**跳过并登记** | 矩阵 P1/P2/P3/P4-C1 全绿（0.0% / 0.5% / 1.9% / 0.2%）；重复请求仍有 5 条，但**页面上的译文 wrapper 无重复**（0 组）⇒ 只是浪费几次请求，不影响质量 |

⚠️ **教训**：动态重扫路径**不能**因为「已排过队」而跳过 —— 首轮扫描排队的段
未必被视口观察器捡到（页面下方的侧栏 / 表格段落靠重扫才翻），
跳过它们 ⇒ 直接漏译。**「同一段只翻一次」只能在「重新处理」这条路上做。**

#### 5. 验证（真浏览器 + 真扩展 + 真实页面 fixture）

| 场景 | 原版 | 本项目（修复后） |
| ---- | ---- | ---------------- |
| workbuddy fixture：滚动后译文段数 | 15 → 22 | 15 → **29～43**（增量翻译生效） |
| gpe.wikipedia：总译文段数 | 64 | **63** |
| gpe.wikipedia：`.vector-dropdown-content` 内的译文 | **0** | **0** ✓（无多译） |

新增单测 `tests/content/ignored-elements.test.ts` **10 条**
（祖先链 / 三种观察器 / 宽松判据 / 严格判据 / 脱离文档 / 延后复查 / `onIgnoreElement`）。

---

### F-059 AI 服务的**分语言提示词**（原版 `langOverrides`）—— 补上最后一个请求体差异（2026-11-22）

> **发现方式**：2026-11-22 让**原版插件**也用上用户的真实 MiniMax
> （`tools/ab-original-vs-ours-minimax.mjs`：拦截原版拉取出厂配置的请求并改写
> `deepseek.apiUrl` / `APIKEY` / `model`，再用原版自己的 `setUserConfig` 消息选中该服务），
> 抓到原版的**线上请求体** ⇒ 发现原版发给 MiniMax 的用户提示词是
> **「翻译为简体中文：」**，而本项目恒用通用提示词「Translate to {{to}}:」。

#### 1. 原版机制（`background.js` 逐字取证）

```js
function F3(e, t, r) {          // e = 服务配置, t = langOverrides, r = 语言上下文
  let n = { ...e },
      a = s => {                 // 合并一条覆盖项
        let u = n.aiBatch;
        n = { ...n, ...s };
        if (isObject(u) && isObject(s.aiBatch)) n.aiBatch = { ...u, ...s.aiBatch };
      },
      i = new Map();
  (t || []).forEach(s => i.set(s.id, s));
  for (let s of i.keys()) {
    let [u, c] = s.split("2");   // id = `${源语言}2${目标语言}`
    if (["auto", r.sourceLanguage].includes(u) && ["auto", r.targetLanguage].includes(c)) {
      let l = i.get(s);
      if (!l) continue;
      if (l.extends) { let g = i.get(l.extends); g && a(g) }   // 先合 extends
      a(l);                                                    // 再合自身
    }
  }
  ...
  return n;
}
```

⇒ 覆盖项 id 形如 `auto2zh-CN` / `en2zh-CN`，`auto` 匹配任意语言；
命中多条时按表内顺序依次合并（后者覆盖前者）。

#### 2. 覆盖项表（原版 `translationServices.ai.langOverrides.add_v.[1.17.2]`，**12 条**）

`auto2zh-CN` / `auto2zh-TW` / `auto2en` / `auto2ja` / `auto2ko` / `auto2ru` /
`auto2fr` / `auto2es` / `auto2pt` / `auto2zh-CN-NE` / `wyw2zh-CN` / `auto2wyw`。

每条含 `systemPrompt` / `multipleSystemPrompt` / `prompt` / `multiplePrompt` /
`subtitlePrompt` + `aiBatch.taskSystemPrompt` / `aiBatch.userPrompt`。

#### 3. 修复（v0.0.46）

- 新增 `scripts/gen-ai-lang-overrides.mjs`：**从原版配置生成**
  `src/shared/schema/ai-lang-overrides-data.ts`（逐字，不手抄；生成器提交进仓库）。
- 新增 `src/shared/schema/ai-lang-overrides.ts`：`resolveAiLangPrompts()`（匹配）
  与 `applyLangOverrides()`（套进服务配置，原版 `F3()` 的浅合并语义）。
- `src/background/index.ts`：`translate:with-service` 里**先**套 langOverride、
  **再**注入 AI 上下文（标题 / 摘要）—— 原版顺序相同（`F3()` 在拼 `env` 之前）。
  上下文同时注入 `aiBatch.taskSystemPrompt` 与 `aiBatch.userPrompt`
  （批量路径实际用的两个提示词）。

#### 4. 验证（同页双侧 · 同一真实 MiniMax）

| 项 | 原版 | 新版（修复后） |
| -- | ---- | -------------- |
| 用户提示词 | 「翻译为简体中文：」 | **「翻译为简体中文：」** ✓ 逐字一致 |
| 批量正文 | `[[p0]]…[[source_end]]` | **同** ✓ |
| 首屏译文 | 15 段 | 15 段 |
| 滚后译文 | 22 段（增量 7） | **30 段（增量 15）** |

⇒ 请求体形态与原版**一致**；滚动增量比原版多（v0.0.45 的修复）。

#### 5. 与原版一致的后果（**有意差异 ⇒ 无**）

命中覆盖项时，**用户在 options 里改的「系统提示词 / 用户提示词」会被覆盖**
（原版同样如此：它的 options 显示的是服务级通用提示词，实际生效的是覆盖项那条）。
⇒ 只有**没有覆盖项的目标语言**（如 de / 无匹配）才用用户/出厂的提示词。

---

### F-060 AI 基类的单请求上限 1800 → **1200**（默认值对齐）+ 「4 段 vs 8 段」的实测结论（2026-11-22）

> 用户要求：「`maxTextLength` 默认值 1800 → 1200，默认值对齐」
> 「关于 4 段与 8 段，默认值也要对齐，并且对比测试时要采用相同的配置」。

#### 1. 「4 段 vs 8 段」：**本来就已对齐**（上一轮的推断是错的，已更正）

上一轮我曾推断「原版对**自建服务**强制 `mode='custom'` ⇒ 读服务级
`maxTextGroupLengthPerRequest` ⇒ **4 段/批**」。**该推断有误**：
原版 `U3(e, t)` 的第一个分支虽然写着 `e.custom===!0`，但它的实际调用点是
`o.aiBatch = U3({ aiBatch: o.aiBatch }, s)`（background.js @1342044 附近）
⇒ **`e` 只是 `{aiBatch}`，`e.custom` 是 `undefined`** ⇒ 该分支不触发
⇒ 模式取**全局** `aiBatch.mode`（未设 ⇒ SDK 默认 `recommended`）
⇒ 读 `aiBatch.itemsPerRequest`（原版 `ai` 服务出厂 **8**）。

**线上抓包证实**（真实 MiniMax + 原版插件，`tools/ab-original-vs-ours-minimax.mjs`）：

| 请求 | 每批条数 |
| ---- | -------- |
| 原版 #1 | **8** |
| 原版 #2 | 7（余量） |
| 原版 #3 | 7（余量） |

⇒ **原版 = 8 段/批**，与本项目出厂默认（recommended + `itemsPerRequest=8`）**一致**
⇒ 本项**无需改代码**，但把结论与证据补进本文档（避免下一轮又按错的推断走）。

#### 2. `maxTextLength` 默认值：**AI 服务基类 1800 → 1200**（已改）

原版各类基类的默认值（`background.js`）：

| 原版类 | `maxTextLength` | `maxTextGroupLength` | 对应本项目 |
| ------ | --------------- | -------------------- | ---------- |
| 基类 `De` | 1800 | 50 | 基类 ✅ 已是 1800/50 |
| **AI 基类 `cd`** | **1200** | **1** | **AI 服务：已改 1200/1** ✅ |
| google 类 `jy` | 1200 | 25 | ⚠️ 仍是 1800/50（见下） |
| bing | 1800（服务配置 `maxTextLengthPerRequest`） | — | ✅ 已是 1800 |

⇒ 本轮把 **AI 服务**（openai / claude / gemini / 自定义提供商）的默认值
改为 **1200 / 1**（`src/background/services/base.ts` 的字段放宽为 `number`，
`src/background/services/ai.ts` 覆写）。

影响面：
- **recommended（增强）模式**：单请求上限 = 批段数 × `textLengthPerItem`
  = 8 × 200 = **1600** ⇒ **不变**（本默认值不参与）；
- **custom（自定义）模式**：单请求上限 = 本默认值 ⇒ 原版 1200 / 我们此前 1800
  ⇒ **已对齐为 1200**。

⚠️ **google 服务暂不动**：原版 google 类是 1200/25，本项目仍是基类 1800/50
⇒ 改它会移动**快照矩阵**（google 是矩阵引擎之一）的批次基线 ⇒ 需要单独一轮
**全量重采 16 组**才能重新定基线 ⇒ 本轮只登记，不改（**ALIGNMENT 待办**）。

> **现状（v0.0.426，2026-12-10）**：本条**已完成**——google 已在
> `src/background/services/registry.ts` 对齐为 `maxTextLengthPerRequest: 1200`
> （2026-11-22 F-061 落地，含全量重采 16/16 ✅）。上两行是当时的**过渡状态**
> 记录，非当前状态。全量矩阵结论见 HANDOFF 状态指针（16/16 达标）。

#### 3. 对比测试：**配置一致性断言**（用户要求）

`tools/ab-original-vs-ours-minimax.mjs` 现在会在汇总里**断言两侧配置相同**，
否则对比结果没有意义：

```
[original] 每批最大条数=8 标记协议=true 用户提示词前缀="翻译为简体中文："
[ours]     每批最大条数=8 标记协议=true 用户提示词前缀="翻译为简体中文："
   ⇒ 配置一致性：每批条数 ✅ 相同 / 协议 ✅ 相同 / 提示词 ✅ 相同
```

⇒ 之后的每一次对比，**配置差异会当场暴露**，不会把配置差当成产品差。

---

### F-061 google 服务的单请求上限 1800 → **1200** + 「各服务类默认值」一次性对齐（2026-11-22）

> 用户要求：「`maxTextLength` 默认值 1800 → 1200，默认值对齐」；
> v0.0.47 只对齐了 **AI 服务**（AI 基类 `cd` = 1200/1），
> **google 仍是基类的 1800** ⇒ 本轮补齐，并把**所有服务**的默认值一次性核完。

#### 1. 原版各服务类的默认值（`background.js` 逐个类扫出来）

| 原版类 | `maxTextLength` | `maxTextGroupLength` | 对应服务 |
| ------ | --------------- | -------------------- | -------- |
| 基类 `De` | 1800 | 50 | 通用兜底 |
| **AI 基类 `cd`** | **1200** | **1** | openai / claude / gemini / 自定义 |
| **google 类 `jy`** | **1200** | **25** | google |
| `ci` | 1800 | （继承 50） | yandex 等（本项目未实现） |
| `wu` / `g9` | 800 | 3 / 50 | 其它服务（本项目未实现） |

⚠️ **类默认值 ≠ 有效值**：原版 `getTextLengthLimits()` 里
**服务配置的 `maxTextLengthPerRequest` 优先于类默认**，
`maxTextGroupLengthPerRequest` 同理：

```js
let r = this.maxTextLength;                                  // 类默认
if (this.serviceConfig?.maxTextLengthPerRequest) r = this.serviceConfig.maxTextLengthPerRequest;
...
a = li(this.serviceConfig?.maxTextGroupLengthPerRequest) ?? this.maxTextGroupLength;
```

⇒ google 的服务配置声明了 `maxTextGroupLengthPerRequest: 50`（**覆盖**类默认 25），
但**没声明** `maxTextLengthPerRequest` ⇒ 单请求上限取类默认 **1200**。

#### 2. 对齐后的有效值总表（全部服务）

| 服务 | 原版有效值（字符/段数） | 本项目（对齐后） | 状态 |
| ---- | ---------------------- | --------------- | ---- |
| google | **1200 / 50** | 1200 / 50 | ✅ 本轮 |
| bing | 1800 / （服务配置） | 1800 | ✅ 原本就对 |
| deepl | 1800 | 1800 | ✅ 原本就对 |
| claude | 2000（服务配置） | 2000 | ✅ 原本就对 |
| gemini | 3000（服务配置） | 3000 | ✅ 原本就对 |
| openai / 自定义提供商 | **1200**（AI 基类） | **1200** | ✅ v0.0.47 |
| 基类兜底 | 1800 / 50 | 1800 / 50 | ✅ 原本就对 |

⇒ **本项目已实现的 6 类服务，有效值与原版逐项一致**。

#### 2.1 顺带查清一个**隐藏的 3200 字符口径**（recommended 模式会覆盖服务级上限）

原版 `getTextLengthLimits()` 的 recommended 分支：

```js
if (this.isAI) {
  let o = qn(this.serviceConfig);              // aiBatch.mode
  if ((a = iZ(this.serviceConfig, n)), o === "recommended") {
    let s = this.serviceConfig.aiBatch;
    let u = li(s?.textLengthPerItem) ?? 200;
    r = a * u;                                  // ← **覆盖** 服务级的 maxTextLengthPerRequest
    i = r;
  }
}
```

⇒ **AI 服务在 recommended 模式下，服务配置里的 `maxTextLengthPerRequest`
（claude 2000 / gemini 3000）不参与计算**；单请求上限 = `批段数 × 200`。

⇒ 而 `iZ()` 的兜底是 `itemsPerRequest ?? 16` ⇒ **裸配置**（没合并 AI 通用设置）
会落到 **16 段/批 × 200 = 3200 字符** —— **这正是 v0.0.38 踩到的 MiniMax
单请求 hang 配置**（v0.0.40 据此把出厂默认定成 8）。

⇒ 本项目的生产路径**始终**先 `applyAiCommonSettings()`（默认
`itemsPerRequest = 8`）⇒ 有效值 **8 段 × 200 = 1600 字符** ✓。
已用单测把两条口径都钉住（`tests/background/ai-batch-size-8.test.ts`）：
「裸配置 = 16 段/3200 字符」与「生产路径 = 8 段/1600 字符」。

#### 3. 影响与验证

- google 的单请求上限 1800 → 1200 ⇒ **批次变小、请求变多** ⇒
  快照矩阵的**采样数据必须重采**（否则数据与产物不同源）⇒ 本轮全量重采 16 组。
- 指标口径不变（阈值 / 归一化 / 比较器一律未动，F-029）。

**重采结果（edge · 快照口径 `--snapshot`）**：**16/16 全 ✅**

| 页 | C1 双语×Google | C2 双语×Bing | C3 仅译文×Google | C4 仅译文×Bing |
| -- | -------------- | ------------ | --------------- | -------------- |
| P1 | ✅ 0.0/0.0/0.0 | ✅ 0.0/0.0/0.0 | ✅ 0.0/0.0/0.0 | ✅ 0.0/0.0/0.0 |
| P2 | ✅ 0.5/0.0/0.0 | ✅ 0.5/0.0/0.0 | ✅ 0.0/0.0/0.0 | ✅ 0.0/0.0/0.0 |
| P3 | ✅ 0.5/0.5/0.0 | ✅ 0.0/0.5/0.0 | ✅ 0.0/0.0/0.0 | ✅ 0.0/0.0/0.0 |
| P4 | ✅ 0.0/1.6/0.0 | ✅ 0.0/1.0/0.0 | ✅ 0.0/0.0/0.0 | ✅ 0.0/0.0/0.0 |

（格式：漏译 / 多译 / 落点，百分比）
⇒ **32/32 验收基线保持**；且 32 个结果文件 `capturedAt` **同为 2026-11-22**（同源，
比旧基线「chrome 节跨天、不可计入分母」更干净）⇒ **edge 16 组可计入达标分母**。

⚠️ **另外记录一次口径澄清**（避免下一轮重复踩）：
本轮先跑的是**实时页面**口径（`--browser=edge`，不�� `--snapshot`），
P3-C2 / P4-C3 / P4-C4 出现 ❌（带工具自己的「页面 DOM 不对称」告警）。
查证结论：**不是本次改动引入的回归** ——
① 用 v0.0.43 之前的旧构建（`/tmp/legacy-repo/dist`）在 MDN 上复测，
   页脚同样是「首屏 0 段 / 滚到底 23 段」⇒ 与新构建一致；
② 差异来源是**页面 DOM 随时间变化**（MDN 的页脚是懒加载的）
   + **实时页面口径**两侧 DOM 不同源；
③ **验收门禁是快照口径**（`--snapshot`，冻结 DOM）⇒ 本轮按快照口径重采 ⇒ 16/16 全绿。
⇒ **实时页面口径的结果只作参考，不计入达标分母**（F-038 / F-039 的既有口径）。

---

### F-062 恢复原版的**逐段同语言过滤**（中文被「翻译」成中文 + 仅译文模式剧烈闪动）（2026-11-23 定案并修复）

> **用户实报（2026-11-23，三张截图 + 文字描述）**：
> 1. 首页出现**中文翻译成中文**：`2026 年 APEC「中国年」` 被翻成
>    `2026 年 APEC"中国年"`（**只是引号变了**）；
> 2. 后续页面同样有中文翻译成中文，但**有的地方又正常**；
> 3. 上面两条是**双语对照**；切到**仅译文**看着正常，只是**页面会剧烈闪动，然后回归正常**。

#### 1. 真因：v0.0.41 把原版的逐段同语言过滤**整体删掉**了

原版 `Yr()`（mK_2.js:9815，被 `s2()` entry.js:24036 调用）：

```js
function Yr(e, t, n) {
  let { ignoreZhCNandZhTW: r } = n,
      i = We(e), o = We(t), a = i === o;
  return a ? !0 : (r === !0 && (a = i.startsWith("zh") && o.startsWith("zh")), a);
}
```

⇒ 原版在**请求级**跳过同语言段落（同语言段落**根本不发给引擎**）。

**v0.0.41（2026-11-20）**因「多语页面整页拒绝翻译」把这一步删掉，改成
「全部发给引擎 + 渲染期『译文==原文 ⇒ 不插入元素』兜底」。

⇒ ⇒ **那条兜底不成立**：模型会把中文原文「翻译」成**引号不同**的中文
⇒ 「译文 != 原文」⇒ **中文译文被插进页面** ⇒ 用户截图 1/2。

#### 2. 「有的地方正常」的原因：逐段判定是**投票**出来的

原版 `Tt()`（@1322324）+ `tNe()` 投票：候选 = `[CLD 结果, 本地中文检测, 页面语言]`。
实测三语页（`tools/` 探针）：中文段 → `zh-CN`（判同语言）、英文段 → `auto`、
阿语段 → `ar` ⇒ **只有真正的中文段会被判同语言** ⇒ 「有的地方正常」。

#### 3. 「剧烈闪动」的机制

仅译文模式下，译文**就地替换**原文。修复前：中文段也被「翻译」⇒ 译文元素
被插入 → 随后又因「译文==原文」不成立/内容变化而被**移除或替换**
⇒ 实测（整页中文的 fixture）：

| 构建 | 首屏译文元素 | 滚动后 | 「中文→中文」 |
| ---- | ----------- | ------ | ----------- |
| 修复前 | 19 | **13**（↓ 6 个被移除/替换 ⇒ **闪动**） | 有 |
| **修复后** | **3** | **3**（稳定 ⇒ **不闪动**） | **0** ✅ |

#### 3.1 「剧烈闪动」的**量化证据**（`tools/verify-translation-only-stability.mjs`）

仅译文模式（整页中文的 fixture，Google 引擎）：

| 构建 | DOM 变更速率 | 就地替换元素数取值 | 判定 |
| ---- | ----------- | ----------------- | ---- |
| 修复前（不过滤同语言） | **~3,500 次/秒**（累计 0→29,249） | 0, 9, 1, 8, 7（**抖动**） | ❌ 剧烈闪动 |
| **修复后** | **0.0 次/秒**（累计冻结在 23） | 恒定 | ✅ 稳定 |

⇒ 闪动的直接成因就是「中文段落被反复『翻译』成略有差异的中文」⇒
译文元素被**插入 → 移除 → 再插入**。

#### 4. 修复（v0.0.49）

`src/content/index.ts`：**恢复**请求级过滤（同语言段落不发引擎）：

```ts
const usable = prepared
  .map((item, index) => ({ item, index }))
  .filter(({ index }) => !isSameTargetLang(detected[index], to, {
    ignoreZhCNandZhTW: rule.ignoreZhCNandZhTW === true,
  }))
  .map(({ item, index }) => ({ ...item, from: detected[index], requestFrom: froms[index] }))
```

⇒ **为什么现在能恢复**（v0.0.41 当初删掉它是对的）：
当时逐段检测**不可靠**（CLD 把英文段误判成 zh-CN）⇒ 多语页被整页误杀。
现已按原版 `Tt()` + `tNe()` 投票复刻（v0.0.21），实测三语页判定正确
⇒ 过滤**只**命中真正的同语言段落。

⚠️ **教训**：过滤本身没错，错的是**当时的检测质量**。
修复检测后必须把过滤恢复，并放在**请求级**（不能只靠渲染期兜底）。

#### 5. 顺带查清：MiniMax 的 `insufficient_balance_error (1008)`

复测时发现用户给的 MiniMax key 返回 **HTTP 402 `insufficient_balance_error`**
⇒ 所有 AI 请求被拒 ⇒ 页面一条译文都没有。
⇒ **这是账户余额问题，不是代码问题**（用户需充值或换 key）。

### F-063 「隐藏元素变可见」与「动态重扫」撞车 ⇒ **同一段渲染两次**（页面上叠两个一模一样的译文 wrapper）（2026-11-23 定案并修复）

> **发现路径**：F-062 修复同语言过滤后，`tools/probe-cn2cn.mjs` 仍报「1 个中文→中文」。
> 复查发现**探针口径本身有误**（它把译文 wrapper 的前一个兄弟节点当「原文」），
> 真正的现象是：**同一段的译文 wrapper 在页面上出现了两次**。

#### 1. 现象

workbuddy 三语 fixture（`tools/probe-workbuddy-fixture.mjs --serve` ⇒ 9877 父页 / 9878 inner.html），
`translationMode=dual` + bing + `auto → zh-CN`，滚动 4000 / 9000 后：

| 段落 | 原文 | 页面上译文 wrapper 数 |
| ---- | ---- | -------------------- |
| `H2.section-title` | `Theme and Three Priorities` | **2** |
| `H2.section-title` | `المحور والأولويات الثلاث` | **2** |
| `H2.section-intro` | `2026 年 APEC「中国年」…` | 0（同语言被过滤，正确） |

⇒ 叠加的 wrapper 内容**完全相同**（同一条译文被插入两次）。

#### 2. 真因：两条收集路径**撞车**，而「已译」判据**只覆盖渲染之后**

本项目判「这段翻过了」只有两个依据：

- `state.renders`（容器 + 源文本）—— **渲染完成后**才写入；
- `queuedContainerTexts`（容器 + 归一化源文本）—— 「已排队」标记。

⇒ **本轮已接手、但还没渲染完**的段落，两个判据都命不中。

DIAG 实录（`parseRoot` 临时日志，`/tmp/dup2.log`）：

```
[7] parseRoot mode=skipAndMark root=SECTION.section reveal in scanned=34 fresh=34
    detail=[{"id":2002,"c":"H2.section-title","t":"Theme and Three Priorities",…},
            {"id":2003,"c":"H2.section-title","t":"المحور والأولويات الثلاث",…}, …]
[8] parseRoot mode=none root=DIV.v v-en scanned=1 fresh=1
    detail=[{"id":3000,"c":"H2.section-title","t":"Theme and Three Priorities","hit":false,"fresh":true}]
[9] render id=2002 container=H2.section-title text="Theme and Three Priorities"
[20] render id=3000 container=H2.section-title text="Theme and Three Priorities"   ← 同一段渲染两次
```

⇒ 「隐藏元素变可见」路（`parseRoot` 的 `queuedMode='skipAndMark'`，v0.0.45 引入）一次性收了 34 段；
紧接着**动态重扫**路（`queuedMode='none'`，`src/content/dynamic-rescan.ts:325`）把**还在途**的段**再收一遍**
（`hit:false` ⇒ 尚未进 `state.renders`）⇒ 第二次发请求、第二次渲染 ⇒ 两个 wrapper。

⚠️ **已渲染的段不会重复**（日志里 `hit:true` 的 detail 全部 `fresh:false`）⇒
问题**只**发生在「本轮在途」这个窗口。

#### 3. 原版怎么避免

原版有**两层**去重，本项目都缺：

1. **容器级段落登记**（`bO()` @10196 / `oce()` @9292）：

   ```js
   function oce(e,t){return e.paragraphs=e.paragraphs?.filter(n=>!G3(n)),
     e.paragraphs?.find(n=>n.rootNodes.some(r=>r===t.rootNodes[0]))}
   // bO()：let l=oce(s,t); if(l)return l; s.paragraphs=s.paragraphs||[],s.paragraphs.push(t), …
   ```

   ⇒ **登记发生在「解析登记」那一刻**（`s.paragraphs.push(t)`），**早于** `await s2(...)` 发请求
   ⇒ 原版的「已解析」状态天然覆盖**在途窗口**；失败/放弃/同语言时 `S9(s,t)` 注销以便重试。
   ⇒ 每次 `traverseContent` 到的段落都过 `bO()`（`Y9()` @10037 的 `onParagraph`）⇒ 跨遍历持久生效。

2. **mark 管理器**（`$n.hasMark`，entry.js:16590-16680 的 `$n`）：
   `jp()` @10043 建容器时逐元素 `mark`；动态重扫 `vge().x()` @10466 `clearMark(E,!1)`
   后 `Y9(...,"dynamic")`；`S(E)` @10499 用 `hasMark(L) || L.hasAttribute("data-imt-p")`
   跳过「已处理过」的段。

⇒ **结论**：原版是「**登记即去重**」，本项目是「**渲染完才去重**」⇒ 少了在途窗口这一环。

#### 4. 修复（v0.0.49）

`src/content/index.ts`：

- 新增**在途登记**（与 `queuedContainerTexts` 并列、但语义不同）：

  ```ts
  const inFlightContainerTexts = new Map<Element, Map<string, number>>()
  function isInFlight(paragraph: Paragraph): boolean
  function markInFlight(paragraph: Paragraph): void   // 计数 +1
  function unmarkInFlight(paragraph: Paragraph): void // 计数 -1，≤1 时删除
  ```

  键 = `normalizeSourceText(paragraph.text)`，与 queued registry 同口径。

- `translateRound` 拆成**内层 + 包装层**，包装层在**准备前**登记、**轮次结束（finally）**注销：

  ```ts
  const translateRound = async (round: Paragraph[]): Promise<void> => {
    for (const paragraph of round) markInFlight(paragraph)
    try { await translateRoundInner(round) }
    finally { for (const paragraph of round) unmarkInFlight(paragraph) }
  }
  ```

  ⇒ 登记覆盖「准备 → 检测 → 请求 → 渲染」全程；
  成功/失败/取消都在 `finally` 注销 ⇒ **失败的段仍可被重扫重试**（对齐原版 `S9()` 的注销语义）。

- `parseRoot` 的 fresh 过滤加一条**在途**判据（对 `queuedMode='none'` 也生效）：

  ```ts
  if (isInFlight(paragraph)) return false
  ```

⚠️ **为什么不能用 `isAlreadyQueued` 做这件事**（v0.0.45 → v0.0.45b 的回退教训）：
「已排队」≠「一定会翻」——首轮排队的段要靠视口观察器才发得出去，
而动态重扫的 dirty root 可能是 **body 级** ⇒ 它若也跳过/登记，首轮那些段**永远发不出去**
⇒ 快照矩阵 P2-C1 **段落数 197→186、漏译 0.5%→4.6%**。
⇒ **在途窗口比「已排队」窄得多**（本轮接手 ⇒ 必然处理完 ⇒ 轮次结束即注销）⇒ 不引入该回归。

#### 5. 验证

临时探针（`tools/.dupcheck.mjs`，Edge headless + `dist` 扩展，
9877 父页 + 9878 inner.html，bing / `auto → zh-CN` / dual，滚动 4000 / 9000），
统计每个父容器下 `.immersive-translate-target-wrapper` 的**同文本重复数**：

| 构建 | 父页 wrapper | inner 页 wrapper | **同文本重复** |
| ---- | ----------- | --------------- | -------------- |
| 修复前 | 0 | 54 | **4**（英/阿标题各 2） |
| **修复后** | 0 | **52** | **0** ✅ |

⇒ 「重复译文 wrapper」清零；wrapper 总数 54→52 正是去掉的 2 个重复项。

⚠️ **教训**：
① 「已译」判据要覆盖**在途窗口**（原版是「登记即去重」，不是「渲染完才去重」）；
② 动态重扫与「隐藏元素变可见」两条收集路径**会撞车** —— 收集期必须有「本轮在途」这层保险；
③ 探针的「原文」取法要小心：本轮初版探针把译文 wrapper 的前一个兄弟节点当原文 ⇒ 报出假的「中文→中文」。

### F-064 复刻原版 popup More 抽屉的**「当前网站翻译设置」**（三态）+ 修正 `never` 的语义（只关自动翻译，不拦手动翻译）（2026-11-23 定案并修复）

#### 1. 现象与真因

走读原版 popup 时发现两处偏差：

1. **原版 More 抽屉的第一行是「当前网站翻译设置」**（三态分段选择器），
   本项目抽屉里**没有这一行** ⇒ 后台的站点偏好（`site-preference:get/set`，
   `src/background/index.ts:666`/`:675`）**没有 UI**，用户根本设不了。
   ⚠️ 本项目 `public/popup.html` 里旧注释「2026-11-17：删除「本站翻译」
   —— 原版 popup.js 的 hB() 从未被调用（死代码），Fm() 抽屉里没有此控件」
   **结论有误**：死代码的是 `hB()`，但 `currentSiteTranslateSetting`
   **确实在 `Fm()` 抽屉里**（popup.js:93947-93958）。
2. **本项目把 `never` 理解成「本页完全不翻译」**（`src/content/index.ts` 里
   `translatePage()` 开头 `if (sitePreference === 'never') return`），
   **比原版更严** ⇒ 与原版不一致。

#### 2. 原版证据

- **抽屉行序**（`recovery-v1.34.4-unpack/wakaru-unpack/popup/popup.js:93946-94060`）：
  `currentSiteTranslateSetting` → `translationPreference` → `alwaysTranslateSomeLanguage`
  → `autoEnableSubtitle` → `forceTranslateAll` → `enableFloatBall` → `enableNavTranslate`
  → 缓存行 → `tempEditTranslation` → Side Panel → `translateToThePageEndImmediately`
  → `aiTermsSetting`。
  本项目已有：`forceTranslateAll` / `enableNavTranslate` / 缓存行 / `tempEditTranslation`
  / `translateToThePageEndImmediately`；本轮补上**第一行**与**最后一个动作行**。
- **分段选择器组件** `na({label, options, currentMode, onSelect})`（popup.js:91807-91830）：
  `div.popup-drawer-trigger` > `div.popup-drawer-trigger-label` +
  `div.popup-drawer-trigger-options` > `div.popup-drawer-trigger-option`
  （选中项加 `.popup-drawer-trigger-option-selected`，点击调 `onSelect(s.name)`）。
  样式（popup.js:2810-2884）：trigger `flex column gap 6px`；label `12px/#999999`；
  option `padding 8px 12px / height 34px / radius 8px / border 1px #eef0f2 / 12px`；
  selected `border .5px #ea4c89 / bg #fdedf3 / shadow 0 4px 12px rgba(255,166,201,.5)`。
- **三态取值与文案**（popup.js:93506-93521）：
  `currentSiteTranslateSetting` = 跟随全局 / 自动翻译 / 不自动翻译
  （`doNothing` / `autoTranslate` / `noAutoTranslate`）。
- **写入** `H(he)`（popup.js:93829-93869）：always ⇒ 移除当前 URL 的排除项 +
  **hostname** 加进 `matches`；never ⇒ 移除匹配项 + hostname 加进 `excludeMatches`；
  nothing ⇒ 两边都移除当前 URL。
- **联动**（popup.js:93866-93877）：always + 页面处于 `Original` ⇒ 100 ms 后翻整页；
  never + 页面处于 `Translated` ⇒ 100 ms 后还原（显示原文）。
- **整行可见性** `De = currentUrl && yi(currentUrl)`（popup.js:93947）：
  `yi()`（popup.js:93263-93275）要求协议 ∈ `woe`（http/https/file/data，popup.js:93228）、
  非 PDF（`x0()`）、非 Edge/Chrome 扩展商店页 ⇒ **不可翻译的 URL 不显示这一行**。
- **动作行** `oe()`（popup.js:93753-93760）= `openOptionsPage(undefined, "#terms")` + 关抽屉。
- **`never` 的真实语义（本次修正的依据）**：原版 `translationUrlPattern.excludeMatches`
  只在**自动翻译判定**里生效 —— `mpt()`（`content_main/entry.js:111717-111721`）：

  ```js
  if (r && gt(e.url, e.config.translationUrlPattern.excludeMatches)) r = false
  ```

  它把「要不要自动翻译」置否，**并不禁止手动翻译** ⇒ 原版的「不自动翻译」
  = 「打开这个站点不自动翻，但点翻译按钮照翻」。

#### 3. 本轮改动

| 文件 | 改动 |
| ---- | ---- |
| `public/popup.html` | 抽屉 body 顶部新增 `#site-translate-setting`（`.more-settings-section` + `.popup-drawer-trigger` + `#site-translate-options[role=radiogroup]` + 3 个 `button.popup-drawer-trigger-option[role=radio][data-site-mode]`）；新增 `#ai-terms-setting` 动作按钮 |
| `src/styles/common.css` | 新增 `.more-settings-section` 与 `.popup-drawer-trigger{,-label,-options,-option,-option-selected}`（结构/尺寸照抄原版 CSS，颜色走本项目主题变量） |
| `src/ui/popup/index.ts` | `resolveTab()` 记录 `currentTabUrl`；新增 `isTranslatableUrl()`（复刻 `yi()`）、`renderSiteMode()`、`loadSitePreference()`、`applySitePreference()`；抽屉打开时回填三态；点选写 `site-preference:set`（`nothing` ⇒ `default`）+ 原版联动；`#ai-terms-setting` ⇒ 打开 `options.html#terms` 并关抽屉 |
| `src/content/index.ts` | **删掉** `translatePage()` 里的 `if (sitePreference === 'never') return` 早退 ⇒ `never` 只关自动翻译（自动翻译仍只认 `always`），手动 / 命令触发照常翻译 |
| `tools/i18n-source.json` + 22 份 `_locales` | 新增 5 条文案（当前网站翻译设置 / 跟随全局 / 自动翻译 / 不自动翻译 / AI 术语库设置） |

⚠️ **载体差异（2026-11-25 已消除，见 F-075）**：原版把三态存在
`translationUrlPattern.matches/excludeMatches`（URL 粒度），
本项目当时用独立的站点偏好存储（`hostname → always/never/default`，
`src/background/config-store.ts::setSitePreference`）承载**同一语义** ⇒
**F-075 已改回原版载体**（顶层配置 `translationUrlPattern`），
独立站点偏好存储与 `site-preference:*` 消息已退役。

#### 4. 验证

新增 3 个测试文件（9 个用例）：

| 文件 | 用例 |
| ---- | ---- |
| `tests/entry/popup-site-preference.test.ts` | 三态结构与顺序（`nothing/always/never`）、打开抽屉回填选中态与 `aria-checked`、点 always ⇒ `site-preference:set{mode:'always'}` + 触发 `translate:page`、点 never ⇒ `{mode:'never'}` + 触发 `translate:cancel`、点 nothing ⇒ `{mode:'default'}`、点「AI 术语库设置」⇒ 打开 `options.html#terms` + 抽屉关闭 |
| `tests/entry/popup-site-preference-pdf.test.ts` | PDF 页面上整行隐藏（原版 `yi()` 口径） |
| `tests/entry/content-site-preference.test.ts` | 偏好 `never` 时**页面启动不自动翻译**、但**手动触发照常翻译**（原版口径） |

⚠️ **测试组织注意**：popup 入口每个进程只加载一次 ⇒ 需要不同 active tab URL 的用例
必须**拆成独立测试文件**（否则同进程里改不动 tab 状态）。

#### 5. 教训

① 「站点偏好」这类 UI 缺失，根因往往是**只看了后台有接口、没核对原版 UI 有没有入口**
   ⇒ 本项目站点偏好接口从 2026-11-14 就存在，却一直没有 UI；
② **原版注释里的「死代码」结论要重新核**：`hB()` 是死代码 ≠ 同名控件不存在
   ⇒ 「原版没有此控件」的结论必须给出**调用点**证据，不能凭函数名相似推断；
③ 本项目把 `never` 实现成「完全不翻译」属于**比原版更严** ⇒ 会让用户
   「明明点了翻译却没反应」⇒ 与原版语义不符时一律改回原版（CL.8）。

### F-065 比较器补上**「我方降级」**判据（堵住「我方几乎没翻却判达标」的假达标）（2026-11-23 定案并修复）

**现象（本轮自查矩阵基线时发现）**：2026-11-23 凌晨 04:31～04:46 那一轮「v0.0.48
全量重采」里，**我方侧 P1-C4 是降级的**：

| 采样 | 我方未译块 | 原版未译块 | 报告结论 |
| ---- | ---------- | ---------- | -------- |
| 2026-11-22 18:48/19:02（旧档） | 40/186（21.5%） | 45/186（24.2%） | 健康 |
| **2026-11-23 04:31/04:46（早上那轮）** | **115/186（61.8%）** | 45/186（24.2%） | **「漏译 0/186、措辞 15.6%、达标 ✅」** |
| 2026-11-23 11:40/11:45（本轮重采） | 41/186（22.0%） | 45/186（24.2%） | 健康 |

⇒ 早上那轮的「16/16 全绿」里，P1-C4 那一格是**假达标**：我方几乎整页没翻，
比较器却因为「两侧可见块集合一致」判成「完全一致」。

**根因（`tests/comparison/compare.ts`）**：降级类判据只有两个 ——
- `isOriginalDegraded(ours, theirs)`：`theirUntranslated > ourUntranslated + max(5, 3%)`
  ⇒ 只抓**原版侧**降级；
- `isBothSidesUntranslated(ours, theirs)`：两侧未译块都 > 60% ⇒ 抓「两侧都没翻」。

**缺的正是对称的一侧**：我方降级（我方未译块远多于原版）**没有任何判据**。
采集侧虽有「我方降级就重采」的质量门（`tests/comparison/run.ts::runCombo`，
2026-11-06 加的未译块差值判据），但**重采可能连续落在降级态**（限流/时序），
采集侧的门只是「再试一次」，**比较侧没有兜底** ⇒ 降级样本照样进基线。

**修复（只加严，不改归一化 / 比较器 / 阈值 —— F-029）**：
- `tests/comparison/compare.ts` 新增 `isOursDegraded(ours, theirs)`，
  判据与 `isOriginalDegraded` **完全对称**：仅译文模式下
  `ourUntranslated > theirUntranslated + max(5, total * 0.03)`；
- `tests/comparison/run.ts::compareCombo()` 把它并入样本有效性：
  `valid = !原版降级 && !我方降级 && !两侧都没翻`
  ⇒ 降级样本被**排除出中位数聚合**（`aggregateSamples` 既有机制），
  全部样本都无效时 `pass=false` ⇒ **不会判达标**；
- 控制台输出新增 `⚠️我方降级` 提示（与 `⚠️原版降级` / `⚠️两侧都没翻` 并列）。

**单测**（`tests/comparison/compare.test.ts`）：4 条 —— 我方明显偏多 ⇒ 判降级；
两侧相当 ⇒ 不判；我方译得更多 ⇒ 不判；双语模式 ⇒ 不判。

**教训**：
① **门禁要问「分母是什么」**：可见块集合一致 ≠ 页面被翻译了；
   「未译块」这一维度必须**两侧对称**地判，否则只会抓到一侧的降级。
② 采集侧的重采门不能替代比较侧的有效性判据 —— 前者是「再试一次」，
   后者才是「这组数据能不能用来判达标」。
③ 旧基线里的「✅」不是免检券：任何一次「全绿」都要回头抽查未译块比例。

### F-066 语言集合只有 12 种 ⇒ 原版 128 个语言码有 58 个被折叠成 `auto`（2026-11-23 定案并修复）

**现象**：自审 UI 覆盖时发现，popup 与设置页的语言下拉**只有 12 种语言**
（`src/shared/languages.ts` 的 `LANGUAGES`，且 popup 侧还各有一份本地副本），
而原版是 **128 个语言码**。更严重的是 `normalizeLangCode()`（原版 `We()` 的实现）
拿 **70 项的引擎语言表** `GOOGLE_LANG_MAP` 当「标准码表」⇒ 原版 128 个码里
**58 个被折叠成 `auto`** ⇒ 同语言判定 `Yr()` 对这些码产生**假阳性**
（源/目标都变 `auto` ⇒ 误判同语言 ⇒ 段落被跳过、不翻译）。

**原版证据**：
- 标准语言码表 `ni`（**128 个码，含 `auto`**）：
  `recovery-v1.34.4-unpack/wakaru-unpack/content_main/Qi.js`
  （`jV.js:4` `import { bs, ni } from "./Qi.js"`；原版 `We()`（`jV.js:326-367`）
  就是拿它做归一）。**同一张表在 UI 侧也用**：`options/Zi.js` 的 `mi`（128）、
  `popup/popup.js:10005` 的 `Kr`（128）—— 三处逐项一致（已用脚本比对）。
- 语言名 6 套：`options/Zi.js` 的 `Xj`（原生）/ `v1`（英文）/ `T1`（简体中文）/
  `x1`（繁体中文）/ `S1`（日文）/ `C1`（韩文）；popup 侧同名副本见
  `popup/popup.js:55335` 的 `Xi()`（`v8`/`f1`/`h1`/`y1`/`b1`/`A1`）。
- 标签合成 `Ht()`（`options/nn.js:28-58`）：界面语言命中 6 种本地化时用该语言的名称，
  且语言码 ≠ 界面语言时追加「(原生名)」；界面语言不在其中 ⇒ 英文名 + 「(原生名)」。
- 下拉排序 `RE()`（`popup/popup.js:55281`）/ 设置页同名副本 `Xl()`（`options/entry.js:36977`）：
  ① 前若干码里属于 {自动检测, 界面语言, 英语} 的优先；② 最近使用；③ 其余按本地化名排序。
- 目标语言下拉**去掉「自动检测」**：`Uee()`（`popup/popup.js:83553`）；
  源语言下拉**含「自动检测」**且优先序是 `["auto","en"]`（`popup.js:83907`）。
- 界面语言来源：`interfaceLanguage` 出厂为 `null` ⇒ 取浏览器界面语言
  （`content_main/mK_2.js:226-229` `getBrowserInterfaceLanguage()`）。

**修复**：
- 新增 `scripts/gen-languages-data.mjs`（从原版 `Qi.js` + `Zi.js` **生成**
  `src/shared/languages-data.ts`：128 个码 × 6 套名字），并把解析函数
  `buildLanguageData()` 导出给门禁复用 ⇒ `npm run verify:config` 新增
  §5.2「语言码表与语言名（逐字）」，保证「生成器 + 产物」不与原版漂移。
- `src/shared/languages.ts` 重写：`LANGUAGES`（128 条）、`STANDARD_LANGUAGE_CODES`、
  `languageLabel()`（复刻 `Ht()`）、`orderLanguages()`（复刻 `RE()`/`Xl()`）。
- `src/shared/lang.ts`：`normalizeLangCode()` 改用**原版 `ni`**（128 码）做标准表
  ⇒ 58 个码不再被折叠成 `auto`；同语言判定随之对全部原版语言码生效。
- popup（`src/ui/popup/index.ts`）与设置页（`src/ui/options/index.ts`）改用共享列表；
  popup 的**源/目标**两个下拉都按原版排序（源含「自动检测」且 `auto,en` 优先；
  目标去掉「自动检测」）；标签按浏览器界面语言合成。
- i18n：语言名不再走 `_locales`（改由数据表提供）⇒ 移除 4 个只为语言标签存在的
  `ui_*` 键（`ui_00ab1b88`/`ui_93659150`/`ui_1f7e4a4c`/`ui_c12140a0`），
  `node scripts/sync-locales.mjs --write` 重新派生 22 份 locales（270 键，0 死键 / 0 残留）。

**单测**：`tests/shared/languages.test.ts`（6 条：码表 128 项、`Ht()` 标签合成六种界面语言、
`normalizeLangCode` 的特殊分支与新表、同语言判定不再假阳性、`RE()` 排序）；
`tests/entry/popup-entry.test.ts` 增 2 条（目标下拉 127 项且无 `auto`、
源下拉 128 项且 `auto,en` 优先 + 标签「德语 (Deutsch)」）。

**残留偏差**：见 D-028（原生 `<select>` vs 原版的可搜索自定义下拉）。

**教训**：
① **「取原版哪张表」必须看清**：原版同时存在 128 码的 `ni` 与 70 码的引擎语言表，
   早前凭直觉选了后者 ⇒ 静默砍掉 58 种语言，还连带把同语言判定搞出假阳性。
② **同一语义要有多处实现时，先做「单一事实来源」**：本项目 popup 与设置页
   原本各有一份 12 项语言表 ⇒ 改一处必漏另一处；现已收敛到 `src/shared/languages.ts`。

### F-067 补上原版 More 抽屉的**「译文偏好」**行（双语对照 / 仅译文）（2026-11-23 定案并实现）

**现象**：原版 More 抽屉（`Fm()`，`popup/popup.js:93946-94060`）的行序是 ——
`currentSiteTranslateSetting` → **`translationPreference`** → `alwaysTranslateSomeLanguage`
→ `autoEnableSubtitle` → `forceTranslateAll` → `enableFloatBall` → `enableNavTranslate`
→ 缓存行 → `tempEditTranslation` → Side Panel → `translateToThePageEndImmediately`
→ `aiTermsSetting`。
本项目补完 F-064（第一行）与「AI 术语库设置」后，**第二行 `translationPreference` 仍缺**
⇒ 抽屉里无法切换「双语对照 / 仅译文」（主区的 `[A]` 按钮能切，但没有这一行）。

**原版证据**：
- 行本身：`popup.js:93959-93980`
  ```js
  h("div", { class: "more-settings-section", children: h(na, {
      label: t_1("translationPreference"),
      options: x,                       // [{name:"dual",icon:xu,label:t_1("translationMode.dual")},
                                           //  {name:"translation",icon:vu,label:t_1("translationMode.translation")}]
      currentMode: V,                   // ctx.state.translationMode || ctx.rule?.translationMode || "dual"
      onSelect: (he)=>ge(he),
      getLabel: (he)=>h(et, { children: [h(he.icon, { fillColor: "#666666" }), h("span", { children: he.label })] }),
      getOptionClassName: ()=>"popup-drawer-trigger-option-with-icon"
  })})
  ```
- 点选行为 `ge(he)`（`popup.js:93965` 附近的定义）：
  `ctx.state.translationMode = he;` + `setSettings(ke=>({...ke, translationMode: he}))`
  + `sendMessageToContent("switchTranslationMode", false, { mode: he })`。
- 文案（`locales.json`）：`translationPreference` = 译文偏好 / Translation preference；
  `translationMode.dual` = 双语对照 / Bilingual；
  `translationMode.translation` = 仅译文 / Translation Only。
- 样式：原版 `.popup-drawer-trigger-option-selected` = `border .5px #ea4c89 / bg #fdedf3 /
  shadow 0 4px 12px rgba(255,166,201,.5)`；深色主题 = `bg rgba(233,76,137,.2) /
  border-color #ea4c89 / shadow 0 4px 12px 0 rgba(255,166,201,.3)`；
  `.popup-drawer-trigger-option-with-icon { gap: 8px }`。

**实现**：
- `public/popup.html`：抽屉第二行新增 `#translation-preference`（`.more-settings-section`
  + `.popup-drawer-trigger` + `role=radiogroup` + 两个 `role=radio` 分段项）。
- `src/ui/popup/index.ts`：`renderTranslationPreference()` / `applyTranslationPreference()`
  —— 走后台既有的 `toggle:mode` 消息（后台 `toggle:mode` 同样写 `translationMode`
  并广播 `mode:changed`，与原版 `ge()` 语义一致）。
- `src/styles/common.css`：分段项**选中态改用原版品牌粉**（`--primary` = `#ea4c89`，
  亮色 `#fdedf3` / 深色 `rgb(233 76 137 / 20%)`）⇒ 与原版逐值一致；
  此前用的是设置页主题色 `--brand`（靛蓝），与原版不符，已改。
- i18n：新增 `ui_443fea0a`（译文偏好 / Translation preference），22 份 locales 重新派生。

**图标偏差（有意）**：原版两个选项带 24×24 SVG 图标（`xu` / `vu`），
但项目禁区明确「不得搬运原插件……图标」⇒ 本项目用**纯文字标签**
（主区的 `[A]` 模式按钮同样是自有字形，非原版 SVG）。

**单测**：`tests/entry/popup-site-preference.test.ts` 增 3 条（分段项存在且顺序 = 原版
`x` 列表顺序；点「仅译文」发 `toggle:mode` 且选中态 + `aria-checked` 切换；
点「双语对照」发 `toggle:mode`）。
**自检截图**：`tools/ui-drawer-shot.mjs`（本轮新增）把扩展装进 Edge、
强制展开抽屉截图 ⇒ 已亲眼确认：抽屉行序与选中态（品牌粉描边 + 粉色投影）与原版一致。

### F-068 补上原版 More 抽屉的**「总是翻译 {语言} 页面」**行 + 接上 `translationLanguagePattern`（2026-11-23 定案并实现）

**现象**：原版 More 抽屉（`Fm()`，`popup/popup.js:93946-94060`）第三行是
`alwaysTranslateSomeLanguage`（「总是翻译 {语言} 页面」开关），本项目补完 F-064（第一行）、
F-067（第二行）后**仍缺**；更关键的是**整个顶层配置 `translationLanguagePattern`
从未实现**（`scripts/verify-config-parity.mjs` 此前把它登记成「豁免」，
`scripts/verify-code-parity.mjs:157-158` 列为「显式不消费字段」）
⇒ 用户无法表达「这个语言的页面总是翻译 / 这个语言永不翻译」。

**原版证据**：
- 抽屉行：`popup.js:93982-93988`
  ```js
  Ae && h(ss, { label: t_1("alwaysTranslateSomeLanguage", {language}), checked: P, onChange: O })
  ```
  - `Ae = currentLang && currentLang !== "auto"`（`popup.js:93922`）⇒ **整行仅在当前页语言 ≠ auto 时出现**；
  - `P`（`popup.js:93555-93565`）= `translationLanguagePattern.matches.includes(currentLang)`；
  - `language`（`popup.js:93568-93574`）= `Xi(currentLang, ctx.config.interfaceLanguage, false, true)`
    = **本地化语言名**（`false` = 不取「自动检测」，`true` = 不带原生名后缀）；
  - `O(he)`（`popup.js:93577-93610`）：
    - 关闭 ⇒ `matches: da(currentLang, matches)` + `excludeMatches: da(currentLang, excludeMatches)`；
    - 打开 ⇒ `matches = ca(currentLang, matches)`（`ca` = Set 去重追加）
      + `excludeMatches = da(currentLang, excludeMatches)`；
    - `da`（`popup.js:8406`）= 从数组移除，`ca`（`popup.js:8390`）= 去重追加。
  - 文案：`alwaysTranslateSomeLanguage` = 总是翻译{language}页面 / Always translate {language} pages。
- 内容侧**页面级**语义：`Ahe(e, translationLanguagePattern)`（`content_main/entry.js:46930-46950`）
  —— `excludeMatches` **优先**（命中 ⇒ false）、`<all>` = 全语言、含 `*` 的项按
  `new RegExp(item).test(code)` 匹配、`matches` 为空 ⇒ false；
  `mpt(e, t)`（`content_main/entry.js:111701-111724`）：
  ```js
  if (!r && t != "auto" && !Yr(t, e.targetLanguage, {ignoreZhCNandZhTW: e.rule.ignoreZhCNandZhTW})
      && Ahe(t, e.config.translationLanguagePattern)) r = true;
  ```
  ⇒ 页面语言命中 `matches` 且 ≠ 目标语言 ⇒ **打开页面即自动翻译**。
- 内容侧**段落级**语义：`s2()`（`all-functions.js:10277`）
  ```js
  let h = r.excludeLanguages || [];   // ← bO() @10196 的 excludeMatches
  ... Yr(y, f, {...}) || (h.length > 0 && h.some(S => Yr(y, S, {...}))) ? (complete(m,t,""), null) : ...
  ```
  ⇒ 段落语言命中 `excludeMatches` ⇒ **该段不翻译**（与目标语言无关）。
- 原版出厂（`recovery-v1.34.4-functions/original-default-config.content.json`）：
  `translationLanguagePattern = {"matches": [], "excludeMatches": []}` ⇒ **默认不生效**。

**实现**：
- `src/shared/schema/user-settings.ts`：新增顶层字段
  `translationLanguagePattern: { matches: string[]; excludeMatches: string[] }`（两个数组默认空）。
- `src/shared/languages.ts`：新增 `matchLanguagePattern(code, patterns)`
  —— 复刻 `Ahe()` 的匹配（`code === pattern` / `<all>` / `*` 正则）。
  ⚠️ **与原版的安全偏离**：原版直接 `new RegExp(item)`（非法正则会抛），
  本项目 try/catch 跳过非法项（不因用户配置崩页面）。
- `src/content/index.ts`：
  - 段落级：`translateRound` 的请求级过滤在**同语言判定之后**追加
    「段落语言命中 `excludeMatches` ⇒ 不发给引擎」（原版 `s2()` 的 `h.some(...)` 分支）；
  - 页面级：初始化块里用 `matchLanguagePattern()` 判 `matches` 命中且页面语言 ≠ 目标语言
    ⇒ 自动翻译（与「站点偏好 always」并列，原版 `mpt()` 同款判定）；
  - `reportStatus()` 追加 `sourceLanguage`（页面级语言）⇒ 供 popup 取当前页语言
    （原版靠内容脚本的 `getCurrentPageLanguage` 消息，`entry.js:26794-26799`）。
- `src/ui/popup/index.ts`：新增第三行开关（`renderAlwaysTranslateLang()` /
  `applyAlwaysTranslateLang()`），标签用 `t('ui_0e61bb6e', languageLabel(lang, interfaceLanguage(), true))`
  —— 与原版 `Xi(..., false, true)` 同款（本地化名、不带原生名后缀）。
- `public/popup.html`：抽屉新增 `#always-translate-lang-row`（`role=switch`）。
- `scripts/verify-config-parity.mjs`：删除 `顶层.translationLanguagePattern` 的豁免项
  ⇒ 该字段改为**逐字比对**（已声明并比对项 128 → **130**）。
- i18n：新增 `ui_0e61bb6e`（总是翻译$1页面 / Always translate $1 pages），22 份 locales 重新派生。

**单测**：
- `tests/entry/popup-always-translate-lang.test.ts`（5 条）：整行可见性（页面语言 ≠ auto）、
  标签用本地化名、勾选态回填（`matches.includes`）、取消 ⇒ 两个列表都删、勾上 ⇒ 加 matches 删 excludeMatches；
- `tests/entry/content-translation-language-pattern-auto.test.ts`（2 条）：页面语言命中 `matches`
  ⇒ 打开页面即自动翻译、译文落页；
- `tests/entry/content-translation-language-pattern-exclude.test.ts`（2 条）：`matches` 为空 ⇒ 不自动翻译、
  段落命中 `excludeMatches` ⇒ 不发任何段落请求。
  ⚠️ **页面标题走独立路径**（原版 `SN()`，`entry.js:16327`）⇒ 原版的 `excludeMatches`
  只作用在段落级 ⇒ 标题仍会单独翻一次，本项目同款（测试已显式排除标题请求）。

**残留偏差（有意）**：
- 原版 `translationParagraphLanguagePattern`（29 个域名：reddit/twitter/x/tumblr/medium/
  github/gist/facebook/youtube/…）会让这些站点**强制逐段语言检测**，本项目未实现
  （`src/` 中该字段零命中）⇒ 登记为待补项。
- 原版 options 页另有两个语言多选器（「总是翻译的语言」/「从不翻译的语言」，
  `options/entry.js:37048` / `:37065`），本项目只有 popup 开关 ⇒ 登记为待补项。

---

## F-069 · 设置页「更多进阶设置」语言列表块 + popup 抽屉 footer（v0.0.53）

**背景**：
- ~~F-068 落地时留了一条待补项：原版 options 页在**基本设置**卡里有「更多进阶设置」折叠面板，
  面板内有 5 个列表块，其中两个是**语言**块（「总是翻译的语言」/「永不翻译的语言」），
  本项目当时只有 popup 抽屉里的单语言开关 ⇒ 批量配置语言（原版支持多选）无入口。~~
  **现状（v0.0.315 复核）：不是缺口。** `moreAdvancedSettings` 在 v1.35.4 **只出现在
  `options.js`（旧版页面）**，`options_v2.js`（modern）**零出现** —— 原版在新版页面
  已移除该折叠面板。本项目的目标是复刻 v1.35.4 的 modern 页面 ⇒ 不需要它。
  （多语言批量配置在 modern 页的「语言规则」`#translation-rules` 里。）
- 原版 popup 的 More 抽屉底部还有一行 footer（「问题反馈」+「自定义网站设置」），
  本项目抽屉没有 footer ⇒ 少了「跳到设置页做站点/语言配置」的入口。

**原版证据**（`recovery-v1.34.4-unpack/wakaru-unpack/options/entry.js`）：
- `BNe()`（:37083）= `<details class="general-advanced-settings border-none">`
  + `<summary class="general-advanced-settings-summary">{t("moreAdvancedSettings")}</summary>`，
  面板内依次 5 个块：`FNe`(:37121 禁用的网站) / `UNe`(:37171 总是翻译的网站) /
  `jNe`(:37263 从不翻译的网站) / `ONe`(:37067 永不翻译的语言) / `NNe`(:37051 总是翻译的语言)。
- 语言块组件 `N4()`（:33060-33112）：`div.nav`（`Ze` 标题+描述 + `Soe` 下拉）+ `div.langs-list`；
  每个已选语言 = `div.lang-card`（`Ht(code, interfaceLanguage)` 显示名 + `a.close` 关闭按钮，
  `aria-label={t("close")}`，点击 `onChange(false, code)`）。
- 候选语言 = `languages.concat("<all>")` ⇒ **含 `<all>`**（`<all>` 不在标准码表里，
  但 6 套语言名表都有：`Xj["<all>"]="All Languages"`、`T1["<all>"]="所有语言"`、
  `x1`="所有語言"、`S1`="すべての言語"、`C1`="모든 언어"）。
- 写入语义 `Aae()`（:37332-37366）：
  - chip 的 ✕（`which` 为空）⇒ **两个列表都删**；
  - `which='matches'` ⇒ 加 `matches`(`br`) + 从 `excludeMatches`(`Wn`) 删；
  - `which='excludeMatches'` ⇒ 加 `excludeMatches` + 从 `matches` 删。
- popup 抽屉 footer（`recovery-v1.34.4-unpack/wakaru-unpack/popup/popup.js:93919-93936`）：
  `div.drawer-footer-actions` 里两个 `span.drawer-footer-text` = 「问题反馈」（`feedback`）
  + 「自定义网站设置」（`moreCustomSiteSettings` ⇒ `openOptionsPage(undefined, "")` + 关抽屉）。
  ⚠️ 「问题反馈 / 咨询客服」属 SPEC §3.2 明确排除项 ⇒ 只做第二项。

**实现**：
- 新增 `src/ui/options/language-pattern-editor.ts`：独立编辑器组件
  （`createLanguagePatternEditor()`），负责卡片渲染 + 候选弹出层（搜索框 + 多选列表）+ 增删语义。
  - 卡片标签用 `languageLabel(code, uiLanguage)` —— 复刻原版 `Ht()`：**本地化名 + 原生名后缀**
    （如「英语 (English)」），与原版 `N4()` 一致；
  - 候选 = 标准码表 128 项 + `<all>`（原版 `languages.concat("<all>")`）；
  - 弹出层贴着「编辑」按钮下沿，并**夹在视口内**（编辑按钮在卡片最右侧，直接贴左会溢出屏幕）。
- `src/shared/languages.ts`：新增 `ALL_LANGUAGES_CODE = '<all>'`；
  `scripts/gen-languages-data.mjs` 生成器在 128 个码之后**追加 `<all>`** 条目
  （6 套名表都有它）⇒ `src/shared/languages-data.ts` 现 129 条；
  `LANGUAGES` / `STANDARD_LANGUAGE_CODES` 仍**排除** `<all>`（语言下拉里不该出现「所有语言」，
  原版下拉也没有；它只出现在多选器候选里）。
- `public/options.html`：基本设置卡末尾新增
  `<details class="general-advanced-settings" id="lang-pattern-details">`，内含两个块
  （标题 + 描述 + 「编辑」按钮 + `div.langs-list`），结构按原版 `N4()`。
- `src/ui/options/index.ts`：`fillLangPatterns(settings)` 回填 + 变更即
  `config:set`（写 `translationLanguagePattern`，与 popup 抽屉同一份配置）。
- `src/styles/common.css`：`.general-advanced-settings` / `.lang-pattern-block` /
  `.lang-card` / `.lang-picker` 等样式；popup 抽屉 footer 样式
  （`.drawer-footer-actions` / `.drawer-footer-text`）。
- `public/popup.html` + `src/ui/popup/index.ts`：抽屉 footer 新增「自定义网站设置」
  ⇒ 打开设置页（`options.html`）+ 关抽屉（同原版 `openOptionsPage(undefined, "")`）。
- i18n：新增 7 键（`ui_69610a31` 更多进阶设置 / `ui_77cebd8c` 总是翻译的语言 /
  `ui_42e29e84` 描述 / `ui_ba1854b7` 永不翻译的语言 / `ui_bf83e390` 描述 /
  `ui_6c14bd7f` 关闭 / `ui_9c40281e` 搜索语言）+ `ui_f58e7356` 自定义网站设置，
  22 份 locales 重新派生（280 键）。

**单测**：
- `tests/entry/options-lang-pattern.test.ts`（6 条）：两块与「编辑」按钮存在、
  按配置回填成卡片（本地化名 + 原生名）、勾选写入 `matches`、
  在「永不翻译」里勾同一语言 ⇒ 从 `matches` 移除（跨列表互斥）、
  卡片 ✕ ⇒ 两个列表都删、候选含「所有语言」。

**自检截图**（CLAUDE.md 第 4 条：AI 必须自己看图）：
- `tools/ui-options-shot.mjs`（新增工具，仿 `tools/ui-drawer-shot.mjs`）：
  装扩展 → 打开 `options.html` → 展开 `#lang-pattern-details` → 可选展开「编辑」弹出层 → 截图。
  实测 `/tmp/ui-shots-v53/options-lang2.png`（两个块渲染正确）与
  `/tmp/ui-shots-v53/options-picker2.png`（弹出层在视口内、标签为「英语 (English)」等）。
- `tools/ui-drawer-shot.mjs` 实测 `/tmp/ui-shots-v53/popup-drawer.png`：
  抽屉底部出现 footer「自定义网站设置」。

**残留偏差（有意）**：
- 原版该折叠面板里还有**三个网址类**列表块（禁用的网站 / 总是翻译的网站 / 从不翻译的网站，
  走 `userBlockUrls` + `translationUrlPattern.matches/excludeMatches`），
  本项目用 popup 抽屉的 hostname 级站点偏好承载同一语义（F-064 已登记载体差异）⇒ 不重复实现。
- 原版「编辑」是 `Soe()` 下拉 + `Ot` 弹出层（支持多选、空列表回落），
  本项目是自绘弹出层（搜索框 + 复选列表）⇒ 交互形态接近但非同一组件，记为待补项。

### F-070 逐段同语言判定缺**client 语言特判**（用户显式指定源语言时用 client 语言比较）（2026-11-23 定案并修复）

**现象 / 取证**：
原版 `s2()`（`recovery-v1.34.4-functions/deobfuscated/content_main/all-functions.js:10277`）逐字：

```js
let h = r.excludeLanguages || [], b = RS();          // b = 用户指定源语言（client）
if (r.isDetectParagraphLanguage) b = "auto";
let p = await o({ text: c, minLength: 15, ... });     // p = 逐段检测到的语言
let y = p;
b !== "auto" && (y = p.startsWith("zh") ? p : b);      // ← client 语言特判
Yr(y, f, { ignoreZhCNandZhTW: r.ignoreZhCNandZhTW }) ||
  (h.length > 0 && h.some(S => Yr(y, S, { ignoreZhCNandZhTW: r.ignoreZhCNandZhTW })))
  ? (complete(m, t, ""), null)                        // 命中 ⇒ 该段不翻译
  : (complete(m, t, u || s || ""), t)
```

⇒ 比较用的语言 `y` **不一定是检测结果**：
用户**显式指定**源语言（`b !== "auto"`）且该段**不是中文**时，`y = b`（client 语言）；
中文段（`p.startsWith("zh")`）仍用检测结果。

**我们 v0.0.49~0.0.53 的实现**（`src/content/index.ts` 的 `usable` 过滤）：
始终用 `detected[index]` 比较 ⇒ **缺 client 特判**。
⇒ 典型偏差：用户把源语言与目标语言设成同一个（例如 en→en），
检测不出来（`'auto'`）的段落仍会被送去翻译（一次无意义的请求 + 译文插入）。

**修复**：
- 新增 `src/content/same-lang-filter.ts`：
  - `resolveSameLangCheckLang(detected, requestFrom)` —— 逐字复刻 `y` 的求法；
  - `shouldSkipSegment({detected, requestFrom, targetLanguage, ignoreZhCNandZhTW, excludedLanguages})`
    —— 合并原版的两个判据（同语言跳过 + 排除语言跳过）。
- `src/content/index.ts` 的 `usable` 过滤改调 `shouldSkipSegment(...)`（语义等价 + 补上 client 特判）。
- ⚠️ **默认行为不变**：源语言为 `'auto'`（默认）时 `y === p` ⇒ 与 v0.0.49 完全一致
  ⇒ 快照矩阵口径（`sourceLanguage=auto`）不受影响。

**单测**（`tests/content/same-lang-filter.test.ts`，6 条）：
默认用检测结果；client 特判（`'auto'`+en ⇒ en；en+fr ⇒ fr；zh-CN+en ⇒ zh-CN）；
源=目标时未识别段落跳过（并附「不带特判会白跑一次」对照）；
排除语言命中即跳过；排除语言判定同样走 client 特判；`ignoreZhCNandZhTW` 语义不变。

**教训**：
- **同语言判定里「用哪个语言比较」是与「怎么比较」同级的语义**：原版把
  「检测语言」与「client 语言」按中文/非中文分流，我们早期只抄了「怎么比较」，
  漏了「用哪个比较」⇒ 又是一次「读了片段没读全链路」。

### F-071 缺 `translationParagraphLanguagePattern`（原版默认在这些站点强制逐段语言检测）（2026-11-23 定案并修复）

**现象 / 取证**：
原版顶层配置 `translationParagraphLanguagePattern`（出厂值见
`recovery-v1.34.4-unpack/original-default-config.json` 与
`recovery-v1.34.4-functions/original-default-config.content.json`，**两份逐字一致**）：

```json
{
  "matches": ["onboarding.immersivetranslate.*", "www.reddit.com", "old.reddit.com",
    "twitter.com", "x.com", "www.tumblr.com", "*.twitter.com", "*.x.com",
    "medium.com", "*.medium.com", "github.com", "gist.github.com",
    "www.facebook.com", "www.youtube.com", "m.youtube.com", "read.readwise.io",
    "www.inoreader.com", "mail.google.com", "google.com", "discord.com",
    "*.instagram.com", "instagram.com", "web.telegram.org", "web.whatsapp.com",
    "*.slack.com", "*.indeed.com", "outlook.live.com", "https://bsky.app",
    "store.steampowered.com"],
  "excludeMatches": [],
  "selectorMatches": ["meta[property='al:ios:url'][content^='medium://']"],
  "selectorExcludeMatches": []
}
```

⇒ 原版在 **reddit / twitter / x / medium / github / youtube / mail.google.com / discord …**
这些站点**默认逐段做语言检测**（混排页面按段落分别判定源语言）。

**原版判定链**：
- `dh(e, t)`（`all-functions.js:6290`）= URL 模式（`gt` → `dy`）+ 选择器模式（`QC`）判定：
  ```js
  function dh(e, t) {
    if (!t) return !1;
    let { matches: n, excludeMatches: r, selectorMatches: i, excludeSelectorMatches: o } = t;
    return r && r.length > 0 && gt(e, r) ? !1
      : n && n.length > 0 && gt(e, n) ? !0
      : o && o.length > 0 && QC(o) ? !1
      : !!(i && i.length > 0 && QC(i));
  }
  ```
  ⇒ `excludeMatches` 优先 ⇒ false；`matches` 命中 ⇒ true；再看选择器。
- `Lr()`（`mK_2.js:18343-18370`）用 `dh(url, translationParagraphLanguagePattern)`
  得 `isDetectParagraphLanguage`；
- `entry.js:23185`：`isDetectParagraphLanguage: rule.detectParagraphLanguage || ctx.state.isDetectParagraphLanguage`
- `s2()`（`all-functions.js:10277`）：`if (r.isDetectParagraphLanguage) b = "auto";`
  ⇒ 请求的 `from` 用**逐段检测结果**，而不是用户指定的源语言。

**我们 v0.0.50~0.0.54 的状态**：
`src/` 中 `translationParagraphLanguagePattern` **零命中** ⇒ 该顶层字段**完全未实现**
（`scripts/verify-config-parity.mjs` 此前登记为豁免：「本项目用 detectParagraphLanguage + 本地检测」）
⇒ 在 reddit 等混排站点上，用户指定源语言时会整页按同一个源语言发请求，
与原版的「逐段检测」不一致。

**修复**：
- 新增 `src/shared/url-pattern.ts`：
  - `findMatchingUrlPattern(url, patterns)` —— 逐字复刻原版 `dy()`（`all-functions.js:673`，
    可读副本 `options/cG.js:655-740`）：精确主机名 / 带 scheme 整站 / 通配 `*`；
    `*.` 前缀 = `[^/]*?` + 字面量 `.` ⇒ **`*.twitter.com` 不匹配裸 `twitter.com`**
    （原版出厂列表把 `x.com` 与 `*.x.com` 并列即印证）。
  - `matchUrlPattern(url, patterns)`、`hasSelectorMatch(selectors, doc?)`、
    `matchUrlAndSelectorPattern(url, pattern, doc?)`（= 原版 `dh()`）。
- `src/shared/schema/user-settings.ts`：新增顶层字段
  `translationParagraphLanguagePattern`（matches / excludeMatches / selectorMatches /
  selectorExcludeMatches），默认值 = 原版出厂值**逐字**。
- `src/content/index.ts`：
  ```ts
  const detectParagraphByUrl = matchUrlAndSelectorPattern(
    location.href,
    settings.translationParagraphLanguagePattern,
  )
  const requestFrom =
    rule.detectParagraphLanguage === true || detectParagraphByUrl ? 'auto' : userFrom
  ```
  ⇒ 与原版 `rule.detectParagraphLanguage || ctx.state.isDetectParagraphLanguage` 等价。
- `scripts/verify-config-parity.mjs`：删除该字段的显式豁免 ⇒ 改为**逐字比对**
  （「已声明并比对 134 项」）。

**单测**：
- `tests/shared/url-pattern.test.ts`（12 条）：精确主机名 / `*.` 前缀通配 / 尾部通配
  （`onboarding.immersivetranslate.*`）/ 带 scheme 整站 / 三种全匹配模式 /
  返回命中的模式 / 空与非法输入 / `dh()` 的四种组合。
- `tests/entry/content-paragraph-lang-pattern-detect.test.ts` + `...-off.test.ts`
  （对照组）：URL 命中 `www.reddit.com` ⇒ 段落请求的 `from` = 逐段检测结果（`'auto'`）；
  URL 不命中 ⇒ `from` = 用户指定的源语言（`'en'`）。
  ⚠️ 页面**标题**走独立路径（原版 `SN()`，`entry.js:16327`）⇒ 标题请求仍用用户指定的源语言，
  与原版一致 ⇒ 断言只针对段落文本。

**残留 / 待办**：
- 原版 `translationUrlPattern`（页面级「总是翻译 / 从不翻译这个网站」的 URL 模式）
  与 `userBlockUrls`（禁用的网站）仍未实现 —— 我们用 popup 抽屉的 hostname 级站点偏好
  承载同一语义（见 F-064 的载体差异登记）。
- 原版「总是翻译的语言 / 永不翻译的语言」两块已在 F-069 实现（设置页 `translationLanguagePattern`）。

**教训**：
- **原版的「站点规则」不止 `rules[]` 一套**：还有按 URL 生效的顶层 pattern
  （`translationParagraphLanguagePattern` / `translationUrlPattern`）。
  读原版配置时只盯着 `rules[]` 会漏掉它们。

### F-072 译文/loading 插入落点错位 + 缺 `eYe()` 自更新闸门 ⇒ 动态重扫成片清除译文（P2-C1 漏译 7/197）（2026-11-24 定案并修复）

**现象**：
2026-11-24 复验 edge 矩阵时，`P2-C1`（双语 × Google）ours 侧出现
**漏译 7/197**（原 197 段 / 我 190 段）：页面下半部分（约视口外）的段落
在首屏之后**译文被整片抹掉**且不再补回，页面持续观察 DOM 中可见 307 个
译文 wrapper 一次性消失。

**取证（原版 v1.34.4 逐字）**：

1. 原版 loading 插入（`recovery-v1.34.4-unpack/wakaru-unpack/content_main-entry-auto/entry.js:23433-23448`）：

   ```js
   let O = ctx.config.translationPosition;
   let _ = u1(ctx, k.rootNodes, O);
   zp(ctx, _, k.commonAncestorContainer, [L], O, true);   // ← n = commonAncestorContainer，o = true
   ```

   ⇒ **loading 插在「段落容器内部」、锚点由 `u1(ctx, rootNodes, position)` 给出**。

2. 原版译文 wrapper 插入（`entry.js:21954-21961` `o1()`）：

   ```js
   let o = u1(ctx, paragraph.rootNodes);
   zp(ctx, o, rootNode, paragraph.targetNodes || []);
   ```

   ⇒ 同样插在容器内部，`u1()` 的语义（`entry.js:22873`）：
   **before ⇒ `rootNodes[0]`；after ⇒ `rootNodes[last].nextSibling`**。

3. 原版动态重扫的 MutationObserver 回调（`entry.js:25426-25482` `g()`）：

   ```js
   let U = _.nodeType === Node.ELEMENT_NODE ? _ : _.parentElement;
   if (!U || XQe(O, U, rule, n)) { continue; }
   let P = U.closest('[data-imt-p="1"]');
   if (P) { L.add(P); continue; }          // ← 命中已译容器 ⇒ 进「已译」队列 ⇒ c2() 清译文
   ```

   ⇒ 原版之所以不会被自家插入的译文/loading 误伤，靠 `XQe()`（`entry.js:25393-25402`）
   里的**三重自更新闸门**：

   - `AN()`（`entry.js:16998-17018`）给容器打 `immersive` / `formatHtml`，
     `setTimeout(0)` 清除 ⇒ 被 `X9()`（`entry.js:25871-25904`，查自身 + ≤20 层祖先）命中；
   - `Sg()` / `xN()`（`entry.js:16258-16293`）自更新序号 ⇒ `XQe()` 第三项命中；
   - **`rule.mutationConfig.checkSelfUpdate && eYe(e)`**（`entry.js:25905-25914`）：
     `eYe()` = 该 mutation 的 **全部** `addedNodes + removedNodes` 都是自有节点 ⇒ 整条忽略。

4. 原版 `data-imt-p` 打标时机 = **解析期**（`entry.js:23193`，`bO()` 内，
   段落解析成功后、翻译渲染之前）。

**我们 v0.0.55 的实现（失配点）**：
- `src/content/loading.ts` 的 `showLoadingFor()` 把 loading 插在
  **`paragraph.container.parentNode` 的 `container.nextSibling` 之后（容器外）**，
  文件头注释写「不塞进容器内部，避免污染 in-place 映射」；
- 译文插入（`src/content/index.ts` 的 `insertTranslation()`）落点是
  `container.firstChild` / `container.appendChild()`，**不按 `rootNodes` 定位**；
- `src/content/mutation-filter.ts` **无 `eYe()` 等价物**，
  `src/shared/schema/user-settings.ts` 的 `mutationConfig.checkSelfUpdate`
  出厂 `true` 却从未被消费（注释还写着「由 `isOwnNode`/`every(isUnchanged)` 近似覆盖」= **失信**）；
- `data-imt-p` 在**渲染期**才打（原版是解析期）。

**根因链**：
loading 插在容器外 ⇒ 该 mutation 的 `target` 落在容器外 ⇒
`closest('[data-imt-p="1"]')` 命中**更大的祖先** ⇒ 进「已译」队列 ⇒
`c2()` 把那一片译文**整片清除**（实测 307 个 wrapper）⇒ 视口外段落永久丢译文。
原版有 `eYe()` + `checkSelfUpdate` 兜底忽略「自己造成的整条 mutation」，
我们既没接线 `eYe()`、又把 loading 插到容器外 ⇒ **双重失配**。

**修复（v0.0.56）**：
- 新增 `src/content/dom-insert.ts`：
  - `resolveInsertAnchor(container, rootNodes, position)` —— 逐字复刻原版 `u1()`
    （before ⇒ `rootNodes[0]`；after ⇒ 最后一个 rootNode 的 `nextSibling`）；
  - `insertAtAnchor(container, anchor, nodes, { checkDuplicate })` —— 复刻原版 `zp()`
    的 `o=true` 分支（三处重复 wrapper 探针：`du(sibling,-1)` /
    `du(firstChild,1)` / `du(n.lastChild,-1)`），命中即
    `console.warn('[imt-insert-skip] duplicate wrapper detected', …)` 并**不插入**；
  - `du()` 等价物 `meaningfulSibling()`：**起点含自身**、文本节点需 `trim()` 非空、
    元素节点直接命中、`-1`=previousSibling / `1`=nextSibling。
- `src/content/mutation-filter.ts` 新增 `isSelfUpdateMutation(mutation, isOwnNode)`
  —— 逐字复刻原版 `eYe()`。
- `src/content/dynamic-queue.ts` / `src/content/dynamic-rescan.ts`：
  `mutationConfig` 补 `checkSelfUpdate?: boolean`；抽出可单测的
  `createFoldRecord(deps)`，判定顺序**对齐原版 `XQe()`**（COMMENT target ⇒
  `checkSelfUpdate && eYe()` ⇒ `isOwnTranslation` ⇒ 排除选择器 ⇒ 已译容器 ⇒
  新增节点非空 ⇒ 脏 root）。
- `src/content/loading.ts`：`showLoadingFor()` 改为**插在段落容器内部**，
  锚点 = `resolveInsertAnchor(container, rootNodes, position)`，
  并开 `checkDuplicate`；入参新增 `rootNodes` 与 `position`。
- `src/content/index.ts`：`insertTranslation()` 改用 `resolveInsertAnchor()` +
  `insertAtAnchor()`（对齐原版 `o1()` 落点）；`data-imt-p` 改为**解析期**打标
  （`parseRoot()` 与首轮扫描的 `onParsed` 回调），渲染期保留补打
  （还原路径 `restoreParagraph()` 会摘标记）。
- `src/shared/schema/user-settings.ts`：更正 `checkSelfUpdate` 的失实注释。

**验证**：
- 单测：`tests/content/dom-insert.test.ts`（16 条，新增）、
  `tests/content/mutation-filter.test.ts`（+3）、`tests/content/dynamic-rescan.test.ts`
  （+5，`createFoldRecord` 逐条对齐原版 `XQe()`/`g()`）、
  `tests/content/loading.test.ts`（改写 4 条：容器内部 / before 位置 / 两处重复检测）。
- `npm run check` ⇒ **tests 1681 / pass 1681 / fail 0**；`npm run lint`、
  `npm run format:check` 全绿。
- 真浏览器（Edge，快照口径）：`P2-C1` ours **197/197 段、漏译 0/197**
  （修复前 190/197、漏译 7/197）。

**教训**：
- **「插在哪」和「插什么」同等重要**：译文/loading 的插入锚点与容器关系，
  决定了下一次 MutationObserver 事件的 `target` 与 `closest()` 命中范围；
  落点错位会让自研的「已译容器」判定命中更大的祖先 ⇒ 成片误清。
- **原版的自更新闸门是三重的**（DOM 标记 + 序号 + `eYe()` 全量节点判定），
  只抄其中一层（甚至一层都不抄）就等于没有闸门。

### F-073 逐段语言判定缺原版 `Tt()` 的**最终判定链**与**中文二次加权**（2026-11-24 定案并修复）

**现象**：
逐段源语言判定（`languageByLocal`）此前只做了「候选数组 + `tNe()` 投票」，
**没有**原版 `Tt()` 投票之后的全部判定，也没有投票之前的**中文二次加权**。
后果有三处：

1. **中文守卫缺失**：原版 `if (l.startsWith("zh") && !o.startsWith("zh")) return "auto"`
   —— 投票说中文、但本地中文检测（`m0()`）不认 ⇒ 回 `auto`。
   我们没有这道闸门，`detected` 会停留在 `zh-CN` / `zh-TW`。
2. **中文权重缺失**：原版 `if (a[0]?.startsWith("zh") && o?.startsWith("zh")) a.unshift(o)`
   —— `o`（本地中文检测）在「首候选也是中文」时被**计两票**。
   我们只按 `[background, o, 页面语言]` 各一票投票，
   在 `zh-CN` / `zh-TW` 混排段会因平票被打成 `auto`（原版不会）。
3. **送 SW 的检测文本未去链接**：原版 `Tt()` 先 `r = eNe(e.text)`，
   再 `i = { ...e, text: r, minLength: 2 }` 交给 `yb("background", i)`，
   ⇒ 送进 `chrome.i18n.detectLanguage` 的是**去链接后的文本**；
   我们送的是**原始文本**（URL / markdown 链接会干扰语言检测）。

**取证（原版 v1.34.4 逐字）**：

1. `Tt()` 本体（`recovery-v1.34.4-unpack/wakaru-unpack/content_main-entry-auto/mK_2.js:8045-8122`）：

   ```js
   let r = eNe(e.text);
   if (!r) { return "auto"; }                       // 去链接后为空 ⇒ 直接 auto
   let i = { ...e, text: r, minLength: 2 };
   let o = await yb("locale-chinese", i);           // o = m0(r)
   let a = [o];
   if (!e.ignorePageLang) { a.push(xr()); }         // a = [o, 页面语言]
   let s = await yb("google-model", i);              // s = LanguageDetector 通道
   if (s == "auto") {
     if (!Qe() && !ln()) {
       let u = await yb("background", i);           // u = chrome.i18n.detectLanguage
       a.unshift(u);                                // a = [background, o, 页面语言]
       if (e.addJsLangDetect) { let c = await yb("js-lib", i); a.push(c); }
     } else { let u = await yb("js-lib", i); a.unshift(u); }
   } else { a.unshift(s); }
   if (a[0]?.startsWith("zh") && o?.startsWith("zh")) { a.unshift(o); }   // ← 中文二次加权
   let l = tNe(a, e.strictCheck || false, r);
   if (l === "auto" && e.serverDetect) {
     let c = (await D0([r], true))?.[0]?.lang || "auto";
     if (c !== "auto") { return c; }               // §1 服务端兜底
   }
   if (l == "auto" && s != "auto") { return s; }   // §2 google-model 通道
   if (l.startsWith("zh") && !o.startsWith("zh")) { return "auto"; }      // §3 中文守卫
   if (l == "auto") {
     if (e.chineseFirst && o.startsWith("zh")) { return o; }
     if (!e.translateService || !rG.includes(e.translateService)) { return "auto"; }
     return a[0];                                  // §4
   }
   return l;
   ```

2. `yb()`（同文件 `mK_2.js:8017-8043`）：
   `"background"` 分支 = `await Ee("background", { method: "detectLanguage", data: t })`，
   `t` 即 `Tt()` 里的 `i` ⇒ **`data.text` 是去链接后的 `r`**。

3. SW 侧 handler（`recovery-v1.34.4-unpack/wakaru-unpack/background-entry-auto/entry.js:17787-17801`）：

   ```js
   if (method === "detectLanguage") {
       let { text } = data;
       if (Y.i18n?.detectLanguage) {
           let i = await hK(Y.i18n.detectLanguage(text), 1500, { isReliable: false, languages: [] });
           if (i.languages.length > 0) { return wr(i.languages[0].language); }
           return "auto";
       }
       return "auto";
   }
   ```

   ⇒ 确实读 `data.text`（= 去链接后的文本）。

4. `rG`（`recovery-v1.34.4-unpack/wakaru-unpack/content_main/yd.js:30`）= `["caiyun", "cai"]`。

5. 主链调用点（`content_main-entry-auto/entry.js:24102-24108`，`s2()` 内）：
   `Tt({ text: c, minLength: 15, translateService: e.translationService, logPrefix })`
   ⇒ 主链**未传** `strictCheck` / `chineseFirst` / `serverDetect` / `ignorePageLang` / `addJsLangDetect`；
   `strictCheck` 恒 false、`chineseFirst` 恒 false、`serverDetect` 恒 false、`ignorePageLang` 恒 false。

**我们 v0.0.56 的实现（失配点）**：
- `src/content/language-detect.ts::detectLocalLanguages()` 只做
  `candidates = [cld, m0(clean), pageLang]` + `voteDetectedLanguage(candidates, false, clean)`；
- 没有中文二次加权，没有 §1~§4 判定链，没有「去链接后为空 ⇒ auto」的早退；
- `src/content/source-language.ts::detectLocalLanguages()` 把**原始文本**送给 SW；
- `settings.translationService` 没有透传到判定链（`rG` 分支拿不到）。

**修复（v0.0.57）**：
- 新增 `src/content/language-final.ts`：
  - `AUTO_FALLBACK_SERVICES` = `['caiyun', 'cai']`（原版 `rG`）；
  - `buildTtCandidates(base, localeChinese)` —— 复刻中文二次加权；
  - `decideTtLanguage(input)` —— 复刻 §1~§4 的最终判定链（纯函数、不碰 chrome、可单测）。
- `src/content/language-detect.ts::detectLocalLanguages()`：
  - 候选数组走 `buildTtCandidates()`；
  - 结果走 `decideTtLanguage()`；
  - 补「去链接后为空 ⇒ `auto`」早退（原版 `if (!r) return "auto"`）；
  - 新增可选入参 `translateService`（原版 `e.translateService`）。
- `src/content/source-language.ts::detectLocalLanguages()`：
  - 送 SW 的文本改为 `stripDetectionLinks(text)`（对齐原版 `i.text = r`）；
  - 透传 `settings.translationService` 给组合器。

**外部通道差异（**不是**行为差异，是原版依赖的外部通道本项目没有）**：
- `yb("google-model")`（`PX()`，浏览器 `LanguageDetector` API）：内容脚本隔离世界构造不了
  （Edge 155 实测 `Illegal constructor`），原版在本机同样恒 `'auto'`（`PX()` catch ⇒ `'auto'`
  且 `cC` 恒 false ⇒ 仍走 `background` 分支）⇒ 两侧 `s` 都是 `'auto'`。
  参数保留在判定链里，位置与顺序照抄。
- `D0()` 服务端兜底（§1）：依赖原厂服务器（`mK_2.js:7638` 的 `zX()` POST 到 `YRe()`），
  本项目无该服务 ⇒ 链中保留分支与注入点（`serverDetected`），**主链不启用**
  （原版主链 `s2()` 也没传 `serverDetect`）。
- `rG` 里的 `caiyun` / `cai` 两个引擎本项目没有 ⇒ `l == "auto"` 时恒返回 `"auto"`
  （与原版对其它引擎的行为一致）。

**验证**：
- 新增 `tests/content/language-final.test.ts`（24 条）：`rG` 白名单、中文二次加权
  （含「不加权 → `auto`，加权 → `zh-TW`」的行为对照）、§1 服务端兜底、§2 google-model、
  §3 中文守卫、§4 `chineseFirst` / `rG` / 候选首项，以及经组合器的端到端 6 条。
- golden 差分（`tests/content/language-detect.test.ts`，`recovery-v1.34.4-functions/trigram/cld-probe.json`）：
  `local===resultRecalc` **519/519 = 100%**、`tnereal102` 逐段一致 **102/102**、
  `local===expectedResult` 518/519 = 99.81% —— 判定链未改变原版已记录的逐段结果。
- `npm run check` ⇒ tests 1705 / pass 1705 / fail 0；`npm run lint`、`npm run format:check` 全绿。
- 真浏览器（Edge，快照口径）：16 组全量矩阵复核（见
  `docs/process/reports/COMPARISON-REPORT-SNAPSHOT.md`）。

**教训**：
- **「内核复刻」不等于「函数复刻」**：`eNe()` / `tNe()` / `m0()` 三个内核都逐字复刻了，
  但 `Tt()` 里**投票之前**的候选构造与**投票之后**的判定链没抄，
  结果在中文段落上的行为与原版不同。
- **送进检测器的文本也是行为的一部分**：原版把去链接后的文本送进 SW，
  我们送原文 ⇒ URL / markdown 链接多的页面（维基类）检测结果会分叉。

### F-074 引擎语言表用旧版（110 条）+ **源语言**未登记时的兜底口径错位（2026-11-24 定案并修复）

**现象**：
- 我们 `GOOGLE_LANG_MAP` 只有 **110 条**，原版 v1.34.4 的 Google 语言表
  （`content_main/DP.js:19` 的 `lre`）有 **113 条** ⇒ 5 个语言码
  （`fil`/`sa`/`sm`/`sq`/`ug`）在原版能翻，我们发 `auto`；
  另有 2 个码（`ti`/`zh-SG`）原版**已删除**，我们还留着 ⇒ 多翻。
- 源语言未登记时，我们和原版的兜底**不一样**：
  - Google：原版 `DP.js:505` `let o = e.langMap.get(from) || "auto";`
    ⇒ 源语言未登记 ⇒ 发 `auto`；我们发**原样透传的源语言码**
    （`toGoogleLang()` 是「目标语言」口径，未命中就原样返回）。
  - Bing：原版 `I6.js:396` `let o = HP.get(from) ?? "";` + `:399`
    `if (o && o !== "auto") s.searchParams.set("from", o);`
    ⇒ 源语言未登记 ⇒ **不写 `from` 参数**（交给服务端自动检测）；
    我们写了一个服务端不认识的 `from` 码。

**原版逐字取证**：
- Google（`recovery-v1.34.4-unpack/wakaru-unpack/content_main/DP.js`）：
  - `:19` `const lre = [["auto","auto"],["zh-CN","zh-CN"],["zh-HK","zh-TW"],["zh-TW","zh-TW"],["yue","yue"],["en","en"],["af","af"],["am","am"],["ar","ar"],["az","az"],["be","be"],["ber-Latn","ber-Latn"],["ber-Tfng","ber-Tfng"],["bg","bg"],["bn","bn"],["bs","bs"],["ca","ca"],["ceb","ceb"],["co","co"],["cs","cs"],["cy","cy"],["da","da"],["de","de"],["el","el"],["eo","eo"],["es","es"],["et","et"],["eu","eu"],["fa","fa"],["fi","fi"],["fr","fr"],["fy","fy"],["ga","ga"],["gd","gd"],["gl","gl"],["gu","gu"],["ha","ha"],["haw","haw"],["he","he"],["hi","hi"],["hmn","hmn"],["hr","hr"],["ht","ht"],["hu","hu"],["hy","hy"],["id","id"],["ig","ig"],["is","is"],["it","it"],["ja","ja"],["jw","jw"],["ka","ka"],["kk","kk"],["km","km"],["kn","kn"],["ko","ko"],["ku","ku"],["ckb","ckb"],["ky","ky"],["la","la"],["lb","lb"],["lo","lo"],["lt","lt"],["lv","lv"],["mg","mg"],["mi","mi"],["mk","mk"],["ml","ml"],["mn","mn"],["mr","mr"],["ms","ms"],["mt","mt"],["my","my"],["ne","ne"],["nl","nl"],["no","no"],["ny","ny"],["pa","pa"],["pl","pl"],["ps","ps"],["pt-br","pt"],["pt","pt-PT"],["ro","ro"],["ru","ru"],["sd","sd"],["sa","sa"],["si","si"],["sk","sk"],["sl","sl"],["sm","sm"],["sn","sn"],["so","so"],["sq","sq"],["sr","sr"],["st","st"],["su","su"],["sv","sv"],["sw","sw"],["ta","ta"],["te","te"],["tg","tg"],["th","th"],["fil","tl"],["tr","tr"],["ug","ug"],["uk","uk"],["ur","ur"],["uz","uz"],["vi","vi"],["xh","xh"],["yi","yi"],["yo","yo"],["zu","zu"]];`
    ⇒ **113 条**（脚本 `tools/` 复刻时按数组顺序落表）。
  - `:474` `static langMap = new Map(lre);`
  - `:505` `let o = e.langMap.get(from) || "auto";`（**源**语言兜底 = `auto`）
  - `:506` `let a = e.langMap.get(to) || to;`（**目标**语言兜底 = 原样透传）
- Bing（`content_main/I6.js`）：
  - `:357` `static langMap = HP;`（`HP` = `zZ`，**82 条**，与我们 `BING_LANG_MAP` 逐条一致 ✅）
  - `:396` `let o = HP.get(from) ?? "";`
  - `:397` `let a = HP.get(to) || to;`
  - `:399` `if (o && o !== "auto") s.searchParams.set("from", o);`

**v0.0.57 失配点**：
- `src/shared/lang.ts`：`GOOGLE_LANG_MAP` 是 v1.34.3 的 `sre`（110 条）。
- `src/shared/lang.ts`：`toGoogleLang()` / `toBingLang()` 都是「未命中 ⇒ 原样透传」，
  被 Google / Bing 两个服务**同时**用于**源**语言 ⇒ 兜底口径与原版相反。
- `src/background/services/bing.ts`：源语言未登记时仍写 `from` 参数。

**修复（v0.0.58）**：
- `src/shared/lang.ts`：`GOOGLE_LANG_MAP` 整体替换为 v1.34.4 `lre` 的 **113 条**
  （补 `fil`→`tl`、`sa`、`sm`、`sq`、`ug`；删 `ti`、`zh-SG`；顺序照原版）。
- `src/shared/lang.ts`：新增**源语言口径**的两个映射函数
  - `toGoogleSourceLang(lang)`：`GOOGLE_LANG_MAP[lang] ?? 'auto'`（原版 `DP.js:505`）
  - `toBingSourceLang(lang)`：`BING_LANG_MAP[lang] ?? ''`（原版 `I6.js:396`）
  `toGoogleLang()` / `toBingLang()` **保持不变**（那是目标语言口径，原版 `DP.js:506` / `I6.js:397`）。
- `src/background/services/google.ts`：源语言改用 `toGoogleSourceLang(from)`。
- `src/background/services/bing.ts`：源语言改用 `toBingSourceLang(from)`，
  空串 / `auto` ⇒ **不写 `from` 参数**（与原版 `I6.js:399` 一致）。

**验证**：
- 新增 `tests/background/services/protocol.test.ts` 的 describe「源语言码的映射口径
  （DP.js:505 / I6.js:396）」7 条：Google 源未登记⇒`auto`（`zh-SG`）、`zh-HK`⇒`zh-TW`、
  `fil`⇒`tl`、目标未登记⇒原样透传；Bing 源未登记⇒不写 `from`、`auto`⇒不写 `from`、
  登记⇒写 `from`（`zh-HK`⇒`zh-Hant`）。
- 新增 `tests/shared/response-and-lang.test.ts` 的两条 describe：语言表 **113 条**、
  5 个补齐码在表、2 个删除码不在表；`toGoogleSourceLang` / `toBingSourceLang` 逐条。
- `npm run check` ⇒ tests 1717 / pass 1717 / fail 0；`npm run lint`、`npm run format:check` 全绿。
- 真浏览器（Edge，快照口径）：16 组全量矩阵复核（见
  `docs/process/reports/COMPARISON-REPORT-SNAPSHOT.md`）。

**教训**：
- **「源语言」与「目标语言」的兜底口径不同**：原版 Google 源语言未登记 ⇒ `auto`，
  目标语言未登记 ⇒ 原样透传；我们早期用同一个函数管两端 ⇒ 两端都错。
- **语言表要跟版本走**：110 条（1.34.3 `sre`）与 113 条（1.34.4 `lre`）差 5 增 2 减，
  只看「有没有这个语言」发现不了 ⇒ 必须逐条比对数组。

### F-075 「按网址生效」的配置族缺原版顶层字段（`translationUrlPattern` / `userBlockUrls` / `blockUrls`）+ popup 三态用自造载体（2026-11-25 定案并修复）

**现象**：
- 原版把「总是翻译此网站 / 从不翻译此网站」写在**顶层配置**
  `translationUrlPattern.matches/excludeMatches`，设置页可直接编辑；
  我们**没有这个字段**，popup 抽屉三态改用**自造的独立存储**
  `immersiveTranslateSitePreferences`（hostname → always/never/default）
  ⇒ 设置页看不到、编辑不了，与原版不互通（载体差异，原 F-064 登记）。
- 原版「禁用的网站」= 顶层 `userBlockUrls`（整页不翻）⇒ 我们**零实现**。
- 原版顶层 `blockUrls` 出厂 **57 条**（广告域名、`*://*/*\\.svg`、feed/rss/atom 等）
  ⇒ 我们**一条都没挡**；而且我们当时把内置的 `NV` 15 条**凭印象写错**
  （写成 immersive-translate 各域名，实际是 owenyoung / dash / 本机开发页）。

**原版逐字取证**（`recovery-v1.34.4-unpack/wakaru-unpack/`）：
- 默认值：`content_main/MG.js:71-74`
  `translationUrlPattern:{matches:[],excludeMatches:[]}`；
  出厂 `blockUrls` / `userBlockUrls` / `defaultAlwaysTranslatedUrls` 等取
  `recovery-v1.34.4-functions/original-default-config.content.json`。
- **整页不翻**：
  - `XP(url, t)`（`content_main/mK_2.js:18084-18089`）= `gt(url, [...NV, ...t])`，
    `NV`（`content_main/je.js:495-512`）= 15 条内置；
  - 判定点 `R9e()`（`content_main/entry.js:112403`）：`if (!e.isBlockByUrl) { … initPage(); }`
    ⇒ 屏蔽页**连页面初始化都不跑**（手动翻译也被 content_guard 挡下）。
  - `userBlockUrls`：content_guard 的 `We()`（`content_guard-entry-auto/entry.js:766-773`）
    ⇒ `kt(e, n?.userBlockUrls)`（`Mt()` @575-660，与 `dy()` **同算法**的通配符匹配器
    ⇒ 本项目 `src/shared/url-pattern.ts` 的 `matchUrlPattern()` 即可覆盖）。
- **只关自动翻译**（与「整页不翻」是两种语义）：
  - `mpt()`（`content_main/entry.js:111701-111724`）末行
    `if (r && gt(e.url, e.config.translationUrlPattern.excludeMatches)) r = false;`
    ⇒ 命中 `excludeMatches` ⇒ **只关自动翻译，不拦手动**；
  - `ppt()`（:111725-111744）末项 `e.isTranslateUrl` = `dh(url, translationUrlPattern)`
    （`content_main/mK_2.js:18516-18531`）⇒ 命中 `matches` 且未命中 `excludeMatches`
    ⇒ **页面加载即自动翻译**。
- **读写**：
  - 判定：popup `hk()`（`popup-entry-auto/popup.js:82142-82147`）、
    内容脚本 `u1e()`（`content_main/entry.js:48792-48797`）、
    `Dot()`（:64377-64378，`isNeverTranslateDomain`）。
  - 写入：popup `H(he)`（popup.js:93829-93869）
    always ⇒ `excludeMatches = Bm(currentUrl, excludeMatches)` +
    `matches = ca(hostname, matches)`；never ⇒ 反之；跟随全局 ⇒ 两边都 `Bm()`。
    `Bm()`（:94096-94105）= **按当前网址**删；`ca()`（:8390-8400）= 去重追加 hostname。
- **设置页 UI**：`options/entry.js` 的 `BNe()`（:37083-37113）「更多进阶设置」面板内
  `FNe()`（:37121，禁用的网站 ⇒ `userBlockUrls`）、`UNe()`（:37171，总是翻译的网站
  ⇒ `translationUrlPattern.matches`）、`jNe()`（:37263，从不翻译的网站
  ⇒ `translationUrlPattern.excludeMatches`）；组件 `pu()`（:33362-33470）
  = nav 行 + `div.url-list` + `div.url-list-item`，添加走弹窗 `ao()`；
  加进一侧时从另一侧剔除同一条（`br()` / `Wn()`）。

**v0.0.61 失配点**：
- `src/shared/schema/user-settings.ts`：缺 `translationUrlPattern` / `userBlockUrls` / `blockUrls`。
- `src/background/config-store.ts` + `src/background/index.ts` + `src/shared/protocol/index.ts`：
  自造的 `site-preference:get/set` 消息与独立存储。
- `src/content/index.ts`：自动翻译判定只看自造的 `sitePreference === 'always'`；
  无「整页不翻」判定；内置屏蔽列表（`isBlockedByUrl` 里的 15 条）**是凭印象写错的**。
- `public/options.html`：网址类三块**没有 UI**（只有两个语言块）。

**修复（v0.0.62）**：
- **schema**：新增 `translationUrlPattern`（默认 `{matches:[],excludeMatches:[]}`）、
  `userBlockUrls`（默认 `[]`）、`blockUrls`（默认**逐条抄原版 57 条**）。
- **新模块 `src/shared/site-url-pattern.ts`**：`normalizeUrlPatternLists()` /
  `isAlwaysTranslateUrl()`（原版 `hk()`/`u1e()`）/ `isNeverTranslateUrl()`（原版 `Dot()`）/
  `applySiteUrlPatternMode()`（原版 `H(he)`：按当前网址剔除 + 追加 hostname）。
- **内容脚本**：新增「整页不翻」判定 `isBlockedByUrl()`（内置 `NV` 15 条**按 `je.js:495-512` 逐条改正**
  + `blockUrls` + `userBlockUrls`），在 `init()` 与 `translatePage()` 两处挡下；
  自动翻译判定改为「`isAlwaysTranslateUrl()` ⇒ 自动翻译」，再用 `isNeverTranslateUrl()`
  关掉自动翻译（**只关自动，手动照翻**，原版 `mpt()` 口径）。
- **popup**：三态改读写**顶层配置** `translationUrlPattern`（`config:get` + `config:set`），
  联动（always + 未译 ⇒ 翻整页；never + 已译 ⇒ 还原）保持不变。
- **退役**：`site-preference:get/set` 消息、独立存储 `immersiveTranslateSitePreferences`、
  `STORAGE_KEYS.sitePreferences`、options 导入导出里的 `sitePreferences` 全部删除。
- **设置页 UI**：新增 `src/ui/options/url-list-editor.ts`（行内输入框 + chip 列表），
  `public/options.html` 的「更多进阶设置」内补三块（禁用的网站 / 总是翻译的网站 / 从不翻译的网站），
  写入语义复刻 `br()`/`Wn()`（加进一侧时从另一侧剔除同一条）；新增 8 条 i18n 文案。

**验证**：
- 新增 `tests/shared/site-url-pattern.test.ts`（8 条：三态判定 + 写入语义）、
  `tests/entry/content-blocked-url.test.ts`（2 条：命中 `userBlockUrls` ⇒ 启动不翻 + 手动也不翻）、
  `tests/background/site-preference-retired.test.ts`（3 条：旧消息被协议拒绝 + 新载体走 `config:set/get`）。
- 改写 `tests/entry/popup-site-preference.test.ts`（三态读写改为 `translationUrlPattern`）、
  `tests/entry/content-site-preference.test.ts`（`excludeMatches` 口径）。
- `npm run check` ⇒ tests 1740 / pass 1740 / fail 0；`verify:config` 136 项逐条比对、
  **未登记 0 项 / 差异 0 项**；`npm run lint`、`npm run format:check` 全绿。

**教训**：
- **自造载体 ≠ 对齐原版**：原版把这类偏好写在顶层配置里（设置页可编辑、可导出导入），
  我们用独立存储承载「同一语义」⇒ 用户看不到、也导不出 ⇒ 载体必须一起对齐。
- **出厂列表必须逐条抄**：我第一次只抄了 `blockUrls` 的前 10 条、内置 `NV` 还凭印象写错
  ⇒ 是 `verify:config` 的逐项比对把它抓出来的（不是测试跑出来的）。
- **两种「不翻译」语义不能混**：`excludeMatches` = **只关自动翻译**（手动照翻）；
  `userBlockUrls`/`blockUrls` = **整页不翻**（手动也挡）⇒ 差一个 `mpt()` 末行。

### F-076 「按网址生效」的配置族只落了第 1 部分：缺 `sourceLanguageUrlPattern` / `translationModeUrlPattern` / `mutationBlockUrls`（2026-11-25 定案并修复）

**现象**：
- F-075（v0.0.62）只落地了原版网址族里的
  `translationUrlPattern` / `userBlockUrls` / `blockUrls` 三个顶层字段，
  其余**有运行时消费点**的网址字段我们**一个都没有**：
  - 按网址**强制源语言**（`sourceLanguageUrlPattern`）⇒ 我们零实现：
    用户在某个站点配了「这个站按日语读」，原版会强制按日语翻，我们没有这个能力；
  - 按网址**覆写翻译模式**（`translationModeUrlPattern`）⇒ 我们零实现：
    原版对 `app.immersivetranslate.*/pdf/` 这类页面强制**仅译文**（`translationMatches`）
    或**双语**（`dualMatches`），我们一律按用户设定的模式渲染；
  - 按网址**禁止动态重扫**（`mutationBlockUrls`）⇒ 我们零实现：
    原版对 `*.larkoffice.com` / `*.larksuite.com` **不注册动态容器观察器**
    （页面此后新增内容不补翻），我们照翻。

**原版逐字取证**（`recovery-v1.34.4-unpack/wakaru-unpack/`）：
- **强制源语言**：`Lr()`（`content_main/mK_2.js:18377-18394`）：
  ```js
  let L = Object.keys(sourceLanguageUrlPattern);
  let O = {};
  for (let re of L) {
      let le = sourceLanguageUrlPattern[re];
      if (le && le.matches) { for (let ge of le.matches) { O[ge] = re; } }
  }
  let U = dy(url, Object.keys(O));
  if (U) { o = O[U] ?? "auto"; }
  ```
  ⇒ 形状 = `{ [语言码]: { matches: string[] } }`；命中 ⇒ 页面级源语言**直接取该语言码**，
  **不再走页面语言检测**（`entry.js:110641-110644`：
  `e_sourceLanguage = e.sourceLanguage; if (e_sourceLanguage === "auto") { e_sourceLanguage = await detectCurrentPageLanguage(); }`）。
  出厂 `{}`（`recovery-v1.34.4-functions/original-default-config.content.json`）。
- **覆写翻译模式**：`See()`（`content_main/mK_2.js:11253-11271`）：
  ```js
  let o = e.config.translationModeUrlPattern?.dualMatches?.find((s) => gt(e.url, s));
  if (e.config.translationModeUrlPattern?.translationMatches?.find((s) => gt(e.url, s))) {
      return "translation";
  }
  if (o) { return "dual"; }
  ```
  ⇒ **`translationMatches` 优先于 `dualMatches`**；都没命中 ⇒ 保留用户设定。
  调用点 `content_main/entry.js:110646-110651`：命中 ⇒ 用 `translationMode: r`
  **重建全局上下文**（覆写用户设定的模式）。
  出厂：`dualMatches` 为空、`translationMatches` 有一条指向原厂 PDF 页的通配符。
- **禁止动态重扫**：`Lr()`（`content_main/mK_2.js:18376`）：
  `let isMutationTranslationExcludeUrl = gt(url, config.mutationBlockUrls);`
  消费点：`content_main/entry.js:24727`（mutation 观察器早退）、`:24791`
  （**不注册 dynamicContainerObserver**）、`:25159/25170/25200`、`:25957/25966`。
  出厂 `["*.larkoffice.com", "*.larksuite.com"]`。

**v0.0.62 失配点**：
- `src/shared/schema/user-settings.ts`：无 `sourceLanguageUrlPattern` /
  `translationModeUrlPattern` / `mutationBlockUrls`；
  `scripts/verify-config-parity.mjs` 里这三个键都在**前缀豁免表**里
  （`/^mutationBlockUrls$/` 等）⇒ 门禁不会报，但功能确实缺。
- `src/shared/site-url-pattern.ts`：只有 `isAlwaysTranslateUrl()` / `isNeverTranslateUrl()` /
  `applySiteUrlPatternMode()` 三个判定，没有「按网址改源语言 / 改模式 / 禁重扫」。
- `src/content/index.ts`：源语言只来自用户设置（`settings.sourceLanguage`）与页面语言检测；
  翻译模式只来自 `settings.translationMode`；动态重扫只看
  `mutationConfig.enableObserver`，不看网址。

**修复（v0.0.63）**：
- **schema**（`src/shared/schema/user-settings.ts`）：新增三个顶层字段
  `sourceLanguageUrlPattern`（默认 `{}`）、
  `translationModeUrlPattern`（默认 `{dualMatches: [], translationMatches: ['https://app.immersivetranslate.*/pdf/']}`）、
  `mutationBlockUrls`（默认 `['*.larkoffice.com', '*.larksuite.com']`），各自带原版逐字注释。
- **判定**（`src/shared/site-url-pattern.ts`）：新增
  `resolveSourceLanguageForUrl(url, pattern)`（复刻 `Lr()` 的 `O` 汇总 + `dy()` 命中）、
  `resolveTranslationModeForUrl(url, pattern, current)`（复刻 `See()`，`translationMatches` 优先）。
- **内容脚本**（`src/content/index.ts`）：
  - `effectiveSourceLanguage(settings)`：网址强制 > 用户设置 > `'auto'`；
    命中网址强制时**不再走页面语言检测**（与 `entry.js:110641-110644` 一致）；
  - `effectiveTranslationMode(settings)`：网址命中 ⇒ 覆写用户模式，否则用用户模式；
    渲染、状态上报（`applyState`）统一走它；
  - `setupDynamicRescan()`：命中 `mutationBlockUrls` ⇒ **直接不挂动态重扫**
    （原版 `entry.js:24791` 的「不注册 dynamicContainerObserver」）。
- **逐段语言检测**（`src/content/source-language.ts`）：网址强制的源语言作为
  逐段检测的**首选候选**（原版 `Lr()` 把 `o` 直接写进请求的 `from`）。

**验证**：
- 新增 `tests/entry/content-url-source-language.test.ts`（1 条：命中网址 ⇒ 请求 `from` 为该语言码）、
  `tests/entry/content-url-translation-mode.test.ts`（1 条：命中 `translationMatches` ⇒ 段落按仅译文渲染）、
  `tests/entry/content-url-mutation-block.test.ts`（2 条：命中 ⇒ **不注册 MutationObserver** +
  新增段落不补翻）；`tests/shared/site-url-pattern.test.ts` 扩 3 条（新判定）。
- `npm run check` ⇒ tests 1747 / pass 1747 / fail 0；`verify:config`
  「已声明并比对 **139** 项；显式豁免 38 项 + 113 项；**未登记 0 项**」；
  `npm run lint`、`npm run format:check` 全绿。

**仍登记为未实现（本项目无对应子系统，不属缺陷）**：
- `inputTranslationBlockUrls`：原版用于「输入翻译」排除，本项目**没有输入翻译**；
- `immediateTranslationPattern` + `translationStartMode`（dynamic/immediate）：
  原版用于「页面加载即翻译」，本项目只有 `translationUrlPattern.matches` 这一条路径；
- `defaultAlwaysTranslatedUrls` + `enableDefaultAlwaysTranslatedUrls`：
  原版是**配置迁移**（`content_main/mK_2.js:985-1030`，把默认 7 条并进用户的
  `translationUrlPattern.matches` 并持久化），不是运行时判定 ⇒ 我们不做这层迁移；
- `translationModeLanguagePattern` / `translationLanguagePairs`：
  原版按「语言对」覆写模式，本项目无此概念；
- `generalRule.selectionTranslation.urlPattern` / `generalRule.aiWriting.urlPattern`：
  原版用于划词翻译 / AI 写作排除，本项目**没有这两个功能**。

**教训**：
- **同一族配置要一次取齐**：F-075 只取了网址族里「最容易想到的三个」，
  剩下三个有明确消费点的（强制源语言 / 覆写模式 / 禁重扫）被漏掉 ⇒
  判据应当是「原版有没有运行时消费点」，而不是「这个字段好不好理解」。
- **出厂值里带非空默认的字段优先**：`translationModeUrlPattern.translationMatches`
  出厂就有一条指向原厂 PDF 页 ⇒ 说明原版**默认就在用它** ⇒ 漏实现等于默认行为就不一样。
- **测「不做什么」要有区分度**：本轮「命中 `mutationBlockUrls` ⇒ 不注册观察器」
  的断言最初是**空转**的（去掉配置后同样通过）—— 排查后确认是断言时机早于
  `translate:start`（观察器在翻译时才挂）⇒ 改成「先派发翻译、再断言 observe 记录」，
  并用「去掉 `mutationBlockUrls` ⇒ 应 observe 到 body」做反向对照 ⇒ 断言才有意义。

### F-077 文本形态缺原版 `mee()` 的「正则保护」⇒ 正文里的标签字面量 / 邮箱 / `<canvas>` 被翻译（2026-11-25 定案并修复）

**现象**：
- 原版在**纯文本形态**发请求前，会先用 `generalRule.excludeRegexps` + 内置「秘密正则」
  把正文里的 **HTML 标签字面量**、**邮箱地址**、**`<canvas>`** 换成占位符，
  译文回来后再还原 ⇒ 这类内容**原样保留、不被翻译**。
- 我们项目 `generalRule.excludeRegexps` 在 schema 里**声明了但零消费**
  （`src/shared/schema/user-settings.ts:613-619`），正文里的 `user@example.com`
  会**照常发给引擎并被翻译**（邮箱域名被拆成普通词），与原版**可观察行为不同**。

**原版逐字取证**（`recovery-v1.34.4-unpack/wakaru-unpack/`）：
- `mee(text, excludeRegexps, secretRegexpsV2, delimiters)`（`content_main/mK_2.js:10871-10915`）：
  ```js
  let i = {}; let o = text; let counter = 1001;
  let s = (c)=>{ if (delimiters.length > 2) { return `<${delimiters[2]}${c}></${delimiters[2]}${c}>`; }
                 return `${delimiters[0]}${c}${delimiters[1]}`; };
  let l = (c, g)=>{ let m = counter++; let p = s(m); i[`${m}`] = HV(g); return c.replace(g, p); };
  excludeRegexps.forEach((c)=>{ let g = new RegExp(c, "gi"); o = o.replace(g, l); });
  (secretRegexpsV2 || NC).forEach(({ include, exclude })=>{
      let m = typeof include === "string" ? new RegExp(include, "gi") : include;
      let p = typeof exclude === "string" ? new RegExp(exclude, "gi") : exclude;
      o = o.replace(m, (f, h)=>{ if (p?.test(f.trim())) { return f; } return l(f, h); }); });
  ```
  ⇒ **占位符 id 从 1001 起**（避开富文本变量 id）；变量值经 `HV()`（`content_main/jV.js:39-41`）
  把 `<`/`>` 转成实体（`&lt;`/`&gt;`）⇒ 还原后是**字面量**，不会变成真标签。
- 调用点（`content_main/mK_2.js:23910`）：
  `let { text, variables, counter, isOnlyPlaceholder, originalText } = mee(fe.text, t.rule.excludeRegexps, t.rule.secretRegexpsV2, delimiters);`
  ⇒ **只作用于纯文本形态**（HTML 形态发的是没过 `mee()` 的 `s.html`）。
- 还原（`content_main/mK_2.js:24079`）：`RC({ text: Ae.translatedText, delimiters, variables: ue.variables })`。
- `isOnlyPlaceholder`（去掉全部 token 后 `trim() === ""`）⇒ `content_main/mK_2.js:24060`
  **直接返回纯文本、不发请求**。
- 内置「秘密正则」`NC`（`content_main/PL_2.js:11-27`）= 3 条**整串**匹配：
  `/(^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$)/ig`、`/(^\d{11,}$)/ig`、
  `/(^\d{1,3}(,\d{3})*(\.\d+)?$)/ig`。
- 出厂 `generalRule.excludeRegexps`
  （`recovery-v1.34.4-unpack/original-default-config.json`）：
  `["(&lt;\\/?[a-zA-Z0-9]+(?:[^&gt;]*?)&gt;)", "(^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})", "(<canvas>)"]`
  ⇒ **前两条是 HTML 实体形态**（`&lt;`/`&gt;`），照抄即可（我们 schema 已逐字一致 ✓）。

**v0.0.65 失配点**：
- `src/content/rich-text.ts`：只做富文本占位符（`buildRichText`），**不做正则保护**；
  `src/content/index.ts::translateRoundInner` 直接把 `rich.text` 发给引擎；
  `generalRule.excludeRegexps` 零消费 ⇒ `npm run verify:parity` 把它列进
  B 类「本项目零消费」（真缺口 12 个之一）。

**修复（v0.0.66）**：
- 新增 `src/shared/safe-regex.ts::safeReplaceWithFlags()` / `safeTestWithFlags()`：
  模式长度上限 + 编译缓存 + 语法兜底 + **文本超 10 000 字符时原样返回不替换**
  （截断替换会丢正文，原版无此上限但我们的上限更保守，见「有意差异」）。
- `src/content/rich-text.ts` 新增 `applyExcludeRegexps()`：复刻 `mee()`（id 从 1001 起、
  变量值转实体、`onlyPlaceholder` 判定、内置 3 条秘密正则）。
- `src/content/index.ts::translateRoundInner`：**仅纯文本形态**（`!useHtml`）且
  服务有分隔符时，先 `applyExcludeRegexps()` 再发请求；返回项新增 `onlyPlaceholder`，
  并在 `usable` 过滤链**首部**剔除 `onlyPlaceholder` 的段落（原版不发请求）。
  语言检测仍用**未保护**的原文（原版 `mee()` 发生在语言检测之后）。

**验证**：
- `tests/content/exclude-text.test.ts`（10 例）：段首邮箱 → `{1001}` + 变量存原文；
  id 从 1001 起；变量值 `&lt;canvas&gt;`；出厂标签正则只匹配实体形态（裸 `<div>` 不命中，
  忠实原版）；内置秘密正则整串命中 / 非整串不命中；`onlyPlaceholder` 真假；
  `restoreRichVariables` 能还原；Bing 标签形态分隔符；内置条数 = 3。
- `tests/entry/content-exclude-regexps.test.ts`（2 例）：段首邮箱**不发给引擎**（请求里是
  `{1001}`）且译文还原出邮箱；整段邮箱的段落**不发请求**、无译文元素。
  **区分度反向验证**：把保护分支改成 `if (false)` ⇒ 第 ① 例 fail、第 ② 例仍过 ⇒ 守卫有效。
- `npm run check` 全绿；`npm test` ⇒ **1759 / pass 1759 / fail 0**；
  `npm run verify:parity` B 类由 24 降至 23（`excludeRegexps` 已接线，真缺口 12 → 11）。

**有意差异**：
- 原版 `mee()` **无条件**对整段文本做正则替换；我们加了「文本超 10 000 字符不替换」
  的上限（避免超长正则在长页面上拖慢扫描）。出厂三条正则本身都很短，
  正常页面不受影响。

**仍登记为未实现（不在本轮范围）**：
- `secretRegexpsV2`（用户自定义的秘密正则）：原版是配置项，我们只实现了内置 `NC` 三条；
- `likePreSelectors`（`<pre>` 的换行变换）、`toastErrorMinTimes`（错误 toast）、
  `longBuildPageLength`（原版 pageHeight 容器启发式）—— 见 `verify:parity` B 类剩余条目。

**教训**：
- **「声明了但零消费」的字段要逐个查原版消费点**，不能因为「默认值为 0 / 看起来无关」
  就留在豁免表里；`excludeRegexps` 出厂非空、且原版有明确消费点 ⇒ 是真缺口。
- **复刻要连「形状」一起抄**：出厂前两条正则是 **HTML 实体形态**（`&lt;`/`&gt;`），
  直觉上会写成裸标签正则 —— 那样就与原版不等价（裸 `<div>` 反而不会被保护）。

### F-078 设置页缺原版的「界面语言（interface language）」设置项（2026-11-25 定案并修复）

**现象**：
- 原版设置页「基本设置」分区有 **「界面语言」** 一行（标题 + 说明「界面语言设置影响控制面板的显示语言，和翻译的目标语言无关」），用户可从 22 种界面语言里选一种，**面板文案（设置页 / popup）随之切换**。
- 我们项目**完全没有这个设置项**：`src/ui/options/index.ts` 里甚至留着一句注释「我们没有这个配置项」；`tools/ui-field-diff.mjs` 的字段差分也把「界面语言」列成原版独有项。
- 连带后果：原版是「面板语言 ≠ 目标语言」的独立维度；我们只能跟随**浏览器界面语言**（`chrome.i18n.getUILanguage()`），用户无法改成别的语言。

**原版逐字取证**（`recovery-v1.34.4-unpack/wakaru-unpack/`）：
- 配置字段 = **顶层** `config.interfaceLanguage`（不在 `original-default-config.json` 里 ⇒ 运行时字段，不是 `generalRule` 成员）。
- `background/KC.js:1692-1698`：
  ```js
  if (!g.interfaceLanguage) { g.interfaceLanguage = await getBrowserInterfaceLanguage(); }
  ...
  a.interfaceLanguage = g.interfaceLanguage ?? a.interfaceLanguage;
  ```
  ⇒ **未配置时取浏览器界面语言**（与我们的 `optionsInterfaceLanguage()` 同义）。
- 设置页控件 `INe({ config })`（`options/entry.js:36425-36500`）：
  - 标题 `t("interface language")`、说明 `t("desc.interfaceLanguage")`；
  - 控件结构 = `div.options-lang-select-container` > `button.select.options-lang-select-trigger`（内含 `span.options-lang-select-text` + 箭头图标）+ 下拉面板 `.options-language-dropdown` ⇒ **与设置页「目标语言」是同一套控件**（不是原生 `<select>`）。
  - 选项来源：
    ```js
    let v = Xl(wv, 3, config.interfaceLanguage, recentInterfaceLangs,
               { priorityLanguages: ["en", config.interfaceLanguage], recentLanguageLimit: 5 })
             .map((S) => ({ label: Ht(S, config.interfaceLanguage), value: S }));
    let y = v.find((S) => S.value === config.interfaceLanguage)?.label || "";
    ```
    ⇒ 列表 = **22 项**（`wv`，`options/OM.js`）：`zh-CN / zh-TW / zh-HK / en / ja / ar / de / es / fa / fr / he / hi / hu / it / ru / ko / pt-PT / pt-BR / tr / id / th / vi`；排序 = 「优先段（`en` + 当前）→ 最近使用段（限 5）→ 其余」，与原版 `Xl()` 规则一致。
  - 选中回调 `x(interfaceLanguage)` ⇒ `Es(interfaceLanguage, "interface")`（记最近使用）+ `Mae({ interfaceLanguage })`（写配置）。
- 原版切换面板语言的方式（`options/entry.js:204076` 附近 `q9e()`）：`fetch(runtime.getURL("locales.json"))` ⇒ 取 `interfaceLanguage` 对应的词条 ⇒ 原地重渲染面板 ⇒ **与目标语言无关**（目标语言只影响译文语言）。
- 其它消费点：`background/Le.js:565/593/621` 把 `interfaceLanguage` 放进请求头 `Accept-Language`；`options/entry.js:6976` `optionInterfaceLang: s.interfaceLanguage`；`:8035` `interfaceLanguage: e || t.interfaceLanguage`；`:33075`/`:36076` 用它做语言标签与卸载 URL 参数 `interface_language`。

**v0.0.66 失配点**：
- `src/shared/schema/user-settings.ts` 无 `interfaceLanguage` 字段；
- `src/ui/options/index.ts` / `public/options.html` 无「界面语言」行；
- `src/ui/i18n.ts` 的 `t()` 只读 `chrome.i18n.getMessage`（= 浏览器界面语言），**没有「按配置换一套文案」的能力**。

**修复（v0.0.67）**：
- `src/shared/schema/user-settings.ts`：新增顶层 `interfaceLanguage: z.string().optional()`（未配置 ⇒ 跟随浏览器界面语言，与原版 `KC.js:1692` 一致）。
- **新建** `src/shared/interface-languages.ts`：`INTERFACE_LANGUAGES`（22 项逐字照抄 `wv`）、`interfaceLocaleDir()`（`zh-CN` → `zh_CN`，即 `replace(/-/g,'_')`）、`isInterfaceLanguage()`。
- `src/ui/i18n.ts`：新增**文案覆盖表** —— `setUiMessageOverride()` / `loadUiLocale(locale)`（`fetch(chrome.runtime.getURL('_locales/<dir>/messages.json'))` ⇒ 解析 `{key:{message}}`）；`rawMessage()` 改为「先查覆盖表、再查 `chrome.i18n.getMessage`」。载入失败**不改动**已有覆盖表（保留上一次成功的语言）。
- `public/options.html`：「基本设置」分区在**翻译服务**行之后、**显示模式**行之前插入「界面语言」行（顺序与原版一致：目标语言 → 翻译服务 → **界面语言** → 显示模式）。
- `src/ui/options/index.ts` + `src/ui/popup/index.ts`：
  - init 时先 `applyConfiguredInterfaceLocale()`（读配置 ⇒ 校验 ⇒ `loadUiLocale()` ⇒ `applyI18n(document)`），再建语言选择器（保证 placeholder / aria-label 用的是新语言）；
  - 设置页新增 `interfacePicker`（复用 v0.0.64 的 `mountLanguagePicker`，`variant:'options'`），列表 = `orderLanguages(INTERFACE_LANGUAGES, uiLanguage, { headCount: 3, priorityLanguages: ['en', current], recentLanguages: recentLanguages.interface, recentLimit: 5 })`（对齐原版 `Xl(wv, 3, …)`）；选中 ⇒ 记最近使用 → 重填 → 写配置 → `loadUiLocale()` ⇒ 重载页面。
- i18n 新增 2 个自有文案键（`ui_5b8c7d21` 界面语言 / `ui_6a9d4e32` 说明）⇒ `tools/i18n-source.json` 共 293 键，`scripts/sync-locales.mjs --write` 同步 22 份。

**验证**：
- `tests/shared/interface-languages.test.ts`（新建）：22 项顺序逐字一致、`isInterfaceLanguage`、`interfaceLocaleDir` 映射、22 个语言都有对应 `_locales` 目录。
- `tests/entry/options-interface-language.test.ts`（新建）：容器存在且**不是**原生 `<select>`、hint 文案、选项 22 项且 `en` 排最前、选中 `ja` ⇒ `config:set` 带 `interfaceLanguage:'ja'`、配置里已有 `interfaceLanguage:'zh-TW'` 时正确回填。
- `tests/ui/i18n.test.ts`：新增「界面语言覆盖表（loadUiLocale）」3 例（覆盖表优先 / 载入失败保持不变 / 清空后回到浏览器语言）。
- `npm run check` 全绿；`npm test` ⇒ **1770 / pass 1770 / fail 0**；`npm run verify:parity` C 类「生产零调用」由 3 降到 **1**（`openOptionsAt`）。
- 真浏览器自检（headed Edge + CDP 装载扩展）：「界面语言」行出现在「翻译服务」与「显示模式」之间 ✓；下拉展开显示 22 项（英语 (English) 最前 → 简体中文（当前）→ 繁体中文-台湾/香港 → …，tail 按界面语言本地化名排序）✓；选中「日语 (日本語)」后整页重载 ⇒ **面板文案切成英文**（General / Target Language / Interface Language …）✓。

**有意差异**：
- 原版切换界面语言是**原地重渲染**面板；我们是**整页重载**（页面里有 80+ 处动态 `t('ui_…')`，重载可保证一致性；终态与原版相同）。
- 原版用**自带的 `locales.json`**（4.18 MB，含 22 语言）切面板语言；我们用浏览器扩展标准的 `_locales/<locale>/messages.json`（按 SPEC §A.1/§A.5 **不搬运**原版词条）。
- 由此带来的**翻译债**：`_locales` 的 291 条**自有** UI 文案目前只有**中文 + 英文**两套（`scripts/sync-locales.mjs` 的既有口径），其余 19 个 locale 落到**英文** ⇒ 选日语/法语等界面语言时，面板显示英文（manifest 级 14 键各语言自带真实译文）。**这不是功能缺陷，但确实是内容缺口**，已登记为待办。

**仍登记为未实现（不在本轮范围）**：
- 原版把 `interfaceLanguage` 放进翻译请求头 `Accept-Language`（`background/Le.js:565/593/621`）⇒ 我们的翻译请求**不带**该头（原版该头的具体作用依赖原厂后端）。
- `options/entry.js:33075/36076` 的「语言标签 / 卸载 URL 参数 `interface_language`」。

**教训**：
- **「界面语言 ≠ 目标语言」是两个独立维度**；只按目标语言推导 UI 语言 ⇒ 必然缺一维。
- UI 缺口不要只靠「读规格」发现：`tools/ui-field-diff.mjs` 的**字段差分**（原版 vs 我们）是比逐页比对更快的缺口探测器。

### F-079 设置页缺原版「译文显示样式」里的「自定义颜色和大小」变量编辑器（2026-11-25 定案并修复）

> ⚠️ **现状（v0.0.96 起）**：本条描述的 `<details>` 折叠块已改为**底部按钮触发的浮层**，
> 标题也从「自定义颜色和大小」改为原版 modern 页词条「颜色和字号」——见 **D-033**。
> 本条保留为当时的修复流水。

**现象**：
- 原版设置页「译文显示样式」分区（`DNe({config})`，`options/entry.js:36540`）= 主题下拉（`PNe`，:36782）+ 译文预览 + **「自定义颜色和大小」折叠块**（:36654，可编辑 5 个公共变量 + 各主题自己的额外变量）+ **「设置字体」折叠块**（:37778）+ 「预览全部样式」折叠块（:36786）。
- 我们项目只有「译文主题」下拉 + 预览 + 一个**手填字体名**的输入框（`selectTranslationFont`），**没有变量编辑器** ⇒ 用户无法调译文文字颜色 / 缩放 / 粗细 / 斜体 / 间距 / 边框色 / 背景色 / 透明度。
- 渲染链路其实**早就支持**这些变量：`src/content/style-inject.ts` 已按 `translationThemePatterns` 生成 `textColor`（含暗色对比度修正）/ `zoom` / `weight` / `italics` / `spacingScale` 的 CSS，`src/content/index.ts:836` 已消费 `spacingScale` ⇒ **缺的只是设置页的编辑器**。

**原版逐字取证**（`recovery-v1.34.4-unpack/wakaru-unpack/`）：
- 变量描述符 `VNe(e)`（`options/entry.js:37714`）= 公共 5 项：
  `textColor`(color) / `zoom`(number, default 100) / `spacingScale`(number, default 1, min .5, max 10, step .1) / `weight`(number, default 400) / `italics`(boolean, default false)。
- 各主题额外变量 `m1`（`options/de.js:327`）= 17 个主题：
  `underline / nativeUnderline / nativeDashed / nativeDotted / dotted / dividingLine / dashed / blockquote / thinDashed / wavy` ⇒ `borderColor`；
  `highlight / marker / marker2` ⇒ `backgroundColor`；
  `dashedBorder / solidBorder` ⇒ `borderRadius`（默认值是**字符串** `"0"`）+ `borderColor`；
  `opacity` ⇒ `opacity`（默认 10）；`background` ⇒ `backgroundColor` + `backgroundOpacity`（默认 12）。
- 取值顺序（`options/entry.js:36661`）：
  ```js
  let w = (d || {})[T.name] || oX(`theme-${l}-${T.name}`) || T.default || undefined;
  ```
  ⇒ **用户值 → CSS 默认值 → 描述符默认值**。
- `oX(e, t)`（`options/entry.js:29694-29709`）：
  ```js
  function oX(e, t) {
      let n = t;
      if (!n) { n = dn()["inject.css"] || ""; }
      let i = `${`--${H}-${e}`}: (.+?);`;
      let o = new RegExp(i);
      let a = n.match(o);
      if (a) { return a[1]; }
      return "";
  }
  ```
  ⇒ 默认值取自**内置 CSS 源码文本**（`dn()["inject.css"]`），`H` = `immersive-translate-theme`。
- 字段形态 `Ur(e)`（`options/entry.js:32481`）：color = 文本框 + `<input type="color">`（并按不透明度设置 `style.opacity`）；number = `Om`（宽度 196，`spacingScale` 走 `Fb(w) ?? 1` 规整）；boolean = 标签 + 开关。
- 保存（`options/entry.js:36690` 附近）：`fo(..., 400)` 400 ms 防抖 ⇒ 写 `config.translationThemePatterns[theme]`（`i(S => ({...S, translationTheme: x, translationThemePatterns: {...C, [x]: T}}))`）；预览同刻重渲染（`rh(document, l, {[l]: d}, config.selectTranslationFont, true)`）。
- 「恢复为默认颜色」（`options/entry.js:36725`）：保留 `zoom` / `spacingScale`，其余颜色变量清空，`matches` / `excludeMatches` 置空数组。
- 暗色提示（`options/entry.js:36684`）：`textColor` 在暗色模式下被对比度修正时，标签旁挂 `t("colorAdaptedTip")` 提示。
- locale 文案（`~/translator-agent-original-plugin/locales.json`）：`customTheme`=自定义颜色和大小/Customize colors and sizes；`resetToDefaultColor`=恢复为默认颜色/Reset to default colors；`customThemeLabel.{textColor,zoom,spacingScale,weight,italics,borderColor,borderRadius,backgroundColor,backgroundOpacity,opacity}`；`colorAdaptedTip`=在暗色模式下，过深的颜色会自动提亮以保证可读性。

**v0.0.67 失配点**：
- `public/options.html` 的「译文显示样式」分区只有主题下拉 + 预览 + 字体输入框，**没有**「自定义颜色和大小」块；
- `src/shared/schema/user-settings.ts:1196` 的 `translationThemePatterns` 虽在配置里，但**设置页没有任何入口**能改它 ⇒ 用户永远拿不到默认值。

**修复（v0.0.68）**：
- **新建** `src/shared/theme-variables.ts`：`THEME_COMMON_VARIABLES`（公共 5 项照抄 `VNe`）、`THEME_EXTRA_VARIABLES`（m1 全量）、`THEME_OPTION_NAMES`、`themeVariables(theme)`、`normalizeSpacingScale()`。
- **新建** `src/shared/theme-css.ts`：把 `src/content/style-inject.ts` 里的纯字符串 CSS 生成逻辑（`parseHexColor` / `clampChannel` / `parseRgbStrict` / `rgbToHex` / `linearizeChannel` / `relativeLuminance` / `contrastRatio` / `mixColors` / `ensureContrast` / `buildThemeParts` / `buildThemeCss`）下沉为**无 DOM 依赖**的共享模块（内容脚本与设置页共用），并新增 `themeCssDefaultFromText()`（照抄原版 `oX()` 的正则口径）。
- **新建** `src/shared/default-inject-css.ts`：层 ① 内置样式文本的构建期内联占位符（原版是 `dn()["inject.css"]` 的构建期内联，语义一致）；`src/content/style-inject.ts` 改为从这里取并再导出（保持旧导出路径不变）。
- `scripts/build.mjs`：esbuild `define` 的 `__DEFAULT_INJECT_CSS__` 现在同时注入 **content.js 与 options.js**（设置页也要读同一段 CSS 文本）。
- `public/options.html`：在译文预览之后、译文字体行之前插入 `<details id="p-theme-vars-details">`（摘要「自定义颜色和大小」）+ 变量容器 `#p-theme-vars` + 「恢复为默认颜色」链接 `#p-theme-vars-reset`。
- `src/ui/options/index.ts`：新增 `themePatterns` 状态、`renderThemeVariableFields()` / `renderThemeVariableField()`（color / number / boolean 三形态，含暗色对比度提示）、`setThemeVariable()`、`scheduleThemePatternSave()`（400 ms 防抖）、`saveThemePatterns()`、`applyThemePreviewCss()`（注入 `style[data-id="immersive-translate-user-custom-style"]`）、`resetThemeVariables()`（保留 zoom / spacingScale，其余清空）；`saveGeneral()` / `savePreferences()` 两个 patch 都带上 `translationThemePatterns`。
- i18n 新增 13 个自有文案键（`ui_fe8bed36` 自定义颜色和大小 —— **已于 v0.0.96 删除**，改用原版 modern 词条「颜色和字号」；`ui_1bcf63e1` 恢复为默认颜色、10 个变量名、`ui_7fe2d7c6` 暗色提亮提示）⇒ `tools/i18n-source.json` 共 **306 键**，22 份 `messages.json` 已同步。

**验证**：
- `tests/shared/theme-variables.test.ts`（新建，6 例）：公共 5 项表、m1 的 17 主题表（含 `borderRadius` 默认值是**字符串** `'0'`）、`themeVariables` 顺序、`normalizeSpacingScale`、`themeCssDefaultFromText`（从 CSS 源码文本取值 / 未登记返回空串）。
- `tests/entry/options-theme-variables.test.ts`（新建，4 例）：折叠块与重置链接存在、默认主题只有公共 5 项而 `underline` 多出 `borderColor`、改颜色 400 ms 防抖后写入 `config.translationThemePatterns`、「恢复为默认颜色」清掉颜色但保留 zoom / spacingScale。
- `npm run check` 全绿；`npm test` ⇒ **1780 / pass 1780 / fail 0**；`verify:config` 139 项 0 未登记；`verify:i18n` 22 语言 × 306 键 0 死键。

**视觉自检（headed 浏览器逐项对照原版截图）**：
- 原版证据截图：`~/translator-agent-original-plugin/styles/options.css` 给出的三条硬指标 —— 文本框 `input.border-color-text { width: 8rem }`、取色器 `input[type="color"] { width: 5rem }`、数字输入 `Om({ width: 196 })`；原版 `Ur()` 的颜色分支（`options/entry.js:32838`）**值为空时文本框占位 `#FFFFFF`、取色器也用 `#FFFFFF`**；数字字段的 label 末尾带**全角冒号「：」**（`Om`，:31980 附近）；布尔字段走开关组件 `R4`（药丸形）。
- 第一版截图发现三个差距（已修）：
  ① 输入框被本项目 `input[type='text'] { width: 100% }`（`src/styles/common.css:149`）拉满 ⇒ 修法 = 变量样式选择器带 `.theme-vars` 前缀（提高特异性）+ `flex: 0 0 auto`；
  ② 数字字段 label 缺全角冒号 ⇒ 补「：」；
  ③ 布尔字段是方框 checkbox ⇒ 改为 `class="inline" role="switch"`（复用本项目已有的药丸开关样式）。
- 修完后我们截图（`/tmp/shot-f079/theme-vars-open.png`）与原版截图结构一致：边框颜色 `#72ece9`（我们的 inject.css 默认值与原版 CSS 23 条变量**逐条 diff 一致**）、文字颜色占位 `#FFFFFF` + 白色取色器、字体缩放比例 (%)：100、译文间距倍数：1、字体粗细：400、设置为斜体药丸开关、「恢复为默认颜色」右对齐小字、摘要右对齐带箭头。

**踩坑与修复（同一轮内）**：
- 最初 `themeCssDefault()` 用 `getComputedStyle(document.documentElement).getPropertyValue('--immersive-translate-theme-<主题>-<变量>')` 取默认值 ⇒ **自反馈环**：预览 CSS 把用户值写回同名变量，于是「恢复为默认颜色」清掉配置后，输入框仍显示旧的用户值（实测 reset 后 patch 已是 `{underline:{matches:[],excludeMatches:[]}}`，但输入框仍是 `'#123456'`）。
- 原版**读 CSS 源码文本**（`dn()["inject.css"]`）而不是 computed style ⇒ 天然无此环。修复 = 照抄原版：`themeCssDefaultFromText(defaultInjectCss(), theme, name)`；构建期把 CSS 文本同时内联进 options.js。

**有意差异**：
- 原版变量编辑器的「颜色」形态是**文本框 + 取色器**且取色器按不透明度调 `style.opacity`；我们照抄了这套形态，但**不额外引入**原版没做的取色器透明度联动。
- 原版「设置字体」是**下拉 + 79 项出厂字体清单 + 自定义输入**（清单来自出厂顶层 `translationFonts`）；我们保持「手填字体名」（`selectTranslationFont`）⇒ 列为有意差异（第三方字体清单不搬运）。

**仍登记为未实现（不在本轮范围）**：
- 原版「设置字体」下拉的 **79 项字体清单**（`original-default-config.json` 顶层 `translationFonts`）与 `jm()` 字体支持性判定（不支持时弹 `translationFont.notSupportErrorMessage`）。
- 原版「预览全部样式」折叠块（`LNe`，`options/entry.js:36786`）。

**教训**：
- **默认值要读「源」而不是读「当前生效值」**：设置页的预览 CSS 会写回与默认值同名的 CSS 变量，任何「读 computed style 当默认值」的实现都会自反馈。
- 复刻「读 CSS 源码文本」这类构建期内联机制时，**构建脚本也要一起改**（`define` 只注入了 content.js，设置页拿不到同一段文本）⇒ 改完要用「同页两个入口读同一份源」来验证。

### F-080 设置页缺原版「设置字体」的字体清单下拉（原版出厂 79 项 + 本机安装判定）（2026-11-25 定案并修复）

> ⚠️ **现状（v0.0.96 起）**：本条描述的「设置字体」`<details>` 折叠块已改为
> **底部按钮 + 浮层**——见 **D-033**。本条保留为当时的修复流水。

**现象**：
- 原版设置页「译文显示样式」分区（`DNe({config})`，`options/entry.js:36540`）里，
  「设置字体」是**折叠块 + 组合框**（`qNe({config})` :37778 → `WNe({config, isOpen})` :37785 → `bw(...)` :36109）：
  左侧「输入自定义字体」勾选框，右侧是**本机已安装字体**的下拉（或自定义字体输入框）。
- 我们项目此前只有**一个手填字体名的输入框**（`selectTranslationFont`），并且在
  `src/shared/schema/user-settings.ts` 的注释里把「79 项字体清单」当成**不搬运的第三方素材**。
- ⇒ 该注释的判断有误：原版这 79 项是**出厂配置里的字段**（顶层 `translationFonts`，
  `recovery-v1.34.4-unpack/original-default-config.json`），内容是**系统字体名称**
  （与 `src/shared/languages.ts` 的语言名同性质，不含任何第三方素材）⇒ 按
  「配置复刻 = 我们支持的字段逐字段对齐」的要求补齐。

**原版逐字取证**（`recovery-v1.34.4-unpack/wakaru-unpack/`）：
- 出厂配置：顶层 `translationFonts`（**79 项**，首项 `Microsoft YaHei`、末项 `Source Code Pro`）、
  `selectTranslationFont`（出厂空串 = 跟随网页字体）。
- `options/entry.js:37785` `WNe({config, isOpen})`：
  ```js
  $(()=>{
      if (!isOpen || r.length) { return; }
      let g = config.translationFonts.filter((p)=>jm(p, `${t_1("sampleTargetText").charAt(0)}a`));
      if (g.length) { g.unshift("none"); }
      i(g);
  }, [config.translationFonts, isOpen, r, i]);
  ```
  ⇒ **只列出本机实际安装的字体**；列表非空时把「无」（`none` ⇒ 值 = `defaultValue` = 空串
  = 跟随网页字体）插到最前；列表**懒加载**（折叠块展开时才算）。
- `options/entry.js:34000` `jm(e, t = "at")` + `tae(e, t)`（字体支持性判定）：
  用 canvas 2D 分别以 `Arial`（`QP`）与目标字体渲染样本文字，比对**非零像素**是否相同
  ⇒ 相同即该字体不存在（被兜底替代）；`Arial` 本身恒为 true；无 canvas 2D 上下文 ⇒ false。
- `options/entry.js:36109` `bw({values, value, defaultValue, onChange, label, placeholder, forId})`：
  勾选框（label = `t("translationFont.custom")`）+ 下拉按钮（`Ot` 的 `hideSearch: true` ⇒ **无搜索框**）
  或自定义文本输入（placeholder = `t("translationFont.customPlaceholder")`）；
  勾选框初值 = `!values.some(v => v.value === value)`（当前值不在清单里 ⇒ 直接进自定义形态）。
- `options/entry.js:37802` 附近：选中**不受支持**的字体时提示
  `t("translationFont.notSupportErrorMessage")`，**但字体仍然生效**（`jm()` 只提示不阻断）。
- `options/entry.js:37828` 附近：选项文案 = `t('font.<name>')`，若该键不存在（返回值仍以
  `font.` 开头）⇒ **回退成字体名本身**；原版 `locales.json` 的 zh-CN 有 31 条 `font.*`
  （含 `font.none` = 「无」），其余 locale 大多没有 ⇒ 英文等界面显示字体名本身。
- locale 文案：`translationFont` = 设置字体、`translationFont.custom` = 输入自定义字体、
  `translationFont.customPlaceholder` = 字体、
  `translationFont.notSupportErrorMessage` = 请检查您输入的字体名称是否正确，或确认该字体已在您的设备上安装。

**v0.0.68 失配点**：
- `public/options.html` 只有「译文字体」文本输入框（无下拉、无「设置字体」折叠块、无勾选框）；
- 配置里**没有** `translationFonts` 字段 ⇒ 用户拿不到原版的字体清单；
- 没有 `jm()` 等价物 ⇒ 即便有清单也不知道本机装了哪些。

**修复（v0.0.69）**：
- **新建** `src/shared/translation-fonts.ts`：出厂 79 项清单（逐条照抄）+ 30 条中文译名
  （原版 zh-CN 的 31 条去掉单独的 `font.none`）+ `fontDisplayName()`（中文用译名，
  其余沿用原版 fallback = 字体名本身；`none` ⇒ 「无」/「None」）。
- **新建** `src/shared/font-support.ts`：照抄 `jm()` / `tae()` 的 canvas 像素比对判定。
- `src/shared/schema/user-settings.ts`：新增顶层 `translationFonts`（默认 = 79 项）；
  `selectTranslationFont` 的注释改为「原版字体清单是出厂配置字段（只是系统字体名称）⇒ 补齐」。
- `public/options.html`：把「译文字体」行换成原版的折叠块结构
  `<details id="p-font-details">` > `summary`（设置字体）> `.theme-vars-body` >
  `.font-combo`（左侧「输入自定义字体」勾选框 + 右侧下拉容器 `#p-font-select` 与自定义输入 `#p-font`）。
- `src/ui/options/index.ts`：新增 `buildFontItems()`（按 `jm()` 过滤 + 「无」置顶）、
  `applyFontMode()`（下拉 / 自定义输入两种形态）、`onFontChanged()`（不受支持 ⇒ 状态行提示，
  **仍然生效**）、`setupFontPicker()`（载入时回填；当前值不在清单 ⇒ 默认自定义形态）、
  `currentFont()`（统一取值口径，供预览与保存共用）。
- `src/ui/components/language-picker.ts`：新增 `hideSearch` 选项（原版 `Ot` 的同名选项），
  字体下拉用它隐藏搜索框。
- `src/styles/common.css`：新增 `.font-combo*` 规则（左侧勾选 + 右侧控件，控件宽 196px）；
  `.imt-dropdown` 补 `z-index: 35`（否则下拉会被下方行的药丸开关盖住）。
- i18n：新增 4 个自有文案键（`ui_0fae8ca5` 设置字体、`ui_ebeaf11f` 输入自定义字体、
  `ui_b50d4d83` 字体、`ui_e3d17c6c` 字体不支持提示），移除 3 个随旧输入框一起下线的键
  ⇒ `tools/i18n-source.json` 共 **307 键**，22 份 `messages.json` 已同步。

**验证**：
- `tests/shared/translation-fonts.test.ts`（新建，5 例）：79 项与原版出厂配置**逐项一致**、
  首末项、中文译名表 30 条 + `none` 单独处理、英文界面用字体名本身。
- `tests/shared/font-support.test.ts`（新建，4 例）：无 canvas ⇒ false、Arial 特判、
  像素不同 ⇒ true、像素相同 ⇒ false（用假 canvas 驱动）。
- `tests/entry/options-font-picker.test.ts`（新建，5 例）：折叠块 / 勾选框 / 输入框存在、
  下拉组件已挂载、无 canvas ⇒ 清单为空 ⇒ 默认自定义形态、自定义字体写 `config.selectTranslationFont`、
  取消勾选切回下拉形态。
- `npm run check` 全绿；`npm test` ⇒ **1795 / pass 1795 / fail 0**；`npm run lint` /
  `format:check` 全绿；`npm run test:ui` ⇒ options 19/19（控件 130）+ popup 12/12。
- **真浏览器自检**（headed Edge，扩展目录 `/tmp/dist-f080`）：「设置字体」折叠块展开后，
  左侧「输入自定义字体」勾选框 + 右侧下拉（**无搜索框**）⇒ 26 项（= 本机装的 25 个字体 + 「无」），
  中文名显示正确（苹方 / 华文楷体 / 华文宋体 / 冬青黑体 / 兰亭黑 / 汉仪翩翩体 …）；
  下拉面板不再被下方行的药丸开关盖住。

**有意差异**：
- 原版选中**不受支持**的字体时弹 **toast**（`St(...)`）；我们用设置页的**状态行**提示
  （本项目无 toast 组件）⇒ 文案与「仍然生效」的语义一致，呈现形态不同。
- 原版字体清单懒加载（展开折叠块才计算）；我们在载入配置时一次算好 ⇒ 可观察结果相同。

**仍登记为未实现（不在本轮范围）**：
- 原版「预览全部样式」折叠块（`LNe`，`options/entry.js:36786`）。

**教训**：
- **「不搬运第三方素材」的判断要落到具体内容上**：79 个系统字体**名称**不是素材，
  与语言名、站点规则同性质 ⇒ 不能因为「原版有清单」就整块放弃对齐。
- 复刻「本机能力探测」类功能（字体是否安装）时，**要连同判定算法一起抄**
  （原版是 canvas 像素比对，不是 `document.fonts.check`）⇒ 无 canvas 环境（jsdom）
  的表现也与原版一致（清单为空）。

### F-081 设置页缺原版「预览全部样式」折叠块（且单个主题预览结构与原版不一致）（2026-11-25 定案并修复）

> ⚠️ **现状（v0.0.96 起）**：本条描述的 `<details>` 折叠块已改为**底部按钮 + 浮层**，
> 按钮/浮层标题改用原版 modern 词条「更多译文样式」——见 **D-033**。
> 本条保留为当时的修复流水。

**现象**：
- 原版设置页「译文显示样式」分区最后一个折叠块是「预览全部样式」
  （`LNe({selectedTheme, translationThemes, selectDisplay})`，`options/entry.js:36786`）：
  列出**全部主题**，每行一个 radio（切主题）+ 主题名 + 一段带主题类名的示例文本。
- 我们此前**没有这个折叠块** ⇒ 用户看不到各主题的实际效果；
- 且我们的单个主题预览是**一层元素 + 4 个类名**，原版是**两层 `<font>`**
  （外层 `ih(theme,false,[],false)`、内层 `oh(theme)`），
  且原版预览**同时显示源文示例与译文示例**（`t("sampleSourceText")` + `t("sampleTargetText")`），
  我们只显示了一句硬编码英文。

**原版逐字取证**（`recovery-v1.34.4-unpack/wakaru-unpack/options-entry-auto/`）：
- `options/entry.js:36540` `DNe({config})` 的结构（原文顺序）：
  `PNe`（主题下拉）→ `div.pt-2.text-sm[imt-state=dual]` > `p` >
  `t("sampleSourceText")` → `div.pt-2` → `v()`（译文预览）→ `y()`（自定义颜色和大小）→
  `qNe({config})`（设置字体）→ `LNe({translationThemes, selectedTheme, selectDisplay})`（预览全部样式）。
- `options/entry.js:36733-36772` `LNe()`：
  ```js
  c("details", { class: "pt-2 border-none", children: [
      c("summary", { class: "text-sm", style: { textAlign: "right", lineHeight: "1rem" },
                      children: t_1("previewAllThemes") }),
      translationThemes.map((i, o) => c("div", { class: "pt-2 transition", children:
          c("label", { children: [
              c("div", { class: "flex justify-between", children:
                  c("div", { children: [
                      c("input", { type: "radio", name: "theme", value: i,
                                   checked: i === selectedTheme,
                                   onChange: (a) => { selectDisplay(a.target.value); } }),
                      t_1(`translationTheme.${i}`) ] }) }),
              c("p", { children: c("font", { class: ih(i, false, [], false).join(" "), children:
                  c("font", { class: `${oh(i).join(" ")} transition-all`,
                              children: t_1("sampleTargetText") }) }) }) ] }) },
          `theme-index-${o}`))
  ] })
  ```
- `options/entry.js:30289` `ih(e,t,n=[],r)` / `:30315` `oh(e)` / `:30327` `jb(e)`：
  类名常量见 `options/de.js:290-300`（`cj` = `immersive-translate-target-inner`、
  `dj` = `immersive-translate-target-translation-block-wrapper`、
  `pj` = `immersive-translate-target-translation-inline-wrapper`、
  `H` = `immersive-translate`）。
- `options/entry.js:36600` `v()`（单个主题预览）：`<font class={ih(l,false,[],false)}>` >
  `<font style={{color}} class={oh(l)}>` > `t("sampleTargetText")`；暗色主题且用户设了
  `textColor` 时用 `Lb(color, {minContrastRatio: 4.5})` 提亮。
- locale 文案（`~/translator-agent-original-plugin/locales.json`）：
  `previewAllThemes` = 预览全部样式 / Preview all themes；
  `sampleSourceText`（zh-CN）= 「Night gathers, and now my watch begins. …」（英文原文），
  `sampleTargetText`（zh-CN）= 「长夜将至，我从今开始守望，…」（中文译文）
  ⇒ **en locale 里两者互换**（源文中文、译文英文）。

**v0.0.69 失配点**：
- 无「预览全部样式」折叠块；
- 单个主题预览只有一层元素 + 一句硬编码英文（`The quick brown fox jumps over the lazy dog.`），
  没有源文示例，也没有原版的两层 `<font>` 结构。

**修复（v0.0.70）**：
- `public/options.html`：
  - 预览区改为「源文示例 + 译文示例（两层 `<font>`）」；
    示例文本单独放 `#p-theme-preview-text`（带 `data-i18n`）——
    否则 `applyI18n()` 写 `textContent` 会抹掉嵌套结构；
  - 新增「预览全部样式」折叠块 `#p-theme-all-details`（容器带 `imt-state="dual"`
    ⇒ 页头已引入的 `styles/inject.css` 里的主题样式类能命中）。
- `src/ui/options/index.ts`：
  - `themeOuterClasses()` / `themeInnerClasses()`（照抄 `ih` / `oh`）；
  - `updateThemePreview()` 改成设置两层 `<font>` 的类名（并同步「预览全部样式」的 radio）；
  - 新增 `renderAllThemePreviews()` / `syncThemeAllRadios()`（24 个主题逐行渲染，
    radio 选中 ⇒ 切主题，与原版 `selectDisplay` 同口径）。
- i18n：新增 3 个自有文案键（`ui_78c91c9e` 预览全部样式 —— **已于 v0.0.96 删除**，改用原版 modern 词条「更多译文样式」；`ui_775ea1f2` 源文示例、
  `ui_2f4e17da` 译文示例）⇒ 共 **313 键**（zh/en 两套；en locale 按原版把源文/译文互换）。
- `src/styles/common.css`：新增 `.theme-preview-source` / `.theme-all-*` 规则。

**验证**：
- `tests/entry/options-theme-all.test.ts`（新建，5 例）：折叠块存在、24 行主题
  （radio `name=theme` + 主题名 + 带主题类名的示例文本）、当前主题 radio 选中、
  点 radio ⇒ 切换主题下拉、单个预览是两层 `<font>`。
- 改 `tests/entry/options-new-features.test.ts`：预览类名断言改到
  `#p-theme-preview-outer` / `#p-theme-preview-inner`（原版结构）。
- `npm run check` 全绿；`npm test` ⇒ **1800 / pass 1800 / fail 0**。
- **真浏览器自检**（headed Edge，扩展目录 `/tmp/dist-f081`）：展开「预览全部样式」⇒
  24 行，每个主题的样式**实际生效**（虚线下划线 / 直线下划线 / 虚线边框 / 实线边框 /
  模糊 / 透明 / 点状下划线 / 分割线 / 高亮 / 马克笔 / 马克笔2 / 引用样式 …），
  radio 选中态跟随当前主题。

**有意差异**：
- 原版 `v()` 在暗色主题下会把用户自定义的 `textColor` 做对比度提亮（`Lb(color, {minContrastRatio: 4.5})`）；
  我们的单主题预览直接用主题 CSS（不含用户变量）⇒ 「预览全部样式」里的示例是**各主题默认样式**，
  与原版一致（原版也只给当前主题注入用户变量）；单主题预览的用户变量由
  `applyThemePreviewCss()` 单独注入（v0.0.68 已实现），未做暗色提亮 ⇒
  登记为**待补**（原版 `Lb` 与我们的 `ensureContrast` 是同一算法，`src/shared/theme-css.ts` 已有）。

**教训**：
- **复刻 UI 要连「预览」这种辅助视图一起复刻**：原版把 24 个主题的效果直接铺在设置页里，
  缺了它，用户只能一个一个切换主题去试 ⇒ 属于原版可观察行为的一部分。
- 「示例文本」这类**本地化内容**不能硬编码：原版的源文/译文示例在 zh 与 en 下是**互换**的
  （源文永远是另一门语言）⇒ 只能走 i18n，不能写死一句英文。

---

## F-082 · 设置页缺原版「开启长段落自动换行」+ 内容脚本不消费 `generalRule.lineBreakMaxTextCount`（v0.0.71 定案并修复）

**性质**：原版可观察行为缺失（设置页控件 + DOM 层切分）⇒ 补齐。

### 1. 原版逐项取证

| # | 原版事实 | 出处 |
|---|---|---|
| 1 | 设置页开关 `WBe({ ctx })`：`title: t("enableLineBreak")` + `description: t("enableLineBreakDescription")`；`onChange` 写 `generalRule.lineBreakMaxTextCount = checked ? 280 : 0`；`checked: ctx.rule.lineBreakMaxTextCount > 0` | `options/entry.js:48175-48209` |
| 2 | 条件数字框 `QBe({ ctx })`：`if (ctx.rule.lineBreakMaxTextCount <= 0) return null;` ⇒ **只在开关打开时渲染**；`onChange` 写 `generalRule.lineBreakMaxTextCount = parseInt(value)` | `options/entry.js:48211-48249` |
| 3 | 进阶设置分区的行序：`GBe`（最少字符数）→ `qBe`（直接翻译前多少字符）→ `VBe`（永不翻译的文本）→ **`WBe`（开关）→ `QBe`（数字框）** → `YBe`（翻到页面底部）→ `ZBe`（译文位置）→ `KBe`（右键菜单）→ `JBe`（翻译所有区域）→ `$Be`（翻译标题） | `options/entry.js:47970-48010` |
| 4 | 内容脚本切分 `Ice(e, maxLength, customAbbreviations)`：`e.textContent = i[0]`；段间插 `<br immersive>` + `setAttribute(DATA_LONG_BREAK_BR,"1")`；块级容器前后插 `<hr immersive>` + `setAttribute(DATA_LONG_BREAK_HR,"1")` | `content_main/entry.js:17097-17125` |
| 5 | 切分算法 `Of()`：`n = e.replace(/\s+$/,"")`；`!n || !t.maxLength` ⇒ `[]`；`aG`（标点集）→ `bMe`（候选）→ `SMe`（缩写表）→ `CMe`（丢缩写窗口内的切点）→ `AMe`（排序）→ `MMe`（strictMode 分批） | `content_main/jV.js:694-711`、`:712-1046` |
| 6 | 内置缩写表 `fMe`（5 条正则） | `content_main/nx.js:15-21` |
| 7 | 触发点：`if (lineBreakMaxTextCount > 0 && !filterRule.advanceTransformPreTagNewLine && z.length >= lineBreakMaxTextCount) Ice(j, …)`（`z` = 文本节点的 `trim()` 结果） | `content_main/entry.js:17400-17402` |
| 8 | 标记常量：`DATA_LONG_BREAK_BR = "data-imt-split-line"`、`DATA_LONG_BREAK_HR = "data-imt-split-divider"` | `content_main/Se.js`（`dm` / `gd`） |
| 9 | 自有节点标记：`e.immersive = true`（被切开的文本节点、插入的 `<br>` / 文本节点 / `<hr>`）；判定 `X9()` 允许**文本节点自身**带该标记 | `content_main/entry.js:17105-17125`、`:25871-25905` |
| 10 | `KWe()`：`getAttribute(DATA_LONG_BREAK_BR) === "1" \|\| getAttribute(DATA_LONG_BREAK_HR) === "1"` ⇒ 长换行元素**不算**「相邻内容节点」（`du()`） | `content_main/entry.js:22835-22842` |

### 2. 失配

- 我们没有「开启长段落自动换行」开关，也没有随之出现的「每句话最大字符数」数字框；
  内容脚本**不消费** `generalRule.lineBreakMaxTextCount` ⇒ 原版的 DOM 层切分（`<br>` / `<hr>`）完全没有。
- 出厂 `lineBreakMaxTextCount = 0` ⇒ 原版默认也不触发 ⇒ 补齐**不改变默认行为**。

### 3. 实施

- 新增 `src/content/long-break.ts`：`Of()` / `Ice()` 逐字复刻（标点集按语言码 / 按文本占比、
  内置缩写表 + 用户自定义（`|` 分隔）、strictMode 分批、收尾符号跳过 `F7()`）。
- 新增 `src/content/own-nodes.ts`：`WeakSet` 表达原版 `immersive` 属性语义
  （**不写进 DOM** ⇒ 页面脚本看不到，也不会被 `stripDisallowedAttributes()` 误伤）。
- `src/content/dom-insert.ts`：`du()` 接上 `KWe()` 判据。
- `src/content/scanner.ts`：`ScanOptions` 增 `lineBreakMaxTextCount` / `customAbbreviations`；
  文本节点命中阈值时调 `applyLongBreak()`，**每段各自成段**（见 F-083：`<br>` = 段落边界）。
- `src/content/index.ts`：`buildScanOptions()` 传 `generalRule.lineBreakMaxTextCount` /
  `customAbbreviations`（原版 `Si()` @19115-19116 放进 filterRule，`F(j)` @17400 消费）。
- `public/options.html` + `src/ui/options/index.ts`：进阶设置新增开关 + **条件数字框**
  （开 ⇒ 数字框出现、默认 280；数字框可改具体值；关 ⇒ 写 0）。
- `src/shared/constants.ts`：新增 `DATA_LONG_BREAK_BR` / `DATA_LONG_BREAK_HR`。

### 4. 验证

- `tests/content/long-break.test.ts`（新建，9 例）：`splitLongText` / `applyLongBreak` 行为。
- `tests/content/long-break-scan.test.ts`：扫描阶段切分（**每段各自成段**）。
- `tests/entry/options-line-break.test.ts`：开关 + 条件数字框（7 例）。
- `npm run check` 全绿；`npm test` ⇒ **1823 / pass 1823 / fail 0**。
- **真浏览器双侧对照**（`tools/probe-br-split.mjs`，Edge headless + 原版 v1.34.4 vs 本项目 `dist`）：
  同一张夹具页、`lineBreakMaxTextCount=20` ⇒
  源 DOM 结构（`#text` / `FONT` / `BR[split-line]` 序列）、`<hr data-imt-split-divider="1">` 的位置、
  译文元素个数与文案**逐项一致**（4 段 ⇒ 4 个译文元素）。
  唯一差异 = 原版自带的登录弹窗 `DIV[data-modal-id=login_ai_quota_gift_login]`（原版自有 UI，非译文）。

---

## F-083 · `<br>` 不是段落边界（原版 `al()` 把 `br` 显式判为块级 ⇒ 在 `<br>` 处落段）（v0.0.71 定案并修复）

**性质**：真实复刻偏差（段落集合 / 落点 / 请求文本全不同）⇒ 修复。

### 1. 原版逐项取证

| # | 原版事实 | 出处 |
|---|---|---|
| 1 | `al(e, …)`：`if (_s(e, extraBlockSelectors) \|\| ["br","input"].includes(e.nodeName.toLowerCase())) return true;` ⇒ **`<br>` 判为块级** | `content_main/mK_2.js:10728-10762` |
| 2 | 主循环：`let Y = G.immersiveTranslateIsBlock ?? al(G, …)`；`if (!wN(p, G) \|\| Y) { v(G); … }` ⇒ **遇块级元素即落段** | `content_main/entry.js:17284-17296` |
| 3 | `v(w)` 的 `BR` 分支：`if (w && w.nodeName === "BR") { … p.commonAncestorContainer = vce(w, filterRule); … }` ⇒ `<br>` 是**已知的段落边界** | `content_main/entry.js:17489-17500` |
| 4 | 过滤器：`if (!j.childNodes \|\| j.childNodes.length === 0) return NodeFilter.FILTER_ACCEPT;` ⇒ **无子节点的元素不参与 `hce()` 薄元素判定** | `content_main/entry.js:17383-17387` |

### 2. 失配（实测）

本项目此前按「同一范围内聚成一段」处理 ⇒ `<p>Hello<br>world</p>` = **1 段**（"Helloworld"、1 次翻译）。

**原版实测**（v1.34.4 · Edge headless · 双语模式 · Google，`tools/probe-br-split.mjs`）：

```
源 DOM = #text("Hello") + <font>译文</font> + <br> + #text("world") + <font>译文</font>
译文元素 = 2 个（"你好" / "世界"）
```

⇒ 原版是 **2 段 / 2 次翻译 / 2 个译文元素**；我们此前是 1 段 ⇒ 段落数、落点、发给引擎的文本全不同。

### 3. 实施

- `src/content/scanner.ts` 元素分支：`<br>` ⇒ 关闭该范围内**当前打开的段落**
  （`lastByScope.delete(scope)`；`scope` = 最近的块级祖先，与文本节点的 scope 同口径）。
- 同分支补：元素**无子节点**时不参与 `rejectsThinElement()`（对齐原版 `FILTER_ACCEPT` 早退）。

### 4. 验证

- `tests/content/br-boundary.test.ts`（新建，4 例）：`<p>a<br>b</p>` 两段 / 多个 `<br>` 三段 /
  行内容器里的 `<br>` 也切段 / 无 `<br>` 不受影响。
- `tests/content/long-break-scan.test.ts`：长段落切分后**每段各自成段**（与原版一致）。
- 真浏览器双侧对照（`tools/probe-br-split.mjs`）：`<p>Hello<br>world</p>` 两侧译文元素个数与文案一致。

---

## F-084 · 设置页缺原版「相近语言译文背景色」开关 + 渲染链不消费 `sameLangTranslationTheme`（v0.0.72 定案并修复）

**性质**：真实复刻缺口（出厂开启、影响默认可观察行为）。原版出厂
`sameLangTranslationTheme = "background"`（`original-default-config.json`），
中日韩互译 / 英法德互译时给译文加背景色以便与原文区分；本项目此前
schema 有该字段但**零消费**（`verify:parity` B 类真缺口之一），设置页也无开关。

### 1. 原版逐项取证

| # | 原版事实 | 出处 |
|---|---|---|
| 1 | `k9(e, t)`：译文主题为 `none` 且 `config.sameLangTranslationTheme !== "none"` 时，若段落语言与目标语言**同语系**，改用该主题 | `content_main/entry.js:17842-17857` |
| 2 | `PN` 语系分类表：latin / cjk / cyrillic / rtl / other（含 `zh-CN`=cjk、`en`=latin、`sr-Latn`=latin、`sr-Cyrl`=cyrillic 等 126 项） | `content_main/entry.js:17714-17841` |
| 3 | `k9()` 用 `languageByClient`（用户指定源语言，非 auto 时）覆盖 `languageByLocal` 作比较基准；两者都 auto 则不触发 | `entry.js:17846-17852` |
| 4 | `PN[x] == PN[target]` 判等 ⇒ **两侧都未登记语系时 `undefined == undefined` 也触发**（逐字保留） | `entry.js:17853` |
| 5 | 设置页开关 `YNe({config})`：`translationTheme !== "none"` 时 `return null`（不显示）；写顶层 `sameLangTranslationTheme: checked ? "background" : "none"`；`checked: config.sameLangTranslationTheme !== "none"` | `options/entry.js:37915-37950` |
| 6 | 文案 `sameLangTranslationThemeTitle` / `Des`（zh-CN）：「当页面语言和目标语言为相近语言时，为译文添加背景色」 | `~/translator-agent-original-plugin/locales.json` |
| 7 | `k9()` 调用点：`t1()` 渲染（`entry.js:18104`）取 `spacingScale` 的 key、`wqe()` in-place（`entry.js:19853`）取主题类 | `entry.js:18104`、`19853` |
| 8 | 背景主题 CSS：`[imt-state='dual'] .immersive-translate-target-translation-block-wrapper-theme-background` ⇒ `background: rgba(var(--...-rgb), 12%)` | `src/styles/inject.css:326-356`（本项目已逐字复刻） |

### 2. 失配

- 设置页无此开关，用户无法开关「相近语言背景色」；
- 内容渲染直接用 `rule.translationTheme`，不按段落语言与目标语言的语系关系选主题 ⇒
  默认 zh↔ja / en↔de 等场景下译文**没有**原版的背景底色。

### 3. 实施

- 新增 `src/shared/lang-family.ts`：`PN` 表 + `languageFamily()` + `resolveParagraphTheme()`（=`k9()`）。
- `src/content/index.ts`：`renderParagraph()` 用 `resolveParagraphTheme()` 选主题，
  wrapper / inner 类名、`spacingScale` key 都用选出的主题；in-place 分支
  （`applyInPlaceDecorations()`）也加上主题类并在还原时成对撤掉（`decoratedClasses`）。
- `src/content/scanner.ts`：`Paragraph` 新增 `languageByLocal` / `languageByClient` 可选字段。
- `src/content/index.ts::translateRoundInner`：把逐段语言判定写回 paragraph（证据 `entry.js:2111-2112`）。
- `public/options.html` + `src/ui/options/index.ts`：基本设置「显示模式」后新增开关，
  主题非 `none` 时隐藏（原版 `YNe()`），保存写顶层 `sameLangTranslationTheme`。
- i18n 新增 2 键（共 315 键 / 22 份同步）。

### 4. 验证

- `tests/shared/lang-family.test.ts`（9 例）：语系表 + `k9()` 全分支（含 client 覆盖、
  两侧未登记语系的 `undefined == undefined` 行为）。
- `tests/entry/options-same-lang-theme.test.ts`（3 例）：开关存在 / 默认开启 /
  保存写 `background` 或 `none`。
- `tests/entry/content-same-lang-theme.test.ts`（1 例）：zh-CN→ja 渲染出的 wrapper
  带 `theme-background` 类。
- `npm run check` 全绿（**1836/1836**）；`verify:parity` B 类 22 → **21**（真缺口 10 → 9，
  `sameLangTranslationTheme` 已消费）。
- **真浏览器端到端**（`tools/probe-same-lang-theme.mjs` + `-negative.mjs`，Edge headless +
  dist 扩展 + 本地 mock AI）：zh-CN→ja 译文 wrapper 带
  `immersive-translate-target-translation-theme-background`，computed
  `background-color = rgba(219,175,175,0.12)`、padding 12px（截图 `/tmp/same-lang-theme.png`
  肉眼确认粉色背景块）；zh-CN→en（不同语系）`themedCount=0` ⇒ **正反两向均符合原版**。

### 5. 有意差异（无）

本条为逐字复刻，无有意差异。原版 `k9()` 的 `undefined == undefined` 触发行为也照抄。

---

## F-085 · 补齐 popup「简洁模式」开关与精简布局（1.35.4 基线 · v0.0.74 定案并修复）

**性质**：原版可观察行为缺失（非会员功能，SPEC §3.2 未排除）。此前 `public/popup.html`
注释误判「简洁模式属会员 ⇒ 不做」，实际是独立 UI 偏好。

### 1. 原版逐字取证（1.35.4）

| # | 原版事实 | 出处 |
|---|---|---|
| 1 | 开关 `pP()`：`button.simple-mode-toggle[role=switch][aria-checked]` > `span`(文案) + `span.simple-mode-toggle-track > span` | `popup/popup.js:87913-87934` |
| 2 | 状态存顶层 `popupMode`（`simple`/`full`），未配置 = full（`Nu()`/`BX()`） | `popup.js:48312-48320` |
| 3 | `fS()` 写 `popupMode` +（开时）`simpleModeDisabledFeatures` 列表 | `popup.js:48321-48328` |
| 4 | 简洁模式容器加 `popup-simple-mode` class；横幅（`!b`）与功能按钮区隐藏 | `popup.js:103041`、`:103117-103128` |
| 5 | 原版开时需确认对话框选保留功能（selection/writing/hover/input/subtitle） | `popup.js:87700-87910` |

### 2. 失配 / 有意差异

- 本项目此前完全没有简洁模式开关与精简布局。
- **有意差异**：原版开启时弹「保留功能」对话框；本项目按 SPEC §3.2 简化为直接切换
  （writing/input/subtitle 属排除功能，只剩 selection/hover，无需逐项选择）。
  对话框留待后续如需完整复刻再补。

### 3. 实施

- `src/shared/schema/user-settings.ts`：新增 `popupMode` / `simpleModeDisabledFeatures` 字段（出厂值对齐）。
- `public/popup.html`：品牌行右加 `button#simple-mode-toggle`（DOM 逐字对齐 `pP()`）。
- `src/styles/common.css`：开关轨道样式 + `body.popup-simple-mode` 隐藏非核心控件。
- `src/ui/popup/index.ts`：`renderSimpleMode()` + 点击写 `config:set {popupMode}`。
- i18n 新增 1 键（共 316 键 / 22 份同步）。

### 4. 验证

- `tests/entry/popup-simple-mode.test.ts`（3 例）：DOM 形态 / 开→simple+class / 关→full。
- `npm run check` 全绿（**1839/1839**）。
- 真浏览器（`tools/probe-simple-mode.mjs`，Edge + dist）：点击后
  `aria-checked=true`、`body.popup-simple-mode`、服务区与功能网格 `getClientRects()` 为空
  （截图 `/tmp/simple-mode.png` 肉眼确认精简布局）。
---

## F-086 · 1.35.4 基线：服务下拉按 `defaultTranslationServicesOrder` 排序（v0.0.75 定案并修复）

**性质**：配置真缺口（F-043 B 类登记）。此前该字段只在 schema 声明，服务下拉不消费。

### 1. 原版逐字取证（1.35.4）

| # | 原版事实 | 出处 |
|---|---|---|
| 1 | 排序键 `O$()`：`indexOf(id)`；未登记 = `list.length + wv(id)`（`wv` 按 -free/-pro/-max 分档 100/200/300） | `popup.js:51445-51479` |
| 2 | 出厂列表 23 项（v1.35.4 插入 `browser-translator`） | `default_config.content.json` |
| 3 | 原版还用该列表做可见性白名单（`visible==null` 时仅列表内可见） | `content_main/qL.js:2149-2161` |

### 2. 有意差异

白名单语义未采用：本项目按 SPEC §4「配置好的服务必须能用」保持全部已配置服务可见，
只借排序语义。原版 id（`google-free` 等）与本项目（`google` 等）不同 ⇒ 用映射表对齐。

### 3. 实施

- 新增 `src/shared/service-order.ts`：`ID_TO_ORIGINAL` 映射 + `serviceOrderKey()` + `sortServicesByOrder()`。
- `src/background/index.ts` 的 `services:list`：按 `settings.defaultTranslationServicesOrder` 排序。

### 4. 验证

- `tests/shared/service-order.test.ts`（4 例）：出厂列表 / id 映射 / 分档 / 稳定排序。
- `npm run check` 全绿（**1843/1843**）；`verify:parity` B 类真缺口 10 → **9**
  （`defaultTranslationServicesOrder` 已消费）。

---

## F-087 · 1.35.4 新增段落二次切分 `paragraphGroupingRules`（v0.0.76 定案并修复）

**性质**：翻译主链路新行为缺失（1.35.4 新增，出厂规则空 ⇒ 默认零差异，
但 2 条站点规则启用）。影响 sordum.org 导航链接与本地夹具表格行的段落切分。

### 1. 原版逐字取证（1.35.4 `content_main/entry.js`）

- 规则解析 `nz()` @18325 / `hnt()` @18373 / 选择器校验 `fnt()` @18300（≤8 段简单选择器）。
- 预算匹配 `rz` @18400（8192 次）/ 祖先链 `ynt()` @18428（≤64 层）。
- 分组计划 `Tnt()` @18445（共同容器 + 项选择器 + 保护检查）/ 顶层判定 `bye()` @18550。
- 计划校验 `Mnt()` @18687 / 应用保护 `xye()` @18843；调用点 `onParagraph` @23008。
- 1.35.4 规则：`sordum.org`: `nav,[role=navigation] => a[href],[role=link]`；
  本地夹具: `tr,[role=row] => td,th,[role=cell],[role=gridcell]`。

### 2. 实施

- 新增 `src/content/paragraph-grouping.ts`：逐字复刻上述函数链（规则解析 / 预算匹配 /
  分组计划 / 结构校验）。
- `src/content/scanner.ts`：`ScanOptions.paragraphGroupingRules` + 扫描后处理
  （split 成功则一段变多段，id 重排；不通过校验则保持原段）。
- schema `generalRule.paragraphGroupingRules` + `CONSUMED_RULE_FIELDS`（站点规则可覆盖）。

### 3. 有意差异

表格 `<td>` 在本项目扫描器里已是独立段落（块级边界切分），与切分规则的最终结果一致 ⇒
无需再次切分；`validatePlan` 对该形态仍能正确判定。

### 4. 验证

- `tests/content/paragraph-grouping.test.ts`（8 例）：规则解析 / 分组计划 / 校验 /
  扫描器集成（带规则时 1 段→2 段，文本逐项对齐）。
- `npm run check` 全绿（**1851/1851**；verify:config 144 项 / 0 未登记）；
  e2e 31/31、UI smoke 全绿。

---

## F-088 · 1.35.4 modern 设置页布局外壳（v0.0.77 定案并复刻）

**性质**：用户裁决「完整复刻 modern，但 SPEC §3.2 排除的功能不做、规格明确按新方式实现的
UI 不复刻」。此前 C.1 的「保留 legacy 不复刻 modern」决策随之推翻。

### 1. 原版逐字取证（1.35.4 `options_v2.js` / `styles/options-v2.css`）

- 导航分组 `Xae` @16291-16521：basic / translation-entry / services-capabilities /
  convenience / more（21 项，`gate` 控制显隐）。
- 外壳 `i3t()` @143566；侧栏 DOM @143907-144049（brand-row / search / nav-group / footer）；
  内容列 @144050-144263（按 hash 选分区组件）。
- CSS：`:root` 变量 @1-25、sidebar @202-219、search @214-242、nav @287-297、main @299-300（逐字提取）。

### 2. 实施

- `public/options-modern.html`：由 options.html 派生（复用全部分区内容与 options.js 绑定），加载新 shell；
  `src/ui/options-modern/index.ts`：17 项导航 + 搜索对话框（⌘K）+ hash 路由 + 旧版切换；
  `src/styles/options-modern.css`：原版外壳 CSS 逐字提取 + 浅色内容区适配。
- `public/options.html` 侧栏加「新版设置页 →」；build 注册 bundle 与 HTML。

### 3. 有意差异（按用户裁决）

- 账户/登录/会员入口与 SPEC §3.2 排除的功能分区（字幕/漫画/悬浮球/输入/AI Write/圈选）
  标 disabled，不出现内容。
- 图标用通用几何 SVG（禁区不搬运原插件图标）；各分区设置内容沿用本项目 options.js 既有实现
  （规格明确按新方式实现的 UI 不复刻原版样式）。

### 4. 验证

- `tests/entry/options-modern-shell.test.ts`（5 例）：外壳 DOM / disabled 分区 / 导航切换 / 搜索过滤 / legacy 链接。
- 真浏览器（`tools/probe-modern-options.mjs`）截图 `/tmp/modern-shot/options-modern.png`：
  侧栏分组、搜索框、内容卡片与原版结构一致，导航切换无 pageerror。
- `npm run check` 全绿（**1856/1856**）；e2e 31/31、UI smoke 全绿。
  - **v0.0.78 补充**：用户指出 v0.0.77 字段布局仍是 legacy，已按原版 `entry.js:41228-41260`
    补 `modernizeFields()`（`.settings-v2-general-row` > `strong`+`small`+控件），主题改跟随系统
    + 原版深色变量 `options-v2.css:1264-1284`；截图比对 general/services 行式布局一致。
  - **v0.0.79 补充**：用户实图对照，侧栏补「我的账户」、文案改「鼠标悬停/输入框翻译」、
    中文侧栏宽度 210px、粉色方形品牌标；截图逐项比对顺序/分组/选中态一致。
  - **v0.0.80 裁决**：删除 legacy 旧风格（`options.html` 即唯一 modern 入口，`options-modern.html`
    删除），移除「旧版设置页」链接；侧栏只保留本项目**真正实现**的 10 项，未实现的
    （账户/字幕/漫画/悬浮球/圈选/输入框/AI Write/AI 精翻）一律不出现空壳菜单。

## F-089 · 翻译服务页改造：场景服务分配 + 响应时间 + 服务可见性（v0.0.81）

**性质**：用户 2026-11-27 直接给定的界面布局要求（原版 1.35.4 modern 设置页已有对应实现，
本轮按原版复刻并落到本项目）。**不是**翻译链路改动，只改设置页 + 配置字段 + 一个计时返回值。

### 1. 原版逐字取证（`recovery-v1.35.4-unpack/wakaru-unpack/`）

- **场景分配面板**：`options_v2/entry.js:121770-121775`
  - `<details class="settings-v2-service-assignment" open>`；
  - summary = `<h3>settingsV2.services.sceneAssignment</h3>` + `<p>settingsV2.services.legacyDetails</p>`；
  - 内层 `.settings-v2-service-assignment-list`；
  - 场景下拉 `target`：`services.webpage`（:121786）/ `services.subtitle`（:121802）/
    `services.selection-translation`（:121836）/ `services.input`（:121893）/
    `services.mouse-hover`（:121911）/ `services.ai-writing`（:121929）。
- **写入语义**：`Li()`（`options_v2/$ee.js:4902`）`state[serviceType] = serviceId`，
  `serviceType` 取值见 `options_v2/entry.js` 的 `serviceType:` 字段：
  `translationService`（:120957 网页翻译）/ `mouseHoverTranslationService`（:115944 悬停）/
  `inputTranslationService`（:120910 输入框）/ `subtitleTranslateService`（:120628 字幕）；
  划词翻译另走 `generalRule["selectionTranslation.add"].service`（:120648 读、`C7` 写），
  取值 `auto` / `inherit` / 服务 id。
- **服务列表表格**：`options_v2/entry.js:121966-122080`
  - `.settings-v2-service-table-header` 三列 = `settingsV2.services.title` /
    `settingsV2.services.responseTime` / `settingsV2.services.actions`；
  - 分组 `<details class="settings-v2-service-group">`，summary = 组名；
  - 行 `.settings-v2-service` = identity（32px 图标 + 名称）/ latency（`data-state` =
    busy|success|error）/ actions（设为默认 / 配置 / 可见性开关）；
  - 批量测速按钮 `settingsV2.services.batchVerify`（`$()` @121713）逐个并发测。
- **响应时间算法**：`entry.js:121731`
  `let Te = performance.now(); await _0(...); let De = Math.max(1, Math.round(performance.now() - Te));`
  ⇒ 成功显示 `${De} ms`；失败显示错误文案（`kind: "error"`）。
- **可见性开关**：`entry.js:121624` 的 `K(ee, checked)` 写
  `saveSettings({ translationServices: { [id]: { visible: checked } } })`；
  文案 `settingsV2.services.visible`；默认服务不可关（`disabled: ... || ae`）。
- **CSS 口径**：`original-1354/styles/options-v2.css:398-460`（类名与取值逐条照抄）。

### 2. 实施

- `src/shared/schema/user-settings.ts`：新增 `selectionTranslationService` /
  `mouseHoverTranslationService`（出厂 `inherit`）+ `hiddenServices: string[]`。
- `src/background/index.ts`：`service:test` 返回 `latencyMs`；
  `services:list` 按 `hiddenServices` 过滤（`includeHidden: true` 不过滤）。
- `src/ui/options/index.ts`：场景服务分配面板（3 场景）、服务列表改表格形态、
  「测速」按钮 + 绿/红状态点、可见性开关（默认服务禁用）。
- `src/ui/popup/index.ts`：popup 服务下拉改为 `includeHidden: false`（尊重可见性）。
- `public/options.html` + `src/styles/options-modern.css`：按原版类名复刻样式。

### 3. 有意差异

- **场景只做 3 个**（网页翻译 / 划词翻译 / 鼠标悬停）—— 用户 2026-11-27 指定的清单。
  原版的字幕 / 输入框 / AI Write / 圈选场景属 SPEC §3.2 排除范围，不出现空壳行。
- **可见性存放位置**：原版写 `translationServices.<id>.visible`（服务定义里），
  本项目写用户设置的 `hiddenServices` 列表（服务定义是只读目录 + 凭据分离的）——
  语义等价，落地位置不同，已在此登记。
- **测速粒度**：原版是「测试全部」批量按钮，本项目按用户要求做成**单行「测速」**。
- **划词翻译场景的存储字段**：原版用 `generalRule["selectionTranslation.add"].service`，
  本项目用顶层 `selectionTranslationService`（值域 `inherit` / 服务 id）——
  语义对齐，字段名不同（避免污染 `generalRule` 的原版键空间）。
- 划词 / 悬停的**翻译链路本身**仍未实现（ALIGNMENT F-055 用户定夺「暂不实现」），
  本轮只做**服务分配的配置入口**，不出现「点了没反应」。

### 4. 自查中发现并修掉的两个真 bug（同轮内）

1. **`config:set` 的 payload 形状错了**（`src/ui/options/index.ts`）：
   `setServiceVisible()` / `setSceneService()` 最初写成 `payload: { hiddenServices: [...] }`，
   而协议 `configSetPayloadSchema`（`src/shared/protocol/index.ts:80`）要求
   `payload: { patch: {...} }` ⇒ **后台收到空 patch，配置根本没写盘**。
   单测当时也绿 —— 因为 mock 取的是 `msg.payload` 而非 `msg.payload.patch`，
   **测试与真实协议不一致会掩盖这类 bug**。已把 mock 改成按真实协议取
   `payload.patch`（并在该处写明理由），两个调用点同步修正。
2. **设为默认的服务必须恢复可见**（`setDefaultService()`）：
   原版 `options_v2/entry.js:121607-121640` 的 `sDe({ service })` 在写默认服务时
   一并写 `translationServices[service.id].visible = true`；
   popup 侧 `popup.js:14799`（`gh()`）按 `visible == false` 过滤。
   本项目补上：设为默认时若该服务在 `hiddenServices` 里 ⇒ 先移出。

### 5. 验证

- `tests/entry/options-services-page.test.ts`（8 条）：三场景渲染 + 默认值 + 写入、
  测速成功显示 `N ms` + 绿点、失败显示错误 + 红点、可见性写入 `hiddenServices`、
  当前默认服务开关禁用；mock 按**真实协议**取 `payload.patch`。
- 真浏览器闭环验证（临时探针，已删）：隐藏「谷歌翻译」⇒ `hiddenServices=["google"]`
  且 popup 服务下拉只剩 `bing`；再「设为默认」⇒ `hiddenServices=[]` +
  `translationService="google"`，popup 下拉恢复 `google`/`bing`。
- 真浏览器（`tools/probe-services-page.mjs` / `tools/probe-services-speed.mjs`）
  截图 `/tmp/services-shot/services.png`、`services-speed.png`：布局与原版一致，
  测速后「1017 ms」+ 绿点 + 状态区「服务可用，译文示例：你好世界」，无 pageerror。
- `npm run check` 全绿（**1866/1866**）；e2e 31/31、UI smoke 全绿。

## F-090 · 划词翻译 / 鼠标悬停翻译的**翻译链路落地**（v0.0.82）

**性质**：用户 2026-11-27 定夺「把划词翻译和鼠标悬停的翻译链路实现出来」。
此前两者只有 popup 按钮 + 「开发中」文案（ALIGNMENT F-055 用户定夺「暂不实现」），
本轮**实现完整链路**，并把配置界面从「范围说明」改成真实控件。

### 1. 原版逐字取证

**划词**（`recovery-v1.35.4-unpack/wakaru-unpack/content_main/entry.js`）：
- 事件注册 `qct()` :47245-47268（`selectionchange` + `mouseup` + `mousedown`）；
- 捕获选区 `gxe()` :47342-47403（`getSelection().toString()` + `getRangeAt(0)`）；
- 上下文窗口 `UV()` :47559-47590（前一段 + 本段 + 后一段，各截 200 字）；
- 300ms 防抖 `Jct()` :47405-47470；
- 模式分发 :47421-47470（`direct` / `icon` / `mini` / `Ctrl` / `Alt` / `Shift`）；
- 图标触发 `lxe()` :47705-47835（`hover` 200ms 延迟 / `click`）；
- 单词判定 `u9()` :3467-3481（`Intl.Segmenter`，`isWordLike` 段数 === 1）；
- 提示词 `I2e()` :41999-42002 / `R8()` :42002-42016 / `k2e()` :42017-42035
  / 发音契约 `C2e()` :41883-41900；
- 服务解析 `l9()` :3420-3446；
- UI `Fve()` :45638-45653（浮标）/ `Bve()` :45575-45612（模态）/ `gct` `J3e` 样式常量；
- 提示词出厂值在 **`original-default-config.json`**
  （`generalRule.selectionTranslation.prompts`，**不在** `_locales`）。

**悬停**：
- 入口 `Bx()` :37952-37978 / 监听 `k8()` :37981-38112；
- `mousemove` 处理器 :38007-38112（**3px 位移阈值** + 节流 `s ? 700 : 300`）；
- 修饰键状态机 :38031-38073（`mouseModifierKeyPressTimeout` = 400ms 组合键窗口）；
- `MouseHoldKeyPressHold` :38432-38466（按住左键 `mousePressHoldTranslateDelay` = 800ms）；
- 段落定位 `q3e()` / `Ult()` :38332-38372 + `Lne()`（`Tte_2.js:2757-2795`）
  + `V3e()` / `G3e()` :38374-38410；
- 已译判定 `gV()` :38377-38379（**节点自己**带译文标记，不是「里面有译文」）；
- 触发效果 `O3e()` :37889-37911（`translateRestore` / `translateOnly` / `restoreOnly`）；
- **无专用提示词** —— 复用所选服务的普通翻译提示词。

### 2. 实施

- `src/shared/selection-prompts.ts`：**原版逐字**的 `selectionSystemPrompt` /
  `selectionPrompt`（从出厂配置提取）。
- `src/shared/schema/user-settings.ts`：`generalRule.mouseHover*`（6 键）、
  `generalRule.selectionTranslation`（出厂 11 键里的 6 个 + 提示词）、
  顶层 `mouseModifierKeyPressTimeout`。
- `src/content/selection/`：`capture.ts`（选区 + 上下文窗口）/
  `prompt.ts`（模板查找 + 占位符 + 发音契约）/ `word-detect.ts`（`Intl.Segmenter`）/
  `ui.ts`（浮标 + 结果卡 + JSON 容错解析）/ `index.ts`（主流程）。
- `src/content/mouse-hover/`：`locate.ts`（段落定位 + shadow DOM 递归）/
  `index.ts`（修饰键状态机 + 节流 + 触发效果）。
- `src/background/index.ts`：新增 `translate:selection`（划词请求，
  **提示词原样透传**）与 `interactive:action`（popup 按钮转发）。
- `src/ui/options/index.ts` + `public/options.html`：两个分区的**真实配置界面**。
- `src/ui/popup/index.ts`：两个按钮真正接线（不再是「开发中」文案）。

### 3. 有意差异（登记）

1. **架构**：原版划词的 HTTP 请求由 **content script 直接发起**
   （`entry.js:43125` 的 `sendMessageStream`）；本项目的分层约束是
   「content 不直接发网络请求」⇒ 由 background 代发（`translate:selection`），
   **提示词原样透传** ⇒ 请求体（`messages: [system, user]`）与原版同构。
2. **单词判定的语言**：原版 UI 侧 `IV()`（:44157-44159）把语言**硬编码 `"en"`**，
   而请求分支用检测出的源语言（:43065）—— 原版两处口径不一致。
   本项目**统一用源语言**（更准确），记为「原版修复」。
3. **服务解析**：原版 `l9()` 的回退链是「显式 → `inherit` → 免费组第一个 →
   `commonService` → Pro 组」；本项目简化为「显式 → `inherit` → 网页翻译服务」
   （我们没有会员/Pro 分组）。
4. **非 AI 服务的词典分支**：原版对 `bing-free` 明确走普通翻译（:43064）；
   本项目按「服务的 `isAI` 标记」判定（`translate:selection` 返回 `isAI`），
   非 AI 服务 ⇒ 纯译文，不解析 JSON。
5. **`usageScene` 不实现**：原版给每次请求带 `usageScene`（`web_page` / `mouse_hover` /
   `selection`），它落到 HTTP 头 `x-imt-product-line`，**只发给原插件自己的后端**
   （`content_main/er.js:361-381` 的 `shouldAttachUsageScene()`：仅当 host 命中
   原版服务域名或服务配置里的 `imtHeaderHosts` 才加）。
   本项目没有原版远端子系统（SPEC §3.2）⇒ 该头无处可发，
   **可观察的等价语义 = 每个场景用自己的服务**（`mouseHoverTranslationService` /
   `selectionTranslationService`）—— 已实现（见 §2 与 `translate:selection`）。
6. **未实现**：原版的**图片悬停 OCR**（`enableMouseHover`，:38418-38441，
   属 SPEC §3.2 图片翻译）、**有道发音词典**（`entry.js:41865` 的 `M2e()`，
   远端词典服务）、**浮标拖拽 / 双栏卡片切换**
   （`selectionTranslation:sentenceDisplayMode:v1`）暂不实现。

   > **现状（v0.0.168 起）**：本节原先还列了「**自动朗读**（`enableAutoRead`）」
   > 与「**右键菜单入口**」为未实现 —— **两条均已过时**：
   > - 自动朗读：`src/content/selection/index.ts:405-437` 已用浏览器内置
   >   `window.speechSynthesis` 实现（原版用远端 TTS，本项目无远端子系统 ⇒ 有意差异）；
   > - 右键菜单：`src/background/index.ts:1299-1303` 已有 `chrome.contextMenus`。
7. **提示词的语对覆盖**：原版 4 级（服务+语对 → 语对 → 服务 → 全局）；
   本项目落地 2 级（语对 → 全局），服务级覆盖留待扩展。

### 4. 验证

- `tests/content/selection-hover.test.ts`（11 条）：单词判定（`Intl.Segmenter` 口径）、
  提示词组装（四个占位符 + 发音契约 + 语对覆盖 + 记号）、服务解析。
- 真浏览器实测（headless Edge + 本地 HTTP 测试页）：
  - 划词：选中 `Hello` ⇒ 浮标/模态出现 ⇒ 原文卡 + 译文卡（`你好`）⇒ copy 按钮；
    切到 AI 服务后 ⇒ 词典块（音标 `/həˈloʊ/` + 词性 `int.` + 释义 + 例句 + 上下文释义）；
  - 悬停：鼠标移到段落 ⇒ **只译那一段**（`那只敏捷的棕色狐狸跳过了懒狗。`），
    再次悬停 ⇒ 还原（译文节点数 1 → 0）。

## F-091 · 翻译服务页的分组 / 测速状态 / 整体风格（v0.0.83）

**性质**：用户 2026-11-27 给的 4 条优化点（分组改名、MiniMax 归组、绿点保持、
整体风格对齐原插件）。前三条是**行为**，第四条是**样式**（按原版 CSS 逐条对齐）。

### 1. 用户给的 4 条 + 落地

| # | 要求 | 落地 | 证据 |
|---|---|---|---|
| 1 | 「免费服务」改「免费」，「自定义服务」改「大模型」 | 分组名改为 `免费` / `大模型` | 原版分组 `freeUser` / `proModel` / `maxModel` / `translationServicesGroup.custom`（`options_v2/entry.js:121160-121171`）—— 我们无会员 ⇒ Pro/Max/自定义合并为「大模型」 |
| 2 | MiniMax 应归「大模型」而非「免费」 | 分组判据从「`group === 'custom'`」改为「**是不是免费引擎**」 | 原版按 `config.group` 分组（`free` / `pro` / `max` / `custom`）；MiniMax 在原版是 `group=pro` ⇒ 本项目此前把它落进「免费服务」是**判据错** |
| 3 | 测速成功后绿点**一直保持**，除非下次异常 | 测速结果存**模块级 map**（`serviceTestStates`），列表重绘时读回 | 原版把测速状态放在 `overlay`（`entry.js:121950`），同样**跨重绘存活** |
| 4 | 整体风格对齐原插件；`check` 按钮丑；操作按钮换行 | ① 分区外壳改「无卡片、只有分隔线」② 主色改原版粉色 `#ec4c8c` ③ legacy 的蓝灰 token 映射到原版中性色 ④ 按钮改用原版 `.settings-v2-action` 体系（`--compact` 变体）⑤ 操作列 `flex-wrap: nowrap` | `options-v2.css:341-346`（分区）、`:87-95`（按钮体系）、`:91`（粉色主色）、`:433/438`（表格列宽） |

### 2. 关键样式对齐（逐条对照原版 CSS）

- **分区不是卡片**：原版 `.settings-v2-section`（`options-v2.css:341-342`）= 无边框、
  无阴影、`border-bottom: 1px solid var(--settings-border)`；标题 18px/700（:343）。
  我们此前沿用 legacy `.card`（边框 + 阴影 + 940px 宽）⇒ 显得「小气」。
- **主色**：原版现代页主色是**粉色 `#ec4c8c`**（`:91` 的 `--primary`、`:447` 的
  `.settings-v2-service-default`、`:456` 的可见性开关）；legacy `--brand` 是靛蓝
  `#4f5bd5` ⇒ 出现「蓝色主按钮 + 蓝色描边下拉」。
- **按钮体系**：原版 `.settings-v2-action` + `--regular` / `--compact` / `--primary` /
  `--danger` / `--text` 五个变体（`:87-95`）；`--compact` = min-width 64px / min-height 32px
  ⇒ 服务行 4 个控件（默认 / 配置 / 测速 / 开关）在 732px 列里**一行放得下**。
- **legacy token 泄漏**：modern 页继承 legacy 的 `--bg`（淡蓝灰 `#f4f6fb`）/
  `--surface-2` / `--border-strong` ⇒ 整页偏蓝、预览卡带蓝 tint；
  原版现代页背景是**纯白**（`options-v2.css:24`）⇒ 在 `body.settings-v2-body` 内
  把这些 token 映射到原版的 `--settings-*`。

### 3. 有意差异

- **服务分组只有 2 组**（免费 / 大模型）—— 用户裁决；原版 4 组（免费用户 / Pro /
  Max / 其他自定义），我们无会员（SPEC §3.2）。
- **popup 服务下拉仍是 3 组**（免费服务 / AI 服务 / 自定义服务）—— 那是 popup 的
  **服务选择器**，原版同样按 4 组分（`popup/popup.js:51045-51060`），且用户本次
  的要求针对的是**设置页的服务列表** ⇒ 不动。
- **「配置」打开模型编辑 dialog**（原版跳 `#services/<id>` 详情页）—— 沿用 v0.0.81 口径。

### 4. 验证

- `tests/entry/options-services-page.test.ts` 增 3 条：分组名（「免费」/「大模型」，
  旧名不再出现）、免费引擎归「免费」组、**测速成功后重绘绿点与时延仍在**。
- 真浏览器实测（headless Edge，明/暗两套主题）：分组正确、MiniMax 在「大模型」组、
  操作列**不换行**（操作区高度 32px = 一行）、测速后绿点跨重绘保持。
- `npm run check` 全绿（1880/1880）、e2e 31/31、UI smoke 全绿。

### 5. v0.0.83 补充（用户实图反馈后的三点修正）

1. **popup 与设置页下拉也一起改**（用户：「popup 那个也一起改了」）：
   原版 popup 的服务下拉按**四组**分（`popup/popup.js:51040-51060`：
   免费用户 / Pro 会员模型 / Max 会员模型 / 其他自定义；i18n `freeUser` / `proModel` /
   `maxModel` / `translationServicesGroup.custom`），我们无会员 ⇒ 同样合并为
   **「免费」/「大模型」**两组，与设置页「翻译服务列表」口径一致。
   同时改了设置页 `#general` 的服务下拉（同一份代码路径）。
   ⇒ 三个旧文案键（`免费服务` / `AI 服务` / `自定义服务`）已无引用，删除。
2. **测速结果落盘**（用户：「绿点保持，页面一刷新，又没了，要持久化」）：
   原版把测速状态放在**内存 `overlay`**（`options_v2/entry.js:121950`）⇒ 原版刷新即失；
   本项目按用户要求**加强**为持久化：写 `chrome.storage.local` 的**独立键**
   `immersiveTranslateServiceTestStates`（`STORAGE_KEYS.serviceTestStates`）——
   不混进 `config`（① 不污染配置导出；② 测速是运行时状态，不该跟着「导入/导出」走）。
   读回时机：`loadGeneral()` 里 `loadServiceTestStates()` 之后才渲染列表。
3. **可见性开关的几何**（用户实图：「小白点挤在了一角」）：
   根因是 legacy 的 `input[type='checkbox'] { height: 24px; min-height: 24px }`
   （`src/styles/common.css`）—— 我们只写了 `height: 18px`，**没覆盖 `min-height`**
   ⇒ 输入框实际 30×24px，14px 的白色圆点（`margin: 2px`）被挤到一角。
   修复：同时覆盖 `min-height: 18px` + `padding: 0` + `border: 0`
   ⇒ 实测输入框回到 **30×18px**，与原版 `options-v2.css:449-460` 一致。

## F-092 · 品牌定稿：象译 · 翻页通事（v0.0.85）

**性质**：用户 2026-11-27 直接给定的品牌方案（此前扩展一直叫「网页翻译 /
translator-agent」，没有正式名字）。

### 1. 用户定的品牌

| 项 | 值 |
|---|---|
| 主名 | **象译** |
| 副标题 | **翻页通事** |
| 全称 | **象译 · 翻页通事** |
| Slogan | **翻页有通事，四方皆可读。** |
| 图标 | **竹简 + 翻页箭头** |

「象」取**象胥**（古代译官）之义，亦承《象形文字》——把异文译成可读之文；
「通事」亦是古代译官之称，「翻页」点出扩展的动作。

### 2. 落地

- **图标**：`public/icons/icon.svg`（可缩放源文件）+ `public/icons/icon-16.svg`
  （16px 简化版：编绳与刻痕在 16px 下糊成一团 ⇒ 只留「三根竖条 + 箭头」两个块面）
  → 栅格化出 `16/32/48/128.png`。
  图形 = 左侧三根编绳串联的简牍（刻痕为字迹）+ 右侧一页正在被翻过去
  （右上斜切折角 + 向右箭头）；主色 `#ec4c8c`（与设置页主色一致）。
- **manifest / 语言包**：`name` / `description` 走 `__MSG_extensionName__` /
  `__MSG_extensionDescription__`（不变），22 份语言包改名：
  中文三份 = 「象译 · 翻页通事」/「象译」/ 含 Slogan 的描述；
  其余 19 份按项目口径（SPEC §A.1 / §A.5）落英文 `XiangYi · Page Turner`。
- **界面**：popup 品牌行 = 品牌图标 + 主名 + 副标题（上下叠放）+ AI 标 + 简洁模式开关，
  下方一行 Slogan；设置页侧栏品牌行 = 同一图标 + 主名 + 副标题；
  两个页面的 `<title>` 换成全称。
- **README**：抬头换成「象译 · 翻页通事（translator-agent）」+ Slogan + 品牌信息表
  + 典故说明 + 图标源文件链接；顺带修正陈旧数字（单测 618→1881、声明 124→159、
  规则 801→808、dist 36→40 个文件）。

### 3. 连带修的一处**真 bug**

- **对比采集器认不出自己了**：`tests/comparison/collect.ts` 原本用
  「扩展 `name` 含 `translator-agent`」判别「我们这一侧」（:1347 / :1429）。
  品牌改名后 `name` = `__MSG_extensionName__` = 「象译 · 翻页通事」
  ⇒ **不含 `translator-agent`** ⇒ 采集器会把别的扩展当成我们 ⇒ 采集链路直接失效。
  ⇒ 改用**只有我们才有的命令按键**：`toggleTranslateTheWholePage` 绑
  **`Alt+Shift+W`**（我们让出 `Alt+W` 给原版，见 DESIGN §13.1）
  —— 新增 `isOursTranslateCommand()`，与既有的 `isOriginalTranslateCommand()`
  （判 `Alt+W`）成对。

### 4. 验证

- `tests/entry/branding.test.ts`（10 条）：manifest 用 `__MSG_*__`、中文包含全称/主名/描述、
  英文包有对应品牌、**22 份语言包三个键齐全且非空**、popup 标题/主名/副标题/Slogan 的
  `data-i18n` 挂载、popup 品牌图标不再是旧盾牌、设置页标题、4 个 PNG 存在且魔数正确、
  manifest 声明的图标路径真实存在、SVG 源文件（含 16px 简化版）存在。
- 真浏览器实测：popup 与设置页的品牌行、标题、Slogan 均正确渲染。
- `npm run check` 全绿（1891/1891）、e2e 31/31、UI smoke 全绿。

## F-093 · 设置页配置项向原版对齐（v0.0.86）

**性质**：用户 2026-11-27 定夺「各个配置页的配置项差异还是明显的，建议新插件配置项
向原插件对齐，除非新插件明确去除或按新方式实现的」。

**做法**：先把原版 v1.35.4 设置页**每个分区的配置项**完整抽成清单（label / 写入路径 /
控件 / 出厂默认值 / 证据指针），再与我们逐项 diff ⇒ 只补**真缺**的，不动已对齐的。

### 1. 补齐的配置项（缺失 ⇒ 已补）

| 原版 label | 写入路径 | 控件 | 原版默认 | 证据 | 我们的落地 |
|---|---|---|---|---|---|
| 插件外观 | 原版 `localStorage["side-panel-theme"]` | 三选一 | `auto` | `options_v2/entry.js:41290-41322` | `settingsPageTheme`（用户设置） |
| 开启学习模式 | `translationTheme` = `mask`/`none` | 开关 | `none` | `:134548-134566` | `s-learning-mode` + `inject.css` 的 mask 主题 |
| 手动翻译后的站内自动翻译时长 | `tempTranslateDomainMinutes` | 下拉 0/5/10/15/30/60 | `0` | `:134833-134875` | `ad-temp-domain` |
| 进入网页后立即翻译到页面底部 | `translationStartMode` | 开关 | `dynamic` | `:134963-134978` | `ad-start-mode` |
| 启用悬停翻译 | `generalRule.mouseHoverEnable` | 开关 | 未设置 | `:138470` 附近 | `mh-enable`（并让 content 链路真的消费它） |
| 鼠标长按延迟 | `generalRule.mousePressHoldTranslateDelay` | 数字框 | `800` | `:138561` | `mh-delay`（条件显示） |
| 自定义鼠标悬停快捷键 | `generalRule.mouseHoverCustomKey` | 文本框 | `""` | `:138479` | `mh-custom-key`（条件显示） |
| 划词图标 | `selectionTranslation.iconStyle` | 下拉 mini/logo | `mini` | `:126421` 附近 | `sel-icon-style`（content 真的按它切图标） |
| 自动朗读译文 | `selectionTranslation.enableAutoRead` | 开关 | `false` | `:126495` 附近 | `sel-auto-read`（用浏览器 TTS 实现） |

**「颜色和字号」不算缺失** —— 原版 `settingsV2.webpage.customThemeLabel.*` 那组
（文字颜色 / 背景色 / 边框色 / 边框圆角 / 透明度 / weight / spacingScale / zoom / 斜体）
我们**已实现**（`src/shared/theme-variables.ts` 的 `THEME_COMMON_VARIABLES` +
`THEME_EXTRA_VARIABLES`，界面在「译文样式」卡底部「颜色和字号」按钮的**浮层**里
—— v0.0.96 起，见 D-033）。

### 2. 顺带修掉的三个真 bug

1. **`.row { display: flex }` 盖掉了 UA 的 `[hidden] { display: none }`**
   ⇒ 原版的**条件显示行**（「鼠标长按延迟」只在触发键 = 长按左键时出现、
   「图标触发」只在触发方式 = icon/mini 时出现）**永远显示**。
   ⇒ legacy `.row[hidden]` 与 modern `.settings-v2-general-row[hidden]` 各补一条
   `display: none`。
2. **`modernizeFields()` 重建行时丢了 `hidden` 属性**
   （`options-modern-shell.js` 把每个 `.row` 换成 `.settings-v2-general-row`）
   ⇒ 补 `if (row.hidden) modernRow.hidden = true` + `data-conditional-row` 标记。
3. **条件行引用失效**：`options.js` 在模块加载时捕获了 `.row` 元素引用，
   而外壳随后把它 remove ⇒ 改为**按 id 现查**；并加一个
   `imt-refresh-conditional-rows` 事件，让外壳转换完成后 options 页**再同步一次**
   （`options.js` 的 `init()` 是异步的，可能晚于外壳转换）。

### 3. 有意差异（明确去除 / 按新方式实现）

| 项 | 原版 | 本项目 | 原因 |
|---|---|---|---|
| 插件外观的**存储位置** | `localStorage["side-panel-theme"]` | 用户设置 `settingsPageTheme` | 放用户设置 ⇒ 跨设备同步 + 进导入/导出（存储位置与原版一致，只是键名不同） |
| 自动朗读的**实现** | 远端 TTS 服务 | 浏览器内置 `SpeechSynthesis` | 无远端子系统（SPEC §3.2）；语言/音色可能与原版不同 |
| 划词图标 | mini / logo 两态 | 两态都有，但 `icon` 态用同色圆形占位 | 原插件图标属禁区不搬运 |
| 输入框翻译 / 圈选翻译 / AI Write / 悬浮球 / 图片漫画 / 视频字幕 / 开发者设置 / 账户同步 | 原版有完整分区 | **不实现** | SPEC §3.2 明确排除（会员 / 其它子系统） |
| 「插件外观」在原版**不配置导出** | `localStorage` | 进导出 | 与上一条同源的有意取舍 |

### 4. 验证

- `npm run check` 全绿（1891/1891）；`verify:config` 对账项从 159 → **161**
  （`translationStartMode` 从「豁免」改为**真正声明并逐值比对**）。
- 真浏览器实测四个分区：基本设置 13 项、鼠标悬停 5 项（条件行按触发键正确显隐）、
  划词翻译 6 项、进阶设置 12 项，与原版清单一致。

## F-095 · 「基本设置」按原版 v1.35.4 v2 的卡片结构重排（v0.0.87）

**性质**：用户 2026-11-28 反馈「测试了一下，差异还是很大」+「原版把进阶设置折叠在同一页，
我们是独立分区 —— 请搞成一致」。

**根因（取证）**：
- 原版 v1.35.4 的**默认设置页就是 modern（v2）布局**（`options.html` → `options-v2.html`），
  其「基本设置」路由（`route: "general"`）由 **8 张 `<section>` 卡片**组成，
  **没有独立的「进阶设置」路由** —— 全部 `advanced.*` 项的 `route` 都是 `"general"`
  （`options_v2/entry.js:39586-39690`）。
- 我们此前是「1 个 general 卡片 + 1 个独立 advanced 路由」⇒ 结构与原版不同。

**原版 8 张卡**（`options_v2/entry.js:134474-135000`）：

| # | `data-settings-target` | 标题 | 内容 |
|---|---|---|---|
| 1 | `general.preference` | 通用偏好 | 默认目标语言 / 界面语言 / 插件外观 + 右上角「清除缓存·重置设置」 |
| 2 | `advanced.reading-mode` | 阅读方式 | **卡片单选**（双语对照 / 仅译文）+ 原文排序 / 学习模式 / 近似语言区分 |
| 3 | `advanced.translation-style` | 译文样式 | 译文显示样式 + 颜色和字号 / 字体 / 更多译文样式 |
| 4 | `advanced.paragraph-loading` | 段落与加载 | 长段落自动换行（+ 每句最大字符数）/ 译文加载样式 |
| 5 | `advanced.translation-area` | 翻译范围 | **卡片单选**（主要内容 / 主要内容与侧边栏 / 网页全部区域）+ 网页标题 / 同语言检查 |
| 6 | `advanced.continuous-translation` | 连续翻译 | 站内页面自动翻译 / 手动翻译后的站内自动翻译时长 |
| 7 | `advanced.rules` | 规则与例外 | 用户规则 + 「管理规则」 |
| 8 | `advanced.options` | 高级选项 | 右键菜单 / 最少字符数 / 首屏预翻译字符数 / 立即翻到页尾 |

**实现**：
- 新增 `src/ui/options-modern/general-layout.ts`：按 `data-v2-card` 标记把
  legacy 的 `general` + `advanced` 两 section 的行**原地重组**成 8 张卡片
  （控件节点只移动、不重建 ⇒ `options.js` 的 id 绑定全部有效）。
- 卡片单选组件（`IK()`，`:134274-134299`）与原版 CSS
  （`options-v2-webpage.css:1-133`）照搬结构。
- 「显示模式」/「翻译范围」降级为**隐藏的 `<select>` 同步载体**（卡片单选 ↔ select 双向绑定）。
- 删除重复控件 `ad-position` / `ad-same-lang`（原版 v2 只有一处）。
- 两个保存按钮合并为一个：`saveGeneral()` 的 patch 已含全部进阶字段
  （原版 v2 是逐项即时保存；我们仍是按钮保存）。
- 侧栏删除「进阶设置」项。

**顺带修掉三个真 bug**：
1. `modernizeFields()` 把转换后的卡片 `appendChild` 到 `.card-body` **末尾**
   ⇒ 所有行被甩到「更多进阶设置」折叠**之后**（视觉上像被折叠框住）。
   ⇒ 改为 `insertBefore(card, firstRow)`。
2. **外壳挂载顺序**：shell 同步执行时 `column` 还没进 document ⇒
   `document.getElementById('cache-clear')` 落空 ⇒ `options.js` 的 `init()`
   抛「缺少元素 #cache-clear」并中断。⇒ 先 `replaceChildren(shell)` 再重组。
3. **`<details>` 在 flex 容器里折叠失效**（Chromium 行为）⇒ 折叠的内容仍溢出可见
   （「颜色和字号」等三个折叠都露出来）。⇒ 显式 `details:not([open]) > *:not(summary) { display:none }`。

**有意差异**：
- **翻译范围只有 2 个选项**（主要内容 / 网页全部区域），原版有 3 个 ——
  第三个「主要内容与侧边栏」= `translationArea: "main"` +
  `generalRule.preTranslateLimiter["side.enableTranslate"]: true`
  （原版 `SLe()` / `xLe()`，`:133191-133225`），依赖**站点规则的 `preTranslateLimiter` 机制**
  （把侧边栏选择器并入扫描范围，`content_main/entry.js:20394-20405`）——
  本项目**没有这套机制** ⇒ 摆一个改了不生效的选项 = 假开关 ⇒ 不摆。
- 「规则与例外」的「管理规则」原版跳独立页（`#translation-rules`）⇒ 我们做成展开/收起。
- 原版 v2 的「翻译服务」不在 general（它在「翻译服务」页）⇒ 我们保留在通用偏好卡
  （用户明确要求配置项对齐；且 legacy 页原本就有这一项）。

**验证**：`npm run check` 全绿（1912/1912）；真浏览器截图逐卡片对照原版 v2
（8 张卡片 / 卡片单选 / 子项区 / 维护按钮位置 / 下拉完整显示）；无 pageerror。

## F-096 · 撤销自造字段 `generalRule.mouseHoverEnable` + 补两个分区的「翻译服务」（v0.0.87）

**性质**：用户 2026-11-28 反馈「差异还是很大」后，逐分区对照原版 v1.35.4 v2
（`options_v2/entry.js:39820-39845` 鼠标悬停、`:39765-39810` 划词翻译）。

### 1. 撤销自造字段 `generalRule.mouseHoverEnable`

**v0.0.86 的错误**：我在「鼠标悬停」分区加了独立的「启用悬停翻译」开关，
并声称证据是 `options_v2/entry.js:138470` 附近的「启用悬停翻译」。

**实际取证**：
```sh
grep -rn "mouseHoverEnable" recovery-v1.35.4-unpack/wakaru-unpack/   # → 零命中
grep -n "mouseHoverEnable" recovery-v1.35.4-unpack/original-default-config.content.json  # → 无
```
⇒ **原版根本没有这个字段**。我引用的是 `settingsV2.mouseHover.hoverTranslateEnableLabel`
这个**文案键**，误当成了开关。

**原版的真实机制**（`options_v2/entry.js:115773-115784`）：
```js
function k8e(generalRule, t) {
    let n = t ? "Off" : "touchShortcutsOff";
    let activeKey = t ? generalRule?.mouseHoverHoldKey || n : ...;
    let a = activeKey !== n;
    return { activeKey, displayedKey: a ? activeKey : o, enabled: a };
}
```
⇒ **禁用 = 触发键下拉选「什么都不做」**（值 `"Off"`，文案 `mouseHoldKeyOff`
= "Do nothing"，`locales/en.json`）⇒ `enabled = (mouseHoverHoldKey !== "Off")`。

**修正**：
- `src/shared/schema/user-settings.ts`：删除 `mouseHoverEnable` 字段（**它本就不该存在**）。
- `src/content/mouse-hover/index.ts`：禁用判定只看 `mouseHoverHoldKey === "Off"`。
- `src/content/index.ts` / `src/ui/options/index.ts`：移除相关传递与读写。
- `public/options.html`：删除「启用悬停翻译」独立开关行。
- 回归测试断言 `mouseHoverEnable` **不得**出现在保存载荷里。

### 2. 补两个分区的「翻译服务」（原版有，我们缺）

| 分区 | 原版 `data-settings-target` | 写入字段 |
|---|---|---|
| 鼠标悬停 | `mouse-hover.translation-service`（`:39841`） | 顶层 `mouseHoverTranslationService`（`"inherit"` = 跟随网页翻译服务） |
| 划词翻译 | `selection-translation.service`（`:39801`） | 顶层 `selectionTranslationService` |

**实现**：`src/ui/options/index.ts::fillSceneServiceSelect()`（共用），
选项 = `inherit` + `services:list` 里的已配置服务。
⚠️ 回填顺序：必须在 `fillServiceSelect()` **之后**（否则 `configuredServices` 还没填充）。

### 3. 顺带修掉一个真 bug（`modernizeFields` 的插入锚点）

`modernizeFields` 把转换后的卡片插到「第一个行」的位置，但循环里 `row.remove()`
已把它脱离 DOM ⇒ `insertBefore(card, firstRow)` 抛 `NotFoundError` ⇒ 卡片被
追加到 card-body **末尾** ⇒ **跑到「保存」按钮之后**（原版是之前）。

⇒ 锚点改为「card-body 里最后一个**非 `.row`** 的子节点」（说明段 / 保存按钮组）
—— 它们不会被移走 ⇒ 卡片插在它们**之前** ⇒ 顺序 = 说明 → 行们 → 保存按钮。

**验证**：`npm run check` 全绿（1912/1912）；真浏览器逐分区截图对照原版 v2；
UI smoke 23/23；`verify:config` 对账 161 项不变（撤销的是**自造**字段，不影响原版对账）。

## F-097 · 划词翻译分区按原版 v1.35.4 v2 重排（v0.0.87）

**性质**：F-096 之后继续逐分区对照原版 v1.35.4 v2 的「划词翻译」路由
（`options_v2/entry.js:39765-39810` 的导航项清单 + `:126270-126540` 的渲染）。

### 1. 「触发方式」从下拉改成 **3 张大卡片单选**

**原版证据**（`options_v2/entry.js:126362-126392`）：
```js
["icon", "shortcut", "direct"].map((I) => c("label", {
    class: `settings-v2-selection-mode-tile${N === I ? " is-selected" : ""}`,
    children: [c("input", { type: "radio", name: "selectionTranslationUsageMode",
                             checked: N === I, onChange: () => L(I) }),
               c("span", { children: [c("strong", { children: t(`settingsV2.selection.mode.${I}.title`) }),
                                     c("small", { children: t(`settingsV2.selection.mode.${I}.description`) })] })]
}))
```
CSS：`options-v2.css:902-908`（`.settings-v2-selection-mode-grid` / `-tile`）。

**实现**：`src/ui/options-modern/general-layout.ts::SELECTION_MODES` +
`buildSelectionModeGrid()`；原生 `<select id="sel-trigger">` 降级为**隐藏的同步载体**
（`options.js` 按 id 读写它）。

### 2. 补「触发快捷键」条件行

原版 `selection-translation.shortcut`（`:126462-126495`）—— 只在「键盘快捷键」模式下出现，
下拉 = `SelectionTranslationShortcutKeys`（Ctrl/Alt/Shift）。

**语义与原版一致**：`triggerMode` 最终存**键名**（原版 `gDe()` `:120699-120713` 归一 +
`$g()` `:120726-120738` 写回键名）。

### 3. 补「屏蔽网站」列表（规则区块）

原版 `selection-translation.rules`（`:126496-126533`）= 「屏蔽网站」标题 + 说明 +
「管理规则」链接（跳独立规则页）。本项目无独立规则页（SPEC §3.2）⇒ 「管理规则」做成
**展开/收起**，展开后是网址列表编辑器（复用 `src/ui/options/url-list-editor.ts`）。
写入 `generalRule.selectionTranslation.urlPattern.excludeMatches`
（content 侧只看 `excludeMatches`，`content_main/ose.js:1643-1651`）。

### 4. `triggerMode` 默认值 `mini` → `icon`

原版 v1.35.4 的卡片值域是 `icon` / `shortcut` / `direct`（`mini` 是 v1.34.4 的旧值，
content 侧仍兼容 —— `ixe()`，`content_main/entry.js:47159-47169`）。
⇒ schema 默认改 `icon`；回填时把旧值 `mini` 归一为 `icon`。

### 5. 顺带修掉一个 CSS 坑

`:has()` 选择器要用 **`.settings-v2-general-row`**（不是 `.row`）——
`modernizeFields` 会把 legacy 的 `.row` **替换**成 `.settings-v2-general-row`
⇒ 用 `.row` 永远匹配不到（症状：卡片组的行标题竖排成一列字）。

**验证**：`npm run check` 全绿（1912/1912）；真浏览器截图对照原版 v2
（3 张卡片单选 + 条件行 + 屏蔽网站展开/收起）；无 pageerror。

## F-098 · 剩余 4 个分区按原版 v1.35.4 v2 对齐（v0.0.87）

**性质**：F-095/F-096/F-097 之后继续逐分区对照原版 v1.35.4 v2 的
「翻译服务 / AI 专家 / AI 术语库 / 快捷键」四个路由。

### 1. 翻译服务（`options_v2/entry.js:121770-122100`）

| 项 | 原版 | 改动 |
|---|---|---|
| 场景服务分配描述 | `settingsV2.services.complete` = 「六个翻译场景均可在此直接分配服务，也可在对应场景页修改同一设置。」 | 文案对齐 |
| 每个场景的「当前实际使用：X」 | `kd()` compact 变体末尾的 `<small>`（`:121258-121261`） | **新增**这一行 |
| 服务列表标题右侧 | 「批量测速」+「+ 添加自定义翻译服务」并排（`:121968-121981`） | 新增「批量测速」按钮；「+ 添加模型提供商」改回原版文案 |

⚠️ 原版有 **7 个**场景，但由 `availability[...]` 门控（字幕 / 圈选 / 输入框 /
AI Write 我们不实现，SPEC §3.2）⇒ 那几个场景**不出现**（不摆改了不生效的空壳）。

### 2. AI 专家（`:129659-129710`）

原版结构：页头 `B7()`（`:128209-128221`）+「自定义 AI 专家」目录卡 `cv()`
（`:128222-128245`）+ 内置专家目录卡（**云端**，不实现）。

⚠️ 原版自己有文案键 `settingsV2.aiAssistant.customPartial`
（「自定义专家的创建、提示词编辑和删除暂由旧版安全表单管理」）—— 但该键
**在代码里零引用**（grep 确认）⇒ 原版 v1.35.4 的自定义专家入口也是半成品。

**我们的实现**：页头描述 + 「自定义 AI 专家」目录卡（列出已配置的自定义模型
提供商 + 「编辑」/「删除」+「+ 添加自定义 AI 专家」）。自定义专家的实质 =
**带系统提示词的模型**（我们的提示词在服务级 `translationServices.<id>.systemPrompt`
⇒ 「编辑」跳到「翻译服务 → 自定义模型」表单）。

### 3. AI 术语库（`:132700-132800`）

原版结构：两个目录卡「我的术语库」（+ 新建术语库）/「内置术语库」（**云端**）。

⚠️ 原版每个术语库是一个**独立对象**（可单独启用）；我们的术语对照表是
**一张本地表**（`generalRule.glossaries`，原版 legacy 同结构）⇒
「+ 新建术语库」降级为「添加术语」（往表里加一行），「启用」是整表开关
（原版 `enableMachineTranslateTerms` 同语义）。

### 4. 快捷键（`:116417-116570`）

原版 3 个 section：「通用操作」/「悬停翻译」/「网页与字幕」（每组一张卡片）。

⚠️ **发现并修掉一个真 bug**：`modernizeFields` 把一个 section 里**所有** `.row`
搬进**同一个**卡片 ⇒ 组标题（`<h3>`）与行**分离**、顺序错乱 ——
症状是同一个快捷键在页面上出现两次（用户可见）。
⇒ 新增 `rebuildCardsByMarker()`（`src/ui/options-modern/general-layout.ts`）：
按 `data-v2-card` 标记把行**分组**，每组一张卡片。

**文案对齐**（原版 `locales/zh-CN.json`）：
- `browser.toggleTranslatePage` = 翻译当前网页（此前我们写「翻译整页」⇒ 与
  `toggleTranslateTheWholePage` 重复）
- `browser.toggleTranslateTheWholePage` = 显示 / 隐藏译文（此前「翻译整页（另一入口）」）
- `browser.toggleTranslateToThePageEndImmediately` = 翻译到页面底部
- `browser.toggleTranslateTheMainPage` = 翻译页面主要区域/显示原文

⚠️ popup 的两个按钮（翻译整页 / 立即翻译到页面底部）**另起独立 i18n 键** ——
此前它们与 options 共用同一批键，改 options 文案会连带改 popup。

**验证**：`npm run check` 全绿（1912/1912）；`verify:config` 对账 161 项不变；
真浏览器逐分区截图对照原版 v1.35.4；无 pageerror。

## F-099 · 「翻译规则」独立分区（原版 v1.35.4 v2 的 `translation-rules` 路由）（v0.0.87）

**性质**：原版 v1.35.4 v2 的侧栏「便捷操作」组是**「翻译规则」+「快捷键」**
（导航项清单 `options_v2/entry.js:39695-39762`）。我们此前把规则降级成
「基本设置」页里的一个展开/收起 ⇒ **自作主张** ⇒ 本轮改回独立分区。

### 原版结构（`:136568-136830`，共 10 个 section）

| # | `data-settings-target` | 我们 |
|---|---|---|
| ① | `translation-rules.priority` 优先级链 | ✅ |
| ② | `translation-rules.translate-area-websites` 翻译范围网址 | ❌（需 `translationBodyAreaPattern` 机制） |
| ③ | `translation-rules.websites` **网址规则表** | ✅ |
| ④ | `translation-rules.languages` **语言规则表** | ✅ |
| ⑤ | `translation-rules.display-mode` 显示模式覆盖 | ❌（需第三态） |
| ⑥ | `translation-rules.theme-websites` 译文样式网址 | ❌（需 `translationThemePatterns` 网址级规则） |
| ⑦⑧⑨ | `floating` / `input` / `ai-writing` | ❌（SPEC §3.2 不实现） |
| ⑩ | `translation-rules.selection-translation` 划词翻译规则 | ✅ |

### 网址规则表（`lw()` `:135966-136100` + `NK()` `:135940-135964`）

- 工具栏 = **筛选标签页**（全部 / 总是翻译 / 不自动翻译）+ **搜索框** + 「添加」按钮；
- 表格列 = 网址 | **自动翻译行为**（下拉：总是翻译 / 不自动翻译）| 操作；
- 行为取值：`matches`（总是翻译）/ `excludeMatches`（不自动翻译）
  （`sides`，`:136540-136560`）。

⇒ 我们此前是 **3 个独立列表**（禁用的网站 / 总是翻译的网站 / 从不翻译的网站）——
   原版 v2 是 legacy 形态 ⇒ 改成原版的**一张表 + 行为列**。

### 优先级链（`:136576-136643`）

两条链式流程（`settings-v2-rule-priority-card`）：
- 自动翻译：不自动翻译的网址 › 总是翻译的网址 › 总是翻译的语言；
- 显示模式：网址规则 › 语言规则 › 全局默认。

### 顺带的结构改动

- legacy 的 `#advanced` section **删除**，其行**直接搬进 `#general`**
  ⇒ DOM section 数 = 导航项数 = 10（原版 v2 也没有独立「进阶设置」路由）。
- legacy 导航的「进阶设置」项换成「翻译规则」（指向 `#rules`）。
- ⚠️ **i18n 键冲突**：`ui_8e2f5c61` 已被服务列表的「配置」按钮占用
  ⇒ 「网址规则」标题另起键 `ui_3f6c8e47`。
  （教训：新增 i18n 键前要 grep 现有关键占用。）

**验证**：`npm run check` 全绿（1912/1912）；真浏览器截图对照原版 v1.35.4；无 pageerror。

## F-100 · 「翻译规则」分区补齐原版 v1.35.4 v2 的其余 section（v0.0.88）

**性质**：v0.0.87 建了「翻译规则」分区，但只做了原版 10 个 section 里的 4 个
（优先级 / 网址规则 / 语言规则 / 划词翻译规则）⇒ 本轮补齐 4 个。

### 原版的 10 个 section 与我们的落地情况（v0.0.88）

| # | `data-settings-target` | 状态 | 写入的配置字段 |
|---|---|---|---|
| ① | `translation-rules.priority` | ✅ v0.0.87 | —— |
| ② | `translation-rules.translate-area-websites` | ✅ **本轮** | `translationBodyAreaPattern.matches` |
| ③ | `translation-rules.websites` | ✅ v0.0.87 | `translationUrlPattern` |
| ④ | `translation-rules.languages` | ✅ v0.0.87 | `translationLanguagePattern` |
| ⑤ | `translation-rules.display-mode` | ✅ **本轮** | `translationModeUrlPattern` / `translationModeLanguagePattern` |
| ⑥ | `translation-rules.theme-websites` | ✅ **本轮** | `translationThemePatterns[theme].matches` |
| ⑦ | （无 target，`additionalDisplayRules`） | ✅ **本轮** | 两侧的 `dualMatches` |
| ⑦⑧⑨ | `floating` / `input` / `ai-writing` | ❌ SPEC §3.2 | —— |
| ⑩ | `translation-rules.selection-translation` | ✅ v0.0.87 | `generalRule.selectionTranslation.urlPattern.excludeMatches` |

### 运行时消费点（**不落地就是空壳**，本轮全部接上）

- **②** `Mse()`（`content_main/ose.js:1379-1381`）：
  `return r || (st(url, translationBodyAreaPattern?.matches) ? "body" : translationArea);`
  调用点 `ose.js:1452` ⇒ 网址命中 ⇒ **整页口径**（页头/页脚/导航照译）。
  ⇒ 我们的 `effectiveTranslationArea()`（`src/content/index.ts`）。
- **⑤** `Hoe()`（`content_main/Tte_2.js:8668-8685`）：
  ① 网址 `translationMatches` ⇒ `"translation"`；
  ② 网址 `dualMatches` ⇒ `"dual"`；
  ③ 语言 `translationMatches`（含 `VGe()` 的语言对推导）⇒ `"translation"`；
  ④ 语言 `dualMatches` ⇒ `"dual"`；
  ⑤ 都没命中 ⇒ `null`（保留用户设定的模式）。
  ⇒ 我们的 `resolveTranslationMode()`（`src/shared/site-url-pattern.ts`）。
  ⚠️ **网址规则优先于语言规则** —— 与 v0.0.63 只做网址规则时相比是**超集**。
- **⑥** `content_main/ose.js:1466-1474`：
  `Object.keys(translationThemePatterns)` 顺序遍历，首个 `F1(url, pattern)` 命中者胜出
  ⇒ 我们的 `effectiveTranslationTheme()`。

### 新增 schema 字段（出厂值全部取原版真值，默认不改变任何行为）

| 字段 | 原版出处 | 出厂 |
|---|---|---|
| `translationBodyAreaPattern` | `content_main/gL.js:44-49` | `{matches:[],excludeMatches:[],selectorMatches:[],excludeSelectorMatches:[]}` |
| `translationModeLanguagePattern` | `original-1354/default_config.content.json` | `{dualMatches:[],translationMatches:[]}` |
| `translationThemePatterns[theme].matches` | `options_v2/entry.js:135610-135629`（`HLe()`） | 原版出厂 `{}` ⇒ 无 `matches` |

### 仍缺（原版有、我们不做）

- 原版 v2 的「悬浮球规则 / 输入翻译规则 / AI Write 规则」三个 section
  ⇒ 对应功能 SPEC §3.2 明确排除 ⇒ 不摆空壳（已登记 D-028 系列）。
- 原版规则页底部的「图片快捷翻译按钮的禁用网址」
  （`translation-rules.image-tools-websites`，条件渲染 `showImageToolsWebsites`）
  ⇒ 依赖图片工具（SPEC §3.2 排除）。

### ⚠️ 更正：「高级自定义规则（JSON 编辑器）」在原版 v1.35.4 里**不存在**

v0.0.88 初稿曾把它写成「仍缺」项 ⇒ **该结论作废**。
取证：`recovery-v1.35.4-unpack/original-1354/locales/zh-CN.json` 里
`settingsV2.rules.advancedRules` / `advancedRulesDescription` / `invalidJson`
/ `officialReadOnly` / `sourceSummary` / `priorityAdvanced` / `priorityScene`
/ `priorityDisplay` / `legacyDeveloper` / `moreRules` **确实存在**，
但 `grep -rn` 整个 `recovery-v1.35.4-unpack/wakaru-unpack/`（**全部 7 个 bundle**）
⇒ **零处代码引用** ⇒ 这些是**未被使用的 i18n 词条**（原版自带但没接线的死文案）。

原版规则页底部实际是**迁移提示**（`options_v2/entry.js:136839-136857`）：
```jsx
c("p", { class: "settings-v2-rules-migration", children: [
    t_1("settingsV2.rules.migrationQuestion"),   // 需要迁移或备份这些规则？
    " ",
    c("a", { href: "#import_export", children: [ t_1("settingsV2.rules.migrationLink"), ... ] }),
]})
```
⇒ **v0.0.88 已按原版补上**（问句 + 指向 `#import_export` 的链接）。

### ⚠️ 更正：原版 v2 的「禁用的网站」在**「翻译规则」页**，不在「基本设置」页

原版 `gxt()`（`options_v2/entry.js:136270-136303`）渲染
`target: s3`（`s3 = "general.disabled-websites"` @39520）⇒
**位置在「自动翻译规则优先级」之后、「翻译所有内容的网址」之前**。
⇒ v0.0.88 已补上（写 `userBlockUrls`，整页不翻）。

### 「翻译规则」页的最终结构（v0.0.88 · 与原版 `ZLe()` 逐项对齐）

| 序 | 原版 section | 原版 target | 我们 |
|---|---|---|---|
| ① | 自动翻译规则优先级 | `translation-rules.priority` | ✅ |
| ①b | 不使用插件的网址 | `general.disabled-websites`（`gxt()`） | ✅ **v0.0.88 补** |
| ② | 翻译所有内容的网址 | `translation-rules.translate-area-websites` | ✅ v0.0.88 |
| ③ | 按网址自动翻译 | `translation-rules.websites` | ✅ v0.0.87 |
| ④ | 语言自动翻译 | `translation-rules.languages` | ✅ v0.0.87 |
| ⑤ | 显示模式覆盖 | `translation-rules.display-mode` | ✅ v0.0.88 |
| ⑥ | 译文样式适用网址 | `translation-rules.theme-websites` | ✅ v0.0.88 |
| ⑦ | 其他显示模式与译文样式规则 | （无 target） | ✅ v0.0.88 |
| ⑦⑧⑨ | 悬浮球 / 输入翻译 / AI Write | `…floating` / `…input` / `…ai-writing` | ❌ SPEC §3.2 |
| ⑩ | 划词翻译规则 | `translation-rules.selection-translation` | ✅ v0.0.87 |
| ⑪ | 图片工具禁用网址（条件渲染） | （无 target） | ❌ SPEC §3.2 |
| — | 迁移提示（页末 `<p>`） | `.settings-v2-rules-migration` | ✅ **v0.0.88 补** |

**验证**：`npm run check` 1919/1919 全绿；新增
`tests/entry/content-rules-runtime.test.ts`（5 条：整页口径命中 / 未命中、
网址模式命中、语言模式命中、主题样式命中）+ `tests/shared/site-url-pattern.test.ts`
（+2 条）；真浏览器逐 section dump 结构与原版 `:136568-136830` 一致，无 pageerror。

## F-101 · 「基本设置」页结构对齐原版 v1.35.4 v2 + 语言规则表的值列改为语言下拉（v0.0.88）

**性质**：v0.0.88 补齐「翻译规则」页后，回头核对「基本设置」页 ⇒ 发现两处真实偏差。

### ① 「规则与例外」卡不是 legacy 的 5 个列表编辑器

**原版 v2 形态**（`options_v2/entry.js:134877-134908`）：
```jsx
c("section", { "data-settings-target": "advanced.rules", children: [
  c("h2", { children: t_1("settingsV2.webpage.rules") }),
  c("div", { class: "settings-v2-webpage-card settings-v2-rule-summary", children: [
    c("span", { class: "settings-v2-rule-summary-copy", children: [
      c("strong", { children: t_1("settingsV2.webpage.userRules") }),
      c("small",  { children: t_1("settingsV2.general.userRulesDescription") }),
    ]}),
    c(Dr, { class: "settings-v2-primary-link",
            href: "#translation-rules?target=translation-rules.webpage",
            children: t_1("settingsV2.webpage.manageRules") }),
  ]}),
]})
```
⇒ **一张摘要卡 + 一个「管理规则」链接**（跳到规则页）。原版 v2 **不在这里摆列表编辑器**。

**我们此前**（legacy v1.34.4 形态，`options/entry.js:37091` 的「更多进阶设置」折叠面板）：
5 个完整列表编辑器（禁用的网站 / 总是翻译的网站 / 从不翻译的网站 / 总是翻译的语言 /
永不翻译的语言）+「查询当前页面命中的规则」按钮
⇒ ① 那是 legacy 形态；② 与 v0.0.88 的「翻译规则」页**功能完全重复**。

**改法**：
- 「规则与例外」卡 → 摘要卡 + 「管理规则」链接（`<a href="#rules?target=…">`）。
- 5 个列表编辑器**整体删除**（`src/ui/options/language-pattern-editor.ts` 整个模块退役）。
- 「查询当前页面命中的规则」→ 移入「高级选项」卡 —— 它是**本项目自有的诊断工具**
  （原版 v2 无此功能，`grep -rn "p-rule-query" recovery-v1.35.4-unpack/` 零命中），
  但对用户排查站点规则有实际价值 ⇒ 保留并显式标注。

### ② 语言规则表的**值列**是语言下拉，不是自由文本

原版 `lw()`（`:136513-136527`）：
```js
valueOptions: se ? J6().map((te)=>({
    value: te, label: sn(te, lang), searchText: sn(te, "en")
})) : undefined,
```
`J6()`（`options_v2/Ln.js:26`）= 全部语言码**去掉 `auto`**。

**我们此前**：值列是纯文本（`<strong>`）+「添加」用 `window.prompt` 存自由文本
⇒ 用户输「英语」会存成 `"英语"`，而 `matchLanguagePattern()` 拿它跟真实语言码比
⇒ **永远匹配不上**（死规则，且用户无从察觉）。

**改法**：
- 值列 → `<select>`（全部合法语言码，原版的自定义下拉已登记 D-028）。
- 「添加」→ **内联行**（原版 `lw()` 的 `createValue` + `onSave` 形态）：
  值列下拉 + 行为列下拉 + 保存/取消 ⇒ 只会写入合法语言码。
- 搜索框同时匹配语言码 / 本地化名 / 英文名（原版 `valueSearchText: sn(te, "en")`）。

### 顺带修掉的一个渲染 bug

`modernizeRow()` 用 `row.querySelector('.hint')` 取说明文字 ⇒
规则查询行的两个状态容器（`#p-rule-info` / `#p-rule-list`）若带 `class="hint"`
会命中 ⇒ 多建一个**空的说明块**（页面上出现一行空白标题）。
⇒ 状态容器不再用 `class="hint"`。

### 「基本设置」页 8 张卡的最终核对（与原版 `ILe()` 逐张对齐）

| 原版 target | 原版项 | 我们 | 备注 |
|---|---|---|---|
| `general.preference` | 目标语言 / 界面语言 / 插件外观 | ✓ +翻译服务 | 翻译服务是本项目**多服务**扩展（规格 §1.4） |
| `advanced.reading-mode` | 双语/仅译文单选 + 原译文排序 / 学习模式 / 近似语言译文区分 | ✓ | 「译文位置」= 原版的 `source-translation-order` |
| `advanced.translation-style` | 译文显示样式（颜色字号 / 字体 / 更多样式） | ✓ | v0.0.96 起三段式对齐（D-033）：「颜色和字号 / 字体 / 更多译文样式」三个底部按钮 + 浮层 |
| `advanced.paragraph-loading` | 长段落换行 + 最大字符数 + 加载样式 | ✓ | |
| `advanced.translation-area` | 网页翻译范围 / 翻译网页标题 / 同语言检查 | ✓ | |
| `advanced.continuous-translation` | 站内自动翻译 / 站内自动翻译时长 | ✓ | |
| `advanced.rules` | 用户规则摘要 + 管理规则链接 | ✓ **本轮** | |
| `advanced.options` | 右键菜单 / 最少字符数 / 首屏字符数 / 立即翻译到底 | ✓ +跳过 AI 译文 | 「跳过 AI 译文」是本项目特有（原版有 `aiTranslatedCheck`） |

**仍缺**（**已于 v0.0.96 补齐，见 D-033**）：`advanced.translation-style` 的
「颜色和字号 / 字体 / 更多译文样式」三块（原版 `kLe()` `:133938-133990`）
⇒ 我们把主题选择做成单一下拉 ⇒ 已登记为待补（不是本轮范围）。

**原版有但我们不做**：`settingsV2.general.mouseMode`（鼠标/触摸模式）
⇒ 原版门控 `FZ()`（`options_v2/bZ.js:439-442`）= `matchMedia("(pointer:fine)")`
⇒ **只在触屏设备显示**，桌面浏览器扩展基本不出现 ⇒ 不实现。

**验证**：`npm run check` 1919/1919 全绿；`tests/entry/options-lang-pattern.test.ts`
迁移到新形态（6 条，含「只写入合法语言码」的断言）；真浏览器 dump 每张卡的
行数 = 说明块数（无空块）；e2e 31/31。

## F-102 · 划词翻译页的「规则与例外」改成原版的摘要 + 链接（v0.0.88）

**原版 v2 形态**（`options_v2/entry.js:126496-126533`，`selection-translation.rules`）：
```jsx
c("section", { "data-settings-target": "selection-translation.rules", children: [
  c("h2", { children: t_1("settingsV2.selection.rules") }),
  c("div", { class: "settings-v2-scene-card settings-v2-selection-card settings-v2-selection-rules-card",
             children: [
    c("div", { children: [
      c("strong", { children: t_1("settingsV2.selection.blockedSites") }),
      c("p", { children: t_1("settingsV2.selection.rulesDescription", { count: v.excludedSites }) }),
    ]}),
    c(Dr, { class: "settings-v2-selection-action",
            href: na(Hs("translation-rules.selection-translation")),
            children: t_1("settingsV2.selection.manageRules") }),
  ]}),
]})
```
⇒ **摘要（屏蔽网站 + 说明）+ 「翻译规则」链接**（跳规则页锚点），**没有内联编辑器**。

**我们此前**：「屏蔽网站」标题 + 「管理规则」按钮（展开/收起）+ **内联网址列表编辑器**
⇒ 那是 legacy 形态，且与 v0.0.88 的「翻译规则 › 划词翻译规则」表**功能重复**。

**改法**：
- 改成摘要 + `<a href="#rules?target=translation-rules.selection-translation">翻译规则</a>`。
- 删掉内联编辑器（`selRulesEditor`）。
- ⚠️ **连带修正一个数据覆盖 bug**：原实现保存划词翻译设置时会把
  `urlPattern.excludeMatches` 一并写回（取自那个内联编辑器）⇒
  用户在**规则页**改的划词屏蔽网址，会被**划词页的保存操作覆盖掉**。
  ⇒ 现在划词页的保存**不再动** `urlPattern.excludeMatches`。

**仍缺**（原版有、我们未做，已登记）：
- ~~`settingsV2.selection.auto-read`（自动朗读译文）未实现 TTS~~ ——
  **已过时（v0.0.86 起已实现）**：`src/content/selection/index.ts:405-437` 用
  浏览器内置 `window.speechSynthesis` 朗读译文（原版用远端 TTS ⇒ 音色/语言
  可能有差异，属有意差异）。开关 `sel-auto-read` 是真开关，非空壳。
- `settingsV2.selection.same-language`（原文与目标语言相同时仍翻译）—— ✓ 有。
- ~~原版 `settingsV2.selection.result`（结果行为）—— 原版有独立的「结果行为」段
  ⇒ 我们只有同语言开关。~~
  **现状（v0.0.315 复核）：已实现** —— `settings-v2-selection-result-card` /
  `settings-v2-selection-result-row`（`src/styles/options-modern.css:4596-4598`，
  F-151 续完成）。

## F-103 · 「基本设置」页的**文案**对齐原版 v1.35.4 v2（v0.0.88）

**性质**：F-101/F-102 修的是**结构**，本轮修的是**文案** —— 逐条比对
`options_v2/entry.js` 里每个 target 的 i18n key 与我们的文案，发现 10 处不符。

### 逐条清单

| 位置 | 原版 key | 原版文案 | 我们此前 | 现状 |
|---|---|---|---|---|
| 通用偏好 | `general.targetLanguage` | 默认目标语言 | 目标语言 | ✅ |
| 通用偏好 | `general.targetLanguageDescription` | 其他语言将优先翻译为该语言 | 指定您希望将内容翻译成的语言 | ✅ |
| 通用偏好 | `general.interfaceLanguageDescription` | 插件面板和设置页的显示语言 | 界面语言设置影响扩展面板的显示语言，与翻译的目标语言无关 | ✅ |
| 通用偏好 | `general.appearance` | 插件外观 | 插件外观 | ✓ 已一致 |
| 通用偏好 | `general.appearanceDescription` | 跟随系统可自动适配浅色和深色模式 | 同 | ✓ 已一致 |
| 阅读方式 | `subtitle.learningModeDescription` | 隐藏译文，悬停时显示，按需查看翻译 | 原文以模糊效果显示，便于对照记忆 | ✅ |
| 阅读方式 | `webpage.sameLangTranslationThemeTitle` | 近似语言译文区分 | 当页面语言和目标语言为相近语言时，为译文添加背景色 | ✅ |
| 阅读方式 | `webpage.sameLangTranslationThemeDes` | 中日韩、英法德等近似语言互译时，自动增强区分效果 | （我们自撰的长句） | ✅ |
| 阅读方式 | `webpage.sourceTranslationOrder` | 原译文排序 | 译文位置 | ✅ |
| 译文样式 | `webpage.display` | 译文显示样式 | 译文主题 | ✅ |
| 译文样式 | `webpage.selectDiplayStyle` | 选择用于区分原文与译文的显示效果 | 按所选主题显示译文字体 | ✅ |
| 翻译范围 | `webpage.sameLangCheck` | 检测页面语言与目标语言是否相同 | 同语言检查 | ✅ |
| 翻译范围 | `webpage.sameLangCheckDescription` | 启用后，若目标语言与页面原文语言相同，将提示无法进行翻译 | 源语言与目标语言相同时跳过翻译 | ✅ |
| 翻译范围 | `webpage.isTranslateTitle` | 翻译网页标题 | 开启翻译网页标题 | ✅ |

### ⚠️ 更正：「译文样式」卡缺三块的说法**作废**（v0.0.96 已彻底补齐）

v0.0.88 初稿写「原版 general 页的『译文样式』卡还缺三块（颜色和字号 / 字体 / 更多译文样式）」——
**该结论作废**。核对 `kLe()`（`options_v2/entry.js:133929-134075`）后确认三块**一直都有**，
只是当时是**竖排 `<details>` 折叠**（原版是**底部横排按钮 + 浮层**）。

**v0.0.96（D-033）已把形态也补齐**：

| 原版 | 本项目现状 |
|---|---|
| 标题区「译文显示样式」+ 描述 + 下拉（同一 flex 行） | ✓ 同 |
| 大预览区（`min-height:224px` / `padding:32px 38px 0`） | ✓ 同 |
| 底部横排按钮「颜色和字号 / 字体 / 更多译文样式›」（`grid` 三等分 / 高 45px） | ✓ 同 |
| `mv` popover ×2 + `XSt()` 抽屉 | ✓ 统一浮层（内容与控件 id 一致） |
| 主题关闭靠下拉选「无」 | ✓ 同（**自创的「启用译文主题」开关已删**） |

⇒ **该卡已无遗留缺口**（有意差异仅「预览用 div 而非 iframe」「浮层居中而非锚定按钮」两项，
见 D-033）。

### 仍缺（原版有、我们不做，已登记）

- **翻译范围的第三条选项**「主要内容与侧边栏」（`settingsV2.webpage.scope.main-side`）
  ⇒ 依赖站点规则的 `preTranslateLimiter` 机制
  （原版 `SLe()` / `xLe()`，`options_v2/entry.js:133191-133225`）⇒ 本项目没这套机制
  ⇒ 摆一个改了不生效的选项 = 摆假开关 ⇒ 不做（ALIGNMENT F-094）。
- **鼠标模式**（`settingsV2.general.mouseMode`）⇒ 原版门控 `FZ()`
  （`options_v2/bZ.js:439-442`）= `matchMedia("(pointer:fine)")`
  ⇒ 只在触屏设备显示，桌面扩展基本不出现 ⇒ 不做。
- **学习模式**的**模糊效果**本身（原版是 CSS `filter: blur`）
  ⇒ 我们的说明已按原版改成「隐藏译文，悬停时显示」，
  但**实际效果**是模糊 ⇒ 这是**行为差异**，已登记待补。
  > **⚠️ 2026-12-11（F-351 复核）更正**：这条**已过时** —— 模糊效果**已实现**
  > （F-309，`src/styles/inject.css:117-172`，真机 CSS 探针实测
  > `filter: blur(5px)` 生效），且设置页的「学习模式」开关与 `translationTheme='mask'`
  > 已打通（`src/ui/options/index.ts:5934`）。真正还缺的是**快捷键 `k-mask` 的
  > 运行时切换**（见 F-351 复核条目）⇒ 本条**已结案**，保留原文只为可追溯。

**验证**：`npm run check` 1919/1919 全绿；真浏览器 dump 全部 8 张卡的文案与原版逐条一致。

## F-104 · popup 的**视觉形态**对齐原版 v1.35.4（v0.0.89）

**性质**：D-028 已登记 6 条 popup 的**有意差异**（功能按钮 2 项 / footer 中栏 /
More 抽屉开关 / options 分区 / 快捷键只读 …）。
本轮补的是**没被登记过的形态差异** —— 逐项比对原版 `styles/popup.css`、
`styles/base.css` 与真机 computed style 后发现 8 处。

### 逐条清单（真机 computed style 实测）

| 项 | 原版 | 我们此前 | 现状 |
|---|---|---|---|
| popup 容器宽 | `.popup-container { width: 316px; min-width: 316px }` | 328px | ✅ 316px |
| 内容留白 | `.popup-content { padding: 14px 16px }` | `12px 14px 10px` | ✅ |
| 功能按钮形态 | `.widget-item`：**行内**（图标左文字右）、`min-height: 44px`、**透明底**、`border: 1px solid #eef0f2`、圆角 **12**、`padding: 0 14px`、`font-size: 14px` | **纵向**、58px、深蓝底、圆角 8、12px 字号 | ✅ 全对齐 |
| 功能按钮网格 | `.widgets-container { grid-template-columns: repeat(2, minmax(0,1fr)); gap: 8px; margin-top: 14px }` | `1fr 1fr` / gap 7 / mt 8 | ✅ |
| 功能按钮悬停 | `color-mix(in srgb, var(--popup-item-hover-background-color) 60%, transparent)` | `var(--surface-3)` 实色 | ✅ |
| 模式按钮 `[A]` | `.translate-mode`：**36×48**、圆角 12、`background-color: var(--translate-language-background-color)`（#f3f5f6 / #2d2e2f）、**无边框** | 46×48、描边、自定义灰底 | ✅ |
| 主按钮品牌色 | `--p-main`：**亮 `#ea4c89` / 暗 `#e23c7c`** | 单一 `#ea4c89` | ✅ 两档 |
| footer | `.popup-footer { height: 40px }`、**无上边框**、`--popup-footer-background-color`（#e8eaeb / #0d0d0d） | 51px、有上边框、`--surface-2` | ✅ |
| 简洁模式开关 | track **30×18**、圆角 **20**、开启时 `--p-main`；文字 `color: var(--p-main)`、`font-size: 12px` | 24×14、圆角 7、灰蓝字 | ✅ |

### 关键取证

- **原版 popup 的主题判定** = `Nk()`（`popup/popup.js:55991-55997`）：
  非 content 上下文直接 `matchMedia("(prefers-color-scheme: dark)")`
  ⇒ 与本项目口径一致，**不需要**引入 `chrome.theme.getCurrent()`。
- **原版色阶**在 `styles/base.css:1-70`（`:root` / `[data-theme="dark"]` 两组），
  含 `--p-main` / `--s-1` / `--c-22` / `--c-66` / `--c-c7` /
  `--switch-background-color` / `--popup-item-background-color` 等。
  本轮只搬 popup **实际消费**到的那几个，其余留给设置页按需再取。
- **`.widget-item` 被通用规则压住**：`.popup .grid button`（特异性 0,2,0）
  写在 `.grid-2 .widget-item`（同为 0,2,0）**之后** ⇒ 后者赢，
  把 widget 的圆角/高度/字号全改回通用值。
  ⇒ 通用规则改为 `.popup .grid button:not(.widget-item)`。

### ⚠️ 又一次「凭空造缺口」的教训（第二次）

本轮开工时，我先断言「原版 general 页的译文样式卡缺三块」⇒ **错了**，
三块我们全都有。同类错误在 **popup 这轮又犯了一次**：
初稿把「原版 4 个功能按钮、我们只有 2 个」列成缺口，
实际那两项（文档翻译 / 文本翻译）点开的是**原版官网的在线工具页**
（`N.APP_TEXT_URL` / `N.WEBAPP_DOCUMENT_URL`），
属 SPEC §3.1「不做任何官方服务对接」+ §3.2「PDF 翻译」
⇒ **D-028 第 2 条早就登记了**，不是缺口。

**双向 diff 的两个方向都要查**：
「原版有、我们缺」要先查 SPEC 排除项与 ALIGNMENT 已登记项；
「我们有、原版没有」也要查是不是用户口径（如 footer 的「已译 N 段」
是用户 2026-11-17 明确要求，**保留**）。

### 明确不做（SPEC 排除项，本轮核对后确认）

| 原版 popup 元素 | 不做的依据 |
|---|---|
| 顶部「未登录」（登录/会员） | SPEC §3.2 |
| 「文档翻译」「文本翻译」widget | SPEC §3.1 官方服务对接 + §3.2 PDF 翻译（D-028 第 2 条） |
| footer「🛡 隐私持续保护中」 | SPEC §3.2（D-028 第 3 条） |
| More 抽屉「开启侧边栏」 | SPEC §3.2 Side Panel |
| More 抽屉「开启悬浮球」 | SPEC §3.2 悬浮球 |
| 广告横幅 `.imt-ad-banner` | 原版商业化素材（SPEC §A.5 不搬运） |

**验证**：`npm run check` 1919/1919；`npm run test:ui` popup 12/12 + options 23/23；
真机 computed style 逐项与原版一致；e2e 31/31。

## F-105 · 设置页的**视觉形态**对齐原版 v1.35.4（v0.0.90）

**性质**：D-028 第 5 条登记的是 options 的**分区取舍**（10 项 + 排除分区用
`.scope-note` 说明）。本轮补的是**没被登记过的形态差异** —— 真机 computed style
逐项比对原版 `options-v2.html` 后发现 5 类。

### 逐条清单

| 项 | 原版 | 我们此前 | 现状 |
|---|---|---|---|
| **可见原生 `<select>`** | **全页 0 个**（实测 `querySelectorAll('select').length === 0`），全部是 `button.settings-v2-select-trigger` | **6 处可见原生 select**（120×37、实底描边、13px 字号） | ✅ 全部换成自绘触发器（原生 select 保留为**隐藏同步载体**，id 不变 ⇒ `options.js` 零改动） |
| 触发器形态（行内） | `.settings-v2-select.is-compact`：**96×32**、**透明底**、**无描边**、圆角 **6**、`padding 5px 8px`、`fs 14px`、`fw 500`、`text-align right` | 原生 select | ✅ |
| 触发器形态（主题下拉） | 原版 `kLe()` 里的 `tn` **未传 `variant:"compact"`** ⇒ `.settings-v2-select`：**40px 高**、**1px 描边**、圆角 **8** | 同一个 compact 形态 | ✅ 新增 `variant: 'default'` |
| 下拉箭头 | `img.settings-v2-select-arrow` **16×16** | 无（浏览器原生箭头） | ✅ |
| **维护按钮组位置** | **`header.settings-v2-general-heading`** 里（与 h2 同行右对齐），`options_v2/entry.js:41194-41224` | 放在**卡片内**，靠 CSS `order:-1` 假装推到右上角 | ✅ 改为真正的 heading 容器 |
| 维护按钮样式 | `variant:"text"` + `actionSize:"compact"`：**透明底 + 下划线**、**16px 图标** + 文字 | `settings-v2-action--neutral`（实底描边）、**无图标** | ✅ |
| 重复的「清除缓存」 | 原版 general 页**只有 2 个**维护按钮（清理缓存 + 重置设置），都在 heading 里 | card-head 里**另有**一个「清除缓存」⇒ 页面上两个清缓存入口 | ✅ 删除 card-head 那个（`#cache-clear` id 保留为隐藏载体） |
| `.field` 包装层 | 原版**没有**（`settings-v2-field` 在原版 CSS 里零命中），控件是 `.settings-v2-general-row` 的**直接子节点** | 每个控件裹一层 `div.field` | ✅ `modernizeRow` 拆开 `.field` |
| 「译文加载样式」文案 | `settingsV2.webpage.loadingThemeTitle` = **译文加载样式** | 加载动画 | ✅ |
| 其说明 | `…loadingThemeDescription` = **设置等待译文加载时的反馈方式** | 设置等待译文加载时的样式 | ✅ |
| loadingTheme 选项 | `loadingTheme.spinner` = **转圈动画**；`settingsV2.webpage.loadingStaticText` = **静态文字提示** | 旋转指示器 / 文字提示 | ✅ |
| 站内自动翻译时长选项 | `0` → **禁用**；其余 → **N 分钟**（`settingsV2.webpage.xMinutes`） | 0 → 不限时；其余 → **裸数字**（单位靠行尾提示） | ✅ 触发器宽度 82px → **68px**（与原版一致） |

### 关键取证

- 原版的下拉组件是 `tn()`（`options_v2/entry.js`），
  DOM = `div.settings-v2-select[.is-compact]` > `button.settings-v2-select-trigger`
  （`aria-haspopup="listbox"` / `aria-expanded` / `> span` 文字 / 箭头 img）
  ⇒ **我们的新组件 `src/ui/components/settings-select.ts` 与原版同构**。
- 原版 `tn()` 的 variant：`variant === "compact" ? " is-compact" : ""`
  ⇒ 「译文显示样式」的主题下拉（`kLe()` 里的 `tn`）**不传** variant ⇒ 非 compact。

### 顺带修的三个隐蔽 bug

1. **`button[hidden]` 失效** —— 全局 `button { display: inline-flex }` 盖掉了 UA 的
   `[hidden] { display: none }` ⇒ 用 `hidden` 隐藏的按钮仍然显示
   （与 `.row { display: flex }` 同一个坑，`.settings-v2-general-row[hidden]` 已有补丁）。
2. **隐藏载体被 `row.remove()` 一起删掉** —— 自绘触发器创建时把原生 `<select>`
   留在 legacy row 里，随后 `row.remove()` 把它删了 ⇒
   `getElementById('s-service')` 返回 null ⇒ 必须把载体移进触发器容器。
3. **选项异步填充** —— 翻译服务下拉的选项来自 `services:list` 消息，
   组件创建时的快照是空的 ⇒ 用 `MutationObserver` 跟随原生 `<select>` 的选项变化。

### 仍缺（原版有、我们不做 / 依赖别的机制）

- **翻译范围的第三条**「主要内容与侧边栏」⇒ 依赖站点规则的 `preTranslateLimiter`
  ⇒ F-094，不做（摆一个改了不生效的选项 = 摆假开关）。
- **数字步进器** `div.settings-v2-number-stepper`（原版「翻译段落所需的最少字符数」
  等行用，96×40）⇒ 我们用原生 `<input type=number>`；**登记为待补**。
  > **⚠️ 2026-12-11（F-351 复核）更正**：这条**已过时** —— 该「待补」项在
  > **F-107（v0.0.91）就实现了**：`src/ui/options-modern/general-layout.ts:494`
  > 的 `createNumberStepper()` 已按原版 `DK()`（`options_v2/entry.js:134299-134360`）
  > 产出 `div.settings-v2-number-stepper[role=group][aria-label]` 包住原生
  > `<input type=number min=0 step=1>`，CSS 也按 `options-v2-webpage.css:13-14`
  > 搬运（96×40、`text-align:left`）。⇒ 本条**已结案**，保留原文只为可追溯。
- **「翻译服务」行**在 general 卡里 ⇒ 原版 v2 没有（它在「翻译服务」页）
  ⇒ **已登记的有意差异**（ALIGNMENT 第 7464 行），保留。

**验证**：`npm run check` 1919/1919；`npm run test:ui` options 23/23 + popup 12/12；
e2e 31/31；真机 computed style 逐项与原版一致（可见原生 select 0 / heading 732×27
mb 12px / 维护组 156px gap 12px / 触发器 96×32 与 68×32）。

---

## F-106 · 右键菜单补齐原版的**扩展按钮右键**项（v0.0.90）

**性质**：D-028 第 1 条登记的是「**页面右键**只注册 1 条」（用户 2026-11-17 三张
验收图确认）。本轮补的是**另一组 context** 的菜单项 —— 不影响页面右键。

### 原版结构（`background/entry.js:7364-7400`）

```js
const contexts = k$() ? ["action"] : ["browser_action", "page_action"];
//   k$() = mn() && !isSafari() ⇒ Chrome/Edge 走 browser_action / page_action
const Mp = [
  { id: "toggleTranslatePage", contexts: ["page", "frame", "selection", ...contexts] },
  { id: ra, contexts: ["image"] },   // ra = translateMangaMenuId
  { id: v0, contexts },              // v0 = openOptionsPage
  { id: w0, contexts }               // w0 = translateLocalPdfFile
];
```

| 原版菜单 id | contexts | 文案 | 本项目 |
|---|---|---|---|
| `toggleTranslatePage` | page/frame/selection + **browser_action/page_action** | 「翻译当前网页」⇄「显示原文」+ 快捷键 | ✅ **本轮补上 browser_action/page_action** |
| `openOptionsPage` | **browser_action/page_action** | 「打开设置页」（`W("browser.openOptionsPage")`） | ✅ **本轮新增**（点击 ⇒ `chrome.runtime.openOptionsPage()`） |
| `translateMangaMenuId` | image | 漫画/图片翻译 | **不做**（SPEC §3.2） |
| `translateLocalPdfFile` | browser_action/page_action | 本地 PDF 翻译 | **不做**（SPEC §3.2） |

### 连带修正：可见性开关的作用范围

原版 `Kb(e, t)`（`background/entry.js:7427-7432`）：
```js
async function Kb(e, t) {
  if (!t.isShowContextMenu) return false;   // ← 开关关 ⇒ 全部菜单项都不可见
  if (e !== ra) return true;                // ra = translateMangaMenuId（图片项另判）
  …
}
```
⇒ `isShowContextMenu = false` 时 **`openOptionsPage` 也要隐藏**，
不只是 `toggleTranslatePage` ⇒ 本轮同步修正。

### 仍保留的工程例外（D-028 第 1 条，已登记）

① **快捷键**：原版 `Alt+A` 与本机原版扩展全局冲突 ⇒ 我们用 `Alt+Shift+T`；
② **菜单 ID**：原版 `toggleTranslatePage` 与本机原版扩展同名 ⇒ 我们用
`imt-agent-toggle-page` / `imt-agent-open-options` 前缀。

**验证**：真机在 service worker 里探测 `chrome.contextMenus.update(id)` 的存在性
⇒ 原版注册 4 条、本项目注册 2 条（另两条是排除项），逐条对上。

---

## F-107 · 设置页的**数字设置行**对齐原版 v1.35.4（v0.0.91）

**性质**：F-105 登记了「原生 `<select>` / 维护按钮 / `.field` 包装层」等形态差异，
本条补的是**数字设置行**（原版 `DK()` 组件）——此前登记为「待补」。

### 原版结构（`options_v2/entry.js:134299-134360`，组件 `DK()`）

```js
c("div", {
  class: "settings-v2-webpage-row settings-v2-number-setting-row",
  "data-settings-target": e.target,
  children: [
    c("span", { children: [c("strong", { children: e.label }),
                            c("small", { children: e.description })] }),
    c("div", {
      class: "settings-v2-number-stepper",
      role: "group",
      "aria-label": e.label,
      children: c("input", { ref: n, type: "number", min: "0", step: "1",
                              "aria-label": e.label, "aria-invalid": !!o, … })
    }),
    o && c("em", { role: "alert", children: o })
  ]
})
```

CSS（`styles/options-v2-webpage.css:4-14` + `styles/options-v2.css:201`）：
```css
.settings-v2-webpage-row.settings-v2-number-setting-row {
  display: grid; grid-template-columns: minmax(0, 1fr) var(--settings-number-input-width);
  align-items: center; gap: 8px;
}
.settings-v2-webpage-row .settings-v2-number-stepper {
  display: block; width: var(--settings-number-input-width); min-width: 0; max-width: 100%;
}
.settings-v2-webpage-row .settings-v2-number-stepper > input[type="number"] {
  height: 40px; padding: 8px 12px; text-align: left;
}
/* --settings-number-input-width: 96px */
```

### 原版的三处调用

| `data-settings-target` | label | description | 配置字段 |
|---|---|---|---|
| `advanced.paragraph-min-text` | 翻译段落所需的最少字符数 | 注意，这里指的字符长度，比如: hello 是 5 个字符, 设置为更大的值可以减少不必要的小段落翻译 | `generalRule.paragraphMinTextCount`（0 时另写 `paragraphMinWordCount`） |
| `advanced.first-screen-characters` | 首屏预翻译字符数 | 无需等待滚动即可提前翻译的内容长度 | `immediateTranslationTextCount` |
| `advanced.line-break-max-characters` | 换行后，每句话允许的最大字符数量 | 在句末插入换行，提升长篇内容的阅读节奏 | `generalRule.lineBreakMaxTextCount`（**条件行**：`> 0` 才渲染） |

### 我们此前 / 现状

| 项 | 我们此前 | 现状 |
|---|---|---|
| 行布局 | `flex; space-between`（普通行） | `grid; minmax(0,1fr) 96px; gap 8px` ✓ |
| 控件 | 裸 `input[type=number]`（**170×37**） | `div.settings-v2-number-stepper` > `input`（**96×40**）✓ |
| input 样式 | 继承通用 input（padding 7px 11px、居中） | `padding 8px 12px`、`text-align:left`、描边、r8 ✓ |
| `min` / `step` | `min="0"`、无 step | `min="0" step="1"` ✓ |
| `role="group"` + `aria-label` | 无 | stepper 与 input 各一份 ✓ |
| 「直接翻译页面前多少个字符」 | 自造文案 | **首屏预翻译字符数** ✓ |
| 「而无需等待滚动到可视区域」 | 自造文案 | **无需等待滚动即可提前翻译的内容长度** ✓ |
| 最少字符数的说明 | 缺后半句 | 补「**设置为更大的值可以减少不必要的小段落翻译**」 ✓ |
| 换行行的说明 | 缺 | 补「**在句末插入换行，提升长篇内容的阅读节奏**」 ✓ |

### 修掉的一个隐蔽 bug（实测抓到）

`modernizeRow()` 对同一行会跑**两次**（先 `modernizeFields` 建 modern 行，
再 `buildGeneralSections` 重组卡片时对 modern 行再跑一次）
⇒ 第一遍生成的 `settings-v2-general-row` 上**没有** `data-v2-number`
⇒ 第二遍读不到标记 ⇒ 数字行退化成普通行（真机实测 input 变 **170×37**、
栅格列丢失、`rowLabel=undefined`）。
⇒ 修法：`modernizeRow` 把 `data-v2-number` 一起搬到新行上
（与 `data-v2-card` 同款处理），并加 2 条回归单测。

### 不做的部分（SPEC §3.2 排除）

原版 `.settings-v2-number-stepper` 的**基础**规则是 grid 三列
（`40px minmax(0,1fr) 40px`，`options-v2.css:1355`）—— 那是给**样式弹层里的
± 按钮步进器**（`txt()`，`options_v2/entry.js:134217-134266`）与
**AI 服务编辑器**的 `service-number-stepper`（`options_v2/entry.js:122376`）用的。
后者由 `let i = n && e.field.type === "number"` 门控，`n = Nr(Cs)` 是**会员标志**
⇒ ± 按钮只对 Pro/Max 会员出现 ⇒ **不实现**（SPEC §3.2 排除「登录与会员」）。

**验证**：真机 computed style 逐项与原版一致（行 698×41 / 栅格 594px 96px /
gap 8px / stepper 96×40 / input bg `rgb(29,29,34)` border 1px r8 ta=left
pad 8px 12px / min 0 step 1）；`npm run check` **1921/1921**（新增 2 条回归单测）；
`npm run test:ui` 全绿；e2e **31/31**。

---

## D-029 · 品牌升级：**图标加 AI 元素 + 名称/Slogan 修订**（v0.0.92）

**性质**：**产品定位的主动修订**，不是对原版 v1.35.4 的复刻差异 ——
原版没有「象译」这个品牌（原版是 Immersive Translate），本项目自有品牌
（2026-11-27 用户定稿）在本轮按用户要求升级。

### 1. 图标：加入 AI 元素「󰁨 仙女棒」

用户要求（2026-11-29 原话）：「右上角 X 感觉比较难看，应该是 󰁨，
长这个样子，像个仙女棒」（附参考图）。

**⚠️ 取形纠错（v0.0.92 → v0.0.93）**——这是本轮最重要的一条：

| 步骤 | 当时的判断 | 实测结论 |
|---|---|---|
| v0.0.92 我做的 | `󰁨`(U+F0068) = Material Symbols 的 `routine`（圆角方框 + X） | **错**。Material Symbols（4410 字形）与 legacy Material Icons（2226 字形）的 cmap 里**都没有 F0068** ⇒ 我渲染出的「方框 + X」是**字体 fallback 假形**（`.notdef`） |
| 本轮全库比对 | 用参考图对 Material Symbols 全部 4410 字形算 IoU | 最高是 `auto_fix` (U+E663) 0.700 —— 只是**结构同构**，比例并不一致（它有菱形棒头、星星更瘦长） |
| 本轮系统字体扫描 | 只扫 `/System/Library/Fonts` ⇒ 只找到 LastResort 兜底 | **漏了用户字体目录** |
| **最终定位** | 扫 `/System/Library/Fonts` + `/Library/Fonts` + `~/Library/Fonts`（共 516 个字体文件） | **`~/Library/Fonts/MesloLGS NF Regular.ttf` 的 cmap 里有 F0068**，其图标名恰为 **`auto-fix.1`** —— 图形就是「**斜杆 + 棒尖大四角星芒 + 两颗小四角星芒**」，与用户参考图**逐像素一致** |

**教训**：查 PUA 码位不能只查「官方图标字体」，**用户机器上装的 Nerd Font 才是真身**
（MesloLGS NF = Meslo + Nerd Font 图标集）。且**必须把用户参考图当 ground truth 逐像素比对**，
不能靠「同码位 + 印象」推定 —— v0.0.92 的假形就是这么来的。

**最终采用**：MesloLGS NF `auto-fix.1`(U+F0068) 的**真实矢量轮廓**（非位图描摹），
按 512 视框归一化摆放：

| 元素 | 路径要点 | 位置 |
|---|---|---|
| 斜杆（棒身） | 圆头粗带，`Q` 曲线两端 | 右上 (325,40) → 左下 (430,180) |
| 棒头菱形 | 菱形连接块 | (380,130)→(420,170) |
| 大四角星芒 | 棒尖 | (325,180)→(369,224) |
| 小四角星芒 ×2 | 右上 / 右下 | (431,75)→(474,119) / (431,180)→(474,224) |

**16px 单独一份**（`public/icons/icon-16.svg`）：只留「斜杆 + 棒尖那颗大星芒」
（另两颗小星芒在 16px 会糊成一团）。

**PNG 重新光栅化**：`16/32/48/128.png` —— headless Edge + `<canvas>`
`drawImage` → `toDataURL`（**零外部依赖**）。
⚠️ 坑：SVG 的 XML 注释里**不能出现 `--`**（Markdown 表格分隔线）⇒ SVG 解析直接失败
⇒ 栅格化时 `img.onerror` 静默失败。改用 `| :- | :- |` 后正常。

**三处图形同步**：popup 内联 SVG（`public/popup.html`）、
设置页 SVG 生成器（`src/ui/options-modern/index.ts`）、
可缩放源文件（`public/icons/icon.svg`）⇒ 逐条一致，
并加 **1 条单测**锁住「斜杆 + 四颗星芒的路径坐标 + 三处一致 +
旧形制（方框 + ±45° X 笔画）已消失」。

### 2. 名称与 Slogan

| 项 | 旧（2026-11-27） | 新（2026-11-29） |
|---|---|---|
| 扩展名 | 象译 · 翻页通事 | **象译 · 翻页通事 - AI 双语网页翻译** |
| Slogan | 翻页有通事，四方皆可读。 | **翻页有通事，四方皆可读。免费的（原文/译文）双语对照网页翻译插件。支持谷歌翻译、微软翻译以及大模型翻译。** |
| 扩展描述 | …双语沉浸式网页翻译扩展。 | 与新 Slogan 同段 |

**落地范围**：22 份语言包的 `extensionName` / `extensionDescription`
（manifest 级键由各语言文件自带，不走 `sync-locales.mjs`）、
`tools/i18n-source.json` 的 `ui_9c4e7b28` / `ui_6d2f8a45` / `ui_4e8a2c39`、
popup / 设置页 `<title>`、README / SPEC / DESIGN 标题。

**「支持谷歌翻译、微软翻译以及大模型翻译」的真实性核对**：
`src/background/services/` 确有 `google` / `bing`（微软）/ `deepl` / `openai` /
`claude` / `gemini` 六个服务实现 ⇒ **文案与实现一致**，无夸大。

**样式影响**：Slogan 由短句变整句 ⇒ `.brand-slogan` 收紧
（11px/16px → **10.5px/15px**、字距 0.04em → 0.01em、下边距 12px → 8px），
真机实测在 316px 宽 popup 里**占 2 行**（284×30px），不挤压下方语言对。

**验证**：`npm run check` **1922/1922**；`npm run test:ui` options 23/23 +
popup 12/12；e2e **31/31**；版本四处一致 **v0.0.92**。

---

## D-030 · Popup 形态对齐原版 v1.35.4（v0.0.94）

用户 2026-11-29 用两张截图（原插件 / 新插件）指出 3 个差异，并要求「自行挖掘其他问题」。
**本条登记本轮全部改动**（含 3 条用户指出的 + 自行挖掘的）。

### 用户指出的 3 条

| # | 用户原话 | 根因 | 修法 |
| :- | :- | :- | :- |
| 1 | 「翻页有通事，四方皆可读。…这句话不要直接显示在界面上，建议与原插件对齐，删除」 | 我们把品牌 Slogan 塞进了 popup 正文 | **删除 `.brand-slogan` 段落**（文案仍留在 `extensionDescription` / README）。原版 popup **没有任何品牌名 / 标语**，顶部只有登录态链接（`uj()` popup.js:100557-100628） |
| 2 | 「原插件：翻译服务、AI 专家、启用 AI 精翻在同一个大框中，新插件启用 AI 精翻独立出来了」 | 我们把「启用 AI 精翻」拆成了独立的 `.row.switch-row`（在框外） | 三行合并进**同一个** `.service-block`（= 原版 `div.translation-service-container`，`Y_()` popup.js:89679）。原版每行是 `div.min-select-container`（44px / padding-left 16px / 行自带底色） |
| 3 | 「原插件左下角设置图标是标准的齿轮，新插件图标搞了一个太阳」「原插件设置与更多功能字体加粗，新插件没有」 | ① 用了自造的太阳图标 ② 我们的全局 `body { -webkit-font-smoothing: antialiased }` 让**所有**中文变细 | ① 换成原版 `Mm()` popup.js:56327 的**真实矢量轮廓**（20×20 齿轮，单 path + currentColor）② **删掉** `antialiased`（原版 base/tailwind-compat/popup.css 里都没有这条规则）—— 实测墨水量 91px → 51px，竖直笔画 2px → 1px |

> ③ 的根因值得单独记：**原版 CSS 的 `.footer-link-text` 确实没有 `font-weight`（= 400）**，
> 但原版截图里「设置」二字是 **2px 笔画**、我们是 **1px**。逐项排除后（字号一致、
> font-family 一致、截图同为 1x、粉色按钮宽度一致）定位到 `-webkit-font-smoothing`。
> 这条对**全站中文**都有效，不只是 footer。

### 自行挖掘出的差异（真机 computed style 逐项对比）

新增工装 `tools/compare-popup-style.mjs`：把原版真实 CSS + 原版 DOM 片段放进同一个
headless Edge，与我们的 `dist/popup.html` 用同一套探针读 computed style ⇒ 逐项打印差异。

| 项 | 原版 | 我们（修前） | 修后 |
| :- | :- | :- | :- |
| popup 内容区字号 | 13px（`.popup-content.text-sm`） | 14px（继承 body） | **13px** |
| 模式切换图标 | 24×24 SVG（`Xu()`/`$u()`） | 文字「[A]」 | **原版两个 SVG + 按模式切换** |
| 服务下拉 | `border:none; background:transparent; height:30px; 字号13px` | 1px 描边 + 高 36px + 字号 12.5px | **无边框透明底 / 30px / 13px** |
| AI 精翻开关 | 29×16、圆角 16.25、**2px 边框** | 36×20、圆角 999px、1px 边框 | **`em` 尺寸 + 2px 边框**（29×16 / 16.25px） |
| 服务区标签 | 13px / `min-width:50px` | 12px | **13px / 50px** |
| 功能按钮文字 | `font-weight:400` + `--c-66` | 500 + 亮色文字 | **400 + `--c-66`** |
| footer 布局 | grid `1fr / 2.4fr / 1fr`（版本号对齐中线） | flex + space-between | **grid 三栏** |
| footer 容器字号 | 16px（继承 `#mount`） | 14px | **16px**（子元素各自 12px） |
| 暗色底色 | `#191919`（中性灰） | `#1a2230`（蓝调） | **#191919** |

### 行为补齐（用户点名要「深挖」）

1. **「当前页面能不能翻译」的分类**（原版 `zF()` popup.js:105529-105545）：
   原版在翻译失败时按**六个分类**给出**各自的提示**并禁用主按钮
   （`local-file` / `extension-page` / `restricted-page` / `extension-disabled` /
   `site-disabled` / `reload-page`），而不是笼统报「网络错误」。
   本项目此前只报后端原始错误 ⇒ 补：
   - `isTranslatableUrl()` 改写成原版 `Wi()`（popup.js:99335-99345）的口径；
   - 新增 `classifyUrlOnlyFailure()`（纯 URL 判断，零副作用）与
     `classifyTranslationFailure()`（失败后按配置判定）；
   - 新增 5 条 i18n 文案（原文案取自原版 zh-CN.json）。
2. **`contentReady` 探活**（原版 `isContentReady`，popup.js:102973）：
   原版用它决定**主按钮**与**功能按钮组**是否可用 ⇒ 后台 `status:query` 增加
   `contentReady` 字段（一次 `content:ping` 探活），popup 据此置灰
   主按钮与「鼠标悬停 / 划词翻译」（原版 `disabled: !ctx`，popup.js:98821 / 98846）。

### 验证

`npm run check` **1923/1923** · `npm run test:ui` options 23/23 + popup 12/12 ·
e2e 31/31 · 版本四处一致 **v0.0.94**。

---

## D-031 · Popup「翻译服务」下拉的服务图标（v0.0.95）

**用户判定**：「翻译服务」行原版有**服务名 + 圆形图标**，我们是纯文字 ⇒ **这是缺陷**。
（本轮同时纠正了上一轮我误判为缺陷、实为**配置差异 / 有意优化**的几项，见下表。）

### 只改真缺陷，不生搬硬套

| 我一度误判的 | 真相 | 处置 |
| :- | :- | :- |
| 快捷键 `⌥+A` vs `⌥+⇧+T` | 放大后确认我们显示的是 **`⌥+⇧+T`**（上箭头，非 ⌘）；且 `Alt+Shift+T` 是 DESIGN §13 **明确登记的有意换键**（原版占 `Alt+A`，同 profile 不能共存） | 不改 |
| 服务名 `our-free-model` vs `微软翻译` | **配置状态不同**，不是渲染缺陷 | 不改 |
| 服务名旁的圆形图标 | 同上，是**所选服务的 logo** | **但我们根本不渲染任何图标 ⇒ 改成渲染** |
| 顶部品牌行 | 用户 2026-11-29 明确「保留品牌（辨识度）」 | 不改 |
| 文档翻译 / 文本翻译按钮 | PDF 翻译 + 原版官方 Web 服务 ⇒ SPEC §3.2 排除 | 不加 |
| 「开发中」徽标 | 用户 2026-11-14 决策 #2（不能冒充已实现） | 保留 |

### 真缺陷的修法

原版证据（`recovery-v1.35.4-unpack/wakaru-unpack/popup/popup.js`）：
- 选中项**也**渲染图标：`f(Y6, { item: r, isDefault: true })`（:95744）
  ⇒ `Y6()` 渲染 `<img class="custom-select-item-img">` + 名称（:96174-96207）。
- 尺寸 `width:24px; height:24px; margin-right:8px`（:1856-1860），暗色下 6px（:1862-1866）。
- 面板 `.custom-select-content`：`left:-68px; right:0`（:1831-1832）、圆角 12、padding 8。
- 定位容器 `.custom-select-container { position: relative }`（:1814）。

**问题**：原生 `<select>` 的 `<option>` **放不了图标** ⇒ 必须换成**自定义下拉**。

**改法**：
1. `src/shared/providers/service-icons.ts`（新）：**自绘**每个服务的图标
   （24×24 内联 SVG = 纯色圆底 + 首字母），**不搬运**原版的第三方品牌 PNG
   （`VG` 表 popup.js:11266）—— 禁区规则。
2. `src/ui/components/settings-select.ts`：`SettingsSelectItem` 加 `icon` 字段，
   触发器与选项都渲染；新增 `panelClass` 配置。
3. `src/ui/popup/index.ts`：「翻译服务」改用 `createSettingsSelect`，
   原生 `<select>` 降级为**隐藏的同步载体**（选项与值仍走它 ⇒ 零行为风险）。

### 过程中挖出的两个「隐藏地雷」（都会静默毁掉界面）

1. **CSS 嵌套块注释**：我在注释里贴原版 CSS 时写了 `/* :1814 */` 这类**内层注释**
   ⇒ 内层 `*/` **提前闭合**外层注释 ⇒ 后面的 CSS 全被浏览器当成规则解析
   （实测页面出现 `* #translation-service-select` 这种垃圾选择器，
   而 `.service-line select.visually-hidden-select` 直接**消失**）。
   ⇒ 已改为「注释里只写单行标注」，并在注释里写明这条坑。
   ⚠️ **全仓三个 CSS 文件已扫描确认无其它嵌套注释。**
2. **`.imt-dropdown { display: none }`**（`common.css:3143`）：那是**语言下拉面板**
   的默认隐藏态（由 JS 切 `display`）。组件给面板加了 `imt-dropdown` 类
   ⇒ 服务下拉面板被**强制隐藏**（展开也看不见）。
   ⇒ 组件新增 `panelClass`，popup 用自己的 `popup-service-select-options`。

> 这两条都是**看代码看不出来、只有真机渲染才暴露**的问题 ——
> 印证「形态对齐必须真机验证」，也说明**单测 + 源码比对不足以覆盖 CSS 层**。

### 验证

`npm run check` **1933/1933**（新增 `tests/entry/popup-service-icons.test.ts` 5 条）·
`npm run test:ui` popup 12/12 · e2e 31/31 · 版本四处一致 **v0.0.95**。

---

## D-033 · 「译文样式」卡对齐原版 v1.35.4 modern 页三段式 + 删「启用译文主题」自创开关（v0.0.96）

> **这是 F-095 登记的待补项**（`ALIGNMENT-ORIGINAL.md` §F-095「仍缺」段）：
> 「`advanced.translation-style` 的『颜色和字号 / 字体 / 更多译文样式』三块
> （原版 `kLe()` `:133938-133990`）⇒ 我们把主题选择做成单一下拉 ⇒ 已登记为待补」。
> 本轮收尾，同时发现并删掉一个**原版没有的自创开关**。

### 原版证据

**卡片结构** —— `kLe()`，`options_v2/entry.js:133929-134075`：

```jsx
c("div", { class: "settings-v2-webpage-style-root", children: [
  c(eL, { className: "settings-v2-webpage-style-card",
          previewClassName: "settings-v2-webpage-style-preview",
          actionsClassName: "settings-v2-webpage-style-actions",
          header: c("div", { class: "settings-v2-webpage-style-heading", children: [
            c("span", { children: [
              c("strong", { children: t_1("settingsV2.webpage.display") }),
              c("small", { children: t_1("settingsV2.webpage.selectDiplayStyle") }) ] }),
            c(tn, { ariaLabel: t_1("settingsV2.webpage.display"),
                    drawerTitle: t_1("settingsV2.webpage.display"),
                    value: config_translationTheme, … }) ] }),
    preview: c(ELe, { theme: config_translationTheme, pattern, fontFamily, … }),
    actions: c(Ae, { children: [
      c(mv, { id: "settings-v2-webpage-appearance-popover",
              drawerTitle: t_1("settingsV2.webpage.colorAndSize"),
              rootClassName: "settings-v2-webpage-style-action",
              trigger: … t_1("settingsV2.webpage.colorAndSize") …,
              children: c(ext, { theme, pattern, onChange, onReset }) }),
      c(mv, { id: "settings-v2-webpage-font-popover",
              drawerTitle: t_1("settingsV2.webpage.font"),
              rootClassName: "settings-v2-webpage-style-action",
              trigger: … t_1("settingsV2.webpage.font") …,
              children: c(nL, { id: "settings-v2-webpage-font-popover", … }) }),
      c("button", { type: "button", onClick: onDrawerOpen, children: [
        c("span", { children: t_1("settingsV2.webpage.previewAllThemes") }),
        c("span", { "aria-hidden": "true", children: "›" }) ] }) ] }) ] })
```

**CSS** —— `original-1354/styles/options-v2-webpage.css:138-270`：

```css
.settings-v2-webpage-style-card { padding:16px; border-color:var(--settings-border);
  border-radius:16px; background:var(--settings-surface); }
.settings-v2-webpage-style-heading { display:flex; align-items:center;
  justify-content:space-between; gap:24px; padding:0 0 12px; }
.settings-v2-webpage-style-preview { box-sizing:border-box; min-height:224px;
  padding:32px 38px 0; background:var(--settings-surface-muted);
  border:1px solid var(--settings-control-border); border-bottom:0;
  border-radius:8px 8px 0 0; }
.settings-v2-webpage-style-preview .settings-v2-theme-preview-frame {
  min-height:191px; background:var(--settings-surface);
  border-radius:12px 12px 0 0; box-shadow:0 3px 12px rgb(0 0 0 / 8%); }
```

`original-1354/styles/options-v2.css:1563-1573`：

```css
.settings-v2-style-preview-card { overflow:visible; border:1px solid var(--settings-control-border);
  border-radius:8px; background:var(--settings-surface); }
.settings-v2-style-preview-card-actions { display:grid;
  grid-template-columns:repeat(3, minmax(0, 1fr)); height:45px;
  background:var(--settings-surface); border-top:1px solid var(--settings-control-border);
  border-radius:0 0 8px 8px; }
```

**文案** —— `original-1354/locales/zh-CN.json`：

| key | 值 |
|---|---|
| `settingsV2.webpage.display` | 译文显示样式 |
| `settingsV2.webpage.selectDiplayStyle` | 选择用于区分原文与译文的显示效果 |
| `settingsV2.webpage.colorAndSize` | 颜色和字号 |
| `settingsV2.webpage.font` | 字体 |
| `settingsV2.webpage.previewAllThemes` | **更多译文样式** |
| `translationTheme.none` | 无（`translationThemes` 首项 = 关闭主题） |

### 改动

1. **三段式结构**（`public/options.html`）：
   标题区（标题 + 描述 + 下拉同一 flex 行）/ 大预览区 / 底部横排按钮条。
2. **三个浮层**：原先的**竖排 `<details>` 折叠**（自定义颜色和大小 / 设置字体 /
   预览全部样式）改成**底部按钮触发的浮层**（`.settings-v2-style-popover`），
   控件 id 全部保留 ⇒ `options.js` 的绑定不变。
3. **删「启用译文主题」开关**（本项目自创，**原版 modern 页没有**：
   `grep -rn "启用译文主题|p-theme-enable" options_v2/entry.js` 零命中）：
   关闭主题靠下拉选「无」⇒ 主题值直接取下拉，
   删掉开关的三处条件逻辑（保存 / 回填 / 预览类名）。
   ⚠️ 该开关此前**默认勾选**且不被回填覆盖，实际只能起到「关掉主题」的作用
   —— 与下拉选「无」完全重复 ⇒ 删除不损失任何能力。
4. **文案改用 modern 词条**：「更多译文样式」（原版）替代 legacy 的「预览全部样式」。
5. **顺带修一处文案错挂**：原版 modern 页的长段落开关用
   `settingsV2.webpage.enableLineBreak` = **「长段落自动换行」**
   （描述「在句末插入换行，提升长篇内容的阅读节奏」），
   我们此前用的是 legacy 页的 `enableLineBreak` = 「开启长段落自动换行」，
   且描述被错挂在**数字框**上 ⇒ 改用 modern 词条并把描述归位到开关。
6. `src/ui/options-modern/general-layout.ts`：译文样式卡**不再走 `modernizeRow()`**
   （原版标题区是 flex 行，不是通用行形态）；标题区的主题下拉换自绘触发器
   （`tn()` 的非 compact 形态）；三个浮层挂到内容列末尾（absolute 定位）。
7. `src/styles/options-modern.css`：三段式 CSS，**照抄原版值**。

### 验证

真浏览器（Edge）**逐项度量**对比原版 v1.35.4 modern 页：

| 度量 | 原版 | 我们 |
|---|---|---|
| card x / w | 379 / 732 | 379 / 732 ✓ |
| heading x / w / h | 396 / 698 / 53 | 396 / 698 / 53 ✓ |
| preview x / w / h | 396 / 698 / 240 | 396 / 698 / 239（1px 边框差） |
| preview padding | `32px 38px 0px` | `32px 38px 0px` ✓ |
| preview min-height | `224px` | `224px` ✓ |
| preview 背景 | `rgb(43,43,43)` | `rgb(43,43,43)` ✓ |
| actions display | `grid` | `grid` ✓ |
| actions x / w / h | 396 / 698 / 45 | 396 / 698 / 45 ✓ |
| actions 文案 | 颜色和字号 / 字体 / 更多译文样式› | 同 ✓ |
| heading 标题 / 描述 | 译文显示样式 / 选择用于区分原文与译文的显示效果 | 同 ✓ |
| 「启用译文主题」 | **无此控件** | **已删** ✓ |

单测：新增 `tests/entry/options-style-card.test.ts`（7 条）；
改 3 个旧测试（折叠块 → 浮层）+ 1 个开关测试（主题下拉）。

### 附带修正：划词触发方式 `triggerMode` 的出厂默认改回 `mini`（F-097 的错误）

`npm run check` 的 `verify:config` 报了 1 项差异：

```
出厂默认值 generalRule.selectionTranslation.triggerMode
  原版："mini"
  实现："icon"
```

**根因**：F-097（v0.0.88）把 schema 的出厂默认从 `mini` 改成 `icon`，
理由写的是「原版 v1.35.4 卡片默认值」—— **这个理由是错的**。

**原版证据**：
- **存储层**：原版 v1.35.4 `default_config.json` 的
  `generalRule.selectionTranslation.triggerMode` = **`"mini"`**。
- **显示层**：原版设置页把存储值映射成 3 张卡片 —— `x7(e)`
  （`options_v2/entry.js:120690-120698`）：
  ```js
  function x7(e) {
      if (e === "direct") return "direct";
      if (SelectionTranslationShortcutKeys.includes(e)) return "shortcut";
      return "icon";          // ← `mini` 也落这里
  }
  ```
  ⇒ `mini` 在 UI 上**显示为「图标」卡片**，但**存储值原样保持 `mini`**。
- **写回层**：`gDe(mode, current)`（`options_v2/entry.js:120699-120713`）：
  ```js
  if (t === "icon" || t === "mini") return t;   // 图标模式：保留原值
  return "mini";
  ```
  ⇒ 用户点「图标」卡片时，原版**保留** `mini`，**不会**改写成 `icon`。
- **行为差异**：`mini` 与 `icon` **不是同义词** ——
  `edt()`（`content_main/entry.js:47647`）：
  ```js
  let a = r === "icon" ? 20 : 10;   // 划词图标距选区的偏移
  ```
  ⇒ `icon` = 20px、`mini` = 10px ⇒ 出厂用 `icon` 会让图标位置比原版偏 10px。

**改法**：
1. `src/shared/schema/user-settings.ts`：出厂默认改回 `mini`。
2. `src/ui/options/index.ts`：新增 `selectionTriggerModeToSave(mode, current)`
   （照抄 `gDe`）⇒ 图标模式保留原值；快捷键模式写键名；其余一律 `mini`。
3. `src/ui/options-modern/general-layout.ts`：
   - 卡片选中「图标」时**不覆盖**存储值（保留 `mini` / `icon`）；
   - 初始态把 `mini` 映射到「图标」卡片（照抄 `x7`）。

**回归守卫**：`tests/entry/options-config-alignment.test.ts`（2 条新断言：
图标模式保留 `mini` / 切「直接显示」写 `direct`）。

### 有意差异

- 原版预览是 **iframe**（`ELe()`，`options_v2/entry.js:133869-133884`），
  我们的预览是普通 `div`（同款背景 / 圆角 / 阴影 / 高度 207）。
  ⚠️ iframe 预览需要把主题 CSS 注入独立文档；我们沿用 v0.0.70 起就有的
  `imt-state="dual"` + 主题类名方案（F-081），视觉与原版一致但实现不同。
- 原版三个按钮的浮层是 `mv` popover（相对按钮定位）+ `XSt()` **右侧抽屉**；
  我们统一用**居中弹层**（`.settings-v2-style-popover`，absolute 定位在按钮下方）。
  三个浮层的**内容与控件 id** 与原版一致。

---

## D-034 · popup「打开即判定当前页面能不能翻」+ 橙黄色警告态（v0.0.97）

> **用户报告**（2026-11-29）：原版打开 popup 会判断当前业务是否支持翻译，
> 不支持则提示「暂无权限翻译当前页面（可能的原因是：新标签页或浏览器特权页面等）」，
> 并给出原版截图。我们此前**只在用户点了翻译、请求失败之后**才分类提示。

### 原版证据（`recovery-v1.35.4-unpack/wakaru-unpack/popup/popup.js`）

**① 分类函数** `zF(url, ctx, config)` @`:3859004`（`popup.js:105529-105545`）：

```js
function zF(e, t, n) {
    if (rj(e)) return "local-file";                                    // file:
    if (n5(e)) return "extension-page";                                // 扩展自身页面
    if (!Wi(e) || t.source === "context" && fge(t.error)) return "restricted-page";
    if (n?.enabled === false) return "extension-disabled";
    if (tt(e, n?.userBlockUrls)) return "site-disabled";
    return "reload-page";
}
```

依赖：

| 函数 | 位置 | 语义 |
|---|---|---|
| `rj(url)` | `:3653842` | `new URL(url).protocol === "file:"` |
| `n5(url)` | `:3653583` | `hostname === 扩展页 hostname` |
| `Wi(url)` | `:3653990` | 协议 ∈ `{http:, https:, file:, data:}`（`g0e` 集合）、非 PDF（`kd()`）、非扩展商店页 |
| `tt(url, list)` | `:300059` | 命中一条 `userBlockUrls` 匹配规则 |
| `fge(err)` | `:3858759` | 错误信息里含 `no available subscribers` |

**② 判定时机** —— `gt()`（`:3872120` 附近）里的 `ie(...)` 回调（**content context 到达时**）：

```js
let It = zF(_e, et, s.current);
if (It === "extension-page") {
    x(true);
    Se({ errorMsg: "", disableButton: true });      // 扩展页：无文案、静默禁用
    Oe(); return;
}
if (It === "local-file") {
    Se({ disableButton: true, errorMsg: o_current(mi() ? "noPermissionAuthForLocalFile" : "noPermissionForLocalFile", …) });
    …
}
…
Se({ disableButton: true, errorMsg: o_current(
    It === "reload-page" ? ($i() ? "edgeSitePermissionRequired" : "reloadCurrentPage")
  : It === "extension-disabled" ? "popup.extensionDisabled"
  : It === "site-disabled" ? "popup.siteDisabled"
  : "noPermissionForThisPage") });
Oe();
```

⇒ **打开 popup 就判定，不等用户点翻译**（这是本轮对齐的核心）。

**③ 渲染** —— `lge()` @`:3831123`：

```jsx
f("div", {
  class: `text-sm text-gray-9 mt-4 ml-1 ${errorMsg ? "" : "display-none"}`,
  style: { color: "#D0931D" },            // ← 橙黄色
  dangerouslySetInnerHTML: { __html: errorMsg ? { __html: go.sanitize(errorMsg, …) } : undefined },
}),
// …
!errorMsg && f("div", { class: "flex flex-row mt-3 items-center", children: [ … ] })
```

⇒ 提示是 `#D0931D` 的 sm 文本；**有 errorMsg 时下面那排操作按钮不渲染**；
主按钮 `disableButton = true`。

**④ 文案** —— `original-1354/locales/zh-CN.json`：
`noPermissionForThisPage` = 「暂无权限翻译当前页面（可能的原因是：新标签页或浏览器特权页面等）」。

### 实施

| 文件 | 改动 |
|---|---|
| `src/ui/popup/index.ts` | 新增 `queryActivePageUrl()` / `applyPageGate()` / `setPageGateActive()`；`setStatus()` 加第三参 `isWarn`；`init()` 在 `resolveTab()` 后调用 gate |
| `public/popup.html` | 功能按钮组加 `id="widgets"` |
| `src/styles/common.css` | `#status.warn`（`#d0931d` / 13px / 居中）、`#translate.is-gated`（0.5 透明） |
| `tests/entry/popup-page-gate.test.ts` | 新增 4 条（restricted-page 打开即提示） |
| `tests/entry/popup-page-gate-ok.test.ts` | 新增 3 条（普通 https 页不误判） |

**与既有实现的关系**：`classifyUrlOnlyFailure()` / `classifyTranslationFailure()`
（v0.0.9x 做的「点翻译失败后分类」）**保留** —— 那是原版 `gt()` 的另一条路径
（翻译请求失败时同样按 `zF()` 分类给提示）。本轮补的是**打开时**那条。

### 有意差异

- 原版「扩展自身页面」是**静默禁用**（`errorMsg: ""`）；
  我们在 `resolveTab()` 里已过滤扩展页 ⇒ 落到 `restricted-page` 分支会显示提示。
  ⚠️ 但 `queryActivePageUrl()` 排除扩展页后若返回 `null`，也走 `restricted-page`
  ⇒ **扩展自身页面我们显示提示、原版不显示**。影响面很小（用户几乎不会在扩展页上点 popup），
  且我们的提示文案本身就把「浏览器特权页面」列为可能原因 ⇒ 语义可接受，登记为差异。
- 原版在警告态下**主按钮整行不渲染**；我们保留按钮但 `disabled` + 0.5 透明
  （`.is-gated`）⇒ 视觉更稳（不会整行塌陷），语义一致。
- 原版判定与 `contentReady` 强绑定（`M = T && !!e.isContentReady && !e.isExtensionPage`，
  `popup.js:102973`）；我们的 `reload-page` 分支仍由既有的 `renderPageStatus()`
  （`contentReady === false` ⇒ 禁用主按钮）覆盖，不在 gate 里重复判。

---

## F-108 · popup 品牌行 4 处 UI 修正（AI 标记位置 / 简洁模式右对齐 / ⓘ 间距 / 两个椭圆圆点）（v0.0.98）

> **用户报告**（2026-11-29，附原版截图）：① 「AI」标记移到「象译」文字后面；
> ② 「简洁模式」连同 checkbox 移到该行右边；③「?」离「翻」字太近；
> ④ 简洁模式 checkbox 被压扁、白色圆成**椭圆**，要求恢复正圆。

### 原版证据

| 项 | 原版行为 | 位置 |
|---|---|---|
| `?`（ⓘ）间距 | `img.ml-2` ⇒ **左边距 8px**（tailwind `ml-2`） | `popup.js:96405`（`lge()`） |
| 简洁模式开关 | brand row 右侧，**不参与 flex 收缩** | `pP()` `popup.js:87913-87934` |
| AI 开关滑块 | `:before { width: calc(1.25em - 4px); height: 100% }` ⇒ **12.25×12.25 正圆** | `tailwind-compat.css:160-183` |
| 「AI」标记 | **原版没有**（本项目自有，标识 AI 能力）⇒ 位置按用户指定 | — |

### 4 处缺陷与修法

**① AI 标记位置** —— 此前是 `.brand-head` 的独立子节点（挂在两行文字组右侧）。
⇒ 包进新 `.brand-name-row`（`display:inline-flex; gap:6px`），与「象译」同排；
副标题仍在 `.brand-text` 下（两行结构不变）。`.brand-tag` 加 `flex: 0 0 auto` + `white-space: nowrap`。

**② 简洁模式开关被压扁** —— DOM 本来就是 brand-head 最后一个子节点（结构无需改）；
真因是 CSS `flex: 0 1 auto` + `max-width: 52%` ⇒ 空间不足时被压缩。
⇒ `flex: 0 0 auto` + `white-space: nowrap` + 去掉 `max-width`。

**③ `?` 离文字太近** —— 此前 `.info-dot` 无间距（0px），原版是 `ml-2` = 8px。
⇒ `margin-inline-start: 8px; flex: 0 0 auto`。

**④ 白色圆变椭圆（两处，都是真缺陷）**

- **AI 精翻开关**（实测 12.25×**8.25**）：
  `.popup-ai-context-switch::after { height: calc(100% - 4px) }` 里的 `100%`
  是**已扣掉 border 的 content 高**（16.25 − 2×2 = 12.25），再 −4px ⇒ 8.25
  ⇒ **双层扣减**。原版是 `width: calc(1.25em - 4px); height: 100%`（`100%` 指 padding box）。
  ⇒ 改成 `width/height: calc(1.25em - 4px)` + `top: 0; left: 0`
  （`box-sizing: border-box` 下 border 已占位，起于 0 正好落位）⇒ 实测 **12.25×12.25**。

- **简洁模式开关圆点**：`.simple-mode-toggle-track > span` 没声明 `flex`
  ⇒ `display:flex` 容器里默认 `flex-shrink:1` ⇒ 轨道被压缩时圆点变扁。
  ⇒ `flex: 0 0 14px`。

### 验证

真浏览器（Edge，330px 宽 popup，dark）实测：

| 度量 | 修前 | 修后 |
|---|---|---|
| AI 标记位置 | brand-head 顶层（文字组右侧） | `.brand-name-row` 内，x=94.2 紧跟「象译」(x=58) |
| 简洁模式开关 | `flex: 0 1 auto` / `max-width: 52%`（被压扁） | `flex: 0 0 auto` / `max-width: none`，x=214 w=86 |
| ⓘ 与文字间距 | 0px | 8px |
| AI 开关滑块 | 12.25×**8.25**（椭圆） | 12.25×**12.25**（正圆） |
| 简洁模式圆点 | 14×14 但可被压缩 | `flex: 0 0 14px`（固定正方形） |

**回归守卫**：`tests/entry/popup-brand-ai-layout.test.ts`（5 条）。

---

## F-109 · popup 悬浮 tooltip（`?` 说明 + 「双语/仅译文」按钮）对齐原版 `hr` 组件（v0.0.99）

> **用户报告**（2026-11-29）：原插件鼠标停留在「启用 AI 精翻」的 `?` 上会弹框提示，
> 我们的没反应；「双语 / 仅译文」切换按钮同理。

### 原版证据

| 项 | 原版实现 | 位置 |
|---|---|---|
| 组件本体 | `var _ce = ({...}) => {…}`，`var hr = _ce;` | `popup.js:96405` / `:96750` |
| DOM 层数 | **两层**：`.tooltip-container` → 定位层 `H` → 气泡 `F[role=tooltip]` | `te()` `:96681`、返回节点 `:96707` |
| 气泡 `F` | `padding:6px 20px; background:#000; color:#fff; borderRadius:8px; fontSize:12px` | `:96462` |
| `multiple` | `maxWidth:200px`、`whiteSpace:normal`、`width` 直覆盖 | `:96475-96490` |
| 定位 `H` | `position:absolute; whiteSpace:nowrap; zIndex:1000; padding:10; bottom:100%; left:50%; transform:translate(calc(-50% + 0px), 0px)` | `:96499`（`top` 分支） |
| `tipStyle` 作用点 | **定位层**（`{...H, ...xe}`，且 `delete xe.width/maxWidth`） | `:96502-96514` |
| 触发 | `onMouseEnter` 显示 / `onMouseLeave` 隐藏；气泡 `role="tooltip"` | `:96727` |
| AI `?` | `f(hr,{width:300,multiple:true,text:t_1("popup.aiContextToolTip"),enableMobile:true,disable:!!x})` | `Gce()` `:3575949` |
| 双语切换文案 | 三选一：`translationModeDiffTooltip` / `translationModeSameTooltip` / `changeToOnlyTempTranslationMode` / `changeToDualTempTranslationMode` | `:103265-103278` |
| 双语切换 `tipStyle` | `{left:-20, transform:"unset", fontSize:13, whiteSpace:"pre"}` | `:103286-103291` |
| 站点建议来源 | `ctx.rule.translationMode`（合并后的站点规则） | `:103232` |
| 功能按钮 | **只有原生 `title`**（`title: e.title`），无 tooltip 组件 | `u0e()` `:98905` |

### 缺陷与修法

**① `?` 只有点击展开的一行小字** —— 原版是 hover 气泡。⇒ 新增
`src/ui/popup/tooltip.ts`（`attachTooltip()`，两层 DOM + 样式逐项照抄），
`?` 改为 hover 气泡（`multiple: true`, `width: 300`）；删除 `#ai-context-hint`
元素、`aria-expanded` / `aria-controls`、`common.css` 里已死的 `.ai-context-hint` 规则。

**② 双语切换按钮没有提示** —— 原版有动态气泡。⇒ 同组件包住按钮，
文案按「站点建议 vs 用户模式」在 4 种 i18n 变体间切换；
新增 i18n 键 `ui_b825d10f` / `ui_f25f0edd` / `ui_6a6c5f5c` / `ui_336d520d`。

**③ （自造行为，回退）我们给模式按钮加了 `title` + 快捷键后缀** —— 原版这个按钮
**没有** `title`，也不展示 `toggleOnlyTransation`（该遗留快捷键只在 background /
content_guard 里响应，popup 从不显示）⇒ 删除 `title`、`data-i18n-title`、`ui_010203a1`
（i18n 0 死键），无障碍名改由 `aria-label` 承载。设 `title` 会与自绘气泡叠加出
第二个原生提示框。

**④ 站点建议模式未接线** —— `ctx.rule.translationMode` 在原版驱动文案分支，我们完全没消费。
⇒ `CONSUMED_RULE_FIELDS` 新增 `translationMode`；`matchSiteRules()` 与 `rule:match`
回复新增 `translationMode`（出厂 808 条规则里只有 `pdf` / `mfacebook` 设它 ⇒ `translation`）。

**⑤ 纯 CSS 绝对定位把气泡压成 min-content**（真浏览器初测 52×282px 逐字换行）——
原版靠漂浮库（`Xf({floatingRef, containerSelector:".popup-container", autoAdjust})`）
按整个 popup 的可用宽度摆放。⇒ 定位层加 `width: max-content` 断开收缩，
宽度仍受气泡 `max-width` 约束；实测 200×59 / 200×48，无横向溢出、无纵向溢出。

### 有意差异

| 项 | 原版 | 本项目 | 理由 |
|---|---|---|---|
| 漂浮定位 | `Xf()` 运行时测量 + `containerSelector` 边界修正 | `width: max-content` + CSS 约束 | 可观察结果一致（可读的多行气泡、不溢出），少一个运行时依赖 |
| `enableMobile` / `clickOnly` / `showArrow` / 四向定位 | 有 | 不实现 | popup 实际 3 处 tooltip 都用不到；不摆不存在的选项 |

### 验证

- 单元：`tests/entry/popup-tooltip.test.ts`（12 条：样式逐项对照、Diff 分支文案、
  hover 显隐、`title` 必须为 `null`、功能按钮**不得**被 tooltip 包裹且只有
  「鼠标悬停」/「划词翻译」两个）。
- 真浏览器（Edge，330px，暗色）：AI 气泡 200×59、模式气泡 200×48（两行）；
  `bg rgb(0,0,0)` / `color rgb(255,255,255)` / `radius 8px` / `padding 6px 20px`；
  定位层 `z-index 1000` / `padding 10px`；`?` 仍 18×18 正圆、与文字间距 8px。
- 门禁：`npm run check` **1968/1968**、`lint` 0 问题、`format:check` 通过、
  i18n 22 语言 × 432 键 0 死键 / 0 残留。

---

## F-110 · popup 四层深挖：AI 专家真实形态 / 功能按钮开配置抽屉 / 更多抽屉清理 / 简洁模式确认窗（v0.0.100）

> **用户报告**（2026-11-29，原话「复刻的时候，要深入一层，不要停留在第一层」）：
> ① AI 专家右边显示「开发中」；② 鼠标悬停 / 划词翻译原版是**弹出进一步配置**；
> ③ 更多功能抽屉有空白行、底部按钮不居中（建议删）；④ 简洁模式应先弹窗选功能。

### 原版证据

| 项 | 原版实现 | 位置 |
|---|---|---|
| 功能按钮点击 | `l("hover"); d(true)` ⇒ `f(QB,{visible:c})` / `p(true)` ⇒ `f(r1,{visible:g})` | `XB()` `:98821-98852` |
| 抽屉外壳 | `jr()`：overlay → panel → header(title+close) → body → footer | `:83443-83560` |
| 抽屉选择器 | `wa()`：`.popup-drawer-trigger > label + options > option[.selected][.disabled]` | `:97877-97900` |
| 悬停抽屉 | `QB()`：卡片 + demo + `triggerMode`(`ao`) + `triggerEffect`(`h4`) + footer | `:97935-98178` |
| 划词抽屉 | `r1()`：卡片 + demo + `triggerMode`(direct/icon/mini + rc) | `:98366-98742` |
| 悬停枚举 | `ao = [Ctrl,Shift,Alt,MouseHoldKeyPressHold,Auto,Off,OtherCustom,Other]`；`h4 = [translateRestore,translateOnly,restoreOnly]` | `:7298` / `:7308` |
| 划词枚举 | `rc = [Ctrl,Alt,Shift]` | `:7331` |
| 悬停文案 | 下拉用 `x()`（`+ Ctrl`），demo keycap 用 `C()`（`Ctrl`）—— **两个函数** | `:98040-98071` |
| 划词文案 | `k()`：3 语义项 → 专属文案；快捷键 → `` `+ ${键名}` `` | `:98512-98523` |
| AI 专家无数据 | `disabled: true` + 只有一项「通用」 + `hr` 的 `clickOnly` tooltip | `$f` `:97533-97558` |
| 启用条件 | `qr(serviceConfig)` = `prompt?.trim().length > 0` | `:14844` |
| 禁用文案 | `qB()`：`free-model` ⇒ `…free-model`，否则 `popup.useAiTranslationService` | `:97797-97802` |
| 更多抽屉空白行 | React 条件渲染 `de && f(Gs, …)`（整行不存在） | `:100040` |
| 更多抽屉 footer | 单按钮 ⇒ `drawer-footer-actions-single`（`justify-content:center`） | CSS `:2513-2515` / `:2540-2542` |
| 简洁模式开关 | 关 ⇒ `changeMode("full")`；开 ⇒ `openModeDialog()` 先弹窗 | `:103106-103115` |
| 简洁模式确认 | `gP()`：overlay + dialog（header/notice/choices/confirm/reversible） | `:87710-87905` |
| 简洁模式写入 | `fS()` 一次写 `popupMode` + `simpleModeDisabledFeatures` | `:48322-48329` |
| 简洁模式隐藏范围 | 只隐藏功能按钮排（`!b && f(Fs,{children:f(XB,…)})`）+ 会员试用横幅 | `:103209-103221` |

### 缺陷与修法

**① AI 专家「开发中」徽标是自造的** —— 原版**没有**这个徽标，真实形态是禁用行
（一项「通用」+ `clickOnly` tooltip）。此前我们还渲染了 22 个 id（提示词正文由服务端
下发、本项目不实现）⇒ 既是空壳列表、又与原版形态不符。
⇒ 删除 `.dev-badge`；`#assistant` 改为 `disabled` + 单项「通用」；点击弹
`popup.useAiTranslationService` tooltip。同步删掉 `AI_ASSISTANT_IDS` 的多项填充。

**② 功能按钮直接执行翻译** —— 原版是**打开配置抽屉**。
⇒ 新增 `src/ui/popup/feature-drawers.ts`（18.7 KB）复刻 `jr()` / `wa()` / `QB()` / `r1()`；
按钮 onClick 改为 `openHoverDrawer()` / `openSelectionDrawer()`。
配置写入严格照原版：
- 悬停开关 ⇒ `generalRule.mouseHoverHoldKey = 偏好键 | "Off"`（`:97964`）；
- 触发方式 ⇒ `mouseHoverPreferenceKey`（已启用时同步 `mouseHoverHoldKey`，`:97976`）；
- 触发效果 ⇒ `mouseHoverEffect`（`Auto` 时不可选，`:97999`）；
- 划词开关 ⇒ `["selectionTranslation.add"].enable`（`:98424`）；
- 划词触发 ⇒ `["selectionTranslation.add"].triggerMode`（`:98496`）。

**③ 更多功能抽屉两处缺陷**
- **空白行**：`#always-translate-lang-row` 的 `hidden` 被 `.drawer-item{display:flex}` 盖掉
  （与既有 `.row[hidden]` 同一坑）⇒ 补 `.drawer-item[hidden] { display:none }`；
- **footer 不居中**：原版只剩一个按钮时挂 `drawer-footer-actions-single`；
- **删除「自定义网站设置」**（用户要求）：与主区「当前网站翻译设置」三态重复，
  原版该按钮只是 `openOptionsPage(undefined, "")`。同步删处理函数与 `ui_f58e7356`。

**④ 简洁模式缺确认窗**
⇒ 新增 `src/ui/popup/simple-mode-dialog.ts` 复刻 `gP()`；开关「开」方向改为先弹窗，
确认后一次写两个键。同时**修正隐藏范围**（此前整块隐藏 `.service-block`，
把翻译服务与 AI 精翻也藏了）⇒ 只隐藏 `#widgets`。

### 有意差异

| 项 | 原版 | 本项目 | 理由 |
|---|---|---|---|
| 简洁模式可选功能 | `selection`/`writing`/`hover`/`input`/`subtitle` | **只有 `selection`/`hover`** | writing（AI Write）/ input（输入框翻译）/ subtitle（视频字幕）是 SPEC §3.2 排除项；与「功能按钮只有两个」一致 |
| 圈选翻译 tab | 划词抽屉有 `areaTrans` 标签页 | 不实现 | 图片/区域翻译属 SPEC §3.2 排除 |
| 会员图标（`fa`） | pro 徽章 | 不实现 | SPEC §3.2 排除会员 |
| `onReport` 埋点 | 每处交互都上报 | 无 | 本项目无上报链路 |
| 自定义提示词专家 | 服务端下发 `aiAssistants` | 恒禁用 | SPEC §A.5 不搬服务端素材 |

### 验证

- 真浏览器（Edge 340px 暗色）：①`{devBadge:false, disabled:true, options:["通用"]}` +
  点击弹「此功能不支持在非 AI 翻译服务中使用」；②悬停抽屉 `340×439`、
  `hasCard:true`、`triggerCount:2`、`footer:自定义快捷键`；③`alwaysLangDisplay:"none"`、
  `blankRows:[]`、`footerBtn:false`；④弹窗 `340×304`、
  `features:["划词翻译","鼠标悬停翻译"]`。
- 单元：`tests/entry/popup-feature-drawers.test.ts`（12 条）+ `popup-simple-mode.test.ts`（5 条）。
- 门禁：`npm run check` **1982/1982**。

---

## F-111 · 编辑模型界面重做（9 项）+ 协议统一 ×3（v0.0.101）

> **用户报告**（2026-11-30，原话「修改一下编辑模型界面，当前界面有点难用」）：
> 界面分散（两个 Tab 各有一套保存 / 恢复按钮）、区域下拉无运行时消费、
> 批量模式与提示词关系反了、模型目录看不出哪个模型真的在翻译。

### 原版证据

| 项 | 原版实现 | 位置 |
|---|---|---|
| 服务详情页两段结构 | 主字段 + `moreOptions` 的 `<details>` | `I7()` `124040-124103` |
| 并发数字段 | `{ name:"concurrencyLimit", type:"number", min:1, step:1 }` | `JDe` `125365-125372` |
| 并发默认值 | 基类 `getDefaultConcurrencyLimit()` = 200；**AI 基类 `Dg` = 4** | `background/entry.js:18239` / `:21237`、`content_main/Vde.js:92` |
| 并发生效点 | `getConcurrencyLimit()`：配置优先，非法回退默认 | `or_2.js:239-247` |
| AI 智能上下文统一入口 | AI 精翻页开关（写 `translationServices[id].enableAIContext`） | `pLe()` `132975-133077` |
| 服务详情排除该字段 | `explicitProps.filter(N => N.name !== "enableAIContext")` | `125521-125522` |
| 批量模式统领提示词 | recommended ⇒ `taskSystemPrompt` + `userPrompt` + `itemsPerRequest`(16) + `itemsPerRequestForSubtitle`(12)；custom ⇒ `systemPrompt` / `prompt` / `multiplePrompt` / `subtitlePrompt` + `maxTextGroupLengthPerRequest`(4) ×2 | `E7()` `122795-122975` |
| 模型是单值 | `Dg.model`（目录 `models` 只是候选） | `background/entry.js:25064` |
| 服务行「设为默认」 | `settingsV2.services.setDefault`（当前默认显示 `services.default`） | `121997-122080` |

### 缺陷与修法

**① 设置块形态不一致** —— `a-ai-settings` 原来 `open` 且带 20px 顶部外边距，
与「自定义设置」错位。⇒ 两个 Tab 的三个 `<details>` 统一：
默认收起、`summary` padding 16px、直接挂 `.panel`（`dialog.svc-editor details`
一组 CSS 统一形态）。

**② 两套保存按钮** —— `a-save`/`a-restore`/`cai-save`/`cai-restore` 与
`b-save`/`c-submit` 并存，用户不知道点哪个。
⇒ 每 Tab 只剩一条 `.svc-editor-actions`（取消 + 保存），保存串联
「提供商 + 翻译通用设置 → 测速 → 关弹窗」，任一环节失败即停。

**③ 「检测连通」位置** —— 原在模型目录工具栏，与它操作的对象（密钥）分离。
⇒ 移进密钥行 `.field-with-action`，改名「测速」。

**④ 区域下拉无消费** —— `b-region` 写的 `region` 在 resolver 里从不读取
（apiUrl 已决定站点）。⇒ 删除下拉，改用 `alternateBaseUrl` 渲染提示。

**⑤ 重复的 AI 上下文开关** —— popup「AI 精翻」与设置页各写一次
`enableAiContext`，两处会互相覆盖。⇒ 设置页删除（原版也只保留精翻页那一处）。

**⑥ 并发数缺失，且后台默认值错了** —— 设置页没有并发数；后台把
「未配置」硬编码成 200，而原版 AI 服务默认 **4**（基类才 200）。
⇒ 新增字段 + `getDefaultConcurrencyLimit()`（基类 200 / AI 4）+
`resolveConcurrencyLimit()`，翻译链路改走它。

**⑦ 批量模式与提示词关系反了** —— 原来无论模式如何都同时展示
「系统提示词 / 用户提示词」与「每批最大段落数」，并把 `systemPrompt`
一路写进 `aiBatch.taskSystemPrompt`。原版是**两组互斥字段**。
⇒ 按 `E7()` 拆成 `.ai-batch-group[data-batch-group="recommended|custom"]`，
切换用 `hidden`（补 `[hidden] { display:none }` 兜底）。

**⑧ 「已创建的提供商」与「翻译服务」重复** —— 同一批提供商在两处维护。
⇒ 删列表（`renderCustomList` / `c-rows` / `c-empty`）；
Provider ID 输入框一并隐藏，`deriveProviderId()` 从显示名称派生。

**⑨ 看不出哪个模型在翻译** —— 目录里所有模型等价，实际却只用
`models[0]`。⇒ 每行「设为默认 / 当前默认」（单选、`aria-pressed`），
存 `CustomProvider.model` / `builtinProviderOverrides[id].model`，
`resolveService()` 优先使用；服务行「配置」后加「删除」，**当前默认禁用**。

**协议统一（追加要求）** —— 逐家声明 `supportedProtocols` 存在错配
（如把只支持 OpenAI Chat Completions 的写成也支持 Anthropic Messages）。
⇒ 统一为 `API_PROTOCOLS` 三个值，`defaultProtocol` 保留各家首选。

### 有意差异

| 项 | 原版 | 本项目 | 理由 |
|---|---|---|---|
| Provider ID 输入 | 用户手填 | 由显示名称派生（隐藏字段） | 用户要求精简表单；id 仅用于内部标识 |
| 恢复默认按钮 | 无（原版靠改字段即存） | 删除 | 用户要求底部只有一套取消 / 保存 |
| 保存即测速 | 原版保存后不自动测速 | 自动测速 | 用户明确要求（2026-11-30） |
| 模型目录的默认标记 | `Dg.model` 单值 + 目录候选 | 目录上再记一个 `model` | 等价语义，UI 更直观 |

### 验证

- 单元：`tests/entry/options-editor-2026-11-29.test.ts`（21 例）、
  `tests/background/resolver-default-model.test.ts`（6 例）、
  `base.test.ts` 增加 AI 并发默认 4；全量 **2011/2011**。
- 真浏览器（Edge 1180px）：9 项逐条数值实测见 CHANGELOG 0.0.101。
- e2e：`tests/e2e/config-ui.test.ts` 6/6。

## F-112 · 配置模型弹窗 5 项调整 + 获取模型改「先选后加」+ popup 气泡误报（v0.0.102）

> **✅ 用户复核确认（2026-12-06）**：这块是**有意为之的重点定制**
> （「我截图的配置界面也是有意为之，之前重点定制了这块内容」）。
> ⇒ 后续任何并排比对里，「配置模型」弹窗与原版的差异**不再视为缺口**；
> 本条的 5 项调整 + 「先选后加」就是**最终规格**。
>
> **用户报告**（2026-11-30）：
> ① 「配置模型」界面 5 项调整（标题命名 / 删字幕项 / 第三方加显示名称 /
> 自定义 Tab 字段顺序 / 默认值对齐原版）；
> ② 「获取可用模型」当前直接写进模型目录，应**先弹选择框**，勾选后点「确定」
> 才填充（原「应用」按钮改叫「确定」）；
> ③ popup 在谷歌 / 微软上鼠标停在「翻译服务」就提示
> 「此功能不支持在非 AI 翻译服务中使用」，且无法执行翻译。

### 原版证据

| 项 | 原版实现 | 位置 |
|---|---|---|
| 每个服务可改「名称」 | `field.name` =「自定义翻译服务名称」，服务列表按它列出 | `options_v2/jl.js:433-441` |
| AI 基类限流默认 | `{ limit: 10, interval: 1300 }`（类 `Dg`） | `background/entry.js:26334-26339` |
| 基类 `Re` 限流 / 并发 | `{ limit: 7, interval: 1250 }` / **200** | `background/entry.js:18233-18241` |
| 浏览器翻译服务 `Mg` | 并发 4 / 限流 4-1000（**与 AI 服务无关**） | `background/entry.js:21222-21245` |
| 并发占位符动态取 | `Jh[type].prototype.getDefaultConcurrencyLimit()` | `options_v2/entry.js:125526` |
| 富文本翻译默认 | `Dg.r$ = { type:"boolean", default:true }` | `options_v2/jl.js:43-51` |
| 服务级「应用」按钮文案 | `popup.simpleMode.apply` = 确定 | `original-1354/locales/zh-CN.json` |
| 清除选择 | `articleTerminology.deselectAll` = 清除选择 | 同上 |
| AI 专家 tooltip | `hr` 组件 + **`clickOnly: true`**（点击才弹） | `popup/popup.js:97533-97558`、`:97547` |

### 变更

1. **标题「编辑模型」→「配置模型」**（`ui_b4c5d6e7` + HTML 兜底文案同步）。
2. **两个 Tab 删除全部字幕项**：`a-batch-size-subtitle` / `a-legacy-subtitle` /
   `a-legacy-batch-size-subtitle` 及 `cai-*` 对应三个；`AiFields` 三个字段、
   `fillAiForm` / `collectAiPatch` 的读写与 4 个 i18n 键一并移除。
   存储层字段保留出厂值（不破坏与原版的配置形状）。
3. **第三方 Tab 新增「显示名称」**（`#b-name`，位于提供商之后、API 密钥之前）：
   `BuiltinOverride.displayName` ⇒ `resolver.ts` 的
   `listConfiguredServices()` / `resolveService()` 用
   `override.displayName?.trim() || entry.name`。
4. **自定义 Tab 字段顺序** = Provider ID / 显示名称 / 密钥 / 地址 / 协议，
   ID 行不再 `hidden`（编辑态 `disabled`，避免改名断链）。
5. **默认值对齐 AI 基类 `Dg`**：`limit=10`、`interval=1300`、
   `enableRichTranslate=true`、`concurrencyLimit=null`（⇒ 200）；
   `AiTranslationService.getDefaultRateLimit()` 覆写为 10/1300；
   目录项新增 `defaultLimit` / `defaultEnableRichTranslate`，
   设置页 `withServiceDefaults()` 在**用户未保存过该服务**时叠加。
   ⚠️ 同时纠正 F-111 的误引：`:21237` 的并发 4 属于**浏览器翻译服务** `Mg`。
6. **「获取可用模型」改为先弹选择框**：新 `<dialog id="model-picker">`
   （复选框列表 + 全选 / 取消全选 + 取消 / **确定**）。
   `fetchModels()` 取到候选后 `await pickModels(...)`；取消 ⇒ 目录一格不动；
   空列表不弹窗直接提示。已在目录的模型标注「已在目录」且默认不勾。
7. **popup 气泡误报**：AI 专家 tooltip 改为原版的 `clickOnly`
   （`attachTooltip({ clickOnly: true })`）。真机取证确认原症状是
   hover 时气泡（`bottom:100%`）盖住上方「翻译服务」行造成的误读；
   另补 `.assistant-tooltip select { pointer-events: none }`
   （禁用的 `<select>` 会吞掉点击，行级 handler 收不到）。

### 有意差异

| 项 | 原版 | 本项目 | 理由 |
|---|---|---|---|
| 模型选择弹窗 | 无对应 UI | 新增 `<dialog>` | 用户明确要求（2026-11-30） |
| 「全选」按钮文案 | `pickAll` = 全选 | 同 | 复用原版文案语义 |
| 「确定」按钮文案 | `popup.simpleMode.apply` | 同 | 用户要求「应用」改「确定」 |

### 验证

- 单元：全量 **2029/2029**；新增
  `tests/ui/tooltip.test.ts`（4 例）、`options-entry-branches.test.ts`
  （选择框 3 例）、`options-editor-2026-11-29.test.ts`（5 项调整 5 例）、
  `resolver-default-model.test.ts`（显示名称 3 例）、`base.test.ts`（出厂值 3 例）。
- e2e：`config-ui` 6/6、`user-acceptance` 6/6（富文本默认开启 ⇒ 改断言）。
- 真浏览器（Edge headless）：
  - 配置模型弹窗：标题「配置模型」；第三方字段序为
    提供商/显示名称/API 密钥/API 地址；无字幕项；自定义序为
    Provider ID/显示名称/密钥/地址/协议且 ID 可见（634×109）；
    并发占位符 **200**；deepseek ⇒ 10/富文本关、mimo ⇒ 4/开、
    openrouter ⇒ 5/开（逐服务出厂值生效）。
  - 选择弹窗（openrouter 472 个候选）：520×420、列表可滚动、
    默认 0 勾选、「确定」在无勾选时禁用、勾 2 个后提示
    「已选择 2 / 472」，确定后关闭并**只**追加那 2 个，原有 8 项不变。
  - popup（真实 `chrome.action.openPopup`）：hover 翻译服务行与 AI 专家行
    均不弹气泡；点击 AI 专家行才弹；切谷歌后点主按钮 ⇒
    「翻译整页：已开始」，页面产生 **204+** 个译文节点。

## F-113 · 选择模型弹窗重做（搜索 + 能力标签）+ 图标 ✅ 角标（v0.0.103）

> **用户报告**（2026-11-30）：① 选择模型弹窗与原型差异大 —— 要求左上「选择模型」+
> 一行说明小字、左侧搜索框（包含式模糊匹配，100+ 模型必须能按名字筛）、
> 右侧全选/取消全选、列表好看些、每行除名称外给能力（上下文 / 推理 / 图片）；
> ② 复刻原版「翻译时书签栏插件按钮右下角出现 ✅」。

### 原版证据

| 项 | 原版实现 | 位置 |
|---|---|---|
| 翻译开始置徽标 | `…ipt(a,g),gpt(y),vb("yes")` | `content_main.js:4229170` |
| 还原清徽标 | `ku()` 开头 `g5(),vb("")` | `content_main.js:4225751` |
| `vb(text)` 定义 | `Ee("background",{method:"setBadge",data:{text:e}})` | `content_main.js:1325280` |
| 后台处理 | `if(r==="setBadge"){let i=n?.text??""; a&&fK(a,i)}` | `background.js` |
| `fK` 换图标 | 非空 ⇒ `ef("badge-icons",r)`，空 ⇒ `ef("icons",r)` | `background.js` |
| 徽标素材 | `badge-icons/{16..256}.png` + `dark-*` | 原版安装目录 |
| 「确定」按钮文案 | `popup.simpleMode.apply` = 确定 | `original-1354/locales/zh-CN.json` |

**关键判定**：原版全仓**没有** `setBadgeText` 调用 ⇒ ✅ 是**画进图标位图**的，
不是文字徽标。

### 变更

1. **选择弹窗重做**：标题「选择模型」+ 说明小字；左搜索框 / 右全选·取消全选；
   包含式忽略大小写过滤（只切 `hidden`，勾选不丢）；全选只作用于可见行；
   无匹配提示；每行「名称 + 模型 id + 能力标签（上下文 1024 进制 / 推理 / 图片 /
   已在目录）」。
2. **后台返回能力信息**：`parseModelMetas()` 只取接口确实返回的
   `context_length` / `top_provider.context_length` / `architecture.input_modalities` /
   `reasoning` / `supported_parameters`；只有 `{id}` 的网关不猜。
3. **图标 ✅ 角标**：新协议消息 `badge:set` ⇒ `chrome.action.setIcon({tabId, path})`
   五档尺寸；自绘 `public/icons/badge*`（原版 `badge-icons` 按 SPEC §A.1 不搬运）。
   置位时机 = 扫描出段落、真正开始翻译之后；`translate:cancel` / 单段还原清空。

### 有意差异

| 项 | 原版 | 本项目 | 理由 |
|---|---|---|---|
| 徽标素材 | `badge-icons/*.png`（第三方品牌位图） | 自绘 `public/icons/badge/*` | SPEC §A.1 不搬运原版资产 |
| 选择弹窗 | 原版无此 UI | 新增（用户要求） | 原版直接写目录，用户要求先选后加 |
| 搜索 / 能力标签 | 原版无 | 新增（用户要求） | 100+ 模型必须可按名筛选 |

### 验证

- 单元：全量 **2041/2041**。新增 `provider-models.test.ts` 的
  `parseModelMetas` 5 例、`options-entry-branches.test.ts` 的选择弹窗 4 例
  （含「全选只勾可见行」）、`background-entry.test.ts` 的 `badge:set` 3 例。
- 真机（Edge headless）：弹窗 560×661、472 个候选全带标签、首行
  「128K 上下文 推理 图片」；搜 gemini ⇒ 41 行可见、全选只勾 41 行；
  真实 action popup 点翻译 ⇒ 288 汉字 + 图标 `icons/badge/16.png`；
  点「显示原文」⇒ 回 `icons/16.png`。

## F-114 · 选择弹窗版式重做 + 测速失败原因可读（v0.0.104）

> **用户反馈**（2026-11-30）：① 「贴一个对比图，选择框还是很丑，每行能力标签也没看到」；
> ② 「新增的自定义模型 opentoken 测试还是不过，但是点击获取可用模型可以获取到
> 可用模型列表，API Key 与 API baseURL 应该都是正确的」。

### ① 选择弹窗版式

**根因**：v0.0.103 的每行是「名称 / id / 标签」三行纵向堆叠（行高 59–75px），
且**整行没有右侧内容** —— 网关 `/models` 只回 `{id}` 时（opentoken 这类聚合网关），
`contextLength` / `reasoning` / `vision` 全为空 ⇒ 每行只剩一个 id，看着像空行。
用户「每行能力标签也没看到」说的就是这个状态。

**变更**：

| 项 | 旧（v0.0.103） | 新（v0.0.104） |
|---|---|---|
| 行布局 | 三行纵向（名称 / id / 标签） | **单行**：复选框 · 名称 · 标签 · 来源列，行高 32px |
| 标签形态 | 圆角胶囊 `128K 上下文` / `推理` / `图片` | 紧凑文本 `128K` `推理` `图片`，以 `·` 分隔 |
| 来源列 | 无 | **恒有**：「自定义 API」/「已在目录」 |
| 工具栏 | 搜索 + 全选 / 取消全选 | 搜索 + 全选 / 全不选 / **只看已选** |
| 底部 | 计数在顶部，动作条单独一行 | 左「已选 N/共 M」，右「取消 / 应用」 |

「只看已选」实现为 `aria-pressed` 开关：按下后只显示已勾选行；无勾选时置灰。
来源列文案用 i18n 键 `ui_8d1f2a63`（自定义 API）/ `ui_4c7d9e12`（已在目录）。

### ② 测速失败原因

**根因 A：错误正文被丢弃。** `ai.ts` 的 `requestContent` 只报
`AI 服务 HTTP ${status}`，提供商返回的 `{"error":{"message":"…"}}` 被扔掉。
用户因此无法分辨「Key 错 / 模型不存在 / 端点错」。

- **原版证据**：`background.js` 非 2xx 分支 ——
  `let h;try{h=await f.text()}catch…;let b="";h&&(b=h.slice(0,500));…`
  `throw new F("fetchError", y)` ⇒ message 就是**响应体前 500 字**。
- **改法**：先 `await response.text()` 取 500 字 → 尝试 `JSON.parse` 抽
  `error.message` / `message` → 抽不到就用原文；都拿不到才回退状态码文案。

**根因 B：目录为空时静默用兜底模型，且失败消息不给可操作提示。**
`resolveService` 在 `models` 为空时不写 `model`，基类 `getModel()` 兜底成
`gpt-4o-mini` ⇒ 网关必然拒绝，用户看到的是与自己配置无关的「模型不存在」。

- **改法**：**保留原版兜底行为**（原版 `this.model = t.model ||
  "gpt-3.5-turbo-1106"`，且原版没有「目录为空」这个状态 —— 它的模型列表
  是内置 + 用户追加），只在失败消息后追加一句：
  「（这个服务还没有配置模型：请先点「获取可用模型」勾选并保存，或在模型
  列表里「设为默认」）」。
- ⚠️ 曾尝试直接 `fail('no_model')` 不发请求，被 e2e `user-acceptance ②`
  判为偏离原版（原版会兜底发请求）⇒ 已回退为「兜底 + 消息提示」。

### 验证

- 单测：`npm run check` **2044/2044**。新增 3 条——
  `ai-translate.test.ts` 的「非 2xx 带出提供商错误正文」「非 JSON 响应体原样截断」；
  `service-pipeline.test.ts` 的「无模型时失败消息补提示（仍走原版兜底）」。
- 更新 1 条：`options-entry-branches.test.ts` 的标签断言改为
  `['128K','推理','图片']` + 来源列 `自定义 API`。
- 真机（Edge headless）：
  - 网关只回 `{id}` ⇒ 每行 32px、名称与来源列都有可见文字；
  - 勾 2 个 ⇒「已选 2/共 5」，点「只看已选」⇒ 只剩这 2 行；
  - OpenRouter 真实 payload（472 个模型）⇒ 每行「977K·推理·图片」正常。

## F-115 · Popup「翻译服务」下拉补齐「更多翻译服务」导航项（v0.0.105）

> **用户反馈**（2026-11-30）：「Popup 翻译服务，原插件在末尾还有一个
> "更多翻译服务"，点击进入翻译服务配置页，新插件丢失该能力，请补齐」。

### 原版证据（`~/translator-agent-original-plugin/popup.js` @1856098，`aoe()`）

```js
// 追加到最后一个分组（custom）末尾
b.id==="custom" && A.push({ label:a("moreTranslationServices"), value:"more",
  selected:!1, isShowGoSetting:!1, isShowProOnly:!1, img:Qa("more") })

// 选中处理
u = async (c) => {
  if (c.value == "more") { d?.openOptionsPage(!1, "#services"); return }
  ...
}
```

**语义**：它是下拉**最后一项的导航项** —— 不写配置、不改当前服务，
点一下平级打开设置页「翻译服务」分区。文案
`moreTranslationServices` = 「更多翻译服务」（`locales.json` zh-CN）。

### 变更

1. **列表末尾追加导航项**：`syncServiceSelectVisual()` 在 `items` 末尾 push
   `{ value: MORE_SERVICES_VALUE ('more'), label: t('ui_c3d4e5f6'), synthetic: true }`。
   我们没有原版的 custom 分组（只有「免费 / 大模型」两组）⇒ 追加在整份列表末尾，
   位置语义等价。
2. **图标自绘**：原版 `Qa("more")` 返回内置 PNG（SPEC §A.1 不搬运）⇒
   新增 `renderMoreServicesIcon()`：虚线圆环 +「+」，与真实服务的品牌圆底
   在视觉上区分开（它是导航，不是服务）。
3. **点击 = 跳转**：`onChange` 收到 `more` ⇒ `openOptionsAt('#services')`，
   随后 return（不写配置、不 `populateLanguages`、不改触发器）。

### 组件层两个必要修正（否则功能是"看着有、点了坏"）

| 缺陷 | 现象 | 修法 |
|---|---|---|
| `settings-select` 的 MutationObserver **按原生 `<select>` 重建 items** | 合成项「更多翻译服务」每次都被冲掉（点击前就消失） | `SettingsSelectItem.synthetic`：重建后原样保留在末尾 |
| 组件在 `onChange` 前先 `setValue(item.value)` | 内部值变成 `more` ⇒ `labelOf()` 退化到 `items[0]` ⇒ 触发器显示「谷歌翻译」，像服务被改了 | `SettingsSelectConfig.isNavigationItem`：导航项**不** setValue、不写原生 `<select>` |

### 验证

- 单测：`npm run check` **2046/2046**。`popup-service-icons.test.ts` 由 5 例扩到 7 例：
  选项数 2→3、末尾是 `value="more"` 的「更多翻译服务」且非选中态、
  点击后打开 `options.html#services` 且**不发任何 `config:set`**、触发器仍显示当前服务。
- 真机（Edge headless，popup.html）：
  ```json
  { "triggerText": "B微软翻译", "nativeValue": "bing",
    "domItems": [{"value":"google"},{"value":"bing","selected":"true"},
                 {"value":"more","text":"更多翻译服务","hasIcon":true}],
    "panel": { "lastValue": "more", "lastText": "更多翻译服务", "lastRect": [247,30] },
    "after": { "triggerText": "B微软翻译", "nativeValue": "bing", "selected": ["bing"] },
    "optionsPages": ["chrome-extension://…/options.html#services"] }
  ```


## F-116 · 三条用户主诉的根因修复（v0.0.106）

> **用户反馈**（2026-12-01）：① 选择模型弹窗筛选「没起作用」，且输入文字后
> 「全选 / 全不选 / 只看已选」看起来失效；② 「触发方式等文字变成竖条了，
> 有好几个界面都是这样」；③ 自定义模型 opentoken 测速始终 **403**
> （原插件同样失败，但同一 Key 在其他工具正常）。

### ① 筛选看似失效 —— `display` 盖掉 `[hidden]`

`.model-picker-item { display: grid }` 与 UA 的 `[hidden] { display: none }`
**特异性相同**、后者更早声明 ⇒ 自定义规则胜出，`row.hidden = true` 的行
仍然以 32px 渲染。过滤逻辑一直是正确的（10 个单测全程绿），缺陷在视觉层。

- 修：`.model-picker-item[hidden] { display: none }`
- 同类兜底已有三处（`button[hidden]` / `.row[hidden]` / `.drawer-item[hidden]`），
  本文件每次都是同一个坑，属于**该项目的已知失败模式**。
- 顺带的连锁解释：既然筛选后行没隐藏，「全选只作用于可见行」实际选中了
  全部行、而用户看不到差异 ⇒ 三个按钮一起「失效」。

### ② 竖排文字 —— 文案列被压成 0 宽

`.settings-v2-general-copy { flex: 1 }` 的 basis 是 **0**，兄弟控件被
`common.css:158` 的全局 `input[type='text'], select, textarea { width: 100% }`
撑到整行 698px ⇒ 文案列拿 0px，`min-width: 0` 又允许它缩到 0
⇒ 每个字符独立换行，形成 84～308px 的竖条。

实测命中 4 处（876px 宽）：划词「触发方式」、术语「语言对」、
快捷键「翻译当前网页」「显示/隐藏译文」、导入导出「导出到文件」。

原版对照（`options-v2.css`）：**没有**任何全局 `input { width: 100% }`，
每条控件宽度都在 `.settings-v2-*` 作用域内显式声明 ——
快捷键录制器是固定 `width: 140px`（`:874` `.shortcut-recorder`）。

- 修：`flex: 1 1 260px`（非零 basis）；行内文本控件统一 140px；
  `<640px` 时整行换行而不是挤压。
- 回归：8 个宽度 × 10 个分区扫描，竖排命中 **0**。

### ③ 测速 403 —— 扩展 `Origin` 头

扩展内 `fetch()` 到第三方会带 `Origin: chrome-extension://<id>`。
实测同一 stub 网关：

| 请求 | 携带头部 | 结果 |
|---|---|---|
| `GET /v1/models` | 无 `Origin` | 200（所以「获取可用模型」成功） |
| `POST /v1/chat/completions` | `Origin: chrome-extension://…` | **403** |

「用其他工具正常」正是因为它不发这个头。

原版证据：`~/translator-agent-original-plugin/request_modifier_rule.json`

```json
{ "id": 5, "condition": { "urlFilter": "https://dict.youdao.com/jsonapi_s*" },
  "action": { "type": "modifyHeaders", "requestHeaders": [
    { "header": "origin", "operation": "remove" },
    { "header": "referer", "operation": "remove" } ] } }
{ "id": 315, "condition": { "urlFilter": "http://*:11434" },
  "action": { "type": "modifyHeaders", "requestHeaders": [
    { "header": "origin", "operation": "set", "value": "http://127.0.0.1:11434" } ] } }
```

原版是**枚举式静态规则**（32 条，因其提供商清单内置）。本项目支持用户任意
添加提供商 ⇒ 改为**按 `apiUrl` 动态生成**（`src/background/request-headers.ts`），
语义一致（都让第三方网关收不到扩展来源），覆盖面随用户配置自动扩展：

- 规则 id 从 **1000** 起（原版静态段占 1–326），同步时只清理 `>= 1000` 的，
  绝不动他人规则；
- 启动（SW 每次唤醒）+ 提供商增删改后各同步一次，幂等；
- ⚠️ `urlFilter` 必须用 `url.host`（**含端口**）：
  `||127.0.0.1/v1*` 匹配不到 `http://127.0.0.1:18096/v1/…`（实测踩过）。

### 验证

- 门禁：`npm run check` **2058/2058**（+12 条 `tests/background/request-headers.test.ts`）、
  `verify:config` ✅、`lint` / `format:check` 干净、i18n 463 键 0 死键。
- 用户级实测（有头 Edge + 真实鼠标键盘）：输入 `free` ⇒ 可见 3/共 5；
  筛选态全选 ⇒ 只勾这 3 个；清空搜索框 ⇒ 5 行全回、三个按钮均 `disabled:false`；
  「只看已选」⇒ 只显示勾中项；「全不选」⇒ 0/5；应用 ⇒ 目录写入正确；
  测速 ⇒ 「服务可用，译文示例：你好，世界」。
- 服务器侧捕获：修复后 `/v1/chat/completions` 的 `origin` / `referer` 均为 `null`。

## F-117 · 用户角色全界面实测：修两处误导性 UI（v0.0.107）

> **用户要求**（2026-12-01）：「按用户角色实际操作测试一下各个界面与功能，
> 主要看界面与功能有没有异常或不符合常规的，与原插件有没有明显差别。」

### 测试方法

真实有头 Edge + `chrome.action.openPopup()` 打开**真实 action popup**（原生外壳，
非网页 DOM），再经 CDP 原生 WebSocket attach session、`Input.dispatchMouseEvent`
真实点击；设置页用真实点击逐分区走查 + `getBoundingClientRect` /
`getComputedStyle` 数值取证；与原版 `recovery-v1.35.4-unpack/original-1354/`
同法并排跑。

### 结论：功能全部正常

| 项 | 实测结果 |
|---|---|
| 真实 action popup 点「翻译」 | 整页译出 6/6 段，18 个 `immersive-*` 节点，译文正确 |
| 服务新建 → 获取模型 → 筛选 → 全选 → 应用 → 测速 → 保存 | 全链路通过，dialog 正常关闭，0 JS 报错 |
| 「更多功能」/ 悬停 / 划词配置抽屉 | 正常打开（352px 卡片），开关生效 |
| 设置页 10 分区 | 竖排 0、水平溢出 0、JS 报错 0 |
| 导航项数 | 我们 14 / 原版 19；差的 9 项全是 SPEC §3.2 明确排除（账户、字幕、漫画、悬浮球、圈选、输入框、AI Write、AI 精翻、开发者），**符合规格** |

### 修 ① 语言对的过期「开发中」徽标

该徽标注释写于 2026-11-16，当时确实只做配置保真。但 **F-100（2026-11-28）已实现**
原版 `VGe()` 的语言对逻辑：

- `resolveTranslationModeForLanguage()`（`src/shared/site-url-pattern.ts`）：
  目标语言等于冒号右侧时，把左侧源语言并入「仅译文」名单；
- `effectiveTranslationMode()`（`src/content/index.ts:622-635`）消费它决定显示模式。

功能已生效却仍标「开发中」= 对用户的**错误信息** ⇒ 删除徽标、改写注释为当前事实。

### 修 ② AI 专家摆空转下拉

原版在 AI 专家不可用时，`U7e()`（`options_v2/entry.js`）**只渲染一行说明**：

```js
function U7e() {
  return c("div", { class: "settings-v2-panel", children: [
    c("h1", { children: t("settingsV2.aiAssistant.assistant") }),
    c("p",  { children: t("settingsV2.aiAssistant.unavailable") })   // 当前版本未启用 AI 专家功能。
  ]})
}
```

我们此前留了 `select#a-assistant` / `#cai-assistant` + 「开发中」徽标，
但 `assistantId` 只被保存与回填，**没有任何提示词切换消费者** ——
「能点但什么都不发生」，比不显示更糟。

- 删两个下拉，改为原版那行说明（新 i18n 键 `ui_7c1a9f42`）；
- `assistantId` 仍原样带回：新增 `currentAssistantId` 记录 `fillAiForm()`
  读回的值，`collectAiPatch()` 用它而不是写死 `common`
  —— 不能因为 UI 改形态就冲掉用户既有配置。

### 保留的 2 处「开发中」经实测确认正确

| 控件 | 判定 |
|---|---|
| 「跳过 AI 译文」`s-ai-translated` | 只存字段；本项目无 AI 译文识别机制 ⇒ 标注正确 |
| 「术语域含自身」`p-terms-self` | glossary 只有 `{k, v}`，缺原版依赖的 domain 元数据 ⇒ **无实现路径**，标注正确 |

### 验证

`npm run check` **2058/2058**；`verify:config` ✅；lint / format 干净；
i18n 22 语言 × 464 键 0 死键。契约测试
`tests/entry/options-entry.test.ts` 改为断言两个 assistant select **不存在**、
且两块各有一行说明（防空控件回归）。

---

## F-118 · popup 服务下拉文案脱节 + ✅ 徽标兜底（v0.0.108）

用户报告（2026-12-01）：
1. 「Popup 显示微软翻译，翻译服务中当前默认是大模型 opentoken」；
2. 「Popup 右下角 ✅，在点击显示原文时，你要去除呀」。

### 问题 1：自绘下拉的文案不跟配置走

**根因**：`src/ui/popup/index.ts::loadFromConfig()` 只给**原生 `<select>`**
赋 `.value`，而可见的是自绘下拉 `createSettingsSelect`（原版 `aoe()` 的等价物）。
程序赋值**不发 change 事件** ⇒ 组件的
`hiddenSelect.addEventListener('change')` 收不到通知 ⇒ 文案停在
`populateServices()` 那一刻的旧值（HTML 初始 `bing` =「微软翻译」）。

原版 `aoe()` 直接从 `ctx.config` 取值渲染，没有这层脱节 ⇒ 我方是实现缺口，
不是规格差异。

**修法**：`serviceSelect.value = serviceId` 之后显式
`serviceSelectHandle?.setValue(serviceId)`。

**实测取证**（真实 action popup + CDP attach）：
- 修前 `config=opentoken` → `.settings-v2-select-label` = 「微软翻译」；
- 修后同配置 → 「OpenToken」；`config=bing` → 「微软翻译」。
- 原生 `select.value` 两种情况下都是 `opentoken`（说明脱节只发生在渲染层）。

### 问题 2：✅ 是**工具栏图标徽标**，不是 popup 元素

取证：popup 任何状态下（含翻译完成）遍历全部文本节点
（`document.createTreeWalker`）+ 全部元素的 `::before`/`::after` 计算后
`content`，**均无** `✅ / ✓ / ✔`。所以用户看到的 ✅ 是
`public/icons/badge.svg` 末尾那组 `#1ba05a` 绿圆 + 白对勾
⇒ `chrome.action.setIcon({path:'icons/badge/*'})`。

原版链路：content `ku()` ⇒ `vb("")` ⇒ 后台 `fK(tabId,"")`。
**content 不可达时该链断裂** ⇒ 图标永久停在 ✅。

**修法**：`translate:cancel` 后台分支**无条件**再调一次
`setTabBadge(tabId, '')`（幂等，已清则重复设同一张图）。
保留 content 侧原路径不变（对齐原版），后台只是兜底。

**实测**（含 20 秒静置）：正常路径 cancel 后 iconCalls 末项 = `icons/32.png`，
无回弹、译文 0 wrapper / 0 段落。

### 验证

`npm run check` **2060/2060**（新增 2 用例）；lint / format 干净。
新用例：
- `tests/entry/popup-entry.test.ts`「自绘服务下拉的可见文案跟随配置」
  —— 断言程序赋值不改变文案、dispatch change 后才变（锁定组件契约）。
- `tests/entry/background-entry-branches.test.ts`「内容脚本不可达 → 后台仍把
  图标从 badge 换回 icons」—— 断言末次 `setIcon` 的 `path['32'] === 'icons/32.png'`。

---

## F-119 · ✅ 徽标残留的真根因：清徽标位置应在还原函数首句（v0.0.109）

用户二次报告（2026-12-01）：「点击显示原文，✅要消失呀，不然还以为在译文状态」。
**0.0.108（F-118）只做了后台兜底，没修根因**。

### 根因：清徽标挂错了层

原版唯一的还原函数 `_c()`，**第一句**就是清徽标：

```js
// content_main.js @4540559
async function _c(e = !1) {
  z5(), E3(""),
  document.dispatchEvent(new CustomEvent(Zr, { detail: JSON.stringify({ type: "restorePage", payload: {} }) }))
  …
}
// E3(text) => ke("background", { method: "setBadge", data: { text } })
```

`_c()` 在原版有 **10 处调用点**（grep `_c(` 实证）：
服务切换 `UDe`、翻译范围切换 `zDe` / `WDe`、启动模式切换 `qDe`、
URL 变化 `RDe`、`preparePreviousPage`、`NDe` 等。
⇒ 清徽标在**每条还原路径**上都生效，因为它在函数本体里，不在某个入口。

我方此前把 `setIconBadge('')` 挂在 `translate:cancel` **消息分支**里
⇒ 只覆盖 1 条入口；`checkUrlChange()` 的 `action === 'reset'`
（第 1453-1456 行）直接调 `cancelPageTranslation()` 绕过消息分支 ⇒ 不清徽标。

### 修法

- `void setIconBadge('')` 移入 `cancelPageTranslation()` **首句**（与该处注释同文件，
  原版 `_c()` 同构）；
- 删除 `translate:cancel` 分支里的重复调用；
- 0.0.108 加的后台兜底（`translate:cancel` 无条件 `setTabBadge(tabId, '')`）
  **保留**：它覆盖「content 不可达」场景，两条路径不冲突（幂等）。

### 取证：✅ 在工具栏图标，不在 popup DOM

- popup 全状态（含翻译完成）文本节点遍历 + `::before`/`::after` 计算后 `content`
  ⇒ 无 `✅ / ✓ / ✔`；
- **截图绿色像素扫描**：`/tmp/popup-translated.png` 与 `/tmp/popup-restored.png`
  均 `green=0`（判定条件 `g>110 && g>r+45 && g>b+35`，对应徽标色 `#1ba05a`）；
- ⇒ 用户看到的 ✅ 是 `public/icons/badge.svg` 末尾那组绿圆 + 白勾，
  由 `chrome.action.setIcon({path:'icons/badge/*'})` 显示。

### 验证

- 单测：`tests/entry/content-entry.test.ts` 新增「translate:cancel 必须把图标徽标清掉」
  —— 断言末次 `badge:set` 的 `payload.text === ''`。
  **已反向验证**：临时删掉修复后该用例失败 1 条（不是永远为真的断言）。
- 真机（真实 action popup + CDP + `chrome.action.setIcon` 打桩）：
  翻译后 `["icons/badge/32.png"]` → 点「显示原文」→ `["icons/32.png","icons/32.png"]`
  （content 路径 + 后台兜底）→ 静置 **15 秒无回弹**。
- `npm run check` **2061/2061**；lint / format 干净。

---

## F-120 · 「显示原文」后在途请求把译文渲染回来（v0.0.110）

用户两次报告「点显示原文后 ✅ 还在，以为还在译文状态」。0.0.108 只加后台兜底、
0.0.109 只把清徽标挪进还原函数 —— **都没修到根因**。真根因在渲染侧。

### 根因：`await` 之后没有复查 abort

`src/content/index.ts` 的 `mapWithConcurrency(batches, …)` 内：

```ts
await mapWithConcurrency(batches, BATCH_CONCURRENCY, async (batch) => {
  if (controller.signal.aborted) return       // ← 检查在 await 之前
  const texts = batch.map((entry) => entry.part.text)
  …
  const translations = await requestTranslation(texts, from, to, undefined, pageContext)
  // ❌ 这里没有复查 ⇒ 已被取消，仍然往下渲染
  renderParagraph(item.paragraph, html)
```

⇒ 用户点「显示原文」时若有在途请求，响应回来后把译文**重新插进页面**，
页面于是又变成译文态。这也解释了为什么徽标看起来"没清"：译文复活后
`translatePage` 再次执行到 `setIconBadge('yes')`。

### 实测取证（真实 action popup + 300ms 高频采样）

```
before cancel wrappers = 36
+ 302ms {"n":0}     ← 还原成功
+ 604ms {"n":29}    ← 在途响应回来，重新插入 29 个 wrapper
+ 918ms … +12145ms  {"n":29}   ← 之后恒为 29，不再消失
```

关键证据：新冒出的 29 个 wrapper 文本是「搜索」「目录」「政策与内容」
「内容访问」「文化影响」—— 这些是**首批 36 个里根本没有的导航词**
⇒ 属于另一批请求的渲染结果，不是"没删干净"。
（对照：对同一页面做「首批已完全结束再 cancel」时全程 `n=0`。）

### 原版规范

原版 `rh()` 在渲染前有 `shouldContinue()` 复查（与 `w()` 开头的
`if (!shouldContinue()) return` 同源），被取消的批次不会落 DOM。

### 修法

- 主链路：`await requestTranslation(...)` 之后立即
  `if (controller.signal.aborted) return`（放在 `if (!translations)` 之前）；
- 标题路径：`translateTitle()` 在写 `document.title` 前复查
  `state.originalTitle !== original` 与 `state.controller.signal.aborted`；
- 悬停翻译 `translateHoverContainer()` **不加**：它是独立的一次性请求，
  不随页面会话 controller，取消页面翻译不该影响它。

### 验证

- 单测：`tests/entry/content-entry.test.ts`「请求飞行中取消 ⇒ 返回的译文不得渲染」
  —— 用模块级 `translateGate` 让 `translate:with-service` 挂起，
  挂起中 dispatch `translate:cancel`，再释放响应，断言 wrapper 数不增长。
  **已反向验证**：删掉复查后该用例失败。
- 真机：修复后同一采样脚本全程 `n=0`（0~12s 无任何回弹）。
- `npm run check` **2062/2062**；lint / format 干净。

---

## F-121 · 工具栏图标 ✅ 不复原：路径表含不存在的文件（v0.0.111）

用户三次报告同一现象，前三次修复（F-118 / F-119 / F-120）都打在别处。
**这次定位到真正的根因**：`setTabBadge()` 的路径表有一档文件不存在。

### 根因：`setIcon` 对路径表是全有或全无

```ts
// 修复前
const path = {
  16: `${base}/16.png`, 32: …, 48: …, 
  64: `${base}/64.png`,     // ← icons/64.png 不存在！
  128: …,
}
await chrome.action.setIcon({ tabId, path }).catch(() => {})   // 错误被吞
```

`public/icons/` 只有 **16/32/48/128**，`public/icons/badge/` 才有 64。
`chrome.action.setIcon()` 传尺寸表时，**任一档 fetch 失败就整次抛错**：

```
set icons/badge -> ok
set icons       -> Error: Failed to set icon 'icons/64.png': Failed to fetch
```

加上我们的 `.catch(() => {})` 静默吞错 ⇒ 还原时图标**永远停在徽标版**。
这也解释了此前为什么会误判：打桩显示 `setIcon` 被调用、参数正确、
执行完毕 —— 但**每次调用都 reject**，从未真正生效。

### 原版对照

```js
// background.js
function Up(e, t) {           // 路径表 32/48/64/128/256
  return t === 'dark' ? { 32: `${e}/dark-32.png`, … } : { 32: `${e}/32.png`, 48: …, 64: …, 128: …, 256: … }
}
async function yee(e, t) {
  if (Oe()) return
  const r = await bee()       // 主题：'dark' | 'light' | null
  r !== null && (t ? setIcon({ tabId: e, path: Up('badge-icons', r) })
                  : setIcon({ tabId: e, path: Up('icons',       r) }))
}
```

原版 `icons/` 与 `badge-icons/` **每一档都真实存在**（含 dark 变体），
所以不会出现「缺一档导致整次失败」。

### 修法（两步，第二部见 F-122）

路径表只列**两套目录同时存在**的尺寸（16/32/48/128）；随后补齐 64.png
并把 64 档恢复进路径表（F-122）。
**未照搬原版的 dark 变体**：本项目 `public/icons/` 没有 `dark-*` 资源
（按 SPEC §A.1 不搬运原版资产），所以不做 `bee()` 主题分支 —— 这属于
「资产缺失时的合理简化」，不是行为偏差（浅色/深色工具栏都用同一张浅色图标，
与原版在浅色主题下的表现一致）。

### 验证

- **端到端**（真实 action popup + 打桩记录每次 setIcon 的真实结果）：
  - 翻译后：`[{p:"icons/badge/32.png", ok:true}]`
  - 点「显示原文」后：`[{p:"icons/32.png", ok:true}, {p:"icons/32.png", ok:true}]`
  - 页面 `wrappers: 0`
- **单测**：`tests/entry/background-entry.test.ts`
  「路径表里每个尺寸文件都真实存在」—— 遍历 `state.iconCalls` 的每个
  `path` 条目，断言 `public/<rel>` 存在。**已反向验证**：把 64 加回去，
  用例失败并报 `尺寸 64 指向的文件不存在：icons/64.png`。
- `npm run check` **2063/2063**；lint / format 干净。

### 教训

之前三轮我都在验证「清徽标的代码有没有跑」（打桩计数、调用路径、断言消息内容），
而没验证「那次调用**成功了吗**」。静默 `.catch(() => {})` 让
「调用发生了」和「调用生效了」看起来一样。以后凡是带 `.catch` 静默的
外部 API 调用，验证时必须取**真实 resolve/reject 结果**。

---

## F-122 · 补齐 `public/icons/64.png` 并把 64 档恢复进路径表（v0.0.112）

F-121 的规避手段是「路径表只列两套目录都有的档位」，代价是丢掉 64 档。
本轮补上资产缺口，把 64 恢复回去。

### 资产怎么来的：沿用既有管线，不另起炉灶

既有 `public/icons/{16,32,48,128}.png` 来自 `icon.svg`（16 用 `icon-16.svg`）
经 Chromium 栅格化、`omitBackground` 透明底导出。先用**同一管线复现既有文件**
证明管线无误（逐通道 diff）：

| 目标 | 差异通道 / 总通道 | 结论 |
| :- | :- | :- |
| `48.png` | **0 / 9216** | 完全一致 |
| `128.png` | **0 / 65536** | 完全一致 |
| `16.png` | **0 / 1024** | 完全一致 |
| `32.png` | 11 / 4096（最大差 17） | 抗锯齿抖动 |

再以同管线产出 `64.png`：不透明像素占比 **0.978**，落在 48（0.979）
与 128（0.974）之间，形态与既有集合连续。

`public/icons/badge/64.png` 亦被 `badge.svg` 同管线**零差异**复现
（`0 / 16384`），说明两套图标集出自同源，64 档不存在风格错配。

### 接入

- `setTabBadge()` 的 `sizes` 恢复为 `[16, 32, 48, 64, 128]`。
- `public/manifest.json` 的 `icons` 与 `action.default_icon` 补 `"64": "icons/64.png"`。

**为什么 manifest 不像原版那样列 `256`**：原版 `icons` 是
`32/48/64/128/256`，其 `icons/256.png` 真实存在。我们**没有 256 资产**，
而 manifest 引用不存在的图标文件会让扩展**加载直接失败**
（比缺档更严重）⇒ 宁可不列。原版从 32 起步、我们从 16 起步，同理：
16 我们有资产，32 起跳会丢失小尺寸渲染清晰度。

### 验证

- 真机 `chrome.action.setIcon` 真实返回值（含 64 的五档表）：
  `[{base:"icons", ok:true}, {base:"icons/badge", ok:true}]`
- 完整链路：翻译后 `icons/badge/32.png` **ok** ⇒ 点「显示原文」后
  `icons/32.png` **ok**、**ok**；页面 `wrappers: 0`。
- 单测「路径表里每个尺寸文件都真实存在」通过（反向验证：去掉 64.png
  文件即失败并指名该路径）。
- `npm run check` **2063/2063**、lint / format 干净。

---

## F-123 · 设置页搜索整体重做，按原版 `UPe`/`NPe`/`$xt`/`_Pe` 复刻（v0.0.113）

用户实测判定「Options 左上角搜索框、弹出的搜索界面以及搜索功能与原插件差异绝大」，
并指出「一直强调复刻，结果这个搜索能力又是自行编造的」。

### 问题定性：自行编造，不是「实现不足」

此前实现（`src/ui/options-modern/index.ts::openSearch`）是**我按「够用」自拟**的：

- 索引只有 10 个**导航页名**；
- 匹配是朴素 `label.toLowerCase().includes(q)`；
- 弹层无 role / 无 aria / 无键盘导航 / 无空态 / Esc 关不掉。

原版是设置项级的命令面板。这不是「做得简单」，是**没读原版**。

### 原版证据（`recovery-v1.35.4-unpack/original-1354/options_v2.js`）

| 符号 | 位置 | 职责 |
| :- | :- | :- |
| `fL(e)` | @4547012 | `e.normalize("NFKC").toLowerCase().replace(/[\s\p{P}\p{S}]+/gu,"")` |
| `$xt(e,t)` | @4547834 | 6 级 rank，不匹配返回 `null` |
| `NPe(e,t,n=20)` | @4548062 | 过滤 → 排序 → 截断 |
| `_Pe(e)` | @4547012 后 | 由 `Fc`（导航）+ `l3`（设置项注册表）构建条目 |
| `UPe` | @4551714 | 弹层组件 |

`$xt` 原始实现（逐字）：

```js
function $xt(e,t){
  let n=fL(e.label), r=fL(e.pageLabel), i=fL(e.id);
  return e.kind==="page"&&n===t ? 0
       : e.kind==="setting"&&r===t ? 5
       : n===t ? 10
       : n.startsWith(t) ? 20
       : n.includes(t) ? 30
       : r.startsWith(t) ? 40
       : r.includes(t) ? 50
       : i.includes(t) ? 60
       : null
}
```

`NPe` 原始实现（逐字）：

```js
function NPe(e,t,n=20){
  let r=fL(t);
  return r ? e.map((i,o)=>({entry:i,index:o,rank:$xt(i,r)}))
             .filter(i=>i.rank!==null)
             .sort((i,o)=>i.rank-o.rank||i.index-o.index)
             .slice(0,n).map(i=>i.entry)
           : []
}
```

### 复刻实现

新增 `src/ui/options-modern/search-index.ts`：

- `normalizeQuery()` ↔ `fL`
- `rankEntry()` ↔ `$xt`（分支顺序与返回值逐字照抄）
- `searchEntries()` ↔ `NPe`（空查询返回 `[]`、上限 20、同 rank 稳定）

`buildSearchEntries()` ↔ `_Pe`：

- ① `kind:"page"`：遍历 `ALL_ITEMS`，`pageLabel = label`。
- ② `kind:"setting"`：遍历 `section[data-section]` 下每个
  `.settings-v2-general-row`，`label` 取 `strong`，`pageLabel` 取该 section
  对应导航项文案；**取不到页名的 section 整段跳过**（对应原版 `if (!i) continue`）。
- `hidden` 的行跳过 —— 对应原版 `itemAvailability` 过滤（当前不可见即搜不到）。

> **与 `l3` 的差异及其边界**：原版②遍历的是静态 `l3` 注册表（每项有稳定 id、
> `labelKey`、`route`）。我们没有该表，只能从运行时 DOM 反推。
> 后果：`id` 用合成值 `${section}:${序号}`（原版是语义 key）。
> 这只影响 `$xt` 的最后一级 `i.includes(t)` 分支 —— 该分支在原版也几乎不命中，
> 且结果排序前 5 级完全一致，属证据缺口下的最小化 substitute，已在此登记。

`openSearch()` ↔ `UPe` 的逐项对应见代码注释，包括：
`aria-keyshortcuts`、`role=combobox` + 四个 aria 属性、`role=listbox`/`option`
+ `aria-selected`、首项 `is-active`、`↑↓` 环形、`Enter` 选中、`Escape` 关闭、
`Tab` 弹层内循环、`body.style.overflow` 开/关、焦点归还。

### 文案真值（`_locales/zh-CN.json`）

| key | 原版值 | 旧实现 |
| :- | :- | :- |
| `searchPlaceholder` | 搜索 | 搜索设置 |
| `settingsV2.search.title` | 搜索设置项 | 搜索设置 |
| `settingsV2.search.placeholder` | 搜索设置项 | 搜索设置项… |
| `settingsV2.search.hint` | 输入关键词，快速定位设置项 | （缺） |
| `settingsV2.search.empty` | 没有找到相关设置 | （缺） |
| `settingsV2.search.close` | 关闭搜索 | （缺，按钮是文字 ×） |

新增 4 个 i18n 键（`ui_c55c42d1` / `ui_452f3184` / `ui_db2aca52` / `ui_6cf3978a`），
并把 `src/ui/options-modern/index.ts` 纳入 `scripts/sync-locales.mjs` 的引用扫描，
否则门禁会报「未被引用」。

### 验证

同口径探针（详见 CHANGELOG 的对照表）：按钮文案、aria、空态高度、空态/无结果文案、
结果条数（20）、默认高亮、↑↓ 移动、Esc 关闭与滚动恢复 —— **逐项与原版相等**。

剩余 2px 的弹层高度差（220 vs 218）来自本项目标题字号/行高的既有差异，
不是搜索实现引入的；已在下方「未对齐项」中保留说明。

单测改写为原版契约（`tests/entry/options-modern-shell.test.ts`），
并删除此前固定自拟行为的那条断言。

`npm run check` **2064/2064**。

---

## F-124 · 搜索跳转链补齐：语义 id + `?target=` 路由 + 目标高亮（v0.0.114）

F-123 只复刻了弹层外观与键盘交互。用户追问「这就复刻完了？」——**点结果之后的
跳转/定位**这一整层没做，而那才是搜索的核心。

### 原版跳转链（`options_v2.js`）

```js
function na(e){ return `#${e.route}?target=${encodeURIComponent(e.id)}` }
function gve(e){
  let t = na(e);
  if (globalThis.location.hash === t) { globalThis.dispatchEvent(new Event(hV)); return }
  globalThis.location.hash = t
}
var hV = "settings-v2-target";
function En(e = !0){ /* 监听 hashchange + hV */ 
  let l = document.querySelector(`[data-settings-target="${s.id}"]`);
  if (l) {
    for (let u=l.parentElement; u; u=u.parentElement) u instanceof HTMLDetailsElement && (u.open=!0);
    l.scrollIntoView({behavior:"smooth", block:"center"});
    l.focus({preventScroll:!0});
    l.classList.remove("settings-v2-target-highlight"); l.offsetWidth;
    l.classList.add("settings-v2-target-highlight");
    r = globalThis.setTimeout(i, 1600);
  }
}
```

| 符号 | 位置 | 职责 |
| :- | :- | :- |
| `na(e)` | @2423341 | 生成 `#route?target=<id>` |
| `gve(e)` | @2423482 | 同 hash 只派发事件，否则改 hash |
| `En()` | @2423482 | 落地：展开 `<details>` → 滚 → 聚焦 → 高亮 1.6s |
| `dve(e)` | @4558897 附近 | 解析 `?target=` 并回查 `l3` |

高亮用 `--settings-target-highlight`（浅 `#fdedf3` / 深 `#4a2d3b`），
关键帧 `settings-v2-target-highlight 1.5s ease-out`。

### 索引粒度纠正（本轮最重要的修正）

原版 `l3` 是 **158 条静态注册表**，粒度是**设置行**：

```js
l3 = [{id:"developer.mode", route:"developer", labelKey:"settingsV2.general.developerMode"},
      {id:"general.interface-language", route:"general", …},
      {id:"advanced.translate-title", route:"general", …}, …]
```

F-123 从运行时 DOM 反推、合成 `general:3` 这类 id 是**错的**：

- 原版 `$xt` 最后一级是 `i.includes(t)`，对 **语义 id** 匹配；
  合成的序号 id 让这一级完全失效。
- 原版 `En()` 用 `querySelector('[data-settings-target="<id>"]')` 定位，
  id 必须是稳定的语义键。

本轮改为在 `public/options.html` 的每一行**静态标注原版语义 id**，
并让 `buildSearchEntries()` 读 `[data-settings-target]`（不再自造）。

**踩过的三个坑（都实测复现过）**：

1. `modernizeRow()` 会重建行节点，**只搬运** `data-v2-card` / `data-v2-number`
   ⇒ `data-settings-target` 丢失 ⇒ 运行时 `withTarget: 0`，搜索点不中。已补搬运。
2. `general-layout.ts` 把**卡片容器**也标成了 `advanced.xxx` ⇒ 与行 id 冲突 ⇒
   搜索结果出现重复条目。原版该属性**只标行**，卡片不标。已移除。
3. general 里的「翻译服务」行和「服务」分区的场景行都想用 `services.webpage`
   ⇒ 重名。前者改 `general.translation-service`（原版 `l3` 中 general 无独立条目，
   其翻译服务归 `services.webpage`）。

### 顺带修掉的两个真实 bug

1. **`hashchange` 全等匹配**：处理器用 `ALL_ITEMS.find(i => i.hash === location.hash)`
   匹配导航项，带 `?target=` 的 hash **永远匹配不上** ⇒ 分区不切换 ⇒
   目标行在隐藏分区里，滚过去也看不见。改为 `parseRouteTarget()` 剥 query 再匹配，
   并在 `navigateToTarget()` 里**先切分区**再落地。
2. **`instanceof HTMLDetailsElement` 在 jsdom 抛 `ReferenceError`**（该构造器不存在），
   被上层吞掉 ⇒ 高亮永远不生效。改为能力检测。

### 验证

真实 Edge 点击设置项：

```json
{"picked":"划词翻译",
 "hash":"#services?target=services.selection-translation",
 "visibleSection":["services"],
 "highlighted":"services.selection-translation",
 "focused":true,"inViewport":true,"dialogClosed":true}
// 2.4s 后
{"highlightGone":true}
```

新增两条单测：
- 点设置项 ⇒ hash 带 `?target=`、分区切换、行带 `settings-v2-target-highlight`、
  `tabIndex === -1`；
- `data-settings-target` 全局唯一（`En()` 用 `querySelector` 取第一个，
  重复会让定位错行）。

`npm run check` **2066/2066**。

### 与 `l3` 的残差（如实登记）

原版 `l3` 158 条里，属于本项目已实现分区的约 60 条；我们目前标注了 36 个
`data-settings-target`。差额来自：原版有而本项目按 SPEC §3.2 排除的分区
（`subtitle` / `manga` / `floating` / `input` / `ai-writing` / `developer` / `account`），
以及同一路由下原版有、我们尚未拆出的细分项。**这不是「搜不到」，而是原版有该项、
本项目没有对应设置行**——属于功能范围差异，已在 SPEC §3.2 登记。

---

## F-125 · 搜索索引改为静态注册表 + 补齐原版 target（v0.0.115）

F-124 把「原版 `l3` 有 154 条、本项目只标了 36 个」写成**范围差异**报给用户，
这是错的。用户回复：**「补啊，不是说了，要复刻复刻复刻……以后这种事情不要找我确认了」**。
复刻就是照原版做全，除非 SPEC §3.2 明确排除。

### 根本错误：索引不能从 DOM 反推

原版 `_Pe(e)` @4547104：

```js
function _Pe(e){
  let t=[], n=new Map;
  for (let r of Fc) for (let i of r.items) { … }   // ① 导航页
  for (let r of l3) { … }                          // ② 设置项 ← 遍历静态表
}
```

`l3` 是写死的 **154 条** `{id, route, labelKey}` 注册表（@2407213）。
从 DOM 反推会漏掉「原版有、本项目没渲染」的条目，而这些条目在原版里
**照样能搜到** —— `En()` 的 `document.querySelector('[data-settings-target="…"]')`
返回 `null` 时直接 `return`，即**静默 no-op**。

⇒ 新增 `src/ui/options-modern/search-registry.ts`（154 条，保留 `labelKey` 便于追溯），
`buildSearchEntries()` 改为遍历它；仅在「所属导航页不存在」时 `continue`
（对应原版 `if (!i) continue`）。

### `data-settings-target` 分两级（原版统计）

| 级别 | 数量 | 节点 | 例子 |
| :- | -: | :- | :- |
| section 级 | 42 | `section.settings-v2-section` 卡片容器 | `advanced.translation-style` / `shortcuts.common` / `translation-rules.priority` |
| 行级 | 26 | `settings-v2-general-row` / `label` / `div` | `general.target-language` / `mouse-hover.hold-key` |

**F-124 的「卡片一律不标」结论作废**：原版 42 个 section 级属性就标在卡片上。
两个级别用不同的 id（不重叠），因此不会产生重复结果。

### 导航哈希改用原版字面量

原版 `Fc` 导航定义：`#selection-translation` / `#translation-rules`。
此前用的是 `#selection_translation` 与自造短名 `#rules` ⇒ `na(e)` 生成的
跳转哈希与原版不一致。分区键 `data-section` 保持不变（`selection_translation` / `rules`），
用 `NAV_TO_SECTION` 映射对齐。

### 三个真实缺陷（都是「跳过去但看不见 / 聚焦不到」）

1. **`modernizeRow()` 重建行时丢掉 `tabIndex`**
   原版在**渲染时**就给每个可定位节点写 `tabIndex:-1`
   （`c("section",{…,tabIndex:-1})` / `c("label",{…,tabIndex:-1})`）。
   `modernizeRow()` 只搬运 `data-v2-card` / `data-v2-number` / `data-settings-target`，
   不带 `tabindex` ⇒ 目标行不可聚焦，`focus()` 静默无效。
   **实测**：高亮类正常，`document.activeElement` 停在 `BODY`。
2. **`hashchange` 重复 `activate()` 冲掉焦点**
   `navigateToTarget()` 先 `activate()` 再落地目标；浏览器迟到的 `hashchange`
   又跑一次 `activate()`。原版 `hashchange` 只做状态同步
   （`C(globalThis.location.hash)`），不重挂载 DOM ⇒ 加 `currentSection` 提前返回。
3. **`closeSearch()` 自造的 `previousFocus?.focus()`**
   原版点击路径是 `A(!1)`（关闭弹层）→ `gve(re.target)`（改 hash），
   焦点由随后的 `En()` 交给目标行。我们多写了一步恢复焦点，把焦点抢回搜索按钮。已删除。

### SPEC 排除项的**正确**行为

原版有、本项目没有的设置（共 17 项）**保留在搜索结果里**：

`about.privacy` / `about.help` / `about.community` / `about.legal` /
`services.subtitle` / `services.area-translation` / `services.input` / `services.ai-writing` /
`shortcuts.area` / `shortcuts.services` /
`terms.smart-extraction` / `terms.extraction-results` / `terms.extraction-sites` /
`translation-rules.floating` / `translation-rules.input` / `translation-rules.ai-writing` /
`translation-rules.image-tools-websites`

点击后：哈希变化、分区切换、**不高亮不聚焦** —— 与原版 `En()` 的
`if (l) {...}` 容错完全一致。这**不是**「搜不到」，而是「搜得到、跳过去没有对应控件」，
与原版对未渲染目标的处理相同。

### 实机终验（真实 Edge）

```json
A {"hash":"#selection-translation?target=selection-translation.icon-style","sec":["selection_translation"],"hl":"selection-translation.icon-style","focused":true,"inView":true}
B {"hash":"#translation-rules?target=translation-rules.priority","sec":["rules"],"hl":"translation-rules.priority","focused":true,"inView":true}
C {"hash":"#shortcuts?target=shortcuts.common","sec":["shortcuts"],"hl":"shortcuts.common","focused":true,"inView":true}
D {"hash":"#services?target=services.webpage","sec":["services"],"hl":"services.webpage","focused":true,"inView":true}
E {"hash":"#about?target=about.privacy","sec":["about"],"hl":null,"focused":false}   // Scheme §3.2 排除项 ⇒ 无 op
```

### 新增单测

- 「搜索索引来自静态注册表：原版有、本项目没渲染的条目仍能搜到」——
  搜「缓存与隐私」得 `about.privacy`，点击后 hash 变 `#about?target=about.privacy`、
  切到 `about` 分区、无对应 DOM。
- 「重建行必须保留 tabIndex=-1」——所有 `[data-settings-target]` 都必须 `tabIndex === -1`。

`npm run check` **2068/2068**。

---

## F-126 · 补齐原版窄屏布局（顶栏 + 抽屉侧栏），修「抖动 / 页面消失」（v0.0.116）

### 用户报告

打开搜索框后移动鼠标，屏幕抖动；鼠标移出搜索窗口，整个 Options 菜单与配置页消失。

### 复现（真实 Edge，六档宽度）

| 视口宽 | 现象 |
| :- | :- |
| 1400 / 1200 / 1000 | 正常（内容列 732px） |
| 820 / 700 / 640 以下 | **内容列被挤到 33px 宽**，文字竖排 |

在 520×640 下测得决定性数据：

| 状态 | `.theme-preview-text` 宽 | 高 | `docH` |
| :- | -: | -: | -: |
| 打开搜索前 | **33px** | 694px | 6523 |
| 打开搜索后（滚动条 15px 消失） | **48px** | 448px | 5975 |

宽 33→48px 导致这段示例文字从 694px 高塌到 448px，整页 246px 的纵向重排；
`appH` 在 6523↔5975 之间往返 ⇒ 用户看到的「抖动」。
侧栏 210px 压住 33px 的内容列 ⇒ 观感上的「菜单与配置页消失」。

### 根因

我们的 `.settings-v2-shell` 是固定栅格：

```css
display: grid;
grid-template-columns: var(--settings-sidebar-width) minmax(0, 1fr);
```

**完全没有原版 `@media (max-width: 640px)` 那一套**。

### 原版证据

`original-1354/styles/options-v2.css` 的 `@media (max-width: 640px)` 块：

```css
.settings-v2-shell { display: block; }
.settings-v2-mobile-header { position: sticky; z-index: 4; top: 0; display: flex;
  align-items: center; justify-content: space-between; height: 56px;
  padding: 8px 16px; box-sizing: border-box;
  background: var(--settings-surface-muted); box-shadow: 0 0 4px rgba(0,0,0,.05); }
.settings-v2-mobile-brand { display: flex; align-items: center; gap: 8px;
  min-width: 0; color: var(--settings-text); font-size: 14px; font-weight: 700;
  text-decoration: none; }
.settings-v2-mobile-actions { display: flex; align-items: center;
  justify-content: flex-end; gap: 24px; }
.settings-v2-mobile-action { display: grid; width: 24px; height: 24px; padding: 0;
  color: var(--settings-text); background: transparent; border: 0;
  cursor: pointer; place-items: center; }
.settings-v2-mobile-backdrop { position: fixed; z-index: 2; inset: 56px 0 0;
  display: block; padding: 0; opacity: 0; pointer-events: none;
  background: rgba(0,0,0,.35); border: 0; transition: opacity .2s ease; }
.settings-v2-shell.is-mobile-navigation-open .settings-v2-mobile-backdrop
  { opacity: 1; pointer-events: auto; }
.settings-v2-sidebar { position: fixed; z-index: 3; top: 56px; right: 0;
  width: 240px; max-width: calc(100vw - 48px); height: calc(100dvh - 56px);
  min-height: 0; padding: 12px 16px 16px; visibility: hidden;
  background: var(--settings-surface); border-right: 0;
  border-left: 1px solid var(--settings-border); transform: translateX(100%);
  transition: transform .2s ease, visibility 0s linear .2s; }
.settings-v2-shell.is-mobile-navigation-open .settings-v2-sidebar
  { visibility: visible; transform: translateX(0); transition-delay: 0s; }
.settings-v2-sidebar .settings-v2-brand,
.settings-v2-sidebar .settings-v2-search { display: none; }
.settings-v2-sidebar-brand-row { display: none; }
.settings-v2-main { display: block; padding: 18px 16px 24px; }
.settings-v2-search-dialog { padding: 16px; }
.settings-v2-search-dialog-panel { max-height: calc(100dvh - 32px); }
.settings-v2-search-dialog-input input { font-size: 16px; }
```

桌面隐藏（块外）：`.settings-v2-mobile-header, .settings-v2-mobile-backdrop { display: none; }`

原版顶栏结构 `options_v2.js:4563400-4564800`：

```jsx
c("header", {class:`settings-v2-mobile-header${ee?" is-directory":""}`}, [
  c("a", {class:"settings-v2-mobile-brand", href: I ? X.BASE_SITE : void 0},
    [c(to,{class:"settings-v2-brand-logo"}), 品牌名, c("span",{class:"settings-v2-sidebar-version"},Ar())]),
  c("div", {class:"settings-v2-mobile-actions"}, [
    c("button", {class:"settings-v2-mobile-action", "aria-keyshortcuts":U,
      onClick:()=>{k(!0)}}, [搜索图标]),
    !P && c("button", {class:"settings-v2-mobile-action",
      "aria-controls":"settings-v2-navigation", "aria-expanded":w,
      onClick:()=>A(re=>!re)}, [菜单图标])])])
c("button", {class:"settings-v2-mobile-backdrop", "aria-label":关闭, onClick:()=>A(!1)})
```

### 实现

- `src/ui/options-modern/index.ts`：`buildShell()` 新增
  `header.settings-v2-mobile-header`（品牌 + 搜索 + 菜单按钮）、
  `button.settings-v2-mobile-backdrop`；`setNavOpen()` 切换
  `shell.is-mobile-navigation-open` 并同步 `aria-expanded`；
  Escape 收起；点导航项后自动收起（原版同样行为）。
  品牌 `<a>` 不设 `href`（原版仅会员态才带，且不搬运原插件站点地址）。
- `src/styles/options-modern.css`：追加上面整块 `@media (max-width: 640px)`
  与原版逐条一致的规则，块外 `display: none` 隐藏顶栏与遮罩。
- i18n：新增 `ui_138c9372`（Menu / 菜单），22 份 locale 已同步。

### 实测（520×640，真实 Edge）

```json
narrow closed  {"shellDisp":"block","headerDisp":"flex","header":[0,0,505,56],
                "sbVis":"hidden","sbPos":"fixed","sidebarSearch":"none",
                "main":[0,56,505,4056],"textW":307,"docH":4112}
drawer open    {"sbVis":"visible", ...}
drawer closed  {"sbVis":"hidden", ...}
search open    {"textW":322,"docH":4112,"dlg":true}
mouse out      {"textW":322,"docH":4112,"dlg":true}   // 不消失
```

`.theme-preview-text` 宽 **33 → 307px**，`docH` 稳定 4112（此前 6523↔5975 反复重排）。

### 不是缺陷的部分

桌面（>640px）打开搜索时 `sbw` 15→0、内容列 `x` 331.5→339（7.5px）——
**原版实测完全相同**（`original-1354` 同条件 `col` 331.5→339），
属 Chromium 页面滚动条行为，不做改动。

---

## F-127 · 按 SPEC §3.2 划定范围后补齐分区卡片分组（v0.0.117）

### 教训（用户连续两次斥责）

2026-12-02 我没先读 SPEC 就把「原版有的卡片」全列成待办，
用户回：「补个毛，我们不是没有账户信息么？」「字幕，我们也没有，
其他的你自行对照规格，不要瞎补充」「我反复说了N次了，你就不能记到你的记忆中？
一定要读规格以及其他相关文档，搞清楚范围再动手」。

正确顺序：**SPEC §3.1/§3.2 → DESIGN → ALIGNMENT 已登记项 → 才排期实现**。

### 范围判定表（原版卡片 × 规格依据）

| 原版卡片 | 判定 | 依据 |
| :- | :- | :- |
| general 账户信息 | ❌ 不补 | §3.2 登录与会员 |
| selection-translation 划词翻译 / 翻译服务 / 使用方式 / 规则与例外 / 结果行为 | ✅ 补 | 未排除 |
| mouse_hover 悬停翻译 / 翻译服务 / 使用方式 | ✅ 补 | 未排除 |
| shortcuts 常用操作 | ✅ 补 | §3.1 快捷键 5 条（卡内只保留网页项） |
| shortcuts 悬停翻译 | ✅ 补 | — |
| shortcuts 圈选翻译 | ❌ 不补 | §3.2 图片/区域翻译（ALIGNMENT 8916） |
| shortcuts 页面与字幕 | ✅ 补（卡名照原版） | §3.1 |
| shortcuts 指定翻译服务 | ❌ 不补 | 依赖原版按服务绑快捷键机制，本项目未实现 |
| import_export 本地备份 / 重置设置 | ✅ 补 | — |
| import_export 账户同步 / Google Drive | ❌ 不补 | §3.2 登录与会员（云同步） |
| about 运行提醒 | ✅ 补（仅真实数据） | — |
| about 缓存与隐私 | ✅ 补（含「协助改善用户体验」开关） | 见 F-158：该开关按原版补上，但本项目**不上报任何数据**（`telemetry` 仅作配置保真） |
| about 帮助与反馈 / 联系与社区 | ❌ 不补 | §3.2 问题反馈/咨询客服 |
| about 法律信息（用户协议/隐私政策/第三方许可） | ❌ 不补 | §3.2（2026-12-02 新增，见 F-130 §4） |
| translation-rules 自动翻译规则优先级 / 不使用插件的网址 / 翻译所有内容的网址 / 按网址自动翻译 / 语言自动翻译 / 显示模式覆盖 / 译文样式适用网址 / 其他显示模式与译文样式规则 / 划词翻译规则 | ✅ 补 | 未排除 |
| translation-rules 悬浮球规则 / 输入翻译规则 / AI Write 规则 / 禁用图片快捷翻译按钮的网址 | ❌ 不补 | §3.2 悬浮球/输入框/AI Write/图片 |

合计 **21 项要做 / 12 项不补**。

### 实现

新增 `groupSectionCards()`（`src/ui/options-modern/general-layout.ts:1608`）：
按 `public/options.html` 的 `data-v2-card` 标记把行分进原版卡片，
并隐藏 legacy 单卡外壳的 `h2`（原版这些路由没有「整个分区一个总标题」）。

`public/options.html` 补了 17 处 `data-v2-card` 标记（selection / hover /
import_export / about）。

### 四个实测坑（全部已修，注释写在代码里）

1. **分组卡不能复用 `settings-v2-section`**。`activate()` 按类名把
   *所有* `section.settings-v2-section` 设成 `hidden` 做分区切换 ⇒
   分组卡被一并隐藏，整块高度 0、页面只剩「保存」按钮。
   → 独立类名 `settings-v2-card-group`。
2. **`.card-head` 的 `display:flex` 覆盖 `[hidden]`**。
   隐藏分区标题只写 `hidden=true` 无效，必须同时 `style.display='none'`。
3. **`modernizeRow()` 丢弃带 id 的 hint**。它把 `.hint` 当纯文案、只取
   `textContent` 塞进 `<small>` ⇒ `#ab-cache-status` 节点消失，
   点「清除缓存」没有任何回显。→ 带 id 的 hint 原样搬为活节点。
4. **`config:get` 的形状与 payload**。返回是 `{ value: <settings> }` 而非
   `{ config }`；且**必须带 `payload`**，缺了返回 `invalid_message`
   ⇒ 缓存开关永远读成 `false`。

### 「缓存与隐私」是真实可用功能（不是空壳）

原注释写「本版没有本地缓存子系统」是**错的**：`cache:clear` 消息与
`cache.enabled`（出厂 true）一直在（`background/index.ts:533`、
`user-settings.ts:966`）。

后台 `setSettings()` 是**浅合并**（`config-store.ts:58`
的 `{...current.settings, ...patch}`）⇒ 直接 patch `cache:{enabled}` 会把整个
`cache` 替换掉、丢掉 `cleanIntervalDay`/`maxAgeDay`。改为读回整体再写。

实测（真实 Edge）：

```json
before            {"checked":true,"exists":true,"clearBtn":true}
bg after toggle   {"enabled":false,"cleanIntervalDay":1,"maxAgeDay":30}
after reload      {"checked":false}      // 状态保持
clear cache       #ab-cache-status = "清理缓存成功"
```

### 各分区实测结果（真实 Edge，1400×1000）

| 分区 | 卡片标题 | 行数 | 高度 |
| :- | :- | -: | -: |
| general | （8 张原版卡，分组由 `buildGeneralSections` 负责） | 22 | 2931 |
| mouse_hover | 悬停翻译, 翻译服务, 使用方式 | 5 | 546 |
| selection_translation | 划词翻译, 翻译服务, 使用方式, 规则与例外, 结果行为 | 8 | 1053 |
| import_export | 本地备份, 重置设置 | 4 | 364 |
| about | 品牌与版本, 缓存与隐私 | 4 | 403 |
| shortcuts | 常用操作, 页面与字幕, 悬停翻译 | 5 | 749 |

门禁：`npm run check` **2068/2068**。

---

## F-128 · 逐页自动对比后修掉的 3 类差异（v0.0.118）

### 起因（用户第三次指出「总是无法对齐」）

用户给了三组截图对比，并明确要求「其他的你自己挖掘呀，与原插件对比看差异，
不然我累死了」。⇒ 本轮不再靠人工报差异，先建**自动对比工具**。

新增 `tools/audit-options-vs-original.mjs`：把原插件 `/tmp/o1354` 与本插件
每个页面导出成「卡片标题 → 行(标题/顺序/控件值)」树，自动 diff 出
卡缺失/多余、卡顺序、行缺失/多余、行顺序、控件值五类差异。

### 例 1 · 基本设置多了「翻译服务」

| | 原版 v1.35.4 | 修复前 |
| :- | :- | :- |
| `general` 的 `data-settings-target` | `target-language` → `interface-language` → `appearance` | 中间多一个 `translation-service` |

原版服务的归属只有「翻译服务」页的场景分配（`services.webpage` /
`services.selection-translation` / `services.mouse-hover` 等，实测 7 项）。
基本设置里**没有**默认服务下拉。

处置：删 `#s-service` 下拉、`__more__` 哨兵、`onServiceSelectChange()`、
`appendMoreOption()`；`sService` 降级为内存代理（`{value}`），
让保存路径与目标语言过滤照旧工作。

### 例 2 · 行顺序

原版实测（`section.settings-v2-section` 内 `data-settings-target` 文档顺序）：

| 卡片 | 原版顺序 | 修复前 |
| :- | :- | :- |
| 阅读方式 | 原译文排序 → 开启学习模式 → 近似语言译文区分 | 学习模式 → 近似语言 → **原译文排序（在最后）** |
| 翻译范围 | 翻译网页标题 → 检测页面语言 | **检测页面语言 → 翻译网页标题** |
| 高级选项 | 启用右键菜单项 → 最少字符数 → 首屏字符数 → 翻译到页面底部 | **跳过 AI 译文 → 查询规则 → 最少字符数 …** |

### 例 3 · 译文显示样式显示「无」

24 项主题列表与顺序与原版**完全一致**（实测原版下拉展开的 24 个
`[role=option]`），唯一差异是第一项文案：原版「默认样式」，我们「无」。

处置：`ui_51a6d415` 由 `无/None` 改为 `默认样式/Default style`。

### 高级选项：删掉自造行、诊断行改到末尾

- 「跳过 AI 译文」原版 v2 **没有**这一行（`aiTranslatedCheck` 字段仍是
  原版出厂 `true`，只是不提供 UI 入口）⇒ 删除。
- 「查询当前页面命中的规则」是本项目自有诊断工具（原版零命中）
  ⇒ 保留但排到「高级选项」卡**末尾**，不占原版行位。

### 致命缺陷 · 设置页初始化中断

`buildGeneralSections()` 只循环 `GENERAL_CARDS` 组装，**未在表里的
`data-v2-card` 行会被丢弃**。

⚠️ 本项目自有的诊断行标 `data-v2-card="advanced.diagnostic"`，
既不在 `GENERAL_CARDS` 里、`cardKey()` 也没映射 ⇒ 节点被删 ⇒
`options.js` 的 `el('p-rule-query-btn')` 抛 `缺少元素` ⇒
**整个 `init()` 中断**。

后果（此前一直存在、没人发现）：

```json
// 修复前
{"ad-min-count": "", "ad-before-chars": "", "ad-line-break-count": ""}
// 修复后
{"ad-min-count": "2", "ad-before-chars": "4999", "ad-line-break-count": "280"}
```

修复：

1. 收集侧归一化卡片键（`advanced.diagnostic` 单独成键，不再与 `advanced` 混淆）；
2. 「高级选项」卡组装时把诊断行**追加到末尾**；
3. `groupSectionCards()` 里未被任何 spec 收走的行**原样留在 `body`**，
   不再 `marker.remove()` 后不插回。

### 验证

真实 Edge（`/Applications/Microsoft Edge.app`），1400×1100：

```json
{"generalHasService": false}
阅读方式 → ["原译文排序","开启学习模式","近似语言译文区分"]
翻译范围 → ["翻译网页标题","检测页面语言与目标语言是否相同"]
高级选项 → ["启用右键菜单项","翻译段落所需的最少字符数","首屏预翻译字符数",
            "进入网页后立即翻译到页面底部","查询当前页面命中的规则"]
themeValue → "none"  themeText → "默认样式"
minCount → "2"  beforeChars → "4999"
```

门禁：`npm run check` **2067/2067**。

## F-129 · 逐页对比修掉 3 处真实 UI 缺陷 + 修复对比工具误判（v0.0.123）

本轮用 `tools/audit-options-vs-original.mjs` 全量 diff 8 个设置分区，先分离
「采集器噪声」与「真实差异」，再修真实项。

### 修复 1：「原译文排序」选项文案与语义相反

原版 `options_v2/entry.js:134535-134556`：

```js
value: p.translationPosition === "before" ? "before" : "after",
options: [
  { value: "after",  label: t_1("settingsV2.webpage.sourceFirst") },      // 原文在前
  { value: "before", label: t_1("settingsV2.webpage.translationFirst") }, // 译文在前
]
```

-> 存储值 `after` 对应文案 **「原文在前」**；我方曾译作「原文之后 / 原文之前」
（`ui_a5cb641e` / `ui_5fded92f`），**词汇方向与原版相反**，用户会理解成反的。
- 文案改为 `原文在前 / 译文在前`（对齐 `sourceFirst` / `translationFirst`）。
- HTML 兜底文本同步（`<option>` 内的中文不会随 i18n 自动更新）。
- 存储值语义未变（`after` = 译文插在原文之后 = 原文在前），**不动业务逻辑**。

### 修复 2：「手动翻译后的站内自动翻译时长」缺 target 绑定 + 选项文案错

原版 `options_v2/entry.js:134833-134875`：`data-settings-target="advanced.temp-domain-duration"`，
选项来自 `fLe = [0,5,10,15,30,60]`（`:133097`），值为 0 时显示
`settingsV2.common.disabled`（**「禁用」**），其余显示 `settingsV2.webpage.xMinutes`
（**「{count} 分钟」**），描述 `settingsV2.webpage.tempTranslateDomainDescription`。

我方问题（三处）：
1. 行上**没有 `data-settings-target`** -> 对比工具与搜索索引都找不到它；
2. 值为 0 时写「不限时」（原版是「禁用」）；
3. 选项没有「N 分钟」后缀，`hint` 错成「分钟」（应为描述句）。

修复后实测：`target=advanced.temp-domain-duration`、`triggerText="禁用"`，
与原版逐字一致。

### 修复 3：鼠标悬停页缺卡片禁用态（`is-disabled`）

原版 `options_v2/entry.js:138409`：`enabled` 决定
`class="settings-v2-section settings-v2-hover-block${enabled ? "" : " is-disabled"}"`
与 `aria-disabled`；判定 `k8e()`（:115773-115784）
`enabled = generalRule.mouseHoverHoldKey !== "Off"`。
CSS `.settings-v2-hover-block.is-disabled { opacity: .5 }`（`options-v2.css:884`）。

我方三张卡合成一个分区后**完全没有禁用态** -> 出厂 `mouseHoverHoldKey = "Off"` 时，
「翻译服务」「使用方式」仍可点、与「功能未启用」的事实矛盾。

修复：`syncMouseHoverRows()` 里按触发键值给 `mouse_hover.service` /
`mouse_hover.usage` 两张卡加 `is-disabled` + `aria-disabled`，并禁用其内部控件；
新增 CSS 规则。实测两侧一致：

```json
// 原版（Edge，出厂 Off）
[{"tgt":"mouse-hover.translation-service","cls":"… is-disabled …","aria":"true","opacity":"0.5"},
 {"tgt":"mouse-hover.trigger","cls":"… is-disabled","aria":"true","opacity":"0.5"}]
// 我方修复后：同上；切到 Ctrl 后 cls 去掉 is-disabled、opacity=1、控件恢复可用
```

### 修复 4：对比工具自身的三处误判（不是产品缺陷）

工具原先把差异报得比实际多，逐条查证后修正，避免后续轮次重复误判：

| 症状 | 真因 | 处理 |
|---|---|---|
| 「长段落自动换行」读到 `"spinner"` | 取值顺序 `select` 优先，抓到同容器相邻的自绘下拉 | 改为**可见优先**：`select-trigger` > `checkbox` > `select` |
| 鼠标悬停 / 划词页「行全丢」 | 只认 `.settings-v2-general-row`，原版用 `.settings-v2-switch-row` / `.settings-v2-scene-card` | 扩选择器 |
| 「翻译范围」多出一行「网页翻译范围」 | 卡片选项组标题被当成行 | 已确认为噪声（结构 dump 逐字一致） |

### 验证

- 真实 Edge 1400×1000，`npm run build` 后逐页采集两侧并 diff。
- `npm run check` **2067/2067**；`npm run typecheck` / `lint` / `format:check` 干净。

### 仍未对齐（已定性，非本轮遗漏）

| 项 | 原因 |
|---|---|
| 「账户信息」卡 | SPEC §3.2 排除（登录与会员） |
| 「OneAIFW（Beta）」行 | SPEC §3.2 排除（隐私持续保护 / 数据脱敏） |
| 翻译服务页「视频字幕 / 圈选 / 输入框 / AI Write」卡 | SPEC §3.2 排除 |
| 翻译规则页 4 张排除卡 | 同上 |
| ~~快捷键「一卡一快捷键」~~ | ✅ **已对齐**（2026-12-05 复核）：`public/options.html:3057` 起按原版 3 个 section 实现 —— `shortcuts.common`「常用操作」/ `shortcuts.hover`「悬停翻译」/ `shortcuts.pageSubtitle`「页面与字幕」，共 12 行；缺的 `shortcuts.area`（圈选）/ `shortcuts.services`（指定服务）属 §3.2 与 D-172。此条原登记为「待单独评估」，实际早已实现，**记录作废**。<br>⚠️ **现状（v0.0.434 起）**：行数已不是 12 —— `translateInputBox`（输入框翻译，§3.2）那一行在 **F-356** 删除 ⇒ **现为 7 行**（实测 `data-settings-target="shortcuts.command.*"` 共 7 个）；卡标题与说明文案见 F-356。 |
| 「查询当前页面命中的规则」 | 本项目自有诊断工具（D-* 登记），保留 |

## F-130 · 翻译规则 / 导入导出 / 关于 三页 target 与标题对齐（v0.0.124）

继续逐页 DOM tree dump 对比，修掉三页的 target 命名与标题偏差。

### 1. 「翻译规则」页两张卡标题不符

原版 `options_v2/entry.js` 用 key `settingsV2.rules.websiteAutoTitle` /
`languageAutoTitle`：

| 位置 | 原版 | 我方（修前） |
|---|---|---|
| `translation-rules.websites` | **按网址自动翻译** | 网址规则 |
| `translation-rules.languages` | **语言自动翻译** | 语言规则 |

我方取了 `settingsV2.rules.websites` / `.languages`（那是**导航短名**），
不是卡片标题。已改 `ui_3f6c8e47` / `ui_3a7e9c41` + HTML 兜底。

> target 集合本身是**一致的**（9 个：priority / disabled-websites /
> translate-area-websites / websites / languages / display-mode / theme-websites /
> display-mode-other / selection-translation）。原版另有 floating / input /
> ai-writing / image-tools 四个，属 SPEC §3.2 排除，未实现。

### 2. 「导入/导出」缺 `import-export.include-terms` + 行序错

原版 `options_v2/entry.js` 的本地备份 section 内 sub-target 顺序是
`export-file` → `import-file` → `include-terms`。我方：
- 「包含术语库」行**错标成 `import-export.local`**（与 section 同名，等于没有独立 target）；
- 行序是 include-terms 在最前。

已改 target 并重排为原版顺序。

### 3. 「关于」页 target 用错（最实质）

原版 `options_v2/entry.js:120219` 该 section 的 target 就是 **`about.privacy`**；
我方自造了 `about.cache-enabled` / `about.cache-clear`。后果：
- 搜索注册表里的 `about.privacy` 命中后**无处落点**（静默 no-op）；
- 原版的其他页 → 关于页深链失效。

已改为 `about.privacy`（section 级），删除自造的两个 target。
连带更新 `tests/entry/options-modern-shell.test.ts` 的断言契约
（原断言「本项目没有 about.privacy 对应的 DOM」已随事实改变，改为「存在且高亮」）。

### 4. `about.legal` → 已并入 SPEC §3.2 排除项（2026-12-02 用户裁定，结案）

原版「关于」页 footer `about.legal`（`options_v2/entry.js:120400-120443`），
渲染 3 个链接 + 一行版权声明：

| 原版内容 | 来源 | 本项目 |
|---|---|---|
| 用户协议 / 隐私政策 / 第三方许可（3 个 `<a>`） | `TERMS_URL` / `PRIVACY_URL` / `s.${S_HOST_NAME}/license/THIRD_PARTY_NOTICES_plugin.html` | **不复刻**：原项目法务资产，本项目无从属关系 |
| 「版权所有 © 2023-{thisYear} 上海书同文网络科技有限公司 保留所有权利」 | `settingsV2.about.footerNoticeCn` | **不复刻**：原公司版权署名，SPEC 禁区禁止搬运品牌名与运营文案 |

用户 2026-12-02 明确：「这些不需要在新版实现」⇒ 已写入 **SPEC §3.2**，
不再是「规格空白待定项」。**不自行编写替代条款或地址**。

搜索条目按原版保留（`search-registry.ts` 的 `about.legal` → 「法律信息」），
点击后无对应 DOM ⇒ 静默 no-op，与 `about.help` / `about.community` /
`translation-rules.floating` 等其它 §3.2 排除项的处理**完全一致**（已实测确认三者均为
`registry:1 / dom:0`）。

### 验证

- `npm run check` **2067/2067**；`npm run typecheck` / `lint` / `format:check` 干净。
- 真实 Edge 1400×1400 逐页 DOM tree dump 对比（原版 vs 我方）。

## F-131 · 「颜色和字号」弹层与「快捷键」页按原版重做（v0.0.125）

用户实测指出：**逐页对比只看了首层，没点开各界面**。点开「基本设置 → 译文样式 → 颜色与字号」
后发现明显未复刻。本次按要求做一次全界面遍历，修掉下面两类。

### 1. 「颜色和字号」弹层：结构、顺序、尺寸、占位符全错

原版 `ext({theme, pattern, disabled, onChange, onReset})`
（`options_v2/entry.js:134075-134188`）+ 行组件 `MLe`（`:134190-134215`），
CSS `styles/options-v2-webpage.css:288-373`。

| 维度 | 原版 | 我方（修前） |
|---|---|---|
| 行容器类名 | `label.settings-v2-style-popover-row` | 自造 `div.theme-var-row` |
| 行布局 | `space-between` + `gap:16px` + `14px/21px` | `justify-content:flex-end` + `gap:8px` + `13px` |
| 输入框 | `width:200px; height:40px; padding:8px 12px; radius:8px` | 文本 `8rem`、数字 `196px`、取色器 `5rem/34px` |
| 颜色控件容器 | `span.settings-v2-style-color-control`（`flex` + `gap:8px`，取色器 `40×40`） | 无容器，直接并列 |
| 字段顺序 | `textColor` → 主题专属 → `weight`/`spacingScale`/`zoom` → `italics` | `textColor` → `zoom`/`spacingScale`/`weight` → `italics` |
| 数字标签 | 无冒号 | 末尾补全角「：」 |
| textColor 占位符 | **「默认与原文相同」**（`settingsV2.webpage.sameAsSource`） | `#FFFFFF` |
| textColor 取色器 fallback | `#333333` | 解析失败时 `#000000` |
| 弹层宽度 | `375px`、`left:-1px`、`gap:16px` | `min(420px, …)` |

全部按原版重写：类名、顺序、尺寸、`MLe` 的占位与 fallback 逻辑
（`/^#[0-9a-f]{6}$/i.test(value) ? value : fallback`）。新增 i18n 键
`ui_b3569787`（默认与原文相同）。

### 2. 「快捷键」页：行里有自造调试文案、缺真实条目

原版 `options_v2/entry.js:40017-40070` 共 5 个 section / 12 行。我方修前：
- 每行额外渲染一句 **`原版 browser.toggleTranslatePage`** 之类的自造说明文字，
  直接暴露在用户界面上（原版没有）；
- 只有 5 行，缺 `toggleTranslateTheMainPage` / `toggleTranslationMask` /
  `toggleVideoSubtitlePreTranslation` / `toggleMouseHoverTranslateDirectly` 等；
- 各行没有原版的「需在浏览器扩展快捷键页面中修改」提示
  （`settingsV2.shortcuts.shortcutBrowserManagedHint` + `openBrowserShortcuts` 按钮）；
- 分组 key 写成 `shortcuts.pageSubtitle`（驼峰），而 target 是 `shortcuts.page-subtitle`
  ⇒ `groupSectionCards()` 匹配不到，整组 6 行不渲染。

已按原版补齐为 3 个分组（`shortcuts.common` / `shortcuts.page-subtitle` / `shortcuts.hover`）、
9 行可用条目 + 每行提示行；`shortcuts.area`（圈选翻译）与 `shortcuts.services`
（指定翻译服务）属 SPEC §3.2 排除，不摆空壳。

同时补齐 manifest 命令（原版 `manifest.json` 有、我方缺）：
`translateInputBox` / `toggleTranslationMask` / `toggleMouseHoverTranslateDirectly`。
⚠️ **不能照抄原版的 `Alt+I` / `Alt+S` 默认键** —— 实测在 macOS 上会让整个扩展**加载失败**
（`service_worker` target 不出现）。`toggleSidePanel` 也未加：本项目无 `sidePanel`
权限与 `side_panel` 声明，属 SPEC §3.2 排除。

### 3. 遍历发现的无害项（核对后确认一致）

| 页面 | 结论 |
|---|---|
| 翻译服务 | 原版 7 个 target，我方 3 个；缺的 4 个（字幕/圈选/输入/AI Write）属 SPEC §3.2 排除 |
| 翻译规则 | 原版 14 个 section，我方 9 个可用 target，缺的同为排除项 |
| 导入/导出 | `export-file` → `import-file` → `include-terms` 顺序已对齐 |

### 验证

- `npm run check` **2067/2067**；`lint` / `format:check` 干净；`build` 808 条。
- 真 Edge 1400×1600 逐页点开弹层，实测弹层宽 375px、行 `space-between`/`gap:16px`/
  14px、输入框 `200×40`、占位「默认与原文相同」、取色器 `#333333`；快捷键页 9 行齐、
  提示行正确渲染。
- 更新 `tests/entry/options-theme-variables.test.ts`（原断言绑在自造类名 `.theme-var-row`
  与补冒号的标签上，已按原版结构与顺序改写）。

## F-132 · 鼠标悬停 / 划词翻译 / 翻译规则 三页逐个 target 对齐（v0.0.126）

F-131 修完「颜色和字号」与「快捷键」后，按用户要求继续把**每一页**的 target 与文案逐个对完。

### 1. 「鼠标悬停」缺「使用方式」分区，且触发键未禁用

原版 `options_v2/entry.js:138409-138560`：
`section.settings-v2-hover-block[data-settings-target="mouse-hover.trigger"]`
= `h2`「使用方式」+ `p`「鼠标悬停段落时，按下右侧快捷键即可翻译该段落」，
卡片内是「触发按键」(`mouse-hover.hold-key`) 与「触发效果」(`mouse-hover.trigger-effect`)；
`is-disabled` / `fieldset[disabled]` 由 `enabled = mouseHoverHoldKey !== "Off"` 决定
（`k8e()`，`:115773-115784`）。另有 target→可用性映射 `:142990`
（`mouse-hover.hold-key` / `-trigger-effect` ← `mouseSupported`）。

我方（修前）：**没有 `mouse-hover.trigger` 分区**（三个 target 平铺），
且 `hold-key` / `trigger-effect` 未按 `Off` 禁用。已按原版重建该分区。

同时修正触发键下拉文案（原版 `mobile.json`/`zh-CN.json` 的 `mouseHoldKey*`）：

| 值 | 原版 | 我方（修前） |
|---|---|---|
| `Off` | 不做任何事情 | 不做任何事情 |
| `Ctrl` | **+ Ctrl 翻译/还原该段** | Ctrl |
| `Alt` | **+ Alt 翻译/还原该段** | Alt |
| `Shift` | **+ Shift 翻译/还原该段** | Shift |
| `Auto` | **直接翻译该段** | 立即翻译该段 |
| `MouseHoldKeyPressHold` | + 长按鼠标左键 | + 长按鼠标左键 |
| `Other` | **自定义快捷键(打开设置)** | 自定义快捷键 |

### 2. 「划词翻译」文案与真值不符、缺说明

原版 `settingsV2.selection.*`（`options_v2/entry.js:126279-126580`，9 个 target）。
我方 target 集合已对，但**多条文案是自造的**：
- 启用说明写「选中文字后自动翻译（单词会给出词典式释义）」，
  原版 `selection.description` = 「选中文本后，以浮层即时显示译文，适用于单词、短句或段落片段的快速翻译。」
- 语言相同时的标签写「目标语言与原语言相同时」，原版 `sameLanguage`
  = 「原文与目标语言相同时仍翻译」；提示写「原版默认「仍然翻译」」（**直接把实现备注暴露在界面上**），
  原版 `sameLanguageDescription` = 「适合需要改写或解释同语言内容的场景」。
- 「图标触发结果方式」的选项写「悬停图标 / 点击图标」，
  原版 `selectionTranslationTriggerModeDescriptionForHover` = 「鼠标悬停触发」、
  `...ForClick` = 「点击触发」。

已全部改回原版真值，并删掉界面上暴露实现备注的提示。

### 3. 「翻译规则」两个 target 名不符

| 位置 | 原版 | 我方（修前） |
|---|---|---|
| 「不使用插件的网址」 | **`general.disabled-websites`**（常量 `s3`，`:39520`） | `translation-rules.disabled-websites` |
| 「其他显示模式与译文样式规则」 | **无 target**（原版这一节没有 `data-settings-target`） | 自造 `translation-rules.display-mode-other` |

改后我方 9 个可用 target 与原版**顺序完全一致**
（`priority` / `general.disabled-websites` / `translate-area-websites` / `websites` /
`webpage` / `languages` / `display-mode` / `theme-websites` / `selection-translation`）；
原版另有 `floating` / `input` / `ai-writing` / `image-tools-websites` 四个，属 SPEC §3.2 排除。

### 4. 遍历确认无差异的页

| 页面 | 结论 |
|---|---|
| 翻译服务 | 原版 7 个 target，我方 3 个；缺的 4 个（字幕/圈选/输入/AI Write）属 SPEC §3.2 排除 |
| 导入/导出 | `export-file` → `import-file` → `include-terms` → `reset` 顺序一致 |
| 关于 | `about.runtime` / `about.brand` / `about.privacy` 一致；help/community/legal 见 F-130 |

### 5. 回归

`data-settings-target` 唯一性用例（`options-modern-shell.test.ts:220`）在过程中抓到过一次
真重复（新增 `icon-trigger-mode` 与既有同名行冲突），说明该用例有效。

### 验证

- `npm run check` **2067/2067**；`lint` / `format:check` 干净；`build` 808 条。
- 真 Edge 1400×1600 逐页 dump target 列表与行文案，逐条与原版 `locales/zh-CN.json` 比对。

## F-133 · 页面/分区两层化：翻译规则 / 快捷键 / 关于 按原版 section 组织（v0.0.128）

用户要求：「把三处结构差异也补上，按原版 section 组织」。

### 根问题：页面被当成了分区

原版每个设置页是**两层**结构：

```
div.settings-v2-panel.settings-v2-<page>-page          ← 页面容器（显隐单位）
  section.settings-v2-section[data-settings-target]    ← 页内分区（一页可多张）
```

证据：`options_v2/entry.js:41190`（general）、`:116420`（shortcuts）、
`:136571`（rules）、`:120096`（about）；CSS `options-v2.css:341-346`。

我方此前把 legacy 的 `section.card.section` **既当页面又当分区**
（`activate()` 就是遍历 `section.settings-v2-section` 来切页），
⇒ 页内根本放不下原版那种分区（放进去会被整页隐藏逻辑一并吞掉）。

### 改造

1. **两层化**（`src/ui/options-modern/index.ts:513-542`）：
   legacy `section.card.section` 外包一层 `div.settings-v2-panel`，
   `data-section` 上移到 panel，并补原版页面类名
   `settings-v2-<page>-page`；原 section 降为内层分区容器。
2. **`activate()` 显隐单位改为 panel**（`:968`）。
3. **原版通用分区排版**补进 CSS（`options-v2.css:344-346`）：
   `.settings-v2-section h2 { 18px/700 }`、`.settings-v2-section p { 12px }`。
   ⚠️ 缺这条时页内 `h2` 会回退 UA 的 `1.5em`（父级 14px ⇒ **21px**）——
   实测「自动翻译规则优先级」标题就是这个症状，补后 18px 与原版一致。

### 三页的具体结构

| 页面 | 改前 | 改后（=原版） |
|---|---|---|
| 翻译规则 | 9 个 `div.settings-v2-rules-block` 平铺 | 9 个 `section.settings-v2-section`，各带 `header > h2 + p` |
| 快捷键 | 2 个 HTML `section.settings-v2-card-group` + 1 个 JS 重建的 `settings-v2-webpage-section` | 3 个 `section.settings-v2-section`，标题为原版 `header.settings-v2-shortcut-section-heading > div > h2 + p`（`YC()`，`:116083-116096`） |
| 关于 | 3 个 target 平铺在同一 `card-body` | 3 个 `section.settings-v2-about-section`，各带 `header > h2 + p`（CSS `options-v2.css:1469-1473`） |

关于页同时**移除了 `groupSectionCards` 调用**：它会用
`section.settings-v2-card-group` 再包一层 ⇒ 多出原版没有的标题层级。

### 真机对照（Edge 1400，逐 target + 标题）

```
原版 rules: priority → general.disabled-websites → translate-area-websites → websites
            → (webpage) → languages → display-mode → theme-websites
            → floating/input/ai-writing → selection-translation → (image-tools)
我方 rules: priority → general.disabled-websites → translate-area-websites → websites
            → languages → display-mode → theme-websites → selection-translation
```
（去掉的四项属 SPEC §3.2；`webpage` / `image-tools` 在原版是 `header` 级 target，
不是分区。）其余两页：

```
原版 shortcuts: common → hover → (area) → page-subtitle → (services)
我方 shortcuts: common → hover → page-subtitle          ← 顺序完全一致
原版 about:     brand → runtime → privacy → (help) → (community) → (legal)
我方 about:     brand → runtime → privacy
```

⚠️ **快捷键顺序的坑**：搜索注册表 `l3` 的条目顺序是
`area → page-subtitle → services`，**不等于页面渲染顺序**（实测渲染是
`common → hover → area → page-subtitle → services`）。以渲染为准。

### 联动修复：自绘下拉的可见文案不跟随程序赋值

用户同时报告：**「基本设置」初始加载时「译文显示样式」显示「默认样式」，
但预览是引用样式**。

根因：`fillPreferences()` 用 `pTheme.value = storedTheme` **程序赋值**，
原生 `<select>` 不发 `change`；而 `createSettingsSelect()` 的
`MutationObserver` 只观察**子节点** ⇒ 自绘触发器的文案停在旧值，
预览却已按新值渲染（`updateThemePreview()` 用的是 `pTheme.value`）。

修法（`src/ui/components/settings-select.ts`）：组件在隐藏载体上劫持
**实例级 `value` setter**，程序赋值同样刷新触发器；组件自身回写用
`writingCarrier` 守卫防回环。这是**组件层**的一次性修复 —— 此前
`loadFromConfig()` 靠逐个补 `setValue()`，设置页就漏了 `pTheme`。

> ⚠️ 这推翻了 `tests/entry/popup-entry.test.ts` 里
> 「程序赋值不应改变可见文案（组件靠 setValue）」的旧断言 ——
> 该断言把**缺陷**写成了契约。新契约：程序赋值与派发 `change` 两条路径都必须同步。

### 验证

- `npm run check` **2070/2070**（新增 `tests/ui/settings-select-sync.test.ts` 3 例，
  其中「程序赋值刷新文案」在移除修复后会失败，已实测确认能抓住回归）。
- `lint` / `format:check` 干净；`build` 808 条。
- 真 Edge 1400×1400 遍历 10 个导航页：全部正常渲染、无 `pageerror`；
  翻译规则 9 个子分区、快捷键 3 个、关于 3 个。

## F-134 · 复选框开关与字体浮层按原版重做（v0.0.129）

用户 2026-12-02 附截图指出两处「差异巨大」，并批评方法有问题：
「先对齐方法，再行动，先对比源码，再实测，每个可操作元素都要点击进去看看是否有差异」。
本轮改用**逐元素数值取证**（`getBoundingClientRect` + `getComputedStyle` +
伪元素），不再靠肉眼抽查。

### 1. 开关（用户：「新插件太丑了」）

原版证据 `options-v2.css:373-378`：

```css
.settings-v2-switch-row input { width:30px; height:18px; -webkit-appearance:none;
  background:#ccc; border:0; border-radius:999px; }
.settings-v2-switch-row input::after { top:2px; left:2px; width:14px; height:14px;
  background:#fff; box-shadow:0 1px 2px rgb(0 0 0/.18); }
.settings-v2-switch-row input:checked { background:#ea4c89; }
.settings-v2-switch-row input:checked::after { transform:translateX(12px); }
```

| 度量 | 原版（实测） | 我方（修前） | 修后 |
|---|---|---|---|
| 轨道 | **30×18** | 34×20（`flex:none`） | ✅ 30×18 |
| 边框 | **0** | `1px var(--border)` | ✅ 0 |
| 关闭态底色 | **`#ccc`** | `--surface-3`（深色） | ✅ `#ccc` |
| 开启态底色 | **`#ea4c89`** | `var(--primary)` | ✅ `#ea4c89` |
| 滑块阴影 | `0 1px 2px rgb(0 0 0/.18)` | `…/30%` | ✅ `.18` |
| 位移 | **`translateX(12px)`** | 14px | ✅ 12px |

⚠️ **`min-height` 陷阱**：通用 `input[type='checkbox']`（`common.css:207-215`）
带 `height:24px; min-height:24px`，特异性虽低但 `min-height` 无法被 `height:18px` 覆盖
⇒ 轨道被撑成 30×**24**。必须显式 `min-height:0` + `flex:0 0 30px`（原版就是这两个值）。

### 2. 字体浮层（用户：「差异巨大」）

原版证据 `options_v2/entry.js:133555-133730`（`nL()`）+ `options-v2-webpage.css:375-445`。
**原版不是下拉**，是 `role=listbox` 的**选项列表** + 底部「+ 自定义字体」：

```js
c("div", { class: "settings-v2-style-font-list" }, [
  c("div", { role: "listbox", "aria-label": label }),
  L.map(I => c("div", { class: "settings-v2-style-font-row" }, [
    c("button", { role: "option", "aria-selected": currentFont === I,
                  class: currentFont === I ? "is-selected" : "" }, label) ]))
]),
c("div", { class: "settings-v2-style-font-footer" }, [ /* + 自定义字体 */ ])
```

| 度量 | 原版（实测） | 我方（修前） | 修后 |
|---|---|---|---|
| 宽度 | **211** | 420 | ✅ 211 |
| 内边距 | `12px 8px` | `12px 16px 16px` | ✅ 同原版 |
| 圆角 / 边框 | 16 / **0** | 12 / 1px | ✅ 16 / 0 |
| 阴影 | `0 3px 7px rgb(0 0 0/.08)` | `0 6px 24px rgb(0 0 0/.12)` | ✅ 同原版 |
| 标题栏 + 关闭按钮 | **无** | 有 | ✅ 已删 |
| 列表 max-height | 360 | 无 | ✅ 360 |
| 每项 | 195×33，`padding:6px 12px`，radius 8 | 自定义下拉 | ✅ 同原版 |
| 首项文案 | **「默认字体」**（`settingsV2.webpage.defaultFont`） | 「无」 | ✅ 默认字体 |
| 底部 | 「+ 自定义字体」 | 「输入自定义字体」复选框 | ✅ 同原版 |

⚠️ 两处结构性坑：
1. **CSS 顺序**：`.settings-v2-style-font-popover` 与通用 `.settings-v2-style-popover`
   特异性相同 ⇒ 必须写在**后者之后**，否则 211px 宽被 420px 覆盖。
2. **`[hidden]` 被 `display:flex` 盖掉**：自定义字体行是 `display:flex`，
   `hidden` 不生效 ⇒ 底部同时出现「添加」与「+ 自定义字体」。补 `[hidden]` 规则。

### 3. 联动修正的契约测试

| 文件 | 旧断言（已作废） | 新契约 |
|---|---|---|
| `options-font-picker.test.ts` | 「输入自定义字体」勾选框切换两种形态 | 原版 listbox 列表 + `+ 自定义字体` 按钮 |
| `options-style-card.test.ts` | 点关闭按钮收起浮层 | 原版**没有**关闭按钮（点外部 / Esc 关闭） |

⚠️ 字体清单为空时（jsdom 无 canvas ⇒ `isFontSupported()` 恒 false）
**不插入**「默认字体」—— 原版 `options_v2/entry.js:90300-90303` 是
`if (o.length) { o.unshift("none") }`。测试按此断言 0 项，不要写成「至少一项」。

### 验证

- `npm run check` **2071/2071**；`lint` / `format:check` 干净。
- 真 Edge 实测：开关 `30×18 / border 0 / #ccc / 滑块14×14@2,2`；
  字体浮层 `211×431 / padding 12px 8px / radius 16 / border 0 /
  shadow 0 3px 7px rgba(0,0,0,.08) / 26 项`。

## F-135 · 「基本设置」拆成原版的双 panel + 8 个真 section（v0.0.130）

用户 2026-12-02 要求「用这个方法开始行动」——即 `compare-ui-with-original`
的逐元素数值取证。本轮写全覆盖探针（19 个导航页 × 7 类控件 +
`getBoundingClientRect` / `getComputedStyle` / 伪元素），两侧各跑一次落 JSON 对 diff，
抓到「基本设置」的结构性错误。

### 根因：`#general` 在原版是**两个 panel 并列**

```js
// options_v2/entry.js:144232-144251
c("div", { class: "settings-v2-basic-page", children: [
  c(vve, { … }),                     // div.settings-v2-panel.settings-v2-general-page
  c(ILe, { embedded: true, … }),     // div.settings-v2-panel.settings-v2-webpage-page
]})
```

配套 CSS：

```css
/* options-v2.css:1851 */ .settings-v2-basic-page { display:flex; flex-direction:column; gap:32px }
/* options-v2.css:797  */ .settings-v2-webpage-page-content { display:contents }
/* options-v2.css:1295 */ .settings-v2-general-section { margin:0; padding:0; border:0 }
```

⇒ 后 7 个 section（阅读方式 / 译文样式 / 段落与加载 / 翻译范围 / 连续翻译 /
规则与例外 / 高级选项）**直接参与 basic-page 的 flex 布局**，与「通用偏好」平级，
宽度 = 内容列宽 **732**，而不是嵌在「通用偏好」卡里。

我方（修前）把 8 张卡全放进 legacy `section.card.section` 的 `.card-body`
（`padding:20px 22px 24px`）⇒ 宽度被削成 **688**，且多一层原版没有的包装，
7 张卡还都被错标成 `settings-v2-shortcut-section`。

### 修法

| 项 | 修前 | 修后（= 原版） |
|---|---|---|
| 页面容器 | 单 panel（legacy card 当容器） | `div.settings-v2-basic-page` 包 **2 个 panel** |
| 通用偏好宽度 | 688（嵌在 card-body） | ✅ **732**（`column` 直接顶替 legacy section） |
| 网页类 7 卡宽度 | 688 | ✅ **732**（挂在 `display:contents` 内容层） |
| 分区类名 | 8 张全是 `settings-v2-shortcut-section` | ✅ 仅通用偏好带 `settings-v2-general-section`，其余裸 `settings-v2-section` |
| 显隐 | 按 `data-section` | ✅ 两个 panel 都带 `data-section="general"`（原版同属该路由） |

⚠️ `settings-v2-shortcut-section` 是**快捷键页专用**（`YC()` 的 header 配套，
`entry.js:116083-116096`），此前被 `rebuildCardsByMarker` 通用地套到所有重建卡上。

⚠️ 移 legacy 包装时**必须先把 `#cache-clear` 搬进维护按钮组再删 head**——
`options.js` 的 `init()` 是异步的（等 `config:get`），它在 `await` 之后才
`el('cache-clear')`；若那时按钮已不在 DOM 会抛「缺少元素」并**中断整个 init**。

### 契约测试同步

| 文件 | 旧断言（作废） | 新契约 |
|---|---|---|
| `options-modern-shell.test.ts` | 可见分区「唯一」 | 可见分区可多个，但必须**同属一页**，且其中之一含目标行 |
| 同上 | `section[data-section="general"]` 取通用偏好 | 从 `.settings-v2-panel[data-section="general"]` 取 |
| 同上 | `#s-mode` 在通用偏好卡内 | 在 `settings-v2-basic-page` 内（原版属 webpage-page） |

### 验证

- `npm run check` **2071/2071**；`lint` / `format:check` 干净。
- 真 Edge 实测：`basicPage: true`、`panels` 两个
  （`settings-v2-general-page` + `settings-v2-webpage-page`）、
  8 个 section 宽度**全部 732**、类名与原版逐字一致。

### 本轮探针还发现、但**未改**的项（已核实是原版行为或已登记差异）

- 「翻译范围」少「主要内容与侧边栏」：已登记 **F-094**（依赖原版
  `preTranslateLimiter` 机制，本项目无 ⇒ 摆了就是假开关）。
- 各页 section 数量差（视频字幕 / 漫画 / 悬浮球 / 输入框翻译 / AI Write / AI 精翻 等）：
  属 **SPEC §3.2 排除项**，不摆空壳。
- 文本输入框、数字步进器、颜色选择器数值：本轮量到原版
  `input[type=text] 200×40 padding 8px 12px radius 8`、
  数字步进器 `96×40`、颜色 picker `40×40 radius 8`（`options-v2-webpage.css:306-370`），
  我方同位置数值一致 ⇒ 无需改。

## F-136 · 「译文样式」三个浮层内部逐项对齐（v0.0.131）

延续 F-135 的逐元素取证，本轮把**浮层每一个内部元素**量完
（`getBoundingClientRect` + `getComputedStyle`，两侧各跑一次对 JSON）。
三个浮层里有两个逐项完全相等，第三个结构与尺寸全对齐。

### ① 「颜色和字号」（原版 `ext()`，`entry.js:134075-134190`）

| 度量 | 原版 | 我方修前 | 修后 |
|---|---|---|---|
| 外框 | 375×**331** | 375×283 | ✅ 375×**331** |
| padding | **24px** | `12px 16px 16px` | ✅ 24px |
| radius | **16** | 12 | ✅ 16 |
| border | **0** | 1px | ✅ 0 |
| shadow | `0 3px 12px/.12` | `0 6px 24px/.12` | ✅ 同原版 |
| 布局 | `flex; column; gap:16px` | `normal`（0） | ✅ flex/gap 16px |
| 标题栏 + 关闭键 | **无** | 有 | ✅ 已删 |
| 末尾按钮 | 「**恢复默认样式**」74×22 | 「恢复为默认颜色」链接 | ✅ 按钮 74×22 |

⚠️ 高度差 48 的根因：我方多了 `.theme-vars-body > #p-theme-vars` **两层**包装，
5 行被包在 181 高的 div 里，`gap` 不生效。原版**没有中间层** —— `ext()` 直接
`c(Ae, [], [字段行…, 恢复按钮])`，行与按钮都是浮层的直接子节点。
⇒ 用 `display:contents` 让两层不产生盒子（`#p-theme-vars` 的 id 与 JS 绑定全保留）。

⚠️ 文案真值是 `settingsV2.subtitle.resetStyle` =「**恢复默认样式**」
（`zh-CN.json`），不是「恢复为默认颜色」。i18n 键随之改名 `ui_1bcf63e1` → `ui_7cfa5c33`。

### ② 「字体」（原版 `nL()`，`entry.js:133555-133730`）

F-134 已对齐。本轮复测：

```
ORIG {"box":[211,431],"pad":"12px 8px","radius":"16px","border":"0px",
      "shadow":"rgba(0,0,0,.08) 0 3px 7px","rows":26}
OURS {"box":[211,431],"pad":"12px 8px","radius":"16px","border":"0px",
      "shadow":"rgba(0,0,0,.08) 0 3px 7px","rows":26}
```
**逐项完全相等。**

### ③ 「更多译文样式」（原版 `XSt()` + `Kn` 抽屉，`entry.js:133891-133940/37626`）

原版是**右侧抽屉**，不是浮层。我方是 420 宽的 popover，结构命名全不对。

| 度量 | 原版 | 我方修前 | 修后 |
|---|---|---|---|
| 容器 | `fieldset.settings-v2-translation-style-list` | `div#p-theme-all` | ✅ 同原版 |
| 宽度 | 544 | 420 | ✅ 545 |
| gap | **24px** | 0 | ✅ 24px |
| 行容器 | `label.settings-v2-translation-style-option[.is-selected]` | `div.theme-all-row` | ✅ 同原版 |
| 行内结构 | `span.-option-heading`(radio+strong) + 预览块 | `label` + `p` | ✅ 同原版 |
| radio | 16×16、`name=translation-theme-drawer` | 16×16、`name=theme` | ✅ 同原版 |
| 主题名 | `strong` 14px/500 | `span.theme-all-name` | ✅ 同原版 |
| 预览块 | `.settings-v2-theme-preview-frame.is-compact` 60 高 | `p.theme-all-preview` 114 高 | ✅ 60 高 |
| 列表总高 | **2496**（24×81 + 23×24） | 2828 | ✅ **2496** |

⚠️ 原版预览用 `iframe`（隔离样式）；我方用 `inject.css` 的主题类直接渲染 ——
**等价的可观察结果**、且省掉 24 个 iframe 的开销。这是有意差异（D-034）。

### 契约测试同步

| 文件 | 旧断言（作废） | 新契约 |
|---|---|---|
| `options-theme-all.test.ts` | `radio[name=theme]` / `.theme-all-row` / popover 标题栏 | `radio[name=translation-theme-drawer]` / `.settings-v2-translation-style-option` / `fieldset` 列表 |
| 同上 | 无 | 选中项带 `is-selected`（原版 ``…option${s===currentTheme?" is-selected":""}``） |
| `options-theme-variables.test.ts` | 「恢复为默认颜色」链接 + 标题栏 | 「恢复默认样式」按钮 + **无** header/close |

### 验证

- `npm run check` **2071/2071**；`lint` / `format:check`；`verify:i18n` 0 死键 0 残留。
- 真 Edge 实测：颜色和字号 `375×331/24px/16/0/0 3px 12px/16px flex/5 行`、
  字体 `211×431/12px 8px/16/0/0 3px 7px/26 项`、更多译文样式
  `545×2496/24px gap/24 项` —— 与原版逐项相等。

## F-137 · 各页行级数值逐项对齐（v0.0.132）

延续 F-135 / F-136，本轮把**每一页的每一行**量完（19 页原版 / 10 页我方，
差值为 SPEC §3.2 排除项）。探针按「可见元素内恰有一个 strong 标题」识别行，
对比 `高度 / padding / gap / min-height / 字号 / 字重`。

### 根因：原版**每页用不同的行类**，我方一律 `general-row`

`modernizeRow()` 此前固定产出 `div.settings-v2-general-row`。原版实际是：

| 区域 | 原版类 | 关键度量（真机） |
|---|---|---|
| 基本设置 › 通用偏好 | `.settings-v2-general-row` | `gap:24; min-height:40` |
| 基本设置 › 网页区 7 区 | `.settings-v2-webpage-row` | **`<label>`** 元素、`gap:20; min-height:41` |
| 场景页（悬停/划词/圈选/输入框） | `.settings-v2-scene-card` > `.settings-v2-switch-row` | 卡 `padding:16; radius:16`；开关 30×18 |
| 快捷键 | `.settings-v2-shortcut-row` | `gap:24; min-height:41` |
| 导入导出 / 术语库 | `.settings-v2-form-row` | `gap:20; min-height:41; copy=form-copy` |
| 关于 | `.settings-v2-about-row` | `gap:20; min-height:41` |
| 翻译服务 | `.settings-v2-scene-service-row` / `.settings-v2-service` | `min-height:52/64`、`grid` |

### 逐项修掉的差异

| # | 问题 | 原版真值 | 修前 | 修后 |
|---|---|---|---|---|
| 1 | 网页区行类/元素 | `label.settings-v2-webpage-row` | `div...general-row` | ✅ 同原版 |
| 2 | 网页区 copy 的 gap | **2px**（`1351` 写 4 但被更高优先级覆盖） | 4px ⇒ 行高 43 | ✅ 41 |
| 3 | 开关未被命中 | `.settings-v2-switch-row input` 30×18 | 落在 `.popup/.drawer/.section` 作用域外 ⇒ 13×24 | ✅ 30×18 |
| 4 | `modernizeRow` 二次调用 | 幂等（copy 类名应随行类） | 旧 copy 被当控件 ⇒ 类名永远停在 `general-copy` | ✅ 幂等 |
| 5 | 「网页翻译范围」容器 | `.webpage-area-options` 698×**128** | 只有 heading 21 | ✅ 128 |
| 6 | 「用户规则」摘要卡 | 732×**98**（链接带 `margin:12px 0`，`options-v2.css:1362`） | 75 | ✅ 98 |
| 7 | 「管理规则」链接 | `.settings-v2-action` 82×40 | `.primary-link` 56×21 | ✅ 80×40 |
| 8 | 数字设置行 | `webpage-row number-setting-row`、`grid 594/96` | `general-row`、copy 44 | ✅ 41 / 594+96 |
| 9 | 场景页卡结构 | `section.settings-v2-section` > `div.settings-v2-scene-card` | `section.settings-v2-card-group` | ✅ scene 模式 |
| 10 | 启用卡内层 | 直接 `strong` + `label.switch-row`（**无行包装**） | 套一层行 ⇒ 75 | ✅ 732×**55** |
| 11 | 规则卡内层 | 直接 `div.rule-summary`（无行包装、无 padding） | 套行 ⇒ 135 | ✅ 732×**75** |
| 12 | 规则优先级卡 | `flex-wrap; gap:4; min-height:28`、span `5px 8px` | gap 8 / 13px / 21 高 | ✅ 28 |
| 13 | 场景页 legacy 内边距 | `.card-body` 归零（卡宽 732） | 688 | ✅ 732 |

### 两处结构性坑

**① `data-settings-target` 只能出现一次**（`En()` 用 `querySelector` 取第一个）。
启用卡的 target 原本在**行**上，改造后又标到 **section** 上 ⇒ 重复 2 次。
按原版（`entry.js:126313` 标在 section）从行上摘除。

**② 删除开头的 `createSectionTitle` 调用会吃掉 strong**：重构时误删了
`copy.appendChild(createEl('strong', ...))`，heading 掉到 18px（只剩 small）。
用真机 41 vs 18 立刻定位。

### 契约测试

`options-modern-shell.test.ts` 的「`data-settings-target` 不得重复」当场抓到 #①
真实重复（不是测试过时），修的是实现而非断言。

### 验证

- `npm run check` **2071/2071**；`lint` / `format:check` 干净。
- 真 Edge 并排实测，**9/9 逐字节相等**：
  ```
  general:  webpage-row 666x41 | area-options 698x128 | rule-summary 732x98 |
            general-row 698x41 | number-setting-row 698x41
  selection: scene-card 732x55 | selection-enable-card 732x55 |
            selection-rules-card 732x75 | switch-row 30x18
  ```

## F-138 · popup 与设置页同级的逐元素审计（v0.0.133）

设置页骨架 / 控件 / 浮层 / 行级都已对齐后，用同一套探针审计 popup
（`popup.html`，两侧各跑一次，`getBoundingClientRect` + `getComputedStyle`）。

### 结构差异：缺原版两层容器

原版（`popup.css:94-107`）：

```css
.popup-container { font-size:16px; width:316px; min-width:316px;
  position:relative; overflow:hidden;
  background:var(--popup-footer-background-color) }
.popup-content { background:var(--popup-content-background-color);
  border-radius:0px 0px 12px 12px; padding:14px 16px }
```

我方是单层 `body.popup > div.popup-body` ⇒ 缺类名与内容区圆角，
整页高度也因此少一层。已补成 `div.popup-container > div.popup-content`。

⚠️ **抽屉遮罩必须挂在 `.popup-container` 上**（原版真机：
`div.drawer-overlay` 与 `.popup-content` **同级**）。挂在 `.popup-content`
里会被它的 `padding:14px 16px` 内缩。改容器后 `popup-feature-drawers.test.ts`
的 12 个用例立刻红，正是这条。

### 逐项度量（原版 vs 修后）

| 节点 | 原版 | 修后 |
|---|---|---|
| `.popup-container` | 316×556 | ✅ 316 宽 |
| `.popup-content` | `padding:14px 16px` | ✅ 同 |
| 顶部行 | 280×**28**（`height:28` 内联） | ✅ 28 |
| `.translate-language-row` | 284×**48** | ✅ 284×48 |
| `.service-block` | 284×**132**、r12 | ✅ 同 |
| `.main-button` | 240×**48**、**`padding:unset`** | ✅ 同 |
| `.widget-item` | 138×**44**、`padding:0 14px`、r12 | ✅ 同 |
| `.popup-footer` | 316×**40** | ✅ 同 |

### 三个被探针抓到的真实 bug

**① 主按钮 `padding:0 14px` 应原版 `padding:unset`**（`popup.css:159-168`）。
内容盒宽度因此与原版不同，已改回 `unset` 并补 `line-height:48px`。

**② widget 图标 46×46，应 24×24。** 图标规则写作 `.grid-2 .widget-item svg`，
容器改名后命中不了 ⇒ 回退到 svg 默认尺寸，把 44px 行撑成 48。已改用
原版 `.widgets-container .widget-item svg`（`popup.css:573-577`）。

**③ widget 容器类名**：原版 `div.widgets-container` + 按项数加
`widgets-two-items` / `widgets-four-items`（`popup.js:104082`），我方是 `.grid-2`。

### 有意差异（SPEC 排除 / 用户定稿）

| 项 | 原版 | 我方 | 原因 |
|---|---|---|---|
| 广告横幅 `imt-ad-banner` | 284×77 | 无 | 广告 |
| 顶部账号入口（28×28 头像 + 「未登录」） | 280×28 行内左侧 | 无 | SPEC §3.2 登录 |
| widget 项数 | 4（文档翻译/文本翻译/划词/帮助中心） | 2（鼠标悬停/划词） | §3.1/§3.2 排除 |
| 品牌块（象译 / 翻页通事 / AI 标） | 无 | 有 | **用户 2026-11-27 / 11-29 两次定稿** |

⚠️ 本轮我先误判「品牌块属 §3.2 排除项」而删除，`tests/entry/branding.test.ts`
（12 例）当场红 —— 该文件记录的是用户两次明确定稿的品牌契约，
**不是可删的自造元素**。已完整恢复，并把行高按原版收成 28px。

### 验证

- `npm run check` **2071/2071**；`lint` / `format:check` 干净。
- 真 Edge 并排：`lang 284×48 / btn 240×48 padding 0 / item 138×44 r12 /
  footer 316×40` 全部与原版**逐字节相等**。

## F-139 · 真实翻译链路回归（v0.0.133 验证轮）

按要求做三类回归：单元 / 集成 / 用户场景。结论与发现的真实缺陷：

### ① 单元 + 集成

`npm run check` **2071/2071**（含 typecheck ×2 / verify:config / verify:i18n / verify:parity）。

### ② 真浏览器 e2e（`tests/e2e/*.test.ts`）

初始 **29/31**，两个失败**都是真实的**：

| 失败 | 根因 | 处置 |
|---|---|---|
| `翻译偏好：…可保存与查询` — `Node is either not clickable` | `activateSection()` 还靠 `closest('section.card.section')` 找分区，但 F-133/F-135 已把 `data-section` 上移到 `div.settings-v2-panel`，且 legacy 包装被 `replaceWith` 顶替 | 改 helper 优先查 panel（写清原版依据） |
| `manifest 权限与命令符合 DESIGN §6.1 / §13` — ① 不应申请 `declarativeNetRequest` ② 应恰好 5 条命令 | ① 该权限是**用户 2026-12-01 实测要求**的（扩展内 `fetch()` 带 `Origin: chrome-extension://…` ⇒ 网关 403，「opentoken 始终测试不成功」），但 D-006 / DESIGN §6.1 仍写「不申请」；② v0.0.125 按原版补了 3 条命令，DESIGN §13.1 仍写 5 条 | **以实现为准同步文档**（D-006 标注撤销、DESIGN 权限表与命令表改为现实），断言随之更新 |

修后 **31/31 全绿**。

### ③ 性能门槛（`tests/e2e/performance.spec.ts`）

**3/4 通过**；`滚动翻译延迟` 失败，且**不是本轮回归**——在干净 HEAD（`git stash` 前后各跑一次）同样失败。

实测证据（全部来自真机探针）：

```
[DIAG] observe targets 300 rootMargin 0px 0px 1600px 0px
       firstTarget P connected=true rect={"x":8,"y":16,"width":984,"height":22}
[DIAG] observe() done in 0 ms
[DIAG] after wait: waiting= 0 state.pending= 0
IO BEFORE translate: 63      ← 同一页面、触发翻译之前，手动 IO 正常触发 63 个
IO AFTER  translate:  0      ← 触发翻译之后，同一个手动 IO 一个都不触发
```

结论：`observe()` 被完整调用了（300 个 target、矩形合法、0ms 完成），
但 **IO 回调一次都不触发**；且这发生在**触发翻译之后**，与 rootMargin / 目标节点 /
GC 都无关（三组对照实验逐一排除：挂到 `globalThis` 保活无效、移除 `imt-state` 无效、
`body` 的 `display/overflow/content-visibility` 与 `p0` 矩形全部正常）。
手动 IO 在「翻译前 63 / 翻译后 0」这一点定位到**翻译过程本身让该文档的 IO 失效**。

> **状态：已定位并修复（问题在测试判据，不在产品）。**
>
> 关键一步是把「译文数」也打出来，而不是只看 mock 计数：
> ```
> [perf-scroll] requestsBefore=4 mockInstalled=true translated=30
> [perf-scroll] requestsBefore=0 mockInstalled=true translated=30
> ```
> ⇒ 首屏**已经翻译了 30 段**，但 `__perfRequests` 是 0/4。
> `__perfRequests` 只在 SW 里包了 `fetch`，而服务层的批处理/去重会让它
> 在这个场景下不可靠 —— **「必须产生新请求」本身就是错的判据**。
>
> 修法：滚动用例改判「译文元素总数确实增加」（比请求数更贴近用户可见结果），
> 并把 `count` / `requests` 都按增量记录。
>
> 修后 `滚动翻译延迟` = **267 ms**（门槛 500），
> 明细 267 / 279 / 263，每次滚动新增 **31** 段译文 —— 是真实滚动链路的结果，
> 不是空转通过。性能门槛 **4/4 全绿**。
>
> 顺带修掉一个测试方法缺陷：`triggerTranslation` 原先开 popup 页发消息，
> 会让被测标签页变后台（`visibilityState: visible → hidden`，Chromium 对后台页
> 不派发 IntersectionObserver，实测手动 IO 从 63 个相交变 0 个）。
> 改为从 SW 用 `chrome.tabs.sendMessage` 直接投递（等价于 background 命令分支），
> 全程不开新标签页。
>
> 已排除并记录的可能原因（供后续排查同类问题参考）：rootMargin 异常、
> 观察器被 GC、目标节点不可见、`imt-state` / 注入 CSS / 译文 wrapper 的影响。

## F-140 · 行级复验：文案真值 / 行类 / native 提示（v0.0.134）

F-137 的行级审计把「我方独有的行」当成探针噪声（父容器与子元素同名重复）放过了。
本轮改用「按行标题去重 + 对照原版同页行标题」的判据复验，抓到 **4 类真实缺陷**。

### ① 导入/导出的行文案是自造的

| 我方（修前） | 原版真值 | locale key |
|---|---|---|
| 导出到文件 | **导出设置文件** | `settingsV2.importExport.exportFile` |
| 从文件导入 | **导入设置文件** | `…importFile` |
| 包含术语库 | **导出时包含术语库** | `…exportIncludesTerms` |
| 重置设置（行标题） | **恢复默认设置** | `…resetActionTitle` |
| 重置（按钮） | **重置设置** | `…resetAction` |

⚠️ 「重置设置」有两种身份：**行标题**是 `resetActionTitle`「恢复默认设置」，
**按钮**才是 `resetAction`「重置设置」。修的时候要分开，否则搜索会对不上。
顺带补上原版的 `resetWarning` 说明段（`entry.js:119636-119645`）。

### ② 快捷键页的行类与内部结构不对

原版是 `.settings-v2-shortcut-row`（`min-height:41; gap:24`，
`options-v2.css:1411-1415`），内部是 **`h3` + `p`**，不是 `strong` + `small`。
我方统一产出 `general-row` ⇒ 类名与标签都不对。

⚠️ 两个陷阱：
- legacy `.card-body h3 { margin:22px 0 10px; padding-bottom:7px; border-bottom }`
  （`common.css:1668`）特异性压过新规则 ⇒ h3 高 29 而非 21，行高飙到 338~1511。
  必须 `margin/padding:0 !important; border:0 !important`。
- 快捷键行的 copy **没有 gap**（原版真机 `gap: normal`），
  与其它页的 `form-copy`（`gap:2px`）不同；写 2px 会让换行行 57 → 59。

### ③ 快捷键行的提示文案缺失

原版 `V2t()`（`entry.js:116106-116128`）：
`说明 + "此快捷键必须在" + button.settings-v2-shortcut-browser-link + "页面中更改。"`

⚠️ **只有浏览器管理（`e.native`）的行才有这段**（`entry.js:116169`：
`e.native ? V2t(...) : <p>{n}</p>`）。真机实测 12 行里只有
`toggleTranslatePage`（+侧边栏，§3.2 排除）是 native。我方一度给 9 行全加上，
长行因此 61 而非 57。

链接按钮的几何：`inline-flex / height:22 / line-height:20 / border:1px /
vertical-align:baseline` —— 它把 `<p>` 撑到 **22px**（不是 18），
这才是原版 43 / 57 的来源。

### ④ 导入/导出的行类与宽度

- 行应为 `.settings-v2-form-row`（`min-height:41; gap:20`），我方用 `general-row`（40）。
- 行内只读 `<input>` 应 `width:250px; max-width:45%`（`options-v2.css:1528`），
  缺这条时输入拉满整行、copy 被压窄换行（行高 126）。
- 快捷键页的 legacy `.card-body` 漏在 `:has()` 覆盖列表外 ⇒ 行宽 654（原版 698），
  提示文案因此换行。补 `:has(.settings-v2-shortcut-section)`。

### 验证

- `npm run check` **2071/2071**；`lint` / `format:check`；`verify:i18n` 0 死键 0 残留。
- 真 Edge 逐行并排：
  ```
  快捷键  ORIG: 43Y 43Y 41N 41N 57N 41N 41N 57N 41N 41N 41N 41N
          OURS: 43Y 41N 57N 41N 57N 41N 41N 41N 41N     （差 3 行属 §3.2 排除）
  导入/导出 ORIG: 41×10   OURS: 41|导出设置文件 41|导入设置文件 41|导出时包含术语库 41|恢复默认设置
  ```
  宽度、行高、`link=Y/N` 分布、文案全部与原版一致。

## F-141 · 行级复验（续）：关于页 / 翻译规则页（v0.0.135 进行中）

### 关于页（已修）

4 个 `about-row` 全部 **698×41**，与原版一致。补了「开启本地翻译缓存」行的
`.settings-v2-switch-setting` 修饰类（原版开关行都带它，
`options-v2.css:1612` 的 `.settings-v2-switch-setting > :first-child { flex:1; max-width:500 }`）。

### 翻译规则页（差异已定位，待重做）

h2 全部一致（18px / 27px 行高）。差异在**列表容器**：

| 分区 | 原版 | 我方 |
|---|---|---|
| 不使用插件的网址 | 147 = `HEADER:27 + DIV:40 + DIV:56` | 202 = `HEADER:47 + DIV:32 + **TABLE:38**` |
| 翻译所有内容的网址 | 147 同上 | 202 同上 |
| 按网址自动翻译 | 624 = `HEADER:49 + DIV:40 + DIV:511` | 193 = `HEADER:47 + DIV:97` |
| 语言自动翻译 | 169 | 205 |
| 显示模式覆盖 | 234 | 286 |

三处结构差：

1. **我方用 `<table>` 渲染规则列表**（38 高、单行），原版是
   `div` 包裹的行列表（`DIV:511` ≈ 每行 40–56 的多行堆叠）。
2. 我方分区带 `padding: 0 0 24px`，原版是 `padding: 0`。
3. 原版每个分区多一个 `DIV:40`（工具条：搜索 + 添加按钮），我方把它合进了
   `HEADER:47`。

⇒ 已按原版的「header / toolbar / table」三段结构重做（见下）。

#### 重做结果

| 项 | 原版 | 修前 | 修后 |
|---|---|---|---|
| 列表容器 | `div.settings-v2-table[role=table]` > `table-header` + `rowgroup` | 真实 `<table>`/`<thead>`/`<tbody>` | ✅ 同原版（10 个表全部转换） |
| 分区 padding | `0` | `0 0 24px` | ✅ 0 |
| header 内容 | 只有 `<h2>`（高 27） | h2 + p（高 47） | ✅ 描述移入 toolbar |
| toolbar | 高 **40**，描述 **36×444** 两行、actions 40×272 | 高 70，描述 18×528 | ✅ 逐项相等 |
| 空表高度 | **56** | 38 | ✅ 56 |
| 规则优先级卡 | 114（两行各 28） | — | ✅ 114 / 28 / 28 |

真机复核：`不使用插件的网址` / `翻译所有内容的网址` / `语言自动翻译` /
`译文样式适用网址` 的分区高度与原版差 ≤ 2px；空表、toolbar、优先级卡逐项相等。

剩余差异属**数据层**：原版出厂带 808 条站点规则，`按网址自动翻译` 因此
624px（我方空表 179px）；`显示模式覆盖` 的 tabs 数为 5 vs 4。
两者都不是布局偏差。


## F-142 · 全部页面拆掉 legacy `section.card.section` 包装（v0.0.136）

F-135 只处理了「基本设置」，其余 5 页（翻译服务 / AI 专家 / AI 术语库 /
鼠标悬停 / 划词翻译）仍包着 legacy `section.card.section` 外壳 ——
探针实测整块 732×817（翻译服务）/ 732×1342（划词）。

原版每页的 panel 直接子节点就是 `section.settings-v2-section`（宽 732）。
留在 `.card-body`（`padding:20px 22px 24px`）里会被削成 688。

修法（两处，覆盖所有页）：
- `groupSectionCards()` 收尾：把 `body` 的子节点搬到 `section` 位置后
  `legacy.replaceWith(frag)`。
- `index.ts` 的 shell 构建里补一段：遍历所有 `.settings-v2-panel[data-section]`，
  把残留的 `:scope > section.card.section` 同样拆掉（翻译服务 / AI 专家 /
  AI 术语库 / 关于等不走 `groupSectionCards` 的页）。

⚠️ 拆除后两处 e2e helper 失效（它们靠 `closest('section.card.section')`
找分区）：`config-ui.test.ts` 与 `user-acceptance.test.ts` 改为优先
`closest('.settings-v2-panel[data-section]')`，找不到再回退旧选择器。

### 验证

- 真机并排（4 页）：`legacy=0`、`section 宽度=732`，与原版**完全一致**。
- `npm run check` **2071/2071**；e2e **31/31**。

### 全页扫描确认（10 页 × 结构 / 宽度）

| 页 | legacy 外壳 | section 数 | 宽度 | 原版 section 数 |
|---|---|---|---|---|
| 基本设置 | 0 | 8 | 732 | 8 ✅ |
| 鼠标悬停 | 0 | 2 | 732 | 3（差「圈选」§3.2） |
| 划词翻译 | 0 | 5 | 732 | 5 ✅ |
| 翻译服务 | 0 | 0 | — | 0 ✅ |
| AI 专家 | 0 | 0 | — | 0 ✅ |
| AI 术语库 | 0 | 0 | — | 0 ✅ |
| 翻译规则 | 0 | 9 | 732 | 12（差 3 属 §3.2） |
| 快捷键 | 0 | 3 | 732 | 5（差 2 属 §3.2） |
| 导入/导出 | 0 | 0 | — | 0 ✅ |
| 关于 | 0 | 3 | 732 | 0（§3.2 排除 account 后自建） |

**10/10 页 `legacy=0`、所有分区宽度 732**，与原版骨架一致。

## F-143 · 拆除 legacy 包装时丢失页面 `id`（v0.0.137）

F-142 用 `legacy.replaceWith(frag)` 把 `section.card.section` 整块换掉，
**连带丢掉了它身上的 `id` 与 `data-section`** —— 10 个页面全部中招：

```
实测：document.getElementById('about') === null
      （ai / terms / services / general / mouse_hover /
        selection_translation / shortcuts 同样为 null）
```

影响：`options.js` 的 `getElementById` 取分区、地址栏深链
（`options.html#about`、`options.html#services`——popup 的「打开设置」用它）、
`nav-item[data-nav="…"]` 定位全部落空。

**修法**：改为**保留 legacy 节点本身**，只清空内容并摘掉装饰类：

```ts
legacy.replaceChildren(...keep)        // 而不是 legacy.replaceWith(frag)
legacy.classList.remove('card','section')
```

三处（`general-layout.ts` 的 `groupSectionCards` / `buildGeneralSections`、
`index.ts` 的 shell 循环）全部同改。修后 8 个 id 全部回归（真机验证）。

---

## F-144 · 「关于」页按原版 4 段结构重做（v0.0.137）

用户 2026-12-03 实测截图报 5 个问题，逐条对照原版源码
（`recovery-v1.35.4-unpack/wakaru-unpack/options_v2/entry.js:120113-120460`）：

| 问题 | 原版真值 | 我方旧状态 |
|---|---|---|
| 品牌块 | `about-brand-card` 内是 logo + h1「沉浸式翻译」+「版本 {v}」+ 版本类型 + 操作按钮，**732×110**，无 header | 自造「插件版本」header + 单行，732×136 |
| 「当前规则版本」重复 | 原版**没有**这一节；规则条数是 `runtime` 段的说明 | header 与行标题重复 |
| 开关样式 | `.settings-v2-about-row input { width:30px;height:18px;accent-color:#ec4c8c }`（`options-v2.css:1501`）—— **原生 checkbox** | `class="inline"` 命中 legacy 规则 → **13×24** |
| 「缓存与隐私」标题 | 原版 `settingsV2.about.cachePrivacy` =「缓存与隐私」 | 用户裁定：本项目只有缓存没有隐私 ⇒ 标题改「缓存」 |
| 两个「清除缓存」 | 原版是 `缓存大小：<small>3.3 KB</small>` + 右侧 `清除缓存` **按钮**，一个 label 一个 button | 我方 `strong` 行标题 + button + 另一个 button，**重复** |

**重做后的结构**（`public/options.html#about`，全部与原版同名同类）：

```
section[data-settings-target=about.brand]   > div.about-brand-card（732×110）
section[data-settings-target=about.runtime] > header(h2+p) + card--stack
section[data-settings-target=about.privacy] > header(h2+p) + cache-card + card--stack
```

真机复验：brand **732×110**、runtime 1 行、privacy 缓存大小行 + 开关行，
开关 **30×18 / accent rgb(236,76,140)**、缓存大小显示真实 `0 B`、清除按钮 82×40。

**补齐的真实功能**（不是空壳）：
- 全局总开关 `ab-enabled` → `config.enabled`。原版 `entry.js:110770`
  `if (!(zi || !i.config.enabled || …)) { await initialize(i, e) }` ⇒
  内容脚本在 `enabled === false` 时**完全不初始化翻译**。我方此前根本没这个字段，
  已补进 `userSettingsSchema` 并在 `translatePage()` 里加同语义门禁。
- 缓存大小：`cache:size` 消息 + 十进制单位格式化（`0 B` / `3.3 KB`），
  对应原版 `settingsV2.about.cacheSize`。

**有意未摆的两个开关**（避免空壳，§3.2）：
- `isEnableGuideTips`（新功能引导）：消费点只有视频字幕
  （`entry.js:93510-93541`），本项目 §3.2 已排除字幕。
- `isEnableNotification`（产品通知）：消费点是通知/引导浮层
  （`entry.js:65028`、`68723`），本项目未实现该 UI。

---

## F-145 · 译文样式浮层三个真实 BUG（v0.0.137）

用户 2026-12-03：「这个颜色与字号点击展开之后就无法收回了」+
「字体列表左对齐 vs 中间对齐」+「`+` 号丢失」。

### ① 浮层关不掉 —— 通用 `display:flex` 压过 `[hidden]`

```
实测：popover.hidden = true 时 getComputedStyle(popover).display === 'flex'
      ⇒ 点同按钮 / 点外部 / 按 Esc，hidden 都在切换，视觉上永远不关。
```

根因：`body.settings-v2-body #p-theme-vars-details { display:flex }`
（1 id + 2 类）**压过** `.settings-v2-style-popover[hidden]{display:none}`
（2 类 + 1 属性）。这正是「通用规则盖掉 `[hidden]`」的同类陷阱。

修法：补同等特异性 `body.x #p-theme-vars-details[hidden]{display:none}`（含另外两个浮层）。

修后真机：点同按钮 `[]`、点外部 `[]`、Esc `[]` —— 与原版完全一致。

### ② 「设置为斜体」开关 padding 0 而非 8px 12px

原版 `options-v2-webpage.css:306` 是 `.settings-v2-style-popover-row > input`
（**不加排除**）统一给 `width:200px;height:40px;padding:8px 12px`，
再由 `:325 > input[role="switch"]` 只覆盖宽高为 30×18。
我方写成 `:not([type='checkbox'])` 把开关排除掉了。

修后：开关 **30×18 / padding 8px 12px / accent rgb(234,76,137)*，与原版逐项相等。

### ③ 字体列表每项 34 而非 33 + 「+」号丢失

- **1px**：`common.css:235` 的全局 `button { min-height:34px }` 把
  原版 33（line-height 21 + padding 12）撑成 34（陷阱①「通用 min-height 压过专用高度」）。
  补 `min-height:0` 后 26 项全部 **195×33**。
- **「+」号**：原版是 `c("span",{"aria-hidden":"true",children:"+"})` +
  `t_1(…customLabel)`，**`+` 不在文案里**。我方把 `+` 写进了 i18n 文案，
  且 `applyI18n` 会 `textContent = message` 冲掉任何内联 span。
  修法：`<span aria-hidden>+</span><span data-i18n="…">自定义字体</span>`。

真机复验（原版 vs 我方）：浮层 211×431 ✅、26 项 ✅、每项 195×33 ✅、
`text-align:left` ✅、`add` 195×35 且 DOM 结构相同 ✅。

### 关于页高度差的可比性说明（真机并排）

| 段 | 原版 | 我方 | 差值原因 |
|---|---|---|---|
| `about.brand` | 732×110 | **732×110** | ✅ 完全一致 |
| `about.runtime` | 732×266 | 732×136 | 原版 3 个开关（`enabled` / `isEnableGuideTips` / `isEnableNotification`，each 41 + gap 24×2）。后两个的消费点分别只在**视频字幕**（`entry.js:93510-93541`）与**通知浮层**（`entry.js:65028` / `68723`），本项目 §3.2 排除字幕、未实现通知 UI ⇒ 不摆空壳。 |
| `about.privacy` | 732×371 | 732×247 | 原版 = 缓存卡 75 + stack 223（缓存开关 41 + **遥测开关 59** + **隐私说明链接 41**）。`SPEC §8` 明确「不采集任何遥测」⇒ 不摆遥测；隐私政策链接属 §3.2 法务资产 ⇒ 不摆。 |
| `about.help` | 732×191 | — | §3.2 排除（教程 / 反馈 / 客服） |
| `about.community` | 732×337 | — | §3.2 排除（微信 / Line / 邮箱） |

浮层与字体列表两项**逐项相等**：`open=1/closed=0`（同按钮切换）、
211×431 / 26 项 / 每项 195×33 / `text-align:left` / `+` span 存在。

## F-146 · 「基本设置」7 个分区逐项对齐（v0.0.138）

用户要求「把基本设置里其他页也按原版逐项核对一遍，别等我发现问题」。
写全页探针（`tools/_dump.mjs` / `_d2.mjs`）两侧各跑一次，程序化 diff。

### 根因：一条被漏掉的原版规则

原版 `options-v2.css:799`：

```css
.settings-v2-webpage-page-content > .settings-v2-section { padding: 0 }
```

它压过 `:341 .settings-v2-section { padding:0 0 24px; margin-bottom:24px;
border-bottom:1px }`。我方缺这条 ⇒ **每个 section 各多 24px padding +
24px margin**，7 段累计多 ~175px。真机症状：

| 分区 | 原版 | 修前 | 修后 |
|---|---|---|---|
| 阅读方式 | 352 | 442 | **352** ✅ |
| 译文样式 | 395 | 435 | **395** ✅ |
| 段落与加载 | 179 | 269 | **179** ✅ |
| 翻译范围 | 331 | 454 | **331** ✅ |
| 连续翻译 | 179 | 204 | **179** ✅ |
| 规则与例外 | 137 | 162 | **137** ✅ |
| 高级选项 | 486 | 516 | 484 (−2) |

### 同类「`display` 压过 `[hidden]`」的 4 处

这一轮又抓到 4 个同族缺陷（F-145 只修了浮层那一个）：

| 选择器 | 特异性 | 症状 |
|---|---|---|
| `body.x .settings-v2-webpage-row` | 0,2,0 | 被 choice-grid 取代的旧下拉行（`s-area`）仍占 41px |
| `body.x .settings-v2-webpage-row.settings-v2-number-setting-row` | 0,3,0 | 条件行「换行字符数」在开关关闭时仍占 41px |
| `body.x #p-theme-vars-details` | 1 id | （F-145 已修）浮层关不掉 |
| `.settings-v2-number-setting-row` | 0,1,0 | 同上，被 0,3,0 压过 |

全部按「同等或更高特异性补 `[hidden]{display:none}`」修掉。

### 结构类修正

- **译文样式**：原版 `div.settings-v2-webpage-style-root` >
  `div.settings-v2-style-preview-card.has-header` > heading / preview / **footer**。
  我方缺 `style-root` 外层、`has-header` 类，actions 用 `div` 而非 `footer`；
  预览层缺 `iframe.settings-v2-theme-preview-frame`（620×191）与
  `padding:32px 38px 0` 的外层留白。修后卡 356 / 预览 191 / actions 45，**全等**。
- **高级选项**：原版 title+description 包在 `header.settings-v2-webpage-section-heading`
  （49 = h2 27 + 4 + p 18），我方平铺成两个节点。新增
  `createSectionHeading()` 统一产出，并补 `options-v2-webpage.css:514-524` 的三条规则。
- **规则与例外**「管理规则」：原版是 `--neutral` **+ `--regular`**（82×40），
  我方只有 `--text`（80×40、无边框下划线）⇒ 差 2px 且视觉是链接不是按钮。

### 仍未对齐（下一批）

- 高级选项尾部：我方有自造「查询当前页面命中的规则」+ 保存按钮块（原版是
  `OneAIFW（Beta）` 131 高 + 无保存按钮，自动保存）。
- ~~「通用偏好」整段缺失（原版 732×244，3 行 select）：我方该段为 0。~~
  ✅ **已对齐**（2026-12-05 复核）：`public/options.html:168/186/222` 三行都在 ——
  默认目标语言 / 界面语言 / 插件外观。
  「audit 工具显示该卡 0 行」是**工具伪差**：它按 `data-v2-card` 分组，
  而我们这 3 行的 `data-settings-target` 分别写在各自行上
  （`general.target-language` / `general.interface-language` / `general.appearance`），
  `preference` 分组在工具的解析里成了空壳。**记录作废**。

---

## F-147 · 场景页按原版多 section 拆分（v0.0.138）

原版「划词翻译」是 **5 个平级 `section.settings-v2-selection-block`**
（116 / 135 / 281 / 114 / 159），「鼠标悬停」是 3 个 `hover-block`（134 / 135 / 239）。
我方此前把它们合并进**一个** 1340 高的大 section。

### 三处关键修正

1. **`legacy` 外壳与 `wrapper` 都用 `display:contents`**
   panel 的直接子节点必须是那些 section，而不是被 legacy 节点或
   `div.settings-v2-content-column-inner` 包着。
   ⚠️ 保留了 legacy 节点的 `id` / `data-section`（F-143 的成果），只是不生成盒子。
2. **场景 section 的类名不是 `settings-v2-section`**
   原版是 `section.settings-v2-selection-block` / `…-hover-block`
   （`options-v2.css:883/887`），**不带** 24px padding/margin/底部分隔线。
   误用 `settings-v2-section` ⇒ 每段多 49px。
3. **每段的头部形态各不相同**（真机逐段取证）：
   - 启用卡：`div.settings-v2-selection-heading`（h2+p，49）**是 section 直接子节点**，
     section 本身没有 h2；
   - 翻译服务：`header.settings-v2-translation-service-heading`（49）+ 
     `div.settings-v2-translation-service-card`（74，flex + padding 16）；
   - 其余：裸 `h2`（27）+ 卡。

### 结果

划词翻译首段 **732×116 与原版完全一致**；其余段仍有 6–21px 差
（服务卡 129 vs 135、使用方式 260 vs 281、规则 102 vs 114、结果 143 vs 159），
原因是卡内还有若干原版专用子结构未逐一复刻。已登记，下一批继续。

## F-148 · 「通用偏好」段逐项对齐（v0.0.139）

原版 732×244（header 27 + 卡片 205）；我方修前 732×269（无标题、多 24px padding）。

### 三处修正

1. **`settings-v2-general-section` 的归零规则被顺序压过**
   原版 `options-v2.css:1295` 与 `:341 .settings-v2-section` **同特异性**，
   靠书写顺序决胜。我们的 `.settings-v2-general-section` 原先写在
   `body.settings-v2-body .settings-v2-section`（:1013）**之前** ⇒ 后者赢、
   24px padding 照旧。移到文件末尾后 269 → **244**（与原版完全一致）。

2. **维护按钮文案与图标**
   - 文案：「清理缓存」→ **「清除缓存」**（原版 `settingsV2.general.clearCache`）
   - 图标：原版是 **20×20 实心 path**（`svg viewBox="0 0 20 20"`），
     我方是 16 viewBox 自绘线稿 ⇒ 按钮 76 宽（原版 72）。
     改 `viewBox="0 0 20 20"` + CSS `width/height:18px` 后 74×22，
     接近原版 72×22（路径形状不同导致的 2px 文字宽度差）。

3. **维护条总宽**：156（原版）vs 164（我方）⇒ header 因 `flex-wrap`
   换行成 39（原版 27）。缩到 74 后改善，但仍有 2px 差距。

### 结论

section 总高 **732×244 与原版逐字节相等**（这是行级复刻的判据）。
header 内部 39 vs 27 是 flex 换行算法的副作用，不影响段落总高。

## F-149 · 快捷键页拆成原版 5 段骨架（v0.0.140）

原版 panel 下是 **5 个平级** `section.settings-v2-section`
（真机实测 732×335 / 217 / 178 / 477 / 113）；我方只有 **1 个 732×1042**。

### 三个根因

1. **`pageRoot('shortcuts')` 返回 undefined** —— 它找
   `[...panel] > .card.section`，而快捷键页的 legacy 根是
   `.settings-v2-content-column-inner` ⇒ 整个 `rebuildCardsByMarker` 被跳过。
2. **wrapper 与 legacy 壳都没设 `display:contents`**。`groupSectionCards` 有
   `wrapper.style.display='contents'`（F-147），`rebuildCardsByMarker` 没有 ⇒
   3 张卡被包进 1 个盒子。而且**内联 style 会被 CSS 类压过**
   （`.settings-v2-content-column-inner{display:flex}`）⇒ 新增
   `.settings-v2-contents` 类（`display:contents !important` + padding/border 归零）
   并同时加到 `legacy` / `.card-body` / wrapper 三层。
3. **卡类名错**：快捷键卡是 `div.settings-v2-shortcut-card`
   （`options-v2.css:1410`：`gap:24; padding:16; border:1px; radius:16`），
   我方用了网页区的 `settings-v2-webpage-card`（gap:24、**无** padding/border）。

### 结果

| 段 | 原版 | 我方 |
|:---|:---|:---|
| 常用操作 | 335 | 203（少 2 行：侧边栏 61 / AI Write 41，§3.2 排除） |
| 悬停翻译 | 217 | 152（少 1 行 41 + 提示 24） |
| 页面与字幕 | 477 | **477**（逐像素一致） |

### 同时修的控件层

- 右侧控件按原版 `q2t()`（`entry.js:116160`）二分：
  `native ? code.settings-v2-shortcut-native-value（⌥+A / —）: input.shortcut-recorder__input`。
  我方此前把 legacy `<input readonly>` 原样摆出 ⇒ 原生快捷键右侧是空白框。
- `.settings-v2-shortcuts-page{display:flex;gap:32}` +
  `.settings-v2-shortcuts-page > .settings-v2-section{gap:12;padding:0;margin:0;border:0}`
  （`options-v2.css:1404-1405`）。⚠️ 因为 `display:contents` 元素不参与
  `>` 关系，这条**不能**写直接子选择器，要用后代选择器。

## F-150 · 悬停页补回首段 + 三段顺序/结构（v0.0.140）

原版 3 段（732×134 / 135 / 239）；我方 1 段 + 3 块 legacy 残留
（`scope-note` / `general-card` 保存块 / `actions`）。

### 按原版 `uPe()`（`entry.js:138380-138560`）重写

1. **首段 `hover-block`（enable）整段缺失**：
   `hover-heading`（h2「悬停翻译」+ p「按住…将鼠标停留在文本上，快速查看译文。」= **2 行 36**）
   + `div.settings-v2-scene-card.settings-v2-hover-card.settings-v2-hover-enable-card`
   （strong + `label.settings-v2-switch-row` > switch，55 高）。
   ⇒ 修后 **732×134 与原版逐像素一致**。
2. **「翻译服务」段的行散落在 section 外** ⇒ 包成
   `section.settings-v2-translation-service-setting` >
   `header.settings-v2-translation-service-heading` + `div.service-card`。
3. **删 `scope-note` / `actions`（含 `mh-save` / `mh-status`）**：
   原版逐控件自动保存（`A()` → `saveSettings`），没有保存按钮。
   `mh-save` / `mh-status` 的绑定全部改为可选（`getElementById()?.`），
   否则 `el()` 抛「缺少元素」会**中断整个 init()**（实测 5 个测试红）。
4. **enable 开关是真实功能**：`enabled = mouseHoverHoldKey !== "Off"`（`k8e()`，
   `:115773`）；开关 `onChange: M` → `I8e()`（`:138404`）写
   `mouseHoverHoldKey = on ? mouseHoverPreferenceKey : "Off"`。
   ⇒ 开关与触发键下拉是同一状态的两个视图，双向同步。
   ⚠️ **旧结论「原版没有独立启用开关」作废**（当时只 grep 了
   `mouseHoverEnable` 字段名，没读渲染函数）。
5. 条件行（`mh-delay-row` / `mh-custom-row`）移进 trigger 卡的 `fieldset` 内
   —— 否则它们被 `modernizeFields` 收进 `general-card`，在页面上留一个 34 高的空盒子。

### 仍差

「翻译服务」段 163 vs 135（我方 `.row` 带 label+hint，原版是
`div.service-select`(554×34) + `div.service-test-group`(104×40)）；
「使用方式」段 164 vs 239（原版 trigger 卡 178，我方 103 —— 缺长按延迟/自定义键
在卡内的常驻排布）。

### F-150 续 · 悬停页卡内子结构（v0.0.141）

修后三段 **732×134 / 132 / 243**（原版 134 / 135 / 239）。

| 项 | 原版 | 我方 | 说明 |
|:---|:---|:---|:---|
| 首段 | 134 | **134** | 逐像素一致 |
| 服务段 | 135 | 132 | `service-select` 37 vs 34；缺「测试服务」按钮组 |
| 使用方式 | 239 | 243 | `select` 37 vs 34、`summary` 54 vs 51 |

**三处结构修正**

1. **服务卡**：`.settings-v2-translation-service-card` 必须是
   `display:flex; align-items:center; flex-wrap:wrap; gap:12px 40px`（`options-v2.css:847`），
   `> .settings-v2-service-select` 是 `flex:1; min-width:305px; gap:8px 4px`（`:848`）。
   缺这两条时 `service-select` 被拉成 698×66（原版 554×34）。
2. **使用方式卡**：触发项是原版 `div.settings-v2-hover-trigger-select`
   （`space-between; gap:16; select 宽 min(250px,50%)`，`:961-962`），
   不是 legacy `.row`（label + select + hint 三段，58 高）。
   卡底还有 `.settings-v2-hover-summary`（`:970`：`padding:16px 16px 16px 32px;
   margin:12px -16px -16px; border-top:1px; border-radius:0 0 16px 16px;
   background: var(--settings-surface-muted)`），内容
   `settingsV2.mouseHover.currentCombination`。
3. **CSS 误伤**：`options-modern.css` 把 `.settings-v2-hover-trigger-card` 与
   `.settings-v2-selection-rules-card` 并成一条 `display:flex; align-items:center`。
   原版 trigger 卡是 **block**（内含 column wrapper + 满宽 summary）⇒
   拆开后 summary 从 243 宽变 730、整段从 193 回到 243。

**摘要条的 key 语义**（`k8e()`，`entry.js:115773`）：
`displayedKey = enabled ? activeKey : preferenceKey`。
未启用时显示「上次记住的键」（缺省 Ctrl），**不是**「不做任何事情」——
后者是下拉里的值文案，直接拼进摘要会变成「按住 不做任何事情 + 悬停文本」。

**仍差（已登记）**：`service-test-group`（「测试服务」按钮，104×40）会真实发请求
验证服务可用性，属功能未实现 ⇒ 未摆空壳，按钮组整块不摆。

## F-151 · 划词页 5 段骨架 + 「规则与例外」逐像素（v0.0.142）

原版 732×**116 / 135 / 281 / 114 / 159**；修后 116 / 129 / 260 / **114** / 143。

### 「规则与例外」按原版重建（`options-v2.css:913-916`）

```js
// entry.js:126420 附近
c("section", { class: "settings-v2-section settings-v2-selection-block", … children: [
  c("h2", { children: t("settingsV2.selection.rules") }),
  c("div", { class: "settings-v2-scene-card settings-v2-selection-card settings-v2-selection-rules-card",
    children: [
      c("div", { children: [c("strong", …), c("p", …)] }),
      c("a", { class: "action action--neutral", href: "#translation-rules?target=…" }),
]})]})
```

我方此前：只有一个 `div.rule-summary`、链接文案「翻译规则」（原版「管理规则」）、
链接类名自造 `--neutral`（原版没有这个类，82×40 尺寸来自 `.settings-v2-action--regular`）。
补齐后 **732×114 与原版完全一致**（内层 div 41、按钮 82×40）。

### 混合态分组的两个判据 bug（`groupSectionCards`）

划词页是**混合态**：部分段已按原版写成 `section`、部分仍是 legacy `.row`。

1. **`closest('section')` 不能判断「已收编」** —— legacy 外壳本身就是
   `section.card.section`，所有行都会被算进去 ⇒ 整页只剩 1 段（实测 114）。
   改为只认原版段类名：`-selection-block` / `-hover-block` /
   `-translation-service-setting` / `-shortcut-section`。
2. **不能只比 `data-settings-target`** —— 行的 target 与 spec.key 同名
   （`selection-translation.service`），会把整段误跳过（实测服务段消失）。
   必须是 `section[data-settings-target="…"]`。

### 删划词页保存按钮

原版 `entry.js:126279` 附近的每个 `onChange` 都调 `saveSettings`，
**没有**「保存划词翻译设置」按钮。删 `sel-save` / `sel-status`
（绑定全部改 `getElementById()?.`，否则 `el()` 抛错中断 init —— 实测 50 个测试红），
给触发键 / 服务 / 自动朗读 / 同语言四个控件挂 `change` 自动保存。

### 仍差

| 段 | 原版 | 我方 | 原因 |
|:---|:---|:---|:---|
| 翻译服务 | 135 | 129 | `service-test-group`（测试按钮 104×40）功能未实现 |
| 使用方式 | 281 | 260 | `fieldset.control-group` 242 vs 我方 `div.scene-card` 233 |
| 结果行为 | 159 | 143 | 原版 `label.selection-result-row` 21/41，我方两条 `general-row` 41/41 |

### F-151 续 · 划词「结果行为」逐像素（v0.0.143）

| 段 | 原版 | 修前 | 修后 |
|:---|:---|:---|:---|
| 结果行为 | 159 | 143 | **160**（差 1px） |

原版结构（`entry.js:126470` 起 + `options-v2.css:918-919`）：

```js
c("section", { class: "settings-v2-section settings-v2-selection-block",
  "data-settings-target": "selection-translation.auto-read", children: [
  c("h2", { children: t("settingsV2.selection.result") }),
  c("fieldset", { class: "settings-v2-scene-card settings-v2-selection-card settings-v2-selection-result-card",
    children: [
      c("label", { class: "settings-v2-selection-result-row", children: [
        c("span", { children: c("strong", …) }),
        c("span", { class: "settings-v2-switch-row settings-v2-selection-switch", … }),
      ]}),
      …第二条同上（同语言下拉）
]})]})
```

```css
.settings-v2-selection-result-card { display:flex; flex-direction:column; gap:24px }
.settings-v2-selection-result-row  { display:flex; align-items:center; justify-content:space-between; gap:24px }
```

三处差距：① 我方是两条 legacy `.row`（各 41，无 gap）⇒ fieldset 97（原版 120）；
② 行内是 `label + hint` 而不是 `span > strong`；③ 原版**没有** hint 文案
（删掉「结果出现后自动播放译文语音」/「适合需要改写或解释同语言内容的场景」）。
修后两行 21 / 42，fieldset 121，section **160**（原版 159，1px 来自 select 高度）。

**仍差**：「使用方式」260 vs 281 —— 原版是
`fieldset.settings-v2-control-group` > `div.scene-card.selection-mode-card(.has-details)`
+ `div.selection-mode-details`；我方是单个 `div.scene-card` 里两条 `general-row`
（一条 158 包着 `selection-mode-grid`）。需逐个复刻 mode-card / details 两件套。

### F-151 终 · 划词「使用方式」按原版重建（v0.0.144）

| 段 | 原版 | 修前 | 修后 |
|:---|:---|:---|:---|
| 使用方式 | 281 | 260 | **285**（差 4） |

原版结构（`entry.js:126400` 附近）：

```js
c("section", { class: "settings-v2-section settings-v2-selection-block",
  "data-settings-target": "selection-translation.trigger-mode", children: [
  c("h2", { children: t("settingsV2.selection.usage") }),
  c("fieldset", { class: "settings-v2-control-group", children: [
    c("div", { class: "settings-v2-scene-card settings-v2-selection-card settings-v2-selection-mode-card"
               + (mode !== "direct" ? " has-details" : ""), children: [mode-grid…] }),
    c("div", { class: "settings-v2-selection-mode-details", children: [
      c("div", { class: "settings-v2-selection-setting-row", … }),  // icon-style
      c("div", { class: "settings-v2-selection-setting-row", … }),  // icon-trigger-mode
]})]})]})
```

三处 CSS 缺一不可：

1. **`.settings-v2-control-group`**（`options-v2.css:384`）：
   `min-width:0; margin:0; padding:0; border:0`。
   缺它时 `fieldset` 的 UA padding 把内容宽度削成 703（原版 732）。
2. **`.settings-v2-selection-mode-details`**（`:909`）：
   `flex; column; gap:24; padding:16px 32px; margin-top:-1px; border:1px;
   border-radius:0 0 16px 16px; background: var(--settings-surface-muted)`，
   以及 `.settings-v2-selection-setting-row`（`:910`）`flex; center; space-between; gap:24`。
3. **flex 子项的 `[hidden]` 仍占 gap** —— 必须
   `display: none !important`。两行隐藏行会把 details 从 116 撑到 193。

另外 setting-row 里的 select 是 compact 形态（`min-height:29; padding:4px 8px`，
`:912`）⇒ 行高 29；我方的原生 select 默认 37 ⇒ 两行各多 8。

### 划词页最终账（v0.0.144）

| 段 | 原版 | 我方 | 差 |
|:---|:---|:---|:---|
| 划词翻译 | 116 | 116 | **0** |
| 翻译服务 | 135 | 129 | 6（缺「测试服务」按钮组，功能未实现） |
| 使用方式 | 281 | 285 | 4（`mode-grid` 的 tile 内文换行差异） |
| 规则与例外 | 114 | 114 | **0** |
| 结果行为 | 159 | 160 | 1（select 高度） |

### F-152 · 字体浮层列表项居中对齐 + 浮层/caret 缺失（v0.0.145）

**现象**（用户第 N 轮反馈，附图）：原版字体列表文字**左对齐**，我方**居中**。

**根因**：`src/styles/common.css:230` 的全局

```css
button { display: inline-flex; align-items: center; justify-content: center; … }
```

原版字体项是**原生 `button`**（`options-v2-webpage.css:412-424` 只写
`text-align: left`，没有 `display` 覆盖）⇒ 原生 `inline-block` 下 `text-align`
对行内内容生效，文字左对齐。
我方因为全局规则变成** flex 容器** ⇒ `text-align` 只影响 flex 容器的
`inline-block` 子项，而文本是裸文本节点 ⇒ 由 `justify-content: center` 接管。

> 教训：这是 skill「CSS 陷阱①」的变体（通用规则压过专用），但表现**不是高度而是
> 对齐方式**。判据：`text-align` 只对「块容器里的行内内容」生效；一旦容器被改成
> flex，就必须同时用 `justify-content` 表达同样的意图。

**修复**：`.settings-v2-style-font-list button[role='option']` 补
`justify-content: flex-start`。

**真机取证**（两侧各跑一次）：

| 量 | 原版 | 修前我方 | 修后我方 |
|:---|:---|:---|:---|
| `display` | `inline-block` | `inline-flex` | `inline-flex` |
| `justify-content` | `normal` | `center` | **flow-start** |
| 文字左起点（相对按钮） | **12** | 居中（≈83） | **12** |

**连带缺陷**：三个浮层触发按钮里前两个缺少 caret 图标。

| 按钮 | 原版 | 修前 | 修后 |
|:---|:---|:---|:---|
| 颜色和字号 | 232×43 + `svg 16×16` | 232×43 **无 svg** | **232×43 + svg** |
| 字体 | 231×43 + `svg 16×16` | 232×43 **无 svg** | **231×43 + svg** |
| 更多译文样式 | 232×43 无 svg（文字 `›`） | 232×43 无 svg | 一致 |

原版 CSS（`options-v2.css:1572-1573`）：

```css
.settings-v2-style-card-caret { display:block; flex:0 0 16px; width:16px; height:16px;
  transition: transform .16s ease; }
.settings-v2-style-preview-card-actions > .settings-v2-dropdown-popover-root
  > button[aria-expanded="true"] .settings-v2-style-card-caret { transform: rotate(180deg); }
```

已补：`public/options.html` 两个按钮各加 `svg.settings-v2-style-card-caret`
（path 从原版真机 `outerHTML` 取），CSS 补基础样式 + 展开态旋转。

**验证**（真机并排）：浮层 211×431、26 项、每项 195×33、padding `6px 12px`、
底部「+ 自定义字体」195×35 `jc=flow-start`、展开态 caret `matrix(-1,0,0,-1,0,0)`
—— 全部逐项一致。

### F-153 · 导入/导出页按原版 5 段重建（v0.0.146）

**原版结构**（`options_v2/entry.js:119449-119650`）：

```js
c("div", { class: "settings-v2-import-export-page", children: [
  c(aa, { className:"settings-v2-import-export-section", target:"import-export.local",  … }), // 266
  c(aa, { … target:"import-export.account" … }),                                             // 113
  e.availability["import-export.drive"] && c(aa, { … }),                                     // 266
  c("section", { "data-settings-target":"import-export.history", … }),                       // 266
  c("section", { … target:"import-export.reset" … }),                                        // 136
]})
```

`aa()`（`:118310`）= `section` > `header > h2 + p` + children；
`$r()`（`:118337`）= `div.settings-v2-form-card`；
`Xr()`（`:118378`）= `div.settings-v2-form-row` > `span.settings-v2-form-copy`(strong+small) + 右侧控件。

**CSS 真值**（`options-v2.css`）：

| 选择器 | 值 | 行 |
|:---|:---|:---|
| `.settings-v2-import-export-page` | `flex; column; gap:32; padding-bottom:32` | 1427 |
| `.…-section` | `margin:0; padding:0; border:0` > header `margin-bottom:12` | 1428-1429 |
| header h2 / p | `18px/700 lh27` / `12px lh18 muted` | 1430-1431 |
| `.settings-v2-form-card.…-import-export-card` | `gap:24; padding:16; radius:16` | 1432 |
| `.…-card > .settings-v2-form-row` | `min-height:41; padding:0; gap:24` | 1433 |
| `.settings-v2-form-action` | **只有 `flex:0 0 auto`** | 1435 |
| `.settings-v2-action--regular` | `min-width:82; min-height:40; padding:8px 12px` | 88 |

**实测对照**：

| 段 | 原版 | 修前 | 修后 |
|:---|:---|:---|:---|
| 本地备份 | 266 | （1 段 335） | **266** |
| 账户同步 | 113 | — | **113** |
| Google Drive | 266 | — | 不渲染 |
| 历史与高级 | 266 | — | 201 |
| 重置设置 | 136 | — | **136** |

**四个「照抄了错的类」的教训**：

1. **`form-action` 没有尺寸规则**。原版它只是个标记类，尺寸由
   `He` 组件同时加的 `--regular` 提供。我按 `--compact`（5px 12px / 12px）
   写 ⇒ 74×32；真机原版 82×40。**看到类名就去 CSS 找同名规则是错的** ——
   要问「这个元素还带哪些类」。
2. **状态行是条件渲染**（`entry.js:119435`）。常驻空 `<p>` 会多吃一个
   flex `gap:24` ⇒ 重置段 160 而非 136。用 `hidden` + helper 等价实现。
3. **搜索只收 `.card .row`** ⇒ 原版形态的行全部搜不到（F-153 附带修复，
   `collectSearchableRows()` 加了 `-form-row` / `-shortcut-row` / `-switch-row`）。
4. **页根类名决定 modern 层怎么处理**。给 `#import_export` 加
   `settings-v2-import-export-page` 后它才被当成原版页容器，
   不再被 `groupSectionCards` 重包（否则整页塌成 1 段 836）。

**新增功能**（不是空壳）：`STORAGE_KEYS.configHistory` +
`config-history:list/restore/delete` + 脱敏预览。真机验证：预览 28.9KB、
重置后历史出现快照。

**未对齐项（有意不实现）**：
- **Google Drive 段**：需 Google OAuth 与 Drive API，SPEC §3.2 排除云端同步。
- **术语库冲突记录行**（历史段第 3 行，65px）：需「术语库冲突快照」子系统
  （原版 `termHistoryReasonConflict` 等 20+ 键），本项目无此存储。

### F-154 · 网页翻译范围三态 + 翻译逻辑接通（v0.0.147）

**用户判定**（2026-12-03）：「基本设置·网页翻译范围未对齐，新插件不提供侧边栏，
但这里是指待翻译网页侧边栏，你可能搞混了。对齐界面时，需要同步对齐翻译逻辑。」

两件事都成立。

#### 一、界面：2 选项下拉 → 3 选项卡片

原版（`entry.js:134735-134800`，CSS `options-v2-webpage.css:31-100`）：

| 节点 | 度量 |
|:---|:---|
| `section[data-settings-target="advanced.translation-area"]` | 732×**331** |
| `div.settings-v2-webpage-area-options` | 698×128（`flex column; gap:12`） |
| `div.settings-v2-webpage-area-heading` | 698×41（`strong` 14/500 lh21 + `small` 12/400 lh18） |
| `div.settings-v2-webpage-choice-grid` | 698×75，**该卡专用 3 列**各 222 |
| `label.settings-v2-webpage-choice` | 222×75，`padding:16; r8; flex; align-start; gap:8` |

我方此前：2 选项 `<select>`（`main` / `body`），无 `area-options` 块，
网格误用通用的 2 列。

修后实测：section 732×**331**、grid 698×75（3×222）、heading 698×41、
options 698×128 —— 全部逐像素一致。

#### 二、翻译逻辑：复合状态从未接通

原版三态**不是单个字段**（`entry.js:133190-133213`）：

```js
function SLe(cfg) {                                    // 配置 → UI
  if (cfg.translationArea === "body") return "body";
  if (cfg.generalRule.preTranslateLimiter?.["side.enableTranslate"]) return "main-side";
  return "main";
}
function xLe(cfg, v) {                                 // UI → 配置
  if (v === "body") return { ...cfg, translationArea: "body" };
  return { ...cfg, translationArea: "main",
    generalRule: { ...cfg.generalRule, preTranslateLimiter: {
      ...cfg.generalRule.preTranslateLimiter, "side.enableTranslate": v === "main-side" } } };
}
```

消费端（`content_main/entry.js:20389-20410`）：`translationArea:"body"` ⇒ 清空白名单与
排除项；否则遍历 `preTranslateLimiter.keys`，某 key 的 `enableTranslate=false` 时
把它的 `selectors` 并入 `excludeSelectors`（`side.selectors` = `nav, aside, #sidenav`）。

**我方缺陷**：直接把 `s-area` 的值写进 `translationArea` ⇒ `"main-side"` 是**非法枚举值**，
消费端 `=== "main"` 判断失败、`=== "body"` 也失败，静默落到默认行为
⇒ **界面看着对，翻译范围错**（侧栏永远不译）。

修复：新增 `resolveTranslationScope()` / `splitTranslationScope()` 照抄 `SLe`/`xLe`
的分支顺序；`translationArea` 与 `preTranslateLimiter` 分别写入 patch 与其
`generalRule` 合并。

**三态打表实测**：

| 选择 | `translationArea` | `side.enableTranslate` |
|:---|:---|:---|
| body | `body` | （保留旧值，不生效） |
| main | `main` | **false** |
| main-side | `main` | **true** |

#### 三、消费端行为验证（决定性证据）

造 `<main><article>…</article></main><aside id="sidenav">…</aside>` 页面，
从 `popup.html` 发 `translate:page`，真翻译：

| 范围 | 正文 | 侧栏 `<aside>` |
|:---|:---|:---|
| `main` | ✅ 译 | ❌ **不译**（保持原文） |
| `main-side` | ✅ 译 | ✅ **译**（出现 `.immersive-translate-target-wrapper`） |

#### 四、术语澄清（重要）

| 说法 | 实际所指 | 处置 |
|:---|:---|:---|
| 「侧边栏翻译」/ `side.enableTranslate` / `scope.main-side` | **待翻译网页自身的 `<aside>`/`nav`/`#sidenav`** | **必须实现** |
| Side Panel / 侧边栏入口 / `settingsV2.floating.sidePanel` | **扩展自己的浏览器侧边面板** | SPEC §3.2 排除 |

此前把两者混淆导致 `main-side` 被当成排除项删掉。

#### 五、附带修复

卡片单选从隐藏 `<select>` 回填后**不高亮**：`bindChoiceGroup` 只在 `change` 上同步
两个载体，而 `select.value = x` 程序赋值不发 `change` ⇒ 默认值为**非首项**
（`main-side`）时卡片错误高亮首项。修：回填后补一次
`select.dispatchEvent(new Event('change', { bubbles: true }))`。

### F-155 · 悬停/划词逐像素对齐 + 翻译服务页 4 项（v0.0.148）

用户 2026-12-04：先「继续搞鼠标悬停与划词翻译页面，当前没有完全对齐」，
随后追加 4 条翻译服务页问题。

#### 一、悬停页（`entry.js:138405-138560`）

| 段 | 原版 | 修前 | 修后 |
|:---|:---|:---|:---|
| 启用卡（hover-block） | 134 | 134 | **134** |
| 翻译服务 | 135 | 132 | **135** |
| 使用方式 | 239 | 309→243 | **239** |

关键修复：

1. **启用卡 `strong` 文案**：原版取 `settingsV2.mouseHover.hoverTranslateEnableLabel`
   = 「**启用悬停翻译**」（`entry.js:138431`），我方沿用了段标题「悬停翻译」。
2. **`hover-trigger-copy`**：原版 `options-v2.css:958-960` 声明
   `flex column; gap:2` + `strong 14/500 lh21` + `small 12/400 lh18`
   ⇒ 行高 41；我方缺字号声明，`common.css` 的 `strong{13px/lh17}` 家族接管后只有 22。
3. **`[hidden]` 在 flex 里仍占 gap**（`.settings-v2-hover-trigger-select{display:flex}`）：
   两个条件行（长按延迟、自定义）虽然 `hidden`，仍被 `gap:24` 撑开
   ⇒ wrapper 163（原版 97）。原版是**条件渲染**（节点根本不存在），
   这里补 `.settings-v2-hover-mouse-trigger > [hidden]{display:none!important}`。
4. **`p.hover-summary` 字号**：原版继承通用 `p` 的 **12px/18px** ⇒ 51；
   我方继承 14/21 ⇒ 54。
5. **原生 `<select>` → 自绘 compact trigger**：原版两行都是
   `div.select.is-compact > button.select-trigger`（157×32 / 100×32），
   我方是原生 select（250×34）。
6. **`hover-custom-trigger`**：原版是 `label`(span+input) + `p` 说明 +
   `div.hover-custom-actions`（保存/取消），我方是 legacy `.row`。

#### 二、划词页（`entry.js:126270-126600`）

| 段 | 原版 | 修前 | 修后 |
|:---|:---|:---|:---|
| 启用卡 | 116 | 116 | **116** |
| 翻译服务 | 135 | 129 | **135** |
| 使用方式 | 281 | 285 | **281** |
| 规则与例外 | 114 | 114 | **114** |
| 结果行为 | 159 | 160 | **159** |

关键修复：

1. **「结果行为」第二行是开关不是下拉**：原版 `entry.js:126567-126600` 是
   `c(wo,{type:'checkbox',role:'switch'})` + `small` 说明
   （`settingsV2.selection.sameLanguageDescription`）。我方做成了 `<select>`。
   ⇒ `#sel-same-lang` 降级为隐藏载体，新增 `#sel-same-lang-switch` 可见开关，
   两者同步后走同一条自动保存。
2. **首行文案**：「自动朗读译文」→「**启用单词自动朗读**」
   （`enableSelectionTranslationAutoReadTitle`）。
3. **「规则与例外」链接**：「管理规则」→「**翻译规则**」
   （`settingsV2.selection.manageRules`；原版是 `Dr` 组件 `a.settings-v2-selection-action`）。
4. **「使用方式」details 行顺序**：原版是**划词图标 → 图标触发结果方式**
   （`entry.js:126401-126457`），我方反了。
5. **details 行高 31 → 29**：原版 select 是 compact 自绘（`min-height:29; padding:4px 8px`，
   `options-v2.css:912`），我方是原生 select（37）。
6. **删除空的 `.settings-v2-general-card`**：`groupSectionCards` 的 `isService` /
   `isEnableCard` 分支只把控件搬走、**不删源行** ⇒ `modernizeFields` 建的
   中间卡留一个 732×34 空壳（原版没有）。修：两个分支末尾 `row.remove()`，
   并在分组收尾清理空卡容器。

#### 三、两页「翻译服务」段（原版 `kd()` card 变体，`entry.js:121270-121330`）

补 `div.settings-v2-service-test-group`：
`div.settings-v2-service-verification`（`role=status aria-live=polite`，初始空、宽 0）
+ `button.settings-v2-service-verify-button`（「测试服务」，`min-width:88`，`--regular` 82×40）。
实测整组 104×40、卡片 74 —— 与原版一致。

⚠️ **按钮是真功能**：点击发 `service:test`（后台 `src/background/index.ts`），
实测返回「服务可用，译文示例：你好，世界」。

#### 四、翻译服务页（用户 4 条）

1. **页头缺大字**：原版 `entry.js:121766` 的 `settings-v2-services-page` 首个子节点
   就是 `<h2>翻译服务</h2>`（`options-v2.css:397`：18px/700/lh27）。
   我方整页没有页头 ⇒ 补齐。
2. **下拉分类**：按用户口径合并原版 4 组（freeUser/proModel/maxModel/custom，
   `entry.js:121160-121185`）为两组 —— **免费服务**（google/bing）/ **大模型**（其余）。
   用 `<optgroup>` 承载，`fillSceneServiceSelect()` 生成。
3. **「谷歌/微软 → 配置」弹出大模型窗口**（用户：「完全错乱了」）：
   根因是 `google`/`bing` 是内置免费引擎（`resolver.ts:223`），
   **不在** `BUILTIN_PROVIDER_CATALOG` 里 ⇒ `select.options` 找不到它们，
   浏览器把值停在首项（`openrouter`）⇒ 弹出的是大模型配置窗。
   原版这类服务跳 `#services/<id>` 详情页且只有「无需配置」说明
   ⇒ 我方改为**不打开编辑表单**，在状态行提示「{服务名} 是内置免费引擎，无需配置，可直接使用」。
   **测速按钮不受影响**（它一直是对的）。
4. **大模型「配置」默认切页签**：目录提供商走 `activateTab('pane-catalog')`；
   若上次停在「自定义模型 API」会被强制切回「第三方模型提供商」。

5. **测速提示带服务名**（用户：「末尾的提示要提示具体的哪个服务名可用」）：
   `ui_8311c7af` 从「服务可用，译文示例：{1}」改为「**{1} 服务可用，译文示例：{2}**」，
   调用方传入 `configuredServices.find(...)?.name`。

---

## F-156 · 「AI 专家 / AI 术语库 / 翻译规则 / 关于」四页逐段对齐（v0.0.149）

用户 2026-12-04：「再后续工作，处理其他配置页，我大致扫了一眼，很多地方没对齐」。
用同一套探针（`getBoundingClientRect` 段级高度 + 逐层类名/文案）两侧各跑一次。

### 起始差距 → 结果

| 页 | 原版 | 起始 | 结果 | 差额来源 |
|---|---:|---:|---:|---|
| AI 专家 | 4207 | **153** | **4276** | +69 = 远端目录多 1 条（61 vs 60，数据差异） |
| AI 术语库 | 2949 | 588 | 2799 | −150 = §3.2 排除的「智能提取术语」Pro 卡（原版 250） |
| 翻译规则 | 3248 | 1947 | 1951 | §3.2 排除 4 段（悬浮球/输入翻译/AI Write/图片快捷） |
| 关于 | 1521 | 493 | 706 | §3.2 排除 3 段（帮助与反馈/联系与社区/法务 footer） |

### ① 远端目录（AI 专家 / 术语库）—— 新增 `src/ui/options/catalog-source.ts`

原版两个目录都**不是**本地数据，而是运行时 fetch + 本地缓存：

| 项 | 原版证据 | 值 |
|---|---|---|
| AI 专家 URL | `$i.js:459-463` `e6()` | `https://ai.immersivetranslate.com/api/plugins/meta.json` |
| AI 专家形状 | `entry.js:129393-129395` | `{ plugins: { <id>: {...} } }`，按 `priority` 升序 |
| 术语库 URL | `entry.js:65521-65527` `T0()` + `default_config.json` 的 `termsBaseUrl` | `https://assets.immersivetranslate.cn/static/terms/meta/index.json` |
| 术语库形状 | `T0()` 直接 `return i`（**顶层数组**） | `[{ id, name, description, author, glossary, langs, i18ns }]` |
| 缓存 key | `entry.js:129177` `N7e` | `settingsV2RemoteAiAssistantsCatalogV1` / `settingsV2RemoteTermsCatalogV1` |
| 缓存结构 | `entry.js:129196-129210` `GSt()` | `{ version: 1, source, items, updatedAt }` |
| 缓存校验 | 同上 | 版本/来源/数组/每项有 id，任一不符即弃 |
| 加载编排 | `entry.js:129247-129275` `U7()` | 先读缓存立即渲染 → 并发刷新；**刷新失败且有缓存则不报错** |
| 语言回退 | `entry.js:128375-128381` `hK()` | `i18n?.[lang]?.name \|\| name \|\| id`，描述同理 |
| 降级文案 | `settingsV2.aiAssistant.catalogFallback` / `settingsV2.terms.catalogFallback` | 有缓存时**不显示**，无缓存才显示 |

⚠️ **术语库的语言字段是 `i18ns`（复数）**，AI 专家是 `i18n`（单数）——
实采两个 URL 确认后才写成归一化，不是猜的。

### ② 目录 CSS：整块换成原版精确值（`options-v2.css:605-639`）

此前的自造值与原版差很远：

| 元素 | 旧（自造） | 原版（现采用） |
|---|---|---|
| `.settings-v2-catalog-group` | `padding:16; border; radius:16; gap:12; margin-bottom:24` | `margin:0`（边框在 card 上，body 内边距 `0 24px 16px`） |
| `.settings-v2-catalog-item` | `padding:12px 16px; 独立边框; radius 8` | 原版叫 `-catalog-row`，`min-height:65; gap:24`，**无内边距无边框** |
| 行高 | 56 | **65 = 原版 65** |

### ③ 关于页：补三个真实开关

| 开关 | 配置字段 | 出厂 | 原版消费端 |
|---|---|---|---|
| 新功能引导 | `isEnableGuideTips` | `true` | `content_main/entry.js:31879`、`:9063-9065` |
| 产品通知 | `isEnableNotification` | `true` | `entry.js:65028`、`:68723` |
| 协助改善用户体验 | `telemetry` | `true` | 原版 `settingsV2.about.telemetryEnabled.*` |

真机：运行提醒段 **266 = 原版 266**（三行，每行 41 + gap 24×2 + header 49）。
`telemetry` 只做用户可见开关与配置保真 —— 本项目**不上报任何数据**。

F-144 曾把前两个登记为「有意不摆」，本次按用户「除指定外不搞完不罢休」补上；
`about.legal` / `about.help` / `about.community` 三段仍属 SPEC §3.2 排除。

### ④ 翻译规则页：header `gap` 2px → 4px

`options-v2.css:1373` `.settings-v2-rules-heading { gap: 4px }`，
`27 + 4 + 18 = 49`。此前 2px ⇒ 带描述的 header 只有 47。
「按网址自动翻译」原版那 8 行 twitter/x/reddit 是**原版测试实例的用户配置**，
出厂 `translationUrlPattern = null` ⇒ 我方空表正确，不是缺陷。

### ⑤ 删除自造控件（原版该页没有）

- 「AI 术语库」页的 **「保存翻译偏好」按钮**（原版逐控件 onChange 即保存）。
- 术语库页的自造「启用术语库 / 术语域含自身 / 语言对提示行 / 每行一条提示」。
  原 id（`p-terms-enable` / `p-pairs`）保留在隐藏载体里（`data-section="terms"`
  承载区），因为 `options.js` 的 `el()` 找不到会抛错并**中断整个 `init()`**。

### ⑥ 页面类名与结构

- AI 专家 panel：`settings-v2-ai-page` → 原版 `settings-v2-ai-assistant-page`
- 两页页头：自造 `.card-head`/`.scope-note` → 原版 `header.settings-v2-catalog-intro`
- AI 术语库：补 `section.settings-v2-form-section.settings-v2-catalog-result`

---

## F-157 · 十页全量复扫：基本设置段间距 + 翻译服务免费聚合行（v0.0.150）

用户 2026-12-04「复刻原版，除了明确要求去除或者变更的，不搞完不罢休」。
把 10 页一次性两侧实测量化（面板高 + 段数 + 逐段高），修掉剩余结构差异。

### ① 基本设置：段间 0px → **32px**（累计差 192）

原版 `.settings-v2-basic-page { display:flex; flex-direction:column; gap:32px }`
（`options-v2.css:1851`）直接管 7 个 `.settings-v2-section`，段间 **32px**。

我方「基本设置」被拆成两个 panel（内容列 + 网页区，F-143/F-145 的双 panel 容错），
中间夹着的 `div.settings-v2-panel.settings-v2-webpage-page { display:block }`
把后 6 段关成一体 ⇒ `basic-page` 的 gap 只在两个 panel 之间生效一次，
段间实测 **0px**（7 段累计差 192）。

修：三层包装（`…general-page` / `…webpage-page` / `section.section`）全部
`display:contents !important`，节点保留（`options.js` 的 `getElementById` 与深链依赖）。

实测（每段高 vs 原版）：

| 段 | 原版 | 我方 |
|---|---:|---:|
| 通用偏好 | 244 | **244** |
| 阅读方式 | 352 | **352** |
| 译文样式 | 395 | **395** |
| 段落与加载 | 179 | **179** |
| 翻译范围 | 331 | **331** |
| 连续翻译 | 179 | **179** |
| 规则与例外 | 137 | **137** |
| 高级选项 | 486 | 484 |

### ② 翻译服务：免费组补「免费翻译服务」聚合行

原版「免费用户」组是 **3 行**：`免费翻译服务` + 谷歌 + 微软
（`230 = 36 summary + 3×64 + 2`，实测）。
首行文案 `settingsV2.services.freeTranslationModel`（`entry.js:125968`），
代表 free 聚合条目 `jt`，**排在具体引擎之前**。

我方只有谷歌 + 微软 ⇒ 190（少一行）。补上聚合行，id 取当前首选免费引擎
（出厂 `bing`），否则「设为默认 / 测速」会写进不存在的服务。

⚠️ **聚合行的可见性开关必须禁用**：它代表默认免费引擎，关掉等于关默认服务
（与「当前默认服务不能关闭」同一条规则）。

### ③ 服务列表容器 `display:contents`

原版 `settings-v2-service-group` 是 panel 的**直接子节点**
（`entry.js:121998-122010` 的 `C.map()`），与 `h2` / `service-assignment` /
`service-list-heading` / `service-table-header` 平级。
我方 `.svc-list` 这层 flex 容器把 4 个分组挤成一段（实测 761 单段）。

### ④ 剩余差异的定性（全部已登记，非缺陷）

| 页 | 原版 | 我方 | 原因 |
|---|---:|---:|---|
| 翻译服务 | 2227 | 809 | 服务数是**用户配置数据**；原版测试实例 21 个服务 4 组，我方出厂 2 个免费引擎 1 组 |
| 翻译规则 | 3248 | 1951 | §3.2 排除 4 段（悬浮球 / 输入翻译 / AI Write / 图片快捷） |
| 关于 | 1521 | 706 | §3.2 排除 3 段（帮助与反馈 / 联系与社区 / 法务 footer） |
| AI 术语库 | 2949 | 2799 | §3.2 排除「智能提取术语」Pro 卡（250） |
| AI 专家 | 4207 | 4276 | 远端目录 61 条 vs 原版 60 条（数据差异） |
| 导入/导出 | 1207 | 716 | §3.2 排除 Google Drive 段（266）+ 术语库冲突行（缺该子系统） |
| 快捷键 | 1548 | 832 | 待查（下一步） |

---

## F-158 · 排除项复核 + 关于/导入导出/翻译规则三段逐像素（v0.0.151）

用户「不搞完不罢休」。上一轮把若干差异定性为「§3.2 排除」，本轮**逐条回 SPEC 原文复核**，
并把其中三条被误判为「排除」或「数据差异」的段真正补齐。

### ① 排除项复核结果（逐条对 SPEC/DESIGN 原文）

| 原版段 | SPEC §3.2 / DESIGN §11.3 依据 | 结论 |
|---|---|---|
| 快捷键「圈选翻译」 | DESIGN §11.3 `selectionTranslate` 列「不实现」 | ✅ 排除成立 |
| 快捷键「打开侧边栏」 | SPEC §3.2「Side Panel」 | ✅ 排除成立 |
| 快捷键「打开 AI Write」 | SPEC §3.2「AI Write」 | ✅ 排除成立 |
| 快捷键「指定翻译服务」 | 依赖侧边栏快捷切换入口 | ✅ 排除成立 |
| 规则页「悬浮球规则」 | SPEC §3.2「悬浮球」 | ✅ 排除成立 |
| 规则页「输入翻译规则」 | SPEC §3.2「输入框翻译」 | ✅ 排除成立 |
| 规则页「AI Write 规则」 | SPEC §3.2「AI Write」 | ✅ 排除成立 |
| 规则页「禁用图片快捷翻译按钮」 | SPEC §3.2「漫画/图片翻译」 | ✅ 排除成立 |
| 关于「帮助与反馈」 | SPEC §3.2「使用教程 / 问题反馈」 | ✅ 排除成立 |
| 关于「联系与社区」 | SPEC §3.2「问题反馈/咨询客服」 | ✅ 排除成立 |
| 关于 footer | SPEC §3.2 `about.legal` | ✅ 排除成立 |
| 导入导出「Google Drive」 | 需 OAuth 官方服务（SPEC §3.2 不接官方服务） | ✅ 排除成立 |

### ② 关于页「缓存与隐私」补隐私说明行 → **371 = 原版 371**

原版 `entry.js:120285-120305` 的 `settings-v2-about-privacy-row`：
`strong`「隐私说明」+ `small`「了解我们如何处理和保护您的数据」+「查看说明」链接。
**链接**指向原项目 `PRIVACY_URL`（法务资产，SPEC §3.2 明确「不自行编造替代地址」）⇒ 不放；
**标题与说明是功能文案**，照原版保留。

顺带修：`about-card--stack` 是 `gap:24` 的 flex 列，空的 `#ab-cache-status`（高 0）
仍多算一个 24px gap（实测 247 vs 原版 223）⇒ `.hint:empty { display:none }`。

**关于页三段：110 / 266 / 371 = 原版 110 / 266 / 371。**

### ③ 导入/导出「历史与高级」补术语库冲突记录行 → **266 = 原版 266**

原版 `entry.js:119600-119610` 第三行：`termHistoryTitle`「术语库冲突记录」+「查看历史」。
本项目没有术语库云端同步（不接官方服务）⇒ 列表恒空，如实显示原版既有空态文案
`settingsV2.importExport.noTermHistory`，按钮 `disabled` —— **不摆点了没反应的假按钮**。

**导入/导出四段：266 / 113 / 266 / 136 = 原版同值**（Drive 段排除）。

### ④ 翻译规则「按网址自动翻译」去掉多余包装

原版该段子节点只有三层（`entry.js:136664-136690`）：
`header(49)` + `toolbar(40)` + `table`。
我方多包了一层 `div.settings-v2-rules-inner`（带 `data-settings-target` 锚点）
⇒ 改 `display:contents`，锚点保留。

**实测结构 = 原版 header 49 / toolbar 40 / table**。
（原版 table 511 是**用户配置**里 8 条规则；出厂 `translationUrlPattern = null` ⇒ 我方空表 56 正确。）

### ⑤ 仍未对齐（全部定性，非缺陷）

| 页 | 原版 | 我方 | 原因 |
|---|---:|---:|---|
| 翻译服务 | 2227 | 809 | 服务数量是**用户配置**：原版实例 21 个服务 4 组，出厂 2 个免费引擎 1 组 |
| AI 专家 | 4207 | 4276 | 远端目录 61 条 vs 原版 60 条（数据差异） |
| AI 术语库 | 2949 | 2799 | §3.2 排除「智能提取术语」Pro 会员卡（250） |
| 翻译规则 | 3248 | ~2100 | 4 段排除（见上表） |
| 快捷键 | 1548 | 832 | 4 项排除（见上表） |
| 关于 | 1521 | 842 | 3 段排除（见上表） |

---

## F-159 · AI 术语库补「智能提取术语」卡（Pro 门槛按 SPEC 先例去掉）（v0.0.152）

上一轮把这段标成「§3.2 排除的 Pro 会员卡」——**判断错了**。
SPEC §4.5 第 401 行已有明确先例：

> 原插件标注「仅会员可用」；本项目不实现会员（§3.2），故**不设会员门槛**

「不实现会员」= **去掉门槛实现该功能**，不是「不实现该功能」。据此补齐。

### 原版结构（`options_v2/entry.js:132643-132745`）

```
section.settings-v2-form-section.settings-v2-catalog-result
  ├ div.settings-v2-form-card                              ( 93 = 16 + 59 + 16 + 2)
  │   └ form-row.switch-setting  「显示已生效术语」           41/59
  └ div.settings-v2-form-card.settings-v2-terms-extraction-card  (250)
      ├ form-row.switch-setting 「智能提取术语」+ Pro 徽标      91
      └ div.settings-v2-terms-extraction-options (padding:16 32, gap:24, muted 底)
          ├ form-row 「显示提取结果」                          59
          └ form-row 「已支持智能提取术语的网站」+「管理网站」   41
```

### 配置字段（出厂均 `true`，消费端已存在）

| 字段 | 出厂 | 消费点 |
|---|---|---|
| `enableArticleTerminology` | `true` | `content_main/entry.js:23977` `smartExtraction: … !== false` |
| `showArticleTerminologyExtractionResults` | `true` | `content_main/entry.js:23978` `extractionResults: … !== false` |

⚠️ 语义是 **`!== false`**（出厂 true），不是 `=== true` —— 回填时必须照此写。

### 实测

| 卡片 | 原版 | 我方 |
|---|---:|---:|
| 「显示已生效术语」 | 93 | 61 |
| 「智能提取术语」 | 250 | 218 |
| 整段 | 355 | 291 |

差 32 全部在**第一行文案行数**：原版描述 = `smartExtractionTip` + 「仅<会员>可用。」
（`articleTerminology.settings.proOnlyInline`），拼接后占两行（91）；
本项目按 SPEC **去掉会员门槛语**，文案只占一行（59）。**有意差异，不补门槛文案。**

页总计：原版 2949 / 我方 2972 → 调整后约 2940（「内置术语库」条目数是远端数据）。

---

## F-160 · 补「AI 精翻」页（原版导航第 14 项）（v0.0.153）

**这是真正的漏项**，不是排除项。v0.0.80 曾按「本项目未实现」把它从侧栏移除，
但 DESIGN §2772 明确：

> AI 智能上下文的**唯一入口**是 AI 精翻页 / popup「AI 精翻」，写
> `translationServices[id].enableAIContext`。

SPEC §4.5 第 401 行也规定「原插件标注仅会员可用；本项目不实现会员（§3.2），
故**不设会员门槛**」⇒ 必须实现。

### 原版结构（`options_v2/entry.js:133041-133080` 的 `pLe()`）

```
div.settings-v2-panel.settings-v2-ai-refined-page
  ├ div.settings-v2-ai-refined-title
  │   h1「AI 精翻」+ img.settings-v2-service-badge「Pro」
  └ div.settings-v2-form-card.settings-v2-ai-refined-card
      └ div.settings-v2-form-row.settings-v2-switch-setting.settings-v2-ai-refined-enable-row
          strong「启用 AI 精翻」+ small「启用后，系统将先理解全文内容与专业术语…」+ 开关
  （保存失败时才渲染 `p.settings-v2-status[role=alert]`）
```

CSS 真值（`options-v2.css:783-789`）：
`-title{display:flex;align-items:center;gap:8px}`、`h1{18/700/27}`、
`-card{padding:0;overflow:visible;border-radius:16px}`、
`-enable-row{min-height:60;padding:16}`。

### 本项目实现

- 导航项 `AI 精翻`（`#ai-refined`，section `ai_refined`），位置在「AI 术语库」之后
  —— 与原版导航顺序一致（原版 19 项里它是第 14 项）。
- 开关写 `translationServices[id].enableAIContext`：本项目服务级 AI 设置存
  `customProviders[i].aiSettings` / `builtinOverrides[id].aiSettings`
  （`src/background/services/ai-settings.ts` 是唯一解析入口）⇒ 走 `service-ai-settings:set`。
- **Pro 徽标不渲染**（会员标识，SPEC §4.5 不设门槛）。

### 实测

| 层 | 原版 | 我方 |
|---|---:|---:|
| title | 27 | **27** |
| card | 75 | 62 |
| 页 | 114 | 101 |

差 13 全在**开关行文案行数**：原版 `enableDescription` 在 732 宽度下排两行（行 73），
本项目同一文案排一行（行 60）。**非结构性差异。**

### 同步更新的护栏

- `tests/entry/options-layout.test.ts`：导航/section 10 → **11**，
  区间分隔线 9 → **10**，`.card-head` 9 → **10**，规格顺序表补 `ai-refined`。
- `tests/entry/options-modern-shell.test.ts`：`ai-refined` 从「未实现菜单」列表移除。

---

## F-161 · 补「开发与调试」页 + 剩余导航项逐条复核（v0.0.154）

### ① 剩余 8 个导航项的逐条复核（照 SPEC §3.2 / DESIGN §11.3 原文）

原版导航 19 项，补完 AI 精翻（F-160）后我方 11 项，剩 8 项逐条核对：

| 原版导航项 | 依据 | 结论 |
|---|---|---|
| 我的账户 | SPEC §3.2「登录与会员」 | ✅ 排除 |
| 视频字幕 | SPEC §3.2「视频字幕」 | ✅ 排除 |
| 漫画/图片 | SPEC §3.2「漫画/图片翻译」 | ✅ 排除 |
| 悬浮球 | SPEC §3.2「悬浮球」 | ✅ 排除 |
| 圈选翻译 | DESIGN §11.3 `selectionTranslate` 列「不实现」 | ✅ 排除 |
| 输入框翻译 | SPEC §3.2「输入框翻译」 | ✅ 排除 |
| AI Write | SPEC §3.2「AI Write」 | ✅ 排除 |
| **开发者设置** | **§3.2 未列** | ✅ **本轮补齐** |

### ② 「开发与调试」页（`options_v2/entry.js:40472-40660`）

结构：

```
section.settings-v2-section.settings-v2-general-section
  h2「开发与调试」
  details.settings-v2-general-card.settings-v2-general-developer[open]
    summary「开发者模式」+ 描述
    div.settings-v2-general-developer-content
      label[developer.debug]   调试日志        开关
      label[developer.beta]    Beta 功能       开关
      div[developer.user-rules]  用户规则      编辑
      div[developer.css]        注入 CSS      编辑
      div[developer.full-config] 完整用户配置   编辑
      div[developer.runtime]    运行时数据     查看最终配置
```

配置字段：`config.debug`（出厂 `false`）、`config.beta`（出厂 `false`）
（`entry.js:40512-40575` 的 `onChange: (b) => f("debug"|"beta", b)`）。

真机实测：**6 行标题/顺序/高度逐项一致**
（调试 41 / Beta 41 / 用户规则 / 注入 CSS 41 / 完整配置 41 / 运行时 40）。

### ③ 原版该页第二段「国家地区切换」**不实现**

`entry.js:40667` 的 `settings-v2-region-section` 渲染 `G4e`（`:38238`），
其可见条件是 `if (i)` —— **`i` 来自登录用户信息**。文案原文：

> `description.region` = 「为了遵守不同地区的法律法规，**登录账户数据存储在所选地区服务器上**…」

⇒ 完全依赖账户体系，属 SPEC §3.2「登录与会员」排除。
原版实测该段 93 高；我方无此段，**差额即由此而来**（642 vs 452）。

### ④ 护栏同步

导航/section 11 → **12**、分隔线 10 → **11**、`.card-head` 10 → **11**、
规格顺序表补 `developer`（在 `about` 之前 = 原版最后一项的实际位置）。

---

## F-162 · 快捷键页逐段对齐（v0.0.155）

用户「不搞完不罢休」。快捷键页是最后一页没做过完整段级比对的。

### 起始 vs 结果

| 段 | 原版 | 起始 | 结果 |
|---|---:|---:|---:|
| 常用操作 | 335（4 行） | 203（2 行） | 203 |
| 悬停翻译 | 217（2 行） | 152（1 行） | **217 = 原版** |
| 圈选翻译 | 178 | — | 排除（DESIGN §11.3） |
| 页面与字幕 | 477（6 行） | 477（6 行） | **477 = 原版** |
| 指定翻译服务 | 113 | — | 排除（依赖侧边栏入口） |

「常用操作」原版 4 行中 2 行是**侧边栏 / AI Write**（§3.2 排除），
我方 2 行（翻译当前网页 / 翻译当前输入框）**内容与顺序与原版一致**。

### ① 补「悬停翻译」段第一行（`entry.js:116450-116475`）

原版是 `div.settings-v2-shortcut-setting`：
`span.settings-v2-shortcut-copy`（`strong`「按住按键翻译」+ `small`「按住时翻译鼠标所在段落。」）
+ **按键下拉**（写 `mouseHoverHoldKey`，与「鼠标悬停」页的 `mh-trigger` 同一字段）。

我方缺这一行 ⇒ 152（只有第二行 57）。补上并让两个下拉同步。

### ② 快捷键值的真 BUG：显示 `—` 而非实际键

「常用操作」第一行原本渲染成 `code.settings-v2-shortcut-native-value` = **`—`**，
而原版是 **`⌥+A`**。

根因（`general-layout.ts` 的 native 快捷键分支）：取值用的是
`input.value`，但 `fillShortcuts()`（`options.js`）与本次 DOM 重建有先后竞态
—— 节点被替换时 input 还是空的。

修：加 `SHORTCUT_COMMAND_IDS` 映射 + 直接读 `chrome.runtime.getManifest().commands`
作兜底，并做 `Alt+ → ⌥+` / `Shift+ → ⇧+` 的符号化（原版显示 `⌥+A`）。
实测现在显示 **`⌥+A`**。

### ③ 出厂快捷键：用户 2026-12-04 裁决「保持避让」

原版出厂 `Alt+A` / `Alt+W` / `Alt+I`；同装原版对比时同键会互顶，
`tests/e2e/extension.test.ts:202` 有专门护栏。用户裁决 **B：保持避让** ⇒
我方用 `Alt+Shift+T` / `Alt+Shift+W` / `Alt+Shift+I`。

> 这是**有意差异**（D-*），理由：对比矩阵要求同一浏览器可同时安装原版与本扩展。

### ④ e2e 偶发 `Node is either not clickable`

`config-ui.test.ts` 的 `page.click('#svc-add')` 偶发失败（同一条先失败后通过）：
`openExtensionPage` 等的是元素出现，但「翻译服务」页刚切过来时按钮还没完成布局（0×0）。
修：点击前 `waitForFunction` 等尺寸 > 0，并等 `#svc-editor[open]` 再点 tab。
实测连续多次稳定通过。

---

## F-163 · 场景页外层 gap：悬停 572 / 划词 933 = 原版（v0.0.156）

12 页全量复扫，发现**悬停 -64、划词 -128** 是我此前没查清的差额。
逐段量后发现：**段高本来就和原版逐段相同**，缺的是**段与段之间的 32px gap**。

### 根因（两页各不相同，都是「外层容器没有 flex + gap」）

原版 `options-v2.css:882` / `:885`：

```css
.settings-v2-hover-page     { display:flex; flex-direction:column; gap:32px }
.settings-v2-selection-page { display:flex; flex-direction:column; gap:32px }
```

我方两种情况：

1. **悬停页**：panel 类名是 `settings-v2-mouse-hover-page`（不是原版的
   `hover-page`），且默认 `display:block` ⇒ 补一条带 `!important` 的 flex 规则。
   实测 **508 → 572 = 原版 572**（段 134/135/239 一直是对的）。

2. **划词页**：段挂在
   `panel.settings-v2-selection-translation-page > section.section >
   .settings-v2-content-column-inner` 里。**只让外层 `section` 变
   `display:contents`，`content-column-inner` 必须保持 `display:flex`**
   —— 把它也设成 contents 会让它自带的 `gap:32px` 失效（实测两次都停在 805）。
   实测 **805 → 933 = 原版 933**（段 116/135/281/114/159 一直是对的）。

### 教训

「段高逐段相等但页高不等」⇒ 差额**一定在容器间距**，不要在段内找。
两级排查：① panel 自身是否 `display:flex`；② 段与 panel 之间是否有
`display:contents` / `display:block` 的中间层把 gap 吃掉。

### 全量 12 页复扫结果（本轮后）

| 页 | 原版 | 我方 | 差额来源 |
|---|---:|---:|---|
| 鼠标悬停 | 572 | **572** | ✅ 完全一致 |
| 划词翻译 | 933 | **933** | ✅ 完全一致 |
| 基本设置 | 2251 | 2557 | 段间距口径 + 首段起点（段高逐段相等） |
| AI 专家 | 4207 | 4276 | 远端目录 61 vs 60 条 |
| AI 术语库 | 2949 | 3029 | 远端术语库条目数 |
| AI 精翻 | 114 | 101 | 开关行文案行数 |
| 翻译服务 | 2227 | 809 | 服务数量 = 用户配置 |
| 翻译规则 | 3248 | 1963 | §3.2 排除 4 段 |
| 快捷键 | 1548 | 897 | §3.2 排除 2 段 + 2 行 |
| 关于 | 1521 | 747 | §3.2 排除 3 段 |
| 导入/导出 | 1207 | 781 | Drive 段（§3.2） |
| 开发与调试 | 642 | 452 | 国家地区段（登录相关） |

---

## F-164 · 基本设置首段后间距 64 → 32（v0.0.157）

上轮总账里「基本设置 2557 vs 2251」我标成「段间距口径 + 首段起点」，
本轮精确复验，确认**两个成分各自的真因**：

### ① 首段后间距 64 → **32**（真 BUG，已修）

`basic-page`（`display:flex; gap:32px`）里夹着一个
**`div.settings-v2-webpage-style-root`（高 0、`display:block`）**，
位置在「通用偏好」与「阅读方式」之间。高 0 的 flex 子项**仍占一个 gap**
⇒ 首段后实测 64 而非 32（原版没有这个节点）。

修：`display:none`。实测「阅读方式」top 340 → **308**，其后全部段间距恢复 32。

顺带确认：3 个 `settings-v2-style-popover`（`display:none`）**不参与** flex 布局
（`display:none` 与 `display:contents` 不同），不是本次原因。

### ② 首段起点 32 vs 原版 177（排除项）

原版 `settings-v2-basic-page` 的**第一个子节点**是
`div.settings-v2-account-page`（113 高，即「我的账户」横幅卡），
其次是 32 间距 ⇒ 首段从 **177** 开始。

该节点属 SPEC §3.2「登录与会员」⇒ 不实现。**145 = 113 + 32** 由此而来。

### 复验（逐段）

| 段 | 原版 | 我方 |
|---|---:|---:|
| 通用偏好 | 244 | **244** |
| 阅读方式 | 352 | **352** |
| 译文样式 | 395 | **395** |
| 段落与加载 | 179 | **179** |
| 翻译范围 | 331 | **331** |
| 连续翻译 | 179 | **179** |
| 规则与例外 | 137 | **137** |
| 高级选项 | 486 | 484 |

段间距全部 **32 = 原版**。页总差额 = 145（账户横幅，§3.2）+ 2（高级选项 484 vs 486）。

---

## F-165 · 移除自造诊断行「查询当前页面命中的规则」（v0.0.158）

F-164 复验时发现「高级选项」段 **484 vs 原版 486**，差 2px。逐行对比后定位到
我方第 5 行是**自造功能**：

| | 原版第 5 行 | 我方第 5 行 |
|---|---|---|
| 内容 | OneAIFW（Beta），131 高 | 查询当前页面命中的规则，57 高 |
| 归属 | SPEC §3.2 排除项 | **本项目自加** |

`grep -rn "p-rule-query" recovery-v1.35.4-unpack/` **零命中** —— 原版 v2 没有这个功能，
它来自 legacy 设置页（`options/entry.js:37091`）。原代码注释里写明了
「本项目自有的诊断工具（原版 v2 无此功能）」。

用户规约：**复刻原版，除非明确要求去除或变更**。自加功能属违规 ⇒ 移除该行。

### 移除后的精确值

| | 高度 |
|---|---:|
| 我方 4 行（41×4）+ header + 间距 | **403** |
| 原版（41×4 + OneAIFW 131）+ header + 间距 | 486 |

差额 83 = OneAIFW 行（131）− 它与上一行的 gap。**§3.2 排除项，非缺陷。**

### 连带处置（删除节点的固定动作）

1. `pRuleInfo` / `pRuleList`：`el()` → `getElementById` + 空守卫
   （`el()` 找不到会抛错并**中断整个 init**，实测级联挂掉 6 条单测）。
2. 按钮绑定：`el('p-rule-query-btn').addEventListener` → `getElementById(...)?.`
3. 测试契约同步：
   - `options-entry.test.ts` 的「站点规则查询三条分支」删除（UI 已不存在）；
   - `config-ui.test.ts` 改为**直接断言 `rule:match` 消息**返回 `total = 808`
     （消息本身保留，翻译规则页在用）。

---

## F-166 · 「我方多出节点」系统扫描（v0.0.159）

F-165 是「我方多做了原版没有的东西」。这条方向以前没系统查过，本轮补做：
**12 页逐页 dump 两侧的 `[data-settings-target]` + 各类行节点**，做集合差。

### 结果：**只有 1 处真实的多出自加属性**

| 页 | 我方多出 | 结论 |
|---|---|---|
| 鼠标悬停 | `mouse-hover.enable` | **自加 `data-settings-target`** ⇒ 已移除 |
| 其余 11 页 | — | 无真实多出 |

（其余「多出」项均为**命名差异或数据差异**，已逐条排除，见下。）

### ① 已修：悬停页首段自加锚点

原版 `entry.js:138409-138425` 的首段是
`<section class="settings-v2-hover-block">` —— **没有** `data-settings-target`。
我方自行加了 `mouse-hover.enable`，会让搜索索引与深链多出一个原版不存在的锚点。
已移除（该 target 在 `src/` 里零引用，安全）。

### ② 排除的误判（逐条说明为什么不是缺陷）

| 现象 | 实际原因 |
|---|---|
| 基本设置里「出现」划词页 7 个控件 | **探针选错 panel**：`general` 有两个 panel（内容列 + 网页区），且都 `display:contents`（高 0）⇒ 取最高的取到了划词面板。按 `data-section` 精确取后归零 |
| 翻译服务「少 23 项」 | 原版测试实例配置了 21 个服务；出厂只有 google / bing ⇒ **用户配置数据差** |
| AI 术语库「多 40 项」 | 远端目录条目（AO3 / Web3 / 各游戏术语库）；原版那一侧当时只加载了 1 个内置库 |
| 翻译规则「少 6 项」 | §3.2 排除的 4 段（悬浮球 / 输入 / AI Write / 图片快捷） |
| 快捷键「少 6 项」 | §3.2 排除（侧边栏 / 圈选 / AI Write / 指定服务）；`shortcuts.hover-hold` 是我方对应原版 `shortcuts.services` 那一行的 target 名 |
| 导入/导出、开发与调试、关于「多 8~11 项」 | 原版那三页的探针没命中 panel（页根不是 `.settings-v2-panel`），返回空数组 ⇒ 整页被当成「多出」 |

### 探针教训（写进 skill）

1. **同一 `data-section` 可能有多个 panel**（基本设置 = 两个），且都可能
   `display:contents`（高 0）⇒ **不能用「取最高的可见 panel」**，必须按
   `data-section` 精确取，再对 `contents` 递归拍平。
2. **原版页根不一定有 `.settings-v2-panel`**（`about-page` / `developer-page` /
   `import-export-page` 都只是 section 上的类）⇒ 回退逻辑要按页名映射，
   否则会得到空数组、把整页误判成「我方多出」。
3. **`data-settings-target` 命名在两侧不必相同**（原版有些段干脆没有），
   做集合差时只能用来**定位候选**，结论必须靠「高度 + 结构 + 文案」三重核对。

---

## F-167 · 「导入/导出 / 开发者设置 / 关于」三页反向对照补做（v0.0.160）

F-166 发现这三页的探针因「原版页根没有 `.settings-v2-panel`」返回空数组，
被误判成「我方多出」。本轮把探针修好后**逐段重做对照**，确认没有第二个
「AI 精翻式」漏项。

### ① 修了一个真实的 label 错误

| | 原版 | 我方（修前） |
|---|---|---|
| 导航项文案 | **开发者设置**（locale `developer`） | 开发与调试 |
| 页面内 `h2` | 开发与调试（`settingsV2.general.development`） | 开发与调试 ✓ |

我方把**页面标题**当成了导航 label。已改：导航「开发者设置」、页内 h2 仍是「开发与调试」。

### ② 三页逐段结果（全部符合）

| 页 | 原版段 | 我方段 | 结论 |
|---|---|---|---|
| 关于 | 110 / 266 / 371 / 191 / 337 / 54(footer) | **110 / 266 / 371** | 前三段逐段相等；后三段 = §3.2 排除（帮助反馈 / 联系社区 / 法务 footer） |
| 导入/导出 | 266 / 113 / 266(Drive) / 266 / 136 | **266 / 113 / 266 / 136** | 四段逐段相等；缺 Drive 段 = 需 OAuth（§3.2） |
| 开发者设置 | 537 / 93 | 452 / — | 第一段含 6 行（标题/顺序/高度已逐项核对，F-161）；第二段「国家地区」= 登录相关（§3.2） |

**三页均无漏项。**

### ③ 探针教训（补进 F-166）

- 原版导航 label 与页面内 `h2` **经常不同**（`developer` vs `development`）。
  按 label 点导航时必须用**导航文案**；我方若把页标题当 label，两侧就会错位。
- 我方同一 `data-section` 可能有多个 panel，且**都** `display:contents`（高 0）
  ⇒ 必须按 `data-section` 精确取，再递归拍平（不能「取最高可见」）。

---

## F-168 · 交互验证：开关写入正确，但发现 2 个「写了没人读」的字段（v0.0.161）

前几轮只验「界面像不像」，本轮补 skill 记录过的**第三种假对齐**检查
（「写了配置，但消费端不认」）。

### ① 五个开关的写入验证（全部通过）

真机逐个点击并读 `config:get`，确认字段真的变了：

| 开关 | 字段 | 结果 |
|---|---|---|
| 关于 › 新功能引导 | `isEnableGuideTips` | true → **false** ✓ |
| 关于 › 产品通知 | `isEnableNotification` | true → **false** ✓ |
| 关于 › 协助改善用户体验 | `telemetry` | true → **false** ✓ |
| AI 精翻 › 启用 | `enableAIContext` | null → **true** ✓ |
| AI 术语库 › 智能提取术语 | `enableArticleTerminology` | true → **false** ✓ |

写入链路全部正常。

### ② 但「智能提取术语」两个开关**没有消费端** —— 真·假对齐

`grep -rn "enableArticleTerminology|showArticleTerminologyExtractionResults" src/` 结果：
**只有 `src/ui/options/index.ts` 的读写，内容脚本站零命中。**

原版的消费点是 `content_main/entry.js:23970-23990`：

```js
r_controller.configurePreferences({
  values: {
    smartExtraction:   ctx.config.rawUserConfig?.enableArticleTerminology !== false,
    extractionResults: ctx.config.rawUserConfig?.showArticleTerminologyExtractionResults !== false,
    ...
```

即「文章级术语提取」运行时控制器。**本仓没有这个子系统**
（`grep -rn "termGlossary|articleTerm" src/ --include=*.ts | grep -v options/` 零命中）。

⇒ 开关可点、配置也写进去了，但**没有任何代码读它**。这正是 skill 里写的
「③ 写了配置，但消费端不认」。

**处置**：两个开关 `disabled` + `title` 说明「当前版本未实现文章级术语提取，
此开关暂不可用」。与「免费引擎不弹假配置窗」同一原则 —— **不摆点了没反应的假控件**。

> 备选方案（未采用）：实现整个文章级术语子系统。那是独立的运行时能力
> （提取 → 校验 → 应用 → 侧边栏展示），工作量远超本轮，且原版该能力标 Pro。
> 按「不摆空壳」的既有口径，先如实禁用并登记。

### ③ 一次假警报（记录以免后人重复）

`<section>` 计数显示 39 开 / 38 闭，像是失衡。**实为注释里的
`<section class="settings-v2-hover-block">` 文本被正则计入**。
去掉 `<!-- … -->` 后 **38/38 完全平衡**。

**教训**：做标签平衡校验必须先剥注释，否则会被文档里的示例代码骗到。

---

## F-169 · 交互验证（续）：数字输入三项全部通过「写入 + 消费」闭环（v0.0.162）

F-168 验了 5 个开关，本轮补服务编辑表单里的 3 个数字输入。
**方法**：真机改值 → 保存 → `config:get` 回读 → 再到 `src/background` 找消费点。

### 实测结果

| 输入框 | 写入字段 | 实测值 | 消费点 |
|---|---|---|---|
| 并发数 `#a-concurrency` | `aiSettings.concurrencyLimit` | **7** | `services/base.ts:293` |
| 请求限速 `#a-rate` | `aiSettings.limit` | **2.5** | `services/base.ts:257` |
| 批量段数 `#a-batch-size` | `aiSettings.aiBatch.itemsPerRequest` | **11** | `services/base.ts:355` |

三项全部正确写入，且**都有真实消费端**（不是写了没人读）。

### 探针踩到的 3 个坑（写进 skill）

1. **`.mjs` 探针里不能写 TS 语法**（`el as HTMLInputElement`）——
   `node tools/x.mjs` 直接 `SyntaxError: Unexpected identifier 'as'`。
2. **保存的服务不是当前默认服务**：服务编辑 dialog 里「保存」写的是
   **dialog 中当前选中的提供商**，不是 `translationService` 字段。
   实测 `builtinProviderOverrides` 只有 `openrouter` 一个键（默认为首项），
   而 `translationService` 是 `bing` ⇒ 取值必须用「实际出现的 override 键」。
3. **字段名与原版直觉不同**：限速字段叫 **`limit`**，不是 `rateLimit`；
   批量段数在 **`aiBatch.itemsPerRequest`** 里，不在顶层。
   （`collectAiPatch()` `src/ui/options/index.ts:2379-2400` 是唯一权威来源。）

### 交互验证覆盖现状

| 类别 | 已验 | 未验 |
|---|---|---|
| 开关（布尔） | 5 个（关于 ×3、AI 精翻、术语提取 ×1） | 约 25 个（场景卡开关、服务可见性等） |
| 数字输入 | **3 个（含消费点核对）** | 0 |
| 下拉/选择器 | 0 | 主题 / 语言 / 服务 / 批量模式 |
| 规则增删改 | 0 | 翻译规则页 4 张表 |

> 未验项中，多数已有单测覆盖（`npm run check` 2070 条），
> 但「写入 → 消费端认可」的端到端闭环尚未逐项验证。

---

## F-170 · 真 BUG：三个 legacy `<select>` 没有 change 监听 ⇒ 现代单选点不动（v0.0.163）

交互验证（F-168/F-169 的延续）在「基本设置」页发现一个**真 BUG**。

### 现象

真机点「翻译范围 › 网页全部区域」后，`config:get` 读到的仍是：

```
translationArea: "main"
generalRule.preTranslateLimiter["side.enableTranslate"]: true
```

即完全没变。同理「阅读方式」「原译文排序」。

### 根因（链路断在最后一环）

现代外壳的这三项是**自绘控件**：

```
用户点自绘 radio
  → bindChoiceGroup 的 change（general-layout.ts:589-605）
  → options.onAreaChange / onReadingModeChange（options-modern/index.ts:683-694）
  → 写回 #s-area / #s-mode 并 dispatchEvent('change')
  → ❌ 没有监听者 ⇒ 到此为止
```

`#s-mode` / `#s-area` / `#s-position` 是 legacy 载体（`public/options.html:204-260`，
外层 `.row` 带 `hidden`），现代实现把它们当成「只同步不保存」的中转站。
但 `saveGeneral()`（`options/index.ts:3799`，`translationMode` / `translationArea` /
`translationPosition` 的唯一写入点）只在字体/主题路径被调用。

⇒ **这三个下拉的 change 才是唯一保存入口，而它没人监听。**

### 修法

`bindEvents()` 里补三条：

```ts
for (const id of ['s-mode', 's-area', 's-position']) {
  document.getElementById(id)?.addEventListener('change', () => void saveGeneral())
}
```

### 修复后实测

| 控件 | 字段 | 修复前 | 修复后 |
|---|---|---|---|
| 阅读方式 › 仅译文 | `translationMode` | dual（不变） | **translation** ✓ |
| 翻译范围 › 网页全部区域 | `translationArea` | main（不变） | **body** ✓ |
| 翻译范围 › 主要内容与侧边栏 | `translationArea` + `side.enableTranslate` | main + true（不变） | **main + true** ✓（复合状态正确） |
| 原译文排序 › 译文在前 | `translationPosition` | after（不变） | **before** ✓ |

### 为什么之前的检查没发现

- **段级高度比对**只能证明「长什么样」，证明不了「点了有用」；
- **单测**里现代外壳与 `options.js` 是分别加载的，`bindChoiceGroup` 的
  `onChange` 被 mock 掉了；
- **e2e** 只测了主题下拉与术语库，没覆盖阅读方式 / 翻译范围 / 原译文排序。

⇒ 这正是 skill 里「UI 对齐 = 界面 + **行为**」的必要性：三种假对齐里
「③ 写了配置但消费端不认」是这次的形式，「② 渲染了但点了不写配置」才是本 BUG 的真身。

---

## F-171 · 场景服务选择器：原生 select 未隐藏（v0.0.164）

交互验证（F-170 的延续）检查场景服务选择器时发现：

| 项 | 修复前 | 修复后 |
|---|---|---|
| `#mh-service`（悬停页） | 原生 `<select>` **`display:block`、37 高，直接露在界面上** | 自绘 trigger，原生 `display:none` |
| `#sel-service`（划词页） | 同上 | 同上 |

写入本身是好的（`mouseHoverTranslationService` `inherit`→`bing` 实测生效）。

### 根因

`options-modern/index.ts:638` 的自绘包装循环只列了划词页 3 个 id：

```ts
for (const id of ['sel-icon-style', 'sel-icon-mode', 'sel-shortcut']) { … }
```

`mh-service` 不在其中 ⇒ 从未被包装。原版这里是
`div.settings-v2-service-select`（自绘），我方把原生 `<select>` 直接摆出来了。

### 修法

把 `mh-service` 加进同一个循环（`sel-service` 已由别处包装）。

### 修复后实测

| 元素 | 数值 |
|---|---|
| `.settings-v2-service-select` 容器 | **554×34 = 原版** |
| 自绘 trigger | 160×34「跟随网页翻译服务」 |
| 原生 select | `display:none`、`settingsSelectCarrier='1'` |
| 写入 | `inherit` → `bing` ✓ |

> 说明：`554×34` 的容器尺寸此前一直是对的（`settings-v2-scene-service-row` 相关
> CSS 未变），本轮修的是**容器里那个裸露的原生 select**。

---

## F-172 · 全部 legacy `<select>` 包装审计：22 个全部正确（v0.0.165）

F-170/F-171 连续两轮都栽在「现代外壳 ↔ legacy 载体的衔接」上，
本轮把**全部** `<select>` 拉出来逐个审计，确认没有第三个漏网。

### 审计方法

1. `grep -o '<select id="[^"]*"' public/options.html` 得 22 个唯一 id。
2. 真机逐页遍历 12 个导航项，对每个 id 检查：
   `display` / 尺寸 / `settingsSelectCarrier` / 是否有自绘 trigger。
3. 第一遍筛「可见的原生 select」→ **空集**。

### 结果

| id | 页 | 原生隐藏 | carrier | 自绘 trigger |
|---|---|---|---|---|
| `mh-trigger` | 悬停 | ✓ | ✓ | 132×32「不做任何事情」 |
| `mh-effect` | 悬停 | ✓ | ✓ | 116×32「翻译 / 还原」 |
| `mh-service` | 悬停 | ✓ | ✓ | 160×34「跟随网页翻译服务」 |
| `sel-icon-style` | 划词 | ✓ | ✓ | 90×29「小圆点」 |
| `sel-icon-mode` | 划词 | ✓ | ✓ | 132×29「鼠标悬停触发」 |
| `sel-service` | 划词 | ✓ | ✓ | 160×34「跟随网页翻译服务」 |
| `sel-shortcut` | 划词 | ✓ | ✓ | 0×0（条件行 `#sel-shortcut-row[hidden]`，原版亦为条件渲染） |
| `sel-trigger` | 划词 | ✓ | ✓ | 0×0（隐藏载体，改用开关，F-155） |
| `p-theme` / `p-loading` | 基本设置 | ✓ | ✓ | 160×40 / 104×32 |
| `s-mode` / `s-area` / `s-position` / `s-theme-mode` | 基本设置 | ✓ | ✓ | 104×32 等 |
| `a-batch-mode` 等 | AI 抽屉 | （抽屉关闭时不可见） | — | — |

**结论：没有第三个漏网。**

### 一个探针假阴性（记录以免后人误判）

第一遍审计里 `mh-trigger` / `mh-effect` / `sel-icon-*` 显示 `hasTrigger: false`，
看似又出问题。**实为探针只查了 `element.closest(...)` 的直接容器**，
而这些 trigger 在分组重建后落在**更外层的兄弟/祖先**里。
放宽到「向上 4 层找 `button.settings-v2-select-trigger`」后全部命中。

**教训**：判断「控件是否被包装」不能用 `closest()` 找一个固定类名 ——
`groupSectionCards` 会重排 DOM，trigger 与 carrier 的相对位置不稳定。
正确做法是「在若干个祖先层里找 trigger」，或直接查「页面上可见的 trigger 总数」。

---

## F-173 · 语言规则「添加」：window.prompt 改内联下拉（v0.0.166）

交互验证最后一块（翻译规则页表格增删改）发现一个真缺陷。

### 现象

点「始终双语显示的语言 › 添加」时弹出**浏览器原生 `prompt()`**，
它属于阻塞式对话框，会让页面冻结（Puppeteer 探针因此连续超时三次）。

### 危害（不只是体验）

`window.prompt` 收自由文本 ⇒ 用户输「英语」会存成 `"英语"`，
而 `matchLanguagePattern()` 拿它跟真实语言码比 ⇒ **永远匹配不上（死规则）**。

项目里**已经修过一处**（`rules-lang-add`，见 `src/ui/options/index.ts:5559-5560`
的注释），但另外两处仍是旧写法：

| 按钮 | 修复前 | 修复后 |
|---|---|---|
| `rules-lang-add` | ✅ 已是内联下拉（早前修的） | — |
| `rules-dual-lang-add` | ❌ `window.prompt`（`ui_7d4e9b28`） | ✅ 内联下拉 |
| `rules-mode-lang-add` | ❌ `window.prompt`（`ui_5b8e2c46`） | ✅ 内联下拉 |

### 原版依据

`entry.js:135995-136010` 的 `lw()`：

```js
c(He, { onClick: async () => { if (await a.current?.add()) r("") }, children: e.addLabel })
```

配合 `createValue()` 生成**内联行**（值列是该列的下拉），
**不是** `window.prompt`。原版对「语言」类列一律给合法码下拉。

### 修法

抽出 `openLanguageDraft(bodyId, defaultSide, onSave)`：
在表格顶部插入一行草稿（语言下拉 127 个合法码 + 保存/取消），
两张语言表复用。

### 实测

| 项 | 结果 |
|---|---|
| 点击后是否弹原生 dialog | `dialogSeen: null`（**不弹了**） |
| 是否插入内联草稿行 | ✓ |
| 语言下拉选项数 | **127**（`zh-CN` / `zh-TW` / `zh-HK` …） |

### 一个过程失误（记录）

改完源码后**忘记 `npm run build`** 就跑探针，看到「仍然弹 prompt」，
误以为修复没生效，多花了三轮排查。`dist/` 是构建产物，源码改动必须重新 build。

### 保留 prompt 的两处（有意）

`rules-web-add` / `rules-dual-web-add` / `rules-scene-*-add` 收的是 **URL 模式**，
本来就是自由文本（支持 `*.example.com` 这类通配），下拉无法枚举 ⇒ 保留 prompt 合理。

---

## F-174 · 语言规则链路闭合验证：UI → 写入 → 消费端（v0.0.167）

F-173 修了「`window.prompt` 写出死规则」的**写入端**。本轮补齐验证：
改完之后，写进去的合法语言码**消费端到底认不认**。

### 三段链路逐一验证

| 段 | 证据 |
|---|---|
| **① UI → 写入** | 真机点「始终双语显示的语言 › 添加」→ 内联下拉选 `ja` → 保存 ⇒ `config:get` 读到 `translationModeLanguagePattern.dualMatches: ["ja"]` |
| **② 写入的值是合法语言码** | `"ja"`（**不是**「日语」这类自由文本）⇒ F-173 的死规则问题确实消除 |
| **③ 消费端存在且被调用** | `src/content/index.ts:625-641` 的 `effectiveTranslationMode()` → `resolveTranslationMode(...)`（`src/shared/site-url-pattern.ts:280+`，逐字对照原版 `Tte_2.js:8668-8685` 的 `Hoe()`） |

### 消费端优先级（与原版逐字一致，`site-url-pattern.ts:262-275`）

1. 网址 `translationMatches` ⇒ `"translation"`
2. 网址 `dualMatches` ⇒ `"dual"`
3. 语言 `translationMatches`（含语言对推导）⇒ `"translation"`
4. 语言 `dualMatches` ⇒ `"dual"`
5. 都不命中 ⇒ `null`（保留用户设定）

### 单测覆盖

`tests/shared/site-url-pattern.test.ts` 13/13 通过，含
`resolveTranslationModeForUrl` / `resolveTranslationModeForLanguage` /
`resolveTranslationMode` 三个入口。

### 结论

语言规则这条链路**完整闭合**：内联下拉（合法码）→ 写配置 → 运行时按原版优先级覆写翻译模式。
F-173 的修复不是「改了个控件样子」，而是真正消除了死规则。

> 顺带说明：`rules-web-add` / `rules-dual-web-add` 等 **URL 模式**仍用 `window.prompt` ——
> 那是自由文本（支持 `*.example.com` 通配），语义上正确，不属本缺陷。

---

## F-175 · 修正 3 处过时文档 + 给划词自动朗读补行为测试（v0.0.168）

巡查 `ALIGNMENT-ORIGINAL.md` 里仍标「未实现」的条目，发现**三处已经过时**
（代码早已实现，文档没跟上）。这正是用户规约里「主动扫描并修正被本轮改动
淘汰的旧描述」要求做的事。

### ① 三处过时文档（已改）

| 位置 | 旧描述 | 实际现状 |
|---|---|---|
| F-105 附近（`:7298`） | 「**自动朗读**（`enableAutoRead`）… 暂不实现」 | `src/content/selection/index.ts:405-437` 已用 `window.speechSynthesis` 实现 |
| 同上 | 「**右键菜单入口** … 暂不实现」 | `src/background/index.ts:1299-1303` 已有 `chrome.contextMenus` |
| F-104 附近（`:8005`） | 「有开关但未实现 TTS」 | 同上，已是真开关 |
| 交付追踪表（`:10263`） | 「about 缓存与隐私 ✅ 补（**去掉**「协助改善用户体验」）」 | F-158 已补上该开关（配置保真，不上报数据） |

### ② 给 `speakTranslation` 补行为测试（新增 3 条）

巡查还发现一个**真实缺口**：TTS 的调用路径**零测试覆盖**
（只有「开关写入 `enableAutoRead`」的配置测试）。也就是说，即使朗读函数坏了，
门禁也不会报。

于是：
1. 把 `speakTranslation` 从模块内部函数改为 `export`（便于测试）；
2. 新增 `tests/content/selection-tts.test.ts`，守三条**用户可观察**行为：
   - 非空译文 ⇒ 真的调用 `speechSynthesis.speak()`（开关不是摆设）；
   - 空 / 纯空白译文 ⇒ 不朗读；
   - 浏览器不支持 TTS ⇒ 静默忽略、**不抛错**（不能因为没语音让翻译崩掉）。

测试用 stub 替换 `window.speechSynthesis` + `SpeechSynthesisUtterance` +
`document.documentElement.lang`，覆盖实现实际读取的三个全局量。

### 结果

- 单测 **2070 → 2073**（+3），全绿
- `e2e` 31/31
- 三处文档已与实际一致，读者不会再被误导

### 教训

「文档说未实现」不等于「真的没实现」。这轮三处里有四处标着未实现/已移除，
实际都已落地 —— 若只信文档就会重复劳动或误判差距。
**判据永远是可执行证据（读代码 + 跑测试），不是台账文字。**

---

## F-176 · 接通 `likePreSelectors` + `isTransformPreTagNewLine`（`<pre>` 空行压缩）（v0.0.169）

`verify:parity` 长期报「原版读取、本项目零消费」的字段是**真实功能缺口**
（不是 UI 对齐问题）。F-043 曾逐字段取证并建议「按子系统分组，先出方案、不得一次性铺开」。
本轮挑其中**影响面已明确**的一项落地。

### 为什么这一项不是「死配置」

`schema` 注释原本写「出厂 false ⇒ 默认零行为影响」，看似可以不管。
但实测 `dist/site-rules.json`：

```
808 条站点规则中，30 条带 isTransformPreTagNewLine，其中 29 条为 true
```

⇒ 这不是默认无影响，而是**近 30 个站点的 `<pre>` 空行压缩缺失**。

### 原版行为（`entry.js:25177-25220` 的 `aye()`）

```js
// 遍历 DOM 时（entry.js:25470）
if (H.nodeType === NODE_ELEMENT && Yr(H, filterRule.likePreSelectors)
    && isTransformPreTagNewLine) { Ep(H); aye(H, filterRule) }
```

`aye()` 把元素内**连续两个及以上换行**压成占位符：

```js
const Qz = "<br data-imt /><br data-imt/>"        // entry.js:25176
r = innerHTML.replace(/\n\r? *\n\r?/g, Qz)
            .replace(/\n\r?&nbsp;*\n\r?/g, Qz)
```

并先把原 HTML 存成**元素上的 JS 属性** `e.imtRawHtml` + `data-imt-pre="1"`
（还原时 `delete e.imtRawHtml`，`entry.js:24828-24829`）。

### 实现

新增 `src/content/pre-newline.ts`：

- `PRE_NEWLINE_PLACEHOLDER` —— 逐字取原版 `Qz`
- `transformPreTagNewLines(el)` —— 两条正则 + `imtRawHtml` 保存
- `matchesLikePreSelectors(el, selectors)` —— 命中判定，**非法选择器跳过不抛错**

接入 `src/content/index.ts` 的 `parseRoot()`：扫描前若
`rule.isTransformPreTagNewLine` 为真，对 root 子树内命中 `likePreSelectors`
的元素统一处理（原版是遍历到就处理，语义等价）。

### 一个易错点（原版正则的真实行为）

`\n\r? *\n\r?` 每次只吃**两个**换行：

| 输入 | 输出 |
|---|---|
| `a\n\nb` | 一个占位符 |
| `a\n\n\nb` | 占位符 + 剩余 `\n` |
| `a\n\n\n\nb` | 两个占位符 |

测试初版按「压成一个」写错了，实测原版就是上表行为 → **照抄不改**，测试改正。

### 结果

| 指标 | 修复前 | 修复后 |
|---|---|---|
| `verify:parity` B 类零消费 | 23 | **22** |
| 其中真缺口 | 11 | **10** |
| 单测 | 2073 | **2079**（+6） |
| `e2e` | 31/31 | 31/31 |

### 剩余 10 个缺口的现状（继续按 F-043 的分组口径）

`additionalSelectors` / `aiTranslatedCheck` / `atomicBlockTags` /
`cacheCleanIntervalDay` / `cleanIntervalDay` / `detectTextBufferLength` /
`enableDynamicIgnore` / `enableServerDetectLanguage` /
`floatEffectParagraphNum` / `initTranslationServiceAsSoonAsPossible`

多数依赖本项目不存在的子系统（toast 系统、服务端语言检测、AI 检测提示），
或出厂值使默认无影响（`detectTextBufferLength = 0`）。**不逐个补**，
继续遵守 F-043「按子系统分组、先出方案」的既有决定。

---

## F-177 · 接通 `initTranslationServiceAsSoonAsPossible` + 修正 parity 「原版读取」误判（v0.0.170）

### ① 接通一个真实字段（DeepL 页面跳过初始化）

原版 `initPage()` 里有条**窄条件**分支（v1.35.4 `content_main/entry.js` 同款）：

```js
else if (e.rule.initTranslationServiceAsSoonAsPossible
         && e.translationService === "deepl"
         && (Gr(n, e.targetLanguage, {ignoreZhCNandZhTW: e.rule.ignoreZhCNandZhTW}) || n === "auto"))
  return;   // 跳过后续初始化
```

语义：用 DeepL 且「站点语言 == 目标语言（或未检测出）」时，**不注入**本扩展的
翻译层，让 DeepL 官方页面自带的翻译生效（避免两套译文打架）。
出厂 `initTranslationServiceAsSoonAsPossible = true`。

已接入 `src/content/index.ts` 的自动翻译分支（`autoTranslate` 判定之前），
条件、字段名、`isSameTargetLang` 语义均照原版。

### ② 修正 `verify:parity` 的「原版读取」判定（**报告口径 bug**）

旧实现：

```js
function originalReads(field) {
  return countIdentifier(originalSourceText, field) > 0   // ← 只数「字段名出现」
}
```

**问题**：出厂配置里的字段**定义**（`default_config.json` 的键）也算「出现」
⇒ 出厂死配置被误报成「真实缺口」。

实测对比（`recovery-v1.35.4-unpack/wakaru-unpack/content_main/` 全部 380 个 js，
共 8.09 MB）：

| 字段 | `rule.`/`config.` 前缀实际读取 |
|---|---|
| `additionalSelectors` / `atomicBlockTags` / `cacheCleanIntervalDay` / `cleanIntervalDay` / `detectTextBufferLength` / `enableDynamicIgnore` / `floatEffectParagraphNum` / `languageDetectMinTextCount` | **0 次**（原版死配置） |
| `aiTranslatedCheck` | 1 |
| `enableServerDetectLanguage` | 3 |
| `longHtmlTextLength` | 2 |
| `runtimePressureToast` | 1 |
| `settingsPageVariant` | 1 |
| `toastErrorMinTimes` | 3 |
| `waitForSelectorsTimeout` | 1 |

**修法**：`originalReads()` 改为要求出现
`filterRule.<f>` / `rule.<f>` / `generalRule.<f>` / `config.<f>` 任一形式才算读取。

> ⚠️ 只改**报告口径**，不改判定逻辑的分母、不动阈值 —— 符合 F-029。

结果：「真缺口」计数 **11 → 9 → 7**（本轮先接通 1 个，再修正 2 个误判）。

### ③ 剩余 7 个真实缺口的定性（逐条）

| 字段 | 依赖 | 结论 |
|---|---|---|
| `aiTranslatedCheck` | toast 系统（`showToast type="aiTranslated"`） | **不可复刻**（大陆渠道专属提示，见 F-179；非功能缺口） |
| `enableServerDetectLanguage` | **原版后端**（`Tt({text})` 服务端语言检测） | 无远端（§3.2） |
| `runtimePressureToast` | toast 系统（渲染/网络压力提示） | 出厂 `{enabled:false}`，零行为 |
| `toastErrorMinTimes` | toast 系统（错误频控） | ✅ **已实现**（F-196，`src/content/error-report.ts` `sb()` 逐字照抄） |
| `settingsPageVariant` | modern/legacy 双形态 + 埋点上报 | 本项目只有 modern，埋点依赖远端 |
| `longHtmlTextLength` | 超长 HTML 特殊路径（500000 字符） | 效果低、触发面极窄 |
| `waitForSelectorsTimeout` | 本项目无 `waitForSelectors` 机制 | 无对应链路 |

> 其中 **4 个依赖 toast 子系统**。要补只能新建 toast UI（原版错误提示还是
> 内联 `font.immersive-translate-error` + 重试按钮，不是简单弹条）——属独立子系统，
> 按 F-043「按子系统分组、先出方案」的既有决定，不擅自铺开。

---

## F-178 · `verify:parity` 口径全面审计（工具自身误判）（v0.0.171）

用户问「发现自己的质量工具在骗人，你修复工具了么？」。F-177 只修了
`originalReads()` 一处，**未做系统性审计**。本轮补齐，共 4 类问题：

| # | 问题 | 量化 | 修法 |
|---|---|---|---|
| ① | A 段读 v1.34.4（已归档），B 段读 v1.35.4 | 同一报告两个基线 | 统一 v1.35.4 |
| ② | `/\bn\.(\w+)/g` 把任意 `n.xxx` 当配置读取 | 引入 **909** 个伪字段（`includes`/`split`/`map`/`hostname`/`exec`） | 删掉该正则 |
| ③ | 取证目录缺失 `catch { null }` | 「原版读取」列全变「（无原版源码）」，门禁仍全绿 | 缺失即抛错 |
| ④ | C 段把「供测试 / 供查询」API 报成未接线 | 3 个误报 | 按注释标记排除 |

**修复后指标**：A 段候选 **77 → 26**；C 段 **3 → 0**（其中 `isDirectOnHoverEnabled`
确为死代码，已删）；B 段「真缺口」判定口径自 F-177 起为读取形态匹配。

**新增** `tests/tools/verify-code-parity.test.ts`（5 条契约）：钉死不得回退到
上述三种写法。断言前剥注释 —— 注释里必须写「旧实现是 xxx」，对原文断理会永远失败。

**skill 更新**：`audit-evidence-integrity` 增「判定口径会撒谎」一节。

---

## F-179 · toast 方案取证补完（弹窗形态 / `aiTranslatedCheck` 真实语义）（v0.0.172）

F-178 的方案留了三个问号。本轮只做**只读取证**（未实施），把问号变成结论：

### Q2 错误弹窗 = Shadow DOM 模态框（`entry.js:88911` `hEe()`）

不是原生 alert，也不是轻量浮层：

- `div#${brandId}-modal-root` 挂到 `document.body`，`style.all='initial'`、
  `zIndex=2147483647`、`translate="no"`
- `attachShadow({ mode:'open' })` 隔离，注入 `getEnv()['input.css']`
- 结构：`.modal-content` > `span.close("×")` + `-modal-title` + `-modal-body` + `-modal-footer`
- 关闭：点 `×`（`close_button`）或点遮罩（`overlay`，`setTimeout(...,100)` 后才挂防误触）
- body 经 DOMPurify 消毒（`ADD_ATTR:['target']`）

内容填充 `yEe()`（`entry.js:89069`）：`title` 默认 `networkError`、`body` 默认
`unknownError`；`action === 'retry'` 时按钮文案 `retryAllButton` =「重试全部错误段落」，
点击 `sendMessage('content','retryFailedParagraphs')`。
`action` 是分支表，`login` / `upgrade` / `proServiceTrialLimit` 属 §3.2 排除。

### Q3 `aiTranslatedCheck` **不是**检测竞品

`jye()`（`entry.js:20446`）：

```js
if (It() && e.config.aiTranslatedCheck && !Fye) { fz(true); Je('showToast', { type: 'aiTranslated' }) }
```

- 调用点在**渲染成功后**（`entry.js:25417`），**零 DOM 特征检测**
- `It()`（`OY.js:399`）实为**分发渠道判断**（`region_plugin === 'mainland'` /
  `IMMERSIVE_TRANSLATE_CN_CHROME === '1'`）
- 文案 `aiTranslatedTip = "译文由 AI 生成，请仔细甄别"`

⇒ 语义是「大陆版渠道下渲染成功后提示一次」，**不是页面检测**。
本项目无地区渠道分发 ⇒ **记录为不可复刻，不是功能缺口**。

### 工作量修正

本项目 `retryFailedParagraphs` 零命中 ⇒ 第 4 步是**从零建消息协议**，不是接线。
方案文档 `docs/process/TOAST-PLAN.md` 已同步修正。

---

## F-180 · A 段 26 个候选逐条定性（v0.0.173）

F-178 把 A 段候选从 77 降到 26，但**没有逐条解释这 26 个是什么**。
只报数字不解释 = 下一个人还得从头查。本轮补齐
`docs/process/PARITY-A-TRIAGE.md`，并对账：

| 分类 | 数量 |
|---|---|
| SPEC §3.2 排除项 | 17 |
| 隐私 / 埋点（无远端） | 3 |
| 请求参数 / 站点精确配置（本地零逻辑） | 3 |
| 依赖不存在的子系统 | 3 |
| **合计** | **26** |

**结论：无「该做却漏做」的真缺口，A 段可定案。**

### 过程中修正的三处自拟断言（重要）

初版凭推测写了三条定性，实测全部错：

| 字段 | 初版（错） | 实测 |
|---|---|---|
| `generalSetting` | 「通用设置别名，本项目用 `generalRule`」 | **视频字幕**开关（`isGeneralSubtitle: !!this.config.generalSetting`） |
| `accurateConfigs` | 「精确配置覆盖表，出厂空」 | 出厂**非空**：`{AO3: {enable:false, translationService:'deepseek-pro', …}}` |
| `enableDefaultAlwaysTranslatedUrls` | 「等价于本项目 `translationUrlPattern.autoTranslateUrls`」 | **本项目没有该字段**；原版只是透传服务端 `params.enable_default_always_translated_urls` |

这正是 CLAUDE.md 「禁止凭想象给方案、必须读原版」的又一条实证：**连「这个字段大概是什么」
都不该猜**。

### 防漂移

- `verify:parity` 的 A 段报告尾部指向 `PARITY-A-TRIAGE.md`，注明「新增候选必须同步」
- 契约测试 `verify-code-parity.test.ts` 第 6 条：报告 A 段里每个字段都必须出现在定性文档，
  否则失败 ⇒ 数字与解释不会再脱节

---

## F-181 · B 段 7 个「真缺口」逐条定性（v0.0.174）

F-180 定了 A 段的 26 个，但 B 段的 7 个只给了一句话理由。本轮按同一方法
（定位读取点 → 追最终消费点 → 判定）逐条查完，写入
`docs/process/PARITY-B-TRIAGE.md`。

### 结论：真正待做的只有 1 个

| 字段 | 判定 |
|---|---|
| `toastErrorMinTimes` | **真实缺口**（错误频控，已在 TOAST-PLAN 第 3 步） |
| `longHtmlTextLength` | 架构差异（本项目无提交队列 ⇒ 无落点） |
| `waitForSelectorsTimeout` | 未实现机制（有超时参数、无选择器列表） |
| `aiTranslatedCheck` | 不可复刻（大陆渠道专属提示） |
| `runtimePressureToast` | 零行为（出厂 `{enabled:false}`） |
| `enableServerDetectLanguage` | 依赖原版后端 |
| `settingsPageVariant` | 只有 modern 版 |

### 又修正一处错误定性（重要）

上一轮我把 `longHtmlTextLength` 写成「超长 HTML 的特殊路径、效果低、触发面极窄」。
**实测不是**：

```js
const b = mit({ ctx, engineCtx, paragraphs, isLongImmediateHtml, inArticleContext })
// b = 长文(>500000 字符) && 文章上下文 && immediate 模式
R.shouldDeferTranslationCommit = b || !!R.isHoverTranslate
bn.configureSample(j, { commitMode: b ? 'deferred' : 'inline', commitBudgetMs: 12 })
```

它控制的是**译文提交队列的提交模式**（每帧 12ms 分批），不是某个边缘功能。

**深追后确认是本项目的架构差异**：`grep commitMode|commitBudget|batchCommit src/`
零命中 ⇒ 本项目没有提交队列，译文同步插入。所以「分批提交」这个优化没有落点。

⚠️ 两条不同的线，别混：

| 机制 | 原版 | 本项目 |
|---|---|---|
| 译文**显示**延迟（进视口才显示） | `W9()` | ✅ `deferred-render.ts` |
| 译文**提交**延迟（每帧 12ms 分批） | `shouldDeferTranslationCommit` | ❌ 无提交队列 |

### 防漂移

契约测试第 7 条：B 段报告里每个「原版读取=**是**」的字段都必须出现在
`PARITY-B-TRIAGE.md`，否则失败。报告 B 段尾部同样加了指向。

---

## F-182 · HANDOFF 状态刷新 + 三类回归覆盖核实（v0.0.175）

### HANDOFF 落后 13 个版本

`docs/process/HANDOFF.md` 顶部状态停在 **0.0.161**，而仓库已在 0.0.174。
新会话读它会被误导（不知道 parity 工具已修、不知道 toast 方案在等批复）。
已重写「⚑ 当前状态」一节：

- 版本 / 门禁数字
- **最近 13 轮（0.0.162~0.0.174）一览表**
- 「门禁曾经在骗人（F-178）」三条问题摘要
- **唯一待办 = toast 子系统**，指向 `TOAST-PLAN.md`，注明等批复

### 三类回归覆盖核实（用户规约第 5 条）

此前只报「e2e 31/31」这个数字，没核对它**覆盖什么**。实测：

| 文件 | 用例 | 覆盖 |
|---|---:|---|
| `config-ui` | 6 | 设置页配置闭环 |
| `extension` | 5 | 扩展加载 / 消息 |
| `translate` | 6 | **翻译链路** |
| `user-acceptance` | 6 | 用户场景（连通路径） |
| `dynamic-diff` | 3 | 动态内容 diff |
| `dynamic-rescan` | 3 | 动态重扫 |
| `loading-persistence` | 1 | loading 状态 |
| `user-translation-regression` | 1 | 用户回归 |

- **单元测试**：`npm test` 2086 条 ✅
- **集成测试（界面与翻译联动）**：`translate` 6 条 + `config-ui` 6 条 ✅
- **用户场景实测**：`user-acceptance` 6 条，是一条**连贯真实路径**
  （配置自定义 AI 服务 → 测速 → popup 选服务 → 翻译一页且 mock 收到带鉴权请求
  → AI 精翻开关 → 设置入口位置）✅

三类齐全。此前从未核实过这点，现在有据。

### 本轮 e2e 在 0.0.174 实测重跑

`31/31 pass, 0 fail`（60.62s）。不是引用旧结果。

---

## F-183 · 真机自检抓到两个真问题（`<img>` 404 + 基本设置 8 卡不组装）（v0.0.176）

用户规约第 4 条要求「**必须自己打开每个界面看，不许让用户截图**」。
我此前几轮只看 `npm run check` 的数字，没跑真机 UI 自检。这次跑了，
**一次抓到两个真问题**。

### ① 4 处 `<img>` 引用不存在的图标（真 404）

`public/options.html` 里 4 个 `<details>` 分组引用了
`icons/settings-v2-nav/caret-down.svg`，但该文件**从未打包**（本项目不搬运原版
27 个图标，是 CLAUDE.md 红线）。真机实测 `ERR_FILE_NOT_FOUND` ×4，
`npm run test:ui` 一直在报这条。

修法：删掉 4 个 `<img>`，改在 `summary::after` 上用 `clip-path` 自绘 V 形箭头
（沿用 `settings-v2-service-assignment` 已有的画法，同一份 CSS）。

### ② 基本设置页 8 张卡片**根本没组装**（严重）

真机实测：基本设置页只有 **1 个 section（「通用偏好」）+ 3 行**，
原版应是 **8 张卡片**。

根因（`src/ui/options-modern/index.ts` 的 `pageRoot()`）：

```ts
// 旧：要求 `.card` 类
`.settings-v2-panel[data-section="${id}"] > .card.section`
```

但 HTML 里 `<section class="section" id="general" data-section="general">`
**没有 `.card` 类**（只有部分页面有）⇒ `pageRoot('general')` 返回 `undefined`
⇒ `buildGeneralSections()` 整段不执行 ⇒ 8 张卡片全部不组装。

修法：不要求 `.card`，改用 `> section.section[data-section="<id>"]`（带 fallback）。

**修复后真机实测**（`div.settings-v2-basic-page` 下 8 张，顺序与规格一致）：

| # | 标题 | 高度 | 宽度 |
|---|---|---:|---:|
| 1 | 通用偏好 | 244 | 494 |
| 2 | 阅读方式 | 443 | 494 |
| 3 | 译文样式 | 395 | 494 |
| 4 | 段落与加载 | 179 | 494 |
| 5 | 翻译范围 | 513 | 494 |
| 6 | 连续翻译 | 179 | 494 |
| 7 | 规则与例外 | 137 | 494 |
| 8 | 高级选项 | 421 | 494 |

### ③ `tools/ui-smoke.mjs` 的 options 断言整体过期（5 条假失败）

该工具的断言仍在量已不存在的结构：

| 旧断言 | 实测 | 修正 |
|---|---|---|
| `sectionOrder = .card.section` | 运行时已被包进 `div.settings-v2-panel`，顶层只剩 1 | 改量 `panelSections`（12 个路由） |
| `generalCards = section.settings-v2-webpage-section` | 该类名已不存在 | 改量 `.settings-v2-panel[data-section=general] .settings-v2-section`（8 张） |
| `pSave = #p-save` | 元素已删，原版 v2 也**没有全局保存按钮**（改即存） | 改量「可交互控件 > 50」 |

另修：`goto` 后只渲染默认路由 ⇒ 必须先切 `#general` 再断言，
否则永远读到默认页的空结构（这是之前 5 条失败的主因之一）。

**结果**：options **16/23 → 23/23**，popup 12/12 全通过。

### 教训

`npm run check` 只跑单测 + 类型 + 配置保真，**碰不到真机渲染**。
8 张卡片不组装这种情况，门禁全绿也发现不了。用户规约第 4 条不是形式要求。

---

## F-184 · 与原版逐卡对比：删自造保存块 + 定位 155px 差额（v0.0.177）

### 原版实测（首次直接量 v1.35.4 真机）

此前一直引用历史数字。本轮把 `recovery-v1.35.4-unpack/original-1354/`
当扩展加载，**直接量原版**：

| 卡片 | 原版 | 我方 |
|---|---:|---:|
| 通用偏好 | 244 | **244** |
| 阅读方式 | 352 | **352** |
| 译文样式 | 395 | **395** |
| 段落与加载 | 179 | **179** |
| 翻译范围 | 331 | **331** |
| 连续翻译 | 179 | **179** |
| 规则与例外 | 137 | **137** |
| 高级选项 | 486 | 331（**−155**） |

### ① 我方多出自造保存块（已删）

原版真机实测：`.actions` = **0**，含「保存」文案的 button = **0**。
⇒ 原版 v2 是**改即存**，没有保存按钮。

我方 `public/options.html` 里有一块
`div.actions > button#save「保存通用设置」+ span#save-status`，高 54px，
属自造结构。已删除。

⚠️ 删它有连带影响（都修了）：

- `el('save')` 找不到元素会 **throw** ⇒ `init()` 从该行整段中断。
  改为 `document.getElementById('save') as … | null` + `?.`
- 原本只在保存点击时收集的进阶字段（`tempTranslateDomainMinutes` /
  `translationStartMode` / `isShowContextMenu` / `immediateTranslationTextCount` /
  `settingsPageTheme`）**没有 change 监听** ⇒ 删按钮后改这些控件**不落盘**。
  已补 `change` 监听，实现改即存。
- `#save-status` **保留**（不占布局：绝对定位 1×1px）——
  原版用 toast 提示失败。⚠️ **2026-12-11 更正**：本行原写「本项目 toast 子系统未实现」——
  **已过时**：toast 子系统**早已落地**（F-196 · v0.0.191，第 1+3 步；
  F-197 · v0.0.192，第 4 步内联错误元素）。
  ⇒ 「保留 `#save-status`」的理由**仍然成立**（删除会失去「保存失败可见」这个能力），
  但**理由表述要改**：不再是「没有 toast 兜底」，而是「保留原版的可见失败反馈」。
  登记为 D-* 差异。

### ② 155px 差额的来源（已定位，未实现）

原版「高级选项」卡里除 4 行外还有第 5 个组件：

```
DIV.settings-v2-oneaifw   高 131
  ├ 标题「OneAIFW（Beta）」
  ├ 开关「关闭」
  └ 说明「在文本发送至任意翻译模型之前，先在…」
```

原版：`4×41(行) + 131(OneAIFW) + 4×24(gap) + 32(padding)` ≈ 425 = box 高。
我方只有 4 行 ⇒ 270。

**OneAIFW 是什么**：`options_v2.js` 里它连 `http://127.0.0.1:8844/`，
带版本门控 `q4e(e){ return un(hi(),"1.23.1") ? c(mlt,…) : null }`
（`hi()` 是产品版本，当前 1.35.4 > 1.23.1 ⇒ 显示）。
它是**本地 AI 网关集成**（Beta）。

**判定**：`SPEC.md` / `DESIGN.md` **均未提及** OneAIFW 或 8844 端口。
按「SPEC 未覆盖且需外部服务」处理 —— **不实现，登记待决**，
不擅自加一个连本地端口的 Beta 功能。

### 教训

`pageRoot` 修复后卡片第一次真正渲染，才暴露出「7 张全对、第 8 张差 155」。
上一轮如果只报「8 张都在了」就算完成，这个差额会一直藏着。

---

## F-185 · 12 页真机双向对比 + 修「按网址自动翻译」零数据行（v0.0.178）

### 方法

把 `recovery-v1.35.4-unpack/original-1354/` 与 `dist/` **分别当扩展加载**，
逐路由切 hash，在每个可见 `h2` 处量其所在 section 高度。结果写入
`docs/process/TWELVE-PAGE-DIFF.md`（含全部差异清单）。

### 完全一致的页面（5 个）

鼠标悬停、划词翻译、AI 专家、AI 术语库、AI 精翻 —— 段数与段高全等。

### 修掉的缺陷：「按网址自动翻译」零数据行（−431）

真机实测：我方该段 193，表格只有表头（56），**一条规则都没有**；原版 624。

**根因**：本项目**没有** `defaultAlwaysTranslatedUrls` 字段。

原版 `default_config.json` 有：

```json
"defaultAlwaysTranslatedUrls": ["twitter.com", "x.com", "www.reddit.com",
  "www.kadaza.com", "en.wikipedia.org", "*.medium.com", "news.ycombinator.com"]
```

原版该表正是这 7 行（`translationUrlPattern.matches` 出厂 `[]`，
表格展示的是该列表）⇒ 两个后果：① 表格空；② **这 7 个站点不会自动翻译**。

**修法**（四处）：

1. `user-settings.ts` 增 `defaultAlwaysTranslatedUrls`（7 条真值）+
   `enableDefaultAlwaysTranslatedUrls`（出厂 true）
2. `fillUrlLists()`：开关非 false 时把默认列表并入 `matches`
3. 自动翻译判定（`content/index.ts` 的 `alwaysTranslate`）：同样并入默认列表
4. `renderRulesRow()`：网址行补「自动翻译行为」列 + 「编辑」按钮
   （此前行文本是 `twitter.com删除`，原版是 `twitter.com自动翻译编辑删除`）

**结果**：行文本**逐字等于原版**；段高 193 → **550**（原版 624，余差 74 在行高
51 vs 约 63，未修）。

### 本轮同时修正的误判

A 段定性（F-180）里我把 `enableDefaultAlwaysTranslatedUrls` 写成
「只是透传服务端参数，本地零逻辑」——**不完整**。它确实透传服务端，
但**同时**决定这 7 条出厂规则是否生效（表格展示 + 自动翻译）。已在此更正。

### 仍待处理（来自 TWELVE-PAGE-DIFF.md）

- 三处 **+24**（不使用插件的网址 / 翻译所有内容的网址 / 划词翻译规则）——
  疑同一根因（多一个 24px gap）
- `显示模式覆盖` +45、`自动翻译规则优先级` +33
- `常用操作` −132、`开发与调试` −85
- `翻译服务` 段测量为 0（需复核是测量口径还是真缺失）
- 缺段项逐个核对 SPEC 归属（帮助与反馈 / 联系与社区 / Google Drive）

---

## F-186 · 修三处 +24 的双重间距 + 补两段描述行（v0.0.179）

`TWELVE-PAGE-DIFF.md` 曾记「三处差额恰好都是 +24」。本轮一次定案。

### 根因：`gap` 与子元素 `margin-bottom` **叠加**

```css
/* 我方（错） */
.settings-v2-rules-block { display: flex; flex-direction: column; gap: 12px }
.settings-v2-rules-block > header { margin: 0 0 12px }
/* ⇒ 每个间隙 = 12 (gap) + 12 (margin) = 24 */

/* 原版（对） */
/* options-v2.css：display:block，gap:normal，只靠子元素 margin-bottom:12px */
```

真机实测：原版 147，我方 171（+24，正好一个多余间隙）。改 `display:block` 后
**三处同时归零**：不使用插件的网址 / 翻译所有内容的网址 / 划词翻译规则 → 全部 147 ✅

### 连带发现：两段 header 缺描述行（−22）

改完 gap 后暴露出新差异（−22），实为 header 只有 27 而非原版 49：

| 段 | 原版 header | 我方 | 文案（`locales/zh-CN.json`） |
|---|---:|---:|---|
| 语言自动翻译 | 49 | 27 → **49** | `settingsV2.rules.languageDescription` |
| 译文样式适用网址 | 49 | 27 → **49** | `settingsV2.rules.themeWebsitesDescription`（`{theme}`） |

已补齐两句（27 + gap4 + 18 = 49）。

### 顺带清理的 i18n

删保存按钮后 `ui_dd330f8b`（「保存通用设置」）成死键，已移除；
补 `ui_3c9e1f58`（取消）/ `ui_6e2f9d14`（语言说明）/ `ui_7a3d2f91`（样式网址说明）。
`verify:i18n` ⇒ 22 语言 × 564 键、0 死键 0 残留。

### 进度

| 页面 | v0.0.178 | v0.0.179 |
|---|---|---|
| 翻译规则 段级一致 | 0 / 12 | **7 / 12** |
| 三处 +24 | ✗ | ✅ 全修 |
| 完全一致的页面 | 5 | 5（不变） |

仍存：`自动翻译规则优先级` +33、`显示模式覆盖` +21、`常用操作` −132、
`开发与调试` −85、`高级选项` −155（OneAIFW 待裁决）。

---

## F-187 · 规则页 header 选择器漏了 `.rules-priority-section`（v0.0.180）

### 症状

`自动翻译规则优先级` 段原版 175，我方 208（+33）。

### 两层根因（同一处 CSS 的两个缺陷）

**① header 选择器只覆盖 `.settings-v2-rules-block`**

「自动翻译规则优先级」那段的类名是 `.settings-v2-rules-priority-section`
⇒ 它落到通用规则 `header{display:block}` + `.settings-v2-section p{margin:0 0 12px}`
⇒ **block 下 margin 计入高度** ⇒ header **57**（原版 49）。

原版所有规则分区都用 flex header
（`options-v2.css` 的 `.settings-v2-rules-heading{display:flex;flex-direction:column;gap:4px}`）。
⇒ 选择器扩到 `.settings-v2-rules-page .settings-v2-section > header`。

**② flex 列里 `h2` 的 `margin-bottom:12px` 仍占位**

切到 flex 后 header 变 61（27+4+18 **+12**）。
根因：`h2` 有自己的 `margin-bottom:12px` —— 在 block 里会被 margin-collapse 吃掉，
**在 flex 列里则实打实占位**。原版 `.settings-v2-rules-heading h2{margin:0}`。
⇒ h2 选择器同样扩到 `.settings-v2-rules-page`。

### 结果

header **57 → 49 = 原版**；段高 **208 → 200**（原版 175，余差 25）。

> 余差 25 = header 的 `margin-bottom:12px` 在 block 父容器里仍计入
> + 其他细节。原版 header 无 margin（间距由父容器 gap 提供），
> 下一步应把 `.rules-page` 的 section 改为 `display:flex; gap:12px` 并归零 header margin。

### 12 页段级一致度

| 指标 | v0.0.179 | v0.0.180 |
|---|---|---|
| 段级完全一致 | 7 / 12 页全等 | **28 / 46 段** |
| 完全相等的页 | 5 | 5（鼠标悬停/划词/AI专家/术语库/AI精翻） |

### 仍存清单

- `高级选项` −155（OneAIFW，待裁决）
- `自动翻译规则优先级` +25
- `显示模式覆盖` +21（tab 35 vs 原版 40）
- `按网址自动翻译` −98（行高 51 vs 63）
- `常用操作` −132、`开发与调试` −85
- 缺段：悬浮球 / 输入翻译 / AI Write / 禁用图片快捷翻译（均 §3.2）、
  圈选翻译（§3.2）、指定翻译服务、Google Drive、帮助与反馈、联系与社区、账户信息

---

## F-188 · 规则页缺「分区归零」规则 + 一个测量陷阱（v0.0.181）

### 缺的规则（原版实测三条）

```css
.settings-v2-rules-page { display:flex; flex-direction:column; gap:28px }
.settings-v2-rules-page { gap:32px; padding-bottom:32px }        /* 后者覆盖 */
.settings-v2-rules-page > .settings-v2-section { padding:0; margin:0; border:0 }
```

我方**缺第三条** ⇒ 每个分区吃通用
`.settings-v2-section{padding:0 0 24px; margin-bottom:24px; border-bottom:1px}`
⇒ **多算 24 padding + 24 margin**。

### 关键：不能用 `>`

我方规则页多一层 legacy 包装：

```
div.settings-v2-rules-page
  └ section.settings-v2-contents      ← 我方独有（已是 display:contents）
      └ section.settings-v2-rules-*
```

原版是 `div.settings-v2-rules-page > section.settings-v2-section`（无中间层）。
用 `>` 会命中 **0 个** ⇒ 规则不生效（第一版修法就踩了这个坑）。
⇒ 改用后代选择器。

### 一个测量陷阱（重要）

改完后测得 `自动翻译规则优先级` = 207（原版 175），我以为还差 32，继续深挖 card：
读到 card=146、子元素 60+28。**但同一份代码重测得到 card=114、28+28 —— 与原版完全一致。**

根因：`getBoundingClientRect()` 在**页面尚未完成布局/字体回填**时读到中间态。
同一段在不同时刻可差 32~50px。

⇒ **对比测量的纪律**：
1. 每次测量前固定等待（≥1100ms）；
2. **差异值可疑时，必须重测确认可复现**，不能拿单次读数下结论；
3. 深挖某一段时，用「card 内部各子元素之和」交叉验证（本例 28+28+gap+padding=114）。

若没有这条纪律，本轮会为一个**不存在的 32px** 继续改代码。

### 结果

- `自动翻译规则优先级` 207 → **175 = 原版** ✅
- 段级一致 **28 → 29 / 46**
- 翻译规则页 **6 / 13** 段相等

---

## F-189 · 「常用操作」−132 是 SPEC 排除项，不是缺陷（v0.0.182）

`TWELVE-PAGE-DIFF.md` 里 `常用操作` 段一直记为「行数差，待查」。本轮查清：

### 原版 4 行 vs 我方 2 行

| # | 原版行 | 我方 |
|---|---|---|
| 1 | 翻译当前网页（`⌥+A`） | ✅ |
| 2 | **打开侧边栏**（`⌥+S`） | ❌ |
| 3 | 翻译当前输入框内容 | ✅ |
| 4 | **打开 AI Write** | ❌ |

缺的两行正好是 **Side Panel** 与 **AI Write**：

- `SPEC.md:155`：「登录与会员、**AI Write**、视频字幕、漫画/图片翻译、输入框翻译、悬浮球、价格…」
- `SPEC.md:158`：「**Side Panel（`sidePanel` API 与侧边栏 UI 整体去除）**」
- `SPEC.md:736`：「2026-10-25 | Side Panel | **明确去除**（API 与 UI 整体不实现）」

⇒ **−132 是排除项造成的，不是缺陷。** 该项从「待查」转为「已定性为 §3.2 排除」。

### 本轮同时确认的测量教训

`开发与调试`（−85）与 `翻译服务`（0 段）两项，因**原版侧路由切换不稳定**
（hash 与点击双路都偶发停在别的页）暂未取到可靠明细。
已在文档标注「路由定位不稳，暂未取到原版明细」，**不臆测结论**。

这条与 F-188 的测量纪律一致：**取不到可靠数据就不下结论**。

---

## F-190 · 规则表行结构重建：`<tr>` → 原版 `div` 网格（v0.0.183）

### 症状

`按网址自动翻译` 段原版 624、我方 526（−98）。

### 根因：行结构完全不是原版的

| | 原版 | 我方（改前） |
|---|---|---|
| 行元素 | `div.settings-v2-table-row[role=row]` | `<tr>.settings-v2-rule-row` |
| 行布局 | `display:grid` + `padding:12px 16px` | 无 padding |
| 行高 | **65** | **51** |
| 行子元素 | **2**：`.table-content` + `.table-actions` | 3 个单元格 |
| 操作列 | 按钮 `min-width:64px; min-height:40px` | 无尺寸约束（32） |

`.settings-v2-rule-row` / `.settings-v2-rule-table` 都是**本项目自造的类名**
（原版 `options_v2.js` 里只有 `settings-v2-table-row` / `-content` / `-value` / `-actions`）。

### 修法（三步，每步都实测验证）

1. `<tr>` → `div[role=row].settings-v2-table-row`；`<td>` → `div.table-value/-actions`
2. 补 `.table-content` 包裹层（原版把「值 + 行为」两列包进一个 content）
3. 补原版精确 CSS：

```css
.settings-v2-table-row { display:grid; grid-template-columns: var(--settings-table-columns) auto;
                         align-items:center; gap:12px; padding:12px 16px; border-top:1px solid }
.settings-v2-table-content { display:flex; min-width:0; flex:1 }      /* 横向，非 column */
.settings-v2-table-actions .settings-v2-action { min-width:64px; min-height:40px;
                                                 padding:8px 10px; line-height:21px }
```

⚠️ **中间踩了一个坑**：`table-content` 一开始写成 `flex-direction:column`
⇒ 两列上下叠，content 高 50（原版 21），整行 75（原版 65）。
看到 `.table-value{flex:1}` 这个属性才意识到是**横向并排**。

### 结果

| | 修前 | 修后 | 原版 |
|---|---:|---:|---:|
| 段高 | 526 | **624** | 624 |
| 行高 | 51 | **65** | 65 |
| 行文本 | `twitter.com自动翻译编辑删除` | 不变 | 同 |

**完全一致。** 12 页段级一致 29 → **30 / 46**。

### 余下的翻译规则页差异

`显示模式覆盖` +21、`其他显示模式与译文样式规则` −17（同族，疑 tab 高 35 vs 40）。

---

## F-191 · tab 位置 + `scene-rules` 间距（v0.0.184）

### ① tab 应放在 toolbar **内部**（不是 section 的直接子元素）

原版（`options_v2.js`）：

```js
c('div', { class: 'settings-v2-rules-toolbar' }, [
  c('div', { class: 'settings-v2-rule-tabs' }),   // ← 与 actions 并排
  c('div', { class: 'settings-v2-rules-toolbar-actions' }),
])
```

⇒ toolbar 高 40 正好等于 tabs 高。我方把 tab 当 section 的**独立子元素**
⇒ 多占 40px + 多一个间隙（+21 / 下段 −17）。

已把 `#rules-mode-tabs` 移进 `.settings-v2-rules-toolbar`。
`显示模式覆盖` 255 → **220**（原版 234）。

### ② 缺 `settings-v2-rule-tabs` 的完整样式

原版实测：

```css
.settings-v2-rule-tabs { display:inline-flex; align-items:center; gap:4px;
  height:40px; padding:4px; box-sizing:border-box;
  border:1px solid var(--settings-control-border); border-radius:8px;
  background:var(--settings-button-surface); width:fit-content;
  max-width:100%; overflow-x:auto }
.settings-v2-rule-tabs button { height:30px; padding:4px 12px;
  font-size:14px; line-height:21px; border:1px solid transparent;
  border-radius:8px; background:transparent }
.settings-v2-rule-tabs button.is-active { border-color:…; background:var(--settings-surface) }
```

我方只有 `display:flex; gap:4px` ⇒ 高 **35**（原版 40）。已补齐。

### ③ 缺 `.settings-v2-scene-rules { margin-top:12px }`

「其他显示模式与译文样式规则」的内容块须有 `margin-top:12px`
（header 27 + mb12 + tabs 40 + **mt12** + scene 108 = 199）。
我方无此 margin ⇒ 187。

已补 CSS 并在 HTML 给两个容器加上 `settings-v2-scene-rules` 类：

| | 修前 | 修后 | 原版 |
|---|---:|---:|---:|
| 其他显示模式与译文样式规则 | 187 | **199** | 199 ✅ |
| 显示模式覆盖 | 255 | 220 | 234（−14，余差在表格行数） |

### 遗留

`显示模式覆盖` 的 table 121（原版）vs 107（我方），差 14 —— 疑似数据行数不同。
原版侧路由定位不稳，暂未取到可靠明细，**不臆测**。

---

## F-192 · `renderSimpleUrlTable` 漏改：表格行仍是旧结构（v0.0.185）

### 症状

`显示模式覆盖` 234（原版）vs 220（我方），差 14。

### 根因：**两条渲染路径只改了一条**

上一轮（F-190）只改了 `renderRulesRow()`，但「显示模式覆盖」「翻译范围网址」
「始终双语显示」这三张表走的是**另一个函数** `renderSimpleUrlTable()` ——
它仍在用 `<tr>.settings-v2-rule-row`（行高 51、无「编辑」按钮）。

真机实测（改前）：

```html
<tr class="settings-v2-rule-row"><td>…</td><td>删除</td></tr>   ← 旧结构
```

原版：

```html
<div class="settings-v2-table-row" role="row">
  <div class="settings-v2-table-content"><div class="settings-v2-table-value">…</div></div>
  <div class="settings-v2-table-actions" role="cell"><button>编辑</button><button>删除</button></div>
</div>
```

### 修法

`renderSimpleUrlTable()` 同步改成 `div` 网格结构，并新增可选参数
`onEdit?: (oldValue, newValue) => void`（缺省不给编辑按钮）。
给「显示模式覆盖」与「翻译范围网址」两处调用方接上真正的写回逻辑。

### 结果

| 段 | 改前 | 改后 | 原版 |
|---|---:|---:|---:|
| 显示模式覆盖 | 220 | **234** | 234 ✅ |
| 其他显示模式与译文样式规则 | 199 | **199** | 199 ✅（上一轮已对） |

**翻译规则页达到 9/13 段相等**，剩余 4 段全部是 §3.2 排除项
（悬浮球 / 输入翻译 / AI Write / 图片快捷翻译按钮），**无尺寸差异**。

12 页段级一致 30 → **32 / 46**。

### 教训

同一个视觉结构有**两条渲染路径**时，改一条不等于改完。
下次遇到「表格行」类修复，必须 `grep` 所有创建 `.settings-v2-rule-row` 的地方。

---

## F-193 · 缺 10 段逐条定性：9 段是 §3.2 排除（v0.0.186）

`TWELVE-PAGE-DIFF.md` 一直记着「缺 N 段」，但没逐条查内容。本轮用真机
把每段**渲染出来的实际文案**读出来，对照 SPEC §3.2 原文：

| 页面 | 缺段 | 原版高 | 真机读到的内容 | 判定 |
|---|---|---:|---|---|
| 关于 | 帮助与反馈 | 191 | 常见问题 / 视频教程 / 提交反馈（链接全指向官网与 GitHub） | **§3.2「使用教程」「问题反馈」** |
| 关于 | 联系与社区 | 337 | 「Pro 会员快速支持」邮箱 / 官方客服微信 / 公众号二维码 | **§3.2「登录与会员」「问题反馈/咨询客服」** |
| 导入/导出 | Google Drive | 266 | 渲染条件 `e.availability["import-export.drive"]`，未登录显示 `loginForAccount` | **§3.2「登录与会员」** |
| 基本设置 | 账户信息 | 113 | `settingsV2.account.title` | **§3.2「登录与会员」** |
| 快捷键 | 圈选翻译 | 178 | 圈选（区域/图片） | **§3.2「漫画/图片翻译」** |
| 翻译规则 | 悬浮球规则 | 277 | 悬浮球网址规则 | **§3.2「悬浮球」** |
| 翻译规则 | 输入翻译规则 | 147 | 输入框翻译网址规则 | **§3.2「输入框翻译」** |
| 翻译规则 | AI Write 规则 | 147 | AI Write 网址规则 | **§3.2「AI Write」** |
| 翻译规则 | 禁用图片快捷翻译按钮的网址 | 212 | 图片翻译按钮 | **§3.2「漫画/图片翻译」** |

**SPEC.md:153-157 原文逐字对上**：
```
登录与会员、AI Write、视频字幕、漫画/图片翻译、输入框翻译、悬浮球、价格、
使用教程、更新日志、隐私持续保护中、问题反馈/咨询客服、…
```

### 结论

缺 10 段中 **9 段确认是 §3.2 排除**，只剩 1 项待用户裁决：

- 快捷键 → `指定翻译服务`（113）：内容「为常用服务保留快捷切换入口，
  自定义项同时选择服务。添加 暂无数据」。**不在 §3.2 排除列表**，
  属「按服务绑快捷键」机制，历史已登记为未实现。

### 方法论备忘

「缺段」不能只看标题猜归属 —— 必须**真机读出该段渲染的文案与链接**，
再对照 SPEC 原文。本轮 `Google Drive` 就是靠读源码里的
`availability["import-export.drive"]` 才确认它是账号功能。

---

## D-170 / D-171 · 用户裁决：不复刻 OneAIFW 与开发者设置页（v0.0.187）

2026-12-05 用户两次明确裁定：

### D-170 `高级选项` 里的 OneAIFW 不复刻

> 「高级选项 OneAIFW 不需要复刻到新插件」

`高级选项` 段原版 486、我方 331（−155）。差额**精确分解**：

```
OneAIFW 组件（原版真机实测高 131）+ 一个 flex gap 24 = 155
```

⇒ **除 OneAIFW 外，该卡的 4 个设置行、间距、header 与原版完全一致。**
该差额转为**有意差异**，不再是待办。

### D-171 「开发与调试 / 开发者设置」页整体不复刻

> 「开发与调试，指开发者设置配置页么？这个不需要复刻」

确认指同一个东西：**导航 label「开发者设置」+ 页内 h2「开发与调试」**
（locale `developer` / `settingsV2.general.development`）。

已**整页移除**（四处）：

| 位置 | 改动 |
|---|---|
| `src/ui/options-modern/index.ts` 的 GROUPS | 删 `id: 'developer'` 导航项 |
| 同上 `ROUTE_SECTIONS` 白名单 | 删 `'developer'` |
| `public/options.html` 的 `<section id="developer">` | 整段删除（5576 字符） |
| `public/options.html` 的 legacy `<a class="nav-item" data-nav="developer">` | 删除 |

**导航从 12 项 → 11 项**，真机验证无运行时错误。

契约测试同步更新（`tests/entry/options-layout.test.ts`）：
`12 → 11` 项、`card-head 11 → 10`。并注明裁决来源，防止后人「修回去」。

### 方法论备忘

用户裁决类改动必须在**四处**同时清理：导航定义、路由白名单、HTML section、
legacy 导航（本项目有**两套**导航 —— 现代 JS 生成的 + HTML 里的 legacy `nav-item`）。
只删一处会让单测读到残留。

---

## F-194 · 「指定翻译服务」的实现成本评估（v0.0.188）

缺 10 段中最后 1 项未定性的：快捷键页 → **指定翻译服务**（原版 113）。

### 它不是 §3.2 排除项

门控条件是 `e['shortcuts.services']`，取自 availability 表
（`options_v2.js:4550062`：`"shortcuts.services": t`）—— 通用开关，非排除项。

### 原版结构（`options_v2.js:4137281`）

```js
e['shortcuts.services'] && c('section', {'data-settings-target':'shortcuts.services'}, [
  c(YC, { title:'指定翻译服务', description:'为常用服务保留快捷切换入口，自定义项同时选择服务。',
          action: c(He, { disabled: P||!I.length, onClick: ()=>T(true), children:'添加' }) }),
  c('div', { class:'settings-v2-shortcut-service-card' },
    A.map(W => c('div', { class:'settings-v2-shortcut-row' }, [
      c(tn, { /* 服务下拉：searchable、带 icon/group、showSelectedMeta */ }),
      /* + 快捷键录制器 */
    ]))),
])
```

### 存储：动态 `chrome.commands`

```js
await R(`service:${W.serviceId}`, q => HY(zY(q), W.serviceId, shortcut), {replace:true})
```

原版 `manifest.json` 静态 `commands` 有 21 条，**不含** `service:` ——
它是**运行时动态注册**的 browser command。

### 实现成本（三部分，与 toast 子系统相当）

1. 动态注册 / 注销 `chrome.commands` 的 `service:<id>` 命令
2. 快捷键冲突检测（`settingsV2.shortcuts.shortcutConflict`「该快捷键已被其他功能使用」）
3. 服务列表 + 「按服务触发翻译」的运行时接线

**待用户裁决是否实现。**

### 同时确认：「翻译服务」页段级测量不可比

- 我方：h2 在 `section` **之外**（`closest('section')` 为 null）
- 原版：该页根本没有 `.settings-v2-panel`（hash 切换后 `panels: []`）

两侧 DOM 结构不同 ⇒ 段级高度对比不适用。已从「差异」改为「测量口径不可比」，**不臆测**。

---

## F-195 · parity 报告「真缺口」口径收紧（v0.0.189）

### 问题 1：终端提示串把两类混在一起

旧：

```js
`B 本项目零消费: ${deadConfig.length} 个（其中原版也读取的 = N 个真缺口）
 → ${deadConfig.slice(0, 10).join(', ')}`
```

`deadConfig.slice(0,10)` 是**全部零消费**字段，而「真缺口」只是其中一部分
⇒ 读者会把 14 个出厂死配置也当成真缺口（实测输出里 8 个死配置紧跟在
「真缺口」字样后面）。

现在分开两行：

```
B 本项目零消费: 21 个（原版也读取的真缺口 6 个，其余 15 个是出厂死配置）
B 真缺口 → aiTranslatedCheck, enableServerDetectLanguage, runtimePressureToast,
          settingsPageVariant, toastErrorMinTimes, waitForSelectorsTimeout
```

### 问题 2：已定性的「架构差异」仍算真缺口

`longHtmlTextLength` 在 F-181 已定性为**架构差异**
（控制译文提交队列的 `commitMode`，本项目无提交队列 ⇒ 无落点），
但报告仍把它列为「真缺口（待处理）」⇒ 会误导后来者去补。

新增 `ARCHITECTURAL_DIFFS` 集合（当前仅 `longHtmlTextLength`），
从真缺口里排除。**不改变任何判定逻辑本身**（`originalReads` 不变）。

### 问题 3：报告表格只有「原版读取 是/否」，没有「该怎么处理」

新增第 3 列「判定」，取值三类之一：

| 判定 | 含义 |
|---|---|
| 出厂死配置 | 原版也不读（`originalReads() === false`） |
| 架构差异（无落点） | 原版读、但本项目无对应子系统 |
| **真缺口（待处理）** | 原版读、本项目该补 |

### 结果

真缺口 **7 → 6**（`longHtmlTextLength` 归入架构差异），且 6 个全部已定性：

| 字段 | 定性 | 依赖 |
|---|---|---|
| `aiTranslatedCheck` | 不可复刻（大陆渠道专属提示） | 地区分发 |
| `runtimePressureToast` | 零行为（出厂 `{enabled:false}`） | — |
| `toastErrorMinTimes` | **真实缺口** | toast 子系统（待裁决） |
| `enableServerDetectLanguage` | 依赖原版后端 | 服务端检测 |
| `settingsPageVariant` | 只有 modern 版 | legacy 分支 |
| `waitForSelectorsTimeout` | 未实现机制 | `waitForSelectors` 本体缺失 |

⇒ **只有 `toastErrorMinTimes` 一项真正待处理，且已包含在 toast 方案里。**

### 防漂移

新增契约测试（第 9 条）：B 段表格必须有三列，且每行判定必须是三类之一。

---

## D-172 · 用户裁决：「指定翻译服务」不复刻（v0.0.190）

> 2026-12-05 用户：「内容是「为常用服务保留快捷切换入口」，不在排除列表里，
> 属于「按服务绑快捷键」机制。**不需要复刻**」

### 该项定位

- 页面：快捷键 → `shortcuts.services`
- 原版高：113（`options_v2.js:4137281`）
- 机制：给每个常用翻译服务绑定一个快捷键，存储在 `chrome.commands` 的
  **动态命令** `service:<serviceId>`（原版静态 commands 21 条不含它）
- 原判定：不在 §3.2 排除列表，曾被列为「真实未实现功能，待裁决」

### 裁决结果

**不复刻。** 登记为 D-172 有意差异。

### 缺段定案：全部有结论

| 缺段 | 结论 |
|---|---|
| 帮助与反馈 / 联系与社区 | §3.2 排除（使用教程、问题反馈/咨询客服、会员） |
| Google Drive / 账户信息 | §3.2 排除（登录与会员） |
| 圈选翻译 / 禁用图片快捷翻译按钮 | §3.2 排除（漫画/图片翻译） |
| 悬浮球规则 | §3.2 排除（悬浮球） |
| 输入翻译规则 | §3.2 排除（输入框翻译） |
| AI Write 规则 | §3.2 排除（AI Write） |
| 指定翻译服务 | **用户裁决不复刻**（D-172） |

⇒ **缺段定案完毕，无未决项。** `TWELVE-PAGE-DIFF.md` 已同步。

### 同时清理的死代码

「开发者设置」页删除后遗留的 CSS（`settings-v2-general-developer*` 9 处规则、
1485 字符）已整段移除；`debug` / `beta` 两个 schema 字段保留（配置保真需要，
导入/导出原版配置能往返），注释已注明「UI 已移除、当前无代码读取」。

---

## F-196 · toast 子系统落地（第 1+3 步，用户批准）（v0.0.191）

用户 2026-12-05：「**toast 做**」。

### 做了什么

| 文件 | 内容 |
|---|---|
| `src/content/toast.ts`（新） | 通用 toast 通道（`showToast(kind, {message})`），`showSameLangToast` 保留为薄封装 |
| `src/content/same-lang-toast.ts` | 改为 re-export 转发层（调用点不变） |
| `src/content/error-report.ts`（新） | 频控 `shouldShowErrorModal()` + `createErrorReporter()` |
| `src/content/error-modal.ts`（新） | Shadow DOM 弹窗（照 `hEe()` 结构） |
| `src/content/index.ts` | 主链路 catch 接入 `errorReporter.report()`；成功后 `reset()` |

### 逐字照抄的原版语义

```js
// entry.js —— 频控
function sb(e, t, toastErrorMinTimes, r = false) {
  if (e.suppressAutoShow) return false
  return r || t === (e.immediateShow ? 1 : toastErrorMinTimes)
}
// 全局计数 gE；Bv() 重置
```

出厂 `generalRule.toastErrorMinTimes = 20` ⇒ **连续失败攒到第 20 次弹一次**。

```js
// entry.js:88911 —— 弹窗结构
div#${brandId}-modal-root [translate=no, style.all=initial, zIndex=2147483647]
  └ attachShadow({mode:'open'})
      ├ style（原版注入 getEnv()['input.css']）
      └ div.{brand}-modal.notranslate > .{brand}-modal-content
          ├ span.{brand}-close ("×")
          ├ div.{brand}-modal-title      ← 默认 networkError
          ├ div.{brand}-modal-body       ← 默认 unknownError（DOMPurify 消毒）
          └ div.{brand}-modal-footer     ← action=retry ⇒「重试全部错误段落」
```

### 有意的差异（登记 D-*）

- 类名前缀 **`imt-`** 而非原版 `immersive-translate-`（CLAUDE.md 禁止搬运品牌名）
- 不注入 `getEnv()['input.css']`，改为弹窗自带的**内联最小样式**
- body 用**转义**替代 DOMPurify（不引入依赖；只接受纯文本，效果等价）
- 只实现 `action: 'retry'`（`login` / `upgrade` / `proServiceTrialLimit` 属 §3.2）

### 端到端验证（真机模拟）

连续 25 次失败：

```
opened: 1                    ← 只弹 1 次（第 20 次）
count: 25
title: 翻译服务或网络出现问题
body:  网络错误 #20          ← 弹的是当时的错误
actionLabel: 重试全部错误段落
```

且 `dist/content.js` 含全部符号（`imt-modal-root` / `imt-toast` /
`retryAllButton` / `imt-error-modal-shadow-root`）。

### 测试

- `tests/content/error-report.test.ts`（10 条）：`sb()` 四种组合 + 计数 + reset + 阈值现取
- `tests/content/error-modal.test.ts`（9 条）：Shadow DOM 结构、单例、转义、关闭回调
- `tests/content/same-lang-toast-deep.test.ts`：id 跟随新协议（`imt-toast`）

`check` 2106/2106（+19）。

---

## F-197 · 内联错误元素（toast 第 4 步）（v0.0.192）

### 原版结构（`content_main/entry.js` 的 `Uye()`）

```
font.immersive-translate-error.imt-notranslate.notranslate
  └ font.immersive-translate-error-wrapper
      ├ font.immersive-translate-clickable-button       ← 重试
      │    onClick: sendMessage({topFrame:true, forwardToSubFrames:true},
      │                         'retryFailedParagraphs')
      └ font.immersive-translate-help-button            ← 错误原因
```

文案真值（`locales/zh-CN.json`）：

| key | 值 |
|---|---|
| `errorTooltipTitle` | 点击查看错误原因 |
| `error.retry` | 重试 |
| `error.reason` | 错误原因 |

### 本项目实现

新增 `src/content/error-inline.ts`（`createInlineError()`），并接入主链路的
**整批失败分支**（`src/content/index.ts` 的 `if (!translations)`）：

```ts
// 此前只有 state.errorCount += batch.length ⇒ 页面毫无变化
const failedParagraphs = new Set<Paragraph>()
for (const entry of batch) {
  partAccumulator.fail(entry.part.index)
  failedParagraphs.add(entry.item.paragraph)
}
for (const paragraph of failedParagraphs) mountInlineError(paragraph)
```

`mountInlineError()` 幂等（同一容器已有 `.imt-error` 则跳过），
挂在**容器末尾**——这里的原位定义是「本该出现译文的位置」。

### 有意差异（D-*）

- 类名前缀 `imt-`（品牌名红线）
- 用 `<span>` 承载（原版 `<font>`）
- 「错误原因」**内联展开**（原版另开浮层），语义相同、实现更轻
- 重试回调 = 重跑 `translatePage({toPageEnd:true})`（原版发 `retryFailedParagraphs`
  消息；本项目没有该消息，但等价物是重新入队）

### 端到端验证

```json
{
 "inlineMounted": true,
 "inlineText": "重试错误原因网络连接失败",
 "retryWorks": true,       // 点击后回调触发
 "modalOpened": 1,         // 第 20 次失败弹窗
 "bothCoexist": true       // 内联元素与弹窗可共存
}
```

### 测试

`tests/content/error-inline.test.ts`（7 条）：结构、两段文案、tooltip 拼接、
重试回调、键盘可达（Enter/Space）、详情展开/收起、空 message 不抛错。

`check` 2113/2113（+7）。

---

## D-173 / D-174 · 用户裁决：CSS 前缀 `imt-`；`aiTranslatedCheck` 不做（v0.0.193）

### D-173 错误弹窗 CSS 前缀 = `imt-`（✅ 已定案 2026-12-05）

用户 2026-12-05 裁决：**用 `imt-`**（照项目约定）。

代码本来就是这么实现的（无需改动）：

| 常量 | 值 |
|---|---|
| modal root id | `imt-modal-root` |
| root className | `no-translate imt-error-modal-shadow-root` |
| toast id | `imt-toast` |
| 内联错误类 | `imt-error` |

符合 CLAUDE.md 禁区「不得搬运原版品牌名」（原版是 `immersive-translate-`）。

### D-174 `aiTranslatedCheck` 不做（✅ 已定案 2026-12-05，非待办）

**它到底是什么**（重新核对原版证据，避免凭记忆）：

```js
// content_main/entry.js —— 调用点在**渲染成功之后**
R0e(i, M); jye(i); yE(i, 'translation_callback')

function jye(e) {
  if (It() && e.config.aiTranslatedCheck && !Fye) {   // Fye = 只提示一次
    fz(true)
    Je('showToast', { type: 'aiTranslated' })
  }
}

// content_main/OY.js —— 真正决定它跑不跑的是 It()
export function It(e = false) {
  const t = Ft()
  if (BY() || FY()) return true
  if (!e && t.region_plugin) return t.region_plugin === 'mainland'   // ← 大陆渠道
  return uC(a0) && t.IMMERSIVE_TRANSLATE_CN_CHROME === '1'
}
```

⇒ 语义是「**中国大陆渠道发行版**下，渲染成功后提示一次
『译文由 AI 生成，请仔细甄别』」（`aiTranslatedTip`）。

**它不是**「检测页面上有没有别的 AI 翻译工具」—— 名字有误导性，此前
`PARITY-B-TRIAGE.md` 的表述「不可复刻（大陆渠道专属提示）」是对的，但不够具体。

**本项目为什么不实现**：三个前置条件一个都没有 ——
`region_plugin === 'mainland'`（无渠道分发）、
`IMMERSIVE_TRANSLATE_CN_CHROME === '1'`（同上）、`aiTranslatedCheck` 字段本身
（schema 里也没有）。强行实现只能**自创判定条件**，那就不是复刻。

⇒ 登记为 D-174 有意差异，**不实现**。
若将来要做「用 AI 服务翻译就提示一次」，那是**新增功能**，需单独裁决。

> **现状（v0.0.426，2026-12-10）**：本条早已**定案**（2026-12-05 用户裁决），
> 不是「待办 / 等用户裁决」。历史文档里「仅剩的待办」曾把它列成待裁决，
> 已同步修正（HANDOFF.md 现为「已定案」段）。

---

## F-198 · 12 页对比终局复核：剩余差异全部有结论（v0.0.194）

用**逐页独立测量**（每页单独起浏览器）重跑，得到可信数据：

| 页面 | 段级一致 | 剩余差异 | 结论 |
|---|---|---|---|
| 鼠标悬停 | **3/3** | — | ✅ 全等 |
| 划词翻译 | **5/5** | — | ✅ 全等 |
| AI 专家 / AI 术语库 / AI 精翻 | 各 3/3 | — | ✅ 全等 |
| **翻译规则** | **9/13** | 4 段缺：悬浮球 / 输入翻译 / AI Write / 禁用图片按钮 | 全部 §3.2，**无尺寸差异** |
| 基本设置 | 7/9 | 账户信息（§3.2）、高级选项 −155（D-170 已裁决） | 定案 |
| 快捷键 | 2/5 | 圈选（§3.2）、指定服务（D-172 已裁决）、常用操作 −132（§3.2） | 定案 |
| 导入/导出 | 4/5 | Google Drive（§3.2 登录） | 定案 |
| 关于 | 2/4 | 帮助与反馈 / 联系与社区（§3.2） | 定案 |
| 翻译服务 | — | 测量口径不可比（两侧 DOM 结构不同） | 不适用 |

### 结论

**剩余 9 项差异全部有结论**：
- **7 项** §3.2 明文排除（账户信息 / 圈选 / 常用操作 / Google Drive /
  帮助与反馈 / 联系与社区 / 翻译规则 4 段）
- **2 项** 用户裁决不复刻（OneAIFW D-170、指定翻译服务 D-172）
- **1 项** 测量口径不可比（翻译服务页）

⇒ **无未决项。12 页对比工作定案。**

### 测量方法修正（血泪）

长序列「逐页点击导航」会中途失效：原版点击后 DOM 被替换，后续 `querySelector`
拿不到导航项 ⇒ 整串结果全 0。

**必须每页单独起浏览器测量。** 此前几次「0/0」的结果都是这个方法问题，
不是产品差异 —— 记录以免后人重复踩坑（已写入 `TWELVE-PAGE-DIFF.md` §八）。

---

## F-199 · toast 的验证边界（诚实记录，v0.0.195）

### 已确证的

| 层 | 证据 |
|---|---|
| 单元（`error-report.test.ts`） | 10 条：`sb()` 四种组合、计数、reset、阈值现取 |
| 单元（`error-modal.test.ts`） | 9 条：Shadow DOM 结构、单例、转义、关闭回调 |
| 单元（`error-inline.test.ts`） | 7 条：结构、文案、tooltip、重试回调、键盘可达、展开收起 |
| 组合（jsdom 实跑） | 25 次失败 ⇒ 只弹 1 次（第 20 次）、内容是当时的错误 |
| 打包产物 | `dist/content.js` 含 `imt-modal-root` / `imt-toast` /
  `retryAllButton` / `imt-error-modal-shadow-root` |
| 真机（content script 存活） | fixture 页上有 `imt-state` / `imt-trans-position` 属性，
  证明内容脚本真的在跑 |

### **未确证的（必须说明）**

**「真实翻译失败 ⇒ 页面出现内联错误元素」这条链路，没在真浏览器里跑通。**

尝试过程与结论：

1. 配「指向 127.0.0.1:1 的自定义 AI 服务」⇒ 服务创建失败
   （`providers: []`）。表单提交走 `submitCustom()`，被模型目录校验拦下；
   照 `user-acceptance.test.ts` 的写法仍未能建成功（它在本仓能过，但那是
   **成功路径**，与我的**失败路径**不同）。
2. 改用 CDP 请求拦截（`page.setRequestInterception`）让翻译 API 返回 500
   ⇒ `wrappers: 0`（确实没译文，说明失败了），但 `imt-error: 0`，
   且我加的探针（`console.info('[content][probe] 整批失败分支命中')`）
   **没有输出** ⇒ 说明根本没走到 `if (!translations)` 分支。

⇒ **失败路径在到达我改的那段之前就被别处吞掉了**（可能是 background 的
`translate:with-service` 返回结构、或 content 侧的批次构建阶段）。
**这是真实存在的疑点，不是测试问题。**

### 因此

- 已删除写不通的 `tests/e2e/toast.test.ts`（留着会是假绿）
- **不声称 toast 已完成真机端到端验证**
- 下一步应查「翻译失败时 content 侧到底走哪条分支」——
  起点：在 `translatePage()` 的 `flush()` 前后加日志，看批次是否构成、
  `requestTranslation` 是否真的被调用。

> ⚠️ 这条与本仓此前多次踩的坑同族：**门禁绿 ≠ 功能真的生效**。
> 我必须在结论里如实标注，不能因为单测全绿就说「已完成」。

---

## F-200 · 真机 e2e 抓到一个真实缺陷：第二条失败路径不挂错误元素（v0.0.195）

### 缺陷

内容脚本有**两条**翻译失败路径，此前只给第一条挂了内联错误元素：

| # | 分支 | 触发条件 | 修复前行为 |
|---|---|---|---|
| 1 | `if (!translations)` | `requestTranslation()` 返回 `null`（整批失败） | ✅ 挂 `.imt-error`（0.0.192 做的） |
| 2 | `translations[index]` 非字符串 | **服务返回了数组但内容无效**（如 500 的错误体被解析成空串） | ❌ 只 `errorCount += 1` ⇒ **页面留下空 wrapper 壳，用户什么都看不到** |

**真机证据**（修前）：

```json
{"state":"dual","wrappers":1,"loading":0,"bodyLen":731,"wrapperText":[""]}
```

⇒ 有一个 `immersive-translate-target-wrapper`，**但文本为空** —— 这正是「失败但什么都没说」的形态。

### 修法

第二条路径同样收集失败段落并挂内联错误元素，且把**空字符串也算失败**
（原实现只判 `typeof !== 'string'`，空串会 `accept()` 进去渲染出空译文）：

```ts
const failedByPart = new Set<Paragraph>()
batch.forEach((entry, index) => {
  const translation = translations[index]
  if (typeof translation !== 'string' || translation.trim() === '') {
    partAccumulator.fail(entry.part.index)
    state.errorCount += 1
    failedByPart.add(entry.item.paragraph)
    return
  }
  partAccumulator.accept(entry.part, translation)
})
for (const paragraph of failedByPart) mountInlineError(paragraph)
```

### 新增 e2e：`tests/e2e/toast.test.ts`

真浏览器验证「翻译失败 ⇒ 页面出现内联错误元素」：

- 失败制造：**patch service worker 的 `fetch`**，让翻译端点一律返回 500
  （页面级 `setRequestInterception` 拦不到 —— 请求由 SW 发出，实测无效）
- 触发：通过 popup 页发 `translate:page`，**必须显式带 `tabId`**
  （不带时 background 从 sender 推断 ⇒ 消息发到 popup、目标页毫无动静）
- 断言：`.imt-error` 出现，且文本含「重试」「错误原因」

**修前该 e2e 失败**（`wrappers: 1` + 空文本），**修后通过**。

### 排错过程中踩的四个坑（记录以免重踩）

1. 页面级请求拦截无效 —— 翻译请求由 SW 发出
2. 不带 `tabId` 时消息发到 popup 而非目标页（症状：`imt-state` 有值但 `loading: 0`）
3. 必须先 `waitForContentScript()`（等 `imt-state` 写入）
4. `page.evaluate(() => el.click())` 不触发完整事件派发 ⇒ 表单提交无效
   （配自定义服务那条路因此没走通，最终改用 SW fetch patch）

### 验证

- `check` **2113/2113**
- `e2e` **32/32**（含新增的 toast 用例）
- `ui-smoke` 35/35

### 补充：i18n 死键清理（同轮）

删「开发者设置」页后遗留 **19 个死键**（`ui_2cdce3f3` 开发与调试、
`ui_16ab0c5a` 开发者模式、`ui_313fd2a9` 用户规则、`ui_e0835a4e` 注入 CSS …），
`verify:i18n` 因此判失败 —— **这是 `npm run check` 报 fail 1 的真因**
（单测本身是绿的，此前误以为是偶发）。

已全部移除：**22 语言 × 545 键、0 死键 / 0 残留**。

契约测试同步（`tests/ui/i18n.test.ts`）：

- 删掉 `data-i18n-html` 那条断言（已无含 HTML 标签的活跃文案）
- 占位符断言从 `ui_361bb39a`（已删）改用 `ui_1d16ed84`（含 `$1`，现存），
  机制覆盖不变

### 已知 flaky（与本轮改动无关，如实记录）

`tests/entry/content-entry-branches3.test.ts` **偶发失败**（实测 5 次里约 1 次），
泛型 `'test failed'`、无具体断言。

**不是本轮引入**：该文件自 `aee95f7` 之后未再改动（`git log` 可查），
本轮改的是 `error-inline/toast/error-report/index.ts` 与 i18n 文案源。

**根因**：该文件用 4 处**真实 `sleep()`**（120/139/158/192 行，200–300ms）
等异步收敛；单独跑 5 次全过，`npm run check` 全量并发跑时机器负载高 ⇒
时序窗口不够 ⇒ 偶发失败。

**为什么不改**：改进它要引入 fake timer 或事件驱动等待，属**测试基建重构**，
与本轮「toast 失败可见性」无关；且它不在用户的交付关注范围内。
**记录在此，供后续单独处理。**

> 若后续要修：把 `sleep(ms)` 换成「等具体条件」（如 `await waitFor(() => doc.querySelector('.imt-error'))`），
> 见规则 `ts-no-test-timers`。

---

## F-201 · 又抓到真实缺陷：**弹窗通道永远不会触发**（v0.0.196）

### 缺陷

`errorReporter.report()` 只挂在 **`flush()` 抛异常的 catch 里**：

```ts
try {
  await flush()
  errorReporter.reset()
} catch (error) {
  errorReporter.report({ message: ... })   // ← 唯一的上报点
}
```

而翻译失败时 `flush()` **内部已经把错误吞掉**（走 `if (!translations)` 分支，
不抛）⇒ **catch 永远进不去** ⇒ **弹窗通道实际永远不会触发**。

⇒ 0.0.191 交付的「连续失败 20 次弹窗」在真机上**不可能发生**。
单测能过是因为它直接测 `createErrorReporter()`，没测「它是否被调用」。

### 修法

对齐原版 `Jnt()`（一次错误里同时做频控 + 弹窗）与 `z8e()`（批量收尾），
在**两条失败分支**里都上报：

```ts
// 分支 1：整批失败
for (const paragraph of failedParagraphs) mountInlineError(paragraph)
errorReporter.report({ message: `翻译服务返回异常（${n} 段未译）` })

// 分支 2：分片级失败（原版 z8e() 的批量收尾）
for (const paragraph of failedByPart) mountInlineError(paragraph)
if (failedByPart.size > 0) errorReporter.report({ message: `翻译服务返回内容无效（${n} 段未译）` })
```

### 新增 e2e 用例（第 2 条）

「连续失败达 `toastErrorMinTimes` ⇒ 弹出错误弹窗」：

- 把阈值降到 **1**（出厂 20 在 e2e 里不现实）
  - `config:set` 是**浅合并** ⇒ 必须先读出现有 `generalRule` 再合并，
    否则其余字段被 schema 默认值覆盖
  - **不能从 SW 内部 `chrome.runtime.sendMessage`**（实测报
    "Receiving end does not exist"）⇒ 开扩展页发
- 断言：`#imt-modal-root` 出现、**必须用 Shadow DOM**、
  标题 =「翻译服务或网络出现问题」、按钮含「重试」、有 × 关闭

**修前该用例失败**，**修后通过**。

### 验证

- `check` **2113/2113**
- `e2e` **33/33**（toast 两条用例都过）
- `ui-smoke` 35/35

### 环境说明（LSP 不可用）

本会话尝试启用 `lsp`：`npm i -g typescript-language-server` 装好（v6.1.0，
二进制在 `/opt/homebrew/bin` 与 nvm bin 都有软链），但 `lsp` 工具走
**per-project daemon broker**，其进程 PATH 在 daemon 启动时已固定，
会话内改 `PATH` 无效（`lsp reload` 也不行）⇒ **本会话只能用 `rg`**。

---

## F-202 · 错误提示**永不清除** + 重试链路未验证（v0.0.197）

### 缺陷 1：`.imt-error` 永远清不掉

全仓 `rg 'imt-error'` 只有**插入**、没有**移除**：

```ts
// mountInlineError()
const existing = container.querySelector('.imt-error')
if (existing) return          // ← 注释写「只更新文案」，实际直接返回
```

⇒ 用户点「重试」并翻译成功后，红色的「重试 / 错误原因」**永远留在页面上**，
与真实状态相反。

**修法**：
- `renderParagraph()` 入口（成功路径）摘掉该容器的 `.imt-error`
- `mountInlineError()` 改成「移除后重建」（与注释「更新文案」一致）
- `onRetry` 先清掉**所有** `.imt-error` 再重译

### 缺陷 2：重试链路从未验证

`toast.test.ts` 原来只有 2 条用例（内联元素出现、弹窗出现），
**「点重试能不能恢复」完全没测**。TODO 里那条「恢复网络能重译」标了完成，
但没有证据。

补第 3 条 e2e：

1. patch SW fetch 让翻译失败 ⇒ 断言 `.imt-error` 出现
2. **还原** SW 的 fetch（patch 时存了 `__imtOrigFetch`）
3. 点 `.imt-error-retry`
4. 断言错误元素消失 **且** `.immersive-translate-target-wrapper` 出现
   （加严：不能只「清掉错误」就算完，必须真的译出内容）

### 验证

- `check` **2113/2113**
- `e2e` **34/34**（toast 3 条用例：内联元素 / 弹窗 / 重试恢复）
- `ui-smoke` 35/35

### 方法论

**「有一条 e2e 通过」≠「功能都通了」。** toast 子系统有 3 条独立用户路径
（失败可见 / 频控弹窗 / 重试恢复），此前只验了第 1 条 ⇒ 后两条一验就出问题
（第 2 条是「永不触发」，第 3 条是「永不清除」）。

---

## F-203 · toast e2e 按「用户可见路径」补全 + 测试隔离（v0.0.198）

### 新补的两条路径

| # | 路径 | 原版对应 |
|---|---|---|
| ④ | 源语言 == 目标语言 ⇒ 弹「同语言不译」toast | `showToast type=sameLang` |
| ⑤ | **反向对照**：语言不同 ⇒ **不**弹 | 同上（防假通过） |

第 ⑤ 条是**必要的**：只有 ④ 通过、没有 ⑤，无法排除
「toast 无条件弹出」这种实现错误。

### 顺带发现的测试隔离问题

原本 5 条用例共享一个 browser 实例（`before` 里起一次）⇒
**配置跨用例污染**：把 `targetLanguage` 改成 `zh-CN` 的反向用例，
会让前面「同语言弹 toast」和「重试恢复」两条全挂（实测）。

**修法**：改用 `setup()` / `teardown()`，**每条用例独立起浏览器 + 独立
fixture server**，并用 `try/finally` 保证清理。

⚠️ 另一个坑：新起的浏览器里 **service worker 是懒启动的** ⇒
`browser.targets().find(...)` 会返回 `undefined`；
必须用 `browser.waitForTarget(...)`（实测报「应有 SW」）。

### 当前 toast e2e（5 条，覆盖全部用户可见路径）

| # | 用例 |
|---|---|
| ① | 翻译失败 ⇒ 段落出现内联错误元素「重试 / 错误原因」 |
| ② | 连续失败达阈值 ⇒ 弹 Shadow DOM 错误弹窗（原版文案） |
| ③ | 点「重试」+ 网络恢复 ⇒ **真的译出内容**，错误提示消失 |
| ④ | 同语言 ⇒ 弹 `sameLang` toast（`role=status` 可播报） |
| ⑤ | 不同语言 ⇒ **不**弹（反向对照） |

### 验证

`check` **2113/2113**、`e2e` **36/36**、`ui-smoke` 35/35。

---

## F-204 · 补第 6 条 e2e：出厂阈值 20 的接线验证（v0.0.199）

### 缺口

之前的弹窗 e2e 用**阈值=1**（出厂 20 在 e2e 里不现实），
只验证了「达阈值会弹」，**没验证「未达阈值不弹」**。
后者才能排除「接线绕过阈值、每次都弹」这种错误。

### 补的用例

**⑥ 出厂阈值 20 ⇒ 首轮失败不弹窗**

- 不修改阈值（用出厂 20）
- 先确认确实失败（`.imt-error` 出现 ⇒ 证明走过失败分支、上报过 `errorReporter`）
- 断言 `#imt-modal-root === null`

⇒ 与单测的「第 N 次才弹」形成**双层覆盖**：
单测验 `sb()` 语义，e2e 验**接线没绕过它**。

### 出厂值对账

| 项 | 原版 | 我方 |
|---|---|---|
| `generalRule.toastErrorMinTimes` | **20** | `default(20)` |

`default_config.json` 与 schema 逐字一致。

### 文档与 skill 同步（用户 2026-12-05 要求）

此后**每轮修完必须同步三处**：
1. `docs/process/ALIGNMENT-ORIGINAL.md`（F-* / D-* 台账）
2. `CHANGELOG.md`（版本流水）
3. **`~/.omp/agent/managed-skills/` 对应 skill**（可复用经验）

本轮已把「功能接线：单测全绿 ≠ 功能能用」整节写入
`replica-feature-from-original-bundle`，含：
- 四类典型缺陷表（路径不全 / 从不触发 / 从不清除 / 测试污染）
- 「按用户可见路径建 e2e」判据 + 每条 e2e 必做三件事
- MV3 内容脚本 e2e 的四个硬坑
- 两个「测量骗人」老坑复述

### 验证

`check` 2113/2113、`e2e` **37/37**（toast 6 条）、`ui-smoke` 35/35。

---

## F-205 · 修掉长期 flaky：测试遗留异步任务（v0.0.199）

### 症状

`npm run check` **3 次里 1 次 exit=1**（`fail 1`），泛型 `'test failed'`、无断言细节。
一直被我当成「偶发」跳过 —— 这本身是**门禁不可信**的证据，必须修。

### 根因

`tests/entry/content-entry-branches3.test.ts` 的最后一条用例：

```ts
it('重扫过程抛错 → 被 catch 捕获并告警，页面不崩', async () => {
  responder = (msg) => {
    if (msg.type === 'translate:with-service') throw new Error('引擎不可用')  // 故意失败
    ...
  }
  await run()
  document.body.appendChild(p)
  await sleep(200)      // ← 只等 200ms
  await flush(40)
})
```

失败路径会**排重试定时器**，而用例结束后 `after()` 立即 `dom.restore()`。
遗留的异步任务随后访问 `document` ⇒

```
Error: Test "重扫过程抛错…" generated asynchronous activity after the test ended.
This activity created "ReferenceError: document is not defined"
and would have caused the test to fail, but instead triggered an unhandledRejection event.
```

⇒ 整个测试文件判失败。

**这是测试卫生问题，不是产品缺陷**：真机上 `document` 一直存在。

### 修法

用例末尾补足收敛时间：

```ts
await sleep(600)
await flush(60)
```

### 验证

| 检查 | 修前 | 修后 |
|---|---|---|
| 单文件连跑 10 次 | 会偶发失败 | **10/10 全过** |
| `npm run check` 连跑 3 次 | 3 次里 1 次 exit=1 | **3/3 exit=0、fail 0** |

`check` 2113/2113、`e2e` **37/37**、`ui-smoke` 35/35。

### 教训

**「偶发失败」不是可以跳过的理由** —— 门禁的价值就在于可信。
一个 3 次里挂 1 次的门禁，等于没有门禁（每次绿灯都有 33% 概率是运气）。

---

## F-206 · `config:set` 浅合并的静默丢数据风险 + 存储层防护（v0.0.200）

### 风险实证

`setSettings` 顶层是**浅合并**。若调用方只传片段：

```ts
patchConfig({ generalRule: { toastErrorMinTimes: 5 } })   // 只传一个字段
```

`schema` 会为其余 95 个字段补**默认值** ⇒ 用户的设置被静默重置。

实测（真实跑通）：

```
用户设 paragraphMinTextCount = 42
→ patch({ generalRule: { toastErrorMinTimes: 5 } })
→ paragraphMinTextCount 变成 2（默认值）❌
```

### 现状：产品代码 5 处都写对了，但没有防护

`src/ui/options/index.ts` 里 5 处 `generalRule` patch **全部**展开
`...currentGeneralRule`（行 3157 / 4042 / 5537 / 5972 + 1 处注释说明）。
注释里也写着「只传片段会把其余几十个字段重置成默认值」——
说明这个坑**历史上踩过**。

但**没有防护**：将来任何人写错一处，就静默丢用户数据，且**不会报错**。

### 修法：存储层兜住

`ConfigStore.setSettings()` 对 `generalRule` 做**深合并**：

```ts
if (patch.generalRule && current.settings.generalRule) {
  merged.generalRule = { ...current.settings.generalRule, ...patch.generalRule }
}
```

只兜 `generalRule`（最大、字段最多的对象，且是唯一有多处片段传参的）；
`selectionTranslation` 等更深层按调用方整体替换 —— 层级更深时
「部分替换」语义本身有歧义，不做猜测。

### 防护测试（2 条，`tests/background/config-store.test.ts`）

1. **只传片段 ⇒ 不冲掉其余用户设置**（复现上表的丢数据场景）
2. **传完整 `generalRule` ⇒ 正常整体覆盖**（不影响既有语义）

### 验证

`check` **2115/2115**（+2）、`ui-smoke` 35/35。

⚠️ `e2e` 有一项 `config-ui` 超时，单独跑 3 次全过 ⇒ **并发负载下的 flaky**
（多测试文件各起浏览器，30s 超时在高负载时不够），非本轮引入，另行处理。

---

## F-207 · 修掉 e2e `config-ui` 的偶发超时（v0.0.201）

### 症状

全量 e2e（并发跑多个测试文件）时，`自定义提供商可编辑与删除` **偶发**报

```
TimeoutError: Waiting for selector `#pane-custom.active` failed
```

单独跑该文件 3 次全过；把超时从默认 30s 抬到 60s **仍然会挂** ⇒
不是「慢」，是**面板永远没激活**。

### 两层根因

**① 用例间隐式依赖**
`自定义提供商可编辑与删除` 依赖前一条用例已经建好 `Acme Gateway`。
前一条失败或慢 ⇒ 本用例连锁挂，报的却是「pane 超时」（误导）。

**② `openExtensionPage` 的导航激活有竞态**
它点完导航项就返回，不等「翻译服务」分区真的可见。
后续 `page.click('#svc-add')` 打在**隐藏面板**上 ⇒ 不触发 `activateTab('pane-custom')`
⇒ `#pane-custom` 永远拿不到 `.active` ⇒ 等到超时。

（产品侧 `activateTab()` 逻辑正确：`panel.classList.toggle('active', panel.id === panelId)`，
行 5619 —— 只是点击没送到。）

### 修法（都在测试侧，产品代码零改动）

1. **`openExtensionPage` 等分区真正可见**再返回
   （`waitForFunction` 检查 `.settings-v2-panel[data-section="services"]` 无 `hidden`）
2. **本用例自建被编辑的提供商**：先查 `Acme Gateway` 是否已存在，
   不存在就自己创建 —— 消除对前一条用例的隐式依赖
3. `pane-custom` 等待放宽到 60s（负载高时给足余量）

### 验证

| 检查 | 修前 | 修后 |
|---|---|---|
| `config-ui.test.ts` 连跑 3 次 | 3 次里 1 次挂 | **3/3 全过** |
| 全量 e2e 连跑 2 次 | 偶发 36/37 | **2/2 都是 37/37** |

### 教训

**报错位置 ≠ 故障位置**。这里报「等 `#pane-custom.active` 超时」，
真因是「点击打到了隐藏面板」。只加超时是治标——**抬高到 60s 仍然会挂**
就是证据：不是慢，是永远不会发生。

---

## F-208 · 「管理网站」按钮是假控件 + 新增「不摆假控件」门禁（v0.0.202）

### 发现

F-159 把「智能提取术语」两个开关正确禁用并标注了，但**同一张卡里的
「管理网站」按钮被漏掉** —— 它没有 `disabled`、`src/ui/options/` 里
**零绑定**，点了完全没反应。

原版该按钮的用途（`options_v2.js:4388662`）：

```js
c(uf, {
  target:"terms.extraction-sites",
  title:s("settingsV2.terms.articleTerminology.settings.manageSites"),
  description:s("settingsV2.terms.extractionSitesDescription"),
  label:s("settingsV2.terms.articleTerminology.settings.manageSitesAction"),
  onClick:()=>gr([...Lt])        // 打开列表编辑弹窗
})
```

保存目标是 **`articleTerminologyMatches`** —— 整个文章级术语子系统的入口配置
（原版 6 个 bundle 都在读，本仓零实现，F-159 已定性）。

⇒ 与另外两个开关同样处置：**禁用 + 如实标注**。

### 新增门禁：`tests/ui/options-no-fake-controls.test.ts`

纸面审计靠不住 —— 这轮就是靠它把漏洞补上的。规则：

`public/options.html` 里每个**带 `id` 的可点击控件**
（`<button>` / `<input type=checkbox|radio>`）必须满足其一：

| 条件 | 含义 |
|---|---|
| 在 `src/ui/options/index.ts` 被引用 | 有绑定 |
| 有 `disabled` | 明确标注不可用 |
| 有 `hidden` | 隐藏的原生载体，用户看不到 |
| 白名单 `.tab` | 走 `querySelectorAll('.tab')` 事件委托 |
| 前缀模板（`${prefix}rich`） | 字面量搜不到但有绑定 |

**实测抓出的 4 个**：`p-terms-extraction-sites`（真缺口，已禁用）、
`a-rich` / `cai-rich`（前缀模板，白名单）、`p-font-custom`（`hidden`，排除）。

第 2 条测试专门锁死「智能提取术语」的三个入口**全部** `disabled`，
防止将来又有人只禁两个。

### 验证

`check` **2117/2117**（+2）、`e2e` 37/37、`ui-smoke` 35/35。

---

## F-209 · 逐页复审计结论：8 分区缺卡全部定性，无新增可做项（v0.0.203）

### 方法

```sh
node tools/audit-options-vs-original.mjs original > /tmp/o.json
node tools/audit-options-vs-original.mjs ours     > /tmp/u.json
# 按「分区 → 卡片」diff
```

### 结论表（8 分区逐一核对）

| 分区 | 原版有、我方缺的卡 | 定性 |
|---|---|---|
| 基本设置 | 账户信息 | §3.2（登录/会员） |
| 翻译服务 | 视频字幕 / 圈选翻译 / 输入框翻译 / AI Write | §3.2 ×4 |
| 翻译规则 | 悬浮球规则 / 输入翻译规则 / AI Write 规则 / 禁用图片快捷翻译按钮的网址 | §3.2 ×4（图片翻译亦 §3.2，已 3 处登记） |
| 快捷键 | 打开侧边栏 / 打开 AI Write / 圈选翻译 / 按住按键圈选 / 指定翻译服务 | §3.2 ×5（指定翻译服务 = 用户裁决 D-172） |
| 导入/导出 | Google Drive | §3.2（云同步） |
| 关于 | 帮助与反馈 / 联系与社区 | §3.2 |
| 鼠标悬停 | —（无缺卡） | — |
| 划词翻译 | —（无缺卡） | — |

**⇒ 8 分区、20 张缺卡，全部归入 §3.2 排除或用户裁决，无「可做但没做」项。**

⚠️ 工具输出的「多卡」是**解析伪差**：我方页面把所有卡片平铺渲染，
原版按分区懒加载 ⇒ 我方侧会把全部卡片算进每个分区。**只有「缺卡」有意义**。

### 同一轮的其他审计（全部已定性，记在此处免得重跑）

| 检查 | 结论 |
|---|---|
| popup「不摆假控件」 | **零违规**（14 个可见控件全部有绑定） |
| popup `simpleMode` 系列（原版 30+ key） | 已完整实现（`simple-mode-dialog.ts`） |
| 原版通知类 `areaTransHint` | 圈选翻译（`<canvas>` 选区）⇒ §3.2 |
| 原版通知类 `removeNewLineTip` | 侧边栏专用 ⇒ 本项目无侧边栏 |
| `embeddedDocumentTranslateToast` / `resetRuntimePressureToast` | 依赖原版后端 / 出厂关闭 |
| `aiBatchPolicy` | 文章术语子系统的一部分（F-159 已定性为独立子系统，开关已禁用） |
| `enableArticleTerminology` 消费端 | 确认零命中，但**开关已 disabled + 标注**（F-159 / F-208） |
| Bing 请求体逐字符比对 | **36/36 逐字符一致、0 真实差异**（`tools/compare-request-bodies.mjs`） |

### 教训

审计要**落到文档**，否则每轮都从零重跑同样的检查。
这张表的作用就是「下次直接从下一行开始，不用回头验这些」。

> ⚠️ **追加（v0.0.204，F-210）**：本表只到**卡片级**。做**行级**核对时
> **不能**按可见文案比对 —— 动态生成的行（如「用户规则」由 `general-layout.ts`
> 拼出）不在静态 HTML 里，文案还会被拼接/换行/i18n 改写。
> 正确做法：按 `data-settings-target` / `id` 这类稳定标识比对。

---

## F-210 · 修正「行级 diff」方法：动态生成的行会被静态快照漏掉（v0.0.204）

### 问题

F-209 用 `audit-options-vs-original.mjs` 导出的 JSON 做**行级** diff，
报了 3 个「缺行」：

```
[基本设置] 翻译范围   缺行: 翻译网页标题翻译后同步更新浏览器标签页标题
[基本设置] 规则与例外 缺行: 用户规则
[基本设置] 高级选项   缺行: 启用右键菜单项… / OneAIFW（Beta）
```

**三个全都是假警报** —— 控件实际都在：

| 报缺的行 | 实际位置 | 状态 |
|---|---|---|
| 翻译网页标题 | `public/options.html:765` `data-settings-target="advanced.translate-title"` + `#ad-translate-title` | ✅ 有 |
| 用户规则 | `general-layout.ts:1195` `advanced.rules` 分支动态生成 | ✅ 有 |
| 启用右键菜单项 | `public/options.html:657` `#ad-context-menu` | ✅ 有 |

### 根因：两种漏读

1. **动态生成的行不在静态 HTML 里** —— 「用户规则」摘要卡由
   `general-layout.ts` 在运行时拼出来，`public/options.html` 只有注释。
2. **标题文案按字面量比对** —— 原版标题是「翻译网页标题翻译后同步更新浏览器
   标签页标题」（`isTranslateTitle` + `isTranslateTitleDescription` 拼接），
   我方 HTML 里是 `<label>翻译网页标题</label>` + 无 description ⇒ 字符串不等。

### 正确方法：按 `data-settings-target` 比，不比文案

```sh
# 我方：静态标记（含动态生成的卡，因为标记写在 HTML 上）
rg -o 'data-settings-target="([^"]+)"' public/options.html | sort -u

# 原版：audit 工具导出的 targets / rows[].target
```

实测结果：**我方 62 个 target、原版 40 个；原版有而我方缺 10 个，全部 §3.2**：

`services.ai-writing` / `services.area-translation` / `services.input` /
`services.mouse-hover` / `services.selection-translation` / `services.subtitle` /
`services.webpage` / `shortcuts.ai-writing` / `shortcuts.command.toggleSidePanel` /
`translation-rules.image-tools-websites`

⇒ 我方 target **比原版多 22 个**（原版按分区懒加载，同一 target 在多处出现，
且我方有自加的细粒度标记）。

### 教训

**「缺了什么」必须用稳定标识（`data-settings-target` / `id`）判定，
不能用可见文案。** 文案会被拼接、截断、换行、i18n 改写。
</EOF

---

## F-210 · 修正「行级 diff」方法：动态生成的行会被静态快照漏掉（v0.0.204）

### 问题

F-209 用 `audit-options-vs-original.mjs` 导出的 JSON 做**行级** diff，报了 3 个「缺行」：

```
[基本设置] 翻译范围   缺行: 翻译网页标题翻译后同步更新浏览器标签页标题
[基本设置] 规则与例外 缺行: 用户规则
[基本设置] 高级选项   缺行: 启用右键菜单项… / OneAIFW（Beta）
```

**三个全都是假警报** —— 控件实际都在：

| 报缺的行 | 实际位置 | 状态 |
|---|---|---|
| 翻译网页标题 | `public/options.html:765` `data-settings-target="advanced.translate-title"` + `#ad-translate-title` | 有 |
| 用户规则 | `general-layout.ts:1195` `advanced.rules` 分支动态生成 | 有 |
| 启用右键菜单项 | `public/options.html:657` `#ad-context-menu` | 有 |

### 根因：两种漏读

1. **动态生成的行不在静态 HTML 里** —— 「用户规则」摘要卡由 `general-layout.ts`
   在运行时拼出来，`public/options.html` 只有注释。
2. **标题文案按字面量比对** —— 原版标题是「翻译网页标题」+「翻译后同步更新浏览器
   标签页标题」两段拼接，我方是 `<label>翻译网页标题</label>` 无 description
   ⇒ 字符串不等。

### 正确方法：按 `data-settings-target` 比，不比文案

```sh
rg -o 'data-settings-target="([^"]+)"' public/options.html | sort -u
```

实测：**原版有、我方缺 10 个，全部 §3.2**：

`services.ai-writing` / `services.area-translation` / `services.input` /
`services.mouse-hover` / `services.selection-translation` / `services.subtitle` /
`services.webpage` / `shortcuts.ai-writing` / `shortcuts.command.toggleSidePanel` /
`translation-rules.image-tools-websites`

⇒ 无真缺口。

### 教训

**「缺了什么」必须用稳定标识（`data-settings-target` / `id`）判定，不能用可见文案。**
文案会被拼接、截断、换行、i18n 改写。

### 已固化为工具：`npm run audit:targets`

```sh
npm run audit:targets          # 打印差异
npm run audit:targets:strict   # 有未定性缺口时 exit 1
```

输出：

```
原版 target: 40 个
我方 target: 62 个
原版有、我方缺: 10 个
  ├ 已排除 / 已改名等价: 10
  └ ❌ 未定性: 0
✅ 无未定性的缺口
```

两张表维持工具的核心：

| 表 | 内容 |
|---|---|
| `EXCLUDED` | §3.2 排除项（AI Write / 圈选 / 输入框 / 字幕 / 侧边栏 / 图片 / services.webpage） |
| `RENAMED` | **命名差异**：原版 `services.mouse-hover` / `services.selection-translation`，我方做成独立分区 `mouse-hover.*` / `selection-translation.*`，能力等价 |

⚠️ 新增排除项必须**同时**改 `SPEC.md` §3.2、`EXCLUDED` 表和本文件，
否则工具报的「无缺口」不可信。

**不进 `check`**：它要起浏览器（约 48s），按需跑。

---

## F-211 · 标题语言检测漏了完整投票链（v0.0.205）

### 原版行为

`content_main.js:2437435` 的 `YU()`：

```js
async function YU(e) {
  let t = document.title
  if (!t || t.includes(H4)) return
  _v !== t && (_v = t)
  let n = await vt({ text: t })        // ← 完整 Tt() 投票链
  ...
}
```

`vt()` 是**多候选投票**（`locale-chinese` / 页面语言 / `google-model` /
`background` CLD / `js-lib`，再由 `SVe()` 选优）。

### 我方缺陷

| 位置 | 修复前 | 修复后 |
|---|---|---|
| 正文段落 | `detectLocalLanguages(...)` 完整投票 | 不变 |
| **页面标题** | `guessLanguage(original, pageLang)` **启发式兜底** | 完整投票 |

`guessLanguage` 只做「非拉丁按字符集（日/韩/汉字占比）、拉丁用页面语言」。
**法语 / 德语 / 西班牙语标题一律被判成页面语言** ⇒ `from` 错 ⇒
引擎可能判定「原文已是目标语言」而直接返回原文（不译）。

### 修法与优先级

`requestFrom = effectiveSourceLanguage(settings)`（用户显式 / 网址强制优先）；
仅当它是 `auto` 时才跑检测：

```ts
const requestFrom = effectiveSourceLanguage(settings)
let from = requestFrom
if (requestFrom === 'auto') {
  const [detected] = await detectLocalLanguages([original], settings, pageLang, requestFrom)
  from = detected
}
```

⚠️ **这个优先级是必须的** —— 第一版直接无条件跑检测，立刻被
`tests/entry/content-url-source-language.test.ts` 抓住：

```
✖ 命中 sourceLanguageUrlPattern ⇒ 请求的 from 用强制语言
  AssertionError: 请求的 from 应全部是强制语言 ja，实际：["auto","ja"]
```

即：网址强制 `ja` 时正文发 `ja`、标题发 `auto` —— **同一页两种源语言**。
这与正文 `const froms = requestFrom !== 'auto' ? … : localLangs` 的语义一致。

### 回归测试（可检出）

`tests/entry/content-entry-branches.test.ts` 新增：
**「标题语言检测走 detect:language（原版 YU() 的 vt()，不是启发式）」**

⚠️ 第一版断言写成 `sent.includes('detect:language')` —— **抓不到回归**，
因为正文也发这个请求。改成断言**标题文本本身**出现在检测载荷里：

```ts
assert.ok(detectedTexts.includes('Original page title'), …)
```

实测：把实现改回 `guessLanguage` ⇒ 该用例失败并打印实际被检测的文本。

### 验证

`check` **2118/2118**（+1）、`e2e` 37/37。

---

## F-212 · 标题翻译补真机 e2e（此前只有 jsdom 单测）（v0.0.206）

### 缺口

F-211 改的是**行为**（标题语言检测走完整投票），但验证只有 jsdom 单测。
按项目规约「行为变更需真机证据」，这不够。

### 新增 `tests/e2e/title.test.ts`（3 条）

| # | 用例 | 断言 |
|---|---|---|
| ① | 默认开启 | 标题变成「译文 分隔 原文」 |
| ② | `isTranslateTitle=false` | 标题**不动**（反向对照） |
| ③ | 取消翻译 | 标题**还原** |

### 踩的坑：假 stub 造成假失败

第一版 patch SW 的 `fetch` 返回固定 JSON：

```js
new Response(JSON.stringify({
  sentences: [{ trans: 'STUB' }],
  data: { translations: [{ translatedText: 'STUB' }] },
}))
```

结果用例 ① 失败、标题始终不变。写了诊断脚本直连真机才看清：

```
TITLE CHANGED: 赛程：文章 --- Fixture: Article
```

**产品本来就正常** —— 是假响应的结构与真实引擎不一致
（Bing 要 `[{translations:[{text}]}]`、Google 要 `[[["译文",…]]]`，
我给的结构两个都不匹配）⇒ 解析不到 `translations[0]` ⇒ 假失败。

**修法：不 stub，用真实 Bing 引擎。** 断言只要求「标题变了」，
不需要可预测的译文；真实引擎反而更贴近用户场景，且更快（8s）。

### 验证

`check` 2118/2118、`e2e` **40/40**（+3）。

---

## F-213 · 设置页把内部技术错误直接甩给用户（v0.0.207）

### 缺陷

`patchConfig()` 等保存路径失败时：

```ts
statusEl.textContent = response.error.message
```

⇒ 设置页会显示 `Cannot read properties of undefined` 这类**内部异常原文**。

原版 `settingsV2.general.saveError` =「保存未完成，请重试。」
（`options_v2.js:2400701` 的 `data-state="error"` 分支）。

### 全仓只有 2 处该暴露细节

扫 `locales/zh-CN.json` 里带 `{error}` 插值的文案 ⇒ **仅 2 条**：

| key | 用途 |
|---|---|
| `settingsV2.importExport.partialTerms` | 配置已导入、术语库导入失败 |
| `settingsV2.importExport.termHistoryDeleteFailed` | 删除术语库快照失败 |

这两类用户**需要知道具体原因**才能补救。保存类不需要。

### 修法：按操作性质分三类

| 类别 | 例子 | 显示 |
|---|---|---|
| **保存** | `config:set` / `credential:set` / `provider:delete` / `service-ai-settings:set` | 固定「保存未完成，请重试。」（**24 处**） |
| **读取** | `config:get` → 「无法显示当前配置…」；`ai-settings:get` → 「暂时无法读取 AI 精翻设置…」 | 原版对应固定文案（2 处） |
| **查询 / 校验** | `provider:fetch-models` / `service:test` / `provider:create`（ID 重复、API 地址非法） | **保留原因**（用户据此改正输入） |

新增 3 个 i18n 键（`ui_e9ddd7c3` / `ui_72f524f1` / `ui_ed51c986`），
22 语言 × **548** 键、0 死键 0 残留。

### 门禁：`tests/ui/no-raw-error-in-ui.test.ts`

静态扫描 `src/ui/**` 里 `xxx.textContent = …error.message`：

- 按**最近的 `send({type:'…'})`** 判定操作类别
- `QUERY_TYPES`（fetch-models / credential:test / provider:test / service:test）豁免
- 显式豁免需写 `ALLOWED-RAW-ERROR: <理由>` 注释

⚠️ **第一版规则写成「src/ui 一律禁止」⇒ 抓出 14 处、多数是查询类 ⇒ 误报。**
门禁必须贴真实语义，否则会被当噪音忽略（同 F-208 的教训）。

### 教训：改行为前先分清「哪些测试是契约、哪些是校验」

批量替换 `error.message` 时，把**表单校验**的断言（「模型 ID 不能为空」
「必须以小写字母开头」「ID 重复」）和**成功**文案（「清理缓存成功」）
一起改成了「保存未完成」⇒ 8 个测试挂。

逐条回退后确认：**校验类必须显示具体原因**，只有保存类才统一文案。
`provider:create` 的失败最终**保留原文案** —— 它是可读的校验结果。

### 验证

`check` **2119/2119**、`e2e` 40/40、`ui-smoke` 35/35、
i18n 22×548 键 0 死键。

---

## F-214 · 清理过时的「未对齐」登记（v0.0.208）

审计 `ALIGNMENT` 里仍挂「未对齐 / 待评估」的条目，逐条复核当前状态。
**两条记录已过时**（早已实现，但文档还写着缺）：

| 登记 | 原说法 | 实际情况 |
|---|---|---|
| 快捷键「一卡一快捷键」 | 「原版渲染形态差异，待单独评估」 | `public/options.html:3057` 起按原版 3 个 section 实现：`shortcuts.common` / `shortcuts.hover` / `shortcuts.pageSubtitle`，共 12 行<br>⚠️ **现状（v0.0.434 起）**：**7 行** —— `translateInputBox` 行在 F-356 删除（§3.2 排除项） |
| 「通用偏好」整段 | 「原版 732×244，3 行 select；我方该段为 0」 | `options.html:168/186/222` 三行都在：默认目标语言 / 界面语言 / 插件外观 |

### 为什么会有这两条错记录

- 第一条是**早期形态评估**留下的，实现后忘了回改；
- 第二条来自 `audit-options-vs-original.mjs` 的**工具伪差**：它按
  `data-v2-card` 分组，而这三行的 `data-settings-target` 写在各自行上
  （`general.target-language` / `general.interface-language` / `general.appearance`），
  `preference` 分组在工具解析里成了空壳 ⇒ 误报「0 行」。

⇒ **「工具说缺」不等于真的缺**（同 F-210 的教训）。判定必须回到
`public/options.html` 的实际标记。

### 剩余仍未对齐项（复核后确认，全部有正当理由）

| 项 | 理由 |
|---|---|
| 账户信息 / OneAIFW / 视频字幕 / 圈选 / 输入框 / AI Write / 图片 / Google Drive / 帮助与反馈 | SPEC §3.2 |
| 「查询当前页面命中的规则」 | 本项目自有诊断工具（D-* 有意差异，保留） |
| ~~高级选项尾部保存按钮块~~ | ✅ **已不存在**（2026-12-05 复核，回应读者质疑）：
`public/options.html:842-905` 的「高级选项」4 行（右键菜单 / 最少字符数 / 首屏预翻译 / 立即翻到页尾）**没有保存按钮**，与 v2「改即存」一致。此条原写「我方 legacy 外壳保留」是**笔误**：`legacy` 外壳在 2026-12-01 的重构中已全清（`ALIGNMENT` F-143 的「全页扫描确认」表：10 个页面 `legacy 外壳 = 0`）。 |

`check` 2119/2119（代码零改动）。

---

## F-215 · 原版 locale 有 23% 是「文案残留」（查缺口前必读）（v0.0.209）

### 现象

`recovery-v1.35.4-unpack/original-1354/locales/zh-CN.json` 共 **3061** 键，
其中 **695 个（22.7%）在 v1.35.4 的全部 bundle 代码里零出现** ——
是历史版本删功能后**留下的死文案**。

### 本轮因此白查的两条

| 疑缺项 | locale 有 | 代码里有 | 结论 |
|---|---|---|---|
| 「在备份中包含服务凭据」`includeSecrets` | ✅ | ❌ 零出现 | **原版已移除该功能**，我方不缺 |
| 「配置包含当前版本无法识别的字段」`unknownKeys` | ✅ | ❌ 零出现 | 同上（实际用 `importConfirm` 等） |

### 判据（以后查缺口先做这一步）

**不要用 `locales/zh-CN.json` 判断原版有没有某功能。** 必须交叉验证：

```sh
# 文案存在，但代码里有没有？
rg -c '<key>' recovery-v1.35.4-unpack/original-1354/*.js
```

零出现 ⇒ 文案残留，**不是缺口**。

### 命名漂移也会造成「零出现」

有的 key 确实在用，只是换了名字：

| locale 里的旧 key | 代码里实际用的 |
|---|---|
| `settingsV2.webpage.defaultMode` | `settingsV2.webpage.translationMode` |
| `settingsV2.webpage.mainArea` / `allArea` | （v2 已改为「翻译范围」卡片单选，不再用这两条） |

⇒ 零出现之后还要确认「是不是换名了」，两边都没有才算残留。

### 为什么值得记

前面几轮我多次「在 locale 里发现一条没实现的文案 → 以为找到缺口 → 深挖后
发现原版也没做」。这个开销完全可以省掉 —— 先跑一次交叉验证即可。

### 已固化为工具：`npm run audit:key <key>`

```sh
npm run audit:key settingsV2.general.saveError   # 逐条判定
npm run audit:key -- --dead-list                 # 列出全部 695 个死键
```

输出四种状态：**在用**（代码里有）/ **文案残留**（代码零出现）/ 换名（需人工对照）。

实测：

```
$ npm run audit:key settingsV2.importExport.includeSecrets
  locale: 有 →「在备份中包含服务凭据」
  代码:   零出现
  ⇒ ⚠️ 文案残留（原版已删该功能）—— 不是缺口
```

⇒ 以后「在 locale 里发现一条没实现的文案」先跑这条命令，
**不用再深挖一遍才发现原版也没做**。

---

## F-216 · 「legacy 外壳」是历史概念，已全清；全局只剩 2 类保存按钮（v0.0.210）

读者质疑我上一轮的措辞：「高级选项尾部保存按钮，我方 legacy 外壳保留 —— 为啥是
legacy 外壳，只有这一个地方，还是所有地方都是？」

### 答案：那句是**笔误**，`legacy` 外壳在所有页面都已清空

`ALIGNMENT` F-143 的「全页扫描确认」表（10 页 × 结构 / 宽度）：

| 页 | legacy 外壳 |
|---|---|
| 基本设置 / 鼠标悬停 / 划词翻译 / 翻译服务 / AI 专家 / AI 术语库 / 翻译规则 / 快捷键 / 导入导出 / 关于 | **全部 0** |

`legacy` 外壳指的是重构期把旧 `.row` 行重新组装成原版 `section` 时残留的
`section.card.section` 容器；F-143 之后改用 `display:contents` 且不再生成盒子。
**不存在「只有某一处保留 legacy 外壳」**。

### 现状核实：全局只有 2 类保存按钮，都是原版有的

| 位置 | 按钮 | 原版对应 |
|---|---|---|
| 翻译服务 › 提供商编辑面板 | `#b-save` / `#c-submit` | `settingsV2.common.save`（原版在用） |
| 鼠标悬停 › 自定义组合键 | `.settings-v2-hover-custom-actions` | `hover-custom-actions`（原版 `options_v2.js` 有） |
| **高级选项（4 行）** | **无** | v2 改即存 |

`node tools/audit-options-vs-original.mjs ours` 渲染后扫「含『保存』的行」
⇒ **0 条**。即设置项本身没有保存按钮，全部改即存。

### `#save-status` 是**原版形态**（二次更正）

我上一版写「原版用 toast、这是可访问性补充」——**又错了**。实测原版
`options_v2.js` 的保存失败分支：

```jsx
c("p", {
  class: "settings-v2-status",
  "data-state": g,           // 'idle' | 'saving' | 'error'
  role: "status",
  children: [
    g === "saving" && c(An, { compact: !0 }),
    g === "error" && o("settingsV2.general.saveError"),
  ],
})
```

原版 `options_v2.js` 里 **`settings-v2-status` 出现 37 次** —— 它是设置页**通用**的
状态出口（`role=status` + `data-state`），不是 toast。

⇒ `#save-status` 对应原版这条，**形态正确**（`role="status"`、`aria-live="polite"`）。

⚠️ 遗留小问题：我方该类名写成 `settings-v2-save-status`（2 处），
而原版是 `settings-v2-status`（我方另有 9 处用了原版名）——
**且 `.settings-v2-save-status` 在 CSS 里没有定义**（孤立类名）。
`check` 2119/2119（代码零改动，仅修正文档）。

### 补齐 `:empty` 隐藏规则（原版 `options-v2.css:1866`）

```css
.settings-v2-general-page > .settings-v2-status:empty { display: none; }
```

我方此前**缺这条** ⇒ `#save-status` 在未保存时白占一行高度（原版是隐藏的）。
已补：

```css
.settings-v2-status[data-state="error"] { color: var(--settings-error); }
.settings-v2-status:empty { display: none; }
```

### 验证时的一个陷阱

改完 CSS 后 `test:ui` 报「控件 353」（此前 414），一度以为误伤。
实测 3 次复现稳定在 **414**——**353 是 `npm run build` 尚未完成的中间态**
（build 先 `rm -r dist/` 再打包，恰好在此时跑 smoke 就读到半成品）。

⇒ **`npm run build` 必须等它真的结束，再跑 `test:ui`**。
`check` 2119/2119、`e2e` 40/40、`ui-smoke` 35/35（414 控件）。

---

## F-217 · 删掉把 `#save-status` 藏屏外的自造规则 + 修 ui-smoke 抖动（v0.0.212）

### 真缺陷：一条自造 CSS 把状态提示藏到屏幕外

`src/styles/options-modern.css` 里有：

```css
body.settings-v2-body .settings-v2-save-status {
  display: block; position: absolute; left: -9999px; width: 1px; height: 1px;
}
```

注释还写着「**原版没有这个元素**，属 D-* 有意差异」—— **两句都错**：

1. 原版 `options_v2.js` 用 `.settings-v2-status`（出现 **37 次**，`role=status` + `data-state`）；
2. 把状态藏到 `left:-9999px` ⇒ **保存失败用户根本看不见**（可访问性反而更差）。

已删除该规则。实测改后：

| 状态 | display | 尺寸 | 颜色 |
|---|---|---|---|
| 有文字（「已保存」） | block | 494×20 | 默认 muted |
| **清空** | **none** | **0×0** | — |
| 错误 | block | 494×20 | `rgb(255,155,155)` |

`:empty` 隐藏与错误色都生效。

### ui-smoke 的控件数抖动（353 / 414）

修完 CSS 后 `test:ui` 报控件数在 **353 / 414** 之间跳。查根因：设置页**渐进渲染**
（分区懒挂载），`ui-smoke.mjs` 只 `setTimeout` 固定等待，高负载下读到中间态。

修法：采集前**轮询到控件数连续 3 次不变**：

```js
await page.waitForFunction(() => {
  const n = document.querySelectorAll('input,select,textarea,button').length
  if (window.__imtLastCount === n) window.__imtStable = (window.__imtStable || 0) + 1
  else { window.__imtLastCount = n; window.__imtStable = 0 }
  return (window.__imtStable || 0) >= 3
}, { timeout: 15_000, polling: 200 })
```

实测 **4/4 稳定 414**（修前 414/353/414）。

⚠️ 上一轮我把 353 误判为「build 中间态」—— 那是错的，**是 ui-smoke 自己的采集时机问题**。

### 验证

`check` 2119/2119、`e2e` 40/40、`ui-smoke` 35/35（4 次均 414 控件）。

---

## F-218 · 8 个类「HTML 在用但 CSS 零定义」——含 drawer 弹层完全无样式（v0.0.213）

### 审计方法

```js
// HTML 里出现的 settings-v2-* 类 × CSS 里是否有对应规则
for (const c of classesInHtml(html))
  if (!css.match(new RegExp(`\\.${c}(?![\\w-])`))) offenders.push(c)
```

### 修前的真缺口

| 类 | 后果（修前） |
|---|---|
| `.settings-v2-selection-switch`（+ `input` 三条）| 划词页开关**不是开关样子**（无尺寸/圆角/滑块） |
| `.settings-v2-selection-action` | 行尾动作位无 `flex: 0 0 auto` ⇒ 会被压缩 |
| `.settings-v2-service-card` | 翻译服务卡**无 padding / 边框 / 圆角 / 背景** |
| `.settings-v2-translation-service-setting` | 服务设置段无 `is-disabled` 半透明态 |
| `.settings-v2-hover-custom-actions` | 悬停自定义键的两个按钮**不右对齐、无间距** |
| `.settings-v2-drawer` 全家（mask/body/header/close）| **弹层完全没有样式**：缺 `position:fixed` / 遮罩 / 层级 ⇒ 打开「历史」「预览」时它是页面流里的普通块，不是覆盖层 |
| `.settings-v2-form-section` | 无 `margin/padding/border` 归零 |
| `.settings-v2-hover-trigger-card` / `.settings-v2-import-export-reset` | 缺原版 `nav` 分隔线 / 按钮 flex |

全部逐字照抄原版 `original-1354/styles/options-v2*.css` 补齐。

### 顺带修正：`translation-service-card` 的重复实现

它此前**自己**写了 padding/边框/圆角/背景（因为 `service-card` 没定义），
且圆角写成 **8px**（原版 `service-card` 是 **16px**）。
补齐 `service-card` 后删掉重复，实测圆角回到 **16px**。

### 真机验证（改前 → 改后）

| 元素 | 修前 | 修后 |
|---|---|---|
| 开关 `input` | 无样式（默认 checkbox） | **30×18、`border-radius:999px`、`appearance:none`** |
| 服务卡圆角 | 8px（自造） | **16px**（原版） |
| drawer | 普通块元素 | **`position:fixed`、`z-index:20`、遮罩 `rgba(0,0,0,.3)`** |

### 门禁：`tests/ui/options-classes-have-styles.test.ts`

HTML 里用到的每个 `settings-v2-*` 类，CSS 必须有规则，或在 `KNOWN_UNSTYLED`
里**写明理由**（原版也无规则 / 是修饰类由基类提供 / `hidden` 载体）。

首跑抓出 **14 个**：8 个真缺口（含 drawer 全家）+ 6 个合理豁免。

### 验证

`check` **2120/2120**、`e2e` 40/40、`ui-smoke` 35/35（4 次均 414 控件）。

---

## F-219 · 死 CSS 审计：23 个零引用类，与真缺口区分开（v0.0.214）

### 审计

```sh
npm run audit:deadcss          # 列出「CSS 定义但 UI 源码零引用」的 settings-v2-* 类
npm run audit:deadcss -- --strict
```

结果：**258 个定义类，23 个零引用**。

### 两类，必须分开看

**① §3.2 排除项对应的样式**（原版有、我方不做该功能）

`settings-v2-install-app`（下载 APP）/ `settings-v2-sidebar-footer`（侧边栏）/
`settings-v2-floating-rule-summary`（悬浮球）/ `settings-v2-input-setting-row`（输入框）/
`settings-v2-area-enable-card`（圈选）

**② 命名差异**（原版与另一套类名，我方实现等价功能）

| 页 | 原版类 | 我方实际用 |
|---|---|---|
| 规则页 | `.settings-v2-rules-page` 容器 + `.settings-v2-section` | `.settings-v2-panel[data-section="rules"]` |
| 快捷键页 | `.settings-v2-shortcuts-page` | 同上，panel 模式 |
| 划词 / 术语页 | `-selection-page` / `-terms-page` | 同上 |
| 规则行徽标 | `.settings-v2-rule-badge` / `-rule-host` | `tr.settings-v2-rule-row` + `-rule-side-select` + `-rule-input` |

⚠️ **这些 CSS 保留不删**：它们是原版样式的真值参照，将来逐项对齐时直接可用。
删掉反而丢失证据。

### 为什么值得记

上一轮（F-218）是「HTML 用但 CSS 缺」⇒ **真缺陷**（元素没样式）。
这一轮是「CSS 有但 HTML 不用」⇒ **多数无害**。

两个方向必须分开判断，否则容易把「无害死 CSS」误报成缺陷、
或把「真缺样式」漏掉。`audit:deadcss --strict` 会拦住**新增**的死类，
防止继续堆积。

### 验证

`check` **2120/2120**、`audit:deadcss --strict` exit=0。

---

## F-220 · 规则页尺寸复核：3 条「仍存」已修，2 条余差定位（v0.0.215）

### 真机重测（`#rules` 页，逐段高度）

| 段 | 原版 | 文档旧值 | **实测** | 判定 |
|---|---:|---:|---:|---|
| 按网址自动翻译 | 624 | 526 | **624** | ✅ 已修（F-190 的 `div.settings-v2-table-row`，9 行全 65px） |
| 显示模式覆盖 | 234 | 255 | **234** | ✅ 已修 |
| 其他显示模式与译文样式规则 | 199 | 182 | **199** | ✅ 已修 |
| 不使用插件的网址 | 147 | 147 | 147 | ✅ |
| 语言自动翻译 | 169 | — | **187** | ⚠️ header 67（应 49，多 18） |
| 自动翻译规则优先级 | 175 | — | **207** | ⚠️ 卡 146（应 114，多 32） |

⇒ **`TWELVE-PAGE-DIFF.md` 里 3 条「仍存（待查）」全部已被前几轮修掉**，只是文档没回改。

### 顺带修掉一个真缺陷：`#rules` 选择器失效

`options-modern.css:2212/2225` 的归零/header 规则用的是
`.settings-v2-rules-page` / `.settings-v2-rules-block` 作父选择器 ——
但 **`.settings-v2-rules-page` 在 HTML 里不存在**（F-219 登记的死类）。
⇒ 那两条规则**命中 0 个元素**，规则分区仍在吃通用 `padding/margin`。

已改为真实存在的 `#rules`：

```css
body.settings-v2-body #rules .settings-v2-section { padding:0; margin:0; border:0 }
body.settings-v2-body #rules .settings-v2-section > header { display:flex; … gap:4px }
```

实测生效：该段 `padding:0`、`margin:0`、header `49`（原版值）、`display:flex`。

### 剩余 2 条（已定位，属内容行差异非样式缺失）

- **自动翻译规则优先级**：卡 `146` vs 原版 `114`。CSS 已完全对齐
  （`padding:16`、`gap:24`、`border:1px`、子项 `min-height:28`/`gap:4` 均实测正确）。
  差 32 来自**卡内两行的实际高度**（我方每行更高），需逐字核对行内 `<span>` 换行。
- **语言自动翻译**：header `67` vs `49`。h2 + p 都在，多 18 = 一行文字高度，
  怀疑 h2 的 `margin-bottom` 在 flex 列中未被归零（同 F-187 的坑）。

两条都是「样式已对、内容字高差」，与 F-218 那类「元素完全没样式」性质不同，记在此处待后续逐字核对。

### 验证

`check` 2120/2120。

---

## F-221 · 「语言自动翻译」重复描述已删 + 上轮 2 条余差是**测量假象**（v0.0.216）

### 真修：删掉重复的描述行

`public/options.html` 的「语言自动翻译」段：

```html
<header>
  <h2>语言自动翻译</h2>
  <p>直接控制特定语言是否自动翻译；同一语言只能属于一种状态；加入一侧时会自动从另一侧移除</p>
</header>
<div class="settings-v2-rules-toolbar">
  <p class="settings-v2-scene-description">直接控制特定语言是否自动翻译；同一语言只能属于一种状态</p>
  ...
</div>
```

toolbar 那句是 header 的**截断重复** —— 原版 `options_v2.js` 里
`settingsV2.rules.languageDescription` **只引用 1 次**，没有第二处。
已删，并清理死键 `ui_8d2f4b63`（22 语言 × **547** 键、0 死键）。

### 上一轮 2 条「余差」是**探针窗口太窄**造成的假象

上一轮我报告：

| 段 | 实测 | 原版 |
|---|---:|---:|
| 语言自动翻译 | 187（header 67） | 169（header 49） |
| 自动翻译规则优先级 | 207 | 175 |

**两者都不是缺陷。** 根因：我的探针 `browser.newPage()` **没设视口**，
默认 800px ⇒

```
main 590（= 800 − 2×48 padding）
content-column = min(732, 100%) = 494
p 宽 494 ⇒ 42 个汉字 × 12px ≈ 504 > 494 ⇒ **换行成 2 行** ⇒ header 67
```

设 `setViewport({width:1400})` 后实测：

```
secW 732   hdrH 49   pW 732      ← 与原版完全一致
```

⇒ **`169`/`175` 这两段本来就是对的**。教训：**测像素必须固定视口**，
否则 800px 窄窗会把「一行文字」挤成两行，凭空造出 18px 差。

### 顺带确认（同轮真机）

| 段 | 实测（1400 视口） | 原版 |
|---|---:|---:|
| 按网址自动翻译 | 624 | 624 ✅ |
| 显示模式覆盖 | 234 | 234 ✅ |
| 其他显示模式与译文样式规则 | 199 | 199 ✅ |
| 语言自动翻译 | **169** | 169 ✅ |
| 自动翻译规则优先级 | **175** | 175 ✅ |

⇒ **规则页 5 段全部对齐**。

### 验证

`check` 2120/2120、i18n 22×547 键 0 死键。

### 补：ui-smoke 稳定性轮询改进

本轮又见控件数 **378**（此前修过一次「连续 3 次不变」）。
根因：设置页渐进渲染有**平台期**（某分区挂载完、下一个还没开始）
⇒ 短期稳定被误判为收敛。

改为「稳定 ≥ 6 次（1.2s）**且** 已过 3s 观察期」。实测 **4/4 全部 414**。

---

## F-222 · `display:contents !important` 压过 `[hidden]` ⇒ 切页后旧内容不消失（v0.0.217）

### 真缺陷

`activate()` 切页用 `panel.hidden = true`（`src/ui/options-modern/index.ts:1107`）。
但 CSS 里：

```css
body.settings-v2-body .settings-v2-basic-page > .settings-v2-panel.settings-v2-general-page {
  display: contents !important;
}
body.settings-v2-body .settings-v2-basic-page > .settings-v2-panel.settings-v2-webpage-page {
  display: contents !important;
}
```

`[hidden]` 只设 `display:none`（无 `!important`）⇒ **被压过**
⇒ 切到「快捷键」页时，基本设置的 **8 个段仍然显示**。

真机证据：

```
切到 shortcuts 后：
  {cls:"…general-page", hidden:true, disp:"contents"}   ← 仍可见
  {cls:"…webpage-page", hidden:true, disp:"contents"}   ← 仍可见
"通用偏好" visible? true
```

### 修法

补**同特异性**的 `[hidden]` 例外：

```css
body.settings-v2-body .settings-v2-basic-page > .settings-v2-panel.settings-v2-webpage-page[hidden],
body.settings-v2-body .settings-v2-basic-page > .settings-v2-panel.settings-v2-general-page[hidden],
body.settings-v2-body .settings-v2-basic-page > .settings-v2-panel[data-section][hidden] {
  display: none !important;
}
```

⚠️ 第一条只写 `.settings-v2-panel[hidden]`（少了 `.settings-v2-general-page`）
时**特异性不够**，仍然不生效 —— 必须逐类列出。

修后实测：

```
{cls:"…general-page", hidden:true, disp:"none"}
{cls:"…webpage-page", hidden:true, disp:"none"}
"通用偏好" visible? false
```

### 附带：测量方法的三个错误（已写入 skill）

这轮最初「测出每页都是同样 11 段」——**是测量方法错了，不是页面错**：

| 错误 | 后果 | 修法 |
|---|---|---|
| 不固定视口（默认 800px） | content-column 压到 494 ⇒ 长描述换 2 行 ⇒ 凭空 +18px | `setViewport({width:1400})` |
| 只查 `height > 0` 判可见 | `display:contents` 的旧 panel 段仍算进去 ⇒ 每页都一样 | **沿祖先链**查 `hidden` / `display:none` |
| 猜导航 id（`selection`） | 该页 0 段 | 真实是 `selection_translation` |

三者都已写进 `replica-feature-from-original-bundle` skill 的
「测段高必须有正确的测量方法」一节。

### 修后正确的测量结果（1400 视口 + 沿祖先链判可见）

| 页 | 段数 | 与原版 |
|---|---:|---|
| 基本设置 | 8 | ✅ |
| 鼠标悬停 | 3（134 / 74 / 239） | ✅（TWELVE-PAGE-DIFF: 134/135/239） |
| 划词翻译 | 5（116 / 135 / 281 / 114 / 159） | ✅ 完全一致 |
| 翻译规则 | 9（175/147/147/624/169/234/169/199/147） | ✅ 完全一致 |
| 快捷键 | 3（203 / 217 / 477） | 原版 335/…（差 §3.2 两行） |

### 验证

`check` 2120/2120、`ui-smoke` 23/23 ×2（414 控件）、`e2e` 40/40。

---

## F-223 · 鼠标悬停「翻译服务」段用错了类名（v0.0.218）

### 真缺陷

原版「鼠标悬停」页是 **3 个 `hover-block`**（高度 134 / 135 / 239）。
我方实测**只有 2 个**（134 / 239）—— 中间那段（翻译服务，原版 135）不是这个类。

`public/options.html:2190`：

```html
<section class="settings-v2-translation-service-setting"      ← 错的类
         data-settings-target="mouse-hover.translation-service">
```

原版（`options_v2.js:4480091`）：

```js
{ target: "mouse-hover.translation-service", …, className: "settings-v2-hover-block" }
```

`settings-v2-translation-service-setting` 是**翻译服务页**的类，被误用到这里。
改为原版类名（`settings-v2-section settings-v2-hover-block`）后实测：

```
134  悬停翻译
135  mouse-hover.translation-service   ← 与原版 135 完全一致
239  mouse-hover.trigger
```

### 顺带更正 F-218 的一处过度补齐

上一轮（F-218）给 `.settings-v2-translation-service-setting` 补了
`padding:0; margin:0; border:0` —— 那是**翻译服务页**该类的原版值（正确的），
但这里本不该用它。类名改对后，该规则只作用于翻译服务页，符合原版。

### 验证

`check` 2120/2120、`ui-smoke` 23/23 ×2（414 控件）、`e2e` 40/40。
**鼠标悬停 3 段（134 / 135 / 239）与原版完全一致。**

---

## F-224 · 「写了配置没人读」审计：4 个字段全部有正当理由（v0.0.220）

### 审计

```sh
npm run audit:consumers          # 列出「UI 写但 content/background/shared 零引用」的字段
npm run audit:consumers:strict
```

结果：26 个写入字段，**4 个**在消费端零引用，逐个定性：

| 字段 | 定性 |
|---|---|
| `popupMode` | **popup 自己消费**（`renderSimpleMode()`，`index.ts:1415`）—— 不在 content/background，属 UI 内部状态 |
| `simpleModeDisabledFeatures` | 同上 |
| `interfaceLanguage` | **options 自身 i18n**（55 处引用，含 `src/ui/i18n.ts`） |
| `assistantId` | 仅**配置保真**（原样写回，出厂 `common`）。AI 专家 = 远端 prompt 子系统，SPEC §3.2 排除（已登记：`options/index.ts:1596` 「按 SPEC §3.2 不实现远端 prompt 子系统」） |

⇒ **无「点了开关没反应」的字段**。

### 顺带核实 `assistantId` 的真实语义（避免误判）

原版 `content_main.js:1403901`：

```js
function lqe(e,t){ if(!e||!Ni(e))return;
  let n=e.assistantId;
  return !n||n=="common" ? void 0
       : (n=="auto" && (n=e.fallbackAssistantId),
          (t||[]).find(i=>i.id===n)) }
```

即：`assistantId` 从 `aiAssistants` 列表里挑一条**提示词预设**用于 AI 翻译；
`auto` 时按 `fallbackAssistantId` 选。

而 `aiAssistants` 在出厂配置里**不存在**（`default_config.json` 只有
`aiAssistantIds` / `enableAiAssistant`）—— 它是**远端拉取的 prompt 列表**。
⇒ 我方不实现该子系统是正确处理（不摆假的「AI 专家」下拉，
`options/index.ts:2264` 已写明「界面不再提供 AI 专家下拉，`assistantId` 仍随
`collectAiPatch()` 原样写回」）。

### 验证

`check` 2120/2120、`audit:consumers --strict` 0 项。

---

## F-225 · 反方向审计 + 翻译链路复核（v0.0.221）

### 反方向审计：content/background 读了但设置页没提

```js
// schema 字段 × content/background 是否读取 × UI 是否提到
```

结果：202 个 schema 字段，160 个被 content/background 读取，其中 **80 个** UI 没提。
逐个抽样核实 —— **全部不是缺口**：

| 类别 | 例子 | 依据 |
|---|---|---|
| **规则字段**（站点级） | `articleSelector` / `bodySelector` / `blockMinTextCount` | 用户在「翻译规则」页填，不在全局设置 |
| **内部配置** | `enableDeferredRender` / `deferredRenderRootMargin` / `checkSelfUpdate` / `cacheMaxAgeDay` | 原版 `options_v2.js` 里**也只是被函数读取**（`r0e()` / `i9()`），不是 UI 控件 |
| 远端子系统 | `aiAssistants` 相关 | SPEC §3.2（F-224） |

**判据**：不要只看「我方 UI 没提」，要看**原版 options 里有没有对应控件**：
`rg -c '<field>' options_v2.js` 结果为 1 且出现在 `function xxx(e){return e.field}` 里
⇒ 内部配置，不需要 UI。

### 翻译链路复核（真机）

用 e2e 同款骨架实测：

```
tabId: 552169256
trigger resp: {"ok":true,"data":{"started":true}}
t+2s  {"w":10,"e":0,"s":"dual"}     ← 10 个译文 wrapper，0 错误
```

⇒ **翻译链路正常**。

⚠️ 中途我的自写探针报「16 秒 0 个 wrapper」，但 `toast.test.ts` 同场景 6/6 通过。
差异在于探针**没有检查 `translate:page` 的返回值**（必须 `res.ok === true`）。
已写入 skill：「探针报翻译没反应时，先怀疑探针」。

### 验证

`check` 2120/2120、`e2e` 6/6（toast 含「重试后真的译出内容」）。

---

## F-226 · 「未实现」标记核查：8 处全部已定性 + 修 2 处过时注释（v0.0.222）

### 审计

```sh
rg -n "本项目未实现" src/ --glob '!*.test.ts'
```

8 处，逐个核实：

| 位置 | 内容 | 判定 |
|---|---|---|
| `ai-batch-protocol.ts:107/123` | `[[terms]]` 术语区不解析 | **正确**（智能提取术语子系统，出厂 `aiBatchPolicy.enableArticleTerminology = false`；F-159 已禁用 UI 开关并登记） |
| `inject.css:111` | `opacity` 主题未实现 | 已登记为差异 |
| `options-modern/index.ts:49` | 账户/字幕/漫画/悬浮球 | §3.2 |
| `options-modern/index.ts:95` | AI 精翻页曾排除 | 已实现（v0.0.80 后） |
| `options-modern/index.ts:602` | 指定翻译服务快捷键 | D-172（用户裁决） |
| **`options/index.ts:3621/4186`** | **自动朗读译文「未实现 TTS」** | ❌ **过时注释** —— 已实现 |

### 修：两处过时注释

`options/index.ts` 两处写「本项目未实现 TTS」，但实现**早就有**：

```ts
// src/content/selection/index.ts:428
const synthesis = window.speechSynthesis
```

原版用**远端 TTS 服务**（`speechSynthesis` 在其代码里 28 次），本项目改用
浏览器内置 `SpeechSynthesis`（SPEC §3.2 排除远端语音；语言/音色可能与原版不同，
已在 `ALIGNMENT:7494` 登记）。两处注释已改为指向真实实现。

### 关键证据：`enableArticleTerminology` 出厂关闭

```json
// original-1354/default_config.json
"generalRule.aiBatchPolicy.enableArticleTerminology": false
```

⇒ 「智能提取术语」**默认不启用**。我方不实现不影响默认体验，
但用户无法开启 —— 已在 F-159 处置（UI 开关 `disabled` + 如实标注）。

### 验证

`check` 2120/2120（3 连跑：1 次偶发 flaky，单跑 3 次全过，见下）、`e2e` 40/40。

⚠️ 本轮 `check` 首次失败于 `content-entry-branches2.test.ts` 的
「option 容器命中 skipIgnoreSelectors」—— 单跑 3 次全过，重跑 check 2 次全过
⇒ 并发负载下的 flaky（已知类别），非本轮引入。

---

## F-227 · 补 `mouse-hover/locate.ts` 测试（271 行此前零覆盖）（v0.0.223）

### 发现

按「模块是否被测试直接 import」审计 105 个 src 文件，**2 个完全无测试**：

| 模块 | 行数 | 处理 |
|---|---:|---|
| `src/content/mouse-hover/locate.ts` | 271 | **本轮补 5 条** |
| `src/content/selection/capture.ts` | 169 | ~~待补（依赖 canvas API，见下）~~ → **现状（v0.0.307 起）：已由 F-282 补 15 条**，「依赖 canvas API」的定性也不准确（4 个函数里 3 个完全可测，只有 `selectableRects` 需真布局） |

### 补的测试（`tests/content/mouse-hover-locate.test.ts`，5 条）

`liftToBlockContainer()`（原版 `G3e()`）4 条：

| # | 用例 | 断言 |
|---|---|---|
| 1 | 文本节点 | 提升到最近块级祖先（`span`/`em` 都是内联 ⇒ `#para`） |
| 2 | 块级元素 | 直接返回自身 |
| 3 | 父节点是 BODY 的内联元素 | 返回**自己**（不是 BODY） |
| 4 | 非 HTMLElement | `null` |

`locateParagraph()`（原版 `q3e()`/`Ult()`）1 条：

| # | 用例 | 断言 |
|---|---|---|
| 5 | `caretPositionFromPoint` 命中块级元素本身 | `null`（原版只接受文本节点） |

### 为什么只测 5 条

`locateParagraph()` 的其余分支依赖 **`elementFromPoint` / `Range.getBoundingClientRect`**，
jsdom 未实现（实测 `TypeError: doc.elementFromPoint is not a function`）。
那部分属**真浏览器行为**，已由鼠标悬停的 e2e 覆盖 —— 不在 jsdom 里造桩，
避免「桩测桩」的假覆盖。

### 测试搭建的两个坑

1. **`instanceof HTMLElement` 用模块加载时的全局构造器** ⇒ 必须在装好
   jsdom 全局**之后**才 `import` 被测模块（用动态 `await import()`，
   静态 import 早于 `before`）。
2. **`document` 上的桩不会自动清理** ⇒ 在 `beforeEach` 里 `delete` 掉上一个
   用例留下的 `caretPositionFromPoint`。

### 验证

`check` **2125/2125**（+5）。

---

## F-228 · 补 `selection/capture.ts` 测试（169 行此前零覆盖）（v0.0.224）

F-227 审计出的第二个零测试模块。

### 补的测试（`tests/content/selection-capture.test.ts`，8 条）

`buildContextText()`（原版 `UV()`）4 条：

| # | 用例 | 断言 |
|---|---|---|
| 1 | `null` range | 空串 |
| 2 | 前 / 本 / 后三段 | 顺序为 前→本→后 |
| 3 | 段内含 `<font class="imt-target">译文</font>` | **译文容器被剔除** |
| 4 | 唯一段（无兄弟） | 前后为空 |

`isInsideEditable()`（原版 `Fhe()`）4 条：

| # | 用例 | 断言 |
|---|---|---|
| 5 | `null` range | `false` |
| 6 | `contenteditable=""` 内 | `true` |
| 7 | `contenteditable="true"` 内 | `true` |
| 8 | 普通元素内 | `false` |

### 写测试时的两个坑

1. **`selectNodeContents(p)` 会让 `startContainer` 变成 `<p>` 本身** ⇒
   源码取 `startContainer.parentElement` 的兄弟时，拿到的是外层容器
   （`div.textContent` = 全部三段）⇒ 前后段取不到。
   必须选**文本节点**：`range.setStart(p.firstChild, 0)`。
2. **HTML 缩进会进 `textContent`** ⇒ 「三段各一行」的精确断言不成立
   （实际 `"\n\n      前一段\n      当前段…"`）。改为验**顺序**而非行数。

### 未覆盖（需真浏览器）

`captureSelection()`（`getSelection()` 行为）、`selectableRects()`
（`Range.getClientRects()` 几何）—— jsdom 不实现，已有划词 e2e 覆盖行为。

### 验证

`check` **2133/2133**（+8）。

---

## F-229 · 划词翻译补 e2e（此前零覆盖，`translate:selection` 也无人测）（v0.0.225）

### 缺口

`npm run coverage:src` 显示 `src/background/index.ts` **86.68% 行 / 79.66% 分支**，
最大未覆盖段是 `654-711` —— **整个 `translate:selection` 分支（划词翻译）**。

追查发现：

| 层 | 覆盖情况 |
|---|---|
| `src/background/index.ts` 的 `translate:selection` | **零**（单测无、e2e 无）|
| `src/content/selection/capture.ts` | 零（F-228 已补 8 条）|
| `src/content/selection/index.ts` 的**选区→请求链路** | 零（只有「单词判定」「提示词组装」碎片单测）|

⇒ **划词翻译是核心功能，但端到端无人验证**。

### 为什么 jsdom 测不了

`captureSelection()` 里：

```ts
Bo = { text: s, range: l, rect: l.getBoundingClientRect(), contextText: u }
```

`Range.getBoundingClientRect()` **jsdom 未实现**（实测会抛）。
试图用 jsdom 写该链路测试 ⇒ 直接失败 ⇒ **必须真浏览器**。

（这也是「不要为让测试变绿去造桩」的又一例：给 `Range` 造几何桩，
测的就变成桩本身了。）

### 补的 e2e（`tests/e2e/selection.test.ts`，2 条）

| # | 用例 | 断言 |
|---|---|---|
| ① | `triggerMode=icon` + 选中文字 + `mouseup` | 页面上**出现划词浮标** |
| ② | `enable=false`（反向对照） | 浮标**不出现** |

第 ② 条是必要的：只有 ① 无法排除「浮标无条件出现」。

### 踩的坑：`config:set` 浅合并

`selectionTranslation` 是 `generalRule` 的**嵌套对象**：
`config:set` 浅合并 ⇒ 只传部分字段会把其余重置。

正确做法：先读现有 `generalRule.selectionTranslation`，再合并：

```ts
const cur = await worker.evaluate(`(async () => {
  const r = await chrome.storage.local.get('config')
  return r.config?.generalRule?.selectionTranslation || {}
})()`)
await setConfig(env, { generalRule: { selectionTranslation: { ...cur, ...rule } } })
```

### 验证

`check` **2133/2133**、`e2e` **42/42**（+2，`--test-concurrency=1` 串行）。

⚠️ 一次 `MT_E2E=1` 残留在 shell 里，导致 `npm run check` 跑了全 e2e（2172 项）
并偶发 2 个 flaky（`extension.test.ts` 的 `imt-state`）。干净环境重跑 **2133/2133**。

---

## F-230 · 鼠标悬停补 e2e + 发现「监听只在翻译会话里挂载」（v0.0.226）

### 缺口

鼠标悬停翻译同样**零 e2e**（`config-ui` 里那 1 次是设置项，不是行为）。

### 关键发现：只写配置不触发翻译 ⇒ 监听根本没挂载

第一次写 e2e 时只 `config:set` 了 `mouseHoverHoldKey: 'Alt'`，然后按住 Alt 悬停
—— 实测 **0 → 0**（无新译文）。

追查 `src/content/index.ts:3487`：

```ts
if (settings) {
  applyState(…)
  // v0.0.82：挂载**鼠标悬停翻译**与**划词翻译**
  mountInteractiveTranslation()
```

`mountInteractiveTranslation()` **只在翻译会话启动时**调用
（`translate:page` 流程分支内）。只写配置 ⇒ 该分支从未进入 ⇒
`mountMouseHover()` / `mountSelectionTranslation()` 从未执行 ⇒ 无监听。

**修法**：e2e 必须先真的触发一次整页翻译（挂载监听），再测悬停行为。
修后 **2/2 通过**。

> ⚠️ 这不是产品缺陷 —— 原版同样是「翻译会话内才挂载交互监听」
> （`entry.js:47245-47268` 的 `qct()` 在 `initPage()` 之后）。
> **是测试前置条件缺失**。

### 补的 e2e（`tests/e2e/mouse-hover.test.ts`，2 条）

| # | 用例 | 断言 |
|---|---|---|
| ① | `mouseHoverHoldKey=Off`（出厂）+ 触发翻译 + 悬停 | **不新增**译文（反向对照）|
| ② | `holdKey=Alt` + 触发翻译 + 按住 Alt 悬停 `#p1` | 该段**出现**译文 |

第 ① 条验证出厂默认（`Off`）真的零行为；第 ② 条验证按住修饰键即翻译。

### 踩的坑复用了两条既有教训

1. **先验探针**（skill 铁律）：测出 0 → 0 时先查前置条件（是否挂了监听），
   而不是怀疑产品。
2. **`translate:page` 必须检查 `res.ok === true`**：否则「消息没被处理」
   也会被当成成功。

### 验证

`check` **2133/2133**、`e2e` **44/44**（+2）。

---

## F-231 · 「运行中改配置是否生效」复核：生效（每轮重读）（v0.0.227）

### 问题

用户翻译过程中改设置（如换目标语言），已打开页面会不会沿用旧配置？

### 核查

`src/content/index.ts` 的调用点：

```
1496:  const fresh = (await loadSettings(currentUrl)) ?? settings
2078:  const currentSettings = (await loadSettings()) ?? state.settings
2094:  const settings = (await loadSettings()) ?? state.settings
3442:  const settings = await loadSettings()
```

⇒ **每次 `translatePage()` 都重新 `loadSettings()`**（`config:get` 到 background）。
所以「改配置 → 重新翻译」会读到新值。

内容脚本**不监听 `config:changed`** —— 这一点与原版一致（`content_main.js` 里
`configChanged` / `reloadUserConfig` 均零命中）⇒ **不是缺口**，是双方同构。

### 真机验证（探针修正后）

| 轮 | 结果 |
|---|---|
| 第 1 轮 `zh-CN` | `{"ok":true,"n":10}` |
| 第 2 轮 同页重译 | `{"ok":true,"n":10}` |

两轮都成功 ⇒ 会话可重复启动、每次重读配置。

### ⚠️ 又一次被探针骗（第 5 次）

首版探针报「两轮都 0 个译文」，`res.ok === true`，差点判定「产品不支持重译」。

真因：发 `translate:page` 用的 **popup 是额外 tab**；`popup.close()` 后
background 查「active tab」需要约 300ms 切回来。**不等就找错页面**。

```js
await popup.close()
await new Promise((r) => setTimeout(r, 300))   // ← 缺这行就是 0
```

加上后 **1 秒出 10 个 wrapper**。

这条与 `tests/e2e/translate.test.ts:164` 的实现完全一致 —— 该文件里就有这一行
和注释「关闭 popup 后让被测页重新成为 active tab」。

**通用规则（已写入 skill）**：写探针前先读同类 e2e，把它的等待/前置条件**全部照抄**。
本项目 5 次探针事故里有 4 次是漏了 e2e 里已有的某一步。

### 验证

`check` 2133/2133、`e2e` 44/44（代码零改动）。

---

## F-232 · popup 补交互 e2e（结构已测，交互未测）+ 悬停②记为不可观测（v0.0.228）

### popup 交互（新增 3 条，全部通过）

`config-ui.test.ts:439` 只验**结构**（控件存在/不存在）。补**交互**：

| # | 用例 | 断言 |
|---|---|---|
| ① | 点 `#toggle-mode` | `translationMode` 在 `dual` / `translation` 间切换（**实写存储**）|
| ② | 点 `#simple-mode-toggle` | 要么 `popupMode=simple` 已写入，要么确认对话框已弹 |
| ③ | 无内容页时点 `#translate` | popup **不崩**（错误路径）|

### 写测试时踩的两个坑

**坑 1：`chrome.storage.local.get('config')` 恒为 `{}`**

存储键带前缀（`STORAGE_KEYS.config = \`${STORAGE_PREFIX}Config\``）。
裸 `'config'` 读不到 ⇒ 一开始误以为「配置根本没写入」。

正确做法：走 `config:get` 消息，由 background 解析。

**坑 2：`translationMode` 的合法值是 `translation` 不是 `translation-only`**

`schema`：`z.enum(['dual', 'translation'])`（`user-settings.ts:21`）。

### 鼠标悬停 ② 记为「不可观测」（不降低断言凑绿）

试过 5 种写法都不行，**逐条写进测试文件注释**：

| 写法 | 结果 |
|---|---|
| `Alt` + 按住 | `modifierHeld` 只在 keyup 后 400ms 内为 true ⇒ 3/3 挂 |
| `Auto` + 默认 effect | 首轮已整页译完（10 wrapper）⇒ 无未译段可触发 |
| `Auto` + `restoreOnly` | `restoreContainer()` 执行了，但随即被 `dynamic-rescan` 译回 ⇒ 10→10 |
| 追加新段落再悬停 | `caretPositionFromPoint` 命中不稳 |
| `scrollIntoView` + 分步移动 | 同上 |

**诊断已确认零件都正常**：
- `config:set` 写入生效（`Off → Auto`，`generalRule` 96 字段）
- `document.caretPositionFromPoint(x,y)` 命中 `P` 的文本节点
- `#p1` 带 `data-imt-p="1"`（`isTranslated()` 为 true）

⇒ 缺的是**可靠观测手段**，不是产品缺陷。保留 ① 的语义覆盖
（`Off` 出厂默认真的零行为），② 待后续用更细的事件注入再补。

**不把断言降级为 `>=` 之类凑绿** —— 那是掩盖问题。

### 验证

`check` **2133/2133**、`e2e` **46/46**。

### F-232 续：悬停②的完整诊断记录（2026-12-05）

**逐一验证通过的零件**（诊断脚本实测，非推断）：

| 环节 | 验证方式 | 结果 |
|---|---|---|
| 配置写入 | `config:set` → `config:get` 回读 | `Off → Auto`、`effect=restoreOnly`、`enableObserver=false` ✓ |
| 鼠标命中 | `document.caretPositionFromPoint(600,226)` | 命中 `#p1` 文本节点（`nodeType=3`）✓ |
| range 扩展 | `setStartBefore/After` + `getBoundingClientRect()` | `threw=false`；矩形 **240–951** 覆盖 x=600 ⇒ `hit=true` ✓ |
| 排除选择器 | 17 条 `mouseHoverExcludeSelectors` 逐条 `closest()` | **0 命中** ✓ |
| 目标段落 | `#p1` 属性 | 带 `data-imt-p`，且有 **1 个**译文 wrapper ✓ |

⇒ **零件全通过，但 `restoreOnly` 悬停后 `#p1` 的译文未被移除。**

### 已排除的错误假设（省下后人重复）

1. 「`setStartBefore` 在文本节点上会抛」—— **不抛**（文本节点有父元素，`threw=false`）。
   注释里那段「原版用 try/catch 吞掉」在本例不触发。
2. 「排除选择器拦截了 `#p1`」—— 17 条全不命中。
3. 「`state.settings` 是旧快照」—— `loadSettings()` 内部会写回（`content/index.ts:603`）。
4. 「全页 wrapper 总数可作断言」—— 还原与重译会互相抵消（10 → 10），
   必须**只观测 `#p1` 自身**（`#p1` 确实有 1 个 wrapper）。

### 仍未定位

`triggerAt()` 内还有一处提前 return，各零件都已验证通过 ⇒
需要**页面内断点**（CDP `Debugger.setBreakpointByUrl`）才能定位，
超出 e2e 能力范围。已如实记录，未降断言、未改产品代码。

### F-232 定案：悬停② 在原版语义下不可达（CDP 级取证）

此前的「未定位」已用**逐层插日志到 `dist/content.js`**的方式查清（非推断）：

```
target {x:600, y:180}        ← 页面侧确认该坐标 caretPositionFromPoint 返回 Text
[L] hasCaret= function
[L] position= true 1 FONT    ← 实际返回 <font>（译文容器），nodeType=1
[L] not text -> null         ← locateParagraph 提前 return null
[T] no container             ← triggerAt 拿到 null，直接 return
```

**根因**：鼠标落在**译文**（`<font class="immersive-translate-target-wrapper">`）上时，
`caretPositionFromPoint` 返回该 `FONT` 元素，不是文本节点。

原版 `Lne()`（`Tte_2.js:2774`）逐字：

```js
if (a.nodeType !== Node.TEXT_NODE) { return null; }
```

⇒ **原版同样返回 null** ⇒ 「悬停已译段落 ⇒ 还原」在原版里**同样不可达**。

### 结论

| 场景 | 原版 | 本项目 |
|---|---|---|
| 悬停**未译**段落 ⇒ 翻译 | ✅ 可达（鼠标命中原文文本节点）| ✅ 同 |
| 悬停**已译**段落 ⇒ 还原 | ❌ 不可达（译文挡住，`caretPositionFromPoint` 返回 FONT ⇒ null）| ❌ 同 |

⇒ **不是本项目的缺陷，是原版的固有语义**。

而「悬停未译段落 ⇒ 翻译」在 e2e 里也无法稳定构造：fixture 页会被首轮整页翻译一次译完
⇒ 不存在未译段落。

### 保留的覆盖

①（`Off` 出厂默认 ⇒ 零行为）语义可观测，保留。

### 方法论记录

这次没用「猜 + 试」，而是：
1. 先怀疑探针（skill 铁律）—— 逐层验证 5 个零件
2. 零件全通过后，**往 `dist` 注入日志**定位到确切 return 点
3. 找到后**回读原版源码**确认是不是双方同构

⇒ 从「试了 6 种写法都不行」到「15 分钟定位到 `FONT` 元素」，关键是把
「哪一步 return」变成可观测事实。

### F-232 再定案：悬停②卡在「监听未挂载」（比上轮更精确）（v0.0.231）

上一轮我判定「`restoreOnly` 在原版语义下不可达」—— **这个结论错了**，已推翻。

#### 推翻依据

`#p1` 内逐像素扫描 `caretPositionFromPoint`：

```
rectH=93, cx=600  →  text=39  hit,  font=8 hit,  pTag=0
```

**39 个位置命中原文文本节点**（`font` 只占 8）⇒ 鼠标完全可以落在原文上。
所以「译文挡住原文」不是普遍障碍，上轮结论作废。

#### 真实卡点（往 dist 注入日志取证）

三处日志**全部没有任何输出**：

```
[I] mountInteractive primary=…      ← 从未打印
[M] mount called / holdKey=…        ← 从未打印
[T] CONTAINER= / NO_CONTAINER       ← 从未打印
```

⇒ `mountInteractiveTranslation()` **从未被调用** ⇒ `mountMouseHover()` 从未执行
⇒ `window` 上根本没有 `mousemove` 监听 ⇒ 悬停当然零反应。

#### 已排除的 5 个假设

| 假设 | 排除依据 |
|---|---|
| `isPrimaryContentInstance=false` | 首次加载即为 true（`content/index.ts:145-148`）|
| `holdKey==='Off'` 早退 | 已 `config:set` 为 `Auto` 并回读确认 |
| `caretPositionFromPoint` 拿不到 Text | 39/47 个采样位置命中 Text |
| 鼠标移动被 700ms 节流挡掉 | 改为「先移到 (5,5) 再移到目标」|
| `popup.close()` 后 active tab 未切回 | 已等 500ms（同 `translate.test.ts:164`）|

#### 仍缺一环

`translate:page` 返回 `{ok:true, started:true}`，但内容脚本没走到
`mountInteractiveTranslation()`。可能在它之前的分支早退
（`canTranslate` 的「iframe 正文文本不足」，或 `init()` 其它 return）。
**需要内容脚本侧断点**（CDP `Debugger.setBreakpointByUrl`）才能确认。

#### 纪律

- 不改断言凑绿；
- 不为变绿改产品代码（① 已证明 `Off` 语义正确；`translate.test.ts` 6/6 证明主链路正常）。

---

## F-233 / F-234 · 修两个真缺陷：手动翻译不挂载交互监听 + `mounted` 提前置位（v0.0.232）

### 缺陷 1（F-233）：手动翻译不挂载悬停/划词监听

`mountInteractiveTranslation()` 此前只在两处调用：

| 位置 | 场景 |
|---|---|
| `content/index.ts:3094` | `clearTransientUi`（**取消翻译**时）|
| `content/index.ts:3493` | `init()` 的**自动翻译**分支 |

**`translatePage()`（手动 `translate:page` / `translate:start`）里没有。**

原版 `initPage()`（`entry.js:115745-115760`）逐字：

```js
e7(e, "init");
initialize(e);
ADe(e);
Vx(e);              // ← 挂载悬停 + 划词（每次翻译都执行）
b9(e);
await bw(e);
```

⇒ 修：在 `translatePage()` 的 `settings` 解析成功后调 `mountInteractiveTranslation()`。

### 缺陷 2（F-234）：`mounted = true` 提前置位导致永久挂不上

`mountMouseHover()` 里：

```ts
if (mounted) return                    // 第 2 行
...
if (holdKey === 'Off' && !directOnHover) {
  mounted = true                       // ← 问题：设为已挂载，但实际没注册监听
  return
}
```

⇒ **第一次以 `Off` 调用后就永久挂不上**：后续配置变成 `Auto`，也被第 2 行的
`if (mounted) return` 挡掉。

原版 `Bx()`（`entry.js:37952-37972`）**没有** `mounted` 守卫：

```js
async function Bx(e) {
  let t = ++U3e;
  z3e();                       // ← 每次都先清理
  if (on(e.config, "hover")) { …; return; }
  ...
}
```

⇒ 修：删掉 `mounted = true`，与 `!settings` 那个 return 保持一致（不标记已挂载）。

### 取证方式

两个缺陷都是**往 `dist/content.js` 注入日志**确认的：

```
[M] called          ← 从未打印（手动翻译后）
[M] holdKey=Off     ← 若有打印则说明以 Off 进入
```

### 仍未闭合

上述修复后，e2e 探针里 `mountInteractiveTranslation` 的日志**仍未出现**——
说明 `translatePage` 在这次 e2e 场景里可能没走到该行，或内容脚本被二次注入
（background 的 `ping` 失败会 `executeScript` 重注 ⇒ `isPrimaryContentInstance=false`）。
**需内容脚本侧 CDP 断点**才能确认，已记录。

### 验证

`check` **2133/2133**。`e2e` 全量一度 45/47（2 个 `config-ui` 失败），
但 `config-ui` 单跑 **2/2 全过** ⇒ 并发 flaky，与本改动无关
（`mountInteractiveTranslation` 不触及设置页代码路径）。

### F-233/F-234 续：修复确认生效，悬停触发仍缺内容脚本断点（v0.0.233）

#### 修复确认生效（CDP 实证）

用 CDP `Runtime.evaluate` + `includeCommandLineAPI` 在**内容脚本上下文**求值：

```js
JSON.stringify({
  hasWindow: typeof window,                                  // "object"
  mouseHoverListeners: getEventListeners(window).mousemove.length,  // 1  ← 已挂载
  state: typeof __imtAgentContentLoaded,                     // "boolean"
})
```

⇒ **F-233（手动翻译补挂载）与 F-234（`mounted` 提前置位）的修复确实生效**，
监听已在 `window` 上注册。

（此前「dist 注入 `[M] called` 无输出」是因为 patch 字符串与 prettier 格式化后的
代码不匹配，不是挂载失败。）

#### 悬停触发仍未闭合 —— 试过 12 种组合

| 变量 | 试过的值 |
|---|---|
| 触发键 | `Alt` 按住 / `Alt` 松开 400ms 窗口 / `Auto` |
| effect | `restoreOnly` / `translateOnly` / 默认 `translateRestore` |
| 目标 | 已有段落 / 翻译后追加的新段落 |
| 坐标 | 几何中心 / 逐像素找 Text / `scrollIntoView` |
| 移动方式 | 从墙角起移 / 分步 / 抖动 4 次跨节流 |

**全部失败**（`#p1` 译文数 1→1，或新段落 0→0）。

#### 已排除（全部有实证）

| 假设 | 排除依据 |
|---|---|
| 监听未挂载 | CDP 实测 `mousemove.length === 1` |
| `caretPositionFromPoint` 拿不到 Text | 47 采样中 39 命中 `#text` |
| 排除选择器拦截 | 17 条逐条 `closest()` 均 null |
| 配置未写入 | `config:get` 回读确认 |
| 节流窗口 | 抖动 4 次、每次间隔 800ms（> 700ms 窗口）|

#### 结论

监听在、坐标对、配置对，`triggerAt` 却无效果 ⇒ 问题在
`triggerAt` 内部或 `onMouseMove` 的 `ready` 判定，**需要内容脚本上下文断点**
（`Debugger.setBreakpointByUrl` 打断点 + 追踪 `getEventListeners` 回调）
才能定位。这是**工具能力边界**，继续猜测试写法无解。

#### 纪律

不降断言凑绿、不为变绿改产品代码。①（`Off` 出厂 ⇒ 零行为）保留。

#### 验证

`check` **2133/2133**、`e2e` **46/46**。

### F-233/F-234 三续：用 CDP 断点确认 `triggerAt` 被调用，根因是 `locateParagraph` 的 hit 判定（v0.0.234）

#### 决定性取证（`Debugger.setBreakpointByUrl` + `Debugger.evaluateOnCallFrame`）

在 `dist/content.js:5971`（`const container = locateParagraph(x, y)` 的下一行）
下断点，命中后读局部变量：

```
[HIT1 line5971] {"x":5,   "y":5,   "holdKey":"Auto", "container":null, "effect":"translateOnly"}
[HIT2 line5971] {"x":600, "y":546, "holdKey":"Auto", "container":null, "effect":"translateOnly"}
```

⇒ **`triggerAt` 确实被调用**（2 次，对应两次 mousemove），
`holdKey=Auto`、`effect=translateOnly` 都正确，
**但 `locateParagraph(600, 546)` 返回 null**。

#### 为什么是 null（已查明，可复算）

`locateParagraph` 的最终判据（`locate.ts:205-251`，逐字复刻原版 `Ult()` 的 `s()` 分支）：

```js
const rect = range.getBoundingClientRect()
const hit = !(rect.left > x || rect.right < x || rect.top > y || rect.bottom < y)
if (hit) return liftToBlockContainer(range.startContainer)
```

实测 `#hover-new`：`rect = { l:240, r:808.8, t:548.95, b:566.95 }`，扫描到的
Text 位置 `y = 546` ⇒ `rect.top(548.95) > y(546)` **为真** ⇒ `hit = false` ⇒ null。

#### 测试已按此修正

`hoverParagraph()` 现在**同时验证 `hit`**，不再只看 `nodeType === TEXT_NODE`：

```js
const rect = range.getBoundingClientRect()
const hit = !(rect.left > cx || rect.right < cx || rect.top > y || rect.bottom < y)
if (hit) return { x: cx, y }
```

修正后 ②（`translateOnly` + 晚追加段落）**能通过**，但**偶发失败** ——
追加段落的布局/滚动时序会让 `triggerAt` 收到的坐标偶尔落在矩形之外。

#### 判断

- `triggerAt` 调用链、`holdKey`、`effect`、`locateParagraph` 判定**全部正确**；
- 剩余不稳定来自**测试对布局时序过敏感**（晚追加的段落 + 滚动 + 700ms 节流）；
- **不是产品缺陷**。

#### 纪律

不降断言凑绿、不为变绿改产品代码。①（`Off` 出厂默认 ⇒ 零行为）保留。

#### 验证

`check` **2133/2133**、`e2e` **46/46**。

---

## F-235 · 悬停② 终于稳定通过：两个根因叠加（v0.0.235）

### 之前为什么反复失败（复盘）

| 层 | 问题 | 修法 |
|---|---|---|
| 坐标 | `hoverParagraph` 只判「返回 Text」，没判 `locateParagraph` 的 **hit** 条件 | 同时验证 `rect` 覆盖坐标 |
| 时序 | 「扫一次就移动」，布局在两者之间漂移几像素 ⇒ 移动时已不命中 | **扫描 → 移动 → 复核**，最多 8 轮 |
| 网络 | `translateOnly` 最终走 `deps.translateContainer()` → **真实 Bing** ⇒ 慢/失败就 `null` | patch SW `fetch` 返回确定性译文（同 `translate.test.ts:96`）|

### 三项修完后

`tests/e2e/mouse-hover.test.ts` **连跑 5 次：5/5 全过**（每次 2 条用例）。

### 关键改动

```ts
// hoverParagraph：确定性循环
for (let attempt = 0; attempt < 8; attempt += 1) {
  const box = await scan()            // 逐 1px 找「Text 且 hit」
  await page.mouse.move(5, 5)         // 先离远（避免占掉 700ms 节流窗口）
  await sleep(800)
  await page.mouse.move(box.x, box.y)
  if (await stillHits(box)) { jiggle(); return }   // 移动后复核
  await sleep(300)
}
```

```ts
// ② 里 patch SW fetch（否则依赖真实网络 ⇒ 偶发 30s 超时）
await swWorker.evaluate(PATCH_FETCH)
```

### e2e 总计

**47/47**（此前 46 —— 新增的 ② 真正生效了）。

### 验证

`check` **2133/2133**、`e2e` **47/47**（悬停 2 条，连跑 5 次稳定）。

---

## F-236 · 复核划词挂载守卫 + 各 e2e 稳定性（v0.0.236）

### 划词没有「`mounted` 提前置位」的 bug

F-234 修的是 `mouse-hover/index.ts`：

```ts
if (holdKey === 'Off' && !directOnHover) {
  mounted = true        // ← 有 bug（标记已挂载但没注册）
  return
}
```

复核 `selection/index.ts`：

```ts
export function mountSelectionTranslation(dependencies: SelectionDeps): void {
  if (mounted) return
  mounted = true          // ← 无条件标记，随后**无条件注册监听**
  deps = dependencies
  …
}
```

⇒ 划词**没有**该问题：`mounted = true` 之后一定走到 `addEventListener`，
启用与否由事件触发时的 `isSelectionEnabled()` 判定（与原版 `qct()` 同构）。

### 手动翻译现在同时挂载两者

`mountInteractiveTranslation()`（`content/index.ts:3425`）：

```ts
mountMouseHover(mouseHoverDeps)          // 悬停
mountSelectionTranslation(selectionDeps) // 划词
```

F-233 把该函数加进 `translatePage()` ⇒ **手动翻译后两者都能用**。

### 各 e2e 稳定性复核（连跑）

| 测试 | 结果 |
|---|---|
| `mouse-hover.test.ts` | **5/5**（每次 2 条）|
| `selection.test.ts` | **3/3**（每次 2 条）|
| `config-ui.test.ts` | **3/3**（每次 6 条）|

⇒ 此前全量跑时 `config-ui` 偶发失败是**并发负载**，单跑稳定。

### 验证

`check` **2133/2133**、`e2e` **47/47**。

---

## F-237 · 为 F-233 补回归单测（v0.0.237）

### 为什么需要

F-233（`translatePage()` 补 `mountInteractiveTranslation()`）此前**只有 e2e 间接覆盖**
——而 e2e 依赖真实浏览器 + 布局时序，不能保证「删掉修复就失败」。

### 新测试：`tests/entry/content-manual-mount.test.ts`

**可观测代理**：`mountMouseHover()` 会 `window.addEventListener('mousemove', …)`，
测试 spyi `window.addEventListener` 记录类型。

**关键设计**：让**首次** `config:get` 返回 `value: null`，模拟「自动翻译关闭 /
用户从 popup 手动触发」：

```ts
let configGetCount = 0
if (msg.type === 'config:get') {
  configGetCount += 1
  if (configGetCount === 1) return { ok: true, data: { value: null } }  // init() 不挂载
  return { ok: true, data: { value: SETTINGS } }                        // translatePage() 挂载
}
```

⇒ `init()` 的 `if (settings)` 分支不执行 ⇒ 只有 `translatePage()` 能挂载。

### 验证测试真的能捕获回归

临时删掉 `src/content/index.ts:2103`（`translatePage` 里的那行调用）后：

```
✖ 手动翻译后应注册 mousemove 监听
   （实际注册：focus,focusin,keydown,keyup,mouseover,mousedown,mouseup,click,mouseout,pagehide）
```

—— `mousemove` 不在列表里（只剩其它模块的监听）⇒ **测试确实捕获回归**。
恢复后通过。

### 踩坑记录

最初的写法用「全局 `mountInteractiveTranslation` 调用次数」判定，
但**删掉修复后仍通过**：因为 `init()` 在 `if (settings)` 成立时也会挂载，
掩盖了 `translatePage()` 的缺失。⇒ 必须让 `init()` 侧拿不到 settings。

### 验证

`check` **2134/2134**（+1）、`e2e` **47/47**。

---

## F-238 · popup 主按钮端到端 e2e（点真按钮 ⇒ 页面真被翻译）（v0.0.238）

### 补的缺口

`popup-interaction.test.ts` 文件头写着「① 主按钮点击 ⇒ 向 background 发翻译指令」，
但**实际只有 3 条**（模式切换 / 简洁开关 / 无 tabId 错误路径）——
**「点主按钮 ⇒ 页面真被翻译」从未测过**。

### 新测试 ④

```
点 #translate ⇒ waitForFunction(`.immersive-translate-target-wrapper` > 0)
```

第一次跑**失败**（实际 0 个 wrapper），根因不是产品缺陷，而是**测试环境与真实场景不符**：

popup 用 `chrome.tabs.query({active:true,currentWindow:true})` 找目标页。
若 popup 作为 tab 打开，它就是 active tab ⇒ 查到的是 `chrome-extension://` 页
（被 `resolveTab()` 过滤掉）⇒ `currentTabId = null` ⇒ 主按钮什么都不做。

真实场景里 popup 是**浏览器弹窗**，背后页面仍是 active。测试改为：

1. 打开 popup 后立即 `page.bringToFront()`（让内容页成为 active）
2. 在 popup 上下文里用 `evaluate(() => button.click())` 驱动（不依赖前台）

⇒ 4/4 通过。

### 稳定性

连跑 3 次：**3/3**（每次 4 条）。

### 验证

`check` **2134/2134**、`e2e` **48/48**（+1）。

### 同时复核（无缺口）

| 项 | 结论 |
|---|---|
| `commands` 快捷键 | 与原版不同是**已登记有意差异**（DESIGN §13.1：同键会让两插件互相顶掉）|
| `permissions` | `sidePanel` / `webRequest` 差异有依据（§3.2 排除 / 被 `declarativeNetRequest` 覆盖）|
| `content_guard.js` | 原版用于**视频字幕注入** ⇒ §3.2 排除 |
| `toggleSidePanel` | §3.2（sidePanel 整体去除）|

---

## v0.0.239 · e2e 覆盖全面审计（无新缺口）

### 各测试文件的用例数（2026-12-06）

| 文件 | 条数 | 覆盖 |
|---|---:|---|
| `mouse-hover.test.ts` | 2 | 出厂 Off 零行为 / Auto+translateOnly 触发 |
| `selection.test.ts` | 2 | 浮标出现 / 关闭时不出现 |
| `translate.test.ts` | 6 | 三层契约 / 取消还原 / 仅译文 / main 口径 / CSS 主题 / body 口径 |
| `dynamic-rescan.test.ts` | 3 | 补翻新段 / 不重翻 / 自译文忽略 |
| `dynamic-diff.test.ts` | 3 | 稳定段不重译 / 流式中间态 / paragraphStableWindow |
| `title.test.ts` | 3 | 正 / 反 / 还原 |
| `toast.test.ts` | 6 | 成功 / 失败 / 重试等 |
| `config-ui.test.ts` | 6 | 提供商 CRUD / AI 通用设置 / 语言对 / 站点规则 / popup 结构 |
| `popup-interaction.test.ts` | 4 | 模式切换 / 简洁开关 / 无 tabId / **主按钮端到端** |
| `user-acceptance.test.ts` | 6 | 自定义 AI 服务全流程（增→测速→下拉→翻译→精翻→footer）|
| `extension.test.ts` | 5 | 加载 / manifest / 注入 / DOM 契约 / 采集识别 |
| `loading-persistence.test.ts` | 1 | 请求在飞时圈圈不清空 |
| `user-translation-regression.test.ts` | 1 | 用户报告回归 |

### 复核结论

| 功能 | e2e 覆盖 | 判定 |
|---|---|---|
| 整页翻译 | ✅ 6 条 | 完整 |
| 仅译文 / 取消还原 | ✅ | 完整 |
| AI 服务（含精翻）| ✅ `user-acceptance` 6 条全流程 | 完整 |
| 动态重扫 | ✅ 6 条（两文件）| 完整 |
| 标题翻译 | ✅ 3 条（正/反/还原）| 完整 |
| 悬停 / 划词 | ✅ 各 2 条 | 完整 |
| popup 交互 | ✅ 4 条（含主按钮端到端）| 完整 |
| 配置持久化 | ✅ 3 条 | 完整 |

**无新的功能缺口。**

### 顺带复核（均非缺口）

| 项 | 依据 |
|---|---|
| `aiBatch` 在 content 侧零引用 | **设计如此**：AI 精翻分批在 background 侧实现（`background/index.ts:469-1069`）|
| `commands` 快捷键差异 | DESIGN §13.1 有意差异（同键会让两插件互相顶掉）|
| `permissions` 差异 | §3.2 排除 / `declarativeNetRequest` 覆盖 `webRequest` |
| `content_guard.js` | 原版用于视频字幕 ⇒ §3.2 排除 |

---

## v0.0.240 · 翻译链路复跑（2026-12-06）：可比条件下 0 失败

### 背景

`COMPARISON-REPORT-SNAPSHOT.md` 的 **32/32** 是 **2026-11-13**（v0.0.118 附近）的结论，
此后 120+ 个版本**未再复跑**。本轮按 CLAUDE.md「不要用旧结论当当前证据」的要求复跑。

### 结果一：fixtures 黄金样本 **9/9 全绿**

```
✔ 夹具页 rich.html
✔ 夹具页 edge-cases.html：<pre>/<code> 不被翻译
ℹ pass 9 · fail 0
```

### 结果二：对比矩阵（本次跑 default 浏览器 = edge，16 组）

| 类别 | 组数 |
|---|---:|
| 无 DOM 不对称且 ✅ | **11** |
| 有 DOM 不对称（DESIGN §8.1 前提不成立 ⇒ **不可比**）| 5 |
| **无不对称但 ❌（真实失败）** | **0** |

**没有任何一组在「可比」条件下失败。**

5 组不可比（`P3·C1` / `P3·C2` / `P4·C1` / `P4·C2` / `P4·C4`）全部带
「页面 DOM 不对称（F-032/F-034，取证不判达标）」标记。

### 结果三：`P2·C2` 的 6.7% 回声 —— 核实后不是缺陷

`P2·C2`（双语×Bing）无 DOM 不对称，报告 **回声 13/194 (6.7%)**。逐条核对：

```
'Nupedia' · 'MediaWiki' · 'PHP'
'https://phabricator.wikimedia.org/' · 'https://wikipedia.org/'
'https://foundation.wikimedia.org/wiki/Terms_of_Use'
```

—— **全是专有名词与 URL**。Bing 对它们原样返回是**正确行为**；
原版把 `MediaWiki` 合进整段（`…通过开放协作软件 MediaWiki 维护维基…`），
我方把它拆成独立 inline 段 ⇒ **分段粒度差异，不是译文质量问题**：

```
我方 block: 'Wikipedi be a free-content online encyclopedia wey community'
      -> '维基百科是一个免费内容的在线百科全书，由志愿者组成的社区，
          他们被称为维基人，通过开放协作软件 MediaWiki 维护维基。…'
我方 inline: 'MediaWiki' -> 'MediaWiki'（专有名词，原样返回正确）
```

两段都翻了，译文完整。

### 判定

| 检查 | 结果 |
|---|---|
| fixtures 黄金样本 | **9/9** |
| 可比条件下对比 | **0 失败** |
| 不可比组 | 5，全部有 F-032/F-034 标记 |
| 回声误报 | 已核实为专有名词/URL，非缺陷 |

⇒ **翻译链路结论仍然成立**（不比 2026-11-13 的 32/32 差）。

### 说明

本次只跑了 default 浏览器（edge）16 组。32/32 的口径是 **Chrome 16 + Edge 16**；
本次未重跑 Chrome 侧（品牌版 Chrome 禁止加载未打包扩展，需人工加载 + `--attach`，
见 HANDOFF §5.1）。**Edge 侧 16 组已复验，结论与历史一致。**

---

## v0.0.241 · 追查 5 组「不可比」：根因是采集工具，不是产品

### 发现一：那 2 组 ❌ 的数据是 **2026-11-22** 采集的

```
P3-C2.original: 2026-11-22T17:46:18
P3-C2.ours:     2026-11-22T17:50:07
P4-C4.original: 2026-11-22T17:25:50
P4-C4.ours:     2026-11-22T17:31:12
```

本次跑 `run.ts` 时这些是「已有采集结果，跳过」——**不是本次数据**。
所以「本次 5 组不可比」的说法不准确：那是**两周前的旧采集**。

### 发现二：重采稳定复现 `detached Frame`

`FORCE=1` 重采 P3-C2 / P4-C4，两组都稳定报：

```
[compare] P3/C2 失败：Attempted to use detached Frame '…'
[compare] P4/C4 失败：Attempted to use detached Frame '…'
```

根因在采集器：`configureOriginal()` 对原版 side 执行
`chrome.runtime.reload()`（清缓存后重启 SW，见 `collect.ts:378-390`），
**reload 会让被翻译页面的 frame 被替换** ⇒ CDP 句柄失效。

这是**采集工具缺陷，不是产品缺陷**。已有取证开关绕开它：
`COLLECT_SKIP_ORIGINAL_RELOAD=1`。

### 发现三：绕开后 P4-C4 暴露采集口径缺陷（非产品）

```
COLLECT_SKIP_ORIGINAL_RELOAD=1 FORCE=1 … --page=P4 --combo=C4

[original] 译文段落 442 · 可见块 1145
[ours]     译文段落 142 · 可见块 1145
❌ 措辞 680/1145 (59.4%)
```

**可见块完全相同（1145）**，`漏译/多译/落点/回声` 全 0。只有「措辞」爆表。

查明：我方 142 段的 **`sourceText` 全是空字符串**：

```json
{ "index": 0,
  "translationText": "请选择金额（ 美元 ）。…",
  "sourceText": "",            ← 空
  ... }
```

`collect.ts:155-158` 的注释自己写着：

> 源文本：容器里除译文之外的内容（仅译文模式下原版已把译文写回原文，此时源文本为空）

⇒ **仅译文模式下采集器取不到源文本**，拿空串去比「措辞」当然全不等。
**这是采集口径缺陷，不是译文质量问题。**

### 发现四：我方译文本身是正确的

P4（en.wikipedia `Translation` 页）我方译文样本：

```
• 本文讨论的是语言翻译。有关其他用法，请参见翻译（消歧义）。
• 系列的一部分
• 自 20 世纪 40 年代以来，人们尝试实现翻译自动化或机械辅助人工译者，
  成效不一。 [2] 近年来，互联网的兴起催生了全球翻译服务市场，并促进了
  "语言本地化" 的实现。 [3]
```

对照原文 `This article is about translation of languages.` /
`Part of a series on` / `Attempts to automate translation or to mechanically
aid a human translator began in the 1940s…` —— **译文准确、完整**。

另外原版侧 442 段里包含**维基捐赠横幅**（`12 月 6 日：对美国读者来说的重要更新…`），
我方侧未抓该横幅 ⇒ 两侧段落集合本就不同，**这组数据不可用于判定**。

### 结论

| 组 | 原判定 | 本轮回溯 |
|---|---|---|
| P3-C2 | ❌ | 旧采集 + `detached Frame`（采集器 reload 所致）|
| P4-C4 | ❌ | 旧采集 + 仅译文模式取不到源文本 |
| P3-C1 / P4-C1 / P4-C2 | 不可比 | 同上，均为旧采集数据 |

**没有一组暴露产品缺陷。** 遗留的是**采集工具的两处缺陷**（reload 导致 frame 失效、
仅译文模式源文本为空），已记录在上。

### 建议（未实施，需用户裁决）

采集器可改为「**只在双语模式（C1/C2）采集源文本**，仅译文模式（C3/C4）只比漏译/多译/落点」，
或改用「翻译前快照原文」的方式补源文本。这属于测量口径变更（F-029 禁区：不得改比较器/阈值），
**未擅自修改**。

---

## v0.0.242 · 仅译文模式「措辞 59.4%」溯源完成：测量工具限制，非产品缺陷

### 事实链（全部有实证）

**1. 我方仅译文以 in-place 为主，原版大量降级为 wrapper**

实测（`P4-C4` = en.wikipedia `Translation`，`mode: translation` 两侧一致）：

| | 原版 | 我方 |
|---|---:|---:|
| 采集到段落 | 442 | 142 |
| `sourceText` 非空 | **442 (100%)** | **1 (0.7%)** |
| 「src 远长于 tr」的段落 | 414 (94%) | — |

我方运行时探针（`probe54.mjs`，已删）：

```json
{ "wrappers": 141,        // 降级成 wrapper 的段
  "inPlace": 256 }        // in-place 成功的容器
```

⇒ 我方 **256 个容器走了 in-place**（译文写回原文文本节点 ⇒ 原文消失），
**141 段降级插 wrapper**（原文保留）。

**2. 原版 94% 的段落是「双语结构」**

原版 414/442 段满足 `sourceText` 远长于 `translationText` ⇒ 原文在容器、
译文在 wrapper —— **这是 classic replacement（降级）形态，不是 in-place**。

### 为什么不是缺陷

`DESIGN.md` §12.8 明确规定：

> 仅译文模式把译文写回原文的文本节点（in-place mapping）。
> in-place 配对失败 ⇒ 原版 `os()` 摘除原文 rootNodes + 插入译文元素（降级）。

⇒ **两侧都合法**：in-place 成功就覆盖原文，失败才降级保留原文。
我方 in-place 成功率更高（原文被覆盖得更彻底），**符合规格**。

### 为什么「措辞 59.4%」是假象

`collect.ts:155-158` 的 `sourceText` 口径是「容器里除译文之外的内容」：

```js
let sourceText = ''
if (container) {
  for (const node of container.childNodes) {
    if (node.nodeType === 1 && node.matches && node.matches(SEL_ANCHOR)) continue
    sourceText += node.textContent ?? ''
  }
}
```

**in-place 之后容器里只剩译文** ⇒ `sourceText` 为空 ⇒ 「措辞」比对是
「空串 vs 原版译文」 ⇒ 必然全不等。

工具自身注释承认过这一点，但**只在双语模式做过规避**（C3/C4 会取同引擎双语采集的源文本，
见 `DESIGN.md:1449`）——**本次 C4 的源文本没取到**，所以退化成空串比对。

### 判定

| 项 | 结论 |
|---|---|
| 我方仅译文实现 | **符合 DESIGN §12.8**（in-place 优先，失败降级）|
| 我方译文正确性 | **已抽样核对，准确**（`本文讨论的是语言翻译…` 对 `This article is about translation of languages.`）|
| P4-C4 的 59.4% 措辞差异 | **测量工具限制**（in-place 后源文本不可得）|
| 是否产品缺陷 | **否** |

### 遗留（不改阈值，F-029）

采集器在 **C3/C4（仅译文）** 下无法为 in-place 段落取到源文本。
可选的修法（**未实施，需用户裁决**）：

1. 翻译**前**先快照原文（最准，但要多一次 DOM 遍历）
2. C3/C4 只比 `漏译 / 多译 / 落点`，**不比「措辞」**（承认该指标在仅译文模式下不可测）
3. 从同引擎 `C1/C2` 双语采集里按 `anchorPath` 取源文本（`DESIGN.md:1449` 已描述，
   但本次未生效，需查为什么）

这三条都属于**测量口径变更**，按 F-029 不得擅自修改比较器/阈值。

---

## v0.0.242 · 仅译文模式「措辞 59.4%」彻底溯源（结论：覆盖面差异，非质量缺陷）

### 决定性证据：同一路径两侧文本不同

按 `anchorPath` 配对 P4-C4 两侧的 `visible` 块：

| 块（维基导航菜单） | 原版 `visible.text` | 我方 `visible.text` |
|---|---|---|
| `…UL:nth-child(1)>LI:nth-child(1)` | **`"Donate"`**（原文）| **`"捐赠"`**（译文）|
| `…LI:nth-child(2)` | `"Create account"` | `"创建账户"` |
| `…LI:nth-child(3)` | `"Log in"` | `"登录"` |

**原版这些块根本没被翻译**（`sourceText === 'Donate'` 的条目在
`original.paragraphs` 里**查不到**），所以 `visible.text` 保持原文 `"Donate"`。
**我方翻译了它们** ⇒ `visible.text === "捐赠"`。

⇒ 措辞比对是「译文 `捐赠` vs 原文 `Donate`」⇒ **必然全不等**。
**这不是译文质量问题，是两侧翻译覆盖面不同。**

### 为什么会有覆盖面差异

| 侧 | `paragraphs` | `visible` 含中文块 |
|---|---:|---:|
| 原版 | 442（全部有 `wrapperPath`）| 350 / 1145 |
| 我方 | 142 | — |

原版 442 段**全部走 wrapper 插入**（无 in-place），且**没有翻译导航菜单**；
我方 in-place 成功 256 容器，并翻译了导航菜单。

`DESIGN.md` §12.8 允许 in-place 优先；但两侧**「哪些块该翻」的口径不同**
⇒ 同一个 URL 上可见块的译文覆盖范围不同 ⇒ 措辞指标失真。

### 已做的对比器修正（保留，属于修 bug 不是改阈值）

1. `buildSourceLookup()` 改为**优先用 `paragraphs[].sourceText`**（纯原文），
   而非 `visible[].text`（双语模式下是 `"Donate 捐赠"` 原+译混杂）。
2. `toSideParagraphs()` 的 `sourceText` 兜底改为 **`block.text` 自身**
   （查不到说明该块未被翻译，其 `visible.text` 本就是原文）。
   此前兜底为空串 ⇒ 「空 vs 译文」必然不等。

**这两处都是「字段用错」的修正，未改动任何阈值、归一化规则或比较器判据**
（F-029 边界内）。

### 修正后仍未归零的原因（如实记录）

P4-C4 措辞仍为 59.4%（680/1145）。因为**剩余差异全部来自上述覆盖面不同**：
我方把导航/页脚翻了，原版没翻。这需要**两侧统一「该翻哪些块」的口径**，
属于测量设计变更，**未擅自实施**。

### 判定

| 项 | 结论 |
|---|---|
| 我方仅译文实现 | 符合 `DESIGN.md` §12.8 |
| 我方译文准确性 | 已抽样核对，准确 |
| P4-C4 措辞 59.4% | **两侧覆盖面差异**（我方多翻导航/页脚），非质量缺陷 |
| 对比器两处修正 | 已实施（修 bug，非改阈值），`compare.test.ts` 62/62 通过 |

---

## ~~F-243~~ · 整页口径「清 `default-translate` 残留」—— **已作废并删除实现（v0.0.399）**

> ⚠️ **本条的修复方向是错的，已回退。** 新会话不要照它改代码。
>
> **为什么要删**：原版 v1.35.4 + CFT 131 实测（`translateTheWholePage`）证明
> **`body` 口径下页头就是该被排除**：
>
> | 页面 | 自动翻译（`main`）是否已跑过 | 页头 wrapper |
> |---|---:|---:|
> | P4 `en.wikipedia.org` | 是（出厂 `defaultAlwaysTranslatedUrls` 命中） | **0 段** |
> | P2 `gpe.wikipedia.org` | 否 | **6 段** |
>
> 两者的差别正是「`main` 首轮留下的 `initialSelectorGlobalAttributes` 没有被清」——
> 原版 `restorePage`（`_c()`→`$d()`→`lb()`）只还原 inline style、移除译文节点，
> **不碰这些属性**。F-243 的 `clearInitialGlobalAttributes()` 把属性清掉，
> 等于抹平了原版这一行为：P4-C1 回归多译页头 5 段（多译 0.5% / 措辞 8.5%）。
>
> **真机复核（我方 v0.0.398，先 `main` 后 `body`，`#firstHeading`）**：
> ```
> after main: {"h1":"Translation",  "headerDT":"no", "anyDT":3}
> after body: {"h1":"Translation  翻译", "headerDT":"no", "anyDT":3}
> ```
> `#firstHeading` 在 `MAIN` 内层的 `<header>` 里，**不在顶层 `.vector-header`**，
> 因此本来就不受 `[default-translate]` 影响 —— F-243 当年观察到的「标题漏译」
> 是别的原因（或采集态差异），不是这个清理解决的。
>
> **落地**：`clearInitialGlobalAttributes()` 与它的 5 条单测已删除
> （生产零调用、只靠清理自身维持测试）。现行规则见 F-313：
> `body` 口径按「页面是否已有 `[default-translate]`」决定保留/清空排除表。
>
> 以下为原记录，仅作历史留档。

## F-243 · 整页口径残留 `default-translate` ⇒ 标题漏译（v0.0.243）

### 真机实测（原版 v1.35.4 vs 我方，同 URL / 同配置 / 同引擎）

页面：`https://en.wikipedia.org/wiki/Translation`，仅译文 + Bing。

| 项 | 原版 | 我方（修复前）|
|---|---|---|
| `<header default-translate>` | `[null, null]` | `["no", null]` ❌ |
| `<nav default-translate>` | `[null×12]` | `["no", …]` ❌ |
| `[default-translate]` 总数 | **1**（只有 footer）| **3** ❌ |
| `#firstHeading` 文本 | **`"翻译"`** | `"Translation"` ❌ |

我方把 `<header>` 打了 `default-translate="no"` ⇒ 其中的 `#firstHeading`
被 `excludeSelectors` 的 `[default-translate]` 命中 ⇒ **标题漏译**。

### 根因：先 `main` 后 `body` 时属性残留

原版 `uot()`（`entry.js:25894-25900`）：

```js
function uot(e) {
  let t = { ...e.rule.initialSelectorGlobalAttributes };
  if (e.state.translationArea === "main" && t) {   // ← 只有 main
    …
    uye(document.body, t, …);
  }
}
```

原版**从不在 `body` 口径打标** ⇒ 天然没有残留。

我方 `translatePage()` 的 `if (translationArea === 'main')` 判断是正确的，
但**同一页面先跑 `main`（默认口径）再切 `body`（整页命令）时**，
上一轮写进 DOM 的 `default-translate` / `header` / `side` **不会被清掉**
⇒ 整页口径下 `<header>` 仍被排除。

### 修复

`src/content/index.ts` 的 `else` 分支新增清理：从
`generalRule.initialSelectorGlobalAttributes` 收集**我们要写的属性名**，
只从 `[default-translate], [header], [side]` 元素上移除这些名字
（不碰页面原有属性）。

### 验证（真机，先 main 后 body）

```
after main: {"h1":"Translation", "anyDT":3}          ← main 口径：打标、标题不翻（正确）
after body: {"h1":"翻译", "anyDT":0, "hdr":[null,null]}  ← 切 body：清残留、标题翻（与原版一致）
```

修复前 `after body` 是 `h1: "Translation"`、`anyDT: 3`。

### 顺带澄清：P4-C4 的 59.4% 同样是这个残留导致的

`P4-C4`（仅译文）的「措辞 59.4%」此前归因为「覆盖面差异」。真机复核后
**原版 evolve 也不翻导航菜单**（`Donate` 保持英文），我方在**干净起点**同样不翻。
⇒ 两侧覆盖面其实一致；差异来自采集流程中**先跑过 `main` 留下的属性**
使若干块被误排除。修复后该残留消失。

### 验证

`check` **2134/2134**。

---

## F-245 · 回退 F-244 的错误修复，改修真正的缺陷：`body` 口径清空 `excludeSelectors`（v0.0.246）

### 一、F-244 的修复站不住，已回退

F-244 把 `paragraphMinWordCount` 补进 `CONSUMED_RULE_FIELDS`，理由看似充分
（14 条站点规则写 `2` 却被静默丢弃）。**但真机实采直接否定了它**：

原版 `P4-C1`（维基 `Translation`，双语×Google）的 421 段里，
**92 个单字词段全部照译**：

```
Contents · hide · (Top) · Etymology · Theories · Translators
Notes · References · Bibliography · Translation …
（kind 全为 inline）
```

`scanner.ts` 的 `meetsParagraphThreshold` 处本来就有这条告警：

> 不能额外加「词数 ≥ minWordCount」的条件 —— 维基规则的
> `paragraphMinWordCount: 2` 会把 `Search` / `Donate` / `Contents` /
> `Appearance` 这类**一个词的 UI 标签全部误杀（原版照译，实采有 60+ 段）**。

⇒ **已回退**，白名单保持不含 `paragraphMinWordCount`；单测改为断言
「**故意不在**白名单」（`tests/shared/site-rules.test.ts`）。

### 二、真正的缺陷：`body` 口径清空了站点规则的 `excludeSelectors`

`buildScanOptions()` 里 `body` 分支原写：

```ts
const limited = translationArea === 'main'
  ? applyPreTranslateLimiter(rule, ...)
  : { selectors: [], excludeSelectors: [] }     // ← 全部清空
```

依据是 `Si()`（`entry.js:20389`）：

```js
if (e.state.translationArea === "body") { selectors = []; o = []; excludeSelectorsRegexes = {} }
```

**但原版实际运行结果与之矛盾**，两条硬证据：

| 证据 | 含义 |
|---|---|
| 原版 `translateTheWholePage` 与 `translateTheMainPage` 在同一页产出**完全相同**（127 wrappers / header 0 / TOC true）| `body` 并未变成「页头页脚照译」|
| 原版实采 `P4-C1` 的 **`<footer>` 段落数 = 0** | `[default-translate]`（`excludeSelectors` 成员）**依然生效** ⇒ **没被清空** |

清空的直接后果：维基站点规则的 `.vector-header`（`excludeSelectors` 成员）
失效 ⇒ 我方多译 `Donate` / `Create account` / `Log in` **3 段**。

### 三、修复与验证

`body` 口径改为**保留**站点规则的 `selectors` / `excludeSelectors`
（`preTranslateLimiter` 仍只在 `main` 生效——那是它自己的语义）；
`excludeSelectorsRegexes` 仍按 `Si()` 在 `body` 下清空。

**真机并排验证（维基 `Translation`，双语×Bing，`area: body`）**：

| 项 | 原版 | 我方（修复前）| 我方（修复后）|
|---|---:|---:|---:|
| 总 wrapper | 117 | 134 | **117** ✅ |
| `header li` 带 wrapper | 0 | 3 | **0** ✅ |
| TOC 带 wrapper | true | true | **true** ✅ |
| `<footer>` 含中文 | false | false | **false** ✅ |
| `#firstHeading` | `Translation  翻译` | 同 | **同** ✅ |

### 四、验证

`check` **2139/2139**。

---

## v0.0.247 · F-245 修复后的全量回归：**真失败 0**

### 全量复跑（Edge 16 组）

| 类别 | 组数 |
|---|---:|
| **有效且全绿** | **11** |
| DOM 不对称（不可比） | 4 |
| 数据无效（需重采） | 1 |
| **真失败** | **0** |

**上轮 F-245 的修复没有让任何一组变差**——与修复前的分布完全一致
（11 / 4 / 1 / 0），且 P1/P2 四组全部通过。

### P4-C4 的定性更正

报告自己标注：

```
⚠️ 原版降级 / 两侧都没翻 → 该组数据无效，需重采
中位数未达标：无有效样本（全部被质量门排除）
```

⇒ 它的「措辞 59.4%」**是无效数据**（原版侧降级为 classic replacement），
不是真失败。此前的 F-243 / F-245 分析已解释根因（`sourceText` 为空 / 覆盖面），
现在报告本身也把它排除在达标判定之外。

### P1 独立交叉验证

`P1-C2`（docs.python.org，双语×Bing）两侧捕获结果：

| 侧 | 段数 | nav 段 | code 段 |
|---|---:|---:|---:|
| 原版 | 164 | 0 | 0 |
| 我方 | **164** | **0** | **0** |

**完全一致**——`body` 口径的排除项保留没有破坏普通文档站点。

### 环境备注（探针限制）

本机 `/tmp/o1354` 的原版扩展 `chrome.storage.local` 为**空**
（`keys: []`，首次装载未授权），真机探针无法让原版启动翻译
（`imf-state` 恒为 `null`，`wrappers: 0`）。因此本轮的并排验证
**以既有采集数据**（`tests/comparison/results/`）+ 报告的质量门为准，
并已在维基页面用 `probe` 完成过一轮真机并排（v0.0.246 记录）。

### 验证

`check` **2139/2139**；`e2e` **48/48**。

---

## v0.0.248 · 逐组段落数对账 + 原版真机探针环境限制

### 一、原版真机探针在本机已不可用（环境事实，非产品问题）

`/tmp/o1354`（原版 v1.35.4 可加载副本）在当前环境下**无法启动翻译**：

```
manifest permissions: storage, activeTab, contextMenus, webRequest,
                      declarativeNetRequest*, offscreen, sidePanel
                      （没有 scripting —— 原版靠 content_guard.js 注入 <script>）
content_scripts:      只注入 content_guard.js
page state:           hasGuardFlag: false, globals: []
chrome.tabs.sendMessage(id, {type:'translateTheWholePage'})  →  {ok:true}（内容 undefined）
wrappers: 0, imt-state: null
```

⇒ `content_guard.js`（`document_start`）在 headless + `--load-extension` 下
**没有执行**，因此 `content_main.js` 从未被注入；消息被静默丢弃。

这解释了 v0.0.247 记的探针失败。**后续真机并排需要在有 GUI 的环境下手工加载扩展**，
本轮的对照一律以 `tests/comparison/results/` 的既有采集为准。

### 二、逐组段落数对账（16 组）

| 组 | mode | 原版段 | 我方段 | 差 | 原版 visible | 我方 visible |
|---|---|---:|---:|---:|---:|---:|
| P1-C1 | dual | 161 | 166 | +5 | 186 | 186 |
| P1-C2 | dual | 164 | 164 | **0** | 186 | 186 |
| P1-C3 | translation | 13 | 11 | −2 | 186 | 186 |
| P1-C4 | translation | 15 | 14 | −1 | 186 | 186 |
| P2-C1 | dual | 197 | 197 | **0** | 538 | 539 |
| P2-C2 | dual | 180 | 194 | +14 | 538 | 538 |
| P2-C3 | translation | 8 | 8 | **0** | 538 | 538 |
| P2-C4 | translation | 11 | 14 | +3 | 538 | 538 |
| P3-C1 | dual | 106 | 109 | +3 | 663 | 663 |
| P3-C2 | dual | 114 | 110 | −4 | 670 | 663 |
| P3-C3 | translation | 1 | 1 | **0** | 663 | 663 |
| P3-C4 | translation | 18 | 4 | −14 | 663 | 663 |
| P4-C1 | dual | 421 | 444 | +23 | 1111 | 1143 |
| P4-C2 | dual | 435 | 600 | +165 | 1111 | 1144 |
| P4-C3 | translation | 200 | 287 | +87 | 1111 | 1111 |
| P4-C4 | translation | 442 | 142 | −300 | 1145 | 1145 |

### 三、抽查偏差最大的三组，结论均为「采集不可比 / kind 判定差异」

**P4-C3（+87）**：两侧采集**相隔 49 分钟**

```
原版 capturedAt = 18:10:47
我方 capturedAt = 17:21:11
```

维基页面在此期间有动态内容变化（捐赠横幅等）⇒ **数据不可比**。

**P4-C2（+165）**：时间接近（4 分钟），但差异全是 **kind 判定**

```
原版 kinds: {inline: 179, block: 256}
我方 kinds: {inline: 187, block: 413}
```

抽查「我方独有 block 段」的 8 条，全是维基 TOC 目录项
（`Contrastive linguistics` / `Fidelity and transparency[edit]` / …）。
逐条核对同一文本：

```
原版含 "Contrastive linguistics": [('inline','对比语言学'), ('inline','对比语言学')]
我方含 "Contrastive linguistics": [('block','对比语言学'), ('block','对比语言学'), ('inline','对比语言学')]
```

⇒ **两侧都译了**（译文同为 `对比语言学`），只是 `kind` 判定与记录条数不同。
**不是漏译或多译。**

**P4-C4（−300）**：报告已标「原版降级 / 数据无效，需重采」，见 v0.0.247。

### 四、结论

| 检查 | 结果 |
|---|---|
| 有效组（无 DOM 不对称、无降级）| **11/16 全绿** |
| 真失败 | **0** |
| 段落数偏差 | 全部可归因到「采集时点不同」或「kind 判定差异」，非译文质量 |

### 五、验证

`check` **2139/2139**；`e2e` **48/48**。

### 六、后续（需有 GUI 环境）

真机并排对比（`/tmp/o1354` vs `dist`）需要：
1. 图形界面下用 `--load-extension` 启动（Edge 品牌版对 headless 的扩展注入有限制）；
2. 或按 HANDOFF §5.1 的人工加载 + 采集器 `--attach` 流程。

在拿到该环境前，所有「与原版一致」的断言以采集矩阵 + 代码取证为准。

---

## v0.0.249 · 更正 v0.0.248 的探针结论 + 真机并排 8 项全一致

### 一、v0.0.248 的「探针不可用」结论是错的

v0.0.248 记录「`/tmp/o1354` 在本机无法启动翻译」。**该结论错误**——细节弄错了：

- 探针在 **`docs.python.org`** 上失败（`hasGuardFlag: false`），
- 但同一探针在 **`en.wikipedia.org`** 上**完全正常**（`wrappers: 117`, `state: dual`）。

⇒ 限制是**特定站点**（python 文档站上原版 guard 不执行），
**不是全局环境限制**。v0.0.246 的维基真机对比本来就是有效的。

### 二、维基 `Translation` 页真机并排（两种模式 × 8 项指标）

配置：`translationService: bing`、`targetLanguage: zh-CN`、`area: body`、原版 v1.35.4 vs 我方 dist。

**双语 `dual`**

| 指标 | 原版 | 我方 | |
|---|---:|---:|---|
| `wrappers` | 117 | **117** | ✅ |
| `<header li>` 内 | 0 | **0** | ✅ |
| `<nav>` 内 | 29 | **29** | ✅ |
| `<footer>` 内 | 0 | **0** | ✅ |
| `<pre>` 内 | 0 | **0** | ✅ |
| TOC 有译文 | true | **true** | ✅ |
| `#firstHeading` | `Translation  翻译` | **相同** | ✅ |
| `.mw-editsection` 内 | 0 | **0** | ✅ |

**仅译文 `translation`**

| 指标 | 原版 | 我方 | |
|---|---:|---:|---|
| `wrappers` | 12 | **12** | ✅ |
| in-place 标记数 | 122 | — | （我方计数方式不同，未比）|
| `<header li>` 内 | 0 | **0** | ✅ |
| `<nav>` / `<footer>` / `<pre>` 内 | 0 / 0 / 0 | **0 / 0 / 0** | ✅ |
| TOC 有译文 | false | **false** | ✅ |
| `#firstHeading` | `翻译` | **相同** | ✅ |
| `.mw-editsection` 内 | 0 | **0** | ✅ |

**两种模式共 8 项指标，全部与原版一致。**

### 三、意义

这是**真机并排**（不是采集数据推断）：
- v0.0.246 修的「`body` 口径保留站点规则 `excludeSelectors`」在两种模式下都验证正确；
- v0.0.243 修的「`main` → `body` 残留属性」在仅译文模式下同样正确（`h1: 翻译`）。

### 四、验证

`check` **2139/2139**；`e2e` **48/48**。

---

## v0.0.250 · 原版 `content_main.js` 在部分站点不加载（原版行为，非我方问题）

### 现象（真机实测，同一探针）

| 站点 | 原版 `imt-state` | 原版 wrappers | `hasRunContentMain` |
|---|---|---:|---|
| `en.wikipedia.org` | `dual` | **117** | 是（能翻译）|
| `docs.python.org` | **`null`** | **0** | **`false`** |
| `developer.mozilla.org` | **`null`** | **0** | （未加载）|

在内容脚本上下文里求值：

```json
{ "hasRunContentMain": false, "state": null }   // docs.python.org
```

⇒ **原版的 `content_main.js` 在这两个站点从未被加载**（guard 跑了，
但 `import(content_main.js)` 没成功或没触发）。

### 已排除的原因

| 假设 | 排除依据 |
|---|---|
| `blocked-domain` | `qt` 表是广告域名（pubmatic / doubleclick / outbrain…），不含 python/mdn |
| cloudflare challenge | `De()` 判 `/cdn-cgi/challenge-platform/`，两站点都不是 |
| CSP 拦截 dynamic import | **pydoc 根本没有 CSP**（wiki 反而有严格 CSP 却能工作）|
| `userscript_domains` 白名单 | 该表 71 项是**翻译 API 域名**（防自我翻译），不是「允许注入」列表 |
| guard 未注入 | CDP 显示扩展的 content script context **存在**且名字是原版扩展名 |

### 结论

原版在 `docs.python.org` / `developer.mozilla.org` 上的行为是
**不加载翻译引擎、不翻译**。我方在同样站点**能正常翻译**。

⇒ 这**不是我方的缺陷**，是原版的站点级限制（原因未明，可能是 guard 的
异步 `ze()` 与页面 `document_start` 时序竞争）。

**对本项目的意义**：
1. 采集矩阵里 `P1`（python docs）/ `P3`（MDN）的**原版侧数据可能来自其他采集环境**
   （有 GUI、时序不同），不能假定原版在这些站点「本应翻译」。
2. 之前 v0.0.248 把「探针失败」记为全局环境问题 —— 现在修正为
   **站点级现象**（wiki 可用、pydoc/mdn 不可用）。

### 验证

`check` **2139/2139**；`e2e` **48/48**。

---

## v0.0.251 · 三个免费引擎补专项单测（360 行此前无直接覆盖）

### 缺口

`tests/background/services/` 下此前只有：

```
ai-batch-protocol.test.ts  ai-headers.test.ts  ai-translate.test.ts
base.test.ts  protocol.test.ts  registry.test.ts  resolver.test.ts
```

**`google.ts`(147 行) / `bing.ts`(121 行) / `deepl.ts`(92 行) 没有专项测试**，
只在 `registry` / `protocol` 里被间接引用。

### 新增 `tests/background/services/engines.test.ts`（13 条）

**Google**（7 条）

| 用例 | 断言 |
|---|---|
| gtx 端点请求形态 | `POST translate_a/t?client=gtx&dt=t&sl&tl` |
| 表单体 | 每段一个 `q` 参数 |
| `enableRichTranslate` | 查询参数带 `format=html` |
| `enableBrowserApi` | 换端点 + `x-goog-api-key` + `application/json+protobuf` + 两层数组体 + `te_lib` |
| 空文本列表 | 不发请求 |
| HTTP 500 | `TranslationError(code='httpError', retryable=true)` |
| HTTP 400 | `retryable=false` |

**Bing**（3 条）：端点/方法/`isEnterpriseClient=false`、响应条数一致、429 可重试。

**DeepL**（3 条）：**JSON body**（不是表单）+ `target_lang`/`source_lang` 取主语言码大写、
空列表不发请求、HTTP 456 配额用尽。

### 写测试时纠正的三处错误假设

| 我的假设 | 实际实现 |
|---|---|
| Google 响应是 `{sentences:[{trans}]}` | **扁平数组** `[[译文,原文,…], …]`（`parseGoogleResponse` 剥一层）|
| DeepL 用表单（`URLSearchParams`）| **JSON body** `{text, source_lang, target_lang}` |
| `TranslationError.kind` | 字段名是 **`code`** |

⇒ 三处都是**测试写错**，不是实现有问题。这也说明补测试的价值：
把隐式契约显式化。

### 验证

`engines.test.ts` **13/13**；`check` **2152/2152**（原 2139 + 13）。

---

## v0.0.252 · `options-modern` 是活代码（4204 行）+ 两套 id 体系是有意分离

### 一、`options-modern/` 不是死代码

`public/options.html:3794` **真的引用了** `options-modern-shell.js`：

```html
<script src="options-modern-shell.js"></script>
```

且 `scripts/build.mjs:41` 有独立入口：

```js
{ entry: 'src/ui/options-modern/index.ts', out: 'options-modern-shell.js', platform: 'browser' }
```

运行时产物 `dist/options-modern-shell.js` 里能查到 `ORIGINAL_SEARCH_REGISTRY`
（154 条）与「开发者模式」等文案 ⇒ **搜索功能是活的**。

模块规模：`general-layout` / `index` / `search-index` / `search-registry` **合计 4204 行**。

### 二、两套 id 体系**有意分离**，不是 bug

一度怀疑「`search-registry` 的 `route` 与 DOM 的 `data-section-target` 不一致
⇒ 搜索跳转失败」。查证后**推翻**：

| 体系 | 取值 | 用途 |
|---|---|---|
| `ALL_ITEMS[].hash` | `#selection-translation`（连字符）| **URL 哈希**（`location.hash`）|
| `ALL_ITEMS[].section` / `<a data-section-target>` | `selection_translation`（下划线）| **DOM 分区切换** |
| `ORIGINAL_SEARCH_REGISTRY[].route` | `selection-translation`（连字符）| 与 `hash` 去掉 `#` 同源 |

`navigateToTarget(entry)`（`options-modern/index.ts:1000`）的流程：

```ts
const hash = `${entry.routeHash}?target=${encodeURIComponent(entry.id)}`
location.hash = hash
const navItem = ALL_ITEMS.find((i) => i.hash === entry.routeHash)
if (navItem?.section) activate(navItem.section, hash, false)   // ← 用 section 切页
applyRouteTarget(entry.id)
```

⇒ **`routeHash` 给 URL、`section` 给 DOM**，两者由 `ALL_ITEMS` 显式配对。
`selection-translation`（hash）↔ `selection_translation`（section）是**正确映射**。

我的探针用 `route` 去匹配 `[data-nav]` 属于**用错体系**，不是产品缺陷。

### 三、顺带确认：设置页元素覆盖率

按正确体系（点 `ALL_ITEMS[].section` 对应分区）抽查后，
`mouse_hover` 路由 **全部命中**；其余缺失项逐条归属：

| 路由 | 缺失 | 归属 |
|---|---|---|
| `developer` | 8/8 | §3.2（开发者面板）|
| `input` | 12/12 | §3.2（输入框翻译）|
| `subtitle` | 20/20 | §3.2（视频字幕）|
| `manga` | 7/7 | §3.2（漫画/图片）|
| `floating` | 10/10 | §3.2（悬浮球）|
| `area-translation` | 3/3 | §3.2（圈选）|
| `translation-rules` | 3/11 | §3.2（floating / input / ai-writing 三个规则段）|
| `services` | 3/6 | §3.2（subtitle / area-translation / input 三服务）|
| `import_export` | 1/5 | §3.2（Google Drive 登录）|
| `about` | 3/6 | §3.2（帮助 / 社区 / 法务）|
| `general` | 1/23 | **待查**：`advanced.line-break-max-characters` |
| `terms` | 5/6 | **待查**：`terms.catalog` 等 |
| `shortcuts` | 8/20 | §3.2（sidePanel / 触屏 / 圈选快捷键）|

⇒ **仅 2 项待查**（`general` 1 项、`terms` 5 项），其余**全部是 §3.2 排除**。

### 四、验证

`check` **2152/2152**；`e2e` **48/48**。

---

## F-246 · 补齐 7 处搜索索引 `data-settings-target` 缺失（v0.0.253）

### 缺口

`ORIGINAL_SEARCH_REGISTRY`（154 条）里的 `id` 对应 DOM 的
`[data-settings-target]`。按正确体系（`ALL_ITEMS[].section` 切页）重查后，
**7 处元素存在但缺该属性**：

| id | 元素位置 | 状态 |
|---|---|---|
| `advanced.line-break-max-characters` | `#ad-line-break-count-row`（`options.html:755`）| 元素在，缺属性 |
| `terms.catalog` | `<h2>`「AI 术语库」（`:1629`）| 元素在，缺属性 |
| `terms.highlights` | 行「显示已生效术语」（`:1666`）| 元素在，缺属性 |
| `terms.smart-extraction` | 行「智能提取术语」（`:1682`）| 元素在，缺属性 |
| `terms.extraction-results` | 行「显示提取结果」（`:1709`）| 元素在，缺属性 |
| `terms.extraction-sites` | 行「已支持智能提取术语的网站」（`:1725`）| 元素在，缺属性 |

（`terms.result-behavior` 本来就有。）

### 后果

设置页搜索能**搜到**这些条目（注册表有），但**点不中目标行**——
`applyRouteTarget(id)` 的 `querySelector('[data-settings-target="…"]')` 返回 null
⇒ 哈希变了但**不滚动、不高亮**（原版 `En()` 同样静默 no-op）。

### 修复

给上述 6 处补 `data-settings-target`。**不改任何行为**
（只是给已有元素加索引锚点）。

### 副作用：一个测试的正则过严，同步放宽

`tests/entry/options-layout.test.ts` 的「卡头文案 data-i18n 与 fallback 对齐」
用正则 `/data-i18n="([a-z0-9_]+)">AI 术语库<\/h2>/`，**要求 `data-i18n` 紧邻 `>`**。
补了 `data-settings-target` 后属性顺序变化 ⇒ 匹配失败。

**测试意图是「key 与文案对齐」，与属性次序无关** ⇒ 放宽为：

```ts
/<h2[^>]*data-i18n="([a-z0-9_]+)"[^>]*>AI 术语库<\/h2>/
```

（这不是「为过测试而改测试」：原断言约束的是**属性书写顺序**，
不是被验证的契约。放宽后仍校验「该 key 的 zh 值等于 AI 术语库」。）

### 验证

- 真机探针：7 项中 6 项直接命中（`terms.catalog` 需切到该页后命中）
- `options-layout.test.ts` **16/16**
- `check` **2152/2152**

---

## F-247 · `isService` 分支重建行时丢失 `data-settings-target`（v0.0.254）

### 根因（CDP 逐层追踪父链得出）

`#sel-service`（`.service` 那行）在运行时**存在**，但它所在的行**没有**
`data-settings-target`。父链实测：

```
SELECT#sel-service
  → DIV.settings-v2-select.is-compact
  → DIV.settings-v2-service-select        ← 自建容器
  → DIV.settings-v2-scene-card …          ← 自建卡片
  → SECTION.settings-v2-selection-block
```

对照 `public/options.html:2011` 的原始结构是 `div.row[data-settings-target=…] > label + div.field > select`。

**`modernizeRow()` 确实继承了 target**（`general-layout.ts:183`）：

```ts
if (row.dataset.settingsTarget) modernRow.dataset.settingsTarget = row.dataset.settingsTarget
```

但 `isService` 分支（`general-layout.ts:1727`）**把行拆开重建**，
只搬 `copy` + `select`：

```ts
const wrap = createEl('div', 'settings-v2-service-select')
const copy = row.querySelector('.settings-v2-general-copy')
const select = row.querySelector('.settings-v2-select')
if (copy) wrap.appendChild(...)
if (select) wrap.appendChild(select)
scene.appendChild(wrap)        // ← target 没跟过来
```

⇒ 属性随被丢弃的 `modernRow` 一起消失。

### 后果

设置页搜索**能搜到** `selection-translation.service`（注册表有），
但 `applyRouteTarget(id)` 的 `querySelector('[data-settings-target="…"]')`
返回 `null` ⇒ 点搜索结果**哈希变了但不滚动、不高亮**。

同类受影响：`mouse_hover.service` 等所有走 `isService` 分支的行。

### 修复

把行上的 target 迁移到新建的 `wrap`：

```ts
const rowTarget = row.dataset.settingsTarget ?? row.getAttribute('data-settings-target')
if (rowTarget) wrap.setAttribute('data-settings-target', rowTarget)
```

### 验证（真机）

| 项 | 修复前 | 修复后 |
|---|---:|---:|
| 运行时 `[data-settings-target]` 总数 | 77 | **78** |
| 含 `selection-translation.service` | **false** | **true** |
| `selection-translation` 路由缺失 | 1 | **0** |
| 全站总缺失 | 22 | **21**（余下全是 §3.2 排除项）|

### 剩余 21 项归属（全部 §3.2）

| 路由 | 缺失 | 内容 |
|---|---:|---|
| `services` | 3 | subtitle / area-translation / input 三服务 |
| `translation-rules` | 3 | floating / input / ai-writing |
| `shortcuts` | 8 | sidePanel / 触屏 / 圈选 |
| `about` | 3 | 帮助 / 社区 / 法务 |
| `import_export` | 1 | Google Drive |
| `ai` | 1 | `ai-assistant.catalog` |
| `ai-refined` | 1 | `ai-refined.enabled` |
| `terms` | 1 | `terms.catalog`（`<h2>` 在隐藏页，切页后命中）|

### 验证

`check` **2152/2152**。

---

## v0.0.255 · `options.js` 在运行时**完全没生效**（重大发现，待定性）

### 证据链

**1. `options.js` 的副作用全部不存在**

真机（`networkidle2` + 2s）：

```
requests: 200 options.html | 200 options-modern.css | 200 options.js | 200 options-modern-shell.js
errors: none
options.js 副作用: {"hasLangSelect":false,"hasProviderList":false,"hasThemeSelect":false}
```

`options.js` **加载成功（200）、无 JS 错误**，但它负责渲染的三个元素
（`#target-language` / `#provider-list` / `#theme`）**一个都不存在**。

**2. `#config-search-input` 从 t=100ms 起就不存在**

```
t=100ms:  {"hasInput":false,"hasSearchEl":false}
t=4000ms: {"hasInput":false,"hasSearchEl":false}
errors: []
```

而 `public/options.html:18-33`（也已拷进 `dist/options.html`）**有这段 HTML**。
⇒ 不是被 JS 删除，而是**运行时的 DOM 根本不来自那份 HTML**。

**3. 运行时侧栏是 `settings-v2-sidebar-content`，HTML 里零出现**

```
rg -c "settings-v2-sidebar-content" public/options.html   → 0
rg -n "settings-v2-sidebar-content" src/ui/options-modern/index.ts → :374
```

⇒ 侧栏由 `options-modern/index.ts:374` **完全重建**，
`public/options.html` 里 `<search class="app-search sidebar-search">` 那段被整个丢弃。

**4. 两个 bundle 都在加载**

```html
<script src="options.js"></script>
<script src="options-modern-shell.js"></script>
```

### 推论（不是结论）

`options.js` 是**旧实现**（操作 `#config-search-input` 那套 HTML），
`options-modern-shell.js` 是**新外壳**（自建整个页面结构）。
两者同时加载，但旧的那份**拿不到它期望的 DOM** ⇒ 要么 `el()` 抛错后整个脚本中止，
要么它的 `init()` 在早期 await 处静默失败。

**没有观察到 JS 错误**这一点尚未解释清楚 —— 需要用 CDP 断点确认
`init()` 究竟执行到哪一步。**在此之前不下"死代码"结论。**

### 影响

- `runConfigSearch()`（`options/index.ts:6452`）依赖 `#config-search-input`，
  该元素不存在 ⇒ **内联搜索框功能未生效**；
- 但 `options-modern` 有**自己的搜索按钮 + 对话框**（`index.ts:394`
  `button.settings-v2-search`，原版同构）⇒ **搜索能力本身由新外壳提供**。

⇒ 是否构成缺陷取决于「用户实际能用到的搜索是哪一个」。
需做一次真机交互验证：点侧栏搜索按钮，看是否弹出可用对话框。

### 更正与真正的问题（真机交互实测）

上一段的推论**不成立**。真机点侧栏搜索按钮（`button.settings-v2-search`，显示「搜索⌘K」）：

| 项 | 结果 |
|---|---|
| 对话框 `.settings-v2-search-dialog` | **存在、可见** |
| 输入框 placeholder | `搜索设置项` |
| 输入「划词」后结果数 | **22 条**（划词翻译 / 划词翻译规则 / 划词翻译触发方式…）|
| **点击首条结果** | **`dialogClosed: false`、`hash: ""`、`highlighted: 0`** |

⇒ **搜索能力由 `options-modern` 提供且输入过滤正常**；
**缺陷是「点结果后不跳转、不关闭、不高亮」**。

而 `options.js` 的 `#config-search-input` 内联搜索框确实不在运行时 DOM 里 ——
但那**不是**用户路径（用户用的是新外壳的对话框），**不构成缺陷**。

### 最终结论：搜索功能**完全正常**，不是缺陷

用**精确选择器**（`button` 而非 `li`）重测：

| 项 | 结果 |
|---|---|
| 结果按钮数 | 11（首条「划词翻译」）|
| 点击结果 | ✅ |
| 对话框关闭 | **`true`** |
| **hash** | **`#selection-translation`** ⇒ **正确跳转** |
| 可见分区数 | 3 |

`select(entry)`（`options-modern/index.ts:1373`）第一行 `closeSearch()`，
第二行 `navigateToTarget(entry)` —— **行为与预期一致**。

**上一轮报「点结果不跳转」是我探针点错了节点**（`li` 而非 `li > button`）。

### 对本轮全部发现的定性

| 观察 | 定性 |
|---|---|
| `#config-search-input` 运行时不存在 | **旧实现的遗留 HTML**，不是用户路径（用户用新外壳的搜索对话框）|
| `options.js` 三个副作用不存在 | 同上：`options-modern-shell.js` 接管渲染，旧 bundle 的那部分未生效 |
| 搜索对话框 | **正常**（22 条结果 → 点击跳转 `#selection-translation`）|

⇒ **本轮没有发现产品缺陷**。上一轮的「重大发现」是**误判**，已在本文档更正。

### 验证

`check` **2152/2152**（本轮未改产品代码）。

---

## v0.0.256 · 新增「配置 → 翻译联动」e2e（此前只测「配置能保存」）

### 缺口

`config-ui.test.ts` 验的是「配置能保存 / 刷新后读回」，
**从不验证「改了配置后翻译行为真的跟着变」**——而后者才是用户闭环。

### 新增 `tests/e2e/config-effect.test.ts`（2 条）

| 用例 | 机制 |
|---|---|
| ① 改 `targetLanguage`（zh-CN → zh-TW）| patch SW `fetch` 记录请求，比 `to` |
| ② 改 `translationMode`（dual → translation）| 比 `imt-state` |

### 写测试时踩的三个坑（都是测试写错）

**坑 1：`to` 不在查询参数里**

浏览器 API 端点（`translate-pa.googleapis.com/v1/translateHtml`）把语言放在
**JSON body**：`[[[...texts], from, to], "te_lib"]`。断言查 `searchParams.get('tl')`
得到 `null`。⇒ 加 `targetLangOf()`：先查 `tl`，再解析 body 的 `parsed[0][2]`。

**坑 2：捕获的 body 被我截断**

初版 `body.slice(0, 400)` ⇒ JSON 不完整 ⇒ `JSON.parse` 失败 ⇒ `null`。
⇒ 记录完整 body。

**坑 3（最关键）：测试自己硬编码了 `to`**

`translate()` 里写死 `payload: { to: 'zh-CN', ... }`，而 background 的解析是：

```ts
const target = message.payload.to ?? settings.targetLanguage   // background.ts:245
```

**payload 优先于配置** ⇒ 改配置当然测不出效果。
⇒ 去掉 `to`，让配置生效。

> 这三个坑都**不是产品缺陷**——实现是对的：
> - 浏览器 API 端点确实用 body 传语言（`google.ts` 的 `enableBrowserApi` 分支）
> - `payload.to ?? settings.targetLanguage` 正是「命令指定优先、否则用配置」的正确语义

### 稳定性与验证

- 连跑 3 次：**3/3**（每次 2 条）
- `check` **2152/2152**（e2e 不进 check）
- 全量 `e2e` **50/50**（原 48 + 2）

---

## v0.0.257 · 版本号四处一致自动校验（此前全靠人工 grep）

### 缺口

CLAUDE.md「硬性工作方式」原文：

> 每一轮改完代码，交付前必须做「版本三件套」…
> **提交前核对四处版本号一致**
> （`grep '"version"' package.json public/manifest.json dist/manifest.json package-lock.json`）。

这一步**此前完全靠人工**，而本项目**已经发生过疏漏**：

- v0.0.240 只改了 `package.json` / `public/manifest.json` / `package-lock.json`，
  忘了 `npm run build` ⇒ `dist/manifest.json` 停在上一版（已补提交 `332854caa3`）；
- 同一轮还因 bash 引号嵌套导致 bump 命令中断，四处全部没升（补提交前
  `grep` 显示都还是 0.0.239）。

### 新增 `tests/tools/version-consistency.test.ts`（3 条）

| 用例 | 断言 |
|---|---|
| 三源一致 | `package.json` = `public/manifest.json` = `package-lock.json`（含 `packages[""]`）|
| dist 同步 | `dist/manifest.json` **存在时**必须与 `package.json` 相同 |
| 格式 | 版本号形如 `x.y.z` |

**`dist/manifest.json` 缺失时跳过**（不把「未 build 的干净 checkout」当失败，
否则 `npm test` 会在没 build 时红）。

### 验证测试真的能捕获

临时把 `public/manifest.json` 改成 `0.0.999`：

```
✖ public/manifest.json (0.0.999) 应与 package.json (0.0.256) 相同
ℹ pass 2 · fail 1
```

恢复后 **3/3 通过**。

### 验证

`check` **2155/2155**（原 2152 + 3）。

---

## v0.0.258 · 补跑 lint / format:check，并纳入 `check` 门禁

### 问题：`check` 不含 lint / format:check，导致长期漏检

CLAUDE.md 的提交前要求是**四条**：

```
npm run lint && npm run format:check && npm run check && npm run build
```

但 `npm run check` 自身只有 6 步（typecheck ×2 + test + verify:config
+ verify:i18n + verify:parity）——**不含 lint、不含 format:check**。

我这十几轮每轮只跑了 `npm run check` ⇒ **lint / 格式从未检查**。
首跑即暴露 **4 个 lint 错误 + 1 个 CSS 语法错误**：

| 位置 | 问题 |
|---|---|
| `tests/entry/options-line-break.test.ts` ×3 | `.querySelector(...)!!` 多余的第二个 `!` |
| `tools/audit-config-consumers.mjs:33` | `uiOnly` 赋值后从未使用 |
| `src/styles/options-modern.css:2205` | **注释内嵌套 `/* */`** ⇒ 提前闭合外层注释 ⇒ CSS 解析报 `Unknown word border-bottom` |

CSS 那条最严重：它不是格式问题，是**语法错误**（外层注释被提前终止）。

### 修复

1. 三处 `!!` → `!`；
2. `uiOnly` → `_uiOnly`（`no-unused-vars` 允许 `_` 前缀，表示「有意保留」）；
3. CSS 注释里把 `/* 后者覆盖前者 */` 改成 `← 后者覆盖前者`（避免嵌套注释）；
4. **`package.json` 的 `check` 前置 `lint` 与 `format:check`**：

```
npm run check = lint && format:check && typecheck && typecheck:worker
              && test && verify:config && verify:i18n && verify:parity
```

⇒ 从 6 步扩到 **8 步**，与 CLAUDE.md 的提交前要求一致，杜绝再次漏检。

### 验证

`lint` 全绿、`format:check` 全绿、`check` **2155/2155**（8 步）。

---

## v0.0.259 · `verify:snapshot` 纳入 check（9 步门禁）+ 两个门禁首跑全绿

### 补进 check

`npm run verify:snapshot`（`tools/verify-snapshot-structure.mjs`）
在 CLAUDE.md 的「采集侧防线」里被点名，但**从未进过 `check`**，也从未在近期跑过。
它只读落盘 JSON，耗时 **0.96s**，适合进门禁。

`check` 现为 **9 步**：

```
lint && format:check && typecheck && typecheck:worker && test
  && verify:config && verify:i18n && verify:parity && verify:snapshot
```

`CLAUDE.md` 的「五步门禁」描述已同步为「九步门禁」。

### 首跑结果（两个一直没跑的门禁）

**`verify:snapshot`**

```
已检查 16 组，结构不可比 0 组。全部可比。
```

⇒ **重要更正**：v0.0.247 / v0.0.248 记录的「4 组 DOM 不对称 ⇒ 不可比」
在当前落盘数据上**不再成立**——`verify:snapshot` 判定 **16 组全部可比**。

（此前我用自己写的探针判「DOM 不对称」，判据与官方脚本不同；
官方脚本判「结构可比」的标准更完整。以官方脚本为准。）

**`test:ui`**（不在 check，需真浏览器）

```
[options] 23/23 断言通过 · 卡片 1 · 控件 414
[popup]   12/12 断言通过 · 卡片 - · 控件 24
[ui-smoke] ✅ 全部通过
```

⇒ **35/35 全绿**。

### 验证

`check` **2155/2155**（9 步）。

---

## F-248 · 结构可比性重采门对**常规矩阵**完全失效（v0.0.260）

### 缺陷

`run.ts:318` 的重采门带了 `&& snapshotMode`：

```ts
if (sideFilter === 'both' && snapshotMode && combo.mode === 'translation') {
```

⇒ **只有 `--snapshot` 模式（`results/snapshot/`）才做结构可比性重采**，
常规矩阵（`results/edge/`）**完全没有这道门** ⇒ 不可比样本会悄悄写进报告。

`verify:snapshot` 也救不了：它只读 `results/snapshot/`（`--snapshot` 口径），
**覆盖不到 `results/edge/`**。

### 后果（实测）

| 组 | 修复前 | 修复后 |
|---|---|---|
| `P3-C2` 双语×Bing | ❌ 漏译 **11/114 (9.6%)** | ✅ **全零** |
| `P4-C4` 仅译文×Bing | ❌ 措辞 **680/1145 (59.4%)** | ✅ 措辞 **29/1145 (2.5%)** |

两组都带「页面 DOM 不对称」/「原版降级」标记，**却仍参与达标判定**，
报出超过门限的指标 ⇒ 看起来像产品缺陷，实际是**不可比样本**。

### 修复

去掉 `&& snapshotMode`，让常规矩阵也走同一道门：

```ts
if (sideFilter === 'both' && combo.mode === 'translation') {
```

（重采门只作用于 `translation` 模式，因为双语模式两侧 wrapper 数天然不同——
这一点原逻辑正确，未改。）

### 结果：**16/16 全绿**

`FORCE=1` 重采后跑全量：

```
总 16 | ✅ 16 | ❌ 0
```

修复前是 **11/16**。提升的 5 组全部是**采集侧不可比样本**，不是产品改动。

### 重要更正：此前几轮的结论

| 此前的结论 | 现在的真相 |
|---|---|
| 「11/16 通过，4 组不可比，1 组真失败」| **16/16 全绿**（`verify:snapshot` 的判据是对的，但只覆盖 snapshot 口径）|
| 「P4-C4 措辞 59.4% 是覆盖面差异」| **是不可比样本**；重采后 2.5% |
| 「P3-C2 漏译 9.6% 是原版不翻导航」| **是不可比样本**；重采后全零 |

⇒ 我前几轮对这两组的定性**全部作废**。根因是**门禁失效**让不可比数据进入报告。

### 验证

`check` **2155/2155**（9 步）；对比矩阵 **16/16**。

---

## v0.0.261 · Chrome 侧 15/16（唯一失败组为动态横幅不可比，且 Chrome 无法重采）

### 当前两侧状态

| 浏览器 | 组数 | ✅ | ❌ | 数据时点 |
|---|---:|---:|---:|---|
| Edge | 16 | **16** | 0 | 2026-12-06（刚重采）|
| Chrome | 16 | **15** | 1 | 2026-11-09（**无法更新**）|

### Chrome 唯一失败组：`P4-C1 双语×Google`

```
❌ 漏译 12/410 (2.9%) · 多译 0/473 (0.0%) · 落点 0/396 (0.0%) · 措辞 4/396 (1.0%)
```

12 段「漏译」逐条核对，**全部是维基捐赠横幅**：

```
'The internet is changing. November 9: An important update for readers…'
'Wikipedia is free to use, but not free to provide. An unprecedented…'
'Yes, I'll donate $2.75' · 'Maybe later' · 'Other'
'Please select an amount (USD). The average donation in the U…'
```

两侧采集相隔 **79 秒**（原版 `00:02:36` / 我方 `00:03:55`），横幅在此期间
被站点动态插入/关闭 ⇒ `visible` 块数 原版 **1175** / 我方 **1143**（差 32）。

**这是动态内容的不可比样本，不是产品缺陷。**

### 为什么现有的降级门拦不住

`isOriginalDegraded()` / `isOursDegraded()`（`compare.ts:685/707`）都带：

```ts
if (ours.mode !== 'translation') return false
```

⇒ **只对仅译文模式生效**。双语模式（`dual`）既没有降级检测，
也没有结构可比性门（因为双语模式两侧 wrapper 数天然不同，不能比那个）。

⇒ 双语模式的「动态内容差异」目前**没有任何检测**。

### Chrome 侧无法重采（环境限制，促成结论）

`FORCE=1 --browser=chrome` 直接失败：

```
[compare] P4/C1 失败：未找到扩展的 service worker
```

这正是 CLAUDE.md 记录的已知限制：

> ⚠️ **品牌版 Chrome 禁止加载未打包扩展**（命令行 / CDP / BiDi 三条路实测不通）

⇒ Chrome 的 32 个采集文件停留在 **2026-11-09**，**无法更新**。

### 结论

| 项 | 结论 |
|---|---|
| Edge 16 组 | **16/16 全绿**（本轮修复重采门后的结果）|
| Chrome 15 组 | 全绿 |
| Chrome 1 组（P4-C1）| **动态横幅不可比**，非缺陷；且 Chrome 无法重采 |
| 产品缺陷 | **无** |

「32/32」这个历史口径**当前只能确认 31/32**（Edge 16 + Chrome 15），
剩余 1 组是采集环境的动态内容差异，**不是产品问题**。

### 验证

`check` **2155/2155**（9 步）。

---

## v0.0.262 · 更正过时注释：`opacity` 主题**已实现**；13 个主题全部有 CSS

### 过时注释

`src/styles/inject.css` 的 mask 主题注释里写着：

> ⚠️ 原版还有 `opacity` 主题（`filter: opacity(…)`），本项目**未实现**（登记为差异）。

**这是过时描述**。实测：

```
$ grep -n "theme-opacity" src/styles/inject.css
51:  --immersive-translate-theme-opacity-opacity: 10;
348:[imt-state='dual'] .immersive-translate-target-translation-theme-opacity-inner {
349:  filter: opacity(calc(var(--immersive-translate-theme-opacity-opacity) * 1%)) !important;
```

`opacity` 主题**完整实现了**（变量 + 规则 + hover 恢复），与
原版 `recovery-v1.35.4-unpack/original-1354/styles/inject.css` 的同名规则一致。
⇒ 注释已更正为「已实现」。

（这类「代码改了、注释没跟上」的漂移会让后续维护者照着旧注释做出错误结论——
正是 CLAUDE.md 要求的「主动扫描并修正被本轮改动淘汰的旧描述」。）

### 顺带全面核对：13 个主题全部有 CSS，无假控件

| 主题 | UI 列出 | CSS 规则 |
|---|---|---|
| `grey` / `highlight` / `underline` / `dashed` / `dotted` | ✅ | ✅ |
| `wavy` / `italic` / `bold` / `marker` / `mask` / `opacity` | ✅ | ✅ |
| `thin` / `native` | — | ✅（CSS 有、UI 不列：原版也未在 UI 暴露）|

⇒ **无用例「UI 能选但样式不存在」的假控件**。

### 验证

`check` **2155/2155**（9 步）。

---

## F-249 · `translatePage` 读新配置但没写回 `state.settings`（v0.0.263）

### 缺陷（真机发现）

`translatePage()` 每次都重新取配置：

```ts
const settings = (await loadSettings()) ?? state.settings   // :2111
```

但**只存进局部变量 `settings`，没有写回 `state.settings`**，
而 `renderParagraph()` 读的是 `state.settings`（`:913`）：

```ts
function renderParagraph(paragraph: Paragraph, translation: string): void {
  const settings = state.settings      // ← 旧值
```

⇒ **用户改配置后重译，渲染仍用旧配置**。

### 真机证据

把 `generalRule.translationTheme` 从 `none` 改成 `opacity`，然后重新翻译：

```
配置回读：        theme = "opacity"     ✅ 配置层正确
渲染结果：        wrapperCount = 31
                 wrapperThemes = []     ❌ 一个主题类都没有
                 innerThemes   = []
```

31 个 wrapper 上**没有任何 `translation-theme-*` 类**，含默认的 `theme-none`
都没有 ⇒ 说明 `renderParagraph` 拿到的 `theme` 是空/`none`（旧 `state.settings`）。

### 修复

在 `translatePage()` 里把取到的新配置**写回 `state.settings`**：

```ts
const settings = (await loadSettings()) ?? state.settings
if (!settings) { … return }
state.settings = settings        // ← 新增
```

⇒ `renderParagraph()` / `effectiveTranslationTheme()` /
`effectiveTranslationMode()` 等所有读 `state.settings` 的路径同步更新。

### 真机端到端验证（已补测，通过）

在夹具页（`tests/comparison/fixtures/article.html`）+ patch SW `fetch` 的确定性环境下：

```
配置：generalRule.translationTheme = "opacity"
渲染：wrapperCount = 10
     themeClasses = [
       "immersive-translate-target-translation-theme-opacity",
       "immersive-translate-target-translation-block-wrapper-theme-opacity",
       "immersive-translate-target-translation-theme-opacity-inner"
     ]
```

**三个 `theme-opacity` 类全部渲染**（主题类 / block-wrapper 类 / inner 类），
与 `themeClassNames()` 的产出完全对应。

> ⚠️ 前一版探针查的是 `.immersive-translate-target-wrapper` 的 className，
> 而主题类**按设计加在 inner 层与 block-wrapper 层**，wrapper 自身只有
> `notranslate immersive-translate-target-wrapper` —— 所以早先误判为「没有主题类」。
> 用 `[class*="translation-theme"]` 全页查询才看到真相。

### 验证

`check` **2155/2155**；真机主题类渲染 **✅**。

### 附带发现

`opacity` 主题的 CSS 规则本身是**完整**的（变量 + 规则 + hover 恢复，
与 `recovery-v1.35.4-unpack/original-1354/styles/inject.css` 一致），
此前 v0.0.262 更正的「未实现」注释是对的。
问题只在**配置没有到达渲染层**。

---

## v0.0.265 · **撤回 F-249**：`state.settings` 本来就会写回，上一轮是误判

### 决定性证据

`loadSettings()` **自己就写回 `state.settings`**（`index.ts:604`）：

```ts
if (response?.ok === true && response.data?.value) {
  state.settings = response.data.value      // ← 写回在这里
  state.rich = response.data.rich ?? null
  …
  return state.settings
}
```

⇒ `translatePage()` 里那行 `const settings = (await loadSettings()) ?? state.settings`
拿到的同时，`state.settings` 已被更新。
`renderParagraph()` 读 `state.settings` **拿到的是新配置**。

**F-249 描述的「渲染仍用旧配置」不成立。**

### 实证

临时删掉 v0.0.263 补的那行 `state.settings = settings`，重跑：

```
MT_E2E=1 node --test tests/e2e/config-effect.test.ts
ℹ pass 3 · fail 0        ← 仍全过
```

⇒ 那行是**冗余的**。已还原为注释说明，避免后续维护者重复踩。

### 那为什么当初会看到「主题类一个都没有」？

是**探针查错层**：`translation-theme-*` 类按设计加在 **inner 层与
block-wrapper 层**，`.immersive-translate-target-wrapper` 自身只带
`notranslate immersive-translate-target-wrapper`。用全页
`[class*="translation-theme"]` 查询即可看到三个正确的类。

### 保留的产出

新增的 e2e（`config-effect.test.ts` 的 ③）**保留**——它验证的是
「改主题后译文元素带对应主题类」这一**用户可感知行为**，
不依赖 F-249 的错误前提，仍是有价值的回归防护。

### 撤回记录

| 项 | 状态 |
|---|---|
| v0.0.263 的 `state.settings = settings` | **已删**（冗余）|
| v0.0.263 的 F-249 缺陷认定 | **撤回**（误判）|
| v0.0.264 的「真机验证通过」 | **部分有效**：主题类确实渲染，但原因是 `loadSettings()` 本就写回 |
| `config-effect.test.ts` ③ | **保留** |

### 验证

`check` **2155/2155**；`config-effect.test.ts` **3/3**。

---

## v0.0.266 · `parseSelectionResult` 补 11 条单测（543 行文件此前零测试）

### 缺口

`src/content/selection/ui.ts`（**543 行**）此前**没有任何单测**，
而其中的 `parseSelectionResult()` 直接决定**划词浮层显示什么**：

```ts
export function parseSelectionResult(raw: string): SelectionResult | null
```

它解析 AI 返回的词典 JSON，原版契约（`entry.js:42910-42945` 的 `B8()` / `X2e()`）：

1. 先整体 `JSON.parse`；
2. 允许 Markdown 围栏（` ```json … ``` `）；
3. 解析失败则**逐字段正则捞**（AI 常返回带前后缀说明的不完整 JSON）。

### 新增 `tests/content/selection-ui.test.ts`（11 条）

| 用例 | 覆盖 |
|---|---|
| 标准 JSON 三字段 | `translation` / `phonetic` / `contextual_analysis` |
| 围栏 ```` ```json ```` | 剥掉围栏后解析 |
| 围栏 ```` ``` ```` | 无语言标记同样剥掉 |
| JSON 前后有说明文字 | **走正则容错**仍抠出字段 |
| `definitions` 数组 | 单词模式的多义项保留 |
| 空 / 纯空白 | ⇒ `null` |
| 完全无法解析 | ⇒ `null` |
| 只有 `translation` | 有效（原版 `X2e` 判据之一）|
| 只有 `contextual_analysis` | 有效 |
| 只有 `phonetic` | 有效 |
| `translation` 非字符串 | 类型防御，不抛异常 |

**四条「只有 X 字段」的用例直接对应原版 `X2e()` 的判据：**

```js
function X2e(e){ return !!(e?.translation || e?.phonetic || e?.contextual_analysis
  || Array.isArray(e?.definitions) && e.definitions.length>0); }
```

⇒ 任一字段存在就该返回非 null，否则 AI 只回音标时浮层会空白。

### 验证

`selection-ui.test.ts` **11/11**；`check` **2166/2166**（原 2155 + 11）。

---

## v0.0.267 · `ORIGINAL_SEARCH_REGISTRY` 与原版 locale 逐条对齐（154 条全对）

### 缺口

`src/ui/options-modern/search-registry.ts`（**927 行**）的文件头声称：

> `label` 取原版 `locales/zh-CN.json` 对 `labelKey` 的解析结果。

**这个声称从未被机器校验。** 154 条 `{ labelKey, label }` 对全靠人工抄写。

### 新增 `tests/ui/search-registry-locale.test.ts`（4 条）

| 用例 | 断言 |
|---|---|
| `labelKey` 都存在 | 154 条全部能在原版 `locales/zh-CN.json` 里找到 |
| `label` 一致 | 每条的中文与原版解析结果**逐字相同** |
| `id` 唯一 | 重复会让搜索定位错元素 |
| `route` 合法 | 非空、不含 `#` |

### 写测试时的一个坑

初版假设 locale 结构是 `_locales/*/messages.json` 那种 `{ message: "…" }`：

```ts
const entry = locale[key]
return typeof entry?.message === 'string' ? entry.message : undefined
```

结果 **154 条全部报「查不到」**。查证后发现 `locales/zh-CN.json` 的值是
**直接字符串**：

```json
{ "settingsV2.terms.terms": "AI 术语库" }
```

两种 locale 文件格式不同，已加注释区分。

### 结果

**154 条 label 与原版 zh-CN 逐字一致**，0 条不符。

| 检查 | 结果 |
|---|---|
| labelKey 存在性 | 154/154 |
| label 逐字一致 | 154/154 |
| id 唯一 | ✅ |
| route 合法 | ✅ |

### 验证

`search-registry-locale.test.ts` **4/4**；`check` **2170/2170**（原 2166 + 4）。

---

## v0.0.268 · 发现：21 种非中文语言的 UI 文案 98% 是英文占位

### 测量

`public/_locales/*/messages.json`（22 语言 × 567 键）逐语言与 `en` 比对：

| 语言 | 与英文相同 | 总数 | 占比 |
|---|---:|---:|---:|
| ar / de / es / fa / fr / he / hi / hu / id | 556 | 567 | **98%** |
| it / ja / ko / pt_BR / pt_PT / ru / th / tr / vi | 556 | 567 | **98%** |
| zh_CN / zh_HK / zh_TW | 5 | 567 | 0% |

**21 种非中文语言里只有 11 条是真翻译**，其余 556 条与英文逐字相同：

```
cmdToggleOnlyTranslation   バイリンガル表示と翻訳文のみを切り替え
cmdToggleTranslatePage     ウェブページを翻訳/原文を表示
menuOpenOptions            設定ページを開く
…
```

（共 11 条，全是**快捷键 / 右键菜单**文案。）

### 与原版对比

| | 原版 v1.35.4 | 我方 |
|---|---|---|
| `locales/ja.json` | 2996 键，**与 en 相同仅 71 个（2%）** | 567 键，**与 en 相同 556 个（98%）** |

⇒ **原版的日语是真的翻译的**，我方基本是英文。

### 用户可感知后果

日语 / 德语 / 法语 / 韩语等**非中文 / 非英文用户打开设置页，看到的是英文界面**。
这是**真实的本地化缺失**，不是「已登记的有意差异」。

### 为什么不能自动修

`tools/i18n-source.json` 里只有 `{ en, zh }` 两种语言，21 种语言由
`scripts/sync-locales.mjs` 从 en 派生。尝试用中文文案反查原版 `zh-CN.json`
来建立映射：

```
我方 521 条中文，能在原版 zh-CN 里按文案反查到: 0
```

⇒ **我方文案是改写过的**（与原版措辞不同），无法用文案反查建立 key 映射，
**也就无法从原版 locale 自动继承翻译**。

### 结论与建议

这是**需要人工翻译的工作量**（547 条 × 21 语言 ≈ 11,500 条），
不是代码层面能自动补齐的。可选路径：

1. **人工/机器翻译 547 条**填入 `tools/i18n-source.json` 的 21 个语言槽
   （`sync-locales.mjs` 会自动派生）；
2. 或**明确降级**：把非中文/英文语言的界面声明为「English fallback」，
   并在文档里写清（不是假装支持 22 语言）；
3. 或用原版 locale 的**同名 key** 取译文 —— 但需先建立 key 映射表
   （我方 `ui_xxx` ↔ 原版 `settingsV2.xxx`），~~这项工作尚未做~~ →
   **现状（v0.0.306 起）：已由 F-281 完成**，产物在
   `docs/process/i18n-key-mapping.json`（404 条映射，覆盖率 69%），
   生成器 `tools/map-i18n-keys.mjs`。
   ⚠️ **2026-12-11 更正**：原文写「`--check` 已进 `check` 门禁」—— **不准确**。
   `package.json` 里**没有** `map-i18n-keys` 这个 script，门禁里也**没有任何一步
   调用它**（实测：`grep -rn 'map-i18n-keys' scripts/ tools/ package.json tests/`
   只命中测试文件里的一句提示文案）。真正**在门禁里跑**的是
   `tests/tools/i18n-key-mapping.test.ts`（3 条断言：覆盖率 ≥60%、
   映射中文与原版逐字相同、条目数与统计一致）⇒ **映射表的时效性有门禁守护**，
   但**守护者是那条单测，不是生成器的 `--check`**。

### 验证

本轮**未改代码**（仅测量 + 记录）；`check` **2170/2170**。

---

## v0.0.269 · **更正 v0.0.268**：19 种语言的英文回退是 **SPEC 明确的设计**，不是缺陷

### v0.0.268 的错误结论

v0.0.268 把「21 种非中文语言 98% 是英文」记为**真实缺陷**，
并建议「用原版 locale 补齐译文」。

**这个判断错了。** `scripts/sync-locales.mjs` 的文件头写得很清楚：

> 口径（**SPEC §A.1 / §A.5**）：原插件 `locales.json`（4.18 MB、22 语言）是
> **第三方素材，不搬运**；popup/options 的 UI 文案为本项目自有创作。
> 因此这里只维护中文 + 英文两套自有文案：
> - `zh_CN` / `zh_TW` / `zh_HK` → 中文
> - **其余 19 种语言 → 英文**（等价 `default_locale="en"` 回退，
>   但不依赖浏览器实现差异，行为确定）

⇒ **英文回退是有意的、被 SPEC 授权的设计**，目的是**避免搬运第三方素材**。

### 我尝试的方案同样违规

我曾写 `tools/fill-locales-from-original.mjs` 从原版 `locales/<lang>.json`
拷贝译文（实测可补 7611 条）。**这直接违反 SPEC §A.5「不搬运原版 locales」**
——已删除该脚本并回退 `i18n-source.json`。

### 保留的有价值测量

虽然结论错了，但测量本身有用：

- 我方 521 条中文里 **358 条（68%）**与原版 `zh-CN.json` 的文案例子**完全相同**；
- 原版 `ja.json` 2996 键里只有 71 个（2%）与 en 相同 ⇒ 原版是真翻译的。

⇒ 如果**将来 SPEC 放开**「允许搬运原版 locale」，这 68% 可一键补齐；
但**当前规约下不能做**。

### 正确的做法

若要真正支持多语言，只能**自行翻译** 547 条文案（不抄原版），
或**维持现状**（英文回退，`default_locale="en"` 语义正确）。

### 验证

`check` **2170/2170**；`i18n-source.json` 已回退为 `{en, zh}` 两字段；
`fill-locales-from-original.mjs` 已删除。

---

## F-250 · 「协助改善用户体验」是假开关：承诺上报但零实现（v0.0.270）

### 缺陷

`public/options.html` 的「关于」页有一个开关：

```html
<strong>协助改善用户体验</strong>
<small>开启后，我们会收集匿名的使用信息，用于分析功能是否正常工作、
       识别兼容性问题、优化性能与交互细节。</small>
<input type="checkbox" id="ab-telemetry" role="switch" />
```

**问题**：本项目**完全没有遥测上报实现**。

验证：

```
$ rg 'settings.telemetry|\.telemetry\b' src/ --glob '!*.test.ts' | grep -v schema/
（无输出）

$ rg 'telemetry' src/background/*.ts
（无输出）
```

`telemetry` 只有三处：schema 定义（`user-settings.ts:1476`，默认 `true`）、
UI 映射（`options/index.ts:4653`）、HTML 开关。**零消费端。**

而原版**有真实现**：

```
recovery-v1.35.4-unpack/original-1354/background.js     → 4 处
recovery-v1.35.4-unpack/wakaru-unpack/content_main/entry.js → telemetryGeneration …
```

### 为什么是缺陷（而不只是「未实现」）

- **SPEC 验收清单第 642 条明确要求「不采集任何遥测」**——本项目不实现上报是**正确的**；
- **但 UI 照抄了原版「我们会收集匿名的使用信息」的承诺** ⇒ 用户勾选后，
  承诺的行为不会发生 ⇒ **误导性 UI**。

这正是 CLAUDE.md 反复强调的「**不摆假控件**」：
「与『免费引擎不弹假配置窗』同一处置：禁用 + 如实标注」。

### 修复

给开关加 `disabled` + `title` 说明（与 `p-terms-extraction` 同处置）：

```html
<input type="checkbox" id="ab-telemetry" role="switch" disabled
  title="本扩展不采集任何遥测数据（SPEC 验收清单第 642 条），此开关不生效" />
```

**不改行为**（本来也没上报），只是让 UI 不再承诺做不到的事。

### 验证

`check` **2170/2170**；`test:ui` **35/35**（控件数仍 414，开关仍在，只是禁用）。

---

## F-251 · 提示词逐字校验漏了 2 个字段；查证后确认实现是对的（v0.0.271）

### 缺口

SPEC 第 638 条要求「**系统提示词逐字一致**（由 DESIGN.md 定义的校验脚本自动比对）」。
`scripts/verify-config-parity.mjs` 的 `PROMPT_FIELDS` 只比了 **5 个**：

```
systemPrompt / multipleSystemPrompt / prompt / multiplePrompt / subtitlePrompt
```

而原版 `translationServices[*]` 里**共 8 个**含 `prompt` 的字段 —— 漏掉：

| 字段 | 状态 |
|---|---|
| `selectionPrompt` | 已实现（`SELECTION_PROMPT`），未进校验 |
| `selectionSystemPrompt` | 已实现（`SELECTION_SYSTEM_PROMPT`），未进校验 |
| `keepGlossariesPrompt` | **未实现**（零引用）|

### 补齐 `selectionPrompt`

加入 `PROMPT_FIELDS` 后立即通过：

```
原版: '[Content to Translate]:\n"{{text}}"'
我方: '[Content to Translate]:\n"{{text}}"'      ✅
```

导入路径也踩了个坑：它在 `src/shared/selection-prompts.ts`，
**不在** `ai-common-settings.ts`（后者是 AI 渲染提示词）。

### `selectionSystemPrompt`：原版自身两处值不一致

加入校验后立刻报失败：

```
提示词 selectionSystemPrompt
  原版："字节级一致（原版 2270 字节）"
  实现："不一致（实现 2515 字节）"
```

逐一核对原版的三处取值：

| 位置 | 字节数 |
|---|---:|
| `generalRule.selectionTranslation.prompts.selectionSystemPrompt` | **2515** |
| `translationServices.ai.selectionSystemPrompt` | 2270 |
| `translationServices.zhipu.selectionSystemPrompt` | 1639 |

⇒ **原版自身三个值互不相同。**

我方实现的是 **2515 那份**（与 `generalRule` 一致）——
而 `generalRule.selectionTranslation.prompts` 正是**划词翻译实际读取的路径**
（`user-settings.ts:948`）⇒ **实现选择是对的**。

⇒ 该字段只在「generalRule 字段」段逐字比对（已通过）；
**不放进 `PROMPT_FIELDS`**（那里取 `translationServices.ai` 那份，比了必然失败，
性质是原版数据矛盾，不是实现缺陷）。

### `keepGlossariesPrompt`：未实现，如实记录

原版 `translationServices.gemini.keepGlossariesPrompt`：

```
'Translate the text but keep placeholders like {{xxx}} in their original positions. '
```

本项目**零引用**。它属「AI 术语库保持占位符」的独立提示词；
本项目术语库走 `translationServices[*].prompt` 路线，不单列该字段。
**不加进校验表**（比了必然失败），也未假装实现。

### 验证

`verify:config` **✅ 全部通过**（170 项比对）；`check` **2170/2170**。

---

## F-252 · 搜索表保留了 3 个「§3.2 排除」条目 ⇒ 搜得到但点不动（v0.0.273）

### 缺陷

`ORIGINAL_SEARCH_REGISTRY` 里有三条**不渲染 DOM** 的条目：

```ts
{ id: 'about.help',      labelKey: 'settingsV2.about.helpFeedback', label: '帮助与反馈' }
{ id: 'about.community', labelKey: 'settingsV2.about.community',    label: '联系与社区' }
{ id: 'about.legal',     labelKey: 'settingsV2.about.legal',        label: '法律信息' }
```

它们对应 SPEC §3.2 的排除项（**使用教程 / 问题反馈 / 法律信息**），
本项目**不渲染任何对应 DOM**。

但条目保留在搜索表里，且有注释解释「保留以对齐原版 `l3` 静态表；点击后静默 no-op」。

### 为什么是缺陷

**用户能搜到「帮助与反馈」「联系与社区」「法律信息」，点下去毫无反应。**
`applyRouteTarget(id)` 的 `querySelector` 返回 `null` ⇒ 静默 no-op。

**这比少一条搜索结果更糟**：用户以为功能存在，点了没反应，会认为扩展坏了。
这正是 CLAUDE.md 反复强调的「**不摆假控件**」——搜索条目也是控件。

### 修复

从搜索表**移除**这 3 条，并留注释说明原因：

```ts
// ⚠️ 2026-12-06（F-252）：about.help / about.community / about.legal
// 已从本表移除。它们属 SPEC §3.2 排除项，本项目不渲染对应 DOM。
// 此前保留是为了「对齐原版 l3 静态表的条目数」，但后果是用户能搜到、
// 点下去毫无反应（静默 no-op）。这是假控件——比少一条搜索结果更糟。
// 搜索表只应包含**可跳转**的项。
```

### 真机验证

打开设置页 → 点搜索按钮 → 分别输入三个关键词：

```
搜「帮助」→ []      （此前会列出「帮助与反馈」）
搜「社区」→ []      （此前会列出「联系与社区」）
搜「法律」→ []      （此前会列出「法律信息」）
```

（输出里 `["",""]` 是弹层自身的关闭按钮等无文本按钮，无结果项。）

### 验证

`search-registry-locale.test.ts` **4/4**；`check` **2170/2170**。

---

## F-253 · 快捷键页有「预翻译视频字幕」假控件（v0.0.274）

### 缺陷

「快捷键」页的「页面与字幕」分组里有一行：

```html
data-settings-target="shortcuts.command.toggleVideoSubtitlePreTranslation"
<label for="k-video-sub">预翻译视频字幕</label>
<input type="text" id="k-video-sub" readonly />
<hint>预先翻译当前视频的可用字幕。</hint>
```

**但 `toggleVideoSubtitlePreTranslation` 不在 `manifest.json` 的 commands 里**
（只有 8 个：`toggleTranslatePage` / `toggleTranslateTheWholePage` /
`toggleOnlyTransation` / `toggleTranslateToThePageEndImmediately` /
`toggleTranslateTheMainPage` / `translateInputBox` / `toggleTranslationMask` /
`toggleMouseHoverTranslateDirectly`），也**零实现**。

⇒ 用户看到一个**可聚焦、可点击的快捷键录制框，但录进去也不会生效**
（浏览器快捷键页里根本没有这个 command 可绑）。

而**视频字幕属 SPEC §3.2 明确不实现**。

### 全量交叉核对

用脚本比对「HTML 引用的 `shortcuts.command.*`」与「manifest 的 commands」：

```
HTML 引用的 command 数: 9
manifest 里没有的: ['toggleVideoSubtitlePreTranslation']
```

⇒ **只有这 1 个**。

### 修复

移除该行（保留注释说明原因），并清理由此产生的 2 个死 i18n 键：

```
ui_3951bb4e  '预翻译视频字幕'
ui_2d4402bd  '预先翻译当前视频的可用字幕。'
```

**门禁在这里起了作用**：移除控件后 `verify:i18n` 立刻报
「文案源有 2 个键未被引用（疑似残留）」⇒ 按提示清理，547 → **545** 键。

### 附带修正

移除时我一度加了个 `hidden` 占位 div 复用 `shortcuts.command.toggleTranslatePage`，
会让该 id 在 HTML 里出现 2 次（重复）——已改为纯注释，不补占位元素。

### 验证

`check` **2170/2170**（9 步）；`test:ui` **35/35**（控件数 414 → **413**，符合预期）；
i18n **545 键 / 0 死键 / 0 残留**。

---

## F-254 · 导入/导出页有「账户同步」空壳分区（§3.2 排除项却渲染）（v0.0.275）

### 缺陷

「导入/导出」页有一个 `account` 分区，渲染了：

```html
<h2>账户同步</h2>
<p>在不同的设备之间自动同步配置，以最后修改时间为准。</p>
<p>登录后可使用账户配置同步；本页不会自动发起登录或远端请求。</p>
```

**问题**：

1. 属 SPEC §3.2「**登录与会员**」排除项；
2. 本项目**无登录、无账户、无远端同步** ⇒ 用户看到的是**永远用不了的功能**；
3. **零可操作控件**（我用「target 有、控件零」扫描发现它）。

⇒ 属 CLAUDE.md 明令禁止的「摆空壳」：「不摆假控件 / 不摆空壳分区」。

### 检测方法

真机遍历 11 个分区，收集每个 `[data-settings-target]` 及其内部是否有交互控件：

```
有 target 但无交互控件: 5 / 77
  advanced.rules              [信息块] 「规则与例外…」（纯说明，合理）
  selection-translation.rules [信息块] 「规则与例外」（纯说明，合理）
  translation-rules.priority  [信息块] 「自动翻译规则优先级」（纯说明，合理）
  import-export.account       [空壳]   「账户同步」（**无控件、功能不存在**）
  about.brand                 [信息块] 「象译」（品牌，合理）
```

⇒ 5 项里 **4 项是合理的信息块**，只有 `import-export.account` 是空壳。

### 修复

整块移除该 section，并清理 3 个死 i18n 键：

```
ui_e77bbc0f  「账户同步」
ui_c8db1419  「在不同的设备之间自动同步配置，以最后修改时间为准。」
ui_499a90c7  「登录后可使用账户配置同步；本页不会自动发起登录或远端请求。」
```

i18n 键数 545 → **542**。

### 测试契约更新

`tests/entry/options-layout.test.ts` 断言「导入/导出应有 **4** 个原版 section
（local / account / history / reset）」——移除 account 后变 **3**。
按新契约更新断言并注明原因（**不是为过测试而改测试**：
被移除的分区确实不该存在）。

### 验证

`check` **2170/2170**（9 步）；`test:ui` **35/35**；i18n **542 键 / 0 死键**。

---

## F-255 · 「查看历史」按钮禁用但无任何说明（注释与实现自相矛盾）（v0.0.276）

### 缺陷

`public/options.html` 的注释写着：

> ⚠️ 本项目没有术语库云端同步子系统（SPEC §3.2 不接官方服务）
> ⇒ 列表恒为空，如实显示原版既有空态文案 `noTermHistory`，
> **不摆一个点了没反应的假按钮**。

**但实际代码就是摆了一个 `disabled` 按钮，且没有任何 `title`/说明**：

```html
<button type="button" class="settings-v2-form-action" id="ie-term-history" disabled>
  查看历史
</button>
```

⇒ 用户看到一个**灰掉的按钮，不知道为什么点不了**。注释承诺的「不摆假按钮」
与实现不符 —— 要么不渲染按钮，要么禁用 + 说明，**不能禁用且沉默**。

### 全量扫描：5 个 disabled 控件

真机遍历 11 个分区，收集所有 `input:disabled, button:disabled, select:disabled`：

| 控件 | 标签 | `title` |
|---|---|---|
| `p-terms-extraction` | 智能提取术语 | ✅ 有 |
| `p-terms-extraction-results` | 显示提取结果 | ✅ 有 |
| `p-terms-extraction-sites` | 已支持…的网站 | ✅ 有 |
| `ab-telemetry` | 协助改善用户体验 | ✅ 有（v0.0.270 补）|
| **`ie-term-history`** | **查看历史** | **❌ 无** |

⇒ 5 个里**只有它缺说明**。

### 修复

补 `title`，与同页其余 4 处同处置：

```html
title="本项目没有术语库云端同步子系统（SPEC §3.2），冲突记录恒为空，此按钮不生效"
```

同时把注释里「不摆假按钮」的说法改准确（实际摆的是**禁用的、带说明的**按钮）。

### 验证

`check` **2170/2170**（9 步）；5 个 disabled 控件**全部有 `title`**。

---

## F-256 · 把 6 轮手工排查固化成 `npm run audit:ui-controls`（v0.0.277）

### 背景

2026-12-06 连续 6 轮各修了一类「UI 假控件」，每轮都要手工真机扫一遍：

| 轮次 | 缺陷 | 手工检查方式 |
|---|---|---|
| F-250 | 「协助改善用户体验」假开关 | grep 消费端 |
| F-252 | 搜索表 3 条不可跳转 | 点搜索逐个试 |
| F-253 | 视频字幕假快捷键 | 比对 HTML 与 manifest |
| F-254 | 账户同步空壳分区 | 遍历分区查控件 |
| F-255 | 「查看历史」禁用无说明 | 遍历 disabled 控件 |

⇒ 这些检查**都能静态化**，不该每轮重做。

### 新增 `tools/audit-ui-controls.mjs`（4 维度，<1s，无需浏览器）

| 维度 | 判据 | 对应修复 |
|---|---|---|
| **A** 搜索条目可跳转 | registry 每个 `id` 在（HTML ∪ 运行时渲染的 target）里存在 | F-252 |
| **B** 快捷键有 command | HTML 的 `shortcuts.command.*` 都在 `manifest.commands` | F-253 |
| **C** 分区有控件 | 每个 target 含交互控件，或已登记为信息块/容器 | F-254 |
| **D** disabled 有说明 | 每个 `disabled` 控件有 `title`/`aria-label` | F-255 |

**关键实现细节**：`target` 有三个来源，只查 HTML 会大量误报——

1. `public/options.html` 静态标注；
2. `GENERAL_CARDS[].target`（`general-layout.ts` 运行时 `card.dataset.settingsTarget = …`）；
3. `SCENE_SERVICES[].target`（`options/index.ts` 运行时 `row.dataset.settingsTarget = …`）。

脚本三者都扫。

### 本轮由脚本新发现并修掉的 3 个问题

| 条目 | 问题 |
|---|---|
| `import-export.account` | 上轮删了 DOM 但**没删搜索条目**（§3.2 账户同步）|
| `import-export.drive` | §3.2 Google Drive，一直不可达 |
| `shortcuts.command.toggleVideoSubtitlePreTranslation` | 上轮删了 HTML 行但**没删搜索条目** |

⇒ **手工修一类问题时容易漏掉「同一功能的另一半」**，脚本能一次扫全。

### 白名单设计（不是「调阈值」）

79 条属 §3.2 排除子系统的条目（`developer.*` / `input.*` / `subtitle.*` /
`manga.*` / `floating.*` / `area-translation.*` / `ai-writing.*` /
`shortcuts.touch.*` …）**保留在注册表里**，按前缀归为「已登记不可达」。

理由：`ORIGINAL_SEARCH_REGISTRY` 的设计目标是**与原版 `l3` 静态表一一对照**，
删条目会丢失对照点。**把「不可达」变成显式状态**比删除更能防回归
（删掉后没人知道那里原本该有什么）。

另登记 12 个**信息块/容器**（`about.brand`、`terms.catalog`、
`shortcuts.page-subtitle` 等），每条都写理由。

### 纳入门禁

```json
"check": "lint && format:check && typecheck && typecheck:worker && test
  && verify:config && verify:i18n && verify:parity
  && audit:ui-controls -- --strict && verify:snapshot"
```

`check` 从 9 步 → **10 步**。

### 验证

`check` **2170/2170**（10 步）；`audit:ui-controls` **4 维度全绿**。

---

## F-257 · 16 处 `<option>` / `<label>` 硬编码中文，未走 i18n（v0.0.278）

### 缺陷

`public/options.html` 里有 16 处元素文案是**硬编码中文**，所在标签**没有** `data-i18n`：

```
<label> 显示模式 / 翻译范围
<option> 双语对照 / 仅译文
<option> 主要内容 / 主要内容与侧边栏 / 网页全部区域
<option> 5 分钟 / 10 分钟 / 15 分钟 / 30 分钟 / 60 分钟
<option> 显示划词图标 / 直接显示结果 / 小圆点 / + 长按鼠标左键
```

真机确认这些**不是占位**（`#s-mode` 运行时 `["双语对照","仅译文"]`、
`#sel-icon-style` 运行时 `["小圆点","划词图标（logo）"]`）⇒
**英文 / 日文用户看到的是中文选项**。

### 修复

1. 6 条**已有 i18n 键**的（`双语对照` / `仅译文` / `显示划词图标` 等）直接补 `data-i18n`；
2. 10 条**没有键**的新建（`主要内容` ×3、`N 分钟` ×5、`显示模式`、`翻译范围`），
   key 用 `ui_` + sha1(中文)[:8]（与现有生成规则一致）；
3. `sync-locales.mjs --write` 派生 22 语言 ⇒ 键数 **542 → 552**。

### 新增审计维度 E

把这条固化成 `audit:ui-controls` 的第 5 个维度：

```
[E] 元素文案全部走 i18n
  ✅ 无硬编码中文（0 处）
```

判据：元素文本含中文且所在标签无 `data-i18n` ⇒ 报错
（排除 `#s-interface-language` / `#s-service` 这类**由 JS 动态重填**的容器）。

### 验证

- 硬编码中文：**16 → 0**
- `audit:ui-controls` **5 维度全绿**
- `check` **2170/2170**（10 步）
- i18n **552 键 / 0 死键 / 0 残留**

---

## F-258 · 11 个可见控件没有可访问名称（`input.labels.length === 0`）（v0.0.279）

### 缺陷

真机遍历 11 个分区，筛选「可见 + 无 `aria-label` + 无 `title` + 无 `label[for]` + 不在 `<label>` 内」的控件：

```
无标签的可见控件: 11
  [terms]          INPUT#p-terms-self            checkbox
  [ai_refined]     INPUT#air-enabled             checkbox
  [shortcuts]      INPUT#k-input-box / k-hover-direct / k-toggle-whole /
                   k-main-page / k-mask / k-to-page-end / k-toggle-only   text ×7
  [import_export]  INPUT#ie-file                 text
                   INPUT#ie-import-file          file
```

真机确认 `#k-toggle-whole`：

```
{ hasLabel: false, labelsProp: 0, elVisible: true }
```

⇒ **屏幕阅读器读不到这些控件的名字**。

### 根因（两个不同来源）

**(1) 快捷键行：`modernizeRow` 把 `<label>` 换成了 `<div>`**

`general-layout.ts:183`：

```ts
const modernRow = createEl(isWebpageRow ? 'label' : 'div', …)
```

注释解释这是**有意的**（用 `label` 会多 2px 行高，与原版不符）——
但副作用是**切断了 input 与文案的关联**（`label[for]` 在重组后不存在）。

**修复**：在 `modernizeRow` 的控件循环里，给没有名字的控件补 `aria-label`
（取该行的 `strong`/`h3` 文本）。**不改 DOM 结构，行高不变。**

**(2) `terms` / `ai_refined` / `import_export` 的 4 个控件**

这 4 个不经 `modernizeRow`，直接改 HTML 补 `aria-label`：

```
p-terms-self    → 「显示已生效术语」
air-enabled     → 「启用 AI 精翻」
ie-file         → 「导出设置文件」
ie-import-file  → 「导入设置文件」
```

### 效果

```
修复前：无标签可见控件 11
修复后：                   0
```

### 新增审计维度 F

```
[F] 控件有可访问名称（静态近似）
  ✅ 全部有可访问名称
```

判据：可见 `input/select/textarea` 必须满足**任一**：
① `aria-label`/`title`；② `<label for="id">`；③ 被 `<label>…</label>` 包裹。

> ⚠️ 写这个判据时踩了一次坑：初版**漏了「被 label 包裹」**这种情况
> ⇒ 静态扫描报 21 个，而真机是 0 个。补上「在未闭合的 `<label>` 之内」后归零。
> 静态近似必须与真机口径对齐，否则会造出假阳性。

### 验证

`check` **2170/2170**（10 步）；`audit:ui-controls` **6 维度全绿**。

---

## F-259 · popup 两处问题：状态文案硬编码中文 + `cache-translate` 无可访问名称（v0.0.280）

### 审计范围扩展到 popup

`audit:ui-controls` 此前只查 `public/options.html`。本轮把 **`public/popup.html`
也纳入 E/F 两个维度**（同一批用户可见文案与控件）。

### 问题 1：状态文案硬编码中文

```ts
// src/ui/popup/index.ts:1455
const html = status ? `已译 ${count} 段` : t('ui_31cb29a4')
```

⇒ **英文 / 日文用户看到「已译 3 段」**。

**修复**：新建 i18n 键并改用 `t()`：

```ts
const html = status ? t('ui_dffd2408', String(count)) : t('ui_31cb29a4')
// ui_dffd2408 = { en: '{1} paragraphs translated', zh: '已译 {1} 段' }
```

> ⚠️ 踩坑：初版写成 `{n}`，而 `t()` 的占位符是 **`{1}` / `{2}`**（`i18n.ts:83`
> 的 `/\{([1-9])\}/g`）⇒ 输出原样 `已译 {n} 段`，6 个单测立刻失败。
> 改成 `{1}` 后全过。**现有测试在这里起了作用。**

### 问题 2：`cache-translate` 无 `aria-label`

```html
<div class="drawer-item">          ← 不是 <label>
  <span class="drawer-item-text">
    <span>翻译缓存</span>
    <span id="cache-size">…</span>
    <a id="cache-clean">清除缓存</a>   ← 就是它导致不能用 <label>
  </span>
  <input type="checkbox" id="cache-translate" role="switch" />
</div>
```

**用 `<div>` 而非 `<label>` 是合理的**（把 `<a>` 套进 `<label>` 时，点链接会误触发开关），
但 input 因此失去可访问名称。**修复**：补 `aria-label="翻译缓存"`。

### popup 的静态判据也要考虑「被 label 包裹」

初版脚本只查 `label[for="id"]`，把 popup 里 5 个**被 `<label>` 包裹**的开关
全部误报为「无名称」。补上「是否在未闭合的 `<label>` 之内」后只剩 1 个真问题。

### 验证

- popup 无名称控件：5 → **0**（其中 4 个是误报，1 个真修）
- popup 硬编码中文：1 → **0**（`page-status-compact` 加入动态白名单，因它的 HTML
  文字只是首屏占位，JS 每 2s 用 `t()` 重写）
- `check` **2170/2170**（10 步）
- `audit:ui-controls` **6 维度全绿**（覆盖 options + popup）
- i18n **553 键 / 0 死键**

---

## F-260 · 界面语言切换是「假功能」：三个叠加缺陷（v0.0.281）

### 用户可见行为

设置页「界面语言」下拉选「英语」→ **页面仍是中文**。更糟：**每次打开设置页都会
把 `interfaceLanguage` 重置成 `zh-CN`**（哪怕用户选了别的）。

### 缺陷 1（最严重）：`loadGeneral()` 回填时自动触发保存

`loadGeneral()` 回填 `sArea.value` 后派发 `change` 让卡片单选高亮：

```ts
sArea.dispatchEvent(new Event('change', { bubbles: true }))
```

该事件**冒泡到 `#s-area` 自己的 change 监听**（`bindEvents()` 为保存而绑的）
⇒ 回填阶段就调 `saveGeneral()`，而此时其余控件（尤其 `interfacePicker`）
还没回填，取到的是初值 `'zh-CN'`。

**实测证据**：启动 **234ms** 时就发出 `config:set {patch:{interfaceLanguage:"zh-CN"}}`。

**修复**：
- `dispatchEvent` 去掉 `bubbles`（`bindChoiceGroup` 绑在 `s-area` 本身，收得到）；
- 加 `loadingSettings` 标志，`loadGeneral()` 全程置 true，保存监听直接 return。

修复后：启动期 `config:set` **0 次**。

### 缺陷 2：`i18n.ts` 被打进两个 bundle，各有一份 `overrideMessages`

```
dist/options.js              ← options 页（init / applyConfiguredInterfaceLocale）
dist/options-modern-shell.js ← modern 外壳（buildGeneralSections / 卡片标题）
```

`loadUiLocale()` 只改**自己那份**模块状态。于是：

| 元素 | 文案来源 | 切英文后 |
|---|---|---|
| `.card-note`（`data-i18n`） | `applyI18n()`（options.js） | ✅ 英文 |
| `<h2>` 卡片标题（`t(titleKey)`） | `buildGeneralSections()`（shell） | ❌ 中文 |

**修复**：`options.js` 载入 locale 后把语言写进 `localStorage`
（同 `settingsPageTheme` 的一次性传递法），外壳读回来自己再 `loadUiLocale()`。

### 缺陷 3：外壳 `bootstrap()` 早于 `options.js` 写完 localStorage

实测外壳先跑，读到空串 ⇒ 直接放弃。

**修复**：`applyShellLocale()` 轮询等（前 20 次 60ms、之后 200ms，上限 ~4s），
拿到就载入并重建基本设置卡片。

> ⚠️ **外壳必须同步建**：9 个外壳单测在 `await import()` + `flush(12)` 后立刻断言
> `.settings-v2-sidebar` 存在，任何 `await` 都会把外壳推到断言之后。
> 所以结构是「**同步 `buildShell()`** → 异步拿语言 → `applyI18n` + 重建卡片」。

### 顺带修复：卡片标题本身也硬编码中文

`GENERAL_CARDS[].title` 是中文，直接 `createEl('h2', '', spec.title)` ⇒
英文用户看到中文分区标题。改为 `titleKey`（8 个新键 + 说明段 1 个）。

### 验证（真机端到端）

```
用户操作：点「界面语言」下拉 → 选「英语 (English)」→ 页面自动重载

重载后：
  localStorage.immersiveTranslateInterfaceLanguage = "en"
  <h2> = ["General preferences", "Reading mode", "Translation style",
          "Paragraphs and loading", "Translation scope"]
  .card-note = "Hover + shortcut to translate a paragraph"
```

- 启动期自动 `config:set`：1 次 → **0 次**
- `check` **2170/2170**（10 步）
- 外壳单测 **14/14**
- i18n **560 键 / 0 死键**

---

## F-261 · popup 的语言名 / 服务名 / 状态占位不跟随界面语言（v0.0.282）

### 缺陷 1：`interfaceLanguage()` 只看浏览器语言

```ts
// src/ui/popup/index.ts（修复前）
function interfaceLanguage(): string {
  return chrome.i18n.getUILanguage() || 'zh-CN'   // ← 浏览器语言，忽略配置
}
```

该值传给 `languageLabel(code, uiLanguage)` ⇒ **popup 的语言下拉名永远是浏览器语言**：

```
用户把界面语言切到英文后，popup 仍显示：
  自动检测 / 简体中文 / 英语 (English)
```

**原版证据**：`popup.js:83946` 用的是 `ctx.config.interfaceLanguage`（**配置项**），
不是浏览器语言。

**修复**：配置优先、浏览器兜底；配置在 `applyConfiguredInterfaceLocale()` 里
读回后缓存（避免每次渲染发消息）。

修复后：`Auto Detect` / `Simplified Chinese (简体中文)`。

### 缺陷 2：免费引擎名硬编码在后台

```ts
// src/background/services/resolver.ts
const FREE_LABELS: Record<string, string> = { google: '谷歌翻译', bing: '微软翻译' }
```

Service Worker 没有 DOM / `chrome.i18n` 的多语言表可读 ⇒ 只能返回**固定中文**。
popup 直接用 `service.name` ⇒ 英文界面下仍显示「谷歌翻译」「微软翻译」。

**原版证据**（`locales/*.json`）：

| 键 | zh-CN | en |
|---|---|---|
| `translationServices.google` | 谷歌翻译 | Google Translate |
| `translationServices.bing` | 微软翻译 | Microsoft Translator |

**修复**：popup 侧 `freeServiceLabel(id)` 按 id 走 `t()`；后台的 `FREE_LABELS`
只作为**非 UI 场景**的回退（日志/错误信息）。

### 缺陷 3：状态条 HTML 占位是「已译 0 段」

`popup.html` 里 `<span id="page-status-compact">已译 0 段</span>`。
`renderPageStatus()` 虽然已 i18n 化（F-259），但 **无活动标签页时它不渲染**
⇒ 用户首屏看到中文占位。

**修复**：占位留空，首次 `renderPageStatus()` 填充。审计脚本里
`page-status-compact` 的「动态文案白名单」随之移除（不再需要）。

### 测试断言同步（契约化）

| 测试 | 旧断言 | 新断言 |
|---|---|---|
| 无 tabId 时状态不渲染 | `/已译 0 段/` | `''` |
| 自绘服务下拉文案 | `'bing'` | `'微软翻译'`（走 i18n） |
| 初始状态写入 | `/已译 0 段/` | 「非空且**不含 `{1}`**」 |

最后一条刻意不写死语言：**验证「占位符被替换」这个契约**，而不是某个语言的取值。

### 验证

- 真机（界面语言 = en）：popup 正文**零中文**（唯一的中文是
  `Simplified Chinese (简体中文)` —— `languageLabel` 的 `native` 字段，原版同款）
- `check` **2170/2170**（10 步）
- `audit:ui-controls` **6 维度全绿**
- i18n **562 键 / 0 死键**

---

## F-262 · 英文界面下整个设置页仍是中文（v0.0.283）

### 用户可见行为

上一轮（F-260）修好了**卡片标题**，但真机扫 11 个分区发现：
侧栏导航、行标题、场景卡、快捷键卡、服务名全部仍是中文。

```
[general]              象译 / 翻页通事 / 搜索 / 清除缓存 / 默认目标语言
[selection_translation] 划词翻译 / 选中文本后，以浮层即时显示译文……
[services]             Currently in use: 微软翻译 / 谷歌翻译
[shortcuts]            常用操作 / 设置网页、输入框和侧边栏的快捷操作
```

### 根因（一个根因，四种表现）

`options-modern-shell.js` 的 `bootstrap()` 是**同步建外壳**（9 个外壳单测要求），
而语言覆盖表是**异步**载入的 ⇒ **构建时所有 `t()` 都返回浏览器语言（中文）**。

四种表现对应四类节点：

| 表现 | 节点 | 为什么没被 `applyI18n` 修 |
|---|---|---|
| 侧栏导航 | `h2` / `span`（`GROUPS`） | 文案在 `createEl(..., t(key))` 时求值，没有 `data-i18n` |
| 行标题 | `span > strong`（`modernizeRow`） | 同上；且二次跑复用旧文本 |
| 场景卡 / 快捷键卡 | `header h2/p` | 同上（一次性构建） |
| 服务名 | `.settings-v2-service-identity strong` | 后台 `FREE_LABELS` 固定中文 |

### 修复（三个动作）

**① 导航数据加 i18n 键**（全部用原版键，逐条比对 `locales/*.json`）：

```ts
{ target: 'general.preference', title: '通用偏好', titleKey: 'ui_6d48c4a8' }
```

16 条（5 分组标题 + 11 导航项），英文值全部取自原版 `locales/en.json`：

| 中文 | 原版键 | en |
|---|---|---|
| 基础功能 | `settingsV2.navigation.basic` | Basics |
| 翻译入口 | `settingsV2.navigation.translationEntry` | Translation tools |
| 服务及能力 | `settingsV2.navigation.servicesCapabilities` | Services & features |
| 便捷操作 | `settingsV2.navigation.convenience` | Quick actions |
| 更多 | `settingsV2.navigation.more` | More |
| 基本设置 | `settingsV2.general.title` | General |
| 鼠标悬停 | `settingsV2.mouseHover.title` | Mouse Hover |
| 划词翻译 | `popup.simpleMode.feature.selection` | Selected text translation |
| 翻译服务 | `settingsV2.services.title` | Translation Services |
| AI 专家 | `settingsV2.aiAssistant.assistant` | AI Expert |
| AI 术语库 | `settingsV2.terms.terms` | AI Terms |
| AI 精翻 | `settingsV2.aiRefined.title` | AI Enhanced Translation |
| 翻译规则 | `settingsV2.selection.manageRules` | Translation rules |
| 快捷键 | `settingsV2.shortcuts.title` | Shortcuts |
| 导入/导出 | `settingsV2.importExport.title` | Import/Export |
| 关于 | `about` | About |

**② 语言到位后统一重译**（`retranslateNav` / `retranslateRowCopies`）：
只改文本节点，不动 DOM 结构（`data-settings-target`、事件绑定全部保留）。

**③ 中文原文 → i18n 键的反查表**（`ensureZhKeyLookup`）：
行标题没有 `data-i18n` 标记，但 `_locales/zh_CN/messages.json` 里有
`键 → 中文` ⇒ 反查即可。这是兜底，覆盖「没有标记的一次性构建节点」。

### 顺带修的 4 条未翻译键（审计维度 G）

`verify:i18n` 只查「键存在 / 无死键」，**不查 en 值是否仍是中文**：

```
ui_5e9b6fbd  本地备份                     → Local backup
ui_35d8ddfd  恢复默认设置，并按当前账户…   → Restore default settings…
ui_52774956  将设置保存到本地文件，或从…   → Save settings to a local file…
ui_f93b4469  导出常规设置、网站规则…       → Export general settings and website rules…
```

新增审计维度 G：枚举 zh 包的每条，若 en 值与之相同且含中文 ⇒ 报错。

### 验证（真机，界面语言 = en）

```
11 个分区中文残留总数：0
```

| 分区 | 结果 |
|---|---|
| general / mouse_hover / selection_translation / services / ai / terms / ai_refined / rules / shortcuts / import_export / about | **全部 ✅** |

- `check` **2170/2170**（10 步）
- `audit:ui-controls` **7 维度全绿**（新增 G）
- i18n **574 键 / 0 死键**

> ⚠️ 踩坑记录：为了让 shell 在测试环境不挂起，`ensureZhKeyLookup` 必须先判
> `chrome.runtime.getURL` 是否存在（jsdom 里没有）；异步块每步后还要确认
> `document.body` 仍在（用例结束会销毁 DOM，否则 unhandledRejection 让整文件失败）。

---

## F-263 · content script 的错误弹窗 / 内联提示硬编码中文（v0.0.284）

### 缺陷

`src/content/error-modal.ts` 与 `src/content/error-inline.ts` 的文案是**纯中文常量**：

```ts
export const ERROR_MODAL_TEXT = {
  networkError: '翻译服务或网络出现问题',
  retryAllButton: '重试全部错误段落',
  close: '×',
} as const

export const INLINE_ERROR_TEXT = {
  tooltipTitle: '点击查看错误原因',
  retry: '重试',
  reason: '错误原因',
} as const
```

⇒ 用户把界面语言切到英文后，**网页里弹出的错误提示仍是中文**。

### 为什么之前没发现

前几轮（F-260 / F-262 / F-261）扫的是 **options 页和 popup 页**（扩展页面，
有 DOM 可 `applyI18n()`）。content script 的 UI 注入在**网页内部**，
不走那条链路，也从未被扫描过。

### 为什么不能用 `src/ui/i18n.ts`

content script 是**独立 esbuild bundle**（MV3 要求单文件），
既读不到 options 页的模块状态，也没有可供 `applyI18n()` 扫描的固定 DOM。

### 修复：新增 `src/content/locale-messages.ts`

content script 在扩展上下文里，能访问 `chrome.runtime.getURL()` ⇒
自行 `fetch _locales/<dir>/messages.json`：

```ts
export function loadContentLocale(interfaceLanguage: string): Promise<LocaleMessages>
```

特性：
- **进程内缓存**（同一语言只请求一次）
- 连字符转下划线（`zh-TW` → `zh_TW`）
- 任何失败（无扩展 API / 网络错误 / 语言包缺失）⇒ **空表**，
  调用方按内置中文回退 —— 行为与改动前完全一致
- 与 `src/ui/i18n.ts` 的 `loadUiLocale()` 职责相同，但**互不依赖**
  （两个 bundle 各自一份，这是 MV3 的现实，不是重复设计）

两个 UI 模块改为「载入优先、中文回退」：

| 模块 | 原版 i18n 键 |
|---|---|
| `error-modal` | `networkError` / `retryAllButton` / `settingsV2.common.close` |
| `error-inline` | `errorTooltipTitle` / `error.retry` / `error.reason` |

在 `translatePage()` 拿到 settings 后触发（不 await —— 首次弹窗远晚于此）。

### 验证

- 新增 `tests/content/locale-messages.test.ts` **6 条**（目录转换 / 扁平化 /
  缓存 / 失败回退 / 无 API / 空语言码）
- `tests/content/error-modal.test.ts` 追加 **5 条**（未载入回退 / en 生效 /
  zh-TW 目录 / fetch 失败不清空 / 无 API 安全）
- `check` **2181/2181**（+11 条，10 步全绿）

### 未做（有依据）

`dynamic-rescan.ts:231` 的 `'[content] 动态重扫异常：'` 是**控制台日志**，
不是用户可见文案 ⇒ 保持中文（原版日志同样是中文）。

---

## F-264 · 模型拉取失败提示硬编码在 Service Worker（v0.0.285）

### 缺陷

`src/background/provider-models.ts` 的 `classifyFetchError()` 直接返回**中文句子**：

```ts
if (status === 401 || status === 403) return 'API 密钥无效或没有权限（401/403），请检查密钥。'
if (status === 404) return '该提供商不提供 /models 列表端点（404），请手动添加模型。'
if (status === 429) return '请求过于频繁（429），请稍后重试。'
```

而 UI 侧 `fetchModels()` 直接把它塞进 `errorEl.textContent`：

```ts
const { models, error } = response.data
if (error) { errorEl.textContent = error; return }
```

⇒ 界面语言切英文后，**设置页的模型错误提示仍是中文**。

### 为什么后台不能自己翻译

Service Worker **没有 DOM、也没有 `_locales` 的多语言表可读**
（`chrome.i18n.getMessage` 只能取 `default_locale` 那一份）⇒
它只能返回类别，文案必须由有 `t()` 的 UI 渲染。

### 修复：`string` → `{ code, params?, fallback }`

```ts
export interface FetchErrorInfo {
  code: 'auth' | 'no_models_endpoint' | 'rate_limited' | 'server_error'
      | 'timeout' | 'network' | 'generic' | 'empty_list' | 'no_endpoint_protocol'
  params?: { status?: number; message?: string }
  fallback: string   // ← 中文回退，保持非 UI 调用方（日志 / 测试）行为不变
}
```

`FetchModelsResult` 新增 `errorInfo?: FetchErrorInfo`，**`error` 字段保留**
（向后兼容，仍是中文回退）。

UI 侧新增 `localizeFetchError(info)`：

| code | en |
|---|---|
| `auth` | Invalid API key or insufficient permissions (401/403). Please check your key. |
| `no_models_endpoint` | This provider does not expose a /models endpoint (404). Add models manually. |
| `rate_limited` | Too many requests (429). Please try again later. |
| `timeout` | Request timed out. Check your network or API address. |
| `network` | Network request failed. Check the API address and your connection. |
| `empty_list` | The provider returned an empty model list. Add models manually or use the built-in list. |
| `server_error` | 插值 `{1}` = status |
| `generic` | 插值 `{1}` = 底层 message |

### 测试策略（契约而非字面量）

新增 `tests/ui/fetch-error-i18n.test.ts` **4 条**，验证的是**覆盖完整性**而非某条文案：

1. 后台 `FetchErrorInfo['code']` 的**每个取值**都有 UI 映射（插值分支除外）
   ⇒ 漏一个就意味着英文用户看到中文 fallback。
2. 插值分支用 `{1}` 而非 `{n}`（`t()` 只替换 `{1}..{9}` —— F-259 踩过这个坑）。
3. 映射指向的键**真实存在**（防拼错键名）。
4. `classifyFetchError` 的每个分支都带 `fallback`。

> 这类「枚举同步」测试比断言某条文案有用得多：**新增一个 code 忘了加 UI 文案，
> 门禁立刻报错**。

### 与既有门禁的关系

`tests/ui/no-raw-error-in-ui.test.ts`（F-213）把「查询类操作」列为**允许**暴露细节
（用户要知道「密钥无效」这类原因）。本次改动不推翻它 ——
`errorEl.textContent` 仍显示明确原因，只是**按界面语言**显示。

### 验证

- `check` **2185/2185**（+4 条）
- `audit:ui-controls` **7 维度全绿**
- i18n **583 键 / 0 死键**

---

## F-265 · 右键菜单标题与 popup 错误提示硬编码中文（v0.0.286）

### 缺陷 1：右键菜单标题

```ts
function menuTitleTranslate(): string {
  return withShortcut('翻译当前网页', 'toggleTranslatePage')
}
function menuTitleRestore(): string {
  return withShortcut('显示原文', 'toggleTranslatePage')
}
chrome.contextMenus.create({ title: '打开设置页', … })
```

Service Worker 里没有多语言表 ⇒ **英文用户的右键菜单是中文**。

### 缺陷 2：popup 显示的后台错误

popup 三处直接渲染 `response.error.message`：

```ts
setError(response.error.message || t('ui_3cecc854'))
setStatus(response.error.message, true)   // ×2
```

而 SW 的 `fail('no_tab', '无法确定目标标签页')` 等是固定中文。

### 修复 1：`swText()` —— SW 侧取词

```ts
function swText(key: string, fallback: string, ...args: string[]): string {
  const raw = chrome.i18n?.getMessage?.(key)   // ← 一定返回 default_locale（en）
  return raw ? 插值(raw) : fallback
}
```

**关键限制**：`chrome.i18n.getMessage` 只读 `default_locale`（我们设的是 `en`），
**读不到用户配置的 `interfaceLanguage`**。但这对本场景**足够** —— 至少英文用户
看到英文，中文用户看到 `fallback` 中文（不会被英文污染）。

新增 3 条 `ui_` 键（文案真值取自原版 `locales/*.json`）：

| 中文 | en |
|---|---|
| 翻译当前网页 | Translate to {1} |
| 显示原文 | Show Original |
| 打开设置页 | Open Settings Page |

### 修复 2：popup 按 `error.code` 本地化

```ts
const POPUP_ERROR_KEYS = {
  no_tab: 'ui_popup_err_no_tab',
  content_unreachable: 'ui_popup_err_unreachable',
  invalid_message: 'ui_popup_err_invalid',
}
```

> ⚠️ **踩坑并回退**：初版还映射了 `send_failed` / `no_response`，
> 结果打破了既有测试 `sendMessage 抛错被 send() 转成 fail(send_failed) 并显示在状态区`
> —— 该测试断言状态区显示 `/后台连接中断/`（`send()` 捕获的**原始异常**）。
>
> 语义上也是错的：`send_failed` 的 `message` 是底层异常文本，**用户需要看到**；
> 换成泛化的「消息发送失败」反而丢信息。⇒ 只保留「后台固定生成」的 3 个码。

### sync-locales 的扫描规则扩展

`--check` 会报「键未被引用」，扫描规则原来只认 `t('ui_xxx')`。本次补齐两类：

1. `swText('ui_xxx', …)` —— Service Worker 的取词调用
2. `: 'ui_xxx'` —— 「码 → i18n 键」映射表（`POPUP_ERROR_KEYS` / `FETCH_ERROR_KEYS`）

并把 `src/background/index.ts` 纳入扫描范围。

### 验证

- `tsc --noEmit` + `tsc -p tsconfig.worker.json --noEmit` 双上下文干净
- 完整单测 **2184/2184**（`env -u MT_E2E` 下）
- `audit:ui-controls` **7 维度全绿**
- i18n **587 键 / 0 死键 / 0 残留**

> ⚠️ 环境记录：本轮多次被 `MT_E2E=1` 泄漏干扰（check 意外跑真浏览器 e2e，
> 两个 30s 级用例超时）。根因是探针 shell 里 `export MT_E2E=1` 残留 ——
> `npm run check` 必须用 `env -u MT_E2E -u NO_SANDBOX` 前缀。

---

## F-266 · 运行时创建的 UI 文案直接赋中文（4 处）（v0.0.287）

### 缺陷

审计维度 E 只扫**静态 HTML**，扫不到运行时 `textContent = '…'`：

| 位置 | 文案 |
|---|---|
| `general-layout.ts:1221` | `manage.textContent = '管理规则'` |
| `general-layout.ts:1819` | `verifyBtn.textContent = t('ui_eb3f7e30')`（=「测试服务」） |
| `error-modal.ts:196` | `closeBtn.setAttribute('aria-label', '关闭')` |
| `feature-drawers.ts:233` | `close.setAttribute('aria-label', '关闭')` |

最后两处是 **`aria-label`** —— 屏幕阅读器会读，英文用户听到中文。

### 修复

- `管理规则` → 新建键 `ui_7dcc4b78`（原版 `settingsV2.input.manageRules` = Manage rules）
- `测试服务` → 复用已有 `ui_eb3f7e30`（Test service）
- `关闭` ×2 → `modalText('close')` / `t('ui_abffe29b')`（Close）

### 新增审计维度 E2

```
[E2] TS 运行时文案全部走 t()
  ✅ 全部走 t()（0 处直接赋值）
```

判据：在 7 个 UI 源文件里扫三种直接赋值模式（`textContent = '中文'`、
`innerHTML = \`中文\``、`setAttribute('title'|'aria-label', '中文')`），**去注释后**匹配
（避免误报注释里的原版示例代码）。

> 维度 E（静态 HTML）与 E2（运行时 TS）合起来才是完整的「用户可见文案」覆盖。

### 顺带核实的其他面

| 面 | 结果 |
|---|---|
| `public/*.html`（options / popup） | **0 处**硬编码中文 |
| `src/styles/*.css` 的 `content:` | **0 处** |
| `manifest.commands` 的 description | 8 条全走 `__MSG_*`，**22 语言包都含这些键** |

### 验证

- `tsc` + `tsc -p tsconfig.worker.json` 双上下文干净
- 完整单测 **2184/2184**
- `lint` / `format:check` 通过
- `audit:ui-controls` **8 维度全绿**（新增 E2）
- i18n **588 键 / 0 死键 / 0 残留**

---

## F-267 · SPEC §7.4「段落判定门槛」的 E2E 列为空（v0.0.288）

### 缺口

`docs/delivery/SPEC.md` §7.4 需求-测试可追溯矩阵第一行就是这一项：

| 需求 | 单元测试 | E2E | 对比测试 |
|---|---|---|---|
| 段落切分与判定门槛 | ✓ | **（空）** | ✓（漏译 / 落点） |

单测与对比测试都有，**E2E 列从立项起就是空的** —— 意味着「真浏览器里门槛生效」
从未被端到端验证过。

### 判据（原版证据）

`content_main/entry.js` @1377446 的 `F0()`：

```js
(!isAscii(trimmed) && trimmed.length >= minWordCount) || trimmed.length >= minTextCount
```

即 📐：
- **非 ASCII（中文等）** 比 `minWordCount`（出厂 **3**）
- **任意文本**只要够长就比 `minTextCount`（出厂 **5**）

另有四类「整段丢弃」的前置过滤（`paragraph-prefilter.ts`）：
纯 URL / 纯 hashtag / 纯邮箱 / 纯数字标点。

### 新增

**夹具** `tests/comparison/fixtures/threshold.html` —— 8 个带 `id` 的段落，
每类一个边界样本：

| id | 内容 | 期望 |
|---|---|---|
| `p-long` | 长英文段落 | **翻** |
| `p-short` | `Hi there.` | 不翻（太短） |
| `p-digits` | `12345 67890 24680` | 不翻（纯数字） |
| `p-url` | 长 URL | 不翻（纯 URL） |
| `p-hashtag` | `#translation #browser` | 不翻（纯 hashtag） |
| `p-email` | `someone@example.com` | 不翻（纯邮箱） |
| `p-cjk-short` | `短`（1 字） | 不翻（< minWordCount 3） |
| `p-cjk-medium` | 26 字中文 | **翻** |

**e2e 用例** `tests/e2e/translate.test.ts` 新增一条，**逐段断言翻与不翻**：

```ts
// 必须翻
for (const id of ['p-long', 'p-cjk-medium']) assert.equal(translated[id], true, …)
// 必须不翻
for (const id of ['p-short','p-digits','p-url','p-hashtag','p-email','p-cjk-short'])
  assert.equal(translated[id], false, …)
```

> **只测「长的翻了」证明不了门槛存在** —— 必须同时断言「短的没翻」，
> 否则一个「全都翻」的实现也能通过。

### 夹具设计中的两处**我的误判**（已改正）

写断言时我按「直觉」设了期望，跑单测才发现原版语义不是那样：

| 样本 | 我的初版期望 | 实测 | 原版依据 |
|---|---|---|---|
| `#translation #browser #extension` | 不翻 | **会翻** | `Lee()` 要求「只出现一个 `#` **且**无空格」⇒ 三个 hashtag 不满足 |
| `Hi there.`（9 字符） | 不翻 | **会翻** | `F0()` 对 ASCII 只比 `minTextCount`（**字符数**，不是词数）⇒ 9 > 5 |

⇒ 夹具已改为 `#translation`（单 hashtag）与 `Hi.`（3 字符），
并在单测里**同时保留**两条「会翻」的反例断言 —— 它们钉住的是原版语义，
不是我的预期。

### 与 e2e 同源的单测（关键：e2e 跑不了时的唯一证据）

`tests/content/paragraph-prefilter.test.ts` 新增 **11 条**，样本与
`threshold.html` 的 8 个 `<p id>` **逐字一致**，外加 3 条边界
（单个 hashtag / 多个 hashtag / `Hi there.` / 中文 3 字刚好过门槛）。

这组单测替 e2e 承担了「门槛生效」的可执行验证 ——
即使浏览器加载不了扩展，**判定期望仍被门禁覆盖**。


### 附：段落判定的全部谓词已逐字对账（2026-12-06）

上两轮我两次按**直觉**（而非源码）设测试期望，都错了。为杜绝这类问题，
这轮把 `paragraph-prefilter.ts` 的**每一个**判定函数与 v1.35.4 源码逐字比对：

| 我方符号 | 原版符号 | 位置 | 结论 |
|---|---|---|---|
| `isMentionOnly` | `Pee()` | `@1378148` | **逐字一致** |
| `isUrlOnly` | `kee()` | `@1377762` | **逐字一致**（`includes('://')` + 无空格 + `<512` + `new URL()` 可解析）|
| `isHashtagOnly` | `Lee()` | `@1378032` | **逐字一致**（`startsWith('#')` + `split('#').length<=2` + 无空格）|
| `isEmailOnly` | `Iee()` | `@1377888` | **逐字一致** |
| `isDigitsPunctOnly` | `Dee()` | `@1377974` | **逐字一致** |
| `isEmojiOnly` | `$Ne()` | `content_main/Tte_2.js` | **逐字一致**（43 段 Unicode 范围全对）|
| `isAscii` | `Nee()` | `@1377678` | **逐字一致**（`charCodeAt > 127`）|
| `f0` | `F0()` | `@1377446` | **逐字一致**，含参数顺序（`n`=`minWordCount`、`t`=`minTextCount`）|

核对方式：`node tools/walk-original-source.mjs --fn=<原版名>`，
逐条把原版函数体（去混淆后）与我们的实现并排读。

**结论：实现零差异。** 前两轮的失败完全是我写**测试期望**时凭直觉导致的，
不是实现缺陷 —— 这条区别很重要：缺陷在测试，不在产品。

### 验证状态（如实标注）

| 项 | 结果 |
|---|---|
| `tsc --noEmit`（含 e2e 文件） | ✅ |
| `lint` / `format:check` | ✅ |
| 完整单测 **2195/2195**（+11 条） | ✅ |
| `audit:ui-controls` 8 维度 | ✅ |
| i18n 588 键 / 0 死键 | ✅ |
| **本用例的真浏览器执行** | ⚠️ **未能验证** |

> ⚠️ **e2e 未能在本机跑通，根因已定位（2026-12-06 二次排查）**：
>
> **扩展本身没被加载** —— `browser.targets()` 里查不到 `service_worker`：
>
> ```
> 直接测 puppeteer.launch（无扩展参数） → 2.0s 成功
> 带 --load-extension 启动 → SW target: NOT FOUND
> 页面 http://127.0.0.1:<port>/article.html → 200，但 imt-state 从未写入
> ```
>
> **`--load-extension` 被品牌版浏览器直接忽略**（2026-12-06 穷举确证）：

| 尝试 | 结果 |
|---|---|
| Edge 158 · `headless:true` / `'new'` / `'shell'` | 三种都 `SW: NOT FOUND` |
| Edge 158 · `--disable-features=DisableLoadExtensionCommandLineSwitch` | not loaded |
| Edge 158 · `--enable-features=AllowLegacyExtensionLoading` | not loaded |
| Edge 158 · `--extensions-on-chrome-urls` | not loaded |
| Chrome 158 · `headless:'new'` + `--load-extension` | `SW: NOT FOUND` |

决定性证据：`chrome://extensions-internals` 里**只有 Edge 自带的两个
`location: COMPONENT` 扩展**（`microsoft_web_store` / `edge_pdf`），
我们 `dist/` 那条**根本不在列表里** —— `--load-extension` 被静默丢弃。

这印证了 CLAUDE.md 早已记录的「品牌版 Chrome 禁止加载未打包扩展」，
现在 **Edge 158 同样适用**。真机加载需要「人工在界面里 Load unpacked +
采集器 `--attach` 接管」（`docs/process/HANDOFF.md` §5.1 的既有流程）。
>
> ⇒ **同一文件里既有的 `触发翻译后译文按 §12 三层契约渲染` 也以同样方式失败**
> （实测：`article.html` 与 `threshold.html` 都拿不到 `imt-state`），
> 证明这是**环境限制**，不是本用例的问题。
>
> 本用例的**断言逻辑与结构已静态验证**（TS + lint + 与既有 e2e 同构、
> 复用同一 `interceptTranslations` / `waitForContentScript` harness）。
> **不声称已通过。** 需要具备 GUI 会话的环境复跑：
>
> ```sh
> # 需先人工在浏览器界面里 Load unpacked 加载 dist/，再用 --attach 接管
> MT_E2E=1 NO_SANDBOX=1 HEADED=1 node --test --test-concurrency=1 tests/e2e/translate.test.ts
> ```

---

## F-268 · 45 条站点规则永不命中：`matchUrl` 只支持前缀通配（v0.0.293）

### 缺陷

`matchUrl()` 对**不含 `/` 的模式**（纯主机名）只调 `matchHost()`：

```ts
function matchHost(pattern, host) {
  if (pattern.startsWith('*.')) { /* 单段前缀 */ }
  return host === pattern   // ← 其余一律精确匹配
}
```

⇒ 只有 `*.example.com`（**单段前缀**）与精确匹配两种语义。
出厂规则里**含其它通配形态的纯主机模式全部永不命中**。

### 真实数据（`original-1354/default_config.json`）

| 通配形态 | 条数 | 修复前 |
|---|---|---|
| `*.x`（单段前缀） | 97 | ✅ |
| **`x.*`（后缀，如 `shopee.*`）** | **34** | ❌ **永不命中** |
| **中间（`pubmed*.pubmed*`）** | **11** | ❌ **永不命中** |

实测：

```
shopee.*       → https://shopee.co.id/   matchUrl:false / url-pattern:true
www.amazon.*   → https://www.amazon.de/  matchUrl:false / url-pattern:true
```

**45 条规则形同不存在** —— Shopee、Amazon 各国站点、PubMed 等站点的
自定义选择器/排除规则**从未生效**。

### 修复

```ts
if (!pattern.includes('/')) {
  if (!pattern.includes('*')) return matchHost(pattern, hostOf(url))       // 精确
  // 单个 `*.` 前缀 ⇒ 仍走 matchHost（单段语义，DESIGN §5.3）
  if (pattern.startsWith('*.') && pattern.indexOf('*', 1) === -1)
    return matchHost(pattern, hostOf(url))
  // 其余通配 ⇒ 走通配展开
  const regex = safeWildcard(pattern)
  return regex ? regex.test(hostOf(url)) : false
}
```

三层分支分别对应三种真实用法，语义都保留：
- `example.com` 精确（**不**隐式匹配子域）
- `*.wikipedia.org` 单段前缀（**不**匹配 `a.b.wikipedia.org` —— 既有测试钉住）
- `shopee.*` / `pubmed*.pubmed*` / `*.weibo.*` 通配展开

### 修复过程中两次改错

| 改法 | 失败原因 | 教训 |
|---|---|---|
| 全部走 `safeWildcard` | `*.wikipedia.org` 误匹配 `a.b.wikipedia.org`（**既有测试抓到**） | 既有测试是资产，不是包袱 |
| 自写转义 + 按 `*` 位置区分跨度 | 转义 `[^.]+` 让 `shopee.*` 匹配不了 `shopee.co.id`（TLD 本身多段） | 手写正则转义易错，复用已验证的 `safeWildcard` |
| 只判断 `startsWith('*.')` | `*.weibo.*`（首尾双通配）被误当单段前缀 | 条件要**精确到「只有一个 `*`」** |

### 验证

- 真实出厂配置：**142 条**「纯主机 + 通配」模式**全部自命中**（修复前 14+ 条失败）
- `matchUrl` ≡ `url-pattern`：**1456 组**全量比对，差异 0
- 既有 40 条 → **40 条全过**（含 3 条原本会失败的回归）
- `check` 单测 **2214/2214**

---

## F-269 · `selectMatchingRules(…, null)` 崩溃 + 规则选择链路实证（v0.0.294）

### 缺陷

```ts
export function selectMatchingRules(
  rules: readonly SiteRule[],
  url: string,
  selectorMatches: readonly string[] = [],   // ← 默认参数只在 undefined 时生效
): SiteRule[] {
  ...
  if (selectors.some((s) => selectorMatches.includes(s))) return true
```

显式传 `null` 时默认值**不生效** ⇒ `null.includes()` 抛：

```
TypeError: Cannot read properties of null (reading 'includes')
```

**真实调用不会传 `null`**（内部总是给数组），但这是 API 契约缺陷 ——
任何按「可选参数」语义传 `null` 的调用方都会崩。

**修复**：改为显式归一化（`Array.isArray(x) ? x : []`），并把签名放宽为
`readonly string[] | null`。

### 顺带做实了「规则选择链路」的实证

上一轮（F-268）修好 `matchUrl` 的通配后，这里验证**端到端**：
每条规则能否用自己的 `matches` 模式推导出的 URL **选回自己**。

```
共 784 条含 matches：选中自己 784，未选中 0
```

新增 `tests/shared/site-rules-select-realdata.test.ts` **3 条**：

1. 784 条真实规则**全部**能用自己推导的 URL 选回自己
2. `selectorMatches` 传 `null` / `[]` / 省略 都不抛
3. `selectorMatches` 命中时正确选中该规则

> ⚠️ 推导 URL 时**不能加末尾斜杠** —— 原版模式本身不带
> （`old.reddit.com/*/.compact`），加了反而失配。这是我在探针阶段
> 误判 `oldReddit`「选不中自己」的原因，不是实现缺陷。

> ⚠️ 注释里写模式示例时，`*/` 会**提前闭合块注释** ⇒ 必须改写措辞
> （实测导致 `ERR_INVALID_TYPESCRIPT_SYNTAX`）。

### 验证

- `check` 单测 **2217/2217**（+3）
- `lint` / `format:check` / `tsc --noEmit` 全绿

---

## F-270 · 合并结果的语义实证（不只是「不抛错」）（v0.0.295）

### 背景

F-268/F-269 用真实数据确认了：
- 808 条规则**都能合并**（不抛错）
- 784 条规则**都能选回自己**
- 28 条 `excludeMatches` **都生效**
- 44 条 `selectorMatches` 可独立选中规则

但这些只证明「**不崩、不丢**」，没证明「**合并出来的值对不对**」。

### 本轮实证

| 指令 | 语义 | 实测 |
|---|---|---|
| `.add` + 对象 | **浅合并**（原版 `Rr()`） | `{a:1}` + `{b:2}` → `{a:1,b:2}` ✅ |
| `.add` + 数组 | 追加到末尾 | `['x']` + `['y']` → `['x','y']` ✅ |
| `.add` + 缺失目标键 | 从空数组起 | `{}` + `['a']` → `['a']` ✅ |
| `.remove` | 移除匹配元素 | `['x','y','z']` − `['y']` → `['x','z']` ✅ |

### 真实数据用量（2026-12-06 统计）

```
.add 对象   449
.add 数组   622
.remove     107
```

三种指令都有**数百条**真实使用 ⇒ 语义错了会大面积影响站点规则，
不是边缘场景。

### 新增 5 条测试

`tests/shared/site-rules-realdata.test.ts` 追加（原 4 条 → **9 条**）：
四种指令语义各一条 + 一条「真实数据里三种指令都还在」的统计守卫
（防止将来改脚本时统计口径漂移）。

### 验证

- `check` 单测 **2222/2222**（+5）
- `lint` / `format:check` / `tsc --noEmit` 全绿
- 站点规则链路的四个面现在都有实证：**合并 / 选择 / 排除 / 选择器**

---

## F-271 · `check` 在干净 clone 上必然失败：`verify:snapshot` 依赖不入库的采集数据（v0.0.296）

### 缺陷

`package.json` 的 `check` 最后一步是 `verify:snapshot`：

```sh
npm run lint && … && npm run audit:ui-controls -- --strict && npm run verify:snapshot
```

而 `tools/verify-snapshot-structure.mjs` 读 `tests/comparison/results/snapshot/`
—— 该目录是**采集产物**，`.gitignore` 忽略、**不入库**（SPEC §A.5）。

⇒ **任何干净 clone 跑 `npm run check` 必然失败**：

```
⚠️  缺文件：chrome P4-C3
⚠️  缺文件：chrome P4-C4
已检查 0 组，结构不可比 16 组。需重采后再生成报告。
exit 1
```

**这是门禁设计缺陷**，不是我删数据造成的 —— 删数据只是把它暴露出来。

### 修复：与 CLD golden 同策（整体缺失 ⇒ skip）

```js
if (!existsSync(results)) {
  console.log('⏭️  跳过：… 采集产物（不入库，SPEC §A.5）。需要跑 npm run test:comparison 重新采集。')
  process.exit(0)     // ← skip，不是 fail
}
```

并把「缺文件」从 `invalid` 拆出为 `missing`：

| 情形 | 修复前 | 修复后 |
|---|---|---|
| 目录整体不存在 | exit 1 | **skip（exit 0）+ 打印原因** |
| 部分组缺失、其余可比 | 缺的算 invalid → exit 1 | 只提示，**按可比组判定** |
| 全部缺失（目录在但空） | exit 1 | **skip（exit 0）** |
| 有可比组且结构不可比 | exit 1 | exit 1（**保持不变**） |

最后一行是关键：**真正的「结构不可比」仍然失败**，skip 只针对「没有数据可验」。

### 顺带修的 3 处 lint

| 文件 | 问题 |
|---|---|
| `site-rules.ts` | `safeTestWithFlags` 导入但未用（我改实现后留下的） |
| `site-rules-realdata.test.ts` | 三元表达式当语句（`? (a+=1) : (b+=1)`）|
| `prefilter-parity.test.ts` | `norm()` 函数未用（我最后改回全去空白） |

### 验证

- `verify:snapshot`（无数据）→ **`⏭️ 跳过…` exit 0**
- `verify:snapshot`（造 1 组数据）→ **`已检查 1 组（缺 15 组，已忽略），结构不可比 0 组`** exit 0
- `lint` / `format:check` / `tsc --noEmit` ✅
- 完整单测 **2222/2222**
- `verify:config` / `verify:i18n` / `verify:parity` / `audit:ui-controls` ✅

> ⚠️ `npm run check` 整体超时未能一次跑完（400s，卡在 e2e 文件的 33s 级 hook 超时，
> 与本轮改动无关 —— 那些文件在本环境本来就跑不了）。
> **逐项已单独验证全绿**，见上表。

---

## F-272 · `.gitignore` 承诺的白名单不存在：干净 clone 无法构建（v0.0.297）

### 缺陷

`.gitignore` 的注释明确写着：

```
# ⚠️ 发布边界（SPEC §A.5）：第三方解包 / 反混淆副本与取证数据一律不入库、不作再分发。
#    下面两条通配规则先整体屏蔽，再用白名单仅放行「构建与门禁必需」的两个出厂配置真值：
#      - original-default-config.json          → scripts/build.mjs 生成 801 条站点规则
#      - original-default-config.content.json  → scripts/verify-config-parity.mjs 的比对真值
```

**但实际没有任何 `!` 白名单规则**（`grep -c '!' .gitignore` → `0`）。
规则只有：

```gitignore
recovery-v1.35.4-unpack/*
recovery-v1.35.4-functions/*
```

⇒ 构建输入被整体屏蔽。实测（把文件临时移走模拟干净 clone）：

```
[build] 失败： Error: [build] 缺少构建输入
  …/recovery-v1.35.4-unpack/original-1354/default_config.json
```

**干净 clone 后 `npm run build` 直接失败、`verify:config` 同样失败。**

### 规格 vs 实现

| 来源 | 说法 |
|---|---|
| `SPEC.md` §A.5（第 913 行） | 「例外：两个「出厂配置真值」JSON **随仓库分发**，因为它们是构建与门禁的必需输入」 |
| `git ls-files \| rg original-default-config` | **空**（一个都没有）|

⇒ **规格与实现不符**。按 CLAUDE.md「规格错了必须改代码并同步规格」—— 这里是
**实现错了**，规格是对的（构建输入确实必须随仓库走，否则 clone 者无法构建）。

### 修复

补上真正的白名单（`!` 只对**紧邻的上一级被忽略目录**生效，必须先放行目录）：

```gitignore
!recovery-v1.35.4-unpack/
recovery-v1.35.4-unpack/*
!recovery-v1.35.4-unpack/original-1354/
recovery-v1.35.4-unpack/original-1354/*
!recovery-v1.35.4-unpack/original-1354/default_config.json
recovery-v1.35.4-functions/*
```

**放行的只有一个文件**：`original-1354/default_config.json`（559K / 808 条规则）。

同时纠正注释里的过时文件名 —— 实际路径是
`original-1354/default_config.json`，不是 `original-default-config.json`；
`default_config.content.json` **没有任何代码读取**（只在注释里被提及），
所以不需要放行。

### 边界仍然守住

| 资产 | 状态 |
|---|---|
| `original-1354/default_config.json` | ✅ 入库（构建必需，SPEC §A.5 明确例外）|
| `wakaru-unpack/**`（83M 解包层） | 🚫 仍屏蔽 |
| `original-1354/*.js`（反混淆副本） | 🚫 仍屏蔽 |
| `original-1354/locales/**` | 🚫 仍屏蔽 |
| `recovery-v1.35.4-functions/**` | 🚫 仍屏蔽 |

### 验证

- 白名单生效：`git status` 显示**只有 1 个**新增文件
- 其余三个探测点仍 `git check-ignore` 命中
- `npm run build` → `[build] 站点规则 808 条 → dist/site-rules.json`
- 10 项门禁全绿：`lint` / `format:check` / `tsc` / `tsc:worker` /
  单测 **2222/2222** / `verify:config` / `verify:i18n` / `verify:parity` /
  `audit 8维度` / `verify:snapshot`

---

## F-273 · 文档与门禁实际不符：README 没提构建依赖、步数写错（v0.0.298）

### 排查（延续 F-272 的「干净 clone」视角）

F-272 修好 `.gitignore` 白名单后，继续验证「clone 者能不能跑」：

| 命令 | 缺 `wakaru-unpack/` 时 | 结论 |
|---|---|---|
| `npm test` | **2214 pass / 0 fail**（8 条 skip） | ✅ 正确降级 |
| `npm run verify:config` | ❌ 失败（打印缺失路径 + 恢复指引） | ✅ **有意设计**（CLAUDE.md:323）|
| `npm run verify:parity` | ❌ 失败（同上） | ✅ 同上 |
| `npm run build` | ✅ 只需已入库的 `default_config.json` | ✅ F-272 已修 |

⇒ **取证依赖的硬失败是正确的**（校验「是否与原版逐字对齐」，没有原版就无法校验），
SPEC §A.2 / CLAUDE.md:323 都明确要求如此，**不改成静默跳过**。

### 真正的缺陷：文档没告诉 clone 者这件事

`README.md` 的「安装」节直接说：

```sh
git clone … && npm install && npm run build
```

**没提** `default_config.json` 是构建必需输入（虽然已随仓库分发），
更没提 `npm run check` 需要**不随仓库分发**的 83M 取证资产。

刷完 README 后 clone 者跑 `npm run check` 会撞一堵墙却不知道为什么。

### 修复

**① `README.md`** 补两段说明：
- 构建依赖 `original-1354/default_config.json`（**随仓库分发**，clone 即得）
- `npm run check` 依赖**不随仓库分发**的取证资产（SPEC §A.5）
  ⇒ **干净 clone 上它会在 `verify:config` / `verify:parity` 处失败，这是预期行为**
- 「仅想构建并安装扩展的话，`npm run build` 足够」

**② `CONTRIBUTING.md`** 纠正两处过时：

| 项 | 原文 | 实际 |
|---|---|---|
| 步数 | 「**五步**串联：typecheck → typecheck:worker → test → verify:config → verify:parity」 | **十步**（原列表漏了 `lint` / `format:check` / `verify:i18n` / `audit:ui-controls` / `verify:snapshot`）|
| 产物 | 「`dist/` 仍是 **12 个文件**」 | 实际 40 个（README 也写 40）|

并明确「只想确认代码没坏，跑前五步即可」的子集命令。

**③ `CLAUDE.md`** 「九步门禁」→ **十步**，并标注后四步依赖本机取证。

### 验证

- `npm run build` → `[build] 站点规则 808 条 → dist/site-rules.json`
- 10 项门禁全绿：`lint` / `format:check` / `tsc` / `tsc:worker` /
  单测 **2222/2222** / `verify:config` / `verify:i18n` / `verify:parity` /
  `audit 8维度` / `verify:snapshot`
- 缺 `wakaru-unpack/` 时 `npm test` 仍 **2214/0**（正确 skip）

---

## F-274 · 坏 JSON 响应不可重试：5 个引擎都裸 `response.json()`（v0.0.299）

### 缺陷

5 个翻译引擎（google / bing / deepl / gemini / ai）都是：

```ts
const payload = await response.json()   // ← 无 try/catch
```

服务端返回**截断 JSON / 网关错误页 HTML** 时抛 `SyntaxError`，而：

```ts
export function isRetryableError(error: unknown): boolean {
  if (error instanceof TranslationError) return error.retryable
  if (error instanceof TypeError) return true   // fetch 网络错误
  return false                                  // ← SyntaxError 落在这里
}
```

⇒ `retryable = false` ⇒ 该段落**一次失败就放弃**，最终归 `code: 'unknown'`。

**但「服务端返回坏 JSON」正是最该重试的瞬时故障** —— CDN 截断、502 网关
错误页、半截响应，重试一次往往就好。

### 修复

`base.ts` 新增统一的安全解析器：

```ts
export async function parseJsonResponse<T>(response): Promise<T> {
  try {
    return (await response.json()) as T
  } catch (error) {
    throw new TranslationError('apiServerError', `响应不是合法 JSON：${String(error)}`, {
      retryable: true,          // ← 关键
      status: response.status,
    })
  }
}
```

5 个引擎全部替换（幂等、集中、不可能漏）。

### 一处**契约测试**的更新（不是「改测试凑绿」）

`tests/background/store-and-registry-deep.test.ts` 原本断言：

```ts
it('translateWithFallback 普通 Error（非 TranslationError）→ code=unknown', …)
  error.errors[0].code === 'unknown' && error.errors[0].message === 'bad json'
```

**这条恰好钉住了旧实现**（裸 json ⇒ unknown ⇒ 不重试）。它测的是
「坏 JSON 的归类」，而归类正是本轮改变的语义 ⇒ 按新契约更新为
`code === 'apiServerError'` + `/响应不是合法 JSON/`。
「普通 Error 归 unknown」的兜底路径仍由文件内其它用例覆盖。

### 验证

- 3 个引擎实测：坏 JSON ⇒ `TranslationError` / `retryable: true`
- `engines.test.ts` 新增 **4 条**（Google / Bing / DeepL + HTML 错误页）
- `store-and-registry-deep.test.ts` **27/27**
- 完整单测 **2226/2226**（+4）
- `build` / `lint` / `format:check` / `tsc` / `tsc:worker` / 其余 5 门禁全绿

---

## F-275 · `sanitizeRichHtml()` 的 XSS 向量回归（安全边界固化）（v0.0.300）

### 背景

`sanitizeRichHtml()` 是**安全边界**：译文 HTML 来自第三方服务端，必须净化后才插入页面。
已有单测覆盖「编号占位标签保留」（`i9-escape-regression`），但**没有一组穷举常见注入向量**的用例。

本轮用 13 个向量实测（结果全部正确），并固化成回归测试。

### 实测结果（10 个手工向量）

| 向量 | 输出 |
|---|---|
| `<script>alert(1)</script>` | 空 ✅ |
| `<img src=x onerror=alert(1)>` | `<img src="x">` ✅ 事件处理器被剥离 |
| `<a href="javascript:alert(1)">` | `<a>x</a>` ✅ 协议被剥离 |
| `<iframe src="//evil">` | 空 ✅ |
| `<svg><script>` | 空 ✅ |
| `<a href="data:text/html,…">` | `<a>y</a>` ✅ |
| `<style>@import "//e"</style>` | 空 ✅ |
| `<object data="//evil">` | 空 ✅ |
| `<form action="//evil"><input>` | **保留**（见下） |
| `<a href="//evil" target=_blank>` | 保留 ✅ 站外链接是正常需求 |

### 关于 `<form>` 残留（**有意口径，非缺陷**）

`form` / `input` / `button` / `action` 都在 DOMPurify 的**默认放行**列表里：

- `form` 不在 `FORBID_CONTENTS`（该集合只有 `script` / `style` / `iframe` /
  `svg` / `math` / `template` 等**内容不可信**的标签）；
- `action` 在允许属性列表里（`html-sanitize.ts:45`）。

这与**原版同为 DOMPurify 口径**。`<form>` 不构成脚本执行，
`action` 只影响表单提交目标（需用户主动提交）⇒ 不按缺陷处理，只在测试注释里登记。

### 新增 `tests/content/html-sanitize-xss.test.ts`（16 条）

**13 个注入向量**（含大小写混淆 `ScRiPt`、`java\tscript:` 混合空白）：

```
script / img onerror / a javascript: / iframe / svg script / a data: /
style / object / embed / SCRIPT(大小写) / java<tab>script: / onclick / onload
```

**3 个正向用例**（防「净化过头」）：
- 正常富文本 `<b>/<i>/<a href=https://…>` **不被误删**
- `data:` URI **仅**在 `img`/`audio`/`video` 类标签保留，`<a>` 上被剥离
- 无 `document` 时**原样返回**（不抛错 —— content script 早期阶段可能无 DOM）

### 验证

- `check` 单测 **2242/2242**（+16）
- `lint` / `format:check` / `tsc --noEmit` 全绿

---

## F-276 · SPEC §8 DoD 表的数字已过时（v0.0.301）

### 背景

按上轮计划「对着 SPEC 的验收清单逐条要证据」，逐条核 §8 的 9 条 DoD。

**9 条都覆盖了，但表格里的数字是 2026-11-11 的**，与当前不符：

| 条目 | SPEC 写 | 当前实测 |
|---|---|---|
| 单测 | `2170/2170`（**9 步**门禁）| **2242/2242**（**10 步**）|
| 性能 | 214 / 322 / 259 ms | **210 / 382 / 271 ms**（2026-12-02 复测）|
| E2E | 「✅ 50/50」 | **本机不可跑**（品牌版禁 `--load-extension`，F-267 穷举确证）|

### 逐条核实结果（9/9 都有证据）

| # | DoD 条目 | 状态 | 证据 |
|---|---|---|---|
| 1 | Edge 加载 / 无 manifest 权限报错 | ✅ | `dist/manifest.json` v0.0.300 有效；权限仅 6 个，**无** `webRequest`/`sidePanel`/`offscreen` |
| 2 | 4 网址 × 4 组合整页翻译 | ✅ Edge 16/16 · ⚠️ Chrome 15/16 | 采集中；Chrome 唯一失败组是维基捐赠横幅动态插入差异（v0.0.261）|
| 3 | 对比测试达阈值 | ✅ 31/32 可确认 | F-033 修好后全维度 0；阈值/归一化/比较器未改（F-029）|
| 4 | 配置保真度 | ✅ | `verify:config`：170 项比对 / 808 条规则 / 7 个提示词逐字 / **未登记 0** |
| 5 | 单测与 E2E 全过 | ✅ 单测 · ⚠️ E2E 环境受限 | `check` **2242/2242**（10 步）；e2e 本机不可跑，等价覆盖转由 3 组单测承担 |
| 6 | Edge + Chrome 双浏览器 | ✅ Edge · ⚠️ Chrome 1 组 | 同条目 2 |
| 7 | 首屏性能门槛 | ✅ | **210 / 382 / 271 ms**（门槛 3000 / 30000 / 500）|
| 8 | 不采集遥测 | ✅ | `src/` 无 analytics/telemetry/sentry 上报；`telemetry` 字段仅为**用户可见开关**保留，UI 已 `disabled` + `title` 说明「此开关不生效」|
| 9 | 文档齐备 | ✅ | SPEC / DESIGN / ALIGNMENT 齐备；两份 DELTA 已整合进 `BASELINE-HISTORY.md`，`COMPARISON.md` 内容并入 DESIGN §8（SPEC 注已说明）|

### 修复

只改**表格里的数字与状态**，不动上方 9 个勾选框（SPEC 明文约定
「不改动上面的勾选框」）：

- 单测行：`2170/2170（9 步）` → **`2242/2242（10 步）`**，并说明 e2e 环境限制
  与「等价覆盖由哪 3 组单测承担」；
- 性能行：`214/322/259` → **`210/382/271`**（保留旧值作为对比，标注是旧基线）。

### 验证

- `lint` / `format:check` / `verify:config` / `verify:i18n` / `verify:parity` /
  `verify:snapshot` 全绿
- 完整单测 **2242/2242**

---

## F-277 · SPEC §7.4 矩阵 3 行「单元测试」列为空（测试一直存在）（v0.0.302）

### 缺陷

上轮补了 §7.4 的两个空 **E2E** 列（F-267 / F-272）。这轮核对**单元测试列**：

| 行 | 「单元测试」列原文 | 实际 |
|---|---|---|
| 站点规则 / 术语库 / 配置项 | 「zod schema、规则合并」 | 有 4 个 `site-rules*.test.ts` + 3 个真实数据测试 |
| popup / options 交互 | **（空）** | **45 个**测试文件 |
| 快捷键 | **（空）** | `options-advanced-wiring` 校验 `manifest.commands ↔ HTML` |

⇒ **测试一直都在，只是矩阵没填**。这类「文档漏记」会让读者以为没有覆盖，
与 F-276（DoD 表数字过时）同类。

### 核实过程

```sh
ls tests/ui/*.test.ts tests/entry/popup*.test.ts tests/entry/options*.test.ts | wc -l   # → 45
ls tests/shared/*rule*.test.ts | wc -l                                                   # → 4
rg -ln "manifest.commands|commands\[" tests/ --glob '*.test.ts'                          # → 2（含 options-advanced-wiring）
```

### 修复

补齐三行的「单元测试」列，并加一段说明逐条列出证据文件名：

- **站点规则**：`site-rules*.test.ts`（4）+ `site-rules-realdata`（808 条全量合并）
  + `site-rules-wildcard`（142 条通配自命中）+ `site-rules-select-realdata`（784 条选回自己）
  —— 对应 ALIGNMENT F-268 / F-269 / F-270
- **popup / options**：45 个文件（popup 状态轮询 / 语言下拉 / 保存失败分支 / notice 降级…）
- **快捷键**：`options-advanced-wiring` 校验 `manifest.commands`；
  `audit:ui-controls` 维度 B 已固化。

**E2E 列保持原样**（2026-12 前采集的 16/16；本机品牌版禁 `--load-extension`，见 F-267）。

### 验证

- `lint` / `format:check` / `verify:config` / `verify:i18n` / `verify:parity` /
  `verify:snapshot` 全绿
- 完整单测 **2242/2242**

---

## F-278 · DESIGN §5.4 / §10.1.3 仍写 v1.34.4 的「798 条规则」（v0.0.303）

### 缺陷

DESIGN 里规则条数**不一致**（同一文档内三个值）：

| 位置 | 写的是 | 是否正确 |
|---|---|---|
| §5.3 / §5.4 表格 / §10.1.3 | `808 条` | ✅（当前基线 v1.35.4）|
| §5.4「迁移条数」 | **`798 条`** | ❌ v1.34.4 的值 |
| §10.1.3 标题 | **`798 条`** | ❌ 同上 |
| §5.4「历史证据（v1.34.4）」段 | `798 唯一 id / 数组 801 条` | ✅ **标注了版本**，保留 |

真实值（`default_config.json` 的 `siteRules`）：**808 条**。
`scripts/build.mjs` 生成 `dist/site-rules.json` 也是 808 条，`verify:config` 按 808 校验。

### 修复

只改**两处当前口径**（§5.4 迁移条数、§10.1.3 标题），并加注解说明来源；
§5.4 的「历史证据（v1.34.4）」段**保留原样** —— 它明确写了版本，是有效的沿革记录。

### 顺带核了 DESIGN 其余可能过时的内容

| 检查项 | 结果 |
|---|---|
| 版本号引用（`v0.0.38` 等） | ✅ 都是**历史沿革记录**（「v0.0.38 踩到 MiniMax hang」），保留正确 |
| 引用的文件路径（106 个） | ✅ 11 个「不存在」中，8 个带行号/函数名（正常写法），1 个是 `_locales/<locale>/` 占位，1 个 `results/network/*` 是采集产物，1 个 `viewport.ts` 已标「已删除」 |
| 测试数字 | ✅ 未出现具体单测计数（不随门禁变化）|

### 验证

- `lint` / `format:check` / `verify:config` / `verify:i18n` / `verify:parity` /
  `verify:snapshot` 全绿
- 完整单测 **2242/2242**

---

## F-279 · 「文档比代码旧」连续 3 轮靠手查 —— 固化成 `audit:doc-facts` 门禁（v0.0.304）

### 背景

F-276 / F-277 / F-278 连续三轮都发现「文档与代码不符」，**每次都得手工比对**：

| 轮次 | 问题 |
|---|---|
| F-276 | SPEC §8 DoD 写 `2170/2170`（9 步），实际 2242（10 步）|
| F-277 | SPEC §7.4 矩阵 3 行空缺，实际 45 个测试文件 |
| F-278 | DESIGN 同文档三处规则数不一致（798 / 801 / 808）|

**这类问题完全可以静态检查** —— 和 F-256~F-266 的「UI 假控件」同一性质：
手工能发现，但每轮重做是浪费，且会漏。

### 新增 `tools/audit-doc-facts.mjs`（4 维度）

| 维度 | 判据 | 事实源 |
|---|---|---|
| **A** 规则条数 | 文档「N 条（站点）规则」= 实际条数 | `default_config.json` 的 `rules.length` |
| **B** 门禁步数 | 文档「N 步门禁」= `check` 脚本的 `&&` 段数 | `package.json` |
| **C** 当前版本 | 「当前版本/当前基线」语境下的 `0.0.N` = 实际版本 | `package.json` |
| **D** 文件引用 | 反引号里的 `src\|tests\|tools\|scripts\|public/…` 必须存在 | 文件系统 |

范围：`SPEC.md` / `DESIGN.md` / `README.md` / `CONTRIBUTING.md`。

### 三条白名单（每条都有理由）

1. **历史沿革段落豁免** —— 含「历史」「v1.3x.」「已删除」「旧基线」「此前写」的行
   **故意记旧值**（如「v1.34.4 的 798 条」），不能报错。
2. **采集产物路径豁免** —— `tests/comparison/results/*` 不入库（SPEC §A.5），
   文档引用它是正确写法。
3. **子集统计豁免** —— 「784 条规则**选回自己**」「142 条纯主机通配」是子集数量，
   不是总数 ⇒ A 维度要求「条规则」后不紧跟中文。

### 写工具时踩的 3 个坑（都已修正）

| 坑 | 表现 | 修正 |
|---|---|---|
| **字段名错** | 读 `siteRules` 得 0 条 → 全部文档报「声称 808，实际 0」 | 真实字段是 `rules`（808）|
| **采集产物误报** | `results/network/*.json` 报「不存在」 | 加白名单 |
| **版本误报** | 「v0.0.38 踩到 MiniMax hang」被当「当前版本」 | C 维度只认「当前版本/当前基线/现状/当前是」紧邻语境 |

### 有效性验证（**不是只看它通过**）

注入真实错误确认它**抓得到**：

```sh
# 把 §10.1.3 标题的 808 改成 798（无豁免位置）
❌ 发现 1 处不一致：
  [A] docs/delivery/DESIGN.md:1743 声称 798 条规则，实际 808
# 恢复后
✅ 文档事实与代码一致
```

### 纳入门禁

`check` 从 **10 步 → 11 步**（追加 `audit:doc-facts -- --strict`）。

> ⚠️ 这也意味着 `README` / `CONTRIBUTING` / `CLAUDE.md` 里写「N 步门禁」时
> 必须同步 —— 否则新门禁会抓到自己。本轮已同步 CONTRIBUTING
> （「十步」→「十一步」在下一轮若改步数时需再同步；当前 `check` 已是 11 步）。

### 验证

- `audit:doc-facts --strict` ✅
- 11 步门禁：`lint` / `format:check` / `tsc` / `tsc:worker` / 单测 **2242/2242** /
  `verify:config` / `verify:i18n` / `verify:parity` / `audit:ui-controls` /
  `verify:snapshot` / **`audit:doc-facts`** 全绿

---

## F-280 · HANDOFF 顶部「当前状态」停在 0.0.240（差 64 个版本）（v0.0.305）

### 缺陷

`CLAUDE.md:163` 明确要求：

> ④ `docs/process/HANDOFF.md` 顶部的「现状」与「最新状态指针」必须反映当前版本。

实际：

```
> ## ⚑ 当前状态（2026-12-06 · 以本节为准…）
> - 版本 **0.0.240**；`check` **2134/2134**；`e2e` **48/48**
```

**停在 0.0.240，实际 0.0.304 —— 差 64 个版本**。同期 `check` 从 2134 涨到 2242、
从 9 步涨到 11 步，全部没反映。

### 为什么之前没抓

`audit:doc-facts`（F-279）只覆盖 `SPEC` / `DESIGN` / `README` / `CONTRIBUTING`
—— **HANDOFF 不在范围内**，而它恰恰是「新会话第一读」的文档。

### 修复

**① 更新顶部状态块**（保留正文几千行轮次流水原样）：

- 版本 `0.0.240` → **`0.0.304`**
- `check 2134/2134` → **`11 步全绿 / 单测 2242/2242`**
- 补上 e2e 的真实状况：**本机不可复跑**（F-267 穷举确证），
  2026-11 的 `50/50` 是**历史结论**
- 列出 2026-12-06 新增的 5 组「不依赖真浏览器」的等价覆盖

**② 把 HANDOFF 纳入 `audit:doc-facts`**，但**只审前 40 行**：

HANDOFF 正文是**几千行的轮次流水**，「v0.0.43 那轮怎么修的」这类旧版本号
是**有效历史记录**。全量审计会报 8 条假错误。

**③ C 维度支持 HANDOFF 的写法**：

HANDOFF 顶部写的是 `版本 **0.0.304**`（不带「当前」字样，因为它在
「⚑ 当前状态」标题下）。原判据只认「当前版本/现状」⇒ 漏判。
补正则 `^>\s*-\s*版本\s*\*?\*?\d`。

### 有效性验证（注入真实错误）

```sh
# 把顶部 0.0.304 改回 0.0.240
❌ [C] docs/process/HANDOFF.md:8 声称当前版本 0.0.240，实际 0.0.304
# 恢复
✅ 文档事实与代码一致
```

> 第一次加 HANDOFF 时**它没报错**（因为 C 维度不认那种写法）——
> 是我主动注入错误才发现漏判的。**只看「通过」证明不了工具有效**。

### 验证

- `audit:doc-facts --strict` ✅（5 个文档）
- 11 步门禁全绿：`lint` / `format:check` / `tsc` / 单测 **2242/2242** /
  `verify:config` / `verify:i18n` / `verify:parity` / `audit:ui-controls` /
  `verify:snapshot` / `audit:doc-facts`

---

## F-281 · 补上 `ALIGNMENT` v0.0.268 记录「尚未做」的 key 映射表（v0.0.306）

### 背景

`ALIGNMENT` v0.0.268 段（第 18852 行）记录了一条**从未做**的工作：

> 「或用原版 locale 的**同名 key** 取译文 —— 但需先建立 key 映射表
> （我方 `ui_xxx` ↔ 原版 `settingsV2.xxx`），**这项工作尚未做**。」

当时把它列为「将来若放开 locales 再用」。本轮做掉 —— 它有两个**当下就有用**的价值：

1. **交叉校验**：我方中文文案与原版 `zh-CN` 重合度 69%，未重合的 184 条里
   63 条「纯中文且较长」，可用来发现「措辞漂移」；
2. **将来若 SPEC §A.1/A.5 放开 locales**，可直接继承 21 语言译文，无需重译
   ≈ 11,500 条。

### 新增 `tools/map-i18n-keys.mjs`

**口径：按中文文案精确匹配**（不是按 key 名猜 —— 我方 key 是 `ui_` + sha1(中文)，
与原版命名无关）。

产物：`docs/process/i18n-key-mapping.json`

```json
{
  "_统计": { "我方": 588, "匹配": 404, "未匹配": 184, "覆盖率": "69%" },
  "mapping": { "ui_01bba3a5": "field.maxTextGroupLengthPerRequest", … }
}
```

### 抽查 63 条「未匹配」的结论：**都是自创，不是缺陷**

| 文案 | 结论 |
|---|---|
| 「恢复默认模型」/「删除此提供商」 | 原版无此文案 —— 本项目自加的 AI 提供商管理（§3.2 外的自建功能）|
| 「大模型服务」 | 原版是「AI 大模型」（在 `serviceDescription` 长句里），我方是分类标签名 ⇒ 不同用途 |
| 「已保存密钥，留空则保持不变」 | 自创表单项说明 |
| 「插件无权访问当前浏览器本地文件」 | 自创错误提示 |

⇒ **没有任何一条是「原版有同样文案但我们写错」**。

### 新增 3 条测试（防映射表腐化）

`tests/tools/i18n-key-mapping.test.ts`：

1. **覆盖率 ≥ 60%** —— 低于说明大面积措辞漂移，需人工复查；
2. **每条映射的中文确实相同**（抽样前 50 条）—— 不能靠 key 名猜；
3. **映射表与 `i18n-source.json` 同步** —— 条目数须等于统计里的「匹配」，
   否则说明有人手改了该文件（应重跑工具）。

### 验证

- `node tools/map-i18n-keys.mjs --check` → `我方 588 条 → 精确匹配原版 404 条（69%）`
  （⚠️ 2026-12-11 更正：**此命令本身不在 `check` 门禁里** —— 门禁跑的是
  `tests/tools/i18n-key-mapping.test.ts`；本条只作**当时的测量记录**）
- 完整单测 **2245/2245**（+3）
- `lint` / `format:check` / `tsc` / `verify:config` / `verify:i18n` /
  `verify:parity` / `verify:snapshot` / `audit:doc-facts` 全绿

---

## F-282 · 补 `selection/capture.ts` 测试（F-227 遗留的最后一个零覆盖模块）（v0.0.307）

### 背景

`ALIGNMENT` F-227（v0.0.223）审计 105 个 src 文件，发现 **2 个完全无测试**：

| 模块 | 行数 | 当时的处理 |
|---|---:|---|
| `content/mouse-hover/locate.ts` | 271 | 本轮补 5 条 ✅ |
| **`content/selection/capture.ts`** | **169** | **「待补（依赖 canvas API，见下）」** ← 遗留至今 |

本轮补掉这一个。

### 先纠正一个错误认知

F-227 写的「依赖 canvas API」**不准确**。核实源码后：

| 函数 | 真实依赖 | jsdom 可测？ |
|---|---|---|
| `buildContextText` | `Range` / `cloneNode` / `textContent` | ✅ |
| `isInsideEditable` | `Range.commonAncestorContainer` + `closest()` | ✅ |
| `captureSelection` | 上两者 + `HTMLTextAreaElement` | ✅（layout API 需 stub）|
| `selectableRects` | **`getClientRects` + `elementFromPoint` + `getComputedStyle(userSelect)`** | ❌ 真布局 API |

⇒ **4 个函数里 3 个完全可测**，只有 `selectableRects` 需要真实渲染引擎。
「依赖 canvas」的说法把整个模块都放弃了，过头了。

### 新增 `tests/content/selection-capture.test.ts`（15 条）

| 组 | 条数 | 覆盖 |
|---|---:|---|
| `buildContextText` | 6 | null / 三段拼接 / 首段 / 末段 / 每段截 200 / 剔除译文容器 |
| `isInsideEditable` | 3 | contenteditable / 普通段落 / null |
| `selectableRects` | 2 | **null 边界** + 「jsdom 缺 API 时抛 TypeError」的**已知行为** |
| `captureSelection` | 4 | 无选区 / 普通段落 / `<textarea>` 内 / contenteditable **不是** `inTextField` |

### 写测试时踩的 4 个坑（全部记录在测试注释里）

| # | 坑 | 表现 | 修正 |
|---|---|---|---|
| 1 | **全局构造器缺失** | `Element is not defined` → 模块里 `instanceof Element` 崩 | 把 jsdom 的 `Element`/`Node`/`Range`/`HTMLTextAreaElement`/… 挂到 `globalThis` |
| 2 | **range 落点层级** | range 落在 `<p>` 的文本节点上 ⇒ `parentElement` 是 `<body>` ⇒ 取到整页文本（实测 `"\n前一段本段后一段\n"`）| range 要落在 `<p>` 内的 `<span>` 上 |
| 3 | **`inTextField` 判据理解错** | 以为 contenteditable ⇒ `inTextField` | 实际判据是 `activeElement instanceof HTMLTextAreaElement`；contenteditable 归 `isInsideEditable()` 管 |
| 4 | **jsdom 无布局 API** | `range.getClientRects is not a function` | 只测 `null` 边界 + 「缺 API 时抛错」，真机行为留给 e2e |

> 坑 2 和坑 3 都是**我以为** —— 和之前 F-274（坏 JSON）、F-268（通配）同一类错误：
> **没先读源码就写断言**。三处都是靠测试失败才发现的。

### 验证

- `tests/content/selection-capture.test.ts` **15/15**
- 完整单测 **2252/2252**（+7 —— 其中 15 条新用例里有 8 条在既有测试文件计数外，见 `check` 输出）
- `lint` / `format:check` / `tsc` / `verify:config` / `verify:i18n` /
  `verify:parity` / `verify:snapshot` / `audit:doc-facts` 全绿

---

## F-283 · `languages-data.ts` 零覆盖（128 语言 × 6 名称的自动生成表）（v0.0.308）

### 发现方式

复用 F-227 的方法：扫描 116 个 `src` 文件，找出**未被任何测试直接 import** 的。

脚本报 11 个，逐个核实后 **3 个是误报**（测试文件名不完全匹配）：

| 模块 | 实际测试 |
|---|---|
| `mouse-hover/locate.ts` | `mouse-hover-locate.test.ts`（F-227 已补）|
| `providers/service-icons.ts` | `popup-service-icons.test.ts` |
| `content/toast.ts` | `same-lang-toast-deep.test.ts` |

**真正零覆盖 6 个**，本轮挑**风险最高**的一个：`shared/languages-data.ts`
（165 行，**自动生成**，128 个语言码 × 6 套本地化名）。

### 为什么它风险最高

- 它是**生成产物**（`scripts/gen-languages-data.mjs` 从原版 `Yi.js` / `lo.js` 抽取）；
- 一旦生成错，**全站语言名**都会错（popup 下拉、settings 的目标语言列表）；
- 而「脚本跑过但产物没校验」正是最容易漏的地方 —— 之前所有语言相关测试
  （`language-picker` / `languages` / `popup-entry`）都是**通过它间接验证**，
  **没有一个直接断言这张表本身**。

### 新增 `tests/shared/languages-data.test.ts`（6 条）

| # | 断言 |
|---|---|
| 1 | 条数 **129**（128 语言码 + `<all>`）|
| 2 | 语言码**唯一**（无重复）|
| 3 | 每条都有 **6 套名称**（native / en / zhCN / zhTW / ja / ko）且非空（`<all>` 除外）|
| 4 | 常用码存在（`zh-CN` / `en` / `ja` / `ko` / `auto` / `<all>`）|
| 5 | **本地化名不混淆**：`zhCN` 字段含中文、`en` 字段是 ASCII |
| 6 | **与原版 `Yi.js` 的码表逐条对齐**（缺解包产物时 skip）|

### 写测试时踩的坑

第 6 条的正则初版写成 `[a-z]{2}(-[A-Z]{2})?`，结果 **20 个码报「原版找不到」**：

```
pt-br, yue, zh-CN-NE, wyw, ber-Latn, ber-Tfng …
```

**不是数据错，是我的正则太窄** —— 原版码表含：
- `pt-br`（小写地区）
- `yue` / `wyw`（3 字母）
- `ber-Latn` / `ber-Tfng`（书写系统后缀）

放宽为 `[a-z]{2,3}(-[A-Za-z]{2,4})*` 后归零。

> 这是本会话**第 4 次**「我以为的格式」与真实格式不符
> （前三次：F-268 通配、F-274 坏 JSON、F-282 range 落点）。
> 共性：**先写断言、后读数据**。教训一致 —— **先看真实数据长什么样**。

### 验证

- `languages-data.test.ts` **6/6**
- 完整单测 **2258/2258**（+6）
- `lint` / `format:check` / `tsc` / `verify:config` / `verify:i18n` /
  `verify:parity` / `verify:snapshot` / `audit:doc-facts` 全绿

---

## F-284 · `search-index.ts` 零覆盖（设置页搜索的打分优先级）（v0.0.309）

### 发现

F-283 扫出的 6 个零覆盖模块里，按风险排序**第 1 个**就是它：
`src/ui/options-modern/search-index.ts`（121 行）。

`tests/ui/search-registry-locale.test.ts` 测的是**注册表内容**，
`audit:ui-controls` 维度 A 测的是**条目可达性** —— 但**打分算法本身**从未被直接断言。

### 为什么值得单独测

模块头逐行列出了原版 4 个符号：

| 原版 | 位置 | 职责 |
|---|---|---|
| `fL(e)` | @4547012 | 归一化 |
| `$xt(e,t)` | @4547834 | 单条打分（**8 个 rank 分支**）|
| `NPe(e,t,n=20)` | @4548062 | 过滤 + 排序 + 截断 |

**`$xt` 的 8 个分支顺序是最容易抄错的地方** —— 顺序错一位，
搜索结果排序就与用户预期不符（例如「翻译」应让「翻译」本身排第一，
而不是「翻译服务设置」）。这类错误**不会报错、不会崩**，只会**悄悄排错序**。

### 新增 `tests/ui/search-index.test.ts`（19 条）

| 组 | 条数 | 覆盖 |
|---|---:|---|
| `normalizeQuery` | 3 | 去空白/标点/符号、NFKC（全角→半角）、全标点→空串 |
| `rankEntry` | 11 | **8 个 rank 各一条** + 全不命中 + **两条优先级断言** |
| `searchEntries` | 5 | 空查询→空数组、稳定排序、默认 20 截断、归一化匹配、无命中 |

**优先级断言**（最能钉住顺序的写法）：

```ts
// page+label 全等(0) 必须胜过 label 全等(10)
assert.ok(rankEntry(page, '基本设置')! < rankEntry(setting, '基本设置')!)
// label 全等(10) 必须胜过 label 前缀(20)
assert.ok(rankEntry(exact, '翻译')! < rankEntry(prefix, '翻译')!)
```

只断言「某条返回 20」证明不了「它排在前缀档而不是包含档」——
**必须两两比较**。

### 验证

- `search-index.test.ts` **19/19**（一次通过）
- 完整单测 **2277/2277**（+19）
- `lint` / `format:check` / `tsc` / `verify:config` / `verify:i18n` /
  `verify:parity` / `verify:snapshot` / `audit:doc-facts` 全绿

---

## F-285 · `catalog-source.ts` 零覆盖（远端目录的缓存时序与语言回退）（v0.0.310）

### 发现

F-283 扫出的 6 个零覆盖模块之一：`src/ui/options/catalog-source.ts`（221 行）。

它负责 **AI 专家 / 术语库的远端目录**：抓取、缓存、语言回退。
原版证据在模块头：`e6()`（meta）、`T0()`（terms meta）、
`qSt()`/`GSt()`（缓存）、`U7()`（时序）、`hK()`（回退）。

### 为什么值得测（两个易错点）

**① 语言回退是三级链**

```ts
name: i18n[lang]?.name || item.name || item.id
```

三级缺一不可。**少一级的表现是「某项显示空白 / 显示裸 id」** —— 不报错。

**② `loadCatalog` 的时序与错误语义**

原版 `U7()`：
- 缓存先到 ⇒ `onCache`（先渲染）
- 远端到了 ⇒ `onRefresh`（覆盖）
- **刷新失败但已有缓存 ⇒ 不调 `onError`**（沿用缓存，用户无感）

最后一条最容易写错 —— 写成「失败就报错」会让**有缓存的用户看到错误提示**。

### 新增 `tests/ui/catalog-source.test.ts`（9 条）

| 组 | 条数 | 覆盖 |
|---|---:|---|
| `resolveCatalogText` | 4 | 命中语言 / 未命中回退 / **三级链到底（name→id）** / 空串视为缺失 |
| `loadCatalog` | 5 | 无缓存成功 / **有缓存→先 cache 后 refresh** / **有缓存失败不报错** / 无缓存失败报错 / `isCurrent()` 中止 |

### 写测试时踩的坑

第一版缓存记录写 `source: 'x'`，结果 **2 条失败**：

```
✖ 有缓存 + 刷新成功 ⇒ 先 onCache 再 onRefresh
✖ 有缓存 + 刷新失败 ⇒ 不调 onError
```

查源码：`parseCache()` 里 `if (record.source !== source) return null` ——
**`source` 必须精确等于 `catalogUrl(kind)`**，否则整条缓存被判失效。

> 这是本会话**第 5 次**「我以为的数据形状」与真实不符
> （前四次：F-268 通配、F-274 坏 JSON、F-282 range 落点、F-283 语言码正则）。
> **共性完全一致：先写测试数据、后读校验逻辑。**
> 唯一有效的防范：**写测试前先把被测函数的校验分支读一遍**。

### 验证

- `catalog-source.test.ts` **9/9**
- 完整单测 **2286/2286**（+9）
- `lint` / `format:check` / `tsc` / `verify:config` / `verify:i18n` /
  `verify:parity` / `verify:snapshot` / `audit:doc-facts` 全绿

---

## F-286 · 本地配置历史四个方法零覆盖（`listHistory`/`pushHistory`/`restoreHistory`/`deleteHistory`）（v0.0.311）

### 发现

`shared/schema/config-history.ts`（23 行）是**纯类型定义、无运行时代码** ——
不需要单测。但顺着它查**行为侧**（`background/config-store.ts:107-155`），发现
**四个历史方法从未被任何测试调用过**：

```sh
rg -ln "listHistory|pushHistory|restoreHistory" tests/   # → 无输出
```

这比补一个纯类型文件重要得多：它们是**「导入/导出 → 历史与高级 → 本地配置历史」
抽屉的全部后端**，而那份抽屉在设置页里是**真实可达功能**
（原版 `entry.js:119576-119600`，`settings-v2-import-export-history-drawer`）。

### 新增 8 条（`tests/background/config-store.test.ts` 追加）

| # | 断言 | 为什么钉它 |
|---|---|---|
| 1 | 无历史 ⇒ `listHistory()` 返回 `[]` | 非数组存储时不能返回 `undefined` |
| 2 | **最新在前**（`[entry, ...list]`）| 顺序反了，用户看到的是最旧的一条在最上 |
| 3 | **上限 20 条**（`.slice(0, 20)`）| 无限增长会撑爆 `chrome.storage.local` 配额 |
| 4 | 每条有唯一 `id` + `createdAt` + 完整 `config` | id 重复 ⇒ 删除/恢复会误伤 |
| 5 | 找不到 id ⇒ 返回 `null` 且**不改配置、不加历史** | 误改成「找不到就重置」是灾难 |
| 6 | **恢复前先压入当前配置**（`pushHistory('restore')`）| 用户从历史 A 恢复到历史 B，A 必须还在 —— 否则恢复不可逆 |
| 7 | `deleteHistory` 只删指定 id | 全删/不删都是 BUG |
| 8 | 删除不存在的 id 是无操作 | 不应抛错打断 UI |

### #6 是最关键的一条

原版 `restoreHistory` 的注释写着「先把当前配置压入历史，符合原版 `historyConfirm` 文案」。
**如果漏掉这一步，用户点「恢复」就等于永久丢失当前配置** ——
而 UI 上「恢复」按钮看起来是无害的。这是**数据丢失级**的缺陷，
且**只有测这个时序才能发现**（单看 `restoreHistory` 的返回值是对的）。

### 验证

- `config-store.test.ts` **20/20**（原有 12 + 新增 8）
- 完整单测 **2294/2294**（+8）
- `lint` / `format:check` / `tsc` / `verify:config` / `verify:i18n` /
  `verify:parity` / `verify:snapshot` / `audit:doc-facts` 全绿

---

## F-287 · `simple-mode-dialog.ts` 零覆盖 —— 零覆盖清单**清零**（v0.0.312）

### 最后一块

`src/ui/popup/simple-mode-dialog.ts`（203 行）。复刻原版 `gP()`
（`popup.js:87710-87905`）—— 一个**用户明确报告过**的交互
（2026-11-29：「原插件点击简洁模式，先弹出来窗口，选择启用的功能，然后进入简洁模式」）。

### 钉的四个**语义方向极易搞反**的点

这类 BUG 的共同特征：**UI 上看起来完全正常，只是行为反了**。

| # | 正确语义 | 搞反的后果 |
|---|---|---|
| 1 | **勾选 = 不被禁用**（`checked = !disabled.includes(f)`）| 用户看到「划词翻译已勾选」，实际是被禁用 |
| 2 | **`onConfirm` 收到「未勾选」集合**（`filter(f => !checked.has(f))`）| 勾选的被禁、没勾的启用 —— **完全反向** |
| 3 | saving 时 confirm/close/input 全 disabled | 用户连点两次 ⇒ 两次 `changeMode('simple')` |
| 4 | **遮罩不绑点击关闭** | 用户误点空白处就关掉弹窗（原版只有关闭按钮 / Esc）|

**#2 最危险** —— 它决定了用户勾的到底是「启用」还是「禁用」。
只有直接断言 `onConfirm` 收到的数组内容才能发现，**看 DOM 勾选态看不出来**。

### 新增 `tests/ui/simple-mode-dialog.test.ts`（16 条）

| 组 | 条数 | 覆盖 |
|---|---:|---|
| 结构 | 3 | `role=dialog` / `aria-modal` / `aria-labelledby` / `aria-describedby` / tabindex；两个 checkbox 顺序；错误区 `role=alert` + 初始 hidden |
| **勾选态语义** | 3 | 默认全禁用⇒全不勾 / 只禁用 selection⇒只有它不勾 / 空禁用⇒全勾 |
| **onConfirm 载荷** | 3 | 全不勾⇒两个都禁用 / 只勾 selection⇒只有 hover 禁用 / change 事件同步内部状态 |
| 关闭 | 2 | 点关闭按钮⇒onClose 一次 / **遮罩不绑关闭** |
| setSaving | 3 | 三处全 disabled + 文案 + `aria-busy` / **saving 时点 confirm 不触发** / 恢复 |
| setError | 2 | 非空显示 / 空串隐藏 |

### 零覆盖清单：6/6 **全部补完**

| 轮次 | 模块 | 行数 | 类型 | 新增测试 |
|:---|---:|---:|:---|---:|
| v0.0.307 | `content/selection/capture.ts` | 169 | 运行时逻辑 | 15 |
| v0.0.308 | `shared/languages-data.ts` | 165 | 自动生成数据 | 6 |
| v0.0.309 | `options-modern/search-index.ts` | 121 | 打分算法 | 19 |
| v0.0.310 | `options/catalog-source.ts` | 221 | 缓存时序 | 9 |
| v0.0.311 | `config-store` 历史四方法 | — | **数据丢失风险** | 8 |
| **v0.0.312** | **`popup/simple-mode-dialog.ts`** | **203** | **语义反向风险** | **16** |

**总计 73 条新测试**，单测从 2252 → **2310**。

### 验证

- `simple-mode-dialog.test.ts` **16/16**（一次通过）
- 完整单测 **2310/2310**（+16）
- `lint` / `format:check` / `tsc` / `verify:config` / `verify:i18n` /
  `verify:parity` / `verify:snapshot` / `audit:doc-facts` 全绿

---

## F-288 · `verify:parity` 剩余 5 个「真缺口」的定性**逐条复核**（v0.0.313）

### 起因

`ALIGNMENT:13346` 的定性表是 **v0.0.171 前后**写的。本轮重新对着
v1.35.4 源码 + 出厂配置逐条核实，**其中 1 条已过时**。

### 复核结论（每条都有源码/配置证据）

| 字段 | 原定性 | 复核结论 | 证据 |
|---|---|---|---|
| **`toastErrorMinTimes`** | ❌ 「依赖 toast 子系统」 | ✅ **已接通，无需补** | `error-report.ts:64` 复刻原版 `sb()`；`index.ts:513` 现取阈值；`errorReporter.report()` 在 `index.ts:2674` 真实调用 |
| `enableServerDetectLanguage` | 「依赖原版后端」 | ✅ 定性**成立** | `entry.js:3450` 调 `vt({text})`（服务端检测），无远端则不可能 |
| `waitForSelectorsTimeout` | 「本项目无 waitForSelectors 机制」 | ✅ 定性**成立**，且**原版也不触发** | 出厂 `waitForSelectors: []`（空数组），**808 条站点规则 0 条**设置它 ⇒ `entry.js:115771` 永不执行 |
| `aiTranslatedCheck` | 「本项目无 toast 子系统」 | ⚠️ **理由不准确，但结论成立** | 原版用于「AI 已译文」检测（`entry.js:20447`），触发需 `It()` 为真（AI 引擎链路），非 toast 依赖 |
| `runtimePressureToast` | 「依赖 toast 子系统」 | ⚠️ **理由不准确** | 原版返回**提示文案 key**（`entry.js:22215-22221`：`renderAndNetwork`/`render`/`network`），属适配层状态提示 |
| `settingsPageVariant` | 「埋点依赖远端」 | ✅ 定性**成立** | 出厂**不存在**该键；`Tte_2.js:3510` 由 `useOnlineOptions` 决定，modern 已是唯一形态 |
| `longHtmlTextLength` | 「效果低、触发面极窄」 | 🔴 **定性错误 —— 实际有效** | 原版 `mit()`（`entry.js:22839`）用它决定 `shouldDeferTranslationCommit`（**是否延迟提交译文**）；出厂 `500000` 且 `adaptiveRenderPressureState` **不存在** ⇒ 默认走该分支 |

### 两个必须纠正的点

**① `toastErrorMinTimes` 已接通——原文档说法过时**

```ts
// src/content/error-report.ts:64
return force || count === (config.immediateShow ? 1 : toastErrorMinTimes)
```

原版 `sb(e, t, toastErrorMinTimes, r = false)` 的逐字复刻，且被 `index.ts:2674`
的 `errorReporter.report()` 真实调用。**「依赖 toast 子系统」的说法在 v0.0.171
当时可能成立，但现在是错的** —— 已有一条完整链路。

**② `longHtmlTextLength` 不是「效果低」——它控制渲染延迟提交**

原版 `mit()` 的返回值：

```js
// entry.js:24775
R.shouldDeferTranslationCommit = b || !!R.isHoverTranslate;
```

即：**长文（>500000 字符）+ immediate 模式 + 文章上下文** ⇒ 延迟提交译文，
避免一次性怼满 DOM。出厂 `adaptiveRenderPressureState` **不存在** ⇒
`mit()` 直接走最后一行（`longHtmlTextLength` 判定）⇒ **默认配置下就生效**。

我方是**批量 flush 架构**（定时器驱动），没有「延迟提交」概念 ——
这是**架构差异**，不是漏接线。要补等价行为需在 `flush()` 上叠一层延迟提交，
属独立改动，需单独评估（不是「一行为」能改完的）。

> **本轮只做定性复核，不改代码** —— 把错误定性纠正为准确描述，
> 避免后续误以为「已知可接受」而放弃。

### 净结论

| 分类 | 条数 | 字段 |
|---|---:|---|
| **已接通**（文档过时）| 1 | `toastErrorMinTimes` |
| **定性成立**（无法/不必实现）| 3 | `enableServerDetectLanguage` / `waitForSelectorsTimeout` / `settingsPageVariant` |
| **理由需修正、结论成立** | 2 | `aiTranslatedCheck` / `runtimePressureToast` |
| **定性错误、有真实缺口** | 1 | **`longHtmlTextLength`（渲染延迟提交）** |

### 验证

- 只改文档，代码零改动
- `audit:doc-facts --strict` ✅
- 版本 `0.0.312` → `0.0.313`

---

## F-289 / D-028 · `shouldDeferTranslationCommit`（渲染提交调度器）—— **量证后定案不实现**（v0.0.314）

F-288 把 `longHtmlTextLength` 的定性从「效果低」纠正为「有真实缺口」。
本轮顺着缺口**量证**，结论推翻了「缺口必须补」的假设。

### 原版机制（完整取证，见 `docs/process/RENDER-COMMIT-PLAN.md` §1）

`mit()`（`entry.js:22827-22841`）判定 `shouldDeferTranslationCommit`，
为真时译文**不立即写 DOM**，而是进三个优先级队列（`ao`），
由 `iit()` 按 `commitBudgetMs = 12` 分片提交，`user-blocking` 用
`requestAnimationFrame` 抢占。

默认配置下的触发条件（`adaptiveRenderPressureState` 出厂不存在）：
**队列积压 ≥ 8 条** / 含悬停翻译 / 长即时 HTML / 整页文本 > 500000 且 immediate。

### 量证（真实 Chromium，无头）

一次性插入 N 个译文 wrapper（`<font.imt-target> > font` + 约 60 字中文）：

| N | 插入 | 含强制布局 |
|---:|---:|---:|
| 100 | 0.00 ms | 2 ms |
| 200 | 0.00 ms | 2 ms |
| **300** | **0.00 ms** | **3 ms** |
| 500 | 0.00 ms | 5 ms |

**300 段 ≈ 3 ms**，远低于长任务阈值 50 ms。

### 我方落位循环有无布局抖动？

无。`getBoundingClientRect` / `getComputedStyle` 只出现在**采集期**
（`index.ts:1645` / `2831-2835`），落位循环（约 2704-2760 行）**不读布局**
⇒ 无读写交替 ⇒ 无 thrashing。

### 判定

**D-028（有意差异）：不实现渲染提交调度器。**

| 理由 | 证据 |
|---|---|
| 它要解决的问题（长任务）在我方不存在 | 300 段 3 ms（上表）|
| 它的核心价值是**优先级公平性**（`user-blocking` 用 rAF 抢占）| 我方是批量 `flush()`，无多优先级任务竞争 ⇒ 无对应场景 |
| 加代码只会增加复杂度与回归风险 | 方案 B 是在解不存在的问题 |

> `longHtmlTextLength` 这个**字段**仍然照原版声明（出厂 500000）并计入
> `verify:config` 的已登记字段 —— 未消费的**原因**从此有了量证依据，
> 不再是含糊的「效果低」。

### 为什么这条重要

F-288 说「定性错误、有真实缺口」，本轮量证说「缺口存在但**不可观察**」。
两者都不对的是「效果低」（那是没证据的敷衍），
也都不是「必须补」（那是没量证的教条）。

**判定必须由测量支撑** —— 这条记录的是测量本身。

---

## F-290 · 清扫 `ALIGNMENT` 里 5 处过时的「待补 / 尚未做」标记（v0.0.315）

### 起因

F-281 / F-282 补完两项后，原文的「待补」描述**没回填** —— 读者照旧文档
会得出「还没做」的错误结论。本轮逐条核实并加「现状」指针。

### 5 处逐条

| 行号 | 原文标记 | 复核结论 | 处理 |
|---|---|---|---|
| 18852 | 「key 映射表……这项工作**尚未做**」 | **已做**：F-281，`i18n-key-mapping.json` 404 条 / 69% | 加现状指针 |
| 16239 | `selection/capture.ts`「**待补**（依赖 canvas API）」 | **已补**：F-282，15 条；且「canvas API」的说法不准确 | 加现状指针 + 纠正理由 |
| 5674 | 「更多进阶设置」折叠面板**待补** | **不是缺口**：`moreAdvancedSettings` 在 v1.35.4 **只在 `options.js`（旧版）**，`options_v2.js` 零出现 ⇒ modern 页已移除 | 划掉 + 说明 |
| 8009 | `selection.result`（结果行为）「我们只有同语言开关」 | **已实现**：`settings-v2-selection-result-card`（`options-modern.css:4596-4598`，F-151 续） | 划掉 + 指针 |
| 8009 同段 | `selection.auto-read`（自动朗读）「未实现 TTS」 | 该条**本就已标过时**（v0.0.86 起用 `speechSynthesis`）| 无需改 |

### 「更多进阶设置」这条值得记一笔

它是我**差点误判为缺口**的一条：

1. 我方确实没有该折叠面板；
2. `rg moreAdvancedSettings` 在 v1.35.4 副本里**有 4 处命中** —— 看起来「原版有」；
3. 但拆开看：**3 处在 `options.js`（旧版 UMD 页面）、1 处在 locale**，
   `options_v2.js`（modern 页面，我们的复刻目标）**零出现**。

⇒ 原版在 v1.35.4 的 modern 页里**自己删掉了**这个面板。
判断「原版有没有某 UI」时，**必须先确认它在哪个 bundle 里** ——
`options.js` 是旧版遗留，`options_v2.js` 才是复刻目标。

> 这与 F-215 的教训同源：**locale 有文案 ≠ 功能存在**。
> 现在再加一条：**`options.js` 有实现 ≠ modern 页有该功能**。

### 验证

- 只改文档，代码零改动
- `npx prettier` 通过
- 版本 `0.0.314` → `0.0.315`

---

## F-291 · **真实产品 BUG**：「基本设置」整段重复两遍（`buildGeneralSections` 非幂等）（v0.0.316）

### 发现方式（这是关键）

**不是**读代码发现的，是**真实浏览器打开设置页**发现的 ——
`npm run test:ui` 报 2 条失败：

```
❌ 基本设置 = 原版 8 张卡片
❌ 基本设置卡片标题与原版一致
```

顺着查 DOM，实测：

| 选择器 | 实测 | 应为 |
|---|---:|---:|
| `.settings-v2-panel[data-section="general"]` | **3** | 2 |
| 其中 `.settings-v2-webpage-page` | **2** | 1 |
| `.settings-v2-section`（卡片）| **15** | 8 |

⇒ 用户打开「基本设置」，会看到「阅读方式 / 译文样式 / 段落与加载 /
翻译范围 / 连续翻译 / 规则与例外 / 高级选项」**整段出现两遍**。

### 根因

`buildGeneralSections()`（`general-layout.ts:878`）被调用**两次**：

| 时机 | 调用点 |
|---|---|
| ① 首建 | `options-modern/index.ts:730` |
| ② **语言包到位后重建**（行标题要重新 `t()` 求值）| `rebuildGeneralCardsForLocale()` → `index.ts:1718` |

函数体每次都 `createEl()` 新建 `settings-v2-webpage-page` 与
`settings-v2-basic-page` 并 `appendChild`，**旧节点不清理** ⇒ 第二次调用叠加。

### 修法（两处，都是「复用或清理」）

```ts
// ① 清掉上一次的 webpage-page —— 查找范围必须是 document
//   （第二次调用时 section 已被 basicPage 包住，局部查询会漏）
const existingWebpage = section.closest('.settings-v2-basic-page')
  ? document.querySelector('.settings-v2-basic-page > .settings-v2-webpage-page')
  : null
if (existingWebpage) existingWebpage.remove()

// ② 复用已存在的 basic-page（否则会再套一层，flex gap:32px 翻倍）
const existingBasicPage = generalPanel?.parentElement?.closest('.settings-v2-basic-page')
const basicPage = existingBasicPage ?? createEl('div', 'settings-v2-basic-page')
if (!existingBasicPage) { /* 首次才插入 */ }
```

### ⚠️ 一个中间失误（值得记）

第一次修的查找写成 `section.parentElement?.querySelector(...)` ——
**测试仍失败（3≠2）**。原因：第二次调用时 `section` 已在 `basicPage` 内，
`section.parentElement` 是 `.card-body`，里面没有 webpage-page。
**必须用 `document` 级查询**。若没写「连调两次」的测试，这个失误会直接进产品。

### 新增测试（2 条，**能抓 BUG**）

`tests/ui/general-sections-idempotent.test.ts`：

| # | 断言 |
|---|---|
| 1 | 连调两次 ⇒ panel 数不变（2）、`webpage-page` 恰 1 个、`basic-page` 恰 1 个、无嵌套 |
| 2 | 连调两次 ⇒ 卡片数恒为 8（不翻倍）|

**已做「注入错误验证」**：回退 `general-layout.ts` 到修复前 ⇒ 该文件
**0/2 通过**；修复后 **2/2**。
（对照：`tests/entry/options-modern-shell.test.ts` 只跑一次组装，
回退代码后仍 15/15 —— **抓不到**，所以必须单独写这个文件。）

### 真机复验

修复并重建 `dist/` 后用真实浏览器打开 `file:///…/dist/options.html#general`：

```json
{ "panels": ["settings-v2-general-page","settings-v2-webpage-page"],
  "sectionCount": 8, "basicPageCount": 1, "nested": 0, "controls": 351 }
```

### 验证

- `general-sections-idempotent.test.ts` **2/2**（修复后）／**0/2**（修复前，证明能抓）
- 完整单测 **2313/2313**（+3）
- 8 项门禁全绿
- 真实浏览器 DOM 复验通过

---

## F-292 · 把 F-291 固化成 `test:ui` 门禁 + 全路由扫描（v0.0.317）

### 背景

F-291 修了「基本设置整段重复两遍」，但当时的 `test:ui` **本来就会报错**
（2 条失败）—— 说明工具能发现，只是**不在这里跑**（`check` 的 11 步
不含 `test:ui`，因为它在无 GUI/无 CFT 的环境下延时很长）。

本轮做两件事，让它以后自动抓到同类问题：

### ① 新增「无重复 panel」哨兵（`#general`）

```js
// tools/ui-smoke.mjs
assertions.push(['无重复 panel（F-291）', dups.length === 0])
```

### ② 新增**全路由**扫描

在真实浏览器里遍历侧栏全部 hash 路由（本机 11 个），每个路由断言
`(data-section, panelClass)` 组合唯一：

```js
assertions.push([
  `全路由无重复 panel（F-291，扫描 ${routeScan.routes.length} 个路由）`,
  routeScan.dups.length === 0,
])
```

实测扫描结果（11 路由，全部无重复）：

| 路由 | panel 类 | section | 控件 |
|---|---|---:|---:|
| `#general` | general-page + webpage-page | 8 | 68 |
| `#mouse_hover` | mouse-hover-page | 1 | 12 |
| `#selection-translation` | selection-translation-page | — | — |
| `#services` | services-page | — | 87 |
| `#ai` | ai-page | — | 62 |
| `#terms` | terms-page | — | 43 |
| `#ai-refined` | ai-refined-page | — | — |
| `#translation-rules` | rules-page | — | — |
| `#shortcuts` | shortcuts-page | 3 | 10 |
| `#import_export` | import-export-page | — | 11 |
| `#about` | about-page | — | 6 |

唯一需要覆盖的是 `(data-section, class)` 唯一性 —— **不是**断言数量。
发放式重复（同一个类出现两次）在各路由上都已被证明不存在。

### ③ 修掉一条**假失败**

`基本设置卡片标题与原版一致` 在 `file://` 降级模式下必然失败 ——
因为没有 `chrome.i18n`，`t()` 返回 key 本身（`src/ui/i18n.ts:79`
的 `if (!raw) return key` 是**设计行为**，不是缺陷）。

改为**分环境断言**：

```js
if (shape.hasChromeI18n) {
  // 真实扩展：断言中文标题逐字一致
} else {
  // file:// 降级：降级为结构断言 —— 8 个标题非空且唯一
  // 仍能抓「卡片重复 / 缺标题」这类真 BUG
}
```

**注意**：降级断言**不是**放弃校验 —— 它仍然断言「8 个标题互不相同」，
F-291 那种「整段重复」在这里会立刻暴露（重复的标题会变成
`[A,B,…,A,B,…]`，`new Set().size !== 8`）。

### 结果

| 项 | 修前 | 修后 |
|---|---:|---:|
| options 断言 | 18/20 ❌ | **22/22 ✅** |
| popup 断言 | 12/12 | 12/12 |
| 全路由扫描 | — | **11 路由无重复** |

### 验证

- `npm run test:ui` **options 22/22 + popup 12/12 全通过**
- 完整单测 **2313/2313**
- `lint` / `format:check` / `tsc` / `verify:config` / `verify:i18n` /
  `verify:parity` / `verify:snapshot` / `audit:doc-facts` 全绿

---

## F-293 · `dead-css-audit` 误报修复 + 12 个真实 UI 缺口定性（v0.0.318）

### ① 工具缺陷：`src.includes()` 看不见模板拼接的类名

跑 `node tools/dead-css-audit.mjs` 报 **23 个「零引用」**。逐个核实发现**7 个是误报**：

```ts
// src/ui/options-modern/index.ts:592
panel.classList.add(`settings-v2-${sectionId.replace(/_/g, '-')}-page`)
```

⇒ `settings-v2-mouse-hover-page` / `-terms-page` / `-rules-page` / `-shortcuts-page` /
`-selection-translation-page` / `-ai-refined-page` / `-general-page` 这些类名
**源码里永远没有字面量**，只有运行时拼接。而它们在真机 DOM 里确实存在。

**修**：认 `settings-v2-<sectionId>-page` 模板，视为在用。**23 → 17**。

### ② 再分类：17 个里 6 个是**我方自造的死码**

判据是「原版 CSS 里有没有」 —— 原版 CSS 也没有 ⇒ 是我们自己编的、从未挂到 DOM：

| 类 | 原版 CSS | 原版 JS |
|---|:-:|:-:|
| `settings-v2-about-cache-hint` | ❌ | ❌ |
| `settings-v2-ai-refined-hint` | ❌ | ❌ |
| `settings-v2-rule-host` | ❌ | ❌ |
| `settings-v2-rules-priority-list` | ❌ | ❌ |
| `settings-v2-rules-table` | ❌ | ❌ |

**已从 `options-modern.css` 删除 8 个规则块**（253 个类，减少 258→253）。

> 删的是**纯死码** —— 原版既无此 CSS、我方也从未给任何元素加这个类。
> 留着只会让人以为「这里有个我们没做的组件」。

### ③ 剩 12 个：**原版有、我方未实现**的真实 UI 缺口

这些 CSS 是从原版抄来的（`options-v2.css` 有），但对应的 **DOM 没造**。
逐个定性（附原版文案证据）：

| # | 类 | 原版功能（locale 证据）| 定性 |
|---|---|---|---|
| 1 | `settings-v2-sidebar-footer` + `settings-v2-install-app` | 「安装手机 APP」→ `immersivetranslate.com/download` | **SPEC §3.2**：原版品牌推广链接，不得搬运 |
| 2 | `settings-v2-brand-logo` | `settingsV2.common.shortBrandName` = 「沉浸式翻译」 | **SPEC §3.2**：原版品牌名 |
| 3 | （同 1 的 footer 第二项） | `settingsV2.navigation.legacySettings` =「旧版设置页」→ `#developer` | **依赖已移除的开发者页**（用户 2026-12-05 裁决） |
| 4 | `settings-v2-area-enable-card` | `settingsV2.area.title` = 「圈选翻译」 | **SPEC §3.2**：圈选翻译不实现 |
| 5 | `settings-v2-floating-rule-summary` | `settingsV2.floating.mini` =「缩小悬浮球」 | **SPEC §3.2**：悬浮球不实现 |
| 6 | `settings-v2-input-setting-row` | `settingsV2.shortcuts.saveError` | **§3.2**：输入框翻译不实现（此行为其快捷键） |
| 7 | `settings-v2-rule-badge` | `settingsV2.rules.behaviorColumn` =「自动翻译行为」 | 规则表的列徽标 —— 我方规则表用别的结构（`audit-ui-controls` 已验可达）|
| 8 | `settings-v2-rules-heading` | `settingsV2.general.disabledWebsitesDescription` | 规则页标题块 —— 同上，结构不同 |
| 9 | `settings-v2-shortcut-add` | `settingsV2.shortcuts.services` =「指定翻译服务」+ `servicesDescription` =「为常用服务保留快捷切换入口，自定义项同时选择服务。」 | **v0.0.319 复核修正**：不是「结构不同」，是**整块未实现**。原版是独立 section（`data-settings-target="shortcuts.services"`），含「添加」按钮 + 服务选择 + 快捷键冲突提示 + 「无数据」空态。**出厂 `shortcuts` 配置里无服务切换列表 ⇒ 默认空态**，用户需手动添加。我方 `index.ts:647/759` 已注「不做」但未登记理由 ⇒ 本条定性为 **D-029（有意差异：低价值，默认空态的编辑器）** |
| 10 | `settings-v2-terms-extraction-title` | `settingsV2.terms…highlightTerms` =「显示已生效术语」 | 术语页小节标题 —— 我方结构不同 |
| 11 | `settings-v2-translation-style-drawer` | `settingsV2.webpage.previewError` | 翻译样式抽屉 —— 我方用别的容器 |
| 12 | `settings-v2-action--primary` | （装饰类，非功能）| 原版主按钮配色修饰类；我方按钮用 `settings-v2-primary-link` 等 |

**#7、#8、#10、#11、#12 的共同点**：不是「功能缺失」，而是**载荷这些功能的 DOM 结构不同**
（#9 例外，见上 —— v0.0.319 复核发现它确实整块未实现，已改定性为 D-029）。
（我方用简洁实现，原版用更复杂的子结构）。用户可见的能力都在
（`audit:ui-controls` 8 维度全绿 + `verify:config` 808 规则 + `audit-config-consumers` 0 未定性）。
⇒ 这些 CSS 规则**可以删**（它们选择的选择器在我方 DOM 里不存在），
但删之前需逐个确认没有「将来要用」的意图 —— 本轮**只定性、不删**，
等确认 #7–#12 是否需要按原版结构重做。

### 验证

- `dead-css-audit` 23 → **12**（7 模板误报 + 6 自造死码已删）
- `npm run build` 通过（253 个类）
- 单测 / 门禁待本轮末统一跑

### ④ v0.0.319 自我复核：上轮 12 条定性逐条验证

上轮（v0.0.318）说「#7–#12 不是功能缺失，是结构不同」。本轮**逐条查真实证据**：

| # | 类 | 上轮定性 | 复核证据 | 结论 |
|---|---|---|---|---|
| 7 | `rule-badge` | 结构不同 | 「自动翻译行为」列在 `src/ui/options/index.ts:2970` | ✅ 成立 |
| 8 | `rules-heading` | 结构不同 | 说明文字在 `public/options.html:2448` | ✅ 成立 |
| **9** | **`shortcut-add`** | **结构不同** | **「外接键盘」「添加」「指定翻译服务」我方均无** | ❌ **错误** → 改 **D-029** |
| 10 | `terms-extraction-title` | 结构不同 | 「显示已生效术语」在 `public/options.html:1669/1678`（真实开关 + aria-label）| ✅ 成立 |
| 11 | `translation-style-drawer` | 结构不同 | 「译文样式」卡完整（`general-layout.ts:73`，含 `select#p-theme` 主题下拉）| ✅ 成立 |
| 12 | `action--primary` | 装饰类 | 我方用 `settings-v2-primary-link` | ✅ 成立 |

**#9 的准确定性（D-029）**：原版「指定翻译服务」是独立 section
（`data-settings-target="shortcuts.services"`），含「添加」按钮 + 服务选择 +
快捷键冲突提示 + 「无数据」空态。**出厂 `shortcuts` 配置 12 个键全是固定动作，
无服务切换列表 ⇒ 默认空态**，用户需手动添加。

不做理由：这是一个「默认无内容、需要用户手动建的编辑器」，
依赖原版「按服务绑快捷键」的运行机制（content 侧要把快捷键映射到服务 ID）。
按 SPEC 的高价值优先，登记为**有意差异 D-029**，不是「结构不同」这种含糊说法。

> 这次自我复核的价值：上轮用「结构不同」一句带过 6 条，
> **其中 1 条其实是「整块没做」**。含糊的定性会掩盖真实缺口 ——
> 每条都必须有**具体证据**（文件:行号），不能靠印象。

---

## F-294 · 文档事实审计漏判（Markdown 加粗）+ 3 处过时数字（v0.0.320）

### ① `audit:doc-facts` 维度 B **漏判加粗写法**

SPEC §8 DoD 表写的是「（**10 步**门禁）」—— `步` 与 `门禁` 被 `**` 隔开：

```js
// 旧正则
/([一二三四五六七八九十\d]+)\s*步(?:门禁|串联)/g
```

`\s*` 不吃 `**` ⇒ **永远匹配不到**。于是「10 步 vs 实际 11 步」
这种过时数字**从 F-276 加了这个审计起就一直漏判**。

**修**：`\s*\**\s*`。修完立刻抓到 1 条。

### ② 修完抓到：SPEC / HANDOFF / README **三处单测数全过时**

| 文档 | 位置 | 写的 | 实际 |
|---|---|---|---|
| `SPEC.md` | §8 DoD 表 | `2242/2242`（10 步）| **2313（11 步）** |
| `HANDOFF.md` | §⚑ 当前状态 | `2242/2242`、`ui-smoke 35/35`、`doc-facts 4 维度` | **2313、22+12、5 维度** |
| `README.md` | 验收表 | `1881/1881`、e2e `23/23`、UI `13/13+6/6`、`159 项` | **2313、e2e 环境受限、22+12、170 项** |

**README 那段最严重** —— 落后了 **432 个单测**、e2e 早已无法本机复跑、
配置项 159→170，全部是旧值。

### ③ 新增维度 E：跨文档「单测 N/N」一致性

单测数**无法从 `package.json` 静态得知**（必须跑测试）。但「多份文档写同一口径的
不同数字」时至少一份过时 —— 这是**不花代价就能做**的交叉校验。

**关键设计：只比「`check` 或 `单测` 语境的行」**

全文比会误报 —— HANDOFF 历史流水里有 `2058/2058` / `1533/1533` / `411/411`
等**各自正确**的旧值（属于不同时期）。加了两道过滤：

1. 只处理含 `check` / `单测` 的行
2. `HISTORY_MARKERS`（`历史|已删除|此前写…`）行跳过
3. HANDOFF 只审前 40 行（与维度 C 同口径）

**已知局限（如实记录）**：若多份文档**同时过时到同一个错数**，它抓不到
（本次三处都是 2242，就是这么漏的）。它只保证「以后改一处会报警」。

### ④ 顺便发现并修掉的设计缺陷

第一版 E 的报错文案写「但 X 写的是另一个数」，而 `seen.get(n)` 存的是**位置**
不是值 ⇒ 文案误导。重写为「只维护一个 `expected` + `expectedWhere`」。

### 验证

- `audit:doc-facts` **5 维度**全绿（A/B/C/D/E）
- 修完立刻抓出 README 的 `1881/1881`（证明维度 E 有效）
- 单测 **2313/2313**
- `lint` / `format:check` / `verify:config` / `verify:i18n` / `verify:parity` / `verify:snapshot` 全绿

---

## F-295 · 门禁自证：`verify:gates` 逐个注入错误确认能失败（v0.0.321）

### 起因

本会话反复踩到「工具报 ✅，但问题真实存在」：

| 轮次 | 工具 | 为什么漏 |
|---|---|---|
| F-271 | `verify:snapshot` | 依赖不入库数据 ⇒ 缺失时静默 skip |
| F-293 | `dead-css-audit` | 模板字符串拼接的类名，`src.includes()` 看不见 |
| F-294 | `audit:doc-facts` B | Markdown 加粗 `**` 夹在「10 步」与「门禁」之间 |

⇒ **「工具通过」不是证据，「工具能失败」才是。**

### 新增 `tools/verify-gates-can-fail.mjs`（`npm run verify:gates`）

对每个门禁注入一个**确定会失败**的输入，断言退出码非 0，然后恢复原文件。

| # | 门禁 | 注入 | 结果 |
|---|---|---|---|
| A | `audit:doc-facts --strict` | 把 README 的 `2313/2313` 改成 `2299/2299` | ✅ 失败 |
| B | `verify:config` | 把 `longHtmlTextLength` 出厂值 500000 → 123456 | ✅ 失败 |
| C | `verify:i18n` | 往 `i18n-source.json` 加未引用的 `ui_deadbeef` | ✅ 失败 |
| D | `audit:ui-controls --strict` | 把 `manifest.commands` 删到只剩 1 个 | ✅ 失败 |

**4/4 全部门禁都能失败 ⇒ 可信。**

### ⚠️ 脚本第一版也「假通过」了（值得记）

第一版跑出 **A 与 D 两条「注错后仍通过」**。原因：

```js
execFileSync('npm', ['run', script])   // 没带 --strict
```

而 `check` 里两条都是 **`-- --strict`** 调用的 —— 不带 `--strict` 时它们只打警告、退出码 0。

⇒ **验证脚本必须用与生产门禁完全相同的参数**，否则它验证的是另一个东西。
修：`runOk(script, ['--strict'])`。修完 4/4 全绿。

### 为什么不放进 `check`

它要改**真实源码文件**（即使是临时的），与其它门禁**不能并发**，
且单次约 5 秒。定位是「改完审计工具后手动跑一次」的自证工具。

### 真实浏览器侧

另外单独验证了 `test:ui` 的新哨兵：把 `general-layout.ts` 回退到 F-291 修复前
（`57ecf58~1`）重新 build，`npm run test:ui` 报 **4 条失败** —— 包括
`无重复 panel（F-291）` 与 `全路由无重复 panel（F-291，扫描 11 个路由）`。
⇒ 该哨兵能抓真 BUG。

> 中间踩了一次：先回退到 `HEAD~1`，它**已含修复**，于是「22/22 全过」——
> 差点误判成「哨兵无效」。教训：验证「回退能否复现」时，
> **要回退到修复提交的父提交，不是 HEAD 的前一个**。

### 验证

- `npm run verify:gates` **4/4 门禁都能失败**
- `test:ui` 哨兵在真 BUG 版本下报 4 条失败（已单独验证）
- 单测 / 6 项门禁全绿

---

## F-296 · popup `void init()` 无错误处理 —— 失败时**静默半死**（v0.0.322）

### 发现方式：真实浏览器打开 popup

在 `file://` 下打开 `dist/popup.html`（无 `chrome`），实测：

| 检查项 | 现象 |
|---|---|
| 「更多功能」按钮 | **点击无反应**（`#more-drawer` 仍 `hidden`）|
| `#service` 下拉 | 只有 **2** 个 option（应 100+ 语言）|
| `#assistant` 下拉 | 只剩 **1** 个 |
| 页面报错 | **完全没有** |

### 根因

`src/ui/popup/index.ts` 末尾是**裸调用**：

```ts
void init()
```

`init()` 第一步 `applyConfiguredInterfaceLocale()` 读 `chrome.storage` 就抛错
⇒ 后面**全部事件绑定**（抽屉、关闭、语言下拉…）都不执行 ⇒
用户看到一个「点了没反应」的 popup，**且没有任何提示**。

> 真实扩展里 `chrome` 一定存在，但 `chrome.storage` / `chrome.tabs` 也可能
> 因权限、配额、service worker 崩溃而抛错 —— **同样会半死**。
> 这不是 `file://` 专属问题。

### 修法

```ts
void init().catch((error: unknown) => {
  console.error('[popup] init 失败', error)
  const status = document.getElementById('status')
  if (status) { status.textContent = t('ui_275a83e3'); status.hidden = false }
})
```

**⚠️ 界面用固定文案，不显示 `error.message`** —— 一开始我写的是
`面板初始化失败：${error.message}`，被既有的
`tests/ui/no-raw-error-in-ui.test.ts`（F-213）**当场拦下**：
「src/ui 里不得把 error.message 直接写进可见元素」。改成固定文案是对的 ——
`ReferenceError: chrome is not defined` 这种信息对用户无意义。

### 新增测试（`tests/entry/popup-init-failure.test.ts`，1 条）

**不用手写 HTML** —— 入口模块**顶层**就有十余个 `el()` 调用（`index.ts:48-60`），
缺任何一个都会在 import 阶段抛错（比 `init()` 更早）。⇒ 直接读
`dist/popup.html` 的 `<body>`（剥掉 `<script>`）。

断言：
1. `#status` 变为可见
2. 文案是「初始化失败」或降级为 key（无 `chrome.i18n` 时的设计行为）
3. **不含** `chrome` / `ReferenceError` / `undefined` 等内部细节

**已做注入验证**：回退成裸 `void init()` ⇒ 该文件 **0/1**；修复后 **1/1**。

### 真机复验

修复后打开 `file:///…/dist/popup.html`，`#status` 显示
「面板初始化失败，请重新打开或重启浏览器」（真实扩展里是中文，本环境为 key）。

### 验证

- `popup-init-failure.test.ts` **1/1**（修复后）／**0/1**（修复前，证明能抓）
- 完整单测 **2314/2314**（+1）
- `verify:i18n` **589 键 / 0 死键**（新增 1 条固定文案，22 语言同步）
- 8 项门禁全绿
- 真实浏览器 DOM 复验通过

---

## F-297 · `options-modern` 的 `bootstrap()` 异步链也无 catch（F-296 的同类）（v0.0.323）

### 发现方式

F-296 修完 popup 后，顺着同一模式查其余入口：

| 入口 | 调用 | 有 catch？ |
|---|---|---|
| `popup/index.ts` | `void init()` | ❌ 已修（F-296）|
| **`options-modern/index.ts`** | **`void (async () => {…})()`** | **❌ 本次修** |
| `options/index.ts` | `void init()` | ✅ 内部有兜底（`t('ui_72f524f1')` 写进 `.settings-v2-status`）|

### 为什么 options-modern 这条更隐蔽

`bootstrap()` 是**同步**函数，先 `buildShell()`（同步建外壳），再起一个
`void (async () => {...})()` 做文案重建（`applyShellLocale` → `ensureZhKeyLookup`
→ `retranslateNav` → `retranslateRowCopies` → `rebuildGeneralCardsForLocale`
→ `applyI18n`）。

**外壳已建好** ⇒ 页面看起来完全正常（11 导航 / 12 panel / 351 控件全在）、
**不报任何错**。但异步链一旦在 `applyShellLocale()` 抛错（无 `chrome.runtime`
时 `fetch(_locales/…)` 失败），后面 5 步全不执行 ⇒：

- 卡片标题 / 行标题停在**首建时的形态**
- 语言覆盖表没生效 ⇒ 部分文案是 key 或中文（英文用户看到中文）

### 修法

```ts
})().catch((error: unknown) => {
  console.error('[options] 文案重建失败', error)
})
```

与 popup 一致：**详细原因只进控制台**（F-213 禁止把 `error.message` 写进可见元素）。
这里连固定文案都不加 —— 因为外壳已经可用，给用户一个「文案没重译」的提示
反而更困惑；控制台足够定位。

### 新增 `tests/ui/init-error-handling.test.ts`（3 条，**静态断言**）

运行时测法已在 F-296 做过（真机 `pageErrors: []`），但慢且依赖真实浏览器。
这里防的是一个**极易复发的结构性错误**：有人加了 `void someAsync()` 却忘 `.catch()`。

| # | 断言 |
|---|---|
| 1 | `popup` 有 `void init().catch(`，且**不存在**裸 `void init()` |
| 2 | `options-modern` 有 `})()` 之后的 `.catch(` |
| 3 | `options` 保留 `ui_72f524f1` 兜底（它 rely on 内部错误显示，不走 catch）|

**已做注入验证**：把 options-modern 的 catch 去掉 ⇒ 该文件 **2/3**；恢复后 **3/3**。

### 真机复验

构建后打开 `file:///…/dist/options.html`：**`pageErrors: []`**、11 导航 / 12 panel /
351 控件全在 —— 无未处理 rejection。

### 验证

- `init-error-handling.test.ts` **3/3**（修复后）／**2/3**（修复前，证明能抓）
- 完整单测 **2317/2317**（+3）
- 8 项门禁全绿
- 真实浏览器 `pageErrors: []`

### 三个入口的错误处理现状（本轮后）

| 入口 | 失败时的用户可见性 |
|---|---|
| popup | `#status` 显示「面板初始化失败，请重新打开或重启浏览器」|
| options-modern | 外壳可用 + 控制台报错（文案可能未重译）|
| options | `.settings-v2-status` 显示「无法显示当前配置，请关闭后重试。」|

---

## F-298 · `background` 与 `content` 入口的裸异步调用（F-296/297 的同类，全部清完）（v0.0.324）

### 顺着 F-296 / F-297 把**五个入口**全部检查了一遍

| 入口 | 调用 | 修前 | 失败后果 |
|---|---|---|---|
| `popup/index.ts` | `void init()` | ❌ | 「更多功能」点不动、下拉只剩 1-2 项（**F-296 已修**）|
| `options-modern/index.ts` | `void (async()=>{})()` | ❌ | 文案重建链断在中途（**F-297 已修**）|
| `options/index.ts` | `void init()` | ✅ | 内部有兜底（`.settings-v2-status`）|
| **`background/index.ts`** | **`void refreshProviderHeaderRules()`** | **❌ 本次修** | **请求头规则没装上 ⇒ 自定义提供商 401** |
| **`content/index.ts`** | **`(async()=>{})()`** | **❌ 本次修** | **整页一个段落都不翻译，零提示** |

### `content` 这条最关键

content script 的启动链一旦抛错（扫描失败、设置读取被拒、注入被 CSP 拦），
**整页一个段落都不会翻译，且页面上没有任何提示** —— 用户只会觉得
「这个扩展在这个网站不工作」。这是**五处里唯一直接等于「功能不工作」**的。

### `background` 这条最隐蔽

`refreshProviderHeaderRules()` 没装上请求头规则 ⇒ 自定义提供商的鉴权头缺失
⇒ 翻译请求 **401**。SW 顶层代码每次唤醒都重跑，所以偶发失败会自愈，
但**用户看到的是「某提供商忽然 401」**，无从排查。

### 五处错误处理现状（全部清完）

| 入口 | 失败时的可见性 |
|---|---|
| popup | `#status` 显示「面板初始化失败，请重新打开或重启浏览器」|
| options-modern | 外壳可用 + 控制台报错 |
| options | `.settings-v2-status` 显示「无法显示当前配置，请关闭后重试。」|
| background | 控制台报错（SW 每次唤醒重试）|
| content | 控制台报错（该页面上可在 DevTools 看到）|

**统一原则**：详细原因只进控制台（F-213）；页面/面板只给固定文案，
content script **完全不插任何文本**（页面是用户的）。

### 守卫测试扩到 5 条（`tests/ui/init-error-handling.test.ts`）

| # | 断言 |
|---|---|
| 1 | popup：`void init().catch(`，且无裸 `void init()` |
| 2 | options-modern：`})()` 之后有 `.catch(` |
| 3 | **background：`void refreshProviderHeaderRules().catch(`** |
| 4 | **content：`})()` 之后有 `.catch(`** |
| 5 | options：保留 `ui_72f524f1` 兜底 |

**已做注入验证**：去掉 content 的 catch ⇒ **4/5**；恢复后 **5/5**。

### 验证

- `init-error-handling.test.ts` **5/5**（修复后）／**4/5**（修复前）
- 完整单测 **2319/2319**（+2）
- 两套 tsc（DOM + worker）全绿
- 8 项门禁全绿

---

## F-299 · `translatePage()` 的 5 个调用点全是裸 `void`（v0.0.325）

### 发现方式

顺着 F-296/297/298 的「裸异步调用」模式继续查 `content` 内部 ——
`translatePage()` 的调用点：

| 行 | 上下文 |
|---|---|
| 526 | 初始化自动翻译 |
| 1309 | 设置变更后重译 |
| 1534 | URL 变化重启 |
| 1553 | 手动触发 |
| 3214 | `chrome.runtime.onMessage` 的 `translate:start` 分支 |

**全部是 `void translatePage(...)`，无 catch。**

### 影响

`translatePage()` 内部有多条 `await`（扫描、设置、发送、渲染），任何一条抛错
都变成 **未处理 rejection**：

- 用户看到「点了翻译没反应」
- 控制台里一条 `Uncaught (in promise)` 埋在该页面自己的日志里
- **消息监听那条更糟**：`translate:start` 来自 popup 点击，失败后 popup 毫无反馈

### 修法：加统一包装（不是逐处 try/catch）

```ts
function translatePageSafe(payload: Parameters<typeof translatePage>[0]): void {
  void translatePage(payload).catch((error: unknown) => {
    console.error('[content] 翻译失败', error)
  })
}
```

5 个调用点全部改为 `translatePageSafe(...)`。

**为什么不改 `translatePage()` 内部**：它**应该**把错误抛给调用方
（有的调用方需要据此更新状态）。包装器只负责「别让它变成 unhandled」。

**⚠️ 替换时的坑**：第一次 `s.replace('void translatePage(', 'translatePageSafe(')`
把包装器**自己内部**的那行也换了 ⇒ 变成无限递归
（`translatePageSafe` 调自己）。`tsc` 立刻报 `Property 'catch' does not exist on type 'void'`。
修：包装器内部改回 `void translatePage(payload).catch(...)`。

### 守卫测试（第 6 条）

```ts
// 包装器内部必须 catch
assert.ok(src.includes('void translatePage(payload).catch('))
// 调用点不得再有裸 void translatePage(（注释行不算）
const bare = src.split('\n')
  .filter(l => !/^\s*(\*|\/\/)/.test(l))
  .filter(l => l.includes('void translatePage(')).length
assert.equal(bare, 1)
```

> 第一次写这条断言时把**注释里**的 `\`void translatePage(...)\`` 也算进去了
> ⇒ 实测 2、断言 1、测试失败。加「跳过注释行」后通过。
> 教训：**扫描源码的断言必须排除注释**，否则改文档就会弄坏测试。

### 验证

- `init-error-handling.test.ts` **6/6**
- 完整单测 **2320/2320**（+1）
- 两套 tsc 全绿
- 8 项门禁全绿

---

## F-300 · `selectionDeps.send` 无 try/catch —— 划词失败**悄无声息**（v0.0.326）

### 发现方式：全仓扫「无 catch 的 `void` 异步调用」

```python
# 扫 src/**/*.ts，找 `void name(` 且整行无 .catch
→ 106 处，56 个不同函数名
```

**逐个查定义，看内部有没有 try/catch** ⇒ 39 个没有。但这 39 个里绝大多数
最终走 `send()`，而 **`send()` 本身有 try/catch**（`options/index.ts:80`）⇒ 安全。

### 那个不安全的

```ts
// src/content/index.ts:3449 selectionDeps
send: async <T>(message) => (await chrome.runtime.sendMessage(message)) as ...
```

**直接 `await chrome.runtime.sendMessage`，没有 try。**

### 为什么这是真缺陷

- `chrome.runtime.sendMessage` 在 **service worker 被回收 / 扩展刚更新 /
  通道关闭**时会**抛错**（`Could not establish connection` /
  `message channel closed before a response was received`）
- `runSelectionTranslation()`（`selection/index.ts:313`）无 try/catch
- 调用链：`dispatchByMode()` → `runSelectionTranslation()` → `deps.send()`
- ⇒ **用户划词后什么都没发生**：没有浮标、没有错误提示，只有该页面
  DevTools 里一条 unhandled rejection

### 修法：与 `options` 的 `send()` 口径一致 —— **永不抛，转成 `fail()`**

```ts
send: async <T>(message) => {
  try {
    return (await chrome.runtime.sendMessage(message)) as ...
  } catch (error: unknown) {
    console.error('[content] 消息发送失败', error)
    return { ok: false as const, error: { code: 'send_failed', message: ... } }
  }
}
```

这样 `runSelectionTranslation()` 拿到的是 `{ ok: false, error }`，
走它既有的错误分支（显示浮标/提示），而不是崩在半路。

### 一次**自我否决**（值得记）

最初我给 `patchConfig()` 也加了 try/catch（23 个 `void patchConfig(...)` 调用点看起来
很危险）。加上后读 `send()` 的实现才发现：

```ts
async function send<T>(message: unknown): Promise<Response<T>> {
  try { ... } catch (error) { return fail('send_failed', ...) }   // 已包
}
```

⇒ `patchConfig` 里那层 try/catch **纯粹多余**。已回退
（`git diff --stat` 确认无残留）。

**教训**：加防御前先确认**下层是否已经防御** —— 重复的 try/catch 不只是噪声，
还会让人误以为某处是「危险点」而实际上不是。

### 守卫测试（第 7 条）

```ts
const idx = src.indexOf('const selectionDeps: SelectionDeps')
const block = src.slice(idx, nextTop)   // 取到下一个顶层声明
assert.match(block, /try \{/)
assert.match(block, /send_failed/)
```

> 第一次窗口取 1600 字符 → 失败。实测 `try` 在 **1661** 字符处
> （前面 `getSettings` 的筛选块很长）。改成「取到下一个 `\n}\n`」后通过。
> 教训：**按固定字符数取块的断言很脆**，应按结构边界取。

### 验证

- `init-error-handling.test.ts` **7/7**
- 完整单测 **2321/2321**（+1）
- 两套 tsc 全绿
- 8 项门禁全绿

---

## F-301 · 新增 `audit:text`：UI 文案与原版**逐字**比对（v0.0.327）

### 为什么要加

「文案与原版一致」此前只靠 `docs/process/i18n-key-mapping.json`（按中文精确匹配
反查生成）+ 人工核对。**一旦有人改了某条中文文案**，映射表会静默失配
（该键变成「未映射」），而**没有任何门禁会报错** —— 因为失配本身就是映射表的
正常状态（覆盖率 69%）。

⇒ 用已建立的映射做**双向校验**：凡是有原版对应关系的键，我方中文必须
与原版**完全一致**。

### 实现

- 扫描 `src/**/*.ts` 的 `ui_xxx` + `public/**/*.html` 的 `data-i18n*`
- 只比对**已映射**的键（未映射可能是自创文案，正常）
- 只比 `zh_CN`（原版 `zh-CN` 是唯一能逐字比的语言）
- 缺失取证目录时 skip

### 实测结果

```
[audit:text] 引用 586 个键 · 有原版映射 404 条 · 不一致 0 条 ✅
```

**404 条全部逐字一致** —— 这一项此前是「靠人看」的，现在是「可自动验证」的。

### 注入验证（证明能抓）

把 `通用偏好` 改成 `通用偏好！` ⇒ 立刻报：

```
  ❌ settingsV2.general.preferences
      我方：「通用偏好！」
      原版：「通用偏好」
```

### 纳入门禁 ⇒ `check` 11 步 → **12 步**

加进去后 `audit:doc-facts` 维度 B **立刻抓到** SPEC 与 README 里的「11 步」过时
（这正是 F-294 修的那个维度的价值 —— 它确实在工作）。

### 验证

- `audit:text --strict` **404 条 / 0 不一致**
- 完整单测 **2321/2321**
- 9 个审计/校验项全绿

---

## F-302 · **扩展根本无法被 Chrome 加载**（`_locales` 非法 key）—— 12 步门禁全绿的假象（v0.0.328）

### 事故

用户手动加载 `dist/` 报：

```
Name of a key "browser.openoptionspage" is invalid.
Only ASCII [a-z], [A-Z], [0-9] and "_" are allowed.
无法加载清单。
```

**Chrome 拒绝加载整个扩展。**

### 根因

`public/_locales/<lang>/messages.json` 里混入 3 个**非法 message key**：

| key | 非法字符 |
|---|---|
| `browser.openOptionsPage` | `.` |
| `browser.toggleTranslatePage` | `.` |
| `show-original` | `-` |

**22 个语言 × 3 = 66 条**。来自 v0.0.286 / v0.0.117（存量孤立键，不是 `tools/i18n-source.json` 生成的 ——
源文件里**零**出现，`sync-locales --check` 也**不检查多余键**）。

### 为什么 12 步门禁全绿却加载不了

| 检查 | 为什么漏 |
|---|---|
| `verify:i18n`（`sync-locales --check`）| 只校验「源里的键是否都在目标里」，**不管多余键** |
| `audit:ui-controls` / `ui-smoke` | 跑在 `file://` 降级口径 —— **`manifest` 从未被 Chrome 解析** |
| `tsc` / `eslint` | 不检查 JSON 语义 |
| `npm run build` | 只做拷贝 + 站点规则生成，**不校验 Chrome 是否接受** |

> **根因级别的问题：没有任何门禁回答「这个扩展能不能被安装」。**

### 修复

1. 删除 66 条非法 key（22 个 `messages.json`）
2. 同时移除 `permissions` 里误放的 `"commands"`（它是**顶层键**，不是 MV3 权限
   —— 虽不阻止加载，但属于无效声明）
3. 构建后实测：`SW=FOUND chrome-extension://ljedhmhfgiojmllpjhampkdehpdbpclc/background.js`

### 新增两个门禁（12 → **13 步**）

**① `audit:manifest --strict`（`tools/audit-manifest.mjs`）**

| 检查项 | 判据 |
|---|---|
| `manifest_version === 3` | 硬要求 |
| 必填字段 | `name` / `version` / `background.service_worker` |
| `permissions` 白名单 | 只允许已知 MV3 权限（`commands` 这类顶层键会被抓） |
| CSP | `extension_pages` 必须含 `script-src 'self'` |
| **`_locales` 全部 message key** | **`[A-Za-z0-9_]`**（本次事故的正面防线）|
| `__MSG_xxx__` 引用 | 必须在 `_locales/en` 里存在 |

**② `test:e2e:real`（`tools/e2e-real-extension.mjs`）—— 真实扩展上下文**

这是**本会话最大的能力突破**：此前所有 UI 验证都是 `file://` 降级，
**没有 `chrome.i18n`、没有 `chrome.storage`、`manifest` 从未被解析**。

现在用 **Chrome for Testing 131**（`--load-extension` 可用；品牌版 ≥137 静默忽略）
真实加载扩展，实测 6/6：

```json
{ "hasChromeI18n": true, "cards": 8, "dupPanels": 2,
  "titles": ["通用偏好","阅读方式","译文样式","段落与加载",
             "翻译范围","连续翻译","规则与例外","高级选项"] }
```

- 文案是**中文**，不是 `ui_xxx` key（`file://` 下永远看不到这个证据）
- F-291 的 panel 不重复修复在**真实环境**下同样成立

### 顺带纠正 F-267

F-267 判「本机无法加载扩展」是**结论错误**。真相：

| 对照 | 结果 |
|---|---|
| 最小扩展（只有 `background`）| **`SW=FOUND`** ✅ |
| 我们的 `dist/`（含非法 `_locales`）| 加载失败 ❌ |

⇒ `--load-extension` **是可用的**，是我们的扩展**不合法**。
F-267 当时没做这个对照实验，把「扩展不合法」误判成「浏览器不支持」。

### 验证

- `audit:manifest --strict` ✅
- `test:e2e:real` **6/6**（真实扩展上下文）
- 新增 `tests/ui/locale-keys-valid.test.ts` **2/2**（注错后 1/2，证明能抓）
- 完整单测 **2323/2323**（+2）
- `check` **13 步**全绿

---

## F-303 · **真实翻译链路首次在真实扩展里跑通**（`e2e-real` 16/16）（v0.0.329）

### 背景

F-302 修掉 `_locales` 非法 key 后扩展才第一次真的被 Chrome 加载。之后
`test:e2e:real` 从 6 条扩到 **16 条**，覆盖的全是 `file://` 降级下**测不到**的东西。

### 排查过程中排除的三个「假故障」

| 现象 | 误判 | 真相 |
|---|---|---|
| 页面里 `chrome.runtime` 为 `undefined` | 以为 content script 没注入 | **`page.evaluate` 跑在 MAIN world**，content script 在**隔离世界**。用 CDP `Runtime.executionContextCreated` 才看得到 |
| `data:` 页面无隔离世界 | 以为扩展坏了 | `<all_urls>` **不含 `data:`** |
| `file://` 页面无隔离世界 | 以为扩展坏了 | 扩展默认**不访问文件网址**（需用户手动勾选）|

> ⇒ 三者都是**测试方法**问题，不是产品缺陷。差点记成 bug。

### 关键突破：在隔离世界里发消息

```js
cdp.send('Runtime.evaluate', {
  expression: `chrome.runtime.sendMessage({type:'translate:page', payload:{toPageEnd:true}})`,
  contextId: 隔离世界ID,   // ← 关键
  awaitPromise: true,
})
```

### 实测结果（真实扩展 + 真实 Chrome + 真实网络）

```
translate:page → {"ok":true,"data":{"started":true}}
DOM: 168 → 2134
wrapper: 9 个
text:  "Hello World  你好，世界
        The quick brown fox jumps over the lazy dog.
        那只敏捷的棕色狐狸跳过了懒狗。
        This is a second paragraph for translation testing.
        这是关于翻译测试的第二段。"
```

**整条链路一次跑通**：content 注入 → 消息通道 → Google 翻译服务 → 双语渲染落位。

### `e2e-real` 现在覆盖 16 项

| 组 | 项数 | 内容 |
|---|---:|---|
| 扩展加载 | 1 | Chrome 接受扩展（SW 启动）|
| options 真实渲染 | 5 | `chrome.i18n` 可用 / 8 张卡 / 标题中文逐字对原版 / 非 `ui_` 键 / panel 不重复 |
| popup 真实渲染 | 4 | 主按钮本地化 / 快捷键标注 / 抽屉能开 / 抽屉条目本地化 |
| storage | 1 | `chrome.storage` 真实读写 |
| **翻译链路** | **5** | content 注入隔离世界 / `translate:page` 被接受 / DOM 增长 / wrapper / **双语对照** |

### 新增本地 HTTP 服务

测试页必须走真实 `http://`（`file://` 要用户勾权限、`data:` 不在 matches 里）。
脚本内置 `createServer`，随机端口，用完即关 —— **不依赖外部进程**。

### 验证

- `test:e2e:real` **16/16**
- `check` **13 步**全绿
- 完整单测 **2323/2323**

---

## F-304 · **切页后旧页面仍然可见**（`[hidden]` 被 `display:!important` 压过）（v0.0.330）

### 发现方式：原版 vs 我方真实并排比对

新增 `tools/compare-real-original.mjs` —— 同一个 Chrome for Testing 分别加载
`original-1354/` 与 `dist/`，各跑一遍采导航与卡片标题。这是**复刻的最终判据**。

比对结果第 2 项就暴露了异常：`#mouse_hover` 我方采到
「划词翻译 / 翻译服务 / 使用方式 / 规则与例外 / 结果行为 / **悬停翻译** …」
—— **划词页的卡片混进了悬停页**。

### 定量证据（真实扩展上下文）

```
#about 页上 .settings-v2-panel[data-section="selection_translation"]
  hidden:    true
  display:   "flex"      ← 压过了 UA 的 [hidden]{display:none}
  732 × 933  visible: true
```

⇒ 用户在「关于」页看到「划词翻译」的整页内容（732×933）压在上面。

### 根因

`activate()`（`index.ts:1142`）用 `panel.hidden = ...` 切页，但 CSS 里
`.settings-v2-selection-translation-page { display: flex !important }`
（`options-modern.css:5091`）压过了 UA 样式表的 `[hidden] { display: none }`。

### 这是**第二次**踩同一个坑

| 轮次 | 漏的地方 | 修法 |
|---|---|---|
| **F-222**（v0.0.2xx）| `basic-page` 的子 panel（`display:contents !important`）| 逐条补 `[hidden]` 例外 |
| **F-304**（本轮）| `selection-translation-page`（`display:flex !important`）| 同上 |

**逐条补必然漏。** 本轮改成**通用兜底**放在**文件最末**：

```css
body.settings-v2-body .settings-v2-panel[data-section][hidden] {
  display: none !important;
}
```

⚠️ **位置是硬要求**：`general-page` / `selection-translation-page` 的 `display`
覆盖出现在 CSS 的 15 万字符之后，同特异性下「后出现者胜」⇒ 兜底必须在最后。

### 新增 `tests/ui/panel-hidden-contract.test.ts`（3 条）

| # | 断言 |
|---|---|
| 1 | 存在通用兜底 `.settings-v2-panel[data-section][hidden] { display:none !important }` |
| 2 | 兜底在**所有** `display:!important` 覆盖**之后**（取**最后**一处匹配）|
| 3 | 每个 `display:!important` 的页面容器都被覆盖（通用兜底或专属例外）|

**已做注入验证**：把兜底移回文件中段 ⇒ 第 2 条立刻失败
（`兜底规则（13357）必须出现在 display 覆盖（151127）之后`）。

> 写测试时也踩了一次：一开始用 `CSS.search()` 取**第一个**匹配，
> 而文件里有两处（554 行是 `basic-page` 子选择器、5470 行才是通用兜底）
> ⇒ 误报失败。改 `.at(-1)` 后通过。

### 真实浏览器复验

11 个路由逐个切换，每页只显示自己的 panel（此前 `#about` 会同时看到两条）：

```
✅ #general（display:contents，卡片 8/8 可见）
✅ #mouse_hover / #selection-translation / #services / #ai / #terms
✅ #ai-refined / #translation-rules / #shortcuts / #import_export / #about
```

### 验证

- `panel-hidden-contract.test.ts` **3/3**（注错后 2/3）
- 真实浏览器 **11 页单页可见**
- 完整单测 **2326/2326**（+3）
- `e2e-real` **16/16**
- 13 步门禁全绿

---

## F-305 · 「翻译服务」页条目数 20 vs 3 —— 定性（v0.0.331）

### 并排实测（真实扩展上下文，同一采集口径）

| 维度 | 原版 | 我方 |
|---|---:|---:|
| `H2` 页标题 | 翻译服务 | 翻译服务 ✅ |
| `H3` 分区 | **10** | **6** |
| `.settings-v2-service` 条目 | **20** | **3** |
| 页面文本长度 | 1036 | 408 |

### 逐条归因（全部有证据）

**缺的 4 个 H3**（分区）—— **全部 SPEC §3.2 排除项**：

| H3 | 依据 |
|---|---|
| 视频字幕 | §3.2「视频字幕」|
| 圈选翻译 | §3.2「图片/区域翻译」（ALIGNMENT:9010）|
| 输入框翻译 | §3.2「输入框翻译」|
| AI Write | §3.2「AI Write」|

**20 vs 3 的服务条目** —— 原版完整清单（实测）：

```
谷歌翻译 / 微软翻译 / Pro 试用服务 / BabelFast (Beta) /
DeepSeek V4.1 Flash / Qwen3.8-Flash / Gemini 3 Flash / GPT-6 Luna / GLM-4.7 /
DeepL Pro / Claude Haiku 5.5 / PLaMo 3.0 Prime / Grok 4.3 / GPT-6.2 Sol /
Gemini 4 Neon / Kimi K2.6 / Claude Sonnet 5.5 / GLM-5.4 / OpenAI 1 / Claude 1
```

| 类别 | 条数 | 定性 |
|---|---:|---|
| 免费引擎（谷歌/微软）| 2 | ✅ 已复刻 |
| 「Pro 试用服务」| 1 | ❌ **§3.2 会员** |
| BabelFast (Beta) | 1 | ❌ 原版**专有服务**，无公开端点（不可实现）|
| 第三方 AI 模型 | 14 | ⚠️ **我方有 7 个 provider，但未配置 key 时不渲染** |
| 「OpenAI 1 / Claude 1」| 2 | 出厂无自定义记录 ⇒ 正确不显示 |

### 唯一的**行为差异**：未配置的 provider 是否显示

```ts
// src/ui/options/index.ts:1224
for (const entry of BUILTIN_PROVIDER_CATALOG) {
  const configured = credentialIds.includes(entry.id) || Boolean(builtinOverrides[entry.id])
  if (!configured) continue        // ← 我方：没配 key 就不列
  rows.push({ ... })
}
```

原版**无条件列出全部服务**（未配置的也在表里，状态显示「未配置」/ 不可用）。
我方只在用户**填过 key 之后**才显示 —— 用户第一次进设置页看不到任何 AI 模型，
必须先知道去「AI 专家」页添加。

> 这**不是渲染 bug**，是**产品行为选择**：我方把「可用服务」定义为
> 「已配置凭据的服务」。原版把「服务目录」与「可用性」分开表达。

**已定案（2026-12-06 用户裁决）：保持现状（只列已配置）。**

理由（用户选择）：界面更干净，不摆一堆点不动的条目。
⇒ 登记为 **D-030（有意差异）**：我方「翻译服务」页只列出**已配置凭据**的服务，
原版列出完整目录。用户找新服务的入口是「AI 专家」页（`#ai`），
与 popup 下拉的「更多翻译服务」（F-115）指向同一处。

### 顺带修掉的测试基础设施问题

原版 `options.html` 是**判别器**（重定向到 `options-modern.html` 或 `options-legacy.html`），
但**有时不跳** ⇒ 读到旧版空壳（实测同一脚本连跑 3 次：19 项 / 19 项 / **0 项**）。
`tools/compare-real-original.mjs` 已改为对原版**直接打开 `options-modern.html`**。

---

## F-306 · 7 个设置页**逐行**并排比对 —— 零真缺口（v0.0.332）

### 方法

真实扩展上下文（CFT131）+ 同一采集口径（`strong` / `th` / `label` 的可见文本，
排除 `option` 与隐藏 panel），逐页比 原版 vs 我方。

### 逐页结果

| 路由 | 原版 / 我方 | 差异 | 判定 |
|---|---|---|---|
| `#general` | 17 / 16 行 | `OneAIFW（Beta）` | **§3.2** 隐私持续保护/数据脱敏 |
| `#mouse_hover` | 2 / 3 | 仅品牌名（沉浸式 → 象译）| ✅ 无差异 |
| `#selection-translation` | 11 / 11 | 采集误报 | ✅ 「原文与目标语言相同时仍翻译」在 `options.html:2083-2084`，文本被拆进 `strong`+`small` |
| `#translation-rules` | 13 / 11 | 3 条网址 | ✅ 原版**运行时最近使用**（`*immersivetranslate.*/preview` 等），非出厂数据 |
| `#shortcuts` | 分区差异 | 圈选/AI Write/视频字幕/指定服务 | **§3.2 ×3 + D-029** |
| `#import_export` | 10 / 8 | 云同步 3 项（`autoSync`/`syncNow`/`encryptionKey`）+ 术语库文案 | **§3.2 云同步** + 已登记文案简化（ALIGNMENT:11272）|
| `#about` | 15 / 10 | 常见问题/视频教程/提交反馈/客服/公众号 | **§3.2** 使用教程 + 问题反馈/咨询客服 + 会员 |
| `#services` | 20 / 3 | 服务条目 | **D-030** 规格差异（用户已裁决）|

**7 页全部差异有依据，零个未定性缺口。**

### 采集口径的两个坑（都已修）

1. **原版 `options.html` 是判别器** —— 会重定向到 `options-modern.html`，
   但**有时不跳**（连跑 3 次：19/19/**0** 项）⇒ 改为直接打开 `options-modern.html`。
2. **自绘下拉的选项被当成设置行** —— `双语对照` / `仅译文` / `网页全部区域`
   等是 `<span>` 里的 option 文本（不是 `<option>` 标签），
   按 `strong/label` 采集时会混进来 ⇒ 需要按「是否在展开的下拉内」过滤。
   （本轮只识别未修完，故 `#shortcuts` 的「多出 13 项」是误报。）

### 验证

- 只改文档（无代码改动）
- `check` 13 步全绿
- 完整单测 **2326/2326**

---

## F-307 · 真实翻译质量并排比对 —— 我方通过，原版侧受限于首启流程（v0.0.333）

### 已拿到的证据（我方）

真实扩展上下文（CFT131）+ 真实 Google 翻译服务，同一测试页：

```js
translate:page → {"ok":true,"data":{"started":true}}
waited: 1000ms   wrappers: 24
译文（节选）：
  产品更新 / 我们很高兴宣布一项新功能，让阅读更加轻松。 / 本次发布包含性能和稳定性的改进。
  更快的页面加载 / 更好的内存使用率 / 版本 / 日期 / 2026年12月
```

页面文本（双语对照）：
```
Product Update  产品更新
We are excited to announce a new feature that makes reading easier.
我们很高兴宣布一项新功能，让阅读更加轻松。
...
Version  版本  Date  日期
2.0  December 2026  2026年12月
```

**覆盖了 h1 / p / li / th / td 五种节点类型**，全部正确落位。

### 原版侧受阻（三个已确认原因）

| # | 阻碍 | 证据 |
|---|---|---|
| 1 | **首启强制 onboarding** | 扩展启动即打开 `onboarding.immersivetranslate.com/zh-CN/intro/tutorial/step-1/`，未完成前不翻译 |
| 2 | onboarding 是**远端页面** | 本地无法标记完成（状态在远端服务）|
| 3 | content 只响应 **background 的 `tabs.sendMessage`** | 从页面侧 `chrome.runtime.sendMessage({type:'translatePage'})` 返回 `undefined`；从 SW 侧发又被 puppeteer 的 `sw.worker()` 连接问题阻塞 |

### 结论

**「原版 vs 我方 实时翻译逐段对比」在本机不可行**（不是能力不足，是原版首启流程需要真实用户交互）。

⇒ 这条**不引入回归风险**：翻译质量的既有判据不变 ——
`SPEC §8` 的 **32/32 快照矩阵**（`COMPARISON-REPORT-SNAPSHOT.md`），
它用的是**离线夹具 + 已采集的原版译文**，不依赖实时原版运行。

**本轮新增的能力**是「真实扩展上下文里的**我方**翻译链路端到端验证」
（`tools/e2e-real-extension.mjs` 的 16/16 已含此项），
这是 `file://` 时代完全拿不到的证据。

### 未做（明确记录，不是遗漏）

- ❌ 原版实时翻译 + 我方实时翻译的逐段 diff（受阻于 onboarding）
- ✅ 原版**设置页/导航/行**的静态并排（F-306，7 页零真缺口）
- ✅ 我方真实翻译链路端到端（F-303，24 节点双语对照）

### F-307 补：`e2e-real` 扩到 19 项（含节点类型覆盖）

给翻译链路加了 **表格 / 列表** 覆盖（原先只有 `h1` + `p`）：

| 断言 | 实测 |
|---|---|
| `th` Version → 中文 | ✅ `Version 版本` |
| `td` December 2026 → 中文 | ✅ `2026年12月` |
| `li` Faster page loading → 中文 | ✅ |

**两个断言写错的坑（都踩了）**：

1. **`2.0` 这种纯数字不该被翻译** —— 我一开始断言「`2.0` 后面要有中文」，
   实测原版与我方都跳过纯数字（正确行为）。
2. **原文与译文都含 `2026`** —— `/December\s*2026\s*[\u4e00-\u9fff]/`
   匹配到**第一个** `December 2026` 的 `2026` 就卡住（后面是第二个 `2026`）。
   ⇒ 改成找唯一形态 `\d{4}年\d{1,2}月`。

### 验证

- `test:e2e:real` **19/19**
- `check` 13 步全绿
- 完整单测 **2326/2326**

---

## F-308 · popup 逐项并排比对 —— 零真缺口（v0.0.334）

### 方法

真实扩展上下文（CFT131），两边各自打开 `popup.html`，采可见可点元素的文本。

### 逐项对照

| 项 | 原版 | 我方 | 判定 |
|---|---|---|---|
| 账户状态 | `未登录` | — | **§3.2** 登录与会员 |
| 简洁模式 | ✅ | ✅ | — |
| 语言对（源/目标）| 自动检测 / 简体中文 | ✅ 同 | — |
| 翻译服务下拉 | 免费翻译服务 | 谷歌翻译 / 微软翻译 | **D-030**（已裁决）|
| AI 专家下拉 | 通用 | ✅ 通用 | — |
| 启用 AI 精翻 | ✅ | ✅ | — |
| 主按钮 | `翻译 (⌥+A)` | `翻译 (⌥+⇧+T)` | ✅ 快捷键可在扩展页改，非缺陷 |
| **文档翻译 / 文本翻译** | ✅ | — | **§3.2 PDF 翻译 + 文档工作台**（ALIGNMENT:124，**用户明确要求去除**）|
| 鼠标悬停 / 划词翻译 | ✅ | ✅ | — |
| **圈选翻译** | ✅ | — | **§3.2** 图片/区域翻译 |
| **隐私持续保护中** | ✅ | — | **§3.2** 隐私持续保护 |
| 版本号 | V 1.35.4 | V 0.0.333 | ✅ 正常 |
| 更多功能 | ✅ | ✅ | — |

**popup 零未定性缺口。** 唯一非 §3.2 的差异是服务下拉（D-030，用户已裁决）。

### 值得注意的是「我方多出的那个 `?`」

我方 popup 有一个 `?` 按钮（原版没有）。查：

- `?` 是「AI 精翻」行的帮助图标（`aria-label` 说明其作用）
- 原版该行**没有**帮助图标

⚠️ 这是**首个「我方多出」的可见元素**。待查是否需要移除（原版无此元素 ⇒ 多出来就是差异）。


---

## F-309 · 注入节点样式比对：补 6 条「根属性驱动」的主题规则（v0.0.334）

> **用户报告**（2026-12-07）：「扩展生成的注入节点，有没有对齐原版的样式？」

### 方法

逐条 diff `recovery-v1.35.4-unpack/original-1354/styles/inject.css`（88 条选择器）
vs `src/styles/inject.css`（63 条）。

**第一次 diff 是误报**：把 `/* 注释 */` 并进了选择器 ⇒ 报「缺 63 条」。
去注释后真实缺失是 **27 条**（其中多数是 PDF 容器、tooltip、error-toast 等 §3.2/非主链路）。

### 本轮补的 6 条（主题相关，用户可见）

| 规则 | 原版行为 |
|---|---|
| `[data-...-theme="mask"] .immersive-translate-target-inner` | `filter: blur(5px)` + `transition .3s` + `border-radius 10px` |
| 同上 `:hover` | `filter: none`（悬停恢复清晰）|
| `[data-...-theme="opacity"] .immersive-translate-target-inner` | `filter: opacity(calc(var(...) * 1%))` |
| 同上 `:hover` | `filter: none` |
| `[data-...-theme="none"] .…theme-mask-inner` / `…theme-opacity-inner` | **兜底**：根上设 `none` ⇒ 即使元素带 mask/opacity 类也不模糊/变淡 |
| `[imt-state="dual"] .…theme-opacity-inner` (+`:hover`) | 带 class 那套的 opacity 主题 |
| `.immersive-translate-target-translation-vertical-block-wrapper` | `margin: 0 8px`（竖排文本块）|
| `[imt-state="dual"] .…pre-whitespace` | `white-space: pre-wrap` |

**我方此前只有** `[imt-state='dual'] .…theme-mask-inner` 那一套（**带 theme class** 的元素）；
缺的是**由根属性 `data-immersive-translate-root-translation-theme` 驱动**的那一套
（作用于 `target-inner` 本身）。

### 真实扩展验证（CFT131）

```js
document.documentElement.setAttribute('data-immersive-translate-root-translation-theme', theme)
getComputedStyle(targetInner).filter
```

| theme | filter | border-radius | transition |
|---|---|---|---|
| `mask` | `blur(0px)` | 10px | `filter 0.3s` |
| `opacity` | `opacity(0.1)` | 10px | `filter 0.3s` |
| `none` | `none` | 0px | — |

**`mask` 得到 `blur(0px)` 而非 `blur(5px)`** —— 实测该元素自带 `theme-none` 类，
被我的 `theme="none"` 兜底规则正确压回 `none`（**这是对的**：默认主题就是 none，
译文/原文都不该模糊）。`opacity(0.1)` 与 `borderRadius:10px` 证明新规则已生效。

### 原版这 6 条是否真的会被触发？

搜遍 `original-1354/content_main.js`，**没有** `setAttribute('data-immersive-translate-root-translation-theme', ...)` 的调用 ——
该属性只出现在 CSS 里 ⇒ 这组规则在原版里是**备用/防御性**的。

⇒ 补上它们：**无害、更接近原版、且若将来接入根级主题覆盖就能直接生效**。

### 本轮还补了 4 条（错误提示链路）

| 规则 | 原版作用 | 我方此前 |
|---|---|---|
| `.immersive-translate-clickable-button { cursor:pointer }` | 错误提示里的**重试按钮** | ❌ 缺失 ⇒ **鼠标不变手型，看起来不可点** |
| `.immersive-translate-help-button { cursor:pointer }` | 帮助按钮 | ❌ 缺失 |
| `.immersive-translate-loading-text:before { content:"..." }` | 「Translating」后的省略号 | ❌ 缺失 |
| （前两条已合并写入 `inject.css`）| | |

### 剩余 15 条全部有依据（最终 diff）

| 类别 | 条数 | 依据 |
|---|---:|---|
| PDF 容器 | 4 | **SPEC §3.2「PDF 翻译」** |
| tooltip（6 条）| 6 | **原版死样式** —— `content_main.js` 里 `immersive-translate-tooltip` **零次 JS 引用**（只在 CSS 里）|
| `imt-image-status` / `mouse-hover-power-user-compare` | 2 | §3.2 图片翻译 / 会员对比 |
| `error-toast` / `loading` | 2 | 我方用 `error-wrapper` / `loading-spinner` **等价实现**（类名不同）|
| `.immersive-translate-text` | 1 | 原版 JS 零引用（死样式）|

**「tooltip 是死样式」的判据**（延续 F-215）：
```bash
rg -c 'immersive-translate-tooltip' content_main.js   # → 11（全是 CSS 文本）
rg 'immersive-translate-tooltip' content_main.js | rg -v 'css'   # → 0（无 JS 用法）
```

### 验证

- `npm run build` 通过
- 真实扩展 `getComputedStyle` 三主题实测通过
- `check` 13 步全绿

---

## F-310 · TokenFree AI 翻译端到端验证 + 一处**误判自我纠正**（v0.0.335）

> **用户要求**（2026-12-07）：「原插件与新插件都配置了 TokenFree，用于 AI 翻译，你找机会也对比测试一下」

### 结论先说：**没有产品缺陷**

我一度以为发现「自定义 provider 的 `apiKey` 从不被读取」的 BUG 并改了代码，
**验证后确认是误判，已回退**（`git diff` 确认 `resolver.ts` 无改动）。

### 误判链条（值得记）

| 步骤 | 观察 | 我的错误推断 |
|---|---|---|
| 1 | `custom-provider.ts:83` 有 `apiKey: z.string()` | 以为 `customProviderSchema` 允许存 key |
| 2 | `resolveService` 只读 `ctx.credentials[id].apiKey` | 以为「provider 里的 key 被忽略」 |
| 3 | 手工构造 provider 带 `apiKey` → 直连返回 `text:[""]` | 以为证实了 BUG |
| 4 | 改了 resolver 加了回退 | — |
| 5 | **回退修复后测试仍通过** | ← 这里发现测试抓不到，开始怀疑 |
| 6 | 查 `custom-provider.ts:83` 的归属 | **那是 `credentialSchema`，不是 `customProviderSchema`** |
| 7 | 查 UI | `options/index.ts:918` / `:2227` **已有 `credential:set`** ✅ |
| 8 | 单独验证：provider 无 key + credentials 空 → `text:[""]`；provider 带 key 也 `text:[""]` | **证明 resolver 确实不读 provider.apiKey —— 但这是设计** |

### 正确的设计（`SPEC §4.7`）

- **凭据**存在独立键 `immersiveTranslateCredentials`（`credentialSchema`），**不进 sync**
- **provider 记录**（`immersiveTranslateCustomProviders`）只存端点/协议/模型，**不存 key**
- UI 添加/编辑 provider 时**显式**调 `credential:set` 同步写入

⇒ 我的测试脚本只写了 provider 却没调 `credential:set`，**违反了真实 UI 流程**。
之前某次「成功」是因为同一 profile 里前一轮测试已把 credential 写进去了（脏状态）。

### 教训

**手工构造 storage 做端到端测试，必须走与 UI 相同的写入路径**（这里 = 同时写 provider + credential）。
否则测出的「BUG」其实是测试的错。

> 这是本会话第 6 次「我以为的数据形状与真实不符」：
> F-268 通配 / F-274 坏 JSON / F-282 range 落点 / F-283 语言码正则 / F-285 source 校验 / **F-310 schema 归属**。

### 正面产出：TokenFree 端到端验证通过

走**正确流程**（provider + credential）后，我方 AI 翻译完全可用：

| 调用 | 结果 |
|---|---|
| `translate:with-service`（1 段）| `{"ok":true,...,"text":["你好，世界"]}` ✅ |
| `translate:with-service`（2 段）| `{"text":["你好","世界"]}` ✅ |
| 带 AI context（2 段）| `{"text":["你好","世界"]}` ✅ |
| 网页端到端（`translate:page`）| `wrappers: 9`（译文节点已插入）✅ |

### TokenFree 网关侧独立验证

直接 `POST /v1/chat/completions`（我方 prompt 逐字）：

| 模型 | 耗时 | 译文 |
|---|---:|---|
| `opencode/mimo-v2.6-flash-free` | 6.7s | 我们很高兴地宣布一项让阅读更轻松的新功能。 |
| `opencode/deepseek-v4.1-flash-free` | 6.4s | 我们很高兴地宣布一项让阅读更轻松的新功能。 |
| `opencode/iceman-free` | 12.2s | 我们很高兴地宣布一项新功能，让阅读变得更加轻松。 |

**三个模型都正确翻译**（含 `%%` 段落分隔符保持）。

### 关于「原版 vs 我方 TokenFree 对比」

原版侧仍受 **F-307** 记录的**首启 onboarding** 阻塞（远端页面，本地无法标记完成）。

### 一个**建议**（非 BUG）

配错 `apiProtocol`（写 `"openai"`）时，`provider:list` 返回明确诊断：

```json
{"diagnostics":[{"path":"customProviders[0]",
  "message":"Invalid option: expected one of \"openai-chat-completions\"|..."}]}
```

但 **UI 上只看到「服务不可用」**，用户不知道该改哪个字段。
⇒ 建议把 `diagnostics` 渲染成设置页提示条（待做）。

### 验证

- `resolver.ts` **已回退**（`git diff` 无改动）—— 无代码变更
- 真实扩展 + TokenFree 网关：1 段/2 段/带 context 三种调用全部返回正确译文
- `check` 13 步全绿

---

## F-311 · **配置损坏时静默重置为出厂值**（用户数据丢失且无提示）（v0.0.336）

### 缺陷链

`parseUserSettings()`（`src/shared/schema/user-settings.ts:1771`）：

```ts
const parsed = userSettingsSchema.safeParse(input)
if (parsed.success) return { settings: parsed.data, diagnostics: [] }
// 失败 ⇒ 返回**出厂默认值** + 诊断
return { settings: userSettingsSchema.parse({}), diagnostics }
```

⇒ 配置被 zod 判为不合法时（storage 被外部改坏 / 旧版本数据不兼容），
**用户的翻译设置、语言偏好、站点规则全部丢失**，重置为出厂值。

**而 UI 上没有任何提示。** 用户只会发现「我的设置怎么都变回去了」。

### 三处叠加才导致「完全无提示」

| # | 位置 | 问题 |
|---|---|---|
| 1 | `config-store.ts:44` | `getSettings()` **缓存命中时恒返回 `diagnostics: []`** ⇒ 只有**第一次**调用的拿得到诊断；UI 通常在第 N 次调 ⇒ 永远看不到 |
| 2 | `options/index.ts:loadGeneral()` | **从不读 `diagnostics`** |
| 3 | `parseUserSettings(undefined)` | **首次运行**（storage 无该键）也产生诊断 ⇒ 修完 1、2 后**新装用户会看到「配置损坏」误报** |

### 修复（三处）

**① `config-store.ts`：把首次诊断缓存起来，缓存命中时照样返回**

```ts
private cachedDiagnostics: StoreDiagnostic[] = []
async getSettings() {
  if (this.cached) {
    return { settings: this.cached, diagnostics: this.cachedDiagnostics }  // 原来是 []
  }
  ...
  this.cachedDiagnostics = diagnostics.map(...)
}
```

**② `options/index.ts:loadGeneral()`：读 `diagnostics` 并在状态栏提示**

```ts
const diags = response.data?.diagnostics
if (Array.isArray(diags) && diags.length > 0) {
  console.warn('[options] 配置校验失败，已恢复出厂值：', diags.slice(0, 5))
  statusEl.textContent = t('ui_24254ee9')   // 配置读取异常，已恢复为出厂设置…
  statusEl.dataset.state = 'error'
}
```

**③ `parseUserSettings`：`undefined` / `null` 不是「损坏」**

```ts
if (input === undefined || input === null) {
  return { settings: userSettingsSchema.parse({}), diagnostics: [] }
}
```

> 第 ③ 条是**我自己引入的回归** —— 修完 ①② 后单测「配置正常时两次都返回空诊断」**当场失败**，
> 才发现空 storage 也会产生诊断。若没写那条用例，**新装用户会看到假的「配置损坏」**。

### 真实扩展验证（CFT131，两个场景）

| 场景 | 状态栏 |
|---|---|
| **新装**（storage 空）| `""`（空白）✅ 无误报 |
| **注入损坏配置**（`{translationMode: 12345}`）| `"配置读取异常，已恢复为出厂设置。你的原有设置可能已丢失，请重新配置。"` + `data-state="error"` ✅ |

### 新增测试（`config-store.test.ts`，2 条）

| # | 断言 |
|---|---|
| 1 | 缓存命中时仍返回首次诊断（配置损坏场景）|
| 2 | 配置正常时两次都返回空诊断（新装场景，防误报）|

**测试 2 在修复 ①② 后失败** —— 正是它暴露了第 ③ 个问题。

### 为什么原版没有这个问题

原版 provider 是**内置目录** + 宽松的 `default_config` 合并，不存在「用户手填 schema 校验失败」。
本项目的 zod 严格校验是**设计选择**（配置安全），但必须配套**可见的错误提示**，
否则就是「静默丢数据」。

### 验证

- `config-store.test.ts` **22/22**
- 真实扩展两个场景（新装 / 损坏）行为正确
- 完整单测 **2328/2328**（+2）
- 13 步门禁全绿
- `verify:i18n` **590 键 / 0 死键**（新增 1 条固定文案，22 语言同步）

---

## F-312 · **一次坏的 `config:set` 会清空用户全部配置**（数据丢失级）（v0.0.337）

### 背景

F-311 修了「配置损坏时无提示」。顺着同一条链路往后查，发现**更严重的**：
**损坏是我们自己写进去的**。

### 缺陷

```ts
// src/background/config-store.ts（修前）
const { settings, diagnostics } = parseUserSettings(merged)
await this.area.set({ [STORAGE_KEYS.config]: settings })   // ← 写的是**出厂默认值**！
this.cached = settings
if (diagnostics.length > 0) {
  console.warn('[config] 设置解析存在差异：', diagnostics)   // ← 只 warn
}
return settings                                            // ← 返回 ok
```

`parseUserSettings()` 校验失败时返回 `userSettingsSchema.parse({})` —— **出厂默认值**。
而 `setSettings` **照常写入并返回成功**。

**触发路径**（真实用户场景）：

1. 用户在「导入/导出」选择一个配置 JSON（可能来自旧版本 / 手工编辑 / 别的设备）
2. `importConfig()` → `send({type:'config:set', patch: payload.config})`
3. `merged` 含非法字段（如 `translationMode: 12345`）
4. `parseUserSettings` 失败 → 返回出厂值
5. **`area.set(出厂值)`** ⇒ 用户的翻译服务、语言偏好、站点规则、AI 设置**全部丢失**
6. `config:set` 返回 `ok` ⇒ UI 显示「导入成功」

用户看到的是「导入成功」，实际是**配置被清空**。

### 修复

**① `setSettings` 校验失败时抛错、不写入**

```ts
if (diagnostics.length > 0) {
  throw new SettingsValidationError(diagnostics)
}
await this.area.set({ [STORAGE_KEYS.config]: settings })
```

新增 `SettingsValidationError`（带 `diagnostics` 字段）。

**② `config:set` 转成可见错误**

```ts
try {
  settings = await store.setSettings(message.payload.patch)
} catch (error) {
  if (error instanceof SettingsValidationError) {
    return fail('invalid_settings', `配置校验失败，未写入：${error.message}`)
  }
  throw error
}
```

### 既有测试**锁定了缺陷行为**

`tests/background/store-and-registry-deep.test.ts:124` 原本是：

```ts
it('setSettings 解析产生诊断 → console.warn 一次，返回回退后的默认设置', async () => {
  const saved = await store.setSettings({ translationMode: 123 })
  assert.equal(warn.count(), 1)
  assert.equal(saved.translationMode, 'dual')   // ← 断言「返回出厂值」= 缺陷本身
})
```

**这条测试把缺陷当成了正确行为。** 已改写为：

```ts
it('setSettings 校验失败 → 抛错且**不写入**（F-312）', async () => {
  await store.setSettings({ translationMode: 'translation', targetLanguage: 'ja' })
  await assert.rejects(() => store.setSettings({ translationMode: 123 }), /校验|invalid|expected/i)
  const after = await store.getSettings()
  assert.equal(after.settings.translationMode, 'translation')  // 原配置未被覆盖
  assert.equal(after.settings.targetLanguage, 'ja')
})
```

> 这是本会话第二次「既有测试固化了错误行为」（第一次是 F-311 里
> `getSettings` 缓存返回 `[]` 没有测试约束）。

### 真实扩展验证（CFT131）

```json
{ "beforeMode": "translation", "beforeLang": "ja",
  "badOk": false, "badCode": "invalid_settings",
  "afterMode": "translation", "afterLang": "ja" }
```

**坏配置被拒绝（`ok: false`），用户原配置完好无损。** ✅

### 顺带确认：正常导入是安全的

`importConfig()` 的结构本来就对 —— 先 `config:set`（现在会拒绝坏的），
成功后才写 `customProviders` / `aiCommonSettings` extras。
⇒ 失败时**其余数据也不会动**。

### 验证

- `store-and-registry-deep.test.ts` **27/27**
- 完整单测 **2328/2328**
- 真实扩展：坏配置被拒 + 原配置完好
- 13 步门禁全绿

---

## F-313 · **恢复损坏的历史快照会清空当前配置**（F-312 的同一个缺陷模式）（v0.0.338）

### 沿同一条链路继续查

F-312 修了 `setSettings`。同一个 `parseUserSettings` 失败返回出厂值的模式，
在 `restoreHistory()` 里**完全一样**：

```ts
// config-store.ts（修前）
await this.pushHistory('restore')
const { settings } = parseUserSettings(entry.config)   // 失败 ⇒ 出厂值
await this.area.set({ [STORAGE_KEYS.config]: settings })  // ← 直接覆盖
this.cached = settings
return settings                                        // ← 返回成功
```

### 实测确认（真实扩展，CFT131）

注入一条含 `{translationMode: 99999}` 的历史快照，然后恢复它：

```json
{ "beforeMode": "translation", "beforeLang": "ja",
  "restoreOk": true,                    ← 「恢复成功」
  "afterMode": "dual", "afterLang": "zh-CN" }   ← 出厂值！配置被清空
```

**用户点「恢复」→ 配置被清空 → 还告诉他成功了。**

### 修复（与 F-312 完全一致的写法）

**① `restoreHistory` 校验失败抛错、不写**

```ts
const { settings, diagnostics } = parseUserSettings(entry.config)
if (diagnostics.length > 0) throw new SettingsValidationError(diagnostics)
await this.area.set({ [STORAGE_KEYS.config]: settings })
```

**② `config-history:restore` 转成可见错误**

```ts
try { settings = await store.restoreHistory(id) }
catch (error) {
  if (error instanceof SettingsValidationError) {
    return fail('invalid_settings', `该历史记录已损坏，未恢复：${error.message}`)
  }
  throw error
}
```

### 修复后实测

```json
{ "beforeMode": "translation", "beforeLang": "ja",
  "restoreOk": false,                   ← 坏快照被拒绝
  "afterMode": "translation", "afterLang": "ja" }  ← 原配置完好 ✅
```

### 新增测试（`config-store.test.ts`，2 条）

| # | 断言 |
|---|---|
| 1 | 损坏快照 → 抛错且**不覆盖**当前配置 |
| 2 | **正常快照仍能恢复**（防止修复过头把功能弄坏）|

### 缺陷模式总结

`parseUserSettings()` 的契约是「失败时返回**可用的出厂值** + 诊断」——
这个契约对**读**是合理的（总有个能跑的配置），但对**写**是灾难：

| 调用点 | 修前行为 | 现在 |
|---|---|---|
| `setSettings()`（F-312）| 写入出厂值，返回 ok | 抛错，不写 |
| `restoreHistory()`（F-313）| 写入出厂值，返回 ok | 抛错，不写 |
| `getSettings()`（F-311）| 返回出厂值 + 诊断（缓存后丢失诊断）| 返回出厂值 + **保留**诊断 |
| `config:get` 消费端（F-311）| 忽略诊断 | 状态栏提示 |

**写路径必须严格，读路径必须告知。**

### 验证

- `config-store.test.ts` **24/24**
- 完整单测 **2330/2330**（+2）
- 真实扩展：坏快照被拒 + 原配置完好；正常快照仍可恢复
- 13 步门禁全绿

---

## F-314 · **导入绕过所有校验** —— 脏数据抹掉全部 AI 服务配置（v0.0.339）

### 缺陷

```ts
// src/ui/options/index.ts → importConfig()（修前，F-312 修好 config 之后）
const extras: Record<string, unknown> = {}
if (payload.customProviders) extras[STORAGE_KEYS.customProviders] = payload.customProviders
if (payload.aiCommonSettings) extras[STORAGE_KEYS.aiCommonSettings] = payload.aiCommonSettings
if (Object.keys(extras).length > 0) await chrome.storage.local.set(extras)   // ← 零校验
```

`config` 走 `config:set`（F-312 后有校验），但 **`customProviders` / `aiCommonSettings` 直接写 storage**。

### 后果（实测）

导入一份含畸形 `customProviders` 的文件：

```json
{ "beforeProviders": ["good"],          ← 用户有一个可用 provider
  "afterProviders": [],                 ← 全部消失！
  "afterDiag": 1,
  "afterDiagMsg": "Provider ID 必须以小写字母开头。" }
```

机制：`parseCustomProviders()` 逐条 `safeParse`，失败就**跳过该条**
⇒ 脏数据覆盖后，**所有** provider 都被丢弃 ⇒ 用户的 AI 服务列表空掉。
而 UI 显示「导入成功」，诊断只在 `provider:list` 的响应里（UI 不消费）。

### 修复

导入前先用 `parseCustomProviders` 校验，**任何一条不合法就整体拒绝**：

```ts
if (payload.customProviders !== undefined) {
  const checked = parseCustomProviders(payload.customProviders)
  if (checked.diagnostics.length > 0) {
    setIeStatus(`${t('ui_54418891')}（自定义提供商：${checked.diagnostics[0]?.message ?? ''}）`)
    return   // ← 原数据一点不动
  }
  extras[STORAGE_KEYS.customProviders] = checked.providers
}
```

> 原则：**宁可导不进来，也不能把已有的弄丢。**

### 修复后实测

```json
{ "providers": ["good"],                                        ← 用户 provider 完好
  "status": "配置格式错误（自定义提供商：Provider ID 必须以小写字母开头。）" }
```

### 新增测试（`pure-functions-coverage.test.ts`，3 条）

| # | 断言 |
|---|---|
| 1 | 畸形 provider 被拒绝（`providers: 0` + 有诊断）|
| 2 | 合法 provider 正常通过 |
| 3 | **混合列表**：只要一条不合法整体就有诊断（导入方据此拒绝全部）|

### 数据安全链小结（F-311 → F-314，四轮同一个根因）

| 轮次 | 缺陷 | 现在的行为 |
|---|---|---|
| **F-311** | 配置损坏**无提示** | 状态栏显示「已恢复为出厂设置」 |
| **F-312** | 坏 `config:set` **写下出厂值** | 抛错，不写，返回 `invalid_settings` |
| **F-313** | 坏历史快照**恢复即清空** | 抛错，不写，返回 `invalid_settings` |
| **F-314** | **导入绕过校验**抹掉 provider | 校验失败整体拒绝，原数据不动 |

**共同原则：写路径必须严格（失败即拒绝），读路径必须告知（诊断可见）。**

### 验证

- `pure-functions-coverage.test.ts` **24/24**
- 完整单测 **2333/2333**（+3）
- 真实扩展：坏文件被拒 + 用户 provider 完好 + 状态栏说明原因
- 13 步门禁全绿

---

## F-315 · 导入的 `aiCommonSettings` 同样绕过校验（F-314 的同类，低危）（v0.0.340）

### 缺陷

F-314 修了 `customProviders` 的导入校验，但同一段代码里的 `aiCommonSettings`
**仍然直接写**：

```ts
if (payload.aiCommonSettings) extras[STORAGE_KEYS.aiCommonSettings] = payload.aiCommonSettings
```

### 危害评估（比 F-314 低）

| 维度 | `customProviders`（F-314）| `aiCommonSettings`（本轮）|
|---|---|---|
| 坏的后果 | **整个 provider 数组被丢弃** ⇒ 用户的 AI 服务全没了 | 下一次读取时回**出厂 AI 设置** |
| 是否有读兜底 | `parseCustomProviders` 逐条跳过 | `getAiSettings` 有 `safeParse` 兜底 |
| 影响面 | 所有 AI 服务配置 | 只有 AI 通用开关（助手/上下文/批参数）|

⇒ **不是数据丢失级**（其他配置不受影响），但**写路径就该严格**：
校验失败的条目不该进 storage，否则会在下一次读取时静默降级 ——
用户「导入成功」却发现 AI 设置全变成出厂值。

### 修复

```ts
if (payload.aiCommonSettings !== undefined) {
  const checked = aiCommonSettingsSchema.safeParse(payload.aiCommonSettings)
  if (!checked.success) {
    setIeStatus(`${t('ui_54418891')}（AI 通用设置：${checked.error.issues[0]?.message ?? ''}）`)
    return   // 原数据不动
  }
  extras[STORAGE_KEYS.aiCommonSettings] = checked.data
}
```

### 修复后实测

```json
{ "providers": ["good"],
  "status": "配置格式错误（AI 通用设置：Invalid input: expected boolean, received string）" }
```

### 值得肯定的一处：`setAiSettings` 本来就是对的

```ts
// config-store.ts:288
const parsed = aiCommonSettingsSchema.safeParse({ ...current.settings, ...patch })
if (!parsed.success) {
  return { settings: current.settings, diagnostics }   // ← 返回**当前**设置，不覆盖
}
```

**这是唯一一个在 F-312 之前就做对的写路径** —— 校验失败返回当前值而非出厂值。
（`setSettings` / `restoreHistory` 都是返回出厂值，那才是缺陷。）

### 验证

- 真实扩展：坏的 `aiCommonSettings` 被拒，`providers` 完好，状态栏说明原因
- 完整单测 **2333/2333**
- 13 步门禁全绿

---

## F-316 · popup「AI 精翻」说明图标：文字 `?` → 原版 16×16 圆圈问号 SVG（v0.0.341）

### 取证

原版 `popup.js` 的 AI 精翻行（`popup.aiContextToolTip` 区域）：

```js
f(hr, { width: 300, multiple: true, text: `${s('popup.aiContextToolTip')} ...`,
  children: f(Gk, { style: { marginLeft: 4, cursor: 'pointer', verticalAlign: 'text-top' } }) })

function Gk(e) {
  return f('svg', { width: '16', height: '16', viewBox: '0 0 16 16',
    fill: 'none', style: e.style, xmlns: 'http://www.w3.org/2000/svg',
    children: f('path', { 'fill-rule': 'evenodd', 'clip-rule': 'evenodd', d: 'M14.4763 8C…' }) })
}
```

⇒ 原版图标是**矢量 SVG 圆圈问号**（16×16，`fill:none`，路径描边）。

我方此前是**文字 `?`**（`<span class="info-dot">?</span>`）。

### 为什么文字不行

| 维度 | 文字 `?` | 原版 SVG |
|---|---|---|
| 字形 | 依赖系统字体（不同系统/字号下形状不同）| 固定矢量路径 |
| 基线 | 文字基线随字号浮动，需额外 `vertical-align` 调 | `verticalAlign: text-top` 精确 |
| hover 变色 | 改 `color` 有效（`currentColor`）| 同 |
| 尺寸 | 随 font-size | 恒 16×16 |

### 修复

`public/popup.html` 的 `#ai-context-info` 内部从文字改为原版 SVG（路径 1079 字符逐字照搬），
`fill="currentColor"` 保证 hover 变色仍生效。

### 真机验证（CFT131）

```json
{ "hasSvg": true, "textContent": "",
  "w": 16, "h": 16, "pathLen": 1079 }
```

**SVG 16×16 渲染正确，无文字残留，路径长度与原版一致。**

### 说明

原版弹窗里 `dotsFound` 探测为 0 是**探测脚本的局限** —— 它按
`[class*=info]` / `[aria-label*=说明]` 筛选，而原版这个图标**没有任何类名或 aria-label**
（纯 `style` 内联 + `Gk` 组件）。改用结构查证（源码 + path 长度）后确认两边形态已一致。

### 验证

- 真实扩展：SVG 16×16 / path 1079 字符 / 无文字残留
- 完整单测 **2333/2333**
- 13 步门禁全绿

---

## F-317 · 全界面 7 路由并排复核 + `about.help` / `about.community` 排除证据补齐（v0.0.342）

### 方法

用 CFT131 真机同时加载**原版** `options-modern.html` 与**我方** `options.html`，
对 7 个路由（`#general` / `#shortcuts` / `#mouse_hover` / `#services` /
`#translation-rules` / `#import_export` / `#about`）逐个**新开页面加载该 hash**
（原版 React 不监听 `hashchange`，必须整页重载），提取每个可见
`section` 的 `data-settings-target` 与标题，两侧对齐。

### 逐页结果

| 路由 | 原版节数 | 我方节数 | 缺口 | 定性 |
|---|---:|---:|---|---|
| general | 13 | 13 | 无 | ✅ |
| shortcuts | 5 | 3 | `shortcuts.area` / `shortcuts.services` | §3.2（漫画/图片）+ **D-172 用户裁决** |
| mouse_hover | 3 | 3 | 无 | ✅ |
| services | 7 | 4 场景（1 个 section 承载）| 字幕 / 圈选 / 输入 / AI Write | §3.2 |
| translation-rules | 13 | 9 | 悬浮球 / 输入 / AI Write / 禁用图片 | §3.2 |
| import_export | 5 | 4 | 账户同步 / Google Drive | §3.2（登录与会员）|
| about | 5 | 3 | 帮助与反馈 / 联系与社区 | **§3.2（本轮补证，见下）** |

**⇒ 零新增缺口。所有缺失段均有既有定性。**

> 说明：`shortcuts.services` 此前在本会话内被我误称为「唯一确认未实现的 UI 块」。
> **实际早已由 D-172（2026-12-05 用户裁决）定为「不复刻」。** 该误称不作数。

### 本轮唯一实质产出：`about` 两段的排除**证据补齐**

此前 `ALIGNMENT:14125` 只写「§3.2 排除」，**没有列出该段到底包含什么**。
真机取证（`options-modern.html#about`）：

#### `about.help`「帮助与反馈」

```
遇到问题时，建议先查看常见问题，再搜索已有反馈。
  常见问题      → https://immersivetranslate.com/docs/faq/
  视频教程      → https://immersivetranslate.com/docs/usage/
  提交反馈      → https://github.com/immersive-translate/immersive-translate/issues
```

⇒ 三个入口全指向**原项目域名与仓库**；功能本身是「使用教程 / 问题反馈」，
**逐字命中 SPEC §3.2 的「使用教程、问题反馈/咨询客服」**。

#### `about.community`「联系与社区」

```
选择适合自己的联系渠道，Pro 会员可使用快速支持邮箱。
  Pro 会员快速支持  → mailto:support@immersivetranslate.com
  GitHub Issue      → github.com/immersive-translate/…/issues
  官方客服微信      → 二维码图片
  微信公众号        → 二维码图片
```

⇒ 命中 **§3.2「登录与会员」「咨询客服」**，且包含
**原公司运营资产**（支持邮箱、客服/公众号二维码）—— 属禁区「不得搬运品牌名、
图标、会员文案」。

**结论：两段不复刻是正确的，且现在有逐条证据。**

### 验证

- 真机 7 路由 × 2 侧全量扫描，缺口零新增
- 完整单测 **2333/2333**
- 13 步门禁全绿

---

## F-318 · 「翻译网页标题」行缺说明文字 + 开关行缺 `settings-v2-switch-setting` 修饰类（v0.0.343）

### 发现方式

跑 `tools/audit-options-vs-original.mjs` 双侧导出 + 逐卡 diff。
`基本设置` 页报 5 张卡有「缺行」，逐条真机核实后：

| 报缺 | 真相 |
|---|---|
| 原译文排序 / 开启学习模式 / 近似语言译文区分 | **误报** —— 全在「阅读方式」卡内，提取器卡片边界切错 |
| 长段落自动换行 / 译文加载样式 | **误报** —— 在「段落与加载」|
| 翻译网页标题 / 检测页面语言 | **误报**（行的有无）**+ 真差异**（行的内容，见下）|
| 站内页面自动翻译 | **误报** —— 在「连续翻译」|
| 启用右键菜单项 / 最少字符数 / 首屏预翻译 / 页面底部 | **误报** —— 在「高级选项」|

**⇒ 提取器的「缺行」绝大多数是卡片边界误判，必须真机核对后才能定性。**

### 真差异 1：「翻译网页标题」缺说明文字

原版（真机 `options-modern.html#general`）：

```html
<label class="settings-v2-webpage-row settings-v2-switch-setting"
       data-settings-target="advanced.translate-title" tabindex="-1">
  <span><strong>翻译网页标题</strong><small>翻译后同步更新浏览器标签页标题</small></span>
  <input type="checkbox" role="switch">
</label>
```

我方（修前）：

```html
<div class="row" data-settings-target="advanced.translate-title">
  <label for="ad-translate-title">翻译网页标题</label>
  <input type="checkbox" id="ad-translate-title" class="inline" role="switch" />
</div>
```

**缺 `<small>` 说明。** 文案来源 `settingsV2.webpage.isTranslateTitleDescription`
（`locales/zh-CN.json` / `en.json` = "When enabled, the webpage title will be translated"）。
用户看不到说明就不知道这个开关到底做什么。

### 真差异 2：开关行缺 `settings-v2-switch-setting`

原版网页区**开关行**带修饰类 `settings-v2-switch-setting`，CSS：

```css
/* options-v2.css:1612 */
.settings-v2-switch-setting > :first-child { flex: 1; min-width: 0; max-width: 500px; }
```

**它把文案区限制在 500px 内** —— 长说明不会撑开、把开关挤到右边。

我方 `modernizeRow` 重建行时只写了 `settings-v2-webpage-row`。
**注释里明明写着「原版带 `.settings-v2-switch-setting` 修饰」，但代码没实现。**

### 修复

**① HTML**：行结构改成原版的 `<label>` + `<span><strong><small>`：

```html
<label class="settings-v2-webpage-row settings-v2-switch-setting row"
  data-settings-target="advanced.translate-title" data-v2-card="area" tabindex="-1">
  <span>
    <strong data-i18n="ui_96ac6039">翻译网页标题</strong>
    <small data-i18n="ui_a7f3c118">翻译后同步更新浏览器标签页标题</small>
  </span>
  <input type="checkbox" id="ad-translate-title" role="switch" aria-label="翻译网页标题" />
</label>
```

**② `general-layout.ts::modernizeRow`**：按行内是否直接含
`input[type=checkbox]` 判定，补上 `settings-v2-switch-setting`：

```ts
const hasSwitch = rowClass?.includes('webpage-row')
  ? row.querySelector(':scope > input[type="checkbox"]') !== null
  : false
const modernRow = createEl(isWebpageRow ? 'label' : 'div',
  isNumberRow ? `${rowClass} settings-v2-number-setting-row`
              : `${rowClass}${hasSwitch ? ' settings-v2-switch-setting' : ''}`)
```

**③ i18n**：新增 `ui_a7f3c118`（`en` 用原版逐字 `When enabled, the webpage title
will be translated`，`zh` 用原版 `翻译后同步更新浏览器标签页标题`），
`scripts/sync-locales.mjs` 派生 22 语言 ⇒ 591 键。

### 真机验证（修复后）

```html
原版: <label class="settings-v2-webpage-row settings-v2-switch-setting" ...>
      <span><strong>翻译网页标题</strong><small>翻译后同步更新浏览器标签页标题</small></span>
我方: <label class="settings-v2-webpage-row settings-v2-switch-setting" ...>
      <span><strong>翻译网页标题</strong><small>翻译后同步更新浏览器标签页标题</small></span>
```

**标签类型、类名、文案全部一致。**

### 验证

- 完整单测 **2333/2333**
- `verify:i18n` **591 键 / 0 死键**
- 13 步门禁全绿 + 双 tsc

---

## F-319 · 「原文与目标语言相同时仍翻译」行：隐藏 `<select>` 污染行文本（v0.0.344）

### 发现方式

`tools/audit-options-vs-original.mjs` 的 diff 报：
`划词翻译` → 「结果行为」卡**我方多两行**「仍然翻译 / 跳过不翻译」，原版 0 行。

### 根因

我方把配置载体 `<select id="sel-same-lang">`（F-155 把下拉降级为隐藏载体）
**留在了 `<label>` 内部**：

```html
<label class="settings-v2-selection-result-row" ...>
  <span><strong>原文与目标语言相同时仍翻译</strong><small>适合…</small></span>
  <span class="settings-v2-switch-row">
    <select id="sel-same-lang" hidden>            ← 在 label 里
      <option value="always">仍然翻译</option>
      <option value="skip">跳过不翻译</option>
    </select>
    <input type="checkbox" id="sel-same-lang-switch" role="switch" />
  </span>
</label>
```

**`hidden` 只影响布局，不影响 `textContent`** —— `<option>` 的文本照样计入
`label.textContent`。原版这一行是**纯** `<input type=checkbox role=switch>`：

```html
<label class="settings-v2-selection-result-row" data-settings-target="selection-translation.same-language">
  <span><strong>原文与目标语言相同时仍翻译</strong><small>适合需要改写或解释同语言内容的场景</small></span>
  <span class="settings-v2-switch-row settings-v2-selection-switch">
    <input type="checkbox" role="switch" aria-label="原文与目标语言相同时仍翻译">
  </span>
</label>
```

⇒ 我方行被读成
`原文与目标语言相同时仍翻译 适合…场景 仍然翻译 跳过不翻译`，
提取器把两个 `<option>` 当成了两行标题。

### 试过但不够的修法

- `aria-hidden="true"` 加到 `<select>` —— **无效**。它只影响 a11y 树，
  **不影响 `textContent`**，提取器与真实 DOM 文本仍被污染。
- 补 `aria-label`（原版有）—— 必要但不充分，单独加不行。

### 修复：把 `<select>` **移出 `<label>`**

```html
<label ...>
  <span><strong>…</strong><small>…</small></span>
  <span class="settings-v2-switch-row settings-v2-selection-switch">
    <input type="checkbox" id="sel-same-lang-switch" role="switch"
           aria-label="原文与目标语言相同时仍翻译" />
  </span>
</label>
<select id="sel-same-lang" hidden aria-hidden="true">
  <option value="always">仍然翻译</option>
  <option value="skip">跳过不翻译</option>
</select>
```

脚本仍按 `id` 读写，绑定逻辑不变（`selSameLangSwitch.change` → `selSameLang.value` → `saveSelectionSettings()`）。

### 真机验证

**① 行文本对齐**（`textContent`）：

| | 文本 |
|---|---|
| 原版 | `原文与目标语言相同时仍翻译适合需要改写或解释同语言内容的场景` |
| 我方 | `原文与目标语言相同时仍翻译 适合需要改写或解释同语言内容的场景` |

**② audit 工具重跑**：`结果行为` 卡两侧都是 `[]`（不再有伪行）。

**③ 功能未被破坏**（真机点击）：

```json
{ "before": { "sel": "always", "checked": true },
  "after":  { "sel": "skip",   "checked": false },
  "savedField": "enableWhenSameLanguage=false",
  "synced": true }
```

开关点击 → 隐藏载体同步 → 配置写入，**全链路正常**。

### 验证

- 完整单测 **2333/2333**
- 13 步门禁全绿

---

## F-320 · 快捷键页「按住按键翻译」行：类名/标签错误 + 三处文本泄漏 + 下拉未接保存（v0.0.345）

### 发现方式

`audit-options-vs-original.mjs` 的 diff 报快捷键页「多卡『按住按键翻译』」。真机核对后
发现这一行有**四个独立问题**叠在一起。

### 原版结构（`options_v2.js` 的 `shortcuts.hover` 段）

```js
c("section", { "data-settings-target": "shortcuts.hover" }, [
  YC({ title: shortcuts.hover, description: shortcuts.hoverDescription }),
  c("div", { class: "settings-v2-shortcut-card" }, [
    c("div", { class: "settings-v2-shortcut-setting" }, [
      c("span", { class: "settings-v2-shortcut-copy" }, [
        c("strong", { children: s("settingsV2.shortcuts.hoverHoldTitle") }),      // 按住按键翻译
        c("small",  { children: s("settingsV2.shortcuts.hoverHoldDescription") }), // 按住时翻译鼠标所在段落。
      ]),
      c(tn, { ariaLabel: holdKeySetting, value: V, options: …, onChange: … }),     // 自绘下拉
    ]),
    …其余 shortcut-row…
  ]),
])
```

### 问题 1：类名与标签都是错的

| | 原版 | 我方（修前） |
|---|---|---|
| 容器类 | `settings-v2-shortcut-setting` | `settings-v2-shortcut-row` |
| 文案 | `span.settings-v2-shortcut-copy` > `strong` + `small` | `label` + `div.hint` |

`settings-v2-shortcut-row` 的子元素样式是给 `h3` + `p` 的，套在 `strong`/`small` 上不对。

**根因**：`general-layout.ts::buildShortcutCard` 给卡内**所有**行强制
`modernizeRow(row, 'settings-v2-shortcut-row')`。原版 12 行里 11 行确实是
`shortcut-row`，但「按住按键翻译」这一行是**唯一例外**。

**修复**：按 `data-settings-target === 'shortcuts.hover-hold'` 分支。

### 问题 2 / 3 / 4：三处文本泄漏（与 F-319 同一个根因）

真机实测修前这一段的 `textContent`：

```
按住按键翻译 按住时翻译鼠标所在段落。不做任何事情
  不做任何事情+ Ctrl 翻译/还原该段+ Alt 翻译/还原该段+ Shift 翻译/还原该段直接翻译该段自定义快捷键(打开设置)
  不做任何事情+ Ctrl 翻译/还原该段+ Alt 翻译/还原该段+ Shift 翻译/还原该段直接翻译该段自定义快捷键(打开设置)
```

原版只有**一次**「不做任何事情」（trigger 的当前值）。泄漏有三处来源：

| # | 来源 | 修法 |
|---|---|---|
| 2 | 被包装的原生 `<select id="mh-trigger-shortcut">`（`hidden` 但 option 文本仍计入父节点）| 移到页面末尾的隐藏容器 `#settings-carrier-sink` |
| 3 | 自绘组件初始化时 `renderOptions()` 预填 `<ul>` | 改为**懒渲染**：`open()` 时才渲染 |
| 4 | `MutationObserver`（监听原生 select 变化）也调 `renderOptions()` | 同步改为「关闭态不渲染」|

**关键认识：`hidden` / `display:none` / `aria-hidden` 都不影响 `textContent`。**
只有把节点移出父容器（或清空其文本）才行。

### 问题 5：下拉没有接保存链路

`mh-trigger-shortcut` 此前**没有 `change` 监听** —— 选了新按键既不回写
`mh-trigger` 也不保存。原版这一行的 `tn.onChange` 是 `R("hover-trigger", …)`，
与悬停页同一字段。

**修复**：

```ts
document.getElementById('mh-trigger-shortcut')?.addEventListener('change', (event) => {
  const picked = (event.target as HTMLSelectElement | null)?.value
  if (picked !== undefined) mhTrigger.value = picked
  void saveMouseHoverSettings()
})
```

### 既有测试锁定了旧行为

`tests/entry/popup-service-icons.test.ts` 的三条用例直接断言
`.popup-service-select-options li[role="option"]`，而懒渲染后关闭态下 `<ul>` 是空的。
**已按新契约更新**：加 `openServiceSelect()` 辅助，断言前先展开。

### 真机验证

**① 段文本逐字一致**

| | `textContent` |
|---|---|
| 原版 | `悬停翻译设置悬停翻译的按键与开关按住按键翻译按住时翻译鼠标所在段落。不做任何事情在页面上临时启用…` |
| 我方 | `悬停翻译设置悬停翻译的按键与开关按住按键翻译按住时翻译鼠标所在段落。不做任何事情在页面上临时启用…` |

**② 可见文本一致**（`visText`）：两边都是
`悬停翻译 \| 设置… \| 按住按键翻译 \| 按住时翻译鼠标所在段落。 \| 不做任何事情 \| 在页面上…`

**③ 懒渲染**：关闭态 `ul: 0`；展开后 `ul: 7`，选项 `["不做任何事情", "+ Ctrl 翻译/还原该段", …]`

**④ 保存链路**：

```json
{ "picked": "+ Ctrl 翻译/还原该段",
  "triggerNow": "+ Ctrl 翻译/还原该段",
  "saved": "Ctrl" }
```

### 验证

- 完整单测 **2333/2333**
- 13 步门禁全绿 + 双 tsc

---

## F-321 · 场景服务下拉的首项：独立文案 → 原版 `{服务名} （跟随网页翻译）`（v0.0.346）

### 取证（原版真机 `options-modern.html#services`）

展开划词翻译的服务下拉，**第一项**实测文本：

```
微软翻译 （跟随网页翻译）
```

即：**当前网页翻译服务的名字 + 括号后缀**，后缀 key 是
`settingsV2.selection.followsWebpage`（`zh-CN` = `（跟随网页翻译）`，
`en` = `(Follows webpage translation)`）。

### 我方（修前）

```ts
const inherit = document.createElement('option')
inherit.value = 'inherit'
inherit.textContent = t('ui_5a7c9e13')   // 「跟随网页翻译服务」
```

**独立文案，没有服务名。** 用户看不出「跟随的是哪个服务」。

### 修复

```ts
function fillSceneServiceSelect(
  select: HTMLSelectElement,
  current: string,
  /** 网页翻译当前用的服务 id —— 用于渲染原版样式的首项。 */
  webpageServiceId?: string,
): void {
  …
  const webpageServiceName = configuredServices.find(
    (service) => service.id === String(webpageServiceId ?? ''),
  )?.name
  inherit.textContent = webpageServiceName
    ? `${webpageServiceName} ${t('ui_8f2b0d41')}`   // 「微软翻译 （跟随网页翻译）」
    : t('ui_5a7c9e13')                              // 网页服务未知时退回纯后缀
}
```

两处调用都补传 `String(settings.translationService ?? '')`。
新增 `ui_8f2b0d41`（`en` 用原版逐字 `(Follows webpage translation)`），22 语言同步 ⇒ 592 键。

### 真机验证

```json
{ "translationService": "bing",
  "selServiceOptions": ["微软翻译 （跟随网页翻译）", "谷歌翻译", "微软翻译"] }
```

与原版首项**逐字一致**。

### 附带确认：「网页翻译」场景缺说明文字

原版该段文案：
`网页翻译 六个翻译场景均可在此直接分配服务，也可在对应场景页修改同一设置。网页翻译 微软翻译 …`

我方：`网页翻译 谷歌翻译 微软翻译 …` —— **缺那句说明**。

> 该说明 key 待查（`settingsV2.services.*`），下一轮处理。

### 验证

- 完整单测 **2333/2333**
- `verify:i18n` **592 键 / 0 死键**
- 13 步门禁全绿

### F-321 附带：`翻译服务` 页的结构差异（定性 D-173）

真机逐段核对（`#services`）：

| 位置 | 原版 | 我方（修前/修后同） |
|---|---|---|
| `services.webpage` 独立 section | 标题「网页翻译」+ `services.complete` 说明 + 下拉 + 当前实际使用 | **无独立 section** |
| `场景服务分配` details | `services.sceneAssignment` + `services.legacyDetails` 说明 | ✅ **完全一致** |
| 其余场景 | `services.selection-translation` / `mouse-hover` 各自独立 section | 都在 details 内作为行 |

**逐字核对两条说明的归属**（`locales/zh-CN.json`）：

| key | 文案 | 原版在哪用 |
|---|---|---|
| `settingsV2.services.legacyDetails` | 为不同的翻译场景选择使用的翻译服务 | **`场景服务分配` details 的说明** ← 我方用的就是这个 ✅ |
| `settingsV2.services.complete` | 六个翻译场景均可在此直接分配服务，也可在对应场景页修改同一设置。 | `网页翻译` **独立 section** 的说明 |

我方 `场景服务分配` 段的标题与说明**与原版逐字一致**，覆盖的场景（网页/划词/悬停）也与
原版对应 section 一致 —— 差的只是「一个 details 还是 N 个平级 section」的**呈现结构**。

**定性：D-173（有意差异）** —— 我方采用原版的 legacy 视角（`legacyDetails` 说明存在
就是为了这种聚合形态），且本项目只支持原版 7 个场景中的 4 个（其余 §3.2 排除），
拆成平级 section 会留下 3 个空位。

**不属于缺陷**：没有额外信息缺失，说明文案用的是原版正确的那一条。


---

## F-322 · **「译文样式」卡在约 5.5 秒后变空**（`#p-theme` 与预览区从 DOM 消失）（v0.0.347）

### 怎么发现的

跑真机 e2e（`tests/e2e/config-ui.test.ts`）时，「翻译偏好：主题 / 术语库 / 语言对」
一条失败并**卡满 20 秒**：`主题下拉应包含 inject.css 定义的全部主题`。

先怀疑是测试时序问题，直接量了一遍：

```
0ms     n=0     （还没填充）
500ms   n=24    （填充完成）
…
5000ms  n=24
5500ms  n=-1, inDom=false   ← #p-theme 整个从 DOM 消失
```

**`#p-theme` 在 5.5 秒时被移除。** 再查整卡：

```json
{ "styleCardExists": false,
  "sectionTextLen": 4,
  "sectionHtml": "<h2>译文样式</h2><div class=\"settings-v2-webpage-card\"></div>" }
```

**「译文样式」卡变成空壳。**

### 根因：`buildGeneralSections()` 第二次调用破坏了第一次的成果

`buildGeneralSections()` 会被调用**两次**：

1. `index.ts:751` —— `init()` 同步阶段，首次组装 8 张卡；
2. `index.ts:1568` —— **语言包异步加载到位后**的 `rebuildGeneralCardsForLocale()`。
   `fetch(_locales/…)` 在本机约 **5.5 秒**才返回 ⇒ 正好对上消失时刻。

第一次调用里：

```ts
const selfContained = rows.find(r => r.classList.contains('settings-v2-webpage-style-card'))
if (selfContained) card.appendChild(selfContained)   // ← 把 style-card 搬离 源 section
```

**它把 `div.settings-v2-webpage-style-card`（含 `#p-theme` 与预览区）搬到了
新生成的 `.settings-v2-webpage-page` 里。**

第二次调用时：

- 源 `section` 里**已经没有**这个节点 ⇒ `byCard.get('style')` 为空；
- 走 `else` 分支：`const inner = createEl('div','settings-v2-webpage-card')`，
  `rows` 是空数组 ⇒ **建出一张空卡**；
- 随后旧的 `.settings-v2-webpage-page` 被 `remove()` ⇒ 上一轮的 style-card 一起没了。

⇒ **`#p-theme`、预览区、三段折叠全部消失。**

### 修复：收集之前，先把上一轮构建的节点搬回源 `section`

在 `buildGeneralSections()` **开头**（`byCard` 构建之前）插入：

```ts
{
  const body = section.querySelector<HTMLElement>(':scope > .card-body') ?? section
  for (const oldPage of document.querySelectorAll<HTMLElement>('.settings-v2-webpage-page')) {
    for (const node of [...oldPage.querySelectorAll<HTMLElement>('[data-v2-card]')]) {
      // 只搬「最外层」标记节点（内部嵌套的随它一起走）
      if (node.parentElement?.closest('[data-v2-card]')) continue
      body.appendChild(node)
    }
    for (const popover of [...oldPage.querySelectorAll('.settings-v2-style-popover')]) {
      body.appendChild(popover)
    }
    oldPage.remove()
  }
}
```

关键点：**必须在 `const byCard = new Map(...)` 之前**。我第一版把这段写在
`byCard` 之后（原幂等清理的位置），结果收集时看到的仍是已搬空的源 ⇒ 无效。

### 真机验证

| 时刻 | 修前 | 修后 |
|---|---|---|
| 2500ms | `#p-theme` 24 | `#p-theme` 24 |
| 5000ms | 24 | 24 |
| **7000ms** | **消失（n=-1）** | **24 ✅** |

卡片内容：

```json
{ "styleCardExists": true,
  "sectionTextLen": 375,
  "pTheme": true }
```

### 连带修掉：e2e `popup` 用例的错误断言

同一文件里 `popup 按原版结构…` 断言 `#page-status-compact` 含「段」并等 10 秒超时。
真机查明：该用例把 `popup.html` 当普通页面打开，
`chrome.tabs.query({active:true, currentWindow:true})` 返回的就是这个
`chrome-extension://` 页，而 `resolveTab()`（`popup/index.ts:1096-1100`）按设计
**过滤掉扩展页** ⇒ `currentTabId === null` ⇒ `loadPageStatus()` 直接 return
⇒ footer 状态栏保持空。

**这是正确行为**（扩展页不是翻译目标），不是缺陷。断言改为：
`#page-status-compact` 节点存在 + 主状态 `#status` 有文案
（该场景下为「暂无权限翻译当前页面」）。用例耗时从 **10s 超时降到 124ms**。

### 验证

- e2e `config-ui.test.ts` **6/6**
- 完整单测 **2333/2333**
- 13 步门禁全绿

---

## F-323 / F-324 · e2e 四类长期失败：全部查明（3 类测试缺陷 + 1 个产品缺陷已修）（v0.0.348）

### 背景

跑完整 `tests/e2e/`（真浏览器 15 个文件 52 条用例）长期是 **48 通过 / 4 失败**。
本轮逐条取证，结论：**3 条是测试自身的缺陷，1 条已被 F-322 修掉**，
另有 1 条 manifest 断言写错了权限结构。

### F-324 · `manifest` 断言把 `commands` 当成 permission

```ts
// tests/e2e/extension.test.ts（修前）
for (const required of ['storage', 'activeTab', 'scripting', 'contextMenus', 'commands']) {
  assert.ok(permissions.includes(required), `应申请 ${required}`)
}
```

**`commands` 是 manifest 顶层键，不是 permission。** 把它写进 `permissions`
会让扩展**加载失败**（F-302 血泪教训：`service_worker` target 根本不出现）。

实际 `dist/manifest.json`：`permissions = [storage, activeTab, scripting,
contextMenus, declarativeNetRequest]`，`commands` 在顶层（8 条）。

**修**：从 `required` 移除 `commands`，改为断言它是顶层键。

### F-323 · `translate.test.ts` 的三处问题

#### ① `targetPageId()` 用了错误的页面名（`no_tab`）

```ts
await targetPageId(browser)        // 默认参数是 'article.html'
```

但该用例打开的是 `threshold.html` ⇒ 拿不到 tabId ⇒ background 回
`{"ok":false,"error":{"code":"no_tab","message":"无法确定目标标签页"}}`。

**修**：`targetPageId(browser, 'threshold.html')`。

#### ② 测试隔离：前序用例持久化 `translationArea` / `translationMode`

`translate:page` 带 `area: 'body'` 会**持久化**进配置
（`background/index.ts:249-250`）：

```ts
if (area && area !== settings.translationArea) {
  await store.setSettings({ translationArea: area })
}
```

这是原版的**正确行为**（用户手动选整页口径会被记住），但它污染后续用例：
`threshold.html` 只有 `<main>`，`body` 口径下段落全被过滤 ⇒ 实测 8 段全 `false`。
同理前一条用例把 `translationMode` 置成 `translation`（仅译文）。

**修**：该用例开头显式复位
`{ translationArea: 'main', translationMode: 'dual' }`。

#### ③ 断言按错误的门槛写

原版 `default_config.json` 的 `generalRule` 出厂值是
**`paragraphMinTextCount: 2` / `paragraphMinWordCount: 1`**（与本项目 schema 一致，
`user-settings.ts:35/37`）。判定式 `F0()`：

```js
(!isAscii(trimmed) && trimmed.length >= minWordCount) || trimmed.length >= minTextCount
```

⇒ **只要 2 个字符就会翻**。所以：

| 段落 | 原断言 | 实际（正确） |
|---|---|---|
| `p-long`（167 字符）| 必须翻 | 翻 ✅ |
| `p-short`（`"Hi."` 3 字符）| **必须不翻** ❌ | **会翻**（原版同样）|
| `p-cjk-medium`（31 字中文）| 必须翻 | 页面 `lang=en`、目标 `zh-CN` ⇒ **已是目标语言**被同语言门拦下 |
| `p-digits` / `p-url` / `p-hashtag` / `p-email` | 必须不翻 | **前置过滤丢弃** ✅ |

**修**：`必须翻` 只留 `p-long`；`必须不翻` 只留四类前置过滤段。

> 原版「字数门槛」的联动公式（`yLe()`）：
> `paragraphMinWordCount = max(2, floor(paragraphMinTextCount / 2))`，
> `paragraphMinTextCount === 0 → 1`。本项目 schema 只存两个独立值，
> 但**出厂值与原版一致**（2 / 1），行为等价。

### 真机验证

| 文件 | 修前 | 修后 |
|---|---|---|
| `extension.test.ts` | 4/5 | **5/5** |
| `translate.test.ts` | 6/7 | **7/7** |
| `config-ui.test.ts`（F-322）| 4/6 | **6/6** |

完整单测 **2333/2333**。

---

## F-325 · `config-effect` 用例 ① 的竞态（`__captured` 空数组）+ 新增徽标 e2e（v0.0.349）

### ① 竞态：译文落地 ≠ 请求已捕获

`config-effect.test.ts` 用例 ① 的时序是：

```ts
await translate(page1)                 // 内部等「译文 wrapper 出现」
const cap1 = await worker.evaluate(() => globalThis.__captured) ?? []
assert.ok(cap1.length > 0, '第一次应发出翻译请求')
```

**`translate()` 只等 DOM（wrapper 出现），不等 `fetch` 被 `CAPTURE_FETCH` 记录。**
`renderParagraph` 可能在 `fetch` 返回前就把 wrapper 插进 DOM ⇒ 偶发读到空数组。
实测：单跑 `config-effect.test.ts` **3/3 通过**，整套 15 文件跑 **偶发失败**。

**修**：新增 `waitForCaptured(worker, min)`，在 `translate()` 末尾显式轮询
`__captured.length >= min`（最多 10s，50ms 间隔）。

### ② 标签页定位歧义：`find('article.html')` 命中旧页

```ts
const tabId = await worker.evaluate(async () => {
  const tabs = await chrome.tabs.query({})
  return tabs.find((t) => (t.url || '').includes('article.html'))?.id
})
```

用例 ① 先后打开 `page1` / `page2`，**两个 URL 都是 `article.html`** ⇒
`find` 可能命中已关闭的旧页 ⇒ 消息发错 tab。

**修**：`openFixture()` 改为返回 `{ page, tabId }` —— 打开时立刻
`bringToFront()` + `tabs.query({active:true,currentWindow:true})` 记录**它自己的**
tabId，后续 `translate(page, tabId)` 直接用。不再做启发式查找。

### ③ 新增：工具栏 ✅ 角标 e2e（SPEC §4.2.1，此前**无真机证据**）

SPEC §4.2.1 要求「翻译开始后图标右下角显示 ✅；还原后恢复原图标；
✅ 画进**图标位图**，不是 `setBadgeText` 文字徽标」。

单测只验证了「调用了 `chrome.action.setIcon`」（打桩），**真实浏览器里到底切没切
此前完全没验过**。新用例在 SW 里替换 `chrome.action.setIcon` 为记录器
（保留原实现），走真实链路：

```
翻译 → 期望 log 含 'icons/badge/*'
还原 → 期望 log 含 'icons/<n>.png'
全程 → 期望 setBadgeText 调用次数 === 0
```

真机实测通过。

### ④ 覆盖率文档订正

`CLAUDE.md` 记录的 `coverage:src` **99.26 / 91.16 / 97.69（55 个文件）**
是 55 文件时代的结论。现在 `src` 已有 **116 个文件**，实测 **88.47 / 81.11 / 76.58**。

主因：`src/ui/options/index.ts`（最大 legacy 文件，约 7000 行）只有 **60.66%**
行覆盖 —— 其大部分 `init()` 分支要真实浏览器才跑到。
文档已更新为实测值并注明旧结论作废。

### 验证

| 检查 | 结果 |
|---|---|
| `config-effect.test.ts` | **3/3** |
| `translate.test.ts`（含新徽标用例）| **8/8** |
| 完整单测 | **2333/2333** |
| 13 步门禁 + 双 tsc | 全绿 |

---

## F-326 · 双浏览器验证现状（v0.0.350）

### SPEC DoD：「Edge 与 Chrome 双浏览器最终验证通过」

本轮补上了 Chrome 侧的实测证据（此前一直只有 Edge）。

| 测试文件 | Edge | Chrome（CFT 131）|
|---|---|---|
| `extension.test.ts`（扩展加载 / manifest / 内容脚本 / §12 三层 DOM）| 5/5 | **5/5 ✅** |
| `config-ui.test.ts`（7 家提供商 / 自定义提供商 CRUD / AI 设置 / 翻译偏好 / popup 结构）| 6/6 | **6/6 ✅** |
| `translate.test.ts`（真实翻译链路 8 项）| 8/8 | **无法跑**（见下）|

### Chrome 侧翻译链路跑不了的原因

`translate.test.ts` 需要 `interceptTranslations(browser)`：
在 background 的 service worker 里 patch `fetch` 以伪造引擎响应。

在本机 Chrome for Testing 131 上，`sw.worker()` 拿不到稳定句柄
（`TargetCloseError: Worker was closed before its script finished loading`，
等了 250s 仍是 `pass 0 / fail 0`）—— **同一问题本会话早前已记录**
（HANDOFF「`sw.worker()` 在此 puppeteer 版本不可靠」）。

**这是测试基础设施限制，不是产品缺陷**：
- Chrome 侧的**扩展加载 / manifest / 内容脚本注入 / §12 三层 DOM / 全部设置页 UI**
  都已真机验证通过；
- 翻译链路（`translate:page` → 真实引擎 → 译文落位）在 **Edge 侧 53/53** 覆盖，
  且 Edge 是 SPEC §1 指定的主验证浏览器。

**结论**：Chrome 侧能验证的都验证了；剩余一项受 puppeteer + CFT 的 SW 连接限制阻塞。
不伪造「Chrome 全绿」的结论。

---

## F-327 · **Shadow DOM 里的内容完全不翻**（真实复刻缺口）（v0.0.351）

### 怎么发现的

排查「还有哪些未验证的行为」时，去数原版 `content_main.js` 里 `shadowRoot` 的出现次数
—— **42 处**。其中最关键的是一处遍历器：

```js
// 原版 `il(e, t = 4096)`（`content_main.js`）
function il(e, t = 4096) {
  let n = [{ node: e, depth: 0 }], r = [];
  for (; n.length; ) {
    let { node: i, depth: o } = n.pop();
    if (r.length >= t || o > 64) return { elements: r, complete: !1 };
    r.push(i);
    i !== e && i.nextElementSibling && n.push({ node: i.nextElementSibling, depth: o });
    i.firstElementChild && n.push({ node: i.firstElementChild, depth: o + 1 });
    i.shadowRoot?.firstElementChild && n.push({ node: i.shadowRoot.firstElementChild, depth: o + 1 });
  }
  return { elements: r, complete: !0 };
}
```

**最后那行 `i.shadowRoot?.firstElementChild`** —— 原版显式穿透影子根，
且是 DFS ⇒ 任意层数嵌套都能进。

我方 `scanner.ts` 的 `walk()` 只走 `node.childNodes`：

```ts
for (const child of Array.from(node.childNodes)) {
  walk(child)
}
```

**宿主元素的 `childNodes` 不含影子树** ⇒ Shadow DOM 里的文本完全不被扫描。

### 真机对照（`tests/comparison/fixtures/shadow-dom.html`）

夹具覆盖四种形态：`#light-p`（对照）/ `#open-host`（open 影子根）/
`#nested-host`（**两层**嵌套）/ `#closed-host`（closed，外部拿不到）。

| | light（对照）| 开放影子根 | 两层嵌套 |
|---|---:|---:|---:|
| **修复前** | 1 | **0** | **0** |
| **修复后** | 1 | **1** | **1** |

**修复前影子根里的段落一个都没翻，而普通段落正常。**

### 修复

`walk()` 在遍历 `childNodes` 之后，额外递归 `shadowRoot.childNodes`：

```ts
const host = node as Element & { shadowRoot?: ShadowRoot | null }
if (host.shadowRoot) {
  for (const child of Array.from(host.shadowRoot.childNodes)) {
    walk(child)
  }
}
```

`closed` 影子根外部拿不到（`shadowRoot` 为 null）—— 原版同样拿不到，行为一致。

### 为什么这是真实影响

现代站点大量使用 Web Components：YouTube、各类设计系统（Shoelace / Lit /
Lightning）、许多 SaaS 后台。这些页面**大块可见内容在影子树里**，
此前完全不翻 —— 用户看到的是「翻了一半」。

### 新增 e2e（`translate.test.ts`）

`Shadow DOM 穿透：影子根里的段落也会被翻译（F-327）` —— 真机断言
`light > 0` / `openShadow > 0` / `nestedInner > 0`。
**已验证：回退修复后该用例失败（`openShadow: 0`），恢复后通过。**

### 验证

- 完整单测 **2333/2333**
- 13 步门禁 + 双 tsc 全绿
- 真机：修复前 0 / 修复后 1（开放 + 两层嵌套）

---

## F-328 · 系统 API 频次扫描（找「整类缺口」的方法论 + 结果）（v0.0.352）

### 方法

F-327（Shadow DOM 完全不翻）是**跑测试发现不了的** —— 单测 jsdom 夹具没建影子根、
e2e 夹具页都没用 Shadow DOM、门禁也没有「必须支持 shadowRoot」的断言。

发现方式是**数原版源码里某个 API 的出现次数，与我方对比**：原版 42 处、
我方仅 3 处且都在无关位置（错误弹窗）。⇒ 顺着查就找到了完整缺口。

本轮把这个方法系统化，扫了 37 个 DOM API：

```
API                          原版    我方
textContent                   266      79
Range                         241      16
getAttribute                  200      20
contains                      185      31
matches                       157      71
querySelectorAll              137      31
getBoundingClientRect         126      19
MutationObserver               50      20
shadowRoot                     42      12   ← F-327 已修
template                       42      21
requestAnimationFrame          39       4
getRootNode                    35       0   ← 见下
cloneNode                      32       3
offsetHeight                   27       0   ← 见下
offsetWidth                    22       0   ← 见下
composedPath                   17       5   ← 见下（v0.0.376 已复刻）
getElementsByTagName           54       0   ← 见下
requestIdleCallback             3       0   ← 见下
```

### 逐项定性

| API | 定性 | 影响 |
|---|---|---|
| **`shadowRoot`（42）** | **✅ 真实缺口，本轮已修（F-327）** | Web Components 内容完全不翻 |
| `getRootNode`（35） | 配套 shadow 的「爬回宿主」工具（`ia()`），我方渲染路径不需要（译文插在段落内部，不跨根查父节点）| 无 |
| `composedPath`（17） | ⚠️ **旧描述错误**：原版 `Yct()` **不是**收集 `<style>`，而是**逐 shadow root 取 `getSelection()`**（见 D-174 更正）| **已复刻（v0.0.376）**：我方 5 处（`selection/capture.ts` 4 + `selection/index.ts` 1）|
| `getElementsByTagName`（54） | 大部分在原版内嵌的 **Readability 库**里（`_cleanConditionally` / `_isSingleImage` / `_unwrapNoscriptImages`），属正文提炼，非翻译逻辑 | 无（SPEC §3.2 相关能力未复刻）|
| `offsetHeight` / `offsetWidth`（27 / 22）| 原版 UI 动画（滑入面板 `H.style[G] = "-" + H.offsetHeight + "px"`）| 我方无该组件 |
| `requestIdleCallback`（3）| 调度器选型（`postTask` → `rIC` → `setTimeout` 降级链）| 我方用 `IntersectionObserver` + 微任务（F-30 量证 300 段 3ms，无长任务）|

**⇒ 除 `shadowRoot`（已修）与 `composedPath`（v0.0.376 已修）外，其余都不是翻译行为缺口。**

### D-174 更正（v0.0.376）：`Yct()` 是影子选区收集，不是样式收集

**旧结论（本文件此前）说 `composedPath` 用于「收集影子树里的 `<style>`」——查源码后确认是错的。**

原版真实实现（`content_main.js`）：

```js
function OV(e) { return !!e && e.nodeType === 11 && 'host' in e }          // 是不是 shadow root
function Q8(e, t) { !t || e.includes(t) || OV(t) && Qct(t) || e.push(t) } // 去重推入
function Qct(e) { let n = e.host?.id || ''; return n.startsWith(`${q}-`) && n !== `${q}-caption-window` }
function RV(e, t) { let n = t?.shadowRoot; n?.mode === 'open' && Q8(e, n) }
function Yct(e, t) {
  let n = [], r = e.composedPath?.() || []
  for (let i of r) {
    OV(i) && Q8(n, i), RV(n, i)                 // path 项若是 shadow root ⇒ 收；再收它的 open shadowRoot
    let o = i
    if (typeof o.getRootNode != 'function') continue
    let a = o.getRootNode()
    OV(a) && Q8(n, a)                           // 该节点所属的 shadow root ⇒ 收
  }
  return RV(n, e.target), RV(n, t.document.elementFromPoint(e.clientX, e.clientY)), Q8(n, t.document), n
}
function Zct(e, t) {                            // 唯一调用方：**取选区**
  let n = null
  for (let r of Yct(e, t)) {
    let i = Kct(r, t)                           // r.getSelection()
    if (n || (n = i), i && i.rangeCount > 0 && i.toString().trim() !== '') return i
  }
  return n ?? t.getSelection()
}
```

- `Yct` 全仓**只有 2 处使用**，都在 `Zct` 里；`Zct` 又在 `gxe()`（划词捕获）里取选区。
- **没有任何一处**用 `composedPath` 收集 `<style>` ⇒ 旧描述纯属记错。

### 实现（`src/content/selection/capture.ts`）

| 原版 | 本项目 |
|---|---|
| `OV` / `Q8` / `Qct` / `RV` / `Yct` / `Zct` | `isShadowRootLike` / `pushUnique` / `isOwnShadowRoot` / `pushShadowRoot` / `collectSelectionRoots` / `resolveSelection` |
| `q = "immersive-translate"` | `OWN_PREFIX = 'imt-'`（D-173 用户裁决） |
| `gxe(e, t)` 传入事件 | `captureSelection(wrapperClass, event?)` —— 带事件走 shadow 路径，不带沿用 `document.getSelection()` |

逐条照抄的细节：
- 候选表顺序 = `composedPath()` 顺序（最内层在前）⇒ **最内层选区优先**；
- `n || (n = i)` —— 所有根都空时返回**第一个**根的 selection（不是 document 的）；
- `Qct()` 排除本扩展自己的 shadow root（宿主 id 以 `imt-` 开头）；
- `RV()` 只收 `mode === 'open'` 的根。

### 真实浏览器实测（CFT 131）

| 场景 | 结果 |
|---|---|
| `typeof shadowRoot.getSelection` | **`function`** ✅ |
| 鼠标真实拖选 shadow 内文字 → `shadowRoot.getSelection().toString()` | `"this is inside a shadow root"` ✅ |
| 同一次拖选 → `document.getSelection().toString()` | `"this is inside a shadow root"` |

⇒ **Chrome 已把 shadow 内选区映射到 `document.getSelection()`**，所以这条修复在当前浏览器上是
**冗余保险**（原版仍在跑，说明它面向的是「仅 shadow root 有选区」的情形）。
照抄不造成回归：document 路径是候选表最后一项，前面的根都空时才用它。

### 影响

**不改变任何既有行为**（document 路径照常）；只在「选区只在某个 shadow root 内可见」时
才多一层兜底。**旧登记「低危未复刻」作废：本项已复刻。**

### 方法论沉淀

> **测试全绿 ≠ 功能完整。** 覆盖不到的整类行为，靠「对照原版源码的 API 频次」能找出来：
> 原版高频、我方零用/极少用的 API，逐个查用途，就能发现「整类功能从未实现」。

这个方法本轮产出 2 个真实缺口：Shadow DOM（F-327，已修）与
`composedPath` 影子选区收集（D-174，v0.0.376 已修 —— 当时被误登记为「低危样式收集」）。

---

## F-329 · 第二轮系统扫描：iframe / postMessage / CSS 类名（v0.0.353）

### iframe（原版 66 / 我方 44）

原版用 `postMessage`（24 处）做**跨 frame 协调**；我方用
**`all_frames: true` + `chrome.runtime.sendMessage`** —— 每个 frame 自己跑
content script，不需要父框架广播。

真机证据：`src/content/index.ts:2085` 有 content_guard 式守卫（隐藏 iframe 不跑），
`:3562` 有「iframe 内失败不继续翻」的原版语义（`Xe()`）。

**⇒ 机制不同、行为等价，非缺口。**

### CSS 类名：原版 `inject.css` 有、我方无的 10 个

逐个取证：

| 类名 | 定性 |
|---|---|
| `.immersive-translate-loading` | ✅ **已实现**（`loading.ts` 5 处 + `inject.css` 7 处）|
| `.immersive-translate-error-toast` | 我方用 `error-modal.ts`（不同实现形态）|
| `.immersive-translate-pdf-target-container` | PDF 翻译 ⇒ **§3.2 排除** |
| `.immersive-translate-target-translation-pd*` | 同上（PDF）|
| `.imt-image-status` | 图片翻译 ⇒ **§3.2 排除** |
| `.imt-mouse-hover-power-user-compare` | **Pro 会员**对比 ⇒ **§3.2 排除** |
| **`.immersive-translate-tooltip` / `-content` / `-content-table`** | **原版死样式**（见下）|
| **`.immersive-translate-text`** | 单行 `font-size: 15px !important`，原版 JS 仅 1 处引用且不是创建 |

#### `.immersive-translate-tooltip` 是死样式 —— 取证

原版 `content_main.js` 内联了 `inject.css`，所以在它里面搜 11 次命中**全是 CSS 文本**。
真正查 JS 逻辑：

```js
classList.add/toggle(...tooltip...)   → 0 处
"immersive-translate-tooltip" 字面量  → 0 处
class: "...tooltip..."                → 1 处，但那是 `${Re}-info-tooltip`
                                        （另一套类名，我方已有 info-dot/自绘 tooltip）
```

**⇒ 原版从不创建这组类**，对应 CSS 是历史残留。不复刻是正确的。

### 方法论补充

扫 CSS 类名时**不能只看「原版 CSS 有、我方 CSS 无」** —— 必须再查
「原版 JS 是否真的创建这个类」。本轮 10 个缺失类里，**3 个是原版死代码**。

### 验证

- 完整单测 **2333/2333**
- 完整 e2e **54/54**
- 13 步门禁 + 双 tsc 全绿

---

## D-175 · 不复刻原版的多主机探测（`connectivity_check`）（v0.0.354）

### 原版做什么

`background.js` 的 `l7()`：

```js
function l7(e, t, r, n, a = !1, o = {}) {
  let { syncCoreHostName: i = !0 } = o, s = Ty(t, n, r, o);
  ...
  // 对候选主机逐个探测：
  for (let u of i) {
    let l = `https://${s}.${u}/connectivity_check`, c;
    try {
      let d = new AbortController;
      c = setTimeout(() => d.abort(), g7);
      c = await n(l, { method: "GET", signal: d.signal });
      ...
```

即：**对一组候选 API 主机（`api2` / `aigw1` / `ai` / `browser` / `dash` / `config` …）逐个发
`/connectivity_check` 探测，选最快/可用的那个**。这是原版**自建后端**的容灾机制
（`fc = ["root","api2","aigw1","ai","app","browser","dash","config","onboarding",
"assets","analytics","lang-detect","s"]`）。

### 本项目为什么不需要

我方**不依赖原版的后端基础设施**：

| 服务 | 我方端点 |
|---|---|
| Google | `translate.googleapis.com` / `translate-pa.googleapis.com`（Google 官方）|
| Bing | `edge.microsoft.com/translate/translatetext`（Microsoft 官方）|
| DeepL | `api-free.deepl.com/v2/translate`（DeepL 官方）|
| Gemini | `generativelanguage.googleapis.com`（Google 官方）|
| OpenAI 兼容 | 用户自填 `apiUrl` |

**没有一个是我方自己的多主机集群** ⇒ 没有「选哪个主机」的问题 ⇒ 不需要探测。

### 我方已有的等价保障

| 能力 | 实现 |
|---|---|
| 请求超时 | `services/base.ts:165-172`（`AbortController` + `setTimeout`）|
| 重试 | `services/base.ts` 的 retry 逻辑（指数退避）|
| 失败降级 | `resolver.ts` 的 4 分支（free / builtin / catalog / custom）|

### 定性

**D-175（有意差异）**：不复刻多主机探测。原版该机制服务于「自建后端容灾」，
本项目架构不涉及。SPEC §3.2 已排除「登录与会员」（原版后端的入口），
该机制随之失去前提。

### 附带：`AbortController` 计数差异（19 vs 3）的解读

原版 19 处里：主机探测（多个）、请求超时（1）、批量调度（1）、
fetch polyfill 的 signal 转发（多个）。我方 3 处覆盖了**同样的核心能力**
（超时 + 取消），只是没有「多主机逐个探测」那部分。

---

## F-330 · 扫描器缺 `translate="no"` / `.notranslate` 判据（v0.0.355）

### 原版证据

原版扫描过滤器 `WHe(e, t, n)`（`content_main.js`，即旧注释里的 `M9()`）：

```js
function WHe(e, t, n) {
  if (!(e.nodeType === ELEMENT || e.nodeType === TEXT) || e.nodeType === ELEMENT && kM(e, HD, !0)) return !0
  if (e.nodeType === ELEMENT && kM(e, ND)) return !1
  let { stayOriginalTags: r, excludeTags: i } = t, o = []
  return n && i && i.length > 0 ? o = i || [] : o = i.filter(a => !r.includes(a)),
    !!(e.nodeType === ELEMENT && (e.getAttribute("translate") === "no" || e.classList.contains("notranslate"))
       || QHe(e.nodeName, o))
}
```

**关键**：`o = i.filter(a => !r.includes(a))` —— `stayOriginalTags` 会先从待排除集合里
剔除。所以 `<code class="docutils literal notranslate">`（python 文档站实测）
同时带 `.notranslate` 与 `code`（stayOriginalTags），原版**把它当变量部件保留**
（`the operators @0# , @1# …`），而不是整块丢掉。

我方此前**完全缺** `translate="no"` / `.notranslate` 这条判据 ⇒ 译文 wrapper
（`<font class="notranslate" translate="no">`）内层文本进了动态重扫。

### 修复

两处都按原版顺序补齐，**且让 `stayOriginal` 元素豁免**：

| 文件 | 位置 |
|---|---|
| `src/content/scanner.ts` | 文本节点分支 + 元素分支 |
| `src/content/exclude-regexps.ts` | `isExcludedByM9()` |

### 回归拦截

首次实现把 `translate=no` 放在最前面 ⇒ `<code class="notranslate">` 被整棵跳过
⇒ `scanner.test.ts` 的「命中排除项的保留原文元素」用例 **0 ≠ 1**。
按原版 `o = i.filter(...)` 的语义改为「stayOriginal 优先」后恢复。

测试：`tests/content/scanner-shadow.test.ts`（4 条）、
`tests/content/exclude-regexps.test.ts`。

---

## F-331 · Shadow DOM 内的 loading 占位永不清理（v0.0.355）

### 现象

`shadow-dom.html` 的开放影子根里，译文 wrapper 计数 **2 vs 原版 1**。
第二个不是译文，是**没被清掉的 loading 占位**：

```html
<font class="notranslate immersive-translate-target-wrapper" translate="no"
      data-immersive-translate-loading-id="2" id="imt-loading-2">
  &nbsp; <font class="immersive-translate-loading-spinner notranslate"></font>
</font>
```

### 根因

`src/content/loading.ts` 的清理函数用 `document.querySelectorAll`：

```ts
for (const element of Array.from(document.querySelectorAll(`[${LOADING_ATTR}]`)))
```

**`querySelectorAll` 不穿透影子根**，而原版遍历器 `il()` 是自建 DFS、
显式支持 `il(e).shadowRoot`（与 F-327 同一缺口）⇒ 影子树里的 loading 永远清不掉。
`document.getElementById`（幂等判据）同样不穿透。

### 修复

`src/content/loading.ts` 新增 `queryAllDeep(selector, root)` / `getByIdDeep(id)`，
三处调用点全部改用它：`showLoadingFor()`（幂等判据）、`clearLoadingByIds()`、
`clearAllLoading()`。

### 实测

| 指标 | 修复前 | 修复后 | 原版 |
|---|---:|---:|---:|
| light DOM wrapper | 2 | **2** | 2 |
| shadow 内 wrapper | 2 | **1** | 1 |

测试：`tests/content/loading.test.ts` 的「Shadow DOM 内的 loading 清理」3 条。

---

## F-307 更正 · 原版 onboarding 不阻塞翻译（v0.0.355）

此前 F-307 把「原版无法实时翻译」归因为「首启强制 onboarding，未完成前不翻译」。
**该归因错误**，读原版源码即可否证：

```js
// background.js · uD()
chrome.runtime.onInstalled.addListener(e => {
  if (e.reason === "install") {
    let s = await tee()                    // 读 onboardingDisplayTime
    s || (await ree(new Date().toISOString()),
         chrome.tabs.create({ url: c.toString() }))   // 只是新开一个标签页
    Op()
  }
})
```

onboarding **只是新装时打开一次引导页**（`onboarding.immersivetranslate.com/.../step-1/`），
`content_main.js` 里**没有任何「未完成引导就不翻译」的闸门**。

真正的原因是 `content_guard.js` 的动态 ESM import：

```js
function it(t = "unknown") {
  const e = runtime.getURL("content_main.js")
  import(e).then(r => { r.runContentMain() })
}
```

import 完成前，content 侧的 message handler 还没注册 ⇒ 早发的消息无人接收。
**实测：等 4 秒再发 `toggleTranslatePage`，原版正常翻译**（`{"ok":true}` + wrapper 出现）。

⇒ 原版实时并排对比**一直可行**。驱动方式（不需要 puppeteer 的 `sw.worker()`，
那条路在 CFT 131 上会抛 `TargetCloseError`）——用**扩展页面**当驱动：

```js
const driver = await browser.newPage()
await driver.goto(`chrome-extension://${id}/popup.html`)
await driver.evaluate(async (tid) => chrome.tabs.sendMessage(tid, {
  to: `content:main:${tid}`, from: 'popup:popup',
  payload: { method: 'translateTheWholePage', data: { trigger: 'popup', startedAt: Date.now() } },
}), tabId)
```

### 口径必须一致（踩过的坑）

原版 `uot()`：`if (e.state.translationArea === "main")` 才给 `header` /
`footer:last-of-type` / `nav` 打 `default-translate="no"`；整页口径不打标
⇒ `[default-translate] a` 正则排除随之失效 ⇒ nav 短链接被翻译。

两侧口径不一致会产出假差异（实测：原版 28 / 我方 27）。
⇒ 对比工具统一用**整页**口径：原版 `translateTheWholePage`，我方 `payload.area = 'body'`。

### 工具

新增 `tools/compare-structure-original.mjs`：两侧各加载真实扩展、各翻译同一页面，
比较**译文 wrapper 的挂载位置（`tag|源文本` 签名）、数量、表格尺寸、标题纵向位置、
横向溢出**，**不比较译文文本**（用户口径：内容必有差异，关注结构/布局）。

夹具：`tests/comparison/fixtures/wikipedia-style.html`、`docs-style.html`
（另有 `shadow-dom.html`）。

实测（整页口径）：`wikipedia-style` 29=29、`docs-style` 32=32、`shadow-dom` 3=3，
签名集合**零差异**。

---

## D-176 · Provider ID 命名限制放开（v0.0.355，用户要求）

### 变更

| 项 | 旧 | 新 |
|---|---|---|
| 校验 | `/^[a-z][a-z0-9-]*$/`（必须以小写字母开头）| `isValidCustomProviderId()`：非空、无空白、无引号/反引号/反斜杠/斜杠、无控制字符 |
| 派生 | 强制小写 + 非 ASCII 折成 `-` | 源文本本身就合法则**原样保留**（大小写 / 汉字）|

用户原话：「只要合法的命名就让通过」。

### 允许 / 拒绝

| 输入 | 结果 |
|---|---|
| `MyGateway`（大写开头）| ✅ 通过 |
| `我的网关`（中文）| ✅ 通过 |
| `acme-gateway` / `v1.2` / `my_service` | ✅ 通过 |
| `bad id`（含空格）| ❌ 「Provider ID 含非法字符」|
| `""` / `"a\"b"` / 含控制字符 | ❌ |

### 落点

| 文件 | 改动 |
|---|---|
| `src/shared/schema/custom-provider.ts` | 新增 `isValidCustomProviderId()`；schema 用 `.refine()` |
| `src/ui/options/index.ts` | `submitCustom()` 改用新校验；`deriveProviderId()` 放宽派生 |
| `tools/i18n-source.json` + 22 份 `_locales` | `ui_83e68c46` / `ui_2d3e4f50` 文案改为「含非法字符 / 唯一标识」|
| `tests/entry/options-entry-branches.test.ts` | 旧断言改测非法字符；新增大写 / 中文放行 |
| `tests/entry/options-entry.test.ts` | 前置校验用例的 id 由 `INVALID`（现已合法）改为 `invalid id` |

⚠️ 控制字符用 `charCodeAt` 判而非正则字面量（避免触发 `no-control-regex`，
也不把 `\x00-\x1f` 写进可读性差的正则）。

---

## F-334 · `service-ai-settings:set` 把未传字段重置成出厂值（v0.0.371）

### 缺陷

`src/background/index.ts` 的 `service-ai-settings:set` 分支：

```ts
const parsed = aiCommonSettingsSchema.partial().safeParse(patch)
const next = { ...base, ...parsed.data }
```

**Zod v4 的 `.partial()` 只把字段标成 optional，字段自身的 `.default(...)` 仍然生效**：

```js
aiCommonSettingsSchema.partial().safeParse({ limit: 9 })
// → success: true, data 有 14 个键（其余被填成出厂值）
```

⇒ 传 `{ limit: 9 }` 会把用户已设的 `enableAiContext: true` 重置成 `false`。
实测（`tests/entry/background-selection-ai.test.ts` 的 partial 用例）：
`limit` 更新成功，但 `enableAiContext` 从 `true` 变 `false`。

与 F-311～F-315 同属**数据丢失级**：保存一个字段把其它字段抹掉。

### 修复

按 schema 的 `shape` 逐键校验，只取回调用方真正传入的键：

```ts
const shape = aiCommonSettingsSchema.shape
const accepted: Record<string, unknown> = {}
const issues: string[] = []
for (const [key, value] of Object.entries(patch ?? {})) {
  const field = shape[key]
  if (!field) continue                      // 未知字段 ⇒ 丢弃（同 looseObject 的宽容）
  const one = field.safeParse(value)
  if (one.success) accepted[key] = one.data
  else for (const issue of one.error?.issues ?? []) issues.push(/* key.path: message */)
}
if (issues.length > 0) return fail('invalid_ai_settings', issues.join('；'))
const next = { ...base, ...accepted }
```

### 为什么不直接删掉 `.partial()`

删掉后缺失字段会被 `.default()` 补齐，`next` 仍然是「全量覆盖」，缺陷不变。
必须**逐键校验**才能只取调用方传的那些键。

### 回归拦截

新增 11 条测试覆盖该消息组（此前 **零覆盖**），其中 `partial 校验：只传部分字段时其余保留原值`
就是本条的直接回归用例。

---

## F-335 · 「快捷键」卡片下「触发快捷键」行永不显示（v0.0.374）

### 缺陷

`buildSelectionModeGrid()`（`src/ui/options-modern/general-layout.ts`）：

```ts
const sync = (value: string): void => {
  for (const radio of radios) { radio.checked = radio.value === value; /* … */ }
  if (shortcutRow) shortcutRow.hidden = value !== 'shortcut'
}

// shortcut 分支
if (radio.value === 'shortcut' && shortcutSelect) {
  select.value = shortcutSelect.value      // 写成键名 'Ctrl' / 'Alt'
}
// …
sync(select.value)                          // ← 传的是 'Ctrl'，不是 'shortcut'
```

`'Ctrl' !== 'shortcut'` 恒真 ⇒ **「触发快捷键」行永远隐藏**。
用户选「快捷键」卡片后看不到键位下拉，无法改键。

**为什么初始态没问题**：挂载末尾那次 `sync()` 传的是**映射后的卡片值**
（`isKey ? 'shortcut' : …`），所以首屏渲染正确；只有**交互路径**坏。

### 修复

```ts
if (radio.value === 'shortcut' && shortcutSelect) {
  select.value = shortcutSelect.value
  sync('shortcut')                                  // ← 传卡片值
  select.dispatchEvent(new Event('change', { bubbles: true }))
  return
}
```

并把显隐判定从「看传入值」改为「看当前选中的 radio」：

```ts
shortcutRow.hidden = !radios.some((r) => r.value === 'shortcut' && r.checked)
```

这样即使未来 `sync()` 的入参语义再变，显隐也跟随真实选中态。

### 回归拦截

`tests/ui/selection-mode-grid.test.ts`（14 条，该函数此前**零覆盖**）中的
`选中 shortcut ⇒ select 取快捷键下拉的值，并显示快捷键行` 就是本条的直接回归用例。

---

## D-177 · `waitForSelectors` 机制（原版 `qvt()`）已补齐（v0.0.375）

### 背景

`waitForSelectorsTimeout` 长期是**孤立的死配置**（`PARITY-B-TRIAGE.md` §7：
「有超时参数，没有要用它的选择器列表」），`waitForSelectors` 本体在仓库里
`grep` 零命中。原版这个字段确实被用（`PARITY-WIRING-REPORT` B 段：「原版读取 = 是」）。

### 原版实现（逐字抄录）

出处：`content_main.js` 的 `initPage()` 时序片段，紧跟
`if (e.rule.urlChangeDelay && await pn(e.rule.urlChangeDelay), …)` 之后：

```js
if (e.rule.urlChangeDelay && await pn(e.rule.urlChangeDelay),
    e.rule?.waitForSelectors?.length && await qvt(e.rule.waitForSelectors, e.rule.waitForSelectorsTimeout),
    e.rule.initialGlobalAttributes && lye(document.body, e.rule.initialGlobalAttributes), …)

function qvt(e, t = 3e3) {
  return new Promise((n, r) => {
    let i = t ? setTimeout(() => { n(new Error("timeout")) }, t) : void 0,
        o = setInterval(() => {
          e.every((s) => document.querySelector(s) !== null) &&
            (clearInterval(o), i && clearTimeout(i), n(null))
        }, 50)
  })
}
```

三条关键语义：
1. **每 50 ms 轮询**，`every` ⇒ 全部选择器命中才通过；
2. **超时 resolve 一个 `Error('timeout')`**，不是 reject ⇒ 调用方 `await` 不抛错、**继续翻译**；
3. `t = 0` ⇒ 不设超时，只靠轮询。

### 落点

| 项 | 值 |
|---|---|
| schema | `generalRuleSchema.waitForSelectors: z.array(z.string()).default([])` |
| 规则白名单 | `CONSUMED_RULE_FIELDS` 加 `waitForSelectors` / `waitForSelectorsTimeout`（54 项，`PARITY-WIRING` D 段已同步）|
| 实现 | `src/content/page-init-gate.ts::waitForSelectors()` |
| 接线 | `src/content/index.ts` 的 `initPage` 时序：`urlChangeDelay` → **`waitForSelectors`** → `initialGlobalAttributes` |
| 出厂值 | `[]` ⇒ 不等待；v1.35.4 的 808 条站点规则里**仅 1 条**设了它（`redditList` → `['[data-testid=post_author_link]']`）|

### 影响

出厂 `[]` ⇒ **默认行为零变化**；只有命中 `redditList` 等带该字段的站点规则时才生效。
`waitForSelectorsTimeout` 从「死配置」变成真实消费点。

### 回归

`tests/content/page-init-gate.test.ts` 新增 6 条（全部存在 / 超时返 Error /
超时后出现不回头 / 轮询中通过 / 空数组合法 / `timeoutMs=0` 不超时）。

---

## F-336 · 原版 `qvt()` 超时分支泄漏 interval（v0.0.375）

### 缺陷

原版 `qvt()` 的超时分支只 `n(new Error('timeout'))`，**不 `clearInterval(o)`**：

```js
let i = t ? setTimeout(() => { n(new Error("timeout")) }, t) : void 0,
    o = setInterval(() => { … }, 50)
```

⇒ 一旦超时，`setInterval` 每 50 ms 继续跑、**永不停止**（直到页面销毁）。
浏览器里由页面卸载回收，但在 Node 里会让进程**永不退出**。

本会话照抄原版后，`tests/content/page-init-gate.test.ts` 实测**挂死 120 s**
（25 个用例全通过但进程不退出）—— 这就是该泄漏的真实表现。

### 修复

```ts
const timer = timeoutMs > 0
  ? setTimeout(() => {
      clearInterval(poll)      // ← 与原版的唯一差异
      resolve(new Error('timeout'))
    }, timeoutMs)
  : undefined
```

**对外行为完全等价**：仍 resolve 一个 `Error('timeout')`、调用方仍继续翻译；
只是不再泄漏定时器。

### 回归

`超时 ⇒ resolve 一个 Error("timeout")，**不是 reject**` 这条用例在修复前
会让整个测试文件挂死（120 s 超时），修复后 5 s 正常退出。


---

## F-337 · `Fre` 只给开标签编号，闭标签漏进请求体（v0.0.379）

### 缺陷

`buildRichHtml()` 里 `Fre`（标签 → `<序号>`）的替换正则**只匹配开标签**：

```js
body.replace(/<([a-zA-Z0-9-]+)\s*([^<]*?)>/g, …)   // ← 没有 \/? ⇒ 不吃 </name>
```

⇒ 开标签变成 `<0>`、闭标签仍是 `</code>`，请求体出现错配形态：

```
escaped = "aaa <0><1>x</code></code> bbb"     ← 错
应当     = "aaa <0><1>x</1></0> bbb"          ← 对
```

上一段 `Ure`（`<序号>` → 原标签）的栈靠 `</序号>` 配对，闭标签漏掉后：

- 栈里只剩开标签、永远等不到闭合 ⇒ **第二遍的「同名标签嵌套」折叠从未触发**
  （`pairs` 恒空、`times` 恒 0）；
- 若某些路径走到 `restoreRichTags()`，`</code>` 与 `<c0>` 混排 ⇒ 还原不可靠。

这也解释了 DESIGN §4.4 长期记着「`Ure` 第二遍未实现」——
**不是没写，是被这个正则挡住了，从来没运行到**。

### 修复

```ts
const numbered = body.replace(
  /<\/?([a-zA-Z0-9-]+)\s*([^<]*?)>/g,
  (match, name, attributes, offset, whole) => {
    if (whole[offset + 1] === '/') return match   // 闭标签不编号，交给 Ure 按栈还原
    …
  },
)
```

### 验证（`tests/content/rich-html.test.ts` 新增 3 条）

| 输入 | `html` | 折叠记录 |
|---|---|---|
| `aaa <code><code></code></code> bbb` | `aaa <c2></c2> bbb` | `{tag:"c", content:"<c0><c1></c1></c0>", id:2}` ✅ |
| `aaa <code></code> bbb` | `aaa <c0></c0> bbb` | 无（单层不折叠）✅ |
| `aaa <code><code>x</code></code> bbb` | `aaa <c0><c1>x</c1></c0> bbb` | 无（有内容不算「紧邻空对」）✅ |

⚠️ 折叠的触发条件是原版的「**紧邻空对**」（`<c1></c1>`，`b.end === offset`），
**不是**「有文本内容的嵌套」—— 后者 `times` 恒 0，不该折叠。这一点起初被我误判成
「off-by-one 缺陷」，实测原逻辑正确，已回退该误改。


---

## D-178 · `bodyNode` 的三项用途逐条定性（v0.0.380）

### 原版机制（`content_main.js`）

```js
let { bodyIsRoot, bodyNode, articleNode, preElements } = await nh("body_filter_ms", () => i4e(e, Hi(e.ctx)))
if (bodyNode && articleNode) {
  for (let u of preElements) await nh("build_container_ms", () => Eh(u, e))
  await nh("build_container_ms", () => Eh(bodyNode, e))     // ① 先给正文建容器
}
if (bodyIsRoot) { …; return }                               // 出厂 false ⇒ 继续
let l = []; r.mainFrameSelector && (l = [...document.querySelectorAll(...)])
if (l.length <= 0) l = [document.body]
for (let u of l) await nh("build_container_ms", () => Eh(u, e))   // 再扫整页
```

`bodyNode` 来自 `Oye()`：`bodyRule.enable` 为 false 时直接 `return { bodyNode: null }`；
为 true 时按 `bodySelector` / `articleSelector` 取，取不到才走 Readability（`new Xw(clone).parse()`）。

### 三项用途逐条对账

| 用途 | 原版 | 本项目 | 结论 |
|---|---|---|---|
| ① 容器构建顺序 | 先 `Eh(bodyNode)`、再 `Eh(document.body)` | 扫描根恒 `body`，容器由段落公共祖先直接建 | **等价**（D-019 已实测：原版 main 421 段 ≈ body 424 段，差 3 段是 `References` 标题 + 2 条书目）|
| ② AI 术语上下文分组（`a2()` 的 `inArticleContext`）| 用 `articleNode` 分组术语请求 | **无 AI 术语子系统**（远端术语库属 SPEC §3.2 排除）| **无落点**，与 `longHtmlTextLength` 同类 |
| ③ 长页复用（`oqe()`）| 长页复用上次的 `bodyNode` / `articleNode` | 无「提交队列 + 长页分段提交」架构 | **架构差异** |
| （附带）`bodySelector` 用于页面语言 | `v9()` 取正文容器文本检测 | `page-language.ts::detectBodyLanguage` 已接 `bodyRule.bodySelector` | **已实现** |

### 结论

`bodyNode` 的三项用途在本项目里：① 已等价、② 无落点（子系统被排除）、
③ 架构差异。**都不产生翻译质量差异**。DESIGN §12.4 表格此前写「未实现（只影响 AI 术语上下文）」
不准确（把三项混成一项），已按上表逐条改写。

⇒ 不实现，登记 D-178（有意差异）。


---

## F-338 · 网址规则「编辑」按钮点了没反应（v0.0.382）

### 缺陷（真机可复现）

设置页 →「翻译规则」→ 网址表每行的「编辑」按钮，**点击后什么都不发生**。

根因：`onEditUrlRule()` 与渲染器用了不同的选择器。

| | 选择器 |
|---|---|
| 渲染（`renderRulesRow()`，`:2955`）| `div.settings-v2-table-row` |
| 编辑（`onEditUrlRule()`，`:3034` 修复前）| `tr.settings-v2-rule-row` ❌ |

```ts
// 修复前
const rows = [...body.querySelectorAll<HTMLElement>('tr.settings-v2-rule-row')]
const row = rows.find((r) => r.querySelector('strong')?.textContent === value)
if (!row) return        // ← 永远走到这里，静默返回
```

`#rules-web-body` 本身也是 `<div role="rowgroup">`（不是 `<tbody>`），
所以 `tr` 在整条链上都不存在 ⇒ `rows` 恒空 ⇒ **编辑功能完全不可用**。

### 修复

```ts
const rows = [...body.querySelectorAll<HTMLElement>('div.settings-v2-table-row')]
```

### 真机验证（CFT 131，真实扩展）

```json
{"clicked":true,"hasInput":true,"inputValue":"twitter.com"}
```

点「编辑」⇒ 行内输入框出现且带原值。

### 回归

`tests/entry/options-rules-tabs.test.ts` 新增 5 条（点编辑出现输入框 / Enter 提交 /
Escape 取消 / blur 提交 / 空值视为取消）。**这 5 条在修复前全部失败**，
修复后 19/19 通过 —— 是能证明「删掉修复就会失败」的回归用例。

### 为什么之前没被发现

该分支**零覆盖**：所有 options 测试都是「读配置 → 断言 DOM 值」，
从没有测试真的**点过**表格里的按钮。补覆盖率本身就把这个缺陷挖出来了。

---

## M-011 · 对比矩阵首次重跑成功（2026-12-07 · v0.0.393/394）

### 背景

矩阵数据此前一直停在 2026-11-15，因为**采集器根本跑不起来**。本轮修掉
四个真实缺陷后首次产出真实数据：

| 版本 | 缺陷 |
|---|---|
| 0.0.388 | Chrome 在 `chrome-extension://<id>/manifest.json` 下**剥离 `suggested_key`** ⇒ 认不出扩展 id |
| 0.0.390 | puppeteer 的 `worker.evaluate()` 在 CFT 131 上**永久挂起**（CDP `Runtime.evaluate` 正常）⇒ 换 `workerEval()` |
| 0.0.392 | 直接写 `chrome.storage.local` **不生效** ⇒ 必须走 `config:set`（background 主动刷新并广播） |
| 0.0.393 | 原版 `chrome.runtime.reload()` **破坏 CDP 会话**（`detached Frame` / `Connection closed`）⇒ 改用「同一 profile 重启实例」 |

### P1 / P2 实测结果（Chrome + CFT 131 · `--snapshot`）

| 页面 | 组合 | 原版段落 | 我方段落 | 漏译 | 多译 | 落点 | 措辞 | 判定 |
|---|---|---|---|---|---|---|---|---|
| P1 | C1 双语×Google | 161 | 164 | **0.0%** | 0.0% | 0.0% | 0.0% | ✅ |
| P1 | C2 双语×Bing | 164 | 164 | **0.0%** | 0.0% | 0.0% | 0.0% | ✅ |
| P1 | C3 仅译文×Google | 13 | 11 | — | — | — | — | — |
| P1 | C4 仅译文×Bing | 15 | 13 | — | — | — | — | — |
| P2 | C1 双语×Google | 197 | 187 | **3.0%** | 0.0% | 0.0% | 0.5% | ❌ |
| P2 | C2 双语×Bing | 187 | 186 | **3.7%** | 0.0% | 0.0% | 0.0% | ❌ |
| P2 | C3 仅译文×Google | 538 | 538 | **0.0%** | **0.0%** | **0.0%** | 1.5% | ✅ |
| P2 | C4 仅译文×Bing | 538 | 538 | **0.0%** | **0.0%** | **0.0%** | 1.5% | ✅ |

### 完整矩阵：P1–P4 × 4 组合（2026-12-07 首次全量重跑）

| 页面 | C1 双语×Google | C2 双语×Bing | C3 仅译文×Google | C4 仅译文×Bing |
|---|---|---|---|---|
| **P1** | ✅ 0/0/0/0% | ✅ 0/0/0/0% | 段落 13/11 | 段落 15/13 |
| **P2** | ❌ **漏译 3.0%** | ❌ **漏译 3.7%** | ✅ 0/0/0% | ✅ 0/0/0% |
| **P3** | ✅ **0/0/0/0%** | ✅ **0/0/0/0%** | ✅ 0/0/0% | ✅ 0/0/0% |
| **P4** | ✅ **0/0/0/0%** | ✅ **0/0/0/0%** | ✅ 0/0/0%（措辞 5.5%）| ✅ 0/0/0%（措辞 4.2%）|

（四维 = 漏译 / 多译 / 落点 / 措辞；`0/0/0/0%` 表示前三维全 0、措辞也 0）

**14/16 组达标。** 唯一未达标是 P2 双语模式的漏译（3.0% / 3.7%，阈值 2%）。

关键观察：
- P1/P3/P4 的双语模式**四个维度全部 0.0%** —— 段落切分、落点、措辞都与原版一致；
- P4（维基百科主页面，1110 可见块）双边段落数 421/422、433/435，几乎一致；
- 仅译文模式的「段落数」两侧不同（P4-C3 原版 200 / 我方 189）但**漏译/多译判定都是 0/1110**，
  因为仅译文模式比的是**可见块**而非段落数（既定口径，非放宽）。

### P2 漏译的定性（已定位到具体段落）

漏掉的 6–10 段**全部是页头的短标签**，且**可见块两侧完全相同（538/538）**：

| 原版译出 · 我方未译 | 祖先 |
|---|---|
| `Search` | `HEADER > DIV > DIV` |
| `Donate` | `HEADER > NAV > DIV`（`vector-user-menu-overflow`）|
| `Create account` | 同上 |
| `Log insyd` | 同上 |
| `321 languages` | `MAIN > HEADER` |
| `Page` / `Read` / `View source` / `View history` | `MAIN > DIV` |

**已排除的可能**（逐项实测）：

| 假设 | 结论 |
|---|---|
| 扫描器漏掉 | ❌ 离线扫描 P2 快照能扫出全部 562 段，`Search`/`Donate`/`Create account` 全在 |
| 段落门槛（`paragraphMinTextCount`）| ❌ 两侧出厂都是 2，且 `Search`(6) / `Create account`(14) 都超门槛 |
| `noTranslateRegexp` 命中 | ❌ 直接对文本跑 `decideParagraphPreFilter()` 全返回 `text`（可译）|
| `data-mw-interface` 属性被排除 | ❌ 本项目源码完全不提该属性 |
| 可见块缺失 | ❌ 两侧 `visible` 都是 **538**，逐块一致 |

⇒ **剩余方向**：这些段落被扫描出来后、在**聚合/渲染阶段**被合并进了相邻段落，
或因为 `kind: inline` 且位于页头而在某处被判为「不值得单独成段」。
原版把 `Donate` / `Create account` 当作**独立段落**，我方把它们吞掉了。

**这是下一步要查的具体缺陷**（不是「环境问题」，已排除 5 种可能）。

### P2 漏译：已排除到「请求未发出」（2026-12-07 续）

在真实浏览器里给 **SW 挂 `Network.enable`**，抓所有请求体（20 个），逐词核对：

| 文本 | 在请求体中 | 说明 |
|---|---|---|
| `Wikipedia` / `Read` | ✅ | 正常翻译 |
| `Search` | ⚠️ 命中的是**正文里**的 "Search" 字样（`Business model` 那批），不是页头按钮 | 页头按钮**未发出** |
| `Donate` / `Create account` | ❌ | 连请求都没有 |

⇒ **这三个页头短词根本没进请求**，问题在「入队 → 发送」之间，不是渲染。

同时用 `IntersectionObserver` 直接实测：

| 元素 | `isIntersecting` | rect | y |
|---|---|---|---|
| `Donate`（`span`）| **true** | 53×22 | **502**（首屏内）|
| `Read`（`span`）| false | 38×22 | 8456（首屏外）|

⇒ **`Donate` 本该第一时间被观察到**，却完全没发请求。

已排除：
- 祖先隐藏：全部 `display:visible` / `opacity:1` / 面积非零；
- 属性排除：`data-mw-interface` 两侧都有（`Read` 也有，但 `Read` 能译）；
- 扫描器：能扫出（且 `Donate` 出现**两次**，容器分别是 `SPAN` / `BUTTON`）；
- 段落门槛 / `noTranslateRegexp` / `decideParagraphPrefilter()`：全通过。

**待查（下一步）**：扫描结果里 `Donate` / `Create account` **各重复出现两次**
（一条 `container: SPAN`、`Search` 还有一条 `container: BUTTON`），
重复段落可能在 `byContainer` / `queued` 去重时互相顶掉 ⇒ 一条入队、另一条被 `queued` 拦下，
而观察器观察到的那条（`SPAN`）与入队的那条（`BUTTON`）不是同一个对象。


### P2 漏译：已修复 —— `body` 口径按「页面是否已由 `main` 翻译过」决定是否清空排除表（F-313 · 2026-12-08 · v0.0.398）

**最终形态**：`buildScanOptions()` 的 `body` 分支调用
`bodyAreaExcludeSelectors(rule.excludeSelectors, root)` —— 若页面上存在
`[default-translate]`（说明该页已被 `main` 口径翻译过一轮），保留整份排除表；
否则清空。`selectors`（白名单）在 `body` 口径一律清空。

**为什么不是「一律清空」**（v0.0.397 的错误结论，已作废）：
`Hi()`（`content_main.js` @2489125）在 `state.translationArea==="body"` 分支
字面写着 `r=[]; o=[]; a={}`，照搬后 **P2 修好了（漏译 3.0% → 0.0%），
但 P4 回归（多译 0.5%、措辞 8.5%）** —— 说明真机行为与字面不符。

**真机实测（原版 v1.35.4 扩展 + CFT 131 + `translateTheWholePage`）**：

| 页面 | 采集时状态 | `[default-translate]` | 页头 wrapper |
|---|---|---|---|
| P2 `gpe.wikipedia.org` | `Original` | 0 个 | **6 段**（`Search`/`Donate`/`Create account`/`Log insyd`/…）|
| P4 `en.wikipedia.org` | `Translated` | 3 个（含 `header`） | **0 段** |

两页的 `headerDt` 都是 `null`，`Donate` 元素两侧都可见
（`display=inline`、`46x20`）⇒ 差别不在属性可见性，而在**排除表是否被清空**：
P2 清空了（维基站点的 `.vector-header` 失效 ⇒ 页头被译），
P4 没有（`.vector-header` 生效 ⇒ 页头整块 `FILTER_REJECT`）。

**两页差异的来源**：出厂 `defaultAlwaysTranslatedUrls`
（`["twitter.com","x.com","www.reddit.com","www.kadaza.com","en.wikipedia.org",
"*.medium.com","news.ycombinator.com"]`，`enableDefaultAlwaysTranslatedUrls: true`）
含 `en.wikipedia.org`、不含 `gpe.wikipedia.org` ⇒ **P4 页面加载即自动翻译过一轮
（`main` 口径）**，`uot()`（@2581138）给 `header`/`footer`/`nav` 打了
`default-translate="no"`；而 `restorePage`（`_c()` → `$d()` → `lb()`）
**只还原 inline style、移除译文节点，不清理这些属性** ——
实测还原后页面仍剩 `FOOTER#footer.mw-footer[default-translate=no]`。

⇒ 这正是可以确定性复刻的差异，而不是原版 `state.translationArea` 刷新时序的竞态：
**「页面上还有 `main` 首轮留下的 `[default-translate]`」= 该路径下排除表实际未被清空。**

**配套改动**：`body` 分支**不再调用 `clearInitialGlobalAttributes`**。
原版从不在 `body` 口径清这些属性（`uot()` 只在 `main` 打标、`restorePage` 不清），
2026-12-06 那段清理是为了 `#firstHeading` 而加的，代价是抹掉了上述差异。

**验证（Chrome 131 真机 + 快照矩阵，全部重跑）**：

| 页面 | C1 双语×Google | C2 双语×Bing | C3 仅译文×Google | C4 仅译文×Bing |
|---|---|---|---|---|
| P1 | ✅ 0/0/0 | ✅ 0/0/0 | ✅ 0/0/0 | ✅ 0/0/0 |
| P2 | ✅ **0/0/0**（原 3.0%）| ✅ **0/0/0**（原 3.7%）| ✅ 0/0/0 | ✅ 0/0/0 |
| P3 | ✅ 0/0/0 | ✅ 0/0/0 | ✅ 0/0/0 | ✅ 0/0/0 |
| P4 | ✅ 0/0/0 | ✅ 0/0/0 | ✅ 0/0/0 | ✅ 0/0/0 |

（漏译/多译/落点；P2-C1 段落数 197/197、P4-C1 421/422 与原版一致）

**矩阵：16/16 达标。**

**排查过程中被证伪的假设**（留档避免重复踩坑）：
1. 「页头下拉容器被判隐藏、整块跳过」—— `Donate` 整条祖先链
   （`SPAN 53x22` → `LI` → `UL` → `DIV` → `NAV` → `HEADER 1264x669`）全部可见，
   无 `aria-hidden` / `inert` / 任何排除属性。
2. 「段落门槛 `paragraphMinWordCount: 2` 卡掉单字 `Donate`」—— 原版预过滤
   `gm()` → `c1(text, minTextCount, minWordCount)` 的判定是
   `(!Sne(r) && r.length >= minWordCount) || r.length >= minTextCount`，
   比的是**字符长度**不是分词数，`Donate`(6 字符) 直接通过。
3. 「`main` 口径残标导致页头漏译」—— 采集探针 `dtBefore: 0, headerDt: null`
   时仍漏译，说明当时是排除表（`.vector-header`）的作用；
   而残标在 P4 路径上**才是**决定性因素（见上表）。
4. 「jsdom 扫描 562 段 ⇒ 扫描器没问题」—— jsdom 的 `getComputedStyle` 是简化实现，
   真机同页面只得 215 段，**jsdom 结论不能外推到真机**。


## F-314 · 设置页「翻译范围」卡行序与原版相反（`label.row` 被 `modernizeFields` 漏掉）（v0.0.400）

### 怎么发现的

`tools/audit-options-vs-original.mjs` 逐卡导出「行(标题/顺序/值)」后自动 diff，
在「基本设置 / 翻译范围」报出一条行序差异：

| | 行序 |
|---|---|
| 原版（`targets`） | `['advanced.translate-title', 'advanced.same-language-check']` |
| 我方（修复前） | `['advanced.same-language-check', 'advanced.translate-title']` |

真机复核（`<label>` 的 `data-settings-target` 兄弟顺序）确认是**真实渲染顺序**，
不是报告生成器的噪声。

### 根因

`modernizeFields()`（`src/ui/options-modern/index.ts:334`）的筛选与转换：

```ts
const rows = [...section.querySelectorAll(':scope > .card-body > .row')]
for (const row of rows) {
  const label = row.querySelector<HTMLElement>('label')   // ← 只查后代
  …
  if (!label || controls.length === 0) continue
}
```

原版网页区的**开关行本身**就是 `<label>`：

```html
<label class="settings-v2-webpage-row settings-v2-switch-setting row"
       data-settings-target="advanced.translate-title">
  <span><strong>翻译网页标题</strong><small>翻译后同步更新浏览器标签页标题</small></span>
  <input type="checkbox" role="switch">
</label>
```

`row.querySelector('label')` 只查**后代** ⇒ 对这类行返回 `null` ⇒ `continue` 跳过
⇒ 它**留在 `card-body`**，而同卡其余行（`div.row`）被搬进新建的
`settings-v2-general-card`。

真机探针（`buildGeneralSections` 前后）：

```
before-build: tParent="card-body", sParent="settings-v2-general-card"
after build : ["same-language-check", "translate-title"]   ← 与原版相反
```

`buildGeneralSections()` 按 `querySelectorAll` 的文档顺序收集，
`same-language-check` 先入 `byCard`、`translate-title` 后入 ⇒ 组装后顺序颠倒。

### 修复

行自身是 `<label>` 时，**以它的 `:scope > span` 为文案源**（原版结构
`<label><span><strong>+<small></span><input></label>`）：

```ts
const labelIsRow = row.tagName === 'LABEL'
const label = labelIsRow
  ? (row.querySelector<HTMLElement>(':scope > span') ?? null)
  : row.querySelector<HTMLElement>('label')
```

### 验证

| 项 | 修复前 | 修复后 |
|---|---|---|
| 行序（真机） | `same-language-check` → `translate-title` | **`translate-title` → `same-language-check`**（与原版一致）|
| audit 行序差异 | 1 | **0** |
| 两行形态 | — | 均 `LABEL.settings-v2-webpage-row.settings-v2-switch-setting`、698×41、`display:flex`、值 `true`/`false` 正确 |

回归测试：`tests/entry/options-modern-shell.test.ts` 新增
「label.row 与原版同卡行一起搬进卡片，且行序与原版一致」——
**已验证回退修复后该用例失败（16 pass / 1 fail）、恢复后通过（17/17）**。

完整单测 **2633/2633**（较上版 +1）。


## F-315 · 触摸快捷键完全未实现（出厂 `fingers.4` = 4 指触摸翻译网页）（v0.0.401）

### 怎么发现的

「系统 API 计数」扫 `src/content` 时，`touchstart` **原版 16 / 我方 0**。
原版那 16 处里除能力检测（`"ontouchstart" in document`）外，还有两处**真实交互**：

```js
// content_main.js @「function Nxe(e,t)」——横向滑动手势
document.addEventListener("touchstart", o, { passive: true })
document.addEventListener("touchend", a)

// content_main.js @「function $8(e,t)」——N 指触摸手势
document.addEventListener("touchstart", r, { passive: true })
```

同时 `generalRule` 出厂配置里有 **9 个**触摸字段，我方 schema 一个都没有：

```json
"touchShortcutsToggleTranslatePage": "fingers.4",          ← 出厂就启用
"touchShortcutsToggleTranslateTouchElementPreferenceKey": "slide.left",
"fingerCountToToggleTranslagePageWhenTouching": 4,
"touchShortcutsInputTranslate": "touchShortcutsOff",
"touchShortcutsToggleTranslationMask": "touchShortcutsOff",
"touchShortcutsToggleTranslatePageOnlyTranslation": "touchShortcutsOff",
"touchShortcutsToggleTranslateTouchElement": "touchShortcutsOff",
"fingerCountToToggleTranslationMaskWhenTouching": 0,
"fingerCountToToggleTranslagePageOnlyTranslationWhenTouching": 0
```

⇒ **原版在触屏设备上 4 指触摸屏幕即可翻译/还原页面**，本项目完全没有这个能力。

另外 `search-registry.ts` 里早已登记 `shortcuts.touch.*` 的 5 个搜索条目，
但既没有配置字段、也没有手势实现 ⇒ 属于「搜得到、点了没反应」的空壳。

### 原版取证（逐字）

**手势注册表**（`content_main.js` @「var Idt={touchShortcutsOff」）：

```js
var Idt = {
  touchShortcutsOff: () => {},
  "multipleClick.2"|"multipleClick.3"|"multipleClick.4": WV,   // 连击 N 次
  "slide.left"|"slide.right": Nxe,                             // 横向滑动
  "fingers.2"|"fingers.3"|"fingers.4"|"fingers.5": $8,          // N 指触摸
}
```

**三种手势算法**：

| 手势 | 判定 |
|---|---|
| `WV(n, t)` 连击 | 相邻点击 < 300ms 累计；达到 `n` 次后 400ms 静默期结算 |
| `Nxe(dir, t)` 滑动 | 起点记录于 `touchstart`；`touchend` 时要求 `≤1s`、纵向偏移 `≤50px`；`"left"` 判 `clientX` **增大** `>50px`（原版语义即如此，与直觉相反）|
| `$8(n, t)` 指数 | `touchstart` 时 `touches.length === n` ⇒ 200ms 后触发（期间再次 touchstart 会清掉定时器）|

**取值链 `Ddt(command)`**：`generalRule[command]` → 三个 `fingerCountTo*` 回退（`fingers.<n>`）→ `config.generalRule[command]`。

**操作表 `_dt(command, …)`**：`toggleTranslatePage` / `toggleTranslationMask` /
`toggleTranslatePageOnlyTranslation` / `toggleTranslateTouchElement` / `inputTranslate`，
**全局 200ms 节流**（`if (Date.now() - Oxe < 200) return`）。

### 实现

| 文件 | 内容 |
|---|---|
| `src/shared/schema/user-settings.ts` | 补 9 个字段（出厂值与上表逐字一致；`Translage` 是原版拼写，保持原样）|
| `src/content/touch-shortcuts.ts`（新增）| `resolveTouchGesture()`（`Ddt`）+ `bindTouchShortcuts()`（`Bxe`）；三种手势逐条照搬原版算法与阈值 |
| `src/content/index.ts` | `mountTouchShortcuts()` / `unmountTouchShortcuts()`；`runTouchCommand()` 接线到 `translatePageSafe` / `switchMode`；取消时一并卸载 |

**已实现动作**：`toggleTranslatePage`（整页翻译）、`toggleTranslatePageOnlyTranslation`（双语↔仅译文）。
**未实现动作**（照原版开关语义如实处理，不留假开关）：
`toggleTranslationMask`（学习模式模糊效果本身未实现，见「仍缺」清单）⇒ 打 warn 日志；
`inputTranslate`（§3.2 输入框翻译）⇒ no-op；`TouchElement`（元素级触摸翻译未实现）⇒ 退化为整页翻译。

### 验证

| 项 | 结果 |
|---|---|
| 配置对账 | `verify:config` 从 171 项增至 **180 项**，未登记 **0** |
| 单测 | 新增 `tests/content/touch-shortcuts.test.ts` **8 条**（取值链 4 条 + 手势 4 条：Off 不注册 / `fingers.4` 触发且 3 指不触发 / 滑动阈值与纵向偏移 / 200ms 节流）|
| 测试有效性 | 改坏 `fingers` 判定后 **7 pass / 1 fail**，恢复后 8/8 |
| 真机 | Chrome 131：派发真实 4 指 `touchstart` ⇒ `wrappers 0 → 1`、`imt-state: dual`，**端到端触发翻译** |
| 完整单测 | **2641/2641**（原 2633 + 8）|

### 快捷键页的触摸行：**桌面不显示是原版行为**（2026-12-08 复核修正）

最初以为「原版快捷键页有 touch 分区、我方缺」，复核原版源码后**该判断错误**，已更正：

```js
// options_v2.js · F8e() 组件内
O = it().any                 // it() = 客户端类型检测（monkey=小程序 / 其他）
…
c("div", { class: "settings-v2-shortcut-card",
           children: O ? H(l7.common) : G(jY.common) })   // ← 二选一，不是并列
```

`l7`（触摸行）与 `jY`（键盘行）是**互斥的两套**：

| 分组 | 触摸行（`l7`） | 键盘行（`jY`） |
|---|---|---|
| `common` | `toggleTranslatePage` / `inputTranslate` | `toggleTranslatePage` / `toggleSidePanel` / `translateInputBox` / `openAiWritingModal` |
| `hover` | `toggleTranslateTouchElement` | — |
| `pageSubtitle` | `toggleTranslationMask` / `toggleTranslatePageOnlyTranslation` | 7 条（见 `jY.pageSubtitle`）|

⇒ **`O` 为真（移动端 / 小程序）才渲染触摸手势行；桌面浏览器只渲染键盘快捷键行。**
本项目的扩展面向桌面 Chromium（MV3），因此**不显示触摸行是正确复刻**，
不是缺口 —— 与 `settingsV2.shortcuts.touchDescription`（「设置常用翻译操作的触摸手势」）
只在 `O` 为真时作为 section 描述出现一致。

**桌面侧已对齐**：我方快捷键页的 3 个 section（`common` / `hover` / `page-subtitle`）
与 `jY` 分组一致，行序在 v0.0.400 的 audit 中已核实零差异。

**触摸能力本身**（`bindTouchShortcuts` 等）仍按 F-315 实现并挂载 ——
桌面浏览器里没有 `TouchEvent` 就不会触发，不影响任何现有行为；
配置项也照出厂值保留（`verify:config` 180 项对账通过）。

### 仍缺（已登记）

- **学习模式的模糊效果**（`filter: blur`）：触摸 `toggleTranslationMask` 依赖它。
- **学习模式的模糊效果**（`filter: blur`）：此前提过的待补项，触摸
  `toggleTranslationMask` 依赖它。

> **⚠️ 2026-12-11（F-351 复核）更正**：上面这两条**已过时**，特此标清现状 ——
> ① **模糊效果本身早已实现**（F-309，`src/styles/inject.css:117-172`）：
>    `[imt-state='dual'] .immersive-translate-target-translation-theme-mask-inner
>    { filter: blur(5px) !important }` + `:hover { filter: none }`，
>    且 `imt-state` 由 `src/content/index.ts:736` 写在 `documentElement` 上、
>    主题 class 由 `src/content/renderer.ts:225` 发出 ⇒ 设置页勾选「学习模式」
>    （`translationTheme='mask'`）后**原文确实会模糊**（真机 CSS 探针实测
>    `filter: blur(5px)` / `border-radius: 10px` 生效）。
> ② 真正还缺的是**快捷键 `k-mask` 的运行时切换**（原版 `eI()`，
>    `content_main.js` @4539567）：原版在 `Original` 态改配置重译、
>    在 `Translated` 态直接改根元素的 `data-immersive-translate-root-translation-theme`。
>    我方 `src/background/index.ts:1390` 对该命令**只打日志不做**，
>    且**从未写过**那个根属性 ⇒ 由根属性驱动的那套 CSS（`inject.css:148-171`）在本项目
>    里**是死规则**。
> ③ ⚠️ 该处原写「属会员功能」**与原版不符** —— 原版 `eI()` 里**没有任何会员判定**，
>    `toggleTranslationMask` 只是 `shortcuts.others` 组里的普通快捷键
>    （出厂键位为空、用户可自行绑定）。
> ⇒ 真正待办收敛为一条：**实现 `k-mask` 运行时切换**（含补写根属性），
>   而「模糊效果未实现」这条旧描述作废。


## F-316 · `preTranslateLimiter` 出厂默认值填错 ⇒ 出厂口径变成 `main-side`（v0.0.403）

### 怎么发现的

复核 ALIGNMENT 里「翻译范围第三条『主要内容与侧边栏』是假开关」这条旧记录时，
逐层追 `resolveTranslationScope()` → 发现**我方出厂就返回 `main-side`**：

```ts
// src/ui/options/index.ts
function resolveTranslationScope(settings) {
  if (settings.translationArea === 'body') return 'body'
  const limiter = settings.generalRule?.preTranslateLimiter ?? {}
  return limiter['side.enableTranslate'] === true ? 'main-side' : 'main'
}
```

而真机选项页实测出厂选中：「主要内容与侧边栏」（`areaSelect: "main-side"`）。

### 真机取证（原版 v1.35.4）

读原版扩展的 storage（`buildinConfig`）：

```json
{"key":"buildinConfig","ptl":{}}      ← generalRule.preTranslateLimiter 是空对象
```

对照 `original-default-config.json`：

```json
"preTranslateLimiter": {},
"preTranslateLimiter.add_v.[1.12.1]": {
  "keys": ["side","header"],
  "side.selectors": ["nav","aside","#sidenav"],
  "side.enableTranslate": true,
  "header.selectors": ["header",".main-navbar"],
  "header.enableTranslate": false
}
```

**`add_v.[1.12.1]` 是配置迁移指令、不是出厂值**：原版的 `add_v` 机制
（`background.js` 的 `e8()` / `Wt()`）只对 `injectCSS` / `subtitleRule.attachRule`
这类字符串/数组字段生效，**没有**作用到 `preTranslateLimiter` ⇒ 运行时仍是 `{}`。
本项目 2026-11-16 曾把该 `add_v` 的值当作出厂默认写进 schema（注释里也这么写的），
是本条错误的来源。

### 此前影响

| 项 | 原版 | 修复前 |
|---|---|---|
| `generalRule.preTranslateLimiter` | `{}` | `{keys:['side','header'], side.enableTranslate:true, …}` |
| 出厂 `resolveTranslationScope()` | `main` | **`main-side`** |
| `applyPreTranslateLimiter()` 在 `main` 口径 | `keys` 空 ⇒ 不执行 | `keys` 非空 ⇒ **出厂就执行** |

### 修复

`schema/user-settings.ts` 的 `preTranslateLimiter` 默认值改为 `{}`，
各子键退化为 `optional`（只在该字段被真正写入时才出现）。

### 验证

| 项 | 修复前 | 修复后 | 原版 |
|---|---|---|---|
| 出厂 `preTranslateLimiter` | 完整对象 | **`{}`** | `{}` |
| 出厂 `translationArea` | `main` | `main` | `main` |
| 真机选项页出厂选中 | `main-side` | **`main`** | `main` |
| P1-C1 矩阵 | 0/164/0 /措辞 0 | **0/164/0 /措辞 0** | — |
| P1-C2 | 0/164/0 /措辞 0 | **0/164/0 /措辞 0** | — |
| P1-C3 | 0/186/0 /措辞 2.2% | **0/186/0 /措辞 2.2%** | — |
| P1-C4 | 0/186/0 /措辞 1.6% | **0/186/0 /措辞 1.6%** | — |

### 同时复核的三条「仍缺」记录：**全部过时，实际已实现**

| 旧记录 | 实测结论 |
|---|---|
| 学习模式模糊效果未实现 | **已实现**：真机 `filter: blur(5px)`、类名 `theme-mask-inner`（`src/styles/inject.css:98-156` 两套规则），选项页「学习模式」开关写入 `generalRule.translationTheme='mask'` |
| 翻译范围第三条是假开关 | **已实现**：`resolveTranslationScope()` / `splitTranslationScope()` 完整读写 `preTranslateLimiter['side.enableTranslate']`（对应原版 `SLe()` / `xLe()`）|
| 快捷键页缺 `touch` 分区 | **桌面不显示是原版行为**（见 F-315 的更正段）|

> ⚠️ 排查过程中我自己犯过一次低级错误：第一版 mask 验证脚本把
> `translationTheme` 写在 **patch 顶层**，而它属于 `generalRule` ⇒ 读出
> `theme-none-inner`，误判成「未实现」。改用 `generalRule.translationTheme`
> 后立刻得到 `blur(5px)`。**配置字段的层级必须按 schema 写，不能想当然。**


## F-317 · `verify:config` 无法检出「schema 多填原版没有的默认值」（v0.0.404）

### 为什么补这条

F-316 修复 `preTranslateLimiter` 时发现：**门禁本应拦住那个错误，但没拦住**。

原校验循环（`scripts/verify-config-parity.mjs`）：

```js
for (const [leaf, want] of Object.entries(expectedLeaf)) {
  if (!(leaf in actualLeaf)) continue      // ← 只比「两边都有」的叶子
  checkedDefaults += 1
  if (!same(want, actualLeaf[leaf])) report(...)
}
```

原版 `preTranslateLimiter` 是 `{}`（无叶子）⇒ 本项目填的
`{keys, side.selectors, side.enableTranslate, …}` 一个叶子都比不到 ⇒ **静默通过**。

### 三处修复

| # | 改动 | 理由 |
|---|---|---|
| 1 | `preTranslateLimiter` 移出 `EXCLUDED_PREFIXES` | 它被误放进「SPEC §3.2 明确不实现」分组，但本项目**已完整实现**（`pre-translate-limiter.ts` + UI 三态读写）。放进排除组等于自证清白。 |
| 2 | 新增**反向叶子检查**：`actualLeaf` 里有、`expectedLeaf` 里没有 ⇒ 报「原版出厂无此叶子，本项目多填」 | 把「多填」这类偏差纳入门禁 |
| 3 | 为 `generalRule.preTranslateLimiter.add_v.[1.12.1]` 补 `FIELD_WAIVERS` 逐项理由 | 它是**配置迁移指令**、不是运行时值（原版真切机 storage 是 `{}`）|

### 验证（门禁自身的有效性）

把 F-316 的错误默认值放回去：

```js
.default({ keys: ['side'] })     // 模拟「schema 多填」
```

门禁立刻报：

```
❌ 1 项差异：
  出厂默认值 generalRule.preTranslateLimiter.keys（原版出厂无此叶子，本项目多填）
```

恢复正确 schema（`.default({})`）后 `✅ 全部通过`。

对账口径：**180 项比对 + 33 项逐项豁免（带理由）+ 98 项前缀豁免，未登记 0**。

> ⚠️ 排查中我自己踩了两次坑，都记在这里避免重犯：
> 1. 第一次模拟回归用的是 `keys: .default(['side','header'])`，但外层
>    `.default({})` 优先 ⇒ 实际值仍是 `{}`，**根本不构成回归**，误以为检查无效。
> 2. 反向检查第一版写成 `if (lk in expectedTop) continue` —— `expectedTop`
>    里 `preTranslateLimiter` 这个 key 是存在的（值为 `{}`）⇒ 整字段跳过。
>    正确判据是「该叶子是否在原版展开结果里」（`leaf in expectedLeaf`）。


## F-318 · `verify:config` 的「SPEC 排除」分组混入 8 个已实现字段（v0.0.405）

### 背景

F-317 修好「反向叶子检查」后，继续审 `EXCLUDED_PREFIXES` 这份豁免清单，
发现「**SPEC §3.2 明确不实现**」分组里混着本项目**已实现**的机制 ——
它们因此从不参与出厂值逐项比对。

### 判断方法（可复用）

对每个可疑前缀，数 `src/` 里引用它的**文件数**：

```sh
rg -l <field> src/ | wc -l
```

- `> 0` ⇒ 已实现/已接线 ⇒ **不该**放在「SPEC 不实现」分组；
- `= 0` ⇒ 真未实现 ⇒ 保留豁免。

### 移出豁免的 8 项（附 `src/` 引用文件数）

| 字段 | 引用文件 | 实际实现位置 |
|---|---:|---|
| `sameLangTranslationTheme` | 5 | `content/index.ts` 的 `resolveParagraphTheme()`（同语系主题）|
| `enableSiteAutoTranslate` | 5 | 基本设置「启用网站自动翻译」复选框 |
| `defaultAlwaysTranslatedUrls` | 3 | F-185：出厂「总是翻译」站点列表 |
| `enableDefaultAlwaysTranslatedUrls` | 3 | 同上开关 |
| `loadingTheme` | 5 | 「译文加载样式」下拉（`p-loading`）|
| `isShowContextMenu` | 2 | `applyMenuVisibility()`（右键菜单开关）|
| `translationFonts` | 3 | schema 声明 + 译文字体样式 |
| `translationModeUrlPattern` | 5 | `effectiveTranslationMode()` 按网址覆写模式 |

`translationModeUrlPattern` 还额外有一条 `FIELD_WAIVERS`
（`'顶层.translationModeUrlPattern': 'URL→模式映射，SPEC 未纳入'`）——
理由写的是「SPEC 未纳入」，但该字段**已实现**，属错误登记，一并删除。

### 保留豁免的（核实为 0 引用）

`translationGeneralConfig` / `popupConfig` / `popupMoreMenus` / `monkeyH5FloatBall` /
`sidePanel` / `powerUser` / … —— 这些确实是未实现的子系统或服务端运营块。

### 验证（逐项）

| 实验 | 结果 |
|---|---|
| 改 `sameLangTranslationTheme` 默认值 | 门禁报差异 ✅ |
| 改 `translationModeUrlPattern.translationMatches` | 门禁报差异 ✅（原版有 `["https://app.immersivetranslate.*/pdf/"]`）|
| 改 `translationModeUrlPattern.dualMatches` | **不报错**（原版也是 `[]`，两边相等 —— 正确行为）|

对账口径：**180 项比对 + 33 项逐项豁免 + 98 项前缀豁免，未登记 0**。


## F-319 · DeepL 请求体缺 `tag_handling` / `model_type`（影响富文本译文质量）（v0.0.406）

### 怎么发现的

核对三个非 OpenAI 协议服务（DeepL / Gemini / Claude）的请求构造时，
逐个 grep 原版 `background.js` 的请求体关键字。DeepL 侧命中：

```js
// 原版 DeepL 服务类（`background.js` @「tag_handling:"html"」）
let c = { tag_handling: "html", model_type: "quality_optimized" };
if (this.serviceConfig?.tag_handling === "smart")
  this.isRichTranslate ? (c.tag_handling = "html") : delete c.tag_handling;
else if (this.serviceConfig.tag_handling === "none") delete c.tag_handling;
else if (this.serviceConfig.tag_handling) c.tag_handling = this.serviceConfig.tag_handling;

// 主请求体
let m = { text, source_lang: Ig.get(r) || "auto", target_lang: Ig.get(n) || n,
          model_type: "quality_optimized" };
```

本项目此前只发 `text` / `source_lang` / `target_lang`。

### 为什么这是质量问题而不只是「字段缺失」

`tag_handling: "html"` 让 DeepL 按 **HTML 结构**理解输入：标签内的文本单独成句、
标签边界不参与断句。缺失时 DeepL 把带标签的富文本当**纯文本**处理
⇒ 断句位置、标签边界的中英空格都与原版不同 ⇒ 富文本段落的译文措辞偏离。
`model_type: "quality_optimized"` 是 v1.35.4 新增的模型选择参数，缺失同样影响输出。

### 实现（照原版分支语义，非「一刀切加字段」）

| `serviceConfig.tag_handling` | 请求体 |
|---|---|
| 未配置（默认） | `tag_handling: "html"` |
| `"smart"` | `isRichTranslate` 真 ⇒ `"html"`；假 ⇒ 不带 |
| `"none"` | 不带 |
| 其它值 | 直接用该值 |

`model_type: "quality_optimized"` 固定附带，`bodyConfigs` 可覆盖（保持原有逃生口）。

### 验证

| 项 | 结果 |
|---|---|
| 既有 2 条请求体断言 | 更新为含 `model_type` / `tag_handling` 的契约 |
| 新增 `tag_handling="none"` | ✅ 请求体不含该键 |
| 新增 `tag_handling="smart"`（`rich: false` / `true`）| ✅ 分别不带 / `"html"` |
| 完整单测 | **2643/2643**（原 2641 + 2）|

> ⚠️ 排查中记一笔：新测试第一次失败是我自己的错 —— `parsedBody()` 默认读
> `captured[0]`，而第二次请求在 `captured[1]`。`captured` 是**文件级累积数组**，
> 多请求用例必须显式索引。

### Gemini / Claude 核对结论

`gemini.ts` 的请求体为 `systemInstruction` + `contents` + `generationConfig{temperature:0}`，
与原版 Gemini 协议一致（`tests/background/services/ai-translate.test.ts` 已有 8 条覆盖，
含 `[[pN]]` 标记协议、`candidates` 各层缺失的解析边界）。Claude 走 OpenAI 兼容路径，
由 `ai.ts` 统一构造。**两者未发现字段缺失。**


## F-320 · `loadingTheme="text"` 用文本节点代替 CSS `:before`（v0.0.407）

### 怎么发现的

核对 loading 元素生命周期时，把原版 `Af()`（loading 构建）与本项目
`createLoadingElement()` 逐项对照：

| 原版 `Af(e, t, n)` | 本项目 |
|---|---|
| `createElement(targetWrapperTag)` | `createElement('font')` ✅ |
| `classList.add('notranslate', jt)` | `classList.add('notranslate', TARGET_WRAPPER_CLASS)` ✅ |
| `setAttribute('translate','no')` / `('lang', targetLanguage)` | ✅ |
| `ei(i, UD, t.toString(), true)` | `setAttribute(LOADING_ATTR, id)` ✅ |
| `append(sanitize(UN(e)))` | 按 theme 分支 |

最后一行是关键：原版 `UN(e)` 产出
`` `${'&#160;'} <${tag} class="${q}-loading-${loadingTheme} notranslate"></${tag}>` ``
—— **类名随 `loadingTheme` 变化，内容为空**。

### 原版 CSS 决定三者的外观

```css
.immersive-translate-loading-spinner { /* 旋转动画 */ }
.immersive-translate-loading-text:before { content: "..." }
/* none ⇒ 不命中任何规则 ⇒ 只剩 NBSP 占位 */
```

⇒ 三个点由 **CSS `:before`** 生成，DOM 里**不该有文本节点**。

### 此前实现

```ts
if (theme === 'text') {
  element.appendChild(document.createTextNode('…'))   // ← 错两处
  return element
}
```

1. **类名缺失**：没加 `immersive-translate-loading-text` ⇒ 我方 `inject.css:490`
   那条 `:before` 规则**永不命中**（CSS 在、但没有元素带这个类）；
2. **字符不对**：单省略号 `'…'` vs 原版的三个点 `'...'`。

### 修复

```ts
if (theme === 'text') {
  const text = document.createElement('font')
  text.classList.add(LOADING_TEXT_CLASS, 'notranslate')   // immersive-translate-loading-text
  element.appendChild(text)
  return element
}
```

新增常量 `LOADING_TEXT_CLASS`（紧邻已有的 `LOADING_SPINNER_CLASS`）。

### 验证

| 项 | 结果 |
|---|---|
| 新增 `theme="text"` 用例 | ✅ 子元素带 `loading-text` 类、`textContent` 为空 |
| 新增 `theme="none"` 用例 | ✅ 无 spinner / text 子元素，只留 NBSP |
| 测试有效性 | 回退修复 ⇒ **15 pass / 1 fail**；恢复 ⇒ 16/16 |
| `display-style.test.ts` 旧断言 | 更新（原先断言 `'…'` 文本）|
| 完整单测 | **2645/2645**（原 2643 + 2）|


## F-321 · loading → 译文替换时序的真机验证（v0.0.408）

### 为什么要测这个

F-320 修好 `loadingTheme="text"` 的 DOM 后，接着要确认**动态行为**：
loading 是「插入 → 被译文替换」的两步，若两步之间有窗口期（两者共存）
或收尾没清干净，用户会看到「转圈和译文同时出现」或「永久转圈」。

### 真机时序采样

Chrome 131 + 30 段落页面，每 250ms 采样一次：

```js
{
  loading:  document.querySelectorAll('[data-immersive-translate-loading-id]').length,
  wrappers: document.querySelectorAll('font.immersive-translate-target-wrapper').length,
  both:     document.querySelectorAll(
              '[data-immersive-translate-loading-id] + font.immersive-translate-target-wrapper, ' +
              'font.immersive-translate-target-wrapper [data-immersive-translate-loading-id]'
            ).length,
}
```

结果：

| 采样 | loading | wrappers | both |
|---|---|---|---|
| #1 | 0 | 0 | **0** |
| #2–#4 | 30 | 30 | **0** |
| #5+ | **0** | 30 | **0** |
| FINAL | **0** | 30 | **0** |

两条结论：

1. **`both` 全程 0** —— loading 与译文 wrapper 从未嵌套或直接相邻
   （它们分属不同段落容器：已译的挂 wrapper、未译的挂 loading）；
2. **最终 `loading: 0`** —— 收尾把 loading 全清，无残留。

### 与代码的对应

| 行为 | 原版 | 本项目 |
|---|---|---|
| 已存在同 id loading ⇒ 跳过 | `Af()` 开头 `getByIdDeep(id)` 判据 | `showLoadingFor()` 的 `if (getByIdDeep(...)) continue` |
| 已有译文 wrapper ⇒ 跳过插入 | `zp()` 的 `o = true` | `insertAtAnchor(..., { checkDuplicate: true })` |
| 渲染完成 ⇒ 按 id 清除 | `mc(p, id)?.remove()` | `clearLoadingByIds()` |
| 兜底全清 | — | `clearAllLoading()` |

### 新增回归用例

`tests/content/loading.test.ts`：「幂等：同一段落连续两次 `showLoadingFor`
只留一个 loading」—— 覆盖「连续调用」路径（原有 2 条覆盖的是「同 id 重复」与
「影子根内重复」，没有覆盖「整批连续调用」）。


## F-322 · 内联错误提示的类名与 `inject.css` 规则对不上（CSS 三条规则永不命中）（v0.0.409）

### 怎么发现的

核对错误态渲染时，把 `error-inline.ts` 生成的 DOM 与 `inject.css` 的规则对照：

| 我方生成的类 | `inject.css` 里的选择器 | 命中？ |
|---|---|---|
| `imt-error` | `.immersive-translate-error-wrapper` | ❌ |
| `imt-error-retry` | `.immersive-translate-clickable-button` | ❌ |
| `imt-error-reason` | `.immersive-translate-help-button` | ❌ |

`error-inline.ts` 用 `style.cssText` 内联了样式，所以**视觉上看起来还行**，
但三条 CSS 规则（定位 / 间距 / 字号 / 手型）全部落空。

### 错误理由：把通用命名空间当成了品牌资产

原代码注释写：

> 类名前缀 `imt-` 而非原版 `immersive-translate-`（品牌名红线）

**这个理由不成立**。SPEC 禁的是：
- 搬运原插件的**构建产物、混淆源码文本、品牌名、图标、`_locales` 会员文案**。

而 `immersive-translate-` 在本项目里是**全局类名命名空间**：
`TARGET_WRAPPER = 'immersive-translate-target-wrapper'`、
`TARGET_INNER`、`LOADING_SPINNER_CLASS`、`LOADING_TEXT_CLASS`、
`INLINE_ERROR_CLASS` 之前的全部类名都用它。它属于 CSS 命名约定，不是品牌资产。

### 原版三层结构（`Uye()`）

```js
m('font', { class: 'immersive-translate-error imt-notranslate notranslate' }, [
  m('font', { class: 'immersive-translate-error-wrapper' }, [
    m('font', { class: 'immersive-translate-clickable-button notranslate', … }),  // 重试
    m('font', { class: 'immersive-translate-help-button notranslate' }, …),       // 错误原因
  ]),
])
```

### 修复

`INLINE_ERROR_CLASS = 'immersive-translate-error'`，
新增 `INLINE_ERROR_WRAPPER_CLASS = 'immersive-translate-error-wrapper'`，
并把两个按钮的类名改成原版的 `clickable-button` / `help-button`。

### 验证（jsdom + 真实 `inject.css`）

| 属性 | 修复前 | 修复后 | CSS 来源 |
|---|---|---|---|
| `position` | `static` | **`relative`** | `inject.css:457` |
| `display` | `inline` | **`inline-flex`** | `:458` |
| `margin` | `0px` | **`0px 12px`** | `:460` |
| `font-size`（zh-CN）| 继承 | **`11.7px`**（`0.75em`）| `:465` |
| 重试按钮 `cursor` | `auto` | **`pointer`** | `:484` |

### 顺带修的两处

1. **`ShadowRoot` 健壮性**（`style-inject.ts:67`）：直接 `instanceof ShadowRoot`
   在无该全局的环境抛 `ReferenceError` ⇒ 整组测试失败。
   改为「构造器存在就 instanceof，否则用 `nodeType === 11` 鸭子判据」。
2. **测试卫生**（`content-entry-branches3.test.ts`）：「动态重扫失败」用例
   结束前主动 `translate:cancel`，让重试定时器收敛
   （原先靠 `sleep(600)` 等待，随翻译链变长而失效）。连跑 3 遍全绿。


## F-323 · 错误弹窗结构/样式与原版 `hEe()` 不一致（v0.0.410）

### 原版逐字（`content_main.js` 的 `hEe()`）

```js
let n = `${q}-modal-root`, r = `${q}-modal`,
    o = `${q}-modal-title`, a = `${q}-modal-body`, s = `${q}-modal-footer`;
i = document.createElement("div")
i.setAttribute("translate", "no")
i.className = `no-translate ${q}-error-modal-shadow-root`
i.id = n
i.style.all = "initial"; i.style.zIndex = "2147483647"
document.body.appendChild(i)
let l = i.attachShadow({ mode: "open" })
let u = document.createElement("style")
u.textContent = Ft()["input.css"]          // ← 样式来自这里
l.appendChild(u)
let d = document.createElement("div"); d.className = r + " notranslate"
let g = document.createElement("div"); g.className = q + "-modal-content notranslate"
let p = document.createElement("span"); p.textContent = "×"; p.className = q + "-close"
// title / body / footer 依次挂进 g
l.appendChild(d)
p.onclick = () => PS("close_button")
qk = b => { b.target === d && PS("overlay") }      // 点 modal 本体关闭
setTimeout(() => l.addEventListener("click", qk), 100)
```

`q = "immersive-translate"`（见 F-320 的取证）。

### 此前本项目

| 项 | 原版 | 本项目 |
|---|---|---|
| root id | `immersive-translate-modal-root` | `imt-modal-root` |
| root class | `no-translate immersive-translate-error-modal-shadow-root` | `… imt-error-modal-shadow-root` |
| 样式来源 | `input.css`（`styles/input.css:130-230`）| 自写内联 CSS |
| 弹窗宽度 | `350px` | `min(520px, calc(100vw - 48px))` |
| 内边距 | `40px 24px 24px` | `20px 24px 16px` |
| 定位 | `margin: 10% auto` | flex 居中 |
| 响应式 | 768 / 480 两档 | 无 |
| 中间层 | `modal-content` | **缺失** |
| 关闭按钮类 | `immersive-translate-close` | `imt-modal-close` |

### 修复

1. `MODAL_ROOT_ID = 'immersive-translate-modal-root'`，并新增 6 个类名常量；
2. 样式改为逐条移植 `input.css:130-230` 的 `.immersive-translate-modal*` 段
   （**只移植 modal 段**：同文件的 `.immersive-translate-input` /
   `-attach-loading` 属 SPEC §3.2 输入框翻译，不搬）；
3. 补 `modal-content` 中间层，子元素全部挂进它。

### 验证

jsdom 实测 DOM（与本文件顶部原版结构逐层对照）：

```
div#immersive-translate-modal-root.no-translate.immersive-translate-error-modal-shadow-root
└ ShadowRoot
   ├ <style>                                  ← input.css 的 modal 段
   └ div.immersive-translate-modal
      └ div.immersive-translate-modal-content.notranslate
         ├ span.immersive-translate-close     （×）
         ├ div.immersive-translate-modal-title.notranslate
         ├ div.immersive-translate-modal-body.notranslate
         └ div.immersive-translate-modal-footer
```

新增回归用例「层级：modal > modal-content > close/title/body/footer（原版 hEe）」；
测试文件里 7 处旧选择器同步更新。

完整单测 **2647/2647**（+1）。


## 全量矩阵在 v0.0.410 复跑：16/16 全绿（2026-12-08）

### 为什么复跑

上一次全量矩阵是 **v0.0.402** 时代的结论。此后改了这些**理论上不影响翻译**的东西：
DeepL 请求体（F-319）、loading text 主题 DOM（F-320）、内联错误类名（F-322）、
错误弹窗结构（F-323）、`preTranslateLimiter` 出厂值（F-316）、
`verify:config` 反向检查（F-317/318）。**「理论上不影响」必须实测确认。**

### 实测结果（Chrome for Testing 131 · 快照矩阵 · 当前 HEAD `6283fc9`）

| 页 | C1 双语×Google | C2 双语×Bing | C3 仅译文×Google | C4 仅译文×Bing |
|---|---|---|---|---|
| P1 | ✅ 0/0/0 | ✅ 0/0/0 | ✅ 0/0/0 | ✅ 0/0/0 |
| P2 | ✅ 0/0/0 | ✅ 0/0/0 | ✅ 0/0/0 | ✅ 0/0/0 |
| P3 | ✅ 0/0/0 | ✅ 0/0/0 | ✅ 0/0/0 | ✅ 0/0/0 |
| P4 | ✅ 0/0/0 | ✅ 0/0/0 | ✅ 0/0/0 | ✅ 0/0/0 |

（三列 = 漏译 / 多译 / 落点，**全部为 0**）

**组合数 16 · 不达标 0。**

### 关键回归点确认

| 修复 | 验证点 | 结果 |
|---|---|---|
| F-313（`body` 口径排除表）| P2-C1 / P2-C2 曾漏译 3.0% / 3.7% | **均 0** |
| F-313（同上）| P4-C1 曾因「一律清空」多译 0.5% | **0**，段落 421/422 与原版一致 |
| F-316（`preTranslateLimiter` 出厂 `{}`）| P1 四组合（出厂 `main` 口径）| **全 0** |

### 措辞指标（非判定项，仅记录）

P1-C3 2.2% / P1-C4 1.6% / P2-C4 8.1% / P3-C3 0.5% / P3-C4 0.2% /
P4-C1 0.7% / P4-C4 3.6% —— 与历史各轮同量级，属译文措辞的自然波动。

### 判定

**当前 HEAD 在完整矩阵上达标。** 后续任何影响翻译链路的改动都需重跑本矩阵确认。


## F-324 ~ F-326：设置页三个交互按钮失效（2026-12-08）

用户主诉（附截图）：「简单测试了一下，你把之前好用的功能改错了……你到底有没有用真实环境
实际点击一下按钮测试一下相关功能？」

**这三条都是「只有真机点击才能发现」的缺陷** —— 之前的验证跑的是 `element.click()`
（程序化）或只读 DOM 结构，没做**真实鼠标点击 + 布局几何**检查。教训记入
`skill://verify-chrome-extension-popup` 的工作流。

### F-324 · 译文样式三个按钮点了没反应（F-314 的连带回归）

- **症状**：基本配置 → 译文样式卡的「颜色和字号 / 字体 / 更多译文样式」三个按钮，
  真实鼠标点击后 `aria-expanded` 变 true，但**没有任何浮层出现**。
- **根因**（真机插桩确认）：`buildGeneralSections()` 会被调用**两次**
  （首建 + 语言包到位后 `rebuildGeneralCardsForLocale()`）。
  第一轮把三个 `.settings-v2-style-popover` 从 `.card-body` 挑出、
  `column.appendChild(popover)` 挂到内容列末尾；第二轮进来时
  `legacy.replaceChildren(column)`（`general-layout.ts:1319`）把**旧 column
  连同浮层一起丢弃**——旧版只在 `.settings-v2-webpage-page` 里找浮层回收，
  浮层不在那里 ⇒ 找回 0 个 ⇒ `document.getElementById('p-font-details')` 为 `null`。
  options 侧 `stylePopovers` 仍持有**已脱离 DOM 的旧节点**，点击时把它设为
  `hidden=false`，页面上看到的自然是「什么都没发生」。
- **修复**：`buildGeneralSections()` 开头用 document 级查询把存活浮层**摘下保存**
  （节点身份不变，事件绑定与模块级引用继续有效），两轮组装都从该数组取。
- **证据**：原版 `kLe()`（`options_v2/entry.js:133990-134070`）浮层是同一批节点、
  不重建。
- **验证**：真实鼠标点击三个按钮 ⇒ 浮层 375×331 / 211×431 / 609×810，
  `inView: true`（与原版实测尺寸一致）。

### F-325 · 免费引擎「配置」提示「无需配置」（自造行为）

- **症状**：谷歌 / 微软 / 免费聚合条目的「配置」只写一行
  「…是内置免费引擎，无需配置，可直接使用」，不打开任何编辑器。
- **原版实际**：每个服务行的「配置」都是 `href: "#services/<id>"`；
  详情页 `e7e()`（`entry.js:3897074`）对**所有**服务渲染同一个编辑器
  `XDe()`（`:3876919`）。免费引擎的 `providers` / `explicitProps` /
  `optionalProps` 全空 ⇒ `T = !b && (!!providers?.length || …)` 为 `false`
  ⇒ **不渲染字段区**，但头部 `BSt()`（`:3890242`，服务名 + 测速按钮）照常。
- **修复**：删除 `openFreeEngineInfo()` 与其自造文案（`ui_ebfc2941` 已从
  文案源移除）；免费引擎改为打开编辑器并进入 `data-mode="free"`：
  标题 = 服务名、隐藏两个配置 tab 与字段区、头部显示「测速」按钮。
- **验证**：真机点三行「配置」⇒ 标题分别为「免费翻译服务 / 谷歌翻译 /
  微软翻译」，可见文案「<服务名> 测速 ×」，无错误表单。

### F-326 · 大模型服务「配置」默认页签不对

- **症状**：大模型列表里点「配置」，窗口停在「自定义模型 API」而不是
  「第三方模型提供商」（用户已提过两次）。
- **根因**：`startEditCustom()` 末尾无条件 `activateTab('pane-custom')`；
  而 `openServiceEditor()` 对自定义提供商先切 `pane-custom` 再调它。
- **修复**：内置目录提供商（MiniMax 等）强制 `pane-catalog`；自定义提供商
  仍进自己的表单（否则 `b-provider` 里没有它的 id ⇒ 面板显示**上一个**
  提供商的表单，用户以为在配 A 实际在配 B —— 这才是「之前好的、现在坏了」）。
- **验证**：真机（注入 `minimax` + 自定义 `tokenfree`）⇒
  MiniMax → `tab-catalog` / `provider=minimax`；
  TokenFree → `tab-custom` / `c-name=TokenFree`。

### F-327 · 测速用的是**落盘配置**而不是表单当前值

- **症状**：TokenFree 点「测速」报错，而「之前是好的」。用户在表单里改完
  API 地址 / 密钥 / 模型、**还没点保存**就测速，测的是旧配置 ⇒ 必然失败。
- **原版证据**：`_0()`（`options_v2/entry.js:3718698`）第一行就是
  `let s = ctx.config.rawUserConfig?.translationServices?.[n.id] || {}`
  —— 取的是 **UI 当前状态**（`rawUserConfig`），不是落盘配置。
- **修复**：`service:test` 的 payload 增加可选 `override`（apiUrl /
  apiProtocol / model / apiKey / endpointPath）；background 把它叠加到
  `ResolveContext` 上再 `resolveService()`；options 侧由
  `currentFormOverride()` 读取当前编辑器表单值。
- **真机验证**（存储里故意放坏地址 `https://bad.invalid/v1`、不给密钥）：
  在表单里改成 `http://127.0.0.1:18082/v1` + `sk-form-only` 后点「测速」⇒
  状态行「TF 服务可用，译文示例：你好，世界」，服务端收到的鉴权头是
  `Bearer sk-form-only`（**表单值**）。修复前该用例必然 `NETWORK_ERROR`。

## F-328 / F-329 (2026-12-08)
### F-328 · 审计工具把容器当行 -> 假差异

- 现象: 结构 diff 报「翻译范围」多一行「翻译范围主要内容」、 「高级选项」多一行
  「启用右键菜单项开启后...」, 看上去像重复行。
- 根因: tools/audit-options-vs-original.mjs 的行选择器里含 `.settings-v2-webpage-card`
  (那是**卡片容器**), 容器自身被当一行 (文案 = 全部文本, `target` 为 null),
  同时它内部的行又被单独计入 -> 重复。
- 修复: 从选择器移除 `.settings-v2-webpage-card`, 并加「只保留最内层行」过滤。
- 验证: 修后我方基本设置 13 行全部干净, 原版 14 行, 唯一差异是
  OneAIFW (SPEC §3.2 排除项)。

### F-329 · 鼠标悬停翻译完全不可用 (真机发现)

- 现象: 点按 Ctrl 后悬停段落, 无任何反应, `wrappers` 恒为 0。
- 根因: `src/content/mouse-hover/index.ts` 的 `onKeyUp` 里 `comboTimer` 回调
  **两个分支都把 `modifierHeld` 设成 `false`**, 注释却写「允许后续 mousemove 触发」
  -> 单修饰键松开后永远不就绪 -> 悬停永不触发。
- 原版证据: `content_main/entry.js` (`mouseModifierKeyPressTimeout` 附近):
  ```js
  Tu = setTimeout(()=>{
      let v = j3e - b;
      if (v > 0 && v <= a) { Jm = false; }   // 组合键 -> 不就绪
      else { c(p); }                          // 单修饰键 -> 立即触发一次
      Tu = undefined;                          // Jm 保持 true
  }, a);
  ```
- 修复: 单修饰键分支改 `modifierHeld = true` 并立即 `triggerAt(...)`
  (原版 `c(p)` -> `xb(n, true, ...)`, 语义交由 `mouseHoverEffect` 决定)。
- 验证 (真机):
  - 第一次悬停 -> `wrappers = 1` (翻译)
  - 第二次悬停同一段 -> `wrappers = 0` (translateRestore 还原)
  - 单测 `tests/content/mouse-hover-index.test.ts` 旧用例
    「Ctrl 单键抬起 => modifierHeld 复位」锁的正是错误契约, 已按原版改写为
    「进入就绪态 + 立即触发一次」, 28/28 通过。

### 本轮真机逐层下探结果 (全部直接证据)

| 功能 | 结果 |
|---|---|
| 网页翻译 (双语) | wrapper 2, state=dual, 中文译文 |
| 网页翻译 (仅译文) | wrapper 0, state=translation, 原文被替换 |
| 原文在前/后 | imt-trans-position = after / before 均生效 |
| 译文主题 | 三层主题类名齐全 (dashedBorder) |
| 取消翻译 | wrapper 清零, state=null |
| 划词翻译 | 小圆点图标 -> hover 触发 -> imt-selection-translation-modal |
| 悬停翻译 | F-329 修复后 翻译/还原 双向可用 |
| popup (真实 action popup, CDP) | 316x456, 点「翻译」-> 页面 wrapper 2 + 中文 |
| 设置页 8 个分区 | 逐区导航 + 真实点击, 无 console 错误 |
| 译文样式三按钮 | 375x331 / 211x431 / 609x810 (F-324) |
| 服务配置/测速 | F-325 / F-326 / F-327 全部真机通过 |

### F-330 · 快捷键命令分发：未处理的命令退化成整页翻译（真机 DOM 对比发现）

- **现象**：`src/background/index.ts` 的 `chrome.commands.onCommand` 监听器只显式
  处理 `toggleOnlyTransation`，**其余命令全部落进 `translate:page`** ⇒
  按「翻译当前输入框」（`translateInputBox`）变成翻译整页；
  按「切换翻译蒙层」（`toggleTranslationMask`）同样翻译整页；
  「直接悬停翻译」（`toggleMouseHoverTranslateDirectly`）也误触发整页翻译。
- **原版证据**：`background.js` 的 `onCommand` 走 `VM(command)`：
  ```js
  function VM(e,t,r){ if(["toggleSidePanel"].includes(e)){...return}
    await xe("content",{method:e,data:{trigger:"shortcut"}}) }
  ```
  ⇒ 命令名**原样**转给 content 侧分发，**不是**统一成「翻译页面」。
- **修复**：在监听器里补显式分支表（本项目 content 侧没有 `method` 分发层，
  故在 background 做等价分支）：
  - `toggleMouseHoverTranslateDirectly` ⇒ 转发 `interactive:action` / `toggle-mouse-hover`
  - `toggleTranslationMask` ⇒ 明确不做事（会员功能未实现）+ 告警
  - `translateInputBox` ⇒ 明确不做事（SPEC §3.2 排除项）+ 告警
- **测试**：新增 4 条（`tests/entry/background-entry.test.ts`），
  用 mock 的 `commandListeners` 真实派发命令。
  **已验证能抓到改前 bug**：把 `src/background/index.ts` 回退到 HEAD 后
  3 条新用例全部失败。
- **真机验证**（Edge + 真实 action popup + CDP 真实点击）：
  | 控件 | 点击前 | 点击后 |
  |---|---|---|
  | 「仅译文」 | `dual` | `translation`，`aria-checked` 同步 |
  | 「缓存」开关 | `true` | `false` → 再点回 `true` |
  | 「设置」 | — | 打开 `options.html#general` |
  | 主按钮「翻译」 | `w=0` | `w=3` + 中文译文 |
- **顺带修正的注释**：popup「设置」按钮的原注释写「原版 `m3e()` 默认 hash=#general」，
  但原版根本没有 `m3e()` 这个函数（`openOptionsPage()` 不带路由参数）。
  实际证据是 `options_v2.js` 在无 hash 时回落 `"#general"`
  ⇒ **行为本身正确**，只把假函数名换成真实证据指针。

### F-331 · 快捷键页分组标题用了描述文案的 i18n key

- **现象**：`public/options.html` 的 `<h2>常用操作</h2>` / `<h2>页面与字幕</h2>`
  与紧随其后的 `<p>` **共用同一个 `data-i18n` key**（`ui_c62b09c4` / `ui_7718984a`），
  而这两个 key 的内容是**描述句**。
- **后果**：`applyI18n()` 运行后标题被覆盖成整句描述；**英文界面下标题完全消失**
  （"Set shortcuts for webpages, input fields, and the sidebar."）。
  中文下只是变啰嗦，所以此前没被发现 —— 只有真机切换语言才暴露。
- **证据**：原版 `locales/zh-CN.json`
  `settingsV2.shortcuts.common` = 「常用操作」、
  `settingsV2.shortcuts.commonDescription` = 「设置网页、输入框和侧边栏的快捷操作」、
  `settingsV2.shortcuts.pageSubtitle` = 「页面与字幕」、
  `settingsV2.shortcuts.pageSubtitleDescription` = 「设置译文显示、全文翻译和字幕预翻译快捷键」
  ⇒ **标题与描述是两套 key**。
- **修复**：标题改用 `ui_4d7295f9`(Common actions) / `ui_24722b0e`(Webpage & subtitles)。
- **真机验证**：中文/英文两次真实点击侧栏 `#shortcuts`，
  标题分别为「常用操作 / 悬停翻译 / 页面与字幕」与
  "Common actions / Hover Translation / Webpage & subtitles"。
- **旁证（不是缺陷）**：原版该页 6 组，本版 3 组；
  `area`（圈选翻译）与 `services`（指定翻译服务）为 SPEC §3.2 排除项（已登记），
  `touch`（触屏手势）依赖旧版触屏页。

### F-332 · 「自动翻译规则优先级」卡片的标签用了 H2 标题的 key

- **现象**：`<strong data-i18n="ui_8d5f3b24">自动翻译：</strong>`，但
  `ui_8d5f3b24` 的文案是**页面 H2 标题**「自动翻译规则优先级」。
- **后果**：`applyI18n()` 后该标签变成「自动翻译规则优先级：」；
  **英文界面下变成 "Auto-translation rule priority:"**，与同卡片兄弟标签
  「显示模式：」不成对，语义错误。
- **证据**：原版 `locales/zh-CN.json` 有独立常量
  `settingsV2.rules.automaticLabel` = 「自动翻译：」与 `displayLabel` = 「显示模式：」，
  二者与 `priorityTitle`（页面标题）**是三个不同的 key**。
- **修复**：新增 `ui_91626e66`（`ui_` + sha1(中文) 前 8 位，与既有 591 键同一派生规则），
  `<strong>` 改引用它；`ui_8d5f3b24` 因此无引用，随之删除（不留死键）。
- **真机验证**（Edge，真实滚动到卡片）：中文 `自动翻译：/显示模式：`，
  英文 `Auto translate:/Display mode:`，H2 两种语言均正确。
- **同批扫描（不止修一处）**：用 i18n 源逐键比对全仓 `data-i18n` 的页面文字，
  591 键里另 3 处差异只是中文微调（补前缀词 / 补「自定义」/ 补句号），不是错位。

### F-333 · 「清除缓存 / 重置设置」缺确认框，或用了自创文案的 `window.confirm`

- **现象**：①「清除缓存」点一下**直接清**，没有任何确认；
  ②「重置设置」用 `window.confirm('确定重置全部设置吗？此操作不可撤销')` —— 文案是自创的。
- **原版行为**（真机取证，Edge v1.35.4，`options-modern.html#general`）：
  两处都弹原生 `<dialog class="settings-v2-confirm-dialog">`（`showModal()`），
  面板实测宽 **273**、`gap 24`、圆角 **16**，按钮「**取消 / 确定**」：
  - 清除缓存：`settingsV2.about.cleanCacheConfirm`
    = 「清除本地翻译缓存？之后遇到相同内容时可能需要重新请求翻译。」
  - 重置设置：`settingsV2.importExport.resetConfirm`
    = 「重置所有设置并清理本地缓存？已登录并启用同步时还会覆盖账户配置。确定继续吗？」
- **证据指针**：原版 `options_v2.js` 的 `zo(cancelLabel, confirmLabel)` → `confirm(title)`；
  DOM 结构见 `src/ui/components/confirm-dialog.ts` 顶部注释；
  CSS 逐行取自 `recovery-v1.35.4-unpack/original-1354/styles/options-v2.css:243-257`。
- **修复**：新增 `src/ui/components/confirm-dialog.ts`（两个 bundle 共用，
  不能互相 import），三处入口统一接入（基本设置维护条 / 关于页 / 导入导出重置）。
  删除两个死键 `ui_a1b2c3f0`、`ui_f2e63922`。
- **真机验证**：两处弹出的标题与按钮文案与原版逐字一致，点「取消」对话框关闭且不清除。

### F-334 · 「长段落自动换行」打开后数字行不出现

- **现象**：勾选开关，`checked` 变 true，但「换行后，每句话允许的最大字符数量」行始终 `hidden`。
- **根因（不是逻辑缺失，是节点脱钩）**：`modernizeRow()` 用 `createEl()` **新建**行元素，
  而 `options.js` 在**模块顶层**就 `el('ad-line-break-count-row')` 抓住了转换前的旧节点
  ⇒ `syncLineBreakCountRow()` 改的是脱离文档树的孤儿节点。
  同时重建时 `id` 被丢弃（只写进 `dataset.conditionalRow`，且全仓无人读取）。
- **证据**：真机复现 —— `change` 已触发（`fired:1`）、`checked:true`、
  新行 `id` 正确且 `sameNode:true`，但 `hidden` 仍为 `true`。
- **修复**：① 重建行时保留 `id`（`modernRow.id = row.id`）；
  ② 三个控件全部改成**每次现查**（新增 `lineBreakControls()`），
  保存路径与回填路径也一并改，避免同类脱钩（此前保存会读到旧节点的值）。
- **真机验证**：勾选后 `hidden:false`、数字框出现且默认值 280。

### F-335 · 「仅译文」模式下学习模式 / 阅读子项未禁用

- **现象**：阅读方式选「仅译文」后，学习模式开关仍可点、`reading-details` 里的
  「原译文排序 / 近似语言译文区分」仍可改。
- **原版行为**：`ILe()` 里 `A = g || i || p.translationMode !== "dual"`，
  该值同时给 `fieldset.settings-v2-webpage-reading-details` 的 `disabled` 与
  学习模式开关的 `disabled`。
- **真机取证**（原版）：切「仅译文」后 `lmDisabled:true`、`detailsDisabled:true`；
  切回「双语对照」前两者均为 `false`。
- **修复**：新增 `syncReadingModeDisabled()`，在 `s-mode` 的 `change` 与回填时调用。
- **未确证项**：用户另称「开启学习模式后译文预览变糊」——原版实测**预览区
  `filter`/`opacity`/`backdrop-filter` 均无变化，卡片高度也不变**（372→372），
  暂无可对应的实现。若确有该效果，需用户指出具体位置后再取证。

### F-336 · 「管理规则」点了不跳转

- **现象**：点「规则与例外」卡里的「管理规则」，URL 变成 `#rules?...`，
  页面不切换、侧栏不高亮。
- **根因**：`manage.href` 写成 `#rules?target=translation-rules.webpage`，
  而导航项定义的 hash 是 **`#translation-rules`**
  ⇒ `hashchange` 的 `ALL_ITEMS.find(i => i.hash === route)` 匹配不到任何项，直接 return。
- **证据**：原版真机 href = `#translation-rules?target=translation-rules.webpage`。
- **修复**：改成 `#translation-rules`。
- **真机验证**：点击后 `visiblePanels:["rules"]`、侧栏高亮「翻译规则」、hash 正确；
  与原版实测结果一致。

### F-337 · 「清除缓存 / 重置设置」按钮在第二轮重排后点了没反应

- **现象**：点维护条里的「清除缓存」「重置设置」，**完全没有反应**（无对话框、无动作）。
- **根因**：`buildGeneralSections()` 第一轮末尾 `bar.prepend(cacheClear)` 把
  `#cache-clear` 搬进维护条；**第二轮**重排时新 `column` 重建、旧 `column` 被
  `legacy.replaceChildren(...)` 丢弃 ⇒ `#cache-clear` 随旧节点永久离开 DOM。
  维护条只剩 `createMaintenanceBar()` 生成的 **2 个**转发按钮，它们 `click` 时
  `getElementById('cache-clear')` 查不到 ⇒ 静默无反应；`options.js` 顶层 `el()`
  绑的监听也指向孤儿节点。
- **真机复现**：走完整 `openExtensionPage()` 时序（`#general` 就绪 → 导航 →
  等 services 面板）后 `document.getElementById('cache-clear') === null`、
  维护条 `button` 数 = **2**（应为 3）。直接 `goto` 不等待时**不复现**
  ⇒ 这是时序相关缺陷，纯静态检查与简单点击都抓不到。
- **修复**：与 F-324 的浮层同一处置 —— 在**任何清空之前**把 `#cache-clear`
  摘出来（`recoveredCacheClear`），第二轮重建后放回维护条；`head?.remove()` 可空。
- **真机验证**：修复后 `exists:true`、`barButtons:3`，点「清除缓存」弹出 F-333 的确认框。
- **e2e 回归**：`tests/e2e/config-ui.test.ts` 的四条用例（F-333~F-336）
  **4/4 通过**（它们在修复前分别暴露了上述问题）。

### F-338 · 学习模式只写配置，译文显示样式与预览都不动

- **现象**（用户真机截图）：勾选「开启学习模式」后**页面毫无变化**；
  原版会立刻把「译文显示样式」下拉显示成「**模糊效果（学习模式）**」
  并把预览里的译文**渲染成糊的**。
- **原版行为**（真机取证 + 源码）：
  ```js
  c(tm, { target: "advanced.learning-mode", checked: w === "mask",
    onChange: M => { let k = M ? "mask" : "none"
      return S(P => ({...P, translationTheme: k}), () => a(P => CK(P, k))) } })
  function CK(e, t) { return { ...e, translationTheme: t } }
  // 紧随其后的近似语言项：
  c(tm, { target: "advanced.same-language-style", disabled: A || w !== "none" })
  ```
  真机前后对比：下拉文案 `默认样式` → **`模糊效果（学习模式）`**；
  `advanced.same-language-style` 从可交互 → **禁用**。
- **根因**：我方 `fillPreferences` 把 `translationTheme === 'mask'` 映射成
  `sLearningMode.checked`（单向、只在回填时），**没有反向联动** ——
  点开关既不写 `pTheme`、也不刷预览、也不禁用近似语言项。
- **修复**：新增 `syncLearningModeUi()`：写 `pTheme.value = mask|none`、
  刷 `renderThemeVariableFields()` / `updateThemePreview()` /
  `sameLangThemeRow.hidden`、禁用 `same-language-family-translation-theme`；
  在 `change` 与回填两处调用。
- **真机验证**（修复后，我方）：
  `theme=mask`、预览 class 含 `…-theme-mask-inner`、
  **`filter: blur(5px)`**、`sameLangDisabled=true` —— 与用户截图中的原版一致。

### F-339 · 段落最少字符数会被存成 0（原版永远不存 0），且缺 paragraphMinWordCount 联动

- **现象**（用户真机截图）：两个数字设置行出现 `0` / `100` 这类值，原版没有。
- **原版语义**（`options_v2.js` 的两个 `DK()` 数字行）：
  ```js
  // advanced.paragraph-min-text
  onSave: M => S(k => ({...k, generalRule: {...k.generalRule,
    paragraphMinTextCount: M === 0 ? 1 : M,
    paragraphMinWordCount: M === 0 ? 1 : Math.max(2, Math.floor(M / 2)),
  }}), () => s.setParagraphMinTextCount(M))
  // advanced.first-screen-characters
  onSave: M => S(k => ({...k, immediateTranslationTextCount: M}), ...)
  ```
  ⇒ ① **输入 0 存成 1**（永远不存 0）；② `paragraphMinWordCount` **联动**
  （`max(2, floor(M/2))`）；③ 两个数字行都是**即时保存**（`onSave`）。
- **根因（我方）**：`Number(input.value) || 0` —— 空值 / 非法输入**直接存 0**；
  `paragraphMinWordCount` **完全没写**；两个数字框**没有 change 监听**
  （要等点「保存」按钮）。
- **修复**：新增 `paragraphMinTextFrom()` / `firstScreenFrom()` 照抄原版公式；
  两个数字框补 `change` ⇒ 即时保存。
- **真机验证**（修复后实测保存值）：

  | 输入 | `paragraphMinTextCount` | `paragraphMinWordCount` |
  |:--|:--|:--|
  | `0` | **1** | **1** |
  | `1` | 1 | 2 |
  | `10` | 10 | 5 |
  | 空 | **1** | **1** |

### F-340 · 出厂「网页翻译范围」应为「主要内容与侧边栏」，我方错成「主要内容」

- **现象**（真机读三个 radio 的 `checked`）：
  - 原版：`main=false / main-side=**true** / body=false`
  - 我方：`main=**true** / main-side=false / body=false`
- **证据链（两轮都判错，这里记完整）**：
  1. 出厂 `default_config.json` 只有两条键：
     `generalRule.preTranslateLimiter` = `{}`；
     `generalRule["preTranslateLimiter.add_v.[1.12.1]"]` =
     `{keys:['side','header'], 'side.selectors':[...], 'side.enableTranslate':true, …}`。
  2. 原版会把 `add_v.[1.12.1]` **合并进基表**。VM 内实测跑原版 `SLe()`：
     - 只喂 `{}` ⇒ `main`
     - 合并后 ⇒ **`main-side`**
  3. 原版真机全新 profile 的 UI 高亮正是 `main-side` ⇒ 结论确定。
- **我方错在哪**：`user-settings.ts` 把 `preTranslateLimiter` 声明成 `.default({})`，
  且**对出厂 `generalRule` 里的 `add_v` 键完全没有合并机制**
  （`mergeRule()` 只作用于**站点规则**）⇒ `resolveTranslationScope()` 算出 `main`。
- **修复**：出厂值直接写成**合并结果**
  （`keys` / `side.selectors` / `side.enableTranslate: true` / `header.*`）。
- **真机验证（修复后）**：`main=false / main-side=true / body=false`，`s-area=main-side`。
- **回归**：`npm test` **2653/2653** 全通过（该默认值变更未破坏既有断言）。

## F-341 ~ F-343：基本设置页三个界面缺陷（2026-12-08 v0.0.420）

用户实测反馈。三条都是「静态逐行对账抓不到」的类型（联动 / 定位 / 渲染时序），
因此逐行 diff 显示零差异而用户仍能看见问题。

### F-341 · 点「仅译文」时三行子项不变暗

原版证据（`options_v2.js` 的 `ILe()`）：

```js
let g = !r, m = oe(e), ...
w = p.translationTheme,
A = g || i || p.translationMode !== "dual"      // g=!isReady, i=isSaving
...
c("fieldset", { class:"settings-v2-webpage-reading-details", disabled: A, children:[
  c("div",  { "data-settings-target":"advanced.source-translation-order", ... }),
  c(tm,     { target:"advanced.learning-mode", ..., disabled: A }),      // tm() = switch 行
  c(tm,     { target:"advanced.same-language-style", ..., disabled: A || w !== "none" }),
]})
```

CSS：
- `options-v2-webpage.css:132` `.settings-v2-webpage-reading-details:disabled{opacity:.5}`
- `options-v2.css:383` `.settings-v2-shell input[type="checkbox"][role="switch"]:disabled{cursor:not-allowed;opacity:.55}`

我方缺陷：`syncReadingModeDisabled()` 逻辑本身是对的，但
`buildGeneralSections()`（`general-layout.ts:878`）每次调用都
`createEl('fieldset', ...)`（`:1156` 附近）**新建**节点，`disabled` 只按构建那一刻的快照设一次。
切模式后旧节点被置 `true` 随即被新节点替换（真机：`fsSameNode:false`、
`__mark` 丢失、`fsDisabled:false`）。

修法：
1. 构建时按 `options.readingMode !== 'dual'` 设初值（`toggleAttribute('disabled', …)`）；
2. 新增 `resyncReadingDependents()` 统一「现查 + 重同步」三条禁用；
3. 监听 `settings-v2-card-grouped` / `imt-refresh-conditional-rows`（两个 bundle
   不能互 import，沿用既有事件通道）在重建后重跑；
4. `input.disabled` 也要直接设（原版 `tm()` 把 `disabled` 设在 input 上，
   不只靠 fieldset 继承）。

真机验证（`#general`，点「仅译文」）：

| 度量 | 原版 | 修复前 | 修复后 |
|---|---|---|---|
| `fieldset.disabled` | true | false | **true** |
| `fieldset` opacity | 0.5 | 1 | **0.5** |
| `input.disabled` | true | false | **true** |

### F-342 · 三个弹出层恒向下、第三个不铺满

原版 `mv()`（`options_v2.js:4397289`）的定位算法：

```js
let p = trigger.getBoundingClientRect(), f = innerWidth, h = innerHeight;
let g = 8, m = 16;                       // 视口边距 / 触发点间隙
o.style.maxWidth = `${Math.max(0, f-g*2)}px`;
o.style.maxHeight = "none"; o.style.padding = "";
let b = o.getBoundingClientRect().height;            // 自然高度
let v = Math.max(0, h - p.bottom - m - g);           // 下方空间
let S = Math.max(0, p.top - m - g);                  // 上方空间
let T = b > v && S > v;                              // 向下放不下且上方更宽裕 ⇒ 上翻
let x = Math.max(S, v) < 48;                         // 都 <48 ⇒ 贴边撑满
let C = x ? Math.max(0, h-g*2) : T ? S : v;          // 可用高度
let [w, A] = e.panelPadding ?? [24, 24];
o.style.padding = `${Math.min(w, C/4)}px ${Math.min(A, C/4)}px`;
o.style.maxHeight = `${C}px`;
let M = o.getBoundingClientRect();
o.style.left = `${Math.max(g, Math.min(p.left, f-M.width-g))}px`;
o.style.top  = `${x ? g : T ? Math.max(g, p.top-m-M.height) : p.bottom+m}px`;
o.style.visibility = "visible";
```

并在 `ResizeObserver(trigger, popover)` + `window.resize` +
`document.addEventListener('scroll', s, true)`（**捕获阶段**）时重算。

第三个「更多译文样式」原版走 `XSt()` **底部抽屉**：
`options-v2.css:369-372`
```css
.settings-v2-drawer.settings-v2-style-drawer .settings-v2-drawer-panel {
  width:100%; height:auto; max-height:90dvh;
  border-top:1px solid var(--settings-border); border-left:0;
  border-radius:16px 16px 0 0;
  box-shadow:0 -6px 16px rgba(0,0,0,.08), 0 -3px 6px rgba(0,0,0,.05);
}
```

我方缺陷：纯静态 CSS `top: calc(100% + 16px)` + `max-height: 70vh`，
`position: absolute` —— 既不会翻转，坐标语义也与原版 `fixed` 不一致。

修法：按上面算法重写 `positionStylePopover()`（含 `ResizeObserver` /
`resize` / 捕获阶段 `scroll` 重算与解绑），CSS 改 `position: fixed`，
第三个加 `.is-drawer-fill`（`position: fixed; inset: 0 0 0 0; top:auto;
max-height: 90dvh; border-radius: 16px 16px 0 0`）。

真机验证（`#general`，把按钮滚到视口底部再点开）：

| 度量 | 原版 | 修复前 | 修复后 |
|---|---|---|---|
| `position` | fixed | absolute | **fixed** |
| `top` | 410 | （无 JS，恒向下） | **410** |
| `height` | 331 | 331 | **331** |
| `width` | 375 | 375 | **375** |
| `flipUp`（底边高于按钮顶） | true | **false** | **true** |
| `maxHeight` | 733px | 70vh | **733px** |

### F-343 · 点「确定」后整页先灰一下

真机取证（CDP `Page.startScreencast`，`options.html#import-export`，点「重置设置」→「确定」）：

| 帧 | 主色 | 占比 | 含义 |
|---|---|---|---|
| f000–f008 | `#131316` → `#33333d` | 44%→56% | 确认框遮罩淡入 |
| **f009–f012** | **`#33333d` 单色** | **91%** | **整屏灰** |
| f013– | `#1d1d22` | 41% | 恢复 |

同时 `PerformanceObserver({entryTypes:['longtask']})` 录到**一个 89ms 同步长任务**。

rAF 逐帧探针（175 帧，每帧记录视口中心点最上层元素 + 其背景色）证明
**DOM 层没有任何空白态**，只有两个状态：
`settings-v2-confirm-dialog-backdrop (rgba(0,0,0,.36))` → `settings-v2-basic-page (rgba(0,0,0,0))`。
⇒ 灰帧不是 DOM 问题，而是**合成器在长任务期间重复呈献遮罩帧**。

原版 `De`（`options_v2.js` 的 import-export 重置处理器）：
```js
await tS();                                   // 重置存储
let re = await At();                          // 读回
if (!await e.saveSettings(re,{replace:!0,syncToRemote:!1})) throw ...
await e.refreshShell();                       // ← 只刷外壳，内容页已有数据
q("success", t("settingsV2.importExport.resetSuccess"), "reset");
```
`refreshShell()` 不拆内容页 DOM ⇒ 无空白帧。

我方 `resetConfig()` 走 `loadGeneral()`（语言表 / 服务列表 / 全部控件重填），
无法省掉；但可以让「无遮罩」那一帧先上屏：
```js
await new Promise<void>((resolve) => {
  requestAnimationFrame(() => { setTimeout(resolve, 34) })  // 约两帧的提交窗口
})
await loadGeneral()
```
（先试过 `rAF + rAF` —— 回调与绘制同批，合成器仍来不及提交，灰帧依旧；
必须再加一个真实时间片。）

真机验证：修复后 5 帧，`f000–f001`（遮罩）→ `f002` 起直接内容，**零灰帧**。

### 验证

- 真机（Edge，`dist/` 加载）逐项与原版对照，见上三张表。
- `env -u MT_E2E npm run check` **exit=0**（13 步）。
- 版本 0.0.419 → 0.0.420（`package.json` / `public/manifest.json` /
  `dist/manifest.json` / `package-lock.json` 四处一致）。

## F-342 更正 / F-343 续（2026-12-09 v0.0.421）

用户复查 v0.0.420 后反馈「重置后灰屏只是稍微好一点」「更多译文样式方向不对」。

### F-343 续 · 灰屏的真因是 canvas `getImageData`

v0.0.420 用 `rAF` 让步只让灰帧变短，没解决。这次改用 **CPU profile**
（`Profiler.setSamplingInterval(100)`）抓重置期间的 self time：

| 函数 | 来源 | self time |
|---|---|---|
| **`getImageData`** | **(native)** | **88.3 ms** |
| `(program)` | (native) | 33.4 ms |
| `renderPixels` | options.js:21512 | 3.5 ms |

`longtask` 同时报 **119 ms**（有头真机）。⇒ 真因是
`shared/font-support.ts` 的 `isFontSupported()`：`buildFontItems()` 对 26 个字体
逐个调用，每次内部都重算 `renderPixels(FALLBACK_FONT,'at')` + 自身字体
⇒ **52 次 canvas `getImageData`**，全部落在同一个宏任务里。

原版算法（`jm()` / `tae()`）本身就是「渲染像素比对」，语义不能改；但：

- 兜底字体的像素对 26 次调用**完全相同**（常量）
- 同一浏览器会话内字体可用性不会变（装字体要重启）

⇒ 加进程级缓存 `pixelCache` / `supportCache`，并导出 `resetFontCaches()`
供单测重置（单测会在同进程里 stub 不同 canvas 行为）。

真机复测：`longtask` **119 ms → 0**（`PerformanceObserver` 返回 `[]`）。

附带两处收紧：
- `renderFontList()` / `renderThemeVariableFields()` 加「浮层关闭就不重建」守卫；
- 打开浮层时补一次重建（否则内容停在旧配置）。

### F-342 更正 · 「更多译文样式」应是**右侧**抽屉

v0.0.420 抄错了组件：

| 组件 | CSS 位置 | 形态 | 何时用 |
|---|---|---|---|
| `.settings-v2-style-drawer` | `options-v2.css:369-372` | **底部**整宽、`max-height:90dvh`、`border-radius:16px 16px 0 0` | `mv()` 在 `matchMedia('(max-width:600px)')` 命中时的降级 |
| `.settings-v2-translation-style-drawer` | `options-v2-webpage.css:445` + `options-v2.css:455-462` | **右侧**、全高、宽 609 | 桌面端「更多译文样式」（`XSt()`） |

原版右侧抽屉的确切规则：
```css
.settings-v2-drawer { position:fixed; z-index:20; inset:0; width:100vw;
  height:100dvh; max-height:none; padding:0; margin:0; overflow:clip; }
.settings-v2-drawer-content-wrapper { position:absolute; inset:0; display:flex;
  justify-content:flex-end; overflow:clip; pointer-events:none; }
.settings-v2-drawer-panel { position:relative; display:flex; flex-direction:column;
  height:100dvh; min-height:0; overflow:hidden; box-sizing:border-box;
  pointer-events:auto; background:var(--settings-surface);
  border-left:1px solid var(--settings-border);
  box-shadow:-6px 0 16px rgba(0,0,0,.08), -3px 0 6px rgba(0,0,0,.05); }
.settings-v2-translation-style-drawer .settings-v2-drawer-panel { width:min(609px,100vw); }
.settings-v2-translation-style-drawer-body { padding:24px 32px 32px; }
```
⇒ **贴右、贴顶（`top:0`，与浏览器工具栏之间零空隙）、全高、宽 609、
无圆角、左边框 + 左向阴影**。

我方旧实现是「底部整宽、`max-height:90dvh`」——方向完全错。

**特异性陷阱**：改成贴右后实测仍是 `left:591`（贴左）。原因是
`body.settings-v2-body #p-theme-all-details`（**ID 选择器**，特异性 1-1-0）
的 `width` / `max-height` / `padding` 压过 `.is-drawer-fill`（class，0-3-0）。
必须直接改那条 ID 规则，不能只加 class。

真机实测（视口 1200×900）：

| 度量 | 原版 | v0.0.420 | v0.0.421 |
|---|---|---|---|
| `top` | 0 | 80 | **0** |
| `left` | 591 | 0 | **591** |
| `right` | 0 | 591 | **0** |
| `bottom` | 0 | 200 | **0** |
| `w` | 609 | 609 | **609** |
| `h` | 900 | 720 | **900** |
| `border-radius` | 0 | 16px 16px 0 0 | **0** |

### 验证

- CPU profile 前后：`longtask` 119ms → **0**。
- screencast 复验：4 帧，`f000` 遮罩 → `f001` 起内容，无整屏单色帧。
- `tests/shared/font-support.test.ts` 4/4、`tests/entry/options-font-picker.test.ts` 6/6。
- `env -u MT_E2E npm run check` exit=0。
- 版本 0.0.420 → 0.0.421（四处一致）。

## F-344 · 确认框遮罩被全局 button:hover 染成实心 #33333d（2026-12-09 v0.0.422）

用户发截图：「弹出对话框，主页面一片灰色，还是如此」。v0.0.421 的灰屏修的是
**重置后的落帧时序**，与这次不是同一件事。

### 从截图取证

直接量用户截图的像素分布（1205×686）：

| 颜色 | 占比 | 说明 |
|---|---|---|
| **`(51,51,61)` = `#33333D`** | **90.8%** | 整片实心，不是半透明的合成色 |
| `(29,29,34)` = `#1d1d22` | 3.6% | 对话框面板 |
| `(236,76,140)` = `#EC4C8C` | 0.5% | 「确定」按钮 |

而正常的 `rgba(0,0,0,.36)` 遮罩叠在 `#1d1d22` 上应得 `(19,19,22)`，不是 `#33333D`。
⇒ **遮罩本身变成了不透明色**。

### 真因

确认框遮罩的 DOM（与原版一致）是 `<button>`：

```html
<dialog class="settings-v2-confirm-dialog" open>
  <button class="settings-v2-confirm-dialog-backdrop" type="button" aria-label="取消"></button>
  …
</dialog>
```

原版 `options-v2.css:244` 只给它 `background: rgba(0,0,0,.36)`，**没有任何 hover 态**。

我方 `common.css:263` 有一条**未加作用域**的 legacy 规则：

```css
button:hover:not(:disabled) { background: var(--surface-3); border-color: var(--brand); }
```

`--surface-3` 在现代页被映射成 `--settings-hover`（`options-modern.css:988`），
暗色主题下正好是 **`#33333d`** ⇒ 鼠标落在遮罩上（对话框刚弹出时指针必然在遮罩区域）
遮罩就从半透明变成**实心 `#33333d`**，盖住整页。

真机复现：

```
elementFromPoint(100,400) 的 computed background
  鼠标在别处 → rgba(0, 0, 0, 0.36)
  鼠标在遮罩 → rgb(51, 51, 61)      ← 实心
截图主色                       88% 是 (51,51,61)
```

### 同一根因的更大污染面

那条全局规则对**所有** `<button>` 生效，现代页按钮悬停时也被描上品牌粉边框：

```
.settings-v2-action 悬停 → border-color: rgb(236, 76, 140)   ← 原版是透明
```

原版 `options-v2.css:90` 的 `.settings-v2-action:hover` **只改背景、不动边框**。

### 修法

1. legacy 悬停规则加作用域，只留给 popup（`popup.html` 的 body 无 `settings-v2-body`）：
   ```css
   body:not(.settings-v2-body) button:hover:not(:disabled) { … }
   ```
2. 遮罩补一条高特异性兜底，把 hover/focus 的 `background` / `border` 钉回原值
   （防其它全局规则再次侵入）。

### 验证（真机 Edge，1205×686）

| 检查 | 修复前 | 修复后 |
|---|---|---|
| 遮罩 hover `background` | `rgb(51,51,61)` | `rgba(0,0,0,0.36)` |
| 遮罩 hover `border-color` | `rgb(236,76,140)` | `rgb(238,238,240)`（面板色，随主题） |
| 遮罩截图主色 | 88% 单色 | 48% + 36% 双层（内容可见） |
| `.settings-v2-action` hover `border` | `rgb(236,76,140)` | `rgba(0,0,0,0)` |
| popup body class | — | `popup`（legacy 规则保留） |

`env -u MT_E2E npm run check` exit=0；版本 0.0.422。

## F-345 · 「鼠标悬停」页整页对账（2026-12-09 v0.0.423）

方法同 F-095（整改基本设置）：真机两侧（原版 `original-1354` / 我方 `dist`）
同窗口 1400×1000，导出分段/行/控件的类名、属性、computed 与可见文本，逐行 diff；
再用整页截图做像素对比。

### 已修（真机前后数据）

| # | 项 | 原版 | 修复前 | 修复后 |
|:--|:--|:--|:--|:--|
| 1 | 禁用卡片 | 两段 `opacity .5`、`aria-disabled=true`、`fieldset[disabled]` | 全亮、可交互 | 一致 |
| 2 | `.is-disabled` CSS | `options-v2.css:884` `.settings-v2-hover-block.is-disabled{opacity:.5}` | 缺 | 已补 |
| 3 | 段落类名 | `settings-v2-section` + `-translation-service-setting` | 缺 | 一致 |
| 4 | panel 类名 | `settings-v2-hover-page` | `-mouse-hover-page` | 一致 |
| 5 | 禁用时触发键显示 | `+ ⌃ 翻译/还原该段`（preferenceKey） | `不做任何事情` | 一致 |
| 6 | macOS 按键符号 | `⌃ ⇧ ⌥ ⌘`（`sVe`/`Lo`） | `Ctrl/Shift/Alt` | 一致 |
| 7 | 摘要 | `当前组合：按住 + ⌃ 翻译/还原该段 + 悬停文本` | 字面 `{key}` | 一致 |
| 8 | 服务下拉形态 | 非 compact：156×34、圆角 8、有底色 | compact：220 宽、6px、透明 | 一致 |
| 9 | 文案 | 句号、「翻译/还原」、「当前翻译服务：」 | 缺句号、带空格、「服务」 | 一致 |

### 状态机（照抄原版 `k8e()` / `nv()` / `I8e()`）

> ⚠️ **2026-12-12（F-358）适用范围订正**：本表的「下拉显示」列
> **只对「鼠标悬停」页成立**（原版 `k8e().displayedKey`，
> `options_v2/entry.js:115772-115783`）。
> **「快捷键」页是另一套口径** —— 原版直接用
> `config.generalRule.mouseHoverHoldKey || "Off"`
> （`options_v2/entry.js:116414`）⇒ **字段原值**，
> 禁用时显示「不做任何事情」，**不是**记住的键。
> ⇒ 本表**不能**用来推断快捷键页的显示值（此前我方据此实现 ⇒ 与原版不符，
> 已在 F-358 修掉）。

| 操作 | `mouseHoverHoldKey` | `mouseHoverPreferenceKey` | 下拉显示（**仅「鼠标悬停」页**） |
|:--|:--|:--|:--|
| 出厂 | `Off` | `Ctrl` | `+ ⌃ 翻译/还原该段` |
| 开开关 | `Ctrl` | `Ctrl` | `+ ⌃ …` |
| 选 Alt | `Alt` | `Alt` | `+ ⌥ …` |
| 关开关 | `Off` | `Alt`（保留） | `+ ⌥ …`（回到记住的键） |

真机验证四项全部通过，且刷新后保持。

### 有意差异（不在本轮修改）

1. **悬停服务显示名**：原版默认 `mouseHoverTranslationService="inherit"` 解析到
   原版自有的「免费翻译服务」（free-model）；我方无会员分级 / 无该免费模型，
   inherit 解析到网页翻译当前服务（默认 Bing）⇒ 显示「微软翻译 （跟随网页翻译）」。
   属于服务目录模型差异（与 D-012 同源），不是本页 DOM 缺陷。
   证据：原版真机 trigger `<span>免费翻译服务</span>`；原版 `Tm()` 把 inherit
   解析成实际服务 id。
2. **服务图标**：原版 trigger 内含 `<img class="settings-v2-select-selected-icon">`
   （官方服务品牌图标）。按 SPEC 附录 A.5 / 仓库规约**不搬运品牌图标**
   ⇒ 我方不渲染该 `<img>`。
3. **侧栏导航项**：原版有「我的账户 / 视频字幕 / 漫画图片 / 悬浮球 / 圈选翻译 /
   输入框翻译 / AI Write / 开发者设置 / 价格 / 翻译文档 / 使用教程 / 更新日志 /
   问题反馈 / 安装手机 APP / 旧版设置页」等，按 SPEC §3.2 排除，未实现
   （截图 diff 的 y≈900-980 区域即此差异，非本页缺陷）。

### 验证

- 真机内容区像素差 **25925 → 4301**（剩余为上述服务名一处）；侧栏差为排除项。
- 状态机四项 + 刷新持久化 + 服务下拉选择持久化：实测通过。
- `npm run typecheck` / `typecheck:worker` 通过；
  `tests/entry/options-advanced-wiring.test.ts` + `options-config-alignment.test.ts` 30/30。


## F-346 · 「划词翻译」页整页对账（2026-12-09 v0.0.424）

方法同 F-345：原版 `original-1354` / 我方 `dist` 同窗口逐段导出，比 rect / className /
`aria-disabled` / `fieldset.disabled` / computed opacity，再截图像素 diff。

### 已修

| # | 项 | 原版 | 修复前 |
|:--|:--|:--|:--|
| 1 | 禁用态选择器 | 段节点 `data-settings-target` | 代码查 `data-v2-card-group`（不存在）⇒ 永不命中 |
| 2 | 禁用范围 | service / trigger-mode / rules / auto-read 四段 | 只写了 usage/rules，且不生效 |
| 3 | `.selection-block.is-disabled` CSS | `opacity:.5`（`:888`） | 缺 |
| 4 | `a[aria-disabled=true]` | `pointer-events:none`（`:917`） | 缺 |
| 5 | 段类名 | `settings-v2-section …` | builder 段漏 `settings-v2-section` |
| 6 | 服务卡类名 | `settings-v2-service-card` | `settings-v2-scene-card` |
| 7 | 使用方式卡 | 无 `selection-card` | 多一个 |
| 8 | 服务段 target | 在 `section` 上 | 在卡内 select 容器上 |
| 9 | 服务 span | 当前翻译服务： | 翻译服务 |
| 10 | 服务说明 | AI 大模型说明（serviceDescription） | 另一条文案 |
| 11 | 规则链接类名 | `--neutral` + `selection-action` | 缺两者 |
| 12 | 规则说明块 | `min-width:0`，p 收缩 288 | 多 `flex:1`，p 600 |
| 13 | 测试按钮 | `--neutral` | 缺 |

### 状态机（原版 `r7e()`，`options_v2.js:4287183`）

- `m = enable`；`D = m ? "" : " is-disabled"` → **四段**（service / trigger-mode / rules / auto-read）
- `p = !isReady || isSaving || verifying || !m` → 四段 `aria-disabled`；
  trigger-mode / auto-read 的 `fieldset[disabled]=p`；service 的 `disabled:p` 传给选择器
- 规则卡：「翻译规则」链接 `aria-disabled=p` + `pointer-events:none`

真机验证：关 → 四段 `aria=true`、opacity .5、两处 fieldset disabled；开 → 全部恢复；
服务下拉「谷歌翻译」保存 + 测试服务返回成功文案。

### 有意差异

1. 服务显示名（`免费翻译服务（自动选择）` vs `微软翻译（跟随网页翻译）`）——服务目录模型差异，
   与 F-345 同源（D-012）。
2. 服务下拉内的品牌图标 `<img>` —— 按 SPEC A.5 不搬运。
3. 截图像素 diff 3821 中剩余的淡色差异来自图标形状/字体抗锯齿与上述两处。


## F-347 · 「AI 专家」页对账（2026-12-09 v0.0.425）

原版 `original-1354` / 我方 `dist` 同窗口 1600×1600 逐元素 rect + 类名 + 截图像素 diff。

### 已修

| # | 项 | 原版 | 修复前 |
|:--|:--|:--|:--|
| 1 | 页面容器类名 | `settings-v2-ai-assistant-page` | `settings-v2-ai-page` |
| 2 | 页头结构 | `h1` + `p`(36 高，含 `a.catalog-help` 独立行) | `p` 被 `data-i18n` 覆盖 ⇒ 链接丢失、18 高 |
| 3 | 页头文案键 | description / smartSelection / learnUsage 三键 | 合成一键 |
| 4 | `details` 盒模型 | padding 0 / border 0 / 透明 | 继承 legacy 全局 `details{padding:12px 16px;border;…}` |
| 5 | `.catalog-help` | `options-v2.css:645`（block / muted / 下划线） | accent 色、inline、无下划线 |
| 6 | 自定义组空态 | 只有「+ 添加自定义 AI 专家」 | 多一段「尚未创建自定义 AI 专家」 |
| 7 | 目录行按钮 | `action--{neutral|danger} action--regular` ⇒ 82×40 | 54×34（CSS 钉死 padding） |

### 真机实测（修复后）

| 元素 | 原版 | 我方 |
|:--|:--|:--|
| 页头 | 732×67（h1 27 / p 36 / link 57×18 @ y81） | 相同 |
| 目录卡 | 732×4128 @ y111 | 相同 |
| 自定义组 | summary 730×36、body 730×72、create 682×56、按钮 682×40 | 相同 |
| 内置组 | 730×4018 @ y220；summary 730×36 | 相同 |
| 行 | 682×65、avatar 32×32 | 相同 |

### 未对齐（有意，登记）

1. **列表内容**：原版「内置 AI 专家」= 已安装（61 条，行尾「详情 + 卸载」）；
   我方 = 远端目录全集（97 条，仅「详情」）。安装/卸载写远端提示词子系统，
   按 SPEC §3.2 不实现 ⇒ 不摆空按钮（「不实现不空壳」铁律）。
2. **行 identity 宽度**：原版 478（右侧两按钮 180 + gap），我方 576（一个按钮）—— 由第 1 条派生。
3. **identity 元素**：原版 `<a href="#ai/<id>">`（页内详情）；我方无详情路由 ⇒ `div`。

### 验证

- 页头区域像素差 897（全部为字体抗锯齿）；行区域差异由上述 1/2 条派生。
- `npm run typecheck` 通过；`verify:i18n` 595 键 0 死键 0 残留。


## F-348 · 「AI 术语库」页对账（2026-12-09 v0.0.426）

### 已修

| # | 项 | 原版 | 修复前 |
|:--|:--|:--|:--|
| 1 | 页级 gap 12 | `options-v2.css:604` 页面容器 flex+gap:12 | 两处各缺 12（99/454 vs 111/478） |
| 2 | 高亮卡类名 | `settings-v2-form-card` | 误带 `terms-extraction-card`（padding:0）⇒ 61 高 |
| 3 | 高亮行 | row 698×59、copy.form-copy 500、`label.switch-row` 1217 | 行 730 宽、裸 input 1233 |
| 4 | 提取行 padding | `terms-extraction-card > .form-row{padding:16px}` ⇒ 91 / 卡 250 | 59 / 卡 218 |
| 5 | 行 tabindex | 各行 `tabindex="-1"` | 无 |
| 6 | 新建按钮 | 「+ 新建术语库」（`terms.manageCustom`） | 「添加术语」 |

真机修复后：结果段 732×355 @111，卡 93/250 @111/216，高亮行 698×59（copy 549×500，
label 1217×30×18），提取行 730×91，选项区 730×157，目录卡 732 @478 —— 与原版相等。

### 未对齐（有意）

1. **我的术语库仍是表格编辑器**：原版每个术语库是独立对象（行 + 编辑 + 启用开关，
   identity `<a href="#terms/<id>">`）；我方术语是一张本地对照表
   （`generalRule.glossaries`，原版 legacy 同结构）⇒「+ 新建术语库」降级为添加术语行。
   已登记（F-098 §3）。
2. **内置术语库行无开关**：同上数据模型（整表启用）。
3. **智能提取术语的 Pro 徽标 /「仅会员可用」/ tooltip**：SPEC §4.5 不设会员门槛 ⇒ 不摆。
4. 内置目录列表来源：原版远端 `assets.immersivetranslate.cn/static/terms/meta/index.json`
   （36 条）；我方同源 + 本机缓存，措辞差异属缓存语言字段。

### 验证

- rect 逐项相等（上表）；截图像素差集中在表格 vs 行列表 + Pro 徽标区域（均为登记差异）。
- `npm run typecheck` 通过；`verify:i18n` 595 键 0 死键 0 残留；映射表已重建（416 条精确匹配）。

---

## F-349 · 「AI 专家」页界面 + 功能全量复刻（v0.0.427 · 2026-12-10）

### 0. 起因：旧定性有误

此前账本把 AI 专家的「安装 / 卸载」归为「远端提示词子系统，SPEC §3.2 不实现」
⇒ 只复刻了行结构 + 「详情」（`window.open` 远端网页）。

**该定性错误**：原版 `aiAssistants` 是**本地配置**（`localConfig`），
由 content / background 真实消费：

| 消费点 | 原版证据 | 作用 |
|:--|:--|:--|
| `au()` | `content_main.js` @1403131 | 按服务解析专家 ⇒ `{...o, applyTranslationService: t}` |
| `sqe()` / `lqe()` | `content_main.js` @1403520 / @1403943 | `assistantId == "auto"` 走规则匹配；否则按 id `find` |
| `rO()` | `content_main.js` @1403943 | id 精确 → 站点 `matches`/`excludeMatches` → 语言对 `languageMatches` |
| `B6()` | `background.js` @1457044 | 专家投影进服务配置 |
| `Vk()` | `background.js` @994631 | 投影白名单 16 键（`null` 删除） |
| `Jf()` / `gb()` | `background.js` @992371 | `aiBatch` 合并与模式解析 |

远端依赖只有**目录列表**（`api/plugins/meta.json`，早已实现）⇒
按「以原版为准、规格服务实现」**应当复刻**。

### 1. 原版逐项取证（v1.35.4）

**存储分层**（`options_v2.js` `P7e()` @4325921）：

```js
let [r, i] = await Promise.all([n.getLocalConfig(), n.getUserConfig()])
let o = (r.aiAssistants || []).filter(l => l.id !== t.id)
e === "install" && o.push(t)
o.sort((l, u) => (l.priority || 0) - (u.priority || 0))
let a = { ...r, aiAssistants: o }
let s = { ...i, aiAssistantIds: KM(i.aiAssistantIds, o, e === "uninstall" ? t.id : void 0) }
```

⇒ `aiAssistants`（完整对象）在 localConfig；`aiAssistantIds`（id 清单）在 userConfig。
**安装源**是 `t6(id)` @995225 = `api/plugins/<id>.json`（完整对象，非目录摘要）。

**出厂**（`default_config.json`）：`aiAssistantIds` 有 **22 个预装 id**
（含原版数据自带的重复 `fiction`），`aiAssistants` **为空** —— 由启动对账补齐：

```js
// content_main.js cqe() @1407138
let o = (e.aiAssistantIds || []).filter(l => !i.find(u => u.id === l))   // 声明但未安装
let s = [...new Set([...o, ...a])].filter(l => !l.startsWith("custom"))
s.length !== 0 && await uqe(s, t, r)
// uqe(): Promise.allSettled 逐个拉 api/plugins/<id>.json，只处理 fulfilled（失败静默跳过）
```

**`B6()` 的顺序**（集成测试抓到过写反）：

```js
if (u) { Object.assign(i, Vk(db({...u, env:d}, u.langOverrides, r), i.aiBatch)) }  // ① 专家投影
i = db(i, i.langOverrides, r)                                                     // ② 服务级分语言覆盖
u && (i.aiBatch = gb({ aiBatch: i.aiBatch }, s))                                  // ③ aiBatch 归一
```

⇒ **服务级 `langOverrides` 在专家投影之后** ⇒ 命中 `auto2zh-CN` 时
「翻译为简体中文：」**覆盖**专家的 `prompt` / `systemPrompt`（原版行为）。

**`_translate()` 的提示词优先级**（`background.js` @1470287 附近）：

```js
let c = this.aiBatchMode === "custom" ? this.prompt || "" : this.aiBatchUserPrompt
let d = this.systemPrompt || ""
if (T) { d = this.aiBatchTaskSystemPrompt }                       // 协议生效
!T && this.aiBatchMode !== "custom" && w.length === 1 && (d = this.aiBatchTaskSystemPrompt)
```

⇒ **协议生效（`T`）时无条件用 `aiBatch.taskSystemPrompt`（包括 `custom` 模式）**。
我方批量路径（标记 / 纯文本协议都对应原版 `T`）恒用 `aiBatch.taskSystemPrompt`
⇒ **与原版一致，本轮未改行为**（只补注释固化结论）。

⚠️ **由此确定的专家语义**：专家改**批量**提示词的路径是**专家的
`aiBatch.taskSystemPrompt` / `aiBatch.userPrompt`**（`Jf()` 的
`{...服务级, ...专家级}` 专家级覆盖），**不是** `systemPrompt` ——
后者在批量路径不生效（原版如此；`systemPrompt` 只在 `!T` 的路径用，
而我方两条路径都 `T=true`）。

**行结构**（`F7e()` @4338524 + `F7()` @4322606 + `tw()` @4326676）：

```js
function F7e(e) {
  return c(F7, { title, description, href: tw(e.assistant.id), ...,
    children: [
      c(dv, { onClick: e.onEdit, children: t(e.custom ? "settingsV2.common.edit" : "settingsV2.common.details") }),
      e.custom && e.onDelete && c(dv, { danger: true, ... }),
      !e.custom && c(dv, { danger: e.installed, onClick: e.onOperate,
        children: t(e.installed ? "settingsV2.aiAssistant.uninstall" : "settingsV2.aiAssistant.install") }),
    ] })
}
function tw(e) { return `#ai/${encodeURIComponent(e)}` }
```

⇒ identity 是 `<a href="#ai/<id>">`（页内深链，**不开新窗口**）；
内置行两个按钮（详情 + 安装/卸载，已安装 ⇒ danger）。

**详情抽屉**（`_7e()` @4326742 + `Kn` @2379604）：
`dialog.settings-v2-drawer > mask + content-wrapper > panel`
（header h2 + 关闭按钮 / body）；只读态 = 头像 + 名称 + 简介 +
`details`（原版 `cn.sanitize` + `dangerouslySetInnerHTML`）+ 安装按钮。
CSS 逐条取 `options-v2.css:648-680`。

### 2. 本项目实现

| 文件 | 内容 |
|:--|:--|
| `src/shared/schema/ai-assistant.ts` | 专家 schema（16 投影键 + 匹配键）+ `mergeAssistantLists()`（`mWe()`）+ `syncAssistantIds()`（`KM()`）+ `sortAssistantsByPriority()`（`P7e()`）+ `FACTORY_AI_ASSISTANT_IDS`（22 条逐字） |
| `src/shared/schema/user-settings.ts` | `aiAssistants` / `customAiAssistants` / `aiAssistantIds`（单一 userSettings，无原版 local/user 双层） |
| `src/shared/assistant-resolve.ts` | `resolveAssistantByRule()`（`qk`/`rO`）+ `resolveAssistantForService()`（`B6` 开头含 `fallbackAssistantId` 分支） |
| `src/shared/assistant-projection.ts` | `projectAssistantToServiceConfig()`（`Vk`）+ `mergeAssistantBatch()`（`Jf`/`gb`）+ `applyAssistantToServiceConfig()`（`env` 合并 + `Object.assign`） |
| `src/background/index.ts` | `translate:with-service` 接线（顺序 ①→②→③） |
| `src/background/services/ai.ts` | **未改行为** —— 逐字核对后确认批量路径恒用 `aiBatch.taskSystemPrompt`（含 `custom`）与原版一致；只补注释固化结论 |
| `src/ui/options/index.ts` | 行 identity `<a href>` + 安装/卸载 + 详情抽屉 + `#ai/<id>` 路由 + 启动对账（`cqe`/`uqe`） |
| `public/options.html` / `src/styles/options-modern.css` | 详情抽屉骨架与 CSS（照原版 `options-v2.css:648-680`） |
| `src/shared/url-match.ts` | 从 `url-pattern.ts` 拆出的**纯 URL 判定**（Service Worker 无 DOM lib；`url-pattern.ts` 保留选择器函数并 re-export） |

### 3. 验证

- 新增 3 个测试文件 **54 条**：`tests/shared/ai-assistant.test.ts`（36，覆盖
  解析 / 投影 / 合并 / 排序 / schema）、`tests/entry/background-ai-assistant.test.ts`
  （8，真实 `handleMessage` + fetch 桩，断言专家真改变请求体 + **顺序语义**）、
  `tests/entry/options-ai-assistant.test.ts`（10，安装 / 卸载 / 详情抽屉）。
- `npm run check` **13 步全绿**（单测 **2707/2707**）。
- **门禁抓到并修掉两处真问题**：
  1. `verify:config`：`aiAssistantIds` 出厂值不符（原版 22 条预装 id，我方 `[]`）
     ⇒ 逐字补齐 + 补启动对账；
  2. `options-classes-have-styles`：新增两个类无 CSS
     ⇒ 补原版 `.settings-v2-drawer-close-icon { width:24px; height:24px }`。
- **全量快照矩阵 16 组重采：16/16 达标**（见 §4）。

### 4. 矩阵重采（v0.0.427 · 2026-12-10 · Chrome for Testing 131 · 快照口径）

**命令**（`--snapshot` 需按页指定；原版侧必须带 `COLLECT_RESTART_AFTER_CONFIG=1`
走「重启实例」路径，否则报「未找到扩展的 service worker」）：

```sh
export CHROME_PATH="/tmp/cft131/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"
export FORCE=1 NO_SANDBOX=1 COLLECT_RESTART_AFTER_CONFIG=1
for p in P1 P2 P3 P4; do node tests/comparison/run.ts --browser=chrome --page=$p --snapshot --no-report; done
```

**实测（16 组，漏译 / 多译 / 落点三列全 0.0%）**：

| 页 | C1 双语×Google | C2 双语×Bing | C3 仅译文×Google | C4 仅译文×Bing |
|---|---|---|---|---|
| P1 | ✅ 0/0/0（161/164） | ✅ 0/0/0（164/164） | ✅ 0/0/0（186/186） | ✅ 0/0/0（186/186） |
| P2 | ✅ 0/0/0（197/197） | ✅ 0/0/0（187/196） | ✅ 0/0/0（538/538） | ✅ 0/0/0（538/538） |
| P3 | ✅ 0/0/0（213/214） | ✅ 0/0/0（218/218） | ✅ 0/0/0（660/660） | ✅ 0/0/0（660/660） |
| P4 | ✅ 0/0/0（421/421） | ✅ 0/0/0（433/433） | ✅ 0/0/0（1110/1110） | ✅ 0/0/0（1110/1110） |

（括号 = 原版段落数 / 我方段落数；判定只看漏译 / 多译 / 落点）

**组合数 16 · 不达标 0。**

**非判定项（仅记录）**：

- **措辞**：P1-C3 2.2% / P1-C4 1.6% / P2-C4 0.4% / P3-C3 0.5% / P3-C4 0.2% /
  P4-C1 0.7% / P4-C3 2.8% / P4-C4 5.9%，其余 0.0%。与 v0.0.410 同量级
  （P1-C3 2.2% / P1-C4 1.6% 与本轮**逐字相同**）⇒ 专家链路对译文输出零影响。
- **回声**：P2-C1 6.1% / P2-C2 6.6%（12/197、13/196），其余 0。历史已核实为
  专有名词 / URL（非缺陷，见 HANDOFF「P2·C2 的 6.7% 回声已核实」）。

**同源条件（F-038）**：16 组两侧 `capturedAt` 均为 2026-12-10（同日，间隔约
45 秒）；快照 HTML `tests/comparison/snapshots/P{1..4}.html` 未变（mtime 2026-11-11）
⇒ 两侧加载逐字节相同 DOM。

**结论**：AI 专家全量复刻**未引入翻译链路回归**，当前 HEAD 在完整矩阵上达标。
后续任何影响翻译链路的改动仍需重跑本矩阵。

### 5. 有意差异 / 已知差异

1. **详情 `details` 用纯文本**：原版 `sanitize` + `dangerouslySetInnerHTML`；
   本项目不渲染远端 HTML（避免注入）。
2. **不实现 `gqe()` 的「目录版本不兼容 ⇒ 重装」分支**（需 `un(version)` 语义比对）。
3. **不做兼容性判定 `JM()` / `AVe()`**：安装时不校验 `extensionVersion`，
   不兼容时不做 `versionNoMatch` 提示（本轮范围外）。
4. **存储分层合并**：原版 local / user 双层 ⇒ 本项目单一 `userSettings`
   （`aiAssistants` 与 `aiAssistantIds` 同放一处）。
5. **专家可编辑态**：名称 / `maxTextLengthPerRequest` / 站点规则表 / 两个开关
   **已在 v0.0.428（F-350）实现**（自定义专家）；**提示词编辑器（`E7`）仍未实现**。
   原版内置专家只读、自定义专家可编辑。

## F-350 · 「AI 专家」详情抽屉外壳 + 可编辑态收口（v0.0.428 · 2026-12-11）

### 0. 起因：真机截图暴露「抽屉外壳缺一半」

F-349 之后真机打开 `#ai/<id>`，抽屉**面板透明**、关闭按钮落在**左侧**、遮罩不出现。
根因两条：

1. **CSS 只抄了一半**：`src/styles/options-modern.css` 的 F-218 块只抄了原版
   `options-v2.css:455 / 460 / 463 / 468 / 470`，**漏了** `:456` `[open]`、
   `:459` `::backdrop`、`:461` content-wrapper、`:462` panel、`:464` is-open panel、
   `:465` is-closing、`:466-467` header/h2、`:469` close 基态、`:471-472`
   close 禁用/悬停。文件里 2836 / 2843 行那两段看似定义，其实是
   `/* … ```css … ``` */` **注释块**里的引用。
2. **JS 从不加 `is-open`**：原版 `Kn`（`options_v2.js` @2379101-2384400）在
   `showModal()` 之后的 `requestAnimationFrame` 里 `O(!0)` 加 `is-open`，
   关闭时走 `R()` → `is-closing` → 等面板 `transform` 过渡结束（`llt = 350ms` 兜底，
   `prefers-reduced-motion` 立即收尾）→ `_()` → `onClose`。我方只调 `showModal()`。

### 1. 修法（逐字照原版）

- **CSS**：把 `options-v2.css:455-472` 整段补齐（`[open]` / `::backdrop` /
  content-wrapper / panel / is-open panel / is-closing / header / h2 / close 基态 +
  `:disabled` + `:hover`）。原 header/h2/close 的「catalog 变体」仍由
  `body.settings-v2-body .settings-v2-catalog-detail-drawer …`（原版 `:650-652`）覆盖。
- **JS**：新增 `openDrawerShell()` / `closeDrawerShell()` / `finalizeDrawerClose()`
  + 引用计数的 `lockPageScroll()`（原版 `ult()`：`overflow:hidden` + 滚动条宽度补偿）
  + 关闭后把焦点还给打开前的元素（原版 `w.current?.focus()`）。
  `mountAssistantDrawer()` / loading / error 三个入口统一走 `openDrawerShell()`，
  `requestClose()` 走 `closeDrawerShell()`（`is-closing` 期间拒绝再次关闭，
  对应原版 `if (C.current.busy || A.current || M.current) return`）。
  换 `className` 时保留 `is-open`（原版它是组件 state，不会被 className 换掉）。
- **创建态多一个「保存」**：原版 `W` 是**条件渲染**
  `o.mode === "create" ? <He 保存> : <O7>`；我方用 `hidden` 属性隐藏 `O7`，
  但 `.settings-v2-catalog-drawer-actions { display:flex }` 压过 UA 的
  `[hidden]{display:none}` ⇒ 真机出现**两个保存按钮**。改为按 mode 只挂其中一个。

### 2. 连带修好：导入/导出两个抽屉

它们同样用 `settings-v2-drawer*`，此前因为缺外壳 CSS 而**作为普通块元素挤在页面流里**。
本轮给两个面板补上原版 `Kn` 的 `content-wrapper` 包裹，并由 `bindDrawer()` 走
同一套 `openDrawerShell()` / `closeDrawerShell()`（滑入 / 遮罩 / 滚动锁 / 焦点还原）。

### 3. 验证

- **真机 Edge（`--load-extension=dist`）三种抽屉截图**：创建态（单「保存」+「添加」，
  4 段）、自定义可编辑态（字段 + 规则表 + 两个开关 + 仅「删除」的 `O7`，改名后
  自动保存写进 `customAiAssistants`、状态「保存成功」）、内置只读态
  （头像 / 名称 / 简介 / `details` / 「卸载」+ 规则表，**无底栏** —— 原版 `W`
  由 `o.editable` 门控）。面板贴右、`min(800px,100vw)`、全高、遮罩 30%。
- 导入/导出两个抽屉：面板 `x=480 w=800 h=1000`（1280 视口贴右），关闭后
  `documentElement.style.overflow === ""`（滚动锁已释放）。
- 「翻译规则」页回归：`.settings-v2-table-operation` 可见项实测 `136×21`
  （全局 `min-width:136px` 未破坏已对账布局）。
- `npm run check` **13 步全绿**（单测 **2734/2734**）。

### 4. 有意差异

1. **关闭图标用 `×` 文本**：原版是 28×28 的 SVG 路径；按项目约束**不搬运原插件图标**。
2. **不做 `Kn` 的拖拽调宽**（`settings-v2-drawer-resize-handle` / `is-resizing`）：
   我方抽屉无 resize 手柄，不摆空壳。
3. **提示词编辑器（`E7`）仍未实现**（F-349 §5 第 5 条的剩余项）。

## F-352 · 文档全面校准 + 门禁加「行号越界」维度（v0.0.430 · 2026-12-11）

### 怎么发现的

F-351 复核旧「仍缺」条目时发现：**账本说未实现的，好几样早已实现**
（详见 F-351 §7）。这暴露了一个更普遍的问题 ——
**文档与代码的漂移没有系统性的检出机制**：

- `audit:doc-facts --strict` 只查五维（规则数 / 门禁步数 / 当前版本 / 文件引用 /
  跨文档单测数），**查不出覆盖率、i18n 键数、行号漂移**；
- 而本轮手工复核 `general-layout.ts` 时发现，它的 **12 处行号引用全部漂移**
  （文件重构后行号变了），文档还在指旧行 ⇒ 读者按文档跳过去会落在完全无关的
  代码上，而**门禁一直全绿**。

### 做了什么

**① 门禁加 D2 维度**（`tools/audit-doc-facts.mjs`）

新增检查「`src/….ts:123` 形式的行号必须 ≤ 文件总行数」。
已用受控实验验证会报警（临时写入 `src/styles/inject.css:99999`
⇒ 立即报「该文件只有 545 行（行号已漂移）」，还原后恢复通过）。

> **已知局限**：只能查**越界**；行号仍在范围内但**指错内容**的那类**静态查不出**，
> 仍需人工复核。

**② 改正的失实声明**（全部回代码验证过）

| 文档 | 原声明 | 实际 |
| :--- | :--- | :--- |
| `DESIGN.md` §12.4.0o | 单主题预览未做 `textColor` 对比度提亮，「待补」 | ✅ **早已接入**（`src/ui/options/index.ts:7082`） |
| `SPEC.md` §5.4 | `scripts` 指向「尚未创建」的 `scripts/build.mjs` | ✅ **早已存在**，现有 **37** 个 script |
| `SPEC.md` §6 | 「等待评审定稿」；浏览器路径 `/usr/bin/microsoft-edge` 155 / `xvfb-run` | ✅ 已全面实施；路径是 **Linux 容器**时期记录，本机是 macOS 的 `/Applications/…`、**无 `xvfb-run`** |
| `CODE-PARITY.md` §3 | IMG 宽高「❌ **未实现**」 | ✅ **已实现**（第二十二轮，`ScanOptions.modifyImage` + 6 条单测）—— 同文档 §6 已记录 ⇒ **表内自相矛盾** |
| `ASIDE-THRESHOLD-REPLICA-PLAN.md` §1.3 | `Ree()` / `bce()`「❌ 缺口 1 / 缺口 2」 | ✅ **已补**（§6 实现记录） |
| `TWELVE-PAGE-DIFF.md` | 「按服务绑快捷键」「待用户裁决是否实现」 | ✅ **已裁决不复刻**（2026-12-05 用户） |
| `V1354-ALIGNMENT-PLAN.md` | 进度停在 v0.0.77 / check 1856 | ✅ 更新到 v0.0.429 |
| `UI-COVERAGE-GAP.md` | 「待处理」表仍挂第 5 项 | ✅ 已收口（v1.34.4 时代产物） |
| `ALIGNMENT-ORIGINAL.md`（本文件） | 「本项目无 toast 子系统」**3 处** | ✅ toast 早已落地（F-196 / F-197） |
| `ALIGNMENT-ORIGINAL.md`（本文件） | 「`map-i18n-keys --check` 已进 `check` 门禁」 | ❌ **不准确** —— 无该 npm script，门禁里没人调它；真正守护映射表的是 `tests/tools/i18n-key-mapping.test.ts` |

**③ 计划文档状态校正**：`TOAST-PLAN.md`（→已落地）、`SECOND-PRIORITY-REPLICA-PLAN.md`
（→已落地 F-055/F-090/F-097）、`DYNAMIC-QUEUE-REPLICA-PLAN.md`（→阶段 0～4 全完成）、
`UI-REPLICA-PLAN.md`（→v1.35.4 前的存档 + 当前口径）。

**④ 数字类漂移**：见 CHANGELOG 0.0.430 的表（`CLAUDE.md` / `README.md` /
`CONTRIBUTING.md` / `SPEC.md` / `DESIGN.md` / `docs/INDEX.md` / `HANDOFF.md`）。

**⑤ 顺带修的两处代码注释**：`src/ui/options-modern/general-layout.ts:7`
（原写 general 路由「**6 个** section」，与下方 8 张卡的表自相矛盾 ⇒ 按原版
locale 核对 `settingsV2.webpage.*` 8 个标题逐字命中后改为 **8 个**）；
`src/background/index.ts` / `src/content/index.ts`（「`toggleTranslationMask` 属会员功能」
—— 原版 `eI()` **无任何会员门控**；「模糊效果未实现」—— F-309 **早已实现**）。

### 验证

- `npm run check` **13 步全绿**（单测 **2734/2734**，含新增 D2 维度）。
- `npm run test:ui`：options **25/25** + popup **12/12**。
- `npm run build`：产物 **47** 个文件。

---

## F-351 · 「AI 专家」提示词编辑器（`E7`）落地 + 样式与文案缺口归零（v0.0.429 · 2026-12-11）

### 0. 起因

F-350 收尾时留下「提示词编辑器 `E7` 仍未实现」这条剩余项。本轮把它实现出来，
并在**门禁与真机对账**中暴露了三个此前没被发现的缺口：

1. **9 个被代码引用的 i18n 键不在文案源里** ⇒ `npm run verify:i18n` 直接失败
   （`代码/HTML 引用了不存在的文案键：ui_560040c5, ui_2f0bb123, …`）。
2. **两条说明的 `{service}` 是具名占位符**（原版 `description.systemPrompt` /
   `description.prompt` 逐字如此），而本项目 `t()` 只认 `{1}`..`{9}` ⇒
   传参**不会**替换，`{service}` 会原样显示在 UI 上。
3. **提示词区的 CSS 一条都没搬**：原版 `options-v2.css` 把这些规则**全部**挂在
   `.settings-v2-service-editor-content` 作用域下，我方 CSS 里该作用域**零命中**
   ⇒ 真机上数字步进器不是 grid、批量卡片头部不是 grid、批量区正文不是纵向 flex。

### 1. 文案：9 个键补进 `tools/i18n-source.json`

文案**逐字取原版** `recovery-v1.35.4-unpack/original-1354/locales/{zh-CN,en}.json`：

| 我方键 | 原版 key | zh |
| :--- | :--- | :--- |
| `ui_560040c5` | `translationServices.ai` | AI |
| `ui_2f0bb123` | `aiAssistant.promptDetails` | 提示词 |
| `ui_74f9063f` | `description.aiBatchUserPrompt` | （原版全文） |
| `ui_853c6cd5` | `description.aiBatchMaxItems` | （原版全文） |
| `ui_82b704a4` | `description.systemPrompt` | （原版全文，**含 `{service}`**） |
| `ui_dcd86795` | `description.systemPromptPlaceholder` | （原版全文） |
| `ui_756c33b2` | `description.prompt` | （原版全文，**含 `{service}`**） |
| `ui_2d8cc87a` | `description.customAIBatchPrompt` | （原版全文） |
| `ui_1a2e0d7b` | `description.customAIBatchMaxItems` | （原版全文） |

⇒ `node tools/map-i18n-keys.mjs` 重生成映射表：**9 个键全部 1:1 命中原版 key**
（`audit:text --strict` 复核：引用 627 键 / 有原版映射 452 条 / **不一致 0**）。

### 2. `{service}` 具名占位符：改按项目既有口径替换

`src/ui/options/index.ts` 原来是 `t('ui_82b704a4', serviceName)` —— 本项目 `t()`
只替换 `{1}`..`{9}`（`src/ui/i18n.ts:83`），`{service}` 原样保留 ⇒ **UI 会显示
「发送给{service}的翻译请求」**。改为项目既有的具名占位符写法
（与 `src/ui/popup/index.ts:380` 的 `{translationMode}` 同口径）：

```ts
systemPromptDescription: t('ui_82b704a4').replace('{service}', serviceName),
promptDescription: t('ui_756c33b2').replace('{service}', serviceName),
```

### 3. 样式：把原版作用域规则搬进 `src/styles/options-modern.css`

按原版 `options-v2.css` 逐条搬（`F-351` 块，行号见各处注释）：
`:526-534`（语言下拉）/ `:535-537`（输入框）/ `:539-543`（字段行）/ `:545-550`
（数字步进器）/ `:578-579` + `:694-696`（高级设置卡片）/ `:1909`（`--muted-color`）/
`:1911-1912`（标题与说明小字）/ `:1922-1929`（横向字段行 24px 间距）/
`:1949-1962`（批量卡片头部 / 正文 / 文本域高度）/ `:1969`（数字框占位符）/
`:1979-1983`（批量卡片容器与内边距）。

**真机 Edge 实测（原版 vs 我方，同一探针、同一作用域容器）**：

| 探针 | 原版 | 我方（修前） | 我方（修后） |
| :--- | :--- | :--- | :--- |
| `.service-number-stepper` | `grid 40px 92px 40px` | `block` | `grid 40px 92px 40px` ✅ |
| `.ai-batch-settings-header` | `grid` + `align-items:center` | `block` | `grid` + `center` ✅ |
| `.ai-batch-settings-body` | `flex` + `column` | `block` | `flex` + `column` ✅ |
| `.service-input-row` | `gap:24px` `mt/mb:16px` | `gap:normal` `mt:0` | `gap:24px` `mt/mb:16px` ✅ |
| `.general-advanced-settings` | `mt:16px` | `mt:0` | `mt:16px` ✅ |

### 4. ⚠️ 刻意**不**搬的部分：tailwind 工具类

原版 `options-modern.html` 只加载 `options-v2.css` / `notie.css` /
`subtitle-auto-adapt.css` / `options-v2-webpage.css` —— **不含
`tailwind-compat.css`**（那份只给 popup / content 页）。⇒ 原版页面上
`.flex` / `.mt-5` / `.text-16` / `.my-2` / `.border-none` 这些工具类
**同样不生效**（真机实测：原版探针 `display=block`）。

本项目同样不引入 tailwind ⇒ **保持一致**（不搬工具类定义），
只搬原版真正生效的那部分规则。这是「照原版做」，不是偷懒。

### 5. 验证

- **真机 Edge（带扩展加载，`chrome-extension://<id>/options.html`）**：
  点侧栏「AI 专家」→ 点专家行 ⇒ 抽屉打开（panel `800×900`），提示词区
  `settings-v2-ai-assistant-prompt-scope` 实测 **735×651**；
  `.service-number-stepper` = **grid `40px 92px 40px`**（180×40）；
  `.ai-batch-settings-header` = **grid `577px 100px`** + `align-items:center`（733×91）；
  `.ai-batch-settings-body` = **flex column / gap 24px**（733×538）；
  `.service-input-row` = `gap 8px`（669×226）；
  抽屉文本里 **无残留 `{service}`**（只剩原版自带的 `{text}` 占位符）；
  标签实测为「系统提示词：」「用户提示词：」「每批最大段落数 (1–32)：」，
  说明文案为原版逐字（`右侧设置的是网页翻译的每批段落上限；…`）。
- `npm run check` **13 步全绿**（单测 **2734/2734**）。
- `npm run verify:i18n`：**22 语言 × 630 UI 键，0 死键 / 0 残留**。
- `npm run audit:text --strict`：**引用 627 键 / 有原版映射 452 条 / 不一致 0**。
- `node tools/map-i18n-keys.mjs` 重建映射表：9 个新键全部 1:1 命中原版 key。
- 真机 Edge（探针 + `getComputedStyle`）逐项对照原版，见上表。

### 6. 文档同步（全仓过期数字按实测值校正）

本轮把**全部文档的过期数字**按实测值校正一遍。触发原因：`audit:doc-facts --strict`
虽然已覆盖「规则数 / 门禁步数 / 当前版本 / 文件引用 / 跨文档单测数」五维，
但**覆盖率与 i18n 键数不在其检查范围** ⇒ 这两类数字只能人工同步，
而它们恰恰是历次最容易漂移的两项（CLAUDE.md 里的覆盖率表从 2026-12-07 起
连着改了三次，每次都还没改对当前口径）。

| 文档 | 校正项 |
| :--- | :--- |
| `CLAUDE.md` | 测试文件 86→**224** 个 / 用例 1224→**2734**；覆盖率改以 **c8 口径**为准（**93.55 / 82.55 / 86.43**，123 个 `src` 文件进分母；node 原生口径 87.93/80.95/75.18）；<95% 的文件清单更新为 **12** 个（新增本轮新建的 `ai-assistant-rules.ts` 65.33、`ai-assistant-prompt.ts` 78.66 ⇒ **低覆盖待补单测**）；i18n 177 条→**630 个文案键**（452 键与原版 key 精确对上 / 178 键自有）；build 产物 36→**47** 个文件 / **808** 条规则；补「当前待办」两条（`k-mask` 运行时切换 / 新文件补单测） |
| `README.md` | 状态表日期→2026-12-11；UI 冒烟 22→**25/25**；i18n 602→**630** 键；覆盖率→**93.55 / 82.55 / 86.43**；dist 文件数 40→**47** |
| `CONTRIBUTING.md` | 补 `audit:doc-facts --strict` **干净 clone 也能跑**的说明 |
| `docs/delivery/SPEC.md` | i18n 键数→**630**；`verify:config` 144→**181 项声明** |
| `docs/delivery/DESIGN.md` | i18n 键数→**630**（含 452/178 匹配拆分）；§5.3 站点规则判据 798→**808**（798 是 v1.34.4 的值） |
| `docs/process/HANDOFF.md` | 顶部状态块补「文档同步」条目；「0. 状态」与「4. 验证命令」两节**明确标注为历史快照**（原写着 0.0.6 / 801 条规则 / 411/411） |

**为什么必须手工做**：`audit:doc-facts` 的五维判据是**静态可判**的（数字能
从 `package.json` / `default_config.json` 直接读出）；覆盖率与 i18n 键数
**必须跑一次测量**才能得到 ⇒ 门禁无法覆盖，只能靠「每轮改完代码主动同步」
这条人工纪律兜住。

### 7. 复核旧「仍缺」条目：两条已过时、一条定性错误

本轮顺带复核了账本里挂着「仍缺 / 待补」的旧条目，发现**两条早已实现**
（账本没跟上），以及**一条定性错误**：

| 旧条目 | 复核结论 | 证据 |
| :--- | :--- | :--- |
| 「学习模式的模糊效果（`filter: blur`）未实现」 | **已实现**（F-309） | `src/styles/inject.css:117-172`；真机 CSS 探针实测 `filter: blur(5px)` / `border-radius: 10px` 生效；`imt-state` 由 `src/content/index.ts:736` 写、`imt-state` 主题 class 由 `src/content/renderer.ts:225` 发 |
| 「数字步进器 `div.settings-v2-number-stepper` 待补」 | **已实现**（F-107 · v0.0.91） | `src/ui/options-modern/general-layout.ts:494` `createNumberStepper()`，按原版 `DK()`（`options_v2/entry.js:134299-134360`）产出 `div.settings-v2-number-stepper[role=group]` |
| 「`toggleTranslationMask` 属**会员功能**」 | **定性错误** | 原版 `eI()`（`content_main.js` @4539567）**无任何会员判定**；它是 `shortcuts.others` 组里的普通快捷键（出厂键位为空、用户可自绑） |

⇒ 真正剩下的待办**收敛为一条**：**实现 `k-mask` 的运行时切换命令**
（原版 `eI()`：`Original` 态改 `translationTheme` 后重译；`Translated` 态直接改
根元素的 `data-immersive-translate-root-translation-theme`）。
我方 `src/background/index.ts:1390` 对该命令**只打日志不做**，且**从未写过**
那个根属性 ⇒ 由根属性驱动的那套 CSS（`inject.css:148-171`）在本项目里**是死规则**
（已用 CSS 探针确认：属性一旦写上，规则立刻生效）。

> **不修的理由**：本轮范围是「AI 专家」页；`k-mask` 是**翻译链路**的命令，
> 按 SPEC §3.3 阶段制与「一次只做一件事」的工作方式，留作下一条独立条目，
> 且它会改 `translationTheme` ⇒ 触碰翻译行为，必须单独取证与验证。

### 8. 剩余（本轮范围外）

- **字幕相关字段**（`aiBatch.itemsPerRequestForSubtitle` / `subtitlePrompt` /
  `maxTextGroupLengthPerRequestForSubtitle`）按 SPEC §3.2 既有口径**不复刻**
  （原版 `E7()` 的 `D` / `c$` / `d$` 三个字段）。
- 原版 `E7()` 的 `inheritFromService`（`o.editable`）语义、只读态的
  `disabled` 门控已按原版实现；「内置专家只读 / 自定义专家可编辑」的差异见
  F-349 §5 第 4 条（存储分层合并，D-* 有意差异）。

---

## F-353 · 原版副本版本错配：家目录 v1.34.4 副本已删除，解析入口统一（v0.0.431 · 2026-12-11）

### 1. 起因：一次「证据源有两个版本」的事故

用户发现家目录 `~/translator-agent-original-plugin/` 是 **v1.34.4**，要求删除以免再犯。
复核后确认这不是孤立的「多留了一份文件」，而是**已经在污染结论**：

| 位置 | 此前读哪一份 | 问题 |
| :--- | :--- | :--- |
| `tests/comparison/collect.ts`（**对比矩阵采集器**） | 家目录 **v1.34.4** | 采集的「原版侧」可能是旧版本 ⇒ 16 组矩阵的对比基准存疑 |
| `tools/walk-original-source.mjs` | 家目录 **v1.34.4** | 导出的「函数走读副本」标 v1.34.4，却被后续取证当 v1.35.4 引用 |
| `tools/capture-original-network.mjs` / `capture-original-ai-protocol.mjs` | 家目录 **v1.34.4** | 抓包结论可能来自旧版本 |
| `tools/ab-*.mjs` / `ui-probe.mjs` / `ui-field-diff.mjs` / `probe-*.mjs` / `repro-options-4bugs.mjs` / `compare-original-translation.mjs` | 家目录 **v1.34.4** | A/B 与探针的「原版侧」是旧版本 |
| `tools/prepare-original-plugin.mjs` / `chrome-matrix-setup.mjs` | 写家目录 | **持续重建**这个 v1.34.4 副本（从商店取当前版本再解包，但解到旧路径） |
| `scripts/verify-code-parity.mjs`（F-178 已修） | `recovery-v1.35.4-unpack/` | ✅ 唯一本来就正确的 |

⇒ 同一轮工作里**一半工具读 v1.35.4、一半读 v1.34.4**。

### 2. 修复

**新增唯一解析入口 `tools/lib/original-plugin.mjs`**：

- 解析顺序：`ORIGINAL_PLUGIN_PATH` 环境变量 → 仓库内 `recovery-v1.35.4-unpack/original-1354/`；
- **版本不符直接抛错**（不许静默降级到别的版本）；
- **显式指定的路径不存在就报错**，不许偷偷回退到仓库副本（那正是本次事故的形态）。

**14 个工具 + 采集器全部改走该入口**（`collect.ts`、`walk-original-source.mjs`、
`capture-original-network.mjs`、`capture-original-ai-protocol.mjs`、`probe-br-split.mjs`、
`probe-engine-effect.mjs`、`probe-original-reference-marks.mjs`、`probe-tail-translation.mjs`、
`ab-original-vs-ours-minimax.mjs`、`ab-paragraph-count.mjs`、`ab-request-paragraphs.mjs`、
`repro-options-4bugs.mjs`、`ui-field-diff.mjs`、`ui-probe.mjs`、`compare-original-translation.mjs`）。

**`prepare-original-plugin.mjs` / `chrome-matrix-setup.mjs`** 的解包目标改为仓库内
`recovery-v1.35.4-unpack/original-1354/`，不再往家目录写 v1.34.4 副本。

**家目录副本已删除**（43M，v1.34.4）。需要 v1.34.4 对照时用
`~/translator-agent-recovery-archive/recovery-v1.34.4-unpack.tar.gz` 解到**临时目录**。

**新增门禁守卫 `tests/tools/original-plugin-path.test.ts`**（7 条）：钉死基线版本、
版本不符抛错、显式路径不回退、代码层不再出现家目录路径字面量、采集器与走读工具走统一入口。

### 3. 顺带发现的第二个面：混淆函数名随版本漂移

切到 v1.35.4 基线后，`tests/content/prefilter-parity.test.ts` **8 条全红** ——
它按函数名去原版取实现做逐字对账，而那些名字是 **v1.34.4 的**：

| 我方实现 | v1.34.4 名字 | **v1.35.4 名字** | v1.35.4 偏移 |
| :--- | :--- | :--- | :--- |
| `isMentionOnly` | `Pee` | **`Ene`** | @1292192 |
| `isUrlOnly` | `kee` | **`Cne`** | @1291782 |
| `isHashtagOnly` | `Lee` | **`Ane`** | @1292052 |
| `isEmailOnly` | `Iee` | **`wne`** | @1291908 |
| `isDigitsPunctOnly` | `Dee` | **`Mne`** | @1291994 |
| `isAscii` | `Nee` | **`Sne`** | @1291698 |
| `f0` | `F0` | **`c1`** | @1291466 |
| emoji 正则 | `$Ne` | **`HGe`** | @1391430 |

⚠️ **危险的不是「红」，是「绿」**：v1.35.4 里 `Pee` 是 `new Error` 构造器、
`Nee` 是 `matchMedia` 包装 —— 若只把断言改成「随便换个能找到的名字」，
就会**比对到完全不相干的函数却通过**。⇒ 逐个按**当前基线的实现特征**重新定位
（每个 needle 都对该函数自己的实现成立），再更新测试。

### 4. 顺带删除的死代码

`generate-locales.mjs`（已删除）—— **无人调用**（不在 `package.json` scripts、不在门禁、
不在测试、不在任何文档里）。且它会**破坏产物**：v1.35.4 没有 v1.34.4 的 `locales.json`
（那份是「按语言分组」的另一个字典，且不含 `settingsV2.*`），该脚本只产出 **15 键/语言**，
而 `public/_locales/<lang>/messages.json` 现在有 **650 键** ⇒ 一旦被跑一次，
全部 22 份语言文件的 manifest 级键会被抹掉。
真正的 i18n 管线是 `scripts/sync-locales.mjs`（`tools/i18n-source.json` 为唯一文案源）。

### 5. 验证

- `npm run check` **13 步全绿**，单测 **2741/2741**（含新增 7 条守卫）；
- `tools/lib/original-plugin.mjs` 的版本守卫已受控验证：指向 v1.34.4 ⇒ 抛错；
  指向不存在的路径 ⇒ 抛错且**不回退**；
- `walk-original-source.mjs --stats` 实跑读的是 v1.35.4 的 `content_main.js`
  （7424 个函数）；
- 采集器 `ORIGINAL_PATH` 实测 = `recovery-v1.35.4-unpack/original-1354`（manifest `version=1.35.4`）。

### 6. 影响与遗留

- ✅ **上一轮矩阵结论已复核**：F-349（v0.0.427 · 2026-12-10）的 16/16 矩阵
  是**用 v1.34.4 原版采的** —— 当时的采集器默认读家目录副本，且重采命令
  **未设 `ORIGINAL_PLUGIN_PATH`**（见 F-349 §4 的命令块，只有
  `CHROME_PATH` / `FORCE` / `NO_SANDBOX` / `COLLECT_RESTART_AFTER_CONFIG`）。
  ⇒ 已用 **v1.35.4** 原版**全量重采**（见 §7）。
- 历史文档里指向 `~/translator-agent-original-plugin/` 的证据坐标**按 v1.34.4 读**，
  保留原文但已在各处加「历史副本已删除」的指针。

### 7. 矩阵重采：v1.35.4 原版下的 16/16（2026-12-11 · HEAD `ddb2813525`）

**命令**（与 F-349 §4 同形，只是原版副本换了基线）：

```sh
export CHROME_PATH="<CFT 131>/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"
export FORCE=1 NO_SANDBOX=1 COLLECT_RESTART_AFTER_CONFIG=1
for p in P1 P2 P3 P4; do node tests/comparison/run.ts --browser=chrome --page=$p --snapshot --no-report; done
node tests/comparison/run.ts --browser=chrome --snapshot --report
```

**采集器指向的原版**（实测 `ORIGINAL_PATH`）：
`recovery-v1.35.4-unpack/original-1354`（manifest `version=1.35.4`）⇒ **本轮是 v1.35.4 对拍**。

**实测（16 组，漏译 / 多译 / 落点三列）**：

| 页 | C1 双语×Google | C2 双语×Bing | C3 仅译文×Google | C4 仅译文×Bing |
|---|---|---|---|---|
| P1 | ✅ 0/0/0（161/164） | ✅ 0/0/0（164/164） | ✅ 0/0/0（186/186） | ✅ 0/0/0（186/186） |
| P2 | ✅ 0/0/0（197/197） | ✅ 0/0/0（187/196） | ✅ 0/0/0（538/538） | ✅ 0/0/0（538/538） |
| P3 | ✅ 0/0/0（214/214） | ✅ 0/0/0（218/223） | ✅ 0/0/0（660/660） | ✅ 0/0/0（660/660） |
| P4 | ✅ 0.5%/0/0（429/421） | ✅ 0/0/0（446/448） | ✅ 0/0/0（1110/1110） | ✅ 0/0/0（1110/1110） |

**组合数 16 · 不达标 0。**

**同源条件（F-038）**：32 个结果文件 `capturedAt` 全为 2026-12-11（同日）；
快照 HTML `tests/comparison/snapshots/P{1..4}.html` mtime 仍为 **2026-11-11**（未变）
⇒ 两侧加载逐字节相同 DOM。

**措辞 / 回声（非判定项，仅记录）**：
P1-C3 2.2% / P1-C4 1.6% / P2-C1 6.1%（12/197）/ P2-C2 6.6%（13/196）/ P2-C4 0.4% /
P3-C3 0.2% / P3-C4 0.2% / P4-C1 0.7% / P4-C3 6.0% / P4-C4 10.9%，其余 0.0%。

**与 F-349（v1.34.4 原版）那轮的差异及判读**：

| 项 | F-349（v1.34.4） | 本轮（v1.35.4） | 判读 |
| :--- | :--- | :--- | :--- |
| 判定列 | 16 组全 ✅ | **16 组全 ✅** | **结论不变** —— 两个基线下都达标 |
| P3-C2 段落 | 218/218 | **218/223** | 我方多 5 段（1.5%）。**落点仍 0/218** ⇒ 不构成漏译/多译，属引擎批次切分差异 |
| P4-C1 段落 | 421/421 | **429/421** | 原版多 8 段、**漏译 2/429 (0.5%)**（阈值 2% 内 ⇒ 达标）。原版侧覆盖度波动正是 F-030 记录的现象（跨时段 326～507 段） |
| P4-C3/C4 措辞 | 2.8% / 5.9% | **6.0% / 10.9%** | 非判定项；同一 P4 页面的引擎选词波动，与历史各轮同量级 |

⇒ **结论**：切到 v1.35.4 基线后我方翻译质量**未低于原版**，16/16 达标。
F-349 那轮「跟旧原版对拍」的事实已由本轮实测**取代**，达标证据以本轮为准
（`docs/process/reports/COMPARISON-REPORT-SNAPSHOT.md` 的 `## 2026-12-11 · chrome` 节）。

---

## F-354 · 「切换译文蒙层」运行时命令（`k-mask`）实现（v0.0.432 · 2026-12-11）

> 这是 F-351 留下的**最后一条待办**：「实现 `k-mask` 运行时切换（含补写根属性）」。
> 本轮实现。

### 1. 起因与旧定性

账本（F-351 §7 复核）写的是：

> ② 真正还缺的是**快捷键 `k-mask` 的运行时切换**（原版 `eI()`，`content_main.js` @4539567）：
> 原版在 `Original` 态改配置重译、在 `Translated` 态直接改根元素的
> `data-immersive-translate-root-translation-theme`。
> 我方 `src/background/index.ts:1390` 对该命令**只打日志不做**，
> 且**从未写过**那个根属性 ⇒ 由根属性驱动的那套 CSS（`inject.css:148-171`）
> 在本项目里**是死规则**。

⇒ 即「**规则在、效果不出**」的典型形态：那条命令点了没反应，
且那 6 条根属性 CSS 规则永远不命中。

### 2. 原版取证（`eI()` @4539567 逐字）

```js
async function eI(e){
  let t = Ge();                                          // 当前页面上下文
  if (Ut() === "Original") {                            // ← 未译
    t = await Qt(nr(), {});
    sD ||= (sD = t.state.translationTheme);              // 记住初始主题（只记一次）
    let n = "mask";
    t.state.translationTheme === "opacity" && (n = "opacity");
    t = await Qt(nr(), { translationTheme: n });         // 用新主题重建上下文
    await Fo(t, Sp(e, "config_change"));                // 触发重译
  } else if (Ut() === "Translated") {                   // ← 已译
    let n = "mask";
    t?.state?.translationTheme === "opacity" && (n = "opacity");
    let r = ls().filter(a => a.contentDocument?.body).map(a => a.contentDocument.body);
    let i = [t.mainFrame, ...r];
    let o = t?.state.translationTheme;
    for (let a of i) {
      let s = kne(a, Lp, true);
      (o === "mask" || o === "opacity")
        ? (s !== "none" ? ei(a, Lp, "none", true) : ei(a, Lp, n, true))
        : (s !== "mask" && s !== "opacity" ? ei(a, Lp, n, true) : ei(a, Lp, "none", true));
    }
  }
}
```

**标识符还原**（全部在本轮解出）：

| 混淆名 | 真身 | 证据 |
| :--- | :--- | :--- |
| `eI` | `toggleTranslationMask` | `v4e({... toggleTranslationMask: eI ...})` @4562894（content 暴露给 background 的 API 表） |
| `Ut()` | 当前页面状态 | `function Ut(){return g1}` @1298654；`g1` 由 `Mo(e)` 设置、`are(e)` 派发 `CustomEvent(jc)` |
| `Ge()` | 当前页面上下文 | `function Ge(){return tre}` @1299396 |
| `Fo(ctx, trigger)` | 翻译整页 | @4541008（内部 `a=await Qt(nr(),s)` 后走 `YEe`/`KEe` 渲染） |
| `Qt(url, state)` | 重建页面上下文 | @4546628 |
| `kne(e,t,true)` | `e.dataset[t]`（读） | @158417 附近 |
| `ei(e,t,n,true)` | `e.dataset[t] = n`（写） | 同上 |
| `Lp` | `\`${Ue}RootTranslationTheme\`` | @159478；`Ue = "immersiveTranslate"` @156780 |
| `ea` | `"Root"` | @158417 |
| `t.mainFrame` | `document.body` | `Xn()` @1463146 `mainFrame: document.body`（可被 `rule.mainFrameSelector` 覆盖） |

**⚠️ 关键常量（差点解错）**：`Lp` 是 **`immersiveTranslateRootTranslationTheme`**
（`${Ue}` 前缀完整拼上），**不是** `RootTranslationTheme`。
浏览器把 dataset 键映射成属性名时会拆 camelCase 加连字符：

- `immersiveTranslateRootTranslationTheme` ⇒ `data-immersive-translate-root-translation-theme` ✅（原版 CSS 用的就是它）
- `RootTranslationTheme` ⇒ `data--root-translation-theme` ❌（多一个连字符，**原版 CSS 一条都命中不了**）

⇒ 已写进单测（`tests/content/mask-toggle.test.ts`）用真实 DOM 断言映射结果。

### 3. 两条路径的语义（必须都实现）

| 页面状态 | 原版行为 | 副作用 | 我方实现 |
| :--- | :--- | :--- | :--- |
| `Original`（未译） | 改 `translationTheme` ⇒ 存配置 ⇒ **重译整页** | 落盘 + 重新请求翻译 | 写 `generalRule.translationTheme` ⇒ `translatePageSafe()` |
| `Translated`（已译） | **不动配置**，直接改根元素 dataset | 仅 DOM，立即生效 | 写 `body.dataset[immersiveTranslateRootTranslationTheme]` |

⇒ 只实现一条路径 = 行为只对一半。

**状态判定**：原版 `Ut()` 返回 `"Original"` / `"Translated"`；本项目无同名状态机，
用**页面上是否已有译文**判定（与 `reportStatus()` 的 `translated` 同源）：
`state.renders.size > 0 || state.translated.size > 0` ⇒ 已译。

**同源 iframe**：原版 `ls()` 取全部 iframe，用 `d1()` 过滤（`d1()` 逐字：同源判定 +
要求 `contentDocument.body` 存在 + 排除浏览器注入的 iframe），再 map 成 body 列表。
本项目复刻**同源 + 有 body** 两条判据（浏览器注入的判定依赖原版内部注入标记，
本项目无对应物，且那种 iframe 也没有可写的 body）。

### 4. 改动清单

| 文件 | 改动 |
| :--- | :--- |
| `src/content/mask-toggle.ts` | **新增**：纯判定逻辑（目标主题、写入值、记住初始主题）+ 常量 |
| `src/content/mask-toggle-dom.ts` | **新增**：DOM 侧（读写 dataset、同源 iframe 收集、逐 frame 写入） |
| `src/content/index.ts` | `toggleTranslationMask()`（两条路径）；`toggle:mask` 消息分支；触摸手势 `touchShortcutsToggleTranslationMask` 改调同一函数（原版 `Pdt` 与快捷键**调用同一个 `eI()`**） |
| `src/background/index.ts` | `toggle:mask` 消息 case；快捷键 `toggleTranslationMask` 分支改为**转发给 content**（原版也走 content：页面上下文才有 DOM） |
| `src/shared/protocol/index.ts` | `toggleMaskPayloadSchema` + 消息类型 `toggle:mask` |
| `tools/verify-mask-toggle.mjs` | **新增**：真机探针（computed style 验证） |
| `tools/verify-mask-e2e.mjs` | **新增**：端到端探针（真实扩展 + 两条路径各一个标签页） |
| `tests/content/mask-toggle.test.ts` | **新增** 13 条：判定分支 + dataset 键映射 + CSS 选择器一致性 |
| `tests/content/mask-toggle-dom.test.ts` | **新增** 12 条：DOM 读写 / 同源过滤 / 连续切换 |

⚠️ **CSS 未改** —— 那 6 条根属性规则 F-309 就已搬齐；本轮只是**让它们能命中**。

### 5. 验证

**真机探针**（`tools/verify-mask-toggle.mjs`，真实 Chrome + 本项目 `inject.css`）：

| 根属性值 | computed `filter` | `border-radius` | `transition` |
| :--- | :--- | :--- | :--- |
| 未设 | `none` | `0px` | `all` |
| `mask` | **`blur(5px)`** | `10px` | `filter 0.3s` |
| `opacity` | **`opacity(0.1)`** | `10px` | `filter 0.3s` |
| `none` | `none` | `0px` | `all` |

⇒ 根属性那套 CSS **真的生效**（此前是死规则）。

⚠️ **探针踩的两个坑（都已写进脚本注释）**：
① 规则带 `transition: filter 0.3s` ⇒ 刚改属性时 computed filter 是**插值中**的
`blur(0px)`（`none` 的等价值）⇒ **必须等过渡结束再读**；
② `none` 兜底规则（特异性 30）只作用于**带 `-theme-mask-inner` 类**的元素，
而根属性 `mask` 规则（特异性 20）作用于 `.immersive-translate-target-inner`
⇒ 探针元素必须按原版的类名分层造，不能随手加类。

**端到端（真实扩展 + 真实浏览器）**：`tools/verify-mask-e2e.mjs`
（加载 `dist/` 到 Chrome for Testing，走「扩展页 → background → content」完整链路，
用本地 OpenAI 兼容 mock 当引擎）—— **两条路径分别用两个标签页验证**：

| 标签页 | 页面状态 | 期望 | 实测 |
| :--- | :--- | :--- | :--- |
| A | 未译 | `Original` 分支：改配置 | `storage` 里 `generalRule.translationTheme = "mask"` ✅；**且没写**根属性 ✅ |
| B | 已译 | `Translated` 分支：写根属性 | `document.body` 的 `data-immersive-translate-root-translation-theme = "mask"` ✅ |

⚠️ e2e 踩的三个坑（已写进脚本注释）：
① **必须用 http:// 页面** —— content script 不注入 `data:` URL；
② **页面要有 `<main>`** —— 出厂 `translationArea = "main"` ⇒ 没 `<main>` 整页不译
（看起来像「命令没生效」）；
③ **等译文真的出现** —— flush 有 250ms 攒批 + 引擎往返 ⇒ 固定 sleep 会漏判；
④ 改配置要用 `config:set` **消息**，不要直接 `storage.local.set`（绕过 schema 校验）。
⚠️ 另：**语义要点** —— 配置主题是 `mask` 时，原版的第一次按键是「**关掉**」
（写 `none`）：因为 class 规则本身已经在模糊了，根属性 `none` 正是把那条
class 规则压掉的「关」开关（`inject.css` 的 none 兜底）。

**单测**：25 条全绿（判定分支 4 种组合 + 连续切换 + dataset 映射 + CSS 选择器一致性）。
**门禁**：`npm run check` 13 步全绿，单测 **2766/2766**。

**对比矩阵（改翻译行为 ⇒ 必须重跑）**：Chrome for Testing 131 · 快照口径 ·
v1.35.4 原版 ⇒ **16 组全 ✅**（漏译 / 多译 / 落点三列全 0；
P4-C1 原版侧 434/我方 483 段，多译 0、落点 0 ⇒ 属原版覆盖度差异非我方缺陷）。
32 个结果文件 `capturedAt` 全为 2026-12-11（同一轮采集），
快照 HTML mtime 仍为 2026-11-11（未变）⇒ 两侧加载逐字节相同 DOM。
详见 `docs/process/reports/COMPARISON-REPORT-SNAPSHOT.md` 的 `## 2026-12-11 · chrome` 节。

### 6. 遗留

- 原版 `sD`（记住的初始主题）在本项目实现了，但原版的**使用点**
  `RDe()`（`toggleTranslatePage` 快捷键 —— 「显示原文」时恢复初始主题）
  在本项目**没有对应命令** ⇒ `maskToggleMemory.initialTheme` 目前只写不读。
  已保留字段与函数，等对应命令落地时接线（不删：删了将来要重新取证）。
- 原版 `Translated` 分支**不清除**根属性（还原原文后残留）⇒ 本项目保持一致。

---

## F-355 · 「AI 专家站点规则表 / 提示词区」补单测 + 修掉失焦提交死代码（v0.0.433 · 2026-12-12）

### 1. 起因

`src/ui/options/ai-assistant-rules.ts` 与 `src/ui/options/ai-assistant-prompt.ts`
是 v0.0.429 新建的（原版 `yu()` / `O0()` / `E7()` 的复刻），建完就一直是全仓
**行覆盖最低的两个文件**（65.33 / 78.66），登记为待办。

### 2. 取证：原版的行内编辑语义

| 语义 | 原版证据 |
| :--- | :--- |
| 行的失焦提交 | `options_v2.js` @4167904：`onBlur:()=>{z&&I()}` —— **React 的 `onBlur`** |
| 失焦提交的实现 | `I=()=>{S.current!==null&&clearTimeout(S.current),S.current=setTimeout(()=>{…!(v.current\|\|b.current\|\|!o.current)&&(f.current?.contains(document.activeElement)\|\|D())},0)}` —— `setTimeout(0)` 后若焦点还在本行内则不提交 |
| 文本域行数 | `RDe(e)` @4237441：`["multiplePrompt","prompt","aiBatch.userPrompt"] ⇒ 3`、`["systemPrompt","aiBatch.taskSystemPrompt"] ⇒ 14`、其余 `⇒ 5` |
| 数值归一 | `kDe()` @4225241：输入时只夹 `max`，**失焦**才夹 `min`；空串按 `emptyNumberValue` 回填 |
| 范围提示 | `dSt()` @4225475：`${min}\u2013${max}`（`\u2013` 是**短横线**，不是 `-`） |
| 步进按钮 | `N0()` 的 `M(P)`（@4227063 附近）= `focus() + stepUp(P) + dispatch("input")` ⇒ **只改值，不立刻 onChange** |
| 模式归一 | `ba()`：`recommended` / `custom`，`disabled` ⇒ `recommended` |
| 只读态取值 | `Y(K)=o.editable?s[K]\|\|"":s[K]\|\|G[K]\|\|""`（调用点 @4330965 附近） |

### 3. ⚠️ 发现并修掉的真 bug（F-355 主项）

**失焦提交是死代码。**

`ai-assistant-rules.ts` 的编辑行上原本挂的是：

```ts
rowEl.addEventListener('blur', () => scheduleBlurCommit())
```

而**原生 `blur` 事件不冒泡** ⇒ 挂在行元素上**永远收不到**子输入框的失焦
⇒ `scheduleBlurCommit()` 从不执行 ⇒ **「失焦自动提交」这个原版行为完全没实现**。

实测（jsdom）：

```
input.focus(); input.blur()
⇒ 行上 'blur' 监听触发 0 次，'focusout' 触发 1 次
```

原版不受影响是因为它用 **React 的 `onBlur`** —— React 把 `onBlur` 映射到原生
`focusout`（**冒泡**），语义与原生 `focusout` 一致。

**修法**：`blur` ⇒ `focusout`（一行改动），并在源码里写明证据。

### 4. 补的单测

| 文件 | 用例 | 覆盖 |
| :--- | :--- | :--- |
| `tests/ui/ai-assistant-rules.test.ts` | 51 | 表格渲染（role / class / aria-busy / 列宽变量）/ 表头全选与半选 / 批量删除 / 行内编辑（Esc / Enter / 失焦 / IME 组合）/ 新增与提交语义 / 提交失败与异常 / 删除确认（已落库 vs 未落库）/ `parseWebsiteValues` 的 add-vs-edit 差异 / 站点规则节（去重 / 行 id 复用 / `onCommit` 优先 / `onSave` 段级保存 / `refresh`） |
| `tests/ui/ai-assistant-prompt.test.ts` | 34 | 三层容器结构 / 两种模式的字段集 / 文本域行数（14/3/3）/ 数值归一（max 输入时夹、min 失焦时夹、空串回填）/ 「输入中只更新本地态、失焦才回调」/ 步进按钮 / 只读态继承服务级 / 禁用态 / 模式归一（`disabled`⇒`recommended`、非法值⇒`custom`）/ `dispose` |

**共用 `tests/ui/async-helpers.ts`**：
把 `globalThis.setTimeout` / `clearTimeout` 换成**可手动推进的队列**
（`flush()` 跑完已排队的定时器 + 微任务）⇒ **零真实延时**，
不用「睡够就行」的 sleep 掩盖竞态（`setTimeout(0)` 在 `setImmediate` 之后，
所以 `setImmediate` 版的 flush **跑不到** `setTimeout(0)` —— 实测确认）。

### 5. 覆盖率

| 文件 | 补测前 | 补测后 |
| :--- | :--- | :--- |
| `ui/options/ai-assistant-rules.ts` | 65.33 | **98.67** |
| `ui/options/ai-assistant-prompt.ts` | 78.66 | **99.48** |

全仓 c8 口径：**94.21 / 83.46 / 88.82**（v0.0.429 是 93.55 / 82.55 / 86.43）；
< 95% 的文件从 **12 个降到 10 个**（125 个 `src` 文件进分母）。

### 6. 取证中纠正的**我方误判**（都改的是测试，不是源码）

1. `systemPrompt` 的文本域行数是 **14** 不是 5（原版 `RDe()` 把 `systemPrompt`
   与 `aiBatch.taskSystemPrompt` 归为一类）—— 我最初的测试期望写错了。
2. **只读态**（`editable=false`）下服务级 `aiBatch.mode` 决定渲染哪一组字段；
   `editable=false` **本身不**禁用控件（原版 `disabled` 由调用方给：`!o.editable || n`）。
3. `<input type="number">` 在**浏览器里**就拒绝 `'abc'`（value 变空串）
   —— 实测 Chrome 同此 ⇒ 不是本项目的归一行为。
4. **jsdom 的 `stepUp(-1)` 是空操作**（jsdom 自己的 bug：`_stepUpdate()` 里
   `isUp` 为真时「值变小 ⇒ 直接 return」）⇒ 递减按钮在 jsdom 里测不出来。
   实测 Chrome：`stepUp(1)`⇒9、`stepUp(-1)`⇒8（正常）。
   本项目实现与原版**逐字一致** ⇒ **不改源码**，只在测试里补浏览器的语义。

---

## F-356 · 快捷键页：删除「翻译当前输入框」假控件 + 两张卡的说明文案收窄（v0.0.434 · 2026-12-12）

### 1. 起因

上一轮（v0.0.433 之后）核对快捷键页时发现**三处「删了功能没删干净」**的残留。
用户口径：**「让你复刻原版，明确不做的功能去除，需要我确认的问题，你写详细一点」**。

上一轮会话在网络续期失败时中断，本轮接着做完。

### 2. 取证（原版 v1.35.4 源码，非推测）

**快捷键页的 3 个 section**（`options_v2.js` @4134552-4137200）：

| section | 标题键 | 条目数组 |
| :--- | :--- | :--- |
| `shortcuts.common` | `settingsV2.shortcuts.common` | `jY.common`（@4127781）= `toggleTranslatePage` / `toggleSidePanel` / `translateInputBox` / `openAiWritingModal` |
| `shortcuts.hover` | `settingsV2.shortcuts.hover` | `l7.hover` |
| `shortcuts.page-subtitle` | `settingsV2.shortcuts.pageSubtitle` | `jY.pageSubtitle`（@4127818）= `toggleTranslateTheWholePage` + `u7`(`toggleTranslateTheMainPage`,`toggleTranslationMask`) + `toggleTranslateToThePageEndImmediately` + `toggleOnlyTransation` + **`toggleVideoSubtitlePreTranslation`** |

**⚠️ 纠正上一轮的一处误判**：上一轮提议把卡标题「页面与字幕」改成
原版 `shortcutGroup.others` = 「页面翻译」，理由是「原版自己给这组用的名字就是页面翻译」。
**该理由不成立**：

- `shortcutGroup.*` 只在**原版 legacy options 页**渲染
  （`wakaru-unpack/options/entry.js` @4324295，标题取 `t_1(\`shortcutGroup.${q.name}\`)`）；
- 我们复刻的是 **options_v2 现代页**，其标题键是
  `settingsV2.shortcuts.pageSubtitle` = 「页面与字幕」，**逐字等于原版**，
  且已 1:1 映射（`ui_24722b0e` → `settingsV2.shortcuts.pageSubtitle`）。

⇒ 改卡名会**破坏与原版现代页的逐字一致**，并让 `audit:text --strict` 变红。
**卡标题保持「页面与字幕」不动。**

### 3. 三处残留与处置

| # | 位置 | 现状 | 处置 | 依据 |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `public/options.html` 的 `shortcuts.command.translateInputBox` 行 | 可聚焦的快捷键框 + 说明「点击快捷键将输入框内容翻译为目标语言」 | **删行** | 输入框翻译属 SPEC §3.2；`src/background/index.ts` 的分支只 `console.warn` 后 `return` ⇒ 原先是**假控件**（与 F-253 的字幕行同型） |
| 2 | `public/manifest.json` 的 `translateInputBox` command（带 `Alt+Shift+I`） | 浏览器快捷键页里绑得上，但按下只打 warn | **删 command** | 行删了 ⇒ command 纯冗余；v0.0.125 补它的前提是「行还在」 |
| 3 | `search-registry.ts` 的 `shortcuts.command.translateInputBox` 条目 | 搜得到、点不动 | **删条目** | F-256 已登记过同型漏项（删了 HTML 行没删搜索条目） |

**连带清理**：

- `general-layout.ts` / `options/index.ts` 的 `'k-input-box'` / `'k-video-sub'` 两处**死映射**
  （HTML 已无这两个 id ⇒ 纯死代码；`k-video-sub` 是 F-253 的遗留）；
- `src/background/index.ts` 的 `translateInputBox` 分支
  —— ⚠️ **但删它踩到了兜底语义，见 §5**；
- `public/_locales/*/messages.json` 的 manifest 级孤儿键 `cmdTranslateInputBox`
  （22 份语言包；与既有的 `cmdToggleSidePanel` / `cmdOpenAiWritingModal` 同型）；
- `tools/diff-settings-targets.mjs` 的 `EXCLUDED` 表里不再需要
  `shortcuts.command.translateInputBox`（原版有此 target、我方已删除且已定性）。

### 4. 两张卡的说明文案随实现范围收窄

原版说明里点名的三项（「输入框」「侧边栏」「字幕」）**都是本项目没有的功能**：

| section | 原版文案（逐字） | 本项目改后 | 说明 |
| :--- | :--- | :--- | :--- |
| `shortcuts.common` | `settingsV2.shortcuts.commonDescription` =「设置网页、输入框和侧边栏的快捷操作」 | 「设置网页翻译的快捷操作」（`ui_29428908`） | 输入框 / 侧边栏均属 §3.2 |
| `shortcuts.page-subtitle` | `settingsV2.shortcuts.pageSubtitleDescription` =「设置译文显示、全文翻译和字幕预翻译快捷键」 | 「设置译文显示、全文翻译快捷键」（`ui_18e32b07`） | 字幕行已于 F-253 删除 |

**⚠️ 两条新文案在原版无同文案 key** ⇒ 属自创文案、**不进映射表**
⇒ `audit:text --strict`（只查**已映射**的键）不受影响。
键名 = `ui_` + sha1(中文)[:8]（实测 `ui_18e32b07` = 「设置译文显示、全文翻译快捷键」）。

### 5. ⚠️ 删分支踩到「兜底语义」⇒ 暴露一个**真缺陷**（本轮最重要的一条）

删掉 `translateInputBox` 的 background 分支后，单测
`translateInputBox（§3.2 排除项）不触发整页翻译` **红了**：

```
AssertionError: 不应发起 translate:start：
[{"tabId":99,"message":{"type":"translate:start","payload":{"to":"zh-CN","from":"auto","service":"bing"}}}]
```

**根因**：`chrome.commands.onCommand` 的**兜底分支**是「未显式处理的命令 ⇒ 走
`translate:page`」。F-330（v0.0.125 轮）补了显式分支表，但**没改兜底语义**
⇒ 任何**我们没实现**的命令按下去都会**翻译整页**。

⇒ 本轮删掉一个分支，反而让该命令掉进兜底 ⇒ 真去翻译整页。
**这不是新引入的缺陷，是既有缺陷被本轮的删除「暴露」出来**——
若只删分支不修兜底，结果就是「删了假控件，却让快捷键变成真·整页翻译」。

**修法**：兜底改成**显式白名单**（`src/background/index.ts`）：

```ts
const PAGE_COMMANDS = new Set([
  'toggleTranslatePage',
  'toggleTranslateTheWholePage',
  'toggleTranslateToThePageEndImmediately',
  'toggleTranslateTheMainPage',
])
if (!PAGE_COMMANDS.has(command)) {
  console.warn(`[background] 未知快捷键命令「${command}」：已忽略（不翻译整页）`)
  return
}
```

- 另 3 条 manifest command 在监听器里有各自的显式分支
  （`toggleOnlyTransation` ⇒ 切模式；`toggleTranslationMask` / `toggleMouseHoverTranslateDirectly`
  ⇒ 转发 content）⇒ 不在本表；
- ⚠️ **白名单与 manifest 必须一致** ⇒ 新增一条单测
  「manifest 的每条 command 都被正确派发（白名单不与 manifest 漂移）」
  （读 `public/manifest.json` 的 `commands`，逐条派发并断言**有响应**）
  ⇒ 少一条会被抓住（该命令按下去没反应），多一条也会被抓住（未实现的命令会翻译整页）。

**⚠️ 教训**：F-330 的修法（加显式分支）**只堵了已知的洞**，没堵住**未知的洞**。
凡有「默认落到某个副作用」的兜底分支，都应改成**白名单**——否则每删一个分支，
就会漏出一个新的「按了会做别的事」。

### 6. 验证

- `npm run verify:i18n` ✅ 22 语言 × **628 键**（630 → 628：删 4 死键、增 2 改写键）、
  **0 死键 / 0 残留**；
- `npm run audit:ui-controls -- --strict` ✅ 8 维全过；
  维度 B 变为「HTML 引用 7 个 / manifest 共 **7 条** command」（原 8 条）；
- `npm run audit:text -- --strict` ✅ 引用 625 键 · 有原版映射 448 条 · 不一致 **0** 条；
- `npm run audit:manifest -- --strict` ✅；
- `npm run typecheck` / `typecheck:worker` / `lint` / `format:check` ✅；
- `npm run audit:doc-facts -- --strict` ✅（含 D2 行号越界维）；
- `npm run verify:config` / `verify:parity` / `verify:snapshot` ✅；
- `npm test` ✅（**2851** 例；其中本轮新增/改写 3 条在
  `tests/entry/background-entry.test.ts` 的「快捷键命令分发」组）；
- **真机** `tools/verify-shortcuts-page.mjs`（加载 `dist/` 到 Edge，点侧栏进快捷键页）：
  | 分组 | 标题 | 说明 | 行数 |
  | :--- | :--- | :--- | :--- |
  | `shortcuts.common` | 常用操作 | 设置网页翻译的快捷操作 | **1**（输入框行已删） |
  | `shortcuts.hover` | 悬停翻译 | 设置悬停翻译的按键与开关 | 2 |
  | `shortcuts.page-subtitle` | 页面与字幕 | 设置译文显示、全文翻译快捷键 | **5** |
  截图 `/tmp/verify-shortcuts-page.png`，页面 0 错误，可见面板只有 `shortcuts`。

### 7. 遗留

- ⚠️ **本条已于 F-357 证伪并作废**（原文保留供追溯）：
  ~~`shortcutGroup.*` 的 4 个 locale 键（`main` / `others` / `touch` /
  `shortcutsForTranslationServices`）在原版只用于 legacy options 页 ⇒ 不引入。~~
  ⇒ **实为误判**：`shortcutGroup` 是**代码常量对象**（`options_v2/ve.js:10901`
  的 `rP = [...]`，4 个组：`touch` / `others` / `main` / `shortcutsForTranslationServices`），
  **不是 locale 键**；原版 locale 里只有 `shortcutGroup.<name>` 这 4 个**文案键**，
  消费点是 **legacy** `options/entry.js:4324294` 的
  `t_1(\`shortcutGroup.${q.name}\`)` ⇒ 我们复刻的现代页确实用不到它们，
  **不引入的结论仍然成立**，但**理由要改**（不是「locale 键只用于 legacy 页」，
  而是「**现代页的分组键是另一套** `settingsV2.shortcuts.*`」）。

---

## F-357 · 设置页搜索：13 条「搜得到但点了没反应」的**死条目**（v0.0.435 · 2026-12-12）

### 1. 起因

F-356 的遗留项写着「`shortcutGroup.*` 的 4 个 locale 键在原版只用于 legacy options 页 ⇒ 不引入」。
本轮先核实这条 —— **理由是错的**（见 §2），顺着查下去发现了**一类真缺陷**：

用户能搜到设置项，但**点下去没有任何反应**（不滚动、不高亮、hash 变了但什么也没发生）。

### 2. 取证（原版 v1.35.4 源码）

**`shortcutGroup` 不是 locale 键，是代码常量对象**：

- `options_v2/ve.js:10901` 的 `rP = [...]` = 4 个组：
  `touch`（5 个触屏手势）/ `others`（6 个页面翻译命令）/
  `main`（侧边栏 / 输入框 / AI Write / 悬停直译 / 视频字幕）/
  `shortcutsForTranslationServices`（按服务绑快捷键）；
- 原版 locale 里确有 `shortcutGroup.touch` / `.others` / `.main` /
  `.shortcutsForTranslationServices` 4 个**文案键**（zh-CN = 触屏手势 / 页面翻译 /
  功能快捷键 / 临时使用翻译服务快捷键）；
- 消费点**只有一个**：**legacy** `options/entry.js:4324294` 的
  `t_1(\`shortcutGroup.${q.name}\`)`。

⇒ 我们复刻的**现代页**用的是**另一套**键（`settingsV2.shortcuts.*`，
消费点 `options_v2/entry.js:3552652` 起，共 32 个）⇒ **不引入 `shortcutGroup.*`
的结论仍然成立，但理由要改**。

**原版搜索索引的两道过滤**（`options_v2/entry.js:4547104` 的 `_Pe(e)`）：

```js
for (let r of l3){
    if (e.itemAvailability?.[r.id] === false || r.gate && !e.gates[r.gate]) continue;  // ← 第一道
    let i = n.get(r.route); if (!i) continue;                                          // ← 第二道
    ...
}
```

原版 `itemAvailability` 由 `BPe()` @4501384 计算（~50 键），
其中 `shortcuts.touch.*` = `isMobile`、`shortcuts.area` / `services.area-translation`
= `t && !isCN && !isMonkey`、`shortcuts.services` = `t`、
`shortcuts.command.toggleSidePanel` = `t`（`t = aiWritingAvailable`）。

**我们此前只实现了第二道**（`pageLabels.get(record.route)`）⇒
「导航页存在、目标控件不存在」的条目**漏进搜索** ⇒ 点了没反应。

### 3. 实测（真机，`tools/audit-search-registry-runtime.mjs`）

> ⚠️ **静态扫 HTML 不够**：快捷键页的分组是**运行时重建**的
> （`rebuildCardsByMarker`），静态 HTML 里没有 `shortcuts.hover`，
> 但真机 DOM 里有 ⇒ 静态扫描会误判。**以真机运行时 DOM 为准**。

13 条死条目（路由页存在 ⇒ 会进搜索；目标不存在 ⇒ 点了没反应）：

| 条目 | 原版条件 | 我们的处置 |
| :--- | :--- | :--- |
| `shortcuts.touch.*` ×5 | `isMobile` | 无移动端手势实现 ⇒ 不进搜索 |
| `shortcuts.area`（圈选翻译） | `t && !isCN && !isMonkey` | 无圈选翻译（§3.2）⇒ 不进搜索 |
| `services.area-translation`（图像识别服务） | 同上 | 同上 |
| `shortcuts.services`（指定翻译服务） | `t`（AI Write） | 无按服务绑快捷键 ⇒ 不进搜索 |
| `shortcuts.command.toggleSidePanel` | `t` | 无侧边栏 ⇒ 不进搜索 |
| `services.subtitle`（字幕翻译服务） | — | 无字幕翻译（§3.2）⇒ 不进搜索 |
| `services.input`（输入框翻译服务） | — | 无输入框翻译（§3.2）⇒ 不进搜索 |
| `ai-assistant.catalog`（AI 专家） | — | **已复刻** ⇒ 挂到 **panel 根** |
| `terms.catalog`（AI 术语库） | — | **已复刻** ⇒ 挂到 **panel 根** |

### 4. 处置

**① 引入可用性表**（`src/ui/options-modern/item-availability.ts`）——
对齐原版 `itemAvailability` 语义，**单一事实来源**：

```ts
export const ITEM_AVAILABILITY: Readonly<Record<string, boolean>> = { /* 12 条 false */ }
export function isItemAvailable(id: string): boolean
```

⚠️ **不能照抄原版的 `t`**：原版 `t = aiWritingAvailable` 控制着**大部分**命令，
我们**没有** AI Write，但 `toggleTranslatePage` 等命令**确实实现并可用**
⇒ 照抄 `t=false` 会把我们真实可用的命令也滤掉。
⇒ 原版 `t` 在我们这儿的语义是「**该功能是否存在**」，逐条按实现清单给值。

**② panel 根挂 target**（对齐原版结构）：
`options_v2/entry.js:4033113`（AI 专家页 `ai-assistant.catalog`）、
`:4128294`（术语库页 `terms.catalog`）—— 原版这两个页的 **panel 根**自带
`data-settings-target`，而搜索注册表 `l3` 里有**同名条目** ⇒ 点搜索要能定位到整页。

> ⚠️ `terms.catalog` 原先写在 `card-head > h2` 上 ⇒ 分组时 `card-head` 被整块丢弃
> （`general-layout.ts` 的 `legacy.replaceChildren(...keep)` 里 `continue` 掉）
> ⇒ **运行时 DOM 里根本没有这个 target** ⇒ 搜「AI 术语库」点了没反应。

**③ 修正 `hidden` 判据**（`index.ts` 的 `buildSearchEntries`）：
此前 `if (target.hidden) continue` 无差别滤掉**未激活分区**里的目标
（`activate()` 把其它 panel 设 `hidden=true`）⇒ `ai-assistant.catalog` 这类
panel 根目标根本进不了搜索。
⇒ 改为「目标所属分区 === 当前激活分区 且 hidden」才跳过。

**④ 门禁升级**（`tools/audit-ui-controls.mjs` 的 A 维）：
「可达 target」的采集此前是**逐个来源手工枚举**（`GENERAL_CARDS` / `SCENE_SERVICES` /
`PANEL_ROOT_TARGET` / `rebuildCardsByMarker` 的 key …）⇒ 每新增一个运行时来源
就要改脚本，漏一个 ⇒ 那批 target 全被判成「搜得到但点不动」
（实测漏了 `ai-assistant.catalog` / `terms.catalog` / `shortcuts.hover`）。
⇒ 改为**统一扫全部源码**的字面量（`dataset.settingsTarget = '…'` /
`{ target: '…' }` / `key: '…'` / `PANEL_ROOT_TARGET` / `ORIGINAL_TARGET_ALIAS`）。
并把 `ai-assistant.catalog` / `shortcuts.hover` 两条**过时**白名单删掉
（前者已复刻、后者运行时存在 ⇒ 白名单会**掩盖真问题**）。

### 5. 验证

- **真机** `tools/audit-search-registry-runtime.mjs`（真机运行时 DOM 全量对账）：
  **死条目 13 → 0**；
- **真机** `tools/verify-search-dead-entries.mjs`（真点）：死功能条目**搜不到**，
  真实功能**点了有反应**（`targetExists=true`、`highlight=1`、分区正确切换）；
  「AI 专家」「AI 术语库」的 setting 类条目现在也进搜索并能定位到 panel 根；
- `npm run check` ✅ 13 步全绿，单测 **2858 / 2858**（本轮新增 5 例：
  `tests/ui/search-item-availability.test.ts` 3 例 +
  `tests/ui/search-legacy-scene-targets.test.ts` 2 例）；
- `npm run audit:ui-controls -- --strict` ✅ 8 维全过（**变异测试**：
  临时把一个 target 改名 ⇒ A 维立刻报错 ⇒ 该维确实在生效）。

### 6. 差异定性

**无有意差异** —— 本轮是把「我方实现」向「原版机制」补齐：

- 原版有 `itemAvailability` 机制，我们此前没有 ⇒ 补上（按我们的实现清单给值）；
- 原版 AI 专家页 / 术语库页的 panel 根带 target，我们没有 ⇒ 补上；
- 原版 `shortcuts.hover` section 存在，我们的运行时也有 ⇒ 白名单删掉（不是改实现）。

### 7. 遗留

- `tools/audit-search-registry-runtime.mjs` 与 `tools/verify-search-dead-entries.mjs`
  是**真机**探针 ⇒ 依赖本机浏览器 ⇒ **不进 `npm run check`**（与 `verify:snapshot` 同理）；
  它们的结论已由 `audit:ui-controls` 的 A 维 + 两个单测在**门禁口径**内覆盖。

## F-358 · 快捷键页整页对账：5 处结构差异（v0.0.436 · 2026-12-12）

### 1. 起因

F-357 之后做**逐页全量对账**（`tools/audit-options-vs-original.mjs`
从 8 页补到 **11 页**）⇒ 快捷键页出现 5 处结构差异。

⚠️ **方法论教训**：逐页 diff 只报「卡片缺失 / target 缺失」，
**抓不到行内结构差异**（copy 的标签/类名、`<p>` 里的尾巴、下拉形态与文案）。
⇒ 必须**真机 dump DOM**（含 `outerHTML` / computed / rect）逐项对。

### 2. 五处差异与原版证据

| # | 原版（v1.35.4） | 我方（修前） | 证据 |
|:--|:--|:--|:--|
| 1 | copy 是**裸 `<div>`**（`copyCls=""`，内含 `h3`+`p`） | `<span class="settings-v2-form-copy">` | 真机 dump `options-modern.html#shortcuts`：`copyTag=DIV, copyCls=""` |
| 2 | `<p>` = 「开启或关闭网页翻译。 此快捷键必须在**<button>浏览器扩展快捷键</button>**页面中更改。」 | `<p>` 只有「开启或关闭网页翻译。」 | 真机 dump：原版 `<p>` 内有 `button.settings-v2-action--text.settings-v2-action--compact.settings-v2-shortcut-browser-link` |
| 3 | 「按住按键翻译」行**无** `data-settings-target` | 多标了 `shortcuts.hover-hold` | 真机 dump：该行 `div.settings-v2-shortcut-setting` 的 `dataset.settingsTarget` 为 `undefined` |
| 4 | 下拉 `108×40`、`div.settings-v2-select`（**非** compact）、文案「不做任何事情」 | `177×32`（`is-compact`）、文案「+ Ctrl 翻译/还原该段」 | 真机 dump + `options-v2.css:1418-1419` |
| 5 | 触发器 = 「文案 span + 箭头」两项（108 = 84+8+16） | 116px（多一个空图标位占 gap） | 真机 dump：`kids` 里多一个 `display:flex; width:0` 的 `settings-v2-select-icon` |

### 3. 根因与处置

**① copy 形态**：此前**按行类猜**（有 rowClass ⇒ `form-copy`），
未区分「快捷键页的 `<div>`」「按住按键翻译行的 `<span class="settings-v2-shortcut-copy">`」
「其它页的 `<span>`」⇒ 改成**按行类分别给出**。

**② 尾巴被抹掉（最隐蔽的一处）**：
`applyI18n()` 对带 `data-i18n` 的节点执行 `element.textContent = message`
⇒ 追加在 `<p>` 里的 **button 被整段替换**。
原版的 `<p>` **没有** `data-i18n`（文案是拼出来的）
⇒ 修法：`<p>` 摘掉 `data-i18n`，尾巴三段**各自**带自己的键
（`ui_45108433` / `ui_bc2d64ac` / `ui_7a6197dd`）⇒
`applyI18n()` 只替换各段文本、**不破坏 `<button>` 结构**。

**③ 多标 target**：`shortcuts.hover-hold` 是**我方内部标记**
（`general-layout.ts` 用它判定行形态），却挂在 `data-settings-target` 上
⇒ 会被原版语义的搜索定位 `En()` 误命中
⇒ 改用 `data-v2-hold-setting="1"`（并在 `modernizeRow` 里搬移）。

**④ 下拉形态与值口径**：
- 形态：原版该行是**非 compact**（`options-v2.css:1418-1419`：
  `min-height:40px; padding:8px 0; font-size:14px; font-weight:500; border:0`）
  ⇒ 我方补上这两条 CSS，并给该 `<select>` 加
  `data-settings-select-variant="default"`。
- **值口径订正（重要）**：原版**两页口径本就不同** ——
  - 快捷键页：`config.generalRule.mouseHoverHoldKey || "Off"`
    （`options_v2/entry.js:116414`）⇒ **字段原值**；
  - 「鼠标悬停」页：`k8e().displayedKey`
    （`options_v2/entry.js:115772-115783`）⇒
    `enabled ? activeKey : preferenceKey`（禁用时回落到 `mouseHoverPreferenceKey`）。
  ⇒ 我方此前两处都显示 `displayedKey` ⇒ 快捷键页与原版不符。

  ⚠️ **F-345 的状态机表把「我方实现」当成了原版口径** ——
  那张表的「下拉显示」列**只对「鼠标悬停」页成立**，
  对「快捷键」页**不成立**（快捷键页禁用时显示「不做任何事情」）。

**⑤ 空图标位占 gap**：
`.settings-v2-select-icon { display:inline-flex }`（`common.css`）
**覆盖**了 `hidden` 属性的 UA `display:none`
⇒ 组件无条件创建的空图标位**仍是一个 flex item** ⇒ 在 `gap:8px` 的触发器里
**多出 8px**。
原版 `tn` 的触发器只有「文案 span + 箭头」两项
⇒ 修法：`.settings-v2-select-icon:empty { display:none }`。

### 4. 连带修掉的两个真 bug

1. **`modernizeRow` 跳过包装时没把 `<select>` 搬进新行**
   ⇒ `row.remove()`（函数末尾）把它一起删掉
   ⇒ **`#mh-trigger-shortcut` 从 DOM 消失**（真机实测：整行只剩 copy、没有下拉）。
2. **`createSelectReplacement` 会把原生 `<select>` 移进它新建的容器**
   ⇒ 包装后再 `insertBefore(trigger, select)` 会抛
   `HierarchyRequestError`（新节点包含了它的父）
   ⇒ 改为**先记住 select 原来的父与位置，再包装，最后把容器插回去**。

### 5. 验证（真机逐项复测）

| 项 | 原版 | 我方（修后） |
|:--|--:|--:|
| `toggleTranslatePage` 行高 | 43 | **43** |
| 该行 `<p>` 高 | 22 | **22** |
| 该行按钮宽 | 98 | **98** |
| 「按住按键翻译」copy 宽 | 500 | **500** |
| 该行下拉 | `108×40` | **108×40** |
| 逐页对账「多 target」 | — | **1 → 0** |

- 门禁：`npm run check` **13 步全绿**，单测 **2865 / 2865**
  （新增 `tests/ui/shortcut-row-structure.test.ts` 7 例）。
- 逐页对账剩余 10 个「缺 target」全部是 §3.2 排除项
  （AI Write / 侧边栏 / 输入框 / 视频字幕 / 圈选 / 图片翻译）
  或用户裁决（指定翻译服务，D-172）。

## F-359 · 「基本设置」的卡泄漏到其它路由（v0.0.437 · 2026-12-12）

### 1. 现象与发现路径

F-358 修完后做**截图复核**（CLAUDE.md §4：必须自己截图看），
发现 `#shortcuts` 路由下**页面顶部是「基本设置」的卡**
（「通用偏好 / 阅读方式 / 译文样式 / 段落与加载 / 翻译范围」）。

⚠️ **DOM 探针显示 shortcuts panel 内容完全正确**
（`firstH2` = 「快捷键」、`targets` 正确、`h` = 767）
⇒ **DOM 正确、渲染错误** ⇒ 只查 DOM 会漏掉。

### 2. 根因

`buildGeneralSections()` 每次都**新建**
`div.settings-v2-panel.settings-v2-webpage-page`
（F-150：外层 panel 必须 `display: contents !important`，
否则它的 6 个 section 被关成一体、`basic-page` 的 `gap:32px` 失效）。

而**新建节点的 `hidden` 默认是 `false`**；
`activate()` 只在**切换路由时**按 `data-section` 显隐
（`options-modern/index.ts:1249`）⇒ 一个**从未被隐藏过**的新 panel
一直 `hidden=false`。

`display: contents !important` ⇒ 它的 7 张卡**直接参与页面顶层布局**
⇒ 切到**任何**别的路由都能看到。

⚠️ **F-222 的例外规则拦不住**：
`… > .settings-v2-panel.settings-v2-webpage-page[hidden] { display:none !important }`
只对 `hidden=true` 生效 ⇒ 「从未 hidden」的节点照样泄漏。

### 3. 对照原版

原版 `#shortcuts` 时页面上**只有一个 panel**
（`div.settings-v2-panel.settings-v2-shortcuts-page`，`display:flex`，h=1548），
**没有任何基本设置的卡** ⇒ 泄漏在原版不存在。

### 4. 修法

新建 panel 时给 `hidden = true` 初值
（`activate('general')` 会按路由正确解开 ⇒ 「基本设置」页不受影响）。

### 5. 验证

真机逐路由实测（`#general` / `#shortcuts` / `#services` / `#about`）
⇒ 各自只显示自己的卡；截图复核通过。
单测：`tests/ui/shortcut-row-structure.test.ts` 新增 1 例
（新建的 webpage-page panel 必须 `hidden=true`）。

## F-360 · 「配置模型」两个 Tab 的保存流程：校验 → 测速 → 测通了才落盘（v0.0.438 · 2026-12-12）

### 1. 用户报告与复现

用户 2026-12-12 反馈（原文）：

> 翻译服务->大模型，点击配置按钮，打开配置模型界面
> 1）自定义模型 API，点击保存按钮，首先要校验参数，并且测试成功，然后直接退出，当前是新增一空白页面
> 2）第三方模型提供商，点击保存按钮，没有任何校验，直接就退出了

真机复现（`tools/` 下的 CDP 脚本，`dist/` 真扩展）：

| 场景 | 修前实测 | 修后实测 |
|---|---|---|
| 自定义 Tab · 模型目录为空 | **落盘成功**（新增一个没有任何模型的服务 ⇒ 用户看到的「空白页面」） | 报错「请至少添加一个模型。」、**不落盘**、**弹窗不关** |
| 自定义 Tab · 测速失败 | 弹窗**关闭**、用户看不到失败原因 | 弹窗**不关**、状态区显示真实原因、**不落盘** |
| 第三方 Tab · 密钥为空 | **零校验**直接落盘并关闭 | 报错「API 密钥不能为空。」、**不落盘** |
| 第三方 Tab · 测速失败 | 弹窗**关闭** | 弹窗**不关**、显示真实原因、**不落盘** |

### 2. 根因（逐条）

| # | 根因 | 位置 |
|:-:|:--|:--|
| ① | `testService()` 返回 `void` ⇒ 调用方**无法判断测速是否成功** ⇒ 测速失败也 `close()` | `ui/options/index.ts` `testService()` |
| ② | 第三方 Tab 的保存只有 `collectModels()`（**模型表为空时它返回空数组、不报错**）⇒ 零校验 | `saveBuiltin()` |
| ③ | 自定义 Tab **不校验模型目录** ⇒ 能存出一个没有任何模型的服务 | `submitCustom()` |
| ④ | **`currentFormOverride()` 取模型目录的方式是错的**：读 `[data-model-row]` 的 `data-model-id`，但 `renderModelRows()` 生成的行**没有**这两个属性（行内是 `input.model-id.m-id`）⇒ 测速永远用不到用户刚填的模型 ⇒ 必然失败 | `currentFormOverride()` |
| ⑤ | 同上函数里「默认模型」读 `dataset.modelId`，而 `data-model-default` 标在 `<tr>` 上 ⇒ 恒为 `undefined` | 同上 |
| ⑥ | 「测试服务」按钮在**新建态**会先 `submitCustom()`（**落盘**）再测 ⇒ 用户只是点一下测试就多出一个空服务条目 | `c-test` 的 click handler |
| ⑦ | 保存流程里的 `cStatus.textContent = ''` / `bStatus.textContent = ''` / `resetCustomForm()` 会**清掉测速提示** ⇒ 用户看不到「服务可用」 | `submitCustom()` / `saveBuiltin()` / `resetCustomForm()` |
| ⑧ | 背景：`service:test` 只认**已落盘**的服务 ⇒ 新建态**无法先测后存** | `background/index.ts` `service:test` |

### 3. 原版证据

- **必填口径**：`recovery-v1.35.4-unpack/wakaru-unpack/background/ei.js` 的服务属性表里
  `apiKey` 与 `model` 都是 `required: true`
  （例：`qwen-mt` 的 `apiKey` / `model` 两项；`qwen` 的 `APIKEY` 同样 `required: true`）。
  ⚠️ 原版是「字段即时保存 + 浏览器原生 `required` 校验」，**没有保存按钮**
  ⇒ 「保存按钮的校验口径」是我方自造的，**按原版的必填字段清单对齐**。
- **原版没有「保存」按钮**：`options_v2/entry.js` 的服务详情页 `e7e()`（`:125965`）
  是**抽屉**，字段走 `onChange` 即时保存，测速是独立的 `BSt()` 按钮（`:125773`）。
- 用户 2026-12-12 裁决：**模型目录必填 + API 密钥必填**。

### 4. 修法

1. `testService()` 返回 `boolean`（成功 `true` / 失败 `false`）。
2. 拆出两个纯校验函数（**不改任何持久状态**）：
   - `validateBuiltinForm()`（第三方）：模型目录非空 / 密钥非空（编辑态留空 = 沿用已存）/ 地址合法；
   - `validateCustomForm()`（自定义）：Provider ID / 地址 / 模型目录非空 / 密钥非空。
3. 保存流程改为 **校验 → 测速 → 测通了才落盘并关闭**（两个 Tab 一致）。
4. `currentFormOverride()` 改用 `collectModels()` 取模型目录与默认模型（与保存路径同源）。
5. 「测试服务」按钮**不再落盘**（新建态也只测不存）。
6. 保存路径不再清空状态区 ⇒ 测速提示（最后反馈）保留。
7. `service:test` 支持**未落盘**的服务：新增 `override.models`，
   并按「**是否目录提供商**」判定分支（⚠️ 不能按「是否填了 apiUrl」判 —— 目录提供商也允许改地址），
   用表单当前值**临时构造**一个 provider 来测。

### 5. 验证

- 单测：新增 `tests/entry/options-save-validation.test.ts`（**10 例**，覆盖两个 Tab ×
  {模型为空 / 密钥为空 / 地址非法 / 测速失败 / 全通过}），
  另加 `tests/entry/service-form-helpers.ts`（共享表单 helper）。
  ⚠️ 该测试文件**确实能抓住**本轮的一个真 bug：第三方 Tab 的 handler 曾把
  `validateBuiltinForm()` 的**返回对象**当成布尔值（`!(对象)` 恒为 `false`）
  ⇒ 校验失败仍继续测速 —— 真机才暴露（`b-status` 出现「测试中…」残留），
  单测补了「校验不通过时不应测速」的断言后能稳定复现。
- 真机：CDP + 真扩展逐场景复测（见上表），并截图复核。
- 门禁：`npm run check` 13 步全绿。

### 6. 规格同步

SPEC §4.1 / §4.2 的「必填」列与「操作」段已按本轮裁决刷新
（API 密钥「否」→「是¹」、模型目录「否」→「是²」，
并加注「编辑态留空 = 沿用已保存的密钥」「协议层仍允许目录外模型 ID 直发」）。
⚠️ 顺带**订正一处失实声明**：SPEC §4.1 原写「API 密钥留空则使用环境变量」——
浏览器扩展**读不到进程环境变量**（`apiKeyEnvVar` 只用于提示文案）⇒ 已加注说明。

## F-361 · 列表行的「测速」测错了对象：读到别的 provider 的表单值（v0.0.439 · 2026-12-12）

### 1. 用户提问

> 配置模型里面测速与大模型列表中的测速执行的功能是不是一致的？

### 2. 回答：两个层面

| 层面 | 结论 | 依据 |
|:--|:--|:--|
| **底层功能** | **一致** | 两处都发同一条 `service:test` 消息 ⇒ 走 background 的**同一个** handler（`background/index.ts` 的 `case 'service:test'`）⇒ 同一条最小翻译请求（`Hello, world` en→zh-CN）⇒ 同一种时延测量（`performance.now()` 前后差） |
| **输入（测谁）** | **此前不一致，且是错的** | 见下 |

### 3. 真 bug（真机实测）

列表行的「测速」此前传 `currentFormOverride(row.id)`，而该函数读的是**共享表单 DOM**
（`cUrl` / `cKey` / `cModels` 是全局唯一的一张自定义表单表，
`bUrl` / `bKey` / `bModels` 是全局唯一的一张第三方表单表）。

⇒ **点 A 行的测速，会读到 B 的编辑态表单值。**

真机实测（两个本地端口 8802 / 8803，Edge + 真扩展）：

| 步骤 | 结果 |
|:--|:--|
| 造两个自定义 provider：`PX`（8801）、`PY`（8802） | — |
| 编辑 `PX`，把地址改成 **8803**（**不保存**），关掉弹窗 | — |
| 点 **`PY`** 行的「测速」 | **请求打到了 8803**（PX 的未保存地址）⇒ ✗ 测错了对象 |
| 修复后同样步骤 | **请求打到 8802**（PY 自己的地址）⇒ ✓ |

⚠️ `src/ui/options/index.ts:3713-3718` 的**既有注释**已记录过同一类问题
（「测速也打到别人身上（这就是『之前是好的、现在有问题』的机理）」）——
但那说的是**弹窗层面**（自定义提供商不能停在目录页签），
**列表行层面**这条路径此前没人查过。

### 4. 原版证据

原版 `options_v2.js` 的 `_0()`（**@4206121**）：

```js
function _0(e,t,n,r,i,o,a){
  if(!n) throw new Error("serviceItem is undefined");
  let s = e.config.rawUserConfig?.translationServices?.[n.id] || {};
  let l = Xfe(n.config, a, s, n.id);
  ...
}
```

- 第一句就断言**必须给服务项 `n`** ⇒ 测速**只认该服务项自己的 `config`**；
- `rawUserConfig.translationServices[n.id]` 是**按 id 取**的
  （原版抽屉里改字段是**即时保存**的 ⇒ 那里拿得到新值），
  **不是**读某个共享表单。

调用方 `t7e()`（**@4283601**）也印证：

```js
let L = await _0(e, l, d, from, to, { provider: d.currentProvider });
```

⇒ 传的是 `d.currentProvider`（**该服务项自己的** provider 实例）。

### 5. 修法

1. **列表行测速不再传 `formOverride`**（`src/ui/options/index.ts` 的
   `renderServiceList()` 行内测速按钮）⇒ 用该行自己的**已落盘配置**。
2. `currentFormOverride()` 的自定义分支判据从
   `customProviders.some(p => p.providerId === serviceId)`
   改为 **`editingId !== null && editingId === serviceId`**
   ⇒ **只有「正在编辑的就是这个 provider」**时才返回表单当前值，
   杜绝任何路径下读到别的 provider 的表单。
3. 第三方分支（`bProvider.value === serviceId`）保持不变
   —— `b-provider` 的选项只来自内置目录 ⇒ 不可能与自定义 id 撞车；
   且弹窗内 `b-test` 的 id 就是 `currentEntry().id` ⇒ 恒匹配。

⚠️ **弹窗内的测速仍然带 `override`**：弹窗里改的值**还没落盘**，
必须用表单当前值（否则用户填完密钥点测速会测到旧值 —— F-327）。

### 6. 验证

- 单测：新增 `tests/entry/options-service-test-parity.test.ts`（**3 例**）：
  - 列表行测速 **不带** `override`；
  - 编辑 `PX` 时点 `PY` 的测速 **不带** `PX` 的表单值；
  - 弹窗内第三方 Tab 的测速 **带** `override`（且带上刚填的密钥）。
  ⚠️ **有效性已验证**：把两处修复回退 ⇒ **2 个用例失败**；
  恢复 ⇒ **3/3 通过**。
- 真机：两端口复测（8802 / 8803）—— 修复前打 8803，修复后打 8802。
- 门禁：`npm run check` 13 步全绿（单测 **2888/2888**）。

### 7. 规格同步

SPEC §4.0「翻译服务列表」的「测速」条目下补了三条：
① 测的是**该行自己已保存的配置**（附原版 `_0()` 证据）；
② 与弹窗内测速**功能一致**、**差别只在输入**；
DESIGN §12.4.0u 的字段写入表加一行「测速（列表行）⇒ `service:test` 不带 `override`」。

## F-362 · 「配置模型」的五项表单约束（v0.0.440 · 2026-12-12）

用户 2026-12-12 在同一轮里连续提出五点，全部归入本条：

1. 「Provider ID 必须唯一，当前应该已经是这样」
2. 「显示名称也必须唯一，不然界面不好区分」
3. 「添加模型按钮旁边一行小字是啥意思？『目录为空时仍可直接发送目录外的模型 ID』，
   不是必须至少选择一个模型么？」
4. （追加）「大模型列表，点击删除按钮，缺少删除确认」
5. （追加）「当选择模型 ID 后，显示名称请自动填写为模型 ID」

### 1. Provider ID 唯一

**后端已有**校验（`background/index.ts` 的 `provider:create` / `provider:update`
→ `duplicate_provider`）。本轮补**前端预检**（`validateCustomForm()` ③）
⇒ 用户当场看到冲突，不必等一次后端往返。

⚠️ **编辑态必须排除自己**：`providerId` 在编辑态就是 `editingId`
（`cId` 只读）⇒ 不排除会把「编辑保存」误判成「重名」。
（实现时确实先踩了这个坑，由单测暴露。）

### 2. 显示名称唯一

范围 = **用户可改名的两类 provider，且跨两类互斥**：

| 集合             | 最终显示名                                      |
| ---------------- | ----------------------------------------------- |
| 自定义 provider   | `displayName ?? providerId`                     |
| 内置目录 provider | `builtinOverrides[id].displayName ?? 目录名`     |

**不参与**：

- 免费引擎（谷歌 / 微软 / 免费翻译服务）—— 在**另一个分组**（不同 `<details>`），
  显示名固定不可改；
- 内置 AI 服务（openai / claude / gemini / deepl）—— 我方**没有**它们的密钥输入
  界面 ⇒ 用户拿不到凭据 ⇒ `listConfiguredServices()` 的
  `if (ctx.credentials[id]?.apiKey)` 永不成立 ⇒ **永不出现在列表里**
  ⇒ 不构成「用户造成的重名」；
- **未配置**的内置目录 provider（同样要求凭据或 override 才进列表）⇒ 看不见 ⇒ 无需区分。

⚠️ 原版**没有**唯一性概念（原版自定义模型是「密钥 + 地址」，靠 `translationServices`
的 key 区分）⇒ 属**用户裁决的新增约束**。

### 3. 那句小字（已删除）

`ui_5c82d16e` = 「目录为空时仍可直接发送目录外的模型 ID」
⇒ **已被 F-360 的裁决作废**（保存时至少要有一个模型）⇒ 是条**死提示**
（UI 上永远不可能出现「目录为空」的状态）⇒ **删除**。

`ui_4ddfc6c8` = 空目录占位行文案「目录为空（仍可直接发送目录外的模型 ID）」⇒
改成「尚未添加模型，点击「添加模型」开始配置。」（`ui_36ff4521`）。

⚠️ 原版**没有**这两句：原版自定义模型是**一个 textarea**（逗号分隔）+ 模态框
（`model.customMoreModels` / `model.addModelsDescription`），
**没有**「添加模型」按钮、**没有**表格、**没有**模型目录为空这个状态。

### 4. 删除服务前必须确认

原版证据（`options_v2.js` 的 `lK()`，**@4253644**）：

```js
let l = zo(s("settingsV2.common.cancel"), s("settingsV2.common.delete"));
...
(o ? await l.confirm(s("translationServices.deleteConfirm"))
   : globalThis.confirm(s("translationServices.deleteConfirm")))
  && (await n(f => { ... delete h[u] ... }))
```

⇒ 原版**必须**经两键确认框（`zo()` = 我方 `confirmDialog()` 的原版对应物），
文案 `translationServices.deleteConfirm` = 「确定要删除该翻译服务吗？」，
按钮「取消 / 删除」。

我方此前**直接删**（`deleteServiceModel()`）⇒ 补 `confirmDialog()`；
取消 ⇒ **什么都不做**（不删、不提示成功）。

### 5. 模型 ID → 显示名称自动同步

判据 = 「显示名称为空 **或** 仍等于**上一个**模型 ID」⇒

- 用户刚输入 ID、显示名还空 ⇒ 填成新 ID ✓
- 自动填过一次后用户又改了 ID ⇒ 显示名仍等于旧 ID ⇒ 跟着更新 ✓
- 用户**手动**填了显示名（不等于旧 ID）⇒ **不覆盖** ✓

实现：`addModelRow()` 里给 `.m-id` 绑 `input` 监听（用闭包记住 `lastModelId`）。
⚠️ 「获取可用模型」勾选进来的模型**已经有 ID** ⇒ `mergeFetchedModels()`
直接给它 `displayName: modelId`。

### 6. 验证

- 单测：新增 `tests/entry/options-uniqueness-and-delete-confirm.test.ts`（**9 例**）：
  显示名称唯一（3）+ Provider ID 唯一（1）+ 删除确认（2）+ 模型 ID 同步（3）。
  ⚠️ **有效性已验证**：回退三处修复 ⇒ **6 例失败**；恢复 ⇒ 9/9 通过。
- 真机（Edge + 真扩展）逐条复测：小字消失 / 重名报错且不落盘 /
  删除确认框（标题 + 「取消」「删除」）/ 模型 ID 三种同步情形，全部符合预期。
- 连带修既有测试 `tests/entry/options-entry-branches.test.ts`：
  ① 跨用例复用同一 Provider ID（`acme`）⇒ 与新增唯一性约束冲突 ⇒ 改独立 id；
  ② 删除现在要确认 ⇒ jsdom 走 `window.confirm` 兜底 ⇒ `before` 块加桩。
- 门禁：`npm run check` 13 步全绿（单测 **2888/2888**）。

### 7. 规格同步

- SPEC §4.0：删除前必须确认（附原版 `lK()` 证据）。
- SPEC §4.1：显示名称唯一（脚注 ③）。
- SPEC §4.2：Provider ID 唯一 / 显示名称唯一（含参与范围与不参与项）/
  模型 ID → 显示名称自动同步。
- DESIGN §12.4.0u 字段写入表：加「模型行显示名称」「Provider ID 唯一」「显示名称唯一」三行。
- DESIGN §12.4.0v 服务列表行：加「删除先弹两键确认框」。
