#!/usr/bin/env node
/**
 * 设置页「控件一致性」审计。
 *
 * 把 2026-12-06 连续 6 轮手工排查出的 4 个维度固化成脚本，
 * 防止同类问题再次溜进门禁之外。
 *
 * ## 4 个检查维度（每个都对应一个已修的真缺陷）
 *
 * | 维度 | 判据 | 对应修复 |
 * |---|---|---|
 * | A 搜索条目可跳转 | registry 的每个 `id` 都能在 HTML 找到 `[data-settings-target]` | F-252（about.help/community/legal 搜得到点不动）|
 * | B 快捷键有 command | HTML 的 `shortcuts.command.*` 都在 `manifest.json` 的 `commands` 里 | F-253（视频字幕快捷键假控件）|
 * | C 分区有控件 | 每个 `[data-settings-target]` 要么含交互控件，要么是已登记的信息块 | F-254（账户同步空壳分区）|
 * | D disabled 有说明 | 每个 `disabled` 控件都有 `title` 或 `aria-label` | F-255（查看历史按钮禁用且沉默）|
 *
 * ## 用法
 *
 *   node tools/audit-ui-controls.mjs            # 只报告
 *   node tools/audit-ui-controls.mjs --strict   # 有未登记问题时退出码 1（可进 check）
 *
 * 纯静态分析（读 HTML + manifest + registry），**不需要浏览器**，耗时 <1s。
 */

import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = (rel) => readFileSync(join(root, rel), 'utf8')

function readJson(path) {
  return JSON.parse(read(path))
}

const SOURCE_FILES = [
  'src/ui/popup/index.ts',
  'src/ui/popup/feature-drawers.ts',
  'src/ui/options/index.ts',
  'src/ui/options-modern/index.ts',
  'src/ui/options-modern/general-layout.ts',
  'src/content/error-modal.ts',
  'src/content/error-inline.ts',
]

const HTML = read('public/options.html')
// ⚠️ popup 也要查同一批维度（E/F）——它同样承载用户可见文案与控件。
const POPUP = read('public/popup.html')
const MANIFEST = JSON.parse(read('public/manifest.json'))

/**
 * 已登记的信息块：有 `data-settings-target` 但**故意**不含交互控件
 * （纯展示的说明/品牌/优先级提示）。每条都要写理由。
 */
const KNOWN_INFO_BLOCKS = new Map([
  ['advanced.rules', '纯说明「规则与例外」的用途，无可配置项'],
  ['selection-translation.rules', '纯说明「规则与例外」的用途，无可配置项'],
  ['translation-rules.priority', '优先级的文字说明，规则本身在下方列表里配置'],
  ['about.brand', '品牌信息（象译 / 翻页通事 / 版本号），纯展示'],
  // —— 容器级 target：控件在**子行**里（section / card 自身只作跳转锚点）——
  ['general.interface-language', '容器：语言下拉的锚点在行级，section 自身只作滚动目标'],
  ['terms.catalog', '容器：AI 术语库页的 `<h2>` 锚点'],
  ['terms.result-behavior', '容器：整段「结果行为」的 section 锚点，控件在内部各行'],
  ['mouse-hover.trigger', '容器：悬停触发方式的 section 锚点，控件在内部各行'],
  ['translation-rules.websites', '容器：规则列表的 section 锚点，列表项动态生成'],
  ['shortcuts.common', '容器：快捷键分组标题锚点'],
  ['shortcuts.page-subtitle', '容器：快捷键分组标题锚点'],
  ['import-export.local', '容器：本地备份 section 锚点，控件在内部行'],
])

/**
 * 已登记的「搜索条目无对应 DOM」例外。
 *
 * ⚠️ 为什么允许存在：`ORIGINAL_SEARCH_REGISTRY` 的设计目标是**对齐原版
 * `options_v2.js` 的 `l3` 静态注册表**（154 条），而其中大量条目对应
 * **SPEC §3.2 排除**的子系统（开发者面板 / 输入框翻译 / 视频字幕 /
 * 漫画 / 悬浮球 / 圈选 / AI Write / Side Panel 快捷键 / 账户与云同步）。
 *
 * 这些条目**不渲染 DOM** ⇒ 搜索里会出现但点不动。
 *
 * 两个可选口径（**当前选 B**）：
 * - A：从注册表删除 ⇒ 表不再与原版 `l3` 一一对应，后续对照会漏项；
 * - B：**保留条目 + 本白名单逐条登记**，把「不可达」变成**显式状态**而非隐患。
 *
 * ⇒ 新增一条「搜得到点不动」必须在此登记理由，否则 `--strict` 失败。
 *   这比「删掉眼不见」更能防止回归：删除后没人知道那里原本该有什么。
 */
const KNOWN_UNREACHABLE_ENTRIES = new Map(
  // 由下方 `groupUnreachable()` 自动归类前缀，见该函数注释。
  [],
)

/**
 * 按前缀归类：这些前缀下的条目均属 SPEC §3.2 排除子系统，不渲染 DOM。
 *
 * ⚠️ 2026-12-12（F-357）：**已进 `ITEM_AVAILABILITY` 的条目从这里移除**
 *   （单一事实来源，避免两处漂移）：
 *   - `ai-assistant.catalog` ⇒ **已过时**：AI 专家页已完整复刻（F-349~F-351），
 *     真机运行时 `data-settings-target="ai-assistant.catalog"` **存在**
 *     （panel 根，对齐原版 `options_v2/entry.js:4033113`）。
 *   - `shortcuts.hover` ⇒ **已过时**：原版现代页**有**该 section
 *     （`options_v2/entry.js:3553308`），我们运行时也有（`rebuildCardsByMarker` 重建）。
 *   - `shortcuts.touch.*` / `shortcuts.area` / `shortcuts.services` /
 *     `shortcuts.command.toggleSidePanel` / `services.subtitle` /
 *     `services.area-translation` / `services.input` / `ai-refined.enabled`
 *     ⇒ 全部登记进 `ITEM_AVAILABILITY`（false）。
 */
const EXCLUDED_PREFIXES = [
  ['developer.', '开发者面板（SPEC §3.2）'],
  ['input.', '输入框翻译（SPEC §3.2）'],
  ['area-translation.', '圈选翻译（SPEC §3.2）'],
  ['ai-writing.', 'AI Write（SPEC §3.2）'],
  ['subtitle.', '视频字幕（SPEC §3.2）'],
  ['manga.', '漫画/图片翻译（SPEC §3.2）'],
  ['floating.', '悬浮球（SPEC §3.2）'],
  ['translation-rules.floating', '悬浮球规则（SPEC §3.2）'],
  ['translation-rules.input', '输入框翻译规则（SPEC §3.2）'],
  ['translation-rules.ai-writing', 'AI Write 规则（SPEC §3.2）'],
]

let problems = 0
const report = (dim, msg) => {
  problems += 1
  console.log(`  ❌ [${dim}] ${msg}`)
}

// ───────────────────────── A. 搜索条目可跳转 ─────────────────────────
// registry 是 TS 文件，用正则取 `id: '…'`（够用且不需要编译）。
const registrySrc = read('src/ui/options-modern/search-registry.ts')
const registryIds = [...registrySrc.matchAll(/^\s*\{\s*id:\s*'([^']+)'/gm)].map((m) => m[1])
/**
 * 「可达 target」= HTML 静态标注的 **∪** 源码里运行时标注的。
 *
 * ⚠️ 2026-12-12（F-357）：此前这里是**逐个来源手工枚举**（`GENERAL_CARDS` 的
 *   `{target}` / `SCENE_SERVICES` 的 `{target}` / `PANEL_ROOT_TARGET` /
 *   `rebuildCardsByMarker` 的 `key` …）⇒ 每新增一个运行时来源就要改这个脚本，
 *   漏一个 ⇒ 那批 target 全被判成「搜得到但点不动」（实测漏了
 *   `ai-assistant.catalog` / `terms.catalog` / `shortcuts.hover`）。
 *
 *   ⇒ 改为**统一扫全部源码**的字面量：
 *   - `data-settings-target="…"`（HTML 里静态写的）
 *   - `dataset.settingsTarget = '…'`（运行时直接赋值）
 *   - `{ target: '…' }`（结构体里的 target 字段）
 *   - `key: '…'`（`rebuildCardsByMarker` 的 spec ⇒ 需按 `ORIGINAL_TARGET_ALIAS` 换算）
 *   - `'key': 'value'`（`ORIGINAL_TARGET_ALIAS` 映射本身）
 */
const htmlTargets = new Set([...HTML.matchAll(/data-settings-target="([^"]+)"/g)].map((m) => m[1]))
// ⚠️ 快捷键页的 section target 由 `spec.key` 经 `ORIGINAL_TARGET_ALIAS` 换算
//   （`general-layout.ts:812`）⇒ 先建映射表。
const aliasBlock = read('src/ui/options-modern/general-layout.ts').match(
  /ORIGINAL_TARGET_ALIAS[^=]*=\s*\{([^}]*)\}/,
)
const aliasMap = new Map(
  [...(aliasBlock?.[1] ?? '').matchAll(/'([^']+)':\s*'([^']+)'/g)].map(([, k, v]) => [k, v]),
)
for (const file of SOURCE_FILES) {
  const src = read(file)
  for (const m of src.matchAll(/dataset\.settingsTarget\s*=\s*'([^']+)'/g)) htmlTargets.add(m[1])
  for (const m of src.matchAll(/\{\s*target:\s*'([^']+)'/g)) htmlTargets.add(m[1])
  for (const m of src.matchAll(/\bkey:\s*'(shortcuts\.[^']+)'/g)) {
    htmlTargets.add(aliasMap.get(m[1]) ?? m[1])
  }
  // `PANEL_ROOT_TARGET` 之类的常量表：`ai: 'ai-assistant.catalog'`
  for (const m of src.matchAll(/PANEL_ROOT_TARGET[^}]*}/g)) {
    for (const t of m[0].matchAll(/:\s*'([^']+)'/g)) htmlTargets.add(t[1])
  }
}
for (const [, v] of aliasMap) htmlTargets.add(v)
// ⚠️ 2026-12-12（F-357）：**可用性表**（单一事实来源）——
//   `ITEM_AVAILABILITY[id] === false` 的条目**不进搜索** ⇒ 不算死条目。
const availabilitySrc = read('src/ui/options-modern/item-availability.ts')
const UNAVAILABLE_IDS = new Set(
  [...availabilitySrc.matchAll(/^\s*'([^']+)':\s*false,/gm)].map((m) => m[1]),
)

console.log(`\n[A] 搜索条目可跳转（${registryIds.length} 条）`)
let excludedCount = 0
for (const id of registryIds) {
  if (htmlTargets.has(id)) continue
  if (KNOWN_UNREACHABLE_ENTRIES.has(id)) continue
  // ⚠️ 2026-12-12（F-357）：**可用性表**登记为不可用的条目
  //   （`src/ui/options-modern/item-availability.ts` 的 `ITEM_AVAILABILITY[id] === false`）
  //   本来就**不进搜索** ⇒ 不是「搜得到但点不动」。
  //   单一事实来源 = 可用性表；不要在这里另抄一份白名单。
  if (UNAVAILABLE_IDS.has(id)) {
    excludedCount += 1
    continue
  }
  const excluded = EXCLUDED_PREFIXES.find(([prefix]) => id.startsWith(prefix))
  if (excluded) {
    excludedCount += 1
    continue
  }
  report('A', `registry 条目「${id}」在 HTML 里找不到 data-settings-target ⇒ 搜得到但点不动`)
}
if (excludedCount > 0) {
  console.log(`  ℹ ${excludedCount} 条属 SPEC §3.2 排除子系统（已按前缀归类，不算问题）`)
}
if (problems === 0) console.log('  ✅ 全部可跳转')

// ───────────────────────── B. 快捷键有 command ─────────────────────────
const commandIds = new Set(Object.keys(MANIFEST.commands ?? {}))
const htmlCommands = [
  ...new Set(
    [...HTML.matchAll(/data-settings-target="shortcuts\.command\.(\w+)"/g)].map((m) => m[1]),
  ),
]

console.log(`\n[B] 快捷键有对应 command（HTML 引用 ${htmlCommands.length} 个）`)
const problemsBeforeB = problems
for (const cmd of htmlCommands) {
  if (!commandIds.has(cmd)) {
    report('B', `快捷键行引用 commands.${cmd}，但 manifest.json 里没有 ⇒ 录了也不生效`)
  }
}
if (problems === problemsBeforeB)
  console.log(`  ✅ 全部存在于 manifest（共 ${commandIds.size} 条 command）`)

// ───────────────────────── C. 分区有控件 ─────────────────────────
// 静态判断：从 `data-settings-target="X"` 起到下一个同级 `data-settings-target` 或
// `</section>` 之间是否出现交互控件。粗但足够（HTML 结构规整）。
console.log(`\n[C] 每个 target 含交互控件（${htmlTargets.size} 个）`)
const problemsBeforeC = problems
for (const id of htmlTargets) {
  const idx = HTML.indexOf(`data-settings-target="${id}"`)
  if (idx < 0) continue
  // 从该位置往后找下一处 target 或 section 结束
  const rest = HTML.slice(idx)
  const nextTarget = rest.slice(1).search(/data-settings-target="|<\/section>/)
  const window = nextTarget < 0 ? rest : rest.slice(0, nextTarget + 1)
  // 简化判据：窗口内出现任一交互标签即算「含控件」。
  const hasControl = /<(input|select|button|textarea)[\s>]/.test(window)
  if (hasControl) continue
  if (KNOWN_INFO_BLOCKS.has(id)) continue
  report('C', `「${id}」不含任何交互控件，且未登记为信息块 ⇒ 疑似空壳`)
}
if (problems === problemsBeforeC)
  console.log(`  ✅ 全部含控件（或已登记为信息块 ${KNOWN_INFO_BLOCKS.size} 个）`)

// ───────────────────────── D. disabled 有说明 ─────────────────────────
console.log('\n[D] disabled 控件都有说明')
const problemsBeforeD = problems
// 逐个 disabled 元素：取其完整标签（到 `>` 为止）里是否有 title / aria-label
const disabledTags = [...HTML.matchAll(/<(input|button|select)\b[^>]*?\bdisabled\b[^>]*?>/gi)]
for (const m of disabledTags) {
  const tag = m[0]
  const hasReason = /\btitle=|aria-label=/.test(tag)
  if (!hasReason) {
    const idMatch = /\bid="([^"]+)"/.exec(tag)
    report(
      'D',
      `disabled 控件 ${idMatch ? `#${idMatch[1]}` : tag.slice(0, 40)} 没有 title/aria-label ⇒ 用户不知为何点不了`,
    )
  }
}
if (problems === problemsBeforeD)
  console.log(`  ✅ 全部有说明（共 ${disabledTags.length} 个 disabled 控件）`)

// ───────────────────────── E. 无硬编码中文 ─────────────────────────
// 元素文本含中文但所在标签**没有** `data-i18n` ⇒ 英文/日文用户会看到中文。
console.log('\n[E] 元素文案全部走 i18n')
const problemsBeforeE = problems
const stripped = [HTML, POPUP].join('\n').replace(/<!--[\s\S]*?-->/g, '')
// 白名单：这些元素的文本由 JS 动态重填，HTML 里的中文只是占位（会立刻被覆盖）
const DYNAMIC_TEXT_CONTAINERS = new Set(['s-interface-language', 's-service'])
let hardcoded = 0
for (const m of stripped.matchAll(/<(\w+)([^>]*)>([^<>]*[\u4e00-\u9fff][^<>]*)<\/\1>/g)) {
  const [, tag, attrs, text] = m
  if (/data-i18n/.test(attrs)) continue
  // 动态容器内部的中文不计
  if ([...DYNAMIC_TEXT_CONTAINERS].some((id) => attrs.includes(`id="${id}"`))) continue
  if (!text.trim()) continue
  hardcoded += 1
  report('E', `<${tag}> "${text.trim().slice(0, 30)}" 含中文但无 data-i18n`)
}
if (problems === problemsBeforeE) console.log(`  ✅ 无硬编码中文（${hardcoded} 处）`)

// ─────────────────── E2. TS 里没有「直接赋中文」的 UI 文案 ───────────────────
// 维度 E 只扫静态 HTML。运行时创建的节点（`createEl` / `textContent = '…'`）
// 扫不到 —— 实测漏过 4 处（「管理规则」「测试服务」「关闭」×2）。
console.log('\n[E2] TS 运行时文案全部走 t()')
const problemsBeforeE2 = problems
let directAssign = 0
for (const source of SOURCE_FILES) {
  const text = read(source)
  // 去注释，避免误报注释里的示例代码
  const code = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
  const patterns = [
    /\.(?:textContent|innerText)\s*=\s*'([^'\n]*[\u4e00-\u9fff][^'\n]*)'/g,
    /\.(?:textContent|innerText)\s*=\s*`([^`\n]*[\u4e00-\u9fff][^`\n]*)`/g,
    /setAttribute\(\s*'(?:title|aria-label)'\s*,\s*'([^'\n]*[\u4e00-\u9fff][^'\n]*)'/g,
  ]
  for (const re of patterns) {
    for (const m of code.matchAll(re)) {
      directAssign += 1
      report('E2', `${source}: 直接赋中文「${m[1].slice(0, 24)}」（应走 t()）`)
    }
  }
}
if (problems === problemsBeforeE2) console.log(`  ✅ 全部走 t()（${directAssign} 处直接赋值）`)

// ───────────────────────── F. 控件有可访问名称 ─────────────────────────
// 每个可见 input/select/textarea 必须能通过以下任一方式取得名字：
//   ① aria-label / title
//   ② 关联的 `<label for="id">`
//   ③ 被 `<label>…</label>` 包裹（开关行常见）
console.log('\n[F] 控件有可访问名称（静态近似）')
const problemsBeforeF = problems
const noComments = [HTML, POPUP].join('\n').replace(/<!--[\s\S]*?-->/g, '')

/** 该位置是否位于一个未闭合的 `<label>` 之内。 */
function insideLabel(pos) {
  const before = noComments.slice(0, pos)
  const open = [...before.matchAll(/<label\b/g)].length
  const close = [...before.matchAll(/<\/label>/g)].length
  return open > close
}

let _unnamed = 0
for (const m of noComments.matchAll(/<(input|select|textarea)([^>]*)>/g)) {
  const attrs = m[2]
  if (/type="hidden"/.test(attrs)) continue
  if (/aria-label=|\btitle=/.test(attrs)) continue
  const id = /\bid="([^"]+)"/.exec(attrs)?.[1]
  if (id && new RegExp(`<label[^>]*\\bfor="${id}"`).test(noComments)) continue
  if (insideLabel(m.index)) continue
  _unnamed += 1
  report(
    'F',
    `<${m[1]}${id ? ` id="${id}"` : ''}> 无 aria-label/title、无 <label for>、也不在 <label> 内`,
  )
}
if (problems === problemsBeforeF) console.log('  ✅ 全部有可访问名称')

// ───────────────────────── G. 英文包真的翻译了 ─────────────────────────
// 之前的 `verify:i18n` 只查「键存在 / 无死键」，**不查 en 值是否仍是中文**。
// 实测 4 条 en 值 == zh 值（英文用户看到中文），全部漏过门禁。
console.log('\n[G] en 语言包的文案不是中文占位')
const problemsBeforeG = problems
const zhPack = readJson('public/_locales/zh_CN/messages.json')
const enPack = readJson('public/_locales/en/messages.json')
let untranslated = 0
for (const [key, entry] of Object.entries(zhPack)) {
  const zhText = String(entry?.message ?? '')
  const enText = String(enPack[key]?.message ?? '')
  if (!zhText || !enText) continue
  if (!/[\u4e00-\u9fff]/.test(zhText)) continue
  if (zhText === enText) {
    untranslated += 1
    report('G', `${key} 的 en 值与 zh 相同：「${zhText.slice(0, 24)}」`)
  }
}
if (problems === problemsBeforeG) console.log(`  ✅ 全部已翻译（${untranslated} 条未翻译）`)

// ───────────────────────── 汇总 ─────────────────────────
console.log('')
if (problems === 0) {
  console.log('[audit:ui-controls] ✅ 8 个维度全部通过')
  process.exit(0)
}
console.log(`[audit:ui-controls] ❌ 共 ${problems} 个问题`)
process.exit(process.argv.includes('--strict') ? 1 : 0)
