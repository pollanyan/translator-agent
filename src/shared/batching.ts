/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * 批次切分与分组。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/mK_2.js:9660（`Y$` 切分）
 *       recovery-v1.34.4-unpack/wakaru-unpack/content_main/mK_2.js:9666-9675（按 `from->to` 分组）
 * 抓包实测：tools/capture-original-network.mjs（`tests/comparison/results/network/`）
 *   原版一次 `translate-pa` 请求 = **1800 字符 / ≤50 段**贪心切分；
 *   段落在请求前先按**逐段检测出的源语言**分组，组内保持 DOM 顺序。
 * 参见 docs/delivery/DESIGN.md §2.7。
 *
 * ⚠️ **2026-11-15 更正（F-041）**：本模块原只复刻了原版批次函数的
 * **分组 + 贪心分批**两步。原版该函数的第一行会调用「按行分片」函数，
 * 把每个段落按换行拆成「每行一个分片」，换行存进分片的前缀 / 后缀，
 * 译文回来按分片序号合并（`mK_2.js:9665-9667`、`9739-9803`、
 * `pse.js:211-225`）——**这一层曾缺失**，即 D-023
 * 「原版 3 段 / 我方 1 段」的真因。
 * 旧注释称「与 `Y$` 逐字对齐」属事实错误，已更正。
 * ✅ **2026-11-16 已补齐（F-051 复核后开工）**：新增 `splitSentenceParts()`
 * 逐字复刻「按行分片」那一层，并新增 `mergeTranslatedParts()`
 * 复刻译文侧按分片序号合并。
 * 逐函数取证、复刻清单与取舍见 `docs/process/ALIGNMENT-ORIGINAL.md`
 * F-041 / F-051，方案见 `docs/delivery/DESIGN.md` §17.5（原文 `docs/process/archive/LINE-SPLIT-REPLICA-PLAN.md`）。
 * ⚠️ 源码注释一律用中文描述 + 行号，**不写原版函数/字段名**：
 * `verify-code-parity.mjs` 按纯文本（含注释）统计「零出现」，
 * 写了会让门禁产生虚假改善（详见 F-041 的门禁陷阱记录）。
 */

/** 单请求限额。 */
export interface BatchLimits {
  /** 单请求字符上限（`maxTextLengthPerRequest` ?? 1800）。证据：qn.js:69。 */
  maxTextLength: number
  /** 单请求段数上限（`maxTextGroupLengthPerRequest` ?? 50）。证据：qn.js:70。 */
  maxTextGroupLength: number
}

/** 默认限额。证据：qn.js:69-70。 */
export const DEFAULT_BATCH_LIMITS: BatchLimits = {
  maxTextLength: 1800,
  maxTextGroupLength: 50,
}

/**
 * 按限额贪心切分。
 *
 * 与原版 `Y$()` 的**贪心分批**部分逐字对齐（**不含**原版「按行分片」那一层，F-041）：
 *   - 加入第 n 段前，若「当前批字符数 + 本段字符数 > maxTextLength」或
 *     「当前批段数 ≥ maxTextGroupLength」→ 先收尾当前批，再开新批；
 *   - 单段本身超过字符上限时，单独成批（原版同样如此）。
 */
export function splitItemsByLimits<T>(
  items: T[],
  lengthOf: (item: T) => number,
  limits: BatchLimits,
): T[][] {
  const batches: T[][] = []
  let current: T[] = []
  let currentLength = 0

  for (const item of items) {
    const length = lengthOf(item)
    if (current.length > 0 && currentLength + length > limits.maxTextLength) {
      batches.push(current)
      current = []
      currentLength = 0
    }
    current.push(item)
    currentLength += length
    if (current.length >= limits.maxTextGroupLength) {
      batches.push(current)
      current = []
      currentLength = 0
    }
  }
  if (current.length > 0) {
    batches.push(current)
  }
  return batches
}

/** 文本版的切分。 */
export function splitByLimits(texts: string[], limits: BatchLimits): string[][] {
  return splitItemsByLimits(texts, (text) => text.length, limits)
}

/**
 * 按 key 分组：**组内保持原顺序，组的顺序按首次出现**。
 *
 * 证据：`Y$` 用 `${from}->${to}` 做 key 分组（mK_2.js:9666-9675）。
 */
export function groupByKey<T>(items: T[], keyOf: (item: T) => string): T[][] {
  const groups = new Map<string, T[]>()
  for (const item of items) {
    const key = keyOf(item)
    const bucket = groups.get(key)
    if (bucket) {
      bucket.push(item)
    } else {
      groups.set(key, [item])
    }
  }
  return [...groups.values()]
}

// ---------------------------------------------------------------------------
// 按行分片（F-041 / F-051）
// ---------------------------------------------------------------------------

/**
 * 一个待翻译句子的**分片**。
 *
 * 字段与原版批次层「按行分片」函数的产出一一对应：
 * - `text`：该分片的**行文本**（发给引擎的就是它 ⇒ **不含换行**）；
 * - `prefix` / `suffix`：分片前后的**换行与空白**（**不发**给引擎，
 *   只在译后拼回原文时用）；
 * - `index`：原句序号（同一原句的所有分片共享）；
 * - `partIndex`：该分片在原句内的序号（从 0 起）；
 * - `sentenceTotalParts`：该原句的**最终**分片总数（构造中会变，
 *   最后统一覆盖）。
 */
export interface SentencePart {
  /** 分片行文本（发给引擎的内容）。 */
  text: string
  /** 分片前缀（换行 / 空白，不发给引擎）。 */
  prefix: string
  /** 分片后缀（换行 / 空白，不发给引擎）。 */
  suffix: string
  /** 原句序号。 */
  index: number
  /** 分片在原句内的序号。 */
  partIndex: number
  /** 原句的最终分片总数。 */
  sentenceTotalParts: number
}

/** 待分片的句子（原版送进批次层的最小单位）。 */
export interface SplittableSentence {
  /** 送进批次层的文本（**可能含换行**）。 */
  text: string
}

/**
 * 按行分片：把每个句子按换行拆成「每行一个分片」。
 *
 * 逐字复刻原版批次层「按行分片」函数（`mK_2.js:9739-9809`）：
 *
 * 1. `text.split(/\r?\n/)` 拆行；
 * 2. **空行不产分片**：若已有分片，把换行追加到**最后一个分片的后缀**；
 *    否则累加进**前缀**；
 * 3. 非空行且行长超过单请求字符上限时，再走「长行细分」
 *    （`mK_2.js:9826-9845`）；每个子片独立成分片；
 * 4. 每个分片带 `index` / `partIndex` / `sentenceTotalParts` /
 *    `prefix` / `suffix`；
 * 5. 循环末尾：若**还有下一行**，给最后一个分片后缀追加换行
 *    （**行间换行保留**）；
 * 6. 收尾把所有分片的 `sentenceTotalParts` 统一改成该原句的最终总数。
 *
 * ⚠️ **两个「自增」的不一致是原版行为，照抄不修**：
 * 构造过程中同一原句的 `sentenceTotalParts` 逐片自增，
 * 最后才被统一覆盖成最终总数。
 *
 * ⚠️ **长行细分的边界**：原版用「句法切分器」（`jV.js:694` 起），
 * 其内部依赖语言检测与缩写表。本项目**未复刻**该切分器
 * ⇒ 长行分支改用「按空白回退切分」（`mK_2.js:9846-9868` 的等价物）。
 * 该分支**出厂不触发**（实测 2322 个请求项无一超过 1800 字符，
 * 最长 667）⇒ 属**已知差异**，登记在 `ALIGNMENT` F-041 / F-051。
 *
 * @param sentences 待分片的句子（顺序 = DOM 顺序）
 * @param maxTextLength 单请求字符上限（超长行才走细分）
 */
export function splitSentenceParts<T extends SplittableSentence>(
  sentences: T[],
  maxTextLength: number,
): SentencePart[] {
  const parts: SentencePart[] = []
  /** 每个原句的最终分片总数（按原句序号索引）。 */
  const totals: number[] = []

  for (let index = 0; index < sentences.length; index += 1) {
    const sentence = sentences[index]
    const lines = sentence.text.split(/\r?\n/)
    /** 当前原句已产出的分片。 */
    const own: SentencePart[] = []
    /**
     * 首个分片之前累积的换行。
     *
     * ⚠️ **原版从不清空它**（`mK_2.js:9748` 声明，`:9793` 读取，
     * 全函数无赋值）⇒ 一旦累积，后续**每一个**短行分片都会带上它。
     * 且**长行分支**里同名变量被解构赋值**遮蔽**（`mK_2.js:9767`）
     * ⇒ 外层累积在那条路径上**被丢弃**。
     * ⇒ 两处都照抄，**不「修」**（原版行为，见 F-041 的「照抄不修」铁律）。
     *
     * 实际可达性：文本形态的文本部件都过了 `trim()`，
     * 首行几乎不可能为空 ⇒ 该分支在真实数据上基本不触发。
     */
    let prefix = ''
    let total = 0

    for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
      const line = lines[lineIndex]
      if (line.trim() === '') {
        // **空行不产分片**：换行累加到前一个分片的后缀；还没有分片则累加到前缀。
        if (own.length > 0) {
          if (lineIndex < lines.length - 1) {
            own[own.length - 1].suffix += '\n'
          }
        } else {
          prefix += '\n'
        }
        continue
      }

      if (line.length > maxTextLength) {
        // **长行细分**（原版 `mK_2.js:9763-9786`）：
        // 分片的前缀 / 后缀来自细分结果，**不消费**外层累积。
        for (const chunk of splitLongLine(line, maxTextLength)) {
          total += 1
          own.push({
            text: chunk.text,
            prefix: chunk.prefix,
            suffix: chunk.suffix,
            index,
            partIndex: total - 1,
            sentenceTotalParts: total,
          })
        }
      } else {
        total += 1
        own.push({
          text: line,
          prefix,
          suffix: '',
          index,
          partIndex: total - 1,
          sentenceTotalParts: total,
        })
      }

      // **行间换行保留**：不是最后一行 ⇒ 给最后一个分片后缀追加换行。
      if (own.length > 0 && lineIndex < lines.length - 1) {
        own[own.length - 1].suffix += '\n'
      }
    }

    totals[index] = total
    parts.push(...own)
  }

  // 收尾：把每个分片的分片总数统一改成该原句的最终总数。
  for (const part of parts) {
    part.sentenceTotalParts = totals[part.index] ?? part.sentenceTotalParts
  }
  return parts
}

/**
 * 长行细分（对照原版 `mK_2.js:9826-9852`）。
 *
 * 原版的结构是：
 * 1. 先用「句法切分器」（`jV.js:694` 起）切成若干片段；
 * 2. 每个片段 `trim()` 后按「首次出现位置」切成 `prefix` / `text` / `suffix`；
 * 3. **若只切出 1 片**、且原文比上限长、且**末尾不是纯标点**
 *    ⇒ 再走「按空白回退切分」（`mK_2.js:9854-9877`），
 *    **只有回退结果能无损拼回原文**（`prefix+text+suffix` 逐片拼起来
 *    必须 `===` 原文）才采用；
 * 4. 否则采用第 1 步的结果。
 *
 * ⚠️ **本项目只复刻了第 3、4 步**：第 1 步的句法切分器（依赖语言检测
 * 与缩写表）未复刻，改用「按空白切」作为替身。
 * ⇒ **已知差异**：切点可能与原版不同（原版按句子边界，本实现按空白）。
 * **该分支出厂不触发**（实测所有抓包的请求项均未超过 1800 字符，
 * 最长 667）⇒ 登记为已知差异，不在本轮补齐
 * （补齐需复刻整套句法切分器，收益为零）。见 `ALIGNMENT` F-041 / F-051。
 */
function splitLongLine(
  line: string,
  maxLength: number,
): { text: string; prefix: string; suffix: string }[] {
  // 第 1 步：句法切分器（替身：按空白切，每片不超过上限）。
  const pieces = splitByWhitespace(line, maxLength)
  // 第 2 步：每片 trim 后切出前缀 / 文本 / 后缀。
  const normalized = pieces.map((piece) => {
    const text = piece.trim()
    return {
      text,
      prefix: piece.slice(0, piece.indexOf(text)),
      suffix: piece.slice(piece.indexOf(text) + text.length),
    }
  })
  // 第 3 步：只切出 1 片 + 原文超长 + 末尾不是纯标点 ⇒ 走空白回退。
  const trimmedTail = line.replace(/\s+$/, '')
  if (
    normalized.length === 1 &&
    line.length > maxLength &&
    skipTrailingPunctuation(trimmedTail, maxLength) !== trimmedTail.length
  ) {
    const fallback = splitByWhitespaceFallback(line, maxLength)
    // 只有**无损**才采用（逐片 `prefix+text+suffix` 拼起来必须 === 原文）。
    if (fallback.map((chunk) => chunk.prefix + chunk.text + chunk.suffix).join('') === line) {
      return fallback
    }
  }
  // 第 4 步：采用第 1 步的结果。
  return normalized
}

/**
 * 跳过末尾的标点（对照原版 `mK_2.js:719-724`）。
 *
 * 从下标 `start` 起跳过连续的句末标点，返回停下来的下标。
 */
function skipTrailingPunctuation(text: string, start: number): number {
  let index = start
  while (index < text.length && /[.?!。？！…"'’”»›)\]}）］｝】〕〉》」』]/u.test(text[index])) {
    index += 1
  }
  return index
}

/**
 * 按空白切分（**句法切分器的替身**）。
 *
 * 对照原版句法切分器的**无标点回退**（`jV.js:993-1027`）：
 * 逐个空白分隔的词累加，**累加后超过上限就断开**；
 * 单个词本身就超长 ⇒ 单独成片（不切）。
 *
 * ⇒ 与原版的差别只在「切点」：原版优先在标点处断，
 * 本实现只能在空白处断。**该分支出厂不触发**（见上方注释）。
 */
function splitByWhitespace(line: string, maxLength: number): string[] {
  // ⚠️ **原版 `Of()` 在 `maxLength` 为 0 / 空文本时返回 `[]`**
  // （`jV.js:694` 起的句法切分器）⇒ 该长行**不产任何分片** ⇒
  // **该行内容丢失** —— 原版行为，照抄不修。
  if (maxLength <= 0 || line === '') return []
  const pieces: string[] = []
  let current = ''
  for (const word of line.split(/\s+/)) {
    if (!word) continue
    const candidate = current ? `${current} ${word}` : word
    if (candidate.length <= maxLength) {
      current = candidate
    } else if (current) {
      pieces.push(current)
      current = word
    } else {
      pieces.push(word)
    }
  }
  if (current) pieces.push(current)
  return pieces
}

/**
 * 空白回退切分（对照原版 `mK_2.js:9854-9877`）。
 *
 * 原版的语义：从上限位置往回扫，**先记下遇到空白**，
 * 再继续往回直到遇到**非空白**字符 ⇒ 在那里断开（断点含该非空白字符）。
 * 前后的空白由 `prefix` / `suffix` 承载 ⇒ **逐片拼回可无损还原原文**。
 */
function splitByWhitespaceFallback(
  line: string,
  maxLength: number,
): { text: string; prefix: string; suffix: string }[] {
  const chunks: { text: string; prefix: string; suffix: string }[] = []
  let rest = line
  while (rest.length >= maxLength) {
    let cut = -1
    let seenSpace = false
    for (let i = maxLength; i > 0; i -= 1) {
      if (/\s/.test(rest[i])) {
        seenSpace = true
      } else if (seenSpace) {
        cut = i
        break
      }
    }
    if (cut <= 0) break
    const head = rest.substring(0, cut + 1)
    const text = head.trim()
    chunks.push({
      text,
      prefix: head.slice(0, head.indexOf(text)),
      suffix: head.slice(head.indexOf(text) + text.length),
    })
    rest = rest.substring(cut + 1)
  }
  const text = rest.trim()
  chunks.push({
    text,
    prefix: rest.slice(0, rest.indexOf(text)),
    suffix: rest.slice(rest.indexOf(text) + text.length),
  })
  return chunks
}

/**
 * 译文侧按分片序号合并（对照原版 `mK_2.js:17773-17820`）。
 *
 * 原版：把同一原句的所有分片译文按 `partIndex` 放进一个定长数组，
 * 全部到齐后 `join("")`（**前缀 / 后缀在拼回时由调用方加上**）
 * ⇒ 译文文本与原文的换行位置一致，**DOM 不拆、不插 `<br>`**。
 *
 * @param parts 该原句的分片列表（按 `partIndex` 升序）
 * @param translations 每个分片的译文（与 `parts` 同序）
 * @returns 合并后的译文；**缺任一分片则返回 null**（原版会等齐再回调）
 */
export function mergeTranslatedParts(parts: SentencePart[], translations: string[]): string | null {
  if (parts.length === 0) return null
  const total = parts[0].sentenceTotalParts
  const slots: (string | null)[] = new Array(total).fill(null)
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i]
    const translation = translations[i]
    if (typeof translation !== 'string') return null
    slots[part.partIndex] = translation
  }
  for (const slot of slots) {
    if (slot === null) return null
  }
  return slots.join('')
}

/**
 * 把分片的「前缀 + 译文 + 后缀」拼回完整原文形态。
 *
 * 对照原版 `mK_2.js:17808-17816`：合并时**前缀 / 后缀夹在译文两侧**，
 * ⇒ 换行位置与原文一致。
 *
 * ⚠️ 原版的前缀 / 后缀是在**译后回调**里加的（`pse.js:211-225`），
 * 本函数把这一步显式化。
 */
export function assembleTranslatedSentence(
  parts: SentencePart[],
  translations: string[],
): string | null {
  const merged = mergeTranslatedParts(parts, translations)
  if (merged === null) return null
  let out = ''
  for (let i = 0; i < parts.length; i += 1) {
    out += parts[i].prefix + translations[i] + parts[i].suffix
  }
  return out
}

// ---------------------------------------------------------------------------
// 分片译文的跨批次累加器（对照原版 `rh()` 的状态表）
// ---------------------------------------------------------------------------

/** 一个原句的分片译文状态（对照原版 `rh()` 的 `e[t]`）。 */
interface SentenceSlots {
  /** 每个分片的译文（未到位的为 null）；长度 = `sentenceTotalParts`。 */
  texts: (string | null)[]
  /** 每个分片的「前缀 + 译文 + 后缀」（未到位的为 null）。 */
  chunks: (string | null)[]
  /** 是否已失败（原版 `hasError`：失败后忽略后续分片）。 */
  failed: boolean
}

/**
 * 分片译文的**跨批次累加器**（对照原版 `rh()` mK_2.js:17773-17820）。
 */
export interface PartAccumulator {
  /** 落位一个分片的译文（原版 `e[t].translatedTexts[n.partIndex] = …`）。 */
  accept(part: SentencePart, translation: string): void
  /** 标记该原句失败（原版 `rh()` 的错误分支：`hasError = true`）。 */
  fail(index: number): void
  /** 该原句是否已失败。 */
  failed(index: number): boolean
  /** 该原句的分片是否已到齐。 */
  complete(index: number): boolean
  /**
   * 取该原句合并后的译文（到齐才有），取走后清除该原句的状态。
   * 返回 null = 未到齐。
   */
  take(index: number): string | null
}

/**
 * 建一个分片译文累加器。
 *
 * **为什么必须跨批次**（原版证据）：
 * - 原版 `multipleTranslate()`（`qn.js:131-147`）建 `let s = []`（状态表），
 *   传给**每一批**（`lBe()` → `xBe()` → `rh()`）⇒ 状态**跨批次存活**；
 * - 批次是按**分片**贪心切的（`Y$` 的 `y + S.text.length > o` /
 *   `tempSentences.length >= n`）⇒ **批次边界可能切在句子中间**
 *   （一个句子的第 1 片在第 N 批、第 2 片在第 N+1 批）。
 * ⇒ 若按批合并，该句永远等不齐 ⇒ **整句漏译**。
 *
 * **合并语义**（原版 `pse.js:222`）：前缀 / 后缀在**回调时**就加到
 * 该分片译文两侧 ⇒ 最后 `join("")` ⇒ 换行位置与原文一致，DOM 不拆。
 */
export function createPartAccumulator(): PartAccumulator {
  const states = new Map<number, SentenceSlots>()
  return {
    accept(part, translation) {
      let state = states.get(part.index)
      if (!state) {
        state = {
          texts: new Array(part.sentenceTotalParts).fill(null),
          chunks: new Array(part.sentenceTotalParts).fill(null),
          failed: false,
        }
        states.set(part.index, state)
      }
      // 原版 `rh()` 的错误分支：`if (e[t].hasError) return;`
      // ⇒ 已失败的原句忽略后续分片。
      if (state.failed) return
      state.texts[part.partIndex] = translation
      state.chunks[part.partIndex] = part.prefix + translation + part.suffix
    },
    fail(index) {
      const state = states.get(index)
      if (state) {
        state.failed = true
        state.texts = []
        state.chunks = []
      } else {
        states.set(index, { texts: [], chunks: [], failed: true })
      }
    },
    failed(index) {
      return states.get(index)?.failed === true
    },
    complete(index) {
      const state = states.get(index)
      if (!state || state.failed) return false
      if (state.texts.length === 0) return false
      return state.texts.every((text) => text !== null)
    },
    take(index) {
      const state = states.get(index)
      if (!state) return null
      if (state.failed) {
        states.delete(index)
        return null
      }
      if (state.texts.length === 0 || state.texts.some((text) => text === null)) return null
      const text = state.chunks.map((chunk) => chunk ?? '').join('')
      states.delete(index)
      return text
    },
  }
}
