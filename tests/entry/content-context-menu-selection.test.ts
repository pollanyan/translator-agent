/**
 * 内容脚本：右键菜单选区同步与右键划词触发（原版 `yp` / `dXe` / `N5`）。
 *
 * 原版 `content_main.js`：
 *   selectionchange → 选区文本变化 → `Qb({text})` →
 *   background `updateToggleTranslateContextMenu` → 右键菜单标题 `翻译文本："..."`；
 *   右键点击有选区 ⇒ background 发 `selectionTranslate`（trigger=right_menu）。
 *
 * 注意：该同步**独立于划词翻译开关**（`selectionTranslation.enable=false` 也要工作），
 * 右键点击时通过 `right_menu` 旁路进入划词翻译（`runSelectionTranslation`）。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { DEFAULT_BATCH_LIMITS } from '../../src/shared/batching.ts'
import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import { flush, installChromeMock, installDom, type Installed, type MockState } from './mock-env.ts'

const PAGE_HTML = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>context menu selection fixture</title></head>
  <body>
    <p id="first">hello world</p>
    <p id="second">another selected sentence</p>
  </body>
</html>`

const SETTINGS = parseUserSettings({
  service: 'bing',
  targetLanguage: 'zh-CN',
  sourceLanguage: 'en',
  selectionTranslation: { enable: false },
}).settings

let installed: Installed
let dom: ReturnType<typeof installDom>
let state: MockState
let previousGetSelection: PropertyDescriptor | undefined

let configGetCount = 0

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  switch (msg.type) {
    case 'config:get':
      // 首次返回 null：跳过 init 的小页面正文门槛等待（3s），改由手动翻译路径挂载交互监听。
      configGetCount++
      if (configGetCount === 1) return { ok: true, data: { value: null } }
      return {
        ok: true,
        data: { value: SETTINGS, rich: null, batch: DEFAULT_BATCH_LIMITS, ruleIds: [] },
      }
    case 'services:list':
      return {
        ok: true,
        data: {
          services: [
            { id: 'bing', name: 'Bing', group: 'free', isAI: false },
            { id: 'google', name: 'Google', group: 'free', isAI: false },
          ],
        },
      }
    case 'detect:language':
      return {
        ok: true,
        data: {
          results: ((msg.payload?.texts as string[]) ?? []).map((text) => ({
            text,
            lang: 'en',
          })),
        },
      }
    case 'translate:selection':
      return { ok: true, data: { text: '译文', isAI: false } }
    default:
      return { ok: true, data: {} }
  }
}

function selectionMessages(): string[] {
  return state.runtimeMessages
    .filter((m: any) => m?.type === 'context-menu:selection')
    .map((m: any) => String(m?.payload?.text ?? ''))
}

function selectParagraph(id: string): void {
  const el = document.getElementById(id)
  assert.ok(el)
  const range = document.createRange()
  range.selectNodeContents(el)
  const selection = window.getSelection()
  assert.ok(selection)
  selection.removeAllRanges()
  selection.addRange(range)
  document.dispatchEvent(new Event('selectionchange'))
}

function clearSelection(): void {
  window.getSelection()?.removeAllRanges()
  document.dispatchEvent(new Event('selectionchange'))
}

before(async () => {
  installed = installChromeMock({ sendMessage: respond })
  state = installed.state
  dom = installDom(PAGE_HTML)
  Object.defineProperty(globalThis, 'location', {
    value: dom.window.location,
    configurable: true,
    writable: true,
  })
  previousGetSelection = Object.getOwnPropertyDescriptor(globalThis, 'getSelection')
  Object.defineProperty(globalThis, 'getSelection', {
    value: () => dom.window.getSelection(),
    configurable: true,
    writable: true,
  })
  // jsdom Range 缺几何 API：captureSelection / 浮层定位需要。
  const rect = { left: 10, top: 20, right: 110, bottom: 40, width: 100, height: 20, x: 10, y: 20 }
  Object.assign(dom.window.Range.prototype, {
    getBoundingClientRect: () => ({ ...rect, toJSON: () => rect }),
    getClientRects: () => [{ ...rect, toJSON: () => rect }],
  })
  await import('../../src/content/index.ts')
  await flush(20)
  const listener = state.messageListeners[0]
  assert.ok(listener)
  listener({ type: 'translate:start', payload: { toPageEnd: true } }, {}, () => {})
  await flush(80)
  listener({ type: 'translate:cancel', payload: {} }, {}, () => {})
  await flush(80)
  // 翻译流程可能改写段落；恢复干净 DOM（本文件测的是菜单选区同步，不是译文渲染）。
  document.body.innerHTML =
    '<p id="first">hello world</p><p id="second">another selected sentence</p>'
  window.getSelection()?.removeAllRanges()
  state.runtimeMessages.length = 0
})

after(() => {
  if (previousGetSelection) Object.defineProperty(globalThis, 'getSelection', previousGetSelection)
  else Reflect.deleteProperty(globalThis, 'getSelection')
  dom.restore()
  installed.restore()
})

describe('内容脚本：右键菜单选区同步（原版 yp）', () => {
  it('选区变化 ⇒ 上报选区文本；重复内容不重复上报；清空 ⇒ 上报空串', async () => {
    state.runtimeMessages.length = 0
    selectParagraph('first')
    await flush()
    assert.deepEqual(selectionMessages(), ['hello world'])

    document.dispatchEvent(new Event('selectionchange'))
    await flush()
    assert.deepEqual(selectionMessages(), ['hello world'], '相同选区文本不重复上报')

    selectParagraph('second')
    await flush()
    assert.deepEqual(selectionMessages(), ['hello world', 'another selected sentence'])

    clearSelection()
    await flush()
    assert.equal(selectionMessages().at(-1), '')
  })

  it('contextmenu 后 100ms 内的 selectionchange 被抑制（原版 Vae）', async () => {
    state.runtimeMessages.length = 0
    document.dispatchEvent(new Event('contextmenu'))
    selectParagraph('first')
    await flush()
    assert.deepEqual(selectionMessages(), [''])

    await new Promise((resolve) => setTimeout(resolve, 130))
    selectParagraph('second')
    await flush()
    assert.deepEqual(selectionMessages(), ['', 'another selected sentence'])
  })

  it('划词翻译关闭时，右键触发仍以 right_menu 旁路执行（原版 dXe / runSelectionTranslation）', async () => {
    state.runtimeMessages.length = 0
    selectParagraph('first')
    await flush()
    state.runtimeMessages.length = 0
    const listener = state.messageListeners[0]
    assert.ok(listener)
    listener(
      {
        type: 'interactive:action',
        payload: { action: 'selection-translate', trigger: 'right_menu' },
      },
      {},
      () => {},
    )
    await flush(30)
    const translationRequest = state.runtimeMessages.find(
      (m: any) => m?.type === 'translate:selection',
    ) as any
    assert.ok(translationRequest, JSON.stringify(state.runtimeMessages))
    assert.equal(translationRequest.payload?.text, 'hello world')
  })
})
