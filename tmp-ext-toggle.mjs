import puppeteer from 'puppeteer-core'
const ORIGINAL_ID = 'amkbmndfnliijdhojkpoglbnaaahippg'
const b = await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222', protocolTimeout: 60000 })

const p = await b.newPage()
await p.goto(`chrome://extensions/?id=${ORIGINAL_ID}`, { waitUntil: 'domcontentloaded' })
await new Promise((r) => setTimeout(r, 1500))
const res = await p.evaluate((id) => {
  const manager = document.querySelector('extensions-manager')
  const list = manager?.shadowRoot?.querySelector('extensions-item-list')
  const items = list?.shadowRoot?.querySelectorAll('extensions-item') ?? []
  for (const item of items) {
    if (item.id !== id) continue
    const toggle = item.shadowRoot?.querySelector('#enableToggle')
    if (!toggle) return 'no-toggle'
    const on = toggle.getAttribute('aria-pressed') === 'true'
    if (on) return 'already-on'
    toggle.click()
    return 'toggled-on'
  }
  return 'not-found'
}, ORIGINAL_ID)
console.log('[ext]', res)
await p.close().catch(() => undefined)
await new Promise((r) => setTimeout(r, 3000))
await b.disconnect()
