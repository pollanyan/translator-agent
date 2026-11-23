/**
 * 比对算法的单元测试。
 *
 * 口径见 docs/delivery/DESIGN.md §8.2–§8.4、docs/process/COMPARISON.md §4。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  aggregateSamples,
  buildSourceLookup,
  compare,
  countUntranslatedBlocks,
  isBothSidesUntranslated,
  isOriginalDegraded,
  isOursDegraded,
  judge,
  judgeRates,
  median,
  normalize,
  rates,
  reportRow,
  sourceHash,
  squash,
  toSideParagraphs,
  type CompareMetrics,
  type CompareRates,
  type RunSample,
  type SideParagraph,
} from './compare.ts'
import type { CollectResult } from './collect.ts'

const side = (
  key: string,
  translation: string,
  source = '',
  wrapperPath = key + '>FONT',
): SideParagraph => ({
  key,
  translationText: translation,
  sourceText: source,
  wrapperPath,
  kind: 'block',
})

describe('归一化（DESIGN §8.3）', () => {
  it('折叠空白并去掉首尾', () => {
    assert.equal(normalize('  a \n b  '), 'a b')
  })

  it('全角标点转半角', () => {
    assert.equal(normalize('你好，世界。'), '你好,世界.')
  })

  it('NFKC 归一化', () => {
    assert.equal(normalize('ＡＢ'), 'AB')
  })

  it('squash 去掉所有空白', () => {
    assert.equal(squash(' a b '), 'ab')
  })

  it('源文本哈希与归一化后一致', () => {
    assert.equal(sourceHash('a  b'), sourceHash('a b'))
  })
})

describe('比对（DESIGN §8.2–§8.4）', () => {
  it('按 anchorPath 对齐，双方一致的段落不产生差异', () => {
    const ours = [side('DIV>P', '译文', '原文'), side('DIV>P:nth-child(2)', '译文2', '原文2')]
    const theirs = [side('DIV>P', '译文', '原文'), side('DIV>P:nth-child(2)', '译文2', '原文2')]
    const metrics = compare(ours, theirs)
    assert.equal(metrics.matched, 2)
    assert.equal(metrics.missed.length, 0)
    assert.equal(metrics.extra.length, 0)
    assert.equal(metrics.placement.length, 0)
    assert.equal(metrics.wording.length, 0)
  })

  it('对方有我方无 → 漏译', () => {
    const metrics = compare([], [side('DIV>P', '译文')])
    assert.equal(metrics.missed.length, 1)
    assert.equal(rates(metrics).miss, 1)
  })

  it('我方有对方无 → 多译', () => {
    const metrics = compare([side('DIV>P', '译文')], [])
    assert.equal(metrics.extra.length, 1)
    assert.equal(rates(metrics).extra, 1)
  })

  it('我方有、对方无、但对方 visible 看到（覆盖度缺陷）→ 不计多译', () => {
    // 原版 paragraphs 无此段，但 visible 里「看到了」（path 停在容器 LI，
    // 我方 anchorPath 到叶子 A，前缀包含）。
    const ours = [side('DIV>UL>LI:nth-child(19)>A:nth-child(1)', '译文', '原文')]
    const theirs: SideParagraph[] = []
    const metrics = compare(ours, theirs, 'dual', ['DIV>UL>LI:nth-child(19)'])
    assert.equal(metrics.extra.length, 0, '覆盖度缺陷不应进 extra')
    assert.equal(metrics.coverageGap.length, 1, '应单独记为 coverageGap')
    assert.equal(rates(metrics).extra, 0, '多译率应为 0')
  })

  it('我方有、对方无、对方 visible 也没有 → 真多译', () => {
    const ours = [side('DIV>UL>LI:nth-child(19)>A:nth-child(1)', '译文', '原文')]
    const theirs: SideParagraph[] = []
    // 原版 visible 是别的块（不含该路径前缀）
    const metrics = compare(ours, theirs, 'dual', ['DIV>UL>LI:nth-child(20)'])
    assert.equal(metrics.extra.length, 1)
    assert.equal(metrics.coverageGap.length, 0)
    assert.equal(rates(metrics).extra, 1)
  })

  it('我方是父、对方 visible 是子（标题粒度差异）→ 计 coverageGap 不算多译', () => {
    // 我方 anchorPath 停在 SECTION>DIV，原版 visible 停在 SECTION>DIV>H2
    // （路径粒度不对称，双方都译了标题）
    const ours = [side('MAIN>SECTION:nth-child(2)>DIV:nth-child(1)', '词源 编辑', '')]
    const theirs: SideParagraph[] = []
    const metrics = compare(ours, theirs, 'dual', [
      'MAIN>SECTION:nth-child(2)>DIV:nth-child(1)>H2:nth-child(1)',
    ])
    assert.equal(metrics.extra.length, 0)
    assert.equal(metrics.coverageGap.length, 1)
    assert.equal(rates(metrics).extra, 0)
  })

  it('仅译文模式：我方 FONT wrapper、原版 in-place（中段 wrapper 去噪）→ 计 coverageGap', () => {
    // 我方 path 中段插了 FONT wrapper，原版无 FONT（in-place）
    const ours = [side('SECTION>DIV:nth-child(1)>FONT>FONT>FONT>H2:nth-child(1)', '词源', '')]
    const theirs: SideParagraph[] = []
    const metrics = compare(ours, theirs, 'translation', [
      'SECTION>DIV:nth-child(1)>H2:nth-child(1)',
    ])
    assert.equal(metrics.extra.length, 0)
    assert.equal(metrics.coverageGap.length, 1)
    assert.equal(rates(metrics).extra, 0)
  })

  it('双语模式不去 FONT 去噪（原版也用 wrapper）', () => {
    // 双语模式下双方都用 FONT wrapper，去 FONT 不应生效（保持精确匹配）
    const ours = [side('SECTION>DIV:nth-child(1)>FONT>FONT>FONT>H2:nth-child(1)', '词源', '')]
    const theirs: SideParagraph[] = []
    const metrics = compare(ours, theirs, 'dual', ['SECTION>DIV:nth-child(1)>H2:nth-child(1)'])
    // 双语模式不去 FONT → 中段 FONT 差异不匹配 → 仍是 extra（保持旧行为）
    assert.equal(metrics.extra.length, 1)
    assert.equal(metrics.coverageGap.length, 0)
  })

  it('无 theirVisiblePaths 时行为与旧版一致（coverageGap=0）', () => {
    const metrics = compare([side('DIV>P', '译文')], [])
    assert.equal(metrics.extra.length, 1)
    assert.equal(metrics.coverageGap.length, 0)
    assert.equal(rates(metrics).extra, 1)
  })

  it('译文容器路径不同 → 落点差异', () => {
    const ours = [side('DIV>P', '译文', '原文', 'DIV>P>FONT')]
    const theirs = [side('DIV>P', '译文', '原文', 'DIV>SPAN>FONT')]
    const metrics = compare(ours, theirs)
    assert.equal(metrics.placement.length, 1)
    assert.equal(rates(metrics).placement, 1)
  })

  it('仅 wrapper(FONT) 与标题(H2) 标签差异 → 不算落点差异', () => {
    // 我方 wrapper 落 DIV>FONT，原版落 DIV>H2>FONT：去 FONT + 去 H 标签后都
    // 是 DIV，应不算落点差异（CHANGELOG §36）
    const ours = [side('SECTION>DIV', '词源 编辑', 'Etymology[edit]', 'SECTION>DIV>FONT')]
    const theirs = [side('SECTION>DIV', '词源', 'Etymology', 'SECTION>DIV>H2>FONT')]
    const metrics = compare(ours, theirs)
    assert.equal(metrics.placement.length, 0, 'wrapper/标题标签差异不应算落点')
  })

  it('译文不同 → 措辞差异', () => {
    const metrics = compare([side('DIV>P', '译文A')], [side('DIV>P', '译文B')])
    assert.equal(metrics.wording.length, 1)
  })

  it('归一化后相等不算措辞差异', () => {
    const metrics = compare([side('DIV>P', '你好,世界。')], [side('DIV>P', '你好,世界.')])
    assert.equal(metrics.wording.length, 0)
  })

  it('译文等于原文 → 回声', () => {
    const metrics = compare([side('DIV>P', '原文', '原文')], [])
    assert.equal(metrics.echo.length, 1)
    assert.equal(rates(metrics).echo, 1)
  })
})

describe('阈值判定（DESIGN §8.5）', () => {
  it('仅译文模式：漏译/多译/落点必须为 0', () => {
    const clean = compare([side('DIV>P', '译文', '原文')], [side('DIV>P', '译文', '原文')])
    assert.equal(judge('translation', clean).pass, true)

    const missed = compare([], [side('DIV>P', '译文')])
    const verdict = judge('translation', missed)
    assert.equal(verdict.pass, false)
    assert.ok(verdict.failures.some((f) => f.includes('漏译')))
  })

  it('双语模式：措辞差异 ≤ 10%', () => {
    const ten = Array.from({ length: 10 }, (_, i) => side(`DIV>P${i}`, '译文', '原文'))
    const theirs = ten.map((item, i) => (i === 0 ? { ...item, translationText: '别的' } : item))
    const metrics = compare(ten, theirs)
    const verdict = judge('dual', metrics)
    assert.equal(verdict.pass, true, verdict.failures.join('；'))
  })

  it('双语模式：回声只记录不判定', () => {
    const metrics = compare([side('DIV>P', '原文', '原文')], [side('DIV>P', '原文', '原文')])
    assert.equal(metrics.echo.length, 1)
    assert.equal(judge('dual', metrics).pass, true)
  })
})

describe('采集结果折算', () => {
  const result = (mode: 'dual' | 'translation'): CollectResult => ({
    side: 'ours',
    browser: 'edge',
    url: 'https://example.com',
    engine: 'bing',
    mode,
    capturedAt: '2026-10-26T00:00:00Z',
    paragraphs: [
      {
        index: 0,
        translationText: '译文',
        sourceText: '原文',
        anchorPath: 'BODY>DIV>P',
        wrapperPath: 'BODY>DIV>P>FONT',
        kind: 'block',
      },
    ],
    visible: [{ index: 0, path: 'BODY>DIV>P', text: '译文' }],
  })

  it('双语模式用译文 DOM', () => {
    const paragraphs = toSideParagraphs(result('dual'))
    assert.equal(paragraphs.length, 1)
    assert.equal(paragraphs[0].translationText, '译文')
    assert.equal(paragraphs[0].key, 'BODY>DIV>P')
  })

  it('仅译文模式用可见文本', () => {
    const paragraphs = toSideParagraphs(result('translation'))
    assert.equal(paragraphs.length, 1)
    assert.equal(paragraphs[0].translationText, '译文')
  })

  it('仅译文模式可带入双语采集的源文本', () => {
    const paragraphs = toSideParagraphs(result('translation'), new Map([['BODY>DIV>P', '原文']]))
    assert.equal(paragraphs[0].sourceText, '原文')
  })
})

describe('报告行', () => {
  it('输出计数与百分比', () => {
    const metrics = compare([side('DIV>P', '译文', '原文')], [side('DIV>P', '译文', '原文')])
    const row = reportRow('P2', 'C3 仅译文×Google', 'translation', metrics)
    assert.equal(row.verdict, '✅')
    assert.equal(row.miss, '0/1 (0.0%)')
  })
})

describe('原版侧数据降级检测（端点限流 → 那批没译）', () => {
  const translationResult = (
    side: 'ours' | 'original',
    english: number,
    chinese: number,
  ): CollectResult => {
    const visible = []
    for (let i = 0; i < english; i += 1) {
      visible.push({
        index: i,
        path: `BODY>DIV:nth-child(${i + 1})>P`,
        text: 'This paragraph is still in English because the request failed',
      })
    }
    for (let i = 0; i < chinese; i += 1) {
      visible.push({
        index: english + i,
        path: `BODY>DIV:nth-child(${english + i + 1})>P`,
        text: '这一段已经翻译成中文了',
      })
    }
    return {
      side,
      browser: 'chrome',
      url: 'https://example.com',
      engine: 'google',
      mode: 'translation',
      capturedAt: '2026-11-03T00:00:00Z',
      paragraphs: [],
      visible,
    }
  }

  it('统计「仍是英文」的块', () => {
    assert.equal(countUntranslatedBlocks(translationResult('ours', 3, 2)), 3)
    assert.equal(countUntranslatedBlocks(translationResult('ours', 0, 5)), 0)
  })

  it('原版侧未译块明显偏多 → 判为降级（该组不可信）', () => {
    // 实测 2026-11-03：P3-C3 原版侧 252/656 没译，我们侧 208/656
    const ours = translationResult('ours', 20, 40)
    const theirs = translationResult('original', 30, 30)
    assert.equal(isOriginalDegraded(ours, theirs), true)
  })

  it('两侧未译块相当 → 不判降级', () => {
    const ours = translationResult('ours', 20, 40)
    const theirs = translationResult('original', 20, 40)
    assert.equal(isOriginalDegraded(ours, theirs), false)
  })

  it('双语模式不判降级（没有「未译块」这个概念）', () => {
    const ours = translationResult('ours', 20, 40)
    const theirs = translationResult('original', 30, 30)
    ours.mode = 'dual'
    theirs.mode = 'dual'
    assert.equal(isOriginalDegraded(ours, theirs), false)
  })

  it('我方侧未译块明显偏多 → 判为降级（2026-11-23 假达标修复）', () => {
    // 实测 2026-11-23 04:46：ours 115/186 没翻，原版只有 45/186
    // ⇒ 旧口径只判原版侧降级 ⇒ 报告写「漏译 0/186、达标」⇒ 假达标。
    const ours = translationResult('ours', 115, 71)
    const theirs = translationResult('original', 45, 141)
    assert.equal(isOursDegraded(ours, theirs), true)
    assert.equal(isOriginalDegraded(ours, theirs), false, '原版侧不降级')
  })

  it('两侧未译块相当 → 不判我方降级', () => {
    const ours = translationResult('ours', 20, 40)
    const theirs = translationResult('original', 20, 40)
    assert.equal(isOursDegraded(ours, theirs), false)
  })

  it('我方译得更多 → 不判我方降级', () => {
    const ours = translationResult('ours', 10, 50)
    const theirs = translationResult('original', 30, 30)
    assert.equal(isOursDegraded(ours, theirs), false)
  })

  it('双语模式不判我方降级', () => {
    const ours = translationResult('ours', 115, 71)
    const theirs = translationResult('original', 45, 141)
    ours.mode = 'dual'
    theirs.mode = 'dual'
    assert.equal(isOursDegraded(ours, theirs), false)
  })

  it('两侧都没翻（可见块几乎全英文）→ 判为无效组', () => {
    // 2026-11-05 P2-C3 实测：两侧都限流 → compare() 全 0 → 假 ✅ 达标
    const ours = translationResult('ours', 9, 1)
    const theirs = translationResult('original', 9, 1)
    assert.equal(isOriginalDegraded(ours, theirs), false, '差值接近 0，降级检测抓不到')
    assert.equal(isBothSidesUntranslated(ours, theirs), true)
  })

  it('两侧都正常翻译 → 不判无效', () => {
    const ours = translationResult('ours', 1, 9)
    const theirs = translationResult('original', 1, 9)
    assert.equal(isBothSidesUntranslated(ours, theirs), false)
  })

  it('只有一侧没翻 → 不算「两侧都没翻」', () => {
    const ours = translationResult('ours', 1, 9)
    const theirs = translationResult('original', 9, 1)
    assert.equal(isBothSidesUntranslated(ours, theirs), false)
  })

  it('双语模式不判「两侧都没翻」', () => {
    const ours = translationResult('ours', 9, 1)
    const theirs = translationResult('original', 9, 1)
    ours.mode = 'dual'
    theirs.mode = 'dual'
    assert.equal(isBothSidesUntranslated(ours, theirs), false)
  })
})

const block = (index: number, path: string, text: string) => ({ index, path, text })

const dualResult = (visible: { index: number; path: string; text: string }[]): CollectResult => ({
  side: 'ours',
  browser: 'chrome',
  url: 'https://example.com',
  engine: 'bing',
  mode: 'dual',
  capturedAt: '2026-11-03T00:00:00Z',
  paragraphs: [],
  visible,
})

describe('仅译文模式的源文本对位（buildSourceLookup）', () => {
  const dual = dualResult

  it('路径命中时直接用同路径的源文本', () => {
    const d = dual([block(0, 'A>P', '原文一'), block(1, 'B>P', '原文二')])
    const t = dual([block(0, 'A>P', '译文一'), block(1, 'B>P', '译文二')])
    const lookup = buildSourceLookup(d, t)
    assert.equal(lookup.get('A>P'), '原文一')
    assert.equal(lookup.get('#0'), '原文一')
    assert.equal(lookup.get('#1'), '原文二')
  })

  it('两侧块数不同时按文档顺序配对，不按原始序号（避免整体错位）', () => {
    // 双语侧比仅译文侧**多一块**（我们多译了一段）
    const d = dual([block(0, 'A>P', '甲'), block(1, 'B>P', '乙'), block(2, 'C>P', '丙')])
    // 仅译文侧：路径 C 变了（DOM 变形），只剩 A、B 两块
    const t = dual([block(0, 'A>P', '甲译'), block(1, 'B>P', '乙译')])
    const lookup = buildSourceLookup(d, t)
    assert.equal(lookup.get('A>P'), '甲')
    assert.equal(lookup.get('B>P'), '乙')
  })

  it('路径对不上的块不再按文档顺序硬配（宁可留空）', () => {
    const d = dual([block(0, 'A>P:nth-child(1)', '甲'), block(1, 'X>P:nth-child(1)', '乙')])
    // 仅译文侧第一个块路径变形 → 尾部不像 → **不给源文本**（2026-11-03 起的行为）
    const t = dual([block(0, 'A2>P:nth-child(1)', '甲译'), block(1, 'X>P:nth-child(1)', '乙译')])
    const lookup = buildSourceLookup(d, t)
    assert.equal(lookup.get('#0'), undefined)
    assert.equal(lookup.get('#1'), '乙')
  })
})

describe('buildSourceLookup：尾部不像就不硬配', () => {
  it('路径完全对不上时**不**给源文本（宁可空着也不要错的）', () => {
    // 双语侧有「甲」「乙」，仅译文侧只有一个路径完全不同的块
    const dual = dualResult([
      block(0, 'A>P:nth-child(1)', '甲'),
      block(1, 'Z>P:nth-child(1)', '乙'),
    ])
    const translation = dualResult([block(0, 'Q>P:nth-child(2)', '甲译')])
    const lookup = buildSourceLookup(dual, translation)
    // 路径命中不了、尾部也不像 → 不给源文本（宁可空着也不要错的）
    assert.equal(lookup.get('#0'), undefined)
  })

  it('尾部重叠 ≥2 段的块能配到源文本', () => {
    const dual = dualResult([block(0, 'X>DIV:nth-child(2)>P:nth-child(1)', '甲')])
    // 仅译文侧的路径头部不同（DOM 变形），尾部两段仍相同
    const translation = dualResult([block(0, 'Y>DIV:nth-child(2)>P:nth-child(1)', '甲译')])
    const lookup = buildSourceLookup(dual, translation)
    assert.equal(lookup.get('#0'), '甲')
  })

  it('尾部只重叠 1 段（同一标签同一序号、父级不同）→ 不硬配', () => {
    const dual = dualResult([block(0, 'A>P:nth-child(1)', '甲')])
    const translation = dualResult([block(0, 'Z>P:nth-child(1)', '甲译')])
    const lookup = buildSourceLookup(dual, translation)
    assert.equal(lookup.get('#0'), undefined)
  })
})

// —— 第十七轮（改造期）：F-030 多次采样中位数判据 ——

const emptyMetrics = (over: Partial<CompareMetrics> = {}): CompareMetrics => ({
  missed: [],
  pageAsymmetryMiss: [],
  extra: [],
  pageAsymmetryExtra: [],
  coverageGap: [],
  placement: [],
  wording: [],
  echo: [],
  theirEcho: [],
  matched: 100,
  ourTotal: 100,
  theirTotal: 100,
  ...over,
})

const sample = (
  r: Partial<CompareRates>,
  theirTotal: number,
  valid = true,
  ourTotal = theirTotal,
): RunSample => ({
  rates: { miss: 0, extra: 0, placement: 0, wording: 0, echo: 0, ...r },
  ourTotal,
  theirTotal,
  valid,
})

describe('median：中位数口径（DESIGN §9「3 次取中位数」）', () => {
  it('奇数个取中间值', () => {
    assert.equal(median([0.3, 0.01, 0.02]), 0.02)
  })
  it('偶数个取中间两值平均', () => {
    assert.equal(median([1, 2, 3, 4]), 2.5)
  })
  it('空数组返回 0', () => {
    assert.equal(median([]), 0)
  })
  it('不修改入参数组', () => {
    const input = [0.3, 0.01, 0.02]
    median(input)
    assert.deepEqual(input, [0.3, 0.01, 0.02])
  })
})

describe('judgeRates：与 judge() 共用同一套 §8.5 阈值', () => {
  it('单次判定与 judge() 完全一致（阈值没有被改动）', () => {
    const metrics = emptyMetrics({ extra: [{ key: 'a', translation: 'x', source: '' }] })
    assert.deepEqual(judgeRates('dual', rates(metrics)), judge('dual', metrics))
  })
  it('仅译文模式漏译必须为 0', () => {
    assert.equal(
      judgeRates('translation', { miss: 0.001, extra: 0, placement: 0, wording: 0, echo: 0 }).pass,
      false,
    )
    assert.equal(
      judgeRates('translation', { miss: 0, extra: 0, placement: 0, wording: 0, echo: 0 }).pass,
      true,
    )
  })
  it('双语模式回声不参与验收', () => {
    assert.equal(
      judgeRates('dual', { miss: 0, extra: 0, placement: 0, wording: 0, echo: 0.5 }).pass,
      true,
    )
  })
  it('措辞差异不判达标（引擎同义漂移，非格式/质量问题，CHANGELOG §30）', () => {
    // 措辞 90% 远超阈值，但 miss/extra/placement/echo 全 0 ⇒ 仍达标
    const r = judgeRates('dual', { miss: 0, extra: 0, placement: 0, wording: 0.9, echo: 0 })
    assert.equal(r.pass, true)
    assert.ok(!r.failures.some((f) => f.includes('措辞')))
  })

  it('漏译段内容在我方可见文本存在（页面 DOM 不对称）→ 不计漏译', () => {
    // 原版有「词源」标题段（路径 UL:nth-child(1)），我方有同内容但路径错位
    // （UL:nth-child(2)）→ 我方 visible 文本里能找到「词源」⇒ 非真漏译
    const theirs = [side('DIV>UL:nth-child(1)>LI:nth-child(1)', '词源', '')]
    const ours: SideParagraph[] = []
    const metrics = compare(ours, theirs, 'translation', [], ['词源'])
    assert.equal(metrics.missed.length, 0, '页面不对称漏译不应进 missed')
    assert.equal(metrics.pageAsymmetryMiss.length, 1, '应归入 pageAsymmetryMiss')
    assert.equal(rates(metrics).miss, 0)
  })

  it('漏译段内容我方确实没有 → 真漏译', () => {
    const theirs = [side('DIV>UL>LI', '一段我方没译的内容', '')]
    const ours: SideParagraph[] = []
    const metrics = compare(ours, theirs, 'translation', [], ['别的译文'])
    assert.equal(metrics.missed.length, 1)
    assert.equal(metrics.pageAsymmetryMiss.length, 0)
    assert.equal(rates(metrics).miss, 1)
  })

  it('多译段内容在原版可见文本存在（页面 DOM 不对称）→ 不计多译', () => {
    // 我方有「词源」块（路径 UL:nth-child(2)），原版同内容但路径 UL:nth-child(1)
    // → 原版 visible 文本里有「词源」⇒ 非真多译
    const ours = [side('DIV>UL:nth-child(2)>LI:nth-child(1)', '词源', '')]
    const theirs: SideParagraph[] = []
    const metrics = compare(ours, theirs, 'translation', [], [], ['词源'])
    assert.equal(metrics.extra.length, 0, '页面不对称多译不应进 extra')
    assert.equal(metrics.pageAsymmetryExtra.length, 1, '应归入 pageAsymmetryExtra')
    assert.equal(rates(metrics).extra, 0)
  })
})

describe('aggregateSamples：F-030 覆盖度波动下的稳健判定', () => {
  it('多译率取中位数而非均值，判据按中位数走', () => {
    const result = aggregateSamples(
      [sample({ extra: 0.3 }, 326), sample({ extra: 0.02 }, 421), sample({ extra: 0.01 }, 507)],
      'dual',
    )
    assert.equal(result.samples, 3)
    assert.equal(result.excluded, 0)
    // 中位数 0.02 恰好等于双语阈值 0.02 ⇒ 达标；均值 0.11 会误判不达标
    assert.equal(result.median.extra, 0.02)
    assert.equal(result.pass, true)
    assert.equal(result.failures.length, 0)
    assert.deepEqual(result.ranges.extra, { min: 0.01, max: 0.3 })
  })

  it('报告辅助量：原版段落数中位数与波动区间', () => {
    const result = aggregateSamples([sample({}, 326), sample({}, 421), sample({}, 507)], 'dual')
    assert.equal(result.coverage.median, 421)
    assert.equal(result.coverage.min, 326)
    assert.equal(result.coverage.max, 507)
    assert.equal(result.coverage.oursMedian, 421)
  })

  it('无效样本（原版降级 / 两侧都没翻）被排除，不参与中位数', () => {
    const result = aggregateSamples(
      [
        sample({ extra: 0.9 }, 100, false),
        sample({ extra: 0.01 }, 420),
        sample({ extra: 0.02 }, 421),
      ],
      'dual',
    )
    assert.equal(result.samples, 2)
    assert.equal(result.excluded, 1)
    assert.equal(result.median.extra, 0.015)
    assert.equal(result.pass, true)
  })

  it('全部无效 ⇒ 不判达标（不能出现「假达标」）', () => {
    const result = aggregateSamples([sample({}, 100, false)], 'translation')
    assert.equal(result.samples, 0)
    assert.equal(result.pass, false)
    assert.match(result.failures.join('；'), /无有效样本/)
  })

  it('五维各自独立取中位数（不会被同一采样绑定）', () => {
    const result = aggregateSamples(
      [sample({ miss: 0.01, wording: 0.2 }, 100), sample({ miss: 0.03, wording: 0.04 }, 100)],
      'translation',
    )
    assert.ok(Math.abs(result.median.miss - 0.02) < 1e-9)
    assert.ok(Math.abs(result.median.wording - 0.12) < 1e-9)
  })
})

describe('reportRow：聚合模式与旧单次格式都可读', () => {
  it('不传 aggregate 时保持旧格式（回归保护）', () => {
    const metrics = emptyMetrics({
      extra: [{ key: 'a', translation: 'x', source: '' }],
      theirTotal: 421,
      ourTotal: 493,
    })
    const row = reportRow('P4', 'C1 双语×Google', 'dual', metrics)
    assert.equal(row.extra, '1/493 (0.2%)')
    assert.equal(row.coverage, '421/493')
    assert.equal(row.samples, 1)
    assert.equal(row.verdict, '✅')
  })

  it('传 aggregate 时五维为百分比中位数并标注采样次数与覆盖度', () => {
    const metrics = emptyMetrics({ theirTotal: 421, ourTotal: 493 })
    const aggregate = aggregateSamples(
      [sample({ extra: 0.3 }, 326), sample({ extra: 0.02 }, 421), sample({ extra: 0.01 }, 507)],
      'dual',
    )
    const row = reportRow('P4', 'C1 双语×Google', 'dual', metrics, aggregate)
    assert.equal(row.extra, '2.0% [3 次中位数]')
    assert.equal(row.coverage, '421/421')
    assert.equal(row.samples, 3)
    assert.equal(row.verdict, '✅')
  })
})
