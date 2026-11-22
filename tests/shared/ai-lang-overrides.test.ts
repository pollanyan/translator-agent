/**
 * AI 服务的**分语言提示词**（原版 `langOverrides`，2026-11-22）。
 *
 * 证据：真实 MiniMax + **原版插件**抓包（`tools/ab-original-vs-ours-minimax.mjs`）
 * —— 原版发给 MiniMax 的用户提示词是 **「翻译为简体中文：」**（`auto2zh-CN` 那条），
 * 而本项目此前恒用通用提示词「Translate to {{to}}:」⇒ 请求体与原版不一致。
 *
 * 原版匹配规则：`F3(e, t, r)`（`background.js`）
 * —— 覆盖项 id = `${源语言}2${目标语言}`，`auto` 匹配任意语言；
 * 命中多条时按表内顺序依次合并，`extends` 指向的**先**合并、自身**后**合并。
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  applyLangOverrides,
  resolveAiLangPrompts,
} from '../../src/shared/schema/ai-lang-overrides.ts'
import { AI_LANG_OVERRIDES } from '../../src/shared/schema/ai-lang-overrides-data.ts'

describe('resolveAiLangPrompts（原版 F3 的匹配）', () => {
  it('auto → zh-CN 命中 `auto2zh-CN`：用户提示词 = 「翻译为简体中文：」', () => {
    const prompts = resolveAiLangPrompts({ sourceLanguage: 'auto', targetLanguage: 'zh-CN' })
    assert.ok(prompts)
    assert.equal(prompts.userPrompt, '翻译为简体中文：\n\n{{text}}')
    assert.match(prompts.taskSystemPrompt ?? '', /^你是专业的简体中文母语译者/)
  })

  it('en → zh-CN 同样命中 `auto2zh-CN`（`auto` 匹配任意源语言）', () => {
    const prompts = resolveAiLangPrompts({ sourceLanguage: 'en', targetLanguage: 'zh-CN' })
    assert.equal(prompts?.userPrompt, '翻译为简体中文：\n\n{{text}}')
  })

  it('auto → en / ja / ko 各命中自己的覆盖项', () => {
    assert.equal(
      resolveAiLangPrompts({ sourceLanguage: 'auto', targetLanguage: 'en' })?.userPrompt,
      'Translate to English:\n\n{{text}}',
    )
    assert.equal(
      resolveAiLangPrompts({ sourceLanguage: 'auto', targetLanguage: 'ja' })?.userPrompt,
      '日本語に翻訳してください：\n\n{{text}}',
    )
    assert.equal(
      resolveAiLangPrompts({ sourceLanguage: 'auto', targetLanguage: 'ko' })?.userPrompt,
      '한국어로 번역하세요:\n\n{{text}}',
    )
  })

  it('没有覆盖项的目标语言 ⇒ 返回 null（用通用提示词）', () => {
    assert.equal(resolveAiLangPrompts({ sourceLanguage: 'auto', targetLanguage: 'de' }), null)
  })

  it('覆盖项表逐字来自原版配置（12 条，id 齐全）', () => {
    assert.equal(AI_LANG_OVERRIDES.length, 12)
    assert.deepEqual(
      AI_LANG_OVERRIDES.map((e) => e.id),
      [
        'auto2zh-CN',
        'auto2zh-TW',
        'auto2en',
        'auto2ja',
        'auto2ko',
        'auto2ru',
        'auto2fr',
        'auto2es',
        'auto2pt',
        'auto2zh-CN-NE',
        'wyw2zh-CN',
        'auto2wyw',
      ],
    )
  })
})

describe('applyLangOverrides（把覆盖项套进服务配置）', () => {
  const base = {
    extends: 'ai',
    systemPrompt: 'GENERIC-SYS',
    prompt: 'GENERIC-USR',
    aiBatch: {
      mode: 'recommended' as const,
      taskSystemPrompt: 'GENERIC-TASK',
      userPrompt: 'GENERIC-TASK-USR',
      itemsPerRequest: 8,
    },
  }

  it('命中时覆盖 aiBatch 的两个提示词（浅合并，其余字段保留）', () => {
    const next = applyLangOverrides(base, { sourceLanguage: 'auto', targetLanguage: 'zh-CN' })
    assert.match(next.aiBatch.taskSystemPrompt ?? '', /^你是专业的简体中文母语译者/)
    assert.equal(next.aiBatch.userPrompt, '翻译为简体中文：\n\n{{text}}')
    assert.equal(next.aiBatch.mode, 'recommended', '未覆盖的字段保留')
    assert.equal(next.aiBatch.itemsPerRequest, 8)
  })

  it('同时覆盖非批量路径的 systemPrompt / prompt（原版 F3 是整体覆盖）', () => {
    const next = applyLangOverrides(base, { sourceLanguage: 'auto', targetLanguage: 'zh-CN' })
    assert.match(next.systemPrompt ?? '', /^你是一个专业的简体中文母语译者/)
    assert.equal(next.prompt, '翻译为简体中文（仅输出译文内容）：\n\n{{text}}')
  })

  it('未命中时原样返回（不改引用）', () => {
    const next = applyLangOverrides(base, { sourceLanguage: 'auto', targetLanguage: 'de' })
    assert.equal(next, base)
  })

  it('`extends` 的覆盖项先合、自身后合（自身优先）', () => {
    // `auto2zh-CN-NE` 的 extends 指向 `auto2zh-CN` ⇒ 命中 auto2zh-CN-NE 时
    // 先取 auto2zh-CN 的值、再被自身的值覆盖。
    const overrides = [
      { id: 'auto2zh-CN', userPrompt: 'PARENT' },
      { id: 'auto2zh-CN-NE', extends: 'auto2zh-CN', userPrompt: 'CHILD' },
    ]
    const next = applyLangOverrides(
      { extends: 'ai', aiBatch: { userPrompt: 'BASE' } },
      { sourceLanguage: 'auto', targetLanguage: 'zh-CN-NE' },
      overrides,
    )
    assert.equal(next.aiBatch.userPrompt, 'CHILD')
  })
})
