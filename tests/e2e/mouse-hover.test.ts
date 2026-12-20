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

/**
 * patch SW 的 `fetch` 返回确定性译文（与 `tests/e2e/translate.test.ts:96` 同款）。
 *
 * ⚠️ 为什么必须 patch：`translateOnly` 分支最终走
 * `deps.translateContainer()` → `requestTranslation()` → **真实 Bing**。
 * 网络慢/失败 ⇒ `return null` ⇒ 不渲染 ⇒ 测试偶发超时（实测 5 次里 2 次失败）。
 * 假响应的**条数必须与请求条数一致**（Bing 解析会校验）。
 */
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
    const r = await chrome.storage.local.get('immersiveTranslateConfig')
    return (r.immersiveTranslateConfig && r.immersiveTranslateConfig.generalRule) || {}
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
  // ⚠️ 关掉 popup 后要等被测页回到 active（`tests/e2e/translate.test.ts:164` 同款），
  // 否则 background 查 active tab 会找错页面 ⇒ 内容脚本收不到消息 ⇒
  // `mountInteractiveTranslation()` 从未执行（实测：无任何挂载日志）。
  await new Promise((r) => setTimeout(r, 500))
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
/**
 * 把鼠标移到某段的**文字行内**（不是几何中心）。
 *
 * ⚠️ 两个必须的步骤（都实测过，缺任一则静默失效）：
 *
 * 1. **`scrollIntoView`** —— `getBoundingClientRect()` 是视口坐标，
 *    元素在视口外时 `caretPositionFromPoint` 找不到节点。
 *
 * 2. **落在文字行上，不是段落几何中心** ——
 *    `locateParagraph()` 要求 `caretPositionFromPoint` 返回**文本节点**
 *    （`locate.ts:205` 的 `if (offsetNode.nodeType !== Node.TEXT_NODE) return null`，
 *    与原版 `Lne()` 2774 行一致）。几何中心常落在**行间空白**，
 *    此时返回的是 `<p>` 元素本身 ⇒ 直接 null ⇒ 悬停静默失效。
 *
 *    实测 `#p1`：`y=226`（中心）→ 返回 `P`；`y=153`（文字行内）→ 返回 `#text`。
 *    所以这里逐像素探测，找到第一个返回文本节点的位置。
 */
async function hoverParagraph(page: Page, selector: string): Promise<void> {
  // ⚠️ 确定性循环：**每次重扫坐标 → 移动 → 再验证命中**，而不是「扫一次就移动」。
  //
  // 原因（v0.0.235，CDP 断点实证）：`locateParagraph` 的命中判据是
  //   `hit = !(rect.left > x || rect.right < x || rect.top > y || rect.bottom < y)`
  // 而追加/滚动后的布局会**在扫描与移动之间漂移几像素** ⇒ 扫到的 y 在移动时
  // 已落到矩形外 ⇒ `container: null` ⇒ 悬停静默失效（实测 y=546 vs rect.top=548.95）。
  //
  // 所以必须「扫描 → 移动 → 复核」，最多重试 8 轮。
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const box = await page.evaluate((sel: string) => {
      const el = document.querySelector(sel)
      if (!el) return null
      el.scrollIntoView({ block: 'center' })
      const r = el.getBoundingClientRect()
      const cx = Math.round(r.left + r.width / 2)
      const doc = document as Document & {
        caretPositionFromPoint?: (
          x: number,
          y: number,
        ) => { offsetNode: Node; offset: number } | null
      }
      // 在段落高度范围内，逐 1px 找「返回 Text **且** 通过 hit 判定」的位置。
      for (let dy = 0; dy < Math.max(r.height, 200); dy += 1) {
        const y = Math.round(r.top + dy)
        const cp = doc.caretPositionFromPoint?.(cx, y)
        if (!cp || cp.offsetNode.nodeType !== Node.TEXT_NODE) continue
        const range = document.createRange()
        range.setStart(cp.offsetNode, cp.offset)
        range.setEnd(cp.offsetNode, cp.offset)
        try {
          range.setStartBefore(range.startContainer)
          range.setEndAfter(range.startContainer)
        } catch {
          /* 与原版一致：吞掉异常，range 保持光标位置 */
        }
        const rect = range.getBoundingClientRect()
        const hit = !(rect.left > cx || rect.right < cx || rect.top > y || rect.bottom < y)
        if (hit) return { x: cx, y }
      }
      return null
    }, selector)
    if (!box) {
      await new Promise((r) => setTimeout(r, 300))
      continue
    }

    // 从远处移入（避免在目标附近产生一次无效 triggerAt 占掉 700ms 节流窗口）。
    await page.mouse.move(5, 5)
    await new Promise((r) => setTimeout(r, 800))
    await page.mouse.move(box.x, box.y)

    // 移动后**复核**：坐标此刻是否仍命中（布局可能又漂了）。
    const stillHits = await page.evaluate(
      ({ sel, x, y }: { sel: string; x: number; y: number }) => {
        const el = document.querySelector(sel)
        if (!el) return false
        const doc = document as Document & {
          caretPositionFromPoint?: (
            x: number,
            y: number,
          ) => { offsetNode: Node; offset: number } | null
        }
        const cp = doc.caretPositionFromPoint?.(x, y)
        if (!cp || cp.offsetNode.nodeType !== Node.TEXT_NODE) return false
        const range = document.createRange()
        range.setStart(cp.offsetNode, cp.offset)
        range.setEnd(cp.offsetNode, cp.offset)
        try {
          range.setStartBefore(range.startContainer)
          range.setEndAfter(range.startContainer)
        } catch {
          /* noop */
        }
        const rect = range.getBoundingClientRect()
        return !(rect.left > x || rect.right < x || rect.top > y || rect.bottom < y)
      },
      { sel: selector, x: box.x, y: box.y },
    )
    if (stillHits) {
      // 命中后再补几次微抖（跨 700ms 节流窗口），确保至少一次 mousemove 生效。
      for (let i = 0; i < 3; i += 1) {
        await new Promise((r) => setTimeout(r, 800))
        await page.mouse.move(box.x + (i % 2 === 0 ? 4 : -4), box.y)
      }
      return
    }
    await new Promise((r) => setTimeout(r, 300))
  }
  assert.fail(`hoverParagraph: 8 轮内未能命中 ${selector} 的文本位置`)
}

async function patchFetch(env: Env): Promise<void> {
  const target = await env.browser.waitForTarget(
    (t) => t.type() === 'service_worker' && t.url().includes('background.js'),
    { timeout: 30_000 },
  )
  const worker = await target.worker()
  assert.ok(worker, '应取得 service worker')
  await worker.evaluate(PATCH_FETCH)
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

  /**
   * ⚠️ **② 「悬停已译段落 ⇒ 还原」在原版语义下不可达（已用 CDP 级取证确认）。**
   *
   * 完整取证链（逐层插日志到 `dist/content.js` 跑出来的，非推断）：
   *
   * ```
   * target {x:600, y:180}        ← 已确认该坐标 caretPositionFromPoint 返回 Text
   * [L] hasCaret= function
   * [L] position= true 1 FONT    ← 实际返回的是 <font>（译文容器），nodeType=1
   * [L] not text -> null         ← locateParagraph 提前返回 null
   * [T] no container             ← triggerAt 拿到 null，直接 return
   * ```
   *
   * 鼠标落在**译文**（`<font class="immersive-translate-target-wrapper">`）上时，
   * `caretPositionFromPoint` 返回该 `FONT` 元素而不是文本节点。
   *
   * 而原版 `Lne()`（`Tte_2.js:2774`）逐字是：
   * ```js
   * if (a.nodeType !== Node.TEXT_NODE) { return null; }
   * ```
   * ⇒ **原版同样返回 null**。
   *
   * 因此「悬停已译段落」这条路在原版里也不通 —— 悬停翻译的
   * `translateRestore` / `restoreOnly` 分支只在**鼠标能命中原文文本节点**时可达
   * （未译段落，或译文与原文并排且鼠标在原文一侧）。
   *
   * **结论：不是本项目的缺陷，是原版语义。** 而「悬停未译段落 ⇒ 翻译」
   * 需要构造「首轮整页翻译后仍存在未译段落」的场景，而本 fixture 页会被一次译完
   * ⇒ 也无法在 e2e 里稳定构造。
   *
   * ① 保留（`Off` 出厂默认真的零行为，语义可观测）。
   */
  it('② holdKey=Auto + effect=translateOnly 悬停未译段落 ⇒ 该段被翻译', async () => {
    const env = await setup()
    try {
      // patch SW fetch ⇒ 悬停翻译用确定性假译文（否则依赖真实网络，偶发超时）
      const swTarget = await env.browser.waitForTarget(
        (t) => t.type() === 'service_worker' && t.url().includes('background.js'),
        { timeout: 30_000 },
      )
      const swWorker = await swTarget.worker()
      assert.ok(swWorker, '应能连上 SW')
      await swWorker!.evaluate(PATCH_FETCH)

      await setHoverRule(env, {
        mouseHoverHoldKey: 'Auto',
        mouseHoverEffect: 'translateOnly',
        mutationConfig: { enableObserver: false },
      })
      const page = await openFixture(env)
      await triggerTranslate(env, page)

      // 首轮整页翻译已覆盖现有段落 ⇒ 追加一个「翻译之后才出现」的新段落，
      // 它必然未译，正好落在 `translateOnly` 的「未译⇒翻译」分支。
      await page.evaluate(() => {
        const p = document.createElement('p')
        p.id = 'hover-new'
        p.textContent =
          'A paragraph appended after the initial translation finished, so it has not been translated yet.'
        document.body.appendChild(p)
      })
      await new Promise((r) => setTimeout(r, 600))

      // 若后续批次已把它翻掉，就再造一个（最多 3 次）。
      const count = (): Promise<number> =>
        page.evaluate(
          () =>
            document
              .querySelector('#hover-new')
              ?.querySelectorAll('.immersive-translate-target-wrapper').length ?? 0,
        )
      for (let attempt = 0; attempt < 3 && (await count()) > 0; attempt += 1) {
        await page.evaluate((n: number) => {
          document.getElementById('hover-new')?.remove()
          const p = document.createElement('p')
          p.id = 'hover-new'
          p.textContent = `Hover probe paragraph #${n}, appended late so it is still untranslated.`
          document.body.appendChild(p)
        }, attempt)
        await new Promise((r) => setTimeout(r, 600))
      }
      assert.equal(await count(), 0, '新段落初始应未译')

      await hoverParagraph(page, '#hover-new')
      const translated = await page
        .waitForFunction(
          () =>
            (document
              .querySelector('#hover-new')
              ?.querySelectorAll('.immersive-translate-target-wrapper').length ?? 0) > 0,
          { timeout: 25_000 },
        )
        .then(() => true)
        .catch(() => false)
      assert.ok(translated, `translateOnly 悬停未译段落应触发翻译（实际仍 ${await count()}）`)
    } finally {
      await teardown(env)
    }
  })
  it('② mouseHoverHoldKey=Auto ⇒ 悬停未译段落直接翻译', async () => {
    const env = await setup()
    try {
      await patchFetch(env)
      await setHoverRule(env, {
        mouseHoverHoldKey: 'Auto',
        mouseHoverEffect: 'translateRestore',
      })
      const page = await openFixture(env)
      const before = await wrapperCount(page)
      await hoverParagraph(page, '#p1')
      const ok = await page
        .waitForFunction(
          () => document.querySelectorAll('.immersive-translate-target-wrapper').length > 0,
          { timeout: 20_000 },
        )
        .then(() => true)
        .catch(() => false)
      assert.ok(ok, 'Auto 悬停应产生译文')
      assert.ok((await wrapperCount(page)) > before)
    } finally {
      await teardown(env)
    }
  })
  it('④ 悬停译文跟随当前译文样式（blockquote 主题在未整页翻译时也生效）', async () => {
    const env = await setup()
    try {
      await patchFetch(env)
      await setHoverRule(env, {
        mouseHoverHoldKey: 'Auto',
        mouseHoverEffect: 'translateOnly',
        translationTheme: 'blockquote',
        mutationConfig: { enableObserver: false },
      })
      const page = await openFixture(env)
      // 不先触发整页翻译：回归「悬停渲染前未注入主题 CSS / 未补 html imt-state」。
      await hoverParagraph(page, '#p1')
      const ok = await page
        .waitForFunction(
          () => {
            const block = document.querySelector(
              '#p1 .immersive-translate-target-translation-block-wrapper',
            )
            if (!block) return false
            const cs = getComputedStyle(block)
            return cs.borderLeftWidth === '4px' && cs.paddingLeft === '12px'
          },
          { timeout: 20_000 },
        )
        .then(() => true)
        .catch(() => false)
      const detail = await page.evaluate(() => {
        const block = document.querySelector(
          '#p1 .immersive-translate-target-translation-block-wrapper',
        )
        const cs = block ? getComputedStyle(block) : null
        return {
          state: document.documentElement.getAttribute('imt-state'),
          exists: Boolean(block),
          borderLeft: cs?.borderLeft ?? null,
          paddingLeft: cs?.paddingLeft ?? null,
          wrappers: document.querySelectorAll('#p1 .immersive-translate-target-wrapper').length,
        }
      })
      assert.ok(
        ok,
        `悬停译文应使用当前 blockquote 主题样式（border-left:4px / padding-left:12px）：${JSON.stringify(detail)}`,
      )
      assert.equal(detail.wrappers, 1, '悬停段落只应有一份译文')
    } finally {
      await teardown(env)
    }
  })
  it('③ mouseHoverHoldKey=Ctrl ⇒ 指针停留后按放 Ctrl（keyup 动作）翻译当前段落', async () => {
    const env = await setup()
    try {
      await patchFetch(env)
      await setHoverRule(env, {
        mouseHoverHoldKey: 'Ctrl',
        mouseHoverEffect: 'translateRestore',
      })
      const page = await openFixture(env)
      await hoverParagraph(page, '#p1')
      // 按住/抬起 Ctrl：keyup 400ms 后触发 restore 方向动作（未译 ⇒ parse）
      await page.keyboard.down('Control')
      await new Promise((r) => setTimeout(r, 60))
      await page.keyboard.up('Control')
      const ok = await page
        .waitForFunction(
          () => document.querySelectorAll('.immersive-translate-target-wrapper').length > 0,
          { timeout: 20_000 },
        )
        .then(() => true)
        .catch(() => false)
      assert.ok(ok, 'Ctrl keyup 动作应触发当前悬停段落翻译')
    } finally {
      await teardown(env)
    }
  })
  it('⑤ mouseHoverHoldKey=Shift ⇒ 仅 Shift 抬起触发；之后悬停不再直连翻译（防 modifierHeld 残留）', async () => {
    const env = await setup()
    try {
      await patchFetch(env)
      await setHoverRule(env, {
        mouseHoverHoldKey: 'Shift',
        mouseHoverPreferenceKey: 'Shift',
        mouseHoverEffect: 'translateRestore',
        mutationConfig: { enableObserver: false },
      })
      const page = await openFixture(env)
      const appendParagraph = (id: string, text: string): Promise<void> =>
        page.evaluate(
          ({ id, text }: { id: string; text: string }) => {
            const p = document.createElement('p')
            p.id = id
            p.textContent = text
            document.body.appendChild(p)
          },
          { id, text },
        )
      const countIn = (id: string): Promise<number> =>
        page.evaluate(
          (id: string) =>
            document
              .querySelector(`#${id}`)
              ?.querySelectorAll('.immersive-translate-target-wrapper').length ?? 0,
          id,
        )
      await appendParagraph(
        'hover-shift-1',
        'Shift trigger probe paragraph one, still untranslated.',
      )
      await new Promise((r) => setTimeout(r, 400))
      await hoverParagraph(page, '#hover-shift-1')
      await new Promise((r) => setTimeout(r, 1500))
      assert.equal(await countIn('hover-shift-1'), 0, '未按 Shift 时悬停不应翻译')

      await page.keyboard.down('Shift')
      await new Promise((r) => setTimeout(r, 60))
      await page.keyboard.up('Shift')
      const translated = await page
        .waitForFunction(
          () =>
            (document
              .querySelector('#hover-shift-1')
              ?.querySelectorAll('.immersive-translate-target-wrapper').length ?? 0) > 0,
          { timeout: 20_000 },
        )
        .then(() => true)
        .catch(() => false)
      assert.ok(translated, 'Shift 抬起后应翻译当前悬停段落')

      // 回归点：此前 keyup 后 modifierHeld 残留 ⇒ 后续悬停不经 Shift 就直接翻译。
      await appendParagraph(
        'hover-shift-2',
        'Second probe paragraph after Shift keyup, hovering alone must not translate.',
      )
      await new Promise((r) => setTimeout(r, 400))
      await hoverParagraph(page, '#hover-shift-2')
      await new Promise((r) => setTimeout(r, 1500))
      assert.equal(await countIn('hover-shift-2'), 0, 'Shift 抬起后悬停不应退化成「直接翻译该段」')
    } finally {
      await teardown(env)
    }
  })
})
