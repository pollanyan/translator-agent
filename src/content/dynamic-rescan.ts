/**
 * 阶段 3：把原版 `vge()` 动态重扫队列**接到真实 DOM**（v1.34.4
 * `content_main/entry.js` `W:25403-25817`）。
 *
 * 依据与逐项出处见 `docs/delivery/DESIGN.md` §17.6（原文 `docs/process/archive/DYNAMIC-QUEUE-REPLICA-PLAN.md`）。
 * 本文件只做**装配**：把 `dynamic-queue.ts` 里注入式的外部依赖换成真实实现，
 * 判定逻辑本身不在这里重写（避免「自己设计 + 贴原版元素」）。
 *
 * 与原版的对应关系（全部有出处）：
 * | 原版 | 本文件 | 出处 |
 * |---|---|---|
 * | `g()` 的 record→root 折算 | `foldRecord()` | W:25438-25468 |
 * | `m()` 向上找块 | `findDirtyRoot()` | W:25479-25494 |
 * | `XQe()` 过滤 | `isIgnoredByRule()` | `mutation-filter.ts` |
 * | `vO()` 记长度 | `recordParagraphLength()` | `paragraph-stability.ts` |
 * | `h()` 门禁 | `isRepeatTranslateLimited()` | `paragraph-stability.ts` |
 * | `S()` 分解 | `splitRoot()` | W:25607-25662 |
 * | `C()` 去重 | 队列内实现 | W:25663-25694 |
 * | `c2()` 出队前清理 | `cleanRoot()` | W:25839-25870 |
 * | `x()` 段落解析 + 门禁 | `processRoot()` | W:25562-25606 |
 * | `rge()` 稳定判定 | `decideParagraphParsing()` | `paragraph-stability.ts` |
 * | `ige()`/`xO()` 跳过标记 | `setSkipMark()` / `clearSkipMark()` | W:24273-24282 |
 * | `Z9()` 清理已译段落 | `cleanTranslatedParagraph()` | W:24252-24272 |
 * | `ece()` contains 排除 | `isMutationRootExcludedByContains()` | `mutation-filter.ts` |
 * | `Vp` 1100ms 重试 | 队列内实现 | W:21213 / W:25725-25743 |
 */

import {
  createDynamicQueue,
  type DynamicQueue,
  type FoldedRecord,
  type VgeEnv,
  type VgeRule,
  type VgeSession,
} from './dynamic-queue.ts'
import {
  decideParagraphParsing,
  recordParagraphLength,
  isRepeatTranslateLimited,
  toParagraphRuntimeStats,
  type ParagraphLengthStats,
} from './paragraph-stability.ts'
import {
  isMutationIgnoredByRule,
  isMutationRootExcludedByContains,
  isSelfUpdateMutation,
} from './mutation-filter.ts'
import { TARGET_WRAPPER, TRANSLATED_PARA_ATTR } from '../shared/constants.ts'

/** 原版 `ige(e, t)` 写的属性（W:24275）。 */
export const DYNAMIC_SKIP_ATTR = 'data-imt-dynamic-skip'

/** 原版 `qe` 的「已译段落容器」选择器（W:25445 `closest('[data-imt-p="1"]')`）。 */
export const TRANSLATED_PARAGRAPH_SELECTOR = `[${TRANSLATED_PARA_ATTR}="1"]`

/** 原版 `x()` 的 `shouldParseParagraph` 里用到的段落统计表（对应 `XN` WeakMap）。 */
const paragraphStats = new WeakMap<Element, ParagraphLengthStats>()

export interface DynamicRescanDeps {
  /** 站点规则（`XQe` / `ece` / `al` 用）。 */
  rule: VgeRule & {
    excludeSelectors?: string[]
    mutationExcludeSelectors?: string[]
    mutationExcludeContainsSelectors?: string[]
    mutationConfig?: {
      paragraphStableWindow?: boolean
      enableObserver?: boolean
      checkSelfUpdate?: boolean
    }
  }
  /** 动态重扫的忽略选择器（`buildMutationIgnoreSelectors()` 的产物）。 */
  ignoreSelectors: string[]
  /** 原版 `al()`：判断元素是不是块级（用于 `m()` 向上找 root）。 */
  isBlock: (element: Element) => boolean
  /** 解析一个 root 内的段落并翻译（`Y9()` 等价执行体）。 */
  parseRoot: (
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
  ) => Promise<void>
  /** URL 变化检查（`Tge()`）；返回 true 表示这批 mutation 由换页接管。 */
  checkUrlChange: () => Promise<boolean>
  /** 当前会话是否已取消。 */
  isCancelled: () => boolean
  /**
   * 还原某个容器里的已译段落（原版 `c2()` 里「删译文 + 清段落记录」的成对动作）。
   *
   * 本项目必须走 `restoreParagraph()`，否则 DOM 译文被删而 `state.renders`
   * 仍记着 ⇒ 该段落永久丢译文（2026-11-15 实测）。
   */
  restoreContainer: (container: Element) => void
  /**
   * 节点是否在**我们自己插入的译文 / loading 指示器**里。
   *
   * 原版对应 `X9(e)`（W:25871-25904）：自身或向上最多 20 层祖先命中
   * `immersive` / `formatHtml` / `classList.contains(Rt)` ⇒ 忽略。
   * 本项目用自己的标记属性实现（`AGENT_MARK_ATTR` 等）。
   */
  isOwnTranslation: (node: Node) => boolean
}

/**
 * 原版 `m(E)`（W:25479-25494）：从 target 向上找**第一个块级**元素作为 dirty root。
 *
 * ```js
 * function m(E) {
 *     let k = E;
 *     while(k && k !== document.body){
 *         if (k.nodeType === Node.ELEMENT_NODE) {
 *             let R = k;
 *             if (al(R, n, null)) { return R; }
 *         }
 *         k = k.parentNode || (k instanceof ShadowRoot ? k.host : null);
 *     }
 *     return k;
 * }
 * ```
 */
function findDirtyRoot(start: Element, isBlock: (element: Element) => boolean): Element {
  let current: Element | null = start
  while (current && current !== document.body) {
    if (current.nodeType === Node.ELEMENT_NODE && isBlock(current)) return current
    const parent: Node | null = current.parentNode
    current =
      parent instanceof ShadowRoot ? (parent.host as Element | null) : (parent as Element | null)
  }
  return current ?? document.body
}

/**
 * 原版 `ige(e, t)`（W:24273-24277）：打「本轮跳过」标记。
 */
export function setSkipMark(element: Element, reason: string): void {
  element.setAttribute(DYNAMIC_SKIP_ATTR, reason)
}

/**
 * 原版 `xO(e)`（W:24278-24282）：清「本轮跳过」标记。
 */
export function clearSkipMark(element: Element): void {
  element.removeAttribute(DYNAMIC_SKIP_ATTR)
}

/**
 * 原版 `Z9(e, t)`（W:24252-24272）的等价物：清理某个容器内**已译段落**的译文。
 *
 * 原版清理 5 类：译文节点、段落 id 队列、in-flight、术语运行时、loading。
 * 本项目没有「段落 id 队列 / 术语运行时 / loading 挂段落」这三条独立结构，
 * 可执行的等价动作是：
 * 1. 删除容器内所有 `.${Rt}` 译文节点（本项目 `TARGET_WRAPPER` = 原版 `Rt`）；
 * 2. 删除容器上的「已译段落」标记（`data-imt-p`）。
 *
 * ⚠️ 保留原文的节点与原文文本**不动** —— 原版也是只删译文。
 */
export function cleanTranslatedParagraph(container: Element): void {
  container.querySelectorAll(`.${TARGET_WRAPPER}`).forEach((node) => {
    node.remove()
  })
  container.removeAttribute(TRANSLATED_PARA_ATTR)
}

/**
 * 原版 `c2(e)`（W:25839-25870）的等价物：出队前把 root 里的译文清干净。
 *
 * 原版做的事：`Sg(e)` + `i1(e)` + 对每个 `[data-imt-p]` 元素删译文节点、
 * 清 `paragraphs`、删 `data-imt-p`，最后 `$n.clearMark(e, true)`。
 *
 * ⚠️ 原版 W:25864 `e.querySelectorAll("[data-imt-p]").forEach((n)=>{ t(n); })`
 * + W:25867 `t(e)` —— **既处理所有后代，也处理 root 自身**。
 *
 * ⚠️ **必须成对清理**（2026-11-15 踩坑）：原版的「删译文节点」与
 * 「清段落记录（`paragraphs = []`）」是同一步里的两件事。
 * 本项目若只删 DOM 译文而不清 `state.renders` ⇒ DOM 与渲染记录失步
 * ⇒ 该段落**永久丢译文**（实测首轮 10 段译文被清成 0 段）；
 * 反之只清 render 记录而不删 DOM 里的 wrapper ⇒ 同一段落留下多份译文
 * （实测每段 3–4 份，共 37 份）。
 * ⇒ 两步都做：`restore()` 负责成对清理，末尾再兜底删掉容器里残留的
 * 译文 wrapper（原版 `Fc(r); r.remove()` 的字面语义）。
 */
export function cleanRoot(root: Element, restore: (container: Element) => void): void {
  const containers = new Set<Element>()
  root.querySelectorAll(`[${TRANSLATED_PARA_ATTR}]`).forEach((element) => {
    containers.add(element as Element)
  })
  if (root.hasAttribute(TRANSLATED_PARA_ATTR)) containers.add(root)
  for (const container of containers) {
    restore(container)
    container.removeAttribute(TRANSLATED_PARA_ATTR)
    // 兜底：删掉容器里残留的译文 wrapper（原版 `Fc(r); r.remove()`）
    container.querySelectorAll(`.${TARGET_WRAPPER}`).forEach((node) => {
      node.remove()
    })
  }
}

/**
 * 原版 `S(E)`（W:25607-25662）的等价物：把一个 dirty root 分解成
 * 「可复用的已译段落」与「还需处理的普通 root」。
 *
 * 原版语义：
 * - 遍历 root 的**后代**（深度上限 200），不看 root 自身；
 * - 遇到带「已译段落标记」或译文包装的节点：
 *   - 其父级若也已标记 ⇒ 记入 `reusedRoots`（该父级已有译文，不再重复翻）；
 *   - 否则继续往下走（找更深的已译段落）；
 * - 遇到普通节点且其**父级**已标记 ⇒ 记入 `pendingRoots`（父级已译，
 *   但这个子节点是新的，需要单独翻）。
 *
 * @returns `reusedRoots` 回 `i` 队列、`pendingRoots` 回 `r` 队列。
 */
export function splitRoot(root: Element): { reusedRoots: Element[]; pendingRoots: Element[] } {
  const reusedRoots: Element[] = []
  const pendingRoots: Element[] = []
  const stack: { node: Element; depth: number }[] = []
  for (const child of Array.from(root.children)) {
    stack.push({ node: child, depth: 1 })
  }
  while (stack.length > 0) {
    const entry = stack.pop() as { node: Element; depth: number }
    if (entry.depth > 200) continue
    const { node } = entry
    const isTranslated = node.hasAttribute(TRANSLATED_PARA_ATTR)
    if (isTranslated) {
      const parent = node.parentElement
      if (!parent || !root.contains(parent)) continue
      // ⚠️ 原版 W:25628 的父级判定只用 `$n.hasMark(B) || B.hasAttribute("data-imt-p")`，
      // **不含译文 wrapper**。此前本项目多加了 `parent.querySelector("."+Rt)`
      // ⇒ 已译段落的父级（含译文）被判成「已标记」⇒ 该段落进不了 `reusedRoots`
      // ⇒ `c2()` 永不清理它 ⇒ 同一段落留下 3–4 份译文（实测 37 → 103 份）。
      const parentTranslated = parent.hasAttribute(TRANSLATED_PARA_ATTR)
      if (!parentTranslated) {
        const closest = node.closest(TRANSLATED_PARAGRAPH_SELECTOR)
        if (!closest || closest.querySelector(`.${TARGET_WRAPPER}`)) continue
        if (root.contains(closest)) {
          reusedRoots.push(closest)
        }
      }
      if (!isTranslated) {
        for (const child of Array.from(node.children)) {
          stack.push({ node: child, depth: entry.depth + 1 })
        }
      }
      continue
    }
    const parent = node.parentElement
    // 原版 W:25651：`if (U && ($n.hasMark(U) || U.hasAttribute?.("data-imt-p")))`
    // ⇒ 父级判定**同样只看「已译段落标记」**，不看译文 wrapper。
    if (parent && parent.hasAttribute(TRANSLATED_PARA_ATTR)) {
      pendingRoots.push(parent)
      continue
    }
    for (const child of Array.from(node.children)) {
      stack.push({ node: child, depth: entry.depth + 1 })
    }
  }
  return { reusedRoots, pendingRoots }
}

/**
 * 原版 `vge().g()` 里 `XQe()` + `closest()` + `m()` 三段判定的**可单测出口**。
 *
 * 判定顺序逐字对齐原版 `entry.js:25393-25404`（`XQe()`）与
 * `entry.js:25426-25482`（`g()`）：
 * 1. target 是注释节点 ⇒ 忽略（`XQe` 首项）；
 * 2. `rule.mutationConfig.checkSelfUpdate && eYe(e)` ⇒ 忽略（自更新）；
 * 3. `X9(t)` / `X9(e.target)` ⇒ 忽略（自己插入的节点）；
 * 4. `mutationExcludeSelectors` / `excludeSelectors` ⇒ 忽略；
 * 5. `U.closest('[data-imt-p="1"]')` 命中 ⇒ 归入**已译队列**；
 * 6. 否则「有新增节点且 target 是元素/文档片段」⇒ 归入**待解析队列**，
 *    扫描根 = `m(U)`（向上找第一个块级元素）。
 */
export function createFoldRecord(
  deps: DynamicRescanDeps,
): (record: MutationRecord, si: unknown, rule: VgeRule) => FoldedRecord<Element> {
  return (record, _si, rule): FoldedRecord<Element> => {
    const mutation = record as MutationRecord
    const target = mutation.target
    const element =
      target.nodeType === Node.ELEMENT_NODE ? (target as Element) : target.parentElement
    if (!element) return { ignored: true }
    // 原版 `XQe()` 首项：target 是注释节点 ⇒ 忽略这条 record。
    if (target.nodeType === Node.COMMENT_NODE) return { ignored: true }
    // 原版 `XQe()` 的 `rule.mutationConfig.checkSelfUpdate && eYe(e)`：
    // 这条 mutation 的**全部**增删节点都是我们自己插入的（译文 wrapper /
    // loading 指示器）⇒ 整条忽略。
    // ⚠️ F-072（2026-11-24）：loading 插进段落容器必然产生一条 mutation，
    // 没有这道闸门就会触发重扫 ⇒ `c2()` 把刚翻好的译文整片清掉。
    if (
      rule.mutationConfig?.checkSelfUpdate !== false &&
      isSelfUpdateMutation(mutation, deps.isOwnTranslation)
    ) {
      return { ignored: true }
    }
    // 原版 `X9()`（W:25871-25904）：自己插入的译文 / loading 指示器里的变化
    // **不触发重扫** —— 否则每插一次译文就会再扫一轮（多译暴涨）。
    if (deps.isOwnTranslation(target)) return { ignored: true }
    // 原版 `XQe(O, U, rule, n)`：命中忽略选择器 ⇒ 跳过这条 record
    if (isMutationIgnoredByRule(element, deps.ignoreSelectors)) return { ignored: true }
    // 原版 W:25445 `let P = U.closest('[data-imt-p="1"]')` ⇒ 已译段落
    const translated = element.closest(TRANSLATED_PARAGRAPH_SELECTOR)
    if (translated) return { ignored: false, translated }
    // 原版 W:25451-25455：只处理「有新增节点且 target 是元素/文档片段」的 record
    if (mutation.addedNodes.length === 0) return { ignored: true }
    if (target.nodeType !== Node.ELEMENT_NODE && target.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) {
      return { ignored: true }
    }
    // 原版 `m(U)`：向上找第一个块级元素
    const root = findDirtyRoot(element, deps.isBlock)
    void rule
    return { ignored: false, pending: root }
  }
}

/**
 * 装配原版 `vge()` 队列（阶段 3 接线入口）。
 *
 * @returns 队列对象；调用方负责 `observer` 的生命周期与 `cancel()`。
 */
export function createDynamicRescan(deps: DynamicRescanDeps): DynamicQueue<Element> {
  const session: VgeSession = {
    ctx: { rule: deps.rule },
    dynamicObserverWorkCancelled: false,
  }

  /** 原版 `vO()` 的统计对象（对应 `XN` WeakMap）。 */
  const statsOf = (root: Element): ParagraphLengthStats | undefined => paragraphStats.get(root)

  const env: VgeEnv<Element> = {
    Si: () => ({}),
    // 原版 `Qr()`（W:25429）：页面/文档不可用时直接返回，不做任何处理。
    // 本项目的等价判据 = `document` 还在（测试与页面卸载后 `document` 会失效）。
    Qr: () => typeof document === 'undefined' || !document.body,
    Et: () => {},
    l5: () => {},
    I: (error) => {
      console.warn('[content] 动态重扫异常：', error)
    },
    Tge: async () => deps.checkUrlChange(),
    foldRecord: createFoldRecord(deps),
    vO: (root) => {
      const length = root.textContent?.length ?? 0
      paragraphStats.set(root, recordParagraphLength(statsOf(root), length, Date.now()))
    },
    h: (root, rule) => {
      const stats = statsOf(root)
      const runtime = stats ? toParagraphRuntimeStats(stats) : undefined
      return isRepeatTranslateLimited(runtime, rule.repeatTranslateNum)
    },
    S: (root) => splitRoot(root),
    ece: (root, selectors) => isMutationRootExcludedByContains(root, selectors ?? []),
    c2: (root) => cleanRoot(root, deps.restoreContainer),
    x: async (root) => {
      const stableWindow = deps.rule.mutationConfig?.paragraphStableWindow !== false
      let parsed = 0
      await deps.parseRoot(root, {
        shouldParseParagraph: (paragraph) => {
          const container = paragraph.container
          const decision = decideParagraphParsing(statsOf(container), Date.now(), stableWindow)
          if (decision.shouldSkip) {
            // 原版 W:25579-25583：`ige(...)` 打标记 + `Z9(...)` 清已译段落
            setSkipMark(container, 'stable-window')
            cleanTranslatedParagraph(container)
            return { shouldParse: false }
          }
          container.removeAttribute(DYNAMIC_SKIP_ATTR)
          if (decision.shouldDelay) {
            // 原版 W:25588：`xO(...)` + `Vp.set(container, Date.now())`
            clearSkipMark(container)
            queueDelay(container)
            return { shouldParse: false }
          }
          return { shouldParse: true }
        },
        onParsed: (paragraph) => {
          if (paragraph) parsed += 1
        },
        shouldContinue: () => !deps.isCancelled(),
      })
      void parsed
    },
    contains: (parent, child) => parent !== child && parent.contains(child),
    isConnected: (root) => root.isConnected,
    isPendingElement: (root) => !root.hasAttribute(TRANSLATED_PARA_ATTR),
    isBodyWithManyParagraphs: (root) => {
      if (root !== document.body) return false
      if (!root.hasAttribute(TRANSLATED_PARA_ATTR)) return false
      return root.querySelectorAll('[data-imt-p]').length > 2
    },
    clearToParentMark: (child, parent) => {
      // 原版 `$n.clearToParentMark(child, parent)`：从 child 向上到 parent 逐个清标记
      let current: Element | null = child
      while (current && current !== parent) {
        current.removeAttribute(DYNAMIC_SKIP_ATTR)
        current = current.parentElement
      }
    },
    now: () => Date.now(),
    performanceNow: () => performance.now(),
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
    newObserver: (callback) => new MutationObserver((records) => void callback(records)),
  }

  const queue = createDynamicQueue<Element>(session, env)

  /** 原版 W:25588 `Vp.set(container, Date.now())`：延迟重试登记。 */
  function queueDelay(container: Element): void {
    queue.delayRoot(container)
  }

  return queue
}
