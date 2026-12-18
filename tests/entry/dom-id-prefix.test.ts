/**
 * 与原版同名的 DOM id 统一加 `mt-` 前缀（避免与原版扩展在页面/调试上下文同名冲突）。
 *
 * 只改 id 名称；选择器、样式与翻译逻辑保持等价。
 */

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

const read = (relative: string): string =>
  readFileSync(new URL(`../../${relative}`, import.meta.url), 'utf8')

const popupHtml = read('public/popup.html')
const optionsHtml = read('public/options.html')

describe('DOM id 避免与原版同名（mt- 前缀）', () => {
  it('popup / 划词弹窗：translate-button / open-options / simple-mode 两个 id 已加前缀', () => {
    assert.match(popupHtml, /id="mt-translate-button"/)
    assert.match(popupHtml, /id="mt-open-options"/)
    assert.doesNotMatch(popupHtml, /id="translate-button"/)
    assert.doesNotMatch(popupHtml, /id="open-options"/)

    const popupEntry = read('src/ui/popup/index.ts')
    assert.match(popupEntry, /el<HTMLButtonElement>\('mt-translate-button'\)/)
    assert.match(popupEntry, /el<HTMLButtonElement>\('mt-open-options'\)/)

    const simpleModeDialog = read('src/ui/popup/simple-mode-dialog.ts')
    assert.match(simpleModeDialog, /'mt-simple-mode-title'/)
    assert.match(simpleModeDialog, /'mt-simple-mode-details'/)
    assert.doesNotMatch(simpleModeDialog, /'simple-mode-title'/)
    assert.doesNotMatch(simpleModeDialog, /'simple-mode-details'/)

    const selectionUi = read('src/content/selection/ui.ts')
    assert.match(selectionUi, /id="mt-open-options"/)
    assert.doesNotMatch(selectionUi, /id="open-options"/)
  })

  it('options：原版同名 id 与分区锚点已加前缀', () => {
    for (const id of [
      'mt-general',
      'mt-services',
      'mt-ai',
      'mt-terms',
      'mt-ai-refined',
      'mt-selection_translation',
      'mt-mouse_hover',
      'mt-rules',
      'mt-shortcuts',
      'mt-import_export',
      'mt-about',
    ]) {
      assert.ok(optionsHtml.includes(`id="${id}"`), `应存在 #${id}`)
    }
    for (const id of [
      'general',
      'services',
      'ai',
      'terms',
      'ai-refined',
      'selection_translation',
      'mouse_hover',
      'rules',
      'shortcuts',
      'import_export',
      'about',
    ]) {
      assert.equal(optionsHtml.includes(`id="${id}"`), false, `不应残留旧 id="${id}"`)
    }

    const modern = read('src/ui/options-modern/index.ts')
    assert.match(modern, /sidebar\.id = 'mt-settings-v2-navigation'/)
    assert.match(modern, /'mt-settings-v2-search-title'/)
    assert.match(modern, /'mt-settings-v2-search-results'/)
    assert.match(modern, /mt-settings-v2-search-result-\$\{index\}/)
    assert.doesNotMatch(modern, /sidebar\.id = 'settings-v2-navigation'/)

    const confirmDialog = read('src/ui/components/confirm-dialog.ts')
    assert.match(confirmDialog, /heading\.id = 'mt-settings-v2-confirm-dialog-title'/)
  })
})
