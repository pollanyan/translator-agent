/**
 * `sanitizeRichHtml()` 的 XSS 向量回归（F-275）。
 *
 * 它是**安全边界**：译文 HTML 来自第三方服务端，必须净化后才插入页面。
 * 已有单测覆盖「编号占位标签保留」（`i9-escape-regression`），
 * 但没有一组**穷举常见注入向量**的用例。本文件补上。
 *
 * 判据：输出不得含可执行脚本 / 事件处理器 / 危险协议 / 嵌入框架。
 *
 * `form` / `action` 属 DOMPurify 默认放行（原版同为 DOMPurify 口径）——
 * 它们不构成脚本执行，且 `action` 只影响表单提交目标（需用户主动提交）。
 * 本文件**不**把它们当缺陷，只在注释里登记口径。
 */

import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { beforeEach, describe, it } from 'node:test'

import { sanitizeRichHtml } from '../../src/content/html-sanitize.ts'

/** 输出里出现这些 ⇒ 净化失败。 */
const DANGEROUS =
  /<script|onerror\s*=|onload\s*=|onclick\s*=|javascript:|vbscript:|<iframe|<object|<embed|<style/i

describe('sanitizeRichHtml 的 XSS 向量', () => {
  beforeEach(() => {
    const dom = new JSDOM('<!doctype html><body></body>')
    ;(globalThis as unknown as { document: Document }).document = dom.window.document
  })

  const vectors: [string, string][] = [
    ['script 标签', '<script>alert(1)</script>'],
    ['img onerror', '<img src=x onerror=alert(1)>'],
    ['a javascript: 协议', '<a href="javascript:alert(1)">x</a>'],
    ['iframe 嵌入', '<iframe src="//evil.example"></iframe>'],
    ['svg 内嵌 script', '<svg><script>alert(1)</script></svg>'],
    ['a data: 协议', '<a href="data:text/html,<script>alert(1)</script>">y</a>'],
    ['style 标签', '<style>@import "//evil.example"</style>'],
    ['object 嵌入', '<object data="//evil.example"></object>'],
    ['embed 嵌入', '<embed src="//evil.example">'],
    ['大小写混淆 SCRIPT', '<ScRiPt>alert(1)</ScRiPt>'],
    ['混合空白 javascript:', '<a href="java\tscript:alert(1)">z</a>'],
    ['onclick 属性', '<div onclick="alert(1)">d</div>'],
    ['onload 属性', '<body onload="alert(1)">b</body>'],
  ]

  for (const [name, html] of vectors) {
    it(`${name} ⇒ 输出无可执行内容`, () => {
      const out = sanitizeRichHtml(html, [])
      assert.ok(!DANGEROUS.test(out), `残留危险内容：${out.slice(0, 80)}`)
    })
  }

  it('正常富文本（b/i/a/span）不被误删', () => {
    const out = sanitizeRichHtml('<b>粗</b><i>斜</i><a href="https://ok.example/">链</a>', [])
    assert.match(out, /<b>粗<\/b>/)
    assert.match(out, /<i>斜<\/i>/)
    assert.match(out, /href="https:\/\/ok\.example\/"/)
  })

  it('允许的 data: URI 仅在图片/音视频类标签上保留', () => {
    const img = sanitizeRichHtml('<img src="data:image/png;base64,AAA">', [])
    assert.match(img, /data:image\/png/, 'img 的 data: 应保留')
    const a = sanitizeRichHtml('<a href="data:image/png;base64,AAA">x</a>', [])
    assert.ok(!/data:image/.test(a), 'a 的 data: 应被剥离')
  })

  it('无 document 时原样返回（不抛错）', () => {
    const saved = (globalThis as unknown as { document?: Document }).document
    delete (globalThis as unknown as { document?: Document }).document
    try {
      const html = '<b>x</b>'
      assert.equal(sanitizeRichHtml(html, []), html)
    } finally {
      ;(globalThis as unknown as { document?: Document }).document = saved
    }
  })
})
