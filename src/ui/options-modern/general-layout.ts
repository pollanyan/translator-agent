/**
 * 「基本设置」分区按**原版 v1.35.4 `options_v2`** 的卡片结构重排。
 *
 * ## 证据（原版逐字）
 *
 * 原版 v1.35.4 的**默认设置页就是 modern（v2）布局**（`options.html` 会跳到
 * `options-v2.html`），其「基本设置」路由（`route: "general"`）由 **8 个
 * `<section class="settings-v2-section">`** 组成，每个 section 一张卡片：
 *
 * | # | `data-settings-target` | 原版标题（`settingsV2.*`） | 行 |
 * |---|---|---|---|
 * | 1 | `general.interface-language` … | 通用偏好 | 默认目标语言 / 界面语言 / 插件外观 + 清除缓存·重置设置 |
 * | 2 | `advanced.reading-mode` | 阅读方式 | **卡片单选**（双语对照 / 仅译文）+ 原译文排序 / 开启学习模式 / 近似语言译文区分 |
 * | 3 | `advanced.translation-style` | 译文样式 | 译文显示样式 + 颜色和字号 / 字体 / 更多译文样式 |
 * | 4 | `advanced.paragraph-loading` | 段落与加载 | 长段落自动换行（+ 每句最大字符数）/ 译文加载样式 |
 * | 5 | `advanced.translation-area` | 翻译范围 | **卡片单选**（主要内容 / 主要内容与侧边栏 / 网页全部区域）+ 翻译网页标题 / 同语言检查 / 连续翻译 |
 * | 6 | `advanced.continuous-translation` | 连续翻译 | 站内页面自动翻译 / 手动翻译后的站内自动翻译时长 |
 * | 7 | `advanced.rules` | 规则与例外 | 用户规则 + 管理规则 |
 * | 8 | `advanced.options` | 高级选项 | 右键菜单 / 最少字符数 / 首屏预翻译字符数 / 立即翻到页尾 / OneAIFW |
 *
 * 取证坐标：`recovery-v1.35.4-unpack/wakaru-unpack/options_v2/entry.js`
 *   - `:41264-41322` 通用偏好卡（目标语言 / 界面语言 / **插件外观** `general.appearance`）
 *   - `:134474-134594` 阅读方式卡（`IK` 卡片单选 + `fieldset` 子项）
 *   - `:134596-134651` 译文样式卡
 *   - `:134652-134735` 段落与加载卡
 *   - `:134736-134807` 翻译范围卡（`IK` 卡片单选 + 子项）
 *   - `:134808-134876` 连续翻译卡
 *   - `:134877-134907` 规则卡
 *   - `:134908-135000` 高级选项卡
 *   - 卡片单选组件 `IK()` `:134274-134299`
 *
 * ## 做法
 *
 * `options.html`（legacy 载体）里的每一行都带 `data-v2-card="<卡片键>"` 标记；
 * 本模块把这些行**按卡片键重新组装**成原版的 section 卡片。
 * 控件节点只做**移动**，不重建 ⇒ `options.js` 的绑定与 id 全部保持有效。
 */

import { createSettingsSelect } from '../components/settings-select.ts'
import { enhanceServiceSelect } from '../components/service-select.ts'
import { t } from '../i18n.ts'
import { formatShortcut } from '../../shared/shortcut.ts'
const SVG_NS = 'http://www.w3.org/2000/svg'

/** 卡片键 → 原版 section 的标题与 class。 */
export interface GeneralCardSpec {
  /** 原版 `data-settings-target`。 */
  target: string
  /** 原版 section 的 `<h2>` 文本。 */
  title: string
  /** ⚠️ 2026-12-06（F-260）：`title` 是中文回退值，实际渲染必须走 `t(titleKey)`。 */
  titleKey: string
  /** 原版 section 下的说明段落（部分 section 有）。 */
  description?: string
  /** 同上：说明段的 i18n 键。 */
  descriptionKey?: string
}

/**
 * 原版「基本设置」路由的 section 顺序与标题。
 *
 * ⚠️ 「通用偏好」卡在原版是**独立 section**（`general.interface-language` 等
 * 三个 `data-settings-target` 都在同一张 `settings-v2-general-card` 里），
 * 而「账户信息」是另一个 section（原版 `我的账户` 路由）⇒ 我们不摆账户卡
 * （SPEC §3.2 排除登录会员）。
 */
/** 内部卡片 key → 原版语义 id（仅那些不一致的）。 */
const ORIGINAL_TARGET_ALIAS: Record<string, string> = {
  // 原版 `l3` 用连字符（`options_v2.js` @2407213 的注册表），
  // 而 `data-v2-card` 沿用早期驼峰标记 ⇒ 这里转换。
  'shortcuts.pageSubtitle': 'shortcuts.page-subtitle',
}

export const GENERAL_CARDS: readonly GeneralCardSpec[] = [
  { target: 'general.preference', title: '通用偏好', titleKey: 'ui_6d48c4a8' },
  { target: 'advanced.reading-mode', title: '阅读方式', titleKey: 'ui_7ab6b9b0' },
  { target: 'advanced.translation-style', title: '译文样式', titleKey: 'ui_e7dec919' },
  { target: 'advanced.paragraph-loading', title: '段落与加载', titleKey: 'ui_f33a213a' },
  { target: 'advanced.translation-area', title: '翻译范围', titleKey: 'ui_e54f5340' },
  { target: 'advanced.continuous-translation', title: '连续翻译', titleKey: 'ui_084b4cb6' },
  { target: 'advanced.rules', title: '规则与例外', titleKey: 'ui_95676f2e' },
  {
    target: 'advanced.options',
    title: '高级选项',
    titleKey: 'ui_378a5408',
    description: '这些设置会影响翻译性能与内容处理方式，建议仅在需要时调整。',
    descriptionKey: 'ui_52eb6787',
  },
]

/**
 * 卡片单选组（阅读方式 / 翻译范围）里的选项。
 *
 * ⚠️ 「主要内容与侧边栏」在原版对应 `translationArea: "main"` +
 * `generalRule.preTranslateLimiter["side.enableTranslate"]: true`
 * （原版 `SLe()` / `xLe()`，`options_v2/entry.js:133191-133225`）——
 * 它依赖**站点规则的 `preTranslateLimiter` 机制**（把侧边栏选择器并入扫描范围，
 * `content_main/entry.js:20394-20405`）。
 * 本项目**没有这套机制** ⇒ 摆一个假选项 = 摆一个改了不生效的开关
 * ⇒ **只提供两个真正可用的口径**（原版也允许，见 ALIGNMENT F-094）。
 */
export interface ChoiceOption {
  value: string
  title: string
  description: string
  /**
   * 文案的 i18n 键（`ui_` + sha1(中文) 前 8 位）。
   *
   * 有它就用 `t(key)` 渲染，没有就退回 `title` / `description` 的中文字面量。
   * `sync-locales.mjs` 只按裸字面量做引用扫描（`scripts/sync-locales.mjs:140`），
   * 所以键必须留在数据表里，不能只在渲染处 `t('ui_…')`。
   */
  titleKey?: string
  descriptionKey?: string
}

/** 阅读方式（原版 `settingsV2.webpage.translationMode.*`）。 */
export const READING_CHOICES: readonly ChoiceOption[] = [
  { value: 'dual', title: '双语对照', description: '保留原文，便于对照阅读' },
  { value: 'translation', title: '仅译文', description: '隐藏原文，专注连续阅读' },
]

/** 翻译范围（原版 `settingsV2.webpage.scope.*`）。 */
/**
 * 「网页翻译范围」三选项（原版 `entry.js:134760-134775`：
 * `["main", "main-side", "body"].map(...)`）。
 *
 * ⚠️ 顺序照原版：main → main-side → body。
 * ⚠️ `main-side` 的语义**不是**扩展自己的 Side Panel，而是**网页自身的
 *    侧边区域**（`<aside>` / `nav` / `#sidenav` 等）—— 原版用一个复合状态表示：
 *    `translationArea:"main"` + `generalRule.preTranslateLimiter["side.enableTranslate"]=true`
 *    （`entry.js:133190-133210` 的 `SLe()` / `xLe()`）。
 *    出厂 UI 文案 `scopeDescription`「默认只处理主要阅读区域与侧边栏」。
 *    这条对应待翻译页面的侧栏内容 —— 与 SPEC §3.2 排除的「扩展 Side Panel 入口」
 *    是两件事，不要混为一谈。
 */
export const AREA_CHOICES: readonly ChoiceOption[] = [
  { value: 'main', title: '主要内容', description: '仅翻译文章、正文等主阅读区' },
  {
    value: 'main-side',
    title: '主要内容与侧边栏',
    description: '适合信息密度高的网站',
  },
  { value: 'body', title: '网页全部区域', description: '可能带来更多干扰，不推荐' },
]

/**
 * 建元素。
 *
 * ⚠️ 泛型 `T` 让调用方拿到具体的元素类型（`HTMLButtonElement.type` 等）——
 *   否则 `createEl('button')` 的返回值没有 `type` 属性，TS 报错。
 */
function createEl<T extends HTMLElement = HTMLElement>(tag: string, className = '', text = ''): T {
  const el = document.createElement(tag) as T
  if (className) el.className = className
  if (text) el.textContent = text
  return el
}

/**
 * 把一个 legacy `.row` 转成原版 modern 行。
 *
 * 证据：原版 `settings-v2-general-row` > `span.settings-v2-general-copy`
 * （`strong` 标题 + `small` 说明）+ 控件
 * （`options_v2/entry.js:41228-41260`；CSS `options-v2.css:1303-1318`）。
 *
 * ⚠️ 控件节点（带 id，由 `options.js` 绑定）只做移动，不重建。
 * ⚠️ **保留 `hidden` 属性** —— 原版有「条件显示行」（如悬停翻译的
 * 「鼠标长按延迟」只在触发键 = 长按左键时出现，`options_v2/entry.js:138561`）。
 */
/** input id → Chrome 命令 id（与 `options.js` 的 `SHORTCUT_INPUTS` 同源）。
 *  用于在 `fillShortcuts()` 尚未运行时仍能显示出厂快捷键（v0.0.155）。 */
const SHORTCUT_COMMAND_IDS: Record<string, string> = {
  'k-toggle-page': 'toggleTranslatePage',
  'k-hover-direct': 'toggleMouseHoverTranslateDirectly',
  'k-toggle-whole': 'toggleTranslateTheWholePage',
  'k-main-page': 'toggleTranslateTheMainPage',
  'k-mask': 'toggleTranslationMask',
  'k-to-page-end': 'toggleTranslateToThePageEndImmediately',
  'k-toggle-only': 'toggleOnlyTransation',
  // ⚠️ 2026-12-12（F-356）：`k-input-box`（`translateInputBox`）与
  //   `k-video-sub`（`toggleVideoSubtitlePreTranslation`）两行已从
  //   `public/options.html` 删除（输入框翻译 / 视频字幕属 SPEC §3.2）⇒
  //   这两个 id 在 DOM 里**不存在**，映射是死代码，删除。
}

export function modernizeRow(row: HTMLElement, rowClass?: string): HTMLElement {
  const label = row.querySelector<HTMLElement>('label')
  const hint = row.querySelector<HTMLElement>('.hint')
  // ⚠️ **带 `id` 的 `.hint` 是活节点**（如「清除缓存」的
  //   `#ab-cache-status`，`options.js` 用它回显结果）⇒ 不能像纯文案 hint
  //   那样只取文本塞进 `<small>`，否则节点被丢弃、点了没有任何反馈（实测）。
  const liveHint = hint && hint.id ? hint : null
  // ⚠️ 2026-12-02（行级取证）：本函数会对同一行跑**两次**
  //   （先 `modernizeFields`、再 `buildGeneralSections` 重组卡片）。
  //   第一遍已把文案塞进 `span.settings-v2-general-copy`，并移走了原始 `<label>`；
  //   第二遍若不排除它，这个 span 会被当成「控件」原样搬过去，
  //   于是 copy 的类名永远停在 `general-copy`（网页区应是裸 `<span>`，
  //   form 页应是 `form-copy`），行高也因此多 2px。
  // ⚠️ 2026-12-12（F-358）：快捷键页的 copy 是**裸 `<div>`**（原版真机），
  //   而「按住按键翻译」行是 `<span class="settings-v2-shortcut-copy">`
  //   ⇒ 选择器必须同时认 `div` 与 `shortcut-copy`，
  //   否则**三跑**（切语言重建）时找不到已有 copy ⇒ 文案回退成空。
  //   ⚠️ 裸 `<div>` 必须限定为**无 class 且不含子行**的容器
  //   （`div.field` 是控件包装、`div.settings-v2-shortcut-card` 是卡容器），
  //   否则会把控件包装当成 copy ⇒ 文案取到「⌥+A」之类的值。
  const existingCopy = row.querySelector<HTMLElement>(
    ':scope > .settings-v2-general-copy, :scope > .settings-v2-form-copy, :scope > .settings-v2-shortcut-copy, :scope > span:not(.settings-v2-number-stepper), :scope > div:not([class]):not(.field)',
  )
  const isReentry = !label && !!existingCopy
  const copySource = label ?? existingCopy
  const controls = [...row.children].filter(
    (child) =>
      child !== label && child !== hint && child !== existingCopy && child.tagName !== 'H3',
  )
  // ⚠️ 2026-11-29（F-107）：原版 `DK()` 数字设置行（`options_v2/entry.js:134299-134360`）
  //   是**独立形态**：`div.settings-v2-webpage-row.settings-v2-number-setting-row`
  //   （`display:grid; grid-template-columns: minmax(0,1fr) 96px; gap:8px`）
  //   > `span`(strong+small) + `div.settings-v2-number-stepper`
  //   > `input[type=number]`（**96×40**、描边、r8、`text-align:left`、`padding 8px 12px`）。
  //   原版真机实测：`advanced.paragraph-min-text` / `advanced.first-screen-characters`
  //   两个 stepper，**都是 96×40、只有一个 input、没有 ± 按钮**。
  //   ⇒ 带 `data-v2-number="1"` 的行走这个形态。
  const isNumberRow = row.dataset.v2Number === '1'
  // ⚠️ 2026-12-02（行级取证）：原版**每页用不同的行类**，不是统一的 general-row：
  //   基本设置网页区 → `.settings-v2-webpage-row`（gap 20 / min-height 60 / padding 10px 0）
  //   场景页（悬停/划词/圈选/输入框）→ `.settings-v2-scene-card` > `.settings-v2-switch-row`
  //   快捷键 → `.settings-v2-shortcut-row`；导入导出/术语库 → `.settings-v2-form-row`
  //   关于 → `.settings-v2-about-row`；翻译服务 → `.settings-v2-scene-service-row`
  //   （证据 `options-v2.css:1306/1349/1363/1528/1612/373/385`，
  //    `options-v2-webpage.css:1-120`）
  // ⚠️ 元素类型也照着原版：网页区的行是 **`<label>`**（`options-v2.css:1306` 注释
  //   与真机实测 tag 都是 `label`，带 `.settings-v2-switch-setting` 修饰），
  //   用 `div` 会多出 2px 行高（41 → 43）。切行只对含开关的行成立，
  //   其余（选择器行）原版同样是 `label`。
  const isWebpageRow = rowClass?.includes('webpage-row') ?? false
  // ⚠️ 2026-12-07（F-318）：原版网页区的**开关行**是
  //   `label.settings-v2-webpage-row.settings-v2-switch-setting`（真机实测；
  //   `options-v2.css:1612` `.settings-v2-switch-setting > :first-child { flex:1;
  //   min-width:0; max-width:500px }` —— 它把文案区限制在 500px 内）。
  //   此前我校只写了 `settings-v2-webpage-row`，**丢掉了修饰类** ⇒ 文案区没有
  //   `max-width:500px` 约束（长说明会撑开、把开关挤到右边）。
  //   判定依据：行内直接含 `input[type=checkbox][role=switch]`（不是选择器行）。
  const hasSwitch = rowClass?.includes('webpage-row')
    ? row.querySelector(':scope > input[type="checkbox"]') !== null
    : false
  // ⚠️ 原版网页区只有**开关行**是 `<label class="settings-v2-webpage-row settings-v2-switch-setting">`；
  // 下拉行 / 数字行都是 `<div class="settings-v2-webpage-row">`（下拉行还带
  // `settings-v2-compact-select-row`，`options-v2-webpage.css` 的移动端规则依赖它）。
  const hasSelect =
    isWebpageRow &&
    row.querySelector(':scope > select, :scope > .field > select, :scope > .settings-v2-select') !==
      null
  const modernRow = createEl(
    hasSwitch ? 'label' : 'div',
    // 原版数字行 = `webpage-row number-setting-row`（`options-v2-webpage.css:4`），
    // 不是 `general-row` —— copy 要用网页区的裸 `<span>`（gap 2，行高 41）。
    isNumberRow
      ? `${rowClass ?? 'settings-v2-general-row'} settings-v2-number-setting-row`
      : `${rowClass ?? 'settings-v2-general-row'}${hasSwitch ? ' settings-v2-switch-setting' : ''}${hasSelect ? ' settings-v2-compact-select-row' : ''}`,
  )
  if (row.hidden) modernRow.hidden = true
  // ⚠️ 2026-12-08（F-334）：**必须保留 `row.id`**。
  //   `options.js` 在**模块顶层**就 `el('ad-line-break-count-row')` 抓住了节点
  //   （`src/ui/options/index.ts:4486`），而 `buildGeneralSections()` 在之后
  //   才重建行。此前这里只把 id 搬进 `dataset.conditionalRow`（且全仓无人读取
  //   —— 死字段），新行没有 id ⇒ `options.js` 手里的旧节点脱离文档树，
  //   `syncLineBreakCountRow()` 改的是那个孤儿节点
  //   ⇒ **「长段落自动换行」打开后数字行永远不出现**（真机复现：
  //   `swChecked:true` 但 `rowHidden:true`）。
  //   保留 id 后新节点仍能被 `getElementById` 找到，切换即时生效。
  if (row.id) modernRow.id = row.id
  // ⚠️ 保留 `data-v2-card` 标记 —— 「基本设置」重组时要按它把行分到原版的
  // 8 张卡片里（`buildGeneralSections`）。
  if (row.dataset.v2Card) modernRow.dataset.v2Card = row.dataset.v2Card
  // ⚠️ 2026-12-12（F-358）：「按住按键翻译」行的内部标记必须一起搬 ——
  //   否则二跑时它会退化成 `shortcut-row`（形态变成 h3+p，原版是 strong+small）。
  if (row.dataset.v2HoldSetting) modernRow.dataset.v2HoldSetting = row.dataset.v2HoldSetting
  // ⚠️ 2026-11-29（F-107）：`modernizeRow` 可能对同一行跑**两次**
  //   （先 `modernizeFields`，再 `buildGeneralSections` 重组卡片）
  //   ⇒ 必须把 `data-v2-number` 一起搬到新行上，否则第二遍读不到标记
  //   ⇒ 数字行会退化成普通行（实测 input 变成 170×37、栅格列丢失）。
  if (row.dataset.v2Number) modernRow.dataset.v2Number = row.dataset.v2Number
  if (row.dataset.v2ManagedHint) modernRow.dataset.v2ManagedHint = row.dataset.v2ManagedHint
  // ⚠️ F-123：`data-settings-target` 是原版搜索定位用的语义 id
  //   （`En()` 用 `querySelector('[data-settings-target="<id>"]')` 找行并高亮）。
  //   重建行时必须一起搬过去，否则搜索点不中目标。
  if (row.dataset.settingsTarget) modernRow.dataset.settingsTarget = row.dataset.settingsTarget
  // ⚠️ 原版在**渲染时**就给每个可定位节点写了 `tabIndex:-1`
  //   （`c("section",{…,tabIndex:-1})` / `c("label",{…,tabIndex:-1})`），
  //   而 `En()` 的 `focus()` 只对可聚焦元素有效。重建行时掉了这个属性
  //   ⇒ 搜索跳过去后高亮有了但**焦点没落**（实测 `activeElement` 仍是 `BODY`）。
  // 例外：v1.36.5 原版快捷键页「按住按键翻译」行（`shortcut-setting`，无
  // `data-settings-target`）是 `div.settings-v2-shortcut-setting`，**不带**
  // `tabindex`（真机 dump 无该属性）⇒ 不补，避免多出可聚焦点。
  if (!rowClass?.includes('shortcut-setting')) modernRow.tabIndex = -1
  // F-149：快捷键行的两个判定要在 copy 块**之外**也可见（右侧控件分支要用）。
  const isShortcut = rowClass?.includes('shortcut-row') ?? false
  const hasManagedHint =
    !!row.querySelector('.settings-v2-shortcut-browser-link') || row.dataset.v2ManagedHint === '1'
  if (copySource || hint || (isReentry && existingCopy)) {
    // 原版 copy 类随行类走：`.settings-v2-form-copy`（form/场景页）、
    // `.settings-v2-general-copy`（基本设置通用偏好）、网页区是裸 `<span>`。
    // ⚠️ 2026-12-12（F-358）：**快捷键页的 copy 标签/类名与其它页不同** ——
    //   原版 `.settings-v2-shortcut-row` 的 copy 是**裸 `<div>`**
    //   （真机 dump：`copyTag=DIV, copyCls=""`，内含 `h3` + `p`）；
    //   而「按住按键翻译」行是 `div.settings-v2-shortcut-setting`，
    //   它的 copy 是 `<span class="settings-v2-shortcut-copy">`
    //   （内含 `strong` + `small`）。
    //   ⇒ 我方此前两者都产出 `<span class="settings-v2-form-copy">`，
    //   标签与类名都不符 ⇒ 按行类分别给出。
    const isShortcutSetting = rowClass?.includes('shortcut-setting') ?? false
    const isShortcutRow = rowClass?.includes('shortcut-row') ?? false
    const copyClass = rowClass?.includes('webpage-row')
      ? ''
      : isShortcutSetting
        ? 'settings-v2-shortcut-copy'
        : isShortcutRow
          ? // 原版快捷键行的 copy 是**裸 `<div>`**（无 class，真机 dump `copyCls=""`）
            ''
          : rowClass
            ? 'settings-v2-form-copy'
            : 'settings-v2-general-copy'
    const copy = createEl(isShortcutSetting ? 'span' : isShortcutRow ? 'div' : 'span', copyClass)
    // 文案来源：首跑取原 `<label>`；二跑取上一遍生成的 copy span。
    /**
     * ⚠️ 2026-12-06（F-262）：标题文案必须**按 i18n 解析**，不能用 `label.textContent`。
     *
     * `modernizeRow` 在 `buildShell()` 里跑（那时语言覆盖表还没到）⇒
     * `label.textContent` 是中文；之后 `applyI18n()` 只处理带 `data-i18n` 的节点，
     * 而这里新建的 `<strong>` 没有该属性 ⇒ 英文界面下行标题永远是中文
     * （实测「默认目标语言」「界面语言」「插件外观」）。
     *
     * 解法：从 `label` 上取 `data-i18n` 键，**用 `t()` 现算**；二次跑（`isReentry`）
     * 时 `label` 为 null，但上一遍生成的 `<strong>` 已经把结果写好了，
     * 直接复用它的文本（此时已是正确语言 —— 二次跑发生在
     * `rebuildGeneralCardsForLocale()`，语言已载入）。
     */
    // ⚠️ 首跑把 i18n 键记进 dataset（行节点会跟着整行被搬到新卡片，
    //   二次跑时 `label` 已不存在，但 dataset 还在）⇒ 二次跑仍能 `t()` 现算。
    const labelKey = label?.getAttribute('data-i18n') ?? row.dataset.v2TitleKey ?? undefined
    // ⚠️ 记在 **`row`**（原始行节点）上，不是 `modernRow` —— 二次跑会新建一个
    //   `modernRow`，首跑那个已被丢弃；只有 `row` 在两个阶段是同一个对象。
    if (labelKey && !row.dataset.v2TitleKey) row.dataset.v2TitleKey = labelKey
    const title = (
      (labelKey ? t(labelKey) : label?.textContent) ??
      existingCopy?.querySelector('strong')?.textContent ??
      // ⚠️ 2026-12-12（F-358）：快捷键页的标题是 `<h3>`（原版真机），
      //   首跑产出的是 `<strong>` ⇒ 两个标签都要查，否则三跑丢标题。
      existingCopy?.querySelector('h3')?.textContent ??
      ''
    ).trim()
    const hintKey = hint?.getAttribute('data-i18n') ?? row.dataset.v2DescKey ?? undefined
    if (hintKey && !row.dataset.v2DescKey) row.dataset.v2DescKey = hintKey
    const desc = (
      (hintKey ? t(hintKey) : hint?.textContent) ??
      // ⚠️ 2026-12-12（F-358）：二跑时 copy 可能是首跑的 `<strong>`+`<small>`
      //   结构，也可能是**二跑自己**产出的 `<h3>`+`<p>`（快捷键页）
      //   ⇒ 两个标签都要查，否则三跑会丢描述文案。
      existingCopy?.querySelector('small')?.textContent ??
      existingCopy?.querySelector('p')?.textContent ??
      ''
    ).trim()
    // ⚠️ 原版快捷键页的 copy 是 `<h3>` + `<p>`（`options-v2.css:1413-1415`：
    //   `.settings-v2-shortcut-row h3` / `.settings-v2-shortcut-row p`），
    //   其余页是 `strong` + `small`。
    // ⚠️ 2026-12-06（F-262）：**必须保留 `data-i18n`** —— 原 `<label>` 带
    //   `data-i18n="ui_…"`，但这里用它的 `textContent` 新建 `<strong>` 时
    //   把属性丢了 ⇒ 之后 `applyI18n()` 找不到这个节点，英文界面下行标题
    //   永远是中文（实测「默认目标语言」「界面语言」「插件外观」）。
    //   把 label / hint 上的 i18n 属性一并迁移到新节点。
    const copyI18n = (source: HTMLElement | null | undefined, node: HTMLElement): HTMLElement => {
      if (!source) return node
      for (const attr of ['data-i18n', 'data-i18n-html', 'data-i18n-title']) {
        const value = source.getAttribute(attr)
        if (value) node.setAttribute(attr, value)
      }
      return node
    }
    if (title) {
      copy.appendChild(copyI18n(label, createEl(isShortcut ? 'h3' : 'strong', '', title)))
    }
    if (desc) {
      copy.appendChild(copyI18n(hint, createEl(isShortcut ? 'p' : 'small', '', desc)))
    }
    // ⚠️ 2026-12-03：快捷键行还要带上原版 `V2t()` 的尾巴
    //   （`entry.js:116106-116128`）：说明 + 「此快捷键必须在」+
    //   `button.settings-v2-shortcut-browser-link`（文案「浏览器扩展快捷键」）+
    //   「页面中更改。」。这段被当纯文本塞进 `<small>` 会丢掉链接语义。
    // ⚠️ 只有 **浏览器管理** 的快捷键（原版 `e.native`，`entry.js:116169`）
    //   才显示「此快捷键必须在…页面中更改」这段；其余是录制型（recorder），
    //   只显示说明。真机实测：12 行里只有 `toggleTranslatePage`（+ 侧边栏，§3.2 排除）
    //   带这段提示，行高 43；其余 41 / 57。
    // 首跑时原始 `<button.settings-v2-shortcut-browser-link>` 还在 row 里；
    // 二跑（重组卡片）时它已在上一遍生成的结构里 —— 两种都要能命中。
    // ⚠️ 链接按钮在**原始 `.hint` 内部**（`V2t()` 把它渲染进 `<p>`），
    //   而 `.hint` 已被 `controls` 排除 ⇒ 首跑时 `row.querySelector` 命中，
    //   但 `hint` 节点随后被丢弃；二跑改从已生成的结构里找。
    // ⚠️ 首跑（`modernizeFields`）**没有传 rowClass** ⇒ `isShortcut` 为 false，
    //   但该行确实带 `.settings-v2-shortcut-browser-link`（HTML 里就是快捷键行的标记）
    //   ⇒ 用它作为「这是 native 快捷键行」的判据，与 rowClass 解耦。
    // ⚠️ 首跑会把 `.hint` 拆进 `p/small`，**按钮随之丢失** ⇒ 首跑时把
    //   「这行带 native 提示」记进 dataset，二跑（重组卡片）从 dataset 读回。
    if (hasManagedHint) modernRow.dataset.v2ManagedHint = '1'
    if (hasManagedHint && desc) {
      const para = copy.querySelector('p')
      if (para) {
        // ⚠️ 2026-12-12（F-358）：**必须摘掉 `<p>` 上的 `data-i18n`**。
        //   `applyI18n()` 对带 `data-i18n` 的节点执行
        //   `element.textContent = message` ⇒ 会把追加在后面的
        //   「此快捷键必须在 <button>页面中更改。」**整段抹掉**
        //   （真机实测：原版 `<p>` 高 22 且含 button，我方 `<p>` 只有前半句、
        //   行高 41 vs 原版 43）。
        //   原版的 `<p>` **没有** `data-i18n`（文案是拼出来的）⇒ 对齐原版：
        //   `<p>` 不带 i18n 属性，尾巴三段**各自**带自己的键，
        //   这样 `applyI18n()` 只替换各段文本、不会破坏 `<button>` 结构。
        para.removeAttribute('data-i18n')
        const leadSpan = createEl('span', '', t('ui_45108433'))
        leadSpan.setAttribute('data-i18n', 'ui_45108433')
        const tailSpan = createEl('span', '', t('ui_7a6197dd'))
        tailSpan.setAttribute('data-i18n', 'ui_7a6197dd')
        para.append(
          document.createTextNode(' '),
          leadSpan,
          (() => {
            const btn = createEl<HTMLButtonElement>(
              'button',
              // 原版按钮是 `He`（text 变体 compact）：
              // `settings-v2-action settings-v2-action--text
              //  settings-v2-action--compact settings-v2-shortcut-browser-link`
              // （真机 dump `options-modern.html#shortcuts`）。
              'settings-v2-action settings-v2-action--text settings-v2-action--compact settings-v2-shortcut-browser-link',
              t('ui_bc2d64ac'),
            )
            btn.type = 'button'
            btn.dataset.shortcutsLink = ''
            btn.setAttribute('data-i18n', 'ui_bc2d64ac')
            return btn
          })(),
          tailSpan,
        )
      }
    }
    modernRow.appendChild(copy)
  }
  if (liveHint) modernRow.appendChild(liveHint)
  for (const control of controls) {
    // ⚠️ 2026-11-29（F-105）：原版 options-v2 **整页零原生 `<select>`**
    //   （实测 `querySelectorAll('select').length === 0`），
    //   全部用 `button.settings-v2-select-trigger`（compact 形态：96×32、
    //   透明底、圆角 6、无描边）。
    //   ⇒ 这里把**可见的**原生 `<select>` 换成自绘触发器，
    //   原生 `<select>` 保留为**隐藏同步载体**（`options.js` 按 id 读它 ⇒
    //   所有绑定与读写全部不变，零行为风险）。
    //
    // ⚠️ 原版**没有** `.field` 包装层（原版 CSS 里 `settings-v2-field` 零命中），
    //   控件是 `.settings-v2-general-row` 的**直接子节点**
    //   （`options_v2/entry.js:41228-41260`）⇒ 我们把 legacy 的
    //   `div.field` 拆开，把里面的控件直接放进行。
    const inner = control.classList.contains('field') ? [...control.children] : [control]
    // ⚠️ 2026-12-06（F-258）：非 `webpage-row` 的行用 `<div>` 而非 `<label>`
    //   （见上方 `isWebpageRow` 的注释：用 label 会多 2px 行高），
    //   这会**切断 input 与文案的 a11y 关联**（`input.labels.length === 0`）。
    //   `label[for]` 在重组后也不存在 ⇒ 屏幕阅读器读不到该控件的名字。
    //   ⇒ 给控件补 `aria-label`（取 copy 的标题文字），不改变 DOM 结构与行高。
    const controlLabel = modernRow.querySelector('strong, h3')?.textContent?.trim() ?? ''
    for (const node of inner) {
      if (controlLabel && node instanceof HTMLElement) {
        if (!node.getAttribute('aria-label') && !node.getAttribute('title')) {
          node.setAttribute('aria-label', controlLabel)
        }
      }
      const select = node.tagName === 'SELECT' ? (node as HTMLSelectElement) : null
      // ⚠️ 2026-12-15：**翻译服务下拉**（`#mh-service` / `#sel-service` /
      //   场景页动态 `#scene-service-*`）不在这里包装 —— 它要有 **popup 风格**
      //   （服务图标 + 免费/大模型分组），统一由 `enhanceServiceSelect()` 负责
      //   （`options/index.ts` 在选项填充完成后调用）。
      //   否则会**包两层**：本函数先建一个 `.settings-v2-select`，
      //   `enhanceServiceSelect()` 又把自绘下拉插进它的根节点里
      //   （真机探针实测划词页 `roots:2`、外层 212 + 内层 116）。
      if (select && isServiceSelect(select)) {
        modernRow.appendChild(select)
        continue
      }
      if (select && !select.hidden) {
        // ⚠️ 2026-12-12（F-358）：`mh-trigger-shortcut`（快捷键页「按住按键翻译」
        //   的按键下拉）**不能在这里包装** ——
        //   原版该下拉的选项由 `tn` 组件渲染，选项内容来自
        //   `config.generalRule.mouseHoverHoldKey`（`options_v2/entry.js:116414`），
        //   而选项**要等设置加载完才填得上**（`fillMouseHoverSettings`）。
        //   此处包装会把**空 options** 快照进组件 ⇒ 下拉里一个选项都没有。
        //   ⇒ 这里跳过，由 `options/index.ts` 的 `fillMouseHoverSettings`
        //   在填完选项之后再包装（并按原版用 `mouseHoverHoldKey` 原值，
        //   不是 `k8e()` 的 displayedKey）。
        if (select.id !== 'mh-trigger-shortcut') {
          modernRow.appendChild(createSelectReplacement(select))
        } else {
          // ⚠️ 2026-12-12（F-358）：跳过的也要**搬进新行** ——
          //   否则它留在旧 row 里，`row.remove()`（本函数末尾）会把它一起删掉
          //   （真机实测：`#mh-trigger-shortcut` 从 DOM 消失，
          //   「按住按键翻译」行只剩 copy、没有下拉）。
          //   这里保持它**可见且未包装**，
          //   等 `options/index.ts` 的 `fillMouseHoverSettings` 填完选项后再包装。
          modernRow.appendChild(select)
        }
        continue
      }
      // ⚠️ F-107：数字 input 要裹进 `div.settings-v2-number-stepper`
      //   （原版 `.settings-v2-webpage-row .settings-v2-number-stepper`，
      //   `options-v2-webpage.css:13`：`display:block; width:96px`）。
      if (isNumberRow && node.tagName === 'INPUT' && (node as HTMLInputElement).type === 'number') {
        modernRow.appendChild(createNumberStepper(node as HTMLInputElement, label))
        continue
      }
      // ⚠️ F-149：快捷键行的右侧控件按原版 `q2t()`（`entry.js:116160-116188`）
      //   分两种：
      //     `e.native ? c("code",{class:"settings-v2-shortcut-native-value"}, 按键名||"—")
      //              : c(ld /* 录制框 */)`
      //   原生（浏览器管理）的快捷键**不可录制** ⇒ 显示只读 `code`（`⌥+A`/`—`），
      //   不是空白 input。我方此前把 legacy `<input readonly>` 原样摆出 ⇒
      //   右侧是空白框（值在 `value` 里但无样式/无按键名映射）。
      if (isShortcut && node.tagName === 'INPUT' && (node as HTMLInputElement).type === 'text') {
        const input = node as HTMLInputElement
        if (hasManagedHint) {
          // `settings-v2-shortcut-native-value`：140x40、居中、#999、1px 描边。
          const code = createEl('code', 'settings-v2-shortcut-native-value')
          // ⚠️ v0.0.155：`fillShortcuts()`（`options.js`）可能晚于本次 DOM 重建，
          //   也可能早于它（节点被替换）⇒ 直接读 `chrome.runtime.getManifest()`
          //   的出厂命令值作兜底，否则会渲染成 `—`（实测本应 `⌥+A`）。
          const manifestCommand = SHORTCUT_COMMAND_IDS[input.id]
          let value = input.value.trim()
          if (!value && manifestCommand) {
            try {
              const cmds = chrome.runtime.getManifest().commands ?? {}
              const raw = (cmds as Record<string, { suggested_key?: { default?: string } }>)[
                manifestCommand
              ]?.suggested_key?.default
              if (raw) value = formatShortcut(raw)
            } catch {
              // 非扩展上下文（单测桩）⇒ 保持空
            }
          }
          code.textContent = value || '—'
          modernRow.appendChild(code)
        } else {
          // 录制框：原版 `ld()`（`options_v2/entry.js:41540-41610`）——
          // `div.shortcut-recorder` > `input.shortcut-recorder__input`（只读、点击录制）
          // + `button.shortcut-recorder__clear`（清空，14×14 圆形叉）。
          modernRow.appendChild(createShortcutRecorderElement(input))
        }
        continue
      }
      modernRow.appendChild(node)
    }
  }
  row.remove()
  return modernRow
}

/**
 * 快捷键录制器（`div.shortcut-recorder` > input.shortcut-recorder__input +
 * clear 按钮）。静态快捷键行与「指定翻译服务」动态行共用同一形态。
 */
export function createShortcutRecorderElement(input: HTMLInputElement): HTMLElement {
  input.classList.add('shortcut-recorder__input')
  input.setAttribute('placeholder', t('ui_cfbadd30'))
  input.setAttribute('data-i18n-placeholder', 'ui_cfbadd30')
  input.setAttribute('aria-label', t('ui_d34afeeb'))
  input.setAttribute('data-i18n-aria-label', 'ui_d34afeeb')
  const recorder = createEl('div', 'shortcut-recorder')
  recorder.appendChild(input)
  recorder.appendChild(createShortcutClearButton(input))
  return recorder
}

/**
 * 快捷键录制器的清空按钮（原版 `gh()` + `ld()`，`options_v2.js`）：
 * `button.shortcut-recorder__clear`（title / aria-label =「删除」）内嵌
 * 14×14 圆形叉图标（`fill:#CCCCCC`）。实际点击行为由 `options/index.ts`
 * 的事件委托处理（节点可能被外壳多次移动）。
 */
function createShortcutClearButton(input: HTMLInputElement): HTMLButtonElement {
  const clear = createEl<HTMLButtonElement>('button', 'shortcut-recorder__clear')
  clear.type = 'button'
  clear.setAttribute('title', t('ui_3755f56f'))
  clear.setAttribute('data-i18n-title', 'ui_3755f56f')
  clear.setAttribute('aria-label', t('ui_3755f56f'))
  clear.setAttribute('data-i18n-aria-label', 'ui_3755f56f')
  clear.disabled = !input.value.trim()
  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('xmlns', SVG_NS)
  svg.setAttribute('width', '14')
  svg.setAttribute('height', '14')
  svg.setAttribute('viewBox', '0 0 14 14')
  svg.setAttribute('fill', 'none')
  const path = document.createElementNS(SVG_NS, 'path')
  path.setAttribute(
    'd',
    'M7 14C5.14348 14 3.36301 13.2625 2.05025 11.9497C0.737498 10.637 0 8.85652 0 7C0 5.14348 0.737498 3.36301 2.05025 2.05025C3.36301 0.737498 5.14348 0 7 0C8.85652 0 10.637 0.737498 11.9497 2.05025C13.2625 3.36301 14 5.14348 14 7C14 8.85652 13.2625 10.637 11.9497 11.9497C10.637 13.2625 8.85652 14 7 14ZM4.183 5.064L6.118 7L4.183 8.936C4.12409 8.99361 4.07719 9.06234 4.04502 9.1382C4.01285 9.21406 3.99605 9.29554 3.99559 9.37794C3.99513 9.46034 4.01101 9.54201 4.04234 9.61823C4.07366 9.69444 4.11978 9.76369 4.17805 9.82195C4.23631 9.88022 4.30556 9.92634 4.38177 9.95766C4.45799 9.98898 4.53966 10.0049 4.62206 10.0044C4.70446 10.004 4.78594 9.98715 4.8618 9.95498C4.93766 9.92281 5.00639 9.87591 5.064 9.817L7 7.882L8.936 9.817C9.05327 9.93168 9.21104 9.99548 9.37506 9.99457C9.53908 9.99365 9.69612 9.92809 9.8121 9.8121C9.92809 9.69612 9.99365 9.53908 9.99457 9.37506C9.99548 9.21104 9.93168 9.05327 9.817 8.936L7.882 7L9.817 5.064C9.87591 5.00639 9.92281 4.93766 9.95498 4.8618C9.98715 4.78594 10.004 4.70446 10.0044 4.62206C10.0049 4.53966 9.98898 4.45799 9.95766 4.38177C9.92634 4.30556 9.88022 4.23631 9.82195 4.17805C9.76369 4.11978 9.69444 4.07366 9.61823 4.04234C9.54201 4.01101 9.46034 3.99513 9.37794 3.99559C9.29554 3.99605 9.21406 4.01285 9.1382 4.04502C9.06234 4.07719 8.99361 4.12409 8.936 4.183L7 6.118L5.064 4.183C4.94673 4.06832 4.78896 4.00452 4.62494 4.00543C4.46092 4.00635 4.30388 4.07191 4.1879 4.1879C4.07191 4.30388 4.00635 4.46092 4.00543 4.62494C4.00452 4.78896 4.06832 4.94673 4.183 5.064Z',
  )
  path.setAttribute('fill', '#CCCCCC')
  svg.appendChild(path)
  clear.appendChild(svg)
  return clear
}

/**
 * 把数字 `<input>` 包进原版的 `div.settings-v2-number-stepper`。
 *
 * 原版证据（`recovery-v1.35.4-unpack/`）：
 * - 组件：`DK()` `options_v2/entry.js:134299-134360`
 *   ```js
 *   c("div", {
 *     class: "settings-v2-number-stepper",
 *     role: "group",
 *     "aria-label": e.label,
 *     children: c("input", { ref: n, type: "number", min: "0", step: "1", … })
 *   })
 *   ```
 * - CSS：`options-v2-webpage.css:13-14`
 *   ```css
 *   .settings-v2-webpage-row .settings-v2-number-stepper {
 *     display: block; width: var(--settings-number-input-width); …
 *   }
 *   .settings-v2-webpage-row .settings-v2-number-stepper > input[type="number"] {
 *     height: 40px; padding: 8px 12px; text-align: left;
 *   }
 *   ```
 *   `--settings-number-input-width: 96px`（`options-v2.css:201`）
 * - 真机实测：96×40、描边 1px、圆角 8、`text-align:left`、**只有一个 input**。
 *
 * ⚠️ 原版的 `DK()` 还负责**数值校验**（`hLe()`：`/^(0|[1-9]\d*)$/` 且
 *   `Number.isSafeInteger`），出错时显示 `em[role=alert]` =「请输入 0 到安全整数
 *   上限之间的整数。」⇒ 我们保留原生 `<input type=number min=0 step=1>`，
 *   浏览器自带同样的整数/下限约束（原生 input 不允许输入非数字）。
 */
function createNumberStepper(input: HTMLInputElement, label: HTMLElement | null): HTMLElement {
  const stepper = createEl('div', 'settings-v2-number-stepper')
  stepper.setAttribute('role', 'group')
  const text = label?.textContent?.trim() ?? input.id
  stepper.setAttribute('aria-label', text)
  // 原版 `DK()` 的 input 也有同名 `aria-label`（`options_v2/entry.js:134337`）
  input.setAttribute('aria-label', text)
  stepper.appendChild(input)
  return stepper
}

/**
 * 是否是**翻译服务**下拉（由 `enhanceServiceSelect()` 统一包装成 popup 风格）。
 *
 * - `#mh-service`（悬停翻译）、`#sel-service`（划词翻译）—— HTML 里的静态行；
 * - `#scene-service-<target>`（翻译服务页的场景分配）—— 运行时动态生成。
 */
export function isServiceSelect(select: HTMLSelectElement): boolean {
  return (
    select.id === 'mh-service' ||
    select.id === 'sel-service' ||
    select.id.startsWith('scene-service-')
  )
}

/**
 * 把一个可见的原生 `<select>` 换成原版的自绘触发器。
 *
 * 原生 `<select>` 被 **隐藏但保留在 DOM 里**（`hidden` + 移出行内流），
 * 仍是唯一的**值载体** ⇒ `options.js` 里所有 `getElementById(...).value`
 * 的读写、`change` 监听全部照旧。
 */
export function createSelectReplacement(select: HTMLSelectElement): HTMLElement {
  const items = [...select.options].map((option) => ({
    value: option.value,
    label: option.textContent?.trim() || option.dataset.imtOptionLabel || option.value,
    disabled: option.disabled,
  }))
  // ⚠️ 原版 `tn()` 的 variant：行内控件传 `variant: "compact"`，
  //   「译文显示样式」的主题下拉（`kLe()` 里的 `tn`）**不传** ⇒ 非 compact
  //   （描边 + 40px 高）。用 `data-settings-select-variant` 区分。
  const variant = select.dataset.settingsSelectVariant === 'default' ? 'default' : 'compact'
  const handle = createSettingsSelect(
    {
      variant,
      items,
      value: select.value,
      ariaLabel: select.getAttribute('aria-label') || select.id || undefined,
      searchable: select.dataset.settingsSelectSearchable === 'true',
      searchPlaceholder: select.dataset.settingsSelectSearchPlaceholder || undefined,
      onChange: () => {
        // 同步载体已由组件回写；补发 `change` 让既有监听器生效。
        select.dispatchEvent(new Event('change', { bubbles: true }))
      },
    },
    select,
  )
  // 原生 `<select>` 变成隐藏载体（仍在 DOM 里，id 不变）。
  // ⚠️ **必须把它从 legacy row 里移出来** —— 否则调用方随后执行
  //   `row.remove()` 会把载体一起删掉（id 还在但元素没了 ⇒
  //   `options.js` 的 `getElementById('s-service')` 返回 null）。
  select.hidden = true
  select.setAttribute('aria-hidden', 'true')
  select.style.display = 'none'
  select.dataset.settingsSelectCarrier = '1'
  handle.element.appendChild(select)
  // 隐藏载体的 `<option>` 文本会进入父节点 `textContent`（原版没有原生 select）
  // ⇒ items 已快照后清空文本；动态文案改由 `__imtSettingsSelectHandle.setItems()` 更新。
  // ⚠️ 同时摘掉 `data-i18n`：后续 `applyI18n()` 会遍历 `[data-i18n]` 把 option 文案写回来。
  for (const option of Array.from(select.options)) {
    option.textContent = ''
    option.removeAttribute('data-i18n')
  }
  return handle.element
}

/**
 * 建原版的**卡片单选**（原版 `IK()`，`options_v2/entry.js:134274-134299`）：
 * `label.settings-v2-webpage-choice` > `input[type=radio]` + `span`(strong + small)。
 *
 * @param name radio 组名（原版：`translation-mode` / `translation-area`）
 * @param options 选项
 * @param checked 当前值
 */
export function createChoiceGroup(
  name: string,
  options: readonly ChoiceOption[],
  checked: string,
): HTMLElement {
  const grid = createEl('div', 'settings-v2-webpage-choice-grid')
  for (const option of options) {
    const label = createEl('label', 'settings-v2-webpage-choice')
    if (option.value === checked) label.classList.add('is-selected')
    const input = document.createElement('input')
    input.type = 'radio'
    input.name = name
    input.value = option.value
    input.checked = option.value === checked
    label.appendChild(input)
    const copy = createEl('span')
    copy.appendChild(createEl('strong', '', option.title))
    copy.appendChild(createEl('small', '', option.description))
    label.appendChild(copy)
    grid.appendChild(label)
  }
  return grid
}

/**
 * 原版的**卡片单选 → 原生控件**桥接。
 *
 * 原版用自绘的 `tn`（抽屉式下拉）与 `IK`（卡片单选）；我们用原生
 * `<select>` / `<input type=radio>`（SPEC 未要求复刻自绘控件的像素级形态，
 * 且 D-028 已登记「可搜索的自定义下拉」为未对齐项）。
 *
 * ⚠️ 卡片单选的 radio 与 legacy `<select>` 是**同一份配置的两个入口**
 * ⇒ 这里让 radio 选中时同步 select、select 变化时同步 radio。
 */
export function bindChoiceGroup(
  grid: HTMLElement,
  select: HTMLSelectElement | null,
  onChange: (value: string) => void,
): void {
  const radios = [...grid.querySelectorAll('input[type="radio"]')] as HTMLInputElement[]
  for (const radio of radios) {
    radio.addEventListener('change', () => {
      if (!radio.checked) return
      for (const other of radios) {
        if (other !== radio) other.closest('label')?.classList.remove('is-selected')
      }
      radio.closest('label')?.classList.add('is-selected')
      if (select && select.value !== radio.value) select.value = radio.value
      onChange(radio.value)
    })
  }
  if (select) {
    select.addEventListener('change', () => {
      for (const radio of radios) {
        const hit = radio.value === select.value
        radio.checked = hit
        radio.closest('label')?.classList.toggle('is-selected', hit)
      }
    })
  }
}

/**
 * 建原版 section 的 `<h2>` 标题。
 *
 * 证据：原版每个 section 都以 `c("h2", { children: t_1("settingsV2.webpage.*") })`
 * 开头（`options_v2/entry.js:134478` / `:134598` / `:134654` / `:134738` /
 * `:134811` / `:134880` / `:134914`）。
 */
export function createSectionTitle(text: string): HTMLElement {
  return createEl('h2', 'settings-v2-section-title', text)
}

/**
 * 分区标题 + 说明（原版「高级选项」等的真实形态）。
 *
 * 证据：真机实测原版「高级选项」的直接子节点是
 * `header.settings-v2-webpage-section-heading`（732×49）里包 `h2`(27) + `p`(18)；
 * 而**没有** description 的分区（阅读方式 / 段落与加载 …）是裸 `h2`。
 * CSS：`options-v2-webpage.css` 的 `.settings-v2-webpage-section-heading { margin-bottom:12px }`
 * ⇒ 49 + 12 = 61 的间隙，与裸 h2 的 27 + 12 = 39 不同。
 *
 * ⚠️ 此前把 h2 与 p 平铺成两个独立子节点 ⇒ 高度算法不同，
 * 且 `:scope > header h2` 这类选择器取不到标题。
 */
export function createSectionHeading(title: string, description?: string): HTMLElement {
  const h2 = createSectionTitle(title)
  if (!description) return h2
  const header = createEl('header', 'settings-v2-webpage-section-heading')
  header.appendChild(h2)
  header.appendChild(createEl('p', 'settings-v2-section-description', description))
  return header
}

/**
 * 原版的「维护操作」按钮组（清除缓存 / 重置设置）。
 *
 * 证据：`settings-v2-general-maintenance`（`options_v2/entry.js:41202-41222`）。
 *
 * ⚠️ 2026-11-29（F-105）逐字对齐原版 v1.35.4：
 * ```js
 * c("header", {
 *   class: "settings-v2-general-heading",
 *   children: [
 *     c("h2", { children: t_1("settingsV2.general.preferences") }),
 *     c("div", {
 *       class: "settings-v2-general-maintenance",
 *       children: [
 *         c(He, { variant: "text", actionSize: "compact", …, children: [c(Nle, {}), t_1("settingsV2.about.cleanCache")] }),
 *         c(He, { variant: "text", actionSize: "compact", …, children: [c(Ole, {}), t_1("settingsV2.importExport.resetAction")] })
 *       ]
 *     })
 *   ]
 * })
 * ```
 * ⇒ ① 按钮组在 **`header.settings-v2-general-heading` 里**（与 h2 同一行、
 *   右对齐），**不在卡片内**；② 按钮是 `variant: "text"`（透明底 + 下划线）
 *   + `actionSize: "compact"`；③ 按钮内含 **16px 图标** + 文字。
 *   我们此前：放在卡片内、用 `settings-v2-action--neutral`（实底描边）、无图标。
 */
export function createMaintenanceBar(onClearCache: () => void, onReset: () => void): HTMLElement {
  const bar = createEl('div', 'settings-v2-general-maintenance')
  const clear = createEl<HTMLButtonElement>(
    'button',
    'settings-v2-action settings-v2-action--text settings-v2-action--compact',
  )
  clear.type = 'button'
  // ⚠️ F-148：原版按钮是 `svg`(20×20) + 文字（共 72×22，gap 6）。
  //   此前文案写成「清理缓存」（应为「清除缓存」），
  //   且图标尺寸/结构与原版不同 ⇒ 宽度偏差。
  clear.appendChild(createMaintenanceIcon('settings-v2-action-icon--clear'))
  clear.appendChild(createEl('span', '', '清除缓存'))
  clear.addEventListener('click', onClearCache)
  bar.appendChild(clear)
  const reset = createEl<HTMLButtonElement>(
    'button',
    'settings-v2-action settings-v2-action--text settings-v2-action--compact',
  )
  reset.type = 'button'
  reset.appendChild(createMaintenanceIcon('settings-v2-action-icon--reset'))
  reset.appendChild(createEl('span', '', '重置设置'))
  reset.addEventListener('click', onReset)
  bar.appendChild(reset)
  return bar
}

/**
 * 维护按钮的 16px 图标（原版 `Nle()` 清理缓存 / `Ole()` 重置设置）。
 *
 * 原版 CSS：`options-v2.css` 的
 * `.settings-v2-general-maintenance .settings-v2-action svg { width:16px; height:16px }`
 * 与 `.settings-v2-general-maintenance .settings-v2-action svg path { fill: currentColor }`
 * ⇒ 纯色 path，跟随文字色。
 */
function createMaintenanceIcon(variant: string): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 20 20')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('focusable', 'false')
  svg.setAttribute('class', variant)
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  path.setAttribute('fill', 'currentColor')
  if (variant === 'settings-v2-action-icon--clear') {
    // 垃圾桶
    path.setAttribute(
      'd',
      'M6 1.5h4a.5.5 0 0 1 .5.5v.5h3a.5.5 0 0 1 0 1H2.5a.5.5 0 0 1 0-1h3v-.5a.5.5 0 0 1 .5-.5Zm-2.5 4h9l-.6 8.1a1 1 0 0 1-1 .9H5.1a1 1 0 0 1-1-.9L3.5 5.5Zm2 1.5.3 6h1.4l-.3-6H5Zm3 0-.3 6h1.4l.3-6H8Z',
    )
  } else {
    // 循环箭头（重置）
    path.setAttribute(
      'd',
      'M8 2.5a5.5 5.5 0 0 1 5.24 3.75l1.2-.63A7 7 0 0 0 8 1a7 7 0 0 0-6.44 4.25L.35 4.62V9.4h4.78l-1.3-.68A5.5 5.5 0 0 1 8 2.5Zm0 11a5.5 5.5 0 0 1-5.24-3.75l-1.2.63A7 7 0 0 0 8 15a7 7 0 0 0 6.44-4.25l1.21-.37V4.6h-4.78l1.3.68A5.5 5.5 0 0 1 8 13.5Z',
    )
  }
  svg.appendChild(path)
  return svg
}

/**
 * 重建「基本设置」分区：把 legacy 的行按 `data-v2-card` 重新组装成原版的
 * section 卡片。
 *
 * ⚠️ **原地改造**已有的 `general` section（不新建）⇒
 *   - `card-head` 里已绑定的按钮（`cache-clear`）**节点不变** ⇒ 事件不丢；
 *   - `options.js` 通过 `document.getElementById(...)` 拿到的控件节点
 *     **只被移动**、id 不变 ⇒ 所有绑定继续有效。
 *
 * @param section 已 modernize 过的 `general` section。
 * @param advanced 已 modernize 过的 `advanced` section（其行被搬进本分区）。
 * @param options 卡片单选需要的当前值与联动回调。
 */
/**
 * 按 `data-v2-card` 标记把 legacy 分区**重组**成若干张卡片。
 *
 * 通用机制（v0.0.87 · F-095 / F-098）：
 * legacy 的一个 section 里可能混着**多组**内容（例：快捷键分区的
 * 「通用操作」/「网页与字幕」/「悬停翻译」三组，每组有自己的小标题）。
 * `modernizeFields` 会把所有 `.row` 搬进**同一个**卡片 ⇒ 组标题与行**分离**、
 * 顺序错乱（症状：dump 里同一个快捷键出现两次）。
 *
 * ⇒ 本函数按标记把行**分组**，每组一张卡片，组标题进卡片。
 *
 * @param section 已 modernize 过的 legacy section（原地改造）。
 * @param specs 卡片顺序与标题。
 */
export function rebuildCardsByMarker(
  section: HTMLElement,
  specs: readonly { key: string; title: string; description?: string }[],
): void {
  const body = section.querySelector<HTMLElement>('.card-body')
  if (!body) return
  // 收集所有带标记的行（跳过 legacy 卡片容器本身，收集它里面的 modern 行）。
  const byCard = new Map<string, HTMLElement[]>()
  for (const container of [...body.querySelectorAll<HTMLElement>('.settings-v2-general-card')]) {
    for (const row of [...container.querySelectorAll<HTMLElement>('[data-v2-card]')]) {
      const key = row.dataset.v2Card!
      const list = byCard.get(key) ?? []
      list.push(row)
      byCard.set(key, list)
    }
  }
  for (const row of [...body.querySelectorAll<HTMLElement>('[data-v2-card]')]) {
    if (row.closest('.settings-v2-general-card')) continue
    const key = row.dataset.v2Card!
    const list = byCard.get(key) ?? []
    list.push(row)
    byCard.set(key, list)
  }

  const column = createEl('div', 'settings-v2-content-column-inner')
  for (const spec of specs) {
    // ⚠️ 2026-12-02（用户要求「按原版 section 组织」）：原版快捷键页的每组是
    // `section.settings-v2-section[data-settings-target]`
    // （`options_v2/entry.js:116417/116438/116496`），标题由 `YC()` 渲染成
    // `header.settings-v2-shortcut-section-heading > div > h2 + p`（`:116083-116096`）。
    // ⚠️ 卡的类名必须按**分区性质**给：原版「基本设置」这 7 张是
    // `section.settings-v2-section`（无附加修饰类，`entry.js:134470` 起，
    // 只有 `settings-v2-section` + `data-settings-target`）。
    // `settings-v2-shortcut-section` 是**快捷键页**专用的（`YC()` 的 header 配套），
    // 此前被通用地套到所有重建卡上 ⇒ 类名与原版不符。
    const card = createEl('section', 'settings-v2-section')
    // ⚠️ 原版把 `data-settings-target` 标在**两种**节点上（`options_v2.js` 统计）：
    //   - **section 级**（42 个）：`c("section",{class:"settings-v2-section",
    //     "data-settings-target":"advanced.translation-style",tabIndex:-1})`
    //     —— 整块设置（阅读方式 / 译文样式 / 段落与加载 / 翻译范围 / 连续翻译 /
    //     规则与例外 / 高级选项 …）。
    //   - **行级**（26 个）：`settings-v2-general-row` / `label` / `div` 上的单行
    //     （`general.target-language` / `advanced.source-translation-order` …）。
    // `En()` 用 `querySelector('[data-settings-target="<id>"]')` 取**第一个**，
    // 所以同一个 id 只能出现一次：section 级的 id 与行级 id **不重叠**（已校对），
    // 标在各自的节点上即与原版一致，不会产生重复结果。
    // （F-123 早先「卡片一律不标」的结论作废：原版 42 个 section 级属性就在卡片上。）
    // `spec.key` 是内部标记（如 `shortcuts.pageSubtitle`），原版语义 id 用短横线
    // （`shortcuts.page-subtitle`，见 `l3` 注册表）⇒ 转换后再标。
    card.dataset.settingsTarget = ORIGINAL_TARGET_ALIAS[spec.key] ?? spec.key
    card.tabIndex = -1
    const header = createEl('header', 'settings-v2-shortcut-section-heading')
    const headerCopy = createEl('div')
    headerCopy.appendChild(createEl('h2', '', spec.title))
    if (spec.description) headerCopy.appendChild(createEl('p', '', spec.description))
    header.appendChild(headerCopy)
    card.appendChild(header)
    // ⚠️ 原版快捷键页的卡是 `.settings-v2-shortcut-card`（`options-v2.css:1410`：
    //   `flex; column; gap:24; padding:16; border:1px; radius:16; surface`），
    //   **不是**网页区的 `.settings-v2-webpage-card` —— 后者是 gap:24 无 padding。
    const inner = createEl('div', 'settings-v2-shortcut-card')
    for (const row of byCard.get(spec.key) ?? []) {
      // ⚠️ 2026-12-03（行级复验）：快捷键页的行是
      //   `.settings-v2-shortcut-row`（`min-height:41; gap:24`，
      //   `options-v2.css:1411-1415`），文案是 `h3`(标题) + `p`(说明)
      //   而不是 `strong` + `small`。此前统一产出 `general-row`
      //   ⇒ 类名与内部标签都不对（实测原版 12 行里 11 行是 shortcut-row）。
      //
      // ⚠️ 2026-12-07（F-320）：**唯一例外**是「按住按键翻译」行 ——
      //   原版是 `div.settings-v2-shortcut-setting`（`options_v2.js` 的
      //   `shortcuts.hover` 段：`c("div",{class:"settings-v2-shortcut-setting"},
      //   children:[c("span",{class:"settings-v2-shortcut-copy"},
      //   children:[strong, small]), c(tn,{...})])`），
      //   它的文案是 `strong` + `small`（**不是** `h3` + `p`），
      //   所以不能用 `shortcut-row`（那个类的子元素样式是给 h3/p 的）。
      // ⚠️ 2026-12-12（F-358）：改用**内部标记** `data-v2-hold-setting` 判定，
      //   不再用 `data-settings-target` ——
      //   原版「按住按键翻译」行**没有** `data-settings-target`
      //   （真机 dump：该行 `div.settings-v2-shortcut-setting`，
      //   copy 是 `<span class="settings-v2-shortcut-copy">`，
      //   整行无 target 属性）⇒ 我方此前挂在 `data-settings-target`
      //   上是**多标**（会被原版语义的搜索定位 `En()` 误命中）。
      const isHoldSetting = row.dataset.v2HoldSetting === '1'
      inner.appendChild(
        modernizeRow(
          row,
          isHoldSetting ? 'settings-v2-shortcut-setting' : 'settings-v2-shortcut-row',
        ),
      )
    }
    card.appendChild(inner)
    column.appendChild(card)
  }
  // ⚠️ F-149：原版快捷键 panel 的**直接子节点**就是 5 个平级
  //   `section.settings-v2-section`（实测 732x335 / 217 / 178 / 477 / 113）。
  //   我们此前把 3 张卡塞进 `div.settings-v2-content-column-inner` ⇒ panel 下
  //   只有 1 个 732x1042 的盒子。`display:contents`（同 `groupSectionCards`
  //   的 F-147 处置）让卡直接参与 panel 布局，wrapper 不生成盒子。
  column.classList.add('settings-v2-contents')
  body.replaceChildren(column)

  // 与 `groupSectionCards` 一致：分组后不再保留分区自身的总标题
  // （原版这些路由没有「整个分区一个 h2」，首屏直接是第一张卡标题）。
  const ownTitle = section.querySelector<HTMLElement>(':scope > h2, :scope > .card-head > h2')
  const head = (ownTitle?.closest('.card-head') as HTMLElement | null) ?? null
  if (head) {
    head.hidden = true
    head.style.display = 'none'
  } else if (ownTitle) {
    ownTitle.style.display = 'none'
  }

  // ⚠️ F-149：与 `groupSectionCards`（F-147）一致 —— 原版 panel 的**直接子节点**
  //   就是各 `section.settings-v2-section`。legacy `section.card.section` 是我们
  //   为保留 `id` / `data-section` 而留下的锚点（F-143），它若仍是 `display:block`
  //   就会把 3 张卡包成一个大盒子（实测 panel 下只有 1 个 732x1042）。
  const legacy = section.closest<HTMLElement>('section.card.section') ?? section
  legacy.classList.remove('card', 'section')
  legacy.classList.add('settings-v2-contents')
  // `rebuildCardsByMarker` 的 column 是 `body`（`.card-body`）的子节点，
  // body 的 `padding:20px 22px 24px` 会削窄卡片（732 → 688）且多一层盒子。
  body.classList.add('settings-v2-contents')
}

export function buildGeneralSections(
  section: HTMLElement,
  advanced: HTMLElement | null,
  options: {
    readingMode: string
    translationArea: string
    onReadingModeChange: (value: string) => void
    onAreaChange: (value: string) => void
  },
): void {
  // 0) ⚠️ 2026-12-07（F-322）：**先把上一轮构建的节点搬回源 `section`**。
  //
  //   本函数会被调用两次（首次组装 + 语言包到位后重建）。第一次调用时
  //   `card.appendChild(selfContained)` 把「译文样式」的
  //   `div.settings-v2-webpage-style-card`（含 `#p-theme` 与预览区）等节点
  //   **搬离**了源 `section`，挂到新生成的 `.settings-v2-webpage-page` 里。
  //   第二次调用若直接收集，`section` 里已经没有这些节点 ⇒
  //   `byCard.get('style')` 为空 ⇒ 走 `else` 分支建出一张**空卡**。
  //   真机实测：`#p-theme` 从 DOM 消失、「译文样式」卡 `textLen:4`。
  //
  //   ⇒ 在任何收集之前，把旧 `.settings-v2-webpage-page` 里的内容节点
  //     （带 `data-v2-card` 的最外层 + 弹出层）搬回 `section > .card-body`，
  //     使第二遍看到与第一遍相同的源。
  /**
   * 上一轮构建留下的三个「译文样式」浮层（颜色和字号 / 字体 / 更多译文样式）。
   *
   * ⚠️ 2026-12-08（F-324）：**必须在任何收集/清空之前摘下来**。
   *
   * 第一轮构建把浮层从 style-card 里挑出、`column.appendChild(popover)` 挂到
   * `settings-v2-content-column-inner` 末尾（见下方 `stylePopovers` 段）。
   * 第二轮进来时 `section` 已被 `legacy.replaceChildren(column)` 整体顶替，
   * 浮层既不在 `.settings-v2-webpage-page` 里（旧版只从那里回收 ⇒ 漏掉），
   * 也会随旧 `column` 一起被 `replaceChildren` 丢弃 ⇒ 节点永久离开 DOM。
   * 真机症状：按钮还在、`aria-expanded=true`，但 `document.getElementById(
   * 'p-font-details')` 为 null，点三个按钮全部无反应。
   *
   * ⇒ 用 document 级查询把所有存活浮层摘出保存（**节点身份不变**，事件绑定
   *   与 options 侧 `stylePopovers` 的模块级引用都继续有效），第二轮直接复用。
   */
  const recoveredPopovers: HTMLElement[] = []
  for (const popover of [...document.querySelectorAll<HTMLElement>('.settings-v2-style-popover')]) {
    popover.remove()
    recoveredPopovers.push(popover)
  }
  /**
   * ⚠️ 2026-12-08（F-337）：`#cache-clear` 同样会在**第二轮**被丢掉。
   *
   * 第一轮末尾 `bar.prepend(cacheClear)` 把它搬进维护条；第二轮重排时
   * 新 `column` 重建、旧 `column` 被 `replaceChildren` 丢弃 ⇒ 维护条里那个
   * `#cache-clear` 随旧节点一起离开 DOM，只剩 `createMaintenanceBar()` 生成的
   * **2 个**转发按钮（它们 `click` 时查 `getElementById('cache-clear')` ⇒ 查不到
   * ⇒ 点「清除缓存 / 重置设置」**完全无反应**，且 `options.js` 顶层 `el()` 绑的
   * 监听也指向孤儿节点）。
   *
   * 真机复现：走完整 `openExtensionPage()` 时序（`#general` 就绪 → 导航 → 等
   * services 面板）后 `document.getElementById('cache-clear')` 为 `null`、
   * 维护条 `button` 数 = 2（应 3）。
   *
   * ⇒ 与浮层同一处置：**在任何清空之前**把它摘出来，第二轮重建后放回维护条。
   */
  const recoveredCacheClear = document.getElementById('cache-clear')
  recoveredCacheClear?.remove()
  {
    const body: HTMLElement = section.querySelector<HTMLElement>(':scope > .card-body') ?? section
    for (const oldPage of [
      ...document.querySelectorAll<HTMLElement>('.settings-v2-webpage-page'),
    ]) {
      for (const node of [...oldPage.querySelectorAll<HTMLElement>('[data-v2-card]')]) {
        // 只搬「最外层」标记节点（内部嵌套的随它一起走）。
        if (node.parentElement?.closest('[data-v2-card]')) continue
        body.appendChild(node)
      }
      oldPage.remove()
    }
  }

  // 1) 收集所有带 `data-v2-card` 的内容，按卡片键分组。
  //    ⚠️ `.row`（字段行）与 `.actions`（保存按钮组）都带标记，但处理方式不同：
  //    行要转成 modern 行，按钮组原样搬过去。
  const byCard = new Map<string, HTMLElement[]>()
  const extraBlocks = new Map<string, HTMLElement[]>()
  const actionBlocks = new Map<string, HTMLElement[]>()
  for (const source of advanced ? [section, advanced] : [section]) {
    for (const node of [...source.querySelectorAll<HTMLElement>('[data-v2-card]')]) {
      // ⚠️ 归键必须**同时**用在收集侧：`cardKey()` 只把 section 级 target 映射成
      //   卡片键，而行的 `data-v2-card` 是**卡片键**本身（如 `advanced.diagnostic`）。
      //   只在取卡侧映射、收集侧照抄 ⇒ 键对不上、行取不到（实测诊断行消失）。
      const rawKey = node.dataset.v2Card!
      // ⚠️ 诊断行是**本项目自有**、原版没有的（放在卡片**末尾**，
      //   不打乱原版行序）。原版「高级选项」的行序是
      //   启用右键菜单项 → 最少字符数 → 首屏字符数 → 翻译到页面底部。
      const key = rawKey === 'advanced.diagnostic' ? 'advanced.diagnostic' : rawKey
      if (node.classList.contains('actions')) {
        const list = actionBlocks.get(key) ?? []
        list.push(node)
        actionBlocks.set(key, list)
        continue
      }
      // ⚠️ **legacy 的卡片容器**（`.settings-v2-general-card`）由
      //   `modernizeFields` 建的，里面装的是**已转换的 modern 行**
      //   （它们带 `data-v2-card` 标记）⇒ 收集时若把容器当成「一行」搬进
      //   新卡片 ⇒ 卡片里出现一个**空壳容器**（页面底部两个空框）。
      //   ⇒ 容器本身跳过，改为收集它**里面的** modern 行。
      if (node.classList.contains('settings-v2-general-card')) {
        for (const inner of node.querySelectorAll<HTMLElement>('[data-v2-card]')) {
          const innerKey = inner.dataset.v2Card!
          const innerList = byCard.get(innerKey) ?? []
          innerList.push(inner)
          byCard.set(innerKey, innerList)
        }
        continue
      }
      const list = byCard.get(key) ?? []
      list.push(node)
      byCard.set(key, list)
    }
    // 未标记的块（译文样式的 3 个折叠 + 主题预览、站点规则 details）
    // 归到「样式卡」或「规则卡」。
    for (const block of [...source.querySelectorAll<HTMLElement>(':scope > .card-body > *')]) {
      if (block.hasAttribute('data-v2-card')) continue
      if (block.tagName === 'H3') continue
      // ⚠️ 排除 legacy 的卡片容器（`modernizeFields` 建的）——
      //   它的行已按 `data-v2-card` 收集过了，容器本身会被清空。
      if (block.classList.contains('settings-v2-general-card')) continue
      const key = block.id === 'lang-pattern-details' ? 'rules' : 'style'
      const list = extraBlocks.get(key) ?? []
      list.push(block)
      extraBlocks.set(key, list)
    }
  }

  // 2) 逐张卡片组装。
  const column = createEl('div', 'settings-v2-content-column-inner')
  /** 「译文样式」卡的三个弹出层（颜色和字号 / 字体 / 更多译文样式）。 */
  const stylePopovers: HTMLElement[] = []
  /**
   * 本项目自有的诊断行（`data-v2-card="advanced.diagnostic"`）。
   *
   * 原版 v1.35.4 的「高级选项」**只有 4 行**（右键菜单项 / 最少字符数 /
   * 首屏字符数 / 翻译到页面底部），没有「查询当前页面命中的规则」。
   * 该行是排查站点规则的诊断工具，保留但**必须排在末尾**，不能插进原版行序里。
   */
  const diagRows = byCard.get('advanced.diagnostic') ?? []

  // ⚠️ 2026-12-02（用户实测：「基本设置」下 7 张网页类分区宽度 688，原版 732）：
  // 原版 `#general` 是**两个 panel 并列**（`options_v2/entry.js:144232-144251`）：
  // ```js
  // c("div", { class: "settings-v2-basic-page", children: [
  //   c(vve, {…}),                    // div.settings-v2-panel.settings-v2-general-page
  //   c(ILe, { embedded: true, … }),  // div.settings-v2-panel.settings-v2-webpage-page
  // ]})
  // ```
  // 配套 CSS（`options-v2.css:1851` / `:797`）：
  //   `.settings-v2-basic-page{display:flex;flex-direction:column;gap:32px}`
  //   `.settings-v2-webpage-page-content{display:contents}`
  // ⇒ 后 7 个 section 实际**直接参与 basic-page 的 flex 布局**、与「通用偏好」平级，
  //   宽度 = 内容列宽（732），**不是**嵌在通用偏好卡内（688）。
  // 我方此前把 8 张卡都放进 legacy `section.card.section` 的 `.card-body`
  // （`padding:20px 22px 24px`）⇒ 宽度被削掉 44px，且多出一层原版没有的包装。
  const webpageCardTargets = new Set(GENERAL_CARDS.slice(1).map((spec) => spec.target))

  // ⚠️ **幂等**（F-291，2026-12-06 实测发现）：本函数会被调用**两次** ——
  //   ① 首次组装（`index.ts:730`）；② 语言包到位后重建文案
  //   （`rebuildGeneralCardsForLocale()` → `index.ts:1718`）。
  //   若不清理旧节点，每次重建都会**再插一个** `settings-v2-webpage-page`
  //   （实测 `file://` 下 `.settings-v2-panel[data-section="general"]` 出现 **3 个**，
  //   其中 `settings-v2-webpage-page` ×2，7 张卡整套重复 → 用户会看到两遍
  //   「阅读方式/译文样式/…」）。
  //   ⇒ 重建前先把上一次生成的 `webpagePage` 与 `basicPage` 拆掉（只拆空的 wrapper，
  //   行节点由 `modernizeRow` 复用，不会被销毁）。
  // ⚠️ 查找范围必须是**整个文档**（不能只看 `section.parentElement`）：
  //   第二次调用时 `section` 已被上一次创建的 `basicPage` 包住，
  //   `section.parentElement` 是 `.card-body`，里面**没有** webpage-page
  //   ⇒ 用局部查询会漏掉（实测漏掉后 panel 仍变 3 个）。
  const existingWebpage = section.closest('.settings-v2-basic-page')
    ? document.querySelector('.settings-v2-basic-page > .settings-v2-webpage-page')
    : null
  if (existingWebpage) {
    // `byCard` 每次都从 `GENERAL_CARDS` 的 `rows` 现取，旧节点整体丢弃即可。
    existingWebpage.remove()
  }

  const webpagePage = createEl('div', 'settings-v2-panel settings-v2-webpage-page')
  // 两张 panel 共同的外层：`div.settings-v2-basic-page{flex column; gap:32px}`。
  // ⚠️ 它必须**包住两个 panel**（不是塞进 general-page 内）：
  //   原版 `settings-v2-basic-page > [.settings-v2-general-page, .settings-v2-webpage-page]`。
  const generalPanel = section.closest<HTMLElement>('.settings-v2-panel') ?? section.parentElement
  // ⚠️ 2026-12-12（F-359）：新建的 panel **必须默认 hidden**。
  //   `activate()` 只在**切换路由时**按 `data-section` 显隐
  //   （`options-modern/index.ts:1249`）⇒ 一个**从未被隐藏过**的新 panel
  //   会一直 `hidden=false`。
  //   而 `.settings-v2-basic-page > .settings-v2-panel.settings-v2-webpage-page`
  //   是 `display: contents !important`（F-150）⇒ `hidden` 失效时
  //   **它的 7 张卡直接参与页面顶层布局** ⇒ 切到任何别的路由
  //   （实测「快捷键」页）都能看到「基本设置」的卡。
  //   ⚠️ 2026-12-22：**不能硬编码 hidden=true** —— `rebuildGeneralCardsForLocale()`
  //   会在 `activate()` 之后再次调用本函数新建 webpagePage；当用户正停在
  //   `#general` 时，强制 hidden=true 会把「阅读方式/译文样式/…」7 张卡整页藏掉
  //   （实测 `options.html#general`），而 `activate()` 不会再跑。
  //   ⇒ 跟随 generalPanel 的当前显隐（首次构建时二者同路由，天然一致）。
  const generalRouteActive =
    generalPanel?.hidden !== true &&
    document.querySelector('.settings-v2-nav-item.is-active[data-section-target="general"]') !==
      null
  webpagePage.hidden = !generalRouteActive
  // ⚠️ 两个 panel 共用同一个页面 id：`activate()` 按 `data-section` 显隐，
  //   原版它们同属 `#general` 路由 ⇒ 同进同退（缺这条会整页泄漏到别的页）。
  webpagePage.dataset.section = 'general'
  // 原版内层 `div.settings-v2-webpage-page-content` 是 `display:contents`
  // ⇒ 只为对齐 DOM 语义，不产生盒子。
  const webpageContent = createEl('div', 'settings-v2-webpage-page-content')
  webpagePage.appendChild(webpageContent)
  // ⚠️ 幂等（同上）：第二次调用时 `basicPage` 已存在且**已经包着** generalPanel，
  //   必须复用它 —— 否则会再套一层 `settings-v2-basic-page`，
  //   `gap:32px` 的 flex 列变成嵌套两层，间距翻倍。
  const existingBasicPage =
    generalPanel?.parentElement?.closest<HTMLElement>('.settings-v2-basic-page')
  const basicPage = existingBasicPage ?? createEl('div', 'settings-v2-basic-page')
  if (!existingBasicPage) {
    if (generalPanel?.parentElement) {
      generalPanel.parentElement.insertBefore(basicPage, generalPanel)
      basicPage.appendChild(generalPanel)
    } else {
      basicPage.appendChild(section)
    }
  }
  basicPage.appendChild(webpagePage)

  for (const spec of GENERAL_CARDS) {
    // ⚠️ 2026-12-02（用户要求「按原版 section 组织」）：原版快捷键页的每组是
    // `section.settings-v2-section[data-settings-target]`
    // （`options_v2/entry.js:116417/116438/116496`），标题由 `YC()` 渲染成
    // `header.settings-v2-shortcut-section-heading > div > h2 + p`（`:116083-116096`）。
    // ⚠️ 卡的类名必须按**分区性质**给：原版「基本设置」这 7 张是
    // `section.settings-v2-section`（无附加修饰类，`entry.js:134470` 起，
    // 只有 `settings-v2-section` + `data-settings-target`）。
    // `settings-v2-shortcut-section` 是**快捷键页**专用的（`YC()` 的 header 配套），
    // 此前被通用地套到所有重建卡上 ⇒ 类名与原版不符。
    // ⚠️ 「通用偏好」那张是 `section.settings-v2-section.settings-v2-general-section`
    //（`options_v2/entry.js:41191-41192`；CSS `options-v2.css:1295` 归零边距/边框）。
    const card = createEl(
      'section',
      spec.target === 'general.preference'
        ? 'settings-v2-section settings-v2-general-section'
        : 'settings-v2-section',
    )
    // ⚠️ 同上：原版的 section 级 `data-settings-target` 就标在这张卡上。
    //   「通用偏好」在原版不是带 target 的 section（它的三个 target 都在行上：
    //   `general.target-language` / `general.interface-language` / `general.appearance`），
    //   所以 `general.preference` 这个内部 key **不能**当 target 用（会多出假条目）。
    if (spec.target !== 'general.preference') {
      card.dataset.settingsTarget = spec.target
      card.tabIndex = -1
    }
    // ⚠️ 2026-11-29（F-105）：「通用偏好」卡的标题要放进
    //   `header.settings-v2-general-heading`（与维护按钮同行），
    //   所以这一张**不在这里**单独加标题（否则会出现两个 h2）。
    const isPreference = spec.target === 'general.preference'
    if (!isPreference) {
      card.appendChild(
        createSectionHeading(
          t(spec.titleKey),
          spec.descriptionKey ? t(spec.descriptionKey) : spec.description,
        ),
      )
    }

    const rows = byCard.get(cardKey(spec.target)) ?? []
    const extras = extraBlocks.get(cardKey(spec.target)) ?? []

    if (isPreference) {
      // 原版「通用偏好」卡 = 目标语言 / 界面语言 / 插件外观 + 维护按钮
      // （原版把「清除缓存 / 重置设置」放在 **`header.settings-v2-general-heading`
      //  里**（与 h2 同行右对齐），`options_v2/entry.js:41202-41222`）。
      // ⚠️ 2026-11-29（F-105）：此前我们把维护按钮组放在**卡片内**
      //   （靠 CSS `order:-1` 假装推到右上角）⇒ 位置与原版不符，现改为
      //   真正的 `header.settings-v2-general-heading` 容器。
      const heading = createEl('header', 'settings-v2-general-heading')
      heading.appendChild(createSectionTitle(t(spec.titleKey)))
      heading.appendChild(
        createMaintenanceBar(
          () => document.getElementById('cache-clear')?.click(),
          () => document.getElementById('ie-reset')?.click(),
        ),
      )
      card.appendChild(heading)
      const inner = createEl('div', 'settings-v2-general-card')
      for (const row of rows) inner.appendChild(modernizeRow(row))
      card.appendChild(inner)
    } else if (spec.target === 'advanced.reading-mode') {
      // 原版「阅读方式」卡 = 卡片单选（双语对照 / 仅译文）+ 3 行子项。
      const inner = createEl('div', 'settings-v2-webpage-card')
      const grid = createChoiceGroup('translation-mode', READING_CHOICES, options.readingMode)
      const select = document.getElementById('s-mode') as HTMLSelectElement | null
      bindChoiceGroup(grid, select, options.onReadingModeChange)
      inner.appendChild(grid)
      const details = createEl('fieldset', 'settings-v2-webpage-reading-details')
      // 原版 `ILe()`：`A = g || i || p.translationMode !== "dual"`，
      // `c("fieldset", { class:"settings-v2-webpage-reading-details", disabled: A })`
      // ⇒ **构建时就要按当前模式设 disabled**。此前只在 `syncReadingModeDisabled()`
      //   里改，而 `buildGeneralSections()` 每次都**新建**这个 fieldset（旧节点被
      //   替换），新建出来的是 `disabled=false` ⇒ 仅译文下整组不变暗（F-341）。
      //   真机取证：点「仅译文」后 fieldset 的 `disabled` 属性确实被置 true，
      //   但随即整个节点被替换，最终 DOM 里是未禁用的新节点（`__mark` 丢失）。
      details.toggleAttribute('disabled', options.readingMode !== 'dual')
      for (const row of rows) details.appendChild(modernizeRow(row, 'settings-v2-webpage-row'))
      inner.appendChild(details)
      card.appendChild(inner)
    } else if (spec.target === 'advanced.translation-area') {
      // 原版「翻译范围」卡 = 卡片单选（主要内容 / 网页全部区域）+ 子项。
      const inner = createEl('div', 'settings-v2-webpage-card')
      const area = createEl('div', 'settings-v2-webpage-area-options')
      const heading = createEl('div', 'settings-v2-webpage-area-heading')
      // ⚠️ 原版 heading 里是 `<span>` 包住 strong+small（`entry.js:134748-134758`），
      //   heading 本身只做 `flex column; gap:2px`，实测 41 高（strong 21 + small 18）。
      const copy = createEl('span')
      copy.appendChild(createEl('strong', '', '网页翻译范围'))
      copy.appendChild(
        createEl('small', '', '选择需要翻译的网页内容。默认只处理主要阅读区域与侧边栏。'),
      )
      heading.appendChild(copy)
      area.appendChild(heading)
      const grid = createChoiceGroup('translation-area', AREA_CHOICES, options.translationArea)
      const select = document.getElementById('s-area') as HTMLSelectElement | null
      bindChoiceGroup(grid, select, options.onAreaChange)
      area.appendChild(grid)
      inner.appendChild(area)
      // ⚠️ 2026-12-03（F-146）：原版「翻译范围」卡的后续行（翻译网页标题 /
      //   检测页面语言…）是 `div.settings-v2-webpage-card` 的**直接子节点**，
      //   与 `area-options` 平级（实测：card 390 → area-options 128 + gap 24 +
      //   row 41 + gap 24 + row 41，共 292 + padding 32）。
      //   我方把它们塞进 `fieldset.settings-v2-webpage-reading-details`
      //   （那是「阅读方式」专用的容器）⇒ 卡高 429 而非 331。
      for (const row of rows) inner.appendChild(modernizeRow(row, 'settings-v2-webpage-row'))
      card.appendChild(inner)
    } else if (spec.target === 'advanced.rules') {
      // 原版「规则与例外」卡 = **摘要卡 + 「管理规则」链接**
      // （`options_v2/entry.js:134877-134908`）：
      //   strong「用户规则」+ small「为特定网站配置选择器与排除规则」
      //   + `<a class="settings-v2-primary-link" href="#translation-rules?target=translation-rules.webpage">管理规则</a>`
      //
      // ⚠️ 2026-11-28（F-101）：v0.0.88 起我们**已有独立的「翻译规则」页**
      // （`#rules` 分区）⇒ 链接直接指向它，与原版一致。
      // 此前这里做的是「展开/收起 5 个规则块」（legacy 形态，且与规则页重复）⇒ 已移除。
      const inner = createEl('div', 'settings-v2-webpage-card settings-v2-rule-summary')
      const copy = createEl('span', 'settings-v2-rule-summary-copy')
      copy.appendChild(createEl('strong', '', '用户规则'))
      copy.appendChild(createEl('small', '', '为特定网站配置选择器与排除规则'))
      inner.appendChild(copy)
      // ⚠️ 原版是 `<a class="settings-v2-action settings-v2-action--text ...">`
      //   （`Dr` 组件 + `He` 文字变体），实测 82×40、`padding:8px 12px`。
      //   我方用 `.settings-v2-primary-link` 只有 56×21 ⇒ 卡片矮 23px（75 vs 98）。
      const manage = createEl<HTMLAnchorElement>(
        'a',
        // ⚠️ 2026-12-03（F-146）：原版「管理规则」是 `settings-v2-action--neutral`
        //   实测 82×40（`options-v2.css:93` `--neutral` 有 `min-width:82px;
        //   min-height:40px` 与正常边框）。此前用 `--text`（`:94`：无边框、下划线、
        //   padding:0）⇒ 80×40，宽度差 2px 且视觉是链接而非按钮。
        'settings-v2-action settings-v2-action--neutral settings-v2-action--regular settings-v2-primary-link',
      )
      manage.href = '#translation-rules?target=translation-rules.webpage'
      manage.textContent = t('ui_7dcc4b78')
      inner.appendChild(manage)
      card.appendChild(inner)
    } else if (spec.target === 'advanced.translation-style') {
      // 原版「译文样式」卡 = **三段式自足卡**（`kLe()`，
      // `options_v2/entry.js:133929-134075`）：标题区（大预览 + 底部按钮条）。
      //   `.settings-v2-webpage-style-card`
      //     > `.settings-v2-webpage-style-heading`（标题 + 描述 + 下拉）
      //     > `.settings-v2-webpage-style-preview`（大预览区）
      //     > `.settings-v2-webpage-style-actions`（底部横排按钮）
      //
      // ⚠️ 2026-11-29（D-033）：该卡**不再走 `modernizeRow()`** ——
      //   原版标题区是 flex 行（标题+描述在左、下拉在右），不是通用行形态。
      //   `public/options.html` 直接给出完整结构，此处只把它搬进卡片容器。
      const selfContained = rows.find((row) =>
        row.classList.contains('settings-v2-webpage-style-card'),
      )
      if (selfContained) {
        card.appendChild(selfContained)
        // 标题区的主题下拉：原版是 `tn()` 自绘下拉（**非 compact** 形态）
        // ⇒ 这里同样换成自绘触发器（原生 `<select>` 留作隐藏同步载体）。
        const themeSelect = selfContained.querySelector<HTMLSelectElement>('select#p-theme')
        if (themeSelect && !themeSelect.hidden) {
          const field = themeSelect.parentElement
          const anchor = themeSelect.nextSibling
          const replacement = createSelectReplacement(themeSelect)
          if (field?.classList.contains('field')) {
            field.replaceChildren(replacement)
          } else if (field) {
            // `createSelectReplacement` 会把原生 select 收进 replacement 内部 ⇒
            // 不能用 `themeSelect.replaceWith(replacement)`（祖先替换后代 →
            // HierarchyRequestError），改为把 replacement 插到 select 原位置。
            if (anchor && anchor.parentElement === field) field.insertBefore(replacement, anchor)
            else field.appendChild(replacement)
          }
        }
        // 弹出层（颜色和字号 / 字体 / 更多译文样式）是**浮层**，
        // 不能留在卡内参与排版 ⇒ 收集后挂到内容列末尾（absolute 定位）。
        //
        // ⚠️ F-324：**两轮都从 `recoveredPopovers` 取**。第一轮 `extras` 为空
        //   （首建时浮层还没被 `:scope > .card-body > *` 归入 style 组），
        //   第二轮 `extras` 同样为空（浮层随旧 `column` 已被摘走）。
        //   旧版只看 `extras` ⇒ 第一轮浮层留在 `.card-body` 里被后续
        //   `replaceChildren` 丢掉、第二轮又找不到 ⇒ 三个按钮全部失效
        //   （真机：`document.getElementById('p-font-details')` 为 null）。
        for (const extra of recoveredPopovers) stylePopovers.push(extra)
        for (const extra of extras) {
          if (
            extra.classList.contains('settings-v2-style-popover') &&
            !stylePopovers.includes(extra)
          ) {
            stylePopovers.push(extra)
          }
        }
      } else {
        const inner = createEl('div', 'settings-v2-webpage-card')
        for (const row of rows) inner.appendChild(modernizeRow(row, 'settings-v2-webpage-row'))
        for (const extra of extras) inner.appendChild(extra)
        card.appendChild(inner)
      }
    } else {
      const inner = createEl('div', 'settings-v2-webpage-card')
      for (const row of rows) inner.appendChild(modernizeRow(row, 'settings-v2-webpage-row'))
      for (const extra of extras) inner.appendChild(extra)
      // ⚠️ 诊断行（本项目自有，原版无）**只追加到「高级选项」卡末尾**，
      //   不打乱原版行序；放进别的卡会被误认为该卡的内容（实测落进「段落与加载」）。
      if (cardKey(spec.target) === 'advanced') {
        for (const diag of diagRows) inner.appendChild(modernizeRow(diag))
      }
      card.appendChild(inner)
    }
    // 保存按钮组（`advanced` 卡的底部）。
    for (const action of actionBlocks.get(cardKey(spec.target)) ?? []) {
      card.appendChild(action)
    }
    // ⚠️ 「通用偏好」留在这个 `##general` 内的内容列；其余 7 张原版属于
    // `settings-v2-webpage-page`（与 general-page **并列**的另一个 panel）
    // ⇒ 直接挂到该 panel 的 `display:contents` 内容层，宽度才能是 732。
    if (webpageCardTargets.has(spec.target)) webpageContent.appendChild(card)
    else column.appendChild(card)
  }

  // 「译文样式」卡的三个弹出层挂在**内容列末尾**（absolute 定位，
  // 原版 `mv` popover 也是脱离文档流的浮层）。
  for (const popover of stylePopovers) {
    column.appendChild(popover)
  }

  // 3) 用新卡片替换 `general` 的 card-body 内容。
  //    ⚠️ `replaceChildren` 会**删掉** card-body 里剩下的节点 ⇒ 先把该搬的搬走。
  //    （`.row` 已被 `modernizeFields` 搬进 `settings-v2-general-card`；
  //      主题预览框 / 3 个样式折叠 / 站点规则 details 在上一步已归到各卡片。）
  const body = section.querySelector<HTMLElement>('.card-body')
  if (body) {
    for (const orphan of [...body.children]) {
      // legacy 的 `<h3>` 分区小标题（「译文显示样式」/「站点规则」）——
      // 原版 v2 用**卡片标题**取代 ⇒ 直接丢弃。
      if (orphan.tagName === 'H3') continue
      // ⚠️ `modernizeFields` 建的 legacy 卡片容器（`.settings-v2-general-card`）——
      //   它的行已被搬进新卡片 ⇒ 容器空了 ⇒ 丢弃（否则页面底部留两个空框）。
      if (orphan.classList.contains('settings-v2-general-card')) continue
      // 未被认领的块 → 归到「规则与例外」卡（站点规则 details 在那里）。
      const rulesCard = column.querySelector<HTMLElement>(
        '[data-settings-target="advanced.rules"] .settings-v2-webpage-card',
      )
      ;(rulesCard ?? column).appendChild(orphan)
    }
    body.replaceChildren(column)
  }
  // 原版 v2 的 general 路由**没有**顶层的「基本设置」大标题
  // （第一张卡就是「账户信息」，我们不摆账户卡 ⇒ 第一张是「通用偏好」）
  // ⇒ 移除 legacy 的 card-head，但**保留里面的按钮节点**。
  //
  // ⚠️ **必须先搬走 `cache-clear` 再删 head**：`options.js` 的 `init()` 是
  // **异步**的（要等 `config:get`）⇒ 它在 `await` 之后才执行
  // `el('cache-clear')`（`src/ui/options/index.ts:3310`）⇒ 若那时按钮已经
  // 不在 DOM 里，`el()` 会抛「缺少元素 #cache-clear」并中断整个 init。
  const head = section.querySelector<HTMLElement>('.card-head')
  const cacheClear = recoveredCacheClear ?? document.getElementById('cache-clear')
  {
    const bar = column.querySelector('.settings-v2-general-maintenance')
    if (cacheClear && bar) {
      // 搬进「通用偏好」卡的维护按钮组（节点不变 ⇒ 事件绑定不丢）。
      bar.prepend(cacheClear)
      cacheClear.classList.remove('head-action')
      cacheClear.classList.add('settings-v2-action', 'settings-v2-action--neutral')
    }
    // ⚠️ F-337：`head` 可能已不存在（第二轮进来时上一轮已删过）⇒ 可空。
    head?.remove()
  }

  // ⚠️ 2026-12-02：把 `column` **顶替整个 legacy `section.card.section`**，
  // 而不是塞进它的 `.card-body`。原版 general-page 的直接子节点就是
  // `section.settings-v2-section.settings-v2-general-section`（宽 732）；
  // 留在 `.card-body`（`padding:20px 22px 24px`）里会被削成 688，
  // 且多出一层原版不存在的包装。
  // ⚠️ F-143：同样**保留 legacy 节点**（它带 `id="general"` / `data-section`）。
  //   `replaceWith(column)` 会让 `#general` 消失 ⇒ 深链 `options.html#general`
  //   与 `nav-item[data-nav="general"]` 定位落空。
  const legacy = section.closest('section.card.section') ?? section
  legacy.replaceChildren(column)
  legacy.classList.remove('card')
}

/** `GENERAL_CARDS` 的 `target` → `options.html` 里的 `data-v2-card` 键。 */
function cardKey(target: string): string {
  switch (target) {
    case 'general.preference':
      return 'preference'
    case 'advanced.reading-mode':
      return 'reading'
    case 'advanced.translation-style':
      return 'style'
    case 'advanced.paragraph-loading':
      return 'loading'
    case 'advanced.translation-area':
      return 'area'
    case 'advanced.continuous-translation':
      return 'continuous'
    case 'advanced.rules':
      return 'rules'
    // ⚠️ 本项目自有的诊断行（`#p-rule-query-btn`，原版 v2 无此功能）标
    //   `data-v2-card="advanced.diagnostic"` ⇒ 必须归到「高级选项」卡，
    //   否则不会被任何卡收走 ⇒ 节点消失 ⇒ `options.js` 的
    //   `el('p-rule-query-btn')` 抛错、**整个初始化中断**（实测数字框全空）。
    case 'advanced.diagnostic':
      return 'advanced'
    default:
      return 'advanced'
  }
}

/**
 * 划词翻译的**触发方式大卡片单选**（原版 v2）。
 *
 * 原版证据：`options_v2/entry.js:126362-126392`
 * ```js
 * ["icon", "shortcut", "direct"].map((I) => c("label", {
 *     class: `settings-v2-selection-mode-tile${N === I ? " is-selected" : ""}`,
 *     children: [c("input", { type: "radio", name: "selectionTranslationUsageMode",
 *                              checked: N === I, onChange: () => L(I) }),
 *                c("span", { children: [c("strong", { children: t(`settingsV2.selection.mode.${I}.title`) }),
 *                                      c("small", { children: t(`settingsV2.selection.mode.${I}.description`) })] })]
 * }))
 * ```
 * CSS：`options-v2.css:902-908`
 * ```css
 * .settings-v2-selection-mode-grid { display:flex; flex-wrap:wrap; gap:16px; }
 * .settings-v2-selection-mode-tile { display:flex; flex:1 1 200px; align-items:flex-start;
 *   gap:8px; min-width:200px; min-height:93px; padding:16px;
 *   border:1px solid var(--settings-control-border); border-radius:8px;
 *   background:var(--settings-surface-muted); cursor:pointer; }
 * .settings-v2-selection-mode-tile.is-selected { color:var(--settings-text); border-color:#ea4c89; }
 * ```
 *
 * ⚠️ **模式值与原版一致**：卡片值 = `icon` / `shortcut` / `direct`；
 * 选中「快捷键」时，具体按哪个键由**另一个**下拉（`sel-shortcut`）决定，
 * 最终写回的 `triggerMode` 仍是**键名**（原版 `gDe()` / `$g()`，`:120699-120738`）。
 */
export const SELECTION_MODES: readonly ChoiceOption[] = [
  // 文案真值：`locales/zh-CN.json` 的 `settingsV2.selection.mode.<key>.title|description`
  // （`entry.js:126375-126390` 用 `t_1()` 取，不是写死）。
  // ⚠️ 此前是**自拟措辞**（「键盘快捷键」「悬停即打开结果」），与原版不一致
  //   ⇒ i18n 源里那 6 条也被判为「未被引用」的残留。
  // ⚠️ 键以**裸字面量**写在 `titleKey` / `descriptionKey` 里：`sync-locales.mjs`
  //   的静态引用扫描按 `["'](ui_[0-9a-f]{8})["']` 匹配（`scripts/sync-locales.mjs:140`），
  //   写成 `t('ui_x')` 会被 `t\(` 分支重复计入同一 key，但裸字面量最稳。
  {
    value: 'icon',
    title: '显示划词图标',
    description: '选择文字后显示图标，鼠标悬停后打开结果浮层',
    titleKey: 'ui_3304900d',
    descriptionKey: 'ui_93711751',
  },
  {
    value: 'shortcut',
    title: '快捷键',
    description: '选中文字后使用快捷键立即翻译并打开浮层',
    titleKey: 'ui_31e33107',
    descriptionKey: 'ui_e2e3fd6b',
  },
  {
    value: 'direct',
    title: '直接显示结果',
    description: '选中文字后立刻打开浮层',
    titleKey: 'ui_3b2684ed',
    descriptionKey: 'ui_db109045',
  },
]

/**
 * 把划词翻译的「触发方式」渲染成原版的 3 个大卡片单选。
 *
 * @param grid 容器（`#sel-mode-grid`）。
 * @param select 隐藏的同步载体（`#sel-trigger`）—— `options.js` 按 id 读写它。
 * @param shortcutSelect 「触发快捷键」下拉（`#sel-shortcut`）—— 键名写入 `select.value`。
 * @param shortcutRow 「触发快捷键」行 —— 只在「快捷键」模式下显示。
 */
export function buildSelectionModeGrid(
  grid: HTMLElement,
  select: HTMLSelectElement,
  shortcutSelect: HTMLSelectElement | null,
  shortcutRow: HTMLElement | null,
): void {
  grid.textContent = ''
  const radios: HTMLInputElement[] = []
  for (const mode of SELECTION_MODES) {
    const label = createEl('label', 'settings-v2-selection-mode-tile')
    const input = document.createElement('input')
    input.type = 'radio'
    input.name = 'selectionTranslationUsageMode'
    input.value = mode.value
    label.appendChild(input)
    const copy = createEl('span')
    // 原版 `entry.js:126380-126388` 用 `t_1()` 取文案 ⇒ 这里优先用 i18n 键，
    // 键缺失时退回中文字面量（`t('')` 会返回空串，不能直接透传）。
    copy.appendChild(createEl('strong', '', mode.titleKey ? t(mode.titleKey) : mode.title))
    copy.appendChild(
      createEl('small', '', mode.descriptionKey ? t(mode.descriptionKey) : mode.description),
    )
    label.appendChild(copy)
    grid.appendChild(label)
    radios.push(input)
  }

  const sync = (value: string): void => {
    // `value` 是**卡片值**（icon / shortcut / direct），不是存储值
    // （存储值可能是 `mini` / `Ctrl` 这类具体项）。
    for (const radio of radios) {
      const hit = radio.value === value
      radio.checked = hit
      radio.closest('label')?.classList.toggle('is-selected', hit)
    }
    if (shortcutRow) {
      // ⚠️ 只在「快捷键」卡片被选中时显示该行。
      // 调用方在 `shortcut` 分支里传的是**键名**（`select.value = 'Ctrl'`），
      // 而键名永远不等于 `'shortcut'` ⇒ 此前该行永远隐藏（F-335：
      // 选中「快捷键」卡片后看不到「触发快捷键」下拉）。
      // ⇒ 显隐按**当前选中的卡片**判定，不看传入值。
      shortcutRow.hidden = !radios.some((r) => r.value === 'shortcut' && r.checked)
    }
  }

  for (const radio of radios) {
    radio.addEventListener('change', () => {
      if (!radio.checked) return
      if (radio.value === 'shortcut' && shortcutSelect) {
        // 卡片值仍是 `shortcut`（`select.value` 存键名）——`sync()` 要的是卡片值。
        select.value = shortcutSelect.value
        sync('shortcut')
        select.dispatchEvent(new Event('change', { bubbles: true }))
        return
      }
      if (radio.value === 'icon') {
        // ⚠️ 原版 `gDe("icon", current)`（`options_v2/entry.js:120699-120713`）：
        //   图标模式**保留当前存储值**（`icon` / `mini` 原样留下）——
        //   两者只差图标距选区的偏移（`edt()`，`content_main/entry.js:47647`：
        //   `icon` = 20px、`mini` = 10px）。
        //   ⇒ 卡片选中「图标」时**不能**把存储值改成 `icon`。
        const current = select.value
        if (current !== 'icon' && current !== 'mini') select.value = 'mini'
        // ⚠️ 2026-12-16（用户截图）：这里此前调用 `sync(select.value)`
        //   ⇒ 传的是**存储值** `mini`，而卡片值是 `icon`/`shortcut`/`direct`
        //   ⇒ 三张卡片全不匹配、全部失去选中态（点「显示划词图标」后
        //   没有任何卡片高亮）。`sync()` 只接受**卡片值**。
        sync('icon')
      } else {
        select.value = radio.value
        if (shortcutSelect) shortcutSelect.value = 'Ctrl'
        // direct / 其它卡片：radio.value 本身就是卡片值。
        sync(radio.value)
      }
      select.dispatchEvent(new Event('change', { bubbles: true }))
    })
  }

  // 「触发快捷键」下拉变化 ⇒ 同步到 `select`（并保持「快捷键」卡片选中）。
  shortcutSelect?.addEventListener('change', () => {
    select.value = shortcutSelect.value
    // ⚠️ 同上：`select.value` 是键名（Ctrl/Alt/Shift），卡片值恒为 `shortcut`。
    sync('shortcut')
    select.dispatchEvent(new Event('change', { bubbles: true }))
  })

  // 初始态：把存储值映射到卡片（原版 `x7()`，`options_v2/entry.js:120690`）：
  //   `direct` → direct；快捷键名（Ctrl/Alt/Shift）→ shortcut；
  //   **其余（含 `mini`）→ icon** ⇒ 出厂 `mini` 时「图标」卡片是选中态。
  const current = select.value
  const isKey = ['Ctrl', 'Alt', 'Shift'].includes(current)
  if (isKey && shortcutSelect) shortcutSelect.value = current
  sync(selectionModeCardValue(current))
}

/**
 * 存储值 → 卡片值（原版 `x7()`，`options_v2/entry.js:120690`）。
 *
 * `direct` → direct；快捷键名（Ctrl/Alt/Shift）→ shortcut；
 * **其余（含 `mini` / `icon`）→ icon**。
 */
export function selectionModeCardValue(stored: string): 'icon' | 'shortcut' | 'direct' {
  if (stored === 'direct') return 'direct'
  if (stored === 'Ctrl' || stored === 'Alt' || stored === 'Shift') return 'shortcut'
  return 'icon'
}

/**
 * 按**存储值**重新点亮三张「使用方式」卡片。
 *
 * ⚠️ 设置是**异步**回填的：`buildSelectionModeGrid()` 在 DOM 就绪时先按
 * `select` 的 HTML 初值点一次，随后 `options/index.ts` 的
 * `fillSelectionSettings()` 才把真实值写进载体 —— 此时若不重新点亮，
 * 卡片会停在出厂态（例如存储值是 `direct` 却仍高亮「显示划词图标」）。
 *
 * 纯 DOM 实现（不依赖闭包）⇒ 两个 bundle 各自打包本模块时都能用。
 */
export function syncSelectionModeTiles(carrier: HTMLSelectElement | null): void {
  if (!carrier) return
  const card = selectionModeCardValue(carrier.value)
  const grid = document.getElementById('sel-mode-grid')
  const radios = grid?.querySelectorAll<HTMLInputElement>('input[type="radio"]') ?? []
  for (const radio of radios) {
    const hit = radio.value === card
    radio.checked = hit
    radio.closest('label')?.classList.toggle('is-selected', hit)
  }
}

/**
 * `groupSectionCards` 的卡片键 → 原版场景卡修饰类。
 *
 * 证据（真机实测类名 + `options-v2.css:385` 的 `.settings-v2-scene-card`）：
 *   `selection-translation.title`   → `settings-v2-selection-card settings-v2-selection-enable-card`
 *   `selection-translation.usage`   → `settings-v2-selection-card settings-v2-selection-mode-card`
 *   `selection-translation.rules`   → `settings-v2-selection-card settings-v2-selection-rules-card`
 *   `selection-translation.result`  → `settings-v2-selection-card settings-v2-selection-result-card`
 *   `mouse_hover.title`             → `settings-v2-hover-card settings-v2-hover-enable-card`
 *   `mouse_hover.usage`             → `settings-v2-hover-card settings-v2-hover-trigger-card`
 */
/** 启用类场景卡的标题真值（原版 `settingsV2.<page>.enable*Title`）。 */
const ENABLE_CARD_TITLES: Record<string, string> = {
  'selection-translation.title': 'ui_2943955f',
  'mouse_hover.title': 'ui_51047424',
}
/** 取启用类卡片的本地化标题（键在前表里，值是 i18n key）。 */
function enableCardTitle(key: string): string | null {
  const i18nKey = ENABLE_CARD_TITLES[key]
  return i18nKey ? t(i18nKey) : null
}

/**
 * 场景页**分区**类名（原版 `section.settings-v2-selection-block` /
 * `section.settings-v2-hover-block`，`options-v2.css:887` / `:1136`）。
 *
 * ⚠️ 不能复用 `settings-v2-section`：那条规则带 24px padding-bottom +
 * 24px margin + 底部分隔线（`options-v2.css:341`），而场景页每个
 * `*-block` 的边距都是 0，间距由场景容器的 `gap` 统一给。
 */
function sceneSectionClass(key: string): string {
  // 原版场景段**同时**带 `settings-v2-section` 与页级 block 类：
  // `section.settings-v2-section.settings-v2-selection-block` /
  // `…settings-v2-hover-block`（真机 outerHTML + `options-v2.css:883/887`）。
  // 旧注释担心 `activate()` 按 `settings-v2-section` 隐藏，实测它只按
  // `.settings-v2-panel[data-section]` 切换（`index.ts:1218`）⇒ 可安全补齐。
  if (key.startsWith('selection-translation.')) {
    return 'settings-v2-section settings-v2-selection-block'
  }
  if (key.startsWith('mouse_hover.')) return 'settings-v2-section settings-v2-hover-block'
  return 'settings-v2-section'
}

function sceneCardClass(key: string): string {
  const map: Record<string, string> = {
    'selection-translation.title': 'settings-v2-selection-card settings-v2-selection-enable-card',
    'selection-translation.usage': 'settings-v2-selection-card settings-v2-selection-mode-card',
    'selection-translation.rules': 'settings-v2-selection-card settings-v2-selection-rules-card',
    'selection-translation.result': 'settings-v2-selection-card settings-v2-selection-result-card',
    'mouse_hover.title': 'settings-v2-hover-card settings-v2-hover-enable-card',
    'mouse_hover.usage': 'settings-v2-hover-card settings-v2-hover-trigger-card',
  }
  return map[key] ?? ''
}

export { createEl, SVG_NS }

/**
 * 把一个分区内带 `data-v2-card` 标记的行，按原版卡片重新分组。
 *
 * 为什么需要：原版的 `selection-translation` / `mouse_hover` / `import_export`
 * 等路由都是**多张卡片**（`recovery-v1.35.4-unpack/original-1354/options_v2.js`
 * 的对应 section 渲染函数），而我们的 `public/options.html` 里这些分区的行
 * 全塞在**同一个 `card-body`** 里，只有一张 `h2`。行本身是对的，缺的是分组。
 *
 * 用法与 `rebuildCardsByMarker` 一致（`public/options.html` 的行标
 * `data-v2-card="<组键>"`），区别是本函数**不覆盖**分区的 `h2` 外壳，
 * 只在原有 `card-body` 内生成若干带标题的卡片，保持既有 DOM 契约
 * （`options.js` 按 id 绑定，行是原地 `modernizeRow` 过去的新节点）。
 */
export function groupSectionCards(
  section: HTMLElement,
  specs: readonly { key: string; title: string; description?: string }[],
  /**
   * `scene` = 场景页形态（悬停 / 划词 / 圈选 / 输入框）：原版每张卡是
   * `section.settings-v2-section[data-settings-target]` > `div.settings-v2-scene-card`，
   * 而不是 `section.settings-v2-card-group`（证据 `options-v2.css:384-386`，
   * `entry.js:126311-126327` 的 `settings-v2-selection-block` / `settings-v2-selection-card`）。
   */
  mode: 'group' | 'scene' = 'group',
): void {
  const body = section.querySelector<HTMLElement>('.card-body')
  if (!body) return

  // ⚠️ F-150：若 HTML 里**已经**按原版写好了 `section.settings-v2-<page>-block` /
  //   `translation-service-setting` 结构（悬停页 v0.0.140 起），不要再走分组
  //   —— 分组会把行搬进自造的 section、与原版段重复（实测变成 5 段）。
  //   只把它外面那层 legacy 壳设成 `display:contents`，让原版段直接参与 panel 布局。
  // ⚠️ 只在该页**所有**行都已被原版 section 收编时才整体跳过（悬停页 v0.0.140）；
  //   划词页是混合态（部分行在 `<section>` 里、部分仍是 legacy 行）⇒ 不能跳，
  //   只把已在 section 里的行排除出分组，其余照常分组。
  // ⚠️ legacy 外壳本身也是 `section.card.section` ⇒ 不能用 `closest('section')`
  //   判断（会把所有行都算成「已收编」）。只认**原版场景段**的类名。
  const inScene = (el: Element): boolean =>
    !!el.closest(
      '.settings-v2-selection-block, .settings-v2-hover-block, .settings-v2-translation-service-setting, .settings-v2-shortcut-section',
    )
  const looseRows = [...body.querySelectorAll<HTMLElement>('[data-v2-card]')].filter(
    (row) => !inScene(row),
  )
  if (looseRows.length === 0 && body.querySelector(':scope > section')) {
    const legacy = section.closest<HTMLElement>('section.card.section') ?? section
    legacy.classList.remove('card', 'section')
    legacy.classList.add('settings-v2-contents')
    body.classList.add('settings-v2-contents')
    const ownTitle = section.querySelector<HTMLElement>(':scope > h2, :scope > .card-head > h2')
    const head = (ownTitle?.closest('.card-head') as HTMLElement | null) ?? null
    if (head) {
      head.hidden = true
      head.style.display = 'none'
    } else if (ownTitle) {
      ownTitle.style.display = 'none'
    }
    return
  }

  const byCard = new Map<string, HTMLElement[]>()
  for (const marker of [...body.querySelectorAll<HTMLElement>('[data-v2-card]')]) {
    const key = marker.dataset.v2Card!
    const list = byCard.get(key) ?? []
    list.push(marker)
    byCard.set(key, list)
  }
  if (byCard.size === 0) return

  // 原版每个分区**首张卡**的说明文字来自分区外层（如
  // `settingsV2.hover.description`），我们放在分区 `h2` 下方的 `card-note`
  // 或卡片头部 —— 分组后它们会落在第一张卡前面，保持原样即可。
  const wrapper = createEl('div', 'settings-v2-content-column-inner')
  for (const spec of specs) {
    const rows = byCard.get(spec.key) ?? []
    if (rows.length === 0) continue
    // ⚠️ **不能用 `settings-v2-section`**：`activate()` 会把所有
    //   `section.settings-v2-section` 设成 `hidden`（分区切换），分组卡不是分区，
    //   用它就会被一并隐藏 ⇒ 实测整块高度 0、页面只剩「保存」按钮。
    // ⚠️ 2026-12-03（行级复验）：导入/导出 / 术语库的行是
    //   `.settings-v2-form-row`（`min-height:41; gap:20`，`options-v2.css:1528`），
    //   不是 `general-row`（`min-height:40`）。
    const isScene = mode === 'scene'
    // 场景页：`section.settings-v2-section` > `div.settings-v2-scene-card`
    //（原版真机：`.settings-v2-selection-enable-card` 732×55、padding 16、gap 16）。
    // ⚠️ F-147：场景页的 section 类名**不是** `settings-v2-section` ——
    //   原版是 `section.settings-v2-selection-block`（划词）/ `…-hover-block`（悬停），
    //   实测 `padding/margin/border` 全为 0、无底部分隔线；
    //   而 `.settings-v2-section`（`options-v2.css:341`）带 `padding:0 0 24px;
    //   margin-bottom:24px; border-bottom:1px` ⇒ 每段多 49px。
    const card = createEl(
      'section',
      isScene ? sceneSectionClass(spec.key) : 'settings-v2-card-group',
    )
    // ⚠️ F-151：若 HTML 里**已经**有这一段的原版 `section`（带
    //   `data-settings-target` 且在同页 panel 内），跳过 —— 否则同一段出两张卡
    //   （实测划词「规则与例外」重复 114 + 27）。判据用 `data-settings-target`
    //   与 spec key 的别名，而不是 `data-v2-card`（后者是**行**的标记）。
    if (isScene) {
      // ⚠️ 必须是**已构建好的原版段**（`section` 且类名含 `-block` / `-setting`），
      //   **不能**是 legacy 的 `.row` —— 行的 `data-settings-target` 与 spec.key
      //   同名（`selection-translation.service`），会把整段误跳过（实测服务段消失）。
      const target = ORIGINAL_TARGET_ALIAS[spec.key] ?? spec.key
      const existing = section.querySelector(`section[data-settings-target="${target}"]`)
      if (existing) continue
    }
    if (isScene) {
      // ⚠️ 只有**启用卡**带原版的 section 级 target
      //（`data-settings-target="selection-translation.enabled"`，
      //  `entry.js:126313`）；其余场景卡（服务/使用方式/规则/结果）原版**不标**，
      //  标了就会和行级 target 撞车（`En()` 用 querySelector 取第一个）。
      if (/enable-card$/.test(sceneCardClass(spec.key))) {
        card.dataset.settingsTarget = 'selection-translation.enabled'
        card.tabIndex = -1
      }
      // ⚠️ F-147：原版**启用卡所在 section 没有 h2** —— 标题（含描述）
      //   在 `div.settings-v2-selection-heading`（732×49 = 21 + 4 + 18 + 6）里，
      //   是 `div.settings-v2-scene-card` 的**兄弟**、section 的直接子节点
      //   （实测：section 732×116 = heading 49 + gap 12 + scene-card 55）。
      //   我方在 section 上挂 `header > h2 + p`（732×49）再加 12px gap ⇒ 141，
      //   多出 25px。启用卡改为「heading div + scene-card」的平铺结构。
      const isEnable = /enable-card$/.test(sceneCardClass(spec.key))
      // ⚠️ F-147：原版「翻译服务」段是 `section.settings-v2-translation-service-setting`
      //   > `header.settings-v2-translation-service-heading`(h2 27 + 4 + p 18 = 49)
      //   + `div.settings-v2-translation-service-card`(74)。
      //   `options-v2.css:844-850`。
      const isService = spec.key.endsWith('.service')
      if (isEnable) {
        const heading = createEl('div', 'settings-v2-selection-heading')
        const h2 = createEl('h2', '', spec.title)
        heading.appendChild(h2)
        if (spec.description) heading.appendChild(createEl('p', '', spec.description))
        card.appendChild(heading)
      } else if (isService) {
        const header = createEl('header', 'settings-v2-translation-service-heading')
        header.appendChild(createEl('h2', '', spec.title))
        header.appendChild(createEl('p', '', spec.description ?? ''))
        card.appendChild(header)
        card.classList.add('settings-v2-translation-service-setting')
      } else {
        card.appendChild(createSectionHeading(spec.title, spec.description))
      }
      // 页级修饰类：原版每张场景卡都带 `<page>-card` + 具名修饰
      //（`settings-v2-selection-card settings-v2-selection-enable-card` /
      //  `settings-v2-selection-rules-card` / `settings-v2-hover-card settings-v2-hover-enable-card`…）
      // ⇒ 由调用方通过 `spec.key` 推导，与 `groupSectionCards` 的键一致。
      // ⚠️ F-147：「翻译服务」段的卡是 `div.settings-v2-translation-service-card`
      //   （`options-v2.css:847`：`display:flex; align-items:center; flex-wrap:wrap;
      //   gap:12px 40px`，实测 732×74），不是 `settings-v2-scene-card`。
      const scene = createEl(
        'div',
        isService
          ? 'settings-v2-service-card settings-v2-translation-service-card'
          : `settings-v2-scene-card ${sceneCardClass(spec.key)}`,
      )
      scene.dataset.v2CardGroup = spec.key
      // ⚠️ 原版「启用 <功能>」卡**没有行包装**：直接是
      //   `div.settings-v2-scene-card` > `strong`(标题) + `label.settings-v2-switch-row`
      //   （`options_v2/entry.js:126327-126345`，实测卡 732×55 = 16+21+16+2）。
      //   我方此前把整行搬进去 ⇒ 732×75（多 20px）。
      const isEnableCard = /enable-card$/.test(sceneCardClass(spec.key))
      // 「规则与例外」卡原版也没有行包装：`div.settings-v2-rule-summary`
      // （含 copy + 链接）直接是 scene-card 的子节点（`entry.js:126496-126533`）。
      const isRulesCard = /rules-card$/.test(sceneCardClass(spec.key))
      // ⚠️ F-147：「翻译服务」段的卡内结构是原版专用形态
      //   （`entry.js` 的 `VNe` 渲染）：
      //   `div.settings-v2-service-select`（span 标签 + 下拉）+
      //   `div.settings-v2-service-test-group`（verification + 测速按钮）。
      //   实测原版卡 732×74 = 16 + 34(select) + 16 + 8 边界。
      //   我方把 legacy `.general-row` 直接塞进去 ⇒ flex 下被拉伸成 131。
      if (isService) {
        for (const row of rows) {
          // ⚠️ `modernizeRow` 已把 label → `span.settings-v2-general-copy`
          //   （内含 strong 标题 + small 说明）、field → `.settings-v2-select`。
          //   原版卡内是 `div.settings-v2-service-select` > `span`(标签) + 下拉。
          const wrap = createEl('div', 'settings-v2-service-select')
          // ⚠️ 2026-12-06（F-247）：`modernizeRow` 把 `data-settings-target`
          // 写在**行**上（`modernRow.dataset.settingsTarget`），而这里把行拆成
          // `service-select` 自建容器、只搬 copy + select ⇒ **target 丢失**。
          // 后果：设置页搜索能搜到 `selection-translation.service` /
          // `mouse_hover.service` 等条目，但 `applyRouteTarget` 的
          // `querySelector('[data-settings-target="…"]')` 返回 null
          // ⇒ 点搜索结果不滚动、不高亮（原版 `En()` 静默 no-op 同理）。
          // ⇒ 把行上的 target 迁移到新的 wrap 上（其余属性保持原样）。
          // ⚠️ 2026-12-09（F-345 同类）：原版 target / aria-disabled / is-disabled
          //   都在**段**（`section.settings-v2-translation-service-setting`）上
          //   （真机 outerHTML），不在卡内的 select 容器上。此前写在 `wrap` 上
          //   ⇒ 禁用态永远找不到段节点。
          const rowTarget = row.dataset.settingsTarget ?? row.getAttribute('data-settings-target')
          if (rowTarget) {
            card.setAttribute('data-settings-target', rowTarget)
            card.tabIndex = -1
          }
          const copy = row.querySelector<HTMLElement>('.settings-v2-general-copy')
          // 服务下拉已不再被 `createSelectReplacement()` 包装
          // （见 `isServiceSelect()`）⇒ 未包装时直接取原生 `<select>`。
          const select =
            row.querySelector<HTMLElement>('.settings-v2-select') ??
            row.querySelector<HTMLElement>('select')
          if (copy) {
            // 原版 `> span { font-weight:500 }` 只放标题，说明进 verification。
            const span = createEl('span')
            // 原版服务卡里的 span 恒为「当前翻译服务：」
            // （`settingsV2.selection.currentService` / `…common.currentService`，
            //  `entry.js:121306` 的 `label` 参数），不是行标题「翻译服务」。
            span.textContent = t('ui_4b81846f')
            span.setAttribute('data-i18n', 'ui_4b81846f')
            wrap.appendChild(span)
          }
          if (select) {
            wrap.appendChild(select)
            // 立刻包成 popup 风格（图标 + 分组 + compact）—— 否则原生 `<select>`
            // 会以 legacy 样式闪现到设置加载完成；选项稍后填充时
            // `options/index.ts` 再次调用本函数刷新 items（幂等，见注册表）。
            if (select instanceof HTMLSelectElement) enhanceServiceSelect(select, spec.title)
          }
          scene.appendChild(wrap)
          // 原版 `entry.js:121306`（`kd()` 的 card 变体）：
          //   `div.settings-v2-service-test-group` = `div.settings-v2-service-verification`
          //   （状态文本，`role=status aria-live=polite`）+ `button.settings-v2-service-verify-button`
          //   （「测试服务」，`--regular` 形态 88×40）。实测整组 104×40、卡片 74 高。
          // ⚠️ 说明文字是**卡头部**的 `p`，不进 verification（原版 verification 初始为空，
          //   实测宽 0）。此前把说明塞进来 ⇒ 卡片 68 而非 74，且文案重复。
          const verify = createEl('div', 'settings-v2-service-verification')
          verify.setAttribute('role', 'status')
          verify.setAttribute('aria-live', 'polite')
          const grp = createEl('div', 'settings-v2-service-test-group')
          grp.appendChild(verify)
          const verifyBtn = createEl(
            'button',
            'settings-v2-action settings-v2-action--neutral settings-v2-action--regular settings-v2-service-verify-button',
          )
          ;(verifyBtn as HTMLButtonElement).type = 'button'
          verifyBtn.dataset.serviceVerify = scene.dataset.v2CardGroup ?? ''
          verifyBtn.dataset.i18n = 'ui_eb3f7e30'
          verifyBtn.textContent = t('ui_eb3f7e30')
          grp.appendChild(verifyBtn)
          scene.appendChild(grp)
          // ⚠️ F-155：`isService` 分支只把 **copy 文本 + select** 搬进
          //   `div.settings-v2-service-select`，源 `row` 节点**原地留下** ——
          //   它的控件已被搬空，但空壳仍占一个 flex 项，且外层
          //   `.settings-v2-general-card` 会因此一直可见（探针实测划词页多出
          //   732×134 的空卡片，与原版 5 段不符）。必须显式移除。
          row.remove()
        }
        card.appendChild(scene)
        wrapper.appendChild(card)
        continue
      }
      for (const row of rows) {
        if (isRulesCard) {
          const inner = row.querySelector<HTMLElement>('.settings-v2-rule-summary')
          if (inner) scene.appendChild(inner)
          else scene.appendChild(row)
          continue
        }
        if (!isEnableCard) {
          scene.appendChild(row)
          continue
        }
        // 标题取原版真值（`settingsV2.selection.enableSelectionTranslationTitle`
        // = 「启用划词翻译」），不读旧行 —— 旧行的 `<label>` 在首跑已被搬空。
        const title = createEl('strong', '', enableCardTitle(spec.key) ?? spec.title)
        const label = createEl('label', 'settings-v2-switch-row')
        if (spec.key === 'selection-translation.title') {
          label.classList.add('settings-v2-selection-switch')
        }
        const input = row.querySelector<HTMLInputElement>('input[type="checkbox"]')
        if (input) {
          input.setAttribute('role', 'switch')
          // ⚠️ 原版把 `data-settings-target="selection-translation.enabled"` 标在
          // **section** 上（`entry.js:126313`），行/开关上都没有 ⇒ 这里把它从
          // 旧行上摘掉，避免 `En()` 的 `querySelector` 命中两个节点。
          delete row.dataset.settingsTarget
          label.appendChild(input)
        }
        scene.append(title, label)
        // ⚠️ F-155：同在 `isService` 分支里 —— 控件搬走后源行必须显式移除，
        //   否则外层 `.settings-v2-general-card` 留一个空壳卡片
        //   （探针实测划词页 732×134 的空卡，原版只有 5 段）。
        row.remove()
      }
      card.appendChild(scene)
    } else {
      card.dataset.v2CardGroup = spec.key
      card.appendChild(createSectionHeading(spec.title, spec.description))
      for (const row of rows) card.appendChild(modernizeRow(row, 'settings-v2-form-row'))
    }
    wrapper.appendChild(card)
  }
  if (wrapper.children.length === 0) return

  // ⚠️ 分组后**隐藏分区自身的 `h2`（与 `card-head`）**：原版这些路由
  //   （`selection-translation` / `mouse_hover` / `import_export` / `about`）
  //   没有「整个分区一个总标题」，首屏直接就是第一张卡的标题。
  //   我们 HTML 里的 `h2` 是 legacy 单卡外壳，分组后必须让位，否则会多出
  //   一个原版没有的标题（实测 `mouse_hover` 出现「鼠标悬停」+「悬停翻译」两层）。
  // ⚠️ 分区自身的 `h2`（legacy 单卡外壳的标题）可能被包在 `.card-head` 里，
  //   也可能被 `modernizeFields` 挪到外层容器 ⇒ 直接按「首个 h2 的祖先」隐藏整块，
  //   不能用固定选择器。
  const ownTitle = section.querySelector<HTMLElement>(':scope > h2, :scope > .card-head > h2')
  const head = (ownTitle?.closest('.card-head') as HTMLElement | null) ?? null
  if (head) {
    // ⚠️ 不能只用 `hidden`：`.card-head` 在 `options-modern.css` 里有
    // `display: flex`（覆盖 UA 的 `[hidden]{display:none}`）⇒ 必须写内联。
    head.hidden = true
    head.style.display = 'none'
  } else if (ownTitle) {
    ownTitle.style.display = 'none'
  }

  // ⚠️ 只把**已分组的行**搬进 wrapper（它们已在 `card.appendChild(row)` 时移出原处），
  //   其余节点（分区说明、保存按钮组、行内状态节点等）**原地保留在 `body` 里**。
  //   此前用 `body.replaceChildren(wrapper, ...extras)` 会重复搬移导致行丢失
  //   （实测 `about` 分区变成 0 行、`#ab-cache-enabled` 消失）。
  //
  // ⚠️ **带 `data-v2-card` 但不在 `specs` 里的行**（调用方只声明了原版卡片，
  //   `advanced.diagnostic` 这种本项目自有的诊断行不在其中）此前被
  //   `marker.remove()` 删掉后**再没插回来** ⇒ `#p-rule-query-btn` 整行消失，
  //   `options.js` 的 `el('p-rule-query-btn')` 抛错 ⇒ **整个初始化中断**
  //   （数字框全空、保存按钮无响应）。⇒ 未归组的行收回 `body` 原处。
  for (const [key, rows] of byCard) {
    if (specs.some((spec) => spec.key === key)) continue
    for (const row of rows) body.appendChild(row)
  }
  // 顺序：分组卡在前，原 `body` 的其余子节点随后（原版顺序 = 卡 → 保存按钮）。
  body.insertBefore(wrapper, body.firstChild)

  // ⚠️ F-155：`modernizeFields` 建的 `.settings-v2-general-card` 是**中间载体** ——
  //   行被分组逻辑搬走后它会变成空容器，但仍占 flex 空间（探针实测划词页
  //   留了 732×34 的空卡；原版没有这个节点）。清空后连同它的 legacy 外壳一起移除。
  for (const gc of [...body.querySelectorAll<HTMLElement>(':scope > .settings-v2-general-card')]) {
    if (gc.querySelector('[data-v2-card], .row, [id]')) continue
    gc.remove()
  }

  // ⚠️ F-147：原版这些页的 panel **直接**就是若干 `section.settings-v2-section`
  //   （实测划词页：732x116 / 732x135 / 732x281 / 732x114 / 732x159 平级）。
  //   我们此前把卡塞进 `div.settings-v2-content-column-inner` ⇒ 多一层
  //   包装（实测 panel 下只有一个 732x1340 的 SECTION，原版 5 个平级）。
  //   `display:contents` 不为 wrapper 生成盒子，让卡直接参与 panel 的布局；
  //   保留节点本身以维持 `body` 里的插入契约。
  wrapper.style.display = 'contents'

  // ⚠️ 2026-12-03（同 F-135）：把这些内容**移出 legacy `.card-body`**。
  //   原版这些页的 panel 直接子节点就是 `section.settings-v2-section`（宽 732）；
  //   留在 `.card-body`（`padding:20px 22px 24px`）里会被削成 688，
  //   而且整页还多一层原版没有的 `section.card.section` 包装
  //   （探针实测：翻译服务 732×817 / 划词 732×1342 的整块外壳）。
  //
  //   ⚠️ **不能 `legacy.replaceWith(frag)`**（F-143）：legacy 节点上挂着
  //   `id="about"` / `data-section="about"`，是 `options.js` 与深链
  //   （`options.html#about`）的锚点。整块换掉 ⇒ 10 个页面的 id 全丢
  //   （实测 `document.getElementById('about') === null`，深链与
  //   `nav-item[data-nav]` 定位全部落空）。改为**清空内容、保留节点**。
  const legacy = section.closest<HTMLElement>('section.card.section')
  if (legacy) {
    const keep: Node[] = []
    for (const child of [...body.children]) {
      if (child === head || child.classList.contains('card-head')) continue
      keep.push(child)
    }
    legacy.replaceChildren(...keep)
    // ⚠️ F-147：原版 panel 的**直接子节点**就是各 `section.settings-v2-section`
    //   （实测划词页 5 个平级）。legacy 节点是我们为保留 `id` / `data-section`
    //   而留下的（F-143），它会给每个分区多包一层 ⇒ 用 `display:contents`
    //   让它不生成盒子，子树直接参与 panel 布局（id 与锚点全部保留）。
    // `.card` / `.section` 的 padding/边框/背景是 legacy 单卡外壳的装饰，
    // 原版 panel 下没有。`display:contents` 让子树直接参与 panel 布局。
    legacy.classList.remove('card', 'section')
    legacy.style.display = 'contents'
  }
}
