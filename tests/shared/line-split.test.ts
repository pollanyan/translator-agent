/**
 * 按行分片（F-041 / F-051 · 批次层「按行分片」那一层）。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/mK_2.js:9739-9809
 *       （按行分片）、97773-17820（译文侧按分片序号合并）
 * 抓包实证：tests/comparison/results/network/original-google-offline.json
 *   原版 114 个请求 item **无一含 `\n`**；
 *   同一段原文原版拆成 **3 个独立 item**，我方旧实现是 **1 个含 `\n` 的 item**。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  assembleTranslatedSentence,
  createPartAccumulator,
  mergeTranslatedParts,
  splitSentenceParts,
} from '../../src/shared/batching.ts'

describe('splitSentenceParts', () => {
  it('无换行的句子 ⇒ 1 个分片，行为与接线前完全一致（零回归基线）', () => {
    const parts = splitSentenceParts([{ text: 'hello world' }], 1800)
    assert.equal(parts.length, 1)
    assert.equal(parts[0].text, 'hello world')
    assert.equal(parts[0].prefix, '')
    assert.equal(parts[0].suffix, '')
    assert.equal(parts[0].index, 0)
    assert.equal(parts[0].partIndex, 0)
    assert.equal(parts[0].sentenceTotalParts, 1)
  })

  it('两处换行 ⇒ 3 个分片（抓包实证的 P1 index-0 段）', () => {
    const text =
      'Many of the examples in this manual, even those entered at the interactive\n' +
      'prompt, include comments.  Comments in Python start with the hash character,\n' +
      '<c0><c1>#</c1></c0>, and extend to the end of the physical line.'
    const parts = splitSentenceParts([{ text }], 1800)
    assert.equal(parts.length, 3)
    assert.equal(
      parts[0].text,
      'Many of the examples in this manual, even those entered at the interactive',
    )
    assert.equal(
      parts[1].text,
      'prompt, include comments.  Comments in Python start with the hash character,',
    )
    assert.equal(parts[2].text, '<c0><c1>#</c1></c0>, and extend to the end of the physical line.')
  })

  it('发给引擎的每个分片都不含换行（抓包口径的硬判据）', () => {
    const text = 'line one\nline two\nline three'
    const parts = splitSentenceParts([{ text }], 1800)
    for (const part of parts) {
      assert.equal(part.text.includes('\n'), false, '分片文本不得含换行')
    }
  })

  it('行间换行保留在后缀里（换行位置与原文一致）', () => {
    const parts = splitSentenceParts([{ text: 'a\nb\nc' }], 1800)
    assert.equal(parts[0].suffix, '\n')
    assert.equal(parts[1].suffix, '\n')
    assert.equal(parts[2].suffix, '')
  })

  it('CRLF（\\r\\n）也按行拆（原版 `split(/\\r?\\n/)`）', () => {
    const parts = splitSentenceParts([{ text: 'a\r\nb' }], 1800)
    assert.equal(parts.length, 2)
    assert.equal(parts[0].text, 'a')
    assert.equal(parts[1].text, 'b')
    // 原版后缀追加的是 `\n`（不是 `\r\n`）—— 照抄。
    assert.equal(parts[0].suffix, '\n')
  })

  it('空行不产分片，换行累加到前一个分片的后缀', () => {
    const parts = splitSentenceParts([{ text: 'a\n\nb' }], 1800)
    assert.equal(parts.length, 2)
    assert.equal(parts[0].text, 'a')
    assert.equal(parts[0].suffix, '\n\n')
    assert.equal(parts[1].text, 'b')
  })

  it('首行空 ⇒ 换行累加进前缀（原版 `prefix += "\\n"`）', () => {
    const parts = splitSentenceParts([{ text: '\na' }], 1800)
    assert.equal(parts.length, 1)
    assert.equal(parts[0].text, 'a')
    assert.equal(parts[0].prefix, '\n')
  })

  it('多个句子：index 各自独立，partIndex 在句内从 0 起', () => {
    const parts = splitSentenceParts([{ text: 'a\nb' }, { text: 'c' }], 1800)
    assert.equal(parts.length, 3)
    assert.equal(parts[0].index, 0)
    assert.equal(parts[0].partIndex, 0)
    assert.equal(parts[1].index, 0)
    assert.equal(parts[1].partIndex, 1)
    assert.equal(parts[2].index, 1)
    assert.equal(parts[2].partIndex, 0)
  })

  it('分片总数最终统一覆盖（原版收尾遍历）', () => {
    const parts = splitSentenceParts([{ text: 'a\nb\nc' }, { text: 'd' }], 1800)
    for (const part of parts) {
      const expected = part.index === 0 ? 3 : 1
      assert.equal(part.sentenceTotalParts, expected)
    }
  })

  it('超长行会被细分（长行分支存在；出厂不触发但不能缺）', () => {
    // 原版句法切分器的**无标点回退**（`jV.js:993-1027`）：逐词累加，
    // 累加后超上限就断开 ⇒ 含空白的超长行会被切开。
    const long = 'word '.repeat(40).trim()
    const parts = splitSentenceParts([{ text: long }], 50)
    assert.ok(parts.length > 1, '超长行必须被切成多片')
    for (const part of parts) {
      assert.equal(part.text.length <= 50, true, '每片不超过上限')
    }
  })

  it('单个超长词（无空白）**不被切开** —— 原版行为，照抄不修', () => {
    // 原版 `jV.js:1006-1010`：单个词本身就超上限 ⇒ 单独成片（不切）。
    const long = 'x'.repeat(50)
    const parts = splitSentenceParts([{ text: long }], 10)
    assert.equal(parts.length, 1)
    assert.equal(parts[0].text, long)
  })

  it('空数组 ⇒ 空结果', () => {
    assert.deepEqual(splitSentenceParts([], 1800), [])
  })

  it('整段为空字符串 ⇒ 不产分片', () => {
    assert.deepEqual(splitSentenceParts([{ text: '' }], 1800), [])
  })
})

describe('mergeTranslatedParts', () => {
  it('按分片序号合并（顺序不依赖到达顺序）', () => {
    const parts = splitSentenceParts([{ text: 'a\nb\nc' }], 1800)
    const merged = mergeTranslatedParts(parts, ['甲', '乙', '丙'])
    assert.equal(merged, '甲乙丙')
  })

  it('缺任一分片 ⇒ 返回 null（原版等齐才回调）', () => {
    const parts = splitSentenceParts([{ text: 'a\nb\nc' }], 1800)
    assert.equal(mergeTranslatedParts(parts, ['甲', '乙']), null)
  })
})

describe('createPartAccumulator', () => {
  it('未到齐 ⇒ 不出译文（原版 `rh()` 的 `a === o.sentenceTotalParts` 判定）', () => {
    const parts = splitSentenceParts([{ text: 'a\nb\nc' }], 1800)
    const acc = createPartAccumulator()
    acc.accept(parts[0], '甲')
    assert.equal(acc.complete(parts[0].index), false)
    assert.equal(acc.take(parts[0].index), null)
  })

  it('到齐 ⇒ 合并前缀 + 译文 + 后缀（换行位置与原文一致）', () => {
    const parts = splitSentenceParts([{ text: 'a\nb\nc' }], 1800)
    const acc = createPartAccumulator()
    for (const part of parts) acc.accept(part, part.text.toUpperCase())
    assert.equal(acc.complete(parts[0].index), true)
    assert.equal(acc.take(parts[0].index), 'A\nB\nC')
  })

  it('**跨批次**到齐也能合并（批次边界切在句子中间）', () => {
    // 原版 `multipleTranslate()`（qn.js:131-147）的状态表 `let s = []`
    // 传给**每一批** ⇒ 分片落在不同批次也能合并。
    // ⚠️ 若按批合并，这一句永远等不齐 ⇒ 整句漏译。
    const parts = splitSentenceParts([{ text: 'a\nb' }], 1800)
    const acc = createPartAccumulator()
    // 第 1 批：只有第 0 片
    acc.accept(parts[0], '甲')
    assert.equal(acc.complete(parts[0].index), false)
    // 第 2 批：第 1 片到达 ⇒ 到齐
    acc.accept(parts[1], '乙')
    assert.equal(acc.complete(parts[0].index), true)
    assert.equal(acc.take(parts[0].index), '甲\n乙')
  })

  it('取走后状态被清除 ⇒ 不会重复渲染同一句', () => {
    const parts = splitSentenceParts([{ text: 'a\nb' }], 1800)
    const acc = createPartAccumulator()
    for (const part of parts) acc.accept(part, part.text)
    assert.equal(acc.take(parts[0].index), 'a\nb')
    assert.equal(acc.complete(parts[0].index), false)
    assert.equal(acc.take(parts[0].index), null)
  })

  it('某片失败 ⇒ 整句作废，后续分片被忽略（原版 `hasError`）', () => {
    const parts = splitSentenceParts([{ text: 'a\nb' }], 1800)
    const acc = createPartAccumulator()
    acc.fail(parts[0].index)
    assert.equal(acc.failed(parts[0].index), true)
    // 失败后到达的分片被忽略（原版 `if (e[t].hasError) return;`）
    acc.accept(parts[0], '甲')
    acc.accept(parts[1], '乙')
    assert.equal(acc.complete(parts[0].index), false)
    assert.equal(acc.take(parts[0].index), null)
  })

  it('多个原句互不干扰（槽位按 `index` 隔离）', () => {
    const parts = splitSentenceParts([{ text: 'a\nb' }, { text: 'c' }], 1800)
    const acc = createPartAccumulator()
    acc.accept(parts[0], '甲')
    acc.accept(parts[2], '丙')
    assert.equal(acc.complete(parts[0].index), false)
    assert.equal(acc.complete(parts[2].index), true)
    assert.equal(acc.take(parts[2].index), '丙')
  })
})

describe('assembleTranslatedSentence', () => {
  it('前缀 + 译文 + 后缀逐片拼回 ⇒ 换行位置与原文一致', () => {
    const parts = splitSentenceParts([{ text: 'a\nb\nc' }], 1800)
    const assembled = assembleTranslatedSentence(parts, ['甲', '乙', '丙'])
    assert.equal(assembled, '甲\n乙\n丙')
  })

  it('DOM 不拆：合并结果仍是**一个**文本（无 <br>、无额外换行）', () => {
    const parts = splitSentenceParts([{ text: 'first line\nsecond line' }], 1800)
    const assembled = assembleTranslatedSentence(parts, ['第一行', '第二行'])
    assert.equal(assembled, '第一行\n第二行')
    assert.equal(assembled.includes('<br'), false)
  })

  it('原文的换行数与译文的换行数一致', () => {
    const original = 'a\nb\nc\nd'
    const parts = splitSentenceParts([{ text: original }], 1800)
    const assembled = assembleTranslatedSentence(parts, ['1', '2', '3', '4'])
    assert.equal(assembled, '1\n2\n3\n4')
    assert.equal(
      (assembled ?? '').split('\n').length,
      original.split('\n').length,
      '译文与原文的行数必须一致',
    )
  })
})
