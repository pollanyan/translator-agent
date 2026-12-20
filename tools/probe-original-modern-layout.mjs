#!/usr/bin/env node
/** 截图原版（当前基线 v1.36.5）modern 各分区，逐张比对字段布局。 */
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const OUT = '/tmp/orig-modern-layout'
mkdirSync(OUT, { recursive: true })
const ORIG = resolve('recovery-v1.36.5-unpack/original-1365')
const b = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: true,
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    `--disable-extensions-except=${ORIG}`,
    `--load-extension=${ORIG}`,
    '--user-data-dir=/tmp/orig-modern-profile',
  ],
})
try {
  await new Promise((r) => setTimeout(r, 4000))
  const t = (await b.targets()).find((x) => x.url().startsWith('chrome-extension://'))
  const id = new URL(t.url()).host
  const p = await b.newPage()
  await p.setViewport({ width: 1280, height: 900 })
  for (const hash of ['#general', '#services', '#mouse_hover', '#shortcuts']) {
    await p.goto(`chrome-extension://${id}/options-modern.html${hash}`, {
      waitUntil: 'networkidle2',
    })
    await new Promise((r) => setTimeout(r, 1800))
    await p.screenshot({ path: `${OUT}/orig${hash.replace('#', '-')}.png` })
    console.log('shot', hash)
  }
} finally {
  await b.close()
}
