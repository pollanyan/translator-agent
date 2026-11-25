/**
 * 层 ① 内置样式的构建期内联占位符。
 *
 * 原版把 `styles/inject.css` 的**内容**打进设置页 bundle
 * （`dn()["inject.css"]`，见 `options-entry-auto/entry.js:29696` 的 `oX()`），
 * 运行时从这段**源码文本**里正则取主题变量的默认值。
 *
 * 本项目同样在构建期把 CSS 文本内联（`scripts/build.mjs` 的 esbuild `define`
 * `__DEFAULT_INJECT_CSS__`），单测 / 未构建环境下为 `undefined` ⇒ 空串。
 */
declare const __DEFAULT_INJECT_CSS__: string | undefined

/** 层 ① 内置样式文本（构建期内联）。 */
export function defaultInjectCss(): string {
  return typeof __DEFAULT_INJECT_CSS__ === 'string' ? __DEFAULT_INJECT_CSS__ : ''
}
