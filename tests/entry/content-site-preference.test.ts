/**
 * 内容脚本：「从不翻译此网站」的语义（v0.0.50 · ALIGNMENT F-064；
 * 2026-11-25 载体改为顶层配置 `translationUrlPattern`，ALIGNMENT F-075）。
 *
 * 原版口径：More 抽屉的「不自动翻译」= 把 hostname 写进
 * `translationUrlPattern.excludeMatches`，而该列表**只在自动翻译判定里生效**
 * （原版 `mpt()`，content_main/entry.js:111721-111724：
 * `if (r && gt(e.url, e.config.translationUrlPattern.excludeMatches)) r = false;`）
 * ⇒ 只关掉「打开页面即自动翻译」，**手动点「翻译」照常翻译**。
 *
 * 本项目此前把 `never` 当成「本页完全不翻译」（比原版更严）⇒ 本测试固定原版口径：
 * ① 命中 `excludeMatches` + 手动触发 ⇒ 仍会翻译；
 * ② 命中 `excludeMatches` + 页面启动 ⇒ 不自动翻译。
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
        translationUrlPattern: { matches: [], excludeMatches: ['example.com'] },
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

describe('内容脚本：「从不翻译此网站」只关自动翻译', () => {
  it('页面启动时（命中 excludeMatches）不自动翻译', () => {
    assert.equal(translateCalls, 0, '命中 excludeMatches 不触发自动翻译请求')
  })

  it('手动触发翻译时不被 excludeMatches 拦下（原版口径）', async () => {
    translateCalls = 0
    dispatch({
      type: 'translate:start',
      payload: { to: 'zh-CN', from: 'en', area: 'body', toPageEnd: true },
    })
    await flush(30)
    assert.ok(translateCalls >= 1, '手动翻译应照常发起请求（原版 excludeMatches 不阻止手动翻译）')
    assert.match(document.body.innerHTML, /译:/, '译文应落到页面上')
  })
})
