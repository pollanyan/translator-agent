/**
 * toast 子系统 E2E（真浏览器）—— 翻译失败时必须可见。
 *
 * 验证用户可感知的行为：**翻译失败时页面不再毫无动静**。
 *
 * 失败制造方式：patch **service worker** 的 `fetch`，让翻译端点返回 500。
 * （页面级 `setRequestInterception` 拦不到 —— 请求由 SW 发出，实测无效。
 *  同一手法见 `translate.test.ts` 的 `PATCH_FETCH`。）
 *
 * 断言两条通道（都照原版）：
 * 1. 内联错误元素 —— 失败段落位置出现「重试 / 错误原因」（原版 `Uye()`）
 * 2. 错误弹窗 —— 连续失败达 `toastErrorMinTimes`（出厂 20）弹一次
 *    （原版 `Jnt()` + `sb()` 频控 + `hEe()` Shadow DOM 弹窗）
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
const CANDIDATES =
  BROWSER === 'chrome'
    ? ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
    : ['/usr/bin/microsoft-edge', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge']
const EXECUTABLE =
  process.env.BROWSER_PATH ??
  (BROWSER === 'chrome' ? process.env.CHROME_PATH : process.env.EDGE_PATH) ??
  CANDIDATES.find((p) => existsSync(p)) ??
  CANDIDATES[0]

const ARGS = [
  '--disable-dev-shm-usage',
  `--disable-extensions-except=${distDir}`,
  `--load-extension=${distDir}`,
  ...(process.env.NO_SANDBOX === '1' ? ['--no-sandbox'] : []),
]

/** 把 SW 的 fetch 改成「翻译端点一律 500」。 */
const PATCH_FETCH_FAIL = `(() => {
  const orig = globalThis.fetch
  globalThis.fetch = async function (...args) {
    const input = args[0]
    const url = typeof input === 'string' ? input : (input && input.url) || ''
    if (
      url.includes('translate.googleapis.com') ||
      url.includes('translate-pa.googleapis.com') ||
      url.includes('edge.microsoft.com/translate') ||
      url.includes('/v1/chat/completions')
    ) {
      return new Response('{"error":"boom"}', {
        status: 500,
        headers: { 'content-type': 'application/json' },
      })
    }
    return orig.apply(this, args)
  }
})()`

const describeE2E = process.env.MT_E2E === '1' ? describe : describe.skip

let browser: Browser | undefined
let server: Awaited<ReturnType<typeof startFixtureServer>> | undefined

/** 等内容脚本就绪（`imt-state` 由内容脚本初始化时写入）。 */
async function waitForContentScript(page: Page, timeoutMs = 15_000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const ready = await page.evaluate(
      () => document.documentElement.getAttribute('imt-state') !== null,
    )
    if (ready) return
    await new Promise((r) => setTimeout(r, 100))
  }
  throw new Error('内容脚本未就绪（imt-state 未写入）')
}

/** 在 SW 里 patch fetch，让翻译失败。 */
async function patchFetchFail(browser: Browser): Promise<void> {
  const target = await browser.waitForTarget(
    (t) => t.type() === 'service_worker' && t.url().includes('background.js'),
    { timeout: 30_000 },
  )
  const worker = await target.worker()
  assert.ok(worker, '应能连上 background service worker')
  await worker.evaluate(PATCH_FETCH_FAIL)
}

/** 取 fixture 页的 tabId（SW 上下文里查）。 */
async function targetPageId(browser: Browser, part: string): Promise<number | undefined> {
  const sw = browser
    .targets()
    .find((t) => t.type() === 'service_worker' && t.url().includes('background.js'))
  const worker = await sw?.worker()
  if (!worker) return undefined
  return worker.evaluate(async (p: string) => {
    const tabs = await chrome.tabs.query({})
    return tabs.find((t) => t.url?.includes(p))?.id
  }, part)
}

/**
 * 通过 popup 页发消息（等价用户点「翻译」）。
 *
 * ⚠️ **必须显式带 `tabId`**：不带时 background 会从 `sender` 推断，
 * 而 sender 是 popup ⇒ 消息发到 popup 而不是目标页 ⇒ 页面毫无动静
 * （实测症状：`imt-state` 有值但 `loading: 0`、`wrappers: 0`）。
 */
async function sendFromPopup(
  browser: Browser,
  type: string,
  payload: Record<string, unknown>,
  tabId?: number,
): Promise<unknown> {
  const sw = browser
    .targets()
    .find((t) => t.type() === 'service_worker' && t.url().includes('background.js'))
  assert.ok(sw, '应有 background service worker')
  const extId = new URL(sw.url()).host
  const popup = await browser.newPage()
  await popup.goto(`chrome-extension://${extId}/popup.html`, { waitUntil: 'domcontentloaded' })
  const result = await popup.evaluate(
    async (t: string, p: Record<string, unknown>) =>
      chrome.runtime.sendMessage({ type: t, payload: p }),
    type,
    tabId === undefined ? payload : { ...payload, tabId },
  )
  await popup.close()
  return result
}

describeE2E('toast：翻译失败时必须可见（真浏览器）', () => {
  before(async () => {
    server = await startFixtureServer(fixtureDir)
    browser = (await puppeteer.launch({
      executablePath: EXECUTABLE,
      headless: process.env.HEADED === '1' ? false : true,
      args: ARGS,
    })) as Browser
  })

  after(async () => {
    await browser?.close()
    await server?.close()
  })

  it('翻译失败 ⇒ 段落位置出现内联错误元素（原版 Uye()）', async () => {
    assert.ok(browser && server)
    await patchFetchFail(browser)

    const page = await browser.newPage()
    await page.goto(`${server.url}/article.html`, { waitUntil: 'domcontentloaded' })
    await waitForContentScript(page)

    const tabId = await targetPageId(browser, 'article.html')
    const res = (await sendFromPopup(
      browser,
      'translate:page',
      { to: 'zh-CN', from: 'en' },
      tabId,
    )) as {
      ok?: boolean
      error?: { message: string }
    }
    assert.ok(res?.ok, `触发翻译应成功：${JSON.stringify(res)}`)

    // 失败 + 渲染需要几秒
    const found = await page
      .waitForSelector('.imt-error', { timeout: 30_000 })
      .then(() => true)
      .catch(() => false)

    // 诊断信息：失败时打印页面状态，便于定位
    if (!found) {
      const diag = await page.evaluate(() => ({
        state: document.documentElement.getAttribute('imt-state'),
        wrappers: document.querySelectorAll('.immersive-translate-target-wrapper').length,
        loading: document.querySelectorAll('[data-imt-loading]').length,
        bodyLen: document.body.innerText.length,
        wrapperText: [...document.querySelectorAll('.immersive-translate-target-wrapper')]
          .slice(0, 3)
          .map((w) => (w.textContent ?? '').trim().slice(0, 60)),
      }))
      assert.fail(`翻译失败后应出现 .imt-error（实际页面状态：${JSON.stringify(diag)}）`)
    }

    const text = await page.evaluate(
      () => document.querySelector('.imt-error')?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
    )
    assert.match(text, /重试/, '内联错误元素应含「重试」')
    assert.match(text, /错误原因/, '内联错误元素应含「错误原因」')

    await page.close()
  })

  it('连续失败达 toastErrorMinTimes ⇒ 弹出错误弹窗（原版 Jnt()+sb()+hEe()）', async () => {
    assert.ok(browser && server)
    await patchFetchFail(browser)

    // 把阈值降到 1：首次失败就弹窗（出厂 20 需要 20 次失败，e2e 里不现实）。
    // ⚠️ `setSettings` 是**浅合并** ⇒ 必须带完整 generalRule，
    // 否则其余字段会被 schema 默认值覆盖（这里只改阈值，其余取默认即可）。
    // ⚠️ 不能从 SW 内部 `chrome.runtime.sendMessage`（接收端不存在，实测报
    // "Receiving end does not exist"）⇒ 开一个扩展页来发。
    const sw = browser
      .targets()
      .find((t) => t.type() === 'service_worker' && t.url().includes('background.js'))
    assert.ok(sw, '应有 SW')
    const extId = new URL(sw!.url()).host
    const cfgPage = await browser.newPage()
    await cfgPage.goto(`chrome-extension://${extId}/popup.html`, { waitUntil: 'domcontentloaded' })
    const patched = await cfgPage.evaluate(async () => {
      const cur = (await chrome.storage.local.get('config')) as {
        config?: { generalRule?: Record<string, unknown> }
      }
      const rule = cur.config?.generalRule ?? {}
      const res = (await chrome.runtime.sendMessage({
        type: 'config:set',
        payload: { patch: { generalRule: { ...rule, toastErrorMinTimes: 1 } } },
      })) as { ok?: boolean }
      return res?.ok === true
    })
    await cfgPage.close()
    assert.equal(patched, true, '阈值补丁应写入成功')

    const page = await browser.newPage()
    await page.goto(`${server.url}/article.html`, { waitUntil: 'domcontentloaded' })
    await waitForContentScript(page)

    const tabId = await targetPageId(browser, 'article.html')
    await sendFromPopup(browser, 'translate:page', { to: 'zh-CN', from: 'en' }, tabId)

    // 弹窗是 Shadow DOM：root 在页面里，内容在 shadowRoot 内
    const found = await page
      .waitForFunction(() => document.getElementById('imt-modal-root') !== null, {
        timeout: 30_000,
      })
      .then(() => true)
      .catch(() => false)
    assert.ok(found, '连续失败达阈值后应出现错误弹窗（#imt-modal-root）')

    const modal = await page.evaluate(() => {
      const root = document.getElementById('imt-modal-root')
      const sr = root?.shadowRoot
      return {
        hasShadow: !!sr,
        title: sr?.querySelector('.imt-modal-title')?.textContent?.trim() ?? '',
        action: sr?.querySelector('.imt-modal-action')?.textContent?.trim() ?? '',
        hasClose: !!sr?.querySelector('.imt-modal-close'),
      }
    })
    assert.equal(modal.hasShadow, true, '弹窗必须用 Shadow DOM（原版 hEe()）')
    assert.match(modal.title, /翻译服务或网络出现问题/, '标题应为原版 networkError 文案')
    assert.match(modal.action, /重试/, '应有「重试全部错误段落」按钮')
    assert.equal(modal.hasClose, true, '应有 × 关闭按钮')

    await page.close()
  })

  it('点「重试」⇒ 恢复网络后能重译，且错误提示消失', async () => {
    assert.ok(browser && server)
    await patchFetchFail(browser)

    const page = await browser.newPage()
    await page.goto(`${server.url}/article.html`, { waitUntil: 'domcontentloaded' })
    await waitForContentScript(page)

    const tabId = await targetPageId(browser, 'article.html')
    await sendFromPopup(browser, 'translate:page', { to: 'zh-CN', from: 'en' }, tabId)

    // 1) 先出现错误元素
    const failed = await page
      .waitForSelector('.imt-error', { timeout: 30_000 })
      .then(() => true)
      .catch(() => false)
    assert.ok(failed, '应先出现内联错误元素')

    // 2) 恢复网络：把 SW 的 fetch 还原成正常实现（重新 patch 一个透传版本）
    const sw = browser
      .targets()
      .find((t) => t.type() === 'service_worker' && t.url().includes('background.js'))
    const worker = await sw?.worker()
    assert.ok(worker, '应能连上 SW')
    await worker!.evaluate(() => {
      // 之前 patch 时把原始 fetch 存起来，这里还原
      const w = globalThis as unknown as { __imtOrigFetch?: typeof fetch }
      if (w.__imtOrigFetch) globalThis.fetch = w.__imtOrigFetch
    })

    // 3) 点「重试」
    await page.evaluate(() => {
      ;(document.querySelector('.imt-error-retry') as HTMLElement | null)?.click()
    })

    // 4) 重试后：错误元素应消失（成功）或至少先被清掉
    const cleared = await page
      .waitForFunction(() => document.querySelectorAll('.imt-error').length === 0, {
        timeout: 15_000,
      })
      .then(() => true)
      .catch(() => false)
    assert.ok(cleared, '点重试后旧的错误元素应先被清除')

    // 5) **加严**：恢复网络后应真的译出内容（不能只「清掉了错误」就算完）
    const translated = await page
      .waitForFunction(
        () => document.querySelectorAll('.immersive-translate-target-wrapper').length > 0,
        { timeout: 30_000 },
      )
      .then(() => true)
      .catch(() => false)
    assert.ok(translated, '点重试且网络恢复后，应真的渲染出译文')

    await page.close()
  })
})
