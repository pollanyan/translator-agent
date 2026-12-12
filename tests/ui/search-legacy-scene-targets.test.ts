/**
 * 「翻译服务」页的**场景服务行**的 `data-settings-target`（F-357）。
 *
 * 背景：搜索注册表里的 `services.webpage` / `services.selection-translation` /
 * `services.mouse-hover` 三条，其目标节点由 **legacy** `src/ui/options/index.ts`
 * 的 `renderSceneServices()` **运行时**生成（`row.dataset.settingsTarget = scene.target`）
 * ⇒ 静态 HTML 里没有，必须真机/真 DOM 验证。
 *
 * ⚠️ 入口模块状态是**模块级**的，只能加载一次 ⇒ 本文件与
 *   `tests/ui/search-item-availability.test.ts`（现代页）**必须分文件**。
 *
 * 真机取证：`tools/audit-search-registry-runtime.mjs` ⇒
 *   `services.webpage` 目标存在 = true（真机 DOM）。
 */
import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from '../entry/mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

const CONFIG = {
  targetLanguage: 'ja',
  sourceLanguage: 'auto',
  translationService: 'bing',
  translationMode: 'dual',
  translationPosition: 'before',
  translationArea: 'body',
  sameLangCheck: false,
  aiTranslatedCheck: true,
  immediateTranslationTextCount: 8000,
  isShowContextMenu: false,
  loadingTheme: 'text',
  selectTranslationFont: 'serif',
  enableMachineTranslateTerms: true,
  termsDomainWithSelf: false,
  translationLanguagePairs: ['zh-CN:zh-TW'],
  generalRule: {
    translationTheme: 'underline',
    paragraphMinTextCount: 7,
    isTranslateTitle: false,
    enableSiteAutoTranslate: false,
    glossaries: [{ k: 'LLM', v: '' }],
  },
  builtinProviderOverrides: {},
}

before(async () => {
  installed = installChromeMock({
    storage: { immersiveTranslateConfig: CONFIG },
    sendMessage: (message: unknown) => {
      const msg = message as { type: string }
      switch (msg.type) {
        case 'config:get':
          return { ok: true, data: { value: CONFIG } }
        case 'services:list':
          return { ok: true, data: { services: [{ id: 'bing', name: '必应' }] } }
        case 'rule:match':
          return { ok: true, data: { ruleIds: [], total: 808, matched: [] } }
        case 'ai-settings:get':
          return { ok: true, data: { settings: { enableAiContext: false } } }
        default:
          return { ok: true, data: {} }
      }
    },
  })
  dom = installDom('options.html')
  dom.window.confirm = () => true
  await import('../../src/ui/options/index.ts')
  await flush(10)
})

after(() => {
  dom.restore()
  installed.restore()
})

describe('翻译服务页的场景服务行（F-357）', () => {
  it('三个场景行都有 data-settings-target（搜索能定位到）', () => {
    for (const target of [
      'services.webpage',
      'services.selection-translation',
      'services.mouse-hover',
    ]) {
      const row = document.querySelector<HTMLElement>(`[data-settings-target="${target}"]`)
      assert.ok(row, `缺少场景行 ${target}`)
      // 原版渲染时就给可定位节点写 `tabIndex:-1`（`focus()` 的前提）
      assert.equal(row.tabIndex, -1, `${target} 应带 tabIndex=-1`)
    }
  })

  it('场景行内含下拉控件（不是空壳）', () => {
    for (const target of [
      'services.webpage',
      'services.selection-translation',
      'services.mouse-hover',
    ]) {
      const row = document.querySelector<HTMLElement>(`[data-settings-target="${target}"]`)
      assert.ok(row)
      const select = row.querySelector('select')
      assert.ok(select, `${target} 内应有下拉`)
      assert.ok(select.getAttribute('aria-label'), `${target} 的下拉应有可访问名称（aria-label）`)
    }
  })
})
