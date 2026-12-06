/**
 * popup「翻译服务」下拉的**服务图标**（2026-11-29）。
 *
 * 原版证据（`recovery-v1.35.4-unpack/wakaru-unpack/popup/popup.js`）：
 * - 选中项也渲染图标：`f(Y6, { item: r, isDefault: true })`（:95744）
 *   ⇒ `Y6()` 渲染 `<img class="custom-select-item-img">` + 名称（:96174-96207）。
 * - 尺寸：`width: 24px; height: 24px; margin-right: 8px`（:1856-1860），
 *   暗色下 `margin-right: 6px`（:1862-1866）。
 *
 * ⚠️ 原版图标是**插件自带的第三方品牌 PNG**（`VG` 表，:11266）——
 *   按 SPEC §A.1 / §A.5 与禁区规则**不搬运** ⇒ 我们用自绘的首字母圆底
 *   （`src/shared/providers/service-icons.ts`）。
 *
 * 本文件锁三件事：
 * 1. 触发器（当前选中项）**带图标**；
 * 2. 每个选项**带图标**；
 * 3. 图标是**自绘**的（不依赖任何外部图片 URL ⇒ 离线可用、无第三方素材）。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

before(async () => {
  installed = installChromeMock({
    sendMessage: (message: unknown) => {
      const msg = message as { type: string }
      switch (msg.type) {
        case 'services:list':
          return {
            ok: true,
            data: {
              services: [
                { id: 'google', name: '谷歌翻译', group: 'free' },
                { id: 'bing', name: '微软翻译', group: 'free' },
              ],
            },
          }
        case 'config:get':
          return { ok: true, data: { value: { translationService: 'bing' } } }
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
        default:
          return { ok: true, data: {} }
      }
    },
  })
  dom = installDom('popup.html')
  await import('../../src/ui/popup/index.ts')
  await flush(10)
})

after(() => {
  dom.restore()
  installed.restore()
})

describe('「翻译服务」下拉的服务图标（对齐原版 Y6() 的 custom-select-item-img）', () => {
  it('自绘下拉已挂载，且原生 select 退化为隐藏的同步载体', () => {
    const native = document.getElementById('service') as HTMLSelectElement
    assert.ok(native.classList.contains('visually-hidden-select'), '原生 select 应被隐藏')

    const wrap = document.querySelector('.service-line .settings-v2-select')
    assert.ok(wrap, '应存在自绘下拉容器')
    // ⚠️ 不能带 `imt-dropdown`：`common.css` 里它是 `display: none`
    //   （语言下拉面板的默认隐藏态）⇒ 服务下拉会被强制隐藏。
    const list = document.querySelector('.popup-service-select-options')
    assert.ok(list, '应存在自绘下拉面板')
    assert.ok(!list.classList.contains('imt-dropdown'), '面板不应带 imt-dropdown 类')
  })

  it('触发器（当前选中项）带图标', () => {
    const trigger = document.querySelector(
      '.service-line .settings-v2-select-trigger',
    ) as HTMLButtonElement
    assert.ok(trigger, '应存在触发器')
    const icon = trigger.querySelector('.settings-v2-select-icon svg')
    assert.ok(icon, '触发器应渲染服务图标')
    // 自绘 ⇒ 内联 SVG，不引用任何外部图片。
    const src = icon.getAttribute('src') ?? ''
    assert.equal(src, '', '图标不应是外链图片')
    assert.ok(icon.innerHTML.includes('circle'), '图标应含自绘的圆形底')
  })

  /**
   * ⚠️ 2026-12-07（F-320）：选项列表改为**懒渲染** —— 关闭态下 `<ul>` 是空的
   * （原版 `tn()` 也只在展开时渲染；关闭态保留候选文本会污染父节点 `textContent`）。
   * ⇒ 断言选项之前必须先展开。
   */
  function openServiceSelect(): void {
    const trigger = document.querySelector<HTMLButtonElement>(
      '.service-line .settings-v2-select-trigger',
    )
    assert.ok(trigger, '应存在触发器')
    if (trigger.getAttribute('aria-expanded') !== 'true') trigger.click()
  }

  it('每个选项都带图标', () => {
    openServiceSelect()
    const options = document.querySelectorAll<HTMLElement>(
      '.popup-service-select-options li[role="option"]',
    )
    // 2 个真实服务 + 末尾的「更多翻译服务」导航项（原版 push 到最后一个分组）。
    assert.equal(options.length, 3)
    for (const li of options) {
      assert.ok(li.querySelector('.settings-v2-select-icon svg'), `选项 ${li.dataset.value} 缺图标`)
      assert.ok(li.querySelector('.settings-v2-select-label'), `选项 ${li.dataset.value} 缺文案`)
    }
  })

  it('末尾是「更多翻译服务」导航项（原版 popup.js @1856098）', () => {
    openServiceSelect()
    const options = [
      ...document.querySelectorAll<HTMLElement>('.popup-service-select-options li[role="option"]'),
    ]
    const last = options[options.length - 1]
    assert.equal(last.dataset.value, 'more', '末尾应是 value="more" 的导航项')
    assert.equal(last.querySelector('.settings-v2-select-label')?.textContent, '更多翻译服务')
    // 导航项不该被标记为「已选中」（它不是服务）。
    assert.notEqual(last.getAttribute('aria-selected'), 'true')
  })

  it('点「更多翻译服务」⇒ 打开 options.html#services，且不写配置', () => {
    const options = [
      ...document.querySelectorAll<HTMLElement>('.popup-service-select-options li[role="option"]'),
    ]
    const last = options[options.length - 1]
    installed.state.createdTabs.length = 0
    const messagesBefore = installed.state.runtimeMessages.length
    last.click()
    // 原版：`if (c.value == "more") { d?.openOptionsPage(!1, "#services"); return }`
    const opened = installed.state.createdTabs.at(-1)?.url ?? ''
    assert.match(opened, /options\.html#services$/, `应打开设置页翻译服务分区，实际：${opened}`)
    // 不落配置：点导航项不能触发任何 saveSettings 类消息。
    const sentAfter = installed.state.runtimeMessages.slice(messagesBefore)
    assert.ok(
      !sentAfter.some((m) => (m as { type?: string }).type === 'config:set'),
      `导航项不应写配置，实际发送：${JSON.stringify(sentAfter.map((m) => (m as { type?: string }).type))}`,
    )
    // 触发器仍显示当前服务（不是「更多翻译服务」）。
    const trigger = document.querySelector('.service-line .settings-v2-select-trigger')
    assert.notEqual(trigger?.textContent?.trim(), '更多翻译服务')
  })

  it('不同服务的图标不同（不是同一个占位图）', () => {
    const icons = [
      ...document.querySelectorAll('.popup-service-select-options li[role="option"]'),
    ].map((li) => li.querySelector('.settings-v2-select-icon svg')?.innerHTML ?? '')
    assert.notEqual(icons[0], icons[1], '两个服务的图标应不同')
  })

  it('选中项的图标与触发器一致', () => {
    const selected = document.querySelector(
      '.popup-service-select-options li[aria-selected="true"]',
    ) as HTMLElement
    const trigger = document.querySelector(
      '.service-line .settings-v2-select-trigger',
    ) as HTMLButtonElement
    assert.ok(selected, '应有选中项')
    const a = selected.querySelector('.settings-v2-select-icon svg')?.innerHTML
    const b = trigger.querySelector('.settings-v2-select-icon svg')?.innerHTML
    assert.equal(a, b, '触发器图标应与选中项一致')
  })
})
