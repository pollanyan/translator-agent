/**
 * popup 入口的失败/无标签页分支（与 popup-entry.test.ts 分开成独立进程，
 * 因为入口模块只会被加载一次，而 `currentTabId` 是模块级私有状态）。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'
import { pickerValue } from './picker-helpers.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>
const sentTypes: string[] = []

/** 所有后台调用按类型返回失败，其中 sendMessage 抛错验证 catch 分支。 */
function respond(message: unknown): unknown {
  const msg = message as { type: string }
  sentTypes.push(msg.type)
  switch (msg.type) {
    case 'services:list':
      return { ok: false, error: { code: 'svc_fail', message: '服务列表读取失败' } }
    case 'config:get':
      throw new Error('后台连接中断')
    case 'status:query':
      return { ok: true, data: { translated: false, mode: 'dual', translatedCount: 0 } }
    default:
      return { ok: true, data: {} }
  }
}

before(async () => {
  installed = installChromeMock({ sendMessage: respond, tabs: [] })
  dom = installDom('popup.html')
  await import('../../src/ui/popup/index.ts')
  await flush(8)
})

after(() => {
  dom.restore()
  installed.restore()
})

const byId = (id: string) => document.getElementById(id) as HTMLElement

describe('popup 无活动标签页 / 后台失败的降级行为', () => {
  it('services:list 失败时保留 HTML 里出厂的 google/bing 两个选项', () => {
    const select = byId('service') as HTMLSelectElement
    assert.deepEqual(
      Array.from(select.options).map((o) => o.value),
      ['bing', 'google'],
    )
  })

  it('sendMessage 抛错被 send() 转成 fail(send_failed) 并显示在状态区', () => {
    assert.match(byId('status').textContent ?? '', /后台连接中断/)
    assert.equal(byId('status').classList.contains('error'), true)
  })

  it('config:get 失败时不覆盖下拉的出厂值（2026-11-17：译文偏好已移到设置页）', () => {
    assert.equal(pickerValue('target-lang-cell'), 'zh-CN')
    assert.equal(pickerValue('source-lang-cell'), 'auto')
    assert.equal((byId('service') as HTMLSelectElement).value, 'bing')
  })

  it('currentTabId 为 null 时跳过状态查询，页面状态保持初始文案', () => {
    assert.equal(sentTypes.includes('status:query'), false)
    // 2026-12-06（F-261）：占位改为**空串** —— 文案由 `renderPageStatus()` 用
    // `t('ui_dffd2408', count)` 写入（硬编码「已译 0 段」会让英文用户首屏看到中文）。
    // 无 tabId ⇒ 不查询状态 ⇒ 保持空。
    assert.equal(byId('page-status-compact').textContent ?? '', '')
    assert.equal(byId('page-status-announcer').textContent, '')
  })

  it('点击翻译按钮给出「无法确定目标标签页」且不发 translate:page', async () => {
    sentTypes.length = 0
    byId('translate').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(6)
    assert.equal(sentTypes.includes('translate:page'), false)
    assert.match(byId('status').textContent ?? '', /无法确定目标标签页/)
  })

  it('取消/还原在无 tabId 时仍可发 translate:cancel，且不抛未处理异常（2026-11-17：取消由主按钮「显示原文」态触发）', async () => {
    sentTypes.length = 0
    // 取消已无独立按钮：把主按钮置于「显示原文」态（dataset.state=restore）后点击，
    // 走 restoreOriginal → translate:cancel（payload 的 tabId 为 undefined 也不抛错）。
    ;(byId('translate') as HTMLButtonElement).dataset.state = 'restore'
    byId('translate').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(6)
    assert.ok(sentTypes.includes('translate:cancel'))
  })
})
