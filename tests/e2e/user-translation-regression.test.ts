/**
 * 用户场景回归（v0.0.14）：**点击 popup 主按钮** → 页面真实渲染出译文。
 *
 * 与 translate.test.ts 的区别：那条走 `chrome.runtime.sendMessage` 直发
 * translate:page（只验证「消息被接受」，绕过 popup 的 resolveTab 与按钮接线）。
 * 本测试从用户实际操作路径进入：打开网页 → 打开 popup → 点「翻译此页」，
 * 覆盖 popup 的 `resolveTab()` 过滤扩展页、按钮接线、background 解析 tabId、
 * content 注入/扫描/请求/渲染整条链路 —— 正是 v0.0.13 回归漏测的环节。
 *
 * **不打真网络**：patch background SW 的 fetch，翻译端点返回固定假译文。
 */

import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { after, before, describe, it } from 'node:test'
import puppeteer, { type Browser, type Page } from 'puppeteer-core'
import { startFixtureServer } from './fixture-server.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const distDir = join(root, 'dist')
const fixtureDir = join(root, 'tests', 'comparison', 'fixtures')

const BROWSER_CANDIDATES = [
  '/usr/bin/microsoft-edge',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
]
const EXECUTABLE =
  process.env.BROWSER_PATH ??
  BROWSER_CANDIDATES.find((path) => existsSync(path)) ??
  BROWSER_CANDIDATES[0]

const describeE2E = process.env.MT_E2E === '1' ? describe : describe.skip
const beforeE2E = process.env.MT_E2E === '1' ? before : () => {}
const afterE2E = process.env.MT_E2E === '1' ? after : () => {}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** patch SW 的 fetch：Bing / Google 翻译端点返回固定假译文（条数对齐请求）。 */
const PATCH_FETCH = `(() => {
  const orig = globalThis.fetch;
  globalThis.fetch = async function (...args) {
    const input = args[0];
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    const json = (v) => new Response(JSON.stringify(v), {
      status: 200, headers: { 'content-type': 'application/json' },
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

let browser: Browser | undefined
let server: Awaited<ReturnType<typeof startFixtureServer>> | undefined
let extId = ''

beforeE2E(async () => {
  server = await startFixtureServer(fixtureDir)
  browser = await puppeteer.launch({
    executablePath: EXECUTABLE,
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      `--disable-extensions-except=${distDir}`,
      `--load-extension=${distDir}`,
    ],
  })
  const swTarget = await browser.waitForTarget(
    (t) => t.type() === 'service_worker' && t.url().includes('background.js'),
    { timeout: 30_000 },
  )
  extId = new URL(swTarget.url()).host
  const worker = await swTarget.worker()
  assert.ok(worker, '应能连上 background service worker')
  await worker!.evaluate(PATCH_FETCH)
})

afterE2E(async () => {
  await browser?.close()
  await server?.close()
})

/** 等内容脚本就绪（imt-state 属性由内容脚本初始化时写入）。 */
async function waitForContentScript(page: Page, timeoutMs = 15_000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const ready = await page.evaluate(
      () => document.documentElement.getAttribute('imt-state') !== null,
    )
    if (ready) return
    await sleep(100)
  }
  throw new Error('内容脚本未就绪（imt-state 未写入）')
}

describeE2E('用户场景：点 popup「翻译此页」按钮后出现译文', () => {
  it('popup 按钮 → background → content → 译文 wrapper 落地', async () => {
    assert.ok(browser && server)
    // 1. 先开 popup 标签（作为扩展页），再开网页标签 —— 网页成为 active tab。
    //    真实 Chrome 里 popup 是独立弹窗、网页始终是活动标签；用标签模拟时
    //    必须保证 popup 的 init 在「网页为活动标签」时执行，否则 resolveTab
    //    会拿到 popup 自身（扩展页被过滤 ⇒ currentTabId=null ⇒ no_tab）。
    const popup = await browser.newPage()
    await popup.goto(`chrome-extension://${extId}/popup.html`, { waitUntil: 'domcontentloaded' })

    const page = await browser.newPage()
    await page.setViewport({ width: 900, height: 700 })
    await page.goto(`${server.url}/article.html`, { waitUntil: 'domcontentloaded' })
    await waitForContentScript(page)
    await page.bringToFront()
    await sleep(300)

    // 2. reload popup：此时 active tab 是网页，init 的 resolveTab 拿到网页 tabId。
    await popup.reload({ waitUntil: 'domcontentloaded' })
    // 等 popup 的 init 完成（服务列表/配置/目标语言回填，按钮解除 disabled）
    await popup.waitForFunction(
      () => {
        const btn = document.getElementById('mt-translate-button') as HTMLButtonElement | null
        const svc = document.getElementById('service') as HTMLSelectElement | null
        return !!btn && !btn.disabled && !!svc && svc.options.length > 0
      },
      { timeout: 15_000 },
    )
    await page.bringToFront()
    await sleep(400)

    // 4. 模仿用户点击主按钮（不是直接发消息）。用 evaluate 派发 click 而非
    //    puppeteer 的可见性点击 —— 此时 popup 是后台标签，元素不满足「可见」
    //    条件会让 puppeteer 一直等待直到协议超时；直接 click() 仍走真实处理器。
    const before = await page.evaluate(
      (__sel) => ((els) => els.length)(Array.from(document.querySelectorAll(__sel))),
      '.immersive-translate-target-wrapper',
    )
    assert.equal(before, 0, '翻译前页面不应有译文 wrapper')
    await popup.evaluate(() =>
      (document.getElementById('mt-translate-button') as HTMLButtonElement).click(),
    )

    // 5. 等译文渲染（观察器 + 分批 + 请求）
    let after = 0
    const deadline = Date.now() + 12_000
    while (Date.now() < deadline) {
      after = await page.evaluate(
        (__sel) => ((els) => els.length)(Array.from(document.querySelectorAll(__sel))),
        '.immersive-translate-target-wrapper',
      )
      if (after > 0) break
      await sleep(300)
    }
    const status = await page.evaluate(() => document.documentElement.getAttribute('imt-state'))

    assert.ok(after > 0, `点击翻译后应渲染出译文 wrapper（imt-state=${status}）`)
    // 原版 `Bd()`：点主按钮发完消息后 `closePopupSoon()` 会关闭 popup。
    // 这条 e2e 用普通标签页模拟 popup，标签可能已被页面自己关掉，
    // 不能再无条件 `popup.close()`（否则 ProtocolError: No target with given id）。
    if (!popup.isClosed()) await popup.close()
    await page.close()
  })
})
