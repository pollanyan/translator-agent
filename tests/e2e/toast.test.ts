/**
 * toast 子系统 E2E（真浏览器）—— 按**用户可见路径**逐条验证。
 *
 * 四条路径（全部照原版）：
 * 1. 翻译失败 ⇒ 段落出现内联错误元素「重试 / 错误原因」（原版 `Uye()`）
 * 2. 连续失败达 `toastErrorMinTimes` ⇒ 弹错误弹窗（原版 `Jnt()` + `sb()` + `hEe()`）
 * 3. 点「重试」+ 网络恢复 ⇒ 真的译出内容，且错误提示消失
 * 4. 源语言 == 目标语言 ⇒ 弹「同语言不译」toast（原版 `showToast type=sameLang`）
 *    含反向对照：语言不同时**不**弹（防假通过）
 *
 * ⚠️ **每条用例独立起浏览器 + 独立 fixture server**：配置存在 `chrome.storage`，
 * 共享实例会跨用例污染（实测：改成 zh-CN 的反向用例让前两条全挂）。
 *
 * 失败制造：patch **service worker** 的 `fetch`（翻译请求由 SW 发出，
 * 页面级 `setRequestInterception` 拦不到 —— 实测无效）。
 */

import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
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

type FixtureServer = Awaited<ReturnType<typeof startFixtureServer>>

/** 把 SW 的 fetch 改成「翻译端点一律 500」，并保存原始实现供还原。 */
const PATCH_FETCH_FAIL = `(() => {
  const orig = globalThis.fetch
  globalThis.__imtOrigFetch = orig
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

interface Env {
  browser: Browser
  server: FixtureServer
}

/** 起一套独立环境（每用例一份，避免配置跨用例污染）。 */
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

/** 在 SW 里执行代码（配置补丁 / patch fetch 都走这里）。 */
async function inWorker<T>(env: Env, fn: string | ((...args: never[]) => T)): Promise<T> {
  const target = await env.browser.waitForTarget(
    (t) => t.type() === 'service_worker' && t.url().includes('background.js'),
    { timeout: 30_000 },
  )
  const worker = await target.worker()
  assert.ok(worker, '应能连上 background service worker')
  return (await worker.evaluate(fn as never)) as T
}

/** 取 fixture 页 tabId。 */
async function targetPageId(env: Env, part: string): Promise<number | undefined> {
  return inWorker<number | undefined>(
    env,
    `(async () => {
    const tabs = await chrome.tabs.query({})
    return tabs.find((t) => (t.url || '').includes(${JSON.stringify(part)}))?.id
  })()`,
  )
}

/**
 * 在扩展页里写配置（`config:set` 是浅合并 ⇒ 调用方自己负责合并）。
 *
 * ⚠️ 不能从 SW 内部 `chrome.runtime.sendMessage`（实测 "Receiving end does not exist"）。
 */
async function setConfig(env: Env, patch: Record<string, unknown>): Promise<boolean> {
  // ⚠️ 新起的浏览器里 SW 是**懒启动**的 ⇒ 必须等它出现（不能直接 find）
  const sw = await env.browser
    .waitForTarget((t) => t.type() === 'service_worker' && t.url().includes('background.js'), {
      timeout: 30_000,
    })
    .catch(() => null)
  assert.ok(sw, '应有 SW')
  const extId = new URL(sw.url()).host
  const page = await env.browser.newPage()
  await page.goto(`chrome-extension://${extId}/popup.html`, { waitUntil: 'domcontentloaded' })
  const ok = await page.evaluate(async (p: Record<string, unknown>) => {
    const res = (await chrome.runtime.sendMessage({
      type: 'config:set',
      payload: { patch: p },
    })) as { ok?: boolean }
    return res?.ok === true
  }, patch)
  await page.close()
  return ok
}

/** 通过 popup 页发 `translate:page`（**必须带 tabId**，否则消息发到 popup）。 */
async function triggerTranslate(env: Env, to: string, from: string): Promise<void> {
  const sw = await env.browser
    .waitForTarget((t) => t.type() === 'service_worker' && t.url().includes('background.js'), {
      timeout: 30_000,
    })
    .catch(() => null)
  assert.ok(sw, '应有 SW')
  const extId = new URL(sw.url()).host
  const tabId = await targetPageId(env, 'article.html')
  const popup = await env.browser.newPage()
  await popup.goto(`chrome-extension://${extId}/popup.html`, { waitUntil: 'domcontentloaded' })
  const res = (await popup.evaluate(
    async (t: string, p: Record<string, unknown>) =>
      chrome.runtime.sendMessage({ type: t, payload: p }),
    'translate:page',
    { to, from, tabId },
  )) as { ok?: boolean; error?: { message: string } }
  await popup.close()
  assert.ok(res?.ok, `触发翻译应成功：${JSON.stringify(res)}`)
}

async function openFixture(env: Env): Promise<Page> {
  const page = await env.browser.newPage()
  await page.goto(`${env.server.url}/article.html`, { waitUntil: 'domcontentloaded' })
  await waitForContentScript(page)
  return page
}

describeE2E('toast：翻译失败 / 频控 / 重试 / 同语言（真浏览器）', () => {
  it('① 翻译失败 ⇒ 段落出现内联错误元素（原版 Uye()）', async () => {
    const env = await setup()
    try {
      await inWorker(env, PATCH_FETCH_FAIL)
      const page = await openFixture(env)
      await triggerTranslate(env, 'zh-CN', 'en')

      const found = await page
        .waitForSelector('.immersive-translate-error', { timeout: 30_000 })
        .then(() => true)
        .catch(() => false)
      if (!found) {
        const diag = await page.evaluate(() => ({
          state: document.documentElement.getAttribute('imt-state'),
          wrappers: document.querySelectorAll('.immersive-translate-target-wrapper').length,
          loading: document.querySelectorAll('[data-imt-loading]').length,
        }))
        assert.fail(`应出现 .immersive-translate-error（页面状态：${JSON.stringify(diag)}）`)
      }

      const text = await page.evaluate(
        () =>
          document
            .querySelector('.immersive-translate-error')
            ?.textContent?.replace(/\s+/g, ' ')
            .trim() ?? '',
      )
      assert.match(text, /重试/)
      assert.match(text, /错误原因/)
    } finally {
      await teardown(env)
    }
  })

  it('② 连续失败达 toastErrorMinTimes ⇒ 弹错误弹窗（原版 Jnt()+sb()+hEe()）', async () => {
    const env = await setup()
    try {
      await inWorker(env, PATCH_FETCH_FAIL)

      // 阈值降到 1（出厂 20 在 e2e 里不现实）。浅合并 ⇒ 先读现有 generalRule。
      const rule = await inWorker<Record<string, unknown>>(
        env,
        `(async () => {
        const cur = await chrome.storage.local.get('immersiveTranslateConfig')
        return (cur.immersiveTranslateConfig && cur.immersiveTranslateConfig.generalRule) || {}
      })()`,
      )
      const ok = await setConfig(env, {
        generalRule: { ...rule, toastErrorMinTimes: 1 },
      })
      assert.equal(ok, true, '阈值补丁应写入成功')

      const page = await openFixture(env)
      await triggerTranslate(env, 'zh-CN', 'en')

      const found = await page
        .waitForFunction(() => document.getElementById('immersive-translate-modal-root') !== null, {
          timeout: 30_000,
        })
        .then(() => true)
        .catch(() => false)
      assert.ok(found, '达阈值后应出现错误弹窗（#immersive-translate-modal-root）')

      const modal = await page.evaluate(() => {
        const sr = document.getElementById('immersive-translate-modal-root')?.shadowRoot
        return {
          hasShadow: !!sr,
          title: sr?.querySelector('.immersive-translate-modal-title')?.textContent?.trim() ?? '',
          action: sr?.querySelector('.immersive-translate-btn')?.textContent?.trim() ?? '',
          hasClose: !!sr?.querySelector('.immersive-translate-close'),
        }
      })
      assert.equal(modal.hasShadow, true, '弹窗必须用 Shadow DOM（原版 hEe()）')
      assert.match(modal.title, /翻译服务或网络出现问题/)
      assert.match(modal.action, /重试/)
      assert.equal(modal.hasClose, true)
    } finally {
      await teardown(env)
    }
  })

  it('③ 点「重试」⇒ 恢复网络后能重译，且错误提示消失', async () => {
    const env = await setup()
    try {
      await inWorker(env, PATCH_FETCH_FAIL)
      const page = await openFixture(env)
      await triggerTranslate(env, 'zh-CN', 'en')

      const failed = await page
        .waitForSelector('.immersive-translate-error', { timeout: 30_000 })
        .then(() => true)
        .catch(() => false)
      assert.ok(failed, '应先出现内联错误元素')

      // 还原 SW 的 fetch
      await inWorker(
        env,
        `(() => {
        const w = globalThis
        if (w.__imtOrigFetch) globalThis.fetch = w.__imtOrigFetch
      })()`,
      )

      await page.evaluate(() => {
        ;(
          document.querySelector(
            '.immersive-translate-error .immersive-translate-clickable-button',
          ) as HTMLElement | null
        )?.click()
      })

      const cleared = await page
        .waitForFunction(
          () => document.querySelectorAll('.immersive-translate-error').length === 0,
          {
            timeout: 15_000,
          },
        )
        .then(() => true)
        .catch(() => false)
      assert.ok(cleared, '点重试后旧的错误元素应先被清除')

      // 加严：不能只「清掉错误」就算完，必须真的译出内容
      const translated = await page
        .waitForFunction(
          () => document.querySelectorAll('.immersive-translate-target-wrapper').length > 0,
          { timeout: 30_000 },
        )
        .then(() => true)
        .catch(() => false)
      assert.ok(translated, '点重试且网络恢复后，应真的渲染出译文')
    } finally {
      await teardown(env)
    }
  })

  it('④ 源语言 == 目标语言 ⇒ 弹「同语言不译」toast（原版 showToast type=sameLang）', async () => {
    const env = await setup()
    try {
      const ok = await setConfig(env, { targetLanguage: 'en', sameLangCheck: true })
      assert.equal(ok, true)

      const page = await openFixture(env)
      await triggerTranslate(env, 'en', 'en')

      const found = await page
        .waitForSelector('#imt-toast', { timeout: 15_000 })
        .then(() => true)
        .catch(() => false)
      assert.ok(found, '同语言时应弹 #imt-toast')

      const info = await page.evaluate(() => {
        const el = document.getElementById('imt-toast')
        return {
          kind: el?.getAttribute('data-imt-toast-kind') ?? '',
          text: el?.textContent?.trim() ?? '',
          role: el?.getAttribute('role') ?? '',
        }
      })
      assert.equal(info.kind, 'sameLang')
      assert.match(info.text, /检测到的源语言/)
      assert.equal(info.role, 'status', '应可被读屏软件播报（role=status）')
    } finally {
      await teardown(env)
    }
  })

  it('⑥ 出厂阈值 20 ⇒ 前 19 次失败**不**弹窗（原版 sb() 语义，接线层验证）', async () => {
    const env = await setup()
    try {
      // 不修改阈值 —— 用**出厂 20**，验证前几次失败确实静默
      await inWorker(env, PATCH_FETCH_FAIL)
      const page = await openFixture(env)
      await triggerTranslate(env, 'zh-CN', 'en')

      // 先确认确实失败了（内联错误出现 ⇒ 走了失败分支、上报过 errorReporter）
      const failed = await page
        .waitForSelector('.immersive-translate-error', { timeout: 30_000 })
        .then(() => true)
        .catch(() => false)
      assert.ok(failed, '应先出现内联错误元素（证明失败分支执行过）')

      // 出厂阈值 20 ⇒ 第 1~19 次都不该弹窗
      const opened = await page.evaluate(
        () => document.getElementById('immersive-translate-modal-root') !== null,
      )
      assert.equal(
        opened,
        false,
        '出厂阈值 20：首轮失败不该弹窗（单测覆盖语义，此处验证**接线未绕过阈值**）',
      )
    } finally {
      await teardown(env)
    }
  })

  it('⑤ 源语言 != 目标语言 ⇒ **不**弹同语言 toast（反向对照，防假通过）', async () => {
    const env = await setup()
    try {
      const ok = await setConfig(env, { targetLanguage: 'zh-CN', sameLangCheck: true })
      assert.equal(ok, true)

      const page = await openFixture(env)
      await triggerTranslate(env, 'zh-CN', 'en')

      // 给一点时间让 toast 有机会出现，再断言它没有
      await page
        .waitForFunction(() => document.querySelectorAll('.immersive-translate-error').length > 0, {
          timeout: 20_000,
        })
        .catch(() => {})

      const kind = await page.evaluate(
        () => document.getElementById('imt-toast')?.getAttribute('data-imt-toast-kind') ?? '',
      )
      assert.notEqual(kind, 'sameLang', '不同语言时不应弹同语言 toast')
    } finally {
      await teardown(env)
    }
  })
})
