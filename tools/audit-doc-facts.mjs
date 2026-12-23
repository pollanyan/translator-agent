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
 * | A 规则条数 | 文档里的「N 条站点规则」必须等于 v1.36.5 `default_config.json` 的 `rules.length` |
 * | B 门禁步数 | 文档里的「N 步门禁」必须等于 `package.json` 的 `check` 脚本 `&&` 段数 |
 * | C 版本一致 | 文档里出现的 `v0.0.N` 若紧跟「当前」字样，必须是 package.json 版本 |
 * | D 文件引用 | 反引号里的 `src|tests|tools|scripts|public/…` 路径必须存在（允许带 `:行号`/`::函数名`） |
 * | D2 行号未越界 | `src/….ts:123` 形式的行号必须 ≤ 文件总行数（越界 = 行号已漂移，读者跳过去会落在无关代码上） |
 * | F 文案键数 | 文档里的「N 个文案键 / N 个 UI 键」必须等于 `tools/i18n-source.json` 的键数 |
 * | G 文案总条数 | 「中 / 英两套 = N 条文案」的 N 必须是文案键数的 2 倍 |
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

const DOCS = [
  'docs/delivery/SPEC.md',
  'docs/delivery/DESIGN.md',
  'README.md',
  'CONTRIBUTING.md',
  'docs/INDEX.md',
  // ⚠️ 2026-12-06（F-280）：HANDOFF 顶部「当前状态」是 CLAUDE.md 明文要求
  //   必须反映当前版本的段落。此前它停在 0.0.240（差 64 个版本），
  //   却没有门禁能发现。纳入本审计的版本维度（C）即可自动抓。
  'docs/process/HANDOFF.md',
]
/** HANDOFF 只审前 N 行（顶部状态块）。 */
const HANDOFF_HEAD_LINES = 40

const HISTORY_MARKERS = /历史|v1\.3[0-4]\.|已删除|旧基线|legacy|此前写/

const problems = []
const report = (dim, msg) => problems.push(`[${dim}] ${msg}`)
/** D2 维度的行数缓存（同一文件只读一次）。 */
const fileLineCounts = new Map()

// ───────────────────────── 事实源 ─────────────────────────
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const rulesPath = join(root, 'data', 'site-rules.json')
const RULE_COUNT = existsSync(rulesPath)
  ? (JSON.parse(readFileSync(rulesPath, 'utf8')) ?? []).length
  : null
const CHECK_STEPS = pkg.scripts.check.split('&&').length
const VERSION = pkg.version
/**
 * 文案键数（F/G 维）。
 *
 * ⚠️ 2026-12-15 新增：`npm run verify:i18n` 早已输出「22 语言 × 660 UI 键」，
 * 但文档里的「635 个文案键」**挂了很久没人发现** —— 因为 audit 不查这一项。
 * 事实源用 `tools/i18n-source.json`（`verify:i18n` 的 source 就是这个文件）。
 */
const I18N_SOURCE = join(root, 'tools', 'i18n-source.json')
const I18N_KEY_COUNT = existsSync(I18N_SOURCE)
  ? Object.keys(JSON.parse(readFileSync(I18N_SOURCE, 'utf8'))).length
  : null

console.log(
  `事实源：规则 ${RULE_COUNT} 条 · check ${CHECK_STEPS} 步 · 版本 v${VERSION}` +
    (I18N_KEY_COUNT === null ? '' : ` · 文案键 ${I18N_KEY_COUNT}`),
)

// ───────────────────────── 逐文档检查 ─────────────────────────
for (const rel of DOCS) {
  const path = join(root, rel)
  if (!existsSync(path)) {
    report('D', `${rel} 不存在`)
    continue
  }
  const text = readFileSync(path, 'utf8')
  const allLines = text.split('\n')
  /**
   * ⚠️ HANDOFF.md 是**几千行的轮次流水**，正文里的旧版本号 / 已删文件
   * 都是**有效历史记录**（如「v0.0.43 那轮怎么修的」）。
   * ⇒ 只审**顶部状态块**（CLAUDE.md 要求「顶部现状必须反映当前版本」）。
   */
  const lines = rel.endsWith('HANDOFF.md') ? allLines.slice(0, HANDOFF_HEAD_LINES) : allLines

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
    // ⚠️ 2026-12-06（F-294）：正则必须容忍 Markdown 加粗 `**` 夹在中间 ——
    //   SPEC §8 DoD 表写的是「（**10 步**门禁）」，`步` 与 `门禁` 被 `**` 隔开，
    //   旧正则 `\s*步(?:门禁|串联)` **匹配不到** ⇒ 2242/10 步这种过时数字一直漏判
    //   （实测 `check` 已是 11 步、单测 2313，文档仍写 2242/10）。
    for (const m of line.matchAll(/([一二三四五六七八九十\d]+)\s*步\**\s*(?:门禁|串联)/g)) {
      const raw = m[1]
      const map = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 }
      const n = map[raw] ?? Number(raw)
      if (Number.isFinite(n) && n !== CHECK_STEPS) {
        report('B', `${rel}:${i + 1} 声称 ${raw} 步门禁，实际 ${CHECK_STEPS} 步`)
      }
    }

    // C 版本（仅「当前」语境）
    // ⚠️ HANDOFF 顶部写「版本 **0.0.N**」（不带「当前」字样）——
    //   它本身就在「⚑ 当前状态」标题下。两种写法都要认。
    if (/当前版本|当前基线|现状|当前是|^>\s*-\s*版本\s*\*?\*?\d/.test(line)) {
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
      // `src/….ts` 这类**示意写法**（文档举例用）不是真实引用 ⇒ 跳过
      if (/\.\.\.|…/.test(ref)) continue
      // 采集产物与夹具缓存不入库（SPEC §A.5 / .gitignore）⇒ 引用它们是正确的文档写法
      if (ref.startsWith('tests/comparison/results/') || ref.startsWith('tools/.fixture/')) continue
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

    // D2 行号引用**越界**（文件已缩短 / 行号漂移到文件末尾之外）
    /**
     * ⚠️ 2026-12-11（F-351 文档同步轮）新增。
     *
     * 为什么加这一维：D 只查「文件是否存在」，**查不出「行号还准不准」**。
     * 实测本轮手工复核时发现 `general-layout.ts` 的 12 处行号引用**全部漂移**
     * （文件重构后行号变了），文档还在指旧行 —— 读者按文档跳过去会落在
     * 完全无关的代码上，而且**门禁一直全绿**。
     *
     * 判据只查**越界**（行号 > 文件总行数）：这类一定是错的。
     * 越界 = 文件变短了而行号没跟着改 ⇒ 引用失效。
     * （行号仍在范围内但指错内容的那类**静态查不出**，仍需人工复核。）
     */
    for (const m of line.matchAll(
      /`((?:src|tests|tools|scripts)\/[a-zA-Z0-9_./-]+\.(?:ts|mjs|css|json)):(\d+)(?:-(\d+))?`/g,
    )) {
      // `src/….ts` 这类**占位写法**（文档里举例用的）不是真实引用 ⇒ 跳过
      if (/\.\.\.|…/.test(m[1])) continue
      const file = m[1]
      const ln = Number(m[2])
      const ln2 = m[3] ? Number(m[3]) : null
      const abs = join(root, file)
      if (!existsSync(abs)) continue // 文件不存在已由 D 报过
      let total = fileLineCounts.get(file)
      if (total === undefined) {
        total = readFileSync(abs, 'utf8').split('\n').length
        fileLineCounts.set(file, total)
      }
      if (ln > total) {
        report('D2', `${rel}:${i + 1} 引用 ${file}:${ln}，但该文件只有 ${total} 行（行号已漂移）`)
      }
      if (ln2 !== null && ln2 > total) {
        report(
          'D2',
          `${rel}:${i + 1} 引用 ${file}:${ln}-${ln2}，但该文件只有 ${total} 行（行号已漂移）`,
        )
      }
    }

    // F 文案键数（`**660** 个文案键` / `660 个 UI 键`）
    if (I18N_KEY_COUNT !== null) {
      for (const m of line.matchAll(/(\d{3,4})\**\s*个\s*\**\s*(?:UI\s*)?文案键/g)) {
        const n = Number(m[1])
        if (n !== I18N_KEY_COUNT) {
          report('F', `${rel}:${i + 1} 声称 ${n} 个文案键，实际 ${I18N_KEY_COUNT}`)
        }
      }
      // G 文案条数：`中英各 N 条` = 单语；`中 / 英两套 = N 条` 与 `= N 条文案` = 合计
      for (const m of line.matchAll(/中英各\s*(\d{3,4})\s*条/g)) {
        const n = Number(m[1])
        if (n !== I18N_KEY_COUNT) {
          report('G', `${rel}:${i + 1} 声称单语 ${n} 条文案，实际 ${I18N_KEY_COUNT}`)
        }
      }
      for (const m of line.matchAll(/(?:中\s*[/／]\s*英两套\s*=|=\s*)(\d{3,4})\s*条文案/g)) {
        const n = Number(m[1])
        if (n !== I18N_KEY_COUNT * 2) {
          report('G', `${rel}:${i + 1} 声称 ${n} 条文案（中英合计），实际 ${I18N_KEY_COUNT * 2}`)
        }
      }
    }
  })
}

// ─────────────────── E 跨文档「单测 N/N」一致 ───────────────────
/**
 * ⚠️ 2026-12-06（F-294）：单测数字**无法从 `package.json` 静态得知**
 * （必须跑测试）。但「同一口径的多份文档写的不是同一个数」时，至少一份过时了 ——
 * 廉价的交叉校验，不跑测试。
 *
 * 实测踩到：SPEC §8 DoD 写 `2242/2242`、HANDOFF 顶部也写 `2242/2242`，
 * 实际 2313 —— 两处**同时过时**，交叉校验抓不到（这是它的已知局限）。
 * 但只要以后只改了一处，它就会报警。
 *
 * ## 为什么只比「同一处上下文里的 N/N」
 *
 * 全文比会误报：HANDOFF 历史流水里有 2058/2058、1533/1533、411/411 等
 * 各版本的真实数字（它们**各自正确**，只是属于不同时期）。
 * ⇒ 只比「`check` 相关行」上的 N/N —— 判据是同行含 `check` 或 `单测`。
 */
{
  /** 口径键：文档里 `check` / `单测` 行上的 `N/N` 必须一致。 */
  let expected = null
  let expectedWhere = ''
  for (const rel of DOCS) {
    const abs = join(root, rel)
    if (!existsSync(abs)) continue
    const lines = readFileSync(abs, 'utf8').split('\n')
    const limit = rel === 'docs/process/HANDOFF.md' ? HANDOFF_HEAD_LINES : lines.length
    for (let i = 0; i < limit; i += 1) {
      const line = lines[i]
      // 只看「`check` 或单测」语境的行
      if (!/check|单测/.test(line)) continue
      if (HISTORY_MARKERS.test(line)) continue
      for (const m of line.matchAll(/(\d{3,5})\s*\/\s*\1\b/g)) {
        const n = m[1]
        const where = `${rel}:${i + 1}`
        if (expected === null) {
          expected = n
          expectedWhere = where
        } else if (n !== expected) {
          report('E', `${where} 单测数 ${n}/${n} ≠ ${expectedWhere} 的 ${expected}/${expected}`)
        }
      }
    }
  }
}

// ───────────────────────── 汇总 ─────────────────────────
if (problems.length === 0) {
  console.log(
    '\n✅ 文档事实与代码一致（规则数 / 门禁步数 / 当前版本 / 文件引用 / 行号未越界 / 文案键数）',
  )
  process.exit(0)
}
console.log(`\n❌ 发现 ${problems.length} 处不一致：`)
for (const p of problems.slice(0, strict ? 999 : 15)) console.log('  ' + p)
if (!strict && problems.length > 15)
  console.log(`  … 其余 ${problems.length - 15} 处（用 --strict 看全部）`)
process.exit(strict ? 1 : 0)
