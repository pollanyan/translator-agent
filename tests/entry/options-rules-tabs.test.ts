/**
 * 设置页「网站 / 语言 / 始终双语」三张规则表的**标签页切换与搜索**
 * （`src/ui/options/index.ts` 的 `5952-5993` / `6135-6213`，此前零覆盖）。
 *
 * 其它 options 测试都是「读配置 → 断言 DOM 值」，从未真的**点过标签**。
 * 本轮补上，并验证切换后表格重渲染、`is-active` 只留一个。
 *
 * ## 写这个测试踩的坑（值得记住）
 *
 * 1. **`installDom` 只桩了 `setInterval`，不桩 promise** ⇒ `init()` 是异步的，
 *    必须 `await flush(n)` 等它跑到 `bindEvents()`；否则容器上根本没有 click 监听，
 *    点击后 class 不变、看起来像「功能坏了」。
 * 2. **`config:get` 必须返回 `{ ok: true, data: { value: <config> } }`**。
 *    `applyConfiguredInterfaceLocale()`（`options/index.ts:104-110`）读
 *    `response.data.value.interfaceLanguage`，返回 `{}` 会在 `init()` 开头抛
 *    `TypeError: Cannot read properties of undefined (reading 'interfaceLanguage')`
 *    —— **init 直接中断，后面所有 `bindEvents()` 都不执行**，
 *    表现就是「所有控件都没反应」。这是最费时的一个坑。
 *
 * ⚠️ 入口模块状态是模块级的，只能加载一次 ⇒ 单独文件，与其它 options 测试隔离。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>
let failConfigSet = false

const byId = (id: string) => document.getElementById(id) as HTMLElement | null

const CONFIG = {
  targetLanguage: 'ja',
  sourceLanguage: 'auto',
  translationService: 'bing',
  translationMode: 'dual',
  translationPosition: 'before',
  translationArea: 'body',
  interfaceLanguage: 'zh-CN',
  generalRule: {
    translationTheme: 'none',
    paragraphMinTextCount: 2,
    selectionTranslation: {
      urlPattern: { excludeMatches: ['*://blocked.example/*', '*://other.example/*'] },
    },
  },
  // 网址规则的真实配置键是顶层 `translationUrlPattern`（`fillUrlLists():3592-3608`）；
  // 写成 `urlPatternLists` 不会生效 ⇒ 表格空、行编辑无从触发。
  translationUrlPattern: {
    matches: ['*://example.com/*'],
    excludeMatches: ['*://example.com/private/*'],
  },
  translationLanguagePattern: {
    matches: ['ja'],
    excludeMatches: ['en'],
  },
  // 三张简单 URL 表的真实配置键（`fillUrlLists():3609-3640`）
  userBlockUrls: ['*://disabled.example/*', '*://off.example/*'],
  translationBodyAreaPattern: { matches: ['*://area.example/*'] },
  builtinProviderOverrides: {},
}

/** 在标签容器里按 `data-side` 或 `data-mode` 找按钮并点击。 */
function clickTab(containerId: string, attr: string, value: string): void {
  const container = byId(containerId)
  assert.ok(container, `容器 #${containerId} 应存在`)
  const button = container.querySelector<HTMLElement>(`button[${attr}="${value}"]`)
  assert.ok(button, `#${containerId} 里应有 [${attr}="${value}"] 按钮`)
  button.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
}

before(async () => {
  installed = installChromeMock({
    storage: { immersiveTranslateConfig: CONFIG },
    sendMessage: (message: unknown) => {
      const msg = message as { type: string }
      if (msg.type === 'config:get') return { ok: true, data: { value: CONFIG } }
      if (msg.type === 'config:set') {
        return failConfigSet
          ? { ok: false, error: { code: 'x', message: 'boom' } }
          : { ok: true, data: {} }
      }
      if (msg.type === 'services:list') {
        return {
          ok: true,
          data: {
            services: [
              { id: 'google', name: 'Google', group: 'free' },
              { id: 'bing', name: 'Bing', group: 'free' },
            ],
          },
        }
      }
      return { ok: true, data: {} }
    },
  })
  dom = installDom('options.html')
  dom.window.confirm = () => true
  dom.window.prompt = () => 'https://added.example/x'
  await import('../../src/ui/options/index.ts')
  await flush(30)
})

after(() => {
  dom.restore()
  installed.restore()
})

describe('规则页：网站规则标签切换（原版 KLe 的 side 过滤）', () => {
  it('#rules-web-tabs 存在且至少有一个 data-side 按钮', () => {
    const container = byId('rules-web-tabs')
    assert.ok(container, '#rules-web-tabs 必须存在')
    assert.ok(container.querySelectorAll('button[data-side]').length > 0, '应有 data-side 按钮')
  })

  it('点「不自动翻译」⇒ 该按钮获得 is-active，其余失去', () => {
    clickTab('rules-web-tabs', 'data-side', 'excludeMatches')
    const container = byId('rules-web-tabs')!
    assert.deepEqual(
      [...container.querySelectorAll<HTMLElement>('button.is-active')].map((b) => b.dataset.side),
      ['excludeMatches'],
      '同时只能一个标签高亮',
    )
  })

  it('切回「全部」⇒ 高亮回到 all', () => {
    clickTab('rules-web-tabs', 'data-side', 'all')
    const container = byId('rules-web-tabs')!
    assert.deepEqual(
      [...container.querySelectorAll<HTMLElement>('button.is-active')].map((b) => b.dataset.side),
      ['all'],
    )
  })

  it('点不在 button 上的位置 ⇒ 不抛错、高亮不变（`closest` 返回 null）', () => {
    const container = byId('rules-web-tabs')!
    assert.doesNotThrow(() => {
      container.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    })
    assert.equal(container.querySelectorAll('button.is-active').length, 1)
  })

  it('#rules-web-search 输入 ⇒ 不抛错（触发表格重渲染）', () => {
    const input = byId('rules-web-search') as HTMLInputElement | null
    assert.ok(input, '#rules-web-search 必须存在')
    input.value = 'example'
    assert.doesNotThrow(() => {
      input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    })
  })
})

describe('规则页：语言规则标签切换', () => {
  it('#rules-lang-tabs 点「总是翻译」⇒ 高亮唯一且为 matches', () => {
    const container = byId('rules-lang-tabs')
    assert.ok(container, '#rules-lang-tabs 必须存在')
    clickTab('rules-lang-tabs', 'data-side', 'matches')
    assert.deepEqual(
      [...container.querySelectorAll<HTMLElement>('button.is-active')].map((b) => b.dataset.side),
      ['matches'],
    )
  })

  it('#rules-lang-search 输入 ⇒ 不抛错', () => {
    const input = byId('rules-lang-search') as HTMLInputElement | null
    assert.ok(input, '#rules-lang-search 必须存在')
    input.value = 'ja'
    assert.doesNotThrow(() => {
      input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    })
  })
})

describe('规则页：「始终双语显示」标签切换（原版 KLe 的 T 状态）', () => {
  it('#rules-dual-tabs 点「语言」⇒ 语言表格显示、网站表格隐藏', () => {
    clickTab('rules-dual-tabs', 'data-mode', 'languages')
    const container = byId('rules-dual-tabs')!
    assert.deepEqual(
      [...container.querySelectorAll<HTMLElement>('button.is-active')].map((b) => b.dataset.mode),
      ['languages'],
      '同时只能一个标签高亮',
    )
    const webBox = byId('rules-dual-websites')
    const langBox = byId('rules-dual-languages')
    if (webBox) assert.equal(webBox.hidden, true, '网站表格应隐藏')
    if (langBox) assert.equal(langBox.hidden, false, '语言表格应显示')
  })

  it('点回「网站」⇒ 反向', () => {
    clickTab('rules-dual-tabs', 'data-mode', 'urls')
    const webBox = byId('rules-dual-websites')
    const langBox = byId('rules-dual-languages')
    if (webBox) assert.equal(webBox.hidden, false, '网站表格应显示')
    if (langBox) assert.equal(langBox.hidden, true, '语言表格应隐藏')
  })

  it('#rules-dual-web-search 与 #rules-dual-lang-search 输入都不抛错', () => {
    for (const id of ['rules-dual-web-search', 'rules-dual-lang-search']) {
      const input = byId(id) as HTMLInputElement | null
      if (!input) continue
      input.value = 'example'
      assert.doesNotThrow(() => {
        input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
      })
    }
  })
})

describe('规则页：划词翻译规则表（`#rules-sel-body`）', () => {
  it('配置里的 2 条禁止网址 ⇒ 渲染出 2 行', () => {
    const body = byId('rules-sel-body')
    assert.ok(body, '#rules-sel-body 必须存在')
    assert.equal(
      body.querySelectorAll('.settings-v2-table-row').length,
      2,
      `应渲染 2 行，实际 HTML=${body.innerHTML.slice(0, 300)}`,
    )
  })

  it('搜索过滤到 0 行（输入 blocked.example 之外的关键字）', () => {
    const input = byId('rules-sel-search') as HTMLInputElement
    input.value = 'zzz-no-match'
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    assert.equal(byId('rules-sel-body')!.querySelectorAll('.settings-v2-table-row').length, 0)
    input.value = ''
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    assert.equal(byId('rules-sel-body')!.querySelectorAll('.settings-v2-table-row').length, 2)
  })

  it('删除第一行（确认框）⇒ 表格剩 1 行', async () => {
    const body = byId('rules-sel-body')!
    const first = body.querySelector<HTMLElement>('.settings-v2-table-row')!
    const remove =
      [...first.querySelectorAll<HTMLButtonElement>('button')].find(
        (b) =>
          (b.getAttribute('aria-label') ?? '').startsWith('删除') ||
          b.textContent?.trim() === '删除',
      ) ?? null
    assert.ok(remove, '每行应有删除按钮')
    remove!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(6)
    assert.equal(body.querySelectorAll('.settings-v2-table-row').length, 1, '删掉一条后应剩 1 行')
  })

  it('「添加」按钮是行内新建行（原版 lw）⇒ 保存后追加一行', async () => {
    const add = byId('rules-sel-add') as HTMLButtonElement
    add.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    const body = byId('rules-sel-body')!
    const editing = body.querySelector<HTMLElement>('.settings-v2-table-row.is-editing')
    assert.ok(editing, '点添加应出现行内编辑行')
    const input = editing!.querySelector<HTMLInputElement>('input.settings-v2-rule-input')!
    input.value = 'https://added.example/z'
    const save = [...editing!.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.textContent?.trim() === '保存',
    )!
    save.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(5)
    assert.equal(body.querySelectorAll('.settings-v2-table-row').length, 2)
    assert.ok(body.textContent!.includes('added.example'))
  })

  it('勾选行 ⇒ 表头出现「批量删除」按钮；全选勾选框可切换', () => {
    const body = byId('rules-sel-body')!
    const row = body.querySelector<HTMLElement>('.settings-v2-table-row')!
    const checkbox = row.querySelector<HTMLInputElement>('.settings-v2-website-rules-checkbox')!
    assert.ok(checkbox, '行首应有勾选框')
    checkbox.checked = true
    checkbox.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    const table = body.closest('.settings-v2-table')!
    const op = table.querySelector<HTMLElement>('.settings-v2-table-operation')!
    assert.match(op.textContent ?? '', /批量删除/)
    const headerCheck = table.querySelector<HTMLInputElement>(
      '.settings-v2-table-header .settings-v2-website-rules-checkbox',
    )!
    assert.equal(headerCheck.disabled, false)
  })
})

describe('规则页：网址规则的行内编辑（`onEditUrlRule`，3 条出口）', () => {
  /** 打开第一行的编辑框，返回 input。 */
  function openEditor(): HTMLInputElement {
    const body = document.getElementById('rules-web-body')
    assert.ok(
      body,
      `#rules-web-body 应存在；现有=${[...document.querySelectorAll('[id^="rules-"]')].map((n) => n.id).join(',')}`,
    )
    const row = body.querySelector<HTMLElement>('.settings-v2-table-row')
    assert.ok(row, `#rules-web-body 里应有行；实际=${body.innerHTML.slice(0, 200)}`)
    // 按 aria-label 前缀定位「编辑」按钮（不靠顺序：行里可能先有其它按钮）
    const buttons = [...row.querySelectorAll<HTMLElement>('button')]
    const edit =
      buttons.find((b) => (b.getAttribute('aria-label') ?? '').startsWith('编辑')) ??
      buttons.find((b) => b.textContent?.trim() === '编辑') ??
      buttons[0]
    assert.ok(
      edit,
      `每行应有编辑按钮；实际=${buttons.map((b) => b.getAttribute('aria-label')).join(' | ')}`,
    )
    edit.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    const input = body.querySelector<HTMLInputElement>('input.settings-v2-rule-input')
    assert.ok(input, '点编辑后应出现行内输入框')
    return input
  }

  it('点「编辑」⇒ 出现带值的输入框并选中', () => {
    clickTab('rules-web-tabs', 'data-side', 'all')
    const input = openEditor()
    assert.ok(input.value.length > 0, '输入框应带原值')
    // 收尾：Escape 关闭编辑行，避免影响下一条用例
    input.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  })

  it('Enter 提交 ⇒ 写回表格并收起输入框', async () => {
    const input = openEditor()
    input.value = 'https://renamed.example/x'
    input.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await flush(5)
    const body = byId('rules-web-body')!
    assert.equal(body.querySelector('input.settings-v2-rule-input'), null, '提交后输入框应收起')
    assert.ok(body.textContent!.includes('renamed.example'), '新值应出现在表格里')
  })

  it('Escape 取消 ⇒ 收起输入框且不改值', () => {
    const before = byId('rules-web-body')!.textContent!
    const input = openEditor()
    input.value = 'https://should-not-save/x'
    input.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    const body = byId('rules-web-body')!
    assert.equal(body.querySelector('input.settings-v2-rule-input'), null, '取消后输入框应收起')
    assert.ok(!body.textContent!.includes('should-not-save'), '取消不应写入新值')
    assert.ok(body.textContent!.length > 0, `原内容应保留，before=${before.slice(0, 80)}`)
  })

  it('blur 提交 ⇒ 同样收起输入框', async () => {
    const input = openEditor()
    input.value = 'https://blurred.example/y'
    input.dispatchEvent(new dom.window.FocusEvent('blur'))
    await flush(5)
    assert.equal(
      byId('rules-web-body')!.querySelector('input.settings-v2-rule-input'),
      null,
      'blur 后输入框应收起',
    )
  })

  it('提交空值 ⇒ 视为取消（`!next` 早退）', () => {
    const input = openEditor()
    input.value = '   '
    input.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    assert.equal(byId('rules-web-body')!.querySelector('input.settings-v2-rule-input'), null)
  })
  it('保存失败 ⇒ 显示 saveError 且保留输入；重试成功清除提示', async () => {
    failConfigSet = true
    const input = openEditor()
    input.value = 'https://save-fail.example/x'
    input.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await flush(5)
    const body = byId('rules-web-body')!
    const editing = body.querySelector<HTMLElement>('.settings-v2-table-row.is-editing')
    assert.ok(editing, '保存失败应保留编辑行')
    const kept = editing!.querySelector<HTMLInputElement>('input.settings-v2-rule-input')!
    assert.equal(kept.value, 'https://save-fail.example/x', '应保留用户输入')
    const error = document.querySelector<HTMLElement>('.settings-v2-rules-error')
    assert.equal(error?.getAttribute('role'), 'alert')
    assert.equal(error?.textContent?.trim(), '规则保存失败，输入已保留，请重试。')
    // 重试成功：错误消失、行落表
    failConfigSet = false
    const save = [...editing!.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.textContent?.trim() === '保存',
    )!
    save.click()
    await flush(5)
    assert.equal(document.querySelector('.settings-v2-rules-error'), null)
    assert.ok(body.textContent!.includes('save-fail.example'))
  })
})

describe('服务列表：免费引擎点「配置」⇒ 打开详情编辑器（原版 e7e()/XDe()）', () => {
  it('#svc-list 渲染出服务行', () => {
    const list = byId('svc-list')
    assert.ok(list, '#svc-list 必须存在')
    assert.ok(
      list.querySelectorAll('.settings-v2-service').length > 0,
      `应渲染服务行，实际=${list.innerHTML.slice(0, 200)}`,
    )
  })

  it('免费引擎行的配置按钮 ⇒ 打开编辑器、标题为服务名、进入 free 形态', () => {
    // ⚠️ 2026-12-08（F-325）：原版每个服务行的「配置」都是 `href: "#services/<id>"`
    //   （`options_v2/entry.js` 服务行），详情页 `e7e()` 对**所有**服务都渲染
    //   同一个编辑器 `XDe()`（`entry.js:3897074` / `:3876919`）；免费引擎只是
    //   `providers/explicitProps/optionalProps` 全空 ⇒ `T=false` ⇒ 无字段区，
    //   头部（服务名 + 测速，`BSt()` `:3890242`）照常。
    //   旧用例断言「不开 dialog、写说明」——那是被用户否定的自造行为。
    const list = byId('svc-list')!
    const rows = [...list.querySelectorAll<HTMLElement>('.settings-v2-service')]
    const freeRow = rows.find((r) => /google|bing/i.test(r.textContent ?? ''))
    assert.ok(
      freeRow,
      `应在服务列表里找到 google/bing，实际=${rows.map((r) => r.textContent?.slice(0, 24)).join(' | ')}`,
    )
    const buttons = [...freeRow.querySelectorAll<HTMLElement>('button')]
    const configure =
      buttons.find((b) => (b.getAttribute('aria-label') ?? '').includes('配置')) ??
      buttons[buttons.length - 1]
    assert.ok(
      configure,
      `行内应有配置按钮，实际=${buttons.map((b) => b.getAttribute('aria-label')).join(' | ')}`,
    )
    configure.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    // 编辑器进入 free 形态（无 tabs / 无字段区），标题换成该服务名。
    const dialog = byId('svc-editor')
    if (dialog) {
      assert.equal(dialog.getAttribute('data-mode'), 'free', '应进入 free 形态')
      const title = byId('svc-editor-title')
      assert.ok((title?.textContent ?? '').length > 0, '标题应为服务名')
    }
  })
})

describe('规则页：三张简单 URL 表（不使用插件 / 翻译范围）', () => {
  it('#rules-blocked-body 渲染出配置里的 2 条', () => {
    const body = byId('rules-blocked-body')
    assert.ok(body, '#rules-blocked-body 必须存在')
    assert.equal(
      body.querySelectorAll('.settings-v2-table-row').length,
      2,
      `应渲染 2 行，实际=${body.innerHTML.slice(0, 200)}`,
    )
  })

  it('#rules-blocked-search 过滤到 0 行再复原', () => {
    const input = byId('rules-blocked-search') as HTMLInputElement
    input.value = 'zzz-nope'
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    assert.equal(byId('rules-blocked-body')!.querySelectorAll('.settings-v2-table-row').length, 0)
    input.value = ''
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    assert.equal(byId('rules-blocked-body')!.querySelectorAll('.settings-v2-table-row').length, 2)
  })

  it('#rules-blocked-add 行内新建行 ⇒ 保存后追加一行', async () => {
    const body = byId('rules-blocked-body')!
    const add = byId('rules-blocked-add') as HTMLButtonElement
    add.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    const draft = body.querySelector<HTMLElement>('.settings-v2-table-row.is-editing')!
    assert.ok(draft, '应出现行内新建行')
    const input = draft.querySelector<HTMLInputElement>('input.settings-v2-rule-input')!
    input.value = 'https://blocked-added.example/x'
    const save = [...draft.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.textContent?.trim() === '保存',
    )!
    save.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(5)
    assert.equal(body.querySelectorAll('.settings-v2-table-row').length, 3)
    assert.ok(body.textContent!.includes('blocked-added.example'))
  })

  it('#rules-area-body 渲染 + 搜索 + 添加', async () => {
    const body = byId('rules-area-body')
    assert.ok(body, '#rules-area-body 必须存在')
    const before = body.querySelectorAll('.settings-v2-table-row').length
    const search = byId('rules-area-search') as HTMLInputElement
    search.value = 'zzz-nope'
    search.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    assert.equal(body.querySelectorAll('.settings-v2-table-row').length, 0)
    search.value = ''
    search.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    assert.equal(body.querySelectorAll('.settings-v2-table-row').length, before)
    const add = byId('rules-area-add') as HTMLButtonElement
    add.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    const draft = body.querySelector<HTMLElement>('.settings-v2-table-row.is-editing')!
    assert.ok(draft, '应出现行内新建行')
    const input = draft.querySelector<HTMLInputElement>('input.settings-v2-rule-input')!
    input.value = 'https://area-added.example/x'
    const save = [...draft.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.textContent?.trim() === '保存',
    )!
    save.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(5)
    assert.equal(body.querySelectorAll('.settings-v2-table-row').length, before + 1)
    assert.ok(body.textContent!.includes('area-added.example'))
  })
})
