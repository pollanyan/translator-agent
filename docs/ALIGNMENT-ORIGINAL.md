# 与原插件的对齐登记（ALIGNMENT-ORIGINAL）

> **本文件是「差异账本」。**
> 复刻期（SPEC §3.3）的任何差异都必须在此登记，
> 否则视为**复刻缺陷**，不得合入。
>
> **基线**：Immersive Translate **v1.34.4**（`recovery/`）。
> 版本间差异另见 `docs/DELTA-1.33.3-to-1.34.3.md` 与 `docs/DELTA-1.34.3-to-1.34.4.md`。

---

## 0. 登记规则

| 阶段 | 允许的差异来源 |
|---|---|
| **复刻期**（当前） | ① SPEC §3.2 的明确排除项；② 本文件 §2「有意差异」；③ 本文件 §3「原插件 BUG 修复」 |
| 改造期 | 任意优化，但仍须登记到 §4 |

**每条差异必须可验证**：给出证据指针（`recovery/` 下的文件与行号）与影响范围。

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

### D-001 `advanceMergeConfig` 整节不实现

- **原行为**：原版按用户画像（接口语言 / 版本号 / AB 分组 / 平台 / 安装时间）动态合并配置，
  共 106 项差异条目（DELTA §3）。
- **问题**：属运营侧 AB 灰度开关，与翻译逻辑无关；实现它会引入不可复现的配置漂移。
- **改进点**：整节忽略。
- **证据指针**：`recovery/original-default-config.json` → `advanceMergeConfig`；
  `docs/DELTA-1.33.3-to-1.34.3.md` §3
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
  - `recovery/original-default-config.json` → `translationServices.ai.aiBatch.mode`
  - `recovery/wakaru-unpack/content_main/gK_2.js` → `eBe()`（每批段数）、`ul()`
  - `recovery/wakaru-unpack/content_main/qn.js` → `getTextLengthLimits()`（单请求上限）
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
- **证据指针**：`recovery/wakaru-unpack/content_main/gK_2.js`（`Me` / `xPe` 函数）
- **影响范围**：`src/shared/protocol/`、background 路由、popup
- **对比测试标注**：不适用（内部协议，不影响可观察行为）

### D-004 存储键精简至 4 个

- **原行为**：约 30 个 `immersiveTranslate*` 存储键（`Container`、`SpecifiedContainer`、
  `PageTranslatedStatus`、`Root`、`Walked`、`Paragraph`、`TranslatedMark` 等）。
- **问题**：多数键服务于排除项功能（侧边栏、浮球、字幕、PDF）。
- **改进点**：只保留 `immersiveTranslateConfig`、`immersiveTranslateCredentials`、
  `immersiveTranslateParagraphCache`、`immersiveTranslateDiagnostics`。
- **证据指针**：`recovery/wakaru-unpack/content_main/Se.js:195-320`（常量表）
- **影响范围**：配置持久化层
- **对比测试标注**：不适用

### D-005 站点规则以 JSON 数据文件打包

- **原行为**：原版把 798 条站点规则打包进 JS 字符串。
- **问题**：500KB+ 的规则 JSON 若内联进 bundle，会显著拖慢 content script 首次解析。
- **改进点**：规则存为独立 `site-rules.json`，随扩展打包，由构建脚本从 `recovery/` 生成。
- **证据指针**：`recovery/original-default-config.json` → `rules`（798 条）
- **影响范围**：构建脚本、`src/shared/data/`
- **对比测试标注**：不适用

### D-006 不使用 `declarativeNetRequest`

- **原行为**：原版申请 `declarativeNetRequest*` 权限 + `request_modifier_rule.json`
  （19 987 字节）改写请求。
- **问题**：本项目直连翻译服务，不需要改写请求；最小权限原则（SPEC §5.1）。
- **改进点**：不申请该权限，不加载该规则文件（仅在 `recovery/` 存档对照）。
- **证据指针**：原版 `manifest.json` → `permissions` / `declarative_net_request`；
  `recovery/request_modifier_rule.json`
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
- **证据指针**：`recovery/original-default-config.json` → `rules` 字段分布统计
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
- **证据指针**：`recovery/wakaru-unpack/content_main-entry-auto/chunk_kce.js:117-125`
  （长度判定）、`docs/DESIGN.md §12.3`、`§12.4`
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
- **证据指针**：`recovery/original-default-config.json` → `rules`；
  `docs/DESIGN.md §5.2`、`§5.3`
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
- **证据指针**：`recovery/wakaru-unpack/content_main/entry.js`
  （`t1()` 17891、`Rce()` 18046）、`recovery/wakaru-unpack/content_main/mK_2.js`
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
- **证据指针**：`recovery/original-default-config.json` → `rules`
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
- **证据指针**：`recovery/wakaru-unpack/content_main/entry.js`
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
- **原因**：**内置规则**（`recovery/original-default-config.json` → `rules`）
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
  `recovery/original-server-config-2026-11-04.json`），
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
- **证据指针**：`recovery/original-default-config.json` → `translationServices.kimi`（无 `apiUrl`）；
  `platform.kimi.com/docs/guide/start/quick-start`
- **影响范围**：DESIGN §7

### E-003 OpenCode Zen 与 MiniMax 在原版中无对应服务

- **原版状态**：原版 103 个服务中**没有** OpenCode Zen 与 MiniMax。
- **厂商现状**：两者均有独立的 OpenAI 兼容 API。
- **处理**：作为 §4.3 要求的「第三方模型提供商」目录项引入，
  base URL 与模型清单取官方文档（一手来源），**不视为复刻差异**。
- **证据指针**：`recovery/original-services-index.json`（103 条，无对应项）；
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
| U-007 | 原版**不译**「只有链接」的单元格（`https://…`、`PHP`），我们照译 | 2026-11-03 P2-C2 实采：我们的 7 段多译里 6 段是 URL / `PHP`（原版侧没有）；原版对这类单元格**不发请求**（推测：整段被当 URL 变量处理） | 🔴 **未修**：机制未定位（需抓包确认原版是否发了请求）→ 复现「原版发请求但静默丢弃」与「原版压根不发」的差别 |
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
- **证据指针**：`recovery/wakaru-unpack/content_main/entry.js:24036`、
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
- **证据指针**：`recovery/wakaru-unpack/content_main/mK_2.js:9660`（`Y$`）、
  `mK_2.js:9666-9675`（分组）、`entry.js:24102`/`24124`（逐段检测）、
  `recovery/original-default-config.json` → `generalRule.visibleObserverScreens`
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

### F-004 「翻译主框架」命令尚未按正文范围收敛（**已知缺口**）

- **原行为**：原版的 `toggleTranslateTheMainPage` 把 `translationArea` 设为
  `main` —— 此时**保留**白名单与 `excludeSelectors`，
  并按 `generalRule.bodyRule.articleSelector`（维基是 `#bodyContent`）
  只译正文（证据：`entry.js:111119` 的 `translateTheMainPage()`、
  `entry.js:18921` 的 `bodyIsRoot`）。
- **问题**：本项目的该命令与「翻译整页」行为相同（都走整页路径），
  而且 `translationArea` 的**默认值也定成了 `body`**（原版默认是 `main`，
  见 D-019）→ 规则里的排除项（如维基的 `.mw-editsection`）整页失效。
- **改进点**：本轮先落 `translationArea` 字段与「整页 = body 口径」；
  `main` 口径（正文范围收敛：`generalRule.bodyRule.articleSelector` 限定扫描根）
  留待下一轮实现 —— **它是 D-019 的前置**。
- **影响范围**：`src/background/index.ts` 的命令分支、
  `src/shared/schema/user-settings.ts`（`translationArea`）
- **对比测试标注**：不适用（命令级差异，不在对比矩阵里）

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

### D-019 整页翻译范围（`translationArea`）的默认值与原版相反（**未对齐**）

- **原行为**：原版的**默认状态是 `translationArea = "main"`**
  （证据：`recovery/wakaru-unpack/content_main/MG.js:71` → `translationArea: "main"`；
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
- **影响范围**：`src/shared/schema/user-settings.ts`（默认值）、
  `src/shared/schema/site-rules.ts`（消费清单）、
  `src/content/index.ts`（扫描根）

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

### D-021 标题的「¶」（headerlink 锚点）在译文里**丢了**（**未对齐**）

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

### D-024 页面内容变化后**不重扫**（✅ **已修**：动态重扫已实现）

- **原行为**：原版有一整套「动态重扫」配置
  （`generalRule.enableDynamicIgnore` / `mutationConfig` /
  `mutationObserverLimitTargetSelectors` / `mutationExcludeSelectors` /
  `mutationChangeDelay` …），页面 DOM 变化后会把新增/变化的段落**再翻一次**。
- **我们**：这些字段在 `docs/DESIGN.md` 里被列为**忽略项**（§1378），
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

### D-027 原版翻译期间渲染 **loading 指示器**，我们没有（**未对齐**，副作用：采集竞态）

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
- **仍未做**：**loading 指示器本身**没实现（原版的具体形态待抓包/抓 DOM 取证）。
  按「无证据不实现」的铁律，**先不动实现**。

### D-026 维基的**引用标记 `[N]` 前**原版有空格、我们没有（**未对齐**，机制未定位）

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

### D-025 同一段的**译文容器形态**（行内 / 块级）两侧不同（**未对齐**，机制未定位）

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

### D-023 含「保留原文」行内元素的段落，两侧**发给引擎的分段**不同（**未对齐**，机制未定位）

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

### D-018 仅译文模式的 in-place 成功率仍低于原版（**未对齐**）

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
  见 `docs/COMPARISON.md` §9）。Chrome 侧复核结论：
  - **原版与我们的 in-place 行为一致**（Chrome 实测原版 DOM）：
    in-place 成功后给**公共祖先**加 `immersive-translate-target-inner` +
    `data-imt-translation-only="1"`（原版证据：`recovery/deobfuscated/content_main/T.js:4286`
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


---

## 3. 原插件 BUG 修复

> 复刻期允许修复**可复现的原插件 BUG**，但必须：
> (a) 在代码注释与本节登记；**(b) 不得改变已定义的对外契约**；
> (c) 在对比测试中显式标注为「有意差异」。

### B-001 Google 响应存在二次 HTML 实体解码

- **原行为**：Google 翻译响应的实体反转义链中，`&amp;` 在前、`&#38;` 在后
  （证据：`recovery/wakaru-unpack/content_main/EP.js` 的 `translateList`）：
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
- **证据指针**：`recovery/wakaru-unpack/content_main/EP.js`（实体反转义链）；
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
- **证据指针**：`recovery/original-default-config.json` → `rules`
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
- **证据指针**：<recovery/ 下的文件与行号>
- **影响范围**：<受影响的模块与测试>
- **对比测试标注**：<在 DESIGN §8 的对比脚本中如何标记>
-->

---

## 4. 改造期登记

> 进入改造期（SPEC §3.3 阶段二）后，此处记录所有超出复刻期的改动。

**当前状态**：未进入改造期。

---

## 5. 配置保真度核对状态

SPEC §8 DoD 要求「原版 `default_config.json` 中我们支持的每个字段，其默认值与取值范围与实现一致」。

| 检查项 | 脚本 | 状态 |
|---|---|---|
| 顶层默认值 | `scripts/verify-config-parity.mjs` | ⬜ 待实现阶段 |
| `generalRule` 默认值 | 同上 | ⬜ 待实现阶段 |
| 服务定义关键字段 | 同上 | ⬜ 待实现阶段 |
| 站点规则条数（798） | 同上 | ⬜ 待实现阶段 |
| 站点规则内容 | 同上 | ⬜ 待实现阶段 |
| 系统提示词字节级一致 | 同上 | ⬜ 待实现阶段 |
| 占位符全集 | 同上 | ⬜ 待实现阶段 |

> 脚本规格见 DESIGN §10.2。
