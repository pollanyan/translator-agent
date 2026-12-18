/**
 * popup 入口：**「当前页面能不能翻译」的分类**分支覆盖。
 *
 * 对齐原版 v1.35.4 的 `zF()`（popup.js:105529-105545）与
 * `gt()`（popup.js:105915-105956）：原版在翻译失败时按**六个分类**给出
 * **各自的提示**并禁用主按钮，而不是笼统报「网络错误」：
 *
 * | 分类 | 触发条件 | 原版文案键 |
 * | :- | :- | :- |
 * | `local-file` | `file:` 协议 | `noPermissionForLocalFile` |
 * | `extension-page` | 扩展自身页面 | （静默禁用） |
 * | `restricted-page` | 协议/PDF/扩展商店页 | `noPermissionForThisPage` |
 * | `extension-disabled` | 扩展被停用 | `popup.extensionDisabled` |
 * | `site-disabled` | 命中 `userBlockUrls` | `popup.siteDisabled` |
 * | `reload-page` | content 没注入 | `reloadCurrentPage` |
 *
 * ⚠️ 本文件**每个用例一套 URL**（popup 在 init 时只解析一次当前标签页），
 * 所以按「一个 URL 一个文件」拆分 ⇒ 这里覆盖 URL 类，
 * 依赖运行时状态的（contentReady / translate 失败）放在 `popup-entry.test.ts`。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

const sentTypes: string[] = []

/**
 * 模拟一个「当前标签页 = 指定 URL」的 popup 实例。
 *
 * ⚠️ popup 的 `resolveTab()` 只在 init 时跑一次 ⇒ 每个 URL 必须重新加载入口。
 */
async function loadPopupWithUrl(url: string): Promise<void> {
  installed = installChromeMock({
    tabs: [{ id: 1, url }],
    sendMessage: (message: unknown) => {
      const msg = message as { type: string }
      sentTypes.push(msg.type)
      switch (msg.type) {
        case 'services:list':
          return { ok: true, data: { services: [{ id: 'bing' }] } }
        case 'config:get':
          return { ok: true, data: { value: {} } }
        case 'status:query':
          return {
            ok: true,
            data: {
              translated: false,
              mode: 'dual',
              translatedCount: 0,
              running: false,
              contentReady: true,
            },
          }
        case 'translate:page':
          return { ok: true, data: { started: true } }
        default:
          return { ok: true, data: {} }
      }
    },
  })
  dom = installDom('popup.html')
  await import('../../src/ui/popup/index.ts')
  await flush(10)
}

const byId = (id: string) => document.getElementById(id) as HTMLElement

async function clickAndFlush(id: string): Promise<void> {
  byId(id).dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
  await flush(6)
}

after(() => {
  dom?.restore()
  installed?.restore()
})

describe('file:// 页面（local-file）', () => {
  before(async () => {
    await loadPopupWithUrl('file:///tmp/demo.html')
  })

  it('点翻译直接提示「插件无权访问本地文件」，不发翻译请求', async () => {
    sentTypes.length = 0
    await clickAndFlush('mt-translate-button')
    assert.ok(
      !sentTypes.includes('translate:page'),
      'file:// 页面不应发翻译请求（原版 zF() 在请求前就短路）',
    )
    assert.match(byId('status').textContent ?? '', /本地文件/)
    assert.equal((byId('mt-translate-button') as HTMLButtonElement).disabled, true)
  })
})
