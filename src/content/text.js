/**
 * The text that is sent to the engine and the text that comes back.
 *
 * The original extension sends the text of a paragraph as it is and replaces
 * the elements it keeps (a formula, a code, an image) with a marker - by
 * default "@0#", "@1#" and so on. The marker is put back into the answer of
 * the engine afterwards.
 *
 * The rich channel (the inline markup is sent as markup) is a switch of the
 * original that is off by default, and it is off here too: the engine sees
 * the same text as it sees with the original.
 *
 * The evidence is in `docs/RULES.md`.
 */
import { PLACEHOLDER_DELIMITERS } from "./rules.js";

/** The marker of an element: "@0#" by default. */
export function marker(index, delimiters = PLACEHOLDER_DELIMITERS) {
  const [open, close] = delimiters;
  return open + index + close;
}

/**
 * The text of a paragraph, with the elements it keeps as markers.
 *
 * Returns the text and the markers (the elements in the order of their
 * numbers).
 */
export function buildText(paragraph, delimiters = PLACEHOLDER_DELIMITERS) {
  const markers = [];
  let text = "";
  for (const node of paragraph.nodes) {
    if (node.type === "stay") {
      const index = markers.length;
      markers.push(node.node);
      const token = marker(index, delimiters);
      // the original puts a space in front of the marker when the text before
      // it does not end with one
      if (text && !text.endsWith(" ")) text += " ";
      text += token;
      continue;
    }
    text += node.text;
  }
  return { text: text.trim(), markers };
}

/**
 * Put the elements back into the answer of the engine.
 *
 * The engine sometimes moves a marker or swallows it. The original puts the
 * answer on the page as it is - the reader then sees "@0" in the middle of
 * the sentence. That is a bug of the original; here an answer whose markers
 * do not come back unchanged is dropped, so that the reader gets no
 * translation instead of a broken one.
 */
export function restoreMarkers(answer, markers, delimiters = PLACEHOLDER_DELIMITERS) {
  if (!markers.length) return { text: answer, ok: true };
  const [open, close] = delimiters;
  let text = String(answer || "");
  for (let index = 0; index < markers.length; index++) {
    const token = marker(index, delimiters);
    if (!text.includes(token)) return { text: "", ok: false };
    text = text.replace(token, markers[index].outerHTML);
  }
  // a marker that the engine invented is a sign that it mangled the text
  const stray = new RegExp(escapeRegExp(open) + "\\d+" + escapeRegExp(close), "g");
  if (stray.test(text)) return { text: "", ok: false };
  return { text, ok: true };
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
