/**
 * popup 简洁模式开关（原版 `pP()` / `Nu()`，popup.js:87913 / 48312）。
 *
 * 开关状态写顶层 `popupMode`（full/simple）；开启时 body 加 `popup-simple-mode`
 * class 以隐藏非核心控件。
 *
 * ⚠️ 2026-11-29（用户报告「原插件点击简洁模式，先弹出来窗口，选择启用的功能」）：
 * 开启方向改为**先弹确认窗**（原版 `gP()` `popup.js:87710-87905`）：
 * 点开关 ⇒ `.simple-mode-overlay` 出现（可勾选保留的功能）⇒ 点「开启简洁模式」
 * ⇒ 一次性写 `popupMode: "simple"` + `simpleModeDisabledFeatures`。
 * 关闭方向仍是直接切换（原版 `if (b) changeMode("full")`）。
 */
import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>
const configValue: Record<string, unknown> = { popupMode: 'full' }
const sent: { type: string; payload?: Record<string, unknown> }[] = []

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  sent.push(msg)
  switch (msg.type) {
    case 'config:get':
      return { ok: true, data: { value: configValue } }
    case 'config:set':
      return { ok: true, data: { value: msg.payload?.patch } }
    case 'services:list':
      return { ok: true, data: { services: [{ id: 'bing', name: '微软翻译', group: 'free' }] } }
    case 'status:query':
      return { ok: true, data: null }
    default:
      return { ok: true, data: {} }
  }
}

before(async () => {
  installed = installChromeMock({ sendMessage: respond })
  dom = installDom('popup.html')
  await import('../../src/ui/popup/index.ts')
  await flush(10)
})

after(() => {
  dom.restore()
  installed.restore()
})

describe('popup · 简洁模式开关', () => {
  it('开关 DOM 与原版 pP() 一致（button[role=switch] + track）', () => {
    const toggle = document.querySelector<HTMLButtonElement>('#simple-mode-toggle')
    assert.ok(toggle, '缺少简洁模式开关')
    assert.equal(toggle.getAttribute('role'), 'switch')
    assert.equal(toggle.getAttribute('aria-checked'), 'false')
    assert.ok(toggle.querySelector('.simple-mode-toggle-track'))
    assert.match(toggle.textContent ?? '', /简洁模式/)
  })

  it('点击 ⇒ 先弹确认窗（不立即写配置）', async () => {
    sent.length = 0
    const toggle = document.querySelector<HTMLButtonElement>('#simple-mode-toggle')!
    toggle.click()
    await flush(6)
    // 原版 `openModeDialog()`：只弹窗，尚未 setSettings。
    assert.equal(
      sent.filter(
        (m) =>
          m.type === 'config:set' && m.payload?.patch && 'popupMode' in (m.payload.patch as object),
      ).length,
      0,
      '弹窗阶段不应写 popupMode',
    )
    assert.equal(toggle.getAttribute('aria-checked'), 'false')
    const dialog = document.querySelector('.simple-mode-overlay .simple-mode-dialog')
    assert.ok(dialog, '应弹出简洁模式确认窗')
    assert.equal(dialog!.getAttribute('role'), 'dialog')
    assert.equal(dialog!.getAttribute('aria-modal'), 'true')
  })

  it('确认窗只列本项目实现的两项功能（划词 / 悬停）', () => {
    const labels = [...document.querySelectorAll('.simple-mode-feature-choice span')].map((n) =>
      (n.textContent ?? '').trim(),
    )
    assert.deepEqual(labels, ['划词翻译', '鼠标悬停翻译'])
  })

  it('点「开启简洁模式」⇒ 写 popupMode=simple + simpleModeDisabledFeatures 并加 class', async () => {
    sent.length = 0
    const toggle = document.querySelector<HTMLButtonElement>('#simple-mode-toggle')!
    // 出厂默认两项都不勾（原版 `L2 = As.filter(e => e !== "subtitle")` 默认全禁用）
    // ⇒ 先勾上「划词」，再确认：只有**未勾选**的会进 disabledFeatures。
    const boxes = [
      ...document.querySelectorAll<HTMLInputElement>('.simple-mode-feature-choice input'),
    ]
    boxes[0].checked = true
    boxes[0].dispatchEvent(
      new (globalThis as unknown as { Event: typeof Event }).Event('change', { bubbles: true }),
    )
    boxes[1].checked = false
    boxes[1].dispatchEvent(
      new (globalThis as unknown as { Event: typeof Event }).Event('change', { bubbles: true }),
    )
    document.querySelector<HTMLButtonElement>('.simple-mode-confirm')!.click()
    await flush(10)
    const set = sent.find((m) => m.type === 'config:set')
    assert.ok(set, '应有 config:set')
    const patch = set.payload?.patch as Record<string, unknown>
    assert.equal(patch?.popupMode, 'simple')
    assert.deepEqual(patch?.simpleModeDisabledFeatures, ['hover'])
    assert.equal(toggle.getAttribute('aria-checked'), 'true')
    assert.ok(document.body.classList.contains('popup-simple-mode'))
    assert.equal(document.querySelector('.simple-mode-overlay'), null, '确认后弹窗应关闭')
  })

  it('再次点击 ⇒ 写 popupMode=full 并移除 class', async () => {
    sent.length = 0
    const toggle = document.querySelector<HTMLButtonElement>('#simple-mode-toggle')!
    toggle.click()
    await flush(6)
    const set = sent.find((m) => m.type === 'config:set')
    assert.equal((set?.payload?.patch as Record<string, unknown>)?.popupMode, 'full')
    assert.equal(toggle.getAttribute('aria-checked'), 'false')
    assert.equal(document.body.classList.contains('popup-simple-mode'), false)
  })
})
