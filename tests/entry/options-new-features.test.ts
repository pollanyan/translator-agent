/**
 * options 新增能力的单元测试（2026-11-13 用户反馈轮）。
 *
 * 覆盖：
 *  ① **配置全盘搜索**（用户明确要求）：命中行保留并高亮、未命中隐藏、
 *     命中数量播报、清空后恢复；
 *  ② **译文显示样式**：主题 24 项全集（原版 v1.34.4）、字体写入、
 *     loading 主题、预览类名；
 *  ③ **AI 上下文（精翻）**：`enableAiContext` 打开时 content 生成
 *     标题 + 摘要并随请求上送。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

const byId = (id: string) => document.getElementById(id) as HTMLElement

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
                generalRule: { translationTheme: 'underline' },
                glossaries: [],
                translationLanguagePairs: ['zh-CN:zh-TW'],
                selectTranslationFont: '',
                loadingTheme: 'spinner',
              },
            },
          }
        case 'ai-settings:get':
          return { ok: true, data: { settings: { enableAiContext: false } } }
        case 'service-ai-settings:get':
          return { ok: true, data: { enableAiContext: false, value: {}, defaults: {} } }
        case 'service-ai-settings:set':
          return { ok: true, data: { serviceId: msg.payload?.serviceId } }
        default:
          return { ok: true, data: {} }
      }
    },
  })
  dom = installDom('options.html')
  await import('../../src/ui/options/index.ts')
  await flush(10)
})

after(() => {
  dom.restore()
  installed.restore()
})

describe('① 配置全盘搜索', () => {
  it('输入关键词：命中行保留并高亮，未命中行隐藏', async () => {
    const input = byId('config-search-input') as HTMLInputElement
    input.value = '术语库'
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    await flush(2)

    // v0.0.149：原版形态的行不是 `.row`（导入/导出是 `.settings-v2-form-row`，
    // 场景页是 `.settings-v2-switch-row` …）⇒ 断言必须覆盖这些真实行类。
    const rows = Array.from(
      document.querySelectorAll<HTMLElement>(
        '.card .row, .settings-v2-form-row, .settings-v2-shortcut-row, .settings-v2-switch-row',
      ),
    )
    const hits = rows.filter((r) => r.classList.contains('config-hit'))
    const hidden = rows.filter((r) => r.classList.contains('config-hidden'))
    assert.ok(hits.length > 0, '应有命中的配置行')
    assert.ok(hidden.length > 0, '应有被隐藏的配置行')
    // 命中的行必须包含关键词
    assert.ok(hits.some((r) => r.textContent?.includes('术语库')))
    // 状态区给出命中数量
    const status = byId('config-search-status').textContent ?? ''
    assert.match(status, /\d+/)
  })

  it('清空关键词：全部恢复显示、高亮清空', async () => {
    const input = byId('config-search-input') as HTMLInputElement
    input.value = ''
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    await flush(2)
    const rows = Array.from(
      document.querySelectorAll<HTMLElement>(
        '.card .row, .settings-v2-form-row, .settings-v2-shortcut-row, .settings-v2-switch-row',
      ),
    )
    assert.equal(rows.filter((r) => r.classList.contains('config-hidden')).length, 0)
    assert.equal(rows.filter((r) => r.classList.contains('config-hit')).length, 0)
    assert.equal(byId('config-search-status').textContent, '')
  })

  it('搜索框语义正确（<search> + input[type=search] + 关联 label）', () => {
    const input = byId('config-search-input') as HTMLInputElement
    assert.equal(input.tagName, 'INPUT')
    assert.equal(input.type, 'search')
    const label = document.querySelector('label[for="config-search-input"]')
    assert.ok(label, '应有与搜索框关联的 label')
    assert.ok(input.closest('search'), '搜索框应放在 <search> 元素内')
  })

  it('命中别的分区时自动切换侧栏高亮（data-section，不是 data-panel）', async () => {
    // 「重置设置」只在 import_export 分区。此前搜索分支误读 dataset.panel
    // （那是 AI Tab 的键）⇒ 高亮永远不切。先清空避免上一个用例的状态干扰。
    const input = byId('config-search-input') as HTMLInputElement
    input.value = ''
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    await flush(2)
    input.value = '重置设置'
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    await flush(3)
    const importLink = document.querySelector<HTMLElement>('.nav-item[data-nav="import_export"]')!
    assert.ok(importLink.classList.contains('active'), '命中项在 import_export ⇒ 应切换高亮')
  })
})

describe('② 译文显示样式', () => {
  it('主题下拉是原版 v1.34.4 的 24 项全集', () => {
    const select = byId('p-theme') as HTMLSelectElement
    const values = Array.from(select.options).map((o) => o.value)
    assert.equal(values.length, 24)
    for (const expected of [
      'none',
      'underline',
      'dashedBorder',
      'solidBorder',
      'mask',
      'opacity',
      'dotted',
      'dividingLine',
      'highlight',
      'marker',
      'marker2',
      'blockquote',
      'weakening',
      'grey',
      'paper',
      'italic',
      'bold',
      'thinDashed',
      'wavy',
      'nativeDotted',
      'nativeDashed',
      'nativeUnderline',
      'background',
      'dashed',
    ]) {
      assert.ok(values.includes(expected), `主题全集应含 ${expected}`)
    }
  })

  it('选主题后预览元素带上同名类名（实时预览）', async () => {
    const select = byId('p-theme') as HTMLSelectElement
    // 原版预览是两层 <font>（options/entry.js:36600 `v()`）：
    // 外层 `ih(theme,false,[],false)`、内层 `oh(theme)`。
    const outer = byId('p-theme-preview-outer')
    const inner = byId('p-theme-preview-inner')
    select.value = 'highlight'
    select.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(2)
    assert.ok(
      inner.className.includes('immersive-translate-target-translation-theme-highlight-inner'),
      `预览内层类名应含主题：${inner.className}`,
    )
    assert.ok(
      outer.className.includes('immersive-translate-target-translation-theme-highlight'),
      `预览外层类名应含主题：${outer.className}`,
    )
  })

  it('字体输入即时反映到预览（译文字体配置）', async () => {
    const font = byId('p-font') as HTMLInputElement
    font.value = 'Songti SC'
    font.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    await flush(2)
    assert.match(byId('p-theme-preview-inner').style.fontFamily, /Songti SC/)
  })

  it('加载动画主题可选（spinner / text / none）', () => {
    const select = byId('p-loading') as HTMLSelectElement
    assert.deepEqual(
      Array.from(select.options).map((o) => o.value),
      ['spinner', 'text', 'none'],
    )
  })
})

describe('③ 翻译服务分区（DeepSeek 两态 · 2026-11-14 方案 §1.3）', () => {
  it('第一态：只列**用户配置过的**服务，未配置的不占位', () => {
    const rows = Array.from(document.querySelectorAll<HTMLElement>('.settings-v2-service'))
    // 测试环境没有任何凭据 / 自定义提供商 ⇒ 列表为空（不是预置 7 家）
    assert.equal(rows.length, 0, '未配置服务时不应列出任何行')
    // 空态提示可见
    const empty = document.getElementById('svc-empty')
    assert.ok(empty, '应有空态容器')
    assert.notEqual(getComputedStyle(empty!).display, 'none', '无服务时空态应可见')
  })

  it('第一态：提供「+ 添加模型提供商」入口', () => {
    const add = document.getElementById('svc-add')
    assert.ok(add, '应有「添加模型提供商」按钮')
  })

  it('第二态：编辑态为 dialog，点「添加模型提供商」默认停在「第三方模型提供商」（2026-12-16 用户要求）', async () => {
    const editor = document.getElementById('svc-editor')
    assert.ok(editor, '应有编辑态容器')
    assert.equal(editor.tagName, 'DIALOG', '编辑态应为 dialog（弹窗配置）')
    byId('svc-add').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(8)
    const activeTab = document.querySelector('.tab.active')
    assert.equal(activeTab?.textContent?.trim(), '第三方模型提供商')
    assert.ok(document.getElementById('pane-catalog')?.classList.contains('active'))
    assert.equal(document.getElementById('pane-custom')?.classList.contains('active'), false)
  })

  it('配置界面：无「恢复为默认设置」按钮；测试按钮改名「测速」；测速提示就近且删除末尾提示', async () => {
    assert.equal(document.getElementById('svc-editor-reset'), null, '恢复为默认设置按钮已删除')
    const verify = document.getElementById('svc-editor-verify')
    assert.equal(verify?.textContent?.trim(), '测速', '测试按钮应改名为「测速」')
    // 2026-12-16 用户要求：删除配置页末尾的 b-status / c-status 提示与主界面末尾提示
    assert.equal(document.getElementById('b-status'), null, 'b-status 末尾提示应删除')
    assert.equal(document.getElementById('c-status'), null, 'c-status 末尾提示应删除')
    assert.equal(document.getElementById('svc-status'), null, 'svc-status 页面末尾提示应删除')
    // 免费引擎头部测速提示应在「测速」按钮左侧（抽屉内就近显示）
    const verifyStatus = document.getElementById('svc-editor-verify-status')
    assert.ok(verifyStatus, '应有头部测速状态元素')
    assert.equal(verifyStatus!.nextElementSibling, verify, '测速提示应在「测速」按钮左侧')
    assert.equal(verifyStatus!.parentElement?.className.includes('service-setting-footer'), true)
    // 大模型配置的测速提示在各自「测速」按钮左侧
    const bTestStatus = document.getElementById('b-test-status')
    assert.equal(bTestStatus?.nextElementSibling?.id, 'b-test')
    const cTestStatus = document.getElementById('c-test-status')
    assert.equal(cTestStatus?.nextElementSibling?.id, 'c-test')
  })

  it('第二态：自定义模型表单字段齐全（Provider ID / 显示名称 / API 地址 / API 协议 / API 密钥）', () => {
    for (const id of ['c-id', 'c-name', 'c-url', 'c-protocol', 'c-key']) {
      assert.ok(document.getElementById(id), `应有字段 ${id}`)
    }
    // 2026-11-29（用户要求 3）：「检测连通」改名「测速」，并移到 API 密钥右侧
    const test = document.getElementById('c-test')
    assert.ok(test, '应有「测速」按钮')
    assert.equal(test!.textContent?.trim(), '测速')
    assert.ok(
      test!.closest('.field-with-action'),
      '「测速」应在 API 密钥输入框右侧（同一 field 容器内）',
    )
  })
})
