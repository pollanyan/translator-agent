/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * 翻译服务响应 schema。
 *
 * 证据：
 *   - Google：recovery-v1.34.4-unpack/wakaru-unpack/content_main/DP.js（`data[].map(u => u[0])`）
 *   - Bing：recovery-v1.34.4-unpack/wakaru-unpack/content_main/I6.js（`[{translations:[{text}]}]`）
 *   - OpenAI 兼容：`{ choices: [{ message: { content } }] }`
 *   - Anthropic：`{ content: [{ type, text }] }`
 * 参见 docs/delivery/DESIGN.md §4、SPEC §5.3。
 *
 * SPEC §5.3：出口 parse 失败 → 判定该引擎失败 → 触发降级。
 */

import { z } from 'zod'

/** Google 翻译响应（`translate_a/t`）。 */
export const googleResponseSchema = z.union([
  // gtx 端点（translate_a/t）：裸数组 ["译文", ...]
  //   （富文本时为 [[译文, 原文, ...], ...]）
  z.array(z.union([z.string(), z.array(z.unknown())])),
  // 浏览器 API（translateHtml）：[[[译文, ...], ...], ...]
  z.looseObject({
    data: z.union([z.array(z.string()), z.array(z.array(z.unknown()))]).optional(),
  }),
])

/**
 * Bing（Edge）翻译响应。
 *
 * 证据：k6.js —— 响应是**数组**，每项含 `translations` 数组：
 * ```js
 * return { text: u.map((c) => c.translations[0].text), from, to }
 * ```
 * 即 `[{ translations: [{ text: "..." }] }, ...]`
 */
export const bingResponseSchema = z.array(
  z.looseObject({
    translations: z.array(z.looseObject({ text: z.string() })).optional(),
  }),
)

/** OpenAI Chat Completions 响应。 */
export const openAiResponseSchema = z.looseObject({
  choices: z
    .array(
      z.looseObject({
        message: z.looseObject({ content: z.string().nullish() }).optional(),
        finish_reason: z.string().nullish(),
      }),
    )
    .optional(),
})

/** Anthropic Messages 响应。 */
export const anthropicResponseSchema = z.looseObject({
  content: z
    .array(z.looseObject({ type: z.string().nullish(), text: z.string().nullish() }))
    .optional(),
})

/**
 * 解析 Google 响应为译文数组。
 *
 * 证据：EP.js
 * ```js
 * text: s.data.map((u) => Array.isArray(u) ? u[0] : u).map(decodeEntities)
 * ```
 *
 * @param payload 原始响应
 * @returns 译文数组；解析失败返回 null（调用方据此判定引擎失败）
 */
export function parseGoogleResponse(payload: unknown): string[] | null {
  const parsed = googleResponseSchema.safeParse(payload)
  if (!parsed.success) return null
  // 原版 `EP.js`：
  //   浏览器 API（translateHtml）的响应比 gtx 端点**多一层**：
  //     gtx   → [ [译文,原文,…], … ]
  //     浏览器 → [ [ [译文,原文,…] ], … ]
  //   `if (Array.isArray(o) && Array.isArray(o[0])) a = o[0]; else a = o`
  //   随后 `s.data.map(u => Array.isArray(u) ? u[0] : u)`
  const raw = Array.isArray(parsed.data) ? parsed.data : parsed.data.data
  if (!raw || raw.length === 0) return null
  // 原版 `EP.js`：`if (Array.isArray(o) && Array.isArray(o[0])) a = o[0]; else a = o`
  //   浏览器 API 的响应是 [[译文1,译文2,…]]（**一个**内层数组装全部译文）→ 剥掉最外层
  //   gtx 端点的响应是 ["译文1","译文2",…]（扁平）→ 不剥
  const data = Array.isArray(raw[0]) ? (raw[0] as unknown[]) : raw
  const texts = data.map((row) => {
    const value = Array.isArray(row) ? row[0] : row
    return typeof value === 'string' ? value : ''
  })
  // 原版：`if (!s.data[0] || s.data[0].length <= 0) → API_SERVER_ERROR`
  if (!texts.length || !texts[0]) return null
  return texts
}

/**
 * 解析 Bing 响应为译文数组。
 *
 * 证据：k6.js —— `u.map((c) => c.translations[0].text)`，
 * 并校验 `isValidResult(result, text.length)`（条数必须一致）。
 *
 * @param payload 原始响应
 * @param expectedCount 期望的译文条数；不一致返回 null
 */
export function parseBingResponse(payload: unknown, expectedCount: number): string[] | null {
  const parsed = bingResponseSchema.safeParse(payload)
  if (!parsed.success) return null
  const rows = parsed.data
  if (rows.length === 0) return null
  if (rows.length !== expectedCount) return null

  const texts: string[] = []
  for (const row of rows) {
    const first = row.translations?.[0]
    if (!first || typeof first.text !== 'string') return null
    texts.push(first.text)
  }
  return texts
}

/**
 * 解析 OpenAI 兼容响应。
 *
 * @param payload 原始响应
 * @returns 译文文本；解析失败返回 null
 */
export function parseOpenAiResponse(payload: unknown): string | null {
  const parsed = openAiResponseSchema.safeParse(payload)
  if (!parsed.success) return null
  const choice = parsed.data.choices?.[0]
  const content = choice?.message?.content
  if (typeof content !== 'string') return null
  return content
}

/**
 * 解析 Anthropic 响应（取所有 text 块拼接）。
 *
 * @param payload 原始响应
 * @returns 译文文本；解析失败返回 null
 */
export function parseAnthropicResponse(payload: unknown): string | null {
  const parsed = anthropicResponseSchema.safeParse(payload)
  if (!parsed.success) return null
  const blocks = parsed.data.content
  if (!blocks || blocks.length === 0) return null
  const text = blocks
    .filter((block) => block.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text as string)
    .join('')
  return text || null
}
