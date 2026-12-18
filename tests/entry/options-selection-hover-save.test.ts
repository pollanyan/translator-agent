/**
 * 设置页「划词翻译 / 鼠标悬停翻译」保存回归。
 *
 * 真实 bug（v0.0.461 用户反馈“悬停与划词都不起作用”）：
 * 1. `#sel-enable` 只绑定 `syncSelectionTriggerRows`，没有触发 `saveSelectionSettings()`；
 * 2. `saveSelectionSettings` / `saveMouseHoverSettings` 用旧的 `currentGeneralRule`
 *    快照整包写回，连续开启两个开关时后一次保存会把前一次写入的字段覆盖回去。
 *
 * 这里用最少 DOM/消息桩验证：改开关 ⇒ 发 `config:set`；两个开关都开 ⇒ 最后一次
 * patch 同时保留划词 `enable=true` 与悬停 `mouseHoverHoldKey='Ctrl'`。
 */

import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, it } from 'node:test'

import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>
const patches: Record<string, unknown>[] = []

before(async () => {
  installed = installChromeMock({
    sendMessage: (message: unknown) => {
      const msg = message as { type: string; payload?: Record<string, unknown> }
      switch (msg.type) {
        case 'config:get':
          return { ok: true, data: { value: parseUserSettings({}).settings } }
        case 'config:set': {
          const patch = (msg.payload?.patch ?? {}) as Record<string, unknown>
          patches.push(patch)
          // 模拟 background `setSettings` 的 generalRule 顶层合并。
          const base = parseUserSettings({}).settings as unknown as Record<string, unknown>
          const patchRule = (patch.generalRule ?? {}) as Record<string, unknown>
          const value = {
            ...base,
            ...patch,
            generalRule: { ...(base.generalRule as Record<string, unknown>), ...patchRule },
          }
          return { ok: true, data: { value } }
        }
        case 'services:list':
          return { ok: true, data: { services: [{ id: 'bing', name: '微软翻译', group: 'free' }] } }
        default:
          return { ok: true, data: {} }
      }
    },
  })
  dom = installDom('options.html')
  await import('../../src/ui/options/index.ts')
  await flush(10)
})

after(() => {
  dom.restore()
  installed.restore()
})

beforeEach(() => {
  patches.length = 0
})

describe('设置页划词 / 悬停保存', () => {
  it('勾选 #sel-enable 会落盘 selectionTranslation.enable=true', async () => {
    const sel = document.getElementById('sel-enable') as HTMLInputElement
    sel.checked = true
    sel.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(10)
    assert.ok(patches.length > 0, '勾选划词开关必须触发 config:set')
    const rule = patches.at(-1)?.generalRule as Record<string, unknown>
    assert.equal((rule.selectionTranslation as Record<string, unknown>).enable, true)
  })

  it('同时开启悬停与划词：后一次保存不覆盖前一次字段', async () => {
    // 两个事件同一 tick 派发，模拟用户快速依次开启两个功能。
    const hover = document.getElementById('mh-enable') as HTMLInputElement
    hover.checked = true
    hover.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    const sel = document.getElementById('sel-enable') as HTMLInputElement
    sel.checked = true
    sel.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(12)
    assert.ok(patches.length >= 2)
    const lastRule = patches.at(-1)?.generalRule as Record<string, unknown>
    assert.equal(lastRule.mouseHoverHoldKey, 'Ctrl', '悬停开关不应被划词保存覆盖回 Off')
    assert.equal(
      (lastRule.selectionTranslation as Record<string, unknown>).enable,
      true,
      '划词开关不应被悬停保存覆盖回 false',
    )
  })
})
