/**
 * 内容脚本：`mutationBlockUrls` ⇒ **整个动态重扫不挂**（v0.0.63 · ALIGNMENT F-076）。
 *
 * 原版逐字证据：
 * - `Lr()`（`content_main/mK_2.js:18376`）：
 *   `let isMutationTranslationExcludeUrl = gt(url, config.mutationBlockUrls);`
 * - 消费点 `content_main/entry.js:24727`（mutation 观察器早退）与
 *   `:24791`（**不注册 dynamicContainerObserver**）
 *   ⇒ 网址命中 ⇒ 页面此后新增的内容**不补翻**。
 *
 * 出厂 `["*.larkoffice.com", "*.larksuite.com"]`
 * （`recovery-v1.34.4-functions/original-default-config.content.json`）。
 *
 * 本测试用「MutationObserver.observe 是否被调用」做判据 —— 内容脚本里**只有**
 * 动态重扫（`dynamic-rescan.ts` 的 `newObserver`）会 new 一个 MutationObserver，
 * 且它 observe 的目标是 `document.body`（`src/content/index.ts:1609`）。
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
    </main>
  </body>
</html>`

/** MutationObserver.observe 的调用记录（动态重扫挂载的唯一入口）。 */
const observedTargets: string[] = []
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
        mutationBlockUrls: ['example.com'],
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
  const Original = (globalThis as { MutationObserver?: unknown }).MutationObserver
  class Spy extends (Original as new () => MutationObserver) {
    override observe(target: Node, options?: MutationObserverInit): void {
      observedTargets.push(
        target === (globalThis as { document?: Document }).document?.body
          ? 'body'
          : String((target as Element)?.tagName ?? 'unknown'),
      )
      super.observe(target, options)
    }
  }
  ;(globalThis as { MutationObserver?: unknown }).MutationObserver = Spy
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

describe('内容脚本：mutationBlockUrls ⇒ 动态重扫不挂', () => {
  it('命中 mutationBlockUrls ⇒ 不注册 MutationObserver（原版 entry.js:24791）', async () => {
    dispatch({ type: 'translate:start', payload: { to: 'zh-CN', area: 'body', toPageEnd: true } })
    await flush(40)

    assert.ok(translateCalls >= 1, '首轮应发起翻译请求')
    assert.deepEqual(
      observedTargets,
      [],
      '命中 mutationBlockUrls ⇒ 不应 observe 任何节点（原版：不注册动态容器观察器）',
    )
  })

  it('新增段落不补翻（观察器未挂 ⇒ 不会有任何补翻请求）', async () => {
    const afterFirst = translateCalls
    const added = document.createElement('p')
    added.textContent = 'A brand new paragraph that appears after the page was translated.'
    document.querySelector('main')?.appendChild(added)
    await flush(60)

    assert.equal(
      translateCalls,
      afterFirst,
      '命中 mutationBlockUrls ⇒ 新增段落不应触发补翻（原版 entry.js:24791）',
    )
  })
})
