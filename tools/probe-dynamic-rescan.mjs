#!/usr/bin/env node
/**
 * 诊断：**动态重扫**（D-024）是否真的补翻了「后出现」的段落。
 *
 * 做四件事：
 *  1. 开本地探针页（默认 `/tmp/imt-dynamic.html`：首段立刻存在，
 *     第二段在 3 秒后由脚本插入）；
 *  2. 从**我们的 SW** 发 `translate:start` 触发翻译；
 *  3. 记录首轮翻完后页面上的译文块数量 / 中文段落数；
 *  4. 等插入发生后，记录第二轮的数量 ⇒ 判断**后插入的那段有没有被补翻**，
 *     同时检查**首段有没有被翻两遍**（去重是否生效）。
 *
 * 用法：node tools/probe-dynamic-rescan.mjs [--attach=http://127.0.0.1:9222]
 *                                         [--page=file:///tmp/imt-dynamic.html]
 */
import { readFileSync, writeFileSync } from 'node:fs'

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .map((a) => a.replace(/^--/, '').split('='))
    .filter(([k, v]) => k && v),
)
const ATTACH = args.attach ?? 'http://127.0.0.1:9222'
const PAGE = args.page ?? `http://127.0.0.1:8899/imt-dynamic.html?t=${Date.now()}`
const PROBE_PATH = '/tmp/imt-dynamic.html'

// 探针页不存在就现写一份（首段立刻存在 + 由 `window.__insertLate()` 手动插入第二段）
try {
  readFileSync(PROBE_PATH)
} catch {
  writeFileSync(
    PROBE_PATH,
    `<!doctype html><html><head><meta charset="utf-8"><title>dynamic test</title></head>
<body>
<h1>Dynamic content probe</h1>
<p>This paragraph exists from the very beginning and is long enough to be translated by the engine.</p>
<div id="late"></div>
<script>
window.__insertLate = function () {
  if (document.getElementById('late-p')) return 'already';
  const p = document.createElement('p');
  p.id = 'late-p';
  p.textContent = 'This paragraph was inserted after the first translation round and should be translated too.';
  document.getElementById('late').appendChild(p);
  return 'inserted';
};
</script>
</body></html>`,
  )
}

const puppeteer = (await import('puppeteer-core')).default
const ver = await (await fetch(`${ATTACH}/json/version`)).json()
const browser = await puppeteer.connect({
  browserWSEndpoint: ver.webSocketDebuggerUrl,
  defaultViewport: null,
  protocolTimeout: 60_000,
})

async function evalIn(target, expression, timeoutMs = 20_000) {
  const session = await target.createCDPSession()
  await session.send('Runtime.enable').catch(() => undefined)
  try {
    const res = await Promise.race([
      session.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }),
      new Promise((r) => setTimeout(() => r({ timedOut: true }), timeoutMs)),
    ])
    if (res.timedOut) return 'eval-timeout'
    if (res.exceptionDetails) return `eval-error: ${res.exceptionDetails.text ?? ''}`
    return res.result?.value
  } finally {
    await session.detach().catch(() => undefined)
  }
}

/**
 * 找到「我们」的扩展 id。
 *
 * ⚠️ **不能靠 `browser.targets()`**：MV3 的 service worker 是**休眠**的，
 * 没被唤醒时不在 target 列表里 ⇒ 我们的扩展压根不会出现。
 * 改从 `chrome://extensions` 的 shadow DOM 里读（`tools/chrome-ext-state.mjs` 同款）。
 */
async function findOurExtensionId() {
  const page = await browser.newPage()
  try {
    await page.goto('chrome://extensions/', { waitUntil: 'domcontentloaded' })
    await new Promise((r) => setTimeout(r, 1500))
    const items = await page.evaluate(() => {
      const mgr = document.querySelector('extensions-manager')
      const list = mgr?.shadowRoot?.querySelector('extensions-item-list')
      const nodes = list?.shadowRoot?.querySelectorAll('extensions-item') ?? []
      return [...nodes].map((it) => ({
        id: it.id,
        name: it.shadowRoot?.querySelector('#name')?.textContent?.trim() ?? '',
      }))
    })
    return items.find((it) => it.name.includes('translator-agent'))?.id
  } catch {
    return undefined
  } finally {
    await page.close().catch(() => undefined)
  }
}

/** 找到我们扩展的**活** service worker（先唤醒扩展页把它拉起来）。 */
async function ourServiceWorker(extensionId) {
  const waker = await browser.newPage()
  try {
    await waker.goto(`chrome-extension://${extensionId}/options.html`, {
      waitUntil: 'domcontentloaded',
    })
  } catch {
    /* 唤醒失败也要继续找 worker */
  } finally {
    await waker.close().catch(() => undefined)
  }
  for (let i = 0; i < 40; i += 1) {
    const t = browser
      .targets()
      .find((x) => x.type() === 'service_worker' && x.url().includes(extensionId))
    if (t) {
      const alive = await evalIn(t, '1 + 1', 3000).catch(() => undefined)
      if (alive === 2) return t
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  return null
}

/** 页面上的译文统计：译文块数 + 每段的中文译文份数（查重复）。 */
const PAGE_STATS = `(() => {
  const wrappers = document.querySelectorAll('[data-imt-agent]')
  const late = document.getElementById('late-p')
  // ⚠️ 译文是 p 元素的**后代**（不是祖先）⇒ 用 querySelector，不能用 closest
  const lateBox = late ? late.querySelector('[data-imt-agent]') : null
  const first = document.querySelector('p')
  const firstBox = first ? first.querySelector('[data-imt-agent]') : null
  return {
    wrappers: wrappers.length,
    lateExists: Boolean(late),
    lateTranslated: Boolean(lateBox && (lateBox.innerText || '').trim().length > 0),
    lateZh: lateBox ? (lateBox.innerText || '').trim().slice(0, 60) : '',
    // 首段被翻了几遍（>1 = 去重失效）
    firstWrappers: first ? first.querySelectorAll('[data-imt-agent]').length : 0,
    firstZh: firstBox ? (firstBox.innerText || '').trim().slice(0, 60) : '',
  }
})()`

const extensionId = await findOurExtensionId()
if (!extensionId) {
  console.error('未找到我们的扩展（manifest.name 含 translator-agent）')
  process.exit(1)
}
console.log(`我们扩展：${extensionId}`)

const page = await browser.newPage()
const logs = []
page.on('console', (msg) => {
  const text = msg.text()
  if (text.includes('[content]')) logs.push(text)
})
await page.goto(PAGE, { waitUntil: 'domcontentloaded' })

const sw = await ourServiceWorker(extensionId)
if (!sw) {
  console.error('未找到我们的 service worker')
  process.exit(1)
}

// 从 SW 发翻译指令（与采集器同一条路径）
const tabId = await evalIn(
  sw,
  `(async () => {
    const want = ${JSON.stringify(PAGE)}
    const tabs = await chrome.tabs.query({})
    const hit = tabs.find((t) => t.url === want) ?? tabs.find((t) => (t.url || '').includes('imt-dynamic'))
    if (!hit) return 'no-tab'
    try {
      await chrome.tabs.sendMessage(hit.id, { type: 'translate:start', payload: { to: 'zh-CN' } })
      return 'sent:' + hit.id
    } catch (e) {
      return 'err:' + String((e && e.message) || e).slice(0, 200)
    }
  })()`,
)
console.log(`触发翻译：${tabId}`)

await new Promise((r) => setTimeout(r, 3000))
const first = await page.evaluate(PAGE_STATS)
console.log('\n--- 首轮翻完（3s）---')
console.log(JSON.stringify(first, null, 2))

// **手动插入**第二段（首轮扫描之后）⇒ 之后翻到的就一定是动态重扫的功劳
const inserted = await page.evaluate(() => window.__insertLate?.() ?? 'no-hook')
console.log(`\n插入后插入的段落：${inserted}`)

await new Promise((r) => setTimeout(r, 5000))
const second = await page.evaluate(PAGE_STATS)
console.log('\n--- 插入后 5s（未滚动）---')
console.log(JSON.stringify(second, null, 2))

// ⚠️ 原版的**延迟渲染**：视口外的段落**滚动到才翻**。
// 所以「后插入的段落有没有被补翻」要在**滚动进视口后**判定。
await page.evaluate(() => {
  document.getElementById('late-p')?.scrollIntoView({ block: 'center' })
})
await new Promise((r) => setTimeout(r, 5000))
const third = await page.evaluate(PAGE_STATS)
console.log('\n--- 滚动到该段后（10s）---')
console.log(JSON.stringify(third, null, 2))

const lateTranslated = third.lateTranslated === true
console.log('\n--- 内容脚本日志 ---')
for (const l of logs.slice(-12)) console.log(l)
console.log('\n=== 结论 ===')
console.log(`后插入的段落被补翻：${lateTranslated ? '是 ✓' : '否 ✗'}`)
console.log(`译文块数量：${first.wrappers} → ${second.wrappers} → ${third.wrappers}`)
console.log(`首段译文份数（>1 = 去重失效）：${third.firstWrappers}`)

await page.close().catch(() => undefined)
await browser.disconnect().catch(() => undefined)
process.exit(lateTranslated ? 0 : 1)
