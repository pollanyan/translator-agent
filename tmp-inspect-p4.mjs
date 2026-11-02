#!/usr/bin/env node
// 检查 P4 页面在**我们触发之前**的 DOM 状态：
// 谁翻了它（原版 in-place？还是我们？）、我们的存储配置是什么。
import puppeteer from 'puppeteer-core'

const URL_ = process.argv[2] ?? 'https://en.wikipedia.org/wiki/Translation'
const OUR_ID = process.env.OUR_ID ?? 'kogdaglalgijnnnkfeohjbfffllmhdnj'

const browser = await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222', protocolTimeout: 120_000 })

// 唤醒我们自己的 SW（不打开 popup 页）
const swTarget = browser.targets().find((t) => t.type() === 'service_worker' && t.url().includes(OUR_ID))
const worker = swTarget ? await swTarget.worker() : null
console.log('[insp] SW:', swTarget?.url(), 'worker?', !!worker)
if (worker) {
  const cfg = await worker.evaluate(async () => {
    const all = await chrome.storage.local.get(null)
    return Object.fromEntries(Object.entries(all).map(([k, v]) => [k, JSON.stringify(v).slice(0, 400)]))
  })
  console.log('[insp] 我们的存储:', JSON.stringify(cfg, null, 1))
}

const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 900 }).catch(() => undefined)
await page.goto(URL_, { waitUntil: 'domcontentloaded', timeout: 90_000 })
await new Promise((r) => setTimeout(r, 10_000))

const state = await page.evaluate(() => {
  const ps = Array.from(document.querySelectorAll('#mw-content-text p')).slice(0, 5)
  return {
    imtState: document.documentElement?.getAttribute('imt-state'),
    ourWrappers: document.querySelectorAll('.immersive-translate-target-wrapper[data-imt-agent]').length,
    anyWrappers: document.querySelectorAll('.immersive-translate-target-wrapper').length,
    inPlaceOurs: document.querySelectorAll('[data-imt-translation-only="1"][data-imt-agent]').length,
    inPlaceTheirs: document.querySelectorAll('[data-imt-translation-only="1"]:not([data-imt-agent])').length,
    sampleP: ps.map((p) => (p.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 70)),
  }
})
console.log('[insp] 页面状态:', JSON.stringify(state, null, 1))
await page.close()
await browser.disconnect()
