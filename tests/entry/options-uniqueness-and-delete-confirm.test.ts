/**
 * 「配置模型」的三项契约（2026-12-12 · F-362）。
 *
 * ## 用户要求（原文）
 *
 * 1. 「Provider ID 必须唯一，当前应该已经是这样」
 * 2. 「显示名称也必须唯一，不然界面不好区分」
 * 3. 「添加模型按钮旁边一行小字是啥意思？『目录为空时仍可直接发送目录外的模型 ID』，
 *    不是必须至少选择一个模型么？」
 * 4. （后续追加）「大模型列表，点击删除按钮，缺少删除确认」
 *
 * ## 对应实现
 *
 * | 要求                        | 实现                                                |
 * | --------------------------- | --------------------------------------------------- |
 * | Provider ID 唯一            | 后端已有（`duplicate_provider`）+ **前端预检**      |
 * | 显示名称唯一                | `conflictingDisplayName()`（跨「自定义 + 内置目录」）|
 * | 那句小字                    | **删除**（已被 F-360 的「至少一个模型」裁决作废）    |
 * | 删除确认                    | `confirmDialog()`（原版 `zo()` 的对应物）            |
 *
 * ## 原版证据
 *
 * - 删除确认：`options_v2.js` 的 `lK()`（@4253644）——
 *   `await l.confirm(s("translationServices.deleteConfirm")) && (await n(...delete h[u]...))`
 *   ⇒ 原版**必须**经两键确认框，文案「确定要删除该翻译服务吗？」。
 * - 那句小字：**原版没有**（原版自定义模型是一个 textarea + 模态框，
 *   i18n key 只有 `model.customMoreModels` / `model.addModelsDescription`）。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { aiCommonSettingsSchema } from '../../src/shared/schema/ai-common-settings.ts'
import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

const sent: { type: string; payload?: Record<string, unknown> }[] = []

/** 已存的自定义 provider（`provider:list` 桩）。 */
let providerRows: Record<string, unknown>[] = [
  {
    providerId: 'px',
    displayName: 'PX 网关',
    apiUrl: 'https://px.example.com/v1',
    apiProtocol: 'openai-chat-completions',
    models: [{ modelId: 'px-model' }],
    model: 'px-model',
  },
]

/** `window.confirm` 的桩（jsdom 的 `<dialog>` 没有 `showModal` ⇒ 走 confirm 兜底）。 */
let confirmAnswer = true
let confirmCalls: string[] = []

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  sent.push(msg)
  switch (msg.type) {
    case 'config:get':
      return { ok: true, data: { value: parseUserSettings({}).settings } }
    case 'services:list':
      return {
        ok: true,
        data: {
          services: [
            { id: 'google', name: '谷歌翻译', group: 'free' },
            { id: 'bing', name: '微软翻译', group: 'free' },
            { id: 'px', name: 'PX 网关', group: 'custom' },
          ],
        },
      }
    case 'provider:list':
      return { ok: true, data: { providers: providerRows, credentialIds: ['px'], diagnostics: [] } }
    case 'provider:create':
      providerRows = [...providerRows, msg.payload?.provider as Record<string, unknown>]
      return { ok: true, data: { providers: providerRows } }
    case 'provider:update':
      providerRows = providerRows.map((p) =>
        p.providerId === msg.payload?.providerId ? (msg.payload?.provider as never) : p,
      )
      return { ok: true, data: { providers: providerRows } }
    case 'provider:delete':
      providerRows = providerRows.filter((p) => p.providerId !== msg.payload?.providerId)
      return { ok: true, data: { providers: providerRows } }
    case 'credential:set':
      return { ok: true, data: {} }
    case 'credential:delete':
      return { ok: true, data: {} }
    case 'ai-settings:get': {
      const defaults = aiCommonSettingsSchema.parse({})
      return { ok: true, data: { value: defaults, defaults, diagnostics: [] } }
    }
    case 'service-ai-settings:get':
      return { ok: true, data: { enableAiContext: false, value: {}, defaults: {} } }
    case 'service:test':
      return { ok: true, data: { serviceId: msg.payload?.serviceId, sample: 'ok', latencyMs: 12 } }
    default:
      return { ok: true, data: {} }
  }
}

/** 打开「配置模型」弹窗的自定义 Tab。 */
async function openCustomEditor(): Promise<void> {
  ;(document.getElementById('svc-add') as HTMLButtonElement).dispatchEvent(
    new dom.window.MouseEvent('click', { bubbles: true }),
  )
  await flush(6)
  document
    .querySelector('#svc-editor [data-panel="pane-custom"]')
    ?.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
  await flush(4)
}

/** 填自定义表单（模型目录走真实 UI 路径）。 */
async function fillCustom(id: string, name: string, url: string): Promise<void> {
  const set = (elId: string, value: string): void => {
    const el = document.getElementById(elId) as HTMLInputElement
    assert.ok(el, `缺少 #${elId}`)
    el.value = value
  }
  set('c-id', id)
  set('c-name', name)
  set('c-url', url)
  set('c-key', 'sk-test')
  ;(document.getElementById('c-add') as HTMLButtonElement).dispatchEvent(
    new dom.window.MouseEvent('click', { bubbles: true }),
  )
  await flush(4)
  const inputs = [...document.querySelectorAll<HTMLInputElement>('#c-models .m-id')]
  const input = inputs[inputs.length - 1]
  assert.ok(input, '应有新增模型行')
  input.value = 'm1'
}

function cError(): string {
  return document.getElementById('c-error')?.textContent ?? ''
}

before(async () => {
  installed = installChromeMock({ sendMessage: respond })
  dom = installDom('options.html')
  ;(dom.window as unknown as { confirm: (msg: string) => boolean }).confirm = (msg: string) => {
    confirmCalls.push(msg)
    return confirmAnswer
  }
  await import('../../src/ui/options/index.ts')
  await flush(10)
})

after(() => {
  dom.restore()
  installed.restore()
})

describe('F-362 · 显示名称唯一（界面可区分）', () => {
  it('与已存的自定义 provider 重名 ⇒ 报错、不落盘', async () => {
    await openCustomEditor()
    await fillCustom('another-id', 'PX 网关', 'https://other.example.com/v1')
    sent.length = 0
    ;(document.getElementById('c-submit') as HTMLButtonElement).dispatchEvent(
      new dom.window.MouseEvent('click', { bubbles: true }),
    )
    await flush(10)

    assert.match(cError(), /显示名称已被占用/, '应报「显示名称已被占用」')
    assert.ok(
      !sent.some((m) => m.type === 'provider:create'),
      '校验不通过时不得落盘（不发 provider:create）',
    )
  })

  it('与内置目录 provider 的目录名重名 ⇒ 报错', async () => {
    // 内置目录里没有已配置的 provider ⇒ 先给它一条 override（模拟已配置）
    ;(document.getElementById('svc-add') as HTMLButtonElement).dispatchEvent(
      new dom.window.MouseEvent('click', { bubbles: true }),
    )
    await flush(6)
    const select = document.getElementById('b-provider') as HTMLSelectElement
    const miniMax = [...select.options].find((o) => o.textContent?.includes('MiniMax'))
    assert.ok(miniMax, '目录里应有 MiniMax')
    select.value = miniMax.value
    select.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(6)
    // 填一份 override ⇒ 该 provider 进入列表（`listConfiguredServices` 要求
    // 有凭据**或**有 override）⇒ 它的目录名参与唯一性比较
    ;(document.getElementById('b-add') as HTMLButtonElement).dispatchEvent(
      new dom.window.MouseEvent('click', { bubbles: true }),
    )
    await flush(4)
    const inputs = [...document.querySelectorAll<HTMLInputElement>('#b-models .m-id')]
    const input = inputs[inputs.length - 1]
    if (input) input.value = 'mm-model'
    ;(document.getElementById('b-url') as HTMLInputElement).value = 'https://mm.example.com/v1'
    ;(document.getElementById('b-key') as HTMLInputElement).value = 'sk-mm'
    ;(document.getElementById('b-save') as HTMLButtonElement).dispatchEvent(
      new dom.window.MouseEvent('click', { bubbles: true }),
    )
    await flush(10)

    // 现在用「MiniMax」当自定义 provider 的显示名 ⇒ 应冲突
    await openCustomEditor()
    await fillCustom('mm-clash', 'MiniMax', 'https://clash.example.com/v1')
    sent.length = 0
    ;(document.getElementById('c-submit') as HTMLButtonElement).dispatchEvent(
      new dom.window.MouseEvent('click', { bubbles: true }),
    )
    await flush(10)
    assert.match(cError(), /显示名称已被占用/, '与内置目录 provider 重名应报错')
  })

  it('不重名 ⇒ 正常走测速（校验不拦）', async () => {
    await openCustomEditor()
    await fillCustom('unique-id', '完全不同的名字', 'https://unique.example.com/v1')
    sent.length = 0
    ;(document.getElementById('c-submit') as HTMLButtonElement).dispatchEvent(
      new dom.window.MouseEvent('click', { bubbles: true }),
    )
    await flush(10)
    assert.doesNotMatch(cError(), /已被占用/, '不重名时不该报占用')
    assert.ok(
      sent.some((m) => m.type === 'service:test'),
      '不重名时应继续测速',
    )
  })
})

describe('F-362 · Provider ID 唯一（前端预检）', () => {
  it('与已存的 Provider ID 重复 ⇒ 报错、不落盘', async () => {
    await openCustomEditor()
    await fillCustom('px', '另一个名字', 'https://dup.example.com/v1')
    sent.length = 0
    ;(document.getElementById('c-submit') as HTMLButtonElement).dispatchEvent(
      new dom.window.MouseEvent('click', { bubbles: true }),
    )
    await flush(10)
    assert.match(cError(), /Provider ID 已被占用/, '应报「Provider ID 已被占用」')
    assert.ok(!sent.some((m) => m.type === 'provider:create'), '校验不通过时不得落盘')
  })
})

describe('F-362 · 删除服务前必须确认', () => {
  it('取消 ⇒ 不删除', async () => {
    confirmAnswer = false
    confirmCalls = []
    sent.length = 0
    const row = [...document.querySelectorAll('.settings-v2-service')].find((r) =>
      (r.textContent ?? '').includes('PX 网关'),
    )
    assert.ok(row, '列表里应有 PX 网关这一行')
    const del = [...row.querySelectorAll('button')].find((b) => b.textContent?.trim() === '删除')
    assert.ok(del, '该行应有删除按钮')
    del.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(10)

    assert.equal(confirmCalls.length, 1, '应弹一次确认框')
    assert.match(confirmCalls[0], /确定要删除该翻译服务吗？/, '确认文案应对齐原版')
    assert.ok(!sent.some((m) => m.type === 'provider:delete'), '取消时不得删除')
  })

  it('确定 ⇒ 删除', async () => {
    confirmAnswer = true
    confirmCalls = []
    sent.length = 0
    const row = [...document.querySelectorAll('.settings-v2-service')].find((r) =>
      (r.textContent ?? '').includes('PX 网关'),
    )
    assert.ok(row, '列表里应有 PX 网关这一行')
    const del = [...row.querySelectorAll('button')].find((b) => b.textContent?.trim() === '删除')
    assert.ok(del, '该行应有删除按钮')
    del.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(10)

    assert.equal(confirmCalls.length, 1, '应弹一次确认框')
    assert.ok(
      sent.some((m) => m.type === 'provider:delete'),
      '确定时应删除',
    )
  })
})

describe('F-362 · 选了模型 ID 后，显示名称自动填成模型 ID', () => {
  /** 取自定义表单模型表里最后一行的「模型 ID」/「显示名称」输入框。 */
  function lastRowInputs(): { id: HTMLInputElement; name: HTMLInputElement } {
    const rows = [...document.querySelectorAll('#c-models tr')]
    const last = rows[rows.length - 1]
    const id = last?.querySelector<HTMLInputElement>('.m-id')
    const name = last?.querySelector<HTMLInputElement>('.m-name')
    assert.ok(id && name, '模型表里应有最后一行')
    return { id, name }
  }

  it('输入模型 ID ⇒ 显示名称自动同步', async () => {
    await openCustomEditor()
    ;(document.getElementById('c-add') as HTMLButtonElement).dispatchEvent(
      new dom.window.MouseEvent('click', { bubbles: true }),
    )
    await flush(4)

    const { id, name } = lastRowInputs()
    id.value = 'gpt-4o-mini'
    id.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    assert.equal(name.value, 'gpt-4o-mini', '显示名称应自动填成模型 ID')
  })

  it('改了模型 ID ⇒ 显示名称跟着更新', async () => {
    await openCustomEditor()
    ;(document.getElementById('c-add') as HTMLButtonElement).dispatchEvent(
      new dom.window.MouseEvent('click', { bubbles: true }),
    )
    await flush(4)

    const { id, name } = lastRowInputs()
    id.value = 'gpt-4o'
    id.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    id.value = 'gpt-4o-mini'
    id.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    assert.equal(name.value, 'gpt-4o-mini', '改 ID 后显示名称应跟着更新')
  })

  it('用户手动填了显示名称 ⇒ 不被覆盖', async () => {
    await openCustomEditor()
    ;(document.getElementById('c-add') as HTMLButtonElement).dispatchEvent(
      new dom.window.MouseEvent('click', { bubbles: true }),
    )
    await flush(4)

    const { id, name } = lastRowInputs()
    id.value = 'gpt-4o'
    id.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    name.value = '我的模型'
    id.value = 'gpt-4o-mini'
    id.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    assert.equal(name.value, '我的模型', '用户手填的显示名称不得被覆盖')
  })
})
