/**
 * 快捷键页「指定翻译服务」段的 options 侧行为（D-218）：
 * - 初始按配置渲染列表 / 空态 / 添加按钮；
 * - 点「添加」出现 add 行（服务下拉默认取首个可用服务）；
 * - 录制快捷键写 `config:set`（`translationServiceShortcutItems`）并收拢 add 行；
 * - 与已有快捷键冲突时报错且不落盘；
 * - 清空按钮移除该服务项并回到空态。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>
let serviceItems: { serviceId: string; shortcut: string }[] = []
const responses: Record<string, unknown> = {}

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  if (Object.hasOwn(responses, msg.type)) {
    const value = responses[msg.type]
    if (typeof value === 'function') return (value as (m: unknown) => unknown)(msg)
    return value
  }
  switch (msg.type) {
    case 'config:get':
      return {
        ok: true,
        data: {
          value: {
            ...parseUserSettings({}).settings,
            translationServiceShortcutItems: serviceItems.map((item) => ({ ...item })),
          },
        },
      }
    case 'config:set': {
      const patch = (msg.payload?.patch ?? {}) as Record<string, unknown>
      if (Array.isArray(patch.translationServiceShortcutItems)) {
        serviceItems = patch.translationServiceShortcutItems as {
          serviceId: string
          shortcut: string
        }[]
      }
      return { ok: true, data: { value: {} } }
    }
    case 'services:list':
      return {
        ok: true,
        data: {
          services: [
            { id: 'google', name: '谷歌翻译', group: 'free' },
            { id: 'bing', name: '微软翻译', group: 'free' },
            { id: 'openai', name: 'OpenAI', group: 'pro' },
          ],
        },
      }
    case 'provider:list':
      return { ok: true, data: { providers: [], credentialIds: [], diagnostics: [] } }
    case 'ai-settings:get':
      return { ok: true, data: { value: {}, defaults: {}, diagnostics: [] } }
    case 'rule:match':
      return { ok: true, data: { ruleIds: [], total: 0, matched: [] } }
    case 'service-ai-settings:get':
      return { ok: true, data: { enableAiContext: false, value: {}, defaults: {} } }
    default:
      return { ok: true, data: {} }
  }
}

async function waitFor(predicate: () => boolean, label: string, timeoutMs = 2000): Promise<void> {
  const startedAt = Date.now()
  while (Date.now() - startedAt < timeoutMs) {
    if (predicate()) return
    await new Promise<void>((resolve) => setTimeout(resolve, 10))
    await flush(3)
  }
  assert.fail(`${label} 超时`)
}

before(async () => {
  installed = installChromeMock({ sendMessage: respond })
  dom = installDom('options.html')
  // `setShortcutStatus()` 用 `instanceof HTMLParagraphElement` 取状态行节点；
  // mock-env 的全局别名表未含它 ⇒ 本用例补上（真实浏览器天然存在）。
  Object.defineProperty(globalThis, 'HTMLParagraphElement', {
    value: dom.window.HTMLParagraphElement,
    configurable: true,
    writable: true,
  })
  await import('../../src/ui/options/index.ts')
  await flush(12)
  window.dispatchEvent(
    new dom.window.CustomEvent('settings-v2-section-change', {
      detail: { previousSection: 'general', sectionId: 'shortcuts' },
    }),
  )
  await flush(12)
})

after(() => {
  dom.restore()
  installed.restore()
})

const card = () => document.getElementById('shortcuts-services-card') as HTMLElement
const addButton = () => document.getElementById('shortcuts-services-add') as HTMLButtonElement

describe('指定翻译服务快捷键（options 录制）', () => {
  it('初始空态 + 添加按钮可用（服务目录已加载）', async () => {
    await waitFor(() => !addButton().disabled, '添加按钮应可用')
    assert.match(card().textContent ?? '', /暂无数据/)
    assert.equal(card().querySelectorAll('.settings-v2-shortcut-row').length, 0)
  })

  it('点添加 → 出现 add 行；录制 Alt+Shift+Y → 保存并生成服务行', async () => {
    addButton().dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(4)
    const addRow = card().querySelector<HTMLElement>('.settings-v2-shortcut-add')
    assert.ok(addRow, '应出现 add 行')
    const trigger = addRow.querySelector<HTMLElement>('.settings-v2-select-trigger')
    assert.match(trigger?.textContent ?? '', /谷歌翻译/, '默认应选中首个可用服务')
    const input = document.getElementById('k-service-add') as HTMLInputElement
    assert.ok(input, '应有 add 行录制输入框')
    input.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(2)
    input.dispatchEvent(
      new dom.window.KeyboardEvent('keydown', {
        key: 'Y',
        code: 'KeyY',
        altKey: true,
        shiftKey: true,
        bubbles: true,
        cancelable: true,
      }),
    )
    await waitFor(() => serviceItems.length === 1, '应保存服务快捷键')
    assert.deepEqual(serviceItems, [{ serviceId: 'google', shortcut: 'Alt+Shift+Y' }])
    await waitFor(() => !document.getElementById('k-service-add'), 'add 行应收起')
    const row = card().querySelector<HTMLElement>('.settings-v2-shortcut-row')
    assert.ok(row, '应渲染已配置服务行')
    const rowInput = row.querySelector<HTMLInputElement>('input.shortcut-recorder__input')
    assert.ok((rowInput?.value ?? '').length > 0, '服务行输入框应显示已录制快捷键')
  })

  it('与已有快捷键冲突 ⇒ 报错且不改配置', async () => {
    addButton().dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(4)
    const input = document.getElementById('k-service-add') as HTMLInputElement
    input.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(2)
    input.dispatchEvent(
      new dom.window.KeyboardEvent('keydown', {
        key: 'Y',
        code: 'KeyY',
        altKey: true,
        shiftKey: true,
        bubbles: true,
        cancelable: true,
      }),
    )
    await flush(6)
    assert.deepEqual(serviceItems, [{ serviceId: 'google', shortcut: 'Alt+Shift+Y' }])
    assert.match(
      document.querySelector('.settings-v2-shortcuts-page > .settings-v2-status')?.textContent ??
        document.getElementById('shortcut-status')?.textContent ??
        '',
      /已被其他功能使用/,
    )
  })

  it('清空服务快捷键 ⇒ 删除该服务项并回到空态', async () => {
    // 先取消残留 add 行录制态（如有）并清空其输入
    const addRow = card().querySelector('.settings-v2-shortcut-add')
    const addInput = document.getElementById('k-service-add') as HTMLInputElement | null
    if (addRow && addInput) {
      addInput.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
      await flush(2)
      addInput.dispatchEvent(
        new dom.window.KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }),
      )
      await flush(2)
    }
    const clear = card().querySelector<HTMLButtonElement>(
      '.settings-v2-shortcut-row .shortcut-recorder__clear',
    )
    assert.ok(clear, '应有清空按钮')
    assert.equal(clear.disabled, false)
    clear.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await waitFor(() => serviceItems.length === 0, '应清空服务快捷键')
    assert.deepEqual(serviceItems, [])
    await waitFor(
      () => card().querySelectorAll('.settings-v2-shortcut-row').length === 0,
      '服务行应被移除',
    )
    assert.match(card().textContent ?? '', /暂无数据/)
  })

  it('大模型服务（pro）在选中态显示 Pro 徽标', async () => {
    addButton().dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(4)
    const addRow = card().querySelector<HTMLElement>('.settings-v2-shortcut-add')
    assert.ok(addRow)
    const trigger = addRow.querySelector<HTMLButtonElement>('.settings-v2-select-trigger')
    assert.ok(trigger)
    trigger!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(4)
    const option = Array.from(
      addRow.querySelectorAll<HTMLElement>('.settings-v2-select-option'),
    ).find((item) => /OpenAI/.test(item.textContent ?? ''))
    assert.ok(option, '应有 OpenAI 选项')
    option!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(4)
    const badge = addRow.querySelector<HTMLImageElement>(
      '.settings-v2-select-trigger .settings-v2-select-badge',
    )
    assert.ok(badge, '选中态应显示徽标')
    assert.equal(badge!.getAttribute('alt'), 'Pro')
    // 关闭 add 行，避免影响后续用例
    addButton().dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(4)
  })

  it('保存中禁用全部服务行与添加按钮（busy 态）', async () => {
    let resolvePending: (() => void) | null = null
    const originalSet = responses['config:set']
    responses['config:set'] = (msg: unknown) => {
      const payload = (msg as { payload?: { patch?: Record<string, unknown> } }).payload
      const items = payload?.patch?.translationServiceShortcutItems as
        { serviceId: string; shortcut: string }[] | undefined
      if (!Array.isArray(items)) return { ok: true, data: { value: {} } }
      return new Promise((resolve) => {
        resolvePending = () => {
          serviceItems = items.map((item) => ({ ...item }))
          resolve({ ok: true, data: { value: {} } })
        }
      })
    }
    try {
      addButton().dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
      await flush(4)
      const input = document.getElementById('k-service-add') as HTMLInputElement
      assert.ok(input)
      input.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
      await flush(2)
      input.dispatchEvent(
        new dom.window.KeyboardEvent('keydown', {
          key: 'Z',
          code: 'KeyZ',
          altKey: true,
          shiftKey: true,
          bubbles: true,
          cancelable: true,
        }),
      )
      await waitFor(() => resolvePending !== null, '应进入保存中')
      assert.equal(addButton().disabled, true, '保存中添加按钮应禁用')
      const currentInput = document.getElementById('k-service-add') as HTMLInputElement
      assert.equal(currentInput.disabled, true, '保存中录制输入框应禁用')
      const trigger = card().querySelector<HTMLButtonElement>(
        '.settings-v2-shortcut-add .settings-v2-select-trigger',
      )
      assert.equal(trigger?.disabled, true, '保存中服务下拉应禁用')
      resolvePending!()
      await waitFor(() => serviceItems.length === 1, '保存完成后应落盘')
      await waitFor(() => !addButton().disabled, '保存完成后添加按钮恢复可用')
    } finally {
      if (originalSet === undefined) delete responses['config:set']
      else responses['config:set'] = originalSet
      await flush(4)
    }
  })
})
