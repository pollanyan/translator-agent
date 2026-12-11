#!/usr/bin/env node
/**
 * D-019 定案探针：原版**实际翻译后**，`span.mw-reference-text` /
 * `cite.citation` 有没有被遍历标记、有没有译文 wrapper。
 *
 * 背景（2026-11-06 晚）：
 *   P4 Notes/References 里这些节点我们译了、原版没译（原版侧
 *   `visible` 里仍是英文）。它们可见、尺寸正常，配置和 bundle 里
 *   都没有专用排除选择器 ⇒ 需要区分：
 *     (a) `F()` 遍历时就把这些节点 REJECT 了（没有 mark / wrapper）
 *     (b) 遍历到了、甚至发了请求，但**渲染阶段不插入** wrapper
 *     (c) 段落被 `GC()` 聚到别的锚点（wrapper 在父级 `LI`/`OL` 上）
 *
 * 用**全新 Edge 进程**只装原版扩展（避开接管实例缓存），
 * 触发 `translateTheWholePage`，滚动到底，然后逐项统计。
 *
 * 用法：node tools/probe-original-reference-marks.mjs [--seconds=60]
 */
import puppeteer from 'puppeteer-core'
import { join } from 'node:path'
import { resolveOriginalPluginDir } from './lib/original-plugin.mjs'

const ORIGINAL = resolveOriginalPluginDir()
const DIST = join(process.cwd(), 'dist')
const URL_ = 'https://en.wikipedia.org/wiki/Translation'
const EDGE = '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
const args = Object.fromEntries(
  process.argv
    .slice(2)
    .map((a) => a.replace(/^--/, '').split('='))
    .filter(([k, v]) => k && v),
)
const SECONDS = Number(args.seconds ?? 75)
// 原版 unpacked 扩展 id（manifest key 固定，Chrome/Edge 一致）
const ORIGINAL_ID = 'fnefmoegejgafilhncomljhhpdfombak'
/** 同时装载我们的 dist，用于验证「双扩展共存」是否压低原版译文数。 */
const BOTH = Boolean(args.withBothExtensions)
const LOADED = BOTH ? `${ORIGINAL},${DIST}` : ORIGINAL

const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: true,
  args: [
    '--no-sandbox',
    '--disable-gpu',
    '--disable-dev-shm-usage',
    '--no-first-run',
    '--disable-features=DisableLoadExtensionCommandLineSwitch',
    '--enable-unsafe-extension-debugging',
    `--disable-extensions-except=${LOADED}`,
    `--load-extension=${LOADED}`,
  ],
  protocolTimeout: 180_000,
})

/**
 * 每次都从当前 targets 重新拿 service worker。
 * `chrome.runtime.reload()` 会拆掉旧的 CDP worker 上下文，复用旧引用会
 * 报 `Runtime.callFunctionOn timed out`（2026-11-06 实测）。
 */
async function callWorker(fn, arg) {
  let lastErr
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const sws = browser
        .targets()
        .filter((t) => t.type() === 'service_worker' && t.url().startsWith('chrome-extension://'))
      const sw = sws.find((t) => t.url().includes(ORIGINAL_ID)) ?? sws[0]
      if (!sw) throw new Error('SW target 不存在')
      const w = await sw.worker()
      if (!w) throw new Error('SW worker 未就绪')
      return await w.evaluate(fn, arg)
    } catch (e) {
      lastErr = e
      await new Promise((r) => setTimeout(r, 1500))
    }
  }
  throw lastErr
}

const INSPECT = () => {
  const wrappers = document.querySelectorAll('.immersive-translate-target-wrapper')
  const refSpans = Array.from(
    document.querySelectorAll('span.mw-reference-text, span.reference-text'),
  )
  const cites = Array.from(document.querySelectorAll('ol.references cite, ol li cite.citation'))
  const normalP = Array.from(document.querySelectorAll('#mw-content-text p')).filter(
    (p) => (p.innerText || '').trim().length > 60,
  )
  const hasHan = (s) => /[一-龥]/.test(s || '')
  const stat = (list) => {
    let withWrapper = 0
    let withMark = 0
    let withPre = 0
    let ancestorWrapper = 0
    let withHan = 0
    for (const el of list) {
      if (el.querySelector('.immersive-translate-target-wrapper')) withWrapper += 1
      if (el.hasAttribute('data-imt-p')) withMark += 1
      if (el.hasAttribute('data-imt-pre')) withPre += 1
      if (el.closest('.immersive-translate-target-wrapper')) ancestorWrapper += 1
      // wrapper 内是否真有中文译文（有 wrapper ≠ 已翻译：可能是原文占位/loading）
      const w = el.querySelector('.immersive-translate-target-wrapper')
      if (w && hasHan(w.innerText || w.textContent)) withHan += 1
    }
    return { total: list.length, withWrapper, withHan, withMark, withPre, ancestorWrapper }
  }
  // 前 4 条参考文本的实际 innerText + wrapper 内容（判断是否仍是英文）
  const samples = refSpans.slice(0, 4).map((el) => {
    const w = el.querySelector('.immersive-translate-target-wrapper')
    return {
      text: (el.innerText || '').trim().slice(0, 70).replace(/\s+/g, ' '),
      cls: (el.className || '').toString().slice(0, 45),
      attrs: Array.from(el.attributes || [])
        .map((a) => `${a.name}=${a.value.slice(0, 20)}`)
        .slice(0, 8),
      hasWrapper: Boolean(w),
      wrapperText: (w?.innerText || w?.textContent || '').trim().slice(0, 90).replace(/\s+/g, ' '),
      wrapperHan: hasHan(w?.innerText || w?.textContent),
    }
  })
  const allWrappers = Array.from(wrappers)
  return {
    totalWrappers: wrappers.length,
    hanWrappers: allWrappers.filter((w) => hasHan(w.innerText || w.textContent)).length,
    oursWrappers: allWrappers.filter((w) => w.hasAttribute('data-imt-agent')).length,
    refSpans: stat(refSpans),
    cites: stat(cites),
    normalP: stat(normalP.slice(0, 40)),
    samples,
    imtState: document.documentElement?.getAttribute('imt-state') ?? '',
    markedTotal: document.querySelectorAll('[data-imt-p]').length,
    defaultTranslateTotal: document.querySelectorAll('[default-translate]').length,
    translateNoTotal: document.querySelectorAll('[translate=no]').length,
  }
}

/** 打印一次快照。 */
function report(label, out) {
  console.log(`\n=== ${label} ===`)
  console.log(
    `总 wrapper: ${out.totalWrappers} | 含中文: ${out.hanWrappers} | 我们的 wrapper: ${out.oursWrappers} | imt-state: ${out.imtState}`,
  )
  console.log(
    `[data-imt-p]: ${out.markedTotal} | [default-translate]: ${out.defaultTranslateTotal} | [translate=no]: ${out.translateNoTotal}`,
  )
  console.log('参考 span   :', JSON.stringify(out.refSpans))
  console.log('参考 cite   :', JSON.stringify(out.cites))
  console.log('普通 <p>    :', JSON.stringify(out.normalP), '（对照组）')
  if (label.includes('A')) {
    console.log('参考 span 样本:')
    for (const s of out.samples) console.log('  ', JSON.stringify(s))
  }
}

try {
  await new Promise((r) => setTimeout(r, 3500))
  const swList = browser
    .targets()
    .filter((t) => t.type() === 'service_worker' && t.url().startsWith('chrome-extension://'))
  if (!swList.length) throw new Error('未找到 service worker')
  const origSw = swList.find((t) => t.url().includes(ORIGINAL_ID)) ?? swList[0]
  console.log(
    '原版 SW:',
    origSw.url().slice(0, 90),
    '| 进程内 SW 数:',
    swList.length,
    '| 双扩展:',
    BOTH,
  )

  // 打印默认配置（用于和采集器 configureOriginal 的 patch 对照）
  const defaultConfig = await callWorker(async () => {
    const all = await chrome.storage.local.get(null)
    const c = all.fullLocalUserConfig || {}
    return {
      translationService: c.translationService,
      translationMode: c.translationMode,
      targetLanguage: c.targetLanguage,
      userTranslationServices: c.userTranslationServices,
    }
  })
  console.log('默认配置:', JSON.stringify(defaultConfig))

  // A/B：复刻采集器 configureOriginal 的 patch（google + 清 userTranslationServices），
  // 用于判断「探针翻满 507 段 / 采集器只有 421 段」是否由引擎配置造成。
  if (args.withCollectorConfig) {
    await callWorker(async () => {
      const all = await chrome.storage.local.get(null)
      const cur =
        all.fullLocalUserConfig && typeof all.fullLocalUserConfig === 'object'
          ? all.fullLocalUserConfig
          : {}
      await chrome.storage.local.set({
        fullLocalUserConfig: {
          ...cur,
          translationService: 'google',
          translationMode: 'dual',
          targetLanguage: 'zh-CN',
          translationPosition: 'after',
          userTranslationServices: {},
        },
      })
      setTimeout(() => chrome.runtime.reload(), 100)
    })
    await new Promise((r) => setTimeout(r, 8000))
    console.log('已应用采集器配置并重启 SW（后续调用均重新获取 worker）')
  }

  const page = await browser.newPage()
  await page.goto(URL_, { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await new Promise((r) => setTimeout(r, 5000))

  await callWorker(async () => {
    const all = await chrome.storage.local.get(null)
    const kill = Object.keys(all).filter((k) => /activeTabTranslated/i.test(k))
    if (kill.length) await chrome.storage.local.remove(kill)
    return kill.length
  })
  const tabs = await callWorker(async () => {
    const t = await chrome.tabs.query({})
    return t.map((x) => ({ id: x.id, url: x.url }))
  })
  const tabId = tabs.find((t) => t.url?.includes('en.wikipedia.org'))?.id
  if (!tabId) throw new Error('找不到 P4 tabId')

  await callWorker(async (id) => {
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
  const sent = await callWorker(async (id) => {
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
      return 'sent:' + JSON.stringify(r ?? null)
    } catch (e) {
      return 'err:' + String(e?.message ?? e)
    }
  }, tabId)
  console.log('触发:', sent)

  // 等翻译启动 + 滚动到底（复现采集器）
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
  await new Promise((r) => setTimeout(r, (SECONDS * 1000) / 4))

  // A：停在页面底部（尾部在视口内）
  report('A · 滚动到底、停在底部', await page.evaluate(INSPECT))

  // B：复现采集器 scrollThrough 的「回顶」，再等 6 秒
  await page.evaluate(() => window.scrollTo(0, 0))
  await new Promise((r) => setTimeout(r, 6000))
  report('B · 回顶后（采集器实际采样时刻）', await page.evaluate(INSPECT))

  console.log(
    '\n判读：若 A 的 withHan 明显高于 B ⇒ 尾部译文在回顶后被撤回/未渲染，' +
      '「多译」是采集器滚动口径问题；若两者都高 ⇒ 原版确实译了，' +
      '差异在采集器的段落抽取口径。',
  )
  await page.close().catch(() => undefined)
} catch (e) {
  console.log('❌ 探针失败:', e.message?.slice(0, 300) ?? e)
} finally {
  await browser.close().catch(() => undefined)
}
