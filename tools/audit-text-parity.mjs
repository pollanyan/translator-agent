#!/usr/bin/env node
/**
 * **UI 文案与原版逐字比对**（新增门禁维度，F-301）。
 *
 * ## 为什么要这个
 *
 * 「文案与原版一致」此前只靠 `docs/process/i18n-key-mapping.json`（按中文精确匹配
 * 反查生成）+ 人工核对。一旦有人改了某条中文文案，映射表会**静默失配**
 * （该键变成「未映射」），而**没有任何门禁会报错** —— 因为失配本身就是
 * 映射表的正常状态（69% 覆盖率）。
 *
 * ⇒ 本工具用**已建立的映射**做双向校验：
 *   凡是「有原版对应关系」的键，我方中文必须与原版 **完全一致**。
 *
 * ## 口径
 *
 * - 只查**已映射**的键（未映射的可能是自创文案，正常）
 * - 只查 `zh_CN` 语言包（原版 zh-CN 是唯一可直接逐字比的语言）
 * - 扫描范围：`public/**\/*.html` 的 `data-i18n*` + `src/**\/*.ts` 的 `t('ui_…')`
 *
 * 用法：`node tools/audit-text-parity.mjs [--strict]`
 * 退出码：0 = 全部一致；1 = 有不一致（`--strict`）或只是报告
 */

import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const strict = process.argv.includes('--strict')
const useLive = process.argv.includes('--source=live')

/**
 * 原版中文文案真值（对齐检查专用，不在日常 `npm run check` 中运行）。
 *
 * 默认读本机动态生成的 `.cache/align/original-zh-cn.json`（只含已建立映射的原版 key；
 * 由 `npm run sync:align` 生成，不入库）；
 * `--source=live` 改读本机取证副本的完整 `locales/zh-CN.json`（对齐期使用）。
 */
const ORIGINAL_ZH = useLive
  ? join(root, 'recovery-v1.36.5-unpack', 'original-1365', 'locales', 'zh-CN.json')
  : join(root, '.cache', 'align', 'original-zh-cn.json')
const MAPPING = join(root, 'docs', 'process', 'i18n-key-mapping.json')

function tryRead(path) {
  try {
    return readFileSync(path, 'utf8')
  } catch {
    return null
  }
}

const originalRaw = tryRead(ORIGINAL_ZH)
const mappingRaw = tryRead(MAPPING)
if (!originalRaw || !mappingRaw) {
  console.error(
    `[audit:text-parity] ❌ 缺少原版中文文案或映射表：${!originalRaw ? ORIGINAL_ZH : MAPPING}`,
  )
  if (!originalRaw && !useLive) {
    console.error(
      '[audit:text-parity] 对齐快照不入库：请先运行 npm run sync:align 生成 .cache/align/',
    )
  }
  process.exit(1)
}

const original = JSON.parse(originalRaw)
const mapping = JSON.parse(mappingRaw).mapping ?? {}
const ours = JSON.parse(
  readFileSync(join(root, 'public', '_locales', 'zh_CN', 'messages.json'), 'utf8'),
)

/** 递归收集源码文本。 */
function collect(dir, re, out = '') {
  let names
  try {
    names = readdirSync(dir)
  } catch {
    return out
  }
  for (const name of names) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) out = collect(p, re, out)
    else if (re.test(name)) out += readFileSync(p, 'utf8')
  }
  return out
}

const uiText = collect(join(root, 'src'), /\.(ts)$/) + collect(join(root, 'public'), /\.html$/)

/** 收集被引用的 ui_ 键。 */
const referenced = new Set()
for (const m of uiText.matchAll(/(ui_[0-9a-f]{8})/g)) referenced.add(m[1])

/**
 * 有意差异（key → 理由）：
 * 原版这些文案描述的是**云端账户同步**；本项目按 SPEC §3.2 不提供登录/会员/远端同步，
 * 文案保留本插件的本地语义 ⇒ 不要求与原版逐字一致，但保留映射关系便于对照。
 */
const INTENTIONAL_DIFFS = {
  ui_dc9e7309: '重置确认：本项目不支持登录/账户同步，去掉「覆盖账户配置」提示',
  ui_35d8ddfd: '重置设置页描述：本项目不支持账户同步策略，改为清理本地缓存',
  ui_4ca29063: '重置警告：本项目不支持账户云端配置，去掉覆盖云端配置表述',
  ui_24722b0e: '快捷键「页面与字幕」标题：本项目不支持视频字幕（SPEC §3.2），改为「页面翻译」',
}

const problems = []
let compared = 0
let intentional = 0
for (const key of referenced) {
  const origKey = mapping[key]
  if (!origKey) continue // 自创文案，不比对
  const a = ours[key]?.message
  const b = original[origKey]
  if (typeof a !== 'string' || typeof b !== 'string') continue
  if (INTENTIONAL_DIFFS[key]) {
    intentional += 1
    continue
  }
  compared += 1
  if (a !== b) problems.push({ key, origKey, ours: a, original: b })
}

console.log(
  `[audit:text-parity] 引用 ${referenced.size} 个键 · 有原版映射 ${compared} 条 · 有意差异 ${intentional} 条 · 不一致 ${problems.length} 条`,
)
for (const p of problems.slice(0, 20)) {
  console.log(`  ❌ ${p.origKey}`)
  console.log(`      我方：「${p.ours}」`)
  console.log(`      原版：「${p.original}」`)
}

if (problems.length === 0) {
  console.log('[audit:text-parity] ✅ UI 文案与原版逐字一致')
  process.exit(0)
}
console.log(`[audit:text-parity] ${strict ? '❌ 存在不一致' : 'ℹ️ 仅报告（加 --strict 才失败）'}`)
process.exit(strict ? 1 : 0)
