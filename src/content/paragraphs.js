/**
 * The paragraphs of a page.
 *
 * The original extension does not translate "the elements that look like
 * blocks" - it walks the text of the page and groups it into paragraphs:
 *
 *  - an element that matches the block rules starts a new paragraph, and it
 *    is the container of that paragraph;
 *  - a node that does not fit into the container of the running paragraph
 *    ends it, and the parent of that node becomes the container of the next
 *    one.
 *
 * That is why the number of a table of contents ("1") is a paragraph of its
 * own - it is shorter than the paragraph minimum and is therefore not
 * translated - while the text next to it is.
 *
 * The evidence is in `docs/RULES.md`.
 */
import {
  ALL_BLOCK_TAGS,
  ATOMIC_BLOCK_SELECTORS,
  EXCLUDE_SELECTORS,
  EXCLUDE_TAGS,
  EXTRA_BLOCK_SELECTORS,
  PARAGRAPH_MIN_TEXT_COUNT,
  PARAGRAPH_MIN_WORD_COUNT,
  STAY_ORIGINAL_SELECTORS,
  STAY_ORIGINAL_TAGS
} from "./rules.js";

const EXCLUDE_TAGS_SET = new Set(EXCLUDE_TAGS);
const STAY_ORIGINAL_TAGS_SET = new Set(STAY_ORIGINAL_TAGS);

/**
 * The displays that make an element a block of its own.
 *
 * Everything that is not inline is a block - an "inline-block" element has a
 * box of its own and therefore holds a text of its own. That is why the
 * number of a table of contents is a paragraph of its own.
 */
const INLINE_DISPLAYS = new Set(["inline", "none", "contents"]);
const BLOCK_TAG_SET = new Set(ALL_BLOCK_TAGS);

/** A text needs two characters (or one word) to be translated at all. */
export function meetsParagraphMinimum(text, minText = PARAGRAPH_MIN_TEXT_COUNT, minWord = PARAGRAPH_MIN_WORD_COUNT) {
  const value = String(text || "").trim();
  if (!value) return false;
  let ascii = true;
  for (let i = 0; i < value.length; i++) {
    if (value.charCodeAt(i) > 127) { ascii = false; break; }
  }
  if (ascii) return value.length >= minText;
  return value.split(/\s+/).length >= minWord;
}

/** Does an element start a paragraph of its own? */
export function isBlockElement(el) {
  if (!el || el.nodeType !== 1) return false;
  if (BLOCK_TAG_SET.has(el.tagName)) return true;
  if (EXTRA_BLOCK_SELECTORS.length && el.matches?.(EXTRA_BLOCK_SELECTORS.join(","))) return true;
  const display = getComputedStyle(el).display || "";
  return !INLINE_DISPLAYS.has(display);
}

/**
 * The element that holds the nodes of a paragraph.
 *
 * The original puts the translation into the element that holds the text of
 * the paragraph: a link keeps its translation inside it, and the translation
 * inherits the colour of the link. The element that starts the paragraph is
 * only the boundary - the text may live deeper.
 */
export function commonAncestor(nodes, fallback) {
  let container = null;
  for (const node of nodes) {
    const element = node.node?.parentElement;
    if (!element) continue;
    if (!container) {
      container = element;
      continue;
    }
    while (container && !container.contains(element)) container = container.parentElement;
  }
  return container || fallback;
}

/** Is an element kept as it is (it becomes a marker in the text)? */
export function isStayOriginal(el) {
  if (!el || el.nodeType !== 1) return false;
  if (STAY_ORIGINAL_TAGS_SET.has(el.tagName)) return true;
  if (!STAY_ORIGINAL_SELECTORS.length) return false;
  return Boolean(el.matches?.(STAY_ORIGINAL_SELECTORS.join(",")));
}

/** Is an element skipped completely? */
export function isExcluded(el) {
  if (!el || el.nodeType !== 1) return false;
  if (EXCLUDE_TAGS_SET.has(el.tagName)) return true;
  if (!EXCLUDE_SELECTORS.length) return false;
  return Boolean(el.matches?.(EXCLUDE_SELECTORS.join(",")));
}

/** The text of a node without the white space around it (the original's dd). */
export function trimText(value) {
  const text = String(value || "");
  if (!text) return "";
  let out = "";
  if (text !== text.trimStart()) out += " ";
  out += text.trim();
  if (out !== " " && text !== text.trimEnd()) out += " ";
  return out;
}

/**
 * The paragraphs of a root element.
 *
 * Every paragraph has the container (where the translation goes), the nodes
 * that carry the text and the text itself.
 */
export function findParagraphs(root = document.body, options = {}) {
  const forceAll = Boolean(options.forceAll);
  const paragraphs = [];
  let current = null;

  const finish = () => {
    if (!current) return;
    const text = current.nodes.map((node) => node.text).join("");
    if (current.nodes.length && meetsParagraphMinimum(text, options.minText, options.minWord)) {
      // the container is the element that holds the text, not the element that
      // started the paragraph
      const container = commonAncestor(current.nodes, current.container);
      paragraphs.push({ container, block: current.container, nodes: current.nodes, text });
    }
    current = null;
  };

  const start = (container) => {
    current = { container, nodes: [] };
  };

  const addText = (node) => {
    const text = trimText(node.nodeValue || "");
    if (!text) return;
    if (!current) {
      start(node.parentElement || root);
    } else if (!current.container.contains(node)) {
      // the node does not fit into the running paragraph: it ends it and the
      // parent of the node becomes the container of the next one
      finish();
      start(node.parentElement || root);
    }
    current.nodes.push({ type: "text", node, text });
  };

  const walk = (element) => {
    if (isExcluded(element)) return;
    if (isStayOriginal(element)) {
      if (current) current.nodes.push({ type: "stay", node: element, text: "" });
      return;
    }
    if (isBlockElement(element)) {
      finish();
      start(element);
    }
    for (const child of [...element.childNodes]) {
      if (child.nodeType === 3) {
        addText(child);
        continue;
      }
      if (child.nodeType !== 1) continue;
      if (child.tagName === "BR") {
        // the original cuts the paragraph at a line break: the lines are
        // translated one by one
        finish();
        start(child.parentElement || element);
        continue;
      }
      walk(child);
    }
    if (isBlockElement(element)) finish();
  };

  for (const child of [...root.childNodes]) {
    if (child.nodeType === 3) {
      addText(child);
      continue;
    }
    if (child.nodeType === 1) walk(child);
  }
  finish();
  if (forceAll) return paragraphs;
  return paragraphs;
}

/**
 * The elements that are translated as a whole, never split (the original's
 * atomic block selectors).
 */
export function isAtomic(el) {
  if (!ATOMIC_BLOCK_SELECTORS.length) return false;
  return Boolean(el?.matches?.(ATOMIC_BLOCK_SELECTORS.join(",")));
}
