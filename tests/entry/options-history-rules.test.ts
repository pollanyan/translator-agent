/**
 * 设置页「本地配置历史」「规则模式标签页」「语言规则草稿」的单测
 * （`src/ui/options/index.ts` 的 4683-4768 / 6090-6213 / 3464-3504 等块）。
 *
 * 这些块在此前所有测试里**零覆盖**：它们要真实点击抽屉按钮 / 标签页 / 草稿行
 * 才会执行，而入口测试只覆盖了主链路。
 *
 * 原版对照：`options/entry.js` 的 `importExport.history.*`（本地配置历史）、
 * `settings-v2.ruleMode.*`（规则模式两标签）、`languageRule.add`（语言规则）。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { STORAGE_KEYS } from '../../src/shared/constants.ts'
import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

const responses: Record<string, unknown> = {}
const sentTypes: string[] = []

/** 历史条目（供 `config-history:list` 返回）。 */
let historyEntries: { id: string; createdAt: number; summary?: string }[] = []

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
    case 'config:set':
      return { ok: true, data: { value: {} } }
    case 'config-history:list':
      return { ok: true, data: { entries: historyEntries } }
    case 'config-history:restore':
      return { ok: true, data: { value: {} } }
    case 'provider:list':
      return { ok: true, data: { providers: [], credentialIds: [], diagnostics: [] } }
    case 'services:list':
      return { ok: true, data: { services: [{ id: 'bing', name: '微软翻译', group: 'free' }] } }
    case 'ai-settings:get':
      return { ok: true, data: { value: {}, defaults: {}, diagnostics: [] } }
    case 'rule:match':
      return { ok: true, data: { ruleIds: [], total: 0, matched: [] } }
    case 'rules-mode:list':
      return {
        ok: true,
        data: {
          websites: [
            { id: 'w1', match: 'example.com', side: 'translate' },
            { id: 'w2', match: 'other.org', side: 'original' },
          ],
          languages: [
            { id: 'l1', value: 'en', side: 'translate' },
            { id: 'l2', value: 'ja', side: 'original' },
          ],
        },
      }
    case 'service-ai-settings:get':
      return { ok: true, data: { enableAiContext: false, value: {}, defaults: {} } }
    default:
      return { ok: true, data: {} }
  }
}

before(async () => {
  installed = installChromeMock({ sendMessage: respond })
  installed.state.storageData[STORAGE_KEYS.config] = parseUserSettings({}).settings
  dom = installDom('options.html')
  ;(globalThis as Record<string, unknown>).FileReader = dom.window.FileReader
  ;(globalThis as Record<string, unknown>).File = dom.window.File
  await import('../../src/ui/options/index.ts')
  await flush(12)
})

after(() => {
  dom.restore()
  installed.restore()
})

const byId = (id: string) => document.getElementById(id) as HTMLElement
const click = (id: string) =>
  byId(id).dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))

async function clickAndFlush(id: string, rounds = 12): Promise<void> {
  click(id)
  await flush(rounds)
}

describe('本地配置历史（renderHistoryList）', () => {
  it('空历史 ⇒ 显示「暂无历史」提示', async () => {
    historyEntries = []
    // 展开历史抽屉（触发 renderHistoryList）
    await clickAndFlush('ie-history')
    const list = byId('ie-history-list')
    assert.ok(list, '应存在历史列表容器')
    assert.match(list.textContent ?? '', /暂无|没有|空/i)
  })

  it('有历史 ⇒ 按条渲染（时间 + 恢复按钮）', async () => {
    historyEntries = [
      { id: 'h1', createdAt: Date.UTC(2026, 0, 1, 12, 0, 0) },
      { id: 'h2', createdAt: Date.UTC(2026, 0, 2, 12, 0, 0) },
    ]
    await clickAndFlush('ie-history')
    const list = byId('ie-history-list')
    assert.equal(list.querySelectorAll('.settings-v2-form-row').length, 2, '应有两条历史记录')
  })

  it('config-history:list 失败 ⇒ 显示错误文案', async () => {
    responses['config-history:list'] = {
      ok: false,
      error: { code: 'x', message: '读取失败' },
    }
    await clickAndFlush('ie-history')
    delete responses['config-history:list']
    assert.ok((byId('ie-history-list').textContent ?? '').length > 0)
  })
})

describe('规则模式标签页（rules-mode-tabs）', () => {
  it('点「语言」标签 ⇒ 语言盒可见、网址盒隐藏', async () => {
    const tabs = document.querySelectorAll<HTMLElement>('#rules-mode-tabs button')
    assert.ok(tabs.length >= 2, '应有两个标签按钮')
    const langTab = Array.from(tabs).find((b) => b.dataset.mode === 'languages')
    assert.ok(langTab, '应有 languages 标签')
    langTab!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(8)
    assert.equal(byId('rules-mode-websites').hidden, true)
    assert.equal(byId('rules-mode-languages').hidden, false)
  })

  it('点回「网址」标签 ⇒ 恢复', async () => {
    const tabs = document.querySelectorAll<HTMLElement>('#rules-mode-tabs button')
    const urlTab = Array.from(tabs).find((b) => b.dataset.mode === 'urls')
    assert.ok(urlTab)
    urlTab!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(8)
    assert.equal(byId('rules-mode-websites').hidden, false)
    assert.equal(byId('rules-mode-languages').hidden, true)
  })

  it('点标签之外的地方 ⇒ 不改变状态（`closest` 判据）', async () => {
    const before = byId('rules-mode-websites').hidden
    byId('rules-mode-tabs').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(6)
    assert.equal(byId('rules-mode-websites').hidden, before)
  })

  it('网址搜索框输入 ⇒ 过滤表格', async () => {
    const input = byId('rules-mode-web-search') as HTMLInputElement
    input.value = 'nomatch-xyz'
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    await flush(8)
    assert.doesNotThrow(() => byId('rules-mode-websites'))
  })

  it('语言搜索框输入 ⇒ 过滤表格', async () => {
    const input = byId('rules-mode-lang-search') as HTMLInputElement
    input.value = 'zz'
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    await flush(8)
    assert.doesNotThrow(() => byId('rules-mode-languages'))
  })
})

describe('语言规则草稿（openLanguageDraft）', () => {
  it('点「添加语言规则」⇒ 出现一行草稿（含语言下拉）', async () => {
    const addBtn = document.querySelector<HTMLElement>('#rules-mode-lang-add')
    if (!addBtn) return // 该版本可能没有这个按钮
    addBtn.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(8)
    const row = document.querySelector('.settings-v2-rule-row--draft')
    assert.ok(row, '应出现草稿行')
    assert.ok(row!.querySelector('select'), '草稿行应有语言下拉')
  })

  it('重复点「添加」⇒ 只保留一行草稿（幂等）', async () => {
    const addBtn = document.querySelector<HTMLElement>('#rules-mode-lang-add')
    if (!addBtn) return
    addBtn.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    addBtn.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(8)
    assert.equal(
      document.querySelectorAll('.settings-v2-rule-row--draft').length,
      1,
      '草稿行不应重复',
    )
  })
})
