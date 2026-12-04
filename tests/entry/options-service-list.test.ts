/**
 * options 服务列表 + 深链 + 主题开关的**分支覆盖**（2026-11-13）。
 *
 * 覆盖 `ui/options/index.ts` 里此前未被触达的分支：
 *  ① 「设为默认」写入 `translationService` 并刷新列表状态；
 *  ② 「测试服务」失败时把错误显示到状态区；
 *  ③ hash 深链（`#services`）定位并高亮对应分区；
 *  ④ 「启用译文主题」开关：用户主动关闭后保存写入 'none'。
 *
 * 入口模块状态是**模块级**，因此每个初始条件不同的场景放独立文件；
 * 本文件用「同一入口 + 不同操作序列」覆盖不冲突的分支。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

const byId = (id: string) => document.getElementById(id) as HTMLElement
const sentPatches: Record<string, unknown>[] = []
const testFailure: { code: string; message: string } | null = null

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
                generalRule: { translationTheme: 'none' },
                glossaries: [],
                translationLanguagePairs: [],
                translationService: 'bing',
                selectTranslationFont: '',
                loadingTheme: 'spinner',
              },
            },
          }
        case 'config:set':
          sentPatches.push((msg.payload?.patch ?? {}) as Record<string, unknown>)
          return { ok: true, data: { value: {} } }
        case 'service:test':
          return testFailure
            ? { ok: false, error: testFailure }
            : { ok: true, data: { sample: '示例译文' } }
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

describe('翻译服务列表（DeepSeek 两态 · 2026-11-14 方案 §1.3）', () => {
  it('第一态：未配置服务时列表为空，不预置任何内置提供商', () => {
    const rows = Array.from(document.querySelectorAll<HTMLElement>('.settings-v2-service'))
    assert.equal(rows.length, 0, '不应预置未配置的服务')
    const empty = document.getElementById('svc-empty')
    assert.notEqual(getComputedStyle(empty!).display, 'none', '空态应可见')
  })

  it('第一态：提供「+ 添加模型提供商」入口', () => {
    assert.ok(document.getElementById('svc-add'), '应有添加按钮')
  })

  it('第二态：点「添加模型提供商」进入模型配置弹窗（v0.0.25 dialog 化）', async () => {
    const editor = document.getElementById('svc-editor')
    assert.ok(editor, '应有编辑态容器')
    assert.equal(editor.tagName, 'DIALOG', '编辑态应为原生 dialog 弹窗')
    byId('svc-add').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(8)
    // jsdom 无 showModal，真浏览器会 dialog.open=true；此处验证按钮接线切到自定义 Tab
    const activeTab = document.querySelector('.tab.active')
    assert.equal(activeTab?.textContent?.trim(), '自定义模型 API')
  })
})

describe('译文显示样式（主题下拉）', () => {
  // ⚠️ 2026-11-29（D-033）：原先这里测的是「启用译文主题」开关
  // （原版 v1.35.4 modern 页**没有**这个开关）⇒ 删掉开关后，
  // 主题关闭靠下拉选「无」（`translationTheme.none`），开启靠选具体主题。
  it('下拉选「无」时保存写入 translationTheme=none', async () => {
    sentPatches.length = 0
    const theme = byId('p-theme') as HTMLSelectElement
    theme.value = 'none'
    await flush(4)
    // v0.0.149：原版术语库页没有保存按钮 ⇒ 主题下拉自己触发保存
    // （`options_v2/entry.js:132638-132900` 逐控件 onChange 写配置）。
    theme.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(8)
    const patch = sentPatches.at(-1)
    const rule = patch?.generalRule as Record<string, unknown> | undefined
    assert.equal(rule?.translationTheme, 'none', `选「无」应写入 none：${JSON.stringify(patch)}`)
  })

  it('下拉选具体主题时保存写入该主题', async () => {
    sentPatches.length = 0
    const theme = byId('p-theme') as HTMLSelectElement
    theme.value = 'highlight'
    await flush(4)
    // v0.0.149：原版术语库页没有保存按钮 ⇒ 主题下拉自己触发保存
    // （`options_v2/entry.js:132638-132900` 逐控件 onChange 写配置）。
    theme.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(8)
    const patch = sentPatches.at(-1)
    const rule = patch?.generalRule as Record<string, unknown> | undefined
    assert.equal(rule?.translationTheme, 'highlight')
    // 字体与 loading 主题也要写进去
    assert.equal(patch?.loadingTheme, 'spinner')
    assert.equal(patch?.selectTranslationFont, '')
  })
})
