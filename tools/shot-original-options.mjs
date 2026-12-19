/**
 * 截取**原版** Immersive Translate v1.36.5 的 Options 设置页（供形态比对）。
 *
 * 用法：
 *   node tools/shot-original-options.mjs [tab] [theme]
 *     tab   = general | advanced | webpage | translation | shortcut | services | ai | about
 *             （省略 ⇒ 依次截全部）
 *     theme = dark | light（默认 dark）
 *
 * 产出：/tmp/orig-options-<tab>-<theme>.png
 *
 * ⚠️ 原版 Options 需要**登录态 / 配置态**才有完整内容；未登录时顶部会显示
 *   「登录 / 注册」，下方设置项仍可渲染。
 */
import puppeteer from 'puppeteer-core'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

const ORIG = resolve('recovery-v1.36.5-unpack/original-1365')
if (!existsSync(ORIG)) {
  console.error('找不到原版 assets:', ORIG)
  process.exit(1)
}

/**
 * 原版 v1.36.5 modern 设置页的 hash 路由（`a.settings-v2-nav-item[href]`）。
 *
 * ⚠️ 取证：原版导航项的 `href` 是 `#general` / `#services` / `#shortcuts` /
 *   `#import_export` / `#about`（真机 DOM dump）。
 *   ⇒ **不是**我们用的 `advanced` / `webpage` / `translation` / `shortcut` / `ai`。
 */
const TABS = ['general', 'services', 'shortcuts', 'import_export', 'about']

const argTab = process.argv[2]
const theme = process.argv[3] ?? 'dark'
const tabs = argTab && argTab !== 'all' ? [argTab] : TABS

const b = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: true,
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    `--user-data-dir=/tmp/orig-opt-${theme}-${Date.now()}`,
    `--disable-extensions-except=${ORIG}`,
    `--load-extension=${ORIG}`,
  ],
})

try {
  const target = await b.waitForTarget((t) => t.url().startsWith('chrome-extension://'), {
    timeout: 20000,
  })
  const ext = new URL(target.url()).host
  console.log('原版扩展 id:', ext)

  for (const tab of tabs) {
    const p = await b.newPage()
    await p.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 })
    await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: theme }])
    // ⚠️ v1.36.5 的**默认设置页是 modern（v2）** —— `options.html` 是 legacy 页。
    //   （ALIGNMENT F-088 / v0.0.80：原版与我们都统一到 modern 入口。）
    await p.goto(`chrome-extension://${ext}/options-v2.html`, { waitUntil: 'networkidle0' })
    await new Promise((r) => setTimeout(r, 2500))

    // 切到目标页签（原版是 hash 路由：`#/general` 等）。
    await p.evaluate((t) => {
      const el = document.querySelector(`a.settings-v2-nav-item[href="#${t}"]`)
      if (el) el.click()
      else location.hash = `#${t}`
    }, tab)
    await new Promise((r) => setTimeout(r, 2200))

    const h = await p.evaluate(() => {
      const main = document.querySelector('.settings-v2-main, #mount, main') ?? document.body
      return Math.max(main.getBoundingClientRect().height, document.body.scrollHeight)
    })
    await p.screenshot({
      path: `/tmp/orig-options-${tab}-${theme}.png`,
      fullPage: true,
    })
    console.log(`orig-options-${tab}-${theme}.png (h=${Math.ceil(h)})`)
    await p.close()
  }
} finally {
  await b.close()
}
