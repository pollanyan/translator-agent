/**
 * 找出「中文→中文」译文元素并打印其原文（2026-11-23，v0.0.49 诊断）。
 *
 * 用途：定位「中文原文被翻成中文译文」的具体段落 ⇒ 与原版逐条对照。
 *
 * 用法：
 *   node tools/probe-workbuddy-fixture.mjs --serve &
 *   node tools/probe-cn2cn.mjs [--url=...] [--ext=...] [--service=bing]
 */
import puppeteer from 'puppeteer-core'

const argv = process.argv.slice(2)
const arg = (n, d) => {
  const hit = argv.find((a) => a.startsWith(`--${n}=`))
  return hit ? hit.slice(n.length + 3) : d
}
const EXEC = arg('exec', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge')
const EXT = arg('ext', '/Users/yanbl/work/translator-agent/dist')
const PAGE_URL = arg('url', 'http://127.0.0.1:9877/?lang=all')
const SERVICE = arg('service', 'bing')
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
const worker = await swTarget.worker()

const cfgPage = await browser.newPage()
await cfgPage.goto(`chrome-extension://${extId}/options.html`, { waitUntil: 'domcontentloaded' })
await cfgPage.evaluate(
  async (a) => {
    await chrome.runtime.sendMessage({
      type: 'config:set',
      payload: {
        patch: {
          translationService: a.service,
          sourceLanguage: 'auto',
          targetLanguage: 'zh-CN',
          translationMode: 'dual',
        },
      },
    })
  },
  { service: SERVICE },
)
await cfgPage.close()

const page = await browser.newPage()
page.on('console', (m) => {
  const t = m.text()
  if (t.includes('DIAG')) console.log('  [console]', t.slice(0, 400))
})
await page.goto(PAGE_URL, { waitUntil: 'domcontentloaded' })
await sleep(2500)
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
await sleep(20000)

// 滚动（真实用户动作）—— 复现「滚动后才出现的」中文→中文
const inner = page.frames().find((f) => f.url().includes('9878'))
if (inner) {
  for (const y of [4000, 9000]) {
    try {
      await inner.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y)
    } catch {
      /* ignore */
    }
    await sleep(1500)
  }
  await sleep(12000)
}

const CJK = '[\\u4e00-\\u9fff]'
let hits = 0
for (const frame of page.frames()) {
  const list = await frame.evaluate((cjkRe) => {
    const CJK = new RegExp(cjkRe)
    const out = []
    for (const w of document.querySelectorAll('.immersive-translate-target-wrapper')) {
      const prev = w.previousElementSibling
      const src = (prev?.textContent ?? '').replace(/\s+/g, ' ').trim()
      const tr = (w.textContent ?? '').replace(/\s+/g, ' ').trim()
      if (CJK.test(src) && CJK.test(tr)) {
        out.push({
          src: src.slice(0, 120),
          tr: tr.slice(0, 120),
          srcLen: src.length,
          tag: prev?.tagName ?? '?',
          path: (() => {
            const parts = []
            let e = prev
            for (let i = 0; i < 4 && e; i++) {
              parts.unshift(
                e.tagName + (e.className ? '.' + String(e.className).split(' ')[0] : ''),
              )
              e = e.parentElement
            }
            return parts.join('>')
          })(),
        })
      }
    }
    return out
  }, CJK)
  for (const x of list) {
    hits++
    console.log(`\n[${frame.url().slice(0, 50)}] 「中文→中文」#${hits}`)
    console.log('  原文:', JSON.stringify(x.src))
    console.log('  译文:', JSON.stringify(x.tr))
    console.log('  长度:', x.srcLen, ' 位置:', x.path)
  }
}
console.log(`\n合计「中文→中文」译文元素：${hits} 个`)
await browser.close()
