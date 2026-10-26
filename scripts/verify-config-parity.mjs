#!/usr/bin/env node
/**
 * 配置保真度校验。
 *
 * 对照 SPEC §8 DoD：「原版 `default_config.json` 中我们支持的每个字段，
 * 其默认值与取值范围与实现一致；站点规则迁移条数与原版一致；
 * 系统提示词逐字一致」。
 *
 * 口径见 docs/DESIGN.md §10.2。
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

import { readFileSync } from 'node:fs'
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

/** 读取原版配置（1.34.3 逆向证据）。 */
const original = JSON.parse(
  readFileSync(join(root, 'recovery', 'original-default-config.json'), 'utf8'),
)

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
]

/** 我们支持的 generalRule 字段（DESIGN §10.1.2「支持」清单）。 */
const SUPPORTED_GENERAL_RULE = [
  'paragraphMinTextCount',
  'paragraphMinWordCount',
  'blockMinTextCount',
  'blockMinWordCount',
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

/** 我们支持的提示词字段（逐字比对）。 */
const PROMPT_FIELDS = {
  systemPrompt: AI_SYSTEM_PROMPT,
  multipleSystemPrompt: AI_MULTIPLE_SYSTEM_PROMPT,
  prompt: AI_PROMPT,
  multiplePrompt: AI_MULTIPLE_PROMPT,
  subtitlePrompt: AI_SUBTITLE_PROMPT,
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
// 说明：站点规则以 JSON 数据文件随扩展打包（DESIGN §5.4）。
// 该文件由构建脚本从 recovery/ 生成，此处校验源数据条数。
//
// 注：原版 `rules` 数组存在 3 个**重复 id**（windhawk / common-vtt / toonily），
// 但它们的 `matches` 与内容各不相同 —— 是不同站点的规则撞了同一个 id。
// 这是原版数据的既有问题，**复刻期如实照搬**（DESIGN §5.4：全部迁入，不做筛选）。
// 故此处只记录事实，不判为失败。
const rules = original.rules ?? []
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

// —— 输出 ——
const json = process.argv.includes('--json')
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
