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
  inlineText,
  loadInlineErrorLocale,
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
    // 原版三层：error > error-wrapper > 按钮；中间层承载 inject.css 的定位/间距/字号
    const wrap = el.querySelector('.immersive-translate-error-wrapper')
    assert.ok(wrap, '应有 immersive-translate-error-wrapper 中间层')
    assert.ok(wrap!.querySelector('.immersive-translate-clickable-button'), '重试按钮在 wrapper 内')
    assert.ok(el.classList.contains('notranslate'), '必须 notranslate')
    assert.equal(el.getAttribute('data-imt-inline-error'), '1')
  })

  test('原版两段文案：重试 / 错误原因', () => {
    const el = createInlineError({ message: 'x', doc })
    const retry = el.querySelector('.immersive-translate-clickable-button')!
    const reason = el.querySelector('.immersive-translate-help-button')!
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
    ;(el.querySelector('.immersive-translate-clickable-button') as HTMLElement).click()
    assert.equal(calls, 1)
  })

  test('「重试」键盘可达（Enter / Space）', () => {
    let calls = 0
    const el = createInlineError({ message: 'x', doc, onRetry: () => calls++ })
    const retry = el.querySelector('.immersive-translate-clickable-button') as HTMLElement
    assert.equal(retry.getAttribute('role'), 'button')
    assert.equal(retry.getAttribute('tabindex'), '0')
    retry.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    retry.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: ' ', bubbles: true }))
    assert.equal(calls, 2)
  })

  test('点「错误原因」⇒ 展开/收起详情（默认收起）', () => {
    const el = createInlineError({ message: '详细原因', doc })
    const detail = el.querySelector('.immersive-translate-error-detail') as HTMLElement
    const reason = el.querySelector('.immersive-translate-help-button') as HTMLElement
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

describe('内联错误文案（loadInlineErrorLocale / inlineText）', () => {
  test('未载入时回退内置中文文案', () => {
    assert.equal(inlineText('retry'), INLINE_ERROR_TEXT.retry)
    assert.equal(inlineText('reason'), INLINE_ERROR_TEXT.reason)
  })

  test('loadInlineErrorLocale 无对应语言包时不报错，仍回退中文', async () => {
    await loadInlineErrorLocale('xx-NOT-EXIST')
    assert.equal(inlineText('retry'), INLINE_ERROR_TEXT.retry)
  })

  test('loadInlineErrorLocale 对默认语言（zh-CN）幂等', async () => {
    await loadInlineErrorLocale('zh-CN')
    await loadInlineErrorLocale('zh-CN')
    assert.equal(typeof inlineText('retry'), 'string')
    assert.ok(inlineText('retry').length > 0)
  })
})

describe('错误原因按钮的键盘可达性', () => {
  /** 找到结构里的「错误原因」按钮（`INLINE_ERROR_TEXT.reason` 的文本载体）。 */
  function reasonButton(root: HTMLElement): Element | null {
    return (
      root.querySelector(`[title*="${INLINE_ERROR_TEXT.tooltipTitle}"]`) ??
      [...root.querySelectorAll('*')].find(
        (el) => (el.textContent ?? '').trim() === INLINE_ERROR_TEXT.reason,
      ) ??
      null
    )
  }

  test('点击「错误原因」切换展开/收起', () => {
    const el = createInlineError({ message: 'boom', doc })
    const reason = reasonButton(el)
    assert.ok(reason, '应能找到错误原因按钮')
    const before = reason.getAttribute('aria-expanded')
    reason.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    assert.notEqual(reason.getAttribute('aria-expanded'), before, '点击后 aria-expanded 应翻转')
  })

  test('Enter 键切换展开/收起（键盘可达）', () => {
    const el = createInlineError({ message: 'boom', doc })
    const reason = reasonButton(el)
    assert.ok(reason)
    const before = reason.getAttribute('aria-expanded')
    const event = new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })
    reason.dispatchEvent(event)
    assert.notEqual(reason.getAttribute('aria-expanded'), before, 'Enter 应触发切换')
  })

  test('Space 键切换展开/收起', () => {
    const el = createInlineError({ message: 'boom', doc })
    const reason = reasonButton(el)
    assert.ok(reason)
    const before = reason.getAttribute('aria-expanded')
    reason.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: ' ', bubbles: true }))
    assert.notEqual(reason.getAttribute('aria-expanded'), before, 'Space 应触发切换')
  })

  test('其它按键不切换', () => {
    const el = createInlineError({ message: 'boom', doc })
    const reason = reasonButton(el)
    assert.ok(reason)
    const before = reason.getAttribute('aria-expanded')
    reason.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'a', bubbles: true }))
    assert.equal(reason.getAttribute('aria-expanded'), before, '普通字母键不应切换')
  })
})
