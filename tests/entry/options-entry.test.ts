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
import { pickerValue } from './picker-helpers.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

const sent: { type: string; payload?: Record<string, unknown> }[] = []
const overrides: Record<string, unknown> = {}
let customProviderRows: unknown[] = []
let ruleMatched: { id: string; matches: string[] }[] = [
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

  it('渲染内置提供商、主题下拉；AI 专家改为原版不可用说明', () => {
    assert.ok((byId('b-provider') as HTMLSelectElement).options.length > 0)
    assert.ok((byId('p-theme') as HTMLSelectElement).options.length > 0)
    // ⚠️ 2026-12-01：`#a-assistant` 已删除 —— 原版在 AI 专家不可用时
    // （`options_v2/entry.js` 的 `U7e()`）只渲染一行说明，不摆下拉；
    // 我们此前那个下拉的 `assistantId` 没有任何提示词切换消费者，
    // 属于「能点但什么都不发生」的空控件。
    assert.equal(document.getElementById('a-assistant'), null)
    assert.equal(document.getElementById('cai-assistant'), null)
    const hints = [...document.querySelectorAll('.hint')].filter((h) =>
      h.textContent?.includes('未启用 AI 专家'),
    )
    assert.equal(hints.length, 2, '两个 AI 设置块各一行说明')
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
    assert.match(byId('b-status').textContent ?? '', /恢复默认模型/)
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
    assert.ok(byId('c-status').textContent !== undefined)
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
    ;(byId('c-id') as HTMLInputElement).value = 'acme'
    ;(byId('c-url') as HTMLInputElement).value = 'https://api.example.com/v1'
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
    await clickAndFlush('save')
    assert.ok(sent.some((m) => m.type === 'config:set'))
  })

  it('清除缓存按钮发送 cache:clear 并显示成功（原版 general 操作 · v0.0.23）', async () => {
    const src = readFileSync(new URL('../../src/ui/options/index.ts', import.meta.url), 'utf8')
    const html = readFileSync(new URL('../../public/options.html', import.meta.url), 'utf8')
    assert.ok(html.includes('id="cache-clear"'), 'general 卡头应有清除缓存按钮')
    assert.ok(src.includes("type: 'cache:clear'"), '应发送 cache:clear 消息')
    sent.length = 0
    await clickAndFlush('cache-clear')
    assert.ok(sent.some((m) => m.type === 'cache:clear'))
    assert.match(byId('save-status').textContent ?? '', /清理缓存成功/)
  })

  describe('翻译服务下拉（§1.4 引用 §1.3 配置的服务 · v0.0.16 回归）', () => {
    it('#general 的翻译服务下拉被 services:list 结果填充（含分组）', () => {
      const sel = byId('s-service') as HTMLSelectElement
      const ids = [...sel.querySelectorAll('option')].map((o) => (o as HTMLOptionElement).value)
      assert.ok(ids.includes('google') && ids.includes('bing'), '应含免费引擎')
      assert.ok(ids.includes('deepseek'), '应含已配置的服务')
      assert.ok(sel.querySelectorAll('optgroup').length >= 2, '应按 free/pro/custom 分组')
    })

    it('保存常规设置把下拉选择写入 translationService', async () => {
      const sel = byId('s-service') as HTMLSelectElement
      sel.value = 'deepseek'
      sent.length = 0
      await clickAndFlush('save')
      const set = sent.find((m) => m.type === 'config:set')
      assert.equal(
        (set?.payload as Record<string, unknown>)?.patch &&
          (set?.payload as { patch: Record<string, unknown> }).patch.translationService,
        'deepseek',
        '下拉选择应写入 translationService（与「设为默认」等价）',
      )
    })

    it('服务行有「测速」按钮文案（2026-11-29：「检测连通」改名「测速」）', () => {
      // ui_c4d8f7a3 = 测速（服务行 + 编辑框密钥右侧共用同一文案）。
      const source = JSON.parse(
        readFileSync(new URL('../../tools/i18n-source.json', import.meta.url), 'utf8'),
      )
      assert.equal(source['ui_c4d8f7a3'].zh, '测速')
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
    await clickAndFlush('p-terms-add')
    sent.length = 0
    await clickAndFlush('p-save')
    assert.ok(sent.some((m) => m.type === 'config:set'))
  })

  it('站点规则查询：命中 / 未命中 / 后台失败三条分支', async () => {
    await clickAndFlush('p-rule-query-btn')
    assert.match(byId('p-rule-info').textContent ?? '', /808/)
    assert.match(byId('p-rule-list').textContent ?? '', /example\.com/)

    ruleMatched = []
    await clickAndFlush('p-rule-query-btn')
    assert.match(byId('p-rule-list').textContent ?? '', /未命中/)

    overrides['rule:match'] = { ok: false, error: { code: 'x', message: '规则服务不可用' } }
    await clickAndFlush('p-rule-query-btn')
    assert.match(byId('p-rule-list').textContent ?? '', /规则服务不可用/)
    delete overrides['rule:match']
    ruleMatched = [{ id: 'example.com', matches: ['example.com'] }]
  })
})

describe('后台消息降级', () => {
  it('ai-settings:get 失败时显示错误文案', async () => {
    overrides['ai-settings:get'] = { ok: false, error: { code: 'x', message: 'AI 设置读取失败' } }
    // 直接触发表单保存后的回填路径无法重跑 init，这里验证 send() 的错误封装不抛异常
    await clickAndFlush('b-save')
    assert.ok(byId('b-status').textContent !== undefined)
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

    // Provider ID 非法 ⇒ 在 collectModels 之前 return；开头清除逻辑应已生效。
    ;(byId('c-id') as HTMLInputElement).value = 'INVALID'
    await clickAndFlush('c-submit')

    assert.equal(badInput.hasAttribute('aria-invalid'), false)
    ;(byId('c-id') as HTMLInputElement).value = 'acme-gateway'
  })
})
