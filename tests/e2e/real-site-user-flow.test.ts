/**
 * 真实站点用户行为 E2E（真浏览器 + 真网络）。
 *
 * 与 `user-flow.test.ts` 的区别：那一套用本地夹具 + SW `fetch` 打桩返回固定译文，
 * 只能证明「链路通」；本套**不打任何网络桩**，对用户点名的三个线上站点按真实操作走：
 *
 * - 设置页真实点击启用划词翻译 + 鼠标悬停翻译；
 * - 网页翻译：真实 action popup 点击 `#mt-translate-button`，等真实服务返回译文；
 * - 划词翻译：真实鼠标拖选 → 点击 Shadow DOM 浮标 → 等真实译文弹窗；
 * - 悬停翻译：真实鼠标移到段落文字上 + 真实按放 Ctrl → 等译文插入并再次按 Ctrl 还原。
 *
 * 三个站点覆盖了三类真实环境差异：
 * - `openai.com`：Cloudflare 挑战（默认 HeadlessEdg UA 会被拦；用普通 Edge UA 后
 *   无头也能通过，且无头窗口 active ⇒ action popup 可真实打开，适配锁屏/无桌面会话的
 *   自动化环境）+ 中文 locale 重定向；
 * - `gpe.wikipedia.org`：段落少、长段落，站点规则命中；
 * - `workbuddy.link`：正文在跨域 iframe 内，坐标要叠加 iframe 偏移、DOM 查询要跨帧。
 *
 * 运行：`MT_E2E=1 NO_SANDBOX=1 node --test --test-concurrency=1 tests/e2e/real-site-user-flow.test.ts`
 * （`npm run test:e2e` 会包含）。默认无头 + 普通 Edge UA（Cloudflare 按无头 UA 拦截）；
 * 需要看真实窗口时用 `HEADED=1`（锁屏/无 GUI 会话下 headed 无法获得 active window，
 * `chrome.action.openPopup()` 会报 `Could not find an active browser window`）。
 */

import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { after, before, describe, it } from 'node:test'
import puppeteer, { type Browser, type Frame, type Page, type WebWorker } from 'puppeteer-core'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const distDir = join(root, 'dist')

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

const REAL_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0'

const ARGS = [
  '--disable-dev-shm-usage',
  `--user-agent=${REAL_UA}`,
  // 去掉自动化指纹（真实用户浏览器没有 webdriver 标记），降低被 Cloudflare
  // 中途拦成「請稍候…」挑战页的概率；不影响用户点击/键盘操作路径。
  '--disable-blink-features=AutomationControlled',
  `--disable-extensions-except=${distDir}`,
  `--load-extension=${distDir}`,
  ...(process.env.NO_SANDBOX === '1' ? ['--no-sandbox'] : []),
]

const SITES = [
  {
    key: 'openai',
    name: 'openai.com/business/learn/',
    url: 'https://openai.com/business/learn/',
  },
  {
    key: 'gpe-wikipedia',
    name: 'gpe.wikipedia.org/wiki/Wikipedia',
    url: 'https://gpe.wikipedia.org/wiki/Wikipedia#cite_note-auto1-2',
  },
  {
    key: 'workbuddy',
    name: 'workbuddy.link 分享页',
    url: 'https://www.workbuddy.link/p/UpyyRYvDkGg3Lxi24OZ0RI?shareId=931fb3d5-dfea-4617-be2e-294069eb52f2',
  },
] as const

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

async function waitUntil<T>(
  fn: () => Promise<T | null | undefined | false>,
  timeoutMs: number,
  intervalMs = 300,
): Promise<T | null> {
  const deadline = Date.now() + timeoutMs
  let last: T | null = null
  while (Date.now() < deadline) {
    try {
      const value = await fn()
      if (value) return value
      last = (value as T | null) ?? last
    } catch {
      // frame 导航中 / 跨域切换时 evaluate 可短暂失败，继续重试
    }
    await sleep(intervalMs)
  }
  return last
}

/** 找正文最多的 frame（workbuddy 正文在跨域 iframe，主 frame 是空壳）。 */
async function findContentFrame(page: Page): Promise<Frame | null> {
  let best: { frame: Frame; len: number } | null = null
  for (const frame of page.frames()) {
    try {
      const len = await frame.evaluate(() => (document.body?.innerText || '').trim().length)
      if (!best || len > best.len) best = { frame, len }
    } catch {
      // 忽略已销毁/导航中的 frame
    }
  }
  return best && best.len > 0 ? best.frame : null
}

/** 内容脚本就绪的 frame（`imt-state` 由 content 初始化写入）。 */
async function waitForContentFrame(page: Page, timeoutMs = 25_000): Promise<Frame> {
  const found = await waitUntil(async () => {
    const frame = await findContentFrame(page)
    if (!frame) return null
    const info = await frame.evaluate(() => ({
      state: document.documentElement.getAttribute('imt-state'),
      len: (document.body?.innerText || '').trim().length,
    }))
    return info.state !== null && info.len >= 40 ? frame : null
  }, timeoutMs)
  assert.ok(found, `内容脚本应在正文最多的 frame 就绪（${page.url()}）`)
  return found
}

/** frame 在主页面视口里的偏移（主 frame 为 0）。 */
async function frameOffset(page: Page, frame: Frame): Promise<{ x: number; y: number }> {
  if (frame === page.mainFrame()) return { x: 0, y: 0 }
  try {
    const handle = await frame.frameElement()
    const box = await handle?.boundingBox()
    return { x: box?.x ?? 0, y: box?.y ?? 0 }
  } catch {
    // 兜底：按 src 找 iframe
    return page.mainFrame().evaluate((srcStart: string) => {
      const iframe = Array.from(document.querySelectorAll('iframe')).find((el) =>
        (el.getAttribute('src') || '').includes(srcStart),
      )
      if (!iframe) return { x: 0, y: 0 }
      const r = iframe.getBoundingClientRect()
      return { x: r.left, y: r.top }
    }, new URL(frame.url()).origin)
  }
}

interface Env {
  browser: Browser
  worker: WebWorker
  extId: string
}

const describeE2E = process.env.MT_E2E === '1' ? describe : describe.skip

let env: Env | undefined

/** 设置页真实鼠标点击开关（与 user-flow.test.ts 同款：走用户点 label）。 */
async function clickSwitch(page: Page, inputId: string): Promise<void> {
  const point = await page.$eval(`#${inputId}`, (el) => {
    const input = el as HTMLInputElement
    const label =
      input.id === 'sel-enable'
        ? document.querySelector<HTMLElement>('label[for="sel-enable"]')
        : input.closest<HTMLElement>('label')
    const target = label ?? input
    target.scrollIntoView({ block: 'center', inline: 'center' })
    const rect = target.getBoundingClientRect()
    return {
      x: rect.left + Math.min(Math.max(rect.width - 12, 8), Math.max(rect.width / 2, 8)),
      y: rect.top + rect.height / 2,
    }
  })
  await page.mouse.click(point.x, point.y)
  await sleep(400)
}

/** 用户操作：打开设置页 → 划词页点开关 → 悬停页点开关。 */
async function enableSelectionAndHover(browser: Browser, extId: string): Promise<void> {
  const options = await browser.newPage()
  await options.goto(`chrome-extension://${extId}/options.html`, {
    waitUntil: 'domcontentloaded',
    timeout: 20_000,
  })
  await options.waitForSelector('#sel-enable', { timeout: 15_000 })
  const selSection = await options.$eval(
    '#sel-enable',
    (el) => el.closest('[data-section]')?.getAttribute('data-section') ?? '',
  )
  if (selSection) {
    await options.evaluate((id: string) => {
      document
        .querySelector<HTMLElement>(`.settings-v2-nav-item[data-section-target="${id}"]`)
        ?.click()
    }, selSection)
    await sleep(250)
  }
  if (!(await options.$eval('#sel-enable', (el) => (el as HTMLInputElement).checked))) {
    await clickSwitch(options, 'sel-enable')
  }
  assert.equal(
    await options.$eval('#sel-enable', (el) => (el as HTMLInputElement).checked),
    true,
    '真实点击后划词开关应开启',
  )

  await options.evaluate(() => {
    document
      .querySelector<HTMLElement>('.settings-v2-nav-item[data-section-target="mouse_hover"]')
      ?.click()
  })
  await sleep(250)
  if (!(await options.$eval('#mh-enable', (el) => (el as HTMLInputElement).checked))) {
    await clickSwitch(options, 'mh-enable')
  }
  assert.equal(
    await options.$eval('#mh-enable', (el) => (el as HTMLInputElement).checked),
    true,
    '真实点击后悬停开关应开启',
  )
  await options.close()
}

/** 打开真实线上页面，处理 Web 挑战/重定向/慢加载，返回就绪的正文 frame。 */
async function openRealSite(browser: Browser, url: string): Promise<{ page: Page; frame: Frame }> {
  let lastError: unknown = null
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const page = await browser.newPage()
    await page.setViewport({ width: 1280, height: 900 })
    await page.bringToFront()
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60_000 })
      const frame = await waitForContentFrame(page, 30_000)
      // 页面在客户端水合期间还会重排；等正文稳定一点再交给用例取坐标。
      await sleep(1800)
      const info = await frame.evaluate(() => ({
        title: document.title,
        len: (document.body?.innerText || '').trim().length,
      }))
      if (info.len >= 80) return { page, frame }
      lastError = new Error(`页面正文过短（title=${info.title}, len=${info.len}）`)
    } catch (e) {
      const diag = await page
        .mainFrame()
        .evaluate(() => ({
          url: location.href,
          title: document.title,
          len: (document.body?.innerText || '').trim().length,
          state: document.documentElement.getAttribute('imt-state'),
        }))
        .catch(() => null)
      lastError = new Error(`${String(e)}（诊断 ${JSON.stringify(diag)}）`)
    }
    await page.close().catch(() => {})
    await sleep(1200 * attempt)
  }
  throw new Error(`无法打开真实站点 ${url}：${String(lastError)}`)
}

/** 打开真实 action popup，真实点击 `#mt-translate-button`。 */
async function clickPopupTranslate(browser: Browser, worker: WebWorker): Promise<void> {
  await worker.evaluate(async () => {
    await chrome.action.openPopup()
  })
  await browser.waitForTarget((t) => t.url().includes('/popup.html'), { timeout: 10_000 })
  const ws = new WebSocket(browser.wsEndpoint())
  await new Promise<void>((res, rej) => {
    ws.onopen = () => res()
    ws.onerror = () => rej(new Error('CDP WebSocket 连接失败'))
  })
  let seq = 0
  const pending = new Map<number, (message: { result?: unknown; error?: unknown }) => void>()
  ws.onmessage = (event) => {
    const msg = JSON.parse(String(event.data)) as { id?: number; result?: unknown; error?: unknown }
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)!(msg)
      pending.delete(msg.id)
    }
  }
  const raw = (method: string, params: Record<string, unknown> = {}, sessionId?: string) =>
    new Promise<Record<string, unknown>>((res, rej) => {
      const id = ++seq
      pending.set(id, (msg) =>
        msg.error
          ? rej(new Error(`${method}: ${JSON.stringify(msg.error)}`))
          : res(msg.result as Record<string, unknown>),
      )
      ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }))
    })
  try {
    const { targetInfos } = (await raw('Target.getTargets')) as {
      targetInfos: Array<{ targetId: string; url: string }>
    }
    const info = targetInfos.find((t) => t.url.includes('/popup.html'))
    assert.ok(info, '应找到 action popup target')
    const { sessionId } = (await raw('Target.attachToTarget', {
      targetId: info.targetId,
      flatten: true,
    })) as { sessionId: string }
    const evaluate = async <T>(expression: string): Promise<T> => {
      const result = (await raw(
        'Runtime.evaluate',
        { expression, returnByValue: true, awaitPromise: true },
        sessionId,
      )) as { result: { value: T } }
      return result.result.value
    }
    // popup 首次渲染/识别 active tab 是异步的：等按钮真正有几何尺寸且可用再点
    // （真机实测：刚 attach 到 popup target 时按钮已存在但 rect 可能还是 0×0，
    // 立即点击会落在 (0,0) 上 ⇒ 用户点「翻译」没反应）。
    // ⚠️ `data-state` 由 `renderPageStatus()`（`loadPageStatus()` 内）写入，而点击
    // 监听器在 `init()` 里更晚才绑定 ⇒ 必须等 `data-state` 出现再点，否则 popup 刚
    // 打开时按钮虽可见、可点，但点击事件还没接上（真机实测偶发点了没反应）。
    let button: { x: number; y: number; disabled: boolean } | null = null
    for (let i = 0; i < 80; i += 1) {
      button = await evaluate<{
        x: number
        y: number
        disabled: boolean
        w: number
        h: number
        state?: string
      } | null>(
        `(() => {
          const el = document.querySelector('#mt-translate-button')
          if (!el) return null
          const r = el.getBoundingClientRect()
          return {
            x: r.left + r.width / 2,
            y: r.top + r.height / 2,
            w: r.width,
            h: r.height,
            disabled: el.disabled,
            state: el.dataset.state || '',
          }
        })()`,
      ).then((b) => (b && b.w > 0 && b.h > 0 && !b.disabled && b.state ? b : null))
      if (button) break
      await sleep(150)
    }
    assert.ok(button, '真实 popup 应渲染可用的 #mt-translate-button')
    for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
      await raw(
        'Input.dispatchMouseEvent',
        {
          type,
          x: button.x,
          y: button.y,
          ...(type === 'mouseMoved' ? {} : { button: 'left', clickCount: 1 }),
        },
        sessionId,
      )
    }
    // 给 popup click handler 把消息发给 background 留出时间，避免立刻关 popup 打断。
    await sleep(500)
  } finally {
    const { targetInfos } = (await raw('Target.getTargets').catch(() => ({
      targetInfos: [],
    }))) as { targetInfos: Array<{ targetId: string; url: string }> }
    const info = targetInfos.find((t) => t.url.includes('/popup.html'))
    if (info) await raw('Target.closeTarget', { targetId: info.targetId }).catch(() => {})
    ws.close()
  }
}

/** 读取某个 frame 里命中标记段落的译文文本（空串表示没有）。 */
async function hoverTranslationText(frame: Frame): Promise<string> {
  return frame.evaluate(() => {
    const el = document.querySelector<HTMLElement>('[data-imt-e2e-hover]')
    const wrapper = el?.querySelector<HTMLElement>('.immersive-translate-target-wrapper')
    return (wrapper?.innerText || wrapper?.textContent || '').trim()
  })
}

describeE2E('真实站点用户路径 E2E（openai / gpe.wikipedia / workbuddy）', () => {
  before(async () => {
    assert.ok(existsSync(distDir), 'dist/ 不存在，请先运行 npm run build')
    const browser = (await puppeteer.launch({
      executablePath: EXECUTABLE,
      // 默认无头：HeadlessEdg UA 会被 OpenAI 的 Cloudflare 拦 ⇒ ARGS 里统一覆盖成
      // 普通 Edge UA；无头窗口才是 active window，action popup 才能真实打开。
      headless: process.env.HEADED === '1' ? false : true,
      args: ARGS,
      ignoreDefaultArgs: ['--enable-automation'],
    })) as Browser
    const target = await browser.waitForTarget(
      (t) => t.type() === 'service_worker' && t.url().includes('background.js'),
      { timeout: 30_000 },
    )
    const worker = await target.worker()
    assert.ok(worker, '应取得 service worker')
    const extId = new URL(target.url()).host
    await enableSelectionAndHover(browser, extId)
    env = { browser, worker, extId }
  })

  after(async () => {
    await env?.browser.close().catch(() => {})
  })

  for (const site of SITES) {
    it(
      `${site.name}：真实 action popup 点击翻译 ⇒ 页面（含跨域 iframe）出现译文`,
      { timeout: 120_000 },
      async () => {
        assert.ok(env)
        const { page, frame } = await openRealSite(env.browser, site.url)
        try {
          await clickPopupTranslate(env.browser, env.worker)
          const translated = await waitUntil(
            async () => {
              const contentFrame = await findContentFrame(page)
              if (!contentFrame) return null
              return contentFrame.evaluate(() => {
                const wrappers = Array.from(
                  document.querySelectorAll<HTMLElement>('.immersive-translate-target-wrapper'),
                )
                const filled = wrappers.filter((w) => (w.innerText || w.textContent || '').trim())
                return filled.length > 0
                  ? {
                      count: filled.length,
                      sample: (filled[0].innerText || filled[0].textContent || '')
                        .trim()
                        .slice(0, 60),
                    }
                  : null
              })
            },
            45_000,
            500,
          )
          assert.ok(translated, `点击 popup 翻译后正文 frame 应出现真实译文（${site.name}）`)
          assert.ok(translated.count > 0 && translated.sample.length > 0)
          const state = await frame.evaluate(() =>
            document.documentElement.getAttribute('imt-state'),
          )
          assert.ok(state && state !== 'original', `翻译后页面状态应离开 original：${state}`)
        } finally {
          await page.close().catch(() => {})
        }
      },
    )

    it(
      `${site.name}：真实悬停段落 + 按 Ctrl ⇒ 该段出现译文，再按 Ctrl 还原`,
      { timeout: 120_000 },
      async () => {
        assert.ok(env)
        const { page, frame } = await openRealSite(env.browser, site.url)
        try {
          const offset = await frameOffset(page, frame)
          // 选一个包含拉丁字母的可见段落；把鼠标落点定位到**文本行内**（caretPositionFromPoint
          // 必须命中文本节点，落在段落几何中心的空白会返回元素节点 ⇒ 悬停定位失败）。
          let found: { text: string; x: number; y: number; original: string } | null = null
          for (let attempt = 1; attempt <= 3 && !found; attempt += 1) {
            const target = await frame.evaluate(() => {
              document
                .querySelectorAll('[data-imt-e2e-hover]')
                .forEach((el) => el.removeAttribute('data-imt-e2e-hover'))
              const candidates = Array.from(
                document.querySelectorAll<HTMLElement>('p, article p, main p'),
              )
                .filter((p) => {
                  // 链接卡片里的 `<p>` 不是正文段落（真实用户悬停的是正文），且鼠标落在
                  // 链接文字上时元素是 `<a>`，悬停翻译不会把它当段落入口。
                  if (p.closest('a')) return false
                  const text = (p.innerText || '').trim()
                  if (text.length < 6) return false
                  const r = p.getBoundingClientRect()
                  return r.width > 80 && r.height > 8
                })
                .sort((a, b) => {
                  const score = (el: HTMLElement): number => {
                    const t = (el.innerText || '').trim()
                    const latin = (t.match(/[A-Za-z]/g) || []).length
                    const cjk = (t.match(/[\u4e00-\u9fff]/g) || []).length
                    // 优先选英文为主、长度适中（且不要整页导航/按钮）
                    return (latin > cjk * 2 ? 1000 : 0) + Math.min(t.length, 160)
                  }
                  return score(b) - score(a)
                })
              const p = candidates[0]
              if (!p) return null
              p.scrollIntoView({ block: 'center', inline: 'center' })
              p.setAttribute('data-imt-e2e-hover', '1')
              return {
                text: (p.innerText || '').trim().slice(0, 60),
                original: (p.innerText || '').trim(),
              }
            })
            if (!target) break
            await sleep(500)
            const point = await frame.evaluate(() => {
              const p = document.querySelector<HTMLElement>('[data-imt-e2e-hover]')
              if (!p) return null
              const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT)
              let node = walker.nextNode() as Text | null
              while (node) {
                const t = node.textContent || ''
                if (/[A-Za-z]{2,}/.test(t) && t.trim().length >= 3) break
                node = walker.nextNode() as Text | null
              }
              if (!node) return null
              const text = node.textContent || ''
              const start = text.search(/[A-Za-z]/)
              if (start < 0) return null
              const range = document.createRange()
              range.setStart(node, start)
              range.setEnd(node, Math.min(start + 18, text.length))
              const rects = range.getClientRects()
              const r = rects[0] ?? range.getBoundingClientRect()
              if (!r || r.width < 2 || r.height < 2) return null
              return {
                x: r.left + Math.min(24, r.width / 2),
                y: r.top + r.height / 2,
                text: text.slice(start, Math.min(start + 18, text.length)),
              }
            })
            if (!point) continue
            const x = point.x + offset.x
            const y = point.y + offset.y
            if (frame !== page.mainFrame()) {
              // 跨域 iframe 需要先获得键盘焦点（真实用户把鼠标移进正文区点击/操作后
              // 再按 Ctrl；否则 Ctrl 的 keydown 只发给顶层空壳文档，悬停不触发）。
              await page.mouse.click(x, y)
              await sleep(120)
              await page.mouse.move(x + 4, y + 1)
            } else {
              await page.mouse.move(x, y)
            }
            await sleep(180)
            await page.keyboard.down('Control')
            await page.keyboard.up('Control')
            const translated = await waitUntil(
              async () => {
                const text = await hoverTranslationText(frame)
                return text ? { text } : null
              },
              20_000,
              400,
            )
            if (translated) {
              found = {
                text: translated.text,
                x,
                y,
                original: target.original,
              }
              break
            }
            // 同一段落改用下一处行内矩形/偏移再试（页面懒加载或坐标有抖动）
            const retryPoints = await frame.evaluate(() => {
              const p = document.querySelector<HTMLElement>('[data-imt-e2e-hover]')
              if (!p) return []
              const r = p.getBoundingClientRect()
              return [
                { x: r.left + Math.min(60, r.width / 2), y: r.top + 8 },
                { x: r.left + Math.min(16, r.width / 2), y: r.top + 8 },
              ]
            })
            for (const rp of retryPoints) {
              await page.mouse.move(rp.x + offset.x, rp.y + offset.y)
              await sleep(150)
              await page.keyboard.down('Control')
              await page.keyboard.up('Control')
              const text = await waitUntil(
                async () => {
                  const t = await hoverTranslationText(frame)
                  return t ? { text: t } : null
                },
                5_000,
                400,
              )
              if (text) {
                found = {
                  text: text.text,
                  x: rp.x + offset.x,
                  y: rp.y + offset.y,
                  original: target.original,
                }
                break
              }
            }
            if (found) break
          }
          assert.ok(found, `悬停段落并按 Ctrl 后应出现译文（${site.name}）`)
          assert.ok(found.text.length > 0)
          assert.match(found.text, /[\u4e00-\u9fffA-Za-z]/, '译文应是非空文本')
          assert.notEqual(found.text, found.original, '译文应与原文不同')

          // 再次按 Ctrl（translateRestore）应还原该段译文 wrapper。
          // 译文插入后段落会重排（坐标会漂）⇒ 每次按前重新取当前标记段落的文字落点。
          let restored = false
          for (let i = 0; i < 3 && !restored; i += 1) {
            const point = await frame
              .evaluate((shift: number) => {
                const p = document.querySelector<HTMLElement>('[data-imt-e2e-hover]')
                if (!p) return null
                const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT)
                let node = walker.nextNode() as Text | null
                while (node) {
                  const t = node.textContent || ''
                  if (/[A-Za-z]{2,}/.test(t) && t.trim().length >= 3) break
                  node = walker.nextNode() as Text | null
                }
                if (!node) return null
                const text = node.textContent || ''
                const start = text.search(/[A-Za-z]/)
                if (start < 0) return null
                const range = document.createRange()
                range.setStart(node, start)
                range.setEnd(node, Math.min(start + 18, text.length))
                const rects = range.getClientRects()
                const r = rects[0] ?? range.getBoundingClientRect()
                if (!r || r.width < 2 || r.height < 2) return null
                return {
                  x: r.left + Math.min(24, r.width / 2) + shift,
                  y: r.top + r.height / 2,
                }
              }, i)
              .catch(() => null)
            if (point) {
              const offset = await frameOffset(page, frame)
              await page.mouse.move(point.x + offset.x, point.y + offset.y)
              await sleep(140)
              await page.keyboard.down('Control')
              await page.keyboard.up('Control')
            }
            restored = Boolean(
              await waitUntil(
                async () => {
                  const text = await hoverTranslationText(frame)
                  return text === '' ? true : null
                },
                4_000,
                300,
              ),
            )
          }
          assert.equal(restored, true, `再次按 Ctrl 应还原悬停译文（${site.name}）`)
        } finally {
          await page.close().catch(() => {})
        }
      },
    )

    it(
      `${site.name}：真实鼠标拖选 → 点击浮标 ⇒ 真实译文弹窗出现`,
      { timeout: 120_000 },
      async () => {
        assert.ok(env)
        const { page, frame } = await openRealSite(env.browser, site.url)
        try {
          // 真实拖选：滚动到目标段落、等滚动稳定、按 range 矩形拖动。
          // 页面的水合/懒加载/平滑滚动可能在首次取坐标后继续改布局，或极偶尔没选中
          // 任何文字 ⇒ 与用户一样重试拖选（最多 3 次，每次重新取坐标）。
          let button: { frame: Frame; x: number; y: number } | null = null
          let dragText = ''
          for (let attempt = 1; attempt <= 3 && !button; attempt += 1) {
            await page.bringToFront()
            const offset = await frameOffset(page, frame)
            const picked = await frame.evaluate(() => {
              document.querySelectorAll('[data-imt-e2e-select]').forEach((el) => {
                el.removeAttribute('data-imt-e2e-select')
              })
              const candidates = Array.from(
                document.querySelectorAll<HTMLElement>('p, article p, main p'),
              )
                .map((p) => {
                  const t = (p.innerText || '').trim()
                  const latin = (t.match(/[A-Za-z]/g) || []).length
                  const cjk = (t.match(/[\u4e00-\u9fff]/g) || []).length
                  return { p, t, latin, cjk }
                })
                .filter(({ p, t }) => {
                  // 避开链接卡片：从 `<a>` 上拖选会触发浏览器原生链接拖拽，不是用户
                  // 拖选正文的真实路径。
                  if (p.closest('a')) return false
                  if (t.length < 12) return false
                  const r = p.getBoundingClientRect()
                  return r.width > 80 && r.height > 8
                })
                .sort(
                  (a, b) =>
                    b.latin - b.cjk * 2 - (a.latin - a.cjk * 2) ||
                    Math.min(b.t.length, 200) - Math.min(a.t.length, 200),
                )
              const chosen = candidates[0]?.p
              if (!chosen) return null
              chosen.setAttribute('data-imt-e2e-select', '1')
              chosen.scrollIntoView({ block: 'center', inline: 'center' })
              return (chosen.innerText || '').trim().slice(0, 80)
            })
            assert.ok(picked, `应能在真实页面找到可拖选的文字（${site.name}）`)
            // 等平滑滚动/布局稳定（连续 3 次 100ms 位置一致）再取拖选坐标，避免拖动
            // 途中文字仍在移动。
            await frame.evaluate(
              () =>
                new Promise<void>((res) => {
                  let last = ''
                  let stable = 0
                  let ticks = 0
                  const tick = (): void => {
                    const chosen = document.querySelector<HTMLElement>('[data-imt-e2e-select]')
                    if (!chosen) {
                      res()
                      return
                    }
                    const r = chosen.getBoundingClientRect()
                    const key = `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)},${Math.round(r.height)},${Math.round(window.scrollX)},${Math.round(window.scrollY)}`
                    if (key === last) stable += 1
                    else stable = 0
                    last = key
                    if (stable >= 3 || ticks >= 30) res()
                    else {
                      ticks += 1
                      setTimeout(tick, 100)
                    }
                  }
                  tick()
                }),
            )
            const drag = await frame.evaluate(() => {
              const chosen = document.querySelector<HTMLElement>('[data-imt-e2e-select]')
              if (!chosen) return null
              const walker = document.createTreeWalker(chosen, NodeFilter.SHOW_TEXT)
              let node = walker.nextNode() as Text | null
              let best: { node: Text; start: number; end: number } | null = null
              while (node) {
                const t = node.textContent || ''
                const m = /[A-Za-z]/.exec(t)
                if (m && (t.match(/[A-Za-z]/g) || []).length >= 8) {
                  const start = Math.max(0, m.index)
                  const end = Math.min(t.length, start + 32)
                  if (end - start >= 8) {
                    best = { node, start, end }
                    break
                  }
                }
                node = walker.nextNode() as Text | null
              }
              if (!best) return null
              const range = document.createRange()
              range.setStart(best.node, best.start)
              range.setEnd(best.node, best.end)
              const rects = Array.from(range.getClientRects()).filter(
                (r) => r.width > 2 && r.height > 2,
              )
              const first = rects[0] ?? range.getBoundingClientRect()
              if (!first || first.width < 2) return null
              return {
                x1: first.left + 1,
                x2: first.right - 1,
                y: first.top + first.height / 2,
                text: (best.node.textContent || '').slice(best.start, best.end),
              }
            })
            assert.ok(drag, `滚动稳定后应能取到可拖选文字坐标（${site.name}）`)
            dragText = drag.text
            const x1 = drag.x1 + offset.x
            const x2 = drag.x2 + offset.x
            const y = drag.y + offset.y
            await page.mouse.move(x1, y)
            await page.mouse.down()
            await page.mouse.move((x1 + x2) / 2, y, { steps: 6 })
            await page.mouse.move(x2, y, { steps: 6 })
            await page.mouse.up()

            button = await waitUntil(
              async () => {
                for (const f of page.frames()) {
                  const info = await f
                    .evaluate(() => {
                      const host = document.getElementById(
                        'immersive-translate-selection-translation-button',
                      )
                      const btn = host?.shadowRoot?.querySelector<HTMLElement>(
                        '.imt-selection-translation-button',
                      )
                      if (!btn) return null
                      const r = btn.getBoundingClientRect()
                      if (r.width <= 0 || r.height <= 0) return null
                      return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
                    })
                    .catch(() => null)
                  if (info) return { frame: f, ...info }
                }
                return null
              },
              6_000,
              300,
            )
            if (!button) {
              // 这一轮没有出现浮标 ⇒ 清掉选区重试（真实用户重新拖一次）。
              await frame.evaluate(() => window.getSelection()?.removeAllRanges()).catch(() => {})
              await sleep(400)
            }
          }
          assert.ok(button, `真实拖选后应出现划词浮标（${site.name}；选中文本 ${dragText}）`)
          const buttonOffset = await frameOffset(page, button.frame)
          await page.mouse.click(button.x + buttonOffset.x, button.y + buttonOffset.y)

          const modal = await waitUntil(
            async () => {
              for (const f of page.frames()) {
                const info = await f
                  .evaluate(() => {
                    const host = document.getElementById('immersive-translate-modal-selection-root')
                    const modal = host?.shadowRoot?.querySelector<HTMLElement>(
                      '.immersive-translate-modal',
                    )
                    if (!modal) return null
                    const result = modal.querySelector<HTMLElement>(
                      '.selection-translation-result-text, .selection-translation-only-blocks, .sentences-translation-text, .word-translation-text',
                    )
                    const source = modal.querySelector<HTMLElement>(
                      '.selection-translation-source-text',
                    )
                    return {
                      loading: Boolean(modal.querySelector('.immersive-translate-loading')),
                      result: (result?.innerText || result?.textContent || '').trim(),
                      source: (source?.innerText || source?.textContent || '').trim(),
                      text: (modal.textContent || '').trim().slice(0, 300),
                      cls: modal.className,
                    }
                  })
                  .catch(() => null)
                if (info && !info.loading && info.result.length > 0) return info
              }
              return null
            },
            45_000,
            500,
          )
          assert.ok(modal, `点击浮标后应出现真实译文弹窗（${site.name}）`)
          assert.ok(
            modal.cls.includes('selection-text-modal'),
            '应使用 selection-text-modal 弹窗结构',
          )
          assert.ok(modal.result.length > 0, '弹窗译文不应为空')
          assert.notEqual(modal.result, dragText, '弹窗译文应与选中的原文不同')
        } finally {
          await page.close().catch(() => {})
        }
      },
    )
  }
})
