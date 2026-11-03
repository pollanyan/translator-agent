/**
 * DOM 扫描与段落切分。
 *
 * 证据：recovery/wakaru-unpack/content_main/entry.js:18094
 *       —— inline / block 的三条件判定
 *       recovery/wakaru-unpack/content_main/mK_2.js（段落扫描与公共祖先计算）
 * 参见 docs/DESIGN.md §12.3、§12.4。
 */

import { countLines, countWords, NO_TRANSLATE_REGEXPS } from '../shared/text.ts'
import { safeTest } from '../shared/safe-regex.ts'
import { AGENT_MARK_ATTR, TRANSLATION_ONLY_ATTR } from '../shared/constants.ts'

/**
 * 行内 display 取值名单（原版 `YNe`）。
 *
 * 证据：recovery/wakaru-unpack/content_main/st.js:68-83
 * ```js
 * YNe = [
 *   "inline", "inline-block", "inline-flex", "inline-grid", "inline-table",
 *   "contents", "ruby", "ruby-base", "ruby-base-container",
 *   "ruby-text", "ruby-text-container", "math", "inline-math"
 * ];
 * ```
 * **不在名单里 → 块级**；`display: none` → 不是块级。
 */
const INLINE_DISPLAY_VALUES: ReadonlySet<string> = new Set([
  'inline',
  'inline-block',
  'inline-flex',
  'inline-grid',
  'inline-table',
  'contents',
  'ruby',
  'ruby-base',
  'ruby-base-container',
  'ruby-text',
  'ruby-text-container',
  'math',
  'inline-math',
])

/** 块级判定用的选择器集合（对应原版 `filterRule` 的四个字段）。 */
export interface BlockJudgeSelectors {
  /**
   * 兜底用的「块级」选择器（原版 `blockSelectors`）。
   *
   * 证据：entry.js:19123-19126
   * ```js
   * blockSelectors: rule.allBlockTags.map((l) => l.toLowerCase()).concat(rule.extraBlockSelectors),
   * ```
   * **只在拿不到计算样式时用**。
   */
  blockSelectors: string[]
  /** 强制块级的选择器（原版 `extraBlockSelectors`）。 */
  extraBlockSelectors: string[]
  /** 强制行内的选择器（原版 `extraInlineSelectors` + `additionalInlineSelectors`）。 */
  extraInlineSelectors: string[]
  /** 命中即**不是**块级的选择器（原版 `atomicBlockSelectors`）。 */
  atomicBlockSelectors: string[]
}

/** 元素是否命中任一选择器（原版 `_s()`）。无效选择器忽略（原版同样容忍）。 */
function matchesAny(element: Element, selectors: readonly string[]): boolean {
  for (const selector of selectors) {
    try {
      if (element.matches(selector)) return true
    } catch {
      // 无效选择器 → 跳过
    }
  }
  return false
}

/**
 * 判定元素是不是块级（原版 `al()`）。
 *
 * 证据：recovery/wakaru-unpack/content_main/mK_2.js:10728-10762
 * ```js
 * export function al(e, { blockSelectors, extraBlockSelectors, extraInlineSelectors, atomicBlockSelectors }, n) {
 *   if (_s(e, extraInlineSelectors)) return false;
 *   if (_s(e, extraBlockSelectors) || ["br", "input"].includes(e.nodeName.toLowerCase())) return true;
 *   let u = e.parentNode?.immersiveTranslateComputedStyle;
 *   if (u && u.display === "inline-flex") return false;
 *   if (!n) n = Kd(e);                 // ← 计算样式
 *   let c = g();
 *   if (c) c = !_s(e, atomicBlockSelectors);
 *   return c;
 *   function g() {
 *     if (n?.display) {
 *       if (n.display === "none") return false;
 *       return !YNe.includes(n.display);
 *     }
 *     return _s(e, blockSelectors);    // ← 拿不到样式才用标签白名单
 *   }
 * }
 * ```
 *
 * ⚠️ **主路径是计算样式，标签白名单只是兜底** —— 页面把某个标签
 * 改成 `display: inline` / `inline-block` 时，原版会把它当行内，
 * 我们此前按标签名一律当块级 → **段落切分粒度不同**（ALIGNMENT D-022）。
 */
export function createBlockJudge(selectors: BlockJudgeSelectors): (element: Element) => boolean {
  // 计算样式缓存（原版 `Kd()` 用 `ree` WeakMap + 版本号缓存）
  const displayCache = new WeakMap<Element, string | null>()

  const computedDisplay = (element: Element): string | null => {
    const cached = displayCache.get(element)
    if (cached !== undefined) return cached
    const view = element.ownerDocument?.defaultView
    let display: string | null = null
    if (view) {
      try {
        display = view.getComputedStyle(element).display || null
      } catch {
        display = null
      }
    }
    displayCache.set(element, display)
    return display
  }

  return (element: Element): boolean => {
    if (matchesAny(element, selectors.extraInlineSelectors)) return false
    const tag = element.nodeName.toLowerCase()
    if (matchesAny(element, selectors.extraBlockSelectors) || tag === 'br' || tag === 'input') {
      return true
    }
    // 父级是 inline-flex → 自己不是块级（原版同上）
    const parent = element.parentElement
    if (parent && computedDisplay(parent) === 'inline-flex') return false

    const display = computedDisplay(element)
    let isBlock: boolean
    if (display) {
      if (display === 'none') return false
      isBlock = !INLINE_DISPLAY_VALUES.has(display)
    } else {
      // 拿不到计算样式 → 退回标签白名单（原版 `g()` 的兜底分支）
      isBlock = matchesAny(element, selectors.blockSelectors)
    }
    if (isBlock && matchesAny(element, selectors.atomicBlockSelectors)) return false
    return isBlock
  }
}

/** 段落判定所需的阈值（对应原版 `generalRule`）。 */
export interface ParagraphThresholds {
  /** 块级最小词数。原版 `blockMinWordCount` = 4。 */
  blockMinWordCount: number
  /** 块级最小字符数。原版 `blockMinTextCount` = 24。 */
  blockMinTextCount: number
  /** 段落最小字符数。原版 `paragraphMinTextCount` = 2。 */
  paragraphMinTextCount: number
  /** 段落最小词数。原版 `paragraphMinWordCount` = 1。 */
  paragraphMinWordCount: number
}

/**
 * 段落里的一个「部件」。
 *
 * - `text`：普通文本节点（要翻译）；
 * - `element`：**保留原文**的行内元素（CODE / IMG / SUP / math…）——
 *   原版把它们变成占位符变量随文本发给引擎，译文回来后原地还原
 *   （证据：entry.js:19126 的 `stayOriginalSelectors` 合成、
 *   `t1()` 17890 的变量化）。
 */
export type ParagraphPart =
  | { type: 'text'; node: Text }
  | { type: 'element'; element: Element }

/** 扫描出的一个段落。 */
export interface Paragraph {
  /** 段落 id（从 0 开始）。 */
  id: number
  /** 源文本。 */
  text: string
  /**
   * **渲染形态**：行内 or 块级。
   *
   * 由**原文长度**决定（原版 `YC()`，DESIGN §12.3）—— 与 `kind` 是两回事。
   */
  inline: boolean
  /**
   * **段落类型**：源节点本身的形态（行内元素 / 块级元素）。
   *
   * 由标签决定（原版 `inlineTags` / `allBlockTags`）：它决定哪些文本节点
   * 聚成同一个段落，不决定译文怎么渲染。
   */
  kind: 'inline' | 'block'
  /** 源文本节点列表。 */
  nodes: Text[]
  /** 段落部件（文本 + 保留原文的行内元素），按文档顺序。 */
  parts: ParagraphPart[]
  /** 公共祖先容器（译文落点）。 */
  container: Element
}

/**
 * 判断一段文本是行内还是块级。
 *
 * 证据：chunk_kce.js:117-125
 * ```js
 * let length = e.text.split(" ").length;      // 词数
 * let length_1 = e.text.split("\n").length;    // 行数
 * if (length <= rule.blockMinWordCount
 *     && e_text.length <= rule.blockMinTextCount
 *     && length_1 < 2) {
 *   inline = true;
 * }
 * if (e.display?.includes("flex")) inline = true;
 * ```
 *
 * 即：三条件**同时成立** → 行内；否则块级。
 * flex 布局强制行内。
 */
export function isInlineText(
  text: string,
  thresholds: ParagraphThresholds,
  displayStyle?: string,
): boolean {
  const wordCount = countWords(text)
  const lineCount = countLines(text)
  if (
    wordCount <= thresholds.blockMinWordCount &&
    text.length <= thresholds.blockMinTextCount &&
    lineCount < 2
  ) {
    return true
  }
  if (displayStyle && displayStyle.includes('flex')) {
    return true
  }
  return false
}

/**
 * 判断一段文本是否达到段落门槛。
 *
 * 原版 `minTextCount: n.force ? 3 : e.rule.paragraphMinTextCount`
 * （chunk_YZe_2.js:70、chunk_zce.js:130）——强制翻译时门槛提高到 3。
 */
export function meetsParagraphThreshold(
  text: string,
  thresholds: Pick<
    ParagraphThresholds,
    'paragraphMinTextCount' | 'paragraphMinWordCount'
  >,
  force = false,
): boolean {
  const minTextCount = force ? 3 : thresholds.paragraphMinTextCount
  const minWordCount = thresholds.paragraphMinWordCount
  const trimmed = text.trim()
  if (!trimmed) return false
  // 原版 `F0`（mK_2.js:11568）：
  // ```js
  // function F0(e, t, n) {          // e = 文本, t = minTextCount, n = minWordCount
  //   if (!e) return false;
  //   let r = e.trim();
  //   return !Nee(r) && r.length >= n || r.length >= t;
  // }
  // ```
  // `Nee` = 全部字符 ≤ 127（纯 ASCII）。
  //
  // 即：**ASCII 文本只看长度**（`minTextCount`），
  // **含非 ASCII 字符的文本**才用 `minWordCount` 当长度下限。
  //
  // ⚠️ 不能额外加「词数 ≥ minWordCount」的条件 ——
  // 维基规则的 `paragraphMinWordCount` = 2 会把
  // "Search" / "Donate" / "Contents" / "Appearance" 这类
  // **一个词的 UI 标签**全部误杀（原版照译，实采有 60+ 段）。
  const ascii = isAscii(trimmed)
  if (!ascii && trimmed.length >= minWordCount) return true
  return trimmed.length >= minTextCount
}

/**
 * 元素是否隐藏（`display: none` / `opacity: 0`）。
 *
 * 证据：recovery/wakaru-unpack/content_main/entry.js:16712
 * ```js
 * function CN(e) {
 *   return e.display === "none" || e.opacity === "0";
 * }
 * ```
 * 原版在 DOM 遍历的过滤器里用它整块跳过隐藏元素。
 */
export function isHiddenElement(element: Element): boolean {
  const view = element.ownerDocument?.defaultView
  if (!view) return false
  try {
    const style = view.getComputedStyle(element)
    return style.display === 'none' || style.opacity === '0'
  } catch {
    return false
  }
}

/**
 * 元素是否「又扁又窄」（宽或高 < 4px，且另一维 > 0）。
 *
 * 证据：recovery/wakaru-unpack/content_main/entry.js:16687
 * ```js
 * function pce(width, height) {
 *   return width > 0 && height < 4 || height > 0 && width < 4;
 * }
 * ```
 * 维基的 `.mw-jump-link`（"Jump to content"）就是 1×1 的绝对定位元素 ——
 * 原版不译它（`hce` / `yce`），我们照做。
 */
export function isThinElement(element: Element): boolean {
  const rect = element.getBoundingClientRect()
  return (
    (rect.width > 0 && rect.height < 4) || (rect.height > 0 && rect.width < 4)
  )
}

/** 是否纯标点（原版 `fce()`，entry.js:16690）。 */
function isPunctuationOnly(text: string): boolean {
  return /^[\p{P}]+$/u.test(text.trim())
}

/** 是否全是不换行空格（原版接受的两类空白之一，entry.js:17388）。 */
function isNbspOnly(text: string): boolean {
  return /^ +$/.test(text)
}

/** 该范围内是否是 pre 语境（`white-space: pre*`）—— 原版接受的两类空白之一。 */
function isPreScope(scope: Element): boolean {
  const view = scope.ownerDocument?.defaultView
  if (!view) return false
  try {
    const whiteSpace = view.getComputedStyle(scope).whiteSpace
    return whiteSpace.startsWith('pre') || whiteSpace === 'break-spaces'
  } catch {
    return false
  }
}

/** 是否全是 ASCII（字符码 ≤ 127）。原版 `Nee()`（mK_2.js:11589）。 */
function isAscii(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    if (text.charCodeAt(i) > 127) return false
  }
  return true
}

/** 扫描选项。 */
/**
 * 这个元素是不是**我们自己的译文**（或「仅译文模式」标记过的容器）？
 *
 * - `data-imt-agent="1"`：我们插入的译文元素（见 constants.ts 的 AGENT_MARK_ATTR）；
 * - `data-imt-translation-only="1"`：仅译文模式下被 in-place 改写过的容器。
 *
 * 动态重扫时要跳过它们，否则会把译文当原文再翻一遍。
 */
function isOwnTranslation(element: Element): boolean {
  return (
    element.hasAttribute(AGENT_MARK_ATTR) || element.hasAttribute(TRANSLATION_ONLY_ATTR)
  )
}

export interface ScanOptions extends ParagraphThresholds {
  /** 要扫描的根节点。 */
  root: Element
  /**
   * 段落 id 的起点（默认 0）。
   *
   * **动态重扫**时用：再扫一遍会从 0 重新编号，
   * 与首轮扫描的 id 撞车 → `state.translated` 这个「已翻译 id 集合」就乱了
   * ⇒ 动态那一轮的 id 从一个足够大的偏移开始。
   */
  idOffset?: number
  /**
   * 是否跳过**我们自己的译文元素**与「仅译文模式」标记过的容器。
   *
   * 动态重扫时必须开：否则会把**自己刚插入的译文**当成原文再扫一遍
   * → 重复翻译。
   * （原版用节点上的 `immersive` 标记做同样的事，
   * 证据：recovery/wakaru-unpack/content_main/entry.js:538712 的 `$n.isMarked()`。）
   */
  skipOwnTranslations?: boolean
  /**
   * 正文白名单（原版 `rule.selectors`）。
   *
   * 证据：recovery/wakaru-unpack/content_main/entry.js:17197、16744
   *   规则里有 selectors 时，**只有命中它们（或其后代）的元素才翻译**；
   *   命中方式 `Zh()`：元素本身匹配 `s`，或其后代匹配 `s *`。
   *   同时白名单**优先于排除项**（`A9()`：命中排除但命中白名单 → 不排除）。
   */
  selectors?: string[]
  /** 排除选择器（命中的子树跳过）。 */
  excludeSelectors?: string[]
  /** 保留原文选择器（命中的子树不翻译）。 */
  stayOriginalSelectors?: string[]
  /** 强制行内的选择器（原版 `extraInlineSelectors`）。 */
  extraInlineSelectors?: string[]
  /** 强制块级的选择器（原版 `extraBlockSelectors`）。 */
  extraBlockSelectors?: string[]
  /**
   * 追加的强制行内选择器（原版 `additionalInlineSelectors`）。
   *
   * 证据：entry.js:19125
   * ```js
   * extraInlineSelectors: rule.extraInlineSelectors.concat(rule.additionalInlineSelectors),
   * ```
   */
  additionalInlineSelectors?: string[]
  /**
   * 命中即**不是**块级的选择器（原版 `atomicBlockSelectors`）。
   *
   * 证据：mK_2.js:10752-10754 —— `atomicBlockSelectors` 命中时块级判定被推翻。
   */
  atomicBlockSelectors?: string[]
  /** 额外排除的标签名（大写）。 */
  excludeTags?: string[]
  /** 保留原文的标签名（大写）。 */
  stayOriginalTags?: string[]
  /** 行内标签名单（大写）。 */
  inlineTags?: string[]
  /** 块级标签名单（大写）。 */
  allBlockTags?: string[]
  /** 是否检测 flex 布局强制行内。 */
  detectFlex?: boolean
  /**
   * 「无需翻译」的正则（原版 `generalRule.noTranslateRegexp`）。
   *
   * 字符串形态的规则由 `safeTest` 编译（防 ReDoS）；RegExp 直接用。
   *
   * 证据：recovery/wakaru-unpack/content_main/entry.js:23181 ——
   * 段落级过滤用 `rule.noTranslateRegexp`（请求级过滤 `qn.js:271` 传的是空数组，
   * 所以过滤只发生在段落级）。命中者**不成段、不产生译文元素**。
   */
  noTranslateRegexp?: readonly (string | RegExp)[]
  /**
   * 首字下沉的字号阈值（原版 `generalRule.paragraphFirstLetterFontSize`，默认 35）。
   *
   * 证据：recovery/wakaru-unpack/content_main/entry.js:17305
   * 字号 ≥ 阈值的单字符块级元素不算独立块，该字母并入父元素段落。
   */
  paragraphFirstLetterFontSize?: number
}

/** 扫描结果。 */
export interface ScanResult {
  paragraphs: Paragraph[]
  /** 命中的排除选择器集合（供站点规则匹配用）。 */
  matchedSelectors: string[]
}

/**
 * 正文区域规则（原版 `generalRule.bodyRule`）。
 *
 * 证据：recovery/wakaru-unpack/content_main/entry.js:18863-18941（`jce()`）
 *       recovery/original-default-config.json → generalRule.bodyRule
 */
export interface BodyRule {
  /** 是否启用。 */
  enable?: boolean
  /** 站点规则指定的正文容器（原版 `bodySelector`）。 */
  bodySelector?: string
  /** 站点规则指定的文章容器（原版 `articleSelector`）。 */
  articleSelector?: string
  /** 判定「文章」时数的子标签（原版 `articleChildTags`）。 */
  articleChildTags?: string[]
  /** 「文章」至少要有多少个子节点（原版 `articleChildTagsNum`）。 */
  articleChildTagsNum?: number
  /** 「文章」的最小正文字符数（原版 `minTextLength`）。 */
  minTextLength?: number
  /** body 本身是否就是根（原版 `bodyIsRoot`）。 */
  bodyIsRoot?: boolean
}

/**
 * 正文区域发现。
 *
 * 原版 `jce()` 的顺序：
 *  1. 站点规则给了 `bodySelector` / `articleSelector` → 直接用；
 *  2. 否则用 Readability 解析出文章，再校验（`sqe()`：子节点数与正文字符数）。
 *
 * **本项目不引入 Readability**（SPEC §3.2 的排除项之外的自选简化，
 * 登记在 docs/ALIGNMENT-ORIGINAL.md）：第 2 步用等价的结构判据代替——
 * 直接子节点里有 ≥N 个 `<p>`、正文 ≥M 字符的元素，其父容器即正文区域。
 */
export function findTranslationRoot(doc: Document, bodyRule: BodyRule | undefined): Element {
  if (bodyRule?.enable === false) return doc.body

  // 站点规则指定的正文容器
  for (const selector of [bodyRule?.bodySelector, bodyRule?.articleSelector]) {
    if (!selector) continue
    try {
      const element = doc.querySelector(selector)
      if (element) return element
    } catch {
      // 非法选择器不匹配
    }
  }

  // 通则：结构上像「文章」的元素，其父容器即正文区域
  const childTags = (bodyRule?.articleChildTags ?? ['P']).map((tag) => tag.toUpperCase())
  const minChildren = Number(bodyRule?.articleChildTagsNum ?? 4)
  const minLength = Number(bodyRule?.minTextLength ?? 800)
  let best: Element | null = null
  let bestScore = 0
  for (const element of doc.querySelectorAll('article, main, [role="main"], section, div')) {
    let children = 0
    for (const child of element.children) {
      if (childTags.includes(child.tagName)) children += 1
    }
    if (children < minChildren) continue
    const text = (element.textContent ?? '').replace(/\s+/g, ' ').trim()
    if (text.length < minLength) continue
    const score = children * 1000 + text.length
    if (score > bestScore) {
      bestScore = score
      best = element
    }
  }
  if (best) return best.parentElement ?? best
  return doc.body
}

/**
 * 扫描 DOM，找出可翻译的段落。
 *
 * 判定顺序（对齐原版 content 扫描管线）：
 * 1. 跳过被排除的子树（排除选择器 / 排除标签）
 * 2. 跳过保留原文的子树
 * 3. 收集连续的文本节点，聚合成段落
 * 4. 应用段落门槛
 * 5. 判定 inline / block
 */
export function scanParagraphs(options: ScanOptions): ScanResult {
  const {
    root,
    selectors = [],
    excludeSelectors = [],
    stayOriginalSelectors = [],
    extraInlineSelectors = [],
    extraBlockSelectors = [],
    additionalInlineSelectors = [],
    atomicBlockSelectors = [],
    excludeTags = [],
    stayOriginalTags = [],
    allBlockTags = [],
    paragraphFirstLetterFontSize = 0,
    noTranslateRegexp = NO_TRANSLATE_REGEXPS,
  } = options

  const paragraphs: Paragraph[] = []
  const matchedSelectors: string[] = []

  // 正文白名单（原版 `rule.selectors`）：有白名单时只扫命中范围
  //
  // 遍历起点只取**选择器本身**的匹配元素；原版的 `Zh()` 还会用 `s *`
  // 匹配后代，但那是「判断某节点是否在白名单内」用的（排除项优先级），
  // 若把它也当遍历起点，子树会被走两遍、同一段文本重复发送。
  const whiteList: string[] = selectors
  const whiteRoots: Element[] = whiteList.length
    ? [...new Set(whiteList.flatMap((selector) => collectMatched(root, [selector])))]
    : []
  /** 节点是否落在白名单范围内（原版 `Zh()`：命中 `s` 或 `s *`）。 */
  const inWhiteList = (element: Element): boolean =>
    whiteRoots.some((entry) => entry === element || entry.contains(element))
  const excludedRoots = collectMatched(root, excludeSelectors)
  const stayOriginalRoots = collectMatched(root, stayOriginalSelectors)
  const forcedInline = collectMatched(root, extraInlineSelectors)
  const forcedBlock = collectMatched(root, extraBlockSelectors)

  for (const [selector, elements] of matchedSelectorsMap(root, excludeSelectors)) {
    if (elements.length > 0) matchedSelectors.push(selector)
  }

  const excludeSet = new Set(excludedRoots)
  const stayOriginalSet = new Set(stayOriginalRoots)
  const inlineSet = new Set(forcedInline)
  const blockSet = new Set(forcedBlock)

  const excludeTagSet = new Set(excludeTags.map((t) => t.toUpperCase()))
  const stayOriginalTagSet = new Set(stayOriginalTags.map((t) => t.toUpperCase()))

  /**
   * 元素是否命中「保留原文」（原版 `M9()` 的第三种情况）。
   *
   * 原版的 `stayOriginalSelectors` = `stayOriginalTags`（当选择器用）
   * + 站点规则的 `stayOriginalSelectors` + `additionalStayOriginalSelectors`
   * （entry.js:19126）—— 这里对应 `stayOriginalTagSet` 与 `stayOriginalSet`。
   */
  const isStayOriginal = (element: Element): boolean =>
    stayOriginalSet.has(element) || stayOriginalTagSet.has(element.tagName)

  let paragraphId = options.idOffset ?? 0
  /** 每个容器最近的一个段落（聚合用）。 */
  const lastByScope = new Map<Element, Paragraph>()
  /** 每个容器待并入段落的「保留原文」行内元素（按文档顺序）。 */
  const pendingByScope = new Map<Element, ParagraphPart[]>()
  /**
   * 块级判定（原版 `al()`，mK_2.js:10728-10762）。
   *
   * 主路径 = **计算样式**（`display` 不在行内名单里 → 块级），
   * 标签白名单只在拿不到样式时兜底。
   */
  const isBlock = createBlockJudge({
    blockSelectors: [...allBlockTags.map((tag) => tag.toLowerCase()), ...extraBlockSelectors],
    extraBlockSelectors,
    extraInlineSelectors: [...extraInlineSelectors, ...additionalInlineSelectors],
    atomicBlockSelectors,
  })

  const walk = (node: Node): void => {
    if (node.nodeType === Node.TEXT_NODE) {
      const textNode = node as Text
      const text = textNode.nodeValue ?? ''

      const parent = textNode.parentElement
      if (!parent) return
      if (excludeSet.has(parent) && !inWhiteList(parent) && !isStayOriginal(parent)) return
      // ⚠️ **排除标签要让位「保留原文」**（原版 `M9()`，entry.js:522454）：
      // ```js
      // if (Sr(e, t.excludeSelectors || [])) {
      //   if (Sr(e, t.selectors || [])) return false;      // 白名单 → 不排除
      //   return !Sr(e, t.stayOriginalSelectors || []);    // 保留原文 → 不排除
      // }
      // ```
      // 原版把 `excludeTags` 也折进 `excludeSelectors`（entry.js:595565），
      // 所以 `<kbd>`（既在 excludeTags、又在 additionalStayOriginalSelectors）
      // 最终**不被排除**，而是当「保留原文」处理（占位符 → 译后还原）。
      if (excludeTagSet.has(parent.tagName) && !isStayOriginal(parent)) return
      // 又扁又窄的元素里的文本不译（原版 `yce()`，entry.js:16697）：
      // 纯标点除外（`fce()`）
      if (isThinElement(parent) && !isPunctuationOnly(text)) return

      // 纯空白的文本节点不贡献文字，但**属于该段**（原版的节点集合含它们），
      // 它们决定了公共祖先：单元格里 `<span><span>文字</span></span>` 后面
      // 的实体空格让整段落落在 `<td>` 而不是内层 `<span>`。
      //
      // 原版只接受「全是 &nbsp;」或 pre 语境里的空白
      // （证据：entry.js:17386-17392 —— 其余空白直接 FILTER_REJECT）。
      // 若把普通空白也算进段落，段落的公共祖先会被撑大
      // （实测：`<li><a>Donate</a></li>` 的落点会从 `<a>` 变成 `<li>`）。
      const trimmed = text.trim()
      const scope = findBlockScope(textNode, isBlock, paragraphFirstLetterFontSize)
      const last = lastByScope.get(scope)
      if (!trimmed) {
        if (last && (isNbspOnly(text) || isPreScope(scope))) {
          last.nodes.push(textNode)
          // 原版的**节点集合**含这些空白节点（entry.js:17386-17392）——
          // 它们既决定公共祖先，也决定 HTML 形态里 `<span>&nbsp;</span>` 是否存在
          // （抓包实测：维基信息框那一格就是 `<span>&nbsp;</span>`）。
          const pending = pendingByScope.get(scope)
          if (pending && pending.length) {
            last.parts.push(...pending)
            pending.length = 0
          }
          last.parts.push({ type: 'text', node: textNode })
        }
        return
      }
      // **段落门槛按整段判定**（原版 `$d()` 过滤的是整段文本，
      // 不是逐个文本节点）—— 实测：维基信息框里 "Jimmy Wales**、**Larry Sanger"
      // 的分隔符节点单独只有 1 个字符，逐节点判定会把它丢掉，
      // 导致发给引擎的 HTML 少分隔符、译文也就少分隔符。
      // 这里先聚段，段落门槛在遍历结束后统一判定（见下方）。

      // 同一范围内的文本聚成一段
      if (last) {
        // 先并入该范围里此前遇到的「保留原文」行内元素（文档顺序在前）
        const pending = pendingByScope.get(scope)
        if (pending && pending.length) {
          last.parts.push(...pending)
          pending.length = 0
        }
        last.text += text
        last.nodes.push(textNode)
        last.parts.push({ type: 'text', node: textNode })
      } else {
        const pending = pendingByScope.get(scope) ?? []
        pendingByScope.set(scope, pending)
        const paragraph: Paragraph = {
          id: paragraphId++,
          text,
          // 渲染形态按原文长度判定（原版 `YC()`）—— 段落聚合完成后会重算
          inline: false,
          kind: guessKind(scope, isBlock),
          nodes: [textNode],
          parts: [...pending, { type: 'text', node: textNode }],
          container: scope,
        }
        // ⚠️ 待并入的「保留原文」元素已经**拷进**段落 —— 必须清空 pending，
        // 否则后面再来文本节点时又会被并入一次（同一个元素出现两次），
        // 富文本形态就会多发一个 token（实测：P3 的 `pnpm run build` 段落
        // 发成 `{0} … {1} {2} …`，译文里多出一段原文）。
        pending.length = 0
        paragraphs.push(paragraph)
        lastByScope.set(scope, paragraph)
      }
      return
    }

    if (node.nodeType !== Node.ELEMENT_NODE) return
    const element = node as Element
    // 白名单优先于排除项（原版 `A9()`）
    //
    // **「保留原文」的元素也不排除**（原版 `M9()`，entry.js:16700）：
    // ```js
    // if (Sr(e, t.excludeSelectors || [])) {
    //   if (Sr(e, t.selectors || [])) return false;      // 命中白名单 → 不排除
    //   return !Sr(e, t.stayOriginalSelectors || []);    // 命中「保留原文」→ 不排除
    // }
    // ```
    // 实测（python 文档站）：`<code class="docutils literal notranslate">`
    // 同时命中排除项（`.notranslate`）与「保留原文」（`code`）→
    // 原版**不排除**，而是把它变成占位符（抓包：`the operators @0# , @1# …`）；
    // 我们此前直接排除 → 代码内容整段丢失 → 请求体不一致 + 段落节点数对不上。
    // **跳过我们自己的译文元素**（动态重扫时必需）：
    // 否则会把刚插入的译文当成原文再扫一遍 → 重复翻译。
    if (options.skipOwnTranslations && isOwnTranslation(element)) return
    if (excludeSet.has(element) && !inWhiteList(element) && !isStayOriginal(element)) return
    // 同上：**排除标签让位「保留原文」**（原版 `M9()` 的判定顺序）
    if (excludeTagSet.has(element.tagName) && !isStayOriginal(element)) return
    // 隐藏元素整块跳过（原版 `CN()`，entry.js:16712）：
    // `display: none` 或 `opacity: 0` 的元素不翻译
    // （维基的 `.mw-jump-link` 就是 `display: none` —— 原版不译它）
    if (isHiddenElement(element)) return
    // 又扁又窄且没有实质文字的元素整块跳过（原版 `hce()`，entry.js:16694）
    if (isThinElement(element) && (element.textContent ?? '').trim().length < 2) return

    // 保留原文的元素（原版 `stayOriginalSelectors` = stayOriginalTags + 用户选择器）：
    //  - **行内**元素 → 作为段落部件保留（发往引擎时变成占位符，译后原地还原）；
    //  - **块级**元素 → 整块跳过（原版同样不译）。
    if (stayOriginalSet.has(element) || stayOriginalTagSet.has(element.tagName)) {
      // 块级「保留原文」元素整块跳过，行内的作为段落部件保留
      // （原版同样按**块级判定**（`al()`）区分，不是按标签名）
      if (!isBlock(element)) {
        const scope = findBlockScope(element, isBlock, paragraphFirstLetterFontSize)
        // 该元素属于**当前范围内已开的段落**（原版：同一段落内的节点是一个整体，
        // 「保留原文」的元素只是其中一段）——
        // 否则会在这里把段落**切断**，导致段落数、落点与发给引擎的 HTML 都与原版不同。
        const current = lastByScope.get(scope)
        if (current) {
          current.parts.push({ type: 'element', element })
        } else {
          const pending = pendingByScope.get(scope) ?? []
          pending.push({ type: 'element', element })
          pendingByScope.set(scope, pending)
        }
      }
      return
    }

    for (const child of Array.from(node.childNodes)) {
      walk(child)
    }
  }

  if (whiteRoots.length) {
    for (const element of whiteRoots) walk(element)
  } else {
    walk(root)
  }

  // 走完后还挂着的「保留原文」元素并入对应段落（它们在文档顺序上排在最后）
  for (const [scope, pending] of pendingByScope) {
    if (!pending.length) continue
    const last = lastByScope.get(scope)
    if (last) last.parts.push(...pending)
    pending.length = 0
  }

  // 「无需翻译」的段落不成段（原版段落级过滤，entry.js:23181）：
  // 命中 `noTranslateRegexp` 的文本**不产生译文元素**。
  //
  // ⚠️ **段落门槛（`F0()`）不在这里判** —— 原版的门槛算的是 `t1()` 拼出来的、
  // **含占位符 token** 的文本（`$d()` mK_2.js:10919 → `F0(text.trim())`），
  // 扫描期还不知道服务的 `placeholderDelimiters`，判不了。
  // 门槛因此改在内容脚本里判（构造完富文本之后），见 `src/content/index.ts`。
  if (noTranslateRegexp.length) {
    const kept = paragraphs.filter(
      (paragraph) =>
        !noTranslateRegexp.some((re) =>
          typeof re === 'string'
            ? safeTest(re, paragraph.text.trim())
            : re.test(paragraph.text.trim()),
        ),
    )
    paragraphs.length = 0
    paragraphs.push(...kept)
  }

  // 译文落点 = 包含该段**全部文本节点的最深元素**（原版
  // `commonAncestorContainer`）：单元格里 `<span><span>` 包着的文字与
  // 实体空格同属一段 → 落在 `<td>`；caption 里只有一段 → 落在内层 `<span>`
  for (const paragraph of paragraphs) {
    paragraph.container = commonAncestor(paragraph.nodes)
    paragraph.inline = isInlineText(paragraph.text, options, displayOf(paragraph.container))
  }

  // 强制行内 / 块级覆盖（原版 extraInlineSelectors / extraBlockSelectors）：
  // 它们改的是**段落类型**，渲染形态仍按长度判定
  for (const paragraph of paragraphs) {
    if (inlineSet.has(paragraph.container) || [...inlineSet].some((el) => el.contains(paragraph.container))) {
      paragraph.kind = 'inline'
    }
    if (blockSet.has(paragraph.container) || [...blockSet].some((el) => el.contains(paragraph.container))) {
      paragraph.kind = 'block'
    }
  }

  return { paragraphs, matchedSelectors }
}

/** 取元素的 computed display（flex 布局强制行内）。 */
function displayOf(element: Element): string {
  const view = element.ownerDocument?.defaultView
  if (!view) return ''
  try {
    return view.getComputedStyle(element).display
  } catch {
    return ''
  }
}

/** 依据容器样式与标签判断行内性。 */
/**
 * 段落**类型**：源节点是行内元素还是块级元素。
 *
 * 证据：原版 `al()`（mK_2.js:10728-10762）—— 判据是**计算样式**，
 * 标签白名单只是兜底。它决定哪些文本节点聚成同一个段落。
 * **不是**译文的渲染形态（那个按原文长度判定，见 `isInlineText`）。
 */
function guessKind(container: Element, isBlock: (element: Element) => boolean): 'inline' | 'block' {
  return isBlock(container) ? 'block' : 'inline'
}

/**
 * 找公共祖先容器。
 *
 * 证据：DESIGN §12.4 —— 译文落在源段落的**公共祖先容器**内。
 * 链接内文本落在 `<a>` 内（继承链接颜色），单元格落在 `<td>` 内。
 */
export function findCommonAncestor(node: Node): Element {
  // 原版的公共祖先 = **包含该段全部文本节点的最深元素**。
  // 段落只有一个文本节点时，它就是该节点的父元素 —— 译文因此落在
  // `<a>` / `<b>` 这类行内元素**内**，继承链接颜色与字重（DESIGN §12.4）。
  const element = node.parentElement
  if (!element) return document.body
  if (element.tagName === 'BODY' || element.tagName === 'HTML') return document.body
  return element
}

/**
 * 最近的块级祖先：段落切分的边界（原版的块级边界）。
 *
 * 证据：原版 `m()`（entry.js:25476-25490）—— 向上找**第一个 `al()` 为真**的祖先，
 * 块级判定用计算样式（见 `createBlockJudge`）。
 */
function findBlockScope(
  node: Node,
  isBlock: (element: Element) => boolean,
  firstLetterFontSize = 0,
): Element {
  let element: Element | null = node.parentElement
  while (element) {
    const tag = element.tagName.toUpperCase()
    if (tag === 'BODY' || tag === 'HTML') return element
    if (isBlock(element)) {
      // 首字下沉：字号超阈值、且只有一个单字符文本节点的块级元素
      // **不算独立的块**（原版把它的 `isBlock` 判为 false），
      // 该字母并入父元素的段落。原版见 entry.js:17305 的判定：
      // ```js
      // if (Y && filterRule.paragraphFirstLetterFontSize > 0
      //     && G.childNodes.length == 1
      //     && G.childNodes[0].nodeType === Node.TEXT_NODE
      //     && G.innerText?.length == 1
      //     && G?.immersiveTranslateComputedStyle?.fontSize >= `${filterRule.paragraphFirstLetterFontSize}px`) {
      //     Y = false;
      // }
      // ```
      if (!isDropCapLetter(element, firstLetterFontSize)) return element
    }
    element = element.parentElement
  }
  return document.body
}

/**
 * 判断元素是否是「首字下沉」的大写字母。
 *
 * 证据：recovery/wakaru-unpack/content_main/entry.js:17305
 * （`paragraphFirstLetterFontSize` 判定：单文本节点 + 单字符 + 字号 ≥ 阈值）
 */
export function isDropCapLetter(element: Element, threshold: number): boolean {
  if (!threshold || threshold <= 0) return false
  if (element.childNodes.length !== 1) return false
  const child = element.childNodes[0]
  if (child.nodeType !== Node.TEXT_NODE) return false
  const text = (child.nodeValue ?? '').trim()
  if (text.length !== 1) return false
  // 用 ownerDocument 的 window 取计算样式（浏览器与 jsdom 都成立）
  const view = element.ownerDocument?.defaultView
  if (!view) return false
  const fontSize = Number.parseFloat(view.getComputedStyle(element).fontSize)
  return Number.isFinite(fontSize) && fontSize >= threshold
}

/** 包含全部文本节点的最深元素。 */
function commonAncestor(nodes: Text[]): Element {
  if (!nodes.length) return document.body
  let element: Element | null = nodes[0].parentElement
  while (element) {
    if (nodes.every((node) => element?.contains(node))) return element
    element = element.parentElement
  }
  return document.body
}

/** 收集匹配选择器的元素。 */
function collectMatched(root: Element, selectors: string[]): Element[] {
  const result: Element[] = []
  for (const [, elements] of matchedSelectorsMap(root, selectors)) {
    result.push(...elements)
  }
  return result
}

/** 逐个选择器匹配，返回 Map（保持顺序，便于诊断）。 */
function matchedSelectorsMap(
  root: Element,
  selectors: string[],
): Map<string, Element[]> {
  const map = new Map<string, Element[]>()
  for (const selector of selectors) {
    try {
      const elements = Array.from(root.querySelectorAll(selector))
      if (elements.length > 0) map.set(selector, elements)
    } catch {
      // 无效选择器：跳过（原版同样容忍）
    }
  }
  return map
}
