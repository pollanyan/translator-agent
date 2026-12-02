/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * 同语系语言判定（原版 `k9()` + `PN` 表）。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js
 *   `PN` @17714-17841（语系分类表）、`k9()` @17842-17857。
 *
 * 原版行为：译文主题为 `none` 且顶层 `sameLangTranslationTheme !== "none"` 时，
 * 若段落语言与目标语言属于**同一语系**（latin / cjk / cyrillic / rtl / other），
 * 改用该主题（出厂 `background`）——给相近语言的译文加背景色以便与原文区分。
 * 出厂 `sameLangTranslationTheme = "background"`（original-default-config.json）
 * ⇒ 默认开启，属影响默认可观察行为的复刻缺口（F-043 B 类）。
 *
 * 与「同语言不译」的区别：同语言段落已被请求级过滤（`isSameTargetLang`）丢弃，
 * 这里处理的是**相近但不同**的语言（中日韩互译、英法德互译）。
 */

/** 语系分类（原版 `PN` 表的值域）。 */
export type LanguageFamily = 'latin' | 'cjk' | 'cyrillic' | 'rtl' | 'other'

/** 原版 `PN`（entry.js:17714-17841）逐字复刻。 */
const PN: Record<string, LanguageFamily> = {
  af: 'latin',
  az: 'latin',
  tn: 'latin',
  bs: 'latin',
  ca: 'latin',
  ceb: 'latin',
  co: 'latin',
  cs: 'latin',
  cy: 'latin',
  da: 'latin',
  de: 'latin',
  en: 'latin',
  eo: 'latin',
  es: 'latin',
  et: 'latin',
  eu: 'latin',
  fi: 'latin',
  fil: 'latin',
  fj: 'latin',
  fr: 'latin',
  fy: 'latin',
  ga: 'latin',
  gd: 'latin',
  gl: 'latin',
  ha: 'latin',
  haw: 'latin',
  hmn: 'latin',
  hr: 'latin',
  ht: 'latin',
  hu: 'latin',
  id: 'latin',
  ig: 'latin',
  is: 'latin',
  it: 'latin',
  jw: 'latin',
  ku: 'latin',
  la: 'latin',
  lb: 'latin',
  lt: 'latin',
  lv: 'latin',
  mg: 'latin',
  mi: 'latin',
  ms: 'latin',
  mt: 'latin',
  mww: 'latin',
  nl: 'latin',
  no: 'latin',
  ny: 'latin',
  otq: 'latin',
  pl: 'latin',
  pt: 'latin',
  'pt-br': 'latin',
  ro: 'latin',
  sk: 'latin',
  sl: 'latin',
  sm: 'latin',
  sn: 'latin',
  so: 'latin',
  sq: 'latin',
  sr: 'latin',
  'sr-Latn': 'latin',
  st: 'latin',
  su: 'latin',
  sv: 'latin',
  sw: 'latin',
  tlh: 'latin',
  'tlh-Qaak': 'latin',
  to: 'latin',
  tr: 'latin',
  ty: 'latin',
  uz: 'latin',
  vi: 'latin',
  xh: 'latin',
  yo: 'latin',
  yua: 'latin',
  zu: 'latin',
  'ur-roman': 'latin',
  ja: 'cjk',
  ko: 'cjk',
  wyw: 'cjk',
  yue: 'cjk',
  'zh-CN': 'cjk',
  'zh-HK': 'cjk',
  'zh-TW': 'cjk',
  'zh-CN-NE': 'cjk',
  be: 'cyrillic',
  bg: 'cyrillic',
  kk: 'cyrillic',
  ky: 'cyrillic',
  mk: 'cyrillic',
  mn: 'cyrillic',
  ru: 'cyrillic',
  'sr-Cyrl': 'cyrillic',
  tg: 'cyrillic',
  uk: 'cyrillic',
  ar: 'rtl',
  ckb: 'rtl',
  fa: 'rtl',
  he: 'rtl',
  ps: 'rtl',
  sd: 'rtl',
  ug: 'rtl',
  ur: 'rtl',
  yi: 'rtl',
  bn: 'other',
  gu: 'other',
  hi: 'other',
  kn: 'other',
  ml: 'other',
  mr: 'other',
  ne: 'other',
  pa: 'other',
  sa: 'other',
  si: 'other',
  ta: 'other',
  te: 'other',
  'mn-Mong': 'other',
  am: 'other',
  bo: 'other',
  el: 'other',
  hy: 'other',
  ka: 'other',
  km: 'other',
  lo: 'other',
  my: 'other',
  th: 'other',
}

/** 取语言码所属语系；未登记的语言码返回 `undefined`。 */
export function languageFamily(code: string | null | undefined): LanguageFamily | undefined {
  return code ? PN[code] : undefined
}

/**
 * 原版 `k9()` 的选主题语义。
 *
 * @param translationTheme 当前译文主题（`state.translationTheme`）
 * @param sameLangTheme 顶层 `sameLangTranslationTheme`（出厂 `background`）
 * @param paragraphLang 段落语言（`languageByLocal`，检测不出为 `auto`）
 * @param clientLang 用户指定的源语言（`languageByClient`，`auto` 表示未指定）
 * @param targetLang 目标语言
 * @returns 本段最终生效的译文主题
 */
export function resolveParagraphTheme(
  translationTheme: string,
  sameLangTheme: string,
  paragraphLang: string | null | undefined,
  clientLang: string | null | undefined,
  targetLang: string,
): string {
  // 原版 :17843：主题已设（非 none）或同语言主题关闭 ⇒ 直接用当前主题。
  if (translationTheme !== 'none' || sameLangTheme === 'none') return translationTheme
  // 原版 :17846-17849：用户指定了源语言时，比较用 client 语言。
  const effective = clientLang && clientLang !== 'auto' ? clientLang : paragraphLang
  // 原版 :17850：没有语言（或 auto）⇒ 不触发。
  if (!effective || effective === 'auto') return translationTheme
  // 原版 :17853：**两边语系相同**才用同语言主题。
  // ⚠️ 原版用 `PN[x] == PN[target]`，未登记语言两侧都是 undefined 也判相等
  // （`undefined == undefined` ⇒ true）⇒ 逐字保留该行为。
  const fromFamily = languageFamily(effective)
  const toFamily = languageFamily(targetLang)
  if (fromFamily === toFamily) return sameLangTheme
  return translationTheme
}
