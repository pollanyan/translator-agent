/**
 * F-369 回归：**0 段可译的页面**（顶层正文在跨域子帧）翻译启动后，
 * 页面状态仍是 `Translated`（原版 `Xv()` 的 `Mo("Translated")`）。
 *
 * 真机场景：workbuddy 三语分享页顶层 `document.body.innerText` 为空，
 * 文章在 `workbuddy-space-static.codebuddy.work` 子帧。旧实现用
 * `state.translated.size > 0` 当 `translated` 判据 ⇒ 扫到 0 段就报
 * `translated: false` ⇒ popup 主按钮与右键菜单在翻译后仍显示「翻译」。
 *
 * 原版证据：
 * - `RDe()`（`content_main/entry.js:115847`）在 `Original` 态调 `translatePage()`；
 * - `translatePage()` @116045 → `Uvt()` @116229 → `zvt()` @115996 → `Xv()` @25876；
 * - `Xv()` @25876-25890 无条件 `Mo("Translated")`；还原 `$d()` @26230 `Mo("Original")`。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { DEFAULT_BATCH_LIMITS } from '../../src/shared/batching.ts'
import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import { flush, installChromeMock, installDom, type Installed, type MockState } from './mock-env.ts'

const EMPTY_PAGE_HTML = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8" /><title>Empty top frame</title></head>
<body></body></html>`

let installed: Installed
let dom: ReturnType<typeof installDom>
let state: MockState

const statuses: { translated?: boolean; translatedCount?: number }[] = []

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  switch (msg.type) {
    case 'config:get': {
      const { settings } = parseUserSettings({ targetLanguage: 'zh-CN' })
      return {
        ok: true,
        data: {
          value: settings,
          rich: null,
          batch: DEFAULT_BATCH_LIMITS,
          ruleIds: [],
        },
      }
    }
    case 'status:changed':
      statuses.push(msg.payload as { translated?: boolean; translatedCount?: number })
      return { ok: true, data: null }
    default:
      return { ok: true, data: {} }
  }
}

before(async () => {
  installed = installChromeMock({ sendMessage: respond })
  state = installed.state
  dom = installDom(EMPTY_PAGE_HTML)
  await import('../../src/content/index.ts')
  await flush(8)
})

after(() => {
  dom.restore()
  installed.restore()
})

function dispatch(message: unknown): boolean | void {
  const listener = state.messageListeners[0]
  if (!listener) throw new Error('content 未注册 onMessage 监听器')
  return listener(message, {}, () => {})
}

describe('0 段可译页面的页面状态（F-369）', () => {
  it('翻译启动后 status:changed 报 translated=true（不是按已译段数）', async () => {
    statuses.length = 0
    dispatch({ type: 'translate:start', payload: { to: 'zh-CN', from: 'en', area: 'body' } })
    await flush(30)
    assert.ok(statuses.length > 0, '必须上报状态')
    const last = statuses.at(-1)
    assert.equal(last?.translated, true, '0 段可译也必须是 Translated（原版 Xv() 无条件 Mo）')
    assert.equal(last?.translatedCount, 0)
  })

  it('已进入 Translated 后，蒙层切换只改 DOM，不重译（原版 eI() 读 getPageStatus）', async () => {
    // 原版 `toggleTranslationMask()`（content_main/entry.js:115932）：
    // `getPageStatus() === "Translated"` ⇒ 只写根元素 dataset，不动配置。
    // 此前用 `renders.size > 0 || translated.size > 0` 判定 ⇒ 0 段页面
    // 会被当成 Original ⇒ 按 k-mask 变成「重译整页」。
    delete (document.body.dataset as Record<string, string | undefined>)
      .immersiveTranslateRootTranslationTheme
    dispatch({ type: 'toggle:mask', payload: {} })
    await flush(10)
    assert.equal(
      document.body.dataset.immersiveTranslateRootTranslationTheme,
      'mask',
      'Translated 分支直接写 dataset（原版 kne/ei 写 dataset 不写 attribute）',
    )
  })

  it('还原后 status:changed 报 translated=false（原版 $d() 的 Mo("Original")）', async () => {
    statuses.length = 0
    dispatch({ type: 'translate:cancel', payload: {} })
    await flush(20)
    assert.ok(statuses.length > 0)
    assert.equal(statuses.at(-1)?.translated, false)
  })
})
