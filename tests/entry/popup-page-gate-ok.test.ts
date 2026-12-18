/**
 * popup 入口：**普通网页不被误判**（`applyPageGate()` 不能把正常页面 gate 掉）。
 *
 * 对照 `popup-page-gate.test.ts`（扩展商店页 ⇒ gate）；
 * 这里是 https 普通页 ⇒ **不** gate，主按钮可用、功能按钮组可见、无警告文案。
 *
 * ⚠️ popup 的判定只在 init 时跑一次 ⇒ 必须独立文件。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

before(async () => {
  installed = installChromeMock({
    tabs: [{ id: 1, url: 'https://example.com/article' }],
    sendMessage: (message: unknown) => {
      const msg = message as { type: string }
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

describe('普通网页不误判', () => {
  it('没有「暂无权限翻译当前页面」错误卡片', () => {
    assert.equal(byId('page-error').hidden, true, '错误卡片应隐藏')
    assert.equal(byId('page-error-text').textContent ?? '', '')
  })

  it('状态行不是警告态', () => {
    assert.equal(byId('status').classList.contains('warn'), false)
  })

  it('主按钮可用、功能按钮组可见', () => {
    assert.equal((byId('mt-translate-button') as HTMLButtonElement).disabled, false)
    assert.equal(byId('widgets').hidden, false)
    assert.equal(document.querySelector<HTMLElement>('.translate-row')?.hidden ?? false, false)
  })
})
