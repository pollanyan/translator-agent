/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * 译文字体清单（原版顶层 `translationFonts`）。
 *
 * **原版逐字证据**（`recovery-v1.34.4-unpack/`）：
 * - 出厂配置：`original-default-config.json` 顶层键 `translationFonts`（**79 项**），
 *   同层还有 `selectTranslationFont`（出厂空串 = 跟随网页字体）。
 * - 消费点：`options-entry-auto/entry.js:37785` `WNe({config, isOpen})`：
 *   ```js
 *   let g = config.translationFonts.filter((p)=>jm(p, `${t("sampleTargetText").charAt(0)}a`));
 *   if (g.length) { g.unshift("none"); }
 *   i(g);
 *   ```
 *   ⇒ **只列出本机实际装了的字体**（判定见 `src/shared/font-support.ts`），
 *   列表非空时把「无」（= `defaultValue` = 空串 = 跟随网页字体）插到最前。
 * - 选项文案：`options-entry-auto/entry.js:37828` 附近
 *   `let p = t(`font.${g}`); if (p.startsWith("font.")) { p = g; }`
 *   ⇒ 有本地化名就用本地化名，没有就用字体名本身。
 *
 * 字体名是系统字体的通用名称（与 `src/shared/languages.ts` 的语言名同性质），
 * 不含任何第三方素材。
 */

/** 原版出厂 `translationFonts`（79 项，逐条照抄）。 */
export const TRANSLATION_FONTS: readonly string[] = [
  'Microsoft YaHei',
  'SimSun',
  'NSimSun',
  'SimHei',
  'Microsoft JhengHei',
  'KaiTi',
  'FangSong',
  'PingFang SC',
  'STHeiti',
  'STKaiti',
  'STSong',
  'STFangsong',
  'STZhongsong',
  'STHupo',
  'STXinwei',
  'STLiti',
  'STXingkai',
  'Hiragino Sans GB',
  'Lantinghei SC',
  'Hanzipen SC',
  'Hannotate SC',
  'Songti SC',
  'Wawati SC',
  'Weibei SC',
  'Xingkai SC',
  'Yapi SC',
  'Yuanti SC',
  'Arial Unicode MS',
  'MingLiU-ExtB',
  'Malgun Gothic',
  'Arial',
  'Calibri',
  'Cambria',
  'Candara',
  'Consolas',
  'Constantia',
  'Corbel',
  'Courier New',
  'Georgia',
  'Lucida Console',
  'MingLiU',
  'PMingLiU',
  'MingLiU_HKSCS',
  'Meiryo',
  'MS Gothic',
  'MS PGothic',
  'MS UI Gothic',
  'MS Mincho',
  'MS PMincho',
  'Segoe UI',
  'Segoe UI Symbol',
  'Tahoma',
  'Times New Roman',
  'Trebuchet MS',
  'Verdana',
  'Gulim',
  'Dotum',
  'Batang',
  'Gungsuh',
  'San Francisco',
  'Helvetica Neue',
  'Hiragino Mincho ProN',
  'Hiragino Kaku Gothic ProN',
  'Yu Gothic',
  'Yu Mincho',
  'Geeza Pro',
  'Al Nile',
  'Tehran',
  'Devanagari MT',
  'Kohinoor Devanagari',
  'Apple SD Gothic Neo',
  'Nanum Gothic',
  'Source Han Serif',
  'Source Han Sans CN',
  'Source Han Sans',
  'Noto Sans SC',
  'Ubuntu Mono',
  'Inconsolata',
  'Source Code Pro',
]

/**
 * 字体的中文名（原版 `locales.json` 的 `font.*` 共 31 条；这里只保留
 * 「中文界面下会用到的通用译名」，其余字体沿用原版的 fallback = 字体名本身）。
 */
export const FONT_LABELS_ZH: Readonly<Record<string, string>> = {
  'Microsoft YaHei': '微软雅黑',
  SimSun: '宋体',
  NSimSun: '新宋体',
  'Microsoft JhengHei': '微软正黑体',
  'Source Han Serif': '思源宋体',
  'Source Han Sans': '思源黑体',
  'Source Han Sans CN': '思源黑体',
  'Noto Sans SC': '思源黑体简体',
  KaiTi: '楷体',
  FangSong: '仿宋',
  'PingFang SC': '苹方',
  STHeiti: '华文黑体',
  STKaiti: '华文楷体',
  STSong: '华文宋体',
  STFangsong: '华文仿宋',
  STZhongsong: '华文中宋',
  STHupo: '华文琥珀',
  STXinwei: '华文新魏',
  STLiti: '华文隶书',
  STXingkai: '华文行楷',
  'Hiragino Sans GB': '冬青黑体',
  'Lantinghei SC': '兰亭黑',
  'Hanzipen SC': '汉仪翩翩体',
  'Hannotate SC': '汉仪注黑',
  'Songti SC': '宋体',
  'Wawati SC': '娃娃体',
  'Weibei SC': '魏碑',
  'Xingkai SC': '行楷',
  'Yapi SC': '雅痞',
  'Yuanti SC': '圆体',
}

/** 「无」条目（原版 `font.none`）—— 值为空串 = 跟随网页字体（`defaultValue`）。 */
export const FONT_NONE_VALUE = ''

/** 选项显示名（原版 `t('font.<name>')`，无本地化名时用字体名本身）。 */
export function fontDisplayName(name: string, uiLanguage: string): string {
  if (name === 'none') {
    return uiLanguage.toLowerCase().startsWith('zh') ? '无' : 'None'
  }
  if (uiLanguage.toLowerCase().startsWith('zh')) {
    return FONT_LABELS_ZH[name] ?? name
  }
  return name
}
