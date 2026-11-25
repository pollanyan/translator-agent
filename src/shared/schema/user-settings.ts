/**
 * 用户设置 schema。
 *
 * 证据：recovery-v1.34.4-unpack/original-default-config.json 顶层字段 + `generalRule`
 * 参见 docs/delivery/DESIGN.md §10.1.1、§10.1.2。
 */

import { z } from 'zod'

import { TRANSLATION_FONTS } from '../translation-fonts.ts'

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
  noTranslateRegexp: z
    .array(z.string())
    .default([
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
   * `paragraphStableWindow` 的判定内核已逐字复刻在
   * `src/content/paragraph-stability.ts`（17 条单测），但**接线**需要
   * 原版 `vge()` 的 dirty-root 批处理队列（`r/i/o/Vp/w/A` + `Z9` 清理），
   * 本项目当前是简化重扫，直接套用会误伤稳定段落 ⇒ 如实登记未接线
   * （见 `docs/process/CODE-PARITY.md` §8），**不伪造已实现**。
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
   * ⚠️ **2026-11-16 补出厂默认**：原版出厂值藏在
   * `generalRule["preTranslateLimiter.add_v.[1.12.1]"]`
   * = `{keys:['side','header'], side.selectors:['nav','aside','#sidenav'],
   *      side.enableTranslate:true, header.selectors:['header','.main-navbar'],
   *      header.enableTranslate:false}`，
   * 运行时被合并成扁平 `preTranslateLimiter`。本项目此前**没接这个出厂默认**
   * ⇒ `keys` / `selectors` 全空 ⇒ popup 的 B4 开关**点了没效果**（空壳）。
   * ⇒ 这里按合并后的形态声明为默认值，让 UI 开关与站点规则覆盖都有落脚点。
   *
   * 只在**正文口径**（`translationArea: "main"`）生效；整页口径清空。
   * 站点规则用 `preTranslateLimiter.add` 追加（如 `graphpad` / `radix-ui` /
   * `vercel`），popup 开关写 `["side.enableTranslate"]`。
   */
  preTranslateLimiter: z
    .looseObject({
      keys: z.array(z.string()).default(['side', 'header']),
      'side.selectors': z.array(z.string()).default(['nav', 'aside', '#sidenav']),
      'side.enableTranslate': z.boolean().default(true),
      'header.selectors': z.array(z.string()).default(['header', '.main-navbar']),
      'header.enableTranslate': z.boolean().default(false),
    })
    .prefault({
      keys: ['side', 'header'],
      'side.selectors': ['nav', 'aside', '#sidenav'],
      'side.enableTranslate': true,
      'header.selectors': ['header', '.main-navbar'],
      'header.enableTranslate': false,
    }),
})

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
  /** 同语言检查。原版默认 true。 */
  sameLangCheck: z.boolean().default(true),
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
  /** 缓存策略。原版顶层 `config.cache` 是布尔；本项目用 `cache.enabled` 承载同一语义。 */
  cache: cacheSettingsSchema.prefault({}),
  /**
   * 原版 `config.enableEditTranslation`（More 抽屉 B6，出厂 false）。
   * 开启后给译文容器设 `contenteditable="true"`（entry.js:23989-23991）。
   */
  enableEditTranslation: z.boolean().default(false),
  /** 用户术语库（原版顶层无此字段；术语内容存 `generalRule.glossaries` 与用户自定义项）。 */
  glossaries: z.array(z.object({ k: z.string(), v: z.string() })).default([]),
  /** 原版顶层 `enableRenderHtmlTag`（出厂 false）：为 true 时译文保留 HTML 标签。 */
  enableRenderHtmlTag: z.boolean().default(false),
  /** 是否启用术语库。原版 `enableMachineTranslateTerms`（出厂 false）。 */
  enableMachineTranslateTerms: z.boolean().default(false),
  /** 术语域是否含自身。原版 `termsDomainWithSelf`（出厂 false）。 */
  termsDomainWithSelf: z.boolean().default(false),
  /** 即时翻译的文本数阈值。原版 4999。 */
  immediateTranslationTextCount: z.number().int().min(0).default(4999),
  /**
   * 主题样式参数表（原版顶层 `translationThemePatterns`，出厂 `{}`）。
   * 每个主题可带 `spacingScale`，由 `Pce()` 转成 CSS 变量。
   */
  translationThemePatterns: z
    .record(z.string(), z.looseObject({ spacingScale: z.number().optional() }))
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
  /** 服务排序（原版 `defaultTranslationServicesOrder`）。 */
  defaultTranslationServicesOrder: z
    .array(z.string())
    .default([
      'free-model',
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
      'qwen-max',
      'kimi-max',
      'zhipu-max',
      'mimo',
    ]),
})

export type UserSettings = z.infer<typeof userSettingsSchema>

/**
 * 解析用户设置：失败时回退默认值并返回诊断（SPEC §5.3）。
 */
export function parseUserSettings(input: unknown): {
  settings: UserSettings
  diagnostics: { path: string; message: string }[]
} {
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
