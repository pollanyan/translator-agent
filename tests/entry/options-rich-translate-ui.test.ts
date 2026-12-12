/**
 * 服务级「启用富文本翻译」的 **UI 写入路径**（2026-12-12 · F-363 续）。
 *
 * 原版证据（`recovery-v1.35.4-unpack/original-1354/options_v2.js`）：
 * - 写入 `NDe()`（@4247526）：
 *   ```js
 *   let i = wSt(e.translationMode, n)   // wSt @4256829：模式 → 键名
 *   let o = {translationServices:{[t]:{[n]: r, [i]: r}}}   // ← 同时写两个键
 *   ```
 *   ⇒ 写一个值时**同时**写「基础键」与「当前模式专属键」。
 * - 显示 `HDe()`（@4254326）：模式专属键优先，缺失才回落基础键。
 *
 * ⚠️ 与 `tests/background/service-rich-translate.test.ts` 的分工：
 * 那边锁**判定侧**（resolver / computeRichConfig），这边锁**写入侧**
 * （UI 真的写了哪些键、模式切换后显示值是否跟着变）。
 */

import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, it } from 'node:test'

import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

/** 每次 `config:set` 的 patch。 */
const sentPatches: Record<string, unknown>[] = []

/** `config:get` 返回的配置（可按用例改）。 */
let settingsValue: Record<string, unknown> = {}

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  switch (msg.type) {
    case 'config:get':
      return {
        ok: true,
        data: { value: parseUserSettings(settingsValue).settings },
      }
    case 'config:set':
      sentPatches.push((msg.payload?.patch ?? {}) as Record<string, unknown>)
      return { ok: true, data: { value: {} } }
    case 'services:list':
      return {
        ok: true,
        data: { services: [{ id: 'bing', name: '微软翻译', group: 'free' }] },
      }
    case 'ai-settings:get':
    case 'service-ai-settings:get':
      return { ok: true, data: { value: {}, defaults: {} } }
    case 'service:test':
      return { ok: true, data: { sample: '示例', latencyMs: 1 } }
    default:
      return { ok: true, data: {} }
  }
}

before(async () => {
  installed = installChromeMock({ sendMessage: respond })
  dom = installDom('options.html')
  await import('../../src/ui/options/index.ts')
  await flush(10)
})

after(() => {
  dom.restore()
  installed.restore()
})

beforeEach(() => {
  sentPatches.length = 0
  settingsValue = {}
})

const byId = (id: string) => document.getElementById(id) as HTMLElement | null

/** 打开微软翻译的配置抽屉。 */
async function openBingEditor(): Promise<void> {
  const row = document.querySelector<HTMLElement>('.settings-v2-service')
  assert.ok(row, '服务列表应有微软翻译行')
  const config = Array.from(row.querySelectorAll<HTMLElement>('button, a')).find((b) =>
    (b.textContent ?? '').includes('配置'),
  )
  assert.ok(config, '应有「配置」按钮')
  config.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
  await flush(8)
}

describe('富文本开关：写入基础键 + 当前模式专属键', () => {
  it('双语模式下关掉 ⇒ 同时写 enableRichTranslate 与 dualEnableRichTranslate', async () => {
    await openBingEditor()
    const rich = byId('free-rich') as HTMLInputElement
    assert.ok(rich, '抽屉里应有富文本开关')
    assert.equal(rich.checked, true, '出厂默认是开')

    rich.checked = false
    rich.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(8)

    const patch = sentPatches.find((p) => p.serviceRichTranslate !== undefined)
    assert.ok(patch, '应发出 serviceRichTranslate 补丁')
    const map = patch.serviceRichTranslate as Record<
      string,
      {
        enableRichTranslate?: boolean
        dualEnableRichTranslate?: boolean
        translationEnableRichTranslate?: boolean
      }
    >
    assert.equal(map.bing.enableRichTranslate, false, '基础键应写 false')
    assert.equal(map.bing.dualEnableRichTranslate, false, '双语专属键应写 false')
    assert.equal(
      map.bing.translationEnableRichTranslate,
      undefined,
      '仅译文专属键不该被写（当前不是该模式）',
    )
  })

  it('切到仅译文模式后再关 ⇒ 写 translationEnableRichTranslate（保留双语键）', async () => {
    // 先在双语模式关一次（写基础键 + 双语键）。
    await openBingEditor()
    const rich = byId('free-rich') as HTMLInputElement
    rich.checked = false
    rich.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(8)

    // 切到仅译文模式。
    const mode = byId('s-mode') as HTMLSelectElement
    mode.value = 'translation'
    mode.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(4)

    // 再开一次（此时应写基础键 + 仅译文键）。
    sentPatches.length = 0
    rich.checked = true
    rich.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(8)

    const patch = sentPatches.find((p) => p.serviceRichTranslate !== undefined)
    assert.ok(patch, '应发出 serviceRichTranslate 补丁')
    const map = patch.serviceRichTranslate as Record<
      string,
      {
        enableRichTranslate?: boolean
        dualEnableRichTranslate?: boolean
        translationEnableRichTranslate?: boolean
      }
    >
    assert.equal(map.bing.enableRichTranslate, true, '基础键应写 true')
    assert.equal(map.bing.translationEnableRichTranslate, true, '仅译文专属键应写 true')
    assert.equal(
      map.bing.dualEnableRichTranslate,
      false,
      '双语专属键必须保留上一次的值（不能被覆盖掉）',
    )
  })
})

describe('富文本开关：显示值随翻译模式变（原版 HDe()）', () => {
  it('切模式后抽屉里的开关显示值跟着变', async () => {
    await openBingEditor()
    const rich = byId('free-rich') as HTMLInputElement

    // 双语模式下关掉。
    rich.checked = false
    rich.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(8)
    assert.equal(rich.checked, false)

    // 切到仅译文模式 ⇒ 该模式没有专属值 ⇒ 应回落到基础键（false）。
    const mode = byId('s-mode') as HTMLSelectElement
    mode.value = 'translation'
    mode.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(4)
    assert.equal(rich.checked, false, '仅译文模式缺专属键 ⇒ 回落基础键（false）')

    // 切回双语模式 ⇒ 双语专属键是 false ⇒ 仍显示 false。
    mode.value = 'dual'
    mode.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(4)
    assert.equal(rich.checked, false, '双语专属键为 false ⇒ 显示 false')
  })
})
