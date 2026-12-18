/**
 * popup 新增能力的分支覆盖（2026-11-13）。
 *
 * 覆盖：
 *  ① 主按钮双态：已翻译时翻转「显示原文」→ `translate:cancel`；
 *  ② 主按钮 / [A] 模式键的快捷键标注从 manifest 动态读；
 *  ③ AI 精翻开关 → `service-ai-settings:set`；失败时回滚开关状态并显示错误；
 *  ④ 服务分组 / footer 设置入口。
 *  （2026-11-17：原独立「显示原文/取消翻译」按钮与「更多翻译服务」深链按钮
 *   已按原版删除，相关断言改为验证新结构。）
 *
 * 入口模块只加载一次，故本文件只放「同一入口 + 不同操作序列」的场景。
 */

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

const byId = (id: string) => document.getElementById(id) as HTMLElement
const sentTypes: string[] = []
const sentPatches: Record<string, unknown>[] = []
const aiSettingsState: Record<string, { enableAiContext?: boolean; assistantId?: string }> = {}
let aiSetFails = false
let statusPayload: Record<string, unknown> = {
  translated: false,
  mode: 'dual',
  translatedCount: 0,
  running: false,
}

before(async () => {
  installed = installChromeMock({
    sendMessage: (message: unknown) => {
      const msg = message as { type: string; payload?: Record<string, unknown> }
      sentTypes.push(msg.type)
      switch (msg.type) {
        case 'services:list':
          return {
            ok: true,
            data: {
              services: [
                { id: 'bing', name: '微软翻译', group: 'free', isAI: false },
                { id: 'google', name: '谷歌翻译', group: 'free', isAI: false },
                { id: 'acme', name: 'Acme 网关', group: 'custom', isAI: true },
              ],
            },
          }
        case 'config:get':
          return {
            ok: true,
            data: {
              value: {
                translationService: 'acme',
                aiAssistants: [{ id: 'expert-a', name: '专家 A' }],
                customAiAssistants: [{ id: 'custom-expert', name: '自定义专家' }],
              },
            },
          }
        case 'status:query':
          return { ok: true, data: statusPayload }
        case 'ai-settings:get':
          return { ok: true, data: { settings: { enableAiContext: false } } }
        case 'service-ai-settings:get': {
          // 与后台真实响应一致：完整设置放 `value`，顶层只冗余 `enableAiContext`。
          const serviceId = String(msg.payload?.serviceId ?? '')
          const state = {
            enableAiContext: false,
            assistantId: 'common',
            ...aiSettingsState[serviceId],
          }
          return {
            ok: true,
            data: { enableAiContext: state.enableAiContext, value: state },
          }
        }
        case 'service-ai-settings:set': {
          if (aiSetFails) return { ok: false, error: { code: 'x', message: '保存失败' } }
          const serviceId = String(msg.payload?.serviceId ?? '')
          const patch = (msg.payload?.patch ?? {}) as Record<string, unknown>
          aiSettingsState[serviceId] = { ...aiSettingsState[serviceId], ...patch }
          sentPatches.push({
            serviceId,
            enableAiContext: patch.enableAiContext,
            assistantId: patch.assistantId,
          })
          return { ok: true, data: { ...aiSettingsState[serviceId] } }
        }
        case 'ai-settings:set':
          if (aiSetFails) return { ok: false, error: { code: 'x', message: '保存失败' } }
          sentPatches.push((msg.payload?.patch ?? {}) as Record<string, unknown>)
          return { ok: true, data: {} }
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

async function click(id: string): Promise<void> {
  byId(id).dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
  await flush(8)
}

describe('popup：主按钮双态（原版无独立「显示原文」按钮）', () => {
  // 原版 popup.js:97243-97287 `oie()`：**只有一个主按钮**，文案在
  // 「翻译」/「显示原文」之间翻转 ⇒ 不存在独立的 restore 按钮。
  /**
   * 触发一次状态刷新。
   *
   * popup 用 `setInterval(..., 2000)` 轮询状态；测试里等 2s 不现实，
   * 而 popup 同时在 `focus` 时立即刷新（真实场景：用户翻译完再打开 popup），
   * 这里就派发 focus 事件。
   */
  async function refresh(): Promise<void> {
    dom.window.dispatchEvent(new dom.window.Event('focus'))
    await flush(6)
  }

  it('快捷键标注不依赖状态查询：init 同步设置（v0.0.21 回归）', () => {
    // 真 bug 回归：此前 updateTranslateButton 只在 renderPageStatus 里调用，
    // 而 loadPageStatus() 在 currentTabId=null（popup 作为独立页/无网页标签）时
    // early return ⇒ 主按钮标注永不出。现 init 同步调用一次，与状态无关。
    // 运行层面：init 后按钮已带快捷键后缀（无需 refresh）。
    assert.match(
      byId('mt-translate-button').textContent ?? '',
      /\([^)]+\)/,
      'init 后主按钮应已带快捷键标注，不依赖 status:query',
    )
    // 源码层面：updateTranslateButton(false) 在 init 的同步段、loadPageStatus 之前
    const src = readFileSync(new URL('../../src/ui/popup/index.ts', import.meta.url), 'utf8')
    const initBody = src.slice(src.indexOf('async function init()'))
    assert.ok(
      initBody.indexOf('updateTranslateButton(false)') < initBody.indexOf('await loadPageStatus()'),
      'updateTranslateButton 应在 loadPageStatus 之前同步调用',
    )
  })

  it('主按钮的快捷键标注从 manifest 动态读（§16.7 不硬编码）', async () => {
    await refresh() // 主按钮文案在状态刷新时才写入
    const translateBtn = byId('mt-translate-button')
    // manifest 桩：toggleTranslatePage=Alt+Shift+A。快捷键按平台格式化
    // （macOS 显示 ⌥⇧A），故只断言「带括号的快捷键后缀」。
    assert.match(translateBtn.textContent ?? '', /\([^)]+\)/, '主按钮带快捷键后缀')
  })

  it('[A] 模式键没有 title / 快捷键后缀（原版只有自绘气泡）', async () => {
    await refresh()
    const modeBtn = byId('toggle-mode')
    // ⚠️ 原版 `Wde()` @popup.js:103283 这个按钮只有 `f(hr, …)` 气泡，
    // **没有** `title`，也不显示 `toggleOnlyTransation`（遗留快捷键只在
    // background / content_guard 里响应，popup 从不展示）⇒ 我们也不加。
    assert.equal(modeBtn.getAttribute('title'), null, '模式键不应有原生 title')
    assert.doesNotMatch(modeBtn.getAttribute('aria-label') ?? '', /\([^)]+\)/)
  })

  it('未翻译时主按钮文案是「翻译」', async () => {
    statusPayload = { translated: false, mode: 'dual', translatedCount: 0, running: false }
    await refresh()
    const btn = byId('mt-translate-button') as HTMLButtonElement
    assert.match(btn.textContent ?? '', /^翻译/, `主按钮应是「翻译」：${btn.textContent}`)
    assert.equal(btn.dataset.state, 'translate')
  })

  it('已翻译时主按钮翻转为「显示原文」，点击走 translate:cancel', async () => {
    statusPayload = { translated: true, mode: 'dual', translatedCount: 5, running: false }
    await refresh()
    const btn = byId('mt-translate-button') as HTMLButtonElement
    assert.match(btn.textContent ?? '', /^显示原文/, `主按钮应是「显示原文」：${btn.textContent}`)
    assert.equal(btn.dataset.state, 'restore')
    sentTypes.length = 0
    await click('mt-translate-button')
    assert.ok(
      sentTypes.includes('translate:cancel'),
      `应发出 translate:cancel：${sentTypes.join(',')}`,
    )
    // 状态区显示「显示原文」
    assert.match(byId('status').textContent ?? '', /显示原文/)
  })

  it('popup 里不存在独立的「显示原文」按钮（原版口径）', () => {
    assert.equal(byId('restore'), null, '原版只有双态主按钮，不该有独立 restore 按钮')
  })
})

describe('popup：AI 精翻开关', () => {
  it('勾选后发出 service-ai-settings:set 并带上**当前服务**与 enableAiContext', async () => {
    // 2026-11-14 服务级改造：原版 popup 开关写的是
    // `translationServices[当前服务].enableAIContext` ⇒ 走服务级协议。
    sentPatches.length = 0
    const toggle = byId('ai-context') as HTMLInputElement
    toggle.checked = true
    toggle.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(8)
    assert.ok(sentTypes.includes('service-ai-settings:set'))
    assert.equal(sentPatches.at(-1)?.enableAiContext, true)
    assert.ok(
      String(sentPatches.at(-1)?.serviceId ?? '').length > 0,
      '应带上当前服务 id（服务级存储）',
    )
  })

  it('保存失败时回滚开关并显示错误', async () => {
    aiSetFails = true
    const toggle = byId('ai-context') as HTMLInputElement
    toggle.checked = true
    toggle.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(8)
    assert.equal(toggle.checked, false, '失败应回滚开关状态')
    assert.match(byId('status').textContent ?? '', /保存失败/)
    aiSetFails = false
  })

  it('切到非 AI 服务（谷歌/微软）⇒ AI 精翻与 AI 专家置灰禁用且不可改写', async () => {
    const select = byId('service') as HTMLSelectElement
    select.value = 'google'
    select.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(10)
    const toggle = byId('ai-context') as HTMLInputElement
    const assistant = byId('assistant') as HTMLSelectElement
    assert.equal(toggle.disabled, true, '非 AI 服务下 AI 精翻应禁用')
    assert.equal(toggle.checked, false)
    assert.ok(byId('ai-context-row').classList.contains('is-disabled'))
    assert.equal(assistant.disabled, true, '非 AI 服务下 AI 专家应禁用')
    assert.ok(byId('assistant-row').classList.contains('is-disabled'))
    sentTypes.length = 0
    toggle.checked = true
    toggle.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(4)
    assert.equal(toggle.checked, false, '禁用态不应写入开启')
    assert.ok(!sentTypes.includes('service-ai-settings:set'))

    // 切回 AI 服务 ⇒ 恢复可用并回显该服务保存的状态。
    select.value = 'acme'
    select.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(10)
    assert.equal(toggle.disabled, false, 'AI 服务下 AI 精翻应可用')
    assert.equal(toggle.checked, true, '应回显 AI 服务保存的开启状态')
    assert.equal(assistant.disabled, false, 'AI 服务下 AI 专家应可用')
  })

  it('AI 服务下 AI 专家可选已安装/自定义专家并写入服务级 assistantId', async () => {
    const select = byId('service') as HTMLSelectElement
    select.value = 'acme'
    select.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(10)
    const assistant = byId('assistant') as HTMLSelectElement
    assert.equal(assistant.disabled, false)
    const values = [...assistant.options].map((option) => option.value)
    assert.ok(values.includes('common'))
    assert.ok(values.includes('expert-a'), `应含已安装专家：${values.join(',')}`)
    assert.ok(values.includes('custom-expert'), `应含自定义专家：${values.join(',')}`)
    assert.ok(values.includes('more'), `应含「更多 AI 专家」：${values.join(',')}`)
    sentPatches.length = 0
    assistant.value = 'expert-a'
    assistant.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(8)
    assert.ok(sentPatches.some((patch) => patch.assistantId === 'expert-a'))

    // 切到非 AI 再切回 ⇒ 回显该服务保存的专家（后台响应把 assistantId 放在 value 里）。
    select.value = 'google'
    select.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(10)
    select.value = 'acme'
    select.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(10)
    assert.equal(assistant.value, 'expert-a', '切回 AI 服务应回显已保存的 AI 专家')
  })
})

describe('popup：翻译服务下拉分组', () => {
  it('按 免费 / AI / 自定义 分组渲染（<optgroup>，原版口径）', async () => {
    // 直接调用下拉填充路径：重新触发一次 services:list
    sentTypes.length = 0
    const select = byId('service') as HTMLSelectElement
    // 背景：mock 的 services:list 返回带 group 的服务
    const groups = Array.from(select.querySelectorAll('optgroup')).map((g) => g.label)
    assert.ok(groups.length >= 1, `应渲染分组：${JSON.stringify(groups)}`)
    // 分组内含选项
    const options = Array.from(select.querySelectorAll('option')).map((o) => o.textContent ?? '')
    assert.ok(options.includes('微软翻译'), `应含免费服务：${JSON.stringify(options)}`)
  })
})

describe('popup：翻译服务入口（2026-11-17 精简）', () => {
  it('「更多翻译服务」按钮已移除，配置入口在设置页', async () => {
    // 原图2的「更多翻译服务」链接属冗余（用户标注删除）；服务配置统一在 options。
    assert.equal(document.getElementById('open-services'), null)
    // footer 的「设置」仍在（进入 options 的入口）
    assert.ok(document.getElementById('mt-open-options'))
  })
})
