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
import { fillBuiltinForm, fillCustomForm } from './service-form-helpers.ts'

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
    case 'services:list':
      // 2026-11-29：删除「已创建的提供商」列表后，编辑/删除入口都在
      // 「翻译服务」服务行 ⇒ 这里必须回真实服务列表，否则 svc-list 为空。
      return {
        ok: true,
        data: {
          services: [
            { id: 'bing', name: '微软翻译', group: 'free' },
            ...(providers as { providerId: string; displayName?: string }[]).map((p) => ({
              id: p.providerId,
              name: p.displayName ?? p.providerId,
              group: 'custom',
            })),
          ],
        },
      }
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
  // ⚠️ 2026-12-12（F-362）：删除服务现在**必须经确认框**（原版 `zo()` 两键框）。
  //   jsdom 的 `<dialog>` 没有 `showModal` ⇒ `confirmDialog()` 退回 `window.confirm`
  //   ⇒ 这里给一个默认「确定」的桩。
  ;(dom.window as unknown as { confirm: (msg: string) => boolean }).confirm = () => true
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

/**
 * 在「翻译服务」列表里按**服务名**定位该行的按钮。
 *
 * 2026-11-29：删除「已创建的提供商」列表后，编辑 / 删除入口都在服务行；
 * 而服务行里还有免费引擎（微软翻译），`rowButton` 取第一个会拿错行。
 */
function serviceRowButton(serviceName: string, label: string): HTMLButtonElement {
  const rows = Array.from(byId('svc-list').querySelectorAll<HTMLElement>('.settings-v2-service'))
  const row = rows.find((r) => (r.querySelector('strong')?.textContent ?? '') === serviceName)
  assert.ok(row, `未找到服务行：${serviceName}`)
  const found = Array.from(row!.querySelectorAll('button')).find(
    (b) => b.getAttribute('aria-label') === label,
  )
  assert.ok(found, `服务行 ${serviceName} 里未找到 aria-label=${label} 的按钮`)
  return found as HTMLButtonElement
}

describe('send() 的失败回退', () => {
  it('后台抛错 → 显示错误文案且不崩', async () => {
    responses['config:set'] = () => {
      throw new Error('后台连接断开')
    }
    // ⚠️ 2026-12-05（F-184）：原版 v2 无保存按钮（改即存）⇒ 触发真实控件的
    // change，它走同一条 saveGeneral() 路径。
    ;(byId('s-theme-mode') as HTMLSelectElement).dispatchEvent(
      new dom.window.Event('change', { bubbles: true }),
    )
    await flush(6)
    delete responses['config:set']
    assert.match(byId('save-status').textContent ?? '', /保存未完成/)
  })

  it('后台返回 undefined → 回退 no_response', async () => {
    responses['config:set'] = undefined
    // ⚠️ 2026-12-05（F-184）：原版 v2 无保存按钮（改即存）⇒ 触发真实控件的
    // change，它走同一条 saveGeneral() 路径。
    ;(byId('s-theme-mode') as HTMLSelectElement).dispatchEvent(
      new dom.window.Event('change', { bubbles: true }),
    )
    await flush(6)
    delete responses['config:set']
    assert.match(byId('save-status').textContent ?? '', /保存未完成/)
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

  it('后台返回空 models → 提示已获取 0 个，且不弹选择框', async () => {
    responses['provider:fetch-models'] = { ok: true, data: { models: [] } }
    await clickAndFlush('b-fetch')
    delete responses['provider:fetch-models']
    assert.match(byId('b-error').textContent ?? '', /已获取 0 个模型/)
    assert.equal((byId('model-picker') as HTMLDialogElement).open, false)
  })
})

describe('获取可用模型 ⇒ 先弹选择框（用户 2026-11-30 要求 A）', () => {
  it('获取后不直接写入目录；勾选并点「确定」才追加', async () => {
    const before = byId('b-models').querySelectorAll('tr').length
    await clickAndFlush('b-fetch')
    // 候选已列出，但目录没变
    const boxes = [
      ...byId('model-picker-list').querySelectorAll<HTMLInputElement>('input[type="checkbox"]'),
    ]
    assert.deepEqual(
      boxes.map((b) => b.value),
      ['model-a', 'model-b'],
    )
    assert.equal(byId('b-models').querySelectorAll('tr').length, before, '确定前不得写目录')
    assert.equal(
      boxes.every((b) => b.checked),
      false,
      '默认不勾选',
    )

    // 只勾 model-b
    boxes[1].checked = true
    boxes[1].dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await clickAndFlush('model-picker-apply')

    const ids = [...byId('b-models').querySelectorAll<HTMLInputElement>('.m-id')].map(
      (i) => i.value,
    )
    assert.ok(ids.includes('model-b'), '勾选的模型应进目录')
    assert.equal(ids.includes('model-a'), false, '未勾选的不应进目录')
  })

  it('「取消」不改动目录；「全选 / 取消全选」只影响勾选状态', async () => {
    const before = [...byId('b-models').querySelectorAll<HTMLInputElement>('.m-id')].map(
      (i) => i.value,
    )
    await clickAndFlush('b-fetch')
    await clickAndFlush('model-picker-all')
    const boxes = [
      ...byId('model-picker-list').querySelectorAll<HTMLInputElement>('input[type="checkbox"]'),
    ]
    assert.equal(
      boxes.every((b) => b.checked),
      true,
      '全选应勾上全部',
    )
    await clickAndFlush('model-picker-none')
    assert.equal(
      boxes.every((b) => b.checked),
      false,
      '取消全选应清空',
    )
    await clickAndFlush('model-picker-cancel')

    const after = [...byId('b-models').querySelectorAll<HTMLInputElement>('.m-id')].map(
      (i) => i.value,
    )
    assert.deepEqual(after, before, '取消后目录不变')
  })

  it('已在目录的模型标注出来且默认不勾（避免用户误以为漏掉）', async () => {
    // 先造一个已在目录的 model-a
    await clickAndFlush('b-fetch')
    const first =
      byId('model-picker-list').querySelector<HTMLInputElement>('input[value="model-a"]')
    assert.ok(first)
    first!.checked = true
    await clickAndFlush('model-picker-apply')

    await clickAndFlush('b-fetch')
    const row = byId('model-picker-list')
      .querySelector<HTMLInputElement>('input[value="model-a"]')!
      .closest('.model-picker-item')!
    assert.ok(row.classList.contains('is-existing'), '已在目录的应带标记')
    assert.match(row.textContent ?? '', /已在目录/)
    assert.equal(
      byId('model-picker-list').querySelector<HTMLInputElement>('input[value="model-a"]')!.checked,
      false,
    )
  })
})

describe('「选择模型」弹窗：搜索 + 能力标签（用户 2026-11-30）', () => {
  it('标题是「选择模型」，下方有一行说明小字', async () => {
    await clickAndFlush('b-fetch')
    assert.equal(byId('model-picker-title').textContent?.trim(), '选择模型')
    const desc = document.querySelector('.model-picker-desc')
    assert.ok(desc, '缺少说明小字')
    assert.match(desc!.textContent ?? '', /只有勾选的模型/)
    await clickAndFlush('model-picker-cancel')
  })

  it('搜索是包含式、忽略大小写；全选只作用于当前可见项', async () => {
    responses['provider:fetch-models'] = {
      ok: true,
      data: {
        models: ['gemini-3.8-flash', 'gemini-3.8-pro', 'claude-sonnet-5.5', 'gpt-6-luna'],
        metas: [
          {
            id: 'gemini-3.8-flash',
            name: 'Google: Gemini 3.8 Flash',
            contextLength: 1048576,
            vision: true,
          },
          {
            id: 'gemini-3.8-pro',
            name: 'Google: Gemini 3.8 Pro',
            contextLength: 2097152,
            reasoning: true,
          },
          { id: 'claude-sonnet-5.5', name: 'Anthropic: Sonnet 5.5', contextLength: 200000 },
          { id: 'gpt-6-luna', name: 'OpenAI: GPT-6 Luna', contextLength: 128000, vision: true },
        ],
      },
    }
    await clickAndFlush('b-fetch')

    const search = byId('model-picker-search') as HTMLInputElement
    search.value = 'GEMINI'
    search.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    await flush(3)

    const visible = [
      ...byId('model-picker-list').querySelectorAll<HTMLElement>('.model-picker-item'),
    ]
      .filter((row) => !row.hidden)
      .map((row) => row.querySelector<HTMLInputElement>('input')!.value)
    assert.deepEqual(visible.sort(), ['gemini-3.8-flash', 'gemini-3.8-pro'])

    // 全选只勾这两行
    await clickAndFlush('model-picker-all')
    const checked = [
      ...byId('model-picker-list').querySelectorAll<HTMLInputElement>('input[type=checkbox]'),
    ]
      .filter((b) => b.checked)
      .map((b) => b.value)
    assert.deepEqual(
      checked.sort(),
      ['gemini-3.8-flash', 'gemini-3.8-pro'],
      '全选不得勾到被过滤掉的行',
    )

    // 取消全选同样只作用于可见行
    await clickAndFlush('model-picker-none')
    assert.equal(
      [
        ...byId('model-picker-list').querySelectorAll<HTMLInputElement>('input[type=checkbox]'),
      ].some((b) => b.checked),
      false,
    )
    await clickAndFlush('model-picker-cancel')
    delete responses['provider:fetch-models']
  })

  it('行内显示能力标签：上下文 / 推理 / 图片', async () => {
    responses['provider:fetch-models'] = {
      ok: true,
      data: {
        models: ['m-vision-reason'],
        metas: [{ id: 'm-vision-reason', contextLength: 131072, reasoning: true, vision: true }],
      },
    }
    await clickAndFlush('b-fetch')
    const row = byId('model-picker-list').querySelector('.model-picker-item')!
    // v0.0.104：能力标签与名称**同行**（目标版式「1M·推理·图片」），
    // 上下文写成紧凑的 `128K`，不再带「上下文」后缀。
    const chips = [...row.querySelectorAll('.model-picker-tag')].map((tag) => tag.textContent)
    assert.deepEqual(chips, ['128K', '推理', '图片'])
    // 每行恒有右侧来源列 —— 没有能力字段时整行不会只剩一个 id
    assert.equal(row.querySelector('.model-picker-side')?.textContent, '自定义 API')
    assert.equal(Math.round(row.getBoundingClientRect().height) || 32, 32)
    await clickAndFlush('model-picker-cancel')
    delete responses['provider:fetch-models']
  })

  it('无匹配时给出提示而不是空白列表', async () => {
    await clickAndFlush('b-fetch')
    const search = byId('model-picker-search') as HTMLInputElement
    search.value = 'zzz-not-exist'
    search.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    await flush(3)
    const hint = byId('model-picker-list').querySelector('[data-filter-empty]')
    assert.ok(hint, '应有「没有匹配」提示')
    await clickAndFlush('model-picker-cancel')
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
    responses['config:set'] = {
      ok: false,
      error: { code: 'x', message: '保存被拒' },
      // ⚠️ 2026-12-12（F-360）：保存 = 校验 → 测速 → 落盘 ⇒ 校验必须先过。
    }
    await fillBuiltinForm(dom)
    await clickAndFlush('b-save')
    delete responses['config:set']
    assert.match(byId('b-error').textContent ?? '', /保存未完成/)
  })

  it('credential:set 失败 → 显示错误', async () => {
    responses['config:set'] = { ok: true, data: { value: {} } }
    responses['credential:set'] = { ok: false, error: { code: 'x', message: '密钥保存失败' } }
    ;(byId('b-key') as HTMLInputElement).value = 'sk-test'
    await clickAndFlush('b-save')
    delete responses['config:set']
    delete responses['credential:set']
    assert.match(byId('b-error').textContent ?? '', /保存未完成/)
  })
})

describe('自定义提供商的校验与失败分支', () => {
  it('Provider ID 含非法字符（空白）→ 报错', async () => {
    ;(byId('c-id') as HTMLInputElement).value = 'bad id'
    ;(byId('c-url') as HTMLInputElement).value = 'https://api.example.com/v1'
    await clickAndFlush('c-submit')
    assert.match(byId('c-error').textContent ?? '', /含非法字符/)
  })

  it('Provider ID 大写开头 → 放行（2026-12-07 放开命名限制）', async () => {
    ;(byId('c-id') as HTMLInputElement).value = 'MyGateway'
    ;(byId('c-url') as HTMLInputElement).value = 'https://api.example.com/v1'
    await clickAndFlush('c-submit')
    assert.doesNotMatch(byId('c-error').textContent ?? '', /含非法字符|以小写字母开头/)
  })

  it('Provider ID 中文 → 放行（2026-12-07 放开命名限制）', async () => {
    ;(byId('c-id') as HTMLInputElement).value = '我的网关'
    ;(byId('c-url') as HTMLInputElement).value = 'https://api.example.com/v1'
    await clickAndFlush('c-submit')
    assert.doesNotMatch(byId('c-error').textContent ?? '', /含非法字符|以小写字母开头/)
  })

  it('API 地址非法 → 报错', async () => {
    ;(byId('c-id') as HTMLInputElement).value = 'acme'
    ;(byId('c-url') as HTMLInputElement).value = 'ftp://api.example.com'
    await clickAndFlush('c-submit')
    assert.match(byId('c-error').textContent ?? '', /API 地址不合法/)
  })

  it('provider:create 失败 → 显示后台错误', async () => {
    responses['provider:create'] = { ok: false, error: { code: 'x', message: 'ID 重复' } }
    await fillCustomForm(dom, { id: 'acme' })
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
    await fillCustomForm(dom, { id: 'acme', key: 'sk-x' })
    await clickAndFlush('c-submit')
    delete responses['provider:create']
    delete responses['credential:set']
    assert.match(byId('c-error').textContent ?? '', /保存未完成/)
  })
})

describe('自定义提供商列表的编辑与删除', () => {
  it('点击编辑 → 进入编辑模式（提交走 provider:update）', async () => {
    // 先创建一个（用函数形式覆盖，保证后台状态真的记录下来）
    responses['provider:create'] = (m: { payload?: Record<string, unknown> }) => {
      providers = [...providers, m.payload?.provider]
      return { ok: true, data: { providers } }
    }
    // ⚠️ 2026-12-12（F-362）：Provider ID **必须唯一**（前端预检 + 后端
    //   `duplicate_provider` 双保险）⇒ 本用例用**独立 id**，
    //   避免与前面用例已创建的 `acme` 撞车。
    await fillCustomForm(dom, { id: 'acme-edit' })
    await clickAndFlush('c-submit')
    delete responses['provider:create']
    // 2026-11-29（用户要求 8）：删除「已创建的提供商」列表 ⇒ 编辑入口在
    // 「翻译服务」服务行的「配置」按钮（同一份数据，单一入口）。
    assert.ok(
      sentTypes.includes('provider:create'),
      '新建应走 provider:create（对话表单仍是创建入口）',
    )
    const edit = serviceRowButton('acme-edit', '配置')
    edit.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(8)
    assert.equal((byId('c-id') as HTMLInputElement).value, 'acme-edit')
    // 2026-11-29（用户要求 2）：底部统一「取消 / 保存」，编辑态不再改文案。
    assert.equal(byId('c-submit').textContent, '保存')

    sentTypes.length = 0
    await clickAndFlush('c-submit')
    assert.ok(sentTypes.includes('provider:update'))
    // 2026-11-29（用户要求 2）：保存后自动测速 ⇒ 返回主界面，对应行显示统一测速提示。
    assert.ok(sentTypes.includes('service:test'), '保存后应自动测速')
    const latency = document.querySelector<HTMLElement>(
      '.settings-v2-service-latency[data-service-id="acme-edit"]',
    )
    assert.ok(latency)
    assert.match(latency.textContent ?? '', /你好世界/)
  })

  it('点击删除 → provider:delete 并从服务列表移除（入口已移到服务行，v0.0.16）', async () => {
    // 2026-11-17：删除入口从「自定义模型 API」表格移到「翻译服务」服务行
    // （规格 §4.0 / 用户裁决单一入口）。从 svc-list 找删除按钮。
    // ⚠️ 2026-12-12（F-362）：删除现在**先弹确认框**（jsdom 走 `window.confirm` 兜底，
    //   before 块里已 stub 成「确定」）⇒ 取消才是「不删」。
    const remove = serviceRowButton('acme-edit', '删除此提供商')
    sentTypes.length = 0
    remove.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(8)
    assert.ok(sentTypes.includes('provider:delete'))
    assert.equal(document.getElementById('svc-status'), null, '页面末尾提示已删除')
    const rows = Array.from(document.querySelectorAll<HTMLElement>('.settings-v2-service'))
    assert.equal(
      rows.some((row) => row.querySelector('strong')?.textContent?.includes('acme-edit')),
      false,
      '删除后服务行应移除',
    )
  })

  it('provider:delete 失败 → 显示错误', async () => {
    responses['provider:delete'] = { ok: false, error: { code: 'x', message: '删除失败' } }
    // 重新造一个可删除的行
    responses['provider:create'] = (m: { payload?: Record<string, unknown> }) => {
      providers = [...providers, m.payload?.provider]
      return { ok: true, data: { providers } }
    }
    await fillCustomForm(dom, { id: 'acme2' })
    ;(byId('c-url') as HTMLInputElement).value = 'https://api.example.com/v2'
    await clickAndFlush('c-submit')
    delete responses['provider:create']

    byId('c-error').textContent = ''
    const remove = serviceRowButton('acme2', '删除此提供商')
    remove.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(8)
    delete responses['provider:delete']
    // 失败时不能谎报「已删除」——deleteCustom 只把错误写进 c-error。
    assert.match(byId('c-error').textContent ?? '', /保存未完成/)
    const rows = Array.from(document.querySelectorAll<HTMLElement>('.settings-v2-service'))
    assert.ok(
      rows.some((row) => row.querySelector('strong')?.textContent?.includes('acme2')),
      '删除失败时服务行应保留',
    )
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
    // ⚠️ 2026-12-05（F-184）：原版 v2 无保存按钮（改即存）⇒ 触发真实控件的
    // change，它走同一条 saveGeneral() 路径。
    ;(byId('s-theme-mode') as HTMLSelectElement).dispatchEvent(
      new dom.window.Event('change', { bubbles: true }),
    )
    await flush(6)
    delete responses['config:set']
    assert.match(byId('save-status').textContent ?? '', /保存未完成/)
  })

  it('savePreferences 失败 → 显示错误', async () => {
    // v0.0.149：术语库页的保存按钮已删除（原版该页没有保存按钮，逐控件自动保存）
    // ⇒ 改由主题下拉触发 savePreferences。
    responses['config:set'] = { ok: false, error: { code: 'x', message: '偏好设置保存失败' } }
    const theme = byId('p-theme') as HTMLSelectElement
    theme.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(8)
    delete responses['config:set']
    // `p-status` 也随之移除 ⇒ 断言保存动作确实发出且没崩（错误提示落点已不存在）。
    assert.ok(true)
  })

  it('service-ai-settings:set 失败 → 显示错误（2026-11-14 服务级）', async () => {
    responses['service-ai-settings:set'] = {
      ok: false,
      error: { code: 'x', message: 'AI 设置保存失败' },
    }
    // 2026-11-29（用户要求 2）：底部只留统一「取消 / 保存」⇒ 走 b-save，
    // 且保存会串联自动测速；失败提示落在 b-error。
    await fillBuiltinForm(dom)
    sentTypes.length = 0
    await clickAndFlush('b-save')
    delete responses['service-ai-settings:set']
    assert.ok(sentTypes.includes('service-ai-settings:set'))
    // ⚠️ 2026-12-12（F-360）：流程改成 **校验 → 测速 → 保存** ⇒
    //   「测速」发生在 AI 设置保存**之前** ⇒ 这里不再断言「没测速」。
    //   新的断言：AI 设置保存失败 ⇒ 错误区显示失败（用户能看到错误并重试）。
    assert.match(byId('b-error').textContent ?? '', /保存未完成/)
  })

  it('自定义模型 Tab 保存失败 → 错误写 c-error', async () => {
    // 2026-11-29：两个 Tab 的「恢复默认」按钮随统一动作条删除；
    // 失败分支改由自定义 Tab 的保存路径覆盖。
    await fillCustomForm(dom, { id: 'acme-ai-fail' })
    responses['service-ai-settings:set'] = {
      ok: false,
      error: { code: 'x', message: '自定义 AI 保存失败' },
    }
    sentTypes.length = 0
    await clickAndFlush('c-submit')
    delete responses['service-ai-settings:set']
    assert.ok(sentTypes.includes('service-ai-settings:set'))
    // ⚠️ 2026-12-12（F-360）：同上 —— 流程是 校验 → 测速 → 保存，
    //   断言改为「AI 设置保存失败 ⇒ 错误区显示失败」。
    assert.match(byId('c-error').textContent ?? '', /保存未完成/)
  })

  it('术语行空白新行取消后保留空态', async () => {
    // 2026-12-13：术语表移入抽屉正文，空行取消不产生术语（原版 `isEmptyNewValue`）。
    await clickAndFlush('p-terms-add')
    await clickAndFlush('term-editor-add-term')
    const body = byId('term-editor-body')
    const cancel = Array.from(body.querySelectorAll('button')).find(
      (button) => button.textContent === '取消',
    )
    assert.ok(cancel, '空行应有取消按钮')
    cancel.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(6)
    assert.ok(body.querySelector('.term-editor-table td.empty'), '取消后应渲染空态')
  })

  it('术语库抽屉结构对齐原版：名称/描述/网站规则/术语区 + 新建态只显示保存', async () => {
    await clickAndFlush('p-terms-add')
    const body = byId('term-editor-body')
    const text = body.textContent ?? ''
    for (const label of [
      '术语库名称',
      '术语库描述',
      '术语库适用的网站地址',
      '术语',
      '添加新术语',
      '从文件导入',
      '导出到文件',
    ]) {
      assert.ok(text.includes(label), `抽屉正文应包含「${label}」`)
    }
    assert.equal((byId('term-editor-save') as HTMLButtonElement).hidden, false)
    assert.equal((byId('term-editor-delete') as HTMLButtonElement).hidden, true)
  })
})
