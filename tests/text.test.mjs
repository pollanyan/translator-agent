import test from "node:test";
import assert from "node:assert/strict";

test("the text of a paragraph carries the markers of the original", async () => {
  const { buildText, marker } = await import("../src/content/text.js");
  const paragraph = {
    nodes: [
      { type: "text", text: "The value is " },
      { type: "stay", node: { outerHTML: "<code>x</code>" } },
      { type: "text", text: " today." }
    ]
  };
  const built = buildText(paragraph);
  assert.equal(built.text, "The value is @0# today.");
  assert.equal(marker(0), "@0#");
  assert.equal(built.markers.length, 1);
});

test("the markers are put back into the answer", async () => {
  const { restoreMarkers } = await import("../src/content/text.js");
  const element = { outerHTML: "<code>x = 1</code>" };
  const restored = restoreMarkers("值是 @0# 今天。", [element]);
  assert.equal(restored.ok, true);
  assert.equal(restored.text, "值是 <code>x = 1</code> 今天。");
});

test("an answer whose marker was broken is dropped", async () => {
  // The engine sometimes breaks a marker up ("关于维基百科@0 的学术研究#") or
  // swallows it. The original puts such an answer on the page as it is - the
  // reader then sees "@0" in the middle of the sentence. Here the answer is
  // dropped instead.
  const { restoreMarkers } = await import("../src/content/text.js");
  const element = { outerHTML: "<code>x = 1</code>" };
  const broken = restoreMarkers("值是@0 今天。#", [element]);
  assert.equal(broken.ok, false);
  const swallowed = restoreMarkers("值是今天。", [element]);
  assert.equal(swallowed.ok, false);
  const invented = restoreMarkers("值是 @0# 和 @1#", [element]);
  assert.equal(invented.ok, false, "a marker the engine invented is a sign that it mangled the text");
});
