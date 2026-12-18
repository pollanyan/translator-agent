/**
 * 原版 v1.35.4 设置页搜索索引的静态注册表（`options_v2.js` 的 `l3`，@2407213）。
 *
 * ⚠️ **不要从 DOM 反推**：原版 `_Pe(e)` @4547104 的第二个循环遍历的就是这张表，
 * 粒度是**设置项**（`general.target-language` / `advanced.translate-title` …），
 * 不是导航页、也不是卡片。合成 `general:3` 这类序号 id 会让 `$xt` 的末级
 * `id.includes(query)` 失效，也会让 `En()` 的 `querySelector` 定位错元素。
 *
 * `label` 取原版 `locales/zh-CN.json` 对 `labelKey` 的解析结果。
 * `route` 是原版导航哈希去掉 `#`（`general` / `mouse_hover` / `translation-rules` …）。
 */

/** 一条原版搜索注册表条目。 */
export interface OriginalSearchEntry {
  /** 原版语义 id，同时是 `data-settings-target` 的取值。 */
  id: string
  /** 原版导航路由（哈希去掉 `#`）。 */
  route: string
  /** 原版 i18n key，保留以便追溯。 */
  labelKey: string
  /** 该注册项的中文文案（原版 zh-CN 解析结果）。 */
  label: string
}

export const ORIGINAL_SEARCH_REGISTRY: readonly OriginalSearchEntry[] = [
  {
    id: 'developer.mode',
    route: 'developer',
    labelKey: 'settingsV2.general.developerMode',
    label: '开发者模式',
  },
  {
    id: 'developer.debug',
    route: 'developer',
    labelKey: 'settingsV2.general.debug',
    label: '调试日志',
  },
  {
    id: 'developer.beta',
    route: 'developer',
    labelKey: 'settingsV2.general.beta',
    label: 'Beta 功能',
  },
  {
    id: 'developer.user-rules',
    route: 'developer',
    labelKey: 'settingsV2.general.userRules',
    label: '用户规则',
  },
  {
    id: 'developer.css',
    route: 'developer',
    labelKey: 'settingsV2.general.css',
    label: '注入 CSS',
  },
  {
    id: 'developer.full-config',
    route: 'developer',
    labelKey: 'settingsV2.general.fullConfig',
    label: '完整用户配置',
  },
  {
    id: 'developer.runtime',
    route: 'developer',
    labelKey: 'settingsV2.general.runtime',
    label: '运行时数据',
  },
  { id: 'developer.region', route: 'developer', labelKey: 'label.region', label: '国家地区切换' },
  {
    id: 'general.interface-language',
    route: 'general',
    labelKey: 'settingsV2.general.interfaceLanguage',
    label: '界面语言',
  },
  {
    id: 'general.target-language',
    route: 'general',
    labelKey: 'settingsV2.general.targetLanguage',
    label: '默认目标语言',
  },
  {
    id: 'general.appearance',
    route: 'general',
    labelKey: 'settingsV2.general.appearance',
    label: '插件外观',
  },
  {
    id: 'advanced.reading-mode',
    route: 'general',
    labelKey: 'settingsV2.webpage.readingMode',
    label: '阅读方式',
  },
  {
    id: 'advanced.learning-mode',
    route: 'general',
    labelKey: 'settingsV2.subtitle.learningMode',
    label: '开启学习模式',
  },
  {
    id: 'advanced.source-translation-order',
    route: 'general',
    labelKey: 'settingsV2.webpage.sourceTranslationOrder',
    label: '原译文排序',
  },
  {
    id: 'advanced.translation-line-break',
    route: 'general',
    labelKey: 'translationLineBreakSettingTitle',
    label: '译文换行设置',
  },
  {
    id: 'advanced.same-language-style',
    route: 'general',
    labelKey: 'settingsV2.webpage.sameLangTranslationThemeTitle',
    label: '近似语言译文区分',
  },
  {
    id: 'advanced.translation-style',
    route: 'general',
    labelKey: 'settingsV2.webpage.translationStyle',
    label: '译文样式',
  },
  {
    id: 'advanced.paragraph-loading',
    route: 'general',
    labelKey: 'settingsV2.webpage.paragraphLoading',
    label: '段落与加载',
  },
  {
    id: 'advanced.line-break',
    route: 'general',
    labelKey: 'settingsV2.webpage.enableLineBreak',
    label: '长段落自动换行',
  },
  {
    id: 'advanced.line-break-max-characters',
    route: 'general',
    labelKey: 'settingsV2.webpage.lineBreakMaxTextCount',
    label: '换行后，每句话允许的最大字符数量',
  },
  {
    id: 'advanced.loading-theme',
    route: 'general',
    labelKey: 'settingsV2.webpage.loadingThemeTitle',
    label: '译文加载样式',
  },
  {
    id: 'advanced.translation-area',
    route: 'general',
    labelKey: 'settingsV2.webpage.translationArea',
    label: '翻译范围',
  },
  {
    id: 'advanced.translate-title',
    route: 'general',
    labelKey: 'settingsV2.webpage.isTranslateTitle',
    label: '翻译网页标题',
  },
  {
    id: 'advanced.same-language-check',
    route: 'general',
    labelKey: 'settingsV2.webpage.sameLangCheck',
    label: '检测页面语言与目标语言是否相同',
  },
  {
    id: 'advanced.continuous-translation',
    route: 'general',
    labelKey: 'settingsV2.webpage.continuousTranslation',
    label: '连续翻译',
  },
  {
    id: 'advanced.site-auto-translate',
    route: 'general',
    labelKey: 'settingsV2.webpage.enableSiteAutoTranslate',
    label: '站内页面自动翻译',
  },
  {
    id: 'advanced.temp-domain-duration',
    route: 'general',
    labelKey: 'settingsV2.webpage.tempTranslateDomainTitle',
    label: '手动翻译后的站内自动翻译时长',
  },
  {
    id: 'advanced.rules',
    route: 'general',
    labelKey: 'settingsV2.webpage.rules',
    label: '规则与例外',
  },
  {
    id: 'advanced.options',
    route: 'general',
    labelKey: 'settingsV2.webpage.advancedOptions',
    label: '高级选项',
  },
  {
    id: 'advanced.paragraph-min-text',
    route: 'general',
    labelKey: 'settingsV2.webpage.paragraphMinTextCountField',
    label: '翻译段落所需的最少字符数',
  },
  {
    id: 'advanced.first-screen-characters',
    route: 'general',
    labelKey: 'settingsV2.webpage.beforeCharacters',
    label: '首屏预翻译字符数',
  },
  {
    id: 'advanced.translate-to-page-end',
    route: 'general',
    labelKey: 'settingsV2.webpage.translateToTheBottomOfThePage',
    label: '进入网页后立即翻译到页面底部',
  },
  {
    id: 'translation-rules.webpage',
    route: 'translation-rules',
    labelKey: 'settingsV2.rules.title',
    label: '翻译规则',
  },
  {
    id: 'translation-rules.priority',
    route: 'translation-rules',
    labelKey: 'settingsV2.rules.priorityTitle',
    label: '自动翻译规则优先级',
  },
  {
    id: 'translation-rules.translate-area-websites',
    route: 'translation-rules',
    labelKey: 'settingsV2.rules.translateAreaWebsites',
    label: '翻译所有内容的网址',
  },
  {
    id: 'translation-rules.websites',
    route: 'translation-rules',
    labelKey: 'settingsV2.rules.websites',
    label: '网址规则',
  },
  {
    id: 'translation-rules.languages',
    route: 'translation-rules',
    labelKey: 'settingsV2.rules.languages',
    label: '语言规则',
  },
  {
    id: 'translation-rules.display-mode',
    route: 'translation-rules',
    labelKey: 'settingsV2.rules.displayMode',
    label: '显示模式覆盖',
  },
  {
    id: 'translation-rules.theme-websites',
    route: 'translation-rules',
    labelKey: 'settingsV2.rules.themeWebsites',
    label: '译文样式适用网址',
  },
  {
    id: 'translation-rules.floating',
    route: 'translation-rules',
    labelKey: 'settingsV2.rules.floating',
    label: '悬浮球规则',
  },
  {
    id: 'translation-rules.selection-translation',
    route: 'translation-rules',
    labelKey: 'settingsV2.rules.selectionTranslation',
    label: '划词翻译规则',
  },
  {
    id: 'translation-rules.input',
    route: 'translation-rules',
    labelKey: 'settingsV2.rules.input',
    label: '输入翻译规则',
  },
  {
    id: 'translation-rules.ai-writing',
    route: 'translation-rules',
    labelKey: 'settingsV2.rules.aiWriting',
    label: 'AI Write 规则',
  },
  {
    id: 'selection-translation.enabled',
    route: 'selection-translation',
    labelKey: 'settingsV2.selection.enableSelectionTranslationTitle',
    label: '启用划词翻译',
  },
  {
    id: 'selection-translation.auto-read',
    route: 'selection-translation',
    labelKey: 'settingsV2.selection.autoRead',
    label: '自动朗读译文',
  },
  {
    id: 'selection-translation.same-language',
    route: 'selection-translation',
    labelKey: 'settingsV2.selection.sameLanguage',
    label: '原文与目标语言相同时仍翻译',
  },
  {
    id: 'selection-translation.trigger-mode',
    route: 'selection-translation',
    labelKey: 'settingsV2.selection.triggerMode',
    label: '划词翻译触发方式',
  },
  {
    id: 'selection-translation.icon-trigger-mode',
    route: 'selection-translation',
    labelKey: 'settingsV2.selection.iconTriggerMode',
    label: '当触发方式为图标或小圆点时',
  },
  {
    id: 'selection-translation.icon-style',
    route: 'selection-translation',
    labelKey: 'settingsV2.selection.iconStyle',
    label: '划词图标',
  },
  {
    id: 'selection-translation.shortcut',
    route: 'selection-translation',
    labelKey: 'settingsV2.selection.mode.shortcut.title',
    label: '快捷键',
  },
  {
    id: 'selection-translation.service',
    route: 'selection-translation',
    labelKey: 'settingsV2.selection.service',
    label: '划词翻译服务',
  },
  {
    id: 'selection-translation.rules',
    route: 'selection-translation',
    labelKey: 'settingsV2.selection.rules',
    label: '规则与例外',
  },
  {
    id: 'area-translation.enabled',
    route: 'area-translation',
    labelKey: 'settingsV2.area.enableAreaTransTitle',
    label: '启用圈选翻译',
  },
  {
    id: 'area-translation.ocr-service',
    route: 'area-translation',
    labelKey: 'settingsV2.area.ocrService',
    label: '图像识别服务',
  },
  {
    id: 'area-translation.trigger-key',
    route: 'area-translation',
    labelKey: 'settingsV2.area.shortcut',
    label: '圈选翻译快捷键',
  },
  {
    id: 'mouse-hover.trigger',
    route: 'mouse_hover',
    labelKey: 'settingsV2.mouseHover.title',
    label: '鼠标悬停',
  },
  {
    id: 'mouse-hover.hold-key',
    route: 'mouse_hover',
    labelKey: 'settingsV2.mouseHover.holdKeySetting',
    label: '触发按键',
  },
  {
    id: 'mouse-hover.trigger-effect',
    route: 'mouse_hover',
    labelKey: 'settingsV2.mouseHover.triggerEffect',
    label: '触发效果',
  },
  {
    id: 'mouse-hover.translation-service',
    route: 'mouse_hover',
    labelKey: 'settingsV2.common.translationService',
    label: '翻译服务',
  },
  {
    id: 'input.enabled',
    route: 'input',
    labelKey: 'settingsV2.input.enableInputTranslation',
    label: '启用输入框翻译',
  },
  {
    id: 'input.translation-mode',
    route: 'input',
    labelKey: 'settingsV2.input.inputTranslationModeLabel',
    label: '保留原文',
  },
  {
    id: 'input.translation-service',
    route: 'input',
    labelKey: 'settingsV2.common.translationService',
    label: '翻译服务',
  },
  {
    id: 'input.target-language',
    route: 'input',
    labelKey: 'settingsV2.input.inputTargetLanguage',
    label: '默认目标语言',
  },
  {
    id: 'input.quick-translate',
    route: 'input',
    labelKey: 'settingsV2.input.quickTrigger',
    label: '敏捷触发方式',
  },
  {
    id: 'input.shortcut',
    route: 'input',
    labelKey: 'settingsV2.input.translateCurrentInput',
    label: '快捷键设置',
  },
  {
    id: 'input.starting-trigger-key',
    route: 'input',
    labelKey: 'settingsV2.input.inputStartingTriggerKeyTitle',
    label: '部分输入分隔符',
  },
  {
    id: 'input.trailing-trigger-key',
    route: 'input',
    labelKey: 'settingsV2.input.inputTrailingTriggerKeyTitle',
    label: '敏捷触发按键',
  },
  {
    id: 'input.trigger-timeout',
    route: 'input',
    labelKey: 'settingsV2.input.inputTrailingTriggerKeyTimeout',
    label: '结尾触发时间',
  },
  {
    id: 'input.auto-language',
    route: 'input',
    labelKey: 'settingsV2.input.inputAutoLanguageEnable.label',
    label: '自动识别对话语言',
  },
  {
    id: 'input.page-auto-language',
    route: 'input',
    labelKey: 'settingsV2.input.autoLanguagePageEnable.label',
    label: '自动识别页面语言',
  },
  {
    id: 'ai-writing.enabled',
    route: 'ai-writing',
    labelKey: 'settingsV2.aiWriting.enable',
    label: '启用 AI Write 回复功能',
  },
  {
    id: 'ai-writing.shortcut',
    route: 'ai-writing',
    labelKey: 'settingsV2.aiWriting.shortcut',
    label: '快捷键',
  },
  {
    id: 'input.exclude-urls',
    route: 'input',
    labelKey: 'settingsV2.common.inputTranslationBlockUrlsTitle',
    label: '切勿在以下网址中启用输入框翻译',
  },
  {
    id: 'ai-assistant.catalog',
    route: 'ai',
    labelKey: 'settingsV2.aiAssistant.assistant',
    label: 'AI 专家',
  },
  { id: 'terms.catalog', route: 'terms', labelKey: 'settingsV2.terms.terms', label: 'AI 术语库' },
  {
    id: 'terms.result-behavior',
    route: 'terms',
    labelKey: 'settingsV2.terms.resultBehavior',
    label: '结果行为',
  },
  {
    id: 'terms.highlights',
    route: 'terms',
    labelKey: 'settingsV2.terms.articleTerminology.hover.highlightTerms',
    label: '显示已生效术语',
  },
  {
    id: 'ai-refined.enabled',
    route: 'ai-refined',
    labelKey: 'settingsV2.aiRefined.popup.enableAIContext',
    label: '启用 AI 精翻',
  },
  {
    id: 'terms.smart-extraction',
    route: 'terms',
    labelKey: 'settingsV2.terms.articleTerminology.hover.smartExtraction',
    label: '智能提取术语',
  },
  {
    id: 'terms.extraction-results',
    route: 'terms',
    labelKey: 'settingsV2.terms.articleTerminology.hover.showExtractionResults',
    label: '显示提取结果',
  },
  {
    id: 'terms.extraction-sites',
    route: 'terms',
    labelKey: 'settingsV2.terms.articleTerminology.settings.manageSites',
    label: '已支持智能提取术语的网站',
  },
  {
    id: 'services.webpage',
    route: 'services',
    labelKey: 'settingsV2.webpage.service',
    label: '网页翻译服务',
  },
  {
    id: 'services.subtitle',
    route: 'services',
    labelKey: 'settingsV2.subtitle.service',
    label: '字幕翻译服务',
  },
  {
    id: 'shortcuts.common',
    route: 'shortcuts',
    labelKey: 'settingsV2.shortcuts.common',
    label: '常用操作',
  },
  {
    id: 'shortcuts.command.toggleTranslatePage',
    route: 'shortcuts',
    labelKey: 'browser.toggleTranslatePage',
    label: '翻译当前网页',
  },
  {
    id: 'shortcuts.command.toggleSidePanel',
    route: 'shortcuts',
    labelKey: 'browser.toggleSidePanel',
    label: '打开侧边栏',
  },
  // ⚠️ 2026-12-12（F-356）：`shortcuts.command.translateInputBox` 已删除 ——
  //   输入框翻译属 SPEC §3.2 明确排除项，HTML 行已删（F-356）⇒ 留着搜索条目
  //   会让用户搜到「翻译当前输入框内容」但点不动（与 F-256 修掉的
  //   `toggleVideoSubtitlePreTranslation` 同型漏项）。
  {
    id: 'shortcuts.touch.touchShortcutsToggleTranslatePage',
    route: 'shortcuts',
    labelKey: 'touchShortcutsToggleTranslatePage',
    label: '设置触屏手势来翻译网页/显示原文',
  },
  {
    id: 'shortcuts.touch.touchShortcutsInputTranslate',
    route: 'shortcuts',
    labelKey: 'touchShortcutsInputTranslate',
    label: '设置移动端输入框翻译手势',
  },
  {
    id: 'shortcuts.hover',
    route: 'shortcuts',
    labelKey: 'settingsV2.shortcuts.hover',
    label: '悬停翻译',
  },
  {
    id: 'shortcuts.command.toggleMouseHoverTranslateDirectly',
    route: 'shortcuts',
    labelKey: 'settingsV2.shortcuts.command.toggleMouseHoverTranslateDirectly',
    label: '在页面上临时启用或关闭鼠标悬停直接翻译',
  },
  {
    id: 'shortcuts.touch.touchShortcutsToggleTranslateTouchElement',
    route: 'shortcuts',
    labelKey: 'touchShortcutsToggleTranslateTouchElement',
    label: '设置触屏手势翻译指定段落',
  },
  {
    id: 'shortcuts.area',
    route: 'shortcuts',
    labelKey: 'settingsV2.shortcuts.area',
    label: '圈选翻译',
  },
  {
    id: 'shortcuts.page-subtitle',
    route: 'shortcuts',
    labelKey: 'settingsV2.shortcuts.pageSubtitle',
    label: '页面翻译',
  },
  {
    id: 'shortcuts.command.toggleTranslateTheWholePage',
    route: 'shortcuts',
    labelKey: 'browser.toggleTranslateTheWholePage',
    label: '显示 / 隐藏译文',
  },
  {
    id: 'shortcuts.command.toggleTranslateTheMainPage',
    route: 'shortcuts',
    labelKey: 'settingsV2.shortcuts.command.toggleTranslateTheMainPage',
    label: '翻译页面主要区域/显示原文',
  },
  {
    id: 'shortcuts.command.toggleTranslationMask',
    route: 'shortcuts',
    labelKey: 'settingsV2.shortcuts.command.toggleTranslationMask',
    label: '切换当前页面译文为模糊效果（学习模式）',
  },
  {
    id: 'shortcuts.command.toggleTranslateToThePageEndImmediately',
    route: 'shortcuts',
    labelKey: 'browser.toggleTranslateToThePageEndImmediately',
    label: '翻译到页面底部',
  },
  {
    id: 'shortcuts.command.toggleOnlyTransation',
    route: 'shortcuts',
    labelKey: 'browser.toggleOnlyTransation',
    label: '切换仅译文',
  },
  // ⚠️ 2026-12-06（F-256）：`shortcuts.command.toggleVideoSubtitlePreTranslation`
  // 已移除 —— 视频字幕属 SPEC §3.2，HTML 行已在 F-253 删除，
  // 搜索条目残留会让用户搜到「预翻译视频字幕」但点不动。
  {
    id: 'shortcuts.touch.touchShortcutsToggleTranslationMask',
    route: 'shortcuts',
    labelKey: 'touchShortcutsToggleTranslationMask',
    label: '设置触屏手势显示翻译遮罩/显示原文',
  },
  {
    id: 'shortcuts.touch.touchShortcutsToggleTranslatePageOnlyTranslation',
    route: 'shortcuts',
    labelKey: 'touchShortcutsToggleTranslatePageOnlyTranslation',
    label: '设置触屏手势切换双语/仅译文模式',
  },
  {
    id: 'shortcuts.services',
    route: 'shortcuts',
    labelKey: 'settingsV2.shortcuts.services',
    label: '指定翻译服务',
  },
  {
    id: 'services.mouse-hover',
    route: 'services',
    labelKey: 'settingsV2.mouseHover.service',
    label: '悬停翻译服务',
  },
  {
    id: 'services.selection-translation',
    route: 'services',
    labelKey: 'settingsV2.selection.service',
    label: '划词翻译服务',
  },
  {
    id: 'services.area-translation',
    route: 'services',
    labelKey: 'settingsV2.area.ocrService',
    label: '图像识别服务',
  },
  {
    id: 'services.input',
    route: 'services',
    labelKey: 'settingsV2.input.service',
    label: '输入翻译服务',
  },
  {
    id: 'subtitle.auto-enable',
    route: 'subtitle',
    labelKey: 'settingsV2.subtitle.autoEnable',
    label: '自动开启双语字幕翻译',
  },
  {
    id: 'subtitle.site-overrides',
    route: 'subtitle',
    labelKey: 'settingsV2.subtitle.siteOverrides',
    label: '站点自动开启覆盖',
  },
  {
    id: 'subtitle.quick-button',
    route: 'subtitle',
    labelKey: 'settingsV2.subtitle.quickButton',
    label: '显示字幕设置快捷按钮',
  },
  {
    id: 'subtitle.youtube-auto-enable',
    route: 'subtitle',
    labelKey: 'settingsV2.subtitle.youtubeAutoEnable',
    label: 'YouTube 自动开启字幕翻译',
  },
  {
    id: 'subtitle.pre-translation',
    route: 'subtitle',
    labelKey: 'settingsV2.subtitle.preTranslation',
    label: '优先使用沉浸式翻译字幕',
  },
  {
    id: 'subtitle.youtube-asr',
    route: 'subtitle',
    labelKey: 'settingsV2.subtitle.ytAsr',
    label: '普通 ASR 分段优化',
  },
  {
    id: 'subtitle.youtube-ai-asr',
    route: 'subtitle',
    labelKey: 'settingsV2.subtitle.ytAIAsr',
    label: 'AI ASR 分段优化',
  },
  {
    id: 'subtitle.human-preferred',
    route: 'subtitle',
    labelKey: 'settingsV2.subtitle.humanSubtitlesPreferred',
    label: '优先使用人工字幕',
  },
  {
    id: 'subtitle.ai-preferred',
    route: 'subtitle',
    labelKey: 'settingsV2.subtitle.aiSubtitlePreferred',
    label: '自动启用 AI 字幕',
  },
  {
    id: 'subtitle.meeting-auto-enable',
    route: 'subtitle',
    labelKey: 'settingsV2.subtitle.meetingAutoEnableSubtitle',
    label: '会议网站自动开启字幕',
  },
  {
    id: 'subtitle.filter-ambient-sounds',
    route: 'subtitle',
    labelKey: 'settingsV2.subtitle.filterAmbientSounds',
    label: '过滤环境音字幕',
  },
  {
    id: 'subtitle.translation-service',
    route: 'subtitle',
    labelKey: 'settingsV2.subtitle.service',
    label: '字幕翻译服务',
  },
  {
    id: 'subtitle.translation-mode',
    route: 'subtitle',
    labelKey: 'settingsV2.subtitle.display',
    label: '字幕显示',
  },
  {
    id: 'subtitle.display-order',
    route: 'subtitle',
    labelKey: 'settingsV2.subtitle.displayOrder',
    label: '字幕显示顺序',
  },
  {
    id: 'subtitle.learning-mode',
    route: 'subtitle',
    labelKey: 'settingsV2.subtitle.learningMode',
    label: '开启学习模式',
  },
  {
    id: 'subtitle.styles',
    route: 'subtitle',
    labelKey: 'settingsV2.subtitle.stylesSetting',
    label: '字幕样式',
  },
  {
    id: 'subtitle.supported-sites',
    route: 'subtitle',
    labelKey: 'settingsV2.subtitle.supportedSites',
    label: '支持范围',
  },
  {
    id: 'subtitle.auto-adapt-check',
    route: 'subtitle',
    labelKey: 'settingsV2.subtitle.autoAdaptCheck',
    label: '自动适配字幕（Beta）',
  },
  {
    id: 'subtitle.auto-adapt-sites',
    route: 'subtitle',
    labelKey: 'settingsV2.subtitle.autoAdaptSites',
    label: '已自动适配的视频网站',
  },
  {
    id: 'subtitle.disabled',
    route: 'subtitle',
    labelKey: 'settingsV2.subtitle.disable',
    label: '禁用视频字幕翻译',
  },
  {
    id: 'manga.floating-ball',
    route: 'manga',
    labelKey: 'settingsV2.manga.entry',
    label: '漫画翻译入口',
  },
  {
    id: 'manga.image-tools',
    route: 'manga',
    labelKey: 'settingsV2.manga.enableTools',
    label: '显示图片翻译按钮',
  },
  {
    id: 'manga.image-tools-delay',
    route: 'manga',
    labelKey: 'settingsV2.manga.toolsDelayTime',
    label: '工具出现延迟',
  },
  {
    id: 'manga.image-hover',
    route: 'manga',
    labelKey: 'settingsV2.manga.enableMouseHover',
    label: '鼠标悬停在图片上触发图片翻译',
  },
  {
    id: 'manga.touch-shortcut',
    route: 'manga',
    labelKey: 'settingsV2.manga.touchShortcutsToggleTranslateTouchAndImgElement',
    label: '触控翻译手势',
  },
  {
    id: 'manga.image-provider',
    route: 'manga',
    labelKey: 'settingsV2.common.chooseProvider',
    label: '选择一个服务提供商',
  },
  {
    id: 'manga.supported-sites',
    route: 'manga',
    labelKey: 'settingsV2.manga.supportedSites',
    label: '支持范围',
  },
  {
    id: 'floating.enabled',
    route: 'floating',
    labelKey: 'settingsV2.floating.enable',
    label: '显示悬浮球',
  },
  {
    id: 'floating.click-type',
    route: 'floating',
    labelKey: 'settingsV2.floating.clickType',
    label: '点击悬浮球',
  },
  {
    id: 'floating.side-panel-entry',
    route: 'floating',
    labelKey: 'settingsV2.floating.sidePanelEntry',
    label: '侧边栏入口显示',
  },
  {
    id: 'floating.hover-delay',
    route: 'floating',
    labelKey: 'settingsV2.floating.hoverSidePanelDelay',
    label: '悬浮球拓展项显示延迟',
  },
  {
    id: 'floating.position',
    route: 'floating',
    labelKey: 'settingsV2.floating.fixedPosition',
    label: '固定位置',
  },
  {
    id: 'floating.transparency',
    route: 'floating',
    labelKey: 'settingsV2.floating.opacity',
    label: '透明度',
  },
  {
    id: 'floating.mini',
    route: 'floating',
    labelKey: 'settingsV2.floating.mini',
    label: '缩小悬浮球',
  },
  {
    id: 'floating.action-settings',
    route: 'floating',
    labelKey: 'settingsV2.floating.showSettings',
    label: '显示控制面板',
  },
  {
    id: 'floating.action-feedback',
    route: 'floating',
    labelKey: 'settingsV2.floating.showFeedback',
    label: '显示反馈',
  },
  {
    id: 'floating.rules',
    route: 'floating',
    labelKey: 'settingsV2.floating.blockedSitesTitle',
    label: '不显示悬浮球的网站',
  },
  {
    id: 'import-export.local',
    route: 'import_export',
    labelKey: 'settingsV2.importExport.local',
    label: '本地备份',
  },
  // ⚠️ 2026-12-06（F-256）：`import-export.account`（同步到云端）与
  // `import-export.drive`（Google Drive）**已移除** —— 两者都属 SPEC §3.2
  // 「登录与会员」，本项目不渲染对应 DOM。保留的后果是搜索能搜到、点不动
  // （与 F-252 的 about.help/community/legal 同一类问题，由
  // `npm run audit:ui-controls` 的 [A] 维度自动检出）。
  {
    id: 'import-export.history',
    route: 'import_export',
    labelKey: 'settingsV2.importExport.history',
    label: '历史与高级',
  },
  {
    id: 'import-export.reset',
    route: 'import_export',
    labelKey: 'settingsV2.common.reset',
    label: '重置设置',
  },
  { id: 'about.brand', route: 'about', labelKey: 'settingsV2.about.brand', label: '品牌与版本' },
  { id: 'about.runtime', route: 'about', labelKey: 'settingsV2.about.runtime', label: '运行提醒' },
  {
    id: 'about.privacy',
    route: 'about',
    labelKey: 'settingsV2.about.cachePrivacy',
    label: '缓存与隐私',
  },
  // ⚠️ 2026-12-06（F-252）：`about.help` / `about.community` / `about.legal`
  // **已从本表移除**。它们属 SPEC §3.2 排除项（使用教程 / 问题反馈 / 法律信息），
  // 本项目**不渲染对应 DOM**。此前保留条目是为了「对齐原版 `l3` 静态表的条目数」，
  // 但后果是：**用户能搜到「帮助与反馈」「联系与社区」「法律信息」，
  // 点下去毫无反应**（`En()` 的 `querySelector` 返回 null ⇒ 静默 no-op）。
  // 这是假控件——比少一条搜索结果更糟。搜索表只应包含**可跳转**的项。
] as const
