/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * 站点规则的加载与合并。
 *
 * 证据：`recovery-v1.35.4-unpack/original-1354/default_config.json` → `rules`（808 条）
 *       口径：docs/delivery/DESIGN.md §5.2（合并语义）、§5.3（匹配算法）
 *
 * 规则以 JSON 数据文件随扩展打包（`dist/site-rules.json`，构建脚本生成），
 * 运行时读取一次并缓存 —— 不打进 bundle（否则大 500KB+）。
 */

import { mergeRule, selectMatchingRules, type SiteRule } from '../shared/schema/site-rules.ts'
import { applyFactoryMigrations } from '../shared/schema/user-settings.ts'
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
  // ⚠️ 2026-12-08（F-340）：**无论 URL 是否命中站点规则**，出厂迁移指令
  //   （`add_v.[x.y.z]`）都必须先归并进 `generalRule` —— 原版真机消融实验证明：
  //   删掉出厂 `preTranslateLimiter.add_v.[1.12.1]` 后，设置页「网页翻译范围」
  //   的初始高亮从 `main-side` 变回 `main`。此前这里 `!url` 或 `!matched`
  //   就提前 return，迁移永远不执行 ⇒ 出厂口径算成 `main`。
  // 只在**确实有** `add_v` / `add` 迁移指令时才换对象 —— 否则保持原引用
  // （`applySiteRules` 在「无 URL / 无命中」时返回同一对象的合同有单测守着）。
  const migrated = applyFactoryMigrations(settings.generalRule)
  let generalRule: GeneralRule = migrated
  if (!url) return migrated === settings.generalRule ? settings : { ...settings, generalRule }
  const rules = await loadSiteRules()
  const matched = selectMatchingRules(rules, url)
  if (!matched.length) {
    return migrated === settings.generalRule ? settings : { ...settings, generalRule }
  }
  for (const rule of matched) {
    generalRule = mergeRule(generalRule, rule)
  }
  return { ...settings, generalRule }
}

/**
 * 查询某 URL 命中的站点规则（设置页「站点规则」只读视图 + `rule:match` 消息）。
 *
 * 此前 `rule:match` 是硬编码的空数组 stub —— 现在与 `applySiteRules`
 * 共用同一份 `selectMatchingRules`，保证「实际生效的规则」与
 * 「界面显示的规则」一致。
 */
/**
 * 当前 URL 命中的站点规则 id 列表（按合并顺序）。
 *
 * 原版 `Ex()` @658402 → background `getMatchRule` 返回**一条**带 `id` 的规则，
 * `rYe()` 用 `n.rule.id != r?.id` 判断 SPA 换页后是否要重建翻译会话。
 * 本项目一次可能命中多条规则，用「有序 id 序列」作为等价的规则指纹。
 */
export async function matchSiteRuleIds(url: string | undefined): Promise<string[]> {
  if (!url) return []
  const rules = await loadSiteRules()
  return selectMatchingRules(rules, url).map((rule) => String(rule.id ?? ''))
}

export async function matchSiteRules(url: string | undefined): Promise<{
  total: number
  matched: { id: string; matches: string[] }[]
  /** 命中规则合并后的**站点建议**翻译模式（原版 popup `ctx.rule.translationMode`）。 */
  translationMode: 'dual' | 'translation' | null
}> {
  const rules = await loadSiteRules()
  if (!url) return { total: rules.length, matched: [], translationMode: null }
  const selected = selectMatchingRules(rules, url)
  const matched = selected.map((rule) => ({
    id: String(rule.id ?? ''),
    matches: Array.isArray(rule.matches) ? rule.matches.map(String) : [],
  }))
  // 原版按合并顺序取**最后一条**给 `translationMode` 的规则值
  // （`mergeRule` 的裸键语义是「后覆盖前」，见 DESIGN §5.2）。
  let mergedTranslationMode: string | undefined
  for (const rule of selected) {
    const value = (rule as Record<string, unknown>)['translationMode']
    if (value !== undefined) mergedTranslationMode = String(value)
  }
  const translationMode =
    mergedTranslationMode === 'translation' || mergedTranslationMode === 'dual'
      ? mergedTranslationMode
      : null
  return { total: rules.length, matched, translationMode }
}
