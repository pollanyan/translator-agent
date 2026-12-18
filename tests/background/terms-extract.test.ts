import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  ARTICLE_TERM_LIMIT,
  buildArticleTermPrompt,
  parseExtractedTerms,
} from '../../src/background/terms-extract.ts'

describe('buildArticleTermPrompt（智能提取术语）', () => {
  it('把目标语言写进 system prompt，并把正文放进 user prompt', () => {
    const prompt = buildArticleTermPrompt('中文', 'Hello world')
    assert.match(prompt.systemPrompt, /into 中文/)
    assert.match(prompt.systemPrompt, new RegExp(`Maximum ${ARTICLE_TERM_LIMIT} terms`))
    assert.match(prompt.userPrompt, /Hello world/)
  })
})

describe('parseExtractedTerms（容错解析）', () => {
  it('解析裸 JSON / ```json 代码块，并支持 source/target 与 k/v', () => {
    assert.deepEqual(parseExtractedTerms('{"terms":[{"source":"A","target":"甲"}]}'), [
      { k: 'A', v: '甲' },
    ])
    assert.deepEqual(parseExtractedTerms('```json\n{"terms":[{"k":"B","v":"乙"}]}\n```'), [
      { k: 'B', v: '乙' },
    ])
  })

  it('跳过空值 / 超长 / 重复，并在上限处截断', () => {
    const list = [
      { source: '', target: '空' },
      { source: 'X'.repeat(61), target: '长' },
      { source: 'A', target: '甲' },
      { source: 'A', target: '再来' },
      ...Array.from({ length: 40 }, (_, i) => ({ source: `T${i}`, target: `t${i}` })),
    ]
    const out = parseExtractedTerms(JSON.stringify({ terms: list }))
    assert.equal(out.length, ARTICLE_TERM_LIMIT)
    assert.deepEqual(out[0], { k: 'A', v: '甲' })
    assert.equal(out.filter((item) => item.k === 'A').length, 1)
  })

  it('非 JSON / 异常输入返回空列表', () => {
    assert.deepEqual(parseExtractedTerms('no json'), [])
    assert.deepEqual(parseExtractedTerms('{bad json}'), [])
    assert.deepEqual(parseExtractedTerms('{"terms":[]}'), [])
  })
})
