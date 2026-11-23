/**
 * 设置页「总是翻译的语言 / 永不翻译的语言」两块（v0.0.53）。
 *
 * 原版证据（`recovery-v1.34.4-unpack/wakaru-unpack/options/entry.js`）：
 * - `BNe()`（:37083）=「更多进阶设置」折叠面板；面板内含语言类列表块。
 * - `N4()`（:33060）= 语言块组件：`div.langs-list` + `div.lang-card`
 *   （本地化名 + 原生名后缀 + `a.close` 关闭按钮）；候选 = 码表 + `<all>`。
 * - 写入语义 `Aae()`（:37332）：chip 的 ✕ ⇒ 两个列表都删；勾选 ⇒ 加本列表、删另一列表。
 *
 * 覆盖：回填渲染 / 勾选写入 / 跨列表互斥 / ✕ 双删。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>
const patches: Record<string, unknown>[] = []

const byId = (id: string) => document.getElementById(id) as HTMLElement

/** 弹出层里的某一行（按语言码匹配）。 */
function pickerRow(code: string): HTMLElement | undefined {
  const rows = Array.from(document.querySelectorAll('.lang-picker-row'))
  return rows.find((row) => row.textContent?.includes(code)) as HTMLElement | undefined
}

before(async () => {
  installed = installChromeMock({
    sendMessage: (message: unknown) => {
      const msg = message as { type: string; payload?: Record<string, unknown> }
      switch (msg.type) {
        case 'config:get':
          return {
            ok: true,
            data: {
              value: {
                generalRule: {},
                glossaries: [],
                translationLanguagePairs: [],
                translationLanguagePattern: {
                  matches: ['en'],
                  excludeMatches: [],
                },
              },
            },
          }
        case 'config:set':
          patches.push((msg.payload?.patch ?? {}) as Record<string, unknown>)
          return { ok: true, data: {} }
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

describe('设置页 · 语言列表块', () => {
  it('两个块与「编辑」按钮都在', () => {
    assert.ok(byId('always-lang-list'), '「总是翻译的语言」列表容器应存在')
    assert.ok(byId('never-lang-list'), '「永不翻译的语言」列表容器应存在')
    assert.ok(byId('always-lang-edit'), '「总是翻译的语言」编辑按钮应存在')
    assert.ok(byId('never-lang-edit'), '「永不翻译的语言」编辑按钮应存在')
  })

  it('按配置回填：matches 里的语言渲染成卡片（本地化名 + 原生名）', () => {
    const chips = Array.from(document.querySelectorAll('#always-lang-list .lang-card'))
    assert.equal(chips.length, 1, '应有 1 个已选语言卡片')
    const label = chips[0].querySelector('.lang-card-label')?.textContent ?? ''
    assert.match(label, /英语/, '应显示本地化名「英语」')
    assert.match(label, /English/, '应附带原生名（复刻原版 Ht()）')
    assert.equal(
      document.querySelectorAll('#never-lang-list .lang-card').length,
      0,
      'excludeMatches 为空 ⇒ 不该有卡片',
    )
  })

  it('勾选语言 ⇒ 写入 matches（并从另一列表移除同语言）', async () => {
    patches.length = 0
    ;(byId('always-lang-edit') as HTMLButtonElement).click()
    const picker = document.querySelector('.lang-picker') as HTMLElement
    assert.equal(picker.hidden, false, '点「编辑」应弹出候选语言层')
    const row = pickerRow('日语')
    assert.ok(row, '候选里应有「日语」')
    const box = row.querySelector('input') as HTMLInputElement
    assert.equal(box.checked, false)
    box.checked = true
    box.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(5)
    assert.equal(patches.length, 1, '应写入一次配置')
    const pattern = patches[0].translationLanguagePattern as {
      matches: string[]
      excludeMatches: string[]
    }
    assert.ok(pattern.matches.includes('ja'), 'matches 应含 ja')
    assert.ok(pattern.matches.includes('en'), '原已选 en 应保留')
    assert.deepEqual(pattern.excludeMatches, [], 'excludeMatches 应为空')
    const chips = Array.from(document.querySelectorAll('#always-lang-list .lang-card'))
    assert.equal(chips.length, 2, '卡片数应变为 2')
  })

  it('在「永不翻译」里勾选同一语言 ⇒ 从 matches 移除（跨列表互斥）', async () => {
    patches.length = 0
    ;(byId('never-lang-edit') as HTMLButtonElement).click()
    const row = pickerRow('英语')
    assert.ok(row, '候选里应有「英语」')
    const box = row.querySelector('input') as HTMLInputElement
    box.checked = true
    box.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(5)
    assert.equal(patches.length, 1)
    const pattern = patches[0].translationLanguagePattern as {
      matches: string[]
      excludeMatches: string[]
    }
    assert.ok(!pattern.matches.includes('en'), 'matches 应移除 en')
    assert.ok(pattern.excludeMatches.includes('en'), 'excludeMatches 应含 en')
  })

  it('卡片上的 ✕ ⇒ 两个列表都删', async () => {
    patches.length = 0
    const chip = document.querySelector('#never-lang-list .lang-card') as HTMLElement
    assert.ok(chip, '应有 excludeMatches 的卡片')
    const close = chip.querySelector('.lang-card-close') as HTMLButtonElement
    assert.ok(close, '卡片应有关闭按钮')
    assert.equal(close.getAttribute('aria-label'), '关闭')
    close.click()
    await flush(5)
    assert.equal(patches.length, 1)
    const pattern = patches[0].translationLanguagePattern as {
      matches: string[]
      excludeMatches: string[]
    }
    assert.ok(!pattern.excludeMatches.includes('en'), 'excludeMatches 应删除 en')
    assert.ok(!pattern.matches.includes('en'), 'matches 里的 en 也应删除')
  })

  it('候选含「所有语言」（<all>）', () => {
    ;(byId('always-lang-edit') as HTMLButtonElement).click()
    const picker = document.querySelector('.lang-picker') as HTMLElement
    assert.equal(picker.hidden, false)
    assert.ok(pickerRow('所有语言'), '候选里应有「所有语言」（原版 languages.concat("<all>")）')
  })
})
