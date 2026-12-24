/**
 * 设置页「翻译服务」分区的真实接线：modern 外壳 + options 两个 bundle 一起加载。
 *
 * 用户 2026-12-24 要求：已经处于「翻译服务」配置页时，网页翻译 / 划词翻译 /
 * 鼠标悬停的服务下拉不再重复呈现「更多翻译服务」导航项；其他页面仍保留。
 *
 * ⚠️ 之前用 options 单测手工 dispatch 事件验证 —— 那样删掉 `activate()` 里的
 * dispatch 测试依然绿（没有锁住真实接线）。本文件同时 import 两个入口：
 * 点侧栏导航切换分区，断言下拉面板里是否出现该导航项。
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
        case 'config:get':
          return {
            ok: true,
            data: {
              value: {
                translationService: 'bing',
                selectionTranslationService: 'inherit',
                mouseHoverTranslationService: 'inherit',
                generalRule: { mouseHoverHoldKey: 'Ctrl' },
              },
            },
          }
        case 'services:list':
          return {
            ok: true,
            data: {
              services: [
                { id: 'google', name: 'Google Translate' },
                { id: 'bing', name: 'Microsoft Translate' },
              ],
            },
          }
        case 'rule:match':
          return { ok: true, data: { total: 808, matched: [] } }
        default:
          return { ok: true, data: {} }
      }
    },
  })
  dom = installDom('options.html')
  // 真实顺序：options.js 先加载（绑定监听），再 options-modern-shell.js
  // （建侧栏 + activate 首屏 + hashchange）。
  await import('../../src/ui/options/index.ts')
  await flush(20)
  await import('../../src/ui/options-modern/index.ts')
  await flush(20)
})

after(() => {
  dom.restore()
  installed.restore()
})

/** 展开某个原生服务下拉并返回可见选项文案（不改变选中值）。 */
function openSelectLabels(select: HTMLSelectElement): string[] {
  const root = select.parentElement?.querySelector(':scope > .settings-v2-select') as HTMLElement
  assert.ok(root, '自绘下拉不存在')
  const trigger = root.querySelector<HTMLButtonElement>('.settings-v2-select-trigger')
  assert.ok(trigger, '缺少 trigger')
  trigger.click()
  const labels = [...root.querySelectorAll<HTMLElement>("li[role='option']")].map(
    (el) => el.textContent?.trim() ?? '',
  )
  trigger.click()
  return labels
}

function clickNav(id: string): void {
  document.querySelector<HTMLElement>(`.settings-v2-nav-item[data-nav-id="${id}"]`)!.click()
}

describe('翻译服务页隐藏「更多翻译服务」导航项（真实导航接线）', () => {
  it('进入翻译服务页后，场景服务下拉不含「更多翻译服务」', async () => {
    clickNav('services')
    await flush(10)
    const scene = document.getElementById(
      'scene-service-services.webpage',
    ) as HTMLSelectElement | null
    assert.ok(scene, '场景服务下拉应存在')
    const labels = openSelectLabels(scene)
    assert.ok(
      !labels.includes('更多翻译服务'),
      `翻译服务页不应出现导航项：${JSON.stringify(labels)}`,
    )
  })

  it('离开翻译服务页后，其他页面的下拉保留「更多翻译服务」', async () => {
    clickNav('selection-translation')
    await flush(10)
    // 划词页默认启用时服务下拉可用；禁用也仍可展开读选项（trigger 只是 disabled）。
    const sel = (document.getElementById('sel-service') ??
      document.getElementById('mh-service')) as HTMLSelectElement | null
    assert.ok(sel, '划词/悬停服务下拉应存在')
    const labels = openSelectLabels(sel)
    assert.ok(labels.includes('更多翻译服务'), `其他页面应保留导航项：${JSON.stringify(labels)}`)
  })
})
