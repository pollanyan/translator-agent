/**
 * 批次切分与分组。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/mK_2.js:9660（`Y$` 切分）
 *       recovery-v1.34.4-unpack/wakaru-unpack/content_main/mK_2.js:9666-9675（按 `from->to` 分组）
 * 抓包实测：tools/capture-original-network.mjs（`tests/comparison/results/network/`）
 *   原版一次 `translate-pa` 请求 = **1800 字符 / ≤50 段**贪心切分；
 *   段落在请求前先按**逐段检测出的源语言**分组，组内保持 DOM 顺序。
 * 参见 docs/delivery/DESIGN.md §2.7。
 *
 * ⚠️ **2026-11-15 更正（F-041）**：本模块只复刻了原版批次函数的
 * **分组 + 贪心分批**两步。原版该函数的第一行会调用「按行分片」函数，
 * 把每个段落按换行拆成「每行一个分片」，换行存进分片的前缀 / 后缀，
 * 译文回来按分片序号合并（`mK_2.js:9665-9667`、`9739-9803`、
 * `pse.js:211-225`）——**这一层在本项目尚未复刻**，即 D-023
 * 「原版 3 段 / 我方 1 段」的真因。
 * 旧注释称「与 `Y$` 逐字对齐」属事实错误，已更正；逐函数取证、
 * 复刻清单与取舍见 `docs/process/ALIGNMENT-ORIGINAL.md` F-041，
 * **方案待用户核对，未开工**。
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
