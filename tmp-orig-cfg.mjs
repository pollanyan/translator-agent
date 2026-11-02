import puppeteer from 'puppeteer-core'
const ORIGINAL_ID = 'amkbmndfnliijdhojkpoglbnaaahippg'
const b = await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222', protocolTimeout: 60000 })
let t = b.targets().find((x) => x.type() === 'service_worker' && x.url().includes(ORIGINAL_ID))
if (!t) {
  const p = await b.newPage()
  await p.goto(`chrome-extension://${ORIGINAL_ID}/manifest.json`, { waitUntil: 'domcontentloaded' }).catch(() => undefined)
  await p.close().catch(() => undefined)
  await new Promise((r) => setTimeout(r, 2000))
  t = b.targets().find((x) => x.type() === 'service_worker' && x.url().includes(ORIGINAL_ID))
}
const w = await t.worker()
const cfg = await w.evaluate(async () => {
  const a = await chrome.storage.local.get('fullLocalUserConfig')
  return a.fullLocalUserConfig || null
})
for (const [k, v] of Object.entries(cfg || {})) console.log(k, '=', JSON.stringify(v).slice(0, 400))
await b.disconnect()
