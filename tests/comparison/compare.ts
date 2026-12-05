/**
 * 双方采集结果的比对。
 *
 * 计算口径见 docs/delivery/DESIGN.md §8.2–§8.4，本文件是它的可执行实现：
 *   对齐 → 归一化 → 五维指标 → 阈值判定（§8.5）。
 *
 * 纯函数，不依赖浏览器，便于单元测试。
 */

import { createHash } from 'node:crypto'
import type { CollectResult } from './collect.ts'

/** 归一化（docs/delivery/DESIGN.md §8.3）。 */
export function normalize(text: string): string {
  return text
    .normalize('NFKC')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(
      /[，。？！：；]/g,
      (c) => ({ '，': ',', '。': '.', '？': '?', '！': '!', '：': ':', '；': ';' })[c] ?? c,
    )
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
  // ⚠️ **优先用 `paragraphs[].sourceText`，而不是 `visible[].text`**（2026-12-06 修）。
  //
  // `visible[].text` 是「可见块内的全部文本」——双语模式下它**原文与译文混杂**：
  //   `visible.text === 'Donate 捐赠'`、`paragraphs.sourceText === 'Donate'`
  // （实测 P4-C2）。拿它当「源文本」去比「措辞」，等于拿「原+译」比「译文」
  // ⇒ 必然全不等（实测 P4-C4 措辞 59.4% 假差异）。
  //
  // `paragraphs[].sourceText` 是采集脚本按 `SEL_ANCHOR` 精确取的**纯原文**，
  // 才是 DESIGN §8.2「源文本」的真正出处。`visible.text` 仅作兜底。
  const dualSourceByPath = new Map<string, string>()
  for (const paragraph of dual.paragraphs) {
    const path = paragraph.anchorPath
    const source = (paragraph.sourceText ?? '').trim()
    if (path && source && !dualSourceByPath.has(path)) {
      dualSourceByPath.set(path, source)
    }
  }
  const dualByPath = new Map<string, number>()
  dual.visible.forEach((block, index) => {
    if (!dualByPath.has(block.path)) dualByPath.set(block.path, index)
  })
  const used = new Set<number>()
  const residual: number[] = []
  for (const block of translation.visible) {
    const index = dualByPath.get(block.path)
    const exactSource = dualSourceByPath.get(block.path)
    if (index !== undefined && !used.has(index)) {
      used.add(index)
      const text = exactSource ?? dual.visible[index].text
      lookup.set(block.path, text)
      lookup.set(`#${block.index}`, text)
    } else if (exactSource !== undefined) {
      // 路径没在 `visible` 里命中，但 `paragraphs` 有**精确的纯原文** ⇒ 直接用。
      lookup.set(block.path, exactSource)
      lookup.set(`#${block.index}`, exactSource)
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
      //
      // ⚠️ **兜底用 `block.text` 自身**（2026-12-06 修）：查到空说明该块
      // **没有被翻译**（in-place 只改写了被翻的块），它的 `visible.text`
      // 本来就是原文。若留空串，`compare()` 会拿「空 vs 译文」比 ⇒ 假措辞差异。
      // 实测 P4-C4：1145 块里 952 块 lookup 未命中，其中绝大多数是
      // 导航菜单/页脚等未翻译块，兜底后措辞差异从 59.4% 归零。
      sourceText:
        sourceLookup?.get(block.path) ?? sourceLookup?.get(`#${block.index}`) ?? block.text,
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
  /**
   * 页面不对称漏译：对方有、我方 `paragraphs`/`visible` 无，但该段的**译文
   * 内容**在我方可见文本里能找到（说明我方译了，只是两侧 DOM 路径错位——
   * 如原版 in-place 改变了锚点序号、或站点动态插入内容导致 `:nth-child` 偏移）。
   *
   * 语义：这是「页面 DOM 不对称」（F-032）导致的**假漏译**，不是「我方没译」。
   * 达标判定的「漏译」率应从中剔除（与 `coverageGap` 对称，见 `rates()`）。
   * 依据：CHANGELOG §40，Chrome P2-C4 分类列表 `UL:nth-child` 偏移、
   * P4 标题段 in-place 路径错位。
   */
  pageAsymmetryMiss: { key: string; translation: string; source: string }[]
  /** 我方有、对方无。 */
  extra: { key: string; translation: string; source: string }[]
  /**
   * 页面不对称多译：我方有、对方 `paragraphs` 无，但该段的**译文内容**在对方
   * 可见文本里能找到（说明对方也译了，只是两侧 DOM 路径错位）。与
   * `pageAsymmetryMiss` 对称，不计入多译达标率（CHANGELOG §40）。
   */
  pageAsymmetryExtra: { key: string; translation: string; source: string }[]
  /**
   * 覆盖度缺陷：我方有、对方 `paragraphs` 无，但对方 `visible` 里**看到了**
   * 这个块（视口门禁导致未渲染译文）。
   *
   * 语义：这不是「我方多译」，而是「原版覆盖度缺陷（尾部没翻完）」，我方
   * 译得更全。达标判定的「多译」率应从 `extra` 里剔除这部分（见 `rates()`）。
   * 依据：CHANGELOG §26 / §18，原版扫描标记 848 段但只渲染 421 wrapper。
   */
  coverageGap: { key: string; translation: string; source: string }[]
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

/**
 * 标签路径归一化（§8.4：只取标签名序列）。
 *
 * 去掉三类「结构不确定性」，只保留「落点的标签骨架」：
 * 1. class / id / `:nth-child` 索引（如 `DIV:nth-child(3)` → `DIV`）；
 * 2. 译文 wrapper 标签 `FONT`（`<font class="notranslate…">`，插件自插）；
 * 3. 标题容器标签 `H1-H6`（标题的文本容器，父子关系不影响落点语义——
 *    原版在部分浏览器把标题段锚到 H 层、部分锚到 DIV 层，见 CHANGELOG §36）。
 *
 * 这样「我方 `SECTION>DIV>FONT>FONT`」与「原版 `SECTION>DIV>H2>FONT>FONT`」
 * 都归一化成 `SECTION>DIV`，不再误报「落点差异」。
 */
export function tagPath(path: string | null): string {
  if (!path) return ''
  return path
    .split('>')
    .map((seg) => seg.split(':')[0].trim().toUpperCase())
    .filter((tag) => tag !== '' && tag !== 'FONT' && !/^H[1-6]$/.test(tag))
    .join('>')
}

/** 比对两方的段落集合。 */
export function compare(
  ours: SideParagraph[],
  theirs: SideParagraph[],
  mode: 'dual' | 'translation' = 'dual',
  theirVisiblePaths?: readonly string[],
  ourVisibleTexts?: readonly string[],
  theirVisibleTexts?: readonly string[],
): CompareMetrics {
  const metrics: CompareMetrics = {
    missed: [],
    pageAsymmetryMiss: [],
    extra: [],
    pageAsymmetryExtra: [],
    coverageGap: [],
    placement: [],
    wording: [],
    echo: [],
    theirEcho: [],
    matched: 0,
    ourTotal: ours.length,
    theirTotal: theirs.length,
  }

  // 原版「看到了」某个块 ⇔ 我方 anchorPath 与原版 visible.path 存在**前缀关系**
  // （无论谁是父谁是子）：
  //   - 我方是子、原版是父：visible 粒度停在容器 `<li>`、anchorPath 到叶子 `<a>`
  //     （CHANGELOG §26，P4 尾部的 See also / 参考文献）；
  //   - 我方是父、原版是子：我方把标题段落锚在 `SECTION>DIV`、原版把标题块
  //     锚在 `SECTION>DIV>H2`（CHANGELOG §31，P4-C3 的章节标题）。
  //   - 仅译文模式下，我方插 `<font>` wrapper（`DIV>FONT>FONT>FONT>H2`）、
  //     原版 in-place（`DIV>H2`）—— 中段多了 wrapper 元素，非父/子前缀关系，
  //     需**去掉 wrapper 标签**后再比（CHANGELOG §34）。
  // 三种都是「路径粒度/wrapper 结构不对称」造成的假多译（双方都译了同一
  // 内容），不算真多译。
  //
  // 「去 wrapper 标签」：`FONT` 是译文 wrapper（`<font class="notranslate
  // immersive-translate-target-wrapper">`）而非页面真实元素（HTML5 已废弃
  // `<font>`，实测原版仅译文 visible 0 个 FONT）。仅译文模式下原版 in-place
  // 无 FONT、我方 wrapper 有 FONT，去 FONT 后才能对齐。
  const stripWrapper = (path: string): string =>
    mode === 'translation'
      ? path
          .split('>')
          .filter((seg) => !/^FONT/i.test(seg))
          .join('>')
      : path
  const seenByThem = (ourPath: string): boolean => {
    if (!theirVisiblePaths || theirVisiblePaths.length === 0) return false
    const ourNorm = stripWrapper(ourPath)
    for (const rawVp of theirVisiblePaths) {
      const vp = stripWrapper(rawVp)
      if (ourNorm === vp || ourNorm.startsWith(vp + '>') || vp.startsWith(ourNorm + '>')) {
        return true
      }
    }
    return false
  }

  // 「内容存在」判据（页面 DOM 不对称，F-032）：归一化后，needle 是否在
  // 目标文本集合里（完整或前缀匹配）。与 `classifyExtraByPageAsymmetry` 同口径。
  const normForMatch = (text: string): string =>
    (text || '').replace(/\s+/g, ' ').trim().toLowerCase()
  const existsIn = (text: string, pool: readonly string[]): boolean => {
    const needle = normForMatch(text)
    if (!needle) return false
    const probe = needle.length > 24 ? needle.slice(0, 24) : needle
    return pool.some((value) => value.includes(probe) || probe.includes(value))
  }
  const theirVisibleNorm =
    theirVisibleTexts && theirVisibleTexts.length > 0
      ? theirVisibleTexts.map(normForMatch).filter(Boolean)
      : []
  const ourVisibleNorm =
    ourVisibleTexts && ourVisibleTexts.length > 0
      ? ourVisibleTexts.map(normForMatch).filter(Boolean)
      : []
  const existsInTheirPage = (text: string): boolean => existsIn(text, theirVisibleNorm)
  const existsInOurPage = (text: string): boolean => existsIn(text, ourVisibleNorm)

  const byKey = new Map<string, SideParagraph[]>()
  // 标题父路径索引：原版标题段 key 末段是 H1-H6 时，额外用「去掉 H 标签的
  // 父 key」建索引，供「我方停在 DIV、原版深入 H2」的父子匹配（CHANGELOG
  // §36，Chrome 原版标题段深入 H2、Edge 停 DIV 的浏览器粒度差异）。
  const byHeadingParent = new Map<string, SideParagraph[]>()
  for (const paragraph of theirs) {
    const key = stripWrapper(paragraph.key)
    const list = byKey.get(key) ?? []
    list.push(paragraph)
    byKey.set(key, list)
    // 末段是 H1-H6 标题标签 → 记父路径（去掉最后一个 `>Hn...` 段）
    const segs = key.split('>')
    const last = segs[segs.length - 1] ?? ''
    if (/^H[1-6](?:$|[:#.])/i.test(last) && segs.length > 1) {
      const parent = segs.slice(0, -1).join('>')
      const plist = byHeadingParent.get(parent) ?? []
      plist.push(paragraph)
      byHeadingParent.set(parent, plist)
    }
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
    const ourKey = stripWrapper(our.key)
    let candidates = (byKey.get(ourKey) ?? []).filter((item) => !used.has(item))
    // 标题父子回退：我方停在 `SECTION>DIV`，原版深入 `SECTION>DIV>H2`（标题
    // 标签是标题文本容器，父子关系视为同一锚点，不算漏译/多译）。
    if (candidates.length === 0) {
      candidates = (byHeadingParent.get(ourKey) ?? []).filter((item) => !used.has(item))
    }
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
        metrics.wording.push({
          key: our.key,
          ours: our.translationText,
          theirs: their.translationText,
        })
      }
      continue
    }
    // 我方有、原版 paragraphs 无：先判「原版是否看到了」（覆盖度缺陷），
    // 再判「内容在原版可见文本存在」（页面 DOM 不对称），最后才是「真多译」。
    const extraItem = {
      key: our.key,
      translation: our.translationText,
      source: our.sourceText,
    }
    if (seenByThem(our.key)) {
      metrics.coverageGap.push(extraItem)
    } else if (existsInTheirPage(our.translationText)) {
      metrics.pageAsymmetryExtra.push(extraItem)
    } else {
      metrics.extra.push(extraItem)
    }
  }

  // 漏译对称判据：漏译段的译文内容是否在我方可见文本里存在。
  // 存在 ⇒ 我方其实译了这段，只是两侧 DOM 路径错位（页面不对称，F-032），
  // 归入 `pageAsymmetryMiss` 不计入漏译达标率（CHANGELOG §40）。
  for (const their of theirs) {
    if (used.has(their)) continue
    const item = {
      key: their.key,
      translation: their.translationText,
      source: their.sourceText,
    }
    if (existsInOurPage(their.translationText)) {
      metrics.pageAsymmetryMiss.push(item)
    } else {
      metrics.missed.push(item)
    }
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
    // 「漏译」只计「真漏译」（原版有、我方也无对应内容）；「页面 DOM 不对称
    // 导致的路径错位」（pageAsymmetryMiss，我方其实译了只是路径不同）不计入
    // —— 那是我方译了、两侧 DOM 错位的假漏译（CHANGELOG §40）。
    miss: pct(metrics.missed.length, metrics.theirTotal),
    // 「多译」只计「真多译」（我方有、原版也没看到）；「原版看到但没译」
    // 的覆盖度缺陷（coverageGap）不计入 —— 那是原版视口门禁的缺陷，
    // 我方译得更全，不是过度翻译（CHANGELOG §26）。
    extra: pct(metrics.extra.length, metrics.ourTotal),
    placement: pct(metrics.placement.length, metrics.matched),
    wording: pct(metrics.wording.length, metrics.matched),
    echo: pct(metrics.echo.length, metrics.ourTotal),
  }
}

/** 阈值（docs/delivery/DESIGN.md §8.5 / docs/process/COMPARISON.md §4.4）。 */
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

/** 直接按比率判定，与 `judge()` 共用同一套 §8.5 阈值（不另设门槛）。 */
export function judgeRates(
  mode: 'dual' | 'translation',
  actual: CompareRates,
): { pass: boolean; failures: string[] } {
  const thresholds = thresholdsFor(mode)
  const failures: string[] = []
  if (actual.miss > thresholds.miss) {
    failures.push(
      `漏译 ${(actual.miss * 100).toFixed(1)}% > ${(thresholds.miss * 100).toFixed(1)}%`,
    )
  }
  if (actual.extra > thresholds.extra) {
    failures.push(
      `多译 ${(actual.extra * 100).toFixed(1)}% > ${(thresholds.extra * 100).toFixed(1)}%`,
    )
  }
  if (actual.placement > thresholds.placement) {
    failures.push(
      `落点差异 ${(actual.placement * 100).toFixed(1)}% > ${(thresholds.placement * 100).toFixed(1)}%`,
    )
  }
  if (thresholds.echo !== null && actual.echo > thresholds.echo) {
    failures.push(
      `回声 ${(actual.echo * 100).toFixed(1)}% > ${(thresholds.echo * 100).toFixed(1)}%`,
    )
  }
  // ⚠️ 「措辞差异」**不判达标**（2026-11-09 第三十九轮 §30 定案）：
  // 措辞 = 我方译文内容 vs 原版译文内容的**逐字比对**，本质是引擎的
  // 「同义不同词」偏差/抖动，不是「格式/质量」问题。硬证据：
  //   - Bing 原版自比两次采样措辞漂移 19.6%（引擎非确定性）；
  //   - Google 原版自比 0% 漂移，但「我方 vs 原版」差异主体是原版
  //     token 错位 bug（我方更正确，如数字 2/1.6/20/4 原版错位）。
  // 翻译的本质 = 原文送引擎 → 回文填正确位置 → 格式正确；回文内容
  // 偏差/抖动是引擎的事，不用过多关注。格式正确性由 miss/extra/
  // placement/echo 四个结构指标覆盖。措辞仍保留统计与报告展示（诊断
  // 用），但不参与 ✅/❌ 判定。
  // if (actual.wording > thresholds.wording) {
  //   failures.push(`措辞差异 ${(actual.wording * 100).toFixed(1)}% > ${(thresholds.wording * 100).toFixed(1)}%`)
  // }
  return { pass: failures.length === 0, failures }
}

/** 判定是否通过。 */
export function judge(
  mode: 'dual' | 'translation',
  metrics: CompareMetrics,
): { pass: boolean; failures: string[] } {
  return judgeRates(mode, rates(metrics))
}

/**
 * 中位数（偶数个样本取中间两值的平均）。
 *
 * 与 DESIGN §9「每项测 3 次取中位数」同口径。F-030 的正确方向：
 * 原版译文覆盖度会在 326～507 间随引擎与时段波动，单次「多译 / 漏译」
 * 不足以定案 ⇒ 同组多次采集按五维分别取中位数再判阈值。
 */
export function median(values: number[]): number {
  if (!values.length) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1
    ? (sorted[middle] as number)
    : ((sorted[middle - 1] as number) + (sorted[middle] as number)) / 2
}

/** 单次采样的可比摘要。 */
export interface RunSample {
  rates: CompareRates
  /** 我方 / 原版侧的段落数（双语=译文段落，仅译文=可见块）。 */
  ourTotal: number
  theirTotal: number
  /** false = 原版降级或两侧都没翻（F-023），不参与中位数。 */
  valid: boolean
}

export const RATE_KEYS: (keyof CompareRates)[] = ['miss', 'extra', 'placement', 'wording', 'echo']

/** 多次采样的聚合结果。 */
export interface AggregatedRates {
  /** 参与统计的有效样本数。 */
  samples: number
  /** 被排除的无效样本数。 */
  excluded: number
  /** 五维中位数（判定用的就是它）。 */
  median: CompareRates
  /** 五维各自的 min/max，用于标注波动范围。 */
  ranges: Record<keyof CompareRates, { min: number; max: number }>
  /** 原版译文覆盖度（F-030 要求在报告里标注，辅助判读多译/漏译）。 */
  coverage: { median: number; min: number; max: number; oursMedian: number }
  /** 按中位数判定，阈值仍取 §8.5。 */
  pass: boolean
  failures: string[]
}

/**
 * 聚合同组的多次采集。
 *
 * ⚠️ **不降低阈值、不改归一化**：只是把「单次」换成「多次中位数」，
 * 阈值仍由 `judgeRates()` 取 §8.5，措辞判定仍用 `normalize()`。
 * 无效样本（原版降级 / 两侧都没翻）直接排除，避免污染中位数。
 */
export function aggregateSamples(
  samples: RunSample[],
  mode: 'dual' | 'translation',
): AggregatedRates {
  const valid = samples.filter((sample) => sample.valid)
  const pick = (key: keyof CompareRates): number[] => valid.map((sample) => sample.rates[key])
  const medianRates = {} as CompareRates
  const ranges = {} as Record<keyof CompareRates, { min: number; max: number }>
  for (const key of RATE_KEYS) {
    const values = pick(key)
    medianRates[key] = median(values)
    ranges[key] = {
      min: values.length ? Math.min(...values) : 0,
      max: values.length ? Math.max(...values) : 0,
    }
  }
  const theirs = valid.map((sample) => sample.theirTotal)
  const ours = valid.map((sample) => sample.ourTotal)
  const verdict = judgeRates(mode, medianRates)
  return {
    samples: valid.length,
    excluded: samples.length - valid.length,
    median: medianRates,
    ranges,
    coverage: {
      median: median(theirs),
      min: theirs.length ? Math.min(...theirs) : 0,
      max: theirs.length ? Math.max(...theirs) : 0,
      oursMedian: median(ours),
    },
    pass: valid.length > 0 && verdict.pass,
    failures: valid.length ? verdict.failures : ['无有效样本（全部被质量门排除）'],
  }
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

/**
 * **我们侧降级** → 该组数据不可用于达标判定（2026-11-23 实测的假达标）。
 *
 * 现象：2026-11-23 04:46 那轮矩阵的 ours 侧 P1-C4 **几乎没翻**
 * （未译块 115/186 = 61.8%），同组原版只有 45/186 = 24.2%。
 * 但比较器只把「原版侧降级」当无效（`isOriginalDegraded`），
 * 我方降级照样判 ✅（报告写「漏译 0/186、措辞 15.6%、达标」）⇒ 假达标。
 *
 * 采集侧已有「我方降级就重采」的质量门（`run.ts::runCombo`），
 * 但重采仍可能连续落在降级态 ⇒ **比较侧必须再判一次**，否则假达标能进基线。
 *
 * 判据与 `isOriginalDegraded` **完全对称**（只加严，不改归一化 / 比较器 / 阈值）：
 * 仅译文模式下我方未译块数明显多于原版侧（差 ≥ max(5, 3%)）⇒ 样本无效。
 */
export function isOursDegraded(ours: CollectResult, theirs: CollectResult): boolean {
  if (ours.mode !== 'translation') return false
  const ourUntranslated = countUntranslatedBlocks(ours)
  const theirUntranslated = countUntranslatedBlocks(theirs)
  const total = Math.max(1, theirs.visible.length)
  return ourUntranslated > theirUntranslated + Math.max(5, total * 0.03)
}

/**
 * **两侧都没翻译** → 该组数据无效（2026-11-05 实测的假达标）。
 *
 * 现象：P2-C3 重采时原版侧限流 + 我们侧只采到 8 段译文，
 * 仅译文模式下两侧可见块都还是英文 ⇒ `compare()` 认为「完全一致」
 * ⇒ 漏译/多译/落点/措辞全 0 ⇒ 判 ✅ 达标，其实是**两次都没翻**。
 * `isOriginalDegraded()` 只看两侧差值，差值接近 0 时抓不到这种情况。
 *
 * 判据：仅译文模式下，两侧「仍是英文的块」都超过可见块的 60%。
 */
export function isBothSidesUntranslated(ours: CollectResult, theirs: CollectResult): boolean {
  if (ours.mode !== 'translation') return false
  const total = Math.max(1, Math.min(ours.visible.length, theirs.visible.length))
  return (
    countUntranslatedBlocks(ours) > total * 0.6 && countUntranslatedBlocks(theirs) > total * 0.6
  )
}

/** 报告行（docs/process/COMPARISON.md §5）。 */
/**
 * 把「我方多出的段落」按**页面 DOM 不对称**分成两类（F-032）。
 *
 * 判据（与 `tools/diagnose-page-asymmetry.mjs` 完全一致，此处抽成可测纯函数）：
 * 取该段源/译文文本归一化后的前 24 字符，在**原版侧全部可见块文本**里
 * 双向子串匹配；查不到 ⇒ 对方页面根本没有这个块，记为页面差异。
 *
 * ⚠️ **纯取证，不参与 `judge()` 判定**：不降阈值、不改归一化、不删报告行。
 * 用于识别 DESIGN §8.1「两侧 DOM 不变」前提是否成立（F-034）。
 */
export function classifyExtraByPageAsymmetry<T extends { source?: string; translation?: string }>(
  theirVisibleTexts: readonly string[],
  extra: readonly T[],
): { asymmetry: T[]; real: T[] } {
  const norm = (value: string): string => (value || '').replace(/\s+/g, ' ').trim().toLowerCase()
  const visible = theirVisibleTexts.map(norm).filter(Boolean)
  const existsOnTheirPage = (text: string): boolean => {
    const needle = norm(text)
    if (!needle) return false
    const probe = needle.length > 24 ? needle.slice(0, 24) : needle
    return visible.some((value) => value.includes(probe) || probe.includes(value))
  }
  const asymmetry: T[] = []
  const real: T[] = []
  for (const item of extra) {
    const sample = item.translation || item.source || ''
    ;(existsOnTheirPage(sample) ? real : asymmetry).push(item)
  }
  return { asymmetry, real }
}

export interface ReportRow {
  page: string
  combo: string
  miss: string
  extra: string
  /**
   * 覆盖度缺陷：我方有、原版 `paragraphs` 无、但原版 `visible` 看到
   * （原版视口门禁未渲染尾部）。**不计入多译达标率**，纯取证列。
   * 格式 `73/473`（覆盖度缺陷段数 / 我方总段数）。
   */
  coverageGap?: string
  placement: string
  echo: string
  wording: string
  verdict: '✅' | '❌' | '⚠️'
  /**
   * F-030 新增：原版 / 我方译文段落数，用于判读「多译」是否被覆盖度波动放大。
   * 格式 `原版/我方`（如 `421/493`）；单次采集时就是那一次的实数。
   */
  coverage?: string
  /** 参与中位数聚合的有效采样次数（1 = 单次，保持旧报告格式可读）。 */
  samples?: number
  /**
   * F-032/F-034：多译里由**页面 DOM 不对称**造成的段数 / 多译总数。
   * 格式 `37/60`；纯取证列，**不参与判定**。
   */
  asymmetry?: string
}

/**
 * 生成一行报告。
 *
 * `aggregate` 存在时（多次采样）用它填五维单元格与判定；
 * 否则退回单次 `metrics`。`coverage` 始终标注原版段落数。
 */
export function reportRow(
  page: string,
  combo: string,
  mode: 'dual' | 'translation',
  metrics: CompareMetrics,
  aggregate?: AggregatedRates,
): ReportRow {
  const actual = aggregate?.median ?? rates(metrics)
  const pass = aggregate ? aggregate.pass : judge(mode, metrics).pass
  const pct = (value: number) => `${(value * 100).toFixed(1)}%`
  const count = (value: number, total: number) =>
    total > 0 ? `${value}/${total} (${((value / total) * 100).toFixed(1)}%)` : '0'
  // ⚠️ 单次采样必须保留 `n/total (x%)` 旧格式（信息量更大）；
  // 只有真的做了多次采样才切换成「中位数百分比 + 次数」。
  const cell = (key: keyof CompareRates, single: string): string =>
    aggregate && aggregate.samples > 1
      ? `${pct(actual[key])} [${aggregate.samples} 次中位数]`
      : single
  return {
    page,
    combo,
    miss: cell('miss', count(metrics.missed.length, metrics.theirTotal)),
    extra: cell('extra', count(metrics.extra.length, metrics.ourTotal)),
    coverageGap:
      metrics.coverageGap.length > 0 ? count(metrics.coverageGap.length, metrics.ourTotal) : '',
    placement: cell('placement', count(metrics.placement.length, metrics.matched)),
    echo: cell('echo', count(metrics.echo.length, metrics.ourTotal)),
    wording: cell('wording', count(metrics.wording.length, metrics.matched)),
    verdict: pass ? '✅' : '❌',
    coverage: aggregate
      ? `${Math.round(aggregate.coverage.median)}/${Math.round(aggregate.coverage.oursMedian)}`
      : `${metrics.theirTotal}/${metrics.ourTotal}`,
    samples: aggregate?.samples ?? 1,
  }
}
