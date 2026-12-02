/**
 * 设置页「预览全部样式」（2026-11-25，F-081）。
 *
 * 原版逐字证据：
 * - `options/entry.js:36786` `LNe({selectedTheme, translationThemes, selectDisplay})`
 *   = `<details>` > `summary`（`t("previewAllThemes")`）+ 每个主题一行：
 *   `label` > `input[type=radio][name=theme][value=<主题>]` + 主题名，
 *   下面跟一段带主题类名的示例文本（外层 `ih(theme)` / 内层 `oh(theme)`）。
 * - 选中 radio ⇒ `selectDisplay(theme)`（切主题）。
 * - `options/entry.js:36600` `v()` = 单个主题的预览（同款两层 `<font>`）。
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
    case 'config:get':
      return { ok: true, data: { value: parseUserSettings({}).settings } }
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

describe('设置页 · 更多译文样式', () => {
  it('存在「更多译文样式」弹出层（由底部按钮触发）', () => {
    // ⚠️ 2026-11-29（D-033）：原先是 `<details>` 折叠块，
    // 原版 v1.35.4 modern 页是**底部按钮 + 抽屉/弹出层**
    // （`options_v2/entry.js:133888-133930` 的 `XSt()`）⇒ 改成弹出层。
    const panel = document.querySelector('#p-theme-all-details')
    assert.ok(panel, '缺少 #p-theme-all-details')
    assert.equal(panel.tagName.toLowerCase(), 'div')
    assert.ok(panel.classList.contains('settings-v2-style-popover'))
    // ⚠️ 2026-12-02：原版「更多译文样式」是**右侧抽屉**（`Kn` @ `entry.js:37626`
    // 渲染 `.settings-v2-drawer`，`XSt()` @ `:133891-133940` 挂
    // `.settings-v2-translation-style-drawer`），标题元素是
    // `.settings-v2-drawer-header h2`（文案 `settingsV2.webpage.translationStyle`
    // =「译文样式」），**不是**我方此前自造的 `.settings-v2-style-popover-title`。
    // 内部结构必须是 `fieldset.settings-v2-translation-style-list`。
    assert.ok(
      panel.querySelector('.settings-v2-translation-style-list'),
      '缺少 fieldset.settings-v2-translation-style-list',
    )
    // 触发按钮在「译文样式」卡的底部动作条里。
    const trigger = document.querySelector('#p-theme-all-open')
    assert.ok(trigger, '缺少 #p-theme-all-open')
    assert.ok(trigger.closest('.settings-v2-webpage-style-actions'), '触发按钮应在底部动作条里')
  })

  it('每个主题一行：radio + 主题名 + 带主题类名的示例文本（原版 XSt 结构）', () => {
    // ⚠️ 2026-12-02：结构逐项照抄原版 `XSt()`（`options_v2/entry.js:133891-133940`）
    // + CSS `options-v2-webpage.css:445-491`：
    //   fieldset.settings-v2-translation-style-list
    //     label.settings-v2-translation-style-option
    //       span.settings-v2-translation-style-option-heading > input[type=radio] + strong
    //       示例块 `.settings-v2-theme-preview-frame.is-compact`
    // radio 的 name 是 `translation-theme-drawer`（不是 `theme`）。
    const list = byId('p-theme-all').querySelector('.settings-v2-translation-style-list')
    assert.ok(list, '缺少 fieldset.settings-v2-translation-style-list')
    const rows = list.querySelectorAll('.settings-v2-translation-style-option')
    assert.equal(rows.length, 24)
    const first = rows[0]
    const radio = first.querySelector('input[type="radio"]') as HTMLInputElement
    assert.equal(radio.name, 'translation-theme-drawer')
    assert.equal(radio.value, 'none')
    assert.ok(
      first
        .querySelector('.settings-v2-translation-style-option-heading strong')
        ?.textContent?.trim(),
    )
    const inner = first.querySelector('.settings-v2-theme-preview-frame font font')
    assert.ok(inner, '缺少带主题类名的示例文本')
    assert.ok(
      inner.className.includes('immersive-translate-target-translation-theme-none-inner'),
      `示例文本类名应含主题：${inner.className}`,
    )
    assert.ok(inner.textContent?.trim(), '示例文本应有内容')
  })

  it('当前主题的 radio 处于选中态', () => {
    const select = byId<HTMLSelectElement>('p-theme')
    const checked = byId('p-theme-all').querySelector<HTMLInputElement>(
      'input[type="radio"][name="translation-theme-drawer"]:checked',
    )
    assert.ok(checked, '没有选中的 radio')
    assert.equal(checked.value, select.value)
    // 原版给选中项加 `is-selected`（`XSt()` 的 ``…option${s===currentTheme?" is-selected":""}``）
    assert.ok(
      checked.closest('.settings-v2-translation-style-option')?.classList.contains('is-selected'),
    )
  })

  it('点另一个主题的 radio ⇒ 切换主题下拉（原版 `selectDisplay`）', async () => {
    const select = byId<HTMLSelectElement>('p-theme')
    const radio = byId('p-theme-all').querySelector<HTMLInputElement>(
      'input[type="radio"][value="underline"]',
    )
    assert.ok(radio)
    radio.checked = true
    radio.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(2)
    assert.equal(select.value, 'underline')
  })

  it('单个主题预览是原版的两层 <font> 结构', () => {
    const outer = byId('p-theme-preview-outer')
    const inner = byId('p-theme-preview-inner')
    assert.equal(outer.tagName.toLowerCase(), 'font')
    assert.equal(inner.tagName.toLowerCase(), 'font')
    assert.ok(outer.contains(inner))
    assert.ok(inner.textContent?.trim())
  })
})
