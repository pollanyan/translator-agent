/**
 * `ORIGINAL_SEARCH_REGISTRY` 与原版 locale 的**逐条对齐**校验。
 *
 * 属于**原版对齐测试**（`npm run test:align` / `npm run check:align`）：
 * 逐条比对 `label` 与
 * `recovery-v1.36.5-unpack/original-1365/locales/zh-CN.json[labelKey].message`。
 * 取证目录缺失时直接失败（对齐路径不静默降级），恢复方式见 CONTRIBUTING.md。
 */

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

import { ORIGINAL_SEARCH_REGISTRY } from '../../src/ui/options-modern/search-registry.ts'

const LOCALE_PATH = new URL(
  '../../recovery-v1.36.5-unpack/original-1365/locales/zh-CN.json',
  import.meta.url,
)

assert.ok(
  existsSync(LOCALE_PATH),
  `缺少原版 v1.36.5 取证副本：${LOCALE_PATH.pathname}\n` +
    '请按 CONTRIBUTING.md「原版基线与同步」准备 recovery-v1.36.5-unpack/original-1365/。',
)

// ⚠️ `locales/zh-CN.json` 的值是**直接字符串**（`{"settingsV2.terms.terms": "AI 术语库"}`），
// 不是 `_locales/*/messages.json` 那种 `{ message: "…" }` 结构 —— 两者别混。
const locale: Record<string, string> = JSON.parse(readFileSync(LOCALE_PATH, 'utf8')) as Record<
  string,
  string
>

function labelOf(key: string): string | undefined {
  const value = locale[key]
  return typeof value === 'string' ? value : undefined
}

/** 有意差异（id → 理由）：本项目不支持视频字幕 ⇒ 快捷键标题去掉「字幕」（D-218）。 */
const INTENTIONAL_LABEL_DIFFS: Record<string, string> = {
  'shortcuts.page-subtitle': '本项目不支持视频字幕（SPEC §3.2），标题改为「页面翻译」',
}

describe('ORIGINAL_SEARCH_REGISTRY 与原版 locale 对齐', () => {
  it('每条 labelKey 在原版 zh-CN 里存在', () => {
    const missing = ORIGINAL_SEARCH_REGISTRY.filter((e) => labelOf(e.labelKey) === undefined).map(
      (e) => `${e.id} → ${e.labelKey}`,
    )
    assert.equal(
      missing.length,
      0,
      `以下 labelKey 在原版 locale 里查不到：\n  ${missing.slice(0, 10).join('\n  ')}`,
    )
  })

  it('每条 label 与原版 locale 的解析结果一致', () => {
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
})
