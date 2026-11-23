/**
 * **仅译文模式**的稳定性验证（2026-11-23，用户实报「页面剧烈闪动后回归正常」）。
 *
 * 闪动的机制（ALIGNMENT F-062）：仅译文模式下译文**就地替换**原文。
 * 若模型把中文原文「翻译」成引号不同的中文 ⇒ 译文元素被插入 → 随后又被
 * 「译文==原文」判定/内容变化移除 ⇒ **反复插入/移除 ⇒ 页面剧烈闪动**。
 *
 * 本工具量化「闪动」：
 * - 采样 `[data-imt-translation-only]`（就地替换标记）元素数与
 *   `document.body` 的字符/子节点变更次数（MutationObserver 计数）；
 * - 判定标准：**翻译稳定后**（前 5 秒之后）变更次数应接近 0，
 *   且替换元素数不应抖动。
 *
 * 用法：
 *   node tools/probe-workbuddy-fixture.mjs --serve &
 *   node tools/verify-translation-only-stability.mjs [--url=...] [--service=bing]
 */
import puppeteer from 'puppeteer-core'

const argv = process.argv.slice(2)
const arg = (n, d) => {
  const hit = argv.find((a) => a.startsWith(`--${n}=`))
  return hit ? hit.slice(n.length + 3) : d
}
const EXEC = arg('exec', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge')
const EXT = arg('ext', '/Users/yanbl/work/translator-agent/dist')
const PAGE_URL = arg('url', 'http://127.0.0.1:9877/?lang=zh')
const SERVICE = arg('service', 'bing')
const SECONDS = Number(arg('seconds', '18'))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.launch({
  executablePath: EXEC,
  headless: true,
  args: [
    '--disable-dev-shm-usage',
    `--disable-extensions-except=${EXT}`,
    `--load-extension=${EXT}`,
    '--no-sandbox',
    '--disable-gpu',
    '--window-size=1280,900',
  ],
})

let extId = ''
let swTarget = null
for (let i = 0; i < 160; i++) {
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
  console.error('找不到扩展 SW')
  process.exit(1)
}
const worker = await swTarget.worker()

// 配置：仅译文模式
const cfgPage = await browser.newPage()
await cfgPage.goto(`chrome-extension://${extId}/options.html`, { waitUntil: 'domcontentloaded' })
// ⚠️ **必须走 `config:set` 消息**：后台的 `ConfigStore.getSettings()` 带内存缓存
// （`this.cached`），直接 `chrome.storage.local.set` 不会失效缓存 ⇒ 内容脚本
// 拿到的还是旧设置（实测：`translationMode=translation` 写进去了，页面却是 dual）。
const setReply = await cfgPage.evaluate(
  async (a) => {
    const reply = await chrome.runtime.sendMessage({
      type: 'config:set',
      payload: {
        patch: {
          translationService: a.service,
          sourceLanguage: 'auto',
          targetLanguage: 'zh-CN',
          translationMode: 'translation',
        },
      },
    })
    return reply?.ok === true ? 'ok' : JSON.stringify(reply).slice(0, 120)
  },
  { service: SERVICE },
)
console.log('config:set =', setReply)
await cfgPage.close()

const page = await browser.newPage()
await page.goto(PAGE_URL, { waitUntil: 'domcontentloaded' })
await sleep(2500)

// 变更计数器（字符/子节点/属性）
await page.evaluate(() => {
  const w = window
  w.__mut = 0
  const obs = new MutationObserver((records) => {
    w.__mut += records.length
  })
  obs.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
  })
})

const tabId = await worker.evaluate(async () => {
  const ts = await chrome.tabs.query({})
  return ts.find((t) => (t.url || '').includes('9877'))?.id
})
await worker.evaluate(
  async (id, a) => {
    try {
      await chrome.tabs.sendMessage(id, {
        type: 'translate:start',
        payload: { to: 'zh-CN', service: a.service },
      })
    } catch {
      /* ignore */
    }
  },
  tabId,
  { service: SERVICE },
)

console.log(`仅译文模式 · 服务=${SERVICE} · 页面=${PAGE_URL}\n`)
const samples = []
for (let i = 0; i < SECONDS; i++) {
  await sleep(1000)
  // ⚠️ **必须跨 frame 统计**：正文在跨域 iframe 里（顶层只有导航）
  let mut = 0
  let replaced = 0
  let wrappers = 0
  let state = '-'
  for (const frame of page.frames()) {
    try {
      const r = await frame.evaluate(() => {
        if (!globalThis.__mutObs) {
          globalThis.__mut = 0
          const obs = new MutationObserver((records) => {
            globalThis.__mut += records.length
          })
          obs.observe(document.body, {
            childList: true,
            subtree: true,
            characterData: true,
            attributes: true,
          })
          globalThis.__mutObs = true
        }
        return {
          mut: globalThis.__mut ?? 0,
          replaced: document.querySelectorAll('[data-imt-translation-only]').length,
          wrappers: document.querySelectorAll('.immersive-translate-target-wrapper').length,
          state: document.documentElement.getAttribute('imt-state'),
        }
      })
      mut += r.mut
      replaced += r.replaced
      wrappers += r.wrappers
      if (r.state) state = r.state
    } catch {
      /* ignore */
    }
  }
  const s = { mut, replaced, wrappers, state }
  samples.push({ t: i + 1, ...s })
  console.log(
    `t=${String(i + 1).padStart(2)}s 变更累计=${String(s.mut).padStart(4)}  就地替换元素=${s.replaced}  译文wrapper=${s.wrappers}  state=${s.state}`,
  )
}

const early = samples.filter((s) => s.t <= 6)
const late = samples.filter((s) => s.t > 6)
const earlyRate = early.length ? (early[early.length - 1].mut - early[0].mut) / early.length : 0
const lateRate = late.length ? (late[late.length - 1].mut - late[0].mut) / late.length : 0
const replacedCounts = [...new Set(samples.map((s) => s.replaced))]
console.log(`\n前 6 秒平均变更：${earlyRate.toFixed(1)} 次/秒`)
console.log(`后段平均变更：${lateRate.toFixed(1)} 次/秒`)
console.log(`就地替换元素数取值：${replacedCounts.join(', ')}`)
console.log(
  `⇒ 稳定后仍高频变更（>1 次/秒）＝**仍在闪动**；否则＝稳定。判定：${
    lateRate > 1 ? '❌ 仍闪动' : '✅ 稳定'
  }`,
)

await browser.close()
process.exit(lateRate > 1 ? 1 : 0)
