/**
 * 翻译模式切换（双语对照 ⇄ 仅译文）的**运行时**验证。
 *
 * 用户 2026-12-15 反馈：切换译文 / 双语对照后，页面翻译没有跟着变。
 * 本测试用真实内容脚本 + jsdom 守两条：
 * 1. 双语 → 仅译文：wrapper 全部移除、段落只剩译文；反向切回双语：wrapper 回来；
 * 2. `main` 口径下页头导航保持站点原样（原版 `initialSelectorGlobalAttributes`
 *    排除，不再有强制仅译文的 chrome 通道）。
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
    <header><nav><a href="/research">Research</a></nav></header>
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
/** `translate:with-service` 调用数（切换模式不应新增请求）。 */
let translateCalls = 0

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  switch (msg.type) {
    case 'config:get': {
      const { settings } = parseUserSettings({ targetLanguage: 'zh-CN', translationMode: 'dual' })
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

/** 等一个真实定时器任务：模式切换是**延后**执行的（先回消息、后重渲染）。 */
const settle = (ms = 20) => new Promise<void>((resolve) => setTimeout(resolve, ms))

describe('翻译模式切换 · 运行时', () => {
  it('双语 ⇄ 仅译文切换会重渲染正文段落', async () => {
    dispatch({ type: 'translate:start', payload: { to: 'zh-CN', area: 'main', toPageEnd: true } })
    await flush(40)
    assert.ok(document.querySelectorAll(WRAPPER).length > 0, '双语应插入译文 wrapper')

    // 已翻译 ⇒ 切换必须复用 `state.renders` 里的缓存译文，**不得新增请求**
    // （原版 `immersiveTranslateSwitchTranslateState()` 的语义）。
    const callsAfterTranslate = translateCalls

    dispatch({ type: 'mode:changed', payload: { mode: 'translation' } })
    // ⚠️ 2026-12-15（用户反馈「popup 卡顿半天才关」）：重渲染必须**延后** ——
    // 消息监听器同步做会让 sendMessage 的响应等整页重渲染。
    // 同一 tick 内还应该是旧模式，下一 tick 才切。
    assert.ok(
      document.querySelectorAll(WRAPPER).length > 0,
      '模式切换的重渲染必须延后到消息响应之后（否则 popup 关闭被拖住）',
    )
    await settle()
    await flush(4)
    assert.equal(document.querySelectorAll(WRAPPER).length, 0, '仅译文应移除全部 wrapper')
    assert.match(
      document.querySelector('main p')?.textContent ?? '',
      /^译:/,
      '仅译文应把译文写回原文位置（in-place）',
    )

    dispatch({ type: 'mode:changed', payload: { mode: 'dual' } })
    await settle()
    await flush(4)
    assert.ok(document.querySelectorAll(WRAPPER).length > 0, '切回双语应重新插入 wrapper')
    assert.match(
      document.querySelector('main p')?.textContent ?? '',
      /This is the first paragraph/,
      '切回双语应保留原文',
    )
    assert.equal(
      translateCalls,
      callsAfterTranslate,
      '切换模式必须用缓存译文重渲染，不得重新请求翻译',
    )
  })

  it('main 口径页头导航保持站点原样，不强制仅译文也不插 wrapper', async () => {
    assert.equal(
      document.querySelector('header')?.getAttribute('default-translate'),
      'no',
      'main 口径由 initialSelectorGlobalAttributes 排除页头',
    )
    assert.equal(
      document.querySelector('header nav')?.textContent ?? '',
      'Research',
      '页头导航文案不被替换（对齐原版 1.36.5）',
    )
    assert.equal(
      document.querySelectorAll(`header ${WRAPPER}`).length,
      0,
      'main 口径不为页头插入译文 wrapper',
    )
  })

  it('page:status 实时报告页面状态（popup 主按钮据此在「翻译 / 显示原文」间切换）', async () => {
    const ask = () =>
      new Promise<{ translated?: boolean; mode?: string; translatedCount?: number }>((resolve) => {
        const listener = state.messageListeners[0]
        assert.ok(listener, 'content 未注册 onMessage 监听器')
        listener({ type: 'page:status' }, {}, (response) => resolve(response as never))
      })
    const translated = await ask()
    assert.equal(translated.translated, true, '已翻译页面必须回报 translated=true')
    assert.equal(translated.mode, 'dual', '当前是双语模式')

    dispatch({ type: 'translate:cancel' })
    await flush(20)
    const restored = await ask()
    assert.equal(restored.translated, false, '显示原文后必须回报 translated=false')
  })
})
