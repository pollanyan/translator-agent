/**
 * 译文 DOM 构造测试。
 *
 * 对照证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main-entry-auto/chunk_MN.js
 * 参见 docs/delivery/DESIGN.md §12.2。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  buildBlockStyle,
  buildInnerClassList,
  buildTranslationHtml,
  buildWrapperClassList,
  clampSpacing,
  themeClassNames,
} from '../../src/content/renderer.ts'

/** 基础参数（对应原版默认：targetWrapperTag=font, wrapperPrefix=smart）。 */
const base = {
  targetWrapperTag: 'font',
  innerClassList: ['notranslate', 'immersive-translate-target-inner'],
  classList: ['notranslate', 'immersive-translate-target-translation-block-wrapper'],
  html: '译文',
  wrapperPrefix: 'smart',
  wrapperSuffix: 'smart',
  translationPosition: 'after' as const,
  translationMode: 'dual' as const,
}

describe('buildTranslationHtml', () => {
  it('块级 + smart 前缀：译文前插入 <br/>', () => {
    const html = buildTranslationHtml({ ...base, inline: false })
    assert.ok(html.startsWith('<br/>'), '应以 <br/> 开头')
    assert.ok(html.includes('immersive-translate-target-translation-block-wrapper'))
    assert.ok(html.includes('译文'))
  })

  it('块级 + position=after：<br/> 在前，wrapper 在后（原版 kN 行为）', () => {
    const html = buildTranslationHtml({ ...base, inline: false })
    // 原版 kN：p = ["<br/>", f(html)] → <br/> 在 wrapper 之前
    assert.ok(html.startsWith('<br/>'), '应以 <br/> 开头')
    assert.ok(html.includes('<font  class="notranslate'), '随后是外层 wrapper')
    assert.ok(html.endsWith('</font>'), '应以 </font> 结尾')
  })

  it('行内 + smart 前缀 + 双语模式：插入两个不换行空格', () => {
    const html = buildTranslationHtml({ ...base, inline: true })
    assert.ok(html.includes('&#160;&#160;'), '应包含两个不换行空格')
  })

  it('行内 + smart 前缀 + 仅译文模式：不插入空格', () => {
    const html = buildTranslationHtml({ ...base, inline: true, translationMode: 'translation' })
    assert.ok(!html.includes('&#160;&#160;'), '不应包含不换行空格')
  })

  it('行内 + 非 smart 前缀：使用字面前缀', () => {
    const html = buildTranslationHtml({ ...base, inline: true, wrapperPrefix: 'PREFIX' })
    assert.ok(html.includes('PREFIX'), '应包含字面前缀')
    assert.ok(!html.includes('&#160;&#160;'))
  })

  it('非 smart 后缀：追加到末尾', () => {
    const html = buildTranslationHtml({
      ...base,
      inline: false,
      wrapperSuffix: 'SUFFIX',
    })
    assert.ok(html.endsWith('SUFFIX'), '应以 SUFFIX 结尾')
  })

  it('position=before：内容顺序反转（译文在前）', () => {
    const html = buildTranslationHtml({
      ...base,
      inline: false,
      translationPosition: 'before',
    })
    // before 模式下译文块在前、<br/> 在后
    const brIndex = html.indexOf('<br/>')
    const textIndex = html.indexOf('译文')
    assert.ok(brIndex > textIndex, 'before 模式下译文应在前，<br/> 在后')
  })

  it('内层容器带 notranslate 与 effect 属性', () => {
    const html = buildTranslationHtml({ ...base, inline: false })
    assert.ok(
      html.includes('<font class="notranslate immersive-translate-target-inner"'),
      '内层类名应为 notranslate + target-inner',
    )
    assert.ok(
      html.includes('data-immersive-translate-translation-element-mark="1"'),
      '应带翻译元素标记属性',
    )
  })
})

describe('buildWrapperClassList', () => {
  it('始终包含 notranslate 与 inline/block wrapper', () => {
    const inline = buildWrapperClassList({ inline: true })
    assert.ok(inline.includes('notranslate'))
    assert.ok(inline.includes('immersive-translate-target-translation-inline-wrapper'))

    const block = buildWrapperClassList({ inline: false })
    assert.ok(block.includes('immersive-translate-target-translation-block-wrapper'))
  })

  it('有主题时追加 2 个主题类名', () => {
    const list = buildWrapperClassList({ inline: false, theme: 'grey' })
    assert.ok(list.includes('immersive-translate-target-translation-theme-grey'))
    assert.ok(list.includes('immersive-translate-target-translation-block-wrapper-theme-grey'))
  })

  it('preWhitespace 时追加前导空白类名', () => {
    const list = buildWrapperClassList({ inline: false, preWhitespace: true })
    assert.ok(list.includes('immersive-translate-target-translation-pre-whitespace'))
  })

  it('translationClasses 追加在主题类名之后', () => {
    const list = buildWrapperClassList({
      inline: false,
      theme: 'grey',
      translationClasses: ['mine'],
    })
    const themeIdx = list.indexOf('immersive-translate-target-translation-theme-grey')
    const customIdx = list.indexOf('mine')
    assert.ok(customIdx > themeIdx, '自定义类名应在主题类名之后')
  })
})

describe('buildInnerClassList', () => {
  it('基础类名', () => {
    const list = buildInnerClassList()
    assert.deepEqual(list, ['notranslate', 'immersive-translate-target-inner'])
  })

  it('有主题时追加 -inner 主题类名', () => {
    const list = buildInnerClassList('grey')
    assert.ok(list.includes('immersive-translate-target-translation-theme-grey-inner'))
  })
})

describe('themeClassNames', () => {
  it('行内与块级返回不同的 wrapper 主题类名', () => {
    const inline = themeClassNames('grey', true)
    const block = themeClassNames('grey', false)
    assert.ok(inline[1].includes('inline-wrapper-theme'))
    assert.ok(block[1].includes('block-wrapper-theme'))
  })
})

describe('buildBlockStyle', () => {
  it('无 spacingScale 时原样返回', () => {
    assert.equal(buildBlockStyle('color:red', undefined), 'color:red')
  })

  it('追加间距变量', () => {
    const style = buildBlockStyle('color:red', 1)
    assert.ok(style.includes('--immersive-translate-translation-spacing:8px'))
  })

  it('缺少分号时自动补', () => {
    const style = buildBlockStyle('color:red', 1)
    assert.ok(style.includes('color:red;--immersive-translate'))
  })
})

describe('clampSpacing', () => {
  it('钳制到 [0.5, 10]', () => {
    assert.equal(clampSpacing(0.1), 0.5)
    assert.equal(clampSpacing(100), 10)
    assert.equal(clampSpacing(1.25), 1.3)
  })

  it('undefined 返回 undefined', () => {
    assert.equal(clampSpacing(undefined), undefined)
  })
})
