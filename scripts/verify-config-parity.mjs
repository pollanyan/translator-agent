#!/usr/bin/env node
/**
 * 配置保真度校验。
 *
 * 对照 SPEC §8 DoD：「原版 `default_config.json` 中我们支持的每个字段，
 * 其默认值与取值范围与实现一致；站点规则迁移条数与原版一致；
 * 系统提示词逐字一致」。
 *
 * 口径见 docs/delivery/DESIGN.md §10.2。
 *
 * **比对方式**：直接 `import` 实现侧的 zod schema 并 `parse({})`，
 * 得到运行时默认值 —— 不扫源码文本，避免正则解析源码的脆弱性。
 *
 * 用法：
 *   node scripts/verify-config-parity.mjs            # 文本输出
 *   node scripts/verify-config-parity.mjs --json     # 机器可读
 *
 * 退出码：0 = 全通过；1 = 有差异。
 */

import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

// —— 导入实现侧的 schema（运行时解析，Node 24 原生类型剥离）——
const { userSettingsSchema, generalRuleSchema } = await import(
  join(root, 'src', 'shared', 'schema', 'user-settings.ts')
)
const { serviceRegistrySchema } = await import(
  join(root, 'src', 'shared', 'schema', 'service-definition.ts')
)
const {
  AI_SYSTEM_PROMPT,
  AI_MULTIPLE_SYSTEM_PROMPT,
  AI_PROMPT,
  AI_MULTIPLE_PROMPT,
  AI_SUBTITLE_PROMPT,
} = await import(join(root, 'src', 'shared', 'schema', 'ai-common-settings.ts'))
// ⚠️ 划词提示词在**另一个模块**（`selection-prompts.ts`），别从 ai-common-settings 取。
// `SELECTION_SYSTEM_PROMPT` 不在此导入：原版两处值不一致，该字段只在
// 「generalRule 字段」段逐字比对（见下方 PROMPT_FIELDS 注释）。
const { SELECTION_PROMPT } = await import(join(root, 'src', 'shared', 'selection-prompts.ts'))
const { AI_LANG_OVERRIDES } = await import(
  join(root, 'src', 'shared', 'schema', 'ai-lang-overrides-data.ts')
)
const { LANGUAGE_NAME_DATA } = await import(join(root, 'src', 'shared', 'languages-data.ts'))
const { buildLanguageData } = await import(join(root, 'scripts', 'gen-languages-data.mjs'))

/**
 * 读取原版对齐快照（仅对齐路径使用，日常 `npm run check` 不跑本脚本）。
 *
 * 对齐快照不入库：由 `npm run sync:align` 从本机取证副本动态生成到
 * `.cache/align/`（`.gitignore` 整目录忽略 `.cache/`）；
 * 加 `--source=live` 时直接读本机取证副本（`npm run check:align` 使用）。
 */
const useLive = process.argv.includes('--source=live')
const originalConfigPath = useLive
  ? join(root, 'recovery-v1.36.5-unpack', 'original-1365', 'default_config.json')
  : join(root, '.cache', 'align', 'original-config.json')
if (!existsSync(originalConfigPath)) {
  throw new Error(
    `缺少原版出厂配置基线：${originalConfigPath}\n` +
      (useLive
        ? '请恢复 recovery-v1.36.5-unpack/original-1365/default_config.json'
        : '请先运行 npm run sync:align 生成 .cache/align/（对齐快照不入库）'),
  )
}
const original = JSON.parse(readFileSync(originalConfigPath, 'utf8'))
// live 模式读的是含 `rules` 的完整 default_config.json；`rules` 由第 4 节单独校验，
// 这里统一剔除，保证 live 与 `.cache/align/original-config.json` 的字段对账口径一致。
const liveRules = useLive && Array.isArray(original.rules) ? original.rules : null
if (useLive) delete original.rules

/** 差异列表。 */
const diffs = []

/** 记录一条差异。 */
function report(path, expected, actual) {
  diffs.push({ path, expected, actual })
}

/** 比对两个值是否一致（深比较）。 */
function same(expected, actual) {
  return JSON.stringify(expected) === JSON.stringify(actual)
}

/**
 * 我们支持的字段清单（DESIGN §10.1.1 / §10.1.2）。
 * 只比对这些字段——不支持的字段「显式忽略」，不属于保真度范围。
 */
const SUPPORTED_TOP_LEVEL = [
  'translationService',
  'translationMode',
  'translationPosition',
  'sameLangCheck',
  'aiTranslatedCheck',
  'immediateTranslationTextCount',
  'translationLanguagePairs',
  'rtlLanguages',
  'inputLanguageCodeAlias',
  'cacheCleanIntervalDay',
  'cacheMaxAgeDay',
  'enableMachineTranslateTerms',
  'termsDomainWithSelf',
  'translationThemePatterns',
  'accurateConfigs',
]

/** 我们支持的 generalRule 字段（DESIGN §10.1.2「支持」清单）。 */
const SUPPORTED_GENERAL_RULE = [
  'paragraphMinTextCount',
  'paragraphMinWordCount',
  'blockMinTextCount',
  'blockMinWordCount',
  'translationBlockStyle',
  'ignoreRichSelectors',
  'encodeHtmlTag',
  'domPurifyAddTags',
  'asideMaxTextCount',
  'asideMaxWordCount',
  'asideMaxTextCountPerParagraph',
  'asideMaxWordCountPerParagraph',
  'lineBreakMaxTextCount',
  'mainFrameMinTextCount',
  'mainFrameMinWordCount',
  'languageDetectMinTextCount',
  'pageLangDetectWeight',
  'targetWrapperTag',
  'wrapperPrefix',
  'wrapperSuffix',
  'inlineTags',
  'allBlockTags',
  'atomicBlockTags',
  'bodyTranslateTags',
  'forceTranslateTags',
  'excludeTags',
  'stayOriginalTags',
  'translationClasses',
  'preWhitespaceDetectedTags',
  'enableServerDetectLanguage',
  'domCheckTimeout',
  'repeatTranslateNum',
  'detectTextBufferLength',
  'smallCodeLength',
  'longHtmlTextLength',
  'longBuildDomLength',
  'longBuildPageLength',
  'floatEffectParagraphNum',
  'floatBlockEffectParagraphs',
  'toastErrorMinTimes',
  'urlChangeDelay',
  'mutationChangeDelay',
  'visibleDelay',
  'visibleObserverScreens',
  'deferredRenderRootMargin',
  'enableDeferredRender',
  'purifyRichHtml',
  'excludeRegexps',
  'excludeSelectorsRegexes',
  'initialSelectorGlobalAttributes',
  'noTranslateRegexp',
  'lineBreakRegexStr',
  'detectParagraphLanguage',
  'paragraphFirstLetterFontSize',
  'detectionServiceOrder',
  'isTranslateTitle',
  'skipEditableCheck',
  'enableDynamicIgnore',
  'waitForSelectorsTimeout',
  'initTranslationServiceAsSoonAsPossible',
  'glossaries',
  'mixedMode',
  'siteParagraphCacheFallback',
  'aiBatchPolicy',
]

/** 我们支持的服务及其关键字段（DESIGN §4.1）。 */
const SUPPORTED_SERVICES = {
  google: [
    'requestTimeout',
    'retry',
    'limit',
    'concurrencyLimit',
    'maxTextGroupLengthPerRequest',
    'enableRichTranslate',
    'placeholderDelimiters',
  ],
  bing: [
    'requestTimeout',
    'retry',
    'limit',
    'concurrencyLimit',
    'maxTextLengthPerRequest',
    'enableRichTranslate',
    'placeholderDelimiters',
    'richTag',
  ],
  deepl: [
    'requestTimeout',
    'limit',
    'maxTextGroupLengthPerRequest',
    'maxTextLengthPerRequest',
    'enableRichTranslate',
    'placeholderDelimiters',
    'richIdName',
  ],
  openai: ['maxTextGroupLengthPerRequest', 'enableRichTranslate', 'placeholderDelimiters'],
  claude: [
    'maxTextGroupLengthPerRequest',
    'maxTextLengthPerRequest',
    'enableRichTranslate',
    'placeholderDelimiters',
    'baseUrlApiPath',
    'headerConfigs',
    'bodyConfigs',
  ],
  gemini: [
    'maxTextGroupLengthPerRequest',
    'maxTextLengthPerRequest',
    'enableRichTranslate',
    'placeholderDelimiters',
  ],
}

/**
 * 我们支持的提示词字段（逐字比对）。
 *
 * ⚠️ 2026-12-06（F-251）：原版 `translationServices[*]` 里**共 8 个**含
 * `prompt` 的字段，此前只比了 5 个 —— 漏掉 `selectionPrompt` /
 * `selectionSystemPrompt`（两者已实现于 `src/shared/selection-prompts.ts`，
 * 只是没进校验表）与 `keepGlossariesPrompt`（**本项目未实现**，见下方说明）。
 *
 * ⇒ 补齐前两个；`keepGlossariesPrompt` 保持不比对（未实现，比了必然失败）。
 *   它属「AI 术语库保持占位符」的独立提示词，本项目术语库走的是
 *   `translationServices[*].prompt` 路线，不单列该字段。
 */
const PROMPT_FIELDS = {
  systemPrompt: AI_SYSTEM_PROMPT,
  multipleSystemPrompt: AI_MULTIPLE_SYSTEM_PROMPT,
  prompt: AI_PROMPT,
  multiplePrompt: AI_MULTIPLE_PROMPT,
  subtitlePrompt: AI_SUBTITLE_PROMPT,
  selectionPrompt: SELECTION_PROMPT,
  // ⚠️ `selectionSystemPrompt` **不在此表**：原版自身两处值不一致 ——
  // `generalRule.selectionTranslation.prompts.selectionSystemPrompt` 是 2515 字节，
  // 而 `translationServices.ai.selectionSystemPrompt` 是 2270 字节（`zhipu` 又是 1639）。
  // 本项目以 **`generalRule` 那份**为基准（它是划词翻译实际读取的路径，
  // 见 `user-settings.ts:948`），该字段已在「generalRule 字段」段逐字比对。
  // 若放进本表，会拿 `ai` 那份去比 ⇒ 必然失败且是**原版数据问题**，无意义。
}

// —— 1. 顶层字段 ——
const implemented = userSettingsSchema.parse({})

for (const field of SUPPORTED_TOP_LEVEL) {
  const expected = original[field]
  if (expected === undefined) continue
  const actual = implemented[field]
  if (actual === undefined) {
    report(`顶层字段 ${field}`, expected, '<实现中未声明该字段>')
    continue
  }
  if (!same(expected, actual)) {
    report(`顶层字段 ${field}`, expected, actual)
  }
}

// —— 2. generalRule 字段 ——
const implementedRule = generalRuleSchema.parse({})

for (const field of SUPPORTED_GENERAL_RULE) {
  const expected = original.generalRule?.[field]
  if (expected === undefined) continue
  const actual = implementedRule[field]
  if (actual === undefined) {
    report(`generalRule.${field}`, expected, '<实现中未声明该字段>')
    continue
  }
  if (!same(expected, actual)) {
    report(`generalRule.${field}`, expected, actual)
  }
}

// —— 3. 服务定义关键字段 ——
//
// 说明：实现的自由引擎配置在 src/background/services/registry.ts 的
// FREE_SERVICE_CONFIGS 中；此处通过该模块取运行时值。
const { FREE_SERVICE_CONFIGS, OTHER_SERVICE_CONFIGS } = await import(
  join(root, 'src', 'background', 'services', 'registry.ts')
)

/** 实现的全部服务配置（免费引擎 + 其它已支持服务）。 */
const implementedServices = { ...FREE_SERVICE_CONFIGS, ...OTHER_SERVICE_CONFIGS }

for (const [serviceId, fields] of Object.entries(SUPPORTED_SERVICES)) {
  const originalService = original.translationServices?.[serviceId]
  if (!originalService) {
    report(`服务 ${serviceId}`, '<存在>', '<原版无此服务>')
    continue
  }
  const implementedService = implementedServices[serviceId]
  if (!implementedService) {
    report(`服务 ${serviceId}`, '<存在>', '<实现中未配置>')
    continue
  }
  for (const field of fields) {
    const expected = originalService[field]
    if (expected === undefined) continue
    const actual = implementedService[field]
    if (actual === undefined) {
      report(`服务 ${serviceId}.${field}`, expected, '<实现中未声明>')
      continue
    }
    if (!same(expected, actual)) {
      report(`服务 ${serviceId}.${field}`, expected, actual)
    }
  }
}

// —— 4. 站点规则条数 ——
//
// 说明：站点规则以 JSON 数据文件随扩展打包（DESIGN §5.4），
// 仓库内真值为 `data/site-rules.json`（构建直接读取它）。
//
// 注：原版 `rules` 数组存在 3 个**重复 id**（windhawk / common-vtt / toonily），
// 但它们的 `matches` 与内容各不相同 —— 是不同站点的规则撞了同一个 id。
// 这是原版数据的既有问题，**复刻期如实照搬**（DESIGN §5.4：全部迁入，不做筛选）。
// 故此处只记录事实，不判为失败。
const rulesBaselinePath = join(root, 'data', 'site-rules.json')
if (!existsSync(rulesBaselinePath)) {
  throw new Error(`缺少站点规则基线：${rulesBaselinePath}\n请从仓库恢复 data/site-rules.json`)
}
const rules = JSON.parse(readFileSync(rulesBaselinePath, 'utf8'))
if (!Array.isArray(rules)) throw new Error('data/site-rules.json 应为规则数组')
if (liveRules && liveRules.length !== rules.length) {
  report('站点规则条数（live）', `${liveRules.length} 条`, `${rules.length} 条（data/）`)
}
const uniqueRuleIds = new Set(rules.map((r) => r.id))
if (uniqueRuleIds.size !== rules.length) {
  const duplicates = [...new Set(rules.map((r) => r.id))].filter(
    (id) => rules.filter((r) => r.id === id).length > 1,
  )
  console.log(
    `[verify:config] ℹ 原版规则表含 ${duplicates.length} 个重复 id（${duplicates.join(', ')}），` +
      '内容各不相同 —— 原版数据既有问题，复刻期照搬，不判失败',
  )
}

// —— 5. 提示词逐字一致 ——
const originalAi = original.translationServices?.ai ?? {}
for (const [field, actual] of Object.entries(PROMPT_FIELDS)) {
  const expected = originalAi[field]
  if (typeof expected !== 'string') continue
  if (actual !== expected) {
    report(
      `提示词 ${field}`,
      `字节级一致（原版 ${expected.length} 字节）`,
      `不一致（实现 ${actual.length} 字节）`,
    )
  }
}

// —— 5.1 分语言提示词覆盖表（`langOverrides`，逐字，2026-11-22）——
//
// 原版 `translationServices.ai.langOverrides.add_v.[1.17.2]`（12 条）。
// 本项目的表由 `scripts/gen-ai-lang-overrides.mjs` 从原版配置生成 ⇒ 逐字比对，
// 保证「生成器 + 产物」不会与原版漂移。
const originalLangKey = Object.keys(originalAi).find((k) => k.startsWith('langOverrides'))
const originalLangOverrides = originalLangKey ? originalAi[originalLangKey] : undefined
if (!Array.isArray(originalLangOverrides)) {
  report('langOverrides', '<原版存在>', '<原版无此覆盖表>')
} else if (originalLangOverrides.length !== AI_LANG_OVERRIDES.length) {
  report(
    'langOverrides 条目数',
    `${originalLangOverrides.length} 条`,
    `${AI_LANG_OVERRIDES.length} 条`,
  )
} else {
  for (const [index, expectedEntry] of originalLangOverrides.entries()) {
    const actualEntry = AI_LANG_OVERRIDES[index]
    if (!actualEntry || actualEntry.id !== expectedEntry.id) {
      report(`langOverrides[${index}].id`, expectedEntry.id, actualEntry?.id ?? '<缺失>')
      continue
    }
    // 逐字比对本项目采用的字段（覆盖项里其余字段本项目未消费）
    for (const [field, pick] of [
      ['aiBatch.taskSystemPrompt', (e) => e.aiBatch?.taskSystemPrompt],
      ['aiBatch.userPrompt', (e) => e.aiBatch?.userPrompt],
      ['systemPrompt', (e) => e.systemPrompt],
      ['prompt', (e) => e.prompt],
    ]) {
      const expected = pick(expectedEntry)
      if (typeof expected !== 'string') continue
      const actual = field.startsWith('aiBatch.')
        ? field === 'aiBatch.taskSystemPrompt'
          ? actualEntry.taskSystemPrompt
          : actualEntry.userPrompt
        : field === 'systemPrompt'
          ? actualEntry.systemPrompt
          : actualEntry.prompt
      if (actual !== expected) {
        report(
          `langOverrides[${expectedEntry.id}].${field}`,
          `字节级一致（原版 ${expected.length} 字节）`,
          actual === undefined ? '<未声明>' : `不一致（实现 ${String(actual).length} 字节）`,
        )
      }
    }
  }
}

// —— 5.2 语言码表与语言名（逐字，2026-11-23；2026-12-19 切 v1.36.5）——
//
// 原版标准语言码表 `bi`（`content_main.js`，128 个码）与 6 套语言名
// （同文件 `nx`/`Hge`/`rx`/`ix`/`ox`/`ax`）。
// 默认比对本机动态生成的 `.cache/align/original-languages.json`（`npm run sync:align`
// 从原版文件生成；快照不入库）⇒ 对齐检查不依赖取证目录；
// `--source=live` 时直接调 `buildLanguageData()` 读当前取证副本，确认同步结果。
{
  const languagesSnapshot = join(root, '.cache', 'align', 'original-languages.json')
  if (!useLive && !existsSync(languagesSnapshot)) {
    throw new Error(
      `缺少对齐快照：${languagesSnapshot}\n` +
        '请先运行 npm run sync:align 生成（对齐快照不入库）。',
    )
  }
  const expectedLanguages = useLive
    ? buildLanguageData()
    : JSON.parse(readFileSync(languagesSnapshot, 'utf8'))
  if (expectedLanguages.length !== LANGUAGE_NAME_DATA.length) {
    report(
      '语言码表条目数',
      `${expectedLanguages.length} 条（原版 ni）`,
      `${LANGUAGE_NAME_DATA.length} 条`,
    )
  } else {
    for (const [index, expectedEntry] of expectedLanguages.entries()) {
      const actualEntry = LANGUAGE_NAME_DATA[index]
      if (!actualEntry || actualEntry.code !== expectedEntry.code) {
        report(`语言码表[${index}].code`, expectedEntry.code, actualEntry?.code ?? '<缺失>')
        continue
      }
      for (const field of ['native', 'en', 'zhCN', 'zhTW', 'ja', 'ko']) {
        if (actualEntry[field] !== expectedEntry[field]) {
          report(
            `语言码表[${expectedEntry.code}].${field}`,
            `字节级一致（原版 ${expectedEntry[field].length} 字节）`,
            actualEntry[field] === undefined
              ? '<未声明>'
              : `不一致（实现 ${String(actualEntry[field]).length} 字节）`,
          )
        }
      }
    }
  }
}

// —— 6. 占位符全集 ——
//
// 说明：实现里出现的占位符必须是原版占位符的子集。
const placeholderRe = /\{\{([a-zA-Z_]+)\}\}/g
const originalPlaceholders = new Set()
for (const field of Object.keys(PROMPT_FIELDS)) {
  const value = originalAi[field]
  if (typeof value !== 'string') continue
  for (const match of value.matchAll(placeholderRe)) {
    originalPlaceholders.add(match[1])
  }
}
const implementedPlaceholders = new Set()
for (const actual of Object.values(PROMPT_FIELDS)) {
  for (const match of actual.matchAll(placeholderRe)) {
    implementedPlaceholders.add(match[1])
  }
}
for (const placeholder of implementedPlaceholders) {
  if (!originalPlaceholders.has(placeholder)) {
    report(`占位符 {{${placeholder}}}`, '<原版存在>', '<原版无此占位符>')
  }
}

// —— 7. schema 可解析性 ——
//
// 说明：服务注册表用 loose object 承载未支持的服务（SPEC §5.3）。
const parsedRegistry = serviceRegistrySchema.safeParse(original.translationServices)
if (!parsedRegistry.success) {
  report('服务注册表', '<可解析>', `<解析失败：${parsedRegistry.error.issues[0]?.message}>`)
}

const json = process.argv.includes('--json')

// —— 8. v1.36.5 真实出厂默认值「全量」对账 ——
//
// 背景：基线已统一为 v1.36.5（`recovery-v1.36.5-unpack/original-1365/default_config.json`，
// 本机取证资产、不入库）。该文件与历史 `default_config.content.json` 的顶层/generalRule 字段一致
// （仅多出 `rules` 数组，由第 4 节单独校验）⇒ 配置字段与站点规则共用一份真值。
// 原脚本只按 SUPPORTED_* 白名单逐字段比对 ⇒ 「字段声明了但默认值写成空数组」
// 这类错误抓不到（2026-11-08 实测：`mutationExcludeSelectors`、
// `mutationExcludeContainsSelectors`、`likePreSelectors` 三个字段出厂非空，
// 实现侧却全写成 `[]`，整条动态重扫排除链出厂关闭）。
//
// 基线直接取本机取证目录里的 v1.36.5 `default_config.json`（不入库，不读手工转存副本）。
//
// ⚠️ **2026-11-08 代码审查修正「自证清白」**：本节此前用
// `if (!(key in actual)) continue` 静默跳过所有未声明字段，注释却断言
// 「未声明的 256 项属于 SPEC §3.2 排除子系统」。实测出厂**生效**（非零/非空）
// 且本项目未声明的字段：generalRule 194 项、顶层 1116 项，其中混入
// `mutationConfig`(5)、`buildContainerSelectors`、`skipBuildContainerSelectors`、
// `urlChangeUpdateRule` 等**翻译主链路字段** ⇒ 「117 项零差异」只证明了
// 「已声明的抄对了」，没证明「该声明的都声明了」。
// 现改为：**顶层字段未声明必须显式登记豁免**，新增的未登记字段直接报错。
const factoryPath = originalConfigPath

/**
 * SPEC §3.2 明确排除的子系统 / 服务端下发的运营配置块。
 * 按前缀整体豁免；每类都写明依据，避免「顺手全豁免」重新变成自证清白。
 */
const EXCLUDED_PREFIXES = [
  // —— SPEC §3.2 明确不实现 ——
  /^imageRule(\.|$)/, // 漫画 / 图片翻译
  /^enableMangaAutoAdapt(Check)?$/, // v1.36.5 新增：漫画自动适配（SPEC §3.2 漫画/图片排除）
  /^subscriptionRenewal(\.|$)/, // v1.36.5 新增：订阅续费运营配置（无会员/服务端，不实现）
  /^rules$/, // 站点规则数组由第 4 节单独逐条校验（814 条规则）
  /^subtitleRule(\.|$)/, // 视频字幕
  /^subtitleAutoAdapt(\.|$)/, // 旧基线字幕自动适配字段（已排除，SPEC §3.2 视频字幕排除）
  /^subtitleAutoAdaptPromptBlockUrls$/, // 字幕自动适配的域名白名单，同上
  /^enableSubtitleAutoAdapt(Check)?$/, // 同上：两个开关字段
  /^ytAsrConfig(\.|$)/, // YouTube ASR
  /^inputConfig(\.|$)/, // 输入框翻译
  /^selectionTranslation(\.|$)/, // 划词翻译
  /^aiWriting(\.|$)/, // AI Write
  /^shareConfig(\.|$)/,
  /^darkModeRule(\.|$)/,
  /^pdfNewParagraph/, // PDF 翻译
  /^touchShortcuts/,
  /^mouseHover/,
  /^mousePress/,
  /^fingerCount/,
  /^inputTranslation/,
  /^inputStarting/,
  /^inputTrailing/,
  /^inputTargetLanguage$/,
  /^enableInputTranslation/,
  /^enableEnToZhInput/,
  /^isShowInputTranslation/,
  /^enableFloatShare$/,
  /^enableShowFloatingBallGuide$/,
  /^monkeyH5FloatBall(\.|$)/,
  /^pcFloatBall(\.|$)/,
  /^floatBallTooltipRule(\.|$)/,
  /^enableSelectionTranslationGuideExperiment$/,
  // —— 服务端下发 / 会员与运营配置（本地不复刻） ——
  /^translationServices(\.|$)/,
  /^mappedTranslationServices(\.|$)/,
  /^powerUser(\.|$)/,
  /^sensitiveConfig(\.|$)/,
  /^storeGuide(\.|$)/,
  /^sidePanel(\.|$)/,
  /^loginAiQuotaGift(\.|$)/,
  /^discountActivity(\.|$)/,
  /^activeCampaignTags(\.|$)/,
  /^translationUsageLimit(\.|$)/,
  /^proOpenaiModels(\.|$)/,
  /^messageCenter(\.|$)/,
  /^serviceRecommendation(\.|$)/,
  /^popupConfig(\.|$)/,
  /^popupMoreMenus(\.|$)/,
  /^tokenUsageTips(\.|$)/,
  /^arxivRule(\.|$)/,
  /^translationGeneralConfig(\.|$)/,
  /^immediateTranslationPattern(\.|$)/,
  /^performance/,
  /^batchReportConfig(\.|$)/,
  /^managedHostStrategy(\.|$)/,
  /^shortcuts(\.|$)/,
  /^releaseVersion$/,
  /^tagsVersion$/,
  /^dynamicI18nVersion$/,
  /^spVersion$/,
  /^ispVersion$/,
  /^gspVersion$/,
  /^minVersion$/,
  /^interval$/,
  /^cache$/,
  /^telemetry$/,
  /^conflictOtherTranslator$/,
  /^downloadApp/,
  /^(donateUrl|uninstallUrl|feedbackUrl|termsBaseUrl)$/,
  /^ignoreReportEmailRegex$/,
  /^(showOpenaiOnSafari|showUnconfiguredTranslationServiceInPopup|enableCfChallengeDialog)$/,
  /^popupVariant$/,
  /^popupMode$/,
  /^isShowUserscriptPagePopup$/,
  /^isShowInputTranslationConsent$/,
  /^isEnableGuideTips$/,
  /^isEnableNotification$/,
  /^enableSelfServiceReport$/,
  /^enableTranslateLeaveReport$/,
  /^enableAiAssistant$/,
  /^aiAssistantIds$/,
  /^enableBatchPatternDetection$/,
  /^batchPattern(MinCount|ConfidenceThreshold)$/,
  /^verifyRequestTimeout$/,
  /^inactiveDays$/,
  /^autoSelect(TargetLanguage|AllTargetLanguage)AfterInstalledAt$/,
  /^excludeTranslationHtmlTags$/,
  /^mutationBlockUrls$/,
  /^blockUrls(\.|$)/,
  /^inputTranslationBlockUrls$/,
  /^monkeyAddTimeStampHosts$/,
  /^supportedMangaSites$/,
  /^supportedVideoSubtitleSites$/,
  /^enableTranslateLeaveReport$/,
  /^clientImageTranslationService$/,
  /^mouseModifierKeyPressTimeout$/,
  /^domReadyDetectTimeout$/,
  /^immediateTranslationScrollLimitScreens$/,
  /^autoTranslateParams$/,
  /^inputConfig/,
  /^enableInputTranslationWithoutTriggerKey$/,
  /^inputStartingTriggerKeyAlias(\.|$)/,
  /^enablePerformanceReport(\.|$)/,
  /^performanceUrlPatternGroups$/,
  /^performanceBlockUrls$/,
  /^translationGeneralConfig(\.|$)/,
  /^popupMoreMenus(\.|$)/,
  /^enableAutoTranslateByReferrer$/,
  /^isTranslateWhenServiceChanged$/,
]

/**
 * 逐项豁免：出厂生效、属于主链路或边界项，但**已核对并明确决定不接线**。
 * 每项必须写理由与证据指针；任何未在此登记、又未被前缀豁免的字段都会报错。
 */
const FIELD_WAIVERS = {
  // generalRule
  'generalRule.advanceMergeConfig':
    '两条 condition 均不触发：versionNumber 1.34.4→13404≠13207；免费引擎那条只关 translationUsageLimit（SPEC §3.2 排除）。见 CHANGELOG 第二十三轮',
  'generalRule.privacyProtocolEnableTime': '隐私协议展示时间戳，SPEC §3.2 排除',
  'generalRule.preTranslateLimiter.add_v.[1.12.1]':
    '配置**迁移指令**，原版会把它归并进运行时 `preTranslateLimiter`（F-340 消融实验定案）：' +
    '原版全新 profile 下删掉该键 ⇒ 设置页「网页翻译范围」初始高亮由 `main-side` 变回 `main`；' +
    '把 `side.enableTranslate` 改成 false 同样变 `main`。我方在 schema 声明处直接写出归并结果' +
    '（`side.enableTranslate: true`），`preTranslateLimiter` 因此以“运行时值”身份对账。' +
    '⚠️ 旧豁免理由「add_v 不作用于 preTranslateLimiter」只看了 storage 字面值、未验证 UI 行为，结论已推翻（v0.0.419 F-340）。',
  'generalRule.preTranslateLimiter':
    '`add_v.[1.12.1]` 归并后的**运行时值**（原版字面 `{}`，见 F-340 消融实验）。' +
    '原版出厂 UI 的「网页翻译范围」高亮 `main-side`，正是这个归并结果的可观察证据。',
  'generalRule.secretRegexpsV2': 'AI 批量脱敏正则；免费引擎路径不消费，旧 excludeRegexps 已接线',
  'generalRule.parseImmediateTypes':
    'hotkey-hover 立即翻译类型，属划词/悬停子系统（SPEC §3.2 排除）',
  'generalRule.metaTags':
    '已被 excludeTags 覆盖（出厂含 META/SCRIPT/STYLE/NOSCRIPT），扫描语义等价',
  'generalRule.searchEnhancementSelector': '搜索页右侧增强，SPEC §3.2 排除',
  'generalRule.isShowUserscriptPagePopup': 'userscript 页面弹窗，SPEC §3.2 排除',
  'generalRule.buildContainerSelectors':
    '容器构建边界 ["td"]；本项目 allBlockTags 已含 TD，段落切分等价。CODE-PARITY §8 已登记核对结论',
  'generalRule.skipBuildContainerSelectors':
    '容器构建跳过 ["br","hr"]；本项目 extraBlockSelectors 含 br、allBlockTags 含 HR，语义等价。CODE-PARITY §8',
  // 2026-11-08 起 `urlChangeUpdateRule` / `enableSiteAutoTranslate` 已在
  // `generalRuleSchema` 声明并接线（src/content/url-rule-watch.ts），
  // 走 §8 的「已声明字段默认值逐项比对」，不再是豁免项。
  'generalRule.enableAutoTranslateByReferrer': 'referrer 自动翻译触发，SPEC 未纳入',
  'generalRule.isTranslateWhenServiceChanged': '切换服务后重翻，SPEC 未纳入',
  'generalRule.rich.stayOriginalTags.remove': '站点规则补丁语法（remove 指令），非默认值字段',
  'generalRule.bodyRule':
    'D-019 第二步（Readability 正文识别 uqe()）已登记未实现；第一步站点规则容器已接线 findRuleBodyNode()',
  'generalRule.shareCardRule':
    '推特分享卡片（b8 类 @content_main.js）；出厂 enable:false 且 SPEC §3.2 排除分享/社交增强',
  'generalRule.bodyRule.add_v.[1.4.9]':
    '版本化配置补丁（add_v 按扩展版本合并），不是运行时默认值；本项目不实现灰度补丁机制（ALIGNMENT D-002 同口径）',
  // 顶层
  '顶层.translationModeLanguagePattern':
    '语言对→翻译模式映射（See() @content_main.js）；出厂两个数组均为空 ⇒ 不生效，本项目用 translationMode 固定值',
  '顶层.sentryCaptureConfig':
    'Sentry 遥测开关，出厂 enable:false 且在 1.34.4 bundle 中字面量零出现；SPEC 未纳入',
  '顶层.advanceMergeConfig': '同 generalRule；顶层是配置合并钩子，非运行时规则',
  '顶层.enabled': '服务端配置块开关',
  '顶层.showOpenaiOnSafari': 'Safari 平台差异，非 Chrome 扩展范围',
  '顶层.enableInputTranslation': '输入框翻译总开关，SPEC §3.2 排除',
  '顶层.enableFloatShare': '悬浮分享，SPEC §3.2 排除',
  '顶层.conflictOtherTranslator': '冲突检测，SPEC 未纳入',
  '顶层.isShowContextMenu': '右键菜单由本项目自行实现（manifest），出厂值不复用',
  '顶层.excludeTranslationHtmlTags': 'AI 引擎标签过滤，免费引擎路径不消费',
  '顶层.mutationBlockUrls':
    '动态翻译 URL 黑名单；本项目用站点规则 + mutationExcludeSelectors，登记差异',
  '顶层.immediateTranslationPattern': '立即翻译 URL pattern，SPEC 未纳入',
  '顶层.autoTranslateParams': '自动翻译 URL 参数，SPEC 未纳入',
  '顶层.translationGeneralConfig': '服务端引擎总配置，本项目用本地 registry',
  '顶层.translationFonts': '字体列表，本项目 CSS 固定',
  '顶层.popupVariant': 'popup 实验分桶，本项目不做 AB',
  '顶层.popupMode': 'popup 模式，本项目固定',
  '顶层.enableAiAssistant': 'AI 助手，SPEC §3.2 排除',
  '顶层.aiAssistantIds': 'AI 助手 id，SPEC §3.2 排除',
  '顶层.isEnableNotification': '通知中心，SPEC §3.2 排除',
  '顶层.isEnableGuideTips': '新手引导，SPEC §3.2 排除',
  '顶层.verifyRequestTimeout': '会员校验超时，SPEC §3.2 排除',
  '顶层.inactiveDays': '沉默天数统计（遥测），SPEC 未纳入',
  '顶层.translationUsageLimit': '用量限制，SPEC §3.2 排除',
}

if (!existsSync(factoryPath)) {
  throw new Error(`缺少原版出厂配置基线证据：${factoryPath}`)
} else {
  // 复用上面已读取并剔除 `rules` 的 original（live 模式同一份 default_config.json）
  const factory = original
  const flatten = (obj, prefix = '', out = {}) => {
    for (const [k, v] of Object.entries(obj ?? {})) {
      const key = prefix ? `${prefix}.${k}` : k
      if (v && typeof v === 'object' && !Array.isArray(v)) flatten(v, key, out)
      else out[key] = v
    }
    return out
  }
  /** 出厂「生效」= 非零 / 非空 / 非 false；零值字段不可能改变行为，不强制登记。 */
  const isEffective = (v) =>
    !(
      v === null ||
      v === false ||
      (typeof v === 'number' && v <= 0) ||
      (typeof v === 'string' && ['', 'false', '0'].includes(v.trim())) ||
      (Array.isArray(v) && v.length === 0) ||
      (v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 0)
    )

  const factoryTop = Object.fromEntries(
    Object.entries(factory).filter(([k]) => k !== 'generalRule'),
  )
  const pairs = [
    ['generalRule', factory.generalRule, generalRuleSchema.parse({})],
    ['顶层', factoryTop, userSettingsSchema.parse({})],
  ]
  let checkedDefaults = 0
  let waivedByPrefix = 0
  let waivedByField = 0
  for (const [scope, expectedTop, actualTop] of pairs) {
    for (const [key, value] of Object.entries(expectedTop ?? {})) {
      if (!(key in actualTop)) {
        if (!isEffective(value)) continue
        const full = `${scope}.${key}`
        if (FIELD_WAIVERS[full] !== undefined) {
          waivedByField += 1
        } else if (EXCLUDED_PREFIXES.some((re) => re.test(key))) {
          waivedByPrefix += 1
        } else {
          // ⚠️ 核心：新增的、出厂生效、但未声明也未登记 ⇒ 门禁失败
          report(
            `出厂生效字段未登记 ${full}`,
            '<需在 schema 声明，或在 verify-config-parity.mjs 的 FIELD_WAIVERS / EXCLUDED_PREFIXES 显式登记理由>',
            value,
          )
        }
        continue
      }
      // 已声明：展开成叶子逐项比对（只比 actual 里存在的叶子，
      // 嵌套对象的运营子字段不逐个强制，避免把服务端配置误判为缺口）。
      const expectedLeaf = flatten({ [key]: value })
      const actualLeaf = flatten({ [key]: actualTop[key] })
      for (const [leaf, want] of Object.entries(expectedLeaf)) {
        if (!(leaf in actualLeaf)) continue
        checkedDefaults += 1
        if (!same(want, actualLeaf[leaf])) {
          report(`出厂默认值 ${scope}.${leaf}`, want, actualLeaf[leaf])
        }
      }
      // ⚠️ **反向检查**（2026-12-08 补，F-316）：实际值里有、原版出厂**没有**的叶子
      // ⇒ 说明 schema 里填了原版不存在的默认值。
      //
      // 此前只比「两边都有的叶子」（`if (!(leaf in actualLeaf)) continue`），
      // 于是「原版是 `{}`、本项目填了完整对象」这种偏差**检不出来** ——
      // F-316 的 `preTranslateLimiter` 就是这么漏过去的（出厂口径从 `main`
      // 错成 `main-side`，影响翻译范围默认值）。
      //
      // 例外：`FIELD_WAIVERS` / `EXCLUDED_PREFIXES` 命中的字段按原样放行。
      for (const [leaf, have] of Object.entries(actualLeaf)) {
        // 原版该叶子存在 ⇒ 上面已比对过，跳过。
        if (leaf in expectedLeaf) continue
        const topKey = leaf.split('.')[0]
        const fullLeaf = `${scope}.${topKey}`
        if (FIELD_WAIVERS[fullLeaf] !== undefined) continue
        if (EXCLUDED_PREFIXES.some((re) => re.test(leaf))) continue
        if (EXCLUDED_PREFIXES.some((re) => re.test(topKey))) continue
        report(
          `出厂默认值 ${scope}.${leaf}（原版出厂无此叶子，本项目多填）`,
          '<原版无此默认值>',
          have,
        )
      }
    }
  }
  if (!json) {
    console.log(
      `[verify:config] 出厂默认值对账：已声明并比对 ${checkedDefaults} 项；` +
        `显式豁免 ${waivedByField} 项（逐项带理由）+ ${waivedByPrefix} 项（SPEC 排除子系统前缀）；` +
        `未登记 ${diffs.filter((d) => d.path.startsWith('出厂生效字段未登记')).length} 项`,
    )
  }
}

// —— 输出 ——
if (json) {
  console.log(JSON.stringify({ ok: diffs.length === 0, diffs }, null, 2))
} else {
  if (diffs.length === 0) {
    console.log('[verify:config] ✅ 全部通过')
  } else {
    console.log(`[verify:config] ❌ ${diffs.length} 项差异：\n`)
    for (const d of diffs) {
      console.log(`  ${d.path}`)
      console.log(`    原版：${JSON.stringify(d.expected)}`)
      console.log(`    实现：${JSON.stringify(d.actual)}`)
    }
  }
}

process.exit(diffs.length === 0 ? 0 : 1)
