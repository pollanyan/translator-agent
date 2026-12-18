/**
 * 简洁模式确认弹窗（`src/ui/popup/simple-mode-dialog.ts`，203 行，此前零覆盖）。
 *
 * 复刻原版 `gP()`（`popup.js:87710-87905`）。用户 2026-11-29 明确报告过这个交互：
 * 「原插件点击简洁模式，先弹出来窗口，选择启用的功能，然后进入简洁模式」。
 *
 * 钉四个**语义方向极易搞反**的点（搞反了就静默错，UI 上看起来正常）：
 *
 * 1. **勾选态 = 不被禁用**：`checked = !disabledFeatures.includes(f)`
 * 2. **onConfirm 收到的是「未勾选」集合**：用户勾掉的才禁用
 * 3. **saving 时 confirm/close/所有 input 全部 disabled**（防重复提交）
 * 4. **遮罩不绑点击关闭**（原版没有这个行为，只有关闭按钮 / Esc）
 */

import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { afterEach, beforeEach, describe, it } from 'node:test'

import {
  buildSimpleModeDialog,
  DEFAULT_DISABLED_FEATURES,
  SIMPLE_MODE_FEATURES,
  type SimpleModeFeature,
} from '../../src/ui/popup/simple-mode-dialog.ts'

let dom: JSDOM

beforeEach(() => {
  dom = new JSDOM('<!doctype html><html><body></body></html>')
  const g = globalThis as unknown as Record<string, unknown>
  g.document = dom.window.document
  g.window = dom.window
  g.Element = dom.window.Element
  g.HTMLElement = dom.window.HTMLElement
  g.Node = dom.window.Node
  g.HTMLInputElement = dom.window.HTMLInputElement
  g.HTMLButtonElement = dom.window.HTMLButtonElement
})

afterEach(() => {
  dom.window.close()
})

const texts = {
  title: '开启简洁模式',
  closeLabel: '关闭',
  webUnaffected: '网页内容不受影响',
  enabledChoices: '选择启用的功能',
  featureLabel: (f: SimpleModeFeature) => (f === 'selection' ? '划词翻译' : '悬停翻译'),
  confirm: '开启',
  saving: '开启中…',
  turnOffAnytime: '随时可以关闭',
}

/** 造一个记录回调的弹窗。 */
function build(disabledFeatures: readonly string[] = []) {
  const calls: { confirm: SimpleModeFeature[][]; close: number } = { confirm: [], close: 0 }
  const dialog = buildSimpleModeDialog({
    texts,
    disabledFeatures,
    onConfirm: (d) => calls.confirm.push(d),
    onClose: () => {
      calls.close += 1
    },
  })
  document.body.appendChild(dialog.overlay)
  return { ...dialog, calls }
}

function checkboxes(): HTMLInputElement[] {
  return [...document.querySelectorAll<HTMLInputElement>('.simple-mode-feature-choice input')]
}

describe('buildSimpleModeDialog 结构（原版 gP() @87784-87903）', () => {
  it('有 role=dialog / aria-modal / aria-labelledby / aria-describedby', () => {
    const { overlay } = build()
    const dialog = overlay.querySelector('[role="dialog"]')!
    assert.equal(dialog.getAttribute('aria-modal'), 'true')
    assert.equal(dialog.getAttribute('aria-labelledby'), 'mt-simple-mode-title')
    assert.equal(dialog.getAttribute('aria-describedby'), 'mt-simple-mode-details')
    assert.equal(dialog.getAttribute('tabindex'), '-1', '对话框应可聚焦')
  })

  it('两个功能各一个 checkbox（selection / hover）', () => {
    build()
    const boxes = checkboxes()
    assert.equal(boxes.length, 2)
    assert.deepEqual(
      boxes.map((b) => b.value),
      [...SIMPLE_MODE_FEATURES],
      '顺序应与 SIMPLE_MODE_FEATURES 一致',
    )
    assert.ok(boxes.every((b) => b.type === 'checkbox'))
  })

  it('错误区域初始 hidden 且 role=alert', () => {
    const { overlay } = build()
    const error = overlay.querySelector('.simple-mode-error')!
    assert.equal(error.getAttribute('role'), 'alert')
    assert.equal((error as HTMLElement).hidden, true)
  })
})

describe('勾选态语义（**方向极易搞反**）', () => {
  it('disabledFeatures 里的功能 ⇒ **不勾选**', () => {
    build(DEFAULT_DISABLED_FEATURES) // ['selection','hover'] 默认两者都禁用
    const boxes = checkboxes()
    assert.ok(
      boxes.every((b) => !b.checked),
      '默认禁用 ⇒ 都不勾选',
    )
  })

  it('不在 disabledFeatures 里的功能 ⇒ 勾选', () => {
    build(['selection']) // 只有 selection 被禁用
    const boxes = checkboxes()
    const selection = boxes.find((b) => b.value === 'selection')!
    const hover = boxes.find((b) => b.value === 'hover')!
    assert.equal(selection.checked, false, 'selection 被禁用 ⇒ 不勾')
    assert.equal(hover.checked, true, 'hover 未禁用 ⇒ 勾选')
  })

  it('空 disabledFeatures ⇒ 全勾选', () => {
    build([])
    assert.ok(checkboxes().every((b) => b.checked))
  })
})

describe('onConfirm 的载荷（原版 As.filter(b => disabledFeatures.includes(b))）', () => {
  it('默认（全不勾）⇒ 收到两个功能都禁用', () => {
    const { overlay, calls } = build(DEFAULT_DISABLED_FEATURES)
    overlay.querySelector<HTMLButtonElement>('.simple-mode-confirm')!.click()
    assert.equal(calls.confirm.length, 1)
    assert.deepEqual(calls.confirm[0], ['selection', 'hover'])
  })

  it('只勾 selection ⇒ 收到只有 hover 被禁用', () => {
    const { overlay, calls } = build(DEFAULT_DISABLED_FEATURES)
    const selection = checkboxes().find((b) => b.value === 'selection')!
    selection.checked = true
    selection.dispatchEvent(new dom.window.Event('change'))
    overlay.querySelector<HTMLButtonElement>('.simple-mode-confirm')!.click()
    assert.deepEqual(calls.confirm[0], ['hover'], '只勾了 selection ⇒ 只有 hover 被禁用')
  })

  it('点 checkbox 会同步内部状态（change 事件）', () => {
    const { overlay, calls } = build([])
    // 初始全勾 ⇒ 点掉两个 ⇒ 都禁用
    for (const box of checkboxes()) {
      box.checked = false
      box.dispatchEvent(new dom.window.Event('change'))
    }
    overlay.querySelector<HTMLButtonElement>('.simple-mode-confirm')!.click()
    assert.deepEqual(calls.confirm[0], ['selection', 'hover'])
  })
})

describe('关闭', () => {
  it('点关闭按钮 ⇒ 调 onClose 一次', () => {
    const { overlay, calls } = build()
    ;(overlay.querySelector('.simple-mode-close') as HTMLButtonElement).click()
    assert.equal(calls.close, 1)
  })

  it('遮罩本身**不绑**点击关闭（原版没有这个行为）', () => {
    const { overlay, calls } = build()
    overlay.click()
    assert.equal(calls.close, 0, '原版弹窗只有关闭按钮 / Esc，没有 overlay 点击关闭')
  })
})

describe('setSaving（防重复提交）', () => {
  it('saving=true ⇒ confirm/close/所有 input 全 disabled，文案变「开启中…」', () => {
    const { overlay, setSaving } = build()
    setSaving(true)
    const confirm = overlay.querySelector<HTMLButtonElement>('.simple-mode-confirm')!
    const close = overlay.querySelector<HTMLButtonElement>('.simple-mode-close')!
    assert.equal(confirm.disabled, true)
    assert.equal(close.disabled, true)
    assert.ok(
      checkboxes().every((b) => b.disabled),
      '所有 checkbox 也应禁用',
    )
    assert.equal(confirm.textContent, texts.saving)
    assert.equal(overlay.querySelector('[role="dialog"]')!.getAttribute('aria-busy'), 'true')
  })

  it('saving=true 时点 confirm ⇒ **不触发** onConfirm（防双提交）', () => {
    const { overlay, setSaving, calls } = build()
    setSaving(true)
    overlay.querySelector<HTMLButtonElement>('.simple-mode-confirm')!.click()
    assert.equal(calls.confirm.length, 0, 'saving 期间不应再次提交')
  })

  it('saving=false 恢复 ⇒ 文案与 disabled 都还原', () => {
    const { overlay, setSaving } = build()
    setSaving(true)
    setSaving(false)
    const confirm = overlay.querySelector<HTMLButtonElement>('.simple-mode-confirm')!
    assert.equal(confirm.disabled, false)
    assert.equal(confirm.textContent, texts.confirm)
    assert.ok(checkboxes().every((b) => !b.disabled))
  })
})

describe('setError', () => {
  it('非空消息 ⇒ 显示', () => {
    const { overlay, setError } = build()
    setError('保存失败')
    const error = overlay.querySelector('.simple-mode-error') as HTMLElement
    assert.equal(error.hidden, false)
    assert.equal(error.textContent, '保存失败')
  })

  it('空串 ⇒ 重新隐藏', () => {
    const { overlay, setError } = build()
    setError('保存失败')
    setError('')
    assert.equal((overlay.querySelector('.simple-mode-error') as HTMLElement).hidden, true)
  })
})
