/**
 * 文章术语「手动添加术语」卡片单测（原版 `sP` 手动选区卡片 DOM/交互）。
 */

import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import { JSDOM } from 'jsdom'

import {
  hideManualTermCard,
  showManualTermCard,
} from '../../src/content/article-terminology/manual-card.ts'
import {
  loadActiveContentLocale,
  resetContentLocaleCache,
} from '../../src/content/locale-messages.ts'

let dom: JSDOM
let document: Document

beforeEach(() => {
  dom = new JSDOM('<!doctype html><body></body>', { url: 'https://example.com/page' })
  document = dom.window.document
  const g = globalThis as Record<string, unknown>
  g.document = document
  g.window = dom.window as unknown as Window
  g.HTMLElement = dom.window.HTMLElement
  g.Node = dom.window.Node
  g.MouseEvent = dom.window.MouseEvent
  g.KeyboardEvent = dom.window.KeyboardEvent
  hideManualTermCard()
  resetContentLocaleCache()
})

function host(): HTMLElement | null {
  return document.getElementById('immersive-translate-article-terminology-manual-card-root')
}

function card(): HTMLElement | null {
  return (
    host()?.shadowRoot?.querySelector<HTMLElement>('.imt-article-terminology-manual-card') ?? null
  )
}

const rect = {
  left: 100,
  top: 100,
  right: 180,
  bottom: 120,
  width: 80,
  height: 20,
} as DOMRect

describe('文章术语手动选区卡片', () => {
  it('载入英文语言包后卡片可见文案走英文（i18n key，不再硬编码中文）', async () => {
    const originalFetch = globalThis.fetch
    const originalChrome = (globalThis as { chrome?: unknown }).chrome
    ;(globalThis as { chrome?: unknown }).chrome = {
      runtime: { getURL: (path: string) => `chrome-extension://test/${path}` },
      i18n: { getUILanguage: () => 'en-US' },
    }
    const messages: Record<string, { message: string }> = {
      ui_b3d3ab42: { message: 'Add term manually' },
      ui_4d69dbdf: { message: 'Original' },
      ui_94faed90: { message: 'Current translation' },
      ui_f8693cf2: { message: 'Edited translation' },
      ui_b4d1f260: { message: 'Add to glossary' },
      ui_03dfca46: { message: 'The current translation updates immediately.' },
      ui_3a43a4e2: { message: 'AI Terminology Details' },
      ui_abffe29b: { message: 'Close' },
    }
    globalThis.fetch = (async () => ({
      json: async () => messages,
    })) as unknown as typeof fetch
    try {
      await loadActiveContentLocale('en')
      showManualTermCard({
        anchorRect: rect,
        source: 'world records',
        wrongTarget: '世界纪录',
        correctTarget: '世界纪录',
        sourceLanguageLabel: 'English',
        targetLanguageLabel: 'Chinese',
        onSave: async () => ({ ok: true, canUndo: true }),
      })
      const root = card()!
      assert.equal(root.getAttribute('aria-label'), 'Add term manually')
      const text = root.textContent ?? ''
      assert.match(text, /Original · English/)
      assert.match(text, /Current translation · Chinese/)
      assert.match(text, /Edited translation/)
      assert.match(text, /Add to glossary/)
      assert.match(text, /AI Terminology Details/)
      assert.equal(
        root.querySelector<HTMLElement>('[aria-label="Close"]')?.getAttribute('aria-label'),
        'Close',
      )
    } finally {
      globalThis.fetch = originalFetch
      if (originalChrome === undefined) delete (globalThis as { chrome?: unknown }).chrome
      else (globalThis as { chrome?: unknown }).chrome = originalChrome
      resetContentLocaleCache()
    }
  })

  it('渲染原版结构：原文/当前译文/修改译文/保存/详情；AI 反查填充原文', async () => {
    showManualTermCard({
      anchorRect: rect,
      source: '',
      wrongTarget: '世界纪录',
      correctTarget: '世界纪录',
      sourceLanguageLabel: '英语',
      targetLanguageLabel: '中文',
      resolveSource: async () => 'world records',
      onSave: async () => ({ ok: true, canUndo: true }),
    })
    const root = card()
    assert.ok(root)
    assert.equal(root!.getAttribute('role'), 'dialog')
    assert.equal(root!.getAttribute('aria-label'), '手动添加术语')
    assert.match(root!.textContent ?? '', /英语/)
    assert.match(root!.textContent ?? '', /当前译文/)
    assert.match(root!.textContent ?? '', /修改译文/)
    const inputs = root!.querySelectorAll<HTMLInputElement>(
      '.imt-article-terminology-hover-card__input',
    )
    assert.equal(inputs.length, 2)
    await new Promise((resolve) => setTimeout(resolve, 0))
    assert.equal(inputs[0]!.value, 'world records')
    assert.equal(inputs[1]!.value, '世界纪录')
    assert.ok(root!.querySelector('.imt-article-terminology-manual-card__save'))
    assert.ok(root!.querySelector('.imt-article-terminology-manual-card__details'))
  })

  it('保存成功后按钮变为取消添加，点击触发 onUndo', async () => {
    const saved: Array<{ source: string; correctTarget: string }> = []
    let undone = 0
    showManualTermCard({
      anchorRect: rect,
      source: 'world records',
      wrongTarget: '世界纪录',
      correctTarget: '世界纪录',
      sourceLanguageLabel: '英语',
      targetLanguageLabel: '中文',
      onSave: async (payload) => {
        saved.push(payload)
        return { ok: true, canUndo: true }
      },
      onUndo: async () => {
        undone += 1
        return { ok: true }
      },
    })
    const root = card()!
    const save = root.querySelector<HTMLButtonElement>(
      '.imt-article-terminology-manual-card__save',
    )!
    save.click()
    await new Promise((resolve) => setTimeout(resolve, 0))
    assert.deepEqual(saved, [{ source: 'world records', correctTarget: '世界纪录' }])
    assert.match(save.textContent ?? '', /取消添加/)
    save.click()
    await new Promise((resolve) => setTimeout(resolve, 0))
    assert.equal(undone, 1)
    assert.match(save.textContent ?? '', /添加到术语库/)
  })

  it('原文识别失败展示提示；Escape / 外部点击关闭卡片', async () => {
    showManualTermCard({
      anchorRect: rect,
      source: '',
      wrongTarget: '世界纪录',
      correctTarget: '世界纪录',
      sourceLanguageLabel: '英语',
      targetLanguageLabel: '中文',
      resolveSource: async () => undefined,
      onSave: async () => ({ ok: true }),
    })
    await new Promise((resolve) => setTimeout(resolve, 0))
    assert.match(
      card()?.querySelector('.imt-article-terminology-manual-card__error')?.textContent ?? '',
      /原文识别失败/,
    )
    document.dispatchEvent(
      new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
    assert.equal(host(), null)

    showManualTermCard({
      anchorRect: rect,
      source: 'world records',
      wrongTarget: '世界纪录',
      correctTarget: '世界纪录',
      sourceLanguageLabel: '英语',
      targetLanguageLabel: '中文',
      onSave: async () => ({ ok: true }),
    })
    assert.ok(host())
    document.body.dispatchEvent(new dom.window.MouseEvent('mousedown', { bubbles: true }))
    assert.equal(host(), null)
  })
})
