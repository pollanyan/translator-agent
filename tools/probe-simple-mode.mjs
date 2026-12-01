#!/usr/bin/env node
/** 真浏览器验证：popup 简洁模式开关点击后隐藏非核心控件。 */
import puppeteer from 'puppeteer-core'
import { resolve } from 'node:path'

const EDGE = '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
const EXT = resolve('dist')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: true,
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    `--disable-extensions-except=${EXT}`,
    `--load-extension=${EXT}`,
    '--user-data-dir=/tmp/simple-mode-profile',
  ],
})
try {
  await sleep(4000)
  const t = (await browser.targets()).find((x) => x.url().startsWith('chrome-extension://'))
  const id = new URL(t.url()).host
  const page = await browser.newPage()
  await page.setViewport({ width: 440, height: 780, deviceScaleFactor: 2 })
  await page.goto(`chrome-extension://${id}/popup.html`, { waitUntil: 'networkidle2' })
  await sleep(1200)
  const before = await page.evaluate(() => ({
    checked: document.getElementById('simple-mode-toggle')?.getAttribute('aria-checked'),
    bodyClass: document.body.className,
    serviceVisible: !!document.querySelector('.service-block')?.getClientRects().length,
    gridVisible: !!document.querySelector('.grid-2')?.getClientRects().length,
  }))
  await page.click('#simple-mode-toggle')
  await sleep(800)
  const after = await page.evaluate(() => ({
    checked: document.getElementById('simple-mode-toggle')?.getAttribute('aria-checked'),
    bodyClass: document.body.className,
    serviceVisible: !!document.querySelector('.service-block')?.getClientRects().length,
    gridVisible: !!document.querySelector('.grid-2')?.getClientRects().length,
  }))
  await page.screenshot({ path: '/tmp/simple-mode.png' })
  console.log('BEFORE', JSON.stringify(before))
  console.log('AFTER ', JSON.stringify(after))
  console.log(
    after.checked === 'true' &&
      after.bodyClass.includes('popup-simple-mode') &&
      !after.serviceVisible &&
      !after.gridVisible
      ? '✅ 简洁模式生效'
      : '❌ 简洁模式未生效',
  )
} finally {
  await browser.close()
}
