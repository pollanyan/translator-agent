/**
 * `_locales/*\/messages.json` 的 message key 必须只含 `[A-Za-z0-9_]`（F-302）。
 *
 * ## 为什么这条测试必须在单测里（而不是只靠 `audit:manifest`）
 *
 * 实测事故：3 个非法 key（`browser.openOptionsPage` / `browser.toggleTranslatePage` /
 * `show-original`，含 `.` 与 `-`）导致 **Chrome 拒绝加载整个扩展**：
 *
 *   Name of a key "browser.openoptionspage" is invalid.
 *   Only ASCII [a-z], [A-Z], [0-9] and "_" are allowed.
 *
 * 而当时 12 步门禁全绿 —— 因为**没有任何门禁检查「Chrome 能不能接受这个扩展」**：
 * - `verify:i18n`（`sync-locales --check`）只校验「源里的键是否都在目标里」，
 *   **不校验多余键**
 * - 所有 UI 测试跑在 `file://` 下，`manifest` 从未被 Chrome 解析过
 *
 * ⇒ 单测 + `audit:manifest` 双层保险。单测这条跑得最快，开发者本地就能撞上。
 */

import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it } from 'node:test'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const LOCALES = join(root, 'public', '_locales')

describe('_locales message key 合法性（Chrome 硬约束）', () => {
  it('每个语言的 messages.json 的所有 key 只含 [A-Za-z0-9_]', () => {
    const offenders: string[] = []
    for (const lang of readdirSync(LOCALES)) {
      const file = join(LOCALES, lang, 'messages.json')
      let parsed: Record<string, unknown>
      try {
        parsed = JSON.parse(readFileSync(file, 'utf8'))
      } catch {
        continue
      }
      for (const key of Object.keys(parsed)) {
        if (!/^[A-Za-z0-9_]+$/.test(key)) offenders.push(`${lang}: ${key}`)
      }
    }
    assert.deepEqual(
      offenders,
      [],
      `以下 message key 含非法字符（Chrome 会拒绝加载整个扩展）：\n  ${offenders.slice(0, 10).join('\n  ')}`,
    )
  })

  it('每条都有非空 message 字符串', () => {
    const offenders: string[] = []
    for (const lang of readdirSync(LOCALES)) {
      const parsed = JSON.parse(readFileSync(join(LOCALES, lang, 'messages.json'), 'utf8'))
      for (const [key, value] of Object.entries(parsed)) {
        const msg = (value as { message?: unknown })?.message
        if (typeof msg !== 'string' || msg.length === 0) offenders.push(`${lang}: ${key}`)
      }
    }
    assert.deepEqual(offenders, [], `以下条目缺少 message：${offenders.slice(0, 10).join(', ')}`)
  })
})
