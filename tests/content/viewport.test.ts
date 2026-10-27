/**
 * 首屏优先排序的单元测试。
 *
 * 口径：docs/DESIGN.md §12.9（首屏优先）
 * 证据：recovery/original-default-config.json → `immediateTranslationScrollLimitScreens`（= 1）
 */

import assert from 'node:assert/strict'
import { describe, it, beforeEach } from 'node:test'
import { JSDOM } from 'jsdom'

import { orderByViewport } from '../../src/content/viewport.ts'
import type { Paragraph } from '../../src/content/scanner.ts'

let dom: JSDOM

beforeEach(() => {
  dom = new JSDOM('<!doctype html><html><body></body></html>')
  globalThis.document = dom.window.document as never
  globalThis.window = dom.window as never
  globalThis.Node = dom.window.Node as never
  globalThis.Element = dom.window.Element as never
})

/** 造一个只用来排序的段落。 */
function fakeParagraph(id: number, top: number, bottom: number): Paragraph {
  const element = document.createElement('p')
  document.body.appendChild(element)
  element.getBoundingClientRect = () =>
    ({ top, bottom, left: 0, right: 0, width: 0, height: 0, x: 0, y: 0, toJSON: () => ({}) }) as never
  return {
    id,
    text: `段落 ${id}`,
    inline: false,
    kind: 'block',
    nodes: [],
    parts: [],
    container: element,
  }
}

describe('orderByViewport', () => {
  it('视口内的段落排在前面', () => {
    const far = fakeParagraph(1, 5000, 5100)
    const near = fakeParagraph(2, 100, 200)
    const ordered = orderByViewport([far, near], 1)
    assert.deepEqual(
      ordered.map((p) => p.id),
      [2, 1],
    )
  })

  it('视口高度为 0（无 window）时保持原顺序', () => {
    const a = fakeParagraph(1, 0, 10)
    const b = fakeParagraph(2, 0, 10)
    const ordered = orderByViewport([a, b], 1)
    assert.deepEqual(
      ordered.map((p) => p.id),
      [1, 2],
    )
  })
})
