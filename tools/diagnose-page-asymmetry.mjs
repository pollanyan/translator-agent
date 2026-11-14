#!/usr/bin/env node
/**
 * 诊断「多译」里有多少其实是**两侧页面 DOM 不对称**（F-032）。
 *
 * 背景：对比矩阵两侧是两次独立的浏览器会话。维基等站点会按时间 / A-B
 * 测试动态插入募捐横幅、通知条等内容；它出现在我方那次、没出现在原版
 * 那次时，我们翻译的内容会被判成「多译」，但对方页面里**根本没有这个块**。
 *
 * 判据（不依赖阈值、不改比较器）：
 *   对每个我方多出的段落，取它的源文本归一化片段，在**原版侧全部可见块**
 *   里查不到 ⇒ 记为「页面差异块」，而不是我方翻译缺陷。
 *
 * 用法：
 *   node tools/diagnose-page-asymmetry.mjs --page=P4 --combo=C1 --browser=edge
 *   node tools/diagnose-page-asymmetry.mjs --original=<json> --ours=<json>
 */

import { readFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compare, toSideParagraphs } from '../tests/comparison/compare.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const results = join(root, 'tests', 'comparison', 'results')

function parseArgs(argv) {
  const args = { browser: 'edge', page: 'P4', combo: 'C1', original: '', ours: '' }
  for (const arg of argv) {
    const [key, value] = arg.replace(/^--/, '').split('=')
    if (key === 'browser') args.browser = value
    else if (key === 'page') args.page = value
    else if (key === 'combo') args.combo = value
    else if (key === 'original') args.original = value
    else if (key === 'ours') args.ours = value
  }
  args.original ||= join(results, args.browser, `${args.page}-${args.combo}.original.json`)
  args.ours ||= join(results, args.browser, `${args.page}-${args.combo}.ours.json`)
  return args
}

const norm = (s) => (s || '').replace(/\s+/g, ' ').trim().toLowerCase()

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const load = async (p) => JSON.parse(await readFile(p, 'utf8'))
  let original, ours
  try {
    ;[original, ours] = await Promise.all([load(args.original), load(args.ours)])
  } catch (error) {
    console.error(`读取失败：${String(error)}`)
    process.exitCode = 1
    return
  }

  const metrics = compare(toSideParagraphs(ours), toSideParagraphs(original), 'dual')
  const theirVisible = (original.visible ?? []).map((b) => norm(b.text)).filter(Boolean)
  /** 我方这一块的文本有没有在对方页面的可见块里出现过（按子串双向匹配）。 */
  const existsOnTheirPage = (text) => {
    const needle = norm(text)
    if (!needle) return false
    const probe = needle.length > 24 ? needle.slice(0, 24) : needle
    return theirVisible.some((v) => v.includes(probe) || probe.includes(v))
  }

  const asymmetry = []
  const real = []
  for (const item of metrics.extra) {
    const sample = item.translation || item.source || ''
    ;(existsOnTheirPage(sample) ? real : asymmetry).push(item)
  }

  const total = metrics.ourTotal || 1
  const pct = (n) => ((n / total) * 100).toFixed(1) + '%'
  console.log(
    `原版 ${metrics.theirTotal} 段 / 我方 ${metrics.ourTotal} 段 / 配对 ${metrics.matched}`,
  )
  console.log(`采集时间：原版 ${original.capturedAt} · 我方 ${ours.capturedAt}`)
  console.log('')
  console.log(`多译总数：${metrics.extra.length} (${pct(metrics.extra.length)})`)
  console.log(
    `  ├ 页面 DOM 不对称（对方页面没有该块）：${asymmetry.length} (${pct(asymmetry.length)})`,
  )
  console.log(`  └ 两侧都有的块但我方多译：${real.length} (${pct(real.length)})`)
  if (metrics.extra.length) {
    console.log(
      `  页面差异占多译比：${((asymmetry.length / metrics.extra.length) * 100).toFixed(1)}%`,
    )
  }
  console.log('')
  console.log('=== 页面差异块样例（前 12） ===')
  for (const item of asymmetry.slice(0, 12)) {
    console.log('  -', (item.translation || item.source || '').replace(/\s+/g, ' ').slice(0, 80))
  }
  if (real.length) {
    console.log('\n=== 真实多译样例（前 8） ===')
    for (const item of real.slice(0, 8)) {
      console.log('  -', (item.translation || item.source || '').replace(/\s+/g, ' ').slice(0, 80))
    }
  }
}

await main()
