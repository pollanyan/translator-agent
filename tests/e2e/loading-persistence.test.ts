/**
 * v0.0.39 回归：翻译进行中圈圈必须持续可见，不能开头闪一下就没了。
 *
 * 根因：`flush()` 在「正在发送时重入」直接 `return`，导致 `translatePage()`
 * 里的 `await flush()` 没等翻译就返回，紧接着的 `clearAllLoading()` 在请求
 * 还在飞的时候把圈圈全清掉。真机实测（api.minimaxi.com）：圈圈 518ms 出现、
 * ~1.3s 全清，而请求跑到 8.5s、译文 3.3s 才渲染。
 *
 * 本测试用 1200ms 延迟的本地 mock，断言「请求仍在飞时圈圈仍在 DOM 里」。
 * 运行：MT_E2E=1 NO_SANDBOX=1 node --test tests/e2e/loading-persistence.test.ts
 */

import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { after, before, describe, it } from 'node:test'
import puppeteer, { type Browser } from 'puppeteer-core'

import { startFixtureServer } from './fixture-server.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const distDir = join(root, 'dist')
const TOKEN = 'Bearer loading-test-token'
const MOCK_DELAY_MS = 1200

const EXEC =
  process.env.BROWSER_PATH ??
  [
    '/usr/bin/microsoft-edge',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  ].find((p) => existsSync(p)) ??
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'

const describeE2E = process.env.MT_E2E === '1' ? describe : describe.skip

let browser: Browser | undefined
let extId = ''
let fixtures: Awaited<ReturnType<typeof startFixtureServer>> | undefined
let mock: { url: string; inFlight: () => number; close: () => Promise<void> } | undefined

async function startDelayedMock(): Promise<{
  url: string
  inFlight: () => number
  close: () => Promise<void>
}> {
  let active = 0
  const server: Server = createServer((req, res) => {
    const chunks: Buffer[] = []
    req.on('data', (c) => chunks.push(c))
    req.on('end', () => {
      if (req.headers.authorization !== TOKEN) {
        res.writeHead(401).end('{}')
        return
      }
      active += 1
      setTimeout(() => {
        active -= 1
        const raw = Buffer.concat(chunks).toString('utf8')
        const body = raw ? JSON.parse(raw) : {}
        const user =
          (body.messages ?? []).find((m: { role: string }) => m.role === 'user')?.content ?? ''
        const segs = String(user).split(/\n\n%%\n\n/)
        const translated = segs.map((_, i) => `译文${i + 1}`).join('\n\n%%\n\n')
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({ choices: [{ message: { role: 'assistant', content: translated } }] }),
        )
      }, MOCK_DELAY_MS)
    })
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  const addr = server.address()
  const port = typeof addr === 'object' && addr ? addr.port : 0
  return {
    url: `http://127.0.0.1:${port}`,
    inFlight: () => active,
    close: () => new Promise<void>((r) => server.close(() => r())),
  }
}

describeE2E('loading 指示器持续到翻译结束（v0.0.39）', () => {
  before(async () => {
    browser = (await puppeteer.launch({
      executablePath: EXEC,
      headless: true,
      args: [
        '--disable-dev-shm-usage',
        `--disable-extensions-except=${distDir}`,
        `--load-extension=${distDir}`,
        '--no-sandbox',
        '--disable-gpu',
      ],
    })) as Browser
    for (let i = 0; i < 60; i++) {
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
    assert.ok(extId, '应找到扩展 id')
    fixtures = await startFixtureServer(join(root, 'tests', 'comparison', 'fixtures'))
    mock = await startDelayedMock()
  })

  after(async () => {
    await browser?.close()
    await fixtures?.close()
    await mock?.close()
  })

  it('请求仍在飞时，圈圈不能被提前清空', async () => {
    assert.ok(browser && fixtures && mock)
    const popup0 = await browser.newPage()
    await popup0.goto(`chrome-extension://${extId}/popup.html`, { waitUntil: 'domcontentloaded' })
    await popup0.evaluate((url) => {
      chrome.storage.local.set({
        immersiveTranslateConfig: { translationService: 'loadtest' },
        immersiveTranslateCustomProviders: [
          {
            providerId: 'loadtest',
            displayName: 'Load Test',
            apiUrl: url,
            apiProtocol: 'openai-chat-completions',
            models: [{ modelId: 'm' }],
          },
        ],
        immersiveTranslateCredentials: {
          loadtest: { name: 'loadtest', apiKey: 'loading-test-token' },
        },
        immersiveTranslateParagraphCache: {},
      })
    }, mock.url)
    await new Promise((r) => setTimeout(r, 300))
    await popup0.close()

    const page = await browser.newPage()
    await page.goto(`${fixtures.url}/perf-50.html`, { waitUntil: 'domcontentloaded' })
    await page.bringToFront()
    await new Promise((r) => setTimeout(r, 800))
    const sw = browser
      .targets()
      .find((t) => t.type() === 'service_worker' && t.url().includes('background.js'))!
    const worker = await sw.worker()
    assert.ok(worker, '应拿到 background service worker')
    const tabId = await worker.evaluate(async () => {
      const tabs = await chrome.tabs.query({})
      return tabs.find((t) => (t.url ?? '').includes('perf-50'))?.id ?? 0
    })

    const popup = await browser.newPage()
    await popup.goto(`chrome-extension://${extId}/popup.html`, { waitUntil: 'domcontentloaded' })
    await popup.evaluate(
      (id) =>
        chrome.runtime.sendMessage({
          type: 'translate:page',
          payload: { to: 'zh-CN', from: 'en', service: 'loadtest', tabId: id },
        }),
      tabId,
    )
    await popup.close()

    const start = Date.now()
    let sawSpinner = false
    let spinnerWhileInFlight = false
    let lastSpinnerAt = 0
    while (Date.now() - start < MOCK_DELAY_MS * 4) {
      await new Promise((r) => setTimeout(r, 100))
      const loading = await page.evaluate(
        () => document.querySelectorAll('[data-immersive-translate-loading-id]').length,
      )
      if (loading > 0) {
        sawSpinner = true
        lastSpinnerAt = Date.now() - start
        if (mock.inFlight() > 0) spinnerWhileInFlight = true
      }
    }
    assert.ok(sawSpinner, '翻译期间应出现 loading 圈圈')
    assert.ok(spinnerWhileInFlight, `请求仍在飞时圈圈必须仍在（最后见到圈圈于 ${lastSpinnerAt}ms）`)
    assert.ok(
      lastSpinnerAt >= MOCK_DELAY_MS,
      `圈圈应持续到至少第一个 mock 请求返回（${MOCK_DELAY_MS}ms），实际 ${lastSpinnerAt}ms`,
    )
    await page.close()
  })
})
