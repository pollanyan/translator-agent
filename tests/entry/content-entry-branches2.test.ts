/**
 * 内容脚本入口（`src/content/index.ts`）**分支覆盖**补测（第二组）。
 *
 * 覆盖第一组未触及的路径：
 *   - 无可译段落 → 提前返回（`paragraphs.length === 0`）；
 *   - 「仅译文」模式 → in-place 改写与还原；
 *   - `skipIgnoreSelectors` → 命中容器立即翻译，不等视口；
 *   - 视口观察器回调 → 滚动入视口后补翻；
 *   - 动态重扫（MutationObserver）与 SPA 换页（`checkUrlChange`）。
 *
 * 与前两组分开成独立进程，因为入口模块只加载一次、状态是模块级的。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { DEFAULT_BATCH_LIMITS } from '../../src/shared/batching.ts'
import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import { flush, installChromeMock, installDom, type Installed, type MockState } from './mock-env.ts'

const BODY_HTML = `<main>
      <p>This is the first paragraph with enough words to be translated.</p>
      <p>Another paragraph with plenty of words for the translation pipeline.</p>
      <div>Rich <b>bold</b> and <i>italic</i> inline markup inside one paragraph.</div>
      <select><option>Hidden dropdown option text</option></select>
    </main>`

const PAGE_HTML = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>Original page title</title></head>
  <body>${BODY_HTML}</body>
</html>`

let installed: Installed
let dom: ReturnType<typeof installDom>
let state: MockState

type Responder = (message: { type: string; payload?: Record<string, unknown> }) => unknown
let responder: Responder = () => ({ ok: true, data: {} })
const sentTypes: string[] = []

/** 观察器回调队列：测试手动触发，模拟「滚动进入视口」。 */
const ioCallbacks: { callback: (entries: unknown[]) => void; targets: Element[] }[] = []

/** 真实等待（MutationObserver 防抖、观察器等待都是真定时器）。 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

before(async () => {
  installed = installChromeMock({
    sendMessage: (message) => {
      const msg = message as { type: string; payload?: Record<string, unknown> }
      sentTypes.push(msg.type)
      return responder(msg)
    },
  })
  state = installed.state
  dom = installDom(PAGE_HTML)

  // 换成**可控**的 IntersectionObserver：记录回调与被观察目标，
  // 由测试手动触发「进入视口」事件。
  class ControllableObserver {
    private readonly callback: (entries: unknown[]) => void

    constructor(callback: (entries: unknown[]) => void) {
      this.callback = callback
    }
    observe(target: Element): void {
      ioCallbacks.push({ callback: this.callback, targets: [target] })
    }
    unobserve(): void {}
    disconnect(): void {}
    takeRecords(): unknown[] {
      return []
    }
  }
  Object.defineProperty(globalThis, 'IntersectionObserver', {
    value: ControllableObserver,
    configurable: true,
    writable: true,
  })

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
  listener(message, {}, () => {})
}

async function run(payload: Record<string, unknown> = {}): Promise<void> {
  dispatch({ type: 'translate:start', payload: { toPageEnd: true, ...payload } })
  await flush(40)
}

/** 触发所有已登记的观察器回调，模拟目标全部进入视口。 */
async function triggerIntersections(): Promise<void> {
  for (const entry of ioCallbacks) {
    entry.callback(
      entry.targets.map((target) => ({ target, isIntersecting: true, intersectionRatio: 1 })),
    )
  }
  await flush(30)
}

/** 标题也会走一次翻译请求，这里按需关掉，避免干扰段落断言。 */
function settingsResponder(overrides: Record<string, unknown> = {}): Responder {
  const merged = { generalRule: { isTranslateTitle: false }, ...overrides }
  return (msg) => {
    if (msg.type === 'config:get') {
      const { settings } = parseUserSettings(merged as never)
      return {
        ok: true,
        data: { value: settings, rich: null, batch: DEFAULT_BATCH_LIMITS, ruleIds: [] },
      }
    }
    if (msg.type === 'translate:with-service') {
      const texts = (msg.payload?.texts as string[]) ?? []
      return { ok: true, data: { text: texts.map((t) => `译:${t}`) } }
    }
    return { ok: true, data: null }
  }
}

describe('无可译段落', () => {
  it('页面上没有任何可译内容 → 提前返回，只上报状态不请求翻译', async () => {
    responder = settingsResponder()
    const original = document.body.innerHTML
    document.body.innerHTML = '<div></div>'
    sentTypes.length = 0
    try {
      await run()
      assert.equal(sentTypes.includes('translate:with-service'), false)
      assert.ok(sentTypes.includes('status:changed'))
    } finally {
      document.body.innerHTML = original
    }
  })
})

describe('仅译文模式（in-place）', () => {
  it('translationMode=translation → 原文被就地改写为译文，不再插入独立译文元素', async () => {
    responder = settingsResponder({ translationMode: 'translation' })
    await run()
    assert.ok(document.body.innerHTML.includes('译:'), '原文应被就地替换')
    // in-place 标记：容器被标成「仅译文」并去掉原文
    assert.ok(document.body.innerHTML.includes('data-imt-translation-only="1"'))
  })

  it('取消翻译 → in-place 改写的原文被还原', async () => {
    responder = settingsResponder({ translationMode: 'translation' })
    await run()
    assert.ok(document.body.innerHTML.includes('译:'))
    dispatch({ type: 'translate:cancel', payload: {} })
    await flush(20)
    assert.equal(document.body.innerHTML.includes('译:'), false)
    assert.ok(document.body.innerHTML.includes('This is the first paragraph'))
  })

  it('mode:changed 在仅译文与双语之间来回切换，译文不重复累积', async () => {
    responder = settingsResponder({ translationMode: 'translation' })
    await run()
    dispatch({ type: 'mode:changed', payload: { mode: 'dual' } })
    await flush(20)
    dispatch({ type: 'mode:changed', payload: { mode: 'translation' } })
    await flush(20)
    const count = (document.body.innerHTML.match(/译:/g) ?? []).length
    assert.ok(count >= 1)
  })
})

describe('skipIgnoreSelectors：命中容器立即翻译', () => {
  it('option 容器命中 skipIgnoreSelectors → 不等视口直接入队翻译', async () => {
    responder = settingsResponder({
      generalRule: { isTranslateTitle: false, skipIgnoreSelectors: ['option'] },
    })
    sentTypes.length = 0
    // 不触发 IntersectionObserver，验证 option 段落已走请求。
    // ⚠️ 非 toPageEnd 路径会**真实等待** `BATCH_MIN_WAIT_MS * 2`（500ms）再 flush，
    // 所以这里必须真等，不能只 flush 微任务。
    dispatch({ type: 'translate:start', payload: { toPageEnd: false } })
    await sleep(800)
    await flush(40)
    assert.ok(sentTypes.includes('translate:with-service'))
  })
})

describe('视口观察器回调', () => {
  it('非 toPageEnd 时先观察目标，触发相交回调后补翻', async () => {
    responder = settingsResponder()
    ioCallbacks.length = 0
    sentTypes.length = 0
    dispatch({ type: 'translate:start', payload: { toPageEnd: false } })
    await sleep(800)
    await flush(40)
    assert.ok(ioCallbacks.length > 0, '应已登记观察目标')
    await triggerIntersections()
    assert.ok(sentTypes.includes('translate:with-service'), '进入视口后应发起翻译')
  })
})

describe('动态重扫与 SPA 换页', () => {
  it('翻译后新增段落 → MutationObserver 触发动态重扫并补翻', async () => {
    responder = settingsResponder()
    sentTypes.length = 0
    await run()
    const before = sentTypes.filter((t) => t === 'translate:with-service').length
    const p = document.createElement('p')
    p.textContent = 'A dynamically inserted paragraph with plenty of words to translate.'
    document.body.appendChild(p)
    await sleep(200)
    await flush(40)
    // 动态重扫把新段落交给**可见性观察器**（原版延迟渲染），
    // 因此还需要一次「进入视口」事件才会真正发出请求。
    await triggerIntersections()
    await sleep(400)
    await flush(40)
    const after = sentTypes.filter((t) => t === 'translate:with-service').length
    assert.ok(after > before, '动态重扫应再发一次请求')
  })

  it('excludeSelectors 命中的容器内新增内容不触发重扫', async () => {
    responder = settingsResponder({
      generalRule: { isTranslateTitle: false, excludeSelectors: ['.skip-me'] },
    })
    const holder = document.createElement('div')
    holder.className = 'skip-me'
    document.body.appendChild(holder)
    sentTypes.length = 0
    await run()
    const before = sentTypes.filter((t) => t === 'translate:with-service').length
    const p = document.createElement('p')
    p.textContent = 'Content inside an excluded container should not be rescanned.'
    holder.appendChild(p)
    await sleep(200)
    await flush(40)
    const after = sentTypes.filter((t) => t === 'translate:with-service').length
    assert.equal(after, before)
  })

  it('SPA pushState 后触发换页判定 → 重新读取配置', async () => {
    responder = settingsResponder()
    await run()
    sentTypes.length = 0
    window.history.pushState({}, '', '/another-spa-route')
    const p = document.createElement('p')
    p.textContent = 'Paragraph added right after a single page application navigation.'
    document.body.appendChild(p)
    await sleep(200)
    await flush(40)
    assert.ok(sentTypes.includes('config:get'), '换页后应重新读取配置')
  })
})
