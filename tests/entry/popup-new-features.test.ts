/**
 * popup 新增能力的分支覆盖（2026-11-13）。
 *
 * 覆盖：
 *  ① 主按钮双态：已翻译时翻转「显示原文」→ `translate:cancel`；
 *  ② 主按钮 / [A] 模式键的快捷键标注从 manifest 动态读；
 *  ③ AI 精翻开关 → `service-ai-settings:set`；失败时回滚开关状态并显示错误；
 *  ④ 站点偏好 / 服务分组 / footer 设置入口。
 *  （2026-11-17：原独立「显示原文/取消翻译」按钮与「更多翻译服务」深链按钮
 *   已按原版删除，相关断言改为验证新结构。）
 *
 * 入口模块只加载一次，故本文件只放「同一入口 + 不同操作序列」的场景。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

const byId = (id: string) => document.getElementById(id) as HTMLElement
const sentTypes: string[] = []
const sentPatches: Record<string, unknown>[] = []
let aiSetFails = false
let sitePreference: 'always' | 'never' | null = null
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
                { id: 'bing', name: '微软翻译', group: 'free' },
                { id: 'google', name: '谷歌翻译', group: 'free' },
                { id: 'acme', name: 'Acme 网关', group: 'custom' },
              ],
            },
          }
        case 'config:get':
          return { ok: true, data: { value: { translationService: 'bing' } } }
        case 'status:query':
          return { ok: true, data: statusPayload }
        case 'ai-settings:get':
          return { ok: true, data: { settings: { enableAiContext: false } } }
        case 'service-ai-settings:get':
          return { ok: true, data: { enableAiContext: false } }
        case 'service-ai-settings:set':
          if (aiSetFails) return { ok: false, error: { code: 'x', message: '保存失败' } }
          sentPatches.push({
            serviceId: msg.payload?.serviceId,
            enableAiContext: (msg.payload?.patch as Record<string, unknown> | undefined)
              ?.enableAiContext,
          })
          return { ok: true, data: {} }
        case 'site-preference:get':
          return { ok: true, data: { current: sitePreference, preferences: {} } }
        case 'site-preference:set':
          sitePreference =
            msg.payload?.mode === 'default' ? null : (msg.payload?.mode as 'always' | 'never')
          sentPatches.push({ hostname: msg.payload?.hostname, mode: msg.payload?.mode })
          return { ok: true, data: { preferences: {} } }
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

  it('主按钮 / [A] 模式键的快捷键标注从 manifest 动态读（§16.7 不硬编码）', async () => {
    await refresh() // 主按钮文案在状态刷新时才写入
    const translateBtn = byId('translate')
    const modeBtn = byId('toggle-mode')
    // manifest 桩：toggleTranslatePage=Alt+Shift+T、toggleOnlyTransation=Alt+D。
    // 快捷键按平台格式化（macOS 显示 ⌥⇧A / ⌥D），故只断言「带括号的快捷键后缀」
    // 且来自 manifest 的两个不同 command（两处标注不相等）。
    assert.match(translateBtn.textContent ?? '', /\([^)]+\)/, '主按钮带快捷键后缀')
    assert.match(modeBtn.title ?? '', /\([^)]+\)/, '[A] 模式键带快捷键后缀')
    assert.match(modeBtn.title ?? '', /切换双语/, '[A] 模式键保留基础文案')
    assert.notEqual(
      (translateBtn.textContent ?? '').match(/\(([^)]+)\)/)?.[1],
      (modeBtn.title ?? '').match(/\(([^)]+)\)/)?.[1],
      '两个按钮读的是不同 command，快捷键标注应不同',
    )
  })

  it('未翻译时主按钮文案是「翻译」', async () => {
    statusPayload = { translated: false, mode: 'dual', translatedCount: 0, running: false }
    await refresh()
    const btn = byId('translate') as HTMLButtonElement
    assert.match(btn.textContent ?? '', /^翻译/, `主按钮应是「翻译」：${btn.textContent}`)
    assert.equal(btn.dataset.state, 'translate')
  })

  it('已翻译时主按钮翻转为「显示原文」，点击走 translate:cancel', async () => {
    statusPayload = { translated: true, mode: 'dual', translatedCount: 5, running: false }
    await refresh()
    const btn = byId('translate') as HTMLButtonElement
    assert.match(btn.textContent ?? '', /^显示原文/, `主按钮应是「显示原文」：${btn.textContent}`)
    assert.equal(btn.dataset.state, 'restore')
    sentTypes.length = 0
    await click('translate')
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
})

describe('popup：站点翻译偏好（原版「始终翻译本站 / 从不翻译本站」）', () => {
  it('下拉有三种模式：默认 / 始终 / 从不', () => {
    const select = byId('site-mode') as HTMLSelectElement
    assert.deepEqual(
      Array.from(select.options).map((o) => o.value),
      ['default', 'always', 'never'],
    )
  })

  it('选择「始终翻译本站」→ 写入 hostname 偏好并立即翻译本页', async () => {
    sentPatches.length = 0
    sentTypes.length = 0
    const select = byId('site-mode') as HTMLSelectElement
    select.value = 'always'
    select.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(10)
    const patch = sentPatches.find((p) => p.mode === 'always')
    assert.ok(patch, `应写入站点偏好：${JSON.stringify(sentPatches)}`)
    assert.ok(String(patch!.hostname).length > 0, '应带上 hostname')
    assert.ok(sentTypes.includes('translate:page'), '「始终翻译」应立即翻译本页')
  })

  it('选择「从不翻译本站」→ 写入 never 偏好', async () => {
    sentPatches.length = 0
    const select = byId('site-mode') as HTMLSelectElement
    select.value = 'never'
    select.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(10)
    assert.ok(sentPatches.some((p) => p.mode === 'never'))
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
    assert.ok(document.getElementById('open-options'))
  })
})
