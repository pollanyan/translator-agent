/**
 * 异步等待的小工具（给 UI 单测用）。
 *
 * ## 为什么需要
 *
 * UI 模块里有一类「延后一拍再提交」的逻辑（失焦提交、原版的 `setTimeout 0`）。
 * 单测要等它跑完，但**不能**用真实时钟延时：
 * - `setTimeout(0)` 固定睡一个定时器周期 ⇒ 每次调用都白等；
 * - 「睡够就行」会掩盖竞态，失败时报的是超时而不是原因。
 *
 * ## 做法
 *
 * 把 `setTimeout` / `setImmediate` 换成**可手动推进**的版本：
 * `flushTimers()` 依次跑完已排队的定时器与微任务，**零真实延时**。
 *
 * ⚠️ 必须**替换全局**的 `setTimeout` / `clearTimeout` —— 被测模块
 * （如 `src/ui/options/ai-assistant-rules.ts`）在 import 时就捕获了引用，
 * 只改 `globalThis.setTimeout` 不生效；这里在 `installDom()` 里**先**替换、
 * **再**让调用方 import 模块即可（ESM 的 live binding 会读到新值）。
 */

/** 一个可控的定时器队列。 */
export interface TimerQueue {
  /** 跑完所有已排队的定时器（含它们新排队的），直到队列为空。 */
  flush(maxRounds?: number): Promise<void>
  /** 当前待触发的定时器个数。 */
  pending(): number
  /** 还原成真实定时器。 */
  restore(): void
}

/**
 * 把 `globalThis.setTimeout` / `clearTimeout` 换成可控队列。
 *
 * ⚠️ `delay`（`setTimeout(fn, ms)` 的纯延时用法）也走同一队列 ⇒
 * `flush()` 会把它当 0 延时立即触发 —— 对单测足够。
 */
export function installFakeTimers(): TimerQueue {
  const g = globalThis as unknown as {
    setTimeout: typeof setTimeout
    clearTimeout: typeof clearTimeout
  }
  const realSetTimeout = g.setTimeout
  const realClearTimeout = g.clearTimeout

  let nextId = 1
  const queue = new Map<number, () => void>()

  g.setTimeout = ((fn: (...fnArgs: unknown[]) => void, _ms?: number, ...args: unknown[]) => {
    const id = nextId++
    queue.set(id, () => fn(...args))
    return id as unknown as ReturnType<typeof setTimeout>
  }) as typeof setTimeout

  g.clearTimeout = ((id: unknown) => {
    queue.delete(id as number)
  }) as typeof clearTimeout

  return {
    async flush(maxRounds = 50): Promise<void> {
      for (let round = 0; round < maxRounds; round++) {
        if (queue.size === 0) break
        const pending = [...queue.entries()]
        queue.clear()
        for (const [, fn] of pending) fn()
        // 让 `fn` 里链上的 promise 微任务跑完
        await Promise.resolve()
        await Promise.resolve()
      }
    },
    pending(): number {
      return queue.size
    },
    restore(): void {
      g.setTimeout = realSetTimeout
      g.clearTimeout = realClearTimeout
      queue.clear()
    },
  }
}

/**
 * 让已排队的 promise 微任务 / `setImmediate` 回调跑完。
 *
 * 与 `installFakeTimers()` 配合：微任务用真实的 `setImmediate`（不是延时），
 * 定时器用假队列 ⇒ 全程零真实时钟等待。
 */
export async function flushMicrotasks(times = 4): Promise<void> {
  for (let i = 0; i < times; i++) {
    await new Promise<void>((resolve) => setImmediate(resolve))
  }
}
