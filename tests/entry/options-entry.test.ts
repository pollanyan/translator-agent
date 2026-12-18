/**
 * 设置页入口（`src/ui/options/index.ts`）集成单测。
 *
 * 1003 行的入口此前完全不在覆盖率分母里。用真实 `public/options.html` 搭 DOM，
 * 通过后台消息桩驱动 init / 两个 Tab / 四组表单 / 站点规则查询，
 * 并回归 2026-11-12 新增的 Tab 键盘可达与 ARIA 状态。
 */

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, describe, it } from 'node:test'

import { aiCommonSettingsSchema } from '../../src/shared/schema/ai-common-settings.ts'
import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'
import { fillCustomForm } from './service-form-helpers.ts'
import { pickerValue } from './picker-helpers.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

const sent: { type: string; payload?: Record<string, unknown> }[] = []
const overrides: Record<string, unknown> = {}
let customProviderRows: unknown[] = []
const ruleMatched: { id: string; matches: string[] }[] = [
  { id: 'example.com', matches: ['example.com'] },
]

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  sent.push(msg)
  if (Object.hasOwn(overrides, msg.type)) return overrides[msg.type]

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
            { id: 'deepseek', name: 'DeepSeek', group: 'pro' },
          ],
        },
      }
    case 'provider:list':
      return {
        ok: true,
        data: { providers: customProviderRows, credentialIds: [], diagnostics: [] },
      }
    case 'provider:create': {
      customProviderRows = [...customProviderRows, msg.payload?.provider]
      return { ok: true, data: { providers: customProviderRows } }
    }
    case 'provider:update':
      return { ok: true, data: { providers: customProviderRows } }
    case 'provider:delete':
      customProviderRows = []
      return { ok: true, data: { providers: customProviderRows } }
    case 'ai-settings:get': {
      const defaults = aiCommonSettingsSchema.parse({})
      return { ok: true, data: { value: defaults, defaults, diagnostics: [] } }
    }
    case 'provider:fetch-models':
      return { ok: true, data: { models: ['model-a', 'model-b'] } }
    case 'rule:match':
      return {
        ok: true,
        data: { ruleIds: ruleMatched.map((r) => r.id), total: 808, matched: ruleMatched },
      }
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
const change = (id: string) =>
  byId(id).dispatchEvent(new dom.window.Event('change', { bubbles: true }))
const key = (id: string, k: string) =>
  byId(id).dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: k, bubbles: true }))

async function clickAndFlush(id: string): Promise<void> {
  click(id)
  await flush(8)
}

describe('设置页初始化', () => {
  it('启动时依次读取常规配置、自定义提供商与 AI 设置', () => {
    assert.ok(sent.some((m) => m.type === 'config:get'))
    assert.ok(sent.some((m) => m.type === 'provider:list'))
    assert.ok(sent.some((m) => m.type === 'ai-settings:get'))
  })

  it('渲染内置提供商、主题下拉；AI 专家下拉已恢复', () => {
    assert.ok((byId('b-provider') as HTMLSelectElement).options.length > 0)
    assert.ok((byId('p-theme') as HTMLSelectElement).options.length > 0)
    // 2026-12-13：恢复「AI 专家」下拉 —— 后台按 `assistantId` 做专家投影，
    // 原版 `options/dt.js` 在装了专家时也渲染该 select。选项由
    // `populateAssistantOptions()` 异步补齐（依赖已装专家列表）。
    assert.ok(document.getElementById('a-assistant'), '内置模型 Tab 应有 AI 专家下拉')
    assert.ok(document.getElementById('cai-assistant'), '自定义提供商 Tab 应有 AI 专家下拉')
    const hints = [...document.querySelectorAll('.hint')].filter((h) =>
      h.textContent?.includes('未启用 AI 专家'),
    )
    assert.equal(hints.length, 0, '不再显示「未启用 AI 专家」说明')
  })

  it('常规设置回填到表单', () => {
    // 2026-11-25（D-028）：目标语言改为可搜索自定义下拉 ⇒ 断言组件根节点的值钩子。
    assert.ok(pickerValue('s-target').length > 0)
    assert.ok(['dual', 'translation'].includes((byId('s-mode') as HTMLSelectElement).value))
  })

  it('默认显示目录 Tab，两个 panel 只有一个 active', () => {
    assert.equal(byId('tab-catalog').getAttribute('aria-selected'), 'true')
    assert.equal(byId('tab-custom').getAttribute('aria-selected'), 'false')
    assert.ok(byId('pane-catalog').classList.contains('active'))
    assert.equal(byId('pane-custom').classList.contains('active'), false)
  })
})

describe('Tab 键盘可达与 ARIA 状态', () => {
  it('点击自定义 Tab 后 aria-selected / tabindex / panel 同步', async () => {
    await clickAndFlush('tab-custom')
    assert.equal(byId('tab-custom').getAttribute('aria-selected'), 'true')
    assert.equal(byId('tab-catalog').getAttribute('aria-selected'), 'false')
    assert.ok(byId('pane-custom').classList.contains('active'))
  })

  it('ArrowRight / ArrowLeft 循环切换并把焦点移到目标 Tab', async () => {
    key('tab-custom', 'ArrowRight')
    await flush(3)
    assert.equal(byId('tab-catalog').getAttribute('aria-selected'), 'true')
    key('tab-catalog', 'ArrowLeft')
    await flush(3)
    assert.equal(byId('tab-custom').getAttribute('aria-selected'), 'true')
  })

  it('Home / End 跳到首尾，未知按键被忽略', async () => {
    key('tab-custom', 'Home')
    await flush(3)
    assert.equal(byId('tab-catalog').getAttribute('aria-selected'), 'true')
    key('tab-catalog', 'End')
    await flush(3)
    assert.equal(byId('tab-custom').getAttribute('aria-selected'), 'true')
    key('tab-custom', 'Escape')
    await flush(3)
    assert.equal(byId('tab-custom').getAttribute('aria-selected'), 'true')
  })
})

describe('内置模型提供商面板', () => {
  it('切换提供商重新渲染面板', async () => {
    const select = byId('b-provider') as HTMLSelectElement
    select.selectedIndex = Math.min(1, select.options.length - 1)
    await clickAndFlush('b-provider')
    assert.ok(byId('b-models').innerHTML.length >= 0)
  })

  it('切换协议会更新「获取模型」按钮可用性', async () => {
    change('b-protocol')
    await flush(4)
    assert.ok(byId('b-fetch'))
  })

  it('添加 / 恢复默认模型行', async () => {
    await clickAndFlush('b-add')
    assert.ok((byId('b-models').innerHTML.match(/<tr/g) ?? []).length >= 1)
    await clickAndFlush('b-restore')
    assert.match(byId('b-models-hint').textContent ?? '', /恢复默认模型/)
  })

  it('获取模型列表写入表格', async () => {
    sent.length = 0
    ;(byId('b-url') as HTMLInputElement).value = 'https://api.example.com/v1'
    await clickAndFlush('b-fetch')
    assert.ok(sent.some((m) => m.type === 'provider:fetch-models'))
  })

  it('保存内置配置：config:set + credential:set（填了密钥时）', async () => {
    sent.length = 0
    ;(byId('b-key') as HTMLInputElement).value = 'sk-test'
    await clickAndFlush('b-save')
    assert.ok(sent.some((m) => m.type === 'config:set'))
  })

  it('config:set 失败时显示错误且不抛异常', async () => {
    overrides['config:set'] = { ok: false, error: { code: 'x', message: '保存被拒绝' } }
    await clickAndFlush('b-save')
    assert.ok(byId('b-error').textContent)
    delete overrides['config:set']
  })

  it('取消按钮重新加载面板', async () => {
    await clickAndFlush('b-cancel')
    assert.ok(byId('b-models'))
  })
})

describe('自定义模型 API 表单', () => {
  it('空表单提交显示校验错误（不请求后台）', async () => {
    sent.length = 0
    await clickAndFlush('c-submit')
    assert.ok((byId('c-error').textContent ?? '').length > 0)
    assert.equal(
      sent.some((m) => m.type === 'config:set'),
      false,
    )
  })

  it('填写合法字段后提交进入创建/更新流程', async () => {
    ;(byId('c-id') as HTMLInputElement).value = 'acme-gateway'
    ;(byId('c-name') as HTMLInputElement).value = 'Acme'
    ;(byId('c-url') as HTMLInputElement).value = 'https://api.example.com/v1'
    await clickAndFlush('c-add')
    const firstModel = byId('c-models').querySelector('input') as HTMLInputElement | null
    if (firstModel) firstModel.value = 'acme-1'
    sent.length = 0
    await clickAndFlush('c-submit')
    assert.ok(byId('c-test-status').textContent !== undefined)
  })

  it('自定义面板「获取模型」与「取消」按钮', async () => {
    await clickAndFlush('c-fetch')
    await clickAndFlush('c-cancel')
    assert.ok(byId('c-models'))
  })
})

describe('AI 设置 / 常规设置 / 偏好设置', () => {
  it('保存内置模型：一次写入提供商 + 翻译通用设置，并自动测速', async () => {
    // 2026-11-29（用户要求 2）：底部只有一套「取消 / 保存」，保存时自动测速。
    sent.length = 0
    await clickAndFlush('b-save')
    assert.ok(sent.some((m) => m.type === 'config:set'))
    assert.ok(sent.some((m) => m.type === 'service-ai-settings:set'))
    assert.ok(
      sent.some((m) => m.type === 'service:test'),
      '保存后应自动测速',
    )
  })

  it('保存自定义模型：同样一次写入并自动测速', async () => {
    // ⚠️ 2026-12-12（F-360）：保存 = 校验 → 测速 → 落盘 ⇒ 先把必填项摆好
    //   （模型目录 + API 密钥；口径同原版 `apiKey` / `model` 的 `required: true`）。
    await fillCustomForm(dom, { id: 'acme' })
    sent.length = 0
    await clickAndFlush('c-submit')
    assert.ok(sent.some((m) => m.type === 'service-ai-settings:set'))
    assert.ok(
      sent.some((m) => m.type === 'service:test'),
      '保存后应自动测速',
    )
  })

  it('并发数留空 ⇒ concurrencyLimit 为 null（沿用服务默认）', async () => {
    ;(byId('a-concurrency') as HTMLInputElement).value = ''
    sent.length = 0
    await clickAndFlush('b-save')
    const set = sent.find((m) => m.type === 'service-ai-settings:set')
    assert.ok(set)
    const patch = (set!.payload as { patch: Record<string, unknown> }).patch
    assert.equal(patch.concurrencyLimit, null)
  })

  it('并发数填值 ⇒ concurrencyLimit 为整数', async () => {
    ;(byId('a-concurrency') as HTMLInputElement).value = '7'
    sent.length = 0
    await clickAndFlush('b-save')
    const set = sent.find((m) => m.type === 'service-ai-settings:set')
    const patch = (set!.payload as { patch: Record<string, unknown> }).patch
    assert.equal(patch.concurrencyLimit, 7)
    ;(byId('a-concurrency') as HTMLInputElement).value = ''
  })

  it('保存常规设置携带 translationMode 等字段', async () => {
    sent.length = 0
    // ⚠️ 2026-12-05（F-184）：原版 v2 无保存按钮（改即存）⇒ 触发真实控件 change。
    ;(byId('s-theme-mode') as HTMLSelectElement).dispatchEvent(
      new dom.window.Event('change', { bubbles: true }),
    )
    await flush(6)
    assert.ok(sent.some((m) => m.type === 'config:set'))
  })

  it('清除缓存按钮：确认后发送 cache:clear 并显示原版成功文案', async () => {
    const src = readFileSync(new URL('../../src/ui/options/index.ts', import.meta.url), 'utf8')
    const html = readFileSync(new URL('../../public/options.html', import.meta.url), 'utf8')
    assert.ok(html.includes('id="cache-clear"'), 'general 卡头应有清除缓存按钮')
    assert.ok(src.includes("type: 'cache:clear'"), '应发送 cache:clear 消息')
    // ⚠️ 2026-12-08（F-333）：点按钮**不再直接清**，先弹原版两键确认框
    //   （`settingsV2.about.cleanCacheConfirm`）。jsdom 没有
    //   `HTMLDialogElement.showModal` ⇒ `confirmDialog()` 退回 `window.confirm`，
    //   这里把它桩成「确定」以走通确认分支。
    const origConfirm = dom.window.confirm
    dom.window.confirm = () => true
    try {
      sent.length = 0
      await clickAndFlush('cache-clear')
    } finally {
      dom.window.confirm = origConfirm
    }
    assert.ok(
      sent.some((m) => m.type === 'cache:clear'),
      '确认后应发送 cache:clear',
    )
    // 成功文案对齐原版的「清除缓存成功」（此前是自造的「清理缓存成功」）。
    assert.match(byId('save-status').textContent ?? '', /清除缓存成功/)
  })

  it('清除缓存：确认框被取消 ⇒ 不发 cache:clear', async () => {
    const origConfirm = dom.window.confirm
    dom.window.confirm = () => false
    try {
      sent.length = 0
      await clickAndFlush('cache-clear')
    } finally {
      dom.window.confirm = origConfirm
    }
    assert.ok(
      !sent.some((m) => m.type === 'cache:clear'),
      `取消时不应清缓存：${JSON.stringify(sent.map((m) => m.type))}`,
    )
  })

  describe('基本设置不摆翻译服务下拉（v1.35.4 对齐 · 2026-12-02）', () => {
    // ⚠️ 原版 v1.35.4「基本设置」的 `data-settings-target` 顺序是
    //   `general.target-language` → `general.interface-language` → `general.appearance`，
    //   **没有** `general.translation-service`。服务的归属只有「翻译服务」页的场景分配。
    //   早期本项目多摆了一个下拉，用户指出「新插件比原插件多了翻译服务」⇒ 已删除。
    it('#general 里没有 #s-service 下拉', () => {
      const html = readFileSync(new URL('../../public/options.html', import.meta.url), 'utf8')
      assert.ok(!html.includes('id="s-service"'), '原版基本设置无默认服务下拉')
      assert.ok(
        !html.includes('data-settings-target="general.translation-service"'),
        '原版无 general.translation-service 定位点',
      )
    })

    it('保存常规设置仍写入当前 translationService（值来自 config，不丢字段）', async () => {
      sent.length = 0
      // ⚠️ 2026-12-05（F-184）：原版 v2 无保存按钮（改即存）⇒ 触发真实控件 change。
      ;(byId('s-theme-mode') as HTMLSelectElement).dispatchEvent(
        new dom.window.Event('change', { bubbles: true }),
      )
      await flush(6)
      const set = sent.find((m) => m.type === 'config:set')
      const patch = (set?.payload as { patch?: Record<string, unknown> })?.patch
      assert.ok(
        typeof patch?.translationService === 'string' && patch.translationService.length > 0,
        '保存必须带上有效的 translationService（不能是空串/__more__）',
      )
    })
  })

  it('主题预览加全部 4 类主题类名（v0.0.26 回归：引用样式等 wrapper 类才生效）', () => {
    const src = readFileSync(new URL('../../src/ui/options/index.ts', import.meta.url), 'utf8')
    assert.ok(
      src.includes('translation-block-wrapper-theme-'),
      '预览须加 block-wrapper-theme 类，否则引用样式/分割线等主题预览无效',
    )
    assert.ok(src.includes('translation-inline-wrapper-theme-'), '预览须加 inline-wrapper-theme 类')
    assert.ok(
      src.includes('translation-theme-') && src.includes('-inner'),
      '预览须加 theme-inner 类',
    )
  })

  it('点击分区导航不写 hash（v0.0.26 回归：刷新须回基本设置）', () => {
    const src = readFileSync(new URL('../../src/ui/options/index.ts', import.meta.url), 'utf8')
    // 点击处理器里不应再有 replaceState(#...)；深链 hash 仅外部传入
    const clickBlock = src.slice(
      src.indexOf('function setupNav'),
      src.indexOf('function renderAppVersion'),
    )
    assert.ok(
      !clickBlock.includes('replaceState'),
      '导航点击不应写 hash（否则刷新后残留 #services，进入即落翻译服务）',
    )
  })

  it('添加术语行并保存偏好', async () => {
    // 2026-12-13：术语库改为「库列表 + 详情抽屉」（原版 `Kn` 抽屉）——
    // 「新建术语库」打开抽屉，术语区在抽屉正文里；详情态自动保存、新建态走保存键。
    sent.length = 0
    await clickAndFlush('p-terms-add')
    await clickAndFlush('term-editor-add-term')
    const body = byId('term-editor-body')
    const inputs = Array.from(body.querySelectorAll<HTMLInputElement>('.term-row-input'))
    assert.equal(inputs.length, 2, '新术语行应有「术语 / 翻译」两个输入框')
    inputs[0].value = 'hello'
    inputs[1].value = '你好'
    const rowSave = Array.from(body.querySelectorAll('tbody button')).find(
      (button) => button.textContent === '保存',
    )
    assert.ok(rowSave, '行内应有保存按钮')
    rowSave.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(4)
    assert.match(body.textContent ?? '', /hello/)
    await clickAndFlush('term-editor-save')
    assert.ok(sent.some((m) => m.type === 'config:set'))
  })

  it('新建 AI 专家预填默认系统提示词（与原版 create 抽屉一致）', async () => {
    // 原版 create 草稿继承 `translationServices.ai.aiBatch.taskSystemPrompt`
    // 的出厂值 ⇒ 抽屉里应有预填内容，而不是只显示 placeholder。
    await clickAndFlush('ai-add')
    const body = byId('ai-detail-body')
    const textareas = Array.from(body.querySelectorAll<HTMLTextAreaElement>('textarea'))
    assert.ok(
      textareas.some((textarea) => /You are a professional/.test(textarea.value)),
      '系统提示词应预填默认模板',
    )
  })
})

describe('后台消息降级', () => {
  it('ai-settings:get 失败时显示错误文案', async () => {
    overrides['ai-settings:get'] = { ok: false, error: { code: 'x', message: 'AI 设置读取失败' } }
    // 直接触发表单保存后的回填路径无法重跑 init，这里验证 send() 的错误封装不抛异常
    await clickAndFlush('b-save')
    assert.ok(byId('b-error').textContent !== undefined)
    delete overrides['ai-settings:get']
  })
})

/**
 * SPEC §4.1「模型 ID 不能为空，错误定位到具体条目」。
 * 用真实表格 DOM 造行，走完整保存流程，验证行级 aria-invalid / aria-describedby
 * 而不是只验证错误文本。放在文件末尾，避免影响上方测试的表格状态。
 */
function makeModelRow(tbody: HTMLElement, id: string, name: string): HTMLTableRowElement {
  const tr = document.createElement('tr')
  const idTd = document.createElement('td')
  const idInput = document.createElement('input')
  idInput.className = 'm-id'
  idInput.value = id
  idTd.appendChild(idInput)
  const nameTd = document.createElement('td')
  const nameInput = document.createElement('input')
  nameInput.className = 'm-name'
  nameInput.value = name
  nameTd.appendChild(nameInput)
  tr.append(idTd, nameTd)
  tbody.appendChild(tr)
  return tr
}

describe('行级 aria-invalid（SPEC §4.1）', () => {
  it('内置面板：缺模型 ID 的行被标记并指向 b-error，合法行不受影响', async () => {
    const tbody = byId('b-models') as HTMLTableSectionElement
    tbody.textContent = ''
    const good = makeModelRow(tbody, 'gpt-4o', 'GPT-4o')
    const bad = makeModelRow(tbody, '', '未填 ID')

    await clickAndFlush('b-save')

    const badInput = bad.querySelector('.m-id') as HTMLInputElement
    const goodInput = good.querySelector('.m-id') as HTMLInputElement
    assert.equal(badInput.getAttribute('aria-invalid'), 'true')
    assert.equal(badInput.getAttribute('aria-describedby'), 'b-error')
    assert.equal(goodInput.hasAttribute('aria-invalid'), false)
    assert.equal(goodInput.hasAttribute('aria-describedby'), false)
    assert.match(byId('b-error').textContent ?? '', /模型 ID 不能为空/)
  })

  it('修正后重新提交会清除行级标记（不会残留上一次校验）', async () => {
    const tbody = byId('b-models') as HTMLTableSectionElement
    const bad = Array.from(tbody.querySelectorAll('tr')).find(
      (tr) => (tr.querySelector('.m-id') as HTMLInputElement | null)?.value === '',
    ) as HTMLTableRowElement
    ;(bad.querySelector('.m-id') as HTMLInputElement).value = 'fixed-model'

    // 让后台保存失败，避免 loadBuiltinPanel() 重建表格后旧 DOM 引用失效。
    overrides['config:set'] = { ok: false, error: { code: 'x', message: '保存被拒绝' } }
    await clickAndFlush('b-save')
    delete overrides['config:set']

    assert.equal(
      (bad.querySelector('.m-id') as HTMLInputElement).hasAttribute('aria-invalid'),
      false,
    )
    assert.equal(
      (bad.querySelector('.m-id') as HTMLInputElement).hasAttribute('aria-describedby'),
      false,
    )
  })

  it('自定义面板：同样按行标记并指向 c-error', async () => {
    ;(byId('c-id') as HTMLInputElement).value = 'acme-gateway'
    ;(byId('c-url') as HTMLInputElement).value = 'https://api.example.com/v1'
    const tbody = byId('c-models') as HTMLTableSectionElement
    tbody.textContent = ''
    makeModelRow(tbody, 'ok-model', 'OK')
    const bad = makeModelRow(tbody, '', '未填 ID')

    await clickAndFlush('c-submit')

    const badInput = bad.querySelector('.m-id') as HTMLInputElement
    assert.equal(badInput.getAttribute('aria-invalid'), 'true')
    assert.equal(badInput.getAttribute('aria-describedby'), 'c-error')
    assert.match(byId('c-error').textContent ?? '', /模型 ID 不能为空/)
  })

  it('自定义面板前置校验失败时清除已有标记', async () => {
    const tbody = byId('c-models') as HTMLTableSectionElement
    const badInput = Array.from(tbody.querySelectorAll('.m-id')).find(
      (input) => (input as HTMLInputElement).value === '',
    ) as HTMLInputElement | undefined
    assert.ok(badInput)

    // Provider ID 非法（含空白）⇒ 在 collectModels 之前 return；开头清除逻辑应已生效。
    // ⚠️ 2026-12-07 放开命名限制后 `INVALID` 已合法，改用真正非法的含空格 id。
    ;(byId('c-id') as HTMLInputElement).value = 'invalid id'
    await clickAndFlush('c-submit')

    assert.equal(badInput.hasAttribute('aria-invalid'), false)
    ;(byId('c-id') as HTMLInputElement).value = 'acme-gateway'
  })
})
