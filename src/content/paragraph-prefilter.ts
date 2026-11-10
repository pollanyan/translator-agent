/**
 * 原版 v1.34.4 `$d()` / `s2()` 段落预过滤判定内核（逐字复刻，**尚未接线**）。
 *
 * 源码：`content_main.js` @1367206（`$d`）、@2352569（`s2` 两步判定）、
 * @1609659（`ABe`）、@1616338（`formatAndTranslateList`）。
 *
 * ```js
 * function $d(e){
 *   let{noTranslateRegexp:t,minTextCount:n,minWordCount:r,delimiters:i,
 *       text:o,html:a}=e,
 *       s=a||o,
 *       l=new RegExp(`${i[0]}(\\d+)${i[1]}`,"gi");
 *   if(i.length>2){let c=i[2];l=new RegExp(`<${c}(\\d+)>(.*?)</${c}\\d+>`,"gi")}
 *   let u=s.trim();u=u.replace(l,"");u=u.trim();
 *   return u===""||/^[\u200B\u200C\u200D\u2060\uFEFF]+$/.test(u)
 *     ||/^[0-9.,\/#!$%\^&\*;:{}=\-_`~()\s]+$/.test(s)   // ← 测 s，不是 u
 *     ||u.includes("</style>")||u.includes("< styles>")
 *     ||Pee(u)||kee(u)||Lee(u)||Iee(u)||Dee(u)||$Ne(u)
 *     ||l.test(u)
 *     ||t&&t.length>0&&new RegExp(t.join("|"),"gi").test(u)
 *     ?!1:F0(o?.trim(),n,r)                              // ← 用原始 text
 * }
 * ```
 *
 * ⚠️ 三个最容易抄错的点（本项目此前全部缺失）：
 * 1. 纯数字/标点正则测的是 `s`（**未去占位符**的原始 html/text）；
 *    六个硬编码判定测的是 `u`（**去占位符后**的文本）。
 * 2. 末尾 `F0()` 门槛用的是**原始 `o`（含 token）**，不是 `u`。
 *    这正是「PHP 单元格 + `{0}` token 后长度达标 ⇒ 原版照译」的原因。
 * 3. `s2()` 里 `$d(html)` 判不过**不是直接丢段落**，而是先降级 `g=text`
 *    再用 `html:""` 判第二次；第二次不过才真正拒绝。
 *
 * 六个判定（@1377762–1378148）都不在 `default_config.json` 的
 * `noTranslateRegexp` 里，是硬编码的，本项目此前零复刻。
 *
 * 本模块只提供纯函数，不改变主链路行为；接线前必须先复验
 * 第十八轮请求体基线 / P2 / P1 / P4 快照。
 */

import { safeTestWithFlags } from '../shared/safe-regex.ts'

/** 零宽字符（原版 `/^[\u200B\u200C\u200D\u2060\uFEFF]+$/`）。 */
const ZERO_WIDTH_ONLY = /^[\u200B\u200C\u200D\u2060\uFEFF]+$/

/** 纯数字/标点（原版测 `s`）。 */
const NUMERIC_PUNCT_ONLY = /^[0-9.,/#!$%^&*;:{}=\-_`~()\s]+$/

/** 纯 emoji（原版 `$Ne()` @1371929，大字符集）。 */
const EMOJI_ONLY =
  /^[\u{1f300}-\u{1f5ff}\u{1f900}-\u{1f9ff}\u{1f600}-\u{1f64f}\u{1f680}-\u{1f6ff}\u{2600}-\u{26ff}\u{2700}-\u{27bf}\u{1f1e6}-\u{1f1ff}\u{1f191}-\u{1f251}\u{1f004}\u{1f0cf}\u{1f170}-\u{1f171}\u{1f17e}-\u{1f17f}\u{1f18e}\u{3030}\u{2b50}\u{2b55}\u{2934}-\u{2935}\u{2b05}-\u{2b07}\u{2b1b}-\u{2b1c}\u{3297}\u{3299}\u{303d}\u{00a9}\u{00ae}\u{2122}\u{23f3}\u{24c2}\u{23e9}-\u{23ef}\u{25b6}\u{23f8}-\u{23fa}]+$/u

const EMAIL = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,4}$/
const DIGITS_PUNCT_CN = /^[_\d:\-+.。，,% ]+$/

/** `Pee()`：@mention，以 @ 开头且不含 ASCII 空格。 */
export function isMentionOnly(text: string): boolean {
  return !!(text && text.startsWith('@') && text.indexOf(' ') === -1)
}

/** `kee()`：URL —— 含 `://`、无空格、长度 < 512 且 `new URL()` 可解析。 */
export function isUrlOnly(text: string): boolean {
  if (text && text.includes('://') && !text.includes(' ') && text.length < 512) {
    try {
      new URL(text)
      return true
    } catch {
      return false
    }
  }
  return false
}

/** `Lee()`：#hashtag —— 以 # 开头、只出现一个 #、无空格。 */
export function isHashtagOnly(text: string): boolean {
  if (text && text.startsWith('#')) {
    if (text.split('#').length > 2) return false
    if (text.indexOf(' ') === -1) return true
  }
  return false
}

/** `Iee()`：email。 */
export function isEmailOnly(text: string): boolean {
  return text ? EMAIL.test(text) : false
}

/** `Dee()`：纯数字/标点/中文标点。 */
export function isDigitsPunctOnly(text: string): boolean {
  return text ? DIGITS_PUNCT_CN.test(text) : false
}

/** `$Ne()`：纯 emoji。 */
export function isEmojiOnly(text: string): boolean {
  return EMOJI_ONLY.test(text)
}

/**
 * 占位符正则（原版 `l`）。
 * - `delimiters.length > 2`（bing / deepl / claude / yandex…）：成对标签
 *   `<b0></b0>` 形态，`(.*?)` 会连内容一起吃掉。
 * - 否则（google `{0}`、transmart `#0#`、openai…）：单 tag 形态。
 *
 * 原版**不做正则转义**直接插值，这里逐字保留（包括 `{` / `{{` 这类元字符）。
 */
export function buildPlaceholderRegexp(delimiters: readonly string[]): RegExp {
  // 本项目 `state.rich?.placeholderDelimiters ?? []` 在离线/未配置服务时可能为
  // 空；原版 `_o(serviceConfig)` 恒返回有效分隔符。若照抄空串插值会得到
  // `/(\d+)/gi`，把正文里的所有数字误当占位符删掉 ⇒ 这里用「永不匹配」兜底。
  if (delimiters.length === 0) return new RegExp('(?!)', 'gi')
  // 输入是内置服务配置表（catalog-data.ts）里的分隔常量，不是网页内容或用户
  // 正则；仍加长度上限，避免异常配置拼出超长表达式（ReDoS 缓解，见 .semgrep.yml）。
  if (delimiters.some((d) => d.length > 64)) return new RegExp('(?!)', 'gi')
  if (delimiters.length > 2) {
    const tag = delimiters[2] ?? ''
    // nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp.detect-non-literal-regexp
    return new RegExp(`<${tag}(\\d+)>(.*?)</${tag}\\d+>`, 'gi')
  }
  // nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp.detect-non-literal-regexp
  return new RegExp(
    `${delimiters[0] ?? ''}(\\d+)${delimiters[1] ?? ''}`,
    'gi',
  )
}

/** `Nee()` @1377678：全部字符 ≤ 127（纯 ASCII）。 */
function isAscii(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    if (text.charCodeAt(i) > 127) return false
  }
  return true
}

/** `F0()` @1377446：`!Nee(r) && r.length >= minWordCount || r.length >= minTextCount`。 */
function f0(text: string | undefined, minTextCount: number, minWordCount: number): boolean {
  if (!text) return false
  const trimmed = text.trim()
  return (!isAscii(trimmed) && trimmed.length >= minWordCount) ||
    trimmed.length >= minTextCount
}

export interface DollarDInput {
  /** 原版 `o`：含占位符 token 的纯文本（= `buildRichText` 输出）。 */
  text: string
  /** 原版 `a`：富文本 html（= `buildRichHtml` 输出）；无富文本时传 `''` / undefined。 */
  html?: string
  /** 服务 `placeholderDelimiters`（google `{ }`、bing `<code></code>b` …）。 */
  delimiters: readonly string[]
  minTextCount: number
  minWordCount: number
  /**
   * 原版 `noTranslateRegexp`：字符串数组。
   * ⚠️ 段落预过滤 `s2()` 传的是**运行时规则配置**；只有请求组装期
   * `ABe()` / `formatAndTranslateList()` 才传 `[]`。
   */
  noTranslateRegexps?: readonly string[]
}

/**
 * `$d()` 本身：这段文字是否需要交给引擎翻译。
 * `force` 分支属于 `ABe()`（请求组装期），不在本函数内。
 */
export function shouldTranslateByDollarD(input: DollarDInput): boolean {
  const regexps = input.noTranslateRegexps ?? []
  const source = input.html || input.text
  const placeholder = buildPlaceholderRegexp(input.delimiters)
  let stripped = source.trim()
  stripped = stripped.replace(placeholder, '')
  stripped = stripped.trim()

  if (
    stripped === '' ||
    ZERO_WIDTH_ONLY.test(stripped) ||
    NUMERIC_PUNCT_ONLY.test(source) ||
    stripped.includes('</style>') ||
    stripped.includes('< styles>') ||
    isMentionOnly(stripped) ||
    isUrlOnly(stripped) ||
    isHashtagOnly(stripped) ||
    isEmailOnly(stripped) ||
    isDigitsPunctOnly(stripped) ||
    isEmojiOnly(stripped) ||
    placeholder.test(stripped) ||
    // 原版逐字是 `new RegExp(t.join("|"),"gi").test(u)`；这里改走项目统一的
    // 受控编译路径（模式长度上限 + 文本截断 + 编译缓存 + 语法兜底），避免
    // 配置里的恶意/超长正则触发 ReDoS。出厂 9 条 join 长 152 字符、本矩阵
    // sourceText 最长 1391 字符 ⇒ 所有既有 golden 语义等价；超长模式视为
    // 「不匹配」，属有意安全加固（ALIGNMENT 登记，不改比较器/归一化/阈值）。
    (regexps.length > 0 && safeTestWithFlags(regexps.join('|'), 'gi', stripped))
  ) {
    return false
  }

  // 原版 F0(o?.trim(), n, r)：用**原始 text**（含 token），不是去 token 的 u。
  return f0(input.text?.trim(), input.minTextCount, input.minWordCount)
}

export type PrefilterDecision = 'reject' | 'html' | 'text'

/**
 * `s2()` @2352569 的两步判定：
 * ```js
 * let g=l||s;
 * if(l&&!$d({html:l,...})){ if(l==s) return null; g=s }
 * if(g!=l&&!$d({html:"",...})) return null
 * ```
 *
 * - `'reject'`：整段不送引擎（原版 `paragraph_prefilter_rejected_count`）。
 * - `'html'`：`g === l`，按富文本形态发送。
 * - `'text'`：第一次判定失败后**降级为纯文本**再判通过，或无 html 时按纯文本。
 *
 * ⚠️ 接线时必须同时把发送形态从 html 改回 text，否则请求体会不一致。
 */
export function decideParagraphPrefilter(
  input: DollarDInput,
): PrefilterDecision {
  const html = input.html
  const text = input.text
  let g: string | undefined = html || text

  if (html && !shouldTranslateByDollarD({ ...input, html })) {
    if (html === text) return 'reject'
    g = text
  }

  if (g !== html && !shouldTranslateByDollarD({ ...input, html: '' })) {
    return 'reject'
  }

  return g === html && html ? 'html' : 'text'
}
