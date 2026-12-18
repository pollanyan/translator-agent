/**
 * 自绘下拉与隐藏原生 `<select>` 的**值同步**（2026-12-02 用户实测缺陷）。
 *
 * 缺陷症状：设置页「译文显示样式」下拉显示「默认样式」，
 * 但旁边的预览已经是「引用样式」——两者不一致。
 *
 * 根因：`src/ui/options/index.ts` 的 `fillPreferences()` 回填配置时**直接赋值**
 * `pTheme.value = storedTheme`。程序化写 `select.value` **不触发 `change`**，
 * 而 `createSettingsSelect()` 的 `MutationObserver` 只观察**子节点**变化
 * ⇒ 自绘触发器（`button.settings-v2-select-trigger`）的文案停在旧值。
 *
 * 修法：组件在隐藏载体上劫持实例级 `value` setter（`settings-select.ts`），
 * 让「代码直接写 value」也刷新触发器；组件自身回写用 `writingCarrier` 守卫防回环。
 *
 * 本文件锁三件事：
 * 1. 程序化写 `select.value` 后，触发器文案跟着变；
 * 2. 点击选项后，隐藏载体的 `value` 与触发器文案都变（原有行为不回退）；
 * 3. `setItems()` 重建选项后仍按当前值渲染（异步填充路径）。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { JSDOM } from 'jsdom'

import { createSettingsSelect } from '../../src/ui/components/settings-select.ts'

// 组件只用 DOM API，不碰 `window` 之外的全局；这里把这些全局临时指向 jsdom。
const GLOBALS = ['document', 'HTMLSelectElement', 'MutationObserver', 'Event'] as const
const saved = new Map<string, unknown>()
let win: JSDOM['window']

before(() => {
  win = new JSDOM('<!doctype html><html><body></body></html>').window
  for (const key of GLOBALS) {
    saved.set(key, (globalThis as Record<string, unknown>)[key])
    ;(globalThis as Record<string, unknown>)[key] = (win as unknown as Record<string, unknown>)[key]
  }
})

after(() => {
  for (const [key, value] of saved) (globalThis as Record<string, unknown>)[key] = value
})

/** 建一个带选项的原生 `<select>` 当隐藏载体。 */
function makeCarrier(values: readonly string[], selected: string): HTMLSelectElement {
  const select = win.document.createElement('select')
  for (const value of values) {
    const option = win.document.createElement('option')
    option.value = value
    option.textContent = value
    select.appendChild(option)
  }
  select.value = selected
  return select
}

/** 触发器当前展示的文案。 */
function triggerLabel(handle: { trigger: HTMLButtonElement }): string {
  return handle.trigger.querySelector('.settings-v2-select-label')?.textContent ?? ''
}

/** 伪造 `getBoundingClientRect`（jsdom 默认全 0）。 */
function rect(left: number, top: number, width: number, height: number): DOMRect {
  return {
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
    toJSON: () => ({}),
  } as DOMRect
}

describe('设置页自绘下拉 × 原生 select 值同步', () => {
  it('程序化写 select.value 会刷新触发器文案', () => {
    const select = makeCarrier(['none', 'blockquote', 'marker'], 'none')
    const handle = createSettingsSelect(
      {
        items: [
          { value: 'none', label: '默认样式' },
          { value: 'blockquote', label: '引用样式' },
          { value: 'marker', label: '马克笔' },
        ],
        value: select.value,
        onChange: () => {},
      },
      select,
    )
    assert.equal(triggerLabel(handle), '默认样式')

    // 模拟 `fillPreferences()`：直接赋值，不派发 change。
    select.value = 'blockquote'
    assert.equal(triggerLabel(handle), '引用样式', '触发器文案必须跟随程序化赋值')

    select.value = 'marker'
    assert.equal(triggerLabel(handle), '马克笔')
  })

  it('点击选项时隐藏载体与触发器文案都更新（不回退原有行为）', () => {
    const select = makeCarrier(['none', 'blockquote'], 'none')
    let changed = ''
    const handle = createSettingsSelect(
      {
        items: [
          { value: 'none', label: '默认样式' },
          { value: 'blockquote', label: '引用样式' },
        ],
        value: select.value,
        onChange: (value) => {
          changed = value
        },
      },
      select,
    )

    handle.trigger.click()
    const option = [...handle.element.querySelectorAll<HTMLElement>('[role="option"]')].find(
      (el) => el.dataset.value === 'blockquote',
    )
    assert.ok(option, '应有 blockquote 选项')
    option.click()

    assert.equal(select.value, 'blockquote', '隐藏载体是唯一值来源，必须回写')
    assert.equal(triggerLabel(handle), '引用样式')
    assert.equal(changed, 'blockquote')
  })

  it('setItems() 重建选项后按当前值渲染（异步填充路径）', () => {
    const select = makeCarrier(['none'], 'none')
    const handle = createSettingsSelect(
      {
        items: [{ value: 'none', label: '默认样式' }],
        value: select.value,
        onChange: () => {},
      },
      select,
    )
    // 选项异步追加进原生 select（翻译服务下拉的真实路径）。
    const option = win.document.createElement('option')
    option.value = 'bing'
    option.textContent = '微软翻译'
    select.appendChild(option)
    select.value = 'bing'

    handle.setItems([
      { value: 'none', label: '默认样式' },
      { value: 'bing', label: '微软翻译' },
    ])
    assert.equal(triggerLabel(handle), '微软翻译')
  })

  it('fitViewport 让面板贴合 popup 容器，底部选项不再被裁掉', () => {
    // popup 的 `.popup-container` 是 `overflow: hidden`，高度 464。
    const container = win.document.createElement('div')
    container.className = 'popup-container'
    container.getBoundingClientRect = () => rect(0, 0, 316, 464)
    const select = makeCarrier(['a', 'b'], 'a')
    const handle = createSettingsSelect(
      {
        items: [
          { value: 'a', label: 'A' },
          { value: 'b', label: 'B' },
        ],
        value: 'a',
        onChange: () => {},
        fitViewport: true,
      },
      select,
    )
    container.appendChild(handle.element)
    win.document.body.appendChild(container)
    // 触发器在 y=128..164 ⇒ 下方可用 464-164-8 = 292。
    handle.element.getBoundingClientRect = () => rect(0, 128, 300, 36)

    handle.trigger.click()
    const list = handle.element.querySelector<HTMLElement>('.settings-v2-select-options')
    assert.ok(list)
    assert.equal(list.style.maxHeight, '292px')
    assert.equal(list.style.bottom, '', '下方有空间时向下展开')

    handle.trigger.click()
    // 触发器靠近容器底部 ⇒ 向上展开，max-height 取上方空间（上限 320）。
    handle.element.getBoundingClientRect = () => rect(0, 400, 300, 36)
    handle.trigger.click()
    assert.equal(list.style.maxHeight, '320px')
    assert.equal(list.style.bottom, 'calc(100% + 0px)')
  })

  it('设置页下拉靠近视口底部时自动向上翻（不再固定向下落到屏幕外）', () => {
    const handle = createSettingsSelect({
      items: [
        { value: 'a', label: 'A' },
        { value: 'b', label: 'B' },
      ],
      value: 'a',
      onChange: () => {},
    })
    win.document.body.appendChild(handle.element)
    // jsdom 视口高 768；触发器在 y=720..756 ⇒ 下方仅剩 4px、上方宽裕 ⇒ 向上翻。
    handle.element.getBoundingClientRect = () => rect(0, 720, 300, 36)

    handle.trigger.click()
    const list = handle.element.querySelector<HTMLElement>('.settings-v2-select-options')
    assert.ok(list)
    assert.equal(list.style.bottom, 'calc(100% + 0px)')
    assert.equal(list.style.top, 'auto')

    // 滚到下方有空间的位置后重新定位为向下展开。
    handle.element.getBoundingClientRect = () => rect(0, 100, 300, 36)
    win.document.dispatchEvent(new win.Event('scroll'))
    assert.equal(list.style.bottom, '')
    assert.equal(list.style.top, '')
    handle.destroy()
  })

  it('键盘：触发按钮 ArrowDown 展开并聚焦已选项；方向键移动焦点不改值；Enter 选中并回焦', async () => {
    const select = makeCarrier(['a', 'b', 'c'], 'a')
    let changed = ''
    const handle = createSettingsSelect(
      {
        items: [
          { value: 'a', label: 'A' },
          { value: 'b', label: 'B' },
          { value: 'c', label: 'C' },
        ],
        value: 'a',
        onChange: (v) => {
          changed = v
        },
      },
      select,
    )
    win.document.body.appendChild(handle.element)
    handle.trigger.focus()
    // 原版 `Vf`：关闭状态在触发按钮按 ArrowDown 直接展开（且焦点进已选项）。
    handle.trigger.dispatchEvent(
      new win.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
    )
    const list = handle.element.querySelector<HTMLElement>('.settings-v2-select-options')
    assert.ok(list)
    assert.equal(list.hidden, false)
    const options = [...list.querySelectorAll<HTMLLIElement>('li[role="option"]')]
    assert.equal(win.document.activeElement, options[0], '键盘展开后焦点落到已选项')
    assert.equal(options[0].getAttribute('aria-selected'), 'true')
    assert.equal(options[1].getAttribute('aria-selected'), 'false')
    assert.equal(options[1].getAttribute('tabindex'), '-1')
    // 再按 ArrowDown：焦点移到下一项，但**不直接改值/不触发 onChange**。
    options[0].dispatchEvent(
      new win.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
    )
    assert.equal(win.document.activeElement, options[1])
    assert.equal(select.value, 'a')
    assert.equal(changed, '')
    // Enter 选中 b：写值、触发 onChange、关闭并把焦点还给触发按钮。
    options[1].dispatchEvent(
      new win.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
    )
    assert.equal(select.value, 'b')
    assert.equal(triggerLabel(handle), 'B')
    assert.equal(changed, 'b')
    assert.equal(list.hidden, true)
    await Promise.resolve()
    await Promise.resolve()
    assert.equal(win.document.activeElement, handle.trigger)
    handle.destroy()
  })

  it('group 渲染分段标题（免费 / 自定义），且不干扰选项', () => {
    const select = makeCarrier(['google', 'bing', 'more'], 'google')
    let changed = ''
    const handle = createSettingsSelect(
      {
        items: [
          { value: 'google', label: '谷歌翻译', group: '免费' },
          { value: 'bing', label: '微软翻译', group: '免费' },
          { value: 'more', label: '更多翻译服务', group: '自定义' },
        ],
        value: 'google',
        onChange: (value) => {
          changed = value
        },
      },
      select,
    )
    const list = handle.element.querySelector<HTMLElement>('.settings-v2-select-options')
    assert.ok(list)
    handle.trigger.click()
    const headers = [...list.querySelectorAll('.settings-v2-select-group')]
    assert.deepEqual(
      headers.map((element) => element.textContent),
      ['免费', '自定义'],
      '同组连续项只渲染一条分组头',
    )
    assert.equal(headers[0].getAttribute('role'), 'presentation', '分组头不可选')
    // 分组头不是 role=option ⇒ 不参与键盘导航；真实选项仍是 3 条。
    assert.equal(list.querySelectorAll('[role="option"]').length, 3)

    const more = [...list.querySelectorAll<HTMLElement>('[role="option"]')].find(
      (element) => element.dataset.value === 'more',
    )
    assert.ok(more)
    more.click()
    assert.equal(select.value, 'more')
    assert.equal(changed, 'more')
  })
})
