/**
 * 「扫描时被判隐藏」的元素：**变可见后重新处理**（原版 v1.34.4 逐字复刻）。
 *
 * 证据（`~/translator-agent-original-plugin/content_main.js`，字符偏移）：
 *
 * - 扫描时命中隐藏 ⇒ 登记进 `ignoredElements` 并挂两个观察器
 *   （`onIgnoreElement`，@2312480）：
 *   ```js
 *   onIgnoreElement: o => {
 *     $n.mark(o, e.id, i.skipEditableCheck),
 *     e.ignoredElements?.add(o),
 *     e.ignoreResizeObserver?.observe(o),   // ← GQe：ResizeObserver
 *     e.observeIgnoredElement?.(o),          // ← qQe：style/class 属性观察
 *   }
 *   ```
 *
 * - `GQe()` @2371281 —— **ResizeObserver**：元素尺寸变化 ⇒ 重新检查。
 *   ```js
 *   function GQe(e) {
 *     return new ResizeObserver((t, n) => {
 *       if (!Qr()) for (let r of t) {
 *         if (r.target.nodeType !== Node.ELEMENT_NODE) return;
 *         bge(e, r.target, n);
 *       }
 *     });
 *   }
 *   ```
 *
 * - `qQe()` @2371425 —— **属性观察**（`style` / `class`），观察元素 + 最多 2 层祖先：
 *   ```js
 *   function qQe(e, t) {
 *     let n = e.ignoredElementAttributeObservers;
 *     if (!n || n.has(t)) return;
 *     let r = WQe(t).map(i => {           // WQe @2371966 = [元素, 父, 祖父]
 *       let o = new MutationObserver(() => {
 *         if (!Qr()) {
 *           if (!t.isConnected) { wO(e, t); return }
 *           bge(e, t);
 *         }
 *       });
 *       o.observe(i, { attributes: !0, attributeFilter: ["style", "class"] });
 *       return o;
 *     });
 *     n.set(t, r);
 *   }
 *   ```
 *
 * - `bge()` @2372000 —— **重新检查**：仍隐藏 ⇒ 继续忽略；**不再隐藏 ⇒ 重新处理**：
 *   ```js
 *   function bge(e, t, n = e.ignoreResizeObserver) {
 *     if (!e.ignoredElements?.has(t)) return !1;
 *     if (!$n.isMarked(t, e.id)) { e.ignoredElements.delete(t); n?.unobserve(t); wO(e, t); return !0 }
 *     EO(t);
 *     let r = globalThis.getComputedStyle(t);
 *     return CN(r) || (                   // ← CN = display:none || opacity:0
 *       e.ignoredElements.delete(t),
 *       n?.unobserve(t),
 *       wO(e, t),
 *       $n.clearMark(t, !0),
 *       jp(t, e)                          // ← ★ 重新走一遍该元素的段落
 *     ), !0;
 *   }
 *   ```
 *
 * **为什么必须有它**：滚动渐显（scroll-reveal）这类页面把区块初始设成
 * `opacity: 0`，滚动进视口才加 `.in` 类。扫描期这些区块被判「隐藏」⇒
 * 整棵子树被跳过 ⇒ **之后永远不会被翻译**（本项目 v0.0.44 之前的真实缺陷：
 * 用户 workbuddy 页面「滚到新视口后不翻译 / 无圈圈」）。
 * 原版靠「隐藏元素变可见后重新处理」补上；本项目按同一机制复刻。
 */

/** 观察器接口（便于单测注入假实现）。 */
export interface IgnoredElementObserverLike {
  observe(target: Element): void
  unobserve(target: Element): void
  disconnect(): void
}

/** IntersectionObserver 需要的最小接口。 */
export interface IntersectionObserverLike {
  observe(target: Element): void
  unobserve(target: Element): void
  disconnect(): void
}

/** MutationObserver 需要的最小接口。 */
export interface MutationObserverLike {
  observe(target: Node, options: { attributes: boolean; attributeFilter?: string[] }): void
  disconnect(): void
}

export interface IgnoredElementWatcherOptions {
  /**
   * 元素是否**仍**隐藏（原版 `CN(computedStyle)`：
   * `display === "none" || opacity === "0"`）。
   */
  isStillHidden: (element: Element) => boolean
  /**
   * 元素的 **class / style 发生变化后**是否算「已显现」。
   *
   * ⚠️ **这里不能用 `opacity === "0"` 判定**（2026-11-21 实测）：
   * 滚动渐显页面在**加 `.in` 类的那一刻**，计算样式仍是 `opacity: "0"`
   * （CSS 过渡下一帧才开始）⇒ 按严格判据会永远判成「仍隐藏」⇒ 永远译不到。
   *
   * ⇒ 变更后的判据只看「**有没有布局**」：`display !== "none"` 且
   * `getBoundingClientRect()` 非 0×0 ⇒ 视为已显现。
   *
   * ⚠️ 这**不会**造成多译：只有**页面自己改过 class/style** 的元素才会
   * 走到这里。维基的 `.vector-dropdown-content`（`opacity: 0` 的下拉菜单）
   * 页面从不改它 ⇒ 永远不会被重新处理（原版也不译它们）。
   */
  isRevealedAfterChange?: (element: Element) => boolean
  /**
   * 元素**不再隐藏** ⇒ 重新处理（重新扫描该元素并翻译其段落）。
   *
   * 原版 `jp(t, e)`。
   */
  onRevealed: (element: Element) => void
  /** 创建 MutationObserver（默认用全局）。 */
  createMutationObserver?: (callback: (records: readonly unknown[]) => void) => MutationObserverLike
  /** 创建 ResizeObserver（默认用全局）。 */
  createResizeObserver?: (
    callback: (entries: readonly { target: Element }[]) => void,
  ) => IgnoredElementObserverLike
  /**
   * 创建 IntersectionObserver（默认用全局）。
   *
   * ⚠️ **这是能不能真正生效的关键**（2026-11-21 实测）：
   * 滚动渐显页面（`.reveal { opacity: 0 }` → 进视口加 `.in`）在**加类名
   * 那一刻**计算样式仍是 `opacity: "0"`（CSS 过渡还没开始）⇒ 属性观察器
   * （微任务时机）看到的是「仍隐藏」⇒ 放弃。
   * 而 IntersectionObserver 的回调在**帧末**才跑（此时过渡已开始、
   * 透明度已是 0.01…）⇒ 判定为「不再隐藏」⇒ 重新处理。
   *
   * 这正是原版 `containerVisibleObserver`（`QQe()` @2372066，
   * `rootMargin: yge(config)`）的时机口径。
   */
  createIntersectionObserver?: (
    callback: (entries: readonly { target: Element; isIntersecting: boolean }[]) => void,
  ) => IntersectionObserverLike
  /** 元素是否仍连接在文档里（默认 `isConnected`）。 */
  isConnected?: (element: Element) => boolean
  /**
   * 安排一次**延后**的重新检查（默认 `requestAnimationFrame`）。
   *
   * ⚠️ **这是能不能真正生效的关键**（2026-11-21 实测）：
   * 滚动渐显页面（`.reveal { opacity: 0 }` → 进视口加 `.in`）在**加类名
   * 那一刻**计算样式仍是 `opacity: "0"`（CSS 过渡下一帧才开始）⇒
   * 属性观察器（微任务时机）看到的是「仍隐藏」⇒ 直接放弃就永远译不到。
   * ⇒ 仍隐藏时**排一次下一帧的复查**（此时过渡已开始、透明度已是 0.01…）。
   *
   * 原版靠 `ResizeObserver` / 视口观察器的**帧末**时机达到同样效果。
   */
  scheduleRecheck?: (callback: () => void) => void
  /** 延后复查的最大次数（默认 5；够覆盖一次 CSS 过渡的起步）。 */
  maxRechecks?: number
}

export interface IgnoredElementWatcher {
  /** 登记一个「扫描时隐藏」的元素。 */
  observe(element: Element): void
  /** 全部注销（会话结束 / 取消）。 */
  dispose(): void
  /** 当前仍在观察的元素数（诊断用）。 */
  readonly size: number
}

/**
 * 原版 `WQe()` @2371966：元素 + 最多 2 层祖先
 * （`class` 变化常常发生在**父容器**上，例如给 `<section>` 整体加 `.in`）。
 */
export function watchedAncestors(element: Element, maxDepth = 2): Element[] {
  const chain: Element[] = [element]
  let node: Element | null = element.parentElement
  for (let depth = 0; node && depth < maxDepth; depth += 1) {
    chain.push(node)
    node = node.parentElement
  }
  return chain
}

/**
 * 构造「隐藏元素变可见后重新处理」的观察器（原版 `GQe` + `qQe` + `bge`）。
 */
export function createIgnoredElementWatcher(
  options: IgnoredElementWatcherOptions,
): IgnoredElementWatcher {
  const isConnected = options.isConnected ?? ((element: Element) => element.isConnected)
  /** 仍在观察的隐藏元素（原版 `ignoredElements`）。 */
  const ignored = new Set<Element>()
  /** 每个元素的属性观察器（原版 `ignoredElementAttributeObservers`）。 */
  const attributeObservers = new Map<Element, MutationObserverLike[]>()

  const resizeObserver: IgnoredElementObserverLike | null =
    options.createResizeObserver?.((entries) => {
      for (const entry of entries) {
        if (entry.target.nodeType !== 1) return
        check(entry.target)
      }
    }) ??
    (typeof globalThis.ResizeObserver === 'function'
      ? new globalThis.ResizeObserver((entries: ResizeObserverEntry[]) => {
          for (const entry of entries) {
            if (entry.target.nodeType !== 1) return
            check(entry.target)
          }
        })
      : null)

  /**
   * 原版 `containerVisibleObserver`（`QQe()` @2372066）的等价物：
   * 元素进入视口 ⇒ 重新检查。
   */
  const intersectionObserver: IntersectionObserverLike | null =
    options.createIntersectionObserver?.((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        check(entry.target)
      }
    }) ??
    (typeof globalThis.IntersectionObserver === 'function'
      ? new globalThis.IntersectionObserver((entries: IntersectionObserverEntry[]) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue
            check(entry.target)
          }
        })
      : null)

  /** 原版 `bge()`：重新检查一个元素。 */
  function check(element: Element): void {
    if (!ignored.has(element)) return
    if (!isConnected(element)) {
      forget(element)
      return
    }
    if (options.isStillHidden(element)) {
      // 仍隐藏 ⇒ 排一次**下一帧**的复查（CSS 过渡下一帧才开始）。
      scheduleRecheck(element)
      return
    }
    // 不再隐藏 ⇒ 注销并**重新处理**（原版 `jp(t, e)`）。
    forget(element)
    options.onRevealed(element)
  }

  /** 每个元素的延后复查次数。 */
  const recheckCounts = new Map<Element, number>()

  /** 安排下一帧复查。 */
  function scheduleRecheck(element: Element): void {
    if (!ignored.has(element)) return
    const count = recheckCounts.get(element) ?? 0
    const max = options.maxRechecks ?? 5
    if (count >= max) return
    recheckCounts.set(element, count + 1)
    const schedule =
      options.scheduleRecheck ??
      ((callback: () => void) => {
        if (typeof globalThis.requestAnimationFrame === 'function') {
          globalThis.requestAnimationFrame(() => callback())
        } else {
          setTimeout(callback, 50)
        }
      })
    schedule(() => check(element))
  }

  /** 原版 `wO()` + `ignoredElements.delete()` + `unobserve()`。 */
  function forget(element: Element): void {
    ignored.delete(element)
    recheckCounts.delete(element)
    resizeObserver?.unobserve(element)
    intersectionObserver?.unobserve(element)
    const observers = attributeObservers.get(element)
    if (observers) {
      for (const observer of observers) observer.disconnect()
      attributeObservers.delete(element)
    }
  }

  return {
    observe(element: Element): void {
      if (ignored.has(element)) return
      ignored.add(element)
      resizeObserver?.observe(element)
      intersectionObserver?.observe(element)
      const observers: MutationObserverLike[] = []
      const create =
        options.createMutationObserver ??
        ((callback: (records: readonly unknown[]) => void) =>
          new globalThis.MutationObserver(callback as MutationCallback))
      for (const target of watchedAncestors(element)) {
        const observer = create(() => {
          // 页面改了 class/style ⇒ 用**宽松**判据重新检查（见选项注释）。
          if (!ignored.has(element)) return
          if (!isConnected(element)) {
            forget(element)
            return
          }
          const isRevealed = options.isRevealedAfterChange
            ? options.isRevealedAfterChange(element)
            : !options.isStillHidden(element)
          if (isRevealed) {
            forget(element)
            options.onRevealed(element)
            return
          }
          check(element)
        })
        observer.observe(target, { attributes: true, attributeFilter: ['style', 'class'] })
        observers.push(observer)
      }
      attributeObservers.set(element, observers)
    },
    dispose(): void {
      for (const element of [...ignored]) forget(element)
      resizeObserver?.disconnect()
      intersectionObserver?.disconnect()
    },
    get size(): number {
      return ignored.size
    },
  }
}
