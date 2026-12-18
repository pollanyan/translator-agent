/**
 * 「配置模型」弹窗两个 Tab 的**保存契约**（2026-12-12 · F-360）。
 *
 * ## 契约（用户 2026-12-12 明确要求）
 *
 * > 1）自定义模型 API，点击保存按钮，首先要校验参数，并且测试成功，然后直接退出
 * > 2）第三方模型提供商，点击保存按钮，没有任何校验，直接就退出了
 *
 * ⇒ 两个 Tab 的行为必须**一致**：
 *
 * ```
 * 点「保存」
 *   ① 校验参数（模型目录非空 / API 密钥非空 / API 地址合法）
 *      └ 不合法 ⇒ 显示错误、**不落盘**、**不退出**
 *   ② 测速（用**表单当前值**，未保存的配置也生效）
 *      └ 失败 ⇒ 显示错误、**不落盘**、**不退出**
 *   ③ 测通了才落盘 ⇒ 关闭弹窗
 * ```
 *
 * ## 校验口径
 *
 * 原版的服务属性表（`recovery-v1.35.4-unpack/wakaru-unpack/background/ei.js`）
 * 里 `apiKey` 与 `model` 都是 `required: true` ⇒ 保存表单按此口径校验。
 *
 * ## 为什么单列一个文件
 *
 * 入口模块状态是**模块级**（`ui/options/index.ts` 的顶层 `let`）⇒
 * 不同初始条件（测速成功 / 失败）必须放独立文件，否则互相污染。
 */

import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, it } from 'node:test'

import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import { STORAGE_KEYS } from '../../src/shared/constants.ts'
import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'
import { ensureModelRow, fillBuiltinForm, fillCustomForm } from './service-form-helpers.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

const sentTypes: string[] = []
/** 测速是否失败（每个用例可改）。 */
let testShouldFail = false

before(async () => {
  installed = installChromeMock({
    sendMessage: (message: unknown) => {
      const msg = message as { type: string; payload?: Record<string, unknown> }
      sentTypes.push(msg.type)
      switch (msg.type) {
        case 'config:get':
          return { ok: true, data: { value: parseUserSettings({}).settings } }
        case 'provider:list':
          return { ok: true, data: { providers: [], credentialIds: [], diagnostics: [] } }
        case 'services:list':
          return {
            ok: true,
            data: { services: [{ id: 'bing', name: '微软翻译', group: 'free' }] },
          }
        case 'service:test':
          return testShouldFail
            ? { ok: false, error: { code: 'x', message: '密钥无效' } }
            : { ok: true, data: { sample: '示例译文', latencyMs: 12 } }
        case 'service-ai-settings:get':
          return { ok: true, data: { value: {}, defaults: {} } }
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

beforeEach(() => {
  sentTypes.length = 0
  testShouldFail = false
})

const byId = (id: string) => document.getElementById(id) as HTMLElement
const click = async (id: string): Promise<void> => {
  byId(id).dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
  await flush(8)
}

describe('F-360 · 自定义模型 API 的保存契约', () => {
  it('模型目录为空 ⇒ 报错「请至少添加一个模型。」，不落盘', async () => {
    ;(byId('c-id') as HTMLInputElement).value = 'acme-empty-model'
    ;(byId('c-url') as HTMLInputElement).value = 'https://api.example.com/v1'
    ;(byId('c-key') as HTMLInputElement).value = 'sk-x'
    await click('c-submit')
    assert.match(byId('c-error').textContent ?? '', /请至少添加一个模型/)
    assert.equal(
      sentTypes.includes('provider:create'),
      false,
      '校验不通过时不得落盘（provider:create）',
    )
    assert.equal(sentTypes.includes('service:test'), false, '校验不通过时不应测速')
  })

  it('新建态 API 密钥为空 ⇒ 报错「API 密钥不能为空。」，不落盘', async () => {
    await fillCustomForm(dom, { id: 'acme-no-key' })
    ;(byId('c-key') as HTMLInputElement).value = ''
    await click('c-submit')
    assert.match(byId('c-error').textContent ?? '', /API 密钥不能为空/)
    assert.equal(sentTypes.includes('provider:create'), false, '密钥缺失时不得落盘')
  })

  it('API 地址不合法 ⇒ 报错，不落盘', async () => {
    await fillCustomForm(dom, { id: 'acme-bad-url' })
    ;(byId('c-url') as HTMLInputElement).value = 'ftp://api.example.com'
    await click('c-submit')
    assert.match(byId('c-error').textContent ?? '', /API 地址不合法/)
    assert.equal(sentTypes.includes('provider:create'), false, '地址不合法时不得落盘')
  })

  it('测速失败 ⇒ 错误区显示原因，且**不落盘**', async () => {
    testShouldFail = true
    await fillCustomForm(dom, { id: 'acme-test-fail' })
    await click('c-submit')
    assert.match(byId('c-error').textContent ?? '', /密钥无效/)
    assert.equal(
      sentTypes.includes('provider:create'),
      false,
      '测速失败时不得落盘（否则会留下一个用不了的服务）',
    )
  })

  it('校验通过且测速成功 ⇒ 落盘', async () => {
    await fillCustomForm(dom, { id: 'acme-ok' })
    await click('c-submit')
    assert.ok(sentTypes.includes('service:test'), '应先测速')
    assert.ok(sentTypes.includes('provider:create'), '测通了才落盘')
    assert.ok(
      sentTypes.indexOf('service:test') < sentTypes.indexOf('provider:create'),
      '测速必须发生在落盘之前',
    )
    // 2026-12-16：测速成功提示统一为「你好世界 {时延} ms」并记入状态，
    // 保存后返回主界面由对应服务行显示。
    const stored = await chrome.storage.local.get(STORAGE_KEYS.serviceTestStates)
    const states = stored[STORAGE_KEYS.serviceTestStates] as Record<
      string,
      { latencyText?: string }
    >
    assert.equal(states?.['acme-ok']?.latencyText, '你好世界 12 ms')
  })
})

describe('F-360 · 第三方模型提供商的保存契约', () => {
  it('模型目录为空 ⇒ 报错「请至少添加一个模型。」，不落盘', async () => {
    // 清空目录（默认渲染的是目录自带模型）
    const tbody = byId('b-models')
    tbody.textContent = ''
    ;(byId('b-key') as HTMLInputElement).value = 'sk-x'
    await click('b-save')
    assert.match(byId('b-error').textContent ?? '', /请至少添加一个模型/)
    assert.equal(sentTypes.includes('config:set'), false, '校验不通过时不得落盘（config:set）')
    assert.equal(sentTypes.includes('service:test'), false, '校验不通过时不应测速')
  })

  it('API 密钥为空（从未保存过）⇒ 报错「API 密钥不能为空。」，不落盘', async () => {
    await ensureModelRow(dom, 'b-models', 'b-add', { modelId: 'test-model' })
    ;(byId('b-key') as HTMLInputElement).value = ''
    await click('b-save')
    assert.match(byId('b-error').textContent ?? '', /API 密钥不能为空/)
    assert.equal(sentTypes.includes('config:set'), false, '密钥缺失时不得落盘')
    assert.equal(sentTypes.includes('service:test'), false, '校验不通过时不应测速')
  })

  it('API 地址不合法 ⇒ 报错，不落盘', async () => {
    await fillBuiltinForm(dom, { url: 'ftp://api.example.com' })
    await click('b-save')
    assert.match(byId('b-error').textContent ?? '', /API 地址不合法/)
    assert.equal(sentTypes.includes('config:set'), false, '地址不合法时不得落盘')
    assert.equal(sentTypes.includes('service:test'), false, '校验不通过时不应测速')
  })

  it('测速失败 ⇒ 错误区显示原因，且**不落盘**', async () => {
    testShouldFail = true
    await fillBuiltinForm(dom)
    await click('b-save')
    assert.match(byId('b-error').textContent ?? '', /密钥无效/)
    assert.equal(sentTypes.includes('config:set'), false, '测速失败时不得落盘')
  })

  it('校验通过且测速成功 ⇒ 落盘', async () => {
    await fillBuiltinForm(dom)
    await click('b-save')
    assert.ok(sentTypes.includes('service:test'), '应先测速')
    assert.ok(sentTypes.includes('config:set'), '测通了才落盘')
    assert.ok(
      sentTypes.indexOf('service:test') < sentTypes.indexOf('config:set'),
      '测速必须发生在落盘之前',
    )
    const stored = await chrome.storage.local.get(STORAGE_KEYS.serviceTestStates)
    const states = stored[STORAGE_KEYS.serviceTestStates] as Record<
      string,
      { latencyText?: string }
    >
    const entries = Object.values(states ?? {})
    assert.ok(
      entries.some((entry) => entry.latencyText === '你好世界 12 ms'),
      `测速提示应为统一格式：${JSON.stringify(states)}`,
    )
  })
})
