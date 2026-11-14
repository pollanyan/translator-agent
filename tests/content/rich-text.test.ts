/**
 * 富文本占位符的单元测试。
 *
 * 对照证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js
 *   `Rce()`(18046) / `jre()`(mK_2.js:18773) / `t1()`(17890)
 * 参见 docs/delivery/DESIGN.md §4.4、§12.10。
 */

import assert from 'node:assert/strict'
import { describe, it, beforeEach } from 'node:test'
import { JSDOM } from 'jsdom'

import {
  buildRichText,
  escapeForEngine,
  formatPlaceholder,
  replacePlaceholder,
  restoreRichVariables,
  unescapeFromEngine,
} from '../../src/content/rich-text.ts'
import { scanParagraphs } from '../../src/content/scanner.ts'
import type { ParagraphPart } from '../../src/content/scanner.ts'

let dom: JSDOM

beforeEach(() => {
  dom = new JSDOM('<!doctype html><html><body></body></html>')
  globalThis.document = dom.window.document as never
  globalThis.Node = dom.window.Node as never
  globalThis.Element = dom.window.Element as never
  globalThis.HTMLElement = dom.window.HTMLElement as never
})

describe('formatPlaceholder（原版 Rce）', () => {
  it('无第三项 → 用首尾分隔符（Google 的 {0}）', () => {
    assert.equal(formatPlaceholder(['{', '}'], 3), '{3}')
  })

  it('有第三项 → 用标签形态（Bing 的 <b>0</b>）', () => {
    assert.equal(formatPlaceholder(['<code>', '</code>', 'b'], 3), '<b3></b3>')
  })
})

describe('replacePlaceholder', () => {
  it('替换分隔符形态的 token', () => {
    assert.equal(replacePlaceholder('译 {2} 译', ['{', '}'], 2, '<b>x</b>'), '译 <b>x</b> 译')
  })

  it('替换标签形态的 token', () => {
    assert.equal(
      replacePlaceholder('译 <b2></b2> 译', ['<code>', '</code>', 'b'], 2, '<b>x</b>'),
      '译 <b>x</b> 译',
    )
  })

  it('token 不存在时原样返回', () => {
    assert.equal(replacePlaceholder('没有 token', ['{', '}'], 2, '<b>x</b>'), '没有 token')
  })
})

describe('escapeForEngine / unescapeFromEngine', () => {
  it('&& 与尖括号被转义并可还原', () => {
    const escaped = escapeForEngine('a && b &lt;c&gt;')
    assert.equal(escaped, 'a %26%26 b %3Cc%3E')
    assert.equal(unescapeFromEngine(escaped), 'a && b &lt;c&gt;')
  })
})

describe('buildRichText', () => {
  it('保留原文的行内元素变成 token，其余文本原样', () => {
    document.body.innerHTML = '<p>Hello <code>x=1</code> world</p>'
    const { paragraphs } = scanParagraphs({
      root: document.body,
      blockMinWordCount: 4,
      blockMinTextCount: 24,
      paragraphMinTextCount: 2,
      paragraphMinWordCount: 1,
      allBlockTags: ['P', 'DIV'],
      stayOriginalTags: ['CODE'],
    })
    assert.equal(paragraphs.length, 1)
    const rich = buildRichText({
      parts: paragraphs[0].parts,
      delimiters: ['{', '}'],
    })
    assert.equal(rich.text, 'Hello {0} world')
    assert.equal(rich.variables.length, 1)
    assert.equal(rich.variables[0].html, '<code>x=1</code>')
  })

  it('没有占位符配置 → 元素被略过，文本照旧', () => {
    document.body.innerHTML = '<p>Hello <code>x=1</code> world</p>'
    const { paragraphs } = scanParagraphs({
      root: document.body,
      blockMinWordCount: 4,
      blockMinTextCount: 24,
      paragraphMinTextCount: 2,
      paragraphMinWordCount: 1,
      allBlockTags: ['P', 'DIV'],
      stayOriginalTags: ['CODE'],
    })
    const rich = buildRichText({ parts: paragraphs[0].parts, delimiters: [] })
    assert.equal(rich.variables.length, 0)
    assert.equal(rich.text, 'Hello  world')
  })
})

describe('restoreRichVariables（原版 jre）', () => {
  it('token 还原成原元素', () => {
    const parts: ParagraphPart[] = []
    const element = document.createElement('code')
    element.textContent = 'x=1'
    parts.push({ type: 'element', element })
    const rich = buildRichText({ parts, delimiters: ['{', '}'] })
    assert.equal(rich.text, '{0}')
    const restored = restoreRichVariables(rich.variables, '你好 {0} 世界', ['{', '}'])
    assert.equal(restored, '你好 <code>x=1</code> 世界')
  })

  it('Bing 的标签形态 token 也能还原', () => {
    const element = document.createElement('code')
    element.textContent = 'x=1'
    const rich = buildRichText({
      parts: [{ type: 'element', element }],
      delimiters: ['<code>', '</code>', 'b'],
    })
    assert.equal(rich.text, '<b0></b0>')
    const restored = restoreRichVariables(rich.variables, '你好 <b0></b0> 世界', [
      '<code>',
      '</code>',
      'b',
    ])
    assert.equal(restored, '你好 <code>x=1</code> 世界')
  })
})
