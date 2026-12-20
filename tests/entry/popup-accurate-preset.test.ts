/**
 * popup 站点精翻预设行（`accurateConfigs`，原版 v1.36.5 `tpe()` @2027099）。
 *
 * 回归 2026-12-19 用户截图：未命中站点时该行必须真正隐藏（`.service-line[hidden]`），
 * 且按原版只渲染「{site} 精翻」label + 开关（无 `?` 图标 / tooltip）。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed, type MockState } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>
let state: MockState

const patches: Record<string, unknown>[] = []
let enabled = false

function currentConfig(): Record<string, unknown> {
  return {
    targetLanguage: 'zh-CN',
    sourceLanguage: 'auto',
    translationMode: 'dual',
    translationService: enabled ? 'deepseek-pro' : 'bing',
    accurateConfigs: {
      AO3: {
        enable: false,
        enableAIContext: true,
        glossaryId: 'ao3',
        matches: ['https://archiveofourown.org/*'],
        translationService: 'deepseek-pro',
      },
    },
    ...(enabled ? { 'accurateConfigs.add': { AO3: { enable: true } } } : {}),
  }
}

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  switch (msg.type) {
    case 'services:list':
      return { ok: true, data: { services: [{ id: 'bing' }, { id: 'deepseek-pro' }] } }
    case 'config:get':
      return { ok: true, data: { value: currentConfig() } }
    case 'config:set': {
      const patch = (msg.payload?.patch ?? {}) as Record<string, unknown>
      patches.push(patch)
      const add = patch['accurateConfigs.add'] as Record<string, { enable?: boolean }> | undefined
      if (add?.AO3?.enable === true) enabled = true
      return { ok: true, data: {} }
    }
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
}

before(async () => {
  installed = installChromeMock({
    tabs: [{ id: 7, url: 'https://archiveofourown.org/works/1' }],
    sendMessage: respond,
  })
  state = installed.state
  dom = installDom('popup.html')
  await import('../../src/ui/popup/index.ts')
  await flush(10)
  // 等过 `init()` 里 `scheduleReloadPageCheck()` 的一次性 300ms 定时器（同 popup-entry）。
  await new Promise<void>((resolve) => setTimeout(resolve, 350))
  await flush(4)
})

after(() => {
  dom.restore()
  installed.restore()
})

describe('站点精翻预设行（原版 tpe()：label + switch，无 ? 图标）', () => {
  it('命中 AO3 站点：显示「AO3 精翻」+ 开关，且不渲染 ? 图标', () => {
    const row = document.getElementById('accurate-preset-row') as HTMLDivElement
    const label = document.getElementById('accurate-preset-label') as HTMLSpanElement
    const toggle = document.getElementById('accurate-preset') as HTMLInputElement
    assert.equal(row.hidden, false)
    assert.equal(label.textContent, 'AO3 精翻')
    assert.equal(toggle.checked, false)
    assert.equal(document.getElementById('accurate-preset-info'), null, '原版该行无 ? 图标')
  })

  it('点击开关：写 accurateConfigs.add.AO3.enable=true 并锁定翻译服务下拉', async () => {
    const toggle = document.getElementById('accurate-preset') as HTMLInputElement
    const service = document.getElementById('service') as HTMLSelectElement
    toggle.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(10)
    assert.deepEqual(patches.at(-1)?.['accurateConfigs.add'], { AO3: { enable: true } })
    assert.equal(enabled, true)
    assert.equal(toggle.checked, true)
    assert.equal(service.disabled, true, '预设开启后应锁定服务下拉')
    assert.ok(state.runtimeMessages.length > 0)
  })
})
