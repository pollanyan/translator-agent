// 截取我们的 popup（暗色 / 亮色）供人工比对。
//
// ⚠️ 2026-11-29 修复：**必须加载真实扩展**（`--load-extension=dist`）。
// 之前用 `file://dist/popup.html` 打开 ⇒ 没有扩展上下文 ⇒
//   ① `chrome.i18n.getMessage` 不存在 ⇒ `t()` 回退成键名（截图里出现 `ui_23141370`）；
//   ② `chrome.runtime.getManifest()` 不存在 ⇒ 版本号空白；
//   ③ `chrome.tabs.query` 不存在 ⇒ 拿不到当前标签页 ⇒ 状态/下拉都是空壳。
// 三者都会让截图**与真实 popup 不一致**，误导比对。
//
// 用法：node tools/shot-popup.mjs [dark|light]
// 产出：/tmp/popup-<theme>.png
import puppeteer from 'puppeteer-core'
import { resolve } from 'node:path'

const theme = process.argv[2] ?? 'dark'
const extensionPath = resolve('dist')

const b = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: true,
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    `--user-data-dir=/tmp/shot-ext-${theme}`,
    `--disable-extensions-except=${extensionPath}`,
    `--load-extension=${extensionPath}`,
  ],
})

try {
  // 找到扩展的 popup 页面（service worker 或扩展视图）。
  const target = await b.waitForTarget(
    (t) => t.url().startsWith(`chrome-extension://`) || t.type() === 'background_page',
    { timeout: 15000 },
  )
  const extensionId = new URL(target.url()).host
  const popupUrl = `chrome-extension://${extensionId}/popup.html`

  const p = await b.newPage()
  await p.setViewport({ width: 330, height: 700, deviceScaleFactor: 1 })
  await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: theme }])
  await p.goto(popupUrl, { waitUntil: 'networkidle0' })
  await new Promise((r) => setTimeout(r, 1200))

  const h = await p.evaluate(() => document.body.getBoundingClientRect().height)
  await p.screenshot({
    path: `/tmp/popup-${theme}.png`,
    clip: { x: 0, y: 0, width: 330, height: Math.ceil(h) },
  })
  console.log(`popup-${theme}.png (${330}x${Math.ceil(h)})  ext=${extensionId}`)
} finally {
  await b.close()
}
