/**
 * 扩展上下文失效（Extension context invalidated）处理单测。
 *
 * 证据：原版 `popup.js:4442 handleContextInvalidatedError` —— 标题为空、
 * 正文「插件上下文失效请刷新页面重试」、主按钮「刷新页面」。
 */

import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import { JSDOM } from 'jsdom'

import {
  handleExtensionContextInvalidated,
  isExtensionContextAlive,
  isExtensionContextInvalidatedError,
  resetExtensionContextInvalidatedState,
  setExtensionContextInvalidatedCleanup,
} from '../../src/content/extension-context.ts'

let dom: JSDOM
let doc: Document

beforeEach(() => {
  dom = new JSDOM('<!doctype html><html><body></body></html>')
  doc = dom.window.document
  resetExtensionContextInvalidatedState()
})

describe('extension-context', () => {
  it('识别 Extension context invalidated 错误（Error 与字符串）', () => {
    assert.equal(
      isExtensionContextInvalidatedError(new Error('Extension context invalidated.')),
      true,
    )
    assert.equal(isExtensionContextInvalidatedError('Extension context invalidated.'), true)
    assert.equal(
      isExtensionContextInvalidatedError(new Error('Receiving end does not exist.')),
      false,
    )
    assert.equal(isExtensionContextInvalidatedError(null), false)
  })

  it('isExtensionContextAlive 取决于 chrome.runtime.id', () => {
    const previous = (globalThis as Record<string, unknown>).chrome
    try {
      ;(globalThis as Record<string, unknown>).chrome = { runtime: { id: 'alive' } }
      assert.equal(isExtensionContextAlive(), true)
      ;(globalThis as Record<string, unknown>).chrome = { runtime: { id: undefined } }
      assert.equal(isExtensionContextAlive(), false)
      delete (globalThis as Record<string, unknown>).chrome
      assert.equal(isExtensionContextAlive(), false)
    } finally {
      if (previous === undefined) delete (globalThis as Record<string, unknown>).chrome
      else (globalThis as Record<string, unknown>).chrome = previous
    }
  })

  it('document 不存在时不抛错（异步初始化收尾 / 单测环境）', () => {
    let cleaned = 0
    setExtensionContextInvalidatedCleanup(() => {
      cleaned++
    })
    const previous = (globalThis as Record<string, unknown>).document
    try {
      delete (globalThis as Record<string, unknown>).document
      assert.equal(handleExtensionContextInvalidated(), true)
      assert.equal(cleaned, 1)
    } finally {
      if (previous !== undefined) (globalThis as Record<string, unknown>).document = previous
    }
  })

  it('失效时先清理监听，再弹「刷新页面」提示；重复调用幂等', () => {
    let cleaned = 0
    setExtensionContextInvalidatedCleanup(() => {
      cleaned++
    })
    assert.equal(handleExtensionContextInvalidated(doc), true)
    assert.equal(cleaned, 1, '应先执行清理回调')
    const root = doc.getElementById('immersive-translate-modal-root')
    assert.ok(root, '应弹出错误弹窗')
    const sr = root!.shadowRoot!
    assert.equal(sr.querySelector('.immersive-translate-modal-title')?.textContent, '')
    assert.match(
      sr.querySelector('.immersive-translate-modal-body')?.textContent ?? '',
      /插件上下文失效请刷新页面重试/,
    )
    assert.equal(sr.querySelector('.immersive-translate-btn')?.textContent, '刷新页面')

    assert.equal(handleExtensionContextInvalidated(doc), false, '第二次调用应幂等返回 false')
    assert.equal(cleaned, 1, '清理回调不应重复执行')
    assert.equal(doc.querySelectorAll('#immersive-translate-modal-root').length, 1)
  })
})
