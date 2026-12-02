/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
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
 * 原版 `ai.aiBatch.taskSystemPrompt` 原文（**逐字**）。
 *
 * 证据：default_config.json → `translationServices.ai.aiBatch.taskSystemPrompt`
 *
 * ⚠️ **AI 批量请求实际用的系统提示词就是这个**（原版 `_translate()`：
 * `g = this.aiBatchTaskSystemPrompt`），不是 `ai.systemPrompt` /
 * `ai.multipleSystemPrompt` —— 后两者只在**非批量**路径用。
 */
export const AI_BATCH_TASK_SYSTEM_PROMPT = `You are a professional {{to}} native translator. Translate each source item accurately and fluently into {{to}}.

## Translation Requirements
- Treat each source item as a complete translation unit, including a single word, short phrase, heading, label, or site name. Do not ask for more context, a full article, or additional text.
- Return only the translated content for each item, following the required response format. Do not add explanations, apologies, greetings, or commentary. If an item should remain untranslated, return it unchanged.
- Preserve its meaning, tone, paragraph structure, and meaningful formatting.
- Keep code, placeholders, and content that must not be translated unchanged.
- Use supplied document context and terminology consistently.

{{title_prompt}}{{summary_prompt}}{{terms_prompt}}

{{imt_style_guide}}`

/**
 * 原版 `ai.aiBatch.userPrompt` 原文（**逐字**）。
 *
 * 证据：default_config.json → `translationServices.ai.aiBatch.userPrompt`
 */
export const AI_BATCH_USER_PROMPT = 'Translate to {{to}}:\n\n{{text}}'

/**
 * 原版 `ai.aiBatch.protocolSystemPrompt` 原文（**逐字**）。
 *
 * 证据：default_config.json → `translationServices.ai.aiBatch.protocolSystemPrompt`
 *
 * ⚠️ `{{ai_batch_terminology_prompt}}` 由原版按「术语是否启用」填
 * `env.ai_batch_terminology_enabled_prompt` / `..._disabled_prompt`（出厂为空串）。
 */
export const AI_BATCH_PROTOCOL_SYSTEM_PROMPT = `## Multi-item processing protocol
The input contains source items. Each item starts with its exact request id on one title line, followed by that item's source text. The source list ends with exactly one [[source_end]] line. Process every item independently according to the active task instructions, using the other items only as context. Return every supplied id exactly once in any order and preserve each id title byte-for-byte. Processed text may span multiple lines.

When a native response schema is supplied, follow it exactly. Otherwise, return each id title followed by only its processed text.

{{ai_batch_terminology_prompt}}

Do not wrap the entire response or protocol envelope in a Markdown fence. Fenced code blocks that belong to an item's processed content may be preserved. Do not include explanations outside processed text.`

/**
 * 原版「单条纯文本协议」的补充指令（`l7`，background.js @864000 附近）。
 *
 * 证据：background.js 常量 `l7`：
 * ```
 * \nReturn only the processed text, without source text, markers, titles,
 * explanations, or an enclosing Markdown fence. Preserve fenced code blocks that
 * belong to the processed content.
 * ```
 *
 * 单条请求时原版把它**追加到系统提示词末尾**（`v && (R += l7)`）。
 */
export const AI_BATCH_PLAIN_TEXT_PROTOCOL_PROMPT = `
Return only the processed text, without source text, markers, titles,
explanations, or an enclosing Markdown fence. Preserve fenced code blocks that
belong to the processed content.`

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
 * 2026-11-19（v0.0.40，每批条数定稿 = 8，撤销 v0.0.38 的 16）：
 * 原版 `default_config.json` 出厂 `aiBatch.itemsPerRequest=8`（权威出厂值），
 * 用户实测原插件每批也是 8。v0.0.38 曾据 `iZ()` 兜底分支
 * `li(a?.itemsPerRequest) ?? 16`（background/entry.js:781900）推断自建服务
 * 有效值是 16 并改之——真浏览器实测（gpe.wikipedia + MiniMax-M3.1-Flash）
 * 证明这是错的：16 段/批时请求体膨胀到 ~3200 字符，MiniMax 偶发单请求
 * hang（101s 超时）⇒ 整页翻译被 `Promise.all` 拖死（`wraps` 长期为 0、
 * 按钮一闪而过）。回退到 8 后同一 URL 连续复测 19/19 请求全完成、
 * 108 段全部译出。⇒ 出厂默认恢复 8，与原版出厂值及用户实测一致。
 */
export const aiBatchSettingsSchema = z.looseObject({
  /**
   * 批量模式。默认 recommended（对齐原版运行时有效默认）。
   * - `recommended`：取 `itemsPerRequest`（原版出厂 8），上限
   *   `itemsPerRequestLimit`=32，单请求上限 = 批段数 × `textLengthPerItem`；
   *   走 list 协议 + 术语校验
   * - `custom`：每批段数取服务级 `maxTextGroupLengthPerRequest`（AI 服务为 4）
   */
  mode: z.enum(['custom', 'recommended']).default('recommended'),
  /** 每批条数（仅 recommended 生效）。原版出厂 8（见文件头 v0.0.40 注释）。 */
  itemsPerRequest: z.number().int().min(1).max(32).default(8),
  /** 字幕每批条数（仅 recommended 生效）。原版出厂 8。 */
  itemsPerRequestForSubtitle: z.number().int().min(1).max(32).default(8),
  /** 每批条数上限（仅 recommended 生效）。原版 32。 */
  itemsPerRequestLimit: z.number().int().min(1).max(32).default(32),
  /** 单条文本长度（仅 recommended 用于算单请求上限）。原版 200。 */
  textLengthPerItem: z.number().int().min(1).default(200),
  /** 缺内容的恢复策略。原版 `budgeted_fallback`。 */
  recoveryPolicy: z.enum(['none', 'budgeted_fallback']).default('budgeted_fallback'),
  /** 恢复请求的最大次数。原版 2。 */
  maxRecoveryNodeRequests: z.number().int().min(0).default(2),
  /**
   * 批量任务的系统提示词（原版 `aiBatch.taskSystemPrompt`，**逐字**）。
   *
   * ⚠️ AI 批量请求**实际用的就是它**（原版 `_translate()`：
   * `g = this.aiBatchTaskSystemPrompt`），不是 `systemPrompt` /
   * `multipleSystemPrompt`（那两个只在非批量路径用）。
   */
  taskSystemPrompt: z.string().default(AI_BATCH_TASK_SYSTEM_PROMPT),
  /** 批量任务的用户提示词（原版 `aiBatch.userPrompt`，**逐字**）。 */
  userPrompt: z.string().default(AI_BATCH_USER_PROMPT),
  /** 多项协议说明（原版 `aiBatch.protocolSystemPrompt`，**逐字**）。 */
  protocolSystemPrompt: z.string().default(AI_BATCH_PROTOCOL_SYSTEM_PROMPT),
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
  /**
   * 每秒最大请求数。原版 `limit`。
   *
   * ⚠️ **AI 服务的默认限流不是基类的 7/1250**：AI 基类 `Dg` 覆写了
   * `getDefaultRateLimit()` ⇒ `{ limit: 10, interval: 1300 }`
   * （`background/entry.js:26334-26339`；基类 `Re` 的 7/1250 在 `:18233-18237`）。
   * 设置页展示的是 AI 服务，故出厂值与 `Dg` 一致（2026-11-30 用户要求 5：
   * 「翻译通用设置，请参考原插件默认值」）。
   */
  limit: z.number().positive().default(10),
  /** 限流间隔（毫秒）。原版 `interval`；AI 基类 `Dg` 为 1300。 */
  interval: z.number().int().positive().default(1300),
  /**
   * 并发数。原版 `concurrencyLimit`（服务配置项 `JDe`
   * `options_v2/entry.js:125365-125372`：`min:1, step:1`，留空用服务默认）。
   *
   * 原版取默认值：`getDefaultConcurrencyLimit()` = **200**
   * （`background/entry.js:18239`，基类 `Re`）。
   *
   * ⚠️ **AI 基类 `Dg`（`:25051-26912`）没有覆写这个方法** ⇒ AI 服务同样继承
   * 200。`background/entry.js:21237` 的 `4` 与 `options_v2/$U.js:988` 的 `4`
   * 都属于**浏览器翻译服务**（`Mg` / `ux extends Vt`），与本项目实现的 AI
   * 服务无关（2026-11-30 复核纠正了此前误引）。
   *
   * `null` = 未设置（沿用服务默认），与「填数值」区分开；设置页占位符显示
   * 服务类实际默认值（`Jh[type].prototype.getDefaultConcurrencyLimit()`，
   * `options_v2/entry.js:125526`）。
   */
  concurrencyLimit: z.number().int().min(1).nullable().default(null),
  /**
   * 是否启用富文本翻译。原版 `enableRichTranslate`。
   *
   * 出厂默认 **true**：`translationServices.ai` 本身未声明该键（继承
   * `Dg.r$ = { type: "boolean", default: true, optional: true }`，
   * `options_v2/jl.js:43-51`），而绝大多数 AI 服务也显式写 `true`。
   */
  enableRichTranslate: z.boolean().default(true),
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
   * 出厂 8 —— `applyAiCommonSettings()` 把它映射成 `aiBatch.itemsPerRequest`，
   * 对齐原版出厂值及用户实测（见文件头 v0.0.40 注释）。
   */
  maxTextGroupLengthPerRequest: z.number().int().min(1).max(32).default(8),
  /** 拒答过滤正则（原版 `ignoreResRegexs`）。
   *  2026-11-18（v0.0.33）：此前默认 [] 且 DEFAULT_IGNORE_RES_REGEXS 是死代码 ⇒
   *  模型拒答被当译文显示、不降级。对齐原版 openai 出厂 13 条拒答正则。 */
  ignoreResRegexs: z.array(z.string()).default([...DEFAULT_IGNORE_RES_REGEXS]),
})

export type AiCommonSettings = z.infer<typeof aiCommonSettingsSchema>
