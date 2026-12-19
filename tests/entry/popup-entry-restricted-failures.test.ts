/**
 * popup 入口：**受限页**（restricted-page）的分支覆盖。
 *
 * 对齐原版 v1.35.4 的 `Wi()`（popup.js:99335-99345）：协议不在
 * http/https/file/data、或 PDF、或扩展商店页 ⇒ 不能翻译。
 * 原版 `zF()`（popup.js:105536）把这类归为 `restricted-page`，
 * 提示 `noPermissionForThisPage` = 「暂无权限翻译当前页面」。
 *
 * ⚠️ popup 的 `resolveTab()` 只在 init 时跑一次 ⇒ 每个 URL 必须独立文件
 *   （同进程重复 import 入口不会重新执行模块顶层代码）。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>
const sentTypes: string[] = []

before(async () => {
  installed = installChromeMock({
    tabs: [{ id: 1, url: 'https://chromewebstore.google.com/detail/abcdef' }],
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
        default:
          return { ok: true, data: {} }
      }
    },
  })
  dom = installDom('popup.html')
  await import('../../src/ui/popup/index.ts')
  await flush(10)
})

after(() => {
  dom.restore()
  installed.restore()
})

const byId = (id: string) => document.getElementById(id) as HTMLElement

describe('扩展商店页（restricted-page）', () => {
  it('点翻译提示「此页面为浏览器内置页面」，不发翻译请求', async () => {
    sentTypes.length = 0
    byId('mt-translate-button').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(6)
    assert.ok(!sentTypes.includes('translate:page'), '扩展商店页不应发翻译请求')
    assert.match(byId('status').textContent ?? '', /此页面为浏览器内置页面/)
  })
})
