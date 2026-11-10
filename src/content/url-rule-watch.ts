/**
 * SPA URL 变化 → 站点规则重匹配（原版 `KQe()` @2373028 / `Tge()` @2373352 /
 * `rYe()` @2383492 / `zC()` @1373240）。
 *
 * 原版逻辑（逐字走读本机 v1.34.4 `content_main.js`）：
 * ```js
 * KQe(e): t=location.href; n=t.split("#")[0]; r=e.currentUrl.split("#")[0];
 *         X6(t); e.currentUrl=t; return r!=n                  // hash 变化不算换页
 * Tge(e,t): KQe(e)
 *   ? !n.enableSiteAutoTranslate && e.translateState!="original"
 *       ? (Uc(), !0)                                          // 关闭站点自动翻译 ⇒ 还原
 *       : !!(await rYe(e) || (pge(e,t), n.mutationConfig.enableUrlChange && ZQe(e)))
 *   : !1
 * rYe(e): if(!t.urlChangeUpdateRule) return !1
 *         r = await Ex(e.currentUrl)                         // background 重匹配规则
 *         if(n.rule.id != r?.id) {
 *           Uc(!1); n.rule = bm(generalRule, r) ...;        // 合并新规则
 *           await zC("updateRuleByUrlChange", t.mutationChangeDelay||50);
 *           ro("Translated"); o=fge(n); n.filterRule=Si(n,!0); mge(o); return !0
 *         }
 *         return !1
 * ```
 *
 * 本项目一次可命中多条站点规则，用「有序 id 序列」代替单条 `rule.id`
 * 作为规则指纹；`translatePage()` 等价 `fge()` + `mge()`（会话重建），
 * `loadSettings()` 等价 `bm()`（按新 URL 重新合并规则）。
 *
 * 纯函数独立成文件，便于单测；DOM / chrome API 副作用留在 `content/index.ts`。
 */

/** 原版 `split("#")[0]`：仅 hash 变化不算换页。 */
export function stripUrlHash(url: string): string {
  return url.split('#')[0]
}

/** 原版 `KQe()` 的判定部分（`currentUrl` 的更新由调用方无条件执行）。 */
export function isUrlChanged(previousUrl: string, currentUrl: string): boolean {
  return stripUrlHash(previousUrl) !== stripUrlHash(currentUrl)
}

/** 规则指纹比较：原版比较 `n.rule.id != r?.id`，本项目比较有序 id 序列。 */
export function sameRuleIds(
  previous: readonly string[],
  current: readonly string[],
): boolean {
  return (
    previous.length === current.length &&
    previous.every((id, index) => id === current[index])
  )
}

export type UrlChangeAction =
  /** 不换页 / 规则未变 / 开关关闭 ⇒ 走普通动态重扫。 */
  | 'none'
  /** 原版 `Uc()`：还原原文，不重建会话。 */
  | 'reset'
  /** 原版 `rYe()`：合并新规则后重建翻译会话。 */
  | 'restart'

export interface UrlChangeRuleConfig {
  urlChangeUpdateRule: boolean
  enableSiteAutoTranslate: boolean
}

export function decideUrlChangeAction(input: {
  urlChanged: boolean
  previousRuleIds: readonly string[]
  currentRuleIds: readonly string[]
  config: UrlChangeRuleConfig
  /** 页面上是否已有译文（原版 `translateState != "original"`）。 */
  hasTranslation: boolean
}): UrlChangeAction {
  if (!input.urlChanged) return 'none'
  // 这一支在 `rYe()` 之前，优先于 urlChangeUpdateRule（原版 Tge 的短路）。
  if (!input.config.enableSiteAutoTranslate && input.hasTranslation) return 'reset'
  if (!input.config.urlChangeUpdateRule) return 'none'
  return sameRuleIds(input.previousRuleIds, input.currentRuleIds) ? 'none' : 'restart'
}

/** 原版 `zC("updateRuleByUrlChange", t.mutationChangeDelay || 50)`。 */
export function urlChangeDebounceMs(mutationChangeDelay: number | undefined): number {
  return mutationChangeDelay || 50
}
