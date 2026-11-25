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
import { interfaceLocaleDir } from '../shared/interface-languages.ts'

/**
 * 运行时文案覆盖表（原版 `config.interfaceLanguage` 的等价物）。
 *
 * 原版证据：`options/entry.js:204076` 附近 —— 原版把自带 `locales.json` 拉下来，
 * 用 `tb = o.interfaceLanguage` 决定面板文案语言 ⇒ 面板语言**由配置决定**，
 * 与浏览器界面语言无关（未配置时才回落到浏览器界面语言，
 * `background/KC.js:1692-1698`）。
 *
 * 我们用 Chrome 的 `_locales/<dir>/messages.json` 做同一件事：
 * 覆盖表非空时 `t()` / `applyI18n()` 优先取覆盖表里的文案。
 *
 * ⚠️ **有意差异**：manifest 级文案（扩展名称、右键菜单标题）由浏览器决定，
 * Chrome 不允许运行时改 ⇒ 覆盖只影响**扩展页面内**的自有文案。
 */
let overrideMessages: Map<string, string> | null = null

/** 设置（或清空）运行时文案覆盖表。传 `null` ⇒ 回到浏览器界面语言。 */
export function setUiMessageOverride(messages: Map<string, string> | null): void {
  overrideMessages = messages
}

/**
 * 载入指定语言的 `_locales/<dir>/messages.json` 作为覆盖表。
 *
 * @param locale 语言码（如 `zh-CN` / `pt-BR`）⇒ 目录名走 `interfaceLocaleDir()`。
 * @returns 是否载入成功（失败时保持原覆盖表不变）。
 */
export async function loadUiLocale(locale: string): Promise<boolean> {
  try {
    const url = chrome.runtime.getURL(`_locales/${interfaceLocaleDir(locale)}/messages.json`)
    const response = await fetch(url)
    if (!response.ok) return false
    const raw = (await response.json()) as Record<string, { message?: unknown }>
    const messages = new Map<string, string>()
    for (const [key, value] of Object.entries(raw)) {
      if (value && typeof value.message === 'string') messages.set(key, value.message)
    }
    overrideMessages = messages
    return true
  } catch {
    return false
  }
}

/** 空串表示当前 locale 没这条文案（此时保留 HTML 中文 fallback / 返回键名）。 */
function rawMessage(key: string): string {
  const override = overrideMessages?.get(key)
  if (override !== undefined) return override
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
