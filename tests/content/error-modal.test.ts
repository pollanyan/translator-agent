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
import {
  ERROR_MODAL_TEXT,
  closeErrorModal,
  loadErrorModalLocale,
  modalText,
  showErrorModal,
} from '../../src/content/error-modal.ts'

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
    const root = doc.getElementById('immersive-translate-modal-root')
    assert.ok(root, '应有 #immersive-translate-modal-root')
    assert.equal(root.getAttribute('translate'), 'no')
    assert.equal(root.style.zIndex, '2147483647')
    assert.equal(root.style.all, 'initial')
    assert.ok(root.shadowRoot, '必须用 attachShadow（隔离页面样式）')
  })

  test('已有 root ⇒ 不重复开（原版 CW() 判断）', () => {
    assert.equal(showErrorModal({ doc }), true)
    assert.equal(showErrorModal({ doc }), false, '第二次应返回 false')
    assert.equal(doc.querySelectorAll('#immersive-translate-modal-root').length, 1)
  })

  test('结构完整：close / title / body / footer(action)', () => {
    showErrorModal({ doc, title: 'T', message: 'M' })
    const sr = doc.getElementById('immersive-translate-modal-root')!.shadowRoot!
    assert.ok(sr.querySelector('.immersive-translate-close'), '应有 × 关闭按钮')
    assert.equal(sr.querySelector('.immersive-translate-modal-title')?.textContent, 'T')
    assert.match(sr.querySelector('.immersive-translate-modal-body')?.textContent ?? '', /M/)
    assert.ok(sr.querySelector('.immersive-translate-btn'), '应有主按钮')
  })

  // 原版 `hEe()` 层级：`modal` > `modal-content` > close/title/body/footer。
  // 中间层 `modal-content` 承载 width:350px / padding:40px 24px 24px / border-radius:12。
  test('层级：modal > modal-content > close/title/body/footer（原版 hEe）', () => {
    showErrorModal({ doc, title: 'T', message: 'M' })
    const sr = doc.getElementById('immersive-translate-modal-root')!.shadowRoot!
    const modal = sr.querySelector('.immersive-translate-modal')
    assert.ok(modal, '应有 .immersive-translate-modal')
    const content = modal!.querySelector('.immersive-translate-modal-content')
    assert.ok(content, 'modal 内应有 .immersive-translate-modal-content')
    for (const cls of [
      'immersive-translate-close',
      'immersive-translate-modal-title',
      'immersive-translate-modal-body',
      'immersive-translate-modal-footer',
    ]) {
      assert.ok(content!.querySelector(`.${cls}`), `${cls} 应在 modal-content 内`)
    }
  })

  test('缺省文案 = 原版 networkError / unknownError / retryAllButton', () => {
    showErrorModal({ doc })
    const sr = doc.getElementById('immersive-translate-modal-root')!.shadowRoot!
    assert.equal(
      sr.querySelector('.immersive-translate-modal-title')?.textContent,
      ERROR_MODAL_TEXT.networkError,
    )
    assert.match(sr.querySelector('.immersive-translate-modal-body')?.textContent ?? '', /翻译服务/)
    assert.equal(
      sr.querySelector('.immersive-translate-btn')?.textContent,
      ERROR_MODAL_TEXT.retryAllButton,
    )
  })

  test('body 内容被转义（防 XSS，替代原版 DOMPurify）', () => {
    showErrorModal({ doc, message: '<img src=x onerror=alert(1)>' })
    const sr = doc.getElementById('immersive-translate-modal-root')!.shadowRoot!
    const bodyEl = sr.querySelector('.immersive-translate-modal-body')!
    assert.equal(bodyEl.querySelector('img'), null, '不得插入真实 <img>')
    assert.match(bodyEl.textContent ?? '', /<img src=x/, '原文应作为**文本**显示')
  })

  test('点 × ⇒ 关闭并回调 close_button', () => {
    const reasons: string[] = []
    showErrorModal({ doc, onClose: (r) => reasons.push(r) })
    const sr = doc.getElementById('immersive-translate-modal-root')!.shadowRoot!
    ;(sr.querySelector('.immersive-translate-close') as HTMLElement).click()
    assert.equal(doc.getElementById('immersive-translate-modal-root'), null, 'root 应被移除')
    assert.deepEqual(reasons, ['close_button'])
  })

  test('点主按钮 ⇒ 先调 onAction 再关闭（primary_action）', () => {
    const log: string[] = []
    showErrorModal({
      doc,
      onAction: () => log.push('action'),
      onClose: (r) => log.push(`close:${r}`),
    })
    const sr = doc.getElementById('immersive-translate-modal-root')!.shadowRoot!
    ;(sr.querySelector('.immersive-translate-btn') as HTMLElement).click()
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

describe('弹窗文案跟随界面语言（F-263）', () => {
  test('未载入 locale 时用中文回退（与改动前一致）', () => {
    assert.equal(modalText('networkError'), '翻译服务或网络出现问题')
    assert.equal(modalText('retryAllButton'), '重试全部错误段落')
  })

  test('载入 en 后标题 / 按钮变英文', async () => {
    const g = globalThis as unknown as { chrome?: unknown; fetch?: unknown }
    const prevChrome = g.chrome
    const prevFetch = g.fetch
    g.chrome = {
      runtime: { getURL: (p: string) => `chrome-extension://x/${p}` },
    }
    g.fetch = async (url: string) => ({
      json: async () => {
        assert.ok(url.includes('_locales/en/messages.json'), url)
        return {
          networkError: { message: 'Translation service or network problem' },
          retryAllButton: { message: 'Retry All' },
          'settingsV2.common.close': { message: 'Close' },
        }
      },
    })
    try {
      await loadErrorModalLocale('en')
      assert.equal(modalText('networkError'), 'Translation service or network problem')
      assert.equal(modalText('retryAllButton'), 'Retry All')
      assert.equal(modalText('close'), 'Close')
    } finally {
      g.chrome = prevChrome
      g.fetch = prevFetch
    }
  })

  test('zh-TW 走 zh_TW 目录（连字符转下划线）', async () => {
    const g = globalThis as unknown as { chrome?: unknown; fetch?: unknown }
    const prevChrome = g.chrome
    const prevFetch = g.fetch
    let seen = ''
    g.chrome = { runtime: { getURL: (p: string) => `chrome-extension://x/${p}` } }
    g.fetch = async (url: string) => {
      seen = url
      return { json: async () => ({ networkError: { message: '翻譯服務或網路問題' } }) }
    }
    try {
      await loadErrorModalLocale('zh-TW')
      assert.ok(seen.includes('_locales/zh_TW/messages.json'), seen)
      assert.equal(modalText('networkError'), '翻譯服務或網路問題')
    } finally {
      g.chrome = prevChrome
      g.fetch = prevFetch
    }
  })

  test('fetch 失败时保持既有值，不抛错', async () => {
    const g = globalThis as unknown as { chrome?: unknown; fetch?: unknown }
    const prevChrome = g.chrome
    const prevFetch = g.fetch
    g.chrome = { runtime: { getURL: (p: string) => `chrome-extension://x/${p}` } }
    g.fetch = async () => {
      throw new Error('network down')
    }
    try {
      await loadErrorModalLocale('de')
      // 不清空 —— 沿用上一次成功的值（此处是上一条用例留下的 zh-TW 文案）
      assert.ok(modalText('networkError').length > 0)
    } finally {
      g.chrome = prevChrome
      g.fetch = prevFetch
    }
  })

  test('无 chrome.runtime.getURL 时直接返回（单测 / jsdom 安全）', async () => {
    const g = globalThis as unknown as { chrome?: unknown }
    const prevChrome = g.chrome
    g.chrome = undefined
    try {
      await loadErrorModalLocale('en')
    } finally {
      g.chrome = prevChrome
    }
  })
})
