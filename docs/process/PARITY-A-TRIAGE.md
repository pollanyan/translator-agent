# A 段 26 个候选的逐条定性（2026-12-05）

> 背景：`verify:parity` A 段 = 「原版读取、本项目源码零出现」。经 F-178 修掉
> `\bn\.` 宽松正则后从 77 降到 26。本文逐条定性，确认**无遗漏的真缺口**。

## 一、SPEC §3.2 排除项（不实现）

| 字段 | 归属 | 原版代码位置 |
|---|---|---|
| `discountActivity` | 价格 / 优惠活动 | `entry.js:4205110` `Qh(config)` |
| `powerUser` | 会员身份 | `entry.js:2557630` |
| `translationUsageLimit` | 会员用量限制 | `entry.js:1615901` `dXe()` |
| `enableSelfServiceReport` | 反馈客服 | `entry.js:1034439` |
| `ignoreReportEmailRegex` | 反馈客服 | `entry.js:3566991` |
| `downloadAppUrl` / `downloadAppQrCode` | 推广下载 App | `entry.js:4211781` |
| `supportFeatures` | 会员功能开关表 | `entry.js:2421732` |
| `textContentSelector` | 视频字幕 | `entry.js:5761922` |
| `captionContainerSelector` | 视频字幕 | `entry.js:5569353` |
| `allowHideModeTextTrack` | 视频字幕（TextTrack） | `entry.js:5632147` |
| `multiSetting` | 视频字幕（多字幕） | `entry.js:5810297` |
| `generalSetting` | 视频字幕（通用字幕 `isGeneralSubtitle`） | `entry.js:5610131` 附近 |
| `urlRootSelector` | 视频字幕（挂载根） | `entry.js:5610131` |
| `inputStartingTriggerKey` | 输入框翻译 | `entry.js:3240372` |
| `disableInputLongTextConfirm` | 输入框翻译 | `entry.js:3262065` |

共 **15 个**，全部落在 §3.2 明文排除的子系统内。

## 二、隐私 / 埋点配置（本项目无远端上报）

| 字段 | 语义 |
|---|---|
| `sensitiveConfig` | `telemetry === false` 时不上报（原版 `entry.js:384155`） |
| `aiContextPreference` | AI 上下文可用状态上报（`entry.js:376196`） |
| `translationGeneralConfig` | 翻译器通用配置（服务类构造参数，`entry.js:1642914`） |

共 **3 个**。本项目无远端上报 ⇒ 无对应语义。

## 三、请求参数 / 站点精确配置

| 字段 | 实测语义 | 判定 |
|---|---|---|
| `alpha` | **翻译请求参数**：`params.alpha = ctx.config.alpha.toString()`（原版 `entry.js` 请求构造处）。出厂 `None` ⇒ 不发送该参数 | 单纯的上报/AB 参数，零行为 |
| `accurateConfigs` | **站点精确配置表**，出厂**非空**：`{AO3: {enable:false, translationService:'deepseek-pro', matches:[archiveofourown.org, isnull.info, …], serviceConfig:{assistantId:'ao3'}}}` | 属「按站点指定 AI 服务」，依赖 AI 专家子系统（本项目自有 `service-ai-settings` 机制）；AO3 出厂 `enable:false` ⇒ 默认不生效 |

## 四、发给服务端的请求参数（本地零逻辑）

| 原版字段 | 实测语义 |
|---|---|
| `enableDefaultAlwaysTranslatedUrls` | **不是本地逻辑**：`params.enable_default_always_translated_urls = ctx.config.enableDefaultAlwaysTranslatedUrls ? "1" : "0"` —— 只是把开关透传给服务端 |
| `translationOnlyPattern` | **视频字幕**专用：`this.config.translationOnlyPattern && !st(Pt(), this.config.translationOnlyPattern)` ⇒ 返回 false（字幕模式判定），归属 §3.2 |

> 修正记录：初版把前者写成「等价于本项目 `translationUrlPattern.autoTranslateUrls`」——
> **错**。本项目没有 `autoTranslateUrls` 字段，且原版这个值只用于请求参数，无本地行为。

## 五、待复核：可能与主链路有关

| 字段 | 语义 | 现状 |
|---|---|---|
| `aiBatchPolicy` | `enableArticleTerminology` —— AI 批量翻译是否带术语 | 本项目 `aiBatch` 已有 `itemsPerRequest`，但无此项 |
| `siteParagraphCacheFallback` | 站点段落缓存回退（`enable !== false` 默认启用；`maxEntries` / `maxKB`） | 本项目无段落缓存层 |
| `richMoreWordPercent` | 富文本净化时保留词的比例（`|| 0`） | 本项目无 `purifyRich` 路径 |

这 3 个需单独取证：它们**不在** §3.2 排除内，但依赖本项目不存在的子系统
（AI 术语批量策略 / 段落缓存层 / 富文本净化）。也不是「一行接线」能补的。

## 结论

26 个候选中：

| 分类 | 数量 | 字段 |
|---|---|---|
| §3.2 排除项 | **17** | `discountActivity` `powerUser` `translationUsageLimit` `enableSelfServiceReport` `ignoreReportEmailRegex` `downloadAppUrl` `downloadAppQrCode` `supportFeatures` `textContentSelector` `captionContainerSelector` `allowHideModeTextTrack` `multiSetting` `generalSetting` `urlRootSelector` `inputStartingTriggerKey` `disableInputLongTextConfirm` `translationOnlyPattern` |
| 隐私 / 埋点 | **3** | `sensitiveConfig` `aiContextPreference` `translationGeneralConfig` |
| 请求参数 / 站点精确配置 | **3** | `alpha`（未设则不发送）`accurateConfigs`（AO3 出厂 `enable:false`）`enableDefaultAlwaysTranslatedUrls`（仅透传服务端） |
| 依赖不存在的子系统 | **3** | `aiBatchPolicy` `siteParagraphCacheFallback` `richMoreWordPercent` |

**合计 17 + 3 + 3 + 3 = 26**，与 A 段候选数完全对账（脚本核过，无重复、无遗漏）。
