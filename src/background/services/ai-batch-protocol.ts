/**
 * AI 批量翻译的 **`[[pN]]` 标记协议**（原版 v1.34.4 逐字复刻）。
 *
 * 证据（`~/translator-agent-original-plugin/background.js`，字符偏移）：
 * - `Bz()` @840414 —— 构造请求里的标记文本：
 *   ```js
 *   function Bz(e){
 *     if (e.length === 0) throw new Error("AI batch marker protocol requires at least one item");
 *     if (e.some(t => !vh.test(`[[${t.id}]]`)))
 *       throw new Error("AI batch marker protocol requires opaque pN ids");
 *     return e.map(t => `[[${t.id}]]\n${t.text}`).join(`\n`) + `\n${xh}`;
 *   }
 *   ```
 *   `vh = /^\[\[(p\d+)\]\]$/`、`xh = "[[source_end]]"`。
 * - `Sh()` @840650 —— 决定用标记协议还是纯文本：
 *   ```js
 *   function Sh(e, t = {}) {
 *     let r = e.map(({ id: a }) => ({ id: a }));
 *     if (e.some(a => g7(a.text)) || e.length === 1 && t.usePlainTextForSingleItem) {
 *       if (e.length !== 1) throw new Error("AI batch marker protocol collision must be isolated");
 *       return { mode: "single", items: r, text: e[0].text, sourceTexts: e.map(a => a.text) };
 *     }
 *     return { mode: "markers", items: r, text: Bz(e), sourceTexts: e.map(a => a.text) };
 *   }
 *   ```
 *   ⇒ **多段一律用标记协议**；只有「单段」或「源文本自身含协议标记（冲突）」
 *   才退回纯文本。
 * - `g7()` @840337 —— 冲突检测（源文本里出现协议标记行）。
 * - `Uz()` @841900 —— 解析响应（按 `[[pN]]` 切块）。
 * - `jz()` @841988 —— 完整响应解析（`[[end]]` / `[[terms]]` / `[[source_end]]`）。
 *
 * **为什么必须是这个协议（不是 `%%`）**：
 * `%%` 只是「把多段拼成一段」的**分隔符**，模型返回时经常丢分隔符 /
 * 改换行 / 合并 ⇒ 译文条数少于请求条数 ⇒ 内容脚本按**下标**回填
 * ⇒ 批次尾部的段落**拿不到译文** ⇒ 页面上表现为「只有一部分段落被翻译」。
 * 原版用 `[[pN]]` **逐项显式编号**，并**按 id 回填**，从根上消除错位。
 */

/** 原版 `vh`：`/^\[\[(p\d+)\]\]$/` —— 逐项 id 标记。 */
export const AI_ITEM_MARKER_RE = /^\[\[(p\d+)\]\]$/

/** 原版 `xh`：`[[source_end]]` —— 源列表结束标记。 */
export const AI_SOURCE_END_MARKER = '[[source_end]]'

/** 原版 `t7`：`[[end]]` —— 响应结束标记。 */
export const AI_END_MARKER = '[[end]]'

/** 原版 `Nz`：`[[terms]]` —— 术语区开始标记。 */
export const AI_TERMS_MARKER = '[[terms]]'

/** 原版 `Oz`：`[[term]]` —— 单条术语标记。 */
export const AI_TERM_MARKER = '[[term]]'

/** 原版 `d7`：任一协议标记行（允许行尾空白）。 */
export const AI_PROTOCOL_MARKER_LINE_RE = /^(\[\[(?:p\d+|source_end|terms|term|end)\]\])[ \t]*$/

/** 协议里的一个条目（原版 `{id, text}`）。 */
export interface AiBatchItem {
  /** 条目 id（原版 `p0` / `p1` / …）。 */
  id: string
  /** 条目正文。 */
  text: string
}

/**
 * 原版 `Os()`：取一行里的协议标记（不是标记行则原样返回）。
 */
export function protocolMarkerOf(line: string): string {
  return AI_PROTOCOL_MARKER_LINE_RE.exec(line)?.[1] ?? line
}

/**
 * 原版 `g7()`：源文本里是否含协议标记行（**冲突**）。
 *
 * 冲突时原版会抛错（"collision must be isolated"）——本项目不抛错，
 * 改为退回纯文本形态（见 `ai.ts` 的 `buildBody`），保证不丢段。
 */
export function hasMarkerCollision(text: string): boolean {
  return text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .some((line) => AI_PROTOCOL_MARKER_LINE_RE.test(line))
}

/**
 * 原版 `Bz()`：构造请求里的标记文本。
 *
 * ```
 * [[p0]]
 * 第一段
 * [[p1]]
 * 第二段
 * [[source_end]]
 * ```
 */
export function buildMarkerBatchText(items: readonly AiBatchItem[]): string {
  if (items.length === 0) return ''
  const body = items.map((item) => `[[${item.id}]]\n${item.text}`).join('\n')
  return `${body}\n${AI_SOURCE_END_MARKER}`
}

/**
 * 原版 `Uz()` + `jz()` 的核心：按 `[[pN]]` 解析响应。
 *
 * 与原版的差异（**均为「更宽松」，不改变正常路径语义**）：
 * - 原版缺 `[[end]]` 时只有在「完成状态干净」时才补一个；本项目一律补。
 * - `[[terms]]` 之后的术语区不混进译文（恒在此截断）；是否解析术语由
 *   `aiBatchPolicy.enableArticleTerminology` 控制，见 `parseMarkerBatchTerms()`。
 *
 * 返回的条目**按响应里的出现顺序**，由调用方按 id 回填。
 */
export function parseMarkerBatchResponse(content: string): AiBatchItem[] {
  const lines = content.replace(/\r\n?/g, '\n').split('\n')

  // 1. `[[end]]`：取**最后一个**（原版取唯一的一个；多个 ⇒ 协议错误）。
  let endIndex = -1
  for (let i = 0; i < lines.length; i++) {
    if (protocolMarkerOf(lines[i]) === AI_END_MARKER) endIndex = i
  }
  // 原版：缺 `[[end]]` ⇒ `missing_end`。本项目宽松处理（继续按标记解析）。
  const body = endIndex >= 0 ? lines.slice(0, endIndex) : lines

  // 2. `[[terms]]`：术语区不混进最后一段译文（恒在此截断）。
  const termsIndex = body.findIndex((line) => protocolMarkerOf(line) === AI_TERMS_MARKER)
  const itemsLines = termsIndex >= 0 ? body.slice(0, termsIndex) : body

  // 3. 逐项解析（原版 `Uz()`）。
  const items: AiBatchItem[] = []
  let index = 0
  while (index < itemsLines.length) {
    const match = AI_ITEM_MARKER_RE.exec(protocolMarkerOf(itemsLines[index]))
    if (!match) {
      // 原版：首个非标记行 ⇒ `extra_content`，**整批作废**。
      // 本项目：跳过噪声行继续找（更宽松），但记为「协议不规范」。
      index += 1
      continue
    }
    index += 1
    const collected: string[] = []
    while (
      index < itemsLines.length &&
      !AI_ITEM_MARKER_RE.test(protocolMarkerOf(itemsLines[index]))
    ) {
      collected.push(itemsLines[index])
      index += 1
    }
    items.push({ id: match[1], text: collected.join('\n').trim() })
  }

  // 4. 去掉最后一项尾部的 `[[source_end]]`（原版 `jz()` 的 `source_end_stripped`）。
  const last = items[items.length - 1]
  if (last) {
    const lastLines = last.text.split('\n')
    if (protocolMarkerOf(lastLines[lastLines.length - 1] ?? '') === AI_SOURCE_END_MARKER) {
      items[items.length - 1] = {
        ...last,
        text: lastLines.slice(0, -1).join('\n').trim(),
      }
    }
  }
  return items
}

/**
 * 原版 `ai_batch_terminology_enabled_prompt`（`background.js` 的 `CI` +
 * `oie`，逐字）。仅在 `aiBatchPolicy.enableArticleTerminology === true` 时
 * 填入 `AI_BATCH_PROTOCOL_SYSTEM_PROMPT` 的
 * `{{ai_batch_terminology_prompt}}` 占位符；关闭时占位符为空（原版 `wI=""`）。
 */
export const AI_BATCH_TERMINOLOGY_PROMPT = `When a native response
schema is supplied, populate its newTerms array. Otherwise, after all
translation blocks, always return exactly one [[terms]] line.

In the [[terms]] section, inspect every source/translation pair.
Only report terminology whose translation could reasonably vary across later batches and whose consistent treatment would materially help the article. Prioritize personal names and reliable shorter forms; organizations, places, titles, and abbreviations; work-specific proper names and fictional concepts; professional or domain-specific terms; and recurring entities with multiple plausible transliterations or translations. Exclude ordinary dictionary words, common nouns, verbs, or adjectives, obvious literal translations, one-off descriptions, generic phrases, and complete sentences.

Report at most 12 such candidates, only when the source term was not supplied
in this request and the reported target was actually used in the same
translation. A candidate may be translated, transliterated, localized, or
intentionally preserved; for an intentionally preserved term, source and target
may be identical. For a proper name that may later appear in a reliable shorter
form, report both the full name and each independently usable shorter form as
separate term blocks. For example,
"Satoshi Hongo" translated as "\u672C\u4E61\u806A" may also yield "Satoshi" -> "\u806A" and
"Hongo" -> "\u672C\u4E61". Only split a name when each mapping is reliable from the same
source/translation pair; do not split ordinary terms. Each term
block must contain exactly these three single lines: [[term]], a non-empty source
term, and the non-empty target term actually used in the translation. Do not
report terms supplied in this request. Omit term blocks when there are no
qualifying new candidates after checking all source/translation pairs. Finish the
entire response with exactly one [[end]] line. Do not return content after it.

Required marker response grammar:
[[p0]]
translated text
[[p1]]
translated text
[[terms]]
[[term]]
new source term
target term used in a translation
[[end]]

Required marker response grammar when there are no reliable new terms:
[[p0]]
translated text
[[terms]]
[[end]]`

/** 一条 AI 批量响应中提取的新术语（原版 `{source, target}`）。 */
export interface AiBatchNewTerm {
  source: string
  target: string
}

/** 原版 `II()` 的长度/换行限制：单条 source/target 上限 200 字符。 */
const AI_TERM_MAX_LENGTH = 200
/** 原版 `kie`：术语最多 12 条。 */
const AI_TERM_MAX_COUNT = 12

/** 原版 `er()`：术语归一化（NFKC、去首尾空白、折叠空白、小写）。 */
function normalizeTermText(value: string): string {
  return value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase()
}

/**
 * 原版 `cie()`：解析 `[[terms]]` 区块。
 *
 * 规则与原版一致（任一条不满足 ⇒ 整块作废返回 `[]`）：
 * - 必须恰好有一个 `[[terms]]` 标记（且在 `[[end]]` 之前）；
 * - 区块非空时按 3 行一组：`[[term]]` + 非空 source + 非空 target；
 * - 最多 12 组；source/target 各 ≤200 字符且无换行；
 * - 归一化后的 `source\0target` 不可重复。
 */
export function parseMarkerBatchTerms(content: string): AiBatchNewTerm[] {
  const lines = content.replace(/\r\n?/g, '\n').split('\n')
  let endIndex = -1
  for (let index = 0; index < lines.length; index += 1) {
    if (protocolMarkerOf(lines[index]) === AI_END_MARKER) endIndex = index
  }
  const body = endIndex >= 0 ? lines.slice(0, endIndex) : lines
  const termsIndexes: number[] = []
  for (let index = 0; index < body.length; index += 1) {
    if (protocolMarkerOf(body[index]) === AI_TERMS_MARKER) termsIndexes.push(index)
  }
  if (termsIndexes.length !== 1) return []
  const section = body.slice(termsIndexes[0] + 1)
  while (section.length > 0 && !section[0].trim()) section.shift()
  while (section.length > 0 && !section[section.length - 1].trim()) section.pop()
  if (section.length === 0) return []
  if (section.length % 3 !== 0 || section.length / 3 > AI_TERM_MAX_COUNT) return []
  const terms: AiBatchNewTerm[] = []
  const seen = new Set<string>()
  for (let index = 0; index < section.length; index += 3) {
    const marker = protocolMarkerOf(section[index])
    const source = (section[index + 1] ?? '').trim()
    const target = (section[index + 2] ?? '').trim()
    if (marker !== AI_TERM_MARKER) return []
    if (!source || !target) return []
    if (/[\r\n]/.test(source) || /[\r\n]/.test(target)) return []
    if (source.length > AI_TERM_MAX_LENGTH || target.length > AI_TERM_MAX_LENGTH) return []
    const key = `${normalizeTermText(source)}\0${normalizeTermText(target)}`
    if (seen.has(key)) return []
    seen.add(key)
    terms.push({ source, target })
  }
  return terms
}

/** 原版 `Mie`：术语里含 CJK 字符时按子串匹配。 */
const CJK_TERM_RE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u
/** 原版 `oh`：拉丁词边界字符。 */
const WORD_CHAR_RE = /[\p{L}\p{N}_]/u

/** 原版 `ah()`：haystack 中是否出现完整词 needle（CJK 走子串）。 */
function containsTerm(haystack: string, needle: string): boolean {
  const target = normalizeTermText(needle)
  if (!target) return false
  const text = normalizeTermText(haystack)
  if (CJK_TERM_RE.test(target)) return text.includes(target)
  let index = text.indexOf(target)
  while (index >= 0) {
    const before = index > 0 ? text[index - 1] : ''
    const afterIndex = index + target.length
    const after = afterIndex < text.length ? text[afterIndex] : ''
    const startOk = !WORD_CHAR_RE.test(target[0] ?? '') || !before || !WORD_CHAR_RE.test(before)
    const endOk =
      !WORD_CHAR_RE.test(target[target.length - 1] ?? '') || !after || !WORD_CHAR_RE.test(after)
    if (startOk && endOk) return true
    index = text.indexOf(target, index + 1)
  }
  return false
}

/**
 * 原版 `Rie()` 的证据校验（本项目无 `knownTerms` 入参，其余对齐）：
 * - 归一化后 source 与 target 相同（忽略空白）⇒ 丢弃；
 * - source 必须在某条**请求原文**里出现；
 * - target 必须在对应的**已接受译文**里出现；
 * - 最多 12 条。
 */
export function filterAiBatchTerms(
  terms: readonly AiBatchNewTerm[],
  sourceTexts: readonly string[],
  translations: readonly string[],
): AiBatchNewTerm[] {
  if (terms.length === 0 || sourceTexts.length === 0) return []
  const accepted: AiBatchNewTerm[] = []
  for (const term of terms) {
    const sourceNorm = normalizeTermText(term.source)
    const targetNorm = normalizeTermText(term.target)
    if (!sourceNorm || !targetNorm) continue
    if (sourceNorm.replace(/\s/g, '') === targetNorm.replace(/\s/g, '')) continue
    const sourceIndexes = sourceTexts
      .map((source, index) => (containsTerm(source, term.source) ? index : -1))
      .filter((index) => index >= 0)
    if (sourceIndexes.length === 0) continue
    if (!sourceIndexes.some((index) => containsTerm(translations[index] ?? '', term.target))) {
      continue
    }
    accepted.push({ source: term.source, target: term.target })
    if (accepted.length >= AI_TERM_MAX_COUNT) break
  }
  return accepted
}
