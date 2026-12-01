/**
 * 截取**我们**的 Options 设置页（与 `tools/shot-original-options.mjs` 同口径，
 * 便于逐项形态比对）。
 *
 * 用法：
 *   node tools/shot-our-options.mjs [tab] [theme]
 *     tab   = general | advanced | webpage | translation | shortcut | services | ai | about
 *     theme = dark | light（默认 dark）
 *
 * 产出：/tmp/our-options-<tab>-<theme>.png
 */
import puppeteer from 'puppeteer-core'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

const TABS = [
  'general',
  'advanced',
  'webpage',
  'translation',
  'shortcut',
  'services',
  'ai',
  'about',
]

const EXT = resolve('dist')
if (!existsSync(EXT)) {
  console.error('找不到我们的扩展目录:', EXT, '（先 npm run build）')
  process.exit(1)
}

const argTab = process.argv[2]
const theme = process.argv[3] ?? 'dark'
const tabs = argTab && argTab !== 'all' ? [argTab] : TABS

const b = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: true,
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    `--user-data-dir=/tmp/our-opt-clean-${theme}-${Date.now()}`,
    `--disable-extensions-except=${EXT}`,
    `--load-extension=${EXT}`,
  ],
})

try {
  const target = await b.waitForTarget((t) => t.url().startsWith('chrome-extension://'), {
    timeout: 20000,
  })
  const ext = new URL(target.url()).host
  console.log('我们的扩展 id:', ext)

  for (const tab of tabs) {
    const p = await b.newPage()
    await p.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 })
    await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: theme }])
    await p.goto(`chrome-extension://${ext}/options.html`, { waitUntil: 'networkidle0' })
    await new Promise((r) => setTimeout(r, 2500))

    await p.evaluate((t) => {
      const el = document.querySelector(`[data-tab="${t}"], a[href*="${t}"]`)
      if (el) el.click()
      else if (location.hash !== `#/${t}`) location.hash = `#/${t}`
    }, tab)
    await new Promise((r) => setTimeout(r, 1800))

    await p.screenshot({
      path: `/tmp/our-options-${tab}-${theme}.png`,
      fullPage: true,
    })
    console.log(`our-options-${tab}-${theme}.png`)
    await p.close()
  }
} finally {
  await b.close()
}
