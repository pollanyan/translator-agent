/**
 * 动态页差分场景 E2E —— 阶段 4 验收（`docs/delivery/DESIGN.md` §17.6；原文 `docs/process/archive/DYNAMIC-QUEUE-REPLICA-PLAN.md` §5）。
 *
 * 覆盖 4 条验收口径：
 * ① 3 秒后插入的 `<p>` 仍被翻译（由 `dynamic-rescan.test.ts` 覆盖）；
 * ② **流式追加**（同一段落逐字增长）不被误译中间态；
 * ③ 稳定段落不被重复翻译（不产生第二份译文 ⇒ 不多译）；
 * ④ `paragraphStableWindow = false` **只关闭「跳过判定」**，队列照常运行。
 *
 * 全部用本地 fixture，不依赖外网。
 */

import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it, before, after } from 'node:test'
import puppeteer, { type Browser, type Page } from 'puppeteer-core'
import { startFixtureServer } from './fixture-server.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const distDir = join(root, 'dist')
const fixtureDir = join(root, 'tests', 'comparison', 'fixtures')

const BROWSER = process.env.BROWSER ?? 'edge'
const BROWSER_CANDIDATES =
  BROWSER === 'chrome'
    ? ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
    : ['/usr/bin/microsoft-edge', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge']
const EXECUTABLE =
  process.env.BROWSER_PATH ??
  (BROWSER === 'chrome' ? process.env.CHROME_PATH : process.env.EDGE_PATH) ??
  BROWSER_CANDIDATES.find((path) => existsSync(path)) ??
  BROWSER_CANDIDATES[0]
const headless = process.env.HEADED !== '1'

const BROWSER_ARGS = [
  '--disable-dev-shm-usage',
  `--disable-extensions-except=${distDir}`,
  `--load-extension=${distDir}`,
  ...(process.env.NO_SANDBOX === '1' ? ['--no-sandbox'] : []),
]

/** 在 background 的 service worker 里 patch `fetch`（翻译请求从它发出）。 */
const PATCH_FETCH = `(() => {
  const orig = fetch;
  globalThis.fetch = async function (...args) {
    const input = args[0];
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    const json = (value) => new Response(JSON.stringify(value), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
    let count = 1;
    try {
      const body = JSON.parse((args[1] && args[1].body) || 'null');
      if (Array.isArray(body)) count = body.length;
      else if (Array.isArray(body[0]) && Array.isArray(body[0][0])) count = body[0][0].length;
    } catch {}
    if (url.includes('translate.googleapis.com') || url.includes('translate-pa.googleapis.com')) {
      return json({ data: [Array.from({ length: count }, () => ['译文内容', 'source', null, null, 1])] });
    }
    if (url.includes('edge.microsoft.com/translate')) {
      return json(Array.from({ length: count }, () => ({ translations: [{ text: '译文内容' }] })));
    }
    return orig.apply(this, args);
  };
  return true;
})()`

async function interceptTranslations(browser: Browser): Promise<void> {
  const workerTarget = await browser.waitForTarget(
    (t) => t.type() === 'service_worker' && t.url().includes('background.js'),
    { timeout: 30_000 },
  )
  const worker = await workerTarget.worker()
  assert.ok(worker, '应能连上 background service worker')
  await worker!.evaluate(PATCH_FETCH)
}

async function waitForContentScript(page: Page, timeoutMs = 15_000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const ready = await page.evaluate(
      () => document.documentElement.getAttribute('imt-state') !== null,
    )
    if (ready) return
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw new Error('内容脚本未就绪（imt-state 未写入）')
}

async function sendFromPopup(
  browser: Browser,
  type: string,
  payload: Record<string, unknown>,
  targetTabId?: number,
): Promise<unknown> {
  const serviceWorker = browser
    .targets()
    .find((t) => t.type() === 'service_worker' && t.url().includes('background.js'))
  assert.ok(serviceWorker, '应有 background service worker')
  const extId = new URL(serviceWorker!.url()).host
  const popup = await browser.newPage()
  await popup.goto(`chrome-extension://${extId}/popup.html`, { waitUntil: 'domcontentloaded' })
  const result = await popup.evaluate((msg) => chrome.runtime.sendMessage(msg), {
    type,
    payload: { ...payload, ...(targetTabId !== undefined ? { tabId: targetTabId } : {}) },
  })
  await popup.close()
  await new Promise((resolve) => setTimeout(resolve, 300))
  return result
}

async function targetPageId(
  browser: Browser,
  urlPart = 'article.html',
): Promise<number | undefined> {
  const sw = browser
    .targets()
    .find((t) => t.type() === 'service_worker' && t.url().includes('background.js'))
  if (!sw) return undefined
  const worker = await sw.worker()
  if (!worker) return undefined
  return worker.evaluate(async (part: string) => {
    const tabs = await chrome.tabs.query({})
    return tabs.find((t) => t.url?.includes(part))?.id
  }, urlPart)
}

/** 等译文数量**连续两次采样不变*（首轮是分批发送的，不能只等 > 0）。 */
async function waitForStableTranslations(page: Page, timeoutMs = 20_000): Promise<number> {
  const deadline = Date.now() + timeoutMs
  let last = -1
  let stableRounds = 0
  while (Date.now() < deadline) {
    const count = await page.evaluate(
      () => document.querySelectorAll('.immersive-translate-target-wrapper').length,
    )
    if (count > 0 && count === last) {
      stableRounds += 1
      if (stableRounds >= 3) return count
    } else {
      stableRounds = 0
    }
    last = count
    await new Promise((resolve) => setTimeout(resolve, 300))
  }
  return last
}

/** 统计某个容器里的译文份数（>1 即多译）。 */
async function countTranslationsIn(page: Page, selector: string): Promise<number> {
  return page.evaluate((sel: string) => {
    const el = document.querySelector(sel)
    return el ? el.querySelectorAll('.immersive-translate-target-wrapper').length : 0
  }, selector)
}

const describeE2E = process.env.MT_E2E === '1' ? describe : describe.skip

describeE2E('动态页差分场景 E2E（阶段 4 验收）', () => {
  let server: Awaited<ReturnType<typeof startFixtureServer>> | null = null
  let browser: Browser | null = null

  before(async () => {
    server = await startFixtureServer(fixtureDir)
    browser = await puppeteer.launch({
      executablePath: EXECUTABLE,
      headless,
      args: BROWSER_ARGS,
    })
  })

  after(async () => {
    await browser?.close()
    await server?.close()
  })

  it('② 稳定段落不被重复翻译（每段恰好 1 份译文）', async () => {
    assert.ok(browser)
    const page: Page = await browser.newPage()
    await interceptTranslations(browser)
    await page.goto(`${server!.url}/article.html`, { waitUntil: 'domcontentloaded' })
    await waitForContentScript(page)

    const tabId = await targetPageId(browser)
    const started = (await sendFromPopup(
      browser,
      'translate:page',
      { to: 'zh-CN', from: 'en' },
      tabId,
    )) as { ok?: boolean }
    assert.ok(started?.ok, '触发翻译应成功')

    const firstCount = await waitForStableTranslations(page)
    assert.ok(firstCount > 0, '首轮应渲染出译文')

    // 触发多次无关的 DOM 变化（不产生新文本）⇒ 不应产生新译文
    for (let i = 0; i < 3; i += 1) {
      await page.evaluate((n: number) => {
        const div = document.createElement('div')
        div.setAttribute('data-probe', String(n))
        div.textContent = ''
        document.body.appendChild(div)
      }, i)
      await new Promise((resolve) => setTimeout(resolve, 800))
    }

    const afterCount = await page.evaluate(
      () => document.querySelectorAll('.immersive-translate-target-wrapper').length,
    )
    assert.equal(afterCount, firstCount, `无关变化不应产生新译文：${firstCount} → ${afterCount}`)

    // 逐段检查：**没有段落带多份译文**
    const maxPerContainer = await page.evaluate(() => {
      let max = 0
      document.querySelectorAll('[data-imt-p]').forEach((el) => {
        const n = el.querySelectorAll('.immersive-translate-target-wrapper').length
        if (n > max) max = n
      })
      return max
    })
    assert.ok(maxPerContainer <= 1, `同一段落不应有多份译文，最多 ${maxPerContainer} 份`)

    await page.close()
  })

  it('③ 流式追加的段落不被误译中间态（内容稳定后才翻）', async () => {
    assert.ok(browser)
    const page: Page = await browser.newPage()
    await interceptTranslations(browser)
    await page.goto(`${server!.url}/article.html`, { waitUntil: 'domcontentloaded' })
    await waitForContentScript(page)

    const tabId = await targetPageId(browser)
    const started = (await sendFromPopup(
      browser,
      'translate:page',
      { to: 'zh-CN', from: 'en' },
      tabId,
    )) as { ok?: boolean }
    assert.ok(started?.ok, '触发翻译应成功')
    await waitForStableTranslations(page)

    // **流式追加**：同一段落逐字增长（模拟打字机 / AI 流式输出）
    await page.evaluate(() => {
      const p = document.createElement('p')
      p.id = 'stream'
      p.textContent = 'A'
      document.body.appendChild(p)
    })
    for (const chunk of [' slowly', ' growing', ' paragraph', ' streamed', ' in pieces']) {
      await page.evaluate((c: string) => {
        const p = document.querySelector('#stream')
        if (p) p.textContent = (p.textContent ?? '') + c
      }, chunk)
      await new Promise((resolve) => setTimeout(resolve, 250))
    }

    await new Promise((resolve) => setTimeout(resolve, 3000))

    // 流式段落最终**应该**被翻译（内容已稳定）
    const translated = await countTranslationsIn(page, '#stream')
    assert.ok(translated >= 1, '流式段落稳定后应被翻译')
    // 但**不应有多份**（中间态被翻过多次）
    assert.ok(translated <= 1, `流式段落不应有多份译文：${translated} 份`)

    await page.close()
  })

  it('④ paragraphStableWindow=false 时队列照常运行（只是不跳过稳定段落）', async () => {
    assert.ok(browser)
    // 改配置：关掉「稳定窗口跳过判定」
    const sw = browser!
      .targets()
      .find((t) => t.type() === 'service_worker' && t.url().includes('background.js'))!
    const worker = await sw.worker()
    await worker!.evaluate(async () => {
      const key = 'immersiveTranslateConfig'
      const o = (await chrome.storage.local.get(key)) as Record<string, any>
      const config = o[key] ?? {}
      config.generalRule = config.generalRule ?? {}
      config.generalRule.mutationConfig = {
        ...(config.generalRule.mutationConfig ?? {}),
        paragraphStableWindow: false,
      }
      await chrome.storage.local.set({ [key]: config })
    })

    const page: Page = await browser.newPage()
    await interceptTranslations(browser)
    await page.goto(`${server!.url}/article.html`, { waitUntil: 'domcontentloaded' })
    await waitForContentScript(page)

    const tabId = await targetPageId(browser)
    const started = (await sendFromPopup(
      browser,
      'translate:page',
      { to: 'zh-CN', from: 'en' },
      tabId,
    )) as { ok?: boolean }
    assert.ok(started?.ok, '触发翻译应成功')

    const firstCount = await waitForStableTranslations(page)
    assert.ok(firstCount > 0, '首轮应渲染出译文')

    // **队列照常运行**：动态插入的段落仍被补翻
    await page.evaluate(() => {
      const p = document.createElement('p')
      p.id = 'dyn-nostable'
      p.textContent = 'Dynamically inserted paragraph while stable window is disabled.'
      document.body.appendChild(p)
    })

    const deadline = Date.now() + 15_000
    let translated = 0
    while (Date.now() < deadline) {
      translated = await countTranslationsIn(page, '#dyn-nostable')
      if (translated > 0) break
      await new Promise((resolve) => setTimeout(resolve, 250))
    }
    assert.ok(
      translated > 0,
      'paragraphStableWindow=false 只关闭跳过判定，队列照常运行 ⇒ 动态段落仍应补翻',
    )

    await page.close()
  })
})
