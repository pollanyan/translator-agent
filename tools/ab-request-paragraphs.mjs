/**
 * 原版 vs 新版：同一真实 HTML fixture 的**请求体段落集合** A/B（2026-11-21）。
 *
 * 为什么要抓请求体：
 *   - 「圈圈数 / 译文数」受引擎速度与同语言过滤影响，噪声大；
 *   - **请求体里的段落集合**是「这一侧决定要翻哪些段」的地面真相 ——
 *     两侧集合一比，差集直接就是「少翻的段」。
 *
 * 两侧都用 Google 免费引擎（无需 key、口径一致）。
 *
 * 用法：
 *   node tools/probe-workbuddy-fixture.mjs --serve &
 *   node tools/ab-request-paragraphs.mjs --url="http://127.0.0.1:9877/?lang=en"
 */
import puppeteer from 'puppeteer-core'
import { resolveOriginalPluginDir } from './lib/original-plugin.mjs'

const argv = process.argv.slice(2)
const arg = (n, d) => {
  const hit = argv.find((a) => a.startsWith(`--${n}=`))
  return hit ? hit.slice(n.length + 3) : d
}

const EXEC = arg('exec', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge')
const PAGE_URL = arg('url', 'http://127.0.0.1:9877/?lang=en')
const TARGET = arg('target', 'zh-CN')
const SERVICE = arg('service', 'google')
const WAIT = Number(arg('wait', '25'))
const ORIGINAL_PATH = arg('original', resolveOriginalPluginDir())
const OURS_PATH = arg('ours', '/Users/yanbl/work/translator-agent/dist')

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** 从请求体里抽出「发给引擎的段落字符串」。 */
export function parseSegments(body) {
  if (!body) return []
  if (body.includes('q=')) {
    const q = new URLSearchParams(body).getAll('q')
    if (q.length) return q
  }
  try {
    const parsed = JSON.parse(body)
    if (Array.isArray(parsed)) {
      if (Array.isArray(parsed[0]) && Array.isArray(parsed[0][0])) {
        return parsed[0][0].filter((x) => typeof x === 'string')
      }
      if (parsed.every((x) => typeof x === 'string')) return parsed
      return parsed.map((x) => String(x?.Text ?? x?.text ?? ''))
    }
    if (Array.isArray(parsed?.data?.[0])) return parsed.data[0].filter((x) => typeof x === 'string')
  } catch {
    /* 非 JSON */
  }
  return []
}

/** 归一化：去 HTML 标签、去实体、折叠空白（只用于集合比对）。 */
function normalize(text) {
  return text
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#39;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, ' ')
    .trim()
}

async function runSide(side) {
  const root = side === 'original' ? ORIGINAL_PATH : OURS_PATH
  const browser = await puppeteer.launch({
    executablePath: EXEC,
    headless: true,
    args: [
      '--disable-dev-shm-usage',
      `--disable-extensions-except=${root}`,
      `--load-extension=${root}`,
      '--no-sandbox',
      '--disable-gpu',
      '--window-size=1280,900',
    ],
  })

  let swTarget = null
  let extId = ''
  for (let i = 0; i < 120; i++) {
    swTarget = browser
      .targets()
      .find((t) => t.type() === 'service_worker' && t.url().includes('background.js'))
    if (swTarget) {
      const m = /^chrome-extension:\/\/([a-p]{32})\//.exec(swTarget.url())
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
  const worker = await swTarget.worker()

  // —— 抓请求 ——
  const requests = []
  const attach = async (target) => {
    try {
      const session = await target.createCDPSession()
      await session.send('Network.enable')
      session.on('Network.requestWillBeSent', (e) => {
        const r = e.request
        if (r.method !== 'POST') return
        if (!r.postData) return
        requests.push({ url: r.url, body: r.postData, source: target.url().slice(0, 60) })
      })
    } catch (e) {
      console.error(`[${side}] attach 失败:`, String(e).slice(0, 120))
    }
  }
  await attach(swTarget)

  // —— 配置 ——
  const cfgPage = await browser.newPage()
  await cfgPage.goto(`chrome-extension://${extId}/options.html`, { waitUntil: 'domcontentloaded' })
  await cfgPage.evaluate(
    async (a) => {
      const all = await chrome.storage.local.get(null)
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
    },
    { target: TARGET, service: SERVICE },
  )
  await cfgPage.close()

  // —— 打开 fixture 并挂抓包 ——
  const page = await browser.newPage()
  await attach(page.target())
  await page.goto(PAGE_URL, { waitUntil: 'domcontentloaded' })
  await sleep(2500)

  const tabId = await worker.evaluate(async () => {
    const ts = await chrome.tabs.query({})
    return ts.find((t) => (t.url || '').includes('9877'))?.id
  })

  if (side === 'original') {
    await worker.evaluate(async (id) => {
      try {
        await chrome.tabs.sendMessage(
          id,
          {
            to: 'content:main',
            from: 'popup:main',
            payload: {
              method: 'translateTheWholePage',
              data: { trigger: 'popup', startedAt: Date.now(), currentPageStatus: 'Original' },
            },
          },
          { frameId: 0 },
        )
      } catch {
        /* ignore */
      }
    }, tabId)
  } else {
    await worker.evaluate(
      async (id, a) => {
        try {
          await chrome.tabs.sendMessage(id, {
            type: 'translate:start',
            payload: { to: a.target, service: a.service },
          })
        } catch {
          /* ignore */
        }
      },
      tabId,
      { target: TARGET, service: SERVICE },
    )
  }

  await sleep(WAIT * 1000)

  // —— 滚动阶段：真实用户动作 ——
  const inner = page.frames().find((f) => f.url().includes('9878'))
  const beforeTexts = requests.length
  if (inner) {
    for (const y of [4000, 9000]) {
      try {
        await inner.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y)
      } catch {
        /* ignore */
      }
      await sleep(1500)
    }
    await sleep(10000)
  }
  console.log(`\n[${side}] 滚动前 ${beforeTexts} 个请求；滚动后累计 ${requests.length} 个`)

  // —— 汇总 ——
  const texts = []
  const reqDump = []
  for (const r of requests) {
    const segs = parseSegments(r.body)
    if (!segs.length) continue
    reqDump.push({ url: r.url.slice(0, 90), n: segs.length, texts: segs.map((x) => normalize(x)) })
    for (const s of segs) {
      const n = normalize(s)
      if (n) texts.push(n)
    }
  }
  const uniq = [...new Set(texts)]
  const seen = new Map()
  for (const t of texts) seen.set(t, (seen.get(t) ?? 0) + 1)
  const dups = [...seen.entries()].filter(([, n]) => n > 1)
  if (dups.length) {
    console.log(`  ⚠️ 重复段落 ${dups.length} 组：`)
    for (const [t, n] of dups) console.log(`    ×${n} ${t.slice(0, 80)}`)
  }
  console.log(
    `\n[${side}] 翻译请求 ${reqDump.length} 个，段落 ${texts.length} 条（去重 ${uniq.length}）`,
  )
  for (const [i, d] of reqDump.entries()) {
    console.log(`   #${i} ${d.n} 段  ${d.url}`)
    for (const t of d.texts) console.log(`      - ${t.slice(0, 200)}`)
  }

  await browser.close()
  return { side, texts, uniq, reqDump }
}

const a = await runSide('original')
const b = await runSide('ours')
if (a && b) {
  const setA = new Set(a.uniq)
  const setB = new Set(b.uniq)
  const onlyA = a.uniq.filter((x) => !setB.has(x))
  const onlyB = b.uniq.filter((x) => !setA.has(x))
  console.log('\n==== 段落集合对比 ====')
  console.log(`原版 ${a.uniq.length} 段 / 新版 ${b.uniq.length} 段`)
  console.log(`仅原版有：${onlyA.length} 段`)
  for (const t of onlyA.slice(0, 40)) console.log('  - ' + t.slice(0, 110))
  console.log(`仅新版有：${onlyB.length} 段`)
  for (const t of onlyB.slice(0, 40)) console.log('  + ' + t.slice(0, 110))
}
