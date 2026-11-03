/**
 * 双方采集结果的比对。
 *
 * 计算口径见 docs/DESIGN.md §8.2–§8.4，本文件是它的可执行实现：
 *   对齐 → 归一化 → 五维指标 → 阈值判定（§8.5）。
 *
 * 纯函数，不依赖浏览器，便于单元测试。
 */

import { createHash } from 'node:crypto'
import type { CollectResult } from './collect.ts'

/** 归一化（docs/DESIGN.md §8.3）。 */
export function normalize(text: string): string {
  return text
    .normalize('NFKC')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[，。？！：；]/g, (c) => ({ '，': ',', '。': '.', '？': '?', '！': '!', '：': ':', '；': ';' })[c] ?? c)
}

/** 粗判同义：去掉所有空白（§8.3 第 5 步）。 */
export function squash(text: string): string {
  return normalize(text).replace(/\s+/g, '')
}

/** 源文本哈希（回退对齐用，§4.1 第 2 条）。 */
export function sourceHash(text: string): string {
  return createHash('sha256').update(squash(text)).digest('hex').slice(0, 8)
}

/** 一侧的段落集合（双语模式：译文 DOM；仅译文模式：内容块的可见文本）。 */
export interface SideParagraph {
  key: string
  translationText: string
  sourceText: string
  /** 译文容器的标签路径（落点比对用）。 */
  wrapperPath: string | null
  kind: 'inline' | 'block'
}

/**
 * 建立「仅译文模式」的**源文本**查找表。
 *
 * 问题：仅译文模式下原版把译文**写回原文的文本节点**、删掉自己的 wrapper，
 * 所以两侧只能比对**可见块的文本**；而「这个块的原文是什么」只能从
 * **同页同引擎的双语采集**里拿。
 *
 * ⚠️ **不能直接用「块序号」对位**（2026-11-03 修）：
 * 双语采集与仅译文采集的**可见块数量不同**（例：P4-C4 我们 1142 / 双语 1141；
 * 原版 1109）→ 按序号回退会**整体错位一格** →
 * 后面所有块的源文本都配错 → 报出「1 段漏译 + 2 处落点差异」的**假差异**。
 *
 * 口径（DESIGN §8.2）：
 * 1. **路径精确命中**优先（采集脚本的路径已排除译文元素，双方可比）；
 * 2. 没命中的块，按**文档顺序**与双语侧**剩下的**块依次配对
 *    （而不是用原始序号）→ 插入/删除只影响它自己那一段。
 */
export function buildSourceLookup(
  dual: CollectResult,
  translation: CollectResult,
): Map<string, string> {
  const lookup = new Map<string, string>()
  const dualByPath = new Map<string, number>()
  dual.visible.forEach((block, index) => {
    if (!dualByPath.has(block.path)) dualByPath.set(block.path, index)
  })
  const used = new Set<number>()
  const residual: number[] = []
  for (const block of translation.visible) {
    const index = dualByPath.get(block.path)
    if (index !== undefined && !used.has(index)) {
      used.add(index)
      const text = dual.visible[index].text
      lookup.set(block.path, text)
      lookup.set(`#${block.index}`, text)
    } else {
      residual.push(block.index)
    }
  }
  // 剩下的按**路径尾部最像**配对（不是纯文档顺序）——
  // 两侧的块数不同（我们多译了参考文献列表），纯顺序会整体错位；
  // 尾部（同一元素）比对更稳（2026-11-03 实测：P4-C4 靠它才配对正确）。
  const rest = dual.visible.map((_, index) => index).filter((index) => !used.has(index))
  const taken = new Set<number>()
  let cursor = 0
  for (const blockIndex of residual) {
    const path = translation.visible[blockIndex]?.path ?? ''
    let best = -1
    let bestScore = 0
    for (let k = cursor; k < Math.min(rest.length, cursor + 8); k += 1) {
      const dualIndex = rest[k]
      if (dualIndex === undefined || taken.has(dualIndex)) continue
      const score = tailOverlap(path, dual.visible[dualIndex].path)
      if (score > bestScore) {
        bestScore = score
        best = k
      }
    }
    // ⚠️ **尾部只重叠 1 段也不够**（2026-11-03）：
    // 「A>P:nth-child(1)」与「Z>P:nth-child(1)」的尾部看着像，
    // 其实可能是**两个不同元素**（同一个标签、同一个序号，父级不同）→
    // 配错源文本会让「按源文本哈希回退」把两个不同的块配成一对
    // （实测 P4-C4：维基页脚那个分类链接被配成了「词源」→ 报出 1 处假的落点差异）。
    // ⇒ 要求**尾部重叠 ≥ 2 段**才算像；宁可**留空**也不要给错的。
    if (best < 0 || bestScore < 2) continue
    const dualIndex = rest[best]
    taken.add(dualIndex)
    lookup.set(`#${blockIndex}`, dual.visible[dualIndex].text)
    cursor = best
  }
  return lookup
}

/**
 * 把采集结果折算成可比对的段落集合。
 *
 * - 双语模式：用译文 DOM（双方结构一致）。
 * - 仅译文模式：原版把译文写回原文的文本节点、删掉自己的 wrapper，
 *   只能比对**内容块的可见文本**；源文本取自同页同引擎的双语采集结果。
 */
export function toSideParagraphs(
  result: CollectResult,
  sourceLookup?: Map<string, string>,
): SideParagraph[] {
  if (result.mode === 'translation') {
    return result.visible.map((block) => ({
      key: block.path,
      translationText: block.text,
      // 源文本先按 path 查，查不到再按**序号**查（`#index`）：
      // 仅译文模式下两侧的 DOM 路径可能因为动态内容（cookie 弹窗、
      // 导航菜单）而错位，但可见块的**文档顺序**是一致的 ——
      // 没有序号回退，整页会被判成 100% 漏译/多译。
      sourceText: sourceLookup?.get(block.path) ?? sourceLookup?.get(`#${block.index}`) ?? '',
      wrapperPath: block.path,
      kind: 'block' as const,
    }))
  }
  return result.paragraphs.map((paragraph) => ({
    key: paragraph.anchorPath,
    translationText: paragraph.translationText,
    sourceText: paragraph.sourceText,
    wrapperPath: paragraph.wrapperPath,
    kind: paragraph.kind,
  }))
}

/** 比对结果。 */
export interface CompareMetrics {
  /** 对方有、我方无。 */
  missed: { key: string; translation: string; source: string }[]
  /** 我方有、对方无。 */
  extra: { key: string; translation: string; source: string }[]
  /** 落点不同（标签序列不同）。 */
  placement: { key: string; ours: string | null; theirs: string | null }[]
  /** 措辞不同。 */
  wording: { key: string; ours: string; theirs: string }[]
  /** 我方译文等于原文（回声）。 */
  echo: { key: string; text: string }[]
  /** 对方有、我方无（回声判定用）。 */
  theirEcho: { key: string; text: string }[]
  matched: number
  ourTotal: number
  theirTotal: number
}

export interface CompareRates {
  miss: number
  extra: number
  placement: number
  wording: number
  echo: number
}

/**
 * 两个路径**尾部**相同的段数（用于「同一个元素」的近似判定）。
 *
 * 仅译文模式下两侧的 DOM 结构不同（我们插 wrapper、原版改文本节点），
 * 路径整体不可比，但**尾部**往往还是同一个元素。
 */
function tailOverlap(a: string, b: string): number {
  const left = a.split('>')
  const right = b.split('>')
  let count = 0
  while (
    count < left.length &&
    count < right.length &&
    left[left.length - 1 - count] === right[right.length - 1 - count]
  ) {
    count += 1
  }
  if (count === 0) return 0
  // 最深的那一段必须**有区分度**（带 `id` 或 `:nth-child`）——
  // 否则「A>P」与「Q>P」只因标签名相同就被当成同一个元素（会配错）。
  const deepest = left[left.length - 1]
  return /[:#]/.test(deepest) ? count : 0
}

/** 标签路径归一化（§8.4：只取标签名序列）。 */
export function tagPath(path: string | null): string {
  if (!path) return ''
  return path.split('>').join('>')
}

/** 比对两方的段落集合。 */
export function compare(
  ours: SideParagraph[],
  theirs: SideParagraph[],
  mode: 'dual' | 'translation' = 'dual',
): CompareMetrics {
  const metrics: CompareMetrics = {
    missed: [],
    extra: [],
    placement: [],
    wording: [],
    echo: [],
    theirEcho: [],
    matched: 0,
    ourTotal: ours.length,
    theirTotal: theirs.length,
  }

  /** 配成一对的两个块 → 记指标。 */
  const measure = (our: SideParagraph, their: SideParagraph): void => {
    metrics.matched++
    if (tagPath(our.wrapperPath) !== tagPath(their.wrapperPath)) {
      metrics.placement.push({ key: our.key, ours: our.wrapperPath, theirs: their.wrapperPath })
    }
    if (normalize(our.translationText) !== normalize(their.translationText)) {
      metrics.wording.push({ key: our.key, ours: our.translationText, theirs: their.translationText })
    }
  }

  const byKey = new Map<string, SideParagraph[]>()
  for (const paragraph of theirs) {
    const list = byKey.get(paragraph.key) ?? []
    list.push(paragraph)
    byKey.set(paragraph.key, list)
  }
  // 回退对齐（DESIGN §8.2 第 2 条）：锚点路径对不上时，按
  // 「归一化源文本的哈希 + 同源文本内的出现序号」匹配
  const bySource = new Map<string, SideParagraph[]>()
  for (const paragraph of theirs) {
    if (!paragraph.sourceText) continue
    const hash = sourceHash(paragraph.sourceText)
    const list = bySource.get(hash) ?? []
    list.push(paragraph)
    bySource.set(hash, list)
  }
  const used = new Set<SideParagraph>()
  const usedSource = new Map<string, number>()

  // 主键：anchorPath 精确匹配；未命中则按源文本哈希回退
  for (const our of ours) {
    let candidates = (byKey.get(our.key) ?? []).filter((item) => !used.has(item))
    if (candidates.length === 0 && our.sourceText) {
      const hash = sourceHash(our.sourceText)
      const pool = (bySource.get(hash) ?? []).filter((item) => !used.has(item))
      // 同一段原文在页面上出现多次时（例：维基的「词源」既是导航项、
      // 又是小节标题），**光按出现序号会配错**（实测 2026-11-03：
      // P4-C4 因此报出 1 处假的落点差异）→
      // 改按「路径尾部相同的段数」挑最像的那个。
      const fallback = pool.sort(
        (a, b) => tailOverlap(our.key, b.key) - tailOverlap(our.key, a.key),
      )[0]
      if (fallback) candidates = [fallback]
    }
    if (candidates.length > 0) {
      const their = candidates[0]
      if (our.sourceText) {
        const hash = sourceHash(our.sourceText)
        usedSource.set(hash, (usedSource.get(hash) ?? 0) + 1)
      }
      used.add(their)
      metrics.matched++
      if (tagPath(our.wrapperPath) !== tagPath(their.wrapperPath)) {
        metrics.placement.push({ key: our.key, ours: our.wrapperPath, theirs: their.wrapperPath })
      }
      if (normalize(our.translationText) !== normalize(their.translationText)) {
        metrics.wording.push({ key: our.key, ours: our.translationText, theirs: their.translationText })
      }
      continue
    }
    metrics.extra.push({
      key: our.key,
      translation: our.translationText,
      source: our.sourceText,
    })
  }

  for (const their of theirs) {
    if (used.has(their)) continue
    metrics.missed.push({
      key: their.key,
      translation: their.translationText,
      source: their.sourceText,
    })
  }

  // 回声：我方译文等于原文
  //
  // 仅译文模式不统计：那里「可见文本 == 原文」既可能是「译文与原文相同」，
  // 也可能是「根本没翻译」（原版把译文写回原文文本节点，DOM 里没有译文标记，
  // 两者无法区分）。该模式的回声只能靠双语采集的结果判断。
  if (mode === 'dual') {
    for (const our of ours) {
      if (our.sourceText && normalize(our.translationText) === normalize(our.sourceText)) {
        metrics.echo.push({ key: our.key, text: our.translationText })
      }
    }
  }
  if (mode === 'dual') {
    for (const their of theirs) {
      if (their.sourceText && normalize(their.translationText) === normalize(their.sourceText)) {
        metrics.theirEcho.push({ key: their.key, text: their.translationText })
      }
    }
  }

  return metrics
}

/** 比率（§4.3）。 */
export function rates(metrics: CompareMetrics): CompareRates {
  const pct = (value: number, total: number) => (total > 0 ? value / total : 0)
  return {
    miss: pct(metrics.missed.length, metrics.theirTotal),
    extra: pct(metrics.extra.length, metrics.ourTotal),
    placement: pct(metrics.placement.length, metrics.matched),
    wording: pct(metrics.wording.length, metrics.matched),
    echo: pct(metrics.echo.length, metrics.ourTotal),
  }
}

/** 阈值（docs/DESIGN.md §8.5 / docs/COMPARISON.md §4.4）。 */
export interface Thresholds {
  miss: number
  extra: number
  placement: number
  echo: number | null
  wording: number
}

export function thresholdsFor(mode: 'dual' | 'translation'): Thresholds {
  if (mode === 'translation') {
    return { miss: 0, extra: 0, placement: 0, echo: 0, wording: 0.05 }
  }
  return { miss: 0.02, extra: 0.02, placement: 0.02, echo: null, wording: 0.1 }
}

/** 判定是否通过。 */
export function judge(
  mode: 'dual' | 'translation',
  metrics: CompareMetrics,
): { pass: boolean; failures: string[] } {
  const thresholds = thresholdsFor(mode)
  const actual = rates(metrics)
  const failures: string[] = []
  if (actual.miss > thresholds.miss) {
    failures.push(`漏译 ${(actual.miss * 100).toFixed(1)}% > ${(thresholds.miss * 100).toFixed(1)}%`)
  }
  if (actual.extra > thresholds.extra) {
    failures.push(`多译 ${(actual.extra * 100).toFixed(1)}% > ${(thresholds.extra * 100).toFixed(1)}%`)
  }
  if (actual.placement > thresholds.placement) {
    failures.push(
      `落点差异 ${(actual.placement * 100).toFixed(1)}% > ${(thresholds.placement * 100).toFixed(1)}%`,
    )
  }
  if (thresholds.echo !== null && actual.echo > thresholds.echo) {
    failures.push(`回声 ${(actual.echo * 100).toFixed(1)}% > ${(thresholds.echo * 100).toFixed(1)}%`)
  }
  if (actual.wording > thresholds.wording) {
    failures.push(`措辞差异 ${(actual.wording * 100).toFixed(1)}% > ${(thresholds.wording * 100).toFixed(1)}%`)
  }
  return { pass: failures.length === 0, failures }
}

/**
 * 统计「**仍是英文**」的可见块（仅译文模式才有意义）。
 *
 * 仅译文模式下译文**写回原文**，所以「块文本还是英文」= **那块没被翻译**
 * （引擎请求失败 / 端点限流 / 该段没进批次）。
 */
export function countUntranslatedBlocks(result: CollectResult): number {
  return result.visible.filter((block) => {
    const text = (block.text ?? '').replace(/\s+/g, ' ').trim()
    if (text.length <= 25) return false
    if (/[一-鿿]/.test(text)) return false
    return /[a-zA-Z]/.test(text)
  }).length
}

/**
 * 原版侧的数据是否**降级**（不可信）。
 *
 * 现象（2026-11-03 实测）：原版的 Google 端点被限流 → 那一批段落**没译**
 * → 仅译文模式下那些块还是英文 → 比对时全被判成「措辞差异」
 * （P3-C3：原版侧 252/656 块未译，我们侧 208/656 → 措辞 10.5% 其实是**原版侧**的问题）。
 *
 * 判据：仅译文模式下，原版侧的「未译块数」明显多于我们侧
 * （差 ≥ max(5, 3%)）→ 判为降级。
 */
export function isOriginalDegraded(ours: CollectResult, theirs: CollectResult): boolean {
  if (ours.mode !== 'translation') return false
  const ourUntranslated = countUntranslatedBlocks(ours)
  const theirUntranslated = countUntranslatedBlocks(theirs)
  const total = Math.max(1, theirs.visible.length)
  return theirUntranslated > ourUntranslated + Math.max(5, total * 0.03)
}

/** 报告行（docs/COMPARISON.md §5）。 */
export interface ReportRow {
  page: string
  combo: string
  miss: string
  extra: string
  placement: string
  echo: string
  wording: string
  verdict: '✅' | '❌' | '⚠️'
}

/** 生成一行报告。 */
export function reportRow(
  page: string,
  combo: string,
  mode: 'dual' | 'translation',
  metrics: CompareMetrics,
): ReportRow {
  const actual = rates(metrics)
  const { pass } = judge(mode, metrics)
  const count = (value: number, total: number) =>
    total > 0 ? `${value}/${total} (${((value / total) * 100).toFixed(1)}%)` : '0'
  return {
    page,
    combo,
    miss: count(metrics.missed.length, metrics.theirTotal),
    extra: count(metrics.extra.length, metrics.ourTotal),
    placement: count(metrics.placement.length, metrics.matched),
    echo: count(metrics.echo.length, metrics.ourTotal),
    wording: count(metrics.wording.length, metrics.matched),
    verdict: pass ? '✅' : '❌',
  }
}
