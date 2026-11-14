/**
 * 页面稳定性探针（给对比矩阵选页用）。
 *
 * 问题：对比矩阵的指标只有在**两侧采集之间页面 DOM 不变**时才有意义。
 * GitHub（每次会话 DOM 都不同）、code.claude.com（cookie 弹窗 + 动态导航）
 * 因此指标失真。本工具对同一个 URL 开**多个独立会话**（各自的临时 profile），
 * 抓「可见文本块集合」，比较会话之间的相似度 → 挑出稳定页面。
 *
 * 用法：
 *   node tools/probe-page-stability.mjs <url> [url...]
 *   node tools/probe-page-stability.mjs --runs=3 <url>
 *
 * 输出：每个 URL 的会话数、块数、以及**相邻会话两两之间**的
 * 「块集合 Jaccard 相似度」与「块数相对差」。
 */

import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import puppeteer from 'puppeteer-core'

const EDGE = '/usr/bin/microsoft-edge'

/** 抓页面上的可见文本块（粗粒度：叶子块 + 段落/标题/列表项）。 */
const EXTRACT = `(() => {
  const sel = 'p, h1, h2, h3, h4, h5, h6, li, td, th, blockquote, pre, code, figcaption, dd, dt'
  const out = []
  for (const el of document.querySelectorAll(sel)) {
    const r = el.getBoundingClientRect()
    if (r.width < 4 || r.height < 4) continue
    const t = (el.innerText || '').trim().replace(/\\s+/g, ' ')
    if (!t) continue
    out.push(t)
  }
  return out
})()`

function jaccard(a, b) {
  const sa = new Set(a)
  const sb = new Set(b)
  let inter = 0
  for (const x of sa) if (sb.has(x)) inter++
  const union = sa.size + sb.size - inter
  return union === 0 ? 1 : inter / union
}

async function runOnce(url) {
  const userDataDir = await mkdtemp(join(tmpdir(), 'page-stability-'))
  const browser = await puppeteer.launch({
    executablePath: EDGE,
    headless: true,
    userDataDir,
    args: ['--disable-dev-shm-usage', '--no-first-run', '--no-default-browser-check'],
  })
  try {
    const page = await browser.newPage()
    await page.setViewport({ width: 1280, height: 900 })
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 })
    await new Promise((r) => setTimeout(r, 3000))
    const blocks = await page.evaluate(EXTRACT)
    return blocks
  } finally {
    await browser.close()
    await rm(userDataDir, { recursive: true, force: true })
  }
}

const argv = process.argv.slice(2)
const runsArg = argv.find((a) => a.startsWith('--runs='))
const runs = runsArg ? Number(runsArg.split('=')[1]) : 2
const urls = argv.filter((a) => !a.startsWith('--'))

for (const url of urls) {
  const sessions = []
  for (let i = 0; i < runs; i++) {
    try {
      sessions.push(await runOnce(url))
    } catch (err) {
      console.log(`❌ ${url}  第 ${i + 1} 次会话失败：${err.message}`)
    }
  }
  if (sessions.length < 2) {
    console.log(`⚠️  ${url}  会话不足（${sessions.length}），跳过`)
    continue
  }
  console.log(`\n=== ${url}`)
  sessions.forEach((s, i) => console.log(`   会话 ${i + 1}：${s.length} 个文本块`))
  let minSim = 1
  for (let i = 1; i < sessions.length; i++) {
    const sim = jaccard(sessions[i - 1], sessions[i])
    const countDiff =
      Math.abs(sessions[i].length - sessions[i - 1].length) / Math.max(1, sessions[i - 1].length)
    minSim = Math.min(minSim, sim)
    console.log(
      `   会话 ${i - 1}↔${i}：Jaccard ${(sim * 100).toFixed(2)}%  块数差 ${(countDiff * 100).toFixed(2)}%`,
    )
    if (sim < 0.98) {
      const a = new Set(sessions[i - 1])
      const b = new Set(sessions[i])
      const onlyA = [...a].filter((x) => !b.has(x)).slice(0, 3)
      const onlyB = [...b].filter((x) => !a.has(x)).slice(0, 3)
      if (onlyA.length) console.log(`     仅前一会有：${JSON.stringify(onlyA)}`)
      if (onlyB.length) console.log(`     仅后一会有：${JSON.stringify(onlyB)}`)
    }
  }
  console.log(
    `   → 稳定性：${minSim >= 0.99 ? '✅ 稳定' : minSim >= 0.95 ? '🟡 勉强' : '❌ 不稳定'}`,
  )
}
