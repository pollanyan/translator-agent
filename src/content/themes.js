/**
 * Translation theme registry — mirrors the original extension's 24 styles.
 * Wrapper level handles borders/padding/background blocks; inner level handles
 * text decoration/highlight so highlights hug the glyphs instead of the row.
 */

export const THEMES = [
  "none", "dashed", "underline", "dashedBorder", "solidBorder", "mask",
  "opacity", "dotted", "dividingLine", "highlight", "marker", "marker2",
  "blockquote", "weakening", "grey", "paper", "italic", "bold",
  "thinDashed", "wavy", "nativeDotted", "nativeDashed", "nativeUnderline",
  "background"
];

export const THEME_LABELS = {
  none: "无",
  grey: "黑灰色",
  dashed: "虚线下划线",
  dotted: "点状下划线",
  dashedBorder: "虚线边框",
  solidBorder: "实线边框",
  underline: "直线下划线",
  mask: "模糊效果（学习模式）",
  opacity: "透明效果",
  paper: "白纸阴影效果",
  dividingLine: "分割线",
  highlight: "高亮",
  marker: "马克笔",
  marker2: "马克笔2",
  blockquote: "引用样式",
  weakening: "弱化",
  italic: "斜体",
  bold: "加粗",
  thinDashed: "细虚线下划线",
  nativeDashed: "系统自带虚线下划线",
  nativeDotted: "系统自带点状下划线",
  nativeUnderline: "系统自带直线下划线",
  wavy: "波浪线",
  background: "背景色"
};

/** Default CSS variables (same values recovered from the original inject.css). */
export const THEME_DEFAULTS = {
  underline: { borderColor: "#72ece9" },
  nativeUnderline: { borderColor: "#72ece9" },
  nativeDashed: { borderColor: "#72ece9" },
  nativeDotted: { borderColor: "#72ece9" },
  dashed: { borderColor: "#59c1bd" },
  dotted: { borderColor: "#94a3b8" },
  blockquote: { borderColor: "#cc3355" },
  thinDashed: { borderColor: "#ff374f" },
  wavy: { borderColor: "#72ece9" },
  dividingLine: { borderColor: "#94a3b8" },
  highlight: { backgroundColor: "#ffff00" },
  marker: { backgroundColor: "#fbda41" },
  marker2: { backgroundColor: "#ffff00" },
  grey: { textColor: "#2f4f4f" },
  dashedBorder: { borderColor: "#94a3b8", borderRadius: "0" },
  solidBorder: { borderColor: "#94a3b8", borderRadius: "0" },
  opacity: { opacity: "10" },
  background: { backgroundColor: "#dbafaf", backgroundOpacity: "12" }
};

/** Themes that draw a block-level decoration around the translation. */
export const BLOCK_THEMES = new Set([
  "dashedBorder", "solidBorder", "paper", "blockquote", "dividingLine", "background"
]);

function hexToRgb(hex) {
  const value = String(hex).replace("#", "");
  if (!/^[0-9a-f]{6}$/i.test(value)) return null;
  const num = parseInt(value, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255].join(", ");
}

export function wrapperClass(theme) {
  return "mt-theme-" + theme;
}

export function innerClass(theme) {
  return "mt-inner mt-theme-" + theme + "-inner";
}

/**
 * Build the per-theme CSS custom properties from user customisations.
 * Example: { dashed: { borderColor: "#f00" } } -> ":root{--mt-dashed-borderColor:#f00}"
 */
export function buildThemeVars(patterns, activeTheme) {
  const merged = { ...THEME_DEFAULTS };
  for (const [theme, values] of Object.entries(patterns || {})) {
    merged[theme] = { ...(merged[theme] || {}), ...(values || {}) };
  }
  const vars = [];
  for (const [theme, values] of Object.entries(merged)) {
    for (const [name, value] of Object.entries(values)) {
      if (value === "" || value == null) continue;
      vars.push("--mt-" + theme + "-" + name + ":" + value);
      if (name === "backgroundColor") {
        const rgb = hexToRgb(value);
        if (rgb) vars.push("--mt-" + theme + "-" + name + "-rgb:" + rgb);
      }
    }
  }
  const active = (activeTheme && merged[activeTheme]) || {};
  const fontVars = [];
  const map = {
    fontSize: "--mt-active-fontSize",
    fontFamily: "--mt-active-fontFamily",
    fontWeight: "--mt-active-fontWeight",
    lineHeight: "--mt-active-lineHeight",
    fontStyle: "--mt-active-fontStyle",
    zoom: "--mt-active-zoom"
  };
  for (const [key, cssVar] of Object.entries(map)) {
    if (active[key] !== undefined && active[key] !== "") fontVars.push(cssVar + ":" + active[key]);
  }
  return ":root{" + vars.concat(fontVars).join(";") + "}";
}

/**
 * The class list of the wrapper - the counterpart of the original's
 * "target wrapper".
 *
 * The wrapper is inline: it holds the separator (a line break or two spaces)
 * and the box with the translation. The original has the same three levels
 * (target wrapper > inline/block wrapper > inner), and the line break has to
 * sit in front of the box - inside the box it would leave an empty line
 * above the translation.
 */
export function unitClasses(theme, { position, breakLine }) {
  const classes = ["mt-unit", "mt-wrapper", wrapperClass(theme)];
  if (position === "before") classes.push("mt-before");
  if (breakLine) classes.push("mt-break");
  return classes.join(" ");
}

/**
 * The class list of the box - the counterpart of the original's "inline
 * wrapper" and "translation block wrapper".
 *
 * The block decoration of the themes (the guide bar of the quote style, the
 * border of the dashed border style) belongs to this level, exactly as in the
 * original.
 */
export function boxClasses(theme, { block }) {
  const classes = ["mt-box", block ? "mt-block" : "mt-inline"];
  if (BLOCK_THEMES.has(theme)) classes.push(block ? "mt-theme-block-" + theme : "mt-theme-inline-" + theme);
  return classes.join(" ");
}
