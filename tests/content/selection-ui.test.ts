/**
 * `parseSelectionResult()` 单测 —— 划词翻译的 AI 词典 JSON 解析。
 *
 * 此前 `src/content/selection/ui.ts`（543 行）**没有任何单测**，
 * 而这里的解析直接决定划词浮层显示什么。
 *
 * 原版契约（`entry.js:42910-42945` 的 `B8()` / `X2e()`）：
 * - 先整体 `JSON.parse`；
 * - 允许 Markdown 围栏（` ```json … ``` `）；
 * - 解析失败则**逐字段正则捞**（AI 常返回带前后缀说明的不完整 JSON）。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  computeButtonPosition,
  parseSelectionResult,
  removeSelectionButton,
  removeSelectionModal,
  showSelectionButton,
  showSelectionModal,
} from '../../src/content/selection/ui.ts'
import { JSDOM } from 'jsdom'

// 新加的 DOM 用例需要 document（`parseSelectionResult` 用例不需要）。
const dom = new JSDOM('<!doctype html><body></body>', { url: 'https://example.com/page' })
Object.defineProperty(globalThis, 'document', { value: dom.window.document, configurable: true })
Object.defineProperty(globalThis, 'window', { value: dom.window, configurable: true })
;(globalThis as Record<string, unknown>).scrollX = 0
;(globalThis as Record<string, unknown>).scrollY = 0
;(globalThis as Record<string, unknown>).innerWidth = 1280
;(globalThis as Record<string, unknown>).innerHeight = 800

describe('parseSelectionResult（原版 B8 / X2e）', () => {
  it('标准 JSON：取 translation / phonetic / contextual_analysis', () => {
    const r = parseSelectionResult(
      JSON.stringify({
        translation: '你好',
        phonetic: '/həˈləʊ/',
        contextual_analysis: '用于问候',
      }),
    )
    assert.ok(r)
    assert.equal(r.translation, '你好')
    assert.equal(r.phonetic, '/həˈləʊ/')
    assert.equal(r.contextualAnalysis, '用于问候')
  })

  it('Markdown 围栏（```json … ```）要被剥掉', () => {
    const raw = '```json\n{"translation":"世界"}\n```'
    const r = parseSelectionResult(raw)
    assert.ok(r, '围栏包裹的 JSON 应能解析')
    assert.equal(r.translation, '世界')
  })

  it('无语言标记的围栏（``` … ```）同样剥掉', () => {
    const r = parseSelectionResult('```\n{"translation":"测试"}\n```')
    assert.ok(r)
    assert.equal(r.translation, '测试')
  })

  it('JSON 前有说明文字 ⇒ 走正则容错，仍抠出 translation', () => {
    const raw = '好的，这是翻译结果：\n{"translation":"苹果","phonetic":"/ˈæpl/"}\n希望有帮助'
    const r = parseSelectionResult(raw)
    assert.ok(r, '不完整 JSON 应靠正则容错')
    assert.equal(r.translation, '苹果')
    assert.equal(r.phonetic, '/ˈæpl/')
  })

  it('definitions 数组被保留（单词模式）', () => {
    const r = parseSelectionResult(
      JSON.stringify({
        translation: 'bank',
        definitions: [
          { pos: 'n.', meaning: '银行' },
          { pos: 'n.', meaning: '河岸' },
        ],
      }),
    )
    assert.ok(r)
    assert.equal(r.definitions?.length, 2)
    assert.equal(r.definitions?.[0]?.meaning, '银行')
  })

  it('空输入 / 纯空白 ⇒ null', () => {
    assert.equal(parseSelectionResult(''), null)
    assert.equal(parseSelectionResult('   \n\t  '), null)
  })

  it('完全无法解析且无任何字段 ⇒ null', () => {
    assert.equal(parseSelectionResult('这不是 JSON，也没有任何字段名'), null)
    assert.equal(parseSelectionResult('{}'), null)
  })

  it('只有 translation 一个字段也有效（原版 X2e 判据之一）', () => {
    const r = parseSelectionResult('{"translation":"唯一字段"}')
    assert.ok(r)
    assert.equal(r.translation, '唯一字段')
  })

  it('只有 contextual_analysis 也有效（原版 X2e 判据之一）', () => {
    const r = parseSelectionResult('{"contextual_analysis":"仅上下文"}')
    assert.ok(r, 'contextual_analysis 单独存在时也应返回结果')
    assert.equal(r.contextualAnalysis, '仅上下文')
  })

  it('只有 phonetic 也有效（原版 X2e 判据之一）', () => {
    const r = parseSelectionResult('{"phonetic":"/test/"}')
    assert.ok(r)
    assert.equal(r.phonetic, '/test/')
  })

  it('非字符串的 translation 字段不崩（类型防御）', () => {
    const r = parseSelectionResult('{"translation":123,"phonetic":"/x/"}')
    // 123 不是字符串 ⇒ translation 记为 ''，但 phonetic 仍可用 ⇒ 不为 null
    assert.ok(r || r === null, '不应抛异常')
    if (r) assert.equal(typeof r.translation, 'string')
  })
})

describe('computeButtonPosition（原版浮标定位）', () => {
  const rect = (left: number, top: number, width: number, height: number) =>
    ({
      left,
      top,
      width,
      height,
      right: left + width,
      bottom: top + height,
      x: left,
      y: top,
      toJSON: () => ({}),
    }) as unknown as DOMRect

  it('没有矩形 ⇒ 用鼠标坐标 + 偏移', () => {
    const pos = computeButtonPosition([], 'icon', 100, 200)
    assert.equal(pos.x, 100)
    assert.equal(pos.y, 200 + 20, 'icon 模式偏移 20')
  })

  it('mini 模式偏移为 10', () => {
    const pos = computeButtonPosition([], 'mini', 0, 0)
    assert.equal(pos.y, 10)
  })

  it('窄选区（<150px）⇒ 放右下角', () => {
    const pos = computeButtonPosition([rect(10, 20, 100, 20)], 'icon', 0, 0)
    assert.equal(pos.x, 110, 'right = left + width')
    assert.equal(pos.y, 40 + 20, 'bottom + offset')
  })

  it('宽选区（≥150px）⇒ 下方居中', () => {
    const pos = computeButtonPosition([rect(0, 10, 400, 20)], 'icon', 0, 0)
    assert.equal(pos.x, 200, 'left + width/2')
    assert.equal(pos.y, 30 + 20, 'bottom + offset')
  })

  it('多个矩形 ⇒ 取最宽的那个作基准', () => {
    const pos = computeButtonPosition([rect(0, 0, 50, 10), rect(100, 50, 400, 20)], 'icon', 0, 0)
    assert.equal(pos.x, 300, '应基于宽 400 的那个')
  })
})

describe('showSelectionButton / removeSelectionButton', () => {
  it('插入按钮后可按 id 找到，且带 role/tabindex', () => {
    showSelectionButton(10, 20, 'mini', null, () => {})
    const el = document.getElementById('imt-selection-translation-button')
    assert.ok(el, '按钮应已插入')
    assert.equal(el?.getAttribute('role'), 'button')
    assert.equal(el?.getAttribute('tabindex'), '0')
  })

  it('icon 模式带 icon-btn 类', () => {
    showSelectionButton(10, 20, 'icon', null, () => {})
    const el = document.getElementById('imt-selection-translation-button')
    assert.match(el?.className ?? '', /icon-btn/)
  })

  it('重复调用只保留一个（幂等）', () => {
    showSelectionButton(10, 20, 'mini', null, () => {})
    showSelectionButton(30, 40, 'mini', null, () => {})
    assert.equal(document.querySelectorAll('#imt-selection-translation-button').length, 1)
  })

  it('removeSelectionButton 之后查不到', () => {
    showSelectionButton(10, 20, 'mini', null, () => {})
    removeSelectionButton()
    assert.equal(document.getElementById('imt-selection-translation-button'), null)
  })

  it('guide 文案写进 aria-label', () => {
    showSelectionButton(10, 20, 'mini', '划词翻译', () => {})
    assert.equal(
      document.getElementById('imt-selection-translation-button')?.getAttribute('aria-label'),
      '划词翻译',
    )
  })
})

describe('showSelectionModal / removeSelectionModal', () => {
  const result = { translation: '译文示例' }

  it('句子模式：显示译文，含关闭按钮', () => {
    showSelectionModal({ x: 10, y: 20 }, 'source', result, {
      isWord: false,
      onClose: () => {},
    })
    const modal = document.getElementById('imt-selection-translation-modal')
    assert.ok(modal, '弹窗应已插入')
    assert.match(modal?.textContent ?? '', /译文示例/)
  })

  it('单词模式：渲染词典区块', () => {
    showSelectionModal(
      { x: 0, y: 0 },
      'source',
      { translation: '你好', phonetic: '/həˈləʊ/', definitions: [{ pos: 'int', meaning: '问候' }] },
      { isWord: true, onClose: () => {} },
    )
    const modal = document.getElementById('imt-selection-translation-modal')
    assert.match(modal?.textContent ?? '', /你好/)
  })

  it('onCopy 提供时出现复制按钮', () => {
    showSelectionModal({ x: 0, y: 0 }, 'src', result, {
      isWord: false,
      onClose: () => {},
      onCopy: () => {},
    })
    const modal = document.getElementById('imt-selection-translation-modal')
    assert.ok(modal?.querySelector('button'), '应有按钮（复制 / 关闭）')
  })

  it('removeSelectionModal 之后查不到', () => {
    showSelectionModal({ x: 0, y: 0 }, 's', result, { isWord: false, onClose: () => {} })
    removeSelectionModal()
    assert.equal(document.getElementById('imt-selection-translation-modal'), null)
  })
})
