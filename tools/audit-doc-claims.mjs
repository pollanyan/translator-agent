/**
 * 一次性审计「文档说的」与「代码做的」是否一致。
 *
 * 起因（2026-12-07）：我先后把 e2e 跑不起来归因于 `BROWSER_PATH` 写错、
 * 又改口说正确的是 `CHROME_PATH` —— **两次都是猜的**，浪费了大量轮次。
 * 本脚本把这类"环境变量 / 命令 / 路径"的说法**机械对账**，避免再靠猜。
 *
 * 检查项：
 * A. 文档里出现的 `process.env.X` 变量名，是否真的被代码读取。
 * B. 代码读取的环境变量，是否在文档里出现过（防止"文档没写但代码要求"）。
 * C. 文档里的 npm 脚本命令，是否存在。
 * D. 文档里的相对路径（docs/ src/ tests/ tools/ scripts/），是否存在。
 *
 * 纯只读；不修改任何文件。
 */

import { existsSync, readFileSync } from 'node:fs'
import { readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (p) => readFileSync(join(root, p), 'utf8')

const DOC_FILES = [
  'CLAUDE.md',
  'README.md',
  'CONTRIBUTING.md',
  'docs/delivery/SPEC.md',
  'docs/delivery/DESIGN.md',
  'docs/process/HANDOFF.md',
  'docs/INDEX.md',
  'docs/process/BASELINE-HISTORY.md',
]
const CODE_DIRS = ['src', 'tests', 'tools', 'scripts']

/** 递归列出代码文件（只看 .ts/.mjs/.js）。 */
function walk(dir, out = []) {
  const abs = join(root, dir)
  if (!existsSync(abs)) return out
  // `find` 的 `-name` 只吃一个模式 ⇒ 用 `readdirSync` 递归，避免漏掉 .ts
  const stack = [abs]
  while (stack.length) {
    const cur = stack.pop()
    for (const entry of readdirSync(cur, { withFileTypes: true })) {
      const full = join(cur, entry.name)
      if (entry.isDirectory()) {
        stack.push(full)
      } else if (/\.(ts|mjs|js)$/.test(entry.name)) {
        out.push(full.slice(root.length + 1))
      }
    }
  }
  return out
}

const codeFiles = CODE_DIRS.flatMap((d) => walk(d))
const codeText = codeFiles.map((f) => read(f)).join('\n')

// ── A/B：环境变量对账 ────────────────────────────────────────────────────────
const codeEnv = new Set([...codeText.matchAll(/process\.env\.([A-Z][A-Z0-9_]*)/g)].map((m) => m[1]))
/**
 * 文档正文（**剔除 ``` 围栏代码块**）。
 *
 * 代码块里的是「示例代码」——里面的 `const SEL_INNER = ...`、`ALL_LANGUAGES_CODE = '<all>'`
 * 是产品常量或演示片段，不是「怎么运行这个项目」的说明。
 * 早期版本把代码块也算进去 ⇒ 报出一堆假的环境变量。
 */
const docText = DOC_FILES.filter((f) => existsSync(join(root, f)))
  .map((f) => read(f))
  .join('\n')
const docProse = docText.replace(/^```[\s\S]*?^```/gm, '')
/**
 * 只认**真正像命令行用法**的环境变量：文档里必须出现 `VAR=` 或 `` `VAR` `` 或
 * `process.env.VAR` 这三种形态之一，且**同一行**里没有其它大写常量语义。
 *
 * ⚠️ 早期版本用「任意全大写词」⇒ 把 `BING_LANG_MAP`（代码常量）、
 * `ERR_BLOCKED_BY_CLIENT`（Chrome 错误码）、`DIV`（HTML 标签）全算成环境变量，
 * 报出 30+ 条假错误。判定必须看**上下文形态**，不能只看大小写。
 */
/** 这些「变量」其实是**产品常量**：定义行里同时给了 `src/...ts` 源码路径。 */
const declaredInSource = new Set()
for (const m of docProse.matchAll(/^.*`src\/[^`]+\.ts`.*$/gm)) {
  for (const v of m[0].matchAll(/\b([A-Z][A-Z0-9_]{3,})\s*=/g)) declaredInSource.add(v[1])
}
/**
 * GitHub Actions 工作流里的 `vars.X` / `secrets.X` / `inputs.X` 也是「代码读取的环境变量」：
 * 它们由 `.github/workflows/*.yml` 传入 `env:`，文档里的 `X=true` 是对 Variables 的说明，
 * 不是「文档提到但代码从不读取」。2026-12-25（CONTRIBUTING 并入发布规范时）新增此扫描。
 */
const workflowDir = join(root, '.github', 'workflows')
if (existsSync(workflowDir)) {
  for (const f of readdirSync(workflowDir).filter((n) => /\.ya?ml$/.test(n))) {
    const wf = read(`.github/workflows/${f}`)
    for (const v of wf.matchAll(/\b(?:vars|secrets|inputs)\.([A-Z][A-Z0-9_]*)/g))
      declaredInSource.add(v[1])
  }
}

/**
 * 显式豁免：这些路径**确实不存在**，且文档里出现它们是正常的历史记录。
 *
 * 每一条都必须能说出「它是什么、为什么允许」。**不要往里塞新条目来消音** ——
 * 新增条目等于放宽检查，必须同时说明依据。
 */
const KNOWN_RETIRED = new Map([
  [
    'docs/DELTA-1.33.3-to-1.34.3.md',
    '2026-11 文档重组时并入 BASELINE-HISTORY.md，原文归档到 ~/translator-agent-docs-archive/',
  ],
  [
    'docs/DELTA-1.34.3-to-1.34.4.md',
    '同上；两版 DELTA 原文均已归档，只在 BASELINE-HISTORY.md 保留摘要',
  ],
  [
    'src/ui/options/language-pattern-editor.ts',
    '5 个列表编辑器在改造期整体退役（ALIGNMENT-ORIGINAL.md:7957），功能并入 options/index.ts',
  ],
  ['src/ui/options/url-list-editor.ts', '同上，行内输入框 + chip 列表已内联回 options/index.ts'],
  ['DEFAULT_BATCH_LIMITS', '产品常量（不是环境变量）：CODE-PARITY.md 用它对照分批限额'],
  [
    'docs/process/RELEASE.md',
    '2026-12-25 并入 CONTRIBUTING.md「远程仓库、CI、Hooks 与商店发布」并删除',
  ],
])

const docEnv = new Set(
  [...docProse.matchAll(/(?:^|[\s`'"("])([A-Z][A-Z0-9_]{3,})\s*=\s*(?=[^=\s]|$)/gm)]
    .map((m) => m[1])
    .filter((n) => !declaredInSource.has(n) && !KNOWN_RETIRED.has(n))
    .filter((n) => n.includes('_') || n.length >= 8)
    .filter(
      (n) =>
        !/^(README|CLAUDE|SPEC|DESIGN|HANDOFF|INDEX|CHANGELOG|ALIGNMENT|LICENSE|UNLICENSED|PATH|DISABLED|FAST|PAGES|DIV|FONT|KBD|PHP|ABCD|LANGUAGES)$/.test(
          n,
        ),
    ),
)

const docOnly = [...docEnv].filter((v) => !codeEnv.has(v)).sort()
const codeOnly = [...codeEnv].filter((v) => !docProse.includes(v)).sort()

// ── C：npm 脚本对账 ─────────────────────────────────────────────────────────
const pkg = JSON.parse(read('package.json'))
const scripts = new Set(Object.keys(pkg.scripts ?? {}))
const docScripts = new Set([...docText.matchAll(/npm run ([a-z][a-z0-9:_-]*)/g)].map((m) => m[1]))
const missingScripts = [...docScripts].filter((s) => !scripts.has(s)).sort()

// ── D：文档里的仓库相对路径 ──────────────────────────────────────────────────
const docPaths = new Set(
  [
    ...docText.matchAll(
      /\b(?:docs|src|tests|tools|scripts|public|data|recovery-v1\.35\.4-unpack)\/[A-Za-z0-9_./-]+\.[a-z]{2,5}\b/g,
    ),
  ].map((m) => m[0]),
)
/** 旧路径 → 新位置（仓库 2026-11 做过 docs 分类重组）。 */
const MOVED_TO = {
  'docs/ALIGNMENT-ORIGINAL.md': 'docs/process/ALIGNMENT-ORIGINAL.md',
  'docs/CODE-PARITY.md': 'docs/process/archive/CODE-PARITY.md',
  'docs/COMPARISON.md': 'docs/process/archive/COMPARISON.md',
  'docs/process/CODE-PARITY.md': 'docs/process/archive/CODE-PARITY.md',
  'docs/process/COMPARISON.md': 'docs/process/archive/COMPARISON.md',
  'docs/process/i18n-key-mapping.json': 'data/i18n-key-mapping.json',
  'docs/process/PARITY-A-TRIAGE.md': 'data/parity/PARITY-A-TRIAGE.md',
  'docs/process/PARITY-B-TRIAGE.md': 'data/parity/PARITY-B-TRIAGE.md',
  'docs/DESIGN.md': 'docs/delivery/DESIGN.md',
  'docs/HANDOFF.md': 'docs/process/HANDOFF.md',
  'docs/SPEC.md': 'docs/delivery/SPEC.md',
  'docs/ORIGINAL-SOURCE-MAP.md': 'docs/process/reports/ORIGINAL-SOURCE-MAP.md',
  'docs/PARITY-WIRING-REPORT.md': 'docs/process/reports/PARITY-WIRING-REPORT.md',
  'docs/PERFORMANCE-REPORT.md': 'docs/process/reports/PERFORMANCE-REPORT.md',
  ...Object.fromEntries(
    [
      'docs/process/ASIDE-THRESHOLD-REPLICA-PLAN.md',
      'docs/process/CSS-GLOBAL-ATTR-REPLICA-PLAN.md',
      'docs/process/DYNAMIC-QUEUE-REPLICA-PLAN.md',
      'docs/process/F-043-CONFIG-GAP-MASTER-PLAN.md',
      'docs/process/LEGACY-ALIGNMENT-PLAN.md',
      'docs/process/LINE-SPLIT-REPLICA-PLAN.md',
      'docs/process/MORE-DRAWER-REPLICA-PLAN.md',
      'docs/process/OPTIONS-UI-REFINE-PLAN.md',
      'docs/process/PLACEMENT-GC-REPLICA-PLAN.md',
      'docs/process/POPUP-UI-REFINE-PLAN.md',
      'docs/process/RENDER-COMMIT-PLAN.md',
      'docs/process/SECOND-PRIORITY-REPLICA-PLAN.md',
      'docs/process/TOAST-PLAN.md',
      'docs/process/TWELVE-PAGE-DIFF.md',
      'docs/process/UI-COVERAGE-GAP.md',
      'docs/delivery/UI-REPLICA-PLAN.md',
    ].map((p) => [p, p.replace(/^docs\/(?:process|delivery)\//, 'docs/process/archive/')]),
  ),
}
/**
 * 有些路径**已经被有意删除**，文档里出现它们是历史记录的正常写法 ——
 * 同一行里有「已删除 / 删除 / 改名 / 原名 / 退役 / 已移除」字样即视为合法。
 */
const RETIRED_MARKERS = /已删除|删除|改名|原名|退役|已移除|不再存在|已合并|已归档|重建/
/**
 * 判定「这条路径已被有意退役」：
 * ① 某一行同时含该路径 + 退役字样；或
 * ② 该路径出现的**任一文档**里，另有一行明确说它被删除/退役
 *    （历史流水会先写「新增 X」，后写「整体删除 X」——两行都在同一文件里）。
 */
const allDocBodies = () => DOC_FILES.filter((f) => existsSync(join(root, f))).map((f) => read(f))
const isRetiredMention = (p) => {
  for (const body of allDocBodies()) {
    if (!body.includes(p)) continue
    const lines = body.split('\n')
    if (lines.some((line) => line.includes(p) && RETIRED_MARKERS.test(line))) return true
    // 同文件里「删除/归档 + 该文件名」共现即算退役
    const base = p.slice(p.lastIndexOf('/') + 1)
    if (lines.some((line) => RETIRED_MARKERS.test(line) && line.includes(base))) return true
    // 也接受「另一份文档里说过它被退役」（跨文件的历史记录很常见）
    if (
      allDocBodies().some((other) =>
        other.split('\n').some((line) => RETIRED_MARKERS.test(line) && line.includes(base)),
      )
    )
      return true
  }
  return false
}

const notFound = [...docPaths]
  .filter((p) => !existsSync(join(root, p)))
  .filter(
    (p) =>
      !p.startsWith('recovery-v') &&
      !p.includes('results/') &&
      !p.includes('snapshots/') &&
      // 报告是**生成物**：`npm run test:comparison -- --report` 跑完会重建。
      // 文档里提到「已归档 / 运行后重建」即视为正常。
      !/COMPARISON-REPORT\.md$/.test(p) &&
      // 旧路径且新位置存在 ⇒ 只是「文档没更新」，归到 moved 类
      !(MOVED_TO[p] && existsSync(join(root, MOVED_TO[p]))) &&
      !isRetiredMention(p) &&
      !KNOWN_RETIRED.has(p),
  )
  .sort()
/**
 * 有些文档**有意**保留旧路径 —— `docs/INDEX.md` 的「旧路径 → 新位置」映射表、
 * 以及各处的历史流水（CLAUDE.md 也说「历史路径写法不回改」）。
 * 判据：同一行里同时出现旧路径和新路径（`→` 或表格两列）⇒ 是映射表，不算错误。
 */
const isMappingLine = (oldPath) => {
  const target = MOVED_TO[oldPath]
  if (!target) return false
  // 只看「真正引用了它」的文件里的对应行（`docText` 是全量拼接，混在一起会误判）
  // 目标目录也算（`docs/INDEX.md` 的映射表把多个文件合并成一行，
  // 终点写的是**目录** `docs/delivery/` 而不是完整新路径）
  const targetDir = target.slice(0, target.lastIndexOf('/') + 1)
  return DOC_FILES.filter((f) => existsSync(join(root, f))).some((f) => {
    const body = read(f)
    return body
      .split('\n')
      .some((line) => line.includes(oldPath) && (line.includes(target) || line.includes(targetDir)))
  })
}
const movedPaths = [...docPaths]
  .filter((p) => !existsSync(join(root, p)))
  .filter((p) => MOVED_TO[p] && existsSync(join(root, MOVED_TO[p])))
  .filter((p) => !isMappingLine(p))
  .sort()

// ── 输出 ────────────────────────────────────────────────────────────────────
const line = (title) => `\n${'─'.repeat(4)} ${title} ${'─'.repeat(Math.max(0, 60 - title.length))}`
console.log(line('A. 文档提到、但代码从不读取的环境变量'))
console.log(docOnly.length ? docOnly.map((v) => `  ❌ ${v}`).join('\n') : '  ✅ 无')

console.log(line('B. 代码读取、但文档没提的环境变量'))
console.log(codeOnly.length ? codeOnly.map((v) => `  ⚠️  ${v}`).join('\n') : '  ✅ 无')

console.log(line('C. 文档提到、但 package.json 里不存在的脚本'))
console.log(
  missingScripts.length ? missingScripts.map((s) => `  ❌ npm run ${s}`).join('\n') : '  ✅ 无',
)

console.log(line('D. 文档提到、但仓库里不存在的路径'))
console.log(
  notFound.length
    ? notFound
        .slice(0, 40)
        .map((p) => `  ❌ ${p}`)
        .join('\n')
    : '  ✅ 无',
)
console.log(line('D2. 文档用旧路径，但文件已搬家（应更新文档）'))
const movedByTarget = new Map()
for (const p of movedPaths) {
  const t = MOVED_TO[p]
  movedByTarget.set(t, [...(movedByTarget.get(t) ?? []), p])
}
console.log(
  movedPaths.length
    ? [...movedByTarget].map(([t, olds]) => `  ⚠️  ${olds.join(' / ')} → ${t}`).join('\n')
    : '  ✅ 无',
)

const problems = docOnly.length + missingScripts.length + notFound.length + movedPaths.length
console.log(`\n合计待修（A+C+D+D2）：${problems} 处`)
process.exitCode = problems === 0 ? 0 : 1
