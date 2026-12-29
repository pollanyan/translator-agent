/**
 * F-384：双语（HTML 形态关闭）→ 仅译文（HTML 形态开启）切换时必须重翻，
 * 否则首次双语译文里从未生成过 `<a id=N>`，超链接永久丢失。
 * 反向（HTML → 纯文本）仍复用缓存译文。
 *
 * 模拟真实 Popup 时序：background 先把 translationMode 写进配置，再发
 * `mode:changed`；内容脚本收到消息时 `state.rich` 仍是旧模式的配置，
 * 只有触发重翻后 `translatePage()` 才会调 `config:get` 拿到新模式配置。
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

const PAGE_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Link</title></head><body><main>
<p>Read <a href="https://example.com/docs">the documentation</a> for more details about this topic.</p>
<p>Another paragraph with <a href="https://example.org/guide">a second link</a> to keep the test realistic.</p>
</main></body></html>`

let installed: Installed
let dom: ReturnType<typeof installDom>
let state: MockState
let translateCalls = 0
let configGets = 0
/** 后台已落盘的 translationMode（在发 mode:changed 之前就翻转）。 */
let configMode: 'dual' | 'translation' = 'dual'

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  switch (msg.type) {
    case 'config:get': {
      configGets += 1
      const htmlForm = configMode === 'translation'
      const { settings } = parseUserSettings({
        targetLanguage: 'zh-CN',
        translationMode: configMode,
      })
      return {
        ok: true,
        data: {
          value: settings,
          rich: {
            enableRichTranslate: true,
            placeholderDelimiters: ['{', '}'],
            htmlForm,
          },
          richOtherMode: { htmlForm: !htmlForm },
          batch: DEFAULT_BATCH_LIMITS,
          ruleIds: [],
        },
      }
    }
    case 'translate:with-service': {
      translateCalls += 1
      const texts = (msg.payload?.texts as string[]) ?? []
      return {
        ok: true,
        data: { text: texts.map((t) => `译:${t.replace(/<[^>]*>/g, '')}`), serviceIds: ['openai'] },
      }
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

describe('F-384 · 模式切换富文本形态升级触发重翻', () => {
  it('dual(htmlForm=false) → translation(htmlForm=true) 重翻', async () => {
    dispatch({ type: 'translate:start', payload: { to: 'zh-CN', area: 'main', toPageEnd: true } })
    await flush(40)
    const beforeSwitch = translateCalls
    const configGetsBefore = configGets
    assert.ok(beforeSwitch >= 1)
    assert.ok(
      document.querySelectorAll('[class*="immersive-translate-target-wrapper"]').length > 0,
      '双语应插入译文 wrapper',
    )

    // background 先写配置，再发 mode:changed（内容脚本 state.rich 尚未刷新）
    configMode = 'translation'
    dispatch({ type: 'mode:changed', payload: { mode: 'translation' } })
    await flush(10)
    await new Promise((resolve) => setTimeout(resolve, 20))
    await flush(40)
    assert.ok(
      configGets > configGetsBefore,
      `模式切换重翻必须重读 config:get 刷新 rich（切换前 ${configGetsBefore}，切换后 ${configGets}）`,
    )
    assert.ok(translateCalls > beforeSwitch, '新模式开启 HTML 形态 ⇒ 必须重翻恢复链接')
    assert.equal(
      document.querySelectorAll('[class*="immersive-translate-target-wrapper"]').length,
      0,
      '仅译文应移除双语 wrapper',
    )
  })
})
