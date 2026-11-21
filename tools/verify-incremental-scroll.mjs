/**
 * 增量滚动翻译的**用户场景**验证（2026-11-21，v0.0.44 后）。
 *
 * 场景（用户主诉）：「滚到新视口后，新版不翻译 / 无圈圈（等 20s 也没有）；
 * 原版正常。」
 *
 * 本工具在**真实 workbuddy fixture**（跨域 sandbox iframe）+ **真扩展** +
 * **本地 mock AI 服务**（按标记协议逐项回）上跑完整用户路径：
 *   1. 触发整页翻译 → 等首屏译完 → 记录译文段数；
 *   2. **滚动 iframe 内部**（真实用户动作）→ 等 → 记录译文段数；
 *   3. 断言：滚动后译文段数**增长**（增量翻译生效）。
 *
 * 用法：
 *   node tools/probe-workbuddy-fixture.mjs --serve &
 *   node tools/verify-incremental-scroll.mjs
 */
import { createServer } from 'node:http'
import puppeteer from 'puppeteer-core'

const argv = process.argv.slice(2)
const arg = (n, d) => {
  const hit = argv.find((a) => a.startsWith(`--${n}=`))
  return hit ? hit.slice(n.length + 3) : d
}
const EXEC = arg('exec', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge')
const EXT = arg('ext', '/Users/yanbl/work/translator-agent/dist')
const PAGE_URL = arg('url', 'http://127.0.0.1:9877/?lang=en')
const PORT = Number(arg('port', '9913'))
const SETTLE = Number(arg('settle', '20'))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const requests = []
const server = createServer((req, res) => {
  let body = ''
  req.on('data', (c) => {
    body += c
  })
  req.on('end', () => {
    let content = ''
    try {
      const parsed = JSON.parse(body)
      const user = String(parsed.messages?.find((m) => m.role === 'user')?.content ?? '')
      const re = /\[\[(p\d+)\]\]\n([\s\S]*?)(?=\n\[\[(?:p\d+|source_end)\]\])/g
      const items = []
      let m
      while ((m = re.exec(user)) !== null) items.push({ id: m[1], text: m[2].trim() })
      requests.push({ marker: items.length > 0, items: items.length, chars: user.length })
      content =
        (items.length
          ? items.map((it) => `[[${it.id}]]\n【译】${it.text}`).join('\n') + '\n[[end]]'
          : `【译】${user}`) || '【译】'
    } catch {
      content = '【译】'
    }
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(
      JSON.stringify({
        id: 'mock',
        model: 'mock',
        choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason: 'stop' }],
      }),
    )
  })
})
await new Promise((r) => server.listen(PORT, '127.0.0.1', r))
console.log(`mock AI： http://127.0.0.1:${PORT}/v1/chat/completions`)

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
  await browser.close()
  process.exit(1)
}
const worker = await browser
  .targets()
  .find((t) => t.type() === 'service_worker' && t.url().includes('background.js'))
  .worker()

const cfgPage = await browser.newPage()
await cfgPage.goto(`chrome-extension://${extId}/options.html`, { waitUntil: 'domcontentloaded' })
await cfgPage.evaluate(
  async (a) => {
    await chrome.storage.local.set({
      immersiveTranslateConfig: {
        translationService: 'mockai',
        sourceLanguage: 'auto',
        targetLanguage: 'zh-CN',
        translationMode: 'dual',
      },
      immersiveTranslateCustomProviders: [
        {
          providerId: 'mockai',
          displayName: 'Mock AI',
          apiUrl: a.url,
          apiProtocol: 'openai-chat-completions',
          models: [{ modelId: 'mock-model' }],
        },
      ],
      immersiveTranslateCredentials: { mockai: { name: 'mockai', apiKey: 'mock-key' } },
    })
  },
  { url: `http://127.0.0.1:${PORT}/v1` },
)
await cfgPage.close()

const page = await browser.newPage()
await page.goto(PAGE_URL, { waitUntil: 'domcontentloaded' })
await sleep(2500)

const tabId = await worker.evaluate(async () => {
  const ts = await chrome.tabs.query({})
  return ts.find((t) => (t.url || '').includes('9877'))?.id
})
await worker.evaluate(async (id) => {
  try {
    await chrome.tabs.sendMessage(id, {
      type: 'translate:start',
      payload: { to: 'zh-CN', service: 'mockai' },
    })
  } catch {
    /* ignore */
  }
}, tabId)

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
          scrollY: Math.round(window.scrollY),
          height: document.documentElement.scrollHeight,
        })),
      )
    } catch {
      /* ignore */
    }
  }
  return out
}

const sum = (s, k) => s.reduce((a, f) => a + (f[k] ?? 0), 0)

console.log('\n① 触发整页翻译，等待首屏…')
await sleep(SETTLE * 1000)
const first = await stats()
console.log('   首屏：', JSON.stringify(first))
console.log(`   译文段数=${sum(first, 'wraps')}  loading=${sum(first, 'loads')}`)

// —— ② 滚动 iframe 内部（真实用户动作）——
const inner = page.frames().find((f) => f.url().includes('9878'))
console.log('\n② 滚动 iframe 到 4000 / 8000（真实用户动作）…')
for (const y of [4000, 8000]) {
  if (!inner) break
  try {
    await inner.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y)
  } catch (e) {
    console.error('滚动失败：', String(e).slice(0, 120))
  }
  await sleep(1500)
  const mid = await stats()
  console.log(`   滚动到 ${y}：译文段数=${sum(mid, 'wraps')}  loading=${sum(mid, 'loads')}`)
}
await sleep(SETTLE * 1000)
const second = await stats()
console.log('   滚后：', JSON.stringify(second))
console.log(`   译文段数=${sum(second, 'wraps')}  loading=${sum(second, 'loads')}`)

const grew = sum(second, 'wraps') > sum(first, 'wraps')
console.log(
  `\n结论：滚动后译文段数 ${sum(first, 'wraps')} → ${sum(second, 'wraps')} ⇒ ${grew ? '✅ 增量翻译生效' : '❌ 增量翻译未生效'}`,
)
console.log(`mock 收到 ${requests.length} 个请求：`, JSON.stringify(requests))

await browser.close()
server.close()
process.exit(grew ? 0 : 1)
