/**
 * 设置页「相近语言译文背景色」开关（原版 `YNe()`，options/entry.js:37915-37950）。
 *
 * - 开关只在译文主题为 none 时显示；写顶层 `sameLangTranslationTheme`
 *   （开 = "background" / 关 = "none"）。
 * - 出场默认 = "background"（original-default-config.json）。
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

describe('设置页 · 相近语言译文背景色（原版 YNe）', () => {
  it('基本设置里有开关，文案与出厂默认开启', () => {
    const input = document.querySelector<HTMLInputElement>(
      '#same-language-family-translation-theme',
    )
    assert.ok(input, '缺少 #same-language-family-translation-theme')
    assert.equal(input.type, 'checkbox')
    assert.equal(input.getAttribute('role'), 'switch')
    const row = input.closest('.row')
    // ⚠️ 2026-11-28（F-103）：文案对齐原版 v2
    // （`settingsV2.webpage.sameLangTranslationThemeTitle` = 近似语言译文区分
    //  / `…Des` = 中日韩、英法德等近似语言互译时，自动增强区分效果）。
    assert.ok(row?.querySelector('label')?.textContent?.includes('近似语言译文区分'))
    assert.ok(row?.querySelector('.hint')?.textContent?.includes('中日韩'))
    // 出厂 sameLangTranslationTheme = background ⇒ 开关默认勾选
    assert.equal(input.checked, true)
  })

  it('出厂译文主题为 none ⇒ 开关可见', () => {
    const row = document.querySelector<HTMLElement>('#same-lang-theme-row')
    assert.ok(row)
    assert.equal(row.hidden, false)
  })

  it('保存时写顶层 sameLangTranslationTheme（开 = background / 关 = none）', async () => {
    sent.length = 0
    const input = document.querySelector<HTMLInputElement>(
      '#same-language-family-translation-theme',
    )!
    input.checked = false
    input.dispatchEvent(new dom.window.Event('change'))
    await flush(4)
    // ⚠️ 2026-12-05（F-184）：原版 v2 无保存按钮（改即存）⇒ 触发同卡控件的 change。
    document
      .querySelector<HTMLInputElement>('#ad-context-menu')!
      .dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(4)
    const set = sent.find((msg) => msg.type === 'config:set')
    assert.ok(set, '应有 config:set')
    assert.equal((set.payload?.patch as Record<string, unknown>)?.sameLangTranslationTheme, 'none')

    sent.length = 0
    input.checked = true
    input.dispatchEvent(new dom.window.Event('change'))
    await flush(4)
    // ⚠️ 2026-12-05（F-184）：原版 v2 无保存按钮（改即存）⇒ 触发同卡控件的 change。
    document
      .querySelector<HTMLInputElement>('#ad-context-menu')!
      .dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(4)
    const set2 = sent.find((msg) => msg.type === 'config:set')
    assert.equal(
      (set2?.payload?.patch as Record<string, unknown>)?.sameLangTranslationTheme,
      'background',
    )
  })
})
