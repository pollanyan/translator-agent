/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * 字体支持性判定（原版 `jm()` / `tae()`）。
 *
 * **原版逐字证据**（`recovery-v1.34.4-unpack/wakaru-unpack/options-entry-auto/entry.js:34000`）：
 * ```js
 * const QP = "Arial";
 * const jm = (e, t = "at")=>{
 *     try {
 *         if (typeof e !== "string" || !document.createElement("canvas").getContext("2d")) {
 *             return false;
 *         }
 *         if (e.toLowerCase() === QP.toLowerCase()) {
 *             return true;
 *         }
 *         return tae(QP, t).join("") !== tae(e, t).join("");
 *     } catch  {
 *         return false;
 *     }
 * };
 * function tae(e, t) {
 *     let n = t.length * 12;
 *     let r = 20;
 *     let i = new Date().getTime();
 *     let o = document.createElement("canvas");
 *     let a = o.getContext("2d");
 *     if (!a) { return []; }
 *     o.width = n;
 *     o.height = r;
 *     a.textAlign = "center";
 *     a.fillStyle = "black";
 *     a.textBaseline = "middle";
 *     a.clearRect(0, 0, n, r);
 *     a.font = `12px ${e}, ${QP}`;
 *     a.fillText(t, n / 2, r / 2);
 *     let data = a.getImageData(0, 0, n, r).data;
 *     return Array.from(data).filter((u)=>u !== 0);
 * }
 * ```
 *
 * 语义：**用该字体渲染样本文字的像素 ≠ 用 Arial（兜底字体）渲染的像素** ⇒ 该字体确实装了。
 */

/** 兜底字体（原版 `QP`）。 */
export const FALLBACK_FONT = 'Arial'

/**
 * ⚠️ 2026-12-09（F-343 续）：**必须缓存**。
 *
 * CPU profile 实测（真机 Edge，`loadGeneral()` 期间）：
 *   `getImageData` **88.3ms**（native，占整个 119ms 长任务的 74%），
 *   来源是 `buildFontItems()` → 26 × `isFontSupported()` → 每个再算 26 次
 *   `renderPixels(FALLBACK_FONT, 'at')` + 1 次自身字体 ⇒ **52 次 `getImageData`**。
 *
 * 兜底字体的像素对 26 次调用是完全相同的常量；每个字体的 `isFontSupported`
 * 在同一浏览器会话内也不会变（装字体要重启）。缓存后重置路径上直接是 0 次。
 *
 * 语义不变：仍是「渲染像素比对」（原版 `jm()` / `tae()` 的算法），
 * 只是不再重复算同一份数据。
 */
const pixelCache = new Map<string, number[]>()
const supportCache = new Map<string, boolean>()

/**
 * 清空缓存（**只给单测用**）。
 *
 * 生产环境不需要：字体装了要重启浏览器，同一会话内结果恒定。
 * 但单测会在同一个进程里 stub 出不同的 canvas 行为，必须能重置，
 * 否则前一个用例的 `SimSun → true` 会污染后一个期望 `false` 的用例。
 */
export function resetFontCaches(): void {
  pixelCache.clear()
  supportCache.clear()
}

/** 渲染样本文字并返回非零像素（原版 `tae`）。 */
function renderPixels(font: string, sample: string): number[] {
  const cacheKey = `${font}\u0000${sample}`
  const cached = pixelCache.get(cacheKey)
  if (cached) return cached
  const result = renderPixelsUncached(font, sample)
  pixelCache.set(cacheKey, result)
  return result
}

function renderPixelsUncached(font: string, sample: string): number[] {
  const width = sample.length * 12
  const height = 20
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) return []
  canvas.width = width
  canvas.height = height
  ctx.textAlign = 'center'
  ctx.fillStyle = 'black'
  ctx.textBaseline = 'middle'
  ctx.clearRect(0, 0, width, height)
  ctx.font = `12px ${font}, ${FALLBACK_FONT}`
  ctx.fillText(sample, width / 2, height / 2)
  const data = ctx.getImageData(0, 0, width, height).data
  return Array.from(data).filter((value) => value !== 0)
}

/**
 * 字体是否被本机支持（原版 `jm`）。
 *
 * ⚠️ 无 canvas 2D 上下文时返回 **false**（与原版一致）⇒ 例如 jsdom 单测里
 * 字体清单会是空的，这正是原版在无 canvas 环境下的行为。
 */
export function isFontSupported(font: string, sample = 'at'): boolean {
  const cacheKey = `${font}\u0000${sample}`
  const cached = supportCache.get(cacheKey)
  if (cached !== undefined) return cached
  let result = false
  try {
    if (typeof font !== 'string') {
      supportCache.set(cacheKey, false)
      return false
    }
    if (!document.createElement('canvas').getContext('2d')) {
      supportCache.set(cacheKey, false)
      return false
    }
    if (font.toLowerCase() === FALLBACK_FONT.toLowerCase()) {
      supportCache.set(cacheKey, true)
      return true
    }
    result = renderPixels(FALLBACK_FONT, sample).join('') !== renderPixels(font, sample).join('')
  } catch {
    result = false
  }
  supportCache.set(cacheKey, result)
  return result
}
