/**
 * `ORIGINAL_SEARCH_REGISTRY` 与原版 locale 的**逐条对齐**校验。
 *
 * `src/ui/options-modern/search-registry.ts`（927 行）是设置页搜索索引的静态表，
 * 每条 `{ id, route, labelKey, label }`。其中 `label` 声称是
 * 「原版 `locales/zh-CN.json` 对 `labelKey` 的解析结果」——
 * 这个声称此前**从未被机器校验过**。
 *
 * 本测试逐条比对 `label` 与
 * `recovery-v1.36.5-unpack/original-1365/locales/zh-CN.json[labelKey].message`。
 *
 * ⚠️ 取证目录缺失时**整组 skip**（与 `language-detect` 的 CLD golden 同处置），
 * 不把「没取证数据」当失败。
 */

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

import { ORIGINAL_SEARCH_REGISTRY } from '../../src/ui/options-modern/search-registry.ts'

const LOCALE_PATH = new URL(
  '../../recovery-v1.36.5-unpack/original-1365/locales/zh-CN.json',
  import.meta.url,
)
const hasLocale = existsSync(LOCALE_PATH)

// ⚠️ `locales/zh-CN.json` 的值是**直接字符串**（`{"settingsV2.terms.terms": "AI 术语库"}`），
// 不是 `_locales/*/messages.json` 那种 `{ message: "…" }` 结构 —— 两者别混。
const locale: Record<string, string> = hasLocale
  ? (JSON.parse(readFileSync(LOCALE_PATH, 'utf8')) as Record<string, string>)
  : {}

function labelOf(key: string): string | undefined {
  const value = locale[key]
  return typeof value === 'string' ? value : undefined
}

/** 有意差异（id → 理由）：本项目不支持视频字幕 ⇒ 快捷键标题去掉「字幕」（D-218）。 */
const INTENTIONAL_LABEL_DIFFS: Record<string, string> = {
  'shortcuts.page-subtitle': '本项目不支持视频字幕（SPEC §3.2），标题改为「页面翻译」',
}

describe('ORIGINAL_SEARCH_REGISTRY 与原版 locale 对齐', () => {
  it(
    '每条 labelKey 在原版 zh-CN 里存在',
    { skip: !hasLocale ? '取证目录缺失（locales/zh-CN.json）' : false },
    () => {
      const missing = ORIGINAL_SEARCH_REGISTRY.filter((e) => labelOf(e.labelKey) === undefined).map(
        (e) => `${e.id} → ${e.labelKey}`,
      )
      assert.equal(
        missing.length,
        0,
        `以下 labelKey 在原版 locale 里查不到：\n  ${missing.slice(0, 10).join('\n  ')}`,
      )
    },
  )

  it('每条 label 与原版 locale 的解析结果一致', { skip: !hasLocale }, () => {
    const mismatch = []
    for (const entry of ORIGINAL_SEARCH_REGISTRY) {
      if (INTENTIONAL_LABEL_DIFFS[entry.id]) continue
      const expected = labelOf(entry.labelKey)
      if (expected === undefined) continue
      if (entry.label !== expected) {
        mismatch.push(`${entry.id}: 我方「${entry.label}」vs 原版「${expected}」`)
      }
    }
    assert.equal(
      mismatch.length,
      0,
      `${mismatch.length} 条 label 与原版 locale 不一致：\n  ${mismatch.slice(0, 10).join('\n  ')}`,
    )
  })

  it('id 唯一（重复会让搜索定位到错误元素）', () => {
    const ids = ORIGINAL_SEARCH_REGISTRY.map((e) => e.id)
    const dupes = ids.filter((id, i) => ids.indexOf(id) !== i)
    assert.deepEqual([...new Set(dupes)], [], `重复 id：${[...new Set(dupes)].join(', ')}`)
  })

  it('route 非空且不含 `#`（原版导航哈希去掉 `#`）', () => {
    const bad = ORIGINAL_SEARCH_REGISTRY.filter((e) => !e.route || e.route.includes('#'))
    assert.deepEqual(
      bad.map((e) => e.id),
      [],
      'route 必须非空且不含 #',
    )
  })
})
