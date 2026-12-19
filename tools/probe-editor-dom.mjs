/**
 * 真机取「配置」编辑器的**完整 DOM 快照**（原版 vs 我方）。
 *
 * 用法：node tools/probe-editor-dom.mjs <original|ours> [服务名]
 */
import puppeteer from 'puppeteer-core'
import { resolve } from 'node:path'

const DIR = {
  original: resolve('recovery-v1.36.5-unpack/original-1365'),
  ours: resolve('dist'),
}

const EXTRACT = () => {
  const root = document.querySelector('.settings-v2-service-editor, .svc-editor')
  if (!root) return { missing: true }
  const html = root.outerHTML
  return {
    open: root.open ?? null,
    cls: root.className,
    // 只留结构骨架（去掉冗长的 style 属性）
    html: html.replace(/ style="[^"]*"/g, '').slice(0, 20000),
  }
}

const kind = process.argv[2] ?? 'ours'
const serviceName = process.argv[3] ?? '微软翻译'

const b = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: false,
  protocolTimeout: 120000,
  args: [
    '--no-sandbox',
    '--window-size=1400,1000',
    `--user-data-dir=/tmp/dom-${kind}-${Date.now()}`,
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
await p.evaluate((name) => {
  const row = [...document.querySelectorAll('.settings-v2-service')].find(
    (r) =>
      (r.querySelector('.settings-v2-service-identity strong')?.textContent ?? '').trim() === name,
  )
  const btn =
    row &&
    [...row.querySelectorAll('button, a')].find((b) => (b.textContent ?? '').trim() === '配置')
  btn?.click()
}, serviceName)
await new Promise((r) => setTimeout(r, 3000))
console.log(JSON.stringify(await p.evaluate(EXTRACT), null, 1))
await b.close()
