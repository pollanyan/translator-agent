/**
 * 智能提取术语（原版 `articleTerminology`）的提示词与结果解析。
 *
 * 原版由服务端接口完成提取；本项目按 ALIGNMENT D-181 的登记，用**当前 AI 服务**
 * 在 content 首次翻译前提取正文术语，再由 background 并入 `{{terms_prompt}}`。
 * 这里只放纯函数，便于单测。
 */

/** 单次提取的最大术语条数。 */
export const ARTICLE_TERM_LIMIT = 30

/** 送给模型的最大正文长度（字符）。 */
export const ARTICLE_TERM_TEXT_LIMIT = 6000

export interface ExtractedTerm {
  k: string
  v: string
}

/** 构造提取提示词（`{{to}}` 由目标语言直接写死，避免占位符遗漏）。 */
export function buildArticleTermPrompt(
  to: string,
  text: string,
): { systemPrompt: string; userPrompt: string } {
  const systemPrompt =
    'You are a terminology extraction assistant. Read the source text and extract important ' +
    'proper nouns, product names, technical terms and recurring phrases. For each term, give ' +
    `its translation into ${to}. Return ONLY a JSON object: ` +
    '{"terms":[{"source":"...","target":"..."}]}. ' +
    `Maximum ${ARTICLE_TERM_LIMIT} terms. No explanations, no common words.`
  return { systemPrompt, userPrompt: `Source text:\n\n${text}` }
}

/**
 * 解析模型返回的 JSON（容忍 ```json 代码块与前后说明文字）。
 *
 * 规则：`source/target` 或 `k/v` 均可；去重（按原文）、去空、限制长度与条数。
 */
export function parseExtractedTerms(raw: string): ExtractedTerm[] {
  const block = raw.match(/\{[\s\S]*\}/)
  if (!block) return []
  try {
    const parsed = JSON.parse(block[0]) as { terms?: unknown }
    const list = Array.isArray(parsed.terms) ? parsed.terms : []
    const out: ExtractedTerm[] = []
    const seen = new Set<string>()
    for (const item of list) {
      const record = (item ?? {}) as Record<string, unknown>
      const k = String(record.source ?? record.k ?? '').trim()
      const v = String(record.target ?? record.v ?? '').trim()
      if (!k || !v || k.length > 60 || v.length > 60 || seen.has(k)) continue
      seen.add(k)
      out.push({ k, v })
      if (out.length >= ARTICLE_TERM_LIMIT) break
    }
    return out
  } catch {
    return []
  }
}
