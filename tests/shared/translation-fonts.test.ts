/**
 * 字体清单（原版顶层 `translationFonts`）与字体名显示（2026-11-25，F-080）。
 *
 * 原版逐字证据：
 * - 出厂配置 `recovery-v1.34.4-unpack/original-default-config.json` 顶层
 *   `translationFonts`（79 项）、`selectTranslationFont`（出厂空串）。
 * - 消费点 `options-entry-auto/entry.js:37785` `WNe({config, isOpen})`：
 *   `config.translationFonts.filter((p)=>jm(p, ...))`，非空时 `unshift("none")`。
 * - 选项文案 `options-entry-auto/entry.js:37828` 附近：
 *   `let p = t(`font.${g}`); if (p.startsWith("font.")) { p = g; }`
 *   ⇒ 有本地化名就用本地化名，没有就用字体名本身。
 */

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

import {
  FONT_LABELS_ZH,
  TRANSLATION_FONTS,
  fontDisplayName,
} from '../../src/shared/translation-fonts.ts'

describe('译文字体清单（原版 translationFonts）', () => {
  it('出厂 79 项，且与原版出厂配置逐项一致', () => {
    // 基线取自仓库内 data/original-config.json（npm run sync:original 从原版同步），
    // 不依赖本机取证目录。
    const original = JSON.parse(
      readFileSync(new URL('../../data/original-config.json', import.meta.url), 'utf8'),
    ) as { translationFonts: string[] }
    assert.equal(TRANSLATION_FONTS.length, 79)
    assert.deepEqual([...TRANSLATION_FONTS], original.translationFonts)
  })

  it('首项是 Microsoft YaHei、末项是 Source Code Pro（原版顺序）', () => {
    assert.equal(TRANSLATION_FONTS[0], 'Microsoft YaHei')
    assert.equal(TRANSLATION_FONTS[TRANSLATION_FONTS.length - 1], 'Source Code Pro')
  })

  it('中文界面用中文字体名，无译名的沿用字体名本身（原版 fallback）', () => {
    assert.equal(fontDisplayName('Microsoft YaHei', 'zh-CN'), '微软雅黑')
    assert.equal(fontDisplayName('SimSun', 'zh-CN'), '宋体')
    // 原版没有该字体的本地化名 ⇒ 直接显示字体名
    assert.equal(fontDisplayName('Source Code Pro', 'zh-CN'), 'Source Code Pro')
    // 英文界面一律用字体名本身
    assert.equal(fontDisplayName('Microsoft YaHei', 'en'), 'Microsoft YaHei')
  })

  it('「无」条目（原版 font.none）中文为「无」、英文为「None」', () => {
    assert.equal(fontDisplayName('none', 'zh-CN'), '无')
    assert.equal(fontDisplayName('none', 'en'), 'None')
  })

  it('中文译名表覆盖原版 zh-CN 的 31 条里的 30 条（另一条是「无」，单独处理）', () => {
    // 原版 zh-CN 的 `font.*` 共 31 条，其中 `font.none` = 「无」由
    // `fontDisplayName('none', ...)` 单独处理 ⇒ 字体名映射表是 30 条。
    assert.equal(Object.keys(FONT_LABELS_ZH).length, 30)
  })
})
