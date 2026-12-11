/**
 * 真机端到端验证「切换译文蒙层」（F-354）。
 *
 * 加载**真实扩展**（`dist/`）到 Chrome for Testing，走完整链路：
 *
 *   扩展页 → `chrome.runtime.sendMessage({type:'toggle:mask'})`
 *          → background 的 `toggle:mask` case
 *          → `chrome.tabs.sendMessage` 转发给 content
 *          → content 的 `toggleTranslationMask()`
 *          → 写配置（`Original` 态）或写根属性（`Translated` 态）
 *
 * **两条路径分别用两个标签页验证**（同一个标签页无法同时处于两种状态）：
 *
 * | 标签页 | 页面状态 | 期望 | 断言 |
 * | :--- | :--- | :--- | :--- |
 * | A | 未译 | `Original` 分支 | `storage` 里 `generalRule.translationTheme === "mask"` |
 * | B | 已译 | `Translated` 分支 | `document.body.dataset` 里根属性 = `mask` |
 *
 * ⚠️ 三个坑（都踩过）：
 * 1. **必须用 http:// 页面** —— content script 不注入 `data:` URL。
 * 2. **页面要有 `<main>`** —— 出厂 `translationArea = "main"` ⇒ 没 `<main>` 整页不译。
 * 3. **等译文真的出现** —— flush 有 250ms 攒批 + 引擎往返 ⇒ 固定 sleep 会漏判。
 *
 * 用法：node tools/verify-mask-e2e.mjs
 */
import { existsSync } from 'node:fs'
import { createServer } from 'node:http'
import { join, resolve } from 'node:path'
import puppeteer from 'puppeteer-core'

const root = resolve(import.meta.dirname, '..')
const CANDIDATES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
].filter(Boolean)
const executablePath = CANDIDATES.find((p) => existsSync(p))
if (!executablePath) {
  console.error('未找到本机 Chrome / Edge')
  process.exit(2)
}
const extPath = join(root, 'dist')
if (!existsSync(join(extPath, 'manifest.json'))) {
  console.error('缺少 dist/ —— 先跑 npm run build')
  process.exit(2)
}

// ⚠️ 必须有 `<main>`：出厂 `translationArea = "main"` ⇒ 只翻 `<main>` 内的段落。
const PAGE_HTML = `<!doctype html>
<html><head><meta charset="utf-8"></head><body>
<main>
<h1>Mask Toggle Verification</h1>
<p>This paragraph exists so that the extension has something to translate on this page.</p>
<p>Another paragraph, long enough to be picked up by the translator without special handling.</p>
</main>
</body></html>`

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const mockHits = []
const mockBodies = []
const server = createServer((req, res) => {
  // OpenAI 兼容 mock（自定义提供商用它）⇒ `openai-chat-completions` 协议
  if (req.url?.includes('/chat/completions')) {
    mockHits.push(req.url)
    const chunks = []
    req.on('data', (c) => chunks.push(c))
    req.on('end', () => {
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
      mockBodies.push(body)
      // ⚠️ **user 消息**才是待译内容（system 消息是提示词）
      const prompt = String(body.messages?.[body.messages.length - 1]?.content ?? '')
      // ⚠️ AI 批次主路径走原版的 `[[pN]]` 标记协议
      // （`src/background/services/ai-batch-protocol.ts`）：
      //   请求 [[p0]]\n第一段\n[[source_end]]；响应 [[p0]]\n译文0\n[[end]]
      const markerRe = /^\[\[p(\d+)\]\]$/gm
      const marks = [...prompt.matchAll(markerRe)]
      let answer
      if (marks.length > 0) {
        const parts = []
        for (let i = 0; i < marks.length; i++) {
          const start = marks[i].index + marks[i][0].length + 1
          const end = i + 1 < marks.length ? marks[i + 1].index : prompt.length
          const raw = prompt.slice(start, end).replace(/\n?\[\[source_end\]\]\s*$/, '')
          parts.push(`[[${marks[i][1]}]]\n译文：${raw.trim().slice(0, 30)}`)
        }
        answer = `${parts.join('\n')}\n[[end]]`
      } else {
        const items = prompt.split(/\n\n%%\n\n/)
        answer = items.map((t) => `译文：${t.slice(0, 30)}`).join('\n\n%%\n\n')
      }
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content: answer } }] }))
    })
    return
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
  res.end(PAGE_HTML)
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const port = server.address().port
const PAGE = `http://127.0.0.1:${port}/`
const AI_MOCK = `http://127.0.0.1:${port}/ai`

const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  args: [
    '--disable-dev-shm-usage',
    '--no-sandbox',
    `--disable-extensions-except=${extPath}`,
    `--load-extension=${extPath}`,
  ],
})

const problems = []
try {
  // 找到扩展 id（background service worker 的 target URL）
  let extensionId = ''
  for (let i = 0; i < 40 && !extensionId; i++) {
    const worker = browser
      .targets()
      .find((t) => t.type() === 'service_worker' && t.url().includes('chrome-extension://'))
    if (worker) extensionId = new URL(worker.url()).host
    else await sleep(250)
  }
  if (!extensionId) throw new Error('未找到扩展的 service worker')
  console.log('[e2e] 扩展 id =', extensionId)

  // ── 标签页 A + B（同一页面、不同标签页 ⇒ 状态互不干扰） ─────────────
  const pageA = await browser.newPage()
  await pageA.goto(PAGE, { waitUntil: 'domcontentloaded' })
  await sleep(1200)
  const pageB = await browser.newPage()
  await pageB.goto(PAGE, { waitUntil: 'domcontentloaded' })
  await sleep(1200)

  // ── 扩展页（消息发送方） ─────────────────────────────────────────
  const extPage = await browser.newPage()
  await extPage.goto(`chrome-extension://${extensionId}/options.html`, {
    waitUntil: 'domcontentloaded',
  })
  await sleep(800)

  // 注册一个指向本地 mock 的**自定义提供商**
  // （`bing` 是内置免费引擎，它的 `apiUrl` 不可由用户配置改写 ⇒ 只能用自定义 provider）。
  const created = await extPage.evaluate(async (apiUrl) => {
    return await chrome.runtime.sendMessage({
      type: 'provider:create',
      payload: {
        provider: {
          providerId: 'local-mock',
          displayName: 'Local Mock',
          apiUrl,
          apiProtocol: 'openai-chat-completions',
          models: [{ modelId: 'mock-model', displayName: 'Mock' }],
          model: 'mock-model',
        },
      },
    })
  }, AI_MOCK)
  console.log('[e2e] provider:create ok =', created?.ok === true)

  await extPage.evaluate(async () => {
    await chrome.runtime.sendMessage({
      type: 'credential:set',
      payload: { providerId: 'local-mock', apiKey: 'sk-mock' },
    })
    await chrome.runtime.sendMessage({
      type: 'config:set',
      payload: { patch: { translationService: 'local-mock' } },
    })
  })

  const tabIds = await extPage.evaluate(async () => {
    const tabs = await chrome.tabs.query({})
    return tabs.filter((t) => t.url?.startsWith('http://127.0.0.1')).map((t) => t.id)
  })
  const [tabA, tabB] = tabIds
  console.log('[e2e] 标签页 A/B id =', tabA, tabB)

  const sendToggle = (tabId) =>
    extPage.evaluate(async (id) => {
      return await chrome.runtime.sendMessage({ type: 'toggle:mask', payload: { tabId: id } })
    }, tabId)

  // ── 断言 ①：标签页 A（**未译**）⇒ Original 分支 ⇒ 改配置 ──────────
  const toggleA = await sendToggle(tabA)
  console.log('[e2e] A（未译）toggle 响应 =', JSON.stringify(toggleA))
  await sleep(2500)
  const storedTheme = await extPage.evaluate(async () => {
    const all = await chrome.storage.local.get('immersiveTranslateConfig')
    return all?.immersiveTranslateConfig?.generalRule?.translationTheme ?? null
  })
  console.log('[e2e] A：storage 里的 translationTheme =', storedTheme)
  if (storedTheme !== 'mask') {
    problems.push(
      `Original 态路径未生效：storage 里 translationTheme = ${storedTheme}（期望 "mask"）`,
    )
  }
  const rootAttrA = await pageA.evaluate(() =>
    document.body.getAttribute('data-immersive-translate-root-translation-theme'),
  )
  console.log('[e2e] A：根属性 =', rootAttrA, '（Original 分支**不该**写根属性）')
  if (rootAttrA !== null) {
    problems.push(`Original 态不该写根属性，实际 = ${rootAttrA}`)
  }

  // ── 断言 ②：标签页 B（**已译**）⇒ Translated 分支 ⇒ 写根属性 ───────
  // ⚠️ **先把配置主题改回 none，再翻译** —— content 在 `translatePage()` 时
  //   读一次配置并缓存到 `state.settings` ⇒ 之后改 storage 它也不知道。
  //   且语义上：配置主题是 mask 时，原版的第一次按键是「**关掉**」
  //   （写 "none"）—— 因为 class 规则本身已经在模糊了，根属性 "none"
  //   正是把那条 class 规则压掉的「关」开关（`inject.css` 的 none 兜底）。
  // ⚠️ 用 `config:set` 消息改（**不要**直接 `storage.local.set`）——
  //   直接写 storage 绕过了 schema 校验与其它同步路径。
  const resetTheme = await extPage.evaluate(async () => {
    const all = await chrome.storage.local.get('immersiveTranslateConfig')
    const config = all.immersiveTranslateConfig
    return await chrome.runtime.sendMessage({
      type: 'config:set',
      payload: {
        patch: { generalRule: { ...config.generalRule, translationTheme: 'none' } },
      },
    })
  })
  console.log('[e2e] B：重置主题 ok =', resetTheme?.ok === true)
  await sleep(800)

  await extPage.evaluate(async (tabId) => {
    await chrome.runtime.sendMessage({
      type: 'translate:page',
      payload: { tabId, toPageEnd: true, area: 'body' },
    })
  }, tabB)
  // ⚠️ 等译文**真的出现**（flush 攒批 + 引擎往返）⇒ 轮询，不用固定 sleep
  let translated = false
  for (let i = 0; i < 40 && !translated; i++) {
    await sleep(400)
    translated = await pageB.evaluate(
      () => document.querySelectorAll('.immersive-translate-target-inner').length > 0,
    )
  }
  console.log('[e2e] B：页面已译 =', translated)
  if (!translated) problems.push('B 标签页没能完成翻译（mock 未被命中？）')

  // 核对 content 侧此刻看到的主题（决定走哪条写入分支）
  const themeNow = await extPage.evaluate(async () => {
    const all = await chrome.storage.local.get('immersiveTranslateConfig')
    return all?.immersiveTranslateConfig?.generalRule?.translationTheme ?? null
  })
  console.log('[e2e] B：storage 里的 translationTheme =', themeNow)
  if (themeNow !== 'none') {
    problems.push(`B：配置主题应为 none（content 据此选分支），实际 = ${themeNow}`)
  }
  const toggleB = await sendToggle(tabB)
  console.log('[e2e] B（已译）toggle 响应 =', JSON.stringify(toggleB))
  await sleep(1500)
  const rootAttrB = await pageB.evaluate(() =>
    document.body.getAttribute('data-immersive-translate-root-translation-theme'),
  )
  console.log('[e2e] B：根属性 =', rootAttrB)
  if (rootAttrB !== 'mask') {
    problems.push(`Translated 态路径未生效：根属性 = ${rootAttrB}（期望 "mask"）`)
  }

  console.log('[e2e] mock 命中次数 =', mockHits.length)
} finally {
  await browser.close()
  server.close()
}

if (problems.length) {
  console.error('\n❌ ' + problems.join('\n❌ '))
  process.exitCode = 1
} else {
  console.log('\n✅ 两条路径端到端都通：')
  console.log('   ① Original 态（未译）⇒ 改配置 generalRule.translationTheme = "mask"')
  console.log(
    '   ② Translated 态（已译）⇒ 写根属性 data-immersive-translate-root-translation-theme',
  )
}
