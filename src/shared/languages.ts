/**
 * 语言代码 → 显示名（共享）。
 *
 * 用途：popup 的语言下拉 + **右键菜单的动态标题**（原版
 * `browser.toggleTranslatePage` = 「翻译为{targetLanguage}」，
 * 见原版 locales.json zh-CN）。
 *
 * ⚠️ 右键菜单在 **Service Worker** 里渲染，不能用 popup 的 i18n 通道
 * （`chrome.i18n` 在 SW 里可用，但本项目的 UI 文案键在 `_locales` 里是
 * `ui_*`；这里用固定中英文映射，避免 popup 与 SW 两套文案不一致）。
 */

export interface LanguageEntry {
  code: string
  /** 中文名（菜单标题用，界面上显示中文最直观）。 */
  zh: string
  /** 英文名。 */
  en: string
}

/** 支持的语言列表（顺序与 popup 下拉一致）。 */
export const LANGUAGES: readonly LanguageEntry[] = Object.freeze([
  { code: 'zh-CN', zh: '简体中文', en: 'Simplified Chinese' },
  { code: 'zh-TW', zh: '繁體中文', en: 'Traditional Chinese' },
  { code: 'en', zh: '英语', en: 'English' },
  { code: 'ja', zh: '日语', en: 'Japanese' },
  { code: 'ko', zh: '韩语', en: 'Korean' },
  { code: 'fr', zh: '法语', en: 'French' },
  { code: 'de', zh: '德语', en: 'German' },
  { code: 'es', zh: '西班牙语', en: 'Spanish' },
  { code: 'ru', zh: '俄语', en: 'Russian' },
  { code: 'pt', zh: '葡萄牙语', en: 'Portuguese' },
  { code: 'it', zh: '意大利语', en: 'Italian' },
  { code: 'ar', zh: '阿拉伯语', en: 'Arabic' },
])

/**
 * 取语言的显示名。
 *
 * @param code 语言代码（如 `zh-CN`）
 * @param locale 'zh' | 'en'
 */
export function languageName(code: string, locale: 'zh' | 'en' = 'zh'): string {
  const entry = LANGUAGES.find((l) => l.code === code)
  if (entry) return locale === 'zh' ? entry.zh : entry.en
  // 未知代码：原样返回（不猜）
  return code
}
