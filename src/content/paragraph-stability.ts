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
 * ⚠️ **本模块目前只复刻判定、不接线到 `rescanDynamicContent()`**：
 * 原版的记录对象是 mutation 批处理算出的 **dirty-root 集合**（`vge()` 里
 * `for(let O of N) vO(O)`），判定对象是 `Y9()` 回调里的段落
 * `commonAncestorContainer`，两者由同一套 50ms tick 队列 `A()/w()` 驱动，
 * 还有 `Z9()` 清理已译段落、`ige()` 打稳定窗口标记等配套动作。
 * 本项目动态重扫是「全页扫描 + 源文本去重」的简化实现，若把稳定窗口直接
 * 套在全页容器上，稳定不变的段落会在若干次重扫后**被误判为应跳过**，
 * 反而低于原版覆盖度。接线前提是先把动态重扫改成 dirty-root 批处理队列，
 * 该项如实登记为未实现（见 `docs/CODE-PARITY.md` §8），不伪造已修。
 *
 * 保留纯函数与单测，是为了接线时有一份与原版逐字对齐、可独立验证的内核。
 */

export const STABLE_WINDOW_SAMPLES = 3 // Dde
export const STABLE_WINDOW_DELTA = 3 // pWe
export const GROWTH_WINDOW_MS = 1000 // Bde
export const GROWTH_MIN_SAMPLES = 3 // Lde
export const DELAY_RETRY_MS = 1100 // w() 里的 N=1100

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
  return {
    contentLength: length,
    contentLengthHistory: [...previous.contentLengthHistory, delta],
    contentLengthValueHistory: [...previous.contentLengthValueHistory, length],
    contentLengthHistoryAt: [...previous.contentLengthHistoryAt, now],
    lastChangedAt: now,
    firstParsedAt: previous.firstParsedAt,
  }
}

/** 原版 `hQe()`：最近 3 次变化量之和 < 3 ⇒ 段落已稳定。 */
export function isStableWindow(
  stats: ParagraphLengthStats,
  enableStableWindow = true,
): boolean {
  if (!enableStableWindow) return false
  const history = stats.contentLengthHistory
  if (history.length < STABLE_WINDOW_SAMPLES) return false
  return (
    history
      .slice(-STABLE_WINDOW_SAMPLES)
      .reduce((sum, delta) => sum + delta, 0) < STABLE_WINDOW_DELTA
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
  return (
    inWindow.length >= GROWTH_MIN_SAMPLES &&
    inWindow[inWindow.length - 1] > inWindow[0]
  )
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
