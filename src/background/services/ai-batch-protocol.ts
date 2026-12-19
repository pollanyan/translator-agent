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
 * - 原版 `[[terms]]` 之后的术语区对应「文章术语智能提取」子系统（F-159 已按
 *   用户裁决禁用相关开关，出厂关闭 ArticleTerminology）⇒
 *   本项目**不启用术语协议，恒在 `[[terms]]` 处截断**，避免把术语区混进最后一段译文。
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

  // 2. `[[terms]]`：文章术语子系统按 F-159 已裁决禁用 ⇒ 在此截断。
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
