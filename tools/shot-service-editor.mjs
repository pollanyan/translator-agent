/**
 * 真机截图：点某行「配置」后打开的编辑器（原版 vs 我方）。
 *
 * 用法：node tools/shot-service-editor.mjs <original|ours> [服务名] <输出路径>
 */
import puppeteer from 'puppeteer-core'
import { resolve } from 'node:path'

const DIR = {
  original: resolve('recovery-v1.36.5-unpack/original-1365'),
  ours: resolve('dist'),
}

const kind = process.argv[2] ?? 'ours'
const serviceName = process.argv[3] ?? '微软翻译'
const out = process.argv[4] ?? `/tmp/shot-${kind}.png`

const b = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: false,
  protocolTimeout: 120000,
  args: [
    '--no-sandbox',
    '--window-size=1400,1000',
    `--user-data-dir=/tmp/shot-${kind}-${Date.now()}`,
    `--disable-extensions-except=${DIR[kind]}`,
    `--load-extension=${DIR[kind]}`,
    '--disable-features=OverlayScrollbar',
  ],
})
const tg = await b.waitForTarget(
  (x) => x.type() === 'service_worker' && x.url().startsWith('chrome-extension://'),
  { timeout: 40000 },
)
const id = new URL(tg.url()).host
const p = await b.newPage()
await p.setViewport({ width: 1400, height: 1000 })
await p.goto(`chrome-extension://${id}/options${kind === 'original' ? '-modern' : ''}.html`, {
  waitUntil: 'domcontentloaded',
})
await p.waitForSelector('.settings-v2-shell', { timeout: 40000 }).catch(() => {})
await new Promise((r) => setTimeout(r, 6000))
await p.evaluate(() => {
  const el = [...document.querySelectorAll('.settings-v2-nav-item, [data-nav-id]')].find(
    (e) => e.textContent.trim() === '翻译服务',
  )
  el?.click()
})
await new Promise((r) => setTimeout(r, 2500))
const clicked = await p.evaluate((name) => {
  const row = [...document.querySelectorAll('.settings-v2-service')].find(
    (r) =>
      (r.querySelector('.settings-v2-service-identity strong')?.textContent ?? '').trim() === name,
  )
  if (!row) return 'no-row'
  const btn = [...row.querySelectorAll('button, a')].find(
    (b) => (b.textContent ?? '').trim() === '配置',
  )
  if (!btn) return 'no-button'
  btn.click()
  return 'clicked'
}, serviceName)
console.error(`click=${clicked}`)
await new Promise((r) => setTimeout(r, 2500))
await p.screenshot({ path: out })
console.log(out)
await b.close()
