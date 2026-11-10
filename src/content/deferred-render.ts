/**
 * 译文的「延迟显示」—— 原版 `W9()` @2311229 及其配套 `IWe/DWe/x9/gO/LWe/qde/Fc/Wde`。
 *
 * ## 原版机制（v1.34.4 `content_main.js`）
 *
 * 顶层常量 @2305509：
 * ```js
 * s1="data-imt-deferred-display", Bs=null, $N=null,
 * Bc=new Map, n2=new WeakMap, l1=new WeakMap
 * ```
 *
 * | 函数 | 偏移 | 行为 |
 * |---|---|---|
 * | `x9(e)` | @2223979 | `display:contents` 时向上找第一个 display 非 `contents`/`none` 且 `getClientRects().length>0` 的祖先 |
 * | `DWe(p)` | @2310044 | `commonAncestorContainer`（连接中的 HTMLElement）优先，否则遍历 `rootNodes` → `x9()` |
 * | `IWe(margin)` | @2309815 | 懒建**单例** IntersectionObserver；margin 变了先 disconnect + `qde()` + `Bc.clear()`；回调 `isIntersecting && LWe(target)` |
 * | `W9(e,p,n)` | @2311229 | `r5()` 为真且 `n.isConnected` ⇒ 存原 `style.display` 到 `s1` 属性、`n.style.display="none"`，登记进 `Bc`，`observe(root)` |
 * | `gO(n)` | @2310200 | 读回 `s1`：空串 ⇒ `style.removeProperty("display")`，否则写回原值；删属性 |
 * | `LWe(root)` | @2310456 | 恢复该 root 下全部节点 → `Bc.delete` → `unobserve` → `wWe(ids)`（提升渲染优先级） |
 * | `qde()` | @2310666 | 恢复全部（不清 Map） |
 * | `Fc(n)` | @2310746 | 移除节点时注销；`os()` 删节点前逐个调用 |
 * | `Wde()` | @2311164 | 会话还原/取消时 disconnect + `qde()` + `Bc.clear()`（`Uc()` @2369166 调用） |
 *
 * 调用点：`W9` 出现在译文 wrapper 插入后（@2322570 / @2322965 / @2330593）
 * 与 loading 插入后（@2342002 `a && W9(t,k,L)`）。
 *
 * ⇒ **原版不是「视口外不翻译」，而是「译文先隐藏，进 35% 视口才显示」**。
 * 本项目此前完全没有这一层，视口外译文一律可见 ⇒ 可见块集合比原版多。
 *
 * ## 与 `paragraphVisibleObserver` 的区别
 *
 * `YQe()` @2372538 管的是**段落入队**（`t2()`），rootMargin 由 `yge()` 用
 * `visibleObserverScreens * innerHeight` 算；`W9()` 管的是**译文显示**，
 * rootMargin 是 `deferredRenderRootMargin`（出厂 `"0% 0px 35% 0px"`）。
 * 两层各自独立，本项目分别落在 `viewport-margin.ts` 与本模块。
 *
 * `LWe()` 末尾的 `wWe(ids)` 用于把 render commit 队列里的条目提升到
 * `user-visible` 优先级；本项目没有该提交队列，故不复刻（登记于 CODE-PARITY）。
 */

import {
  deferredRenderRootMargin,
  isDeferredRenderEnabled,
  type ViewportConfig,
} from './viewport-margin.ts'

/** 原版 `s1`。 */
export const DEFERRED_DISPLAY_ATTR = 'data-imt-deferred-display'

/** `DWe()` 需要的段落字段（原版 `paragraph` 对象的子集）。 */
export interface DeferredParagraph {
  commonAncestorContainer?: Node | null
  rootNodes?: Node[]
  id?: number | string
}

/** 把本项目的 `Paragraph` 转成原版 `DWe()` 的形状。 */
export function paragraphForDeferredRender(paragraph: {
  container: Element
  nodes: Node[]
  id: number
}): DeferredParagraph {
  return {
    commonAncestorContainer: paragraph.container,
    rootNodes: paragraph.nodes.length > 0 ? paragraph.nodes : [paragraph.container],
    id: paragraph.id,
  }
}

export interface DeferredRenderEnv {
  /** 便于单测注入假的 IntersectionObserver。 */
  observerFactory?: (
    callback: (entries: { isIntersecting: boolean; target: Element }[]) => void,
    options: { rootMargin: string },
  ) => IntersectionObserverLike
  supportsObserver?: boolean
  displayOf?: (element: Element) => string
  hasClientRects?: (element: Element) => boolean
}

interface IntersectionObserverLike {
  observe(target: Element): void
  unobserve(target: Element): void
  disconnect(): void
}

function defaultDisplayOf(element: Element): string {
  try {
    return globalThis.getComputedStyle?.(element)?.display ?? ''
  } catch {
    return ''
  }
}

function defaultHasClientRects(element: Element): boolean {
  try {
    return element.getClientRects().length > 0
  } catch {
    return false
  }
}

/**
 * 原版 `x9()`：只在 `display:contents` 时向上找有盒子的祖先。
 *
 * 非 `contents` 的元素**原样返回**（不做 `getClientRects` 检查）——
 * 这是原版 `if(!bN(e,t))return e` 的语义，别顺手加「零面积向上找」。
 */
export function resolveObservationRoot(
  element: Element,
  displayOf: (element: Element) => string = defaultDisplayOf,
  hasClientRects: (element: Element) => boolean = defaultHasClientRects,
): Element | null {
  if (displayOf(element) !== 'contents') return element
  let parent = element.parentElement
  while (parent) {
    const display = displayOf(parent)
    if (display !== 'contents' && display !== 'none' && hasClientRects(parent)) return parent
    parent = parent.parentElement
  }
  return null
}

/** 原版 `DWe()`。 */
export function findDeferredObservationRoot(
  paragraph: DeferredParagraph,
  displayOf?: (element: Element) => string,
  hasClientRects?: (element: Element) => boolean,
): Element | null {
  const common = paragraph.commonAncestorContainer
  if (isConnectedElement(common)) {
    return resolveObservationRoot(common, displayOf, hasClientRects)
  }
  for (const node of paragraph.rootNodes ?? []) {
    if (isConnectedElement(node)) {
      return resolveObservationRoot(node, displayOf, hasClientRects)
    }
    const parent = node?.parentElement
    if (parent?.isConnected && parent.nodeType === 1) {
      return resolveObservationRoot(parent, displayOf, hasClientRects)
    }
  }
  return null
}

function isConnectedElement(node: Node | null | undefined): node is HTMLElement {
  // 用 nodeType + isConnected 而非 `instanceof HTMLElement`：
  // 内容脚本与 jsdom 单测的全局构造器不是同一个对象，instanceof 会误判。
  return !!node && node.nodeType === 1 && (node as Element).isConnected === true
}

/** 原版 `gO()`：恢复 `style.display` 并删掉备份属性。 */
export function restoreDeferredDisplay(element: HTMLElement): boolean {
  const previous = element.getAttribute(DEFERRED_DISPLAY_ATTR)
  if (previous === null) return false
  element.removeAttribute(DEFERRED_DISPLAY_ATTR)
  if (previous === '') element.style.removeProperty('display')
  else element.style.display = previous
  return true
}

export interface DeferredRenderController {
  /** 原版 `W9()`。 */
  register(paragraph: DeferredParagraph, node: HTMLElement, config: ViewportConfig): void
  /** 原版 `Fc()`。 */
  unregister(node: HTMLElement): void
  /** 原版 `qde()`。 */
  revealAll(): void
  /** 原版 `Wde()`。 */
  dispose(): void
  /** 当前被隐藏、等待进视口的节点数（诊断/单测用）。 */
  hiddenCount(): number
}

export function createDeferredRender(env: DeferredRenderEnv = {}): DeferredRenderController {
  const displayOf = env.displayOf ?? defaultDisplayOf
  const hasClientRects = env.hasClientRects ?? defaultHasClientRects
  /** 原版 `Bc`：观察目标 → 隐藏节点集合。 */
  const byRoot = new Map<Element, Set<HTMLElement>>()
  /** 原版 `n2`：隐藏节点 → 观察目标。 */
  const rootByNode = new WeakMap<HTMLElement, Element>()
  /** 原版 `l1`：隐藏节点 → 段落 id。 */
  const idByNode = new WeakMap<HTMLElement, string>()
  /** 原版 `Bs` / `$N`。 */
  let observer: IntersectionObserverLike | null = null
  let observerMargin: string | null = null

  const revealRoot = (root: Element): void => {
    const nodes = byRoot.get(root)
    if (!nodes) return
    for (const node of nodes) {
      restoreDeferredDisplay(node)
      rootByNode.delete(node)
      idByNode.delete(node)
    }
    byRoot.delete(root)
    observer?.unobserve(root)
  }

  const revealAll = (): void => {
    for (const nodes of byRoot.values()) {
      for (const node of nodes) {
        restoreDeferredDisplay(node)
        rootByNode.delete(node)
        idByNode.delete(node)
      }
    }
  }

  /** 原版 `IWe()`。 */
  const ensureObserver = (margin: string): IntersectionObserverLike | null => {
    if (observer && observerMargin === margin) return observer
    if (observer) {
      observer.disconnect()
      observer = null
      revealAll()
      byRoot.clear()
    }
    const supports =
      env.supportsObserver ??
      (typeof globalThis.IntersectionObserver === 'function' || !!env.observerFactory)
    if (!supports) return null
    const callback = (entries: { isIntersecting: boolean; target: Element }[]): void => {
      for (const entry of entries) {
        if (entry.isIntersecting) revealRoot(entry.target)
      }
    }
    observer =
      env.observerFactory?.(callback, { rootMargin: margin }) ??
      new IntersectionObserver(callback as IntersectionObserverCallback, { rootMargin: margin })
    observerMargin = margin
    return observer
  }

  return {
    register(paragraph, node, config) {
      // 原版 `W9` 的第一道门禁：`!n || !n.isConnected || !r5(...)`
      if (!node || !node.isConnected || !isDeferredRenderEnabled(config)) return
      const root = findDeferredObservationRoot(paragraph, displayOf, hasClientRects)
      if (!root) return
      const active = ensureObserver(deferredRenderRootMargin(config))
      if (!active) return
      // 原版只在「尚未备份过」时写属性 + 隐藏
      if (!node.hasAttribute(DEFERRED_DISPLAY_ATTR)) {
        node.setAttribute(DEFERRED_DISPLAY_ATTR, node.style.display || '')
        node.style.display = 'none'
      }
      let nodes = byRoot.get(root)
      if (!nodes) {
        nodes = new Set()
        byRoot.set(root, nodes)
        active.observe(root)
      }
      nodes.add(node)
      rootByNode.set(node, root)
      if (paragraph.id !== undefined && paragraph.id !== null) {
        idByNode.set(node, String(paragraph.id))
      }
    },
    unregister(node) {
      if (!node) return
      const root = rootByNode.get(node)
      // 原版 `Fc` 在节点将被删除时不恢复 display；这里统一恢复，
      // 对「马上 remove」的节点无副作用，对「仍在页面上」的节点更安全。
      restoreDeferredDisplay(node)
      idByNode.delete(node)
      if (!root) {
        node.removeAttribute(DEFERRED_DISPLAY_ATTR)
        return
      }
      const nodes = byRoot.get(root)
      if (nodes) {
        nodes.delete(node)
        if (nodes.size === 0) {
          byRoot.delete(root)
          observer?.unobserve(root)
        }
      }
      rootByNode.delete(node)
      node.removeAttribute(DEFERRED_DISPLAY_ATTR)
    },
    revealAll,
    dispose() {
      observer?.disconnect()
      observer = null
      observerMargin = null
      revealAll()
      byRoot.clear()
    },
    hiddenCount() {
      let total = 0
      for (const nodes of byRoot.values()) total += nodes.size
      return total
    },
  }
}

/** 内容脚本里的单例（原版的 `Bs` 是模块级全局变量）。 */
export const deferredRender = createDeferredRender()
