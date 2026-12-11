/**
 * 原版 vs 新版：同一真实 HTML fixture 的**段落覆盖度** A/B（2026-11-21）。
 *
 * 背景（用户主诉）：「原版每个段落都有转圈圈、全部翻译；新版只翻一部分」。
 * HANDOFF 的头号待查：原版 scanner 段落门槛 vs 新版，为什么原版翻更多段。
 *
 * 本工具两侧都用 **Google 免费引擎**（无需 API key，两侧口径一致），
 * 在同一 fixture 上跑，分别统计：
 *   - `wraps`  ：译文 wrapper 数（`.immersive-translate-target-wrapper`）
 *   - `inner`  ：译文 inner 数（`.immersive-translate-target-inner`）
 *   - `loads`  ：loading 圈圈数（`[data-immersive-translate-loading-id]`）
 *   - `inPlace`：仅译文模式就地改写的段落数
 * 并记录**时间序列**（轮询取最大值）—— 圈圈数能反映「原版排了多少段」。
 *
 * ⚠️ 两个计数口径要分开看：
 *   - `loads`（圈圈）= **入队并已发请求**的段落数（用户观感就是「每个段落都有圈圈」）；
 *   - `wraps`（译文）= **成功渲染**的段落数（受引擎影响）。
 *
 * 用法：
 *   node tools/probe-workbuddy-fixture.mjs --serve &   # 9877/9878
 *   node tools/ab-paragraph-count.mjs --side=original
 *   node tools/ab-paragraph-count.mjs --side=ours
 *   node tools/ab-paragraph-count.mjs --side=both      # 依次跑两侧
 *
 * 触发方式（**不要用快捷键**）：
 *   - 原版：从原版 SW 发 `translateTheWholePage` 指令（collect.ts 同款，
 *     快捷键是 OS 级 accelerator，CDP 合成键触发不了 chrome.commands）；
 *   - 新版：从 SW 发 `translate:start`。
 */
import puppeteer from 'puppeteer-core'
import { resolveOriginalPluginDir } from './lib/original-plugin.mjs'

const argv = process.argv.slice(2)
const arg = (name, fallback) => {
  const hit = argv.find((a) => a.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : fallback
}

const SIDE = arg('side', 'ours')
const EXEC = arg('exec', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge')
const PAGE_URL = arg('url', 'http://127.0.0.1:9877/')
const DURATION = Number(arg('duration', '45'))
const POLL = Number(arg('poll', '700'))
const TARGET = arg('target', 'zh-CN')
const SERVICE = arg('service', 'google')
const ORIGINAL_PATH = arg('original', resolveOriginalPluginDir())
const OURS_PATH = arg('ext', arg('ours', '/Users/yanbl/work/translator-agent/dist'))

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** 侧别 → 扩展目录。 */
function extPath(side) {
  return side === 'original' ? ORIGINAL_PATH : OURS_PATH
}

/** 在 SW 里执行表达式并取回结果。 */
async function swEval(worker, fn, ...args) {
  return worker.evaluate(fn, ...args)
}

/**
 * 从 SW 里读某个扩展页（popup/options）的 chrome.storage —— MV3 的 SW
 * 拿不到 `chrome.storage`？能拿，但原版把 storage 做了代理，
 * 直接在扩展页里读更可靠。
 */
async function storageFromPage(browser, extId) {
  const page = await browser.newPage()
  await page.goto(`chrome-extension://${extId}/options.html`, { waitUntil: 'domcontentloaded' })
  const dump = await page.evaluate(async () => {
    const all = await chrome.storage.local.get(null)
    const keys = Object.keys(all)
    const preview = {}
    for (const k of keys) {
      const v = all[k]
      preview[k] = typeof v === 'object' && v !== null ? Object.keys(v).slice(0, 12) : typeof v
    }
    return { keys, preview }
  })
  return { page, dump }
}

async function runSide(side) {
  const browser = await puppeteer.launch({
    executablePath: EXEC,
    headless: true,
    args: [
      '--disable-dev-shm-usage',
      `--disable-extensions-except=${extPath(side)}`,
      `--load-extension=${extPath(side)}`,
      '--no-sandbox',
      '--disable-gpu',
      '--window-size=1280,900',
    ],
  })

  let extId = ''
  for (let i = 0; i < 120; i++) {
    const t = browser
      .targets()
      .find((t) => t.type() === 'service_worker' && t.url().includes('background.js'))
    if (t) {
      const m = /^chrome-extension:\/\/([a-p]{32})\//.exec(t.url())
      if (m) {
        extId = m[1]
        break
      }
    }
    await sleep(250)
  }
  if (!extId) {
    console.error(`[${side}] 找不到扩展 SW`)
    await browser.close()
    return null
  }

  const worker = await browser
    .targets()
    .find((t) => t.type() === 'service_worker' && t.url().includes('background.js'))
    .worker()

  // —— 配置目标语言 / 服务 ——
  const storage = await storageFromPage(browser, extId)
  console.log(`[${side}] storage keys:`, JSON.stringify(storage.dump.preview))
  const configured = await storage.page.evaluate(
    async (a) => {
      const all = await chrome.storage.local.get(null)
      // 原版：配置是一整块 JSON（`fullLocalUserConfig`）；新版：`immersiveTranslateConfig`。
      const cfgKey =
        Object.keys(all).find((k) => k === 'immersiveTranslateConfig') ||
        Object.keys(all).find((k) => /config/i.test(k)) ||
        'immersiveTranslateConfig'
      const cfg = { ...(all[cfgKey] || {}) }
      cfg.targetLanguage = a.target
      cfg.sourceLanguage = 'auto'
      cfg.translationService = a.service
      cfg.translationMode = 'dual'
      await chrome.storage.local.set({ [cfgKey]: cfg })
      return { ok: true, cfgKey, targetLanguage: cfg.targetLanguage }
    },
    { target: TARGET, service: SERVICE },
  )
  console.log(`[${side}] 配置:`, JSON.stringify(configured))
  await storage.page.close()

  // —— 打开 fixture ——
  const page = await browser.newPage()
  page.on('console', (m) => {
    const text = m.text()
    if (text.includes('[content]') || text.includes('[background]')) {
      console.log(`[${side}][page] ${text.slice(0, 200)}`)
    }
  })
  await page.goto(PAGE_URL, { waitUntil: 'domcontentloaded' })
  await sleep(2500)

  const tabId = await swEval(worker, async () => {
    const ts = await chrome.tabs.query({})
    return ts.find((t) => (t.url || '').includes('9877'))?.id
  })
  console.log(`[${side}] tabId=${tabId}`)

  // —— 触发翻译 ——
  if (side === 'original') {
    const sent = await swEval(
      worker,
      async (id) => {
        const msg = {
          to: 'content:main',
          from: 'popup:main',
          payload: {
            method: 'translateTheWholePage',
            data: { trigger: 'popup', startedAt: Date.now(), currentPageStatus: 'Original' },
          },
        }
        try {
          const r = await chrome.tabs.sendMessage(id, msg, { frameId: 0 })
          return 'sent:' + JSON.stringify(r ?? null)
        } catch (e) {
          return 'err:' + String(e && e.message).slice(0, 200)
        }
      },
      tabId,
    )
    console.log(`[${side}] 触发:`, sent)
  } else {
    const sent = await swEval(
      worker,
      async (id, a) => {
        try {
          const r = await chrome.tabs.sendMessage(id, {
            type: 'translate:start',
            payload: { to: a.target, service: a.service },
          })
          return 'sent:' + JSON.stringify(r ?? null)
        } catch (e) {
          return 'err:' + String(e && e.message).slice(0, 200)
        }
      },
      tabId,
      { target: TARGET, service: SERVICE },
    )
    console.log(`[${side}] 触发:`, sent)
  }

  // —— 轮询统计 ——
  //
  // ⚠️ **不能用 `chrome.scripting.executeScript`**：原版 manifest 没有
  // `scripting` 权限（原版用 webRequest / DNR），在它的 SW 里调用会报
  // "Cannot read properties of undefined (reading 'executeScript')"。
  // ⇒ 改用 puppeteer 的 CDP frame 通道（对跨域 / sandbox iframe 同样有效）。
  const series = []
  const deadline = Date.now() + DURATION * 1000
  const startedAt = deadline - DURATION * 1000
  while (Date.now() < deadline) {
    const frames = []
    for (const frame of page.frames()) {
      try {
        const data = await frame.evaluate(() => ({
          href: location.href.slice(0, 60),
          wraps: document.querySelectorAll('.immersive-translate-target-wrapper').length,
          inner: document.querySelectorAll('.immersive-translate-target-inner').length,
          loads: document.querySelectorAll('[data-immersive-translate-loading-id]').length,
          inPlace: document.querySelectorAll('[data-imt-translation-only]').length,
          p: document.querySelectorAll('p').length,
          h: document.querySelectorAll('h1,h2,h3,h4').length,
          zh: (document.body.innerText.match(/[一-鿿]/g) || []).length,
        }))
        frames.push(data)
      } catch {
        // frame 已导航 / 销毁
      }
    }
    series.push({ t: Math.round((Date.now() - startedAt) / 1000), frames })
    await sleep(POLL)
  }

  // —— 滚动阶段：真实用户动作（滚到 iframe 底部）→ 观察增量翻译 ——
  const inner = page.frames().find((f) => f.url().includes('9878'))
  const beforeScroll = series[series.length - 1]
  let afterScroll = beforeScroll
  if (inner) {
    for (const y of [4000, 9000]) {
      try {
        await inner.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y)
      } catch {
        /* ignore */
      }
      await sleep(1500)
    }
    await sleep(8000)
    const frames2 = []
    for (const frame of page.frames()) {
      try {
        frames2.push(
          await frame.evaluate(() => ({
            href: location.href.slice(0, 60),
            wraps: document.querySelectorAll('.immersive-translate-target-wrapper').length,
            inner: document.querySelectorAll('.immersive-translate-target-inner').length,
            loads: document.querySelectorAll('[data-immersive-translate-loading-id]').length,
            inPlace: document.querySelectorAll('[data-imt-translation-only]').length,
            p: document.querySelectorAll('p').length,
            zh: (document.body.innerText.match(/[一-鿿]/g) || []).length,
            // 「中文→中文」检测：译文 wrapper 的上一个兄弟是中文原文，且译文也是中文
            cn2cn: [...document.querySelectorAll('.immersive-translate-target-wrapper')].filter(
              (w) => {
                const CJK = /[\u4e00-\u9fff]/
                const src = w.previousElementSibling?.textContent ?? ''
                const tr = w.textContent ?? ''
                return CJK.test(src) && CJK.test(tr)
              },
            ).length,
            // 译文 wrapper 的文本（用于查重复）
            t: [...document.querySelectorAll('.immersive-translate-target-wrapper')]
              .map((el) => (el.textContent || '').replace(/\s+/g, ' ').trim())
              .filter(Boolean),
            scrollY: Math.round(window.scrollY),
            height: document.documentElement.scrollHeight,
          })),
        )
      } catch {
        /* ignore */
      }
    }
    afterScroll = { t: DURATION, frames: frames2 }
  }

  const summary = series.map((s) => ({
    t: s.t,
    wraps: s.frames.reduce((a, f) => a + (f?.wraps || 0), 0),
    inner: s.frames.reduce((a, f) => a + (f?.inner || 0), 0),
    loads: s.frames.reduce((a, f) => a + (f?.loads || 0), 0),
    inPlace: s.frames.reduce((a, f) => a + (f?.inPlace || 0), 0),
    p: s.frames.reduce((a, f) => a + (f?.p || 0), 0),
    zh: s.frames.reduce((a, f) => a + (f?.zh || 0), 0),
    perFrame: s.frames.map((f) => `${f?.href}:w${f?.wraps}/l${f?.loads}/p${f?.p}/zh${f?.zh}`),
  }))
  const last = summary[summary.length - 1]
  const max = summary.reduce(
    (a, s) => ({
      wraps: Math.max(a.wraps, s.wraps),
      inner: Math.max(a.inner, s.inner),
      loads: Math.max(a.loads, s.loads),
    }),
    { wraps: 0, inner: 0, loads: 0 },
  )
  const scrollSum = (f, k) => f.frames.reduce((a, x) => a + (x?.[k] ?? 0), 0)
  let cn2cn = 0
  for (const f of afterScroll.frames) cn2cn += f?.cn2cn ?? 0
  console.log(`[${side}] 「中文→中文」译文元素：${cn2cn} 个`)
  const dupWraps = {}
  for (const f of afterScroll.frames) {
    for (const t of f?.t ?? []) dupWraps[t] = (dupWraps[t] ?? 0) + 1
  }
  const dups = Object.entries(dupWraps).filter(([, n]) => n > 1)
  console.log(`[${side}] 重复译文 wrapper：${dups.length} 组`)
  for (const [t, n] of dups.slice(0, 8)) console.log(`    x${n} ${t.slice(0, 70)}`)
  const out = {
    side,
    max,
    last,
    series: summary,
    scroll: {
      beforeWraps: scrollSum(beforeScroll, 'wraps'),
      afterWraps: scrollSum(afterScroll, 'wraps'),
      afterLoads: scrollSum(afterScroll, 'loads'),
      scrollY: afterScroll.frames.map((f) => f?.scrollY),
      height: afterScroll.frames.map((f) => f?.height),
    },
  }
  console.log(
    `[${side}] 滚动：wraps ${out.scroll.beforeWraps} → ${out.scroll.afterWraps}` +
      `  scrollY=${JSON.stringify(out.scroll.scrollY)} height=${JSON.stringify(out.scroll.height)}`,
  )
  console.log(`\n[${side}] RESULT ${JSON.stringify({ max, last })}\n`)
  await browser.close()
  return out
}

const sides = SIDE === 'both' ? ['original', 'ours'] : [SIDE]
const results = []
for (const side of sides) {
  results.push(await runSide(side))
}
if (results.length === 2) {
  console.log('==== A/B 对比 ====')
  for (const r of results) {
    if (!r) continue
    console.log(
      `${r.side.padEnd(9)} maxWraps=${r.max.wraps} maxInner=${r.max.inner} maxLoads=${r.max.loads} | last: ${JSON.stringify(r.last.perFrame)}`,
    )
  }
}
