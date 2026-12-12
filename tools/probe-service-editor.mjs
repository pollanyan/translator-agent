/**
 * 真机 dump「翻译服务」页点某行「配置」后打开的编辑器界面（原版 vs 我方）。
 *
 * 用法：node tools/probe-service-editor.mjs <original|ours> [服务名]
 *
 * 口径：
 *  - 找到 `.settings-v2-service` 行里 identity 文本等于服务名的行；
 *  - 点它行内文本为「配置」的 <a> / <button>；
 *  - dump：URL hash + 可见弹层的（标题 / 按钮 / 字段 label / 正文文本）。
 */
import puppeteer from 'puppeteer-core'
import { resolve } from 'node:path'

const DIR = {
  original: resolve('recovery-v1.35.4-unpack/original-1354'),
  ours: resolve('dist'),
}

const EXTRACT = () => {
  const vis = (e) => e && e.getBoundingClientRect().height > 2
  const layers = []
  for (const el of document.querySelectorAll(
    'dialog, [role="dialog"], .settings-v2-service-editor, .settings-v2-drawer, [class*="drawer"]',
  )) {
    if (!vis(el)) continue
    const box = el.closest('dialog,[role="dialog"],.settings-v2-service-editor') ?? el
    if (layers.some((l) => l.el === box)) continue
    layers.push({
      el: box,
      cls: box.className,
      title: box.querySelector('h1,h2,h3,[class*="title"]')?.textContent?.trim() ?? '',
      buttons: [...box.querySelectorAll('button,a')]
        .filter(vis)
        .map((b) => (b.textContent ?? '').trim())
        .filter(Boolean),
      labels: [...box.querySelectorAll('label, .settings-v2-general-copy strong, [class*="label"]')]
        .filter(vis)
        .map((b) => (b.textContent ?? '').trim())
        .filter(Boolean),
      text: (box.innerText ?? '').replace(/\n{2,}/g, '\n').slice(0, 1200),
    })
  }
  return { hash: location.hash, layers }
}

const kind = process.argv[2] ?? 'ours'
const serviceName = process.argv[3] ?? (kind === 'original' ? '微软翻译' : '微软翻译')

const b = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: false,
  protocolTimeout: 120000,
  args: [
    '--no-sandbox',
    '--window-size=1400,1000',
    `--user-data-dir=/tmp/svced-${kind}-${Date.now()}`,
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
const out = await p.evaluate(EXTRACT)
console.log(JSON.stringify(out, null, 1))
await b.close()
