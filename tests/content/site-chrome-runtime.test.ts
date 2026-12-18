/**
 * 站点 chrome 运行时验证：对齐原版 1.36.5 的 `main` / `body` 扫描口径。
 *
 * - `body` 口径：页头 / 导航不额外排除，走普通主扫描与动态重扫，
 *   仅译文模式下 in-place 替换文本节点（不插双语 wrapper）；
 *   按需挂载的动态菜单项也会被动态重扫补译；
 * - `main` 口径：`initialSelectorGlobalAttributes` 给 header/nav 打
 *   `default-translate="no"` ⇒ 页头保持原样（不强制替换成仅译文）。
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
    <header>
      <nav>
        <ul>
          <li><a href="/research">Research</a></li>
          <li><a href="/products">Products</a></li>
        </ul>
      </nav>
    </header>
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

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  switch (msg.type) {
    case 'config:get': {
      const { settings } = parseUserSettings({
        targetLanguage: 'zh-CN',
        translationMode: 'translation',
      })
      return {
        ok: true,
        data: { value: settings, rich: null, batch: DEFAULT_BATCH_LIMITS, ruleIds: [] },
      }
    }
    case 'translate:with-service': {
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

describe('站点 chrome · 对齐原版扫描口径', () => {
  it('body 口径：页头/导航按当前模式 in-place 翻译，动态菜单项被补译', async () => {
    dispatch({ type: 'translate:start', payload: { to: 'zh-CN', area: 'body', toPageEnd: true } })
    await flush(60)

    const nav = document.querySelector('header nav')
    const navText = nav?.textContent ?? ''
    assert.match(navText, /译:Research/, '整页口径下导航项由普通主扫描翻译')
    assert.match(navText, /译:Products/)
    assert.equal(
      document.querySelectorAll('header [class*="immersive-translate-target-wrapper"]').length,
      0,
      '仅译文模式不得插入双语 wrapper',
    )

    // 动态挂载的子菜单项：由动态重扫补译（原版 1.36.5 动态内容修复）。
    const menu = document.createElement('div')
    menu.innerHTML = '<a href="/resources">Resources</a>'
    document.querySelector('header')?.appendChild(menu)
    for (let i = 0; i < 12; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 100))
      await flush(4)
      if (/译:Resources/.test(menu.textContent ?? '')) break
    }
    assert.match(menu.textContent ?? '', /译:Resources/, '按需挂载的子菜单项应被动态重扫补译')
  })

  it('main 口径：header/nav 保持原样（default-translate=no），不再强制仅译文', async () => {
    dispatch({ type: 'translate:cancel', payload: {} })
    await flush(20)
    dispatch({ type: 'translate:start', payload: { to: 'zh-CN', area: 'main', toPageEnd: true } })
    await flush(60)

    const header = document.querySelector('header')
    assert.equal(header?.getAttribute('default-translate'), 'no', 'main 口径给 header 打排除标记')
    const navText = document.querySelector('header nav')?.textContent ?? ''
    assert.doesNotMatch(navText, /译:/, 'main 口径下顶部导航保持站点原文')
    const bodyText = document.querySelector('main')?.textContent ?? ''
    assert.match(bodyText, /译:Article heading/, '正文仍按仅译文模式翻译')
  })
})
