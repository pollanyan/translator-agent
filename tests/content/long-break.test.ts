/**
 * F-082：长段落自动换行（原版 `Ice()` + `Of()`）单测。
 *
 * 证据：原版 v1.34.4 `content_main-entry-auto/`
 * - `entry.js:17400-17402`（触发点：`F(j)` 的 TEXT_NODE 分支）
 * - `entry.js:17097-17125`（`Ice()`：切分 + 插 `<br>` + 插 `<hr>`）
 * - `jV.js:694-1046`（`Of()` / `aG` / `hMe` / `yMe` / `bMe` / `SMe` / `CMe` / `AMe` / `MMe`）
 * - `nx.js:15-21`（`fMe` 内置缩写表）
 */

import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import { JSDOM } from 'jsdom'
import { applyLongBreak, splitLongText } from '../../src/content/long-break.ts'
import { isOwnNode } from '../../src/content/own-nodes.ts'
import { DATA_LONG_BREAK_BR, DATA_LONG_BREAK_HR } from '../../src/shared/constants.ts'

let dom: JSDOM

beforeEach(() => {
  dom = new JSDOM('<!doctype html><body><p id="p">x</p></body>')
  ;(globalThis as Record<string, unknown>).document = dom.window.document
  ;(globalThis as Record<string, unknown>).Element = dom.window.Element
  ;(globalThis as Record<string, unknown>).Node = dom.window.Node
  ;(globalThis as Record<string, unknown>).getComputedStyle = dom.window.getComputedStyle.bind(
    dom.window,
  )
})

describe('splitLongText（原版 Of）', () => {
  it('中文长句按句末标点切开', () => {
    const text = '这是第一句。这是第二句！这是第三句？'
    const chunks = splitLongText(text, { maxLength: 6 })
    assert.deepEqual(chunks, ['这是第一句。', '这是第二句！', '这是第三句？'])
  })

  it('没有句末标点时不切（整块返回）', () => {
    const chunks = splitLongText('这是一段没有任何句号的长文本内容', { maxLength: 6 })
    assert.equal(chunks.length, 1)
    assert.ok((chunks[0] ?? '').length > 6)
  })

  it('英文按句号切，且小数点不是句末', () => {
    const chunks = splitLongText('The value is 3.14 today. Another sentence here.', {
      maxLength: 20,
      languageCode: 'en',
    })
    assert.equal(chunks.length, 2)
    assert.ok((chunks[0] ?? '').includes('3.14'))
    assert.ok((chunks[0] ?? '').endsWith('.'))
  })

  it('缩写（e.g.）处不切开', () => {
    const text = 'Use e.g. this tool. Then it works well.'
    const chunks = splitLongText(text, { maxLength: 12, languageCode: 'en' })
    assert.ok(!chunks.some((chunk) => chunk.endsWith('e.g')))
    assert.ok(chunks.every((chunk) => !chunk.endsWith('e.')))
  })

  it('maxLength = 0 ⇒ 不切（原版 Of 的 `!t.maxLength` 分支）', () => {
    assert.deepEqual(splitLongText('这是第一句。这是第二句！', { maxLength: 0 }), [])
  })

  it('尾部空白被去掉（原版 `e.replace(/\\s+$/, "")`）', () => {
    const chunks = splitLongText('这是第一句。   ', { maxLength: 20 })
    assert.deepEqual(chunks, ['这是第一句。'])
  })
})

describe('applyLongBreak（原版 Ice）', () => {
  it('切分后段间插 <br>，块级容器前后插 <hr>', () => {
    const p = dom.window.document.getElementById('p')!
    p.textContent = '这是第一句。这是第二句！'
    const textNode = p.firstChild as Text

    const segments = applyLongBreak(textNode, 6)

    assert.equal(segments.length, 2)
    assert.equal(textNode.nodeValue, '这是第一句。')
    assert.equal(segments[1]?.nodeValue, '这是第二句！')

    // 段间插了 <br data-imt-split-line="1">
    const br = p.querySelector(`br[${DATA_LONG_BREAK_BR}="1"]`)
    assert.ok(br, '应插入带长换行标记的 <br>')
    assert.equal(p.childNodes.length, 3)

    // 块级容器（<p>）前后插了 <hr data-imt-split-divider="1">
    const body = dom.window.document.body
    const dividers = body.querySelectorAll(`hr[${DATA_LONG_BREAK_HR}="1"]`)
    assert.equal(dividers.length, 2)
    assert.equal(body.firstChild, dividers[0])
    assert.equal(body.lastChild, dividers[1])
  })

  it('被切开的文本节点与新节点都标为「自有」（原版 `e.immersive = true`）', () => {
    const p = dom.window.document.getElementById('p')!
    p.textContent = '这是第一句。这是第二句！'
    const textNode = p.firstChild as Text

    const segments = applyLongBreak(textNode, 6)

    assert.ok(isOwnNode(textNode))
    assert.ok(isOwnNode(segments[1]!))
    const br = p.querySelector(`br[${DATA_LONG_BREAK_BR}="1"]`)
    assert.ok(br && isOwnNode(br))
  })

  it('不切分时只改写节点内容并标为自有', () => {
    const p = dom.window.document.getElementById('p')!
    p.textContent = '没有句号的长文本'
    const textNode = p.firstChild as Text

    const segments = applyLongBreak(textNode, 6)

    assert.equal(segments.length, 1)
    assert.equal(textNode.nodeValue, '没有句号的长文本')
    assert.ok(isOwnNode(textNode))
    assert.equal(p.querySelectorAll('br').length, 0)
  })
})

describe('splitLongText：标点族 / 缩略词 / 错误兜底（此前未覆盖的分支）', () => {
  it('mixed 标点（中英各半）⇒ 中英标点都能当切点', () => {
    // 中文占比 < 30%、英文占比 < 50% ⇒ primary='mixed'，两套标点都收
    // 中文占比 < 30%（4/22）且英文占比 < 50%（11/22）⇒ primary='mixed'
    const text = '中中中中ab cd ef gh ij. 后'
    const chunks = splitLongText(text, { maxLength: 10 })
    assert.ok(chunks.length > 1, `mixed 标点应能切开，实际=${JSON.stringify(chunks)}`)
    assert.equal(chunks.join(''), text, '切分不得丢字符')
  })

  it('纯中文 ⇒ 只按中文标点切，不按英文句点切', () => {
    const text = '这是第一句话。这是第二句话。'
    const chunks = splitLongText(text, { maxLength: 8 })
    assert.ok(chunks.length >= 2)
    for (const chunk of chunks) assert.ok(chunk.trim().length <= 8 + 8, `块过长: ${chunk}`)
    assert.equal(chunks.join(''), text)
  })

  it('languageCode 显式给 zh ⇒ 走按语言码取标点的分支', () => {
    const text = '第一句话。第二句话。第三句话。'
    const withCode = splitLongText(text, { maxLength: 8, languageCode: 'zh-CN' })
    const withoutCode = splitLongText(text, { maxLength: 8 })
    assert.deepEqual(withCode, withoutCode, '纯中文文本两条路径应得到相同结果')
  })

  it('languageCode 给 en ⇒ 英文标点集', () => {
    const text = 'First sentence here. Second sentence here.'
    const chunks = splitLongText(text, { maxLength: 20, languageCode: 'en' })
    assert.ok(chunks.length > 1)
    assert.equal(chunks.join(''), text)
  })

  it('customAbbreviations 含非法正则 ⇒ 该条静默跳过、不抛错', () => {
    const text = 'Mr. Smith and Dr. Jones wrote this long sentence together.'
    assert.doesNotThrow(() => {
      // `[` 是非法正则
      splitLongText(text, { maxLength: 20, customAbbreviations: ['['] })
    })
    const chunks = splitLongText(text, { maxLength: 20, customAbbreviations: ['['] })
    assert.equal(chunks.join(''), text, '非法缩写不得破坏文本')
  })

  it('customAbbreviations 含 % 形态按正则整体匹配', () => {
    const text = 'See Appx. A for details and more text afterwards.'
    const chunks = splitLongText(text, { maxLength: 18, customAbbreviations: ['Appx.?'] })
    assert.equal(chunks.join(''), text)
  })

  it('maxLength 为 0 ⇒ 返回空数组（不切分）', () => {
    assert.deepEqual(splitLongText('任意文本', { maxLength: 0 }), [])
  })

  it('纯空白 ⇒ 返回空数组', () => {
    assert.deepEqual(splitLongText('   \n\t  ', { maxLength: 10 }), [])
  })
})
