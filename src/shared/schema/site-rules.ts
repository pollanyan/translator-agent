/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * 站点规则 schema 与合并语义。
 *
 * 证据：`recovery-v1.36.5-unpack/original-1365/default_config.json` → `rules`（814 条）
 * 参见 docs/delivery/DESIGN.md §5。
 *
 * **合并语义**（DESIGN §5.2）：
 *   裸键 = 替换 / `.add` = 追加 / `.remove` = 移除 / `.add_v.[版本]` = 版本门槛追加
 */

import { z } from 'zod'
import { MAX_TEST_TEXT_LENGTH, safeWildcard } from '../safe-regex.ts'

/**
 * 单条站点规则。
 *
 * 规则是**数组**元素（不是对象），每条含 `id` 与若干覆盖字段。
 * 未在本项目消费的字段（`subtitleRule.*` / `imageRule.*` 等排除项相关）
 * 由 loose object 承载但不参与合并（DESIGN §5.4、D-009）。
 */
export const siteRuleSchema = z.looseObject({
  /** 唯一标识。 */
  id: z.string().min(1),
  /** 域名 / URL 通配匹配。 */
  matches: z.union([z.string(), z.array(z.string())]).optional(),
  /** 排除匹配（命中则跳过该规则）。 */
  excludeMatches: z.union([z.string(), z.array(z.string())]).optional(),
  /** 元素选择器匹配。 */
  selectorMatches: z.union([z.string(), z.array(z.string())]).optional(),
})

export type SiteRule = z.infer<typeof siteRuleSchema>

/** 站点规则数组。 */
export const siteRulesSchema = z.array(siteRuleSchema)
export type SiteRules = z.infer<typeof siteRulesSchema>

/**
 * 本项目**消费**的规则字段（DESIGN §5.4）。
 *
 * 只有这些字段参与合并计算；其余字段随规则迁入但不生效。
 */
export const CONSUMED_RULE_FIELDS: ReadonlySet<string> = new Set([
  'id',
  'matches',
  'excludeMatches',
  'selectorMatches',
  'selectors',
  'additionalSelectors',
  'additionalSelectors',
  'excludeSelectors',
  'additionalExcludeSelectors',
  // 按选择器分组的正则排除表（原版 `M9/OGe`）。站点规则可覆盖它；
  // 整页 `body` 口径下由 content 侧按 `Si()` 清空。见 exclude-regexps.ts。
  'excludeSelectorsRegexes',
  // 跳过视口观察器、立即翻译的选择器（原版 `generalRule.skipIgnoreSelectors`
  // 默认 ["select","option"]）。v1.35.4 的 808 条规则里有 3 条裸键覆盖它
  // （pro-pdf-immersive / immersive-word / immersive → [".original-body"]），
  // 不进清单这些站点规则就失效。F-024。
  'skipIgnoreSelectors',
  'excludeTags',
  'extraBlockSelectors',
  'extraInlineSelectors',
  // 「保留原文」的两个来源（扫描器消费；原版的站点规则也会改它们 ——
  // 例：维基规则 `stayOriginalSelectors: [".chemf", ".mwe-math-element",
  // "[role=math]", ".nowrap"]`，`.nowrap` 直接决定富文本的 token 形态）
  'stayOriginalTags',
  'stayOriginalSelectors',
  // 同语言判定（原版 `Yr()` mK_2.js:9815 读 `rule.ignoreZhCNandZhTW`）
  'ignoreZhCNandZhTW',
  // 正文区域规则（`bodyRule.add` → `bodySelector` / `articleSelector`）
  // —— 'main' 口径用它限定扫描根（ALIGNMENT D-019）
  'bodyRule',
  // 可见区观察器的屏数（原版 `generalRule.visibleObserverScreens` = [0,0,2,0]）
  'visibleObserverScreens',
  // 「无需翻译」的正则（原版 `generalRule.noTranslateRegexp`，`$d()` mK_2.js:10919）
  'noTranslateRegexp',
  'paragraphMinTextCount',
  // ⚠️ **`paragraphMinWordCount` 故意不在白名单里**（2026-12-06 复核后确认）。
  //
  // 曾试图补进来（让站点规则的 2 生效），但**站不住**：原版实采 P4-C1 里
  // **92 个单字词段全部照译**（`Contents` / `hide` / `(Top)` / `Etymology` /
  // `Theories` / `Notes` / `References` / `Bibliography` …，`kind` 全是 `inline`）。
  // `scanner.ts` 的 `meetsParagraphThreshold` 处也有同样的告警：
  // 「不能额外加词数条件 —— 维基规则 2 会把一个词的 UI 标签全部误杀」。
  //
  // ⇒ 原版对这些段**不施加** `paragraphMinWordCount`。白名单保持不含该字段，
  // 与 `scanner.ts` 的实际门槛口径（只按 `minTextCount`）一致。
  // v1.35.4：导航/表格行二次切分（出厂空，站点规则可开启）
  'paragraphGroupingRules',
  // 站点**建议**的翻译模式（原版 popup `ctx.rule.translationMode`，
  // popup.js:103232 `let translationMode = ctx.rule.translationMode;`）。
  // 出厂 808 条规则里只有 2 条设它（`pdf` / `mfacebook` → `translation`）。
  // 消费点：popup「双语/仅译文」按钮的 tooltip 文案（三选一，见 updateModeButtonTitle）。
  'translationMode',
  'blockMinTextCount',
  'blockMinWordCount',
  'mainFrameMinTextCount',
  'mainFrameMinWordCount',
  'injectedCss',
  'globalStyles',
  'globalAttributes',
  'urlChangeDelay',
  // 等选择器全部出现后才开始翻译（原版 `qvt()`，v1.35.4 只有 `redditList` 用它）。
  'waitForSelectors',
  'waitForSelectorsTimeout',
  'domCheckTimeout',
  'isTranslateTitle',
  'enableRichTranslate',
  'detectParagraphLanguage',
  'wrapperPrefix',
  'wrapperSuffix',
  'likePreSelectors',
  'isTransformPreTagNewLine',
  // 原版 v1.36.5：`<pre>` 空行格式化相关（10 条规则置 forceFormatPre=true）
  'forceFormatPre',
  // 原版 v1.36.5：段落尾部匹配该正则的文本节点在聚段时剔除（3 条规则）
  'skipTrailTextRegex',
  // 原版 v1.36.5：富文本部件数 / 词数比值超过阈值时退回纯文本形态（6 条规则）
  'richMoreWordPercent',
  // 原版 v1.36.5：动态重扫重复次数限制（rule 130 amazon 用 replace 指令覆盖）
  'repeatTranslateNum',
  // —— 第二十轮：全量字段对账补入 ——
  // 这些字段「schema 有、代码确已消费、v1.35.4 的 808 条站点规则也会覆盖」，
  // 却因不在白名单里被 mergeRule 静默丢弃 ⇒ 站点规则在这些站点上失效。
  // 证据：docs/process/CODE-PARITY.md §7（字段覆盖对账）。v1.35.4 实测合计 31 处
  // （atomicBlockSelectors 15 / additionalStayOriginalSelectors 5 /
  // initialSelectorGlobalAttributes 5 / additionalInlineSelectors 4 /
  // targetWrapperTag 2 / translationClasses 1 / mutationChangeDelay 1）；
  // 含 `add` 增量形式。旧 v1.34.4 口径为 39 处，升级基线后已重数。
  'atomicBlockSelectors',
  'additionalStayOriginalSelectors',
  'additionalInlineSelectors',
  'initialSelectorGlobalAttributes',
  'targetWrapperTag',
  'translationClasses',
  'mutationChangeDelay',
  // 动态重扫的 mutation 排除（原版 @2374143）。v1.35.4 的 808 条里 126 处覆盖
  // （3 条直写 + 123 条 `add` 增量），
  // 是站点适配里最高频的字段；不进白名单 ⇒ 被排除容器里的动态内容会被
  // 我们重扫并翻译，构成「多译」。见 src/content/mutation-filter.ts。
  'mutationExcludeSelectors',
  'ignoreRichSelectors',
  'encodeHtmlTag',
  'domPurifyAddTags',
  'mutationExcludeContainsSelectors',
  // 动态重扫的 mutation 配置（原版 `generalRule.mutationConfig`）。
  // v1.35.4 的 808 条里 **9 条**用 `mutationConfig.add` 追加字段：
  // - 2 条加 `paragraphStableWindow: false`（**原版消费**，`vge()` W:25577）；
  // - 2 条加 `enableUrlChange: true`（**原版消费**，`Tge()` entry.js:25372）；
  // - 5 条加 `buildTimeout` / `consumeTimeout`（原版零消费 ⇒ 死配置，无害）。
  // ⇒ 不进清单 ⇒ 这些**站点级覆盖整个被丢掉**（批 4 补入）。
  // 站点规则用 `mutationConfig.add` 追加字段（paragraphStableWindow /
  // enableUrlChange 等，见 F-053）。
  'mutationConfig',
  // 站点规则用 `preTranslateLimiter.add` 追加 `side.selectors` / `header.enableTranslate`
  // 等键（如 graphpad / radix-ui / vercel）。不在白名单 ⇒ 这些站点级 translator
  // 范围收敛规则被整个丢掉（More 抽屉 B4）。
  'preTranslateLimiter',
  // 混合模式（原版 v1.36.5）：站点规则可调 translationOnlySelectors / dualUnlock /
  // autoDualUnlock / dualUnlockStyle 等（polymarket / bloomberg / ru-sites 等规则使用）。
  'mixedMode',
  // 站点段落缓存回退层（原版 v1.36.5）：部分站点规则 `.add { enable: true }`。
  'siteParagraphCacheFallback',
  // AI 批量翻译策略（原版 v1.36.5 `generalRule.aiBatchPolicy`）：站点规则可覆盖
  // sameTextFallback / sameTextMinCharacters 等同文策略与批量术语协议开关。
  'aiBatchPolicy',
])

/** 是否是普通对象（用于 `.add` 的对象语义）。 */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * 判断一个字段是否是「合并指令」而非普通键。
 *
 * 形如 `key.add` / `key.remove` / `key.add_v.[1.2.3]` / `key.replace.[1.2.3]`。
 *
 * `.replace.[x.y.z]` 的版本号在原版 `Si()` 的 `u1()` 解析后落入未匹配
 * action 的默认分支（`m=c` 直接替换），**不按版本号跳过**；这里如实复刻。
 */
export function parseMergeDirective(field: string):
  | { kind: 'plain' }
  | { kind: 'add'; key: string }
  | { kind: 'remove'; key: string }
  | { kind: 'replace'; key: string }
  | {
      kind: 'add-versioned'
      key: string
      minVersion: number
    } {
  const versioned = /^(.*?)\.add_v\.\[(\d+(?:\.\d+)*)\]$/.exec(field)
  if (versioned) {
    const version = versioned[2].split('.').map(Number)
    // 版本号比较：1.34.4 → 13404
    const minVersion = version[0] * 10000 + (version[1] ?? 0) * 100 + (version[2] ?? 0)
    return { kind: 'add-versioned', key: versioned[1], minVersion }
  }
  const replace = /^(.*?)\.replace(?:\.\[(\d+(?:\.\d+)*)\])?$/.exec(field)
  if (replace) return { kind: 'replace', key: replace[1] }
  const add = /^(.*?)\.add$/.exec(field)
  if (add) return { kind: 'add', key: add[1] }
  const remove = /^(.*?)\.remove$/.exec(field)
  if (remove) return { kind: 'remove', key: remove[1] }
  return { kind: 'plain' }
}

/**
 * 版本门槛比较用的**基线版本**。
 *
 * 站点规则来自原版 v1.34.4 的 `rules`，其中的 `*_v.[x.y.z]` 是按
 * **原版当时的版本**判定的 —— 例：github 规则的
 * `enableRichTranslate.add_v.[1.12.1]`（把 `enableRichTranslate`
 * 从 `false` 加回 `true`）在 v1.34.4 上是生效的。
 *
 * 本项目复刻的是**原版 v1.34.4** 的行为，所以门槛按 v1.34.4 比较
 * （DESIGN §5.2：「以 `versionNumber`（如 `13403`）与门槛比较」）。
 *
 * ⚠️ 早前这里用的是本项目的包版本 `0.0.1` —— 门槛永远不达标，
 * 所有版本化字段（17 条规则的 `enableRichTranslate.add_v.[1.12.1]`、
 * `excludeSelectors.remove_v.[1.24.5]` 等）**全部没生效**。
 */
export const BASELINE_VERSION = '1.34.4'

/** 版本号转可比数字：`0.0.1` → 1。 */
export function versionToNumber(version: string): number {
  const parts = version.split('.').map(Number)
  return (parts[0] ?? 0) * 10000 + (parts[1] ?? 0) * 100 + (parts[2] ?? 0)
}

/**
 * 把单条规则合并进基础配置。
 *
 * 合并语义见 DESIGN §5.2：
 * - 裸键 → 整体替换
 * - `.add` → 追加到数组末尾
 * - `.remove` → 从数组移除匹配元素
 * - `.add_v.[x.y.z]` → 版本号达标才追加
 *
 * @param base 基础配置（generalRule 形状）
 * @param rule 站点规则
 * @param version 版本门槛比较用的基线版本（默认原版基线 v1.34.4）
 */
export function mergeRule<T extends Record<string, unknown>>(
  base: T,
  rule: SiteRule,
  version: string = BASELINE_VERSION,
): T {
  const result: Record<string, unknown> = { ...base }
  const current = versionToNumber(version)

  for (const [field, value] of Object.entries(rule)) {
    if (field === 'id') continue
    const directive = parseMergeDirective(field)

    switch (directive.kind) {
      case 'plain': {
        // 裸键：仅当该键在消费清单里才替换
        if (!CONSUMED_RULE_FIELDS.has(field)) continue
        // 嵌套配置对象：原版规则裸键只写部分子字段，未写的子字段必须保留出厂默认
        // （否则 `dualUnlock` / `sameTextMinCharacters` 等会因缺失而走错默认）。
        if (
          (field === 'mixedMode' || field === 'aiBatchPolicy') &&
          isPlainObject(result[field]) &&
          isPlainObject(value)
        ) {
          result[field] = { ...(result[field] as Record<string, unknown>), ...value }
          break
        }
        result[field] = value
        break
      }
      case 'add':
      case 'add-versioned': {
        // 合并指令：其**目标键**必须在消费清单里
        // （如 `subtitleRule.add` 的目标键 `subtitleRule` 不在清单 → 跳过）
        if (!CONSUMED_RULE_FIELDS.has(directive.key)) continue
        if (directive.kind === 'add-versioned' && current < directive.minVersion) {
          break
        }
        const target = directive.key
        const existing = result[target]
        // 对象的 `.add` 是**浅合并**（原版 `Rr()`）：站点规则用
        // `bodyRule.add` 追加 `bodySelector` / `articleSelector`
        if (isPlainObject(existing) && isPlainObject(value)) {
          result[target] = { ...existing, ...value }
          break
        }
        const list = Array.isArray(existing) ? (existing as unknown[]) : []
        const incoming = Array.isArray(value) ? value : [value]
        result[target] = [...list, ...incoming]
        break
      }
      case 'remove': {
        if (!CONSUMED_RULE_FIELDS.has(directive.key)) continue
        const target = directive.key
        const existing = Array.isArray(result[target]) ? (result[target] as unknown[]) : []
        const removals = Array.isArray(value) ? value : [value]
        result[target] = existing.filter((item) => !removals.includes(item))
        break
      }
      case 'replace': {
        if (!CONSUMED_RULE_FIELDS.has(directive.key)) continue
        result[directive.key] = value
        break
      }
    }
  }
  return result as T
}

/**
 * URL / 域名通配匹配。
 *
 * 证据：DESIGN §5.3 与原版 `rules` 的模式统计：
 * - `matches` 侧：主机式 1154 条、URL 式 207 条
 * - `excludeMatches` 侧：含 scheme 45 条、**无 scheme 但含路径 36 条**、纯主机 4 条
 *
 * 判定规则：
 * - **纯主机名**（不含 `/`）→ 只比主机名，匹配该域的所有路径
 * - **含路径**（含 `/`，无论有无 scheme）→ 按 URL 模式匹配整串
 *
 * 例：`*.wikipedia.org` 匹配 `en.wikipedia.org`，**不匹配** `wikipedia.org` 本身
 * （`*` 要求至少一段前缀）；`twitter.com/settings*` 匹配 `twitter.com/settings/account`。
 *
 * @param pattern 规则里的匹配串（可能是 URL 或域名）
 * @param url 待测 URL
 */
export function matchUrl(pattern: string, url: string): boolean {
  if (!pattern) return false

  // 纯主机名模式（不含 `/`）：比主机名。
  //
  // ⚠️ 2026-12-06（F-268）：**必须支持 `*`**。此前这里只调 `matchHost()`，
  //   而它只处理 `*.example.com`（前缀通配）与精确匹配 ⇒ 出厂规则里
  //   **45 条纯主机模式含后缀/中间通配**（`shopee.*` 34 条、`pubmed*.pubmed*`
  //   11 条）**永远不命中**，那些站点的规则形同不存在。
  //
  //   实测（真实出厂配置，142 条纯主机+通配模式）：
  //     `shopee.*`  → https://shopee.co.id/      matchUrl:false / url-pattern:true
  //     `www.amazon.*` → https://www.amazon.de/   matchUrl:false / url-pattern:true
  //
  //   修法：含 `*` 时改走**通配展开**（与含路径分支同一套 `safeWildcard`），
  //   只比主机名部分；不含 `*` 时仍走 `matchHost` 的精确/前缀语义
  //   （DESIGN §5.3「`*` 要求至少一段前缀」，`example.com` 不匹配子域）。
  if (!pattern.includes('/')) {
    // 无 `*` ⇒ 精确匹配（`example.com` 不隐式匹配子域）
    if (!pattern.includes('*')) return matchHost(pattern, hostOf(url))
    // 单个 `*.` 前缀（`*.example.com`）⇒ 单段前缀
    // （DESIGN §5.3：匹配 `en.example.com`，不匹配 `a.b.example.com`）。
    // ⚠️ 但 `*.weibo.*`（**首尾都有 `*`**）不属于这一类 ⇒ 走通配展开。
    if (pattern.startsWith('*.') && pattern.indexOf('*', 1) === -1) {
      return matchHost(pattern, hostOf(url))
    }
    // 其余通配（`shopee.*` / `www.amazon.*` / `pubmed*.pubmed*`）⇒ 走通配展开。
    // ⚠️ 2026-12-06（F-268）：此前**完全没有这个分支** ⇒ 这 45 条出厂规则永不命中。
    const regex = safeWildcard(pattern)
    if (!regex) return false
    return regex.test(hostOf(url))
  }

  // URL 模式（含路径，可能无 scheme）：补全 scheme 后按整串匹配
  const normalized = pattern.includes('://') ? pattern : `https://${pattern}`
  const regex = safeWildcard(normalized)
  if (!regex) return false
  const target = url.includes('://') ? url : `https://${url}`
  try {
    return regex.test(
      target.length > MAX_TEST_TEXT_LENGTH ? target.slice(0, MAX_TEST_TEXT_LENGTH) : target,
    )
  } catch {
    return false
  }
}

/**
 * 主机名通配匹配。
 *
 * `*.example.com` 要求至少一段前缀；`example.com` 精确匹配（也匹配子域？——不匹配）。
 */
function matchHost(pattern: string, host: string): boolean {
  if (!host) return false
  if (pattern.startsWith('*.')) {
    const suffix = pattern.slice(1) // ".example.com"
    if (!host.endsWith(suffix)) return false
    const prefix = host.slice(0, host.length - suffix.length)
    return prefix.length > 0 && !prefix.includes('.')
  }
  return host === pattern
}

/** 从 URL 取主机名（去掉端口与 www 前缀不处理，保持原样）。 */
export function hostOf(url: string): string {
  try {
    return new URL(url).hostname
  } catch {
    const m = /^(?:[a-z]+:\/\/)?([^/:?#]+)/i.exec(url)
    return m?.[1] ?? ''
  }
}

/**
 * 选出命中当前 URL 的规则（按数组顺序）。
 *
 * 证据：DESIGN §5.3 —— 判定顺序：
 * 1. `matches` 命中 URL/域名 → 进入排除判定
 * 2. 该规则的 `excludeMatches` 命中 → **跳过该规则**（不应用）
 * 3. `selectorMatches` 命中页面内元素 → 应用该规则
 * 4. 多条规则命中 → 按 `rules` 数组**顺序**依次合并，后者覆盖前者
 *
 * 注：`excludeMatches` 是**规则自带**的排除（不是全局排除）——
 * 原版 28 条规则都是 `matches` + `excludeMatches` 配对使用，
 * 语义是「本规则匹配这些站点，但这些具体 URL 不适用」。
 *
 * @param rules 全部规则
 * @param url 当前页面 URL
 * @param selectorMatches 命中的页面元素选择器集合
 */
export function selectMatchingRules(
  rules: readonly SiteRule[],
  url: string,
  selectorMatches: readonly string[] | null = null,
): SiteRule[] {
  // ⚠️ 2026-12-06（F-269）：默认参数 `= []` **只在 `undefined` 时生效**，
  //   显式传 `null` 会穿透 → `selectorMatches.includes()` 抛
  //   「Cannot read properties of null」。改为显式归一化。
  const selectorList = Array.isArray(selectorMatches) ? selectorMatches : []
  return rules.filter((rule) => {
    const matches = rule.matches ? toArray(rule.matches) : []
    const matchedByUrl = matches.some((pattern) => matchUrl(pattern, url))

    if (matchedByUrl) {
      // 命中 matches 后，再用该规则自带的 excludeMatches 排除
      const excludes = toArray(rule.excludeMatches)
      if (excludes.some((pattern) => matchUrl(pattern, url))) return false
      return true
    }

    if (rule.selectorMatches) {
      const selectors = toArray(rule.selectorMatches)
      if (selectors.some((s) => selectorList.includes(s))) return true
    }
    return false
  })
}

/** 把 `string | string[]` 统一成数组。 */
export function toArray(value: string | string[] | undefined): string[] {
  if (value === undefined) return []
  return Array.isArray(value) ? value : [value]
}
