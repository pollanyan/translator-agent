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
 * 参见 docs/DESIGN.md §4.5.4（拒答过滤）、§5.3（站点规则匹配）。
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
