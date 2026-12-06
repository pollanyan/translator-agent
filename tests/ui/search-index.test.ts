/**
 * 设置页全局搜索的索引与匹配（`src/ui/options-modern/search-index.ts`，121 行，此前零覆盖）。
 *
 * 逐行复刻原版 v1.35.4（模块头列了 4 个符号的坐标）：
 * - `fL(e)` @4547012 —— 归一化
 * - `$xt(e,t)` @4547834 —— 单条打分（**rank 0/5/10/20/30/40/50/60 的顺序与权重**）
 * - `NPe(e,t,n=20)` @4548062 —— 过滤 + 排序 + 截断
 *
 * 本文件钉的是**打分优先级**（原版最容易抄错的地方：8 个分支的顺序）。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  normalizeQuery,
  rankEntry,
  searchEntries,
  type SearchEntry,
} from '../../src/ui/options-modern/search-index.ts'

/** 造一条 entry。 */
function entry(partial: Partial<SearchEntry> & { id: string; label: string }): SearchEntry {
  return { kind: 'setting', pageLabel: '', ...partial } as SearchEntry
}

describe('normalizeQuery（原版 fL @4547012）', () => {
  it('去空白 / 标点 / 符号 + 小写', () => {
    // 「翻译 服务」/「翻译-服务」都应归一成「翻译服务」
    assert.equal(normalizeQuery('翻译 服务'), '翻译服务')
    assert.equal(normalizeQuery('翻译-服务'), '翻译服务')
    assert.equal(normalizeQuery('Translation Service!'), 'translationservice')
  })

  it('NFKC 归一（全角 → 半角）', () => {
    assert.equal(normalizeQuery('ＡＢＣ'), 'abc')
    assert.equal(normalizeQuery('１２３'), '123')
  })

  it('全是标点 ⇒ 空串', () => {
    assert.equal(normalizeQuery('---'), '')
    assert.equal(normalizeQuery('!!!'), '')
  })
})

describe('rankEntry（原版 $xt @4547834，8 个分支的顺序）', () => {
  it('page + label 全等 ⇒ 0', () => {
    const e = entry({ kind: 'page', id: 'page:general', label: '基本设置' })
    assert.equal(rankEntry(e, '基本设置'), 0)
  })

  it('setting + pageLabel 全等 ⇒ 5', () => {
    const e = entry({ id: 'x', label: '完全不同的标签', pageLabel: '基本设置' })
    assert.equal(rankEntry(e, '基本设置'), 5)
  })

  it('label 全等 ⇒ 10', () => {
    const e = entry({ id: 'x', label: '翻译服务' })
    assert.equal(rankEntry(e, '翻译服务'), 10)
  })

  it('label 前缀 ⇒ 20', () => {
    const e = entry({ id: 'x', label: '翻译服务设置' })
    assert.equal(rankEntry(e, '翻译'), 20)
  })

  it('label 包含（非前缀）⇒ 30', () => {
    const e = entry({ id: 'x', label: '我的翻译服务' })
    assert.equal(rankEntry(e, '翻译'), 30)
  })

  it('pageLabel 前缀 ⇒ 40', () => {
    const e = entry({ id: 'x', label: 'zzz', pageLabel: '翻译相关页' })
    assert.equal(rankEntry(e, '翻译'), 40)
  })

  it('pageLabel 包含 ⇒ 50', () => {
    const e = entry({ id: 'x', label: 'zzz', pageLabel: '关于翻译的页面' })
    assert.equal(rankEntry(e, '翻译'), 50)
  })

  it('id 包含 ⇒ 60', () => {
    const e = entry({ id: 'general.translation-service', label: 'zzz' })
    assert.equal(rankEntry(e, 'translation'), 60)
  })

  it('全不命中 ⇒ null', () => {
    assert.equal(rankEntry(entry({ id: 'a', label: 'b' }), 'zzz'), null)
  })

  it('优先级：page+label 全等(0) 胜过 label 全等(10)', () => {
    const page = entry({ kind: 'page', id: 'p', label: '基本设置' })
    const setting = entry({ id: 's', label: '基本设置' })
    assert.ok(rankEntry(page, '基本设置')! < rankEntry(setting, '基本设置')!)
  })

  it('优先级：label 全等(10) 胜过 label 前缀(20)', () => {
    const exact = entry({ id: 'a', label: '翻译' })
    const prefix = entry({ id: 'b', label: '翻译服务' })
    assert.ok(rankEntry(exact, '翻译')! < rankEntry(prefix, '翻译')!)
  })
})

describe('searchEntries（原版 NPe @4548062）', () => {
  const entries: SearchEntry[] = [
    entry({ kind: 'page', id: 'page:general', label: '基本设置' }),
    entry({ id: 'general.target-language', label: '默认目标语言', pageLabel: '基本设置' }),
    entry({ id: 'general.interface-language', label: '界面语言', pageLabel: '基本设置' }),
    entry({ id: 'x', label: '翻译服务', pageLabel: '服务' }),
  ]

  it('空查询 ⇒ 空数组（不是全部）', () => {
    assert.deepEqual(searchEntries(entries, ''), [])
    assert.deepEqual(searchEntries(entries, '   '), [], '纯空白归一后为空 ⇒ 也返回空')
  })

  it('按 rank 升序，同 rank 按原索引顺序（稳定）', () => {
    const out = searchEntries(entries, '基本设置')
    // page 条目 label 全等 ⇒ rank 0，应排第一
    assert.equal(out[0].id, 'page:general')
    // 其余按 pageLabel 全等(5) 排
    assert.equal(out[1].id, 'general.target-language', '同 rank 时保持原索引顺序')
    assert.equal(out[2].id, 'general.interface-language')
  })

  it('默认截断 20 条', () => {
    const many: SearchEntry[] = Array.from({ length: 50 }, (_, i) =>
      entry({ id: `e${i}`, label: `翻译${i}` }),
    )
    assert.equal(searchEntries(many, '翻译').length, 20, '默认上限 20')
    assert.equal(searchEntries(many, '翻译', 5).length, 5, 'limit 可覆盖')
  })

  it('归一化后匹配：带空格/连字符的查询也能命中', () => {
    const out = searchEntries(entries, '翻译-服务')
    assert.ok(
      out.some((e) => e.id === 'x'),
      `「翻译-服务」应命中「翻译服务」，实际：${out.map((e) => e.id).join(',')}`,
    )
  })

  it('无命中 ⇒ 空数组', () => {
    assert.deepEqual(searchEntries(entries, 'zzzzzz'), [])
  })
})
