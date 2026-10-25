import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

/**
 * The rules of the extension must be the rules of the original extension.
 *
 * The test reads the configuration of the original (in `recovery/`) and
 * compares it with the table in `src/content/rules.js` - a change of a
 * number there is a change of the behaviour of the extension.
 */
const config = JSON.parse(await readFile(
  new URL("../recovery/original-default-config.content.json", import.meta.url), "utf8"
));
const general = config.generalRule;

test("the thresholds are the ones of the original", async () => {
  const rules = await import("../src/content/rules.js");
  assert.equal(rules.PARAGRAPH_MIN_TEXT_COUNT, general.paragraphMinTextCount);
  assert.equal(rules.PARAGRAPH_MIN_WORD_COUNT, general.paragraphMinWordCount);
  assert.equal(rules.BLOCK_MIN_TEXT_COUNT, general.blockMinTextCount);
  assert.equal(rules.BLOCK_MIN_WORD_COUNT, general.blockMinWordCount);
  assert.equal(rules.MAIN_FRAME_MIN_TEXT_COUNT, general.mainFrameMinTextCount);
  assert.equal(rules.MAIN_FRAME_MIN_WORD_COUNT, general.mainFrameMinWordCount);
  assert.equal(rules.FLOAT_BLOCK_EFFECT_PARAGRAPHS, general.floatBlockEffectParagraphs);
  assert.equal(rules.MAX_TEXT_LENGTH_PER_REQUEST, 1800);
});

test("the lists are the ones of the original", async () => {
  const rules = await import("../src/content/rules.js");
  assert.deepEqual(rules.EXCLUDE_TAGS, general.excludeTags);
  assert.deepEqual(rules.EXCLUDE_SELECTORS, general.excludeSelectors);
  assert.deepEqual(rules.STAY_ORIGINAL_TAGS, general.stayOriginalTags);
  assert.deepEqual(rules.STAY_ORIGINAL_SELECTORS, general.stayOriginalSelectors);
  assert.deepEqual(rules.EXTRA_INLINE_SELECTORS, general.extraInlineSelectors);
  assert.deepEqual(rules.EXTRA_BLOCK_SELECTORS, general.extraBlockSelectors);
  assert.deepEqual(rules.ATOMIC_BLOCK_SELECTORS, general.atomicBlockSelectors);
  assert.deepEqual(rules.NO_TRANSLATE_REGEXPS, general.noTranslateRegexp);
});

test("the markers of the original are @ and #", async () => {
  const rules = await import("../src/content/rules.js");
  assert.deepEqual(rules.PLACEHOLDER_DELIMITERS, ["@", "#"]);
});
