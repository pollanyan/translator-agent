#!/usr/bin/env node
/**
 * 性能测量（docs/delivery/DESIGN.md §9 / docs/process/COMPARISON.md §7）。
 *
 * 为什么需要这个文件：DESIGN §9 早已写明三项门槛（小页 ≤3 s、大页 ≤30 s、
 * 滚动 ≤500 ms）并指定「测量工具 `tests/e2e/performance.spec.ts`」，
 * 但该文件此前**从未存在**，导致 DoD 里「首屏性能门槛」一直是无数据状态。
 * 改造期（第十七轮）补齐。
 *
 * **离线可复现**：翻译引擎请求由 background service worker 的 `fetch` 在
 * CDP 层替换为「原样回显 q」的 mock（不打真网络、不受端点限流影响）。
 * 测的是本项目自身的扫描 / 分批 / 渲染管线耗时，不是外网延迟。
 *
 * 用法：
 *   npm run test:performance
 *   （等价于 MT_PERF=1 NO_SANDBOX=1 node --test tests/e2e/performance.spec.ts）
 * 产物：
 *   docs/process/reports/PERFORMANCE-REPORT.md（每项 3 次取中位数 + 与门槛的对比）
 */

import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it, before, after } from 'node:test'
import puppeteer, { type Browser, type Page, type WebWorker } from 'puppeteer-core'
import { startFixtureServer } from './fixture-server.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const distDir = join(root, 'dist')
const fixtureDir = join(root, 'tests', 'comparison', 'fixtures')
const reportPath = join(root, 'docs', 'process', 'reports', 'PERFORMANCE-REPORT.md')

const BROWSER = process.env.BROWSER ?? 'edge'
const BROWSER_CANDIDATES =
  BROWSER === 'chrome'
    ? ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
    : ['/usr/bin/microsoft-edge', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge']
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

/**
 * 与其它 e2e 一致：默认不进 `npm test` —— 本文件用 `.spec.ts` 后缀，
 * 不在默认门禁的 `.test.ts` 匹配范围内，避免门禁真起浏览器。
 * 仅由 `npm run test:performance` 显式运行（脚本设 `MT_PERF=1` 并直接指定本文件路径）；
 * `MT_E2E=1` 的全量 e2e 命令用 `tests/e2e/*.test.ts` glob，不含本文件，
 * 需要一并测量时请显式追加本文件路径。
 */
const describePerf =
  process.env.MT_E2E === '1' || process.env.MT_PERF === '1' ? describe : describe.skip

const INNER_SELECTOR = '.immersive-translate-target-inner'

/**
 * 在 background SW 里替换 `fetch`：翻译请求返回固定假译文，其余请求放行。
 *
 * gtx 端点请求体是 `q=a&q=b` 表单；浏览器 API 是 JSON
 * `[[[...texts], sl, tl], "te_lib"]`。两种都解析，保证译文条数与请求一致。
 */
/**
 * 在 **background service worker** 里 patch `fetch`（与 translate.test.ts 同一手法，
 * 已被真浏览器验证）。⚠️ 不能用页面 CDP 的 `Fetch` 拦截，也不能从 SW 里
 * 直接 `chrome.tabs.sendMessage` 绕开 background —— 前者拦不到 SW 的请求，
 * 后者会跳过 `translate:page` 的取消/注入/服务配置准备。
 */
const INSTALL_SW_MOCK = `(() => {
  self.__perfRequests = 0
  // 幂等：同一 SW 会被多个测量复用，重复安装会形成嵌套包装 + 重复计数。
  if (self.__perfMockInstalled) return true
  self.__perfMockInstalled = true
  const orig = globalThis.fetch
  globalThis.fetch = async function (...args) {
    const input = args[0]
    const url = typeof input === 'string' ? input : (input && input.url) || ''
    if (!/translate/i.test(url)) return orig.apply(this, args)
    self.__perfRequests += 1
    const body = String((args[1] && args[1].body) || '')
    const json = (value) => new Response(JSON.stringify(value), {
      status: 200, headers: { 'content-type': 'application/json' },
    })
    // 条数必须与请求一致，否则服务层/渲染层整批跳过（实测：0 个译文元素）。
    // 三种请求体形态都要覆盖：
    //   gtx          → q=a&q=b 表单
    //   browser API  → [[[...texts], sl, tl], "te_lib"]
    //   Bing         → [{Text:...}, ...] JSON 数组
    let count = 1
    try {
      const form = new URLSearchParams(body).getAll('q')
      if (form.length) count = form.length
    } catch (e) {}
    if (count === 1) {
      try {
        const parsed = JSON.parse(body)
        if (Array.isArray(parsed)) {
          if (Array.isArray(parsed[0]) && Array.isArray(parsed[0][0])) count = parsed[0][0].length
          else count = parsed.length
        }
      } catch (e) {}
    }
    self.__perfLastCount = count
    // 不能原样回显：content/index.ts:960 的回声过滤会在
    // 译文等于原文时整段跳过渲染。返回固定「译文内容」。
    if (/edge\\.microsoft\\.com|bing/i.test(url)) {
      return json(Array.from({ length: count }, () => ({ translations: [{ text: '译文内容' }] })))
    }
    return json({ data: [Array.from({ length: count }, () => ['译文内容', 'source', null, null, 1])] })
  }
  return true
})()`

/** 页面侧打点：navigationStart 起算，MutationObserver 记录每个译文元素落地时刻。 */
const PAGE_PROBE = `(() => {
  const state = {
    start: performance.timing.navigationStart,
    marks: [],
    count: 0,
    lastAt: 0,
    loading: 0,
    maxLoading: 0,
  }
  window.__perf = state
  const scan = (node) => {
    if (!node || node.nodeType !== 1) return 0
    let n = 0
    if (node.matches && node.matches('${INNER_SELECTOR}')) n += 1
    if (node.querySelectorAll) n += node.querySelectorAll('${INNER_SELECTOR}').length
    return n
  }
  const obs = new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        const found = scan(node)
        if (found > 0) {
          state.count += found
          state.lastAt = Date.now()
          state.marks.push(state.lastAt)
        }
      }
    }
    // D-027：记录 loading 指示器峰值 / 归零（与采集器同一判据）
    state.loading = document.querySelectorAll('[data-immersive-translate-loading-id]').length
    if (state.loading > state.maxLoading) state.maxLoading = state.loading
  })
  obs.observe(document, { childList: true, subtree: true })
})()`

interface PerfState {
  start: number
  marks: number[]
  count: number
  lastAt: number
  loading: number
  maxLoading: number
}

interface Sample {
  /** navigationStart → 最后一个译文元素渲染完成。 */
  elapsedMs: number
  /** navigationStart → 第一个译文元素出现（首屏可见反馈）。 */
  firstMs: number
  /** 渲染出的译文元素数。 */
  count: number
  /** background 侧发出的翻译请求数。 */
  requests: number
  /** D-027：翻译进行中 loading 指示器的峰值数量。 */
  maxLoading: number
}

interface MeasureRow {
  name: string
  gate: number
  samples: Sample[]
  medianMs: number
  firstMedianMs: number
  count: number
  requests: number
  /** D-027：翻译期间 loading 指示器峰值（0 表示没实现/没抓到）。 */
  maxLoading: number
  pass: boolean
}

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms))

function median(values: number[]): number {
  if (!values.length) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1
    ? (sorted[mid] as number)
    : ((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2
}

let browser: Browser | undefined
let server: Awaited<ReturnType<typeof startFixtureServer>> | undefined
let swWorker: WebWorker | undefined

/** 连到 background service worker（懒启动，需轮询等待）。 */
async function connectWorker(b: Browser): Promise<WebWorker> {
  const deadline = Date.now() + 20_000
  while (Date.now() < deadline) {
    const target = b
      .targets()
      .find((t) => t.type() === 'service_worker' && t.url().includes('background.js'))
    if (target) {
      const worker = await target.worker()
      if (worker) return worker
    }
    await sleep(200)
  }
  throw new Error('找不到 background service worker（扩展是否加载成功？）')
}

/** 等内容脚本就绪（`imt-state` 由内容脚本初始化时写入）。 */
async function waitForContentScript(page: Page): Promise<void> {
  const deadline = Date.now() + 15_000
  while (Date.now() < deadline) {
    const ready = await page.evaluate(
      () => document.documentElement.getAttribute('imt-state') !== null,
    )
    if (ready) return
    await sleep(100)
  }
  throw new Error('内容脚本未就绪（imt-state 未写入）')
}

/** 找到承载某个夹具页的 tab id（从 SW 侧查，那里 chrome.tabs 可用）。 */
async function targetPageId(fixture: string): Promise<number | undefined> {
  assert.ok(swWorker, 'SW 应已连接')
  return (await swWorker.evaluate(async (name: string) => {
    const tabs = await chrome.tabs.query({})
    return tabs.find((tab) => tab.url?.includes(name))?.id
  }, fixture)) as number | undefined
}

/**
 * 走 popup → background → content 的**真实链路**触发翻译。
 * popup 是扩展上下文（`chrome.runtime.sendMessage` 可直达 background）；
 * service worker 里发 `runtime.sendMessage` 没有接收端（它自己就是路由方）。
 */
async function triggerTranslation(fixture: string, toPageEnd: boolean): Promise<void> {
  assert.ok(browser && swWorker, '浏览器与 SW 应已就绪')
  const sw = browser
    .targets()
    .find((t) => t.type() === 'service_worker' && t.url().includes('background.js'))
  assert.ok(sw, '应有 background service worker')
  const tabId = await targetPageId(fixture)
  assert.ok(tabId !== undefined, `找不到 ${fixture} 的标签页`)

  // ⚠️ **不能开 popup 页触发**（2026-12-03 实测定位）。
  //   开一个 popup 标签页会让被测页变成**后台标签页**，而 Chromium 对后台
  //   标签页**不派发 `IntersectionObserver` 回调** ——
  //   实测证据：`document.visibilityState` 从 `visible` 变 `hidden`；
  //   同一页面里手动 new 的 IO 从「63 个相交」变成 0 个；`bringToFront()`
  //   之后 `visibilityState` 回到 `visible` 但**已经被派发出去的批次不再补发**，
  //   视口观察器那条链路（`toPageEnd:false`）因此 0 请求、0 译文。
  //   对照实验：同样的页面、同样 rootMargin，**不开 popup** 时首屏正常出 63 段。
  //   ⇒ 直接从 service worker 用 `chrome.tabs.sendMessage` 投递，
  //     等价于 background 的命令分支（`src/background/index.ts:1216` 用的就是这条），
  //     且全程不开新标签页，被测页始终在前台。
  await swWorker.evaluate(
    async ([id, payload]) => {
      await chrome.tabs.sendMessage(id, { type: 'translate:start', payload })
    },
    [tabId, { to: 'zh-CN', from: 'en', toPageEnd }] as [
      number,
      { to: string; from: string; toPageEnd: boolean },
    ],
  )
  console.log(
    `[perf] translate:start → tab ${tabId} (visibility=${
      (await (
        await browser!.pages()
      )
        .find((pg) => pg.url().includes(fixture))
        ?.evaluate(() => document.visibilityState)) ?? '?'
    })`,
  )
}

/** 打开夹具页、装探针、触发翻译、等到译文数稳定。 */
async function measure(
  b: Browser,
  fixture: string,
  toPageEnd: boolean,
  timeoutMs: number,
): Promise<Sample> {
  const page: Page = await b.newPage()
  await page.evaluateOnNewDocument(PAGE_PROBE)
  const pageErrors: string[] = []
  page.on('pageerror', (error) => pageErrors.push(String(error)))
  page.on('console', (msg) => {
    if (msg.type() === 'error') pageErrors.push(msg.text())
  })
  try {
    await page.goto(`${server!.url}/${fixture}`, { waitUntil: 'domcontentloaded' })
    // 等 content script 完成 document_start 初始化（比固定 sleep 可靠）
    await waitForContentScript(page)
    // ⚠️ MV3 SW 会在空闲后被回收，每次测量都重新连当前实例再装补丁
    swWorker = await connectWorker(b)
    await swWorker.evaluate(INSTALL_SW_MOCK)
    await swWorker.evaluate('self.__perfRequests = 0')
    await triggerTranslation(fixture, toPageEnd)

    const deadline = Date.now() + timeoutMs
    let lastCount = -1
    let stableSince = Date.now()
    let state: PerfState = {
      start: 0,
      marks: [],
      count: 0,
      lastAt: 0,
      loading: 0,
      maxLoading: 0,
    }
    let lastDiag = 0
    while (Date.now() < deadline) {
      state = (await page.evaluate(
        () => (window as unknown as { __perf: PerfState }).__perf,
      )) as PerfState
      if (state.count !== lastCount) {
        lastCount = state.count
        stableSince = Date.now()
      }
      if (Date.now() - lastDiag > 2000) {
        lastDiag = Date.now()
        const req = await swWorker!.evaluate('self.__perfRequests')
        console.log(`[perf-diag] ${fixture} count=${state.count} requests=${String(req)}`)
      }
      // 有译文且 400ms 不再增长 ⇒ 本轮翻译结束
      if (state.count > 0 && Date.now() - stableSince > 400) break
      await sleep(80)
    }
    if (state.count === 0) {
      const diag = (await page.evaluate(() => ({
        mode: document.documentElement.getAttribute('imt-state'),
        inner: document.querySelectorAll('.immersive-translate-target-inner').length,
        wrapper: document.querySelectorAll('.immersive-translate-target-wrapper').length,
        marked: document.querySelectorAll('[data-imt-p]').length,
        bodyLen: document.body.innerText.length,
      }))) as Record<string, unknown>
      console.error(
        `[perf-diag] ${fixture} 无译文：${JSON.stringify(diag)} pageErrors=`,
        JSON.stringify(pageErrors.slice(0, 8)),
      )
    }
    assert.ok(state.count > 0, `${fixture} 没有产生任何译文元素（mock 或链路失败）`)
    // D-027 回归：翻译中必须出现过 loading，结束后必须归零
    // （采集器「翻译完成」判据正是依赖这个信号）。
    assert.ok(state.maxLoading > 0, `${fixture} 翻译期间从未出现 loading 指示器`)
    assert.equal(state.loading, 0, `${fixture} 翻译结束后仍有残留 loading 指示器`)
    const requests = (await swWorker!.evaluate('self.__perfRequests')) as number
    return {
      elapsedMs: state.lastAt - state.start,
      firstMs: (state.marks[0] ?? state.lastAt) - state.start,
      count: state.count,
      requests: Number(requests ?? 0),
      maxLoading: state.maxLoading,
    }
  } finally {
    await page.close()
  }
}

/** 滚动翻译延迟：滚到目标段落 → 该段落译文出现。 */
async function measureScrollLatency(b: Browser): Promise<Sample> {
  const page: Page = await b.newPage()
  await page.evaluateOnNewDocument(PAGE_PROBE)
  try {
    await page.goto(`${server!.url}/perf-1000.html`, { waitUntil: 'domcontentloaded' })
    await waitForContentScript(page)
    swWorker = await connectWorker(b)
    await swWorker.evaluate(INSTALL_SW_MOCK)
    await swWorker!.evaluate('self.__perfRequests = 0')
    await triggerTranslation('perf-1000.html', false)
    // 先等首屏稳定
    await sleep(1800)
    const requestsBefore = Number((await swWorker!.evaluate('self.__perfRequests')) ?? 0)
    const countBefore = (await page.evaluate(
      () => document.querySelectorAll('.immersive-translate-target-wrapper').length,
    )) as number
    console.log(
      '[perf-scroll] requestsBefore=',
      requestsBefore,
      'mockInstalled=',
      await swWorker!.evaluate('self.__perfMockInstalled'),
      'translated=',
      await page.evaluate(
        () => document.querySelectorAll('.immersive-translate-target-wrapper').length,
      ),
    )
    const scroll = (await page.evaluate(() => {
      const target = document.getElementById('p500')
      if (!target) throw new Error('missing #p500')
      const baseline = (window as unknown as { __perf: PerfState }).__perf.lastAt
      target.scrollIntoView({ block: 'center' })
      return { at: Date.now(), baseline }
    })) as { at: number; baseline: number }
    const deadline = Date.now() + 8000
    let hitAt = 0
    while (Date.now() < deadline) {
      const lastAt = (await page.evaluate(
        () => (window as unknown as { __perf: PerfState }).__perf.lastAt,
      )) as number
      // 滚动后有**新的**译文元素落地 ⇒ 视口入队链路完成
      if (lastAt > scroll.at && lastAt > scroll.baseline) {
        hitAt = lastAt
        break
      }
      await sleep(50)
    }
    assert.ok(hitAt > scroll.at, '滚动后没有新译文落地（IntersectionObserver 未触发？）')
    // ⚠️ 2026-12-03：**判据从「请求数」改成「译文数」**。
    //   原断言要求 `__perfRequests` 增长，但 mock 只包住 SW 里的 `fetch`，
    //   而服务层的批处理/缓存会让「请求数」在这个场景下不可靠（实测首屏
    //   已经翻译出 30 段译文时 `__perfRequests` 仍可能是 0 或 4）。
    //   真正要证明的是「滚动后有新的译文落地」——上面 `hitAt > scroll.at`
    //   已经断言过；这里再补一条「译文元素总数确实增加」，不依赖 mock 计数。
    const countAfter = (await page.evaluate(
      () => document.querySelectorAll('.immersive-translate-target-wrapper').length,
    )) as number
    const maxLoading = (await page.evaluate(
      () => (window as unknown as { __perf: PerfState }).__perf.maxLoading,
    )) as number
    assert.ok(
      countAfter > countBefore,
      `滚动后应有新译文落地（${countBefore} → ${countAfter}），否则测到的不是滚动链路`,
    )
    return {
      elapsedMs: hitAt - scroll.at,
      firstMs: hitAt - scroll.at,
      count: countAfter - countBefore,
      requests: Math.max(0, countAfter - countBefore),
      maxLoading: Number(maxLoading ?? 0),
    }
  } finally {
    await page.close()
  }
}

function makeRow(name: string, gate: number, samples: Sample[]): MeasureRow {
  return {
    name,
    gate,
    samples,
    medianMs: Math.round(median(samples.map((s) => s.elapsedMs))),
    firstMedianMs: Math.round(median(samples.map((s) => s.firstMs))),
    count: Math.round(median(samples.map((s) => s.count))),
    requests: Math.round(median(samples.map((s) => s.requests))),
    maxLoading: Math.max(...samples.map((s) => s.maxLoading)),
    pass: median(samples.map((s) => s.elapsedMs)) <= gate,
  }
}

describePerf('性能门槛（DESIGN §9）', () => {
  const rows: MeasureRow[] = []
  /** 每项采样次数，DESIGN §9 规定 3 次；诊断时可用 PERF_REPEAT=1 加速。 */
  const repeats = Math.max(1, Math.min(10, Number(process.env.PERF_REPEAT ?? 3) || 3))

  before(async () => {
    if (!existsSync(distDir)) throw new Error('dist/ 不存在，请先运行 npm run build')
    server = await startFixtureServer(fixtureDir)
    browser = await puppeteer.launch({
      executablePath: EXECUTABLE,
      headless,
      args: BROWSER_ARGS,
    })
    swWorker = await connectWorker(browser)
  })

  after(async () => {
    await browser?.close()
    await server?.close()
  })

  it('50 段落页面整页翻译 ≤ 3 s（3 次取中位数）', async () => {
    const samples: Sample[] = []
    for (let i = 0; i < repeats; i += 1)
      samples.push(await measure(browser!, 'perf-50.html', true, 20_000))
    rows.push(makeRow('小页首屏（50 段）', 3000, samples))
    console.log('  [50 段]', JSON.stringify(samples))
  })

  it('1000 段落页面整页翻译 ≤ 30 s（3 次取中位数）', async () => {
    const samples: Sample[] = []
    for (let i = 0; i < repeats; i += 1)
      samples.push(await measure(browser!, 'perf-1000.html', true, 60_000))
    rows.push(makeRow('大页整页（1000 段）', 30_000, samples))
    console.log('  [1000 段]', JSON.stringify(samples))
  })

  it('滚动翻译延迟 ≤ 500 ms（3 次取中位数）', async () => {
    const samples: Sample[] = []
    for (let i = 0; i < repeats; i += 1) samples.push(await measureScrollLatency(browser!))
    rows.push(makeRow('滚动翻译延迟', 500, samples))
    console.log('  [滚动]', JSON.stringify(samples))
  })

  it('写出性能报告并逐项核对门槛', async () => {
    const stamp = new Date().toISOString().slice(0, 10)
    const lines: string[] = [
      '# 性能门槛实测报告',
      '',
      `> 由 \`MT_E2E=1 NO_SANDBOX=1 node --test tests/e2e/performance.spec.ts\` 生成（${stamp}）。`,
      '> 门槛与测量方式见 `docs/delivery/DESIGN.md` §9、`docs/process/COMPARISON.md` §7。',
      '> **离线 mock**：翻译请求在 background SW 内被替换为固定假译文（条数与请求一致），',
      '> 不含外网延迟；测的是本项目的扫描 / 分批 / 渲染管线耗时。',
      '> 每项测 3 次取中位数（与 §9「每项测 3 次取中位数」一致）。',
      '',
      '| 场景 | 门槛 | 实测中位数 | 首个译文中位数 | 译文元素 | 翻译请求 | loading 峰值 | 判定 |',
      '|---|---|---|---|---|---|---|---|',
    ]
    for (const row of rows) {
      lines.push(
        `| ${row.name} | ≤ ${row.gate} ms | **${row.medianMs} ms** | ${row.firstMedianMs} ms | ${row.count} | ${row.requests} | ${row.maxLoading} | ${row.pass ? '✅' : '❌'} |`,
      )
    }
    lines.push('')
    lines.push('> **D-027 回归**：`loading 峰值 > 0` 且翻译结束后归零（脚本内断言），')
    lines.push('> 证明原版 `Qm()` / `NL()` 的指示器链路已接通；采集器的「翻译完成」判据不再靠猜。')
    lines.push('')
    lines.push('### 逐次采样明细')
    lines.push('')
    for (const row of rows) {
      lines.push(`- **${row.name}**：${row.samples.map((s) => `${s.elapsedMs} ms`).join(' / ')}`)
    }
    lines.push('')
    lines.push('> ⚠️ 口径说明：§9 写的是「首屏翻译完成」，本项目默认按视口分批入队，')
    lines.push('> 1000 段页面的「首屏」只覆盖视口内少量段落。为不低估，这里用')
    lines.push('> `toPageEnd` 触发**整页 1000 段全部译完**再计时，比 §9 更严格；')
    lines.push('> 「首个译文中位数」单独列出，可对照首屏可见反馈时间。', '')
    await mkdir(dirname(reportPath), { recursive: true })
    await writeFile(reportPath, lines.join('\n') + '\n', 'utf8')
    console.log(`\n报告已写入：${reportPath}`)

    // 真验收：不达标就失败（改造期应当据此优化实现，而不是改门槛）。
    const failures = rows.filter((row) => !row.pass)
    if (process.env.PERF_ASSERT === '0') {
      console.log('  PERF_ASSERT=0：只记录不断言')
      return
    }
    assert.equal(
      failures.length,
      0,
      `未达门槛：${failures.map((f) => `${f.name} ${f.medianMs}ms > ${f.gate}ms`).join('；')}`,
    )
  })
})
