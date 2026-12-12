/**
 * 真机验证设置页的**服务图标**（2026-12-12）。
 *
 * 验两件事：
 *  ① **服务列表行**有 32×32 图标（自绘 data URI，圆形）；
 *  ② **配置抽屉头**有 48×48 图标（自绘 data URI）。
 *
 * ⚠️ 原版图标是**内联 base64**（不是 CDN，见 ALIGNMENT §5.1），
 *   但属第三方品牌素材 ⇒ 禁区不搬 ⇒ 我方自绘 ⇒ **形状不同是预期的**，
 *   本探针验的是「**有没有渲染 + 尺寸对不对 + 是不是自绘**」。
 *
 * 用法：node tools/probe-service-icons.mjs
 */
import puppeteer from 'puppeteer-core'
import { resolve } from 'node:path'

const DIR = resolve('dist')

const b = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: false,
  protocolTimeout: 120000,
  args: [
    '--no-sandbox',
    '--window-size=1400,1000',
    `--user-data-dir=/tmp/icons-${Date.now()}`,
    `--disable-extensions-except=${DIR}`,
    `--load-extension=${DIR}`,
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
await p.goto(`chrome-extension://${id}/options.html`, { waitUntil: 'domcontentloaded' })
await p.waitForSelector('.settings-v2-shell', { timeout: 40000 }).catch(() => {})
await new Promise((r) => setTimeout(r, 6000))

// 打开「翻译服务」页。
await p.evaluate(() => {
  const el = [...document.querySelectorAll('.settings-v2-nav-item, [data-nav-id]')].find(
    (e) => e.textContent.trim() === '翻译服务',
  )
  el?.click()
})
await new Promise((r) => setTimeout(r, 2500))

const result = {}

// ————————————————————————————————————————————————————————————————
// ① 服务列表行
// ————————————————————————————————————————————————————————————————
result.listRows = await p.evaluate(() => {
  const rows = [...document.querySelectorAll('.settings-v2-service')]
  return rows.map((row) => {
    const img = row.querySelector('.settings-v2-service-identity img')
    if (!img) return { name: row.querySelector('strong')?.textContent ?? null, hasIcon: false }
    const r = img.getBoundingClientRect()
    const cs = getComputedStyle(img)
    return {
      name: row.querySelector('strong')?.textContent ?? null,
      hasIcon: true,
      attrWidth: img.getAttribute('width'),
      attrHeight: img.getAttribute('height'),
      renderedWidth: Math.round(r.width),
      renderedHeight: Math.round(r.height),
      borderRadius: cs.borderRadius,
      srcHead: (img.getAttribute('src') ?? '').slice(0, 30),
      isDataUri: (img.getAttribute('src') ?? '').startsWith('data:image/svg+xml'),
      isRemote: /^https?:/i.test(img.getAttribute('src') ?? ''),
      alt: img.getAttribute('alt'),
    }
  })
})

// ————————————————————————————————————————————————————————————————
// ② 抽屉头
// ————————————————————————————————————————————————————————————————
await p.evaluate(() => {
  const row = document.querySelector('.settings-v2-service')
  const btn = [...row.querySelectorAll('button, a')].find((x) => x.textContent.trim() === '配置')
  btn?.click()
})
await new Promise((r) => setTimeout(r, 1500))

result.drawerIcon = await p.evaluate(() => {
  const img = document.querySelector('#svc-editor-icon')
  if (!img) return { missing: true }
  const r = img.getBoundingClientRect()
  const src = img.getAttribute('src') ?? ''
  return {
    hidden: img.hidden,
    attrWidth: img.getAttribute('width'),
    attrHeight: img.getAttribute('height'),
    renderedWidth: Math.round(r.width),
    renderedHeight: Math.round(r.height),
    isDataUri: src.startsWith('data:image/svg+xml'),
    isRemote: /^https?:/i.test(src),
    alt: img.getAttribute('alt'),
    visible: r.width > 0 && r.height > 0,
  }
})

console.log(JSON.stringify(result, null, 2))
await b.close()
