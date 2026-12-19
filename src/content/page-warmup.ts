/**
 * 首屏 DOM 快照预热（原版 v1.36.5 顶层 `enablePageTranslationWarmup`）。
 *
 * 原版证据：`content_main.js` @2568377（`j9e` / `z9e`）、@2568306（`U9e`）、
 * @2569011（`H9e` / `PA` / `BJ`）、@4940417（调用点），以及
 * @2701733（翻译启动时 `H9e(t)` 取快照作为首批视口根，取不到才走 live `BJ`）。
 *
 * 行为：
 * - 页面空闲时（`visibilityState === "visible"`，页面处于「原文 / 未翻译」态，
 *   `enablePageTranslationWarmup !== false`），延迟 75ms 后 `requestIdleCallback`
 *   对 `document.body` 执行首屏候选段落扫描 `BJ(body, ()=>true)`：
 *   二分定位视口起点、最多 32 个根 / 256 次布局测量、只收视口内的
 *   「叶段落元素」（命中段落选择器且无块级子元素：`oMt` / `aMt`）；
 * - 滚轮 / 缩放 / 可见性变化 / DOMContentLoaded 时使快照失效并重新排期；
 * - 翻译启动时 `consume(body)`：仅当 root / URL / 窗口位置
 *   `[scrollX, scrollY, innerWidth, innerHeight]` 均未变时返回快照根，否则
 *   返回 null（退回实时视口收集）。
 *
 * 本模块不依赖 zod；窗口 / 定时器 / idle 回调均可注入，便于单测。
 */

export const PARAGRAPH_ROOT_SELECTOR =
  'p, li, dt, dd, h1, h2, h3, h4, h5, h6, figcaption, blockquote'
export const BLOCK_DESCENDANT_SELECTOR =
  'address, article, aside, blockquote, div, dl, figure, ol, p, pre, section, table, ul'

export const WARMUP_DELAY_MS = 75
export const WARMUP_IDLE_TIMEOUT_MS = 500
const WARMUP_MAX_ROOTS = 32
const WARMUP_MAX_MEASUREMENTS = 256
const WARMUP_BINARY_THRESHOLD = 24
const WARMUP_BINARY_LOOKAHEAD = 8

export type WindowPosition = [number, number, number, number]

export interface PageWarmupSnapshot {
  root: Element
  url: string
  position: WindowPosition
  roots: HTMLElement[]
}

export interface WarmupWindowLike {
  scrollX: number
  scrollY: number
  innerWidth: number
  innerHeight: number
  location: { href: string }
  getComputedStyle?: unknown
  addEventListener?(
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: unknown,
  ): void
  removeEventListener?(
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: unknown,
  ): void
}

export interface WarmupDocumentLike {
  visibilityState: DocumentVisibilityState
  readyState: DocumentReadyState
  body: Element | null
  addEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: unknown,
  ): void
  removeEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: unknown,
  ): void
}

/** 原版 `U9e`。 */
export function getWindowPosition(
  win: Pick<WarmupWindowLike, 'scrollX' | 'scrollY' | 'innerWidth' | 'innerHeight'>,
): WindowPosition {
  return [win.scrollX, win.scrollY, win.innerWidth, win.innerHeight]
}

/** 原版 `PA`：元素是否在视口内且具备可见尺寸。 */
export function isVisibleInViewport(
  element: Element,
  win: Pick<WarmupWindowLike, 'innerWidth' | 'innerHeight'>,
): boolean {
  if (typeof element.getBoundingClientRect !== 'function') return false
  const rect = element.getBoundingClientRect()
  return (
    rect.width > 0 &&
    rect.height > 0 &&
    rect.right > 0 &&
    rect.left < win.innerWidth &&
    rect.bottom > 0 &&
    rect.top < win.innerHeight
  )
}

interface CachedRect {
  width: number
  height: number
  top: number
  bottom: number
  left: number
  right: number
}

/**
 * 原版 `BJ(e, t)`：在首屏范围内收集叶段落元素。
 *
 * - 布局测量缓存 `Map<Element, DOMRect|null>` 最多 256 次；
 * - 子节点 > 24 时二分查找第一个底边 > 0 的起点（最多向后探 8 个）；
 * - 遍历子节点：命中段落选择器且没有块级子元素 ⇒ 走过滤 `filter(el)`；
 *   否则递归其首个子元素；
 * - 最多收集 32 个根；遇到 `top >= innerHeight` 且子节点 > 24 时提前结束。
 */
export function collectViewportRoots(
  root: Element,
  options: {
    win: WarmupWindowLike
    filter?: (element: HTMLElement) => boolean
    isElement?: (node: unknown) => node is HTMLElement
  },
): HTMLElement[] {
  const { win } = options
  const filter = options.filter ?? (() => true)
  const isHtmlElement =
    options.isElement ??
    ((node: unknown): node is HTMLElement =>
      typeof HTMLElement !== 'undefined' && node instanceof HTMLElement)
  if (!Number.isFinite(win.innerWidth) || !Number.isFinite(win.innerHeight)) return []
  const out: HTMLElement[] = []
  const cache = new Map<Element, CachedRect | null>()
  const measure = (element: Element): CachedRect | null => {
    const hit = cache.get(element)
    if (hit !== undefined) return hit
    if (cache.size >= WARMUP_MAX_MEASUREMENTS) return null
    const rect = element.getBoundingClientRect()
    const value = rect.width > 0 && rect.height > 0 ? rect : null
    cache.set(element, value)
    return value
  }
  const findStart = (children: HTMLCollection): number | undefined => {
    let low = 0
    let high = children.length
    while (high - low > WARMUP_BINARY_THRESHOLD && cache.size < WARMUP_MAX_MEASUREMENTS) {
      const mid = (low + high) >>> 1
      let index = mid
      let rect = measure(children[index])
      while (!rect && index + 1 < high && index - mid < WARMUP_BINARY_LOOKAHEAD) {
        index += 1
        rect = measure(children[index])
      }
      if (!rect) return undefined
      if (rect.bottom <= 0) low = index + 1
      else high = index
    }
    return low
  }
  const visit = (parent: Element): void => {
    const children = parent.children
    const start = findStart(children)
    if (start === undefined) return
    for (
      let index = start;
      index < children.length &&
      out.length < WARMUP_MAX_ROOTS &&
      cache.size < WARMUP_MAX_MEASUREMENTS;
      index += 1
    ) {
      const child = children[index]
      if (!isHtmlElement(child)) continue
      const rect = measure(child)
      if (!rect) continue
      if (rect.top >= win.innerHeight && children.length > WARMUP_BINARY_THRESHOLD) break
      if (
        rect.bottom <= 0 ||
        rect.top >= win.innerHeight ||
        rect.right <= 0 ||
        rect.left >= win.innerWidth
      ) {
        continue
      }
      const hasBlockChild = Array.from(child.children).some((grandchild) =>
        grandchild.matches(BLOCK_DESCENDANT_SELECTOR),
      )
      if (child.matches(PARAGRAPH_ROOT_SELECTOR) && !hasBlockChild) {
        if (filter(child)) out.push(child)
      } else if (child.firstElementChild) {
        visit(child)
      }
    }
  }
  visit(root)
  return out
}

export interface PageWarmupOptions {
  win: WarmupWindowLike
  doc: WarmupDocumentLike
  /** 预热功能是否启用（`enablePageTranslationWarmup !== false` 且站点规则适用）。 */
  isEnabled: () => boolean
  /** 当前页面是否满足快照条件（原文态、未开始翻译、bodyRule 适用等）。 */
  canSnapshot: () => boolean
  requestIdle?: (callback: () => void, options?: { timeout?: number }) => number
  cancelIdle?: (id: number) => void
  setTimer?: (callback: () => void, ms: number) => number
  clearTimer?: (id: number) => void
}

export interface PageWarmupHandle {
  /** 启动监听并安排首次快照（重复调用幂等）。 */
  start(): void
  /** 停止监听并清理定时器 / idle 回调（页面卸载或测试清理）。 */
  stop(): void
  /** 取走快照（对应原版 `H9e`）：root / URL / 窗口位置任一变化都视为失效。 */
  consume(body: Element | null): Element[] | null
  /** 仅查看当前快照（测试 / 调试用）。 */
  peek(): PageWarmupSnapshot | null
}

/** 创建页面预热调度器（对应原版 `j9e` / `H9e` 的全局单例；调用方保证单例）。 */
export function createPageTranslationWarmup(options: PageWarmupOptions): PageWarmupHandle {
  const { win, doc } = options
  const requestIdle =
    options.requestIdle ??
    (typeof globalThis.requestIdleCallback === 'function'
      ? (callback: () => void, opts?: { timeout?: number }) =>
          globalThis.requestIdleCallback(callback, opts)
      : undefined)
  const cancelIdle =
    options.cancelIdle ??
    (typeof globalThis.cancelIdleCallback === 'function'
      ? (id: number) => globalThis.cancelIdleCallback(id)
      : undefined)
  const setTimer =
    options.setTimer ??
    ((callback: () => void, ms: number) => setTimeout(callback, ms) as unknown as number)
  const clearTimer =
    options.clearTimer ??
    ((id: number) => clearTimeout(id as unknown as ReturnType<typeof setTimeout>))
  let timer: number | undefined
  let idleId: number | undefined
  let snapshot: PageWarmupSnapshot | null = null
  let started = false
  let stopped = false

  const invalidate = (): void => {
    snapshot = null
    if (timer !== undefined) {
      clearTimer(timer)
      timer = undefined
    }
    if (idleId !== undefined && cancelIdle) {
      cancelIdle(idleId)
      idleId = undefined
    }
  }

  const schedule = (): void => {
    if (stopped || !requestIdle) return
    invalidate()
    if (doc.visibilityState !== 'visible' || !options.isEnabled()) return
    timer = setTimer(() => {
      timer = undefined
      idleId = requestIdle(
        () => {
          idleId = undefined
          const body = doc.body
          if (!body || !options.isEnabled() || !options.canSnapshot()) return
          if (doc.visibilityState !== 'visible') return
          snapshot = {
            root: body,
            url: win.location.href,
            position: getWindowPosition(win),
            roots: collectViewportRoots(body, { win }),
          }
        },
        { timeout: WARMUP_IDLE_TIMEOUT_MS },
      )
    }, WARMUP_DELAY_MS)
  }

  const onVisibility = (): void => schedule()
  const onScroll = (): void => schedule()
  const onResize = (): void => schedule()
  const onDomReady = (): void => schedule()

  return {
    start(): void {
      if (started || stopped) return
      started = true
      win.addEventListener?.('scroll', onScroll, { passive: true })
      win.addEventListener?.('resize', onResize)
      doc.addEventListener('visibilitychange', onVisibility)
      if (doc.readyState === 'loading') {
        doc.addEventListener('DOMContentLoaded', onDomReady, { once: true })
      } else {
        schedule()
      }
    },
    stop(): void {
      if (stopped) return
      stopped = true
      invalidate()
      win.removeEventListener?.('scroll', onScroll, { passive: true })
      win.removeEventListener?.('resize', onResize)
      doc.removeEventListener('visibilitychange', onVisibility)
      doc.removeEventListener('DOMContentLoaded', onDomReady)
    },
    consume(body: Element | null): Element[] | null {
      const current = snapshot
      snapshot = null
      if (!current || !body || current.root !== body) return null
      if (current.url !== win.location.href) return null
      const position = getWindowPosition(win)
      if (current.position.some((value, index) => value !== position[index])) return null
      return current.roots
    },
    peek(): PageWarmupSnapshot | null {
      return snapshot
    },
  }
}

/**
 * 共享单例（内容脚本页面内一份）：`start` / `stop` / `consume` 由
 * `src/content/index.ts` 在初始化与翻译启动时调用。
 */
let sharedWarmup: PageWarmupHandle | null = null

export function startPageTranslationWarmup(options: PageWarmupOptions): PageWarmupHandle {
  sharedWarmup?.stop()
  sharedWarmup = createPageTranslationWarmup(options)
  sharedWarmup.start()
  return sharedWarmup
}

export function stopPageTranslationWarmup(): void {
  sharedWarmup?.stop()
  sharedWarmup = null
}

export function consumePageTranslationWarmup(body: Element | null): Element[] | null {
  return sharedWarmup?.consume(body) ?? null
}
