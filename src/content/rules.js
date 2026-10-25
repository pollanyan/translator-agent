/**
 * The rules of the original extension.
 *
 * Every value in this file comes from the configuration of the original
 * (`recovery/original-default-config.content.json`, `generalRule`). They are
 * data, not code: the behaviour of the extension is decided by them, and a
 * site rule may change them (see `src/content/siterules.js`).
 *
 * The evidence for every rule is in `docs/RULES.md`.
 */

/** A text needs two characters (or one word) to be translated at all. */
export const PARAGRAPH_MIN_TEXT_COUNT = 2;
export const PARAGRAPH_MIN_WORD_COUNT = 1;

/**
 * A text that is longer than this gets a line of its own; a shorter one is
 * translated right behind the source. The original counts the words and the
 * characters of the *source* - not of the translation.
 */
export const BLOCK_MIN_TEXT_COUNT = 24;
export const BLOCK_MIN_WORD_COUNT = 4;

/** These elements are never translated. */
export const EXCLUDE_TAGS = [
  "TITLE", "LINK", "SCRIPT", "STYLE", "TEXTAREA", "SVG", "G", "NOSCRIPT", "BASE",
  "PRE", "KBD", "WBR", "RT", "RP", "META", "MATH", "TTS-SENTENCE", "AIO-CODE",
  "RELIN-TARGET", "DATETIME"
];

export const EXCLUDE_SELECTORS = ["[default-translate]"];

/** These elements are kept as they are and replaced by a marker. */
export const STAY_ORIGINAL_TAGS = [
  "CODE", "TT", "IMG", "SUP", "SUB", "SAMP", "math", "semantics", "mrow", "mo",
  "mfrac", "msup", "mi", "mn", "msqrt", "d-math"
];

export const STAY_ORIGINAL_SELECTORS = [];

/**
 * Elements that are translated where they are, even inside a paragraph:
 * "p a span" is a span inside a link inside a paragraph.
 */
export const EXTRA_INLINE_SELECTORS = [
  "p a span", "article a span", "p > span a span", "a[data-testid=\"Link\"] span"
];

/**
 * Elements that are a unit of their own, whatever their display is: the
 * "ul > li" of a navigation box is a list of names that has to be translated
 * as one text.
 */
export const EXTRA_BLOCK_SELECTORS = [
  "turbo-frame", "readme-toc", "#hs_cos_wrapper_post_body", "#hs_cos_wrapper_post_body",
  "option", "ul > li",
  "label", "button", "[class*='menu-button']", "br",
  ".xt-google-domain-link-metrics"
];

/** Elements that are translated as a whole, never split. */
/**
 * The tags that start a paragraph of their own (the original's
 * `allBlockTags`).
 */
export const ALL_BLOCK_TAGS = [
  "BODY",
  "HGROUP",
  "CONTENT",
  "ADDRESS",
  "ARTICLE",
  "ASIDE",
  "DETAILS",
  "BLOCKQUOTE",
  "SELECT",
  "OPTION",
  "CANVAS",
  "DD",
  "DL",
  "DT",
  "FIELDSET",
  "FIGCAPTION",
  "FIGURE",
  "FOOTER",
  "HEADER",
  "FORM",
  "HR",
  "MAIN",
  "SUMMARY",
  "NAV",
  "NOSCRIPT",
  "PRE",
  "SECTION",
  "TABLE",
  "TFOOT",
  "UL",
  "VIDEO",
  "P",
  "DIV",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "UL",
  "LI",
  "OL",
  "BR",
  "PICTURE",
  "TBODY",
  "TR",
  "TD",
  "TH",
  "SOURCE",
  "C-WIZ",
  "BUTTON",
  "TURBO-FRAME",
  "README-TOC"
];

export const ATOMIC_BLOCK_SELECTORS = ["relin-hc", "x-p", "app-keyword-content"];

/** The page needs at least this much text to be translated at all. */
export const MAIN_FRAME_MIN_TEXT_COUNT = 50;
export const MAIN_FRAME_MIN_WORD_COUNT = 5;

/**
 * How many paragraphs after a big float keep the line of the text (the
 * original: `floatBlockEffectParagraphs`).
 */
export const FLOAT_BLOCK_EFFECT_PARAGRAPHS = 4;

/** The size a float needs to have before it counts. */
export const FLOAT_MIN_SIZE = 140;

/** The original's default markers for the elements it keeps as they are. */
export const PLACEHOLDER_DELIMITERS = ["@", "#"];

/** The original's default: the text is sent as it is, the markers are put in. */
export const RICH_TRANSLATE = false;

/** The maximum length of one request (the original: `maxTextLengthPerRequest`). */
export const MAX_TEXT_LENGTH_PER_REQUEST = 1800;

/** The texts that the engine must not translate. */
export const NO_TRANSLATE_REGEXPS = [
  "^\\d+.+ago$",
  "^\\d+\\s+MIN\\s+READ$",
  "^[\\u200B\\u200C\\u200D\\u2060\\uFEFF]+$",
  "^[\\uD800-\\uDBFF][\\uDC00-\\uDFFF]$",
  "^[a-zA-Z]{1}$",
  "^[•↓ · ]$",
  "<img id=0>",
  "<canvas id=0>",
  "•••"
];
