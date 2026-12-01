/**
 * 设置页「语言规则」表（原版 v1.35.4 v2 的 `translation-rules.languages`）。
 *
 * 原版证据（`recovery-v1.35.4-unpack/wakaru-unpack/options_v2/entry.js`）：
 * - `lw()`（`:135966-136120`）= 规则表组件：工具栏（筛选标签页 + 搜索 + 添加）+
 *   列 = 值 | 行为 | 操作。
 * - **值列是语言下拉**：`valueOptions: se ? J6().map((te)=>({ value: te, label: sn(te, lang) })) : undefined`
 *   （`:136513-136527`）；`J6()`（`options_v2/Ln.js:26`）= 全部语言码去掉 `auto`。
 *   ⇒ 只有**合法语言码**能进配置（自由文本会变成永远匹配不上的死规则）。
 * - 行为列 `sides`（`:136540-136560`）= 总是翻译（`matches`）/ 永不翻译（`excludeMatches`）。
 * - 写入语义：加一侧时从另一侧剔除同一条（`br()` / `Wn()`）。
 *
 * ⚠️ 2026-11-28（F-101）：原版 v2 的「总是翻译的语言 / 永不翻译的语言」两块
 * **不在「基本设置」页**（那是 legacy v1.34.4 的形态），
 * 而在「翻译规则」页的这张表里 ⇒ 本测试随之迁移。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>
const patches: Record<string, unknown>[] = []

const byId = (id: string) => document.getElementById(id) as HTMLElement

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
                targetLanguage: 'zh-CN',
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

describe('设置页 · 语言规则表（原版 v2 translation-rules.languages）', () => {
  it('表的容器与筛选标签页都在', () => {
    assert.ok(byId('rules-lang-body'), '语言规则表体应存在')
    assert.ok(byId('rules-lang-tabs'), '筛选标签页应存在')
    assert.ok(byId('rules-lang-search'), '搜索框应存在')
    assert.ok(byId('rules-lang-add'), '「添加」按钮应存在')
  })

  it('按配置回填：matches 里的语言渲染成一行', () => {
    const rows = Array.from(document.querySelectorAll('#rules-lang-body tr'))
    assert.equal(rows.length, 1, '应有 1 行')
    const value = rows[0].querySelector('select') as HTMLSelectElement
    assert.ok(value, '值列应是语言下拉（原版 valueOptions）')
    assert.equal(value.value, 'en', '应回填 en')
    const opt = value.querySelector('option[value="en"]')
    assert.match(opt?.textContent ?? '', /英语/, '下拉应显示本地化名「英语」')
  })

  it('下拉只含合法语言码（不含 auto）', () => {
    const value = document.querySelector('#rules-lang-body select') as HTMLSelectElement
    const codes = Array.from(value.options).map((o) => o.value)
    assert.ok(codes.length > 10, '应列出全部语言码')
    assert.ok(!codes.includes('auto'), '原版 J6() 过滤掉了 auto')
  })

  it('「添加」是内联行：值列是语言下拉（不是自由文本）', () => {
    patches.length = 0
    byId('rules-lang-add').click()
    const draft = document.querySelector('#rules-lang-body tr.settings-v2-rule-row--draft')
    assert.ok(draft, '应插入一行内联草稿')
    const select = draft?.querySelector('select') as HTMLSelectElement
    assert.ok(select, '草稿的值列应是下拉')
    assert.ok(select.options.length > 10, '草稿的下拉应列出语言码')
  })

  it('内联行保存 ⇒ 写入合法语言码，并从另一侧剔除同一条', () => {
    patches.length = 0
    byId('rules-lang-add').click()
    const draft = document.querySelector('#rules-lang-body tr.settings-v2-rule-row--draft')
    assert.ok(draft, '应有草稿行')
    const select = draft?.querySelector('select') as HTMLSelectElement
    const sideSelect = draft?.querySelectorAll('select')[1] as HTMLSelectElement
    select.value = 'ja'
    sideSelect.value = 'matches'
    const save = draft?.querySelector('button') as HTMLButtonElement
    save.click()
    void flush(5)
    assert.equal(patches.length, 1, '应写入一次配置')
    const pattern = patches[0].translationLanguagePattern as {
      matches: string[]
      excludeMatches: string[]
    }
    assert.ok(pattern.matches.includes('ja'), 'matches 应含 ja')
    assert.ok(pattern.matches.includes('en'), '原已选 en 应保留')
    assert.deepEqual(pattern.excludeMatches, [], 'excludeMatches 应为空')
    // 写入的必须是**语言码**，不能是自由文本
    for (const code of pattern.matches) {
      assert.match(code, /^[a-z]{2}(-[A-Za-z]+)?$/, `语言码格式应正确：${code}`)
    }
  })

  it('行为列切到「永不翻译」⇒ 从 matches 移除（跨列互斥）', () => {
    patches.length = 0
    const rows = Array.from(document.querySelectorAll('#rules-lang-body tr'))
    const row = rows[0]
    const sideSelect = row.querySelectorAll('select')[1] as HTMLSelectElement
    sideSelect.value = 'excludeMatches'
    sideSelect.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    void flush(5)
    assert.equal(patches.length, 1)
    const pattern = patches[0].translationLanguagePattern as {
      matches: string[]
      excludeMatches: string[]
    }
    assert.ok(!pattern.matches.includes('en'), 'matches 应移除 en')
    assert.ok(pattern.excludeMatches.includes('en'), 'excludeMatches 应含 en')
  })
})
