/**
 * 语言工具：语言码映射、别名、RTL 判定。
 *
 * 证据：
 *   - Google 语言映射表（客户端码 → Google 码）：
 *     recovery/wakaru-unpack/content_main/DP.js 中 `langMap`（70 条）
 *   - RTL 语言列表：recovery/original-default-config.json → `rtlLanguages`
 *   - 语言别名：recovery/original-default-config.json → `inputLanguageCodeAlias`
 * 参见 docs/DESIGN.md §3、§4.2。
 */

/** 自动检测。 */
export const AUTO_LANG = 'auto'

/**
 * 客户端语言码 → Google Translate 语言码。
 *
 * 证据：EP.js 的 `sre` 数组（`langMap`）。注意 `zh-HK` 与 `zh-TW` 都映射到 `zh-TW`，
 * `pt-br` → `pt`，而 `pt` → `pt-PT`。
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
  'zh-SG': 'zh-CN',
  sr: 'sr',
  sn: 'sn',
  sd: 'sd',
  si: 'si',
  sk: 'sk',
  sl: 'sl',
  so: 'so',
  st: 'st',
  su: 'su',
  sv: 'sv',
  sw: 'sw',
  ta: 'ta',
  te: 'te',
  tg: 'tg',
  th: 'th',
  ti: 'ti',
  tr: 'tr',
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
export function toGoogleLang(lang: string): string {
  return GOOGLE_LANG_MAP[lang] ?? lang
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
