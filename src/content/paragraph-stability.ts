/**
 * 动态段落「稳定窗口」判定（原版 `vO()` @2354058 / `rge()` @2354788 /
 * `hQe()` @2354965 / `yQe()` @2355072 / `w()` @2376361）。
 *
 * 常量取自本机 v1.34.4 **原始** `content_main.js` 顶层（不是函数副本，
 * 常量定义在函数体外）：
 * ```js
 * var XN=new WeakMap, Vp=new Map, mWe=12, Dde=3, pWe=3, Bde=1e3, Lde=3,
 *     aZt=Bde+50, aO=300, F9=250, sO=1500, lO=6, uO=12, V9=200, ...
 * ```
 * 对应语义：
 * - `vO(e)`：每条 dirty root 记录 `contentLength`（textContent.length）、
 *   `contentLengthHistory`（每次变化的 |Δ|，首次固定 `[1]`）、
 *   `contentLengthValueHistory`（每次的长度）、`contentLengthHistoryAt`；
 * - `hQe(e)`：最近 `Dde=3` 次 |Δ| 之和 `< pWe=3` ⇒ 内容已稳定 ⇒ `shouldSkip`；
 * - `yQe(e,t)`：`Bde=1000ms` 内至少 `Lde=3` 次记录且长度仍在增长
 *   （末值 > 首值）⇒ 正在流式加载 ⇒ `shouldDelay`；
 * - `rge(e,t)`：`enableStableWindow !== false && hQe` ⇒ skip；`yQe` ⇒ delay；
 * - `w()`：被 delay 的 root 在 `1100ms` 后重新入队（`Vp` Map + 50ms tick `A()`）。
 *
 * ✅ **已接线（动态重扫阶段 3）**：判定的记录对象是 mutation 批处理算出的
 * **dirty-root 集合**（原版 `vge()` 里 `for(let O of N) vO(O)`），由本项目
 * `src/content/dynamic-queue.ts` 的 dirty-root 批处理队列（`A()/w()` 50ms tick）
 * 驱动；`src/content/dynamic-rescan.ts` 的 `x()` 在段落解析前调用
 * `decideParagraphParsing(statsOf(container), Date.now(), stableWindow)`：
 * - `shouldSkip` ⇒ 打 `stable-window` 跳过标记并清理已译段落（原版 `ige()` + `Z9()`）；
 * - `shouldDelay` ⇒ 清标记并 `Vp` 入表，1100ms 后重新入队（原版 `w()`）。
 * 接线状态与真浏览器回归见 `docs/process/CODE-PARITY.md` §8 与
 * `tests/e2e/dynamic-diff.test.ts` ④；本模块保留纯函数便于独立验证。
 */

export const STABLE_WINDOW_SAMPLES = 3 // Dde
export const STABLE_WINDOW_DELTA = 3 // pWe
export const GROWTH_WINDOW_MS = 1000 // Bde
export const GROWTH_MIN_SAMPLES = 3 // Lde
export const DELAY_RETRY_MS = 1100 // w() 里的 N=1100
/** 原版 `mWe=12`（W:21212）：vO() 三个历史数组的上限，超出后各 shift 一次。 */
export const STABLE_WINDOW_HISTORY_LIMIT = 12

export interface ParagraphLengthStats {
  contentLength: number
  /** 每次变化的 |Δ|（首次为 1，与原版 `vO()` 一致）。 */
  contentLengthHistory: number[]
  contentLengthValueHistory: number[]
  contentLengthHistoryAt: number[]
  lastChangedAt: number
  firstParsedAt: number
}

/** 原版 `vO()`：记录一次 dirty-root 的内容长度。 */
export function recordParagraphLength(
  previous: ParagraphLengthStats | undefined,
  length: number,
  now: number,
): ParagraphLengthStats {
  if (!previous) {
    return {
      contentLength: length,
      contentLengthHistory: [1],
      contentLengthValueHistory: [length],
      contentLengthHistoryAt: [now],
      lastChangedAt: now,
      firstParsedAt: now,
    }
  }
  const delta = Math.abs(length - previous.contentLength)
  // 原版 vO()（W:24195-24205）：先 push 三个数组，再按 `mWe=12` 逐个 shift。
  // 注意是「> 12 时 shift 一次」而不是截断到 12 —— 因为每次只新增一条，
  // 两者结果相同，但顺序照抄以便与源码互校。
  const contentLengthHistory = [...previous.contentLengthHistory, delta]
  const contentLengthValueHistory = [...previous.contentLengthValueHistory, length]
  const contentLengthHistoryAt = [...previous.contentLengthHistoryAt, now]
  if (contentLengthHistory.length > STABLE_WINDOW_HISTORY_LIMIT) {
    contentLengthHistory.shift()
    contentLengthValueHistory.shift()
    contentLengthHistoryAt.shift()
  }
  return {
    contentLength: length,
    contentLengthHistory,
    contentLengthValueHistory,
    contentLengthHistoryAt,
    lastChangedAt: now,
    firstParsedAt: previous.firstParsedAt,
  }
}

/**
 * 原版 `vO()` 顺手写进 DOM 节点的 `imtParagraphStats`（W:24186-24191 /
 * W:24208-24214）：只保留 3 个字段，与 WeakMap `XN` 里的完整记录分开。
 * `vge()` 的 `h()` 只读这个精简对象，用来判 `repeatTranslateNum`。
 */
export interface ParagraphRuntimeStats {
  contentLength: number
  contentLengthHistory: number[]
  lastChangedAt: number
}

export function toParagraphRuntimeStats(stats: ParagraphLengthStats): ParagraphRuntimeStats {
  return {
    contentLength: stats.contentLength,
    contentLengthHistory: [...stats.contentLengthHistory],
    lastChangedAt: stats.lastChangedAt,
  }
}

/** 原版 `hQe()`：最近 3 次变化量之和 < 3 ⇒ 段落已稳定。 */
export function isStableWindow(stats: ParagraphLengthStats, enableStableWindow = true): boolean {
  if (!enableStableWindow) return false
  const history = stats.contentLengthHistory
  if (history.length < STABLE_WINDOW_SAMPLES) return false
  return (
    history.slice(-STABLE_WINDOW_SAMPLES).reduce((sum, delta) => sum + delta, 0) <
    STABLE_WINDOW_DELTA
  )
}

/** 原版 `yQe()`：1 秒内 ≥3 次记录且长度仍在增长 ⇒ 延迟解析。 */
export function isGrowing(stats: ParagraphLengthStats, now: number): boolean {
  const values = stats.contentLengthValueHistory
  const times = stats.contentLengthHistoryAt
  if (values.length < GROWTH_MIN_SAMPLES) return false
  const firstInWindow = times.findIndex((at) => now - at <= GROWTH_WINDOW_MS)
  if (firstInWindow < 0) return false
  const inWindow = values.slice(firstInWindow)
  return inWindow.length >= GROWTH_MIN_SAMPLES && inWindow[inWindow.length - 1] > inWindow[0]
}

/** 原版 `rge()`：`shouldSkip` 受开关控制，`shouldDelay` 不受开关控制。 */
export function decideParagraphParsing(
  stats: ParagraphLengthStats | undefined,
  now: number,
  enableStableWindow: boolean,
): { shouldSkip: boolean; shouldDelay: boolean } {
  if (!stats) return { shouldSkip: false, shouldDelay: false }
  return {
    shouldSkip: isStableWindow(stats, enableStableWindow),
    shouldDelay: isGrowing(stats, now),
  }
}

/**
 * 原版 `vge().h(E, rule)`（W:25499-25507）：`vge().g()` 里
 * `if (!h(O, rule)) p(O)` / `f(O)`，即返回 true ⇒ **这个 dirty root 不入队**。
 *
 * 判据是「已记录次数达到 repeatTranslateNum」，不是「段落内容是否变化」：
 * `R >= L` 中 `L` 取 `imtParagraphStats.contentLengthHistory.length`。
 */
export function isRepeatTranslateLimited(
  runtime: ParagraphRuntimeStats | undefined,
  repeatTranslateNum: number | undefined,
): boolean {
  const limit = repeatTranslateNum ?? 0
  if (limit <= 0) return false
  const recorded = runtime?.contentLengthHistory?.length ?? 0
  if (recorded <= 0) return false
  return limit >= recorded
}
