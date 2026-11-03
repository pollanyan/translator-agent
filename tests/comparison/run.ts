#!/usr/bin/env node
/**
 * 对比测试的执行入口。
 *
 * 用法（docs/COMPARISON.md §8）：
 *   node tests/comparison/run.ts --browser=edge --page=P2 --combo=C3
 *   node tests/comparison/run.ts --browser=edge
 *   node tests/comparison/run.ts --report
 *
 * 产物：
 *   tests/comparison/results/<browser>/<page>-<combo>.<side>.json
 *   docs/COMPARISON-REPORT.md（追加一节）
 */

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { collect, type CollectResult, type Engine } from './collect.ts'
import {
  buildSourceLookup,
  compare,
  isOriginalDegraded,
  judge,
  reportRow,
  toSideParagraphs,
  type ReportRow,
} from './compare.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const resultsDir = join(root, 'tests', 'comparison', 'results')
const reportPath = join(root, 'docs', 'COMPARISON-REPORT.md')

/**
 * 测试矩阵（docs/COMPARISON.md §2）。
 *
 * **页面必须稳定**：指标只在「两侧采集之间 DOM 不变」时才有意义。
 * 旧矩阵的 P1（code.claude.com：cookie 弹窗 + 动态导航）、P3（GitHub：
 * 每次会话 DOM 都不同）、P4（developer.chrome.google.cn：采集时半加载）
 * 因此指标全部失真，2026-10-30 换成经 `tools/probe-page-stability.mjs`
 * 实测 3 会话 Jaccard 100% 的稳定页面。
 */
const PAGES = [
  { id: 'P1', url: 'https://docs.python.org/3/tutorial/introduction.html', note: '技术文档' },
  { id: 'P2', url: 'https://gpe.wikipedia.org/wiki/Wikipedia#cite_note-auto1-2', note: '百科（中文）' },
  {
    id: 'P3',
    url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Introduction',
    note: '官方文档',
  },
  { id: 'P4', url: 'https://en.wikipedia.org/wiki/Translation', note: '百科（英文）' },
] as const

const COMBOS = [
  { id: 'C1', engine: 'google', mode: 'dual', label: '双语×Google' },
  { id: 'C2', engine: 'bing', mode: 'dual', label: '双语×Bing' },
  { id: 'C3', engine: 'google', mode: 'translation', label: '仅译文×Google' },
  { id: 'C4', engine: 'bing', mode: 'translation', label: '仅译文×Bing' },
] as const

type Page = (typeof PAGES)[number]
type Combo = (typeof COMBOS)[number]

/** 同引擎的双语组合（仅译文模式取源文本用）。 */
const DUAL_COMBO: Record<Engine, string> = { google: 'C1', bing: 'C2' }

interface Args {
  browser: 'edge' | 'chrome'
  page?: string
  combo?: string
  report: boolean
  /** 只采集一侧（'ours' 不需要装原版插件，可先跑）。 */
  side: 'both' | 'ours' | 'original'
  /** 只采集、不写报告（两侧数据还没对齐时用）。 */
  noReport?: boolean
  /**
   * 接管已在运行的浏览器（CDP 端点）。
   *
   * 品牌版 Google Chrome 153 起无条件禁止加载未打包扩展，
   * 因此 Chrome 侧改为人工加载扩展 + `--remote-debugging-port=9222` 启动，
   * 采集器接管它（不关闭用户的浏览器）。
   */
  attach?: string
}

function parseArgs(argv: string[]): Args {
  const args: Args = { browser: 'edge', report: false, side: 'both' }
  for (const arg of argv) {
    const [key, value] = arg.replace(/^--/, '').split('=')
    if (key === 'browser') args.browser = value === 'chrome' ? 'chrome' : 'edge'
    else if (key === 'page') args.page = value
    else if (key === 'combo') args.combo = value
    else if (key === 'report') args.report = true
    else if (key === 'side') args.side = value === 'ours' || value === 'original' ? value : 'both'
    else if (key === 'no-report') args.noReport = true
    else if (key === 'attach') args.attach = value
  }
  return args
}

function resultPath(browser: string, page: string, combo: string, side: string): string {
  return join(resultsDir, browser, `${page}-${combo}.${side}.json`)
}

/** 采集双方并落盘。 */
async function runCombo(
  browser: 'edge' | 'chrome',
  page: Page,
  combo: Combo,
  sideFilter: 'both' | 'ours' | 'original' = 'both',
  attach?: string,
): Promise<void> {
  console.log(`\n=== ${browser} · ${page.id} · ${combo.id} ${combo.label}`)
  const sides = sideFilter === 'both' ? (['original', 'ours'] as const) : ([sideFilter] as const)
  for (const side of sides) {
    const outPath = resultPath(browser, page.id, combo.id, side)
    if (existsSync(outPath) && !process.env.FORCE) {
      console.log(`  [${side}] 已有采集结果，跳过（FORCE=1 重新采集）`)
      continue
    }
    const result = await collect({
      side,
      browser,
      url: page.url,
      engine: combo.engine,
      mode: combo.mode,
      attach,
    })
    await mkdir(dirname(outPath), { recursive: true })
    // console 日志不写进 JSON（体积大）→ 单独落盘
    // （我们侧的 `[imt-inplace]` 诊断日志是 D-018 的取证材料）
    const { consoleLines, ...payload } = result
    await writeFile(outPath, JSON.stringify(payload, null, 2), 'utf8')
    if (consoleLines?.length) {
      await writeFile(outPath.replace(/\.json$/, '.console.log'), consoleLines.join('\n'), 'utf8')
    }
    console.log(`  [${side}] 译文段落 ${result.paragraphs.length} · 可见块 ${result.visible.length}`)
  }
}

/** 比对一组已采集的结果。 */
async function compareCombo(
  browser: 'edge' | 'chrome',
  page: Page,
  combo: Combo,
): Promise<ReportRow | null> {
  const oursPath = resultPath(browser, page.id, combo.id, 'ours')
  const theirsPath = resultPath(browser, page.id, combo.id, 'original')
  if (!existsSync(oursPath) || !existsSync(theirsPath)) return null

  const ours = JSON.parse(await readFile(oursPath, 'utf8')) as CollectResult
  const theirs = JSON.parse(await readFile(theirsPath, 'utf8')) as CollectResult

  // 仅译文模式：原版把译文写回原文的文本节点、删掉自己的 wrapper，
  // 只能比对内容块的可见文本；源文本取自同页同引擎的**双语**采集。
  //
  // ⚠️ **两侧必须各用各的双语采集**（2026-11-03 修）：
  // 原来两侧共用「我们」那一份 → 原版侧的源文本全是错的（块数不同 → 错位）。
  // ⚠️ **源文本按「顺序对齐」而不是「按序号」**（见 `buildSourceLookup`）：
  // 两侧可见块数量不同 → 按序号回退会整体错位一格 → 报出假差异。
  let oursSource: Map<string, string> | undefined
  let theirsSource: Map<string, string> | undefined
  if (combo.mode === 'translation') {
    const dualCombo = DUAL_COMBO[combo.engine]
    const oursDualPath = resultPath(browser, page.id, dualCombo, 'ours')
    const theirsDualPath = resultPath(browser, page.id, dualCombo, 'original')
    if (existsSync(oursDualPath)) {
      oursSource = buildSourceLookup(
        JSON.parse(await readFile(oursDualPath, 'utf8')) as CollectResult,
        ours,
      )
    }
    if (existsSync(theirsDualPath)) {
      theirsSource = buildSourceLookup(
        JSON.parse(await readFile(theirsDualPath, 'utf8')) as CollectResult,
        theirs,
      )
    }
  }

  const metrics = compare(
    toSideParagraphs(ours, oursSource),
    toSideParagraphs(theirs, theirsSource),
    combo.mode,
  )
  const row = reportRow(page.id, `${combo.id} ${combo.label}`, combo.mode, metrics)
  const verdict = judge(combo.mode, metrics)
  console.log(
    `  ${row.verdict} 漏译 ${row.miss} · 多译 ${row.extra} · 落点 ${row.placement} · 回声 ${row.echo} · 措辞 ${row.wording}`,
  )
  if (!verdict.pass) console.log('    未达标：' + verdict.failures.join('；'))
  // **原版侧的数据降级**（端点限流 → 那一批没译 → 措辞指标被污染）：
  // 2026-11-03 实测 P3-C3：原版侧 252/656 块没译，我们侧 208/656
  // → 措辞 10.5% 其实是**原版侧**的问题，不是我们的。
  if (isOriginalDegraded(ours, theirs)) {
    row.verdict = '⚠️'
    console.warn('    ⚠️ 原版侧未译块明显偏多（端点限流？）→ **该组数据不可信**，需重采原版侧')
  }
  return row
}

/**
 * 生成报告。
 *
 * ⚠️ **重写整个文件**，不追加 —— 旧实现每跑一组就追加一节，
 * 跑几十次后文件里全是碎片（几十节、每节 1～16 行），没法读。
 * 现在每个浏览器只保留**最后一次运行的矩阵**。
 *
 * ⚠️ **按浏览器分节**：Edge 与 Chrome 各一节。
 * 重写时只替换**本次浏览器**那一节，另一浏览器的矩阵原样保留
 * （旧实现整文件覆盖 → 跑完 Chrome 就把 Edge 的矩阵冲掉了）。
 */
async function writeReport(rows: ReportRow[], browser: string): Promise<void> {
  const stamp = new Date().toISOString().slice(0, 10)
  const section: string[] = []
  section.push(`## ${stamp} · ${browser}`)
  section.push('')
  section.push('| 页面 | 组合 | 漏译 | 多译 | 落点 | 回声 | 措辞 | 判定 |')
  section.push('|---|---|---|---|---|---|---|---|')
  for (const row of rows) {
    section.push(
      `| ${row.page} | ${row.combo} | ${row.miss} | ${row.extra} | ${row.placement} | ${row.echo} | ${row.wording} | ${row.verdict} |`,
    )
  }
  section.push('')

  // 旧文件按「## 」切开 → 丢掉本次浏览器的旧节，保留其它浏览器的节
  let others: string[] = []
  try {
    const old = await readFile(reportPath, 'utf-8')
    others = old
      .split(/^## /m)
      .slice(1)
      .map((chunk) => `## ${chunk}`.trimEnd())
      .filter((chunk) => !new RegExp(`^## .+ · ${browser}\\b`, 'm').test(chunk))
  } catch {
    // 文件不存在 → 全新写
  }

  const lines: string[] = []
  lines.push('# 对比测试报告')
  lines.push('')
  lines.push('> 由 `npm run test:comparison -- --browser=<edge|chrome> --report` 生成。')
  lines.push('> **每个浏览器只保留最后一次运行的矩阵**（重写而非追加）。')
  lines.push('> 完整口径见 `docs/COMPARISON.md`。')
  lines.push('')
  lines.push(...others.flatMap((chunk) => chunk.split('\n')))
  lines.push(...section)
  await writeFile(reportPath, lines.join('\n'), 'utf8')
  console.log(`\n报告已写入：${reportPath}`)
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2))

  if (args.report) {
    const rows: ReportRow[] = []
    for (const page of PAGES) {
      for (const combo of COMBOS) {
        const row = await compareCombo(args.browser, page, combo)
        if (row) rows.push(row)
      }
    }
    if (rows.length && !args.noReport) await writeReport(rows, args.browser)
  else if (rows.length) console.log('[compare] --no-report：不写报告')
    else console.log('没有可比的组合（先跑采集）')
    return
  }

  const pages = args.page ? PAGES.filter((p) => p.id === args.page) : [...PAGES]
  const combos = args.combo ? COMBOS.filter((c) => c.id === args.combo) : [...COMBOS]
  if (!pages.length) throw new Error(`未知页面：${args.page}`)
  if (!combos.length) throw new Error(`未知组合：${args.combo}`)

  const rows: ReportRow[] = []
  const failures: string[] = []
  for (const page of pages) {
    for (const combo of combos) {
      // 单组失败（页面打不开、原版快捷键不生效）不能中断整轮矩阵
      try {
        await runCombo(args.browser, page, combo, args.side, args.attach)
        const row = await compareCombo(args.browser, page, combo)
        if (row) rows.push(row)
      } catch (error) {
        // puppeteer 的错误对象常带 `message` 字段但不是 Error 实例 →
        // 直接 String(error) 会得到 "[object Object]"。
        const message =
          error instanceof Error
            ? error.message
            : typeof error === 'object' && error !== null && 'message' in error
              ? String((error as { message?: unknown }).message)
              : String(error)
        console.error(`[compare] ${page.id}/${combo.id} 失败：${message}`)
        failures.push(`${page.id}/${combo.id}：${message}`)
      }
    }
  }
  if (rows.length && !args.noReport) await writeReport(rows, args.browser)
  else if (rows.length) console.log('[compare] --no-report：不写报告')
  if (failures.length) {
    console.error('\n以下组合未能完成：')
    for (const failure of failures) console.error('  ' + failure)
    process.exitCode = 1
  }
}

await main()
