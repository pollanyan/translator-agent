/**
 * options modern 布局外壳（原版 v1.35.4 `options-modern.html` / `options_v2.js`）。
 *
 * 证据：recovery-v1.35.4-unpack/wakaru-unpack/options_v2/entry.js
 *   - 导航分组 `Xae` @16291-16521（basic / translation-entry / services-capabilities /
 *     convenience / more）
 *   - 外壳 `i3t()` @143566；侧边栏 DOM @143907-144049；内容列 @144050-144263
 *   - legacy 切换 `Xb(ctx,"v2","legacy",...)` @143679
 *   - CSS `styles/options-v2.css`（变量 @1-25；sidebar @202-219）
 *
 * 本文件只负责**外壳与导航**：各分区的设置内容仍由 `options.js`（本项目
 * `src/ui/options/index.ts`）绑定，避免重复实现（SPEC §3.2 排除的功能不出现）。
 */

interface NavItem {
  id: string
  /** 中文回退值；渲染必须用 `t(labelKey)`（F-262）。 */
  label: string
  labelKey: string
  hash: string
  /** 对应本项目 options.html 的 data-section */
  section: string
  icon: string
}

interface NavGroup {
  id: string
  /** 中文回退值；渲染必须用 `t(titleKey)`（F-262）。 */
  title: string
  titleKey: string
  items: NavItem[]
}

const SVG_NS = 'http://www.w3.org/2000/svg'

// ⚠️ options-modern 的 shell **不能** import 含 zod 的模块（DESIGN §11.2），
// 但 `shared/constants.ts` 是纯常量 ⇒ 可安全引入。
import { STORAGE_KEYS } from '../../shared/constants.ts'
import { applyI18n, loadUiLocale, t } from '../i18n.ts'
import {
  SERVICE_SELECTS_REFRESH_EVENT,
  enhanceServiceSelect,
} from '../components/service-select.ts'
import { createSettingsSelect } from '../components/settings-select.ts'
import {
  buildGeneralSections,
  groupSectionCards,
  buildSelectionModeGrid,
  modernizeRow,
  rebuildCardsByMarker,
} from './general-layout.ts'
import { searchEntries, type SearchEntry } from './search-index.ts'
import { ORIGINAL_SEARCH_REGISTRY } from './search-registry.ts'
import { isItemAvailable } from './item-availability.ts'

/**
 * 导航分组：只列本项目**真正实现**的分区。
 * 原版有但 SPEC §3.2 排除 / 本项目未实现的功能（账户、字幕、漫画、悬浮球、
 * 圈选/输入框翻译、AI Write、AI 精翻独立页）一律不出现空壳菜单。
 * 证据：原版导航 `Xae` options_v2.js:16291-16521。
 */
const GROUPS: NavGroup[] = [
  {
    id: 'basic',
    title: '基础功能',
    titleKey: 'ui_c97117e4',
    items: [
      {
        id: 'general',
        label: '基本设置',
        labelKey: 'ui_b68228a0',
        hash: '#general',
        section: 'general',
        icon: 'settings',
      },
    ],
  },
  {
    id: 'translation-entry',
    title: '翻译入口',
    titleKey: 'ui_0b03337a',
    items: [
      {
        id: 'mouse-hover',
        label: '鼠标悬停',
        labelKey: 'ui_33e9becc',
        hash: '#mouse_hover',
        section: 'mouse_hover',
        icon: 'hover',
      },
      {
        id: 'selection-translation',
        label: '划词翻译',
        labelKey: 'ui_2d1828de',
        hash: '#selection-translation',
        section: 'selection_translation',
        icon: 'selection',
      },
    ],
  },
  {
    id: 'services-capabilities',
    title: '服务及能力',
    titleKey: 'ui_03ce7e35',
    items: [
      {
        id: 'services',
        label: '翻译服务',
        labelKey: 'ui_0e785211',
        hash: '#services',
        section: 'services',
        icon: 'services',
      },
      {
        id: 'ai-assistant',
        label: 'AI 专家',
        labelKey: 'ui_78ea07f0',
        hash: '#ai',
        section: 'ai',
        icon: 'ai',
      },
      {
        id: 'terms',
        label: 'AI 术语库',
        labelKey: 'ui_2d8168f7',
        hash: '#terms',
        section: 'terms',
        icon: 'terms',
      },
      // 原版导航第 14 项「AI 精翻」（`entry.js:133041` 的
      // `settings-v2-ai-refined-page`）。v0.0.80 曾按「本项目未实现」排除，
      // 但 DESIGN §2772 明确「AI 智能上下文唯一入口是 AI 精翻页」
      // 且 SPEC §4.5 规定「不设会员门槛」⇒ 必须实现。
      {
        id: 'ai-refined',
        label: 'AI 精翻',
        labelKey: 'ui_16434975',
        hash: '#ai-refined',
        section: 'ai_refined',
        icon: 'ai-refined',
      },
    ],
  },
  {
    id: 'convenience',
    title: '便捷操作',
    titleKey: 'ui_60ba69ea',
    items: [
      // ⚠️ **2026-11-28（F-095）**：原版 v2 的「便捷操作」组是
      // 「翻译规则」+「快捷键」——**没有「进阶设置」**（原版全部
      // `advanced.*` 项的 `route` 都是 `"general"`，即进阶项在「基本设置」页里，
      // `options_v2/entry.js:39586-39690`）。
      // ⇒ 我们的「进阶设置」独立路由已删除；进阶项并入「基本设置」。
      {
        id: 'translation-rules',
        label: '翻译规则',
        labelKey: 'ui_7eccf2ff',
        hash: '#translation-rules',
        section: 'rules',
        icon: 'rules',
      },
      {
        id: 'shortcuts',
        label: '快捷键',
        labelKey: 'ui_31e33107',
        hash: '#shortcuts',
        section: 'shortcuts',
        icon: 'shortcuts',
      },
    ],
  },
  {
    id: 'more',
    title: '更多',
    titleKey: 'ui_9b0c6c78',
    items: [
      {
        id: 'import-export',
        label: '导入/导出',
        labelKey: 'ui_7826e023',
        hash: '#import_export',
        section: 'import_export',
        icon: 'import',
      },
      // ⚠️ 2026-12-05（用户裁决）：「开发与调试」（原版导航「开发者设置」，
      // `entry.js:40472` 的 `settings-v2-panel.settings-v2-developer-page`）
      // **不需要复刻到新插件**。已整项移除（导航 + 路由白名单 + HTML section）。
      // 相关内容：开发者模式开关、调试日志、beta 通道。
      {
        id: 'about',
        label: '关于',
        labelKey: 'ui_bed172ef',
        hash: '#about',
        section: 'about',
        icon: 'about',
      },
    ],
  },
]

const ALL_ITEMS = GROUPS.flatMap((g) => g.items)

function icon(name: string, className = ''): SVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg')
  if (className) svg.classList.add(className)
  svg.setAttribute('viewBox', '0 0 16 16')
  svg.setAttribute('width', '16')
  svg.setAttribute('height', '16')
  svg.setAttribute('fill', 'none')
  svg.setAttribute('stroke', 'currentColor')
  svg.setAttribute('stroke-width', '1.4')
  const path = document.createElementNS(SVG_NS, 'path')
  // 原版每项用不同的 16×16 图标；本项目禁区不搬运原插件图标 ⇒ 用通用几何符号
  const d: Record<string, string> = {
    account: 'M8 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-5 6a5 5 0 0 1 10 0',
    settings:
      'M8 2v2m0 8v2M2 8h2m8 0h2M4.2 4.2l1.4 1.4m4.8 4.8 1.4 1.4m0-7.6-1.4 1.4m-4.8 4.8-1.4 1.4M8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z',
    hover: 'M3 2l4 12 2-5 5-2L3 2Z',
    selection: 'M2 3h5v2H2V3Zm7 8h5v2H9v-2ZM4 6h8M6 10h8',
    services: 'M2 4h12M2 8h12M2 12h12',
    ai: 'M8 2l1.6 4.4L14 8l-4.4 1.6L8 14l-1.6-4.4L2 8l4.4-1.6L8 2Z',
    terms: 'M3 3h10v10H3V3Zm2 3h6M5 9h6',
    refined: 'M8 2l2 6 4 2-4 2-2 4-2-4-4-2 4-2 2-6Z',
    rules: 'M2 4h12M2 8h8M2 12h5',
    shortcuts: 'M2 4h12v8H2V4Zm2 2h2m2 0h2m2 0h2M4 9h8',
    import: 'M8 2v8m0 0L5 7m3 3 3-3M2 12h12',
    about: 'M8 2a6 6 0 1 0 0 12A6 6 0 0 0 8 2Zm0 4v4m0 2v.5',
    // 原版 `settings-v2-search-icon` 用的就是放大镜形状（`settings-v2-mobile/search.svg`）
    search: 'M7 2a5 5 0 1 0 0 10A5 5 0 0 0 7 2Zm4 9.5 3 3',
    close: 'M4 4l8 8M12 4l-8 8',
    // 窄屏抽屉开关（原版 `settings-v2-mobile/menu.svg`，同 16×16 三条横线）
    menu: 'M2 4h12M2 8h12M2 12h12',
  }
  path.setAttribute('d', d[name] ?? d.settings)
  svg.appendChild(path)
  return svg
}

function createEl<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag)
  el.className = className
  if (text !== undefined) el.textContent = text
  return el
}

/**
 * 品牌图标（2026-11-27 品牌定稿；2026-12-16 Logo 重设计 v3 定稿）。
 *
 * 沿用 Google Translate 折叠纸张构图：左页右缘外斜 + 右下角向下翻折三角折角，
 * 右页圆角卡错位且左下沿折角裁切；左侧旧化竹黄/褐棕竹简（5 条简牍 + 2 道麻绳，
 * 白 A），右侧宣纸（帘纹/纤维，Google 官方字形 文 #52606e），文上方双重四角星
 * （大星红空心=太阳、小星蓝实心=地球）。内联图形与 icon.svg / icon-16.svg
 * （两者内容完全一致）同几何、同主色，仅按 22px 侧栏尺寸做扁平简化。
 */
function brandMarkIcon(): SVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('viewBox', '0 0 512 512')
  svg.setAttribute('width', '22')
  svg.setAttribute('height', '22')
  svg.setAttribute('aria-hidden', 'true')
  svg.classList.add('settings-v2-brand-icon')

  const add = (tag: 'rect' | 'path' | 'circle', attrs: Record<string, string | number>): void => {
    const node = document.createElementNS(SVG_NS, tag)
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v))
    svg.appendChild(node)
  }

  add('path', {
    d: 'M 274 118 H 440 Q 482 118 482 160 V 416 Q 482 458 440 458 H 266 L 236 380 V 156 Q 236 118 274 118 Z',
    fill: '#f9f0de',
    stroke: '#ddc29b',
    'stroke-width': 10,
  })
  add('path', {
    d: 'M 242 176 H 474',
    fill: 'none',
    stroke: '#d8c4a2',
    'stroke-width': 5,
    opacity: 0.55,
  })
  add('path', {
    d: 'M 242 226 H 474',
    fill: 'none',
    stroke: '#d8c4a2',
    'stroke-width': 5,
    opacity: 0.42,
  })
  add('path', {
    d: 'M 242 276 H 474',
    fill: 'none',
    stroke: '#d8c4a2',
    'stroke-width': 5,
    opacity: 0.55,
  })
  add('path', {
    d: 'M 242 326 H 474',
    fill: 'none',
    stroke: '#d8c4a2',
    'stroke-width': 5,
    opacity: 0.42,
  })
  add('path', {
    d: 'M 242 376 H 474',
    fill: 'none',
    stroke: '#d8c4a2',
    'stroke-width': 5,
    opacity: 0.55,
  })
  add('path', {
    d: 'M 242 416 H 474',
    fill: 'none',
    stroke: '#d8c4a2',
    'stroke-width': 5,
    opacity: 0.42,
  })
  add('path', {
    d: 'M 262 158 C 300 148 344 162 392 152',
    fill: 'none',
    stroke: '#c9b08a',
    'stroke-width': 5,
    'stroke-linecap': 'round',
    opacity: 0.55,
  })
  add('path', {
    d: 'M 262 402 C 300 412 340 398 378 408',
    fill: 'none',
    stroke: '#c9b08a',
    'stroke-width': 5,
    'stroke-linecap': 'round',
    opacity: 0.52,
  })
  add('path', {
    d: 'M 442.06 291.42 L 442.06 274.83 L 362.04 274.83 L 362.04 248.0 L 336.07 248.0 L 336.07 274.83 L 285.0 274.83 L 285.0 291.42 L 386.62 291.42 C 381.19 310.57 369.17 328.65 357.46 342.7 C 336.7 318.12 336.62 310.14 336.62 310.14 L 315.05 310.14 C 315.05 310.14 315.94 322.11 345.06 356.24 C 335.6 365.92 328.42 371.65 328.42 371.65 L 335.05 392.37 C 335.05 392.37 345.06 383.75 357.59 370.46 C 370.15 384.09 386.37 400.47 407.34 420.0 L 420.96 406.37 C 398.51 386.0 382.04 369.83 369.94 356.84 C 386.15 337.65 402.62 313.5 406.1 291.38 L 442.02 291.38 L 442.02 291.42 Z',
    fill: '#52606e',
  })
  add('path', {
    d: 'M 78 46 H 204 Q 230 46 238 68 L 326 380 H 78 Q 40 380 40 342 V 84 Q 40 46 78 46 Z',
    fill: '#4a3422',
  })
  add('rect', { x: 46, y: 46, width: 48, height: 334, rx: 6, fill: '#b99a76' })
  add('rect', { x: 104, y: 46, width: 48, height: 334, rx: 6, fill: '#9d7d59' })
  add('rect', { x: 162, y: 46, width: 48, height: 334, rx: 6, fill: '#947452' })
  add('rect', { x: 220, y: 46, width: 48, height: 334, rx: 6, fill: '#b08f6a' })
  add('rect', { x: 278, y: 46, width: 48, height: 334, rx: 6, fill: '#a1815c' })
  add('rect', { x: 40, y: 46, width: 290, height: 18, fill: '#3d2c1c', opacity: 0.24 })
  add('rect', { x: 40, y: 364, width: 290, height: 18, fill: '#3d2c1c', opacity: 0.26 })
  add('path', {
    d: 'M 36 136 C 100 144 190 144 260 134',
    fill: 'none',
    stroke: '#4d3824',
    'stroke-width': 14,
    'stroke-linecap': 'round',
  })
  add('path', {
    d: 'M 36 356 C 120 364 230 364 322 352',
    fill: 'none',
    stroke: '#4d3824',
    'stroke-width': 14,
    'stroke-linecap': 'round',
  })
  add('circle', { cx: 42, cy: 137, r: 11, fill: '#44301e' })
  add('circle', { cx: 42, cy: 357, r: 11, fill: '#44301e' })
  add('path', { d: 'M 236 380 L 326 380 L 266 458 Z', fill: '#6d4e32' })
  add('path', {
    d: 'M 326 380 L 266 458',
    fill: 'none',
    stroke: '#b99a76',
    'stroke-width': 4,
    opacity: 0.5,
  })
  add('path', {
    d: 'M228.03266331658293 307.0C225.32412060301507 301.96984924623115 223.00251256281408 296.5527638190955 218.16582914572865 284.1708542713568L175.21608040201005 172.54020100502512C170.76633165829145 160.73869346733667 169.60552763819095 157.643216080402 168.63819095477388 153.0H134.9748743718593C134.0075376884422 158.03015075376885 132.45979899497488 162.86683417085428 128.78391959798995 172.54020100502512L86.2211055276382 284.1708542713568C82.73869346733669 293.070351758794 78.86934673366835 301.77638190954775 75.96733668341709 307.0H107.6959798994975C109.24371859296483 298.8743718592965 110.0175879396985 295.97236180904525 113.5 286.6859296482412L121.23869346733669 265.59798994974875H183.14824120603015L190.88693467336685 286.6859296482412C193.01507537688443 292.2964824120603 195.143216080402 300.61557788944725 196.3040201005025 307.0ZM176.18341708542715 243.34924623115577H128.2035175879397L148.32412060301507 186.08291457286433C148.90452261306532 184.34170854271358 148.90452261306532 184.34170854271358 152.0 175.24874371859298C154.1281407035176 181.63316582914572 154.70854271356785 183.95477386934675 155.4824120603015 186.08291457286433Z',
    fill: '#fffdf6',
    stroke: '#fffdf6',
    'stroke-width': 8,
  })
  add('path', {
    d: 'M 346 130 C 351 164 362 175 396 180 C 362 185 351 196 346 230 C 341 196 330 185 296 180 C 330 175 341 164 346 130 Z',
    fill: 'none',
    stroke: '#d9433f',
    'stroke-width': 20,
    'stroke-linejoin': 'round',
  })
  add('path', {
    d: 'M 418 123 C 420.7 141.36 426.64 147.3 445 150 C 426.64 152.7 420.7 158.64 418 177 C 415.3 158.64 409.36 152.7 391 150 C 409.36 147.3 415.3 141.36 418 123 Z',
    fill: '#3f86e0',
  })

  return svg
}

/**
 * 把一个 legacy section 的字段布局改成原版 modern 形态：
 * `.settings-v2-general-row` > `span.settings-v2-general-copy`(strong 标题 + small 说明) + 控件。
 * 证据：options_v2.js:41228-41260；CSS options-v2.css:1303-1318。
 * ⚠️ 控件节点（带 id，由 options.js 绑定）只做移动，不重建。
 *
 * ⚠️ **顺序 bug（2026-11-28 修）**：此前把转换后的卡片 `appendChild` 到
 * `.card-body` **末尾** ⇒ 所有行被甩到该 section 的其它内容（如「更多进阶设置」
 * 折叠）**之后**，视觉上像是被折叠框住了。
 * ⇒ 改为**在第一个行之前插入**（`insertBefore`），保持 legacy 的原始行序。
 */
function modernizeFields(section: HTMLElement): void {
  const card = createEl('div', 'settings-v2-general-card')
  const rows = [...section.querySelectorAll<HTMLElement>(':scope > .card-body > .row')]
  // ⚠️ **记下插入锚点** = card-body 里**最后一个非 `.row` 的子节点**
  // （说明段 / 保存按钮组）—— 它们不会被转换移走 ⇒ 卡片插在它**之前**，
  // 行们就在说明与保存按钮**之间**（原版顺序：说明 → 行们 → 保存按钮）。
  //
  // ⚠️ 不能用「第一个行」或「行的下一个兄弟」当锚点：循环里 `row.remove()`
  //   会把它们脱离 DOM ⇒ `insertBefore` 抛 `NotFoundError` ⇒ 卡片被追加到
  //   card-body 末尾 ⇒ 跑到「保存」按钮**之后**（与原版相反）。
  const body = section.querySelector<HTMLElement>('.card-body')
  const siblings = body ? [...body.children] : []
  const anchor = siblings.filter((el) => !el.classList.contains('row')).at(-1) ?? null
  for (const row of rows) {
    // ⚠️ 有两种行结构（都要支持）：
    //   ① `div.row > label + input`（多数行）
    //   ② `label.row > span + input`（原版网页区开关行，如
    //      `advanced.translate-title`：`options-v2.css:1612`
    //      `.settings-v2-switch-setting > :first-child{flex:1;min-width:0}`）
    // ②里 `row.querySelector('label')` 只查**后代**、返回 `null` ⇒ 此前被
    // `continue` 跳过 ⇒ 它留在 `card-body` 里，而同一张卡的其他行被搬进
    // `settings-v2-general-card` ⇒ `buildGeneralSections` 按收集顺序重排后
    // **行序与原版相反**（真机实测：我方 `same-language-check` 在前，
    // 原版 `translate-title` 在前）。⇒ 行自身是 `<label>` 时以自身为文案源。
    // 行自身是 `<label>` 时（②），文案在它的 `<span>` 子节点里
    // （原版 `<label class="…row"><span><strong>标题</strong><small>说明</small></span>
    // <input type=checkbox></label>`）⇒ 文案源与控件都要按此区分。
    const labelIsRow = row.tagName === 'LABEL'
    const label = labelIsRow
      ? (row.querySelector<HTMLElement>(':scope > span') ?? null)
      : row.querySelector<HTMLElement>('label')
    const hint = row.querySelector<HTMLElement>('.hint')
    const controls = [...row.children].filter(
      (child) => child !== label && child !== hint && child.tagName !== 'H3',
    )
    if (!label || controls.length === 0) continue
    // ⚠️ **保留 `hidden` 属性** —— 原版有「条件显示行」（如悬停翻译的
    // 「鼠标长按延迟」只在触发键 = 长按左键时出现，
    // `options_v2/entry.js:138561`）。此前新建元素没带 `hidden`
    // ⇒ 条件行**永远显示**。
    //
    // ⚠️ 而且 `options.js` 的 `init()` 是**异步**的（要等 config:get），
    // 可能**晚于**本 shell 跑 ⇒ 转换时 `row.hidden` 还是 false。
    // ⇒ 转换完成后**再查一次**当前触发键，把条件行状态补上。
    const modernRow = modernizeRow(row)
    card.appendChild(modernRow)
  }
  if (!body || card.childElementCount === 0) return
  // 插在锚点（说明段 / 保存按钮组）**之前** ⇒ 行们在它们中间。
  if (anchor && anchor.parentElement === body) body.insertBefore(card, anchor)
  else body.appendChild(card)
}
/**
 * 读「插件外观」偏好（`settingsPageTheme`：`auto` / `light` / `dark`）。
 *
 * ⚠️ options-modern 的 shell 与 options 页是**两个 bundle**（`options-modern-shell.js`
 * 与 `options.js`）⇒ 读不到对方的内存态 ⇒ 这里用 `localStorage` 做**一次性传递**
 * （options 页读到配置后写进来，shell 读走）。
 * 原版把该偏好放 `localStorage["side-panel-theme"]`（`options_v2/entry.js:41290-41322`）
 * ⇒ 本项目的做法与原版的**存储位置一致**，只是键名不同。
 */
function readSettingsPageTheme(): 'auto' | 'light' | 'dark' {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.settingsPageTheme)
    return raw === 'light' || raw === 'dark' ? raw : 'auto'
  } catch {
    return 'auto'
  }
}

/**
 * 把「插件外观」落到 `html[data-settings-v2-theme]`。
 *
 * @param preference `auto`（跟随系统）/ `light` / `dark`。
 */
export function applySettingsPageTheme(preference: 'auto' | 'light' | 'dark'): void {
  const dark =
    preference === 'dark' ||
    (preference !== 'light' &&
      (window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false))
  document.documentElement.dataset.settingsV2Theme = dark ? 'dark' : 'light'
}

function buildShell(): void {
  // 原版 modern 主题由 `html[data-settings-v2-theme]` 决定（options-v2.css:1264-1284），
  // 取值来自**用户设置的「插件外观」**（`settingsPageTheme`：`auto` / `light` / `dark`，
  // 出厂 `auto`）—— 原版 `options_v2/entry.js:41290-41322` 的三选一。
  // ⚠️ 原版把它存在 `localStorage`，本项目放**用户设置**（settingsPageTheme）⇒
  // 由 options 页读到配置后写进 `localStorage` 传递（见 `readSettingsPageTheme()`）。
  applySettingsPageTheme(readSettingsPageTheme())
  const appShell = document.querySelector<HTMLElement>('.app-shell')
  if (!appShell || document.querySelector('.settings-v2-shell')) return
  const oldSidebar = appShell.querySelector('aside.sidebar')
  const main = appShell.querySelector('main.content')
  if (!oldSidebar || !main) return

  // 外壳容器
  const shell = createEl('div', 'settings-v2-shell')
  const sidebar = createEl('aside', 'settings-v2-sidebar')
  sidebar.id = 'mt-settings-v2-navigation'
  const sidebarContent = createEl('div', 'settings-v2-sidebar-content')

  // 品牌行（2026-11-27 品牌定稿：主名「象译」+ 副标题「翻页通事」）
  const brandRow = createEl('div', 'settings-v2-sidebar-brand-row')
  const brand = createEl('span', 'settings-v2-brand')
  // 用本扩展自己的图标（旧化竹黄竹简 A + 宣纸卡 Google 字形 文 + 红空心/蓝实心双重四角星），不再用通用的齿轮。
  const brandIcon = brandMarkIcon()
  brand.appendChild(brandIcon)
  const brandText = createEl('span', 'settings-v2-brand-copy')
  brandText.appendChild(createEl('strong', '', '象译'))
  brandText.appendChild(createEl('small', '', '翻页通事'))
  brand.appendChild(brandText)
  brandRow.appendChild(brand)
  brandRow.appendChild(createEl('span', 'settings-v2-sidebar-version', `v${manifestVersion()}`))
  sidebarContent.appendChild(brandRow)

  // 搜索框（打开搜索对话框）。
  //
  // 原版证据（`recovery-v1.35.4-unpack/original-1354/options_v2.js:4565508`）：
  // ```js
  // c("button",{class:"settings-v2-search",type:"button","aria-keyshortcuts":U,
  //   onClick:()=>{k(!0),vl(t,"extension_click","search:open")},
  //   children:[
  //     c("span",{class:"settings-v2-search-copy",
  //       children:[c(H2,{class:"settings-v2-search-icon"}),c("span",{children:N})]}),
  //     c("kbd",{class:"settings-v2-search-shortcut","aria-hidden":"true",children:L})]})
  // ```
  // 其中 `N = T("searchPlaceholder")` ⇒ 文案是「搜索」（两字），**不是**「搜索设置」；
  // `L` = `Kl()?"⌘K":"Ctrl K"`（mac ⇒ ⌘K）；`U` = `Kl()?"Meta+K":"Control+K"`。
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)
  const search = createEl('button', 'settings-v2-search')
  search.type = 'button'
  search.setAttribute('aria-keyshortcuts', isMac ? 'Meta+K' : 'Control+K')
  const copy = createEl('span', 'settings-v2-search-copy')
  copy.appendChild(icon('search', 'settings-v2-search-icon'))
  copy.appendChild(createEl('span', '', t('ui_4b7e91c3')))
  search.appendChild(copy)
  const kbd = createEl('kbd', 'settings-v2-search-shortcut', isMac ? '⌘K' : 'Ctrl K')
  kbd.setAttribute('aria-hidden', 'true')
  search.appendChild(kbd)
  search.addEventListener('click', () => openSearch())
  sidebarContent.appendChild(search)

  // 分组导航
  const navWrap = createEl('div', 'settings-v2-sidebar-navigation')
  const nav = createEl('nav', 'settings-v2-nav')
  for (const group of GROUPS) {
    const section = createEl('section', 'settings-v2-nav-group')
    section.dataset.navGroup = group.id
    section.appendChild(createEl('h2', '', t(group.titleKey)))
    for (const item of group.items) {
      const link = createEl('a', 'settings-v2-nav-item')
      link.setAttribute('href', item.hash)
      link.setAttribute('data-nav-id', item.id)
      link.setAttribute('data-section-target', item.section)
      const iconEl = icon(item.icon)
      iconEl.classList.add('settings-v2-nav-icon')
      link.appendChild(iconEl)
      link.appendChild(createEl('span', '', t(item.labelKey)))
      link.addEventListener('click', (event) => {
        event.preventDefault()
        activate(item.section!, item.hash)
      })
      section.appendChild(link)
    }
    nav.appendChild(section)
  }
  navWrap.appendChild(nav)
  sidebarContent.appendChild(navWrap)
  sidebar.appendChild(sidebarContent)

  /*
   * 窄屏（≤640px）顶栏 + 抽屉遮罩（2026-12-01 · F-126）。
   *
   * 原版证据 `options_v2.js:4563400-4564800`（`UPe` 同层的 shell 渲染）：
   * ```jsx
   * c("header", {class:`settings-v2-mobile-header${ee?" is-directory":""}`}, [
   *   c("a", {class:"settings-v2-mobile-brand", ...}, [logo, 品牌名, 版本号]),
   *   c("div", {class:"settings-v2-mobile-actions"}, [
   *     c("button", {class:"settings-v2-mobile-action", "aria-keyshortcuts":U,
   *       onClick:()=>{k(!0)}}, [搜索图标]),
   *     !P && c("button", {class:"settings-v2-mobile-action",
   *       "aria-controls":"settings-v2-navigation","aria-expanded":w,
   *       onClick:()=>A(re=>!re)}, [菜单图标])])])
   * c("button", {class:"settings-v2-mobile-backdrop",
   *   "aria-label":关闭, onClick:()=>A(!1)})
   * ```
   * 配套 CSS `options-v2.css`（`@media (max-width: 640px)` 块）：
   *   `.settings-v2-shell { display: block }`
   *   `.settings-v2-sidebar { position: fixed; z-index: 3; top: 56px; right: 0;
   *     width: 240px; max-width: calc(100vw - 48px); height: calc(100dvh - 56px);
   *     visibility: hidden; transform: translateX(100%);
   *     transition: transform .2s ease, visibility 0s linear .2s; }`
   *   `.settings-v2-shell.is-mobile-navigation-open .settings-v2-sidebar
   *     { visibility: visible; transform: translateX(0) }`
   *   `.settings-v2-mobile-header, .settings-v2-mobile-backdrop { display: none }`
   *   `(max-width:640px)` 内改为 `display: flex` / `display: block`
   *   `.settings-v2-sidebar .settings-v2-brand, .settings-v2-sidebar .settings-v2-search
   *     { display: none }`  ← 窄屏隐藏侧栏里的品牌与搜索（改由顶栏提供）
   *   `.settings-v2-main { display: block; padding: 18px 16px 24px }`
   *
   * ⚠️ 缺了这套规则时（v0.0.115 及以前）窄窗口下仍是「210px 栅格侧栏 + 内容」，
   *   内容列被挤到 ~33px 宽 ⇒ 文字竖排、卡片高度剧烈变化（实测
   *   `.theme-preview-text` 宽 33px / 高 694px，打开搜索改为 48px / 448px，
   *   整页 3019→3901px 反复重排）= 用户报告的「移动鼠标屏幕抖动」，
   *   侧栏压住内容 = 「菜单与配置页消失」。
   */
  const mobileHeader = createEl('header', 'settings-v2-mobile-header')
  // 原版是 `c("a",{class:"settings-v2-mobile-brand", href: I ? X.BASE_SITE : void 0})`
  // —— 仅会员态才带 href。本项目不搬运原插件站点地址 ⇒ 保持无 href 的 `<a>`（DOM 同构）。
  const mobileBrand = createEl('a', 'settings-v2-mobile-brand')
  mobileBrand.appendChild(brandMarkIcon())
  mobileBrand.appendChild(createEl('span', '', '象译'))
  mobileBrand.appendChild(createEl('span', 'settings-v2-sidebar-version', `v${manifestVersion()}`))
  const mobileActions = createEl('div', 'settings-v2-mobile-actions')
  const mobileSearch = createEl('button', 'settings-v2-mobile-action')
  mobileSearch.type = 'button'
  mobileSearch.setAttribute('aria-label', t('ui_4b7e91c3'))
  mobileSearch.setAttribute('aria-keyshortcuts', isMac ? 'Meta+K' : 'Control+K')
  mobileSearch.appendChild(icon('search'))
  mobileSearch.addEventListener('click', () => openSearch())
  const mobileMenu = createEl('button', 'settings-v2-mobile-action')
  mobileMenu.type = 'button'
  mobileMenu.setAttribute('aria-label', t('ui_138c9372'))
  mobileMenu.setAttribute('aria-controls', 'mt-settings-v2-navigation')
  mobileMenu.setAttribute('aria-expanded', 'false')
  mobileMenu.appendChild(icon('menu'))
  mobileActions.appendChild(mobileSearch)
  mobileActions.appendChild(mobileMenu)
  mobileHeader.appendChild(mobileBrand)
  mobileHeader.appendChild(mobileActions)
  const mobileBackdrop = createEl('button', 'settings-v2-mobile-backdrop')
  mobileBackdrop.type = 'button'
  mobileBackdrop.setAttribute('aria-label', t('ui_6cf3978a'))
  const setNavOpen = (open: boolean): void => {
    shell.classList.toggle('is-mobile-navigation-open', open)
    mobileMenu.setAttribute('aria-expanded', open ? 'true' : 'false')
  }
  mobileMenu.addEventListener('click', () => {
    setNavOpen(!shell.classList.contains('is-mobile-navigation-open'))
  })
  mobileBackdrop.addEventListener('click', () => setNavOpen(false))
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && shell.classList.contains('is-mobile-navigation-open')) {
      setNavOpen(false)
    }
  })
  // 原版窄屏点导航后自动收起抽屉（`ie(()=>{…A(!1)},[路由])` 的等价行为）。
  sidebar.addEventListener('click', (event) => {
    if ((event.target as Element | null)?.closest('.settings-v2-nav-item')) setNavOpen(false)
  })

  shell.appendChild(mobileHeader)
  shell.appendChild(mobileBackdrop)
  shell.appendChild(sidebar)

  // 内容列：把所有页面搬进来（保留 options.js 的绑定）。
  //
  // ⚠️ 2026-12-02（用户要求「按原版 section 组织」）：**页面 ≠ 分区**。
  // 原版一个页面的结构是两层：
  //   `div.settings-v2-panel.settings-v2-<page>-page`        ← 页面容器
  //     `section.settings-v2-section[data-settings-target]`  ← 页内分区（可多张）
  // 证据：`options_v2/entry.js:116420`（shortcuts）`136571`（rules）
  //      `120096`（about）`41190`（general）。
  // 我们此前把 legacy 的 `section.card.section` **既当页面又当分区**，
  // 导致页内无法再放原版那种 `section.settings-v2-section`
  // （`activate()` 会把所有 `section.settings-v2-section` 当成页面来隐藏）。
  // ⇒ 这里分成两层：外层 `div.settings-v2-panel`（承载 `data-section`，
  //   由 `activate()` 控制显隐），原 `section.card.section` 变成内层分区容器。
  const mainEl = createEl('main', 'settings-v2-main')
  const column = createEl('div', 'settings-v2-content-column')
  const pages = [...main.querySelectorAll<HTMLElement>('section.card.section')]
  for (const page of pages) {
    const panel = createEl('div', 'settings-v2-panel')
    panel.dataset.section = page.dataset.section ?? ''
    panel.hidden = true
    // 原版页面类名：`settings-v2-<page>-page`（rules / about / shortcuts …）。
    // ⚠️ 2026-12-09（F-345）：`data-section` 的值不一定等于原版类名里的词。
    //   原版真机 + `options_v2.js` 取证：
    //     `mouse_hover`          → `settings-v2-hover-page`（不是 mouse-hover-page）
    //     `selection_translation`→ `settings-v2-selection-page`（不是 selection-translation-page）
    //   此前直接用 `data-section` 拼 ⇒ 悬停页 panel 类名与原版不符。
    const sectionId = page.dataset.section ?? ''
    const PAGE_CLASS_ALIAS: Record<string, string> = {
      mouse_hover: 'hover',
      selection_translation: 'selection',
      // 原版 `options_v2.js` 的 AI 专家页容器是
      // `div.settings-v2-panel.settings-v2-ai-assistant-page`（真机取证）。
      ai: 'ai-assistant',
    }
    if (sectionId) {
      const alias = PAGE_CLASS_ALIAS[sectionId] ?? sectionId.replace(/_/g, '-')
      panel.classList.add(`settings-v2-${alias}-page`)
    }
    // ⚠️ 2026-12-12（F-357）：原版**这两个页的 panel 根自带**
    //   `data-settings-target`（`options_v2/entry.js:4033113` AI 专家页
    //   `ai-assistant.catalog`、`:4128294` 术语库页 `terms.catalog`），
    //   而搜索注册表 `l3` 里有**同名条目** ⇒ 点搜索要能定位到**整页**。
    //   此前我们只把 `terms.catalog` 写在 `card-head` 的 `h2` 上 ⇒
    //   分组时 `card-head` 被整块丢弃（`general-layout.ts` 的
    //   `legacy.replaceChildren(...keep)` 里 `continue` 掉）⇒
    //   **运行时 DOM 里没有这个 target** ⇒ 搜「AI 术语库」点了没反应。
    //   ⇒ 按原版结构挂到 panel 根。
    const PANEL_ROOT_TARGET: Record<string, string> = {
      ai: 'ai-assistant.catalog',
      terms: 'terms.catalog',
    }
    const panelTarget = PANEL_ROOT_TARGET[sectionId]
    if (panelTarget) panel.dataset.settingsTarget = panelTarget
    // 页面级标题（`card-head`）在原版**不存在** —— 原版页面容器里直接是分区，
    // 标题由每个分区的 `header > h2` 提供。这里保留 `card-head` 但只在
    // 「页面没有页内分区」时显示（见 `promotePageHead`）。
    modernizeFields(page)
    panel.appendChild(page)
    column.appendChild(panel)
  }
  // ⚠️ **先把 column 挂进 mainEl** —— 否则下面的 `buildGeneralSections`
  // 里的 `document.getElementById('cache-clear')` 找不到（section 已被搬出
  // 原 `main`，但 column 还没进 document ⇒ 整棵树脱离文档）。
  mainEl.appendChild(column)

  // ⚠️ **先把外壳挂进 document** —— 下面的 `buildGeneralSections` 要用
  // `document.getElementById('cache-clear')` 找按钮节点（`options.js` 的
  // `init()` 在 await 之后也要用它）。若此时外壳还挂在内存里 ⇒ 整棵树
  // 脱离 document ⇒ `getElementById` 全部落空。
  shell.appendChild(mainEl)
  appShell.replaceChildren(shell)
  oldSidebar.remove()
  main.remove()

  // ⚠️ **快捷键分区按原版拆成 3 张卡片**（v0.0.87 · F-098）。
  // 原版 v1.35.4 的快捷键路由有 3 个 section（`options_v2/entry.js:116417-116570`）：
  // 「通用操作」/「悬停翻译」/「网页与字幕」—— 每组一张卡片。
  //
  // ⚠️ `modernizeFields` 会把所有 `.row` 搬进**同一个**卡片 ⇒ 组标题与行分离、
  //   顺序错乱（症状：同一个快捷键在页面上出现两次）⇒ 这里按 `data-v2-card`
  //   标记**重建**成 3 张卡片。
  /** 按页面 id 取该页面内部的 legacy 分区根（`data-section` 已上移到页面容器）。 */
  // ⚠️ 2026-12-05（F-183）：选择器曾是 `> .card.section`，但 HTML 里
  // `<section class="section" id="general" data-section="general">` **没有 `.card` 类**
  // （只有部分页面有）⇒ `pageRoot('general')` 返回 undefined ⇒
  // `buildGeneralSections()` 整段不执行 ⇒ **基本设置页 8 张卡片全部不组装**
  // （真机实测：只有 1 个 section「通用偏好」、3 行；原版是 8 张卡片）。
  // 改为不要求 `.card`，用 `:scope > section` 取直接子 section。
  const pageRoot = (id: string): HTMLElement | undefined =>
    column.querySelector<HTMLElement>(
      `.settings-v2-panel[data-section="${id}"] > section.section[data-section="${id}"]`,
    ) ??
    column.querySelector<HTMLElement>(
      `.settings-v2-panel[data-section="${id}"] > section.section`,
    ) ??
    undefined
  const shortcutsSection = pageRoot('shortcuts')
  if (shortcutsSection) {
    // 卡片标题与说明（`locales/zh-CN.json`；D-218 起 `page-subtitle` 标题改为
    // 「页面翻译」——本项目不支持字幕，`ui_24722b0e` 已登记有意差异）：
    //   `settingsV2.shortcuts.common` = 常用操作
    //   `settingsV2.shortcuts.pageSubtitle` = 页面翻译（原版：页面与字幕）
    //   `settingsV2.shortcuts.hover` = 悬停翻译
    // ⚠️ 原版第 3、5 张卡是「圈选翻译」（图片/区域 ⇒ §3.2 排除）与
    //   「指定翻译服务」（D-218 已实现：静态 `section[data-settings-target=
    //   "shortcuts.services"]` 放在 `.card-body` 外的 sibling，由 options.js 动态渲染）。
    // ⚠️ 2026-12-02：**顺序照原版真实渲染顺序**（真机实测 `section.settings-v2-section`
    // 文档顺序）：common → hover → (area) → page-subtitle → services。
    // 搜索注册表 `l3` 里的顺序（area → page-subtitle → services）是**条目表顺序**，
    // 不等于页面渲染顺序 —— 以渲染为准。括起的两个属 SPEC §3.2 排除。
    rebuildCardsByMarker(shortcutsSection, [
      {
        key: 'shortcuts.common',
        title: t('ui_4d7295f9'),
        description: t('ui_29428908'),
      },
      {
        key: 'shortcuts.hover',
        title: t('ui_27119a21'),
        description: t('ui_008465b5'),
      },
      {
        key: 'shortcuts.page-subtitle',
        title: t('ui_24722b0e'),
        description: t('ui_18e32b07'),
      },
    ])
  }

  // ⚠️ **划词翻译的「触发方式」改成原版的 3 张大卡片单选**
  // （`options_v2/entry.js:126362-126392`；CSS `options-v2.css:902-908`）。
  // 原生 `<select id="sel-trigger">` 降级为隐藏的同步载体。
  const selModeGrid = document.getElementById('sel-mode-grid')
  const selTrigger = document.getElementById('sel-trigger') as HTMLSelectElement | null
  if (selModeGrid && selTrigger) {
    buildSelectionModeGrid(
      selModeGrid,
      selTrigger,
      document.getElementById('sel-shortcut') as HTMLSelectElement | null,
      document.getElementById('sel-shortcut-row'),
    )
  }
  // 原版 details 里的三个下拉都是**自绘 compact trigger**
  // （`options-v2.css:912`：`min-height:29px; padding:4px 8px`，实测 82×29 / 124×29）。
  // 我方 HTML 是原生 `<select>`（37 高）⇒ 换成组件，原生节点降级为隐藏载体。
  // ⚠️ v0.0.164：`mh-service`（悬停页「服务」选择器）此前**没被包装** ⇒
  //   原生 `<select>` 直接露在界面上（实测 `display:block`、37 高），
  //   而原版是自绘 `div.settings-v2-service-select`（554×34）。
  // ⚠️ 2026-12-07（F-320）：加入 `mh-trigger-shortcut`（快捷键页「按住按键翻译」的
  //   按键下拉）。原版这一行的下拉是自绘 `tn` 组件，**只显示当前选中的一项**；
  //   我方此前是裸 `<select>` ⇒ 所有 `<option>` 文本都会泄漏进行文本
  //   （实测「不做任何事情不做任何事情+ Ctrl 翻译/还原该段」），
  //   而原版是「不做任何事情」。与 F-319 同源（隐藏载体污染行文本）。
  //   包装后原生 select 被 `hidden` 并替换为自绘 trigger，文本只剩选中项。
  // ⚠️ 2026-12-12（F-358）：`mh-trigger-shortcut` **从本循环移除** ——
  //   ① 它的选项要等设置加载完才填得上（这里 options 还是空的）
  //      ⇒ 早包装会得到空 items（下拉里一个选项都没有）；
  //   ② 它的形态按原版是**非 compact**（`options-v2.css:1418-1419`），
  //      而本循环硬编码 `variant: 'compact'`。
  //   ⇒ 改由 `options/index.ts` 的 `fillMouseHoverSettings` 在填完选项后包装
  //   （见该文件 F-358 注释）。
  for (const id of ['sel-icon-style', 'sel-icon-mode', 'sel-shortcut']) {
    const select = document.getElementById(id) as HTMLSelectElement | null
    if (!select || select.dataset.settingsSelectCarrier === '1') continue
    // 原版 `tn` 的 `aria-label` 是**可见标题**（划词图标 / 图标触发结果方式 / 快捷键），
    // 不是 id。
    const rowLabel =
      select
        .closest('.settings-v2-selection-setting-row')
        ?.querySelector('span')
        ?.textContent?.trim() || id
    const handle = createSettingsSelect(
      {
        variant: 'compact',
        ariaLabel: rowLabel,
        items: [...select.options].map((o) => ({
          value: o.value,
          label: o.textContent?.trim() ?? o.value,
          disabled: o.disabled,
        })),
        value: select.value,
        onChange: () => select.dispatchEvent(new Event('change', { bubbles: true })),
      },
      select,
    )
    select.hidden = true
    select.setAttribute('aria-hidden', 'true')
    select.style.display = 'none'
    select.dataset.settingsSelectCarrier = '1'
    // ⚠️ 2026-12-07（F-320）：`hidden` / `display:none` **都不影响 textContent** ——
    //   被包装的 `<select>` 仍把全部 `<option>` 文本贡献给父节点 ⇒ 行文本泄漏成
    //   「不做任何事情＋Ctrl＋Alt＋Shift＋直接翻译该段＋自定义快捷键」
    //   （真机实测），而原版自绘 `tn` 只显示选中项。
    //   把 option 文本清空（`value` 保留，脚本读写照常），文本贡献随之消失。
    //   —— 与 F-319（划词「原文与目标语言相同时」）同一个根因。
    for (const option of Array.from(select.options)) {
      option.textContent = ''
      option.removeAttribute('data-i18n')
    }
    select.parentElement?.insertBefore(handle.element, select)
  }

  // 悬停页「翻译服务」：与 popup 的服务下拉统一风格（图标 + 分组 + compact）。
  // ⚠️ 2026-12-15：此前这里是「default 变体、只插 trigger 不隐藏原生 select」的
  //   独立实现 ⇒ ① 出现两个下拉（用户截图）；② 与 popup 风格不一致。
  //   现在统一交给 `enhanceServiceSelect()`；服务列表是异步填充的，
  //   `options/index.ts` 在 `fillSceneServiceSelect()` 之后会再次调用它刷新 items。
  {
    const select = document.getElementById('mh-service') as HTMLSelectElement | null
    if (select) enhanceServiceSelect(select, 'mh-service')
  }

  // ⚠️ **「基本设置」按原版 v2 的卡片结构重组**（2026-11-28 · ALIGNMENT F-095）。
  //
  // 原版 v1.35.4 的默认设置页是 modern（v2）布局，其「基本设置」路由由
  // **8 张 section 卡片**组成（通用偏好 / 阅读方式 / 译文样式 / 段落与加载 /
  // 翻译范围 / 连续翻译 / 规则与例外 / 高级选项）——
  // **原版没有独立的「进阶设置」路由**，进阶项就在基本设置页里
  // （`options_v2/entry.js:134474-135000`；导航项清单 `:39586-39690`
  // 里 `route: "general"` 覆盖了全部 `advanced.*` 项）。
  //
  // ⇒ 我们把 legacy 的 `general` + `advanced` 两个 section 的行，
  //   按 `data-v2-card` 标记重新组装成原版的卡片；`advanced` 侧栏项删除。
  const generalSection = pageRoot('general')
  // ⚠️ v0.0.87（F-098）：进阶项的**行已直接搬进 general section**（HTML 层），
  // 不再有独立的 `#advanced` section ⇒ 这里只需重组 general。
  const advancedSection = pageRoot('advanced')
  if (generalSection) {
    buildGeneralSections(generalSection, advancedSection ?? null, {
      readingMode: (document.getElementById('s-mode') as HTMLSelectElement | null)?.value ?? 'dual',
      translationArea:
        (document.getElementById('s-area') as HTMLSelectElement | null)?.value ?? 'main',
      onReadingModeChange: (value) => {
        const select = document.getElementById('s-mode') as HTMLSelectElement | null
        if (!select) return
        select.value = value
        select.dispatchEvent(new Event('change', { bubbles: true }))
      },
      onAreaChange: (value) => {
        const select = document.getElementById('s-area') as HTMLSelectElement | null
        if (!select) return
        select.value = value
        select.dispatchEvent(new Event('change', { bubbles: true }))
      },
    })
  }

  /*
   * 原版这些路由都是**多张卡片**，本项目 HTML 里行齐全但集中在单个 `card-body`
   * （只有一张 `h2`）⇒ 按原版分组重建。卡片标题逐字照抄原版
   * `options_v2.js` 对应 section（中文取自 `locales/zh-CN.json`）。
   *
   * ⚠️ **只列 SPEC 要求实现的卡片**（§3.2 排除项即便原版有也不出空壳）：
   *   - 「账户信息」= 登录与会员 ⇒ 不做；
   *   - 「账户同步」「Google Drive」= 登录/云同步 ⇒ 不做；
   *   - 「帮助与反馈」「联系与社区」= 问题反馈/咨询客服 ⇒ 不做；
   *   - 快捷键「圈选翻译」= 图片/区域翻译 ⇒ 不做；
   *   - 快捷键「指定翻译服务」= 已实现（D-218，见 `shortcutsSection` 注释）。
   */
  const selectionSection = pageRoot('selection_translation')
  if (selectionSection) {
    groupSectionCards(
      selectionSection,
      [
        {
          key: 'selection-translation.title',
          title: t('ui_2d1828de'),
          description: t('ui_bf6447f6'),
        },
        {
          key: 'selection-translation.service',
          title: t('ui_0e785211'),
          // 2026-12-16 用户要求：新插件划词翻译必须支持全部服务（免费引擎 +
          // 内置大模型 + 自定义大模型）。原版「仅支持内置大模型服务，不支持
          // 非大模型或自定义 AI 模型」的限制文案不适用于本项目 ⇒ 改回中性说明
          // （复用 legacy 同句文案，随 22 种语言本地化）。
          description: t('ui_4b9c2e58'),
        },
        { key: 'selection-translation.usage', title: t('ui_874a41b3') },
        { key: 'selection-translation.rules', title: t('ui_95676f2e') },
        { key: 'selection-translation.result', title: t('ui_4f428085') },
      ],
      'scene',
    )
  }

  const hoverSection = pageRoot('mouse_hover')
  if (hoverSection) {
    // ⚠️ 必须在 `groupSectionCards` **之前**替换：分组会把行搬进新卡片节点，
    //   搬动过程中 `document.getElementById` 仍能找到（节点仍在文档里），
    //   但分组后的 `select` 已被 `modernizeRow` 重跑覆盖，替换会丢。
    //   原版两个下拉都是自绘 trigger（`div.select.is-compact` >
    //   `button.select-trigger`，`options-v2.css:961-962`；实测 157x32 / 100x32）。
    // ⚠️ 用 `createSettingsSelect` 而非 `createSelectReplacement`：
    //   后者会把原生 `<select>` **从原位置搬走**收进自己的根节点，
    //   于是 `document.getElementById('mh-trigger')` 与 `options.js` 里
    //   `el('mh-trigger').addEventListener(...)` 全部落空 —— 实测该元素
    //   直接从文档里消失（`allSelects` 只剩 mh-effect），整页初始化中断。
    //   `createSettingsSelect(config, select)` 只把 `select` 隐藏并留在原处。
    for (const id of ['mh-trigger', 'mh-effect']) {
      const select = document.getElementById(id) as HTMLSelectElement | null
      if (!select || select.dataset.settingsSelectCarrier === '1') continue
      const handle = createSettingsSelect(
        {
          variant: 'compact',
          ariaLabel: id,
          items: [...select.options].map((o) => ({
            value: o.value,
            label: o.textContent?.trim() ?? o.value,
            disabled: o.disabled,
          })),
          value: select.value,
          onChange: () => select.dispatchEvent(new Event('change', { bubbles: true })),
        },
        select,
      )
      // 原生 select 保留在文档里作同步载体（`options.js` 按 id 绑定），
      // 但必须隐藏 —— `createSettingsSelect` 只负责读写同步，不隐藏。
      select.hidden = true
      select.setAttribute('aria-hidden', 'true')
      select.style.display = 'none'
      select.dataset.settingsSelectCarrier = '1'
      select.parentElement?.insertBefore(handle.element, select)
      // 隐藏载体 option 文案不得泄漏进悬停行 `textContent`（原版无原生 select）；
      // 原标签缓存到 `data-imt-option-label` 供 macOS 按键符号格式化 / 克隆复用。
      for (const option of Array.from(select.options)) {
        const label = option.textContent?.trim()
        if (label) option.dataset.imtOptionLabel = label
        option.textContent = ''
        option.removeAttribute('data-i18n')
      }
    }
    groupSectionCards(
      hoverSection,
      [
        {
          key: 'mouse_hover.title',
          title: '悬停翻译',
          description:
            '按住指定按键并鼠标悬停段落，即可翻译当前段落。该功能默认未启用，可用于替代划词翻译，也可强制翻译未被自动识别的内容。',
        },
        { key: 'mouse_hover.service', title: '翻译服务' },
        { key: 'mouse_hover.usage', title: '使用方式' },
      ],
      'scene',
    )
  }

  // ⚠️ 2026-12-03（F-153）：导入/导出页的 HTML 已直接按原版
  //   `div.settings-v2-import-export-page` > `section.settings-v2-import-export-section`
  //   写好（无 `.card-body`）⇒ 不走 `groupSectionCards`（否则会重包并丢 header），
  //   拆壳由下方通用 panel 清理循环处理（legacy → display:contents）。

  // ⚠️ 2026-12-03（同 F-135）：**把剩余页的 legacy `section.card.section` 包装也拆掉**。
  //   原版每一页的 panel 直接子节点是 `section.settings-v2-section`（宽 732）；
  //   留在 `.card-body`（`padding:20px 22px 24px`）里会被削成 688，
  //   并且整页多一层原版没有的外壳（探针实测：翻译服务 732×817 的整块）。
  //   `groupSectionCards` 已在自身收尾处理了它负责的页；这里补齐其余页
  //   （翻译服务 / AI 专家 / AI 术语库 / 关于等）。
  for (const panel of column.querySelectorAll<HTMLElement>('.settings-v2-panel[data-section]')) {
    const legacy = panel.querySelector<HTMLElement>(':scope > section.card.section')
    if (!legacy) continue
    const body = legacy.querySelector<HTMLElement>('.card-body')
    if (!body) {
      // 导入/导出页：没有 legacy `.card-body`，HTML 已是原版子 section 结构
      // （`section.settings-v2-import-export-section`）。保留 legacy 节点以维持
      // `#import_export` 锚点，但去壳并设 `display:contents`：其子 section 直接
      // 成为 panel（原版 `.settings-v2-import-export-page` flex 列）的子节点，
      // 否则通用 `.settings-v2-panel[data-section] > .card.section{display:block}`
      // 会压掉页根 `display:flex; gap:32` ⇒ 三段贴合、标题贴上一节（实测 0px）。
      legacy.classList.remove('card', 'section')
      legacy.classList.add('settings-v2-contents')
      continue
    }
    // ⚠️ **保留 legacy 节点本身**（F-143）：它带 `id` / `data-section`，
    //   是 `options.js` 的 `getElementById` 与地址栏深链（`#services`）的锚点。
    //   此前 `legacy.replaceWith(frag)` 把 10 个页面的 id 全弄丢
    //   （实测「关于」页 `#about` 消失 ⇒ 深链不再高亮）。
    const keep = [...body.children]
    // 分区级标题（card-head）原版没有 ⇒ 丢弃。
    legacy.querySelector<HTMLElement>(':scope > .card-head')?.remove()
    legacy.replaceChildren(...keep)
    legacy.classList.remove('card')
    // ⚠️ F-155：原版这些页的 panel **直接子节点**就是各 section
    //   （翻译服务页是 `<h2>` + `details` + `div` …，`entry.js:121766-122010`）。
    //   留着 `section.section` 外壳会多一层盒子（实测该页整块 761 单段，
    //   原版是 27/444/47/54/230/… 平级）。`display:contents` 让子树直接参与
    //   panel 布局，节点本身保留以维持 `id` / `data-section` 锚点。
    legacy.classList.add('settings-v2-contents')
  }

  // ⚠️ 2026-12-02：**「关于」页不再走 `groupSectionCards`**。
  // 原版该页是 `div.settings-v2-about-page` 下 3 张自带 header 的
  // `section.settings-v2-about-section`（`options_v2/entry.js:120096-120443`），
  // HTML 里已按此结构摆好（brand / runtime / privacy）。
  // 若再交给 `groupSectionCards`，它会用 `section.settings-v2-card-group`
  // 重新包一层 ⇒ 多出原版没有的标题层级。

  // 分组完成后通知 `options.js` 重新同步「缓存与隐私」等后绑定控件
  // （事件委托已覆盖点击/切换，这里只补初始勾选态）。
  document.dispatchEvent(new CustomEvent('settings-v2-card-grouped'))

  // 首屏：按 hash / 默认 basic-page（general）
  const initial = ALL_ITEMS.find((i) => i.hash === location.hash && i.section)
  activate(initial?.section ?? 'general', initial?.hash ?? '#general', false)
  // ⚠️ `options.js` 的 `init()` 是异步的（要等 `config:get`）⇒ 它的
  // 「条件显示行」状态可能**晚于**本次转换 ⇒ 这里再触发一次同步。
  // （转换时若 `row.hidden` 已是 true，`modernizeFields` 已带过来。）
  window.setTimeout(() => {
    document.dispatchEvent(new CustomEvent('imt-refresh-conditional-rows'))
  }, 0)
  window.addEventListener('hashchange', () => {
    // ⚠️ 用 `parseRouteTarget` 剥掉 `?target=` 再匹配，否则带 target 的 hash
    //   全等匹配不上任何导航项 ⇒ 分区不切换（原版靠 React 重挂载，无此问题）。
    const { route } = parseRouteTarget(location.hash)
    const item = ALL_ITEMS.find((i) => i.hash === route && i.section)
    if (!item?.section) return
    // ⚠️ **只为「用户直接改地址栏 / 点侧栏链接」切换分区**。
    //   若该分区**已经是**当前分区就**什么都不做** —— 否则 `navigateToTarget()`
    //   先 `activate()` 再落地后，浏览器迟到的 `hashchange` 会再跑一次
    //   `activate()`，把刚拿到的焦点冲掉（实测：高亮在、`activeElement` 回到
    //   `BODY`）。原版 `hashchange` 只做 `C(globalThis.location.hash)` 这类
    //   纯状态同步，不重挂载 DOM，因此没有这个副作用。
    if (item.section === currentSection) return
    activate(item.section, route, false)
  })

  // `#route?target=<id>` 的落地（原版 `En()`）：hash 变化或同-hash 重放事件时
  // 展开祖先 <details> → 滚到行 → 聚焦 → 高亮 1.6s。
  installTargetNavigation()
  // 首屏若带 `?target=`（如从 popup 深链过来）也要落地一次。
  applyRouteTarget(parseRouteTarget(location.hash).target)

  // 快捷键 ⌘K / Ctrl+K 打开搜索
  document.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault()
      openSearch()
    }
  })
}

function manifestVersion(): string {
  try {
    return chrome.runtime.getManifest().version
  } catch {
    return ''
  }
}

/** 可路由的 section id 白名单 —— 对应原版 `dve()` 里的那一串判断。 */
const ROUTE_SECTIONS = new Set([
  'general',
  'advanced',
  'rules',
  'translation-rules',
  'selection_translation',
  'selection-translation',
  'area-translation',
  'mouse_hover',
  'input',
  'ai-writing',
  'ai',
  'terms',
  'ai-refined',
  'services',
  'shortcuts',
  'import_export',
  'about',
  'subtitle',
  'manga',
  'floating',
])

/**
 * 解析 `#route?target=<id>`。
 *
 * 原版 `dve(e)` @4558897 附近：
 * ```js
 * function dve(e){
 *   let[t,n=""]=e.slice(1).split("?");
 *   if(t!=="general" && ... && t!=="floating") return null;
 *   let r=new URLSearchParams(n), i=r.get("target") ?? ...;
 *   let o=Dp(e);
 *   return l3.find(a=>a.id===i && `#${a.route}`===o) || null;
 * }
 * ```
 * 原版末尾会拿 `id` 回查 `l3` 注册表；我们没有该表，等价条件退化为
 * 「`target` 非空即视为有效」，由调用方按 `data-settings-target` 找节点
 * （找不到就什么也不做，与原版 `if (l) {...}` 的容错一致）。
 */
export function parseRouteTarget(hash: string): { route: string; target: string | null } {
  const [rawRoute, rawQuery = ''] = hash.slice(1).split('?')
  const route = `#${rawRoute}`
  if (!ROUTE_SECTIONS.has(rawRoute)) return { route: hash, target: null }
  const target = new URLSearchParams(rawQuery).get('target')
  return { route, target }
}

/**
 * 滚动到并高亮一个设置项。逐条对应原版 `En(e)` 里的 `o()`：
 *
 * ```js
 * let l = document.querySelector(`[data-settings-target="${s.id}"]`);
 * if (l) {
 *   for (let u=l.parentElement; u; u=u.parentElement)
 *     u instanceof HTMLDetailsElement && (u.open = !0);
 *   l.scrollIntoView({behavior:"smooth", block:"center"});
 *   l.focus({preventScroll:!0});
 *   l.classList.remove("settings-v2-target-highlight");
 *   l.offsetWidth;                       // 强制重排，让动画能重放
 *   l.classList.add("settings-v2-target-highlight");
 *   n = l;
 *   r = setTimeout(i, 1600);             // 1600ms 后移除高亮
 * }
 * ```
 */
let highlightedTarget: HTMLElement | null = null
let highlightTimer = 0

function clearTargetHighlight(): void {
  if (highlightTimer) window.clearTimeout(highlightTimer)
  highlightTimer = 0
  highlightedTarget?.classList.remove('settings-v2-target-highlight')
  highlightedTarget = null
}

/** 原版 `hV` 事件名：同一 hash 重复定位时靠它重放滚动/高亮。 */
const TARGET_EVENT = 'settings-v2-target'

/**
 * 切到某个导航页（不定位到具体行）。对应原版 `globalThis.location.hash = re.routeHash`。
 */
export function navigateToRoute(hash: string, section: string): void {
  if (location.hash === hash) {
    activate(section, hash, false)
    return
  }
  // 原版直接赋 `location.hash`（会进历史栈）⇒ 这里同样用赋值，保持后退可用。
  location.hash = hash
}

/**
 * 定位到一个设置项。对应原版 `gve(e)` @2423482：
 *
 * ```js
 * function na(e){ return `#${e.route}?target=${encodeURIComponent(e.id)}` }
 * function gve(e){
 *   let t = na(e);
 *   if (globalThis.location.hash === t) { globalThis.dispatchEvent(new Event(hV)); return }
 *   globalThis.location.hash = t
 * }
 * ```
 */
export function navigateToTarget(entry: SearchEntry): void {
  const hash = `${entry.routeHash}?target=${encodeURIComponent(entry.id)}`
  if (location.hash === hash) {
    // 同 hash：只派发事件让 `En()` 重放滚动与高亮（原版行为）
    window.dispatchEvent(new Event(TARGET_EVENT))
    return
  }
  location.hash = hash
  // ⚠️ **必须先切分区**：原版靠 React 重挂载，`En()` 只管滚/高亮，
  //   而我们的分区切换是手写的（`activate`）。真实浏览器里 `hashchange`
  //   处理器按 `ALL_ITEMS.find(i => i.hash === location.hash)` 全等匹配，
  //   带 `?target=` 的 hash **永远匹配不上** ⇒ 分区不切 ⇒ 目标行所在分区
  //   是隐藏的，滚过去也看不见。
  const navItem = ALL_ITEMS.find((i) => i.hash === entry.routeHash)
  if (navItem?.section) activate(navItem.section, hash, false)
  // ⚠️ 注册项在 DOM 中不存在时**静默 no-op**（原版 `En()` 的 `querySelector`
  //   取不到就 `return`，哈希照样变，但不滚动、不高亮）—— 见 `applyRouteTarget`。
  // ⚠️ 原版依赖 `hashchange` 回调落地；实测 jsdom（单测）赋 hash 不派发该事件，
  //   而真实浏览器是异步派发 ⇒ 这里**同步补一次**。重复执行是幂等的
  //   （`applyRouteTarget` 先移除再加类，并重置 1.6s 计时器），与原版行为一致。
  applyRouteTarget(entry.id)
}

/**
 * 监听 hash 变化并把 `?target=` 落到具体行。对应原版 `En()` @2423482：
 * `hashchange` 与 `settings-v2-target` 两个事件走同一处理。
 */
export function installTargetNavigation(): void {
  const handle = (): void => {
    const parsed = parseRouteTarget(location.hash)
    if (!parsed.target) return
    applyRouteTarget(parsed.target)
  }
  window.addEventListener('hashchange', handle)
  window.addEventListener(TARGET_EVENT, handle)
}

export function applyRouteTarget(target: string | null): void {
  if (!target) return
  const node = document.querySelector<HTMLElement>(`[data-settings-target="${target}"]`)
  if (!node) return
  // ⚠️ 目标节点必须可编程聚焦。原版在**渲染时就**给每个可定位节点写了
  //   `tabIndex:-1`（`c("section",{…,tabIndex:-1})`）；我们的 `data-settings-target`
  //   有一部分是静态写在 HTML 上的，`modernizeRow()` 重建行时只搬运属性、
  //   不带 `tabindex` ⇒ 运行时 `getAttribute('tabindex')` 是 `null`，
  //   `focus()` 对非可聚焦元素直接无效（不报错，`activeElement` 仍是 `BODY`）。
  //   这里补一次，保证与原版「渲染即带 tabIndex」等价。
  if (node.tabIndex !== -1) node.tabIndex = -1
  // ⚠️ `HTMLDetailsElement` 在 jsdom 里存在，但为稳妥仍做能力检测。
  const DetailsCtor = (globalThis as { HTMLDetailsElement?: typeof HTMLDetailsElement })
    .HTMLDetailsElement
  if (DetailsCtor) {
    for (let parent = node.parentElement; parent; parent = parent.parentElement) {
      if (parent instanceof DetailsCtor) parent.open = true
    }
  }
  // ⚠️ **顺序是「瞬时入视口 → 聚焦 → 平滑滚动」**，不是原版字面的
  //   `scrollIntoView ; focus`。原版是 React 重挂载后异步落地，不暴露这个问题；
  //   我们实测（真实 Edge）：目标行在滚动容器里且当前**不在视口**时，
  //   `node.focus()` 被 Chromium 直接忽略（不抛错，`activeElement` 仍是 `BODY`），
  //   高亮正常但焦点丢失。
  //   先用 `block:"center"` 的**瞬时**滚动把行放进视口（`behavior:"auto"`），
  //   再 `focus()`，最后做原版的平滑滚动（视觉上与原版一致，因为起点已在中心附近）。
  // ⚠️ jsdom（单测）没有 `scrollIntoView` ⇒ 能力检测，否则会抛错中断后面的高亮。
  const canScroll = typeof node.scrollIntoView === 'function'
  if (canScroll) node.scrollIntoView({ block: 'center' })
  // ⚠️ 同样做能力检测：某些环境（jsdom）的 `focus` 不接受 options 参数。
  try {
    node.focus({ preventScroll: true })
  } catch {
    node.focus()
  }
  if (canScroll) node.scrollIntoView({ behavior: 'smooth', block: 'center' })
  clearTargetHighlight()
  node.classList.remove('settings-v2-target-highlight')
  // 强制重排，允许动画重放（原版同样写法）。jsdom 里该属性存在但为 0，不影响。
  void node.offsetWidth
  node.classList.add('settings-v2-target-highlight')
  highlightedTarget = node
  highlightTimer = window.setTimeout(clearTargetHighlight, 1600)
  // ⚠️ **焦点要在下一帧再补一次**。同一 tick 里刚刚 `section.hidden = false`
  //   （`activate()`）时，Chromium 还没为重排后的节点建立可聚焦状态 ⇒
  //   紧接的 `focus()` 会被静默忽略（实测 `activeElement` 仍是 `BODY`，
  //   等一帧后手动 `focus()` 则成功）。原版靠 React 重挂载天然隔了一帧。
  window.requestAnimationFrame(() => {
    if (highlightedTarget !== node) return // 已被下一次跳转取代
    try {
      node.focus({ preventScroll: true })
    } catch {
      node.focus()
    }
  })
}

/** 当前展示的分区 id（`activate()` 维护，供 `hashchange` 判断是否需要真的切换）。 */
let currentSection = ''

function activate(sectionId: string, hash: string, updateHash = true): void {
  const previousSection = currentSection
  currentSection = sectionId
  // ⚠️ 2026-12-02：显隐单位是**页面容器**（原版 `div.settings-v2-panel`），
  // 不是页内分区（`section.settings-v2-section`）。原版一个页面可含多张分区，
  // 把它们一起隐藏会让整页空白。
  for (const panel of document.querySelectorAll<HTMLElement>('.settings-v2-panel[data-section]')) {
    // ⚠️ 2026-12-02：原版 `#general` 是**两个 panel 并列**
    //（`options_v2/entry.js:144232-144251` 的 `div.settings-v2-basic-page`：
    //  `settings-v2-general-page` + `settings-v2-webpage-page`）。
    // 两者都带 `data-section="general"` ⇒ 这里无需特判，天然同进同退。
    panel.hidden = panel.dataset.section !== sectionId
  }
  const parsed = parseRouteTarget(hash)
  for (const link of document.querySelectorAll<HTMLElement>('.settings-v2-nav-item')) {
    link.classList.toggle(
      'is-active',
      link.getAttribute('data-nav-id') ===
        ALL_ITEMS.find((i) => i.section === sectionId && i.hash === parsed.route)?.id,
    )
  }
  if (updateHash && location.hash !== hash) window.history.replaceState(null, '', hash)
  // 原版路由切换会**卸载并重挂载**目标页组件（React）；本项目所有 panel 常驻 DOM
  // ⇒ 派发分区切换事件，让「快捷键」等页面按原版语义清理临时状态/重读配置（D-211）。
  if (previousSection && previousSection !== sectionId) {
    window.dispatchEvent(
      new CustomEvent('settings-v2-section-change', {
        detail: { previousSection, sectionId },
      }),
    )
  }
  // 进入 / 离开「翻译服务」页时刷新各场景服务下拉的「更多翻译服务」导航项：
  // 本页隐藏（点它只会跳回本页），其余页面保留。
  if (previousSection === 'services' || sectionId === 'services') {
    window.dispatchEvent(new CustomEvent(SERVICE_SELECTS_REFRESH_EVENT))
  }
}

/**
 * 搜索结果的图标名。原版每条结果渲染 `D.iconPath`（该条目所属导航页的图标）；
 * 本项目图标是内联 SVG ⇒ 按 `routeHash` 反查导航项并复用其 `icon`。
 */
function navIconName(entry: SearchEntry): string {
  const item = ALL_ITEMS.find((i) => i.hash === entry.routeHash)
  return item?.icon ?? 'settings'
}

/**
 * 构建搜索条目表。逐行对应原版 `_Pe(e)`（`options_v2.js` @4547104）。
 *
 * 原版结构：
 * ```js
 * function _Pe(e){
 *   let t=[], n=new Map;
 *   for (let r of Fc) for (let i of r.items) {            // ① 导航页
 *     if (i.gate&&!e.gates[i.gate] || i.target.kind!=="internal") continue;
 *     let o=c5(i,e), a={label:o, iconPath:i.iconPath, routeHash:i.target.hash};
 *     n.set(i.target.hash.slice(1), a);
 *     t.push({id:`page:${i.id}`, kind:"page", label:o, pageLabel:o, ...})
 *   }
 *   for (let r of l3) {                                    // ② 设置项
 *     if (e.itemAvailability?.[r.id]===!1 || r.gate&&!e.gates[r.gate]) continue;
 *     let i=n.get(r.route); if (!i) continue;
 *     let o=e.translate(r.labelKey, ...);
 *     t.push({id:r.id, kind:"setting", label:o||r.labelKey, pageLabel:i.label, ...})
 *   }
 *   return t
 * }
 * ```
 *
 * ⚠️ **索引来自静态注册表，不从 DOM 反推**（`./search-registry.ts` = 原版 `l3`）。
 * 原版 ② 遍历的是一张写死的 154 条表，粒度是设置项。
 *
 * 与原版的**两处必要差异**（均为「本项目没有该项」导致，非算法差异）：
 * 1. `gate` 机制：原版按 `gates` 过滤（会员/移动端等能力位），本项目无会员体系 ⇒ 无 gate。
 * 2. `itemAvailability`（原版 `_Pe` 的**第一道**过滤）：原版用它隐藏当前不可用的设置。
 *    ⚠️ **2026-12-12（F-357）此前把这一道漏掉了**，改为「DOM 里有没有对应元素」，
 *    并且**保留**条目（与原版「条目在、点击 no-op」一致）⇒ 结果是
 *    **搜得到、点了没反应**（真机实测 13 条死条目）。
 *    ⇒ 现改为按 `./item-availability.ts` 的 `ITEM_AVAILABILITY` 显式登记
 *    「本项目未实现 ⇒ 不进搜索」（不摆空壳），并对**目标不存在**的可用条目
 *    由门禁 `audit:ui-controls` 的 A 维抓出来。
 *    导航页不存在的条目（如 `subtitle` / `manga` / `floating` / `developer` / `input`）
 *    仍与原版 `if (!i) continue` 一致地跳过 —— 因为 `pageLabel` 无处可取。
 *
 * ⚠️ 导出供单测直接断言**条目 id 集合**（F-357）：搜索结果 DOM 不带 id，
 *   从渲染结果反推 id 不可靠 ⇒ 直接取索引。
 */
export function buildSearchEntries(): SearchEntry[] {
  const entries: SearchEntry[] = []
  // ① 导航页条目（原版第一个循环）。`routeHash` 即导航项的哈希。
  const pageLabels = new Map<string, { label: string; hash: string }>()
  for (const item of ALL_ITEMS) {
    const route = item.hash.slice(1)
    // ⚠️ 2026-12-06（F-262）：导航/搜索文案走 i18n（原版键见
    // `recovery-v1.35.4-unpack/original-1354/locales/*.json`）。
    const pageLabelText = t(item.labelKey)
    pageLabels.set(route, { label: pageLabelText, hash: item.hash })
    entries.push({
      id: `page:${item.id}`,
      kind: 'page',
      label: pageLabelText,
      pageLabel: pageLabelText, // 原版：page 类条目 pageLabel = label
      routeHash: item.hash,
    })
  }
  // ② 设置项条目（原版第二个循环）：遍历静态注册表。
  for (const record of ORIGINAL_SEARCH_REGISTRY) {
    // ⚠️ 2026-12-12（F-357）：原版 `_Pe` @4547104 的**第一道**过滤 ——
    //   `if (e.itemAvailability?.[r.id] === false) continue`。
    //   我们此前只实现了第二道（导航页存在？），漏掉这道 ⇒
    //   「功能未实现但导航页存在」的条目会进搜索 ⇒ 搜得到、点了没反应
    //   （`applyRouteTarget` 的 `querySelector` 取不到 ⇒ 静默 return）。
    //   实测真机 13 条死条目（`tools/audit-search-registry-runtime.mjs`）。
    if (!isItemAvailable(record.id)) continue
    // 原版 `if (!i) continue`：所属导航页不存在 ⇒ 跳过（`pageLabel` 无处可取）。
    const page = pageLabels.get(record.route)
    if (!page) continue
    const target = document.querySelector<HTMLElement>(`[data-settings-target="${record.id}"]`)
    // 原版给可定位行补 `tabIndex=-1`（`focus()` 的前提）。目标不存在就跳过该步，
    // 条目本身仍然保留（原版 `_Pe` 不做 DOM 探测）。
    if (target) {
      if (target.tabIndex !== -1) target.tabIndex = -1
      // ⚠️ 2026-12-12（F-357）：`hidden` 只应排除「**当前分区里**被隐藏的行」。
      //   此前无差别 `if (target.hidden) continue` ⇒ **未激活分区**里的目标
      //   （`activate()` 把其它 panel 设 `hidden=true`）全被滤掉 ⇒
      //   搜「AI 专家」只出**页面类**一条，点它只切分区、不定位；
      //   而 `ai-assistant.catalog` / `terms.catalog` 这类
      //   **panel 根**目标（其 DOM 在未激活分区里）根本进不了搜索。
      //   ⇒ 判据改为「目标所属分区 === 当前激活分区 且 hidden」。
      const ownerPanel = target.closest<HTMLElement>('.settings-v2-panel[data-section]')
      const ownerSection = ownerPanel?.dataset.section
      if (target.hidden && ownerSection === currentSection) continue
    }
    entries.push({
      id: record.id,
      kind: 'setting',
      label: record.label,
      pageLabel: page.label,
      routeHash: page.hash,
      target: target ?? undefined,
    })
  }
  return entries
}

/**
 * 打开搜索对话框。逐行对应原版 `UPe`（`options_v2.js` @4551714）。
 *
 * 原版行为清单（每条都在下面实现）：
 * - 打开时：**记住**打开前的 `activeElement`、清空输入、`body.style.overflow="hidden"`；
 *   关闭时恢复 `overflow` 并把焦点还给原元素。
 * - `Escape` 关闭；`Tab` 在对话框内**循环**（首/尾互跳）。
 * - `↑`/`↓` 移动高亮（`(l + n + len) % len` 环形），`Enter` 选中当前项。
 * - 输入有 500ms 防抖后才上报 `onQuery`（埋点）。
 * - 结果：`role="listbox"` + `role="option"` + `aria-selected`，
 *   首项默认高亮（`is-active`），高亮项变化时 `scrollIntoView({block:"nearest"})`。
 * - 空查询 ⇒ 显示 `hint`；有查询无结果 ⇒ 显示 `empty`。
 * - 输入框是 `role="combobox"`，带 `aria-autocomplete/aria-controls/aria-expanded/aria-activedescendant`。
 */
function openSearch(): void {
  if (document.querySelector('.settings-v2-search-dialog')) return
  const dialog = createEl('div', 'settings-v2-search-dialog')

  // 背景遮罩：原版是 `<button tabindex="-1" aria-label="关闭搜索">`
  const backdrop = createEl('button', 'settings-v2-search-dialog-backdrop')
  backdrop.type = 'button'
  backdrop.tabIndex = -1
  backdrop.setAttribute('aria-label', t('ui_6cf3978a')) // 关闭搜索
  backdrop.addEventListener('click', () => closeSearch())

  const panel = createEl('section', 'settings-v2-search-dialog-panel')
  panel.setAttribute('role', 'dialog')
  panel.setAttribute('aria-modal', 'true')
  panel.setAttribute('aria-labelledby', 'mt-settings-v2-search-title')

  const header = createEl('header', 'settings-v2-search-dialog-header')
  const title = createEl('h2', '', t('ui_c55c42d1')) // 搜索设置项
  title.id = 'mt-settings-v2-search-title'
  header.appendChild(title)
  const close = createEl('button', '')
  close.type = 'button'
  close.setAttribute('aria-label', t('ui_6cf3978a'))
  // 原版用 24×24 的 X 图标（`settings-v2-search-close-icon`），不是文字 ×
  close.appendChild(icon('close', 'settings-v2-search-close-icon'))
  close.addEventListener('click', () => closeSearch())
  header.appendChild(close)
  panel.appendChild(header)

  const inputWrap = createEl('label', 'settings-v2-search-dialog-input')
  const input = createEl('input', '')
  input.type = 'search'
  input.setAttribute('role', 'combobox')
  input.placeholder = t('ui_c55c42d1') // 搜索设置项
  input.setAttribute('aria-label', t('ui_c55c42d1'))
  input.setAttribute('aria-autocomplete', 'list')
  input.setAttribute('aria-controls', 'mt-settings-v2-search-results')
  input.setAttribute('aria-expanded', 'false')
  inputWrap.appendChild(input)
  // 输入框右侧的放大镜（原版 `c("img",{src:"icons/settings-v2-mobile/search.svg",width:"18",height:"18"})`）
  inputWrap.appendChild(icon('search', 'settings-v2-search-dialog-icon'))
  panel.appendChild(inputWrap)

  const resultsBox = createEl('div', 'settings-v2-search-results')
  resultsBox.id = 'mt-settings-v2-search-results'
  resultsBox.setAttribute('aria-live', 'polite')
  panel.appendChild(resultsBox)

  dialog.appendChild(backdrop)
  dialog.appendChild(panel)

  // 状态（原版 `useState`：query / activeIndex / composing）
  let matches: SearchEntry[] = []
  let activeIndex = 0
  let composing = false
  let open = true

  const allEntries = buildSearchEntries()

  /** 关闭：恢复 `body` 滚动、把焦点还给打开前的元素（原版 cleanup）。 */
  const closeSearch = (): void => {
    if (!open) return
    open = false
    document.removeEventListener('keydown', onKeyDown)
    document.body.style.overflow = ''
    dialog.remove()
    // ⚠️ **不恢复焦点到打开前的元素**。原版 `UPe` 的点击路径是
    //   `A(!1)`（关闭弹层）→ `gve(re.target)`（改 hash / 派发事件）
    //   —— 焦点由随后落地的 `En()` 交给**目标行**（`l.focus({preventScroll:true})`）。
    //   我们先前自造了 `previousFocus?.focus()`，它会在 `navigateToTarget()` 之后
    //   把焦点抢回搜索按钮（实测 `activeElement` 停在 `BODY`／按钮上），
    //   导致「跳到了但没聚焦」。已删除。
  }

  /** 渲染结果区。原版：空查询 ⇒ hint，有查询无结果 ⇒ empty，否则 ul[role=listbox]。 */
  const render = (): void => {
    matches = searchEntries(allEntries, input.value)
    activeIndex = 0
    resultsBox.replaceChildren()
    const trimmed = input.value.trim()
    if (!trimmed) {
      const hint = createEl('p', 'settings-v2-search-message', t('ui_db2aca52'))
      resultsBox.appendChild(hint)
    } else if (matches.length === 0) {
      const empty = createEl('p', 'settings-v2-search-message', t('ui_452f3184'))
      resultsBox.appendChild(empty)
    } else {
      const list = createEl('ul', '')
      list.setAttribute('role', 'listbox')
      matches.forEach((entry, index) => {
        const li = createEl('li', '')
        const button = createEl('button', index === activeIndex ? 'is-active' : '')
        button.id = `mt-settings-v2-search-result-${index}`
        button.type = 'button'
        button.setAttribute('role', 'option')
        button.setAttribute('aria-selected', index === activeIndex ? 'true' : 'false')
        button.appendChild(icon(navIconName(entry), 'settings-v2-search-result-icon'))
        const span = createEl('span', '')
        span.appendChild(createEl('strong', '', entry.label))
        if (entry.kind === 'setting' && entry.pageLabel) {
          span.appendChild(createEl('small', '', entry.pageLabel))
        }
        button.appendChild(span)
        button.addEventListener('mouseenter', () => setActive(index))
        button.addEventListener('click', () => select(entry))
        li.appendChild(button)
        list.appendChild(li)
      })
      resultsBox.appendChild(list)
    }
    input.setAttribute('aria-expanded', matches.length > 0 ? 'true' : 'false')
    if (matches.length > 0) {
      input.setAttribute('aria-activedescendant', `mt-settings-v2-search-result-${activeIndex}`)
    } else {
      input.removeAttribute('aria-activedescendant')
    }
  }

  /** 设置高亮项（原版 `u(n)`，并 `scrollIntoView({block:"nearest"})`）。 */
  const setActive = (index: number): void => {
    if (matches.length === 0) return
    activeIndex = Math.min(index, Math.max(matches.length - 1, 0))
    for (const [i, button] of Array.from(
      resultsBox.querySelectorAll<HTMLButtonElement>('[id^="mt-settings-v2-search-result-"]'),
    ).entries()) {
      const active = i === activeIndex
      button.classList.toggle('is-active', active)
      button.setAttribute('aria-selected', active ? 'true' : 'false')
    }
    input.setAttribute('aria-activedescendant', `mt-settings-v2-search-result-${activeIndex}`)
    document
      .getElementById(`mt-settings-v2-search-result-${activeIndex}`)
      ?.scrollIntoView({ block: 'nearest' })
  }

  /**
   * 选中一条。对应原版 `UPe` 的 `P(D)` + `Ee(onSelect)`：
   *
   * ```js
   * let P = D => { v(); i(D, d.current); D.target && (w.current = null); r() }
   * let Ee = (re, Q) => {
   *   ...埋点...
   *   A(!1)                                  // 关闭弹层
   *   if (re.target) { ee && JK(na(re.target), C); gve(re.target); return }
   *   if (ee) { JK(re.routeHash, C); return }
   *   globalThis.location.hash = re.routeHash
   * }
   * ```
   *
   * - **设置项**（`kind:"setting"`）⇒ `gve(entry)`：把 hash 改成
   *   `#<route>?target=<id>` 并派发 `settings-v2-target`（同一 hash 时只派发）
   *   ⇒ 由 `En()` 展开 `<details>`、`scrollIntoView(center)`、`focus` 并高亮 1.6s。
   * - **导航页**（`kind:"page"`）⇒ 只切 hash（`#<route>`），不定位到行。
   */
  const select = (entry: SearchEntry): void => {
    closeSearch()
    if (entry.kind === 'setting') {
      navigateToTarget(entry)
      return
    }
    const navItem = ALL_ITEMS.find((i) => i.hash === entry.routeHash)
    if (navItem?.section) navigateToRoute(navItem.hash, navItem.section)
  }

  /** 键盘：Escape 关闭 / Tab 循环 / ↑↓ 移动 / Enter 选中（原版 `L` 与 `O`）。 */
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      event.preventDefault()
      closeSearch()
      return
    }
    if (event.key === 'Tab') {
      const focusables = Array.from(
        panel.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled])'),
      )
      if (focusables.length === 0) return
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      const current = document.activeElement
      if (event.shiftKey && (current === first || !panel.contains(current))) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (current === last || !panel.contains(current))) {
        event.preventDefault()
        first.focus()
      }
      return
    }
    // 原版：`if (D.isComposing || m.current || !A.length) return`
    if (composing || matches.length === 0) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActive((activeIndex + step + matches.length) % matches.length)
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      const entry = matches[Math.min(activeIndex, Math.max(matches.length - 1, 0))]
      if (entry) select(entry)
    }
  }

  // 输入：原版 `onInput` 立即 setState；中文输入法组合期间不触发。
  input.addEventListener('compositionstart', () => {
    composing = true
  })
  input.addEventListener('compositionend', () => {
    composing = false
    render()
  })
  input.addEventListener('input', () => {
    if (composing) return
    render()
  })

  document.addEventListener('keydown', onKeyDown)
  document.body.appendChild(dialog)
  document.body.style.overflow = 'hidden'
  render()
  input.focus()
}

/**
 * ⚠️ 2026-12-06（F-260）：外壳是**独立 bundle**，`i18n.ts` 在这里有自己的
 * `overrideMessages` 实例 ⇒ `options.js` 里载入的界面语言覆盖表它读不到。
 * `options.js` 已把解析后的语言写进 `localStorage`（同 `settingsPageTheme` 的
 * 一次性传递法），这里读回来并载入同一个 `_locales/<dir>/messages.json`。
 *
 * 载入失败（未写 / 语言无效）时保持浏览器语言，与 `options.js` 的回退一致。
 */
function readShellLocale(): string {
  try {
    return localStorage.getItem(STORAGE_KEYS.interfaceLanguage) ?? ''
  } catch {
    return ''
  }
}

async function applyShellLocale(): Promise<void> {
  /**
   * ⚠️ 2026-12-06（F-260）：**必须等 `options.js` 写完**再读 —— 两个 bundle
   * 的执行顺序不保证，实测外壳的 `bootstrap()` 先跑（那时 localStorage 还是空）。
   * 轮询上限 ~4s（前 20 次 60ms，之后 200ms），拿到就立刻退出。
   */
  let locale = readShellLocale()
  for (let i = 0; !locale && i < 40; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, i < 20 ? 60 : 200))
    locale = readShellLocale()
  }
  if (!locale) return
  await loadUiLocale(locale)
}

function bootstrap(): void {
  /**
   * ⚠️ 2026-12-06（F-262）：**同步建外壳**是硬要求 —— 9 个外壳单测在
   * `await import(...)` + `flush(12)` 后立刻断言 `.settings-v2-sidebar` 存在。
   *
   * 语言（`t()`）只影响**运行时求值**的文案（导航、卡片标题、行标题）
   * ⇒ 外壳建完后异步载入 locale，**无论是否变化都重建一次**
   * （首建时语言覆盖表必然还没到，所以「没变化」也不能跳过）。
   */
  buildShell()
  // ⚠️ 单测（jsdom）在用例结束后会销毁 DOM ⇒ 异步块必须在每步后确认
  //   文档仍在（否则会抛 unhandledRejection 导致整文件失败）。
  const alive = (): boolean => typeof document !== 'undefined' && !!document.body
  void (async () => {
    await applyShellLocale()
    if (!alive()) return
    await ensureZhKeyLookup()
    if (!alive()) return
    // 语言覆盖表已就位 ⇒ 重建所有 `t()` 求值的文案。
    retranslateNav()
    if (!alive()) return
    // ⚠️ 行标题（`<strong>`/`<small>`）是 `modernizeRow()` 里 `t()` 求值的，
    //   且该函数在二次跑（`isReentry`）时**复用旧文本**（避免闪动）⇒
    //   `t()` 的现算结果不会写回。这里按首跑记下的 i18n 键直接改写文本节点。
    retranslateRowCopies()
    if (!alive()) return
    rebuildGeneralCardsForLocale()
    if (!alive()) return
    applyI18n(document)
    // ⚠️ 2026-12-09（F-345）：`applyI18n()` 会把带 `data-i18n` 的节点重置成
    //   **未代入参数的原始模板**（如悬停摘要 `当前组合：按住 {1} + 悬停文本`、
    //   触发键选项 `+ Ctrl 翻译/还原该段`）。`options.js` 的动态同步（平台符号、
    //   摘要插值）跑在这之前 ⇒ 被覆盖。这里在文案重建完成后**再触发一次**
    //   条件行/动态文案同步。
    document.dispatchEvent(new CustomEvent('imt-refresh-conditional-rows'))
  })().catch((error: unknown) => {
    // ⚠️ 2026-12-06（F-297）：此前是裸 `void (async () => {…})()` —— 语言包/文案
    //   重建链一旦抛错（例如无 `chrome.runtime` 时 `fetch(_locales/…)` 失败、
    //   `chrome.storage` 不可用），**后半段重建全部不执行且无任何提示**。
    //   外壳（`buildShell()`，同步）已完成 ⇒ 页面**看起来正常但文案停在
    //   首建时的价值**，或部分卡片标题仍是 key。
    //   （同类缺陷：popup 的裸 `void init()`，见 F-296。）
    //   与 popup 一致：详细原因只进控制台，界面给固定文案。
    console.error('[options] 文案重建失败', error)
  })
}

/**
 * 把「基本设置」各行 copy 里的标题 / 说明改成当前语言。
 *
 * ⚠️ `modernizeRow()` 首跑时把 `data-i18n` 键记进 `modernRow.dataset`
 *   （`v2TitleKey` / `v2DescKey`），二次跑沿用旧文本 ⇒ 这里按 key 现算写回。
 */
function retranslateRowCopies(): void {
  // ── 通用兜底：任何仍是中文的卡片标题 / 行标题，按 zh 语言包反查并改写 ──
  // （覆盖 `buildShell()` 期间一次性构建的场景卡 / 快捷键卡标题，
  //   它们没有 `data-v2-title-key` 标记。）
  for (const node of document.querySelectorAll<HTMLElement>(
    '.settings-v2-card-group > header h2, .settings-v2-card-group > header p, ' +
      '.settings-v2-selection-heading h2, .settings-v2-hover-heading h2, ' +
      '.settings-v2-shortcut-section-heading h2, .settings-v2-shortcut-section-heading p, ' +
      '.settings-v2-scene-card strong, .settings-v2-scene-card small',
  )) {
    const text = node.textContent?.trim() ?? ''
    if (!/[\u4e00-\u9fff]/.test(text)) continue
    const key = originalLabelKey(text)
    if (key) node.textContent = t(key)
  }
  // 服务名（后台 `FREE_LABELS` 是固定中文 ⇒ 在前端按 id 重译）。
  // 原生 `<select>` 是隐藏载体；**可见**的是自绘 `.settings-v2-select-label`。
  for (const option of document.querySelectorAll<HTMLOptionElement>('select option')) {
    if (option.value === 'google') option.textContent = t('ui_68c3025c')
    else if (option.value === 'bing') option.textContent = t('ui_2d338d66')
  }
  for (const label of document.querySelectorAll<HTMLElement>(
    '.settings-v2-select-label, .settings-v2-service-identity strong',
  )) {
    const text = label.textContent?.trim() ?? ''
    if (text === '谷歌翻译') label.textContent = t('ui_68c3025c')
    else if (text === '微软翻译') label.textContent = t('ui_2d338d66')
  }
  // 场景卡的标题 / 说明（`t()` 求值但首建时语言未到 —— `buildShell()` 先于
  // `applyShellLocale()` 执行）。覆盖实测的三种容器：
  //   div.settings-v2-selection-heading    → 划词翻译卡的 h2/p
  //   header.settings-v2-translation-service-heading → 翻译服务卡的 h2/p
  //   header.settings-v2-hover-heading     → 悬停卡的 h2/p
  for (const node of document.querySelectorAll<HTMLElement>(
    '.settings-v2-card-group small, .settings-v2-card-group p, ' +
      '.settings-v2-selection-heading h2, .settings-v2-selection-heading p, ' +
      '.settings-v2-translation-service-heading h2, ' +
      '.settings-v2-translation-service-heading p, ' +
      '.settings-v2-selection-block small',
  )) {
    const text = node.textContent?.trim() ?? ''
    if (!/[\u4e00-\u9fff]/.test(text)) continue
    const key = originalLabelKey(text)
    if (key) node.textContent = t(key)
  }
  // 兜底：某些行（如「通用偏好」卡的 3 行）走的是另一条布局路径，
  // 没留下 `data-v2-title-key`。它们仍保留着带 `data-i18n` 的 label
  // 的可检索线索 ⇒ 用 `data-settings-target` 与 i18n 表对齐。
  // 先按 dataset 处理（精确），再兜底扫一遍仍是中文的 copy 标题。
  for (const row of document.querySelectorAll<HTMLElement>('[data-v2-title-key]')) {
    const strong = row.querySelector<HTMLElement>(':scope > span > strong, :scope > span > h3')
    if (strong) strong.textContent = t(row.dataset.v2TitleKey ?? '')
    const descKey = row.dataset.v2DescKey
    const small = row.querySelector<HTMLElement>(':scope > span > small, :scope > span > p')
    if (descKey && small) small.textContent = t(descKey)
  }
  // 兜底：「通用偏好」卡的 3 行经另一条布局路径、没有 `data-v2-title-key`，
  // 但它们对应的**隐藏载体 `<label data-i18n>` 仍在 DOM 里**（`#s-target` 等
  // 行的 label 被 `modernizeRow` 移进了 copy span，取不到原始键）。
  // ⇒ 用 HTML 里的 `<label for=… data-i18n>` 建 z h→key 表，按中文反查。
  for (const node of document.querySelectorAll<HTMLElement>(
    '.settings-v2-general-row > span > strong, .settings-v2-general-row > span > small',
  )) {
    const text = node.textContent?.trim() ?? ''
    if (!/[\u4e00-\u9fff]/.test(text)) continue
    const key = originalLabelKey(text)
    if (key) node.textContent = t(key)
  }
}

/**
 * 由中文原文反查 `data-i18n` 键。
 *
 * 数据源：`options.js`（同页的另一 bundle）启动时会用**原始 HTML** 里的
 * `<label data-i18n="…">中文</label>` 建 DOM —— 但 `modernizeRow` 已经把那些
 * label 移进了 copy span（不再是 `<label>`）。
 *
 * ⇒ 换一个稳定来源：`chrome.i18n` 的 zh_CN 语言包（`_locales/zh_CN/messages.json`）
 * 里 `键 → 中文`，反查即成。它随扩展一起打包，无需额外请求。
 */
let zhKeyLookup: Map<string, string> | null = null
let zhKeyLookupPending: Promise<void> | null = null

async function ensureZhKeyLookup(): Promise<void> {
  if (zhKeyLookup) return
  if (zhKeyLookupPending) return zhKeyLookupPending
  zhKeyLookupPending = (async () => {
    // ⚠️ 单测（jsdom）里没有 `chrome.runtime.getURL` ⇒ 直接给空表，
    //   否则这个 promise 永远 pending，`after()` 钩子等不到而整文件超时。
    if (typeof chrome === 'undefined' || !chrome?.runtime?.getURL) {
      zhKeyLookup = new Map()
      return
    }
    try {
      const url = chrome.runtime.getURL('_locales/zh_CN/messages.json')
      const pack = (await (await fetch(url)).json()) as Record<string, { message?: unknown }>
      const map = new Map<string, string>()
      for (const [key, entry] of Object.entries(pack)) {
        const text = typeof entry?.message === 'string' ? entry.message.trim() : ''
        if (text && !map.has(text)) map.set(text, key)
      }
      zhKeyLookup = map
    } catch {
      zhKeyLookup = new Map()
    }
  })()
  return zhKeyLookupPending
}

function originalLabelKey(zhText: string): string | null {
  return zhKeyLookup?.get(zhText.trim()) ?? null
}

/**
 * 把侧栏导航的分组标题 / 条目文案改成当前语言。
 *
 * ⚠️ 2026-12-06（F-262）：`buildShell()` 是**同步**执行的（外壳单测要求），
 * 那时语言覆盖表还没到 ⇒ 导航先以浏览器语言渲染。语言到位后只重写文本节点，
 * **不动 DOM 结构**（`data-section-target` 等属性、事件绑定全部保留）。
 */
function retranslateNav(): void {
  for (const group of GROUPS) {
    const section = document.querySelector<HTMLElement>(
      `.settings-v2-sidebar-navigation section[data-nav-group="${group.id}"]`,
    )
    const h2 = section?.querySelector('h2')
    if (h2) h2.textContent = t(group.titleKey)
    for (const item of group.items) {
      const label = document.querySelector<HTMLElement>(
        `.settings-v2-nav-item[data-section-target="${item.section}"] span`,
      )
      if (label) label.textContent = t(item.labelKey)
    }
  }
}

/** `pageRoot` 的模块级等价实现（那个是 `buildShell` 内的闭包，这里够用）。 */
function findPanelRoot(id: string): HTMLElement | undefined {
  return (
    document.querySelector<HTMLElement>(
      `.settings-v2-panel[data-section="${id}"] > section.section[data-section="${id}"]`,
    ) ??
    document.querySelector<HTMLElement>(
      `.settings-v2-panel[data-section="${id}"] > section.section`,
    ) ??
    undefined
  )
}

/**
 * 语言覆盖表到位后重建「基本设置」卡片。
 *
 * 行标题（`<strong>`/`<small>`）是 `modernizeRow()` 里 `t()` 求值的，
 * 首建时语言还没到 ⇒ 必须重建一次。
 */
function rebuildGeneralCardsForLocale(): void {
  const generalSection = findPanelRoot('general')
  if (!generalSection) return
  const advancedSection = findPanelRoot('advanced')
  buildGeneralSections(generalSection, advancedSection ?? null, {
    readingMode: (document.getElementById('s-mode') as HTMLSelectElement | null)?.value ?? 'dual',
    translationArea:
      (document.getElementById('s-area') as HTMLSelectElement | null)?.value ?? 'main',
    onReadingModeChange: (value) => {
      const select = document.getElementById('s-mode') as HTMLSelectElement | null
      if (!select) return
      select.value = value
      select.dispatchEvent(new Event('change', { bubbles: true }))
    },
    onAreaChange: (value) => {
      const select = document.getElementById('s-area') as HTMLSelectElement | null
      if (!select) return
      select.value = value
      select.dispatchEvent(new Event('change', { bubbles: true }))
    },
  })
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap)
} else {
  bootstrap()
}

export {}
