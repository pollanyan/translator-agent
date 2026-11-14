#!/usr/bin/env node
/**
 * 诊断：**原版在这张页面上的真实规则与口径**。
 *
 * 为什么要问：D-019（多译）的根因是「翻译范围」，
 * 而原版的口径由三样东西决定：
 *   ① `state.translationArea`（"body" 整页 / "main" 正文）；
 *   ② **服务端下发的站点规则**（E-002）—— 离线配置里没有；
 *   ③ `generalRule`（含 `excludeSelectors` / `skipIgnoreSelectors` …）。
 * 我们只能靠「问原版」拿到 (②)。
 *
 * 做四件事：
 *  1. 禁用我们、启用原版，开目标页；
 *  2. 按采集器同款路径触发原版（`updateContextState` → `translateTheWholePage`）；
 *  3. 向原版要上下文（试三种问法：内容脚本 `getContextString`、
 *     内容脚本 `updateGlobalContext`、SW 的 `getContextString`）；
 *  4. 打印 `translationArea` / `bodyRule` / `excludeSelectors` /
 *     `skipIgnoreSelectors` / `selectors`。
 *
 * 用法：node tools/probe-original-context.mjs [--url=...] [--attach=http://127.0.0.1:9222]
 */
const args = Object.fromEntries(
  process.argv
    .slice(2)
    .map((a) => a.replace(/^--/, '').split('='))
    .filter(([k, v]) => k && v),
)
const ATTACH = args.attach ?? 'http://127.0.0.1:9222'
const URL_ = args.url ?? 'https://docs.python.org/3/tutorial/introduction.html'
const ORIGINAL_ID = 'amkbmndfnliijdhojkpoglbnaaahippg'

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

async function originalServiceWorker() {
  for (let i = 0; i < 40; i += 1) {
    const t = browser
      .targets()
      .find((x) => x.type() === 'service_worker' && x.url().includes(ORIGINAL_ID))
    if (t) {
      const alive = await evalIn(t, '1 + 1', 3000).catch(() => undefined)
      if (alive === 2) return t
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  return null
}

// 关掉我们、打开原版
/** 从 `chrome://extensions` 的 shadow DOM 里读扩展清单。 */
async function listExtensions() {
  const p = await browser.newPage()
  try {
    await p.goto('chrome://extensions/', { waitUntil: 'domcontentloaded' })
    await new Promise((r) => setTimeout(r, 1500))
    return await p.evaluate(() => {
      const mgr = document.querySelector('extensions-manager')
      const list = mgr?.shadowRoot?.querySelector('extensions-item-list')
      const nodes = list?.shadowRoot?.querySelectorAll('extensions-item') ?? []
      return [...nodes].map((it) => ({
        id: it.id,
        name: it.shadowRoot?.querySelector('#name')?.textContent?.trim() ?? '',
        enabled:
          it.shadowRoot?.querySelector('#enableToggle')?.getAttribute('aria-pressed') === 'true',
      }))
    })
  } finally {
    await p.close().catch(() => undefined)
  }
}

/** 切扩展的启用开关（点 `chrome://extensions` 里的 toggle）。 */
async function setEnabled(id, enabled) {
  const p = await browser.newPage()
  try {
    await p.goto(`chrome://extensions/?id=${id}`, { waitUntil: 'domcontentloaded' })
    await new Promise((r) => setTimeout(r, 1200))
    return await p.evaluate(
      (extId, want) => {
        const mgr = document.querySelector('extensions-manager')
        const list = mgr?.shadowRoot?.querySelector('extensions-item-list')
        const node = [...(list?.shadowRoot?.querySelectorAll('extensions-item') ?? [])].find(
          (it) => it.id === extId,
        )
        const toggle = node?.shadowRoot?.querySelector('#enableToggle')
        if (!toggle) return 'not-found'
        const now = toggle.getAttribute('aria-pressed') === 'true'
        if (now === want) return 'already'
        toggle.click()
        return 'toggled'
      },
      id,
      enabled,
    )
  } catch (e) {
    return `failed:${String(e).slice(0, 80)}`
  } finally {
    await p.close().catch(() => undefined)
  }
}

const exts = await listExtensions()
const ourId = exts.find((e) => e.name.includes('translator-agent'))?.id
if (ourId) {
  console.log('禁用我们：', await setEnabled(ourId, false))
}
console.log('启用原版：', await setEnabled(ORIGINAL_ID, true))

const page = await browser.newPage()
await page.goto(URL_, { waitUntil: 'domcontentloaded' })
// ⚠️ **必须 reload**：原版的 content script 只在「扩展已启用之后打开的页」
// 或者 reload 之后才注入（采集器也是这么做的），
// 否则 `chrome.tabs.sendMessage` 报
// 「Could not establish connection. Receiving end does not exist」。
await page.reload({ waitUntil: 'domcontentloaded' })
await new Promise((r) => setTimeout(r, 8000))

const sw = await originalServiceWorker()
if (!sw) {
  console.error('未找到原版 service worker')
  process.exit(1)
}

const tabId = await evalIn(
  sw,
  `(async () => {
    const tabs = await chrome.tabs.query({})
    const hit = tabs.find((t) => (t.url || '') === ${JSON.stringify(URL_)})
    return hit ? hit.id : null
  })()`,
)
console.log('tabId =', tabId)
if (typeof tabId !== 'number') {
  console.error('没找到目标标签页')
  process.exit(1)
}

/** 向原版内容脚本发一个方法调用。 */
async function askContent(method, data = {}) {
  return evalIn(
    sw,
    `(async () => {
      try {
        const r = await chrome.tabs.sendMessage(${tabId}, {
          to: 'content:main',
          from: 'popup:main',
          payload: { method: ${JSON.stringify(method)}, data: ${JSON.stringify(data)} },
        }, { frameId: 0 })
        return JSON.stringify(r ?? null)
      } catch (e) {
        return 'err:' + String((e && e.message) || e).slice(0, 200)
      }
    })()`,
    30_000,
  )
}

/** 向原版 SW 发一个方法调用。 */
async function askSw(method, data = {}) {
  return evalIn(
    sw,
    `(async () => {
      try {
        const r = await chrome.runtime.sendMessage({
          to: 'background:main',
          from: 'popup:main',
          payload: { method: ${JSON.stringify(method)}, data: ${JSON.stringify(data)} },
        })
        return JSON.stringify(r ?? null)
      } catch (e) {
        return 'err:' + String((e && e.message) || e).slice(0, 200)
      }
    })()`,
    30_000,
  )
}

/**
 * 读原版 `chrome.storage.local` —— **它运行时用的规则就在里面**
 * （含服务端下发的版本，E-002）。
 */
async function dumpStorage() {
  return evalIn(
    sw,
    `(async () => {
      try {
        const all = await chrome.storage.local.get(null)
        const keys = Object.keys(all)
        const out = { keys, hits: {} }
        const url = ${JSON.stringify(URL_)}
        const host = new URL(url).hostname
        /** 粗略匹配：规则的 matches 里出现主机名或域名片段 */
        const matchesHost = (rule) => {
          const s = JSON.stringify(rule.matches ?? rule.selectorMatches ?? '')
          return s.includes(host) || host.includes(s.replace(/^\\*\\./, ''))
        }
        for (const k of keys) {
          const v = all[k]
          if (v && typeof v === 'object' && Array.isArray(v.rules)) {
            out.rulesCount = v.rules.length
            out.matched = v.rules.filter(matchesHost)
            out.generalRule = v.generalRule
            out.configKeys = Object.keys(v)
          }
          if (v && typeof v === 'object' && v.rule && typeof v.rule === 'object') {
            out.currentRule = v.rule
            out.currentState = v.state
          }
        }
        for (const k of keys) {
          const v = all[k]
          const s = typeof v === 'string' ? v : JSON.stringify(v)
          if (s && /wiki|mdn|python\\.org/i.test(s)) out.hits[k] = s.length
        }
        return JSON.stringify(out)
      } catch (e) {
        return 'err:' + String((e && e.message) || e).slice(0, 200)
      }
    })()`,
    30_000,
  )
}

console.log('\n--- 建上下文 ---')
console.log(
  'updateContextState:',
  String(
    await askContent('updateContextState', { targetLanguage: 'zh-CN', trigger: 'popup' }),
  ).slice(0, 300),
)

console.log('\n--- 触发翻译 ---')
console.log(
  'translateTheWholePage:',
  String(
    await askContent('translateTheWholePage', {
      trigger: 'popup',
      startedAt: Date.now(),
      currentPageStatus: 'Original',
    }),
  ).slice(0, 300),
)
await new Promise((r) => setTimeout(r, 3000))

/** 从各种返回里挑出「像上下文」的那份。 */
function pickContext(raw) {
  if (typeof raw !== 'string') return null
  if (raw.startsWith('err:')) return null
  try {
    const obj = JSON.parse(raw)
    const c = obj?.context ?? obj?.ctx ?? obj
    if (c && typeof c === 'object' && (c.state || c.rule)) return c
  } catch {
    /* 不是 JSON */
  }
  return null
}

for (const [label, raw] of [
  ['content getContextString', await askContent('getContextString')],
  ['content updateGlobalContext', await askContent('updateGlobalContext')],
  ['sw getContextString', await askSw('getContextString')],
]) {
  const ctx = pickContext(raw)
  console.log(`\n=== ${label} ===`)
  if (!ctx) {
    console.log(String(raw).slice(0, 300))
    continue
  }
  console.log('translationArea =', ctx.state?.translationArea)
  console.log('translationMode =', ctx.state?.translationMode)
  const rule = ctx.rule ?? {}
  console.log('rule keys =', Object.keys(rule).join(','))
  console.log('bodyRule =', JSON.stringify(rule.bodyRule))
  console.log('excludeSelectors =', JSON.stringify(rule.excludeSelectors))
  console.log('additionalExcludeSelectors =', JSON.stringify(rule.additionalExcludeSelectors))
  console.log('selectors =', JSON.stringify(rule.selectors))
  console.log('skipIgnoreSelectors =', JSON.stringify(rule.skipIgnoreSelectors))
  console.log('excludeTags =', JSON.stringify(rule.excludeTags))
  console.log('bodyTranslateTags =', JSON.stringify(rule.bodyTranslateTags))
  console.log(
    'initialSelectorGlobalAttributes =',
    JSON.stringify(rule.initialSelectorGlobalAttributes),
  )
  console.log('preTranslateLimiter =', JSON.stringify(rule.preTranslateLimiter))
}

// ---- 原版 storage.local 里的规则（含服务端下发版本） ----
console.log('\n=== 原版 storage.local ===')
const storageRaw = await dumpStorage()
try {
  const st = JSON.parse(String(storageRaw))
  console.log('storage keys =', JSON.stringify(st.keys))
  console.log('命中规则的键 =', JSON.stringify(st.hits))
  if (st.rules) {
    console.log('规则条数 =', st.rulesCount)
    console.log('命中当前 URL 的规则 =', (st.matched ?? []).length)
    for (const r of st.matched ?? []) console.log('RULE:', JSON.stringify(r))
  }
  if (st.currentRule) {
    console.log('\n--- 当前生效的 rule ---')
    console.log(JSON.stringify(st.currentRule).slice(0, 3000))
  }
  if (st.currentState) {
    console.log('\n--- 当前 state ---')
    console.log(JSON.stringify(st.currentState).slice(0, 800))
  }
  if (st.generalRule) {
    const g = st.generalRule
    for (const k of [
      'excludeSelectors',
      'additionalExcludeSelectors',
      'excludeTags',
      'skipIgnoreSelectors',
      'selectors',
      'bodyTranslateTags',
      'initialSelectorGlobalAttributes',
      'preTranslateLimiter',
      'bodyRule',
    ]) {
      console.log(`generalRule.${k} =`, JSON.stringify(g[k]))
    }
  }
} catch {
  console.log(String(storageRaw).slice(0, 600))
}

await page.close().catch(() => undefined)
await browser.disconnect().catch(() => undefined)
