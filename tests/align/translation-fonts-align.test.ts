/**
 * 译文字体清单（原版顶层 `translationFonts`）与原版出厂配置逐项一致。
 *
 * 属于**原版对齐测试**（`npm run test:align` / `npm run check:align`）：
 * 基线位于动态生成的 `.cache/align/original-config.json`（`npm run test:align` 前自动生成，不入库），日常 `npm test` 不运行。
 */

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

import { TRANSLATION_FONTS } from '../../src/shared/translation-fonts.ts'

describe('译文字体清单与原版基线对齐', () => {
  it('与原版出厂配置 translationFonts 逐项一致（.cache/align 动态基线）', () => {
    const baselineUrl = new URL('../../.cache/align/original-config.json', import.meta.url)
    assert.ok(existsSync(baselineUrl), `缺少对齐基线：${baselineUrl.pathname}`)
    const original = JSON.parse(readFileSync(baselineUrl, 'utf8')) as {
      translationFonts: string[]
    }
    assert.equal(TRANSLATION_FONTS.length, 79)
    assert.deepEqual([...TRANSLATION_FONTS], original.translationFonts)
  })
})
