/**
 * 划词翻译 / 鼠标悬停翻译的**纯函数**覆盖（v0.0.82）。
 *
 * 覆盖三块不依赖 DOM 的核心逻辑：
 *  ① **单词判定**（原版 `u9()`，`content_main/entry.js:3467-3481`）：
 *     用 `Intl.Segmenter` 分词，`isWordLike` 段数 === 1 ⇒ 单词；
 *  ② **提示词组装**（原版 `R8()` / `I2e()` / `C2e()`，
 *     `entry.js:41999-42016` / `:41883-41900`）：
 *     四个占位符替换 + 末尾追加发音契约 + 语对覆盖优先级；
 *  ③ **服务解析**（原版 `l9()`，`entry.js:3420-3446`）：
 *     显式指定 / `inherit` 回落。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { isSingleWord } from '../../src/content/selection/word-detect.ts'
import {
  buildSelectionPrompts,
  pickPromptTemplate,
  phoneticNotation,
  pronunciationContract,
  type SelectionPrompts,
} from '../../src/content/selection/prompt.ts'
import { resolveSelectionService } from '../../src/content/selection/index.ts'
import { SELECTION_PROMPT, SELECTION_SYSTEM_PROMPT } from '../../src/shared/selection-prompts.ts'

describe('划词：单词判定（原版 u9()，entry.js:3467-3481）', () => {
  it('单个单词 ⇒ 是单词', () => {
    assert.equal(isSingleWord('en', 'hello'), true)
    assert.equal(isSingleWord('zh-CN', '你好'), true)
  })

  it('短语 / 句子 ⇒ 不是单词', () => {
    assert.equal(isSingleWord('en', 'hello world'), false)
    assert.equal(isSingleWord('en', 'This is a test sentence.'), false)
    // 标点不计入 word-like 段数 ⇒ 「Hello,」仍算单词。
    assert.equal(isSingleWord('en', 'Hello,'), true)
  })

  it('空文本 ⇒ 不是单词', () => {
    assert.equal(isSingleWord('en', '   '), false)
    assert.equal(isSingleWord('en', ''), false)
  })

  it('按**源语言**分词（不是固定英文）', () => {
    // `Intl.Segmenter` 对 CJK 按**词**切（不是按字）：
    // 「你好世界」⇒ 2 个 word-like 段 ⇒ 不是单词。
    assert.equal(isSingleWord('zh-CN', '你好世界'), false)
    // 单个中文词 ⇒ 是单词。
    assert.equal(isSingleWord('zh-CN', '你好'), true)
    // 日文按词切 ⇒ 多个假名词组不是单词。
    assert.equal(isSingleWord('ja', 'こんにちは'), true)
  })
})

describe('划词：提示词组装（原版 R8()/I2e()/C2e()）', () => {
  const prompts: SelectionPrompts = {
    selectionSystemPrompt: 'S:{{from}}->{{to}} ctx={{context_text}}',
    selectionPrompt: 'T:{{text}}',
    langOverrides: [{ id: 'en2zh-CN', selectionSystemPrompt: 'OVERRIDE' }],
  }

  it('四个占位符都被替换', () => {
    // 用**没有语对覆盖**的语言对（否则会命中 OVERRIDE 那条）。
    const built = buildSelectionPrompts(prompts, 'fr', 'zh-CN', 'bonjour', 'ctx text')
    assert.ok(built.systemPrompt.startsWith('S:fr->zh-CN ctx=ctx text'))
    assert.equal(built.userPrompt, 'T:bonjour')
    // 四个占位符都不应残留。
    assert.doesNotMatch(built.systemPrompt, /\{\{(from|to|text|context_text)\}\}/)
    assert.doesNotMatch(built.userPrompt, /\{\{(from|to|text|context_text)\}\}/)
  })

  it('systemPrompt 末尾追加发音契约（原版 C2e()）', () => {
    const built = buildSelectionPrompts(prompts, 'en', 'zh-CN', 'hello', '')
    assert.match(built.systemPrompt, /## Pronunciation Output Contract/)
    // 英文 ⇒ ipa
    assert.match(built.systemPrompt, /"phonetic_notation": "ipa"/)
  })

  it('语对覆盖优先于全局默认（原版 k2e() 的②级）', () => {
    assert.equal(pickPromptTemplate(prompts, 'selectionSystemPrompt', 'en', 'zh-CN'), 'OVERRIDE')
    // 未覆盖的语对 ⇒ 用全局默认
    assert.equal(
      pickPromptTemplate(prompts, 'selectionSystemPrompt', 'ja', 'zh-CN'),
      prompts.selectionSystemPrompt,
    )
    // 未覆盖的字段 ⇒ 用全局默认
    assert.equal(pickPromptTemplate(prompts, 'selectionPrompt', 'en', 'zh-CN'), 'T:{{text}}')
  })

  it('发音记号按源语言取（原版 S2e()，entry.js:41868-41876）', () => {
    assert.equal(phoneticNotation('zh-CN'), 'pinyin')
    assert.equal(phoneticNotation('zh'), 'pinyin')
    assert.equal(phoneticNotation('ZH-TW'), 'pinyin')
    assert.equal(phoneticNotation('ja'), 'kana')
    assert.equal(phoneticNotation('en'), 'ipa')
    assert.match(pronunciationContract('zh-CN'), /"phonetic_notation": "pinyin"/)
  })

  it('出厂提示词是原版逐字内容', () => {
    assert.match(SELECTION_SYSTEM_PROMPT, /# Role Definition/)
    assert.match(SELECTION_SYSTEM_PROMPT, /\{\{from\}\}/)
    assert.match(SELECTION_SYSTEM_PROMPT, /\{\{context_text\}\}/)
    assert.equal(SELECTION_PROMPT, '[Content to Translate]:\n"{{text}}"')
  })
})

describe('划词：服务解析（原版 l9()，entry.js:3420-3446）', () => {
  it('显式指定 ⇒ 用它', () => {
    assert.equal(resolveSelectionService('deepseek', 'bing'), 'deepseek')
  })

  it('inherit / auto ⇒ 回落到网页翻译服务', () => {
    assert.equal(resolveSelectionService('inherit', 'bing'), 'bing')
    assert.equal(resolveSelectionService('auto', 'bing'), 'bing')
  })
})
