/**
 * popup 目标标签页解析回归（v0.0.14）。
 *
 * 用户场景：popup 作为独立页打开（或多窗口场景）时，`chrome.tabs.query({
 * active:true })` 可能返回扩展页自身。此前 `resolveTab()` 直接取第一个 tab
 * 的 id 作为翻译目标 ⇒ 给它发 translate:start 没有 content 接收端 ⇒ 报
 * "内容脚本未响应：Could not establish connection. Receiving end does not
 * exist."。本测试锁定「扩展页必须被过滤、选真正网页标签」的行为。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

/** 记录 popup 发出的 translate:page 消息的 payload。 */
let translatePayloads: Record<string, unknown>[] = []
/** 扩展页在前、网页在后 —— 模拟 active tab 查询返回扩展页自身的场景。 */
const TABS = [
  { id: 9, url: 'chrome-extension://abcdef/popup.html' },
  { id: 7, url: 'https://example.com/article' },
]

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  if (msg.type === 'translate:page') {
    translatePayloads.push(msg.payload ?? {})
    return { ok: true, data: { started: true } }
  }
  if (msg.type === 'status:query') {
    return {
      ok: true,
      data: { translated: false, mode: 'dual', translatedCount: 0, running: false },
    }
  }
  if (msg.type === 'config:get') {
    return {
      ok: true,
      data: {
        value: {
          targetLanguage: 'zh-CN',
          sourceLanguage: 'auto',
          translationMode: 'dual',
          translationService: 'bing',
        },
      },
    }
  }
  return { ok: true, data: {} }
}

before(async () => {
  installed = installChromeMock({ sendMessage: respond, tabs: TABS })
  dom = installDom('popup.html')
  await import('../../src/ui/popup/index.ts')
  await flush(8)
})

after(() => {
  dom.restore()
  installed.restore()
})

const byId = (id: string) => document.getElementById(id) as HTMLElement

describe('popup resolveTab()：过滤扩展页自身（v0.0.14 回归）', () => {
  it('active tab 含扩展页时，translate:page 的 tabId 指向真正的网页标签', async () => {
    translatePayloads = []
    byId('mt-translate-button').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(6)
    assert.equal(translatePayloads.length, 1, '应发出一次 translate:page')
    assert.equal(
      translatePayloads[0].tabId,
      7,
      'tabId 必须是网页标签 7，不能是扩展页 9（否则 content_unreachable）',
    )
    assert.equal(
      translatePayloads[0].area,
      undefined,
      '主按钮翻译不得带 area（否则旧后台会把它持久化覆盖 translationArea=main）',
    )
  })
})
