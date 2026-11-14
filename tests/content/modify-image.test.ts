/**
 * 原版 `Np()` 的 IMG 宽高注入（`isModifyImage` / `BC()`）。
 *
 * ```js
 * // content_main.js @2244108（Np 的 TreeWalker filter）
 * let z = BC(j), {width:G, height:Y} = z;
 * j.nodeName === "IMG" && G > 0 && Y > 0 && g !== !1 &&
 *   (j.setAttribute("width", G), j.setAttribute("height", Y))
 * ```
 * `BC()` @1363246 是缓存版 `getBoundingClientRect()`；`Si()` @2269173
 * 返回的 filterRule **不含** `isModifyImage` ⇒ `g === undefined`
 * ⇒ `g !== false` 为真 ⇒ **默认生效**（仅 PDF 链路 @3930315 显式设 false）。
 *
 * 意义：译文 wrapper 改变布局后图片尺寸不漂移；且请求体里 IMG 的
 * `outerHTML` 与原版抓包一致。本项目此前完全没有这段 ⇒ P1 视觉差异。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { JSDOM } from 'jsdom'
import { scanParagraphs, type ScanOptions } from '../../src/content/scanner.ts'

interface Rect {
  width: number
  height: number
}

function run(options: { html: string; rect?: Rect | null; modifyImage?: boolean }): {
  img: Element | null
  paragraphs: ReturnType<typeof scanParagraphs>['paragraphs']
} {
  const dom = new JSDOM(`<body>${options.html}</body>`)
  const document = dom.window.document
  const previousNode = (globalThis as Record<string, unknown>).Node
  const previousDocument = (globalThis as Record<string, unknown>).document
  ;(globalThis as Record<string, unknown>).Node = dom.window.Node
  ;(globalThis as Record<string, unknown>).document = document
  try {
    const img = document.querySelector('img')
    if (img && options.rect !== undefined && options.rect !== null) {
      // jsdom 无布局：显式注入计算尺寸，模拟真实浏览器。
      Object.defineProperty(img, 'getBoundingClientRect', {
        value: () => ({
          width: options.rect!.width,
          height: options.rect!.height,
          top: 0,
          left: 0,
          right: options.rect!.width,
          bottom: options.rect!.height,
          x: 0,
          y: 0,
          toJSON: () => ({}),
        }),
        configurable: true,
      })
    }
    const scanOptions: ScanOptions = {
      root: document.body,
      blockMinWordCount: 4,
      blockMinTextCount: 24,
      paragraphMinTextCount: 4,
      paragraphMinWordCount: 2,
      stayOriginalTags: ['CODE', 'TT', 'IMG', 'SUP', 'SUB', 'SAMP'],
      excludeTags: [],
      stayOriginalSelectors: [],
      extraInlineSelectors: [],
      extraBlockSelectors: [],
      selectors: [],
      excludeSelectors: [],
      inlineTags: ['A', 'B', 'I', 'SPAN', 'IMG', 'CODE', 'SUP', 'SUB'],
      allBlockTags: [
        'BODY',
        'P',
        'DIV',
        'LI',
        'UL',
        'OL',
        'TABLE',
        'TBODY',
        'TR',
        'TD',
        'TH',
        'H1',
        'H2',
        'H3',
        'H4',
        'H5',
        'H6',
        'SECTION',
        'NAV',
        'HEADER',
        'FOOTER',
      ],
    }
    if (options.modifyImage !== undefined) scanOptions.modifyImage = options.modifyImage
    return { img, paragraphs: scanParagraphs(scanOptions).paragraphs }
  } finally {
    ;(globalThis as Record<string, unknown>).Node = previousNode
    ;(globalThis as Record<string, unknown>).document = previousDocument
  }
}

const WITH_IMG =
  '<p>Hello <img src="x.png" alt="chart"> world with enough words to translate here</p>'

describe('原版 isModifyImage —— 扫描时把布局宽高写进 IMG 属性', () => {
  it('默认生效：120×80 的计算尺寸被写入 width / height', () => {
    const { img } = run({ html: WITH_IMG, rect: { width: 120, height: 80 } })
    assert.ok(img)
    assert.equal(img.getAttribute('width'), '120')
    assert.equal(img.getAttribute('height'), '80')
    assert.equal(img.getAttribute('src'), 'x.png', '其它属性不受影响')
    assert.equal(img.getAttribute('alt'), 'chart')
  })

  it('显式 modifyImage:false ⇒ 不注入（对齐原版 `g !== !1`）', () => {
    const { img } = run({
      html: WITH_IMG,
      rect: { width: 120, height: 80 },
      modifyImage: false,
    })
    assert.ok(img)
    assert.equal(img.getAttribute('width'), null)
    assert.equal(img.getAttribute('height'), null)
  })

  it('计算尺寸为 0 ⇒ 不注入（隐藏 / 无布局元素不写 0）', () => {
    const { img } = run({ html: WITH_IMG, rect: { width: 0, height: 0 } })
    assert.ok(img)
    assert.equal(img.getAttribute('width'), null)
    assert.equal(img.getAttribute('height'), null)
  })

  it('已有 width/height 属性 ⇒ 被计算值覆盖（原版 setAttribute 语义）', () => {
    const { img } = run({
      html: '<p>Hello <img src="x.png" width="10" height="10"> world with enough words to translate here</p>',
      rect: { width: 120.5, height: 80.25 },
    })
    assert.ok(img)
    assert.equal(img.getAttribute('width'), '120.5')
    assert.equal(img.getAttribute('height'), '80.25')
  })

  it('非 IMG 元素不注入', () => {
    const dom = new JSDOM(
      '<body><p>Hello <span>inline</span> world with enough words to translate here</p></body>',
    )
    const span = dom.window.document.querySelector('span')!
    Object.defineProperty(span, 'getBoundingClientRect', {
      value: () => ({ width: 120, height: 80 }),
      configurable: true,
    })
    const previousNode = (globalThis as Record<string, unknown>).Node
    const previousDocument = (globalThis as Record<string, unknown>).document
    ;(globalThis as Record<string, unknown>).Node = dom.window.Node
    ;(globalThis as Record<string, unknown>).document = dom.window.document
    try {
      scanParagraphs({
        root: dom.window.document.body,
        blockMinWordCount: 4,
        blockMinTextCount: 24,
        paragraphMinTextCount: 4,
        paragraphMinWordCount: 2,
        stayOriginalTags: ['CODE', 'TT', 'IMG', 'SUP', 'SUB', 'SAMP'],
        excludeTags: [],
        stayOriginalSelectors: [],
        extraInlineSelectors: [],
        extraBlockSelectors: [],
        selectors: [],
        excludeSelectors: [],
        inlineTags: ['A', 'B', 'I', 'SPAN', 'IMG', 'CODE', 'SUP', 'SUB'],
        allBlockTags: ['BODY', 'P', 'DIV'],
      })
    } finally {
      ;(globalThis as Record<string, unknown>).Node = previousNode
      ;(globalThis as Record<string, unknown>).document = previousDocument
    }
    assert.equal(span.getAttribute('width'), null)
    assert.equal(span.getAttribute('height'), null)
  })

  it('注入后的 IMG 作为「保留原文」部件，outerHTML 带 width/height（请求体对齐）', () => {
    const { img, paragraphs } = run({ html: WITH_IMG, rect: { width: 120, height: 80 } })
    assert.ok(img)
    const parts = paragraphs.flatMap((p) => p.parts)
    const elementPart = parts.find(
      (part) => part.type === 'element' && part.element.nodeName === 'IMG',
    )
    assert.ok(elementPart, 'IMG 应作为保留原文的 element part 进入段落')
    if (elementPart?.type === 'element') {
      const html = elementPart.element.outerHTML
      assert.ok(html.includes('width="120"'), `请求体应带 width：${html}`)
      assert.ok(html.includes('height="80"'), `请求体应带 height：${html}`)
    }
  })
})
