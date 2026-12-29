/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * 内容脚本入口。
 *
 * 证据：DESIGN §12 —— DOM 落点三层结构、inline/block 判定、状态属性。
 * 参见 docs/delivery/DESIGN.md §2（取消）、§12。
 */

import {
  AGENT_MARK_ATTR,
  POSITION_ATTR,
  STATE_ATTR,
  TARGET_INNER,
  TARGET_WRAPPER,
  TRANSLATION_DIR_ATTR,
  TRANSLATION_ONLY_ATTR,
  TRANSLATED_PARA_ATTR,
  OWN_MUTATION_ATTR,
  STORAGE_KEYS,
} from '../shared/constants.ts'
// 类型导入会被擦除 —— content 侧不打包 zod（运行时校验只在 background 做）。
import type { GeneralRule, UserSettings } from '../shared/schema/user-settings.ts'
import { buildChromeGuardCss } from './chrome-guard-css.ts'
import {
  buildInnerClassList,
  buildTargetWrapper,
  buildBlockStyle,
  buildFontStyle,
  buildTranslationHtml,
  buildWrapperClassList,
  themeClassNames,
} from './renderer.ts'
import {
  applyInPlaceOwnMarks,
  collectRootNodes,
  collectSourceTextNodes,
  collectTextNodes,
  mapTranslationInPlace,
  removeRootNodes,
  restoreInPlace,
  restoreInPlaceOwnMarks,
  restoreRootNodes,
  unwrapTranslationHeadings,
  type InPlaceItem,
  type RemovedRootNode,
} from './in-place.ts'
import { isRtl, isSameTargetLang, normalizeLangCode } from '../shared/lang.ts'
import { resolveAccuratePreset } from '../shared/accurate-config.ts'
import {
  buildParagraphCacheEnv,
  queryParagraphCache,
  setParagraphCache,
} from './paragraph-cache.ts'
import {
  maybeApplyDualUnlock,
  normalizeMixedModeConfig,
  resolveParagraphTranslationMode,
} from './mixed-mode.ts'
import {
  consumePageTranslationWarmup,
  startPageTranslationWarmup,
  stopPageTranslationWarmup,
} from './page-warmup.ts'
import { resolveParagraphTheme } from '../shared/lang-family.ts'
import {
  matchUrlAndSelectorPattern,
  matchUrlPattern,
  type UrlAndSelectorPattern,
} from '../shared/url-pattern.ts'
import {
  isAlwaysTranslateUrl,
  isNeverTranslateUrl,
  resolveSourceLanguageForUrl,
  resolveTranslationMode,
} from '../shared/site-url-pattern.ts'
import { shouldSkipSegment } from './same-lang-filter.ts'
import { languageLabel, matchLanguagePattern } from '../shared/languages.ts'
import { additionalExcludeSelectorsForArea, excludeTagsForArea } from './scan-rule.ts'
import { bindTouchShortcuts, type TouchBinding, type TouchCommand } from './touch-shortcuts.ts'
import { isMacPlatform, shortcutCompareKey, shortcutFromKeyboardEvent } from '../shared/shortcut.ts'
import { escapeHtml } from '../shared/text.ts'
import {
  rememberInitialTheme,
  resolveMaskTargetTheme,
  type MaskToggleMemory,
} from './mask-toggle.ts'
import { applyRootThemeToggle } from './mask-toggle-dom.ts'
import { transformPreTagNewLines } from './pre-newline.ts'
import {
  createBlockJudge,
  displayOf,
  isHiddenElement,
  scanParagraphs,
  type Paragraph,
} from './scanner.ts'
import { decideParagraphPrefilter } from './paragraph-prefilter.ts'
import {
  createPartAccumulator,
  DEFAULT_BATCH_LIMITS,
  groupByKey,
  splitItemsByLimits,
  splitSentenceParts,
  type BatchLimits,
} from '../shared/batching.ts'
import {
  applyExcludeRegexps,
  buildRichHtml,
  buildRichText,
  escapePlainTranslation,
  isInlineByOriginalText,
  originalShapeText,
  restoreRichTags,
  restoreRichVariables,
} from './rich-text.ts'
import { detectLocalLanguages } from './source-language.ts'
import { detectPageLanguage } from './page-language.ts'
import {
  delay,
  mainFrameText,
  waitForDomReady,
  waitForMainFrameText,
  waitForSelectors,
} from './page-init-gate.ts'
import { applyPreTranslateLimiter } from './pre-translate-limiter.ts'
import {
  clearAllLoading,
  clearLoadingByIds,
  LOADING_ATTR,
  resetLoadingServed,
  showLoadingFor,
} from './loading.ts'
import { isOwnNode } from './own-nodes.ts'
import {
  applyInitialGlobalAttributes,
  buildAsideFilterRule,
  type ExcludeRegexpTable,
  type GlobalAttributeTable,
} from './exclude-regexps.ts'
import { buildMutationIgnoreSelectors } from './mutation-filter.ts'
import { insertAtAnchor, resolveInsertAnchor } from './dom-insert.ts'
import {
  applyBatchGlobalAttributes,
  injectRuleStyles,
  type GlobalStyleTable,
} from './style-inject.ts'
import { createDynamicRescan } from './dynamic-rescan.ts'
import { clearPageStateAttributes, resetSessionState } from './cancel.ts'
import {
  decideUrlChangeAction,
  isUrlChanged,
  shouldRestartAfterUrlChange,
  urlChangeDebounceMs,
  urlChangeEnabled,
} from './url-rule-watch.ts'
import { visibleRootMargin as viewportRootMargin, type ViewportConfig } from './viewport-margin.ts'
import { deferredRender, paragraphForDeferredRender } from './deferred-render.ts'
import { createIgnoredElementWatcher } from './ignored-elements.ts'
import { readFrameGuardContext, shouldSkipInvisibleFrame } from './content-guard.ts'
import { showSameLangToast } from './same-lang-toast.ts'
import { contentText, contentTextWithArg } from './locale-messages.ts'
import {
  handleExtensionContextInvalidated,
  isExtensionContextAlive,
  isExtensionContextInvalidatedError,
  setExtensionContextInvalidatedCleanup,
} from './extension-context.ts'
import {
  createDefaultTermLibrary,
  DEFAULT_TERM_LIBRARY_ID,
  sortTermLibraries,
  type TermLibrary,
} from '../shared/term-catalog.ts'
import { showToast } from './toast.ts'
import { createErrorReporter, type ErrorReporter } from './error-report.ts'
import { closeErrorModal, loadErrorModalLocale, showErrorModal } from './error-modal.ts'
import { loadInlineErrorLocale } from './error-inline.ts'
import { createInlineError } from './error-inline.ts'
import {
  mountMouseHover,
  toggleDirectOnHover,
  unmountMouseHover,
  type MouseHoverDeps,
} from './mouse-hover/index.ts'
import { isHoverExcludedNode } from './mouse-hover/locate.ts'
import {
  invalidateSelectionCaches,
  loadSelectionLocale,
  mountSelectionTranslation,
  triggerSelectionTranslation,
  unmountSelectionTranslation,
  buildSourceRecoveryPrompts,
  parseSourceRecoveryTerm,
  type SelectionDeps,
  type SelectionRule,
  type TranslatedParagraphInfo,
} from './selection/index.ts'
import { hideManualTermCard, showManualTermCard } from './article-terminology/manual-card.ts'

/**
 * 2026-11-17 按需注入的防重复哨兵；2026-12-22 改为「接管」语义。
 *
 * background 在 content 不可达时会 `scripting.executeScript` 注入 content.js：
 * - 扩展重新加载后，旧页面里的旧 content script 仍占着 `__imtAgentContentLoaded`，
 *   但它的 `chrome.runtime` 已失效（Extension context invalidated）。此前新副本看到
 *   标记就直接跳过 ⇒ 页面永远没有可用监听器。
 * - 现在新副本先调用旧实例暴露的清理函数（卸载旧 DOM / 消息监听），再接管初始化；
 *   旧版本没有清理函数时也照样接管，避免被旧标记卡死。
 * 两个标记都在同一 isolated world 的 globalThis 上（executeScript 与 manifest 注入共享）。
 */
const CONTENT_LOADED_FLAG = '__imtAgentContentLoaded'
const CONTENT_CLEANUP_FLAG = '__imtAgentContentCleanup'
const previousContentCleanup = (globalThis as Record<string, unknown>)[CONTENT_CLEANUP_FLAG]
if (typeof previousContentCleanup === 'function') {
  try {
    ;(previousContentCleanup as () => void)()
  } catch {
    // 旧实例清理失败不阻塞新实例接管
  }
}
// 旧实例上下文失效时弹出的「刷新页面」提示会挡住新实例的翻译结果；
// 新实例接管后移除它（页面刷新时本来也没有该节点）。
try {
  closeErrorModal()
} catch {
  // document 尚不可用时忽略
}
;(globalThis as Record<string, unknown>)[CONTENT_LOADED_FLAG] = true
;(globalThis as Record<string, unknown>)[CONTENT_CLEANUP_FLAG] = teardownContentInstance
/** 每个实例都接管；旧实例已在上方清理（若其版本支持清理）。 */
const isPrimaryContentInstance = true

/**
 * 拆除当前 content 实例的全部监听与页面内 UI。
 * 供「新副本接管」与「扩展上下文失效」两条路径复用；必须幂等。
 */
function teardownContentInstance(): void {
  try {
    chrome.runtime.onMessage.removeListener(handleRuntimeMessage)
  } catch {
    // 上下文已失效时 removeListener 可能抛错
  }
  // 单测/页面销毁后异步初始化收尾可能才走到这里（document 已不存在）：
  // DOM 清理全部依赖 document，缺失时只移除监听并清标记，避免在事件回调里
  // 抛出 ReferenceError（会变成 uncaughtException）。
  if (typeof document !== 'undefined') {
    try {
      unmountSelectionTranslation()
    } catch {
      // ignore
    }
    try {
      unmountMouseHover()
    } catch {
      // ignore
    }
    try {
      unmountTouchShortcuts()
    } catch {
      // ignore
    }
    try {
      contextMenuSelectionSyncCleanup?.()
    } catch {
      // ignore
    }
    try {
      recordedShortcutsCleanup?.()
    } catch {
      // ignore
    }
    try {
      interactiveConfigSyncCleanup?.()
    } catch {
      // ignore
    }
    try {
      cancelPageTranslation()
    } catch {
      // ignore
    }
    try {
      stopPageTranslationWarmup()
    } catch {
      // ignore
    }
  }
  try {
    delete (globalThis as Record<string, unknown>)[CONTENT_LOADED_FLAG]
    delete (globalThis as Record<string, unknown>)[CONTENT_CLEANUP_FLAG]
  } catch {
    // ignore
  }
}

setExtensionContextInvalidatedCleanup(teardownContentInstance)

/**
 * 消息监听器**尽早注册**（放在这里、由文件末尾的 `handleRuntimeMessage()` 承接）。
 *
 * 为什么不能等到文件末尾再注册：`content:ping` 决定 popup 显示「能翻」还是
 * 「插件未能连接当前页面，请刷新页面重试」。`content.js` 是 400KB+ 的单文件
 * IIFE，若模块求值 / 初始化过程中任何一处抛错（页面状态异常时确实会发生），
 * 监听器就永远注册不上 ⇒ 脚本明明在页面里，却回「未连接」，用户被迫刷新。
 * 函数声明会提升，运行期才执行 ⇒ 这里注册是安全的。
 */
chrome.runtime.onMessage.addListener(handleRuntimeMessage)

/**
 * 段落入队观察器的 rootMargin 由 `generalRule.visibleObserverScreens` 推导。
 *
 * 证据：`content_main.js` @2371183 `yge()`：
 * `joe(e,e.rawUserConfig).map(n=>n*globalThis.innerHeight+"px").join(" ")`。
 * 出厂 `[0,0,2,0]` ⇒ `"0px 0px <2*innerHeight>px 0px"`，即**下方两屏**
 * （按视口高度，不是宽度）。抓包实测原版首轮只发 79 段（视口 + 2 屏）。
 *
 * ⚠️ 此前写成 `0px 0px 200% 0px` 是错的：IntersectionObserver 的百分比
 * 一律按 root **宽度**解析，宽屏下等于 3 屏以上 ⇒ 我方多翻了原版
 * 从未入队的页脚段落（P3 / P4 多译）。详见 `viewport-margin.ts`。
 */
function visibleRootMargin(rule: GeneralRule): string {
  return viewportRootMargin({ visibleObserverScreens: rule.visibleObserverScreens })
}

/** 原版 `W9()` 的配置入参（`r5` / `zoe` 读的就是这几个字段）。 */
function deferredViewportConfig(settings: UserSettings): ViewportConfig {
  // ⚠️ `enableDeferredRender` / `deferredRenderRootMargin` 在
  // `generalRuleSchema`（user-settings.ts @227-230），不在顶层；
  // schema 是 looseObject ⇒ 取出来的类型是 unknown，显式收窄。
  const rule = settings.generalRule
  const margin = rule?.deferredRenderRootMargin
  const enabled = rule?.enableDeferredRender
  return {
    visibleObserverScreens: rule?.visibleObserverScreens,
    deferredRenderRootMargin: typeof margin === 'string' ? margin : undefined,
    enableDeferredRender: typeof enabled === 'boolean' ? enabled : undefined,
  }
}

/**
 * 当前这一轮翻译是否为「立即到页尾」（`translatePage({toPageEnd:true})`）。
 * 原版 `SC(e)` 在 `state.translationStartMode === "immediate"` 时
 * 同时关闭延迟渲染登记（译文 wrapper + loading），否则译文会被先藏成
 * `display:none`，直到滚进视口才显示 —— 「立即翻译到页尾」名不副实。
 */
let activeTranslateImmediateStart = false

/** 原版 `SC(e)` 的「是否启用延迟渲染」门禁。 */
function isDeferredRenderAllowed(settings: UserSettings): boolean {
  if (activeTranslateImmediateStart) return false
  return effectiveTranslationStartMode(settings) !== 'immediate'
}

/**
 * 原版 `W9(e,t,n)` @2311229：译文 wrapper 插入后先 `display:none`，
 * 等 `DWe(t)` 算出的观察目标进入 `deferredRenderRootMargin` 视口再恢复。
 *
 * 只注册 `insertTranslation()` 返回的第一个元素（即 `state.renders` 里
 * 记录的 wrapper）——它与 `restoreParagraph()` 的注销对象一一对应，
 * 不会在 Bc 里留下无人认领的节点。in-place 成功路径**不注册**
 * （原版 `rO(s)===!0` 分支直接 return，没有 `W9` 调用）。
 */
function registerDeferredWrapper(
  paragraph: Paragraph,
  node: Node | null,
  settings: UserSettings,
): void {
  if (!node || node.nodeType !== 1) return
  if (!isDeferredRenderAllowed(settings)) return
  deferredRender.register(
    paragraphForDeferredRender(paragraph),
    node as HTMLElement,
    deferredViewportConfig(settings),
  )
}

/**
 * 批次窗口 —— 攒够多少才发一批可见段落。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js:21220-21225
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
 * 翻译批次的并发上限（对齐原版 getDefaultConcurrencyLimit()=200，
 * background/entry.js:26679-26681）。
 *
 * 原版把所有批次作为任务 push 数组后 Promise.allSettled 并发，默认并发
 * 200（几乎不限）⇒ 长页几十批一轮全部发出，这就是「很多圈圈在转」。
 * 本项目因对比采集对齐切批在 content 侧；此前默认并发 6（我自作主张的
 * 保守值）⇒ 25 批要 4~5 轮串行，慢一个数量级（用户 gpe.wikipedia +
 * MiniMax 实测）。按 CLAUDE.md 铁律以原版为准：默认 200，服务配置的
 * concurrencyLimit 可覆盖；partAccumulator 按 index 落位支持乱序返回。
 */
const BATCH_CONCURRENCY = 200

/**
 * 首批翻译前等待「智能提取术语」的上限（毫秒）。
 *
 * 提取与正文翻译并行启动；首批真正发请求前最多等这么久，超过就直接发
 * （术语仍会作用于后续批次）。等待期间 loading 已插入 ⇒ 用户能看到转圈，
 * 不会像「先 await 提取」那样表现为按钮失效。
 */
const ARTICLE_TERMS_WAIT_MS = 2500

/** 带上限的并发 map（结果按输入 index 归位）。 */
async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length)
  let next = 0
  const concurrency = Math.max(1, Math.min(limit, items.length))
  const runners = Array.from({ length: concurrency }, async () => {
    while (next < items.length) {
      const index = next++
      results[index] = await worker(items[index], index)
    }
  })
  await Promise.all(runners)
  return results
}

/**
 * 译文与原文标题之间的分隔符（原版 `titleDelimiters` = `" --- "`）。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/Se.js（`U4`）、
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
  /** in-place 失败时按原版 `os()` 摘除的原文 rootNodes（切回双语/原文时插回）。 */
  removed: RemovedRootNode[]
  /** 是否给公共祖先加过「仅译文」标记与主题类（还原时要撤掉）。 */
  decorated: boolean
  /** in-place 时给公共祖先加过的类名（原版 `Z3()` 的 classAdjustments，还原时撤掉）。 */
  decoratedClasses: string[]
  /** 混合模式自动解锁样式的还原函数（原版 `B$`/`O$`，还原段落时恢复原样式）。 */
  dualUnlockCleanup?: (() => void) | null
}

/**
 * **已翻译的段落容器**（弱引用集合）。
 *
 * 动态重扫时用它判断「这一段是不是已经翻过了」——
 * 段落 id 每轮扫描都会重新编号，不能用 id 判断。
 */
let translatedContainers = new WeakSet<Element>()

/**
 * 动态重扫的「已译段落」判据 = **`state.renders` 里按「容器 + 源文本」精确匹配**。
 *
 * 原版靠 mark 管理器（`$n.hasMark`）逐段落记住「处理过」，重扫时跳过。
 * 本项目试过三种判据，前两种都有实测缺陷（2026-11-15）：
 * 1. **容器级**（`translatedContainers.has(container)`）：同一个 `<td>` 里
 *    多个段落共享容器时会误判；且 `restoreParagraph()` 清掉 `data-imt-p`
 *    标记后判据会被绕过 ⇒ 整页重翻（实测 10 → 98 份译文）。
 * 2. **源文本节点对象**（`WeakSet<Text>`）：重扫时 `scanParagraphs()` 产出的
 *    `paragraph.nodes` 与首轮**不是同一批对象**（in-place 装饰会包裹/重建
 *    文本节点）⇒ 判据失效 ⇒ 首轮已译段落被当成新段落再翻一遍
 *    （真实 P2 页诊断：`parseRoot fresh=2` 紧接 2 条 `duplicate-render`）。
 * 3. ✅ **`state.renders`（容器 + 文本）**：`renderParagraph()` 写入、
 *    `restoreParagraph()` + `state.renders.delete()` 清除 ⇒ 生命周期成对；
 *    不依赖 DOM 节点对象引用，且同容器的不同段落靠文本区分，互不误伤。
 *
 * ⚠️ 判据在这里**动态构建**（不另设集合），避免与 `state.renders` 失步。
 */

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
 * 按段落 id 去重并保持顺序。
 *
 * 按行分片后（F-041）**同一段落可能在一个批次里出现多次**
 * （一个段落拆成多个请求分片）⇒ loading 指示器、延迟登记等
 * **按段落**操作的地方必须先去重，否则同一段落会插多个 loading。
 */
function dedupeById<T extends { id: number }>(paragraphs: T[]): T[] {
  const seen = new Set<number>()
  const out: T[] = []
  for (const paragraph of paragraphs) {
    if (seen.has(paragraph.id)) continue
    seen.add(paragraph.id)
    out.push(paragraph)
  }
  return out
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
 * **已排过队**的「容器 + 源文本」（只登记，不在入队处拦截）。
 *
 * 用途：隐藏元素变可见后的**重新处理**要跳过已经排过队的段
 * （否则同一段会被「视口观察器」与「重新处理」两条路各发一次）。
 *
 * ⚠️ **不能在入队处拦截**（2026-11-21 实测踩坑）：动态重扫的 dirty root
 * 可能是 body 级 ⇒ 它会把**首轮扫描已排过队**的段再收一遍；若在入队处
 * 拦截，首轮那些段就永远发不出去 ⇒ 快照矩阵 P2-C1 段落数 197→186、
 * 漏译 0.5%→4.6%（实测）。
 */
const queuedContainerTexts = new Map<Element, Set<string>>()

/** 该「容器 + 源文本」是否已排过队。 */
function isAlreadyQueued(paragraph: Paragraph): boolean {
  if (!paragraph.container) return false
  const texts = queuedContainerTexts.get(paragraph.container)
  return texts ? texts.has(normalizeSourceText(paragraph.text)) : false
}

/** 登记「容器 + 源文本」已排过队。 */
function markQueued(paragraph: Paragraph): void {
  if (!paragraph.container) return
  let texts = queuedContainerTexts.get(paragraph.container)
  if (!texts) {
    texts = new Set<string>()
    queuedContainerTexts.set(paragraph.container, texts)
  }
  texts.add(normalizeSourceText(paragraph.text))
}

/**
 * **「在途」段落登记**（容器 + 源文本 → 计数）。
 *
 * ⚠️ **为什么需要它**（2026-11-23 实测踩坑，workbuddy 三语页）：
 * 「隐藏元素变可见后重新处理」那条路（`onRevealed` → `parseRoot(..., 'skipAndMark')`）
 * 正在翻一批段时，**动态重扫**（MutationObserver）会把这批段**再收一遍**：
 * 此时它们**还没渲染** ⇒ `state.renders` 里没有记录 ⇒
 * 「已译段落」判据（容器 + 源文本）命不中 ⇒ **同一段被翻两次**、
 * **页面上叠两个一模一样的译文 wrapper**（实测英文/阿语标题各多一个）。
 *
 * 原版不会这样：原版的 mark 管理器（`$n.hasMark`，W:25623）在**排队时**就
 * 记下「这个元素处理过」⇒ 后续任何扫描都跳过。
 *
 * ⚠️ **与 `queuedContainerTexts`（已排队）的区别**：
 * - queued = 「进了队列」——可能还在等视口门禁、**永远发不出去**
 *   ⇒ 不能当「已处理」（v0.0.45b 实测：拿它拦截会让首轮段落永远发不出去 ⇒
 *   快照矩阵 P2-C1 段落数 197→186、漏译 0.5%→4.6%）。
 * - in-flight = 「**本轮已经接手**（准备 → 检测 → 请求 → 渲染）」——
 *   期间任何再次扫描都应跳过，轮次结束即解除 ⇒ 失败/取消的段仍可被重扫重试。
 */
const inFlightContainerTexts = new Map<Element, Map<string, number>>()

/** 该「容器 + 源文本」是否正在处理中。 */
function isInFlight(paragraph: Paragraph): boolean {
  if (!paragraph.container) return false
  const counts = inFlightContainerTexts.get(paragraph.container)
  if (!counts) return false
  return (counts.get(normalizeSourceText(paragraph.text)) ?? 0) > 0
}

/** 登记「容器 + 源文本」正在处理中（计数 +1）。 */
function markInFlight(paragraph: Paragraph): void {
  if (!paragraph.container) return
  let counts = inFlightContainerTexts.get(paragraph.container)
  if (!counts) {
    counts = new Map<string, number>()
    inFlightContainerTexts.set(paragraph.container, counts)
  }
  const key = normalizeSourceText(paragraph.text)
  counts.set(key, (counts.get(key) ?? 0) + 1)
}

/** 解除「容器 + 源文本」的处理中登记（计数 -1）。 */
function unmarkInFlight(paragraph: Paragraph): void {
  if (!paragraph.container) return
  const counts = inFlightContainerTexts.get(paragraph.container)
  if (!counts) return
  const key = normalizeSourceText(paragraph.text)
  const value = counts.get(key) ?? 0
  if (value <= 1) counts.delete(key)
  else counts.set(key, value - 1)
  if (counts.size === 0) inFlightContainerTexts.delete(paragraph.container)
}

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
  /**
   * **本次翻译会话使用的服务**（2026-11-13）。
   * popup / 命令显式指定的服务优先于配置，避免「刚选的服务不生效」。
   */
  activeService: string
  /** AI 通用设置（`enableAIContext` 等，用于 AI 精翻上下文）。 */
  aiSettings: { enableAiContext?: boolean } | null
  /** 正在翻译的段落 id 集合。 */
  pending: Set<number>
  /** **在途**的批次数（请求已发出、译文还没回来）。 */
  inFlight: number
  /** 已翻译的段落 id 集合。 */
  translated: Set<number>
  /**
   * 本页是否已进入「已翻译」状态（原版 `getPageStatus() === "Translated"`）。
   *
   * ⚠️ 2026-12-13（F-369）：**不能用 `translated.size > 0` 代替**。
   * 原版 `Xv()`（`content_main/entry.js:25876-25890`）在翻译启动时
   * **无条件** `Mo("Translated")`，与扫到多少段落无关：
   * - `toggleTranslatePage`（`RDe()` @115847）在 `Original` 态调 `translatePage()`；
   * - `translatePage()` @116045 → `Uvt()` @116229 → `zvt()` @115996 → `Xv()` @25876；
   * - `Xv()` 先 `N1()` 建引擎上下文，再 `Mo("Translated")`（@25890）。
   * 还原路径 `$d()`（@26230）`Mo("Original")`。
   *
   * 真机后果（workbuddy 三语分享页）：顶层 frame 正文为空（文章在跨域子帧），
   * 扫到 0 段 ⇒ 旧判据报 `translated: false` ⇒ popup 主按钮与右键菜单
   * 在翻译完成后仍显示「翻译」；原版顶层同样 0 段，但引擎已启动 ⇒
   * status 是 `Translated` ⇒ 按钮 / 菜单显示「显示原文」。
   */
  sessionActive: boolean
  /**
   * 当前翻译会话实际使用的翻译范围（原版 `state.translationArea`）。
   *
   * 快捷键 `toggleTranslateTheWholePage` / `toggleTranslateTheMainPage`
   * 在已翻译时要先判断「当前范围是否已是目标范围」：
   * 不是 ⇒ 按目标范围重译；是 ⇒ 还原页面（原版 `nXe` / `X$e`）。
   */
  translationArea: 'body' | 'main'
  /**
   * 当前页由快捷键设置的临时上下文覆盖（原版 `Ze().state.*`，只作用于本页、
   * **不写回配置**，页面刷新即恢复配置值）：
   * - `pageTranslationAreaOverride`：整页 / 正文快捷键切范围；
   * - `pageTranslationMode`：仅译文快捷键切模式；
   * - `pageTranslationTheme`：蒙层快捷键切主题；
   * - `pageTranslationStartMode`：立即翻译到页尾快捷键（原版 `ise()`）把页面
   *   上下文写成 `immediate`，之后本页所有翻译都跳过延迟渲染/视口 gate。
   */
  pageTranslationAreaOverride: 'body' | 'main' | null
  pageTranslationMode: 'dual' | 'translation' | null
  pageTranslationTheme: string | null
  pageTranslationStartMode: 'immediate' | 'dynamic' | null
  /**
   * 「指定翻译服务」快捷键写入的本页翻译服务（原版 `dn(br(), {translationService})`）：
   * 优先于配置 `translationService`；同服务快捷键再按一次还原并清回配置值。
   */
  pageTranslationService: string | null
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
  /** 另一翻译模式的 htmlForm；模式切换时据此判断是否需重翻以恢复行内标签。 */
  altHtmlForm: boolean | null
  /** 当前服务的批次限额（DESIGN §2.7）—— 决定发给引擎的段落组成。 */
  batch: BatchLimits | null
  /** 翻译前的页面标题（还原时用）。 */
  originalTitle: string | null
  /** 原版 `e.currentUrl`：上次检查 SPA URL 时的完整 href（含 hash）。 */
  currentUrl: string
  /** 原版 `n.rule.id`：本次会话生效的站点规则 id 序列（规则指纹）。 */
  ruleIds: string[]
  /** 原版 `config.enableEditTranslation`（More 抽屉 B6）：译文容器可编辑。 */
  editTranslation: boolean
  /**
   * 智能提取术语的本页结果（原版 articleTerminology 会话快照）。
   * 非空时并入后续翻译请求的 `terms`，并由「显示提取结果」开关决定是否高亮。
   */
  articleTerms: Array<{ k: string; v: string }>
  /** 提取结果的缓存键（网址 + 目标语言 + 服务），同一页只提取一次。 */
  articleTermsKey: string
  /** 文章术语会话是否激活（当前页翻译服务为 AI 且提取已执行）。 */
  articleTerminologyActive: boolean
  /**
   * 页面级**源语言**（原版 `e_sourceLanguage`，`content_main/entry.js:115798-115802`）。
   *
   * 用于「按语言覆写翻译模式」（原版 `Hoe()`，`Tte_2.js:8668-8685`）——
   * 语言规则要拿它跟 `translationModeLanguagePattern` 比对。
   * 空串 = 尚未解析（原版此值为 `"auto"` 时也走不到语言规则）。
   */
  pageSourceLanguage: string
}

/**
 * 翻译失败的可见化出口（原版 `Jnt()` / `z8e()` 的频控部分）。
 *
 * 阈值每次现取 `generalRule.toastErrorMinTimes`（出厂 20）—— 原版也是
 * 每次从 `e.rule.toastErrorMinTimes` 读，配置变更即时生效。
 * 弹窗照原版 `hEe()` 的 Shadow DOM 结构（`error-modal.ts`）。
 */
const errorReporter: ErrorReporter = createErrorReporter(
  () => state.settings?.generalRule?.toastErrorMinTimes ?? 20,
  (config) => {
    showErrorModal({
      message: config.message,
      onAction: () => {
        // 原版 `yEe()` 的 retry 分支：`sendMessage('content','retryFailedParagraphs')`。
        // 本项目对应物：重跑整页翻译。
        errorReporter.reset()
        translatePageSafe({ toPageEnd: true })
      },
    })
  },
)

const state: PageState = {
  settings: null,
  activeService: 'bing',
  aiSettings: null,
  pending: new Set(),
  inFlight: 0,
  translated: new Set(),
  sessionActive: false,
  translationArea: 'main',
  pageTranslationAreaOverride: null,
  pageTranslationMode: null,
  pageTranslationTheme: null,
  pageTranslationStartMode: null,
  pageTranslationService: null,
  controller: null,
  paragraphs: [],
  errorCount: 0,
  renders: new Map(),
  rich: null,
  altHtmlForm: null,
  batch: null,
  originalTitle: null,
  currentUrl: '',
  ruleIds: [],
  editTranslation: false,
  articleTerms: [],
  articleTermsKey: '',
  articleTerminologyActive: false,
  pageSourceLanguage: '',
}

/**
 * 原版 `zC("updateRuleByUrlChange", ...)` 的命名防抖定时器。
 * 与 `zC` 一样：后一次调用取消前一次，前一次以「被取代」结束（不会悬挂 Promise）。
 */
let urlChangeTimer: ReturnType<typeof setTimeout> | null = null
let urlChangeRestart: ((proceed: boolean) => void) | null = null

function cancelPendingUrlChangeRestart(): void {
  if (urlChangeTimer !== null) {
    clearTimeout(urlChangeTimer)
    urlChangeTimer = null
  }
  urlChangeRestart?.(false)
  urlChangeRestart = null
}

function scheduleUrlChangeRestart(delay: number): Promise<boolean> {
  return new Promise((resolve) => {
    cancelPendingUrlChangeRestart()
    urlChangeRestart = resolve
    urlChangeTimer = setTimeout(() => {
      urlChangeTimer = null
      const done = urlChangeRestart
      urlChangeRestart = null
      done?.(true)
    }, delay)
  })
}

/**
 * 从 background 取设置。
 *
 * 运行时校验（zod）在 background 侧完成（SPEC §5.3），
 * content 侧只消费校验后的结果 —— 避免把 zod 打进 content bundle。
 */
async function loadSettings(url: string = window.location.href): Promise<UserSettings | null> {
  try {
    // 显式传页面自己的 URL：SPA `pushState` 后 `sender.tab.url` 可能滞后，
    // 原版 `Ex(e.currentUrl)` 同样用 content 侧记录的 href 去重匹配规则。
    const response = (await chrome.runtime.sendMessage({
      type: 'config:get',
      payload: { url },
    })) as {
      ok?: boolean
      data?: {
        value?: UserSettings
        rich?: PageState['rich']
        richOtherMode?: { htmlForm?: boolean } | null
        batch?: BatchLimits
        ruleIds?: string[]
        aiSettings?: PageState['aiSettings']
      }
    }
    if (response?.ok === true && response.data?.value) {
      state.settings = response.data.value
      state.rich = response.data.rich ?? null
      state.altHtmlForm =
        typeof response.data.richOtherMode?.htmlForm === 'boolean'
          ? response.data.richOtherMode.htmlForm
          : null
      state.batch = response.data.batch ?? null
      state.aiSettings = response.data.aiSettings ?? null
      state.ruleIds = Array.isArray(response.data.ruleIds)
        ? response.data.ruleIds.filter((id): id is string => typeof id === 'string')
        : []
      // 原版 `KQe()`：无论是否判定为换页，`currentUrl` 都无条件更新。
      state.currentUrl = url
      return state.settings
    }
  } catch (error) {
    if (isExtensionContextInvalidatedError(error) || !isExtensionContextAlive()) {
      handleExtensionContextInvalidated()
    }
    // background 未就绪
  }
  return null
}

/**
 * 生效的**用户指定源语言**。
 *
 * 原版 `Lr()`（`content_main/mK_2.js:18377-18394`）里，网址命中
 * `sourceLanguageUrlPattern` 时会调 `xa(O[U])`（`mK_2.js:2866-2868`）
 * ⇒ **`_S = 强制语言`** ⇒ `RS()`（请求的 `from`）与 `xr()`（页面语言候选）
 * 都被它取代。
 *
 * ⇒ 本项目等价物：网址强制的语言**优先于**用户设置。
 */
function effectiveSourceLanguage(settings: UserSettings): string {
  const forced = resolveSourceLanguageForUrl(location.href, settings.sourceLanguageUrlPattern)
  if (forced !== 'auto') return forced
  return settings.sourceLanguage ?? 'auto'
}

/**
 * 生效的翻译模式（双语 / 仅译文）。
 *
 * 原版 `See()`（`content_main/mK_2.js:11253-11271`）按**网址**覆写翻译模式，
 * 调用点 `content_main/entry.js:110646-110651`：
 * ```js
 * let r = See(e, e_sourceLanguage);
 * if (r) { e = await getGlobalContext(Un(), { translationMode: r }); }
 * ```
 * ⇒ 命中 `translationModeUrlPattern.translationMatches` ⇒ `"translation"`；
 * 命中 `dualMatches` ⇒ `"dual"`（`translationMatches` 优先）；
 * 都没命中 ⇒ 保留用户设定的模式。
 *
 * ⚠️ 2026-11-28（F-100）：原版 v1.35.4 的 `See()` 已扩展为 `Hoe()`
 * （`content_main/Tte_2.js:8668-8685`）—— **网址规则之外还有语言规则**
 * （`translationModeLanguagePattern`），且网址规则优先。
 */
function effectiveTranslationMode(settings: UserSettings): 'dual' | 'translation' {
  // 原版上下文 `state.translationMode` 优先级高于网址/语言规则（`dn()` 的
  // `{...state, ...overrides}` 直接写进上下文），且只在当前页内生效。
  if (state.pageTranslationMode) return state.pageTranslationMode
  const override = resolveTranslationMode(
    location.href,
    state.pageSourceLanguage,
    settings.translationModeUrlPattern,
    settings.translationModeLanguagePattern,
    settings.translationLanguagePairs,
    settings.targetLanguage,
  )
  if (override) return override
  return settings.translationMode
}

/**
 * 生效的译文主题（按网址覆写）。
 *
 * 原版逐字（`content_main/ose.js:1466-1474`）：
 * ```js
 * let translationTheme_1 = translationTheme;
 * let A = Object.keys(translationThemePatterns);
 * for (let Me of A) {
 *     let Se = translationThemePatterns[Me];
 *     if (Se && F1(url, Se)) { translationTheme_1 = Me; break; }
 * }
 * ```
 * `F1()`（`ose.js:1627-1643`）= 网址模式匹配（`excludeMatches` 优先于
 * `matches`；再比 `selectorMatches`）。
 *
 * ⇒ 网址命中某主题的 `matches` ⇒ 该页用此主题（**按键的插入顺序**遍历，
 * 首个命中者胜出）。
 */
function effectiveTranslationTheme(settings: UserSettings): string {
  // 原版上下文 `state.translationTheme` 优先于网址主题规则（同 `dn()`）。
  if (state.pageTranslationTheme) return state.pageTranslationTheme
  const base = settings.generalRule.translationTheme
  const patterns = settings.translationThemePatterns
  if (!patterns) return base
  for (const [theme, pattern] of Object.entries(patterns)) {
    if (!pattern) continue
    const exclude = pattern.excludeMatches ?? []
    if (exclude.length && matchUrlPattern(location.href, exclude)) continue
    const matches = pattern.matches ?? []
    if (matches.length && matchUrlPattern(location.href, matches)) return theme
  }
  return base
}

/**
 * 生效的翻译范围（正文 / 整页）。
 *
 * 原版 `Mse()`（`content_main/ose.js:1379-1381`）：
 * ```js
 * function Mse(url, translationArea, translationBodyAreaPattern, r) {
 *     return r || (st(url, translationBodyAreaPattern?.matches) ? "body" : translationArea);
 * }
 * ```
 * 调用点 `content_main/ose.js:1452`：
 * `let translationArea = Mse(url, config.translationArea, config.translationBodyAreaPattern, state?.translationArea);`
 * ⇒ 网址命中 `translationBodyAreaPattern.matches` ⇒ 该页用**整页**口径，
 * 否则用用户设定的口径。
 *
 * 整页口径下原版还调 `Ase()`（`ose.js:1382-1396`）：把 `bodyTranslateTags`
 * 从 `excludeTags` 剔除、去掉 `.btn` 排除项 —— 我们已在
 * `excludeTagsForArea()` / `additionalExcludeSelectorsForArea()` 里实现。
 */
function effectiveTranslationArea(settings: UserSettings): 'body' | 'main' {
  // 原版 `Mse(url, translationArea, pattern, state?.translationArea)`：
  // `return r || (...)` ⇒ 上下文里的 `state.translationArea` 优先级最高。
  if (state.pageTranslationAreaOverride) return state.pageTranslationAreaOverride
  if (settings.translationBodyAreaPattern?.matches?.length) {
    const matched = settings.translationBodyAreaPattern.matches.some((entry) =>
      matchUrlPattern(location.href, [entry]),
    )
    if (matched) return 'body'
  }
  return settings.translationArea
}

/**
 * 生效的翻译启动方式（原版 `Bn()` 写的 `state.translationStartMode`）：
 * 1. 本页上下文覆盖（`ise()` / `toggleTranslateToThePageEndImmediately` 写入
 *    `state.translationStartMode = "immediate"`，刷新页面后复位）；
 * 2. 用户配置顶层 `translationStartMode === "immediate"`（设置页「立即翻译到页面底部」）；
 * 3. 命中 `immediateTranslationPattern`（原版 `re === "dynamic" && Ch(o, w)`）；
 * 4. 否则 `dynamic`（出厂：按视口延迟）。
 *
 * 原版 `SC(e)`（`content_main.js` @1984389）决定延迟渲染/视口 gate 是否关闭：
 * `e.state?.translationStartMode !== "immediate" && enableDeferredRender !== false`。
 */
/** 生效的翻译服务：本页上下文覆盖（服务快捷键）优先，回退配置值。 */
function effectiveTranslationService(settings: UserSettings): string {
  if (state.pageTranslationService) return state.pageTranslationService
  return settings.translationService || 'bing'
}

function effectiveTranslationStartMode(settings: UserSettings): 'immediate' | 'dynamic' {
  if (state.pageTranslationStartMode) return state.pageTranslationStartMode
  if (settings.translationStartMode === 'immediate') return 'immediate'
  const pattern = (settings as unknown as { immediateTranslationPattern?: UrlAndSelectorPattern })
    .immediateTranslationPattern
  if (pattern && matchUrlAndSelectorPattern(location.href, pattern, document)) {
    return 'immediate'
  }
  return 'dynamic'
}

/** 设置 `<html>` 上的状态属性。证据：DESIGN §12.6、§12.7。 */
function applyState(mode: 'dual' | 'translation', position: 'before' | 'after'): void {
  document.documentElement.setAttribute(STATE_ATTR, mode)
  document.documentElement.setAttribute(POSITION_ATTR, position)
}

/**
 * 设置 `<html>` 上的译文方向属性。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js:24925
 * （`AO()`）：
 * ```js
 * document.documentElement?.setAttribute("imt-translation-dir",
 *   yn(e.config.rtlLanguages, e.targetLanguage) ? "rtl" : "ltr");
 * ```
 *
 * `yn()`（mK_2.js:14320）= `(rtlLanguages || 默认表).includes(targetLanguage)`。
 * 出厂注入 CSS 规则 3（`[imt-translation-dir=rtl] [data-imt-translation-only]`）
 * 依赖此属性 —— 不写则该规则永不命中。
 */
function applyTranslationDir(targetLanguage: string, rtlLanguages?: readonly string[]): void {
  const list = rtlLanguages && rtlLanguages.length > 0 ? rtlLanguages : DEFAULT_RTL_LANGUAGES
  const dir = list.includes(targetLanguage) ? 'rtl' : 'ltr'
  document.documentElement.setAttribute(TRANSLATION_DIR_ATTR, dir)
}

/** 出厂 RTL 语言表（原版 `yn()` 的兜底默认值，mK_2.js:14320）。 */
const DEFAULT_RTL_LANGUAGES: readonly string[] = [
  'ar',
  'arc',
  'az',
  'dv',
  'he',
  'ckb',
  'fa',
  'ur',
  'ug',
]

/**
 * 注入本轮生效的样式与全局属性（原版 `$h()` + `Sce()`）。
 *
 * 证据：
 * - `$h(document, e)`（entry.js:16027，调用点 24738）：三层注入
 *   （内置样式 → 主题 CSS → `injectedCss` / `additionalInjectedCss`）。
 * - `Sce(document.body, e.rule.initialGlobalAttributes)`（entry.js:110615）：
 *   初始化阶段的**批量**属性写入（`querySelectorAll`）。
 *
 * ⚠️ 原版 `$h()` 在**引擎 bootstrap** 时注入（每次翻译启动都重注入，
 * 靠 `data-id` 幂等替换）；`Sce()` 在 `initPage` 阶段一次性执行。
 * 本项目对应：`translatePage()` 走 `$h()` 等价路径；页面启动走 `Sce()`。
 */
function injectRuleStylesForSettings(settings: UserSettings, extraCss = ''): void {
  const rule = settings.generalRule
  const baseCss = rule.additionalInjectedCss
  const additionalInjectedCss = !extraCss
    ? baseCss
    : !baseCss
      ? extraCss
      : (typeof baseCss === 'string' ? baseCss : baseCss.join('\n')) + '\n' + extraCss
  injectRuleStyles(document, {
    // ⚠️ 2026-11-28（F-100）：原版按**网址**覆写主题
    // （`content_main/ose.js:1466-1474`）⇒ 这里用生效主题，不是 `rule.translationTheme`。
    translationTheme: effectiveTranslationTheme(settings),
    translationThemePatterns: settings.translationThemePatterns,
    selectTranslationFont: settings.selectTranslationFont,
    injectedCss: rule.injectedCss,
    additionalInjectedCss,
  })
}

/**
 * 给公共祖先容器打上「仅译文」标记与主题类。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js:19859（`wqe()`）
 * ```js
 * t_commonAncestorContainer.setAttribute("data-imt-translation-only", "1");
 * n.push(`${brandId}-target-translation-theme-${r}`);
 * n.push(`${brandId}-target-inner`);
 * ```
 *
 * in-place 模式下译文**没有自己的元素**，主题样式只能落在公共祖先上。
 */
function applyInPlaceDecorations(
  container: Element,
  translationClasses: string[],
  theme: string,
  inline: boolean,
): void {
  // 两个归属标记（含采集器用的 AGENT_MARK_ATTR）必须与
  // `restoreInPlaceOwnMarks()` 严格配对，见 in-place.ts 的说明。
  applyInPlaceOwnMarks(container)
  if (!container.classList.contains(TARGET_INNER)) {
    container.classList.add(TARGET_INNER)
  }
  // 原版 `wqe()`（entry.js:19851-19858）：主题类（含 `k9()` 选出的同语系
  // background 主题）与 translationClasses 都落在公共祖先容器上。
  for (const className of [...themeClassNames(theme, inline), ...translationClasses]) {
    if (!container.classList.contains(className)) container.classList.add(className)
  }
}

/** 还原一个段落到「未翻译」状态（模式切换 / 重新翻译前）。 */
function restoreParagraph(render: ParagraphRender): void {
  // 混合模式自动解锁还原：按引用计数恢复被解锁元素的内联样式。
  render.dualUnlockCleanup?.()
  render.dualUnlockCleanup = null
  if (render.items.length > 0) {
    restoreInPlace(render.items)
  }
  // 原版 `nO()` @21940：切回双语/原文时把 `os()` 摘掉的原文 rootNodes 插回。
  // 必须在移除译文 wrapper **之前**，让 wrapper 充当「原文在其前」的锚点，
  // 否则后插入的 wrapper 会把还原的原文挤到容器末尾。
  restoreRootNodes(render.removed, render.wrapper)
  if (render.wrapper?.parentNode) {
    // 原版 `os()` 删节点前逐个 `Fc()`：先恢复 display / 注销观察，再移除，
    // 否则 Bc 里会留一个游离节点，观察目标也永远不会被 unobserve。
    if (render.wrapper.nodeType === 1) {
      deferredRender.unregister(render.wrapper as HTMLElement)
    }
    render.wrapper.parentNode.removeChild(render.wrapper)
  }
  if (render.decorated) {
    // 原版 `Z3()` 的 attributeAdjustments / classAdjustments 还原。
    // ⚠️ 必须同时清掉 AGENT_MARK_ATTR：它和 TRANSLATION_ONLY_ATTR 是
    // `applyInPlaceDecorations()` 成对加上的。此前只删后者 ⇒ 容器残留
    // 「自有译文」标记 ⇒ scanner.isOwnTranslation() 在切换模式 / 重译时
    // 把整段跳过（真实复现：装饰后扫描 0 段，清两个属性后恢复 1 段）。
    const container = render.paragraph.container
    restoreInPlaceOwnMarks(container)
    container.classList.remove(TARGET_INNER)
    for (const className of render.decoratedClasses) container.classList.remove(className)
  }
  // 「已译段落」标记与译文 wrapper 成对增删（与原版 `data-imt-p` 语义一致）：
  // 还原后容器不再算「已译」⇒ 动态重扫才会重新处理它。
  render.paragraph.container?.removeAttribute(TRANSLATED_PARA_ATTR)
  // 原版 B6：还原段落时撤掉译文容器的可编辑态。
  render.paragraph.container?.removeAttribute('contenteditable')
  // `state.renders.delete()` 由调用方（`restoreContainer` / 模式切换）负责，
  // 两处成对 ⇒ 该段回到「未翻」，可被动态重扫重新翻译。
  render.wrapper = null
  render.items = []
  render.removed = []
  render.decorated = false
  render.decoratedClasses = []
}

/**
 * 原版形态判据（**F-050**：渲染期按原版口径重算 `inline`）。
 *
 * 原版 `I9(e, t)`（`entry.js:18053`、判据 `18090-18096`）：
 * ```js
 * let e_text = e.text;                    // = t1() 的 text 字段（含 <cN> 占位符）
 * let length   = e_text.split(" ").length;
 * let length_1 = e_text.split("\n").length;
 * if (length <= rule.blockMinWordCount
 *     && e_text.length <= rule.blockMinTextCount
 *     && length_1 < 2) { inline = true; }
 * if (e.display?.includes("flex")) { inline = true; }
 * ```
 *
 * 两个输入：
 * - `e.text` = `t1()` 的 text 字段 ⇒ 本项目用 `buildRichText()` 的输出
 *   （`buildTextEntries()` 逐字复刻了 `t1()` 的部件拼接）；
 * - `e.display` = `GC()` 结果容器的计算样式（原版 `entry.js:17574`
 *   `display: wee(commonAncestorContainer_1)`）⇒ 本项目用落点容器
 *   （F-049 接线后已是原版 `GC()` 口径）。
 *
 * ⚠️ **原版的形态判定发生在渲染链**（`entry.js:17689` `IN(r, e.inline, …)`），
 * 因为它需要服务的 `placeholderDelimiters` —— 扫描期还不知道。
 * 本函数因此在渲染期调用，扫描期的 `paragraph.inline` 只是初值（供
 * 未拿到服务配置的降级路径使用）。
 */
function resolveInlineShape(paragraph: Paragraph, delimiters: string[]): boolean {
  const settings = state.settings
  const rule = settings?.generalRule
  const blockMinWordCount = rule?.blockMinWordCount ?? 4
  const blockMinTextCount = rule?.blockMinTextCount ?? 24
  // 原版 `e.text`：文本形态下 = `t1()` 的 text 字段。
  // ⚠️ 没有占位符配置时 `buildRichText()` 返回纯文本拼接（原版同样：
  // `t1()` 的变量分支只在 `delimiters` 非空时才有 token）。
  const text = originalShapeText(paragraph.parts, delimiters)
  if (isInlineByOriginalText(text, blockMinWordCount, blockMinTextCount)) return true
  // 原版唯一的额外强制项：`e.display?.includes("flex")` ⇒ inline。
  // ⚠️ 原版**没有**把 inline 改回 false 的分支。
  return displayOf(paragraph.container).includes('flex')
}

/**
 * 在译文中高亮「智能提取术语」的结果（原版
 * `showArticleTerminologyExtractionResults` 的可视化等价物）。
 *
 * 只在**纯文本译文**上调用（富文本 / HTML 形态的译文可能含真实标签，
 * 逐词包裹会破坏结构）⇒ 调用方用 `hasRichContent` 守卫。
 */
function highlightArticleTerms(html: string): string {
  const terms = state.articleTerms.filter((term) => term.v.length >= 2)
  if (terms.length === 0) return html
  const byEscaped = new Map<string, string>()
  for (const term of terms) byEscaped.set(escapeHtml(term.v), term.k)
  const alternation = [...byEscaped.keys()]
    .sort((a, b) => b.length - a.length)
    .map((value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|')
  if (!alternation) return html
  return html.replace(new RegExp(alternation, 'g'), (match) => {
    const source = byEscaped.get(match) ?? ''
    return `<span class="imt-article-term" title="${escapeHtml(source)}">${match}</span>`
  })
}

/**
 * 渲染一个段落的译文。
 *
 * **仅译文模式**走原版的 in-place 路径（`ode()`）：译文写回原文的文本节点，
 * 不插入译文元素；配对失败时按原版 `os()` 摘除原文 rootNodes 并插入译文元素。
 */
function renderParagraph(paragraph: Paragraph, translation: string): void {
  const settings = state.settings
  if (!settings) return
  // 同一「容器 + 源文本」只保留一份译文（用户截图：同一 H1 下出现两段不同的
  // 中文译文）。两条并发/重入路径（整页翻译与悬停翻译同时请求、动态重扫与
  // 在途请求交叠、同页重复触发翻译）都会各自产出译文；由于服务或请求批次不同，
  // 两次译文文本可能不同，`insertTranslation()` 只按译文文本去重拦不住。
  // 这里在渲染前按源段落身份淘汰旧记录并还原旧译文，保证 DOM 里只有一份。
  for (const [existingId, existing] of [...state.renders]) {
    if (existingId === paragraph.id) continue
    if (
      existing.paragraph.container === paragraph.container &&
      existing.paragraph.text === paragraph.text
    ) {
      restoreParagraph(existing)
      state.renders.delete(existingId)
      state.translated.delete(existingId)
    }
  }
  // ⚠️ 2026-12-05（真机 e2e 发现）：**成功渲染时必须摘掉遗留的内联错误元素**。
  // 此前没有任何清除逻辑 ⇒ 用户点「重试」、翻译成功后，红色的「重试 / 错误原因」
  // 会永远留在页面上（与实际状态相反）。
  paragraph.container?.querySelector('[data-imt-inline-error="1"]')?.remove()
  // 原版 `See()`（`content_main/mK_2.js:11253-11271`）按网址覆写翻译模式，
  // 调用点 `content_main/entry.js:110646-110651`：
  // `let r = See(e, e_sourceLanguage); if (r) { e = await getGlobalContext(Un(), { translationMode: r }); }`
  // ⇒ **网址命中时覆写用户设定的模式**（`translationMatches` 优先于 `dualMatches`）。
  let translationMode = effectiveTranslationMode(settings)

  // 标记「这一段已经翻过了」（动态重扫的精确判据直接读 `state.renders`，
  // 见上方 `translatedContainers` 说明；这里仍保留容器级标记供首轮使用）。
  if (paragraph.container) translatedContainers.add(paragraph.container)

  // 原版 W:23193 `t_commonAncestorContainer.setAttribute("data-imt-p", "1")`：
  // 给**公共祖先容器**打「已译段落」标记。
  // 动态重扫队列靠它把「译文插入位置」的 mutation 折算成**段落 dirty root**
  // （`vge().g()` W:25445 `U.closest('[data-imt-p="1"]')`），
  // 而不是当成新内容再翻一遍 ⇒ 没有它就会多译。
  //
  // ⚠️ **原版的打标时机 = 解析期**（`bO()` 由 `Y9()` 的 `onParagraph` 调用，
  // `entry.js:21712`）⇒ 本项目已在**解析期**打（`markParsedParagraph()`，
  // 挂在 `scanParagraphs()` 的 `onParsed` 回调上）。
  // 这里保留渲染期的补打：还原（`restoreParagraph()`）会把标记摘掉，
  // 重渲时必须补回，否则该段会被当成新内容重扫。
  if (paragraph.container) {
    paragraph.container.setAttribute(TRANSLATED_PARA_ATTR, '1')
    // 原版 B6（entry.js:23988-23991）：开关打开时给译文容器设可编辑态。
    if (state.editTranslation) paragraph.container.setAttribute('contenteditable', 'true')
  }

  const rule = settings.generalRule
  // 混合模式（原版 v1.36.5 `generalRule.mixedMode` / `YP()`）：双语模式下，
  // 命中 translationOnlySelectors 或被截断（行数截断等）且不可解锁的段落，
  // 该段改按「仅译文」渲染。
  const mixedModeConfig = normalizeMixedModeConfig(rule.mixedMode)
  translationMode = resolveParagraphTranslationMode(
    translationMode,
    paragraph.container,
    mixedModeConfig,
  )
  // ⚠️ **F-050（2026-11-16）形态判据接线**：原版形态判据 `I9()`
  // （`entry.js:18053`、`18090-18096`）读的是 `e.text`，
  // 而 `e.text` = `t1()` 的 **text 字段**（`entry.js:17995-18022`）——
  // **含 `<cN>` 变量占位符、去掉其它标签**（F-045 定案，实证 342/343 = 99.7%）。
  //
  // 本项目此前用 `paragraph.text`（扫描期平铺的**纯文本**）判形态 ⇒
  // 输入与原版不同 ⇒ 形态差异（D-025）。
  // 现在按原版口径在**渲染期**重算：
  // - 原版的形态判定发生在渲染链（`entry.js:17689` `IN(r, e.inline, …)`），
  //   需要 `delimiters`（服务的 `placeholderDelimiters`）—— 扫描期还不知道；
  // - `buildRichText()` 的输出即原版 `t1()` 的 `f` 字段（`buildTextEntries()`
  //   逐字复刻了 `t1()` 的部件拼接，含 `xd()` = `Xd()` 空白折叠）。
  //
  // `display` 输入 = `GC()` 结果容器的计算样式（原版 `entry.js:17574`
  // `display: wee(commonAncestorContainer_1)`；`wee()` = `mK_2.js:11307`）
  // ⇒ F-049 落点接线后已自动对齐。
  const inline = resolveInlineShape(paragraph, state.rich?.placeholderDelimiters ?? [])
  // 原版 `k9()`（entry.js:17842-17857）：主题为 none 且顶层
  // `sameLangTranslationTheme != none` 时，若段落语言与目标语言同语系
  // （latin/cjk/cyrillic/rtl/other），改用该主题（出厂 `background`）
  // ⇒ 给相近语言（中日韩互译、英法德互译）的译文加背景色区分原文。
  const theme = resolveParagraphTheme(
    // ⚠️ 2026-11-28（F-100）：原版 `k9()` 读的是**生效主题**
    // （`content_main/ose.js:1466-1474` 的按网址覆写结果）。
    effectiveTranslationTheme(settings),
    settings.sameLangTranslationTheme ?? 'background',
    paragraph.languageByLocal,
    paragraph.languageByClient,
    settings.targetLanguage,
  )
  // 原版 `t1()` @2254868：块级译文的样式串 =
  //   `t.rule.translationBlockStyle`
  //   + `e.hasFloatElement && "display:inline"`
  //   + 非行内时 `Pce(f, translationThemePatterns[theme].spacingScale)`
  //     → `--immersive-translate-translation-spacing:8*n px`
  // 旧实现把这三项全丢了：`buildBlockStyle()` 定义了却无调用点，
  // `buildTranslationHtml` 的 `translationBlockStyle` 从未传值。
  let blockStyle = rule.translationBlockStyle ?? ''
  if (paragraph.hasFloatElement) blockStyle += 'display:inline;'
  if (!inline) {
    // 原版 `Pce(f, translationThemePatterns[k9()].spacingScale)` —— key 用
    // `k9()` 选出的主题（含同语系 background），而非固定的 rule.translationTheme。
    const spacingScale = settings.translationThemePatterns?.[theme]?.spacingScale
    blockStyle = buildBlockStyle(blockStyle, spacingScale)
  }
  // 2026-11-13：译文字体（原版顶层 `selectTranslationFont`）→
  // CSS 变量 `--immersive-translate-translation-font`（原版同名字段）。
  const fontStyle = buildFontStyle(settings.selectTranslationFont)
  if (fontStyle) {
    blockStyle = blockStyle ? `${blockStyle}${fontStyle}` : fontStyle
  }
  // 主题类必须与原版一致（默认 `none`）：
  // 原版译文类名形如 `immersive-translate-target-translation-theme-none`
  const wrapper = buildWrapperClassList({
    inline,
    theme,
    translationClasses: rule.translationClasses,
  })
  const inner = buildInnerClassList(theme)

  // 内层三层（kN 的产出）
  const innerHtml = buildTranslationHtml({
    targetWrapperTag: rule.targetWrapperTag,
    classList: wrapper,
    innerClassList: inner,
    html: translation,
    inline,
    wrapperPrefix: rule.wrapperPrefix,
    wrapperSuffix: rule.wrapperSuffix,
    translationPosition: settings.translationPosition,
    translationMode,
    translationBlockStyle: blockStyle,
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
  //
  // ⚠️ 与原版同构，原版插入点**也不净化**：
  //   原版 `o.innerHTML = Ri?.createHTML(i) || i`（content_main/entry.js:22108、22141），
  //   而 `Ri` 是 Trusted Types 的**恒等**策略（content_main/ml.js:16-20
  //   `trustedTypes.createPolicy("sanitizer", { createHTML: (e)=>e, createScript: (e)=>e })`）
  //   ⇒ `createHTML` 原样返回，插入点不做标签净化。
  //   净化在**译前**完成：原版 `I9()` 的 `Jt.sanitize(Wre(e.targetText), {ADD_TAGS: rule.domPurifyAddTags})`
  //   （content_main/entry.js:9524 附近）≈ 本项目 `escapePlainTranslation()`
  //   （src/content/rich-text.ts:899，纯文本分支转义 + `sanitizeRichHtml`）。
  //   这里的 `html` 由本项目 `buildTranslationHtml()` + `buildTargetWrapper()` 自建，
  //   标签集有限（`font` / `br` / `span` + class/style），不含用户可控脚本入口。
  const template = document.createElement('template')
  // pi-lens-ignore: no-inner-html, ts-xss-dom-sink -- 原版同构（恒等 Trusted Types 策略），净化在译前完成
  template.innerHTML = html
  const nodes = Array.from(template.content.childNodes)
  if (nodes.length === 0) return

  const container = paragraph.container

  if (translationMode === 'translation') {
    // in-place：译文写回原文文本节点（证据：entry.js:21968 的 `rO()` / 19768 的 `ode()`）
    const targetNodes = collectTextNodes(template.content)
    // 源节点按原版 `nde(rootNodes)`（entry.js:19590）的口径收集：
    // 先从 `parts` 反推 rootNodes（= container 的直接子节点，与摘除路径同源），
    // 再遍历每棵 root 子树的真实 DOM，把「保留原文」元素、**以及 parts 没列出来的
    // 行内包装文本**（维基 editsection 的 `[` `]` 括号等）一并收进来。
    // 否则源节点数比译文少 → `Cqe()` 判「node count mismatch」→ 退化成 classic
    // replacement，把原版本应保留的标题也解包（F-033 / P4-C3 漏译）。
    const sourceNodes = collectSourceTextNodes(paragraph.parts, paragraph.container)
    const result = mapTranslationInPlace({
      sourceNodes,
      targetNodes,
    })
    if (result.ok) {
      const decoratedClasses = [...themeClassNames(theme, inline), ...rule.translationClasses]
      applyInPlaceDecorations(container, rule.translationClasses, theme, inline)
      state.renders.set(paragraph.id, {
        paragraph,
        translation,
        wrapper: null,
        items: result.items,
        removed: [],
        decorated: true,
        decoratedClasses,
      })
      state.translated.add(paragraph.id)
      return
    }
    // 配对失败 → 原版 classic replacement：`o1()` 插入译文 wrapper +
    // `os(rootNodes)` 把原文 rootNodes **从 DOM 摘除**
    // （证据：entry.js:22003-22016 `original->translation` 的 else 分支、
    //  22032 `dual->translation`、22883 `os()` 的 `parentNode.removeChild`）。
    //
    // ⚠️ 旧实现是「清空原文文本节点 + 插入译文」，留下空壳 H2/H3/H4；
    // 采集器按内容块遍历 DOM，空壳仍被计入可见文本 ⇒ Edge P4-C4 稳定多译。
    // 现改为与原版一致的摘除，切回双语/原文时由 `restoreRootNodes()` 插回
    // （对应原版 `nO()` @21940）。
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
    // 原版 `<font>` 是行内容器，译文里带回的 `<h2>` 不该成为页面内容块。
    // 解包后重新取顶层节点（标题若恰为顶层，旧 `nodes` 会持有已脱节引用）。
    unwrapTranslationHeadings(template.content)
    const insertNodes = Array.from(template.content.childNodes)
    // 按原版顺序：先插译文，再摘原文，最后注册延迟渲染（原版 `W9()`）。
    const rootNodes = collectRootNodes(paragraph.parts, container)
    const inserted = insertTranslation(
      container,
      insertNodes,
      settings.translationPosition,
      rootNodes,
    )
    const removed = removeRootNodes(rootNodes)
    registerDeferredWrapper(paragraph, inserted, settings)
    state.renders.set(paragraph.id, {
      paragraph,
      translation,
      wrapper: inserted,
      items: [],
      removed,
      decorated: false,
      decoratedClasses: [],
    })
    state.translated.add(paragraph.id)
    return
  }

  // 原版 `o1()`（`entry.js:21954-21961`）：锚点来自 `paragraph.rootNodes`。
  const dualRootNodes = collectRootNodes(paragraph.parts, container)
  const inserted = insertTranslation(container, nodes, settings.translationPosition, dualRootNodes)
  registerDeferredWrapper(paragraph, inserted, settings)
  // 混合模式自动解锁（原版 `YP()` → `G6t()` → `Q6t()` → `n5t()`）：
  // `Q6t` 仅在 `dualUnlock === true` 且截断类型为 lineClamp/nowrap 时才调用 `n5t`
  // （出厂 `mixedMode.dualUnlock:false` ⇒ 默认不解锁，祖先内联样式保持不动）。
  // ⚠️ `autoDualUnlock` 属于原版 `VEt()` 布局引擎（D-240 未复刻）且出厂默认 true，
  // 不能拿它当开关：否则默认配置就会给容器/祖先写 `overflow:auto`，把右浮动
  // 信息框变成 BFC，导致 gpe.wikipedia 的 References 被推到信息框下方（排版错乱）。
  const dualUnlockCleanup =
    translationMode === 'dual' && mixedModeConfig
      ? maybeApplyDualUnlock(container, mixedModeConfig)
      : null
  state.renders.set(paragraph.id, {
    paragraph,
    translation,
    wrapper: inserted,
    items: [],
    removed: [],
    decorated: false,
    decoratedClasses: [],
    dualUnlockCleanup,
  })
  state.translated.add(paragraph.id)
}

/**
 * 把译文节点插入公共祖先容器，返回插入的第一个节点。
 *
 * 落点对齐原版 `o1()`（`entry.js:21954-21961`）：
 * ```js
 * let o = u1(ctx, paragraph.rootNodes);
 * zp(ctx, o, rootNode, paragraph.targetNodes || []);
 * ```
 * ⇒ 锚点 = `u1(ctx, rootNodes)`（`before` ⇒ 第一个 rootNode；
 * `after` ⇒ 最后一个 rootNode 的 nextSibling），落点 = 公共祖先容器。
 */
function insertTranslation(
  container: Element,
  nodes: Node[],
  position: 'before' | 'after',
  rootNodes: readonly Node[],
): Node | null {
  if (nodes.length === 0) return null
  // ⚠️ **幂等插入**（2026-11-15 真实 P2 页实测回归的兜底修复）：
  // `vge()` 的 `c2()` 会清掉 `state.renders` 记录，若某条路径没同步删掉
  // DOM 里的旧译文 wrapper，`parseRoot()` 的「已译段落」判据就会把该段
  // 当成新段落再翻一遍 ⇒ 同一容器里留下两份**完全相同**的译文
  // （实测维基表格 TH/TD：28 个落点各 2 份，落点差异 2.6% 超阈值）。
  // 这里按「容器内是否已有译文文本完全一致的 wrapper」兜底：
  // 同一段落不叠加；同一容器里译文不同的其他段落不受影响。
  const incomingText = nodes.map((node) => node.textContent ?? '').join('')
  for (const existing of container.querySelectorAll(`.${TARGET_WRAPPER}`)) {
    if ((existing.textContent ?? '') === incomingText) return existing
  }
  const first = nodes[0]
  const fragment = document.createDocumentFragment()
  fragment.append(...nodes)
  // 原版在改写 DOM 前给节点打**临时** `immersive = true`
  // （`content_main/entry.js:17003` / `:17110` / `:17138`），
  // 由 `AN()`（`:16998-17015`）在 `setTimeout(..., 0)` 后清除。
  // 作用：`XQe()`（`:25393`）的 `X9(t) || X9(e.target)` 看到该标记 ⇒
  // **忽略这批由我们自己造成的 mutation** ⇒ 不会出现
  // 「插译文 → 触发重扫 → 删译文 → 再插」的循环（实测首轮 10 段译文被清成 0）。
  markOwnMutation(container)
  // 原版 `o1()`：**不传** `zp()` 的 `o`（不做重复 wrapper 检测）⇒ 译文插入不走重复闸门。
  const anchor = resolveInsertAnchor(container, rootNodes, position)
  insertAtAnchor(container, anchor, fragment)
  return first
}

/**
 * 给节点打「本扩展刚改过」的临时标记，下一轮宏任务清除。
 *
 * 对应原版 `AN()`（`content_main/entry.js:16998-17015`）：
 * ```js
 * e.immersive = true;
 * try { t(e, i); } finally {
 *   setTimeout(()=>{ ... e.immersive = false; ... }, 0);
 * }
 * ```
 */
function markOwnMutation(node: Element): void {
  node.setAttribute(OWN_MUTATION_ATTR, '1')
  setTimeout(() => {
    node.removeAttribute(OWN_MUTATION_ATTR)
  }, 0)
}

/**
 * 原版 `bO()`（`entry.js:23142-23226`）在**解析期**给段落的公共祖先容器
 * 打「已译段落」标记 `data-imt-p="1"`：
 *
 * ```js
 * if (h) {
 *     t_commonAncestorContainer.setAttribute("data-imt-p", "1");
 *     I.debug(`[parse-paragraph] "${h.text}"`);
 *     …
 * }
 * ```
 *
 * ⚠️ **打标时机 = 解析期，不是渲染期**：
 * `bO()` 由 `Y9()` 的 `onParagraph` 回调调用（`entry.js:21712`
 * `await bO(e, o, false, false, r, undefined, n?.shouldContinue)`），
 * 发生在**译文请求发出之前** ⇒ 原版从「段落解析成功」那一刻起，
 * 该容器就算「已译段落」。
 *
 * 该标记是动态重扫的**核心判据**：
 * - `vge().g()`（`entry.js:25445`）`U.closest('[data-imt-p="1"]')`
 *   ⇒ 把落在已译容器里的 mutation 归入「已译队列」（走 `c2()` 清理）
 *   而不是「新内容队列」（走 `p()` 重扫）；
 * - `S()`（`entry.js:25607`，dirty root 分解）与
 *   `$n.hasMark` 并列作为「这块已处理」的判据。
 *
 * ⇒ 打标晚一步（渲染期）会让「已解析但还没翻」的段落被当成新内容重扫。
 */
function markParsedParagraph(paragraph: unknown): void {
  if (!paragraph || typeof paragraph !== 'object') return
  const parsed = paragraph as { commonAncestorContainer?: Element; container?: Element }
  // 原版打标对象是 `t.commonAncestorContainer`；本项目两者同值，
  // 但仍按原版字段优先取值。
  const target = parsed.commonAncestorContainer ?? parsed.container
  if (!target) return
  target.setAttribute(TRANSLATED_PARA_ATTR, '1')
}

/** 通知 background 状态变化。 */
async function reportStatus(): Promise<void> {
  try {
    // 页面语言（原版 `xr()` = `_S !== "auto" ? _S : mZ`）：
    // popup 的「总是翻译 {语言} 页面」开关靠它拿到当前页语言
    // （原版 `getCurrentPageLanguage`，`content_main/entry.js:26794-26799`）。
    let sourceLanguage: string | undefined
    if (state.settings) {
      sourceLanguage = await resolvePageLevelLanguage(state.settings).catch(() => undefined)
    }
    await chrome.runtime.sendMessage({
      type: 'status:changed',
      payload: {
        // 原版 `getPageStatus()` 是状态机（`Mo("Translated")` / `Mo("Original")`），
        // **不是**「已渲染多少段」；0 段可译的页面照样是 `Translated`（F-369）。
        translated: state.sessionActive,
        mode: state.settings ? effectiveTranslationMode(state.settings) : 'dual',
        translatedCount: state.translated.size,
        running: state.pending.size > 0 || state.inFlight > 0,
        errorCount: state.errorCount,
        ...(sourceLanguage ? { sourceLanguage } : {}),
      },
    })
  } catch (error) {
    if (isExtensionContextInvalidatedError(error) || !isExtensionContextAlive()) {
      handleExtensionContextInvalidated()
    }
    // background 未就绪：忽略
  }
}

/**
 * 在段落容器里挂一个内联错误元素（原版 `Uye()` 的位置）。
 *
 * 幂等：同一段落已有内联错误元素（`[data-imt-inline-error="1"]`）时先移除再重建，不重复插入
 * （原版也是替换该段的译文位，不会叠出多个）。
 *
 * 挂在容器**末尾**而非插入译文位：本项目失败时没有译文 wrapper，
 * 容器末尾就是「本该出现译文」的可见位置。
 */
function mountInlineError(paragraph: Paragraph, options: { onRetry?: () => void } = {}): void {
  const container = paragraph.container
  if (!container || !container.isConnected) return
  // 已有则**移除后重建**（注释此前写「只更新文案」但实际是 return ⇒ 文案永不更新）。
  container.querySelector('[data-imt-inline-error="1"]')?.remove()
  const element = createInlineError({
    message: paragraph.text.slice(0, 200),
    onRetry:
      options.onRetry ??
      (() => {
        // 原版：`sendMessage({topFrame:true,forwardToSubFrames:true}, 'retryFailedParagraphs')`。
        // 本项目对应物：重跑整页翻译（失败段落自然会被重新入队）。
        // 先把**所有**遗留的错误元素清掉，避免重试期间重复展示旧状态。
        document.querySelectorAll('[data-imt-inline-error="1"]').forEach((el) => el.remove())
        errorReporter.reset()
        translatePageSafe({ toPageEnd: true })
      }),
  })
  container.appendChild(element)
}

/** 悬停翻译失败重试：只重试该悬停段落组（原版 `Gh.registration.onRetry` 重新 `j2`）。 */
function mountHoverInlineError(paragraph: Paragraph): void {
  const container = paragraph.container
  if (!(container instanceof HTMLElement)) return
  const root = hoverGroupRoot(container)
  mountInlineError(paragraph, {
    onRetry: () => {
      if (!container.isConnected) return
      const target = root.isConnected ? root : container
      target.querySelectorAll('[data-imt-inline-error="1"]').forEach((el) => el.remove())
      target.removeAttribute('data-imt_insert_failed_reason')
      // 原版 `trigger:"serviceSwitchRetry"` / `skipPowerUserPrompt:true` 在本地无对应消费方，
      // 仅保留容器断开判断与清错误标记后重扫该悬停组。
      void translateHoverContainer(target)
    },
  })
}

/** 请求 background 翻译。 */
async function requestTranslation(
  texts: string[],
  from: string,
  to: string,
  /** 本次请求的服务（默认用当前会话服务）。 */
  service?: string,
  /** AI 上下文（`enableAIContext` 开启时由 content 生成）。 */
  context?: { titlePrompt: string; summaryPrompt: string },
): Promise<string[] | null> {
  try {
    const requestedService = service ?? state.activeService ?? 'bing'
    const pageUrl = state.currentUrl || location.href
    // 站点精翻预设（原版 popup `zI()`）：段落缓存 key 必须与后台实际使用的
    // 服务一致，否则主/回退缓存永远对不上。
    const accuratePreset = resolveAccuratePreset(state.settings, pageUrl)
    const effectiveService = accuratePreset?.translationService ?? requestedService
    const normalizedFrom = normalizeLangCode(from)
    // 段落缓存（原版 v1.36.5 主段落缓存 + 站点 IndexedDB 回退层）：
    // 发请求前先查缓存；命中的段落直接复用译文，未命中且站点开启回退时
    // 继续查站点缓存。
    const cacheEnv = state.settings ? buildParagraphCacheEnv(state.settings) : null
    const cacheItems = texts.map((text) => ({
      text,
      from: normalizedFrom,
      to,
      service: effectiveService,
    }))
    const hits: (string | null)[] = texts.map(() => null)
    // 回退层关闭的普通页面不做内容侧预查（主缓存查询/写入仍由后台既有
    // translation-cache 负责）⇒ 只有规则开启 `siteParagraphCacheFallback`
    // 的站点才产生额外的段落缓存查询消息。
    const useParagraphCacheFallback = cacheEnv?.cacheEnabled === true && cacheEnv.fallbackEnabled
    if (useParagraphCacheFallback && cacheEnv) {
      const cached = await queryParagraphCache(cacheItems, cacheEnv)
      cached.forEach((hit, index) => {
        hits[index] = hit
      })
    }
    const missIndexes: number[] = []
    for (let index = 0; index < texts.length; index += 1) {
      if (hits[index] === null) missIndexes.push(index)
    }
    if (missIndexes.length === 0) return hits as string[]
    const missTexts = missIndexes.map((index) => texts[index])
    const response = await chrome.runtime.sendMessage({
      type: 'translate:with-service',
      payload: {
        texts: missTexts,
        to,
        from,
        service: requestedService,
        url: pageUrl,
        ...(context ? { context } : {}),
        ...(state.articleTerms.length > 0 ? { terms: state.articleTerms } : {}),
      },
    })
    if (!response || typeof response !== 'object') return null
    if ('ok' in response && response.ok === true) {
      const data = response.data as {
        text?: string[]
        newTerms?: Array<{ source?: unknown; target?: unknown }>
      }
      const list = data.text ?? null
      // AI 批量内联术语协议（`aiBatchPolicy.enableArticleTerminology`）：
      // 将本次响应带回的新术语并入本页文章术语，供后续批次与高亮使用
      // （原版由 articleTerminology 会话累积；本项目按 D-181 等价结构承载）。
      if (Array.isArray(data.newTerms) && data.newTerms.length > 0) {
        const merged = [...state.articleTerms]
        const seen = new Set(merged.map((term) => `${term.k}\u0000${term.v}`))
        for (const item of data.newTerms) {
          if (!item || typeof item !== 'object') continue
          const k = typeof item.source === 'string' ? item.source.trim() : ''
          const v = typeof item.target === 'string' ? item.target.trim() : ''
          if (!k || !v) continue
          const key = `${k}\u0000${v}`
          if (seen.has(key)) continue
          seen.add(key)
          merged.push({ k, v })
        }
        if (merged.length !== state.articleTerms.length) state.articleTerms = merged
      }
      // ⚠️ **条数对不上必须报出来**：内容脚本按**下标**把译文映射回段落
      // （`translations[index]`）→ 引擎少返回几条，批次**尾部**的段落
      // 就拿不到译文 → 页面上表现为「整段漏译」，而且**没有任何报错**。
      // 现象：2026-11-04 Chrome P3-C1 实采，MDN 的第 6～8 节整段没译。
      if (list && list.length !== missTexts.length) {
        // ⚠️ 用**参数式**调用（不拼字符串）——
        // 模板串会被 semgrep 的 unsafe-formatstring 判成 blocking。
        console.warn(
          '[content] 译文条数与请求条数不符',
          '请求条数',
          missTexts.length,
          '收到条数',
          list.length,
          '（批次尾部的段落将拿不到译文）',
        )
      }
      if (list && useParagraphCacheFallback && cacheEnv) {
        const toStore: ({ text: string; from: string; to: string; service: string } & {
          translation: string
        })[] = []
        missIndexes.forEach((targetIndex, missIndex) => {
          const translation = list[missIndex]
          if (typeof translation === 'string') {
            hits[targetIndex] = translation
            if (translation.trim()) {
              toStore.push({ ...cacheItems[targetIndex], translation })
            }
          }
        })
        if (toStore.length > 0) {
          // 原版 `Lwe()` 不阻塞渲染：写主缓存失败时自动降级写站点回退缓存。
          void setParagraphCache(toStore, cacheEnv)
        }
      } else if (list) {
        missIndexes.forEach((targetIndex, missIndex) => {
          const translation = list[missIndex]
          if (typeof translation === 'string') hits[targetIndex] = translation
        })
      }
      return hits as string[]
    }
    return null
  } catch {
    return null
  }
}

/**
 * 生成页面上下文（AI 精翻 / `enableAIContext` 用）。
 *
 * 原版语义（options/entry.js + popup 的 `toggle-ai-context` 开关）：翻译前
 * 先**分析文章主题与写作风格**，把结果注入 AI 提示词的
 * `{{title_prompt}}` / `{{summary_prompt}}` 占位符。
 *
 * 原版的分析提示词正文由服务端下发，本项目无远端子系统 ⇒ 这里用
 * **本地可得的标题与首段摘要**作为等价的上下文（SPEC §3.2 排除远端子系统）。
 */
function buildPageContext(): { titlePrompt: string; summaryPrompt: string } {
  const title = (document.title ?? '').split(TITLE_DELIMITER)[0].trim()
  const firstParagraph = state.paragraphs[0]?.text?.trim() ?? ''
  const summary = firstParagraph.length > 400 ? `${firstParagraph.slice(0, 400)}…` : firstParagraph
  return {
    titlePrompt: title ? `\n\n## Article Title\n${title}` : '',
    summaryPrompt: summary ? `\n\n## Article Summary\n${summary}` : '',
  }
}

/** 送给提取模型的正文上限（字符）。 */
const ARTICLE_TERM_TEXT_LIMIT = 6000

/** 本页是否启用智能提取术语（原版 `articleTerminologyMatches` 语义）。 */
function shouldExtractArticleTerms(settings: UserSettings, pageUrl: string): boolean {
  if (settings.enableArticleTerminology === false) return false
  const matches = settings.articleTerminologyMatches
  if (matches === undefined) return true
  if (!Array.isArray(matches) || matches.length === 0) return false
  return matchUrlPattern(pageUrl, matches)
}

/**
 * 智能提取术语（原版 `articleTerminology` 会话的最小等价实现）。
 *
 * 翻译前把正文样本发给 background（`terms:extract`）：
 * - background 只在当前服务是 AI 时调用模型，非 AI 直接返回空；
 * - 结果缓存进 `state`，随后每个翻译请求都带上它 ⇒ 并入
 *   `{{terms_prompt}}`，保证本页后续译法一致。
 * 未启用 / 网址不匹配 ⇒ 直接返回空（零额外请求）。
 */
let articleTermsInFlight: {
  key: string
  promise: Promise<Array<{ k: string; v: string }>>
} | null = null

async function extractArticleTerms(
  settings: UserSettings,
  from: string,
  to: string,
  service: string,
  pageUrl: string,
): Promise<Array<{ k: string; v: string }>> {
  if (!shouldExtractArticleTerms(settings, pageUrl)) {
    state.articleTerms = []
    state.articleTermsKey = ''
    state.articleTerminologyActive = false
    articleTermsInFlight = null
    return []
  }
  const key = `${pageUrl}|${to}|${service}`
  const pending = articleTermsInFlight
  if (pending?.key === key) return pending.promise
  if (state.articleTermsKey === key) return state.articleTerms
  state.articleTerms = []
  state.articleTerminologyActive = false
  const text = state.paragraphs
    .slice(0, 120)
    .map((paragraph) => paragraph.text)
    .join('\n')
    .slice(0, ARTICLE_TERM_TEXT_LIMIT)
    .trim()
  if (!text) {
    state.articleTermsKey = ''
    return []
  }
  state.articleTermsKey = key
  const promise = (async (): Promise<Array<{ k: string; v: string }>> => {
    try {
      const response = (await chrome.runtime.sendMessage({
        type: 'terms:extract',
        payload: { text, from, to, service },
      })) as {
        ok?: boolean
        data?: { terms?: Array<{ k?: unknown; v?: unknown }>; isAI?: boolean }
      }
      if (!response?.ok) {
        if (state.articleTermsKey === key) state.articleTermsKey = ''
        return []
      }
      if (state.articleTermsKey !== key) return []
      state.articleTerminologyActive = response.data?.isAI === true
      const terms = (response.data?.terms ?? [])
        .map((item) => ({ k: String(item.k ?? ''), v: String(item.v ?? '') }))
        .filter((item) => item.k && item.v)
      state.articleTerms = terms
      return terms
    } catch {
      if (state.articleTermsKey === key) state.articleTermsKey = ''
      return []
    }
  })()
  articleTermsInFlight = { key, promise }
  try {
    return await promise
  } finally {
    if (articleTermsInFlight?.promise === promise) articleTermsInFlight = null
  }
}

/**
 * 翻译页面标题（原版 `SN()`，entry.js:16327）。
 *
 * - 标题里已经有分隔符 → 认为是已翻译过的，跳过；
 * - 单独发一次请求（原版是独立的一次翻译，force: true）；
 * - 结果写成「译文 --- 原文」（原版 `EGe()` entry.js:16321）。
 */
async function translateTitle(to: string, pageLang: string): Promise<void> {
  const original = document.title
  if (!original || original.includes(TITLE_DELIMITER)) return
  const settings = state.settings
  if (!settings) return
  // 原版 `YU()`（`content_main.js:2437435`）：
  //   `let n = await vt({text:t})`
  // —— 标题语言的检测走**和正文完全相同**的 `Tt()` 投票链，不是启发式。
  // ⚠️ 2026-12-05（F-211）：此前这里是 `guessLanguage(original, pageLang)`，
  // 即「非拉丁按字符集、拉丁用页面语言」的兜底。后果：法语/德语标题被判成
  // 页面语言 ⇒ `from` 错了 ⇒ 引擎可能判定「原文已是目标语言」而不译。
  // 正文段落早已改成完整投票（`localLangs`），标题漏了 —— 两头不一致。
  //
  // ⚠️ 优先级与正文 `froms` 一致（`index.ts` 的
  // `const froms = requestFrom !== 'auto' ? … : localLangs`）：
  // **用户显式 / 网址强制的源语言优先，检测结果只在 auto 时兜底**。
  // 否则像 `sourceLanguageUrlPattern: {ja: …}` 这种强制场景，正文用 `ja`、
  // 标题却因投票返回 `auto` ⇒ 同一页两种 `from`（实测回归）。
  const requestFrom = effectiveSourceLanguage(settings)
  let from = requestFrom
  if (requestFrom === 'auto') {
    const [detected] = await detectLocalLanguages([original], settings, pageLang, requestFrom)
    from = detected
  }
  state.originalTitle = original
  const round = state.controller
  const translations = await requestTranslation([original], from, to)
  // 请求飞行中被取消（restoreTitle 把 originalTitle 清空 / 会话已 abort）
  // ⇒ 不得再改写标题，否则「显示原文」后标题又变回译文。
  if (state.originalTitle !== original) return
  if (round?.signal.aborted) return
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
 *
 * ⚠️ 2026-11-15 按原版 `X9(e)`（W:25871-25904）补齐：原版查的是
 * **自身或祖先链**上是否命中 `immersive` / `formatHtml` / `classList.contains(Rt)`。
 * 本项目等价物：
 * - `OWN_MUTATION_ATTR`：本扩展刚改过的节点（等价原版临时 `immersive` 标记），
 *   由 `markOwnMutation()` 打在**原文容器**上，下一轮宏任务清除 ——
 *   这是「插译文不触发重扫」的关键（原版靠 `XQe()` 的 `X9(e.target)`）；
 * - `AGENT_MARK_ATTR`：译文 wrapper 自有标记；
 * - `TRANSLATION_ONLY_ATTR`：仅译文模式改写过的容器；
 * - `LOADING_ATTR`：loading 指示器（我们自己插的）；
 * - `TARGET_WRAPPER` class：译文 wrapper 本身（原版 `Rt`）。
 */
function isInsideOwnTranslation(node: Node | null): boolean {
  // 原版 `X9()`（entry.js:25871-25905）：**节点自身**标了 `immersive` 就算自有
  // （长段落自动换行就是这种：被切开的文本节点与新插入的文本节点）。
  if (isOwnNode(node)) return true
  let element: Element | null = node instanceof Element ? node : (node?.parentElement ?? null)
  while (element) {
    if (
      isOwnNode(element) ||
      element.hasAttribute(OWN_MUTATION_ATTR) ||
      element.hasAttribute(AGENT_MARK_ATTR) ||
      element.hasAttribute(TRANSLATION_ONLY_ATTR) ||
      // D-027：loading 指示器是我们自己插的，不能触发动态重扫。
      element.hasAttribute(LOADING_ATTR) ||
      // 原版 `Rt`（`immersive-translate-target-wrapper`）：译文 wrapper 自身。
      element.classList.contains(TARGET_WRAPPER)
    ) {
      return true
    }
    element = element.parentElement
  }
  return false
}

/**
 * SPA 换页检查（原版 `KQe()` @2373028 → `Tge()` @2373352 → `rYe()` @2383492）。
 *
 * `rYe()` 在命中的站点规则变化时：**清理旧会话 → 按新 URL 合并规则 →
 * 防抖 → 重建翻译会话**。此前本项目完全没有这条链：SPA 换页后仍用旧页的
 * `generalRule`（正文容器 / 排除规则 / 富文本开关都可能是错的），
 * 属于「出厂生效但用户配置完全不生效」的功能缺口。
 *
 * @returns `true` = 这一批 mutation 由 URL 变化接管，不再做普通动态重扫。
 */
async function checkUrlChange(
  settings: UserSettings,
  translationArea: 'body' | 'main',
): Promise<boolean> {
  const currentUrl = window.location.href
  if (!isUrlChanged(state.currentUrl, currentUrl)) return false
  const previousRuleIds = [...state.ruleIds]
  // 原版 `KQe()` 无条件回写 `currentUrl`；同步回写也让同一轮里的其它
  // mutation 回调不会重复判定为换页。
  state.currentUrl = currentUrl

  // 原版 `Ex(e.currentUrl)`：background 按新 URL 重匹配规则并回传指纹。
  const fresh = (await loadSettings(currentUrl)) ?? settings
  const action = decideUrlChangeAction({
    urlChanged: true,
    previousRuleIds,
    currentRuleIds: state.ruleIds,
    config: {
      urlChangeUpdateRule: fresh.generalRule.urlChangeUpdateRule !== false,
      enableSiteAutoTranslate: fresh.generalRule.enableSiteAutoTranslate !== false,
    },
    hasTranslation: state.renders.size > 0 || state.translated.size > 0,
  })
  if (action === 'none') {
    // 原版 `Tge()`（`entry.js:25372`）：
    // ```js
    // return !!(await rYe(e) || (pge(e, t), rule.mutationConfig.enableUrlChange && ZQe(e)));
    // ```
    // ⇒ **规则没变**（`rYe()` 返回 false）时，原版会
    // ① 重新匹配规则（`pge()`）② 若 `mutationConfig.enableUrlChange`
    // ⇒ `ZQe()`：**延迟 `urlChangeDelay` 后重翻**。
    //
    // ⚠️ `enableUrlChange` **出厂未设置**（原版 `mutationConfig` 只有 5 个字段）
    // ⇒ 恒 falsy ⇒ 默认**不触发**；只有 `drizzle` / `yahoo` 两条站点规则
    // 用 `mutationConfig.add` 置 true ⇒ 那个开关才生效。
    if (!urlChangeEnabled(fresh.generalRule.mutationConfig)) return false
    if (
      !shouldRestartAfterUrlChange({
        urlChangeDelay: fresh.generalRule.urlChangeDelay,
        hasTranslation: state.renders.size > 0 || state.translated.size > 0,
      })
    ) {
      return false
    }
    // 原版 `ZQe()`：`setTimeout(() => u2(e_ctx), e.urlChangeDelay)`
    // ⇒ 延迟后重翻（共用同一个命名防抖定时器，后一次换页会取代前一次）。
    void scheduleUrlChangeRestart(fresh.generalRule.urlChangeDelay ?? 0).then((proceed) => {
      if (!proceed) return // 被后一次换页取代
      translatePageSafe({ area: translationArea })
    })
    return false
  }
  if (action === 'reset') {
    // 原版 `!enableSiteAutoTranslate && translateState!="original"` ⇒ `Uc()`
    cancelPageTranslation()
    return true
  }

  // 原版 `zC("updateRuleByUrlChange", t.mutationChangeDelay || 50)`。
  const proceed = await scheduleUrlChangeRestart(
    urlChangeDebounceMs(fresh.generalRule.mutationChangeDelay),
  )
  if (!proceed) return true // 被后一次换页取代
  if (!state.controller || state.controller.signal.aborted) return true // 期间取消了翻译
  // `translatePage()` 自己会 abort 旧会话并还原上一轮渲染（等价 `Uc(!1)`），
  // 重新 `loadSettings()` 合并新规则（等价 `bm()` / `fge()`），
  // 重新扫描并渲染（等价 `mge()`）。
  translatePageSafe({ area: translationArea })
  return true
}

/**
 * 动态重扫的段落 id 偏移（单调递增）。
 *
 * 原版对应：`CO`（`content_main/entry.js:24733` `let CO = 0`）在每次 `x()`
 * 开始时 `CO++`（W:25567），并把该值写成段落的 `imtExpectedVersion`（W:25586）。
 * ⇒ 原版的动态段落 id 是**全局单调**的，不会与此前任何一轮撞车。
 */
let dynamicParagraphIdOffset = 0

function nextParagraphIdOffset(): number {
  dynamicParagraphIdOffset += 1_000
  return dynamicParagraphIdOffset
}

/**
 * 装上动态重扫的观察器（翻译会话期间有效）。
 *
 * ⚠️ 2026-11-15 阶段 3：**换成原版 `vge()` 的 dirty-root 批处理队列**
 * （原版 `content_main/entry.js` `W:25403-25817`），替换此前的
 * 「去抖 + 全页重扫 + 源文本去重」简化实现。依据与逐项出处见
 * `docs/delivery/DESIGN.md` §17.6（原文 `docs/process/archive/DYNAMIC-QUEUE-REPLICA-PLAN.md`）。
 *
 * 关键口径（原版为准）：
 * - `enableObserver === false` ⇒ **只清理、不退化重扫**（`C9()` W:24980-24985）；
 * - mutation 记录先折算成 **dirty root**，再进 50ms tick 的批处理队列；
 * - 出队时 `S()` 分解 → `i` 过滤 → `C()` 去重 → `x()` 以 root 为范围逐段落解析；
 * - `paragraphStableWindow` 的判定发生在 `x()` 内、出队后、段落解析前。
 */
function setupDynamicRescan(
  settings: UserSettings,
  translationArea: 'body' | 'main',
  controller: AbortController,
): { observeIgnoredElement: (element: Element) => void } | null {
  // 原版 `tw()` @2361102 / `AO()` @2366559：`mutationConfig.enableObserver === false`
  // ⇒ 不挂动态容器观察器（页面此后新增内容不补翻）。此前本项目无条件挂观察器，
  // 用户在 options 里关掉该配置也完全无效 —— 2026-11-08 代码审查补接线。
  if (settings.generalRule.mutationConfig?.enableObserver === false) {
    console.log('[content] 动态重扫已按 mutationConfig.enableObserver=false 关闭')
    return null
  }
  // 原版 `Lr()`（`content_main/mK_2.js:18376`）：
  // `let isMutationTranslationExcludeUrl = gt(url, config.mutationBlockUrls);`
  // 消费点 `content_main/entry.js:24727`（mutation 观察器早退）与
  // `:24791`（**不注册 dynamicContainerObserver**）
  // ⇒ 网址命中 `mutationBlockUrls` ⇒ **整个动态重扫不挂**。
  if (matchUrlPattern(location.href, settings.mutationBlockUrls ?? [])) {
    console.log('[content] 动态重扫已按 mutationBlockUrls 关闭')
    return null
  }
  const rule = settings.generalRule
  // 原版 @2374143：除自有译文元素外，命中 `mutationExcludeSelectors` 或
  // `excludeSelectors`（去掉两条内容级选择器）的节点也不触发重扫。
  // 缺这一步 ⇒ 被站点规则排除的容器里动态插入的内容会被重扫并翻译（多译）。
  //
  // ⚠️ `mutationExcludeContainsSelectors` **不能并进来**：它是 `ece()` 的
  // 「自身或后代命中」语义（@2378730），且出厂含 `body`；并入 `closest` 链
  // 会让每个节点都命中 `body` ⇒ 动态重扫彻底失效。单独在下方按 root 判定。
  const ignoreSelectors = buildMutationIgnoreSelectors(
    rule.mutationExcludeSelectors ?? [],
    rule.excludeSelectors,
  )
  const isBlock = createBlockJudge({
    blockSelectors: [
      ...(rule.allBlockTags ?? []).map((tag) => tag.toLowerCase()),
      ...rule.extraBlockSelectors,
    ],
    extraBlockSelectors: rule.extraBlockSelectors,
    extraInlineSelectors: [...rule.extraInlineSelectors, ...rule.additionalInlineSelectors],
    atomicBlockSelectors: rule.atomicBlockSelectors,
  })

  /**
   * **隐藏元素变可见后重新处理**（原版 `GQe` + `qQe` + `bge` + `jp`）。
   *
   * 见 `src/content/ignored-elements.ts` 的逐字取证。
   */
  const ignoredWatcher = createIgnoredElementWatcher({
    isStillHidden: (element) => isHiddenElement(element),
    // 「页面改了 class/style 之后」的判据：**只看有没有布局**。
    // ⚠️ 不能用 `opacity === "0"`：滚动渐显页面在加 `.in` 类的那一刻，
    // 计算样式仍是 `opacity: "0"`（CSS 过渡下一帧才开始）⇒ 严格判据会
    // 永远判成「仍隐藏」⇒ 永远译不到（用户「滚到新视口不翻译」的真因）。
    // 而维基的 `.vector-dropdown-content`（`opacity: 0` 的下拉菜单）页面
    // 从不改它 ⇒ 不会被重新处理 ⇒ 不会多译（原版也不译它们）。
    isRevealedAfterChange: (element) => {
      const view = element.ownerDocument?.defaultView
      if (!view) return false
      try {
        if (view.getComputedStyle(element).display === 'none') return false
        const rect = element.getBoundingClientRect()
        return rect.width > 0 || rect.height > 0
      } catch {
        return false
      }
    },
    // 原版 `containerVisibleObserver`（`QQe()` @2372066）：rootMargin 用
    // 视口观察器那套（`yge(config)`）。这是「滚动渐显」页面能真正生效的
    // 关键 —— IntersectionObserver 的回调在帧末跑，此时 CSS 过渡已开始。
    createIntersectionObserver: (callback) =>
      new IntersectionObserver(callback as IntersectionObserverCallback, {
        rootMargin: viewportRootMargin(rule),
        threshold: 0,
      }),
    onRevealed: (element) => {
      // 原版 `jp(t, e)`：重新走一遍该元素的段落（**立即翻译**，不走视口门禁）。
      void parseRoot(
        element,
        {
          shouldParseParagraph: () => ({ shouldParse: true }),
          onParsed: () => {},
          shouldContinue: () => !controller.signal.aborted,
        },
        // 跳过「已经排过队」的段 + 登记本路径翻过的段
        // ⇒ 同一段不会被「视口观察器 / 动态重扫 / 本路径」各发一次。
        'skipAndMark',
      )
    },
  })
  controller.signal.addEventListener('abort', () => ignoredWatcher.dispose())

  /**
   * 原版 `Y9(e, E, opts, "dynamic")`（W:21690-21729）的等价执行体：
   * **以 root 为扫描根**跑一遍 `scanParagraphs()`，逐段落过门禁，
   * 把放行的段落交给 `translateRound()`。
   *
   * 与首轮的区别只有三点（都是原版口径）：
   * 1. 扫描根 = dirty root（不是整页）；
   * 2. 带 `shouldParseParagraph` 门禁（稳定窗口判定）；
   * 3. 段落 id 用偏移，避免与首轮撞车。
   */
  /**
   * 对 root 子树内命中 `likePreSelectors` 的元素做 `<pre>` 空行压缩。
   *
   * 原版 `entry.js:25470` 在 `TreeWalker` 遍历里逐元素判定，本项目的
   * `scanParagraphs()` 自己走 DOM ⇒ 这里在扫描前用 `querySelectorAll` 一次
   * 命中所有候选（语义等价：原版也是「扫描到该元素时处理」）。
   */
  const applyPreNewlineTransform = (
    root: Element,
    selectors: readonly string[],
    forceFormatPre = false,
  ): void => {
    if (!selectors.length) return
    const candidates = new Set<HTMLElement>()
    for (const selector of selectors) {
      if (!selector) continue
      try {
        if (root instanceof HTMLElement && root.matches(selector)) candidates.add(root)
        for (const el of root.querySelectorAll<HTMLElement>(selector)) candidates.add(el)
      } catch {
        // 站点规则里的非法选择器 ⇒ 跳过该条，不影响其余。
      }
    }
    for (const el of candidates) transformPreTagNewLines(el, { forceFormatPre })
  }

  const parseRoot = async (
    root: Element,
    gate: {
      shouldParseParagraph: (paragraph: {
        container: Element
        commonAncestorContainer: Element
      }) => {
        shouldParse: boolean
      }
      onParsed: (paragraph: unknown) => void
      shouldContinue: () => boolean
    },
    /**
     * 「已排过队」（同容器 + 同源文本）的段的处理方式。
     *
     * - `skip`  ：跳过（不再翻译）。
     * - `skipAndMark`：跳过**并登记**（本路径刚翻过，别处别再翻）。
     * - `none`  ：不处理（照旧）。
     *
     * ⚠️ **登记（mark）只能由「隐藏元素重新处理」那条路做**（2026-11-21
     * 实测踩坑）：动态队列的 dirty root 可能是 body 级 ⇒ 它会把**首轮扫描
     * 已排过队**的段再收一遍；若它也登记，首轮那些段就永远发不出去
     * ⇒ 快照矩阵 P2-C1 段落数 197→186、漏译 0.5%→4.6%（实测）。
     */
    queuedMode: 'none' | 'skip' | 'skipAndMark' = 'none',
  ): Promise<void> => {
    const round = currentTranslateRound
    if (!round || !state.controller || state.controller.signal.aborted) return
    // 原版 `w()` 开头 `if (!shouldContinue()) return` 的等价保护：
    // 文档已失效（页面卸载 / 测试 teardown）时不再扫描。
    if (typeof document === 'undefined' || !document.body) return
    // 原版 `entry.js:25470`：遍历 DOM 时，命中 `likePreSelectors` 且
    // `isTransformPreTagNewLine` 为真的元素，先做 `<pre>` 连续空行压缩。
    // ⚠️ 出厂 `isTransformPreTagNewLine = false`，但 808 条站点规则里
    // **30 条显式置 true**（`dist/site-rules.json` 实测）⇒ 不是死配置。
    if (rule.isTransformPreTagNewLine) {
      applyPreNewlineTransform(root, rule.likePreSelectors ?? [], rule.forceFormatPre === true)
    }
    const { paragraphs } = scanParagraphs({
      ...buildScanOptions(root, rule, translationArea, {
        // ⚠️ 段落 id 必须**单调递增**：原版用全局版本号 `CO`（W:24733 / W:25567）
        // 保证每轮动态重扫的 id 不与此前任何一轮撞车。本项目若用
        // `state.paragraphs.length + 1` 作偏移，第 2 轮动态重扫会与第 1 轮
        // 拿到同一批 id ⇒ `state.translated`（按 id 记「已翻译」）被污染。
        idOffset: nextParagraphIdOffset(),
        skipOwnTranslations: true,
      }),
      // 动态重扫里命中的隐藏元素同样要登记（原版 `onIgnoreElement`），
      // 否则它们变可见后仍不会被翻译。
      onIgnoreElement: (element) => ignoredWatcher?.observe(element),
      shouldParseParagraph: (paragraph) => gate.shouldParseParagraph(paragraph),
      onParsed: (paragraph) => {
        // 原版 `bO()`（`entry.js:23193`）在**解析期**给公共祖先容器打
        // 「已译段落」标记 —— 打标发生在 `Y9()` 的 `onParagraph` 里
        // （`entry.js:21712` `await bO(e, o, …)`），**早于**译文渲染。
        // ⇒ 本项目的「解析期」等价物就是 `scanParagraphs()` 的 `onParsed` 回调。
        markParsedParagraph(paragraph)
        gate.onParsed(paragraph)
      },
      shouldContinue: gate.shouldContinue,
    })
    if (paragraphs.length === 0) return
    // 原版 x() → Y9(e, E, {...}, "dynamic") 直接翻译该 root 内的段落，
    // **不走可见性观察器**（可见性观察是本项目首轮的「视口 + 2 屏」策略）。
    //
    // ⚠️ **必须排除「已经翻过」的段落**（2026-11-15 实测踩坑）：
    // 原版靠 **mark 管理器**（`$n.hasMark`，W:25623）记住「这个元素已处理过」，
    // 重扫时跳过 ⇒ 同一段落只翻一次。少了这一步 ⇒ dirty root 若是 body 级，
    // 整页已译段落被再翻一遍（实测 10 → 98 份译文，严重多译）。
    //
    // 本项目等价判据 = **`state.renders` 里按「容器 + 源文本」精确匹配**
    // （见 `translatedContainers` 上方说明：容器级会误判同 `<td>` 多段，
    //  源文本节点对象判据会因重扫时节点重建而失效 —— 真实 P2 页诊断确认）。
    // `restoreParagraph()` + `state.renders.delete()` 后该段自动回到「未翻」
    // ⇒ 外部改动时能被重翻，生命周期成对。
    const translatedByContainer = new Map<Element, Set<string>>()
    for (const render of state.renders.values()) {
      const container = render.paragraph.container
      if (!container) continue
      let texts = translatedByContainer.get(container)
      if (!texts) {
        texts = new Set()
        translatedByContainer.set(container, texts)
      }
      texts.add(render.paragraph.text)
    }
    const fresh = paragraphs.filter((paragraph) => {
      if (!paragraph.container) return true
      if (translatedByContainer.get(paragraph.container)?.has(paragraph.text)) return false
      // **在途**（本轮已接手、还没渲染）⇒ 跳过。
      //
      // 原版等价物：`bO()` 解析时 `s.paragraphs.push(t)` + `oce()` 查重
      // （`all-functions.js:10196` / `:9292`）⇒ 已登记的段不再翻第二遍。
      //
      // ⚠️ **不能用「已排队」（`isAlreadyQueued`）来做这件事**：
      // 「已排队」= 进了队列但可能**永远发不出去**（等视口门禁）
      // ⇒ 拿它拦截会让首轮那些段永远翻不了（快照矩阵 P2-C1 段落数 197→186、
      // 漏译 0.5%→4.6%，实测；v0.0.45 → v0.0.45b 的回退原因）。
      if (isInFlight(paragraph)) return false
      if (queuedMode !== 'none' && isAlreadyQueued(paragraph)) return false
      return true
    })
    if (fresh.length === 0) return
    if (queuedMode === 'skipAndMark') {
      // 本路径刚翻过这些段 ⇒ 登记，避免动态队列再翻一遍。
      for (const paragraph of fresh) markQueued(paragraph)
    }
    await round(fresh)
  }

  const queue = createDynamicRescan({
    rule: {
      repeatTranslateNum: rule.repeatTranslateNum,
      excludeSelectors: rule.excludeSelectors,
      mutationExcludeSelectors: rule.mutationExcludeSelectors,
      mutationExcludeContainsSelectors: rule.mutationExcludeContainsSelectors,
      mutationConfig: rule.mutationConfig,
    },
    ignoreSelectors,
    isBlock,
    // 动态队列路径：照旧（不跳过已排队的段）——
    // 跳过会误杀「首轮扫描已排队、但观察器没捡到」的段（快照矩阵 P2-C1 回归，实测）。
    parseRoot,
    checkUrlChange: () => checkUrlChange(settings, translationArea),
    isCancelled: () => controller.signal.aborted,
    isOwnTranslation: (node) => isInsideOwnTranslation(node),
    // 原版 `c2()` 的「删译文 + 清段落记录」在本项目必须成对做：
    // 只删 DOM 译文会让 `state.renders` 与 DOM 失步 ⇒ 该段落永久丢译文。
    restoreContainer: (container) => {
      for (const [id, render] of [...state.renders]) {
        const target = render.paragraph.container
        if (!target) continue
        if (target !== container && !container.contains(target)) continue
        restoreParagraph(render)
        state.renders.delete(id)
        state.translated.delete(id)
      }
    },
  })

  const observer = queue.observer as MutationObserver
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
  })
  controller.signal.addEventListener('abort', () => {
    observer.disconnect()
    queue.cancel()
  })
  // 原版 `C9(e)`（W:16169-16177）在会话销毁时调用 `cancelDynamicObserverWork()`
  // + `disconnect()` + 置 `dynamicObserverWorkCancelled = true`。
  // 本项目的「会话销毁」= 页面卸载 ⇒ 补 `pagehide` 钩子，
  // 否则页面关闭后 50ms tick 仍会跑（访问已销毁的 document）。
  window.addEventListener(
    'pagehide',
    () => {
      observer.disconnect()
      queue.cancel()
      ignoredWatcher.dispose()
    },
    { once: true },
  )

  return {
    /** 登记一个「扫描时隐藏」的元素（原版 `onIgnoreElement`）。 */
    observeIgnoredElement: (element: Element) => ignoredWatcher.observe(element),
  }
}

/**
 * 扫描根：**两个口径都扫整页**（`document.body`）。
 *
 * D-019 第二步（2026-11-25 定案）：原版 `mge()`
 * （`recovery-v1.34.4-unpack/wakaru-unpack/content_main-entry-auto/entry.js:24784`）
 * 在 `"main"` 口径下的流程是：
 * ```js
 * let { bodyIsRoot, bodyNode, articleNode, preElements } = await hp("body_filter_ms", () => pge(e, Si(e.ctx)));
 * if (bodyNode && articleNode) { ...preElements...; await hp("build_container_ms", () => jp(bodyNode, e)); }
 * if (bodyIsRoot) { return; }                       // ← 只有 bodyIsRoot 才提前结束
 * let l = rule.mainFrameSelector ? [...document.querySelectorAll(rule.mainFrameSelector || "")] : [];
 * if (l.length <= 0) { l = [document.body]; }
 * for (let u of l) { await hp("build_container_ms", () => jp(u, e)); }
 * ```
 * ⇒ **`bodyNode` / `articleNode` 不收窄扫描根**：先 `jp(bodyNode)` 建容器，
 * 之后（除非 `bodyIsRoot`，出厂 `false`）仍然 `jp(document.body)` 扫整页。
 * `bodyNode` 只用于 ① 容器构建顺序 ② AI 术语上下文分组（`a2()` 的
 * `inArticleContext`）③ 长页复用（`oqe()`）。
 *
 * 实测证据（2026-11-25，edge 快照 P4-C1，main 口径两侧对照）：
 * - 原版 main 口径译文段落 **421**，body 口径 **424**，两者只差 3 段
 *   （`References` 标题 + 2 条参考书目）⇒ 原版 main ≈ body，**不是**「只译正文」；
 * - 原版 main 口径**译了** TOC 侧栏与外观设置侧栏的 `<NAV>` 内容
 *   （"hide" / "(Top)" / "Bibliography" / "Appearance" / "Small" / "Dark" 等 12 段），
 *   而这些节点在维基的 `#bodyContent` **之外** ⇒ 原版 main 口径确实扫整页；
 * - 我们此前在 main 口径按 `articleSelector`（`#bodyContent`）收窄扫描根
 *   ⇒ 这 12 段全漏，官方比较器判定 **漏译 12/421 (2.9%) > 2.0% 门限**。
 *
 * ⇒ 口径改为：**扫描根恒为 `document.body`**；`main` 与 `body` 的差别只剩
 * **排除项**（`Si()`：`main` 保留 `selectors` / `excludeSelectors` /
 * `excludeSelectorsRegexes` 并施加 `DQe()` 的 `default-translate="no"` 标记；
 * `body` 三者清空）—— 见 `buildScanOptions()`。
 */
function resolveScanRoot(rule: GeneralRule, translationArea: 'body' | 'main'): Element {
  void rule
  void translationArea
  return document.body
}

/**
 * 扫描选项（`translatePage` 与**动态重扫**共用）。
 *
 * 口径见 DESIGN §12.3 / §12.4；注释随代码一起搬过来。
 */
/**
 * `body`（整页）口径下生效的 `excludeSelectors`。
 *
 * 原版 `Hi()`（`content_main.js` @2489125）的 `state.translationArea==="body"`
 * 分支字面写着 `r=[]; o=[]; a={}`（`selectors` / `excludeSelectors` /
 * `excludeSelectorsRegexes` 全清），**但真机行为与该字面不符** —— 原版 v1.35.4
 * 扩展 + CFT 131 实测（`translateTheWholePage`）：
 *
 * | 页面 | 采集时状态 | 页头 wrapper |
 * |---|---|---|
 * | P2 `gpe.wikipedia.org` | `Original` | **6 段**（`Search`/`Donate`/`Create account`/`Log insyd`/…）|
 * | P4 `en.wikipedia.org` | `Translated` | **0 段** |
 *
 * P4 的页头 `<header class="vector-header">` 在 `body` 口径下**仍被排除**，
 * 且 `headerDt: null`（没有 `default-translate` 属性）⇒ 排除来自站点规则的
 * `.vector-header`，说明 `excludeSelectors` **并没有被清空**。
 *
 * 两页差异的真实来源是出厂 `defaultAlwaysTranslatedUrls`
 * （`['twitter.com','x.com','www.reddit.com','www.kadaza.com','en.wikipedia.org',
 * '*.medium.com','news.ycombinator.com']`，`enableDefaultAlwaysTranslatedUrls: true`）
 * 含 `en.wikipedia.org` 不含 `gpe.wikipedia.org` ⇒ P4 页面加载即由 `main`
 * 口径自动翻译过一轮，`<header>` 被打上 `default-translate="no"` 且
 * `restorePage` 不清该属性；P2 没有这一轮。
 *
 * ⇒ `body` 口径**保留整份 `excludeSelectors`**（与 `main` 一致），页头是否被排除
 * 自然由「有没有 `main` 首轮留下的标记」决定，两种页面的可观察行为都与原版一致。
 * 唯一清空的是 `selectors`（白名单）—— 那是 `Hi()` 里可靠的部分，
 * 且 P2/P4 都没有站点级 `selectors`，清空不改变任何页面结果。
 */
function bodyAreaExcludeSelectors(excludeSelectors: readonly string[], root: Element): string[] {
  const area: ParentNode = root.ownerDocument ?? root
  // 页面上还有 `main` 首轮打的 `default-translate` ⇒ 该页早已按 `main` 翻译过
  // （出厂 `defaultAlwaysTranslatedUrls` 命中，如 `en.wikipedia.org`）
  // ⇒ 原版此路径下排除表实际未被清空，照留。
  const translatedByMain = area.querySelector('[default-translate]') !== null
  return translatedByMain ? [...excludeSelectors] : []
}

function buildScanOptions(
  root: Element,
  rule: GeneralRule,
  translationArea: 'body' | 'main',
  extra: { idOffset?: number; skipOwnTranslations?: boolean } = {},
) {
  // 原版 `preTranslateLimiter`（entry.js:19095-19106）：仅 `"main"` 口径生效。
  //
  // `rule` 是 zod `looseObject` 推断出的 `GeneralRule`（带索引签名），
  // 直接满足 `applyPreTranslateLimiter` 的 `Record<string, unknown>` 约束，
  // 无需 `as unknown as` 断言。
  // ⚠️ `body` 口径**也保留**站点规则的 `selectors` / `excludeSelectors`（2026-12-06）。
  //
  // 早期照搬 `Si()` 在这里返回空数组，真机复核证明不符合原版：
  // 原版实采 P4-C1 的 `<footer>` 段落数 = 0 ⇒ `[default-translate]`
  // （`excludeSelectors` 成员）依然生效；维基 `.vector-header` 同样生效。
  // 清空则多译 `Donate` / `Create account` / `Log in` 3 段（134 vs 117 wrappers）。
  //
  // `preTranslateLimiter` 仍然**只在 `main` 口径**生效（那是它自己的语义）。
  // `preTranslateLimiter` 只在 `main` 口径生效（它自身的语义）；
  // `body` 口径直接用站点规则原值。
  const limited =
    translationArea === 'main'
      ? applyPreTranslateLimiter(rule, [...rule.selectors], [...rule.excludeSelectors])
      : {
          selectors: [] as string[],
          excludeSelectors: bodyAreaExcludeSelectors(rule.excludeSelectors, root),
        }
  return {
    root,
    ...extra,

    blockMinWordCount: rule.blockMinWordCount,
    blockMinTextCount: rule.blockMinTextCount,
    paragraphMinTextCount: rule.paragraphMinTextCount,
    paragraphMinWordCount: rule.paragraphMinWordCount,
    // 原版 v1.36.5 `A()`：段落尾部匹配该正则的节点在聚段时剔除（3 条站点规则）
    skipTrailTextRegex: rule.skipTrailTextRegex,
    // 原版 `paragraphGroupingRules`（v1.35.4）：导航/表格行二次切分。
    paragraphGroupingRules: rule.paragraphGroupingRules,
    // 原版 F() 的浮动元素计数器（默认 4），渲染时给后续段落加 display:inline
    floatBlockEffectParagraphs: rule.floatBlockEffectParagraphs,
    // ⚠️ **`body` 口径不再清空站点规则的 `selectors` / `excludeSelectors`**
    // （2026-12-06 真机复核后修正）。
    //
    // `Si()`（`entry.js:20389`）看起来在 `body` 下做了
    // `selectors=[]; o=[]; excludeSelectorsRegexes={}`，早期实现照搬了它。
    // 但**原版实际运行结果与之矛盾**，两条硬证据：
    //
    // 1. 原版 `translateTheWholePage` 与 `translateTheMainPage` 在同一页面
    //    （维基 `Translation`）产出**完全相同**：127 wrappers / header 0 / TOC true
    //    ⇒ `body` 并未变成「页头页脚照译」。
    // 2. 原版实采 P4-C1 里 **`<footer>` 段落数 = 0**
    //    ⇒ `[default-translate]`（在 `excludeSelectors` 里）**依然生效**
    //    ⇒ `excludeSelectors` **没有被清空**。
    //
    // 反过来，照搬清空会让维基 `.vector-header`（站点规则 `excludeSelectors`
    // 成员）失效 ⇒ 我方多译 `Donate` / `Create account` / `Log in` 3 段
    // （原版 117 wrappers vs 我方 134）。
    //
    // ⇒ `selectors` / `excludeSelectors` 两个口径一致保留；
    //   只有 `excludeSelectorsRegexes` 仍按 `Si()` 在 `body` 下清空
    //   （`[default-translate] a` 的短链接规则，见下方注释）。
    selectors: limited.selectors,
    excludeSelectorsRegexes: (translationArea === 'body'
      ? {}
      : (rule.excludeSelectorsRegexes as ExcludeRegexpTable | undefined)) as ExcludeRegexpTable,
    excludeSelectors: [
      ...limited.excludeSelectors,
      // 原版 @1655295：整页口径移除 `.btn` 排除项（按钮照译）
      ...additionalExcludeSelectorsForArea(rule.additionalExcludeSelectors, translationArea),
    ],
    // **「保留原文」的选择器 = stayOriginalSelectors + additionalStayOriginalSelectors**
    // （原版 entry.js:596039：`stayOriginalTags ∪ stayOriginalSelectors ∪ additionalStayOriginalSelectors`）
    // ⇒ `<kbd>` 等元素当「保留原文」处理（发引擎时是占位符，译后还原），
    // 而不是被 `excludeTags` 整棵跳过。
    stayOriginalSelectors: [...rule.stayOriginalSelectors, ...rule.additionalStayOriginalSelectors],
    extraInlineSelectors: rule.extraInlineSelectors,
    extraBlockSelectors: rule.extraBlockSelectors,
    additionalInlineSelectors: rule.additionalInlineSelectors,
    atomicBlockSelectors: rule.atomicBlockSelectors,
    // 原版 @1655295 / @1656326：整页口径下，把 excludeTags 里属于
    // bodyTranslateTags（FOOTER/ASIDE/BUTTON/NAV）或 forceTranslateTags 的
    // 标签放行照译；默认 excludeTags 不含它们，站点规则覆盖时才生效。
    excludeTags: excludeTagsForArea(
      rule.excludeTags,
      rule.bodyTranslateTags,
      rule.forceTranslateTags,
      translationArea,
    ),
    stayOriginalTags: [...rule.stayOriginalTags, ...rule.additionalStayOriginalTags],
    // 「无需翻译」的正则（原版 `generalRule.noTranslateRegexp`，`$d()` mK_2.js:10919）
    noTranslateRegexp: rule.noTranslateRegexp,
    inlineTags: rule.inlineTags,
    allBlockTags: rule.allBlockTags,
    paragraphFirstLetterFontSize: rule.paragraphFirstLetterFontSize,
    // 全局样式 / 属性（原版 `Si()` 从 `e.rule` 取的 `globalStyles` /
    // `globalAttributes`，entry.js:19128-19129）：扫描遍历里对元素施加。
    // ⚠️ `body` 口径**不清空**这两个字段（`Si()` 只清 selectors /
    // excludeSelectors / excludeSelectorsRegexes）。
    globalStyles: rule.globalStyles as GlobalStyleTable | undefined,
    globalAttributes: rule.globalAttributes as GlobalAttributeTable | undefined,
    // 长段落自动换行（原版 `Si()` @19115 放进 filterRule 的
    // `lineBreakMaxTextCount` / `customAbbreviations`，
    // 消费点 `F(j)` @17400-17402 ⇒ `Ice()`）。
    // ⚠️ 出厂 `lineBreakMaxTextCount = 0` ⇒ 默认关闭；
    // 设置页开关打开时写入 `280`（原版 `WBe()` @48176-48203）。
    lineBreakMaxTextCount: rule.lineBreakMaxTextCount,
    // ⚠️ `customAbbreviations` **不在原版出厂配置里**（`original-default-config.json`
    // 无此键）⇒ 运行时恒为 `undefined` ⇒ 只有内置缩写表（`fMe`）。
    // 原版 `Si()` @19116 照样读它（规则是 looseObject，用户配置里可带）。
    customAbbreviations: rule.customAbbreviations as readonly string[] | undefined,
  }
}

/**
 * 原版 `mZ`：页面级语言（`Sge()` 的结果，由 `pZ()` 写入）。
 *
 * `xr()` = `_S !== "auto" ? _S : mZ`（`mK_2.js:2869`）：
 * - 用户显式指定源语言（原版 `_S !== "auto`）⇒ 第三候选用用户设置，
 *   **不需要**页面级检测（原版 `$5e()` 此时也不写 `mZ`）；
 * - 否则 ⇒ 用 `Sge()` 的投票结果（缓存，规则变化时重算）。
 */
let cachedPageLevelRuleKey = ''
let cachedPageLevelPromise: Promise<string> | null = null

async function resolvePageLevelLanguage(settings: UserSettings): Promise<string> {
  // 原版 `Lr()`（`content_main/mK_2.js:18377-18394`）：网址命中
  // `sourceLanguageUrlPattern` ⇒ 页面级源语言**直接**取该语言码，
  // 且**不再走页面语言检测**（`entry.js:110641-110644`：
  // `e_sourceLanguage = e.sourceLanguage;
  // if (e_sourceLanguage === "auto") { e_sourceLanguage = await detectCurrentPageLanguage(); }`）。
  const forced = resolveSourceLanguageForUrl(location.href, settings.sourceLanguageUrlPattern)
  if (forced !== 'auto') return forced
  if (settings.sourceLanguage && settings.sourceLanguage !== 'auto') {
    return settings.sourceLanguage
  }
  // 缓存键必须覆盖页面语言检测的全部输入：URL、命中规则、翻译服务与
  // 投票/正文容器配置；否则 SPA 路由切换或设置页变更权重后，同一 ruleIds
  // 下仍会复用旧的页面语言结果（历史遗留问题）。
  const generalRule = settings.generalRule as
    | {
        pageLangDetectWeight?: { html?: number; body?: number; tab?: number }
        bodyRule?: { bodySelector?: string }
      }
    | undefined
  const ruleKey = [
    typeof location !== 'undefined' ? location.href : '',
    state.ruleIds.join('|'),
    settings.translationService ?? '',
    JSON.stringify(generalRule?.pageLangDetectWeight ?? null),
    String(generalRule?.bodyRule?.bodySelector ?? ''),
  ].join('\u0001')
  if (cachedPageLevelPromise && cachedPageLevelRuleKey === ruleKey) {
    return cachedPageLevelPromise
  }
  cachedPageLevelRuleKey = ruleKey
  cachedPageLevelPromise = detectPageLanguage({
    rule: settings.generalRule,
    settings,
    doc: document,
    // 首次调用时原版 `mZ` 尚未设定（初始值 "auto"，mK_2.js:28446）
    fallbackPageLang: 'auto',
  })
  return cachedPageLevelPromise
}

async function translatePage(payload: {
  to?: string
  from?: string
  /** 翻译范围（命令切换时由 background 带上）。 */
  area?: 'body' | 'main'
  /** 「立即翻译到页尾」：跳过视口观察器，整页段落一次性入队。 */
  toPageEnd?: boolean
  /** 本次请求使用的翻译服务（popup / 命令显式指定时透传）。 */
  service?: string
}): Promise<void> {
  // content_guard 式守卫：隐藏 iframe（frameElement 尺寸 <= 1px）不运行翻译
  // 逻辑（原版 `content_guard.js` 的 `q(C,f)=C<=1||f<=1`，见 content-guard.ts）。
  // 顶层 frame 永不跳过。此时页面已加载，frame 尺寸已确定，不存在
  // document_start 时序误判（可见 iframe 尚未布局被误判隐藏）。
  if (shouldSkipInvisibleFrame(readFrameGuardContext())) {
    console.log('[content] 隐藏 iframe，跳过翻译（content_guard 守卫）')
    return
  }
  // ⚠️ 2026-12-12（F-367）：`document.body` 尚未存在时直接跳过。
  //
  // 原版 `r4e()`（`content_main.js` @2581555）：
  // `if (rm(!1), !document.body) return;`
  //
  // 真机复现（GitHub 仓库页的 mermaid 子帧，`viewscreen.githubusercontent.com`，
  // 触发时 `readyState === "loading"`）：子帧的 `document.body` 为 null，而
  // `translate:start` 会发给**所有帧**（`chrome.tabs.sendMessage` 不带 frameId）
  // ⇒ 旧实现 `resolveScanRoot()` 返回 null ⇒ `bodyAreaExcludeSelectors()` 读
  // `root.ownerDocument` 抛 `TypeError: Cannot read properties of null`，
  // 控制台出现 `[content] 翻译失败`。body 都没有时本来也没有可译内容。
  if (!document.body) {
    console.log('[content] document.body 不存在，跳过翻译（加载中的子帧 / XML）')
    return
  }
  // 「不自动翻译」（原版 `translationUrlPattern.excludeMatches`）只关掉**打开页面时的
  // 自动翻译**（原版 `mpt()`，content_main/entry.js:111721-111724：
  //  `if (r && gt(e.url, e.config.translationUrlPattern.excludeMatches)) r = false;`），
  // **不阻止手动翻译** ⇒ 本函数（手动 / 命令触发）不再检查「从不翻译」；
  // 自动翻译判定在页面启动处（见 init 里的 `isAlwaysTranslateUrl()`）。
  //
  // 但「禁用的网站」（`blockUrls` + `userBlockUrls`）是**整页不翻**
  // （原版 content_guard 的 `We()` + `R9e()`）⇒ 手动翻译也要挡住。
  const currentSettings = (await loadSettings()) ?? state.settings
  // 全局总开关（原版 `config.enabled`，`options_v2/entry.js:110770`）：
  //   `if (!(zi || !i.config.enabled || i.isBlockByUrl …)) { await initialize(i, e) }`
  //   ⇒ **关掉总开关后连手动翻译也不执行**，等价于「插件在该页停用」。
  //   设置页把它摆在「关于 › 运行提醒」第一行（`entry.js:120100`）。
  if (currentSettings && currentSettings.enabled === false) {
    console.log('[content] 全局开关已关闭（原版 config.enabled=false），不翻译')
    return
  }
  if (currentSettings && isBlockedByUrl(currentSettings)) {
    console.log('[content] 网址在屏蔽列表里，整页不翻（原版 R9e / isBlockByUrl）')
    return
  }
  // 手动 / 命令触发的翻译优先于尚未落地的 SPA 换页重建（避免重复翻译）。
  cancelPendingUrlChangeRestart()
  // 每次都重新取配置 —— 切换「整页 / 正文」后配置会变（原版每次都重读）
  const settings = (await loadSettings()) ?? state.settings
  if (!settings) {
    console.warn('[content] 无法获取设置，翻译中止')
    return
  }
  // ⚠️ `state.settings` 的写回在 `loadSettings()` 内部完成
  // （`index.ts:604`：`state.settings = response.data.value`）——
  // 这里**不需要**再写一次。曾误以为缺少写回而补过一行，实测那行冗余
  // （删掉后主题仍正确渲染），已还原。
  // 原版 `state.translationStartMode === "immediate"`（配置 / 页内覆盖 / 网址规则）
  // 或本次请求 `toPageEnd`：跳过视口入队与延迟渲染（`SC()` 门禁）。
  const immediateStart =
    payload.toPageEnd === true || effectiveTranslationStartMode(settings) === 'immediate'
  activeTranslateImmediateStart = immediateStart
  // ⚠️ 2026-12-06（F-233/F-234）：**手动翻译也必须挂载交互式监听**。
  // 原版 `initPage()`（`entry.js:115753`）里 `Vx(e)` 每次翻译都执行。
  // 此前本项目只在「取消翻译」和「自动翻译」两处调，手动翻译后悬停/划词不工作。
  // 放在 settings 解析成功之后（`mountMouseHover` 需要 `state.settings`）。
  mountInteractiveTranslation()

  // 取消在途翻译（DESIGN §2.4）
  state.controller?.abort('restarted')
  const controller = new AbortController()
  state.controller = controller
  state.pending.clear()
  state.inFlight = 0
  state.translated.clear()
  // ⚠️ 2026-12-13（F-369）：翻译已真正启动 ⇒ 页面状态进入 `Translated`，
  // 与原版 `Xv()` 的 `Mo("Translated")`（`content_main/entry.js:25890`）同义。
  // 放在这里（settings 已解析、上一轮已 abort）而不是等首批译文回来，
  // 否则「0 段可译」的页面（顶层正文在跨域子帧）会一直报 `translated: false`。
  state.sessionActive = true
  translatedTexts.clear()
  queuedContainerTexts.clear()
  state.errorCount = 0

  // 还原上一轮的渲染（in-place 改写的原文必须还原，否则二次翻译会译到译文上）
  for (const render of state.renders.values()) {
    restoreParagraph(render)
  }
  state.renders.clear()

  // ⚠️ F-365：本轮重新开始 ⇒ 「已插过 loading」的段落记录要清空，
  // 否则**重译整页**时 loading 完全不出现（原版 `Kv()` 每次都重新插）。
  resetLoadingServed()

  // ⚠️ 2026-12-06（F-263）：错误弹窗文案按用户配置的界面语言渲染。
  //   失败时保持中文回退（与改动前一致）。不 await —— 首次弹窗极可能远晚于此。
  if (settings.interfaceLanguage) {
    void loadErrorModalLocale(settings.interfaceLanguage)
    void loadInlineErrorLocale(settings.interfaceLanguage)
    void loadSelectionLocale(settings.interfaceLanguage)
  }

  const to = payload.to ?? settings.targetLanguage
  // 2026-11-13：**本次请求的服务**（popup 选择优先，其次配置）。
  // 此前只用 `settings.translationService` ⇒ 用户刚在 popup 选了服务，
  // 页面仍按旧配置走 bing。服务是「本次请求」的参数，必须随请求传下去。
  const service =
    state.pageTranslationService ?? payload.service ?? settings.translationService ?? 'bing'
  state.activeService = service
  // 原版 `xr()` = `_S !== "auto" ? _S : mZ` —— 页面级语言（Sge 投票结果）。
  // 此前误用 `<html lang>`（`pageLanguage(document)`）⇒ mixed-language 页面
  // 的第三候选 / 同语言 toast 都与原版不同（批 3 / F-054）。
  const pageLang = await resolvePageLevelLanguage(settings)
  // 这次 await 期间可能已有新的 translatePage 抢占了 controller（重复点击
  // 翻译 / 服务切换）：旧调用到此为止，否则会拿旧服务再请求并渲染一遍。
  if (controller.signal.aborted || state.controller !== controller) return
  // 原版 `e_sourceLanguage`（`content_main/entry.js:115798-115802`）：
  // `if (e.sourceLanguage === "auto") { e_sourceLanguage = await detectCurrentPageLanguage(); }`
  // ⇒ 页面级源语言；`Hoe()` 的语言规则拿它比对 ⇒ 记进 state。
  state.pageSourceLanguage = pageLang
  // 原版 `onSameLanguage`：页面级「源语言==目标语言」检测，弹「同语言不译」
  // toast（`sameLangCheck` 配置开关，默认开；`showToast type=sameLang`）。
  // 文案复刻原版 `locales.json` 的 `sameLangNoTranslate`。
  if (settings.sameLangCheck !== false) {
    if (
      isSameTargetLang(pageLang, to, {
        ignoreZhCNandZhTW: settings.generalRule.ignoreZhCNandZhTW === true,
      })
    ) {
      showSameLangToast(pageLang, to)
    }
  }
  // 翻译范围：命令带的优先，否则用配置里的（默认 `"main"`，原版 `MG.js:71`）
  // ⚠️ 2026-11-28（F-100）：原版 `Mse()`（`ose.js:1379-1381`）—— 网址命中
  // `translationBodyAreaPattern.matches` ⇒ 该页强制**整页**口径。
  if (payload.area === 'body' || payload.area === 'main') {
    state.pageTranslationAreaOverride = payload.area
  }
  const translationArea = payload.area ?? effectiveTranslationArea(settings)
  state.translationArea = translationArea

  // 原版 `$h(document, e)`（entry.js:24738，bootstrap 内、`DQe` **之前**）：
  // 注入三层 CSS（内置样式 → 主题 CSS → 动态注入 CSS）。
  // 每次翻译启动都重注入，靠 `data-id` 幂等替换旧节点。
  // F-372：body 口径 + 双语时给 OpenAI 顶栏注入悬浮译文 CSS，保住菜单行且译文正常字号。
  injectRuleStylesForSettings(
    settings,
    buildChromeGuardCss(translationArea, effectiveTranslationMode(settings), location.hostname),
  )

  // 原版 `DQe()` @2361719 / `Si` @2623532：只有 `main` 口径才应用
  // `initialSelectorGlobalAttributes`（`header` / `nav:last-of-type` /
  // `footer:last-of-type` 打 `default-translate="no"`）——原版页头/导航在
  // 默认口径下保持原样（不翻译也不强制替换）；`body` 口径清空排除项，
  // 页头/导航与正文一样走普通主扫描，由当前 `translationMode` 决定
  // 双语 wrapper 或仅译文 in-place 渲染。
  //
  // ⚠️ 2026-12-18（用户反馈）：此前为 D-185 增加了独立的站点 chrome 通道
  // `translateSiteChrome()`，无论模式如何都直接替换页头/导航文本节点 ⇒
  // 把顶部菜单与动态下拉强制成「仅译文」，且 OpenAI 顶栏被替换/加宽后
  // 触发站点导航折叠。已按原版移除该通道：`main` 口径与 `body` 口径都
  // 交给原版扫描/渲染语义处理。
  const generalRule = settings.generalRule
  if (translationArea === 'main') {
    applyInitialGlobalAttributes(
      document.body,
      generalRule.initialSelectorGlobalAttributes as GlobalAttributeTable | undefined,
      {
        asideMaxTextCount: generalRule.asideMaxTextCount,
        asideMaxWordCount: generalRule.asideMaxWordCount,
        asideMaxTextCountPerParagraph: generalRule.asideMaxTextCountPerParagraph,
        asideMaxWordCountPerParagraph: generalRule.asideMaxWordCountPerParagraph,
        filterRule: buildAsideFilterRule(generalRule),
      },
    )
  }
  // ⚠️ `body` 口径**不清**上一轮 `main` 留下的 `default-translate` / `header` /
  // `side` 属性 —— 与原版一致。
  //
  // 原版 `uot()`（`content_main.js` @2581138）只在 `translationArea === "main"`
  // 打这些属性；`restorePage`（`_c()` → `$d()` → `lb()`，@4540550 / @2515094）
  // **只还原 inline style、移除译文节点，不碰 `initialSelectorGlobalAttributes`**。
  // 实测（原版 v1.35.4 + CFT 131，P4 `en.wikipedia.org` 先自动翻译再
  // `translateTheWholePage`）：还原后页面上仍剩 `FOOTER#footer.mw-footer
  // [default-translate=no]` ⇒ 属性是**持续残留**的。
  //
  // 这个残留正是 P2 / P4 页头行为差异的来源（出厂
  // `defaultAlwaysTranslatedUrls` 含 `en.wikipedia.org`，不含 `gpe.wikipedia.org`）：
  //   · P4 首轮 `main` 给 `<header>` 打标 ⇒ `FILTER_REJECT` 整棵跳过 ⇒ 页头 0 段
  //   · P2 无首轮 ⇒ 无标记 ⇒ 页头 6 段
  // 2026-12-06 曾在此清属性（为避免 `#firstHeading` 漏译），代价是抹掉了
  // 上述差异、让 P4 多译页头 5 段（措辞 8.5%）。现按原版保留。
  applyState(effectiveTranslationMode(settings), settings.translationPosition)
  // 原版 `AO()`（entry.js:24925）：`<html>` 上写 `imt-translation-dir`
  // （rtl / ltr）—— 出厂注入 CSS 规则 3
  // （`[imt-translation-dir=rtl] [data-imt-translation-only]`）依赖它。
  applyTranslationDir(to, settings.rtlLanguages)

  // 翻译页面标题（原版 `SN()`）—— 独立的一次请求，不进段落批次。
  // 先还原上一次的标题（原版 `gce()`：取消翻译时 `document.title = W3`），
  // 否则标题里已经有分隔符 → 会被当成「已翻译」而跳过。
  if (settings.generalRule.isTranslateTitle !== false) {
    restoreTitle()
    void translateTitle(to, pageLang)
  }

  // 扫描段落
  const rule = settings.generalRule
  // **D-019 第二步（2026-11-25）**：扫描根**恒为 `document.body`**。
  // 原版 `mge()`（`content_main-entry-auto/entry.js:24784-24827`）在
  // `"main"` 口径下先 `jp(bodyNode)`，之后（除非 `bodyIsRoot`，出厂 false）
  // **仍然 `jp(document.body)`** ⇒ `bodyNode` / `articleSelector` 不收窄扫描根。
  // 实测（edge 快照 P4-C1，main 口径两侧对照）：原版 main 译文 421 段、
  // body 424 段（只差 3 段），且原版照译 `#bodyContent` 之外的 TOC /
  // 外观设置侧栏 `<NAV>`（12 段）⇒ 我们此前按 `articleSelector` 收敛
  // ⇒ 漏译 12/421 (2.9%) > 2.0% 门限。
  // `main` 与 `body` 的差别只剩**排除项**（见 `buildScanOptions()`）。
  // 动态重扫走同一个 `resolveScanRoot()`，保证两轮范围一致。
  /** 扫描时命中隐藏的元素（待登记，变可见后重新处理）。 */
  const ignoredElements: Element[] = []
  const { paragraphs } = scanParagraphs({
    ...buildScanOptions(resolveScanRoot(rule, translationArea), rule, translationArea),
    // 原版 `onIgnoreElement`（content_main.js @2312480）：扫描时命中隐藏的
    // 元素登记下来 ⇒ 它们**变可见后重新处理**（滚动渐显页面的关键）。
    onIgnoreElement: (element) => ignoredElements.push(element),
    // 原版 `bO()`（`entry.js:23193`）在**解析期**打「已译段落」标记；
    // 首轮扫描的「解析期」等价物同样是 `onParsed` 回调。
    onParsed: (paragraph) => markParsedParagraph(paragraph),
  })
  state.paragraphs = paragraphs

  if (paragraphs.length === 0) {
    await reportStatus()
    return
  }

  // 图标 ✅ 角标：原版在**翻译真正开始后**置 `"yes"`
  // （`content_main.js:4229170` 的 `…ipt(a,g),gpt(y),vb("yes")`，在
  // `pageType` 分支与 `Kle()/ipt()` 启动之后；扫描为空时根本走不到这里）。
  void setIconBadge('yes')

  // 智能提取术语（原版 `articleTerminology`）：用当前 AI 服务从正文前几段
  // 提取本页术语；结果随后续翻译请求进入 `{{terms_prompt}}`。
  // 未启用 / 网址不匹配 / 非 AI 服务 ⇒ 零额外请求。
  //
  // ⚠️ 2026-12-13（用户要求 1：希望**首批译文就带术语**）：
  //   提取与正文翻译**并行启动**，首批请求发出前最多等
  //   `ARTICLE_TERMS_WAIT_MS`（loading 已先插入 ⇒ 按钮立刻有反馈）。
  //   这样既保住「点翻译马上有转圈」，又能在服务够快时让首批就用上术语；
  //   超时后不再等待（提取结果仍会作用于后续批次）。
  // ⚠️ URL 必须**现在**取值（`location` 可能属于测试/页面生命周期）。
  const articleTermsUrl = location.href
  const articleTermsPending = extractArticleTerms(
    settings,
    pageLang === 'auto' ? 'auto' : pageLang,
    to,
    service,
    articleTermsUrl,
  ).catch(() => {})

  // AI 上下文（`enableAIContext`，原版会员功能、本项目不设门槛）：
  // 页面标题 + 首段摘要 → 注入 AI 提示词的 `{{title_prompt}}` /
  // `{{summary_prompt}}`（原版由服务端提示词填充，本地等价实现）。
  const aiSettings = state.aiSettings
  const pageContext = aiSettings?.enableAiContext === true ? buildPageContext() : undefined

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
  const translateRoundInner = async (round: Paragraph[]): Promise<void> => {
    const prepared = round.flatMap((paragraph) => {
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
              // 原版 Ore() 的 r：容器内命中即整段退回纯文本形态
              ignoreRichSelectors: rule.ignoreRichSelectors,
              // 原版 t1() 的 purifyRichHtml / ADD_TAGS（请求体整段净化）
              purifyRichHtml: rule.purifyRichHtml,
              domPurifyAddTags: rule.domPurifyAddTags,
              // 原版 v1.36.5 t1() 尾部：部件/词数超阈值退回纯文本形态
              richMoreWordPercent: Number(rule.richMoreWordPercent) || 0,
            })
          : { html: '', variables: [], tags: [] }
      // **原版 `s2()` @2352569 段落预过滤**（第二十六轮接线，`$d()` @1367206）：
      // 门槛判的是 `t1()` 拼出来的、**含占位符 token** 的文本，所以必须在
      // 构造完富文本之后（扫描期还不知道服务的 placeholderDelimiters）。
      // 例：维基信息框「PHP」单元格纯文本 3 字符（门槛 4），加 `{0}` token
      // 后 8 字符 ⇒ 原版照译（抓包实测）。
      // `decideParagraphPrefilter()` 内含 `$d()` 的六个硬编码排除判定、
      // 零宽/纯数字标点/style 排除、`noTranslateRegexp` 与 `F0()` 门槛，
      // 并复刻 `s2()` 的「富文本判不过 ⇒ 降级 text 再判一次」两步链。
      const decision = decideParagraphPrefilter({
        text: rich.text,
        html: htmlForm.html,
        delimiters,
        minTextCount: rule.paragraphMinTextCount,
        minWordCount: rule.paragraphMinWordCount,
        noTranslateRegexps: rule.noTranslateRegexp,
      })
      if (decision === 'reject') return []
      // ⚠️ **第二十六轮续 5 回退**：原版 `s2()` 虽有 `t.text = g` 的降级，
      // 但把它套到「发送形态」上会造成真实回归 —— P4 的 4 段长文本
      // 参考文献（Perry Link / Michael Gorra / J.M. Cohen / Claude Piron）
      // 从 html 形态退化成纯文本后，命中下面
      // `html.trim() === item.text.trim()` 的「译文与原文相同则跳过」
      // 判定（专名为主的参考文献 Google 基本原样返回）⇒ 段落消失
      // （实测 473→469 段，多译 15.9%→17.1%）。
      // ⇒ 接线**只采用 `$d()` 的 reject 结果**，发送形态仍由
      // `htmlForm.html` 决定；降级链的发送语义待差分探针单独定案。
      const useHtml = htmlForm.html !== ''
      // 原版 `mee()`（`content_main/mK_2.js:10871-10915`，调用点 `:23910`）：
      // 把「不该被翻译」的片段换成占位符，译文回来后还原：
      //   ① `generalRule.excludeRegexps` 命中的片段
      //      （出厂：HTML 标签字面量、段首邮箱、`<canvas>`）；
      //   ② 内置「秘密正则」（原版 `NC`）命中的**整串**
      //      （邮箱 / 11 位以上纯数字 / 千分位数字）。
      //
      // ⚠️ **只作用于文本形态**：原版 `mee()` 改的是 `fe.text`（纯文本），
      // 而 HTML 形态发的是 `s.html`（没过 `mee()`）⇒ HTML 形态不做保护。
      // ⚠️ 占位符 id 从 1001 起（避开富文本变量的 0…n）⇒ 两套变量可共存。
      const excludeRegexps = rule.excludeRegexps ?? []
      let sentText = rich.text
      let sentVariables = rich.variables
      let onlyPlaceholder = false
      if (!useHtml && delimiters.length > 0) {
        const excluded = applyExcludeRegexps({
          text: rich.text,
          excludeRegexps,
          delimiters,
        })
        sentText = excluded.text
        sentVariables = [...rich.variables, ...excluded.variables]
        onlyPlaceholder = excluded.onlyPlaceholder
      }
      return [
        {
          paragraph,
          text: rich.text,
          // 发给引擎的内容
          sent: useHtml ? htmlForm.html : sentText,
          variables: useHtml ? htmlForm.variables : sentVariables,
          tags: useHtml ? htmlForm.tags : [],
          useHtml,
          // 原版 `isOnlyPlaceholder`：整段都是「不该翻译」的内容
          // ⇒ 原版**不发请求**，直接把原文当译文（渲染时被「译文==原文」规则拦下）
          // ⇒ 本项目直接不进批次。
          onlyPlaceholder,
        },
      ]
    })

    // 逐段源语言判定（证据：entry.js:24102/24124 —— `languageByLocal`）。
    //
    // 原版 `s2()` 里 `detected`（「同语言不译」）与请求 `from` 用的是
    // **同一个 `languageByLocal`**（`Tt()` 候选投票后的逐段结果），不是原始
    // CLD 码。本项目据此**统一**：只发一轮 `detect:language`，结果同时供
    // `detected`（判同语言）与 `froms`（分组）使用，不再在主链调用
    // `detectParagraphLanguages()`（它走 `guessLanguage()` 脚本兜底，语义不同）。
    // ⚠️ 统一后 `detected` 只取 `tNe()` 投票后的 `auto`/`en`，不会出现
    // 原始 CLD 冷门码（如 `zh-CN`）被 `isSameTargetLang()` 误判为同语言而漏译。
    const localLangs = await detectLocalLanguages(
      prepared.map((item) => item.text),
      settings,
      pageLang, // 原版 `xr()` 的 mZ 部分：Sge() 投票结果（批 3 / F-054）
      // 网址强制的源语言（原版 `xa(O[U])` ⇒ `_S` 被改写）；无强制时就是用户设置。
      effectiveSourceLanguage(settings),
    )
    const detected = localLangs

    // 请求用的 `from` = **用户指定的源语言**（默认 `'auto'`）——
    // 原版 `s2()`（`entry.js:745812` 起）：
    // ```js
    // let b = RS();                        // ← languageByClient
    // if (r.isDetectParagraphLanguage) { b = "auto"; }
    // t.languageByLocal  = p;              // 逐段本地检测（只用于同语言判定）
    // t.languageByClient = b;              // 请求用的 from
    // ```
    // 而 `RS()`（`mK_2.js:77542`）返回的就是**用户设置**：
    // ```js
    // export function xa(e) { _S = e; }             // 用户指定的源语言
    // export function xr() { if (_S !== "auto") return _S; return mZ; }  // 页面语言（另一个用途）
    // export function RS() { return _S; }           // ← languageByClient
    // ```
    // ⇒ **无论开不开逐段检测，请求的 `from` 都是同一个值**
    // ⇒ **整页只有一个分组**（`Y$` 按 `${from}->${to}` 分组，`mK_2.js:260475`）。
    //
    // ⚠️ **不要用 `<html lang>` 代替**：`Rs()`（chunk_Rs.js）里的
    // 「页面语言」那一步取的是 `xr()` = **客户端检测**的结果（`mZ`），
    // **不是 `lang` 属性**；本机没有语言模型 ⇒ 它是 `'auto'`
    // ⇒ **原版抓包实测对 python 文档发的是 `sl=auto`**
    // （`tests/comparison/results/network/original-google.json`）。
    // 用 `lang` 属性（`'en'`）去发 ⇒ 与原版的请求不一致 ⇒ 措辞差异变大
    // （实测 Chrome P1-C1：措辞 19.7% → 23.7%）。
    //
    // ⚠️ 我们此前把「逐段检测的语言」当**分组键** ⇒ 整页被拆成 N 个语言组
    // （例：python 文档的语言下拉框 22 个选项 → 22 个语言组）⇒ 请求数暴增
    // ⇒ **被引擎限流**（实测 Chrome P1-C2：有 12 批 Bing 请求 `httpError`
    // ⇒ 那些段落**一个都没译** ⇒ 报成「多译 + 措辞差异」）。
    //
    // 「同语言不译」的判定用 `detected`（= 统一的 `languageByLocal`，原版如此）；
    // 请求的 `from`（`froms`）在 client=auto 时与它同源，client≠auto 时为用户指定值。
    const userFrom = payload.from ?? effectiveSourceLanguage(settings)
    // 原版 `entry.js:23185`：`isDetectParagraphLanguage: rule.detectParagraphLanguage || ctx.state.isDetectParagraphLanguage`
    // ⇒ 站点规则开关 **或** 当前 URL 命中 `translationParagraphLanguagePattern`（原版 `dh()` @all-functions.js:6290）
    // ⇒ 都强制「逐段语言检测」（请求的 from 用逐段检测结果，而不是用户指定的源语言）。
    const detectParagraphByUrl = matchUrlAndSelectorPattern(
      location.href,
      settings.translationParagraphLanguagePattern,
    )
    const requestFrom =
      rule.detectParagraphLanguage === true || detectParagraphByUrl ? 'auto' : userFrom
    // **原版 `oQe()` @2345751（v1.34.4 bundle，第三十四轮插桩定案）**：
    // ```js
    // let r = e.languageByLocal || "auto";
    // e.languageByClient !== "auto" && (r = e.languageByClient);
    // return { ..., from: r, ... }
    // ```
    // 即 `languageByClient`（`RS()` = 用户设置，开了逐段检测时置 auto）
    // **不是 auto 时**整页统一用它；**是 auto 时逐段取 `languageByLocal`**
    // （`s2()` 里 `Tt()` 的检测结果，短/不确定段落为 `auto`）。
    // 旧实现把整页统一设成 `auto` ⇒ 引擎自己猜语言，且 `Y$()` 按
    // `${from}->${to}` 分组只剩一组 ⇒ 原版 `20/6/10` 我方 `26/1/8`。
    // 插桩证据：
    // `results/network/original-bing-offline-langtrace.json`（36 段，
    // `client=auto`×36、`local` = en 26 / auto 10，与批 3 的 10 段逐条一致）。
    // ⚠️ **第三十五轮回退（2026-11-09）**：当时 `detectParagraphLanguages()`
    // 走 MAIN world `LanguageDetector`（本机无模型恒 auto）→ `guessLanguage()`
    // 把拉丁短段一律兜底成 `en` ⇒ 整页 `from=en`，与原版「en 26 / auto 10」
    // 不符。真浏览器 A/B（`/tmp/dist-ab2`）：P1-C1 9.5%→18.6% ❌、
    // P1-C2 28.2%→37.4% ❌、P4-C4 31.2%→36.7% ❌、P2-C1 0→1.5% ❌。
    // **本轮（复刻主线接线）**：已在 `language-detect.ts` 逐字复刻 `Tt()`
    // 的 `m0()` + `tNe()` 投票链，并用 SW 内 `chrome.i18n.detectLanguage`
    // 给出 `c[0]`，golden 差分通过 ⇒ 按 `oQe()` 语义接线 `froms`。
    // `oQe()` = `languageByClient !== "auto" ? client : languageByLocal`：
    //   - `requestFrom`（client）非 auto → 整页统一 `requestFrom`；
    //   - `requestFrom === "auto"` → 逐段取 `localLangs`（`Tt()` 逐段结果）。
    // ⚠️ **本轮是统一，不是隔离**：原版 `detected`（同语言不译）与 `from`
    // 同为 `languageByLocal`，本项目已把两者统一到上面的 `localLangs`
    // （`Tt()` 投票结果），不再走 `guessLanguage()` 兜底。这样既贴合原版
    // 单一来源语义，又避免短段被原始 CLD 冷门码误判为同语言而漏译。
    // ⇒ 本次 A/B **同时改变**「请求 `from` 分组」与「同语言不译判定」两处，
    // 若出现回归需二次拆分定位，不能当成只改了一个变量。
    const froms = requestFrom !== 'auto' ? prepared.map(() => requestFrom) : localLangs
    // 原版 `s2()` 把 `languageByLocal` / `languageByClient` 写在段落对象上，
    // 渲染期 `k9()` 据此选主题（同语系背景色）。本项目把逐段判定结果写回
    // paragraph，供 `renderParagraph()` 使用（证据 entry.js:2111-2112）。
    prepared.forEach((item, i) => {
      item.paragraph.languageByLocal = localLangs[i]
      item.paragraph.languageByClient = requestFrom
    })

    // **同语言段落过滤**（原版 `s2()` entry.js:24036 → `Yr()` mK_2.js:9815）。
    //
    // ⚠️ **2026-11-22 恢复这一步**（v0.0.44 之后的用户实报）：
    // v0.0.41 曾把「按 detected 提前过滤」**整体删掉**，只靠渲染期
    // 「译文==原文 ⇒ 不插入元素」兜底。实测那条兜底**不够**：
    // MiniMax 把中文原文「翻译」成**引号不同**的中文
    // （`2026 年 APEC「中国年」` → `2026 年 APEC"中国年"`）
    // ⇒ 「译文!=原文」⇒ **中文译文被插进页面**（用户截图 1/2）。
    // ⇒ 必须恢复原版的**请求级**过滤：同语言段落**根本不发给引擎**。
    //
    // ⚠️ **为什么 v0.0.41 删掉它是对的、现在能恢复**：
    // 当时逐段检测**不可靠**（CLD 把英文段误判成 zh-CN）⇒ 多语页被整页误杀。
    // 现已按原版 `Tt()` + `tNe()` 投票复刻（v0.0.21），实测三语页：
    //   中文段 → `zh-CN`（判同语言 ⇒ 跳过）、
    //   英文段 → `auto`、阿语段 → `ar`（⇒ 照译）
    // ⇒ 过滤**只**命中真正的同语言段落，多语页不再被整页误杀。
    // 「从不翻译的语言」（原版 `translationLanguagePattern.excludeMatches`）：
    // 原版 `s2()`（`all-functions.js:10277`）在**同语言判定之后**还有一段
    // ```js
    // h = r.excludeLanguages || []      // ← 来自 bO() @10196 的 excludeMatches
    // Yr(y, f, {...}) || (h.length > 0 && h.some(S => Yr(y, S, {...})))
    // ```
    // ⇒ 段落的语言命中 `excludeMatches` ⇒ **该段不翻译**（与目标语言无关）。
    // 出厂 `excludeMatches` 为空 ⇒ 默认不生效（不改变任何行为）。
    const excludedLanguages = settings.translationLanguagePattern?.excludeMatches ?? []
    // **client 语言特判**（原版 `s2()` `all-functions.js:10277` 逐字）：
    // ```js
    // let y = p;                                            // p = 逐段检测到的语言
    // b !== "auto" && (y = p.startsWith("zh") ? p : b);      // b = 用户指定源语言（client）
    // ```
    // ⇒ 用户**显式指定**源语言（`requestFrom !== 'auto'`）且该段**不是中文**时，
    // 同语言判定改用 **client 语言**（用户指定的源语言），而不是检测结果。
    // 短段检测不出来（`p === 'auto'`）时也走这条路 —— 与原版一致。
    // ⚠️ 只在 `requestFrom !== 'auto'` 时生效；默认（源语言 auto）行为不变。
    const usable = prepared
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => !item.onlyPlaceholder)
      .filter(
        ({ index }) =>
          !shouldSkipSegment({
            detected: detected[index],
            requestFrom,
            targetLanguage: to,
            ignoreZhCNandZhTW: rule?.ignoreZhCNandZhTW === true,
            excludedLanguages,
          }),
      )
      .map(({ item, index }) => ({
        ...item,
        from: detected[index],
        requestFrom: froms[index],
      }))

    // **按行分片**（原版 `_Ne()` mK_2.js:9739-9809 · F-041 / F-051）。
    //
    // 原版批次层的**顺序**是：**先按行分片 → 再按 `from->to` 分组 →
    // 最后贪心分批**（`Y$()` 的第一行就是 `_Ne()`，mK_2.js:9665-9667）
    // ⇒ 本项目照抄该顺序。
    //
    // 分片语义：把每个句子按换行拆成「每行一个分片」，换行存进分片的
    // **前缀 / 后缀**；**发给引擎的只有行文本**（不含换行）⇒
    // 引擎看到的上下文与原版一致。
    //
    // ⚠️ **为什么必须做**：原版抓包（`original-google-offline.json`）
    // 114 个请求 item **无一含 `\n`**；我方旧抓包有 4~5 个 item 含 `\n`
    // （三行用 `\n` 连成一整串）⇒ 引擎收到的上下文不同 ⇒ 措辞差异来源之一。
    // 实证：同一段原文，原版拆成 **3 个独立 item**，
    // 我方是 **1 个含 2 个 `\n` 的 item**（逐行文本逐字相同）。
    //
    // ⚠️ **分片后一个段落对应多个请求 item** ⇒ 译文回来要按分片序号
    // 合并（**DOM 不拆、不插 `<br>`**，换行位置与原文一致）。
    //
    // 分片的 `index` = **原句在整页里的全局序号**（原版 `_Ne()` 的 `i`），
    // 用于跨批次聚合同一原句的分片译文。
    const indexed = usable.map((item, index) => ({ item, text: item.sent, index }))
    const parts = splitSentenceParts(indexed, limits.maxTextLength)
    /** 分片 → 原句的归属（分片按原句顺序产出，顺序稳定）。 */
    const partOwner = parts.map((part) => ({
      item: indexed[part.index].item,
      part,
    }))
    /**
     * 分片译文的**跨批次累加器**（原版 `rh()` mK_2.js:17773-17820）。
     *
     * 原版 `e[t].translatedTexts` 是**长度 = `sentenceTotalParts` 的定长数组**，
     * 按 `partIndex` 落位；全部到齐才 `join("")` 并回调渲染。
     *
     * ⚠️ **该状态跨批次存活**：原版 `multipleTranslate()`（qn.js:131-147）
     * 建的 `let s = []` 传给**每一批**（`lBe()` → `xBe()` → `rh()`）⇒
     * 同一原句的分片**可能落在不同批次**（批次边界切在句子中间）
     * ⇒ 必须跨批次聚合，否则该句永远等不齐 ⇒ **漏译**。
     */
    const partAccumulator = createPartAccumulator()

    // 按**请求用的 `from`** 分组（原版 `Y$` mK_2.js:9666-9675：
    // 按 `${from}->${to}` 分组，分组对象是**分片**；
    // 这里的 `from` 是 `languageByClient`，**不是**逐段检测的语言）
    const groups = groupByKey(partOwner, (entry) => entry.item.requestFrom)

    // 组内按限额切批（证据：`Y$` mK_2.js:9660 + 抓包实测 1800 字符 / ≤50 段）。
    // **批次组成必须与原版一致** —— 同一引擎在两种上下文里措辞不同。
    // ⚠️ 限额按**分片**的行文本长度算（原版 `Y$` 用 `S.text.length`，
    // `S` 就是分片）⇒ 分片后批次的段数上限也按分片算。
    const plannedBatches = groups.map((group) =>
      splitItemsByLimits(group, (entry) => entry.part.text.length, limits),
    )

    // D-027：翻译进行中渲染 loading 指示器（原版 `Qm()` @1366080），
    // 采集器的「翻译完成」判据依赖它归零。
    // ⚠️ F-072（2026-11-24）：原版把 loading 插在**段落容器内部**、紧邻
    // rootNodes（`entry.js:23433-23448`），旧实现插在容器外 ⇒ 触发的
    // MutationObserver 变更 target 落在容器外 ⇒ `c2()` 整片清译文
    // （实测 307 个 wrapper ⇒ P2-C1 漏译 7/197）。
    // ⚠️ 2026-12-13：改为**一次性**给本轮全部段落插 loading（原版 `Kv()`
    //   就是一次拿到全部段落、在任何译文回来前逐段插一次），而不是逐批插。
    //   这样才能在「等术语」的窗口期里立刻给用户反馈。
    //   `showLoadingFor()` 按段落 id 幂等 ⇒ 跨轮/跨批不会重复插。
    const loadingParagraphs = plannedBatches
      .flat()
      .flatMap((batch) => dedupeById(batch.map((entry) => entry.item.paragraph)))
    const insertedLoading = showLoadingFor(
      loadingParagraphs.map((paragraph) => ({
        id: paragraph.id,
        container: paragraph.container,
        rootNodes: collectRootNodes(paragraph.parts, paragraph.container),
      })),
      to,
      // 2026-11-13：loading 主题（原版顶层 `loadingTheme`）。
      settings.loadingTheme === 'text' || settings.loadingTheme === 'none'
        ? settings.loadingTheme
        : 'spinner',
      settings.translationPosition,
    )
    // 原版 @2342002 `a && W9(t,k,L)`：loading 与译文 wrapper 走同一套
    // 延迟显示登记（视口外不显示，进 35% 视口才恢复；`SC()` 门禁）。
    if (isDeferredRenderAllowed(settings)) {
      const deferredConfig = deferredViewportConfig(settings)
      const byId = new Map(
        loadingParagraphs.map((paragraph) => [String(paragraph.id), paragraph] as const),
      )
      for (const element of insertedLoading) {
        const paragraph = byId.get(element.getAttribute(LOADING_ATTR) ?? '')
        if (!paragraph) continue
        deferredRender.register(paragraphForDeferredRender(paragraph), element, deferredConfig)
      }
    }

    // 首批翻译前最多等 `ARTICLE_TERMS_WAIT_MS`（loading 已在页面上）。
    // 提取未启用时 `articleTermsPending` 立即 resolve ⇒ 零等待。
    await Promise.race([articleTermsPending, delay(ARTICLE_TERMS_WAIT_MS)])

    /**
     * 本轮**已给出结果**的段落（渲染成功 / 译文与原文相同 / 已挂内联错误）。
     *
     * 用于轮末兜底：`plannedBatches` 全部跑完后仍未登记进来的段落，说明
     * 请求已经发出、但既没有译文也没有错误提示（典型是分片没到齐 / 响应
     * 判空后走了静默分支）⇒ 页面只剩一个**永远转下去**的 loading。
     */
    const settledIds = new Set<string>()

    for (const batches of plannedBatches) {
      await mapWithConcurrency(batches, BATCH_CONCURRENCY, async (batch) => {
        if (controller.signal.aborted) return
        const texts = batch.map((entry) => entry.part.text)
        const from = batch[0].item.requestFrom

        /**
         * 本批**已完结**的段落（译文已渲染 / 已失败）⇒ 可以撤掉 loading。
         *
         * ⚠️ **只清已完结的**：分片跨批次时该句还没渲染完 ⇒ loading 必须留着
         * （`showLoadingFor()` 幂等，下一批不会重复插；会话结束时
         * `clearAllLoading()` 兜底全清）。
         */
        const resolvedIds = new Set<string>()
        try {
          const translations = await requestTranslation(texts, from, to, undefined, pageContext)
          // ⚠️ **请求飞行中可能已被取消**（用户点「显示原文」/ 换页 / 重译）。
          // 此前只在 `await` **之前**查一次 abort ⇒ 取消后仍会把译文
          // `renderParagraph()` 插进页面（实测：cancel 后 600ms 凭空出现
          // 29 个 wrapper，点「显示原文」等于没还原）。
          // 原版 `rh()` 在渲染前还有 `shouldContinue()` 复查 ⇒ 这里等价补上。
          // ⚠️ 不清 loading：`finally` 会按 `resolvedIds` 统一清，这里直接返回
          // 让本批「未完结」的段保持原状（还原已由 cancel 负责）。
          if (controller.signal.aborted) return
          if (!translations) {
            // 整批失败 ⇒ 该批涉及的原句全部作废（原版 `rh()` 的错误分支：
            // `hasError = true` ⇒ 不渲染，且后续分片的回调被忽略）。
            state.errorCount += batch.length
            // ⚠️ 2026-12-05（第 4 步）：原版 `Uye()` 在**译文位置**插
            // `immersive-translate-error`（「重试 / 错误原因」两个按钮）。
            // 此前只有 `state.errorCount += 1`，页面**毫无变化** ⇒ 用户以为「没内容可译」。
            // 这里给每个失败段落挂内联错误元素（幂等：同一段落只挂一个）。
            const failedParagraphs = new Set<Paragraph>()
            for (const entry of batch) {
              partAccumulator.fail(entry.part.index)
              resolvedIds.add(String(entry.item.paragraph.id))
              failedParagraphs.add(entry.item.paragraph)
            }
            for (const paragraph of failedParagraphs) {
              mountInlineError(paragraph)
            }
            // ⚠️ 2026-12-05（真机 e2e 发现）：**弹窗通道此前永远不会触发** ——
            // `errorReporter.report()` 只挂在 `flush()` 抛异常的 catch 里，
            // 而翻译失败时 `flush()` 内部已把错误吞进这里（不抛）⇒ 永远不报。
            // 原版 `Jnt()` 在一次错误里同时做「频控 + 弹窗」，这里对齐：
            // 整批失败也算一次错误，交给 reporter 的 `sb()` 判定是否弹窗。
            errorReporter.report({
              message: `翻译服务返回异常（${failedParagraphs.size} 段未译）`,
            })
          } else {
            // 落位（原版 `e[t].translatedTexts[n.partIndex] = i`）
            // ⚠️ 2026-12-05：**第二条失败路径**也要挂内联错误元素。
            // 真机实测：服务返回了数组但内容无效（如 500 的错误体被解析成空字符串）
            // 时走这里 —— 此前只 `errorCount += 1`，页面留下**空 wrapper 壳**、
            // 用户什么都看不到。
            const failedByPart = new Set<Paragraph>()
            batch.forEach((entry, index) => {
              const translation = translations[index]
              if (typeof translation !== 'string' || translation.trim() === '') {
                // 该分片失败 ⇒ 整句作废（原版 `rh()` 的错误分支）
                partAccumulator.fail(entry.part.index)
                state.errorCount += 1
                failedByPart.add(entry.item.paragraph)
                return
              }
              partAccumulator.accept(entry.part, translation)
            })
            for (const paragraph of failedByPart) mountInlineError(paragraph)
            if (failedByPart.size > 0) {
              // 同上：分片级失败也要走频控（原版 `z8e()` 的批量收尾）。
              errorReporter.report({
                message: `翻译服务返回内容无效（${failedByPart.size} 段未译）`,
              })
            }

            // 到齐判定 + 渲染（原版 `rh()` 的 `a === o.sentenceTotalParts`）
            for (const entry of batch) {
              const sentenceIndex = entry.part.index
              if (partAccumulator.failed(sentenceIndex)) {
                resolvedIds.add(String(entry.item.paragraph.id))
                continue
              }
              // ⚠️ **未齐 ⇒ 等下一批**（该句的分片可能落在不同批次）
              if (!partAccumulator.complete(sentenceIndex)) continue
              // 前缀 + 译文 + 后缀逐片拼回（换行位置与原文一致，DOM 不拆）。
              const assembled = partAccumulator.take(sentenceIndex)
              if (assembled === null || assembled === '') {
                state.errorCount += 1
                resolvedIds.add(String(entry.item.paragraph.id))
                continue
              }
              const item = entry.item
              // 原版 `I9()` @2253641：纯文本段落（无变量/标签、未开 HTML 标签渲染）
              // 在还原前把 < > 转义，否则 template.innerHTML 会把 `<` 当标签吞掉。
              const hasRichContent =
                item.useHtml || item.variables.length > 0 || item.tags.length > 0
              const escaped = escapePlainTranslation(assembled, {
                encodeHtmlTag: rule.encodeHtmlTag === true,
                enableRenderHtmlTag: settings.enableRenderHtmlTag === true,
                hasRichContent,
                domPurifyAddTags: rule.domPurifyAddTags,
              })
              // 智能提取术语高亮：只在纯文本译文上做（富文本逐词包裹会破坏标签）。
              const incoming =
                !hasRichContent &&
                state.articleTerms.length > 0 &&
                settings.showArticleTerminologyExtractionResults !== false &&
                settings.showArticleTerminologyHighlights !== false
                  ? highlightArticleTerms(escaped)
                  : escaped
              const html = restoreRichVariables(item.variables, incoming, delimiters)
              // HTML 形态：译文是 HTML，与原文的「相同」判定要按纯文本比
              if (item.useHtml) {
                // 标签属性还原（原版 `Hre()`：`<a id=2>` → `<a href=…>`；
                // `richTag` 形态走 `zre()`：`<c2>` → `<a href=…>`）
                const restored = restoreRichTags(html, item.tags, {
                  richTag: state.rich?.richTag,
                  richIdName: state.rich?.richIdName,
                })
                const plain = restored.replace(/<[^>]*>/g, '')
                // **译文与原文相同 → 不产生译文元素**（原版行为）。
                if (plain.trim() === item.paragraph.text.trim()) {
                  resolvedIds.add(String(item.paragraph.id))
                  continue
                }
                renderParagraph(item.paragraph, restored)
                resolvedIds.add(String(item.paragraph.id))
                continue
              }
              // **译文与原文相同 → 不产生译文元素**（原版行为）。
              //
              // 证据：本地夹具探针实测（原插件 v1.34.4）——
              // 原文 "GitHub" / "Python 3" / "北京" / "JavaScript" / "ABCD" / "123" ……
              // 引擎返回的译文与原文相同，原版**不插入译文元素**（页面保持原样）。
              // 这也是对比测试「回声」指标（我方译文 == 原文）的来源。
              if (html.trim() === item.text.trim()) {
                resolvedIds.add(String(item.paragraph.id))
                continue
              }
              renderParagraph(item.paragraph, html)
              resolvedIds.add(String(item.paragraph.id))
            }
          }
          await reportStatus()
        } finally {
          // 无论成功 / 失败 / 取消，都要把这一批**已完结**段落的 loading 清掉，
          // 否则采集器会一直认为「翻译没结束」（原版 `mc(p,id)?.remove()`）。
          for (const id of resolvedIds) settledIds.add(id)
          clearLoadingByIds([...resolvedIds])
        }
      })
    }

    // 轮末兜底（2026-12-13 用户反馈「只有圈圈、没有译文」）：
    // 本轮**已请求过**但既没渲染、也没被判失败（因此没挂内联错误）的段落，
    // 只可能落在「分片没到齐 / 响应条数对不上后静默跳段」这类路径上。
    // 原版此时会保留错误态；这里统一转成**可见的内联错误 + 清 loading**，
    // 让用户至少能点「重试」，而不是盯着一个永远转的圈。
    if (!controller.signal.aborted) {
      const stuck = loadingParagraphs.filter((paragraph) => !settledIds.has(String(paragraph.id)))
      if (stuck.length > 0) {
        for (const paragraph of stuck) mountInlineError(paragraph)
        clearLoadingByIds(stuck.map((paragraph) => String(paragraph.id)))
        state.errorCount += stuck.length
        errorReporter.report({
          message: contentTextWithArg(
            'ui_46cfa5e5',
            '翻译未返回结果（$1 段）',
            String(stuck.length),
          ),
        })
      }
    }
  }

  /**
   * 翻译一轮（**在途登记包裹**）。
   *
   * ⚠️ **为什么要在这一层登记「在途」**（2026-11-23 实测踩坑）：
   * 「隐藏元素变可见后重新处理」那条路（`onRevealed` → `parseRoot(..., 'skipAndMark')`）
   * 正在翻一批段时，**动态重扫**（MutationObserver）会把这批段**再收一遍**：
   * 此时它们**还没渲染** ⇒ `state.renders` 里没有记录 ⇒
   * 「已译段落」判据（容器 + 源文本）命不中 ⇒ **同一段被翻两次**、
   * **页面上叠两个一模一样的译文 wrapper**（实测英文 / 阿语标题各多一个）。
   *
   * 原版不会这样：原版 `bO()`（`all-functions.js:10196`）在**解析登记**那一刻
   * 就 `s.paragraphs.push(t)`（容器级 `paragraphs` 数组 + `oce()` 按
   * `rootNodes[0]` 同一性查重）⇒ 后续任何一次遍历（`Y9()` → `bO()`）
   * 都会 `oce()` 命中 ⇒ **直接 return，不再翻译**。
   *
   * ⇒ 本项目的等价物 = 「本轮已接手」窗口（在途）：准备 → 检测 → 请求 → 渲染
   * 全程登记，轮次结束（成功 / 失败 / 取消）即解除 ⇒ 失败的段仍可被重扫重试
   * （原版失败时 `S9(s,t)` 从 `s.paragraphs` 里注销，语义一致）。
   */
  const translateRound = async (round: Paragraph[]): Promise<void> => {
    for (const paragraph of round) markInFlight(paragraph)
    try {
      await translateRoundInner(round)
    } finally {
      for (const paragraph of round) unmarkInFlight(paragraph)
    }
  }
  // 动态重扫复用同一套流程（准备 → 分组 → 请求 → 渲染）
  currentTranslateRound = translateRound

  /**
   * 可见性驱动的增量翻译。
   *
   * 证据：recovery-v1.34.4-unpack/original-default-config.json → `generalRule.visibleObserverScreens`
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
  /** 正在执行的那一轮 flush（并发重入时用它等待，见下方 2026-11-19 修）。 */
  let activeFlush: Promise<void> | null = null

  const flush = async (): Promise<void> => {
    if (flushTimer !== null) {
      clearTimeout(flushTimer)
      flushTimer = null
    }
    if (activeFlush) {
      // ⚠️ 正在发送时又来了一批 → 重新排一次，并**等待本轮结束**。
      // 2026-11-19（v0.0.39）修「圈圈开头闪一下就没了」：
      // 旧实现在这里直接 `return` ⇒ `translatePage()` 里的 `await flush()`
      // 其实没等翻译就返回 ⇒ 紧接着的 `clearAllLoading()` 在请求还在飞的
      // 时候把圈圈全清掉（真机实测：圈圈 518ms 出现、~1.3s 全清，而请求
      // 跑到 8.5s、译文 3.3s 才渲染）。原版把所有批次放进 Promise.allSettled，
      // 整页翻译要等所有批次结束才算完。`await activeFlush` 才是对等语义。
      await activeFlush
      // activeFlush 的 finally 已把它置空；若等待期间又进了新段落，接着发。
      return flush()
    }
    if (waiting.length === 0) return
    const doFlush = async (): Promise<void> => {
      while (waiting.length > 0) {
        const round = waiting.splice(0, waiting.length)
        for (const item of round) state.pending.delete(item.id)
        // ⚠️ **不要按 id（DOM 顺序）重排**（2026-11-09 第三十三轮）。
        // 原版 `a2()` @2338141 直接按 `paragraphQueue` 的**入队顺序**发请求；
        // 队列由 `t2()` @2337309 在 `bO()` / `YQe()` 的视口观察器回调里
        // 逐段 push，顺序会被容器相交时机打乱，**不是 DOM 顺序**。
        // 逐条取证 `results/network/original-bing-offline.json`：原版批 1
        // 跳过 `Paragraph 1/6/10` 与 See also 短链接，批 2 从 `Paragraph 8`
        // 直接跳到 `11/12`，这些段落被推迟到批 3（20/6/10）；我方旧实现
        // `sort(a.id-b.id)` 强制连续 DOM 顺序 ⇒ 26/1/8，分批边界不同、
        // 引擎看到的上下文也不同。
        // `waiting` 的 push 顺序就是 `enqueueParagraph()` 的调用顺序
        // （观察器相交回调 / 动态重扫），保持原样交给 `translateRound()`；
        // 译文按段落 id 回填，不依赖请求内的排列顺序。
        if (controller.signal.aborted) return
        state.inFlight += 1
        try {
          await translateRound(round)
        } finally {
          state.inFlight -= 1
        }
      }
    }
    activeFlush = doFlush()
    try {
      await activeFlush
    } finally {
      activeFlush = null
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
        elapsed < BATCH_MIN_WAIT_MS ? Math.min(BATCH_MIN_WAIT_MS - elapsed, remaining) : remaining
    }
    flushTimer = setTimeout(() => {
      flushTimer = null
      void flush()
    }, delay)
  }

  /** 把一段登记进「待发」队列（观察器回调与 skipIgnore 两条路共用）。 */
  const enqueueParagraph = (paragraph: Paragraph): void => {
    if (queued.has(paragraph.id)) return
    // 登记「已排过队」（供隐藏元素重新处理时去重；**不在此处拦截**，
    // 理由见 `queuedContainerTexts` 的注释）。
    markQueued(paragraph)
    queued.add(paragraph.id)
    // **登记进「待发」集合** —— `running` 状态靠它
    // （`state.pending` 以前从没被写入过 ⇒ `running` 恒为 false
    //  ⇒ 采集器以为「翻译完了」→ 提前收工 → 采到半张页面
    //  ⇒ 报出假的漏译。实测 Chrome P3-C1：MDN 第 6～8 节整段没译）。
    state.pending.add(paragraph.id)
    // 标记「这一段已经排进队列」——
    // 动态重扫据此跳过它，否则**同一段会被翻两遍**
    // （实测：P2 多译 0.5% → 33.4%，全是同一段翻了两份）。
    if (paragraph.container) translatedContainers.add(paragraph.container)
    translatedTexts.add(normalizeSourceText(paragraph.text))
    if (waiting.length === 0) batchStartedAt = Date.now()
    waiting.push(paragraph)
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        const list = byContainer.get(entry.target as Element)
        if (!list) continue
        for (const paragraph of list) enqueueParagraph(paragraph)
      }
      scheduleFlush()
    },
    { rootMargin: visibleRootMargin(rule), threshold: 0 },
  )

  // **skipIgnoreSelectors**（原版 `generalRule`，content_main.js @2337007）：
  // 段落的公共祖先容器命中 `select` / `option` 时不进视口观察器，立即翻译。
  // 这两类元素的 `getBoundingClientRect()` 恒为 0×0（下拉未展开 / 移动端
  // 容器 `display:none`）⇒ IntersectionObserver 永远不会报「相交」
  // ⇒ 不这么做就整组漏译（F-024：P1-C1 的 23 条全是隐藏下拉的 option）。
  // `closest` 覆盖「container 是 option 内部更深层节点」的情况；
  // 一般段落的 container 是 p / div，不会命中。
  const skipIgnoreSelectors = rule.skipIgnoreSelectors ?? []
  if (immediateStart) {
    // **「立即翻译到页尾」**（DESIGN §13：`toggleTranslateToThePageEndImmediately`）
    // 原版跳过 `enableDeferredRender` 的视口判定，整页一次性翻译。
    // 这里把所有段落直接入队；`flush()` 会把它们作为一整轮送出，
    // background 的 `translate:with-service` 再按服务限额切批
    // （`splitByLimits`），所以不会因为一次入队过多而超出请求上限。
    for (const paragraph of paragraphs) enqueueParagraph(paragraph)
  } else {
    for (const paragraph of paragraphs) {
      const container = paragraph.container
      if (!container || skipIgnoreSelectors.length === 0) continue
      const hit = skipIgnoreSelectors.some((selector) => {
        try {
          return container.matches(selector) || container.closest(selector) !== null
        } catch {
          return false
        }
      })
      if (hit) enqueueParagraph(paragraph)
    }
  }

  try {
    if (!immediateStart) {
      // 首屏 DOM 快照预热（原版 v1.36.5 `enablePageTranslationWarmup` / `H9e`）：
      // 空闲时预先扫描的首屏根与本轮扫描段落匹配时，立即排入首批
      // （快照位置 / URL 失效时 `consume` 返回 null，退回观察器实时判定）。
      const warmRoots = consumePageTranslationWarmup(document.body)
      if (warmRoots && warmRoots.length > 0) {
        let warmQueued = false
        for (const paragraph of paragraphs) {
          if (queued.has(paragraph.id)) continue
          const container = paragraph.container
          if (!container) continue
          if (
            warmRoots.some(
              (root) => root === container || root.contains(container) || container.contains(root),
            )
          ) {
            enqueueParagraph(paragraph)
            warmQueued = true
          }
        }
        if (warmQueued) scheduleFlush()
      }
      for (const target of byContainer.keys()) {
        observer.observe(target)
      }
      // 等首轮观察回调落地
      await new Promise((resolve) => setTimeout(resolve, BATCH_MIN_WAIT_MS * 2))
    }
    await flush()
    // 原版 `Bv()`：成功一次就把错误计数清零（否则计数会跨成功/失败累积）。
    errorReporter.reset()
  } catch (error) {
    console.warn('[content] 可见性翻译失败：', error)
    // ⚠️ 2026-12-05（用户批准 toast 子系统）：此前**静默吞掉** ⇒ 用户看到
    // 「页面没变化」却不知道是失败。现在接到频控出口（原版 `Jnt()` / `z8e()`）：
    // 连续失败攒到 `toastErrorMinTimes`（出厂 20）次弹一次窗，避免刷屏。
    errorReporter.report({
      message: error instanceof Error ? error.message : String(error),
    })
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
    clearAllLoading()
    // ⚠️ F-365：清「已插过 loading」的段落记录 ⇒ 下一次翻译能重新插 loading。
    resetLoadingServed()
    deferredRender.dispose()
  })

  // 兜底：任何异常路径残留的 loading 都要清掉（原版 `NL(document)`）。
  clearAllLoading()
  await reportStatus()

  // **动态重扫**：页面内容变化后补翻新出现的段落（原版有，见 ALIGNMENT D-024）。
  const rescan = setupDynamicRescan(settings, translationArea, controller)
  // **登记扫描时命中的隐藏元素**（原版 `onIgnoreElement`）：它们变可见后
  // 会被重新处理（滚动渐显页面的关键 —— 否则滚到那里也不翻译）。
  if (rescan) {
    for (const element of ignoredElements) rescan.observeIgnoredElement(element)
  }
}

/**
 * 切换翻译模式：还原到「未翻译」状态后按新模式重渲染。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js:21996（`PWe` 状态机）
 * - `translation->dual`：先 `Z3()` 还原 in-place 改写的文本，再把译文元素放回；
 * - `dual->translation`：走 `rO()` —— 成功则 in-place，失败则经典替换。
 */
/**
 * `translatePage()` 的**安全调用**（F-299，2026-12-06）。
 *
 * `translatePage()` 内部有多条 `await`（扫描、设置、发送、渲染），任何一条抛错
 * 都会变成**未处理 rejection** —— 调用点遍布 window 事件、消息监听、观察器回调，
 * 一个 `void translatePage(...)` 抛错时，用户看到的是「点了翻译没反应」，
 * 控制台里一条 `Uncaught (in promise)` 埋在别人的日志里。
 *
 * ⚠️ 不在 `translatePage()` 内部 try/catch —— 它**应该**把错误抛给调用方
 *   （有的调用方需要据此更新状态）。这里只负责「别让它变成 unhandled」。
 */
function translatePageSafe(payload: Parameters<typeof translatePage>[0]): void {
  void translatePage(payload).catch((error: unknown) => {
    if (isExtensionContextInvalidatedError(error) || !isExtensionContextAlive()) {
      handleExtensionContextInvalidated()
      return
    }
    console.error('[content] 翻译失败', error, (error as Error)?.stack)
  })
}

function switchMode(mode: 'dual' | 'translation'): void {
  if (!state.settings) return
  state.settings.translationMode = mode
  applyState(mode, state.settings.translationPosition)

  // F-384：当新模式开启 HTML 富文本形态、而旧模式关闭时，旧译文里从未
  // 生成过 `<a id=N>` 等行内占位标签，只重渲染缓存译文会让超链接永久丢失。
  // 仅在「新增 HTML 形态」这一种方向重翻；反向（HTML→纯文本）仍复用缓存，
  // 保证既有模式切换语义与测试不变。
  if (state.altHtmlForm === true && state.rich?.htmlForm === false) {
    translatePageSafe({})
    return
  }

  for (const render of state.renders.values()) {
    if (!render.paragraph.parts) continue
    restoreParagraph(render)
    renderParagraph(render.paragraph, render.translation)
  }
}

/** 待执行的目标模式（连续切换时只跑最后一次）。 */
let pendingMode: 'dual' | 'translation' | null = null
/** 模式切换的延后定时器。 */
let modeSwitchTimer: ReturnType<typeof setTimeout> | null = null

/**
 * 延后执行模式切换（**消息先回、渲染后做**）。
 *
 * 为什么不能直接在消息监听器里 `switchMode()`：它是整页逐段的 DOM 重渲染
 * （`restoreParagraph()` + `renderParagraph()`，几百段要几百毫秒）。
 * 监听器同步执行 ⇒ `chrome.tabs.sendMessage` 的响应要等它跑完才返回
 * ⇒ popup 的 `await toggle:mode` 被拖住 ⇒ 用户看到「popup 卡顿半天才关」。
 * 原版 `immersiveTranslateSwitchTranslateState()` 只切类名，天然是瞬时的。
 *
 * ⇒ 监听器先 return（响应立即回），重渲染放到下一个任务；期间连续切换
 * 只保留最后一次目标模式（`pendingMode` 覆盖）。
 */
function scheduleModeSwitch(mode: 'dual' | 'translation'): void {
  pendingMode = mode
  if (modeSwitchTimer) return
  modeSwitchTimer = setTimeout(() => {
    modeSwitchTimer = null
    const next = pendingMode
    pendingMode = null
    if (!next) return
    // 取消翻译后到达的切换不再渲染（否则会在还原后的页面上又冒出译文）。
    if (state.controller?.signal.aborted) return
    const hasBodyRenders = [...state.renders.keys()].some((id) => id > 0)
    if (hasBodyRenders) {
      switchMode(next)
    } else {
      // 未翻译：后台已把新模式写进配置，`translatePage()` 会重读配置。
      translatePageSafe({})
    }
  }, 0)
}

/**
 * 取消翻译 → 还原原文（原版 `Uc()` @2368435 / `ro("Original")`）。
 *
 * ⚠️ 走读发现的功能缺口：此前 `translate:cancel` 只在 background 里
 * `session.controller.abort()`，content **完全没有这个消息分支** ⇒
 * popup 的「取消翻译」按钮按下去，状态栏变回「未翻译」，但页面上的译文
 * wrapper、in-place 改写、标题译文、loading 指示器全都留着。
 * 现在 background 会转发同一条消息给内容脚本，这里做全套还原。
 *
 * 所有「成对操作」收敛到 `resetSessionState()`（纯函数，单测覆盖），
 * 避免再出现「打了两个属性只删一个」那类残留（见 in-place-marks）。
 */
function cancelPageTranslation(): void {
  // 图标 ✅ 角标必须在**还原函数第一句**清掉 —— 原版规范：
  // ```js
  // async function _c(e=!1){ z5(), E3(""), document.dispatchEvent(new CustomEvent(Zr,
  //   {detail:JSON.stringify({type:"restorePage",payload:{}})})); … }
  // // E3(text) => ke("background",{method:"setBadge",data:{text}})
  // ```
  // （`content_main.js` @4540559）。`_c()` 在原版里有 **10 处**调用点
  // （服务切换 / 翻译范围切换 / 启动模式切换 / URL 变化 / preparePreviousPage…），
  // 清徽标因此在**每条还原路径**上都生效。
  //
  // ⚠️ 2026-12-01 用户第二次报告「点显示原文后 ✅ 还在，以为还在译文状态」：
  // 此前 `setIconBadge('')` 只挂在 `translate:cancel` 消息分支里
  // ⇒ 其它还原入口（`checkUrlChange` 的 `action==='reset'`、服务/范围切换）
  // 都不清徽标，图标永久停在 `icons/badge/*`。
  // 收敛到本函数首句 = 与原版 `_c()` 同构，一处改动覆盖全部调用点。
  void setIconBadge('')
  // 取消时丢弃尚未执行的模式切换（否则会在还原后的页面上又重渲染一遍译文）。
  pendingMode = null
  if (modeSwitchTimer) {
    clearTimeout(modeSwitchTimer)
    modeSwitchTimer = null
  }
  resetSessionState(state, {
    restoreRender: (render) => restoreParagraph(render),
    restoreTitle: (title) => {
      document.title = title
    },
    clearTransientUi: () => {
      clearPageStateAttributes(document.documentElement, STATE_ATTR, POSITION_ATTR)
      clearAllLoading()
      // ⚠️ F-365：取消 ⇒ 清「已插过 loading」的记录 ⇒ 下一次翻译能重新插。
      resetLoadingServed()
      // 原版 `Uc()` @2369166 调 `Wde()`：断开延迟显示观察器并恢复全部节点，
      // 否则取消后残留的 `display:none` 会跟着下一次翻译一起出现。
      deferredRender.dispose()
      // 否则「取消翻译」后仍在防抖中的 SPA 换页会把页面重新翻一遍。
      cancelPendingUrlChangeRestart()
      currentTranslateRound = null
      enqueueForVisibility = null
      activeTranslateImmediateStart = false
      // v0.0.82：交互式翻译（悬停 / 划词）的临时 UI 也要收掉
      // （原版 `z3e()` 卸载悬停监听 + `ep()` 清划词浮标）。
      unmountTouchShortcuts()
      unmountMouseHover()
      unmountSelectionTranslation()
      hideManualTermCard()
      articleTermsInFlight = null
      // 重新挂载（配置未变 ⇒ 行为与取消前一致）。
      mountInteractiveTranslation()
    },
    clearDedup: () => {
      translatedTexts.clear()
      queuedContainerTexts.clear()
      // WeakSet 没有 clear()：取消后必须换一个新的，否则「取消→重译」
      // 之后动态重扫仍认定旧容器已翻过，新出现的段落会被跳过。
      translatedContainers = new WeakSet<Element>()
    },
  })
  state.articleTerms = []
  state.articleTermsKey = ''
  state.articleTerminologyActive = false
  void reportStatus()
}

/**
 * 「切换译文蒙层」（原版 `eI()` @4539567，快捷键 `k-mask`）。
 *
 * ## 原版两条路径（按页面状态分）
 *
 * | 页面状态 | 原版（v1.36.5） | 本项目 |
 * | :--- | :--- | :--- |
 * | `Original`（未译） | 改**当前页上下文** `state.translationTheme` ⇒ 重译整页（**不写配置**） | 写 `state.pageTranslationTheme`（本页临时覆盖）⇒ 重新翻译 |
 * | `Translated`（已译） | **不动配置**，直接改根元素 dataset | 写 `body.dataset.RootTranslationTheme` |
 *
 * ⚠️ 2026-12-11（F-354）：此前本项目对该命令**只打日志不做**
 * （`src/background/index.ts` 的 `toggleTranslationMask` 分支）。
 * 模糊效果本身早已实现（F-309 的 CSS），缺的只是这条**运行时切换**命令。
 *
 * ## 状态判定
 *
 * 原版 `toggleTranslationMask()`（`content_main/entry.js:115932`）直接读
 * `getPageStatus()`：`"Original"` ⇒ 重译；`"Translated"` ⇒ 只改根元素 dataset。
 * 我方等价物是 `state.sessionActive`（`reportStatus()` 的 `translated` 同源，
 * 由 `translatePage()` 置 true、还原流程置 false，见 F-369）。
 *
 * ⚠️ 2026-12-13（F-369）：此前用「页面上有没有译文」判定
 * （`renders.size > 0 || translated.size > 0`）⇒ 0 段可译的页面（顶层正文在
 * 跨域子帧）被当成 `Original` ⇒ 按蒙层快捷键会**重译整页**而不是切主题。
 *
 * ⚠️ 原版 `sD`（记住的初始主题）**只在 `Original` 分支用**，用于
 * `RDe()`（`toggleTranslatePage`）把主题恢复成初始值。我们同样保留。
 */
const maskToggleMemory: MaskToggleMemory = { initialTheme: null }

async function toggleTranslationMask(): Promise<void> {
  const settings = state.settings
  const hasTranslation = state.sessionActive
  // 原版 `tF()` 只处理 `Original` / `Translated` 两个状态；`Error` 状态
  // （翻译全部失败、没有任何成功译文）不做任何动作。
  if (hasTranslation && state.errorCount > 0 && state.renders.size === 0) return

  if (!hasTranslation) {
    // ── 原版 `Original` 分支 ────────────────────────────────────────
    // `t = await Qt(nr(), {})` ⇒ 重新解析当前页面上下文（拿生效主题）
    const currentTheme = settings ? effectiveTranslationTheme(settings) : 'none'
    // `sD ||= t.state.translationTheme` —— 记住初始主题（只记一次）
    rememberInitialTheme(maskToggleMemory, currentTheme)
    // `n = "mask"`；当前是 opacity 时用 opacity
    const target = resolveMaskTargetTheme(currentTheme)
    // `t = await Qt(nr(), { translationTheme: n })` ⇒ 用新主题重建**本页上下文**
    // （原版只改上下文，不落盘用户配置；刷新页面后恢复配置主题）。
    state.pageTranslationTheme = target
    // `await Fo(t, Sp(e, "config_change"))` ⇒ 触发重译
    translatePageSafe({})
    return
  }

  // ── 原版 `Translated` 分支 ─────────────────────────────────────────
  // 只改 DOM，不动配置 ⇒ 立即生效，不重新请求翻译。
  const configuredTheme = settings ? effectiveTranslationTheme(settings) : 'none'
  applyRootThemeToggle(configuredTheme)
}

/** 消息监听（来自 background 的指令）。 */
/**
 * 设置扩展图标的 ✅ 角标（原版 `vb(text)` @`content_main.js:1325280`）。
 *
 * 证据链：
 *  - 翻译开始：`…ipt(a,g),gpt(y),vb("yes")`（`content_main.js:4229170`）
 *    —— 页面 / 字幕 / 电子书三条路径都在成功后置 `"yes"`；
 *  - 还原原文：`ku()` 开头 `g5(),vb("")`（`:4225751`）；
 *  - 后台：`if(r==="setBadge"){let i=n?.text||""; a&&fK(a,i)}`（`background.js`）
 *    ⇒ `fK` 非空换 `badge-icons/*`、空换回 `icons/*` —— ✅ 是**位图徽标**，
 *    不是 `setBadgeText` 文字（原版全仓无该调用）。
 *
 * 失败静默：内容脚本可能运行在扩展刚重载的页面上，后台暂时不可达属正常。
 */
function setIconBadge(text: string): Promise<void> {
  try {
    // ⚠️ 不假设 `sendMessage` 一定返回 Promise：MV2 风格的桩 / 某些测试环境
    // 走回调形态返回 `undefined`，直接 `.then()` 会抛
    // 「chrome.runtime.sendMessage(...).then is not a function」。
    const result = chrome.runtime.sendMessage({ type: 'badge:set', payload: { text } }) as
      Promise<unknown> | undefined
    if (result && typeof result.then === 'function') {
      return result.then(
        () => undefined,
        (error: unknown) => {
          if (isExtensionContextInvalidatedError(error) || !isExtensionContextAlive()) {
            handleExtensionContextInvalidated()
          }
          return undefined
        },
      )
    }
  } catch (error) {
    if (isExtensionContextInvalidatedError(error) || !isExtensionContextAlive()) {
      handleExtensionContextInvalidated()
    }
    // 后台不可达（扩展刚重载 / 页面已失联）：徽标失败不影响翻译
  }
  return Promise.resolve()
}

/**
 * 选区变化同步给后台，用于右键菜单标题动态切换为「翻译文本："…"」
 * （原版 `content_main.js` `yp`：`selectionchange` → `Qb({text})` →
 * `background.js` `Jm({text})`）。
 *
 * 与划词翻译功能开关无关：原版该监听注册在页面 DOM 初始化处，
 * 不因 `selectionTranslation.enable=false` 而失效。
 */
let contextMenuSelectionSyncMounted = false
let contextMenuSelectionSyncCleanup: (() => void) | null = null
function mountContextMenuSelectionSync(): void {
  if (!isPrimaryContentInstance || contextMenuSelectionSyncMounted) return
  contextMenuSelectionSyncMounted = true
  let lastSelectionText = ''
  let contextMenuActive = false
  let contextMenuTimer: ReturnType<typeof setTimeout> | null = null
  const notifyBackground = (text: string): void => {
    if (!isExtensionContextAlive()) return
    try {
      void Promise.resolve(
        chrome.runtime.sendMessage({
          type: 'context-menu:selection',
          payload: { text },
        }),
      ).catch(() => {})
    } catch {
      // 后台未就绪：忽略
    }
  }
  const onSelectionChange = (): void => {
    const text = globalThis.getSelection?.()?.toString().trim() || ''
    if (text === lastSelectionText) return
    lastSelectionText = text
    // 原版：`!Vae && o && o.length>0 ? Qb({text:o}) : Qb({})`
    notifyBackground(!contextMenuActive && text.length > 0 ? text : '')
  }
  const onContextMenu = (): void => {
    contextMenuActive = true
    if (contextMenuTimer !== null) clearTimeout(contextMenuTimer)
    contextMenuTimer = setTimeout(() => {
      contextMenuActive = false
      contextMenuTimer = null
    }, 100)
  }
  document.addEventListener('selectionchange', onSelectionChange)
  document.addEventListener('contextmenu', onContextMenu)
  contextMenuSelectionSyncCleanup = () => {
    document.removeEventListener('selectionchange', onSelectionChange)
    document.removeEventListener('contextmenu', onContextMenu)
    if (contextMenuTimer !== null) clearTimeout(contextMenuTimer)
    contextMenuTimer = null
    contextMenuSelectionSyncMounted = false
    contextMenuSelectionSyncCleanup = null
  }
}

/**
 * 内容脚本的消息总入口（**在文件顶部注册**，见 `chrome.runtime.onMessage.addListener`
 * 附近的说明：要让 `content:ping` 在模块求值早期就能被应答）。
 */
function handleRuntimeMessage(raw: unknown, _sender?: unknown, sendResponse?: unknown): boolean {
  if (!isPrimaryContentInstance) return false
  const message = raw as { type?: string; payload?: Record<string, unknown> }
  switch (message.type) {
    // 2026-11-17：后台翻译前的可达性探测（content 已注入 ⇒ 此监听器存在）。
    // ⚠️ 不能用 `return true`（那表示「稍后异步 sendResponse」，不调用会让消息
    // 通道挂起直到关闭 ⇒ 报 "message channel closed before a response was received"）。
    // 2026-12-22：同步回复 `{ok:true}`；上下文已失效时回复 stale 并弹刷新提示，
    // 让 background 能区分「旧脚本失效」与「没有脚本」。
    case 'content:ping': {
      const respond = sendResponse as ((payload: unknown) => void) | undefined
      if (!isExtensionContextAlive()) {
        try {
          respond?.({ ok: false, stale: true })
        } catch {
          // 通道已失效
        }
        handleExtensionContextInvalidated()
        return false
      }
      try {
        respond?.({ ok: true, runtimeId: chrome.runtime.id })
      } catch {
        // 通道已关闭：忽略
      }
      return false
    }
    // 页面状态的**实时查询**（原版 popup 的 `getPageStatus()` 只问顶层 frame）。
    // ⚠️ 后台的 tab session 是内存态：Service Worker 闲置回收后状态就没了，
    //   只靠 `status:changed` 上报会让 popup 把已翻译页面显示成「翻译」。
    //   ⇒ popup 每次查状态都直接问页面（本处理器是唯一真源）。
    case 'page:status': {
      const respond = sendResponse as ((payload: unknown) => void) | undefined
      respond?.({
        // 原版 `getPageStatus()` 是状态机（`Mo("Translated")` / `Mo("Original")`），
        // 不是「已渲染多少段」—— 0 段可译的页面照样是 Translated（F-369）。
        translated: state.sessionActive,
        mode: state.settings ? effectiveTranslationMode(state.settings) : 'dual',
        translatedCount: state.translated.size,
        running: state.pending.size > 0 || state.inFlight > 0,
        errorCount: state.errorCount,
      })
      return false
    }
    case 'translate:start': {
      // ⚠️ background 的 `translate:page` 分支（popup / 右键菜单等）会随消息
      // 带上 `area`；此前这里把 payload 强转成 `{to?, from?}`，**area 被丢掉**。
      // 现在显式透传（payload 优先于配置），并做类型收敛，避免外部消息注入
      // 任意字符串把它带进 `translationArea` 的分支判断。
      // （2026-12-17：快捷键命令改走 `shortcut:command` → `runShortcutCommand()`。）
      const payload = message.payload ?? {}
      const area = payload.area === 'body' || payload.area === 'main' ? payload.area : undefined
      // 2026-11-13：**透传 service**。此前 `translate:start` 不带服务，
      // 内容脚本只用 `state.settings.translationService`（可能是旧值 bing）
      // ⇒ 用户在 popup 选了配置好的 AI 服务，实际仍走 bing。
      // 「请求哪个服务」必须随这一次请求确定，不能依赖旧缓存的配置。
      const service =
        typeof payload.service === 'string' && payload.service.trim()
          ? payload.service.trim()
          : undefined
      // 原版 popup「翻译到页尾」走 `translateToThePageEndImmediately` → `ise()`：
      // 先把**页面上下文**写成 `translationStartMode: "immediate"`（本页后续
      // 翻译也保持立即到页尾），再开翻。background 转发 popup 的页尾翻译时带
      // `persistStartMode: true` 标记（内部/测试直达的 `toPageEnd` 不持久化）。
      if (payload.toPageEnd === true && payload.persistStartMode === true) {
        state.pageTranslationStartMode = 'immediate'
      }
      translatePageSafe({
        to: typeof payload.to === 'string' ? payload.to : undefined,
        from: typeof payload.from === 'string' ? payload.from : undefined,
        area,
        toPageEnd: payload.toPageEnd === true,
        service,
      })
      return false
    }
    case 'interactive:action': {
      // v0.0.82：交互式翻译（鼠标悬停开关 / 划词翻译）。
      //
      // 原版证据：
      // - 悬停开关：`content_main/entry.js:27800-27813` —— content 收到
      //   `toggleMouseHoverTranslateDirectly` 后 dispatch 一个 document CustomEvent，
      //   由 `k8()` 注册的监听器（`entry.js:38004`）切换「直接悬停翻译」状态；
      // - 划词：`content_main/entry.js:117025-117045` 的 `selectionTranslate`。
      const action = message.payload?.action
      if (action === 'toggle-mouse-hover') {
        toggleDirectOnHover()
        return false
      }
      if (action === 'selection-translate') {
        // 原版 `selectionTranslate(e,{text,trigger})`：右键菜单传 `trigger:"right_menu"`，
        // 且 `runSelectionTranslation()` 对 right_menu 放行（不受划词开关限制）。
        void triggerSelectionTranslation(
          message.payload?.trigger === 'right_menu' ? 'right_menu' : 'popup',
        )
        return false
      }
      return false
    }
    case 'translate:cancel': {
      // background 的 `translate:cancel` 分支会转发同一条消息给内容脚本；
      // 此前这里没有分支 ⇒ 页面译文永不还原（详见 cancelPageTranslation）。
      // ⚠️ 清徽标不在这里单独做：已收敛进 `cancelPageTranslation()` 首句
      // （与原版 `_c()` 同构），否则其它还原入口又会漏。
      cancelPageTranslation()
      return false
    }
    case 'mode:changed': {
      const mode = message.payload?.mode
      if (mode === 'dual' || mode === 'translation') {
        // 来自 popup/配置的模式切换：以新配置为准，清掉快捷键留下的本页临时模式覆盖。
        state.pageTranslationMode = null
        // 原版 `switchTranslationMode()`（content_main/entry.js:116321）：
        // ```js
        // if (getPageStatus() === "Original") { translatePage(...); return; }
        // globalThis.immersiveTranslateSwitchTranslateState(mode);
        // ```
        // ⇒ **未翻译 ⇒ 直接按新模式开翻**；已翻译 ⇒ 用缓存译文重渲染
        // （`state.renders` 里的 `translation` 字段，不发请求）。
        //
        // ⚠️ 2026-12-15（用户反馈）：此前无脑 `switchMode()` —— 未翻译时
        //   `state.renders` 为空 ⇒ 循环什么都不做，用户以为「切换没反应」；
        //   与「切换即翻译」的原版行为不一致。
        // ⚠️ chrome 的替换记录是负数 id（页面可能只有顶栏被替换）⇒ 只有
        //   **正文段落记录**（正数 id）才算「已翻译」。
        //
        // ⚠️ 2026-12-15（用户反馈「切了模式 popup 卡顿半天才关」）：
        //   重渲染是**整页逐段**的 DOM 操作（几百段时要几百毫秒）。
        //   消息监听器里同步做 ⇒ `sendMessage` 的响应要等重渲染结束才返回
        //   ⇒ popup 的 `await toggle:mode` 被拖住，看起来「关得特别慢」。
        //   原版 `immersiveTranslateSwitchTranslateState()` 只切类名，天然是瞬时的。
        //   ⇒ 先把响应放出去，重渲染放到下一个任务；连续切换只跑最后一次。
        scheduleModeSwitch(mode)
      }
      return false
    }
    // 「切换译文蒙层」（原版 `eI()` @4539567 / 快捷键 `k-mask`）。
    // ⚠️ 必须走 content：页面上下文才有 DOM（原版把 `toggleTranslationMask: eI`
    // 挂在 content 暴露给 background 的 API 上，见 `v4e({...})` @4562894）。
    case 'toggle:mask': {
      void toggleTranslationMask()
      return false
    }
    // 快捷键命令分发（原版 `background.js` 的 `VM(command)`：命令名原样转给
    // content 侧分发，由页面状态决定「翻译 / 切换范围 / 还原」）。
    case 'shortcut:command': {
      const command = message.payload?.command
      if (typeof command === 'string') runShortcutCommand(command)
      return false
    }
    // 「指定翻译服务」快捷键（原版 `$$e()`：未译/换服务 ⇒ 按指定服务翻译；
    // 已译且同服务 ⇒ 还原并恢复配置服务）。
    case 'shortcut:service': {
      const serviceId = message.payload?.serviceId
      if (typeof serviceId === 'string' && serviceId) runServiceShortcut(serviceId)
      return false
    }
    // 原版 `toggleEnableEditTranslation` / `getEnableEditTranslationState`
    // （entry.js:26402-26407，More 抽屉 B6）。同步给页面上**已有**的译文容器。
    case 'edit:state-changed': {
      const enabled = message.payload?.enabled === true
      state.editTranslation = enabled
      for (const element of document.querySelectorAll(`[${TRANSLATED_PARA_ATTR}]`)) {
        if (enabled) element.setAttribute('contenteditable', 'true')
        else element.removeAttribute('contenteditable')
      }
      return false
    }
    default:
      return false
  }
}

/**
 * 「禁用的网站」判定（整页不翻）。
 *
 * 原版逐字：
 * - `blockUrls`：`XP(url, t)`（`content_main/mK_2.js:18084-18089`）
 *   = `gt(url, [...NV, ...t])`，`NV`（`content_main/je.js:495-512`）= 15 条内置
 *   （原版自己的页面 + DeepL / Google 翻译页 + 本机开发页）；
 *   命中 ⇒ **整页不翻**（原版 `R9e()`，`content_main/entry.js:112403`：
 *   `if (!e.isBlockByUrl) { … initPage(); }`）。
 * - `userBlockUrls`：content_guard 的 `We()`（`content_guard-entry-auto/entry.js:766-773`）
 *   ⇒ `kt(e, n?.userBlockUrls)`（`Mt()` @575-660，与 `dy()` 同算法的通配符匹配器
 *   ⇒ 本项目 `src/shared/url-pattern.ts` 的 `matchUrlPattern()` 即可覆盖）。
 */
const BUILTIN_BLOCK_URLS: readonly string[] = [
  // 原版 `NV`（`content_main/je.js:495-512`）逐条。
  // `W.DASH_BASE_URL` 在原版是构建期模板 `"https://{{env}}dash.{{DASH_HOST_NAME}}/"`，
  // 生产环境解析为 `https://dash.immersivetranslate.com/`
  // （证据：`default_config.content.json` 的 `blockUrls` 里对应
  // `https://dash.immersivetranslate.*/auth-done/`）。
  'https://immersive-translate.owenyoung.com/options/',
  'https://immersive-translate.owenyoung.com/auth-done/',
  'https://dash.immersivetranslate.com/',
  'https://dash.immersivetranslate.com/auth-done/',
  'http://localhost:8000/dist/userscript/options/',
  'http://localhost:8000/auth-done/',
  'http://192.168.50.9:8000/dist/userscript/options/',
  'http://192.168.31.51:8000/dist/userscript/options/',
  'http://192.168.1.72:8000/dist/userscript/options/',
  'https://www.deepl.com/translator',
  'translate.google.com',
  'http://localhost:8000/options/',
  'http://192.168.50.9:8000/options/',
  'http://192.168.31.51:8000/options/',
  'http://192.168.1.72:8000/options/',
]
function isBlockedByUrl(settings: UserSettings): boolean {
  const url = window.location.href
  const blocked = [...BUILTIN_BLOCK_URLS, ...(settings.blockUrls ?? [])]
  if (matchUrlPattern(url, blocked)) return true
  return matchUrlPattern(url, settings.userBlockUrls ?? [])
}

/**
 * 翻译**单个段落容器**（鼠标悬停翻译用）。
 *
 * 原版证据：悬停翻译把定位到的容器子树**重新交给段落引擎**切分
 * （`content_main/entry.js:38226-38234` 的 `Sh({ container: a, force: true, … })`），
 * 译文 DOM 与网页翻译**完全同构**
 * （`font.immersive-translate-target-wrapper.notranslate`，插在段落末/首）。
 *
 * ⚠️ 本项目复用现有的 `scanParagraphs()` + `renderParagraph()`，
 * 不另起一套切分/渲染逻辑（保证与网页翻译的形态判定一致）。
 *
 * @param container 段落容器元素。
 * @returns 译文；失败返回 null。
 */
/** 悬停组根（原版 `foe(a)`：closest [data-imt-p] || querySelector [data-imt-p] || a）。 */
function hoverGroupRoot(container: HTMLElement): HTMLElement {
  return (
    container.closest(`[${TRANSLATED_PARA_ATTR}]`) ||
    container.querySelector(`[${TRANSLATED_PARA_ATTR}]`) ||
    container
  )
}

/** 悬停组内所有 `[data-imt-p]` 容器。 */
function hoverGroupContainers(root: HTMLElement): HTMLElement[] {
  return [...new Set([root, ...root.querySelectorAll(`[${TRANSLATED_PARA_ATTR}]`)])].filter(
    (element): element is HTMLElement => element instanceof HTMLElement,
  )
}

/** 悬停组内对应的已渲染段落（`state.renders` 精确匹配）。 */
function hoverGroupRenders(container: HTMLElement, root: HTMLElement): ParagraphRender[] {
  const containers = new Set(hoverGroupContainers(root))
  return [...state.renders.values()].filter((render) => {
    const element = render.paragraph.container
    if (!element) return false
    return (
      containers.has(element as HTMLElement) ||
      root.contains(element) ||
      container.contains(element)
    )
  })
}

/** 悬停组信息（原版 `j2` 的 `foe` + 段落 state 判定）。 */
function inspectHoverContainer(container: HTMLElement): {
  root: HTMLElement
  hasParagraphs: boolean
  anyTranslated: boolean
  failed: boolean
} {
  const root = hoverGroupRoot(container)
  const markedRoot =
    container.closest(`[${TRANSLATED_PARA_ATTR}]`) ||
    container.querySelector(`[${TRANSLATED_PARA_ATTR}]`)
  const renders = hoverGroupRenders(container, root)
  const hasParagraphs = Boolean(markedRoot) || root.hasAttribute(TRANSLATED_PARA_ATTR)
  const failedAttr =
    root.getAttribute('data-imt_insert_failed_reason') ??
    container.getAttribute('data-imt_insert_failed_reason')
  return {
    root,
    hasParagraphs,
    anyTranslated: renders.length > 0,
    failed: Boolean(failedAttr),
  }
}

/** 还原悬停组（原版 `AWe(..., "original", Pb)` + 清标记/错误）。 */
function restoreHoverContainer(container: HTMLElement): void {
  const root = hoverGroupRoot(container)
  const renders = hoverGroupRenders(container, root)
  for (const render of renders) {
    restoreParagraph(render)
    state.renders.delete(render.paragraph.id)
    state.translated.delete(render.paragraph.id)
  }
  root.removeAttribute(TRANSLATED_PARA_ATTR)
  root.removeAttribute('data-imt_insert_failed_reason')
  container.removeAttribute(TRANSLATED_PARA_ATTR)
  container.removeAttribute('data-imt_insert_failed_reason')
  root.querySelectorAll(`[${TRANSLATED_PARA_ATTR}]`).forEach((element) => {
    element.removeAttribute(TRANSLATED_PARA_ATTR)
  })
  for (const element of [root, container]) {
    element.querySelectorAll('[data-imt-inline-error="1"]').forEach((node) => node.remove())
  }
}

/**
 * 翻译**单个悬停段落组**（原版 `j2` @4160043 的网页引擎路径）。
 *
 * 复用现有 `scanParagraphs()` + `showLoadingFor()` + `requestTranslation()` +
 * `renderParagraph()`，译文 DOM 与网页翻译完全同构。
 */
async function translateHoverContainer(container: HTMLElement): Promise<boolean> {
  const settings = state.settings
  if (!settings) return false
  const rule = settings.generalRule
  if (!container.isConnected) return false

  // 原版悬停路径 `xDe(e, a)` → `y_(ownerDocument, e)` 会先注入当前样式
  // （内置 CSS + 主题 CSS），并在渲染前按悬停译文模式补 `<html imt-state>`：
  // `_I(documentElement) !== x.state.translationMode && vd(documentElement, mode)`
  // ⇒ 否则页面未整页翻译时，悬停译文虽有主题类名，CSS 与状态选择器都不命中
  // （实测 blockquote 主题 borderLeft 为 0px，整页翻译后才变成 4px）。
  injectRuleStylesForSettings(settings)
  const hoverMode = effectiveTranslationMode(settings)
  if (document.documentElement.getAttribute(STATE_ATTR) !== hoverMode) {
    document.documentElement.setAttribute(STATE_ATTR, hoverMode)
  }
  applyTranslationDir(settings.targetLanguage, settings.rtlLanguages)

  // 原版：重扫前若已有 `[data-imt-p]` 根，先清理标记（`h_/cM`）。
  const existingRoot = hoverGroupRoot(container)
  existingRoot.removeAttribute('data-imt_insert_failed_reason')
  existingRoot.removeAttribute(TRANSLATED_PARA_ATTR)
  existingRoot.querySelectorAll(`[${TRANSLATED_PARA_ATTR}]`).forEach((element) => {
    element.removeAttribute(TRANSLATED_PARA_ATTR)
  })

  // 原版 filterRule：`selectors=[]`、`excludeSelectors=[...mouseHoverExcludeSelectors]`、
  // `excludeSelectorsRegexes={}`，并 `force: true`（minTextCount = 3）。
  const scan = scanParagraphs({
    ...buildScanOptions(container, rule, 'body', {
      idOffset: nextParagraphIdOffset(),
      skipOwnTranslations: true,
    }),
    selectors: [],
    excludeSelectors: [...(rule.mouseHoverExcludeSelectors ?? [])],
    excludeSelectorsRegexes: {},
    paragraphMinTextCount: 3,
    onParsed: (paragraph) => markParsedParagraph(paragraph),
  })
  // ⚠️ 只跳过「同一个容器」里已渲染的同一段；不能按 text+tagName 做全页去重，
  // 否则页面别处有相同文案的已译段落时，当前悬停段落会被误判为空而永不翻译。
  const existingRenders = [...state.renders.values()]
  const paragraphs = scan.paragraphs.filter(
    (paragraph) =>
      !existingRenders.some(
        (render) =>
          render.paragraph.container === paragraph.container &&
          render.paragraph.text === paragraph.text,
      ),
  )
  if (paragraphs.length === 0) return false

  const configured = settings.mouseHoverTranslationService
  const service =
    configured && configured !== 'inherit' && configured !== 'auto' && configured !== 'inherit-all'
      ? configured
      : state.activeService || settings.translationService
  const from = effectiveSourceLanguage(settings)
  const to = settings.targetLanguage
  const loadingTheme =
    settings.loadingTheme === 'text' || settings.loadingTheme === 'none'
      ? settings.loadingTheme
      : 'spinner'

  let anySuccess = false
  let anySameText = false
  let anyFailed = false
  const pending = [...paragraphs]

  while (pending.length > 0) {
    // 按 1800 字符 / 50 段切批（与网页翻译默认批次限额同构）。
    const chunk: Paragraph[] = []
    let length = 0
    while (pending.length > 0 && chunk.length < 50) {
      const next = pending[0]
      if (chunk.length > 0 && length + next.text.length > 1800) break
      pending.shift()
      chunk.push(next)
      length += next.text.length
    }
    const ids = chunk.map((paragraph) => String(paragraph.id))
    showLoadingFor(
      chunk.map((paragraph) => ({
        id: paragraph.id,
        container: paragraph.container,
        rootNodes: collectRootNodes(paragraph.parts, paragraph.container),
      })),
      to,
      loadingTheme,
      settings.translationPosition,
    )
    let translations: string[] | null = null
    try {
      translations = await requestTranslation(
        chunk.map((paragraph) => paragraph.text),
        from,
        to,
        service,
      )
    } finally {
      clearLoadingByIds(ids)
    }
    if (!translations) {
      anyFailed = true
      for (const paragraph of chunk) mountHoverInlineError(paragraph)
      continue
    }
    chunk.forEach((paragraph, index) => {
      const translation = translations?.[index]
      if (!translation || !translation.trim()) {
        anyFailed = true
        mountHoverInlineError(paragraph)
        return
      }
      if (translation.trim() === paragraph.text.trim()) {
        anySameText = true
        return
      }
      renderParagraph(paragraph, translation)
      anySuccess = true
    })
  }

  const failRoot = hoverGroupRoot(container)
  if (!anySuccess) {
    if (anySameText && !anyFailed) {
      failRoot.setAttribute('data-imt_insert_failed_reason', 'same_text')
    }
    return false
  }
  failRoot.removeAttribute('data-imt_insert_failed_reason')
  return true
}

/** 悬停翻译的依赖（注入给 `mouse-hover` 模块）。 */
const mouseHoverDeps: MouseHoverDeps = {
  getSettings: () => {
    const settings = state.settings
    if (!settings) return null
    const general = settings.generalRule as unknown as Record<string, unknown>
    return {
      targetLanguage: settings.targetLanguage,
      sourceLanguage: effectiveSourceLanguage(settings),
      translationService: settings.translationService,
      mouseHoverTranslationService: settings.mouseHoverTranslationService,
      mouseModifierKeyPressTimeout: settings.mouseModifierKeyPressTimeout,
      popupMode: settings.popupMode,
      simpleModeDisabledFeatures: settings.simpleModeDisabledFeatures,
      confirmSupportMouse:
        typeof general.confirmSupportMouse === 'boolean'
          ? (general.confirmSupportMouse as boolean)
          : undefined,
      generalRule: {
        mouseHoverHoldKey: settings.generalRule.mouseHoverHoldKey,
        mouseHoverEffect: settings.generalRule.mouseHoverEffect,
        mousePressHoldTranslateDelay: settings.generalRule.mousePressHoldTranslateDelay,
        mouseHoverCustomKey: settings.generalRule.mouseHoverCustomKey,
        mouseHoverPreferenceKey: settings.generalRule.mouseHoverPreferenceKey,
        mouseHoverExcludeSelectors: settings.generalRule.mouseHoverExcludeSelectors,
        excludeTags: settings.generalRule.excludeTags,
        stayOriginalTags: settings.generalRule.stayOriginalTags,
        extraInlineSelectors: settings.generalRule.extraInlineSelectors,
        extraBlockSelectors: settings.generalRule.extraBlockSelectors,
        atomicBlockSelectors: settings.generalRule.atomicBlockSelectors,
      },
    }
  },
  translateContainer: (container) => translateHoverContainer(container),
  inspectContainer: (container) => inspectHoverContainer(container),
  isExcludedNode: (node) => isHoverExcludedNode(node),
  isTranslated: (container) => inspectHoverContainer(container).anyTranslated,
  restoreContainer: (container) => restoreHoverContainer(container),
  getPageLanguage: () => document.documentElement.lang || '',
}

/**
 * 原版 `DYe`：选区落在已译段落译文 wrapper 内时，返回该段落的原文/译文与选中片段。
 */
function findTranslatedParagraphInfo(range: Range): TranslatedParagraphInfo | null {
  if (!range || range.collapsed) return null
  const wrapperOf = (node: Node | null): Element | null => {
    if (!node) return null
    const element = node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement
    return element?.closest(`.${TARGET_WRAPPER}`) ?? null
  }
  const startWrapper = wrapperOf(range.startContainer)
  const endWrapper = wrapperOf(range.endContainer)
  if (!startWrapper || !endWrapper || startWrapper !== endWrapper) return null
  const settings = state.settings
  if (!settings) return null
  const wrapperLang = startWrapper.getAttribute('lang') || (startWrapper as HTMLElement).lang || ''
  if (
    !wrapperLang ||
    !isSameTargetLang(wrapperLang, settings.targetLanguage, {
      ignoreZhCNandZhTW: settings.generalRule.ignoreZhCNandZhTW === true,
    })
  ) {
    return null
  }
  let render: ParagraphRender | null = null
  for (const item of state.renders.values()) {
    if (item.wrapper === startWrapper) {
      render = item
      break
    }
  }
  if (!render) return null
  const paragraph = render.paragraph
  const sourceText =
    paragraph.parts.length > 0
      ? paragraph.parts
          .map((part) =>
            part.type === 'text' ? (part.node.textContent ?? '') : (part.element.textContent ?? ''),
          )
          .join('')
      : paragraph.text
  const translatedText = startWrapper.textContent || render.translation || ''
  const selectedTarget = range.toString()
  if (!sourceText.trim() || !translatedText.trim() || !selectedTarget.trim()) return null
  const languageByClient =
    paragraph.languageByClient && paragraph.languageByClient !== 'auto'
      ? paragraph.languageByClient
      : undefined
  const languageByLocal =
    paragraph.languageByLocal && paragraph.languageByLocal !== 'auto'
      ? paragraph.languageByLocal
      : undefined
  return {
    sourceText,
    translatedText,
    selectedTarget,
    sourceLanguage: languageByClient || languageByLocal,
    paragraphId: paragraph.id,
  }
}

/** 页面当前翻译服务（本页快捷键覆盖优先，其次配置）。 */
function currentPageTranslationService(settings: UserSettings): string {
  return state.pageTranslationService ?? settings.translationService
}

/** 文章术语手动选区是否可用（原版 `tS()?.canOpenManualSelection` 前提）。 */
function isManualTermSelectionActive(): boolean {
  const settings = state.settings
  if (!settings) return false
  if (!state.articleTerminologyActive) return false
  if (settings.showArticleTerminologyHighlights === false) return false
  return shouldExtractArticleTerms(settings, location.href)
}

/** 原版 `tS()?.canOpenManualSelection(range)`。 */
function canOpenManualSelection(range: Range): boolean {
  if (!isManualTermSelectionActive()) return false
  return findTranslatedParagraphInfo(range) !== null
}

/** 去掉已有术语高亮包裹，便于重新匹配与高亮。 */
function stripArticleTermHighlightSpans(html: string): string {
  return html.replace(/<span class="imt-article-term"[^>]*>([\s\S]*?)<\/span>/g, '$1')
}

/** 把某个已渲染段落的译文替换指定片段并重渲（返回旧译文便于撤销）。 */
function applyManualTermTranslation(
  paragraphId: number | undefined,
  wrongTarget: string,
  correctTarget: string,
): { applied: boolean; previousTranslation?: string } {
  if (paragraphId === undefined) return { applied: false }
  const render = state.renders.get(paragraphId)
  if (!render) return { applied: false }
  const previousTranslation = render.translation
  const base = stripArticleTermHighlightSpans(previousTranslation)
  const index = base.indexOf(wrongTarget)
  if (index < 0) return { applied: false, previousTranslation }
  let nextTranslation =
    base.slice(0, index) + correctTarget + base.slice(index + wrongTarget.length)
  if (state.settings?.showArticleTerminologyHighlights !== false && !base.includes('<')) {
    nextTranslation = highlightArticleTerms(nextTranslation)
  }
  restoreParagraph(render)
  renderParagraph(render.paragraph, nextTranslation)
  return { applied: true, previousTranslation }
}

/** 从设置读出一份可修改的术语库副本（兼容旧配置的顶层 `glossaries`）。 */
function readTermLibrariesForPersist(settings: UserSettings): TermLibrary[] {
  const settingsRecord = settings as unknown as Record<string, unknown>
  if (Array.isArray(settingsRecord.termLibraries)) {
    return (settingsRecord.termLibraries as TermLibrary[]).map((library) => ({
      ...library,
      glossaries: Array.isArray(library.glossaries)
        ? library.glossaries.map((pair) => ({ ...pair }))
        : [],
    }))
  }
  const legacy = Array.isArray(settingsRecord.glossaries)
    ? (settingsRecord.glossaries as Array<{ k?: unknown; v?: unknown }>)
        .filter((item) => item && typeof item.k === 'string' && typeof item.v === 'string')
        .map((item) => ({ k: String(item.k), v: String(item.v) }))
    : []
  const library = createDefaultTermLibrary(legacy)
  library.active = settings.enableMachineTranslateTerms === true && legacy.length > 0
  return [library]
}

/** 读取当前术语库配置并算出「加入手动术语」后的下一份补丁；失败返回 null。 */
function buildManualTermPersistPatch(
  source: string,
  correctTarget: string,
  targetLanguage: string,
): Record<string, unknown> | null {
  const current = state.settings
  if (!current) return null
  let libraries = readTermLibrariesForPersist(current)
  let targetLibrary =
    libraries.find((library) => library.id === DEFAULT_TERM_LIBRARY_ID) ??
    sortTermLibraries(libraries)[0]
  if (!targetLibrary) {
    targetLibrary = createDefaultTermLibrary([])
    libraries = [targetLibrary]
  }
  const nextPairs = [...(targetLibrary.glossaries ?? [])]
  const index = nextPairs.findIndex((pair) => pair.k === source)
  const nextPair = targetLanguage
    ? { k: source, v: correctTarget, tl: targetLanguage }
    : { k: source, v: correctTarget }
  if (index >= 0) nextPairs[index] = { ...nextPairs[index], ...nextPair }
  else nextPairs.push(nextPair)
  const nextLibrary: TermLibrary = {
    ...targetLibrary,
    glossaries: nextPairs,
    lastUserOpTime: Date.now(),
  }
  const nextLibraries = libraries.some((library) => library.id === targetLibrary.id)
    ? libraries.map((library) => (library.id === targetLibrary.id ? nextLibrary : library))
    : [...libraries, nextLibrary]
  const defaultLibrary = nextLibraries.find((library) => library.id === DEFAULT_TERM_LIBRARY_ID)
  const pairs = (defaultLibrary?.glossaries ?? []).map(({ k, v }) => ({ k, v }))
  const anyActive = nextLibraries.some((library) => library.active === true)
  return {
    termLibraries: nextLibraries,
    glossaries: pairs,
    enableMachineTranslateTerms: anyActive,
  }
}

/** 原版 `tS()?.tryOpenManualSelection(range)`：打开手动添加术语卡片。 */
function tryOpenManualSelection(range: Range): boolean {
  if (!canOpenManualSelection(range)) return false
  const info = findTranslatedParagraphInfo(range)
  const settings = state.settings
  if (!info || !settings) return false
  const interfaceLanguage = settings.interfaceLanguage || 'zh-CN'
  const sourceLanguage = info.sourceLanguage || settings.sourceLanguage || 'auto'
  const targetLanguage = settings.targetLanguage
  const service = currentPageTranslationService(settings)
  const anchorRect = range.getBoundingClientRect()
  let termsBefore: Array<{ k: string; v: string }> = []
  let appliedUndo: { applied: boolean; previousTranslation?: string } | null = null
  let persistedBefore: Record<string, unknown> | null = null
  showManualTermCard({
    anchorRect,
    source: '',
    wrongTarget: info.selectedTarget,
    correctTarget: info.selectedTarget,
    sourceLanguageLabel: languageLabel(sourceLanguage, interfaceLanguage),
    targetLanguageLabel: languageLabel(targetLanguage, interfaceLanguage),
    resolveSource: async (signal) => {
      const response = (await chrome.runtime.sendMessage({
        type: 'translate:selection',
        payload: {
          text: info.selectedTarget,
          contextText: info.sourceText,
          from: sourceLanguage,
          to: targetLanguage,
          service,
          promptOverride: buildSourceRecoveryPrompts(info),
        },
      })) as { ok?: boolean; data?: { text?: string; isAI?: boolean } }
      if (signal.aborted) return undefined
      if (!response?.ok || response.data?.isAI === false) return undefined
      return parseSourceRecoveryTerm(response.data?.text ?? '', info.sourceText)
    },
    onSave: async ({ source, correctTarget }) => {
      if (state.articleTerms.some((term) => term.k === source && term.v === correctTarget)) {
        return { ok: false, error: contentText('ui_eef5c8f5', '该术语已存在') }
      }
      const currentSettings = state.settings
      if (!currentSettings) {
        return { ok: false, error: contentText('ui_a0edba22', '无法保存术语，请重试。') }
      }
      const patch = buildManualTermPersistPatch(source, correctTarget, targetLanguage)
      if (!patch) {
        return { ok: false, error: contentText('ui_a0edba22', '无法保存术语，请重试。') }
      }
      const beforeLibraries = readTermLibrariesForPersist(currentSettings)
      const beforeDefault = beforeLibraries.find(
        (library) => library.id === DEFAULT_TERM_LIBRARY_ID,
      )
      persistedBefore = {
        termLibraries: beforeLibraries,
        glossaries: (beforeDefault?.glossaries ?? []).map(({ k, v }) => ({ k, v })),
        enableMachineTranslateTerms: currentSettings.enableMachineTranslateTerms === true,
      }
      try {
        const response = (await chrome.runtime.sendMessage({
          type: 'config:set',
          payload: { patch },
        })) as {
          ok?: boolean
          data?: { value?: UserSettings }
          error?: { message?: string }
        }
        if (!response?.ok) {
          return {
            ok: false,
            error: response?.error?.message || contentText('ui_a0edba22', '无法保存术语，请重试。'),
          }
        }
        if (response.data?.value) state.settings = response.data.value
      } catch {
        return { ok: false, error: contentText('ui_a0edba22', '无法保存术语，请重试。') }
      }
      termsBefore = [...state.articleTerms]
      state.articleTerms = [
        ...state.articleTerms.filter((term) => term.k !== source),
        { k: source, v: correctTarget },
      ]
      appliedUndo = applyManualTermTranslation(info.paragraphId, info.selectedTarget, correctTarget)
      return { ok: true, canUndo: true }
    },
    onUndo: async () => {
      if (persistedBefore) {
        try {
          const response = (await chrome.runtime.sendMessage({
            type: 'config:set',
            payload: { patch: persistedBefore },
          })) as {
            ok?: boolean
            data?: { value?: UserSettings }
            error?: { message?: string }
          }
          if (!response?.ok) {
            return {
              ok: false,
              error:
                response?.error?.message || contentText('ui_a0edba22', '无法保存术语，请重试。'),
            }
          }
          if (response.data?.value) state.settings = response.data.value
          persistedBefore = null
        } catch {
          return { ok: false, error: contentText('ui_a0edba22', '无法保存术语，请重试。') }
        }
      }
      state.articleTerms = termsBefore
      if (
        appliedUndo?.applied &&
        appliedUndo.previousTranslation &&
        info.paragraphId !== undefined
      ) {
        const render = state.renders.get(info.paragraphId)
        if (render) {
          restoreParagraph(render)
          renderParagraph(render.paragraph, appliedUndo.previousTranslation)
        }
      }
      appliedUndo = null
      return { ok: true }
    },
    onDetails: () => {
      hideManualTermCard()
      try {
        const url = chrome.runtime.getURL('options.html')
        window.open(`${url}#terms`, '_blank')
      } catch {
        try {
          if (
            typeof chrome !== 'undefined' &&
            typeof chrome.runtime?.openOptionsPage === 'function'
          ) {
            void chrome.runtime.openOptionsPage()
          }
        } catch {
          // ignore
        }
      }
    },
  })
  return true
}

/** 划词翻译的依赖（注入给 `selection` 模块）。 */
const selectionDeps: SelectionDeps = {
  getSettings: () => {
    const settings = state.settings
    if (!settings) return null
    const general = settings.generalRule as unknown as Record<string, unknown>
    return {
      targetLanguage: settings.targetLanguage,
      sourceLanguage: effectiveSourceLanguage(settings),
      translationService: settings.translationService,
      interfaceLanguage: settings.interfaceLanguage,
      selectionTranslationService: settings.selectionTranslationService,
      enableSelectionTranslationGuideExperiment: settings.enableSelectionTranslationGuideExperiment,
      popupMode: settings.popupMode,
      simpleModeDisabledFeatures: settings.simpleModeDisabledFeatures,
      generalRule: {
        ...general,
        ignoreZhCNandZhTW: Boolean(settings.generalRule.ignoreZhCNandZhTW),
        selectionTranslation: settings.generalRule.selectionTranslation as unknown as SelectionRule,
        'selectionTranslation.add': general['selectionTranslation.add'] as
          Partial<SelectionRule> | undefined,
      },
    }
  },
  getPageLanguage: () => document.documentElement.lang || '',
  getTranslatedParagraphInfo: (range) => findTranslatedParagraphInfo(range),
  canOpenManualSelection: (range) => canOpenManualSelection(range),
  tryOpenManualSelection: (range) => tryOpenManualSelection(range),
  // ⚠️ 2026-12-06（F-300）：此前直接 `await chrome.runtime.sendMessage(...)`。
  //   该方法在 **service worker 被回收 / 扩展刚更新 / 通道关闭**时会**抛错**
  //   （"Could not establish connection" / "message channel closed"）——
  //   而 `runSelectionTranslation()` 无 try/catch ⇒ 用户**划词后什么都没发生**
  //   （连错误浮标都不出），只在该页面 DevTools 里留一条 unhandled rejection。
  //   与 `src/ui/options/index.ts:80` 的 `send()` 口径一致：**永不抛**，转成 `fail()`。
  send: async <T>(message: { type: string; payload?: Record<string, unknown> }) => {
    try {
      const response = (await chrome.runtime.sendMessage(message)) as
        { ok: true; data: T } | { ok: false; error: { code: string; message: string } }
      return response
    } catch (error: unknown) {
      if (isExtensionContextInvalidatedError(error) || !isExtensionContextAlive()) {
        handleExtensionContextInvalidated()
        return {
          ok: false as const,
          error: {
            code: 'context_invalidated',
            message: error instanceof Error ? error.message : String(error),
          },
        }
      }
      // 预期内的通道失败（SW 回收 / 页面切换）降级为 warn，避免污染扩展错误页。
      console.warn('[content] 消息发送失败', error)
      return {
        ok: false as const,
        error: {
          code: 'send_failed',
          message: error instanceof Error ? error.message : String(error),
        },
      }
    }
  },
  t: (key: string) => key,
  updateSelectionRule: async (patch, target) => {
    const current = state.settings
    if (!current) return false
    const general = current.generalRule as unknown as Record<string, unknown>
    const base = { ...((general.selectionTranslation as Record<string, unknown>) ?? {}) }
    const add = { ...((general['selectionTranslation.add'] as Record<string, unknown>) ?? {}) }
    // 原版 v1.36.5 设置页/popup 写 `generalRule["selectionTranslation.add"]`，
    // 本仓库早期实现写基础 `selectionTranslation`；划词弹窗菜单（自动朗读/禁用）
    // 必须两边同步：否则 popup/options 读 base 看不到变化，回退值又会被 `.add` 覆盖。
    // 单次 `config:set` 同时写两个对象，避免两次并发补丁互相丢失更新。
    void target
    const nextBase = { ...base, ...patch }
    const nextAdd = { ...add, ...patch }
    const response = await selectionDeps.send<{ value?: UserSettings }>({
      type: 'config:set',
      payload: {
        patch: {
          generalRule: {
            ...general,
            selectionTranslation: nextBase,
            'selectionTranslation.add': nextAdd,
          },
          // 划词弹窗切换服务时同步顶层字段，与设置页两个入口读同一份值。
          ...(typeof patch.service === 'string'
            ? { selectionTranslationService: patch.service }
            : {}),
        },
      },
    })
    if (!response.ok) return false
    if (response.data?.value) state.settings = response.data.value
    return true
  },
}

// 原版 `yp` 在页面 DOM 初始化时注册选区缓存，右键菜单即使划词功能关闭也要能用。
// 这里提前挂载以保证 `triggerSelectionTranslation('right_menu')` 在首屏即可拿到 deps。
if (isPrimaryContentInstance) {
  try {
    mountSelectionTranslation(selectionDeps)
  } catch (error) {
    console.warn('[content] 提前挂载划词翻译失败：', error)
  }
}

/**
 * 触摸快捷键的卸载句柄（原版 `qx` 数组，`content_main.js` 的 `qx.push(() => …)`）。
 *
 * 原版在 `cancel()` / 重新挂载时逐个调用；这里同样以数组保存，重挂前先拆干净，
 * 避免重复注册（`touchstart` 重复注册会让一次 4 指触摸触发两次翻译）。
 */
let touchShortcutBindings: TouchBinding[] = []

/** 触摸命令 → 翻译动作（原版 `_dt()` 的分支表，`content_main.js` @「var Ldt=()=>{tI()}」）。 */
function runTouchCommand(command: TouchCommand): void {
  switch (command) {
    case 'touchShortcutsToggleTranslatePage':
      // 原版：`ke("content",{method:"toggleTranslatePage",data:{trigger:"touch_shortcut"}})`
      // ⇒ 与 popup「翻译」按钮同一条路径。
      if (state.settings) {
        translatePageSafe({ area: effectiveTranslationArea(state.settings) })
      }
      return
    case 'touchShortcutsToggleTranslationMask':
      // 原版 `Pdt = () => { eI() }`：切换译文模糊（学习模式）。
      // ⚠️ 2026-12-11（F-351 复核）更正本注释此前的事实错误：
      // **模糊效果本身早已实现**（F-309，`src/styles/inject.css:148-172`：
      // `[imt-state='dual'] .immersive-translate-target-translation-theme-mask-inner
      // { filter: blur(5px) !important }`）—— 此前写「未实现模糊效果」是**错的**。
      // ⚠️ 2026-12-11（F-354）：这条**运行时切换命令现已实现**（见
      // `toggleTranslationMask()`）—— 原版 `Pdt` 与快捷键 `k-mask`
      // **调用的是同一个函数 `eI()`**，故两条入口共用同一实现。
      void toggleTranslationMask()
      return
    case 'touchShortcutsToggleTranslatePageOnlyTranslation': {
      // 原版 `Ldt = () => { tI() }`：在 dialect/仅译文之间切换。
      if (!state.settings) return
      const mode = effectiveTranslationMode(state.settings)
      switchMode(mode === 'translation' ? 'dual' : 'translation')
      return
    }
    case 'touchShortcutsToggleTranslateTouchElement':
      // 原版 `W3e(t,r,n)`：翻译被触摸的元素。§3.2 未实现「元素级触摸翻译」，
      // 这里退化为整页翻译（比静默无反应更接近用户预期）。
      if (state.settings) {
        translatePageSafe({ area: effectiveTranslationArea(state.settings) })
      }
      return
    case 'touchShortcutsInputTranslate':
      // 原版：仅当 `document.activeElement` 是输入框时才翻译其内容（§3.2 输入框翻译）。
      return
  }
}

/** 按当前 `generalRule` 重新绑定触摸快捷键（原版 `Bxe()`）。 */
function mountTouchShortcuts(): void {
  unmountTouchShortcuts()
  const rule = state.settings?.generalRule
  if (!rule) return
  touchShortcutBindings = bindTouchShortcuts(rule, runTouchCommand)
}

/** 拆除全部触摸监听（原版 `qx` 的逐个 `removeEventListener`）。 */
function unmountTouchShortcuts(): void {
  for (const binding of touchShortcutBindings) {
    try {
      binding.unbind()
    } catch (error) {
      console.warn('[content] 拆除触摸快捷键失败：', error)
    }
  }
  touchShortcutBindings = []
}

/**
 * 挂载**鼠标悬停翻译**与**划词翻译**（v0.0.82）。
 *
 * 原版证据：
 * - 悬停：`content_main/entry.js:37952-38112`（`Bx()` / `k8()`）；
 * - 划词：`content_main/entry.js:47227-47248`（`Vx()` / `qct()`）。
 *
 * ⚠️ 两者都**默认关闭**（悬停 `mouseHoverHoldKey = "Off"`、
 * 划词 `selectionTranslation.enable = false`）⇒ 默认不注册监听。
 */
function mountInteractiveTranslation(): void {
  if (!isPrimaryContentInstance) return
  try {
    mountTouchShortcuts()
  } catch (error) {
    console.warn('[content] 挂载触摸快捷键失败：', error)
  }
  try {
    mountMouseHover(mouseHoverDeps)
  } catch (error) {
    console.warn('[content] 挂载鼠标悬停翻译失败：', error)
  }
  try {
    mountSelectionTranslation(selectionDeps)
  } catch (error) {
    console.warn('[content] 挂载划词翻译失败：', error)
  }
}

// 右键菜单标题同步属于页面初始化注册（原版 `yp`），与划词开关无关。
if (isPrimaryContentInstance) {
  try {
    mountContextMenuSelectionSync()
  } catch (error) {
    console.warn('[content] 挂载右键菜单选区同步失败：', error)
  }
}

/** 初始化（仅首次注入的实例执行；按需注入的重复副本跳过）。 */
if (isPrimaryContentInstance)
  void (async () => {
    const settings = await loadSettings()
    const rule = settings?.generalRule

    // 「禁用的网站」⇒ **整页不翻**（原版 `R9e()`，`content_main/entry.js:112403`：
    // `if (!e.isBlockByUrl) { … initPage(); }` ⇒ 屏蔽页连 `initPage()` 都不跑）。
    // ⚠️ 这一道门在原版里位于 `initPage()` **之前**，所以也不能只挡「自动翻译」——
    // 手动翻译同样被 content_guard 拦下（原版 content_guard 的 `We()`）。
    if (settings && isBlockedByUrl(settings)) {
      console.log('[content] 网址在屏蔽列表里，整页不翻（原版 R9e / isBlockByUrl）')
      return
    }

    // ⚠️ **批 4 / 批 5（2026-11-16）**：原版的页面初始化有**三道时序门**，
    // 本项目此前一道都没有 ⇒ 补齐（逐条出处见 `page-init-gate.ts` 的文件头）。
    //
    // ① **domready 竞速**（原版 `init_page_daily`，`entry.js:113494-113498`）：
    //    `Promise.race([domready, timeout(domCheckTimeout || 100)])`。
    //    ⚠️ 竞速的结果被丢弃 ⇒ 它只是「**最多等到 domready**」的时序门。
    //    本项目内容脚本是 `document_start`（与原版一致）⇒ 这道门**真的会等**。
    await waitForDomReady(document, rule?.domCheckTimeout ?? 100)

    // ② **主框架文本门槛**（原版 `H9e()`，`entry.js:112683-112710`）：
    //    正文文本不足 `mainFrameMinTextCount` / `mainFrameMinWordCount`
    //    ⇒ **推迟开翻**（原版用重试执行器每 100 ms 试一次，
    //    超过 `config.domReadyDetectTimeout ?? 3000` 后**继续翻**）。
    //    iframe 里超时 ⇒ 原版抛错 ⇒ 该 frame **不翻**。
    if (rule) {
      const canTranslate = await waitForMainFrameText({
        thresholds: {
          mainFrameMinTextCount: rule.mainFrameMinTextCount,
          mainFrameMinWordCount: rule.mainFrameMinWordCount,
        },
        // 原版 `e.config.domReadyDetectTimeout`：**原版配置里没有这个字段**
        // （全仓只在读取点出现一次）⇒ 恒为 undefined ⇒ 走 `?? 3000`。
        timeout: 3000,
        // 原版 `(e.mainFrame || document.body)?.innerText || ""`
        readText: () => mainFrameText(document),
        // 原版 `Xe()`：iframe 内失败时**不继续翻**。
        isFrame: window.top !== window.self,
      })
      if (!canTranslate) {
        console.log('[content] iframe 正文文本不足，跳过翻译（原版 H9e 抛错）')
        return
      }
    }

    if (settings) {
      applyState(effectiveTranslationMode(settings), settings.translationPosition)
      // v0.0.82：挂载**鼠标悬停翻译**与**划词翻译**。
      // ⚠️ 两者默认关闭（悬停 `mouseHoverHoldKey="Off"`、划词 `enable=false`）
      // ⇒ 默认不注册任何监听（原版 `Bx()` / `Vx()` 的出厂行为）。
      mountInteractiveTranslation()
      // ③ **开翻前的初始等待**（原版 `initPage()`，`entry.js:110609-110610`）：
      //    `if (e.rule.urlChangeDelay) await dn(e.rule.urlChangeDelay)`。
      //    ⚠️ 出厂 50 ms ⇒ 只影响**开始翻译的时刻**，不改请求体。
      if (rule?.urlChangeDelay) await delay(rule.urlChangeDelay)
      // 原版 `qvt(e.rule.waitForSelectors, e.rule.waitForSelectorsTimeout)`
      // —— 紧跟在 `urlChangeDelay` 之后、`initialGlobalAttributes` 之前：
      // 等站点规则要求的选择器**全部出现**再继续（出厂 `[]` ⇒ 不等待）。
      // ⚠️ 超时也**继续翻译**（原版 resolve 一个 `Error('timeout')`，不是 reject）。
      if (rule?.waitForSelectors?.length) {
        const waited = await waitForSelectors(rule.waitForSelectors, rule.waitForSelectorsTimeout)
        if (waited instanceof Error) {
          console.warn('[content] 等待选择器超时，继续翻译：', rule.waitForSelectors.join(', '))
        }
      }
      // 原版 `Sce(document.body, e.rule.initialGlobalAttributes)`
      // （entry.js:110615，`initPage` 阶段）：对 `document.body` 做一次
      // **批量**属性写入（`querySelectorAll` + 逐属性 set）。
      // 出厂 `{}` ⇒ 空操作；站点规则可覆盖（v1.35.4 的 808 条里 2 条）。
      applyBatchGlobalAttributes(
        document.body,
        settings.generalRule.initialGlobalAttributes as GlobalAttributeTable | undefined,
      )
      // 首屏 DOM 快照预热（原版 v1.36.5 `j9e` / `enablePageTranslationWarmup`）：
      // 普通正文页（bodyRule 启用且未限定 bodySelector / articleSelector）且
      // 未关闭该开关时，在空闲时快照首屏候选段落，翻译启动时优先使用。
      const bodyRuleForWarmup = rule?.bodyRule as
        { enable?: boolean; bodySelector?: string; articleSelector?: string } | undefined
      if (
        settings.enablePageTranslationWarmup !== false &&
        bodyRuleForWarmup?.enable === true &&
        !bodyRuleForWarmup.bodySelector &&
        !bodyRuleForWarmup.articleSelector
      ) {
        window.addEventListener('pagehide', stopPageTranslationWarmup, { once: true })
        startPageTranslationWarmup({
          win: window,
          doc: document,
          isEnabled: () => state.settings?.enablePageTranslationWarmup !== false,
          canSnapshot: () => {
            const bodyRule = state.settings?.generalRule?.bodyRule as
              { enable?: boolean; bodySelector?: string; articleSelector?: string } | undefined
            return (
              !state.sessionActive &&
              bodyRule?.enable === true &&
              !bodyRule.bodySelector &&
              !bodyRule.articleSelector
            )
          },
        })
      }
    }
    if (settings) {
      // 「总是翻译 {语言} 页面」（原版顶层 `translationLanguagePattern.matches`）：
      // 原版 `mpt()`（`content_main/entry.js:111701-111724`）里
      // ```js
      // if (!r && t != "auto" && !Yr(t, e.targetLanguage, {ignoreZhCNandZhTW: e.rule.ignoreZhCNandZhTW})
      //     && Ahe(t, e.config.translationLanguagePattern)) r = true;
      // ```
      // ⇒ 页面语言命中 `matches` 且**不等于目标语言** ⇒ 自动翻译。
      // `Ahe()`（`entry.js:46930-46950`）里 `excludeMatches` 优先（命中则不自动翻译）。
      // 出厂两个数组都是空的 ⇒ 默认不生效（不改变任何行为）。
      const pattern = settings.translationLanguagePattern
      const pageLang = await resolvePageLevelLanguage(settings)
      const excluded = matchLanguagePattern(pageLang, pattern?.excludeMatches ?? [])
      const matched = !excluded && matchLanguagePattern(pageLang, pattern?.matches ?? [])
      const sameAsTarget = isSameTargetLang(pageLang, settings.targetLanguage, {
        ignoreZhCNandZhTW: settings.generalRule.ignoreZhCNandZhTW === true,
      })
      // 「总是翻译此网站」⇒ 页面加载即自动翻译。
      // 原版 `ppt()`（`content_main/entry.js:111725-111744`）末项
      // `e.isTranslateUrl` = `dh(url, translationUrlPattern)`
      // （`content_main/mK_2.js:18516-18531`）
      // ⇒ 命中 `matches` 且未命中 `excludeMatches`。
      // ⚠️ 2026-12-05（F-185）：原版「总是翻译」= **用户规则 ∪ 出厂默认站点**
      // （`defaultAlwaysTranslatedUrls`，7 条；`enableDefaultAlwaysTranslatedUrls`
      // 出厂 true）。此前本项目只查 `translationUrlPattern` ⇒ 那 7 个站点
      // （twitter.com / x.com / www.reddit.com / …）**不会自动翻译**。
      const alwaysPattern = {
        matches: [
          ...new Set([
            ...(settings.enableDefaultAlwaysTranslatedUrls !== false
              ? (settings.defaultAlwaysTranslatedUrls ?? [])
              : []),
            ...(settings.translationUrlPattern?.matches ?? []),
          ]),
        ],
        excludeMatches: settings.translationUrlPattern?.excludeMatches ?? [],
      }
      const alwaysTranslate = isAlwaysTranslateUrl(window.location.href, alwaysPattern)
      let autoTranslate = alwaysTranslate || (matched && !sameAsTarget)
      // 原版 `mpt()`（`content_main/entry.js:111721-111724`）末行：
      // `if (r && gt(e.url, e.config.translationUrlPattern.excludeMatches)) r = false;`
      // ⇒ 命中「从不翻译」的网址 ⇒ **关掉自动翻译**（只关自动，**不拦手动翻译**）。
      if (isNeverTranslateUrl(window.location.href, settings.translationUrlPattern)) {
        console.log('[content] 命中「从不翻译」的网址，关掉自动翻译（原版 mpt）')
        autoTranslate = false
      }
      // 原版 `content_main.js` 的 `initPage()`（v1.34.4 `content_main.js`
      // `e.rule.initTranslationServiceAsSoonAsPossible` 分支，同一逻辑在
      // v1.35.4 `original-1354/content_main.js` 仍存在）：
      // ```js
      // else if (e.rule.initTranslationServiceAsSoonAsPossible
      //          && e.translationService === "deepl"
      //          && (Gr(n, e.targetLanguage, {ignoreZhCNandZhTW: ...}) || n === "auto"))
      //   return;                       // 跳过后续初始化
      // ```
      // 语义：用 DeepL 且「站点语言 == 目标语言（或未检测出）」时，**不注入**本扩展的
      // 翻译层 —— 让 DeepL 官方页面自带的翻译生效（避免两套译文打架）。
      // ⚠️ 仅 `deepl` 一个服务 + 上述语言条件，条件很窄；出厂
      // `initTranslationServiceAsSoonAsPossible = true`（default_config.json）。
      const deeplSkipInit =
        rule?.initTranslationServiceAsSoonAsPossible === true &&
        settings.translationService === 'deepl' &&
        (state.pageSourceLanguage === 'auto' ||
          isSameTargetLang(state.pageSourceLanguage, settings.targetLanguage, {
            ignoreZhCNandZhTW: rule?.ignoreZhCNandZhTW === true,
          }))
      if (deeplSkipInit) {
        console.log('[content] DeepL 页面且语言条件命中 ⇒ 跳过本扩展初始化（原版规则）')
        return
      }
      if (autoTranslate) {
        // 原版自动翻译沿用页面上下文 `translationStartMode`（默认 dynamic；
        // 配置 `immediate` / `immediateTranslationPattern` 命中才整页立即翻译）。
        await translatePage({ area: effectiveTranslationArea(settings) })
      }
    }
  })().catch((error: unknown) => {
    // ⚠️ 2026-12-06（F-298）：此前是裸 `(async () => {…})()` —— content script
    //   的启动链一旦抛错（扫描失败、设置读取被拒绝、注入被 CSP 拦），
    //   **整页一个段落都不会翻译，且页面上没有任何提示**，用户只会觉得
    //   「这个扩展在这个网站不工作」。
    //
    //   同类缺陷已修 3 处（F-296 popup / F-297 options-modern / F-298 background）。
    //   content 是最关键的一个 —— 它的失败**直接等于功能不工作**。
    //
    //   与其它入口一致：详细原因只进控制台（页面是用户的，不该插我们的错误文本）。
    if (isExtensionContextInvalidatedError(error) || !isExtensionContextAlive()) {
      handleExtensionContextInvalidated()
      return
    }
    console.error('[content] 初始化失败', error)
  })

/**
 * 页面内录制的快捷键（`config.shortcuts`，对齐原版 `content_main/entry.js` 的
 * document keydown 监听）：
 * - 只匹配「在快捷键页录制过」的命令（`toggleTranslatePage` 由浏览器托管，
 *   走 `chrome.commands.onCommand`，不在此列）；
 * - 配置更新通过 `chrome.storage.onChanged` 实时同步（选项页保存后无需刷新页面）；
 * - 命中后统一交给 `runShortcutCommand()`（与 background 的 `shortcut:command`
 *   同一套语义：按页面状态决定翻译 / 切换范围 / 还原 / 切模式）。
 */
const RECORDED_SHORTCUT_COMMANDS: ReadonlySet<string> = new Set([
  'toggleMouseHoverTranslateDirectly',
  'toggleTranslateTheWholePage',
  'toggleTranslateTheMainPage',
  'toggleTranslationMask',
  'toggleTranslateToThePageEndImmediately',
  'toggleOnlyTransation',
])

/**
 * 快捷键是否应让位给可编辑控件（原版 `kjt`）：
 * `e.composedPath().some(n => n instanceof Element && n.closest("input, textarea,
 * select, [contenteditable=true]"))`。
 *
 * ⚠️ 必须看 `composedPath()` 而不是 `event.target`：输入框在 Shadow DOM 里时，
 * 事件冒泡到 document 后 target 被重定向为宿主元素（`<div>`），
 * 只看 target 会把「正在输入框里打字」误判成页面快捷键。
 */
function isEditableShortcutTarget(event: KeyboardEvent): boolean {
  const selector = 'input, textarea, select, [contenteditable=""], [contenteditable="true"]'
  const path = typeof event.composedPath === 'function' ? event.composedPath() : []
  if (path.length > 0) {
    return path.some((node) => node instanceof Element && node.closest(selector) !== null)
  }
  // 退化路径（无 composedPath 的合成/测试事件）：沿 target 父链查找。
  const target = event.target
  if (target instanceof Element) {
    if (target.closest(selector) !== null) return true
    if ((target as HTMLElement).isContentEditable) return true
    return false
  }
  return false
}

/**
 * 执行一条快捷键命令（原版 v1.36.5 `content_main.js` 的命令语义）：
 *
 * - `toggleTranslatePage`（`W$e`）：未翻译 ⇒ 翻译当前范围；已翻译 ⇒ 还原原文；
 * - `toggleTranslateTheWholePage`（`nXe`）：未翻译 ⇒ 整页翻译（body）；
 *   已翻译且当前范围不是 body ⇒ 切到 body 重译；否则 ⇒ 还原原文；
 * - `toggleTranslateTheMainPage`（`X$e`）：同上，目标范围 main；
 * - `toggleTranslateToThePageEndImmediately`（`rXe`）：未翻译 ⇒ 立即翻译到页尾；
 *   已翻译 ⇒ 还原原文；
 * - `toggleOnlyTransation`（`nF`）：切换双语 / 仅译文（未翻译时直接按新模式开翻）；
 * - `toggleTranslationMask`（`tF`）：未翻译 ⇒ 按蒙层主题开翻；已翻译 ⇒ 切换根主题；
 * - `toggleMouseHoverTranslateDirectly`：切换悬停直接翻译。
 */
/** 原版 `G$e`：`toggleTranslatePage` 的 100ms 防抖时间戳。 */
let lastToggleTranslatePageShortcutAt = 0

function runShortcutCommand(command: string): void {
  if (command === 'toggleMouseHoverTranslateDirectly') {
    // 原版 `zX` 的 `if (h && !b) return false`：页面上下文尚未就绪时忽略。
    if (!state.settings) return
    toggleDirectOnHover()
    return
  }
  if (command === 'toggleTranslationMask') {
    void toggleTranslationMask()
    return
  }
  if (command === 'toggleOnlyTransation') {
    // 原版 `nF`：只在**当前页上下文**翻转 `dual ↔ translation`，不写用户配置
    // （`dn(br(), { translationMode: n })` 只更新 `Ze().state`）。
    // 未翻译 ⇒ 按新模式直接开翻；已翻译 ⇒ 用缓存译文重渲染。
    const current = state.settings ? effectiveTranslationMode(state.settings) : 'dual'
    const next = current === 'dual' ? 'translation' : 'dual'
    state.pageTranslationMode = next
    if (!state.sessionActive) {
      translatePageSafe({})
    } else {
      scheduleModeSwitch(next)
    }
    return
  }
  const translated = state.sessionActive
  if (command === 'toggleTranslatePage') {
    // 原版 `W$e`：`if (Date.now() - G$e < 100) return; G$e = Date.now()`。
    const now = Date.now()
    if (now - lastToggleTranslatePageShortcutAt < 100) return
    lastToggleTranslatePageShortcutAt = now
    if (translated) cancelPageTranslation()
    else translatePageSafe({})
    return
  }
  if (command === 'toggleTranslateTheWholePage' || command === 'toggleTranslateTheMainPage') {
    const targetArea = command === 'toggleTranslateTheWholePage' ? 'body' : 'main'
    if (!translated || state.translationArea !== targetArea) {
      // 原版 `nXe` / `X$e`：把目标范围写进本页上下文（不落盘配置）。
      state.pageTranslationAreaOverride = targetArea
      translatePageSafe({ area: targetArea })
    } else {
      cancelPageTranslation()
    }
    return
  }
  if (command === 'toggleTranslateToThePageEndImmediately') {
    if (translated) {
      cancelPageTranslation()
    } else {
      // 原版 `rXe()` → `ise()`：`dn(br(), {translationStartMode:"immediate"})`
      // ⇒ 写入**本页上下文**（之后本页翻译都保持立即模式，不写用户配置）。
      state.pageTranslationStartMode = 'immediate'
      translatePageSafe({ toPageEnd: true })
    }
  }
}

/** 读取配置里的「指定翻译服务」快捷键项（原版 `KZ()` 口径：非空、按 serviceId 去重）。 */
function readServiceShortcutItems(): { serviceId: string; shortcut: string }[] {
  const raw = (state.settings as unknown as { translationServiceShortcutItems?: unknown } | null)
    ?.translationServiceShortcutItems
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const items: { serviceId: string; shortcut: string }[] = []
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue
    const record = entry as { serviceId?: unknown; shortcut?: unknown }
    if (typeof record.serviceId !== 'string' || !record.serviceId) continue
    const shortcut = typeof record.shortcut === 'string' ? record.shortcut : ''
    if (!shortcut || seen.has(record.serviceId)) continue
    seen.add(record.serviceId)
    items.push({ serviceId: record.serviceId, shortcut })
  }
  return items
}

/**
 * 执行「指定翻译服务」快捷键（原版 `$$e()`）：
 * - 未翻译或当前服务不是目标服务 ⇒ 把目标服务写进**本页上下文**并翻译；
 * - 已翻译且当前服务就是目标服务 ⇒ 还原原文并恢复配置默认服务。
 * 与快捷键语义一致：不写用户配置（刷新页面恢复）。
 */
function runServiceShortcut(serviceId: string): void {
  const settings = state.settings
  const currentService = settings ? effectiveTranslationService(settings) : 'bing'
  if (!state.sessionActive || currentService !== serviceId) {
    state.pageTranslationService = serviceId
    const configured = (
      settings as unknown as {
        translationServices?: Record<string, { name?: unknown }>
      } | null
    )?.translationServices?.[serviceId]?.name
    const serviceName = typeof configured === 'string' && configured ? configured : serviceId
    // 原版 `$$e()`：切服务翻译时 toast「正在使用 {service} 翻译当前页面」。
    showToast('generic', {
      message: contentTextWithArg('ui_aa595a04', '正在使用 $1 翻译当前页面', serviceName),
    })
    translatePageSafe({ service: serviceId })
  } else {
    cancelPageTranslation()
    state.pageTranslationService = null
  }
}

function applyShortcutsFromRawConfig(raw: unknown): void {
  if (!state.settings) return
  const record = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const shortcuts = record.shortcuts
  const next: Record<string, string> = {}
  if (shortcuts && typeof shortcuts === 'object' && !Array.isArray(shortcuts)) {
    for (const [commandId, value] of Object.entries(shortcuts)) {
      if (typeof value === 'string') next[commandId] = value
    }
  }
  state.settings.shortcuts = next
  const serviceItems = record.translationServiceShortcutItems
  const nextServiceItems: { serviceId: string; shortcut: string }[] = []
  if (Array.isArray(serviceItems)) {
    for (const entry of serviceItems) {
      if (!entry || typeof entry !== 'object') continue
      const item = entry as { serviceId?: unknown; shortcut?: unknown }
      if (typeof item.serviceId === 'string' && typeof item.shortcut === 'string') {
        nextServiceItems.push({ serviceId: item.serviceId, shortcut: item.shortcut })
      }
    }
  }
  state.settings.translationServiceShortcutItems = nextServiceItems
}

let recordedShortcutsCleanup: (() => void) | null = null
function setupRecordedShortcuts(): void {
  if (typeof document === 'undefined') return
  const win = window as unknown as { __imtRecordedShortcutsBound?: boolean }
  if (win.__imtRecordedShortcutsBound) return
  win.__imtRecordedShortcutsBound = true
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.isComposing || event.repeat) return
    if (!isExtensionContextAlive()) {
      handleExtensionContextInvalidated()
      return
    }
    if (!state.settings) return
    if (isEditableShortcutTarget(event)) return
    const overrides = state.settings.shortcuts ?? {}
    const result = shortcutFromKeyboardEvent(event, isMacPlatform())
    if (result.kind !== 'complete') return
    const pressedKey = shortcutCompareKey(result.value)
    if (!pressedKey) return
    let matched: string | undefined
    // 原版 `KKe()` 按 `config.shortcuts` 对象插入顺序建表（不是固定集合顺序）。
    for (const command of Object.keys(overrides)) {
      if (!RECORDED_SHORTCUT_COMMANDS.has(command)) continue
      const raw = overrides[command]
      if (!raw) continue
      // 原版 `YKe()`/`KKe()` 直接按 `config.shortcuts` 建 key→command 映射，
      // 不按 manifest 默认键跳过：用户在浏览器快捷键页清空命令后，录制值
      // 等于 manifest 默认键时只能靠这里响应（浏览器不会再派发 onCommand）。
      if (shortcutCompareKey(raw) === pressedKey) {
        matched = command
        break
      }
    }
    let matchedService: string | undefined
    if (!matched) {
      for (const item of readServiceShortcutItems()) {
        if (shortcutCompareKey(item.shortcut) === pressedKey) {
          matchedService = item.serviceId
          break
        }
      }
    }
    if (!matched && !matchedService) return
    // 原版 `Ajt()` 命中后只 `preventDefault()`，不阻断事件冒泡（不调用
    // `stopPropagation()`）⇒ 页面自己的 keydown 监听仍能收到事件。
    event.preventDefault()
    // 原版 `Ijt()`：6 条录制型命令 / 指定翻译服务发给 `{type:"content",
    // name:"main", topFrame:true, forwardToSubFrames:true}`，顶层帧执行后
    // `_De` 转发给所有子帧 ⇒ 效果是所有帧各执行一次。走 background 广播
    // （`shortcut:recorded`）与浏览器命令路径同口径；失败时与原版一致静默。
    try {
      const result = chrome.runtime.sendMessage({
        type: 'shortcut:recorded',
        payload: matchedService ? { serviceId: matchedService } : { command: matched },
      }) as Promise<unknown> | undefined
      if (result && typeof result.catch === 'function') {
        void result.catch((error: unknown) => {
          if (isExtensionContextInvalidatedError(error) || !isExtensionContextAlive()) {
            handleExtensionContextInvalidated()
          }
        })
      }
    } catch (error) {
      if (isExtensionContextInvalidatedError(error) || !isExtensionContextAlive()) {
        handleExtensionContextInvalidated()
      }
    }
  }
  document.addEventListener('keydown', onKeyDown, true)

  const onStorageChanged = (
    changes: Record<string, { newValue?: unknown }>,
    areaName: string,
  ): void => {
    if (areaName !== 'local') return
    const change = changes?.[STORAGE_KEYS.config]
    if (!change || !('newValue' in change)) return
    applyShortcutsFromRawConfig(change.newValue)
  }
  try {
    chrome.storage?.onChanged?.addListener(onStorageChanged)
  } catch {
    // 单测桩没有 storage.onChanged ⇒ 忽略
  }
  recordedShortcutsCleanup = () => {
    document.removeEventListener('keydown', onKeyDown, true)
    try {
      chrome.storage?.onChanged?.removeListener?.(onStorageChanged)
    } catch {
      // ignore
    }
    delete win.__imtRecordedShortcutsBound
    recordedShortcutsCleanup = null
  }
}

/**
 * 配置变更联动（原版 `MKe` @4332190）：
 * - 把 storage 里的最新配置同步到 `state.settings`（选项页保存后无需刷新）；
 * - 简洁模式的「划词 / 悬停」禁用状态变化时重挂对应监听（原版 `u("selection") && R5`、
 *   `u("hover") && E5`）；悬停触发键变化时也重挂（节流窗口/键盘监听需重建）。
 */
let interactiveConfigSyncCleanup: (() => void) | null = null
function setupInteractiveConfigSync(): void {
  const g = globalThis as Record<string, unknown>
  if (g.__imtInteractiveConfigSync) return
  g.__imtInteractiveConfigSync = true
  const onStorageChanged = (
    changes: Record<string, { oldValue?: unknown; newValue?: unknown }>,
    areaName: string,
  ): void => {
    if (areaName !== 'local') return
    const change = changes?.[STORAGE_KEYS.config]
    if (!change || !('newValue' in change)) return
    const prev = change.oldValue as UserSettings | undefined
    const next = change.newValue as UserSettings | undefined
    if (!next || typeof next !== 'object' || !next.generalRule) return
    const valid =
      typeof (next as { translationService?: unknown }).translationService === 'string' ||
      typeof (next as { targetLanguage?: unknown }).targetLanguage === 'string'
    if (state.settings && valid) {
      state.settings = next
    }
    if (!state.settings) return
    const disabledFor = (
      settings: UserSettings | undefined,
      feature: 'selection' | 'hover',
    ): boolean => {
      const mode = settings?.popupMode ?? 'full'
      if (mode !== 'simple') return false
      return (settings?.simpleModeDisabledFeatures ?? []).includes(feature)
    }
    if (disabledFor(prev, 'selection') !== disabledFor(next, 'selection')) {
      try {
        unmountSelectionTranslation()
        mountSelectionTranslation(selectionDeps)
      } catch (error) {
        console.warn('[content] 重挂划词翻译失败：', error)
      }
    }
    // 悬停监听在 mount 时快照了触发键/超时/长按延迟/设备门槛/简单模式开关；
    // 任一变化都必须重挂，否则页面会继续用旧参数。
    const hoverSignature = (settings: UserSettings | undefined): string =>
      JSON.stringify({
        hold: settings?.generalRule?.mouseHoverHoldKey ?? 'Off',
        timeout: settings?.mouseModifierKeyPressTimeout ?? null,
        delay:
          (settings?.generalRule as unknown as Record<string, unknown> | undefined)
            ?.mousePressHoldTranslateDelay ?? null,
        confirm:
          (settings?.generalRule as unknown as Record<string, unknown> | undefined)
            ?.confirmSupportMouse ?? null,
        popupMode: settings?.popupMode ?? 'full',
        simple: settings?.simpleModeDisabledFeatures ?? [],
      })
    if (
      hoverSignature(prev) !== hoverSignature(next) ||
      disabledFor(prev, 'hover') !== disabledFor(next, 'hover')
    ) {
      try {
        unmountMouseHover()
        mountMouseHover(mouseHoverDeps)
      } catch (error) {
        console.warn('[content] 重挂鼠标悬停翻译失败：', error)
      }
    }
    invalidateSelectionCaches()
  }
  try {
    chrome.storage?.onChanged?.addListener(onStorageChanged)
  } catch {
    // 单测桩没有 storage.onChanged ⇒ 忽略
  }
  interactiveConfigSyncCleanup = () => {
    try {
      chrome.storage?.onChanged?.removeListener?.(onStorageChanged)
    } catch {
      // ignore
    }
    delete g.__imtInteractiveConfigSync
    interactiveConfigSyncCleanup = null
  }
}

setupRecordedShortcuts()
setupInteractiveConfigSync()
