#!/usr/bin/env node
// 干净探针：禁用原版扩展 → 只跑我们自己的 → 看我们能翻多少段。
// 用途：验证「P4 漏译 26%/38%」是不是**原版同时在页面上翻译**造成的污染。
import puppeteer from 'puppeteer-core'

const URL_ = process.argv[2] ?? 'https://en.wikipedia.org/wiki/Translation'
const OUR_ID = process.env.OUR_ID ?? 'kogdaglalgijnnnkfeohjbfffllmhdnj'
const ORIGINAL_ID = 'amkbmndfnliijdhojkpoglbnaaahippg'
const DISABLE_ORIGINAL = process.env.KEEP_ORIGINAL !== '1'

const browser = await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222', protocolTimeout: 180_000 })

async function setExtensionEnabled(extensionId, enabled) {
  const page = await browser.newPage()
  try {
    await page.goto(`chrome://extensions/?id=${extensionId}`, { waitUntil: 'domcontentloaded' })
    await new Promise((r) => setTimeout(r, 1500))
    return await page.evaluate(
      (id, want) => {
        const manager = document.querySelector('extensions-manager')
        const list = manager?.shadowRoot?.querySelector('extensions-item-list')
        const items = list?.shadowRoot?.querySelectorAll('extensions-item') ?? []
        for (const item of items) {
          if (item.id !== id) continue
          const toggle = item.shadowRoot?.querySelector('#enableToggle')
          if (!toggle) return false
          const on = toggle.getAttribute('aria-pressed') === 'true'
          if (on === want) return 'already'
          toggle.click()
          return 'toggled'
        }
        return 'not-found'
      },
      extensionId,
      enabled,
    )
  } finally {
    await page.close().catch(() => undefined)
  }
}

if (DISABLE_ORIGINAL) {
  console.log('[clean] 禁用原版扩展:', await setExtensionEnabled(ORIGINAL_ID, false))
  await new Promise((r) => setTimeout(r, 2000))
}

// 唤醒我们的 SW（MV3 懒启动）
async function wakeOurWorker() {
  for (let i = 0; i < 20; i += 1) {
    const t = browser.targets().find((x) => x.type() === 'service_worker' && x.url().includes(OUR_ID))
    if (t) return t
    const p = await browser.newPage()
    try {
      await p.goto('about:blank')
      const session = await p.createCDPSession()
      await session.send('ServiceWorker.enable').catch(() => undefined)
      await session
        .send('ServiceWorker.startWorker', { scopeURL: `chrome-extension://${OUR_ID}/` })
        .catch(() => undefined)
      await session.detach().catch(() => undefined)
    } finally {
      await p.close().catch(() => undefined)
    }
    await new Promise((r) => setTimeout(r, 1000))
  }
  return undefined
}
const swTarget = await wakeOurWorker()
if (!swTarget) {
  console.log('[clean] 唤醒 SW 失败')
  process.exit(1)
}
const worker = await swTarget.worker()
console.log('[clean] SW:', swTarget.url())

// patch fetch（抓请求/响应）
await worker.evaluate(() => {
  globalThis.__netlog = []
  const orig = globalThis.fetch
  globalThis.fetch = async function (...args) {
    let entry = null
    try {
      const input = args[0]
      const init = args[1] || {}
      const url = typeof input === 'string' ? input : input?.url ?? String(input)
      let body = init.body
      if (body && typeof body !== 'string') body = String(body)
      entry = {
        url: String(url).slice(0, 200),
        method: init.method || 'GET',
        body: body ? String(body).slice(0, 300000) : null,
        t: Date.now(),
      }
      globalThis.__netlog.push(entry)
    } catch {}
    const response = await orig.apply(this, args)
    try {
      if (entry) {
        entry.status = response.status
        entry.response = (await response.clone().text()).slice(0, 300000)
      }
    } catch {}
    return response
  }
  return true
})

const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 900 }).catch(() => undefined)
await page.goto(URL_, { waitUntil: 'domcontentloaded', timeout: 90_000 })
await new Promise((r) => setTimeout(r, 8000))

const before = await page.evaluate(() => ({
  imtState: document.documentElement?.getAttribute('imt-state'),
  ourWrappers: document.querySelectorAll('.immersive-translate-target-wrapper[data-imt-agent]').length,
  theirWrappers: document.querySelectorAll('.immersive-translate-target-wrapper:not([data-imt-agent])').length,
  theirInPlace: document.querySelectorAll('[data-imt-translation-only="1"]:not([data-imt-agent])').length,
  zh: (document.body?.innerText.match(/[一-鿿]/g) ?? []).length,
}))
console.log('[clean] 触发前:', JSON.stringify(before))

// 触发我们自己的整页翻译（直接给内容脚本发指令，不开 popup 页）
const tabId = await worker.evaluate(async (prefix) => {
  const tabs = await chrome.tabs.query({})
  const hit = tabs.filter((t) => (t.url || '').startsWith(prefix)).sort((a, b) => b.index - a.index)[0]
  if (!hit) return null
  const r = await chrome.tabs.sendMessage(hit.id, { type: 'translate:start', payload: { to: 'zh-CN' } })
  return { tabId: hit.id, resp: JSON.stringify(r ?? null).slice(0, 200) }
}, URL_.slice(0, 40))
console.log('[clean] 触发:', JSON.stringify(tabId))

for (let i = 0; i < 30; i += 1) {
  await new Promise((r) => setTimeout(r, 5000))
  const st = await page
    .evaluate(() => ({
      ours: document.querySelectorAll('.immersive-translate-target-wrapper[data-imt-agent]').length,
      theirs: document.querySelectorAll('.immersive-translate-target-wrapper:not([data-imt-agent])').length,
    }))
    .catch(() => ({}))
  console.log(`[clean] t+${(i + 1) * 5}s ours=${st.ours} theirs=${st.theirs}`)
  if (st.ours > 100) break
}

// 滚动
await page.evaluate(async () => {
  const step = window.innerHeight
  const height = document.body.scrollHeight
  for (let y = 0; y < height; y += step) {
    window.scrollTo(0, y)
    await new Promise((r) => setTimeout(r, 700))
  }
  window.scrollTo(0, 0)
  await new Promise((r) => setTimeout(r, 800))
})
await new Promise((r) => setTimeout(r, 20_000))

const after = await page.evaluate(() => {
  const ps = Array.from(document.querySelectorAll('#mw-content-text p'))
  const untranslated = []
  for (const p of ps) {
    const text = (p.innerText || '').replace(/\s+/g, ' ').trim()
    if (!text || text.length < 40) continue
    // 译文元素是 P 的兄弟（after 位置）或后代
    const next = p.nextElementSibling
    const has =
      p.querySelector('.immersive-translate-target-wrapper[data-imt-agent]') ||
      (next && next.matches?.('.immersive-translate-target-wrapper[data-imt-agent]'))
    if (has) continue
    untranslated.push(text.slice(0, 90))
  }
  return {
    ours: document.querySelectorAll('.immersive-translate-target-wrapper[data-imt-agent]').length,
    theirs: document.querySelectorAll('.immersive-translate-target-wrapper:not([data-imt-agent])').length,
    pTotal: ps.length,
    untranslated: untranslated.length,
    samples: untranslated.slice(0, 8),
  }
})
console.log('[clean] 结果:', JSON.stringify(after, null, 1))

const netlog = await worker.evaluate(() => globalThis.__netlog ?? [])
console.log('[clean] 请求数:', netlog.length)
const bad = netlog.filter((e) => e.status && e.status >= 400)
console.log('[clean] 失败请求:', bad.length, bad.slice(0, 5).map((e) => `${e.status} ${e.url.slice(0, 80)}`))

await browser.disconnect()
