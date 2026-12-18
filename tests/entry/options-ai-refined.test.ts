/**
 * 设置页「AI 精翻」开关（2026-12-18 用户反馈轮）。
 *
 * 回归点：
 *  ① 写入/回显字段必须是 `enableAiContext`（曾误写成无效的 `enableAIContext`）；
 *  ② 非 AI 服务（谷歌 / 微软）下置灰禁用、不可开启；
 *  ③ 切换默认服务后可用态与回显随之刷新；
 *  ④ 保存失败回滚勾选态并提示错误。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

const byId = (id: string) => document.getElementById(id) as HTMLElement
const aiState: Record<string, { enableAiContext: boolean; assistantId: string }> = {
  acme: { enableAiContext: true, assistantId: 'common' },
  google: { enableAiContext: false, assistantId: 'common' },
  bing: { enableAiContext: false, assistantId: 'common' },
}
const sentAiPatches: { serviceId: string; patch: Record<string, unknown> }[] = []
let aiSetFails = false

before(async () => {
  installed = installChromeMock({
    sendMessage: (message: unknown) => {
      const msg = message as { type: string; payload?: Record<string, unknown> }
      switch (msg.type) {
        case 'services:list':
          return {
            ok: true,
            data: {
              services: [
                { id: 'google', name: '谷歌翻译', group: 'free', isAI: false },
                { id: 'bing', name: '微软翻译', group: 'free', isAI: false },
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
                targetLanguage: 'zh-CN',
                sourceLanguage: 'auto',
                generalRule: {},
                glossaries: [],
                translationServices: {},
              },
            },
          }
        case 'config:set':
          return { ok: true, data: { value: {} } }
        case 'service-ai-settings:get': {
          const serviceId = String(msg.payload?.serviceId ?? '')
          const state = aiState[serviceId] ?? { enableAiContext: false, assistantId: 'common' }
          return {
            ok: true,
            data: {
              value: { ...state },
              defaults: {},
              enableAiContext: state.enableAiContext,
            },
          }
        }
        case 'service-ai-settings:set': {
          if (aiSetFails) return { ok: false, error: { code: 'x', message: '保存失败' } }
          const serviceId = String(msg.payload?.serviceId ?? '')
          const patch = (msg.payload?.patch ?? {}) as Record<string, unknown>
          sentAiPatches.push({ serviceId, patch })
          aiState[serviceId] = {
            enableAiContext:
              typeof patch.enableAiContext === 'boolean'
                ? patch.enableAiContext
                : (aiState[serviceId]?.enableAiContext ?? false),
            assistantId:
              typeof patch.assistantId === 'string'
                ? patch.assistantId
                : (aiState[serviceId]?.assistantId ?? 'common'),
          }
          return { ok: true, data: { serviceId, aiSettings: aiState[serviceId] } }
        }
        default:
          return { ok: true, data: {} }
      }
    },
  })
  dom = installDom('options.html')
  await import('../../src/ui/options/index.ts')
  await flush(20)
})

after(() => {
  dom.restore()
  installed.restore()
})

/** 切换「网页翻译」默认服务（场景分配下拉）。 */
async function selectDefaultService(serviceId: string): Promise<void> {
  const select = byId('scene-service-services.webpage') as HTMLSelectElement
  select.value = serviceId
  select.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  await flush(20)
}

describe('设置页：AI 精翻开关', () => {
  it('AI 服务默认可用并回显服务级 enableAiContext', () => {
    const toggle = byId('air-enabled') as HTMLInputElement
    assert.equal(toggle.disabled, false, 'AI 服务下可用')
    assert.equal(toggle.checked, true, '应回显 acme 已保存的开启状态')
    const row = toggle.closest('.settings-v2-form-row')
    assert.ok(!row?.classList.contains('is-disabled'))
  })

  it('改开关写入 enableAiContext（不是 enableAIContext）', async () => {
    sentAiPatches.length = 0
    const toggle = byId('air-enabled') as HTMLInputElement
    toggle.checked = false
    toggle.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(10)
    const last = sentAiPatches.at(-1)
    assert.ok(last, '应发出 service-ai-settings:set')
    assert.equal(last?.serviceId, 'acme')
    assert.equal(last?.patch.enableAiContext, false, '应写 enableAiContext')
    assert.equal(
      Object.prototype.hasOwnProperty.call(last?.patch ?? {}, 'enableAIContext'),
      false,
      '不得再写无效的 enableAIContext',
    )
  })

  it('切到非 AI 服务 ⇒ 置灰禁用、强制关闭、不可写入', async () => {
    await selectDefaultService('google')
    const toggle = byId('air-enabled') as HTMLInputElement
    assert.equal(toggle.disabled, true, '非 AI 服务下应禁用')
    assert.equal(toggle.getAttribute('aria-disabled'), 'true')
    assert.equal(toggle.checked, false, '非 AI 服务下应取消勾选')
    assert.ok(toggle.closest('.settings-v2-form-row')?.classList.contains('is-disabled'))
    sentAiPatches.length = 0
    toggle.checked = true
    toggle.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(10)
    assert.equal(toggle.checked, false, '禁用态不应保留勾选')
    assert.equal(sentAiPatches.length, 0, '非 AI 服务不应写入 AI 设置')
  })

  it('切回 AI 服务 ⇒ 恢复可用并回显该服务状态', async () => {
    await selectDefaultService('acme')
    const toggle = byId('air-enabled') as HTMLInputElement
    assert.equal(toggle.disabled, false)
    assert.equal(toggle.getAttribute('aria-disabled'), null)
    assert.equal(toggle.checked, false, '回显上一个用例保存的关闭状态')
  })

  it('保存失败 ⇒ 回滚勾选态并显示错误', async () => {
    await selectDefaultService('acme')
    aiSetFails = true
    try {
      const toggle = byId('air-enabled') as HTMLInputElement
      toggle.checked = true
      toggle.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
      await flush(10)
      assert.equal(toggle.checked, false, '失败后应回滚')
      const status = byId('air-status')
      assert.ok((status.textContent ?? '').length > 0, '应显示状态提示')
      assert.equal(status.hidden, false, '失败状态行必须取消 hidden 才对用户可见')
    } finally {
      aiSetFails = false
    }
  })
})
