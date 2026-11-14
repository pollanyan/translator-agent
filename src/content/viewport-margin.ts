/**
 * 视口观察器的 rootMargin 与延迟渲染开关判定。
 *
 * 逐字复刻 v1.34.4 `content_main.js` @1798683-1799142 的四个纯函数：
 * ```js
 * function joe(e,t){
 *   if(t?.visibleObserverScreens)return t.visibleObserverScreens;
 *   if(t?.immediateTranslationTextCount){
 *     if(t.immediateTranslationTextCount>=5e3)return[1,0,3,0];
 *     if(t.immediateTranslationTextCount>=1e4)return[2,0,4,0];
 *     if(t.immediateTranslationTextCount==0)return[0,0,0,0]
 *   }
 *   return e.visibleObserverScreens||[0,0,2,0]
 * }
 * function zoe(e,t){
 *   return t?.deferredRenderRootMargin?t.deferredRenderRootMargin:
 *          e.deferredRenderRootMargin||"0% 0px 35% 0px"
 * }
 * function r5(e,t){
 *   return t?.enableDeferredRender===!1||e.enableDeferredRender===!1
 *     ?!1:(t?.enableDeferredRender===!0,!0)
 * }
 * function yge(e){return joe(e,e.rawUserConfig).map(n=>n*globalThis.innerHeight+"px").join(" ")}
 * ```
 *
 * **这里修掉一个长期的口径错误**：`yge()` 用的是 `innerHeight * n + "px"`
 * （**像素绝对值**），而本项目此前写 `'0px 0px 200% 0px'`。
 * IntersectionObserver 的百分比 rootMargin 一律按 **root 宽度**解析
 * （含 top/bottom），宽屏下 `200%` ≈ 3 倍视口高度以上 ⇒ 我方把原版
 * 根本不会入队的页脚段落也翻了（P3 页脚多译、P4 多译的直接成因之一）。
 *
 * ⚠️ `joe()` 里 `>=1e4` 与 `==0` 两个分支在原版是**不可达**的
 * （`>=5e3` 在前且外层要求 truthy）。逐字保留，不「顺手修正」——
 * 复刻的是原版行为，不是我们以为它应该有的行为。
 */

/** 合并后的配置里与视口有关的字段。 */
export interface ViewportConfig {
  visibleObserverScreens?: number[]
  deferredRenderRootMargin?: string
  enableDeferredRender?: boolean
}

/** `rawUserConfig` —— 用户显式覆盖过的字段（没覆盖就不传）。 */
export interface ViewportRawOverrides {
  visibleObserverScreens?: number[]
  immediateTranslationTextCount?: number
  deferredRenderRootMargin?: string
  enableDeferredRender?: boolean
}

export const DEFAULT_VISIBLE_SCREENS: readonly number[] = [0, 0, 2, 0]
export const DEFAULT_DEFERRED_ROOT_MARGIN = '0% 0px 35% 0px'

/** 原版 `joe()`。 */
export function resolveVisibleScreens(
  config: ViewportConfig,
  raw: ViewportRawOverrides = {},
): number[] {
  if (raw.visibleObserverScreens) return raw.visibleObserverScreens
  const count = raw.immediateTranslationTextCount
  if (count) {
    if (count >= 5000) return [1, 0, 3, 0]
    if (count >= 10000) return [2, 0, 4, 0]
    if (count === 0) return [0, 0, 0, 0]
  }
  return config.visibleObserverScreens ?? [...DEFAULT_VISIBLE_SCREENS]
}

/**
 * 原版 `yge()` —— `paragraphVisibleObserver` 的 rootMargin。
 *
 * 四个方向**全部**乘 `innerHeight`（原版如此，左右也没用 innerWidth）。
 * 传入 `innerHeight` 便于单测；浏览器里默认取 `globalThis.innerHeight`。
 */
export function visibleRootMargin(
  config: ViewportConfig,
  raw: ViewportRawOverrides = {},
  innerHeight: number = globalThis.innerHeight ?? 0,
): string {
  return resolveVisibleScreens(config, raw)
    .map((screens) => `${screens * innerHeight}px`)
    .join(' ')
}

/** 原版 `zoe()` —— 延迟渲染观察器的 rootMargin。 */
export function deferredRenderRootMargin(
  config: ViewportConfig,
  raw: ViewportRawOverrides = {},
): string {
  return (
    raw.deferredRenderRootMargin || config.deferredRenderRootMargin || DEFAULT_DEFERRED_ROOT_MARGIN
  )
}

/** 原版 `r5()` —— 只有显式 `false` 才禁用（raw 写 true 不改变结果）。 */
export function isDeferredRenderEnabled(
  config: ViewportConfig,
  raw: ViewportRawOverrides = {},
): boolean {
  if (raw.enableDeferredRender === false || config.enableDeferredRender === false) return false
  return true
}
