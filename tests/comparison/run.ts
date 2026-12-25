#!/usr/bin/env node
/**
 * 对比测试的执行入口。
 *
 * 用法（docs/delivery/DESIGN.md §8.6）：
 *   node tests/comparison/run.ts --browser=edge --page=P2 --combo=C3
 *   node tests/comparison/run.ts --browser=edge
 *   node tests/comparison/run.ts --report
 *
 * 产物：
 *   tests/comparison/results/<browser>/<page>-<combo>.<side>.json
 *   docs/process/reports/COMPARISON-REPORT.md（追加一节）
 */

import { mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { collect, type CollectResult, type Engine } from './collect.ts'
import {
  aggregateSamples,
  buildSourceLookup,
  classifyExtraByPageAsymmetry,
  compare,
  countUntranslatedBlocks,
  isBothSidesUntranslated,
  isOriginalDegraded,
  isOursDegraded,
  judge,
  rates,
  reportRow,
  toSideParagraphs,
  type AggregatedRates,
  type ReportRow,
  type RunSample,
} from './compare.ts'
import { runIdsFromFileNames, staleRunFiles, structurallyDeviantSide } from './run-sessions.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
// `--snapshot` 会把它切到 `results/snapshot/`，避免稳定化实验覆盖常规矩阵结果。
let resultsDir = join(root, 'tests', 'comparison', 'results')
// `--snapshot` 是另一套口径（固定 DOM 回放），报告不能覆盖常规矩阵报告。
let reportPath = join(root, 'docs', 'process', 'reports', 'COMPARISON-REPORT.md')
let snapshotMode = false

/**
 * 测试矩阵（docs/delivery/DESIGN.md §8.6）。
 *
 * **页面必须稳定**：指标只在「两侧采集之间 DOM 不变」时才有意义。
 * 旧矩阵的 P1（code.claude.com：cookie 弹窗 + 动态导航）、P3（GitHub：
 * 每次会话 DOM 都不同）、P4（developer.chrome.google.cn：采集时半加载）
 * 因此指标全部失真，2026-10-30 换成经 `tools/probe-page-stability.mjs`
 * 实测 3 会话 Jaccard 100% 的稳定页面。
 */
const PAGES = [
  { id: 'P1', url: 'https://docs.python.org/3/tutorial/introduction.html', note: '技术文档' },
  {
    id: 'P2',
    url: 'https://gpe.wikipedia.org/wiki/Wikipedia#cite_note-auto1-2',
    note: '百科（中文）',
  },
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
  /**
   * 同组重复采集次数（F-030：覆盖度会波动，多次取中位数）。
   * 1 = 保持旧行为（只写主结果文件）；>1 时额外写 `runs/*.rN.json`。
   */
  repeat: number
  /**
   * **页面稳定化**（F-032/F-034）：把主文档响应固定成
   * `tests/comparison/snapshots/<page>.html`，两侧加载逐字节相同的 DOM。
   * 结果写到 `results/snapshot/<browser>/`，不覆盖常规矩阵。
   */
  snapshot?: boolean
}

function parseArgs(argv: string[]): Args {
  const args: Args = { browser: 'edge', report: false, side: 'both', repeat: 1 }
  for (const arg of argv) {
    const [key, value] = arg.replace(/^--/, '').split('=')
    if (key === 'browser') args.browser = value === 'chrome' ? 'chrome' : 'edge'
    else if (key === 'page') args.page = value
    else if (key === 'combo') args.combo = value
    else if (key === 'report') args.report = true
    else if (key === 'side') args.side = value === 'ours' || value === 'original' ? value : 'both'
    else if (key === 'no-report') args.noReport = true
    else if (key === 'snapshot') args.snapshot = true
    else if (key === 'attach') args.attach = value
    else if (key === 'repeat') {
      const parsed = Number.parseInt(value ?? '1', 10)
      args.repeat = Number.isFinite(parsed) ? Math.min(10, Math.max(1, parsed)) : 1
    }
  }
  return args
}

/**
 * 结果文件路径。
 *
 * `runId` 省略 → 主文件（旧格式，单次采集直接用它）；
 * 给出 → `runs/` 子目录里的第 N 次采样，供 `--repeat` 聚合。
 * 第 1 次采样**同时**写主文件，保证只跑一次时报告与旧流程完全一致。
 */
function resultPath(
  browser: string,
  page: string,
  combo: string,
  side: string,
  runId?: number,
): string {
  const name = `${page}-${combo}.${side}${runId === undefined ? '' : `.r${runId}`}.json`
  return runId === undefined
    ? join(resultsDir, browser, name)
    : join(resultsDir, browser, 'runs', name)
}

/** 列出某组已落盘的重复采样编号（升序，去重）。 */
async function listRunIds(browser: string, page: string, combo: string): Promise<number[]> {
  const dir = join(resultsDir, browser, 'runs')
  try {
    const files = await readdir(dir)
    return runIdsFromFileNames(files, `${page}-${combo}`)
  } catch {
    return []
  }
}

/**
 * 开新采集会话前，把该组合在 `runs/` 下的**旧采样整体归档**。
 *
 * 为什么不是「只删 rN > repeat」：改了产品实现 / 换了页面口径后重采时，
 * 旧会话也可能只写过 r1；只按编号保留会把两份不同会话的 r1 当成一对。
 * 实测 P4-C1：新 r1（原 398 / 我 473，快照口径）与 11-07 的 r2/r3
 * （原 421/424，可见块 1110，远端口径）被 `aggregateSamples()` 一起取中位数
 * ⇒ r1 的「漏译 0.0% · 措辞 1.0%」被拉成「漏译 3.8% · 措辞 8.2%」。
 *
 * 只搬文件、不删数据：归档到 `runs-archive/<时间戳>/`，可随时复核。
 * `KEEP_OLD_RUNS=1` 是取证开关（默认关闭），用于刻意复现旧行为。
 * **不改** `compare.ts` 的对齐 / 归一化 / 阈值 / `judge()`，
 * **不改** `--report` 的读取口径。
 */
async function archiveStaleRuns(browser: string, page: string, combo: string): Promise<void> {
  if (process.env.KEEP_OLD_RUNS) {
    console.log('[runs] KEEP_OLD_RUNS=1：保留旧采样（仅取证用）')
    return
  }
  const runsDir = join(resultsDir, browser, 'runs')
  const files = await readdir(runsDir).catch(() => [] as string[])
  const stale = staleRunFiles(files, `${page}-${combo}`)
  if (!stale.length) return
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const archiveDir = join(resultsDir, browser, 'runs-archive', stamp)
  await mkdir(archiveDir, { recursive: true })
  for (const file of stale) {
    await rename(join(runsDir, file), join(archiveDir, file))
  }
  console.log(`[runs] 归档上一轮采样 ${stale.length} 个 → ${archiveDir.slice(root.length + 1)}`)
}

/** 采集双方并落盘；`repeat > 1` 时按 F-030 采多次供中位数聚合。 */
async function runCombo(
  browser: 'edge' | 'chrome',
  page: Page,
  combo: Combo,
  sideFilter: 'both' | 'ours' | 'original' = 'both',
  attach?: string,
  repeat = 1,
): Promise<void> {
  // 第三十轮续：新会话先把该组合的旧 runs 采样归档，否则 F-030 中位数会
  // 把上一轮代码 / 另一套 DOM 口径的 r2/r3 与本轮 r1 混在一起。
  await archiveStaleRuns(browser, page.id, combo.id)
  for (let run = 1; run <= repeat; run += 1) {
    console.log(
      `\n=== ${browser} · ${page.id} · ${combo.id} ${combo.label}` +
        (repeat > 1 ? ` · 采样 ${run}/${repeat}` : ''),
    )
    const sides = sideFilter === 'both' ? (['original', 'ours'] as const) : ([sideFilter] as const)
    /** 本轮采到的结果，供循环后的「结构可比性」重采门使用。 */
    const collected = new Map<'original' | 'ours', CollectResult>()
    /** 采集参数按侧构造（结构可比性重采门复用同一套参数）。 */
    const collectParamsFor = (side: 'original' | 'ours') => ({
      side,
      browser,
      url: page.url,
      engine: combo.engine,
      mode: combo.mode,
      attach,
      // **独立产物 A/B**（第三十四轮）：BUILD_OUT_DIR 构建出的新版扩展，
      // 用 OUR_EXTENSION_PATH 指过来跑真浏览器单组；主 dist 保持冻结，
      // 全量矩阵结果不被污染。原版侧不受影响。
      extensionPath: side === 'ours' ? process.env.OUR_EXTENSION_PATH || undefined : undefined,
    })
    /** 把一次采集结果写到 runs 采样文件（以及第 1 次时的主文件）。 */
    const writeSideResult = async (
      side: 'original' | 'ours',
      result: CollectResult,
    ): Promise<void> => {
      const outPath = resultPath(browser, page.id, combo.id, side, run)
      const primaryPath = resultPath(browser, page.id, combo.id, side)
      await mkdir(dirname(outPath), { recursive: true })
      const { consoleLines, ...payload } = result
      const json = JSON.stringify(payload, null, 2)
      await writeFile(outPath, json, 'utf8')
      if (run === 1) {
        await mkdir(dirname(primaryPath), { recursive: true })
        await writeFile(primaryPath, json, 'utf8')
        if (consoleLines?.length) {
          await writeFile(
            primaryPath.replace(/\.json$/, '.console.log'),
            consoleLines.join('\n'),
            'utf8',
          )
        }
      }
      if (consoleLines?.length) {
        await writeFile(outPath.replace(/\.json$/, '.console.log'), consoleLines.join('\n'), 'utf8')
      }
    }
    for (const side of sides) {
      const primaryPath = resultPath(browser, page.id, combo.id, side)
      // 单次模式保留「已有结果就跳过」；多次模式每次都要真采
      // （否则第 1 次被跳过 ⇒ 中位数样本不齐）。
      if (run === 1 && repeat === 1 && existsSync(primaryPath) && !process.env.FORCE) {
        console.log(`  [${side}] 已有采集结果，跳过（FORCE=1 重新采集）`)
        continue
      }
      const collectParams = collectParamsFor(side)
      let result = await collectWithDeadline(collectParams)

      // **质量门**（2026-11-05）：偶发的限流/时序会让我们侧只翻半张页面 ——
      // 实测 Chrome 全量矩阵 P2-C1：ours 113 段 vs original 196 段 ⇒
      // 被误读成「漏译 42.9%」；单独重采立刻变 197 段、全指标达标。
      // ⇒ 采 ours 时与**本轮刚采的** original 结果对比，明显偏少就重采（最多 2 次）。
      if (side === 'ours') {
        const otherPath = resultPath(browser, page.id, combo.id, 'original', run)
        let expected = 0
        let theirUntranslated = 0
        try {
          const other = JSON.parse(await readFile(otherPath, 'utf8')) as CollectResult
          expected = other.paragraphs?.length ?? 0
          theirUntranslated = countUntranslatedBlocks(other)
        } catch {
          // 本轮没有对侧结果（例如 --side=ours 单独跑）→ 不判
        }
        // 0.95 对齐验收线：漏译阈值 2%，段落数掉 5% 以上就该重采。
        // **我们侧降级**（2026-11-06 P4-C4 实测）：仅译文模式下补未译块差值判据。
        for (let retry = 1; retry <= 2 && expected > 0; retry += 1) {
          const ourUntranslated = countUntranslatedBlocks(result)
          const total = Math.max(1, result.visible.length)
          const degraded =
            result.mode === 'translation' &&
            theirUntranslated > 0 &&
            ourUntranslated > theirUntranslated + Math.max(5, total * 0.03)
          // ⚠️ 段落数判据只适用于双语模式（仅译文模式 `paragraphs` 天然个位数）。
          const tooFew = result.mode === 'dual' && result.paragraphs.length < expected * 0.95
          if (!tooFew && !degraded) break
          console.log(
            `  [ours] ${result.mode === 'dual' ? `译文段落 ${result.paragraphs.length}/${expected}` : '仅译文（段落数不适用）'}` +
              ` · 未译块 ${ourUntranslated}/${theirUntranslated}` +
              `${degraded ? '（我们侧降级）' : ''} → 重采（第 ${retry} 次）`,
          )
          result = await collectWithDeadline(collectParams)
        }
      }
      await writeSideResult(side, result)
      collected.set(side, result)
      console.log(
        `  [${side}] 译文段落 ${result.paragraphs.length} · 可见块 ${result.visible.length}`,
      )
    }

    // **结构可比性重采门（F-034，2026-11-13）**：快照模式下两侧主文档逐字节
    // 相同，仅译文模式只应改文本、不应改「内容块集合」。原版 Edge 仅译文×Bing
    // 会随机进入 classic-replacement 降级态，把 32 个标题元素从 DOM 摘掉
    // （P4：1110 → 1076 可见块、37 → 3 个标题），与可比态放一起比对就会凭空
    // 产出 4～6 段「多译」。DESIGN §8.1 的「两侧 DOM 不变」前提此时不成立，
    // 该组数字不可比 ⇒ 按既有口径重采，而不是拿它判达标。
    //
    // 判据对两侧对称、与达标指标无关：**可见内容块数必须相等**（不碰归一化 /
    // 比较器 / 阈值，F-029）。块数少的那侧即降级态，最多重采 2 次；仍不相等就
    // 直接抛错，避免把不可比样本悄悄写进报告。
    // ⚠️ 2026-12-06（F-248）：此前这里带 `&& snapshotMode` ⇒ **常规矩阵完全没有
    // 结构可比性重采门**，不可比样本会悄悄写进报告（实测 `P3-C2` 标了
    // 「DOM 不对称」却仍参与达标判定，报「漏译 9.6% > 2.0%」）。
    // `verify:snapshot` 只校验 `results/snapshot/`（`--snapshot` 口径），
    // 覆盖不到 `results/edge/`。⇒ 让常规矩阵也走同一道门。
    if (sideFilter === 'both' && combo.mode === 'translation') {
      let ours = collected.get('ours')
      let theirs = collected.get('original')
      for (let retry = 1; retry <= 2 && ours && theirs; retry += 1) {
        const deviant = structurallyDeviantSide(ours.visible.length, theirs.visible.length)
        if (deviant === null) break
        console.log(
          `  [结构可比性] 可见块 我${ours.visible.length}/原${theirs.visible.length} 不等` +
            ` ⇒ ${deviant} 侧为降级态，重采（第 ${retry} 次）`,
        )
        const refreshed = await collectWithDeadline({ ...collectParamsFor(deviant) })
        await writeSideResult(deviant, refreshed)
        collected.set(deviant, refreshed)
        ours = collected.get('ours')
        theirs = collected.get('original')
      }
      if (ours && theirs && ours.visible.length !== theirs.visible.length) {
        throw new Error(
          `[结构可比性] ${browser} ${page.id}-${combo.id} 重采 2 次后仍不可比：` +
            `可见块 我${ours.visible.length}/原${theirs.visible.length}。` +
            `DESIGN §8.1 前提不成立，本组结果不可用于达标判定（需排查原版渲染态）。`,
        )
      }
    }
  }
}

/**
 * 比对一组已采集的结果。
 *
 * F-030（2026-11-07）：原版译文覆盖度会在 326～507 间波动，单次「多译 /
 * 漏译」不足以定案 ⇒ 若 `runs/` 下有多次采样，逐对比对后按五维取**中位数**
 * 再判 §8.5 阈值；无效样本（原版降级 / 两侧都没翻）排除而不是判达标。
 * 无任何 `runs/` 时退回主文件单次比对，行为与旧版完全一致。
 */
async function compareCombo(
  browser: 'edge' | 'chrome',
  page: Page,
  combo: Combo,
  primaryOnly = false,
): Promise<ReportRow | null> {
  interface Pair {
    ours: string
    theirs: string
    runId?: number
  }
  const pairs: Pair[] = []
  // **单侧取证只读主文件**（2026-11-08 第二十六轮续 5 修）：
  // `--side=ours` 会同时刷新 `runs/*.r1.ours.json` 与主文件，但原版侧的
  // `runs/*.r1.original.json` 可能是**另一个口径的旧采样**（实测 P4：
  // runs/r1 是远端口径 421 段，主文件是快照口径 398 段）。若仍走
  // `listRunIds()` 优先读 runs，日志会变成「新我方 + 旧原版」混合口径，
  // 给出「漏译 7.6%」这类伪指标。
  // ⇒ 单侧取证跳过 runs 中位数聚合，直接用同目录双侧主文件比对；
  //   全量 `--report` / `--repeat` 的 F-030 中位数逻辑完全不变。
  if (!primaryOnly) {
    for (const runId of await listRunIds(browser, page.id, combo.id)) {
      const ours = resultPath(browser, page.id, combo.id, 'ours', runId)
      const theirs = resultPath(browser, page.id, combo.id, 'original', runId)
      if (existsSync(ours) && existsSync(theirs)) pairs.push({ ours, theirs, runId })
    }
  }
  if (!pairs.length) {
    const ours = resultPath(browser, page.id, combo.id, 'ours')
    const theirs = resultPath(browser, page.id, combo.id, 'original')
    if (!existsSync(ours) || !existsSync(theirs)) return null
    pairs.push({ ours, theirs })
  }

  const samples: RunSample[] = []
  let firstMetrics: ReturnType<typeof compare> | null = null
  /** 第一次采样里原版侧的可见块文本（F-032 页面差异判定用）。 */
  let firstTheirVisible: string[] = []
  for (const pair of pairs) {
    const ours = JSON.parse(await readFile(pair.ours, 'utf8')) as CollectResult
    const theirs = JSON.parse(await readFile(pair.theirs, 'utf8')) as CollectResult

    // 仅译文模式：源文本取自同页同引擎的**双语**采集，两侧各用各的一份
    // （2026-11-03 修）；同一采样的双语结果优先，缺了才回退主文件。
    let oursSource: Map<string, string> | undefined
    let theirsSource: Map<string, string> | undefined
    if (combo.mode === 'translation') {
      const dualCombo = DUAL_COMBO[combo.engine]
      const dualPath = (side: string): string => {
        const inRun =
          pair.runId === undefined
            ? undefined
            : resultPath(browser, page.id, dualCombo, side, pair.runId)
        const primary = resultPath(browser, page.id, dualCombo, side)
        return inRun && existsSync(inRun) ? inRun : primary
      }
      const oursDualPath = dualPath('ours')
      const theirsDualPath = dualPath('original')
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
      (theirs.visible ?? []).map((block) => block.path ?? ''),
      (ours.visible ?? []).map((block) => block.text ?? ''),
      (theirs.visible ?? []).map((block) => block.text ?? ''),
    )
    if (!firstMetrics) {
      firstTheirVisible = (theirs.visible ?? []).map((block) => block.text ?? '')
    }
    firstMetrics ??= metrics
    const degraded = isOriginalDegraded(ours, theirs)
    // 2026-11-23：我方降级也必须判无效（假达标：11-23 04:46 那轮 ours 侧
    // P1-C4 未译块 115/186 vs 原版 45/186，报告仍写「漏译 0/186、达标」）。
    const oursDegraded = isOursDegraded(ours, theirs)
    const bothBlank = isBothSidesUntranslated(ours, theirs)
    samples.push({
      rates: rates(metrics),
      ourTotal: metrics.ourTotal,
      theirTotal: metrics.theirTotal,
      valid: !degraded && !oursDegraded && !bothBlank,
    })
    const actual = rates(metrics)
    console.log(
      `  ${pair.runId === undefined ? '单次' : `r${pair.runId}`}` +
        ` 漏译 ${(actual.miss * 100).toFixed(1)}% · 多译 ${(actual.extra * 100).toFixed(1)}%` +
        ` · 落点 ${(actual.placement * 100).toFixed(1)}% · 措辞 ${(actual.wording * 100).toFixed(1)}%` +
        ` · 段落 原${metrics.theirTotal}/我${metrics.ourTotal}` +
        `${degraded ? ' ⚠️原版降级' : ''}${oursDegraded ? ' ⚠️我方降级' : ''}${
          bothBlank ? ' ⚠️两侧都没翻' : ''
        }`,
    )
  }
  if (!firstMetrics) return null

  const aggregate: AggregatedRates = aggregateSamples(samples, combo.mode)
  const row = reportRow(page.id, `${combo.id} ${combo.label}`, combo.mode, firstMetrics, aggregate)
  const single = reportRow(page.id, `${combo.id} ${combo.label}`, combo.mode, firstMetrics)
  // F-032/F-034：多译里有多少是「对方页面根本没有这个块」。
  // **纯取证**：不参与 judge()、不改阈值、不删行。
  const { asymmetry } = classifyExtraByPageAsymmetry(firstTheirVisible, firstMetrics.extra)
  row.asymmetry = `${asymmetry.length}/${firstMetrics.extra.length}`
  if (firstMetrics.extra.length > 0) {
    // 快照模式下两侧 DOM 逐字节相同，该列仍会非零：取证函数用**中文译文**
    // 去对方页面的英文可见文本里找，原版没翻的段落自然找不到 ⇒ 误标。
    // 只修正提示文案，不动判定、比较器、归一化或阈值。
    const suffix = process.env.COLLECT_SNAPSHOT
      ? ' → 快照模式：两侧 DOM 已固定，此列系取证函数用译文查对方英文页面的误标，不参与判定'
      : asymmetry.length > 0
        ? ' → DESIGN §8.1 前提可能不成立，需页面稳定化后重采'
        : ''
    console.log(`    页面 DOM 不对称（F-032/F-034，取证不判达标）：${row.asymmetry}${suffix}`)
  }
  const verdict = judge(combo.mode, firstMetrics)
  console.log(
    `  ${row.verdict} 漏译 ${single.miss} · 多译 ${single.extra} · 落点 ${single.placement} · 回声 ${single.echo} · 措辞 ${single.wording}`,
  )
  if (aggregate.samples > 1) {
    console.log(
      `    ${aggregate.samples} 次有效采样中位数：漏译 ${(aggregate.median.miss * 100).toFixed(1)}%` +
        ` · 多译 ${(aggregate.median.extra * 100).toFixed(1)}%` +
        ` · 措辞 ${(aggregate.median.wording * 100).toFixed(1)}%` +
        ` · 原版段落数 ${aggregate.coverage.min}～${aggregate.coverage.max}` +
        `（中位 ${aggregate.coverage.median}）`,
    )
  }
  if (!verdict.pass) console.log('    首次未达标：' + verdict.failures.join('；'))
  if (!aggregate.pass) console.log('    中位数未达标：' + aggregate.failures.join('；'))
  if (aggregate.samples === 0) {
    row.verdict = '⚠️'
    console.warn('    ⚠️ 全部采样被质量门排除（原版降级 / 两侧都没翻）→ 该组数据无效，需重采')
  }
  return row
}

/**
 * 快照口径的**同源性自动取证**（F-038 / F-039，2026-11-15）。
 *
 * 只读本浏览器结果目录里的主结果文件，统计 `capturedAt` 的日期分布，
 * 写进报告供人工复核「达标分母」。⚠️ 纯说明文字，不参与任何
 * 判定 / 归一化 / 比较器 / 阈值，也不改表格里的任何一个数字。
 */
async function capturedAtSummary(browser: string): Promise<string[]> {
  if (!snapshotMode) return []
  const dir = join(resultsDir, browser)
  const counts = new Map<string, number>()
  let total = 0
  try {
    for (const name of await readdir(dir)) {
      // 主结果文件：<page>-<combo>.<side>.json；排除探针、归档与 runs 子目录
      if (!/^P\d-C\d\.(original|ours)\.json$/.test(name)) continue
      const raw = JSON.parse(await readFile(join(dir, name), 'utf8')) as {
        capturedAt?: string
      }
      const day = raw.capturedAt?.slice(0, 10) ?? 'unknown'
      counts.set(day, (counts.get(day) ?? 0) + 1)
      total += 1
    }
  } catch {
    return []
  }
  if (!total) return []
  const days = [...counts.entries()].sort(([a], [b]) => a.localeCompare(b))
  const lines = [
    '> **本节主结果文件 `capturedAt` 分布**（自动取证，不参与判定）：',
    `> ${days.map(([day, n]) => `\`${day} ×${n}\``).join('、')}（共 ${total} 个文件）。`,
  ]
  lines.push(
    days.length > 1
      ? '> ⚠️ 跨天 ⇒ 两侧加载的不是同一份快照 DOM，**本节数字不可计入达标分母**（F-038 / F-039）。'
      : '> 单日 ⇒ 满足 F-038 的必要条件；仍需人工核对两侧与快照 HTML 生成时间的先后。',
  )
  return lines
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
  const provenance = await capturedAtSummary(browser)
  if (provenance.length) {
    section.push(...provenance)
    section.push('')
  }
  section.push(
    '| 页面 | 组合 | 漏译 | 多译 | 覆盖度缺陷 | 落点 | 回声 | 措辞 | 原/我段落 | 采样 | 判定 | 页面差异 |',
  )
  section.push('|---|---|---|---|---|---|---|---|---|---|---|---|')
  for (const row of rows) {
    section.push(
      `| ${row.page} | ${row.combo} | ${row.miss} | ${row.extra} | ${row.coverageGap || '—'} | ${row.placement} | ${row.echo} | ${row.wording} | ${row.coverage ?? '—'} | ${row.samples ?? 1} | ${row.verdict} | ${row.asymmetry ?? '—'} |`,
    )
  }
  section.push('')
  section.push('> **「覆盖度缺陷」列是取证信息，不参与达标判定**（CHANGELOG §27）：格式为')
  section.push('> `覆盖度缺陷段数 / 我方总段数`。原版视口门禁对尾部参考文献只渲染首屏')
  section.push('> wrapper，这些段我方译了、原版 `visible` 也看得到 ⇒ 属「原版覆盖度缺陷、')
  section.push('> 我方译得更全」，从「多译」达标率里剔除（阈值/归一化/对齐逻辑不变）。')
  section.push('')
  section.push('> **「页面差异」列是取证信息，不参与达标判定**（F-032/F-034）：格式为')
  section.push('> `页面 DOM 不对称的段数 / 多译总段数`。两侧是独立浏览器会话，站点会')
  section.push('> 动态插入临时横幅、A-B 内容，且原版侧可能在尾部批次启动前就被判「完成」；')
  section.push('> 该列非零说明 DESIGN §8.1「两侧 DOM 不变」的前提不成立，**该组数字不可比**，')
  section.push('> 需要采集端页面稳定化后重采。⚠️ 它既不把 ❌ 改判成 ✅，也不把 ✅ 改判成 ❌。')
  if (snapshotMode) {
    // 快照口径两侧 DOM 逐字节相同，取证函数却用「中文译文」去对方「英文」可见文本里
    // 查找 ⇒ 原版未译的段必然找不到，该列非零是误标，不代表页面 DOM 不对称。
    // 只写通用说明 + 指向权威定案文档，避免把某一组的特例硬编码进生成器。
    section.push('')
    section.push('> ⚠️ **快照模式下该列系取证误标**：两侧 DOM 逐字节相同，取证函数用**中文译文**')
    section.push('> 去对方页面的**英文**可见文本里查找，原版未译的段自然找不到 ⇒ 非零不代表')
    section.push('> 页面 DOM 不对称、也不参与判定。各组 ❌ 的成因定案见 `docs/delivery/SPEC.md` §8')
    section.push('> 与 `docs/process/HANDOFF.md` 顶部状态指针。')
    section.push('')
    section.push('> **仅译文组的结构可比性（F-034，2026-11-13）**：原版 Edge 仅译文×Bing 会随机')
    section.push(
      '> 进入 classic-replacement 降级态，把标题元素从 DOM 摘掉（P4 可见块 1110 → 1076、',
    )
    section.push('> 标题 37 → 3），与可比态放一起比对会凭空产出「多译」。`runCombo()` 的对称重采门')
    section.push(
      '> 会检测「双侧可见块数不等」并重采降级侧（最多 2 次，仍不等即抛错）；落盘数据可用',
    )
    section.push(
      '> `npm run verify:snapshot` 复核。判据与五维指标无关，不碰归一化 / 比较器 / 阈值。',
    )
    section.push('')
    section.push(
      '> ⚠️ **达标分母以「两侧 `capturedAt` 同源」为前提**（F-038 / F-039，2026-11-15）：',
    )
    section.push('> 快照口径要求两侧加载**同一份** `tests/comparison/snapshots/<page>.html`。')
    section.push('> 某个浏览器节若两侧采集时间跨天、或早于快照文件生成，则该节数字是')
    section.push('> 不同 DOM 之间的比较，**不可计入达标分母**。判定前先用结果文件的')
    section.push('> `capturedAt` 复核同源性；本提示只作口径说明，不改任何判定 / 归一化 / 阈值。')
    section.push('> 逐条取证见 `docs/process/ALIGNMENT-ORIGINAL.md` F-038 / F-039。')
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
  lines.push(snapshotMode ? '# 对比测试报告（页面稳定化快照口径）' : '# 对比测试报告')
  lines.push('')
  if (snapshotMode) {
    lines.push(
      '> ✅ **达标依据（唯一）**：本节是 `--snapshot` 口径，主文档响应固定为 `tests/comparison/snapshots/<page>.html`，',
    )
    lines.push(
      '> 两侧加载逐字节相同的 DOM（URL/hostname 不变）。**与常规矩阵报告分文件保存，互不覆盖**；',
    )
    lines.push('> 判据、归一化、阈值仍取 DESIGN §8.5 / §8.3，未作任何调整。')
    lines.push(
      '> 常规远端页面口径的 `COMPARISON-REPORT.md` 不用于达标判定（两侧独立会话 DOM 不对称，F-032/F-034）。',
    )
    lines.push('')
  } else {
    lines.push(
      '> ⚠️ **本文件不用于达标判定**：常规远端页面口径两侧是独立浏览器会话，DOM 可能不对称（F-032/F-034）。',
    )
    lines.push(
      '> 唯一达标依据是固定 DOM 快照口径的 `docs/process/reports/COMPARISON-REPORT-SNAPSHOT.md`',
    )
    lines.push(
      '> （Chrome 16/16 + Edge 16/16 = 32/32；口径见 `docs/delivery/SPEC.md` §8 / 附录 A.4）。',
    )
    lines.push('')
  }
  lines.push('> 由 `npm run test:comparison -- --browser=<edge|chrome> --report` 生成。')
  lines.push('> **每个浏览器只保留最后一次运行的矩阵**（重写而非追加）。')
  lines.push(
    '> 完整口径见 `docs/delivery/DESIGN.md` §8.6（原文 `docs/process/archive/COMPARISON.md`）。',
  )
  lines.push('')
  lines.push('> ⚠️ **原版译文覆盖度会波动，多译 / 漏译指标需结合多次重采判断**')
  lines.push('> （F-030，2026-11-07 更正）：同一 P4 页面、同一个干净探针，跨时段可采到')
  lines.push('> **326～507** 个原版译文段落（同一时段：google 326 / bing 396 /')
  lines.push('> 默认 418～421；深夜偶发 507）。采集器的 **421** 落在正常区间内，')
  lines.push('> **不是采集污染** ⇒ 无需重采矩阵。但单次的「多译 / 漏译」会随')
  lines.push('> 引擎与端点状态漂移，达标判定请结合重采一致性与落点 / 回声 /')
  lines.push('> 措辞等稳定指标。证据见 `docs/process/ALIGNMENT-ORIGINAL.md` F-030。')
  lines.push('> ⚠️ **页面 DOM 不对称（F-032，2026-11-07 第十八轮取证）**：P4（en.wikipedia）')
  lines.push('> 的募捐横幅由页面脚本动态插入，两次独立浏览器会话之间可能一边有一边没有。')
  lines.push('> 实采：原版侧可见块里这些横幅文本 **0 处**、我方侧有 ⇒ 该组约 44 段「多译」')
  lines.push('> 是**页面内容差异**，不是我方多翻了正文。判读多译/漏译时须结合「原/我段落」列')
  lines.push('> 与多次采样；证据与逐条明细见 `docs/process/ALIGNMENT-ORIGINAL.md` F-032。')
  lines.push('> **第十七轮起**：`--repeat=N` 同组多采几次时，表格五维为**有效采样的中位数**')
  lines.push('> （阈值仍取 DESIGN §8.5，归一化仍取 §8.3，不降门槛）；「原/我段落」列标注')
  lines.push('> 原版译文覆盖度中位数，辅助判读多译/漏译是否被波动放大；「采样」列是有效次数。')
  lines.push('')
  // 保留节被 `trimEnd()` 去掉了尾部空行 ⇒ 拼接时补回一行，避免下一节
  // 的 `## ` 标题紧贴上一节最后一条提示（F-039 收口，纯排版）。
  lines.push(...others.flatMap((chunk) => [...chunk.split('\n'), '']))
  lines.push(...section)
  await mkdir(dirname(reportPath), { recursive: true })
  await writeFile(reportPath, lines.join('\n'), 'utf8')
  console.log(`\n报告已写入：${reportPath}`)
}

/**
 * 给 `collect()` 加**外层总超时**。
 *
 * ⚠️ 2026-12-07（CFT 131 实测）：`collect()` 内部各步都有超时（`page.goto` 60s、
 * `evaluateInTarget` 15s…），但**只要有一个 puppeteer 调用挂住**（headless 下
 * 偶发，卡点每次不同），整个进程就无限等待 —— 而它的 `finally`（关浏览器）也
 * 永远执行不到，于是越积越多 CFT 进程，后续采集全部被拖慢。
 *
 * 这里兜一层：超过 `COLLECT_DEADLINE_MS`（默认 300s）就**拒绝**并让调用方
 * 拿到明确错误，而不是静默挂死。
 */
async function collectWithDeadline(params: Parameters<typeof collect>[0]) {
  const deadline = Number(process.env.COLLECT_DEADLINE_MS ?? 300_000)
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      collect(params),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () =>
            reject(
              new Error(
                `collect() 超过 ${Math.round(deadline / 1000)}s 未返回（` +
                  '多半是某个 puppeteer 调用挂住；设 COLLECT_DEADLINE_MS 可调整）',
              ),
            ),
          deadline,
        )
      }),
    ])
  } catch (error) {
    // ⚠️ 超时后 `collect()` 的 `finally` 不一定跑得到（卡在 await 上）⇒
    // 它开的浏览器实例会**泄漏**（实测：一轮下来积了 20 个 CFT 进程，
    // 后续采集全部被拖慢）。这里按「本次启动的临时 profile」兜底清理。
    await killStrayCollectors()
    throw error
  } finally {
    if (timer) clearTimeout(timer)
  }
}

/**
 * 清理**本次采集启动的**浏览器：CFT 的 `--user-data-dir` 都是 `/tmp/imt-collect-*`
 * 或 `/tmp/*-<timestamp>` 形态，这里只杀匹配这些前缀的进程，不动用户自己的浏览器。
 */
async function killStrayCollectors(): Promise<void> {
  try {
    const { execFile } = await import('node:child_process')
    await new Promise<void>((resolve) => {
      // 实测（CFT 131 / macOS）puppeteer 用的临时 profile 是
      // `.../T/puppeteer_dev_chrome_profile-XXXX` —— 只杀带这个标记的进程，
      // 不动用户自己的浏览器。手工验证：pkill 后残留归 0。
      execFile('pkill', ['-9', '-f', 'puppeteer_dev_chrome_profile-'], () => resolve())
    })
  } catch {
    // 清理失败不影响主流程
  }
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2))

  if (args.snapshot) {
    // 一次只稳定化一个页面：不同页面的快照文件不同，结果目录若混用会串味。
    // ⚠️ `--snapshot --report` 只汇总**已有**结果、不采集 ⇒ 不需要 `--page`
    // （2026-11-09 第三十二轮：此前这里强校验 `--page`，导致快照全量报告
    // 永远生成不出来，长任务队列末尾的 `--snapshot --report` 直接抛错）。
    if (!args.page && !args.report) {
      throw new Error('--snapshot 需要同时指定 --page=P1|P2|P3|P4')
    }
    if (args.page) {
      const snapshot = join(root, 'tests', 'comparison', 'snapshots', `${args.page}.html`)
      if (!existsSync(snapshot)) {
        throw new Error(
          `快照不存在：${snapshot}\n` +
            `先跑：NO_SANDBOX=1 node tools/capture-page-snapshot.mjs --page=${args.page}`,
        )
      }
      process.env.COLLECT_SNAPSHOT = snapshot
      console.log(`[compare] 页面稳定化：${args.page} ← ${snapshot}`)
    }
    resultsDir = join(root, 'tests', 'comparison', 'results', 'snapshot')
    reportPath = join(root, 'docs', 'process', 'reports', 'COMPARISON-REPORT-SNAPSHOT.md')
    snapshotMode = true
    console.log(`[compare] 结果目录：${resultsDir}/${args.browser}/（不覆盖常规结果）`)
  }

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
        await runCombo(args.browser, page, combo, args.side, args.attach, args.repeat)
        const row = await compareCombo(
          args.browser,
          page,
          combo,
          // 单侧、单次取证 ⇒ 只读主文件，避免把旧 runs 采样混进来
          args.side !== 'both' && args.repeat === 1,
        )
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
  // ⚠️ **子集采集（--page / --combo）默认不重写整份报告**
  // （2026-11-07 修）：`writeReport` 会把该浏览器节替换成本次采集的
  // 行，单组重采会把 16 行冲成 1 行（实测 P4-C1 重采后报告只剩 17 行）。
  // 要看全量报告请显式 `--report`（用已落盘的全部结果重新生成，不采集）。
  const isFullMatrix = !args.page && !args.combo
  if (rows.length && !args.noReport && isFullMatrix) await writeReport(rows, args.browser)
  else if (rows.length && !isFullMatrix)
    console.log('[compare] 子集采集：不写报告（全量报告用 --report）')
  else if (rows.length) console.log('[compare] --no-report：不写报告')
  if (failures.length) {
    console.error('\n以下组合未能完成：')
    for (const failure of failures) console.error('  ' + failure)
    process.exitCode = 1
  }
}

await main()
