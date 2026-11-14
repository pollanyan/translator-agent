/**
 * UI 文案入口（popup / options 共用）。
 *
 * 2026-11-13 改造：此前两个页面约 174 条中文文案硬编码在 HTML 与入口 TS 里，
 * 只跟随不了浏览器语言。现在统一走 Chrome 扩展 i18n：
 *   - 静态文案在 HTML 上标 `data-i18n*` 属性，由 `applyI18n()` 在入口初始化时替换；
 *     属性保留原中文作为**无扩展环境 / 首屏 fallback**，getMessage 返回空时不覆盖。
 *   - 动态文案在 TS 里用 `t(key, ...args)`，`{1}..{9}` 为本脚本自定义的占位符。
 *     不能用 `$1..$9`：Chrome 会把它当原生 substitutions 消费掉，
 *     `getMessage(key)` 未传参时占位符直接变空串（真浏览器实测丢参数）。
 *     文案源 `tools/i18n-source.json` 仍写 `$N`，由 `sync-locales.mjs`
 *     在派生 messages.json 时转成 `{N}`，Chrome 不处理这个标记。
 *
 * 文案源是 `tools/i18n-source.json`（本项目自有的中/英两套），由
 * `scripts/sync-locales.mjs` 派生 22 份 `_locales/<locale>/messages.json`。
 * 原插件的 `locales.json`（4.18 MB 第三方素材）按 SPEC §A.1/§A.5 **不搬运**。
 *
 * 约束：本文件不得 import 含 zod 的模块（DESIGN §11.2），保持零运行时依赖。
 */

import { getMessage } from '../shared/i18n.ts'

/** 空串表示当前 locale 没这条文案（此时保留 HTML 中文 fallback / 返回键名）。 */
function rawMessage(key: string): string {
  return getMessage(key, '')
}

/**
 * 读取一条文案并替换 `{1}..{9}` 占位符。
 * 未查到时返回键名（便于开发期发现死键）；静态 HTML 不走这里，见 `applyI18n`。
 */
export function t(key: string, ...args: readonly unknown[]): string {
  const raw = rawMessage(key)
  if (!raw) return key
  if (args.length === 0) return raw
  return raw.replace(/\{([1-9])\}/g, (_match, digit: string) => {
    const index = Number(digit) - 1
    // 与原模板字符串 `${value}` 完全一致：undefined 渲染成 "undefined"，
    // 不用空串悄悄改变可观察行为（复刻期铁律）。
    return index < args.length ? String(args[index]) : ''
  })
}

/** 一个元素上可同时带多种文案属性（例如 button 的正文 + title）。 */
const ATTR_TARGETS = [
  ['data-i18n', 'text'],
  ['data-i18n-html', 'html'],
  ['data-i18n-title', 'title'],
  ['data-i18n-placeholder', 'placeholder'],
  ['data-i18n-aria-label', 'aria-label'],
] as const

/**
 * 把文档里所有 `data-i18n*` 标记替换成当前语言文案。
 * 幂等：getMessage 返回空时跳过，保留 HTML 里的中文 fallback。
 */
export function applyI18n(root: ParentNode = document): number {
  let applied = 0
  for (const element of Array.from(
    root.querySelectorAll<HTMLElement>(
      '[data-i18n], [data-i18n-html], [data-i18n-title], [data-i18n-placeholder], [data-i18n-aria-label]',
    ),
  )) {
    for (const [attribute, target] of ATTR_TARGETS) {
      const key = element.getAttribute(attribute)
      if (!key) continue
      const message = rawMessage(key)
      if (!message) continue
      switch (target) {
        case 'text':
          element.textContent = message
          break
        case 'html':
          element.innerHTML = message
          break
        case 'title':
          element.title = message
          break
        case 'placeholder':
          element.setAttribute('placeholder', message)
          break
        case 'aria-label':
          element.setAttribute('aria-label', message)
          break
      }
      applied += 1
    }
  }
  return applied
}
