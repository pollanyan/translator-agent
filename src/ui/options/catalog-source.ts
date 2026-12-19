/**
 * 远端目录（AI 专家 / 术语库）的抓取、缓存与本地化。
 *
 * 证据：原版 `recovery-v1.35.4-unpack/wakaru-unpack/options_v2/$i.js`
 *   - `${X.BASE_AI_URL}api/plugins/meta.json` → `e6()`（`:459-463`）
 *     返回 `{ plugins: { <id>: {...} } }`，AI 专家条目字段为
 *     `id / version / extensionVersion / name / description / avatar / i18n / priority`。
 *   - 缓存读写 `qSt()`（`entry.js:129200-129245`）：storage key 见
 *     `entry.js:129177` 的 `N7e = { 'ai-assistants': 'settingsV2RemoteAiAssistantsCatalogV1',
 *     terms: 'settingsV2RemoteTermsCatalogV1' }`，值形如
 *     `{ version: 1, source: <url>, items: [...], updatedAt: <ms> }`，
 *     `GSt()`（`entry.js:129196-129210`）用它校验版本/来源/结构。
 *   - 抓取编排：原版 `U7()`（`entry.js:129247-129275`）是「先读缓存立即渲染，
 *     再并发刷新」。本项目按 2026-12-13 用户裁决改为「**仅缓存 + 手动刷新**」：
 *     打开设置页只读缓存（零第三方请求）；点「刷新目录」才抓远端；失败保留旧缓存。
 *   - 语言回退 `hK()`（`entry.js:128375-128381`）：
 *     `e.i18n?.[lang]?.name || e.name || e.id`，描述同理，缺省为空串。
 *
 * ⚠️ 与 ALIGNMENT D-* 的关系：原版把这些条目当作远端资产（含官方品牌名与头像），
 * 本模块**不打包任何条目数据**，只在用户手动刷新时按原版 URL 抓取；离线或
 * 服务不可用时走降级（显示本机缓存 + `catalogFallback` 提示）。
 */

/** 目录种类。对应原版 `N7e` 的两个 key。 */
export type CatalogKind = 'ai-assistants' | 'terms'

/** 缓存 storage key。逐字取自原版 `entry.js:129177`。 */
export const CATALOG_STORAGE_KEYS: Record<CatalogKind, string> = {
  'ai-assistants': 'settingsV2RemoteAiAssistantsCatalogV1',
  terms: 'settingsV2RemoteTermsCatalogV1',
}

/** AI 专家目录根地址。原版 `X.BASE_AI_URL`（`background/Pe.js:363`
 *  `"https://{{env}}ai.{{AI_HOST_NAME}}/"`，生产环境无 env 前缀 ⇒
 *  `https://ai.immersivetranslate.com/`）。 */
export const CATALOG_BASE_URL = 'https://ai.immersivetranslate.com/'

/**
 * 术语库目录根地址。原版 `config.termsBaseUrl`
 *  （`recovery-v1.36.5-unpack/original-1365/default_config.json` → `"https://assets.immersivetranslate.cn/static/terms/"`，
 *  也是 `T0()` 的默认参数，`entry.js:65521`）。
 */
export const TERMS_BASE_URL = 'https://assets.immersivetranslate.cn/static/terms/'

/** 缓存结构版本。原版 `O7e = 1`（`entry.js:129174`）。 */
const CATALOG_CACHE_VERSION = 1

/** 目录条目（AI 专家 / 术语库共用）。字段照原版远端 JSON。 */
export interface CatalogItem {
  id: string
  version?: string
  extensionVersion?: string
  name?: string
  description?: string
  avatar?: string
  details?: string
  priority?: number
  author?: string
  homepage?: string
  i18n?: Record<string, { name?: string; description?: string; details?: string }>
  [key: string]: unknown
}

interface CatalogCacheRecord {
  version: number
  source: string
  items: CatalogItem[]
  updatedAt: number
}

/** 抓取 URL。AI 专家是 `api/plugins/meta.json`（原版 `e6()`，`$i.js:459-463`）；
 *  术语库是 `<termsBaseUrl>meta/index.json`（原版 `T0()`，`entry.js:65521-65527`）。 */
function catalogUrl(kind: CatalogKind): string {
  return kind === 'ai-assistants'
    ? `${CATALOG_BASE_URL}api/plugins/meta.json`
    : `${TERMS_BASE_URL}meta/index.json`
}

/**
 * 把远端响应归一到 `CatalogItem[]`。
 *
 * 两种形状（都照原版）：
 * - AI 专家：`{ plugins: { <id>: {...} } }` ⇒ `Object.values(plugins)`
 *   （原版 `entry.js:129393-129395`）。
 * - 术语库：**顶层数组**（`assets.immersivetranslate.cn/static/terms/meta/index.json`
 *   实采为 `[{ id, name, description, author, glossary, langs, i18ns }]`，
 *   原版 `T0()` 直接 `return i`，无包裹）。
 *
 * 术语库的语言字段是 `i18ns`（复数），AI 专家是 `i18n` ⇒ 归一成同一个 `i18n`。
 */
function normalizeCatalogPayload(raw: unknown, kind: CatalogKind): CatalogItem[] | null {
  let values: unknown[] | null = null
  if (Array.isArray(raw)) {
    values = raw
  } else if (raw && typeof raw === 'object') {
    const record = raw as Record<string, unknown>
    const bucket =
      (record.plugins as Record<string, unknown> | undefined) ??
      (record.items as Record<string, unknown> | undefined)
    if (bucket) values = Object.values(bucket)
  }
  if (!values) return null
  const items: CatalogItem[] = []
  for (const v of values) {
    if (!v || typeof v !== 'object') continue
    const item = v as CatalogItem
    if (typeof item.id !== 'string') continue
    // 术语库用 `i18ns`（`T0()` 的产出）；统一到 `i18n`。
    if (!item.i18n && (item as { i18ns?: CatalogItem['i18n'] }).i18ns) {
      item.i18n = (item as { i18ns?: CatalogItem['i18n'] }).i18ns
    }
    items.push(item)
  }
  if (!items.length) return null
  // AI 专家按 `priority` 升序（原版 `$i.js:380-395` 尾部
  // `sort((l, u) => (l.priority || 0) - (u.priority || 0))`）；
  // 术语库原样返回（`T0()` 不排序）。
  return kind === 'ai-assistants'
    ? items.sort((a, b) => (a.priority || 0) - (b.priority || 0))
    : items
}

/** 原版 `GSt()` 的等价校验：版本 / 来源 / 结构都对才认这条缓存。 */
function parseCache(
  value: unknown,
  source: string,
): { items: CatalogItem[]; updatedAt: number } | null {
  if (!value || typeof value !== 'object') return null
  const record = value as Partial<CatalogCacheRecord>
  if (record.version !== CATALOG_CACHE_VERSION) return null
  if (record.source !== source) return null
  if (!Number.isFinite(record.updatedAt)) return null
  if (!Array.isArray(record.items)) return null
  if (!record.items.every((i) => !!i && typeof i.id === 'string')) return null
  return { items: record.items, updatedAt: record.updatedAt as number }
}

async function readCache(kind: CatalogKind): Promise<CatalogItem[] | null> {
  const key = CATALOG_STORAGE_KEYS[kind]
  try {
    const stored = await chrome.storage.local.get(key)
    const parsed = parseCache(stored[key], catalogUrl(kind))
    return parsed?.items ?? null
  } catch {
    return null
  }
}

async function writeCache(kind: CatalogKind, items: CatalogItem[]): Promise<void> {
  const key = CATALOG_STORAGE_KEYS[kind]
  const record: CatalogCacheRecord = {
    version: CATALOG_CACHE_VERSION,
    source: catalogUrl(kind),
    items,
    updatedAt: Date.now(),
  }
  try {
    await chrome.storage.local.set({ [key]: record })
  } catch {
    // 缓存写失败不影响本次渲染（原版 `qSt.write()` 同样返回 false 而不抛）。
  }
}

async function fetchCatalog(kind: CatalogKind): Promise<CatalogItem[] | null> {
  try {
    const response = await fetch(catalogUrl(kind), { credentials: 'omit' })
    if (!response.ok) return null
    return normalizeCatalogPayload(await response.json(), kind)
  } catch {
    return null
  }
}

/**
 * 已安装条目（只取排序需要的字段）。`AiAssistant` 结构上可直接传入。
 */
export interface InstalledCatalogEntry {
  id: string
  custom?: boolean | null
  priority?: number | null
}

/**
 * AI 专家排序，照原版 `ew()`（`options_v2/entry.js:128486` 附近）：
 * 目录条目 ∪ 已安装专家；**已安装优先**，其余按 `priority` 升序；
 * 已安装但不在目录里的条目也要保留。
 */
export function mergeAiCatalog(
  catalog: readonly CatalogItem[],
  installed: readonly InstalledCatalogEntry[],
): CatalogItem[] {
  const installedById = new Map(installed.map((assistant) => [assistant.id, assistant]))
  const merged = new Map<string, CatalogItem>()
  for (const item of catalog) {
    if (!item?.id) continue
    merged.set(item.id, (installedById.get(item.id) as unknown as CatalogItem) ?? item)
  }
  for (const assistant of installed) {
    if (assistant?.id && !assistant.custom) {
      merged.set(assistant.id, assistant as unknown as CatalogItem)
    }
  }
  return [...merged.values()].sort(
    (a, b) =>
      Number(installedById.has(b.id)) - Number(installedById.has(a.id)) ||
      (a.priority ?? 0) - (b.priority ?? 0),
  )
}

/**
 * 内置术语库的 CSV 下载地址（原版 `SCe()` @1936539）。
 *
 * - 有 `auto` 词表 ⇒ `${termsBaseUrl}glossaries/<id>.csv?hash=<langsHash.auto>`；
 * - 否则按目标语言 ⇒ `${termsBaseUrl}glossaries/<id>_<lang>.csv?hash=<langsHash[lang]>`。
 *
 * 只返回**语言兼容**（`ZSt()`）的地址；不兼容 ⇒ 空数组（该行不该出现在列表里）。
 */
export function termGlossaryUrls(
  item: CatalogItem,
  targetLanguage: string,
): { url: string; lang: string }[] {
  const langs = Array.isArray(item.langs) && item.langs.length > 0 ? item.langs : ['auto']
  const hashOf = (lang: string) => {
    const table = item.langsHash as Record<string, string> | undefined
    return table?.[lang] ?? ''
  }
  if (langs.includes('auto')) {
    return [
      {
        url: `${TERMS_BASE_URL}glossaries/${encodeURIComponent(item.id)}.csv?hash=${hashOf('auto')}`,
        lang: 'auto',
      },
    ]
  }
  if (targetLanguage && langs.includes(targetLanguage)) {
    return [
      {
        url:
          `${TERMS_BASE_URL}glossaries/${encodeURIComponent(item.id)}` +
          `_${encodeURIComponent(targetLanguage)}.csv?hash=${hashOf(targetLanguage)}`,
        lang: targetLanguage,
      },
    ]
  }
  return []
}

/**
 * 只读缓存（打开设置页用）。
 *
 * 2026-12-13 用户裁决：目录改为「仅缓存 + 手动刷新」⇒ 打开设置页**不发任何
 * 网络请求**；没有缓存时返回 `null`，由页面显示「目录尚未下载，点击刷新」。
 */
export async function loadCachedCatalog(kind: CatalogKind): Promise<CatalogItem[] | null> {
  return readCache(kind)
}

/**
 * 手动刷新：抓远端 → 写缓存 → 返回条目。
 *
 * 失败时返回 `null` 且**不覆盖旧缓存**（原版 `U7()` 刷新失败沿用缓存的语义）。
 * 只有用户点「刷新目录」时才会调用 ⇒ 设置页打开阶段零第三方请求。
 */
export async function refreshCatalog(kind: CatalogKind): Promise<CatalogItem[] | null> {
  const fresh = await fetchCatalog(kind)
  if (!fresh) return null
  await writeCache(kind, fresh)
  return fresh
}

/** 语言回退。原版 `hK()`（`entry.js:128375-128381`）。 */
export function resolveCatalogText(
  item: CatalogItem,
  lang: string,
): { name: string; description: string; details: string } {
  const localized = item.i18n?.[lang]
  return {
    name: localized?.name || item.name || item.id,
    description: localized?.description || item.description || '',
    details: localized?.details || item.details || '',
  }
}
