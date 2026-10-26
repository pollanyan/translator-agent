/**
 * 翻译服务响应 schema。
 *
 * 证据：
 *   - Google：recovery/wakaru-unpack/content_main/EP.js（`data[].map(u => u[0])`）
 *   - Bing：recovery/wakaru-unpack/content_main/k6.js（`[{translations:[{text}]}]`）
 *   - OpenAI 兼容：`{ choices: [{ message: { content } }] }`
 *   - Anthropic：`{ content: [{ type, text }] }`
 * 参见 docs/DESIGN.md §4、SPEC §5.3。
 *
 * SPEC §5.3：出口 parse 失败 → 判定该引擎失败 → 触发降级。
 */

import { z } from 'zod'

/** Google 翻译响应（`translate_a/t`）。 */
export const googleResponseSchema = z.looseObject({
  data: z.array(z.array(z.unknown())).optional(),
})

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
  content: z.array(z.looseObject({ type: z.string().nullish(), text: z.string().nullish() })).optional(),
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
  const data = parsed.data.data
  if (!data || data.length === 0) return null
  return data.map((row) => {
    const first = Array.isArray(row) ? row[0] : row
    return typeof first === 'string' ? first : ''
  })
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
