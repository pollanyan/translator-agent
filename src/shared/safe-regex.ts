/**
 * 受限的正则构造。
 *
 * 背景：配置里存在**动态正则**（原版 `ignoreResRegexs` 拒答过滤、站点规则的 URL 通配），
 * 直接 `new RegExp(userControlled)` 会有 ReDoS 风险（semgrep 规则
 * `javascript.lang.security.audit.detect-non-literal-regexp`）。
 *
 * 措施：
 * 1. 模式长度上限（超出视为不匹配，不执行）；
 * 2. 被测文本长度上限（超出则截断后再匹配）；
 * 3. 编译结果缓存，避免重复编译。
 *
 * 参见 docs/delivery/DESIGN.md §4.5.4（拒答过滤）、§5.3（站点规则匹配）。
 */

/** 模式最大长度。 */
export const MAX_PATTERN_LENGTH = 500
/** 被测文本最大长度（截断后再匹配）。 */
export const MAX_TEST_TEXT_LENGTH = 10_000

/** 编译缓存。 */
const cache = new Map<string, RegExp | null>()

/**
 * 安全地编译一个正则。
 *
 * @param pattern 正则源
 * @returns 编译结果；模式过长或语法错误时返回 null
 */
export function safeCompile(pattern: string): RegExp | null {
  if (pattern.length > MAX_PATTERN_LENGTH) return null
  if (cache.has(pattern)) {
    return cache.get(pattern) ?? null
  }
  let compiled: RegExp | null
  try {
    // 这是全项目**唯一**的动态正则构造点（见 .semgrep.yml 的豁免说明）。
    // 缓解措施：模式长度上限（MAX_PATTERN_LENGTH）+ 编译缓存 + 被测文本截断。
    // nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp.detect-non-literal-regexp
    compiled = new RegExp(pattern)
  } catch {
    compiled = null
  }
  cache.set(pattern, compiled)
  return compiled
}

/**
 * 用动态正则测试文本（带长度与缓存保护）。
 *
 * @param pattern 正则源
 * @param text 被测文本
 * @returns 是否匹配；模式无效或超长时返回 false
 */
export function safeTest(pattern: string, text: string): boolean {
  const compiled = safeCompile(pattern)
  if (!compiled) return false
  const target = text.length > MAX_TEST_TEXT_LENGTH ? text.slice(0, MAX_TEST_TEXT_LENGTH) : text
  try {
    return compiled.test(target)
  } catch {
    return false
  }
}

/**
 * 带 flags 的安全正则测试。
 *
 * 原版 `HC()`（content_main.js @1373569）读 `generalRule.excludeSelectorsRegexes`
 * 里的 `"/pattern/flags"` 字符串：`new RegExp(body, flags)`；普通字符串则用
 * `new RegExp(raw, "gi")`。`safeCompile` 不带 flags，会丢掉 `i` 的忽略大小写
 * 语义（例：`"^Model$"` 原版是大小写不敏感的），所以单独开一个入口。
 *
 * 与 `safeCompile` 同样的防护：模式长度上限、文本截断、编译缓存、语法兜底。
 */
export function safeTestWithFlags(pattern: string, flags: string, text: string): boolean {
  if (pattern.length > MAX_PATTERN_LENGTH) return false
  const key = `${pattern}\u0000${flags}`
  let compiled = cache.get(key)
  if (!cache.has(key)) {
    try {
      // 模式长度已限；flags 由调用方从受限的 `[a-z]{0,4}` 解析。
      // nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp.detect-non-literal-regexp
      compiled = new RegExp(pattern, flags)
    } catch {
      compiled = null
    }
    cache.set(key, compiled)
  }
  if (!compiled) return false
  const target = text.length > MAX_TEST_TEXT_LENGTH ? text.slice(0, MAX_TEST_TEXT_LENGTH) : text
  try {
    // 带 `g` 的正则会改 lastIndex，逐次重置避免跨调用串味。
    compiled.lastIndex = 0
    return compiled.test(target)
  } catch {
    return false
  }
}

/**
 * 把带 `*` 通配的模式安全地转成匹配用的正则。
 *
 * 只允许 `*` 作为通配符（站点规则的域名/URL 匹配语义，DESIGN §5.3），
 * 其余字符按字面量转义。
 *
 * @param pattern 带通配的模式
 * @returns 正则；模式过长时返回 null
 */
export function safeWildcard(pattern: string): RegExp | null {
  if (pattern.length > MAX_PATTERN_LENGTH) return null
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')
  try {
    // 通配符模式经字面量转义后构造；模式长度已由 MAX_PATTERN_LENGTH 限制。
    // nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp.detect-non-literal-regexp
    return new RegExp(`^${escaped}$`)
  } catch {
    return null
  }
}
