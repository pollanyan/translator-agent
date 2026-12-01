/**
 * 内容脚本渲染期的同语系背景主题（原版 `k9()`，entry.js:17842-17857）。
 *
 * 出厂 `sameLangTranslationTheme = background`：双语模式下，当段落语言与
 * 目标语言同语系（此处 zh-CN → ja，皆 cjk），译文 wrapper 必须带
 * `immersive-translate-target-translation-theme-background` 类，
 * 使 inject.css 的背景色规则命中。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { DEFAULT_BATCH_LIMITS } from '../../src/shared/batching.ts'
import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import { flush, installChromeMock, installDom, type Installed, type MockState } from './mock-env.ts'

const PAGE_HTML = `<!doctype html>
<html lang="zh-CN">
  <head><meta charset="utf-8" /><title>中文标题</title></head>
  <body><main><p>这是一段足够长的中文正文，用来触发同语系背景主题的渲染路径。</p></main></body>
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
        targetLanguage: 'ja',
        sameLangTranslationTheme: 'background',
        generalRule: { translationTheme: 'none' },
      })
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
    case 'translate:with-service': {
      translateCalls++
      const texts = (msg.payload?.texts as string[]) ?? []
      return { ok: true, data: { text: texts.map((t) => `訳:${t}`), serviceIds: ['bing'] } }
    }
    case 'detect:language':
      return {
        ok: true,
        data: {
          results: ((msg.payload?.texts as string[]) ?? []).map((text) => ({
            text,
            lang: 'zh-CN',
          })),
        },
      }
    case 'status:changed':
      return { ok: true, data: null }
    default:
      return { ok: true, data: {} }
  }
}

before(async () => {
  installed = installChromeMock({ sendMessage: respond })
  state = installed.state
  dom = installDom(PAGE_HTML)
  await import('../../src/content/index.ts')
  await flush(8)
})

after(() => {
  dom.restore()
  installed.restore()
})

describe('内容脚本 · 同语系背景主题渲染', () => {
  it('zh-CN → ja（同 cjk）⇒ 译文 wrapper 带 background 主题类', async () => {
    const listener = state.messageListeners[0]
    listener(
      {
        type: 'translate:start',
        payload: { to: 'ja', from: 'auto', area: 'body', toPageEnd: true },
      },
      {},
      () => {},
    )
    await flush(40)
    assert.ok(translateCalls >= 1, '至少发起一次翻译请求')
    const html = document.body.innerHTML
    assert.match(html, /訳:/, '译文应落到页面')
    assert.match(
      html,
      /immersive-translate-target-translation-theme-background/,
      '同 cjk 语系译文应带 background 主题类',
    )
  })
})
