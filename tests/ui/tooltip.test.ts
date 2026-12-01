/**
 * `attachTooltip` —— 原版 `hr` 组件的可观察行为（popup 的三种气泡共用）。
 *
 * 原版证据（`popup/popup.js`）：
 *  - 组件 `_ce` @`:96405`，`hr = _ce` @`:96750`；
 *  - 触发 @`:96727`：`onMouseEnter` / `onMouseLeave`；
 *  - `clickOnly: true` 时**只有点击**才显示 —— AI 专家 tooltip 就是这种
 *    （`:97547` 的 `f(hr, { clickOnly: true, … })`）。
 *
 * ⚠️ 2026-11-30 用户报告：鼠标停在「翻译服务」上弹出「此功能不支持在非 AI 翻译
 * 服务中使用」。真机取证证明该文案属于 AI 专家行，hover 时气泡（`bottom:100%`）
 * 盖住了上一行 ⇒ 必须按原版走 clickOnly。
 */

import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'

import { installDom } from '../entry/mock-env.ts'
import { attachTooltip } from '../../src/ui/popup/tooltip.ts'

let dom: ReturnType<typeof installDom>

beforeEach(() => {
  dom = installDom('popup.html')
})

const bubbleOf = (root: HTMLElement): HTMLElement =>
  root.querySelector<HTMLElement>('[role="tooltip"]')!.parentElement as HTMLElement

describe('attachTooltip · hover 模式（默认）', () => {
  it('mouseenter 显示，mouseleave 隐藏', () => {
    const trigger = document.createElement('span')
    document.body.appendChild(trigger)
    const tip = attachTooltip(trigger, { text: '气泡' })
    const anchor = bubbleOf(tip.root)
    assert.equal(anchor.hidden, true, '默认隐藏')

    tip.root.dispatchEvent(new dom.window.MouseEvent('mouseenter'))
    assert.equal(anchor.hidden, false)

    tip.root.dispatchEvent(new dom.window.MouseEvent('mouseleave'))
    assert.equal(anchor.hidden, true)
    dom.restore()
  })
})

describe('attachTooltip · clickOnly（原版 AI 专家 tooltip）', () => {
  it('hover 不显示 —— 避免气泡盖住上一行（用户 2026-11-30 报的问题）', () => {
    const trigger = document.createElement('span')
    document.body.appendChild(trigger)
    const tip = attachTooltip(trigger, { text: '此功能不支持…', clickOnly: true })
    tip.root.dispatchEvent(new dom.window.MouseEvent('mouseenter'))
    assert.equal(bubbleOf(tip.root).hidden, true, 'clickOnly 时 hover 不得显示')
    dom.restore()
  })

  it('clickOnly 仍保留 onClick 回调（组件自身的点击语义不变）', () => {
    const trigger = document.createElement('span')
    let clicked = 0
    const tip = attachTooltip(trigger, {
      text: 'x',
      clickOnly: true,
      onClick: () => (clicked += 1),
    })
    tip.root.dispatchEvent(new dom.window.MouseEvent('click'))
    assert.equal(clicked, 1)
    dom.restore()
  })
})

describe('attachTooltip · setText / setDisabled', () => {
  it('setText 改文案，setDisabled 立即收起', () => {
    const trigger = document.createElement('span')
    const tip = attachTooltip(trigger, { text: '旧' })
    tip.setText('新')
    assert.match(tip.root.textContent ?? '', /新/)

    tip.root.dispatchEvent(new dom.window.MouseEvent('mouseenter'))
    assert.equal(bubbleOf(tip.root).hidden, false)
    tip.setDisabled(true)
    assert.equal(bubbleOf(tip.root).hidden, true, '禁用即收起')
    dom.restore()
  })
})
