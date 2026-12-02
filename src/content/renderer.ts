/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * 译文 DOM 构造。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js
 *       （`MN` 类名组装、`_p` 主题类名、`kN` HTML 结构）
 *       recovery-v1.34.4-unpack/wakaru-unpack/content_main/Se.js:195-320（常量表）
 * 参见 docs/delivery/DESIGN.md §12.1、§12.2。
 *
 * **这是复刻的核心契约**：三层结构、类名、`smart` 前缀语义、
 * `&#160;&#160;` 占位都必须与原版一致，否则对比测试的「落点差异」指标会全红。
 */

import {
  BLOCK_WRAPPER,
  EFFECT_ATTR,
  INLINE_WRAPPER,
  PRE_WHITESPACE,
  TARGET_INNER,
  AGENT_MARK_ATTR,
  TARGET_WRAPPER,
} from '../shared/constants.ts'

/** 构造译文所需的参数（对应原版 `kN` 的入参）。 */
export interface RenderOptions {
  /** 译文容器标签。原版 `targetWrapperTag`，默认 `font`。 */
  targetWrapperTag: string
  /** 译文类名列表（原版 `classList`）。 */
  classList: string[]
  /** 译文正文类名列表（原版 `innerClassList`）。 */
  innerClassList: string[]
  /** 译文 HTML（原版 `html`，可能含占位符还原后的富文本）。 */
  html: string
  /** 是否行内（原版 `inline`）。 */
  inline: boolean
  /** 前缀策略（原版 `wrapperPrefix`）。 */
  wrapperPrefix: string
  /** 后缀策略（原版 `wrapperSuffix`）。 */
  wrapperSuffix: string
  /** 译文位置（原版 `translationPosition`）。 */
  translationPosition: 'before' | 'after'
  /** 翻译模式（原版 `translationMode`）。 */
  translationMode: 'dual' | 'translation'
  /** 译文块的额外样式（原版 `translationBlockStyle`）。 */
  translationBlockStyle?: string
}

/**
 * 组装**最外层 wrapper**（原版 `Rt` 层）。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js
 * ```js
 * let targetWrapper = document.createElement(ctx.rule.targetWrapperTag);
 * targetWrapper.classList.add("notranslate", Rt, ...r?.extraClasses || []);
 * zr(targetWrapper, em, "1");                      // 翻译元素标记
 * if (rtl) targetWrapper.setAttribute("dir", "rtl");
 * targetWrapper.setAttribute("lang", ctx.targetLanguage);
 * targetWrapper.innerHTML = Ri?.createHTML(u) || u;   // u = kN 的产出
 * ```
 *
 * 即原版 DOM 是**四层**：
 * ```
 * <font class="notranslate immersive-translate-target-wrapper" lang="...">  ← Rt（本函数）
 *   └─ <br/>                                              ← kN 的 smart 前缀
 *      <font class="…-translation-block-wrapper …">      ← JE
 *        <font class="…-target-inner …">译文</font>      ← ZE
 *        </font>
 *      </font>
 * </font>
 * ```
 */
export function buildTargetWrapper(options: {
  targetWrapperTag: string
  /** 译文 HTML（kN 的产出，可能含 `<br/>` 等多个顶层节点）。 */
  html: string
  /** 目标语言（写入 `lang` 属性）。 */
  targetLanguage: string
  /** 是否 RTL（写入 `dir` 属性）。 */
  rtl?: boolean
  /** 额外类名（原版 `extraClasses`）。 */
  extraClasses?: string[]
}): string {
  const { targetWrapperTag, html, targetLanguage, rtl = false, extraClasses = [] } = options

  const classes = ['notranslate', TARGET_WRAPPER, ...extraClasses]
  const attrs = [
    `${EFFECT_ATTR}="1"`,
    // 本扩展专属的归属标记（见 constants.ts 的 AGENT_MARK_ATTR 说明）
    `${AGENT_MARK_ATTR}="1"`,
    `lang="${targetLanguage}"`,
    ...(rtl ? ['dir="rtl"'] : []),
  ].join(' ')

  return `<${targetWrapperTag} class="${classes.join(' ')}" ${attrs}>${html}</${targetWrapperTag}>`
}

/**
 * 组装译文 DOM 的 HTML 字符串。
 *
 * 逐条对齐原版 `kN`（chunk_MN.js:46-103）：
 *
 * ```js
 * html = `<${tag} class="${innerClassList.join(" ")}" ${effectAttr}="1">${html}</${tag}>`
 * if (position != "before") html = f(html)          // 外层 wrapper
 * ...
 * html = position == "before" ? p.reverse().join("") : p.join("")
 * if (position == "before") html = f(html)
 * ```
 */
export function buildTranslationHtml(options: RenderOptions): string {
  const {
    targetWrapperTag,
    innerClassList,
    classList,
    html: innerHtml,
    inline,
    wrapperPrefix,
    wrapperSuffix,
    translationPosition,
    translationMode,
    translationBlockStyle,
  } = options

  const styleAttr = translationBlockStyle ? `style="${translationBlockStyle}"` : ''

  // 内层：译文正文容器
  let html = `<${targetWrapperTag} class="${innerClassList.join(' ')}" ${EFFECT_ATTR}="1">${innerHtml}</${targetWrapperTag}>`

  // 外层：wrapper
  const wrap = (inner: string): string =>
    `<${targetWrapperTag} ${styleAttr} class="${classList.join(' ')}" ${EFFECT_ATTR}="1">${inner}</${targetWrapperTag}>`

  if (translationPosition !== 'before') {
    html = wrap(html)
  }

  // 前缀 / 后缀决定原文与译文的相对位置
  let parts: string[]
  if (inline) {
    if (wrapperPrefix !== 'smart') {
      parts = [wrapperPrefix, html]
    } else if (translationMode === 'dual') {
      // 双语模式下，行内译文前插入两个不换行空格作为视觉间隔
      parts = [
        `<${targetWrapperTag} class="notranslate" ${EFFECT_ATTR}="1">&#160;&#160;</${targetWrapperTag}>`,
        html,
      ]
    } else {
      parts = [html]
    }
  } else if (wrapperPrefix === 'smart') {
    parts = ['<br/>', html]
  } else {
    parts = [wrapperPrefix, html]
  }

  html = translationPosition === 'before' ? parts.reverse().join('') : parts.join('')

  if (translationPosition === 'before') {
    html = wrap(html)
  }

  if (translationPosition !== 'before') {
    if (wrapperSuffix !== 'smart') {
      html = `${html}${wrapperSuffix}`
    }
  }

  return html
}

/**
 * 组装译文容器的类名列表。
 *
 * 证据：原版 `MN`（chunk_MN.js:2-27）
 * ```js
 * let i = ["notranslate"];
 * if (preWhitespace) i.push($E);
 * let o = _p(e);                       // 主题类名
 * if (e) {
 *   i.push(o.theme);
 *   i.push(inline ? o.themeInnerInlineWrapper : o.themeInnerBlockWrapper);
 * }
 * if (n.length > 0) i.push(...n);      // translationClasses
 * i.push(inline ? e7 : JE);            // inline / block wrapper
 * ```
 */
export function buildWrapperClassList(options: {
  inline: boolean
  theme?: string
  translationClasses?: string[]
  preWhitespace?: boolean
}): string[] {
  const { inline, theme, translationClasses = [], preWhitespace = false } = options
  const list: string[] = ['notranslate']

  if (preWhitespace) {
    list.push(PRE_WHITESPACE)
  }
  if (theme) {
    list.push(...themeClassNames(theme, inline))
  }
  if (translationClasses.length > 0) {
    list.push(...translationClasses)
  }
  list.push(inline ? INLINE_WRAPPER : BLOCK_WRAPPER)

  return list
}

/**
 * 组装译文正文容器的类名列表。
 *
 * 证据：原版 `EN`（chunk_MN.js:28-36）
 * ```js
 * let t = ["notranslate", ZE];
 * if (e) t.push(_p(e).themeInner);
 * ```
 */
export function buildInnerClassList(theme?: string): string[] {
  const list: string[] = ['notranslate', TARGET_INNER]
  if (theme) {
    list.push(`${'immersive-translate'}-target-translation-theme-${theme}-inner`)
  }
  return list
}

/**
 * 主题相关的类名（4 个）。
 *
 * 证据：原版 `_p`（chunk_MN.js:38-45）
 * ```js
 * {
 *   theme:                `${V}-target-translation-theme-${e}`,
 *   themeInnerInlineWrapper: `${V}-target-translation-inline-wrapper-theme-${e}`,
 *   themeInnerBlockWrapper:  `${V}-target-translation-block-wrapper-theme-${e}`,
 *   themeInner:           `${V}-target-translation-theme-${e}-inner`
 * }
 * ```
 */
export function themeClassNames(theme: string, inline: boolean): string[] {
  const prefix = 'immersive-translate'
  return [
    `${prefix}-target-translation-theme-${theme}`,
    inline
      ? `${prefix}-target-translation-inline-wrapper-theme-${theme}`
      : `${prefix}-target-translation-block-wrapper-theme-${theme}`,
  ]
}

/**
 * 计算译文块的间距样式。
 *
 * 证据：原版 `Ice`（chunk_MN.js:17-25）
 * ```js
 * let n = zGe(spacingScale);            // clamp 到 [0.5, 10]，保留 1 位小数
 * let r = style && !style.trimEnd().endsWith(";") ? ";" : "";
 * return `${style}${r}--immersive-translate-translation-spacing:${8 * n}px;`;
 * ```
 */
export function buildBlockStyle(
  translationBlockStyle: string,
  spacingScale: number | undefined,
): string {
  const clamped = clampSpacing(spacingScale)
  if (clamped === undefined) return translationBlockStyle
  const sep = translationBlockStyle && !translationBlockStyle.trimEnd().endsWith(';') ? ';' : ''
  return `${translationBlockStyle}${sep}--immersive-translate-translation-spacing:${8 * clamped}px;`
}

/**
 * 译文字体（原版顶层 `selectTranslationFont`，2026-11-13 落地）。
 *
 * 原版通过 CSS 变量 `--immersive-translate-translation-font` 生效；
 * 这里沿用同一变量名，注入到译文 wrapper 的行内样式。
 * 空串 ⇒ 不注入（跟随网页字体，与原版出厂一致）。
 */
export function buildFontStyle(selectTranslationFont: string | undefined): string {
  const font = String(selectTranslationFont ?? '').trim()
  if (!font) return ''
  // 只允许安全字符（避免把任意文本塞进 CSS）
  if (!/^[\w\s,'"()-]+$/.test(font)) return ''
  return `--immersive-translate-translation-font:${font};`
}

/** 间距缩放钳制：clamp 到 [0.5, 10]，保留 1 位小数。 */
export function clampSpacing(value: number | undefined): number | undefined {
  if (value === undefined || value === null || !Number.isFinite(value)) return undefined
  const n = Math.min(10, Math.max(0.5, value))
  return Math.round(n * 10) / 10
}

/** 导出供测试使用的选择器。 */
export const SELECTORS = {
  wrapper: `.${TARGET_WRAPPER}`,
  inner: `.${TARGET_INNER}`,
  blockWrapper: `.${BLOCK_WRAPPER}`,
  inlineWrapper: `.${INLINE_WRAPPER}`,
} as const
