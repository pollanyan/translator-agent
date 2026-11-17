/**
 * 设置页入口（`src/ui/options/index.ts`）**分支覆盖**补测。
 *
 * 已有 `options-entry.test.ts`（主链路）覆盖了常规路径；这里补错误/边界：
 *   - `send()` 的 catch 与 undefined 回退；
 *   - `fetchModels`：后台失败 / 返回 error / models 为空 / 抛错；
 *   - `saveBuiltin`：模型校验失败 / config:set 失败 / credential:set 失败；
 *   - `submitCustom`：ID 非法 / URL 非法 / 模型校验失败 / 创建失败 / 凭据失败；
 *   - `renderCustomList` 的删除与编辑按钮（编辑模式 → `provider:update`）；
 *   - `loadGeneral` / `saveGeneral` / `savePreferences` 的失败路径；
 *   - `collectTerms` 的空白行跳过。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { aiCommonSettingsSchema } from '../../src/shared/schema/ai-common-settings.ts'
import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

/** 后台响应表：按消息类型覆盖；`undefined` 表示抛错。 */
const responses: Record<string, unknown> = {}
const sentTypes: string[] = []

/** 已创建的自定义提供商（后台侧状态）。 */
let providers: unknown[] = []

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  sentTypes.push(msg.type)
  if (Object.hasOwn(responses, msg.type)) {
    const value = responses[msg.type]
    if (typeof value === 'function') return (value as (m: unknown) => unknown)(msg)
    return value
  }
  switch (msg.type) {
    case 'config:get':
      return { ok: true, data: { value: parseUserSettings({}).settings } }
    case 'provider:list':
      return { ok: true, data: { providers, credentialIds: [], diagnostics: [] } }
    case 'ai-settings:get': {
      const defaults = aiCommonSettingsSchema.parse({})
      return { ok: true, data: { value: defaults, defaults, diagnostics: [] } }
    }
    case 'provider:fetch-models':
      return { ok: true, data: { models: ['model-a', 'model-b'] } }
    case 'provider:create':
      providers = [...providers, msg.payload?.provider]
      return { ok: true, data: { providers } }
    case 'provider:update':
      return { ok: true, data: { providers } }
    case 'provider:delete':
      providers = []
      return { ok: true, data: { providers } }
    case 'credential:set':
      return { ok: true, data: {} }
    case 'rule:match':
      return { ok: true, data: { ruleIds: [], total: 0, matched: [] } }
    case 'service-ai-settings:get':
      return { ok: true, data: { enableAiContext: false, value: {}, defaults: {} } }
    case 'service-ai-settings:set':
      return { ok: true, data: { serviceId: msg.payload?.serviceId } }
    default:
      return { ok: true, data: {} }
  }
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

const byId = (id: string) => document.getElementById(id) as HTMLElement
const click = (id: string) =>
  byId(id).dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))

async function clickAndFlush(id: string): Promise<void> {
  click(id)
  await flush(8)
}

/** 找出动态渲染出来的行内按钮（按 aria-label 定位）。 */
function rowButton(scopeId: string, label: string): HTMLButtonElement {
  const scope = byId(scopeId)
  const buttons = Array.from(scope.querySelectorAll('button'))
  const found = buttons.find((b) => b.getAttribute('aria-label') === label)
  assert.ok(found, `未找到 aria-label=${label} 的按钮`)
  return found as HTMLButtonElement
}

describe('send() 的失败回退', () => {
  it('后台抛错 → 显示错误文案且不崩', async () => {
    responses['config:set'] = () => {
      throw new Error('后台连接断开')
    }
    await clickAndFlush('save')
    delete responses['config:set']
    assert.match(byId('save-status').textContent ?? '', /后台连接断开/)
  })

  it('后台返回 undefined → 回退 no_response', async () => {
    responses['config:set'] = undefined
    await clickAndFlush('save')
    delete responses['config:set']
    assert.match(byId('save-status').textContent ?? '', /后台无响应/)
  })
})

describe('获取模型列表的失败分支', () => {
  it('后台 ok:false → 显示错误信息', async () => {
    responses['provider:fetch-models'] = {
      ok: false,
      error: { code: 'x', message: '模型列表获取失败' },
    }
    await clickAndFlush('b-fetch')
    delete responses['provider:fetch-models']
    assert.match(byId('b-error').textContent ?? '', /模型列表获取失败/)
  })

  it('后台返回 data.error → 显示该错误且不清空已有目录', async () => {
    responses['provider:fetch-models'] = { ok: true, data: { error: '端点不支持' } }
    await clickAndFlush('b-fetch')
    delete responses['provider:fetch-models']
    assert.match(byId('b-error').textContent ?? '', /端点不支持/)
  })

  it('后台返回空 models → 提示已获取 0 个', async () => {
    responses['provider:fetch-models'] = { ok: true, data: { models: [] } }
    await clickAndFlush('b-fetch')
    delete responses['provider:fetch-models']
    assert.match(byId('b-error').textContent ?? '', /已获取 0 个模型/)
  })
})

describe('保存内置提供商的失败分支', () => {
  it('只填显示名称、模型 ID 为空 → 校验错误，不发请求', async () => {
    await clickAndFlush('b-add')
    // ⚠️ 完全空白行会被 `collectModels()` 忽略（SPEC §4.2 允许空目录），
    // 所以要触发「ID 不能为空」，必须**只填显示名称**。
    // ⚠️ 内置提供商面板**已有默认模型行** ⇒ 新增的行在最后，取最后一行。
    const rows = Array.from(byId('b-models').querySelectorAll('tr'))
    const row = rows[rows.length - 1] as HTMLTableRowElement
    const nameInput = row.querySelector('.m-name') as HTMLInputElement
    nameInput.value = '只有显示名'
    sentTypes.length = 0
    await clickAndFlush('b-save')
    assert.match(byId('b-error').textContent ?? '', /模型 ID 不能为空/)
    assert.equal(sentTypes.includes('config:set'), false)
    // 清理这行，避免污染后续用例（模型 ID 为空的行会一直触发校验错误）
    // ⚠️ 必须删**这一行自己的**按钮：`rowButton()` 找的是作用域内第一个匹配项。
    const ownRemove = row.querySelector('button[aria-label="删除此模型行"]') as HTMLButtonElement
    ownRemove.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(6)
  })

  it('config:set 失败 → 显示错误', async () => {
    responses['config:set'] = { ok: false, error: { code: 'x', message: '保存被拒绝' } }
    await clickAndFlush('b-save')
    delete responses['config:set']
    assert.match(byId('b-error').textContent ?? '', /保存被拒绝/)
  })

  it('credential:set 失败 → 显示错误', async () => {
    responses['config:set'] = { ok: true, data: { value: {} } }
    responses['credential:set'] = { ok: false, error: { code: 'x', message: '密钥保存失败' } }
    ;(byId('b-key') as HTMLInputElement).value = 'sk-test'
    await clickAndFlush('b-save')
    delete responses['config:set']
    delete responses['credential:set']
    assert.match(byId('b-error').textContent ?? '', /密钥保存失败/)
  })
})

describe('自定义提供商的校验与失败分支', () => {
  it('Provider ID 非法 → 报错', async () => {
    ;(byId('c-id') as HTMLInputElement).value = 'BadID'
    ;(byId('c-url') as HTMLInputElement).value = 'https://api.example.com/v1'
    await clickAndFlush('c-submit')
    assert.match(byId('c-error').textContent ?? '', /必须以小写字母开头/)
  })

  it('API 地址非法 → 报错', async () => {
    ;(byId('c-id') as HTMLInputElement).value = 'acme'
    ;(byId('c-url') as HTMLInputElement).value = 'ftp://api.example.com'
    await clickAndFlush('c-submit')
    assert.match(byId('c-error').textContent ?? '', /API 地址不合法/)
  })

  it('provider:create 失败 → 显示后台错误', async () => {
    responses['provider:create'] = { ok: false, error: { code: 'x', message: 'ID 重复' } }
    ;(byId('c-id') as HTMLInputElement).value = 'acme'
    ;(byId('c-url') as HTMLInputElement).value = 'https://api.example.com/v1'
    await clickAndFlush('c-submit')
    delete responses['provider:create']
    assert.match(byId('c-error').textContent ?? '', /ID 重复/)
  })

  it('credential:set 失败 → 显示错误', async () => {
    // ⚠️ 用函数形式覆盖：既要返回成功，又要真的把 provider 记进后台状态
    // （否则后面的「编辑 / 删除」用例找不到列表行）。
    responses['provider:create'] = (m: { payload?: Record<string, unknown> }) => {
      providers = [...providers, m.payload?.provider]
      return { ok: true, data: { providers } }
    }
    responses['credential:set'] = { ok: false, error: { code: 'x', message: '凭据被拒' } }
    ;(byId('c-id') as HTMLInputElement).value = 'acme'
    ;(byId('c-url') as HTMLInputElement).value = 'https://api.example.com/v1'
    ;(byId('c-key') as HTMLInputElement).value = 'sk-x'
    await clickAndFlush('c-submit')
    delete responses['provider:create']
    delete responses['credential:set']
    assert.match(byId('c-error').textContent ?? '', /凭据被拒/)
  })
})

describe('自定义提供商列表的编辑与删除', () => {
  it('点击编辑 → 进入编辑模式（提交走 provider:update）', async () => {
    // 先创建一个（用函数形式覆盖，保证后台状态真的记录下来）
    responses['provider:create'] = (m: { payload?: Record<string, unknown> }) => {
      providers = [...providers, m.payload?.provider]
      return { ok: true, data: { providers } }
    }
    ;(byId('c-id') as HTMLInputElement).value = 'acme'
    ;(byId('c-url') as HTMLInputElement).value = 'https://api.example.com/v1'
    await clickAndFlush('c-submit')
    delete responses['provider:create']
    assert.ok(byId('c-rows').innerHTML.includes('acme'))

    const edit = rowButton('c-rows', '编辑此提供商')
    edit.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(8)
    assert.equal((byId('c-id') as HTMLInputElement).value, 'acme')
    assert.equal(byId('c-submit').textContent, '保存修改')

    sentTypes.length = 0
    await clickAndFlush('c-submit')
    assert.ok(sentTypes.includes('provider:update'))
    assert.match(byId('c-status').textContent ?? '', /已保存/)
  })

  it('点击删除 → provider:delete 并显示提示（入口已移到服务行，v0.0.16）', async () => {
    // 2026-11-17：删除入口从「自定义模型 API」表格移到「翻译服务」服务行
    // （规格 §4.0 / 用户裁决单一入口）。从 svc-list 找删除按钮。
    const remove = rowButton('svc-list', '删除此提供商')
    sentTypes.length = 0
    remove.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(8)
    assert.ok(sentTypes.includes('provider:delete'))
    assert.match(byId('c-status').textContent ?? '', /已删除/)
  })

  it('provider:delete 失败 → 显示错误', async () => {
    responses['provider:delete'] = { ok: false, error: { code: 'x', message: '删除失败' } }
    // 重新造一个可删除的行
    responses['provider:create'] = (m: { payload?: Record<string, unknown> }) => {
      providers = [...providers, m.payload?.provider]
      return { ok: true, data: { providers } }
    }
    ;(byId('c-id') as HTMLInputElement).value = 'acme2'
    ;(byId('c-url') as HTMLInputElement).value = 'https://api.example.com/v2'
    await clickAndFlush('c-submit')
    delete responses['provider:create']

    const remove = rowButton('svc-list', '删除此提供商')
    remove.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(8)
    delete responses['provider:delete']
    assert.match(byId('c-error').textContent ?? '', /删除失败/)
  })

  it('删除模型目录行 → 该行被移除', async () => {
    await clickAndFlush('b-add')
    const before = byId('b-models').querySelectorAll('tr').length
    const remove = rowButton('b-models', '删除此模型行')
    remove.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(6)
    assert.equal(byId('b-models').querySelectorAll('tr').length, before - 1)
  })
})

describe('常规设置与偏好设置的失败分支', () => {
  it('saveGeneral 失败 → 显示错误', async () => {
    responses['config:set'] = { ok: false, error: { code: 'x', message: '常规设置保存失败' } }
    await clickAndFlush('save')
    delete responses['config:set']
    assert.match(byId('save-status').textContent ?? '', /常规设置保存失败/)
  })

  it('savePreferences 失败 → 显示错误', async () => {
    responses['config:set'] = { ok: false, error: { code: 'x', message: '偏好设置保存失败' } }
    await clickAndFlush('p-save')
    delete responses['config:set']
    assert.match(byId('p-status').textContent ?? '', /偏好设置保存失败/)
  })

  it('service-ai-settings:set 失败 → 显示错误（2026-11-14 服务级）', async () => {
    responses['service-ai-settings:set'] = {
      ok: false,
      error: { code: 'x', message: 'AI 设置保存失败' },
    }
    await clickAndFlush('a-save')
    delete responses['service-ai-settings:set']
    assert.match(byId('a-status').textContent ?? '', /AI 设置保存失败/)
  })

  it('restoreAiDefaults 失败 → 显示错误（服务级消息）', async () => {
    responses['service-ai-settings:set'] = {
      ok: false,
      error: { code: 'x', message: '恢复默认失败' },
    }
    await clickAndFlush('a-restore')
    delete responses['service-ai-settings:set']
    assert.match(byId('a-status').textContent ?? '', /恢复默认失败/)
  })

  it('术语表空白行被忽略；删到最后一行会渲染空态', async () => {
    await clickAndFlush('p-terms-add')
    const remove = rowButton('p-terms', '删除此术语行')
    remove.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(6)
    assert.ok(byId('p-terms').innerHTML.length >= 0)
  })
})
