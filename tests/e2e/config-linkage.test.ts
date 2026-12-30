/**
 * 配置联动 E2E（真浏览器）：
 * ① 悬停翻译服务在「翻译服务 › 鼠标悬停」与「鼠标悬停 › 当前翻译服务」双向联动，
 *    切换设置页无需 F5 即显示最新值；
 * ② Option 与 Popup 相同配置项共享同一存储并即时刷新（无需 F5/重载页面）：
 *    - Popup 改默认服务 ⇒ Option 场景卡/列表即时更新；
 *    - Option 改默认服务 / 翻译范围 ⇒ Popup 即时更新；
 *    - Popup 改「强制翻译所有内容」⇒ Option 切到基本设置页显示最新范围。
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
  CANDIDATES.find((path) => existsSync(path)) ??
  CANDIDATES[0]

const ARGS = [
  '--disable-dev-shm-usage',
  `--disable-extensions-except=${distDir}`,
  `--load-extension=${distDir}`,
  '--window-size=1280,900',
  ...(process.env.NO_SANDBOX === '1' ? ['--no-sandbox', '--disable-gpu'] : []),
]

const describeE2E = process.env.MT_E2E === '1' ? describe : describe.skip
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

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
    protocolTimeout: 60_000,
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

async function activateSection(page: Page, section: string): Promise<void> {
  await page.evaluate((id) => {
    document
      .querySelector<HTMLElement>(`.settings-v2-nav-item[data-section-target="${id}"]`)
      ?.click()
  }, section)
  await page.waitForFunction(
    (id) => {
      const panel = document.querySelector<HTMLElement>(`.settings-v2-panel[data-section="${id}"]`)
      return !!panel && !panel.hidden
    },
    { timeout: 15_000, polling: 100 },
    section,
  )
}

async function openOptions(env: Env, section: string): Promise<Page> {
  const page = await env.browser.newPage()
  await page.setViewport({ width: 1280, height: 900 })
  await page.goto(`chrome-extension://${env.extId}/options.html#${section}`, {
    waitUntil: 'domcontentloaded',
    timeout: 20_000,
  })
  await page.waitForSelector('.settings-v2-panel[data-section]', { timeout: 20_000 })
  await activateSection(page, section)
  await page.waitForFunction(
    () => document.querySelectorAll('.settings-v2-scene-service-row').length === 3,
    { timeout: 20_000, polling: 100 },
  )
  return page
}

async function openPopup(env: Env): Promise<{ page: Page; content: Page }> {
  const content = await env.browser.newPage()
  await content.goto(`${env.server.url}/article.html`, { waitUntil: 'domcontentloaded' })
  await content.bringToFront()
  const page = await env.browser.newPage()
  await page.setViewport({ width: 420, height: 640 })
  await page.goto(`chrome-extension://${env.extId}/popup.html`, {
    waitUntil: 'domcontentloaded',
    timeout: 20_000,
  })
  await page.waitForFunction(
    () => {
      const select = document.getElementById('service') as HTMLSelectElement | null
      return !!select && select.options.length > 0
    },
    { timeout: 15_000 },
  )
  await page.waitForFunction(() => document.querySelector('.settings-v2-select-trigger') !== null, {
    timeout: 10_000,
  })
  await sleep(500)
  return { page, content }
}

async function waitConfig(env: Env, predicateSource: string, timeout = 10_000): Promise<boolean> {
  const deadline = Date.now() + timeout
  const target = await env.browser.waitForTarget(
    (t) => t.type() === 'service_worker' && t.url().includes('background.js'),
    { timeout: 30_000 },
  )
  const worker = await target.worker()
  assert.ok(worker)
  while (Date.now() < deadline) {
    const ok = await worker.evaluate(
      `(async () => {
        const stored = await chrome.storage.local.get('immersiveTranslateConfig')
        const cfg = stored.immersiveTranslateConfig || {}
        return Boolean(${predicateSource})
      })()`,
    )
    if (ok) return true
    await sleep(150)
  }
  return false
}

async function changeSelect(page: Page, selector: string, value: string): Promise<void> {
  await page.evaluate(
    (sel, val) => {
      const el = document.querySelector(sel) as HTMLSelectElement | null
      if (!el) throw new Error(`missing select ${sel}`)
      el.value = val
      el.dispatchEvent(new Event('change', { bubbles: true }))
    },
    selector,
    value,
  )
}

describeE2E('配置联动（Option ⇄ Popup / 场景服务双入口）', () => {
  it('① 悬停服务：翻译服务页 ⇄ 鼠标悬停页双向联动，切页无需 F5', async () => {
    const env = await setup()
    try {
      const options = await openOptions(env, 'services')
      const sceneHover =
        '.settings-v2-scene-service-row[data-settings-target="services.mouse-hover"] select'
      assert.equal(
        await options.evaluate(
          (__sel) => ((el) => (el as HTMLSelectElement).value)(document.querySelector(__sel)),
          sceneHover,
        ),
        'inherit',
        '悬停场景出厂跟随网页翻译',
      )
      assert.equal(
        await options.evaluate(
          (__sel) => ((el) => (el as HTMLSelectElement).value)(document.querySelector(__sel)),
          '#mh-service',
        ),
        'inherit',
      )

      await options.evaluate(() => {
        ;(window as unknown as { __noReload?: number }).__noReload = 1
      })
      await changeSelect(options, sceneHover, 'google')
      assert.ok(
        await waitConfig(env, `cfg.mouseHoverTranslationService === 'google'`),
        '场景卡选择悬停服务应写入配置',
      )
      // 存储变化 → options 页面异步刷新（`scheduleOptionsConfigRefresh`）；等联动值落地再断言。
      await options.waitForFunction(
        () =>
          (document.getElementById('mh-service') as HTMLSelectElement | null)?.value === 'google',
        { timeout: 10_000, polling: 50 },
      )
      assert.equal(
        await options.evaluate(
          (__sel) => ((el) => (el as HTMLSelectElement).value)(document.querySelector(__sel)),
          '#mh-service',
        ),
        'google',
        '鼠标悬停页服务下拉应即时联动',
      )

      await activateSection(options, 'mouse_hover')
      await options.waitForFunction(
        () =>
          (document.getElementById('mh-service') as HTMLSelectElement | null)?.value === 'google',
        { timeout: 10_000, polling: 50 },
      )
      assert.equal(
        await options.evaluate(
          (__sel) => ((el) => (el as HTMLSelectElement).value)(document.querySelector(__sel)),
          '#mh-service',
        ),
        'google',
        '切到鼠标悬停页仍显示最新服务（无需 F5）',
      )
      await changeSelect(options, '#mh-service', 'bing')
      assert.ok(
        await waitConfig(env, `cfg.mouseHoverTranslationService === 'bing'`),
        '鼠标悬停页改服务应写回同一配置字段',
      )
      await activateSection(options, 'services')
      await options.waitForFunction(
        (sel) => {
          const el = document.querySelector(sel) as HTMLSelectElement | null
          return el?.value === 'bing'
        },
        { timeout: 10_000, polling: 50 },
        sceneHover,
      )
      assert.equal(
        await options.evaluate(
          (__sel) => ((el) => (el as HTMLSelectElement).value)(document.querySelector(__sel)),
          sceneHover,
        ),
        'bing',
        '翻译服务页场景卡应反向联动',
      )
      assert.equal(
        await options.evaluate(() => (window as unknown as { __noReload?: number }).__noReload),
        1,
        '全程不应刷新页面',
      )
    } finally {
      await teardown(env)
    }
  })

  it('② Option ⇄ Popup 相同配置即时刷新（无需 F5）', async () => {
    const env = await setup()
    try {
      const options = await openOptions(env, 'services')
      const { page: popup, content } = await openPopup(env)
      try {
        await options.evaluate(() => {
          ;(window as unknown as { __stay?: number }).__stay = 1
        })
        await popup.evaluate(() => {
          ;(window as unknown as { __stay?: number }).__stay = 1
        })

        // Popup 改默认服务 ⇒ Option 场景卡 + 自绘触发器即时更新。
        await changeSelect(popup, '#service', 'google')
        assert.ok(
          await waitConfig(env, `cfg.translationService === 'google'`),
          'popup 改服务应写入 translationService',
        )
        await options.waitForFunction(
          () => {
            const select = document.querySelector<HTMLSelectElement>(
              '.settings-v2-scene-service-row[data-settings-target="services.webpage"] select',
            )
            return select?.value === 'google'
          },
          { timeout: 10_000, polling: 100 },
        )
        assert.match(
          await options.evaluate(
            (__sel) => ((el) => el.textContent ?? '')(document.querySelector(__sel)),
            '.settings-v2-scene-service-row[data-settings-target="services.webpage"]',
          ),
          /谷歌翻译/,
        )

        // Option 改默认服务 ⇒ Popup 服务下拉即时更新（不重载 popup）。
        await changeSelect(
          options,
          '.settings-v2-scene-service-row[data-settings-target="services.webpage"] select',
          'bing',
        )
        await popup.waitForFunction(
          () => {
            const native = document.getElementById('service') as HTMLSelectElement | null
            return native?.value === 'bing'
          },
          { timeout: 10_000, polling: 100 },
        )
        assert.match(
          await popup.evaluate(
            (__sel) => ((el) => el.textContent ?? '')(document.querySelector(__sel)),
            '.settings-v2-select-trigger',
          ),
          /微软翻译/,
          'popup 自绘下拉触发器应同步显示最新服务',
        )

        // Popup 改「强制翻译所有内容」⇒ Option 切到基本设置页显示「网页全部区域」。
        await popup.click('#open-more')
        await popup.waitForFunction(
          () => {
            const drawer = document.getElementById('more-drawer') as HTMLElement | null
            return !!drawer && !drawer.hidden
          },
          { timeout: 5000, polling: 100 },
        )
        await popup.click('#force-all')
        assert.ok(
          await waitConfig(env, `cfg.translationArea === 'body'`),
          'popup 强制翻译所有内容应写 translationArea=body',
        )
        await activateSection(options, 'general')
        await options.waitForFunction(
          () => (document.getElementById('s-area') as HTMLSelectElement | null)?.value === 'body',
          { timeout: 10_000, polling: 100 },
        )

        // Option 改翻译范围为「主要内容与侧边栏」⇒ Popup 更多抽屉开关即时翻转。
        await changeSelect(options, '#s-area', 'main-side')
        assert.ok(
          await waitConfig(
            env,
            `cfg.translationArea === 'main' && cfg.generalRule?.preTranslateLimiter?.['side.enableTranslate'] === true`,
          ),
          'Option 改翻译范围应写 canonical 字段',
        )
        await popup.waitForFunction(
          () => {
            const forceAll = document.getElementById('force-all') as HTMLInputElement | null
            const nav = document.getElementById('nav-translate') as HTMLInputElement | null
            return forceAll?.checked === false && nav?.checked === true
          },
          { timeout: 10_000, polling: 100 },
        )

        // Popup 关闭译文缓存开关 ⇒ Option「关于」页勾选态即时同步。
        await popup.click('#cache-translate')
        assert.ok(
          await waitConfig(env, `cfg.cache?.enabled === false`),
          'popup 关缓存应写 cache.enabled=false',
        )
        await activateSection(options, 'about')
        await options.waitForFunction(
          () => {
            const toggle = document.getElementById('ab-cache-enabled') as HTMLInputElement | null
            return toggle?.checked === false
          },
          { timeout: 10_000, polling: 100 },
        )
        // Option 重新勾选缓存 ⇒ Popup 更多抽屉开关即时同步。
        await options.evaluate(() => {
          const toggle = document.getElementById('ab-cache-enabled') as HTMLInputElement
          toggle.checked = true
          toggle.dispatchEvent(new Event('change', { bubbles: true }))
        })
        assert.ok(
          await waitConfig(env, `cfg.cache?.enabled !== false`),
          'Option 开缓存应写回 cache.enabled=true',
        )
        await popup.waitForFunction(
          () =>
            (document.getElementById('cache-translate') as HTMLInputElement | null)?.checked ===
            true,
          { timeout: 10_000, polling: 100 },
        )

        assert.equal(
          await options.evaluate(() => (window as unknown as { __stay?: number }).__stay),
          1,
          'Option 页面不应被刷新（即时同步）',
        )
        assert.equal(
          await popup.evaluate(() => (window as unknown as { __stay?: number }).__stay),
          1,
          'Popup 页面不应被刷新（即时同步）',
        )
      } finally {
        await popup.close().catch(() => {})
        await content.close().catch(() => {})
      }
    } finally {
      await teardown(env)
    }
  })
})
