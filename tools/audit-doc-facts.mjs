#!/usr/bin/env node
/**
 * 文档事实一致性审计：**文档里声称的数字/文件必须与仓库现状一致**。
 *
 * ## 为什么需要
 *
 * 2026-12-06 连续三轮发现「文档比代码旧」：
 * - F-276：SPEC §8 DoD 表写 `2170/2170`（9 步），实际 2242（10 步）
 * - F-277：SPEC §7.4 矩阵 3 行「单元测试」列为空，实际 45 个测试文件
 * - F-278：DESIGN 同文档三处规则数不一致（798 / 801 / 808）
 *
 * 这类问题**每次都得手工发现**，而它们完全可以静态检查。
 *
 * ## 检查项
 *
 * | 维度 | 判据 |
 * |---|---|
 * | A 规则条数 | 文档里的「N 条站点规则」必须等于 `default_config.json` 的 `siteRules.length` |
 * | B 门禁步数 | 文档里的「N 步门禁」必须等于 `package.json` 的 `check` 脚本 `&&` 段数 |
 * | C 版本一致 | 文档里出现的 `v0.0.N` 若紧跟「当前」字样，必须是 package.json 版本 |
 * | D 文件引用 | 反引号里的 `src|tests|tools|scripts|public/…` 路径必须存在（允许带 `:行号`/`::函数名`） |
 *
 * ## 白名单
 *
 * 历史沿革段落（含「历史」「v1.34.4」「已删除」「旧基线」）豁免 —— 它们**故意**记旧值。
 *
 * 用法：`node tools/audit-doc-facts.mjs [--strict]`
 */

import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const strict = process.argv.includes('--strict')

const DOCS = ['docs/delivery/SPEC.md', 'docs/delivery/DESIGN.md', 'README.md', 'CONTRIBUTING.md']
const HISTORY_MARKERS = /历史|v1\.3[0-4]\.|已删除|旧基线|legacy|此前写/

const problems = []
const report = (dim, msg) => problems.push(`[${dim}] ${msg}`)

// ───────────────────────── 事实源 ─────────────────────────
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const cfgPath = join(root, 'recovery-v1.35.4-unpack', 'original-1354', 'default_config.json')
const RULE_COUNT = existsSync(cfgPath)
  ? (JSON.parse(readFileSync(cfgPath, 'utf8')).rules ?? []).length
  : null
const CHECK_STEPS = pkg.scripts.check.split('&&').length
const VERSION = pkg.version

console.log(`事实源：规则 ${RULE_COUNT} 条 · check ${CHECK_STEPS} 步 · 版本 v${VERSION}`)

// ───────────────────────── 逐文档检查 ─────────────────────────
for (const rel of DOCS) {
  const path = join(root, rel)
  if (!existsSync(path)) {
    report('D', `${rel} 不存在`)
    continue
  }
  const text = readFileSync(path, 'utf8')
  const lines = text.split('\n')

  lines.forEach((line, i) => {
    // 历史段落豁免
    if (HISTORY_MARKERS.test(line)) return

    // A 规则条数
    if (RULE_COUNT !== null) {
      // ⚠️ 只匹配「N 条（站点）规则」作为**总数**出现的句式。
      //    `784 条规则选回自己` / `142 条纯主机通配` 是**子集统计**，不是总数
      //    ⇒ 要求「条规则」后面不再紧跟动词性中文（选/能/可/已/被/都/全部）。
      for (const m of line.matchAll(/(\d{3})\s*条\s*(?:站点)?规则(?![\u4e00-\u9fff])/g)) {
        const n = Number(m[1])
        if (n !== RULE_COUNT) report('A', `${rel}:${i + 1} 声称 ${n} 条规则，实际 ${RULE_COUNT}`)
      }
    }

    // B 门禁步数
    for (const m of line.matchAll(/([一二三四五六七八九十\d]+)\s*步(?:门禁|串联)/g)) {
      const raw = m[1]
      const map = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 }
      const n = map[raw] ?? Number(raw)
      if (Number.isFinite(n) && n !== CHECK_STEPS) {
        report('B', `${rel}:${i + 1} 声称 ${raw} 步门禁，实际 ${CHECK_STEPS} 步`)
      }
    }

    // C 版本（仅「当前」语境）
    if (/当前版本|当前基线|现状|当前是/.test(line)) {
      for (const m of line.matchAll(/v?(\d+\.\d+\.\d+)/g)) {
        if (m[1] !== VERSION && /^0\.0\./.test(m[1])) {
          report('C', `${rel}:${i + 1} 声称当前版本 ${m[1]}，实际 ${VERSION}`)
        }
      }
    }

    // D 文件引用
    for (const m of line.matchAll(/`((?:src|tests|tools|scripts|public)\/[^`\s]+)`/g)) {
      const ref = m[1]
      if (ref.includes('<') && ref.includes('>')) continue // 占位符
      // 采集产物不入库（SPEC §A.5）⇒ 引用它们是正确的文档写法
      if (ref.startsWith('tests/comparison/results/')) continue
      if (/\*|\.\.\./.test(ref)) continue // 通配
      // 去掉 :行号 / ::函数名 / 末尾标点
      const clean = ref
        .split('::')[0]
        .split(':')[0]
        .replace(/[.,;)]+$/, '')
      if (!clean || clean.includes(' ')) continue
      // 无反斜杠、无空格的才算路径
      if (!existsSync(join(root, clean))) report('D', `${rel}:${i + 1} 引用不存在的文件 ${clean}`)
    }
  })
}

// ───────────────────────── 汇总 ─────────────────────────
if (problems.length === 0) {
  console.log('\n✅ 文档事实与代码一致（规则数 / 门禁步数 / 当前版本 / 文件引用）')
  process.exit(0)
}
console.log(`\n❌ 发现 ${problems.length} 处不一致：`)
for (const p of problems.slice(0, strict ? 999 : 15)) console.log('  ' + p)
if (!strict && problems.length > 15)
  console.log(`  … 其余 ${problems.length - 15} 处（用 --strict 看全部）`)
process.exit(strict ? 1 : 0)
