/**
 * 「配置模型」弹窗内的测速 与 大模型列表里的测速 —— **行为一致性**（F-361 · 2026-12-12）。
 *
 * ## 用户提问
 *
 * > 配置模型里面测速与大模型列表中的测速执行的功能是不是一致的？
 *
 * ## 结论（两个层面）
 *
 * 1. **底层一致**：两处都发同一条 `service:test` 消息 ⇒ 走 background 的**同一个**
 *    handler ⇒ 同一条最小翻译请求（`Hello, world` en→zh-CN）⇒ 同一种时延测量。
 * 2. **输入必须一致**：测速要测**该服务自己**的配置。
 *
 * ## 本文件锁住第 2 点
 *
 * ⚠️ 2026-12-12（F-361）修掉的真 bug：列表行测速此前传
 * `currentFormOverride(row.id)`，而它读的是**共享表单 DOM**
 * （`cUrl`/`cKey`/`cModels` 全局只有一张表）⇒
 * **点 A 行的测速会读到 B 的编辑态表单值**。
 *
 * 真机实测（两个本地端口 8802 / 8803）：
 * 编辑 PX（把地址改成 8803、不保存）后点 **PY** 行的测速
 * ⇒ 请求打到了 **8803**（PX 的未保存地址），而 PY 自己配的是 **8802**。
 *
 * 原版证据：`options_v2.js` 的 `_0()`（@4206121）第一句
 * `if(!n) throw new Error("serviceItem is undefined")`
 * ⇒ 测速**只认该服务项自己的 config**，绝不读别的 provider 的表单状态。
 *
 * ## 用例
 *
 * - 列表行测速 ⇒ `service:test` **不带** `override`（用该行自己的已存配置）；
 * - 正在编辑 A 时点 B 的测速 ⇒ **不带** A 的表单值；
 * - 弹窗内的测速 ⇒ **带** `override`（弹窗里改的值还没落盘，必须生效）。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { aiCommonSettingsSchema } from '../../src/shared/schema/ai-common-settings.ts'
import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

const sent: { type: string; payload?: Record<string, unknown> }[] = []

/** 自定义 provider 目录（`provider:list` 桩的返回）。 */
const providerRows = [
  {
    providerId: 'px',
    displayName: 'PX',
    apiUrl: 'https://px.example.com/v1',
    apiProtocol: 'openai-chat-completions',
    models: [{ modelId: 'px-model' }],
    model: 'px-model',
  },
  {
    providerId: 'py',
    displayName: 'PY',
    apiUrl: 'https://py.example.com/v1',
    apiProtocol: 'openai-chat-completions',
    models: [{ modelId: 'py-model' }],
    model: 'py-model',
  },
]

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
            { id: 'px', name: 'PX', group: 'custom' },
            { id: 'py', name: 'PY', group: 'custom' },
          ],
        },
      }
    case 'provider:list':
      return {
        ok: true,
        data: { providers: providerRows, credentialIds: ['px', 'py'], diagnostics: [] },
      }
    case 'provider:update':
      return { ok: true, data: { providers: providerRows } }
    case 'provider:create':
      return { ok: true, data: { providers: providerRows } }
    case 'provider:delete':
      return { ok: true, data: { providers: providerRows } }
    case 'ai-settings:get': {
      const defaults = aiCommonSettingsSchema.parse({})
      return { ok: true, data: { value: defaults, defaults, diagnostics: [] } }
    }
    case 'service-ai-settings:get':
      return { ok: true, data: { enableAiContext: false, value: {}, defaults: {} } }
    case 'service-ai-settings:set':
      return { ok: true, data: { serviceId: msg.payload?.serviceId } }
    case 'service:test':
      return { ok: true, data: { serviceId: msg.payload?.serviceId, sample: 'ok', latencyMs: 12 } }
    default:
      return { ok: true, data: {} }
  }
}

/** 找到服务列表里名称匹配的行的「测速」按钮。 */
function testButtonOf(name: string): HTMLButtonElement {
  const row = [...document.querySelectorAll('.settings-v2-service')].find((r) =>
    (r.textContent ?? '').includes(name),
  )
  if (!row) throw new Error(`服务列表里没有 ${name} 这一行`)
  const btn = [...row.querySelectorAll('button')].find((b) => b.textContent?.trim() === '测速')
  if (!btn) throw new Error(`${name} 这一行没有「测速」按钮`)
  return btn as HTMLButtonElement
}

/** 找到服务列表里名称匹配的行的「配置」按钮。 */
function configButtonOf(name: string): HTMLButtonElement {
  const row = [...document.querySelectorAll('.settings-v2-service')].find((r) =>
    (r.textContent ?? '').includes(name),
  )
  if (!row) throw new Error(`服务列表里没有 ${name} 这一行`)
  const btn = [...row.querySelectorAll('button')].find((b) => b.textContent?.trim() === '配置')
  if (!btn) throw new Error(`${name} 这一行没有「配置」按钮`)
  return btn as HTMLButtonElement
}

function lastServiceTest(): { type: string; payload?: Record<string, unknown> } | undefined {
  return [...sent].reverse().find((m) => m.type === 'service:test')
}

before(async () => {
  installed = installChromeMock({ sendMessage: respond })
  dom = installDom('options.html')
  await import('../../src/ui/options/index.ts')
  await flush(10)
})

after(() => {
  dom.restore()
  installed.restore()
})

describe('F-361 · 列表行测速必须测「该行自己」的已存配置', () => {
  it('列表行的「测速」不带表单 override（用该行自己的已存配置）', async () => {
    sent.length = 0
    testButtonOf('PX').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(10)

    const msg = lastServiceTest()
    assert.ok(msg, '列表行测速应发出 service:test')
    assert.equal(msg.payload?.serviceId, 'px')
    assert.equal(
      msg.payload?.override,
      undefined,
      '列表行测速不应带 override ⇒ 测的是该行自己已保存的配置',
    )
  })

  it('正在编辑 PX 时点 PY 的测速，也不会带上 PX 的表单值', async () => {
    // 进 PX 的编辑态（`startEditCustom()` 会把 PX 的字段填回表单）
    configButtonOf('PX').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(10)

    const urlInput = document.getElementById('c-url') as HTMLInputElement
    assert.equal(urlInput.value, 'https://px.example.com/v1', '编辑态应填回 PX 自己的地址')
    // 模拟用户改了地址但**没保存**
    urlInput.value = 'https://px-EDITED.example.com/v1'

    sent.length = 0
    testButtonOf('PY').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(10)

    const msg = lastServiceTest()
    assert.ok(msg, '列表行测速应发出 service:test')
    assert.equal(msg.payload?.serviceId, 'py')
    assert.equal(
      msg.payload?.override,
      undefined,
      '点 PY 的测速不应带 PX 的表单值（此前会串味 ⇒ 请求打到 PX 的地址）',
    )
  })
})

describe('F-361 · 弹窗内的测速仍要带表单当前值（改完还没落盘）', () => {
  it('第三方 Tab 的「测速」带 override', async () => {
    // 打开配置弹窗的第三方 Tab
    const addBtn = document.getElementById('svc-add') as HTMLButtonElement
    addBtn.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(10)

    const keyInput = document.getElementById('b-key') as HTMLInputElement
    keyInput.value = 'sk-b'

    sent.length = 0
    ;(document.getElementById('b-test') as HTMLButtonElement).dispatchEvent(
      new dom.window.MouseEvent('click', { bubbles: true }),
    )
    await flush(10)

    const msg = lastServiceTest()
    assert.ok(msg, '弹窗内测速应发出 service:test')
    const override = msg.payload?.override as Record<string, unknown> | undefined
    assert.ok(override, '弹窗内测速应带 override（表单里改的值还没落盘）')
    assert.equal(override.apiKey, 'sk-b', 'override 应带上表单里刚填的密钥')
  })
})
