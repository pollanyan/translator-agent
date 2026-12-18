# 代码保真度接线报告

> 生成：`node scripts/verify-code-parity.mjs` · 2026-12-18T01:54:55.048Z
> 纯诊断：列出「有没有真参考原版」的可执行证据，不替代人工判定。

## A. 原版代码读取、本项目源码完全没出现的字段

原版提取到 309 个字段读取名；过滤排除子系统与低频后，候选 **25** 个。

| 字段 | 原版读取次数 |
|---|---|
| `sensitiveConfig` | 18 |
| `discountActivity` | 11 |
| `textContentSelector` | 8 |
| `powerUser` | 6 |
| `enableSelfServiceReport` | 5 |
| `inputStartingTriggerKey` | 5 |
| `alpha` | 4 |
| `accurateConfigs` | 4 |
| `translationUsageLimit` | 4 |
| `aiBatchPolicy` | 4 |
| `translationOnlyPattern` | 4 |
| `generalSetting` | 4 |
| `captionContainerSelector` | 4 |
| `multiSetting` | 4 |
| `aiContextPreference` | 3 |
| `translationGeneralConfig` | 3 |
| `siteParagraphCacheFallback` | 3 |
| `supportFeatures` | 3 |
| `richMoreWordPercent` | 3 |
| `disableInputLongTextConfirm` | 3 |
| `ignoreReportEmailRegex` | 3 |
| `downloadAppUrl` | 3 |
| `downloadAppQrCode` | 3 |
| `urlRootSelector` | 3 |
| `allowHideModeTextTrack` | 3 |

> 候选不等于缺口：排除依据见 E 节，主链路候选仍需逐个人工确认（禁止改归一化/比较器刷数）。
>
> **逐条定性已完成**（2026-12-05）：`docs/process/PARITY-A-TRIAGE.md` 把本段候选
> 全部归入 §3.2 排除 / 隐私埋点 / 请求参数 / 缺子系统四类，并对账合计。
> 新增候选时必须同步该文件，否则视为未定性。

## B. schema 声明但源码零消费（本项目零消费 ≠ 原版死配置）

声明 169 个字段，本项目零消费 **23** 个。

> ⚠️ **「本项目零消费」不等于「原版死配置」**（F-043，2026-11-16）：
> 「原版读取」列为 **是** 的字段是**真实缺口**（原版确实用，本项目没接）；
> 两列都是「否」才是**出厂死配置**（schema 保留默认值只为配置保真，
> 与 `buildTimeout` / `consumeTimeout` 同类）。
> **逐条定性已完成**（2026-12-05）：`docs/process/PARITY-B-TRIAGE.md` 对「是」的字段
> 全部追到最终消费点并给出判定（真实缺口 / 架构差异 / 零行为 / 不可复刻）。
> 新增「是」的字段必须同步该文件。

> 逐字段取证与分组方案见 `docs/process/ALIGNMENT-ORIGINAL.md` F-043；
> **未擅自开工**。

| 字段 | 原版读取 | 判定 |
|---|---|---|
| `additionalSelectors` | 否 | 出厂死配置 |
| `aiTranslatedCheck` | **是** | 不可复刻（渠道：依赖官方会员侧返回） |
| `atomicBlockTags` | 否 | 出厂死配置 |
| `cacheCleanIntervalDay` | 否 | 出厂死配置 |
| `cleanIntervalDay` | 否 | 出厂死配置 |
| `detectTextBufferLength` | 否 | 出厂死配置 |
| `enableDynamicIgnore` | 否 | 出厂死配置 |
| `enableServerDetectLanguage` | **是** | 依赖后端（服务端语言检测） |
| `floatEffectParagraphNum` | 否 | 出厂死配置 |
| `isEnableGuideTips` | **是** | **真缺口（待处理）** |
| `isEnableNotification` | 否 | 出厂死配置 |
| `languageDetectMinTextCount` | 否 | 出厂死配置 |
| `lineBreakRegexStr` | 否 | 出厂死配置 |
| `longBuildDomLength` | 否 | 出厂死配置 |
| `longBuildPageLength` | 否 | 出厂死配置 |
| `longHtmlTextLength` | **是** | 架构差异（无提交队列 ⇒ 无落点） |
| `preWhitespaceDetectedTags` | 否 | 出厂死配置 |
| `runtimePressureToast` | **是** | 零行为（出厂关闭，开启需原版特有压力监测） |
| `settingsPageVariant` | **是** | 只有 modern 版（本项目无 floating 布局） |
| `shadowRootSelectors` | 否 | 出厂死配置 |
| `telemetry` | **是** | **真缺口（待处理）** |
| `termsDomainWithSelf` | **是** | **真缺口（待处理）** |
| `visibleDelay` | 否 | 出厂死配置 |

## C. 导出函数定义了但其它源码零调用（实现了没接线）

导出函数 498 个；生产零调用 **0** 个，仅测试引用 **27** 个。

（无）

### 仅测试引用（不算生产接线，但也不算完全死代码）

| 函数 | 定义文件 | 测试引用数 |
|---|---|---|
| `assembleTranslatedSentence` | `src/shared/batching.ts` | 5 |
| `collapseWhitespace` | `src/shared/text.ts` | 6 |
| `deriveCredentialName` | `src/shared/schema/custom-provider.ts` | 5 |
| `findCommonAncestor` | `src/content/scanner.ts` | 6 |
| `getSelectionButtonElement` | `src/content/selection/ui.ts` | 2 |
| `getSelectionModalElement` | `src/content/selection/ui.ts` | 2 |
| `hostnameOf` | `src/shared/url.ts` | 12 |
| `isInjectableUrl` | `src/shared/url.ts` | 16 |
| `isLoadingElement` | `src/content/loading.ts` | 5 |
| `isMouseHoverEnabled` | `src/content/mouse-hover/index.ts` | 9 |
| `isSameLang` | `src/shared/lang.ts` | 9 |
| `isSameOrigin` | `src/shared/url.ts` | 11 |
| `joinBySeparator` | `src/shared/text.ts` | 6 |
| `matchesLikePreSelectors` | `src/content/pre-newline.ts` | 6 |
| `matchesNoTranslate` | `src/shared/text.ts` | 6 |
| `parseProviderCatalog` | `src/shared/schema/provider-catalog.ts` | 11 |
| `parseServiceRegistry` | `src/shared/schema/service-definition.ts` | 13 |
| `pathnameOf` | `src/shared/url.ts` | 8 |
| `replacePlaceholder` | `src/content/rich-text.ts` | 5 |
| `resetFontCaches` | `src/shared/font-support.ts` | 2 |
| `resolveLang` | `src/shared/lang.ts` | 16 |
| `resolveSelectionService` | `src/content/selection/index.ts` | 8 |
| `resolveTranslationModeForUrl` | `src/shared/site-url-pattern.ts` | 8 |
| `serviceSupportsLanguage` | `src/shared/service-langs.ts` | 10 |
| `setUiMessageOverride` | `src/ui/i18n.ts` | 6 |
| `shouldTranslate` | `src/shared/text.ts` | 6 |
| `splitBySeparator` | `src/shared/text.ts` | 7 |

## D. CONSUMED_RULE_FIELDS

站点规则可覆盖字段白名单 **54** 个。

## E. 排除白名单分母审计

排除词 **60** 个，分属 **10** 组依据；
未过滤候选 46 个，白名单遮住 **21** 个，
过滤后候选 25 个。每个排除词都有登记依据，无依据即门禁报错。

| 依据 | 排除词数 |
|---|---|
| SPEC §3.2 视频字幕 | 3 |
| SPEC §3.2 漫画/图片翻译、PDF、AI Write | 5 |
| SPEC §3.2 输入框翻译 | 5 |
| SPEC §3.2 悬浮球 / 价格教程 / 反馈客服 / 会员登录 | 8 |
| SPEC §3.2 输入框翻译（含划词 selectionTranslation）/ 分享卡片 | 2 |
| SPEC §3.2 视频字幕子字段（quickButtonRule 挂在 subtitleRule 下） | 1 |
| 触屏手势快捷键（touchShortcuts，SPEC 已定稿 5 条快捷键，其余随排除功能移除） | 1 |
| 本项目不采集遥测（SPEC §8） | 4 |
| 已在 scripts/verify-config-parity.mjs FIELD_WAIVERS / 前缀豁免逐条登记 | 22 |
| bundle 内部对象属性 / 库函数（正则 n.xxx 误提取，非配置字段） | 9 |

### 第三十七轮从白名单移出（旧注释误称 SPEC §3.2 排除）

`glossary` / `term_` / `selection` / `mouseHover` / `interfaceLanguage` /
`shareCard` / `quickButton` / `touchShortcut`；SPEC §3.1 **明确要求术语库**，
§3.2 未列界面多语言与划词悬停 ⇒ 不再以「排除」名义隐去。

### 字段名零出现但已用不同命名实现（非缺口）

| 原版字段 | 本项目等价实现 |
|---|---|
| `interfaceLanguage` | chrome.i18n + public/_locales/ 22 语言（src/shared/i18n.ts） |
| `glossary` | buildTermsPrompt() + glossaries schema（src/background/services/registry.ts） |

### 待逐条定案（不得直接判为「原版无此行为」）

（第三十八轮已全部定案为 SPEC §3.2 排除，见 CHANGELOG §19：
`selectionTranslation`/`shareCardRule`/`floatBallTooltipRule`/`quickButtonRule`（字幕子字段）/`touchShortcutsToggleTranslatePage`）

