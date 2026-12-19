/**
 * 真机精确量「启用富文本翻译」字段的字号 / 开关尺寸 / 颜色（原版 vs 我方）。
 *
 * 用法：node tools/probe-editor-field-style.mjs <original|ours> [服务名]
 */
import puppeteer from 'puppeteer-core'
import { resolve } from 'node:path'

const DIR = {
  original: resolve('recovery-v1.36.5-unpack/original-1365'),
  ours: resolve('dist'),
}

const EXTRACT = () => {
  const out = []
  const pick = (label, el) => {
    if (!el) return out.push({ label, missing: true })
    const r = el.getBoundingClientRect()
    const s = getComputedStyle(el)
    out.push({
      label,
      tag: el.tagName.toLowerCase(),
      cls: (el.className || '').toString().slice(0, 50),
      rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)],
      fontSize: s.fontSize,
      fontWeight: s.fontWeight,
      lineHeight: s.lineHeight,
      color: s.color,
      background: s.backgroundColor,
      borderRadius: s.borderRadius,
      appearance: s.appearance,
      text: (el.textContent ?? '').trim().slice(0, 40),
    })
  }
  pick('label-span', document.querySelector('#enableRichTranslate-label'))
  pick('small', document.querySelector('.service-field-copy small'))
  pick('switch', document.querySelector('#enableRichTranslate, #free-rich'))
  pick('h3', document.querySelector('#svc-editor-name, .service-setting-header h3'))
  pick('intro', document.querySelector('#svc-editor-intro, .service-setting-header-introduction'))
  pick('h2', document.querySelector('#svc-editor-title, .settings-v2-drawer-header h2'))
  const copy = document.querySelector('.service-field-copy')
  pick('copy', copy)
  return out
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
    `--user-data-dir=/tmp/fs-${kind}-${Date.now()}`,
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
