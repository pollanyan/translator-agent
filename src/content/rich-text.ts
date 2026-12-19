/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * 富文本占位符机制。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js
 *   - `Rce()`  (18046)：占位符的**文本形态**（发给引擎的 token）
 *   - `Ore()`  (mK_2.js:18583)：按「块」拼段落的 HTML
 *   - `Bre()`  (mK_2.js:18649)：把「保留原文」的元素换成 token
 *   - `Fre()`  (mK_2.js:18663)：把 HTML 里的标签换成 `<id>` 记入变量表
 *   - `Ure()`  (mK_2.js:18683)：把 `<id>` 还原成原标签（可带 `richIdName` 属性）
 *   - `jre()`  (mK_2.js:18773)：把译文里的 token 还原成原元素
 *   - `zre()`  (mK_2.js:18790)：按 `richTag` 还原（`<c0>` 形态）
 *   - `Hre()`  (mK_2.js:18809)：按 `richIdName` 属性还原（`<b data-dl-uid="0">` 形态）
 *   - `t1()`   (17891)：段落文本的**变量化**（命中 `stayOriginalSelectors` 的元素
 *     变成变量，文本里用 token 占位）
 * 参见 docs/delivery/DESIGN.md §4.4、§4.4.2、§12.10。
 *
 * 两条通路：
 * - **文本形态**：整段纯文本 + token 占位（`buildRichText`）；
 * - **HTML 形态**：整段 HTML 发给引擎，标签用 `id=N` 占位，译后还原
 *   （`buildRichHtml`）—— 原版在服务 `enableRichTranslate` 为真时走这条。
 */

import { safeReplaceWithFlags, safeTestWithFlags } from '../shared/safe-regex.ts'
import { sanitizeRichHtml, stripDisallowedAttributes } from './html-sanitize.ts'
import type { ParagraphPart } from './scanner.ts'

/** 占位符变量：被保留、不该被翻译的元素。 */
export interface RichVariable {
  /** 变量 id（token 里的数字）。 */
  id: number
  /** 被保留元素的 HTML（还原时写回）。 */
  html: string
}

/** 占位符文本的构造结果。 */
export interface RichText {
  /** 发给引擎的文本（含 token）。 */
  text: string
  /** 变量表。 */
  variables: RichVariable[]
}

/**
 * 构造占位符 token（原版 `Rce`）。
 *
 * ```js
 * let n = `${delimiters[0]}${t}${delimiters[1]}`;
 * if (delimiters[2]) n = `<${delimiters[2]}${t}></${delimiters[2]}${t}>`;
 * ```
 *
 * 例：Google `{0}`；Bing `<b0></b0>`；Claude `<code>0</code>`。
 */
export function formatPlaceholder(delimiters: string[], id: number): string {
  const open = delimiters[0] ?? ''
  const close = delimiters[1] ?? ''
  if (delimiters[2]) {
    return `<${delimiters[2]}${id}></${delimiters[2]}${id}>`
  }
  return `${open}${id}${close}`
}

/**
 * 把译文里的 token 换成原元素（原版 `jre` 的还原动作）。
 *
 * **不用动态正则**：token 的形态由服务的 `placeholderDelimiters` 决定，
 * 拼成正则会引入 ReDoS 风险（semgrep `detect-non-literal-regexp` 阻断项），
 * 因此这里用字符串查找 + 切片实现。
 *
 * @param text 译文
 * @param delimiters 服务的 `placeholderDelimiters`
 * @param id 变量 id
 * @param replacement 替换内容（原元素 HTML）
 */
export function replacePlaceholder(
  text: string,
  delimiters: string[],
  id: number,
  replacement: string,
): string {
  const needle = String(id)
  let result = text
  if (delimiters[2]) {
    // 标签形态：`<b0></b0>`（原版 `Rce` 的产物）
    const tag = delimiters[2]
    const open = `<${tag}${needle}>`
    const close = `</${tag}${needle}>`
    let index = result.indexOf(open)
    while (index >= 0) {
      const end = result.indexOf(close, index + open.length)
      if (end < 0) break
      result = result.slice(0, index) + replacement + result.slice(end + close.length)
      index = result.indexOf(open, index + replacement.length)
    }
    return result
  }
  // 分隔符形态：`{0}` / `{{0}}`
  const token = `${delimiters[0] ?? ''}${needle}${delimiters[1] ?? ''}`
  let index = result.indexOf(token)
  while (index >= 0) {
    result = result.slice(0, index) + replacement + result.slice(index + token.length)
    index = result.indexOf(token, index + replacement.length)
  }
  return result
}

/**
 * `excludeRegexps` / 内置「秘密正则」的处理结果（原版 `mee()`）。
 */
export interface ExcludeRegexpsResult {
  /** 处理后的文本（含占位符 token）。 */
  text: string
  /** 变量表（id → 被排除内容的**实体转义**形态）。 */
  variables: RichVariable[]
  /** 去掉全部占位符后是否只剩空白（原版 `isOnlyPlaceholder`）。 */
  onlyPlaceholder: boolean
}

/**
 * 内置「秘密正则」（原版 `NC`，content_main-entry-auto/PL_2.js:11-27）。
 *
 * 逐字抄原版的三条（**整串匹配**形态）：
 * ```js
 * NC = [
 *   { include: /(^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$)/ig, name: "email" },
 *   { include: /(^\d{11,}$)/ig, name: "phone" },
 *   { include: /(^\d{1,3}(,\d{3})*(\.\d+)?$)/ig, name: "thousandSeparator" }
 * ];
 * ```
 * ⇒ 整段文本**就是**一个邮箱 / 11 位以上纯数字 / 千分位数字时，整段被保护。
 */
export const DEFAULT_SECRET_REGEXPS: readonly { include: string; exclude?: string }[] = [
  { include: '(^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$)' },
  { include: '(^\\d{11,}$)' },
  { include: '(^\\d{1,3}(,\\d{3})*(\\.\\d+)?$)' },
]

/**
 * 把「不该被翻译」的片段换成占位符（原版 `mee()`）。
 *
 * 原版逐字（`content_main/mK_2.js:10871-10915`）：
 * ```js
 * function mee(text, excludeRegexps, secretRegexpsV2, delimiters) {
 *   let i = {}; let o = text; let counter = 1001;
 *   let s = (c)=> delimiters.length > 2
 *     ? `<${delimiters[2]}${c}></${delimiters[2]}${c}>`
 *     : `${delimiters[0]}${c}${delimiters[1]}`;
 *   let l = (c, g)=>{ let m = counter++; let p = s(m); i[`${m}`] = HV(g); return c.replace(g, p); };
 *   excludeRegexps.forEach((c)=>{ let g = new RegExp(c, "gi"); o = o.replace(g, l); });
 *   (secretRegexpsV2 || NC).forEach(({ include, exclude })=>{
 *     let m = typeof include === "string" ? new RegExp(include, "gi") : include;
 *     let p = typeof exclude === "string" ? new RegExp(exclude, "gi") : exclude;
 *     o = o.replace(m, (f, h)=>{ if (p?.test(f.trim())) return f; return l(f, h); });
 *   });
 *   let isOnlyPlaceholder = false;
 *   if (Object.keys(i).length) {
 *     let c = o; let g = Object.keys(i);
 *     for (let m of g){ let p = s(Number(m)); c = c.replace(new RegExp(B0(p), "gi"), ""); }
 *     isOnlyPlaceholder = c.trim() === "";
 *   }
 *   return { originalText: text, text: o, variables: i, counter, isOnlyPlaceholder };
 * }
 * ```
 *
 * 要点：
 * - 占位符 id 从 **1001** 起（避开富文本变量的 0…n）；
 * - 变量值经 `HV()` 转义（`<` → `&lt;`、`>` → `&gt;`）⇒ 还原后是**字面量**，
 *   不会在页面上变成真标签；
 * - `isOnlyPlaceholder` = 去掉全部占位符后只剩空白 ⇒ 该句**整个都是**
 *   不该翻译的内容（原版据此**不发请求**，直接把原文当译文）。
 *
 * ⚠️ **动态正则**：模式来自配置（`generalRule.excludeRegexps`）⇒ 走
 * `safeReplaceWithFlags()` 的受控编译路径（模式长度上限 + 缓存 + 语法兜底）。
 */
export function applyExcludeRegexps(options: {
  /** 待处理文本（原版的 `fe.text`，已含富文本占位符）。 */
  text: string
  /** 原版 `generalRule.excludeRegexps`。 */
  excludeRegexps: readonly string[]
  /** 原版 `secretRegexpsV2`；不传则用内置 `DEFAULT_SECRET_REGEXPS`。 */
  secretRegexps?: readonly { include: string; exclude?: string }[]
  /** 服务的 `placeholderDelimiters`。 */
  delimiters: string[]
  /** 占位符 id 起点（原版 1001）。 */
  startId?: number
}): ExcludeRegexpsResult {
  const { text, excludeRegexps, delimiters } = options
  const secretRegexps = options.secretRegexps ?? DEFAULT_SECRET_REGEXPS
  const variables: RichVariable[] = []
  let counter = options.startId ?? 1001
  let out = text

  const protect = (matched: string): string => {
    const id = counter
    counter += 1
    // 原版 `HV()`（content_main-entry-auto/jV.js:39-41）：`<`/`>` 转实体。
    variables.push({
      id,
      html: matched.replace(/</g, '&lt;').replace(/>/g, '&gt;'),
    })
    return formatPlaceholder(delimiters, id)
  }

  for (const pattern of excludeRegexps) {
    if (!pattern) continue
    out = safeReplaceWithFlags(pattern, 'gi', out, protect)
  }
  for (const entry of secretRegexps) {
    const include = entry?.include
    if (!include) continue
    out = safeReplaceWithFlags(include, 'gi', out, (matched) => {
      if (entry.exclude && safeTestWithFlags(entry.exclude, 'gi', matched.trim())) return matched
      return protect(matched)
    })
  }

  // 原版 `isOnlyPlaceholder`：把全部占位符删掉后是否只剩空白。
  let onlyPlaceholder = false
  if (variables.length > 0) {
    let stripped = out
    for (const variable of variables) {
      stripped = stripped.split(formatPlaceholder(delimiters, variable.id)).join('')
    }
    onlyPlaceholder = stripped.trim() === ''
  }

  return { text: out, variables, onlyPlaceholder }
}

/**
 * 文本里的特殊字符转义（原版 `Fre` 尾部）。
 *
 * `&&` → `%26%26`、`<` → `%3C`、`>` → `%3E`；还原时反向。
 */
export function escapeForEngine(text: string): string {
  return text.replace(/&&/gi, '%26%26').replace(/&lt;/gi, '%3C').replace(/&gt;/gi, '%3E')
}

/** 转义的反向操作（原版 `jre` 尾部）。 */
export function unescapeFromEngine(text: string): string {
  return text
    .replace(/%26%26/gi, '&&')
    .replace(/%3C/gi, '&lt;')
    .replace(/%3E/gi, '&gt;')
}

/**
 * 把段落里「保留原文」的行内元素换成 token，生成发给引擎的文本。
 *
 * 原版 `t1()`（entry.js:17891）的**文本形态**：遍历段落的节点，
 * 命中 `stayOriginalSelectors` 的元素记入变量表，文本里放
 * `Rce(delimiters, id)`；其余文本按原版的空白规则拼接。
 *
 * **本项目的输入是扫描器给出的部件序列**（`Paragraph.parts`）：
 * 哪些元素属于「保留原文」由扫描器判定（原版同样在扫描期判定：
 * `stayOriginalSelectors` = `stayOriginalTags` + 用户选择器，entry.js:19126）。
 *
 * @param options.parts 段落部件（文本 + 保留原文的行内元素）
 * @param options.delimiters 服务的 `placeholderDelimiters`
 */
export function buildRichText(options: { parts: ParagraphPart[]; delimiters: string[] }): RichText {
  const { parts, delimiters } = options
  const variables: RichVariable[] = []

  // 没有占位符配置（服务不支持富文本）→ 不做占位符化，
  // 「保留原文」的行内元素直接从译文里略过（保持原文不动）。
  if (!delimiters.length) {
    let plain = ''
    for (const part of parts) {
      if (part.type !== 'text') continue
      plain += part.node.nodeValue ?? ''
    }
    return { text: plain, variables }
  }

  const flat = buildFlatNodes(parts)
  const entries = buildTextEntries(flat, delimiters)

  // 原版 `t1()` 的文本拼接（entry.js:18006-18019）：
  // 变量 token 前后按**邻居**补空格（自身的前后空格由 `v.text.trim()` 去掉）。
  let text = ''
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index]
    if (!entry.variable) {
      text += entry.text
      continue
    }
    const previous = index > 0 ? entries[index - 1].text : null
    const next = index < entries.length - 1 ? entries[index + 1].text : null
    const lead = previous !== null && !previous.endsWith(' ') ? ' ' : ''
    const tail = next !== null && !next.startsWith(' ') ? ' ' : ''
    text += `${lead}${entry.token}${tail}`
    variables.push({
      id: variables.length,
      html: (flat[index].node as Element).outerHTML,
    })
  }

  // 文本形态**不做** HTML 实体转义：原版的转义发生在 HTML 形态
  // （`Fre()` 作用于 html 字段），文本形态（`t1()`）的文本是原样发出的。
  // 若在这里转义，引擎会把 `%26%26` 当普通文本翻译，译文反而变差。
  return { text, variables }
}

// ---------------------------------------------------------------------------
// 形态判据（F-050：原版 `I9()` 的 `e.text` 口径）
// ---------------------------------------------------------------------------

/**
 * 原版形态判据的**文本输入**（F-045 定案 · 2026-11-16）。
 *
 * 原版 `I9(e, t)`（`entry.js:18053`、判据在 `18090-18096`）：
 * ```js
 * let e_text = e.text;
 * let length   = e_text.split(" ").length;
 * let length_1 = e_text.split("\n").length;
 * if (length <= rule.blockMinWordCount
 *     && e_text.length <= rule.blockMinTextCount
 *     && length_1 < 2) { inline = true; }
 * if (e.display?.includes("flex")) { inline = true; }
 * ```
 *
 * `e.text` 的来源链（逐行取证）：
 * - `t1()`（`entry.js:17891`）产出 `{ html, text }`；`text` 字段 = 部件拼接 `f`
 *   （`entry.js:17995-18022`）：
 *   - **变量部件**：`f += \`${w}${v.text.trim()}${A}\`` ⇒ **`<cN>` 占位符串计入长度**；
 *   - **文本部件**：`f += v.text` ⇒ 已是 `Xd(_N(h))` 折叠后的纯文本（**不含标签**）。
 * - `s2()`（`entry.js:24062`、`24117`）：`t.text = g`，`g = html || text`。
 *   ⇒ 出厂 `enableRichTranslate = null` ⇒ 走**文本形态**（`html` 为空）
 *   ⇒ `e.text` = `t1()` 的 `text` 字段 `f`。
 *
 * ⇒ **本项目 `buildRichText()` 的 `text` 输出即原版 `t1()` 的 `f` 字段**
 * （`buildTextEntries()` 逐字复刻了 `t1()` 的文本拼接，含 `xd()` = `Xd()` 空白折叠），
 * ⇒ 直接用它作形态判据输入。
 *
 * **实证**（F-045，342/343 = 99.7%）：模型「保留 `<cN>`、去掉其它标签」逐样本
 * 复现原版形态；唯一失败样本是同 `sourceText` 两形态的配对歧义。
 */
export function originalShapeText(parts: ParagraphPart[], delimiters: string[]): string {
  return buildRichText({ parts, delimiters }).text
}

/**
 * 原版 `I9()` 的三条件（**不含** flex 强制项，flex 由调用方按 `display` 判定）。
 *
 * @param text 原版 `e.text`（= `t1()` 的 `text` 字段）
 * @param blockMinWordCount 原版 `rule.blockMinWordCount`（出厂 4）
 * @param blockMinTextCount 原版 `rule.blockMinTextCount`（出厂 24）
 */
export function isInlineByOriginalText(
  text: string,
  blockMinWordCount: number,
  blockMinTextCount: number,
): boolean {
  const wordCount = text.split(' ').length
  const lineCount = text.split('\n').length
  return wordCount <= blockMinWordCount && text.length <= blockMinTextCount && lineCount < 2
}

// ---------------------------------------------------------------------------
// HTML 形态
// ---------------------------------------------------------------------------

/** 标签表：Fre 序号 → 原标签（译后把属性还回去）。 */
export interface RichTag {
  /** 标签名（小写）。折叠记录在 richTag 形态下是 richTag 名。 */
  tag: string
  /** 净化后的属性串（原样写回，如 `href="…"`）。折叠记录不含此项。 */
  attributes?: string
  /** 原版 `Ure()` 折叠记录：被折叠的嵌套 HTML（译后递归还原）。 */
  content?: string
  /** 折叠记录的 id（= 数组下标）。 */
  id?: number
}

/** HTML 形态的构造选项。 */
export interface RichHtmlOptions {
  /** 段落部件（文本 + 保留原文的行内元素）。 */
  parts: ParagraphPart[]
  /** 段落的公共祖先容器。 */
  container: Element
  /** 服务的 `placeholderDelimiters`。 */
  delimiters: string[]
  /**
   * 原版 `Ore(e,t,n,r,i)` 的 `r`：容器内命中这些选择器时，
   * **整段退回纯文本形态**（`Ore` 返回空串）。默认含 `ruby`、
   * `relin-hc`、`x-p` 等批注/高亮元素。
   */
  ignoreRichSelectors?: string[]
  /** 服务的 `richTag`（如 Bing 的 `c` → `<c0>` 形态）。 */
  richTag?: string
  /** 服务的 `richIdName`（如 DeepL 的 `data-dl-uid`）。 */
  richIdName?: string
  /** 服务的 `richIdSymbol`（如 DeepL 的 `"`）。 */
  richIdSymbol?: string
  /**
   * 短代码不变量化的长度上限（原版 `smallCodeLength`，默认 30）。
   *
   * 原版 `t1()`（entry.js:18000）：`isRichTranslate` 且元素是 `CODE`
   * 且 `textContent.length < smallCodeLength` → **不做 Bre 替换**
   * （代码在 HTML 形态里保持内联，不变成 token）。
   */
  smallCodeLength?: number
  /** 原版 `t1()` @2251236：整段请求体是否走 DOMPurify 净化（默认 true）。 */
  purifyRichHtml?: boolean
  /** 原版 `ADD_TAGS`：净化时额外允许的自定义标签（16 项）。 */
  domPurifyAddTags?: readonly string[]
  /**
   * 原版 v1.36.5 `t1()` 尾部 / `s2()`：富文本部件数 / 纯文本词数超过该比值
   * 时丢弃 `html` 形态（退回纯文本形态）。出厂不配置（0 = 关闭）。
   */
  richMoreWordPercent?: number
}

/** HTML 形态的构造结果。 */
export interface RichHtml {
  /** 发给引擎的 HTML（纯文本段落时为空串 → 走文本形态）。 */
  html: string
  /** 变量表：token id → 原元素 HTML。 */
  variables: RichVariable[]
  /** 标签表：Fre 序号 → 原标签。 */
  tags: RichTag[]
}

/** 段落里的一个「扁节点」（原版 `flatNodes` 的等价物）。 */
interface FlatNode {
  /** 节点本身（文本节点或元素）。 */
  node: Node
  /** 是否是「保留原文」的元素（→ 变量）。 */
  variable: boolean
}

/** 原版 `Xd()`（mK_2.js:10766）：文本归一 —— 去首尾空白，但保留「原本有空白」的信息。 */
function xd(value: string | null | undefined): string {
  if (!value) return ''
  let out = ''
  if (value !== value.trimStart()) out += ' '
  out += value.trim()
  if (out !== ' ') {
    if (value !== value.trimEnd()) out += ' '
  }
  return out
}

/** 原版 `Rb()`（mK_2.js:10782）：返回 [前导空白, 尾部空白]（各为 `' '` 或 `''`）。 */
function rb(value: string | null | undefined): [string, string] {
  if (!value) return ['', '']
  const lead = value !== value.trimStart() ? ' ' : ''
  if (!value.trim() && lead.length === 1) return [' ', '']
  const tail = value !== value.trimEnd() ? ' ' : ''
  return [lead, tail]
}

/** 原版 `RN()`（entry.js:18273）：段落累积文本的最后一项。 */
function lastText(entries: { text: string }[]): string {
  return entries.length > 0 ? entries[entries.length - 1].text : ''
}

/** 原版 `_N()`（entry.js:18148）：折叠空白的文本。 */
function collapsedText(node: Node): string {
  const element = node.nodeType === 1 ? (node as Element) : null
  const source = element ? innerTextOf(element) : (node.textContent ?? '')
  return source.replace(/\s+/g, ' ')
}

/** 取元素的 `innerText`（无布局环境退回 `textContent`）。 */
function innerTextOf(element: Element): string {
  const value = (element as { innerText?: unknown }).innerText
  return typeof value === 'string' ? value : (element.textContent ?? '')
}

/** 原版 `Ore()` 里的 `p()`：元素的 `innerText` / 文本节点的 `textContent`。 */
function nodeText(node: Node): string {
  if (node.nodeType === 1) return innerTextOf(node as Element)
  return node.textContent ?? ''
}

/** 归一（去掉所有空白）—— 原版 `Ore()` 里的 `m()`。 */
function squeeze(text: string): string {
  return text.replace(/\s+/g, '')
}

/** 原版 `rFe()`（mK_2.js:18863）：向上找到容器下的**直接子节点**。 */
function directChildOf(container: Element, node: Node): Node {
  let current: Node | null = node
  while (current && current.parentNode !== container) {
    current = current.parentNode
  }
  return current ?? node
}

/**
 * 原版 `Vre()`（mK_2.js:18823）：取节点的 HTML。
 *
 * - 元素：净化后的 `outerHTML`（空白折叠、注释删除）；
 * - 文本节点：折叠空白后的纯文本（`<` / `>` 转义）。
 */
function vre(node: Node, addTags: readonly string[] = []): string {
  if (node.nodeType === 1) {
    const element = node as Element
    const text = innerTextOf(element)
    // 原版：超长（≥500 字符）的块直接用纯文本，不再走 HTML
    if (text.length >= 500) {
      return text.replace(/</g, '&lt;').replace(/>/g, '&gt;')
    }
    const clone = element.cloneNode(true) as Element
    stripDisallowedAttributes(clone)
    // 原版 `Vre(n, ADD_TAGS)` 的 ADD_TAGS 语义：标签级净化统一由
    // `t1()` 的整段 `sanitizeRichHtml(body, addTags)` 负责（可受
    // `purifyRichHtml` 开关控制）。`vre` 只做属性级清理，保留 addTags
    // 参数供 `buildBlockHtml` 透传，保证 domPurifyAddTags 里的自定义
    // 标签不会在逐元素阶段被当作非法标签处理。
    void addTags
    let html = clone.outerHTML
    if (text.includes('\n')) {
      // 原版：元素内含换行时，删掉标签之间的换行（而不是整体折叠空白）
      html = html.replace(/(<\/[a-zA-Z0-9]+>)(\n\s*)+</g, '$1<')
    } else {
      html = html.replace(/\s+/g, ' ')
    }
    return html.replace(/<!--.*?-->/gis, '')
  }
  // 文本节点
  const raw = (node.textContent ?? '').replace(/\n/g, ' ')
  const parent = node.parentElement
  if (parent && innerTextOf(parent).includes(raw)) return raw
  return (node.textContent ?? '').replace(/\s+/g, ' ').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/**
 * 构造段落里的扁节点序列（原版 `flatNodes` 的等价物）。
 *
 * 原版 entry.js:17903：文本节点的内容与**父元素**完全相同时，
 * 用父元素代替该文本节点（父元素因此能带上自己的标签）。
 */
function buildFlatNodes(parts: ParagraphPart[], smallCodeLength = 0): FlatNode[] {
  const flat: FlatNode[] = []
  for (const part of parts) {
    if (part.type === 'element') {
      const element = part.element
      // 原版 `t1()`（entry.js:18000）：短 CODE 在 HTML 形态里**保持内联**，
      // 既不替换成 token，也**不占用变量编号**（`Rce()` 的 u 只数真变量）。
      // 此前我们只在 `buildRichHtml` 的替换循环里 `continue`，但
      // `variables.push` 与 `buildTextEntries` 的 variableCount 已经把它算进去了
      // ⇒ 后续变量编号整体 +1。双侧离线抓包实证：
      //   原版 `<c0>code</c0> ... <b0></b0>`，我们 `<c0>code</c0> ... <b1></b1>`。
      // 只在 HTML 形态下传 smallCodeLength；文本形态（buildRichText）保持原行为，
      // 因为原版 `t1()` 的 `f` 拼接里短 CODE 仍算 variable。
      const shortCode =
        smallCodeLength > 0 &&
        element.nodeName === 'CODE' &&
        (element.textContent ?? '').length < smallCodeLength
      flat.push({ node: element, variable: !shortCode })
      continue
    }
    const text = part.node
    const parent = text.parentElement
    if (parent && parent !== undefined && (parent.textContent ?? '') === (text.nodeValue ?? '')) {
      flat.push({ node: parent, variable: false })
    } else {
      flat.push({ node: text, variable: false })
    }
  }
  return flat
}

/**
 * 复刻原版 `t1()` 的**文本累积**（`g` 数组）。
 *
 * 它的作用只有一个：算出「保留原文」元素的 token **前后该带多少空格**
 * （原版 entry.js:17937-17950 / 18008-18016）。
 *
 * @param flat 扁节点序列
 * @param delimiters 服务的 `placeholderDelimiters`
 * @returns 与 `flat` 等长的文本条目（变量项是「token + 空格」）
 */
function buildTextEntries(
  flat: FlatNode[],
  delimiters: string[],
): { text: string; token: string; variable: boolean }[] {
  const entries: { text: string; token: string; variable: boolean }[] = []
  let variableCount = 0

  for (const item of flat) {
    const node = item.node
    if (item.variable) {
      const element = node as Element
      const previous = lastText(entries)
      const lead = previous.endsWith(' ') ? ' ' : ''
      const own = xd(innerTextOf(element) || element.textContent)
      const next = xd(siblingText(element.nextSibling)).startsWith(' ') ? ' ' : ''
      const [leadSpace, tailSpace] = rb(`${lead}${own}${next}`)
      const token = formatPlaceholder(delimiters, variableCount)
      let text = `${leadSpace}${token}${tailSpace}`
      if (lead === ' ') {
        text = text.trimStart()
      } else if (!text.startsWith(' ')) {
        let tail = rb(siblingText(element.previousSibling))[1]
        if (tail === '') tail = ' '
        text = `${tail}${text}`
      }
      entries.push({ text, token, variable: true })
      variableCount += 1
      continue
    }

    if (node.nodeType === 1) {
      const element = node as Element
      const previous = lastText(entries)
      const lead = previous.endsWith(' ') ? ' ' : ''
      const own = xd(innerTextOf(element) || element.textContent)
      const next = xd(siblingText(element.nextSibling)).startsWith(' ') ? ' ' : ''
      const [leadSpace, tailSpace] = rb(`${lead}${own}${next}`)
      const trimmed = innerTextOf(element).trim() || (element.textContent ?? '').trim()
      let text = `${leadSpace}${trimmed}${tailSpace}`
      if (lead === ' ') {
        text = text.trimStart()
      } else {
        let tail = rb(siblingText(element.previousSibling))[1]
        if (tail === '' && (element.nodeName === 'A' || element.nodeName === 'CODE')) {
          tail = ' '
        }
        text = `${tail}${text}`
      }
      entries.push({ text, token: '', variable: false })
      continue
    }

    // 文本节点
    const previous = lastText(entries)
    const lead = previous.endsWith(' ') ? ' ' : ''
    let text = xd(collapsedText(node))
    if (lead === ' ') text = text.trimStart()
    entries.push({ text, token: '', variable: false })
  }

  return entries
}

/** 取相邻节点的文本（原版 `Xd(h.nextSibling)` / `Rb(h.previousSibling)` 都走 `textContent`）。 */
function siblingText(node: Node | null): string | null {
  if (!node) return null
  return node.textContent ?? ''
}

/**
 * 按「块」拼出段落的 HTML（原版 `Ore()`，content_main.js @1657923）。
 *
 * ⚠️ **入参必须是「上提」之前的原始节点数组**（原版 `t1()` 的
 * `o = t.original || t`，见 @2251236）：
 * ```js
 * let o = t.original || t,
 *     a = Ore(i, e, o, ...);            // ← o：未上提
 * for (let f = 0; f < o.length; f++) {
 *   let h = o[f], b = h.parentNode, v = h.textContent || "", x = b?.textContent || "";
 *   if (h.nodeType === Node.TEXT_NODE && b && v === x && (h = b), c) ...  // ← 上提
 * ```
 * 上提只作用于随后构造 `g`（文本形态）的循环，**不作用于 `Ore()`**。
 *
 * 为什么这条边界必须严格：隐藏的 `<a class="headerlink">¶</a>` 的
 * `innerText === ""`。用原始节点时，`¶` 是文本节点 ⇒ `l = "¶"`、
 * `p(s) = nodeText(<a>) = ""` ⇒ `m(p(s)) !== m(l)` ⇒ `a += l` 发**纯文本 `¶`**
 * （与双侧抓包一致）。若误用上提后的节点，`¶` 变成 `<a>` 元素 ⇒
 * `l` 与 `p(s)` **同源都是 `""`** ⇒ 误判相等 ⇒ `a += Vre(<a>)` 发 `<a>¶</a>`
 * ⇒ 编号成 `<c1>¶</c1>` ⇒ 译后还原回隐藏锚点，可见译文丢 `¶`（D-021）。
 *
 * 规则（原版 `f()`）：
 * - 块 = 容器下的直接子节点（`rFe`）；
 * - `m(p(s)) == m(l)`（去空白后块的 innerText 与组内累计文本相等）→ 发块的 HTML；
 * - 否则 → 发累计的纯文本 `l`。
 */
function buildBlockHtml(
  nodes: Node[],
  container: Element,
  addTags: readonly string[] = [],
): string {
  let html = ''
  let total = ''
  let currentBlock: Node | null = null
  let accumulated = ''

  const flush = (block: Node, text: string): void => {
    const blockText = nodeText(block)
    if (squeeze(blockText) === squeeze(text)) {
      const stripped = blockText.replace(/ */g, '')
      if (
        (!total.startsWith('\n') && stripped.startsWith('\n')) ||
        (!total.endsWith('\n') && stripped.endsWith('\n'))
      ) {
        html += text
        return
      }
      html += vre(block, addTags)
      return
    }
    html += text
  }

  for (const node of nodes) {
    const block = directChildOf(container, node)
    const value = nodeText(node)
    total += value
    if (currentBlock && block !== currentBlock) {
      flush(currentBlock, accumulated)
      currentBlock = block
      accumulated = value
      continue
    }
    currentBlock = block
    accumulated += value
  }
  if (currentBlock) flush(currentBlock, accumulated)

  return html
}

/**
 * HTML 形态：段落发给引擎的 **HTML**（原版 `t1()` 的 `s.html`）。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js:17891（`t1`）、
 *       mK_2.js:18583（`Ore`：按块拼 HTML）、mK_2.js:18649（`Bre`：变量 → token）、
 *       mK_2.js:18663（`Fre`：标签 → `<id>`）、mK_2.js:18683（`Ure`：`<id>` → 标签）
 *
 * 原版的形态（抓包实测，`tests/comparison/results/network/original-google.json`）：
 * | 源段落 | 发给引擎的字符串 |
 * |---|---|
 * | 纯文本（单节点） | `IPA transcription`（**纯文本**，无标签） |
 * | 带行内标签 | `<b id=0>Wikipedi</b> be a free-content …` |
 * | 表格单元格 | `<span><span>15 January 2001</span></span><span>&nbsp;</span><span id=3><a id=4>{0}</a></span>` |
 *
 * 规则：
 * 1. 段落只有**一个**节点 → 不走 HTML 形态（原版 `Ore`：`n.length <= 1` 返回空）；
 * 2. 段落按「块」拼 HTML：块的文本与本段一致就用块的 HTML，否则用纯文本；
 * 3. 「保留原文」的元素 → 整块换成 token（原版 `Bre`），token **带前后空格**；
 * 4. 其余行内标签**剥掉属性**；净化后**还有属性**的才补 `id=N`
 *    （`id` 的序号 = 全部标签的出现序号，原版 `Fre` 的计数）；
 * 5. 整段做实体转义（`&&` → `%26%26`、`<` → `%3C`、`>` → `%3E`）。
 */
export function buildRichHtml(options: RichHtmlOptions): RichHtml {
  const { parts, container, delimiters } = options
  const variables: RichVariable[] = []
  const tags: RichTag[] = []

  // 原版 `Ore`：只有一个节点（或不是富文本）→ 不走 HTML 形态
  if (!delimiters.length || parts.length <= 1) return { html: '', variables, tags: [] }
  // 容器是 body/html 时，HTML 会变成整页 —— 不可用，退回文本形态
  const tag = container.tagName?.toUpperCase()
  if (tag === 'BODY' || tag === 'HTML') return { html: '', variables, tags: [] }
  // 原版 `Ore()` 开头：`for(let h of r||[]) if(t?.querySelector(h)) return ""`
  // —— 容器里有 ignoreRichSelectors 命中的后代就整段退回纯文本。
  for (const selector of options.ignoreRichSelectors ?? []) {
    try {
      if (container.querySelector(selector)) return { html: '', variables, tags: [] }
    } catch {
      // 非法选择器忽略
    }
  }
  // 原版 `nFe(e,t)` @1661825：最后一个节点是文本、其父元素恰有一个
  // 紧邻的兄弟元素且被容器包含 → 整段退回纯文本。
  const lastPart = parts[parts.length - 1]
  // 用数字常量 3（TEXT_NODE）：单测的 jsdom 环境不挂全局 `Node`，
  // 与本项目其余扫描代码（scanner.ts）保持同一口径。
  if (lastPart?.type === 'text' && lastPart.node.nodeType === 3) {
    const parent = lastPart.node.parentElement
    const next = parent?.nextElementSibling ?? null
    if (next && !next.nextElementSibling && container.contains(next)) {
      return { html: '', variables, tags: [] }
    }
  }

  const smallCodeLength = options.smallCodeLength ?? 30
  const addTags = options.domPurifyAddTags ?? []
  // `flat` = 上提后的扁节点，只供文本形态（`buildTextEntries`）与 `Bre` 使用；
  // 原版 `t1()` 里上提 `(h=b)` 就只发生在构造 `g` 的循环内。
  const flat = buildFlatNodes(parts, smallCodeLength)
  const entries = buildTextEntries(flat, delimiters)

  // 原版 v1.36.5 `t1()` 尾部 @2607455：`d.length > 4` 且
  // `d.length / (pureText || "").split(/\s+/).length > richMoreWordPercent`
  // ⇒ `s.html = undefined`，整段退回纯文本形态。
  const richMoreWordPercent = options.richMoreWordPercent ?? 0
  if (richMoreWordPercent > 0) {
    const pureText = entries
      .filter((entry) => !entry.variable)
      .map((entry) => entry.text)
      .join(' ')
    const wordCount = (pureText || '').split(/\s+/).length
    if (entries.length > 4 && entries.length / wordCount > richMoreWordPercent) {
      return { html: '', variables: [], tags: [] }
    }
  }

  // 原版 `Ore(i, e, o, ...)` 的 `o = t.original || t`：**上提之前**的原始节点。
  // 对普通元素（innerText === textContent）两者等价 ⇒ 既有请求体零回归；
  // 对隐藏元素（innerText === ""）才能走出与原版一致的「发纯文本」分支
  // （D-021 标题 headerlink 的 `¶`，见 buildBlockHtml 注释）。
  const originalNodes: Node[] = parts.map((part) =>
    part.type === 'element' ? part.element : part.node,
  )

  // 原版 `Ore`：按块拼 HTML（Vre 逐元素净化带 ADD_TAGS）
  let body = buildBlockHtml(originalNodes, container, addTags)

  // 原版 `Bre`：「保留原文」的元素 → token（token 带前后空格）
  //
  // ⚠️ 例外（原版 entry.js:18000）：`isRichTranslate` 且元素是 `CODE`
  // 且 `textContent.length < smallCodeLength`（默认 30）→ **不替换**，
  // 代码在 HTML 形态里保持内联。
  // 抓包实证（github 的 README）：原版发
  // `Install <code>Node.js</code>, then run:`（代码内联），
  // 我们此前发 `Install {0}, then run:`（代码变成了 token）→ 请求体不一致。
  for (let index = 0; index < flat.length; index += 1) {
    const item = flat[index]
    if (!item.variable) continue
    const element = item.node as Element
    variables.push({ id: variables.length, html: element.outerHTML })
    const original = vre(element, addTags)
    if (!original) continue
    body = body.replace(original, () => entries[index].text)
  }

  // 原版 `t1()` @2253146：`n.purifyRichHtml && (p = Jt.sanitize(p, {ADD_TAGS}))`
  // —— 整段净化在 Bre（变量→token）之后、Fre（编号）之前。
  // ⚠️ 此时 `<b0></b0>`（delimiters[2] 形态的 token）/ `<c0>`（richTag 形态）
  // 已在 HTML 里，DOMPurify 会把它们当未知空标签解包删除 ⇒ 变量占位丢失。
  // 方案 c：把这两个前缀交给净化做显式豁免，占位标签完整存活。
  if (options.purifyRichHtml !== false) {
    const preserveTagPrefixes = [delimiters[2], options.richTag]
      .filter((value): value is string => typeof value === 'string' && value.length > 0)
      .map((value) => value.toLowerCase())
    body = sanitizeRichHtml(body, addTags, preserveTagPrefixes)
  }

  // 原版 `Fre`：标签 → `<序号>`（记下标签与属性）
  const ids = new Map<RichTag, number>()
  // 原版 `Fre` 对**开标签**编号；闭标签由 `Ure` 的栈按 tag 配对还原
  // ⇒ 正则必须同时匹配 `</name>`，否则闭标签会以原样（`</code>`）漏进请求体
  // （v0.0.379 修：此前只匹配开标签，`escaped` 变成 `"<0><1>x</code></code>"`）。
  const numbered = body.replace(
    /<\/?([a-zA-Z0-9-]+)\s*([^<]*?)>/g,
    (match, name: string, attributes: string, offset: number, whole: string) => {
      // 原版 `Fre`：标签名以 `delimiters[2]` 开头的不编号（如 Bing 的 `<b0>` token）
      const skip = delimiters[2]
      if (skip && name.startsWith(skip) && name !== skip) return match
      if (whole[offset + 1] === '/') return match // 闭标签不编号，交给 Ure 按栈还原
      const record: RichTag = { tag: name.toLowerCase(), attributes }
      tags.push(record)
      ids.set(record, tags.length - 1)
      return `<${tags.length - 1}>`
    },
  )

  // 原版 `Fre` 尾部：实体转义
  const escaped = escapeForEngine(numbered)

  // 原版 `Ure`：`<序号>` → 原标签（`richTag` 形态 / `richIdName` 形态 / 普通形态）
  const stack: RichTag[] = []
  const restored = escaped.replace(
    /<\/?([a-zA-Z0-9-]+)\s*([^<]*?)>/g,
    (match, name: string, _attributes: string, offset: number, whole: string) => {
      const isClosing = whole[offset + 1] === '/'
      if (isClosing) {
        const at = stack.findIndex((item) => item.tag === name.toLowerCase())
        if (at < 0) return match
        const item = stack[at]
        stack.splice(0, at + 1)
        const id = ids.get(item) ?? 0
        if (options.richTag) return `</${options.richTag}${id}>`
        return `</${item.tag}>`
      }
      const record = tags[Number(name)]
      if (!record) return match
      stack.unshift(record)
      const id = ids.get(record) ?? 0
      if (options.richTag) return `<${options.richTag}${id}>`
      if (!record.attributes) return `<${record.tag}>`
      const symbol = options.richIdSymbol ?? ''
      const attribute = options.richIdName ?? 'id'
      return `<${record.tag} ${attribute}=${symbol}${id}${symbol}>`
    },
  )

  // 原版 `Ure()` @1659214 第二段：再次扫描只为「收集」成对标签。
  //
  // 栈 s（unshift 压栈 / shift 弹栈）+ 数组 l 记录 {tag,begin,end,times}：
  // - 紧邻空对（b.end == 闭合标签起点）→ l.push(b)（times 仍 0）；
  // - 内容恰好是 l 里最后一个已记录对、中间无文本 → b.times++，
  //   且 l[last] = b（层层紧邻的纯嵌套「升级」为外层记录）。
  // `<c0>` / `<a id=0>` 这类占位标签本身也会进栈（原版行为，照抄）。
  interface PairInfo {
    tag: string
    begin: number
    end: number
    times: number
  }
  const pairStack: PairInfo[] = []
  const pairs: PairInfo[] = []
  restored.replace(
    /<\/?([a-zA-Z0-9-]+)\s*([^<]*?)>/g,
    (match, name: string, _attributes: string, offset: number, whole: string) => {
      const isClosing = whole[offset + 1] === '/'
      if (!isClosing) {
        pairStack.unshift({
          tag: name,
          begin: offset,
          end: offset + match.length,
          times: 0,
        })
        return match
      }
      const b = pairStack[0]
      const y = pairStack[1]
      const v = pairs[pairs.length - 1]
      if (b && b.tag === name) {
        if (b.end === offset) {
          // 紧邻空对
          b.end = offset + match.length
          pairs.push(b)
        } else if (v && b.end === v.begin && v.end === offset) {
          // 内容恰好是 v 这一个已记录对
          b.end = offset + match.length
          b.times += 1
          pairs[pairs.length - 1] = b
        }
        pairStack.shift()
      } else if (y && y.tag === name && b && y.end === b.begin && y.end === offset) {
        y.end = offset + match.length
        pairs.push(y)
        pairStack.shift()
        pairStack.shift()
      }
      return match
    },
  )

  // 原版 `Ure()` 第三段：折叠。`let c = u.slice()` 是**折叠前一次性快照**，
  // 所有切片基于它；u 逐次 replace 只换第一处。
  const snapshot = restored.slice()
  let html = restored
  for (const pair of pairs) {
    if (!pair.times) continue
    const content = snapshot.slice(pair.begin, pair.end)
    const id = tags.length
    tags.push({ tag: options.richTag ?? pair.tag, content, id })
    const placeholder = options.richTag
      ? `<${options.richTag}${id}></${options.richTag}${id}>`
      : `<${pair.tag} ${options.richIdName ?? 'id'}=${id}></${pair.tag}>`
    html = html.replace(content, () => placeholder)
  }

  return { html, variables, tags }
}

/**
 * 译后把标签还原（原版 `Hre()` / `zre()`，mK_2.js:18809 / 18790）。
 *
 * - 普通形态：`<a id=0>` → `<a href="…">`（属性名取 `richIdName`）；
 * - `richTag` 形态：`<c0>` → `<a href="…">`、`</c0>` → `</a>`。
 */
export function restoreRichTags(
  html: string,
  tags: RichTag[],
  options: { richTag?: string; richIdName?: string } = {},
): string {
  if (!tags.length) return html
  if (options.richTag) return restoreByRichTag(html, tags, options.richTag)
  return restoreById(html, tags, options.richIdName ?? 'id')
}

/** `<tag id=N>` → `<tag 原来的属性>`（原版 `Hre()`）。 */
function restoreById(html: string, tags: RichTag[], idName: string): string {
  // 固定正则（不用动态正则：semgrep detect-non-literal-regexp）
  const restored = html.replace(
    /<\s*([a-zA-Z0-9-]+)\s*([a-zA-Z0-9-]+)=["']?(\d+)["']?\s*>/g,
    (match, _tag: string, attribute: string, id: string) => {
      if (attribute.toLowerCase() !== idName.toLowerCase()) return match
      const record = tags[Number(id)]
      if (!record) return match
      if (record.content) {
        // 原版 `Hre()` @1660707：折叠记录去尾闭合标签后**递归**还原；
        // 译文里原有的 `</tag>` 保留在递归结果之后。
        const inner = record.content.slice(0, record.content.length - `</${record.tag}>`.length)
        return restoreById(inner, tags, idName)
      }
      return record.attributes ? `<${record.tag} ${record.attributes}>` : `<${record.tag}>`
    },
  )
  // 原版 `Hre()` @1660707 尾部有两条**引擎译文修复**（我们此前漏了）：
  //   .replace(/<\s*一个\s*id/ig, "<a id")
  //   .replace(/<\s+(\/?[a-zA-Z0-9-]+)\s?>/, "<$1>")
  // Google 翻译会把 `<a id=0>` 里的 `a` 误译成「一个」、或在 `<` 后插空格，
  // 导致标签匹配不上 ⇒ 变量/链接整体丢失（P1 标题的 `¶` 即此类）。
  // 第二条不带 g：与原版一致，只修第一处。
  return restored.replace(/<\s*一个\s*id/gi, '<a id').replace(/<\s+(\/?[a-zA-Z0-9-]+)\s?>/, '<$1>')
}

/** `<c0>` → `<tag 原来的属性>`（原版 `zre()`）。 */
function restoreByRichTag(html: string, tags: RichTag[], richTag: string): string {
  return html.replace(/<\s*\/?([a-zA-Z0-9-]+)\s*([^<]*?)>/g, (match, name: string) => {
    if (!name.startsWith(richTag)) return match
    const id = name.slice(richTag.length)
    if (!/^\d+$/.test(id)) return match
    const record = tags[Number(id)]
    if (!record) return match
    const isClosing = match.startsWith('</')
    if (record.content) {
      // 原版 `zre()` @1660423：`<cM>` 有 content → 递归还原；
      // `</cM>` 有 content → 返回空串（开始标签已展开整段内容）。
      if (isClosing) return ''
      return restoreByRichTag(record.content, tags, richTag)
    }
    if (isClosing) return `</${record.tag}>`
    return record.attributes ? `<${record.tag} ${record.attributes}>` : `<${record.tag}>`
  })
}

/**
 * 原版 `I9()` @2253641 的译前转义。
 *
 * 原文（v1.34.4 content_main.js）：
 * ```js
 * let a = Object.keys(e.richVariables).length>0 || Object.keys(e.variables).length>0;
 * !t.rule.encodeHtmlTag && !o && !a &&
 *   (e.targetText = e.targetText.replace(/</g,"&lt;").replace(/>/g,"&gt;"));
 * e.targetText = Jt.sanitize(Wre(e.targetText), {ADD_TAGS:t.rule.domPurifyAddTags});
 * ```
 * 其中 `o` 由 `enableRenderHtmlTag` 等组合判定（出厂 false）。
 *
 * **为什么必须做**：纯文本形态的段落走 `template.innerHTML = html`，译文里
 * 若含 `<`（数学符号 `a < b`、代码片段、比较运算符），浏览器会把它当成
 * 标签起始并吞掉后续内容 ⇒ 可观察的译文缺失/错乱。原版先转义再插入。
 * 富文本段落（有变量/标签）**不能**转义，否则请求体里的编号标签会被破坏；
 * 也不能做 `Jt.sanitize`（会删占位标签），见下方「方案 b」说明。
 */
/**
 * 原版 `Wre()` @1663189：把引擎误译的
 * `<code|代码|CODE 属性="值">内容</code>` 规范化成
 * `<code 属性="值">内容</code>`（属性名/值小写化；`<?` 允许前导 `<` 被吞）。
 */
function normalizeCodeTag(text: string): string {
  return text.replace(
    /<?\s*(code|代码|CODE)\s*([a-zA-Z-]+)\s*=\s*["']?([a-zA-Z0-9]+)['"]?>(.*?)<\s*\/(code|代码|CODE)>?/g,
    (_match, _tag: string, name: string, value: string, content: string) =>
      `<code ${name.toLowerCase()}="${value.toLowerCase()}">${content}</code>`,
  )
}

export function escapePlainTranslation(
  text: string,
  options: {
    encodeHtmlTag?: boolean
    enableRenderHtmlTag?: boolean
    hasRichContent: boolean
    /** 原版 `I9()` 的 `ADD_TAGS`（`rule.domPurifyAddTags`）。 */
    domPurifyAddTags?: readonly string[]
  },
): string {
  // 原版 `I9()` @2253641：
  //   !encodeHtmlTag && !o && !a && (targetText = 转义 < >)
  //   targetText = Jt.sanitize(Wre(targetText), {ADD_TAGS})
  // `a` = 有变量/标签（hasRichContent），`o` = enableRenderHtmlTag 组合。
  //
  // ⚠️ **本项目接线保护（方案 b）**：富文本分支的译文里含 `<cN>` /
  // `<a id=N>` 编号占位标签，DOMPurify 会把它们当未知空标签**解包删除**
  // ⇒ `restoreRichTags` 收不到占位 ⇒ 行内标签永久丢失（端到端实证：
  // `Hello <c0>x</c0> world` 会退化成 `Hello x world`）。
  // 因此只有「确实执行了 < > 转义」的纯文本分支才调用 sanitizeRichHtml；
  // 富文本 / 开启渲染分支**只做 Wre 规范化，绝不净化、绝不转义**，
  // 把占位标签完整交给 `restoreRichTags`（纯文本分支没有占位标签，
  // 净化在那里才安全且必要）。
  if (options.encodeHtmlTag || options.enableRenderHtmlTag || options.hasRichContent) {
    return normalizeCodeTag(text)
  }
  const escaped = text.replace(/</g, '&lt;').replace(/>/g, '&gt;')
  return sanitizeRichHtml(normalizeCodeTag(escaped), options.domPurifyAddTags ?? [])
}

/**
 * 找出某编号 token 在译文里的全部出现（分隔符形态 / 标签形态）。
 *
 * 标签形态要按 `<b0>…</b0>` **整对**取（原版 `WGe()` 的
 * `new RegExp("<t(\\d+)>(.*?)</t\\d+>","g")`），中间允许引擎塞内容。
 */
function findPlaceholderMatches(
  text: string,
  delimiters: string[],
  id: number,
): { start: number; matched: string }[] {
  const needle = String(id)
  const matches: { start: number; matched: string }[] = []
  if (delimiters[2]) {
    const tag = delimiters[2]
    const open = `<${tag}${needle}>`
    const close = `</${tag}${needle}>`
    let from = 0
    for (;;) {
      const start = text.indexOf(open, from)
      if (start < 0) break
      const end = text.indexOf(close, start + open.length)
      if (end < 0) break
      const matched = text.slice(start, end + close.length)
      matches.push({ start, matched })
      from = end + close.length
    }
    return matches
  }
  const token = `${delimiters[0] ?? ''}${needle}${delimiters[1] ?? ''}`
  let from = 0
  for (;;) {
    const start = text.indexOf(token, from)
    if (start < 0) break
    matches.push({ start, matched: token })
    from = start + token.length
  }
  return matches
}

/**
 * 把译文里的 token 还原成原元素（原版 `I9()` → `Lce()` / `WGe()`）。
 *
 * ⚠️ **关键行为（第三十轮走读补齐）**：原版还原变量时**不是纯替换**，
 * 而是无条件给还原出来的元素 HTML **两侧补空格**：
 *
 * ```js
 * // Lce() @2247950（分隔符形态 `{0}` / `@0#`）
 * let C = y.indexOf(S), w = y[C-1] === " ", A = y[C+S.length] === " ";
 * let L = Jt.sanitize(N.value.outerHTML, {ADD_TAGS: ...});
 * return w || (L = " " + L), A || (L = L + " "), L;
 *
 * // WGe() @2255771（标签形态 `<b0></b0>`）
 * let x = p.indexOf(v), S = p[x-1] === " ", C = p[x+v.length] === " ";
 * let R = Jt.sanitize(k.value.outerHTML, ...);
 * return S || (R = " " + R), C || (R = R + " "), R;
 * ```
 *
 * 邻位字符取自**还原前的原始译文**（`y` / `p` 在 `replace` 回调里
 * 仍是旧值），且只认字面空格 `" "`，换行 / NBSP 都算「没有空格」。
 * 原版用 `indexOf(整个匹配串)` 取位置，所以**同一个匹配串**重复出现时
 * 都拿到第一次出现的那组邻位；而标签形态里 `<b0>噪声</b0>` 与
 * `<b0></b0>` 是不同的匹配串，各有各的邻位判定 —— 这里按同一口径实现。
 *
 * 缺了这一步的真实后果（Edge 全量 16 组重采取证）：P4-C1 措辞差异
 * 59 条里 55 条、P4-C2 212 条里 125 条只是空格位置不同，绝大多数是
 * 上标引用 `[1]` 前少一个空格（我方 `. [1]` → 原版 `. [1]`）。
 *
 * @param variables 变量表
 * @param translated 引擎返回的译文（已经过 `escapePlainTranslation` / `jre`）
 * @param delimiters 服务的 `placeholderDelimiters`
 */
export function restoreRichVariables(
  variables: RichVariable[],
  translated: string,
  delimiters: string[],
): string {
  interface Occurrence {
    start: number
    end: number
    matched: string
    html: string
  }
  const occurrences: Occurrence[] = []
  for (const variable of variables) {
    for (const match of findPlaceholderMatches(translated, delimiters, variable.id)) {
      occurrences.push({
        start: match.start,
        end: match.start + match.matched.length,
        matched: match.matched,
        html: variable.html,
      })
    }
  }
  occurrences.sort((a, b) => a.start - b.start)

  // 逐匹配还原（等价于原版带 `g` 的 `String.replace` 回调）：
  // 邻位判定一律从**还原前**的原始译文取，且用 `indexOf(匹配串)`，
  // 所以 `<b0>噪声</b0>` 与 `<b0></b0>` 会各自拿到自己的邻位字符。
  let text = ''
  let cursor = 0
  for (const occurrence of occurrences) {
    if (occurrence.start < cursor) continue // 重叠匹配：原版 replace 也只会吃第一个
    const at = translated.indexOf(occurrence.matched)
    const hasSpaceBefore = translated[at - 1] === ' '
    const hasSpaceAfter = translated[at + occurrence.matched.length] === ' '
    text += translated.slice(cursor, occurrence.start)
    text += `${hasSpaceBefore ? '' : ' '}${occurrence.html}${hasSpaceAfter ? '' : ' '}`
    cursor = occurrence.end
  }
  text += translated.slice(cursor)
  return unescapeFromEngine(text)
}
