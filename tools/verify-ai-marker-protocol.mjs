/**
 * AI 标记协议的**端到端**验证（2026-11-21）。
 *
 * 目的：用**真实浏览器 + 真实扩展 + 真实页面**证明两件事：
 *  1. 新版（标记协议 `[[pN]]`）在「模型按协议回」时**每段都拿到译文**；
 *  2. 旧协议（`%%` 拼接 + 按下标回填）在「模型合并输出」时**尾部段落全丢**
 *     —— 这正是用户 2026-11-21 的主诉「只有一部分段落被翻译」。
 *
 * 做法：起一个本地 **OpenAI 兼容 mock 服务**：
 *  - 请求里带 `[[pN]]` ⇒ 按协议逐项回（模拟「听话的模型」）；
 *  - 请求里是 `%%` 拼接 ⇒ **合并成一段**回（模拟 MiniMax 这类国产模型的
 *    常见行为：丢分隔符 / 改换行 / 合并）。
 * 然后在真实 workbuddy fixture（跨域 sandbox iframe）上跑两侧：
 *  - `--side=new`  ：当前 dist（标记协议）
 *  - `--side=old`  ：`/tmp/dist-legacy`（如果存在，`%%` 旧协议）
 *
 * 用法：
 *   node tools/probe-workbuddy-fixture.mjs --serve &
 *   node tools/verify-ai-marker-protocol.mjs --side=new
 */
import { createServer } from 'node:http'
import { existsSync } from 'node:fs'
import puppeteer from 'puppeteer-core'

const argv = process.argv.slice(2)
const arg = (n, d) => {
  const hit = argv.find((a) => a.startsWith(`--${n}=`))
  return hit ? hit.slice(n.length + 3) : d
}

const SIDE = arg('side', 'new')
const EXEC = arg('exec', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge')
const PAGE_URL = arg('url', 'http://127.0.0.1:9877/?lang=en')
const PORT = Number(arg('port', '9911'))
const DURATION = Number(arg('duration', '30'))
const EXT = arg(
  'ext',
  SIDE === 'old' ? '/tmp/dist-legacy' : '/Users/yanbl/work/translator-agent/dist',
)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// ── mock AI 服务 ────────────────────────────────────────────────────────
let requestLog = []
const server = createServer((req, res) => {
  let body = ''
  req.on('data', (chunk) => {
    body += chunk
  })
  req.on('end', () => {
    let parsed = {}
    try {
      parsed = JSON.parse(body)
    } catch {
      /* ignore */
    }
    const messages = Array.isArray(parsed.messages) ? parsed.messages : []
    const userContent = String(messages.find((m) => m.role === 'user')?.content ?? '')
    const markerMode = /\[\[p\d+\]\]/.test(userContent)
    requestLog.push({ markerMode, chars: userContent.length })

    let content = ''
    if (markerMode) {
      // 「听话的模型」：按 `[[pN]]` 逐项回。
      const items = []
      const re = /\[\[(p\d+)\]\]\n([\s\S]*?)(?=\n\[\[(?:p\d+|source_end)\]\])/g
      let m
      while ((m = re.exec(userContent)) !== null) {
        items.push({ id: m[1], text: m[2].trim() })
      }
      content =
        items.map((it) => `[[${it.id}]]\n【译】${it.text}`).join('\n') +
        (items.length ? '\n[[end]]' : '')
    } else {
      // 「不听话的模型」（旧 `%%` 协议）：**合并成一段**回。
      const parts = userContent
        .split(/\n\n%%\n\n/)
        .map((p) => p.trim())
        .filter(Boolean)
      content = `【译】${parts.join(' ')}`
    }
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(
      JSON.stringify({
        id: 'mock',
        model: parsed.model ?? 'mock',
        choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason: 'stop' }],
      }),
    )
  })
})
await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve))
console.log(`mock AI 服务： http://127.0.0.1:${PORT}/v1/chat/completions`)

if (!existsSync(EXT)) {
  console.error(`扩展目录不存在：${EXT}`)
  process.exit(1)
}

// ── 浏览器 ──────────────────────────────────────────────────────────────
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
for (let i = 0; i < 120; i++) {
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
console.log(`side=${SIDE} ext=${extId} path=${EXT}`)

// ── 配置：自定义提供商 → mock 服务 ─────────────────────────────────────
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

const sent = await worker.evaluate(async (id) => {
  try {
    await chrome.tabs.sendMessage(id, {
      type: 'translate:start',
      payload: { to: 'zh-CN', service: 'mockai' },
    })
    return 'ok'
  } catch (e) {
    return 'err:' + String(e && e.message).slice(0, 160)
  }
}, tabId)
console.log('触发：', sent)

await sleep(DURATION * 1000)

const frames = []
for (const frame of page.frames()) {
  try {
    frames.push(
      await frame.evaluate(() => ({
        href: location.href.slice(0, 60),
        wraps: document.querySelectorAll('.immersive-translate-target-wrapper').length,
        inner: document.querySelectorAll('.immersive-translate-target-inner').length,
        // ⚠️ 不能用 innerText 数【译】：中英空格后处理会在 【 与 译 之间插空格
        // ⇒ 正则匹配不到。改数「有非空译文的 wrapper」。
        translated: [...document.querySelectorAll('.immersive-translate-target-wrapper')].filter(
          (el) => (el.textContent ?? '').trim().length > 0,
        ).length,
        p: document.querySelectorAll('p').length,
      })),
    )
  } catch {
    /* ignore */
  }
}
const total = frames.reduce(
  (a, f) => ({
    wraps: a.wraps + (f.wraps ?? 0),
    inner: a.inner + (f.inner ?? 0),
    translated: a.translated + (f.translated ?? 0),
    p: a.p + (f.p ?? 0),
  }),
  { wraps: 0, inner: 0, translated: 0, p: 0 },
)
console.log(`\n[${SIDE}] 页面统计：`, JSON.stringify(total))
console.log(`[${SIDE}] 分帧：`, JSON.stringify(frames))
console.log(`[${SIDE}] mock 收到 ${requestLog.length} 个请求：`, JSON.stringify(requestLog))
console.log(
  `[${SIDE}] 结论：译文条目 ${total.translated} / 页面段落 ${total.p}；` +
    `标记协议请求 ${requestLog.filter((r) => r.markerMode).length} 个、` +
    `旧协议请求 ${requestLog.filter((r) => !r.markerMode).length} 个`,
)

await browser.close()
server.close()
