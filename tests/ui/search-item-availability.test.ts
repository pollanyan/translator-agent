/**
 * 搜索条目的**可用性过滤**与**目标可达性**（F-357）。
 *
 * 背景：原版 `_Pe(e)` @4547104 构建搜索索引时有**两道**过滤：
 *   ① `if (e.itemAvailability?.[r.id] === false) continue`（功能不可用 ⇒ 不进搜索）
 *   ② `let i = n.get(r.route); if (!i) continue`（导航页不存在 ⇒ 不进搜索）
 *
 * 我们此前只实现了 ② ⇒ 「导航页存在、目标控件不存在」的条目会漏进搜索 ⇒
 * 用户搜得到、点下去 `applyRouteTarget()` 的 `querySelector` 取不到 ⇒
 * **静默无反应**（真机实测 13 条死条目）。
 *
 * 本测试钉死：
 * - 可用性表里标 `false` 的条目**不进搜索**；
 * - 每个**可用**条目的 id 都**存在于 DOM**（含运行时生成的 section / panel 根）；
 * - `ai-assistant.catalog` / `terms.catalog` 挂在 **panel 根**上（对齐原版），
 *   不再挂在会被分组丢弃的 `card-head > h2` 上。
 */
import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from '../entry/mock-env.ts'
import {
  ITEM_AVAILABILITY,
  isItemAvailable,
} from '../../src/ui/options-modern/item-availability.ts'
import { ORIGINAL_SEARCH_REGISTRY } from '../../src/ui/options-modern/search-registry.ts'
import type { buildSearchEntries as BuildSearchEntries } from '../../src/ui/options-modern/index.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>
/**
 * 搜索索引构建函数。
 *
 * ⚠️ 必须**动态 import**：`options-modern/index.ts` 在**模块顶层**就访问
 *   `document.readyState` ⇒ 静态 import 会在 DOM 装好之前执行 ⇒ 崩。
 */
let buildSearchEntries: typeof BuildSearchEntries

before(async () => {
  installed = installChromeMock({
    sendMessage: (message: unknown) => {
      const msg = message as { type: string }
      if (msg.type === 'config:get') return { ok: true, data: { value: {} } }
      if (msg.type === 'services:list') return { ok: true, data: { services: [] } }
      if (msg.type === 'rule:match') return { ok: true, data: { total: 808, matched: [] } }
      return { ok: true, data: {} }
    },
  })
  dom = installDom('options.html')
  const mod = await import('../../src/ui/options-modern/index.ts')
  buildSearchEntries = mod.buildSearchEntries
  await flush(12)
})

after(() => {
  dom.restore()
  installed.restore()
})

describe('搜索条目的可用性过滤（F-357）', () => {
  it('ITEM_AVAILABILITY 里标 false 的条目不进搜索', () => {
    const unavailable = Object.entries(ITEM_AVAILABILITY)
      .filter(([, v]) => v === false)
      .map(([k]) => k)
    assert.ok(unavailable.length > 0, '可用性表不应为空')

    const ids = buildSearchEntries().map((e) => e.id)
    for (const id of unavailable) {
      assert.ok(
        !ids.includes(id),
        `条目「${id}」已标记为不可用（功能未实现），不应出现在搜索结果里`,
      )
    }
  })

  it('每个可用条目的目标都存在于 DOM（搜得到就能点到）', async () => {
    const missing: string[] = []
    for (const record of ORIGINAL_SEARCH_REGISTRY) {
      if (!isItemAvailable(record.id)) continue
      // 导航页存在才有意义；页不存在的条目由原版的 `if (!i) continue` 过滤
      const pageExists = document.querySelector(
        `.settings-v2-panel[data-section="${record.route}"]`,
      )
      if (!pageExists) continue
      // ⚠️ `services.*` 的场景行由 **legacy** `options/index.ts` 的
      //   `renderSceneServices()` 运行时生成（`row.dataset.settingsTarget`）
      //   ⇒ 本测试只加载了现代页 bundle ⇒ 这 3 条不在 DOM 里。
      //   它们由 `tests/ui/search-legacy-scene-targets.test.ts` 单独覆盖
      //   （legacy 入口模块是模块级状态，只能加载一次 ⇒ 必须分文件）。
      if (record.route === 'services') continue
      if (!document.querySelector(`[data-settings-target="${record.id}"]`)) {
        missing.push(`${record.id}（${record.label}）`)
      }
    }
    assert.equal(
      missing.length,
      0,
      `以下可用条目在 DOM 里找不到 data-settings-target ⇒ 搜得到但点不动：\n  ${missing.join('\n  ')}`,
    )
  })

  it('ai-assistant.catalog / terms.catalog 挂在 panel 根上（原版结构）', () => {
    const ai = document.querySelector<HTMLElement>(
      '.settings-v2-panel[data-section="ai"][data-settings-target="ai-assistant.catalog"]',
    )
    assert.ok(ai, 'AI 专家页的 panel 根应有 data-settings-target="ai-assistant.catalog"')
    const terms = document.querySelector<HTMLElement>(
      '.settings-v2-panel[data-section="terms"][data-settings-target="terms.catalog"]',
    )
    assert.ok(terms, '术语库页的 panel 根应有 data-settings-target="terms.catalog"')
    // ⚠️ 不能同时留在 `card-head > h2` 上：分组时 `card-head` 被整块丢弃
    //   （`general-layout.ts` 的 `legacy.replaceChildren(...keep)`）⇒
    //   运行时 DOM 里会**没有**这个 target ⇒ 搜索点了没反应。
    const h2 = document.querySelector('h2[data-settings-target="terms.catalog"]')
    assert.equal(h2, null, 'terms.catalog 不应同时挂在 card-head 的 h2 上')
  })
})
