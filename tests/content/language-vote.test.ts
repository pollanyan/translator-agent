/**
 * `tNe()` 候选投票 + `eNe()` 预处理：对原版插桩 golden 的逐字差分。
 *
 * 这是第三十五轮留下的**重新接线逐段 `from` 的前置条件**：
 * 「重新接线前必须先有 `tNe()` 的 golden 差分单测，确认 `auto` 段逐条对齐」。
 *
 * golden 来源：`tests/comparison/results/network/
 * original-bing-offline-p4snapshot-tnereal.json`（519 条 tneTrace +
 * 102 条 langTrace），精简夹具见同目录 `fixtures/tne-golden.json`。
 * 注意插桩把 `clean` 截到 220 字符，而 `len` 是真实长度 ⇒ 投票差分用
 * `len` 构造等长文本（`tNe` 只用到 `n.length > 20`），文本映射用 `clean`。
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import { stripDetectionLinks, voteDetectedLanguage } from '../../src/content/language-vote.ts'

interface TneRow {
  c: string[]
  strict: boolean
  len: number
  result: string
  clean: string
  cleanTruncated: boolean
}
interface LangRow {
  text: string
  pure?: string
  local: string
  from: string
}
const golden = JSON.parse(
  readFileSync(new URL('./fixtures/tne-golden.json', import.meta.url), 'utf8'),
) as { source: string; tneTrace: TneRow[]; langTrace: LangRow[] }

describe('tNe() 候选投票（对原版插桩 golden 逐字差分）', () => {
  it('519 条 tneTrace 的 result 全部一致（含 3 条单候选长文本分支）', () => {
    assert.equal(golden.tneTrace.length, 519)
    let mismatches = 0
    for (const [index, row] of golden.tneTrace.entries()) {
      // tNe 只用 cleanText.length > 20；构造等长占位文本即可逐字等价。
      const cleanText = 'a'.repeat(row.len)
      const actual = voteDetectedLanguage(row.c, row.strict, cleanText)
      if (actual !== row.result) {
        mismatches += 1
        if (mismatches <= 5) {
          console.error(
            `  #${index} c=${JSON.stringify(row.c)} len=${row.len} expect=${row.result} got=${actual}`,
          )
        }
      }
    }
    assert.equal(mismatches, 0, `tNe 差分不一致 ${mismatches} 条`)
  })

  it('单候选 + 文本 > 20 字符返回该候选，≤ 20 返回 auto（旧假设的 3 条例外）', () => {
    assert.equal(voteDetectedLanguage(['en', 'auto', 'auto'], false, 'a'.repeat(21)), 'en')
    assert.equal(voteDetectedLanguage(['en', 'auto', 'auto'], false, 'a'.repeat(20)), 'auto')
    assert.equal(voteDetectedLanguage(['hr', 'auto', 'en'], false, 'a'.repeat(100)), 'auto')
    // 两票 en ⇒ en；平票时先插入者（c[0]）赢但最高票仍为 1 ⇒ auto
    assert.equal(voteDetectedLanguage(['en', 'auto', 'en'], false, 'x'), 'en')
    assert.equal(voteDetectedLanguage(['hr', 'auto', 'en'], false, 'x'), 'auto')
    assert.equal(voteDetectedLanguage(['hr', 'auto', 'en'], true, 'x'), 'hr')
  })

  it('langTrace 102 段可由 clean 映射的段落，重算 local 逐条一致', () => {
    const byClean = new Map<string, TneRow>()
    for (const row of golden.tneTrace) {
      if (row.clean && !byClean.has(row.clean)) byClean.set(row.clean, row)
    }
    let matched = 0
    const mismatches: string[] = []
    for (const row of golden.langTrace) {
      const source = byClean.get(row.text) ?? byClean.get(row.text.trim())
      if (!source) continue
      matched += 1
      const actual = voteDetectedLanguage(source.c, source.strict, row.text)
      if (actual !== row.local)
        mismatches.push(`${row.text.slice(0, 40)}: ${actual} != ${row.local}`)
    }
    // 采集侧 tneTrace 只记录了参与检测的文本，不是每段都有条目；
    // 有映射的段必须 100% 一致，一条不符都说明投票链没复刻对。
    assert.ok(matched > 0, 'golden 里没有任何可映射段，夹具可能损坏')
    assert.deepEqual(mismatches, [])
    assert.equal(matched, 102, '按第三十七轮取证应为 102/102 可映射')
  })
})

describe('eNe() 检测文本预处理', () => {
  const cases: [string, string][] = [
    ['[Google](https://google.com) is a search engine', 'Google is a search engine'],
    ['<https://example.com> text', 'text'],
    ['visit https://example.com now', 'visit now'],
    ['mail me at <mailto:a@b.com> please', 'mail me at please'],
    ['bare www.example.com here', 'bare here'],
    ['a  b', 'a b'],
    ['a \n b', 'a\nb'],
    ['  padded  ', 'padded'],
  ]
  it('markdown / 尖括号 / 裸 URL / mailto / 空白压缩逐条对齐', () => {
    for (const [input, expected] of cases) {
      assert.equal(stripDetectionLinks(input), expected, `input=${JSON.stringify(input)}`)
    }
  })
})
