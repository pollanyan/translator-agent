/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * 原版 `vge()` 动态重扫批处理队列（v1.34.4，`content_main/entry.js`
 * `W:25403-25817`）的**阶段 1** 复刻：8 个队列状态 + 12 个子函数的控制流。
 *
 * 依据见 `docs/delivery/DESIGN.md` §17.6（原文 `docs/process/archive/DYNAMIC-QUEUE-REPLICA-PLAN.md` §2.1 / §2.2 / §2.3）。
 * 本阶段只复刻**与 DOM 无关的调度语义**；所有 DOM 判定按原版函数名注入：
 * - `foldRecord()` 对应 `g()` 里 W:25438-25468 的 record → root 折算
 *   （`XQe` 过滤 / `closest('[data-imt-p="1"]')` / `m()` 向上找块）；
 * - `S()` / `C()` / `ece()` / `c2()` / `x()` 对应 W:25607-25606 的同名函数，
 *   其中 `x()` 内部的 `CO++/SO.add/$n.clearMark/Y9/dn(100)` 属阶段 2。
 *
 * ⚠️ 与源码的两处**有意**差别，均仅为可测性、不改变控制流：
 * ① 返回值从「裸 MutationObserver」包成 `{ observer, ... }` 对象，
 *    便于阶段 3 接线与单测驱动 tick；
 * ② `setTimeout` / `Date.now` / `performance.now` 由 env 注入，便于单测控时钟。
 * 其余（状态变量名、判断顺序、埋点名、集合操作、清理范围）逐行照抄。
 */

/** 原版 W:21213 `const Vp = new Map`：延迟重试表，**模块级全局**。 */
export const Vp = new Map<unknown, number>()

export const DYNAMIC_TICK_MS = 50 // W:25816
export const DYNAMIC_RETRY_MS = 1100 // W:25725 `let N = 1100`
export const DYNAMIC_POST_PARSE_DELAY_MS = 100 // W:25602 `dn(100)`
export const DYNAMIC_SPLIT_DEPTH_LIMIT = 200 // W:25612

export type TimerHandle = unknown

export interface VgeRule {
  repeatTranslateNum?: number
  mutationExcludeContainsSelectors?: readonly string[]
  /**
   * 原版 `generalRule.mutationConfig`（出厂 5 个字段，见
   * `recovery-v1.34.4-unpack/.../original-default-config.json`）：
   * `consumeTimeout` / `buildTimeout` / `checkSelfUpdate` /
   * `enableObserver` / `paragraphStableWindow`。
   */
  mutationConfig?: { paragraphStableWindow?: boolean; checkSelfUpdate?: boolean }
}

export interface VgeSession {
  ctx: { rule: VgeRule }
  dynamicObserverWorkCancelled: boolean
  cancelDynamicObserverWork?: () => void
}

/** `g()` 里 W:25438-25468 的逐 record 折算结果（三选一）。 */
export interface FoldedRecord<R> {
  ignored: boolean
  translated?: R
  pending?: R
}

export interface VgeEnv<R> {
  Si(session: VgeSession): unknown
  Qr(): boolean
  Et(name: string, value?: number): void
  l5(name: string, start: number, end: number): void
  I(error: unknown): void
  Tge(session: VgeSession, si: unknown): Promise<boolean> | boolean
  foldRecord(record: unknown, si: unknown, rule: VgeRule): FoldedRecord<R>
  vO(root: R): void
  h(root: R, rule: VgeRule): boolean
  S(root: R): { reusedRoots: R[]; pendingRoots: R[] }
  ece(root: R, selectors: readonly string[] | undefined): boolean
  c2(root: R): void
  x(root: R): Promise<void>
  contains(parent: R, child: R): boolean
  isConnected(root: R): boolean
  /** 原版 `P instanceof HTMLElement && !P.hasAttribute("data-imt-p")`。 */
  isPendingElement(root: R): boolean
  /** 原版 `B === document.body && B.hasAttribute("data-imt-p") && D > 2`。 */
  isBodyWithManyParagraphs(root: R): boolean
  /** 原版 `$n.clearToParentMark(child, parent)`。 */
  clearToParentMark(child: R, parent: R): void
  now(): number
  performanceNow(): number
  setTimeout(fn: () => void, ms: number): TimerHandle
  clearTimeout(handle: TimerHandle): void
  newObserver(callback: (records: readonly unknown[]) => Promise<void>): unknown
}

/** 诊断快照：只读取、不参与队列行为。 */
export interface DynamicQueueState {
  pending: number
  translated: number
  inFlight: number
  conflicts: number
  delayed: number
  scheduled: boolean
  running: boolean
  cancelled: boolean
}

export interface DynamicQueue<R> {
  observer: unknown
  /** 原版 `e.cancelDynamicObserverWork`（W:25413-25423）。 */
  cancel(): void
  /** 原版 `A()`（W:25810-25817）：幂等 50ms 调度。 */
  A(): void
  /** 驱动一次 `w()`（等价于 50ms timer 到期），供阶段 3 与单测。 */
  tick(): Promise<void>
  /** 原版 `x()` 回调里的 `Vp.set(N, Date.now())`（W:25588）。 */
  delayRoot(root: R): void
  state(): DynamicQueueState
}

/**
 * 原版 `vge(e)`（W:25403）。变量 r/i/o/a/s/l/u 与源码同名同义：
 * r=dirty-root、i=段落 dirty-root、o=in-flight、a=冲突暂存、
 * s=50ms timer、l=批处理标志、u=取消标志。
 */
export function createDynamicQueue<R>(e: VgeSession, env: VgeEnv<R>): DynamicQueue<R> {
  const n = env.Si(e) // W:25404 `let n = Si(e.ctx)`
  const r = new Set<R>()
  const i = new Set<R>()
  const o = new Set<R>()
  const a = new Map<R, Set<R>>()
  let s: TimerHandle | null = null
  let l = false
  let u = false
  const shouldContinue = (): boolean => !u && !e.dynamicObserverWorkCancelled
  e.dynamicObserverWorkCancelled = false

  // W:25413-25423 —— ⚠️ **不清 Vp**（阶段 0 取证结论③）；`$Qe()` 也不清。
  function cancel(): void {
    u = true
    if (s !== null) {
      env.clearTimeout(s)
    }
    s = null
    r.clear()
    i.clear()
    o.clear()
    a.clear()
  }
  e.cancelDynamicObserverWork = cancel

  // W:25495-25500
  function p(root: R): void {
    r.add(root)
  }
  function f(root: R): void {
    i.add(root)
  }

  // W:25508-25513 `b(E)`：找 in-flight 里包含 E 的祖先。
  function b(root: R): R | null {
    for (const inflight of o) {
      if (env.contains(inflight, root)) return inflight
    }
    return null
  }

  // W:25514-25521 `y(E,k)`：把被吞掉的子 root 暂存到父 root 名下。
  function y(parent: R, child: R): void {
    const existing = a.get(parent)
    if (existing) {
      existing.add(child)
      return
    }
    a.set(parent, new Set([child]))
  }

  // W:25522-25549 `v(E)`：逐个处理 ready root，处理 in-flight 冲突。
  async function v(roots: Iterable<R>): Promise<void> {
    for (const k of roots) {
      if (!shouldContinue()) return
      const inflightAncestor = b(k)
      if (inflightAncestor) {
        if (env.contains(inflightAncestor, k)) {
          y(inflightAncestor, k)
          continue
        }
        p(k)
        continue
      }
      o.add(k)
      try {
        await env.x(k)
      } finally {
        if (shouldContinue()) {
          o.delete(k)
          const waiting = a.get(k)
          if (waiting) {
            a.delete(k)
            for (const child of waiting) p(child)
          }
        }
      }
    }
  }

  // W:25663-25694 `C(E)`：祖先/后代互相吞并，并从集合里删掉被吞者。
  function C(roots: Set<R>): void {
    const dropped = new Set<R>()
    const list = Array.from(roots)
    for (let N = 0; N < list.length; N++) {
      const L = list[N] as R
      if (!dropped.has(L)) {
        if (!env.isConnected(L)) {
          dropped.add(L)
          continue
        }
        for (let O = 0; O < list.length; O++) {
          if (N === O) continue
          const other = list[O] as R
          if (!dropped.has(other)) {
            if (env.contains(other, L) && other !== L) {
              dropped.add(L)
              env.clearToParentMark(L, other)
              break
            }
            if (env.contains(L, other) && L !== other) {
              dropped.add(other)
              env.clearToParentMark(other, L)
            }
          }
        }
      }
    }
    dropped.forEach((root) => roots.delete(root))
  }

  // W:25695-25809 `w()` —— 50ms tick 主体。顺序逐行照抄。
  async function w(): Promise<void> {
    s = null
    if (!shouldContinue()) return
    if (l) {
      A()
      return
    }
    const start = env.performanceNow()
    let reported = false
    const R = (): void => {
      if (!reported) {
        reported = true
        env.l5('dynamic_tick', start, env.performanceNow())
      }
    }
    const N = DYNAMIC_RETRY_MS
    const L = env.now()
    for (const [P, B] of Vp) {
      if (!env.isConnected(P as R)) {
        Vp.delete(P)
        continue
      }
      if (i.has(P as R)) {
        i.delete(P as R)
        continue
      }
      if (r.has(P as R)) {
        r.delete(P as R)
        continue
      }
      if (L - B > N) {
        Vp.delete(P)
        env.Et('dynamic_delay_retry_count')
        f(P as R)
      }
    }
    if (r.size === 0 && i.size === 0) {
      if (o.size > 0 || Vp.size > 0) A()
      R()
      return
    }
    const rule = e.ctx.rule
    for (const P of Array.from(r)) {
      if (!shouldContinue()) return
      if (env.isPendingElement(P)) {
        const { reusedRoots, pendingRoots } = env.S(P)
        env.Et('dynamic_reused_roots_count', reusedRoots.length)
        reusedRoots.forEach((F) => f(F))
        pendingRoots.forEach((F) => p(F))
      }
    }
    const ready = new Set<R>()
    for (const P of Array.from(i)) {
      if (!shouldContinue()) return
      const B = P
      if (!env.isConnected(B)) {
        i.delete(P)
        continue
      }
      if (env.ece(B, rule.mutationExcludeContainsSelectors)) {
        i.delete(P)
        continue
      }
      if (env.isBodyWithManyParagraphs(B)) {
        i.delete(P)
        continue
      }
      env.c2(B)
      ready.add(P)
      i.delete(P)
    }
    const merged = new Set<R>([...ready, ...Array.from(r)])
    C(merged)
    if (merged.size === 0) {
      R()
      return
    }
    env.Et('dynamic_ready_roots_count', merged.size)
    const U = Array.from(merged)
    r.clear()
    l = true
    R()
    try {
      await v(U)
    } finally {
      l = false
    }
    if (shouldContinue() && (r.size > 0 || i.size > 0 || Vp.size > 0 || o.size > 0)) A()
  }

  // W:25810-25817 `A()`：幂等调度（`if(!s)`，不是 `s === null`）。
  function A(): void {
    if (shouldContinue()) {
      if (!s) {
        env.Et('dynamic_tick_count')
        s = env.setTimeout(() => void w(), DYNAMIC_TICK_MS)
      }
    }
  }

  // W:25426-25478 `g()` —— MutationObserver 回调。
  // 逐 record 折算委托 `foldRecord()`（阶段 3 用真实 DOM 实现，见模块头注释）；
  // 之后的 `vO → h → p/f → A()` 顺序完全照抄。
  function g(): unknown {
    return env.newObserver(async (records: readonly unknown[]) => {
      if (!shouldContinue() || env.Qr()) return
      env.Et('dynamic_mutation_record_count', records.length)
      const rule = e.ctx.rule
      if ((await env.Tge(e, n)) || !shouldContinue()) return
      const N = new Set<R>()
      const L = new Set<R>()
      for (const O of records) {
        try {
          const folded = env.foldRecord(O, n, rule)
          if (folded.ignored) continue
          if (folded.translated !== undefined) {
            L.add(folded.translated)
            continue
          }
          if (folded.pending !== undefined) N.add(folded.pending)
        } catch (error) {
          env.I(error)
        }
      }
      for (const O of N) {
        env.vO(O)
        if (!env.h(O, rule)) p(O)
      }
      for (const O of L) {
        env.vO(O)
        if (!env.h(O, rule)) f(O)
      }
      if (N.size > 0 || L.size > 0) {
        env.Et('dynamic_pending_roots_count', N.size)
        env.Et('dynamic_dirty_roots_count', L.size)
        A()
      }
    })
  }

  return {
    observer: g(),
    cancel,
    A,
    tick: w,
    delayRoot(root: R): void {
      Vp.set(root, env.now()) // W:25588
    },
    state(): DynamicQueueState {
      return {
        pending: r.size,
        translated: i.size,
        inFlight: o.size,
        conflicts: a.size,
        delayed: Vp.size,
        scheduled: s !== null,
        running: l,
        cancelled: u,
      }
    },
  }
}
