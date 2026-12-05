/**
 * 内联错误元素 —— 原版 `Uye()` 的结构契约
 * （`content_main/entry.js`，`immersive-translate-error`）。
 *
 * 原版结构：
 * ```
 * font.immersive-translate-error.notranslate
 *   └ font.immersive-translate-error-wrapper
 *       ├ font.immersive-translate-clickable-button   ← 重试（onClick 发 retryFailedParagraphs）
 *       └ font.immersive-translate-help-button        ← 错误原因
 * ```
 * 文案：`error.retry` = 重试、`error.reason` = 错误原因、
 *       `errorTooltipTitle` = 点击查看错误原因。
 */

import { test, describe, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import {
  INLINE_ERROR_CLASS,
  INLINE_ERROR_TEXT,
  createInlineError,
} from '../../src/content/error-inline.ts'

let dom: JSDOM
let doc: Document

beforeEach(() => {
  dom = new JSDOM('<!doctype html><html><body></body></html>')
  doc = dom.window.document
})

describe('createInlineError（原版 Uye() 结构）', () => {
  test('根元素带固定类名 + notranslate（防止被自己的翻译层处理）', () => {
    const el = createInlineError({ message: 'x', doc })
    assert.ok(el.classList.contains(INLINE_ERROR_CLASS))
    assert.ok(el.classList.contains('notranslate'), '必须 notranslate')
    assert.equal(el.getAttribute('data-imt-inline-error'), '1')
  })

  test('原版两段文案：重试 / 错误原因', () => {
    const el = createInlineError({ message: 'x', doc })
    const retry = el.querySelector('.imt-error-retry')!
    const reason = el.querySelector('.imt-error-reason')!
    assert.equal(retry.textContent, INLINE_ERROR_TEXT.retry)
    assert.equal(reason.textContent, INLINE_ERROR_TEXT.reason)
  })

  test('tooltip 是「点击查看错误原因: <message>」（原版 `errorTooltipTitle` 拼接）', () => {
    const el = createInlineError({ message: '网络超时', doc })
    assert.equal(el.title, `${INLINE_ERROR_TEXT.tooltipTitle}: 网络超时`)
  })

  test('点「重试」⇒ 触发 onRetry（原版发 retryFailedParagraphs）', () => {
    let calls = 0
    const el = createInlineError({ message: 'x', doc, onRetry: () => calls++ })
    ;(el.querySelector('.imt-error-retry') as HTMLElement).click()
    assert.equal(calls, 1)
  })

  test('「重试」键盘可达（Enter / Space）', () => {
    let calls = 0
    const el = createInlineError({ message: 'x', doc, onRetry: () => calls++ })
    const retry = el.querySelector('.imt-error-retry') as HTMLElement
    assert.equal(retry.getAttribute('role'), 'button')
    assert.equal(retry.getAttribute('tabindex'), '0')
    retry.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    retry.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: ' ', bubbles: true }))
    assert.equal(calls, 2)
  })

  test('点「错误原因」⇒ 展开/收起详情（默认收起）', () => {
    const el = createInlineError({ message: '详细原因', doc })
    const detail = el.querySelector('.imt-error-detail') as HTMLElement
    const reason = el.querySelector('.imt-error-reason') as HTMLElement
    assert.equal(detail.hidden, true, '默认收起')
    assert.equal(detail.textContent, '详细原因')
    reason.click()
    assert.equal(detail.hidden, false, '点一次展开')
    assert.equal(reason.getAttribute('aria-expanded'), 'true')
    reason.click()
    assert.equal(detail.hidden, true, '再点收起')
    assert.equal(reason.getAttribute('aria-expanded'), 'false')
  })

  test('不再抛错：message 为空也能创建', () => {
    assert.doesNotThrow(() => createInlineError({ message: '', doc }))
  })
})
