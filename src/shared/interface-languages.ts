/**
 * 界面语言（`interfaceLanguage`）的可选列表与 `_locales` 目录名映射。
 *
 * 原版逐字证据：
 * - 列表 = `options/OM.js` 导出的 `wv`（22 项，顺序照抄）：
 *   ```js
 *   wv = ["zh-CN","zh-TW","zh-HK","en","ja","ar","de","es","fa","fr","he","hi",
 *          "hu","it","ru","ko","pt-PT","pt-BR","tr","id","th","vi"];
 *   ```
 *   使用点 `options/entry.js:36446`：
 *   `Xl(wv, 3, config.interfaceLanguage, recentInterfaceLangs, { priorityLanguages: ["en", config.interfaceLanguage], recentLanguageLimit: 5 })`
 *   ⇒ 列表 = 22 项，排序时「en」与当前界面语言优先、最近使用限 5 条。
 * - 未配置时取浏览器界面语言：`background/KC.js:1692-1698`
 *   （`if (!g.interfaceLanguage) { g.interfaceLanguage = await getBrowserInterfaceLanguage(); }`）。
 *
 * 我们自己的 `_locales/<dir>` 目录名用**下划线**（Chrome 要求 `pt_BR` 这种形式），
 * 与原版的语言码（`pt-BR`）差一个分隔符 ⇒ 这里做一次映射。
 */

/** 原版「界面语言」可选列表（22 项，顺序 = 原版 `wv`）。 */
export const INTERFACE_LANGUAGES: readonly string[] = [
  'zh-CN',
  'zh-TW',
  'zh-HK',
  'en',
  'ja',
  'ar',
  'de',
  'es',
  'fa',
  'fr',
  'he',
  'hi',
  'hu',
  'it',
  'ru',
  'ko',
  'pt-PT',
  'pt-BR',
  'tr',
  'id',
  'th',
  'vi',
]

/**
 * 语言码 → 我们 `_locales/` 下的目录名。
 *
 * `zh-CN` → `zh_CN`、`pt-PT` → `pt_PT`（Chrome 的 `_locales` 目录名用下划线）。
 */
export function interfaceLocaleDir(code: string): string {
  return code.replace(/-/g, '_')
}

/** 语言码是否在原版的可选列表里。 */
export function isInterfaceLanguage(code: string): boolean {
  return INTERFACE_LANGUAGES.includes(code)
}
