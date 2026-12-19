/**
 * 内容脚本：`document.body` 为 null 时**跳过翻译**（F-367，2026-12-12）。
 *
 * 缺陷现场（真机复现）：GitHub 仓库页里的 mermaid 子帧
 * （`viewscreen.githubusercontent.com`）在 `readyState === "loading"` 时
 * `document.body` 是 null；而 `translate:start` 由 background 用
 * `chrome.tabs.sendMessage(tabId, …)` 广播到**所有帧** ⇒ 子帧也进了
 * `translatePage()` ⇒ `resolveScanRoot()` 返回 null ⇒
 * `bodyAreaExcludeSelectors()` 读 `root.ownerDocument` 抛
 * `TypeError: Cannot read properties of null (reading 'ownerDocument')`
 * ⇒ 控制台出现 `[content] 翻译失败`。
 *
 * 原版逐字证据：`r4e()`（`recovery-v1.36.5-unpack/original-1365/content_main.js`
 * @2581555）第一句就是 `if (rm(!1), !document.body) return;`
 * ⇒ 没有 body 就没有可译内容，直接返回。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { DEFAULT_BATCH_LIMITS } from '../../src/shared/batching.ts'
import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import { flush, installChromeMock, installDom, type Installed, type MockState } from './mock-env.ts'

const PAGE_HTML = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>body-less frame</title></head>
  <body><p>This paragraph would be translated if the frame had a body.</p></body>
</html>`

let installed: Installed
let dom: ReturnType<typeof installDom>
let state: MockState
let translateCalls = 0

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  switch (msg.type) {
    case 'config:get': {
      const { settings } = parseUserSettings({ targetLanguage: 'zh-CN' })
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
  dom = installDom(PAGE_HTML, 'https://viewscreen.githubusercontent.com/markdown/mermaid')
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

describe('内容脚本：document.body 为 null（加载中的子帧）', () => {
  it('跳过翻译：不发请求、不抛错', async () => {
    translateCalls = 0
    const errors: unknown[][] = []
    const originalError = console.error
    console.error = (...args: unknown[]) => {
      errors.push(args)
    }
    try {
      // 模拟「body 尚未解析」的子帧（原版 `r4e()` 的 `!document.body` 分支）。
      Object.defineProperty(document, 'body', {
        value: null,
        configurable: true,
        writable: true,
      })
      try {
        dispatch({
          type: 'translate:start',
          payload: { to: 'zh-CN', area: 'body', toPageEnd: true },
        })
        await flush(20)
      } finally {
        Reflect.deleteProperty(document, 'body')
      }
    } finally {
      console.error = originalError
    }

    assert.equal(translateCalls, 0, 'body 不存在时不应发起翻译请求')
    assert.deepEqual(errors, [], 'body 不存在时不应打 error（旧实现抛 TypeError）')
  })

  it('body 恢复后仍能正常翻译（守卫只跳过无 body 的瞬间）', async () => {
    translateCalls = 0
    dispatch({
      type: 'translate:start',
      payload: { to: 'zh-CN', area: 'body', toPageEnd: true },
    })
    await flush(30)
    assert.ok(translateCalls >= 1, 'body 存在时应正常发起翻译请求')
  })
})
