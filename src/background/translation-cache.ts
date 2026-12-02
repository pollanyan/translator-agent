/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * 翻译缓存（More 抽屉 B5 · 原版 `Hf` / `E9` / `k9` / `DP`）。
 *
 * 原版在 background 里维护一个**翻译缓存**：相同文本 + 语言对 + 服务
 * 的译文直接复用，不再发给引擎。出厂 `config.cache = true`、
 * `cacheMaxAgeDay = 30`。
 *
 * 本模块复刻原版的**内存层**（`Hf`）：
 * - key = `E9(text, from, to, service)`：长文本（≥300）取
 *   前 200 + 后 100 + 长度，避免超长 key；
 * - 上限 **500 条**（`C$ = 500`），超出时**淘汰最早插入**的一条
 *   （原版 `Hf.keys().next().value` = Map 的最早 key）；
 * - 每条带 `timestamp`，超 `cacheMaxAgeDay` 视为失效。
 *
 * ⚠️ **与银行的持久化层（IndexedDB，`AP`/`TP`/`DP`）的差别**：
 * 本项目只做内存层 —— 缓存随 Service Worker 生命周期存在，
 * **不跨浏览器重启**。这是有意取舍：
 * - 对比采集每组合都起**全新浏览器实例** ⇒ 内存层天然隔离，
 *   不会读到上一轮旧译文污染矩阵（F-038/F-039 的同源要求）；
 * - 若做持久化层，则 `FORCE=1` 重采必须绕过缓存，而本项目
 *   采集器不改（F-029 红线）⇒ 无法保证。
 * ⇒ 内存层是**真实生效**的复刻（同会话内重复文本会命中），
 *   不是空壳；持久化层登记为已知差异。
 *
 * 证据：`recovery-v1.34.4-unpack/wakaru-unpack/background/entry.js`
 * `42735-42748`（E9 / k9 / Hf）、`46165-46172`（maxAgeDay）、
 * `45360-45410`（读缓存）、`45663-45685`（写缓存）。
 */

const MAX_ENTRIES = 500
const DAY_MS = 24 * 60 * 60 * 1000

interface CacheEntry {
  translation: string
  timestamp: number
}

/** 全局缓存（每个 Service Worker 一份，与页面无关）。 */
const cache = new Map<string, CacheEntry>()

/**
 * 原版 `E9(e, from, r, n)`：构造缓存 key。
 *
 * ```js
 * let a = e.length >= 300 ? `${e.slice(0,200)+e.slice(-100)}|${String(e.length)}` : e;
 * return `${n}:${from}->${r}:${a}`;
 * ```
 */
export function cacheKey(text: string, from: string, to: string, service: string): string {
  const shortened =
    text.length >= 300 ? `${text.slice(0, 200)}${text.slice(-100)}|${String(text.length)}` : text
  return `${service}:${from}->${to}:${shortened}`
}

/** 读缓存；未命中 / 已过期返回 null（并清掉过期项）。 */
export function getCachedTranslation(key: string, maxAgeDay: number): string | null {
  const entry = cache.get(key)
  if (!entry) return null
  const maxAgeMs = Math.max(0, maxAgeDay) * DAY_MS
  if (maxAgeMs > 0 && Date.now() - entry.timestamp > maxAgeMs) {
    cache.delete(key)
    return null
  }
  return entry.translation
}

/** 写缓存（原版 `k9()`：500 条上限 + FIFO 淘汰 + 时间戳）。 */
export function setCachedTranslation(key: string, translation: string): void {
  if (!translation) return
  if (cache.size >= MAX_ENTRIES) {
    const oldest = cache.keys().next().value
    if (oldest !== undefined) cache.delete(oldest)
  }
  cache.set(key, { translation, timestamp: Date.now() })
}

/** 测试 / 重置用：清空缓存。 */
export function clearTranslationCache(): void {
  cache.clear()
}

/** 当前缓存条目数（取证 / 单测用）。 */
export function translationCacheSize(): number {
  return cache.size
}

/** 缓存译文的近似字节数（原版 More 抽屉显示「翻译缓存 (N Byte)」）。 */
export function translationCacheBytes(): number {
  let bytes = 0
  for (const entry of cache.values()) {
    bytes += entry.translation.length * 2 // UTF-16 近似
  }
  return bytes
}
