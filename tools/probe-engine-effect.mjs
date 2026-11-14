#!/usr/bin/env node
/**
 * F-030 决定性实验：**引擎配置**是不是「干净探针 507 段 / 采集器 421 段」的主因？
 *
 * 背景：干净探针用原版**内置默认引擎**（全新 profile 的
 * `fullLocalUserConfig` 是 `{}`）得到 507 个中文 wrapper；采集器
 * `configureOriginal()` 强制写 `translationService:'google'` 并
 * `chrome.runtime.reload()` 让配置生效，只得到 421 个。此前所有单因素
 * A/B 都在采集器流程里做，无法分离「引擎」与「reload / patch」。
 *
 * 做法（**两阶段、全程不 reload**）：
 *   阶段 1：用固定 `--user-data-dir` 启动 Edge（只装原版），通过 CDP
 *           在原版 SW 里把 `fullLocalUserConfig` 写好，然后**关闭浏览器**
 *           ⇒ 配置持久化进 profile 的 LevelDB。
 *   阶段 2：用**同一个 profile** 重启，SW 首次启动即从 storage 读到目标
 *           引擎（不需要任何运行时 patch / reload），再按干净探针的流程
 *           触发 `translateTheWholePage`、滚动到底、等待、统计。
 *
 * 用法：
 *   PROBE_ENGINE=google node tools/probe-engine-effect.mjs
 *   PROBE_ENGINE=bing   node tools/probe-engine-effect.mjs
 *   PROBE_ENGINE=       node tools/probe-engine-effect.mjs   # 默认引擎（基线）
 *
 * 判读：若 `google` 明显掉到 ~421 而默认/bing 保持 ~507 ⇒ 421 是原版在
 * google 引擎下的**真实行为**，采集器没有 bug，矩阵多译指标可信，
 * F-030「采集环境假差异」的结论需要推翻。
 */
import puppeteer from 'puppeteer-core'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { rmSync } from 'node:fs'

const ORIGINAL = join(homedir(), 'translator-agent-original-plugin')
const URL_ = 'https://en.wikipedia.org/wiki/Translation'
const EDGE = '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
const ENGINE = (process.env.PROBE_ENGINE ?? '').trim()
const WAIT_MS = Number(process.env.PROBE_WAIT_MS ?? 12000)
const PROFILE = process.env.PROBE_PROFILE ?? '/tmp/ta-probe-engine-profile'

const ARGS = [
  '--no-sandbox',
  '--disable-gpu',
  '--disable-dev-shm-usage',
  '--no-first-run',
  '--disable-features=DisableLoadExtensionCommandLineSwitch',
  '--enable-unsafe-extension-debugging',
  `--disable-extensions-except=${ORIGINAL}`,
  `--load-extension=${ORIGINAL}`,
]

const findSw = (browser) =>
  browser
    .targets()
    .find((t) => t.type() === 'service_worker' && t.url().startsWith('chrome-extension://'))

const INSPECT = () => {
  const hasHan = (s) => /[一-龥]/.test(s || '')
  const wrappers = Array.from(document.querySelectorAll('.immersive-translate-target-wrapper'))
  const refs = Array.from(document.querySelectorAll('span.mw-reference-text, span.reference-text'))
  const cites = Array.from(document.querySelectorAll('ol.references cite, ol li cite.citation'))
  const stat = (list) =>
    list.reduce(
      (acc, el) => {
        const w = el.querySelector('.immersive-translate-target-wrapper')
        if (w) acc.withWrapper += 1
        if (w && hasHan(w.innerText || w.textContent)) acc.withHan += 1
        return acc
      },
      { total: list.length, withWrapper: 0, withHan: 0 },
    )
  return {
    wrappers: wrappers.length,
    hanWrappers: wrappers.filter((w) => hasHan(w.innerText || w.textContent)).length,
    marked: document.querySelectorAll('[data-imt-p]').length,
    imtState: document.documentElement?.getAttribute('imt-state') ?? '',
    refSpans: stat(refs),
    cites: stat(cites),
  }
}

// profile 每次都从干净状态开始；仅删除本工具自己创建的临时目录
rmSync(PROFILE, { recursive: true, force: true })

// ---------- 阶段 1：预置配置 ----------
if (ENGINE) {
  const b1 = await puppeteer.launch({
    executablePath: EDGE,
    headless: true,
    userDataDir: PROFILE,
    args: ARGS,
    protocolTimeout: 120_000,
  })
  await new Promise((r) => setTimeout(r, 3500))
  const sw1 = findSw(b1)
  if (!sw1) throw new Error('阶段 1 未找到原版 SW')
  const w1 = await sw1.worker()
  const written = await w1.evaluate(async (engine) => {
    const all = await chrome.storage.local.get(null)
    const cur =
      all.fullLocalUserConfig && typeof all.fullLocalUserConfig === 'object'
        ? all.fullLocalUserConfig
        : {}
    await chrome.storage.local.set({
      fullLocalUserConfig: {
        ...cur,
        translationService: engine,
        translationMode: 'dual',
        targetLanguage: 'zh-CN',
        translationPosition: 'after',
        userTranslationServices: {},
      },
    })
    const now = await chrome.storage.local.get('fullLocalUserConfig')
    return now.fullLocalUserConfig
  }, ENGINE)
  console.log(`阶段 1 预置引擎=${ENGINE}:`, JSON.stringify(written).slice(0, 320))
  await b1.close()
  await new Promise((r) => setTimeout(r, 1500))
} else {
  console.log('阶段 1 跳过（不写配置 → 原版内置默认引擎）')
}

// ---------- 阶段 2：干净探针流程 ----------
const b2 = await puppeteer.launch({
  executablePath: EDGE,
  headless: true,
  userDataDir: PROFILE,
  args: ARGS,
  protocolTimeout: 180_000,
})

try {
  await new Promise((r) => setTimeout(r, 4000))
  const sw2 = findSw(b2)
  if (!sw2) throw new Error('阶段 2 未找到原版 SW')
  const w2 = await sw2.worker()

  const cfg = await w2.evaluate(async () => {
    const a = await chrome.storage.local.get(null)
    const c = a.fullLocalUserConfig || {}
    return {
      translationService: c.translationService,
      translationMode: c.translationMode,
      targetLanguage: c.targetLanguage,
      userTranslationServices: c.userTranslationServices,
    }
  })
  console.log('阶段 2 SW 启动时读到的配置:', JSON.stringify(cfg))

  // 清「这个 URL 已翻译」缓存（不需要 reload）
  await w2.evaluate(async () => {
    const all = await chrome.storage.local.get(null)
    const kill = Object.keys(all).filter((k) => /activeTabTranslated/i.test(k))
    if (kill.length) await chrome.storage.local.remove(kill)
    return kill.length
  })

  const page = await b2.newPage()
  await page.goto(URL_, { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await new Promise((r) => setTimeout(r, 5000))

  const tabs = await w2.evaluate(async () => {
    const t = await chrome.tabs.query({})
    return t.map((x) => ({ id: x.id, url: x.url }))
  })
  const tabId = tabs.find((t) => t.url?.includes('en.wikipedia.org'))?.id
  if (!tabId) throw new Error('找不到 P4 tabId')

  await w2.evaluate(async (id) => {
    await chrome.tabs.sendMessage(
      id,
      {
        to: 'content:main',
        from: 'popup:main',
        payload: {
          method: 'updateContextState',
          data: { targetLanguage: 'zh-CN', trigger: 'popup' },
        },
      },
      { frameId: 0 },
    )
  }, tabId)
  const sent = await w2.evaluate(async (id) => {
    try {
      const r = await chrome.tabs.sendMessage(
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
      return 'ok:' + JSON.stringify(r ?? null)
    } catch (e) {
      return 'err:' + String(e?.message ?? e)
    }
  }, tabId)
  console.log('触发:', sent)

  for (let i = 0; i < 12; i += 1) {
    await new Promise((r) => setTimeout(r, 2000))
    const n = await page.evaluate(
      () => document.querySelectorAll('.immersive-translate-target-wrapper').length,
    )
    if (n > 20) break
  }
  await page.evaluate(async () => {
    const step = window.innerHeight
    const h = document.body.scrollHeight
    for (let y = 0; y < h; y += step) {
      window.scrollTo(0, y)
      await new Promise((r) => setTimeout(r, 700))
    }
  })
  await new Promise((r) => setTimeout(r, WAIT_MS))

  const out = await page.evaluate(INSPECT)
  console.log(`\n=== 引擎 ${ENGINE || '<默认>'} · 结果 ===`)
  console.log(JSON.stringify(out, null, 1))
  await page.close().catch(() => undefined)
} catch (e) {
  console.log('❌ 探针失败:', e.message?.slice(0, 300) ?? e)
} finally {
  await b2.close().catch(() => undefined)
}
