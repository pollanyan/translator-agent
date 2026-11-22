/**
 * **真实 MiniMax 服务**上的端到端验证（2026-11-22，v0.0.45 之后）。
 *
 * 目的：把 v0.0.44（`[[pN]]` 标记协议 + 按 id 回填）与 v0.0.45
 * （隐藏元素变可见后重新处理）放到**用户真实配置的 MiniMax** 上验证 ——
 * 之前的验证用的是本地 mock 模型（只能验证协议与回填，验证不了真实模型的配合）。
 *
 * 覆盖的用户场景（workbuddy 三语页的静态页 + 跨域 sandbox iframe）：
 *   1. 首屏：是否**每一段**都拿到译文（原版「每个段落都有圈圈、全部翻译」）；
 *   2. 圈圈（loading）是否出现、是否在翻译期间持续；
 *   3. 滚动到新视口：是否**增量补翻**（v0.0.45 的修复点）；
 *   4. 请求体是否按 `[[pN]]` 标记协议（抓包核对）。
 *
 * ⚠️ **key 只从环境变量读**（`MM_API_KEY` / `MM_ENDPOINT` / `MM_MODEL`），
 * **不打印、不落盘、不入库**。
 *
 * 用法：
 *   set -a; . /tmp/mm.env; set +a
 *   node tools/probe-workbuddy-fixture.mjs --serve &      # 9877/9878
 *   node tools/verify-ai-real-service.mjs
 */
import puppeteer from 'puppeteer-core'

const argv = process.argv.slice(2)
const arg = (n, d) => {
  const hit = argv.find((a) => a.startsWith(`--${n}=`))
  return hit ? hit.slice(n.length + 3) : d
}
const EXEC = arg('exec', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge')
const EXT = arg('ext', '/Users/yanbl/work/translator-agent/dist')
const PAGE_URL = arg('url', 'http://127.0.0.1:9877/?lang=en')
const TARGET = arg('target', 'zh-CN')
const SETTLE = Number(arg('settle', '30'))
const SCROLL_SETTLE = Number(arg('scroll-settle', '35'))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const KEY = process.env.MM_API_KEY
const ENDPOINT = process.env.MM_ENDPOINT ?? 'https://api.minimaxi.com/v1'
const MODEL = process.env.MM_MODEL ?? 'MiniMax-M3.1-Flash'
if (!KEY) {
  console.error('缺少 MM_API_KEY（从环境变量读，不落盘）')
  process.exit(1)
}

// ── 抓包：记录 AI 请求体（核对标记协议）──
// ⚠️ 请求由**扩展的 Service Worker** 发出 ⇒ 必须在浏览器侧抓（CDP），
// Node 侧的 fetch 补丁看不到。
const aiRequests = []

const browser = await puppeteer.launch({
  executablePath: EXEC,
  headless: true,
  args: [
    '--disable-dev-shm-usage',
    `--disable-extensions-except=${EXT}`,
    `--load-extension=${EXT}`,
    '--no-sandbox',
    '--disable-gpu',
    '--window-size=1280,900',
  ],
})

let extId = ''
for (let i = 0; i < 160; i++) {
  const t = browser
    .targets()
    .find((t) => t.type() === 'service_worker' && t.url().includes('background.js'))
  if (t) {
    const m = /^chrome-extension:\/\/([a-p]{32})\//.exec(t.url())
    if (m) {
      extId = m[1]
      break
    }
  }
  await sleep(250)
}
if (!extId) {
  console.error('找不到扩展 SW')
  process.exit(1)
}
const swTarget = browser
  .targets()
  .find((t) => t.type() === 'service_worker' && t.url().includes('background.js'))
const worker = await swTarget.worker()

// CDP 抓 SW 的出站请求（核对标记协议）
try {
  const session = await swTarget.createCDPSession()
  await session.send('Network.enable')
  session.on('Network.requestWillBeSent', (e) => {
    const url = e.request.url
    if (!/chat\/completions|\/v1\/messages|generatecontent/i.test(url)) return
    const body = e.request.postData ?? ''
    let user = body
    try {
      const parsed = JSON.parse(body)
      user = String(parsed.messages?.find((m) => m.role === 'user')?.content ?? body)
    } catch {
      /* 原样 */
    }
    aiRequests.push({
      url: url.slice(0, 80),
      marker: /\[\[p\d+\]\]/.test(user),
      sourceEnd: /\[\[source_end\]\]/.test(user),
      sep: user.includes('%%'),
      items: (user.match(/\[\[p\d+\]\]/g) ?? []).length,
      chars: user.length,
    })
  })
} catch (e) {
  console.error('SW 抓包 attach 失败：', String(e).slice(0, 160))
}

// ── 配置：自定义提供商 → 真实 MiniMax ──
const cfgPage = await browser.newPage()
await cfgPage.goto(`chrome-extension://${extId}/options.html`, { waitUntil: 'domcontentloaded' })
await cfgPage.evaluate(
  async (a) => {
    await chrome.storage.local.set({
      immersiveTranslateConfig: {
        translationService: 'mm',
        sourceLanguage: 'auto',
        targetLanguage: 'zh-CN',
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
  { url: ENDPOINT, model: MODEL, key: KEY },
)
await cfgPage.close()

const page = await browser.newPage()
const consoleLines = []
page.on('console', (m) => {
  const text = m.text()
  if (/\[content\]|\[background\]/.test(text)) consoleLines.push(text)
})
await page.goto(PAGE_URL, { waitUntil: 'domcontentloaded' })
await sleep(2500)

const tabId = await worker.evaluate(async () => {
  const ts = await chrome.tabs.query({})
  return ts.find((t) => (t.url || '').includes('9877'))?.id
})

/** 统计每个 frame 的译文 / loading 数。 */
async function stats() {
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

console.log(`服务：${ENDPOINT} · 模型：${MODEL}（key 不回显）\n`)
console.log('① 触发整页翻译…')
const sent = await worker.evaluate(
  async (id, a) => {
    try {
      await chrome.tabs.sendMessage(id, {
        type: 'translate:start',
        payload: { to: a.to, service: 'mm' },
      })
      return 'ok'
    } catch (e) {
      return 'err:' + String(e && e.message).slice(0, 160)
    }
  },
  tabId,
  { to: TARGET },
)
console.log('   触发：', sent)

// 翻译期间采样圈圈
let maxLoads = 0
const samples = []
for (let i = 0; i < SETTLE; i++) {
  await sleep(1000)
  const s = await stats()
  const loads = sum(s, 'loads')
  const wraps = sum(s, 'wraps')
  maxLoads = Math.max(maxLoads, loads)
  samples.push({ t: i + 1, loads, wraps })
}
const first = await stats()
console.log(`   首屏：译文 ${sum(first, 'wraps')} 段 / loading 峰值 ${maxLoads}`)
console.log('   逐秒：', samples.map((s) => `${s.t}s:${s.wraps}译/${s.loads}圈`).join(' '))

console.log('\n② 滚动 iframe 到 4000 / 9000（真实用户动作）…')
const inner = page.frames().find((f) => f.url().includes('9878'))
for (const y of [4000, 9000]) {
  if (!inner) break
  try {
    await inner.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y)
  } catch {
    /* ignore */
  }
  await sleep(1500)
  const s = await stats()
  console.log(`   滚到 ${y}：译文 ${sum(s, 'wraps')} 段`)
}
await sleep(SCROLL_SETTLE * 1000)
const second = await stats()
console.log(`   滚后：译文 ${sum(second, 'wraps')} 段 / loading ${sum(second, 'loads')}`)

console.log('\n③ AI 请求体（核对标记协议）：')
const markerReqs = aiRequests.filter((r) => r.marker)
const plainReqs = aiRequests.filter((r) => !r.marker)
console.log(
  `   共 ${aiRequests.length} 个请求：标记协议 ${markerReqs.length} 个 / 单条纯文本 ${plainReqs.length} 个`,
)
for (const r of aiRequests.slice(0, 12)) {
  console.log(
    `     items=${String(r.items).padStart(2)} chars=${String(r.chars).padStart(4)}  [[pN]]=${r.marker} [[source_end]]=${r.sourceEnd} %%=${r.sep}`,
  )
}
const itemsTotal = markerReqs.reduce((a, r) => a + r.items, 0)

console.log('\n④ 结论：')
console.log(
  `   首屏译文 ${sum(first, 'wraps')} 段；滚动后 ${sum(second, 'wraps')} 段（增量 ${sum(second, 'wraps') - sum(first, 'wraps')}）`,
)
console.log(`   翻译期间圈圈峰值 ${maxLoads}（>0 ⇒ 用户能看到「每个段落都有圈圈」）`)
console.log(`   标记协议请求 ${markerReqs.length} 个，共 ${itemsTotal} 项`)
const grew = sum(second, 'wraps') > sum(first, 'wraps')
console.log(
  `   ⇒ 增量翻译：${grew ? '✅ 生效' : '❌ 未生效'}；圈圈：${maxLoads > 0 ? '✅ 出现' : '❌ 没出现'}`,
)
if (consoleLines.length) {
  console.log('\n   内容脚本日志（末尾 8 条）：')
  for (const l of consoleLines.slice(-8)) console.log('     ' + l.slice(0, 160))
}

await browser.close()
process.exit(grew && maxLoads > 0 ? 0 : 1)
