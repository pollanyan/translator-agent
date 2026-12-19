#!/usr/bin/env node
/**
 * 按**稳定标识**（`data-settings-target`）比对「原版有、我方缺」的设置项。
 *
 * 为什么不用可见文案（F-210 实证）：
 *   文案会被拼接、截断、换行、i18n 改写。实测原版「翻译网页标题」是
 *   label + description 两段拼成，我方只有 label ⇒ 字面量比对必然误报。
 *
 * 为什么不用 locale key：locale 里 `settingsV2.about.cleanCache` 之类是**文案**，
 *   不是 target（实测 716 个 key vs 真实 40 个 target）。
 *
 * 数据来源：
 *   原版：`node tools/audit-options-vs-original.mjs original` 导出的 JSON
 *     （它解析真实渲染后的 DOM 的 `data-settings-target`）
 *   我方：`public/options.html` 的 `data-settings-target="…"`
 *     （动态生成的卡也有标记，所以静态文件就够）
 *
 * 用法：
 *   node tools/diff-settings-targets.mjs
 *   node tools/diff-settings-targets.mjs --strict   # 有未定性缺口时 exit 1
 */

import { readFile, writeFile } from 'node:fs/promises'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { tmpdir } from 'node:os'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const execFileP = promisify(execFile)

/**
 * §3.2 排除项：原版有、本项目明确不做。
 * 新增排除项必须同步 `docs/delivery/SPEC.md` §3.2 与 ALIGNMENT，否则「无缺口」不可信。
 */
/**
 * 命名差异：原版在「翻译服务」卡里用 `services.*` 指代这些能力，
 * 我方把它们做成**独立分区**（`mouse-hover.*` / `selection-translation.*`），
 * 能力等价、只是 target 命名不同。不是缺口。
 */
const RENAMED = new Map([
  ['services.mouse-hover', 'mouse-hover.trigger-effect'],
  ['services.selection-translation', 'selection-translation.icon-trigger-mode'],
])

const EXCLUDED = new Set([
  'services.ai-writing',
  'services.area-translation',
  'services.input',
  'services.subtitle',
  'services.webpage',
  'shortcuts.ai-writing',
  'shortcuts.command.toggleSidePanel',
  'shortcuts.command.toggleVideoSubtitlePreTranslation', // 视频字幕预翻译 §3.2（2026-12-19 补登记）
  'shortcuts.command.translateInputBox', // 输入框翻译 §3.2（2026-12-19 补登记）
  'translation-rules.image-tools-websites',
])

/** 从 audit 输出里抽全部 target。 */
function extractTargets(json) {
  const out = new Set()
  for (const section of Object.keys(json)) {
    for (const card of json[section] ?? []) {
      if (card.target) out.add(card.target)
      for (const t of card.targets ?? []) if (t) out.add(t)
      for (const row of card.rows ?? []) if (row.target) out.add(row.target)
    }
  }
  return out
}

async function main() {
  // 我方：静态标记
  const html = await readFile(join(root, 'public', 'options.html'), 'utf8')
  const ours = new Set([...html.matchAll(/data-settings-target="([^"]+)"/g)].map((m) => m[1]))

  // 原版：跑 audit 工具导出（慢，但准确）
  const origPath = join(tmpdir(), 'imt-original-targets.json')
  console.log('正在导出原版设置项（需要启动浏览器，约 1 分钟）…')
  const { stdout } = await execFileP(
    process.execPath,
    [join(root, 'tools', 'audit-options-vs-original.mjs'), 'original'],
    { cwd: root, maxBuffer: 64 * 1024 * 1024 },
  )
  await writeFile(origPath, stdout)
  const orig = extractTargets(JSON.parse(stdout))

  const missing = [...orig].filter((t) => !ours.has(t)).sort()
  const gaps = missing.filter((t) => !EXCLUDED.has(t) && !RENAMED.has(t))
  const excluded = missing.filter((t) => EXCLUDED.has(t) || RENAMED.has(t))

  console.log(`\n原版 target: ${orig.size} 个`)
  console.log(`我方 target: ${ours.size} 个`)
  console.log(`\n原版有、我方缺: ${missing.length} 个`)
  console.log(`  ├ 已排除 / 已改名等价: ${excluded.length}`)
  console.log(`  └ ❌ 未定性: ${gaps.length}`)

  for (const t of gaps) console.log('     ', t)

  if (gaps.length === 0) {
    console.log('\n✅ 无未定性的缺口（原版有而缺的项全部已登记为 §3.2 排除）。')
    return
  }
  console.log(
    '\n⚠️ 这些要么补实现，要么登记进 SPEC §3.2 与 EXCLUDED 表。\n' +
      '   不要直接判「原版无此行为」。',
  )
  if (process.argv.includes('--strict')) process.exit(1)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
