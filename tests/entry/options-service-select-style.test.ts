/**
 * 「翻译服务」下拉统一风格（2026-12-15 用户要求）。
 *
 * 要求：**所有涉及下拉选择翻译服务的地方**都参考 popup 的翻译服务下拉风格
 * （`src/ui/popup/index.ts` 的 `setupServiceSelect()`）：
 * - 自绘 compact trigger（图标 + 文案 + 箭头），原生 `<select>` 隐藏成同步载体；
 * - 选项带**服务图标**（`renderServiceIconHtml`，自绘 SVG）；
 * - 选项按 `<optgroup>` 分组（免费服务 / 大模型）。
 *
 * 覆盖三处：悬停页 `#mh-service`、划词页 `#sel-service`、
 * 翻译服务页「场景分配」的动态 select（`#scene-service-services.webpage` 等）。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { SERVICE_SELECTS_REFRESH_EVENT } from '../../src/ui/components/service-select.ts'
import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

before(async () => {
  installed = installChromeMock({
    sendMessage: (message: unknown) => {
      const msg = message as { type: string; payload?: Record<string, unknown> }
      switch (msg.type) {
        case 'config:get':
          return {
            ok: true,
            data: {
              value: {
                translationService: 'bing',
                selectionTranslationService: 'inherit',
                mouseHoverTranslationService: 'inherit',
                // 悬停默认「不做任何事情」⇒ 服务下拉会被置灰；这里启用以便展开验证。
                generalRule: { mouseHoverHoldKey: 'Ctrl' },
              },
            },
          }
        case 'services:list':
          return {
            ok: true,
            data: {
              services: [
                { id: 'google', name: 'Google Translate' },
                { id: 'bing', name: 'Microsoft Translate' },
                { id: 'minimax', name: 'MiniMax' },
              ],
            },
          }
        case 'rule:match':
          return { ok: true, data: { total: 808, matched: [] } }
        default:
          return { ok: true, data: {} }
      }
    },
  })
  dom = installDom('options.html')
  await import('../../src/ui/options/index.ts')
  await flush(30)
})

after(() => {
  dom.restore()
  installed.restore()
})

/** 断言某个原生服务 select 已被包装成统一风格。 */
function assertEnhanced(select: HTMLSelectElement, label: string): void {
  assert.equal(select.hidden, true, `${label}：原生 select 必须 hidden`)
  assert.equal(select.style.display, 'none', `${label}：原生 select 必须 display:none`)
  assert.equal(select.dataset.settingsSelectCarrier, '1', `${label}：必须有包装标记`)
  const root = select.parentElement?.querySelector(':scope > .settings-v2-select')
  assert.ok(root, `${label}：同容器内应有自绘下拉`)
  const trigger = root?.querySelector('.settings-v2-select-trigger')
  assert.ok(trigger, `${label}：缺少 trigger`)
}

describe('翻译服务下拉统一成 popup 风格', () => {
  it('悬停页 / 划词页 / 场景分配的服务下拉都已包装（原生隐藏）', () => {
    const mh = document.getElementById('mh-service') as HTMLSelectElement | null
    const sel = document.getElementById('sel-service') as HTMLSelectElement | null
    const scene = document.getElementById(
      'scene-service-services.webpage',
    ) as HTMLSelectElement | null
    assert.ok(mh && sel && scene, '三处服务下拉都应存在')
    assertEnhanced(mh, '悬停翻译服务')
    assertEnhanced(sel, '划词翻译服务')
    assertEnhanced(scene, '场景分配（网页翻译）')
  })

  it('展开后选项带服务图标与分组标题（与 popup 一致）', () => {
    const mh = document.getElementById('mh-service') as HTMLSelectElement
    const root = mh.parentElement?.querySelector(':scope > .settings-v2-select') as HTMLElement
    const trigger = root.querySelector<HTMLButtonElement>('.settings-v2-select-trigger')
    assert.ok(trigger)
    // 触发器也要有图标（「跟随网页翻译」借用被跟随服务的图标，与 popup 一致）。
    assert.ok(
      trigger.querySelector('.settings-v2-select-icon svg, .settings-v2-select-icon img'),
      '触发器应显示服务图标',
    )
    trigger.click()
    const panel = root.querySelector<HTMLElement>('.settings-v2-select-options')
    assert.ok(panel, '缺少下拉面板')
    assert.equal(panel.hidden, false, '点击后应展开')
    const groups = panel.querySelectorAll('.settings-v2-select-group')
    assert.ok(groups.length >= 1, '应有分组标题（免费服务 / 大模型）')
    const icons = panel.querySelectorAll("li[role='option'] .settings-v2-select-icon svg")
    assert.ok(icons.length >= 1, '服务选项应带图标（真实服务，不含「跟随网页翻译」）')
    // 选项文案必须来自原生 select（分组/名称与后台列表一致）
    const labels = [...panel.querySelectorAll("li[role='option'] .settings-v2-select-label")].map(
      (el) => el.textContent,
    )
    assert.ok(
      labels.some((text) => (text ?? '').includes('Microsoft')),
      '应包含当前服务名',
    )
    // 原版设计：列表首项 = `{网页翻译服务名} （跟随网页翻译）`（真机 dump 原版）
    assert.ok(
      labels.some((text) => /（跟随网页翻译）$/.test(text ?? '')),
      `首项应为「{服务名} （跟随网页翻译）」：${JSON.stringify(labels)}`,
    )
  })

  it('触发器只显示服务名，不带「（跟随网页翻译）」后缀（原版 selectedLabel）', () => {
    const mh = document.getElementById('mh-service') as HTMLSelectElement
    const root = mh.parentElement?.querySelector(':scope > .settings-v2-select') as HTMLElement
    const trigger = root.querySelector<HTMLButtonElement>('.settings-v2-select-trigger')
    assert.ok(trigger)
    const label = trigger.querySelector('.settings-v2-select-label')?.textContent?.trim()
    assert.equal(label, 'Microsoft Translate', '触发器应只显示被跟随的服务名')
  })

  it('末尾有「自定义 → 更多翻译服务」导航项（与 popup 一致）', () => {
    const mh = document.getElementById('mh-service') as HTMLSelectElement
    const root = mh.parentElement?.querySelector(':scope > .settings-v2-select') as HTMLElement
    const trigger = root.querySelector<HTMLButtonElement>('.settings-v2-select-trigger')
    assert.ok(trigger)
    trigger.click()
    const panel = root.querySelector<HTMLElement>('.settings-v2-select-options')
    assert.ok(panel)
    const options = [...panel.querySelectorAll<HTMLElement>("li[role='option']")]
    const more = options.at(-1)
    assert.ok(more, '应有「更多翻译服务」项')
    assert.equal(more.textContent?.trim(), '更多翻译服务')
    const groupLabels = [...panel.querySelectorAll('.settings-v2-select-group')].map((g) =>
      g.textContent?.trim(),
    )
    assert.ok(groupLabels.includes('自定义'), `应有「自定义」分组：${JSON.stringify(groupLabels)}`)
    // 点击：只跳转（`#services`），不写当前服务。
    const before = mh.value
    more.click()
    assert.equal(window.location.hash, '#services', '点击后应跳到翻译服务页')
    assert.equal(mh.value, before, '导航项不得改当前服务')
  })

  it('场景分配的服务下拉同样分组（原生 <optgroup> → 自绘分组标题）', () => {
    const scene = document.getElementById(
      'scene-service-services.webpage',
    ) as HTMLSelectElement | null
    assert.ok(scene, '场景分配下拉应存在')
    const nativeGroups = [...scene.querySelectorAll('optgroup')].map((g) => g.label)
    assert.ok(nativeGroups.length >= 1, `应有「免费服务 / 大模型」分组：${nativeGroups.join(',')}`)
    const root = scene.parentElement?.querySelector(':scope > .settings-v2-select') as HTMLElement
    const trigger = root.querySelector<HTMLButtonElement>('.settings-v2-select-trigger')
    assert.ok(trigger, '缺少 trigger')
    trigger.click()
    const panelGroups = root.querySelectorAll(
      '.settings-v2-select-options .settings-v2-select-group',
    )
    // 原生分组（免费服务 / 大模型）+ 末尾的「自定义」（只放「更多翻译服务」）。
    assert.equal(panelGroups.length, nativeGroups.length + 1, '分组标题数量应为原生分组 + 自定义')
  })

  // ⚠️ 2026-12-24（用户要求）：已经处于「翻译服务」配置页时，
  // 场景服务下拉（网页翻译 / 划词 / 悬停）**不再**重复呈现「更多翻译服务」
  // 导航项 —— 它只会跳回本页；其他页面仍保留。
  it('处于翻译服务配置页时，下拉不再出现「更多翻译服务」；离开后恢复', async () => {
    // 本文件只加载 options.js（不含 modern 外壳）⇒ 手动放一个 services 面板
    // 模拟 modern 布局对 `panel.hidden` 的维护。
    const panel = document.createElement('div')
    panel.className = 'settings-v2-panel'
    panel.dataset.section = 'services'
    document.body.appendChild(panel)
    panel.hidden = false
    window.location.hash = '#services'
    window.dispatchEvent(new CustomEvent(SERVICE_SELECTS_REFRESH_EVENT))

    const scene = document.getElementById('scene-service-services.webpage') as HTMLSelectElement
    const root = scene.parentElement?.querySelector(':scope > .settings-v2-select') as HTMLElement
    const trigger = root.querySelector<HTMLButtonElement>('.settings-v2-select-trigger')
    assert.ok(trigger)
    trigger.click()
    let labels = [...root.querySelectorAll<HTMLElement>("li[role='option']")].map((el) =>
      el.textContent?.trim(),
    )
    assert.ok(
      !labels.includes('更多翻译服务'),
      `翻译服务页不应出现「更多翻译服务」：${JSON.stringify(labels)}`,
    )
    trigger.click() // 收起

    // 切到其他页（面板隐藏）⇒ 「更多翻译服务」恢复。
    panel.hidden = true
    window.location.hash = '#selection_translation'
    window.dispatchEvent(new CustomEvent(SERVICE_SELECTS_REFRESH_EVENT))
    trigger.click()
    labels = [...root.querySelectorAll<HTMLElement>("li[role='option']")].map((el) =>
      el.textContent?.trim(),
    )
    assert.ok(
      labels.includes('更多翻译服务'),
      `其他页面仍应保留「更多翻译服务」：${JSON.stringify(labels)}`,
    )
    trigger.click()
    // 还原，避免影响其它用例
    panel.hidden = false
    window.location.hash = '#services'
    window.dispatchEvent(new CustomEvent(SERVICE_SELECTS_REFRESH_EVENT))
  })
})
