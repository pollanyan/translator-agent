/**
 * 内容脚本：「禁用的网站」⇒ **整页不翻**（2026-11-25 · ALIGNMENT F-075）。
 *
 * 原版逐字证据：
 * - `blockUrls`：`XP(url, t)`（`content_main/mK_2.js:18084-18089`）
 *   = `gt(url, [...NV, ...t])`（`NV` = `content_main/je.js:495-512` 的 15 条内置）；
 *   命中 ⇒ 整页不翻（`R9e()`，`content_main/entry.js:112403`：
 *   `if (!e.isBlockByUrl) { … initPage(); }`）。
 * - `userBlockUrls`：content_guard 的 `We()`
 *   （`content_guard-entry-auto/entry.js:766-773`）⇒ 同样整页不翻。
 *
 * 与「从不翻译此网站」（`translationUrlPattern.excludeMatches`）的区别：
 * 后者**只关自动翻译**，手动翻译照常；前者**手动也不翻**。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { DEFAULT_BATCH_LIMITS } from '../../src/shared/batching.ts'
import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import { flush, installChromeMock, installDom, type Installed, type MockState } from './mock-env.ts'

const PAGE_HTML = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>Original page title</title></head>
  <body>
    <main>
      <h1>Article heading</h1>
      <p>This is the first paragraph with enough words to be translated.</p>
      <p>Here is another paragraph that should also go through the pipeline.</p>
    </main>
  </body>
</html>`

let installed: Installed
let dom: ReturnType<typeof installDom>
let state: MockState
let translateCalls = 0

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  switch (msg.type) {
    case 'config:get': {
      const { settings } = parseUserSettings({
        targetLanguage: 'zh-CN',
        userBlockUrls: ['example.com'],
      })
      return {
        ok: true,
        data: { value: settings, rich: null, batch: DEFAULT_BATCH_LIMITS, ruleIds: [] },
      }
    }
    case 'translate:with-service': {
      translateCalls++
      const texts = (msg.payload?.texts as string[]) ?? []
      return { ok: true, data: { text: texts.map((t) => `译:${t}`), serviceIds: ['bing'] } }
    }
    case 'detect:language':
      return {
        ok: true,
        data: {
          results: ((msg.payload?.texts as string[]) ?? []).map((text) => ({ text, lang: 'en' })),
        },
      }
    default:
      return { ok: true, data: {} }
  }
}

before(async () => {
  installed = installChromeMock({ sendMessage: respond })
  state = installed.state
  dom = installDom(PAGE_HTML, 'https://example.com/page')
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

describe('内容脚本：命中「禁用的网站」⇒ 整页不翻', () => {
  it('页面启动时不翻译', () => {
    assert.equal(translateCalls, 0, '屏蔽页不发起任何翻译请求')
  })

  it('手动触发翻译同样被挡（原版 R9e / content_guard We()）', async () => {
    translateCalls = 0
    dispatch({
      type: 'translate:start',
      payload: { to: 'zh-CN', from: 'en', area: 'body', toPageEnd: true },
    })
    await flush(30)
    assert.equal(translateCalls, 0, '屏蔽页手动翻译也不翻（原版语义：整页不翻）')
    assert.doesNotMatch(document.body.innerHTML, /译:/, '页面不应出现译文')
  })
})
