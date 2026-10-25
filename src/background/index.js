/**
 * The background of the extension: it holds the configuration and it talks
 * to the translation services (the content script may not do that itself, a
 * page may not reach the network).
 */
import { DEFAULT_CONFIG, readConfig, writeConfig } from "../shared/config.js";
import { translate } from "./services.js";

/** The configuration of the user. */
const storage = {
  async get(key) {
    const data = await chrome.storage.local.get(key);
    return data?.[key];
  },
  async set(data) {
    await chrome.storage.local.set(data);
  }
};

/** The tabs that are translated right now. */
const translatedTabs = new Set();

chrome.runtime.onInstalled.addListener(async () => {
  const current = await readConfig(storage);
  await writeConfig(storage, current);
});

/** The popup and the options page ask for the configuration. */
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message.type !== "string") return false;
  switch (message.type) {
    case "MT_GET_CONFIG":
      readConfig(storage).then((config) => sendResponse({ ok: true, config }));
      return true;
    case "MT_SET_CONFIG":
      writeConfig(storage, message.patch || {}).then((config) => sendResponse({ ok: true, config }));
      return true;
    case "MT_TRANSLATE":
      translateTexts(message, sender).then((result) => sendResponse(result));
      return true;
    case "MT_TOGGLE_TAB":
      toggleTab(message.tabId).then((result) => sendResponse(result));
      return true;
    default:
      return false;
  }
});

/** Translate a list of texts with the service of the user. */
async function translateTexts(message, sender) {
  const texts = Array.isArray(message.texts) ? message.texts : [];
  if (!texts.length) return { ok: true, translations: [] };
  const config = await readConfig(storage);
  const service = message.service || config.translationService;
  // the settings of a service: either a known one or one the user added
  const serviceConfig = (config.services && config.services[service])
    || (config.customServices || []).find((entry) => entry.id === service)
    || {};
  try {
    const translations = await translate(texts, {
      service,
      from: message.from || "auto",
      to: message.to || config.targetLanguage,
      config: serviceConfig
    });
    return { ok: true, translations };
  } catch (error) {
    return { ok: false, error: String(error?.message || error) };
  }
}

/** Turn the translation of a tab on or off. */
async function toggleTab(tabId) {
  const target = tabId ?? (await currentTabId());
  if (target == null) return { ok: false, error: "没有标签页" };
  try {
    const reply = await chrome.tabs.sendMessage(target, { type: "MT_TOGGLE_PAGE" }, { frameId: 0 });
    if (reply?.enabled) translatedTabs.add(target);
    else translatedTabs.delete(target);
    return { ok: true, enabled: Boolean(reply?.enabled) };
  } catch (error) {
    return { ok: false, error: String(error?.message || error) };
  }
}

async function currentTabId() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0]?.id ?? null;
}

/** The context menu of the original: translate the page. */
chrome.contextMenus?.create?.({
  id: "mt-translate-page",
  title: "翻译此页面",
  contexts: ["page"]
}).catch?.(() => {});
chrome.contextMenus?.onClicked?.addListener?.((info, tab) => {
  if (info.menuItemId === "mt-translate-page") toggleTab(tab?.id);
});
