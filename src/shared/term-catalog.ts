/**
 * 术语库模型、排序与合并（纯函数，零 zod 依赖）。
 *
 * 原版证据（现行基线 `v1.36.5`；下列 @ 坐标来自历史基线 `v1.35.4` 解包
 * `options_v2/entry.js`，映射说明见 `docs/process/BASELINE-HISTORY.md`）：
 * - `xK()` @4103757 —— `author === "self" || id.startsWith("custom-")` ⇒「我的术语库」；
 * - `rLe()` @4103838 —— 排序：启用优先 → `order ?? 9` 升序 →
 *   `lastUserOpTime` 降序 → `id.localeCompare`；
 * - `ZSt()` @4103832 —— 目录条目的语言兼容判定；
 * - `oLe()` @4104277 —— 把「本地已安装术语库」与「远端目录」合成
 *   `{ mine, builtin }` 两组行（已安装项覆盖目录项的展示字段，但保留 `configured`）。
 *
 * 本模块只描述**数据与排序**；远端抓取/缓存见 `src/ui/options/catalog-source.ts`，
 * zod 校验见 `src/shared/schema/term-libraries.ts`。
 */

import { matchUrlPattern } from './url-match.ts'

/** 单条术语（原版 `glossaries` 数组项：`k` 原文、`v` 译文、`tl` 目标语言）。 */
export interface GlossaryPair {
  k: string
  v: string
  /** 目标语言（原版 CSV 的 `tgt_lng`；空 = 通用）。 */
  tl?: string
}

/** 术语库对象（本地已安装项 = 远端目录项 + `glossaries` / `active` / …）。 */
export interface TermLibrary {
  id: string
  name?: string
  description?: string
  /** `self` = 用户自建（「我的术语库」）；`immersive` = 官方内置。 */
  author?: string
  active?: boolean
  order?: number
  lastUserOpTime?: number
  langs?: string[]
  langsHash?: Record<string, string>
  /**
   * 术语库适用的网站（原版 `matches`，`*` = 所有网站）。
   * 缺省 = 旧配置 / 内置目录项 ⇒ 视为所有网站；空数组 = 不适用任何网站。
   */
  matches?: string[]
  glossaries?: GlossaryPair[]
  i18ns?: Record<string, { name?: string; description?: string }>
  [key: string]: unknown
}

/** 目录条目（远端 `meta/index.json` 的单项，字段与 `TermLibrary` 同形）。 */
export type TermCatalogEntry = TermLibrary

/** 列表行（原版 `oLe()` 的返回项）。 */
export interface TermListEntry {
  term: TermCatalogEntry
  /** 本地是否已有该库（决定启用时是否需要先下载）。 */
  configured: boolean
  active: boolean
}

/** 默认术语库 id（原版 `meta/index.json` 也用 `default`）。 */
export const DEFAULT_TERM_LIBRARY_ID = 'default'

/** 原版 `xK()`：是否属于「我的术语库」。 */
export function isCustomTermLibrary(library: Pick<TermLibrary, 'id' | 'author'>): boolean {
  return library.author === 'self' || library.id.startsWith('custom-')
}

/**
 * 出厂默认术语库。
 *
 * 原版 `terms.default` / `terms.defaultDescription`（界面语言文案）：
 * 中文「默认术语库 / 默认常见术语库，包含常见术语」，英文
 * 「Default Glossary / Default glossary containing common terms」。
 * `author: "self"`、`langs: ["auto"]` 与远端 `meta/index.json` 的 `default` 项一致。
 */
export function createDefaultTermLibrary(pairs: readonly GlossaryPair[] = []): TermLibrary {
  return {
    id: DEFAULT_TERM_LIBRARY_ID,
    name: '默认术语库',
    description: '默认常见术语库，包含常见术语',
    author: 'self',
    active: false,
    langs: ['auto'],
    langsHash: {},
    glossaries: pairs.map((pair) => ({ ...pair })),
    i18ns: {
      'zh-CN': { name: '默认术语库', description: '默认常见术语库，包含常见术语' },
      'zh-TW': { name: '預設術語庫', description: '預設常見術語庫，包含常見術語' },
      en: { name: 'Default Glossary', description: 'Default glossary containing common terms' },
    },
  }
}

/** 新建自定义术语库的骨架（原版 `custom-*` 前缀，`author: "self"`）。 */
export function createCustomTermLibrary(name = ''): TermLibrary {
  const suffix = Math.random().toString(36).slice(2, 8)
  return {
    id: `custom-${Date.now().toString(36)}-${suffix}`,
    name,
    description: '',
    author: 'self',
    active: false,
    langs: ['auto'],
    langsHash: {},
    glossaries: [],
    i18ns: {},
  }
}

function orderOf(term: TermCatalogEntry): number {
  return typeof term.order === 'number' ? term.order : 9
}

function opTimeOf(term: TermCatalogEntry): number {
  return Number(term.lastUserOpTime ?? 0) || 0
}

/** 原版 `rLe()`：启用优先 → order↑ → lastUserOpTime↓ → id。 */
export function compareTermLibraries(a: TermCatalogEntry, b: TermCatalogEntry): number {
  if (!!a.active !== !!b.active) return a.active ? -1 : 1
  return orderOf(a) - orderOf(b) || opTimeOf(b) - opTimeOf(a) || a.id.localeCompare(b.id)
}

export function sortTermLibraries<T extends TermCatalogEntry>(list: readonly T[]): T[] {
  return list.slice().sort(compareTermLibraries)
}

/** 原版 `ZSt()`：目录条目是否适配目标语言。 */
export function isTermLanguageCompatible(
  term: Pick<TermCatalogEntry, 'langs'>,
  targetLanguage: string,
): boolean {
  const langs = term.langs
  if (!Array.isArray(langs) || langs.length === 0) return true
  return langs.includes('auto') || langs.includes(targetLanguage)
}

/**
 * 术语库是否适用于该页面（原版 `matches` 语义）。
 *
 * - `matches` 缺省（旧配置 / 内置目录项）⇒ 所有网站；
 * - 空数组 ⇒ 不适用于任何网站；
 * - 否则按全站共用的 URL 通配匹配器判定（`*` = 所有网站）。
 */
export function termLibraryMatchesUrl(library: Pick<TermLibrary, 'matches'>, url: string): boolean {
  const matches = library.matches
  if (matches === undefined) return true
  if (!Array.isArray(matches) || matches.length === 0) return false
  return matchUrlPattern(url, matches)
}

/**
 * 原版 `oLe()`：合成「我的术语库」与「内置术语库」两组行。
 *
 * - `mine` = 本地 `author === "self" || id.startsWith("custom-")` 的库；
 * - `builtin` = 远端目录（按目标语言过滤）∪ 本地非自定义库，排除 `default`；
 *   本地已安装项覆盖目录项的展示字段，`configured` 标记是否已下载。
 */
export function mergeTermCatalog(
  catalog: readonly TermCatalogEntry[],
  installed: readonly TermLibrary[],
  targetLanguage: string,
): { mine: TermListEntry[]; builtin: TermListEntry[] } {
  const installedById = new Map(installed.map((library) => [library.id, library]))
  const mine = installed
    .filter(isCustomTermLibrary)
    .map((term) => ({
      term,
      configured: true,
      active: term.active === true,
    }))
    .sort((a, b) => compareTermLibraries(a.term, b.term))

  const compatible = new Map(
    catalog
      .filter((entry) => !!entry?.id && isTermLanguageCompatible(entry, targetLanguage))
      .map((entry) => [entry.id, entry]),
  )
  const ids = [
    ...new Set([
      ...compatible.keys(),
      ...installed.filter((tool) => !isCustomTermLibrary(tool)).map((tool) => tool.id),
    ]),
  ].filter((id) => id !== DEFAULT_TERM_LIBRARY_ID)
  const builtin = ids
    .map((id) => {
      const local = installedById.get(id)
      const remote = compatible.get(id)
      const term = local ? { ...remote, ...local } : remote
      return {
        term: term as TermCatalogEntry,
        configured: !!local,
        active: local?.active === true,
      }
    })
    .filter((entry) => !!entry.term)
    .sort((a, b) => compareTermLibraries(a.term, b.term))

  return { mine, builtin }
}

/** 解析一行 CSV（支持双引号包裹与 `""` 转义）。 */
function splitCsvLine(line: string): string[] {
  const out: string[] = []
  let value = ''
  let quoted = false
  for (let index = 0; index < line.length; index++) {
    const char = line[index]
    if (quoted) {
      if (char === '"') {
        if (line[index + 1] === '"') {
          value += '"'
          index++
        } else {
          quoted = false
        }
      } else {
        value += char
      }
    } else if (char === '"') {
      quoted = true
    } else if (char === ',') {
      out.push(value)
      value = ''
    } else {
      value += char
    }
  }
  out.push(value)
  return out
}

/**
 * 解析内置术语库 CSV（原版 `SCe()` @1936539 的下载内容格式）：
 * 表头 `source,target,tgt_lng`，逐行 `Elon Musk,埃隆·马斯克,zh-CN`。
 *
 * @param fallbackLanguage 文件按语言拆分时的语言（`<id>_<lang>.csv`）；
 *   `tgt_lng` 缺省时用它（原版 `tl: m.tl?.trim() || s`）。
 */
export function parseGlossaryCsv(text: string, fallbackLanguage = ''): GlossaryPair[] {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/)
  const out: GlossaryPair[] = []
  for (const line of lines) {
    if (!line.trim()) continue
    const cells = splitCsvLine(line)
    const k = (cells[0] ?? '').trim()
    const v = (cells[1] ?? '').trim()
    if (!k || !v) continue
    // 跳过表头（`source,target,tgt_lng`）。
    if (out.length === 0 && k.toLowerCase() === 'source' && v.toLowerCase() === 'target') continue
    const tl = (cells[2] ?? '').trim() || fallbackLanguage || undefined
    out.push(tl ? { k, v, tl } : { k, v })
  }
  return out
}
