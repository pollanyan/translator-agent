/**
 * 设置页「译文样式」卡的**三段式结构** + 底部按钮浮层（2026-11-29，D-033）。
 *
 * 原版逐字证据：
 * - `options_v2/entry.js:133929-134075` `kLe()` = 三段式：
 *   ① `.settings-v2-webpage-style-heading`（`strong`「译文显示样式」
 *      + `small`「选择用于区分原文与译文的显示效果」+ `tn()` 下拉）
 *   ② `.settings-v2-webpage-style-preview`（大预览区）
 *   ③ `.settings-v2-webpage-style-actions`（底部横排按钮：
 *      颜色和字号 / 字体 / 更多译文样式›）
 * - CSS：`original-1354/styles/options-v2-webpage.css:138-270`
 *   + `original-1354/styles/options-v2.css:1563-1573`
 *   （actions = `display:grid` + 三等分 + 高 45px）。
 * - 原版 modern 页**没有**「启用译文主题」开关
 *   （`grep -rn "启用译文主题|p-theme-enable" options_v2/entry.js` 零命中）
 *   ⇒ 关闭主题靠下拉选「无」（`translationTheme.none`）。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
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
      return {
        ok: true,
        data: { enableAiContext: false, value: {}, defaults: [], diagnostics: [] },
      }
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

describe('设置页 · 译文样式卡结构', () => {
  it('是三段式：标题区 + 预览区 + 底部动作条', () => {
    const card = document.querySelector('.settings-v2-webpage-style-card')
    assert.ok(card, '缺少 .settings-v2-webpage-style-card')
    assert.ok(card.querySelector('.settings-v2-webpage-style-heading'), '缺少标题区')
    assert.ok(card.querySelector('.settings-v2-webpage-style-preview'), '缺少预览区')
    const actions = card.querySelector('.settings-v2-webpage-style-actions')
    assert.ok(actions, '缺少底部动作条')
    // 三项按钮（顺序同原版：颜色和字号 / 字体 / 更多译文样式）。
    assert.deepEqual(
      [...actions.querySelectorAll('button')].map((b) => b.textContent?.trim().replace(/\s+/g, '')),
      ['颜色和字号', '字体', '更多译文样式›'],
    )
  })

  it('标题区 = 「译文显示样式」+ 描述 + 下拉（原版 `settingsV2.webpage.display`）', () => {
    const heading = document.querySelector('.settings-v2-webpage-style-heading')
    assert.ok(heading)
    assert.equal(heading.querySelector('strong')?.textContent?.trim(), '译文显示样式')
    assert.equal(
      heading.querySelector('small')?.textContent?.trim(),
      '选择用于区分原文与译文的显示效果',
    )
    assert.ok(heading.querySelector('select#p-theme'), '标题区应含主题下拉')
  })

  it('**没有**「启用译文主题」开关（原版 modern 页无此控件）', () => {
    assert.equal(document.getElementById('p-theme-enable'), null, '不应再有「启用译文主题」开关')
  })
})

describe('设置页 · 译文样式卡的三个浮层', () => {
  /** 复位：Esc 关掉全部浮层（浮层是「点同一按钮 = 切换关闭」的状态机）。 */
  const resetPopovers = (): void => {
    document.dispatchEvent(
      new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
  }

  it('默认全部隐藏，点底部按钮才打开', () => {
    resetPopovers()
    const appearance = byId('p-theme-vars-details')
    const font = byId('p-font-details')
    const all = byId('p-theme-all-details')
    assert.ok(appearance.hidden && font.hidden && all.hidden, '浮层默认应隐藏')

    byId<HTMLButtonElement>('p-theme-vars-open').click()
    assert.equal(appearance.hidden, false, '点「颜色和字号」应打开对应浮层')
    assert.equal(font.hidden, true)
    assert.equal(all.hidden, true)
    assert.equal(byId<HTMLButtonElement>('p-theme-vars-open').getAttribute('aria-expanded'), 'true')
  })

  it('开一个会关掉另一个（同一时刻只有一个浮层）', () => {
    resetPopovers()
    byId<HTMLButtonElement>('p-theme-vars-open').click()
    assert.equal(byId('p-theme-vars-details').hidden, false)
    byId<HTMLButtonElement>('p-font-open').click()
    assert.equal(byId('p-font-details').hidden, false)
    assert.equal(byId('p-theme-vars-details').hidden, true, '开新的应关掉旧的')
  })

  it('字体浮层**没有**标题栏/关闭按钮（原版 `nL()` 无 header）', () => {
    // ⚠️ 2026-12-02（用户实测「字体下拉选择差异巨大」）：原版字体浮层是
    // `settings-v2-style-font-list` + 底部「+ 自定义字体」，**没有**标题栏，
    // 靠点击外部 / Esc 关闭（`options-v2-webpage.css:375-445`，
    // `options_v2/entry.js:133555-133730`）。
    // 我方此前多了一整条 header + 关闭按钮 ⇒ 已删。
    resetPopovers()
    byId<HTMLButtonElement>('p-font-open').click()
    assert.equal(byId('p-font-details').hidden, false)
    const panel = byId('p-font-details')
    assert.equal(panel.querySelector('.settings-v2-style-popover-header'), null, '不应有标题栏')
    assert.equal(
      panel.querySelector('[data-settings-action="style-font-close"]'),
      null,
      '不应有关闭按钮',
    )
  })

  it('Esc ⇒ 关闭全部浮层', () => {
    resetPopovers()
    byId<HTMLButtonElement>('p-theme-all-open').click()
    assert.equal(byId('p-theme-all-details').hidden, false)
    document.dispatchEvent(
      new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
    assert.equal(byId('p-theme-all-details').hidden, true, 'Esc 应关闭浮层')
  })
})
