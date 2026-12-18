/**
 * options modern 的**英文界面**文案重建链（`retranslateRowCopies()` 等）。
 *
 * 这条链此前**零覆盖**：现有 options-modern 测试都跑 zh-CN，
 * 于是 `retranslateRowCopies()` 的「仍是中文 ⇒ 按 zh 语言包反查并改写」
 * 分支（`src/ui/options-modern/index.ts:1589-1630`）从没执行过。
 *
 * 触发条件：`localStorage.interfaceLanguage = 'en'`
 * （`readShellLocale():1519-1525` 只读这个 key）。
 *
 * ⚠️ 入口模块是模块级单次加载 ⇒ 单独文件，与 zh-CN 的 shell 测试隔离。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

before(async () => {
  installed = installChromeMock({
    // ⚠️ 关键：`t()` 走 `chrome.i18n.getMessage`（不是 localStorage）。
    // 只设 `localStorage.interfaceLanguage='en'` 而 mock 仍返回中文 ⇒
    // 断言「不应是中文」必然失败。这里显式提供**英文**文案表。
    getMessage: (key: string) => {
      const en: Record<string, string> = {
        // 导航 / 分组标题的键（值给可辨认的英文占位，够断言「不再是中文」）
        ui_5c9d1e42: 'Basic Settings',
        ui_7e2f8b13: 'Advanced',
      }
      if (en[key]) return en[key]
      // 其它键回落「E:」前缀的英文占位（证明走的是英文路径）
      return `E:${key}`
    },
    sendMessage: (message: unknown) => {
      const msg = message as { type: string }
      if (msg.type === 'config:get') return { ok: true, data: { value: {} } }
      if (msg.type === 'services:list') {
        return {
          ok: true,
          data: {
            services: [
              { id: 'google', name: '谷歌翻译', group: 'free' },
              { id: 'bing', name: '微软翻译', group: 'free' },
            ],
          },
        }
      }
      return { ok: true, data: {} }
    },
  })
  dom = installDom('options.html')
  // 关键：让外壳按英文重建文案
  dom.window.localStorage.setItem('interfaceLanguage', 'en')
  await import('../../src/ui/options-modern/index.ts')
  await flush(40)
})

after(() => {
  dom.restore()
  installed.restore()
})

describe('英文界面：文案重建链（retranslateRowCopies）', () => {
  it('前置：localStorage 已挂到全局且能读到 en', () => {
    // 这条不覆盖产品分支，只钉住测试基建 —— 它一坏，下面所有断言都会静默通过/失败
    assert.equal(typeof globalThis.localStorage, 'object', 'installDom 应暴露 localStorage')
    assert.equal(globalThis.localStorage.getItem('interfaceLanguage'), 'en')
  })

  it('文案重建链真的跑到了 retranslateNav（导航已是英文）', () => {
    const first = document.querySelector<HTMLElement>('.settings-v2-nav-item span')
    assert.ok(first, '应有导航项')
    assert.ok(
      !/[\u4e00-\u9fff]/.test(first!.textContent ?? ''),
      `导航首项应是英文，实际=${first!.textContent}`,
    )
  })

  it('外壳仍然建出来（文案重建不能把外壳搞崩）', () => {
    assert.ok(document.querySelector('.settings-v2-shell'), '缺少 modern 外壳')
    assert.ok(document.querySelector('.settings-v2-sidebar#mt-settings-v2-navigation'))
  })

  it('服务下拉的「谷歌翻译 / 微软翻译」被改写成当前语言', () => {
    const options = [...document.querySelectorAll<HTMLOptionElement>('select option')]
    const google = options.find((o) => o.value === 'google')
    const bing = options.find((o) => o.value === 'bing')
    if (!google && !bing) return // 该 DOM 没有服务下拉时跳过（不伪造断言）
    assert.ok(google, '应有 google 选项')
    assert.notEqual(
      google!.textContent,
      '谷歌翻译',
      `英文界面下 google 选项文案应被改写，实际=${google!.textContent}`,
    )
    assert.ok((google!.textContent ?? '').trim().length > 0, '改写后不能为空')
    assert.notEqual(bing?.textContent, '微软翻译', '英文界面下 bing 选项文案应被改写')
  })

  it('可见的自绘 select 标签 / 服务名不再停在硬编码中文', () => {
    const labels = [
      ...document.querySelectorAll<HTMLElement>(
        '.settings-v2-select-label, .settings-v2-service-identity strong',
      ),
    ]
    const stuck = labels.filter((n) => {
      const text = (n.textContent ?? '').trim()
      return text === '谷歌翻译' || text === '微软翻译'
    })
    assert.deepEqual(
      stuck.map((n) => n.textContent?.trim()),
      [],
      '这些节点应已按语言包改写',
    )
  })

  it('侧栏导航文案走英文文案表（不再全是中文）', () => {
    const navLinks = [...document.querySelectorAll<HTMLElement>('.settings-v2-nav-item')]
    assert.ok(navLinks.length > 0, '应有导航项')
    const cjk = navLinks.filter((n) => /[\u4e00-\u9fff]/.test(n.textContent ?? ''))
    assert.equal(
      cjk.length,
      0,
      `英文文案表下不应有中文导航（${cjk.map((n) => n.textContent?.trim()).join(' | ')}）`,
    )
  })

  it('卡片标题不残留纯 key（`ui_xxxxxxxx` 形态）', () => {
    const leftovers = [
      ...document.querySelectorAll<HTMLElement>(
        '.settings-v2-card-group > header h2, .settings-v2-scene-card strong',
      ),
    ].filter((n) => /^ui_[0-9a-f]{8}$/.test((n.textContent ?? '').trim()))
    assert.deepEqual(
      leftovers.map((n) => n.textContent),
      [],
      '不应把 i18n key 本身显示出来',
    )
  })
})
