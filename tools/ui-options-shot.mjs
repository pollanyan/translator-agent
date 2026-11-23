#!/usr/bin/env node
/**
 * UI 截图（设置页「更多进阶设置」里的语言列表块）。
 *
 * 背景（2026-11-23 · v0.0.53）：本轮在设置页新增了原版 `BNe()`「更多进阶设置」
 * 折叠面板 + 两个语言列表块（总是翻译的语言 / 永不翻译的语言，原版 `N4()`）。
 * `tools/ui-smoke.mjs` 只截设置页首屏，而新块在折叠面板里 ⇒ 没人看得见。
 * CLAUDE.md 第 4 条要求「AI 必须自己截图、自己看图比对」，故补这个工具。
 *
 * 用法：
 *   NO_SANDBOX=1 node tools/ui-options-shot.mjs --ext=dist --out=/tmp/ui-shots/options-lang.png
 *
 * 参数：
 *   --ext=<dir>          扩展目录（默认 dist）
 *   --out=<png>          输出截图路径（默认 /tmp/ui-shots/options-lang.png）
 *   --browser=edge|chrome
 *   --open-picker        额外展开「编辑」弹出层（看候选语言列表的布局）
 *   --full               整页截图（不裁剪）
 *
 * 退出码：0 = 截图成功；1 = 浏览器/扩展不可用。
 */

import { existsSync, mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import puppeteer from 'puppeteer-core'

const EDGE = '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
const CFT157 =
  '/tmp/cft-157/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'

function arg(name, fallback) {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : fallback
}

const ext = resolve(arg('ext', 'dist'))
const out = resolve(arg('out', '/tmp/ui-shots/options-lang.png'))
const executablePath = arg('browser', 'edge') === 'chrome' ? CFT157 : EDGE
const openPicker = process.argv.includes('--open-picker')
const fullPage = process.argv.includes('--full')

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
  userDataDir: mkdtempSync(join(tmpdir(), 'options-shot-')),
  args: [
    '--no-sandbox',
    '--disable-gpu',
    '--disable-dev-shm-usage',
    '--no-first-run',
    '--disable-features=DisableLoadExtensionCommandLineSwitch',
    '--enable-unsafe-extension-debugging',
    `--disable-extensions-except=${ext}`,
    `--load-extension=${ext}`,
  ],
})

try {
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
    await page.setViewport({ width: 1280, height: 1000, deviceScaleFactor: 2 })
    await page.goto(`chrome-extension://${extensionId}/options.html`, { waitUntil: 'networkidle0' })
    await new Promise((r) => setTimeout(r, 1500))
    // 展开「更多进阶设置」折叠面板，并（可选）点开「编辑」弹出层
    await page.evaluate((withPicker) => {
      const details = document.getElementById('lang-pattern-details')
      if (details) {
        details.open = true
        details.scrollIntoView({ block: 'center' })
      }
      if (withPicker) {
        const button = document.getElementById('always-lang-edit')
        if (button) button.click()
      }
    }, openPicker)
    await new Promise((r) => setTimeout(r, 600))
    await page.screenshot({ path: out, fullPage })
    console.log(`已截图：${out}`)
  }
} finally {
  await browser.close()
}
