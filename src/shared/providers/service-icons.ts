/**
 * **翻译服务的图标**（popup「翻译服务」下拉行首的小图标）。
 *
 * ## 为什么不直接用原版图标
 *
 * 原版每个服务在配置里声明 `iconType`，由内置表 `VG`（`popup/popup.js:11266`）
 * 解析成一张 base64 PNG（Google / Bing / DeepSeek / Claude …）。
 * ⇒ 那是**原插件自带的第三方品牌素材**，按 SPEC §A.1 / §A.5 与
 * CLAUDE.md「禁区」**不搬运**。
 *
 * ## 我们的做法
 *
 * 每个服务一个**自绘的 SVG 路径**（24×24 viewBox），只用 `currentColor`
 * 与品牌主色的**纯色圆底**，避免复制商标图形：
 * - 免费引擎（Google / Bing）：纯色圆底 + **首字母**（G / B），
 *   字母用 SVG `<text>` 渲染 ⇒ 无第三方素材、任何分辨率都清晰。
 * - AI 服务：用**首字母**圆底（O / C / G / D …），同上一套机制。
 * - 自定义提供商：默认圆底 + 首字母（可由用户覆盖 `icon` 字段）。
 *
 * 渲染尺寸对齐原版 `.custom-select-item-img`（24×24，`margin-right: 8px`；
 * 暗色下 6px，见 `popup.js:1856-1866`）。
 *
 * 证据：
 * - 结构 `f(Y6, { item: r, isDefault: true })`（popup.js:95744）
 *   ⇒ 选中项也渲染 `<img class="custom-select-item-img">` + 名称。
 * - 尺寸 `width:24px; height:24px; margin-right:8px`（popup.js:1856-1860）。
 */

/** 单个服务的图标定义。 */
export interface ServiceIcon {
  /** 圆底填充色（品牌主色；无品牌色时用中性灰）。 */
  readonly background: string
  /** 圆底上的文字（首字母，1-2 个字符）。 */
  readonly initials: string
  /** 文字颜色（默认白；深色底上用深色字）。 */
  readonly foreground?: string
}

/** 已知服务的图标表（键 = 服务 id）。 */
const SERVICE_ICONS: Readonly<Record<string, ServiceIcon>> = Object.freeze({
  // ── 免费引擎 ──────────────────────────────────────────────
  google: { background: '#4285f4', initials: 'G' },
  bing: { background: '#00897b', initials: 'B' },

  // ── 内置 AI 服务 ──────────────────────────────────────────
  openai: { background: '#10a37f', initials: 'O' },
  claude: { background: '#d97757', initials: 'C' },
  gemini: { background: '#4285f4', initials: 'G' },
  deepl: { background: '#0f2b46', initials: 'D' },

  // ── 目录提供商（DESIGN §7）────────────────────────────────
  openrouter: { background: '#6467f2', initials: 'OR' },
  'opencode-zen': { background: '#3b3b3b', initials: 'OZ' },
  deepseek: { background: '#4d6bfe', initials: 'DS' },
  minimax: { background: '#ff6b35', initials: 'MM' },
  glm: { background: '#3859ff', initials: 'GLM' },
  kimi: { background: '#1f1f1f', initials: 'K' },
  mimo: { background: '#00b060', initials: 'Mi' },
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
 * 取服务的图标定义；未知服务返回**按 id 散列的兜底**（稳定、不随机）。
 *
 * @param serviceId 服务 id（如 `bing` / `deepseek` / 用户自定义的 `providerId`）
 */
export function getServiceIcon(serviceId: string): ServiceIcon {
  const known = SERVICE_ICONS[serviceId]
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
 * 「更多翻译服务」导航项的图标（原版 `Qa("more")`，`popup.js` @1856098）。
 *
 * 原版 `Qa` 同样返回一张内置 PNG（按 SPEC §A.1 不搬运）⇒ 自绘：
 * 「+」圆环，与真实服务的品牌圆底在视觉上区分开（它是**导航**，不是服务）。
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

/** XML 文本转义（服务 id / 首字母理论上可控，仍按不可信输入处理）。 */
function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}
