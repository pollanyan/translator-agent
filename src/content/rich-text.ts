/**
 * 富文本占位符机制。
 *
 * 证据：recovery/wakaru-unpack/content_main/entry.js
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
 * 参见 docs/DESIGN.md §4.4、§4.4.2、§12.10。
 *
 * 两条通路：
 * - **文本形态**：整段纯文本 + token 占位（`buildRichText`）；
 * - **HTML 形态**：整段 HTML 发给引擎，标签用 `id=N` 占位，译后还原
 *   （`buildRichHtml`）—— 原版在服务 `enableRichTranslate` 为真时走这条。
 */

import { stripDisallowedAttributes } from './html-sanitize.ts'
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
 * 文本里的特殊字符转义（原版 `Fre` 尾部）。
 *
 * `&&` → `%26%26`、`<` → `%3C`、`>` → `%3E`；还原时反向。
 */
export function escapeForEngine(text: string): string {
  return text.replace(/&&/gi, '%26%26').replace(/&lt;/gi, '%3C').replace(/&gt;/gi, '%3E')
}

/** 转义的反向操作（原版 `jre` 尾部）。 */
export function unescapeFromEngine(text: string): string {
  return text.replace(/%26%26/gi, '&&').replace(/%3C/gi, '&lt;').replace(/%3E/gi, '&gt;')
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
export function buildRichText(options: {
  parts: ParagraphPart[]
  delimiters: string[]
}): RichText {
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
// HTML 形态
// ---------------------------------------------------------------------------

/** 标签表：Fre 序号 → 原标签（译后把属性还回去）。 */
export interface RichTag {
  /** 标签名（小写）。 */
  tag: string
  /** 净化后的属性串（原样写回，如 `href="…"`）。 */
  attributes: string
}

/** HTML 形态的构造选项。 */
export interface RichHtmlOptions {
  /** 段落部件（文本 + 保留原文的行内元素）。 */
  parts: ParagraphPart[]
  /** 段落的公共祖先容器。 */
  container: Element
  /** 服务的 `placeholderDelimiters`。 */
  delimiters: string[]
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
function vre(node: Node): string {
  if (node.nodeType === 1) {
    const element = node as Element
    const text = innerTextOf(element)
    // 原版：超长（≥500 字符）的块直接用纯文本，不再走 HTML
    if (text.length >= 500) {
      return text.replace(/</g, '&lt;').replace(/>/g, '&gt;')
    }
    const clone = element.cloneNode(true) as Element
    stripDisallowedAttributes(clone)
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
  return (node.textContent ?? '')
    .replace(/\s+/g, ' ')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

/**
 * 构造段落里的扁节点序列（原版 `flatNodes` 的等价物）。
 *
 * 原版 entry.js:17903：文本节点的内容与**父元素**完全相同时，
 * 用父元素代替该文本节点（父元素因此能带上自己的标签）。
 */
function buildFlatNodes(parts: ParagraphPart[]): FlatNode[] {
  const flat: FlatNode[] = []
  for (const part of parts) {
    if (part.type === 'element') {
      flat.push({ node: part.element, variable: true })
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
 * 按「块」拼出段落的 HTML（原版 `Ore()`，mK_2.js:18583）。
 *
 * 规则（原版 `f()`）：
 * - 块 = 容器下的直接子节点；
 * - 块的**全部文本**与本段落在该块里的文本一致 → 用块的 HTML；
 * - 否则 → 用纯文本。
 */
function buildBlockHtml(flat: FlatNode[], container: Element): string {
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
      html += vre(block)
      return
    }
    html += text
  }

  for (const item of flat) {
    const block = directChildOf(container, item.node)
    const value = nodeText(item.node)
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
 * 证据：recovery/wakaru-unpack/content_main/entry.js:17891（`t1`）、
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

  const flat = buildFlatNodes(parts)
  const entries = buildTextEntries(flat, delimiters)

  // 原版 `Ore`：按块拼 HTML
  let body = buildBlockHtml(flat, container)

  // 原版 `Bre`：「保留原文」的元素 → token（token 带前后空格）
  //
  // ⚠️ 例外（原版 entry.js:18000）：`isRichTranslate` 且元素是 `CODE`
  // 且 `textContent.length < smallCodeLength`（默认 30）→ **不替换**，
  // 代码在 HTML 形态里保持内联。
  // 抓包实证（github 的 README）：原版发
  // `Install <code>Node.js</code>, then run:`（代码内联），
  // 我们此前发 `Install {0}, then run:`（代码变成了 token）→ 请求体不一致。
  const smallCodeLength = options.smallCodeLength ?? 30
  for (let index = 0; index < flat.length; index += 1) {
    const item = flat[index]
    if (!item.variable) continue
    const element = item.node as Element
    variables.push({ id: variables.length, html: element.outerHTML })
    if (
      element.nodeName === 'CODE' &&
      smallCodeLength > 0 &&
      (element.textContent ?? '').length < smallCodeLength
    ) {
      continue
    }
    const original = vre(element)
    if (!original) continue
    body = body.replace(original, () => entries[index].text)
  }

  // 原版 `Fre`：标签 → `<序号>`（记下标签与属性）
  const ids = new Map<RichTag, number>()
  const numbered = body.replace(
    /<([a-zA-Z0-9-]+)\s*([^<]*?)>/g,
    (match, name: string, attributes: string) => {
      // 原版 `Fre`：标签名以 `delimiters[2]` 开头的不编号（如 Bing 的 `<b0>` token）
      const skip = delimiters[2]
      if (skip && name.startsWith(skip) && name !== skip) return match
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

  return { html: restored, variables, tags }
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
  return html.replace(
    /<\s*([a-zA-Z0-9-]+)\s*([a-zA-Z0-9-]+)=["']?(\d+)["']?\s*>/g,
    (match, _tag: string, attribute: string, id: string) => {
      if (attribute.toLowerCase() !== idName.toLowerCase()) return match
      const record = tags[Number(id)]
      if (!record) return match
      return record.attributes ? `<${record.tag} ${record.attributes}>` : `<${record.tag}>`
    },
  )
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
    if (isClosing) return `</${record.tag}>`
    return record.attributes ? `<${record.tag} ${record.attributes}>` : `<${record.tag}>`
  })
}

/**
 * 把译文里的 token 还原成原元素（原版 `jre`）。
 *
 * @param variables 变量表
 * @param translated 引擎返回的译文
 * @param delimiters 服务的 `placeholderDelimiters`
 */
export function restoreRichVariables(
  variables: RichVariable[],
  translated: string,
  delimiters: string[],
): string {
  let text = translated
  for (const variable of variables) {
    text = replacePlaceholder(text, delimiters, variable.id, variable.html)
  }
  return unescapeFromEngine(text)
}
