/**
 * 翻译链路 E2E 测试。
 *
 * 验证完整链路：popup/命令触发 → background → content 扫描段落 →
 * 请求翻译 → 译文按 DESIGN §12 的三层契约渲染进 DOM。
 *
 * **不打真网络**：用 CDP 的 `Fetch.enable` 拦截翻译端点，返回固定的假译文。
 * 这样既能验证链路连通，又能断言落点结构，且不受外网可用性影响。
 *
 * 对照 docs/DESIGN.md §12.1（三层结构）、§12.3（inline/block 判定）。
 */

import assert from 'node:assert/strict'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it, before, after } from 'node:test'
import puppeteer, { type Browser, type Page } from 'puppeteer-core'
import { startFixtureServer } from './fixture-server.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const distDir = join(root, 'dist')
const fixtureDir = join(root, 'tests', 'comparison', 'fixtures')

const BROWSER = process.env.BROWSER ?? 'edge'
const EXECUTABLE =
  BROWSER === 'chrome' ? '/usr/bin/google-chrome' : '/usr/bin/microsoft-edge'
const headless = process.env.HEADED !== '1'

const BROWSER_ARGS = [
  '--disable-dev-shm-usage',
  `--disable-extensions-except=${distDir}`,
  `--load-extension=${distDir}`,
  ...(process.env.NO_SANDBOX === '1' ? ['--no-sandbox'] : []),
]

/** 采集译文 DOM（与 docs/COMPARISON.md §3.3 同一份逻辑）。 */
const COLLECT_SCRIPT = `(() => {
  // 原版译文 DOM 是四层（DESIGN §12.1、renderer.ts 的 buildTargetWrapper）：
  //   外层落点 wrapper（Rt：immersive-translate-target-wrapper）
  //     └ 中层译文容器（带 block/inline-wrapper 与主题类名）
  //        └ 内层正文容器（immersive-translate-target-inner）
  // 落点路径取**外层**（译文插入的位置），样式类名取**中层**。
  const SEL_ANCHOR = '.immersive-translate-target-wrapper'
  const SEL_BOX = '.immersive-translate-target-translation-block-wrapper, .immersive-translate-target-translation-inline-wrapper'
  const SEL_INNER = '.immersive-translate-target-inner'
  const anchorPath = (el) => {
    const parts = []
    let cur = el
    while (cur && cur !== document.body && cur.nodeType === 1) {
      parts.unshift(cur.tagName)
      cur = cur.parentElement
    }
    return parts.join('>')
  }
  const out = []
  document.querySelectorAll(SEL_INNER).forEach((inner, index) => {
    const box = inner.closest(SEL_BOX)
    const anchor = inner.closest(SEL_ANCHOR)
    out.push({
      index,
      translationText: (inner.innerText ?? '').trim(),
      anchorPath: anchorPath(anchor ?? inner),
      kind: box && box.className.includes('inline-wrapper') ? 'inline' : 'block',
      wrapperClass: box ? box.className : null,
      innerClass: inner.className,
    })
  })
  return {
    mode: document.documentElement.getAttribute('imt-state'),
    position: document.documentElement.getAttribute('imt-trans-position'),
    paragraphs: out,
  }
})()`

let browser: Browser | undefined
let server: Awaited<ReturnType<typeof startFixtureServer>> | undefined

/** 拦截翻译端点，返回假译文。 */
async function interceptTranslations(page: Page): Promise<void> {
  const client = await page.createCDPSession()
  await client.send('Fetch.enable', {
    patterns: [
      { urlPattern: '*translate.googleapis.com*' },
      { urlPattern: '*edge.microsoft.com/translate*' },
    ],
  })
  await client.on('Fetch.requestPaused', async (event) => {
    const body = JSON.stringify({ data: [[['译文内容', 'source', null, null, 1]]] })
    await client.send('Fetch.fulfillRequest', {
      requestId: event.requestId,
      responseCode: 200,
      responseHeaders: [{ name: 'content-type', value: 'application/json' }],
      body: Buffer.from(body).toString('base64'),
    })
  })
}


/**
 * 通过扩展的 popup 页面发消息。
 *
 * popup 是扩展上下文（`chrome.runtime.sendMessage` 可直达 background），
 * 而 service worker 里发消息没有接收端（它自己才是路由方）。
 */
async function sendFromPopup(
  browser: Browser,
  type: string,
  payload: Record<string, unknown>,
  targetTabId?: number,
): Promise<unknown> {
  const serviceWorker = browser
    .targets()
    .find((t) => t.type() === 'service_worker' && t.url().includes('background.js'))
  assert.ok(serviceWorker, '应有 background service worker')
  const extId = new URL(serviceWorker!.url()).host

  const popup = await browser.newPage()
  await popup.goto(`chrome-extension://${extId}/popup.html`, { waitUntil: 'domcontentloaded' })
  const result = await popup.evaluate(
    (msg) => chrome.runtime.sendMessage(msg),
    { type, payload: { ...payload, ...(targetTabId !== undefined ? { tabId: targetTabId } : {}) } },
  )
  await popup.close()
  // 关闭 popup 后让被测页重新成为 active tab
  // （popup 打开期间它才是 active；background 查 active tab 时会找错页面）
  await new Promise((resolve) => setTimeout(resolve, 300))
  return result
}


/**
 * 找到承载夹具页的标签页 id。
 *
 * 从 background 侧用 `chrome.tabs.query` 查（SW 上下文里该 API 可用；
 * 而 `chrome.runtime.sendMessage` 在 SW 里没有接收端）。
 */
async function targetPageId(browser: Browser): Promise<number | undefined> {
  const sw = browser
    .targets()
    .find((t) => t.type() === 'service_worker' && t.url().includes('background.js'))
  if (!sw) return undefined
  const worker = await sw.worker()
  if (!worker) return undefined
  return worker.evaluate(async () => {
    const tabs = await chrome.tabs.query({})
    return tabs.find((t) => t.url?.includes('article.html'))?.id
  })
}

describe('翻译链路 E2E', () => {
  before(async () => {
    server = await startFixtureServer(fixtureDir)
    browser = await puppeteer.launch({
      executablePath: EXECUTABLE,
      headless,
      args: BROWSER_ARGS,
    })
  })

  after(async () => {
    await browser?.close()
    await server?.close()
  })

  it('触发翻译后译文按 §12 三层契约渲染', async () => {
    assert.ok(browser)
    const page: Page = await browser.newPage()
    await interceptTranslations(page)

    await page.goto(`${server!.url}/article.html`, { waitUntil: 'domcontentloaded' })
    await new Promise((resolve) => setTimeout(resolve, 800))

    // 触发翻译：走 popup → background → content 的真实链路
    // 显式带上被测页面的 tabId（模拟真实用户：popup 打开时网页仍是目标页）
    const response = (await sendFromPopup(
      browser,
      'translate:page',
      { to: 'zh-CN', from: 'en' },
      await targetPageId(browser),
    )) as { ok?: boolean; error?: { message: string } }
    assert.ok(response?.ok, `触发翻译应成功：${JSON.stringify(response)}`)

    // 等译文渲染
    await new Promise((resolve) => setTimeout(resolve, 2500))

    const collected = (await page.evaluate(COLLECT_SCRIPT)) as {
      mode: string | null
      position: string | null
      paragraphs: {
        translationText: string
        anchorPath: string
        kind: string
        wrapperClass: string
        innerClass: string
      }[]
    }

    assert.ok(collected.paragraphs.length > 0, '应渲染出译文段落')

    const first = collected.paragraphs[0]
    // 外层 wrapper 类名（DESIGN §12.1）
    assert.ok(
      first.wrapperClass?.includes('immersive-translate-target-translation-block-wrapper') ||
        first.wrapperClass?.includes('immersive-translate-target-translation-inline-wrapper'),
      `外层类名不符：${first.wrapperClass}`,
    )
    // 内层 inner 类名
    assert.ok(
      first.innerClass.includes('immersive-translate-target-inner'),
      `内层类名不符：${first.innerClass}`,
    )
    // 内容
    assert.ok(first.translationText.length > 0, '译文不应为空')

    await page.close()
  })

  it('仅译文模式（translation）设置 imt-state=translation', async () => {
    assert.ok(browser)
    const page: Page = await browser.newPage()
    await interceptTranslations(page)
    await page.goto(`${server!.url}/article.html`, { waitUntil: 'domcontentloaded' })
    await new Promise((resolve) => setTimeout(resolve, 800))

    // 通过 popup 切换模式
    const response = (await sendFromPopup(
      browser,
      'toggle:mode',
      { mode: 'translation' },
      await targetPageId(browser),
    )) as { ok?: boolean }
    assert.ok(response?.ok, '切换模式应成功')

    await new Promise((resolve) => setTimeout(resolve, 500))

    const mode = await page.evaluate(() =>
      document.documentElement.getAttribute('imt-state'),
    )
    assert.equal(mode, 'translation', `imt-state 应为 translation，实际 ${mode}`)

    await page.close()
  })
})
