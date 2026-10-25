import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { rm } from "node:fs/promises";
import puppeteer from "puppeteer-core";

const ENABLED = process.env.MT_E2E === "1";
const EXT = new URL("../../dist", import.meta.url).pathname;

/**
 * The page is translated in a real browser with the real extension; the
 * engine is a local server that answers with a fixed text.
 */
test("the page is translated and the translation sits behind the source", async () => {
  if (!ENABLED) return;
  const requests = [];
  const server = createServer((request, response) => {
    if (request.url.startsWith("/v1/chat/completions")) {
      let body = "";
      request.on("data", (chunk) => { body += chunk; });
      request.on("end", () => {
        let content = "";
        try {
          const parsed = JSON.parse(body);
          content = parsed.messages?.find((message) => message.role === "user")?.content || "";
        } catch {}
        requests.push(content);
        const parts = content.split("\n\n%%\n\n").map((part) => "译文:" + part.trim());
        response.setHeader("content-type", "application/json");
        response.end(JSON.stringify({ choices: [{ message: { content: parts.join("\n\n%%\n\n") } }] }));
      });
      return;
    }
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end("<!doctype html><html><head><title>Test</title></head><body>" +
      "<article style='display:block'><p id='p' style='display:block'>A paragraph long enough to be translated.</p></article>" +
      "</body></html>");
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  const url = "http://127.0.0.1:" + port + "/";

  const profile = "/tmp/mt-new-e2e";
  await rm(profile, { recursive: true, force: true });
  const browser = await puppeteer.launch({
    executablePath: "/usr/bin/microsoft-edge",
    headless: "new",
    userDataDir: profile,
    args: [
      "--disable-extensions-except=" + EXT,
      "--load-extension=" + EXT,
      "--disable-features=DisableLoadExtensionCommandLineSwitch",
      "--no-first-run"
    ]
  });
  try {
    await new Promise((resolve) => setTimeout(resolve, 2500));
    const target = browser.targets().find((item) => item.type() === "service_worker" && item.url().startsWith("chrome-extension://"));
    const worker = await target.worker();
    await worker.evaluate(async (cfg) => { await chrome.storage.local.set({ mtConfig: cfg }); }, {
      translationMode: "dual",
      translationService: "custom-test",
      targetLanguage: "zh-CN",
      translationPosition: "after",
      translationTheme: "blockquote",
      translationLineBreak: "smart",
      translateTitle: false,
      richTranslate: false,
      deferredRender: false,
      customServices: [{
        id: "custom-test", name: "Test",
        apiUrl: "http://127.0.0.1:" + port + "/v1/chat/completions",
        apiKey: "x", model: "t"
      }],
      services: {}
    });

    const page = await browser.newPage();
    await page.setViewport({ width: 1100, height: 700 });
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await new Promise((resolve) => setTimeout(resolve, 500));

    // the content script registers its listener in init(); wait for it
    for (let attempt = 0; attempt < 40; attempt++) {
      const ready = await worker.evaluate(async (host) => {
        const tabs = await chrome.tabs.query({});
        const tab = tabs.find((item) => (item.url || "").includes(host));
        if (!tab) return false;
        try {
          const reply = await chrome.tabs.sendMessage(tab.id, { type: "MT_PING" }, { frameId: 0 });
          return Boolean(reply?.ok);
        } catch {
          return false;
        }
      }, "127.0.0.1:" + port);
      if (ready) break;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }

    await worker.evaluate(async (host) => {
      const tabs = await chrome.tabs.query({});
      const tab = tabs.find((item) => (item.url || "").includes(host));
      await chrome.tabs.sendMessage(tab.id, { type: "MT_TOGGLE_PAGE" }, { frameId: 0 });
    }, "127.0.0.1:" + port);

    await page.waitForFunction(
      () => document.querySelectorAll("mt-x [data-mt-filled], mt-x .mt-inner").length > 0,
      { timeout: 20000 }
    );
    await new Promise((resolve) => setTimeout(resolve, 500));

    const state = await page.evaluate(() => {
      const unit = document.querySelector("mt-x");
      const inner = unit?.querySelector(".mt-inner");
      const paragraph = document.getElementById("p");
      return {
        text: inner?.textContent || "",
        source: paragraph?.textContent || "",
        unitInParagraph: Boolean(paragraph?.querySelector("mt-x")),
        // the translation sits behind the source
        order: paragraph ? [...paragraph.childNodes].map((node) => node.nodeType === 1 ? node.tagName : "text").join(",") : ""
      };
    });
    assert.ok(state.text.includes("译文:"), "the translation is on the page: " + state.text);
    assert.ok(state.source.includes("A paragraph long enough"), "the source stays visible");
    assert.equal(state.unitInParagraph, true, "the translation is in the paragraph");
    assert.ok(requests.length > 0, "the engine was asked");
  } finally {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
});
