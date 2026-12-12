/**
 * 真机精确 dump：点某行「配置」后打开的编辑器里**每个可见元素**的几何 + 计算样式。
 *
 * 用法：node tools/probe-editor-geometry.mjs <original|ours> [服务名]
 */
import puppeteer from 'puppeteer-core'
import { resolve } from 'node:path'

const DIR = {
  original: resolve('recovery-v1.35.4-unpack/original-1354'),
  ours: resolve('dist'),
}

const EXTRACT = () => {
  const rows = []
  const root = document.querySelector('.settings-v2-service-editor, .svc-editor')
  if (!root) return { missing: true }
  const rr = root.getBoundingClientRect()
  const cs = getComputedStyle(root)
  rows.push({
    sel: 'ROOT',
    cls: root.className,
    rect: [Math.round(rr.x), Math.round(rr.y), Math.round(rr.width), Math.round(rr.height)],
    display: cs.display,
    position: cs.position,
    opacity: cs.opacity,
    visibility: cs.visibility,
    text: '',
  })
  const panel = root.querySelector('.settings-v2-drawer-panel, .svc-editor-panel')
  if (panel) {
    const pr = panel.getBoundingClientRect()
    const ps = getComputedStyle(panel)
    rows.push({
      sel: 'PANEL',
      cls: panel.className,
      rect: [Math.round(pr.x), Math.round(pr.y), Math.round(pr.width), Math.round(pr.height)],
      display: ps.display,
      position: ps.position,
      transform: ps.transform,
      opacity: ps.opacity,
      visibility: ps.visibility,
      text: '',
    })
  }
  const all = root.querySelectorAll(
    'h2,h3,button,a,label,p,small,input,header,div[class*="header"]',
  )
  for (const el of all) {
    const r = el.getBoundingClientRect()
    const s = getComputedStyle(el)
    const own = [...el.childNodes]
      .filter((n) => n.nodeType === 3)
      .map((n) => n.textContent.trim())
      .join(' ')
      .trim()
    const label = el.getAttribute('aria-label') ?? ''
    const txt = (own || label || (el.textContent ?? '')).trim().slice(0, 60)
    if (!txt) continue
    rows.push({
      sel: el.tagName.toLowerCase(),
      cls: (el.className || '').toString().slice(0, 60),
      rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)],
      display: s.display,
      position: s.position,
      opacity: s.opacity,
      visibility: s.visibility,
      color: s.color,
      text: txt,
    })
  }
  return { rows }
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
    `--user-data-dir=/tmp/geo-${kind}-${Date.now()}`,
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
await new Promise((r) => setTimeout(r, 2500))
console.log(JSON.stringify(await p.evaluate(EXTRACT), null, 1))
await b.close()
