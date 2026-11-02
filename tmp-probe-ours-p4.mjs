#!/usr/bin/env node
// 探针：在真实 Chrome（接管模式）里跑我们自己的扩展，定位「漏译段」的成因。
// 1. 抓我们 SW 的翻译请求（patch fetch）
// 2. 触发整页翻译 + 滚动
// 3. 列出正文里**没有译文元素**的 P
// 4. 判断这些 P 的文本是否出现在请求体里（发出去但没渲染 vs 根本没发）
import puppeteer from 'puppeteer-core'

const URL_ = process.argv[2] ?? 'https://en.wikipedia.org/wiki/Translation'
const ENGINE = process.argv[3] ?? 'bing'

const browser = await puppeteer.connect({
  browserURL: 'http://127.0.0.1:9222',
  protocolTimeout: 120_000,
})

async function findOurExtensionId() {
  const ids = new Set()
  for (const t of browser.targets()) {
    const m = /^chrome-extension:\/\/([a-p]{32})\//.exec(t.url())
    if (m) ids.add(m[1])
  }
  for (const id of ids) {
    const p = await browser.newPage()
    try {
      await p.goto(`chrome-extension://${id}/manifest.json`, { waitUntil: 'domcontentloaded' })
      const raw = await p.evaluate(() => document.body?.innerText ?? '')
      const manifest = JSON.parse(raw)
      if (String(manifest.name ?? '').includes('translator-agent')) return id
    } catch {
      /* ignore */
    } finally {
      await p.close().catch(() => undefined)
    }
  }
  return undefined
}

const ourId = process.env.OUR_ID ?? (await findOurExtensionId())
console.log('[probe] 我们的扩展 id:', ourId)
if (!ourId) process.exit(1)

// 唤醒 SW（打开一次 popup 页）
const popup = await browser.newPage()
await popup.goto(`chrome-extension://${ourId}/popup.html`, { waitUntil: 'domcontentloaded' })
await new Promise((r) => setTimeout(r, 1500))

// patch SW 的 fetch
const swTarget = browser.targets().find((t) => t.type() === 'service_worker' && t.url().includes(ourId))
console.log('[probe] SW target:', swTarget?.url())
if (!swTarget) process.exit(1)
const worker = await swTarget.worker()
if (!worker) {
  console.log('[probe] 拿不到 worker')
  process.exit(1)
}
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
      entry = { url: String(url).slice(0, 300), method: init.method || 'GET', body: body ? String(body).slice(0, 200000) : null, t: Date.now() }
      globalThis.__netlog.push(entry)
    } catch {}
    const response = await orig.apply(this, args)
    try {
      if (entry) {
        entry.status = response.status
        entry.response = (await response.clone().text()).slice(0, 200000)
      }
    } catch {}
    return response
  }
  return true
})
console.log('[probe] fetch 已打补丁')

// 目标页
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 900 }).catch(() => undefined)
await page.goto(URL_, { waitUntil: 'domcontentloaded', timeout: 90_000 })
await new Promise((r) => setTimeout(r, 6000))

// 配置引擎
await popup.evaluate(async (engine) => {
  await chrome.storage.local.set({
    immersiveTranslateConfig: {
      translationService: engine,
      translationMode: 'dual',
      targetLanguage: 'zh-CN',
      translationPosition: 'after',
    },
  })
}, ENGINE)
await new Promise((r) => setTimeout(r, 1000))

// 触发整页翻译
const tabs = await popup.evaluate(async () => (await chrome.tabs.query({})).map((t) => ({ id: t.id, url: t.url, index: t.index })))
const target = tabs.filter((t) => (t.url || '').startsWith(URL_.slice(0, 40))).sort((a, b) => b.index - a.index)[0]
console.log('[probe] 目标标签页:', target?.id, target?.url?.slice(0, 60))
await popup.evaluate(async (id) => {
  await chrome.runtime.sendMessage({ type: 'translate:page', payload: { tabId: id } })
}, target.id)

// 等翻译
for (let i = 0; i < 24; i += 1) {
  await new Promise((r) => setTimeout(r, 5000))
  const st = await page
    .evaluate(() => ({
      wrappers: document.querySelectorAll('.immersive-translate-target-wrapper[data-imt-agent]').length,
      loading: document.querySelectorAll('[class*="immersive-translate-loading"]').length,
    }))
    .catch(() => ({ wrappers: -1 }))
  console.log(`[probe] t+${(i + 1) * 5}s wrappers=${st.wrappers} loading=${st.loading}`)
  if (st.wrappers > 0 && st.loading === 0 && i > 4) break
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
await new Promise((r) => setTimeout(r, 15000))

// 未翻译的 P
const untranslated = await page.evaluate(() => {
  const out = []
  for (const p of document.querySelectorAll('main p, #mw-content-text p')) {
    const has = p.querySelector('.immersive-translate-target-wrapper[data-imt-agent]')
    if (has) continue
    const text = (p.innerText || '').replace(/\s+/g, ' ').trim()
    if (!text || text.length < 40) continue
    const style = getComputedStyle(p)
    out.push({
      text: text.slice(0, 200),
      len: text.length,
      display: style.display,
      w: p.getBoundingClientRect().width,
      h: p.getBoundingClientRect().height,
      inMain: !!p.closest('main'),
    })
  }
  return out
})
console.log('[probe] 未翻译的长段数:', untranslated.length)

const netlog = await worker.evaluate(() => globalThis.__netlog ?? [])
console.log('[probe] 抓到请求数:', netlog.length)
for (const e of netlog.slice(0, 6)) {
  console.log('   ', e.method, e.url.slice(0, 120), 'status', e.status, 'bodyLen', e.body?.length ?? 0)
}

// 交叉检查：未翻译段的文本是否出现在请求体里
const bodies = netlog.map((e) => e.body ?? '').join('\n')
const sent = untranslated.filter((u) => bodies.includes(u.text.slice(0, 60)))
const notSent = untranslated.filter((u) => !bodies.includes(u.text.slice(0, 60)))
console.log('[probe] 出现在请求体里（发了但没渲染）:', sent.length)
console.log('[probe] 根本没出现在请求体（没发出去）:', notSent.length)
for (const u of notSent.slice(0, 8)) {
  console.log('   NOTSENT', u.display, `${u.w}x${u.h}`, '|', u.text.slice(0, 70))
}
for (const u of sent.slice(0, 5)) {
  console.log('   SENT-NO-RENDER', u.display, `${u.w}x${u.h}`, '|', u.text.slice(0, 70))
}

await browser.disconnect()
