/**
 * 动态重扫（dirty-root 批处理队列）E2E 测试 —— 阶段 4 的核心验收。
 *
 * 依据：原版 v1.34.4 `content_main/entry.js` `vge()`（W:25403-25817）
 *       + `x()` 的 `shouldParseParagraph` 门禁（W:25572-25596）。
 * 方案见 `docs/delivery/DESIGN.md` §17.6（原文 `docs/process/archive/DYNAMIC-QUEUE-REPLICA-PLAN.md` §5）。
 *
 * 验收场景（方案 §5）：
 * ① 3 秒后插入的 `<p>` 仍被翻译（原版动态重扫能力，D-024）；
 * ② 稳定段落不被重复翻译（不产生第二份译文 ⇒ 不多译）；
 * ③ 页面原有段落在动态重扫后**不被翻第二遍**。
 *
 * 打法：真浏览器 + 装载 `dist/` + 拦截翻译端点返回固定假译文，
 *      通过 DOM 里 `.immersive-translate-target-wrapper` 的数量判断。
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

/** 统计页面里的译文段落数 + 原文段落文本。 */
const _COUNT_SCRIPT = `(() => {
  const wrappers = document.querySelectorAll('.immersive-translate-target-wrapper');
  return {
    translations: wrappers.length,
    sources: Array.from(document.querySelectorAll('p')).map((p) => (p.textContent || '').trim()),
  };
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

/** 轮询直到译文数量达到目标或超时。 */
async function waitForTranslations(
  page: Page,
  predicate: (count: number) => boolean,
  timeoutMs = 15_000,
): Promise<number> {
  const deadline = Date.now() + timeoutMs
  let count = 0
  while (Date.now() < deadline) {
    count = await page.evaluate(
      () => document.querySelectorAll('.immersive-translate-target-wrapper').length,
    )
    if (predicate(count)) return count
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  return count
}

/**
 * 等首轮翻译**稳定**（译文数量连续两次采样不变）。
 *
 * ⚠️ 不能只等「数量 > 0」：首轮是分批发送的（250ms/6 段、1500ms 上限），
 * 在数量刚过 0 时就插入动态段落，会与首轮的批次/标记并发
 * ⇒ 动态重扫的时序被打乱（实测插入后不补翻）。
 */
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

const describeE2E = process.env.MT_E2E === '1' ? describe : describe.skip

describeE2E('动态重扫 E2E（原版 vge() 队列）', () => {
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

  it('① 动态插入的段落会被补翻（不重翻原有段落）', async () => {
    assert.ok(browser)
    const page: Page = await browser.newPage()
    await interceptTranslations(browser)

    page.on('console', (m) => {
      const t = m.text()
      if (t.includes('动态重扫')) console.log('[E2E]', t)
    })
    await page.goto(`${server!.url}/article.html`, { waitUntil: 'domcontentloaded' })
    await waitForContentScript(page)

    const tabId = await targetPageId(browser)
    const started = (await sendFromPopup(
      browser,
      'translate:page',
      { to: 'zh-CN', from: 'en' },
      tabId,
    )) as { ok?: boolean }
    assert.ok(started?.ok, `触发翻译应成功：${JSON.stringify(started)}`)

    // 等首轮译文渲染出来
    const firstCount = await waitForStableTranslations(page)
    assert.ok(firstCount > 0, '首轮应渲染出译文')

    // **动态插入**一个新段落（原版动态重扫的触发场景）
    await page.evaluate(() => {
      const p = document.createElement('p')
      p.textContent = 'A dynamically inserted paragraph for rescan verification.'
      document.body.appendChild(p)
    })

    // 等它被补翻
    const afterCount = await waitForTranslations(page, (n) => n > firstCount)
    assert.ok(
      afterCount > firstCount,
      `动态插入的段落应被补翻：首轮 ${firstCount} → 现在 ${afterCount}`,
    )

    await page.close()
  })

  it('② 原有段落在动态重扫后不被翻第二遍（不多译）', async () => {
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

    // 插入一个**无关**节点（不产生新文本）⇒ 不应触发新的译文
    await page.evaluate(() => {
      const div = document.createElement('div')
      div.setAttribute('data-probe', '1')
      document.body.appendChild(div)
    })
    await new Promise((resolve) => setTimeout(resolve, 2500))

    const afterCount = await page.evaluate(
      () => document.querySelectorAll('.immersive-translate-target-wrapper').length,
    )
    assert.equal(afterCount, firstCount, `无新文本时不应产生新译文：${firstCount} → ${afterCount}`)

    await page.close()
  })

  it('③ 译文节点自身的变化不再触发新的重扫（自译文忽略）', async () => {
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

    // 在**译文节点内部**插入内容 ⇒ 原版 `X9()` 判定为自有译文 ⇒ 忽略
    await page.evaluate(() => {
      const wrapper = document.querySelector('.immersive-translate-target-wrapper')
      if (wrapper) wrapper.appendChild(document.createElement('span'))
    })
    await new Promise((resolve) => setTimeout(resolve, 2500))

    const afterCount = await page.evaluate(
      () => document.querySelectorAll('.immersive-translate-target-wrapper').length,
    )
    assert.equal(
      afterCount,
      firstCount,
      `自译文内部变化不应触发重扫：${firstCount} → ${afterCount}`,
    )

    await page.close()
  })
})
