/**
 * 代码保真度接线门禁（第二十一轮）。
 *
 * 背景：最早的实现里出现三类「没真参考原版」的问题——
 *   ① 凭空实现/参考错：`buildBlockStyle()` 定义了却全项目零调用；
 *   ② 配置抄错：`ignoreRichSelectors` 出厂 6 项被写成空数组；
 *   ③ 只抄字段不抄行为：`purifyRichHtml`/`domPurifyAddTags` 在 schema 里零消费。
 * 这类问题靠人眼走读会反复漏，故做成可执行断言，每轮门禁必跑。
 *
 * 检查项：
 *   A. 原版 bundle 里明确读取的配置字段（>=3 次），本项目源码完全没出现 → 候选缺口
 *   B. generalRuleSchema / userSettingsSchema 声明的字段，除声明处外零消费
 *      → **本项目零消费**；报告另列「原版读取」列，区分真缺口与出厂死配置（F-043）
 *   C. `export function` 定义了但在其它源码文件零调用 → 实现了没接线
 *   D. 站点规则 CONSUMED_RULE_FIELDS 与实际字段读取点的交集统计
 *
 * 输出：终端摘要 + docs/process/reports/PARITY-WIRING-REPORT.md（纯诊断，不因候选多而判失败；
 *       但 C 类里属于白名单的关键函数会判失败）。
 *
 * 用法：node scripts/verify-code-parity.mjs [--strict]
 */

import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const strict = process.argv.includes('--strict')
/**
 * ⚠️ 2026-12-05（F-178）：A 段原来读 `~/translator-agent-original-plugin/content_main.js`
 * —— 那是 **v1.34.4 历史基线**，而 B 段读旧基线。
 * 同一份报告混用两个版本 ⇒ A / B 结论不可比，且 v1.34.4 已归档、
 * 换机后该路径不存在会直接 `readFile` 抛错。
 *
 * 现在统一为 **当前基线 v1.36.5**（与 B 段同源：`recovery-v1.36.5-unpack/original-1365/content_main.js`）。
 */
const ORIGINAL_CONTENT_FILE = join(
  root,
  'recovery-v1.36.5-unpack',
  'original-1365',
  'content_main.js',
)

/** 递归收集 .ts 源码（不含测试）。 */
async function collect(dir, out = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name)
    if (entry.isDirectory()) await collect(p, out)
    else if (entry.name.endsWith('.ts')) out.push(p)
  }
  return out
}

const srcFiles = [
  ...(await collect(join(root, 'src', 'content'))),
  ...(await collect(join(root, 'src', 'background'))),
  ...(await collect(join(root, 'src', 'shared'))),
  ...(await collect(join(root, 'src', 'ui'))),
]
const sources = new Map()
for (const f of srcFiles) sources.set(f, await readFile(f, 'utf8'))
const allSrc = [...sources.values()].join('\n')
const schemaPath = join(root, 'src', 'shared', 'schema', 'user-settings.ts')
const siteRulesPath = join(root, 'src', 'shared', 'schema', 'site-rules.ts')
const schemaText = await readFile(schemaPath, 'utf8')
const siteRulesText = await readFile(siteRulesPath, 'utf8')

/**
 * 标识符边界检查（字面量正则，避免 semgrep detect-non-literal-regexp）。
 * 字段名/函数名都来自本地源码，不是用户输入，但仍用固定正则更稳妥。
 */
const IDENT_CHAR = /[A-Za-z0-9_$]/
function countIdentifier(text, word) {
  if (!word) return 0
  let count = 0
  let i = 0
  while ((i = text.indexOf(word, i)) !== -1) {
    const before = text[i - 1]
    const after = text[i + word.length]
    const okBefore = before === undefined || !IDENT_CHAR.test(before)
    const okAfter = after === undefined || !IDENT_CHAR.test(after)
    if (okBefore && okAfter) count += 1
    i += word.length
  }
  return count
}

// —— A. 原版代码里读取的配置字段 ——
//
// ⚠️ 2026-12-05（F-178）：删掉 `/\bn\.(\w+)/g` 与 `/\bt\.config\.(\w+)/g`。
// 前者把**任意** `n.xxx` 当配置读取：实测引入 909 个伪字段
// （`includes` / `split` / `map` / `hostname` / `exec` / `delete` …），
// A 段 77 个候选大半是它造的噪声。后者完全被
// `\b(?:filterRule|rule|generalRule|config)\.` 的 `config\.` 分支覆盖。
//
// 现口径：只用带配置对象前缀的形式。
const bundle = await readFile(ORIGINAL_CONTENT_FILE, 'utf8')
const fieldReads = new Map()
for (const re of [/\b(?:filterRule|rule|generalRule|config)\.([A-Za-z_$][A-Za-z0-9_$]*)/g]) {
  let m
  while ((m = re.exec(bundle))) {
    const k = m[1]
    fieldReads.set(k, (fieldReads.get(k) || 0) + 1)
  }
}
/**
 * 排除白名单（第三十七轮口径修正，勿再合并成一个大正则）。
 *
 * 旧实现注释写「SPEC §3.2 明确排除」，但 §3.2 原文只列了登录会员 / AI Write /
 * 视频字幕 / 漫画图片 / 输入框翻译 / 悬浮球 / 价格教程 / 反馈客服 / PDF /
 * Side Panel，**没有** glossary、selection、mouseHover、interfaceLanguage、
 * shareCard、quickButton、touchShortcut。尤其 `glossary` 属 §3.1 明确要求的
 * 术语库 ⇒ 旧白名单把「该声明的都声明了」的分母缩小了。
 *
 * 现在每个词必须挂在一条可审计的依据下；`glossary` / `selection` /
 * `mouseHover` / `interfaceLanguage` / `shareCard` / `quickButton` /
 * `touchShortcut` / `term_` 一律移出白名单，如实作为候选报出。
 */
const EXCLUSION_GROUPS = [
  {
    basis: 'SPEC §3.2 视频字幕',
    words: ['video', 'subtitle', 'removeCueChangeListeners'],
  },
  {
    basis: 'SPEC §3.2 漫画/图片翻译、PDF、AI Write',
    words: ['manga', 'pdf', 'aiWriting', 'aiScript', 'writing'],
  },
  {
    basis: 'SPEC §3.2 输入框翻译',
    words: [
      'inputTranslation',
      'inputConfig',
      'enableInput',
      'enableInputDeepActive',
      'inputLanguageCodeAlias',
    ],
  },
  {
    basis: 'SPEC §3.2 悬浮球 / 价格教程 / 反馈客服 / 会员登录',
    words: [
      'floatBall',
      'floatBallTooltipRule',
      'donate',
      'reward',
      'login',
      'account',
      'user_behaviour',
      'identity',
    ],
  },
  {
    basis: 'SPEC §3.2 输入框翻译（含划词 selectionTranslation）/ 分享卡片',
    words: ['selectionTranslation', 'shareCardRule'],
  },
  {
    basis: 'SPEC §3.2 视频字幕子字段（quickButtonRule 挂在 subtitleRule 下）',
    words: ['quickButtonRule'],
  },
  {
    basis: '触屏手势快捷键（touchShortcuts，SPEC 已定稿 5 条快捷键，其余随排除功能移除）',
    words: ['touchShortcutsToggleTranslatePage'],
  },
  {
    basis: '本项目不采集遥测（SPEC §8）',
    words: ['telemetry', 'analytics', 'trace', 'enablePerformanceReport'],
  },
  {
    basis: '已在 scripts/verify-config-parity.mjs FIELD_WAIVERS / 前缀豁免逐条登记',
    words: [
      'performanceUrlPatternGroups',
      'sourceLanguageUrlPattern',
      'translationModeUrlPattern',
      'translationLanguagePattern',
      'translationParagraphLanguagePattern',
      'useOnlineOptions',
      'sourceText',
      'localConfig',
      'rawUserConfig',
      'attachRule',
      'pageType',
      'allowInnerInvoke',
      'serviceType',
      'frameId',
      'loadingContainerSelector',
      'appendSelector',
      'preTranslateLimiter',
      'clearMark',
      'batchPattern',
      'enableBatchPatternDetection',
      'immediateTranslationPattern',
      'movedFromGlossaryId',
    ],
  },
  {
    basis: 'bundle 内部对象属性 / 库函数（正则 n.xxx 误提取，非配置字段）',
    words: [
      'charAt',
      'onError',
      '_length',
      'isIcann',
      'isPrivate',
      'publicSuffix',
      'transportGeneration',
      'humanPreferred',
      'enableHookDownload',
    ],
  },
]
/** 每个排除词都必须有依据，防止今后无声缩小分母。 */
const exclusionWords = EXCLUSION_GROUPS.flatMap((g) => g.words)
const duplicated = exclusionWords.filter((w, i) => exclusionWords.indexOf(w) !== i)
if (duplicated.length)
  throw new Error(`[verify:parity] 白名单词重复登记依据: ${duplicated.join(', ')}`)
if (EXCLUSION_GROUPS.some((g) => !g.basis || !g.words.length)) {
  throw new Error('[verify:parity] 白名单存在无依据的空分组')
}
const EXCLUDED = new RegExp(exclusionWords.join('|'), 'i')

/**
 * 已用不同命名真实实现、但字段名不会出现在 src 的候选：报告里注明，
 * 避免「零出现」被误读成功能缺失（第三十七轮 i18n / 术语库核对结论）。
 */
const EQUIVALENT_IMPLEMENTATIONS = {
  interfaceLanguage: 'chrome.i18n + public/_locales/ 22 语言（src/shared/i18n.ts）',
  glossary: 'buildTermsPrompt() + glossaries schema（src/background/services/registry.ts）',
}
/** 移出白名单后暴露、尚未逐条定案的候选（不粉饰为已实现）。 */
const PENDING_REVIEW = []

const missingFields = [...fieldReads.entries()]
  .filter(
    ([k, n]) => n >= 3 && k.length > 3 && !EXCLUDED.test(k) && countIdentifier(allSrc, k) === 0,
  )
  .sort((a, b) => b[1] - a[1])

/** 定量回答「白名单遮住了多少字段」（不判失败，纯诊断）。 */
const unfilteredCandidates = [...fieldReads.entries()].filter(
  ([k, n]) => n >= 3 && k.length > 3 && countIdentifier(allSrc, k) === 0,
)
const maskedCount = unfilteredCandidates.length - missingFields.length

// —— B. schema 声明但源码零消费 ——
//
// ⚠️ 声明集合的识别必须容忍**字段声明换行**（`name: z\n  .record(...)`）。
// 2026-11-16（F-048）踩过：把 `initialGlobalAttributes` 的声明改成多行后，
// 旧正则 `^\s{2}(name)\s*:\s*z\.` 匹配不到 ⇒ 「声明数」从 85 掉到 84，
// 报告里凭空多出一个字段 —— 是**脚本误报**，不是代码问题。
// 现在改为：`name:` 后**跨行**找到第一个 `z.` 即视为声明。
const declared = new Set()
{
  const re = /^\s{2}([A-Za-z_$][A-Za-z0-9_$]*)\s*:\s*z[\s.]/gm
  for (const m of schemaText.matchAll(re)) declared.add(m[1])
  // 兜底：`name: z` 后面换行再接 `.` 的写法
  for (const m of schemaText.matchAll(/^\s{2}([A-Za-z_$][A-Za-z0-9_$]*)\s*:\s*z\s*$/gm)) {
    declared.add(m[1])
  }
}
const nonSchemaSrc = [...sources.entries()]
  .filter(([f]) => f !== schemaPath && f !== siteRulesPath)
  .map(([, text]) => text)
  .join('\n')
const deadConfig = [...declared].filter((k) => countIdentifier(nonSchemaSrc, k) === 0).sort()

/**
 * 原版源码里这些字段**是否也被读取**（F-043，2026-11-16）。
 *
 * 「本项目零消费」≠「原版死配置」。35 个 B 类字段里有 28 个原版**确实消费**
 * ⇒ 它们是真实缺口，只是本项目没接。反过来只有「原版也零出现」才是死配置。
 *
 * ⚠️ 2026-12-05（F-178）：旧实现 `catch { originalSourceText = null }` ——
 * 取证目录缺失时**静默降级**，报告里「原版读取」列全变成「（无原版源码）」，
 * 门禁照样全绿。这正是 CLAUDE.md 明令禁止的「静默降级会产出没有证据的结论」。
 * 现在目录缺失**直接抛错**并打印恢复路径（与 build / verify:config 口径一致）。
 */
const originalSourceText = await readFile(ORIGINAL_CONTENT_FILE, 'utf8')

/** 字段在原版 content 侧是否被读取（标识符边界匹配）。 */
/**
 * 原版是否**真的读取**该字段。
 *
 * ⚠️ 2026-12-05（F-177）：旧实现用 `countIdentifier(originalSourceText, field)`
 * —— 只数「字段名出现过」，于是**出厂配置里的字段定义**（`default_config.json`
 * 的键）也被当成「读取」⇒ 7 个出厂死配置被误报成「真实缺口」。
 *
 * 实测（v1.34.4 content_main.js，`rule.`/`config.` 前缀计数）：
 * `additionalSelectors` / `atomicBlockTags` / `cacheCleanIntervalDay` /
 * `cleanIntervalDay` / `detectTextBufferLength` / `enableDynamicIgnore` /
 * `floatEffectParagraphNum` / `languageDetectMinTextCount` 全部 **0 次**。
 *
 * 现口径：必须出现 `rule.<f>` / `config.<f>` / `generalRule.<f>` / `filterRule.<f>`
 * 任一形式才算「原版读取」；`originalSourceText` 不再可能是 null（缺失即抛错）。
 */
function originalReads(field) {
  const re = new RegExp(
    `\\b(?:filterRule|rule|generalRule|config)\\.${field.replace(/[$]/g, '\\$&')}\\b`,
  )
  return re.test(originalSourceText)
}

/**
 * 「本项目零消费」里**原版确实读取**、且**仍需处理**的那些 —— 真缺口。
 *
 * ⚠️ 2026-12-05（F-195）：排除三类已定性的（详见 `PARITY-B-TRIAGE.md`）：
 * - 出厂死配置（`originalReads() === false`）
 * - **架构差异**：本项目无对应子系统、无落点（如 `longHtmlTextLength` 依赖提交队列）
 * - **已裁决不复刻**
 */
const ARCHITECTURAL_DIFFS = new Set(['longHtmlTextLength'])

/**
 * `PARITY-B-TRIAGE.md` §汇总 的**最终裁决**（2026-12-05）——逐条追到消费点后定性。
 *
 * 这里的字段**原版确实读取**，但已裁决「不需要本项目实现」，理由逐条如下。
 * 表格里必须显示这个裁决，否则读者会看到「真缺口（待处理）」与本文件
 * / triage 的「已关闭」两处结论互相矛盾（v0.0.378 修）。
 */
const TRIAGED_VERDICTS = new Map([
  ['longHtmlTextLength', '架构差异（无提交队列 ⇒ 无落点）'],
  ['aiTranslatedCheck', '不可复刻（渠道：依赖官方会员侧返回）'],
  ['runtimePressureToast', '零行为（出厂关闭，开启需原版特有压力监测）'],
  ['enableServerDetectLanguage', '依赖后端（服务端语言检测）'],
  ['settingsPageVariant', '只有 modern 版（本项目无 floating 布局）'],
  ['waitForSelectorsTimeout', '已实现（D-177，v0.0.375 起接 `waitForSelectors`）'],
  ['isEnableGuideTips', '已裁决移除（视频字幕引导；用户要求删除开关，无字幕子系统）'],
  ['telemetry', '已裁决不采集（无遥测/远端上报；用户要求删除开关，仅配置保真）'],
  ['termsDomainWithSelf', '无对应子系统（文章术语域名级过滤未实现，schema 仅配置保真）'],
])

const trueGaps = deadConfig.filter(
  (k) => originalReads(k) === true && !ARCHITECTURAL_DIFFS.has(k) && !TRIAGED_VERDICTS.has(k),
)

// —— C. 导出函数零调用（排除自身定义与测试文件） ——
const exported = new Map()
for (const [f, text] of sources) {
  for (const m of text.matchAll(/export\s+(?:async\s+)?function\s+([A-Za-z_$][A-Za-z0-9_$]*)/g)) {
    if (!exported.has(m[1])) exported.set(m[1], f)
  }
}
// 测试文件只参与「是否被引用」统计，不作为生产接线证据
const testFiles = await collect(join(root, 'tests'))
const testTexts = (await Promise.all(testFiles.map((f) => readFile(f, 'utf8')))).join('\n')
const unwired = []
const testOnly = []
/** 声明为「测试辅助 / 查询 API」的导出：注释里带这些标记的不算未接线缺陷。 */
const TEST_HELPER_MARK = /(?:供测试|测试用|供[^\n]*查询|for testing|test helper)/i
for (const [name, defFile] of exported) {
  let prodUses = 0
  for (const [f, text] of sources) {
    let hits = countIdentifier(text, name)
    if (f === defFile) hits -= 1 // 减去 `export function name` 定义本身
    prodUses += hits
  }
  const testUses = countIdentifier(testTexts, name)
  const row = { name, defFile: defFile.replace(root + '/', ''), testUses }
  // ⚠️ 2026-12-05（F-178）：`resetSelectionTranslationState` / `isMouseHoverEnabled` /
  // `isDirectOnHoverEnabled` 被报成「未接线」，但源码注释明确写着「供测试」/
  // 「供设置页与 popup 查询」——是**有意的 API**，不是缺陷。按注释标记排除。
  const declText = sources.get(defFile) ?? ''
  const declIdx = declText.indexOf('export function ' + name)
  const isTestHelper =
    declIdx >= 0 && TEST_HELPER_MARK.test(declText.slice(Math.max(0, declIdx - 400), declIdx + 240))
  if (isTestHelper && prodUses <= 0) continue
  if (prodUses <= 0 && testUses > 0) testOnly.push(row)
  else if (prodUses <= 0) unwired.push(row)
}
unwired.sort((a, b) => a.name.localeCompare(b.name))
testOnly.sort((a, b) => a.name.localeCompare(b.name))

// —— D. CONSUMED_RULE_FIELDS 覆盖 ——
const consumed = new Set([...siteRulesText.matchAll(/^\s*'([^']+)',/gm)].map((m) => m[1]))

const lines = [
  '# 代码保真度接线报告',
  '',
  `> 生成：\`node scripts/verify-code-parity.mjs\` · ${new Date().toISOString()}`,
  '> 纯诊断：列出「有没有真参考原版」的可执行证据，不替代人工判定。',
  '',
  '## A. 原版代码读取、本项目源码完全没出现的字段',
  '',
  `原版提取到 ${fieldReads.size} 个字段读取名；过滤排除子系统与低频后，候选 **${missingFields.length}** 个。`,
  '',
  '| 字段 | 原版读取次数 |',
  '|---|---|',
  ...missingFields.slice(0, 60).map(([k, n]) => `| \`${k}\` | ${n} |`),
  '',
  `> 候选不等于缺口：排除依据见 E 节，主链路候选仍需逐个人工确认（禁止改归一化/比较器刷数）。`,
  '>',
  '> **逐条定性已完成**（2026-12-05）：`docs/process/PARITY-A-TRIAGE.md` 把本段候选',
  '> 全部归入 §3.2 排除 / 隐私埋点 / 请求参数 / 缺子系统四类，并对账合计。',
  '> 新增候选时必须同步该文件，否则视为未定性。',
  '',
  '## B. schema 声明但源码零消费（本项目零消费 ≠ 原版死配置）',
  '',
  `声明 ${declared.size} 个字段，本项目零消费 **${deadConfig.length}** 个。`,
  '',
  '> ⚠️ **「本项目零消费」不等于「原版死配置」**（F-043，2026-11-16）：',
  '> 「原版读取」列为 **是** 的字段是**真实缺口**（原版确实用，本项目没接）；',
  '> 两列都是「否」才是**出厂死配置**（schema 保留默认值只为配置保真，',
  '> 与 `buildTimeout` / `consumeTimeout` 同类）。',
  '> **逐条定性已完成**（2026-12-05）：`docs/process/PARITY-B-TRIAGE.md` 对「是」的字段',
  '> 全部追到最终消费点并给出判定（真实缺口 / 架构差异 / 零行为 / 不可复刻）。',
  '> 新增「是」的字段必须同步该文件。',
  '',
  '> 逐字段取证与分组方案见 `docs/process/ALIGNMENT-ORIGINAL.md` F-043；',
  '> **未擅自开工**。',
  '',
  ...(deadConfig.length
    ? [
        '| 字段 | 原版读取 | 判定 |',
        '|---|---|---|',
        ...deadConfig.map((k) => {
          const read = originalReads(k)
          const readCell = read === null ? '（无原版源码）' : read ? '**是**' : '否'
          const verdict = !read
            ? '出厂死配置'
            : TRIAGED_VERDICTS.get(k) // 已定性 ⇒ 显示裁决，不再标「待处理」
              ? TRIAGED_VERDICTS.get(k)
              : '**真缺口（待处理）**'
          return `| \`${k}\` | ${readCell} | ${verdict} |`
        }),
      ]
    : ['（无）']),
  '',
  '## C. 导出函数定义了但其它源码零调用（实现了没接线）',
  '',
  `导出函数 ${exported.size} 个；生产零调用 **${unwired.length}** 个，仅测试引用 **${testOnly.length}** 个。`,
  '',
  ...(unwired.length
    ? [
        '| 函数 | 定义文件 |',
        '|---|---|',
        ...unwired.map((x) => `| \`${x.name}\` | \`${x.defFile}\` |`),
      ]
    : ['（无）']),
  '',
  '### 仅测试引用（不算生产接线，但也不算完全死代码）',
  '',
  ...(testOnly.length
    ? [
        '| 函数 | 定义文件 | 测试引用数 |',
        '|---|---|---|',
        ...testOnly.map((x) => `| \`${x.name}\` | \`${x.defFile}\` | ${x.testUses} |`),
      ]
    : ['（无）']),
  '',
  '## D. CONSUMED_RULE_FIELDS',
  '',
  `站点规则可覆盖字段白名单 **${consumed.size}** 个。`,
  '',
  '## E. 排除白名单分母审计',
  '',
  `排除词 **${exclusionWords.length}** 个，分属 **${EXCLUSION_GROUPS.length}** 组依据；`,
  `未过滤候选 ${unfilteredCandidates.length} 个，白名单遮住 **${maskedCount}** 个，`,
  `过滤后候选 ${missingFields.length} 个。每个排除词都有登记依据，无依据即门禁报错。`,
  '',
  '| 依据 | 排除词数 |',
  '|---|---|',
  ...EXCLUSION_GROUPS.map((g) => `| ${g.basis} | ${g.words.length} |`),
  '',
  '### 第三十七轮从白名单移出（旧注释误称 SPEC §3.2 排除）',
  '',
  '`glossary` / `term_` / `selection` / `mouseHover` / `interfaceLanguage` /',
  '`shareCard` / `quickButton` / `touchShortcut`；SPEC §3.1 **明确要求术语库**，',
  '§3.2 未列界面多语言与划词悬停 ⇒ 不再以「排除」名义隐去。',
  '',
  '### 字段名零出现但已用不同命名实现（非缺口）',
  '',
  '| 原版字段 | 本项目等价实现 |',
  '|---|---|',
  ...Object.entries(EQUIVALENT_IMPLEMENTATIONS).map(([k, v]) => `| \`${k}\` | ${v} |`),
  '',
  '### 待逐条定案（不得直接判为「原版无此行为」）',
  '',
  ...(PENDING_REVIEW.length
    ? PENDING_REVIEW.map((k) => `- \`${k}\``)
    : [
        '（第三十八轮已全部定案为 SPEC §3.2 排除，见 CHANGELOG §19：',
        '`selectionTranslation`/`shareCardRule`/`floatBallTooltipRule`/`quickButtonRule`（字幕子字段）/`touchShortcutsToggleTranslatePage`）',
      ]),
  '',
]
const reportDir = join(root, 'docs', 'process', 'reports')
const reportPath = join(reportDir, 'PARITY-WIRING-REPORT.md')
await mkdir(reportDir, { recursive: true })
const stampRe = /(> 生成：`node scripts\/verify-code-parity\.mjs` · )[^\n]+/
const nextReport = lines.join('\n') + '\n'
let prevReport = ''
try {
  prevReport = await readFile(reportPath, 'utf8')
} catch {
  // 初次生成没有旧报告
}
// 内容未变（仅时间戳不同）时不写盘，避免每次 `npm run check` 把 tracked 报告弄脏。
if (
  !prevReport ||
  prevReport.replace(stampRe, '$1<TS>') !== nextReport.replace(stampRe, '$1<TS>')
) {
  await writeFile(reportPath, nextReport, 'utf8')
}

console.log(`[verify:parity] A 原版读取但本项目零出现: ${missingFields.length} 个候选`)
console.log(
  // ⚠️ 2026-12-05（F-195）：旧提示串把「零消费」的**全部**字段跟在「真缺口」后面
  // （`deadConfig.slice(0,10)`），读者会以为列出的是真缺口 —— 实际 21 个里只有 7 个是。
  // 现在分开列：真缺口 / 死配置各占一行。
  `[verify:parity] B 本项目零消费: ${deadConfig.length} 个（原版也读取的真缺口 ${trueGaps.length} 个；其余 ${deadConfig.length - trueGaps.length} 个为出厂死配置/已裁决/架构差异，判定见报告 B 段）`,
  trueGaps.length
    ? `[verify:parity] B 真缺口 → ${trueGaps.join(', ')}`
    : '[verify:parity] B 真缺口 → （无）',
)
console.log(
  `[verify:parity] C 生产零调用: ${unwired.length} 个 ${
    unwired.length
      ? '→ ' +
        unwired
          .slice(0, 10)
          .map((x) => x.name)
          .join(', ')
      : ''
  } | 仅测试引用 ${testOnly.length} 个`,
)
console.log(`[verify:parity] D CONSUMED_RULE_FIELDS: ${consumed.size} 个`)
console.log('[verify:parity] 报告 → docs/process/reports/PARITY-WIRING-REPORT.md')

if (strict && unwired.length) {
  console.error(`[verify:parity] ❌ strict 模式：${unwired.length} 个导出函数未接线`)
  process.exit(1)
}
