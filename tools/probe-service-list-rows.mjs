/**
 * 真机 dump「翻译服务」页的**服务列表行**（原版 vs 我方）。
 *
 * 用法：node tools/probe-service-list-rows.mjs <original|ours> > /tmp/svc-<kind>.json
 *
 * 口径：
 *  - 组 = `.settings-v2-service-group`（summary = 组名）；
 *  - 行 = `.settings-v2-service`（identity 的 strong = 服务名）；
 *  - 行内控件 = 按钮文字 / 链接文字 / 可见开关标签。
 * 只取**可见**元素（getBoundingClientRect().height > 2）。
 */
import puppeteer from 'puppeteer-core'
import { resolve } from 'node:path'

const DIR = {
  original: resolve('recovery-v1.36.5-unpack/original-1365'),
  ours: resolve('dist'),
}

const EXTRACT = () => {
  const groups = []
  for (const g of document.querySelectorAll('.settings-v2-service-group')) {
    const summary = g.querySelector('summary')
    const rows = []
    for (const r of g.querySelectorAll('.settings-v2-service')) {
      const vis = (e) => e && e.getBoundingClientRect().height > 2
      const name =
        r.querySelector('.settings-v2-service-identity strong')?.textContent?.trim() ?? ''
      const buttons = [...r.querySelectorAll('button, a')]
        .filter(vis)
        .map((b) => (b.textContent ?? '').trim())
        .filter(Boolean)
      const visibility =
        r.querySelector('.settings-v2-service-visibility')?.textContent?.trim() ?? ''
      rows.push({ name, buttons, visibility })
    }
    groups.push({ group: summary?.textContent?.trim() ?? '', rows })
  }
  return groups
}

const kind = process.argv[2] ?? 'ours'
const b = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: false,
  protocolTimeout: 120000,
  args: [
    '--no-sandbox',
    '--window-size=1400,1000',
    `--user-data-dir=/tmp/svcrows-${kind}-${Date.now()}`,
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
const ok = await p.evaluate(() => {
  const el = [...document.querySelectorAll('.settings-v2-nav-item, [data-nav-id]')].find(
    (e) => e.textContent.trim() === '翻译服务',
  )
  if (!el) return false
  el.click()
  return true
})
if (!ok) {
  console.error('未找到「翻译服务」导航项')
  await b.close()
  process.exit(1)
}
await new Promise((r) => setTimeout(r, 2500))
console.log(JSON.stringify(await p.evaluate(EXTRACT), null, 1))
await b.close()
