/**
 * 重复采样（F-030 `--repeat`）的**会话一致性**工具。
 *
 * 背景（2026-11-09 第三十轮续）：`runCombo()` 每次采集都会把第 1 次采样
 * 同时写进主文件与 `runs/<page>-<combo>.<side>.r1.json`，而 `compareCombo()`
 * 的 `listRunIds()` 会把 `runs/` 下**所有** rN 当成同一次实验做五维中位数。
 * 结果：改了实现、换了页面口径之后重新采集，旧的 r2/r3 仍留在盘上，
 * 中位数把「新代码的 r1」和「上一轮代码 / 另一套 DOM 口径的 r2」混在一起。
 *
 * 实测 P4-C1（Edge）：r1 是 11-09 02:35 采的 398/473 段（快照口径），
 * r2/r3 是 11-07 采的 421/424 段（可见块 1110，远端口径）⇒ 日志里
 * r1「漏译 0.0% · 措辞 1.0%」被中位数拉成「漏译 3.8% · 措辞 8.2%」。
 *
 * ⇒ 每次**新开一轮采集**时，把该组合在 `runs/` 下的旧采样整体**归档**
 * （不是删除），再写本轮的 r1..rN。这样中位数只会聚合同一会话的样本。
 *
 * 边界：本模块只管「哪些落盘文件属于旧会话」，**不碰** `compare.ts` 的
 * 对齐 / 归一化 / 阈值 / `judge()`，也不改 `--report` 的读取口径。
 */

/** 采样文件名解析结果。 */
export interface RunFileInfo {
  /** `P4-C1` 这种「页面-组合」前缀。 */
  pageCombo: string
  side: 'ours' | 'original'
  /** 第 N 次采样。 */
  runId: number
  /** `json` 或 `console.log`（后者是采集日志，跟着一起归档，避免留孤儿）。 */
  suffix: 'json' | 'console.log'
}

const RUN_FILE = /^(P\d+-C\d+)\.(ours|original)\.r(\d+)\.(json|console\.log)$/

/** 解析 `runs/` 下的采样文件名；不是采样文件返回 `null`。 */
export function parseRunFileName(file: string): RunFileInfo | null {
  const match = RUN_FILE.exec(file)
  if (!match) return null
  return {
    pageCombo: match[1],
    side: match[2] as 'ours' | 'original',
    runId: Number(match[3]),
    suffix: match[4] as 'json' | 'console.log',
  }
}

/**
 * 列出某组已落盘的重复采样编号（升序、去重），只认 `.json`。
 * 与 `run.ts` 的 `listRunIds()` 同口径，抽出来便于单测。
 */
export function runIdsFromFileNames(files: readonly string[], pageCombo: string): number[] {
  const ids = new Set<number>()
  for (const file of files) {
    const info = parseRunFileName(file)
    if (info && info.pageCombo === pageCombo && info.suffix === 'json') ids.add(info.runId)
  }
  return [...ids].sort((a, b) => a - b)
}

/**
 * 挑出「该组合上一次采集会话」留下的全部采样文件（含 console 日志）。
 *
 * 这里**不按 runId 做增量判断**：新会话可能仍是 `--repeat=1`，
 * 旧会话也可能写过 r1；只保留「编号 ≤ 本轮 repeat」并不能保证它们
 * 来自同一次采集。最稳的口径是：开新会话前把该组合的旧采样整体归档。
 */
export function staleRunFiles(files: readonly string[], pageCombo: string): string[] {
  return files.filter((file) => parseRunFileName(file)?.pageCombo === pageCombo)
}

/**
 * 快照模式「结构可比性」判据（F-034，2026-11-13）：仅译文模式下，
 * 两侧主文档逐字节相同，翻译只应改文本、不应改内容块集合。
 *
 * 原版 Edge 仅译文×Bing 会随机进入 classic-replacement 降级态，把 32 个
 * 标题元素从 DOM 摘掉（P4 实测可见块 1110 → 1076、标题 37 → 3），
 * 与可比态放一起比对会凭空产出 4～6 段「多译」。DESIGN §8.1 的
 * 「两侧 DOM 不变」前提此时不成立 ⇒ 该组数字不可比，必须重采。
 *
 * 判据对两侧对称、与五维指标无关（不碰归一化 / 比较器 / 阈值，F-029）：
 * 可见内容块数必须相等；不等时块数少的一侧即降级态，返回它供重采。
 * 双语模式（C1/C2）两侧各自插入译文 wrapper、块数天然不等，不调用本函数。
 */
export function structurallyDeviantSide(
  oursVisible: number,
  theirsVisible: number,
): 'ours' | 'original' | null {
  if (oursVisible === theirsVisible) return null
  return oursVisible < theirsVisible ? 'ours' : 'original'
}
