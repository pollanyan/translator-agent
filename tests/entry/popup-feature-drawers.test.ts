/**
 * popup 功能抽屉（悬停翻译设置 / 划词翻译设置）+ AI 专家禁用行。
 *
 * 用户 2026-11-29 报告（4 项）：
 * 1. AI 专家右边显示「开发中」—— 原版没有这个徽标；
 * 2. 「鼠标悬停 / 划词翻译」原版是**弹出配置抽屉**，不是直接执行；
 * 3. 「更多功能」抽屉有空白行 / 底部按钮不居中；
 * 4. 简洁模式应先弹窗选功能（已由 popup-simple-mode.test.ts 覆盖）。
 *
 * 原版证据（`recovery-v1.35.4-unpack/wakaru-unpack/popup/popup.js`）：
 * - `XB()` `:98821-98852`：两个按钮的 onClick 都是 `d(true)` / `p(true)` ⇒ 开抽屉；
 * - `QB()` `:97935`（悬停）/ `r1()` `:98366`（划词）：`jr()` 抽屉外壳 `:83443`；
 * - `$f` 的 AI 专家分支 `:97533-97558`：无专家时 `disabled: true` + 一项「通用」
 *   + `hr` 的 `clickOnly` tooltip（`qB()` `:97797` 给出文案键）；
 * - `Fm()` 的更多抽屉 `:99997`：单按钮时挂 `drawer-footer-actions-single`。
 */

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>
const configValue: Record<string, unknown> = {
  popupMode: 'full',
  translationService: 'bing',
  generalRule: {
    mouseHoverHoldKey: 'Off',
    mouseHoverPreferenceKey: 'Ctrl',
    mouseHoverEffect: 'translateRestore',
    selectionTranslation: { enable: false, triggerMode: 'mini' },
  },
}
const sent: { type: string; payload?: Record<string, unknown> }[] = []

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  sent.push(msg)
  switch (msg.type) {
    case 'config:get':
      return { ok: true, data: { value: configValue } }
    case 'config:set':
      return { ok: true, data: { value: msg.payload?.patch } }
    case 'services:list':
      return { ok: true, data: { services: [{ id: 'bing', name: '微软翻译', group: 'free' }] } }
    case 'status:query':
      return {
        ok: true,
        data: {
          translated: false,
          mode: 'dual',
          translatedCount: 0,
          running: false,
          contentReady: true,
        },
      }
    case 'rule:match':
      return { ok: true, data: { total: 0, matched: [], translationMode: null } }
    default:
      return { ok: true, data: {} }
  }
}

before(async () => {
  installed = installChromeMock({
    tabs: [{ id: 1, url: 'https://example.com/article' }],
    sendMessage: respond,
  })
  dom = installDom('popup.html')
  await import('../../src/ui/popup/index.ts')
  await flush(10)
})

after(() => {
  dom.restore()
  installed.restore()
})

const visibleDrawer = (): HTMLElement | null =>
  document.querySelector<HTMLElement>('.drawer-overlay.drawer-visible')

describe('功能按钮：点击弹出配置抽屉（原版不是直接执行）', () => {
  it('点「鼠标悬停」⇒ 开悬停翻译设置抽屉，且不发 interactive:action', async () => {
    sent.length = 0
    document.querySelector<HTMLButtonElement>('#hover-translate')!.click()
    await flush(4)
    // 原版 `XB()` 的 onClick 只有 `l("hover"); d(true)`（埋点 + 开抽屉），无翻译动作。
    assert.equal(
      sent.filter((m) => m.type === 'interactive:action').length,
      0,
      '不应直接执行翻译动作',
    )
    const overlay = visibleDrawer()
    assert.ok(overlay, '应出现可见抽屉')
    assert.equal(overlay!.hidden, false)
    assert.match(overlay!.querySelector('.drawer-title')?.textContent ?? '', /悬停翻译设置/)
  })

  it('悬停抽屉的结构照抄原版（卡片 / 分隔线 / demo / 两个选择器 / footer）', () => {
    const overlay = visibleDrawer()!
    assert.ok(overlay.querySelector('.popup-drawer-container'))
    assert.ok(overlay.querySelector('.popup-drawer-card'))
    assert.ok(overlay.querySelector('.popup-drawer-card-header'))
    assert.ok(overlay.querySelector('.popup-drawer-card-title'))
    assert.ok(overlay.querySelector('.popup-drawer-card-divider'))
    assert.ok(overlay.querySelector('.popup-drawer-demo-region-min'))
    const triggers = overlay.querySelectorAll('.popup-drawer-trigger')
    assert.equal(triggers.length, 2, '应有「触发方式」+「触发效果」两个选择器')
    assert.match(overlay.querySelector('.drawer-footer-text')?.textContent ?? '', /自定义快捷键/)
  })

  it('触发方式选项 = 原版 `ao` 去掉 Off（且 demo keycap 不带 "+"）', () => {
    const overlay = visibleDrawer()!
    const options = [...overlay.querySelectorAll('.popup-drawer-trigger-option')].map((n) =>
      (n.textContent ?? '').trim(),
    )
    assert.ok(options.includes('+ Ctrl'))
    assert.ok(options.includes('直接翻译该段'))
    assert.ok(!options.includes('不做任何事情'), '不应出现 Off 选项')
    // keycap 用 `C()`（不带 `+`），下拉选项用 `x()`（带 `+`）—— 原版两个函数。
    assert.equal(overlay.querySelector('.popup-drawer-demo-keycap-text')?.textContent, 'Ctrl')
  })

  it('切换触发方式 ⇒ 写 generalRule.mouseHoverPreferenceKey', async () => {
    sent.length = 0
    const overlay = visibleDrawer()!
    const target = [
      ...overlay.querySelectorAll<HTMLButtonElement>('.popup-drawer-trigger-option'),
    ].find((n) => (n.textContent ?? '').trim() === '+ Shift')
    assert.ok(target, '缺少 + Shift 选项')
    target!.click()
    await flush(6)
    const set = sent.find((m) => m.type === 'config:set')
    assert.ok(set)
    const rule = (set!.payload?.patch as Record<string, unknown>)?.generalRule as Record<
      string,
      unknown
    >
    assert.equal(rule?.mouseHoverPreferenceKey, 'Shift')
  })

  it('关掉抽屉后点「划词翻译」⇒ 开划词抽屉', async () => {
    visibleDrawer()?.querySelector<HTMLButtonElement>('.drawer-close')?.click()
    await flush(4)
    document.querySelector<HTMLButtonElement>('#selection-translate')!.click()
    await flush(4)
    const overlay = visibleDrawer()
    assert.ok(overlay)
    assert.match(overlay!.querySelector('.drawer-title')?.textContent ?? '', /划词翻译/)
    assert.equal(
      overlay!.querySelector('.drawer-body')?.className.includes('drawer-body-selection'),
      true,
    )
  })

  it('划词触发方式含原版 3 个语义项 + Ctrl/Alt/Shift 三个快捷键', () => {
    const overlay = visibleDrawer()!
    const options = [...overlay.querySelectorAll('.popup-drawer-trigger-option')].map((n) =>
      (n.textContent ?? '').trim(),
    )
    for (const expected of ['直接触发', '显示图标', '显示小圆点', '+ Ctrl', '+ Alt', '+ Shift']) {
      assert.ok(options.includes(expected), `缺少选项 ${expected}`)
    }
    // demo 结果文案是原版 `translateSelectedContent`（「翻译选中内容」）。
    assert.match(
      overlay.querySelector('.popup-drawer-demo-result-ellipsis')?.textContent ?? '',
      /翻译选中内容/,
    )
  })

  it('划词开关 ⇒ 写 selectionTranslation.enable', async () => {
    sent.length = 0
    const checkbox = visibleDrawer()!.querySelector<HTMLInputElement>(
      '.popup-drawer-card-header input[role="switch"]',
    )!
    checkbox.checked = true
    checkbox.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(6)
    const set = sent.find((m) => m.type === 'config:set')
    assert.ok(set)
    const rule = (set!.payload?.patch as Record<string, unknown>)?.generalRule as Record<
      string,
      unknown
    >
    assert.equal((rule?.selectionTranslation as Record<string, unknown>)?.enable, true)
  })
})

describe('AI 专家：原版的禁用形态（不是「开发中」徽标）', () => {
  it('没有 dev-badge，行是禁用态', () => {
    assert.equal(document.querySelector('.dev-badge'), null, '原版没有「开发中」徽标')
    const row = document.querySelector('#assistant-row')
    assert.ok(row)
    assert.ok(row!.classList.contains('is-disabled'))
  })

  it('下拉只有一项「通用」且 disabled', () => {
    const select = document.querySelector<HTMLSelectElement>('#assistant')!
    assert.equal(select.disabled, true)
    assert.deepEqual(
      [...select.options].map((o) => (o.textContent ?? '').trim()),
      ['通用'],
    )
  })

  it('点击 ⇒ 弹出原版那句 tooltip（非 AI 翻译服务的说明）', async () => {
    const anchor = () =>
      document.querySelector('#assistant-row [role="tooltip"]')?.parentElement ?? null
    assert.equal(anchor()?.hidden, true, '默认隐藏')
    document.querySelector<HTMLElement>('#assistant-row')!.click()
    await flush(2)
    assert.equal(anchor()?.hidden, false, '点击后显示')
    assert.match(
      document.querySelector('#assistant-row [role="tooltip"]')?.textContent ?? '',
      /此功能不支持在非 AI 翻译服务中使用/,
    )
  })
})

describe('更多功能抽屉：空白行与 footer', () => {
  it('页面语言未知时「总是翻译 {语言}」整行必须真正隐藏（CSS 由 [hidden] 兜底）', () => {
    const row = document.querySelector<HTMLElement>('#always-translate-lang-row')
    assert.ok(row, '缺少该行')
    // 结构断言：`hidden` 属性必须在（CSS `[hidden] { display:none }` 是浏览器侧验证项）。
    assert.equal(row!.hasAttribute('hidden'), true)
  })

  it('底部不再有「自定义网站设置」按钮（与主区功能重复，用户要求删除）', () => {
    assert.equal(document.querySelector('#custom-site-settings'), null)
    assert.equal(document.querySelector('.drawer-footer-actions'), null)
  })
})

describe('更多功能抽屉：矮视口不能在底部裁掉动作按钮（2026-12-13 用户报告）', () => {
  it('.drawer-body 必须可收缩并滚动（复刻原版 `flex:1 / min-height:0`）', () => {
    // 原版 `popup.js:2241-2246`：`.drawer-body { padding:16px 20px;
    // overflow-y:auto; min-height:0; flex:1 }`。
    // 缺 `min-height:0` 时 flex 子项的最小高度 = 内容高度 ⇒ 抽屉超出 popup
    // 视口的部分会被浏览器裁掉，而不是滚动（用户看到「AI 术语库设置」按钮消失）。
    const css = readFileSync(new URL('../../src/styles/common.css', import.meta.url), 'utf8')
    const start = css.indexOf('.drawer-body {')
    assert.ok(start >= 0, '缺少 .drawer-body 规则')
    const block = css.slice(start, css.indexOf('}', start))
    assert.ok(block.includes('flex: 1 1 auto'), '.drawer-body 必须是可伸缩的 flex 子项')
    assert.ok(block.includes('min-height: 0'), '.drawer-body 必须允许收缩（否则内容被裁）')
    assert.ok(block.includes('overflow-y: auto'), '.drawer-body 必须能纵向滚动兜底')
  })
})
