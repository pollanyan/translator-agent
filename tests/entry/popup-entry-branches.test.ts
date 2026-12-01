/**
 * popup 入口（`src/ui/popup/index.ts`）**分支覆盖**补测。
 *
 * 与 `popup-entry.test.ts`（主链路）/ `popup-entry-failures.test.ts`（降级）
 * 分开成独立进程，用**不同的后台返回条件**加载同一份入口，命中其余分支：
 * 服务列表为空 / 当前值不在新列表 / 配置字段缺失 / 状态各形态 / 无响应。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'
import { pickLanguage, pickerValue } from './picker-helpers.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

/** 后台响应表：按消息类型覆盖。 */
const responses: Record<string, unknown> = {}
const sentTypes: string[] = []

function respond(message: unknown): unknown {
  const msg = message as { type: string }
  sentTypes.push(msg.type)
  if (Object.hasOwn(responses, msg.type)) return responses[msg.type]
  switch (msg.type) {
    case 'services:list':
      return { ok: true, data: { services: [{ id: 'bing' }, { id: 'google' }] } }
    case 'config:get':
      return { ok: true, data: { value: {} } }
    case 'status:query':
      return {
        ok: true,
        data: { translated: false, mode: 'dual', translatedCount: 0, running: false },
      }
    default:
      return { ok: true, data: {} }
  }
}

before(async () => {
  installed = installChromeMock({ sendMessage: respond })
  dom = installDom('popup.html')
  await import('../../src/ui/popup/index.ts')
  await flush(10)
})

after(() => {
  dom.restore()
  installed.restore()
})

const byId = (id: string) => document.getElementById(id) as HTMLElement

async function clickAndFlush(id: string): Promise<void> {
  byId(id).dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
  await flush(6)
}

describe('服务列表与配置回填的空值分支', () => {
  it('services 列表为空 → 保留 HTML 出厂选项，不清空', async () => {
    responses['services:list'] = { ok: true, data: { services: [] } }
    await clickAndFlush('translate')
    delete responses['services:list']
    const select = byId('service') as HTMLSelectElement
    assert.ok(select.options.length >= 1)
  })

  it('services 字段缺失 → 同样保留出厂选项（不抛错）', async () => {
    responses['services:list'] = { ok: true, data: {} }
    await clickAndFlush('translate')
    delete responses['services:list']
    assert.ok((byId('service') as HTMLSelectElement).options.length >= 1)
  })

  it('config:get 返回空对象 → 下拉全部落到默认值（2026-11-17：译文偏好已移到设置页）', async () => {
    responses['config:get'] = { ok: true, data: { value: {} } }
    // 重新触发一次回填路径：切到自定义 Tab 再切回会重渲染，但配置回填只在 init。
    // 这里直接断言 init 时已经落下的默认值。
    delete responses['config:get']
    assert.equal(pickerValue('target-lang-cell'), 'zh-CN')
    assert.equal(pickerValue('source-lang-cell'), 'auto')
    assert.equal((byId('service') as HTMLSelectElement).value, 'bing')
  })
})

describe('页面状态渲染的各个形态', () => {
  it('status.query 返回 running → 精简条显示段数、播报「开始翻译」', async () => {
    responses['status:query'] = {
      ok: true,
      data: { translated: false, mode: 'dual', translatedCount: 2, running: true },
    }
    await clickAndFlush('translate')
    delete responses['status:query']
    // 2026-11-17：可见状态只有「已译 N 段」，running 语义转移到 sr-only 播报区
    assert.match(byId('page-status-compact').textContent ?? '', /已译 2 段/)
    assert.match(byId('page-status-announcer').textContent ?? '', /开始翻译/)
  })

  it('status.query 返回 translated → 精简条显示段数、播报完成', async () => {
    responses['status:query'] = {
      ok: true,
      data: { translated: true, mode: 'translation', translatedCount: 7, running: false },
    }
    await clickAndFlush('translate')
    delete responses['status:query']
    // 2026-11-17：可见状态只显示段数；mode（仅译文）已不在状态条体现，
    // 完成态由 sr-only 播报区（ui_42609aaf）承载
    assert.match(byId('page-status-compact').textContent ?? '', /已译 7 段/)
    assert.match(byId('page-status-announcer').textContent ?? '', /翻译完成，共 7 段/)
  })

  it('status.query 返回 errorCount > 0 → 错误数单独播报', async () => {
    responses['status:query'] = {
      ok: true,
      data: { translated: true, mode: 'dual', translatedCount: 4, running: false, errorCount: 3 },
    }
    await clickAndFlush('translate')
    delete responses['status:query']
    // 2026-11-17：可见条不显示错误数，错误数只在播报区（ui_1d16ed84）
    assert.match(byId('page-status-compact').textContent ?? '', /已译 4 段/)
    assert.match(byId('page-status-announcer').textContent ?? '', /出现 3 个错误/)
  })

  it('status.query 返回 running=false 且未翻译 → 精简条显示「已译 0 段」', async () => {
    responses['status:query'] = {
      ok: true,
      data: { translated: false, mode: 'dual', translatedCount: 0, running: false },
    }
    await clickAndFlush('translate')
    delete responses['status:query']
    assert.match(byId('page-status-compact').textContent ?? '', /已译 0 段/)
  })
})

describe('后台无响应的回退', () => {
  it('status:query 返回 undefined → 页面状态按「不可翻译」渲染', async () => {
    responses['status:query'] = undefined
    await clickAndFlush('translate')
    delete responses['status:query']
    assert.match(byId('page-status-compact').textContent ?? '', /不可翻译/)
  })

  it('toggle:mode 返回 undefined → 回退 no_response（2026-11-17：无模式下拉，靠状态文案）', async () => {
    responses['toggle:mode'] = undefined
    await clickAndFlush('toggle-mode')
    delete responses['toggle:mode']
    assert.match(byId('status').textContent ?? '', /后台无响应/)
  })

  it('translate:cancel 返回 undefined → 回退 no_response（2026-11-17：取消由主按钮「显示原文」态触发）', async () => {
    responses['translate:cancel'] = undefined
    // 取消/还原已无独立按钮：把主按钮置于「显示原文」态（dataset.state=restore）后点击，
    // 走 restoreOriginal → translate:cancel。保留原用例对 no_response 回退的验证。
    ;(byId('translate') as HTMLButtonElement).dataset.state = 'restore'
    await clickAndFlush('translate')
    delete responses['translate:cancel']
    assert.match(byId('status').textContent ?? '', /后台无响应/)
  })
})

describe('模式切换的双向', () => {
  it('dual → translation → dual 双向切换，状态文案随模式变化（2026-11-17：靠状态文案验证）', async () => {
    sentTypes.length = 0
    // 无模式下拉可预置，改为连点两次 [A] 按钮验证双向切换。
    await clickAndFlush('toggle-mode')
    assert.match(byId('status').textContent ?? '', /仅译文/)
    await clickAndFlush('toggle-mode')
    assert.match(byId('status').textContent ?? '', /双语对照/)
    assert.equal(sentTypes.filter((t) => t === 'toggle:mode').length, 2)
  })
})

describe('配置保存的失败分支', () => {
  it('config:set 返回 undefined → 回退 no_response（2026-11-17：改用 target-lang 触发）', async () => {
    responses['config:set'] = undefined
    pickLanguage('target-lang-cell', 'ja')
    await flush(6)
    delete responses['config:set']
    assert.match(byId('status').textContent ?? '', /后台无响应/)
  })

  it('change 事件覆盖三个可编辑下拉都触发 config:set（源 / 目标 / 服务）', async () => {
    sentTypes.length = 0
    // 2026-11-25（D-028）：源/目标语言改为可搜索自定义下拉 ⇒ 用真实点选流程。
    pickLanguage('target-lang-cell', 'ja')
    pickLanguage('source-lang-cell', 'en')
    // ⚠️ 2026-11-29（F-110）：`#assistant` 改为原版的**禁用**形态（只有一项「通用」，
    // 原版 `popup.js:97540-97547` 的 `disabled: true`）⇒ 它不再产生 config:set。
    const service = byId('service') as HTMLSelectElement
    service.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(8)
    assert.ok(sentTypes.filter((t) => t === 'config:set').length >= 3)
  })
})
