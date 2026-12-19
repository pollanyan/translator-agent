#!/usr/bin/env node
/**
 * 建立「我方 `ui_xxx` ↔ 原版 `settingsV2.xxx`」的 key 映射表。
 *
 * ## 为什么
 *
 * `ALIGNMENT` v0.0.268 记录过一条**从未做**的工作：
 * > 「用原版 locale 的同名 key 取译文 —— 但需先建立 key 映射表
 * >  （我方 `ui_xxx` ↔ 原版 `settingsV2.xxx`），这项工作尚未做。」
 *
 * 现在做，有两个用途：
 * 1. **交叉校验**：我方 588 条中文里，能精确匹配原版 `zh-CN` 的有多少？
 *    不匹配的要么是「本项目自创文案」（正常），要么是「与原版措辞不同」（需定性）。
 * 2. **将来若 SPEC 放开 locales**（§A.1/A.5 目前禁止搬运），可直接用本表
 *    从原版 21 语言继承译文，无需重新翻译。
 *
 * ## 口径
 *
 * **按中文文案精确匹配**（不是按 key 名猜）—— key 名是我方 `ui_` + sha1(中文)，
 * 与原版命名无关，只能靠文案反查。
 *
 * 输出：`docs/process/i18n-key-mapping.json`
 *
 * 用法：`node tools/map-i18n-keys.mjs [--check]`
 *   - 默认：生成/覆盖映射表
 *   - `--check`：只统计不写文件（门禁用）
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const checkOnly = process.argv.includes('--check')

const sourcePath = join(root, 'tools', 'i18n-source.json')
const origPath = join(root, 'recovery-v1.36.5-unpack', 'original-1365', 'locales', 'zh-CN.json')
const outPath = join(root, 'docs', 'process', 'i18n-key-mapping.json')

if (!existsSync(origPath)) {
  console.log(`⏭️  跳过：${origPath} 不存在（取证目录不入库，见 SPEC §A.5）`)
  process.exit(0)
}

const source = JSON.parse(readFileSync(sourcePath, 'utf8'))
const origZh = JSON.parse(readFileSync(origPath, 'utf8'))

/** 原版：中文文案 → 原版 key（同文案多个 key 时取第一个，与原版 `F3()` 的「先命中先用」一致）。 */
const reverse = new Map()
for (const [key, value] of Object.entries(origZh)) {
  if (typeof value !== 'string') continue
  if (!reverse.has(value)) reverse.set(value, key)
}

/** 我方：`ui_xxx` → 中文。 */
const mine = Object.entries(source).filter(([, v]) => v && typeof v === 'object' && 'zh' in v)
const mapping = {}
let matched = 0
for (const [key, value] of mine) {
  const origKey = reverse.get(value.zh)
  if (!origKey) continue
  mapping[key] = origKey
  matched += 1
}

const unmatched = mine.length - matched
const pct = mine.length ? Math.round((matched / mine.length) * 100) : 0

/**
 * 未匹配的条目里，有多少**看起来像**原版文案（中文、长度 > 4、非纯技术词）？
 *
 * 这些是「可能措辞不同」的候选，值得人工抽查；其余是「本项目自创」
 * （如「翻译服务」这类聚合行、审计脚本产出的技术文案）。
 */
const suspicious = mine
  .filter(([, v]) => !reverse.has(v.zh))
  .filter(([, v]) => /^[\u4e00-\u9fff，。：、（）]+$/.test(v.zh) && v.zh.length >= 5)

console.log(
  `我方 ${mine.length} 条 → 精确匹配原版 ${matched} 条（${pct}%）；未匹配 ${unmatched} 条` +
    `（其中 ${suspicious.length} 条是「纯中文且较长」的待抽查候选）`,
)

if (!checkOnly) {
  writeFileSync(
    outPath,
    JSON.stringify(
      {
        _说明:
          '我方 ui_xxx → 原版 settingsV2.xxx 的映射（按中文文案精确匹配）。' +
          '由 tools/map-i18n-keys.mjs 生成，勿手工编辑。' +
          '用途：交叉校验 + 将来若 SPEC 放开 locales 可一键继承 21 语言。',
        _统计: { 我方: mine.length, 匹配: matched, 未匹配: unmatched, 覆盖率: `${pct}%` },
        mapping,
      },
      null,
      2,
    ) + '\n',
  )
  console.log(`已写入 ${outPath}`)
}

process.exit(0)
