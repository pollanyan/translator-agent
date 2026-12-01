#!/usr/bin/env node
/** 反例验证：目标语言与源语言不同语系 / 开关关闭 ⇒ 译文不带 background 主题类。 */
import { createServer } from 'node:http'
import puppeteer from 'puppeteer-core'
import { resolve } from 'node:path'

const EDGE = '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
const EXT = resolve('dist')
const PORT = 9925
const PAGE_PORT = 9926
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const PAGE_HTML = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>中文标题</title></head><body><main><p>长夜将至，我从今开始守望，至死方休。我将不娶妻，不封地，不生子。</p></main></body></html>`

const ai = createServer((req, res) => {
  let body = ''
  req.on('data', (c) => (body += c))
  req.on('end', () => {
    let parsed = {}
    try {
      parsed = JSON.parse(body)
    } catch {
      /* ignore malformed body */
    }
    const user = String(
      (Array.isArray(parsed.messages) ? parsed.messages : []).find((m) => m.role === 'user')
        ?.content ?? '',
    )
    let content = ''
    if (/\[\[p\d+\]\]/.test(user)) {
      const items = []
      const re = /\[\[(p\d+)\]\]\n([\s\S]*?)(?=\n\[\[(?:p\d+|source_end)\]\])/g
      let m
      while ((m = re.exec(user)) !== null) items.push(m[1])
      content = items.map((id) => `[[${id}]]\nThe long night is coming.`).join('\n') + '\n[[end]]'
    } else content = 'The long night is coming.'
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
await new Promise((r) => ai.listen(PORT, '127.0.0.1', r))
const pageServer = createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
  res.end(PAGE_HTML)
})
await new Promise((r) => pageServer.listen(PAGE_PORT, '127.0.0.1', r))

const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: true,
  protocolTimeout: 120_000,
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--no-first-run',
    `--disable-extensions-except=${EXT}`,
    `--load-extension=${EXT}`,
  ],
})
try {
  const wt = await browser.waitForTarget(
    (t) => t.type() === 'service_worker' && t.url().startsWith('chrome-extension://'),
    { timeout: 30_000 },
  )
  await sleep(3000)
  const worker = await wt.worker()
  const extId = new URL(wt.url()).host
  const cfg = await browser.newPage()
  await cfg.goto(`chrome-extension://${extId}/options.html`, { waitUntil: 'domcontentloaded' })
  await cfg.evaluate(async (url) => {
    await chrome.runtime.sendMessage({
      type: 'config:set',
      payload: {
        patch: {
          translationService: 'mockai',
          sourceLanguage: 'auto',
          targetLanguage: 'en', // cjk → latin：不同语系
          translationMode: 'dual',
          sameLangTranslationTheme: 'background',
        },
      },
    })
    await chrome.storage.local.set({
      immersiveTranslateCustomProviders: [
        {
          providerId: 'mockai',
          displayName: 'Mock AI',
          apiUrl: url,
          apiProtocol: 'openai-chat-completions',
          models: [{ modelId: 'mock-model' }],
        },
      ],
      immersiveTranslateCredentials: { mockai: { name: 'mockai', apiKey: 'mock-key' } },
    })
  }, `http://127.0.0.1:${PORT}/v1`)
  await cfg.close()
  await sleep(1500)
  const page = await browser.newPage()
  await page.goto(`http://127.0.0.1:${PAGE_PORT}/`, { waitUntil: 'domcontentloaded' })
  await sleep(2500)
  const tabId = await worker.evaluate(async () => {
    const ts = await chrome.tabs.query({})
    return ts.find((t) => (t.url || '').includes(String(9926)))?.id
  })
  await worker.evaluate(async (id) => {
    try {
      await chrome.tabs.sendMessage(id, {
        type: 'translate:start',
        payload: { to: 'en', service: 'mockai' },
      })
    } catch {
      /* ignore send errors */
    }
  }, tabId)
  await sleep(12000)
  const result = await page.evaluate(() => ({
    themedCount: document.querySelectorAll('[class*="theme-background"]').length,
    translated: document.body.textContent.includes('The long night'),
  }))
  console.log('RESULT', JSON.stringify(result))
  // 注意：zh-CN → en 时 sameLangCheck（目标≠源）正常翻译，但语系不同 ⇒ 不应带背景主题
  console.log(
    result.translated && result.themedCount === 0
      ? '✅ 不同语系无背景主题'
      : '❌ 不同语系仍带背景主题',
  )
} finally {
  await browser.close()
  ai.close()
  pageServer.close()
}
