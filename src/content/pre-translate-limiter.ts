/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * 原版 `preTranslateLimiter` 的键表语义（More 抽屉 B4）。
 *
 * 出处：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js:19095-19106`
 * ```js
 * (e_rule.preTranslateLimiter?.keys || []).forEach((l)=>{
 *     let u = e_rule.preTranslateLimiter[`${l}.enableTranslate`];
 *     let c = e_rule.preTranslateLimiter[`${l}.selectors`] || [];
 *     if (u) {
 *         if (selectors.length) selectors = selectors.concat(c);
 *     } else {
 *         o.push(...c);
 *         selectors = selectors.filter((g)=>!c.includes(g));
 *     }
 * });
 * ```
 *
 * 只在**正文口径**（`translationArea: "main"`）生效；整页口径清空。
 *
 * ⚠️ **不可「优化」的细节**：`enableTranslate=true` 时，原版只在
 * `selectors` **非空**时才并入该 key 的选择器（照抄）。
 */
export function applyPreTranslateLimiter<T extends Record<string, unknown>>(
  rule: T,
  selectors: string[],
  excludeSelectors: string[],
): { selectors: string[]; excludeSelectors: string[] } {
  const limiter = rule.preTranslateLimiter as Record<string, unknown> | undefined
  if (!limiter) return { selectors, excludeSelectors }
  const keys = Array.isArray(limiter.keys) ? (limiter.keys as string[]) : []
  let outSelectors = [...selectors]
  const outExclude = [...excludeSelectors]
  for (const key of keys) {
    const enabled = limiter[`${key}.enableTranslate`] === true
    const value = limiter[`${key}.selectors`]
    const sels = Array.isArray(value) ? (value as string[]) : []
    if (enabled) {
      // 原版：`if (selectors.length) selectors = selectors.concat(c)`
      if (outSelectors.length) outSelectors = outSelectors.concat(sels)
    } else {
      outExclude.push(...sels)
      outSelectors = outSelectors.filter((selector) => !sels.includes(selector))
    }
  }
  return { selectors: outSelectors, excludeSelectors: outExclude }
}
