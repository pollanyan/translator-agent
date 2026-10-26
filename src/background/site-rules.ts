/**
 * 站点规则的加载与合并。
 *
 * 证据：recovery/original-default-config.json → `rules`（797 条）
 *       口径：docs/DESIGN.md §5.2（合并语义）、§5.3（匹配算法）
 *
 * 规则以 JSON 数据文件随扩展打包（`dist/site-rules.json`，构建脚本生成），
 * 运行时读取一次并缓存 —— 不打进 bundle（否则大 500KB+）。
 */

import {
  mergeRule,
  selectMatchingRules,
  type SiteRule,
} from '../shared/schema/site-rules.ts'
import type { GeneralRule, UserSettings } from '../shared/schema/user-settings.ts'

let cached: SiteRule[] | null = null

/** 读取站点规则（只读一次）。 */
async function loadSiteRules(): Promise<SiteRule[]> {
  if (cached) return cached
  try {
    const response = await fetch(chrome.runtime.getURL('site-rules.json'))
    const data = (await response.json()) as unknown
    cached = Array.isArray(data) ? (data as SiteRule[]) : []
  } catch {
    cached = []
  }
  return cached
}

/**
 * 按 URL 合并命中的站点规则。
 *
 * 匹配顺序：DESIGN §5.3 —— `matches` 命中即应用；`excludeMatches` 命中则跳过；
 * `selectorMatches` 命中页面元素也应用；多条命中按数组顺序依次合并。
 */
export async function applySiteRules(
  settings: UserSettings,
  url: string | undefined,
): Promise<UserSettings> {
  if (!url) return settings
  const rules = await loadSiteRules()
  const matched = selectMatchingRules(rules, url)
  if (!matched.length) return settings
  let generalRule: GeneralRule = { ...settings.generalRule }
  for (const rule of matched) {
    generalRule = mergeRule(generalRule, rule)
  }
  return { ...settings, generalRule }
}
