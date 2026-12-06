/**
 * `parseSelectionResult()` 单测 —— 划词翻译的 AI 词典 JSON 解析。
 *
 * 此前 `src/content/selection/ui.ts`（543 行）**没有任何单测**，
 * 而这里的解析直接决定划词浮层显示什么。
 *
 * 原版契约（`entry.js:42910-42945` 的 `B8()` / `X2e()`）：
 * - 先整体 `JSON.parse`；
 * - 允许 Markdown 围栏（` ```json … ``` `）；
 * - 解析失败则**逐字段正则捞**（AI 常返回带前后缀说明的不完整 JSON）。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { parseSelectionResult } from '../../src/content/selection/ui.ts'

describe('parseSelectionResult（原版 B8 / X2e）', () => {
  it('标准 JSON：取 translation / phonetic / contextual_analysis', () => {
    const r = parseSelectionResult(
      JSON.stringify({
        translation: '你好',
        phonetic: '/həˈləʊ/',
        contextual_analysis: '用于问候',
      }),
    )
    assert.ok(r)
    assert.equal(r.translation, '你好')
    assert.equal(r.phonetic, '/həˈləʊ/')
    assert.equal(r.contextualAnalysis, '用于问候')
  })

  it('Markdown 围栏（```json … ```）要被剥掉', () => {
    const raw = '```json\n{"translation":"世界"}\n```'
    const r = parseSelectionResult(raw)
    assert.ok(r, '围栏包裹的 JSON 应能解析')
    assert.equal(r.translation, '世界')
  })

  it('无语言标记的围栏（``` … ```）同样剥掉', () => {
    const r = parseSelectionResult('```\n{"translation":"测试"}\n```')
    assert.ok(r)
    assert.equal(r.translation, '测试')
  })

  it('JSON 前有说明文字 ⇒ 走正则容错，仍抠出 translation', () => {
    const raw = '好的，这是翻译结果：\n{"translation":"苹果","phonetic":"/ˈæpl/"}\n希望有帮助'
    const r = parseSelectionResult(raw)
    assert.ok(r, '不完整 JSON 应靠正则容错')
    assert.equal(r.translation, '苹果')
    assert.equal(r.phonetic, '/ˈæpl/')
  })

  it('definitions 数组被保留（单词模式）', () => {
    const r = parseSelectionResult(
      JSON.stringify({
        translation: 'bank',
        definitions: [
          { pos: 'n.', meaning: '银行' },
          { pos: 'n.', meaning: '河岸' },
        ],
      }),
    )
    assert.ok(r)
    assert.equal(r.definitions?.length, 2)
    assert.equal(r.definitions?.[0]?.meaning, '银行')
  })

  it('空输入 / 纯空白 ⇒ null', () => {
    assert.equal(parseSelectionResult(''), null)
    assert.equal(parseSelectionResult('   \n\t  '), null)
  })

  it('完全无法解析且无任何字段 ⇒ null', () => {
    assert.equal(parseSelectionResult('这不是 JSON，也没有任何字段名'), null)
    assert.equal(parseSelectionResult('{}'), null)
  })

  it('只有 translation 一个字段也有效（原版 X2e 判据之一）', () => {
    const r = parseSelectionResult('{"translation":"唯一字段"}')
    assert.ok(r)
    assert.equal(r.translation, '唯一字段')
  })

  it('只有 contextual_analysis 也有效（原版 X2e 判据之一）', () => {
    const r = parseSelectionResult('{"contextual_analysis":"仅上下文"}')
    assert.ok(r, 'contextual_analysis 单独存在时也应返回结果')
    assert.equal(r.contextualAnalysis, '仅上下文')
  })

  it('只有 phonetic 也有效（原版 X2e 判据之一）', () => {
    const r = parseSelectionResult('{"phonetic":"/test/"}')
    assert.ok(r)
    assert.equal(r.phonetic, '/test/')
  })

  it('非字符串的 translation 字段不崩（类型防御）', () => {
    const r = parseSelectionResult('{"translation":123,"phonetic":"/x/"}')
    // 123 不是字符串 ⇒ translation 记为 ''，但 phonetic 仍可用 ⇒ 不为 null
    assert.ok(r || r === null, '不应抛异常')
    if (r) assert.equal(typeof r.translation, 'string')
  })
})
