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

function visibleRulesPanel(): HTMLElement {
  const panel = [
    ...document.querySelectorAll<HTMLElement>('.imt-dropdown.settings-v2-select-options'),
  ]
    .filter((p) => p.style.display !== 'none')
    .pop()
  assert.ok(panel, '应展开自绘下拉面板')
  return panel!
}

function chooseRuleSelect(root: HTMLElement, index: number, value: string): void {
  const trigger = root.querySelectorAll<HTMLElement>('.settings-v2-select-trigger')[index]
  trigger.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
  const panel = visibleRulesPanel()
  const option = panel.querySelector<HTMLElement>(`li[data-value="${value}"]`)
  assert.ok(option, `面板应有选项 ${value}`)
  option!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
}

describe('设置页 · 语言规则表（原版 v2 translation-rules.languages）', () => {
  it('表的容器与筛选标签页都在', () => {
    assert.ok(byId('rules-lang-body'), '语言规则表体应存在')
    assert.ok(byId('rules-lang-tabs'), '筛选标签页应存在')
    assert.ok(byId('rules-lang-search'), '搜索框应存在')
    assert.ok(byId('rules-lang-add'), '「添加」按钮应存在')
  })

  it('按配置回填：matches 里的语言渲染成一行（展示本地化名称）', () => {
    const rows = Array.from(document.querySelectorAll('#rules-lang-body .settings-v2-table-row'))
    assert.equal(rows.length, 1, '应有 1 行')
    const strong = rows[0].querySelector('strong')
    assert.match(strong?.textContent ?? '', /英语/, '应显示本地化名「英语」')
    assert.equal(strong?.getAttribute('title'), 'en', 'title 保留语言码')
  })

  it('点编辑 ⇒ 值列是语言下拉且只含合法语言码（不含 auto）', () => {
    const row = document.querySelector<HTMLElement>('#rules-lang-body .settings-v2-table-row')!
    const edit = [...row.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.textContent?.trim() === '编辑',
    )!
    edit.click()
    const draft = document.querySelector<HTMLElement>(
      '#rules-lang-body .settings-v2-table-row.is-editing',
    )!
    assert.ok(draft, '应进入行内编辑行')
    const trigger0 = draft.querySelectorAll('.settings-v2-select-trigger')[0]!
    assert.match(trigger0.textContent ?? '', /英语/, '值列应回填 en（显示英语）')
    const trigger = draft.querySelector('.settings-v2-select-trigger')!
    assert.match(trigger.textContent ?? '', /英语/, '自绘触发器应显示本地化名「英语」')
    // 语言下拉可搜索（原版 settings-v2-select-options 面板 + imt-search-box）
    trigger.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    const panel = visibleRulesPanel()
    assert.ok(panel.querySelector('.imt-search-box input'), '应显示搜索框')
    const options = [...panel.querySelectorAll<HTMLElement>('li[role="option"]')]
    assert.ok(options.length > 10, '应列出全部语言码')
    assert.ok(!options.some((li) => li.dataset.value === 'auto'), '原版 J6() 过滤掉了 auto')
    trigger.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
  })

  it('「添加」是内联行：值列是语言下拉（不是自由文本）', () => {
    patches.length = 0
    byId('rules-lang-add').click()
    const draft = document.querySelector<HTMLElement>(
      '#rules-lang-body .settings-v2-table-row.is-editing',
    )
    assert.ok(draft, '应插入一行内联草稿')
    const triggers = draft!.querySelectorAll<HTMLElement>('.settings-v2-select-trigger')
    assert.equal(triggers.length, 2, '草稿应有语言下拉与行为下拉')
    assert.match(triggers[0].textContent ?? '', /请选择语言/, '未选语言时显示占位文案')
    triggers[0].dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    const panel = visibleRulesPanel()
    assert.ok(panel.querySelectorAll('li[role="option"]').length > 10, '草稿的下拉应列出语言码')
    triggers[0].dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
  })

  it('内联行保存 ⇒ 写入合法语言码，并从另一侧剔除同一条', async () => {
    patches.length = 0
    byId('rules-lang-add').click()
    const draft = document.querySelector<HTMLElement>(
      '#rules-lang-body .settings-v2-table-row.is-editing',
    )
    assert.ok(draft, '应有草稿行')
    chooseRuleSelect(draft!, 0, 'ja')
    chooseRuleSelect(draft!, 1, 'matches')
    const save = [...draft!.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.textContent?.trim() === '保存',
    )!
    save.click()
    await flush(5)
    assert.equal(patches.length, 1, '应写入一次配置')
    const pattern = patches[0].translationLanguagePattern as {
      matches: string[]
      excludeMatches: string[]
    }
    assert.ok(pattern.matches.includes('ja'), 'matches 应含 ja')
    assert.ok(pattern.matches.includes('en'), '原已选 en 应保留')
    assert.deepEqual(pattern.excludeMatches, [], 'excludeMatches 应为空')
    for (const code of pattern.matches) {
      assert.match(code, /^[a-z]{2}(-[A-Za-z]+)?$/, `语言码格式应正确：${code}`)
    }
  })

  it('行为列切到「永不翻译」⇒ 从 matches 移除（跨列互斥）', async () => {
    patches.length = 0
    // 先把刚加进来的 ja 同侧切到 excludeMatches（保留 en）
    const rowJa = Array.from(
      document.querySelectorAll<HTMLElement>('#rules-lang-body .settings-v2-table-row'),
    ).find((row) => row.querySelector('strong')?.getAttribute('title') === 'ja')!
    const editJa = [...rowJa.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.textContent?.trim() === '编辑',
    )!
    editJa.click()
    const draft = document.querySelector<HTMLElement>(
      '#rules-lang-body .settings-v2-table-row.is-editing',
    )!
    chooseRuleSelect(draft, 1, 'excludeMatches')
    const save = [...draft.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.textContent?.trim() === '保存',
    )!
    save.click()
    await flush(5)
    assert.equal(patches.length, 1)
    const pattern = patches[0].translationLanguagePattern as {
      matches: string[]
      excludeMatches: string[]
    }
    assert.ok(!pattern.matches.includes('ja'), 'matches 应移除 ja')
    assert.ok(pattern.excludeMatches.includes('ja'), 'excludeMatches 应含 ja')
    assert.ok(pattern.matches.includes('en'), '不应影响另一行 en')
  })
})
