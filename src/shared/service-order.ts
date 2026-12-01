/**
 * 翻译服务下拉排序（原版 `defaultTranslationServicesOrder` 消费点）。
 *
 * 证据（v1.35.4）：
 * - 排序键 `O$()` popup.js:51445-51457：`indexOf(id)`，未登记 = `list.length + wv(id)`；
 *   `wv()` :51458-51479 按 -free/-pro/-max 分档（100/200/300）。
 * - 出厂列表 `defaultTranslationServicesOrder`（23 项，见 schema 默认值）。
 *
 * 本项目服务 id 与原版命名不同（我们用 `google`/`bing`/`deepseek`，原版用
 * `google-free`/`bing-free`/`deepseek-pro`），故先做 id 映射再排序。
 *
 * ⚠️ 原版还用该列表做**可见性白名单**（`Jc()` content_main/qL.js:2149-2161：
 * `visible == null` 时仅列表内服务可见）。本项目按 SPEC §4「配置好的服务必须能用」
 * 保持全部已配置服务可见 —— 这是有意差异，只借排序语义。
 */

/** 本项目服务 id → 原版 `defaultTranslationServicesOrder` 中的 id。 */
const ID_TO_ORIGINAL: Record<string, string> = {
  google: 'google-free',
  bing: 'bing-free',
  deepl: 'deepl-pro',
  openai: 'openai-pro',
  claude: 'claude-pro',
  gemini: 'gemini-pro',
  openrouter: 'openrouter-pro',
  'opencode-zen': 'opencode-pro',
  deepseek: 'deepseek-pro',
  minimax: 'minimax-pro',
  glm: 'zhipu-pro',
  kimi: 'kimi-pro',
  mimo: 'mimo-pro',
}

/** 未登记服务的分档（原版 `wv()`：free=100 / pro=200 / max=300 / 其它=400）。 */
function tierOf(originalId: string): number {
  if (originalId.includes('-free') || originalId.startsWith('free-')) return 100
  if (originalId.includes('-pro')) return 200
  if (originalId.includes('-max')) return 300
  return 400
}

/** 服务的排序键（越小越靠前）。 */
export function serviceOrderKey(serviceId: string, order: readonly string[]): number {
  const originalId = ID_TO_ORIGINAL[serviceId] ?? serviceId
  const index = order.indexOf(originalId)
  if (index >= 0) return index
  return order.length + tierOf(originalId)
}

/** 按原版列表顺序给服务排序（稳定排序，相同 key 保持原顺序）。 */
export function sortServicesByOrder<T extends { id: string }>(
  services: readonly T[],
  order: readonly string[],
): T[] {
  return services
    .map((service, index) => ({ service, index, key: serviceOrderKey(service.id, order) }))
    .sort((a, b) => a.key - b.key || a.index - b.index)
    .map((entry) => entry.service)
}
