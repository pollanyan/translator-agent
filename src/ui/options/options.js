/**
 * The options page: it reads the configuration of the user, shows it and
 * writes it back when something changes.
 */
import { THEMES, THEME_LABELS } from "../../content/themes.js";

const FIELDS = [
  "translationService", "targetLanguage", "translationMode", "translationPosition",
  "translationTheme", "translationLineBreak", "translateTitle", "forceTranslateAll",
  "richTranslate", "deferredRender"
];

const themeSelect = document.getElementById("translationTheme");
for (const theme of THEMES) {
  const option = document.createElement("option");
  option.value = theme;
  option.textContent = THEME_LABELS[theme] || theme;
  themeSelect.appendChild(option);
}

async function load() {
  const reply = await chrome.runtime.sendMessage({ type: "MT_GET_CONFIG" });
  const config = reply?.config || {};
  for (const field of FIELDS) {
    const element = document.getElementById(field);
    if (!element) continue;
    if (element.type === "checkbox") element.checked = Boolean(config[field]);
    else element.value = config[field] ?? "";
  }
}

async function save() {
  const patch = {};
  for (const field of FIELDS) {
    const element = document.getElementById(field);
    if (!element) continue;
    patch[field] = element.type === "checkbox" ? element.checked : element.value;
  }
  await chrome.runtime.sendMessage({ type: "MT_SET_CONFIG", patch });
  const saved = document.getElementById("saved");
  saved.textContent = "已保存";
  setTimeout(() => { saved.textContent = ""; }, 1500);
}

for (const field of FIELDS) {
  document.getElementById(field)?.addEventListener("change", save);
}

load();
