/**
 * 站点 chrome 独立通道的**运行时**验证（ALIGNMENT D-185）。
 *
 * 用户 2026-12-15 反馈：切「仅译文」后顶栏没翻译、展开菜单后子菜单项也没翻译。
 * 本测试用真实内容脚本 + jsdom 验证：
 * 1. 仅译文模式下 `header` / `nav` 的文案被**替换**为译文（不插双语 wrapper）；
 * 2. 菜单展开后才挂载的节点（Radix / React 门户场景）会被补译。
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
      <nav><a href="/research">Research</a><a href="/products">Products</a></nav>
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
        // 用户反馈的场景：**仅译文**模式。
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

describe('站点 chrome · 仅译文模式下的运行时替换', () => {
  it('顶栏 / 导航文案被替换为译文，且不插入双语 wrapper', async () => {
    dispatch({ type: 'translate:start', payload: { to: 'zh-CN', area: 'main', toPageEnd: true } })
    await flush(40)

    const navText = document.querySelector('header nav')?.textContent ?? ''
    assert.match(navText, /译:Research/, '导航项应被替换为译文')
    assert.match(navText, /译:Products/, '整排导航的每一项都要翻译')
    const wrappers = document.querySelectorAll(
      'header [class*="immersive-translate-target-wrapper"]',
    )
    assert.equal(wrappers.length, 0, 'chrome 不允许插双语 wrapper（否则会撑爆顶栏）')
  })

  it('菜单展开后新挂载的节点会被补译', async () => {
    const menu = document.createElement('div')
    menu.innerHTML = '<a href="/resources">Resources</a>'
    document.querySelector('header')?.appendChild(menu)
    // 通道用 300ms 节流 ⇒ 等它跑完。
    await new Promise((resolve) => setTimeout(resolve, 450))
    assert.match(menu.textContent ?? '', /译:Resources/, '按需挂载的子菜单项也应补译')
  })
})
