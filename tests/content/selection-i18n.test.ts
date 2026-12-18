/**
 * 划词弹窗 / 浮标文案国际化（v1.36.5 原版走 locale 键，我方走自有 `ui_*` 文案源）。
 *
 * 覆盖：
 * - 无扩展 API / 未载入语言包 ⇒ 保持中文 fallback（单测与扩展外环境）；
 * - `loadSelectionLocale` 按 `interfaceLanguage` / 浏览器界面语言载入 `_locales`；
 * - 浮标引导、弹窗菜单与按钮文案随语言切换。
 */

import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it } from 'node:test'
import { JSDOM } from 'jsdom'

import {
  closeSelectionModal,
  loadSelectionLocale,
  openSelectionModal,
  removeSelectionButton,
  removeSelectionModal,
  showSelectionButton,
  type SelectionRecord,
} from '../../src/content/selection/ui.ts'

let dom: JSDOM
let document: Document
let window: Window

const originalFetch = globalThis.fetch
const originalChrome = (globalThis as { chrome?: unknown }).chrome

function makeRecord(): SelectionRecord {
  return {
    id: 1,
    originalText: 'hello',
    contextText: '',
    selectionRect: null,
    source: 'icon',
    structure: 'result',
    result: { translation: '你好' },
    isWord: true,
    sourceLanguage: 'en',
    targetLanguage: 'zh-CN',
  }
}

function buttonGuide(): HTMLElement | null {
  const host = document.getElementById('immersive-translate-selection-translation-button')
  return host?.shadowRoot?.querySelector<HTMLElement>('.imt-selection-translation-guide') ?? null
}

function modalRoot(): HTMLElement | null {
  const host = document.getElementById('immersive-translate-modal-selection-root')
  return host?.shadowRoot?.querySelector<HTMLElement>('.immersive-translate-modal') ?? null
}

beforeEach(() => {
  dom = new JSDOM('<!doctype html><body><p>原文</p></body>', { url: 'https://example.com/page' })
  document = dom.window.document
  window = dom.window as unknown as Window
  const g = globalThis as Record<string, unknown>
  g.document = document
  g.window = window
  g.Node = dom.window.Node
  g.Element = dom.window.Element
  g.HTMLElement = dom.window.HTMLElement
  g.MouseEvent = dom.window.MouseEvent
  g.KeyboardEvent = dom.window.KeyboardEvent
  g.scrollX = 0
  g.scrollY = 0
  g.innerWidth = 1280
  g.innerHeight = 800
  g.localStorage = dom.window.localStorage
  removeSelectionButton()
  removeSelectionModal()
})

afterEach(() => {
  closeSelectionModal({ notify: false })
  removeSelectionButton()
  globalThis.fetch = originalFetch
  if (originalChrome === undefined) delete (globalThis as { chrome?: unknown }).chrome
  else (globalThis as { chrome?: unknown }).chrome = originalChrome
})

describe('selection 文案 i18n（原版 ue(key) 等价）', () => {
  it('未载入语言包 ⇒ 保持中文 fallback（guide / 菜单 / 弹窗标题）', () => {
    showSelectionButton({
      x: 10,
      y: 20,
      mode: 'mini',
      triggerModeForIcon: 'click',
      showGuide: true,
      onClick: () => {},
    })
    assert.equal(buttonGuide()?.textContent, '悬停小圆点翻译')
    openSelectionModal({ record: makeRecord(), hooks: { services: [] } })
    const root = modalRoot()!
    root.querySelector<HTMLElement>('[data-action="menu-toggle"]')!.click()
    assert.match(root.textContent ?? '', /禁用划词翻译/)
    assert.equal(root.querySelector<HTMLElement>('[data-action="close"]')?.title, '关闭')
  })

  it('载入英文语言包 ⇒ guide / 菜单 / 错误重试按钮走英文文案', async () => {
    const messages: Record<string, { message: string }> = {
      ui_f01ed65b: { message: 'Hover over the dot to translate' },
      ui_3fc1b970: { message: 'Disable selection translation' },
      ui_887d239b: { message: 'Turn off until next visit' },
      ui_abffe29b: { message: 'Close' },
      ui_cb5bba7f: { message: 'Click to retry' },
      ui_0904ca10: { message: 'You can re-enable it in {1}' },
      ui_7debf9cb: { message: 'Settings' },
    }
    ;(globalThis as { chrome?: unknown }).chrome = {
      runtime: { getURL: (path: string) => `chrome-extension://test/${path}` },
      i18n: { getUILanguage: () => 'en-US' },
    }
    globalThis.fetch = (async () => ({
      json: async () => messages,
    })) as unknown as typeof fetch
    await loadSelectionLocale('en')

    showSelectionButton({
      x: 10,
      y: 20,
      mode: 'mini',
      triggerModeForIcon: 'click',
      showGuide: true,
      onClick: () => {},
    })
    assert.equal(buttonGuide()?.textContent, 'Hover over the dot to translate')

    openSelectionModal({ record: makeRecord(), hooks: { services: [] } })
    const root = modalRoot()!
    assert.equal(root.querySelector<HTMLElement>('[data-action="close"]')?.title, 'Close')
    // 打开菜单后检查菜单项 + 重新开启提示
    root.querySelector<HTMLElement>('[data-action="menu-toggle"]')!.click()
    const text = root.textContent ?? ''
    assert.match(text, /Disable selection translation/)
    assert.match(text, /You can re-enable it in Settings/)

    // 错误态重试按钮
    openSelectionModal({
      record: { ...makeRecord(), id: 2, structure: 'error', errorMessage: '', result: undefined },
      hooks: { services: [] },
    })
    const retry = modalRoot()!.querySelector<HTMLElement>('[data-action="retry"]')
    assert.equal(retry?.textContent, 'Click to retry')
  })
})
