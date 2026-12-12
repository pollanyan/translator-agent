#!/usr/bin/env node
/**
 * F-365 / F-367 真机探针：**整页翻译 + 滚动增量 + 重译**下不应出现
 * `[imt-insert-skip] duplicate wrapper detected`。
 *
 * 复现用户 2026-12-12 截图（github.com/EvilFreelancer/acpbox）：
 * 旧构建里同一段落的 loading 被插两次 ⇒ 探到自己的译文 wrapper ⇒ 告警。
 *
 * 用法：npm run build && node tools/probe-duplicate-wrapper.mjs [url]
 */
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

import puppeteer from 'puppeteer-core'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const EDGE =
  process.env.BROWSER_PATH ??
  process.env.EDGE_PATH ??
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
const URL_ = process.argv[2] ?? 'https://github.com/EvilFreelancer/acpbox'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: false,
  protocolTimeout: 240000,
  args: [
    '--no-sandbox',
    '--window-size=1400,1000',
    `--user-data-dir=/tmp/probe-dup-${Date.now()}`,
    '--disable-extensions-except=' + resolve(root, 'dist'),
    '--load-extension=' + resolve(root, 'dist'),
  ],
})

const duplicates = []
const errors = []
const warnings = []

try {
  const target = await browser.waitForTarget(
    (t) => t.type() === 'service_worker' && t.url().startsWith('chrome-extension://'),
    { timeout: 40000 },
  )
  console.log('extension:', target.url())

  const page = await browser.newPage()
  await page.setViewport({ width: 1400, height: 1000 })
  page.on('console', async (msg) => {
    const type = msg.type()
    const text = msg.text()
    if (text.includes('imt-insert-skip')) {
      const args = await Promise.all(msg.args().map((a) => a.jsonValue().catch(() => null)))
      duplicates.push({ text, args, location: msg.location() })
      return
    }
    if (type === 'error') {
      let stack = null
      const args = msg.args()
      let href = null
      for (const arg of args.slice(1)) {
        const value = await arg
          .evaluate((v) => ({
            stack: v instanceof Error ? v.stack : null,
            href: typeof location !== 'undefined' ? location.href : null,
          }))
          .catch(() => null)
        if (value?.stack) stack = value.stack
        if (value?.href) href = value.href
      }
      errors.push({ text: text.slice(0, 300), stack: stack?.slice(0, 1200) ?? null, href })
    }
    if (type === 'warning' || type === 'warn') warnings.push(text.slice(0, 300))
  })
  page.on('pageerror', (e) =>
    errors.push({
      text: 'pageerror: ' + String(e).slice(0, 300),
      stack: e.stack?.slice(0, 1200) ?? null,
    }),
  )

  await page.goto(URL_, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await sleep(3000)
  console.log('title:', await page.title())

  const cdp = await target.createCDPSession()
  const dumpFrames = async (label) => {
    const rows = []
    for (const f of page.frames()) {
      try {
        const info = await f.evaluate(() => ({
          href: location.href,
          hasBody: !!document.body,
          ready: document.readyState,
        }))
        rows.push({ ...info, main: f === page.mainFrame() })
      } catch (e) {
        rows.push({
          href: f.url(),
          evalError: String(e).slice(0, 80),
          main: f === page.mainFrame(),
        })
      }
    }
    console.log(`frames@${label}:`, JSON.stringify(rows))
  }

  const send = (type, payload = {}) =>
    cdp.send('Runtime.evaluate', {
      expression: `(async () => {
        const tabs = await chrome.tabs.query({});
        const t = tabs.find((x) => x.url && x.url.indexOf(${JSON.stringify(new URL(URL_).host)}) >= 0);
        if (!t) return 'no tab';
        await chrome.tabs.sendMessage(t.id, ${JSON.stringify({ type, payload })});
        return 'ok ' + t.id;
      })()`,
      awaitPromise: true,
      returnByValue: true,
    })

  const scrollPass = async (label) => {
    const height = await page.evaluate(() => document.documentElement.scrollHeight)
    let y = 0
    let step = 0
    while (y < height - 900 && step < 30) {
      y += 700
      step += 1
      await page.evaluate((top) => window.scrollTo(0, top), y)
      await sleep(700)
      const state = await page.evaluate(() => ({
        wrappers: document.querySelectorAll('[class*="target-wrapper"]').length,
        loading: document.querySelectorAll('[data-immersive-translate-loading-id]').length,
      }))
      console.log(`  ${label} step ${step}`, JSON.stringify(state), 'dup=', duplicates.length)
    }
    await sleep(4000)
  }

  console.log('—— 第 1 轮：整页翻译 + 滚动到底 ——')
  await dumpFrames('before-start')
  const r1 = await send('translate:start', { area: 'body' })
  console.log('translate:start =>', r1.result?.value ?? r1.exceptionDetails?.text)
  await sleep(3000)
  await scrollPass('pass1')

  console.log('—— 第 2 轮：取消 → 重译 + 再滚一遍 ——')
  const r2 = await send('translate:cancel')
  console.log('translate:cancel =>', r2.result?.value ?? r2.exceptionDetails?.text)
  await sleep(2500)
  await dumpFrames('before-start2')
  const r3 = await send('translate:start', { area: 'body' })
  console.log('translate:start #2 =>', r3.result?.value ?? r3.exceptionDetails?.text)
  await sleep(3000)
  await scrollPass('pass2')

  console.log('\n===== 结果 =====')
  console.log('duplicate 告警:', duplicates.length)
  for (const d of duplicates.slice(0, 5)) console.log(JSON.stringify(d))
  console.log('console.error:', errors.length)
  for (const e of errors.slice(0, 8))
    console.log(' -', e.text, '\n   frame:', e.href, e.stack ? '\n' + e.stack : '')
  console.log('console.warn（其它）:', warnings.length)
  for (const w of warnings.slice(0, 8)) console.log(' -', w)
  console.log(
    duplicates.length === 0 && errors.length === 0
      ? '✅ 无 duplicate 告警、无 console 错误'
      : '❌ 有告警/错误',
  )
  process.exitCode = duplicates.length === 0 && errors.length === 0 ? 0 : 1
} finally {
  await browser.close()
}
