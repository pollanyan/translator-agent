/**
 * 「立即翻译到页尾」快捷键 / 配置 `translationStartMode` 的延迟渲染门禁
 * （原版 v1.36.5 `SC(e)` @content_main.js 1984389）。
 *
 * 原版 `SC(e)`：
 *   `e.state?.translationStartMode !== "immediate" &&
 *    e.config.enableDeferredRender !== false &&
 *    e.config.rawUserConfig?.enableDeferredRender !== false`
 * 为假时**不登记**译文 wrapper / loading 的延迟显示（`W9()`），且段落队列
 * 不走视口观察。此前本项目只在单次 `toPageEnd` 跳过视口入队，仍把译文
 * wrapper 藏成 `display:none`（`data-imt-deferred-display`），且没有把页尾
 * 快捷键写入本页上下文 `immediate`（之后本页翻译恢复 dynamic）。
 */

import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, it } from 'node:test'

import { DEFAULT_BATCH_LIMITS } from '../../src/shared/batching.ts'
import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import { flush, installChromeMock, installDom, type Installed, type MockState } from './mock-env.ts'

const PAGE_HTML = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>Start mode page</title></head>
  <body>
    <main>
      <article>
        <h1>Start mode heading</h1>
        <p>This is the first paragraph with enough words to be translated.</p>
        <p>Here is another paragraph that should also go through the pipeline.</p>
      </article>
    </main>
  </body>
</html>`

let installed: Installed
let dom: ReturnType<typeof installDom>
let state: MockState
let settings = parseUserSettings({ targetLanguage: 'zh-CN' }).settings
const statuses: Array<{ translated: boolean }> = []

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  switch (msg.type) {
    case 'config:get':
      return {
        ok: true,
        data: { value: settings, rich: null, batch: DEFAULT_BATCH_LIMITS, ruleIds: [] },
      }
    case 'translate:with-service': {
      const texts = (msg.payload?.texts as string[]) ?? []
      return { ok: true, data: { text: texts.map((t) => `译:${t}`), serviceIds: ['bing'] } }
    }
    case 'status:changed':
      statuses.push({ translated: msg.payload?.translated === true })
      return { ok: true, data: null }
    case 'shortcut:recorded': {
      // 单测没有真实 background：把广播回执还原成 `shortcut:command`。
      const listener = state.messageListeners[0]
      if (listener) {
        listener(
          { type: 'shortcut:command', payload: { command: msg.payload?.command } },
          {},
          () => {},
        )
      }
      return { ok: true, data: { broadcast: true } }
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

async function waitFor(predicate: () => boolean, label: string, timeoutMs = 2500): Promise<void> {
  const startedAt = Date.now()
  while (Date.now() - startedAt < timeoutMs) {
    if (predicate()) return
    await new Promise<void>((resolve) => setTimeout(resolve, 20))
    await flush(2)
  }
  assert.fail(`${label} 超时`)
}

async function waitForStatus(translated: boolean): Promise<void> {
  await waitFor(
    () => statuses.at(-1)?.translated === translated,
    `status translated=${translated}（最后=${JSON.stringify(statuses.at(-1))}）`,
  )
}

/** 视口观察器照常回调；延迟渲染观察器（rootMargin 含 `%`）保留不回调。 */
class HoldDeferredIntersectionObserver {
  private readonly callback: IntersectionObserverCallback
  private readonly options: IntersectionObserverInit | undefined

  constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
    this.callback = callback
    this.options = options
  }

  observe(target: Element): void {
    const margin = this.options?.rootMargin ?? ''
    if (margin.includes('%')) return
    queueMicrotask(() => {
      this.callback(
        [{ target, isIntersecting: true, intersectionRatio: 1 } as IntersectionObserverEntry],
        this as unknown as IntersectionObserver,
      )
    })
  }

  unobserve(): void {}
  disconnect(): void {}
  takeRecords(): IntersectionObserverEntry[] {
    return []
  }
}

const realSetTimeout = globalThis.setTimeout.bind(globalThis)
const fastSetTimeout: typeof setTimeout = ((
  handler: TimerHandler,
  timeout?: number,
  ...args: unknown[]
) =>
  realSetTimeout(
    handler as (...a: unknown[]) => void,
    typeof timeout === 'number' && timeout >= 300 ? 5 : timeout,
    ...args,
  )) as unknown as typeof setTimeout

async function withHeldDeferredObserver<T>(fn: () => Promise<T>): Promise<T> {
  const key = 'IntersectionObserver'
  const previous = (globalThis as Record<string, unknown>)[key]
  ;(globalThis as Record<string, unknown>)[key] = HoldDeferredIntersectionObserver
  try {
    return await fn()
  } finally {
    ;(globalThis as Record<string, unknown>)[key] = previous
  }
}

function dispatch(message: unknown): void {
  const listener = state.messageListeners[0]
  if (!listener) throw new Error('content 未注册 onMessage 监听器')
  listener(message, {}, () => {})
}

function deferredCount(): number {
  return document.querySelectorAll('[data-imt-deferred-display]').length
}

before(async () => {
  settings = parseUserSettings({
    targetLanguage: 'zh-CN',
    shortcuts: {
      toggleTranslateTheWholePage: 'Alt+Shift+Y',
      toggleTranslateToThePageEndImmediately: 'Alt+Shift+E',
    },
  }).settings
  installed = installChromeMock({ sendMessage: respond })
  state = installed.state
  dom = installDom(PAGE_HTML)
  ;(globalThis as Record<string, unknown>).IntersectionObserver = HoldDeferredIntersectionObserver
  ;(globalThis as Record<string, unknown>).setTimeout = fastSetTimeout
  await import('../../src/content/index.ts')
  await flush(8)
})

after(async () => {
  dispatch({ type: 'translate:cancel', payload: {} })
  await new Promise<void>((resolve) => realSetTimeout(resolve, 30))
  await flush(20)
  ;(globalThis as Record<string, unknown>).setTimeout = realSetTimeout
  dom.restore()
  installed.restore()
})

beforeEach(async () => {
  dispatch({ type: 'translate:cancel', payload: {} })
  await flush(20)
  statuses.length = 0
})

describe('立即翻译到页尾 / translationStartMode 的延迟渲染门禁（原版 SC）', () => {
  it('默认 dynamic：整页翻译的译文 wrapper 会登记延迟显示', async () => {
    await withHeldDeferredObserver(async () => {
      dispatch({ type: 'shortcut:command', payload: { command: 'toggleTranslateTheWholePage' } })
      await waitForStatus(true)
      await waitFor(
        () => document.querySelectorAll('[class*="target-wrapper"]').length > 0,
        '应有译文 wrapper',
      )
      assert.ok(deferredCount() > 0, 'dynamic 模式下译文 wrapper 应登记延迟显示')
    })
  })

  it('配置 translationStartMode=immediate：不登记延迟显示', async () => {
    const previous = settings.translationStartMode
    settings.translationStartMode = 'immediate'
    try {
      await withHeldDeferredObserver(async () => {
        dispatch({ type: 'shortcut:command', payload: { command: 'toggleTranslateTheWholePage' } })
        await waitForStatus(true)
        await waitFor(
          () => document.querySelectorAll('[class*="target-wrapper"]').length > 0,
          '应有译文 wrapper',
        )
        assert.equal(deferredCount(), 0, 'immediate 模式不应登记延迟显示')
      })
    } finally {
      settings.translationStartMode = previous
    }
  })

  it('immediateTranslationPattern 命中当前页：不登记延迟显示', async () => {
    const raw = settings as unknown as Record<string, unknown>
    const previous = raw.immediateTranslationPattern
    raw.immediateTranslationPattern = { matches: ['https://example.com/*'], excludeMatches: [] }
    try {
      await withHeldDeferredObserver(async () => {
        dispatch({ type: 'shortcut:command', payload: { command: 'toggleTranslateTheWholePage' } })
        await waitForStatus(true)
        await waitFor(
          () => document.querySelectorAll('[class*="target-wrapper"]').length > 0,
          '应有译文 wrapper',
        )
        assert.equal(deferredCount(), 0, '命中 immediateTranslationPattern 不应登记延迟显示')
      })
    } finally {
      if (previous === undefined) delete raw.immediateTranslationPattern
      else raw.immediateTranslationPattern = previous
    }
  })

  it('页尾快捷键：本次不登记延迟显示；还原后再按 toggleTranslatePage 仍保持 immediate', async () => {
    await withHeldDeferredObserver(async () => {
      // 页尾快捷键（录制键 keydown）
      document.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'e',
          code: 'KeyE',
          altKey: true,
          shiftKey: true,
          bubbles: true,
          cancelable: true,
        }),
      )
      await waitForStatus(true)
      await waitFor(
        () => document.querySelectorAll('[class*="target-wrapper"]').length > 0,
        '页尾快捷键应落译文',
      )
      assert.equal(deferredCount(), 0, '页尾快捷键不应登记延迟显示')

      // 再按一次还原
      document.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'e',
          code: 'KeyE',
          altKey: true,
          shiftKey: true,
          bubbles: true,
          cancelable: true,
        }),
      )
      await waitForStatus(false)
      assert.equal(document.querySelectorAll('[class*="target-wrapper"]').length, 0)

      // 之后本页用 toggleTranslatePage 重译：本页上下文保持 immediate（原版 state 持久）
      dispatch({ type: 'shortcut:command', payload: { command: 'toggleTranslatePage' } })
      await waitForStatus(true)
      await waitFor(
        () => document.querySelectorAll('[class*="target-wrapper"]').length > 0,
        '重译应落译文',
      )
      assert.equal(deferredCount(), 0, '页尾快捷键后本页翻译应保持 immediate（不登记延迟显示）')
    })
  })
})
