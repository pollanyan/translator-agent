/**
 * popup「当前网站翻译设置」—— 不可翻译 URL 的整行隐藏（v0.0.50 · F-064）。
 *
 * 原版 `yi()`（popup.js:93263-93275）：协议必须是 http/https/file/data，
 * 且不能是 PDF（`x0()`：pathname 以 .pdf 结尾）、不能是扩展商店页
 * ⇒ `De = currentUrl && yi(currentUrl)` 为假时，More 抽屉**不渲染**这一行
 * （popup.js:93947）。
 *
 * popup 入口模块在每个进程里只加载一次 ⇒ 需要不同的 active tab URL 时，
 * 必须拆成独立测试文件（Node 覆盖率对同名模块按 URL 合并，跨进程才合并得上）。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

const byId = (id: string) => document.getElementById(id) as HTMLElement

before(async () => {
  installed = installChromeMock({
    tabs: [{ id: 7, url: 'https://example.com/doc.pdf' }],
    sendMessage: (message: unknown) => {
      const msg = message as { type: string }
      switch (msg.type) {
        case 'services:list':
          return { ok: true, data: { services: [{ id: 'bing', name: '微软翻译', group: 'free' }] } }
        case 'config:get':
          return { ok: true, data: { value: { translationService: 'bing' } } }
        case 'status:query':
          return {
            ok: true,
            data: { translated: false, mode: 'dual', translatedCount: 0, running: false },
          }
        default:
          return { ok: true, data: {} }
      }
    },
    tabsSendMessage: async () => undefined,
  })
  dom = installDom('popup.html')
  await import('../../src/ui/popup/index.ts')
  await flush(10)
})

after(() => {
  dom.restore()
  installed.restore()
})

describe('popup：当前网站翻译设置（不可翻译 URL 隐藏整行）', () => {
  it('PDF 页面上不显示「当前网站翻译设置」', async () => {
    byId('open-more').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(8)
    assert.equal(byId('site-translate-setting').hidden, true, 'PDF 页面不可翻译 ⇒ 原版不渲染该行')
    // 抽屉本身仍要能打开（其它行照常）
    assert.equal(byId('more-drawer').hidden, false)
  })
})
