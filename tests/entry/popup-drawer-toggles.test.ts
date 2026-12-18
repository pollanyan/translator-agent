/**
 * popup「更多功能」抽屉里的**四个设置开关**（原版 `drawerPatch`，B3–B6）。
 *
 * 这四个开关在此前所有测试里**零覆盖** —— 它们是懒创建的抽屉里的复选框，
 * 只有展开抽屉并勾选/取消才会走到 `drawerPatch()` 的四个 case：
 *
 * | 开关 | 原版 | 写入的 patch |
 * |---|---|---|
 * | `force-all` | B3 `translationArea: he ? "body" : "main"`（popup.js:93736） | `{ translationArea }` |
 * | `nav-translate` | B4 `generalRule["preTranslateLimiter.add"]["side.enableTranslate"]` | 完整 `generalRule.preTranslateLimiter` |
 * | `cache-translate` | B5 `{ cache: bool }`（本项目用 `cache.enabled`） | `{ cache: { enabled } }` |
 * | `edit-translation` | B6 `config.enableEditTranslation` | `{ enableEditTranslation }` |
 *
 * 另外覆盖成功后的两个副作用（原版 B4/B6）：
 * - `navTranslate` ⇒ 100ms 后补发 `translate:page`；
 * - `editTranslation` ⇒ 立即发 `edit:toggle`。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

const byId = (id: string) => document.getElementById(id) as HTMLElement
/** 记录每次 `config:set` 的 patch。 */
const patches: Record<string, unknown>[] = []
const sentTypes: string[] = []
/** `config:set` 是否失败。 */
let setFails = false

before(async () => {
  installed = installChromeMock({
    sendMessage: (message: unknown) => {
      const msg = message as { type: string; payload?: Record<string, unknown> }
      sentTypes.push(msg.type)
      switch (msg.type) {
        case 'services:list':
          return {
            ok: true,
            data: { services: [{ id: 'bing', name: '微软翻译', group: 'free' }] },
          }
        case 'config:get':
          return {
            ok: true,
            data: {
              value: {
                translationService: 'bing',
                generalRule: { preTranslateLimiter: { 'side.enableTranslate': false } },
                cache: { enabled: false },
              },
            },
          }
        case 'config:set': {
          if (setFails) return { ok: false, error: { code: 'x', message: '保存失败' } }
          const patch = (msg.payload?.patch ?? {}) as Record<string, unknown>
          patches.push(patch)
          return { ok: true, data: { value: patch } }
        }
        case 'status:query':
          return {
            ok: true,
            data: { translated: false, mode: 'dual', translatedCount: 0, running: false },
          }
        case 'ai-settings:get':
          return { ok: true, data: { settings: { enableAiContext: false } } }
        case 'service-ai-settings:get':
          return { ok: true, data: { enableAiContext: false } }
        default:
          return { ok: true, data: {} }
      }
    },
    tabsSendMessage: async () => undefined,
  })
  dom = installDom('popup.html')
  await import('../../src/ui/popup/index.ts')
  await flush(10)
})

after(() => {
  dom.restore()
  installed.restore()
})

/** 展开「更多功能」抽屉（懒创建 ⇒ 必须先点开）。 */
async function openMoreDrawer(): Promise<void> {
  const button = byId('open-more') as HTMLButtonElement
  button.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
  await flush(10)
}

/** 勾选/取消某个开关并等异步。 */
async function toggleSwitch(id: string, checked: boolean): Promise<void> {
  const input = byId(id) as HTMLInputElement
  input.checked = checked
  input.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  await flush(12)
  // 抽屉里的 `navTranslate` 副作用是 100ms 定时器 ⇒ 等真实时间
  await new Promise((r) => setTimeout(r, 160))
  await flush(4)
}

describe('popup 抽屉开关（drawerPatch 四个 case）', () => {
  it('抽屉可展开，四个开关都在', async () => {
    await openMoreDrawer()
    for (const id of ['force-all', 'nav-translate', 'cache-translate', 'edit-translation']) {
      assert.ok(byId(id), `抽屉里应有 #${id}`)
    }
  })

  it('force-all（B3）⇒ patch 只有 translationArea', async () => {
    await openMoreDrawer()
    patches.length = 0
    await toggleSwitch('force-all', true)
    const patch = patches.at(-1)
    assert.ok(patch, '应发出 config:set')
    assert.equal(patch?.translationArea, 'body', '勾选 ⇒ body')
    // 取消 ⇒ main
    patches.length = 0
    await toggleSwitch('force-all', false)
    assert.equal(patches.at(-1)?.translationArea, 'main', '取消 ⇒ main')
  })

  it('force-all 勾选即按新口径重翻，并置灰禁用 nav-translate（body 下后者无效）', async () => {
    await openMoreDrawer()
    sentTypes.length = 0
    await toggleSwitch('force-all', true)
    assert.ok(sentTypes.includes('translate:page'), '应补发 translate:page 让改动立即生效')
    const nav = byId('nav-translate') as HTMLInputElement
    assert.equal(nav.disabled, true, 'body 口径下侧栏翻译开关无效 ⇒ 应禁用')
    assert.ok(nav.closest('.drawer-item')?.classList.contains('is-disabled'))
    sentTypes.length = 0
    await toggleSwitch('force-all', false)
    assert.equal(nav.disabled, false, 'main 口径下恢复可用')
    assert.ok(sentTypes.includes('translate:page'))
  })

  it('nav-translate（B4）⇒ 写入嵌套的 preTranslateLimiter', async () => {
    await openMoreDrawer()
    patches.length = 0
    await toggleSwitch('nav-translate', true)
    const patch = patches.at(-1) as
      { generalRule?: { preTranslateLimiter?: Record<string, unknown> } } | undefined
    assert.ok(patch?.generalRule, '应带 generalRule')
    assert.equal(
      patch?.generalRule?.preTranslateLimiter?.['side.enableTranslate'],
      true,
      '应写入 side.enableTranslate=true',
    )
  })

  it('nav-translate（B4 副作用）⇒ 100ms 后补发 translate:page', async () => {
    await openMoreDrawer()
    sentTypes.length = 0
    await toggleSwitch('nav-translate', true)
    assert.ok(
      sentTypes.includes('translate:page'),
      `应补发 translate:page（实际 ${sentTypes.join(',')}）`,
    )
  })

  it('cache-translate（B5）⇒ patch 里是 cache.enabled', async () => {
    await openMoreDrawer()
    patches.length = 0
    await toggleSwitch('cache-translate', true)
    const patch = patches.at(-1) as { cache?: { enabled?: boolean } } | undefined
    assert.ok(patch?.cache, '应带 cache')
    assert.equal(patch?.cache?.enabled, true, '本项目用 cache.enabled 承载原版 cache:bool')
  })

  it('edit-translation（B6）⇒ 写 enableEditTranslation 并立即发 edit:toggle', async () => {
    await openMoreDrawer()
    patches.length = 0
    sentTypes.length = 0
    await toggleSwitch('edit-translation', true)
    assert.equal(patches.at(-1)?.enableEditTranslation, true, '应写 enableEditTranslation')
    assert.ok(sentTypes.includes('edit:toggle'), '应立即同步 contenteditable 状态')
  })

  it('config:set 失败 ⇒ 开关回滚 + 显示错误', async () => {
    await openMoreDrawer()
    setFails = true
    try {
      const input = byId('force-all') as HTMLInputElement
      const before = input.checked
      input.checked = !before
      input.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
      await flush(12)
      assert.equal(input.checked, before, '失败后应回滚勾选态')
      const status = document.getElementById('status')
      assert.ok(status && (status.textContent ?? '').length > 0, '应显示错误文案')
    } finally {
      setFails = false
      // 复位，避免影响后续用例
      const input = byId('force-all') as HTMLInputElement
      input.checked = false
    }
  })
})
