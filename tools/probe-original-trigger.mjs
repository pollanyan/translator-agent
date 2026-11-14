#!/usr/bin/env node
/**
 * 诊断：原版为什么「收到翻译指令但不动」。
 *
 * 做四件事：
 *  1. 开目标页，等原版 content script 就绪（ping 有响应）；
 *  2. 先发 `updateContextState`（建全局上下文），再发 `translateTheWholePage`；
 *  3. **抓原版 SW 的网络请求** —— 有没有真发引擎请求
 *     （`edge.microsoft.com/translate/translatetext` / Google 端点）；
 *  4. 打印页面上原版的译文计数与中文数。
 *
 * 用法：node tools/probe-original-trigger.mjs [--url=...] [--warm=60]
 */
const args = Object.fromEntries(
  process.argv
    .slice(2)
    .map((a) => a.replace(/^--/, '').split('='))
    .filter(([k, v]) => k && v),
)
const URL_ = args.url ?? 'https://docs.python.org/3/tutorial/introduction.html'
const PREFIX = URL_.slice(0, 60)
const WARM = Number(args.warm ?? 60)
const ORIGINAL_ID = 'amkbmndfnliijdhojkpoglbnaaahippg'

const puppeteer = (await import('puppeteer-core')).default
const ver = await (await fetch('http://127.0.0.1:9222/json/version')).json()
const browser = await puppeteer.connect({
  browserWSEndpoint: ver.webSocketDebuggerUrl,
  defaultViewport: null,
  protocolTimeout: 60_000,
})

async function evalIn(target, expression, timeoutMs = 20_000) {
  const session = await target.createCDPSession()
  await session.send('Runtime.enable').catch(() => undefined)
  try {
    const res = await Promise.race([
      session.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }),
      new Promise((r) => setTimeout(() => r({ timedOut: true }), timeoutMs)),
    ])
    if (res.timedOut) return 'eval-timeout'
    if (res.exceptionDetails) return 'eval-error'
    return res.result?.value
  } finally {
    await session.detach().catch(() => undefined)
  }
}

async function swTargetOf() {
  for (let i = 0; i < 40; i += 1) {
    const t = browser
      .targets()
      .find((x) => x.type() === 'service_worker' && x.url().includes(ORIGINAL_ID))
    if (t) {
      const alive = await evalIn(t, '1 + 1', 3000).catch(() => undefined)
      if (alive === 2) return t
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  return null
}

// 目标页
const page = await browser.newPage()
await page.goto(URL_, { waitUntil: 'domcontentloaded', timeout: 60_000 })
await new Promise((r) => setTimeout(r, 3000))

// 发信方：原版 popup 页（全新上下文）
const sender = await browser.newPage()
await sender.goto(`chrome-extension://${ORIGINAL_ID}/popup.html`, { waitUntil: 'domcontentloaded' })
await new Promise((r) => setTimeout(r, 2000))

// 抓原版 SW 的网络
const sw = await swTargetOf()
console.log('[probe] 原版 SW：', sw?.url())
if (sw) {
  const session = await sw.createCDPSession()
  await session.send('Network.enable').catch(() => undefined)
  await session.send('Runtime.enable').catch(() => undefined)
  session.on('Network.requestWillBeSent', (e) => {
    console.log('[probe][req]', e.request.method, e.request.url.slice(0, 150))
  })
  session.on('Network.responseReceived', (e) => {
    console.log('[probe][resp]', e.response.status, e.response.url.slice(0, 150))
  })
  session.on('Runtime.consoleAPICalled', (e) => {
    const t = (e.args ?? []).map((a) => a.value ?? a.description ?? '').join(' ')
    if (t && !/NativeBridge/.test(t)) console.log('[probe][sw]', t.slice(0, 220))
  })
}

const send = async (method, data) =>
  evalIn(
    sender,
    `(async () => {
      const tabs = await chrome.tabs.query({})
      const matches = tabs.filter(x => (x.url || '').startsWith(${JSON.stringify(PREFIX)}))
      const t = matches.sort((a, b) => (b.index ?? 0) - (a.index ?? 0))[0]
      if (!t) return 'no-tab'
      try {
        const r = await chrome.tabs.sendMessage(t.id, {
          to: 'content:main',
          from: 'popup:main',
          payload: { method: ${JSON.stringify(method)}, data: ${JSON.stringify(data ?? {})} },
        }, { frameId: 0 })
        return 'sent:' + JSON.stringify(r ?? null)
      } catch (e) { return 'err:' + String(e && e.message).slice(0, 140) }
    })()`,
  )

const pageState = async () =>
  page
    .evaluate(() => ({
      wrapper: document.querySelectorAll('.immersive-translate-target-wrapper').length,
      inner: document.querySelectorAll('.immersive-translate-target-inner').length,
      zh: (document.body.innerText.match(/[一-鿿]/g) ?? []).length,
    }))
    .catch((e) => ({ err: e.message.slice(0, 50) }))

console.log('[probe] 初始：', JSON.stringify(await pageState()))
console.log('[probe] 预热', WARM, '秒（等原版的远端配置/站点规则到位）…')
await new Promise((r) => setTimeout(r, WARM * 1000))

console.log('[probe] ping →', await send('ping', {}))
console.log('[probe] 状态 →', await send('getPageStatus', {}))
console.log(
  '[probe] 建上下文 →',
  await send('updateContextState', { targetLanguage: 'zh-CN', trigger: 'popup' }),
)
console.log(
  '[probe] 翻译 →',
  await send('translateTheWholePage', { trigger: 'popup', startedAt: Date.now() }),
)

for (let i = 1; i <= 6; i += 1) {
  await new Promise((r) => setTimeout(r, 5000))
  console.log(`[probe] t+${i * 5}s`, JSON.stringify(await pageState()))
}

await browser.disconnect()
