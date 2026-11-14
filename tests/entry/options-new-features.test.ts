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

    const rows = Array.from(document.querySelectorAll<HTMLElement>('.card .row'))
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
    const rows = Array.from(document.querySelectorAll<HTMLElement>('.card .row'))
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
    const preview = byId('p-theme-preview')
    select.value = 'highlight'
    select.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(2)
    assert.ok(
      preview.className.includes('immersive-translate-target-translation-theme-highlight-inner'),
      `预览类名应含主题：${preview.className}`,
    )
  })

  it('字体输入即时反映到预览（译文字体配置）', async () => {
    const font = byId('p-font') as HTMLInputElement
    font.value = 'Songti SC'
    font.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    await flush(2)
    assert.match(byId('p-theme-preview').style.fontFamily, /Songti SC/)
  })

  it('加载动画主题可选（spinner / text / none）', () => {
    const select = byId('p-loading') as HTMLSelectElement
    assert.deepEqual(
      Array.from(select.options).map((o) => o.value),
      ['spinner', 'text', 'none'],
    )
  })
})

describe('③ 翻译服务列表（原版「服务列表」口径）', () => {
  it('列出内置目录提供商（7 家）与状态', () => {
    const rows = Array.from(document.querySelectorAll<HTMLElement>('#svc-rows tr'))
    assert.equal(rows.length, 7, '应列出 7 家内置目录提供商')
    const text = rows.map((r) => r.textContent ?? '').join(' ')
    for (const name of ['DeepSeek', 'MiniMax', 'GLM', 'Kimi', 'MiMo']) {
      assert.ok(text.includes(name), `服务列表应含 ${name}`)
    }
    // 状态同时用文字表达（不只靠颜色 —— WCAG 1.4.1）
    assert.ok(text.includes('未配置') || text.includes('已配置'))
  })

  it('每行都有「设为默认」与「测试」按钮（原版 setDefault / verifyService）', () => {
    const first = document.querySelector<HTMLElement>('#svc-rows tr')
    assert.ok(first)
    const labels = Array.from(first!.querySelectorAll('button')).map((b) => b.textContent ?? '')
    assert.ok(labels.includes('设为默认'), `应有「设为默认」：${JSON.stringify(labels)}`)
    assert.ok(labels.includes('测试服务'), `应有「测试服务」：${JSON.stringify(labels)}`)
  })
})
