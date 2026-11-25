# 与原插件的对齐登记（ALIGNMENT-ORIGINAL）

> **本文件是「差异账本」。**
> 复刻期（SPEC §3.3）的任何差异都必须在此登记，
> 否则视为**复刻缺陷**，不得合入。
>
> **基线**：Immersive Translate **v1.34.4**（`recovery-v1.34.4-unpack/`）。
> 版本基线沿革另见 `docs/process/BASELINE-HISTORY.md`（原两份 DELTA 报告已归档）。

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
| 视频字幕 | `generalRule.subtitleRule*`、`ytAsrConfig`、`supportedVideoSubtitleSites`、命令 `toggleVideoSubtitlePreTranslation` | 不实现；`subtitleRule` 字段迁入但不生效（DESIGN §5.4） |
| 漫画 / 图片翻译 | `generalRule.imageRule*`、`supportedMangaSites`、命令 `toggleTranslateManga` | 不实现；同上 |
| 输入框翻译 | `generalRule.inputConfig`、`inputTranslation*` 顶层字段、命令 `translateInputBox` | 不实现；同上 |
| 悬浮球 | `pcFloatBall`、`monkeyH5FloatBall`、`floatBall*` | 不实现 |
| 价格 / 教程 / 更新日志 / 问题反馈 | `donateUrl`、`storeGuide`、`joinJobs`、`feedbackUrl`、`updateUrl` | 不实现 |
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

### D-006 不使用 `declarativeNetRequest`

- **原行为**：原版申请 `declarativeNetRequest*` 权限 + `request_modifier_rule.json`
  （19 987 字节）改写请求。
- **问题**：本项目直连翻译服务，不需要改写请求；最小权限原则（SPEC §5.1）。
- **改进点**：不申请该权限，不加载该规则文件（仅在 `recovery-v1.34.4-unpack/` 存档对照）。
- **证据指针**：原版 `manifest.json` → `permissions` / `declarative_net_request`；
  `recovery-v1.34.4-unpack/request_modifier_rule.json`
- **影响范围**：`manifest.json`
- **对比测试标注**：不适用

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

### D-028 语言下拉的**形态**：原版是**可搜索的自定义下拉**，我们是原生 `<select>`（⚠️ **未对齐**，2026-11-23 登记）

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

### D-026 维基的**引用标记 `[N]` 前**原版有空格、我们没有（**未对齐**；机制已由 F-035 定案：空格来自引擎返回，非译后处理）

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

### D-023 含「保留原文」行内元素的段落，两侧**发给引擎的分段**不同（⚠️ **主机制已定位**，待复刻，见 F-041）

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
| D-021 / D-025 / D-023 / D-018 | **D-021 已销账**（F-042）；**D-023 主机制已接线**（F-052）、**D-025 判据输入已回原版口径**（F-049/F-050）—— 两者**待真实浏览器重采确认销账**；D-018 影响已降级为次要项 | **2026-11-16 复核（F-042）**：D-021 的修复早在 2026-11-08 落地（`tests/content/d021-headerlink.test.ts` 5/5、最新快照 P1-C2 实测 `Numbers¶` → `数字¶`），旧抓包（11-01/11-07）早于修复 ⇒ 从欠账清单移除。**2026-11-16 同日续**：D-023 的批次层按行分片已落地（F-052，离线抓包逐行文本与原版逐字相同，24 单测）；D-025 的形态判据两个输入（`e.text` / `e.display`）已回原版口径（F-049/F-050，5 单测）⇒ 两者机制闭合，**只差 FORCE=1 全量重采的真实浏览器证据**，届时据结果销账。D-018：现象仍在，「并存」非我方锅 ⇒ 次要项。U-007 已修复移出本表。 |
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
**全量重采 16 组**才能重新定基线 ⇒ 本轮只登记，不改（ALIGNMENT 待办）。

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
- F-068 落地时留了一条待补项：原版 options 页在**基本设置**卡里有「更多进阶设置」折叠面板，
  面板内有 5 个列表块，其中两个是**语言**块（「总是翻译的语言」/「永不翻译的语言」），
  本项目当时只有 popup 抽屉里的单语言开关 ⇒ 批量配置语言（原版支持多选）无入口。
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
- i18n 新增 13 个自有文案键（`ui_fe8bed36` 自定义颜色和大小、`ui_1bcf63e1` 恢复为默认颜色、10 个变量名、`ui_7fe2d7c6` 暗色提亮提示）⇒ `tools/i18n-source.json` 共 **306 键**，22 份 `messages.json` 已同步。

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
- i18n：新增 3 个自有文案键（`ui_78c91c9e` 预览全部样式、`ui_775ea1f2` 源文示例、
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
