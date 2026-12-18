/**
 * 翻译模式切换：**未翻译**页面切模式 ⇒ 直接开始翻译（对齐原版）。
 *
 * 原版 `switchTranslationMode()`（content_main/entry.js:116321）：
 * ```js
 * if (getPageStatus() === "Original") { translatePage(...); return; }
 * globalThis.immersiveTranslateSwitchTranslateState(mode);
 * ```
 * ⚠️ 2026-12-15 用户反馈：新插件在未翻译页面切换「仅译文 / 双语对照」
 * 什么都不发生；原插件会直接执行翻译。本测试守住该行为。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { DEFAULT_BATCH_LIMITS } from '../../src/shared/batching.ts'
import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import {
  flush,
  installChromeMock,
  installDom,
  type Installed,
  type MockState,
} from '../entry/mock-env.ts'

const PAGE_HTML = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>Original page title</title></head>
  <body>
    <main>
      <h1>Article heading</h1>
      <p>This is the first paragraph with enough words to be translated.</p>
    </main>
  </body>
</html>`

const WRAPPER = '[class*="immersive-translate-target-wrapper"]'

let installed: Installed
let dom: ReturnType<typeof installDom>
let state: MockState
let translateCalls = 0
/**
 * 桩里的 `translationMode`（模拟后台 `toggle:mode` 先写配置、再发 `mode:changed`）。
 * 内容脚本 `translatePage()` 每次都重读配置，所以这里必须跟着切。
 */
let configMode: 'dual' | 'translation' = 'dual'

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  switch (msg.type) {
    case 'config:get': {
      const { settings } = parseUserSettings({
        targetLanguage: 'zh-CN',
        translationMode: configMode,
      })
      return {
        ok: true,
        data: { value: settings, rich: null, batch: DEFAULT_BATCH_LIMITS, ruleIds: [] },
      }
    }
    case 'translate:with-service': {
      translateCalls += 1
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
  // installDom 的 IntersectionObserver 桩从不报「相交」⇒ 段落永远不会入队。
  // 真实浏览器里视口内的段落会立刻被观察器报到 ⇒ 这里等价地立刻回调。
  class VisibleImmediatelyObserver {
    private readonly callback: IntersectionObserverCallback
    constructor(callback: IntersectionObserverCallback) {
      this.callback = callback
    }
    observe(target: Element): void {
      this.callback(
        [{ target, isIntersecting: true, intersectionRatio: 1 } as IntersectionObserverEntry],
        this as unknown as IntersectionObserver,
      )
    }
    unobserve(): void {}
    disconnect(): void {}
    takeRecords(): IntersectionObserverEntry[] {
      return []
    }
  }
  ;(globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver =
    VisibleImmediatelyObserver
  await import('../../src/content/index.ts')
  await flush(8)
})

after(() => {
  dom.restore()
  installed.restore()
})

function dispatch(message: unknown): void {
  const listener = state.messageListeners[0]
  if (!listener) throw new Error('content 未注册 onMessage 监听器')
  void listener(message, {}, () => {})
}

describe('模式切换 · 未翻译页面', () => {
  it('切「仅译文」⇒ 直接按新模式开始翻译', async () => {
    assert.equal(translateCalls, 0, '初始不应有翻译请求')
    configMode = 'translation'
    dispatch({ type: 'mode:changed', payload: { mode: 'translation' } })
    // 批次窗口 = 250ms 起、1500ms 强制发（对齐原版 `XWe`）⇒ 等真实时间。
    await new Promise((resolve) => setTimeout(resolve, 1800))
    await flush(20)
    assert.ok(translateCalls >= 1, '未翻译时切模式应直接发起翻译（原版 Original 分支）')
    assert.match(
      document.querySelector('main p')?.textContent ?? '',
      /^译:/,
      '应按新模式（仅译文）渲染：译文写回原文位置',
    )
    assert.equal(document.querySelectorAll(WRAPPER).length, 0, '仅译文模式不应出现双语 wrapper')
  })
})
