/**
 * 扩展上下文失效 E2E（真浏览器）。
 *
 * 用户反馈（2026-12-22）：网页翻译后控制台出现
 * `[content] 消息发送失败 Error: Extension context invalidated.`。
 * 根因是扩展 reload / 更新后，旧页面里的 content script 仍存活但
 * `chrome.runtime` 已失效；旧实现把 `sendMessage` 异常直接 `console.error`。
 *
 * 覆盖：
 * ① 扩展 reload 后旧页面触发划词 ⇒ 弹出「插件上下文失效请刷新页面重试」，
 *    且控制台不再出现 `[content] 消息发送失败` / `Extension context invalidated`。
 * ② 新 background 通过 `ensureContentScript` 注入新 content.js 接管旧页面 ⇒
 *    旧提示被移除，整页翻译正常渲染译文。
 */

import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it } from 'node:test'
import puppeteer, { type Browser, type Page, type Target } from 'puppeteer-core'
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

async function waitForServiceWorker(browser: Browser, exclude?: Target): Promise<Target> {
  const deadline = Date.now() + 30_000
  while (Date.now() < deadline) {
    const target = browser
      .targets()
      .find(
        (t) => t !== exclude && t.type() === 'service_worker' && t.url().includes('background.js'),
      )
    if (target) return target
    await new Promise((r) => setTimeout(r, 100))
  }
  throw new Error('未等到 background service worker')
}

async function setup(): Promise<Env> {
  const server = await startFixtureServer(fixtureDir)
  const browser = (await puppeteer.launch({
    executablePath: EXECUTABLE,
    headless: process.env.HEADED === '1' ? false : true,
    args: ARGS,
  })) as Browser
  const target = await waitForServiceWorker(browser)
  return { browser, server, extId: new URL(target.url()).host }
}

async function teardown(env: Env): Promise<void> {
  await env.browser.close().catch(() => {})
  await env.server.close().catch(() => {})
}

async function setConfig(env: Env, patch: Record<string, unknown>): Promise<void> {
  const page = await env.browser.newPage()
  await page.goto(`chrome-extension://${env.extId}/popup.html`, { waitUntil: 'domcontentloaded' })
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

async function setSelectionRule(env: Env, rule: Record<string, unknown>): Promise<void> {
  const sw = await waitForServiceWorker(env.browser)
  const worker = await sw.worker()
  assert.ok(worker)
  const cur = (await worker.evaluate(`(async () => {
    const r = await chrome.storage.local.get('immersiveTranslateConfig')
    const cfg = r.immersiveTranslateConfig || r.config || {}
    const g = cfg.generalRule || {}
    return {
      base: g.selectionTranslation || {},
      add: g['selectionTranslation.add'] || {},
    }
  })()`)) as { base: Record<string, unknown>; add: Record<string, unknown> }
  await setConfig(env, {
    generalRule: {
      selectionTranslation: { ...cur.base, ...rule },
      'selectionTranslation.add': { ...cur.add, ...rule },
    },
  })
}

const PATCH_FETCH = `(() => {
  const orig = globalThis.fetch
  globalThis.fetch = async function (...args) {
    const input = args[0]
    const url = typeof input === 'string' ? input : (input && input.url) || ''
    const json = (v) => new Response(JSON.stringify(v), {
      status: 200, headers: { 'content-type': 'application/json' },
    })
    let count = 1
    try {
      const body = JSON.parse((args[1] && args[1].body) || 'null')
      if (Array.isArray(body)) count = body.length
      else if (Array.isArray(body[0]) && Array.isArray(body[0][0])) count = body[0][0].length
    } catch {}
    if (url.includes('translate.googleapis.com') || url.includes('translate-pa.googleapis.com')) {
      return json(Array.from({ length: count }, () => ['译文内容']))
    }
    if (url.includes('edge.microsoft.com/translate')) {
      return json(Array.from({ length: count }, () => ({ translations: [{ text: '译文内容' }] })))
    }
    return orig.apply(this, args)
  }
})()`

async function patchFetch(env: Env, target?: Target): Promise<void> {
  const swTarget = target ?? (await waitForServiceWorker(env.browser))
  const worker = await swTarget.worker()
  assert.ok(worker, '应取得 service worker')
  await worker.evaluate(PATCH_FETCH)
}

async function openFixture(env: Env): Promise<Page> {
  const page = await env.browser.newPage()
  await page.goto(`${env.server.url}/article.html`, { waitUntil: 'domcontentloaded' })
  const deadline = Date.now() + 15_000
  while (Date.now() < deadline) {
    if (await page.evaluate(() => document.documentElement.getAttribute('imt-state') !== null))
      break
    await new Promise((r) => setTimeout(r, 100))
  }
  return page
}

async function selectText(page: Page, selector: string): Promise<void> {
  await page.evaluate((sel: string) => {
    const el = document.querySelector(sel)
    if (!el) throw new Error(`找不到 ${sel}`)
    const range = document.createRange()
    range.selectNodeContents(el)
    const selection = window.getSelection()
    if (!selection) throw new Error('无 getSelection')
    selection.removeAllRanges()
    selection.addRange(range)
  }, selector)
}

async function mouseUp(page: Page): Promise<void> {
  await page.evaluate(() => {
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientX: 40, clientY: 60 }))
  })
}

async function sendFromPopup(
  env: Env,
  type: string,
  payload: Record<string, unknown>,
): Promise<unknown> {
  const popup = await env.browser.newPage()
  await popup.goto(`chrome-extension://${env.extId}/popup.html`, { waitUntil: 'domcontentloaded' })
  const result = await popup.evaluate((msg) => chrome.runtime.sendMessage(msg), { type, payload })
  await popup.close()
  return result
}

async function targetPageId(env: Env, target: Target): Promise<number | undefined> {
  const worker = await target.worker()
  if (!worker) return undefined
  return worker.evaluate(async () => {
    const tabs = await chrome.tabs.query({})
    return tabs.find((t) => t.url?.includes('article.html'))?.id
  })
}

describeE2E('扩展上下文失效（真浏览器）', () => {
  it('扩展 reload 后旧页面划词提示刷新，且新 content 接管后翻译正常', async () => {
    const env = await setup()
    try {
      await patchFetch(env)
      await setConfig(env, {
        translationService: 'google',
        selectionTranslationService: 'google',
      })
      await setSelectionRule(env, {
        enable: true,
        triggerMode: 'direct',
        service: 'google',
      })
      const page = await openFixture(env)

      const consoleErrors: string[] = []
      page.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(msg.text())
      })
      page.on('pageerror', (error) => consoleErrors.push(String(error)))

      // 模拟扩展 reload / 更新：旧页面里的 content script 上下文立即失效。
      const oldTarget = await waitForServiceWorker(env.browser)
      const oldWorker = await oldTarget.worker()
      assert.ok(oldWorker)
      // 不能 await reload 本身：worker 会在回复 evaluate 前被销毁 ⇒ 180s 超时。
      await oldWorker.evaluate(() => {
        setTimeout(() => chrome.runtime.reload(), 0)
        return true
      })
      const newTarget = await waitForServiceWorker(env.browser, oldTarget)
      assert.ok(newTarget, '扩展 reload 后应出现新的 service worker')
      await patchFetch(env, newTarget)

      // 旧页面触发划词：sendMessage 会抛 Extension context invalidated。
      await selectText(page, '#p1')
      await mouseUp(page)

      const noticeReady = await page
        .waitForFunction(
          () => {
            const root = document.getElementById('immersive-translate-modal-root')?.shadowRoot
            const text = root?.textContent ?? ''
            return text.includes('插件上下文失效请刷新页面重试') && text.includes('刷新页面')
          },
          { timeout: 10_000 },
        )
        .then(() => true)
        .catch(() => false)
      assert.equal(noticeReady, true, '上下文失效后应弹出「刷新页面」提示')

      // 给旧 content 的异步链一点时间，确认没有把失效异常打成 console.error。
      await new Promise((r) => setTimeout(r, 500))
      assert.equal(
        consoleErrors.some(
          (text) =>
            text.includes('[content] 消息发送失败') ||
            text.includes('Extension context invalidated'),
        ),
        false,
        `不应再出现上下文失效错误日志：${JSON.stringify(consoleErrors)}`,
      )

      // 新 background 通过 ensureContentScript 注入新 content.js 接管旧页面。
      const tabId = await targetPageId(env, newTarget)
      assert.ok(tabId !== undefined, '应找到 fixture 标签页')
      const response = (await sendFromPopup(env, 'translate:page', {
        tabId,
        to: 'zh-CN',
        from: 'en',
      })) as { ok?: boolean; error?: { message: string } }
      assert.equal(response?.ok, true, `新 content 接管后应能触发翻译：${JSON.stringify(response)}`)

      const translated = await page
        .waitForFunction(
          () => {
            const root = document.getElementById('immersive-translate-modal-root')
            const inners = document.querySelectorAll('.immersive-translate-target-inner')
            return !root && inners.length > 0
          },
          { timeout: 15_000 },
        )
        .then(() => true)
        .catch(() => false)
      assert.equal(translated, true, '新 content 接管后应移除旧提示并渲染译文')
    } finally {
      await teardown(env)
    }
  })
})
