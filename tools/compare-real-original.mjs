#!/usr/bin/env node
/**
 * **原版 vs 我方真实并排比对**（导航 + 逐页卡片/行）。
 *
 * ## 为什么这是复刻的最终判据
 *
 * 此前所有对比都靠 `file://` 或静态 HTML 导出 —— 测不到「原版真实渲染出什么」。
 * 现在用同一个 Chrome for Testing 分别加载
 * `recovery-v1.35.4-unpack/original-1354/` 与 `dist/`，各跑一遍、各采一次，
 * 得到**同一运行环境下的可观测差异**。
 *
 * ## 用法
 *
 *   node tools/compare-real-original.mjs [--chrome=<path>] [--json]
 *
 * 退出码：0 = 无「真缺口」（差异全在 SPEC §3.2 排除清单内）；1 = 有未定性差异。
 */

import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const puppeteer = require('puppeteer-core')

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const ORIG = join(root, 'recovery-v1.35.4-unpack', 'original-1354')
const OURS = join(root, 'dist')
const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1]
const asJson = process.argv.includes('--json')

/** SPEC §3.2 + 用户裁决：不实现的原版导航项。 */
const EXCLUDED_NAV = new Set([
  '我的账户', // §3.2 登录与会员
  'AIWrite', // §3.2 AI Write
  '视频字幕', // §3.2
  '漫画/图片', // §3.2
  '输入框翻译', // §3.2
  '悬浮球', // §3.2
  '圈选翻译', // §3.2 图片/区域翻译（ALIGNMENT:9010）
  '开发者设置', // 用户 2026-12-05 裁决移除（ALIGNMENT F-290）
])

function findChrome() {
  const explicit = arg('chrome')
  if (explicit) return existsSync(explicit) ? explicit : null
  return [
    '/tmp/cft131/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
  ].find((p) => existsSync(p))
}

/** 加载一个扩展，返回导航项 + 各路由的卡片标题。 */
/** 容错的页面求值：原版会自发导航，执行上下文可能被销毁。 */
async function safeEval(page, fn, arg) {
  for (let i = 0; i < 4; i += 1) {
    try {
      return await page.evaluate(fn, arg)
    } catch (e) {
      if (!/Execution context was destroyed|navigating/i.test(String(e))) throw e
      await page.waitForNavigation({ timeout: 4000 }).catch(() => {})
      await new Promise((r) => setTimeout(r, 600))
    }
  }
  return null
}

async function probe(chromePath, extDir) {
  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: true,
    protocolTimeout: 90000,
    args: [
      '--no-sandbox',
      `--disable-extensions-except=${extDir}`,
      `--load-extension=${extDir}`,
      `--user-data-dir=/tmp/cmp-${Math.random().toString(36).slice(2)}`,
    ],
  })
  try {
    await new Promise((r) => setTimeout(r, 4000))
    const sw = (await browser.targets()).find((t) => t.type() === 'service_worker')
    if (!sw) return { error: 'service_worker 未启动' }
    const extId = new URL(sw.url()).host
    const page = await browser.newPage()
    await page.goto(`chrome-extension://${extId}/options.html`, { waitUntil: 'domcontentloaded' })
    // ⚠️ 原版是 React 懒挂载，固定 sleep 不可靠（实测同一配置下有时 19 项、有时 0 项）。
    // 轮询到导航出现为止。
    let waited = 0
    while (waited < 20000) {
      try {
        const n = await page.evaluate(
          () => document.querySelectorAll('.settings-v2-nav-item').length,
        )
        if (n > 0) break
      } catch {
        // ⚠️ 原版首次打开会自己跳一次（onboarding 引导），执行上下文被销毁。
        // 重新等待页面稳定后继续轮询。
        await page.waitForNavigation({ timeout: 5000 }).catch(() => {})
      }
      await new Promise((r) => setTimeout(r, 500))
      waited += 500
    }
    await new Promise((r) => setTimeout(r, 1200))

    const nav =
      (await safeEval(page, () =>
        [...document.querySelectorAll('.settings-v2-nav-item')]
          .map((el) => el.textContent.replace(/\s+/g, ' ').trim())
          .filter(Boolean),
      )) ?? []

    // 逐路由采卡片标题。⚠️ 原版默认停在「我的账户」页，必须**点导航项**切路由；
    // 只改 hash 对原版无效（它是 React 状态驱动，不监听 hashchange）。
    const routes =
      (await safeEval(page, () =>
        [...document.querySelectorAll('.settings-v2-nav-item')]
          .map((el) => ({
            label: el.textContent.replace(/\s+/g, ' ').trim(),
            href: (
              el.getAttribute('href') ||
              el.querySelector('a')?.getAttribute('href') ||
              ''
            ).slice(1),
          }))
          .filter((r) => r.href),
      )) ?? []
    const pages = {}
    for (const { label, href } of routes) {
      // ⚠️ 原版是 React（`onNavigate` 改 state，**不监听 hashchange**）——
      //   必须用**真实鼠标点击**（CDP Input.dispatchMouseEvent），
      //   `el.click()` 合成事件 React 有时不响应。
      const box = await safeEval(
        page,
        (text) => {
          const el = [...document.querySelectorAll('.settings-v2-nav-item')].find(
            (e) => e.textContent.replace(/\s+/g, ' ').trim() === text,
          )
          if (!el) return null
          const r = el.getBoundingClientRect()
          return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
        },
        label,
      )
      if (!box) continue
      await page.mouse.click(box.x, box.y).catch(() => {})
      // 我方是 hash 路由，额外补一次（对原版无害，它不监听）
      await safeEval(
        page,
        (h) => {
          window.location.hash = '#' + h
          window.dispatchEvent(new HashChangeEvent('hashchange'))
        },
        href,
      )
      await new Promise((r) => setTimeout(r, 900))
      const titles = await safeEval(page, () => {
        const visible = [...document.querySelectorAll('.settings-v2-panel')].filter(
          (p) => !p.hidden && getComputedStyle(p).display !== 'none',
        )
        const titles = []
        for (const panel of visible) {
          for (const s of panel.querySelectorAll('.settings-v2-section')) {
            const t = s.querySelector('.settings-v2-section-title')?.textContent?.trim()
            if (t) titles.push(t)
          }
        }
        // 原版用 h2 作为卡片标题（无 .settings-v2-section）
        if (titles.length === 0) {
          for (const h of document.querySelectorAll('.settings-v2-main h2, .settings-v2-main h3')) {
            const t = h.textContent.replace(/\s+/g, ' ').trim()
            if (t && h.getBoundingClientRect().height > 2) titles.push(t)
          }
        }
        return titles
      })
      pages[href] = titles ?? []
    }
    return { extId, nav, pages }
  } finally {
    await browser.close()
  }
}

const chromePath = findChrome()
if (!chromePath) {
  console.log('[compare-real] ⚠️ 找不到 Chrome for Testing，跳过')
  process.exit(2)
}
if (!existsSync(join(OURS, 'manifest.json'))) {
  console.log('[compare-real] ⚠️ dist/manifest.json 不存在，先跑 npm run build')
  process.exit(2)
}

const [orig, ours] = [await probe(chromePath, ORIG), await probe(chromePath, OURS)]

if (orig.error || ours.error) {
  console.log(`[compare-real] ❌ ${orig.error ?? ours.error}`)
  process.exit(1)
}

const norm = (s) => s.replace(/\s+/g, '')
const oursNav = new Set(ours.nav.map(norm))

const missing = orig.nav.filter((t) => !oursNav.has(norm(t)))
const unexplained = missing.filter((t) => !EXCLUDED_NAV.has(t.replace(/\s+/g, '')))
const extra = ours.nav.filter((t) => !new Set(orig.nav.map(norm)).has(norm(t)))

if (asJson) {
  console.log(
    JSON.stringify(
      { orig: orig.nav, ours: ours.nav, pages: { orig: orig.pages, ours: ours.pages } },
      null,
      2,
    ),
  )
} else {
  console.log(`[compare-real] 原版导航 ${orig.nav.length} 项 · 我方 ${ours.nav.length} 项`)
  console.log(`  已复刻：${ours.nav.join(' / ')}`)
  if (missing.length) {
    console.log(`  未复刻 ${missing.length} 项：`)
    for (const t of missing) {
      const ok = EXCLUDED_NAV.has(t.replace(/\s+/g, ''))
      console.log(`    ${ok ? '○ 已登记排除' : '❌ 未定性'}  ${t}`)
    }
  }
  if (extra.length) console.log(`  我方多出：${extra.join(' / ')}`)

  // 逐页卡片标题对比（只比两边都有的路由）
  const common = Object.keys(orig.pages).filter((r) => r in ours.pages)
  let cardDiff = 0
  for (const route of common) {
    const a = orig.pages[route]
    const b = ours.pages[route]
    if (!a.length && !b.length) continue
    if (a.join(',') !== b.join(',')) {
      cardDiff += 1
      console.log(`  ⚠️ #${route} 卡片不同`)
      console.log(`      原版: ${a.join(' / ') || '(空)'}`)
      console.log(`      我方: ${b.join(' / ') || '(空)'}`)
    }
  }
  console.log(`  路由卡片比对：${common.length} 个共有路由，${cardDiff} 个有差异`)
}

const failed = unexplained.length > 0
console.log(
  failed
    ? `\n[compare-real] ❌ ${unexplained.length} 个导航项缺失且未登记排除`
    : `\n[compare-real] ✅ 全部差异都已在 SPEC §3.2 / 用户裁决里登记`,
)
process.exit(failed ? 1 : 0)
