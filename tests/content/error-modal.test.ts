/**
 * 错误弹窗 —— 原版 `hEe()` 的结构契约（`content_main/entry.js:88911`）。
 *
 * 关键行为（全部逐字对着原版）：
 * 1. 已存在同名 root ⇒ **不重复开**（原版 `if (CW()) return false`）
 * 2. `attachShadow({mode:'open'})` 隔离（原版同样用 Shadow DOM）
 * 3. `style.all='initial'` + `zIndex='2147483647'` + `translate="no"`
 * 4. 结构：content > close(×) + title + body + footer(action)
 * 5. 点遮罩关闭 —— `setTimeout(...,100)` **之后**才挂监听（防误触）
 * 6. body 内容必须**转义**（原版用 DOMPurify 消毒）
 */

import { test, describe, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { ERROR_MODAL_TEXT, closeErrorModal, showErrorModal } from '../../src/content/error-modal.ts'

let dom: JSDOM
let doc: Document

beforeEach(() => {
  dom = new JSDOM('<!doctype html><html><body></body></html>')
  doc = dom.window.document
})

describe('showErrorModal（原版 hEe() 结构）', () => {
  test('创建 Shadow DOM root，带原版的三条关键样式属性', () => {
    const opened = showErrorModal({ doc })
    assert.equal(opened, true)
    const root = doc.getElementById('imt-modal-root')
    assert.ok(root, '应有 #imt-modal-root')
    assert.equal(root.getAttribute('translate'), 'no')
    assert.equal(root.style.zIndex, '2147483647')
    assert.equal(root.style.all, 'initial')
    assert.ok(root.shadowRoot, '必须用 attachShadow（隔离页面样式）')
  })

  test('已有 root ⇒ 不重复开（原版 CW() 判断）', () => {
    assert.equal(showErrorModal({ doc }), true)
    assert.equal(showErrorModal({ doc }), false, '第二次应返回 false')
    assert.equal(doc.querySelectorAll('#imt-modal-root').length, 1)
  })

  test('结构完整：close / title / body / footer(action)', () => {
    showErrorModal({ doc, title: 'T', message: 'M' })
    const sr = doc.getElementById('imt-modal-root')!.shadowRoot!
    assert.ok(sr.querySelector('.imt-modal-close'), '应有 × 关闭按钮')
    assert.equal(sr.querySelector('.imt-modal-title')?.textContent, 'T')
    assert.match(sr.querySelector('.imt-modal-body')?.textContent ?? '', /M/)
    assert.ok(sr.querySelector('.imt-modal-action'), '应有主按钮')
  })

  test('缺省文案 = 原版 networkError / unknownError / retryAllButton', () => {
    showErrorModal({ doc })
    const sr = doc.getElementById('imt-modal-root')!.shadowRoot!
    assert.equal(sr.querySelector('.imt-modal-title')?.textContent, ERROR_MODAL_TEXT.networkError)
    assert.match(sr.querySelector('.imt-modal-body')?.textContent ?? '', /翻译服务/)
    assert.equal(
      sr.querySelector('.imt-modal-action')?.textContent,
      ERROR_MODAL_TEXT.retryAllButton,
    )
  })

  test('body 内容被转义（防 XSS，替代原版 DOMPurify）', () => {
    showErrorModal({ doc, message: '<img src=x onerror=alert(1)>' })
    const sr = doc.getElementById('imt-modal-root')!.shadowRoot!
    const bodyEl = sr.querySelector('.imt-modal-body')!
    assert.equal(bodyEl.querySelector('img'), null, '不得插入真实 <img>')
    assert.match(bodyEl.textContent ?? '', /<img src=x/, '原文应作为**文本**显示')
  })

  test('点 × ⇒ 关闭并回调 close_button', () => {
    const reasons: string[] = []
    showErrorModal({ doc, onClose: (r) => reasons.push(r) })
    const sr = doc.getElementById('imt-modal-root')!.shadowRoot!
    ;(sr.querySelector('.imt-modal-close') as HTMLElement).click()
    assert.equal(doc.getElementById('imt-modal-root'), null, 'root 应被移除')
    assert.deepEqual(reasons, ['close_button'])
  })

  test('点主按钮 ⇒ 先调 onAction 再关闭（primary_action）', () => {
    const log: string[] = []
    showErrorModal({
      doc,
      onAction: () => log.push('action'),
      onClose: (r) => log.push(`close:${r}`),
    })
    const sr = doc.getElementById('imt-modal-root')!.shadowRoot!
    ;(sr.querySelector('.imt-modal-action') as HTMLElement).click()
    assert.deepEqual(log, ['action', 'close:primary_action'])
  })
})

describe('closeErrorModal（原版 PS()）', () => {
  test('无 root 时是空操作（不抛错）', () => {
    assert.doesNotThrow(() => closeErrorModal(doc))
  })

  test('programmatic 关闭回调', () => {
    const reasons: string[] = []
    showErrorModal({ doc, onClose: (r) => reasons.push(r) })
    closeErrorModal(doc)
    assert.deepEqual(reasons, ['programmatic'])
  })
})
