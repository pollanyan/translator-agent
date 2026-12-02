/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * **长段落自动换行**（原版 `Ice()` + `Of()`）。
 *
 * 原版证据：`recovery-v1.34.4-unpack/wakaru-unpack/content_main-entry-auto/`
 *
 * - 触发点（`F(j)` 的 TEXT_NODE 分支，`entry.js:17386-17403`）：
 *   ```js
 *   let z = j.textContent?.trim();
 *   if (!z) { ...空白判定... }
 *   let G = j.parentNode;
 *   if (G.getBoundingClientRect) {
 *       let { width, height } = BC(G);
 *       if (yce(width, height, j.textContent || "")) return NodeFilter.FILTER_REJECT;
 *   }
 *   if (lineBreakMaxTextCount > 0 && !filterRule.advanceTransformPreTagNewLine && z.length >= lineBreakMaxTextCount) {
 *       Ice(j, lineBreakMaxTextCount, filterRule.customAbbreviations);
 *   }
 *   return NodeFilter.FILTER_ACCEPT;
 *   ```
 *   ⇒ **只在 `lineBreakMaxTextCount > 0` 且文本长度 ≥ 阈值时**才切；
 *   阈值来自设置页开关（原版开 = 280 / 关 = 0）。
 *
 * - `Ice(e, maxLength, customAbbreviations)` `entry.js:17097-17125`：
 *   ```js
 *   let r = e.textContent || "";
 *   let i = Of(r, { customAbbreviations, maxLength, strictMode: true });
 *   if (!i) return;
 *   let e_parentNode = e.parentNode;
 *   e.textContent = i[0];              // 原节点保留第 1 段
 *   let e_nextSibling = e.nextSibling;
 *   e.immersive = true;
 *   let s = zGe(e) || e.parentElement;  // 最近的非行内祖先
 *   if (i.length > 1 && s) Mce(s, "before");
 *   for (let l = 1; l < i.length; l++) {
 *       let u = document.createElement("br");
 *       u.immersive = true;
 *       u.setAttribute(DATA_LONG_BREAK_BR, "1");
 *       e_parentNode?.insertBefore(u, e_nextSibling);
 *       let c = document.createTextNode(i[l]);
 *       c.immersive = true;
 *       e_parentNode?.insertBefore(c, e_nextSibling);
 *   }
 *   if (i.length > 1 && s) Mce(s, "after");
 *   ```
 *
 * - `Of(e, t)` `jV.js:694-711`（切分主链）：
 *   ```js
 *   let n = e.replace(/\s+$/, "");
 *   if (!n || !t.maxLength) return [];
 *   let r = aG(n, t.languageCode);       // 标点集（按语言判定）
 *   let i = bMe(n, r);                    // 候选切点
 *   let o = SMe(t.customAbbreviations);    // 缩写表
 *   let a = CMe(i, n, o);                 // 丢掉落在缩写里的切点
 *   let s = AMe(a);                       // 排序
 *   return MMe(n, s, t.maxLength, t);     // 按阈值切块
 *   ```
 *
 * ⚠️ `MMe()` 的非 strict 分支在原版**不可达**（`Of()` 只有 `Ice()` 一个调用点，
 * 且固定 `strictMode: true`）⇒ 本实现只保留 strict 分支。
 */

import { DATA_LONG_BREAK_BR, DATA_LONG_BREAK_HR } from '../shared/constants.ts'
import { markOwnNode } from './own-nodes.ts'

/**
 * 原版 `fMe`（`content_main-entry-auto/nx.js:15-21`）：内置缩写正则表。
 *
 * ⚠️ 这些是**缩写形态**（不是通用词表），用于避免在 `Mr.` / `e.g.` 等处切开。
 */
const BUILTIN_ABBREVIATIONS: readonly string[] = [
  '(Fig|Tab|No)\\.\\d+',
  '\\d+(\\.\\d+)?\\s*(wt\\.?%|%|percent)',
  '(Mr|Mrs|Ms|Dr|Prof|Sr|Jr|Inc|Ltd|Co|St|U\\.S|U\\.K)\\s*\\.',
  '(i\\.e|e\\.g|etc|et al|vs|P\\.S|N\\.B|a\\.m|p\\.m)\\s*\\.',
  '(kg|g|mg|ml|l|cm|mm|m|km|Hz|MHz|GHz|V|A|W|J|N|Pa|K|°C|°F)\\s*\\.',
]

/** 原版 `F7()`（`jV.js:713-718`）：切点后要跳过的收尾符号。 */
const TRAILING_CLOSERS = /[.?!。？！…"'’”»›)\]}）］｝】〕〉》」』]/u

/** 原版 `wMe()`（`jV.js:920-937`）：内置缩写（`etc.` / `Mr.`）。 */
const HARD_CODED_ABBREVIATIONS: readonly string[] = ['etc.', 'Mr.']

/** 原版 `hMe()` 的三类标点集。 */
type Primary = 'chinese' | 'english' | 'mixed'

interface PunctuationSet {
  primary: Primary
  punctuation: string[]
}

interface Candidate {
  /** 切点位置 = 标点**之后**的下标。 */
  position: number
  /** 3 = 句末；2 = 分号；1 = 逗号。 */
  priority: number
  punctuation: string
}

export interface LongBreakOptions {
  /** 切分阈值（原版 `lineBreakMaxTextCount`）。 */
  maxLength: number
  /** 用户自定义缩写（原版 `generalRule.customAbbreviations`，出厂无 ⇒ 只有内置表）。 */
  customAbbreviations?: readonly string[]
  /** 页面语言码（原版 `Of()` 的 `languageCode`；`Ice()` 不传 ⇒ 按文本自动判定）。 */
  languageCode?: string
}

/** 原版 `hMe()`（`jV.js:725-764`）：按语言码取标点集。 */
function punctuationByLanguage(languageCode: string): PunctuationSet {
  if (languageCode.startsWith('zh') || languageCode === 'yue' || languageCode === 'wyw') {
    return { primary: 'chinese', punctuation: ['。', '？', '！', '，', '；'] }
  }
  if (languageCode === 'en') {
    return { primary: 'english', punctuation: ['.', '?', '!', ',', ';'] }
  }
  return {
    primary: 'mixed',
    punctuation: ['。', '？', '！', '，', '；', '.', '?', '!', ',', ';'],
  }
}

/** 原版 `yMe()`（`jV.js:766-810`）：按文本字符占比判定标点集。 */
function punctuationByText(text: string): PunctuationSet {
  const chinese = (text.match(/[一-鿿]/g) ?? []).length
  const latin = (text.match(/[a-zA-Z]/g) ?? []).length
  if (chinese / text.length > 0.3) {
    return { primary: 'chinese', punctuation: ['。', '？', '！', '，', '；'] }
  }
  if (latin / text.length > 0.5) {
    return { primary: 'english', punctuation: ['.', '?', '!', ',', ';'] }
  }
  return {
    primary: 'mixed',
    punctuation: ['。', '？', '！', '，', '；', '.', '?', '!', ',', ';'],
  }
}

/** 原版 `aG()`（`jV.js:719-724`）。 */
function detectPunctuation(text: string, languageCode?: string): PunctuationSet {
  return languageCode ? punctuationByLanguage(languageCode) : punctuationByText(text)
}

/** 原版 `vMe()`（`jV.js:850-858`）：中文标点优先级。 */
function chinesePriority(char: string): number {
  if (/[。？！]/.test(char)) return 3
  if (/[；]/.test(char)) return 2
  return 1
}

/** 原版 `xMe()`（`jV.js:860-868`）：西文标点优先级。 */
function englishPriority(char: string): number {
  if (/[.?!]/.test(char)) return 3
  if (/[;]/.test(char)) return 2
  return 1
}

/** 原版 `TMe()`（`jV.js:845-848`）：小数点判定（前后都是数字）。 */
function isDecimalPoint(text: string, index: number): boolean {
  const before = text[index - 1]
  const after = text[index + 1]
  return /\d/.test(before ?? '') && /\d/.test(after ?? '')
}

/** 原版 `bMe()`（`jV.js:812-843`）：收集候选切点。 */
function collectCandidates(text: string, set: PunctuationSet): Candidate[] {
  const candidates: Candidate[] = []
  if (set.primary === 'chinese' || set.primary === 'mixed') {
    for (let i = 0; i < text.length; i++) {
      const char = text[i]
      if (/[。？！，；]/.test(char)) {
        candidates.push({ position: i + 1, priority: chinesePriority(char), punctuation: char })
      }
    }
  }
  if (set.primary === 'english' || set.primary === 'mixed') {
    for (let i = 0; i < text.length; i++) {
      const char = text[i]
      if (/[.?!,;]/.test(char)) {
        if (char === '.' && isDecimalPoint(text, i)) continue
        candidates.push({ position: i + 1, priority: englishPriority(char), punctuation: char })
      }
    }
  }
  return candidates
}

/** 原版 `SMe()`（`jV.js:870-884`）：内置缩写 + 用户自定义（`|` 分隔）。 */
function buildAbbreviations(customAbbreviations?: readonly string[]): string[] {
  const table = [...BUILTIN_ABBREVIATIONS]
  if (customAbbreviations) {
    for (const entry of customAbbreviations) {
      for (const item of entry.split('|').map((s) => s.trim())) {
        if (!table.includes(item)) table.push(item)
      }
    }
  }
  return table
}

/** 原版 `wMe()`（`jV.js:920-937`）：窗口里是否出现缩写。 */
function hasAbbreviation(window: string, abbreviations: readonly string[]): boolean {
  if (
    HARD_CODED_ABBREVIATIONS.some((abbr) =>
      new RegExp(`\\b${abbr.replace('.', '\\.')}$`, 'i').test(window),
    )
  ) {
    return true
  }
  return abbreviations.some((abbr) => {
    try {
      if (abbr.includes('%')) return new RegExp(abbr, 'i').test(window)
      if (abbr.includes('i\\.e|e\\.g|etc|et al|vs|P\\.S|N\\.B|a\\.m|p\\.m')) {
        return new RegExp(abbr, 'i').test(window)
      }
      return new RegExp(`^.*${abbr}$`, 'i').test(window)
    } catch {
      return false
    }
  })
}

/** 原版 `CMe()`（`jV.js:885-912`）：丢掉落在缩写窗口里的切点。 */
function filterAbbreviationCandidates(
  candidates: readonly Candidate[],
  text: string,
  abbreviations: readonly string[],
): Candidate[] {
  return candidates.filter((candidate) => {
    const from = Math.max(0, candidate.position - 15)
    const to = Math.min(text.length, candidate.position + 5)
    return !hasAbbreviation(text.slice(from, to), abbreviations)
  })
}

/** 原版 `AMe()`（`jV.js:914-920`）：按位置升序、同位置按优先级降序。 */
function sortCandidates(candidates: Candidate[]): Candidate[] {
  return candidates.sort((a, b) => {
    if (a.position !== b.position) return a.position - b.position
    return b.priority - a.priority
  })
}

/** 原版 `F7()`（`jV.js:713-718`）：切点后跳过收尾符号。 */
function skipTrailingClosers(text: string, index: number): number {
  let i = index
  while (i < text.length && TRAILING_CLOSERS.test(text[i])) i++
  return i
}

/**
 * 原版 `MMe()`（`jV.js:922-1046`）的 **strictMode** 分支。
 *
 * 规则：只按**句末标点**（priority 3）切；每块尽量接近 `maxLength`；
 * 找不到切点 ⇒ 剩余整块作为一块。
 */
function splitIntoChunks(
  text: string,
  candidates: readonly Candidate[],
  maxLength: number,
): string[] {
  const chunks: string[] = []
  let offset = 0
  while (offset < text.length) {
    let chosen: Candidate | null = null
    let within: Candidate | null = null
    let beyond: Candidate | null = null
    for (const candidate of candidates) {
      if (candidate.priority !== 3 || candidate.position <= offset) continue
      const distance = candidate.position - offset
      if (distance <= maxLength) {
        if (!within) {
          within = candidate
        } else if (
          Math.abs(distance - maxLength) < Math.abs(within.position - offset - maxLength)
        ) {
          within = candidate
        }
      } else if (!beyond) {
        beyond = candidate
      } else if (Math.abs(distance - maxLength) < Math.abs(beyond.position - offset - maxLength)) {
        beyond = candidate
      }
    }
    chosen = within ?? beyond
    if (!chosen) {
      const rest = text.slice(offset)
      if (rest) chunks.push(rest)
      break
    }
    const end = chosen.priority === 3 ? skipTrailingClosers(text, chosen.position) : chosen.position
    const chunk = text.slice(offset, end)
    if (chunk) chunks.push(chunk)
    offset = end
  }
  return chunks
}

/**
 * 原版 `Of()`（`jV.js:694-711`）：把长文本按句末标点切成多块。
 *
 * @returns 切分结果；长度 ≤1 表示不需要切分。
 */
export function splitLongText(text: string, options: LongBreakOptions): string[] {
  try {
    const trimmed = text.replace(/\s+$/, '')
    if (!trimmed || !options.maxLength) return []
    const punctuation = detectPunctuation(trimmed, options.languageCode)
    const candidates = collectCandidates(trimmed, punctuation)
    const abbreviations = buildAbbreviations(options.customAbbreviations)
    const filtered = filterAbbreviationCandidates(candidates, trimmed, abbreviations)
    const sorted = sortCandidates(filtered)
    return splitIntoChunks(trimmed, sorted, options.maxLength)
  } catch {
    // 原版 `Of()` 的 catch：出错时返回原文（不切分）
    return [text]
  }
}

/** 原版 `HGe()`（`entry.js:17182-17184`）：行内 display 判定。 */
function isInlineDisplay(display: string): boolean {
  return (
    display === 'inline' ||
    display === 'inline-block' ||
    display === 'inline-flex' ||
    display === 'inline-grid' ||
    display === 'contents'
  )
}

/** 原版 `zGe()`（`entry.js:17171-17180`）：向上找第一个**非行内**祖先。 */
function findBlockAncestor(node: Node): Element | null {
  let current = node.parentElement
  while (current) {
    let display = ''
    try {
      display = getComputedStyle(current).display || ''
    } catch {
      display = ''
    }
    if (!isInlineDisplay(display)) return current
    current = current.parentElement
  }
  return null
}

/** 原版 `Ece()`（`entry.js:17151-17163`）：沿方向找第一个有内容的兄弟。 */
function contentSibling(node: Node | null, direction: -1 | 1): Node | null {
  let current = node
  while (current) {
    if (current.nodeType === 3) {
      if ((current.textContent ?? '').trim()) return current
    } else if (current.nodeType === 1) {
      return current
    }
    current = direction === -1 ? current.previousSibling : current.nextSibling
  }
  return null
}

/** 原版 `jGe()`（`entry.js:17165-17169`）：是不是长换行分割线。 */
function isLongBreakDivider(node: Node | null): boolean {
  return !!node && node.nodeType === 1 && (node as Element).getAttribute(DATA_LONG_BREAK_HR) === '1'
}

/** 原版 `Mce()`（`entry.js:17128-17149`）：在块级容器前/后插 `<hr>` 分割线。 */
function insertDivider(block: Element, side: 'before' | 'after'): void {
  const parent = block.parentNode
  if (!parent) return
  const neighbor =
    side === 'before'
      ? contentSibling(block.previousSibling, -1)
      : contentSibling(block.nextSibling, 1)
  if (isLongBreakDivider(neighbor)) return
  const divider = document.createElement('hr')
  divider.setAttribute(DATA_LONG_BREAK_HR, '1')
  markOwnNode(divider)
  if (side === 'before') {
    parent.insertBefore(divider, block)
  } else {
    const next = block.nextSibling
    if (next) parent.insertBefore(divider, next)
    else parent.appendChild(divider)
  }
}

/**
 * 原版 `Ice()`（`entry.js:17097-17125`）：把长文本节点就地切成多段，
 * 段间插 `<br>`，并在块级容器前后插 `<hr>` 分割线。
 *
 * @returns 切分后的文本节点列表（第 1 个就是原节点）。
 */
export function applyLongBreak(
  textNode: Text,
  maxLength: number,
  customAbbreviations?: readonly string[],
): Text[] {
  const original = textNode.nodeValue ?? ''
  const segments = splitLongText(original, { maxLength, customAbbreviations })
  if (segments.length === 0) return []
  const parent = textNode.parentNode
  if (!parent) return []
  textNode.nodeValue = segments[0]
  markOwnNode(textNode)
  if (segments.length === 1) return [textNode]

  const nextSibling = textNode.nextSibling
  const block = findBlockAncestor(textNode) ?? textNode.parentElement
  if (block) insertDivider(block, 'before')

  const created: Text[] = [textNode]
  for (let i = 1; i < segments.length; i++) {
    const br = document.createElement('br')
    br.setAttribute(DATA_LONG_BREAK_BR, '1')
    markOwnNode(br)
    parent.insertBefore(br, nextSibling)
    const node = document.createTextNode(segments[i])
    markOwnNode(node)
    parent.insertBefore(node, nextSibling)
    created.push(node)
  }

  if (block) insertDivider(block, 'after')
  return created
}
