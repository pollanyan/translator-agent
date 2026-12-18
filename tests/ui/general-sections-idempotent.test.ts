/**
 * `buildGeneralSections()` 的**幂等性**（F-291，v0.0.316）。
 *
 * ## 发现的经过
 *
 * 真实浏览器里打开 `dist/options.html#general`，采到：
 * `.settings-v2-panel[data-section="general"]` = **3 个**
 * （`general-page` ×1 + `settings-v2-webpage-page` ×2），
 * `.settings-v2-section` = **15 张**（应为 8）。
 *
 * 用户看到的是「阅读方式 / 译文样式 / 段落与加载 / 翻译范围 / 连续翻译 /
 * 规则与例外 / 高级选项」**整段出现两遍**。
 *
 * ## 根因
 *
 * `buildGeneralSections()` 被调用两次：
 *   ① 首建 —— `options-modern/index.ts:730`
 *   ② 语言包到位后重建 —— `rebuildGeneralCardsForLocale()` → `index.ts:1718`
 *
 * 函数体每次都 `createEl()` 新建 `settings-v2-webpage-page` 与
 * `settings-v2-basic-page` 并 append，**旧的不清理** ⇒ 第二次调用变成叠加。
 *
 * ## 为什么这个测试能抓到
 *
 * `tests/entry/options-modern-shell.test.ts` 只跑一次组装，因此**抓不到**
 * （实测回退代码后该文件仍 15/15 通过）。必须**显式连调两次**。
 */

import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { afterEach, beforeEach, describe, it } from 'node:test'

import { buildGeneralSections } from '../../src/ui/options-modern/general-layout.ts'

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
})

afterEach(() => {
  dom.window.close()
})

const options = {
  readingMode: 'dual',
  translationArea: 'main',
  onReadingModeChange: () => {},
  onAreaChange: () => {},
}

/** 造一个最小可用的 `#general` section（`buildGeneralSections` 的入参）。 */
function makeGeneralSection(): HTMLElement {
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
  return document.getElementById('mt-general') as HTMLElement
}

describe('buildGeneralSections 幂等（F-291）', () => {
  it('连调两次不会重复插入 panel / 卡片', () => {
    const section = makeGeneralSection()

    buildGeneralSections(section, null, options)
    const after1 = {
      genPanels: document.querySelectorAll('.settings-v2-panel[data-section="general"]').length,
      webPages: document.querySelectorAll('.settings-v2-webpage-page').length,
      basicPages: document.querySelectorAll('.settings-v2-basic-page').length,
      nested: document.querySelectorAll('.settings-v2-basic-page .settings-v2-basic-page').length,
    }

    // 第二次调用模拟「语言包到位后重建」
    buildGeneralSections(section, null, options)
    const after2 = {
      genPanels: document.querySelectorAll('.settings-v2-panel[data-section="general"]').length,
      webPages: document.querySelectorAll('.settings-v2-webpage-page').length,
      basicPages: document.querySelectorAll('.settings-v2-basic-page').length,
      nested: document.querySelectorAll('.settings-v2-basic-page .settings-v2-basic-page').length,
    }

    assert.equal(
      after1.genPanels,
      2,
      `首次应为 general-page + webpage-page 两个，实测 ${after1.genPanels}`,
    )
    assert.equal(after2.genPanels, after1.genPanels, '重建后 panel 数必须不变')
    assert.equal(after2.webPages, 1, `webpage-page 必须恰好 1 个，实测 ${after2.webPages}`)
    assert.equal(after2.basicPages, 1, `basic-page 必须恰好 1 个，实测 ${after2.basicPages}`)
    assert.equal(after2.nested, 0, 'basic-page 不能自我嵌套')
  })

  it('重建后卡片总数仍是 8（不翻倍）', () => {
    const section = makeGeneralSection()
    buildGeneralSections(section, null, options)
    const n1 = document.querySelectorAll(
      '.settings-v2-panel[data-section="general"] .settings-v2-section',
    ).length
    buildGeneralSections(section, null, options)
    const n2 = document.querySelectorAll(
      '.settings-v2-panel[data-section="general"] .settings-v2-section',
    ).length
    assert.equal(n1, 8, `首次应 8 张卡，实测 ${n1}`)
    assert.equal(n2, 8, `重建后仍应 8 张，实测 ${n2}（翻倍说明未清理旧节点）`)
  })
})
