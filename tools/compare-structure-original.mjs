#!/usr/bin/env node
/**
 * **原版 vs 我方 真实页面「结构 / 布局」并排比对**。
 *
 * 用户 2026-12-07 定调：
 * > 在实测时，不要精确比较翻译后的实际内容（肯定有差异），
 * > 主要关注一下网页结构与布局是否是否有差异
 *
 * ## 与 `compare-real-original.mjs` 的分工
 *
 * - `compare-real-original.mjs`：**设置页 UI**（导航项 / 卡片 / 行）静态并排。
 * - 本脚本：**内容页翻译后的 DOM 结构**——两侧各加载真实扩展、各翻译同一页面，
 *   比较 **译文 wrapper 的挂载位置、数量、表格尺寸、横向溢出、文档高度**。
 *   **不比较译文文本**。
 *
 * ## 口径必须一致（踩过的坑）
 *
 * 原版 `content_main.js` 的 `uot()`（`if (e.state.translationArea === "main")`）
 * 只在**正文**口径给 `header` / `footer:last-of-type` / `nav` 打
 * `default-translate="no"`；整页口径不打标 ⇒ `[default-translate] a`
 * 正则排除（`excludeSelectorsRegexes`）随之失效 ⇒ nav 短链接被翻译。
 *
 * 所以两侧必须**用同一个口径**：
 * - 原版：`translateTheWholePage`（popup 的「整页翻译」）
 * - 我方：`translate:page` + `payload.area = 'body'`
 *
 * 混用口径会得到「原版 28 / 我方 27」这类假差异（实测踩过）。
 *
 * ## 用法
 *
 *   node tools/compare-structure-original.mjs [--chrome=<path>] [--pages=a,b]
 *
 * 退出码：0 = 结构一致；1 = 有差异（打印差异项）。
 */

import { createRequire } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const puppeteer = require('puppeteer-core')

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const ORIG = join(root, 'recovery-v1.35.4-unpack', 'original-1354')
const OURS = join(root, 'dist')
const FIXTURES = join(root, 'tests', 'comparison', 'fixtures')

const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1]

/** 结构比对用夹具（真实站点特征，非逐字节快照资产）。 */
const DEFAULT_PAGES = ['wikipedia-style', 'docs-style', 'shadow-dom']

function findChrome() {
  const explicit = arg('chrome')
  if (explicit) return existsSync(explicit) ? explicit : null
  return [
    '/tmp/cft131/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
  ].find((p) => existsSync(p))
}

/** 采集结构指纹：译文 wrapper 的挂载位置 + 布局度量（**不含译文文本**）。 */
function measure() {
  const W = '.immersive-translate-target-wrapper'
  const sig = []
  const shadowDetails = []
  let shadowWrappers = 0

  /** 递归收集（含影子树）。 */
  const collect = (root, isShadow) => {
    for (const w of root.querySelectorAll(W)) {
      const parent = w.parentElement
      if (!parent) continue
      // 源文本 = 父元素里除译文 wrapper 之外的所有文本（两侧同口径）
      const src = [...parent.childNodes]
        .filter((n) => !(n.classList && n.classList.contains('immersive-translate-target-wrapper')))
        .map((n) => n.textContent || '')
        .join('')
        .replace(/\s+/g, ' ')
        .trim()
      // 影子树内的条目加前缀，避免与光 DOM 同标签同文本混淆
      sig.push(`${isShadow ? '[shadow]' : ''}${parent.tagName}|${src.slice(0, 30)}`)
    }
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) {
        const n = el.shadowRoot.querySelectorAll(W).length
        if (n) {
          shadowDetails.push(`${el.tagName}:${n}`)
          shadowWrappers += n
        }
        collect(el.shadowRoot, true)
      }
    }
  }
  collect(document, false)

  const lightWrappers = document.querySelectorAll(W).length
  return {
    // 「wrapper 数」= 光 DOM + 影子树（真实页面里 web component 的译文也算）
    wrappers: lightWrappers + shadowWrappers,
    lightWrappers,
    sig,
    shadows: shadowDetails,
    headings: [...document.querySelectorAll('h1,h2,h3')].map((h) => ({
      tag: h.tagName,
      // 取整到 4px，避免译文行高在亚像素级抖动被当成布局差异
      y: Math.round((h.getBoundingClientRect().top + scrollY) / 4) * 4,
    })),
    tables: [...document.querySelectorAll('table')].map((t) => ({
      rows: t.rows.length,
      cols: t.rows[0]?.cells.length || 0,
      w: Math.round(t.getBoundingClientRect().width),
    })),
    overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  }
}

async function runOne(chrome, extDir, kind, html) {
  const srv = createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    res.end(html)
  })
  await new Promise((r) => srv.listen(0, r))
  const port = srv.address().port
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: true,
    protocolTimeout: 180000,
    args: [
      '--no-sandbox',
      `--disable-extensions-except=${extDir}`,
      `--load-extension=${extDir}`,
      `--user-data-dir=/tmp/cs-${Math.random().toString(36).slice(2)}`,
      '--lang=zh-CN',
    ],
  })
  try {
    let swTarget = null
    for (let i = 0; i < 60 && !swTarget; i += 1) {
      swTarget = (await browser.targets()).find(
        (t) => t.type() === 'service_worker' && t.url().includes('background.js'),
      )
      if (!swTarget) await new Promise((r) => setTimeout(r, 500))
    }
    if (!swTarget) throw new Error('service worker 未启动')
    const extId = new URL(swTarget.url()).host

    // 原版首启会自己开 onboarding 引导页；关掉以免干扰采集。
    for (const p of await browser.pages()) {
      if (p.url().includes('onboarding') || p.url() === 'about:blank')
        await p.close().catch(() => {})
    }

    // 驱动页：扩展上下文才能调 chrome.tabs.sendMessage / chrome.runtime.sendMessage。
    const driver = await browser.newPage()
    await driver.goto(`chrome-extension://${extId}/popup.html`, { waitUntil: 'domcontentloaded' })
    await new Promise((r) => setTimeout(r, 3000))

    const page = await browser.newPage()
    await page.setViewport({ width: 1280, height: 900 })
    await page.goto(`http://localhost:${port}/`, { waitUntil: 'domcontentloaded' })

    // 等 content_main 就绪（它会在 <html> 上写 page-theme 属性）。
    for (let i = 0; i < 20; i += 1) {
      const ready = await page.evaluate(
        () => !!document.documentElement.getAttribute('data-immersive-translate-page-theme'),
      )
      if (ready) break
      await new Promise((r) => setTimeout(r, 700))
    }
    await new Promise((r) => setTimeout(r, 2500))

    const tabId = await driver.evaluate(async () => {
      const tabs = await chrome.tabs.query({})
      return tabs.find((t) => (t.url || '').startsWith('http://'))?.id
    })

    // 统一「整页」口径（见文件头注释）。
    const send = () =>
      driver.evaluate(
        async (tid, side) => {
          try {
            if (side === 'ours') {
              return JSON.stringify(
                await chrome.runtime.sendMessage({
                  type: 'translate:page',
                  payload: { to: 'zh-CN', from: 'en', area: 'body' },
                  tabId: tid,
                }),
              )
            }
            return JSON.stringify(
              await chrome.tabs.sendMessage(tid, {
                to: `content:main:${tid}`,
                from: 'popup:popup',
                payload: {
                  method: 'translateTheWholePage',
                  data: { trigger: 'popup', startedAt: Date.now() },
                },
              }),
            )
          } catch (e) {
            return `ERR ${String((e && e.message) || e).slice(0, 90)}`
          }
        },
        tabId,
        kind,
      )

    // content 侧 handler 就绪时机不稳 ⇒ 轮询 + 重发。
    // ⚠️ **必须等「数量稳定」而不是「>0」**：原版与我们的分批/视口调度都会
    // 陆续插入 wrapper，见到第一个就采集会拿到**半完成**状态
    // （实测：docs 页只采到 25/32，误报 7 条「仅原版有 wrapper」）。
    await send()
    let prev = -1
    let stable = 0
    for (let i = 0; i < 24; i += 1) {
      await new Promise((r) => setTimeout(r, 2500))
      // ⚠️ 必须数**含影子树**的总数：纯 Shadow DOM 页面（`shadow-dom.html`）
      // 光 DOM 里 0 个 wrapper、影子树里 1 个，用 `document.querySelectorAll`
      // 会永远看到 0 ⇒ 稳定判定失效 ⇒ 采集到空结果。
      const n = await page.evaluate(() => {
        const W = '.immersive-translate-target-wrapper'
        let c = document.querySelectorAll(W).length
        document.querySelectorAll('*').forEach((e) => {
          if (e.shadowRoot) c += e.shadowRoot.querySelectorAll(W).length
        })
        return c
      })
      if (n > 0 && n === prev) stable += 1
      else stable = 0
      prev = n
      // 连续 5 次（≈12.5s）数量不变 ⇒ 视为渲染完成（留足分批渲染的时间）
      if (stable >= 5) break
      // ⚠️ **只重发一次**（content handler 可能还没就绪）。
      // 反复重发会让 `translate:page` 走「先还原再翻」⇒ 已渲染的译文被清掉，
      // 实测会得到 light=0 的假失败。
      if (n === 0 && i === 2) await send()
    }

    return await page.evaluate(measure)
  } finally {
    await browser.close()
    srv.close()
  }
}

function diff(page, a, b) {
  const problems = []
  if (a.wrappers !== b.wrappers) problems.push(`wrapper 数 ${a.wrappers} vs ${b.wrappers}`)
  if (a.overflowX !== b.overflowX) problems.push(`横向溢出 ${a.overflowX} vs ${b.overflowX}`)
  const sa = new Set(a.sig)
  const sb = new Set(b.sig)
  for (const x of sa) if (!sb.has(x)) problems.push(`仅原版有 wrapper: ${x}`)
  for (const x of sb) if (!sa.has(x)) problems.push(`仅我方有 wrapper: ${x}`)
  if (a.sig.length === b.sig.length) {
    for (let i = 0; i < a.sig.length; i += 1) {
      if (a.sig[i] !== b.sig[i]) {
        problems.push(`wrapper 顺序 @${i}: ${a.sig[i]} vs ${b.sig[i]}`)
        break
      }
    }
  }
  const show = (list) => list.map((t) => `${t.rows}x${t.cols}@${t.w}`).join(',')
  if (show(a.tables) !== show(b.tables)) {
    problems.push(`表格尺寸 ${show(a.tables)} vs ${show(b.tables)}`)
  }
  // 标题纵向位置：**只统计「块数/顺序不一致」的硬差异**。
  //
  // ⚠️ 绝对 y 值必然有差：译文措辞不同 ⇒ 换行数不同 ⇒ 后续块整体位移
  // （实测同结构页面差 4–16px）。用户口径是「不精确比较翻译内容」，
  // 所以这里只比**标题数量与顺序**；纵向位移过大（> 200px，说明某块
  // 塌陷或换行数剧变）才报。
  const tags = (list) => list.map((h) => h.tag).join(',')
  if (tags(a.headings) !== tags(b.headings)) {
    problems.push(`标题结构 ${tags(a.headings)} vs ${tags(b.headings)}`)
  } else {
    for (let i = 0; i < a.headings.length; i += 1) {
      const delta = Math.abs((b.headings[i]?.y ?? 0) - (a.headings[i]?.y ?? 0))
      if (delta > 200) {
        problems.push(`标题 #${i} 纵向位移 ${delta}px（超过 200px，疑似块塌陷）`)
        break
      }
    }
  }
  if (a.shadows.join() !== b.shadows.join()) {
    problems.push(`shadow 内 wrapper ${a.shadows.join()} vs ${b.shadows.join()}`)
  }
  return problems
}

const chrome = findChrome()
if (!chrome) {
  console.error('找不到 Chrome for Testing（--chrome=<path> 指定，或解压到 /tmp/cft131）')
  process.exit(2)
}
if (!existsSync(OURS)) {
  console.error('dist/ 不存在，先 npm run build')
  process.exit(2)
}

const pages = arg('pages')?.split(',').filter(Boolean) ?? DEFAULT_PAGES
let failed = 0
for (const name of pages) {
  const file = join(FIXTURES, `${name}.html`)
  if (!existsSync(file)) {
    console.error(`跳过 ${name}：夹具不存在`)
    continue
  }
  const html = readFileSync(file, 'utf8')
  const orig = await runOne(chrome, ORIG, 'orig', html)
  const ours = await runOne(chrome, OURS, 'ours', html)
  const problems = diff(name, orig, ours)
  const mark = problems.length === 0 ? '✅' : '❌'
  console.log(`${mark} ${name}  wrapper ${orig.wrappers}=${ours.wrappers}`)
  if (problems.length) {
    failed += 1
    for (const p of problems) console.log(`    ${p}`)
  }
}
process.exit(failed === 0 ? 0 : 1)
