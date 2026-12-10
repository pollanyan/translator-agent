/**
 * AI 专家（AI Assistant）配置 schema。
 *
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移，无法直接对应，保留原坐标只为可追溯。
 *
 * 证据（v1.35.4 `recovery-v1.35.4-unpack/original-1354/`）：
 *
 * - **存储分层**（`options_v2.js` 的 `P7e()` @4325921）：
 *   ```js
 *   let [r, i] = await Promise.all([n.getLocalConfig(), n.getUserConfig()])
 *   let o = (r.aiAssistants || []).filter(l => l.id !== t.id)
 *   e === "install" && o.push(t)
 *   o.sort((l, u) => (l.priority || 0) - (u.priority || 0))
 *   let a = { ...r, aiAssistants: o }
 *   let s = { ...i, aiAssistantIds: KM(i.aiAssistantIds, o, e === "uninstall" ? t.id : void 0) }
 *   ```
 *   ⇒ `aiAssistants`（已安装专家的**完整对象**）在 localConfig；
 *   `aiAssistantIds`（id 清单）在 userConfig。
 *
 * - **安装源**（`options_v2.js` 的 `t6()` @995225）：
 *   `api/plugins/<id>.json` ⇒ 安装的是**完整专家对象**，不是目录摘要
 *   （`meta.json` 只有 `id / version / extensionVersion / name / description /
 *   avatar / i18n / priority`）。
 *
 * - **消费侧投影**（`background.js` 的 `Vk()` @994631）：
 *   专家覆盖服务配置时**只投影这 16 个键**（其余字段不进服务配置）：
 *   `env / prompt / systemPrompt / multipleSystemPrompt / multiplePrompt /
 *   subtitlePrompt / langOverrides / temperature / maxTextGroupLengthPerRequest /
 *   maxTextLengthPerRequest / maxTokensRatio / minTokensRatio /
 *   maxTextGroupLengthPerRequestForSubtitle / strictPrompt / aiBatch`
 *   （`aiBatch` 经 `gb()` 合并）+ `null` 值删除。
 *
 * - **匹配语义**（`background.js` 的 `qk()` @993412 / `content_main.js` 的 `rO()`）：
 *   `assistantId` 为 `common` / 空 ⇒ 不启用；按 id 精确命中优先，否则按
 *   `matches` / `excludeMatches`（站点通配）过滤，再按 `languageMatches`
 *   （`"<源>2<目标>"`，`auto` 匹配任意）过滤，取**第一个**命中。
 *
 * - **排序**：`priority` 升序（`P7e()` 的 `o.sort`）。
 */

import { z } from 'zod'

/**
 * 专家的站点匹配规则。
 *
 * 证据：`background.js` `qk()` 的 `s.matches` / `s.excludeMatches` /
 * `s.languageMatches`；`content_main.js` `rO()` 同。
 */
export const aiAssistantMatchesSchema = z.object({
  /** 命中的站点通配模式（原版 `matches`）。 */
  matches: z.array(z.string()).nullish(),
  /** 排除的站点通配模式（原版 `excludeMatches`）。 */
  excludeMatches: z.array(z.string()).nullish(),
  /**
   * 语言对匹配（原版 `languageMatches`）。
   *
   * 形如 `"en2zh-CN"` / `"auto2zh-CN"`；`auto` 匹配任意一侧。
   * 缺省 / 空 ⇒ 不按语言过滤。
   */
  languageMatches: z.array(z.string()).nullish(),
})
export type AiAssistantMatches = z.infer<typeof aiAssistantMatchesSchema>

/**
 * 单个已安装 AI 专家。
 *
 * 字段集合 = 安装源 `api/plugins/<id>.json` 的条目 ∪ 投影键（`Vk()`）。
 * 全部 optional（远端条目字段不齐是常态），且 loose 承载未识别字段
 * （SPEC §5.3：跳过而非报错）。
 */
export const aiAssistantSchema = z.looseObject({
  /** 专家 id（远端 `plugins` 的 key）。必需。 */
  id: z.string(),
  /** 名称（原版 `name`）。 */
  name: z.string().nullish(),
  /** 简介（原版 `description`）。 */
  description: z.string().nullish(),
  /** 头像 URL（原版 `avatar`）。 */
  avatar: z.string().nullish(),
  /** 富文本详情（原版 `details`，详情抽屉里 `sanitize` 后渲染）。 */
  details: z.string().nullish(),
  /** 版本（原版 `version`；`aiAssistantIds` 之外的兼容性判定用）。 */
  version: z.string().nullish(),
  /** 要求的扩展版本（原版 `extensionVersion`；`JM()` 用它判兼容）。 */
  extensionVersion: z.string().nullish(),
  /** 排序优先级（原版 `priority`，升序）。 */
  priority: z.number().nullish(),
  /** 多语言文案（原版 `i18n`，`hK()` 按界面语言回退）。 */
  i18n: z
    .record(z.string(), z.object({ name: z.string().nullish(), description: z.string().nullish() }))
    .nullish(),

  // —— 投影键（`Vk()`：专家覆盖服务配置时生效）——
  /** 环境变量（原版 `env`）。 */
  env: z.record(z.string(), z.string()).nullish(),
  /** 单段用户提示词（原版 `prompt`）。 */
  prompt: z.string().nullish(),
  /** 系统提示词（原版 `systemPrompt`）。 */
  systemPrompt: z.string().nullish(),
  /** 多段系统提示词（原版 `multipleSystemPrompt`）。 */
  multipleSystemPrompt: z.string().nullish(),
  /** 多段用户提示词（原版 `multiplePrompt`）。 */
  multiplePrompt: z.string().nullish(),
  /** 字幕提示词（原版 `subtitlePrompt`）。 */
  subtitlePrompt: z.string().nullish(),
  /** 分语言提示词覆盖（原版 `langOverrides`，`db()` 套用）。 */
  langOverrides: z.unknown().nullish(),
  /** 采样温度（原版 `temperature`）。 */
  temperature: z.number().nullish(),
  /** 每批段数上限（原版 `maxTextGroupLengthPerRequest`）。 */
  maxTextGroupLengthPerRequest: z.number().nullish(),
  /** 单请求字符上限（原版 `maxTextLengthPerRequest`）。 */
  maxTextLengthPerRequest: z.number().nullish(),
  /** 字幕每批段数（原版 `maxTextGroupLengthPerRequestForSubtitle`）。 */
  maxTextGroupLengthPerRequestForSubtitle: z.number().nullish(),
  /** 输出 token 比例上限（原版 `maxTokensRatio`）。 */
  maxTokensRatio: z.number().nullish(),
  /** 输出 token 比例下限（原版 `minTokensRatio`）。 */
  minTokensRatio: z.number().nullish(),
  /** 严格提示词（原版 `strictPrompt`）。 */
  strictPrompt: z.boolean().nullish(),
  /** 批量配置（原版 `aiBatch`，`gb()` 合并）。 */
  aiBatch: z.unknown().nullish(),

  // —— 匹配 / 开关 ——
  /** 站点 / 语言匹配规则。 */
  matches: z.array(z.string()).nullish(),
  /** 排除的站点模式。 */
  excludeMatches: z.array(z.string()).nullish(),
  /** 语言对匹配。 */
  languageMatches: z.array(z.string()).nullish(),
  /** 是否启用 HTML 标签渲染（原版 `enableRenderHtmlTag`）。 */
  enableRenderHtmlTag: z.boolean().nullish(),
  /** 仅译文（原版 `onlyTranslation`；`y7e()` 读取）。 */
  onlyTranslation: z.boolean().nullish(),
  /** 是否为自定义专家（原版 `custom`）。 */
  custom: z.boolean().nullish(),
  /**
   * 运行时标记：解析出的专家所服务的翻译服务 id。
   *
   * 证据：`content_main.js` `au()` 的 `o && { ...o, applyTranslationService: t }`；
   * `background.js` `qk()` 的 `n?.applyTranslationService == e.translationService`
   * 短路。**不落盘**，仅在单次请求内有效。
   */
  applyTranslationService: z.string().nullish(),
})
export type AiAssistant = z.infer<typeof aiAssistantSchema>

/**
 * 已安装专家列表（原版 localConfig 的 `aiAssistants`）。
 *
 * 排序：按 `priority` 升序（`P7e()` 的 `o.sort((l, u) => (l.priority||0)-(u.priority||0))`）。
 * 本 schema **不**强制排序 —— 写入侧负责，读取侧容忍任意顺序（`qk()` / `rO()`
 * 都是 `find` / `filter` 语义，顺序只影响「取第一个命中」）。
 */
export const aiAssistantsSchema = z.array(aiAssistantSchema).default([])
export type AiAssistants = z.infer<typeof aiAssistantsSchema>

/**
 * 用户自定义专家列表（原版 userConfig 的 `customAiAssistants`）。
 *
 * 证据：`content_main.js` `mWe()` —— 自定义专家按 id **覆盖**已安装列表里的同 id 项
 * （`findIndex` 命中则替换，否则 push），最终一起参与匹配。
 */
export const customAiAssistantsSchema = z.array(aiAssistantSchema).default([])
export type CustomAiAssistants = z.infer<typeof customAiAssistantsSchema>

/**
 * **出厂预装**的专家 id 清单（原版 `default_config.json` 顶层 `aiAssistantIds`，**逐字**）。
 *
 * 证据：`recovery-v1.35.4-unpack/original-1354/default_config.json`（22 条，
 * 含原版数据自带的重复 `fiction`）—— 出厂 `aiAssistants`（完整对象）为**空**，
 * 由启动时的对账逻辑拉取缺失项补齐：
 * ```js
 * // content_main.js cqe() @1407138
 * let o = (e.aiAssistantIds || []).filter(l => !i.find(u => u.id === l))   // 声明但未安装
 * let s = [...new Set([...o, ...a])].filter(l => !l.startsWith("custom"))
 * s.length !== 0 && await uqe(s, t, r)      // uqe(): Promise.allSettled 逐个拉 api/plugins/<id>.json
 * ```
 * ⇒ 出厂清单 = 「声明要装的 id」，**不等于**已安装；拉取失败时静默跳过。
 */
export const FACTORY_AI_ASSISTANT_IDS: readonly string[] = Object.freeze([
  'paraphrase',
  'plain-english',
  'paragraph-summarizer-expert',
  'twitter',
  'tech',
  'reddit',
  'paper',
  'news',
  'music',
  'medical',
  'legal',
  'github',
  'game',
  'ecommerce',
  'financial',
  'fiction',
  'ao3',
  'ebook',
  'fiction',
  'design',
  'web3',
  'bilingual-mix',
])

/**
 * 专家 id 清单（原版 userConfig 的 `aiAssistantIds`）。
 *
 * 证据：`options_v2.js` `KM()` @989170：
 * ```js
 * function KM(e, t, n) {
 *   let r = new Set([...e || [], ...t.map(({ id: i }) => i)])
 *   return n && r.delete(n), [...r]
 * }
 * ```
 * ⇒ 已安装列表的 id 并入；卸载时移除指定 id。出厂值见 `FACTORY_AI_ASSISTANT_IDS`。
 */
export const aiAssistantIdsSchema = z.array(z.string()).default([...FACTORY_AI_ASSISTANT_IDS])
export type AiAssistantIds = z.infer<typeof aiAssistantIdsSchema>

/**
 * 合并「已安装 + 自定义」专家列表（原版 `content_main.js` 的 `mWe()` @1465486）。
 *
 * ```js
 * function mWe(e, t) {
 *   let n = [...e.aiAssistants || []]
 *   ;(t.rawUserConfig?.customAiAssistants || []).forEach(i => {
 *     let o = n.findIndex(a => a.id === i.id)
 *     o !== -1 ? (n[o] = i) : n.push(i)
 *   })
 *   return n
 * }
 * ```
 * ⇒ 自定义项按 id **覆盖**同 id 的已安装项，否则追加。
 */
export function mergeAssistantLists(
  installed: readonly AiAssistant[],
  custom: readonly AiAssistant[],
): AiAssistant[] {
  const merged = [...installed]
  for (const item of custom) {
    const index = merged.findIndex((a) => a.id === item.id)
    if (index !== -1) merged[index] = item
    else merged.push(item)
  }
  return merged
}

/**
 * 维护 `aiAssistantIds`（原版 `KM()`，逐字）。
 *
 * @param current 现有 id 清单（`undefined` 视为空）
 * @param installed 安装 / 卸载后的已安装列表
 * @param uninstallId 卸载的专家 id（省略 = 安装路径）
 */
export function syncAssistantIds(
  current: readonly string[] | undefined,
  installed: readonly AiAssistant[],
  uninstallId?: string,
): string[] {
  const ids = new Set([...(current ?? []), ...installed.map(({ id }) => id)])
  if (uninstallId) ids.delete(uninstallId)
  return [...ids]
}

/**
 * 按 `priority` 升序排序（原版 `P7e()` 的 `o.sort`）。
 *
 * `priority` 缺省时按 `0` 处理（`(l.priority || 0) - (u.priority || 0)`）。
 * 返回**新数组**（不原地改入参）。
 */
export function sortAssistantsByPriority(list: readonly AiAssistant[]): AiAssistant[] {
  return [...list].sort((a, b) => (a.priority || 0) - (b.priority || 0))
}
