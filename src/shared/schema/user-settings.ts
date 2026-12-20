/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * 用户设置 schema。
 *
 * 证据：recovery-v1.34.4-unpack/original-default-config.json 顶层字段 + `generalRule`
 * 参见 docs/delivery/DESIGN.md §10.1.1、§10.1.2。
 */

import { z } from 'zod'

import { TRANSLATION_FONTS } from '../translation-fonts.ts'
import {
  SELECTION_LANG_OVERRIDES,
  SELECTION_PROMPT,
  SELECTION_SYSTEM_PROMPT,
} from '../selection-prompts.ts'

import {
  aiAssistantIdsSchema,
  aiAssistantsMatchesSchema,
  aiAssistantsSchema,
  customAiAssistantsSchema,
} from './ai-assistant.ts'
import { serviceRichTranslateOverrideSchema } from './service-rich-translate.ts'
import { termLibrariesSchema } from './term-libraries.ts'

/** 翻译展示模式。原版 `translationMode`：`dual`（双语）/ `translation`（仅译文）。 */
export const translationModeSchema = z.enum(['dual', 'translation'])

/** 译文插入位置。原版 `translationPosition`：`before` / `after`。 */
export const translationPositionSchema = z.enum(['before', 'after'])

/**
 * 段落判定与 DOM 行为配置。
 *
 * 全部默认值取自 recovery-v1.34.4-unpack/original-default-config.json → `generalRule`，
 * 逐字段核对见 docs/delivery/DESIGN.md §10.1.2。
 */
export const generalRuleSchema = z.looseObject({
  // —— 段落判定阈值 ——
  /** 段落最小字符数。原版 2。 */
  paragraphMinTextCount: z.number().int().min(0).default(2),
  /** 段落最小词数。原版 1。 */
  paragraphMinWordCount: z.number().int().min(0).default(1),
  /** 块级最小字符数。原版 24。 */
  blockMinTextCount: z.number().int().min(0).default(24),
  /** 块级最小词数。原版 4。 */
  blockMinWordCount: z.number().int().min(0).default(4),
  /** 段落二次切分规则（v1.35.4 新增，出厂 `[]`）。 */
  paragraphGroupingRules: z.array(z.string()).default([]),
  /** 侧栏最大字符数。原版 1000。 */
  asideMaxTextCount: z.number().int().min(0).default(1000),
  /** 侧栏最大词数。原版 200。 */
  asideMaxWordCount: z.number().int().min(0).default(200),
  /** 侧栏单段最大字符数。原版 67。 */
  asideMaxTextCountPerParagraph: z.number().int().min(0).default(67),
  /** 侧栏单段最大词数。原版 12。 */
  asideMaxWordCountPerParagraph: z.number().int().min(0).default(12),
  /** 换行最大字符数。原版 0。 */
  lineBreakMaxTextCount: z.number().int().min(0).default(0),
  /** 主框架最小字符数。原版 50。 */
  mainFrameMinTextCount: z.number().int().min(0).default(50),
  /** 主框架最小词数。原版 5。 */
  mainFrameMinWordCount: z.number().int().min(0).default(5),
  /** 语言检测最小字符数。原版 50。 */
  languageDetectMinTextCount: z.number().int().min(0).default(50),

  // —— 触摸快捷键（原版 `generalRule.touchShortcuts*` / `fingerCountTo*`）——
  //
  // 出厂全是下面这些值（`recovery-v1.36.5-unpack/original-1365/default_config.json` 的 `generalRule`）：
  //   touchShortcutsToggleTranslatePage: "fingers.4"
  //   touchShortcutsInputTranslate / …TranslationMask / …PageOnlyTranslation /
  //   …TouchElement: "touchShortcutsOff"
  //   touchShortcutsToggleTranslateTouchElementPreferenceKey: "slide.left"
  //   fingerCountToToggleTranslagePageWhenTouching: 4
  //   fingerCountToTranslationMaskWhenTouching / …PageOnlyTranslationWhenTouching: 0
  //
  // 手势取值（原版 `kdt` 注册表，`content_main.js` @「var Idt={touchShortcutsOff」）：
  //   "touchShortcutsOff" | "multipleClick.2|3|4" | "slide.left|right" | "fingers.2|3|4|5"
  // ⚠️ `Translage` 是原版的拼写（非本项目笔误），字段名必须逐字一致。
  /** 4 指触摸 ⇒ 翻译网页。出厂 `"fingers.4"`。 */
  touchShortcutsToggleTranslatePage: z.string().default('fingers.4'),
  /** 触摸 ⇒ 切换译文模糊（学习模式）。出厂关闭。 */
  touchShortcutsToggleTranslationMask: z.string().default('touchShortcutsOff'),
  /** 触摸 ⇒ 切换仅译文。出厂关闭。 */
  touchShortcutsToggleTranslatePageOnlyTranslation: z.string().default('touchShortcutsOff'),
  /** 触摸 ⇒ 翻译被触摸的元素。出厂关闭。 */
  touchShortcutsToggleTranslateTouchElement: z.string().default('touchShortcutsOff'),
  /** 该手势的触发方向（`slide.left` / `slide.right`）。出厂 `"slide.left"`。 */
  touchShortcutsToggleTranslateTouchElementPreferenceKey: z.string().default('slide.left'),
  /** 触摸 ⇒ 翻译输入框内容。出厂关闭。 */
  touchShortcutsInputTranslate: z.string().default('touchShortcutsOff'),
  /** `touchShortcutsToggleTranslatePage` 的指数回退值。出厂 4。 */
  fingerCountToToggleTranslagePageWhenTouching: z.number().int().min(0).default(4),
  /** `touchShortcutsToggleTranslationMask` 的指数回退值。出厂 0。 */
  fingerCountToToggleTranslationMaskWhenTouching: z.number().int().min(0).default(0),
  /** `touchShortcutsToggleTranslatePageOnlyTranslation` 的指数回退值。出厂 0。 */
  fingerCountToToggleTranslagePageOnlyTranslationWhenTouching: z.number().int().min(0).default(0),

  /**
   * 正文区域规则（原版 `generalRule.bodyRule`）。
   *
   * 证据：recovery-v1.34.4-unpack/original-default-config.json → generalRule.bodyRule
   * 站点规则可用 `bodyRule.add` 追加 `bodySelector` / `articleSelector`
   * （原版维基规则：`#content` / `#bodyContent`）。
   */
  bodyRule: z
    .looseObject({
      enable: z.boolean().default(true),
      bodySelector: z.string().optional(),
      articleSelector: z.string().optional(),
      articleChildTags: z.array(z.string()).default(['P']),
      articleChildTagsNum: z.number().int().min(0).default(4),
      minTextLength: z.number().int().min(0).default(800),
      bodyIsRoot: z.boolean().default(false),
    })
    .prefault({}),

  // —— DOM 落点 ——
  /** 译文容器标签。原版 `font`。 */
  targetWrapperTag: z.string().default('font'),
  /** 译文前缀策略。原版 `smart`。 */
  wrapperPrefix: z.string().default('smart'),
  /** 译文后缀策略。原版 `smart`。 */
  wrapperSuffix: z.string().default('smart'),
  /** 主题模式类名。原版 `translationClasses`（空数组）。 */
  translationClasses: z.array(z.string()).default([]),
  /**
   * 译文主题（原版 `generalRule.translationTheme`）。
   *
   * 原版配置里的默认值是 `null`，但**运行时**取值为 `"none"`
   * （证据：原插件对夹具页的译文类名是
   * `immersive-translate-target-translation-theme-none`）。
   * 主题类会加在译文 wrapper 与 inner 上（DESIGN §12.1）。
   */
  translationTheme: z.string().default('none'),

  // —— 标签白/黑名单 ——
  inlineTags: z
    .array(z.string())
    .default([
      'A',
      'ABBR',
      'FONT',
      'ACRONYM',
      'B',
      'INS',
      'DEL',
      'RUBY',
      'RP',
      'RB',
      'BDO',
      'MARK',
      'BIG',
      'RT',
      'NOBR',
      'CITE',
      'DFN',
      'EM',
      'I',
      'LABEL',
      'Q',
      'S',
      'SMALL',
      'SPAN',
      'STRONG',
      'SUB',
      'SUP',
      'U',
      'KBD',
      'TT',
      'VAR',
      'IMG',
      'CODE',
      'SCRIPT',
      'STYLE',
      'LINK',
      'TIME',
      'META',
      'WBR',
      'RELIN-HC',
      'RELIN-HIGHLIGHT',
      'RELIN-ORIGIN',
      'RELIN-TARGET',
      'NOBR',
      'XQDD_HIGHLIGHT_NEW_WORD',
      'RW-HIGHLIGHT',
      'HYPOTHESIS-HIGHLIGHT',
    ]),
  allBlockTags: z
    .array(z.string())
    .default([
      'BODY',
      'HGROUP',
      'CONTENT',
      'ADDRESS',
      'ARTICLE',
      'ASIDE',
      'DETAILS',
      'BLOCKQUOTE',
      'SELECT',
      'OPTION',
      'CANVAS',
      'DD',
      'DL',
      'DT',
      'FIELDSET',
      'FIGCAPTION',
      'FIGURE',
      'FOOTER',
      'HEADER',
      'FORM',
      'HR',
      'MAIN',
      'SUMMARY',
      'NAV',
      'NOSCRIPT',
      'PRE',
      'SECTION',
      'TABLE',
      'TFOOT',
      'UL',
      'VIDEO',
      'P',
      'DIV',
      'H1',
      'H2',
      'H3',
      'H4',
      'H5',
      'H6',
      'UL',
      'LI',
      'OL',
      'BR',
      'PICTURE',
      'TBODY',
      'TR',
      'TD',
      'TH',
      'SOURCE',
      'C-WIZ',
      'BUTTON',
      'TURBO-FRAME',
      'README-TOC',
    ]),
  atomicBlockTags: z.array(z.string()).default([]),
  bodyTranslateTags: z.array(z.string()).default(['FOOTER', 'ASIDE', 'BUTTON', 'NAV']),
  forceTranslateTags: z.array(z.string()).default([]),
  excludeTags: z
    .array(z.string())
    .default([
      'TITLE',
      'LINK',
      'SCRIPT',
      'STYLE',
      'TEXTAREA',
      'SVG',
      'G',
      'NOSCRIPT',
      'BASE',
      'PRE',
      'KBD',
      'WBR',
      'RT',
      'RP',
      'META',
      'MATH',
      'TTS-SENTENCE',
      'AIO-CODE',
      'RELIN-TARGET',
      'DATETIME',
    ]),
  stayOriginalTags: z
    .array(z.string())
    .default([
      'CODE',
      'TT',
      'IMG',
      'SUP',
      'SUB',
      'SAMP',
      'math',
      'semantics',
      'mrow',
      'mo',
      'mfrac',
      'msup',
      'mi',
      'mn',
      'msqrt',
      'd-math',
    ]),

  // —— 选择器 ——
  selectors: z.array(z.string()).default([]),
  excludeSelectors: z.array(z.string()).default(['[default-translate]']),
  /**
   * 按 CSS 选择器分组的正则排除表（原版 `generalRule.excludeSelectorsRegexes`）。
   *
   * 证据：`content_main.js` `M9()` @2233255 → `OGe()` @2233433 → `HC()` @1373569；
   * `Si()` @2269350 在整页 `body` 口径下把它清空。消费实现见
   * `src/content/exclude-regexps.ts`（`matchesExcludeRegexps`）。
   */
  excludeSelectorsRegexes: z.record(z.string(), z.array(z.string())).default({
    'td,th': [
      '/^[A-Z0-9\\-_.]+$/g',
      '^[0-9,]+\\s+tokens$',
      '^Up to [a-zA-Z]*\\s+\\d*$',
      '^(/[a-zA-Z0-9\\-_.]+)+$',
      '^Model$',
      '^[a-z]+-[0-9]+B\\*?$',
    ],
    '[default-translate] a': ['/^.{0,50}$/'],
    '.breadcrumbs': ['/^.{0,50}$/'],
  }),
  /**
   * 扫描前给页面元素打全局属性（原版 `generalRule.initialSelectorGlobalAttributes`）。
   *
   * 证据：`DQe()` @2361719 只在 `translationArea === "main"` 时调
   * `Cce(document.body, ...)`；`Cce()` @2236072 逐选择器设置属性。
   * 与 `excludeSelectors` 默认的 `"[default-translate]"` 配套工作。
   */
  initialSelectorGlobalAttributes: z.record(z.string(), z.record(z.string(), z.string())).default({
    header: { header: '1', 'default-translate': 'no' },
    'footer:last-of-type': { 'default-translate': 'no' },
    'nav:last-of-type': { side: '1', 'default-translate': 'no' },
    nav: { side: '1', 'default-translate': 'no' },
  }),
  /**
   * 跳过「视口可见性观察」的选择器（原版 `generalRule.skipIgnoreSelectors`）。
   *
   * 证据：`content_main.js` @2337007 —— 段落入队时
   * `Sr(h.commonAncestorContainer, c.skipIgnoreSelectors)` 命中就直接渲染
   * （`t2(e,t,r,o)`），不进 `paragraphVisibleObserver`；
   * `xce()`（@2235294）也用它豁免隐藏判定：
   * `CN(o) && !Sr(i, t.skipIgnoreSelectors)`。
   *
   * 原版默认 `["select", "option"]`（recovery-v1.34.4-unpack/original-default-config.json）。
   * 实采 F-024：`<option>` 与隐藏 `<select>` 的 rect 恒为 0×0，
   * IntersectionObserver 永不报「相交」⇒ 这些段落永远不译；
   * 原版靠这个豁免立即翻，所以 P1-C1 原版 60 个 option / 我们此前 39 个。
   */
  skipIgnoreSelectors: z.array(z.string()).default(['select', 'option']),
  additionalSelectors: z
    .array(z.string())
    .default([
      'h1',
      'section h2',
      'section h3',
      'section h4',
      'main h2',
      'main h3',
      'main h4',
      '.article-title',
      '.article-subtitle',
      '.article_title',
      '.article_subtitle',
      '.article__title',
      '.articleTitle',
      '.Article__content',
      '.titleLink',
      '.summary',
      '.headline',
      '.page-content',
      'aside.note',
      'aside.article-comments',
      'aside.onebox',
    ]),
  additionalExcludeSelectors: z
    .array(z.string())
    .default([
      '[contenteditable="true"]',
      '.uacc-clickable',
      '#monica-content-root',
      '#immersive-translate-popup',
      '#immersive-translate-float-ball',
      '.social-share',
      '.post__footer',
      '.share-nav',
      '.o-share',
      '[data-toolbar=share]',
      'rp',
      'rt',
      '.prism-code',
      '.enlighter-code',
      '.rc-CodeBlock',
      '[role=code]',
      '#omni-extension',
      '.omni-item',
      'div[data-paste-markdown-skip]',
      'table.highlight',
      'div[class^=codeBlockContent]',
      'div[class^=codeBlockLines]',
      'div[class^=token-line]',
      '#liuchan-window > .liuchan-container > *',
      '.material-icons',
      'material-icon',
      'i.fa',
      'i[class^=fa-]',
      '.imt-notranslate',
      '.notranslate',
      '[translate=no]',
      '.navmenu-container',
      '.google-symbols',
      'span[class^=material-symbols-]',
      'h1 br',
      'h2 br',
      'h3 br',
      'h4 br',
      '.easyscholar-ranking',
      '.pdfViewer .textLayer span[role=presentation]',
      '.rpv-core__text-layer > span[role=presentation]',
      'time',
      '.countdown',
      '.visuallyhidden',
      '.sider-search-inner.gpt-light',
      '#stageTime',
      '.example-header',
      'times',
      '[value=ka]',
    ]),
  stayOriginalSelectors: z.array(z.string()).default([]),
  /**
   * 追加的「保留原文」选择器（原版 `generalRule.additionalStayOriginalSelectors`）。
   *
   * 证据：recovery-v1.34.4-unpack/original-default-config.json → `generalRule.additionalStayOriginalSelectors`
   * （31 条，含 **`kbd`**）；原版在 entry.js:596039 处把它
   * **拼进** `stayOriginalSelectors`（`stayOriginalTags + stayOriginalSelectors
   * + additionalStayOriginalSelectors`）。
   *
   * ⚠️ **为什么关键**：`<kbd>` 同时在 `excludeTags` 里（→ 原版折进 `excludeSelectors`）
   * 与 `additionalStayOriginalSelectors` 里 —— 原版 `M9()`（entry.js:522454）的
   * 判定顺序是「命中排除项 → 再看是否命中**保留原文** → 命中就不排除」。
   * ⇒ `<kbd>` 最终**不是**被排除，而是当「保留原文」处理（发引擎时是占位符，
   * 译后原样还原）—— 实测 MDN：原版译文里保留着 `Shift` / `Enter`。
   * 我们此前没实现这个字段 → `<kbd>` 被整棵跳过 → 译文里「按住 键的同时按下 键」
   * （键名丢了）。
   */
  additionalStayOriginalSelectors: z
    .array(z.string())
    .default([
      'span.katex',
      '.math-block',
      '.MathJax_Preview',
      '.MathJax_Display',
      '.math-container',
      '.MathJax',
      '.MathJax_SVG',
      'math-renderer',
      '[aria-labelledby^="MathJax-SVG"]',
      '.mwe-math-element',
      'em[translate=no]',
      'code[translate=no]',
      'a[translate=no]',
      'b[translate=no]',
      'span.math.inline',
      'span.math.display',
      '.ltx_Math',
      '.mathjax-block',
      '.MathJax_CHTML',
      'kbd',
      'span.pretex-inline',
      'span.math-inline',
      '.reference-citations',
      '.code',
      "[data-test='json-editor']",
      '.jp-CodeMirrorEditor',
      'cds-code-snippet',
      '.interactive-markdown__code',
      'span.variable[translate=no]',
      '#ace-editor',
      'table.processedcode',
    ]),
  /** 追加的「保留原文」标签（原版 `generalRule.additionalStayOriginalTags`，默认空）。 */
  additionalStayOriginalTags: z.array(z.string()).default([]),
  extraInlineSelectors: z
    .array(z.string())
    .default(['p a span', 'article a span', 'p > span a span', 'a[data-testid="Link"] span']),
  extraBlockSelectors: z
    .array(z.string())
    .default([
      'turbo-frame',
      'readme-toc',
      '#hs_cos_wrapper_post_body',
      '#hs_cos_wrapper_post_body',
      'option',
      'ul > li',
      'label',
      'button',
      "[class*='menu-button']",
      'br',
      '.xt-google-domain-link-metrics',
    ]),
  /**
   * 追加的强制行内选择器（原版 `generalRule.additionalInlineSelectors`）。
   *
   * 证据：原版 entry.js:19125 ——
   * `extraInlineSelectors: rule.extraInlineSelectors.concat(rule.additionalInlineSelectors)`。
   */
  additionalInlineSelectors: z
    .array(z.string())
    .default([
      '.MathJax_Preview',
      '.MathJax',
      'math',
      '.highlighter--highlighted',
      '.rw-highlight',
      'ruby *',
      'p button',
    ]),

  // —— 行为开关 ——
  /** 是否启用服务端语言检测。原版 true。 */
  enableServerDetectLanguage: z.boolean().default(true),
  /** 是否翻译标题。原版 true。 */
  isTranslateTitle: z.boolean().default(true),
  /** 是否跳过可编辑元素。原版 false。 */
  skipEditableCheck: z.boolean().default(false),
  /** 是否启用动态忽略。原版 true。 */
  enableDynamicIgnore: z.boolean().default(true),
  /** 是否清理富文本 HTML。原版 true。 */
  purifyRichHtml: z.boolean().default(true),
  /** 是否启用延迟渲染。原版 true。 */
  enableDeferredRender: z.boolean().default(true),
  /** 延迟渲染的 rootMargin。原版 "0% 0px 35% 0px"。 */
  deferredRenderRootMargin: z.string().default('0% 0px 35% 0px'),

  // —— 时序 ——
  /** DOM 检查超时（毫秒）。原版 500。 */
  domCheckTimeout: z.number().int().min(0).default(500),
  /** URL 变化延迟（毫秒）。原版 50。 */
  urlChangeDelay: z.number().int().min(0).default(50),
  /** DOM 变化延迟（毫秒）。原版 10。 */
  mutationChangeDelay: z.number().int().min(0).default(10),
  /**
   * SPA URL 变化时按新 URL 重匹配站点规则并重建翻译会话（原版 `rYe()` @2383492）。
   * 出厂 `true`。此前本项目只在 `verify-config-parity.mjs` 的豁免清单里
   * 「登记未实现」——用户在 options 里改这个开关也完全不生效。
   */
  urlChangeUpdateRule: z.boolean().default(true),
  /**
   * 站点自动翻译开关（原版 `Tge()` @2373352）。出厂 `true`。
   * 关闭时，换页且当前有译文 ⇒ 直接还原原文（`Uc()`），不再重建会话。
   */
  enableSiteAutoTranslate: z.boolean().default(true),
  /** 可见性延迟（毫秒）。原版 0。 */
  visibleDelay: z.number().int().min(0).default(0),
  /** 错误提示最小次数（原版 20 次才 toast，避免刷屏）。 */
  toastErrorMinTimes: z.number().int().min(1).default(20),
  /**
   * 等这些选择器**全部出现**后才开始翻译（原版 `qvt()`，`content_main.js`
   * 的 `initPage()` 时序：紧跟 `urlChangeDelay` 之后）。
   * 出厂 `[]` ⇒ 不等待；v1.35.4 的 808 条站点规则里 **1 条**设了它
   * （`redditList` → `['[data-testid=post_author_link]']`）。
   */
  waitForSelectors: z.array(z.string()).default([]),
  /** 等待选择器超时（毫秒）。原版 3000。 */
  waitForSelectorsTimeout: z.number().int().min(0).default(3000),

  // —— 语言检测 ——
  /** 语言检测服务顺序。原版 ["free-model","google","bing","babel-lite-free","siliconcloud","zhipu"]。 */
  detectionServiceOrder: z
    .array(z.string())
    .default(['free-model', 'google', 'bing', 'babel-lite-free', 'siliconcloud', 'zhipu']),
  /** 是否按段落检测语言。原版 false。 */
  detectParagraphLanguage: z.boolean().default(false),

  // —— 长度与规模阈值 ——
  /** 首字母字号（段落首字母放大）。原版 35。 */
  paragraphFirstLetterFontSize: z.number().int().min(0).default(35),
  /** 重复翻译次数上限。原版 0。 */
  repeatTranslateNum: z.number().int().min(0).default(0),
  /** 文本缓冲检测长度。原版 0。 */
  detectTextBufferLength: z.number().int().min(0).default(0),
  /** 小代码块长度上限。原版 30。 */
  smallCodeLength: z.number().int().min(0).default(30),
  /** 长 HTML 文本长度上限。原版 500000。 */
  longHtmlTextLength: z.number().int().min(0).default(500_000),
  /** 长 DOM 构建长度上限。原版 3000。 */
  longBuildDomLength: z.number().int().min(0).default(3000),
  /** 长页面构建长度上限。原版 50。 */
  longBuildPageLength: z.number().int().min(0).default(50),
  /** 浮动效果段落数。原版 -1（不启用）。 */
  floatEffectParagraphNum: z.number().int().default(-1),
  /** 浮动效果块级段落数。原版 4。 */
  floatBlockEffectParagraphs: z.number().int().min(0).default(4),
  /** 原版 `I9()`：为 true 时译文里保留 HTML 标签，不做 < > 转义。出厂 undefined(=false)。 */
  encodeHtmlTag: z.boolean().default(false),
  /** 原版 `I9()` 的 `ADD_TAGS`：DOMPurify 额外允许的自定义标签（16 项）。 */
  domPurifyAddTags: z
    .array(z.string())
    .default([
      'iframe',
      'button',
      'select',
      'option',
      'mjx-container',
      'mjx-math',
      'use',
      'd-math',
      'mathml',
      'asciimath',
      'latex',
      'mathmlword',
      'semantics',
      'annotation-xml',
      'annotation',
      'ci',
    ]),
  /** 块级译文附加样式。原版空串；t1() 会追加 display:inline 与 spacing 变量。 */
  translationBlockStyle: z.string().default(''),
  /** 尽早初始化翻译服务。原版 true。 */
  initTranslationServiceAsSoonAsPossible: z.boolean().default(true),

  /** 内置术语库。原版 [{"k":"LLM","v":""},{"k":"LLMs","v":""}]。 */
  glossaries: z.array(z.object({ k: z.string(), v: z.string() })).default([
    { k: 'LLM', v: '' },
    { k: 'LLMs', v: '' },
  ]),

  // —— 语言检测权重 ——
  /** 页面语言检测的取值权重（原版 {"html":1,"body":1,"tab":1}）。 */
  pageLangDetectWeight: z.record(z.string(), z.number()).default({ html: 1, body: 1, tab: 1 }),
  /** 可见区域监听的屏幕范围（原版 [0,0,2,0]）。 */
  visibleObserverScreens: z.array(z.number().int()).default([0, 0, 2, 0]),

  // —— 其它（loose 承载）——
  /**
   * 全局属性表（原版 `generalRule.globalAttributes`）。
   *
   * 选择器 → 属性名 → 属性值。属性值可为 `null` ⇒ 原版 `Q3()` /
   * `Sce()` 会 `removeAttribute` 该属性。
   * 出厂 `{"x-p": {"translate": "unset;"}}`。
   */
  globalAttributes: z
    .record(z.string(), z.record(z.string(), z.string().nullable()))
    .default({ 'x-p': { translate: 'unset;' } }),
  /** 初始化批处理的全局属性表（原版 `generalRule.initialGlobalAttributes`）。 */
  initialGlobalAttributes: z
    .record(z.string(), z.record(z.string(), z.string().nullable()))
    .default({}),
  /**
   * 动态注入的 CSS（原版 `generalRule.injectedCss`）。
   *
   * 数组按 `join("\n")` 拼串；字符串原样用（801 条站点规则里 4 条是字符串）。
   */
  injectedCss: z
    .union([z.array(z.string()), z.string()])
    .default([
      ".immersive-translate-target-wrapper[dir='rtl'] {text-align: right;display:block!important;}",
      "[dir='rtl'] .immersive-translate-target-wrapper:not([dir]) {text-align:left;direction:ltr;}",
      '[imt-translation-dir=rtl] [data-imt-translation-only] {text-align:right;}',
      '.immersive-translate-target-wrapper {word-break:break-word; user-select:text; font-feature-settings:normal;}',
      '[imt-state=dual] .immersive-translate-target-translation-block-wrapper-theme-dividingLine::before {display:block;}',
      '[imt-trans-position=before] .immersive-translate-target-translation-block-wrapper {display:block!important;}',
      '[data-imt-clamp-unlocked] {scrollbar-width: none;-ms-overflow-style: none;}',
      '[data-imt-clamp-unlocked]::-webkit-scrollbar {display: none;}',
      'table [data-imt-split-divider] {display: none !important;}',
    ]),
  /**
   * 追加在 `injectedCss` 之后的 CSS（原版 `generalRule.additionalInjectedCss`）。
   * 拼接口径：`"\n" + 数组 join("\n")`（原版 `$h()` 的第 ③ 层）。
   */
  additionalInjectedCss: z.union([z.array(z.string()), z.string()]).default([]),
  /**
   * 全局样式表（原版 `generalRule.globalStyles`）：选择器 → cssText。
   * 扫描遍历中对命中元素施加（原版 `E9()`）。
   */
  globalStyles: z.record(z.string(), z.string()).default({}),
  excludeRegexps: z
    .array(z.string())
    .default([
      '(&lt;\\\\/?[a-zA-Z0-9]+(?:[^&gt;]*?)&gt;)',
      '(^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})',
      '(<canvas>)',
    ]),
  noTranslateRegexp: z.array(z.string()).default([
    // v1.36.5 新增：纯货币金额（如 `$12.99`、`USD 1,234.50`）无需翻译。
    "^(?:(?:[$€£¥￥₽₩₹₱₫฿₺₪₴₦₸¢]|(?:US|CA|C|AU|A|NZ|HK|SG|S|R|NT|MX)\\$|USD|EUR|GBP|JPY|CNY|RUB|KRW|INR|CAD|AUD|NZD|CHF|HKD|TWD|SGD|SEK|NOK|DKK|PLN|CZK|HUF|RON|UAH|TRY|ILS|AED|SAR|QAR|KWD|EGP|ZAR|NGN|BRL|MXN|ARS|CLP|COP|THB|VND|IDR|MYR|PHP|PKR|BDT|KZT)[ \\u00A0\\u202F]*(?:\\d+(?:[.,]\\d+)?|\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d{1,3}(?:\\.\\d{3})+(?:,\\d+)?|\\d{1,3}(?:[ '’\\u00A0\\u202F]\\d{3})+(?:[.,]\\d+)?)|(?:\\d+(?:[.,]\\d+)?|\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d{1,3}(?:\\.\\d{3})+(?:,\\d+)?|\\d{1,3}(?:[ '’\\u00A0\\u202F]\\d{3})+(?:[.,]\\d+)?)[ \\u00A0\\u202F]*(?:[$€£¥￥₽₩₹₱₫฿₺₪₴₦₸¢]|(?:US|CA|C|AU|A|NZ|HK|SG|S|R|NT|MX)\\$|USD|EUR|GBP|JPY|CNY|RUB|KRW|INR|CAD|AUD|NZD|CHF|HKD|TWD|SGD|SEK|NOK|DKK|PLN|CZK|HUF|RON|UAH|TRY|ILS|AED|SAR|QAR|KWD|EGP|ZAR|NGN|BRL|MXN|ARS|CLP|COP|THB|VND|IDR|MYR|PHP|PKR|BDT|KZT))$",
    '^\\d+.+ago$',
    '^\\d+\\s+MIN\\s+READ$',
    '^[\\u200B\\u200C\\u200D\\u2060\\uFEFF]+$',
    '^[\\uD800-\\uDBFF][\\uDC00-\\uDFFF]$',
    '^[a-zA-Z]{1}$',
    '^[•↓ · ]$',
    '<img id=0>',
    '<canvas id=0>',
    '•••',
  ]),
  lineBreakRegexStr: z
    .string()
    .default(
      'etc\\.|Mr\\.|Mrs\\.|Ms\\.|Dr\\.|Prof\\.|Sr\\.|Jr\\.|U\\.S\\.|U\\.K\\.|Co\\.|Inc\\.|Ltd\\.|St\\.',
    ),
  /**
   * 原版 `generalRule.likePreSelectors` 出厂 **["pre"]**（1.34.4
   * `default_config.content.json`）。`Np()` @2242601 在
   * `isTransformPreTagNewLine`（默认 false）为真时用 `Sr()`(=`_s`) 命中
   * 这些元素并交给 `Sg()`/`kce()` 做 pre 换行格式化 ⇒ 默认零行为影响，
   * 但站点规则覆盖开关时必须拿到正确值。此前误写空数组。
   */
  likePreSelectors: z.array(z.string()).default(['pre']),
  /**
   * 原版 v1.36.5 `k9e()` @2553595：`<pre>` 未命中空行压缩时也标记
   * `imtRawHtml` / `data-imt-pre` 并重写 innerHTML（10 条站点规则置 true）。
   */
  forceFormatPre: z.boolean().optional(),
  /**
   * 原版 v1.36.5 段落聚合 `A()`：每个段落闭合时从尾部剔除空文本或命中该正则的节点
   * （facebook / webofscience / skool 3 条规则）。
   */
  skipTrailTextRegex: z.string().optional(),
  /**
   * 原版 v1.36.5 富文本构造（`t1()` 尾部）：富文本部件数 / 纯文本词数超过该比值时
   * 丢弃 html 形态、退回纯文本（twitter / substack / feishu 等 6 条规则）。
   */
  richMoreWordPercent: z.coerce.number().min(0).optional(),
  /**
   * 原版 `XQe()` @2374139：`_s(t,n)||_b(t,n)` —— mutation 节点自身或
   * **祖先**命中即忽略。出厂 11 项（含 `font.immersive-translate-target-wrapper *`
   * 防止译文 wrapper 内部变化触发回扫）。此前误写空数组 ⇒ 整条链出厂关闭。
   */
  mutationExcludeSelectors: z
    .array(z.string())
    .default([
      'span.highlighter--highlighted',
      'span.highlighter-ext',
      'mark',
      'msreadoutspan',
      'rw-highlight',
      'web-highlight',
      'font.immersive-translate-target-wrapper *',
      'pre',
      'pre code',
      '.uacc-clickable',
      '#immersiveTranslateImgLoading *',
    ]),
  /**
   * 原版 `vge()` @2378730：`ece(B, n)` = 自身或**后代**命中即丢弃整个
   * 动态 root。与 `mutationExcludeSelectors` 是**两条独立判定**，不能合并进
   * `closest` 链（含 `body` 会让所有 mutation 恒被忽略）。出厂 14 项。
   */
  mutationExcludeContainsSelectors: z
    .array(z.string())
    .default([
      'markerow8',
      'span.highlighter--highlighted',
      'span.highlighter-ext',
      'msreadoutspan',
      'rw-highlight',
      'web-highlight',
      'msreadoutspan',
      "[class*='rgh-seen-']",
      '[isInvalidTag]',
      'mh',
      'body',
      'relin-hc',
      'x-p',
      'app-keyword-content',
    ]),
  /**
   * 命中即**不是**块级的选择器（原版 `generalRule.atomicBlockSelectors`）。
   *
   * 证据：原版 mK_2.js:10752-10754 —— 块级判定被 `atomicBlockSelectors` 推翻。
   */
  atomicBlockSelectors: z.array(z.string()).default(['relin-hc', 'x-p', 'app-keyword-content']),
  /**
   * 原版 `Ore()` 的 `ignoreRichSelectors`：容器内有命中后代时整段退回纯文本形态。
   * ⚠️ 出厂 **非空**（6 个批注/高亮选择器），此前误写成空数组 ⇒
   *  ruby / relin-hc 等段落仍走 HTML 形态，与原版行为不同。
   */
  ignoreRichSelectors: z
    .array(z.string())
    .default([
      'relin-hc',
      'x-p',
      'ruby',
      'xqdd_highlight_new_word',
      'rw-highlight',
      'hypothesis-highlight',
    ]),
  shadowRootSelectors: z.array(z.string()).default([]),
  preWhitespaceDetectedTags: z.array(z.string()).default(['DIV', 'SPAN']),
  /**
   * 原版 `generalRule.mutationConfig`（1.34.4 出厂值，5 项）。
   *
   * ⚠️ 2026-11-08 第二十五轮走读更正：原版 v1.34.4 的 8 个打包 JS
   * （含 4.27MB `content_main.js`）中，`buildTimeout` / `consumeTimeout`
   * **字面量零出现**，只存在于 `default_config*.json` ⇒ 是死配置，
   * 代码根本不读。本项目保留默认值只为配置保真，「未接线」不构成功能缺口。
   * `mutationConfig` 实际被读取的字段仅 `enableObserver`(`tw/AO`)、
   * `checkSelfUpdate`(`XQe`)、`paragraphStableWindow`(`rge`)、
   * `enableUrlChange`(`Tge`，出厂未设置 ⇒ falsy，`ZQe()` 不触发)。
   *
   * 证据（本机 v1.34.4 `content_main.js`）：
   * - `tw()`   @2361102：`enableObserver === false` ⇒ 不挂动态容器观察器。
   * - `AO()`   @2366559：`enableObserver === false` ⇒ `dynamicObserverDeferred = true`。
   * - `XQe()`  @2373847：`checkSelfUpdate && eYe(e)`，`eYe()` = 该 mutation 的
   *   added+removed 节点**全部**是自有译文节点时整条忽略。
   * - `vge()`  @2376361：`paragraphStableWindow !== false` 时启用段落稳定窗口
   *   （`rge()` @2354788 的 shouldSkip / shouldDelay）。
   * - `buildTimeout` / `consumeTimeout` = 100：动态批处理的构建/消费节流。
   *
   * ⚠️ 本项目已接线 `enableObserver`（关闭时不挂观察器）；
   * `checkSelfUpdate` 已于 **F-072（2026-11-24）** 接线：
   * `src/content/mutation-filter.ts` 的 `isSelfUpdateMutation()` 逐字复刻
   * 原版 `eYe()`（added+removed 节点**全部**是自有节点 ⇒ 整条忽略），
   * 由 `src/content/dynamic-rescan.ts` 的 `foldRecord()` 在原版 `XQe()` 的
   * 同一判定位消费（`rule.mutationConfig?.checkSelfUpdate !== false` 时启用）。
   * `paragraphStableWindow` 的判定内核逐字复刻在
   * `src/content/paragraph-stability.ts`（17 条单测），已由动态重扫阶段 3 接线：
   * `src/content/dynamic-queue.ts` 的 dirty-root 批处理队列驱动记录，
   * `src/content/dynamic-rescan.ts` 的 `x()` 在段落解析前调用
   * `decideParagraphParsing()`（skip 打 `stable-window` 标记并清已译，delay 入
   * `Vp` 1100ms 重试），见 `docs/process/CODE-PARITY.md` §8。
   * 此前整个对象在 schema 与 src 中零出现 ⇒ 用户配置完全不生效。
   *
   * ⚠️ **2026-11-16（批 4）改为 `looseObject`**：原版的 `mutationConfig`
   * 是**开放对象** —— 站点规则用 `mutationConfig.add` 追加字段，
   * 801 条规则里有 **9 条**这么做：
   * - 5 条加 `buildTimeout` / `consumeTimeout`（原版**零消费** ⇒ 死配置，
   *   合并进来无害）；
   * - 2 条加 `paragraphStableWindow: false`（**原版消费**，
   *   `vge()` W:25577）—— 本项目也消费该字段；
   * - 2 条加 `enableUrlChange: true`（**原版消费**，`Tge()` entry.js:25372
   *   → `ZQe()`）—— 见 `src/content/url-rule-watch.ts`。
   * ⇒ 用严格 `z.object` 会把这些**站点级覆盖整个丢掉**。
   * ⚠️ **声明字段仍是 5 个**（与原版出厂值逐字段一致，不新增声明）。
   */
  mutationConfig: z
    .looseObject({
      consumeTimeout: z.number().int().min(0).default(100),
      buildTimeout: z.number().int().min(0).default(100),
      checkSelfUpdate: z.boolean().default(true),
      enableObserver: z.boolean().default(true),
      paragraphStableWindow: z.boolean().default(true),
    })
    .prefault({}),
  /**
   * 原版 `generalRule.preTranslateLimiter`（More 抽屉 B4）。
   *
   * 键表结构（证据：`entry.js:19095-19106`、`original-default-config.json`）：
   * - `keys`            : string[] —— 列出有哪些 key（如 `side` / `header`）；
   * - `[key].selectors` : string[] —— 该 key 的选择器；
   * - `[key].enableTranslate` : boolean —— 是否把选择器并入翻译范围。
   *
   * ⚠️ **2026-12-08（F-340）真机取证修正：出厂值是「合并后」的 `side.enableTranslate: true`。**
   *
   * 此前两轮都判错，这里必须留完整证据链：
   *
   * 1. 出厂 `default_config.json` 里只有两条：
   *    - `generalRule.preTranslateLimiter` = **`{}`**
   *    - `generalRule["preTranslateLimiter.add_v.[1.12.1]"]` =
   *      `{keys:["side","header"], "side.selectors":[...], "side.enableTranslate":true, ...}`
   * 2. 原版**会把 `add_v.[1.12.1]` 合并进基表**（同类 `*_v.[x.y.z]` 机制）。
   *    VM 内实测（把两条都读出来再跑原版 `SLe()`）：
   *    - 只喂 `{}` ⇒ `SLe` = **`main`**
   *    - 合并后 ⇒ `SLe` = **`main-side`**
   * 3. 原版真机 UI（`options-modern.html#general`，全新 profile）读到的
   *    `advanced.translation-area` 三个 radio 是
   *    `main=false / main-side=true / body=false` ⇒ **出厂口径 = `main-side`**。
   *
   * ⇒ 出厂值必须写成**合并结果**，而不是 `{}`；否则
   * `resolveTranslationScope()` 会把出厂口径算成 `main`（与原版差一档）。
   *
   * 站点规则仍用 `preTranslateLimiter.add*` 逐站点追加；
   * popup 开关写 `["side.enableTranslate"]`。
   * 只在**正文口径**（`translationArea: "main"`）生效；整页口径清空。
   */
  preTranslateLimiter: z
    .looseObject({
      keys: z.array(z.string()).optional(),
      'side.selectors': z.array(z.string()).optional(),
      'side.enableTranslate': z.boolean().optional(),
      'header.selectors': z.array(z.string()).optional(),
      'header.enableTranslate': z.boolean().optional(),
    })
    // ⚠️ **出厂运行时值 = 归并后的结果**（F-340 消融实验定案）。
    //
    // 原版 `default_config.json` 的字面值是 `preTranslateLimiter: {}`，
    // 而 `side.enableTranslate: true` 在 `generalRule["preTranslateLimiter.add_v.[1.12.1]"]`
    // 里；原版**会把它归并进运行时基表**（真机消融实验：
    // 删掉该键 ⇒ 设置页「网页翻译范围」从 `main-side` 变回 `main`）。
    //
    // 我方 schema 是显式声明对象，`add_v` 这种带特殊字符的顶层键不会被带进来，
    // 所以在**声明处**直接写归并结果 —— 等价于「出厂即迁移完成」。
    .default({
      keys: ['side', 'header'],
      'side.selectors': ['nav', 'aside', '#sidenav'],
      'side.enableTranslate': true,
      'header.selectors': ['header', '.main-navbar'],
      'header.enableTranslate': false,
    }),

  /**
   * **鼠标悬停翻译**（原版 `generalRule.mouseHover*`，v0.0.82 落地）。
   *
   * 原版证据（`recovery-v1.35.4-unpack/wakaru-unpack/content_main/entry.js`）：
   * - `mouseHoverHoldKey`（:37989）：`Off`（关闭，默认）/ `Ctrl` / `Shift` / `Alt` /
   *   `Auto`（纯悬停自动翻译）/ `MouseHoldKeyPressHold`（按住左键）；
   *   合法枚举见 `content_main/Ce.js:610-620`；
   * - `mouseHoverPreferenceKey`（:38125）：用户偏好键，出厂 `Ctrl`；
   * - `mouseHoverEffect`（:38160）：`translateRestore` / `translateOnly` / `restoreOnly`，
   *   出厂（未配置时代码默认）`translateRestore`；
   * - `mousePressHoldTranslateDelay`（:38434）：按住左键的延迟，出厂 `800`；
   * - `mouseHoverExcludeSelectors`（:38210）：悬停时**额外**排除的选择器；
   * - 组合键判定窗口 `mouseModifierKeyPressTimeout`（顶层，出厂 `400`）——
   *   「单修饰键」与「组合键」的区分（:38031-38073）。
   *
   * ⚠️ **出厂默认关闭**（`mouseHoverHoldKey = "Off"`）⇒ 默认不注册任何监听，
   * 这是保真度硬点（用户主动开启后才生效）。
   */
  mouseHoverHoldKey: z
    .enum(['Off', 'Ctrl', 'Shift', 'Alt', 'Auto', 'MouseHoldKeyPressHold', 'OtherCustom', 'Other'])
    .or(z.string())
    .default('Off'),
  mouseHoverPreferenceKey: z.string().default('Ctrl'),
  mouseHoverEffect: z
    .enum(['translateRestore', 'translateOnly', 'restoreOnly'])
    .default('translateRestore'),
  mousePressHoldTranslateDelay: z.number().int().min(0).default(800),
  // ⚠️ **2026-11-28 撤销 `generalRule.mouseHoverEnable`**（v0.0.86 自造字段）。
  // 取证：`grep -rn "mouseHoverEnable" recovery-v1.35.4-unpack/wakaru-unpack/`
  // **零命中**；出厂配置里也没有 ⇒ 原版**没有**独立的「启用悬停翻译」开关。
  // 原版用**触发键下拉里的「什么都不做」**（值 `"Off"`，文案
  // `mouseHoldKeyOff` = "Do nothing"）表达禁用 ——
  // 判定式 `k8e()`（`options_v2/entry.js:115773-115784`）：
  // `enabled = (generalRule.mouseHoverHoldKey !== "Off")`。
  /**
   * **自定义鼠标悬停快捷键**（原版 `generalRule.mouseHoverCustomKey`）。
   *
   * 原版证据：`options_v2/entry.js:138479`（文案 `settingsV2.mouseHover.mouseHoverCustomKeyTitle`，
   * 占位 `mouseHoverShortcutPlaceholder`）—— 触发键选 `Other`（自定义）时才显示。
   */
  mouseHoverCustomKey: z.string().default(''),
  mouseHoverExcludeSelectors: z
    .array(z.string())
    .default([
      '[contenteditable=true] *',
      'rp',
      'rt',
      '.prism-code',
      '.enlighter-code',
      '.rc-CodeBlock',
      '[role=code]',
      'table.highlight',
      'div[class^=codeBlockContent]',
      'div[class^=codeBlockLines]',
      '.material-icons',
      'material-icon',
      'i.fa',
      'i[class^=fa-]',
      '.google-symbols.notranslate',
      '[aria-hidden=true]',
      '.imt-fb-container *',
    ]),

  /**
   * **划词翻译**（原版 `generalRule.selectionTranslation`，v0.0.82 落地）。
   *
   * 原版证据：
   * - 出厂值：`recovery-v1.36.5-unpack/original-1365/default_config.json`
   *   → `generalRule.selectionTranslation`（11 个子键）；
   * - 触发模式分发：`content_main/entry.js:47421-47470`，
   *   合法值 `direct` / `icon` / `mini` / `Ctrl` / `Alt` / `Shift`
   *   （UI 侧枚举见 `entry.js:67180-67197`，快捷键常量见 `Ce.js:643-647`）；
   * - 图标触发方式 `triggerModeForIcon`：`hover` / `click`
   *   （`entry.js:47175-47178` 的 `oxe()`）；
   * - 同语言开关 `enableWhenSameLanguage`（`entry.js:47488-47500` 的 `jV()`）：
   *   为 `true` 时**永远翻译**，为 `false` 时检测源语言，源==目标则跳过；
   * - URL 屏蔽只看 `excludeMatches`（`content_main/ose.js:1643-1651` 的 `PO()`）。
   */
  selectionTranslation: z
    .looseObject({
      enable: z.boolean().default(false),
      urlPattern: z
        .looseObject({
          matches: z.array(z.string()).default([]),
          excludeMatches: z.array(z.string()).default([]),
          excludeSelectorMatches: z.array(z.string()).default([]),
        })
        .prefault({}),
      enableAutoRead: z.boolean().default(false),
      enableWhenSameLanguage: z.boolean().default(true),
      /**
       * 划词触发方式（原版 `generalRule.selectionTranslation.triggerMode`）。
       *
       * ⚠️ **2026-11-28（F-097）**：原版 v1.35.4 的设置页用 **3 张大卡片**
       * （图标 / 快捷键 / 直接显示），`options_v2/entry.js:126362-126392`；
       * 写回时 `triggerMode` 存的是**键名**（`Ctrl`/`Alt`/`Shift`）——
       * 判定式 `gDe()`（`:120699-120713`）+ 写回 `$g()`（`:120726-120738`）。
       * ⇒ 值域 = `icon` / `direct` / 键名；`mini` 是 v1.34.4 的旧值，
       *   content 侧仍兼容（`ixe()`，`content_main/entry.js:47159-47169`）。
       *
       * ⚠️ **2026-11-29（D-033 附带修正）**：出厂默认**必须**是 `mini`
       * （原版 v1.35.4 `default_config.json` 的
       * `generalRule.selectionTranslation.triggerMode` = `"mini"`）。
       * F-097 曾改成 `icon`，理由是「原版 v1.35.4 卡片默认值」—— **错了**：
       * 原版 UI 把 `mini` 映射成「图标」卡片（`x7()`，`options_v2/entry.js:120690`，
       * 末行 `return "icon"`）**只是显示层的归一**，存储层原值仍是 `mini`。
       * 且 `mini` 与 `icon` **行为不同**：`edt()`（`content_main/entry.js:47647`）
       * `let a = r === "icon" ? 20 : 10;` ⇒ 划词图标距选区的偏移
       * `icon` = 20px、`mini` = 10px ⇒ 出厂用 `icon` 会让图标位置偏 10px。
       * ⇒ 出厂默认改回 `mini`（`verify:config` 也会因此恢复全绿）。
       */
      triggerMode: z
        .enum(['direct', 'icon', 'mini', 'Ctrl', 'Alt', 'Shift'])
        .or(z.string())
        .default('mini'),
      triggerModeForIcon: z.enum(['hover', 'click']).default('hover'),
      /**
       * 原版 v1.36.5 合并后的 `selectionTranslation.service / proService / commonService`
       * （字段来自 `generalRule["selectionTranslation.add"]` 与出厂配置合并）。
       */
      service: z.string().optional(),
      proService: z
        .looseObject({ service: z.string().optional(), model: z.string().optional() })
        .prefault({ service: 'openai', model: 'gpt-5-mini' }),
      commonService: z
        .looseObject({ service: z.string().optional(), model: z.string().optional() })
        .prefault({ service: 'zhipu', model: 'glm-4-flash' }),
      serviceConfigs: z.record(z.string(), z.unknown()).optional(),
      /** 原版 `ignoreSelectionCollapsed`：折叠选区也捕获（用于划词状态缓存）。 */
      ignoreSelectionCollapsed: z.boolean().default(false),
      /**
       * **划词图标样式**（原版 `selectionTranslation.iconStyle`）。
       *
       * 原版证据：`options_v2/entry.js:126421` 附近的「划词图标」下拉
       * （文案 `settingsV2.selection.iconStyle`）—— 小圆点（mini）/ 划词图标（logo）。
       * ⚠️ 本项目**只有 mini 样式**（`triggerMode === 'icon'` 时用 logo 按钮），
       * 见 ALIGNMENT F-093（有意差异）。
       */
      iconStyle: z.enum(['mini', 'icon']).default('mini'),
      /**
       * 划词提示词（原版 `generalRule.selectionTranslation.prompts`）。
       *
       * 覆盖优先级（原版 `k2e()`，`entry.js:42017-42035`）：
       * 服务+语对 → 语对 → 服务 → 全局默认。
       * 本项目落地**全局默认 + 语对覆盖**两级（服务级覆盖留给后续扩展）。
       */
      prompts: z
        .looseObject({
          selectionSystemPrompt: z.string().default(SELECTION_SYSTEM_PROMPT),
          selectionPrompt: z.string().default(SELECTION_PROMPT),
          langOverrides: z
            .array(
              z.looseObject({
                id: z.string(),
                selectionSystemPrompt: z.string().optional(),
                selectionPrompt: z.string().optional(),
              }),
            )
            .default([...SELECTION_LANG_OVERRIDES]),
        })
        .prefault({}),
    })
    .prefault({}),
  /**
   * 混合模式（原版 v1.36.5 `generalRule.mixedMode`）：
   * - `translationOnlySelectors` 命中 / 行数截断检测命中的段落按**仅译文**渲染；
   * - `autoDualUnlock` 开启时，双语段落渲染后自动解除源容器的行数截断样式。
   *
   * 默认值逐字段取自 `default_config.json` → `generalRule.mixedMode`。
   */
  mixedMode: z
    .looseObject({
      enabled: z.boolean().default(true),
      translationOnlySelectors: z.array(z.string()).default([]),
      translationOnlyDetect: z
        .looseObject({
          enabled: z.boolean().default(false),
          triggerTypes: z.array(z.string()).default([]),
        })
        .prefault({}),
      dualUnlock: z.boolean().default(false),
      autoDualUnlock: z.boolean().default(true),
      dualUnlockStyle: z
        .string()
        .default(
          '-webkit-line-clamp: unset; line-clamp: unset; text-overflow: unset; max-height: none; height: auto; overflow: auto;',
        ),
      dualUnlockMaxDepth: z.number().int().min(0).default(5),
    })
    .prefault({}),
  /**
   * 站点段落缓存回退层（原版 v1.36.5 `generalRule.siteParagraphCacheFallback`）。
   * 主段落缓存不可用 / 未命中时，内容脚本使用按站点隔离的 IndexedDB 缓存。
   * 默认值逐字段取自 `default_config.json`。
   */
  siteParagraphCacheFallback: z
    .looseObject({
      enable: z.boolean().default(false),
      maxEntries: z.number().int().min(1).default(3000),
      maxKB: z.number().int().min(1).default(16384),
    })
    .prefault({}),
  /**
   * AI 批量翻译策略（原版 v1.36.5 `generalRule.aiBatchPolicy`）。
   *
   * 证据：`default_config.json` → `generalRule.aiBatchPolicy`（出厂四项）：
   * - `sameTextFallback`（false）：AI 返回译文与原文相同时按重试处理；
   * - `sameTextMinCharacters`（4）：同文判定的原文最短字符数（原版 ≥1 取整，否则 4）；
   * - `sameTextIgnoredLanguagePairs`：豁免语言对（`from2to`）；
   * - `enableArticleTerminology`（false）：AI 批量术语协议（`[[terms]]`）开关；
   *   原版用于文档场景文章术语会话，本项目映射到批量内联术语协议（ALIGNMENT D-239）。
   */
  aiBatchPolicy: z
    .looseObject({
      sameTextFallback: z.boolean().default(false),
      sameTextMinCharacters: z.number().default(4),
      sameTextIgnoredLanguagePairs: z
        .array(z.string())
        .default(['en2auto', 'zh-CN2zh-TW', 'zh-TW2zh-CN']),
      enableArticleTerminology: z.boolean().default(false),
    })
    .prefault({}),
  // ⚠️ 这里**不能**用 `.transform()` 做迁移 —— 它会把 `GeneralRule` 的推断
  //   类型退化成 `Record<string, unknown>`（实测 tsc 在 `selectionTranslation`
  //   等嵌套字段上大面积报错）。迁移改由 `applyFactoryMigrations()` 在
  //   配置装载侧显式调用（见 `config-store.ts`）。
})

/**
 * 出厂配置里的 `*_v.[x.y.z]` **版本迁移指令**归并（原版 `add_v` 语义）。
 *
 * ⚠️ 2026-12-08（F-340）**消融实验证据**（原版 v1.35.4 真机，全新 profile）：
 *
 * | `buildinConfig.generalRule` 里的 `preTranslateLimiter.add_v.[1.12.1]` | UI 初始高亮 |
 * |:--|:--|
 * | 原样（`side.enableTranslate: true`） | **主要内容与侧边栏（main-side）** |
 * | **删掉**该键 | **主要内容（main）** |
 * | 把 `side.enableTranslate` 改成 `false` | **主要内容（main）** |
 *
 * ⇒ 原版**确实**把出厂 `generalRule` 里的 `add_v` 归并进运行时基表
 * （尽管 `default_config.json` 的字面 `preTranslateLimiter` 是 `{}`）。
 *
 * 此前 `verify-config-parity.mjs` 的豁免理由「`add_v` 不作用于
 * `preTranslateLimiter`」**只看了 storage 字面值、没验证 UI 行为**，结论是错的；
 * 那条豁免与这里一起修正（见 ALIGNMENT F-340）。
 *
 * 归并规则（与 `shared/schema/site-rules.ts` 的 `mergeRule()` 同语义）：
 * - `base.add_v.[x.y.z]` → 版本达标时把块内容**浅合并**进 `base`
 * - `base.add`            → 浅合并
 * 版本门槛比较用原版基线（`BASELINE_VERSION`）。
 */
export function applyFactoryMigrations<T extends Record<string, unknown>>(rule: T): T {
  // 没有任何迁移指令时**返回原引用**（调用方靠引用相等判断是否需要重写配置）。
  const hasMigration = Object.keys(rule).some((k) =>
    /^(.*?)\.add(?:_v\.\[\d+(?:\.\d+)*\])?$/.test(k),
  )
  if (!hasMigration) return rule
  const out: Record<string, unknown> = { ...rule }
  for (const key of Object.keys(rule)) {
    const m = /^(.*?)\.add(?:_v\.\[(\d+(?:\.\d+)*)\])?$/.exec(key)
    if (!m) continue
    const [, base, version] = m
    if (version && !versionAtLeast(version, FACTORY_BASELINE_VERSION)) continue
    const patch = rule[key]
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) continue
    const current = out[base]
    out[base] =
      current && typeof current === 'object' && !Array.isArray(current)
        ? { ...(current as Record<string, unknown>), ...(patch as Record<string, unknown>) }
        : { ...(patch as Record<string, unknown>) }
  }
  return out as T
}

/** 原版出厂迁移指令的版本门槛基线（与 `site-rules.ts` 的 `BASELINE_VERSION` 同源）。 */
const FACTORY_BASELINE_VERSION = '1.35.4'

/** `a >= b`（都是 `x.y.z`）。 */
function versionAtLeast(actual: string, required: string): boolean {
  const toNum = (v: string): number => {
    const [a = 0, b = 0, c = 0] = v.split('.').map(Number)
    return a * 10000 + b * 100 + c
  }
  return toNum(actual) >= toNum(required)
}

export type GeneralRule = z.infer<typeof generalRuleSchema>

/** 缓存策略。原版 `cache` / `cacheCleanIntervalDay` / `cacheMaxAgeDay`。 */
export const cacheSettingsSchema = z.looseObject({
  enabled: z.boolean().default(true),
  /** 清理间隔（天）。原版 1。 */
  cleanIntervalDay: z.number().int().min(1).default(1),
  /** 最长保留天数。原版 30。 */
  maxAgeDay: z.number().int().min(1).default(30),
})

export type CacheSettings = z.infer<typeof cacheSettingsSchema>

/**
 * 用户设置（存 `chrome.storage.local`）。
 *
 * 证据：default_config.json 顶层字段（DESIGN §10.1.1）
 */
export const userSettingsSchema = z.looseObject({
  /** 当前翻译服务 id。原版默认 `bing`。 */
  translationService: z.string().default('bing'),
  /**
   * 页面内录制的快捷键覆盖（命令 id → 规范化按键串；空串 = 已清空）。
   *
   * 对照原版 `default_config.json.shortcuts` 与 `options_v2/entry.js` 的录制器
   * （`ld()` / `F8e()`）：原版只有 `toggleTranslatePage` / `toggleSidePanel`
   * 由浏览器托管，其余命令可在快捷键页直接录制并保存在配置里，由内容脚本
   * 监听键盘事件执行。我们沿用同一口径：有显式条目（含空串）的命令由内容
   * 脚本接管，未出现的命令仍走 manifest `commands`（浏览器托管）。
   */
  shortcuts: z.record(z.string(), z.string()).default({}),
  /**
   * 「指定翻译服务」快捷键列表（原版 `translationServiceShortcutItems`）：
   * `{ serviceId, shortcut }[]`。页面内按键命中后以该服务翻译当前页；
   * 再次按下（同服务）还原并恢复默认服务（原版 `$$e()`）。
   */
  translationServiceShortcutItems: z
    .array(z.object({ serviceId: z.string(), shortcut: z.string() }))
    .default([]),
  /** 翻译模式。原版默认 `dual`。 */
  translationMode: translationModeSchema.default('dual'),
  /** 译文位置。原版默认 `after`。 */
  translationPosition: translationPositionSchema.default('after'),
  /**
   * 翻译范围。原版 `translationArea`：`body`（整页）/ `main`（正文）。
   *
   * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/MG.js:71（原版**默认** `"main"`）、
   * `entry.js:111119`（`translateTheMainPage()` → `"main"`）、
   * `entry.js:111125`（`translateTheWholePage()` → `"body"`）、
   * `entry.js:19090`：
   * ```js
   * if (e.state.translationArea === "body") {
   *   selectors = [];
   *   o = [];                       // ← 排除项清空
   *   excludeSelectorsRegexes = {};
   * }
   * ```
   * `"body"`（整页）才清空白名单与排除项 —— 页头、页脚、导航都会被译；
   * `"main"` 保留它们，并把扫描根收敛到**正文容器**
   * （`generalRule.bodyRule`：站点规则的 `bodySelector`，
   * 否则用「像文章的容器」启发式，见 `findTranslationRoot()`）。
   *
   * ✅ **2026-11-24 起默认值与原版一致 = `"main"`**（ALIGNMENT D-019 定案）。
   *
   * 证据：原版 `content_main/MG.js:71` 的默认配置显式写
   * `translationArea: "main"`（出厂 `default_config.content.json` 里**没有**
   * 这个字段 ⇒ 运行时默认值就来自 `MG.js` 的这行覆盖）。
   * 原版 popup 的「翻译全部」开关也是这个语义的镜像：
   * `popup.js:93736-93751` `translationArea: he ? "body" : "main"`
   * ⇒ 默认 `he=false` ⇒ `"main"`，开关默认**不勾选**。
   *
   * ⚠️ **对比采集的口径靠采集器显式指定，不再靠默认值**：
   * 采集器两侧都跑**整页**命令 —— 原版侧发 SW 指令 `translateTheWholePage`
   * （原版 `yH()` @4229848 显式 `Kt(Un(),{translationArea:"body"})`），
   * 我们侧在 `tests/comparison/collect.ts` 里**显式带 `area: 'body'`**
   * （与原版同一条命令）⇒ 两侧口径仍然一致、可比。
   * （第二十六轮更正：早期注释写「采集靠 Alt+W = toggleTranslateTheWholePage」，
   *  但无头环境下 Alt+W 不响应，采集器早已改走 SW 指令。）
   * 另：原版运行时用**服务端下发的规则**（E-002），它的 `additionalExcludeSelectors`
   * 在整页口径下仍生效 —— 这解释了「原版在 en.wikipedia 上不译页头、
   * 在 gpe.wikipedia 上却译了页头 UI」这个看似矛盾的现象。
   */
  translationArea: z.enum(['body', 'main']).default('main'),
  /**
   * 同语言检查（原版顶层 `sameLangCheck`）。
   * v1.35.4 出厂改为 **false**（v1.34.4 为 true）⇒ 默认不再弹同语言 toast；
   * 判定语义未变（`hbe()` entry.js:22322-22326 = 原 `Cde()`）。
   */
  sameLangCheck: z.boolean().default(false),
  /**
   * 「总是翻译 / 从不翻译」**语言**模式（原版顶层 `translationLanguagePattern`）。
   *
   * - `matches`：这些**页面语言**总是自动翻译（原版 `Ahe()`，
   *   `content_main/entry.js:46930-46950`；命中时 `mpt()` @111705-111710
   *   强制自动翻译 —— 前提是页面语言 ≠ 目标语言）。
   * - `excludeMatches`：这些语言**永不翻译**（原版 `s2()` @10277 的
   *   `h.some(S=>Yr(y,S,{ignoreZhCNandZhTW}))` ⇒ 命中即跳过该段；
   *   `h` 来自 `bO()` @10196 的 `excludeLanguages`）。
   *
   * 原版出厂默认：`{"matches": [], "excludeMatches": []}`
   * （`recovery-v1.34.4-functions/original-default-config.content.json`）
   * ⇒ **默认不生效**，不改变任何翻译行为。
   *
   * ⚠️ 与原版顶层 `translationUrlPattern`（按 **URL/域名** 的总是/从不翻译）
   * 是**两个独立字段**：前者按**页面语言**，后者按**网址**。
   * 2026-11-25 起 `translationUrlPattern` 也已落地（见下方声明），
   * popup 抽屉的「当前网站翻译设置」三态改为**写这个字段**（原版机制），
   * 旧的 hostname 级站点偏好存储随之退役。
   */
  translationLanguagePattern: z
    .object({
      matches: z.array(z.string()).default([]),
      excludeMatches: z.array(z.string()).default([]),
    })
    .default({ matches: [], excludeMatches: [] }),
  /**
   * 「总是翻译 / 从不翻译」的**网址**模式（原版顶层 `translationUrlPattern`）。
   *
   * 出厂运行时默认：`{"matches": [], "excludeMatches": []}`
   * （`recovery-v1.34.4-unpack/wakaru-unpack/content_main/MG.js:71-74`
   * 的 `translationUrlPattern`）⇒ **默认不生效**，不改变任何翻译行为。
   *
   * - `matches`：命中 ⇒ 页面加载即**自动翻译**
   *   （原版 `mpt()` `content_main/entry.js:111701-111724`：
   *   `if (!r && gt(e.url, e.config.translationUrlPattern.matches)) r = true;`）。
   * - `excludeMatches`：命中 ⇒ **不自动翻译**
   *   （原版 `mpt()` 首行：`if (r && gt(e.url, e.config.translationUrlPattern.excludeMatches)) r = false;`
   *   —— 只关掉「自动翻译」这个决定，**不阻止手动翻译**）。
   *
   * 写入方：popup 抽屉「当前网站翻译设置」三态（原版 `popup.js:93829-93869`
   * 的 `H(he)`：always ⇒ hostname 进 `matches`；never ⇒ hostname 进 `excludeMatches`；
   * 跟随全局 ⇒ 两边都删）。
   */
  translationUrlPattern: z
    .object({
      matches: z.array(z.string()).default([]),
      excludeMatches: z.array(z.string()).default([]),
    })
    .default({ matches: [], excludeMatches: [] }),
  /**
   * 出厂默认「总是翻译」的站点列表（原版顶层 `defaultAlwaysTranslatedUrls`）。
   *
   * 原版真值（`recovery-v1.36.5-unpack/original-1365/default_config.json`）：
   * ```json
   * ["twitter.com", "x.com", "www.reddit.com", "www.kadaza.com",
   *  "en.wikipedia.org", "*.medium.com", "news.ycombinator.com"]
   * ```
   * 真机实测：原版「翻译规则 → 按网址自动翻译」表里就是这 7 行
   * （`translationUrlPattern.matches` 出厂为 `[]`，**表格展示的是该列表**）。
   *
   * ⚠️ 2026-12-05（F-185）：此前本项目没有这个字段 ⇒ 表格**只有表头、零数据行**
   * （表高 56 vs 原版 511，整段 193 vs 624）。且这 7 个站点**不会自动翻译**。
   *
   * 配套开关 `enableDefaultAlwaysTranslatedUrls`（原版出厂 `true`）：
   * 置 false ⇒ 不启用这批默认规则（原版也把它透传给服务端
   * `params.enable_default_always_translated_urls`）。
   */
  defaultAlwaysTranslatedUrls: z
    .array(z.string())
    .default([
      'twitter.com',
      'x.com',
      'www.reddit.com',
      'www.kadaza.com',
      'en.wikipedia.org',
      '*.medium.com',
      'news.ycombinator.com',
    ]),
  /** 是否启用上面那批出厂默认「总是翻译」站点（原版出厂 `true`）。 */
  enableDefaultAlwaysTranslatedUrls: z.boolean().default(true),
  /**
   * 「禁用的网站」（原版顶层 `userBlockUrls`）—— 命中 ⇒ **整页不翻**。
   *
   * 原版证据：`content_guard/entry.js:766-773` 的 `We()` ⇒ `kt(e, n?.userBlockUrls)`
   * （`kt()` @719-728 → `G()` @702-704 → `Mt()` @575-660 = 与 `dy()` 同算法的
   * 通配符匹配器，见 `src/shared/url-pattern.ts`）。
   * 出厂 `[]`（`original-default-config.content.json`）。
   */
  userBlockUrls: z.array(z.string()).default([]),
  /**
   * 内置屏蔽网址（原版顶层 `blockUrls`）—— 命中 ⇒ **整页不翻**。
   *
   * 原版证据：`XP(url, t)`（`content_main/mK_2.js:18084-18089`）=
   * `gt(url, [...NV, ...t])`，`NV`（`content_main/je.js:495-512`）= 15 条内置
   * （原版自己的页面 + DeepL / Google 翻译页 + 本机开发页）。
   * 出厂 **57 条**，逐条与
   * `recovery-v1.34.4-functions/original-default-config.content.json` 的
   * `blockUrls` 一致（`verify:config` 逐项比对）。
   */
  blockUrls: z
    .array(z.string())
    .default([
      'https://hci.joywise.net/',
      'https://dash.immersivetranslate.*/auth-done/',
      'http://localhost:8000/dist/userscript/options/',
      'http://localhost:8000/auth-done/',
      'http://192.168.50.9:8000/dist/userscript/options/',
      'http://192.168.31.183:8000/dist/userscript/options/',
      'https://www.deepl.com/translator',
      'translate.google.com',
      'http://localhost:8000/options/',
      'http://192.168.50.9:8000/options/',
      'https://silverbullet.md/',
      'https://steamloopback.host/index.html*',
      'googleads.g.doubleclick.net',
      's1.hdslb.com',
      'oapi.dingtalk.com',
      'login.dingtalk.com',
      'imasdk.googleapis.com',
      'acdn.adnxs.com',
      'pos.baidu.com',
      'js-sec.indexww.com',
      'g.alicdn.com',
      'ads.pubmatic.com',
      'challenges.cloudflare.com',
      'accounts.google.com',
      'images-na.ssl-images-amazon.com',
      'tpc.googlesyndication.com',
      'js.stripe.com',
      'acdn.adnxs-simple.com',
      's.union.360.cn',
      's.amazon-adsystem.com',
      'www.recaptcha.net',
      's7.addthis.com',
      'z.moatads.com',
      'https://www.marketwatch.com/static_html/daa-min.html',
      'tr.snapchat.com',
      'ct.pinterest.com',
      '*.moatads.com',
      'secure-us.imrworldwide.com',
      'static.noeyeon.click',
      'widgets.outbrain.com',
      'www.dianomi.com/smartads.epl',
      'secure-assets.rubiconproject.com',
      'eus.rubiconproject.com',
      'i.liadm.com',
      'eb2.3lift.com',
      'googleads.g.doubleclick.net',
      'www.google.com/recaptcha/*',
      '*.safeframe.googlesyndication.com',
      'ad.doubanio.com',
      'datawrapper.dwcdn.net',
      '*://*/*\\.svg',
      '*://*/*/sitemap.xml',
      '*://*/*/feed.xml',
      '*://*/*/rss.xml',
      '*://*/*/atom.xml',
      'file://*/*\\.xml',
      'file://*/*\\.svg',
    ]),
  /**
   * 按网址**强制源语言**（原版顶层 `sourceLanguageUrlPattern`）。
   *
   * 形状：`{ [语言码]: { matches: string[] } }`。
   *
   * 原版逐字（`content_main/mK_2.js:18377-18394` `Lr()`）：
   * ```js
   * let L = Object.keys(sourceLanguageUrlPattern);
   * let O = {};
   * for (let re of L) {
   *     let le = sourceLanguageUrlPattern[re];
   *     if (le && le.matches) { for (let ge of le.matches) { O[ge] = re; } }
   * }
   * let U = dy(url, Object.keys(O));
   * if (U) { o = O[U] ?? "auto"; }
   * ```
   * ⇒ 命中 ⇒ 页面级源语言直接取该语言码（**不再走页面语言检测**，
   * 见 `entry.js:110641-110644`：`e_sourceLanguage = e.sourceLanguage;
   * if (e_sourceLanguage === "auto") { e_sourceLanguage = await detectCurrentPageLanguage(); }`）。
   *
   * 出厂 `{}`（`original-default-config.content.json`）⇒ 默认不生效。
   */
  sourceLanguageUrlPattern: z
    .record(z.string(), z.object({ matches: z.array(z.string()).default([]) }))
    .default({}),
  /**
   * 按网址覆写**翻译模式**（原版顶层 `translationModeUrlPattern`）。
   *
   * 原版逐字（`content_main/mK_2.js:11253-11271` `See()`）：
   * ```js
   * let o = e.config.translationModeUrlPattern?.dualMatches?.find((s) => gt(e.url, s));
   * if (e.config.translationModeUrlPattern?.translationMatches?.find((s) => gt(e.url, s))) {
   *     return "translation";
   * }
   * if (o) { return "dual"; }
   * ```
   * ⇒ **`translationMatches` 优先于 `dualMatches`**；都没命中 ⇒ 保留用户设定。
   * 调用点 `content_main/entry.js:110646-110651`：命中 ⇒ 用 `translationMode: r`
   * 重建全局上下文（**覆写**用户设定的模式）。
   *
   * 出厂：`dualMatches` 为空、`translationMatches` 有一条指向原厂 PDF 页的
   * 通配符（见下方默认值；`original-default-config.content.json`）。
   */
  translationModeUrlPattern: z
    .object({
      dualMatches: z.array(z.string()).default([]),
      translationMatches: z.array(z.string()).default([]),
    })
    .default({ dualMatches: [], translationMatches: ['https://app.immersivetranslate.*/pdf/'] }),
  /**
   * 按**语言**覆写翻译模式（原版顶层 `translationModeLanguagePattern`）。
   *
   * 原版逐字（`content_main/Tte_2.js:8668-8685` `Hoe()`）：
   * ```js
   * let r = e.config.translationModeLanguagePattern?.dualMatches?.find((s) => s == n);
   * let i = VGe(e).find((s) => s == n);              // 见下：translationMatches + 语言对
   * let o = e.config.translationModeUrlPattern?.dualMatches?.find((s)=>st(e.url, s));
   * if (e.config.translationModeUrlPattern?.translationMatches?.find((s)=>st(e.url, s))) return "translation";
   * if (o) return "dual";
   * if (i) return "translation";
   * if (r) return "dual";
   * return null;
   * ```
   * ⇒ **网址规则优先于语言规则**；网址的 `translation` 又优先于网址的 `dual`。
   * `VGe()`（`:8687-8700`）把 `translationMatches` 与
   * `translationLanguagePairs`（目标语言 = 当前页语言 ⇒ 取其源语言）合并。
   *
   * 出厂：`{"dualMatches": [], "translationMatches": []}`
   * （`recovery-v1.36.5-unpack/original-1365/default_config.json`）⇒ 默认不生效。
   */
  translationModeLanguagePattern: z
    .object({
      dualMatches: z.array(z.string()).default([]),
      translationMatches: z.array(z.string()).default([]),
    })
    .default({ dualMatches: [], translationMatches: [] }),
  /**
   * 按网址覆写**翻译范围**（原版顶层 `translationBodyAreaPattern`）。
   *
   * 原版逐字（`content_main/ose.js:1379-1381` `Mse()`）：
   * ```js
   * function Mse(url, translationArea, translationBodyAreaPattern, r) {
   *     return r || (st(url, translationBodyAreaPattern?.matches) ? "body" : translationArea);
   * }
   * ```
   * 调用点 `content_main/ose.js:1452`：
   * `let translationArea = Mse(url, config.translationArea, config.translationBodyAreaPattern, state?.translationArea);`
   * ⇒ 网址命中 `matches` ⇒ 该页用**整页**口径（`"body"`），否则用用户设定的口径。
   * 整页口径下原版还会调 `Ase()`（`ose.js:1382-1396`）：把 `bodyTranslateTags`
   * 从 `excludeTags` 里剔除、去掉 `.btn` 排除项。
   *
   * 出厂（`content_main/gL.js:44-49`）：
   * `{"matches": [], "excludeMatches": [], "selectorMatches": [], "excludeSelectorMatches": []}`
   * ⇒ 默认不生效。
   *
   * 写入方：原版 v2 设置页「翻译范围网址」分区
   * （`options_v2/entry.js:136644-136659` + `nxt()` `:135508-135552`）。
   */
  translationBodyAreaPattern: z
    .object({
      matches: z.array(z.string()).default([]),
      excludeMatches: z.array(z.string()).default([]),
      selectorMatches: z.array(z.string()).default([]),
      excludeSelectorMatches: z.array(z.string()).default([]),
    })
    .default({
      matches: [],
      excludeMatches: [],
      selectorMatches: [],
      excludeSelectorMatches: [],
    }),
  /**
   * 禁止**动态重扫**的网址（原版顶层 `mutationBlockUrls`）——
   * 命中 ⇒ 不注册动态容器观察器、不处理 mutation。
   *
   * 原版逐字（`content_main/mK_2.js:18376` `Lr()`）：
   * `let isMutationTranslationExcludeUrl = gt(url, config.mutationBlockUrls);`
   * 消费点：`content_main/entry.js:24727`（mutation 观察器早退）、
   * `:24791`（**不注册 dynamicContainerObserver**）、`:25159/25170/25200`、
   * `:25957/25966`。
   *
   * 出厂 `["*.larkoffice.com", "*.larksuite.com"]`
   * （`original-default-config.content.json`）。
   */
  mutationBlockUrls: z.array(z.string()).default(['*.larkoffice.com', '*.larksuite.com']),
  /**
   * 「逐段语言检测」的 URL / 选择器模式（原版顶层 `translationParagraphLanguagePattern`）。
   *
   * - 命中 `matches`（或 `selectorMatches`）的页面 ⇒ **强制逐段语言检测**
   *   （原版 `dh()` `all-functions.js:6290` → `Lr()` `mK_2.js:18343-18370`
   *   → `ctx.state.isDetectParagraphLanguage` → `entry.js:23185`
   *   `isDetectParagraphLanguage: rule.detectParagraphLanguage || ctx.state.isDetectParagraphLanguage`
   *   → `s2()` `all-functions.js:10277` 里 `b = "auto"` ⇒ 请求的 `from` 用逐段检测结果）。
   * - 命中 `excludeMatches`（或 `selectorExcludeMatches`）⇒ 不强制（优先级更高）。
   *
   * ⚠️ 出厂值是原版的 29 个域名 + 1 个选择器（reddit / twitter / x / medium /
   * github / youtube / mail.google.com …）—— 这些站点原版默认**逐段检测**。
   */
  translationParagraphLanguagePattern: z
    .object({
      matches: z
        .array(z.string())
        .default([
          'onboarding.immersivetranslate.*',
          'www.reddit.com',
          'old.reddit.com',
          'twitter.com',
          'x.com',
          'www.tumblr.com',
          '*.twitter.com',
          '*.x.com',
          'medium.com',
          '*.medium.com',
          'github.com',
          'gist.github.com',
          'www.facebook.com',
          'www.youtube.com',
          'm.youtube.com',
          'read.readwise.io',
          'www.inoreader.com',
          'mail.google.com',
          'google.com',
          'discord.com',
          '*.instagram.com',
          'instagram.com',
          'web.telegram.org',
          'web.whatsapp.com',
          '*.slack.com',
          '*.indeed.com',
          'outlook.live.com',
          'https://bsky.app',
          'store.steampowered.com',
        ]),
      excludeMatches: z.array(z.string()).default([]),
      selectorMatches: z
        .array(z.string())
        .default(["meta[property='al:ios:url'][content^='medium://']"]),
      selectorExcludeMatches: z.array(z.string()).default([]),
    })
    .default({
      matches: [
        'onboarding.immersivetranslate.*',
        'www.reddit.com',
        'old.reddit.com',
        'twitter.com',
        'x.com',
        'www.tumblr.com',
        '*.twitter.com',
        '*.x.com',
        'medium.com',
        '*.medium.com',
        'github.com',
        'gist.github.com',
        'www.facebook.com',
        'www.youtube.com',
        'm.youtube.com',
        'read.readwise.io',
        'www.inoreader.com',
        'mail.google.com',
        'google.com',
        'discord.com',
        '*.instagram.com',
        'instagram.com',
        'web.telegram.org',
        'web.whatsapp.com',
        '*.slack.com',
        '*.indeed.com',
        'outlook.live.com',
        'https://bsky.app',
        'store.steampowered.com',
      ],
      excludeMatches: [],
      selectorMatches: ["meta[property='al:ios:url'][content^='medium://']"],
      selectorExcludeMatches: [],
    }),
  /** 已是 AI 译文的段落不再翻译。原版默认 true。 */
  aiTranslatedCheck: z.boolean().default(true),
  /** 目标语言。 */
  targetLanguage: z.string().default('zh-CN'),
  /** 源语言，`auto` 表示自动检测。 */
  sourceLanguage: z.string().default('auto'),
  /**
   * 界面语言（原版顶层 `config.interfaceLanguage`）。
   *
   * 原版逐字证据：
   * - `background/KC.js:1692-1698`：未配置时取**浏览器界面语言**
   *   （`getBrowserInterfaceLanguage()`）；`:1698` 写回 `a.interfaceLanguage`。
   * - `options/entry.js:36463-36466`（设置页「基本设置」）：标题 `interface language`、
   *   说明 `desc.interfaceLanguage`；控件是 `options-lang-select-trigger` 下拉
   *   （列表 = `options/OM.js` 的 `wv`，22 项）；选中后
   *   `Es(code, "interface")`（记最近使用）+ `Mae({ interfaceLanguage })`（存配置）。
   * - 原版用它切**扩展面板自己的文案**（`options/entry.js:204076` 附近
   *   `locales.json` 加载 + `tb = o.interfaceLanguage`），**与目标语言无关**。
   *
   * 未配置（`undefined`）⇒ 跟随浏览器界面语言（原版同口径）。
   */
  interfaceLanguage: z.string().optional(),
  /** 段落判定与 DOM 行为。 */
  generalRule: generalRuleSchema.prefault({}),
  /**
   * 全局开关（原版 `config.enabled`，出厂 `true`）。
   *
   * 证据：`recovery-v1.35.4-unpack/wakaru-unpack/options_v2/entry.js:110770`
   * `if (!(zi || !i.config.enabled || …)) { wc(i); await initialize(i, e) }`
   * —— 内容脚本在 **`config.enabled === false` 时完全不初始化翻译**；
   * 设置页入口 `entry.js:120100` 把它摆在「关于 › 运行提醒」的第一行。
   * 出厂值取自 `original-default-config.content.json`（`enabled: true`）。
   */
  enabled: z.boolean().default(true),
  /**
   * 新功能引导 / 操作提示（原版顶层 `config.isEnableGuideTips`，出厂 `true`）。
   *
   * 证据：`recovery-v1.36.5-unpack/original-1365/default_config.json` → `isEnableGuideTips: true`；
   * 设置页「关于 › 运行提醒」第二行（`options_v2/entry.js:120103-120107`
   * `key: "isEnableGuideTips"`，文案 `settingsV2.about.guideTitle`）；
   * 消费端 `wakaru-unpack/content_main/entry.js:31879`
   * `… || !e.config.isEnableGuideTips) { return }`（输入框使用引导）
   * 与 `:9063-9065`（AI 字幕提示）。
   */
  isEnableGuideTips: z.boolean().default(true),
  /**
   * 产品通知（原版顶层 `config.isEnableNotification`，出厂 `true`）。
   *
   * 证据：`recovery-v1.36.5-unpack/original-1365/default_config.json` → `isEnableNotification: true`；
   * 设置页「关于 › 运行提醒」第三行（`entry.js:120109-120113`，
   * 文案 `settingsV2.about.notificationTitle`）；消费端 `entry.js:65028`
   * `vq(e) => !!(e && e.isEnableNotification !== false && J3(e).enable)`
   * 与 `:68723`（通知浮层 `isVisible`）。
   */
  isEnableNotification: z.boolean().default(true),
  /**
   * 体验改进数据上报（原版顶层 `config.telemetry`，出厂 `true`）。
   *
   * 证据：`recovery-v1.36.5-unpack/original-1365/default_config.json` → `telemetry: true`；
   * 设置页「关于 › 缓存与隐私」第三行（`entry.js:120159-120178`，
   * 文案 `settingsV2.about.telemetryEnabled.label` / `.description`）。
   * ⚠️ 本项目**不上报任何数据**；该字段仅作为用户可见开关与其配置状态保留，
   * 消费端（`src/background`）不读它、也不发请求（见 ALIGNMENT D-*）。
   */
  telemetry: z.boolean().default(true),
  /** 缓存策略。原版顶层 `config.cache` 是布尔；本项目用 `cache.enabled` 承载同一语义。 */
  cache: cacheSettingsSchema.prefault({}),
  /**
   * 站点精翻预设（原版顶层 `accurateConfigs`，出厂含 `AO3` 一项）。
   *
   * 站点命中 `matches` 且启用（用户开关存 `accurateConfigs.add[key].enable`）时，
   * 该站点使用预设的翻译服务与服务配置（AI 专家 / AI 上下文 / 术语库）。
   */
  accurateConfigs: z
    .record(
      z.string(),
      z.looseObject({
        enable: z.boolean().optional(),
        enableAIContext: z.boolean().optional(),
        glossaryId: z.string().optional(),
        matches: z.array(z.string()).default([]),
        translationService: z.string().optional(),
        serviceConfig: z.looseObject({}).optional(),
      }),
    )
    .default({
      AO3: {
        enable: false,
        enableAIContext: true,
        glossaryId: 'ao3',
        matches: [
          'https://archiveofourown.org/*',
          'https://isnull.info/*',
          'https://i.aois.top/*',
          'https://xn--iao3-lw4b.ws/*',
          'https://browser.immersivetranslate.*/ebook-reader/*',
        ],
        translationService: 'deepseek-pro',
        serviceConfig: {
          assistantId: 'ao3',
          enableAIContext: true,
        },
      },
    }),
  /** 用户对站点精翻预设的覆盖（原版 rawUserConfig 的 `accurateConfigs.add`）。 */
  'accurateConfigs.add': z
    .record(
      z.string(),
      z.looseObject({
        enable: z.boolean().optional(),
        serviceConfig: z.looseObject({}).optional(),
      }),
    )
    .optional(),
  /**
   * 首屏段落预热（原版 v1.36.5 顶层 `enablePageTranslationWarmup`，出厂配置未写 ⇒
   * 运行期按 `!== false` 视为开启）。内容脚本在空闲时预先快照首屏候选段落，
   * 翻译启动时优先使用该快照，减少首屏遍历/布局测量开销。
   */
  enablePageTranslationWarmup: z.boolean().optional(),
  /**
   * 原版 `config.enableEditTranslation`（More 抽屉 B6，出厂 false）。
   * 开启后给译文容器设 `contenteditable="true"`（entry.js:23989-23991）。
   */
  enableEditTranslation: z.boolean().default(false),
  /** 用户术语库（原版顶层无此字段；术语内容存 `generalRule.glossaries` 与用户自定义项）。 */
  glossaries: z.array(z.object({ k: z.string(), v: z.string() })).default([]),
  /**
   * 多术语库（原版 `terms` 本地库数组，`entry.js` 的 `oLe()` 消费）。
   *
   * 每项是一个独立术语库：`id / name / description / author / active /
   * order / lastUserOpTime / glossaries`。`author === 'self'`（或 `custom-*`）
   * 归「我的术语库」，其余下载后归「内置术语库」。
   *
   * 兼容：旧配置没有该字段时，UI/翻译端用顶层 `glossaries` 合成 `default` 库。
   */
  termLibraries: termLibrariesSchema,
  /** 原版顶层 `enableRenderHtmlTag`（出厂 false）：为 true 时译文保留 HTML 标签。 */
  enableRenderHtmlTag: z.boolean().default(false),
  /**
   * 智能提取术语（原版 `enableArticleTerminology`，出厂 `true`）。
   *
   * 证据：`content_main/entry.js:23977` `smartExtraction:
   * ctx.config.rawUserConfig?.enableArticleTerminology !== false`；
   * 设置页「AI 术语库 › 结果行为」第二卡
   * （`options_v2/entry.js:132670-132700`，文案 `articleTerminology.hover.smartExtraction`）。
   * ⚠️ 原版该开关标 Pro 会员（`articleTerminology.settings.proOnlyInline`）；
   * 按 SPEC §4.5 先例「原插件标注仅会员可用；本项目不实现会员（§3.2），
   * 故**不设会员门槛**」⇒ 本项目直接可用。
   */
  enableArticleTerminology: z.boolean().default(true),
  /**
   * 智能提取术语的适用网站（原版 `articleTerminologyMatches`，`*` = 所有网站）。
   *
   * 出厂 `["*"]`：与原版 `xg()` 的归一结果一致（缺省即全站启用）；
   * content 翻译前据此决定是否提取术语（`extractArticleTerms()`）。
   */
  articleTerminologyMatches: z.array(z.string()).default(['*']),
  /**
   * 显示提取结果（原版 `showArticleTerminologyExtractionResults`，出厂 `true`）。
   *
   * 证据：`content_main/entry.js:23978` `extractionResults:
   * ctx.config.rawUserConfig?.showArticleTerminologyExtractionResults !== false`；
   * 设置页同上区块的第三个开关。
   */
  showArticleTerminologyExtractionResults: z.boolean().default(true),
  /**
   * 高亮显示术语（原版 `showArticleTerminologyHighlights`，出厂 false）。
   *
   * 开启后：双语模式下高亮译文中已生效术语，并允许在译文中手动选中文字打开
   * 「手动添加术语」卡片（原版 `tS()?.canOpenManualSelection`）。
   */
  showArticleTerminologyHighlights: z.boolean().default(false),
  /**
   * 调试日志（原版 `config.debug`，出厂 `false`）。
   *
   * 证据：原版设置页「开发与调试 › 调试日志」
   * （`options_v2/entry.js:40512-40530` 的 `data-settings-target="developer.debug"`）。
   *
   * ⚠️ 2026-12-05 用户裁决：**开发者设置页不复刻** ⇒ UI 已移除。
   * 字段保留仅为**配置保真**（导入/导出原版配置时能往返），
   * 当前**没有任何代码读取它**。
   */
  debug: z.boolean().default(false),
  /**
   * Beta 功能（原版 `config.beta`，出厂 `false`）。
   *
   * 证据：同上区块的 `data-settings-target="developer.beta"`
   * （`entry.js:40560-40575`）。
   *
   * ⚠️ 2026-12-05 用户裁决：**开发者设置页不复刻** ⇒ UI 已移除。
   * 字段保留仅为配置保真，当前无代码读取。
   */
  beta: z.boolean().default(false),
  /** 是否启用术语库。原版 `enableMachineTranslateTerms`（出厂 false）。 */
  enableMachineTranslateTerms: z.boolean().default(false),
  /** 术语域是否含自身。原版 `termsDomainWithSelf`（出厂 false）。 */
  termsDomainWithSelf: z.boolean().default(false),
  /** 即时翻译的文本数阈值。原版 4999。 */
  immediateTranslationTextCount: z.number().int().min(0).default(4999),
  /**
   * 主题样式参数表（原版顶层 `translationThemePatterns`，出厂 `{}`）。
   * 每个主题可带 `spacingScale`，由 `Pce()` 转成 CSS 变量。
   *
   * 2026-11-28（F-100）：原版每个主题还可带 `matches`（**按网址覆写主题**）——
   * 运行时消费 `content_main/ose.js:1467-1474`：
   * ```js
   * let A = Object.keys(translationThemePatterns);
   * for (let Me of A) {
   *     let Se = translationThemePatterns[Me];
   *     if (Se && F1(url, Se)) { translationTheme_1 = Me; break; }
   * }
   * ```
   * ⇒ 网址命中该主题的 `matches` ⇒ 该页用此主题。
   * 写入方：原版 v2 设置页「译文样式网址」分区
   * （`options_v2/entry.js:136705-136724` + `HLe()` `:135610-135629`）。
   */
  translationThemePatterns: z
    .record(
      z.string(),
      z.looseObject({
        spacingScale: z.number().optional(),
        /** 命中这些网址 ⇒ 该页使用此主题（原版 `translationThemePatterns[theme].matches`）。 */
        matches: z.array(z.string()).optional(),
        excludeMatches: z.array(z.string()).optional(),
        selectorMatches: z.array(z.string()).optional(),
        excludeSelectorMatches: z.array(z.string()).optional(),
      }),
    )
    .default({}),
  /**
   * 译文字体（原版顶层 `selectTranslationFont`，出厂空串 = 跟随网页）。
   *
   * 2026-11-13：原版有 79 项字体清单可下拉选择，本项目支持**手填字体名**
   * （不内置第三方字体清单，避免搬运原版素材）。
   *
   * 2026-11-25（F-080）：原版字体清单是**出厂配置里的字段**（顶层 `translationFonts`，
   * `recovery-v1.34.4-unpack/original-default-config.json`），
   * 只是 79 个系统字体**名称**（与 `src/shared/languages.ts` 的语言名同性质，
   * 不含任何第三方素材）⇒ 按「配置复刻 = 逐字段对齐」的要求补齐，
   * 并接上原版的字体支持性判定（`src/shared/font-support.ts` 的 `jm()` 口径）。
   */
  selectTranslationFont: z.string().default(''),
  /**
   * 可选译文字体清单（原版顶层 `translationFonts`，出厂 **79 项**）。
   *
   * 原版消费点：`options-entry-auto/entry.js:37785` `WNe({config, isOpen})` ——
   * 只列出**本机实际安装**的字体（`jm()` 逐个判定），列表非空时把「无」
   * （= 空串 = 跟随网页字体）插到最前。
   */
  translationFonts: z.array(z.string()).default([...TRANSLATION_FONTS]),
  /**
   * 加载动画主题（原版顶层 `loadingTheme`：spinner / text / none，出厂 spinner）。
   */
  loadingTheme: z.enum(['spinner', 'text', 'none']).default('spinner'),
  /**
   * 同语言时的译文主题（原版顶层 `sameLangTranslationTheme`，出厂 background）。
   */
  sameLangTranslationTheme: z.string().default('background'),
  /** 缓存清理间隔（天）。原版 1。 */
  cacheCleanIntervalDay: z.number().int().min(1).default(1),
  /** 缓存最长保留天数。原版 30。 */
  cacheMaxAgeDay: z.number().int().min(1).default(30),
  /** 语言对列表。原版 ["zh-CN:zh-TW","zh-TW:zh-CN"]。 */
  translationLanguagePairs: z.array(z.string()).default(['zh-CN:zh-TW', 'zh-TW:zh-CN']),
  /** RTL 语言列表。原版 ["ar","arc","az","dv","he","ckb","fa","ur","ug"]。 */
  rtlLanguages: z
    .array(z.string())
    .default(['ar', 'arc', 'az', 'dv', 'he', 'ckb', 'fa', 'ur', 'ug']),
  /** 输入语言别名。原版 `inputLanguageCodeAlias`。 */
  inputLanguageCodeAlias: z.record(z.string(), z.array(z.string())).default({
    en: ['英文', '英语'],
    'zh-CN': ['zh', 'zh-Hant', '中文'],
    'zh-TW': ['zht', 'zh-Hant', '繁中'],
    ja: ['日语', '日文'],
    ko: ['韩语', '韩文'],
    fr: ['法语', '发文'],
    es: ['西班牙语', '西语'],
    ru: ['俄语', '俄文'],
    bo: ['藏语'],
  }),
  /**
   * 服务排序（原版 `defaultTranslationServicesOrder`）。
   * v1.35.4 在 `free-model` 之后新增 `browser-translator`（22 → 23 项）。
   */
  defaultTranslationServicesOrder: z
    .array(z.string())
    .default([
      'free-model',
      'browser-translator',
      'google-free',
      'bing-free',
      'siliconcloud-free',
      'zhipu-free',
      'babelfast-pro',
      'deepseek-pro',
      'openai-pro',
      'claude-pro',
      'gemini-pro',
      'plamo-pro',
      'grok-pro',
      'deepl-pro',
      'zhipu-pro',
      'qwen-pro',
      'openai-max',
      'claude-max',
      'gemini-max',
      'kimi-max',
      'zhipu-max',
      'qwen-max',
      'mimo',
    ]),
  /**
   * 设置页布局偏好（v1.36.5 出厂 `modern`；本项目也只实现 modern 布局）。
   * 保留字段用于配置保真；legacy 值仅兼容旧导入配置。
   */
  settingsPageVariant: z.enum(['legacy', 'modern']).default('modern'),
  /**
   * 性能压力提示（v1.35.4 新增，出厂 `{enabled: false}`）。
   * 本项目无 toast 通道 ⇒ 字段仅作配置保真，不实现提示行为。
   */
  runtimePressureToast: z
    .object({ enabled: z.boolean().default(false) })
    .default({ enabled: false }),
  /**
   * popup 模式（原版 `popupMode`，`simple` / `full`；出厂未配置 = full）。
   * v1.35.4 `sP()`/`Nu()` popup.js:48312-48320、103041；简洁模式隐藏
   * 登录横幅 / 功能按钮区，只留核心翻译控件。
   */
  popupMode: z.enum(['full', 'simple']).default('full'),
  /**
   * 简洁模式保留的功能（原版 `simpleModeDisabledFeatures`）。
   * 原版出厂列表 = [selection, writing, hover, input, subtitle]（全禁用）；
   * 本项目只实现 selection / hover，其余属 SPEC §3.2 排除。
   */
  simpleModeDisabledFeatures: z
    .array(z.string())
    .default(['selection', 'writing', 'hover', 'input', 'subtitle']),

  /**
   * **场景服务分配**（v1.35.4 新增的现代设置页「服务分配」面板）。
   *
   * 原版证据：
   * - 面板标题 `settingsV2.services.sceneAssignment`、说明
   *   `settingsV2.services.legacyDetails`，均在
   *   `recovery-v1.35.4-unpack/wakaru-unpack/options_v2/entry.js:121777` 一带渲染；
   * - 每个场景一个下拉，`target` 取值分别是 `services.webpage`（:121786）、
   *   `services.selection-translation`（:121836）、`services.mouse-hover`（:121911）、
   *   `services.input`（:121893）、`services.subtitle`（:121802）；
   * - 写入走 `Li()`（`options_v2/$ee.js:4902`）：`state[serviceType] = serviceId`，
   *   其中 `serviceType` 见 `options_v2/entry.js` 的 `serviceType:` 取值：
   *   网页翻译 = `translationService`（:120957）、鼠标悬停 = `mouseHoverTranslationService`
   *   （:115944）、输入框 = `inputTranslationService`（:120910）、
   *   字幕 = `subtitleTranslateService`（:120628）；
   * - 划词翻译另走 `generalRule["selectionTranslation.add"].service`
   *   （`options_v2/entry.js:120648` 读、`C7` 写），取值 `auto` / `inherit` / 服务 id；
   * - 出厂默认全部 `inherit`（`content_main/gL.js:52`
   *   `mouseHoverTranslationService: "inherit"`、`inputTranslationService: "inherit"`；
   *   顶层 `inputTranslationService` 出厂即 `"inherit"`）。
   *
   * 本项目实现网页翻译 / 划词翻译 / 鼠标悬停三个场景（用户 2026-11-27 指定）；
   * 字幕与输入框翻译属 SPEC §3.2 排除范围，不出现空壳。
   *
   * `inherit` 语义 = 跟随网页翻译（`translationService`）。
   */
  mouseHoverTranslationService: z.string().default('inherit'),
  selectionTranslationService: z.string().default('free-selection'),
  /** 划词小圆点引导气泡实验（原版顶层 `enableSelectionTranslationGuideExperiment`，出厂 true）。 */
  enableSelectionTranslationGuideExperiment: z.boolean().default(true),

  /**
   * **手动翻译后的站内自动翻译时长**（原版顶层 `tempTranslateDomainMinutes`）。
   *
   * 原版证据：`recovery-v1.35.4-unpack/wakaru-unpack/options_v2/entry.js:134833-134875`
   * —— 写 `tempTranslateDomainMinutes`，下拉可选 0 / 5 / 10 / 15 / 30 / 60 分钟，
   * 出厂 `0`（= 不限时）。
   * 语义：手动翻译当前页后的一段时间内，跳到同站其它页面也自动翻译。
   */
  tempTranslateDomainMinutes: z.number().int().min(0).default(0),

  /**
   * **翻译启动方式**（原版顶层 `translationStartMode`）。
   *
   * 原版证据：`options_v2/entry.js:134963-134978` —— 开关写
   * `translationStartMode`（`immediate` / `dynamic`），出厂 **`dynamic`**
   * （= 按视口延迟渲染）；勾选后立即翻译到页面底部。
   *
   * ⚠️ 本项目已有等价能力：`generalRule.translationStartMode` 之外，
   * popup 的「翻译到页尾」动作（`translateToThePageEndImmediately`）
   * 与本字段是**同一个功能**（原版也把快捷键 `toggleTranslateToThePageEndImmediately`
   * 与该开关分开存在）。本字段是**默认行为**开关。
   */
  translationStartMode: z.enum(['dynamic', 'immediate']).default('dynamic'),

  /**
   * **命中即整页立即翻译的网址/选择器规则**（原版顶层 `immediateTranslationPattern`）。
   * 原版 `Bn()`：`re === "dynamic" && Ch(o, immediateTranslationPattern)` ⇒
   * 页面上下文 `translationStartMode` 改 `immediate`。出厂默认与
   * `default_config.json` 相同（Medium App 链接的 meta 选择器）。
   */
  immediateTranslationPattern: z
    .object({
      matches: z.array(z.string()).default([]),
      excludeMatches: z.array(z.string()).default([]),
      selectorMatches: z.array(z.string()).default([]),
      selectorExcludeMatches: z.array(z.string()).default([]),
    })
    .loose()
    .default({
      matches: [],
      excludeMatches: [],
      selectorMatches: ["meta[property='al:ios:url'][content^='medium://']"],
      selectorExcludeMatches: [],
    }),

  /**
   * **插件外观**（跟随系统 / 浅色 / 深色）。
   *
   * 原版证据：`options_v2/entry.js:41290-41322` —— 写
   * `localStorage["side-panel-theme"]`（**不是**配置字段），
   * 取值 `auto` / `light` / `dark`，出厂 `auto`。
   *
   * ⚠️ 原版存在 `localStorage` 里 ⇒ 不进配置导出。
   * 本项目把它放在**用户设置**里（`settingsPageTheme`），
   * 便于跨设备同步与「导入/导出」带上它（有意差异，见 ALIGNMENT F-093）。
   */
  settingsPageTheme: z.enum(['auto', 'light', 'dark']).default('auto'),

  /**
   * **组合键判定窗口**（原版顶层 `mouseModifierKeyPressTimeout`，出厂 `400`）。
   *
   * 原版证据：`content_main/entry.js:37993`
   * （`let a = n_config.mouseModifierKeyPressTimeout || 400;`）与
   * `:38031-38073` 的修饰键状态机 —— 「单修饰键」与「修饰键 + 其它键」组合的区分：
   * 单修饰键抬起后等这个窗口，若窗口内又按了别的键 ⇒ 视为组合键 ⇒ 不触发悬停翻译。
   */
  mouseModifierKeyPressTimeout: z.number().int().min(0).default(400),

  /**
   * **服务可见性**（原版 `translationServices.<id>.visible`）。
   *
   * 原版证据：`options_v2/entry.js:121624` 的 `K(ee, checked)` 写
   * `saveSettings({ translationServices: { [id]: { visible: checked } } })`；
   * 可见性开关的文案是 `settingsV2.services.visible`（"在服务列表中显示"）；
   * popup 侧按 `defaultVisible` / `visible` 过滤（`popup/popup.js:51075`）。
   *
   * 本项目把它放在**用户设置**里（不混进服务定义），键 = 服务 id，
   * 值 = 是否在「功能选择器 / popup 服务下拉」中显示。缺省 = 显示。
   */
  hiddenServices: z.array(z.string()).default([]),

  /**
   * **服务级「启用富文本翻译」覆盖**（原版 `translationServices.<id>.enableRichTranslate`）。
   *
   * 原版证据：`options_v2.js` 的服务定义表（`qi`）——
   * ```js
   * qi={bing:{name:"微软翻译",homepage:"https://www.bing.com/translator",allProps:[r$]},
   *     google:{name:"Google",homepage:"https://translate.google.com/",allProps:[r$]}, ...}
   * r$={name:"enableRichTranslate",labelKey:"field.enableRichTranslate",
   *     descriptionKey:"description.enableRichTranslate",required:!1,
   *     type:"boolean",default:!0,optional:!0}
   * ```
   * ⇒ **免费引擎（bing / google）唯一的可配字段就是它**（`allProps:[r$]`），
   *   出厂 `true`，写 `translationServices.<id>.enableRichTranslate`。
   *
   * ⚠️ 本项目把它放在**用户设置**里（不混进服务定义），键 = 服务 id。
   *
   * **值是三态对象**（2026-12-12 · F-363 续）：原版每个翻译模式各存一份 ——
   * - `enableRichTranslate`：基础值（原版 `translationServices.<id>.enableRichTranslate`）
   * - `dualEnableRichTranslate`：双语模式专属值
   * - `translationEnableRichTranslate`：仅译文模式专属值
   *
   * 原版证据：
   * - 写入 `NDe()`（@4247526）：
   *   `{translationServices:{[id]:{[name]: value, [wSt(mode, name)]: value}}}` ⇒
   *   **同时写基础键 + 当前模式专属键**（`wSt()` @4256829 是键名映射）。
   * - 显示 `HDe()`（@4254326）：
   *   `mode === "dual" ? (dual ?? enable) : (translation ?? enable)` ⇒
   *   **模式专属键优先，缺失才回落到基础键**。
   * - 判定 `Ap()`（@1613423，`content_main.js` 的 `jd()` @1862811 同构）：
   *   三态语义 —— 模式专属键为 `true` ⇒ 只看站点规则；
   *   为 `false` ⇒ 强制关；**缺失** ⇒ 回落基础键 `&&` 站点规则。
   *
   * ⇒ **三个键各自缺省 = 不覆盖**（用服务出厂值）。**不能压成一个布尔**：
   * 单键会丢掉另一模式已显式设过的值（例：仅译文关 → 双语开 → 切回仅译文，
   * 原版仍为关）。
   *
   * ⚠️ 三态结构定义在 `service-rich-translate.ts`（UI 与 background 共用，
   * 避免两处定义漂移）。
   */
  serviceRichTranslate: z.record(z.string(), serviceRichTranslateOverrideSchema).default({}),

  /**
   * **已安装 AI 专家**（原版 localConfig 的 `aiAssistants`）。
   *
   * 证据：`options_v2.js` `P7e()` @4325921 —— 安装时把**完整专家对象**（远端
   * `api/plugins/<id>.json`）push 进列表并按 `priority` 升序排序；卸载时按 id 移除。
   * 消费侧：`background.js` `B6()` / `qk()` 与 `content_main.js` `au()` / `rO()`
   * 按服务 / 语言 / 站点匹配出专家 ⇒ 覆盖服务提示词。
   *
   * 本项目是**单一 userSettings**（无原版的 local/user 双层）⇒ 与 `aiAssistantIds`
   * 同放一处（`aiAssistantIds` 原版在 userConfig）。
   */
  aiAssistants: aiAssistantsSchema,

  /**
   * **用户自定义 AI 专家**（原版 userConfig 的 `customAiAssistants`）。
   *
   * 证据：`content_main.js` `mWe()` @1465486 —— 与已安装列表按 id 合并
   * （同 id 覆盖，否则追加）。
   */
  customAiAssistants: customAiAssistantsSchema,

  /**
   * **AI 专家 id 清单**（原版 userConfig 的 `aiAssistantIds`）。
   *
   * 证据：`options_v2.js` `KM()` @989170 —— 已安装列表的 id 并入；卸载时移除。
   */
  aiAssistantIds: aiAssistantIdsSchema,

  /**
   * **AI 专家站点规则补丁**（原版 userConfig 的 `aiAssistantsMatches`）。
   *
   * 证据：`options_v2.js` `E7e()` @4323859 写、`A7e()` @4323569 读（设置页表单）、
   * `content_main.js` `pWe()` @1465522 读（运行时，只增删不重排）。
   * 键 = 专家 id；值 = `{ matches: ["[+]x" | "[-]x"], order: [...] }`。
   *
   * 原版 `default_config.json` **无**此键（默认 `{}`）—— 用户改规则后才出现。
   */
  aiAssistantsMatches: aiAssistantsMatchesSchema,
})

export type UserSettings = z.infer<typeof userSettingsSchema>

/**
 * 解析用户设置：失败时回退默认值并返回诊断（SPEC §5.3）。
 */
export function parseUserSettings(input: unknown): {
  settings: UserSettings
  diagnostics: { path: string; message: string }[]
} {
  // ⚠️ 2026-12-07（F-311）：**首次运行**（storage 里没有该键）不是「配置损坏」——
  //   `zod` 对 `undefined` 会报 `expected object, received undefined`，
  //   若不过滤，新装用户一打开设置页就会看到「配置读取异常，已恢复为出厂设置」。
  //   ⇒ `undefined` / `null` 直接返回出厂值且**无诊断**。
  if (input === undefined || input === null) {
    return { settings: userSettingsSchema.parse({}), diagnostics: [] }
  }
  const parsed = userSettingsSchema.safeParse(input)
  if (parsed.success) {
    return { settings: parsed.data, diagnostics: [] }
  }
  const diagnostics = parsed.error.issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message,
  }))
  return { settings: userSettingsSchema.parse({}), diagnostics }
}
