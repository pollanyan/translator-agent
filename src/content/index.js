/**
 * The content script: it finds the paragraphs of the page, sends them to the
 * background and puts the answers on the page.
 *
 * The order of the work is the order of the original:
 *   find the paragraphs -> build the text -> send it -> restore the markers
 *   -> render the translation.
 */
import { findParagraphs, meetsParagraphMinimum } from "./paragraphs.js";
import { buildText, restoreMarkers } from "./text.js";
import {
  createUnit,
  deferUnit,
  deferredContainer,
  hasFloatAround,
  hideSource,
  isInlineTranslation,
  restoreClamps,
  revealAllDeferred,
  showSource,
  unlockClamp,
  clampedAncestor
} from "./renderer.js";
import { applySiteCss } from "./siterules.js";
import { buildThemeVars } from "./themes.js";

/** The state of the page. */
const state = {
  enabled: false,
  mode: "dual",
  config: null,
  themeStyle: null,
  paragraphs: [],
  running: false
};

/** The content side sends the texts in batches of this size (the original). */
const BATCH_SIZE = 24;
/** How many batches are on the road at the same time (the original). */
const CONCURRENCY = 3;

/* ----------------------------------------------------------------- the config */

async function getConfig() {
  const reply = await chrome.runtime.sendMessage({ type: "MT_GET_CONFIG" });
  return reply?.config || {};
}

/* ---------------------------------------------------------------- the styling */

function applyThemeVars(config) {
  if (!state.themeStyle) {
    state.themeStyle = document.createElement("style");
    state.themeStyle.id = "mt-theme-vars";
    document.documentElement.appendChild(state.themeStyle);
  }
  state.themeStyle.textContent = buildThemeVars(config.translationThemePatterns || {}, config.translationTheme || "dashed");
}

/* ------------------------------------------------------------- the translation */

/**
 * Translate the texts of a batch and put the answers on the page.
 */
async function translateBatch(items, config) {
  const texts = items.map((item) => item.text);
  const reply = await chrome.runtime.sendMessage({
    type: "MT_TRANSLATE",
    texts,
    from: "auto",
    to: config.targetLanguage || "zh-CN",
    service: config.translationService || "bing"
  });
  if (!reply?.ok) {
    for (const item of items) item.el?.classList.add("mt-failed");
    return;
  }
  items.forEach((item, index) => {
    fillParagraph(item, reply.translations[index], config);
  });
}

/** Put the answer of the engine into the page. */
function fillParagraph(item, answer, config) {
  const { paragraph, el } = item;
  if (!el || !el.isConnected) return;
  const restored = restoreMarkers(answer, item.markers);
  if (!restored.ok) {
    // the engine moved a marker: the original puts the answer on the page as
    // it is (the reader sees "@0" in the sentence), here the answer is
    // dropped instead
    el.remove();
    return;
  }
  const inner = el.querySelector(".mt-inner");
  if (!inner) return;
  inner.innerHTML = restored.text;
  el.classList.remove("mt-loading", "mt-failed");
  el.setAttribute("data-mt-filled", "1");
  if (state.mode === "translation") {
    el.classList.remove("mt-target-pending");
  }
}

/**
 * The paragraphs of the page that have to be translated.
 */
function collect(config) {
  const paragraphs = findParagraphs(document.body, {
    forceAll: Boolean(config.forceTranslateAll),
    minText: config.paragraphMinTextCount,
    minWord: config.paragraphMinWordCount
  });
  const items = [];
  for (const paragraph of paragraphs) {
    const built = buildText(paragraph);
    if (!built.text) continue;
    if (!meetsParagraphMinimum(built.text, config.paragraphMinTextCount, config.paragraphMinWordCount)) continue;
    items.push({ paragraph, text: built.text, markers: built.markers });
  }
  return items;
}

/**
 * Translate the page.
 */
async function translatePage() {
  if (state.running) return;
  const config = state.config || await getConfig();
  state.running = true;
  try {
    const items = collect(config);
    // the unit of every paragraph is created first, so that the page shows the
    // placeholders while the answers are on the road
    for (const item of items) {
      const inline = isInlineTranslation(item.text);
      const el = createUnit(config.translationTheme || "dashed", {
        inline,
        position: config.translationPosition || "after"
      });
      el.classList.add("mt-loading");
      item.el = el;
      // an element whose text is cut off is unlocked first, so that the
      // translation is not cut off with it (the original's "dual unlock")
      if (config.translationMode !== "translation") {
        unlockClamp(clampedAncestor(item.paragraph));
      }
      item.paragraph.container?.appendChild(el);
      // the paragraphs that follow a big float keep the line of the text
      if (hasFloatAround(item.paragraph)) el.style.display = "inline";
      if (config.translationMode !== "translation") {
        deferUnit(el, deferredContainer(item.paragraph));
      }
    }
    // the batches go on the road one after the other, three at a time
    const batches = [];
    for (let i = 0; i < items.length; i += BATCH_SIZE) batches.push(items.slice(i, i + BATCH_SIZE));
    let index = 0;
    const workers = Array.from({ length: Math.min(CONCURRENCY, batches.length) }, async () => {
      while (index < batches.length) {
        const batch = batches[index++];
        await translateBatch(batch, config);
      }
    });
    await Promise.all(workers);
    // the title of the page is translated as well
    if (config.translateTitle) translateTitle(config);
  } finally {
    state.running = false;
  }
}

/** The title of the page. */
async function translateTitle(config) {
  const title = document.title;
  if (!title || document.querySelector("[data-mt-title]")) return;
  const reply = await chrome.runtime.sendMessage({
    type: "MT_TRANSLATE",
    texts: [title],
    from: "auto",
    to: config.targetLanguage || "zh-CN",
    service: config.translationService || "bing"
  });
  if (!reply?.ok || !reply.translations?.[0]) return;
  const span = document.createElement("span");
  span.setAttribute("data-mt-title", "1");
  span.style.display = "none";
  document.title = title + " --- " + reply.translations[0];
  document.head.appendChild(span);
}

/** Remove everything the extension put on the page. */
function clearPage() {
  revealAllDeferred();
  restoreClamps();
  for (const paragraph of state.paragraphs) showSource(paragraph);
  document.querySelectorAll("mt-x, mt-para, .mt-para, [data-mt-filled]").forEach((el) => el.remove());
  document.querySelectorAll("[data-mt-done]").forEach((el) => el.removeAttribute("data-mt-done"));
  const title = document.querySelector("[data-mt-title]");
  if (title) {
    document.title = title.textContent.split(" --- ")[0] || document.title;
    title.remove();
  }
  state.paragraphs = [];
}

/** Turn the translation of the page on or off. */
async function togglePage() {
  const config = state.config || await getConfig();
  state.config = config;
  state.mode = config.translationMode || "dual";
  if (state.enabled) {
    state.enabled = false;
    clearPage();
    return false;
  }
  state.enabled = true;
  applyThemeVars(config);
  applySiteCss();
  await translatePage();
  return true;
}

/** Switch between the dual mode and the "translation only" mode. */
function toggleMode() {
  state.mode = state.mode === "dual" ? "translation" : "dual";
  document.documentElement.classList.toggle("mt-translation-only", state.mode === "translation");
  if (state.mode === "translation") {
    revealAllDeferred();
    for (const paragraph of state.paragraphs) hideSource(paragraph);
  } else {
    for (const paragraph of state.paragraphs) showSource(paragraph);
  }
  return state.mode;
}

/* ----------------------------------------------------------------- the messages */

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || typeof message.type !== "string") return false;
  switch (message.type) {
    case "MT_PING":
      sendResponse({ ok: true, version: chrome.runtime.getManifest().version });
      return false;
    case "MT_TOGGLE_PAGE":
      togglePage().then((enabled) => sendResponse({ ok: true, enabled }));
      return true;
    case "MT_TOGGLE_MODE":
      sendResponse({ ok: true, mode: toggleMode() });
      return false;
    case "MT_CLEAR_CACHE":
      clearPage();
      sendResponse({ ok: true });
      return false;
    case "MT_GET_STATE":
      sendResponse({
        ok: true,
        enabled: state.enabled,
        mode: state.mode,
        units: document.querySelectorAll("mt-x, mt-para, .mt-para").length
      });
      return false;
    default:
      return false;
  }
});
