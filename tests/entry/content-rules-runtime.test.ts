/**
 * 内容脚本：「翻译规则」分区新增的三个**网址 / 语言覆写**的运行时消费
 * （v0.0.87 · ALIGNMENT F-100）。
 *
 * 原版逐字证据：
 * - ② 翻译范围网址 → `Mse()`（`content_main/ose.js:1379-1381`）：
 *   ```js
 *   function Mse(url, translationArea, translationBodyAreaPattern, r) {
 *       return r || (st(url, translationBodyAreaPattern?.matches) ? "body" : translationArea);
 *   }
 *   ```
 *   调用点 `ose.js:1452` ⇒ 网址命中 ⇒ **整页口径**。
 * - ⑤ 显示模式覆盖 → `Hoe()`（`content_main/Tte_2.js:8668-8685`）：
 *   网址规则优先于语言规则；网址的 `translation` 优先于网址的 `dual`。
 *   语言规则还要并入**语言对推导**（`VGe()` `:8687-8700`）。
 * - ⑥ 译文样式网址 → `content_main/ose.js:1466-1474`：
 *   ```js
 *   let A = Object.keys(translationThemePatterns);
 *   for (let Me of A) {
 *       let Se = translationThemePatterns[Me];
 *       if (Se && F1(url, Se)) { translationTheme_1 = Me; break; }
 *   }
 *   ```
 *   ⇒ 网址命中某主题的 `matches` ⇒ 该页用此主题。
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
    <header><nav><a href="/">Home link text</a></nav></header>
    <main>
      <h1>Article heading</h1>
      <p>This is the first paragraph with enough words to be translated.</p>
    </main>
    <footer><p>Footer paragraph with some words that could be translated too.</p></footer>
  </body>
</html>`

let installed: Installed
let dom: ReturnType<typeof installDom>
let state: MockState
let translateCalls = 0
/** 当前测试注入的配置片段。 */
let configPatch: Record<string, unknown> = {}

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  switch (msg.type) {
    case 'config:get': {
      const { settings } = parseUserSettings({
        targetLanguage: 'zh-CN',
        translationMode: 'dual',
        ...configPatch,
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

/** 重新读一次配置（原版每次翻译启动都重取配置）。 */
async function reloadConfig(): Promise<void> {
  dispatch({ type: 'config:changed', payload: {} })
  await flush(10)
}

describe('内容脚本：翻译规则的网址 / 语言覆写（原版 F-100）', () => {
  it('② 翻译范围网址命中 ⇒ 该页按「整页」口径翻译', async () => {
    configPatch = {
      translationArea: 'main',
      translationBodyAreaPattern: { matches: ['example.com'], excludeMatches: [] },
    }
    await reloadConfig()
    translateCalls = 0
    dispatch({
      type: 'translate:start',
      payload: { to: 'zh-CN', area: undefined, toPageEnd: true },
    })
    await flush(30)
    assert.ok(translateCalls >= 1, '应发起翻译请求')
    // 整页口径 ⇒ 页脚也进译文（正文口径下页脚被排除）
    const footerText = document.querySelector('footer p')?.textContent ?? ''
    assert.match(footerText, /译:/, '命中翻译范围网址 ⇒ 页脚也应被翻译（整页口径）')
  })

  it('② 未命中 ⇒ 仍按用户设定的「正文」口径', async () => {
    configPatch = {
      translationArea: 'main',
      translationBodyAreaPattern: { matches: ['other.example.com'], excludeMatches: [] },
    }
    await reloadConfig()
    translateCalls = 0
    dispatch({
      type: 'translate:start',
      payload: { to: 'zh-CN', area: undefined, toPageEnd: true },
    })
    await flush(30)
    const footerText = document.querySelector('footer p')?.textContent ?? ''
    assert.doesNotMatch(footerText, /译:/, '未命中翻译范围网址 ⇒ 页脚不应被翻译（正文口径）')
  })

  it('⑤ 显示模式覆盖：网址的 translationMatches ⇒ 仅译文', async () => {
    configPatch = {
      translationMode: 'dual',
      translationModeUrlPattern: { dualMatches: [], translationMatches: ['example.com'] },
      translationModeLanguagePattern: { dualMatches: [], translationMatches: [] },
    }
    await reloadConfig()
    translateCalls = 0
    dispatch({
      type: 'translate:start',
      payload: { to: 'zh-CN', area: 'body', toPageEnd: true },
    })
    await flush(30)
    const paragraph = document.querySelector('main p')
    assert.ok(paragraph, '段落应仍在页面上')
    assert.equal(
      paragraph.getAttribute('data-imt-translation-only'),
      '1',
      '命中网址的 translationMatches ⇒ 段落应按仅译文模式改写',
    )
  })

  it('⑤ 语言规则在网址规则未命中时生效', async () => {
    configPatch = {
      translationMode: 'dual',
      translationModeUrlPattern: { dualMatches: [], translationMatches: ['other.example.com'] },
      translationModeLanguagePattern: { dualMatches: [], translationMatches: ['en'] },
    }
    await reloadConfig()
    translateCalls = 0
    dispatch({
      type: 'translate:start',
      payload: { to: 'zh-CN', area: 'body', toPageEnd: true },
    })
    await flush(30)
    const paragraph = document.querySelector('main p')
    assert.ok(paragraph, '段落应仍在页面上')
    assert.equal(
      paragraph.getAttribute('data-imt-translation-only'),
      '1',
      '命中语言的 translationMatches ⇒ 段落应按仅译文模式改写',
    )
  })

  it('⑥ 译文样式网址命中 ⇒ 译文带该主题的类名', async () => {
    configPatch = {
      generalRule: { translationTheme: 'none' },
      translationThemePatterns: {
        rounded: { matches: ['example.com'] },
      },
    }
    await reloadConfig()
    translateCalls = 0
    dispatch({
      type: 'translate:start',
      payload: { to: 'zh-CN', area: 'body', toPageEnd: true },
    })
    await flush(30)
    const html = document.documentElement.innerHTML
    assert.match(
      html,
      /immersive-translate-target-translation-theme-rounded/,
      '命中译文样式网址 ⇒ 译文应带 rounded 主题的类名',
    )
  })
})
