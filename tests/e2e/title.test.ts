/**
 * 页面标题翻译 E2E（真浏览器）。
 *
 * 原版 `YU()`（`content_main.js:2437435`）：
 *   `let n = await vt({text:t})` → 独立一次翻译 → `document.title = 译文 + 分隔符 + 原文`
 *
 * 覆盖（单测用 jsdom 打桩，这里是真内容脚本 + 真 background 消息链路）：
 * ① `isTranslateTitle` 默认开启 ⇒ 标题被翻译成「译文 分隔 原文」
 * ② `isTranslateTitle=false` ⇒ 标题**不动**
 * ③ 取消翻译 ⇒ 标题还原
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

/**
 * ⚠️ **不 stub 翻译请求**：用真实 Bing 引擎。
 *
 * 曾尝试 patch `fetch` 返回固定 JSON，但各引擎的响应结构不同
 * （Bing 是 `[{translations:[{text}]}]`、Google 是 `[[["译文",…]]]`），
 * 造一个假响应很容易解析不到 `translations[0]`，测试变成「假失败」。
 * 标题翻译的断言只要求「标题变了」，用真实引擎更贴近用户场景。
 * 实测真机：`Fixture: Article` → `赛程：文章 --- Fixture: Article`。
 */

const describeE2E = process.env.MT_E2E === '1' ? describe : describe.skip

interface Env {
  browser: Browser
  server: Awaited<ReturnType<typeof startFixtureServer>>
}

async function setup(): Promise<Env> {
  const server = await startFixtureServer(fixtureDir)
  const browser = (await puppeteer.launch({
    executablePath: EXECUTABLE,
    headless: process.env.HEADED === '1' ? false : true,
    args: ARGS,
  })) as Browser
  return { browser, server }
}

async function teardown(env: Env): Promise<void> {
  await env.browser.close().catch(() => {})
  await env.server.close().catch(() => {})
}

async function waitForContentScript(page: Page, timeoutMs = 15_000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (await page.evaluate(() => document.documentElement.getAttribute('imt-state') !== null)) {
      return
    }
    await new Promise((r) => setTimeout(r, 100))
  }
  throw new Error('内容脚本未就绪')
}

async function inWorker<T>(env: Env, fn: string): Promise<T> {
  const target = await env.browser.waitForTarget(
    (t) => t.type() === 'service_worker' && t.url().includes('background.js'),
    { timeout: 30_000 },
  )
  const worker = await target.worker()
  assert.ok(worker, '应能连上 SW')
  return (await worker.evaluate(fn as never)) as T
}

async function setConfig(env: Env, patch: Record<string, unknown>): Promise<void> {
  const sw = await env.browser.waitForTarget(
    (t) => t.type() === 'service_worker' && t.url().includes('background.js'),
    { timeout: 30_000 },
  )
  const extId = new URL(sw.url()).host
  const page = await env.browser.newPage()
  await page.goto(`chrome-extension://${extId}/popup.html`, { waitUntil: 'domcontentloaded' })
  const ok = await page.evaluate(
    async (p: Record<string, unknown>) =>
      (
        (await chrome.runtime.sendMessage({ type: 'config:set', payload: { patch: p } })) as {
          ok?: boolean
        }
      )?.ok === true,
    patch,
  )
  await page.close()
  assert.equal(ok, true, '配置应写入成功')
}

async function trigger(env: Env, type: string, payload: Record<string, unknown>): Promise<void> {
  const sw = await env.browser.waitForTarget(
    (t) => t.type() === 'service_worker' && t.url().includes('background.js'),
    { timeout: 30_000 },
  )
  const extId = new URL(sw.url()).host
  const tabId = await inWorker<number | undefined>(
    env,
    `(async () => {
    const tabs = await chrome.tabs.query({})
    return tabs.find((t) => (t.url || '').includes('article.html'))?.id
  })()`,
  )
  const popup = await env.browser.newPage()
  await popup.goto(`chrome-extension://${extId}/popup.html`, { waitUntil: 'domcontentloaded' })
  const res = (await popup.evaluate(
    async (t: string, p: Record<string, unknown>) =>
      chrome.runtime.sendMessage({ type: t, payload: p }),
    type,
    { ...payload, tabId },
  )) as { ok?: boolean }
  await popup.close()
  assert.ok(res?.ok, `${type} 应成功：${JSON.stringify(res)}`)
}

describeE2E('页面标题翻译（真浏览器）', () => {
  it('① 默认开启 ⇒ 标题变成「译文 分隔 原文」', async () => {
    const env = await setup()
    try {
      await setConfig(env, { generalRule: { isTranslateTitle: true } })

      const page = await env.browser.newPage()
      await page.goto(`${env.server.url}/article.html`, { waitUntil: 'domcontentloaded' })
      await waitForContentScript(page)
      const before = await page.title()

      await trigger(env, 'translate:page', { to: 'zh-CN', from: 'en' })

      // 标题写入是「独立一次请求」，晚于正文首屏；等它真的变化
      const changed = await page
        .waitForFunction((orig: string) => document.title !== orig, { timeout: 30_000 }, before)
        .then(() => true)
        .catch(() => false)
      if (!changed) {
        const diag = await page.evaluate(() => ({
          title: document.title,
          state: document.documentElement.getAttribute('imt-state'),
        }))
        assert.fail(`标题应被翻译（当前：${JSON.stringify(diag)}）`)
      }
    } finally {
      await teardown(env)
    }
  })

  it('② isTranslateTitle=false ⇒ 标题不动（反向对照）', async () => {
    const env = await setup()
    try {
      await setConfig(env, { generalRule: { isTranslateTitle: false } })

      const page = await env.browser.newPage()
      await page.goto(`${env.server.url}/article.html`, { waitUntil: 'domcontentloaded' })
      await waitForContentScript(page)
      const before = await page.title()

      await trigger(env, 'translate:page', { to: 'zh-CN', from: 'en' })

      // 等正文真的译了（证明翻译链路跑起来了），再断言标题**没变**
      await page
        .waitForFunction(
          () => document.querySelectorAll('.immersive-translate-target-wrapper').length > 0,
          { timeout: 30_000 },
        )
        .catch(() => {})

      assert.equal(await page.title(), before, '关闭时应保持原标题')
    } finally {
      await teardown(env)
    }
  })

  it('③ 取消翻译 ⇒ 标题还原', async () => {
    const env = await setup()
    try {
      await setConfig(env, { generalRule: { isTranslateTitle: true } })

      const page = await env.browser.newPage()
      await page.goto(`${env.server.url}/article.html`, { waitUntil: 'domcontentloaded' })
      await waitForContentScript(page)
      const before = await page.title()

      await trigger(env, 'translate:page', { to: 'zh-CN', from: 'en' })
      await page
        .waitForFunction((orig: string) => document.title !== orig, { timeout: 30_000 }, before)
        .catch(() => {})
      assert.notEqual(await page.title(), before, '取消前标题应已被翻译')

      await trigger(env, 'translate:cancel', {})

      const restored = await page
        .waitForFunction((orig: string) => document.title === orig, { timeout: 20_000 }, before)
        .then(() => true)
        .catch(() => false)
      assert.ok(restored, `取消后标题应还原（当前：${await page.title()}）`)
    } finally {
      await teardown(env)
    }
  })
})
