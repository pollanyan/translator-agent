# 代码保真度接线报告

> 生成：`node scripts/verify-code-parity.mjs` · 2026-11-16T00:40:12.462Z
> 纯诊断：列出「有没有真参考原版」的可执行证据，不替代人工判定。

## A. 原版代码读取、本项目源码完全没出现的字段

原版提取到 1144 个字段读取名；过滤排除子系统与低频后，候选 **100** 个。

| 字段 | 原版读取次数 |
|---|---|
| `glossary` | 22 |
| `sensitiveConfig` | 8 |
| `textContentSelector` | 8 |
| `disableInputLongTextConfirm` | 6 |
| `ignoreReportEmailRegex` | 6 |
| `translatedText` | 6 |
| `enableSelfServiceReport` | 5 |
| `debug` | 5 |
| `enableEditTranslation` | 5 |
| `pageSessionEpoch` | 5 |
| `onFinish` | 5 |
| `retryAction` | 5 |
| `translateId` | 5 |
| `finalSize` | 5 |
| `sourceFontFamily` | 5 |
| `translationFontFamily` | 5 |
| `enableDefaultAlwaysTranslatedUrls` | 4 |
| `tempTranslateDomainMinutes` | 4 |
| `accurateConfigs` | 4 |
| `translationUsageLimit` | 4 |
| `translationGeneralConfig` | 4 |
| `monkeyAddTimeStampHosts` | 4 |
| `aiBatchPolicy` | 4 |
| `supportFeatures` | 4 |
| `richMoreWordPercent` | 4 |
| `popupMode` | 4 |
| `simpleModeDisabledFeatures` | 4 |
| `translationUrlPattern` | 4 |
| `popupConfig` | 4 |
| `downloadAppUrl` | 4 |
| `downloadAppQrCode` | 4 |
| `translationOnlyPattern` | 4 |
| `generalSetting` | 4 |
| `captionContainerSelector` | 4 |
| `props` | 4 |
| `maxTimeout` | 4 |
| `remote` | 4 |
| `styleGuide` | 4 |
| `partIndex` | 4 |
| `trigger` | 4 |
| `scenes` | 4 |
| `saveState` | 4 |
| `selectedText` | 4 |
| `syncFailed` | 4 |
| `formatVersion` | 4 |
| `imtTranslationOnlyTextBackup` | 4 |
| `triggerKey` | 4 |
| `triggerTimes` | 4 |
| `bounding` | 4 |
| `setTripleAt` | 4 |
| `endPos` | 4 |
| `matteElement` | 4 |
| `toFixed` | 4 |
| `insertBeforeSelector` | 4 |
| `captions` | 4 |
| `alpha` | 3 |
| `blockUrls` | 3 |
| `withAITitleBlockUrls` | 3 |
| `siteParagraphCacheFallback` | 3 |
| `enableSilentTranslation` | 3 |

> 候选不等于缺口：排除依据见 E 节，主链路候选仍需逐个人工确认（禁止改归一化/比较器刷数）。

## B. schema 声明但源码零消费（本项目零消费 ≠ 原版死配置）

声明 85 个字段，本项目零消费 **35** 个。

> ⚠️ **「本项目零消费」不等于「原版死配置」**（F-043，2026-11-16）：
> 「原版读取」列为 **是** 的字段是**真实缺口**（原版确实用，本项目没接）；
> 两列都是「否」才是**出厂死配置**（schema 保留默认值只为配置保真，
> 与 `buildTimeout` / `consumeTimeout` 同类）。
> 逐字段取证与分组方案见 `docs/process/ALIGNMENT-ORIGINAL.md` F-043；
> **未擅自开工**。

| 字段 | 原版读取 |
|---|---|
| `additionalInjectedCss` | **是** |
| `asideMaxTextCount` | **是** |
| `asideMaxTextCountPerParagraph` | **是** |
| `asideMaxWordCount` | **是** |
| `asideMaxWordCountPerParagraph` | **是** |
| `atomicBlockTags` | 否 |
| `cacheCleanIntervalDay` | 否 |
| `cacheMaxAgeDay` | **是** |
| `cleanIntervalDay` | 否 |
| `detectTextBufferLength` | **是** |
| `domCheckTimeout` | **是** |
| `enableDynamicIgnore` | 否 |
| `enableServerDetectLanguage` | **是** |
| `floatEffectParagraphNum` | 否 |
| `globalStyles` | **是** |
| `initTranslationServiceAsSoonAsPossible` | **是** |
| `initialGlobalAttributes` | **是** |
| `languageDetectMinTextCount` | 否 |
| `likePreSelectors` | **是** |
| `lineBreakMaxTextCount` | **是** |
| `longBuildDomLength` | 否 |
| `longBuildPageLength` | **是** |
| `longHtmlTextLength` | **是** |
| `mainFrameMinTextCount` | **是** |
| `mainFrameMinWordCount` | **是** |
| `maxAgeDay` | **是** |
| `pageLangDetectWeight` | **是** |
| `preWhitespaceDetectedTags` | 否 |
| `sameLangTranslationTheme` | **是** |
| `shadowRootSelectors` | 否 |
| `skipEditableCheck` | **是** |
| `toastErrorMinTimes` | **是** |
| `urlChangeDelay` | **是** |
| `visibleDelay` | 否 |
| `waitForSelectorsTimeout` | **是** |

## C. 导出函数定义了但其它源码零调用（实现了没接线）

导出函数 197 个；生产零调用 **2** 个，仅测试引用 **19** 个。

| 函数 | 定义文件 |
|---|---|
| `openOptionsAt` | `src/ui/options/index.ts` |
| `xa` | `src/content/index.ts` |

### 仅测试引用（不算生产接线，但也不算完全死代码）

| 函数 | 定义文件 | 测试引用数 |
|---|---|---|
| `collapseWhitespace` | `src/shared/text.ts` | 6 |
| `deriveCredentialName` | `src/shared/schema/custom-provider.ts` | 5 |
| `findCommonAncestor` | `src/content/scanner.ts` | 6 |
| `hostnameOf` | `src/shared/url.ts` | 12 |
| `isInjectableUrl` | `src/shared/url.ts` | 16 |
| `isLoadingElement` | `src/content/loading.ts` | 5 |
| `isRefusalResponse` | `src/background/services/registry.ts` | 7 |
| `isSameLang` | `src/shared/lang.ts` | 9 |
| `isSameOrigin` | `src/shared/url.ts` | 11 |
| `joinBySeparator` | `src/shared/text.ts` | 6 |
| `matchesNoTranslate` | `src/shared/text.ts` | 6 |
| `meetsParagraphThreshold` | `src/content/scanner.ts` | 6 |
| `parseProviderCatalog` | `src/shared/schema/provider-catalog.ts` | 11 |
| `parseServiceRegistry` | `src/shared/schema/service-definition.ts` | 13 |
| `pathnameOf` | `src/shared/url.ts` | 8 |
| `replacePlaceholder` | `src/content/rich-text.ts` | 5 |
| `resolveLang` | `src/shared/lang.ts` | 16 |
| `shouldTranslate` | `src/shared/text.ts` | 6 |
| `splitBySeparator` | `src/shared/text.ts` | 7 |

## D. CONSUMED_RULE_FIELDS

站点规则可覆盖字段白名单 **49** 个。

## E. 排除白名单分母审计

排除词 **60** 个，分属 **10** 组依据；
未过滤候选 145 个，白名单遮住 **45** 个，
过滤后候选 100 个。每个排除词都有登记依据，无依据即门禁报错。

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

