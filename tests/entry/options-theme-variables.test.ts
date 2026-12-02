/**
 * 设置页「自定义颜色和大小」（2026-11-25，F-079）。
 *
 * 原版逐字证据：
 * - 组件 `DNe({config})`（`options/entry.js:36540`）= 主题下拉 `PNe` + 译文预览
 *   + 「自定义颜色和大小」`y()`（:36654）+ 「设置字体」`qNe()` + 「预览全部样式」`LNe()`。
 * - `y()` 渲染 `details > summary(t("customTheme"))` + 每主题变量字段 +
 *   「恢复为默认颜色」链接（`t("resetToDefaultColor")`）。
 * - 变量表 = `VNe(theme)`（:37714）= `m1[theme]` + 公共 5 项。
 * - 取值顺序（:36680）：`pattern[name] || oX('theme-<主题>-<name>') || default`。
 * - 保存：`fo(..., 400)` 防抖后写 `config.translationThemePatterns[theme]`（:36550）。
 * - 重置（:36725）：保留 `zoom` / `spacingScale`，清掉其余颜色类变量。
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

/** 等过 400ms 防抖（原版 `fo(..., 400)`）。 */
async function waitDebounce(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 520))
  await flush(4)
}

// 原版 `ext()` 的每一行都是 `label.settings-v2-style-popover-row`
// （`options_v2/entry.js:134104-134180`）；此前用的是自造类名
// `.theme-var-row` + 右对齐 + 标签补冒号，v0.0.125 起按原版对齐。
function themeVarRows(): HTMLElement[] {
  return Array.from(
    document.querySelectorAll<HTMLElement>('#p-theme-vars .settings-v2-style-popover-row'),
  )
}

function rowByLabel(text: string): HTMLElement | undefined {
  return themeVarRows().find(
    (row) => (row.querySelector(':scope > span')?.textContent?.trim() ?? '') === text,
  )
}

function selectTheme(theme: string): void {
  const select = document.querySelector<HTMLSelectElement>('#p-theme')!
  select.value = theme
  select.dispatchEvent(new dom.window.Event('change'))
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

describe('设置页 · 颜色和字号', () => {
  it('存在「颜色和字号」弹出层与「恢复默认样式」按钮', () => {
    // ⚠️ 2026-11-29（D-033）：原先是 `<details>` 折叠块，
    // 原版 v1.35.4 modern 页是**底部按钮 + 弹出层**
    // （`options_v2/entry.js:134075-134130` 的 `ext()`）⇒ 改成弹出层。
    const panel = document.querySelector('#p-theme-vars-details')
    assert.ok(panel, '缺少 #p-theme-vars-details')
    assert.equal(panel.tagName.toLowerCase(), 'div')
    assert.ok(panel.classList.contains('settings-v2-style-popover'))
    // ⚠️ 2026-12-02：原版外观弹层**没有标题栏、没有关闭按钮**
    // （`ext()` 直接 `c(Ae, [], [字段行…, 恢复按钮])`，`entry.js:134075-134190`），
    // 外框类名是 `settings-v2-style-appearance-popover`
    // （`options-v2-webpage.css:288`，375px / padding 24 / radius 16）。
    assert.ok(panel.classList.contains('settings-v2-style-appearance-popover'))
    assert.equal(panel.querySelector('.settings-v2-style-popover-header'), null, '原版无标题栏')
    assert.equal(panel.querySelector('.settings-v2-style-popover-close'), null, '原版无关闭按钮')
    // 末尾按钮是 `settings-v2-style-reset`「恢复默认样式」
    //（`settingsV2.subtitle.resetStyle`，`entry.js:134178-134185`）
    const reset = document.querySelector('#p-theme-vars-reset')
    assert.ok(reset?.textContent?.includes('恢复默认样式'))
  })

  it('默认主题 none 只有公共 5 个字段；切到 underline 多出 borderColor', () => {
    assert.deepEqual(
      themeVarRows().map((row) => row.querySelector(':scope > span')?.textContent?.trim()),
      ['文字颜色', '字体粗细', '译文间距倍数', '字体缩放比例 (%)', '设置为斜体'],
    )
    selectTheme('underline')
    assert.deepEqual(
      themeVarRows().map((row) => row.querySelector(':scope > span')?.textContent?.trim()),
      ['文字颜色', '边框颜色', '字体粗细', '译文间距倍数', '字体缩放比例 (%)', '设置为斜体'],
    )
    // 颜色字段 = 文本框 + 取色器（原版 Ur 的 color 分支）
    const colorRow = rowByLabel('边框颜色')!
    assert.ok(colorRow.querySelector('input[type="text"]'))
    assert.ok(colorRow.querySelector('input[type="color"]'))
    // 数字字段带 min/max/step（原版 VNe 的 spacingScale）
    const spacing = rowByLabel('译文间距倍数')!.querySelector<HTMLInputElement>('input')!
    assert.equal(spacing.type, 'number')
    assert.equal(spacing.min, '0.5')
    assert.equal(spacing.max, '10')
    assert.equal(spacing.step, '0.1')
    // 布尔字段是 checkbox（原版 Ur 的 boolean 分支，走开关组件 R4）
    const boolInput =
      rowByLabel('设置为斜体')!.querySelector<HTMLInputElement>('input[type="checkbox"]')!
    assert.ok(boolInput)
    assert.equal(boolInput.getAttribute('role'), 'switch')
  })

  it('文字颜色的占位是「默认与原文相同」、取色器 fallback #333333', () => {
    // 原版 `MLe`（`options_v2/entry.js:134190-134215`）：textColor 的
    // `placeholder` 与 `fallback` 与主题专属颜色字段**不同** ——
    // 前者是「默认与原文相同」/#333333，后者是 #FFFFFF。
    const colorRow = rowByLabel('文字颜色')!
    const text = colorRow.querySelector<HTMLInputElement>('input[type="text"]')!
    const picker = colorRow.querySelector<HTMLInputElement>('input[type="color"]')!
    assert.equal(text.placeholder, '默认与原文相同')
    assert.equal(picker.value, '#333333')
  })

  it('改一个颜色 ⇒ 400ms 防抖后写入 config.translationThemePatterns', async () => {
    sent.length = 0
    const input = rowByLabel('边框颜色')!.querySelector<HTMLInputElement>('input[type="text"]')!
    input.value = '#123456'
    input.dispatchEvent(new dom.window.Event('input'))
    await waitDebounce()
    const set = sent.find((msg) => msg.type === 'config:set')
    assert.ok(set, '没有发出 config:set')
    const patterns = (set.payload?.patch as Record<string, unknown>).translationThemePatterns as
      Record<string, Record<string, unknown>> | undefined
    assert.equal(patterns?.underline?.borderColor, '#123456')
  })

  it('「恢复默认样式」清掉颜色但保留 zoom / spacingScale（原版 :36725）', async () => {
    // 先写 zoom / spacingScale
    sent.length = 0
    const zoom = rowByLabel('字体缩放比例 (%)')!.querySelector<HTMLInputElement>('input')!
    zoom.value = '120'
    zoom.dispatchEvent(new dom.window.Event('input'))
    await waitDebounce()
    const reset = document.querySelector<HTMLAnchorElement>('#p-theme-vars-reset')!
    reset.dispatchEvent(new dom.window.Event('click', { cancelable: true }))
    await waitDebounce()
    const set = sent.filter((msg) => msg.type === 'config:set').pop()
    const patterns = (set?.payload?.patch as Record<string, unknown>).translationThemePatterns as
      Record<string, Record<string, unknown>> | undefined
    assert.equal(patterns?.underline?.borderColor, undefined)
    assert.equal(patterns?.underline?.zoom, 120)
    // 字段回到 CSS 默认值（underline 的 borderColor 默认 #72ece9）
    assert.equal(
      rowByLabel('边框颜色')!.querySelector<HTMLInputElement>('input[type="text"]')!.value,
      '',
    )
  })
})
