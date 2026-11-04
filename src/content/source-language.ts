/**
 * 源语言判定。
 *
 * 证据：recovery/wakaru-unpack/content_main/entry.js:2943-2967（`Os`）、
 *       entry.js:24102 / 24124-24125（**逐段**检测 → `languageByLocal`）、
 *       recovery/wakaru-unpack/content_main/mK_2.js:8045（`Tt` 本地检测）
 * 口径：docs/DESIGN.md §3.3（决策顺序）、§3.5（逐段判定）。
 *
 * 为什么要逐段：引擎的**源语言**与**批次里的段落集合**都会影响它的输出 ——
 * 原版按「源语言 → 目标语言」给段落分组后再发请求，
 * 我们若整页一个源语言，双方发给引擎的上下文就不同，
 * 措辞会不一样（对比指标「措辞差异」）。
 */

import { GOOGLE_LANG_MAP } from '../shared/lang.ts'

/**
 * 页面声明的语言（`<html lang>`）。原版 `xr()`。
 *
 * ⚠️ **必须归一成标准码**（2026-11-04）：
 * 页面写的是**地区码**（MDN 的 `en-US`、维基的 `en`），
 * 而引擎只认**主语言码**（`en`）—— 直接透传 `en-US` 会让引擎拒绝请求。
 * 中文例外：`zh-CN` / `zh-TW` 的**译文不同**（`zh-Hans` / `zh-Hant`），
 * 必须保留地区。
 */
export function pageLanguage(doc: Document): string {
  const lang = doc.documentElement?.getAttribute('lang') ?? ''
  const value = lang.trim()
  if (!value || value.toLowerCase() === 'auto') return 'auto'
  // 中文：保留地区（繁体 → zh-TW，其余 → zh-CN）
  if (/^zh/i.test(value)) {
    return /hant|tw|hk|mo/i.test(value) ? 'zh-TW' : 'zh-CN'
  }
  // 其余：取主语言标签（en-US → en、fr-CA → fr）
  const primary = value.split('-')[0].toLowerCase()
  return primary || 'auto'
}

/**
 * 脚本判定（非拉丁文字 → 明确语言；拉丁文字 → 页面声明语言）。
 *
 * **为什么需要它**：浏览器内置的 `LanguageDetector` 在本机
 * **没有模型**（Edge 155 实测 `NotSupportedError: Model not available`，
 * 且 `new LanguageDetector()` 直接抛 `Illegal constructor`），
 * 原版则自带 `google-model` 候选（`Tt()`，mK_2.js:8045）。
 * 没有模型时只能用脚本判定兜底 —— 对「混排页面」够用：
 * CJK / 西里尔 / 阿拉伯 / 希伯来 / 泰文 / 希腊文 段落会被单独分组，
 * 与原版的分组结构一致。
 */
export function guessLanguage(text: string, pageLang: string): string {
  const sample = text.trim()
  if (!sample) return 'auto'
  if (/[぀-ヿ]/u.test(sample)) return 'ja' // 假名
  if (/[가-힯]/u.test(sample)) return 'ko' // 谚文
  // 汉字：**按占比**判（原文里只要有一个汉字就判中文 → 英文段落里夹一个
  // 中文词就被误判成中文 → 同语言判定会把它整段跳过）。
  // 阈值 30%：中文为主的段落判中文，英文为主只夹一两个汉字的判页面语言。
  if (/[一-鿿]/u.test(sample)) {
    const cjk = (sample.match(/[一-鿿]/gu) ?? []).length
    const letters = (sample.match(/[\p{L}\p{N}]/gu) ?? []).length
    if (letters > 0 && cjk / letters >= 0.3) return 'zh'
  }
  if (/[Ѐ-ӿ]/u.test(sample)) return 'ru' // 西里尔
  if (/[؀-ۿ]/u.test(sample)) return 'ar' // 阿拉伯
  if (/[֐-׿]/u.test(sample)) return 'he' // 希伯来
  if (/[฀-๿]/u.test(sample)) return 'th' // 泰文
  if (/[Ͱ-Ͽ]/u.test(sample)) return 'el' // 希腊文
  // 拉丁文字：页面声明的语言（要在引擎支持的语言表里），否则兜底 `en`。
  //
  // ⚠️ 不能直接用 `<html lang>`：维基的 `gpe.wikipedia.org` 声明的是
  // `lang="gpe"`（根西语），原版照样按英语翻译；把 `gpe` 发给引擎会 400
  // （实测：整页 0 译文）。
  return pageLang !== 'auto' && pageLang in GOOGLE_LANG_MAP ? pageLang : 'en'
}

/**
 * 「检测不出」的语言码。
 *
 * `und` = undetermined（ISO 639-2）—— Chrome 自带的 `LanguageDetector`
 * 对判不出来的段落会返回它（实测 2026-11-03：104 个请求里 9 个 `from=und`
 * → Bing 端点 **400** → 那一批段落一个都没译）。
 * ⇒ 这些码一律当「没测出来」→ 走脚本判定兜底。
 */
const UNKNOWN_LANGS = new Set(['auto', 'und', 'unknown', ''])

/**
 * 逐段源语言判定。
 *
 * 证据：recovery/wakaru-unpack/content_main/entry.js:24102（每段都做本地检测 `Tt`）
 *       entry.js:24124-24125（`languageByLocal` = 逐段检测结果；
 *       `languageByClient` = 用户指定的源语言）
 *       entry.js:23642-23645（`oQe`：客户端指定优先，否则用逐段结果，
 *       检测不出就是 `"auto"`）
 *
 * 抓包实测（`tests/comparison/results/network/original-google.json`）：
 * 同一页里既有 `sl=auto` 的请求，也有 `sl=en` 的请求。
 *
 * **检测在哪跑**：内容脚本的隔离世界构造不了 `LanguageDetector`
 * （Edge 155 实测 `Illegal constructor`），
 * 因此先问 background（`chrome.scripting` + `world: 'MAIN'`）；
 * 模型不可用时返回 `auto`，再用脚本判定兜底。
 */
export async function detectParagraphLanguages(
  texts: string[],
  settings: { sourceLanguage?: string | null },
  doc: Document = document,
): Promise<string[]> {
  // 用户显式指定源语言 → 全部段落用它，不做逐段检测
  if (settings.sourceLanguage && settings.sourceLanguage !== 'auto') {
    return texts.map(() => settings.sourceLanguage as string)
  }
  const pageLang = pageLanguage(doc)
  let modelResults: string[] | null = null
  try {
    const response = (await chrome.runtime.sendMessage({
      type: 'detect:language',
      payload: { texts },
    })) as {
      ok?: boolean
      data?: { results?: { text: string; lang: string }[] }
    }
    const results = response?.ok === true ? response.data?.results : undefined
    if (results && results.length === texts.length) {
      modelResults = results.map((item) => item.lang || 'auto')
    }
  } catch {
    // background 未就绪 → 用脚本判定
  }
  return texts.map((text, index) => {
    const model = modelResults?.[index]
    // 模型给不出结果（`auto` / `und` / `unknown`）→ 脚本判定兜底。
    // ⚠️ `und` 必须兜底：它不是合法源语言，原样发给引擎会 400
    // （Bing：`?from=und` → 400 → 整批段落不译）。
    if (model && !UNKNOWN_LANGS.has(model)) return model
    return guessLanguage(text, pageLang)
  })
}
