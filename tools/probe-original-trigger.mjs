#!/usr/bin/env node
/**
 * 试验：原版在 docs.python.org 上不翻译，但在 example.com 上能翻译。
 * 怀疑原版把该 URL 记成「已翻译」（storage 缓存 + SW 内存态）。
 *
 * 这里：清 storage → **重启原版扩展**（清 SW 内存态）→ 重开页 → 触发。
 *
 * 用法：node tools/probe-docs.mjs [--url=...]
 */
const args = Object.fromEntries(
  process.argv
    .slice(2)
    .map((a) => a.replace(/^--/, '').split('='))
    .filter(([k, v]) => k && v),
)
const URL_ = args.url ?? 'https://docs.python.org/3/tutorial/introduction.html'
const PREFIX = URL_.slice(0, 60)
const ORIGINAL_ID = 'amkbmndfnliijdhojkpoglbnaaahippg'

const puppeteer = (await import('puppeteer-core')).default
const ver = await (await fetch('http://127.0.0.1:9222/json/version')).json()
const browser = await puppeteer.connect({
  browserWSEndpoint: ver.webSocketDebuggerUrl,
  defaultViewport: null,
  protocolTimeout: 60_000,
})

async function evalInTarget(target, expression) {
  const session = await target.createCDPSession()
  await session.send('Runtime.enable').catch(() => {})
  const res = await session.send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  })
  await session.detach().catch(() => {})
  return res.result?.value ?? res.exceptionDetails?.text
}

async function swTargetOf() {
  for (let i = 0; i < 30; i += 1) {
    const t = browser
      .targets()
      .find((x) => x.type() === 'service_worker' && x.url().includes(ORIGINAL_ID))
    if (t) return t
    await new Promise((r) => setTimeout(r, 500))
  }
  return null
}

async function wakeWorker(page) {
  const session = await page.createCDPSession()
  await session.send('ServiceWorker.enable').catch(() => {})
  await session
    .send('ServiceWorker.startWorker', { scopeURL: `chrome-extension://${ORIGINAL_ID}/` })
    .catch(() => {})
  await session.detach().catch(() => {})
}

async function pageState(page) {
  return page
    .evaluate(() => ({
      wrapper: document.querySelectorAll('.immersive-translate-target-wrapper').length,
      inner: document.querySelectorAll('.immersive-translate-target-inner').length,
      zh: (document.body.innerText.match(/[一-鿿]/g) ?? []).length,
      title: document.title.slice(0, 36),
    }))
    .catch((e) => ({ err: e.message.slice(0, 60) }))
}

// 先开一个页面（用来承载 ServiceWorker 域）
const host = await browser.newPage()
await host.goto(URL_, { waitUntil: 'domcontentloaded', timeout: 60_000 })
await wakeWorker(host)
await new Promise((r) => setTimeout(r, 1500))
let swTarget = await swTargetOf()
console.log('[docs] 原版 SW：', swTarget?.url())

if (swTarget) {
  const r = await evalInTarget(
    swTarget,
    `(async () => {
      const local = await chrome.storage.local.get(null)
      const kill = Object.keys(local).filter(k => /activeTabTranslated/i.test(k))
      if (kill.length) await chrome.storage.local.remove(kill)
      // 重启扩展 → 清掉 SW 内存态
      setTimeout(() => chrome.runtime.reload(), 100)
      return { cleared: kill }
    })()`,
  )
  console.log('[docs] 清缓存 + 重启扩展：', JSON.stringify(r))
  await new Promise((r2) => setTimeout(r2, 4000))
}

// 重开目标页
const page = await browser.newPage()
await page.goto(URL_, { waitUntil: 'domcontentloaded', timeout: 60_000 })
await new Promise((r) => setTimeout(r, 5000))
console.log('[docs] 开页后：', JSON.stringify(await pageState(page)))

await wakeWorker(page)
await new Promise((r) => setTimeout(r, 1500))
swTarget = await swTargetOf()
if (!swTarget) {
  console.log('[docs] SW 没起来')
  process.exit(1)
}

// 抓 SW 网络
const session = await swTarget.createCDPSession()
await session.send('Network.enable').catch(() => {})
await session.send('Runtime.enable').catch(() => {})
session.on('Network.requestWillBeSent', (e) => {
  const u = e.request.url
  if (!/immersivetranslate\.com|google-analytics/.test(u)) console.log('[docs][req]', u.slice(0, 150))
})
session.on('Network.responseReceived', (e) => {
  const u = e.response.url
  if (!/immersivetranslate\.com|google-analytics/.test(u)) console.log('[docs][resp]', e.response.status, u.slice(0, 150))
})

const status = await evalInTarget(
  swTarget,
  `(async () => {
    const tabs = await chrome.tabs.query({})
    const t = tabs.find(x => (x.url || '').startsWith(${JSON.stringify(PREFIX)}))
    if (!t) return 'no tab'
    const s = await chrome.tabs.sendMessage(t.id, { to: 'content:main', from: 'popup:main', payload: { method: 'getPageStatus', data: {} } })
    return s
  })()`,
)
console.log('[docs] 页面状态：', JSON.stringify(status))

const sent = await evalInTarget(
  swTarget,
  `(async () => {
    const tabs = await chrome.tabs.query({})
    const t = tabs.find(x => (x.url || '').startsWith(${JSON.stringify(PREFIX)}))
    if (!t) return 'no tab'
    try {
      const r = await chrome.tabs.sendMessage(t.id, { to: 'content:main', from: 'popup:main', payload: { method: 'translateTheWholePage', data: { trigger: 'popup', startedAt: Date.now() } } })
      return 'sent:' + JSON.stringify(r ?? null)
    } catch (e) { return 'err:' + String(e && e.message).slice(0, 200) }
  })()`,
)
console.log('[docs] 触发 →', sent)

for (let i = 1; i <= 8; i += 1) {
  await new Promise((r) => setTimeout(r, 5000))
  console.log(`[docs] t+${i * 5}s`, JSON.stringify(await pageState(page)))
}

await browser.disconnect()
