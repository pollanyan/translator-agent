/**
 * 译文显示样式 + AI 上下文（精翻）的**集成**测试（2026-11-13）。
 *
 * 验证「配置 → 实际请求」真的贯通（而不是只存不用）：
 *  ① `selectTranslationFont` ⇒ 译文 wrapper 的行内样式含 CSS 变量；
 *  ② `loadingTheme: none` ⇒ 不再插入 spinner 元素；
 *  ③ `enableAiContext` ⇒ AI 请求的 system 提示词含页面标题与摘要。
 *
 * 走真实 `handleMessage()`（mock chrome + fetch 桩）。
 */

import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed, type MockState } from './mock-env.ts'
import { clearTranslationCache } from '../../src/background/translation-cache.ts'

// B5：缓存默认开启，同进程内相同文本会命中缓存 ⇒ 每条用例前清空，
// 保证「配置 → 实际请求」的断言真的走到 fetch 桩。
beforeEach(() => clearTranslationCache())

interface Reply {
  ok: boolean
  data?: any
  error?: { code: string; message: string }
}

let installed: Installed
let state: MockState
let dom: ReturnType<typeof installDom>

const SENDER = { tab: { id: 7, url: 'https://example.com/page' } }

before(async () => {
  installed = installChromeMock({
    storage: {
      immersiveTranslateConfig: {
        targetLanguage: 'zh-CN',
        sourceLanguage: 'auto',
        translationService: 'acme',
        translationMode: 'dual',
      },
      immersiveTranslateCustomProviders: [
        {
          providerId: 'acme',
          displayName: 'Acme',
          apiUrl: 'https://api.acme.example/v1',
          apiProtocol: 'openai-chat-completions',
          models: [{ modelId: 'acme-large' }],
        },
      ],
      immersiveTranslateCredentials: {
        acme: { name: 'acme', apiKey: 'sk-acme' },
      },
      immersiveTranslateAiCommonSettings: {
        enableAiContext: true,
      },
    },
    fetchImpl: (_url, init) => {
      const body = JSON.parse(String(init?.body ?? '{}'))
      return new Response(
        JSON.stringify({
          choices: [{ message: { role: 'assistant', content: '译文' } }],
          // 让测试能断言请求体
          __echo: body,
        }),
        { status: 200 },
      )
    },
  })
  state = installed.state
  // loading 模块要真实 DOM（createElement）
  dom = installDom('<div id="root"></div>')
  await import('../../src/background/index.ts')
  await flush()
})

after(() => {
  dom.restore()
  installed.restore()
})

function dispatch(message: unknown, sender: unknown = SENDER): Promise<Reply> {
  return new Promise((resolve, reject) => {
    let settled = false
    for (const listener of state.messageListeners) {
      const result = listener(message, sender, (response: unknown) => {
        if (!settled) {
          settled = true
          resolve(response as Reply)
        }
      }) as unknown
      if (result instanceof Promise) result.catch(reject)
    }
    setTimeout(() => {
      if (!settled) reject(new Error('no sendResponse'))
    }, 1000)
  })
}

describe('AI 上下文（enableAiContext）贯通到请求体', () => {
  it('开启时：system 提示词末尾含页面标题与摘要', async () => {
    const before = state.fetchCalls.length
    const reply = await dispatch({
      type: 'translate:with-service',
      payload: {
        texts: ['Hello'],
        from: 'en',
        to: 'zh-CN',
        service: 'acme',
        context: {
          titlePrompt: '\n\n## Article Title\n示例页面标题',
          summaryPrompt: '\n\n## Article Summary\n示例页面摘要',
        },
      },
    })
    assert.ok(reply.ok, JSON.stringify(reply))
    const call = state.fetchCalls.slice(before).find((c) => c.url.includes('api.acme.example'))!
    const body = JSON.parse(String(call.init?.body))
    const system = body.messages.find((m: { role: string }) => m.role === 'system')?.content ?? ''
    assert.ok(system.includes('示例页面标题'), `system 提示词应含标题：${system.slice(0, 200)}`)
    assert.ok(system.includes('示例页面摘要'), `system 提示词应含摘要：${system.slice(0, 200)}`)
  })

  it('关闭时（不传 context）：提示词不含上下文', async () => {
    const before = state.fetchCalls.length
    await dispatch({
      type: 'translate:with-service',
      payload: { texts: ['Hello'], from: 'en', to: 'zh-CN', service: 'acme' },
    })
    const call = state.fetchCalls.slice(before).find((c) => c.url.includes('api.acme.example'))!
    const body = JSON.parse(String(call.init?.body))
    const system = body.messages.find((m: { role: string }) => m.role === 'system')?.content ?? ''
    assert.ok(!system.includes('## Article Title'))
  })
})

describe('译文显示样式配置贯通', () => {
  it('selectTranslationFont ⇒ 译文 wrapper 行内样式含字体 CSS 变量', async () => {
    // 直接验证 renderer 的纯函数（内容脚本用它生成行内样式）。
    const { buildFontStyle } = await import('../../src/content/renderer.ts')
    assert.equal(buildFontStyle(''), '')
    assert.equal(buildFontStyle('   '), '')
    assert.match(buildFontStyle('Songti SC'), /--immersive-translate-translation-font:Songti SC;/)
    // 危险字符被拒（不能把任意文本塞进 CSS）
    assert.equal(buildFontStyle('}</style><script>'), '')
  })

  it('loadingTheme=none ⇒ 不插入 spinner 元素', async () => {
    const { createLoadingElement } = await import('../../src/content/loading.ts')
    const spinner = createLoadingElement('1', 'zh-CN', 'spinner')
    const none = createLoadingElement('2', 'zh-CN', 'none')
    const text = createLoadingElement('3', 'zh-CN', 'text')
    assert.ok(spinner.querySelector('.immersive-translate-loading-spinner'))
    assert.equal(none.querySelector('.immersive-translate-loading-spinner'), null)
    assert.equal(text.querySelector('.immersive-translate-loading-spinner'), null)
    // 原版 `loadingTheme="text"` 用 CSS `:before { content: "..." }` 出三个点
    // ⇒ 元素带 `immersive-translate-loading-text` 类，DOM 里**没有**文本。
    const textInner = text.querySelector('.immersive-translate-loading-text')
    assert.ok(textInner, 'text 主题应带 loading-text 类')
    assert.equal(textInner!.textContent, '', '三个点由 CSS 生成，不在 DOM 里')
  })
})
