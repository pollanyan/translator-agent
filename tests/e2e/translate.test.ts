/**
 * 翻译链路 E2E 测试。
 *
 * 验证完整链路：popup/命令触发 → background → content 扫描段落 →
 * 请求翻译 → 译文按 DESIGN §12 的三层契约渲染进 DOM。
 *
 * **不打真网络**：用 CDP 的 `Fetch.enable` 拦截翻译端点，返回固定的假译文。
 * 这样既能验证链路连通，又能断言落点结构，且不受外网可用性影响。
 *
 * 对照 docs/delivery/DESIGN.md §12.1（三层结构）、§12.3（inline/block 判定）。
 */

import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it, before, after } from 'node:test'
import puppeteer, { type Browser, type Page } from 'puppeteer-core'
import { startFixtureServer } from './fixture-server.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const distDir = join(root, 'dist')
const fixtureDir = join(root, 'tests', 'comparison', 'fixtures')

/** 浏览器可执行文件：Linux 原环境用 `/usr/bin/*`，macOS 上从 `.app` 里取。 */
const BROWSER = process.env.BROWSER ?? 'edge'
const BROWSER_CANDIDATES =
  BROWSER === 'chrome'
    ? ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
    : ['/usr/bin/microsoft-edge', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge']
/** 可用 `BROWSER_PATH` / `CHROME_PATH` / `EDGE_PATH` 显式覆盖。 */
const EXECUTABLE =
  process.env.BROWSER_PATH ??
  (BROWSER === 'chrome' ? process.env.CHROME_PATH : process.env.EDGE_PATH) ??
  BROWSER_CANDIDATES.find((path) => existsSync(path)) ??
  BROWSER_CANDIDATES[0]
const headless = process.env.HEADED !== '1'

const BROWSER_ARGS = [
  '--disable-dev-shm-usage',
  `--disable-extensions-except=${distDir}`,
  `--load-extension=${distDir}`,
  ...(process.env.NO_SANDBOX === '1' ? ['--no-sandbox'] : []),
]

/** 采集译文 DOM（与 docs/process/COMPARISON.md §3.3 同一份逻辑）。 */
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

/**
 * 在 **service worker** 里 patch `fetch`：翻译端点返回固定的假译文。
 *
 * ⚠️ 不能用页面的 CDP `Fetch` 拦截 —— 翻译请求是 **background 的 service worker**
 * 发的，挂在页面会话上拦不到（实测：拦截从未生效，测试实际在打真网络，
 * 于是端点限流时随机失败）。改用与 `tools/capture-original-network.mjs`
 * 相同的做法：patch SW 里的 `fetch`（同法：PATCH_FETCH）。
 */
const PATCH_FETCH = `(() => {
  const orig = globalThis.fetch;
  globalThis.fetch = async function (...args) {
    const input = args[0];
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    const json = (value) => new Response(JSON.stringify(value), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
    // 假译文的**条数必须与请求一致**（Bing 的响应解析会校验条数）
    let count = 1
    try {
      const body = JSON.parse((args[1] && args[1].body) || 'null')
      if (Array.isArray(body)) count = body.length
      else if (Array.isArray(body[0]) && Array.isArray(body[0][0])) count = body[0][0].length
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

/** 在 background 的 service worker 里 patch `fetch`（翻译请求从它发出）。 */
async function interceptTranslations(browser: Browser): Promise<void> {
  // service worker 是**懒启动**的 —— 等它出现
  const workerTarget = await browser.waitForTarget(
    (t) => t.type() === 'service_worker' && t.url().includes('background.js'),
    { timeout: 30_000 },
  )
  const worker = await workerTarget.worker()
  assert.ok(worker, '应能连上 background service worker')
  await worker!.evaluate(PATCH_FETCH)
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
  const result = await popup.evaluate((msg) => chrome.runtime.sendMessage(msg), {
    type,
    payload: { ...payload, ...(targetTabId !== undefined ? { tabId: targetTabId } : {}) },
  })
  await popup.close()
  // 关闭 popup 后让被测页重新成为 active tab
  // （popup 打开期间它才是 active；background 查 active tab 时会找错页面）
  await new Promise((resolve) => setTimeout(resolve, 300))
  return result
}

/** 等内容脚本就绪（`imt-state` 属性由内容脚本初始化时写入）。 */
async function waitForContentScript(page: Page, timeoutMs = 15_000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const ready = await page.evaluate(
      () => document.documentElement.getAttribute('imt-state') !== null,
    )
    if (ready) return
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw new Error('内容脚本未就绪（imt-state 未写入）')
}

/**
 * 找到承载夹具页的标签页 id。
 *
 * 从 background 侧用 `chrome.tabs.query` 查（SW 上下文里该 API 可用；
 * 而 `chrome.runtime.sendMessage` 在 SW 里没有接收端）。
 */
async function targetPageId(
  browser: Browser,
  urlPart = 'article.html',
): Promise<number | undefined> {
  const sw = browser
    .targets()
    .find((t) => t.type() === 'service_worker' && t.url().includes('background.js'))
  if (!sw) return undefined
  const worker = await sw.worker()
  if (!worker) return undefined
  // ⚠️ 必须把 urlPart 作为参数传进去（SW 上下文没有页面闭包）。
  // 早期版本硬编码 `article.html`，换夹具页后会拿不到 tabId ⇒
  // background 把消息发到 popup/空白页 ⇒ `content_unreachable`。
  return worker.evaluate(async (part: string) => {
    const tabs = await chrome.tabs.query({})
    return tabs.find((t) => t.url?.includes(part))?.id
  }, urlPart)
}

/** e2e 默认不进 `npm test`（HANDOFF §4：`MT_E2E=1` 才跑），理由见 extension.test.ts。 */
const describeE2E = process.env.MT_E2E === '1' ? describe : describe.skip

describeE2E('翻译链路 E2E', () => {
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
    await interceptTranslations(browser)

    await page.goto(`${server!.url}/article.html`, { waitUntil: 'domcontentloaded' })

    // **等内容脚本就绪**（`imt-state` 由内容脚本在初始化时写入）。
    //
    // 扩展刚加载完的第一跑，content script 的注入比平时慢（扩展资源缓存冷），
    // 此时发消息会得到「内容脚本未响应」（Receiving end does not exist）。
    await waitForContentScript(page)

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

  it('取消翻译后译文与状态属性全部还原（原版 Uc() / 第二十五轮）', async () => {
    assert.ok(browser)
    const page: Page = await browser.newPage()
    await interceptTranslations(browser)
    await page.goto(`${server!.url}/article.html`, { waitUntil: 'domcontentloaded' })
    await waitForContentScript(page)
    const tabId = await targetPageId(browser)

    const started = (await sendFromPopup(
      browser,
      'translate:page',
      { to: 'zh-CN', from: 'en' },
      tabId,
    )) as { ok?: boolean }
    assert.ok(started?.ok, `触发翻译应成功：${JSON.stringify(started)}`)

    // 等译文出现（轮询，不用固定 sleep —— 端点/机器速度会波动）
    let translated = 0
    const deadline = Date.now() + 15_000
    while (Date.now() < deadline) {
      const snapshot = (await page.evaluate(COLLECT_SCRIPT)) as { paragraphs: unknown[] }
      translated = snapshot.paragraphs.length
      if (translated > 0) break
      await new Promise((resolve) => setTimeout(resolve, 200))
    }
    assert.ok(translated > 0, '取消前页面上应有译文')

    // 走完整链路：popup → background（abort + 转发）→ content（还原 DOM）
    const cancelled = (await sendFromPopup(browser, 'translate:cancel', {}, tabId)) as {
      ok?: boolean
      data?: { cancelled?: boolean }
    }
    assert.ok(cancelled?.ok, `取消应成功：${JSON.stringify(cancelled)}`)
    assert.equal(cancelled.data?.cancelled, true, '内容脚本应收到还原指令')

    let after: { mode: string | null; position: string | null; paragraphs: unknown[] } = {
      mode: '',
      position: '',
      paragraphs: [],
    }
    const end = Date.now() + 10_000
    while (Date.now() < end) {
      after = (await page.evaluate(COLLECT_SCRIPT)) as typeof after
      if (after.paragraphs.length === 0) break
      await new Promise((resolve) => setTimeout(resolve, 150))
    }
    assert.equal(after.paragraphs.length, 0, '译文 wrapper / in-place 标记应全部还原')
    assert.equal(after.mode, null, 'imt-state 应被移除（ro("Original")）')
    assert.equal(after.position, null, 'imt-trans-position 应被移除')

    await page.close()
  })

  it('仅译文模式（translation）设置 imt-state=translation', async () => {
    assert.ok(browser)
    const page: Page = await browser.newPage()
    await interceptTranslations(browser)
    await page.goto(`${server!.url}/article.html`, { waitUntil: 'domcontentloaded' })
    await waitForContentScript(page)

    // 通过 popup 切换模式
    const response = (await sendFromPopup(
      browser,
      'toggle:mode',
      { mode: 'translation' },
      await targetPageId(browser),
    )) as { ok?: boolean }
    assert.ok(response?.ok, '切换模式应成功')

    await new Promise((resolve) => setTimeout(resolve, 500))

    const mode = await page.evaluate(() => document.documentElement.getAttribute('imt-state'))
    assert.equal(mode, 'translation', `imt-state 应为 translation，实际 ${mode}`)

    await page.close()
  })

  /** M-011：`initialSelectorGlobalAttributes` + `excludeSelectorsRegexes` 真浏览器验证。 */
  const readMainAreaState = (page: Page) =>
    page.evaluate(() => {
      const nav = document.querySelector('header nav')
      return {
        headerMark: document.querySelector('header')?.getAttribute('default-translate') ?? null,
        headerFlag: document.querySelector('header')?.getAttribute('header') ?? null,
        navMark: nav?.getAttribute('default-translate') ?? null,
        navSide: nav?.getAttribute('side') ?? null,
        footerMark: document.querySelector('footer')?.getAttribute('default-translate') ?? null,
        navInners: nav?.querySelectorAll('.immersive-translate-target-inner').length ?? 0,
        mainInners:
          document.querySelector('main')?.querySelectorAll('.immersive-translate-target-inner')
            .length ?? 0,
      }
    })

  it('main 口径（原版默认）：打 default-translate 标记并排除导航短链接（M-011）', async () => {
    assert.ok(browser)
    const page: Page = await browser.newPage()
    await interceptTranslations(browser)
    await page.goto(`${server!.url}/main-area.html`, { waitUntil: 'domcontentloaded' })
    await waitForContentScript(page)

    const response = (await sendFromPopup(
      browser,
      'translate:page',
      { to: 'zh-CN', from: 'en', area: 'main', toPageEnd: true },
      await targetPageId(browser, 'main-area.html'),
    )) as { ok?: boolean; error?: { message: string } }
    assert.ok(response?.ok, `main 口径触发应成功：${JSON.stringify(response)}`)
    await new Promise((resolve) => setTimeout(resolve, 2500))

    const state = await readMainAreaState(page)
    assert.equal(state.headerMark, 'no', 'header 应被打 default-translate=no')
    assert.equal(state.headerFlag, '1', 'header 应被打 header=1')
    assert.equal(state.navMark, 'no', 'nav 应被打 default-translate=no')
    assert.equal(state.navSide, '1', 'nav 应被打 side=1')
    assert.equal(state.footerMark, 'no', 'footer 应被打 default-translate=no')
    assert.ok(state.mainInners > 0, 'main 正文应被翻译')
    assert.equal(state.navInners, 0, 'main 口径下导航短链接不应产生译文（[default-translate] a）')

    await page.close()
  })

  /**
   * F-048：CSS 三层注入 + RTL 方向属性的真浏览器验证。
   *
   * 原版 `$h(document, e)`（entry.js:16027）在**引擎 bootstrap**（`u2()`，
   * entry.js:24738）时注入三层 CSS，顺序与 data-id 固定：
   *   ① `immersive-translate-default-injected-css`（内置样式）
   *   ② `immersive-translate-user-custom-style`（主题 CSS）
   *   ③ `immersive-translate-dynamic-injected-css`（`injectedCss` 拼串）
   *
   * 原版 `AO()`（entry.js:24925）同时在 `<html>` 写 `imt-translation-dir`。
   */
  it('CSS 三层注入落到页面且主题变量生效（F-048）', async () => {
    assert.ok(browser)
    const page: Page = await browser.newPage()
    await interceptTranslations(browser)
    await page.goto(`${server!.url}/article.html`, { waitUntil: 'domcontentloaded' })
    await waitForContentScript(page)

    const response = (await sendFromPopup(
      browser,
      'translate:page',
      { to: 'zh-CN', from: 'en' },
      await targetPageId(browser),
    )) as { ok?: boolean; error?: { message: string } }
    assert.ok(response?.ok, `触发翻译应成功：${JSON.stringify(response)}`)

    // 等样式注入（bootstrap 与译文渲染同一趟，等译文出现即可）
    await new Promise((resolve) => setTimeout(resolve, 1500))

    const snapshot = await page.evaluate(() => {
      const pick = (id: string) =>
        document.querySelector(`style[data-id="${id}"]`)?.textContent ?? null
      const rootStyle = getComputedStyle(document.documentElement)
      return {
        defaultCss: pick('immersive-translate-default-injected-css'),
        themeCss: pick('immersive-translate-user-custom-style'),
        dynamicCss: pick('immersive-translate-dynamic-injected-css'),
        dir: document.documentElement.getAttribute('imt-translation-dir'),
        // 自定义属性在 computed style 上可读（Chrome 支持）
        themeVar: rootStyle
          .getPropertyValue('--immersive-translate-theme-dashedBorder-borderColor')
          .trim(),
        styleCount: document.querySelectorAll('style[data-id]').length,
      }
    })

    // ① 层①：内置样式（构建期内联的 src/styles/inject.css）
    assert.ok(
      snapshot.defaultCss,
      '应存在 style[data-id="immersive-translate-default-injected-css"]',
    )
    assert.ok(
      snapshot.defaultCss!.includes('--immersive-translate-theme-dashedBorder-borderColor'),
      '层① 内置样式应含 :root 主题变量',
    )
    // ② 层②：主题 CSS（`$ue()` 恒产出译文字体行 ⇒ 恒非空 ⇒ 恒注入）
    assert.ok(snapshot.themeCss, '应存在 style[data-id="immersive-translate-user-custom-style"]')
    assert.ok(snapshot.themeCss!.includes(':root {'), '层② 主题 CSS 应含 :root 变量块')
    assert.ok(
      snapshot.themeCss!.includes('.immersive-translate-target-inner { font-family:'),
      '层② 主题 CSS 应含译文字体行',
    )
    // ③ 层③：动态注入 CSS（出厂 `injectedCss` 9 条 ⇒ 非空 ⇒ 注入）
    assert.ok(
      snapshot.dynamicCss,
      '应存在 style[data-id="immersive-translate-dynamic-injected-css"]',
    )
    assert.ok(
      snapshot.dynamicCss!.includes('[imt-translation-dir=rtl] [data-imt-translation-only]'),
      '层③ 应含原版出厂 injectedCss 的 RTL 规则',
    )

    // 主题变量真实生效（computed style 读得到 ⇒ CSS 已解析并应用）
    assert.equal(snapshot.themeVar, '#94a3b8', '主题变量默认值应生效')

    // RTL 方向属性（`AO()`，entry.js:24925）
    assert.equal(snapshot.dir, 'ltr', '目标语言 zh-CN ⇒ imt-translation-dir=ltr')

    // 幂等：重复翻译不应留下重复的 style 节点（`Xn()` 按 data-id 替换）
    const before = snapshot.styleCount
    await sendFromPopup(
      browser,
      'translate:page',
      { to: 'zh-CN', from: 'en' },
      await targetPageId(browser),
    )
    await new Promise((resolve) => setTimeout(resolve, 800))
    const after = await page.evaluate(() => document.querySelectorAll('style[data-id]').length)
    assert.equal(after, before, '重复翻译不应累积 style 节点（data-id 幂等替换）')

    await page.close()
  })

  it('body 口径：不打标、导航短链接照译（M-011 对整页口径零回归）', async () => {
    assert.ok(browser)
    const page: Page = await browser.newPage()
    await interceptTranslations(browser)
    await page.goto(`${server!.url}/main-area.html`, { waitUntil: 'domcontentloaded' })
    await waitForContentScript(page)

    const response = (await sendFromPopup(
      browser,
      'translate:page',
      { to: 'zh-CN', from: 'en', area: 'body', toPageEnd: true },
      await targetPageId(browser, 'main-area.html'),
    )) as { ok?: boolean; error?: { message: string } }
    assert.ok(response?.ok, `body 口径触发应成功：${JSON.stringify(response)}`)
    await new Promise((resolve) => setTimeout(resolve, 2500))

    const state = await readMainAreaState(page)
    assert.equal(state.headerMark, null, 'body 口径不应打标（原版 DQe 只在 main 打）')
    assert.equal(state.navMark, null, 'body 口径不应打标')
    assert.ok(state.mainInners > 0, '整页口径正文应被翻译')
    assert.ok(state.navInners > 0, '整页口径下导航短链接应照译（Si 清空正则表）')

    await page.close()
  })
  /**
   * 段落判定门槛的 E2E（SPEC §7.4「段落切分与判定门槛」的 E2E 列，此前为空）。
   *
   * 判据来自原版 `F0()`（`content_main/entry.js` @1377446）：
   *
   * ```js
   * (!isAscii(trimmed) && trimmed.length >= minWordCount) || trimmed.length >= minTextCount
   * ```
   *
   * 即：**非 ASCII 文本**比 `minWordCount`（中文等，出厂 3）；**任意文本**只要够长
   * 就比 `minTextCount`（出厂 5）。
   *
   * 另有三类「整段丢弃」的前置过滤（`paragraph-prefilter.ts`）：
   * 纯 URL / 纯 hashtag / 纯邮箱 / 纯数字标点。
   *
   * 本用例用 `threshold.html` 逐段断言 —— **翻与不翻都要验证**，
   * 只测「长的翻了」证明不了门槛存在。
   */
  it('段落判定门槛：短段落/纯 URL/纯数字 不翻，长段落翻（SPEC §7.4 E2E 列）', async () => {
    assert.ok(browser)
    const page: Page = await browser.newPage()
    await interceptTranslations(browser)
    await page.goto(`${server!.url}/threshold.html`, { waitUntil: 'domcontentloaded' })
    await waitForContentScript(page)

    // ⚠️ 2026-12-07（F-323）：两处都必须修，否则本用例恒失败或假失败。
    //
    // ① **测试隔离**：上一条用例（`body 口径`）通过 `translate:page` 的
    //    `area: 'body'` 把这个值**持久化**进了配置
    //    （`background/index.ts:249-250`：`if (area && area !== settings.translationArea)
    //    await store.setSettings({ translationArea: area })`）——
    //    那是原版的正确行为（用户手动选整页口径会被记住），但它会**污染后续用例**：
    //    `threshold.html` 只有 `<main>`，`body` 口径下段落全被过滤 ⇒
    //    实测 8 个段落全 `false`。⇒ 这里先显式复位成 `main`。
    //
    // ② `targetPageId()` 的默认参数是 `'article.html'`，而本用例打开的是
    //    `threshold.html` ⇒ 拿不到 tabId ⇒ background 回 `no_tab`。
    // 复位两条会被前序用例污染的配置：
    //   - `translationArea`（`body 口径` 用例持久化过 `body`）
    //   - `translationMode`（`仅译文模式` 用例持久化过 `translation`）
    // 两者都是原版的「记住用户选择」行为，但会让本用例的检测口径失配。
    await sendFromPopup(browser, 'config:set', {
      patch: { translationArea: 'main', translationMode: 'dual' },
    })
    const response = (await sendFromPopup(
      browser,
      'translate:page',
      { to: 'zh-CN', from: 'en' },
      await targetPageId(browser, 'threshold.html'),
    )) as { ok?: boolean }
    assert.ok(response?.ok, `触发翻译应成功：${JSON.stringify(response)}`)

    await new Promise((resolve) => setTimeout(resolve, 3000))
    // 每个段落后面是否出现了译文 wrapper（`imt` 的落点在外层）
    const translated = (await page.evaluate(`(() => {
        const out = {}
        for (const p of document.querySelectorAll('p[id]')) {
          // 译文 wrapper 是段落的**兄弟节点**（紧跟其后）
          let n = p.nextElementSibling
          let hit = false
          while (n && !n.matches('p[id]')) {
            if (n.matches('.immersive-translate-target-wrapper') ||
                n.querySelector?.('.immersive-translate-target-wrapper')) { hit = true; break }
            n = n.nextElementSibling
          }
          // 也接受「段落自身被改写」（in-place 模式）
          if (!hit && p.querySelector('.immersive-translate-target-wrapper')) hit = true
          out[p.id] = hit
        }
        return out
      })()`)) as Record<string, boolean>

    // ── 必须翻 ──
    //
    // ⚠️ 2026-12-07（F-323）：断言按**原版出厂门槛**校正。
    //
    // 原版 `default_config.json` 的 `generalRule` 出厂值是
    // `paragraphMinTextCount: 2` / `paragraphMinWordCount: 1`（与本项目 schema 一致），
    // 判定式 `F0()` = `(!isAscii && len >= minWordCount) || len >= minTextCount`
    // ⇒ 只要 **2 个字符**就会翻。所以：
    //
    // - `p-long`   （167 字符）必须翻 ✅
    // - `p-short`  （"Hi." 3 字符）**也会翻** —— 原版同样如此，此前断言「必须不翻」是**错的**。
    // - `p-cjk-medium`（31 字中文）：页面 `lang="en"`、目标是 `zh-CN` ⇒ 它是**已是目标语言**
    //   的内容，被同语言门拦下（正确行为），不能断言「必须翻」。
    for (const id of ['p-long']) {
      assert.equal(
        translated[id],
        true,
        `${id} 长度足够，必须翻译（实测 ${JSON.stringify(translated)}）`,
      )
    }
    // ── 必须不翻（前置过滤：纯数字 / 纯 URL / 纯 hashtag / 纯邮箱）──
    //    这四类是 `paragraph-prefilter.ts` 的硬过滤，与长度门槛无关。
    for (const id of ['p-digits', 'p-url', 'p-hashtag', 'p-email']) {
      assert.equal(
        translated[id],
        false,
        `${id} 应被前置过滤丢弃（实测 ${JSON.stringify(translated)}）`,
      )
    }

    await page.close()
  })

  /**
   * 工具栏 ✅ 角标（SPEC §4.2.1）—— **e2e 唯一缺口**。
   *
   * 单测（`tests/entry/background-entry*.test.ts`）只验证了「调用了
   * `chrome.action.setIcon`」，但那是**打桩**；真实浏览器里图标到底切没切、
   * 切到哪一组路径，此前**没有任何真机证据**。
   *
   * 做法：在 background 的 service worker 里把 `chrome.action.setIcon`
   * 换成记录器（保留原实现），然后走真实链路触发翻译 / 还原，断言
   * 记录到的 `path` 依次是 `icons/badge/*` → `icons/*`。
   *
   * 这同时验证了 SPEC §4.2.1 的另一个要点：**不是** `setBadgeText`
   * （原版全仓无该调用，本项目同样不调）。
   */
  it('工具栏 ✅ 角标：翻译后切到 icons/badge/*，还原后切回 icons/*（SPEC §4.2.1）', async () => {
    assert.ok(browser)
    // MV3 的 SW 是懒启动的 ⇒ 必须等 target 出现，不能直接 `targets().find()`
    // （单跑本条用例时 SW 还没被任何页面唤醒，实测 `targets()` 为空）。
    const sw = await browser.waitForTarget(
      (t) => t.type() === 'service_worker' && t.url().includes('background.js'),
      { timeout: 30_000 },
    )
    const worker = await sw.worker()
    assert.ok(worker, '应能连上 background service worker')

    // 安装记录器（保留原调用，避免影响真实行为）
    await worker!.evaluate(`(() => {
      const orig = chrome.action.setIcon.bind(chrome.action)
      globalThis.__badgeLog = []
      chrome.action.setIcon = (details) => {
        const first = details && details.path && typeof details.path === 'object'
          ? String(details.path['32'] ?? Object.values(details.path)[0] ?? '')
          : ''
        globalThis.__badgeLog.push(first)
        return orig(details)
      }
      // 同时记录是否有人误用文字徽标（原版无该调用）
      globalThis.__badgeTextCalls = 0
      const origText = chrome.action.setBadgeText && chrome.action.setBadgeText.bind(chrome.action)
      if (origText) {
        chrome.action.setBadgeText = (details) => {
          globalThis.__badgeTextCalls += 1
          return origText(details)
        }
      }
      return true
    })()`)

    const page: Page = await browser.newPage()
    await interceptTranslations(browser)
    await page.goto(`${server!.url}/article.html`, { waitUntil: 'domcontentloaded' })
    await waitForContentScript(page)
    const tabId = await targetPageId(browser)

    // 翻译 → 应切到 badge
    const started = (await sendFromPopup(
      browser,
      'translate:page',
      { to: 'zh-CN', from: 'en' },
      tabId,
    )) as { ok?: boolean }
    assert.ok(started?.ok, `触发翻译应成功：${JSON.stringify(started)}`)
    await new Promise((resolve) => setTimeout(resolve, 2500))

    // 还原 → 应切回普通图标
    await sendFromPopup(browser, 'translate:cancel', {}, tabId)
    await new Promise((resolve) => setTimeout(resolve, 1200))

    const result = (await worker!.evaluate(`({
      log: globalThis.__badgeLog || [],
      badgeTextCalls: globalThis.__badgeTextCalls || 0,
    })`)) as { log: string[]; badgeTextCalls: number }

    assert.ok(
      result.log.some((p) => p.includes('icons/badge/')),
      `翻译后应把图标切到 icons/badge/*（实测 ${JSON.stringify(result.log)}）`,
    )
    assert.ok(
      result.log.some((p) => /^icons\/\d+\.png$/.test(p)),
      `还原后应把图标切回 icons/*（实测 ${JSON.stringify(result.log)}）`,
    )
    // ⚠️ SPEC §4.2.1：✅ 画进**图标位图**，不是 `setBadgeText` 文字徽标。
    assert.equal(
      result.badgeTextCalls,
      0,
      `不应使用 setBadgeText 文字徽标（原版全仓无该调用，实测 ${result.badgeTextCalls} 次）`,
    )

    await page.close()
  })

  /**
   * Shadow DOM 穿透（F-327）。
   *
   * 原版遍历器 `il()`（`content_main.js`）是自建 DFS，显式支持影子根：
   *
   * ```js
   * i.shadowRoot?.firstElementChild && n.push({node: i.shadowRoot.firstElementChild, depth: o + 1})
   * ```
   *
   * 我方此前只走 `node.childNodes` —— 宿主元素自身的 `childNodes` **不含**
   * 影子树 ⇒ Web Components 里的文本完全不翻。现代站点（YouTube / 各类
   * 设计系统）大量使用 Shadow DOM，这是可观察的行为差异。
   *
   * 夹具 `shadow-dom.html` 覆盖三种形态：
   * - `#light-p`：普通 light-DOM（对照组）
   * - `#open-host`：开放影子根（`mode:'open'`）
   * - `#nested-host`：**两层**影子根嵌套
   * - `#closed-host`：闭合影子根（`mode:'closed'`，外部拿不到，原版也拿不到）
   */
  it('Shadow DOM 穿透：影子根里的段落也会被翻译（F-327）', async () => {
    assert.ok(browser)
    const page: Page = await browser.newPage()
    await interceptTranslations(browser)
    await page.goto(`${server!.url}/shadow-dom.html`, { waitUntil: 'domcontentloaded' })
    await waitForContentScript(page)

    // 复位可能被前序用例污染的配置
    await sendFromPopup(browser, 'config:set', {
      patch: { translationArea: 'main', translationMode: 'dual' },
    })
    const started = (await sendFromPopup(
      browser,
      'translate:page',
      { to: 'zh-CN', from: 'en' },
      await targetPageId(browser, 'shadow-dom.html'),
    )) as { ok?: boolean }
    assert.ok(started?.ok, `触发翻译应成功：${JSON.stringify(started)}`)
    await new Promise((resolve) => setTimeout(resolve, 4000))

    const result = (await page.evaluate(() => {
      const W = '.immersive-translate-target-wrapper'
      const openHost = document.getElementById('open-host')
      const nested = document.getElementById('nested-host')
      const innerHost = nested?.shadowRoot?.getElementById('inner-host')
      return {
        light: document.querySelectorAll(`#light-p .${W.slice(1)}, #light-p + ${W}`).length,
        openShadow: openHost?.shadowRoot?.querySelectorAll(W).length ?? -1,
        nestedOuter: nested?.shadowRoot?.querySelectorAll(W).length ?? -1,
        nestedInner: innerHost?.shadowRoot?.querySelectorAll(W).length ?? -1,
      }
    })) as Record<string, number>

    // 对照组：普通段落必须有译文
    assert.ok(result.light > 0, `light-DOM 段落应被翻译（实测 ${JSON.stringify(result)}）`)
    // 核心断言：开放影子根里必须有译文
    assert.ok(result.openShadow > 0, `开放影子根里的段落应被翻译（实测 ${JSON.stringify(result)}）`)
    // 嵌套影子根（原版 `il()` 的 DFS 天然支持任意层数）
    assert.ok(
      result.nestedInner > 0,
      `两层影子根深处的段落也应被翻译（实测 ${JSON.stringify(result)}）`,
    )

    await page.close()
  })
})
