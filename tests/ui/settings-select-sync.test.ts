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
})
