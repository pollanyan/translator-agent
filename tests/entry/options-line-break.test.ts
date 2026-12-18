/**
 * 设置页「开启长段落自动换行」（2026-11-25，F-082）。
 *
 * 原版逐字证据：
 * - 组件 `WBe({ ctx })`（`options-entry-auto/entry.js:48175-48209`）：
 *   ```js
 *   c(Ze, { title: t("enableLineBreak"), description: t("enableLineBreakDescription") }),
 *   c("label", { for: "switch", children: c("input", {
 *       type: "checkbox",
 *       onChange: (s)=>{ let checked = s.target.checked; r((u)=>({ ...u, generalRule: { ...d, lineBreakMaxTextCount: checked ? 280 : 0 } })) },
 *       checked: ctx.rule.lineBreakMaxTextCount > 0,
 *       id: "switch", name: "switch", role: "switch"
 *   }) })
 *   ```
 *   ⇒ **开 = 280 / 关 = 0**；位置在进阶设置分区「直接翻译页面前多少个字符」之后。
 * - 消费点：内容脚本 `F(j)`（`entry.js:17400-17402`）⇒ `Ice()` 切分长文本。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

const sent: { type: string; payload?: Record<string, unknown> }[] = []

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  sent.push(msg)
  switch (msg.type) {
    case 'config:get': {
      const settings = parseUserSettings({}).settings
      return { ok: true, data: { value: settings } }
    }
    case 'config:set':
      return { ok: true, data: { value: msg.payload?.patch } }
    case 'services:list':
      return { ok: true, data: { services: [{ id: 'bing', name: '微软翻译', group: 'free' }] } }
    case 'provider:list':
      return { ok: true, data: { providers: [], credentialIds: [], diagnostics: [] } }
    case 'ai-settings:get':
      return { ok: true, data: { value: {}, defaults: {}, diagnostics: [] } }
    case 'service-ai-settings:get':
      return { ok: true, data: { enableAiContext: false, value: {}, defaults: [] } }
    case 'rule:match':
      return { ok: true, data: { ruleIds: [], total: 801, matched: [] } }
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

describe('设置页 · 长段落自动换行', () => {
  it('「段落与加载」卡里有这个开关，且说明文案是原版 modern 页的', () => {
    const input = document.querySelector<HTMLInputElement>('#ad-line-break')
    assert.ok(input, '缺少 #ad-line-break')
    assert.equal(input.type, 'checkbox')
    assert.equal(input.getAttribute('role'), 'switch')
    const row = input.closest('.row')
    // ⚠️ 2026-11-29（D-033）：改用原版 **v2 modern 页**的词条
    // （`settingsV2.webpage.enableLineBreak` = 「长段落自动换行」）。
    // ⚠️ 2026-12-16（D-192）：原版 1.36.5 开关行只有 `strong` 标题、**无描述**；
    // 描述 `settingsV2.webpage.enableLineBreakDescription`
    // =「在句末插入换行，提升长篇内容的阅读节奏」在**条件数字行**
    // `advanced.line-break-max-characters` 上（`options_v2.js` 真机取证）。
    assert.ok(row?.querySelector('label')?.textContent?.includes('长段落自动换行'))
    assert.equal(row?.querySelector('.hint'), null, '开关行不应再有描述')
    const countRow = document.querySelector(
      '[data-settings-target="advanced.line-break-max-characters"]',
    )
    assert.ok(countRow?.querySelector('.hint')?.textContent?.includes('在句末插入换行'))
  })

  it('默认关闭（出厂 lineBreakMaxTextCount = 0）', () => {
    const input = document.querySelector<HTMLInputElement>('#ad-line-break')!
    assert.equal(input.checked, false)
  })

  it('打开 ⇒ 保存时写 generalRule.lineBreakMaxTextCount = 280', async () => {
    sent.length = 0
    const input = document.querySelector<HTMLInputElement>('#ad-line-break')!
    input.checked = true
    input.dispatchEvent(new dom.window.Event('change'))
    await flush(4)

    // ⚠️ 2026-12-05（F-184）：原版 v2 无保存按钮（改即存）⇒ 触发一个绑定了
    // saveGeneral() 的控件 change（`#ad-context-menu` 属于同一张卡）。
    document
      .querySelector<HTMLInputElement>('#ad-context-menu')!
      .dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(4)

    const set = sent.find((msg) => msg.type === 'config:set')
    assert.ok(set, '应有 config:set')
    const rule = (set.payload?.patch as { generalRule?: Record<string, unknown> }).generalRule
    assert.equal(rule?.lineBreakMaxTextCount, 280)
  })

  it('关闭 ⇒ 保存时写 generalRule.lineBreakMaxTextCount = 0', async () => {
    sent.length = 0
    const input = document.querySelector<HTMLInputElement>('#ad-line-break')!
    input.checked = false
    input.dispatchEvent(new dom.window.Event('change'))
    await flush(4)

    // ⚠️ 2026-12-05（F-184）：原版 v2 无保存按钮（改即存）⇒ 触发一个绑定了
    // saveGeneral() 的控件 change（`#ad-context-menu` 属于同一张卡）。
    document
      .querySelector<HTMLInputElement>('#ad-context-menu')!
      .dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(4)

    const set = sent.find((msg) => msg.type === 'config:set')
    assert.ok(set, '应有 config:set')
    const rule = (set.payload?.patch as { generalRule?: Record<string, unknown> }).generalRule
    assert.equal(rule?.lineBreakMaxTextCount, 0)
  })
})

/**
 * 原版 `QBe({ ctx })`（`options-entry-auto/entry.js:48211-48249`）：
 * ```js
 * if (ctx.rule.lineBreakMaxTextCount <= 0) { return null; }   // ← 只在开关打开时出现
 * c(Ze, { title: t("lineBreakMaxTextCount") }),
 * c("label", { for: "count", children: c("input", {
 *     type: "number", id: "count",
 *     onChange: (s)=>{ ... generalRule: { ...d, lineBreakMaxTextCount: parseInt(value) } ... }
 * }) })
 * ```
 */
describe('设置页 · 换行后每句话的最大字符数（原版 QBe）', () => {
  it('开关关闭 ⇒ 数字框不显示', () => {
    const row = document.querySelector<HTMLElement>('#ad-line-break-count-row')!
    assert.ok(row, '缺少 #ad-line-break-count-row')
    assert.equal(row.hidden, true)
  })

  it('开关打开 ⇒ 数字框显示，默认 280', async () => {
    const input = document.querySelector<HTMLInputElement>('#ad-line-break')!
    input.checked = true
    input.dispatchEvent(new dom.window.Event('change'))
    await flush(4)

    const row = document.querySelector<HTMLElement>('#ad-line-break-count-row')!
    assert.equal(row.hidden, false)
    const count = document.querySelector<HTMLInputElement>('#ad-line-break-count')!
    assert.equal(count.type, 'number')
    assert.equal(count.value, '280')
    assert.ok(row.querySelector('label')?.textContent?.includes('换行后，每句话允许的最大字符数量'))
  })

  it('改数字框 ⇒ 保存时写该值', async () => {
    sent.length = 0
    const count = document.querySelector<HTMLInputElement>('#ad-line-break-count')!
    count.value = '120'
    count.dispatchEvent(new dom.window.Event('change'))
    await flush(4)

    // ⚠️ 2026-12-05（F-184）：原版 v2 无保存按钮（改即存）⇒ 触发一个绑定了
    // saveGeneral() 的控件 change（`#ad-context-menu` 属于同一张卡）。
    document
      .querySelector<HTMLInputElement>('#ad-context-menu')!
      .dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(4)

    const set = sent.find((msg) => msg.type === 'config:set')
    assert.ok(set, '应有 config:set')
    const rule = (set.payload?.patch as { generalRule?: Record<string, unknown> }).generalRule
    assert.equal(rule?.lineBreakMaxTextCount, 120)
  })
})
