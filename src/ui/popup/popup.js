/**
 * The popup: it turns the translation of the page on or off, switches
 * between the two modes and opens the options page.
 */
const status = document.getElementById("status");

async function activeTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0];
}

async function send(type) {
  const tab = await activeTab();
  if (!tab?.id) return null;
  try {
    return await chrome.tabs.sendMessage(tab.id, { type }, { frameId: 0 });
  } catch (error) {
    status.textContent = "这个页面不能注入扩展";
    return null;
  }
}

async function refresh() {
  const tab = await activeTab();
  if (!tab?.id) return;
  try {
    const state = await chrome.tabs.sendMessage(tab.id, { type: "MT_GET_STATE" }, { frameId: 0 });
    document.getElementById("toggle").textContent = state?.enabled ? "停止翻译" : "翻译此页面";
    document.getElementById("mode").textContent = state?.mode === "translation" ? "仅译文" : "双语对照";
  } catch {
    document.getElementById("toggle").textContent = "翻译此页面";
  }
}

document.getElementById("toggle").addEventListener("click", async () => {
  await send("MT_TOGGLE_PAGE");
  await refresh();
});

document.getElementById("mode").addEventListener("click", async () => {
  await send("MT_TOGGLE_MODE");
  await refresh();
});

document.getElementById("options").addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
});

refresh();
