/**
 * 原版 vs 新版：同一真实 HTML fixture 的译文段数 A/B（2026-11-21，供换 Agent 接手）。
 *
 * 背景：用户主诉「原版每个段落都有圈圈、全部翻译；新版只翻一部分」。
 * 头号待查：原版 scanner 段落门槛 vs 新版，为什么原版翻更多段。
 * 本脚本分别用两个扩展跑同一 fixture，数 iframe 里渲染的译文段数（wraps）。
 *
 * 前置：
 *   node tools/probe-workbuddy-fixture.mjs --fetch
 *   node tools/probe-workbuddy-fixture.mjs --serve   # 9877/9878
 *
 * 用法：
 *   MT_COMPARE_SIDE=ours     MM_API_KEY=... MM_ENDPOINT=... MM_MODEL=... \
 *     node tools/compare-original-translation.mjs
 *   MT_COMPARE_SIDE=original node tools/compare-original-translation.mjs
 *
 * 注意：
 * - 原版触发翻译较慢且需 context 初始化；新版用 SW 发 translate:start。
 * - 原版快捷键 Alt+W（NOT Alt+Shift+W）——之前用错快捷键导致多次假验证。
 * - 跨域 iframe 从父页读不到 contentDocument，须用 chrome.scripting.executeScript({allFrames})。
 */
import puppeteer from 'puppeteer-core'
import { resolveOriginalPluginDir } from './lib/original-plugin.mjs'

const SIDE = process.env.MT_COMPARE_SIDE || 'ours'
const KEY = process.env.MM_API_KEY
const ENDPOINT = process.env.MM_ENDPOINT
const MODEL = process.env.MM_MODEL
const ROOT =
  process.env.MT_EXT_PATH ||
  (SIDE === 'original' ? resolveOriginalPluginDir() : '/Users/yanbl/work/translator-agent/dist')
const EXEC = '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'

const browser = await puppeteer.launch({
  executablePath: EXEC,
  headless: true,
  args: [
    '--disable-dev-shm-usage',
    `--disable-extensions-except=${ROOT}`,
    `--load-extension=${ROOT}`,
    '--no-sandbox',
    '--disable-gpu',
  ],
})

let extId = ''
for (let i = 0; i < 80; i++) {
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
  await new Promise((r) => setTimeout(r, 250))
}
console.log(`side=${SIDE} ext=${extId} path=${ROOT}`)

const worker = await browser
  .targets()
  .find((t) => t.type() === 'service_worker' && t.url().includes('background.js'))
  .worker()

if (SIDE === 'ours') {
  if (!KEY || !ENDPOINT || !MODEL) throw new Error('新版需要 MM_API_KEY/MM_ENDPOINT/MM_MODEL')
  const p = await browser.newPage()
  await p.goto(`chrome-extension://${extId}/popup.html`, { waitUntil: 'domcontentloaded' })
  await p.evaluate(
    (a) =>
      chrome.storage.local.set({
        immersiveTranslateConfig: {
          translationService: 'absvc',
          sourceLanguage: 'auto',
          targetLanguage: 'zh-CN',
          translationMode: 'dual',
        },
        immersiveTranslateCustomProviders: [
          {
            providerId: 'absvc',
            displayName: 'AB',
            apiUrl: a.endpoint,
            apiProtocol: 'openai-chat-completions',
            models: [{ modelId: a.model }],
          },
        ],
        immersiveTranslateCredentials: { absvc: { name: 'absvc', apiKey: a.key } },
        immersiveTranslateParagraphCache: {},
      }),
    { key: KEY, endpoint: ENDPOINT, model: MODEL },
  )
  await p.close()
}

const page = await browser.newPage()
await page.goto('http://127.0.0.1:9877/', { waitUntil: 'domcontentloaded' })
await new Promise((r) => setTimeout(r, 2500))
const tabId = await worker.evaluate(async () => {
  const ts = await chrome.tabs.query({})
  return ts.find((t) => (t.url || '').includes('9877'))?.id
})

if (SIDE === 'ours') {
  await worker.evaluate(
    (id) => chrome.tabs.sendMessage(id, { type: 'translate:start', payload: { to: 'zh-CN' } }),
    tabId,
  )
  console.log('新版：已发 translate:start')
} else {
  // 原版：先建 context 再用 Alt+W 快捷键（CDP 合成键可能触发不了 chrome.commands，需重试）
  // 详见 tests/comparison/collect.ts 的 triggerOriginalViaServiceWorker / pressShortcutViaX11
  await page.bringToFront()
  for (const k of ['w', 'a', 'w']) {
    await page.keyboard.down('Alt')
    await page.keyboard.press('Key' + k.toUpperCase())
    await page.keyboard.up('Alt')
    await new Promise((r) => setTimeout(r, 1000))
  }
  console.log('原版：已尝试 Alt+W/Alt+A 触发')
}

await new Promise((r) => setTimeout(r, 25000))

// 数每个 frame 的 wraps / loading / 段落总数
const result = await worker.evaluate(async (id) => {
  const r = await chrome.scripting.executeScript({
    target: { tabId: id, allFrames: true },
    func: () => ({
      href: location.href.slice(0, 50),
      wraps: document.querySelectorAll('.immersive-translate-target-inner').length,
      loads: document.querySelectorAll('[data-immersive-translate-loading-id]').length,
      totalBlocks: document.querySelectorAll('p,h1,h2,h3,li').length,
    }),
  })
  return r.map((x) => x.result)
}, tabId)
console.log(`${SIDE} RESULT`, JSON.stringify(result))

await browser.close()
