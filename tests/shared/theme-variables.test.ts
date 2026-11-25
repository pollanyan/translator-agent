/**
 * 译文主题「可自定义变量」描述符表（2026-11-25，F-079）。
 *
 * 原版逐字证据：
 * - `VNe(e)`（`options/entry.js:37714`）：公共 5 个变量，顺序为
 *   textColor(color) / zoom(number,100) / spacingScale(number,1,min .5,max 10,step .1)
 *   / weight(number,400) / italics(boolean,false)。
 * - `m1`（`options/de.js:327`）：17 个主题各自的额外变量。
 * - 取值顺序（`options/entry.js:36680`）：
 *   `pattern[name] || oX('theme-<主题>-<name>') || descriptor.default || undefined`。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  THEME_COMMON_VARIABLES,
  THEME_EXTRA_VARIABLES,
  THEME_OPTION_NAMES,
  normalizeSpacingScale,
  themeVariables,
} from '../../src/shared/theme-variables.ts'
import { themeCssDefaultFromText } from '../../src/shared/theme-css.ts'

describe('主题变量描述符表（原版 VNe + m1）', () => {
  it('公共 5 个变量逐项对齐原版', () => {
    assert.deepEqual(
      THEME_COMMON_VARIABLES.map((v) => [v.name, v.type, v.default]),
      [
        ['textColor', 'color', undefined],
        ['zoom', 'number', 100],
        ['spacingScale', 'number', 1],
        ['weight', 'number', 400],
        ['italics', 'boolean', false],
      ],
    )
    const spacing = THEME_COMMON_VARIABLES.find((v) => v.name === 'spacingScale')
    assert.equal(spacing?.min, 0.5)
    assert.equal(spacing?.max, 10)
    assert.equal(spacing?.step, 0.1)
  })

  it('17 个主题的额外变量逐项对齐原版 m1', () => {
    assert.equal(Object.keys(THEME_EXTRA_VARIABLES).length, 17)
    assert.deepEqual(THEME_OPTION_NAMES.underline, ['borderColor'])
    assert.deepEqual(THEME_OPTION_NAMES.dashedBorder, ['borderRadius', 'borderColor'])
    assert.deepEqual(THEME_OPTION_NAMES.solidBorder, ['borderRadius', 'borderColor'])
    assert.deepEqual(THEME_OPTION_NAMES.background, ['backgroundColor', 'backgroundOpacity'])
    assert.deepEqual(THEME_OPTION_NAMES.opacity, ['opacity'])
    assert.deepEqual(THEME_OPTION_NAMES.marker, ['backgroundColor'])
    // borderRadius 的默认值在原版里是**字符串** "0"
    assert.equal(
      THEME_EXTRA_VARIABLES.dashedBorder?.find((v) => v.name === 'borderRadius')?.default,
      '0',
    )
    assert.equal(
      THEME_EXTRA_VARIABLES.background?.find((v) => v.name === 'backgroundOpacity')?.default,
      12,
    )
    assert.equal(THEME_EXTRA_VARIABLES.opacity?.find((v) => v.name === 'opacity')?.default, 10)
  })

  it('themeVariables() = 主题额外项 + 公共 5 项（原版 concat 顺序）', () => {
    const vars = themeVariables('underline')
    assert.deepEqual(
      vars.map((v) => v.name),
      ['borderColor', 'textColor', 'zoom', 'spacingScale', 'weight', 'italics'],
    )
    // 没有额外变量的主题只有公共 5 项
    assert.equal(themeVariables('none').length, 5)
    assert.equal(themeVariables('not-a-theme').length, 5)
  })

  it('normalizeSpacingScale：非法值回落 1（原版 Fb(w) ?? 1）', () => {
    assert.equal(normalizeSpacingScale('1.5'), 1.5)
    assert.equal(normalizeSpacingScale(2), 2)
    assert.equal(normalizeSpacingScale(''), 1)
    assert.equal(normalizeSpacingScale('abc'), 1)
    assert.equal(normalizeSpacingScale(undefined), 1)
  })
})

// 原版 `oX()`（`options-entry-auto/entry.js:29694-29709`）：从**内置样式源码文本**
// 正则取主题变量默认值（不是 computed style —— 预览 CSS 会写回同名变量，
// 读 computed style 会形成自反馈环）。
describe('themeCssDefaultFromText（原版 oX）', () => {
  const css = `:root {
  --immersive-translate-theme-underline-borderColor: #72ece9;
  --immersive-translate-theme-background-backgroundOpacity: 12;
  --immersive-translate-theme-grey-textColor: #2f4f4f;
}`

  it('从 CSS 源码文本取出变量默认值', () => {
    assert.equal(themeCssDefaultFromText(css, 'underline', 'borderColor'), '#72ece9')
    assert.equal(themeCssDefaultFromText(css, 'grey', 'textColor'), '#2f4f4f')
    assert.equal(themeCssDefaultFromText(css, 'background', 'backgroundOpacity'), '12')
  })

  it('未登记的变量返回空串（不抛）', () => {
    assert.equal(themeCssDefaultFromText(css, 'underline', 'textColor'), '')
    assert.equal(themeCssDefaultFromText('', 'underline', 'borderColor'), '')
  })
})
