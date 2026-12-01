/**
 * 设置页「设置字体」（2026-11-25，F-080）。
 *
 * 原版逐字证据：
 * - `options/entry.js:37778` `qNe({config})` = `details.pt-2.border-none` >
 *   `summary.text-sm`（文本 = `t("translationFont")`）+ `WNe({config, isOpen})`。
 * - `options/entry.js:37785` `WNe()`：字体清单来自 `config.translationFonts`，
 *   只列本机装了的（`jm()`），非空时 `unshift("none")`。
 * - `options/entry.js:36109` `bw()` = 勾选框（label = `t("translationFont.custom")`）
 *   + 下拉按钮（或自定义文本输入，placeholder = `t("translationFont.customPlaceholder")`）。
 * - `options/entry.js:37802` 附近：选中不受支持的字体时提示
 *   `t("translationFont.notSupportErrorMessage")`，**但仍然生效**。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

const sent: { type: string; payload?: Record<string, unknown> }[] = []

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  sent.push(msg)
  switch (msg.type) {
    case 'config:get': {
      const settings = parseUserSettings({}).settings
      return { ok: true, data: { value: settings } }
    }
    case 'config:set':
      return { ok: true, data: { value: msg.payload?.patch } }
    case 'services:list':
      return { ok: true, data: { services: [{ id: 'bing', name: '微软翻译', group: 'free' }] } }
    case 'provider:list':
      return { ok: true, data: { providers: [], credentialIds: [], diagnostics: [] } }
    case 'ai-settings:get':
      return { ok: true, data: { value: {}, defaults: {}, diagnostics: [] } }
    case 'service-ai-settings:get':
      return { ok: true, data: { enableAiContext: false, value: {}, defaults: [] } }
    case 'rule:match':
      return { ok: true, data: { ruleIds: [], total: 801, matched: [] } }
    default:
      return { ok: true, data: {} }
  }
}

function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id)
  assert.ok(element, `缺少 #${id}`)
  return element as T
}

before(async () => {
  installed = installChromeMock({ sendMessage: respond })
  dom = installDom('options.html')
  await import('../../src/ui/options/index.ts')
  await flush(10)
})

after(() => {
  dom.restore()
  installed.restore()
})

describe('设置页 · 设置字体', () => {
  it('存在「字体」弹出层、「输入自定义字体」勾选框与自定义输入框', () => {
    // ⚠️ 2026-11-29（D-033）：原先是 `<details>` 折叠块，
    // 原版 v1.35.4 modern 页是**底部按钮 + 弹出层**
    // （`options_v2/entry.js:134025-134060` 的 `mv` popover）⇒ 改成弹出层。
    const panel = document.querySelector('#p-font-details')
    assert.ok(panel, '缺少 #p-font-details')
    assert.equal(panel.tagName.toLowerCase(), 'div')
    assert.ok(panel.classList.contains('settings-v2-style-popover'))
    assert.ok(
      panel.querySelector('.settings-v2-style-popover-title')?.textContent?.includes('字体'),
    )
    assert.ok(byId('p-font-custom'))
    assert.ok(byId('p-font'))
    assert.equal(byId<HTMLInputElement>('p-font').placeholder, '字体')
  })

  it('字体下拉组件已挂载（原版 `bw()` 的下拉按钮）', () => {
    const host = byId('p-font-select')
    assert.ok(host.querySelector('button'), '字体下拉没有渲染触发按钮')
  })

  it('无 canvas 环境 ⇒ 字体清单为空 ⇒ 默认进「自定义输入」形态（原版 `bw()` 的初值逻辑）', () => {
    // jsdom 没有 canvas 2D ⇒ `jm()` 恒 false ⇒ 清单为空 ⇒ 当前值不在清单里
    // ⇒ 原版 `l` 初值 = `!values.some(v => v.value === value)` = true。
    assert.equal(byId<HTMLInputElement>('p-font-custom').checked, true)
    assert.equal(byId<HTMLInputElement>('p-font').hidden, false)
    assert.equal(byId('p-font-select').hidden, true)
  })

  it('自定义字体生效 ⇒ 写 config.selectTranslationFont', async () => {
    sent.length = 0
    const input = byId<HTMLInputElement>('p-font')
    input.value = 'Songti SC'
    input.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(4)
    const set = sent.filter((msg) => msg.type === 'config:set').pop()
    const patch = set?.payload?.patch as Record<string, unknown> | undefined
    assert.equal(patch?.selectTranslationFont, 'Songti SC')
  })

  it('取消勾选「输入自定义字体」⇒ 切回下拉形态', () => {
    const checkbox = byId<HTMLInputElement>('p-font-custom')
    checkbox.checked = false
    checkbox.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    assert.equal(byId<HTMLInputElement>('p-font').hidden, true)
    assert.equal(byId('p-font-select').hidden, false)
  })
})
