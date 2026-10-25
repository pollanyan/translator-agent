import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

function setup(html) {
  const dom = new JSDOM("<!doctype html><html><body>" + html + "</body></html>", { pretendToBeVisual: true });
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
  globalThis.Node = dom.window.Node;
  globalThis.NodeFilter = dom.window.NodeFilter;
  globalThis.Element = dom.window.Element;
  return dom;
}

test("a paragraph is the text under one container", async () => {
  setup("<p style='display:block'>Some text with <b>bold</b> words.</p>");
  const { findParagraphs } = await import("../src/content/paragraphs.js");
  const paragraphs = findParagraphs(document.body, {});
  assert.equal(paragraphs.length, 1);
  assert.equal(paragraphs[0].text, "Some text with bold words.");
  assert.equal(paragraphs[0].container.tagName, "P");
});

test("a number in a table of contents is a paragraph of its own", async () => {
  // the original starts a new paragraph when the text does not fit into the
  // container of the running one - the number is too short to be translated
  setup("<div style='display:block'><span style='display:inline-block'>1</span><span>References</span></div>");
  const { findParagraphs } = await import("../src/content/paragraphs.js");
  const paragraphs = findParagraphs(document.body, {});
  const texts = paragraphs.map((paragraph) => paragraph.text);
  assert.ok(texts.includes("References"), "the text of the entry is a paragraph");
  assert.ok(!texts.includes("1"), "the number is not translated: " + JSON.stringify(texts));
});

test("a short text is not translated at all", async () => {
  setup("<p style='display:block'>x</p>");
  const { findParagraphs, meetsParagraphMinimum } = await import("../src/content/paragraphs.js");
  assert.equal(meetsParagraphMinimum("x"), false);
  assert.equal(meetsParagraphMinimum("ab"), true);
  assert.equal(meetsParagraphMinimum("中"), true);
});

test("the elements that are kept as they are are not part of the text", async () => {
  setup("<p style='display:block'>Text <code>x = 1</code> more.</p>");
  const { findParagraphs } = await import("../src/content/paragraphs.js");
  const paragraphs = findParagraphs(document.body, {});
  assert.equal(paragraphs.length, 1);
  const kept = paragraphs[0].nodes.filter((node) => node.type === "stay");
  assert.equal(kept.length, 1);
  assert.equal(kept[0].node.tagName, "CODE");
});
