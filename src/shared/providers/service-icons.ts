/**
 * **翻译服务的图标**（popup「翻译服务」下拉 + 设置页服务列表行 / 抽屉头）。
 *
 * ## 原版的图标是什么（2026-12-12 重新取证）
 *
 * 原版每个服务在配置里声明 `iconType`，由内置表 `TNe` 解析成一张图片。
 * ⚠️ **该表 38 个条目的值全部是 `data:image/…;base64,…`（内联 data URI），
 * 表内 `http` 出现次数 = 0** ⇒ **不是远程 CDN**，是内联 base64
 * （37 个 PNG + 1 个 SVG）。取证见 ALIGNMENT §5.1。
 *
 * ⚠️ 原版 `TNe` 的键名会先归一（`Ei()`）：`zhipu-pro`→`zhipu`、
 * `hymt` / `tokenhub`→`hunyuan`、`free-model`→`free`、`qwen-mt`→`qwen`、
 * `babelfast` / `babelfast-pro`→`babel-lite`。
 *
 * ## 素材归属决定能不能用（2026-12-12 规格修正）
 *
 * ⚠️ **判据是「素材归属」，不是「原版里有没有」，也不是「怎么传来」。**
 *
 * | 类别                                        | 处置 | 例子                                        |
 * | ------------------------------------------- | ---- | ------------------------------------------- |
 * | **第三方服务方**的公开商标图形              | ✅ 可用 | Google / Bing / OpenAI / Claude / DeepL / 豆包 … |
 * | **原插件运营方**的品牌资产                  | ❌ 不搬 | 沉浸式翻译的「LA」粉色 logo（`TNe.free`）、扩展自身图标、品牌名、会员文案 |
 *
 * ⇒ 第三方品牌图标**可以复刻**（各家官方公开提供同一图形，用于「指代该服务」
 * 属 nominative use）⇒ 落在 `public/icons/services/`（37 个文件：
 * 36 PNG + 1 SVG），来源与许可说明见该目录的 `README.md`。
 *
 * ⚠️ **但原插件自身的「LA」logo（`TNe.free`）不搬** ⇒ `free` 走**自绘**。
 *
 * ## 兜底：自绘的首字母圆底
 *
 * 目录提供商（`minimax` / `glm` / `opencode-zen`）与用户自定义提供商
 * **没有官方图标**（原版也没有）⇒ 走自绘：
 * 纯色圆底 + 首字母（SVG `<text>`）⇒ 无第三方素材、任何分辨率都清晰、
 * 离线可用。颜色按 id 散列（稳定、不随机）。
 *
 * 渲染尺寸对齐原版：
 * - popup 下拉 `.custom-select-item-img`：**24×24**（`margin-right: 8px`；
 *   暗色下 6px，见 `popup.js:1856-1866`）；
 * - 设置页服务列表行 `.settings-v2-service-identity img`：**32×32 圆形**
 *   （`options-v2.css:441`）；
 * - 设置页抽屉头 `.free-model-service-card-icon` / `.service-setting-header … > img`：
 *   **48×48**（`options-v2.css:586` / `:514`）。
 *
 * 证据：
 * - 结构 `f(Y6, { item: r, isDefault: true })`（popup.js:95744）
 *   ⇒ 选中项也渲染 `<img class="custom-select-item-img">` + 名称。
 * - 尺寸 `width:24px; height:24px; margin-right:8px`（popup.js:1856-1860）。
 * - 设置页取值链：`KJ(e)`（options_v2.js @487590）= `e.iconUrl || Ei(e.serviceType)`；
 *   列表行 `De=q.icon||Ei(q.config?.type||q.id)`（@4223572）⇒ 32×32；
 *   抽屉卡片 `src:s.icon||Ei(s.serviceType||s.id)`（@4262223）⇒ 48×48。
 *   ⚠️ `Ei()` 查不到时**静默返回 undefined** ⇒ 原版**不显示图标**（不是破图），
 *   我方照此语义：**无图标就不渲染 `<img>`**。
 */

/** 单个服务的**自绘**图标定义（第三方品牌图标的兜底）。 */
export interface ServiceIcon {
  /** 圆底填充色（品牌主色；无品牌色时用中性灰）。 */
  readonly background: string
  /** 圆底上的文字（首字母，1-2 个字符）。 */
  readonly initials: string
  /** 文字颜色（默认白；深色底上用深色字）。 */
  readonly foreground?: string
}

/**
 * **有官方品牌图标**的服务 id ⇒ 值是 `public/icons/services/` 里的文件名。
 *
 * ⚠️ 键名与原版 `TNe` 对齐（已含 `Ei()` 归一后的形态）。
 * ⚠️ `free` **不在此表** —— 那是原插件自身的「LA」logo ⇒ 属原插件品牌资产
 *   ⇒ 不搬 ⇒ 走自绘（`renderFreeServicesIcon()`）。
 */
const BRAND_ICON_FILES: Readonly<Record<string, string>> = Object.freeze({
  // ── 免费引擎 ──────────────────────────────────────────────
  google: 'google.png',
  bing: 'bing.png',

  // ── 内置 AI 服务 ──────────────────────────────────────────
  openai: 'openai.png',
  claude: 'claude.png',
  gemini: 'gemini.png',
  deepl: 'deepl.png',

  // ── 目录提供商（有官方图标的）────────────────────────────
  openrouter: 'openrouter.png',
  deepseek: 'deepseek.png',
  kimi: 'kimi.png',
  mimo: 'mimo.png',

  // ── 原版 `TNe` 表里的其余服务 ─────────────────────────────
  youdao: 'youdao.png',
  aliyun: 'aliyun.png',
  baidu: 'baidu.png',
  caiyun: 'caiyun.png',
  tencent: 'tencent.png',
  deeplx: 'deeplx.png',
  yandex: 'yandex.png',
  transmart: 'transmart.png',
  azure: 'azure.png',
  grok: 'grok.png',
  groq: 'groq.png',
  ollama: 'ollama.png',
  volc: 'volc.png',
  qwen: 'qwen.png',
  zhipu: 'zhipu.png',
  siliconcloud: 'siliconcloud.png',
  hunyuan: 'hunyuan.png',
  qianfan: 'qianfan.png',
  qianfan2: 'qianfan2.png',
  openl: 'openl.png',
  lingyiwanwu: 'lingyiwanwu.png',
  niu: 'niu.png',
  doubao: 'doubao.png',
  custom: 'custom.png',
  stepfun: 'stepfun.svg',
  more: 'more.png',
})

/**
 * **需要自绘**的服务 id ⇒ 值是首字母 + 配色。
 *
 * ⚠️ 这些服务**没有官方品牌图标**（原版也没有 ⇒ 原版同样不显示图标）：
 * 目录提供商 `minimax` / `glm` / `opencode-zen`，以及用户自定义提供商。
 */
const DRAWN_ICONS: Readonly<Record<string, ServiceIcon>> = Object.freeze({
  // ── 目录提供商（DESIGN §7，无官方图标）────────────────────
  minimax: { background: '#ff6b35', initials: 'MM' },
  glm: { background: '#3859ff', initials: 'GLM' },
  'opencode-zen': { background: '#3b3b3b', initials: 'OZ' },
})

/** 未知服务（自定义提供商等）的兜底配色：按 id 散列到一组中性色。 */
const FALLBACK_BACKGROUNDS: readonly string[] = Object.freeze([
  '#5b6b7c',
  '#7a5c8e',
  '#8a6b4c',
  '#4c7a6b',
  '#6b5b7c',
  '#7c5b5b',
])

/**
 * 取服务的**自绘**图标定义；未知服务返回**按 id 散列的兜底**（稳定、不随机）。
 *
 * ⚠️ 只在**没有官方品牌图标**时用（见 `hasBrandIcon()`）。
 *
 * @param serviceId 服务 id（如 `bing` / `deepseek` / 用户自定义的 `providerId`）
 */
export function getServiceIcon(serviceId: string): ServiceIcon {
  const known = DRAWN_ICONS[serviceId]
  if (known) return known
  // 稳定散列（FNV-1a 变体）⇒ 同一个 id 每次都是同一个颜色。
  let hash = 2166136261
  for (let i = 0; i < serviceId.length; i += 1) {
    hash ^= serviceId.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  const index = Math.abs(hash) % FALLBACK_BACKGROUNDS.length
  const initials = serviceId.slice(0, 2).toUpperCase()
  return { background: FALLBACK_BACKGROUNDS[index], initials }
}

/**
 * 该服务**是否有官方品牌图标**（在 `public/icons/services/` 里）。
 *
 * @param serviceId 服务 id
 */
export function hasBrandIcon(serviceId: string): boolean {
  return Object.prototype.hasOwnProperty.call(BRAND_ICON_FILES, serviceId)
}

/**
 * 取官方品牌图标的**扩展内 URL**（`chrome-extension://<id>/icons/services/<file>`）。
 *
 * ⚠️ 走 `chrome.runtime.getURL()` ⇒ 在扩展上下文里可用；
 * 单测里由 `tests/entry/mock-env.ts` 的 chrome 桩提供。
 *
 * @param serviceId 服务 id
 * @returns URL；该服务无品牌图标时返回 `null`
 */
export function getBrandIconUrl(serviceId: string): string | null {
  const file = BRAND_ICON_FILES[serviceId]
  if (!file) return null
  return chrome.runtime.getURL(`icons/services/${file}`)
}

/**
 * 「免费翻译服务」（原版 `TNe.free`）的图标 —— **自绘**。
 *
 * ⚠️ 原版那个是**沉浸式翻译自己的「LA」粉色 logo** ⇒ 属**原插件品牌资产**
 * ⇒ 禁区不搬 ⇒ 这里自绘一个等价的「圆形 + 渐变底」占位。
 * 用法同 `renderMoreServicesIcon()`。
 */
export function renderFreeServicesIcon(size = 24): string {
  const radius = size / 2
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"`,
    ` viewBox="0 0 ${size} ${size}" role="img" aria-hidden="true" focusable="false">`,
    `<circle cx="${radius}" cy="${radius}" r="${radius}" fill="#f43f7d"/>`,
    `<text x="50%" y="50%" dy="0.35em" text-anchor="middle"`,
    ` font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"`,
    ` font-size="${Math.round(size * 0.42)}" font-weight="700" fill="#ffffff">LA</text>`,
    `</svg>`,
  ].join('')
}

/**
 * 「更多翻译服务」导航项的图标（原版 `Qa("more")`，`popup.js` @1856098）。
 *
 * ⚠️ 原版 `Qa` 返回的是一张**通用齿轮 PNG**（不是品牌资产 ⇒ 已在
 * `public/icons/services/more.png`）⇒ 这里仍**自绘**「+」圆环，
 * 与真实服务的品牌圆底在视觉上区分开（它是**导航**，不是服务）。
 */
export function renderMoreServicesIcon(size = 24): string {
  const radius = size / 2
  const stroke = Math.max(1.4, size * 0.085)
  const arm = size * 0.22
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"`,
    ` viewBox="0 0 ${size} ${size}" role="img" aria-hidden="true" focusable="false">`,
    `<circle cx="${radius}" cy="${radius}" r="${radius - stroke / 2}" fill="none"`,
    ` stroke="currentColor" stroke-width="${stroke}" opacity="0.45"/>`,
    `<path d="M${radius - arm} ${radius}H${radius + arm}M${radius} ${radius - arm}V${radius + arm}"`,
    ` stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" opacity="0.75"/>`,
    `</svg>`,
  ].join('')
}

/**
 * 把图标定义渲染成一段 **SVG 字符串**（内联，不额外发请求）。
 *
 * ⚠️ 用 `<text>` 渲染字母 ⇒ 字体走系统栈，不会引入第三方字体。
 *
 * @param serviceId 服务 id
 * @param size 像素边长（原版 24×24）
 */
export function renderServiceIconSvg(serviceId: string, size = 24): string {
  const icon = getServiceIcon(serviceId)
  const radius = size / 2
  const fontSize = Math.round(size * (icon.initials.length > 1 ? 0.36 : 0.52))
  const foreground = icon.foreground ?? '#ffffff'
  const escaped = escapeXml(icon.initials)
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"`,
    ` viewBox="0 0 ${size} ${size}" role="img" aria-hidden="true" focusable="false">`,
    `<circle cx="${radius}" cy="${radius}" r="${radius}" fill="${icon.background}"/>`,
    `<text x="50%" y="50%" dy="0.35em" text-anchor="middle"`,
    ` font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"`,
    ` font-size="${fontSize}" font-weight="600" fill="${foreground}">${escaped}</text>`,
    `</svg>`,
  ].join('')
}

/**
 * 取服务的图标 **HTML 片段**（`<img>` 或内联 SVG），供下拉项 / 触发器使用。
 *
 * ⚠️ **有官方品牌图标 ⇒ `<img src="chrome-extension://…/icons/services/x.png">`**
 * （与原版同型：`<img>` + 空 `alt`）；
 * **无 ⇒ 内联自绘 SVG**（目录提供商 / 自定义提供商）。
 *
 * ⚠️ 原版的 `<img>` 是 `data:` URI；我方用**扩展内 URL**（不内联 base64
 * ⇒ bundle 不膨胀，且缓存友好）⇒ **DOM 结构同型、加载方式不同**。
 *
 * @param serviceId 服务 id
 * @param size 像素边长（原版 24×24）
 */
export function renderServiceIconHtml(serviceId: string, size = 24): string {
  const url = getBrandIconUrl(serviceId)
  if (url) {
    return `<img src="${escapeXml(url)}" alt="" width="${size}" height="${size}" />`
  }
  return renderServiceIconSvg(serviceId, size)
}

/**
 * 把图标定义渲染成一个 **`<img>` 元素**（设置页服务列表行 / 抽屉头用）。
 *
 * ⚠️ 原版用的是 `<img src="data:image/…;base64,…">`（`options_v2.js` @4223572 /
 * @4262223）⇒ **`<img>` 元素 + 空 `alt`**（装饰性）。
 * 我方同样用 `<img>`；有品牌图标时 `src` 指向扩展内的 PNG，
 * 无品牌图标时 `src` 是**自绘 SVG 的 data URI**
 * ⇒ DOM 结构与原版一致，且不搬运原插件自身品牌资产。
 *
 * @param serviceId 服务 id
 * @param size 像素边长（原版：列表行 32、抽屉头 48）
 */
export function createServiceIconElement(
  serviceId: string,
  size: number,
  className?: string,
): HTMLImageElement {
  const img = document.createElement('img')
  const url = getBrandIconUrl(serviceId)
  img.src = url ?? svgToDataUri(renderServiceIconSvg(serviceId, size))
  img.alt = ''
  img.width = size
  img.height = size
  if (className) img.className = className
  return img
}

/**
 * SVG 字符串 → `data:` URI。
 *
 * ⚠️ 用 `encodeURIComponent` 而不是 `unescape`+base64：
 * 避免非 ASCII 字符在 `btoa()` 里抛 `InvalidCharacterError`，
 * 也避免手写 base64 编码（多余且易错）。
 */
export function svgToDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

/** XML 文本转义（服务 id / 首字母理论上可控，仍按不可信输入处理）。 */
function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}
