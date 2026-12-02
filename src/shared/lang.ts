/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * 语言工具：语言码映射、别名、RTL 判定。
 *
 * 证据：
 *   - Google 语言映射表（客户端码 → Google 码）：
 *     recovery-v1.34.4-unpack/wakaru-unpack/content_main/DP.js:19 的 `lre` 数组
 *     （113 条；`DP.js:474` `static langMap = new Map(lre)`）
 *   - RTL 语言列表：recovery-v1.34.4-unpack/original-default-config.json → `rtlLanguages`
 *   - 语言别名：recovery-v1.34.4-unpack/original-default-config.json → `inputLanguageCodeAlias`
 * 参见 docs/delivery/DESIGN.md §3、§4.2。
 */

import { STANDARD_LANGUAGE_CODES } from './languages.ts'

/** 自动检测。 */
export const AUTO_LANG = 'auto'

/**
 * 客户端语言码 → Google Translate 语言码。
 *
 * 证据：原版 `content_main/DP.js:19` 的 `lre` 数组（`DP.js:474` 的 `langMap`）。
 * 注意 `zh-HK` 与 `zh-TW` 都映射到 `zh-TW`，`pt-br` → `pt`，`pt` → `pt-PT`，
 * `fil` → `tl`（Google 的塔加洛语码）。
 *
 * ⚠️ 2026-11-24 对齐：此前这张表是 110 条（v1.34.3 的 `sre`），
 * 与 v1.34.4 的 `lre`（113 条）差 5 个码（`fil`/`sa`/`sm`/`sq`/`ug`）、
 * 多 2 个码（`ti`/`zh-SG`）⇒ 源语言命中这 5 个码时我们发 `auto`、原版发明确语言码。
 */
export const GOOGLE_LANG_MAP: Readonly<Record<string, string>> = Object.freeze({
  auto: 'auto',
  'zh-CN': 'zh-CN',
  'zh-HK': 'zh-TW',
  'zh-TW': 'zh-TW',
  yue: 'yue',
  en: 'en',
  af: 'af',
  am: 'am',
  ar: 'ar',
  az: 'az',
  be: 'be',
  'ber-Latn': 'ber-Latn',
  'ber-Tfng': 'ber-Tfng',
  bg: 'bg',
  bn: 'bn',
  bs: 'bs',
  ca: 'ca',
  ceb: 'ceb',
  co: 'co',
  cs: 'cs',
  cy: 'cy',
  da: 'da',
  de: 'de',
  el: 'el',
  eo: 'eo',
  es: 'es',
  et: 'et',
  eu: 'eu',
  fa: 'fa',
  fi: 'fi',
  fr: 'fr',
  fy: 'fy',
  ga: 'ga',
  gd: 'gd',
  gl: 'gl',
  gu: 'gu',
  ha: 'ha',
  haw: 'haw',
  he: 'he',
  hi: 'hi',
  hmn: 'hmn',
  hr: 'hr',
  ht: 'ht',
  hu: 'hu',
  hy: 'hy',
  id: 'id',
  ig: 'ig',
  is: 'is',
  it: 'it',
  ja: 'ja',
  jw: 'jw',
  ka: 'ka',
  kk: 'kk',
  km: 'km',
  kn: 'kn',
  ko: 'ko',
  ku: 'ku',
  ckb: 'ckb',
  ky: 'ky',
  la: 'la',
  lb: 'lb',
  lo: 'lo',
  lt: 'lt',
  lv: 'lv',
  mg: 'mg',
  mi: 'mi',
  mk: 'mk',
  ml: 'ml',
  mn: 'mn',
  mr: 'mr',
  ms: 'ms',
  mt: 'mt',
  my: 'my',
  ne: 'ne',
  nl: 'nl',
  no: 'no',
  ny: 'ny',
  pa: 'pa',
  pl: 'pl',
  ps: 'ps',
  'pt-br': 'pt',
  pt: 'pt-PT',
  ro: 'ro',
  ru: 'ru',
  sd: 'sd',
  sa: 'sa',
  si: 'si',
  sk: 'sk',
  sl: 'sl',
  sm: 'sm',
  sn: 'sn',
  so: 'so',
  sq: 'sq',
  sr: 'sr',
  st: 'st',
  su: 'su',
  sv: 'sv',
  sw: 'sw',
  ta: 'ta',
  te: 'te',
  tg: 'tg',
  th: 'th',
  fil: 'tl',
  tr: 'tr',
  ug: 'ug',
  uk: 'uk',
  ur: 'ur',
  uz: 'uz',
  vi: 'vi',
  xh: 'xh',
  yi: 'yi',
  yo: 'yo',
  zu: 'zu',
})

/**
 * RTL（从右到左）语言。
 * 证据：default_config.json → `rtlLanguages`
 */
export const RTL_LANGUAGES: ReadonlySet<string> = new Set([
  'ar',
  'arc',
  'az',
  'dv',
  'he',
  'ckb',
  'fa',
  'ur',
  'ug',
])

/**
 * 语言别名（用户输入 → 标准码）。
 * 证据：default_config.json → `inputLanguageCodeAlias`
 */
export const LANG_ALIASES: Readonly<Record<string, readonly string[]>> = Object.freeze({
  en: ['英文', '英语'],
  'zh-CN': ['zh', 'zh-Hant', '中文'],
  'zh-TW': ['zht', 'zh-Hant', '繁中'],
  ja: ['日语', '日文'],
  ko: ['韩语', '韩文'],
  fr: ['法语', '发文'],
  es: ['西班牙语', '西语'],
  ru: ['俄语', '俄文'],
  bo: ['藏语'],
})

/** 判断语言码是否为 RTL。 */
export function isRtl(lang: string): boolean {
  return RTL_LANGUAGES.has(lang)
}

/**
 * 把语言码映射到 Google 使用的码。
 * 未知语言码原样透传（与原版 `e.langMap.get(from) || "auto"` 的兜底一致）。
 */
/**
 * Bing（Edge）语言码 → 端点语言码。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/I6.js:25-355（`UBe`，82 条）。
 * 注意与 Google 的映射**不同**：`zh-CN` → `zh-Hans`、
 * `zh-HK`/`zh-TW` → `zh-Hant`、`bs` → `bs-Latn`、`wyw` → `lzh`。
 * 抓包实测：原版发往 edge.microsoft.com 的 `to` 参数是 `zh-Hans`。
 */
export const BING_LANG_MAP: Readonly<Record<string, string>> = Object.freeze({
  auto: '',
  yue: 'yue',
  ar: 'ar',
  ga: 'ga',
  et: 'et',
  bg: 'bg',
  is: 'is',
  pl: 'pl',
  bs: 'bs-Latn',
  fa: 'fa',
  da: 'da',
  de: 'de',
  ru: 'ru',
  fr: 'fr',
  'zh-HK': 'zh-Hant',
  'zh-TW': 'zh-Hant',
  fil: 'fil',
  fj: 'fj',
  fi: 'fi',
  gu: 'gu',
  kk: 'kk',
  he: 'he',
  ht: 'ht',
  ko: 'ko',
  ku: 'kmr',
  ckb: 'ku',
  nl: 'nl',
  ca: 'ca',
  'zh-CN': 'zh-Hans',
  wyw: 'lzh',
  cs: 'cs',
  kn: 'kn',
  otq: 'otq',
  tlh: 'tlh',
  hr: 'hr',
  lv: 'lv',
  lt: 'lt',
  ro: 'ro',
  mg: 'mg',
  mt: 'mt',
  mr: 'mr',
  ml: 'ml',
  ms: 'ms',
  mi: 'mi',
  my: 'my',
  bn: 'bn-BD',
  hmn: 'mww',
  af: 'af',
  pa: 'pa',
  'pt-br': 'pt',
  pt: 'pt-PT',
  ps: 'ps',
  ja: 'ja',
  sv: 'sv',
  sm: 'sm',
  'sr-Latn': 'sr-Latn',
  'sr-Cyrl': 'sr-Cyrl',
  no: 'nb',
  sk: 'sk',
  sl: 'sl',
  sw: 'sw',
  ty: 'ty',
  te: 'te',
  ta: 'ta',
  th: 'th',
  to: 'to',
  tr: 'tr',
  cy: 'cy',
  ur: 'ur',
  uk: 'uk',
  es: 'es',
  el: 'el',
  hu: 'hu',
  it: 'it',
  hi: 'hi',
  id: 'id',
  en: 'en',
  yua: 'yua',
  bo: 'bo',
  vi: 'vi',
  km: 'km',
  ug: 'ug',
})

/** Bing 语言码转换（未登记的语言码原样透传）。 */
export function toBingLang(lang: string): string {
  return BING_LANG_MAP[lang] ?? lang
}

/**
 * Bing **源**语言码（原版 `I6.js:396` `HP.get(from) ?? ""`）。
 *
 * 未登记 ⇒ 空串 ⇒ 原版 `if (o && o !== "auto")` 不写 `from` 参数（= 自动检测）。
 * ⚠️ 不能用 `toBingLang()`：它的兜底是「原样透传」，会把未登记码原样发出去。
 */
export function toBingSourceLang(lang: string): string {
  return BING_LANG_MAP[lang] ?? ''
}

export function toGoogleLang(lang: string): string {
  return GOOGLE_LANG_MAP[lang] ?? lang
}

/**
 * Google **源**语言码（原版 `DP.js:505` `e.langMap.get(from) || "auto"`）。
 *
 * 未登记 ⇒ `auto`（自动检测）。
 * ⚠️ 不能用 `toGoogleLang()`：它的兜底是「原样透传」（那是**目标**语言的口径，
 * 原版 `DP.js:506` `e.langMap.get(to) || to`）。
 */
export function toGoogleSourceLang(lang: string): string {
  return GOOGLE_LANG_MAP[lang] ?? 'auto'
}

/**
 * 解析用户输入的语言（可能是别名）。
 * 返回标准语言码，未识别时返回 `auto`。
 */
export function resolveLang(input: string): string {
  const trimmed = input.trim()
  if (!trimmed) return AUTO_LANG
  if (trimmed in GOOGLE_LANG_MAP) return trimmed
  for (const [code, aliases] of Object.entries(LANG_ALIASES)) {
    if (aliases.includes(trimmed)) return code
  }
  return AUTO_LANG
}

/** 判断两种语言码是否等价（zh-HK 与 zh-TW 视为等价）。 */
export function isSameLang(a: string, b: string): boolean {
  if (a === b) return true
  const norm = (l: string) => (l === 'zh-HK' ? 'zh-TW' : l)
  return norm(a) === norm(b)
}

/**
 * 语言码归一（原版 `We()`，jV.js:326）。
 *
 * `zh` / `zh-Hans*` / `zh-*` → `zh-CN`；`zh-HK*` → `zh-HK`；
 * `zh-Hant*` / `zh-TW*` / `yue*` → `zh-TW`；`iw` → `he`；`jv` → `jw`；
 * 其余在**原版标准语言码表**（`ni`，128 个码）里查，查不到就去掉 `-` 后再查，
 * 仍查不到 → `auto`。
 *
 * ⚠️ 标准码表用的是原版 `ni`（`recovery-v1.34.4-unpack/wakaru-unpack/content_main/Qi.js`），
 * **不是**引擎语言表 `GOOGLE_LANG_MAP`（113 项）：原版 `We()` 查的就是 `ni`，
 * 早前误用引擎语言表 ⇒ 原版 128 个码里有 20 个被折叠成 `auto`
 * ⇒ 同语言判定 `Yr()` 对这些码产生假阳性（源/目标都变 `auto`）。
 */
export function normalizeLangCode(lang: string | null | undefined): string {
  if (typeof lang !== 'string') return 'auto'
  const text = lang.toLowerCase()
  if (text === 'und') return 'auto'
  if (text === 'zh' || text.startsWith('zh-hans')) return 'zh-CN'
  if (text.startsWith('zh-hk')) return 'zh-HK'
  if (text.startsWith('zh-hant') || text.startsWith('zh-tw') || text.startsWith('yue')) {
    return 'zh-TW'
  }
  if (text.startsWith('zh-')) return 'zh-CN'
  if (text === 'iw') return 'he'
  if (text === 'jv') return 'jw'
  const standard = STANDARD_LANGUAGE_CODES
  const lower = standard.map((code) => code.toLowerCase())
  const at = lower.indexOf(text)
  if (at >= 0) return standard[at]
  if (text.includes('-')) {
    const head = text.split('-')[0]
    const hit = lower.indexOf(head)
    return hit >= 0 ? standard[hit] : 'auto'
  }
  return 'auto'
}

/**
 * 源语言与目标语言是否相同（原版 `Yr()`，mK_2.js:9815）。
 *
 * 原版在 `s2()`（entry.js:24036）里用它**跳过**同语言段落 ——
 * 中文页面（如 `developer.chrome.google.cn` 的中文镜像）整页都是中文，
 * 原版只译那些非中文的段落。
 *
 * @param source 检测出的源语言
 * @param target 目标语言
 * @param options.ignoreZhCNandZhTW `true` 时 zh-* 之间也算相同
 */
export function isSameTargetLang(
  source: string,
  target: string,
  options: { ignoreZhCNandZhTW?: boolean } = {},
): boolean {
  const from = normalizeLangCode(source)
  const to = normalizeLangCode(target)
  if (from === to) return true
  if (options.ignoreZhCNandZhTW === true) {
    return from.startsWith('zh') && to.startsWith('zh')
  }
  return false
}
