/**
 * The rendering of a translation.
 *
 * The structure is the one of the original extension:
 *
 *   mt-x (the unit, inline)
 *     +- the separator: a line break or two non breaking spaces
 *     +- span.mt-box (the inline or the block wrapper, the theme decorates it)
 *          +- span.mt-inner (the text)
 *
 * The rules that are not obvious:
 *
 *  - **inline or block**: the original decides by the length of the *source*
 *    (four words and 24 characters), never by the kind of element. A cell of
 *    a table and a float are no exception.
 *  - **where the translation goes**: into the container of the paragraph, the
 *    element that holds its text. A link therefore keeps its translation
 *    inside it, and the translation inherits the colour of the link.
 *  - **the deferred render**: a translation that is not on the screen waits
 *    for its paragraph, so that a long page does not show everything at once.
 *
 * The evidence is in `docs/RULES.md`.
 */
import { BLOCK_MIN_TEXT_COUNT, BLOCK_MIN_WORD_COUNT, FLOAT_MIN_SIZE } from "./rules.js";
import { boxClasses, innerClass, unitClasses } from "./themes.js";

const TAG = "mt-x";

/**
 * Inline or block? The original's rule (YC in entry.js): a short text is
 * translated right behind the source, a longer one gets a line of its own.
 */
export function isInlineTranslation(text) {
  const value = String(text || "");
  const words = value.split(/\s+/).filter(Boolean).length;
  const lines = value.split("\n").length;
  return words <= BLOCK_MIN_WORD_COUNT && value.length <= BLOCK_MIN_TEXT_COUNT && lines < 2;
}

/** The separator between the source and a translation on the same line. */
function separatorNode() {
  const span = document.createElement("span");
  span.className = "mt-sep";
  span.innerHTML = "&nbsp;&nbsp;";
  return span;
}

/** The line break in front of a translation that gets a line of its own. */
function breakNode() {
  const br = document.createElement("br");
  br.className = "mt-br";
  return br;
}

/**
 * The unit of a paragraph: the element that is filled with the translation.
 */
export function createUnit(theme, { inline, position }) {
  const el = document.createElement(TAG);
  el.className = unitClasses(theme, { position, breakLine: !inline });
  el.setAttribute("translate", "no");

  const box = document.createElement("span");
  box.className = boxClasses(theme, { block: !inline });
  const inner = document.createElement("span");
  inner.className = innerClass(theme);
  inner.textContent = "翻译中";
  box.appendChild(inner);

  // The original reverses the order when the translation is placed above the
  // source: the separator then sits between the translation and the source.
  if (position === "before") {
    el.appendChild(box);
    el.appendChild(inline ? separatorNode() : breakNode());
  } else {
    el.appendChild(inline ? separatorNode() : breakNode());
    el.appendChild(box);
  }
  return el;
}

/* ------------------------------------------------------------------ deferred */

/**
 * The deferred render of the original: a translation waits for the paragraph
 * it belongs to, so that the translations of the parts of a long page that
 * are still below the screen stay out of the way.
 *
 * The original watches the paragraph itself (only an element with the
 * display "contents" is watched through its closest rendered ancestor) and
 * counts the lower third of the viewport as visible.
 */
const deferredTargets = new Map();
let deferredObserver = null;

function deferredObserverFor() {
  if (deferredObserver) return deferredObserver;
  if (!("IntersectionObserver" in globalThis)) return null;
  deferredObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const targets = deferredTargets.get(entry.target);
      if (!targets) continue;
      for (const el of targets) revealDeferred(el);
      deferredTargets.delete(entry.target);
      deferredObserver.unobserve(entry.target);
    }
  }, { rootMargin: "0% 0px 35% 0px" });
  return deferredObserver;
}

/** The element that is watched for a paragraph. */
export function deferredContainer(paragraph) {
  const container = paragraph.container;
  if (!container || getComputedStyle(container).display !== "contents") return container;
  let node = container.parentElement;
  while (node && node !== document.body) {
    const style = getComputedStyle(node);
    if (style.display !== "contents" && style.display !== "none" && node.getClientRects().length > 0) return node;
    node = node.parentElement;
  }
  return container;
}

function hideDeferred(el) {
  el.setAttribute("data-mt-deferred-display", el.style.display || "");
  el.style.display = "none";
}

export function revealDeferred(el) {
  const saved = el.getAttribute("data-mt-deferred-display");
  if (saved === null) return;
  el.removeAttribute("data-mt-deferred-display");
  if (saved) el.style.display = saved;
  else el.style.removeProperty("display");
}

/** Show every translation that waits for its paragraph. */
export function revealAllDeferred() {
  for (const targets of deferredTargets.values()) {
    for (const el of targets) revealDeferred(el);
  }
  deferredTargets.clear();
  if (deferredObserver) {
    deferredObserver.disconnect();
    deferredObserver = null;
  }
}

export function deferUnit(el, container) {
  const observer = deferredObserverFor();
  if (!observer || !container) return;
  if (!deferredTargets.has(container)) deferredTargets.set(container, new Set());
  deferredTargets.get(container).add(el);
  hideDeferred(el);
  observer.observe(container);
}

/* --------------------------------------------------------------------- clamp */

/**
 * The original unlocks an element whose text is cut off (a clamped line, the
 * "truncate" of a navigation bar) before it puts the translation there: the
 * text is not cut off any more, so the translation gets a line of its own
 * and is not cut off with it.
 */
const UNLOCK_STYLE = {
  "-webkit-line-clamp": "unset",
  "line-clamp": "unset",
  "text-overflow": "unset",
  "max-height": "none",
  "height": "auto",
  "overflow": "auto"
};

/** The element that cuts off the text of a paragraph. */
export function clampedAncestor(paragraph) {
  let node = paragraph.container;
  for (let i = 0; node && node !== document.body && i < 8; i++, node = node.parentElement) {
    const style = getComputedStyle(node);
    const clamp = (style.getPropertyValue("-webkit-line-clamp") || style.getPropertyValue("line-clamp") || "").trim();
    if (clamp && clamp !== "none" && clamp !== "unset") return node;
    // only an element that cuts the text off itself counts: "nowrap" alone is
    // inherited by the children, they do not cut anything off
    if (/^(nowrap|pre)/.test(style.whiteSpace || "") && /ellipsis/.test(style.textOverflow || "")) return node;
  }
  return null;
}

export function unlockClamp(element) {
  if (!element || element.hasAttribute("data-mt-unlocked")) return element;
  const backup = {};
  for (const [property, value] of Object.entries(UNLOCK_STYLE)) {
    backup[property] = element.style.getPropertyValue(property);
    element.style.setProperty(property, value);
  }
  element.setAttribute("data-mt-unlocked", JSON.stringify(backup));
  return element;
}

/** Put the style of the unlocked elements back. */
export function restoreClamps(root = document) {
  for (const element of root.querySelectorAll("[data-mt-unlocked]")) {
    let backup = {};
    try { backup = JSON.parse(element.getAttribute("data-mt-unlocked") || "{}"); } catch {}
    for (const [property, value] of Object.entries(backup)) {
      if (value) element.style.setProperty(property, value);
      else element.style.removeProperty(property);
    }
    element.removeAttribute("data-mt-unlocked");
  }
}

/* ------------------------------------------------------------- translation only */

/**
 * Hide the source of a paragraph (the "translation only" mode).
 *
 * The original removes the source nodes and puts them back when the mode is
 * switched; here they are hidden with a wrapper, so that the dual mode leaves
 * the markup of the page untouched.
 */
export function hideSource(paragraph) {
  if (paragraph.sourceHidden || !paragraph.container) return;
  const wrapper = document.createElement("span");
  wrapper.className = "mt-original mt-source-hidden";
  const nodes = paragraph.nodes.filter((node) => node.type === "text" && node.node.parentNode);
  if (!nodes.length) return;
  const parent = nodes[0].node.parentNode;
  parent.insertBefore(wrapper, nodes[0].node);
  for (const node of nodes) {
    if (node.node.parentNode === parent) wrapper.appendChild(node.node);
  }
  paragraph.sourceHidden = true;
}

export function showSource(paragraph) {
  if (!paragraph.sourceHidden) return;
  const wrapper = paragraph.container?.querySelector?.(".mt-original");
  if (wrapper) wrapper.replaceWith(...wrapper.childNodes);
  paragraph.sourceHidden = false;
}

/** The float that is around the paragraph (the original's mixed mode). */
export function hasFloatAround(paragraph) {
  let node = paragraph.container;
  for (let i = 0; node && node !== document.body && i < 8; i++, node = node.parentElement) {
    const style = getComputedStyle(node);
    if (!style.float || style.float === "none") continue;
    const rect = node.getBoundingClientRect();
    if (rect.width >= FLOAT_MIN_SIZE && rect.height >= FLOAT_MIN_SIZE) return true;
  }
  return false;
}
