/**
 * in-place 归属标记的「成对添加 / 成对移除」回归测试。
 *
 * 2026-11-08 代码审查发现的真 bug：
 * `applyInPlaceDecorations()` 给公共祖先同时加
 * `data-imt-translation-only` 与 `data-imt-agent`，
 * 但 `restoreParagraph()` 只删了前者。scanner 的 `isOwnTranslation()`
 * 两者都认 ⇒ 切换模式 / 重新翻译后，该容器被永久判为「自有译文」，
 * `skipOwnTranslations: true` 的动态重扫会整段跳过（漏译）。
 *
 * 证据：`src/content/scanner.ts` @409 `isOwnTranslation()`、
 * `src/content/index.ts` 的 `applyInPlaceDecorations()` / `restoreParagraph()`。
 */

import assert from 'node:assert/strict'
import { describe, it, beforeEach } from 'node:test'
import { JSDOM } from 'jsdom'

import {
  applyInPlaceOwnMarks,
  restoreInPlaceOwnMarks,
} from '../../src/content/in-place.ts'
import { scanParagraphs } from '../../src/content/scanner.ts'
import { AGENT_MARK_ATTR, TRANSLATION_ONLY_ATTR } from '../../src/shared/constants.ts'

let dom: JSDOM

const LONG_TEXT =
  'This is a rather long paragraph with enough words to be translated properly by the scanner.'

beforeEach(() => {
  dom = new JSDOM('<!doctype html><html><body></body></html>')
  globalThis.document = dom.window.document as never
  globalThis.Node = dom.window.Node as never
  globalThis.Element = dom.window.Element as never
  globalThis.HTMLElement = dom.window.HTMLElement as never
})

function container(): Element {
  const p = dom.window.document.createElement('p')
  p.textContent = LONG_TEXT
  dom.window.document.body.appendChild(p)
  return p
}

/** 动态重扫用的扫描选项（`skipOwnTranslations: true` 是关键）。 */
function scanOptions() {
  return {
    root: dom.window.document.body,
    blockMinWordCount: 4,
    blockMinTextCount: 24,
    paragraphMinTextCount: 2,
    paragraphMinWordCount: 1,
    blockSelectors: ['p', 'div', 'td'],
    extraBlockSelectors: [],
    atomicBlockSelectors: [],
    excludeSelectors: [],
    excludeTags: [],
    excludeSelectorsRegexes: {},
    stayOriginalSelectors: [],
    selectors: [],
    allBlockTags: [],
    inlineTags: [],
    skipOwnTranslations: true,
  }
}

const paragraphCount = (): number => scanParagraphs(scanOptions()).paragraphs.length

describe('in-place 归属标记对称性', () => {
  it('两个标记成对添加', () => {
    const el = container()
    applyInPlaceOwnMarks(el)
    assert.equal(el.hasAttribute(TRANSLATION_ONLY_ATTR), true)
    assert.equal(el.hasAttribute(AGENT_MARK_ATTR), true)
  })

  it('两个标记成对移除（回归：此前只删 TRANSLATION_ONLY_ATTR）', () => {
    const el = container()
    applyInPlaceOwnMarks(el)
    restoreInPlaceOwnMarks(el)
    assert.equal(el.hasAttribute(TRANSLATION_ONLY_ATTR), false)
    assert.equal(el.hasAttribute(AGENT_MARK_ATTR), false, 'AGENT_MARK_ATTR 必须一并清掉')
  })

  it('端到端：装饰 → 扫描跳过 → 还原 → 扫描恢复', () => {
    const el = container()
    assert.equal(paragraphCount(), 1, '初始应扫到 1 段')

    applyInPlaceOwnMarks(el)
    assert.equal(paragraphCount(), 0, '装饰态不应被当成原文重扫')

    restoreInPlaceOwnMarks(el)
    assert.equal(paragraphCount(), 1, '还原后必须能重新翻译（残留标记会让这里为 0）')
  })

  it('模拟旧实现：只删一个标记 ⇒ 段落被永久跳过', () => {
    const el = container()
    applyInPlaceOwnMarks(el)
    el.removeAttribute(TRANSLATION_ONLY_ATTR) // 旧 restoreParagraph 的行为
    assert.equal(el.hasAttribute(AGENT_MARK_ATTR), true)
    assert.equal(paragraphCount(), 0, '这正是被修复的 bug')

    el.removeAttribute(AGENT_MARK_ATTR)
    assert.equal(paragraphCount(), 1)
  })
})
