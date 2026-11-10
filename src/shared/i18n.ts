/**
 * 扩展级界面文案读取（Chrome MV3 `chrome.i18n`）。
 *
 * 原插件 v1.34.4：`default_locale=en` + `_locales/` 22 语言，manifest 的
 * name/description、commands 描述与右键菜单标题全部走 `__MSG_*__` /
 * `chrome.i18n.getMessage()`。本项目此前全为硬编码中文，界面语言为 0 实现。
 *
 * 这里保留一个中文 fallback：① 非扩展环境（单测 / node 工具）没有 `chrome`；
 * ② 某个 locale 缺键时 Chrome 会返回空串，此时显示默认文案优于空白。
 */
type ChromeI18n = { i18n?: { getMessage?: (key: string) => string } }

export function getMessage(key: string, fallback: string): string {
  const api = (globalThis as { chrome?: ChromeI18n }).chrome
  try {
    return api?.i18n?.getMessage?.(key) || fallback
  } catch {
    return fallback
  }
}
