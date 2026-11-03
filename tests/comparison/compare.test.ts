/**
 * 比对算法的单元测试。
 *
 * 口径见 docs/DESIGN.md §8.2–§8.4、docs/COMPARISON.md §4。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  buildSourceLookup,
  compare,
  countUntranslatedBlocks,
  isOriginalDegraded,
  judge,
  normalize,
  rates,
  reportRow,
  sourceHash,
  squash,
  toSideParagraphs,
  type SideParagraph,
} from './compare.ts'
import type { CollectResult } from './collect.ts'

const side = (key: string, translation: string, source = '', wrapperPath = key + '>FONT'): SideParagraph => ({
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

  it('译文容器路径不同 → 落点差异', () => {
    const ours = [side('DIV>P', '译文', '原文', 'DIV>P>FONT')]
    const theirs = [side('DIV>P', '译文', '原文', 'DIV>SPAN>FONT')]
    const metrics = compare(ours, theirs)
    assert.equal(metrics.placement.length, 1)
    assert.equal(rates(metrics).placement, 1)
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
    const clean = compare(
      [side('DIV>P', '译文', '原文')],
      [side('DIV>P', '译文', '原文')],
    )
    assert.equal(judge('translation', clean).pass, true)

    const missed = compare([], [side('DIV>P', '译文')])
    const verdict = judge('translation', missed)
    assert.equal(verdict.pass, false)
    assert.ok(verdict.failures.some((f) => f.includes('漏译')))
  })

  it('双语模式：措辞差异 ≤ 10%', () => {
    const ten = Array.from({ length: 10 }, (_, i) => side(`DIV>P${i}`, '译文', '原文'))
    const theirs = ten.map((item, i) =>
      i === 0 ? { ...item, translationText: '别的' } : item,
    )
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
  const translationResult = (side: 'ours' | 'original', english: number, chinese: number): CollectResult => {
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
    const d = dual([
      block(0, 'A>P', '甲'),
      block(1, 'B>P', '乙'),
      block(2, 'C>P', '丙'),
    ])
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
