/**
 * The site rules: the original keeps a rule per site, and the rules that
 * change how the page is translated are generated into `siterules-data.js`.
 *
 * Two things matter here:
 *  - the CSS a rule injects into the page (the translation has to fit into
 *    the layout of the page - Wikipedia for example makes the translation of
 *    a paragraph a block);
 *  - the thresholds a rule changes (how long a text has to be to be
 *    translated at all).
 */
import { SITE_RULES } from "./siterules-data.js";

/** Does a pattern match the host of the page? */
function matchesPattern(pattern, host) {
  const value = String(pattern || "").trim();
  if (!value) return false;
  if (value.includes("*")) {
    const escaped = value.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
    return new RegExp("^" + escaped + "$", "i").test(host);
  }
  return host === value || host.endsWith("." + value);
}

/** The rules that apply to a host. */
export function rulesFor(host) {
  return SITE_RULES.filter((rule) => {
    const matches = rule.matches;
    if (matches) {
      const patterns = Array.isArray(matches) ? matches : [matches];
      if (patterns.some((pattern) => matchesPattern(pattern, host))) return true;
    }
    return false;
  });
}

/** The values a rule changes (the last rule wins, like the original). */
export function ruleValues(host) {
  const values = {};
  for (const rule of rulesFor(host)) {
    for (const [key, value] of Object.entries(rule)) {
      if (key === "id" || key === "matches" || key === "selectorMatches") continue;
      const base = key.split(".add")[0].split(".remove")[0].split(".replace")[0];
      if (base === "injectedCss") continue;
      values[base] = value;
    }
  }
  return values;
}

/**
 * The CSS of the rules of the site, with the class names of the original
 * replaced by ours.
 */
export function siteCss(host) {
  const parts = [];
  for (const rule of rulesFor(host)) {
    const css = rule.injectedCss;
    if (!css) continue;
    const list = Array.isArray(css) ? css : [css];
    for (const part of list) parts.push(mapCss(part));
  }
  return parts.join("\n");
}

/** The class names of the original and ours. */
const CLASS_NAMES = [
  [".immersive-translate-target-translation-inline-wrapper-theme-", ".mt-theme-inline-"],
  [".immersive-translate-target-translation-block-wrapper-theme-", ".mt-theme-block-"],
  [".immersive-translate-target-translation-theme-", ".mt-theme-"],
  [".immersive-translate-target-translation-inline-wrapper", ".mt-box.mt-inline"],
  [".immersive-translate-target-translation-block-wrapper", ".mt-box.mt-block"],
  [".immersive-translate-target-wrapper", ".mt-x.mt-unit"],
  [".immersive-translate-target-inner", ".mt-inner"]
];

export function mapCss(css) {
  let out = String(css || "");
  for (const [from, to] of CLASS_NAMES) out = out.split(from).join(to);
  return out;
}

/**
 * Put the CSS of the site into the page.
 */
export function applySiteCss() {
  const id = "mt-site-css";
  const css = siteCss(location.host);
  let style = document.getElementById(id);
  if (!css) {
    style?.remove();
    return;
  }
  if (!style) {
    style = document.createElement("style");
    style.id = id;
    document.documentElement.appendChild(style);
  }
  style.textContent = css;
}
