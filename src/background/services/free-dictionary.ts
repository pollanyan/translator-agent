/**
 * 「免费划词翻译服务」的词典数据源（公开免费词典接口）。
 *
 * 原版免费划词服务会返回音标 / 词性 / 释义 / 例句；本项目免费引擎（谷歌 / 微软）
 * 只有纯译文，因此单独用公开词典接口补全单词词典数据，再与免费引擎译文合并。
 * 接口失败时静默返回 null，调用方退回普通译文。
 */

export interface FreeDictionaryDefinition {
  pos: string
  meaning: string
  example?: {
    source?: string
    target?: string
  }
}

export interface FreeDictionaryResult {
  phonetic?: string
  /** 美式音标（`US /.../`）；与 `phonetic` 并存，后者保留既有默认口径。 */
  us_phonetic?: string
  /** 英式音标（`UK /.../`）。 */
  uk_phonetic?: string
  definitions: FreeDictionaryDefinition[]
  /** 简明释义说明（原版词典结果里的语境解释位，免费服务用公开词典的释义摘要）。 */
  contextual_analysis?: string
}

/** 读取有道 `jsonapi_s` 的 `simple.word` / `ec.word` 数组。 */
export function collectYoudaoWords(data: unknown): Record<string, unknown>[] {
  const root = asRecord(data)
  if (!root) return []
  const ec = asRecord(root.ec)
  const simple = asRecord(root.simple)
  const words = [
    ...(ec ? (Array.isArray(ec.word) ? ec.word : asRecord(ec.word) ? [ec.word] : []) : []),
    ...(simple
      ? Array.isArray(simple.word)
        ? simple.word
        : asRecord(simple.word)
          ? [simple.word]
          : []
      : []),
  ]
  return words.filter((item): item is Record<string, unknown> => Boolean(asRecord(item)))
}

/** 从音标字符串剥离首尾 `/` 或 `[]`。 */
export function cleanPhonetic(value: unknown): string {
  return readString(value)
    .replace(/^[/\u005b]+|[/\]]+$/g, '')
    .trim()
}

/**
 * 提取美 / 英音标（原版 `fIt()` @content_main.js:3312634 只取 `usphone`；
 * 本扩展同时展示英音，故两条都取）。无有效音标返回 null。
 */
export function parseYoudaoPhonetics(data: unknown): {
  us_phonetic?: string
  uk_phonetic?: string
} | null {
  let us: string | undefined
  let uk: string | undefined
  for (const word of collectYoudaoWords(data)) {
    us ??= cleanPhonetic(word.usphone) || undefined
    uk ??= cleanPhonetic(word.ukphone) || undefined
  }
  if (!us && !uk) return null
  return {
    ...(us ? { us_phonetic: `US /${us}/` } : {}),
    ...(uk ? { uk_phonetic: `UK /${uk}/` } : {}),
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function readString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/** 从有道 `ec.word[0].trs` 中提取词性 + 中文释义；兼容字符串与数组形态。 */
function extractSenses(word: Record<string, unknown>): FreeDictionaryDefinition[] {
  const trs = Array.isArray(word.trs) ? word.trs : []
  const senses: FreeDictionaryDefinition[] = []
  for (const item of trs) {
    const tr = asRecord(item)?.tr
    if (!Array.isArray(tr)) continue
    for (const entry of tr) {
      const raw = asRecord(asRecord(entry)?.l)?.i
      const texts = Array.isArray(raw) ? raw : typeof raw === 'string' ? [raw] : []
      for (const textValue of texts) {
        const text = readString(textValue).replace(/\s+/g, ' ')
        if (!text) continue
        const matched = /^([a-zA-Z]+\.)\s*(.+)$/.exec(text)
        const pos = matched ? matched[1] : ''
        const meaning = matched ? matched[2] : text
        if (meaning) senses.push({ pos, meaning })
      }
    }
  }
  return senses
}

/** 从 `blng_sents_part.sentence-pair` 提取双语例句。 */
function extractExamples(data: Record<string, unknown>): { source: string; target: string }[] {
  const pairs = asRecord(data.blng_sents_part)?.['sentence-pair']
  if (!Array.isArray(pairs)) return []
  const examples: { source: string; target: string }[] = []
  for (const pair of pairs) {
    const item = asRecord(pair)
    if (!item) continue
    const source =
      readString(item.sentence) || readString(item['sentence-eng']).replace(/<[^>]+>/g, '')
    const target = readString(item['sentence-translation'])
    if (source && target) examples.push({ source, target })
    if (examples.length >= 4) break
  }
  return examples
}

/** 从 `aiDefinition.words[0].content` 取第一段纯文本，作为简明释义说明。 */
function extractContextualAnalysis(data: Record<string, unknown>): string | undefined {
  const words = asRecord(data.aiDefinition)?.words
  if (!Array.isArray(words) || words.length === 0) return undefined
  const content = readString(asRecord(words[0])?.content)
  if (!content) return undefined
  const firstParagraph = content.split(/\n{2,}/)[0] ?? ''
  const plain = firstParagraph
    .replace(/<[^>]+>/g, '')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/\*\*/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!plain) return undefined
  return plain.length > 220 ? `${plain.slice(0, 220)}…` : plain
}

/** 解析有道 `jsonapi` 响应为划词词典结果；无有效字段时返回 null。 */
export function parseYoudaoDictionary(data: unknown): FreeDictionaryResult | null {
  const root = asRecord(data)
  if (!root) return null
  const ec = asRecord(root.ec)
  const words = ec && Array.isArray(ec.word) ? ec.word : []
  const simple = asRecord(root.simple)
  const simpleWords = simple && Array.isArray(simple.word) ? simple.word : []
  const word = asRecord(words[0]) ?? asRecord(simpleWords[0])
  if (!word) return null

  const phonetics = parseYoudaoPhonetics(data)
  const phonetic = phonetics?.us_phonetic ?? phonetics?.uk_phonetic

  const definitions = extractSenses(word)
  if (definitions.length === 0 && !phonetic) return null

  const examples = extractExamples(root)
  if (examples.length > 0) {
    definitions.forEach((definition, index) => {
      const example = examples[Math.min(index, examples.length - 1)]
      if (example) definition.example = example
    })
  }
  const contextualAnalysis = extractContextualAnalysis(root)
  return {
    ...(phonetic ? { phonetic } : {}),
    ...(phonetics?.us_phonetic ? { us_phonetic: phonetics.us_phonetic } : {}),
    ...(phonetics?.uk_phonetic ? { uk_phonetic: phonetics.uk_phonetic } : {}),
    definitions,
    ...(contextualAnalysis ? { contextual_analysis: contextualAnalysis } : {}),
  }
}

/** 请求公开词典接口补全英文单词词典数据；任何失败都返回 null。 */
export async function lookupYoudaoDictionary(
  text: string,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 5000,
): Promise<FreeDictionaryResult | null> {
  const word = text.trim()
  if (!/^[A-Za-z][A-Za-z'-]*$/.test(word)) return null
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetchImpl(
      `https://dict.youdao.com/jsonapi?q=${encodeURIComponent(word)}`,
      { signal: controller.signal },
    )
    if (!response || !(response as Response).ok) return null
    const data = (await (response as Response).json()) as unknown
    return parseYoudaoDictionary(data)
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

/** 请求有道公开词典接口，提取美 / 英音标；失败返回 null。 */
export async function lookupYoudaoPhonetics(
  text: string,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 3000,
): Promise<{ us_phonetic?: string; uk_phonetic?: string } | null> {
  const word = text.trim().replace(/^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/gu, '')
  if (!/^[A-Za-z][A-Za-z'-]*$/.test(word)) return null
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetchImpl(
      `https://dict.youdao.com/jsonapi?q=${encodeURIComponent(word)}`,
      { signal: controller.signal },
    )
    if (!response || !(response as Response).ok) return null
    return parseYoudaoPhonetics(await (response as Response).json())
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}
