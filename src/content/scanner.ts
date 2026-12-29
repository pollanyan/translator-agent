import { computeGroupingPlan, validatePlan } from './paragraph-grouping.ts'
/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * DOM 扫描与段落切分。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js:18094
 *       —— inline / block 的三条件判定
 *       recovery-v1.34.4-unpack/wakaru-unpack/content_main/mK_2.js（段落扫描与公共祖先计算）
 * 参见 docs/delivery/DESIGN.md §12.3、§12.4。
 */

import {
  countLines,
  countWords,
  isAscii,
  meetsParagraphThreshold,
  NO_TRANSLATE_REGEXPS,
} from '../shared/text.ts'
import { safeTest } from '../shared/safe-regex.ts'
import { AGENT_MARK_ATTR, TRANSLATION_ONLY_ATTR } from '../shared/constants.ts'
import {
  matchesExcludeRegexps,
  type ExcludeRegexpTable,
  type GlobalAttributeTable,
} from './exclude-regexps.ts'
import { applyGlobalAttributes, applyGlobalStyles, type GlobalStyleTable } from './style-inject.ts'
import { applyLongBreak } from './long-break.ts'
import { resolveCommonAncestorContainer } from './common-ancestor.ts'

/**
 * 行内 display 取值名单（原版 `YNe`）。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/st.js:68-83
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
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/mK_2.js:10728-10762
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
export type ParagraphPart = { type: 'text'; node: Text } | { type: 'element'; element: Element }

/** 扫描出的一个段落。 */
export interface Paragraph {
  /** 段落 id（从 0 开始）。 */
  id: number
  /** 源文本。 */
  text: string
  /**
   * **渲染形态**：行内 or 块级（**扫描期初值**）。
   *
   * ⚠️ **F-050（2026-11-16）**：这是**扫描期**用纯文本 `paragraph.text` 算的
   * 初值，**不是**渲染时的最终形态。
   *
   * 原版的形态判据 `I9()`（`entry.js:18053`、`18090-18096`）读的是
   * `e.text` = `t1()` 的 **text 字段**（含 `<cN>` 变量占位符、去掉其它标签，
   * F-045 定案），而该字段需要服务的 `placeholderDelimiters` ——
   * **扫描期还不知道** ⇒ 原版的判定发生在**渲染链**
   * （`entry.js:17689` `IN(r, e.inline, …)`）。
   *
   * ⇒ 渲染期的最终形态由 `src/content/index.ts` 的 `resolveInlineShape()`
   * 按原版口径重算；本字段仅在拿不到服务配置时作为降级初值。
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
  /**
   * 原版 `commonAncestorContainer`（`VGe()` W:17569 字段）——
   * 由 `GC()`（`mK_2.js:11488`）按「所有 flatNodes 祖先链的公共部分中最深的
   * 元素」计算，且命中 `atomicBlockSelectors` 的祖先会被跳过。
   *
   * ⚠️ **F-049（2026-11-16）接线**：原版的**译文落点就是**这个字段
   * （`zp()` 第三参 `n`，`entry.js:22901-22962`、`23441-23444`）。
   * 此前本项目把它降为**只读**、另用「只按文本节点算的最深公共祖先」
   * 当落点 ⇒ 与原版不符（段落含 stayOriginal 元素节点时两侧公共祖先不同，
   * 快照矩阵 P2 唯一 1 条落点差异即由此产生，见 ALIGNMENT F-039）。
   *
   * ⇒ 现在 `container` 与 `commonAncestorContainer` 是**同一个值**；
   * （`x()` W:25575）。
   */
  commonAncestorContainer: Element
  /**
   * 原版 `languageByLocal`（逐段本地检测语言）与 `languageByClient`（用户指定源语言）。
   * 由 `translateRound` 在逐段判定后写回，供渲染期 `resolveParagraphTheme()`
   * （原版 `k9()`，entry.js:17842）选同语系背景主题使用。
   */
  languageByLocal?: string
  languageByClient?: string
  /**
   * 紧随浮动元素（原版 `hasFloatElement`，F() @2243405 / v() @2246012）。
   * 渲染时给块级译文追加 `display:inline`（t1() @2254868）。
   */
  hasFloatElement?: boolean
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
 * 原版 `F0`（mK_2.js:11568）逐字复刻已上移到 `shared/text.ts`
 * （`bce()` 侧栏豁免也要用，见 exclude-regexps.ts）。此处再导出，
 * 保持既有测试与调用点的 import 路径不变。
 *
 * 原版 `minTextCount: n.force ? 3 : e.rule.paragraphMinTextCount`
 * （chunk_YZe_2.js:70、chunk_zce.js:130）——强制翻译时门槛提高到 3。
 *
 * ⚠️ 不能额外加「词数 ≥ minWordCount」的条件 ——
 * 维基规则的 `paragraphMinWordCount` = 2 会把
 * "Search" / "Donate" / "Contents" / "Appearance" 这类
 * **一个词的 UI 标签**全部误杀（原版照译，实采有 60+ 段）。
 */
export { meetsParagraphThreshold }

/**
 * 元素是否隐藏（`display: none` / `opacity: 0`）。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js:16712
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
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js:16687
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
  return (rect.width > 0 && rect.height < 4) || (rect.height > 0 && rect.width < 4)
}

/** 是否纯标点（原版 `fce()`，content_main.js @2233047）。 */
function isPunctuationOnly(text: string): boolean {
  return /^[\p{P}]+$/u.test(text.trim())
}

/**
 * 元素级「又扁又窄且无实质文字」是否应整棵跳过（原版 `hce()`）。
 *
 * 证据：`content_main.js` @2233109
 * ```js
 * function pce(e,t){ return e>0&&e<4 || t>0&&t<4 }          // 又扁又窄
 * function fce(e){ let t=e.trim(); return t.length>0 && /^\p{P}+$/u.test(t) }
 * function hce(e,t,n,r){ return !r && pce(e,t) && n.trim().length<2 && !fce(n) }
 * ```
 * 原版还有**两个例外**：`r`（`p.isPreWhitespace`，pre 语境）与 `fce(n)`（纯标点）。
 * 复刻期只实现了 `pce + len<2`，把一个又扁又窄的纯标点元素
 * （如单独成元素的 `。` / `，`）整棵跳过，段落集合因此与原版不同。
 *
 * ⚠️ 文本节点分支用的是 `yce()`（`pce && !fce`），那里已经带了纯标点例外；
 * 本函数只补**元素分支**缺失的两条例外。
 */
export function rejectsThinElement(element: Element): boolean {
  const text = element.textContent ?? ''
  return (
    isThinElement(element) &&
    text.trim().length < 2 &&
    !isPunctuationOnly(text) &&
    !isPreScope(element)
  )
}

/**
 * 整段就是一个**裸链接**时不译（U-007）。
 *
 * 机制在原版 bundle 里未定位（`noTranslateRegexp` / `excludeSelectorsRegexes`
 * / `M9()` 逐条查过都不产生这个排除，且整页口径会清空正则表），但**行为已由
 * 双侧离线抓包在同一页面上确证**（`tools/compare-request-bodies.mjs`）：
 * 同一个 `<table>` 里，原版发 `PHP` / `Language` / `JavaScript`，
 * **不发** `https://example.com/docs/a`、`https://example.com/docs/b`；
 * 我们此前两条都发 ⇒ P2-C2 等组的「多译」里有稳定一部分来自这里。
 *
 * ⚠️ 保守口径：只匹配「整段是 URL 且不含空格」，不碰正常句子里
 * 夹带的链接，也不碰 `PHP` 这类短大写词（原版是照译的）。
 *
 * ⚠️ **第二十六轮补充**：只剥离 **ASCII 空白**（`\t\n\f\r `），不用
 * `String.prototype.trim()` —— 后者会把 NBSP(U+00A0) 也当空白剥掉，
 * 而 NBSP 在维基表格里是**富文本内容**（见下方 U-007 过滤点的完整说明）。
 * 配合 `[^\s]+`（`\s` 含 NBSP），含 NBSP 的文本自然不会命中本正则。
 */
export function isBareLinkParagraph(text: string): boolean {
  const asciiTrimmed = text.replace(/^[\t\n\f\r ]+|[\t\n\f\r ]+$/g, '')
  return /^(?:https?:\/\/|ftp:\/\/|www\.)[^\s]+$/i.test(asciiTrimmed)
}

/**
 * 文本是否「像一整块代码 / 命令」（2026-12-25 · 用户反馈 linux.com 脚本方块被翻译）。
 *
 * 判定刻意保守：
 * - 句末标点（`.?!。！？`，后接空白或结尾）⇒ 是句子，不是代码；
 * - 否则只要含代码特征符号（`= : | / \ $ ( ) [ ] { } < > ~`）即可；
 * - 或整段是「全小写命令行」形态（如 `sudo apt-get update`、`ollama pull codegemma:2b`）。
 */
export function looksLikeCodeBlockText(raw: string): boolean {
  const text = raw
    .replace(/\u2013|\u2014/g, '-')
    .replace(/\u2018|\u2019/g, "'")
    .replace(/\u201c|\u201d/g, '"')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (text.length < 2) return false
  if (/[.!?。！？](?:\s|$)/.test(text)) return false
  if (/[=:|/\\$()[\]{}<>~]/.test(text)) return true
  // 小写命令 + 选项（`pip -version`、`litellm -config …`）
  if (/^[a-z][a-z0-9._-]*\s+-{1,2}[a-z]/i.test(text)) return true
  // 全小写命令行（≥3 个词，如 `sudo apt-get update`）；避免把 "hello world"
  // 这类两词小写随笔误判成命令。
  if (text === text.toLowerCase() && /^[a-z0-9._~:/@-]+(?:\s+[a-z0-9._~:/@-]+){2,}$/.test(text)) {
    return true
  }
  return false
}

/**
 * WordPress 表格块里的「单格命令块」是否应保留原文（2026-12-25 · 用户反馈）。
 *
 * linux.com 等 WordPress 站点的命令/脚本方块不是 `<pre>/<code>`，而是：
 * ```html
 * <figure class="wp-block-table"><table class="has-fixed-layout">
 *   <tbody><tr><td>sudo apt-get update</td></tr></tbody>
 * </table></figure>
 * ```
 * 样式上无等宽字体 / 无背景（实测 Verdana 白底），只能按 DOM 结构 + 文本特征识别。
 * 仅当：元素是 `TABLE`、位于 `figure.wp-block-table` 内、恰好 1 个 `td` 且无 `th`、
 * 单元格文本像代码（`looksLikeCodeBlockText`）时成立 ⇒ 整块跳过不译。
 */
export function isWordPressCodeTable(element: Element): boolean {
  if (element.tagName !== 'TABLE') return false
  if (!element.closest?.('figure.wp-block-table')) return false
  const cells = element.querySelectorAll('td')
  if (cells.length !== 1) return false
  if (element.querySelector('th')) return false
  return looksLikeCodeBlockText(cells[0].textContent ?? '')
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

/** 是否全是 ASCII（字符码 ≤ 127）。原版 `Nee()`（mK_2.js:11589）。已上移到 `shared/text.ts`。 */
export { isAscii }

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
  return element.hasAttribute(AGENT_MARK_ATTR) || element.hasAttribute(TRANSLATION_ONLY_ATTR)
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
   * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js:538712 的 `$n.isMarked()`。）
   */
  skipOwnTranslations?: boolean
  /**
   * 正文白名单（原版 `rule.selectors`）。
   *
   * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js:17197、16744
   *   规则里有 selectors 时，**只有命中它们（或其后代）的元素才翻译**；
   *   命中方式 `Zh()`：元素本身匹配 `s`，或其后代匹配 `s *`。
   *   同时白名单**优先于排除项**（`A9()`：命中排除但命中白名单 → 不排除）。
   */
  selectors?: string[]
  /**
   * 浮动元素影响其后几个段落（原版 `floatBlockEffectParagraphs`，默认 4）。
   * 命中 `float !== none` 且 ≥140×140 的元素时，后续 N 个段落打
   * `hasFloatElement` 标记。
   */
  floatBlockEffectParagraphs?: number
  /**
   * 原版 `paragraphGroupingRules`（v1.35.4）：把含多个导航链接 / 表格单元格的
   * 段落按规则二次切分。出厂空数组 ⇒ 默认不生效。
   */
  paragraphGroupingRules?: string[]
  /**
   * 长段落自动换行的切分阈值（原版 `generalRule.lineBreakMaxTextCount`）。
   *
   * 原版证据：`recovery-v1.34.4-unpack/wakaru-unpack/content_main-entry-auto/entry.js:17400-17402`
   * ```js
   * if (lineBreakMaxTextCount > 0 && !filterRule.advanceTransformPreTagNewLine && z.length >= lineBreakMaxTextCount) {
   *     Ice(j, lineBreakMaxTextCount, filterRule.customAbbreviations);
   * }
   * ```
   * - `0` = 关闭（原版出厂值）；设置页开关打开时写入 `280`。
   * - `Ice()` 把长文本按句末标点切开，段间插 `<br>`，块级容器前后插 `<hr>`。
   */
  lineBreakMaxTextCount?: number
  /**
   * 原版 v1.36.5 段落聚合 `A()` @2589700：段落闭合时若 flatNodes 有多个节点，
   * 从尾部逐个剔除空文本或命中该正则的节点（facebook / webofscience / skool）。
   */
  skipTrailTextRegex?: string
  /**
   * 用户自定义缩写（原版 `generalRule.customAbbreviations`）。
   *
   * 原版 `Si()` @19116 把它放进 filterRule，`Ice()` 传给 `Of()`；
   * 出厂配置**没有**该字段 ⇒ 只有内置缩写表（`fMe`）。
   */
  customAbbreviations?: readonly string[]
  /**
   * 原版 `filterRule.isModifyImage`（`Np()` @2240359 解构成 `g`）：
   * 扫描时把 IMG 的**布局计算宽高**写进 `width` / `height` 属性。
   *
   * ```js
   * let z = BC(j), {width:G, height:Y} = z;
   * j.nodeName === "IMG" && G > 0 && Y > 0 && g !== !1 &&
   *   (j.setAttribute("width", G), j.setAttribute("height", Y))
   * ```
   * `BC()` @1363246 是缓存版 `getBoundingClientRect()`。
   * `Si()` @2269173 返回的 filterRule **不含**该字段 ⇒ `g === undefined`
   * ⇒ `g !== false` 为真 ⇒ **默认生效**（仅 PDF 链路 @3930315 显式设 `false`）。
   * 目的：译文 wrapper 改变布局后，图片尺寸不漂移；且请求体里 IMG 的
   * `outerHTML` 与原版一致（原版抓包里 IMG 带 width/height）。
   *
   * 默认 `undefined`（生效）；显式 `false` 跳过（对齐原版 `g !== !1`）。
   */
  modifyImage?: boolean
  /** 排除选择器（命中的子树跳过）。 */
  excludeSelectors?: string[]
  /**
   * 按选择器分组的正则排除表（原版 `generalRule.excludeSelectorsRegexes`）。
   *
   * 原版 `M9()` 把它放在**最前面**：命中即排除，不受白名单 / 保留原文豁免。
   * 整页 `body` 口径由调用方按 `Si()` 传空对象。
   */
  excludeSelectorsRegexes?: ExcludeRegexpTable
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
   * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js:23181 ——
   * 段落级过滤用 `rule.noTranslateRegexp`（请求级过滤 `qn.js:271` 传的是空数组，
   * 所以过滤只发生在段落级）。命中者**不成段、不产生译文元素**。
   */
  noTranslateRegexp?: readonly (string | RegExp)[]
  /**
   * 首字下沉的字号阈值（原版 `generalRule.paragraphFirstLetterFontSize`，默认 35）。
   *
   * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js:17305
   * 字号 ≥ 阈值的单字符块级元素不算独立块，该字母并入父元素段落。
   */
  paragraphFirstLetterFontSize?: number
  /**
   * 全局样式表（原版 `filterRule.globalStyles`，entry.js:17188 解构自 `Si()`）。
   *
   * 扫描遍历中对**通过过滤的元素**施加（原版主循环 entry.js:17273-17275，
   * 过滤器只调 `Q3` 不调它）。整页 `body` 口径**不清空**（原版 `Si()`
   * 只清空 selectors / excludeSelectors / excludeSelectorsRegexes）。
   */
  globalStyles?: GlobalStyleTable
  /**
   * 全局属性表（原版 `filterRule.globalAttributes`，entry.js:17188）。
   *
   * **两处调用点**：过滤器分支（entry.js:17343，早于 isMarked / 各类
   * 排除判定，被排除的元素也会写）+ 主循环（17276-17278，幂等重放）。
   * 出厂 `{"x-p": {"translate": "unset;"}}`。
   */
  globalAttributes?: GlobalAttributeTable
  /**
   * 逐段落「要不要解析/翻译」的回调（原版 `Y9()` 的 `shouldParseParagraph`，
   * `entry.js:21707`）。
   *
   * 原版语义（`entry.js:21704-21713`）：
   * ```js
   * onParagraph: async (o)=>{
   *     if (n?.shouldContinue?.() !== false) {
   *         Et("paragraph_detected_count");
   *         if (n?.shouldParseParagraph && !n.shouldParseParagraph(o).shouldParse) {
   *             n.onParsed?.(null);
   *             return;
   *         }
   *         n?.onParsed?.(o ?? null);
   *         await bO(e, o, false, false, r, undefined, n?.shouldContinue);
   *     }
   * }
   * ```
   * ⇒ 返回 `shouldParse: false` ⇒ 该段落**不翻译**（原版走「跳过」分支）。
   *
   * 本项目等价：`shouldParse === false` 的段落会从结果里剔除，
   * 并计入 `onParsed(null)`。**不传该回调 ⇒ 行为与之前完全一致**
   * （这是 32/32 快照不回归的前提）。
   */
  shouldParseParagraph?: (paragraph: Paragraph) => { shouldParse: boolean }
  /** 原版 `Y9()` 的 `onParsed` 回调（W:21708 / W:21711）。 */
  onParsed?: (paragraph: Paragraph | null) => void
  /** 原版 `Y9()` 的 `shouldContinue` 回调（W:21705）。 */
  shouldContinue?: () => boolean
  /**
   * **扫描时命中「隐藏」的元素**（原版 `onIgnoreElement`，content_main.js
   * @2312480）。
   *
   * 原版对这类元素做三件事：登记进 `ignoredElements`、挂 `ResizeObserver`、
   * 挂 `style`/`class` 属性观察器 ⇒ **元素变可见后重新处理**（`jp()`）。
   *
   * ⚠️ 没有这一步，「滚动渐显」页面（区块初始 `opacity: 0`，进视口才加
   * `.in` 类）的整棵子树会被**永久跳过** ⇒ 滚到那里也不翻译
   * （本项目 v0.0.44 之前的真实缺陷）。
   */
  onIgnoreElement?: (element: Element) => void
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
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js:18863-18941（`jce()`）
 *       recovery-v1.34.4-unpack/original-default-config.json → generalRule.bodyRule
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
 * ⚠️ **本项目不用 `bodyRule` 收窄扫描根**（D-019 第二步 · 2026-11-25 定案）。
 *
 * 原版 `mge()`
 * （`recovery-v1.34.4-unpack/wakaru-unpack/content_main-entry-auto/entry.js:24784-24827`）
 * 在 `"main"` 口径下的流程是：
 * ```js
 * let { bodyIsRoot, bodyNode, articleNode, preElements } = await hp("body_filter_ms", () => pge(e, Si(e.ctx)));
 * if (bodyNode && articleNode) { ...preElements...; await hp("build_container_ms", () => jp(bodyNode, e)); }
 * if (bodyIsRoot) { return; }                       // ← 只有 bodyIsRoot 才提前结束
 * let l = rule.mainFrameSelector ? [...document.querySelectorAll(rule.mainFrameSelector || "")] : [];
 * if (l.length <= 0) { l = [document.body]; }
 * for (let u of l) { await hp("build_container_ms", () => jp(u, e)); }
 * ```
 * ⇒ `bodyNode` / `articleNode` **不收窄扫描根**：先 `jp(bodyNode)` 建容器，
 * 之后（除非 `bodyIsRoot`，出厂 `false`）仍然 `jp(document.body)` 扫整页。
 * `bodyNode` 只用于 ① 容器构建顺序 ② AI 术语上下文分组（`a2()` 的
 * `inArticleContext`）③ 长页复用（`oqe()`）。
 *
 * 实测（2026-11-25，edge 快照 P4-C1，main 口径两侧对照）：
 * - 原版 main 口径译文段落 **421**、body 口径 **424**，只差 3 段 ⇒ 原版 main ≈ body；
 * - 原版 main 口径**照译** `#bodyContent` 之外的 TOC / 外观设置侧栏 `<NAV>`
 *   （12 段：`hide` / `(Top)` / `Bibliography` / `Appearance` / `Dark` …）；
 * - 我们此前按 `articleSelector`（维基 = `#bodyContent`）收窄 ⇒ 这 12 段全漏，
 *   官方比较器判定 **漏译 12/421 (2.9%) > 2.0% 门限**。
 *
 * ⇒ 站点规则的 `bodySelector` / `articleSelector` **不再用于选扫描根**；
 * `bodyRule` 其余字段（`minTextLength` / `bodyIsRoot` / `maxBodyScreenLength` …）
 * 仍用于 AI 术语上下文与长页复用，待后续按原版 `uqe()` 实现。
 * 详见 `docs/process/ALIGNMENT-ORIGINAL.md` D-019 与 `src/content/index.ts`
 * 的 `resolveScanRoot()`。
 */

/**
 * 正文区域发现（**启发式，暂不接入运行链路**）。
 *
 * 原版 `jce()` 的顺序：
 *  1. 站点规则给了 `bodySelector` / `articleSelector` → 直接用；
 *  2. 否则用 Readability 解析出文章，再校验（`sqe()`：子节点数与正文字符数）。
 *
 * **本项目不引入 Readability**（SPEC §3.2 的排除项之外的自选简化，
 * 登记在 docs/process/ALIGNMENT-ORIGINAL.md）：第 2 步用等价的结构判据代替——
 * 直接子节点里有 ≥N 个 `<p>`、正文 ≥M 字符的元素，其父容器即正文区域。
 *
 * ⚠️ 该近似判据实测在 MDN 上少译 40 段（ALIGNMENT D-019），
 * 所以运行链路只用上面的 `findRuleBodyNode()`（站点规则分支）。
 * 本函数保留待 D-019 第二步（照原版 `uqe()` 重做正文识别）时替换。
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
 * 展示分行标题合并（F-383）：某些页面（如 TradingView `free-charting-libraries`
 * 的 `Pulse of the` / `financial web`）用两个 `display:block` 的 `<span>`
 * 把**一个句子**拆成视觉两行。原版块级判定按计算样式把每行当独立段落，
 * 于是「脉搏」「金融网站」分别送翻、语义割裂。
 *
 * 仅对标题元素下「连续、纯文本、短小」的展示行容器做合并：
 * 这些子元素本身不再作为块级边界，而是作为行内部件并入同一个标题段落
 * （双语译文仍按原排版分两行显示，但整句只送一次翻译）。
 */
export type DisplayLineHeading = {
  heading: Element
  lines: Element[]
}

export function findDisplayLineHeadings(
  root: Element,
  isBlock: (element: Element) => boolean,
): DisplayLineHeading[] {
  const candidates = [root, ...Array.from(root.querySelectorAll('*'))].filter(
    (element) => /^(H[1-6])$/.test(element.tagName) || element.getAttribute('role') === 'heading',
  )
  const result: DisplayLineHeading[] = []
  for (const heading of candidates) {
    const children = Array.from(heading.children)
    if (children.length < 2 || children.length > 4) continue
    const lines: Element[] = []
    let total = 0
    let ok = true
    for (const child of children) {
      const text = (child.textContent ?? '').trim()
      if (!text || text.length > 80 || /[\r\n]/.test(text)) {
        ok = false
        break
      }
      if (child.querySelector('a,button,input,select,textarea,pre,code,br,img,svg,figure,table')) {
        ok = false
        break
      }
      if (Array.from(child.children).some((nested) => isBlock(nested))) {
        ok = false
        break
      }
      if (!isBlock(child)) {
        ok = false
        break
      }
      // 合并的前提是「每行本身是纯文本容器」；允许简单行内修饰（如渐变字 class），
      // 但不允许块级嵌套或交互内容。
      if (child.children.length > 0) {
        ok = false
        break
      }
      total += text.length
      lines.push(child)
    }
    if (!ok || lines.length < 2 || total > 160) continue
    result.push({ heading, lines })
  }
  return result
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
    excludeSelectorsRegexes,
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
    floatBlockEffectParagraphs = 4,
    lineBreakMaxTextCount = 0,
  } = options

  const paragraphs: Paragraph[] = []
  /** 原版全局 `EN`：浮动元素后还剩几个段落要打标记。 */
  let floatParagraphsLeft = 0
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

  /**
   * 原版 `Tce()`（content_main.js @2234257）+ `v()`/@2245437：
   * TreeWalker 返回 FILTER_REJECT 时，若该元素**有嵌套子结构且自身是块级**，
   * 先 `v()` 把当前累积的节点输出成一个段落，再 `kN(p)` 清空累积。
   *
   * ```js
   * function Tce(e,t,n){
   *   return t==FILTER_REJECT && e.nodeType===ELEMENT_NODE &&
   *     e.childNodes.length>=1 && e.childNodes[0].childNodes.length>=1 &&
   *     al(e,{...},null)
   * }
   * // TreeWalker 回调： z===FILTER_ACCEPT ? mark(j) : Tce(j,z,n) && v(), z
   * ```
   *
   * 本项目此前遇到排除元素只是 `return`，`lastByScope` 仍保留 ⇒
   * 被排除块**前后**的文本被合并成一段；原版会切成两段。
   * ⇒ 段落集合、落点、发给引擎的 HTML 都不同（D-023 / D-022 类差异）。
   */
  const rejectElement = (element: Element): void => {
    if (
      element.childNodes.length >= 1 &&
      (element.childNodes[0].childNodes?.length ?? 0) >= 1 &&
      isBlock(element)
    ) {
      // `v()` 输出当前段落后 `kN(p)` 全局清空 flatNodes；本项目段落是
      // 边扫边 push 的，等价动作 = 清掉「当前打开的段落」与待并入部件。
      lastByScope.clear()
      pendingByScope.clear()
    }
  }

  /**
   * 把一个文本节点并入当前段落（同一范围内聚合）。
   *
   * 原版等价：TreeWalker 收集到的文本节点按顺序并入同一段落
   * （原版 `S(p, ...)` / `v()`，content_main.js @2246012）。
   */
  const appendTextToParagraph = (scope: Element, textNode: Text, value: string): void => {
    const last = lastByScope.get(scope)
    if (last) {
      // 先并入该范围里此前遇到的「保留原文」行内元素（文档顺序在前）
      const pending = pendingByScope.get(scope)
      if (pending && pending.length) {
        last.parts.push(...pending)
        pending.length = 0
      }
      last.text += value
      last.nodes.push(textNode)
      last.parts.push({ type: 'text', node: textNode })
      return
    }
    const pending = pendingByScope.get(scope) ?? []
    pendingByScope.set(scope, pending)
    const paragraph: Paragraph = {
      id: paragraphId++,
      text: value,
      // 渲染形态按原文长度判定（原版 `YC()`）—— 段落聚合完成后会重算
      inline: false,
      kind: guessKind(scope, isBlock),
      nodes: [textNode],
      parts: [...pending, { type: 'text', node: textNode }],
      container: scope,
      // 原版 `commonAncestorContainer`：遍历结束后按 `GC()` 口径重算
      // （见下方 for 循环）。这里先给 `scope` 占位，避免未初始化。
      commonAncestorContainer: scope,
    }
    // ⚠️ 待并入的「保留原文」元素已经**拷进**段落 —— 必须清空 pending，
    // 否则后面再来文本节点时又会被并入一次（同一个元素出现两次），
    // 富文本形态就会多发一个 token（实测：P3 的 `pnpm run build` 段落
    // 发成 `{0} … {1} {2} …`，译文里多出一段原文）。
    pending.length = 0
    // 原版 v()：EN>0 时 EN-- 且给该段落打 hasFloatElement
    if (floatParagraphsLeft > 0) {
      floatParagraphsLeft -= 1
      paragraph.hasFloatElement = true
    }
    paragraphs.push(paragraph)
    lastByScope.set(scope, paragraph)
  }

  const displayLineHeadingLines = new Set<Element>(
    findDisplayLineHeadings(whiteRoots.length ? whiteRoots[0]! : root, isBlock).flatMap(
      ({ lines }) => lines,
    ),
  )

  // F-383：合并后的标题行不作为块级边界（findBlockScope 与 walk 同口径）。
  const isScanBlock = (element: Element): boolean =>
    displayLineHeadingLines.has(element) ? false : isBlock(element)

  const walk = (node: Node): void => {
    if (node.nodeType === Node.TEXT_NODE) {
      const textNode = node as Text
      let text = textNode.nodeValue ?? ''

      const parent = textNode.parentElement
      if (!parent) return
      // 原版 `WHe()`（`content_main.js`，即旧注释里的 `M9()`）的判定顺序：
      // ① `data-imt-exclude-mark`
      // ② `data-imt-container`（指定容器 ⇒ 不排除）
      // ③ `stayOriginal` **过滤掉 excludeTags 后的剩余**（`o = i.filter(a => !r.includes(a))`）
      // ④ `translate="no"` / `.notranslate`
      //
      // ⚠️ **`stayOriginal` 元素必须豁免 `translate="no"`**：
      // python 文档站的 `<code class="docutils literal notranslate">` 同时带
      // `.notranslate` 与 `code`（stayOriginalTags），原版把它当**变量部件**
      // 保留并还原（不是整块丢掉，否则代码文字全丢）。
      // 此前把 `translate=no` 放在最前面 ⇒ 该元素被整棵跳过（实测回归：
      // 「命中排除项的保留原文元素」用例 0 ≠ 1）。
      const stayOriginalHere = isStayOriginal(parent)
      // 译文 wrapper 自身是 `<font class="notranslate" translate="no">`；
      // Shadow DOM 里的文本节点走本分支，必须靠这条拦住「把译文再翻一遍」。
      if (!stayOriginalHere) {
        if (parent.getAttribute('translate') === 'no' || parent.classList.contains('notranslate')) {
          return
        }
      }
      // 原版 `M9()`：`OGe()`（正则表）先判，命中直接排除，
      // **不受白名单 / 保留原文豁免**。例：打了 default-translate 的
      // `<nav>` 里 ≤50 字符的 `<a>` 短链接。
      if (matchesExcludeRegexps(parent, excludeSelectorsRegexes)) return
      if (excludeSet.has(parent) && !inWhiteList(parent) && !stayOriginalHere) return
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
      const scope = findBlockScope(textNode, isScanBlock, paragraphFirstLetterFontSize)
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

      // 原版 `F(j)`（entry.js:17400-17402）：长文本 ⇒ **自动换行**。
      // ```js
      // if (lineBreakMaxTextCount > 0 && !filterRule.advanceTransformPreTagNewLine && z.length >= lineBreakMaxTextCount) {
      //     Ice(j, lineBreakMaxTextCount, filterRule.customAbbreviations);
      // }
      // ```
      // ⚠️ 原版在**过滤器**里切分，切完 TreeWalker 会继续访问新插入的 `<br>` 与文本节点；
      //   本项目的遍历是快照式 `Array.from(node.childNodes)` ⇒ 新节点捡不到
      //   ⇒ 必须显式把切出来的每一段并入段落（与原版的「依次访问」等价）。
      //
      // ⚠️ **每一段各自成段**（原版 `<br>` 是块级 ⇒ 在 `<br>` 处落段）：
      // 实测（原版 v1.34.4 · Edge headless · 双语模式 · Google · lineBreakMaxTextCount=20）：
      //   源 DOM = #text("First sentence here.") + <font>译文</font>
      //         + <br data-imt-split-line="1"> + #text(" Second sentence follows!") + <font>译文</font>
      //         + <br data-imt-split-line="1"> + …（共 4 段 / 4 个译文元素）
      if (lineBreakMaxTextCount > 0 && trimmed.length >= lineBreakMaxTextCount) {
        const segments = applyLongBreak(
          textNode,
          lineBreakMaxTextCount,
          options.customAbbreviations,
        )
        if (segments.length > 1) {
          for (let i = 0; i < segments.length; i++) {
            const segment = segments[i]
            appendTextToParagraph(scope, segment, segment.nodeValue ?? '')
            // 段间的 `<br>` = 段落边界 ⇒ 关闭当前段（最后一段后面不关，
            // 原版的最后一段要等到下一个块级元素才落段）。
            if (i < segments.length - 1) lastByScope.delete(scope)
          }
          return
        }
        // 只切出一段（没有句末标点）⇒ 原版同样只改写节点内容
        // （`e.textContent = i[0]`，尾部空白被去掉）⇒ 继续按普通文本处理
        text = textNode.nodeValue ?? ''
      }

      // 同一范围内的文本聚成一段
      appendTextToParagraph(scope, textNode, text)
      return
    }

    if (node.nodeType !== Node.ELEMENT_NODE) return
    const element = node as Element
    // 原版 `Q3()` 的**过滤器调用点**（entry.js:17343）：`F(j)` 的首个
    // 判定链里 `Q3(j, globalAttributes)` 在 `isMarked` / 各类排除判定
    // **之前**执行 ⇒ 即使该元素稍后被排除 / 隐藏 / 判薄跳过，属性也已写入。
    // （`skipSelector` 命中时原版短路跳过 Q3 —— 本项目扫描无该参数。）
    if (options.globalAttributes) applyGlobalAttributes(element, options.globalAttributes)
    // F-383：展示分行标题的子行不切段，改为行内部件并入同一标题段落。
    if (displayLineHeadingLines.has(element)) {
      for (const child of Array.from(element.childNodes)) walk(child)
      return
    }
    // 原版 F() @2243405：TreeWalker 先取 computedStyle，遇到浮动且
    // ≥140×140 的元素就把计数器置为 floatBlockEffectParagraphs。
    // 之后每输出一个段落由 v() 递减并打 hasFloatElement（@2246012）。
    if (floatBlockEffectParagraphs > 0) {
      try {
        const computed = getComputedStyle(element)
        if (computed && computed.float && computed.float !== 'none') {
          const rect = element.getBoundingClientRect()
          if (rect.width >= 140 && rect.height >= 140) {
            floatParagraphsLeft = floatBlockEffectParagraphs
          }
        }
      } catch {
        // jsdom / 无布局环境：忽略，不影响段落切分
      }
    }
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
    // 原版 `WHe()` 的 ④：`translate="no"` / `.notranslate` 整棵跳过
    // （译文 wrapper 自带这两项；见文本节点分支的同类说明）。
    // ⚠️ 「保留原文」元素豁免（同上：`<code class="notranslate">` 要当变量部件）。
    if (
      !isStayOriginal(element) &&
      (element.getAttribute('translate') === 'no' || element.classList.contains('notranslate'))
    ) {
      return rejectElement(element)
    }
    // 正则表优先于其它排除项（原版 `M9` → `OGe`）
    if (matchesExcludeRegexps(element, excludeSelectorsRegexes)) return rejectElement(element)
    if (excludeSet.has(element) && !inWhiteList(element) && !isStayOriginal(element)) {
      return rejectElement(element)
    }
    // 同上：**排除标签让位「保留原文」**（原版 `M9()` 的判定顺序）
    if (excludeTagSet.has(element.tagName) && !isStayOriginal(element)) {
      return rejectElement(element)
    }
    // 2026-12-25（用户反馈 linux.com 脚本方块被翻译）：WordPress 表格块里的单格
    // 命令块（`figure.wp-block-table > table > tbody > tr > td`）不是 `<pre>/<code>`，
    // 样式上也无等宽/背景线索 ⇒ 只能按结构 + 文本像代码来识别，整块跳过不译。
    if (isWordPressCodeTable(element)) {
      return rejectElement(element)
    }
    // 隐藏元素整块跳过（原版 `CN()`，entry.js:16712）：
    // `display: none` 或 `opacity: 0` 的元素不翻译
    // （维基的 `.mw-jump-link` 就是 `display: none` —— 原版不译它）
    //
    // ⚠️ **v1.36.5 行为变更（2026-12-19 复证）**：v1.35.4 时代原版会额外放行
    // 隐藏容器里的 `<select><option>`（F-024，python 文档站 `div.mobile-nav
    // {display:none}` 内 20 个 option 照译）；v1.36.5 原版不再翻译这些隐藏
    // option（P1-C1 实采原版 option 数 63 → 21，只剩可见语言下拉），
    // 我方也同步改为整棵隐藏子树跳过。
    // ⇒ 隐藏容器里不再放行 `<select>` 子树；`skipIgnoreSelectors` 仍用于
    // 可见 select/option 的立即入队（见 `src/content/index.ts`）。
    if (isHiddenElement(element)) {
      // 原版 `onIgnoreElement`（content_main.js @2312480）：隐藏元素登记，
      // 等它变可见后**重新处理**（见 `src/content/ignored-elements.ts`）。
      options.onIgnoreElement?.(element)
      // ⚠️ **隐藏元素整棵子树都跳过**（原版 `F(j)` 的 TreeWalker FILTER_REJECT
      // 语义：拒绝节点即跳过其子树）。
      // ⇒ 「滚动渐显」区块（`.reveal { opacity: 0 }`）里的段落**首轮不收集**，
      // 等它变可见后由**隐藏元素重新处理**那条路补上（原版 `bge()` → `jp()`）。
      //
      // ⚠️ **不能改成「只跳过自身、继续走子元素」**（2026-11-21 实测否决）：
      // 那样会把维基的 `.vector-dropdown-content`（`opacity: 0` 的下拉菜单）
      // 里的「Donate / Create account / Log in」也收进来 ⇒ **多译**
      // （原版不译它们 ⇒ 快照矩阵的多译指标会回归）。
      return
    }
    // 原版 `Np()` 的 TreeWalker filter（content_main.js @2244108）：
    // 用 `BC(j)`（`getBoundingClientRect()` 的缓存版 @1363246）把 IMG 的
    // **布局计算宽高**固化进属性，译文 wrapper 改布局后图片不漂移。
    // 顺序对齐原版：在 `hce(G,Y,…)` 判定**之前**（这里即 rejectsThinElement），
    // 且在排除判定之后（隐藏元素上面已 return，rect 恒 0 也不会注入）。
    // `g !== !1` ⇒ 只有显式传 `modifyImage: false` 才关闭。
    if (options.modifyImage !== false && element.nodeName === 'IMG') {
      try {
        const rect = element.getBoundingClientRect()
        if (rect.width > 0 && rect.height > 0) {
          element.setAttribute('width', String(rect.width))
          element.setAttribute('height', String(rect.height))
        }
      } catch {
        // jsdom / 无布局环境：忽略，不影响段落切分
      }
    }
    // 又扁又窄且没有实质文字的元素整块跳过（原版 `hce()` @2233109）。
    // ⚠️ 必须带「纯标点」与「pre 语境」两个例外，见 rejectsThinElement 注释。
    //
    // ⚠️ **无子节点的元素不参与该判定**（原版 `F(j)`，entry.js:17383-17387）：
    // ```js
    // if (!j.childNodes || j.childNodes.length === 0) return NodeFilter.FILTER_ACCEPT;
    // ```
    // ⇒ `<br>` / `<img>` / `<input>` 等空元素直接通过（`hce()` 只管**有子节点**的元素）。
    if (element.childNodes.length > 0 && rejectsThinElement(element)) {
      return rejectElement(element)
    }

    // 保留原文的元素（原版 `stayOriginalSelectors` = stayOriginalTags + 用户选择器）：
    //  - **行内**元素 → 作为段落部件保留（发往引擎时变成占位符，译后原地还原）；
    //  - **块级**元素 → 整块跳过（原版同样不译）。
    const stayOriginal = stayOriginalSet.has(element) || stayOriginalTagSet.has(element.tagName)
    // 块级「保留原文」元素整块跳过（原版同样按**块级判定**（`al()`）区分，
    // 不是按标签名）。⚠️ 原版在**过滤器**里 FILTER_REJECT
    // （entry.js:17363-17365 `Sr(j, stayOriginalSelectors) && q`），
    // 先于主循环的 E9/Q3 ⇒ 块级保留原文元素**不**施加全局样式，
    // 这里必须在 E9/Q3 之前 return 才与原版一致。
    if (stayOriginal && isBlock(element)) return

    // `<br>` 是**段落边界**（原版 `al()` 把 `br` 显式判为块级）。
    //
    // 原版证据：
    // ```js
    // // al()（mK_2.js:10728-10762）
    // if (_s(e, extraBlockSelectors) || ["br","input"].includes(e.nodeName.toLowerCase())) return true;
    // // 主循环（entry.js:17292-17296）：遇块级元素即落段
    // if (!wN(p, G) || Y) { v(G); ... }
    // ```
    // ⇒ `<p>Hello<br>world</p>` 在原版是 **2 个段落、2 次翻译、2 个译文元素**。
    //
    // ⚠️ 本项目此前按「同一范围内聚成一段」把 `<br>` 两边的文本**并成一段**
    // （"Helloworld"）⇒ 段落数、落点、发给引擎的文本全不同。
    //
    // 实测（原版 v1.34.4 · Edge headless · 双语模式 · Google）：
    //   源 DOM = #text("Hello") + <font>译文</font> + <br> + #text("world") + <font>译文</font>
    //   译文元素 = 2 个（"你好" / "世界"）
    //
    // 落段 = 关闭该范围内**当前打开的段落**（`lastByScope`），
    // 下一个文本节点另起一段（「保留原文」行内元素仍留在 pending 里跟着下一段走）。
    if (element.tagName === 'BR') {
      const brScope = findBlockScope(element, isScanBlock, paragraphFirstLetterFontSize)
      lastByScope.delete(brScope)
    }

    // —— 主循环等价（原版 entry.js:17272-17278）：对每个**通过过滤**的
    // 元素先 E9 后 Q3。Q3 在上面的过滤器分支已执行过一次，此处幂等重放
    // （原版两处调用点同为全量执行，值相同即跳过）。
    if (options.globalStyles) applyGlobalStyles(element, options.globalStyles)
    if (options.globalAttributes) applyGlobalAttributes(element, options.globalAttributes)

    if (stayOriginal) {
      // 行内「保留原文」元素作为段落部件保留。
      const scope = findBlockScope(element, isScanBlock, paragraphFirstLetterFontSize)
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
      return
    }

    for (const child of Array.from(node.childNodes)) {
      walk(child)
    }
    // ⚠️ 2026-12-07（F-327）：**必须穿透 Shadow DOM**。
    //
    // 原版遍历器 `il()`（`content_main.js`）是自建 DFS，且显式支持影子根：
    // ```js
    // function il(e, t = 4096) {
    //   let n = [{node: e, depth: 0}], r = []
    //   for (; n.length; ) {
    //     let {node: i, depth: o} = n.pop()
    //     if (r.length >= t || o > 64) return {elements: r, complete: !1}
    //     r.push(i)
    //     i !== e && i.nextElementSibling && n.push({node: i.nextElementSibling, depth: o})
    //     i.firstElementChild && n.push({node: i.firstElementChild, depth: o + 1})
    //     i.shadowRoot?.firstElementChild && n.push({node: i.shadowRoot.firstElementChild, depth: o + 1})
    //   }
    //   return {elements: r, complete: !0}
    // }
    // ```
    // 关键就是最后那行 —— **影子根里的内容原版照样翻译**。
    //
    // 真机对照（`shadow-dom.html`，修复前 / 后）：
    // ```json
    // 修复前 { "light":1, "openShadow":0, "nestedOuter":0, "nestedInner":0 }
    // 修复后 { "light":1, "openShadow":1, "nestedOuter":1, "nestedInner":1 }
    // ```
    // ⇒ 此前只走 `node.childNodes`（`shadowRoot` 的宿主元素，其 `childNodes`
    //   **不含**影子树）⇒ Web Components 里的文本完全不翻。
    //   现代站点（YouTube / 各类设计系统）大量使用 Shadow DOM。
    const host = node as Element & { shadowRoot?: ShadowRoot | null }
    if (host.shadowRoot) {
      // `ShadowRoot.childNodes` 同样是普通 NodeList ⇒ 直接递归。
      for (const child of Array.from(host.shadowRoot.childNodes)) {
        walk(child)
      }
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

  // 原版 v1.36.5 段落聚合 `A()` @2589700：段落闭合时从尾部剔除空文本或命中
  // `skipTrailTextRegex` 的节点（循环直到首个不匹配节点或删空）。
  // 原版要求 flatNodes 初始至少 2 个节点（`k>0`）才执行。
  if (options.skipTrailTextRegex) {
    const pattern = options.skipTrailTextRegex
    const shouldDrop = (part: ParagraphPart): boolean => {
      const node = part.type === 'element' ? part.element : part.node
      const text = (node.textContent ?? '').trim()
      return !text || safeTest(pattern, text)
    }
    const kept: Paragraph[] = []
    for (const paragraph of paragraphs) {
      if (paragraph.parts.length <= 1) {
        kept.push(paragraph)
        continue
      }
      const removed: ParagraphPart[] = []
      while (
        paragraph.parts.length > 0 &&
        shouldDrop(paragraph.parts[paragraph.parts.length - 1])
      ) {
        const part = paragraph.parts.pop()
        if (part) removed.push(part)
      }
      for (const part of removed) {
        if (part.type !== 'text') continue
        paragraph.nodes = paragraph.nodes.filter((node) => node !== part.node)
        const value = part.node.nodeValue ?? ''
        if (value && paragraph.text.endsWith(value)) {
          paragraph.text = paragraph.text.slice(0, -value.length)
        }
      }
      if (paragraph.parts.length > 0) kept.push(paragraph)
    }
    paragraphs.length = 0
    paragraphs.push(...kept)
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

  // U-007：整段裸链接不产生段落（原版行为，双侧抓包实证）。
  // 放在段落级过滤之后，避免把「句子里夹一个 URL」误判掉。
  //
  // ⚠️ **第二十六轮收窄（P2 漏译 10/197 = 5.1% 的真因）**：
  // 原版只对**单文本节点**的纯 URL 段落不成段；一旦段落被富文本化
  // （带 `<cN>` 占位符 token）就照常送进引擎。维基信息框里
  // 「`<a class="external free">URL</a>` + `&nbsp;` + 编辑图片」的 `<td>`
  // 有两个文本节点，原版请求体是
  //   `<c0><c1><c2>URL</c2></c1></c0><c3>&nbsp;</c3><c6></c6>`
  // 并产生译文元素；而本项目扫描器拼接 `paragraph.text` 时会丢弃
  // NBSP-only 文本节点 ⇒ 文本退化成纯 URL ⇒ 被 U-007 整段删掉 ⇒ 漏译。
  //
  // 双侧同页抓包（`tools/capture-original-network.mjs --page=u007 --offline`）：
  // | 形态 | 原版请求体 | 原版 td 译文元素 | 我方（修复前） |
  // |---|---|---|---|
  // | `<td>纯文本 URL</td>` | 无 | 0 | 无 / 0 ✅ |
  // | `<td><a>URL</a></td>` | 无 | 0 | 无 / 0 ✅ |
  // | `<td><a>URL</a>+&nbsp;+图片</td>` | **有** | **1** | 无 / 0 ❌ |
  //
  // ⇒ 富文本段落（`nodes.length > 1`）一律保留；单文本节点才按裸 URL 判。
  const withoutBareLinks = paragraphs.filter(
    (paragraph) => paragraph.nodes.length > 1 || !isBareLinkParagraph(paragraph.text),
  )
  paragraphs.length = 0
  paragraphs.push(...withoutBareLinks)

  // 译文落点 = 原版 `VGe()` 的 `commonAncestorContainer`
  // = `GC(flatNodes, commonAncestorContainer, filterRule)`
  // （`entry.js:17540-17544`、`17569`；`mK_2.js:11488-11508`）
  //
  // ⚠️ **F-049（2026-11-16）接线**：此前本项目用
  // 「只按文本节点算的最深公共祖先」算落点，
  // 与原版口径不同 ⇒ 段落含 stayOriginal 元素节点时两侧公共祖先不同
  // （快照矩阵 P2 唯一 1 条落点差异即由此产生，见 ALIGNMENT F-039）。
  // 现在按原版逐字复刻，三处输入全部对齐：
  //
  // ① **flatNodes 构成**（原版 `x()`，`entry.js:17511-17520`）：
  //    **文本节点本身** + **stayOriginal 元素节点本身**。
  //    `x()` 末尾 `p.flatNodes.push(w)` 无条件；`wN()` W:16953 只决定
  //    push 前要不要先 `v()` 切段，**不是入列过滤器**。
  //    ⚠️ 旧的 `elementNodesOf()` 把文本节点换成 `parentElement`，
  //    是本项目的近似，与原版不等价 ⇒ 已删除。
  //
  // ② **上界 `t`**（原版 `GC()` 第二参）：原版 `S(w, A, E)`
  //    （`entry.js:17522-17529`）在切段时把 `commonAncestorContainer`
  //    写成**最近块级容器**（`entry.js:17297-17303`：
  //    `let $ = Y ? G : G.parentElement; … S(p, $, …)`），
  //    且是**覆盖式**语义。本项目最接近的量就是 `findBlockScope()`
  //    的返回值（= 最近块级祖先），即段落创建时的 `scope`。
  //    ⇒ 这里传 `scope`，**不是**全局 `root`，**也不是** `document.body`
  //    （`GC()` 的 `while((i = i.parentNode) && (o.add(i), i !== t))`
  //    ⇒ `t` 自身含在链内、`t` 之上不再上溯）。
  //
  // ③ **回退**（原版 `entry.js:17540-17544`）：`GC()` 返回 null 时
  //    回退为传入的 `commonAncestorContainer`（= `scope`）。
  for (const paragraph of paragraphs) {
    // 段落创建时的 `scope`（= `findBlockScope()` 的返回值 = 原版 `S()`
    // 写入的块级容器）。段落 `parts` 在遍历结束后才齐备，
    // 但 `scope` 在创建时已确定 ⇒ 用它做上界与回退值。
    const scope = paragraph.container
    const flatNodes = flatNodesOf(paragraph)
    paragraph.container = resolveCommonAncestorContainer(flatNodes, scope, scope, {
      atomicBlockSelectors: options.atomicBlockSelectors,
    })
    // 原版形态判据的 display 输入 = `GC()` 结果的计算样式
    // （`entry.js:17574` `display: wee(commonAncestorContainer_1)`；
    // `wee()` = `mK_2.js:11307` `getComputedStyle(e).display`）
    // ⇒ 落点接线后 display 输入同时回到原版口径（F-040）。
    paragraph.inline = isInlineText(paragraph.text, options, displayOf(paragraph.container))
    // `commonAncestorContainer` 与 `container` 现在是**同一个值**
    // （原版亦然：`VGe()` 返回的 `commonAncestorContainer` 就是落点）。
    // 保留该字段是因为动态重扫的稳定窗口判定按原版作用在它上面。
    paragraph.commonAncestorContainer = paragraph.container
  }

  // 强制行内 / 块级覆盖（原版 extraInlineSelectors / extraBlockSelectors）：
  // 它们改的是**段落类型**，渲染形态仍按长度判定
  for (const paragraph of paragraphs) {
    if (
      inlineSet.has(paragraph.container) ||
      [...inlineSet].some((el) => el.contains(paragraph.container))
    ) {
      paragraph.kind = 'inline'
    }
    if (
      blockSet.has(paragraph.container) ||
      [...blockSet].some((el) => el.contains(paragraph.container))
    ) {
      paragraph.kind = 'block'
    }
  }

  // 原版 `paragraphGroupingRules`（v1.35.4，entry.js:23008）：把含多个
  // 导航链接 / 表格单元格的段落按规则二次切分。出厂空 ⇒ 默认零差异。
  if (options.paragraphGroupingRules?.length) {
    const grouped: Paragraph[] = []
    for (const paragraph of paragraphs) {
      const flat: Node[] = paragraph.parts.map((p) => (p.type === 'element' ? p.element : p.node))
      const plan = computeGroupingPlan(flat, [paragraph.container], options.paragraphGroupingRules)
      if (plan.status !== 'split' || !validatePlan(paragraph, plan.plan)) {
        grouped.push(paragraph)
        continue
      }
      for (const group of plan.plan.groups) {
        const parts: ParagraphPart[] = group.flatNodes.map((node) =>
          node.nodeType === 1
            ? { type: 'element' as const, element: node as Element }
            : { type: 'text' as const, node: node as Text },
        )
        grouped.push({
          ...paragraph,
          id: grouped.length,
          text: group.flatNodes.map((n) => n.textContent ?? '').join(''),
          parts,
          nodes: parts.flatMap((part) => (part.type === 'text' ? [part.node] : [])),
          container: paragraph.container,
          commonAncestorContainer: paragraph.container,
        })
      }
    }
    paragraphs.length = 0
    paragraphs.push(...grouped)
  }

  // 原版 `Y9()` 的逐段落门禁（W:21707-21713）：
  // `shouldParseParagraph` 返回 false ⇒ 该段落不翻译（跳过分支），
  // 并按原版走 `onParsed(null)`。**不传回调 ⇒ 行为完全不变**。
  const shouldParseParagraph = options.shouldParseParagraph
  const onParsed = options.onParsed
  const shouldContinue = options.shouldContinue
  if (shouldParseParagraph) {
    const kept: Paragraph[] = []
    for (const paragraph of paragraphs) {
      if (shouldContinue?.() === false) {
        onParsed?.(null)
        continue
      }
      if (!shouldParseParagraph(paragraph).shouldParse) {
        onParsed?.(null)
        continue
      }
      kept.push(paragraph)
      onParsed?.(paragraph)
    }
    paragraphs.length = 0
    paragraphs.push(...kept)
  } else if (onParsed) {
    for (const paragraph of paragraphs) onParsed(paragraph)
  }

  return { paragraphs, matchedSelectors }
}

/** 取元素的 computed display（flex 布局强制行内）。 */
export function displayOf(element: Element): string {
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
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js:17305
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

/**
 * 段落的 **flatNodes**（原版 `GC()` 的输入，逐字复刻）。
 *
 * 原版 `x(w)`（`entry.js:17511-17520`）：
 * ```js
 * function x(w) {
 *     if (!wN(p, w)) {
 *         v();
 *         kN(p);
 *         let A = w.parentNode;
 *         if (A) { S(p, A, A.computedStyle); }
 *     }
 *     p.flatNodes.push(w);          // ← 无条件入列
 * }
 * ```
 * - `x(D)`（TEXT_NODE 分支，`entry.js:17321`）push **文本节点**；
 * - `x(G)`（`Sr(G, stayOriginalSelectors) && !Y` 分支，
 *   `entry.js:17289-17294`）push **元素节点** `G`；
 * - `wN()`（`entry.js:16953-16968`）只决定 push 前要不要先 `v()` 切段，
 *   **不是入列过滤器**（旧的注释把它误读成入列条件，已更正）。
 *
 * ⇒ flatNodes = **文本节点本身 + stayOriginal 元素节点本身**。
 *
 * ⚠️ F-049（2026-11-16）：本函数**取代**了旧的 `elementNodesOf()`
 * （它把文本节点换成 `parentElement`，是本项目的近似，与原版不等价）。
 */
function flatNodesOf(paragraph: Paragraph): Node[] {
  const nodes: Node[] = []
  for (const part of paragraph.parts) {
    nodes.push(part.type === 'element' ? part.element : part.node)
  }
  return nodes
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
function matchedSelectorsMap(root: Element, selectors: string[]): Map<string, Element[]> {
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
