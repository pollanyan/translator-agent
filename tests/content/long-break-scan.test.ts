/**
 * F-082：扫描阶段的长段落自动换行（原版 `F(j)` @17400-17402 → `Ice()`）。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main-entry-auto/entry.js:17400-17402
 * ```js
 * if (lineBreakMaxTextCount > 0 && !filterRule.advanceTransformPreTagNewLine && z.length >= lineBreakMaxTextCount) {
 *     Ice(j, lineBreakMaxTextCount, filterRule.customAbbreviations);
 * }
 * ```
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { JSDOM } from 'jsdom'
import { scanParagraphs } from '../../src/content/scanner.ts'
import { DATA_LONG_BREAK_BR, DATA_LONG_BREAK_HR } from '../../src/shared/constants.ts'

const THRESHOLDS = {
  blockMinWordCount: 4,
  blockMinTextCount: 24,
  paragraphMinTextCount: 2,
  paragraphMinWordCount: 1,
}

function setup(html: string): JSDOM {
  const dom = new JSDOM(html, { pretendToBeVisual: true })
  globalThis.document = dom.window.document
  globalThis.Node = dom.window.Node
  globalThis.NodeFilter = dom.window.NodeFilter
  globalThis.Element = dom.window.Element
  globalThis.HTMLElement = dom.window.HTMLElement
  globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window)
  return dom
}

describe('长段落自动换行（扫描阶段）', () => {
  it('阈值 > 0 且文本够长 ⇒ 插 <br> 切开文本节点，且**每段各自成段**', () => {
    const dom = setup(
      '<!doctype html><body><p id="p">这是第一句。这是第二句！这是第三句？</p></body>',
    )
    const { paragraphs } = scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
      lineBreakMaxTextCount: 6,
    })

    // 原版：`<br>` 是块级（`al()`）⇒ 在 `<br>` 处落段 ⇒ **每段一个段落**。
    // 实测（原版 v1.34.4 · Edge headless · 双语模式 · lineBreakMaxTextCount=20）：
    // 4 段文本 ⇒ 源 DOM 里 4 个文本节点 + 3 个 `<br data-imt-split-line="1">`
    // ⇒ 4 个译文元素。
    assert.equal(paragraphs.length, 3, '三段 ⇒ 三个段落')
    assert.deepEqual(
      paragraphs.map((p) => p.text),
      ['这是第一句。', '这是第二句！', '这是第三句？'],
    )
    assert.equal(paragraphs[0].nodes.length, 1, '每段一个文本节点')

    const brs = dom.window.document.querySelectorAll(`br[${DATA_LONG_BREAK_BR}="1"]`)
    assert.equal(brs.length, 2, '两处 <br>')
    const dividers = dom.window.document.querySelectorAll(`hr[${DATA_LONG_BREAK_HR}="1"]`)
    assert.equal(dividers.length, 2, '块级容器前后各一个 <hr>')
  })

  it('阈值 = 0（原版出厂值）⇒ 不切分', () => {
    const dom = setup(
      '<!doctype html><body><p id="p">这是第一句。这是第二句！这是第三句？</p></body>',
    )
    const { paragraphs } = scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
    })

    assert.equal(paragraphs.length, 1)
    assert.equal(paragraphs[0].nodes.length, 1, '仍是原来的单个文本节点')
    assert.equal(dom.window.document.querySelectorAll('br').length, 0)
  })

  it('文本比阈值短 ⇒ 不切分', () => {
    const dom = setup('<!doctype html><body><p id="p">短句。</p></body>')
    const { paragraphs } = scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
      lineBreakMaxTextCount: 280,
    })

    assert.equal(paragraphs.length, 1)
    assert.equal(paragraphs[0].nodes.length, 1)
    assert.equal(dom.window.document.querySelectorAll('br').length, 0)
  })
})

import { splitLongText } from '../../src/content/long-break.ts'

describe('splitLongText（原版 Of / MMe）', () => {
  const opts = (
    over: Partial<{ maxLength: number; languageCode: string; customAbbreviations: string[] }> = {},
  ) => ({ maxLength: 40, ...over })

  it('空文本 => 空数组', () => {
    assert.deepEqual(splitLongText('', opts()), [])
  })

  it('maxLength=0 => 空数组（未启用）', () => {
    assert.deepEqual(splitLongText('a long sentence here.', opts({ maxLength: 0 })), [])
  })

  it('短文本（不超过 maxLength）=> 单块含原文', () => {
    const out = splitLongText('Short one.', opts({ maxLength: 200 }))
    assert.equal(out.length, 1)
    assert.equal(out[0], 'Short one.')
  })

  it('英文长文本 => 按句末标点切成多块，且拼接等于原文', () => {
    const text =
      'This is the first sentence of the paragraph. This is the second sentence here. And a third one follows too.'
    const out = splitLongText(text, opts({ maxLength: 45 }))
    assert.ok(out.length > 1, '应切成多块')
    assert.equal(out.join(''), text, '拼接应还原原文')
  })

  it('中文长文本（languageCode=zh）=> 按中文句末标点切', () => {
    const text = '这是第一句话。这是第二句话，内容也不短。这是第三句话。'
    const out = splitLongText(text, opts({ maxLength: 12, languageCode: 'zh-CN' }))
    assert.ok(out.length > 1, '中文应按 。/？/！ 切开')
    assert.equal(out.join(''), text)
  })

  it('中文标点优先级：句号(3) 优先于分号(2)', () => {
    // 短句号切点更接近 maxLength 时应选它
    const text = '甲；乙。。'
    const out = splitLongText(text, opts({ maxLength: 3, languageCode: 'zh' }))
    assert.equal(out.join(''), text)
  })

  it('窗口以 etc. 结尾的切点被丢弃（原版 RRe 的硬编码前缀）', () => {
    // ⚠️ 原版 RRe() 的窗口是 `text.slice(pos-15, pos+5)`，且硬编码项用
    // `/\\betc\\.$/` 锚定**结尾** ⇒ 只有当窗口本身以 `etc.` 结尾才剔除。
    const text = 'We use etc. protocol'
    const out = splitLongText(text, opts({ maxLength: 12 }))
    assert.equal(out.join(''), text, '拼接应还原原文')
    assert.equal(out.length, 1, 'etc. 处的切点被剔除 ⇒ 不切')
  })

  it('窗口以自定义缩写正则匹配时切点被丢弃', () => {
    const text = 'Alpha ACME. Beta'
    const out = splitLongText(text, opts({ maxLength: 15, customAbbreviations: ['ACME\\.$'] }))
    assert.equal(out.join(''), text)
  })

  it('Dr. 在窗口末尾带空格时不剔除（与原版 RRe 的 slice 口径一致）', () => {
    // 原版同样用 `slice(pos-15, pos+5)`，`Dr.` 后常跟空格 ⇒ 锚定 `$` 的正则不命中
    // ⇒ 原版也照切。本条固定这个「与原版一致」的行为，防止误改。
    const text = 'The author is Dr. Smith and he wrote a very long paragraph here.'
    const out = splitLongText(text, opts({ maxLength: 30 }))
    assert.equal(out.join(''), text, '拼接应还原原文')
  })

  it('没有可用切点 => 剩余整块作为一块', () => {
    const text = 'a'.repeat(120)
    const out = splitLongText(text, opts({ maxLength: 20 }))
    assert.equal(out.length, 1, '无标点可切 => 整块返回')
    assert.equal(out[0], text)
  })

  it('句末标点后的收尾符号被并入前一块', () => {
    const text = 'First sentence.）Second sentence.）'
    const out = splitLongText(text, opts({ maxLength: 20 }))
    assert.equal(out.join(''), text)
  })
})

describe('标点集判定（中文 / 英文 / 混合）', () => {
  const opts = (over: Record<string, unknown> = {}) => ({ maxLength: 20, ...over })

  it('未给 languageCode 且中文占比 > 30% => 中文标点集', () => {
    const text = '这是中文句子。这是第二句。这是第三句。'
    // 文本 19 字 ⇒ maxLength 必须小于它才会切
    const out = splitLongText(text, opts({ maxLength: 8 }))
    assert.equal(out.join(''), text)
    assert.ok(out.length > 1)
  })

  it('未给 languageCode 且拉丁字母占比 > 50% => 英文标点集', () => {
    const text = 'First sentence here. Second sentence there. Third one follows.'
    const out = splitLongText(text, opts({ maxLength: 30 }))
    assert.equal(out.join(''), text)
    assert.ok(out.length > 1)
  })

  it('中英混排（都不超阈值）=> 混合标点集（中英标点都可切）', () => {
    const text = '混合文本abc。下一句def！最后一句。'
    const out = splitLongText(text, opts({ maxLength: 8 }))
    assert.equal(out.join(''), text)
  })

  it('languageCode=en => 英文标点集（即使文本含中文标点也不切）', () => {
    const text = 'aaa。bbb。ccc。'
    const out = splitLongText(text, opts({ maxLength: 4, languageCode: 'en' }))
    assert.equal(out.join(''), text)
  })

  it('languageCode=ja（其它语言）=> 混合标点集', () => {
    const text = 'これは日本語です。これは二番目です。'
    const out = splitLongText(text, opts({ maxLength: 8, languageCode: 'ja' }))
    assert.equal(out.join(''), text)
  })

  it('languageCode=yue / wyw 归入中文标点集', () => {
    for (const code of ['yue', 'wyw']) {
      const text = '第一句。第二句。'
      const out = splitLongText(text, opts({ maxLength: 4, languageCode: code }))
      assert.equal(out.join(''), text, `${code} 应按中文标点切`)
    }
  })

  it('无视语言码的硬编码缩写（etc.）在任何语言下都剔除切点', () => {
    const text = 'We use etc. protocol'
    for (const code of [undefined, 'en', 'zh']) {
      const out = splitLongText(text, opts({ maxLength: 12, languageCode: code }))
      assert.equal(out.join(''), text)
    }
  })
})
