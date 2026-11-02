#!/usr/bin/env node
// 读原版扩展的 storage：看它的模式 / 自动翻译设置
import puppeteer from 'puppeteer-core'

const ORIGINAL_ID = 'amkbmndfnliijdhojkpoglbnaaahippg'
const browser = await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222', protocolTimeout: 60_000 })

let swTarget = browser.targets().find((t) => t.type() === 'service_worker' && t.url().includes(ORIGINAL_ID))
if (!swTarget) {
  // 唤醒：打开一次扩展页（不是 popup 的功能页，只是让它起来）
  const p = await browser.newPage()
  await p.goto(`chrome-extension://${ORIGINAL_ID}/manifest.json`, { waitUntil: 'domcontentloaded' }).catch(() => undefined)
  await p.close().catch(() => undefined)
  await new Promise((r) => setTimeout(r, 1500))
  swTarget = browser.targets().find((t) => t.type() === 'service_worker' && t.url().includes(ORIGINAL_ID))
}
console.log('[orig] SW:', swTarget?.url())
if (!swTarget) process.exit(1)
const worker = await swTarget.worker()
const all = await worker.evaluate(async () => {
  const v = await chrome.storage.local.get(null)
  const out = {}
  for (const [k, val] of Object.entries(v)) {
    const s = JSON.stringify(val)
    if (s.length > 600) out[k] = s.slice(0, 600) + `…(${s.length})`
    else out[k] = s
  }
  return out
})
for (const [k, v] of Object.entries(all)) console.log('  ', k, '=', v)
await browser.disconnect()
