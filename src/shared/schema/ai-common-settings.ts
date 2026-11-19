/**
 * AI 通用设置 schema。
 *
 * 证据：recovery-v1.34.4-unpack/original-default-config.json → `translationServices.ai`
 * 参见 docs/delivery/DESIGN.md §4.5、SPEC §4.5。
 *
 * **提示词原文逐字保留**（SPEC §4.5 / §4.6）——
 * 配置保真度校验脚本会做字节级比对。
 */

import { z } from 'zod'

/**
 * 原版 `ai.systemPrompt` 原文。
 * 证据：default_config.json → translationServices.ai.systemPrompt
 */
export const AI_SYSTEM_PROMPT = `You are a professional {{to}} native translator who needs to fluently translate text into {{to}}.

## Translation Rules
1. Output only the translated content, without explanations or additional content (such as "Here's the translation:" or "Translation as follows:")
2. The returned translation must maintain exactly the same number of paragraphs and format as the original text
3. If the text contains HTML tags, consider where the tags should be placed in the translation while maintaining fluency
4. For content that should not be translated (such as proper nouns, code, etc.), keep the original text.
5. If input contains %%, use %% in your output, if input has no %%, don't use %% in your output{{title_prompt}}{{summary_prompt}}{{terms_prompt}}

## OUTPUT FORMAT:
- **Single paragraph input** → Output translation directly (no separators, no extra text)
- **Multi-paragraph input** → Use %% as paragraph separator between translations

## Examples
### Multi-paragraph Input:
Paragraph A

%%

Paragraph B

%%

Paragraph C

%%

Paragraph D

### Multi-paragraph Output:
Translation A

%%

Translation B

%%

Translation C

%%

Translation D

### Single paragraph Input:
Single paragraph content

### Single paragraph Output:
Direct translation without separators

{{imt_style_guide}}`

/**
 * 原版 `ai.multipleSystemPrompt` 原文。
 */
export const AI_MULTIPLE_SYSTEM_PROMPT = `You are a professional {{to}} native translator who needs to fluently translate text into {{to}}.

## Translation Rules
1. Output only the translated content, without explanations or additional content (such as "Here's the translation:" or "Translation as follows:")
2. The returned translation must maintain exactly the same number of paragraphs and format as the original text
3. If the text contains HTML tags, consider where the tags should be placed in the translation while maintaining fluency
4. For content that should not be translated (such as proper nouns, code, etc.), keep the original text{{title_prompt}}{{summary_prompt}}{{terms_prompt}}

## Input-Output Format Examples

### Input Example:
Paragraph A

%%

Paragraph B

%%

Paragraph C

%%

Paragraph D

### Output Example:
Translation A

%%

Translation B

%%

Translation C

%%

Translation D

{{imt_style_guide}}`

/** 原版 `ai.prompt` 原文。 */
export const AI_PROMPT = 'Translate to {{to}} (output translation only):\n\n{{text}}'

/** 原版 `ai.multiplePrompt` 原文。 */
export const AI_MULTIPLE_PROMPT = 'Translate to {{to}}:\n\n{{text}}'

/** 原版 `ai.subtitlePrompt` 原文。 */
export const AI_SUBTITLE_PROMPT = 'Translate to {{to}}:\n\n{{text}}'

/**
 * AI 批量翻译通用设置。
 *
 * 对应原版 `translationServices.ai.aiBatch`。
 *
 * 2026-11-18（v0.0.33，默认值全面对齐原插件）：原版 default_config.json 里
 * raw mode=custom，但**运行时有效默认是 recommended**——SDK `Ic(e)=pn(e)??"recommended"`
 * （entry.js:10954），且灰度 `versionNumber>13301 && abTagNumber<10` 覆盖约 90% 用户
 * 注入 recommended（original-default-config.json advanceMergeConfig）。原插件实际
 * 截图即「增强模式」。本项目此前 schema default='custom' 导致每批 4 段、翻译明显
 * 慢于原版（用户 MiniMax 实测）⇒ 改为 recommended，与原版有效默认一致。
 *
 * 2026-11-19（v0.0.38，每批条数 8→16）：**用户自建自定义 AI 服务**在原版里
 * 是「最小配置」——options `onAddCustomService`（entry.js:1159878）只写
 * `{type, extends, group, name}`，**不含 `aiBatch`** ⇒ 原版运行时的每批条数
 * 走 `iZ()` 的兜底：`li(a?.itemsPerRequest) ?? 16`（background/entry.js:781900）
 * / `iBe()` 同值（content_main/mK_2.js:562018）。`default_config.json` 里的
 * `aiBatch.itemsPerRequest=8` 只适用于**内置 ai 服务**，不是用户自建服务。
 * 本项目此前对所有 AI 服务一律套 8 ⇒ 请求数翻倍（用户 MiniMax 实测 20s→35s）。
 * ⇒ 出厂默认改为 16，与原版自建服务有效默认一致。
 */
export const aiBatchSettingsSchema = z.looseObject({
  /**
   * 批量模式。默认 recommended（对齐原版运行时有效默认）。
   * - `recommended`：取 `itemsPerRequest`（原版自建服务有效默认 16），上限
   *   `itemsPerRequestLimit`=32，单请求上限 = 批段数 × `textLengthPerItem`；
   *   走 list 协议 + 术语校验
   * - `custom`：每批段数取服务级 `maxTextGroupLengthPerRequest`（AI 服务为 4）
   */
  mode: z.enum(['custom', 'recommended']).default('recommended'),
  /** 每批条数（仅 recommended 生效）。原版自建服务 `iZ()` 兜底 16。 */
  itemsPerRequest: z.number().int().min(1).max(32).default(16),
  /** 字幕每批条数（仅 recommended 生效）。原版 `iZ()` 兜底 12（非字幕 16）。 */
  itemsPerRequestForSubtitle: z.number().int().min(1).max(32).default(12),
  /** 每批条数上限（仅 recommended 生效）。原版 32。 */
  itemsPerRequestLimit: z.number().int().min(1).max(32).default(32),
  /** 单条文本长度（仅 recommended 用于算单请求上限）。原版 200。 */
  textLengthPerItem: z.number().int().min(1).default(200),
  /** 缺内容的恢复策略。原版 `budgeted_fallback`。 */
  recoveryPolicy: z.enum(['none', 'budgeted_fallback']).default('budgeted_fallback'),
  /** 恢复请求的最大次数。原版 2。 */
  maxRecoveryNodeRequests: z.number().int().min(0).default(2),
})

export type AiBatchSettings = z.infer<typeof aiBatchSettingsSchema>

/**
 * AI 通用设置。
 *
 * 对应 SPEC §4.5 的「原插件翻译服务补充项」。
 */
/**
 * 原版 `openai.ignoreResRegexs` 样例（拒答过滤）。
 *
 * 证据：default_config.json → translationServices.openai.ignoreResRegexs
 */
export const DEFAULT_IGNORE_RES_REGEXS: readonly string[] = Object.freeze([
  '^抱歉.*要求',
  '^抱歉.*请求',
  '^抱歉.*翻译',
  '^很抱歉.*翻译',
  '^我很抱歉.*翻译',
  '^对不起，我无法直接翻译',
  '^抱歉.*我无法',
  "^I'm sorry, but I cannot",
  "^I'm sorry, but I cannot provide",
  "^I'm sorry, I can't assist with that.",
  '^这句话的内容不适合在此平台上讨论',
  '^这句话不适合在公共场合讨论',
  '地道的翻译引擎，你只返回译文，不含任何解释',
])

export const aiCommonSettingsSchema = z.looseObject({
  /** 是否启用 AI 智能上下文（原版 `enableAIContext`，会员功能，本项目不设门槛）。 */
  enableAiContext: z.boolean().default(false),
  /** AI 专家（提示词预设）id。原版 `assistantId`，出厂 `common`。 */
  assistantId: z.string().default('common'),
  /** 每秒最大请求数。原版 `limit`；基类默认 `{limit:7, interval:1250}`。 */
  limit: z.number().positive().default(7),
  /** 限流间隔（毫秒）。原版 `interval`。 */
  interval: z.number().int().positive().default(1250),
  /** 是否启用富文本翻译。原版 `enableRichTranslate`。 */
  enableRichTranslate: z.boolean().default(false),
  /** AI 批量翻译模式。 */
  aiBatch: aiBatchSettingsSchema.prefault({}),
  /** 系统提示词（逐字保留原版原文）。 */
  systemPrompt: z.string().default(AI_SYSTEM_PROMPT),
  /** 多段系统提示词（逐字保留原版原文）。 */
  multipleSystemPrompt: z.string().default(AI_MULTIPLE_SYSTEM_PROMPT),
  /** 用户提示词。 */
  userPrompt: z.string().default(AI_PROMPT),
  /** 多段用户提示词。 */
  multipleUserPrompt: z.string().default(AI_MULTIPLE_PROMPT),
  /** 字幕提示词。 */
  subtitlePrompt: z.string().default(AI_SUBTITLE_PROMPT),
  /**
   * 每批最大段落数（UI 上限 1–32；仅 recommended 模式生效）。
   * 出厂 16 —— `applyAiCommonSettings()` 把它映射成 `aiBatch.itemsPerRequest`，
   * 对齐原版自建服务 `iZ()` 兜底 16（见文件头 2026-11-19 注释）。
   */
  maxTextGroupLengthPerRequest: z.number().int().min(1).max(32).default(16),
  /** 拒答过滤正则（原版 `ignoreResRegexs`）。
   *  2026-11-18（v0.0.33）：此前默认 [] 且 DEFAULT_IGNORE_RES_REGEXS 是死代码 ⇒
   *  模型拒答被当译文显示、不降级。对齐原版 openai 出厂 13 条拒答正则。 */
  ignoreResRegexs: z.array(z.string()).default([...DEFAULT_IGNORE_RES_REGEXS]),
})

export type AiCommonSettings = z.infer<typeof aiCommonSettingsSchema>
