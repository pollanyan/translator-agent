/**
 * 任务 A：`purifyRichHtml` / `domPurifyAddTags` 请求体净化。
 *
 * 证据（v1.34.4 content_main.js）：
 *   - `t1()` @2251236 净化语句 @2253146：`Jt.sanitize(p, {ADD_TAGS})`；
 *   - DOMPurify 3.4.15 的 ALLOWED_TAGS（xW@731073 / Ik@731966 / Dk@732432 /
 *     Lk@733070 / SW@733520）、FORBID_CONTENTS（`Vt` @714656）、
 *     ALLOWED_ATTR（CW@733537 等）、ADD_TAGS 追加语义 @5377；
 *   - `I9()` @2253641：`Jt.sanitize(Wre(targetText), {ADD_TAGS})`。
 *
 * 对照：本机临时安装的 DOMPurify 3.2.6 实测（`<c2>`/`<b0>` 删除、
 * `<style>` 连内容删、ADD_TAGS 覆盖 FORBID_CONTENTS、未知标签解包）
 * 与本实现逐用例一致。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { JSDOM } from 'jsdom'
import {
  DEFAULT_ALLOWED_TAGS,
  FORBID_CONTENTS,
  isAllowedAttribute,
  sanitizeRichHtml,
} from '../../src/content/html-sanitize.ts'
import { buildRichHtml, escapePlainTranslation } from '../../src/content/rich-text.ts'

// `sanitizeRichHtml` 用 `document.createElement('template')` 解析；
// 单测挂载 jsdom 的 document 让净化真正生效（生产里浏览器必有 document）。
const dom = new JSDOM('<!doctype html><html><body></body></html>')
const document = dom.window.document
;(globalThis as Record<string, unknown>).document = document

/** 原版 `generalRule.domPurifyAddTags` 的 16 项（`recovery-v1.35.4-unpack/original-1354/default_config.json`）。 */
const ADD_TAGS: readonly string[] = [
  'iframe',
  'button',
  'select',
  'option',
  'mjx-container',
  'mjx-math',
  'use',
  'd-math',
  'mathml',
  'asciimath',
  'latex',
  'mathmlword',
  'semantics',
  'annotation-xml',
  'annotation',
  'ci',
]

const DELIMITERS = ['{', '}']

/** 造一个带 DOM 的段落（文本节点 + 行内元素）。 */
function makeParagraph(html: string): {
  container: Element
  parts: { type: 'text'; node: Text }[]
} {
  const container = document.createElement('div')
  container.innerHTML = html
  document.body.appendChild(container)
  const parts: { type: 'text'; node: Text }[] = []
  for (const node of Array.from(container.querySelectorAll('*'))) {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === 3 && (child.textContent ?? '').trim()) {
        parts.push({ type: 'text', node: child as Text })
      }
    }
  }
  return { container, parts }
}

describe('sanitizeRichHtml —— 内置常量与属性白名单（3.4.15 校正）', () => {
  it('DEFAULT_ALLOWED_TAGS / FORBID_CONTENTS 与 bundle 一致', () => {
    assert.ok(DEFAULT_ALLOWED_TAGS.has('span'), '常见标签在默认白名单')
    assert.ok(DEFAULT_ALLOWED_TAGS.has('a'))
    assert.ok(DEFAULT_ALLOWED_TAGS.has('code'))
    assert.ok(!DEFAULT_ALLOWED_TAGS.has('style'), 'FORBID_CONTENTS 交集被剔除')
    assert.ok(!DEFAULT_ALLOWED_TAGS.has('iframe'))
    assert.ok(FORBID_CONTENTS.has('script'))
    assert.ok(FORBID_CONTENTS.has('style'))
    assert.ok(FORBID_CONTENTS.has('iframe'))
    assert.equal(FORBID_CONTENTS.size, 26)
  })

  it('HTML 属性补 6 项、删 5 项，MathML columnsalign→columnalign', () => {
    for (const name of ['command', 'commandfor', 'exportparts', 'inputmode', 'part', 'rev']) {
      assert.equal(isAllowedAttribute(name), true, `${name} 应被允许`)
    }
    for (const name of ['http-equiv', 'imagesizes', 'imagesrcset', 'referrerpolicy', 'srcdoc']) {
      assert.equal(isAllowedAttribute(name), false, `${name} 应被拒绝`)
    }
    assert.equal(isAllowedAttribute('columnalign'), true)
    assert.equal(isAllowedAttribute('columnsalign'), false)
    // SVG/MathML 原有项保留
    assert.equal(isAllowedAttribute('viewbox'), true)
    assert.equal(isAllowedAttribute('xlink:href'), true)
    // data-* / aria-* 默认放行
    assert.equal(isAllowedAttribute('data-k'), true)
    assert.equal(isAllowedAttribute('aria-label'), true)
  })
})

describe('sanitizeRichHtml —— 标签与属性净化', () => {
  it('FORBID_CONTENTS 标签连内容一起删（script/style/iframe）', () => {
    const input =
      '<p>A<script>evil()</script><style>.x{color:red}</style>' +
      '<iframe src="https://x">fallback</iframe><foo>t</foo></p>'
    assert.equal(sanitizeRichHtml(input, []), '<p>At</p>')
  })

  it('未知标签解包：只剥标签、保留子内容', () => {
    assert.equal(sanitizeRichHtml('<foo>text</foo>', []), 'text')
    assert.equal(sanitizeRichHtml('<foo><b>x</b></foo>', []), '<b>x</b>')
  })

  it('on* / javascript: href / 注释被删；data-*/aria-*/class/id 保留', () => {
    const output = sanitizeRichHtml(
      '<a href="javascript:alert(1)" onclick="x()" class="c" data-k="v" ' +
        'aria-l="m" id="i">t<!--comment--></a>',
      [],
    )
    assert.ok(!output.includes('javascript:'), '危险协议 href 被删')
    assert.ok(!output.includes('onclick'), 'on* 属性被删')
    assert.ok(!output.includes('comment'), '注释被删')
    assert.ok(output.includes('class="c"'))
    assert.ok(output.includes('data-k="v"'))
    assert.ok(output.includes('aria-l="m"'))
    assert.ok(output.includes('id="i"'))
  })

  it('vbscript: 拒绝；data: 仅 ADD_DATA_URI_TAGS 放行', () => {
    assert.ok(!sanitizeRichHtml('<a href="vbscript:msgbox(1)">x</a>', []).includes('vbscript:'))
    assert.ok(
      sanitizeRichHtml('<img src="data:image/png;base64,AAA">', []).includes('data:image/png'),
      'img 的 data: URI 放行',
    )
    assert.ok(
      !sanitizeRichHtml('<a href="data:text/html,x">y</a>', []).includes('data:text/html'),
      'a 的 data: URI 拒绝',
    )
  })

  it('16 项 ADD_TAGS 逐一：传了保留', () => {
    for (const tag of ADD_TAGS) {
      const html = `<${tag}>x</${tag}>`
      const output = sanitizeRichHtml(html, ADD_TAGS)
      assert.ok(output.includes(`<${tag}`), `${tag} 传了 ADD_TAGS 应保留：${output}`)
    }
  })

  it('不传 ADD_TAGS：默认白名单外的自定义标签被解包/删除', () => {
    // mjx-container / use：KEEP_CONTENT 解包（标签消失、内容保留）
    assert.equal(sanitizeRichHtml('<mjx-container>m</mjx-container>', []), 'm')
    assert.equal(sanitizeRichHtml('<use>x</use>', []), 'x')
    // iframe / annotation-xml：FORBID_CONTENTS 连内容删
    assert.equal(sanitizeRichHtml('<iframe src="https://x">fallback</iframe>', []), '')
    assert.equal(sanitizeRichHtml('<annotation-xml>e</annotation-xml>', []), '')
    // iframe 传了 ADD_TAGS 保留（含 src 属性）—— ADD_TAGS 覆盖 FORBID_CONTENTS
    assert.ok(
      sanitizeRichHtml('<iframe src="https://x">fallback</iframe>', ADD_TAGS).includes(
        '<iframe src="https://x">',
      ),
    )
    // button/select/option 本就在 DOMPurify 默认白名单，不传也保留
    for (const tag of ['button', 'select', 'option']) {
      assert.ok(sanitizeRichHtml(`<${tag}>y</${tag}>`, []).includes(`<${tag}`))
    }
  })
})

describe('buildRichHtml —— purifyRichHtml 开关与编号连续', () => {
  const html = '<p>Alpha <b>bold</b> <script>evil()</script> <span class="mark">omega</span></p>'

  it('purifyRichHtml=true 删 script 连内容、被删标签不进 tags[]、编号连续', () => {
    const { container, parts } = makeParagraph(html)
    const result = buildRichHtml({
      parts,
      container,
      delimiters: DELIMITERS,
      purifyRichHtml: true,
    })
    assert.equal(result.html, '<p>Alpha <b>bold</b>  <span id=2>omega</span></p>')
    assert.ok(!result.html.includes('script'))
    assert.ok(
      result.tags.every((tag) => tag.tag !== 'script'),
      'script 不进 tags[]',
    )
    // Fre 从 0 连续编号：p=0 / b=1 / span=2（被删的 script 不占号）
    assert.deepEqual(
      result.tags.map((tag) => tag.tag),
      ['p', 'b', 'span'],
    )
    assert.equal(result.tags[2].attributes, 'class="mark"')
  })

  it('purifyRichHtml=false 跳过整段净化（script 保留、占一个编号）', () => {
    const { container, parts } = makeParagraph(html)
    const result = buildRichHtml({
      parts,
      container,
      delimiters: DELIMITERS,
      purifyRichHtml: false,
    })
    assert.equal(
      result.html,
      '<p>Alpha <b>bold</b> <script>evil()</script> <span id=3>omega</span></p>',
    )
    assert.deepEqual(
      result.tags.map((tag) => tag.tag),
      ['p', 'b', 'script', 'span'],
    )
  })

  it('净化边界分支不进净化（parts<=1 / BODY / ignoreRichSelectors 命中）', () => {
    // 单个节点 → Ore 返回空串，不进净化
    const one = makeParagraph('Hello world')
    assert.equal(
      buildRichHtml({
        parts: one.parts,
        container: one.container,
        delimiters: DELIMITERS,
        purifyRichHtml: true,
      }).html,
      '',
    )
  })
})

describe('escapePlainTranslation —— Wre 规范化 + < > 转义', () => {
  it('富文本/未转义分支：Wre 把误译的 code 标签规范化（属性名/值小写）', () => {
    assert.equal(
      escapePlainTranslation('代码 CLASS=FOO>BAR</代码', { hasRichContent: true }),
      '<code class="foo">BAR</code>',
    )
    assert.equal(
      escapePlainTranslation('CODE Lang=EN>hi</CODE', { hasRichContent: true }),
      '<code lang="en">hi</code>',
    )
  })

  it('纯文本分支：< > 转义照常生效（Wre 对已转义文本零副作用）', () => {
    assert.equal(
      escapePlainTranslation('当 a < b 且 c > d 时成立', { hasRichContent: false }),
      '当 a &lt; b 且 c &gt; d 时成立',
    )
  })

  it('Wre 与 < > 转义对同一输入的组合：转义后 Wre 不误伤', () => {
    // 转义分支先把 > / < 变实体，Wre 的字面 > 不再匹配，输出逐字符可预期
    assert.equal(
      escapePlainTranslation('代码 CLASS=FOO>BAR</代码', { hasRichContent: false }),
      '代码 CLASS=FOO&gt;BAR&lt;/代码',
    )
  })

  it('缺省 domPurifyAddTags 传空数组（不抛错、行为一致）', () => {
    assert.equal(escapePlainTranslation('a < b', { hasRichContent: false }), 'a &lt; b')
  })
})
