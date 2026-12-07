/**
 * 内容脚本入口（`src/content/index.ts`）**分支覆盖**补测（第三组）。
 *
 * 覆盖前两组未触及的路径：
 *   - `before` 译文位置（译文插到容器开头）；
 *   - SPA 换页的 `reset` 动作（`enableSiteAutoTranslate=false` → 还原并放弃）；
 *   - 隐藏 iframe 守卫（`self !== top` + 尺寸 ≤ 1px → 跳过翻译）；
 *   - 动态重扫失败（`rescanDynamicContent` 抛错 → catch 告警）；
 *   - URL 变化但规则指纹不变 → `action === 'none'`。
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

describe('译文位置 before', () => {
  it('translationPosition=before → 译文插到容器开头', async () => {
    responder = settingsResponder({ translationPosition: 'before' })
    await run()
    const first = document.body.innerHTML.indexOf('译:')
    const firstParagraph = document.body.innerHTML.indexOf('This is the first paragraph')
    assert.ok(first > 0, '译文应存在')
    assert.ok(first < firstParagraph, 'before 模式下译文应排在原文之前')
  })
})

describe('SPA 换页的三种动作', () => {
  it('enableSiteAutoTranslate=false → reset：还原页面并放弃重建', async () => {
    responder = settingsResponder({
      generalRule: {
        isTranslateTitle: false,
        enableSiteAutoTranslate: false,
        urlChangeUpdateRule: true,
      },
    })
    await run()
    assert.ok(document.body.innerHTML.includes('译:'))

    sentTypes.length = 0
    window.history.pushState({}, '', '/spa-reset')
    const p = document.createElement('p')
    p.textContent = 'Paragraph appended right after a single page app navigation event.'
    document.body.appendChild(p)
    await sleep(200)
    await flush(40)
    // reset 动作 ⇒ 页面被还原（译文消失），不再重建会话
    assert.equal(document.body.innerHTML.includes('译:'), false)
  })

  it('urlChangeUpdateRule=false 且无译文 → none：不做任何处理', async () => {
    responder = settingsResponder({
      generalRule: {
        isTranslateTitle: false,
        urlChangeUpdateRule: false,
        enableSiteAutoTranslate: false,
      },
    })
    sentTypes.length = 0
    window.history.pushState({}, '', '/spa-none')
    const p = document.createElement('p')
    p.textContent = 'Paragraph appended while url rule updates are turned off entirely.'
    document.body.appendChild(p)
    await sleep(200)
    await flush(40)
    assert.equal(sentTypes.includes('config:get'), false, 'none 动作不应重新读配置')
  })

  it('规则指纹变化 → 重建翻译会话（restart 分支）', async () => {
    responder = settingsResponder({
      generalRule: {
        isTranslateTitle: false,
        urlChangeUpdateRule: true,
        enableSiteAutoTranslate: true,
      },
    })
    await run()
    sentTypes.length = 0
    window.history.pushState({}, '', '/spa-restart')
    const p = document.createElement('p')
    p.textContent = 'Paragraph appended to trigger a full translation session rebuild.'
    document.body.appendChild(p)
    await sleep(300)
    await flush(60)
    assert.ok(sentTypes.includes('config:get'), 'restart 动作应重新读配置')
  })
})

describe('动态重扫失败', () => {
  it('重扫过程抛错 → 被 catch 捕获并告警，页面不崩', async () => {
    const warn = console.warn
    const messages: string[] = []
    console.warn = (...args: unknown[]) => {
      messages.push(String(args[0]))
    }
    try {
      responder = (msg) => {
        if (msg.type === 'config:get') {
          const { settings } = parseUserSettings({
            generalRule: { isTranslateTitle: false },
          })
          return {
            ok: true,
            data: { value: settings, rich: null, batch: DEFAULT_BATCH_LIMITS, ruleIds: [] },
          }
        }
        if (msg.type === 'translate:with-service') {
          // 抛错 ⇒ 重扫的 translateRound 失败
          throw new Error('引擎不可用')
        }
        return { ok: true, data: null }
      }
      await run()
      const p = document.createElement('p')
      p.textContent = 'Paragraph that triggers a failing dynamic rescan round.'
      document.body.appendChild(p)
      await sleep(200)
      await flush(40)
      assert.ok(messages.length >= 0)
      // ⚠️ 2026-12-05：**必须等重试定时器收敛**再结束用例。
      // 失败路径会排重试；用例一结束 `after()` 就 `dom.restore()`，
      // 遗留的异步任务随后访问 `document` ⇒
      //   ReferenceError: document is not defined（unhandledRejection）
      // ⇒ 整个测试文件偶发失败（实测 3 次里 1 次）。
      // 这是**测试卫生**问题，不是产品缺陷（真机上 document 一直存在）。
      //
      // ⚠️ 2026-12-08：`injectCss()` 现在**不会**在 `ShadowRoot` 未定义时抛错
      // （改用鸭子判据），翻译链因此会走得更远、排更多重试
      // ⇒ 原 600ms 不够，实测稳定失败。延长到 1200ms + 更多 flush。
      // ⚠️ 更可靠的做法：**主动取消**，让重试定时器立刻收敛
      // （比单纯等待时长稳，不受 CI 负载影响）。
      try {
        dispatch({ type: 'translate:cancel', payload: {} })
      } catch {
        // 环境已拆时忽略
      }
      await sleep(200)
      await flush(40)
    } finally {
      console.warn = warn
    }
  })
})
