/**
 * 富文本占位符机制。
 *
 * 证据：recovery/wakaru-unpack/content_main/entry.js
 *   - `Rce()`  (18046)：占位符的**文本形态**（发给引擎的 token）
 *   - `Fre()`  (mK_2.js:18663)：把 HTML 里的标签换成 `<id>` 记入变量表
 *   - `Ure()`  (mK_2.js:18683)：把 `<id>` 还原成原标签（可带 `richIdName` 属性）
 *   - `jre()`  (mK_2.js:18773)：把译文里的 token 还原成原元素
 *   - `zre()`  (mK_2.js:18790)：按 `richTag` 还原（`<c0>` 形态）
 *   - `Hre()`  (mK_2.js:18805)：按 `richIdName` 属性还原（`<b data-dl-uid="0">` 形态）
 *   - `t1()`   (17890)：段落文本的**变量化**（命中 `stayOriginalSelectors` 的元素
 *     变成变量，文本里用 token 占位）
 * 参见 docs/DESIGN.md §4.4、§12.10。
 *
 * **本项目的实现范围**（有意缩减，登记在 docs/ALIGNMENT-ORIGINAL.md）：
 * 原版有「文本形态」与「HTML 形态」两条通路；本项目只实现**文本形态**：
 * 命中 `stayOriginalSelectors` 的元素在发往引擎的文本里被 token 占位，
 * 译文回来后还原成原元素。
 * 默认配置下 `stayOriginalSelectors` 为空（原版同样为空），
 * 因此该通路默认不激活 —— 与原版一致。
 */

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
 * 例：Google `{0}`；Bing `<b>0</b>`；Claude `<code>0</code>`。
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
 * 原版 `t1()`：遍历段落的节点，命中 `stayOriginalSelectors` 的元素记入变量表，
 * 文本里放 `Rce(delimiters, id)`；其余文本原样保留。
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
  let text = ''

  // 没有占位符配置（服务不支持富文本）→ 不做占位符化，
  // 「保留原文」的行内元素直接从译文里略过（保持原文不动）。
  if (!delimiters.length) {
    let plain = ''
    for (const part of parts) {
      if (part.type !== 'text') continue
      const value = part.node.nodeValue ?? ''
      if (!value.trim()) continue
      plain += value
    }
    return { text: plain, variables }
  }

  for (const part of parts) {
    if (part.type === 'text') {
      const value = part.node.nodeValue ?? ''
      // 纯空白节点不贡献文字（与 `Paragraph.text` 的口径一致）
      if (!value.trim()) continue
      text += value
      continue
    }
    const id = variables.length
    variables.push({ id, html: part.element.outerHTML })
    text += formatPlaceholder(delimiters, id)
  }

  // 文本形态**不做** HTML 实体转义：原版的转义发生在 HTML 形态
  // （`Fre()` 作用于 html 字段），文本形态（`t1()`）的文本是原样发出的。
  // 若在这里转义，引擎会把 `%26%26` 当普通文本翻译，译文反而变差。
  return { text, variables }
}

/**
 * HTML 形态：段落发给引擎的 **HTML**（原版 `t1()` 的 `s.html`）。
 *
 * 证据：recovery/wakaru-unpack/content_main/entry.js:17891（`t1`）、
 *       mK_2.js:18583（`Ore`：取容器 HTML）、
 *       mK_2.js:18649（`Bre`：把变量元素的内容换成 token）、
 *       mK_2.js:18683（`Ure`：给标签补 id）
 *
 * 原版的形态（抓包实测，`tests/comparison/results/network/`）：
 * | 源段落 | 发给引擎的字符串 |
 * |---|---|
 * | 纯文本 | `IPA transcription`（**纯文本**，无标签） |
 * | 带行内标签 | `<b id=0>Wikipedi</b> be a free-content …` |
 * | 表格单元格 | `<span><span>15 January 2001</span></span><span>&nbsp;</span><span id=3><a id=4>{0}</a></span>` |
 *
 * 规则：
 * 1. 段落只有**一个**节点 → 不走 HTML 形态（原版 `Ore`：`n.length <= 1` 返回空）；
 * 2. 「保留原文」的元素 → 整块换成 token（原版 `Bre` 用 `Vre()` 取 innerHTML/outerHTML）；
 * 3. 其余行内标签原样保留（译后由引擎回传，标签结构不变）。
 *
 * 本项目的实现与原版的差异（登记在 ALIGNMENT-ORIGINAL.md）：
 * **不给标签补 id**（原版 `Ure` 会把属性换成 `id=N`，译后再还原属性）。
 * 保留属性对引擎输出影响很小，但会让请求体与原版不完全一致。
 */
export interface RichHtml {
  /** 发给引擎的 HTML（纯文本段落时为空串 → 走文本形态）。 */
  html: string
  /** 变量表：token id → 原元素 HTML。 */
  variables: RichVariable[]
  /** 标签表：id → 原标签（译后把属性还回去）。 */
  tags: { tag: string; attributes: string }[]
}

/** 段落里「保留原文」的元素数量（判断是否值得走 HTML 形态）。 */
export function countRichParts(parts: ParagraphPart[]): number {
  return parts.length
}

/**
 * 构造 HTML 形态（原版 `t1()` 的 `html` 字段）。
 *
 * @param options.parts 段落部件（文本 + 保留原文的行内元素）
 * @param options.container 段落的公共祖先容器（HTML 取它的内部结构）
 * @param options.delimiters 服务的 `placeholderDelimiters`
 */
export function buildRichHtml(options: {
  parts: ParagraphPart[]
  container: Element
  delimiters: string[]
}): RichHtml {
  const { parts, container, delimiters } = options
  const variables: RichVariable[] = []

  // 原版 `Ore`：只有一个节点（或不是富文本）→ 不走 HTML 形态
  if (!delimiters.length || parts.length <= 1) return { html: '', variables, tags: [] }
  // 容器是 body/html 时，HTML 会变成整页 —— 不可用，退回文本形态
  const tag = container.tagName?.toUpperCase()
  if (tag === 'BODY' || tag === 'HTML') return { html: '', variables, tags: [] }

  // 收集原容器里的文本节点与元素（文档顺序）——
  // 克隆体结构一致，靠下标对应即可定位「本段的节点」在克隆里的位置。
  const doc = container.ownerDocument ?? document
  const originalTexts: Text[] = []
  const showText = 4 // NodeFilter.SHOW_TEXT
  const originalWalker = doc.createTreeWalker(container, showText)
  let node = originalWalker.nextNode() as Text | null
  while (node) {
    originalTexts.push(node)
    node = originalWalker.nextNode() as Text | null
  }
  const originalElements: Element[] = [container, ...Array.from(container.querySelectorAll('*'))]

  const ownTextIndexes = new Set<number>()
  const ownElementIndexes = new Set<number>()
  for (const part of parts) {
    if (part.type === 'text') {
      const index = originalTexts.indexOf(part.node)
      if (index >= 0) ownTextIndexes.add(index)
    } else {
      const index = originalElements.indexOf(part.element)
      if (index >= 0) ownElementIndexes.add(index)
    }
  }

  const clone = container.cloneNode(true) as Element
  // 克隆体的元素列表**先固定下来**（后面有删除操作，下标会漂移）
  const cloneElements: Element[] = [clone, ...Array.from(clone.querySelectorAll('*'))]
  // 克隆体的文本节点也**先固定**（token 占位是后加的，不能被当成「不属于本段」删掉）
  const cloneTexts: Text[] = []
  const cloneWalker = doc.createTreeWalker(clone, showText)
  let cloneNode = cloneWalker.nextNode() as Text | null
  while (cloneNode) {
    cloneTexts.push(cloneNode)
    cloneNode = cloneWalker.nextNode() as Text | null
  }

  // 「保留原文」的元素 → 整块换成 token（原版 `Bre`）
  // （必须在删空元素**之前**做：变量元素的内容会被删掉，否则它会被当成空元素删掉）
  const elementIndexes = [...ownElementIndexes].sort((a, b) => a - b)
  for (const index of elementIndexes) {
    const target = cloneElements[index]
    const source = originalElements[index]
    if (!target || !source) continue
    const id = variables.length
    variables.push({ id, html: source.outerHTML })
    const holder = doc.createElement('span')
    holder.innerHTML = formatPlaceholder(delimiters, id)
    target.replaceWith(holder)
  }

  // 删掉不属于本段的文本节点（保留标签结构）
  cloneTexts.forEach((text, index) => {
    if (!ownTextIndexes.has(index)) text.remove()
  })

  // 删掉**空元素**（原版的 HTML 由「节点序列」拼成，空元素自然消失）
  for (const element of Array.from(clone.querySelectorAll('*'))) {
    if (element.children.length === 0 && (element.textContent ?? '').trim() === '') {
      element.remove()
    }
  }

  // **剥掉标签属性 + 补 id**（原版 `Fre()` / `Ure()`，mK_2.js:18663/18683）：
  // 原版把 `<a rel=… href=… title=…>` 发成 `<a id=2>`，
  // 译后按 id 把属性还原（`Hre()`）。
  // 例外：内容以文本开头的标签**保持原样**（原版 `tFe()` 的判定）。
  const tags: { tag: string; attributes: string }[] = []
  const cloneTagList = Array.from(clone.querySelectorAll('*'))
  for (const element of cloneTagList) {
    const first = element.firstChild
    if (first && first.nodeType === 3) continue
    const attributes = Array.from(element.attributes)
      .map((attribute) => `${attribute.name}="${attribute.value}"`)
      .join(' ')
    tags.push({ tag: element.tagName.toLowerCase(), attributes })
    for (const attribute of Array.from(element.attributes)) {
      element.removeAttribute(attribute.name)
    }
    element.setAttribute('id', String(tags.length - 1))
  }

  return { html: clone.innerHTML, variables, tags }
}

/**
 * 译后把标签属性还原（原版 `Hre()`，mK_2.js:18809）。
 *
 * 原版把 `<tag id=N>` 换回 `<tag 原来的属性>`。
 */
export function restoreRichTags(
  html: string,
  tags: { tag: string; attributes: string }[],
): string {
  if (!tags.length) return html
  return html.replace(
    /<\s*([a-zA-Z0-9-]+)\s+id=["']?(\d+)["']?\s*>/g,
    (match, tag: string, id: string) => {
      const record = tags[Number(id)]
      if (!record) return match
      return record.attributes ? `<${record.tag} ${record.attributes}>` : `<${record.tag}>`
    },
  )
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
