#!/usr/bin/env node
/**
 * Build the extension into dist/.
 *
 * Three entry points (the background, the content script and the two UI
 * pages) are bundled with esbuild; everything else (the manifest, the
 * stylesheet, the icons) is copied as it is.
 *
 * Usage: node scripts/build.mjs [--watch]
 */
import * as esbuild from "esbuild";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "src");
const dist = path.join(root, "dist");
const watch = process.argv.includes("--watch");

/** The entry points of the extension. */
const ENTRIES = [
  { in: path.join(src, "background/index.js"), out: "background.js" },
  { in: path.join(src, "content/index.js"), out: "content.js" },
  { in: path.join(src, "ui/popup/popup.js"), out: "ui/popup.js" },
  { in: path.join(src, "ui/options/options.js"), out: "ui/options.js" }
];

const options = {
  bundle: true,
  format: "esm",
  target: "chrome116",
  platform: "browser",
  minify: !watch,
  sourcemap: watch ? "inline" : false,
  logLevel: "info"
};

async function copyStatic() {
  await mkdir(path.join(dist, "ui"), { recursive: true });
  await cp(path.join(src, "manifest.json"), path.join(dist, "manifest.json"));
  await cp(path.join(src, "content/styles.css"), path.join(dist, "content.css"));
  await cp(path.join(src, "ui/popup/popup.html"), path.join(dist, "ui/popup.html"));
  await cp(path.join(src, "ui/options/options.html"), path.join(dist, "ui/options.html"));
  if (existsSync(path.join(src, "icons"))) {
    await cp(path.join(src, "icons"), path.join(dist, "icons"), { recursive: true });
  }
}

async function buildOnce() {
  await rm(dist, { recursive: true, force: true });
  await mkdir(dist, { recursive: true });
  await Promise.all(ENTRIES.map((entry) => esbuild.build({
    ...options,
    entryPoints: [entry.in],
    outfile: path.join(dist, entry.out)
  })));
  await copyStatic();
  const manifest = JSON.parse(await readFile(path.join(dist, "manifest.json"), "utf8"));
  console.log("[build] dist/ ready: " + manifest.name + " " + manifest.version);
}

if (watch) {
  await buildOnce();
  for (const entry of ENTRIES) {
    const context = await esbuild.context({ ...options, entryPoints: [entry.in], outfile: path.join(dist, entry.out) });
    await context.watch();
  }
  console.log("[build] watching");
} else {
  await buildOnce();
}
