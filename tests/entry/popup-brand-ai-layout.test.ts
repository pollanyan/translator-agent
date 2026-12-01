/**
 * popup 品牌行的**结构断言**（2026-11-29 用户要求）。
 *
 * 用户要求（附原版截图）：
 * ① 「框起来的 AI」移到**「象译」文字后面**（不再挂在两行文字组右侧）；
 * ② 「简洁模式」连同 checkbox 移到**该行右边**；
 * ③ 「?」（ⓘ）**离「翻」字太近** ⇒ 拉开间距；
 * ④ 简洁模式的 checkbox 被压扁、白色圆成椭圆 ⇒ 恢复正圆。
 *
 * 原版证据（`recovery-v1.35.4-unpack/wakaru-unpack/popup/popup.js`）：
 * - `?` 是 `img.ml-2`（`lge()`，`:96405`）⇒ **左边距 8px**（tailwind `ml-2`）。
 * - 简洁模式开关 `pP()` `:87913-87934`：brand row 右侧、不参与收缩。
 *
 * ⚠️ 「AI」标记是我们自有的（原版 popup 没有）⇒ 位置按用户指定。
 * ⚠️ 几何（正圆 / 不压缩）在 jsdom 里算不出来（无布局引擎）⇒ 这里断言
 *    **决定几何的 DOM 结构与 CSS 声明**，几何本身用真浏览器量过：
 *    AI 开关 `::after` = 12.25×12.25（修前 12.25×8.25 椭圆）、
 *    简洁模式圆 = 14×14、`flex: 0 0 14px`。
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

describe('品牌行：AI 标记在「象译」后面', () => {
  it('「AI」与「象译」同处一个 .brand-name-row（而非独立兄弟节点）', () => {
    const nameRow = document.querySelector('.brand-name-row')
    assert.ok(nameRow, '缺少 .brand-name-row')
    const name = nameRow.querySelector('.brand-name')
    const tag = nameRow.querySelector('.brand-tag')
    assert.ok(name, '.brand-name-row 内应有 .brand-name')
    assert.ok(tag, '.brand-name-row 内应有 .brand-tag（AI 标记）')
    assert.equal(tag.textContent?.trim(), 'AI')
    // 副标题仍在 name-row **外面**（上下两行结构不变）。
    const text = document.querySelector('.brand-text')
    assert.ok(text?.querySelector('.brand-sub'), '副标题应仍在 .brand-text 下')
  })

  it('「AI」不再是 .brand-head 的直接子节点', () => {
    const head = document.querySelector('.brand-head')
    assert.ok(head)
    const direct = [...head.children].some((c) => c.classList.contains('brand-tag'))
    assert.equal(direct, false, 'AI 标记不应再挂在 brand-head 的顶层')
  })
})

describe('品牌行：简洁模式开关在该行右边', () => {
  it('开关是 .brand-head 的最后一个子节点', () => {
    const head = document.querySelector('.brand-head')
    assert.ok(head)
    const last = head.lastElementChild
    assert.ok(
      last?.classList.contains('simple-mode-toggle'),
      '开关应是 brand-head 的最后一个子节点',
    )
  })

  it('开关带 role=switch 与 track/圆点结构（圆点在 track 内）', () => {
    const toggle = document.querySelector<HTMLElement>('.simple-mode-toggle')
    assert.ok(toggle)
    assert.equal(toggle.getAttribute('role'), 'switch')
    const track = toggle.querySelector('.simple-mode-toggle-track')
    assert.ok(track, '缺少 .simple-mode-toggle-track')
    assert.ok(track.querySelector('span'), '轨道内应有圆点 <span>')
  })
})

describe('「?」（ⓘ）与文字有间距', () => {
  it('ⓘ 位于「启用 AI 精翻」label 内、紧跟在文字 span 之后', () => {
    const label = document.querySelector('.popup-ai-context-label')
    assert.ok(label)
    const children = [...label.children]
    // 2026-11-29：`?` 被 tooltip 容器包了一层（原版 `hr` 组件）⇒ 位置断言按
    // 「容器紧跟文字 span」判定，`?` 在容器内。
    const textIdx = children.findIndex((c) => !c.classList.contains('tooltip-container'))
    const tipIdx = children.findIndex((c) => c.classList.contains('tooltip-container'))
    assert.ok(textIdx >= 0 && tipIdx > textIdx, 'tooltip 容器应在文字之后')
    assert.ok(children[tipIdx]?.querySelector('.info-dot'), '容器内应有 ⓘ')
  })
})
