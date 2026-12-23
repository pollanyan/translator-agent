/**
 * 配置 → 翻译**联动** E2E（真浏览器）。
 *
 * `config-ui.test.ts` 只验「配置能保存 / 刷新后读回」，
 * 但**没验「改了配置后，翻译行为真的跟着变」**——那才是用户感知的闭环。
 *
 * 本文件覆盖：
 *   ① 改 `targetLanguage`（zh-CN → zh-TW）后重译，请求体的 `to` 跟着变；
 *   ② 改 `translationMode`（dual → translation）后重译，DOM 形态跟着变。
 *
 * 用法：
 *   MT_E2E=1 NO_SANDBOX=1 node --test --test-concurrency=1 tests/e2e/config-effect.test.ts
 */

import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { after, before, describe, it } from 'node:test'
import puppeteer, { type Browser, type Page, type WebWorker } from 'puppeteer-core'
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
// 与 describeE2E 同步门控：MT_E2E 未开启时跳过真浏览器初始化，避免 `npm test` 空跑 30s 超时。
const beforeE2E = process.env.MT_E2E === '1' ? before : () => {}
const afterE2E = process.env.MT_E2E === '1' ? after : () => {}

interface Env {
  browser: Browser
  extId: string
  server: Awaited<ReturnType<typeof startFixtureServer>>
}

let env: Env

beforeE2E(async () => {
  const server = await startFixtureServer(fixtureDir)
  const browser = (await puppeteer.launch({
    executablePath: EXECUTABLE,
    headless: process.env.HEADED !== '1',
    args: ARGS,
  })) as Browser
  const target = await browser.waitForTarget(
    (t) => t.type() === 'service_worker' && t.url().includes('background.js'),
    { timeout: 30_000 },
  )
  env = { browser, extId: new URL(target.url()).host, server }
})

afterE2E(async () => {
  await env?.browser.close()
  await env?.server.close()
})

/**
 * 捕获后台发给翻译引擎的请求体。
 *
 * patch SW 的 `fetch`：把每次请求的 `url` + `body` 记到 `globalThis.__captured`，
 * 并返回确定性假译文（条数对齐，避免解析失败）。
 */
const CAPTURE_FETCH = `(() => {
  const orig = globalThis.fetch
  globalThis.__captured = []
  globalThis.fetch = async function (...args) {
    const input = args[0]
    const url = typeof input === 'string' ? input : (input && input.url) || ''
    const body = (args[1] && args[1].body) || ''
    if (url.includes('translate') || url.includes('deepl')) {
      globalThis.__captured.push({ url, body: String(body) })
    }
    const json = (v) => new Response(JSON.stringify(v), {
      status: 200, headers: { 'content-type': 'application/json' },
    })
    let count = 1
    try {
      const b = JSON.parse(body || 'null')
      if (Array.isArray(b)) count = b.length
      else if (Array.isArray(b[0]) && Array.isArray(b[0][0])) count = b[0][0].length
    } catch {}
    if (url.includes('translate.googleapis.com') || url.includes('translate-pa.googleapis.com')) {
      return json({ data: [Array.from({ length: count }, () => ['译文', 'src', null, null, 1])] })
    }
    if (url.includes('edge.microsoft.com/translate')) {
      return json(Array.from({ length: count }, () => ({ translations: [{ text: '译文' }] })))
    }
    if (url.includes('deepl')) {
      return json({ translations: Array.from({ length: count }, () => ({ text: '译文' })) })
    }
    return orig.apply(this, args)
  }
})()`

async function sw() {
  const target = await env.browser.waitForTarget(
    (t) => t.type() === 'service_worker' && t.url().includes('background.js'),
    { timeout: 30_000 },
  )
  const worker = await target.worker()
  assert.ok(worker, '应能连上 service worker')
  return worker!
}

async function setConfig(patch: Record<string, unknown>): Promise<void> {
  // `generalRulePatch`：合并进现有 generalRule（部分更新），其余键原样透传。
  const { generalRulePatch, ...rest } = patch as {
    generalRulePatch?: Record<string, unknown>
    [k: string]: unknown
  }
  const popup = await env.browser.newPage()
  await popup.goto(`chrome-extension://${env.extId}/popup.html`, { waitUntil: 'domcontentloaded' })
  const res = await popup.evaluate(
    async (p) => {
      const g = await chrome.runtime.sendMessage({
        type: 'config:get',
        payload: { url: 'https://e.com/' },
      })
      const body: Record<string, unknown> = { ...p }
      if (p.generalRulePatch) {
        body.generalRule = { ...(g?.data?.value?.generalRule ?? {}), ...p.generalRulePatch }
        delete body.generalRulePatch
      }
      return chrome.runtime.sendMessage({ type: 'config:set', payload: { patch: body } })
    },
    { ...rest, ...(generalRulePatch ? { generalRulePatch } : {}) },
  )
  assert.ok((res as { ok?: boolean })?.ok !== false, `config:set 应成功：${JSON.stringify(res)}`)
  await popup.close()
}

/** 打开夹具页，等 content script 就绪。 */
/**
 * 打开夹具页并返回**它自己的 tabId**（F-325）。
 *
 * ⚠️ 此前 `translate()` 用 `tabs.find(url.includes('article.html'))` 找标签页 ——
 *   用例 ① 先后打开 page1/page2，两个 URL 相同 ⇒ `find` 可能命中已关闭的旧页
 *   ⇒ 消息发错 tab、`__captured` 空。**每次打开时就把 tabId 记下来**最可靠。
 */
async function openFixture(): Promise<{ page: Page; tabId: number }> {
  const page = await env.browser.newPage()
  await page.setViewport({ width: 1200, height: 900 })
  await page.goto(`${env.server.url}/article.html`, { waitUntil: 'domcontentloaded' })
  for (let i = 0; i < 150; i += 1) {
    const ready = await page.evaluate(
      () => document.documentElement.getAttribute('imt-state') !== null,
    )
    if (ready) break
    await new Promise((r) => setTimeout(r, 100))
  }
  const worker = await sw()
  // 该页是**刚打开且唯一在前台**的 article.html ⇒ active 查询拿到它。
  await page.bringToFront()
  const tabId = (await worker.evaluate(async () => {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true })
    return tabs.find((t) => (t.url || '').includes('article.html'))?.id
  })) as number | undefined
  assert.ok(tabId !== undefined, '应能定位刚打开的夹具页 tab')
  return { page, tabId: tabId as number }
}

/**
 * 从捕获的请求里取出**目标语言**。
 *
 * 两种端点形态都要支持：
 * - 浏览器 API（`translate-pa.googleapis.com/v1/translateHtml`）：
 *   `to` 在 **JSON body** 里 —— `[[[...texts], from, to], "te_lib"]`
 * - gtx 端点（`translate_a/t`）：`to` 在查询参数 `tl`
 */
function targetLangOf(cap: { url: string; body: string }): string | null {
  const url = new URL(cap.url)
  const qs = url.searchParams.get('tl')
  if (qs) return qs
  try {
    const parsed = JSON.parse(cap.body)
    if (Array.isArray(parsed) && Array.isArray(parsed[0])) {
      const to = parsed[0][2]
      if (typeof to === 'string') return to
    }
  } catch {
    /* 非 JSON body（例如 gtx 的表单体）→ 已在上面取过 tl */
  }
  return null
}

/**
 * 等待 `CAPTURE_FETCH` 至少记录一条请求（F-325）。
 *
 * 译文落地 ≠ 请求已被捕获 —— `translate:start` 是异步的，`renderParagraph`
 * 可能在 `fetch` 返回前就先把 wrapper 插进 DOM。用例 ① 读完 `__captured`
 * 就断言长度 > 0 ⇒ 偶发拿到空数组（单跑通过、整套跑失败的真因）。
 */
async function waitForCaptured(worker: WebWorker, min = 1): Promise<number> {
  return (await worker.evaluate(async (n: number) => {
    for (let i = 0; i < 200; i += 1) {
      const len = (globalThis as never as { __captured?: unknown[] }).__captured?.length ?? 0
      if (len >= n) return len
      await new Promise((r) => setTimeout(r, 50))
    }
    return (globalThis as never as { __captured?: unknown[] }).__captured?.length ?? 0
  }, min)) as number
}

async function translate(page: Page, tabId: number): Promise<void> {
  const worker = await sw()
  await worker.evaluate(
    // ⚠️ **不带 `to`**：background 的解析是
    //   `const target = message.payload.to ?? settings.targetLanguage`
    //   （`background/index.ts:245`）—— payload 优先。带死值就测不出
    //   「改配置是否生效」。
    (id) =>
      chrome.tabs
        .sendMessage(id, {
          type: 'translate:start',
          payload: { service: 'google' },
        })
        .catch(() => {}),
    tabId,
  )
  // 等首批译文落地
  await page.waitForFunction(
    () => document.querySelectorAll('.immersive-translate-target-wrapper').length > 0,
    { timeout: 25_000 },
  )
  // 再等请求真正被捕获（F-325）
  await waitForCaptured(worker, 1)
}

describeE2E('配置 → 翻译联动（真浏览器）', () => {
  it('① 改 targetLanguage 后，请求体的 to 跟着变', async () => {
    const worker = await sw()
    await worker.evaluate(CAPTURE_FETCH)

    // 第一次：zh-CN
    await setConfig({
      translationService: 'google',
      targetLanguage: 'zh-CN',
      translationMode: 'dual',
    })
    const { page: page1, tabId: tab_page1 } = await openFixture()
    await translate(page1, tab_page1)
    const cap1 =
      (await worker.evaluate(
        () => (globalThis as never as { __captured: { url: string; body: string }[] }).__captured,
      )) ?? []
    await page1.close()
    assert.ok(cap1.length > 0, '第一次应发出翻译请求')
    const tl1 = targetLangOf(cap1[0])
    assert.equal(tl1, 'zh-CN', `第一次请求的 to 应为 zh-CN（实际 ${tl1}）`)

    // 第二次：zh-TW
    await setConfig({ targetLanguage: 'zh-TW' })
    const { page: page2, tabId: tab_page2 } = await openFixture()
    // 清空必须在 page2 真正触发翻译之前：page1 关闭时后台可能还有收尾请求，
    // 过早清空会把它误当成 page2 的首个请求（全量并发下偶发 to=zh-CN）。
    await worker.evaluate(() => {
      ;(globalThis as never as { __captured: unknown[] }).__captured = []
    })
    await translate(page2, tab_page2)
    const cap2 =
      (await worker.evaluate(
        () => (globalThis as never as { __captured: { url: string; body: string }[] }).__captured,
      )) ?? []
    await page2.close()
    assert.ok(cap2.length > 0, '第二次应发出翻译请求')
    const tl2 = targetLangOf(cap2[0])
    assert.equal(tl2, 'zh-TW', `改配置后请求的 to 应为 zh-TW（实际 ${tl2}）`)
  })

  it('③ 改 translationTheme 后，译文元素带对应主题类（F-249 回归）', async () => {
    const worker = await sw()
    await worker.evaluate(CAPTURE_FETCH)

    // 先设 none，翻译一次（此时 state.settings = none）
    await setConfig({
      translationService: 'bing',
      translationMode: 'dual',
      targetLanguage: 'zh-CN',
    })
    const { page: page1, tabId: tab_page1 } = await openFixture()
    await translate(page1, tab_page1)
    const noneClasses = await page1.evaluate(() => [
      ...new Set(
        [...document.querySelectorAll('[class*="translation-theme-opacity"]')].map(
          (e) => e.className,
        ),
      ),
    ])
    await page1.close()
    assert.equal(noneClasses.length, 0, '主题 none 时不应有 theme-opacity 类')

    // 改成 opacity 后重译。若 `translatePage` 不写回 `state.settings`，
    // `renderParagraph` 仍读旧的 none ⇒ 主题类不会出现（F-249）。
    await setConfig({ generalRulePatch: { translationTheme: 'opacity' } })
    const { page: page2, tabId: tab_page2 } = await openFixture()
    await translate(page2, tab_page2)
    // `translate()` 只保证 wrapper 已插入且请求已被捕获；高负载下 wrapper
    // 可能先以占位形态出现，必须等假译文真正落地后再量主题类（全量跑易偶发）。
    await page2.waitForFunction(
      () =>
        [...document.querySelectorAll('.immersive-translate-target-wrapper')].some((el) =>
          (el.textContent ?? '').includes('译文'),
        ),
      { timeout: 10_000 },
    )
    const opacityClasses = await page2.evaluate(() => [
      ...new Set(
        [...document.querySelectorAll('[class*="translation-theme-opacity"]')].map(
          (e) => e.className,
        ),
      ),
    ])
    await page2.close()
    assert.ok(opacityClasses.length > 0, `改主题后应渲染 theme-opacity 类（实际 0 个）`)
  })

  it('② 改 translationMode 后，DOM 形态跟着变', async () => {
    // dual：有 wrapper
    await setConfig({ translationMode: 'dual', targetLanguage: 'zh-CN' })
    const { page: page1, tabId: tab_page1 } = await openFixture()
    await translate(page1, tab_page1)
    const dualState = await page1.evaluate(() => document.documentElement.getAttribute('imt-state'))
    await page1.close()
    assert.equal(dualState, 'dual', `双语模式 imt-state 应为 dual（实际 ${dualState}）`)

    // translation：imt-state 变 translation
    await setConfig({ translationMode: 'translation' })
    const { page: page2, tabId: tab_page2 } = await openFixture()
    await translate(page2, tab_page2)
    const trState = await page2.evaluate(() => document.documentElement.getAttribute('imt-state'))
    await page2.close()
    assert.equal(trState, 'translation', `仅译文模式 imt-state 应为 translation（实际 ${trState}）`)
  })
})
