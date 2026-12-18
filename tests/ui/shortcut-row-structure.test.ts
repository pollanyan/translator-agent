/**
 * 快捷键页的行结构与原版 v1.36.5 一致（F-358）。
 *
 * ## 发现的经过
 *
 * 逐页对账（`tools/audit-options-vs-original.mjs`）时发现快捷键页的
 * 「翻译当前网页」行与原版有 3 处结构差异（真机 dump 两侧对比）：
 *
 * | # | 原版 | 我方（修前） |
 * |:--|:--|:--|
 * | 1 | copy 是**裸 `<div>`**（`copyCls=""`，内含 `h3` + `p`） | `<span class="settings-v2-form-copy">` |
 * | 2 | `<p>` 内含「此快捷键必须在**按钮**页面中更改。」 | `<p>` 只有「开启或关闭网页翻译。」 |
 * | 3 | 「按住按键翻译」行**无** `data-settings-target` | 多标了 `shortcuts.hover-hold` |
 *
 * ## 根因
 *
 * ① copy 的标签/类名此前统一产出 `<span class="settings-v2-form-copy">`
 *    —— 原版**每页用不同的 copy 形态**（快捷键页 = 裸 div；
 *    「按住按键翻译」= `<span class="settings-v2-shortcut-copy">`；
 *    其它页 = `<span>` + 各自 copy 类）。
 *
 * ② 「此快捷键必须在…页面中更改。」被 `applyI18n()` 抹掉 ——
 *    `applyI18n` 对带 `data-i18n` 的节点执行 `element.textContent = message`
 *    ⇒ 追加在 `<p>` 里的 button 被整段替换。
 *    原版的 `<p>` **没有** `data-i18n`（文案是拼出来的）
 *    ⇒ 修法：`<p>` 摘掉 `data-i18n`，尾巴三段各自带自己的 i18n 键。
 *
 * ③ `shortcuts.hover-hold` 是**我方内部标记**（判定行形态用），
 *    却被挂在 `data-settings-target` 上 ⇒ 会被原版语义的搜索定位误命中。
 */

import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { afterEach, beforeEach, describe, it } from 'node:test'

import { buildGeneralSections, modernizeRow } from '../../src/ui/options-modern/general-layout.ts'

let dom: JSDOM

beforeEach(() => {
  dom = new JSDOM('<!doctype html><html><body></body></html>')
  const g = globalThis as unknown as Record<string, unknown>
  g.document = dom.window.document
  g.window = dom.window
  g.Element = dom.window.Element
  g.HTMLElement = dom.window.HTMLElement
  g.Node = dom.window.Node
  g.HTMLInputElement = dom.window.HTMLInputElement
  g.HTMLSelectElement = dom.window.HTMLSelectElement
  g.HTMLTextAreaElement = dom.window.HTMLTextAreaElement
  g.HTMLButtonElement = dom.window.HTMLButtonElement
  g.Event = dom.window.Event
  g.CustomEvent = dom.window.CustomEvent
  g.getComputedStyle = dom.window.getComputedStyle
  // `settings-select.ts` 的 `createSettingsSelect` 会用 `MutationObserver`
  // 监听 `<select>` 的变化（自绘下拉与原生选择器的同步载体）。
  g.MutationObserver = dom.window.MutationObserver
})

afterEach(() => {
  dom.window.close()
})

/** 造一行「浏览器管理的快捷键」（原版 `e.native` 形态）。 */
function makeNativeShortcutRow(): HTMLElement {
  document.body.innerHTML = `
    <div
      class="row"
      data-settings-target="shortcuts.command.toggleTranslatePage"
      data-v2-managed-hint="1"
    >
      <label for="k-toggle-page" data-i18n="ui_08fd6352">翻译当前网页</label>
      <div class="field"><input type="text" id="k-toggle-page" readonly /></div>
      <div class="hint" data-i18n="ui_23354503">
        开启或关闭网页翻译。<span data-i18n="ui_45108433">此快捷键必须在</span
        ><button
          type="button"
          class="settings-v2-shortcut-browser-link"
          data-shortcuts-link
          data-i18n="ui_bc2d64ac"
        >浏览器扩展快捷键</button
        ><span data-i18n="ui_7a6197dd">页面中更改。</span>
      </div>
    </div>`
  return document.querySelector('.row') as HTMLElement
}

describe('快捷键页行结构对齐原版（F-358）', () => {
  it('快捷键行的 copy 是裸 <div>，内含 h3 + p', () => {
    const row = makeNativeShortcutRow()
    const modern = modernizeRow(row, 'settings-v2-shortcut-row')
    const copy = modern.firstElementChild as HTMLElement

    assert.equal(copy.tagName, 'DIV', `copy 标签应为 DIV（原版真机），实测 ${copy.tagName}`)
    assert.equal(copy.className, '', `copy 不应带类名（原版 copyCls=""），实测 "${copy.className}"`)
    assert.equal(copy.querySelector('h3')?.getAttribute('data-i18n'), 'ui_08fd6352')
    assert.ok(copy.querySelector('p'), '描述应是 <p>（原版 h3 + p）')
    assert.equal(modern.getAttribute('tabindex'), '-1', '快捷键行带 tabindex=-1（原版可定位节点）')
  })

  it('「此快捷键必须在…页面中更改。」的尾巴保留在 <p> 里（含 button）', () => {
    const row = makeNativeShortcutRow()
    const modern = modernizeRow(row, 'settings-v2-shortcut-row')
    const para = modern.querySelector('p') as HTMLElement

    assert.ok(
      para.querySelector('button.settings-v2-shortcut-browser-link'),
      '尾巴里的「浏览器扩展快捷键」按钮必须在（原文案被 applyI18n 抹掉过）',
    )
    // ⚠️ 单测环境没有 chrome.i18n ⇒ `t()` 回落成**键名**，
    //   所以正文断言接受「文案」或「键名」两种形态；
    //   真正要守住的是**节点结构与 i18n 键**（下面的用例）。
    assert.match(para.textContent ?? '', /此快捷键必须在|ui_45108433/)
    assert.match(para.textContent ?? '', /页面中更改。|ui_7a6197dd/)
  })

  it('<p> 不带 data-i18n —— 否则 applyI18n 会把尾巴整段替换掉', () => {
    const row = makeNativeShortcutRow()
    const modern = modernizeRow(row, 'settings-v2-shortcut-row')
    const para = modern.querySelector('p') as HTMLElement

    assert.equal(
      para.getAttribute('data-i18n'),
      null,
      '<p> 必须摘掉 data-i18n（原版的 <p> 也没有）',
    )
    // 尾巴三段各自带键 ⇒ applyI18n 只替换各段文本，不动 <button> 结构
    const keyed = [...para.querySelectorAll('[data-i18n]')].map((el) =>
      el.getAttribute('data-i18n'),
    )
    assert.ok(keyed.includes('ui_45108433'), '「此快捷键必须在」应有自己的 i18n 键')
    assert.ok(keyed.includes('ui_bc2d64ac'), '按钮应有 i18n 键')
    assert.ok(keyed.includes('ui_7a6197dd'), '「页面中更改。」应有自己的 i18n 键')
  })

  it('浏览器托管行的按钮有非空文案（t 回退也不会是空串）', () => {
    const row = makeNativeShortcutRow()
    const modern = modernizeRow(row, 'settings-v2-shortcut-row')
    const button = modern.querySelector(
      'button.settings-v2-shortcut-browser-link',
    ) as HTMLButtonElement
    assert.ok(button, '链接按钮必须在')
    assert.ok(
      (button.textContent ?? '').trim().length > 0,
      '按钮文案不能为空（否则真机上鼠标悬停区域只有 2px、用户看不到入口）',
    )
    assert.equal(button.getAttribute('data-i18n'), 'ui_bc2d64ac')
  })

  it('录制型快捷键行包一层 .shortcut-recorder（input + 清空按钮 + 占位/aria）', () => {
    document.body.innerHTML = `
      <div class="row" data-settings-target="shortcuts.command.toggleTranslationMask">
        <label for="k-mask" data-i18n="ui_7873cd68">切换当前页面译文为模糊效果（学习模式）</label>
        <div class="field"><input type="text" id="k-mask" readonly /></div>
      </div>`
    const row = document.querySelector('.row') as HTMLElement
    const modern = modernizeRow(row, 'settings-v2-shortcut-row')
    const recorder = modern.querySelector(':scope > .shortcut-recorder') as HTMLElement | null
    assert.ok(recorder, '录制型行右侧应是 div.shortcut-recorder')
    const input = recorder.querySelector('input.shortcut-recorder__input') as HTMLInputElement
    const clear = recorder.querySelector('button.shortcut-recorder__clear') as HTMLButtonElement
    assert.ok(input, '录制器里必须有 input.shortcut-recorder__input')
    assert.equal(input.readOnly, true, '原版录制输入框是 readonly（点击录制而不是直接打字）')
    assert.equal(input.getAttribute('data-i18n-placeholder'), 'ui_cfbadd30')
    assert.equal(input.getAttribute('data-i18n-aria-label'), 'ui_d34afeeb')
    assert.ok(clear, '录制器里必须有清空按钮')
    assert.equal(clear.type, 'button')
    assert.equal(clear.getAttribute('data-i18n-title'), 'ui_3755f56f')
    assert.equal(clear.getAttribute('data-i18n-aria-label'), 'ui_3755f56f')
    assert.ok(clear.querySelector('svg path'), '清空按钮内应有 14×14 圆形叉图标')
    assert.equal(clear.disabled, true, '空值时清空按钮禁用（原版 disabled ⇒ visibility:hidden）')
  })

  it('「按住按键翻译」行用 shortcut-setting 形态：span copy + shortcut-copy 类', () => {
    document.body.innerHTML = `
      <div class="settings-v2-shortcut-setting" data-v2-hold-setting="1">
        <span class="settings-v2-shortcut-copy">
          <strong>按住按键翻译</strong>
          <small>按住时翻译鼠标所在段落。</small>
        </span>
        <select id="mh-trigger-shortcut"></select>
      </div>`
    const row = document.querySelector('.settings-v2-shortcut-setting') as HTMLElement
    const modern = modernizeRow(row, 'settings-v2-shortcut-setting')
    const copy = modern.firstElementChild as HTMLElement

    assert.equal(copy.tagName, 'SPAN', `copy 标签应为 SPAN，实测 ${copy.tagName}`)
    assert.equal(copy.className, 'settings-v2-shortcut-copy')
    assert.equal(copy.querySelector('strong')?.textContent, '按住按键翻译')
    assert.equal(copy.querySelector('small')?.textContent, '按住时翻译鼠标所在段落。')
    assert.equal(
      modern.hasAttribute('tabindex'),
      false,
      '「按住按键翻译」行原版无 tabindex（无 data-settings-target，不参与搜索聚焦）',
    )
  })

  it('内部标记 data-v2-hold-setting 在重建后保留（否则退化成 shortcut-row）', () => {
    document.body.innerHTML = `
      <div class="settings-v2-shortcut-setting" data-v2-hold-setting="1">
        <span class="settings-v2-shortcut-copy">
          <strong>按住按键翻译</strong>
          <small>按住时翻译鼠标所在段落。</small>
        </span>
      </div>`
    const row = document.querySelector('.settings-v2-shortcut-setting') as HTMLElement
    const modern = modernizeRow(row, 'settings-v2-shortcut-setting')

    assert.equal(modern.dataset.v2HoldSetting, '1', '内部标记必须搬到新行上')
  })

  it('非快捷键页的 copy 仍是 <span>（不能被全局改成 div）', () => {
    document.body.innerHTML = `
      <div class="row" data-settings-target="general.target-language">
        <label data-i18n="ui_08fd6352">目标语言</label>
        <div class="field"><select id="x"></select></div>
      </div>`
    const row = document.querySelector('.row') as HTMLElement
    const modern = modernizeRow(row, 'settings-v2-general-row')
    const copy = modern.firstElementChild as HTMLElement

    assert.equal(copy.tagName, 'SPAN', `一般行的 copy 仍应是 SPAN，实测 ${copy.tagName}`)
    // ⚠️ 传了 `rowClass` ⇒ 走「有 rowClass ⇒ form-copy」分支（既有语义，
    //   不是本次改动）；首跑（不传 rowClass）才是 `general-copy`。
    assert.equal(copy.className, 'settings-v2-form-copy')
  })

  it('「按住按键翻译」行的 select 不被 modernizeRow 提前包装（选项要等设置加载完）', () => {
    document.body.innerHTML = `
      <div class="settings-v2-shortcut-setting" data-v2-hold-setting="1">
        <span class="settings-v2-shortcut-copy">
          <strong>按住按键翻译</strong>
          <small>按住时翻译鼠标所在段落。</small>
        </span>
        <select id="mh-trigger-shortcut"></select>
      </div>`
    const row = document.querySelector('.settings-v2-shortcut-setting') as HTMLElement
    const modern = modernizeRow(row, 'settings-v2-shortcut-setting')
    const select = modern.querySelector('#mh-trigger-shortcut') as HTMLSelectElement

    assert.ok(select, 'select 必须被搬进新行（否则 row.remove() 会把它一起删掉）')
    assert.equal(
      select.dataset.settingsSelectCarrier,
      undefined,
      '不能在这里包装 —— 选项还没填，早包装会得到空 items',
    )
    assert.equal(select.hidden, false, '包装之前不能隐藏')
  })
})

describe('基本设置 panel 不得泄漏到其它路由（F-359）', () => {
  it('新建的 webpage-page panel 默认 hidden（否则 display:contents 会让它泄漏）', () => {
    // ⚠️ 复现路径：`buildGeneralSections()` 每次都新建
    //   `div.settings-v2-panel.settings-v2-webpage-page`（F-150：外层 panel
    //   是 `display: contents !important`）⇒ 若它**从未被 hidden**，
    //   它的 7 张「基本设置」卡会直接参与页面顶层布局
    //   ⇒ 切到「快捷键」页也能看到「通用偏好 / 阅读方式 / 译文样式」。
    //   `activate()` 只在**切换路由时**按 `data-section` 显隐
    //   ⇒ 新建时必须给 `hidden = true` 的初值。
    document.body.innerHTML = `
      <div class="settings-v2-panel" data-section="general">
        <section class="card section" id="mt-general">
          <div class="card-body">
            <div class="section" data-v2-card="general.preference">
              <div class="row" data-v2-number="1">
                <strong>目标语言</strong>
                <small>描述</small>
                <input type="number" value="1" />
              </div>
            </div>
          </div>
        </section>
      </div>`
    const section = document.getElementById('mt-general') as HTMLElement

    buildGeneralSections(section, null, {
      readingMode: 'dual',
      translationArea: 'main',
      onReadingModeChange: () => {},
      onAreaChange: () => {},
    })

    const webpagePage = document.querySelector(
      '.settings-v2-basic-page > .settings-v2-webpage-page',
    ) as HTMLElement
    assert.ok(webpagePage, 'webpage-page panel 必须存在')
    assert.equal(
      webpagePage.hidden,
      true,
      '新建的 webpage-page panel 必须默认 hidden（否则切到别的路由会泄漏基本设置的卡）',
    )
  })
})
