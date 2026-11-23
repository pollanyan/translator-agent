#!/usr/bin/env node
/**
 * UI 截图（popup More 抽屉）：把扩展装进真实浏览器，**强制展开 More 抽屉**并截图。
 *
 * 背景（2026-11-23 · v0.0.50/v0.0.51）：`tools/ui-smoke.mjs` 只截 popup 主页，
 * 抽屉（More 抽屉 = 原版 `Fm()`）的布局没人看 —— 而抽屉恰恰是本轮改动最密的地方
 * （「当前网站翻译设置」三态 / 「译文偏好」分段 / 「AI 术语库设置」动作行）。
 * CLAUDE.md 第 4 条要求「AI 必须自己截图、自己看图比对」，故补这个工具。
 *
 * 用法：
 *   NO_SANDBOX=1 node tools/ui-drawer-shot.mjs --ext=dist --out=/tmp/ui-shots/drawer.png
 *
 * 参数：
 *   --ext=<dir>    扩展目录（默认 dist）
 *   --out=<png>    输出截图路径（默认 /tmp/ui-shots/drawer.png）
 *   --browser=edge|chrome   浏览器（默认 edge）
 *   --force-always-lang=<文案>  强制显示「总是翻译 {语言} 页面」行并写入标签
 *                               （用于看布局；数据链路由单测覆盖）
 *
 * 退出码：0 = 截图成功；1 = 浏览器/扩展不可用。
 */

import { createRequire } from 'node:module'
import { existsSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const require = createRequire(import.meta.url)
const puppeteer = require('puppeteer-core')

const EDGE = '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
const CFT157 =
  '/tmp/cft-157/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'

function arg(name, fallback) {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : fallback
}

const ext = resolve(arg('ext', 'dist'))
const out = resolve(arg('out', '/tmp/ui-shots/drawer.png'))
const executablePath = arg('browser', 'edge') === 'chrome' ? CFT157 : EDGE

if (!existsSync(ext)) {
  console.error(`扩展目录不存在：${ext}`)
  process.exit(1)
}
if (!existsSync(executablePath)) {
  console.error(`浏览器二进制不存在：${executablePath}`)
  process.exit(1)
}
mkdirSync(dirname(out), { recursive: true })

const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  protocolTimeout: 90_000,
  userDataDir: mkdtempSync(join(tmpdir(), 'drawer-shot-')),
  args: [
    '--no-sandbox',
    '--disable-gpu',
    '--disable-dev-shm-usage',
    '--no-first-run',
    '--disable-features=DisableLoadExtensionCommandLineSwitch',
    // Chrome 137+ 加载未打包扩展必需（采集器 / ui-smoke 踩过同一个坑）。
    '--enable-unsafe-extension-debugging',
    `--disable-extensions-except=${ext}`,
    `--load-extension=${ext}`,
  ],
})

try {
  // MV3 service worker 惰性：先等 6s 让它起来，再从 target 里取扩展 id。
  await new Promise((r) => setTimeout(r, 6000))
  const targets = browser.targets()
  const sw = targets.find(
    (t) => t.type() === 'service_worker' && t.url().startsWith('chrome-extension://'),
  )
  const anyExt = targets.find((t) => t.url().startsWith('chrome-extension://'))
  let extensionId = (sw ?? anyExt)?.url().split('/')[2]
  if (!extensionId) {
    const client = await browser.target().createCDPSession()
    const res = await client.send('Extensions.loadUnpacked', { path: ext })
    extensionId = res?.id ?? null
  }
  if (!extensionId) {
    console.error('扩展装载失败（命令行 + CDP 两条路都不通）')
    process.exitCode = 1
  } else {
    const page = await browser.newPage()
    await page.setViewport({ width: 480, height: 1000, deviceScaleFactor: 2 })
    await page.goto(`chrome-extension://${extensionId}/popup.html`, { waitUntil: 'networkidle0' })
    await new Promise((r) => setTimeout(r, 1200))
    // 强制展开 More 抽屉（真实场景要点「更多功能」，这里直接置 hidden=false）
    await page.evaluate(() => {
      const drawer = document.getElementById('more-drawer')
      if (drawer) drawer.hidden = false
      const overlay = document.getElementById('more-drawer-overlay')
      if (overlay) overlay.hidden = false
    })
    // 可选：把「总是翻译 {语言} 页面」行强制显示（模拟真实页面语言已知时的样子）。
    // 数据链路（页面语言 → 行可见性 → 勾选态）由单测覆盖，这里只看布局/样式。
    const alwaysLangLabel = arg('force-always-lang', '')
    if (alwaysLangLabel) {
      await page.evaluate((label) => {
        const row = document.getElementById('always-translate-lang-row')
        if (row) row.hidden = false
        const text = document.getElementById('always-translate-lang-text')
        if (text) text.textContent = label
        const toggle = document.getElementById('always-translate-lang')
        if (toggle) toggle.checked = true
      }, alwaysLangLabel)
    }
    await new Promise((r) => setTimeout(r, 400))
    await page.screenshot({ path: out })
    console.log(`[ui-drawer-shot] 截图 → ${out}`)
  }
} finally {
  await browser.close()
}
