/**
 * 原版插件的 AI 请求协议取证（2026-11-21）。
 *
 * 目的：**从原版自己的出站请求**证明它给「用户自建的 OpenAI 兼容服务」
 * （用户场景：MiniMax）多段翻译时用的是 `[[pN]]` 标记协议 + **按 id 回填**，
 * 而不是 `%%` 拼接 + 按下标回填 —— 这是本项目 v0.0.44 的核心修正依据。
 *
 * 手法：
 *  1. 起一个本地 OpenAI 兼容 mock 服务；
 *  2. **拦截原版拉取出厂配置的请求**（`config.immersivetranslate.com/
 *     default_config.json`），把返回的 JSON 改两处：
 *     `translationService = 'deepseek'`、`translationServices.deepseek.apiUrl`
 *     指向 mock；
 *  3. 触发整页翻译，抓原版 SW 的出站 POST 请求体；
 *  4. 打印请求体里是否出现 `[[p0]]` / `[[source_end]]` / `%%`。
 *
 * 用法：
 *   node tools/probe-workbuddy-fixture.mjs --serve &
 *   node tools/capture-original-ai-protocol.mjs
 */
import { createServer } from 'node:http'
import puppeteer from 'puppeteer-core'
import { resolveOriginalPluginDir } from './lib/original-plugin.mjs'

const argv = process.argv.slice(2)
const arg = (n, d) => {
  const hit = argv.find((a) => a.startsWith(`--${n}=`))
  return hit ? hit.slice(n.length + 3) : d
}
const EXEC = arg('exec', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge')
const ORIGINAL = arg('original', resolveOriginalPluginDir())
const PAGE_URL = arg('url', 'http://127.0.0.1:9877/?lang=en')
const PORT = Number(arg('port', '9912'))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const bodies = []
const server = createServer((req, res) => {
  let body = ''
  req.on('data', (c) => {
    body += c
  })
  req.on('end', () => {
    bodies.push({ url: req.url, body })
    let content = ''
    try {
      const parsed = JSON.parse(body)
      const user = Array.isArray(parsed.messages)
        ? String(parsed.messages.find((m) => m.role === 'user')?.content ?? '')
        : ''
      const re = /\[\[(p\d+)\]\]\n([\s\S]*?)(?=\n\[\[(?:p\d+|source_end)\]\])/g
      const items = []
      let m
      while ((m = re.exec(user)) !== null) items.push({ id: m[1], text: m[2].trim() })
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
console.log(`mock AI： http://127.0.0.1:${PORT}/chat/completions`)

const browser = await puppeteer.launch({
  executablePath: EXEC,
  headless: true,
  args: [
    '--disable-dev-shm-usage',
    `--disable-extensions-except=${ORIGINAL}`,
    `--load-extension=${ORIGINAL}`,
    '--no-sandbox',
    '--disable-gpu',
    '--window-size=1280,900',
  ],
})

let extId = ''
let swTarget = null
for (let i = 0; i < 160; i++) {
  swTarget = browser
    .targets()
    .find((t) => t.type() === 'service_worker' && t.url().includes('background.js'))
  if (swTarget) {
    const m = /^chrome-extension:\/\/([a-p]{32})\//.exec(swTarget.url())
    if (m) {
      extId = m[1]
      break
    }
  }
  await sleep(250)
}
if (!extId) {
  console.error('找不到原版 SW')
  await browser.close()
  process.exit(1)
}
const worker = await swTarget.worker()
console.log('原版 ext =', extId)

// ── 拦截出厂配置，改成指向 mock ──────────────────────────────────────────
const swSession = await swTarget.createCDPSession()
await swSession.send('Network.enable')
swSession.on('Network.requestWillBeSent', (e) => {
  if (!e.request.postData) return
  const u = e.request.url
  if (/9912|chat\/completions/i.test(u)) bodies.push({ url: u, body: e.request.postData })
})
await swSession.send('Fetch.enable', {
  patterns: [{ urlPattern: '*default_config.json*', requestStage: 'Request' }],
})
swSession.on('Fetch.requestPaused', async (e) => {
  try {
    const response = await fetch(e.request.url)
    const original = await response.json()
    const patched = {
      ...original,
      translationService: 'deepseek',
      targetLanguage: 'zh-CN',
      sourceLanguage: 'auto',
      translationMode: 'dual',
      translationServices: {
        ...(original.translationServices ?? {}),
        deepseek: {
          ...(original.translationServices?.deepseek ?? {}),
          apiUrl: `http://127.0.0.1:${PORT}/chat/completions`,
          model: 'mock-model',
        },
      },
    }
    const text = JSON.stringify(patched)
    await swSession.send('Fetch.fulfillRequest', {
      requestId: e.requestId,
      responseCode: 200,
      responseHeaders: [{ name: 'content-type', value: 'application/json' }],
      body: Buffer.from(text).toString('base64'),
    })
    console.log('已改写出厂配置（translationService=deepseek, apiUrl→mock）')
  } catch (err) {
    console.error('改写出厂配置失败：', String(err).slice(0, 200))
    await swSession.send('Fetch.continueRequest', { requestId: e.requestId }).catch(() => {})
  }
})

const page = await browser.newPage()
await page.goto(PAGE_URL, { waitUntil: 'domcontentloaded' })
await sleep(3000)

// ⚠️ 原版「用户选中的服务」在 `fullLocalUserConfig.translationService`
// （实测出厂值 = "free-model" = 原版自己的 AI 网关），**优先级高于**
// 出厂配置的 `translationService` ⇒ 必须改这一处。
const setSvc = await worker.evaluate(async (svc) => {
  const all = await chrome.storage.local.get(null)
  const local = { ...(all.fullLocalUserConfig ?? {}) }
  local.translationService = svc
  local.targetLanguage = 'zh-CN'
  local.sourceLanguage = 'auto'
  await chrome.storage.local.set({ fullLocalUserConfig: local })
  return { ok: true, svc }
}, 'deepseek')
console.log('设置用户服务：', JSON.stringify(setSvc))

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
    return 'err:' + String(e && e.message).slice(0, 200)
  }
}, tabId)
console.log('触发：', sent)
await sleep(20000)

const frames = []
for (const frame of page.frames()) {
  try {
    frames.push(
      await frame.evaluate(() => ({
        href: location.href.slice(0, 60),
        wraps: document.querySelectorAll('.immersive-translate-target-wrapper').length,
        translated: (document.body.innerText.match(/【译】/g) || []).length,
        p: document.querySelectorAll('p').length,
      })),
    )
  } catch {
    /* ignore */
  }
}
console.log('页面：', JSON.stringify(frames))

// 诊断：配置到底有没有生效
try {
  const diag = await worker.evaluate(async () => {
    const all = await chrome.storage.local.get(null)
    const b = all.buildinConfig ?? {}
    return {
      translationService: b.translationService,
      targetLanguage: b.targetLanguage,
      deepseekApiUrl: b.translationServices?.deepseek?.apiUrl,
      localService: all.fullLocalUserConfig?.translationService,
    }
  })
  console.log('\n诊断（storage）：', JSON.stringify(diag))
} catch (e) {
  console.error('诊断失败：', String(e).slice(0, 160))
}

console.log(`\n原版 AI 请求 ${bodies.length} 个：`)
for (const b of bodies) {
  let user = ''
  try {
    const parsed = JSON.parse(b.body)
    user = String(parsed.messages?.find((m) => m.role === 'user')?.content ?? '')
    if (!user) user = JSON.stringify(parsed).slice(0, 900)
  } catch {
    user = b.body
  }
  const hasMarker = /\[\[p\d+\]\]/.test(user)
  const hasEnd = /\[\[source_end\]\]/.test(user)
  const hasSep = user.includes('%%')
  console.log(
    `  ${b.url.slice(0, 90)}  字符=${user.length}  [[pN]]=${hasMarker}  [[source_end]]=${hasEnd}  %%=${hasSep}`,
  )
  console.log('    ' + JSON.stringify(user.slice(0, 400)))
}
await browser.close()
server.close()
