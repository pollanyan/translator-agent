#!/usr/bin/env node
/**
 * 生成 AI 服务的 **分语言提示词覆盖表**（原版 `langOverrides`）。
 *
 * 证据：原版 `translationServices.ai.langOverrides.add_v.[1.17.2]`
 * （`recovery-v1.36.5-unpack/original-1365/default_config.json`）。
 *
 * 为什么要有这张表：原版按 `${源语言}2${目标语言}` **逐对**换提示词
 * （`F3()`：`["auto", sourceLanguage].includes(u) && ["auto", targetLanguage].includes(c)`
 * ⇒ `auto2zh-CN` 命中「英文 → 简体中文」等场景）。
 * 实测（2026-11-22，真实 MiniMax + 原版插件抓包）：原版发给 MiniMax 的
 * 用户提示词是 **「翻译为简体中文：」**（`auto2zh-CN` 那条），
 * 而本项目此前恒用通用提示词「Translate to {{to}}:」⇒ 请求体与原版不一致。
 *
 * ⚠️ **本脚本是「一次性代码生成」**：生成结果提交进 `src/`，
 * 由 `npm run verify:config` 的逐字比对守住（与站点规则同一思路）。
 *
 * 用法：node scripts/gen-ai-lang-overrides.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CONFIG = join(root, 'recovery-v1.36.5-unpack', 'original-1365', 'default_config.json')
const OUT = join(root, 'src', 'shared', 'schema', 'ai-lang-overrides-data.ts')

const config = JSON.parse(readFileSync(CONFIG, 'utf8'))
const ai = config.translationServices.ai
const key = Object.keys(ai).find((k) => k.startsWith('langOverrides'))
if (!key) throw new Error('原版配置里没有 langOverrides')
const entries = ai[key]

/** JSON 字符串 → TS 字面量（保持可读 + 逐字）。 */
const lit = (value) => JSON.stringify(value)

const lines = []
lines.push('/**')
lines.push(' * AI 服务的**分语言提示词覆盖表**（原版 `langOverrides`，**逐字**）。')
lines.push(' *')
lines.push(' * ⚠️ **本文件由 `scripts/gen-ai-lang-overrides.mjs` 生成，请勿手改**。')
lines.push(' * 证据：原版 `translationServices.ai.langOverrides.add_v.[1.17.2]`')
lines.push(' *（`recovery-v1.36.5-unpack/original-1365/default_config.json`）。')
lines.push(' *')
lines.push(' * 匹配规则（原版 `F3()`，`background.js` @986780 附近）：')
lines.push(' * 覆盖项 id = `${源语言}2${目标语言}`，其中 `auto` 匹配任意语言；')
lines.push(' * `extends` 指向的覆盖项**先**合并、自身**后**合并。')
lines.push(' */')
lines.push('')
lines.push('/** 一条分语言提示词覆盖项（原版 `langOverrides[]` 的元素）。 */')
lines.push('export interface AiLangOverride {')
lines.push('  /** 覆盖项 id：`${源语言}2${目标语言}`。 */')
lines.push('  id: string')
lines.push('  /** 继承的覆盖项 id（原版 `extends`）。 */')
lines.push('  extends?: string')
lines.push('  /** 批量任务的系统提示词（原版 `aiBatch.taskSystemPrompt`）。 */')
lines.push('  taskSystemPrompt?: string')
lines.push('  /** 批量任务的用户提示词（原版 `aiBatch.userPrompt`）。 */')
lines.push('  userPrompt?: string')
lines.push('  /** 非批量路径的系统提示词（原版 `systemPrompt`）。 */')
lines.push('  systemPrompt?: string')
lines.push('  /** 非批量路径的用户提示词（原版 `prompt`）。 */')
lines.push('  prompt?: string')
lines.push('}')
lines.push('')
lines.push(
  '/** 原版 `translationServices.ai.langOverrides`（逐字，' + entries.length + ' 条）。 */',
)
lines.push('export const AI_LANG_OVERRIDES: readonly AiLangOverride[] = [')
for (const entry of entries) {
  lines.push('  {')
  lines.push(`    id: ${lit(entry.id)},`)
  if (entry.extends) lines.push(`    extends: ${lit(entry.extends)},`)
  if (entry.aiBatch?.taskSystemPrompt !== undefined) {
    lines.push(`    taskSystemPrompt: ${lit(entry.aiBatch.taskSystemPrompt)},`)
  }
  if (entry.aiBatch?.userPrompt !== undefined) {
    lines.push(`    userPrompt: ${lit(entry.aiBatch.userPrompt)},`)
  }
  if (entry.systemPrompt !== undefined) lines.push(`    systemPrompt: ${lit(entry.systemPrompt)},`)
  if (entry.prompt !== undefined) lines.push(`    prompt: ${lit(entry.prompt)},`)
  lines.push('  },')
}
lines.push(']')
lines.push('')

writeFileSync(OUT, lines.join('\n'))
console.log(`[gen-ai-lang-overrides] ${entries.length} 条 → ${OUT}`)
