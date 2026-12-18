/**
 * 划词翻译的**提示词组装**（原版 v1.36.5）。
 *
 * 原版证据（`v1.36.5 content_main.js`）：
 * - 占位符替换 `yQe()` @4230436：
 *   ```js
 *   tpl.replaceAll("{{to}}", to).replaceAll("{{from}}", from)
 *      .replaceAll("{{text}}", text).replaceAll("{{context_text}}", context)
 *   ```
 * - 组装 `PB()` @4230436：systemPrompt 末尾追加发音契约 `SPe(from)`。
 * - 覆盖优先级 `TQe()` @4230470：
 *   `prompts[service].langOverrides[from2to]` → `prompts.langOverrides[from2to]`
 *   → `prompts[service][field]` → `prompts[field]`。
 * - 发音记号 `vPe()` @3311600：`zh-*` → pinyin、`ja` → kana、其余 → ipa。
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
  /** 服务级覆盖（如原版出厂 `prompts["siliconcloud-free"]`）与其他 looseObject 字段。 */
  [serviceId: string]: unknown
}

interface PromptLangOverride {
  id: string
  selectionSystemPrompt?: string
  selectionPrompt?: string
}

interface ServicePromptOverride {
  selectionSystemPrompt?: string
  selectionPrompt?: string
  /** 原版服务级/全局 `langOverrides` 都是数组；这里同时兼容 record 写法。 */
  langOverrides?:
    | PromptLangOverride[]
    | Record<string, { selectionSystemPrompt?: string; selectionPrompt?: string }>
}

function pickLangOverride(
  overrides: ServicePromptOverride['langOverrides'],
  pairId: string,
  field: 'selectionSystemPrompt' | 'selectionPrompt',
): string | undefined {
  if (!overrides) return undefined
  if (Array.isArray(overrides)) {
    return overrides.find((item) => item && item.id === pairId)?.[field]
  }
  return overrides[pairId]?.[field]
}

/**
 * 发音记号（原版 `vPe()`，`content_main.js:3311600`）。
 *
 * `zh-*` → `pinyin`；`ja`（精确）→ `kana`；其余 → `ipa`。
 */
export function phoneticNotation(language: string): 'pinyin' | 'kana' | 'ipa' {
  if (/^zh(?:-|$)/i.test(language)) return 'pinyin'
  if (language === 'ja') return 'kana'
  return 'ipa'
}

/**
 * 发音输出契约（原版 `SPe()`，`content_main.js:3311612`，逐字）。
 *
 * 第一行按源语言三选一，追加到 systemPrompt 末尾。
 */
export function pronunciationContract(sourceLanguage: string): string {
  const notation = phoneticNotation(sourceLanguage)
  const firstLine =
    notation === 'pinyin'
      ? 'For Chinese, return contextual Pinyin with tone marks for the complete source word.'
      : notation === 'kana'
        ? 'For Japanese, return the contextual Kana reading, not Romaji or IPA.'
        : 'Return IPA for the source language, without surrounding slash or bracket delimiters.'
  return `\n\n## Pronunciation Output Contract (overrides earlier pronunciation rules)\n- ${firstLine}\n- Use the source language and current context to resolve ambiguous readings.\n- Never invent a pronunciation. If it is uncertain, mixed-language, a proper noun without a reliable reading, or cannot be verified, return null.\n- A pronunciation may be displayed only when confidence is high.\n- For a word response, include exactly these pronunciation fields in addition to the existing dictionary fields:\n  "phonetic": string | null,\n  "phonetic_notation": "${notation}" | null,\n  "phonetic_confidence": "high" | "medium" | "low" | null\n- For a phrase or sentence response, omit all pronunciation fields.\n- Do not add explanations about pronunciation.`
}

/**
 * 选提示词模板（原版 `TQe()` 四级覆盖）。
 */
export function pickPromptTemplate(
  prompts: SelectionPrompts,
  field: 'selectionSystemPrompt' | 'selectionPrompt',
  sourceLanguage: string,
  targetLanguage: string,
  serviceId?: string,
): string {
  const pairId = `${sourceLanguage}2${targetLanguage}`
  const servicePrompts = serviceId
    ? (prompts[serviceId] as ServicePromptOverride | undefined)
    : undefined
  const servicePair = pickLangOverride(servicePrompts?.langOverrides, pairId, field)
  if (typeof servicePair === 'string') return servicePair
  const globalPair = pickLangOverride(
    prompts.langOverrides as PromptLangOverride[] | undefined,
    pairId,
    field,
  )
  if (typeof globalPair === 'string') return globalPair
  const serviceValue = servicePrompts?.[field]
  if (typeof serviceValue === 'string') return serviceValue
  return prompts[field]
}

/**
 * 组装划词请求的提示词（原版 `PB()`）。
 */
export function buildSelectionPrompts(
  prompts: SelectionPrompts,
  sourceLanguage: string,
  targetLanguage: string,
  text: string,
  contextText: string,
  serviceId?: string,
): { systemPrompt: string; userPrompt: string } {
  const systemTemplate = pickPromptTemplate(
    prompts,
    'selectionSystemPrompt',
    sourceLanguage,
    targetLanguage,
    serviceId,
  )
  const userTemplate = pickPromptTemplate(
    prompts,
    'selectionPrompt',
    sourceLanguage,
    targetLanguage,
    serviceId,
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
