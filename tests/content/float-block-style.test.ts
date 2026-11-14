/**
 * 原版 `hasFloatElement` / `translationBlockStyle` 接线回归。
 *
 * 证据（1.34.4 content_main.js）：
 *  - F() @2243405：`float !== none` 且 ≥140×140 → EN = floatBlockEffectParagraphs
 *  - v() @2246012：EN>0 时 EN--，段落打 hasFloatElement
 *  - t1() @2254868：`f = rule.translationBlockStyle || ""`；
 *    `e.hasFloatElement && (f += "display:inline")`；
 *    非行内时 `f = Pce(f, translationThemePatterns[theme].spacingScale)`
 *  - Pce() @2251044 / qGe()：clamp 到 [0.5,10] 后写 CSS 变量
 *
 * 这是**纯视觉差异**：采集器只比文本，测不出来，只能靠代码走读 + 单测守住。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { JSDOM } from 'jsdom'
import { scanParagraphs } from '../../src/content/scanner.ts'
import { buildBlockStyle, buildTranslationHtml, clampSpacing } from '../../src/content/renderer.ts'

const THRESHOLDS = {
  blockMinWordCount: 4,
  blockMinTextCount: 24,
  paragraphMinTextCount: 2,
  paragraphMinWordCount: 1,
}

const PARAGRAPHS = Array.from(
  { length: 6 },
  (_, i) =>
    `<p>Paragraph number ${i + 1} after the floating element contains enough words to translate.</p>`,
).join('\n')

function setup(html: string): JSDOM {
  const dom = new JSDOM(`<!doctype html><body>${html}</body>`, { pretendToBeVisual: true })
  globalThis.document = dom.window.document
  globalThis.Node = dom.window.Node
  globalThis.NodeFilter = dom.window.NodeFilter
  globalThis.Element = dom.window.Element
  globalThis.HTMLElement = dom.window.HTMLElement
  // scanner 用全局 getComputedStyle；jsdom 只在 window 上提供
  globalThis.getComputedStyle = dom.window.getComputedStyle.bind(
    dom.window,
  ) as typeof getComputedStyle
  return dom
}

/** 给元素伪造布局尺寸（jsdom 的 getBoundingClientRect 恒为 0）。 */
function mockRect(element: Element, width: number, height: number): void {
  Object.defineProperty(element, 'getBoundingClientRect', {
    configurable: true,
    value: () => ({ width, height, top: 0, left: 0, right: width, bottom: height, x: 0, y: 0 }),
  })
}

function scan(dom: JSDOM, floatBlockEffectParagraphs: number) {
  const floatEl = dom.window.document.getElementById('float')
  if (floatEl) mockRect(floatEl, 200, 200)
  return scanParagraphs({
    root: dom.window.document.body,
    ...THRESHOLDS,
    floatBlockEffectParagraphs,
    inlineTags: ['A', 'B', 'SPAN'],
    allBlockTags: ['BODY', 'DIV', 'P'],
  }).paragraphs
}

describe('hasFloatElement（原版 EN 计数器）', () => {
  const html = `<div id="float" style="float:left;width:200px;height:200px"></div>\n${PARAGRAPHS}`

  it('浮动元素后的前 N 个段落打标记，其余不打', () => {
    const paragraphs = scan(setup(html), 2)
    assert.ok(paragraphs.length >= 6, `应有至少 6 段，实际 ${paragraphs.length}`)
    assert.equal(paragraphs[0]?.hasFloatElement, true)
    assert.equal(paragraphs[1]?.hasFloatElement, true)
    assert.equal(paragraphs[2]?.hasFloatElement, undefined)
    assert.equal(paragraphs[5]?.hasFloatElement, undefined)
  })

  it('默认 N=4', () => {
    const paragraphs = scan(setup(html), 4)
    assert.equal(paragraphs.filter((p) => p.hasFloatElement).length, 4)
  })

  it('配置为 0 时不打标记（关闭该行为）', () => {
    const paragraphs = scan(setup(html), 0)
    assert.equal(paragraphs.filter((p) => p.hasFloatElement).length, 0)
  })

  it('小于 140×140 的浮动元素不触发', () => {
    const dom = setup(html)
    mockRect(dom.window.document.getElementById('float')!, 100, 100)
    // 不走 scan() helper —— 它会把尺寸重置成 200×200
    const paragraphs = scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
      floatBlockEffectParagraphs: 4,
      inlineTags: ['A', 'B', 'SPAN'],
      allBlockTags: ['BODY', 'DIV', 'P'],
    }).paragraphs
    assert.equal(paragraphs.filter((p) => p.hasFloatElement).length, 0)
  })

  it('无浮动元素时零回归', () => {
    const dom = setup(PARAGRAPHS)
    const paragraphs = scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
      floatBlockEffectParagraphs: 4,
      inlineTags: ['A', 'B', 'SPAN'],
      allBlockTags: ['BODY', 'DIV', 'P'],
    }).paragraphs
    assert.ok(paragraphs.length >= 6)
    assert.equal(paragraphs.filter((p) => p.hasFloatElement).length, 0)
  })
})

describe('translationBlockStyle 接线（原版 t1 / Pce）', () => {
  it('spacingScale 为空时原样返回', () => {
    assert.equal(buildBlockStyle('', undefined), '')
    assert.equal(buildBlockStyle('display:inline;', undefined), 'display:inline;')
  })

  it('spacingScale 转成 CSS 变量，且保留已有样式', () => {
    assert.equal(buildBlockStyle('', 2), '--immersive-translate-translation-spacing:16px;')
    assert.equal(
      buildBlockStyle('display:inline;', 1.5),
      'display:inline;--immersive-translate-translation-spacing:12px;',
    )
  })

  it('qGe 的 clamp 到 [0.5,10] 且保留 1 位小数', () => {
    assert.equal(clampSpacing(0.1), 0.5)
    assert.equal(clampSpacing(99), 10)
    assert.equal(clampSpacing(1.26), 1.3)
    assert.equal(clampSpacing(Number.NaN), undefined)
  })

  it('样式串真的落到外层 wrapper 的 style 属性上', () => {
    const html = buildTranslationHtml({
      targetWrapperTag: 'font',
      innerClassList: ['notranslate', 'immersive-translate-target-inner'],
      classList: ['notranslate', 'immersive-translate-target-translation-block-wrapper'],
      html: '译文',
      inline: false,
      wrapperPrefix: 'smart',
      wrapperSuffix: 'smart',
      translationPosition: 'after',
      translationMode: 'dual',
      translationBlockStyle: buildBlockStyle('display:inline;', 2),
    })
    assert.match(html, /style="display:inline;--immersive-translate-translation-spacing:16px;"/)
  })

  it('没有样式时不产生空 style 属性（零回归）', () => {
    const html = buildTranslationHtml({
      targetWrapperTag: 'font',
      innerClassList: ['notranslate'],
      classList: ['notranslate'],
      html: '译文',
      inline: false,
      wrapperPrefix: 'smart',
      wrapperSuffix: '',
      translationPosition: 'after',
      translationMode: 'dual',
      translationBlockStyle: buildBlockStyle('', undefined),
    })
    assert.ok(!html.includes('style=""'))
  })
})
