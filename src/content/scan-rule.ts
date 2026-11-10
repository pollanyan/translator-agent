/**
 * 整页 `body` 口径下的排除规则放宽（原版 @1655295 / @1656326）。
 *
 * ```js
 * state.translationArea==="body" && (
 *   rule.excludeTags = rule.excludeTags.filter(
 *     re => !rule.bodyTranslateTags.includes(re) && !rule.forceTranslateTags.includes(re)),
 *   config.generalRule.additionalExcludeSelectors =
 *     config.generalRule.additionalExcludeSelectors.filter(re => re !== ".btn")
 * )
 * ```
 *
 * 出厂 `excludeTags` 不含 FOOTER/ASIDE/BUTTON/NAV，故默认零差异；
 * **站点规则覆盖 excludeTags 时**才体现（此时整页口径必须放行这些标签）。
 * 抽成纯函数是为了可单测，不需要在测试里 import 整个 content script。
 */

/** 整页口径：放行 bodyTranslateTags / forceTranslateTags 命中的排除标签。 */
export function excludeTagsForArea(
  excludeTags: readonly string[],
  bodyTranslateTags: readonly string[],
  forceTranslateTags: readonly string[],
  area: 'body' | 'main',
): string[] {
  if (area !== 'body') return [...excludeTags]
  return excludeTags.filter(
    (tag) => !bodyTranslateTags.includes(tag) && !forceTranslateTags.includes(tag),
  )
}

/** 整页口径：移除 `.btn` 排除项（按钮照译）。 */
export function additionalExcludeSelectorsForArea(
  selectors: readonly string[],
  area: 'body' | 'main',
): string[] {
  if (area !== 'body') return [...selectors]
  return selectors.filter((selector) => selector !== '.btn')
}
