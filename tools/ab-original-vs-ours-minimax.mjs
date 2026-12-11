/**
 * **原版 vs 新版 · 同一真实 MiniMax** 的端到端 A/B（2026-11-22）。
 *
 * 目的：补上 HANDOFF 一直缺的那一环 —— 让**原版插件**也用上用户配置的
 * MiniMax，然后在**同一真实页面 fixture** 上比：
 *   1. 原版实际发出的 AI 请求体长什么样（⇒ 标记协议 `[[pN]]` 的**线上证据**）；
 *   2. 两侧各自翻出多少段、滚动后各补多少段；
 *   3. 圈圈（loading）表现。
 *
 * 让原版用上 MiniMax 的做法（逐字取证，原版 `background.js`）：
 * - 出厂配置来自 `https://config.immersivetranslate.com/default_config.json`
 *   ⇒ 用 CDP `Fetch` **拦截并改写**这份响应：
 *   `translationServices.deepseek.apiUrl` → MiniMax 端点、
 *   `.model` → `MiniMax-M3.1-Flash`、`.APIKEY` → 用户的 key
 *   （原版 AI 基类从 `serviceConfig.APIKEY` 取 key，`getAIAuthHeaders()` 用它）；
 * - **用户选中的服务**在 `fullLocalUserConfig.translationService`
 *   （原版 `ei()`：`{...默认配置, ...fullLocalUserConfig}` ⇒ 本地配置优先），
 *   通过原版自己的消息 `setUserConfig`（信封格式 `{method, data}`）写入。
 *
 * ⚠️ **key 只从环境变量读**（`MM_API_KEY` / `MM_ENDPOINT` / `MM_MODEL`），
 * **不打印、不落盘、不入库**。
 *
 * 用法：
 *   set -a; . /tmp/mm.env; set +a
 *   node tools/probe-workbuddy-fixture.mjs --serve &      # 9877/9878
 *   node tools/ab-original-vs-ours-minimax.mjs
 */
import puppeteer from 'puppeteer-core'
import { resolveOriginalPluginDir } from './lib/original-plugin.mjs'

const argv = process.argv.slice(2)
const arg = (n, d) => {
  const hit = argv.find((a) => a.startsWith(`--${n}=`))
  return hit ? hit.slice(n.length + 3) : d
}
const EXEC = arg('exec', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge')
const ORIGINAL = arg('original', resolveOriginalPluginDir())
const OURS = arg('ours', '/Users/yanbl/work/translator-agent/dist')
const PAGE_URL = arg('url', 'http://127.0.0.1:9877/?lang=en')
const TARGET = arg('target', 'zh-CN')
const SETTLE = Number(arg('settle', '45'))
const SCROLL_SETTLE = Number(arg('scroll-settle', '40'))
const ONLY = arg('only', '') // 'original' | 'ours' | ''
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const KEY = process.env.MM_API_KEY
const ENDPOINT = (process.env.MM_ENDPOINT ?? 'https://api.minimaxi.com/v1').replace(/\/+$/, '')
const MODEL = process.env.MM_MODEL ?? 'MiniMax-M3.1-Flash'
if (!KEY) {
  console.error('缺少 MM_API_KEY（从环境变量读，不落盘）')
  process.exit(1)
}

/** AI 请求体记录（两侧通用）。 */
const aiRequests = []
function recordAiRequest(url, body) {
  if (!body) return
  let user = body
  try {
    const parsed = JSON.parse(body)
    user = String(parsed.messages?.find((m) => m.role === 'user')?.content ?? body)
  } catch {
    /* 原样 */
  }
  aiRequests.push({
    url: String(url).slice(0, 70),
    marker: /\[\[p\d+\]\]/.test(user),
    sourceEnd: /\[\[source_end\]\]/.test(user),
    sep: user.includes('%%'),
    items: (user.match(/\[\[p\d+\]\]/g) ?? []).length,
    chars: user.length,
    head: user.slice(0, 120),
  })
}

async function launch(root) {
  return puppeteer.launch({
    executablePath: EXEC,
    headless: true,
    args: [
      '--disable-dev-shm-usage',
      `--disable-extensions-except=${root}`,
      `--load-extension=${root}`,
      '--no-sandbox',
      '--disable-gpu',
      '--window-size=1280,900',
    ],
  })
}

async function swTargetOf(browser) {
  for (let i = 0; i < 200; i++) {
    const t = browser
      .targets()
      .find((t) => t.type() === 'service_worker' && t.url().includes('background.js'))
    if (t) {
      const m = /^chrome-extension:\/\/([a-p]{32})\//.exec(t.url())
      if (m) return { target: t, extId: m[1] }
    }
    await sleep(250)
  }
  return null
}

/** 统计每个 frame 的译文 / 圈圈。 */
async function stats(page) {
  const out = []
  for (const frame of page.frames()) {
    try {
      out.push(
        await frame.evaluate(() => ({
          href: location.href.slice(0, 50),
          wraps: document.querySelectorAll('.immersive-translate-target-wrapper').length,
          loads: document.querySelectorAll('[data-immersive-translate-loading-id]').length,
          p: document.querySelectorAll('p').length,
          scrollY: Math.round(window.scrollY),
        })),
      )
    } catch {
      /* ignore */
    }
  }
  return out
}
const sum = (s, k) => s.reduce((a, f) => a + (f[k] ?? 0), 0)

// ───────────────────────── 原版侧 ─────────────────────────
async function runOriginal() {
  const browser = await launch(ORIGINAL)
  const found = await swTargetOf(browser)
  if (!found) {
    console.error('[original] 找不到 SW')
    await browser.close()
    return null
  }
  const { target: swTarget, extId } = found
  const worker = await swTarget.worker()

  // 抓 SW 的出站请求
  const session = await swTarget.createCDPSession()
  await session.send('Network.enable')
  const allReqs = []
  // SW 的日志 / 异常（原版把请求失败的原因写在这里）
  const swLogs = []
  try {
    await session.send('Runtime.enable')
    await session.send('Log.enable')
    session.on('Runtime.consoleAPICalled', (e) => {
      const text = (e.args ?? []).map((a) => a.value ?? a.description ?? '').join(' ')
      if (/error|fail|key|auth|401|403|request/i.test(text)) swLogs.push(text.slice(0, 300))
    })
    session.on('Log.entryAdded', (e) => {
      swLogs.push(`[${e.entry.level}] ${String(e.entry.text).slice(0, 300)}`)
    })
    session.on('Runtime.exceptionThrown', (e) => {
      swLogs.push(`[exception] ${String(e.exceptionDetails?.text ?? '').slice(0, 300)}`)
    })
  } catch {
    /* ignore */
  }
  session.on('Network.requestWillBeSent', (e) => {
    const u = e.request.url
    if (/chat\/completions|\/v1\/messages/i.test(u)) {
      recordAiRequest(u, e.request.postData ?? '')
    }
    if (/translate|deepseek|minimax|bing|googleapis|microsofttranslator|9912/i.test(u)) {
      allReqs.push(`${e.request.method} ${u.slice(0, 120)}`)
    }
  })

  // 拦截出厂配置 ⇒ 改写成 MiniMax
  await session.send('Fetch.enable', {
    patterns: [{ urlPattern: '*default_config.json*', requestStage: 'Request' }],
  })
  session.on('Fetch.requestPaused', async (e) => {
    try {
      const response = await fetch(e.request.url)
      const original = await response.json()
      // ⚠️ 原版会把选中的服务**重映射到 `-pro` 变体**（deepseek → deepseek-pro，
      // `provider: 'pro'` ⇒ 走原版自己的网关 + 登录 token，不看 APIKEY）。
      // ⇒ 把选中服务及其 `-pro` 变体**都**改写成 OpenAI 兼容的 MiniMax。
      const patchTargets = ['deepseek', 'deepseek-pro', 'custom-ai', 'openai']
      const services = { ...(original.translationServices ?? {}) }
      for (const id of patchTargets) {
        const base = services[id]
        if (!base) continue
        services[id] = {
          ...base,
          apiUrl: `${ENDPOINT}/chat/completions`,
          model: MODEL,
          APIKEY: KEY,
          provider: 'custom',
          group: base.group === 'pro' ? 'custom' : base.group,
          enableFallback: false,
        }
      }
      const patched = {
        ...original,
        translationService: 'deepseek',
        targetLanguage: TARGET,
        translationServices: services,
      }
      await session.send('Fetch.fulfillRequest', {
        requestId: e.requestId,
        responseCode: 200,
        responseHeaders: [{ name: 'content-type', value: 'application/json' }],
        body: Buffer.from(JSON.stringify(patched)).toString('base64'),
      })
      console.log('[original] 已改写出厂配置 → deepseek/MiniMax')
    } catch (err) {
      console.error('[original] 改写出厂配置失败：', String(err).slice(0, 160))
      await session.send('Fetch.continueRequest', { requestId: e.requestId }).catch(() => {})
    }
  })

  // 让原版选中 deepseek（用户本地配置优先于出厂配置）
  const cfgPage = await browser.newPage()
  await cfgPage.goto(`chrome-extension://${extId}/options.html`, { waitUntil: 'domcontentloaded' })
  await sleep(7000)
  const applied = await cfgPage.evaluate(
    async (a) => {
      const local = (await chrome.storage.local.get('fullLocalUserConfig')) ?? {}
      const next = {
        ...local,
        translationService: 'deepseek',
        targetLanguage: a.target,
        sourceLanguage: 'auto',
        translationMode: 'dual',
      }
      try {
        // ⚠️ 原版的消息信封是 `{to, from, payload:{method, data}}`
        // （原版 `rO()` 路由：`let {method, data} = n.payload`）⇒ 不能直接发
        // `{method, data}`（那样会被路由层忽略，读回仍是旧配置）。
        const reply = await chrome.runtime.sendMessage({
          to: 'background:main',
          from: 'popup:main',
          payload: { method: 'setUserConfig', data: next },
        })
        if (reply && reply.ok === false)
          return { ok: false, reason: JSON.stringify(reply).slice(0, 160) }
      } catch (e) {
        return { ok: false, reason: String(e).slice(0, 160) }
      }
      const after = (await chrome.storage.local.get('fullLocalUserConfig')) ?? {}
      const cfg = after.fullLocalUserConfig ?? {}
      return {
        ok: true,
        service: cfg.translationService,
        target: cfg.targetLanguage,
        keys: Object.keys(cfg).slice(0, 12),
      }
    },
    { target: TARGET },
  )
  console.log('[original] 已设置用户服务：', JSON.stringify(applied))

  // 问 SW 要「生效配置」⇒ 看它到底认哪个服务（必须从扩展页发，SW 不能给自己发）
  const effective = await cfgPage.evaluate(
    async (a) => {
      try {
        const reply = await chrome.runtime.sendMessage({
          to: 'background:main',
          from: 'popup:main',
          payload: { method: 'getConfig', data: { url: a.url } },
        })
        const cfg = reply?.data ?? reply
        return {
          translationService: cfg?.translationService,
          targetLanguage: cfg?.targetLanguage,
          deepseekApiUrl: cfg?.translationServices?.deepseek?.apiUrl,
          hasKey: !!cfg?.translationServices?.deepseek?.APIKEY,
        }
      } catch (e) {
        return { err: String(e).slice(0, 160) }
      }
    },
    { url: PAGE_URL },
  )
  console.log('[original] SW 生效配置：', JSON.stringify(effective))
  await cfgPage.close()

  // 打开 fixture 并触发翻译
  const page = await browser.newPage()
  await page.goto(PAGE_URL, { waitUntil: 'domcontentloaded' })
  await sleep(3000)
  const tabId = await worker.evaluate(async () => {
    const ts = await chrome.tabs.query({})
    return ts.find((t) => (t.url || '').includes('9877'))?.id
  })
  const sent = await worker.evaluate(async (id) => {
    try {
      const r = await chrome.tabs.sendMessage(
        id,
        {
          to: 'content:main',
          from: 'popup:main',
          payload: {
            method: 'translateTheWholePage',
            data: { trigger: 'popup', startedAt: Date.now(), currentPageStatus: 'Original' },
          },
        },
        { frameId: 0 },
      )
      return 'sent:' + JSON.stringify(r ?? null)
    } catch (e) {
      return 'err:' + String(e && e.message).slice(0, 160)
    }
  }, tabId)
  console.log('[original] 触发：', sent)

  let maxLoads = 0
  for (let i = 0; i < SETTLE; i++) {
    await sleep(1000)
    const s = await stats(page)
    maxLoads = Math.max(maxLoads, sum(s, 'loads'))
  }
  const first = await stats(page)
  console.log(`[original] 首屏：译文 ${sum(first, 'wraps')} 段 / 圈圈峰值 ${maxLoads}`)

  // 滚动
  const inner = page.frames().find((f) => f.url().includes('9878'))
  for (const y of [4000, 9000]) {
    if (!inner) break
    try {
      await inner.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y)
    } catch {
      /* ignore */
    }
    await sleep(1500)
  }
  await sleep(SCROLL_SETTLE * 1000)
  const second = await stats(page)
  console.log(`[original] 滚后：译文 ${sum(second, 'wraps')} 段`)

  const reqs = aiRequests.slice()
  console.log('[original] 相关网络请求：')
  for (const r of [...new Set(allReqs)].slice(0, 20)) console.log('   ' + r)
  console.log('[original] SW 日志（末尾 12 条）：')
  for (const l of swLogs.slice(-12)) console.log('   ' + l)
  await browser.close()
  return { side: 'original', first, second, maxLoads, requests: reqs }
}

// ───────────────────────── 新版侧 ─────────────────────────
async function runOurs() {
  const browser = await launch(OURS)
  const found = await swTargetOf(browser)
  if (!found) {
    console.error('[ours] 找不到 SW')
    await browser.close()
    return null
  }
  const { extId } = found
  const swTarget = browser
    .targets()
    .find((t) => t.type() === 'service_worker' && t.url().includes('background.js'))
  const worker = await swTarget.worker()
  const session = await swTarget.createCDPSession()
  await session.send('Network.enable')
  session.on('Network.requestWillBeSent', (e) => {
    if (/chat\/completions|\/v1\/messages/i.test(e.request.url)) {
      recordAiRequest(e.request.url, e.request.postData ?? '')
    }
  })

  const cfgPage = await browser.newPage()
  await cfgPage.goto(`chrome-extension://${extId}/options.html`, { waitUntil: 'domcontentloaded' })
  await cfgPage.evaluate(
    async (a) => {
      await chrome.storage.local.set({
        immersiveTranslateConfig: {
          translationService: 'mm',
          sourceLanguage: 'auto',
          targetLanguage: a.target,
          translationMode: 'dual',
        },
        immersiveTranslateCustomProviders: [
          {
            providerId: 'mm',
            displayName: 'MiniMax',
            apiUrl: a.url,
            apiProtocol: 'openai-chat-completions',
            models: [{ modelId: a.model }],
          },
        ],
        immersiveTranslateCredentials: { mm: { name: 'mm', apiKey: a.key } },
      })
    },
    { url: ENDPOINT, model: MODEL, key: KEY, target: TARGET },
  )
  await cfgPage.close()

  const page = await browser.newPage()
  await page.goto(PAGE_URL, { waitUntil: 'domcontentloaded' })
  await sleep(3000)
  const tabId = await worker.evaluate(async () => {
    const ts = await chrome.tabs.query({})
    return ts.find((t) => (t.url || '').includes('9877'))?.id
  })
  await worker.evaluate(
    async (id, a) => {
      try {
        await chrome.tabs.sendMessage(id, {
          type: 'translate:start',
          payload: { to: a.target, service: 'mm' },
        })
      } catch {
        /* ignore */
      }
    },
    tabId,
    { target: TARGET },
  )

  let maxLoads = 0
  for (let i = 0; i < SETTLE; i++) {
    await sleep(1000)
    const s = await stats(page)
    maxLoads = Math.max(maxLoads, sum(s, 'loads'))
  }
  const first = await stats(page)
  console.log(`[ours] 首屏：译文 ${sum(first, 'wraps')} 段 / 圈圈峰值 ${maxLoads}`)

  const inner = page.frames().find((f) => f.url().includes('9878'))
  for (const y of [4000, 9000]) {
    if (!inner) break
    try {
      await inner.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y)
    } catch {
      /* ignore */
    }
    await sleep(1500)
  }
  await sleep(SCROLL_SETTLE * 1000)
  const second = await stats(page)
  console.log(`[ours] 滚后：译文 ${sum(second, 'wraps')} 段`)

  const reqs = aiRequests.slice()
  await browser.close()
  return { side: 'ours', first, second, maxLoads, requests: reqs }
}

// ───────────────────────── 跑起来 ─────────────────────────
const results = []
if (!ONLY || ONLY === 'original') {
  aiRequests.length = 0
  const r = await runOriginal()
  if (r) results.push(r)
}
if (!ONLY || ONLY === 'ours') {
  aiRequests.length = 0
  const r = await runOurs()
  if (r) results.push(r)
}

console.log('\n════════ A/B 汇总（同一真实 MiniMax · 同一 fixture）════════')

// —— 配置一致性断言：两侧必须用**同样的配置**，差异才说明是产品差异 ——
//
// 抓包得到的「实际每批条数」= 该侧所有多段请求里的最大 items 数；
// 「协议」= 该侧多段请求是否用 `[[pN]]` 标记；「提示词」= 用户提示词的前缀。
function profile(r) {
  const multi = r.requests.filter((x) => x.items > 0)
  const items = multi.length ? Math.max(...multi.map((x) => x.items)) : 0
  const marker = multi.length > 0 && multi.every((x) => x.marker)
  // ⚠️ 比较的是**提示词模板**（`{{text}}` 之前的部分），
  // 不是首个请求的全文 —— 两侧的首个段落本来就可能不同
  // （原版先译标题，我们先译父页导航 ⇒ D-019 的正文口径差异）。
  const raw = r.requests.find((x) => x.items === 0)?.head ?? ''
  const template = raw.split('\n\n')[0]
  return { items, marker, userPrompt: template.slice(0, 24) }
}
const profiles = results.map((r) => ({ side: r.side, ...profile(r) }))
for (const p of profiles) {
  console.log(
    `[${p.side}] 每批最大条数=${p.items} 标记协议=${p.marker} 用户提示词前缀=${JSON.stringify(p.userPrompt)}`,
  )
}
if (profiles.length === 2) {
  const [a, b] = profiles
  const sameItems = a.items === b.items
  const sameProtocol = a.marker === b.marker
  const samePrompt = a.userPrompt === b.userPrompt
  console.log(
    `   ⇒ 配置一致性：每批条数 ${sameItems ? '✅ 相同' : '❌ 不同'} / 协议 ${sameProtocol ? '✅ 相同' : '❌ 不同'} / 提示词 ${samePrompt ? '✅ 相同' : '❌ 不同'}`,
  )
}

for (const r of results) {
  const marker = r.requests.filter((x) => x.marker)
  const plain = r.requests.filter((x) => !x.marker)
  const items = marker.reduce((a, x) => a + x.items, 0)
  console.log(
    `[${r.side}] 首屏 ${sum(r.first, 'wraps')} 段 → 滚后 ${sum(r.second, 'wraps')} 段（增量 ${sum(r.second, 'wraps') - sum(r.first, 'wraps')}）| 圈圈峰值 ${r.maxLoads}`,
  )
  console.log(
    `        AI 请求 ${r.requests.length} 个：标记协议 ${marker.length} 个（共 ${items} 项）/ 其它 ${plain.length} 个`,
  )
  for (const x of r.requests.slice(0, 6)) {
    console.log(
      `          items=${String(x.items).padStart(2)} chars=${String(x.chars).padStart(4)} [[pN]]=${x.marker} [[source_end]]=${x.sourceEnd} %%=${x.sep}`,
    )
    console.log(`            ${JSON.stringify(x.head)}`)
  }
}
