/**
 * 动态重扫（MutationObserver）的「按规则忽略」判定。
 *
 * 证据：本机 v1.34.4 `content_main.js` @2374143
 * ```js
 * ... || n.mutationObserverLimitTargetSelectors.length>0 &&
 *        !_s(e.target,n.mutationObserverLimitTargetSelectors) ||
 *      n.mutationExcludeSelectors.length>0 &&
 *        (_s(t,n.mutationExcludeSelectors) || _b(t,n.mutationExcludeSelectors)))
 *   return !0;                       // 忽略这个 mutation
 * let i = r.excludeSelectors.filter(o => ![".notranslate","[translate=no]"].includes(o));
 * return !!(i.length>0 && (_s(t,i) || _b(t,i)))
 * ```
 * 即除了「忽略自己插入的译文元素」，原版还会用
 * `mutationExcludeSelectors` 与 `excludeSelectors`（**排除**
 * `.notranslate` / `[translate=no]` 两条，因为这两条是内容级不译、
 * 不代表容器不该被观察）来忽略命中节点。
 *
 * 复刻期此前只实现了「忽略自有译文元素」⇒ 被站点规则排除的容器里
 * 动态插入的内容仍会被重扫并翻译，构成一类稳定的「多译」。
 *
 * 801 条站点规则里 `mutationExcludeSelectors` 有 **126 处**覆盖，
 * 是站点适配中最高频的字段（见 `docs/process/CODE-PARITY.md` §7）。
 *
 * ⚠️ **两条独立链路，不可合并**（2026-11-08 按 1.34.4 出厂配置定案）：
 * | 字段 | 原版消费点 | 判定方向 | 出厂值 |
 * |---|---|---|---|
 * | `mutationExcludeSelectors` | `XQe()` @2374139 | `_s(t)\|\|_b(t)` = 自身/**祖先** | 11 项 |
 * | `mutationExcludeContainsSelectors` | `vge()` @2378730 | `ece(B)` = 自身/**后代** | 14 项 |
 *
 * `ece` @2223499 = `t.some(n => e.matches(n) \|\| e.querySelector(n) !== null)`。
 * 含选择器里有一条 `body`：若误并入 `closest` 链，`closest('body')` 对
 * 几乎所有节点恒真 ⇒ 动态重扫彻底失效。故新增独立函数
 * `isMutationRootExcludedByContains()`，只作用于新增/删除的子树根节点。
 */

/** 原版在动态重扫里**特意排除**的两条内容级选择器。 */
const CONTENT_LEVEL_EXCLUDES = new Set(['.notranslate', '[translate=no]'])

/**
 * 构造动态重扫用的忽略选择器集合。
 *
 * @param mutationExcludes `generalRule.mutationExcludeSelectors`（**只此一个**；
 *                         `mutationExcludeContainsSelectors` 走下方独立判定）
 * @param ruleExcludes     当前生效的 `generalRule.excludeSelectors`（已合并站点规则）
 */
export function buildMutationIgnoreSelectors(
  mutationExcludes: readonly string[] | undefined,
  ruleExcludes: readonly string[] | undefined,
): string[] {
  const fromRule = (ruleExcludes ?? []).filter((s) => !CONTENT_LEVEL_EXCLUDES.has(s))
  // 去重，避免同一选择器反复 matches/closest
  return [...new Set([...(mutationExcludes ?? []), ...fromRule])]
}

/**
 * 节点（或其祖先）是否命中忽略选择器 ⇒ 该 mutation 不应触发重扫。
 *
 * `_s(t, selectors)` = 自身匹配；`_b(t, selectors)` = 祖先链匹配，
 * 这里用 `element.closest()` 一并覆盖。非法选择器（站点规则可能带扩展语法）
 * 直接跳过，不让一条坏规则毁掉整个观察器。
 */
export function isMutationIgnoredByRule(node: Node, selectors: readonly string[]): boolean {
  if (node.nodeType !== 1 || selectors.length === 0) return false
  const element = node as Element
  for (const selector of selectors) {
    if (!selector) continue
    try {
      if (element.matches(selector) || element.closest(selector) !== null) return true
    } catch {
      // 忽略非法选择器
    }
  }
  return false
}

/**
 * 原版 `ece()` @2223499 / `vge()` @2378730：动态 root 自身或**后代**命中
 * `mutationExcludeContainsSelectors` ⇒ 丢弃整个 root，不重扫。
 *
 * ```js
 * return t.some(n => { try { return e.matches(n) || e.querySelector(n) !== null }
 *                      catch { return !1 } })
 * ```
 *
 * 注意与 `isMutationIgnoredByRule()` 的方向差异：那边查**祖先**（closest），
 * 这边查**后代**（querySelector）。原版 `vge()` 把这个判定作用于 root 集合
 * `i`；本项目没有独立 root 集合，等价作用于 mutation 的 added/removed 子树。
 * `body` 那条因此只在「新增节点自身就是 body 或其内部含 body」时命中
 * （实践中不会发生），不会像 `closest('body')` 那样误伤所有变化。
 */
export function isMutationRootExcludedByContains(
  root: Node,
  selectors: readonly string[],
): boolean {
  if (root.nodeType !== 1 || selectors.length === 0) return false
  const element = root as Element
  for (const selector of selectors) {
    if (!selector) continue
    try {
      if (element.matches(selector) || element.querySelector(selector) !== null) return true
    } catch {
      // 忽略非法选择器
    }
  }
  return false
}
