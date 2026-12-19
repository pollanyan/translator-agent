/**
 * `verify:parity` 的口径契约（F-178，2026-12-05）。
 *
 * 背景：这个脚本曾出现三种「骗人」的判定 ——
 *   ① A 段读的基线是 **v1.34.4**（已归档），B 段读 v1.35.4 ⇒ 同一报告混两个版本；
 *   ② `/\bn\.(\w+)/g` 把任意 `n.xxx` 当配置读取（实测引入 909 个伪字段）；
 *   ③ 取证目录缺失时 `catch { null }` 静默降级，报告列全成「（无原版源码）」，
 *      门禁照样全绿。
 *
 * 这些是**质量工具本身撒谎**，比被测代码的 bug 更危险：会让人对门禁失去警惕。
 * 本测试把三条口径钉死。
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const rawSource = await readFile(join(root, 'scripts', 'verify-code-parity.mjs'), 'utf8')
/**
 * 剥掉注释后再断言。
 * 注释里必然要写「旧实现是 xxx」来解释为什么改，若对原文断言会永远失败。
 */
const source = rawSource
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .split('\n')
  .filter((line) => !line.trim().startsWith('//'))
  .join('\n')

test('A 段与 B 段读同一个基线（不许混版本）', () => {
  // 只允许出现当前基线；v1.34.4 已归档，指向它必然换机即碎。
  assert.equal(
    /translator-agent-original-plugin/.test(source),
    false,
    'A 段不得再读 ~/translator-agent-original-plugin（v1.34.4 历史基线）',
  )
  assert.match(source, /recovery-v1\.36\.5-unpack/, '必须读当前基线 v1.36.5')
  assert.match(source, /content_main\.js/, '必须读当前基线的 content_main.js')
})

test('不把任意 `n.xxx` 当配置读取', () => {
  // 宽松正则会引入 includes / split / map 之类标准库方法名（实测 909 个伪字段）。
  assert.equal(/\\bn\\\.\(\[A-Za-z_/.test(source), false, 'A 段不得使用 /\\bn\\.(…)/ 宽松正则')
  assert.match(source, /filterRule\|rule\|generalRule\|config/, '必须要求配置对象前缀')
})

test('取证目录缺失时抛错，不静默降级', () => {
  // 旧写法 `catch { originalSourceText = null }` 会让报告失去证据却仍全绿。
  assert.equal(
    /originalSourceText = null/.test(source),
    false,
    '不得把 originalSourceText 静默置 null',
  )
  assert.equal(
    /catch/.test(
      source.slice(
        source.indexOf('const originalSourceText'),
        source.indexOf('const originalSourceText') + 400,
      ),
    ),
    false,
    '读取原版源码不得用 catch 吞错',
  )
})

test('「原版读取」必须带配置前缀，不能只数标识符出现', () => {
  // 旧实现只数「字段名出现过」⇒ 出厂配置里的**定义**也被当成读取。
  const fn = source.slice(
    source.indexOf('function originalReads'),
    source.indexOf('function originalReads') + 700,
  )
  assert.match(fn, /filterRule\|rule\|generalRule\|config/, 'originalReads 必须检查配置前缀')
})

test('测试辅助函数不算「未接线」', () => {
  const seg = source.slice(source.indexOf('const unwired'), source.indexOf('const unwired') + 1600)
  assert.match(seg, /TEST_HELPER_MARK/, '必须有测试辅助函数的豁免机制')
})

test('A 段候选必须有一份逐条定性文档（不许只报数字不解释）', async () => {
  const report = await readFile(
    join(root, 'docs', 'process', 'reports', 'PARITY-WIRING-REPORT.md'),
    'utf8',
  )
  const triage = await readFile(join(root, 'docs', 'process', 'PARITY-A-TRIAGE.md'), 'utf8')

  // 报告里 A 段列出的每个字段，都必须出现在定性文档中
  const aSection = report.slice(report.indexOf('## A.'), report.indexOf('## B.'))
  const fields = [...aSection.matchAll(/^\| `([A-Za-z_$][A-Za-z0-9_$]*)` \|/gm)].map((m) => m[1])
  assert.ok(fields.length > 0, 'A 段应当有候选')
  const missing = fields.filter((f) => !triage.includes(f))
  assert.deepEqual(missing, [], `以下候选未在 PARITY-A-TRIAGE.md 中定性: ${missing.join(', ')}`)
})

test('B 段「原版读取=是」的字段必须有逐条定性', async () => {
  const report = await readFile(
    join(root, 'docs', 'process', 'reports', 'PARITY-WIRING-REPORT.md'),
    'utf8',
  )
  const triage = await readFile(join(root, 'docs', 'process', 'PARITY-B-TRIAGE.md'), 'utf8')
  const bSection = report.slice(report.indexOf('## B.'), report.indexOf('## C.'))
  // 只取标为「原版读取=**是**」的行（新表头：| 字段 | 原版读取 | 判定 |）
  const fields = [
    ...bSection.matchAll(/^\| `([A-Za-z_$][A-Za-z0-9_$]*)` \| \*\*是\*\* \| [^|]+ \|$/gm),
  ].map((m) => m[1])
  assert.ok(fields.length > 0, 'B 段应当有「原版读取=是」的字段')
  const missing = fields.filter((f) => !triage.includes(f))
  assert.deepEqual(missing, [], `以下字段未在 PARITY-B-TRIAGE.md 中定性: ${missing.join(', ')}`)
})

test('B 段表格必须给出「判定」列，不能只列「原版读取」', async () => {
  const report = await readFile(
    join(root, 'docs', 'process', 'reports', 'PARITY-WIRING-REPORT.md'),
    'utf8',
  )
  const bSection = report.slice(report.indexOf('## B.'), report.indexOf('## C.'))
  // 表头必须有三列：字段 / 原版读取 / 判定
  assert.match(bSection, /\| 字段 \| 原版读取 \| 判定 \|/, 'B 段表头应有「判定」列')
  // 每一行都必须有判定值，且三类之一
  const rows = [...bSection.matchAll(/^\| `([A-Za-z_$][A-Za-z0-9_$]*)` \| [^|]+ \| ([^|]+) \|$/gm)]
  assert.ok(rows.length > 0, 'B 段应至少有一行')
  // 判定值必须**有实质内容**，不能是空串或「—」这类占位：
  // 允许「出厂死配置 / 架构差异 / 真缺口」三类，以及 PARITY-B-TRIAGE 已定性裁决
  // 后写进的**具体理由**（如「不可复刻（渠道…）」「依赖后端…」「零行为…」
  // 「已实现（D-177…）」）——v0.0.378 起不再把已裁决字段误标「真缺口（待处理）」。
  const bad = rows.filter((m) => {
    const verdict = m[2].trim()
    if (!verdict) return true
    return !/出厂死配置|架构差异|真缺口|不可复刻|依赖后端|零行为|已实现|只有 modern 版|无落点|已裁决|无对应子系统/.test(
      verdict,
    )
  })
  assert.deepEqual(
    bad.map((m) => `${m[1]} ⇒ ${m[2].trim()}`),
    [],
    '判定值必须是三类之一或已定性裁决的具体理由',
  )
})
