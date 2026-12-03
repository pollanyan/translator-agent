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

  it('进阶项与基本项共用一个保存按钮（原版 v2 逐项即时保存）', () => {
    // ⚠️ F-095：进阶项并入「基本设置」⇒ 只保留**一个**保存按钮。
    // （legacy DOM 里 `section[data-section="advanced"]` 仍在 —— 它是
    //  `options.js` 的绑定载体；modern 外壳在渲染时才把它的行搬进
    //  「基本设置」并移除该 section。见 options-modern-shell.test.ts。）
    assert.ok(document.getElementById('save'), '应有唯一的保存按钮')
    assert.equal(document.querySelector('#ad-save'), null, '不应再有第二个保存按钮')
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
})

describe('保存：写进正确的配置字段', () => {
  it('保存基本设置 ⇒ 写入 tempTranslateDomainMinutes / translationStartMode', async () => {
    sentPatches.length = 0
    const temp = document.getElementById('ad-temp-domain') as HTMLSelectElement
    temp.value = '30'
    const start = document.getElementById('ad-start-mode') as HTMLInputElement
    start.checked = true
    // ⚠️ F-095：进阶项并入「基本设置」⇒ 共用同一个保存按钮
    const save = document.getElementById('save') as HTMLButtonElement
    save.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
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
    const save = document.getElementById('sel-save') as HTMLButtonElement
    save.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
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
    trigger.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    const save = document.getElementById('sel-save') as HTMLButtonElement
    save.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(8)
    const rule = sentPatches.at(-1)?.generalRule as
      { selectionTranslation?: Record<string, unknown> } | undefined
    assert.equal(rule?.selectionTranslation?.triggerMode, 'mini', '图标模式应保留 mini')
  })

  it('划词触发方式切到「直接显示」⇒ 写入 direct', async () => {
    sentPatches.length = 0
    const trigger = document.getElementById('sel-trigger') as HTMLSelectElement
    trigger.value = 'direct'
    trigger.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    const save = document.getElementById('sel-save') as HTMLButtonElement
    save.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(8)
    const rule = sentPatches.at(-1)?.generalRule as
      { selectionTranslation?: Record<string, unknown> } | undefined
    assert.equal(rule?.selectionTranslation?.triggerMode, 'direct')
  })

  it('保存基本设置 ⇒ 写入 settingsPageTheme（插件外观）', async () => {
    sentPatches.length = 0
    const theme = document.getElementById('s-theme-mode') as HTMLSelectElement
    theme.value = 'dark'
    const save = document.getElementById('save') as HTMLButtonElement
    save.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(8)
    assert.equal(sentPatches.at(-1)?.settingsPageTheme, 'dark')
  })
})
