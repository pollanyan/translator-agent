/**
 * 设置页「界面语言」选择器（2026-11-25，F-078）。
 *
 * 原版逐字证据：
 * - 控件 `INe({config})`（`options/entry.js:36425-36500`）：标题「界面语言」、
 *   说明「界面语言设置影响控制面板的显示语言，和翻译的目标语言无关」，
 *   控件 = `div.options-lang-select-container > button.select.options-lang-select-trigger`
 *   + `.options-language-dropdown`（可搜索自绘下拉，不是原生 `<select>`）。
 * - 选项表 = `options/OM.js` 的 `wv`（22 项）；排序 = `Xl(wv, 3, …,
 *   { priorityLanguages: ["en", config.interfaceLanguage], recentLanguageLimit: 5 })`。
 * - 选中后 `Es(code, "interface")`（记最近使用）+ `Mae({ interfaceLanguage })`（存配置）。
 * - 面板文案语言由该字段决定（`background/KC.js:1692-1698` + `options/entry.js:204076`）。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'
import { pickLanguage, pickerItems, pickerValue } from './picker-helpers.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

const sent: { type: string; payload?: Record<string, unknown> }[] = []
let configuredInterfaceLanguage: string | undefined

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  sent.push(msg)
  switch (msg.type) {
    case 'config:get': {
      const settings = parseUserSettings(
        configuredInterfaceLanguage ? { interfaceLanguage: configuredInterfaceLanguage } : {},
      ).settings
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

describe('设置页 · 界面语言', () => {
  it('存在「界面语言」行与可搜索下拉（不是原生 <select>）', () => {
    const row = document.querySelector('#s-interface-language')
    assert.ok(row, '缺少 #s-interface-language 容器')
    assert.equal(document.querySelector('select#s-interface-language'), null)
    // 原版说明文案（中文 fallback）
    // ⚠️ 2026-11-28（F-103）：文案对齐原版 v2
    // （`settingsV2.general.interfaceLanguageDescription` = 插件面板和设置页的显示语言）。
    const hint = document.querySelector('[data-i18n="ui_6a9d4e32"]')
    assert.ok(hint?.textContent?.includes('插件面板和设置页的显示语言'))
  })

  it('选项 = 原版 wv 的 22 项，且「en」排在最前（优先段 priorityLanguages: ["en", 当前]）', () => {
    const items = pickerItems('s-interface-language')
    assert.equal(items.length, 22)
    assert.equal(items[0]?.value, 'en')
    const values = items.map((item) => item.value)
    for (const code of ['zh-CN', 'zh-TW', 'zh-HK', 'ja', 'pt-BR', 'vi']) {
      assert.ok(values.includes(code), `选项缺少 ${code}`)
    }
  })

  it('选中语言 ⇒ 写配置 interfaceLanguage', async () => {
    sent.length = 0
    pickLanguage('s-interface-language', 'ja')
    await flush(8)
    const set = sent.find((m) => m.type === 'config:set')
    assert.ok(set, '没有发出 config:set')
    const patch = set.payload?.patch as Record<string, unknown> | undefined
    assert.equal(patch?.interfaceLanguage, 'ja')
    assert.equal(pickerValue('s-interface-language'), 'ja')
  })

  it('配置里已有的界面语言回填到下拉', async () => {
    // 重新加载入口（模拟配置已含界面语言）
    dom.restore()
    configuredInterfaceLanguage = 'zh-TW'
    dom = installDom('options.html')
    sent.length = 0
    await import(`../../src/ui/options/index.ts?reload=${Date.now()}`)
    await flush(10)
    assert.equal(pickerValue('s-interface-language'), 'zh-TW')
  })
})
