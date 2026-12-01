/**
 * 划词翻译的**提示词组装**（原版 v1.35.4）。
 *
 * 原版证据（`recovery-v1.35.4-unpack/wakaru-unpack/content_main/entry.js`）：
 * - 占位符替换 `I2e()`（:41999-42002）：
 *   ```js
 *   function I2e(e, t, n, text, contextText) {
 *     return e.replaceAll("{{to}}", n).replaceAll("{{from}}", t)
 *       .replaceAll("{{text}}", text).replaceAll("{{context_text}}", contextText);
 *   }
 *   ```
 * - 组装 `R8()`（:42002-42016）：
 *   ```js
 *   let d = k2e(ctx, service, "selectionSystemPrompt", fromLanguage, ctx.targetLanguage);
 *   let g = k2e(ctx, service, "selectionPrompt", fromLanguage, ctx.targetLanguage);
 *   let p = I2e(d, u, c, text, contextText) + C2e(fromLanguage);  // ← 追加发音契约
 *   let f = I2e(g, u, c, text, contextText);
 *   return { systemPrompt: p, userPrompt: f };
 *   ```
 *   ⇒ **systemPrompt 末尾总是追加「发音输出契约」**（`C2e()`，:41883-41900）。
 * - 覆盖优先级 `k2e()`（:42017-42035）：
 *   服务+语对 → 语对 → 服务 → 全局默认。
 *   本项目落地**语对 → 全局默认**两级（服务级覆盖暂不实现）。
 * - 发音记号 `S2e(fromLanguage)`（:41868-41876）：`zh-*`→`pinyin`、
 *   `ja`→`kana`、否则 `ipa`。
 */

/** 划词提示词配置（原版 `generalRule.selectionTranslation.prompts`）。 */
export interface SelectionPrompts {
  selectionSystemPrompt: string
  selectionPrompt: string
  langOverrides?: {
    id: string
    selectionSystemPrompt?: string
    selectionPrompt?: string
  }[]
}

/**
 * 发音记号（原版 `S2e()`，`entry.js:41868-41876`）。
 *
 * `zh-*` → `pinyin`；`ja` → `kana`；其余 → `ipa`。
 */
export function phoneticNotation(language: string): 'pinyin' | 'kana' | 'ipa' {
  if (/^zh(-|$)/i.test(language)) return 'pinyin'
  if (/^ja(-|$)/i.test(language)) return 'kana'
  return 'ipa'
}

/**
 * 发音输出契约（原版 `C2e()`，`entry.js:41883-41900`，逐字）。
 *
 * 追加到 systemPrompt 末尾，覆盖前面提示词里关于发音的规则。
 */
export function pronunciationContract(sourceLanguage: string): string {
  const notation = phoneticNotation(sourceLanguage)
  return `
## Pronunciation Output Contract (overrides earlier pronunciation rules)
- {{pinyin|kana|ipa}} ...
- Use the source language and current context to resolve ambiguous readings.
- Never invent a pronunciation. If it is uncertain, mixed-language, a proper noun without a reliable reading, or cannot be verified, return null.
- A pronunciation may be displayed only when confidence is high.
- For a word response, include exactly these pronunciation fields in addition to the existing dictionary fields:
"phonetic": string | null,
"phonetic_notation": "${notation}" | null,
"phonetic_confidence": "high" | "medium" | "low" | null
- For a phrase or sentence response, omit all pronunciation fields.
- Do not add explanations about pronunciation.
`
}

/**
 * 选提示词模板（原版 `k2e()` 的语对 + 全局两级）。
 *
 * @param prompts 提示词配置。
 * @param field 模板字段名（`selectionSystemPrompt` / `selectionPrompt`）。
 * @param sourceLanguage 源语言。
 * @param targetLanguage 目标语言。
 */
export function pickPromptTemplate(
  prompts: SelectionPrompts,
  field: 'selectionSystemPrompt' | 'selectionPrompt',
  sourceLanguage: string,
  targetLanguage: string,
): string {
  const pairId = `${sourceLanguage}2${targetLanguage}`
  const override = prompts.langOverrides?.find((item) => item.id === pairId)
  return override?.[field] ?? prompts[field]
}

/**
 * 组装划词请求的提示词（原版 `R8()`）。
 *
 * @param prompts 提示词配置。
 * @param sourceLanguage 源语言。
 * @param targetLanguage 目标语言。
 * @param text 选中的原文。
 * @param contextText 上下文窗口。
 */
export function buildSelectionPrompts(
  prompts: SelectionPrompts,
  sourceLanguage: string,
  targetLanguage: string,
  text: string,
  contextText: string,
): { systemPrompt: string; userPrompt: string } {
  const systemTemplate = pickPromptTemplate(
    prompts,
    'selectionSystemPrompt',
    sourceLanguage,
    targetLanguage,
  )
  const userTemplate = pickPromptTemplate(
    prompts,
    'selectionPrompt',
    sourceLanguage,
    targetLanguage,
  )
  const replace = (template: string): string =>
    template
      .replaceAll('{{to}}', targetLanguage)
      .replaceAll('{{from}}', sourceLanguage)
      .replaceAll('{{text}}', text)
      .replaceAll('{{context_text}}', contextText)
  return {
    systemPrompt: replace(systemTemplate) + pronunciationContract(sourceLanguage),
    userPrompt: replace(userTemplate),
  }
}
