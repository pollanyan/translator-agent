/**
 * 内容脚本入口。
 *
 * 证据：DESIGN §12 —— DOM 落点三层结构、inline/block 判定、状态属性。
 * 参见 docs/DESIGN.md §2（取消）、§12。
 */

import {
  AGENT_MARK_ATTR,
  POSITION_ATTR,
  STATE_ATTR,
  TARGET_INNER,
  TRANSLATION_ONLY_ATTR,
} from '../shared/constants.ts'
// 类型导入会被擦除 —— content 侧不打包 zod（运行时校验只在 background 做）。
import type { GeneralRule, UserSettings } from '../shared/schema/user-settings.ts'
import {
  buildInnerClassList,
  buildTargetWrapper,
  buildTranslationHtml,
  buildWrapperClassList,
} from './renderer.ts'
import {
  collectSourceTextNodes,
  collectTextNodes,
  mapTranslationInPlace,
  restoreInPlace,
  type InPlaceItem,
} from './in-place.ts'
import { isRtl, isSameTargetLang } from '../shared/lang.ts'
import { scanParagraphs, meetsParagraphThreshold, type Paragraph } from './scanner.ts'
import {
  DEFAULT_BATCH_LIMITS,
  groupByKey,
  splitItemsByLimits,
  type BatchLimits,
} from '../shared/batching.ts'
import {
  buildRichHtml,
  buildRichText,
  restoreRichTags,
  restoreRichVariables,
  type RichVariable,
} from './rich-text.ts'
import { detectParagraphLanguages, guessLanguage, pageLanguage } from './source-language.ts'

/**
 * 可见性观察的 rootMargin。
 *
 * 证据：recovery/original-default-config.json → `generalRule.visibleObserverScreens`
 * = `[0, 0, 2, 0]` —— 视口下方 2 屏内的段落算「可见」。
 */
const VISIBLE_ROOT_MARGIN = '0px 0px 200% 0px'

/**
 * 由 `generalRule.visibleObserverScreens` 算观察器的 `rootMargin`。
 *
 * 原版：`generalRule.visibleObserverScreens` = `[0, 0, 2, 0]`
 * （上 / 右 / 下 / 左，单位「屏」）→ 视口下方 2 屏内的段落算可见。
 * 站点规则可以改它（例：twitter 规则设为 `[0,0,0,0]`）。
 */
function visibleRootMargin(screens: number[] | undefined): string {
  if (!screens || screens.length < 4) return VISIBLE_ROOT_MARGIN
  const [top, right, bottom, left] = screens
  return `${top * 100}% ${right * 100}% ${bottom * 100}% ${left * 100}%`
}

/**
 * 批次窗口 —— 攒够多少才发一批可见段落。
 *
 * 证据：recovery/wakaru-unpack/content_main/entry.js:21220-21225
 * ```js
 * const throttleMs = 300;
 * const F9 = 250;
 * const maxWaitMs = 1500;
 * const lO = 6;
 * const uO = 12;      // 术语模式
 * const V9 = 200;     // 术语模式的静默窗
 * ```
 * 释放判据（同文件 entry.js:22978-23019，`XWe`）：
 * ```js
 * let waitMs = Math.max(0, maxWaitMs - o);
 * if (waitMs === 0) return { shouldFlush: true, reason: "max-wait" };
 * if (o >= F9 && queuedCount >= lO) return { shouldFlush: true, reason: "min-items" };
 * return { shouldFlush: false, waitMs: o < F9 ? Math.min(F9 - o, waitMs) : waitMs };
 * ```
 * 即：**攒够 250ms 且 ≥6 段**才发；等不到就 **1500ms 强制发**。
 *
 * ⚠️ 此前我们用固定 120ms 合并 —— 首批往往只有一两段就发出去，
 * 同一句话落在**不同批次**（上下文不同）→ 引擎选词不同
 * （ALIGNMENT U-005，措辞差异的主因）。
 */
const BATCH_MIN_WAIT_MS = 250
const BATCH_MAX_WAIT_MS = 1500
const BATCH_MIN_ITEMS = 6

/**
 * 译文与原文标题之间的分隔符（原版 `titleDelimiters` = `" --- "`）。
 *
 * 证据：recovery/wakaru-unpack/content_main/Se.js（`U4`）、
 *       entry.js:16321（`EGe`：译文 + 分隔符 + 原文）。
 */
const TITLE_DELIMITER = ' --- '

/** 一个段落的渲染记录（模式切换时用来还原 / 重建）。 */
interface ParagraphRender {
  /** 段落对象。 */
  paragraph: Paragraph
  /** 译文文本。 */
  translation: string
  /** 已插入 DOM 的译文容器（in-place 成功时为 null）。 */
  wrapper: Node | null
  /** in-place 改写记录（原文被译文顶替）。 */
  items: InPlaceItem[]
  /** 原文被清空的节点（in-place 失败时的退路）。 */
  cleared: { node: Text; value: string }[]
  /** 是否给公共祖先加过「仅译文」标记与主题类（还原时要撤掉）。 */
  decorated: boolean
}

/**
 * **已翻译的段落容器**（弱引用集合）。
 *
 * 动态重扫时用它判断「这一段是不是已经翻过了」——
 * 段落 id 每轮扫描都会重新编号，不能用 id 判断。
 */
const translatedContainers = new WeakSet<Element>()

/**
 * 当前的「翻译一轮」函数（动态重扫时复用）。
 *
 * `translatePage()` 内部按可见批次翻译；动态重扫拿到新段落时
 * 直接调它即可（同样的准备 → 分组 → 请求 → 渲染流程）。
 */
let currentTranslateRound: ((round: Paragraph[]) => Promise<void>) | null = null

/**
 * 归一化源文本（去掉全部空白）—— 动态重扫去重用。
 */
function normalizeSourceText(text: string): string {
  return text.replace(/\s+/g, '').trim()
}

/**
 * **已翻过的源文本**（归一化后）。
 *
 * 动态重扫时要靠它去重：译文插入后 DOM 结构会变 →
 * 同一段文字**算出来的容器可能变了**（公共祖先不同）→
 * 只靠「容器标记」拦不住 → 同一段会被翻两遍
 * （实测 P2 多译 0.5% → 27.3%，全是同一段翻了两份）。
 */
const translatedTexts = new Set<string>()

/**
 * 把**新出现**的段落交给可见性观察器（动态重扫用）。
 *
 * ⚠️ **不能直接翻**：首轮只翻「视口 + 2 屏」内的内容（原版的延迟渲染），
 * 页面下方/侧边栏的内容是**滚动到才翻**。
 * ⇒ 动态重扫找到的新段落也要走同一条路：登记到观察器 → 进入视口才翻。
 * （否则动态重扫会把整页都翻一遍 → 多译暴涨：实测 P2 多译 0.5% → 71.7%。）
 */
let enqueueForVisibility: ((paragraphs: Paragraph[]) => void) | null = null

/** 当前页面状态。 */
interface PageState {
  settings: UserSettings | null
  /** 正在翻译的段落 id 集合。 */
  pending: Set<number>
  /** **在途**的批次数（请求已发出、译文还没回来）。 */
  inFlight: number
  /** 已翻译的段落 id 集合。 */
  translated: Set<number>
  /** 本次翻译会话的取消控制器。 */
  controller: AbortController | null
  /** 段落索引表。 */
  paragraphs: Paragraph[]
  errorCount: number
  /** 已渲染段落的记录（模式切换时复用）。 */
  renders: Map<number, ParagraphRender>
  /** 当前服务的富文本占位符配置（DESIGN §4.4）。 */
  rich: {
    enableRichTranslate: boolean
    placeholderDelimiters: string[]
    richTag?: string
    richIdName?: string
    richIdSymbol?: string
    /** 该服务是否走 HTML 形态（DESIGN §4.4.2）。 */
    htmlForm: boolean
  } | null
  /** 当前服务的批次限额（DESIGN §2.7）—— 决定发给引擎的段落组成。 */
  batch: BatchLimits | null
  /** 翻译前的页面标题（还原时用）。 */
  originalTitle: string | null
}

const state: PageState = {
  settings: null,
  pending: new Set(),
  inFlight: 0,
  translated: new Set(),
  controller: null,
  paragraphs: [],
  errorCount: 0,
  renders: new Map(),
  rich: null,
  batch: null,
  originalTitle: null,
}

/**
 * 从 background 取设置。
 *
 * 运行时校验（zod）在 background 侧完成（SPEC §5.3），
 * content 侧只消费校验后的结果 —— 避免把 zod 打进 content bundle。
 */
async function loadSettings(): Promise<UserSettings | null> {
  try {
    const response = (await chrome.runtime.sendMessage({
      type: 'config:get',
      payload: {},
    })) as {
      ok?: boolean
      data?: {
        value?: UserSettings
        rich?: PageState['rich']
        batch?: BatchLimits
      }
    }
    if (response?.ok === true && response.data?.value) {
      state.settings = response.data.value
      state.rich = response.data.rich ?? null
      state.batch = response.data.batch ?? null
      return state.settings
    }
  } catch (error) {
    // background 未就绪
  }
  return null
}

/** 设置 `<html>` 上的状态属性。证据：DESIGN §12.6、§12.7。 */
function applyState(mode: 'dual' | 'translation', position: 'before' | 'after'): void {
  document.documentElement.setAttribute(STATE_ATTR, mode)
  document.documentElement.setAttribute(POSITION_ATTR, position)
}

/**
 * 给公共祖先容器打上「仅译文」标记与主题类。
 *
 * 证据：recovery/wakaru-unpack/content_main/entry.js:19859（`wqe()`）
 * ```js
 * t_commonAncestorContainer.setAttribute("data-imt-translation-only", "1");
 * n.push(`${brandId}-target-translation-theme-${r}`);
 * n.push(`${brandId}-target-inner`);
 * ```
 *
 * in-place 模式下译文**没有自己的元素**，主题样式只能落在公共祖先上。
 */
function applyInPlaceDecorations(container: Element, translationClasses: string[]): void {
  container.setAttribute(TRANSLATION_ONLY_ATTR, '1')
  // 本扩展专属的归属标记（仅译文模式没有独立的译文元素，
  // 只能落在公共祖先上）—— 采集器据此区分两侧，见 constants.ts 的说明
  container.setAttribute(AGENT_MARK_ATTR, '1')
  if (!container.classList.contains(TARGET_INNER)) {
    container.classList.add(TARGET_INNER)
  }
  for (const className of translationClasses) {
    if (!container.classList.contains(className)) container.classList.add(className)
  }
}

/** 还原一个段落到「未翻译」状态（模式切换 / 重新翻译前）。 */
function restoreParagraph(render: ParagraphRender): void {
  if (render.items.length > 0) {
    restoreInPlace(render.items)
  }
  for (const item of render.cleared) {
    if (item.node.isConnected) item.node.nodeValue = item.value
  }
  if (render.wrapper?.parentNode) {
    render.wrapper.parentNode.removeChild(render.wrapper)
  }
  if (render.decorated) {
    // 原版 `Z3()` 的 attributeAdjustments / classAdjustments 还原
    const container = render.paragraph.container
    container.removeAttribute(TRANSLATION_ONLY_ATTR)
    container.classList.remove(TARGET_INNER)
  }
  render.wrapper = null
  render.items = []
  render.cleared = []
  render.decorated = false
}

/**
 * 渲染一个段落的译文。
 *
 * **仅译文模式**走原版的 in-place 路径（`ode()`）：译文写回原文的文本节点，
 * 不插入译文元素；配对失败时才退回「插入译文 + 清空原文」。
 */
function renderParagraph(paragraph: Paragraph, translation: string): void {
  const settings = state.settings
  if (!settings) return

  // 标记「这一段已经翻过了」—— 动态重扫靠它跳过已翻过的段落
  // （段落 id 每轮扫描都会重新编号，不能用 id 判断）。
  if (paragraph.container) translatedContainers.add(paragraph.container)

  const rule = settings.generalRule
  // 主题类必须与原版一致（默认 `none`）：
  // 原版译文类名形如 `immersive-translate-target-translation-theme-none`
  const wrapper = buildWrapperClassList({
    inline: paragraph.inline,
    theme: rule.translationTheme,
    translationClasses: rule.translationClasses,
  })
  const inner = buildInnerClassList(rule.translationTheme)

  // 内层三层（kN 的产出）
  const innerHtml = buildTranslationHtml({
    targetWrapperTag: rule.targetWrapperTag,
    classList: wrapper,
    innerClassList: inner,
    html: translation,
    inline: paragraph.inline,
    wrapperPrefix: rule.wrapperPrefix,
    wrapperSuffix: rule.wrapperSuffix,
    translationPosition: settings.translationPosition,
    translationMode: settings.translationMode,
  })

  // 最外层 wrapper（Rt 层，证据：chunk_e2.js 的 e2）
  const html = buildTargetWrapper({
    targetWrapperTag: rule.targetWrapperTag,
    html: innerHtml,
    targetLanguage: settings.targetLanguage,
    rtl: isRtl(settings.targetLanguage),
  })

  // 译文 DOM（先在游离的 template 里构造，必要时才插入）
  //
  // 注意：译文 HTML 可能是**多个顶层节点**——
  // 块级 + smart 前缀时是 `<br/><font outer><font inner>…</font></font>`
  // （`<br/>` 在 wrapper 之前，与原版 `kN` 的 `p.join("")` 行为一致）。
  // 因此必须插入 template 的**全部子节点**，只取 firstElementChild 会丢掉 wrapper。
  const template = document.createElement('template')
  template.innerHTML = html
  const nodes = Array.from(template.content.childNodes)
  if (nodes.length === 0) return

  const container = paragraph.container

  if (settings.translationMode === 'translation') {
    // in-place：译文写回原文文本节点（证据：entry.js:21968 的 `rO()` / 19768 的 `ode()`）
    const targetNodes = collectTextNodes(template.content)
    // 源节点按原版 `nde()`（entry.js:19590）的口径重建：
    // 段落里所有**有内容的**文本节点（含「保留原文」元素内部的），
    // 空白节点跳过、尾部噪声剔除 —— 否则源节点数与译文对不上
    // → `Cqe()` 判「node count mismatch」→ 退化成「插入译文元素」。
    const sourceNodes = collectSourceTextNodes(paragraph.parts)
    const result = mapTranslationInPlace({
      sourceNodes,
      targetNodes,
    })
    if (result.ok) {
      applyInPlaceDecorations(container, rule.translationClasses)
      state.renders.set(paragraph.id, {
        paragraph,
        translation,
        wrapper: null,
        items: result.items,
        cleared: [],
        decorated: true,
      })
      state.translated.add(paragraph.id)
      return
    }
    // 配对失败 → 退路：插入译文元素 + 清空原文（原版的 classic replacement）
    //
    // ⚠️ 诊断日志（D-018 取证用）：
    // 配对失败会静默退路 → 页面上原文与译文并存 → 对比矩阵的
    // 「仅译文模式措辞」指标被它主导。日志让采集器能离线统计失败模式。
    // 前缀固定 `[imt-inplace]`，采集器把它写进结果目录的 console 文件。
    console.log(
      '[imt-inplace]',
      JSON.stringify({
        reason: result.reason,
        sourceCount: sourceNodes.length,
        targetCount: targetNodes.length,
        paragraph: paragraph.text.slice(0, 160),
        // 译文 HTML（原样，用于看标签有没有被还原）
        translation: translation.slice(0, 300),
        // 段落结构：部件类型 + 标签 + 文本片段
        parts: paragraph.parts.map((part) =>
          part.type === 'text'
            ? `text:${JSON.stringify((part.node.nodeValue || '').slice(0, 40))}`
            : `el:${part.element.tagName}:${JSON.stringify((part.element.textContent || '').slice(0, 40))}`,
        ),
        container: paragraph.container.tagName,
        source: sourceNodes.map((node) => (node.nodeValue || '').slice(0, 80)),
        target: targetNodes.map((node) => (node.nodeValue || '').slice(0, 80)),
      }),
    )
    const cleared: { node: Text; value: string }[] = []
    for (const node of sourceNodes) {
      const value = node.nodeValue || ''
      if (!value.trim()) continue
      cleared.push({ node, value })
      node.nodeValue = ''
    }
    const inserted = insertTranslation(container, nodes, settings.translationPosition)
    state.renders.set(paragraph.id, {
      paragraph,
      translation,
      wrapper: inserted,
      items: [],
      cleared,
      decorated: false,
    })
    state.translated.add(paragraph.id)
    return
  }

  const inserted = insertTranslation(container, nodes, settings.translationPosition)
  state.renders.set(paragraph.id, {
    paragraph,
    translation,
    wrapper: inserted,
    items: [],
    cleared: [],
    decorated: false,
  })
  state.translated.add(paragraph.id)
}

/** 把译文节点插入公共祖先容器，返回插入的第一个节点。 */
function insertTranslation(
  container: Element,
  nodes: Node[],
  position: 'before' | 'after',
): Node | null {
  if (nodes.length === 0) return null
  const first = nodes[0]
  const fragment = document.createDocumentFragment()
  fragment.append(...nodes)
  if (position === 'before') {
    // before 模式：原版 `p.reverse().join("")` + `f(html)`，
    // 即 wrapper 在最外层、`<br/>` 在其内 —— 由 buildTranslationHtml 已保证顺序，
    // 这里只需整体插到容器开头。
    container.insertBefore(fragment, container.firstChild)
  } else {
    container.appendChild(fragment)
  }
  return first
}

/** 通知 background 状态变化。 */
async function reportStatus(): Promise<void> {
  try {
    await chrome.runtime.sendMessage({
      type: 'status:changed',
      payload: {
        translated: state.translated.size > 0,
        mode: state.settings?.translationMode ?? 'dual',
        translatedCount: state.translated.size,
        running: state.pending.size > 0 || state.inFlight > 0,
        errorCount: state.errorCount,
      },
    })
  } catch {
    // background 未就绪：忽略
  }
}

/** 请求 background 翻译。 */
async function requestTranslation(
  texts: string[],
  from: string,
  to: string,
): Promise<string[] | null> {
  try {
    const response = await chrome.runtime.sendMessage({
      type: 'translate:with-service',
      payload: { texts, to, from, service: state.settings?.translationService ?? 'bing' },
    })
    if (!response || typeof response !== 'object') return null
    if ('ok' in response && response.ok === true) {
      const data = response.data as { text?: string[] }
      const list = data.text ?? null
      // ⚠️ **条数对不上必须报出来**：内容脚本按**下标**把译文映射回段落
      // （`translations[index]`）→ 引擎少返回几条，批次**尾部**的段落
      // 就拿不到译文 → 页面上表现为「整段漏译」，而且**没有任何报错**。
      // 现象：2026-11-04 Chrome P3-C1 实采，MDN 的第 6～8 节整段没译。
      if (list && list.length !== texts.length) {
        // ⚠️ 用**参数式**调用（不拼字符串）——
        // 模板串会被 semgrep 的 unsafe-formatstring 判成 blocking。
        console.warn(
          '[content] 译文条数与请求条数不符',
          '请求条数',
          texts.length,
          '收到条数',
          list.length,
          '（批次尾部的段落将拿不到译文）',
        )
      }
      return list
    }
    return null
  } catch {
    return null
  }
}

/**
 * 翻译页面标题（原版 `SN()`，entry.js:16327）。
 *
 * - 标题里已经有分隔符 → 认为是已翻译过的，跳过；
 * - 单独发一次请求（原版是独立的一次翻译，force: true）；
 * - 结果写成「译文 --- 原文」（原版 `EGe()` entry.js:16321）。
 */
async function translateTitle(to: string): Promise<void> {
  const original = document.title
  if (!original || original.includes(TITLE_DELIMITER)) return
  const settings = state.settings
  if (!settings) return
  state.originalTitle = original
  const from = guessLanguage(original, pageLanguage(document))
  const translations = await requestTranslation([original], from, to)
  const translated = translations?.[0]
  if (translated && translated.trim() && translated !== original) {
    document.title = `${translated}${TITLE_DELIMITER}${original}`
  }
}

/** 还原页面标题（原版 `gce()`，entry.js:16358）。 */
function restoreTitle(): void {
  if (state.originalTitle) {
    document.title = state.originalTitle
    state.originalTitle = null
  }
}

/** 执行整页翻译。 */
/**
 * 这个节点是否在**我们自己的译文**里面（译文元素 / 仅译文模式标记过的容器）？
 *
 * 用于动态重扫时忽略「我们自己造成的 DOM 变化」。
 */
function isInsideOwnTranslation(node: Node | null): boolean {
  let element: Element | null =
    node instanceof Element ? node : (node?.parentElement ?? null)
  while (element) {
    if (
      element.hasAttribute(AGENT_MARK_ATTR) ||
      element.hasAttribute(TRANSLATION_ONLY_ATTR)
    ) {
      return true
    }
    element = element.parentElement
  }
  return false
}

/**
 * **动态重扫**：页面内容变化后补翻「新出现」的段落。
 *
 * 证据（2026-11-03 实测原版，`tools/probe-dynamic` 本地页 + 3 秒后插入的 `<p>`）：
 * 原版**会**翻译后插入的段落 ⇒ 原版有动态重扫；
 * 我们此前只在触发时扫一次 ⇒ 后出现的内容不翻（ALIGNMENT D-024，未对齐）。
 *
 * 口径：
 * - 观察 `document.body` 的 `childList` / `subtree` / `characterData`；
 * - 变化后**去抖**（`mutationChangeDelay`，默认 500ms）；
 * - 重新扫描，跳过**我们自己**的译文（`skipOwnTranslations`）与
 *   **已经翻过**的容器（`translatedContainers`）→ 只翻新的那些。
 */
async function rescanDynamicContent(
  settings: UserSettings,
  translationArea: 'body' | 'main',
): Promise<void> {
  const round = currentTranslateRound
  if (!round || !state.controller || state.controller.signal.aborted) return
  const rule = settings.generalRule
  const { paragraphs } = scanParagraphs(
    buildScanOptions(document.body, rule, translationArea, {
      // id 偏移：动态这一轮的 id 不能和首轮撞车
      idOffset: state.paragraphs.length + 1,
      // 跳过我们自己的译文（否则会把译文当原文再翻一遍）
      skipOwnTranslations: true,
    }),
  )
  const fresh = paragraphs.filter(
    (paragraph) =>
      paragraph.container &&
      !translatedContainers.has(paragraph.container) &&
      !translatedTexts.has(normalizeSourceText(paragraph.text)),
  )
  if (fresh.length === 0) return
  console.log(`[content] 动态重扫：${fresh.length} 段新内容`)
  // ⚠️ **交给可见性观察器，不直接翻**（原版的延迟渲染）：
  // 首轮只翻「视口 + 2 屏」内的内容，页面其余部分是**滚动到才翻**。
  // 直接翻 ⇒ 整页都被翻一遍 ⇒ 多译暴涨（实测 P2 多译 0.5% → 71.7%）。
  if (enqueueForVisibility) {
    enqueueForVisibility(fresh)
    return
  }
  await round(fresh)
}

/**
 * 装上动态重扫的观察器（翻译会话期间有效）。
 */
function setupDynamicRescan(
  settings: UserSettings,
  translationArea: 'body' | 'main',
  controller: AbortController,
): void {
  const delay = settings.generalRule.mutationChangeDelay ?? 10
  let timer: ReturnType<typeof setTimeout> | null = null
  const observer = new MutationObserver((mutations) => {
    // **忽略我们自己造成的 DOM 变化**（插入译文元素 / in-place 改写文本）
    // → 否则每次翻译完都要白扫一遍整页。
    const external = mutations.some((mutation) => !isInsideOwnTranslation(mutation.target))
    if (!external) return
    if (timer !== null) clearTimeout(timer)
    timer = setTimeout(() => {
      timer = null
      void rescanDynamicContent(settings, translationArea).catch((error) => {
        console.warn('[content] 动态重扫失败：', error)
      })
    }, delay)
  })
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
  })
  controller.signal.addEventListener('abort', () => {
    observer.disconnect()
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
  })
}

/**
 * 扫描选项（`translatePage` 与**动态重扫**共用）。
 *
 * 口径见 DESIGN §12.3 / §12.4；注释随代码一起搬过来。
 */
function buildScanOptions(
  root: Element,
  rule: GeneralRule,
  translationArea: 'body' | 'main',
  extra: { idOffset?: number; skipOwnTranslations?: boolean } = {},
) {
  return {
    root,
    ...extra,

    blockMinWordCount: rule.blockMinWordCount,
    blockMinTextCount: rule.blockMinTextCount,
    paragraphMinTextCount: rule.paragraphMinTextCount,
    paragraphMinWordCount: rule.paragraphMinWordCount,
    // **整页翻译时不套用站点规则的白名单与排除项**（原版 entry.js:19090）：
    // ```js
    // if (e.state.translationArea === "body") {
    //   selectors = [];              // ← 白名单清空
    //   o = [];                      // ← excludeSelectors 清空
    //   excludeSelectorsRegexes = {};
    // }
    // ```
    // `"body"`（整页）才清空白名单与站点规则的排除项 ——
    // 页头 / 页脚 / 导航都照译；默认的 `"main"` 保留它们
    // （原版 `entry.js:19090`，ALIGNMENT D-019）。
    selectors: translationArea === 'body' ? [] : rule.selectors,
    excludeSelectors: [
      ...(translationArea === 'body' ? [] : rule.excludeSelectors),
      ...rule.additionalExcludeSelectors,
    ],
    // **「保留原文」的选择器 = stayOriginalSelectors + additionalStayOriginalSelectors**
    // （原版 entry.js:596039：`stayOriginalTags ∪ stayOriginalSelectors ∪ additionalStayOriginalSelectors`）
    // ⇒ `<kbd>` 等元素当「保留原文」处理（发引擎时是占位符，译后还原），
    // 而不是被 `excludeTags` 整棵跳过。
    stayOriginalSelectors: [
      ...rule.stayOriginalSelectors,
      ...rule.additionalStayOriginalSelectors,
    ],
    extraInlineSelectors: rule.extraInlineSelectors,
    extraBlockSelectors: rule.extraBlockSelectors,
    additionalInlineSelectors: rule.additionalInlineSelectors,
    atomicBlockSelectors: rule.atomicBlockSelectors,
    excludeTags: rule.excludeTags,
    stayOriginalTags: [...rule.stayOriginalTags, ...rule.additionalStayOriginalTags],
    // 「无需翻译」的正则（原版 `generalRule.noTranslateRegexp`，`$d()` mK_2.js:10919）
    noTranslateRegexp: rule.noTranslateRegexp,
    inlineTags: rule.inlineTags,
    allBlockTags: rule.allBlockTags,
    paragraphFirstLetterFontSize: rule.paragraphFirstLetterFontSize,
  }
}

async function translatePage(payload: {
  to?: string
  from?: string
  /** 翻译范围（命令切换时由 background 带上）。 */
  area?: 'body' | 'main'
}): Promise<void> {
  // 每次都重新取配置 —— 切换「整页 / 正文」后配置会变（原版每次都重读）
  const settings = (await loadSettings()) ?? state.settings
  if (!settings) {
    console.warn('[content] 无法获取设置，翻译中止')
    return
  }

  // 取消在途翻译（DESIGN §2.4）
  state.controller?.abort('restarted')
  const controller = new AbortController()
  state.controller = controller
  state.pending.clear()
  state.inFlight = 0
  state.translated.clear()
  translatedTexts.clear()
  state.errorCount = 0

  // 还原上一轮的渲染（in-place 改写的原文必须还原，否则二次翻译会译到译文上）
  for (const render of state.renders.values()) {
    restoreParagraph(render)
  }
  state.renders.clear()

  const to = payload.to ?? settings.targetLanguage
  // 翻译范围：命令带的优先，否则用配置里的（默认 `"main"`，原版 `MG.js:71`）
  const translationArea = payload.area ?? settings.translationArea
  applyState(settings.translationMode, settings.translationPosition)

  // 翻译页面标题（原版 `SN()`）—— 独立的一次请求，不进段落批次。
  // 先还原上一次的标题（原版 `gce()`：取消翻译时 `document.title = W3`），
  // 否则标题里已经有分隔符 → 会被当成「已翻译」而跳过。
  if (settings.generalRule.isTranslateTitle !== false) {
    restoreTitle()
    void translateTitle(to)
  }

  // 扫描段落
  const rule = settings.generalRule
  // 原版扫的是**整个文档**（排除项除外）：generalRule.bodyRule 圈出的
  // 「文章」用于 AI 上下文，不缩小翻译范围（对照实采：原版也译页脚与导航）。
  // 扫描根仍是整页 —— 原版 `"main"` 口径的**正文范围收敛**
  // （`generalRule.bodyRule` → `bodyNode`）依赖它的正文识别算法，
  // 我们只有近似的启发式（`findTranslationRoot()`），实测会漏译
  // （MDN 上少译 40 段）→ 暂不收敛范围，只保留 `"main"` 口径的
  // **规则排除项**（见 ALIGNMENT D-019）。
  const { paragraphs } = scanParagraphs(
    buildScanOptions(document.body, rule, translationArea),
  )
  state.paragraphs = paragraphs

  if (paragraphs.length === 0) {
    await reportStatus()
    return
  }

  // 富文本占位符（DESIGN §4.4）：命中 `stayOriginalSelectors` 的元素
  // 用 token 占位发给引擎，译文回来后还原。
  //
  // 分隔符**始终**取服务配置的 `placeholderDelimiters`
  // （原版 `gc()` mK_2.js:10823 —— 与「是否走 HTML 形态」无关）：
  // 文本形态下「保留原文」的元素同样变成 token。
  const delimiters = state.rich?.placeholderDelimiters ?? []

  // 批次限额（DESIGN §2.7）：单请求字符上限 / 段数上限。
  const limits = state.batch ?? DEFAULT_BATCH_LIMITS

  /**
   * 翻译一轮（一个可见批次）。
   *
   * 流程与原版一致：
   *   1. 逐段判定源语言（检测不出 = `auto`）；
   *   2. 按源语言分组（同组才进同一个请求）；
   *   3. 组内按限额切批；
   *   4. 逐批发给引擎，译文按 DESIGN §12 渲染。
   */
  const translateRound = async (round: Paragraph[]): Promise<void> => {
    const prepared = round
      .map((paragraph) => {
      const rich = buildRichText({ parts: paragraph.parts, delimiters })
      // **HTML 形态**（原版 `t1()` 的 `s.html`，DESIGN §4.4.1）：
      // 原版把段落的 HTML（保留行内标签）发给引擎 ——
      // 抓包实测：`<b id=0>Wikipedi</b> be a free-content …`、
      // `<span><span>15 January 2001</span></span><span>&nbsp;</span>…`。
      // 只有**一个节点**的段落走纯文本（原版 `Ore`：`n.length <= 1` 返回空）。
      const htmlForm =
        state.rich?.htmlForm === true
          ? buildRichHtml({
              parts: paragraph.parts,
              container: paragraph.container,
              delimiters,
              richTag: state.rich.richTag,
              richIdName: state.rich.richIdName,
              richIdSymbol: state.rich.richIdSymbol,
              smallCodeLength: rule.smallCodeLength,
            })
          : { html: '', variables: [], tags: [] }
      const useHtml = htmlForm.html !== ''
      return {
        paragraph,
        text: rich.text,
        // 发给引擎的内容
        sent: useHtml ? htmlForm.html : rich.text,
        variables: useHtml ? htmlForm.variables : rich.variables,
        tags: useHtml ? htmlForm.tags : [],
        useHtml,
      }
      })
      // **段落门槛**（原版 `$d()` → `F0()`，mK_2.js:10919 / 11568）：
      // 判的是 `t1()` 拼出来的、**含占位符 token** 的文本 ——
      // 所以门槛判定必须在**构造完富文本之后**（扫描期还不知道服务的
      // `placeholderDelimiters`）。
      // 例：维基信息框的「PHP」单元格，纯文本只有 3 字符（门槛 4），
      // 但加上 `{0}` token 后是 8 字符 → 原版照译（抓包实测）。
      .filter(
        (item) =>
          meetsParagraphThreshold(item.text, {
            paragraphMinTextCount: rule.paragraphMinTextCount,
            paragraphMinWordCount: rule.paragraphMinWordCount,
          }),
      )

    // 逐段源语言判定（证据：entry.js:24102/24124 —— `languageByLocal`）。
    //
    // ⚠️ **逐段检测出来的语言只用来判「同语言不译」**，
    // **不是请求的 `from`** —— 原版的 `s2()`（`entry.js:745812` 起）：
    // ```js
    // let b = RS();                        // 客户端检测的**页面语言**
    // if (r.isDetectParagraphLanguage) { b = "auto"; }
    // t.languageByLocal  = p;              // 逐段本地检测（只用于同语言判定）
    // t.languageByClient = b;              // 请求用的 from
    // ```
    // 而 `isDetectParagraphLanguage = rule.detectParagraphLanguage || state.isDetectParagraphLanguage`
    // —— **`generalRule.detectParagraphLanguage` 默认 false**
    // （`recovery/original-default-config.json`；只有 twitter/reddit 等个别站点规则开）。
    //
    // ⇒ **原版默认整页一个 `from`**；我们此前把「逐段检测的语言」当**分组键**
    // ⇒ 整页被拆成 N 个语言组（例：python 文档的语言下拉框 22 个选项 → 22 个语言组）
    // ⇒ 请求数暴增 ⇒ **被引擎限流**（实测 Chrome P1-C2：有 12 批 Bing 请求
    // `httpError` ⇒ 那些段落**一个都没译** ⇒ 报成「多译 + 措辞差异」）。
    const detected = await detectParagraphLanguages(
      prepared.map((item) => item.text),
      settings,
    )

    // 请求用的 `from` = **用户指定的源语言**（默认 `auto`）——
    // 原版的 `RS()`（`mK_2.js:77542`）返回的就是**用户设置**：
    // ```js
    // export function xa(e) { _S = e; }             // 用户指定的源语言
    // export function xr() { if (_S !== "auto") return _S; return mZ; }   // 页面语言
    // export function RS() { return _S; }           // ← languageByClient
    // ```
    // 而 `s2()` 里 `if (r.isDetectParagraphLanguage) { b = "auto"; }`
    // ⇒ **无论开不开逐段检测，请求的 `from` 都是同一个值**
    // ⇒ **整页一个分组**（`Y$` 按 `${from}->${to}` 分组 ⇒ 只有一组）。
    //
    // ⚠️ 我们此前把**逐段检测的语言**当分组键 ⇒ 整页被拆成 N 个语言组
    // ⇒ 请求数暴增 ⇒ 被引擎限流（实测 P1-C2 有 12 批 Bing `httpError`
    // ⇒ 那些段落一个都没译 ⇒ 报成「多译 + 措辞差异」）。
    const userFrom = payload.from ?? settings.sourceLanguage ?? 'auto'
    const requestFrom = rule.detectParagraphLanguage === true ? 'auto' : userFrom
    const froms = prepared.map(() => requestFrom)

    // **同语言段落不翻译**（原版 `s2()` entry.js:24036 → `Yr()` mK_2.js:9815）：
    // 源语言与目标语言相同 → 直接跳过。
    // 例：`developer.chrome.google.cn` 是中文站，原版只译那 18 段非中文内容；
    // 我们此前照译整页 → 「多译」71%。
    // ⚠️ 判「同语言」用的是**逐段检测**的语言（`languageByLocal`），
    // 不是请求的 `from` —— 原版如此。
    const usable = prepared
      .map((item, index) => ({ ...item, from: detected[index], requestFrom: froms[index] }))
      .filter(
        (item) =>
          !isSameTargetLang(item.from, to, {
            ignoreZhCNandZhTW: rule.ignoreZhCNandZhTW === true,
          }),
      )

    // 按源语言分组（证据：`Y$` mK_2.js:9666 —— 按 `${from}->${to}` 分组）。
    // 按**请求用的 `from`** 分组（原版 `Y$` mK_2.js:260475：按 `${from}->${to}` 分组，
    // 这里的 `from` 是 `languageByClient`，不是逐段检测的语言）
    const groups = groupByKey(usable, (item) => item.requestFrom)

    for (const group of groups) {
      // 组内按限额切批（证据：`Y$` mK_2.js:9660 + 抓包实测 1800 字符 / ≤50 段）。
      // **批次组成必须与原版一致** —— 同一引擎在两种上下文里措辞不同。
      const batches = splitItemsByLimits(group, (item) => item.text.length, limits)
      for (const batch of batches) {
        if (controller.signal.aborted) return
        const texts = batch.map((item) => item.sent)
        const from = batch[0].requestFrom

        const translations = await requestTranslation(texts, from, to)
        if (!translations) {
          state.errorCount += batch.length
          continue
        }
        batch.forEach((item, index) => {
          const translation = translations[index]
          if (typeof translation === 'string' && translation) {
            const html = restoreRichVariables(item.variables, translation, delimiters)
            // HTML 形态：译文是 HTML，与原文的「相同」判定要按纯文本比
            if (item.useHtml) {
              // 标签属性还原（原版 `Hre()`：`<a id=2>` → `<a href=…>`；
              // `richTag` 形态走 `zre()`：`<c2>` → `<a href=…>`）
              const restored = restoreRichTags(html, item.tags, {
                richTag: state.rich?.richTag,
                richIdName: state.rich?.richIdName,
              })
              const plain = restored.replace(/<[^>]*>/g, '')
              if (plain.trim() === item.paragraph.text.trim()) return
              renderParagraph(item.paragraph, restored)
              return
            }
            // **译文与原文相同 → 不产生译文元素**（原版行为）。
            //
            // 证据：本地夹具探针实测（原插件 v1.34.4）——
            // 原文 "GitHub" / "Python 3" / "北京" / "JavaScript" / "ABCD" / "123" ……
            // 引擎返回的译文与原文相同，原版**不插入译文元素**（页面保持原样）。
            // 这也是对比测试「回声」指标（我方译文 == 原文）的来源。
            if (html.trim() === item.text.trim()) return
            renderParagraph(item.paragraph, html)
          } else {
            state.errorCount += 1
          }
        })
        await reportStatus()
      }
    }
  }
  // 动态重扫复用同一套流程（准备 → 分组 → 请求 → 渲染）
  currentTranslateRound = translateRound

  /**
   * 可见性驱动的增量翻译。
   *
   * 证据：recovery/original-default-config.json → `generalRule.visibleObserverScreens`
   *       = `[0, 0, 2, 0]`（视口下方 2 屏内的段落算「可见」）
   * 抓包实测（tools/capture-original-network.mjs，300 段的长页面）：
   *   原版首轮只发了 **79 段**（视口 + 2 屏），其余随滚动补齐；
   *   每一轮里的段落是 **DOM 顺序**。
   *
   * 此前本项目是「整页一次性、按视口重排」——既与原版的请求组成不同，
   * 也让双方发给引擎的段落集合不一致（措辞差异指标的直接成因）。
   */
  /**
   * 观察目标：容器**没有面积**时，向上最多找 3 层第一个有面积的祖先。
   *
   * 零面积的目标不参与 IntersectionObserver 的相交判定 → 永远不会报
   * 「相交」→ 那段永远不译。
   * 实测（python 文档站）：`<option>` 的 rect 是 0×0 → 它的段落
   * （语言/版本下拉框的 22 个选项）全部没译 —— 原版译了
   * （原版按「容器分组」遍历，`<select>` 有面积 → 其中的 `<option>` 一并译）。
   *
   * ⚠️ **最多 3 层**：不能一路找到页面级祖先 ——
   * MDN 文档站侧边栏（折叠状态）整条链都是 0×0，一路往上会找到
   * 页面主容器（有面积）→ 侧边栏的几十个链接被一起译（实测多译 94 段），
   * 而原版不译（它们的容器一直是 0×0）。
   * 3 层刚好覆盖「`<option>` → `<select>`」这种**控件内部**的情况。
   */
  const observationTarget = (container: Element): Element => {
    const rect = container.getBoundingClientRect()
    if (rect.width > 0 && rect.height > 0) return container
    let element: Element | null = container.parentElement
    for (let depth = 0; depth < 3 && element; depth += 1) {
      const parentRect = element.getBoundingClientRect()
      if (parentRect.width > 0 && parentRect.height > 0) return element
      element = element.parentElement
    }
    return container
  }

  const byContainer = new Map<Element, Paragraph[]>()
  for (const paragraph of paragraphs) {
    // 标记「这一段已经登记进观察器」——
    // 动态重扫据此跳过它，否则**同一段会被登记两次 → 翻两遍**
    // （实测：P2 多译 0.5% → 27.3%，全是同一段翻了两份）。
    if (paragraph.container) translatedContainers.add(paragraph.container)
    const target = observationTarget(paragraph.container)
    const bucket = byContainer.get(target)
    if (bucket) {
      bucket.push(paragraph)
    } else {
      byContainer.set(target, [paragraph])
    }
  }

  // **动态重扫的入口**：把新段落登记进观察器（进入视口才翻）
  enqueueForVisibility = (fresh: Paragraph[]): void => {
    for (const paragraph of fresh) {
      if (!paragraph.container) continue
      const target = observationTarget(paragraph.container)
      const bucket = byContainer.get(target)
      if (bucket) {
        bucket.push(paragraph)
      } else {
        byContainer.set(target, [paragraph])
        observer.observe(target)
      }
    }
  }

  const queued = new Set<number>()
  const waiting: Paragraph[] = []
  /** 当前批次的第一段入队时刻（原版 `startedAt`，`XWe` 的 `o`）。 */
  let batchStartedAt = 0
  let flushTimer: ReturnType<typeof setTimeout> | null = null
  let running = false

  const flush = async (): Promise<void> => {
    if (flushTimer !== null) {
      clearTimeout(flushTimer)
      flushTimer = null
    }
    if (running) {
      // ⚠️ 正在发送时又来了一批 → **不能直接丢**（旧实现就是在这里丢的：
      // 定时器被清掉、又没人重新安排 → 剩下的段落永远发不出去，
      // 页面只翻译了首屏那几段）。重新排一次，等这轮发完再发。
      scheduleFlush()
      return
    }
    if (waiting.length === 0) return
    running = true
    try {
      while (waiting.length > 0) {
        const round = waiting.splice(0, waiting.length)
        for (const item of round) state.pending.delete(item.id)
        // DOM 顺序（证据：抓包实测 —— 请求里的段落就是 DOM 顺序）
        round.sort((a, b) => a.id - b.id)
        if (controller.signal.aborted) return
        state.inFlight += 1
        try {
          await translateRound(round)
        } finally {
          state.inFlight -= 1
        }
      }
    } finally {
      running = false
    }
  }

  /**
   * 安排下一批发送（原版 `XWe` 的释放判据）。
   *
   * - 已过 250ms 且攒够 6 段 → 立刻发（`min-items`）；
   * - 已过 1500ms → 强制发（`max-wait`）；
   * - 否则等到「250ms 攒够」或「1500ms 上限」 whichever 先到。
   */
  const scheduleFlush = (): void => {
    if (flushTimer !== null) return
    if (waiting.length === 0) return
    const elapsed = Date.now() - batchStartedAt
    const remaining = Math.max(0, BATCH_MAX_WAIT_MS - elapsed)
    // ⚠️ 一律走定时器，**不直接调 `flush()`** ——
    // `flush()` 在「正在发送」时会回头调 `scheduleFlush()`，
    // 直接调用会变成无限递归。
    let delay: number
    if (remaining === 0) {
      delay = 0 // max-wait：强制发
    } else if (elapsed >= BATCH_MIN_WAIT_MS && waiting.length >= BATCH_MIN_ITEMS) {
      delay = 0 // min-items：攒够了
    } else {
      delay =
        elapsed < BATCH_MIN_WAIT_MS
          ? Math.min(BATCH_MIN_WAIT_MS - elapsed, remaining)
          : remaining
    }
    flushTimer = setTimeout(() => {
      flushTimer = null
      void flush()
    }, delay)
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        const list = byContainer.get(entry.target as Element)
        if (!list) continue
        for (const paragraph of list) {
          if (queued.has(paragraph.id)) continue
          queued.add(paragraph.id)
          // **登记进「待发」集合** —— `running` 状态靠它
          // （`state.pending` 以前从没被写入过 ⇒ `running` 恒为 false
          //  ⇒ 采集器以为「翻译完了」→ 提前收工 → 采到半张页面
          //  ⇒ 报出假的漏译。实测 Chrome P3-C1：MDN 第 6～8 节整段没译，
          // 换个时段重采又变成第 10～12 节没译 —— 典型的竞态）。
          state.pending.add(paragraph.id)
          // 标记「这一段已经排进队列」——
          // 动态重扫据此跳过它，否则**同一段会被翻两遍**
          // （实测：P2 多译 0.5% → 33.4%，全是同一段翻了两份）。
          if (paragraph.container) translatedContainers.add(paragraph.container)
          translatedTexts.add(normalizeSourceText(paragraph.text))
          if (waiting.length === 0) batchStartedAt = Date.now()
          waiting.push(paragraph)
        }
      }
      scheduleFlush()
    },
    { rootMargin: visibleRootMargin(rule.visibleObserverScreens), threshold: 0 },
  )

  try {
    for (const target of byContainer.keys()) {
      observer.observe(target)
    }
    // 等首轮观察回调落地
    await new Promise((resolve) => setTimeout(resolve, BATCH_MIN_WAIT_MS * 2))
    await flush()
  } catch (error) {
    console.warn('[content] 可见性翻译失败：', error)
  }

  // **观察器要活到会话结束**：滚动时新进入视口的段落随滚动补齐
  // （原版的 `visibleObserverScreens` 增量翻译）。
  // 会话被取消（重新翻译 / 切模式）时再断开。
  controller.signal.addEventListener('abort', () => {
    observer.disconnect()
    if (flushTimer !== null) {
      clearTimeout(flushTimer)
      flushTimer = null
    }
    if (enqueueForVisibility) enqueueForVisibility = null
    currentTranslateRound = null
  })

  await reportStatus()

  // **动态重扫**：页面内容变化后补翻新出现的段落（原版有，见 ALIGNMENT D-024）。
  setupDynamicRescan(settings, translationArea, controller)
}

/**
 * 切换翻译模式：还原到「未翻译」状态后按新模式重渲染。
 *
 * 证据：recovery/wakaru-unpack/content_main/entry.js:21996（`PWe` 状态机）
 * - `translation->dual`：先 `Z3()` 还原 in-place 改写的文本，再把译文元素放回；
 * - `dual->translation`：走 `rO()` —— 成功则 in-place，失败则经典替换。
 */
function switchMode(mode: 'dual' | 'translation'): void {
  if (!state.settings) return
  state.settings.translationMode = mode
  applyState(mode, state.settings.translationPosition)

  for (const render of state.renders.values()) {
    restoreParagraph(render)
    renderParagraph(render.paragraph, render.translation)
  }
}

/** 消息监听（来自 background 的指令）。 */
chrome.runtime.onMessage.addListener((raw) => {
  const message = raw as { type?: string; payload?: Record<string, unknown> }
  switch (message.type) {
    case 'translate:start':
      void translatePage(message.payload as { to?: string; from?: string })
      return false
    case 'mode:changed': {
      const mode = message.payload?.mode
      if (mode === 'dual' || mode === 'translation') {
        if (state.settings) {
          switchMode(mode)
        }
      }
      return false
    }
    default:
      return false
  }
})

/** 初始化。 */
void (async () => {
  const settings = await loadSettings()
  if (settings) {
    applyState(settings.translationMode, settings.translationPosition)
  }
})()
