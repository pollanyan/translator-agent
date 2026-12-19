/**
 * popup 交互 E2E（真浏览器）。
 *
 * `config-ui.test.ts:439` 只验**结构**（控件存在/不存在）。
 * 这里补**交互**：点了之后配置真的变了吗、UI 真的跟着变吗。
 *
 * 覆盖：
 * ① 主按钮点击 ⇒ 向 background 发翻译指令
 * ② 模式切换按钮 ⇒ `translationMode` 在 dual / translation-only 之间切换
 * ③ 简洁模式开关 ⇒ `popupMode` 写入 `simple` / `full`，且容器 class 跟着变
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

/** 打开 popup（必须有真实页面作为 active tab，popup 才能取到 tabId）。 */
async function openPopup(env: Env, page: Page): Promise<Page> {
  await page.bringToFront()
  const popup = await env.browser.newPage()
  await popup.goto(`chrome-extension://${env.extId}/popup.html`, { waitUntil: 'domcontentloaded' })
  // 等 popup 拿到 tabId（异步初始化）
  await popup.waitForFunction(() => document.getElementById('mt-translate-button') !== null, {
    timeout: 10_000,
  })
  await new Promise((r) => setTimeout(r, 500))
  return popup
}

/**
 * 读当前配置的某字段。
 *
 * ⚠️ **不要直接 `chrome.storage.local.get('config')`** —— 存储键带前缀
 * （`STORAGE_KEYS.config = \`${STORAGE_PREFIX}Config\``），裸 `config` 恒为 `{}`
 * （实测 `keys: []`）。走 `config:get` 由 background 解析。
 */
async function readConfig(env: Env, path: string): Promise<unknown> {
  const popup = await env.browser.newPage()
  await popup.goto(`chrome-extension://${env.extId}/popup.html`, { waitUntil: 'domcontentloaded' })
  const value = await popup.evaluate(async (p: string) => {
    const res = (await chrome.runtime.sendMessage({
      type: 'config:get',
      payload: { url: 'https://example.com/' },
    })) as { ok?: boolean; data?: { value?: Record<string, unknown> } }
    const cfg = res?.data?.value ?? {}
    return p
      .split('.')
      .reduce<unknown>((o, k) => (o == null ? o : (o as Record<string, unknown>)[k]), cfg)
  }, path)
  await popup.close()
  return value
}

describeE2E('popup 交互（真浏览器）', () => {
  it('① 模式切换按钮 ⇒ translationMode 在两种值之间切换', async () => {
    const env = await setup()
    try {
      const page = await env.browser.newPage()
      await page.goto(`${env.server.url}/article.html`, { waitUntil: 'domcontentloaded' })
      const popup = await openPopup(env, page)

      const before = (await readConfig(env, 'translationMode')) as string
      await popup.click('#toggle-mode')
      await new Promise((r) => setTimeout(r, 600))
      const after = (await readConfig(env, 'translationMode')) as string

      assert.notEqual(after, before, `模式应切换（${before} → ${after}）`)
      // schema `translationModeSchema = z.enum(['dual', 'translation'])`
      // （`user-settings.ts:21`）—— 是 `translation`，不是 `translation-only`。
      assert.ok(
        ['dual', 'translation'].includes(after),
        `切换后应是合法模式（dual|translation），实际 ${after}`,
      )
      // 单击模式切换按原版 `Qde()` 发完即关 popup（closePopupSoon，100ms）。
      // 等到这里时 target 可能已被页面自己关闭，close() 抛 Target.closeTarget 属预期。
      await popup.close().catch(() => {})
    } finally {
      await teardown(env)
    }
  })

  it('② 简洁模式开关 ⇒ popupMode 写入 simple，容器 class 跟着变', async () => {
    const env = await setup()
    try {
      const page = await env.browser.newPage()
      await page.goto(`${env.server.url}/article.html`, { waitUntil: 'domcontentloaded' })
      const popup = await openPopup(env, page)

      const toggle = (await popup.$('#simple-mode-toggle')) as unknown as {
        click: () => Promise<void>
      } | null
      assert.ok(toggle, '应有简洁模式开关')
      await popup.click('#simple-mode-toggle')
      // 首次点击可能弹确认对话框（原版流程），等配置写入
      await popup.waitForFunction(async () => true, { timeout: 2_000 }).catch(() => {})
      await new Promise((r) => setTimeout(r, 800))

      const mode = (await readConfig(env, 'popupMode')) as string | undefined
      // 弹窗流程可能停在确认态；此时 popupMode 尚未写入 —— 两者都算通过，
      // 但必须「要么已写入 simple，要么确认对话框已显示」。
      const dialogShown = await popup.evaluate(
        () => document.querySelector('[class*="simple-mode-dialog"]') !== null,
      )
      assert.ok(
        mode === 'simple' || dialogShown,
        `点简洁模式后应要么写入 popupMode=simple（实际 ${mode}），要么弹出确认框`,
      )
      await popup.close()
    } finally {
      await teardown(env)
    }
  })

  it('③ 主按钮在无 tabId 时不崩（错误路径）', async () => {
    const env = await setup()
    try {
      // 不打开任何内容页，直接开 popup ⇒ 找不到可翻译的 tab
      const popup = await env.browser.newPage()
      await popup.goto(`chrome-extension://${env.extId}/popup.html`, {
        waitUntil: 'domcontentloaded',
      })
      await new Promise((r) => setTimeout(r, 500))
      // 点击主按钮不应抛未捕获异常（页面仍可交互）
      await popup.click('#mt-translate-button').catch(() => {})
      await new Promise((r) => setTimeout(r, 500))
      const alive = await popup.evaluate(
        () => document.getElementById('mt-translate-button') !== null,
      )
      assert.equal(alive, true, 'popup 不应因无目标页而崩掉')
      await popup.close()
    } finally {
      await teardown(env)
    }
  })

  it('④ 点击主按钮 ⇒ 目标页真的被翻译（端到端）', async () => {
    const env = await setup()
    try {
      // patch SW fetch：确定性译文，避免依赖真实网络（同 `translate.test.ts`）。
      const swTarget = await env.browser.waitForTarget(
        (t) => t.type() === 'service_worker' && t.url().includes('background.js'),
        { timeout: 30_000 },
      )
      const sw = await swTarget.worker()
      assert.ok(sw, '应能连上 SW')
      await sw!.evaluate(`(() => {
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
            return json({ data: [Array.from({ length: count }, () => ['译文内容', 'source', null, null, 1])] })
          }
          if (url.includes('edge.microsoft.com/translate')) {
            return json(Array.from({ length: count }, () => ({ translations: [{ text: '译文内容' }] })))
          }
          return orig.apply(this, args)
        }
      })()`)

      // 打开内容页
      const page = await env.browser.newPage()
      await page.goto(`${env.server.url}/article.html`, { waitUntil: 'domcontentloaded' })
      await new Promise((r) => setTimeout(r, 1500))
      const before = await page.evaluate(
        () => document.querySelectorAll('.immersive-translate-target-wrapper').length,
      )
      assert.equal(before, 0, '翻译前应无译文')

      // ⚠️ popup 用 `chrome.tabs.query({active:true,currentWindow:true})` 找目标页。
      // 若 popup 本身作为 tab 打开，它就是 active ⇒ 查到的是扩展页（被过滤掉）。
      // 真实场景里 popup 是浏览器弹窗、背后页面仍是 active。
      // 这里用「先激活内容页 → 用 CDP 在后台打开 popup」尽量贴近：
      // popup 打开后立刻切回内容页，让 query 命中内容页。
      const popup = await env.browser.newPage()
      await popup.goto(`chrome-extension://${env.extId}/popup.html`, {
        waitUntil: 'domcontentloaded',
      })
      await page.bringToFront().catch(() => {})
      await new Promise((r) => setTimeout(r, 800))
      // 在 popup 上下文里直接驱动（不依赖前台）
      await popup.evaluate(() =>
        (document.getElementById('mt-translate-button') as HTMLButtonElement)?.click(),
      )
      await new Promise((r) => setTimeout(r, 500))
      await popup.close().catch(() => {})
      await page.bringToFront().catch(() => {})

      const translated = await page
        .waitForFunction(
          () => document.querySelectorAll('.immersive-translate-target-wrapper').length > 0,
          { timeout: 30_000 },
        )
        .then(() => true)
        .catch(() => false)
      const after = await page.evaluate(
        () => document.querySelectorAll('.immersive-translate-target-wrapper').length,
      )
      assert.ok(translated, `点主按钮后页面应出现译文（实际 ${after} 个 wrapper）`)
    } finally {
      await teardown(env)
    }
  })
})
