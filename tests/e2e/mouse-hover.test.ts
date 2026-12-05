/**
 * 鼠标悬停翻译 E2E（真浏览器）。
 *
 * 此前**零 e2e**：`mouseHoverHoldKey` / `triggerAt()` 的运行时行为
 * （按住修饰键 → 悬停到段落 → 翻译该段）从未在真实浏览器验证。
 *
 * 覆盖：
 * ① `mouseHoverHoldKey=Off`（出厂默认）⇒ 悬停不翻译（反向对照）
 * ② 设为 `Alt` + 按住 Alt + 悬停到段落 ⇒ 该段出现译文
 *
 * ⚠️ 依赖 `locateParagraph()` → `document.caretPositionFromPoint()`，
 * jsdom 未实现 ⇒ 只能真浏览器。
 */

import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it } from 'node:test'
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

const describeE2E = process.env.MT_E2E === '1' ? describe : describe.skip

interface Env {
  browser: Browser
  server: Awaited<ReturnType<typeof startFixtureServer>>
  extId: string
}

async function setup(): Promise<Env> {
  const server = await startFixtureServer(fixtureDir)
  const browser = (await puppeteer.launch({
    executablePath: EXECUTABLE,
    headless: process.env.HEADED === '1' ? false : true,
    args: ARGS,
  })) as Browser
  const target = await browser.waitForTarget(
    (t) => t.type() === 'service_worker' && t.url().includes('background.js'),
    { timeout: 30_000 },
  )
  return { browser, server, extId: new URL(target.url()).host }
}

async function teardown(env: Env): Promise<void> {
  await env.browser.close().catch(() => {})
  await env.server.close().catch(() => {})
}

/**
 * 写 `generalRule` 的悬停字段。
 *
 * ⚠️ `config:set` 是浅合并 ⇒ `generalRule` 里只传部分字段会把其余重置。
 * 先读现有值再合并（F-229 的教训）。
 */
async function setHoverRule(env: Env, rule: Record<string, unknown>): Promise<void> {
  const target = await env.browser.waitForTarget(
    (t) => t.type() === 'service_worker' && t.url().includes('background.js'),
    { timeout: 30_000 },
  )
  const worker = await target.worker()
  assert.ok(worker)
  const cur = (await worker.evaluate(`(async () => {
    const r = await chrome.storage.local.get('config')
    return (r.config && r.config.generalRule) || {}
  })()`)) as Record<string, unknown>

  const page = await env.browser.newPage()
  await page.goto(`chrome-extension://${env.extId}/popup.html`, { waitUntil: 'domcontentloaded' })
  const ok = await page.evaluate(
    async (p: Record<string, unknown>) =>
      (
        (await chrome.runtime.sendMessage({ type: 'config:set', payload: { patch: p } })) as {
          ok?: boolean
        }
      )?.ok === true,
    { generalRule: { ...cur, ...rule } },
  )
  await page.close()
  assert.equal(ok, true, '配置应写入成功')
}

async function openFixture(env: Env): Promise<Page> {
  const page = await env.browser.newPage()
  await page.setViewport({ width: 1200, height: 900 })
  await page.goto(`${env.server.url}/article.html`, { waitUntil: 'domcontentloaded' })
  const deadline = Date.now() + 15_000
  while (Date.now() < deadline) {
    if (await page.evaluate(() => document.documentElement.getAttribute('imt-state') !== null))
      break
    await new Promise((r) => setTimeout(r, 100))
  }
  return page
}

/**
 * 触发一次整页翻译。
 *
 * ⚠️ 关键：`mountInteractiveTranslation()`（挂载悬停/划词监听）**只在翻译会话
 * 启动时**调用（`src/content/index.ts:3487` 的 `if (settings)` 分支内）。
 * 只写配置不触发翻译 ⇒ 监听从未挂载 ⇒ 悬停必然无效（实测 0 → 0）。
 */
async function triggerTranslate(env: Env, page: Page): Promise<void> {
  const target = await env.browser.waitForTarget(
    (t) => t.type() === 'service_worker' && t.url().includes('background.js'),
    { timeout: 30_000 },
  )
  const worker = await target.worker()
  assert.ok(worker)
  const tabId = (await worker.evaluate(`(async () => {
    const tabs = await chrome.tabs.query({})
    return tabs.find((t) => (t.url || '').includes('article.html'))?.id
  })()`)) as number
  assert.ok(typeof tabId === 'number', '应取到 tabId')

  const popup = await env.browser.newPage()
  await popup.goto(`chrome-extension://${env.extId}/popup.html`, { waitUntil: 'domcontentloaded' })
  const res = (await popup.evaluate(
    async (id: number) =>
      chrome.runtime.sendMessage({
        type: 'translate:page',
        payload: { to: 'zh-CN', from: 'en', tabId: id },
      }),
    tabId,
  )) as { ok?: boolean }
  await popup.close()
  // 按 skill 铁律：必须检查返回值，否则可能「什么都没发生」也当成功。
  assert.equal(res?.ok, true, `translate:page 应成功：${JSON.stringify(res)}`)
  // 等首批译文出现（证明会话真的跑起来了）
  await page
    .waitForFunction(
      () => document.querySelectorAll('.immersive-translate-target-wrapper').length > 0,
      { timeout: 30_000 },
    )
    .catch(() => {})
}

/** 统计页面上的译文 wrapper（悬停翻译会新增）。 */
async function wrapperCount(page: Page): Promise<number> {
  return page.evaluate(
    () => document.querySelectorAll('.immersive-translate-target-wrapper').length,
  )
}

/** 把鼠标移到某段的中心点（真实 `mousemove`）。 */
async function hoverParagraph(page: Page, selector: string): Promise<void> {
  const box = await page.evaluate((sel: string) => {
    const el = document.querySelector(sel)
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
  }, selector)
  assert.ok(box, `应找到 ${selector}`)
  await page.mouse.move(box!.x - 30, box!.y - 30)
  await page.mouse.move(box!.x, box!.y)
}

describeE2E('鼠标悬停翻译（真浏览器）', () => {
  it('① mouseHoverHoldKey=Off（出厂）⇒ 悬停不产生译文', async () => {
    const env = await setup()
    try {
      await setHoverRule(env, { mouseHoverHoldKey: 'Off' })
      const page = await openFixture(env)
      await triggerTranslate(env, page) // 挂载监听
      const before = await wrapperCount(page)
      await hoverParagraph(page, '#p1')
      await new Promise((r) => setTimeout(r, 1500))
      assert.equal(await wrapperCount(page), before, 'Off 时不应新增译文')
    } finally {
      await teardown(env)
    }
  })

  it('② holdKey=Alt + 按住 Alt 悬停 ⇒ 该段被翻译', async () => {
    const env = await setup()
    try {
      await setHoverRule(env, { mouseHoverHoldKey: 'Alt' })
      const page = await openFixture(env)
      await triggerTranslate(env, page) // 挂载监听
      const before = await wrapperCount(page)

      await page.keyboard.down('Alt')
      try {
        await hoverParagraph(page, '#p1')
        // 悬停有节流（Alt 模式 700ms）+ 请求往返
        const grew = await page
          .waitForFunction(
            (prev: number) =>
              document.querySelectorAll('.immersive-translate-target-wrapper').length > prev,
            { timeout: 20_000 },
            before,
          )
          .then(() => true)
          .catch(() => false)
        assert.ok(grew, `按住 Alt 悬停后应有新译文（${before} → ${await wrapperCount(page)}）`)
      } finally {
        await page.keyboard.up('Alt')
      }
    } finally {
      await teardown(env)
    }
  })
})
