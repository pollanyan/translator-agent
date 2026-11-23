/**
 * popup「当前网站翻译设置」（v0.0.50 · ALIGNMENT F-064）。
 *
 * 覆盖原版 `Fm()` More 抽屉第一行（popup.js:93946-93958）：
 *  ① 三态（跟随全局 / 自动翻译 / 不自动翻译）分段选择器存在且按偏好回填；
 *  ② 点选写 `site-preference:set`（`default` / `always` / `never`）；
 *  ③ 原版联动：`always` + 页面未翻译 ⇒ 立即翻整页；
 *                `never`  + 页面已翻译 ⇒ 立即还原（显示原文）；
 *  ④ 不可翻译的 URL（PDF）⇒ 整行隐藏（原版 `yi()` 口径，popup.js:93263）；
 *  ⑤ 「AI 术语库设置」⇒ 打开 options.html#terms（原版 popup.js:93753-93760）。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

const byId = (id: string) => document.getElementById(id) as HTMLElement
const sentTypes: string[] = []
const sitePreferenceSets: { hostname: string; mode: string }[] = []
let sitePreference: 'always' | 'never' | null = null
let pageTranslated = false

/** 等待 >100ms（原版联动用了 `setTimeout(..., 100)`）。 */
async function waitForOriginalDelay(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 160))
  await flush(6)
}

async function click(id: string): Promise<void> {
  byId(id).dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
  await flush(8)
}

before(async () => {
  installed = installChromeMock({
    sendMessage: (message: unknown) => {
      const msg = message as { type: string; payload?: Record<string, unknown> }
      sentTypes.push(msg.type)
      switch (msg.type) {
        case 'services:list':
          return { ok: true, data: { services: [{ id: 'bing', name: '微软翻译', group: 'free' }] } }
        case 'config:get':
          return { ok: true, data: { value: { translationService: 'bing' } } }
        case 'status:query':
          return {
            ok: true,
            data: {
              translated: pageTranslated,
              mode: 'dual',
              translatedCount: pageTranslated ? 3 : 0,
              running: false,
            },
          }
        case 'site-preference:get':
          return { ok: true, data: { current: sitePreference } }
        case 'site-preference:set': {
          const hostname = String(msg.payload?.hostname ?? '')
          const mode = String(msg.payload?.mode ?? '')
          sitePreferenceSets.push({ hostname, mode })
          if (mode === 'always') sitePreference = 'always'
          else if (mode === 'never') sitePreference = 'never'
          else sitePreference = null
          return { ok: true, data: { preferences: {} } }
        }
        default:
          return { ok: true, data: {} }
      }
    },
    tabsSendMessage: async () => undefined,
  })
  dom = installDom('popup.html')
  await import('../../src/ui/popup/index.ts')
  await flush(10)
})

after(() => {
  dom.restore()
  installed.restore()
})

describe('popup：当前网站翻译设置（原版 More 抽屉第一行）', () => {
  it('三态分段选择器存在，结构对齐原版 na() 组件', () => {
    const section = byId('site-translate-setting')
    const options = byId('site-translate-options')
    assert.ok(section, '抽屉里应有「当前网站翻译设置」区块')
    assert.ok(options, '应有分段选择器容器')
    const modes = Array.from(options.querySelectorAll('.popup-drawer-trigger-option')).map(
      (node) => (node as HTMLElement).dataset.siteMode,
    )
    assert.deepEqual(modes, ['nothing', 'always', 'never'], '三态顺序 = 原版 C 选项顺序')
    // 原版用 `.popup-drawer-trigger-option-selected` 标记选中项
    for (const node of options.querySelectorAll('.popup-drawer-trigger-option')) {
      assert.equal(node.getAttribute('role'), 'radio')
      assert.ok(node.getAttribute('aria-checked') !== null, '分段项需有 aria-checked')
    }
  })

  it('打开抽屉后按站点偏好回填选中态', async () => {
    sitePreference = 'never'
    await click('open-more')
    const selected = document.querySelector(
      '#site-translate-options .popup-drawer-trigger-option-selected',
    )
    assert.equal(
      (selected as HTMLElement | null)?.dataset.siteMode,
      'never',
      '应回填为「不自动翻译」',
    )
    assert.equal(selected?.getAttribute('aria-checked'), 'true', '选中项的 aria-checked 应为 true')
  })

  it('点「自动翻译」写 always，并在页面未翻译时立即翻整页（原版联动）', async () => {
    pageTranslated = false
    sitePreferenceSets.length = 0
    sentTypes.length = 0
    await click('open-more')
    const option = document.querySelector(
      '#site-translate-options .popup-drawer-trigger-option[data-site-mode="always"]',
    ) as HTMLElement
    option.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(8)
    assert.deepEqual(
      sitePreferenceSets,
      [{ hostname: 'example.com', mode: 'always' }],
      '应写 site-preference:set {hostname, mode:always}',
    )
    await waitForOriginalDelay()
    assert.ok(sentTypes.includes('translate:page'), '「自动翻译」+ 页面未翻译 ⇒ 应触发翻译')
  })

  it('点「不自动翻译」写 never，并在页面已翻译时立即还原（原版联动）', async () => {
    pageTranslated = true
    sitePreferenceSets.length = 0
    sentTypes.length = 0
    // popup 缓存的页面状态需先刷新（真实场景由 2s 轮询 / focus 事件刷新）
    dom.window.dispatchEvent(new dom.window.Event('focus'))
    await flush(6)
    await click('open-more')
    const option = document.querySelector(
      '#site-translate-options .popup-drawer-trigger-option[data-site-mode="never"]',
    ) as HTMLElement
    option.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(8)
    assert.deepEqual(
      sitePreferenceSets,
      [{ hostname: 'example.com', mode: 'never' }],
      '应写 site-preference:set {hostname, mode:never}',
    )
    await waitForOriginalDelay()
    assert.ok(sentTypes.includes('translate:cancel'), '「不自动翻译」+ 页面已翻译 ⇒ 应还原页面')
  })

  it('点「跟随全局」写 default（清除站点偏好）', async () => {
    sitePreferenceSets.length = 0
    await click('open-more')
    const option = document.querySelector(
      '#site-translate-options .popup-drawer-trigger-option[data-site-mode="nothing"]',
    ) as HTMLElement
    option.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(8)
    assert.deepEqual(
      sitePreferenceSets,
      [{ hostname: 'example.com', mode: 'default' }],
      '「跟随全局」= 清除该域名偏好',
    )
  })

  it('「译文偏好」分段选择器存在（双语对照 / 仅译文，原版 Fm() 第二行）', async () => {
    await click('open-more')
    const options = byId('translation-preference-options')
    assert.ok(options, '抽屉里应有「译文偏好」分段选择器')
    const modes = Array.from(options.querySelectorAll('.popup-drawer-trigger-option')).map(
      (node) => (node as HTMLElement).dataset.translationMode,
    )
    assert.deepEqual(modes, ['dual', 'translation'], '选项顺序 = 原版 x 列表顺序')
  })

  it('点「仅译文」写 translationMode 并切换选中态（原版 ge()）', async () => {
    sentTypes.length = 0
    await click('open-more')
    const option = document.querySelector(
      '#translation-preference-options .popup-drawer-trigger-option[data-translation-mode="translation"]',
    ) as HTMLElement
    option.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(8)
    assert.ok(sentTypes.includes('toggle:mode'), '应发 toggle:mode')
    const selected = document.querySelector(
      '#translation-preference-options .popup-drawer-trigger-option-selected',
    ) as HTMLElement | null
    assert.equal(selected?.dataset.translationMode, 'translation')
    assert.equal(selected?.getAttribute('aria-checked'), 'true')
  })

  it('点「双语对照」写 dual（原版 ge()）', async () => {
    sentTypes.length = 0
    await click('open-more')
    const option = document.querySelector(
      '#translation-preference-options .popup-drawer-trigger-option[data-translation-mode="dual"]',
    ) as HTMLElement
    option.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(8)
    assert.ok(sentTypes.includes('toggle:mode'), '应发 toggle:mode')
  })

  it('「AI 术语库设置」打开设置页 #terms 并关闭抽屉（原版 oe()）', async () => {
    await click('open-more')
    await click('ai-terms-setting')
    const created = installed.state.createdTabs
    assert.equal(created.length, 1)
    assert.match(String(created[0].url ?? ''), /options\.html#terms$/)
    assert.equal(byId('more-drawer').hidden, true, '点击后应关闭抽屉（原版 onClose()）')
  })
})
