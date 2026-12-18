/**
 * 划词翻译 E2E（真浏览器）。
 *
 * 此前**零 e2e**：`translate:selection`（`src/background/index.ts:653`）
 * 在单测里完全未覆盖，content 侧只有「单词判定 / 提示词」的碎片单测。
 *
 * 覆盖：
 * ① 开启划词 + 选中文字 ⇒ 浮标出现（`triggerMode: icon`）
 * ② `triggerMode: direct` ⇒ 选中即翻译，页面上出现译文浮层
 * ③ 关闭开关 ⇒ 浮标不出现
 *
 * ⚠️ jsdom 测不了：`captureSelection()` 依赖 `Range.getBoundingClientRect()`
 * （jsdom 未实现）⇒ 只能在真浏览器验证。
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

/**
 * 划词设置是 `generalRule.selectionTranslation`（嵌套）⇒
 * `config:set` 是浅合并，必须读出现有值再合并（否则其余字段被重置）。
 */
async function setSelectionRule(env: Env, rule: Record<string, unknown>): Promise<void> {
  const sw = await env.browser.waitForTarget(
    (t) => t.type() === 'service_worker' && t.url().includes('background.js'),
    { timeout: 30_000 },
  )
  const worker = await sw.worker()
  assert.ok(worker)
  const cur = (await worker.evaluate(`(async () => {
    const r = await chrome.storage.local.get('config')
    return (r.config && r.config.generalRule && r.config.generalRule.selectionTranslation) || {}
  })()`)) as Record<string, unknown>
  await setConfig(env, {
    generalRule: { selectionTranslation: { ...cur, ...rule } },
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
      return json({ data: [[Array.from({ length: count }, () => ['译文内容', 'source', null, null, 1])]] })
    }
    if (url.includes('edge.microsoft.com/translate')) {
      return json(Array.from({ length: count }, () => ({ translations: [{ text: '译文内容' }] })))
    }
    return orig.apply(this, args)
  }
})()`

async function patchFetch(env: Env): Promise<void> {
  const target = await env.browser.waitForTarget(
    (t) => t.type() === 'service_worker' && t.url().includes('background.js'),
    { timeout: 30_000 },
  )
  const worker = await target.worker()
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

/** 在页面里选中某段文字（真实 DOM Range + Selection）。 */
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

/** 触发 mouseup（划词的入口事件）。 */
async function mouseUp(page: Page): Promise<void> {
  await page.evaluate(() => {
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientX: 40, clientY: 60 }))
  })
}

describeE2E('划词翻译（真浏览器）', () => {
  it('① triggerMode=icon ⇒ 选中文字后出现浮标', async () => {
    const env = await setup()
    try {
      await setSelectionRule(env, { enable: true, triggerMode: 'icon' })
      const page = await openFixture(env)
      await selectText(page, 'p')
      await mouseUp(page)

      // 浮标由 showFloatingIcon() 插入，等它出现（防抖 300ms + 渲染）
      const found = await page
        .waitForFunction(
          () => {
            const host = document.getElementById('immersive-translate-selection-translation-button')
            return Boolean(
              host && host.shadowRoot?.querySelector('.imt-selection-translation-button'),
            )
          },
          { timeout: 10_000 },
        )
        .then(() => true)
        .catch(() => false)
      assert.ok(found, '选中文字后应出现划词浮标')
    } finally {
      await teardown(env)
    }
  })

  it('② 关闭开关 ⇒ 不发任何划词请求（反向对照）', async () => {
    const env = await setup()
    try {
      await setSelectionRule(env, { enable: false })
      const page = await openFixture(env)
      await selectText(page, 'p')
      await mouseUp(page)
      await new Promise((r) => setTimeout(r, 1500))

      const hasIcon = await page.evaluate(() => {
        const host = document.getElementById('immersive-translate-selection-translation-button')
        return Boolean(host && host.shadowRoot?.querySelector('.imt-selection-translation-button'))
      })
      assert.equal(hasIcon, false, '关闭时不应出现浮标')
    } finally {
      await teardown(env)
    }
  })
  it('③ triggerMode=direct ⇒ 选中即弹出 Shadow DOM 弹窗并展示译文', async () => {
    const env = await setup()
    try {
      await patchFetch(env)
      await setConfig(env, { translationService: 'bing' })
      await setSelectionRule(env, {
        enable: true,
        triggerMode: 'direct',
        service: 'inherit',
      })
      const page = await openFixture(env)
      await selectText(page, 'p')
      await mouseUp(page)

      const found = await page
        .waitForFunction(
          () => {
            const host = document.getElementById('immersive-translate-modal-selection-root')
            const modal = host?.shadowRoot?.querySelector('.immersive-translate-modal')
            return Boolean(modal && (modal.textContent || '').includes('译文内容'))
          },
          { timeout: 15_000 },
        )
        .then(() => true)
        .catch(() => false)
      assert.ok(found, 'direct 模式应打开弹窗并显示译文')
      const modalText = await page.evaluate(() => {
        const host = document.getElementById('immersive-translate-modal-selection-root')
        return host?.shadowRoot?.querySelector('.immersive-translate-modal')?.textContent ?? ''
      })
      const sourceText = await page.evaluate(() => document.querySelector('p')?.textContent ?? '')
      assert.match(modalText, /译文内容/)
      assert.ok(
        sourceText.trim().length > 0 && modalText.includes(sourceText.trim().slice(0, 12)),
        `弹窗应显示原文（${sourceText.slice(0, 30)}）`,
      )
      const hierarchy = await page.evaluate(() => {
        const host = document.getElementById('immersive-translate-modal-selection-root')
        const root = host?.shadowRoot
        const modal = root?.querySelector('.immersive-translate-modal')
        if (!modal) return null
        const content = modal.querySelector('.selection-translation-content')
        const body = content?.querySelector('.immersive-translate-modal-body')
        const scroll = body?.querySelector('.selection-translation-result-scroll-region')
        return {
          direct: [...modal.children].map((child) => child.className),
          contentIsDirect: content?.parentElement === modal,
          bodyIsContentChild: body?.parentElement === content,
          scrollInBody: scroll?.parentElement === body,
          resultContainer: Boolean(scroll?.querySelector('.translation-result-container')),
          resultCard: Boolean(scroll?.querySelector('.selection-translation-result-card')),
          footerInBody: Boolean(body?.querySelector('.selection-translation-footer')),
          feedbackIcons: body?.querySelectorAll('.feedback-action-icon').length ?? 0,
        }
      })
      assert.ok(hierarchy, '应能读取弹窗 DOM 结构')
      assert.ok(hierarchy!.contentIsDirect, 'selection-translation-content 应是 modal 直接子节点')
      assert.ok(hierarchy!.bodyIsContentChild, 'modal-body 应在 selection-translation-content 内')
      assert.ok(hierarchy!.scrollInBody, '结果滚动区应在 modal-body 内')
      assert.ok(hierarchy!.resultContainer, '应存在 translation-result-container')
      assert.ok(hierarchy!.resultCard, '应存在 selection-translation-result-card')
      assert.ok(hierarchy!.footerInBody, 'feedback footer 应在 modal-body 内')
      assert.equal(hierarchy!.feedbackIcons, 3, 'footer 应有 3 个反馈按钮')
    } finally {
      await teardown(env)
    }
  })
})
