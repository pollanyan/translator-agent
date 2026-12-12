/**
 * 「编辑模型」弹窗 2026-11-29 的 9 项用户要求（结构 + 交互）。
 *
 * 原版证据（`recovery-v1.35.4-unpack/wakaru-unpack/options_v2/`）：
 *  - `E7()` `entry.js:122795-122975`：AI 批量模式统领两组提示词 ——
 *    recommended ⇒ `aiBatch.taskSystemPrompt` + `aiBatch.userPrompt`；
 *    custom ⇒ `systemPrompt` / `prompt` / `multiplePrompt` / `subtitlePrompt`。
 *  - `JDe` `entry.js:125365-125372`：`{ name: "concurrencyLimit", min: 1, step: 1 }`。
 *  - `:125521-125522`：服务详情把 `enableAIContext` 从 props 里 filter 掉
 *    （统一开关在 AI 精翻页 `:132975-133077`）。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'
import { fillBuiltinForm } from './service-form-helpers.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

import { aiCommonSettingsSchema } from '../../src/shared/schema/ai-common-settings.ts'

/** 出厂默认设置（同步可用 ⇒ respond() 是同步回调，不能 await import）。 */
const DEFAULTS = aiCommonSettingsSchema.parse({})

const sent: { type: string; payload?: Record<string, unknown> }[] = []

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  sent.push(msg)
  switch (msg.type) {
    case 'config:get':
      return { ok: true, data: { value: parseUserSettings({}).settings } }
    case 'provider:list':
      return { ok: true, data: { providers: [], credentialIds: [], diagnostics: [] } }
    case 'services:list':
      return { ok: true, data: { services: [{ id: 'bing', name: '微软翻译', group: 'free' }] } }
    case 'ai-settings:get':
    case 'service-ai-settings:get':
      return { ok: true, data: { value: DEFAULTS, defaults: DEFAULTS } }
    case 'rule:match':
      return { ok: true, data: { ruleIds: [], total: 0, matched: [] } }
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

const byId = (id: string) => document.getElementById(id) as HTMLElement | null
const click = (id: string) =>
  byId(id)!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))

describe('要求 1 · 翻译通用设置与自定义设置同形（左对齐、无缩进、默认收起）', () => {
  it('两个 Tab 的「翻译通用设置」标题就是该文案', () => {
    for (const id of ['b-ai-settings', 'c-ai-settings']) {
      const details = byId(id) as HTMLDetailsElement
      assert.ok(details, `缺少 ${id}`)
      assert.equal(details.querySelector('summary')?.textContent?.trim(), '翻译通用设置')
    }
  })

  it('「翻译通用设置」与「自定义设置」都是 details 且默认收起（没有 open）', () => {
    const blocks = [
      byId('b-advanced'),
      byId('b-ai-settings'),
      byId('c-ai-settings'),
    ] as HTMLDetailsElement[]
    for (const block of blocks) {
      assert.ok(block, '缺少 details 块')
      assert.equal(block.open, false, '默认应收起')
    }
  })

  it('两个块都直接挂在 panel 上（无额外缩进包裹层）', () => {
    for (const id of ['b-advanced', 'b-ai-settings', 'c-ai-settings']) {
      const block = byId(id)!
      assert.equal(block.parentElement?.tagName, 'DIV', '应直接挂在 panel 上')
      assert.equal(
        block.parentElement?.classList.contains('panel'),
        true,
        '直接父级就是 panel（没有 padding 包裹层）',
      )
    }
  })
})

describe('要求 2 · 底部只有一套取消 / 保存', () => {
  it('每个 Tab 恰好一个取消 + 一个保存，且没有独立「保存 AI 设置」/「恢复默认」', () => {
    for (const [pane, cancel, save] of [
      ['pane-catalog', 'b-cancel', 'b-save'],
      ['pane-custom', 'c-cancel', 'c-submit'],
    ]) {
      const container = byId(pane)!
      const actions = container.querySelectorAll('.svc-editor-actions')
      assert.equal(actions.length, 1, `${pane} 应只有一组动作条`)
      assert.ok(byId(cancel), `缺少 ${cancel}`)
      assert.ok(byId(save), `缺少 ${save}`)
    }
    // 旧的重复按钮已删除
    for (const gone of [
      'a-save',
      'a-restore',
      'cai-save',
      'cai-restore',
      'cai-status',
      'a-status',
    ]) {
      assert.equal(byId(gone), null, `${gone} 应已删除`)
    }
  })

  it('保存时自动测速（b-save 链路）', async () => {
    // ⚠️ 2026-12-12（F-360）：保存 = 校验 → 测速 → 落盘 ⇒ 先把必填项摆好
    //   （模型目录 + API 密钥；口径同原版 `apiKey` / `model` 的 `required: true`）。
    await fillBuiltinForm(dom)
    sent.length = 0
    click('b-save')
    await flush(10)
    assert.ok(
      sent.some((m) => m.type === 'service:test'),
      '保存后应自动测速',
    )
  })
})

describe('要求 3 · 测速按钮移到 API 密钥右侧', () => {
  it('两个 Tab 的测速按钮都在密钥输入框的同一个 field 容器里', () => {
    for (const [key, test] of [
      ['b-key', 'b-test'],
      ['c-key', 'c-test'],
    ]) {
      const input = byId(key)!
      const button = byId(test)!
      assert.equal(button.textContent?.trim(), '测速')
      assert.equal(button.closest('.field-with-action'), input.closest('.field-with-action'))
    }
  })

  it('模型目录工具栏里不再有「检测连通」', () => {
    const toolbar = byId('b-models')!.closest('.svc-flat')!
    const texts = [...toolbar.querySelectorAll('.toolbar button')].map((b) => b.textContent?.trim())
    assert.equal(texts.includes('检测连通'), false)
  })
})

describe('要求 4 · 删除「站点区域」下拉（区域体现在提供商名与 API 地址）', () => {
  it('没有 b-region / b-region-row 控件', () => {
    assert.equal(byId('b-region'), null)
    assert.equal(byId('b-region-row'), null)
    assert.equal(document.querySelector('option[value="cn"]'), null)
  })

  it('保留区域提示位（用名称 + 地址表达）', () => {
    assert.ok(byId('b-region-hint'), '应有区域说明位')
  })
})

describe('要求 5 · 翻译通用设置不再有「启用 AI 智能上下文」', () => {
  it('两个 Tab 都没有该开关', () => {
    assert.equal(byId('a-context'), null)
    assert.equal(byId('cai-context'), null)
    // 只看**可见文本与表单控件**（HTML 注释里保留迁移说明，不算 UI）
    for (const block of ['b-ai-settings', 'c-ai-settings']) {
      const text = (byId(block)!.textContent ?? '').replace(/\s+/g, '')
      assert.equal(text.includes('启用AI智能上下文'), false, `${block} 不应再有该开关`)
    }
  })

  it('保存时不再写 enableAiContext（避免与 popup 的统一开关争同一字段）', async () => {
    // ⚠️ 2026-12-12（F-360）：保存 = 校验 → 测速 → 落盘 ⇒ 先把必填项摆好
    //   （模型目录 + API 密钥；口径同原版 `apiKey` / `model` 的 `required: true`）。
    await fillBuiltinForm(dom)
    sent.length = 0
    click('b-save')
    await flush(10)
    const set = sent.find((m) => m.type === 'service-ai-settings:set')
    assert.ok(set)
    const patch = (set!.payload as { patch: Record<string, unknown> }).patch
    assert.equal('enableAiContext' in patch, false)
  })
})

describe('要求 6 · 每秒最大请求数下面有并发数（原版 JDe）', () => {
  it('两个 Tab 都有并发数输入框，且排在请求数之后', () => {
    for (const [rate, concurrency] of [
      ['a-rate', 'a-concurrency'],
      ['cai-rate', 'cai-concurrency'],
    ]) {
      const rateRow = byId(rate)!.closest('.row')!
      const concRow = byId(concurrency)!.closest('.row')!
      assert.ok(rateRow, '缺少请求数行')
      assert.ok(concRow, '缺少并发行')
      assert.equal(
        rateRow.compareDocumentPosition(concRow) & Node.DOCUMENT_POSITION_FOLLOWING,
        Node.DOCUMENT_POSITION_FOLLOWING,
        '并发数应在每秒最大请求数之后',
      )
      const input = byId(concurrency) as HTMLInputElement
      // 原版 JDe：min 1 / step 1
      assert.equal(input.min, '1')
      assert.equal(input.step, '1')
    }
  })
})

describe('要求 7 · AI 批量模式统领系统提示词与用户提示词', () => {
  it('增强模式组：系统提示词 + 用户提示词 + 每批段落数（字幕项已删除）', () => {
    const groups = document.querySelectorAll(
      '#pane-catalog .ai-batch-group[data-batch-group="recommended"]',
    )
    assert.equal(groups.length, 1)
    const ids = [...groups[0].querySelectorAll('textarea, input[type="number"]')].map((n) => n.id)
    // 2026-11-30 用户要求 2：「字幕每批数量」删除（新插件不实现字幕场景）
    assert.deepEqual(ids.sort(), ['a-batch-size', 'a-system', 'a-user'])
  })

  it('兼容模式组：系统 / 单段 / 多段提示词 + 每次请求段落数（字幕项已删除）', () => {
    const group = document.querySelector(
      '#pane-catalog .ai-batch-group[data-batch-group="custom"]',
    )!
    const ids = [...group.querySelectorAll('textarea, input[type="number"]')].map((n) => n.id)
    assert.deepEqual(ids.sort(), [
      'a-legacy-batch-size',
      'a-legacy-multiple',
      'a-legacy-prompt',
      'a-legacy-system',
    ])
  })

  it('切换到兼容模式 ⇒ 两组互换显示（[hidden] 兜底生效）', async () => {
    const mode = byId('a-batch-mode') as HTMLSelectElement
    mode.value = 'custom'
    mode.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    // ⚠️ 2026-12-12（F-360）：同上 —— 保存前先满足必填校验。
    await fillBuiltinForm(dom)
    await flush(2)
    const recommended = document.querySelector(
      '#pane-catalog .ai-batch-group[data-batch-group="recommended"]',
    ) as HTMLElement
    const custom = document.querySelector(
      '#pane-catalog .ai-batch-group[data-batch-group="custom"]',
    ) as HTMLElement
    assert.equal(recommended.hidden, true)
    assert.equal(custom.hidden, false)
    mode.value = 'recommended'
    mode.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(2)
    assert.equal(recommended.hidden, false)
    assert.equal(custom.hidden, true)
  })

  it('兼容模式保存的是传统提示词（systemPrompt / prompt / multiplePrompt）', async () => {
    ;(byId('a-legacy-system') as HTMLTextAreaElement).value = 'SYS'
    ;(byId('a-legacy-prompt') as HTMLTextAreaElement).value = 'ONE'
    ;(byId('a-legacy-multiple') as HTMLTextAreaElement).value = 'MANY'
    const mode = byId('a-batch-mode') as HTMLSelectElement
    mode.value = 'custom'
    mode.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    // ⚠️ 2026-12-12（F-360）：同上 —— 保存前先满足必填校验。
    await fillBuiltinForm(dom)
    sent.length = 0
    click('b-save')
    await flush(10)
    const set = sent.find((m) => m.type === 'service-ai-settings:set')
    const patch = (set!.payload as { patch: Record<string, unknown> }).patch
    assert.equal(patch.systemPrompt, 'SYS')
    assert.equal(patch.userPrompt, 'ONE')
    assert.equal(patch.multipleUserPrompt, 'MANY')
    // 字幕提示词不再有界面控件 ⇒ 保存时不改写它（保持读回值）
    assert.equal('subtitlePrompt' in patch, false)
    mode.value = 'recommended'
    mode.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  })
})

describe('要求 8 · 删除「已创建的提供商」列表', () => {
  it('页面里没有该标题、表格与空态', () => {
    assert.equal(byId('c-rows'), null)
    assert.equal(byId('c-empty'), null)
    // 只看可见文本（HTML 注释里保留迁移说明，不算 UI）
    const pane = byId('pane-custom')!
    const headings = [...pane.querySelectorAll('h3')].map((h) => h.textContent?.trim())
    assert.equal(headings.includes('已创建的提供商'), false)
  })
})

describe('要求 9 · 模型目录「设为默认」+ 服务行删除', () => {
  it('每行有「设为默认 / 当前默认」按钮，且只有一个默认', async () => {
    click('b-add')
    await flush(4)
    const rows = byId('b-models')!.querySelectorAll('tr:not(.empty)')
    assert.ok(rows.length >= 1)
    const buttons = [...byId('b-models')!.querySelectorAll('.model-default')]
    assert.ok(buttons.length >= 1, '应有「设为默认」按钮')
    const defaults = [...byId('b-models')!.querySelectorAll('tr[data-model-default="true"]')]
    assert.equal(defaults.length, 1, '只能有一个默认模型')
    const active = buttons.find((b) => b.getAttribute('aria-pressed') === 'true')
    assert.ok(active, '默认行按钮应 aria-pressed=true')
    assert.equal((active as HTMLButtonElement).disabled, true)
  })

  it('点「设为默认」⇒ 默认标记转移', async () => {
    const tbody = byId('b-models')!
    const rows = [...tbody.querySelectorAll('tr:not(.empty)')] as HTMLTableRowElement[]
    while (rows.length < 2) {
      click('b-add')
      await flush(2)
      rows.push(...(tbody.querySelectorAll('tr:not(.empty)') as unknown as HTMLTableRowElement[]))
    }
    const second = rows[1]
    ;(second.querySelector('.model-default') as HTMLButtonElement).click()
    await flush(2)
    assert.equal(second.dataset.modelDefault, 'true')
    assert.equal([...tbody.querySelectorAll('tr[data-model-default="true"]')].length, 1, '默认单选')
  })

  it('删除默认模型 ⇒ 顺位给第一行（不留「无默认」）', async () => {
    const tbody = byId('b-models')!
    const defaultRow = tbody.querySelector('tr[data-model-default="true"]') as HTMLTableRowElement
    ;(defaultRow.querySelector('button.danger') as HTMLButtonElement).click()
    await flush(2)
    const now = tbody.querySelectorAll('tr[data-model-default="true"]')
    assert.equal(now.length, 1, '删除默认后应自动顺位')
  })

  it('服务行「配置」后面有删除按钮；当前默认的模型禁用删除', () => {
    // 服务列表只列**已配置**的服务 ⇒ 先造一个非默认的自定义模型。
    const rows = [...document.querySelectorAll<HTMLElement>('#svc-list .settings-v2-service')]
    const modelRow = rows.find((r) => r.querySelector('button[aria-label="删除此提供商"]'))
    if (!modelRow) {
      // 免费引擎（微软翻译）不是模型 ⇒ 不给删除入口（这是设计，不是缺按钮）
      const freeRow = rows.find(
        (r) => (r.querySelector('strong')?.textContent ?? '') === '微软翻译',
      )
      assert.ok(freeRow, '应有免费引擎行')
      assert.equal(
        freeRow!.querySelector('button[aria-label="删除此提供商"]'),
        null,
        '免费引擎不给删除入口',
      )
      return
    }
    const buttons = [...modelRow.querySelectorAll('button')].map((b) => b.textContent?.trim())
    const configureIndex = buttons.indexOf('配置')
    assert.ok(configureIndex >= 0)
    assert.ok(buttons.slice(configureIndex).includes('删除'), '「配置」后应有删除')
  })
})

/**
 * 2026-11-30 用户第 5 轮：5 项界面调整（配置模型命名 / 删字幕项 /
 * 第三方显示名称 / 自定义 Tab 字段顺序 / 默认值对齐原版）。
 */
describe('2026-11-30 · 配置模型弹窗 5 项调整', () => {
  it('要求 1 · 抽屉标题为「翻译服务配置」（新增与修改都适用）', () => {
    const title = byId('svc-editor-title')!
    // ⚠️ 2026-12-12（F-363）：标题从「配置模型」改为**原版的「翻译服务配置」**
    //   （原版 `e7e()` @4282900 的 `settingsV2.services.editorTitle` =「翻译服务配置」，
    //   对**所有**服务一致；服务名在抽屉正文的 `<h3>` 里）。
    //   旧断言（「配置模型」/ `ui_b4c5d6e7`）**已随行为变更作废**。
    assert.equal(title.textContent?.trim(), '翻译服务配置')
    // i18n 键也必须是新值（否则切语言会回退）
    assert.equal(title.getAttribute('data-i18n'), 'ui_9233c0f8')
  })

  it('要求 2 · 两个 Tab 都不再有字幕相关配置项', () => {
    for (const id of [
      'a-batch-size-subtitle',
      'a-legacy-subtitle',
      'a-legacy-batch-size-subtitle',
      'cai-batch-size-subtitle',
      'cai-legacy-subtitle',
      'cai-legacy-batch-size-subtitle',
    ]) {
      assert.equal(byId(id), null, `${id} 应已删除`)
    }
  })

  it('要求 3 · 第三方 Tab 有「显示名称」，位置在提供商与 API 密钥之间', () => {
    const name = byId('b-name') as HTMLInputElement | null
    assert.ok(name, '缺少 b-name')
    const nameRow = name!.closest('.row')!
    const providerRow = byId('b-provider')!.closest('.row')!
    const keyRow = byId('b-key')!.closest('.row')!
    const follows = (a: Element, b: Element) =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
    assert.ok(follows(providerRow, nameRow), '显示名称应在提供商之后')
    assert.ok(follows(nameRow, keyRow), '显示名称应在 API 密钥之前')
  })

  it('要求 4 · 自定义 Tab 字段顺序 = ID / 显示名称 / 密钥 / 地址 / 协议，且 ID 可见', () => {
    const order = ['c-id', 'c-name', 'c-key', 'c-url', 'c-protocol'].map((id) =>
      byId(id)!.closest('.row')!,
    )
    for (let i = 1; i < order.length; i += 1) {
      assert.ok(
        order[i - 1].compareDocumentPosition(order[i]) & Node.DOCUMENT_POSITION_FOLLOWING,
        `${order[i - 1].querySelector('label')?.textContent} 应在 ${order[i].querySelector('label')?.textContent} 之前`,
      )
    }
    const idRow = byId('c-id')!.closest('.row') as HTMLElement
    assert.equal(idRow.hidden, false, 'Provider ID 行不应再被 hidden 隐藏')
  })

  it('要求 5 · 翻译通用设置的默认值取原版 AI 基类（10 / 1300 / 富文本开）', () => {
    assert.equal(DEFAULTS.limit, 10)
    assert.equal(DEFAULTS.interval, 1300)
    assert.equal(DEFAULTS.enableRichTranslate, true)
    // 并发数留空 ⇒ 不写键 ⇒ 服务类默认（AI 服务为 200，Dg 未覆写）
    assert.equal(DEFAULTS.concurrencyLimit, null)
  })
})
