/**
 * 语言代码 → 显示名（共享）。
 *
 * 用途：popup 的语言下拉 + **右键菜单的动态标题**（原版
 * `browser.toggleTranslatePage` = 「翻译为{targetLanguage}」，
 * 见原版 locales.json zh-CN）。
 *
 * ⚠️ 右键菜单在 **Service Worker** 里渲染，不能用 popup 的 i18n 通道
 * （`chrome.i18n` 在 SW 里可用，但本项目的 UI 文案键在 `_locales` 里是
 * `ui_*`；这里用固定中英文映射，避免 popup 与 SW 两套文案不一致）。
 *
 * 语言码表与语言名均来自原版（见 `languages-data.ts` 的生成说明）：
 * 128 个语言码（原版 `ni`），6 套本地化名（原版 `Xj`/`v1`/`T1`/`x1`/`S1`/`C1`）。
 */

import { LANGUAGE_NAME_DATA } from './languages-data.ts'

export interface LanguageEntry {
  code: string
  /** 中文名（菜单标题用，界面上显示中文最直观）。 */
  zh: string
  /** 英文名。 */
  en: string
}

/**
 * 原版「全部语言」特殊码。
 *
 * 原版 `ni` 码表里没有它，但 6 套语言名表里都有（`Xj["<all>"] = "All Languages"`、
 * `T1["<all>"] = "所有语言"` …），且设置页的**语言多选器**会把它追加进候选
 * （`N4()`：`languages.concat("<all>")`，`options/entry.js:33070`）；
 * 页面级「总是翻译」判定里它也表示「所有语言」（`Ahe()`，`content_main/entry.js:46930`）。
 */
export const ALL_LANGUAGES_CODE = '<all>'

/**
 * 支持的语言列表（顺序 = 原版标准码表顺序，`ni` / `mi` / `Kr` 三处一致）。
 *
 * ⚠️ 含 `auto`（自动检测）—— 原版把 `auto` 也放在同一张码表里
 * （`options/Zi.js` 的 `mi` 首项即 `auto`），UI 侧按下拉用途决定是否展示。
 *
 * ⚠️ **不含 `<all>`**（原版的语言下拉里也没有它；它只出现在设置页的语言多选器）。
 */
export const LANGUAGES: readonly LanguageEntry[] = Object.freeze(
  LANGUAGE_NAME_DATA.filter((entry) => entry.code !== ALL_LANGUAGES_CODE).map((entry) =>
    Object.freeze({ code: entry.code, zh: entry.zhCN, en: entry.en }),
  ),
)

/** 原版标准语言码表（`ni`，128 个，含 `auto`，不含 `<all>`）。 */
export const STANDARD_LANGUAGE_CODES: readonly string[] = Object.freeze(
  LANGUAGES.map((entry) => entry.code),
)

const NAME_BY_CODE = new Map(LANGUAGE_NAME_DATA.map((entry) => [entry.code, entry]))

/**
 * 保序去重（原版 `Q$()` / `PE()` 的内部行为：`Set` 记录已取过的值）。
 */
function dedupe(codes: readonly string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const code of codes) {
    if (seen.has(code)) continue
    seen.add(code)
    out.push(code)
  }
  return out
}

/**
 * 语言下拉排序（复刻原版 `RE()`，`popup/popup.js:55281`；
 * 设置页用同名副本 `Xl()`，`options/entry.js:36977`）。
 *
 * 原版顺序：
 * 1. `l`：前 `headCount` 个码里属于 {自动检测, 界面语言, 英语} 的（按码表顺序）；
 *    设置页改用 `priorityLanguages`（当前目标语言 + 界面语言）。
 * 2. `d`：最近使用的语言（不在 1 里、且不是 auto）。
 * 3. `p`：前 `headCount` 个码里剩下的。
 * 4. `b`：其余语言，按**本地化名**排序（`localeCompare`）。
 *
 * @param codes 候选语言码（原版码表顺序）
 * @param interfaceLanguage 界面语言码
 */
export function orderLanguages(
  codes: readonly string[],
  interfaceLanguage: string,
  options: {
    headCount?: number
    priorityLanguages?: readonly string[]
    recentLanguages?: readonly string[]
    recentLimit?: number
  } = {},
): string[] {
  const headCount = options.headCount ?? 12
  const present = new Set(codes)
  const head = codes.slice(0, headCount)
  let priority: string[]
  let excluded: Set<string>
  if (options.priorityLanguages) {
    // 原版 `Q$()`（`options/entry.js:250477`）/ `PE()`：**去重**后再按谓词过滤
    // （内部用 `Set` 记录已取过的值）⇒ 优先语言重复时只保留一份。
    priority = dedupe(options.priorityLanguages).filter(
      (code) => present.has(code) && code !== 'placeholder',
    )
    excluded = new Set(priority)
  } else {
    const seeds = ['auto', interfaceLanguage, 'en']
    priority = head.filter((code) => seeds.includes(code))
    excluded = new Set(seeds.filter((code) => present.has(code)))
  }
  const recent = dedupe(options.recentLanguages ?? []).filter(
    (code) => present.has(code) && code !== 'auto' && code !== 'placeholder' && !excluded.has(code),
  )
  const recentLimit = options.recentLimit ?? 5
  const recentUsed = recent.slice(0, recentLimit)
  const recentSet = new Set(recentUsed)
  const rest = head.filter((code) => !excluded.has(code) && !recentSet.has(code))
  const picked = new Set([...priority, ...recentUsed, ...rest])
  const tail = codes.filter((code) => !picked.has(code))
  tail.sort((a, b) =>
    languageLabel(a, interfaceLanguage, true).localeCompare(
      languageLabel(b, interfaceLanguage, true),
      interfaceLanguage,
    ),
  )
  return [...priority, ...recentUsed, ...rest, ...tail]
}

/**
 * 取语言的显示名。
 *
 * @param code 语言代码（如 `zh-CN`）
 * @param locale 'zh' | 'en'
 */
export function languageName(code: string, locale: 'zh' | 'en' = 'zh'): string {
  const entry = NAME_BY_CODE.get(code)
  if (entry) return locale === 'zh' ? entry.zhCN : entry.en
  // 未知代码：原样返回（不猜）
  return code
}

/**
 * 界面标签合成（复刻原版 `Ht()`，`options/nn.js:28-58`；
 * popup 的同名副本 `Xi()`，`popup/popup.js:55335`）。
 *
 * 原版逻辑：
 * - 6 套本地化名按界面语言取：`zh-CN`/`zh-TW`/`zh-HK`/`en`/`ja`/`ko`；
 * - 界面语言不在其中 ⇒ 用英文名；
 * - 语言码 ≠ 界面语言且原生名 ≠ "All Languages" ⇒ 追加「(原生名)」；
 * - `auto` / `placeholder` 只返回主名。
 *
 * @param code 语言码
 * @param interfaceLanguage 界面语言码（如 `zh-CN`；缺省按 `zh-CN` 处理）
 * @param plain 只返回本地化名，不追加「(原生名)」（原版 `Ht()` 的第 4 个参数
 *   `r=true`，设置页选中态用：`options/entry.js:29580`）
 */
export function languageLabel(code: string, interfaceLanguage = 'zh-CN', plain = false): string {
  const entry = NAME_BY_CODE.get(code)
  if (!entry) return code
  const localized: Record<string, string | undefined> = {
    'zh-CN': entry.zhCN,
    'zh-TW': entry.zhTW,
    'zh-HK': entry.zhTW,
    en: entry.en,
    ja: entry.ja,
    ko: entry.ko,
  }
  const native = entry.native
  const english = entry.en
  const differs = code !== interfaceLanguage && native !== 'All Languages'
  const primary = localized[interfaceLanguage]
  if (primary) {
    if (plain || code === 'auto' || code === 'placeholder') return primary
    return differs ? `${primary} (${native})` : primary
  }
  return differs ? `${english} (${native})` : english
}

/**
 * 原版 `Ahe()`（`content_main/entry.js:46930-46950`）：页面级
 * 「总是翻译 / 从不翻译」**语言**模式是否命中。
 *
 * 原版逻辑（逐字语义）：
 * ```js
 * let n = translationLanguagePattern.matches || [];
 * let r = translationLanguagePattern.excludeMatches || [];
 * if (r.length > 0) {
 *   if (r.includes(e) || r.includes("<all>")) return false;      // 排除优先
 *   for (let i of r) if (i.includes("*") && new RegExp(i).test(e)) return false;
 * }
 * if (n.length === 0) return false;
 * if (n.includes(e) || n.includes("<all>")) return true;
 * for (let i of n) if (i.includes("*") && new RegExp(i).test(e)) return true;
 * return false;
 * ```
 * ⇒ ① `excludeMatches` **优先**（命中即不自动翻译）；
 * ② `<all>` = 全部语言；
 * ③ 含 `*` 的项按**正则**匹配（原版直接 `new RegExp(item)`）。
 *
 * ⚠️ 与本项目 `isSameTargetLang()` 的区别：原版 `Ahe()` 用**字符串相等**
 * （不是语言等价判定）；段落级排除才用 `Yr()`（语言等价）。
 *
 * ⚠️ 安全偏离：原版 `new RegExp(item)` 遇到非法正则会**抛异常**（整页崩），
 * 本实现改为「非法正则跳过该项」（try/catch）—— 只影响用户自己写坏的 pattern。
 */
export function matchLanguagePattern(code: string, patterns: readonly string[]): boolean {
  if (!code || code === 'auto') return false
  for (const pattern of patterns) {
    if (pattern === code || pattern === '<all>') return true
    if (pattern.includes('*')) {
      try {
        if (new RegExp(pattern).test(code)) return true
      } catch {
        // 非法正则：跳过该项（原版会抛异常）。
      }
    }
  }
  return false
}
