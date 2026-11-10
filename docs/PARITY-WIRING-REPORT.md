# 代码保真度接线报告

> 生成：`node scripts/verify-code-parity.mjs` · 2026-11-10T15:00:22.461Z
> 纯诊断：列出「有没有真参考原版」的可执行证据，不替代人工判定。

## A. 原版代码读取、本项目源码完全没出现的字段

原版提取到 1144 个字段读取名；过滤排除子系统与低频后，候选 **104** 个。

| 字段 | 原版读取次数 |
|---|---|
| `glossary` | 22 |
| `sensitiveConfig` | 8 |
| `textContentSelector` | 8 |
| `disableInputLongTextConfirm` | 6 |
| `ignoreReportEmailRegex` | 6 |
| `translatedText` | 6 |
| `enableSelfServiceReport` | 5 |
| `selectTranslationFont` | 5 |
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
| `sameLangTranslationTheme` | 4 |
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
| `inflight` | 4 |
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
| `hasMark` | 4 |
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

> 候选不等于缺口：排除依据见 E 节，主链路候选仍需逐个人工确认（禁止改归一化/比较器刷数）。

## B. schema 声明但源码零消费（死配置）

声明 99 个字段，零消费 **40** 个。

| 字段 |
|---|
| `additionalInjectedCss` |
| `additionalSelectors` |
| `asideMaxTextCount` |
| `asideMaxTextCountPerParagraph` |
| `asideMaxWordCount` |
| `asideMaxWordCountPerParagraph` |
| `atomicBlockTags` |
| `cacheCleanIntervalDay` |
| `cacheMaxAgeDay` |
| `cleanIntervalDay` |
| `detectTextBufferLength` |
| `domCheckTimeout` |
| `enableDynamicIgnore` |
| `enableServerDetectLanguage` |
| `excludeRegexps` |
| `floatEffectParagraphNum` |
| `globalAttributes` |
| `globalStyles` |
| `initTranslationServiceAsSoonAsPossible` |
| `initialGlobalAttributes` |
| `injectedCss` |
| `languageDetectMinTextCount` |
| `likePreSelectors` |
| `lineBreakMaxTextCount` |
| `lineBreakRegexStr` |
| `longBuildDomLength` |
| `longBuildPageLength` |
| `longHtmlTextLength` |
| `mainFrameMinTextCount` |
| `mainFrameMinWordCount` |
| `maxAgeDay` |
| `pageLangDetectWeight` |
| `preWhitespaceDetectedTags` |
| `repeatTranslateNum` |
| `shadowRootSelectors` |
| `skipEditableCheck` |
| `toastErrorMinTimes` |
| `urlChangeDelay` |
| `visibleDelay` |
| `waitForSelectorsTimeout` |

## C. 导出函数定义了但其它源码零调用（实现了没接线）

导出函数 170 个；生产零调用 **13** 个，仅测试引用 **8** 个。

| 函数 | 定义文件 |
|---|---|
| `collapseWhitespace` | `src/shared/text.ts` |
| `deriveCredentialName` | `src/shared/schema/custom-provider.ts` |
| `findCommonAncestor` | `src/content/scanner.ts` |
| `hostnameOf` | `src/shared/url.ts` |
| `isInjectableUrl` | `src/shared/url.ts` |
| `isSameLang` | `src/shared/lang.ts` |
| `isSameOrigin` | `src/shared/url.ts` |
| `joinBySeparator` | `src/shared/text.ts` |
| `parseProviderCatalog` | `src/shared/schema/provider-catalog.ts` |
| `parseServiceRegistry` | `src/shared/schema/service-definition.ts` |
| `pathnameOf` | `src/shared/url.ts` |
| `resolveLang` | `src/shared/lang.ts` |
| `xa` | `src/content/index.ts` |

### 仅测试引用（不算生产接线，但也不算完全死代码）

| 函数 | 定义文件 | 测试引用数 |
|---|---|---|
| `decideParagraphParsing` | `src/content/paragraph-stability.ts` | 5 |
| `isRefusalResponse` | `src/background/services/registry.ts` | 7 |
| `matchesNoTranslate` | `src/shared/text.ts` | 6 |
| `meetsParagraphThreshold` | `src/content/scanner.ts` | 6 |
| `recordParagraphLength` | `src/content/paragraph-stability.ts` | 8 |
| `replacePlaceholder` | `src/content/rich-text.ts` | 5 |
| `shouldTranslate` | `src/shared/text.ts` | 6 |
| `splitBySeparator` | `src/shared/text.ts` | 4 |

## D. CONSUMED_RULE_FIELDS

站点规则可覆盖字段白名单 **49** 个。

## E. 排除白名单分母审计

排除词 **60** 个，分属 **10** 组依据；
未过滤候选 150 个，白名单遮住 **46** 个，
过滤后候选 104 个。每个排除词都有登记依据，无依据即门禁报错。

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

