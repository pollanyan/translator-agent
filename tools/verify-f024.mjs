#!/usr/bin/env node
/**
 * 验证 F-024 修复是否**在真浏览器里生效**（不写任何对比矩阵结果）。
 *
 * 背景：上一轮（2026-11-06 白天）试过「隐藏容器只放行 select 子树」，
 * 在 Chrome 接管模式里两次重采指标一字未变 —— 怀疑是 unpacked 扩展的
 * content script 没真正重载。本脚本用**全新 Edge 进程**、`--load-extension`
 * 只装本项目 `dist/`，每次都从磁盘加载最新代码，不复用任何旧实例。
 *
 * 判据（P1 = docs.python.org/3/tutorial/introduction.html）：
 *   - 修复前：我们侧 option 段落 39 个，隐藏组 `DIV:nth-child(1)` **0 个**；
 *   - 修复后：隐藏组应出现约 20 个译文 wrapper（原版是 20 个）。
 *
 * 用法：node tools/verify-f024.mjs [--url=...]
 */
import puppeteer from 'puppeteer-core'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const DIST = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'dist')
const args = Object.fromEntries(
  process.argv
    .slice(2)
    .map((a) => a.replace(/^--/, '').split('='))
    .filter(([k, v]) => k && v),
)
const URL_ = args.url ?? 'https://docs.python.org/3/tutorial/introduction.html'
const EDGE = '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'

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
    `--disable-extensions-except=${DIST}`,
    `--load-extension=${DIST}`,
  ],
  protocolTimeout: 120_000,
})

try {
  await new Promise((r) => setTimeout(r, 3500))
  const swTargets = browser
    .targets()
    .filter((t) => t.type() === 'service_worker' && t.url().startsWith('chrome-extension://'))
  console.log(
    '我们的 SW:',
    swTargets.map((t) => t.url().slice(0, 90)),
  )
  if (!swTargets.length) throw new Error('未找到我们的 service worker')
  const worker = await swTargets[0].worker()
  if (!worker) throw new Error('SW worker 未就绪')

  const page = await browser.newPage()
  await page.goto(URL_, { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await new Promise((r) => setTimeout(r, 4000))

  const tabs = await worker.evaluate(async () => {
    const t = await chrome.tabs.query({})
    return t.map((x) => ({ id: x.id, url: x.url }))
  })
  const tabId = tabs.find((t) => t.url?.includes('docs.python.org'))?.id ?? tabs[0]?.id
  console.log('目标 tabId:', tabId)

  const sent = await worker.evaluate(async (id) => {
    try {
      const r = await chrome.tabs.sendMessage(id, {
        type: 'translate:start',
        payload: { to: 'zh-CN' },
      })
      return 'sent:' + JSON.stringify(r ?? null)
    } catch (e) {
      return 'err:' + String(e?.message ?? e)
    }
  }, tabId)
  console.log('触发 translate:start:', sent)

  // 等翻译收敛（首屏 + 视口增量；skipIgnore 段落应立即入队）
  for (let i = 0; i < 20; i += 1) {
    await new Promise((r) => setTimeout(r, 1500))
    const n = await page.evaluate(
      () => document.querySelectorAll('.immersive-translate-target-wrapper').length,
    )
    if (i % 4 === 0) console.log(`  t=${((i + 1) * 1.5).toFixed(1)}s wrappers=${n}`)
  }

  const result = await page.evaluate(() => {
    const wrappers = Array.from(document.querySelectorAll('.immersive-translate-target-wrapper'))
    const topGroup = (w) => {
      let el = w
      const parts = []
      while (el && el.parentElement && el.parentElement !== document.body) {
        const p = el.parentElement
        const nth = Array.from(p.children).indexOf(el) + 1
        parts.unshift(`${el.tagName}:nth-child(${nth})`)
        el = p
      }
      const bodyChild = el
      const nth = bodyChild?.parentElement
        ? Array.from(bodyChild.parentElement.children).indexOf(bodyChild) + 1
        : 0
      return `${bodyChild?.tagName ?? '?'}:nth-child(${nth})`
    }
    const groups = {}
    let optionCount = 0
    for (const w of wrappers) {
      const k = topGroup(w)
      groups[k] = (groups[k] || 0) + 1
      if (/OPTION/i.test(w.parentElement?.tagName ?? '') || w.querySelector('option'))
        optionCount += 1
    }
    // 隐藏组里的 wrapper：祖先链含 DIV:nth-child(1) 且该 div 是 display:none
    const hiddenWrappers = wrappers.filter((w) => {
      let el = w.parentElement
      while (el && el !== document.body) {
        if (el.tagName === 'DIV' && getComputedStyle(el).display === 'none') return true
        el = el.parentElement
      }
      return false
    }).length
    return { total: wrappers.length, groups, optionCount, hiddenWrappers }
  })
  console.log('\n=== 结果 ===')
  console.log('总 wrapper:', result.total)
  console.log('按 body 直属子元素的分组:', JSON.stringify(result.groups))
  console.log('隐藏容器内的 wrapper:', result.hiddenWrappers, '（修复前 0，原版约 20）')
  console.log(
    result.hiddenWrappers >= 10
      ? '✅ F-024 修复生效：隐藏下拉的 option 已被翻译'
      : '❌ 仍为 0 / 过少：改动未生效或机制判断有误',
  )
  await page.close().catch(() => undefined)
} catch (e) {
  console.log('❌ 验证失败:', e.message?.slice(0, 300) ?? e)
} finally {
  await browser.close().catch(() => undefined)
}
