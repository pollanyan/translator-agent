/**
 * **设置页配置项对齐原版**的覆盖（2026-11-27 · ALIGNMENT F-093）。
 *
 * 用户要求：「各个配置页的配置项差异还是明显的，建议新插件配置项向原插件对齐，
 * 除非新插件明确去除或按新方式实现的」。
 *
 * 本文件断言：
 * ① **补齐的配置项在场**（界面控件存在 + 写进正确的配置字段 + 出厂默认值一致）；
 * ② **条件显示行按条件显隐**（原版有条件行，我们不能永远显示）；
 * ③ **已对齐的项没被改坏**（原有控件仍在）。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'
import { userSettingsSchema } from '../../src/shared/schema/user-settings.ts'

let installed: Installed
let dom: ReturnType<typeof installEnv>

/** 每次 `config:set` 的 patch。 */
const sentPatches: Record<string, unknown>[] = []

function installEnv() {
  return installDom('options.html')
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
                generalRule: { translationTheme: 'none' },
                glossaries: [],
                translationLanguagePairs: [],
                translationService: 'bing',
                hiddenServices: [],
                loadingTheme: 'spinner',
              },
            },
          }
        case 'config:set':
          sentPatches.push((msg.payload?.patch ?? {}) as Record<string, unknown>)
          return { ok: true, data: { value: {} } }
        case 'services:list':
          // 场景服务下拉（悬停翻译 / 划词翻译）要拿到已配置服务。
          return {
            ok: true,
            data: { services: [{ id: 'bing', name: '微软翻译', group: 'free' }] },
          }
        case 'ai-settings:get':
          return { ok: true, data: { settings: { enableAiContext: false } } }
        case 'service-ai-settings:get':
          return { ok: true, data: { enableAiContext: false, value: {}, defaults: {} } }
        case 'service-ai-settings:set':
          return { ok: true, data: { serviceId: msg.payload?.serviceId } }
        default:
          return { ok: true, data: {} }
      }
    },
  })
  dom = installEnv()
  await import('../../src/ui/options/index.ts')
  await flush(10)
})

after(() => {
  dom.restore()
  installed.restore()
})

describe('补齐的配置项：出厂默认值与原版一致', () => {
  const defaults = userSettingsSchema.parse({})

  it('插件外观（settingsPageTheme）出厂 = auto', () => {
    assert.equal(defaults.settingsPageTheme, 'auto')
  })

  it('翻译启动方式（translationStartMode）出厂 = dynamic', () => {
    assert.equal(defaults.translationStartMode, 'dynamic')
  })

  it('手动翻译后的站内自动翻译时长（tempTranslateDomainMinutes）出厂 = 0', () => {
    assert.equal(defaults.tempTranslateDomainMinutes, 0)
  })

  it('悬停翻译触发键出厂 = Off（原版默认关闭）', () => {
    // ⚠️ **2026-11-28**：原版**没有**独立的「启用悬停翻译」开关
    // （`grep -rn "mouseHoverEnable" recovery-v1.35.4-unpack/wakaru-unpack/`
    //  零命中）⇒ 禁用由**触发键**表达：`mouseHoverHoldKey === "Off"`
    // （判定式 `k8e()`，`options_v2/entry.js:115773-115784`）。
    assert.equal(defaults.generalRule.mouseHoverHoldKey, 'Off')
  })

  it('自定义鼠标悬停快捷键（mouseHoverCustomKey）出厂 = 空串', () => {
    assert.equal(defaults.generalRule.mouseHoverCustomKey, '')
  })

  it('划词图标（iconStyle）出厂 = mini', () => {
    assert.equal(defaults.generalRule.selectionTranslation.iconStyle, 'mini')
  })

  it('学习模式 = translationTheme 为 mask（出厂 none）', () => {
    assert.equal(defaults.generalRule.translationTheme, 'none')
  })
})

describe('补齐的配置项：界面控件在场', () => {
  it('基本设置：插件外观 + 学习模式', () => {
    assert.ok(document.getElementById('s-theme-mode'), '应有插件外观下拉')
    assert.ok(document.getElementById('s-learning-mode'), '应有学习模式开关')
  })

  it('鼠标悬停：触发键 / 触发效果 / 长按延迟 / 自定义快捷键 / 翻译服务', () => {
    // ⚠️ 2026-12-03（F-150）：旧结论「原版无启用开关」**作废** ——
    //   原版悬停页首段就是 `hover-enable-card`：
    //   `c(wo,{type:'checkbox',role:'switch',checked:enabled,onChange:M})`
    //   （`entry.js:138434`），`M()` → `I8e()`（`:138404`）写
    //   `mouseHoverHoldKey = on ? mouseHoverPreferenceKey : "Off"`。
    //   ⇒ 开关与触发键是同一状态的两个视图。
    assert.ok(
      document.getElementById('mh-enable'),
      '应有「启用悬停翻译」开关（原版 hover-enable-card）',
    )
    assert.ok(document.getElementById('mh-trigger'), '应有悬停翻译触发键')
    assert.ok(document.getElementById('mh-effect'), '应有触发效果')
    assert.ok(document.getElementById('mh-delay'), '应有鼠标长按延迟')
    assert.ok(document.getElementById('mh-custom-key'), '应有自定义快捷键')
    assert.ok(document.getElementById('mh-service'), '应有翻译服务下拉')
  })

  it('划词翻译：划词图标 + 自动朗读', () => {
    assert.ok(document.getElementById('sel-icon-style'), '应有划词图标下拉')
    assert.ok(document.getElementById('sel-auto-read'), '应有自动朗读开关')
  })

  it('进阶设置：站内自动翻译时长 + 立即翻译到页尾', () => {
    assert.ok(document.getElementById('ad-temp-domain'), '应有站内自动翻译时长下拉')
    assert.ok(document.getElementById('ad-start-mode'), '应有立即翻译到页尾开关')
  })

  it('无保存按钮（原版 v2 改即存）', () => {
    // ⚠️ 2026-12-05（F-184）：真机实测**原版 v1.35.4 没有任何保存按钮**
    // （`.actions` = 0、含「保存」文案的 button = 0）。改即存。
    // 我方此前有一个「保存通用设置」块（54px），属于自造结构，
    // 会让「高级选项」卡高 403 而非原版的 486（差额另含未实现的 OneAIFW 组件）。
    // ⇒ 已删除，这里改为断言「确实没有」。
    assert.equal(document.getElementById('save'), null, '原版无保存按钮，不应自造')
    assert.equal(document.querySelector('#ad-save'), null, '也不应有第二个')
  })
})

describe('已对齐的项没被改坏', () => {
  it('基本设置的关键控件仍在', () => {
    for (const id of [
      's-target',
      // ⚠️ 原版 v1.35.4「基本设置」**没有**默认服务下拉（服务归属 = 翻译服务页
      //   的场景分配，`services.webpage` 等）⇒ `#s-service` 已按原版删除。
      's-interface-language',
      's-mode',
      's-position',
      's-area',
      's-same-lang',
      'p-theme',
      'p-font-custom',
    ]) {
      assert.ok(document.getElementById(id), `${id} 不应丢失`)
    }
  })

  it('划词 / 悬停 / 快捷键 / 进阶的原有控件仍在', () => {
    for (const id of [
      'sel-enable',
      'sel-trigger',
      'sel-icon-mode',
      'sel-same-lang',
      'mh-trigger',
      'mh-effect',
      'k-toggle-page',
      'k-toggle-only',
      'ad-min-count',
      'ad-line-break',
      'ad-site-auto',
      'ad-context-menu',
      'p-loading',
    ]) {
      assert.ok(document.getElementById(id), `${id} 不应丢失`)
    }
  })
})

describe('条件显示行：按原版条件显隐', () => {
  it('悬停：长按延迟只在触发键 = 长按左键时出现', () => {
    const trigger = document.getElementById('mh-trigger') as HTMLSelectElement
    const row = document.getElementById('mh-delay-row') as HTMLElement
    trigger.value = 'MouseHoldKeyPressHold'
    trigger.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    assert.equal(row.hidden, false, '选长按左键时应出现')
    trigger.value = 'Ctrl'
    trigger.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    assert.equal(row.hidden, true, '改为 Ctrl 时应隐藏')
    // 选「不做任何事情」时 displayedKey 回落到 preferenceKey（此时 Ctrl）⇒ 仍隐藏
    trigger.value = 'Off'
    trigger.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    assert.equal(row.hidden, true, '选「不做任何事情」时应隐藏')
  })

  it('悬停：自定义快捷键只在触发键 = Other 时出现', () => {
    const trigger = document.getElementById('mh-trigger') as HTMLSelectElement
    const row = document.getElementById('mh-custom-row') as HTMLElement
    trigger.value = 'Other'
    trigger.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    assert.equal(row.hidden, false, '选自定义时应出现')
    trigger.value = 'Ctrl'
    trigger.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    assert.equal(row.hidden, true, '选 Ctrl 时应隐藏')
  })

  it('划词：图标触发只在触发方式 = icon / mini 时出现', () => {
    const trigger = document.getElementById('sel-trigger') as HTMLSelectElement
    const row = document.getElementById('sel-icon-mode-row') as HTMLElement
    trigger.value = 'icon'
    trigger.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    assert.equal(row.hidden, false, '选 icon 时应出现')
    trigger.value = 'direct'
    trigger.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    assert.equal(row.hidden, true, '选 direct 时应隐藏')
  })

  /**
   * 2026-12-15 用户反馈：分别点三种「使用方式」后，界面展示与原版不一致。
   * 原版（`options_v2/entry.js:126393-126491`）：
   *   图标模式 ⇒「划词图标」+「图标触发结果方式」两行；
   *   快捷键   ⇒ 只有「快捷键」一行；
   *   直接显示 ⇒ 没有任何子行。
   */
  it('划词：三种使用方式的子行与原版一致', () => {
    const trigger = document.getElementById('sel-trigger') as HTMLSelectElement
    const styleRow = document.getElementById('sel-icon-style-row') as HTMLElement
    const iconModeRow = document.getElementById('sel-icon-mode-row') as HTMLElement
    const shortcutRow = document.getElementById('sel-shortcut-row') as HTMLElement
    const setMode = (value: string): void => {
      trigger.value = value
      trigger.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    }
    setMode('mini')
    assert.deepEqual(
      [styleRow.hidden, iconModeRow.hidden, shortcutRow.hidden],
      [false, false, true],
      '图标模式应显示「划词图标」+「图标触发结果方式」',
    )
    setMode('Ctrl')
    assert.deepEqual(
      [styleRow.hidden, iconModeRow.hidden, shortcutRow.hidden],
      [true, true, false],
      '快捷键模式应只显示「快捷键」',
    )
    setMode('direct')
    assert.deepEqual(
      [styleRow.hidden, iconModeRow.hidden, shortcutRow.hidden],
      [true, true, true],
      '直接显示结果不应有子行',
    )
    // 原版 direct 模式不渲染 details 容器（`entry.js:126393/126462`）：
    // 容器隐藏 + 去掉 `.has-details`，否则空容器仍占 padding/圆角（多 37px）。
    const modeCard = document.querySelector('.settings-v2-selection-mode-card') as HTMLElement
    const details = document.querySelector('.settings-v2-selection-mode-details') as HTMLElement
    assert.equal(details.hidden, true, 'direct 模式应隐藏 details 容器')
    assert.equal(modeCard.classList.contains('has-details'), false, 'direct 模式应移除 has-details')
    setMode('mini')
    assert.equal(details.hidden, false)
    assert.equal(modeCard.classList.contains('has-details'), true)
  })

  /**
   * 2026-12-16 深度自检：关闭「启用划词翻译」后，原版通过 fieldset.disabled
   * 统一禁用段内所有控件；modern 外壳把原生 select 移出 fieldset、用自绘按钮
   * 替代 ⇒ 必须逐控件同步 disabled（否则自绘下拉按钮/服务测试按钮仍可点）。
   */
  it('划词：关闭启用后，段内自绘控件/服务选择/结果行为开关全部禁用', () => {
    const enable = document.getElementById('sel-enable') as HTMLInputElement
    const turns = (on: boolean): void => {
      enable.checked = on
      enable.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    }
    const service = document.getElementById('sel-service') as HTMLSelectElement
    const autoRead = document.getElementById('sel-auto-read') as HTMLInputElement
    const sameLang = document.getElementById('sel-same-lang-switch') as HTMLInputElement
    const rulesLink = document.getElementById('sel-rules-link') as HTMLAnchorElement

    turns(true)
    assert.equal(service.disabled, false)
    assert.equal(rulesLink.getAttribute('aria-disabled'), 'false')

    turns(false)
    assert.equal(service.disabled, true, '服务下拉应禁用')
    assert.equal(autoRead.disabled, true, '自动朗读开关应禁用')
    assert.equal(sameLang.disabled, true, '同语言仍翻译开关应禁用')
    assert.equal(rulesLink.getAttribute('aria-disabled'), 'true', '翻译规则链接应禁用')
    const serviceTest = document.querySelector<HTMLButtonElement>(
      '[data-settings-target="selection-translation.service"] button',
    )
    if (serviceTest) assert.equal(serviceTest.disabled, true, '服务测试按钮应禁用')
    turns(true)
  })

  it('划词：快捷键 / 划词图标的下拉选项文案照原版', () => {
    const shortcut = document.getElementById('sel-shortcut') as HTMLSelectElement
    assert.deepEqual(
      [...shortcut.options].map((option) => option.textContent?.trim()),
      ['按 Ctrl 触发', '按 Alt 触发', '按 Shift 触发'],
    )
    const iconStyle = document.getElementById('sel-icon-style') as HTMLSelectElement
    assert.deepEqual(
      [...iconStyle.options].map((option) => option.textContent?.trim()),
      ['小圆点', '划词图标'],
      '原版第二项是「划词图标」，不是「划词图标（logo）」',
    )
  })

  /**
   * 2026-12-15 用户反馈：悬停「触发按键」的选项与原版不一致。
   * 原版 `entry.js:138462-138471` 的顺序 =
   * Ctrl / Shift / Alt / 长按鼠标左键 / 直接翻译该段 / 不做任何事情 / 自定义…
   */
  it('悬停：触发按键选项顺序与文案照原版', () => {
    const trigger = document.getElementById('mh-trigger') as HTMLSelectElement
    assert.deepEqual(
      [...trigger.options].map((option) => option.value),
      ['Ctrl', 'Shift', 'Alt', 'MouseHoldKeyPressHold', 'Auto', 'Off', 'Other'],
    )
    const label = (value: string): string | undefined =>
      [...trigger.options].find((option) => option.value === value)?.textContent?.trim()
    assert.equal(label('MouseHoldKeyPressHold'), '+ 长按鼠标左键', '长按项不得是空白')
    assert.equal(label('Off'), '不做任何事情')
    assert.equal(label('Other'), '自定义鼠标悬停快捷键')
  })
})

describe('保存：写进正确的配置字段', () => {
  it('保存基本设置 ⇒ 写入 tempTranslateDomainMinutes / translationStartMode', async () => {
    sentPatches.length = 0
    const temp = document.getElementById('ad-temp-domain') as HTMLSelectElement
    temp.value = '30'
    const start = document.getElementById('ad-start-mode') as HTMLInputElement
    start.checked = true
    // ⚠️ 2026-12-05（F-184）：原版改即存 ⇒ 触发控件自身的 change，
    // 不再点一个不存在的保存按钮。
    start.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    temp.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(8)
    const patch = sentPatches.at(-1)
    assert.equal(patch?.tempTranslateDomainMinutes, 30)
    assert.equal(patch?.translationStartMode, 'immediate')
  })

  it('保存悬停翻译 ⇒ 写入 mousePressHoldTranslateDelay / mouseHoverTranslationService', async () => {
    sentPatches.length = 0
    const delay = document.getElementById('mh-delay') as HTMLInputElement
    delay.value = '1200'
    const service = document.getElementById('mh-service') as HTMLSelectElement
    service.value = 'bing'
    // F-150：原版悬停页逐控件自动保存，没有「保存」按钮 ⇒ 触发 change。
    delay.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    service.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(8)
    const patch = sentPatches.at(-1)
    const rule = patch?.generalRule as Record<string, unknown> | undefined
    assert.equal(rule?.mousePressHoldTranslateDelay, 1200)
    // ⚠️ 自造字段不得再出现（原版没有 `mouseHoverEnable`）。
    assert.equal('mouseHoverEnable' in (rule ?? {}), false)
    assert.equal(patch?.mouseHoverTranslationService, 'bing')
  })

  it('保存划词翻译 ⇒ 写入 iconStyle / enableAutoRead', async () => {
    sentPatches.length = 0
    const style = document.getElementById('sel-icon-style') as HTMLSelectElement
    style.value = 'icon'
    const read = document.getElementById('sel-auto-read') as HTMLInputElement
    read.checked = true
    // F-151：原版划词页逐控件自动保存，没有「保存」按钮 ⇒ 触发 change。
    style.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    read.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(8)
    const rule = sentPatches.at(-1)?.generalRule as
      { selectionTranslation?: Record<string, unknown> } | undefined
    assert.equal(rule?.selectionTranslation?.iconStyle, 'icon')
    assert.equal(rule?.selectionTranslation?.enableAutoRead, true)
  })

  it('划词触发方式写回遵守原版 `gDe()`：图标模式保留原值（mini ≠ icon）', async () => {
    // ⚠️ 2026-11-29（D-033 附带修正）：原版 `gDe(mode, current)`
    // （`options_v2/entry.js:120699-120713`）在**图标模式**下**保留当前存储值**
    // （`icon` / `mini` 原样留下）—— 两者只差图标距选区的偏移
    // （`edt()`，`content_main/entry.js:47647`：`icon` = 20px、`mini` = 10px）。
    // ⇒ 选中「图标」卡片不能把 `mini` 改成 `icon`。
    sentPatches.length = 0
    const trigger = document.getElementById('sel-trigger') as HTMLSelectElement
    trigger.value = 'mini'
    // F-151：原版划词页逐控件自动保存（触发键 change 即写回）。
    trigger.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(8)
    const rule = sentPatches.at(-1)?.generalRule as
      { selectionTranslation?: Record<string, unknown> } | undefined
    assert.equal(rule?.selectionTranslation?.triggerMode, 'mini', '图标模式应保留 mini')
  })

  it('划词触发方式切到「直接显示」⇒ 写入 direct', async () => {
    sentPatches.length = 0
    const trigger = document.getElementById('sel-trigger') as HTMLSelectElement
    trigger.value = 'direct'
    // F-151：原版划词页逐控件自动保存（触发键 change 即写回）。
    trigger.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(8)
    const rule = sentPatches.at(-1)?.generalRule as
      { selectionTranslation?: Record<string, unknown> } | undefined
    assert.equal(rule?.selectionTranslation?.triggerMode, 'direct')
  })

  it('保存基本设置 ⇒ 写入 settingsPageTheme（插件外观）', async () => {
    sentPatches.length = 0
    const theme = document.getElementById('s-theme-mode') as HTMLSelectElement
    theme.value = 'dark'
    // ⚠️ 2026-12-05（F-184）：原版改即存 ⇒ 触发 change，不点不存在的保存按钮。
    theme.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(8)
    assert.equal(sentPatches.at(-1)?.settingsPageTheme, 'dark')
  })

  it('学习模式与译文主题下拉同一字段（mask）双向同步勾选态', async () => {
    const theme = document.getElementById('p-theme') as HTMLSelectElement
    const learning = document.getElementById('s-learning-mode') as HTMLInputElement
    theme.value = 'mask'
    theme.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    assert.equal(learning.checked, true, '选 mask 主题应勾选学习模式')
    theme.value = 'none'
    theme.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    assert.equal(learning.checked, false, '离开 mask 主题应取消学习模式')
  })
})

/**
 * 2026-12-16 用户反馈（鼠标悬停页）：
 *   1. 最后的提示（当前组合）没有随触发按键选项变化；
 *   2. 选「长按鼠标左键」/「自定义鼠标悬停快捷键」时页面布局与原版有差异。
 *
 * 原版依据（`recovery-v1.35.4-unpack/wakaru-unpack/options_v2/entry.js`）：
 *   - 提示 = `currentCombination({key: sPe(o, displayedKey)})`（`:138406, 138640`），
 *     `displayedKey` = 启用 ? holdKey : preferenceKey（`k8e()` `:115773`）；
 *   - 行顺序：触发按键 → 自定义快捷键（`b||h` 时）→ 触发效果（Auto 时禁用）→
 *     鼠标长按延迟（`displayedKey === "MouseHoldKeyPressHold"` 时，`Cxt` `:138556`）；
 *   - 延迟行结构：`label.settings-v2-hover-trigger-select` +
 *     `.settings-v2-hover-number-control` > `.settings-v2-number-input-control`
 *     （96px 文本框 + `ms` 单位）+ `em[role=alert]`；
 *   - 自定义块：不即时保存；「保存」需非空才可点，保存后自定义键直接写入
 *     `mouseHoverHoldKey` + `mouseHoverPreferenceKey`；取消恢复显示。
 */
describe('鼠标悬停：提示随选项变化 + 条件行布局对齐原版', () => {
  const trigger = (): HTMLSelectElement =>
    document.getElementById('mh-trigger') as HTMLSelectElement
  const change = (el: HTMLElement): void => {
    el.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  }

  it('触发键选项文本被 modern 外壳清空后，提示仍随选项变化（用缓存 label）', () => {
    const select = trigger()
    for (const option of Array.from(select.options)) {
      option.dataset.imtOptionLabel = option.textContent?.trim() ?? ''
      option.textContent = ''
    }
    const summary = document.getElementById('mh-summary') as HTMLElement
    select.value = 'Ctrl'
    change(select)
    assert.match(summary.textContent ?? '', /\+ (Ctrl|⌃) 翻译\/还原该段 \+ 悬停文本/)
    select.value = 'MouseHoldKeyPressHold'
    change(select)
    assert.match(summary.textContent ?? '', /\+ 长按鼠标左键 \+ 悬停文本/)
    select.value = 'Auto'
    change(select)
    assert.match(summary.textContent ?? '', /直接翻译该段 \+ 悬停文本/)
  })

  it('原版行顺序：触发按键 → 自定义快捷键 → 触发效果 → 长按延迟', () => {
    const wrapper = document.querySelector('.settings-v2-hover-mouse-trigger') as HTMLElement
    const order = Array.from(wrapper.children).map((child) =>
      child.getAttribute('data-settings-target'),
    )
    assert.deepEqual(order, [
      'mouse-hover.hold-key',
      'mouse-hover.custom-shortcut',
      'mouse-hover.trigger-effect',
      'mouse-hover.press-hold-delay',
    ])
  })

  it('触发效果在触发键 = 直接翻译该段（Auto）时禁用，其它键恢复', () => {
    const select = trigger()
    const effect = document.getElementById('mh-effect') as HTMLSelectElement
    select.value = 'Auto'
    change(select)
    assert.equal(effect.disabled, true, 'Auto 时触发效果应禁用')
    select.value = 'Ctrl'
    change(select)
    assert.equal(effect.disabled, false, 'Ctrl 时触发效果应可用')
  })

  it('自定义快捷键：进入编辑不落盘；空值禁用保存；取消恢复；保存写入 holdKey/preferenceKey', async () => {
    const select = trigger()
    const row = document.getElementById('mh-custom-row') as HTMLElement
    const input = document.getElementById('mh-custom-key') as HTMLInputElement
    const save = document.getElementById('mh-custom-save') as HTMLButtonElement
    const cancel = document.getElementById('mh-custom-cancel') as HTMLButtonElement
    const summary = document.getElementById('mh-summary') as HTMLElement
    const before = summary.textContent ?? ''

    sentPatches.length = 0
    select.value = 'Other'
    change(select)
    assert.equal(row.hidden, false, '选自定义应出现自定义块')
    assert.equal(input.value, '', '当前非自定义键时输入框应为空')
    assert.equal(save.disabled, true, '空输入时保存按钮禁用')
    assert.equal(input.placeholder, '请手动输入', '占位符应对齐原版「请手动输入」')
    assert.ok(
      save.classList.contains('settings-v2-action--neutral') &&
        cancel.classList.contains('settings-v2-action--neutral'),
      '保存/取消按钮应带原版 neutral 样式类',
    )
    assert.equal(sentPatches.length, 0, '进入编辑态不应立刻保存 Other')
    assert.equal(summary.textContent ?? '', before, '未保存前提示不变')

    input.value = 'Alt+Z'
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    assert.equal(save.disabled, false, '有输入后保存按钮可用')

    cancel.click()
    assert.equal(row.hidden, true, '取消后关闭自定义块')
    assert.equal(select.value, 'Ctrl', '取消后下拉恢复为原触发键')

    select.value = 'Other'
    change(select)
    input.value = 'Alt+Z'
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    save.click()
    await flush(8)
    const rule = sentPatches.at(-1)?.generalRule as
      { mouseHoverHoldKey?: string; mouseHoverPreferenceKey?: string } | undefined
    assert.equal(rule?.mouseHoverHoldKey, 'Alt+Z')
    assert.equal(rule?.mouseHoverPreferenceKey, 'Alt+Z')
    assert.equal(row.hidden, false, '自定义键生效后自定义块保持显示')
    assert.match(summary.textContent ?? '', /Alt\+Z.*翻译\/还原该段|⌥\+Z.*翻译\/还原该段/)
  })

  it('长按延迟行：label + 96px 文本数字框 + ms 单位；非法值不保存，合法值提交', async () => {
    const select = trigger()
    const row = document.getElementById('mh-delay-row') as HTMLElement
    const input = document.getElementById('mh-delay') as HTMLInputElement
    const unit = document.getElementById('mh-delay-unit') as HTMLElement
    const error = document.getElementById('mh-delay-error') as HTMLElement
    select.value = 'MouseHoldKeyPressHold'
    change(select)
    assert.equal(row.hidden, false)
    assert.equal(row.tagName, 'LABEL', '延迟行应为 label（与原版 Cxt 一致）')
    assert.equal(unit.textContent?.trim(), 'ms', '延迟输入框应带 ms 单位')
    assert.equal(input.type, 'text', '原版为文本型数字输入（非 number 微调框）')
    assert.equal(input.getAttribute('inputmode'), 'numeric')

    sentPatches.length = 0
    input.value = 'abc'
    change(input)
    await flush(6)
    assert.equal(sentPatches.length, 0, '非法延迟不应写配置')
    assert.equal(error.hidden, false, '非法输入应显示校验错误')
    assert.equal(input.getAttribute('aria-invalid'), 'true')

    input.value = '1300'
    change(input)
    await flush(8)
    const rule = sentPatches.at(-1)?.generalRule as
      { mousePressHoldTranslateDelay?: number } | undefined
    assert.equal(rule?.mousePressHoldTranslateDelay, 1300)
    assert.equal(error.hidden, true)
    assert.equal(input.hasAttribute('aria-invalid'), false)
  })
})
