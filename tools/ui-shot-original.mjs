#!/usr/bin/env node
/** 加载原版（当前基线 v1.36.5 解包目录）截 popup / options，供与本项目逐张比对。 */
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const EDGE = '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
const ORIG = resolve('recovery-v1.36.5-unpack/original-1365')
const OURS = resolve('dist')
const OUT = '/tmp/ui-original'
mkdirSync(OUT, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

for (const [tag, dir] of [
  ['orig', ORIG],
  ['ours', OURS],
]) {
  const browser = await puppeteer.launch({
    executablePath: EDGE,
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      `--disable-extensions-except=${dir}`,
      `--load-extension=${dir}`,
      `--user-data-dir=/tmp/ui-original-profile-${tag}`,
    ],
  })
  try {
    await sleep(4000)
    const t = (await browser.targets()).find((x) => x.url().startsWith('chrome-extension://'))
    if (!t) {
      console.log(tag, 'no extension target')
      continue
    }
    const id = new URL(t.url()).host
    const page = await browser.newPage()
    await page.setViewport({ width: 440, height: 780, deviceScaleFactor: 2 })
    await page.goto(`chrome-extension://${id}/popup.html`, { waitUntil: 'networkidle2' })
    await sleep(1200)
    await page.screenshot({ path: `${OUT}/${tag}-popup.png` })
    await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 })
    await page.goto(`chrome-extension://${id}/options.html`, { waitUntil: 'networkidle2' })
    await sleep(1200)
    await page.screenshot({ path: `${OUT}/${tag}-options.png` })
    console.log(tag, 'id=', id, 'ok')
  } finally {
    await browser.close()
  }
}
