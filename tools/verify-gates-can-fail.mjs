#!/usr/bin/env node
/**
 * **门禁自证**：逐个注入已知错误，确认每个审计工具真的会失败。
 *
 * ## 为什么需要这个脚本
 *
 * 本会话反复踩到「工具报 ✅，但问题是真存在的」：
 * - `audit:doc-facts` 维度 B 因 Markdown 加粗 `**` 匹配不到 ⇒ 10 步 vs 11 步漏判（F-294）
 * - `dead-css-audit` 因模板字符串拼接 ⇒ 7 个在用类报成「零引用」（F-293）
 * - `verify:snapshot` 依赖不入库数据 ⇒ 缺失时静默 skip（F-271）
 *
 * ⇒ **「工具通过」不是证据，「工具能失败」才是。**
 *
 * 本脚本对每个门禁注入一个**确定会失败**的输入，断言它退出码非 0，
 * 然后恢复原文件。没有副作用的临时文件都放 `/tmp`。
 *
 * ## 用法
 *
 *   node tools/verify-gates-can-fail.mjs           # 跑全部
 *   node tools/verify-gates-can-fail.mjs --only=A  # 只跑某组
 *
 * 退出码：全部「注错后确实失败」= 0；有任何一条「注错后仍通过」= 1。
 *
 * ⚠️ 不放进 `check`：它要改真实源码，与其它门禁不能并发。
 *    手动在改完审计工具后跑一次即可。
 */

import { execFileSync } from 'node:child_process'
import { copyFileSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const root = process.cwd()
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7) ?? null

const results = []

/** 跑一个命令，返回是否**成功**（exit 0）。 */
function runOk(script, extra = []) {
  try {
    execFileSync('npm', ['run', script, '--', ...extra], {
      cwd: root,
      stdio: 'pipe',
      env: { ...process.env, MT_E2E: '', NO_SANDBOX: '1' },
    })
    return true
  } catch {
    return false
  }
}

/** 临时改一个文件 → 跑脚本 → 恢复。 */
function withInjected(file, mutate, script, label, extra = []) {
  const abs = join(root, file)
  const backup = join(tmpdir(), `gate-proof-${Date.now()}-${Math.random()}.bak`)
  copyFileSync(abs, backup)
  try {
    const original = readFileSync(abs, 'utf8')
    writeFileSync(abs, mutate(original))
    const passed = runOk(script, extra)
    results.push({ label, injectedFails: !passed })
  } finally {
    copyFileSync(backup, abs)
    try {
      unlinkSync(backup)
    } catch {
      // 清理失败无所谓
    }
  }
}

const cases = [
  {
    id: 'A',
    label: 'audit:doc-facts E —— 改 README 单测数',
    run: () =>
      withInjected(
        'README.md',
        (s) => {
          // 不写死单测数：从 README 的 `**N / N**` 现取，避免测试数增长后
          // 注入失效变假绿（2026-12-19：旧写死 2313 已失效过一次）。
          const re = /\*\*(\d+) \/ \1\*\*/
          if (!re.test(s)) throw new Error('注入失败：README 里找不到 **N / N** 单测数样式的声明')
          return s.replace(re, (_, n) => `**${Number(n) - 1} / ${Number(n) - 1}**`)
        },
        'audit:doc-facts',
        'doc-facts E',
        ['--strict'],
      ),
  },
  {
    id: 'B',
    label: 'verify:config —— 改一个出厂值',
    run: () =>
      withInjected(
        'src/shared/schema/user-settings.ts',
        (s) =>
          s.replace(
            'longHtmlTextLength: z.number().int().min(0).default(500_000),',
            'longHtmlTextLength: z.number().int().min(0).default(123_456),',
          ),
        'verify:config',
        'verify:config',
      ),
  },
  {
    id: 'C',
    label: 'verify:i18n —— 加一个未引用的死键',
    run: () =>
      withInjected(
        'tools/i18n-source.json',
        (s) => {
          const d = JSON.parse(s)
          d.ui_deadbeef = { zh: '死键', en: 'Dead' }
          return JSON.stringify(d, null, 2)
        },
        'verify:i18n',
        'verify:i18n',
      ),
  },
  {
    id: 'D',
    label: 'audit:ui-controls B —— 删掉 manifest 的 command',
    run: () =>
      withInjected(
        'public/manifest.json',
        (s) => {
          const d = JSON.parse(s)
          const keys = Object.keys(d.commands ?? {})
          if (keys.length > 1) d.commands = { [keys[0]]: d.commands[keys[0]] }
          return JSON.stringify(d, null, 2)
        },
        'audit:ui-controls',
        'ui-controls B',
        ['--strict'],
      ),
  },
]

console.log('[verify-gates-can-fail] 逐个注入已知错误，断言对应门禁确实失败\n')
for (const c of cases) {
  if (only && only !== c.id) continue
  console.log(`  ${c.id}. ${c.label}`)
  c.run()
}

console.log('')
let bad = 0
for (const r of results) {
  if (r.injectedFails) {
    console.log(`  ✅ ${r.label}：注错后确实失败`)
  } else {
    console.log(`  ❌ ${r.label}：注错后仍通过 —— 该门禁抓不到这类问题`)
    bad += 1
  }
}

if (results.length === 0) {
  console.log('  （没有跑任何用例）')
  process.exit(0)
}

console.log(bad === 0 ? '\n✅ 全部门禁都能失败（可信）' : `\n❌ ${bad} 个门禁抓不到注入的错误`)
process.exit(bad === 0 ? 0 : 1)
