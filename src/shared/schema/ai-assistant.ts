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
 * 专家站点规则的**补丁式存储**（原版 userConfig 的 `aiAssistantsMatches`）。
 *
 * 证据：`options_v2.js` `E7e()` @4323859 —— 保存规则时**不整表覆盖**，而是
 * 记「相对旧值的变化」，条目本身永远留在专家对象上：
 * ```js
 * function E7e(e, t) {
 *   let n = [...new Set(t.map(r => r.trim()).filter(Boolean))]
 *   return {
 *     matches: [...e.filter(r => !n.includes(r)).map(r => `[-]${r}`),
 *               ...n.filter(r => !e.includes(r)).map(r => `[+]${r}`)],
 *     order: n,
 *   }
 * }
 * ```
 * - `matches`：`[-]x` = 移除、`[+]x` = 新增，无前缀 = 保持（且不重复添加）。
 * - `order`：保存后的**权威顺序**（读取端 `C7e()` 按它重排）。
 *
 * 读取端 `A7e()` @4323569 = `C7e(cA(e || [], t?.matches || []), t?.order)`：
 * 先按补丁增删（`cA()` @297272），再按 `order` 重排（`C7e()` @4323308）。
 * 消费侧 `content_main.js` `pWe()` @1465522 用同一套 `MZ()`（= `cA()` 逐字）套用。
 */
export const aiAssistantsMatchesEntrySchema = z.object({
  matches: z.array(z.string()).default([]),
  order: z.array(z.string()).default([]),
})
export type AiAssistantsMatchesEntry = z.infer<typeof aiAssistantsMatchesEntrySchema>
export const aiAssistantsMatchesSchema = z
  .record(z.string(), aiAssistantsMatchesEntrySchema)
  .default({})
export type AiAssistantsMatches = z.infer<typeof aiAssistantsMatchesSchema>

/**
 * 计算规则表的**补丁**（原版 `E7e()` 逐字）。
 *
 * @param previous 专家对象上现有的 `matches`
 * @param next 表格提交的新值（未去重、未 trim）
 */
export function diffAssistantMatches(
  previous: readonly string[],
  next: readonly string[],
): AiAssistantsMatchesEntry {
  const deduped = [...new Set(next.map((value) => value.trim()).filter(Boolean))]
  return {
    matches: [
      ...previous.filter((value) => !deduped.includes(value)).map((value) => `[-]${value}`),
      ...deduped.filter((value) => !previous.includes(value)).map((value) => `[+]${value}`),
    ],
    order: deduped,
  }
}

/**
 * 套用补丁的**增删**部分（原版 `cA()` @297272 / `content_main.js` `MZ()` @251141，逐字）。
 *
 * ```js
 * function cA(e, t) {
 *   let n = [...e]
 *   for (let r of t)
 *     r.startsWith("[+]") && !n.includes(r.slice(3)) ? n.push(r.slice(3))
 *     : r.startsWith("[-]") ? n = n.filter(i => i !== r.slice(3))
 *     : n.includes(r) || n.push(r)
 *   return n
 * }
 * ```
 *
 * ⚠️ 两处**必须照抄**的边界（不是笔误）：
 * 1. `[-]x` 用 `filter` ⇒ 移除**全部**同名项（不是只删第一个）。
 * 2. `[+]x` 且 `x` **已在**列表里时，第一个条件为假 ⇒ 落到第三分支 ⇒
 *    `n.includes("[+]x")` 为假 ⇒ **把带前缀的原始 token 推进列表**。
 *    写入侧 `E7e()` 只对「旧值里没有的项」发 `[+]`，所以只有「补丁写入后
 *    专家对象的 `matches` 又被别处补上了同一项」才会走到这里。
 */
export function applyAssistantMatchTokens(
  base: readonly string[],
  tokens: readonly string[],
): string[] {
  let merged = [...base]
  for (const token of tokens) {
    if (token.startsWith('[+]') && !merged.includes(token.slice(3))) {
      merged.push(token.slice(3))
    } else if (token.startsWith('[-]')) {
      merged = merged.filter((value) => value !== token.slice(3))
    } else if (!merged.includes(token)) {
      merged.push(token)
    }
  }
  return merged
}

/**
 * 套用补丁并按 `order` 重排（原版 `A7e()` @4323569 = `C7e(cA(e, t.matches), t.order)`）。
 *
 * **只有设置页表单用这个**（读专家的当前规则表）；运行时匹配走
 * `applyAssistantMatchesPatch()`（原版 `pWe()` / `Ret()` **不排 order**）。
 *
 * - `C7e()` @4323308：`order` 里有的按其下标排；`order` 里没有的保持原相对顺序
 *   并排在**后面**；`order` 为空 ⇒ 原样返回。
 */
export function applyAssistantMatches(
  base: readonly string[],
  entry: AiAssistantsMatchesEntry | undefined,
): string[] {
  const merged = applyAssistantMatchTokens(base, entry?.matches ?? [])
  const order = entry?.order
  if (!order?.length) return merged
  const rank = new Map(order.map((value, index) => [value, index]))
  return [...merged].sort((a, b) => {
    const left = rank.get(a)
    const right = rank.get(b)
    if (left === undefined) return right === undefined ? 0 : 1
    if (right === undefined) return -1
    return left - right
  })
}

/**
 * 给**专家列表**套规则补丁（原版 `content_main.js` `pWe()` @1465522 /
 * `options_v2.js` `Ret()` @1606209，逐字）：
 *
 * ```js
 * function pWe(e, t) {
 *   try {
 *     let n = t.rawUserConfig?.aiAssistantsMatches || {}
 *     return e.map(r => { let i = MZ(r.matches || [], n[r.id]?.matches || []); return { ...r, matches: i } })
 *   } catch (n) { return _.error(n), e }
 * }
 * ```
 *
 * ⇒ 运行时**只增删、不按 `order` 重排**（`order` 只服务设置页表单）。
 * 异常时原样返回入参（原版 `catch` 分支）。
 */
export function applyAssistantMatchesPatch(
  assistants: readonly AiAssistant[],
  patches: AiAssistantsMatches | undefined,
): AiAssistant[] {
  try {
    const table = patches ?? {}
    return assistants.map((assistant) => ({
      ...assistant,
      matches: applyAssistantMatchTokens(
        assistant.matches ?? [],
        table[assistant.id]?.matches ?? [],
      ),
    }))
  } catch {
    return [...assistants]
  }
}

/**
 * 保存自定义专家（原版 `I7e()` @4324211，逐字）。
 *
 * ```js
 * function I7e(e, t, n) {
 *   let r = [...e?.customAiAssistants || []], i = r.findIndex(d => d.id === t.id)
 *   if (n && i < 0) throw new Error("Assistant no longer exists")
 *   let o = r[i], a = o?.matches || [],
 *       s = A7e(a, e?.aiAssistantsMatches?.[t.id]),
 *       l = E7e(a, t.matches || []),
 *       u = { ...t, matches: o ? o.matches : [] }
 *   i >= 0 ? r[i] = u : r.push(u)
 *   return l.order.length === s.length && l.order.every((d, g) => d === s[g])
 *     ? { customAiAssistants: r }
 *     : { customAiAssistants: r, aiAssistantsMatches: { ...e?.aiAssistantsMatches, [t.id]: l } }
 * }
 * ```
 *
 * ⇒ **专家对象上的 `matches` 永远保持旧值**（新建 = `[]`），编辑结果只落补丁；
 * 补丁与「当前解析结果」完全一致时**不写** `aiAssistantsMatches`（返回体不含该键）。
 *
 * @param settings 当前设置（读 `customAiAssistants` 与 `aiAssistantsMatches`）
 * @param next 表单提交的专家对象（`matches` 是编辑后的值）
 * @param mustExist `true` = 更新路径，id 不存在时抛错（原版 `n`）
 */
export function saveCustomAssistant(
  settings: {
    customAiAssistants?: readonly AiAssistant[]
    aiAssistantsMatches?: AiAssistantsMatches
  },
  next: AiAssistant,
  mustExist = false,
): { customAiAssistants: AiAssistant[]; aiAssistantsMatches?: AiAssistantsMatches } {
  const list = [...(settings.customAiAssistants ?? [])]
  const index = list.findIndex((assistant) => assistant.id === next.id)
  if (mustExist && index < 0) throw new Error('Assistant no longer exists')
  const existing = list[index]
  const base = existing?.matches ?? []
  const resolved = applyAssistantMatches(base, settings.aiAssistantsMatches?.[next.id])
  const patch = diffAssistantMatches(base, next.matches ?? [])
  const stored: AiAssistant = { ...next, matches: existing ? existing.matches : [] }
  if (index >= 0) list[index] = stored
  else list.push(stored)
  const unchanged =
    patch.order.length === resolved.length && patch.order.every((value, i) => value === resolved[i])
  return unchanged
    ? { customAiAssistants: list }
    : {
        customAiAssistants: list,
        aiAssistantsMatches: { ...(settings.aiAssistantsMatches ?? {}), [next.id]: patch },
      }
}

/**
 * 新建自定义专家的出厂对象（原版 `x7e()` @4317180 逐字）。
 *
 * ```js
 * function x7e(e, t, n) {
 *   let r = e.translationServices?.openai
 *   return {
 *     id: t, name: n, avatar: "", priority: 0, custom: true, description: "",
 *     version: "1.0.0", extensionVersion: "1.4.10", details: "", author: "",
 *     homepage: "", props: [], matches: [], env: {},
 *     systemPrompt: r?.systemPrompt || "", prompt: r?.prompt || "",
 *     multipleSystemPrompt: "", multiplePrompt: r?.multiplePrompt || "",
 *     subtitlePrompt: r?.subtitlePrompt || "", langOverrides: [], heat: 0, i18n: {},
 *     maxTextGroupLengthPerRequest: r?.maxTextGroupLengthPerRequest || 1,
 *     aiBatch: { mode: "recommended",
 *                taskSystemPrompt: r?.aiBatch?.taskSystemPrompt
 *                  || e.translationServices.ai?.aiBatch?.taskSystemPrompt || "",
 *                userPrompt: r?.aiBatch?.userPrompt },
 *   }
 * }
 * ```
 *
 * ⚠️ 提示词**预填自 OpenAI 服务级配置**（`translationServices.openai`），
 * `aiBatch` 模式固定 `recommended`。`extensionVersion` 是原版写死的 `"1.4.10"`
 * （不是当前扩展版本）—— 逐字照抄。
 *
 * @param openaiService `translationServices.openai`（缺失 ⇒ 全部提示词为空）
 * @param aiService `translationServices.ai`（`aiBatch.taskSystemPrompt` 的次级回退）
 * @param id 专家 id（原版 `custom-${crypto.randomUUID().slice(0, 8)}`）
 * @param name 显示名（原版 `${customAiAssistant}-${z.length + 1}`）
 */
export function createCustomAssistant(
  openaiService: Record<string, unknown> | undefined,
  aiService: Record<string, unknown> | undefined,
  id: string,
  name: string,
): AiAssistant {
  const openai = openaiService ?? {}
  const openaiBatch = (openai.aiBatch ?? {}) as Record<string, unknown>
  const aiBatch = ((aiService ?? {}).aiBatch ?? {}) as Record<string, unknown>
  return {
    id,
    name,
    avatar: '',
    priority: 0,
    custom: true,
    description: '',
    version: '1.0.0',
    extensionVersion: '1.4.10',
    details: '',
    author: '',
    homepage: '',
    props: [],
    matches: [],
    env: {},
    systemPrompt: (openai.systemPrompt as string) || '',
    prompt: (openai.prompt as string) || '',
    multipleSystemPrompt: '',
    multiplePrompt: (openai.multiplePrompt as string) || '',
    subtitlePrompt: (openai.subtitlePrompt as string) || '',
    langOverrides: [],
    heat: 0,
    i18n: {},
    maxTextGroupLengthPerRequest: (openai.maxTextGroupLengthPerRequest as number) || 1,
    aiBatch: {
      mode: 'recommended',
      taskSystemPrompt:
        (openaiBatch.taskSystemPrompt as string) || (aiBatch.taskSystemPrompt as string) || '',
      userPrompt: openaiBatch.userPrompt as string,
    },
  }
}

/**
 * 「仅用于翻译」开关的读写（原版 `y7e()` / `b7e()` @4316614，逐字）。
 *
 * ```js
 * function y7e(e) { return e.disableSameLang !== true }
 * function b7e(e, t) { return { ...e, disableSameLang: !t, strictPrompt: !t } }
 * ```
 * ⇒ 开关**不存 `onlyTranslation`**，而是存 `disableSameLang` + `strictPrompt`：
 * 「仅用于翻译」= 两者都不为 `true`；关闭 ⇒ 两个一起置 `true`。
 */
export function isOnlyTranslation(assistant: AiAssistant): boolean {
  return (assistant as { disableSameLang?: boolean }).disableSameLang !== true
}
export function setOnlyTranslation(assistant: AiAssistant, enabled: boolean): AiAssistant {
  return { ...assistant, disableSameLang: !enabled, strictPrompt: !enabled }
}

/**
 * `aiBatch` 合并（原版 `S7e()` @4317058，逐字）。
 *
 * ```js
 * function S7e(e, t) {
 *   let n = { ...e.aiBatch, ...t }
 *   for (let r of Object.keys(t)) t[r] === undefined && delete n[r]
 *   return { ...e, aiBatch: n }
 * }
 * ```
 * ⇒ 新值里的 `undefined` 表示**清空该键**（继承服务设置），不是写入 `undefined`。
 */
export function mergeAssistantAiBatch(
  assistant: AiAssistant,
  patch: Record<string, unknown>,
): AiAssistant {
  const merged: Record<string, unknown> = {
    ...((assistant.aiBatch ?? {}) as Record<string, unknown>),
    ...patch,
  }
  for (const key of Object.keys(patch)) {
    if (patch[key] === undefined) delete merged[key]
  }
  return { ...assistant, aiBatch: merged }
}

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
