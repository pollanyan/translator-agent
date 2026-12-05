/**
 * 「同语言不译」toast —— 已并入通用 toast 通道（`toast.ts`）。
 *
 * 本文件只做转发，保留原导出名与调用点（`src/content/index.ts` 的
 * `showSameLangToast(...)`）不变。新代码请直接用 `toast.ts` 的 `showToast()`。
 *
 * 背景：原版 `showToast` 是多类型通道（`sameLang` / `aiTranslated` / `usageLimit` …），
 * 此前的单用途实现无法承载第二种提示 ⇒ 已泛化为 `toast.ts`。
 */

export { sameLangToastMessage, showSameLangToast, showToast, type ToastKind } from './toast.ts'
