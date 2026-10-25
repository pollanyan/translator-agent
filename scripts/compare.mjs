#!/usr/bin/env node
/**
 * Compare the rendering of the original extension and of ours.
 *
 * The same page is rendered by both, and every block that carries a
 * translation is compared: where the translation sits, the wrapper around it,
 * the computed styles and the text the reader sees. The differences are
 * grouped by their kind, so that a whole class of differences shows up at
 * once - and every group names the blocks it belongs to.
 *
 * A local file can be given instead of a URL. It is then served under the
 * name wikipedia.test, so that the site rules of the original apply to it
 * exactly as they do on the real page - and the comparison is the same every
 * time, which a live page is not (its content changes and the original
 * translates a varying number of blocks).
 *
 * Usage: node scripts/compare.mjs [url|file ...]
 */
import puppeteer from "puppeteer-core";
import { rm, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { createServer } from "node:http";

const OURS = new URL("../dist", import.meta.url).pathname;
const URLS = process.argv.slice(2).length ? process.argv.slice(2) : [
  "https://code.claude.com/docs/en/desktop-linux",
  "https://gpe.wikipedia.org/wiki/Wikipedia#cite_note-auto1-2",
  "https://github.com/deepseek-ai/deepseek-harness/blob/master/README.md",
  "https://developer.chrome.google.cn/docs/modern-web-guidance/get-started"
];
/** The original extension, which is not redistributable. */
const ORIGIN = process.env.MT_ORIGINAL_EXTENSION
  || "/home/yanbaoliang/.config/microsoft-edge/Default/Extensions/amkbmndfnliijdhojkpoglbnaaahippg/1.34.3_0";
if (!existsSync(ORIGIN + "/manifest.json")) {
  console.log("[real] skipped: the original extension is not available");
  process.exit(0);
}

/** A local file is served under the name wikipedia.test. */
const LOCAL_HOST = "wikipedia.test";
const localFiles = URLS.filter((entry) => existsSync(entry));

const collect = () => {
  const STYLE_PROPERTIES = [
    "display", "margin", "padding", "borderLeftWidth", "borderLeftStyle", "borderLeftColor",
    "borderTopWidth", "borderTopStyle", "borderRadius", "boxShadow", "backgroundColor",
    "lineHeight", "fontSize", "fontWeight", "fontStyle", "textDecorationLine", "textDecorationColor",
    "whiteSpace", "verticalAlign", "opacity", "filter"
  ];
  const normalize = (value) => String(value || "").replace(/\s+/g, " ").trim();
  const fingerprint = (el) => {
    if (!el) return null;
    const style = getComputedStyle(el);
    const out = {};
    for (const property of STYLE_PROPERTIES) out[property] = style[property];
    return out;
  };
  /** The chain of tags and classes, the original's names folded into ours. */
  const structure = (el) => {
    const parts = [];
    let node = el;
    for (let i = 0; i < 4 && node; i++) {
      const cls = String(node.className || "")
        .replace(/immersive-translate-target-translation-block-wrapper-theme-/g, "mt-theme-block-")
        .replace(/immersive-translate-target-translation-inline-wrapper-theme-/g, "mt-theme-inline-")
        .replace(/immersive-translate-target-translation-theme-/g, "mt-theme-")
        .replace(/immersive-translate-target-translation-block-wrapper/g, "mt-box.mt-block")
        .replace(/immersive-translate-target-translation-inline-wrapper/g, "mt-box.mt-inline")
        .replace(/immersive-translate-target-wrapper/g, "mt-x.mt-unit")
        .replace(/immersive-translate-target-inner/g, "mt-inner")
        .replace(/\bnotranslate\b/g, "")
        .split(/\s+/).filter(Boolean).sort().join(".");
      parts.push(node.tagName.toLowerCase() + (cls ? "." + cls : ""));
      node = node.firstElementChild;
    }
    return parts.join(" > ");
  };
  const out = [];
  const blocks = [...document.querySelectorAll("p, li, td, th, h1, h2, h3, h4, h5, h6, blockquote, dd, dt, figcaption, summary")];
  blocks.forEach((block, index) => {
    const target = block.querySelector("mt-x, .mt-para")
      || block.querySelector("font.immersive-translate-target-wrapper");
    if (!target) return;
    const inner = target.querySelector(".mt-inner, .immersive-translate-target-inner") || target;
    const box = target.querySelector(".mt-box, .immersive-translate-target-translation-block-wrapper, .immersive-translate-target-translation-inline-wrapper");
    const translation = normalize(inner.textContent);
    // the source of the block: its own text without the translation. The
    // original decides inline vs block by the length of the source (YC in
    // entry.js), so the length has to be known to judge the decision.
    const source = normalize(block.textContent).replace(translation, " ").replace(/\s+/g, " ").trim();
    const boxClass = box ? String(box.className) : "";
    const wrapperKind = /translation-inline-wrapper|mt-inline/.test(boxClass) ? "inline"
      : /translation-block-wrapper|mt-block/.test(boxClass) ? "block" : "?";
    out.push({
      index,
      tag: block.tagName,
      structure: structure(target),
      boxStructure: box ? structure(box) : null,
      target: fingerprint(target),
      box: fingerprint(box),
      inner: fingerprint(inner),
      brInside: Boolean(target.querySelector("br")),
      text: normalize(inner.textContent).slice(0, 40),
      source: source.slice(0, 80),
      words: source.split(" ").length,
      chars: source.length,
      wrapperKind,
      // where the translation sits: inside the link of the source, after the
      // source element, or as a sibling of a text node. The tag of the
      // translation itself is not part of it (the two sides use different
      // elements), the way from the translation to the block is.
      placement: (() => {
        const path = [];
        let node = target.parentElement;
        for (let i = 0; node && node !== block && i < 6; i++) {
          path.unshift(node.tagName.toLowerCase());
          node = node.parentElement;
        }
        return path.join(">");
      })(),
      // the original hides a translation until the container of the block
      // becomes visible (data-imt-deferred-display)
      deferred: Boolean(target.hasAttribute("data-imt-deferred-display")
        || target.hasAttribute("data-mt-deferred-display")),
      hidden: getComputedStyle(target).display === "none",
      // where the block is: a deferred translation waits for its block
      rect: (() => {
        const r = block.getBoundingClientRect();
        return { top: Math.round(r.top), left: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height) };
      })(),
      viewport: { w: window.innerWidth, h: window.innerHeight },
      // the text the page shows for the block: with a hidden translation only
      // the source is visible
      visible: normalize(block.innerText || block.textContent).slice(0, 60),
      // where the block lives: a cell of a table, an item of a list, a plain
      // paragraph - this decides how the translation is rendered
      inCell: Boolean(block.closest("th, td")),
      inList: Boolean(block.closest("ul, ol")),
      listItem: block.tagName === "LI",
      parentTag: block.parentElement ? block.parentElement.tagName : null,
      // the markup of the block, to see what the original puts around the
      // translation when the two sides render it differently
      html: block.outerHTML.slice(0, 1400)
    });
  });
  return out;
};

async function run(side, extensionPath, url, resolver) {
  const profile = "/tmp/mt-real-" + side + "-" + Date.now();
  await rm(profile, { recursive: true, force: true }).catch(() => {});
  const browser = await puppeteer.launch({
    executablePath: "/usr/bin/microsoft-edge", headless: "new", userDataDir: profile,
    args: ["--disable-extensions-except=" + extensionPath, "--load-extension=" + extensionPath,
      "--disable-features=DisableLoadExtensionCommandLineSwitch", "--no-first-run"]
      .concat(resolver ? ["--host-resolver-rules=" + resolver] : [])
  });
  await new Promise((r) => setTimeout(r, 3000));
  const target = browser.targets().find((t) => t.type() === "service_worker" && t.url().startsWith("chrome-extension://"));
  const worker = await target.worker();
  if (side === "ours") {
    await worker.evaluate(async (cfg) => { await chrome.storage.local.set({ mtConfig: cfg }); }, {
      translationMode: "dual", translationService: "bing", targetLanguage: "zh-CN",
      translationPosition: "after", translationLineBreak: "smart",
      // the same theme on both sides, otherwise the differences of the styles
      // drown the differences of the structure
      translationTheme: "blockquote"
    });
  } else {
    const keys = await worker.evaluate(async () => Object.keys(await chrome.storage.local.get(null)));
    const cfgKey = keys.find((k) => /config/i.test(k)) || "fullLocalUserConfig";
    await worker.evaluate(async (k, p) => {
      const all = await chrome.storage.local.get(null);
      const current = all[k] && typeof all[k] === "object" ? all[k] : {};
      await chrome.storage.local.set({ [k]: { ...current, ...p } });
    }, cfgKey, {
      translationMode: "dual", translationService: "bing", targetLanguage: "zh-CN",
      translationPosition: "after", translationTheme: "blockquote"
    });
  }
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 1000 });
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  await new Promise((r) => setTimeout(r, 2500));
  if (side === "ours") {
    await worker.evaluate(async (h) => {
      const tabs = await chrome.tabs.query({});
      const tab = tabs.find((t) => (t.url || "").includes(h));
      try { await chrome.tabs.sendMessage(tab.id, { type: "MT_TOGGLE_PAGE" }, { frameId: 0 }); } catch {}
    }, new URL(url).host);
  } else {
    for (let attempt = 1; attempt <= 6; attempt++) {
      await page.bringToFront();
      await page.keyboard.down("Alt"); await page.keyboard.press("w"); await page.keyboard.up("Alt");
      await new Promise((r) => setTimeout(r, 12000));
      const st = await page.evaluate(() => document.documentElement.getAttribute("imt-state") || "");
      if (st === "dual" || st === "translation") break;
      console.error("[real] original not in translation mode, attempt " + attempt);
    }
  }
  // both sides translate by viewport: scroll to the bottom and back
  const scrollThrough = () => page.evaluate(async () => {
    const step = window.innerHeight;
    const height = document.body.scrollHeight;
    for (let y = 0; y < height; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 350));
    }
    window.scrollTo(0, 0);
    await new Promise((r) => setTimeout(r, 500));
  });
  await scrollThrough();
  await new Promise((r) => setTimeout(r, 15000));
  // A translation that arrives while the page has already moved on waits for
  // its block (the deferred render of the original). A second pass gives both
  // sides the chance to show it - without it the comparison measures the
  // speed of the engine, not the behaviour.
  await scrollThrough();
  await new Promise((r) => setTimeout(r, 5000));
  const rows = await page.evaluate(collect);
  await page.screenshot({ path: "/tmp/real-" + side + "-" + Buffer.from(url).toString("base64url").slice(0, 24) + ".png" });
  await browser.close();
  return rows;
}

for (const entry of URLS) {
  console.log("\n=========== " + entry);
  // a local file is served under the name of the site it was taken from, so
  // that the site rules of the original apply to it
  let url = entry;
  let server = null;
  let resolver = "";
  if (localFiles.includes(entry)) {
    const html = await readFile(entry, "utf8");
    server = createServer((request, response) => {
      response.setHeader("content-type", "text/html; charset=utf-8");
      response.end(html);
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = server.address().port;
    url = "http://" + LOCAL_HOST + "/wiki/Wikipedia";
    resolver = "MAP " + LOCAL_HOST + " 127.0.0.1:" + port;
  }
  const ours = await run("ours", OURS, url, resolver);
  const orig = await run("orig", ORIGIN, url, resolver);
  if (server) await new Promise((resolve) => server.close(resolve));
  const byIndex = (rows) => new Map(rows.map((row) => [row.index, row]));
  const oursByIndex = byIndex(ours);
  const origByIndex = byIndex(orig);
  const kinds = new Map();
  const note = (kind, index, value) => {
    if (!kinds.has(kind)) kinds.set(kind, new Map());
    const bucket = kinds.get(kind);
    const key = JSON.stringify(value);
    if (!bucket.has(key)) bucket.set(key, { value, count: 0, blocks: [] });
    const entry = bucket.get(key);
    entry.count++;
    if (entry.blocks.length < 3) entry.blocks.push(index);
  };
  for (const [index, o] of oursByIndex) {
    const g = origByIndex.get(index);
    if (!g) continue;
    if (o.structure !== g.structure) note("structure", index, { ours: o.structure, orig: g.structure });
    for (const scope of ["target", "box", "inner"]) {
      const a = o[scope] || {};
      const b = g[scope] || {};
      for (const property of Object.keys(a)) {
        if (a[property] !== b[property]) {
          note(scope + " " + property, index, { ours: a[property], orig: b[property] });
        }
      }
    }
    if (o.brInside !== g.brInside) note("br inside", index, { ours: o.brInside, orig: g.brInside });
    if (o.placement !== g.placement) note("placement", index, { ours: o.placement, orig: g.placement });
    if (o.deferred !== g.deferred) note("deferred display", index, { ours: o.deferred, orig: g.deferred });
    if (o.hidden !== g.hidden) note("hidden translation", index, { ours: o.hidden, orig: g.hidden });
    // the text the reader sees: a hidden translation leaves the source
    if (o.visible !== g.visible) note("visible text", index, { ours: o.visible, orig: g.visible });
  }
  console.log("translations ours:", ours.length, "| original:", orig.length);
  for (const [kind, bucket] of kinds) {
    console.log("-- " + kind + " (" + [...bucket.values()].reduce((sum, e) => sum + e.count, 0) + " blocks, " + bucket.size + " variants)");
    for (const entry of bucket.values()) {
      console.log("   x" + entry.count + " " + JSON.stringify(entry.value) + "  (blocks " + entry.blocks.join(", ") + ")");
      // the identity of the first blocks of the group: without it a difference
      // like "the guide bar is missing" can not be assigned to a kind of block
      for (const index of entry.blocks.slice(0, 3)) {
        const describe = (row) => row
          ? [
            row.tag + (row.inCell ? "/cell" : "") + (row.listItem ? "/li" : ""),
            "wrapper=" + row.wrapperKind,
            "src=" + JSON.stringify((row.source || "").slice(0, 30)),
            "words=" + row.words + " chars=" + row.chars,
            "the length rule says: " + (row.words <= 4 && row.chars <= 24 ? "inline" : "block"),
            "text=" + JSON.stringify(row.text.slice(0, 20))
          ].join(" ")
          : "-";
        console.log("       #" + index + " ours: " + describe(oursByIndex.get(index)));
        console.log("       #" + index + " orig: " + describe(origByIndex.get(index)));
        if (kind.includes("hidden") || kind.includes("deferred")) {
          const row = oursByIndex.get(index);
          const g = origByIndex.get(index);
          console.log("       #" + index + " rect ours: " + JSON.stringify(row?.rect) + " viewport: " + JSON.stringify(row?.viewport));
          console.log("       #" + index + " rect orig: " + JSON.stringify(g?.rect) + " viewport: " + JSON.stringify(g?.viewport));
        }
        if (kind.includes("box display") || kind.includes("placement")) {
          console.log("       #" + index + " ours html: " + (oursByIndex.get(index)?.html || "").replace(/\s+/g, " "));
          console.log("       #" + index + " orig html: " + (origByIndex.get(index)?.html || "").replace(/\s+/g, " "));
        }
      }
    }
  }
}
