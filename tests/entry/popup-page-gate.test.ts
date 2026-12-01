/**
 * popup 入口：**打开即判定**「当前页面能不能翻」。
 *
 * 用户报告（2026-11-29）：原版打开 popup 就判断当前业务是否支持翻译，
 * 不支持则直接提示「暂无权限翻译当前页面（可能的原因是：新标签页或浏览器特权页面等）」。
 *
 * 原版证据：
 * - 分类 `zF()` `popup.js:105529-105545`
 *   （local-file → extension-page → restricted-page → extension-disabled →
 *     site-disabled → reload-page）。
 * - 判定时机 `gt()` `popup.js:105915-105956`：content context 到达时就跑，
 *   **不等用户点翻译**。
 * - 渲染 `lge()` `popup.js:105560-105620`：
 *   `errorMsg` 渲染成**橙黄色（`#D0931D`）**文本 + 主按钮 `disableButton`，
 *   且此时**整排操作按钮不渲染**（`!errorMsg && f("div", …)`）。
 * - 文案 `noPermissionForThisPage` = 「暂无权限翻译当前页面（可能的原因是：新标签页或浏览器特权页面等）」
 *   （`original-1354/locales/zh-CN.json`）。
 *
 * ⚠️ popup 的判定只在 init 时跑一次 ⇒ 每个 URL 必须独立文件。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

before(async () => {
  installed = installChromeMock({
    // 扩展商店页 ⇒ 不可翻译（原版 `Wi()` 为 false ⇒ restricted-page）。
    tabs: [{ id: 1, url: 'https://chromewebstore.google.com/detail/abcdef' }],
    sendMessage: (message: unknown) => {
      const msg = message as { type: string }
      switch (msg.type) {
        case 'services:list':
          return { ok: true, data: { services: [{ id: 'bing' }] } }
        case 'config:get':
          return { ok: true, data: { value: {} } }
        case 'status:query':
          return {
            ok: true,
            data: {
              translated: false,
              mode: 'dual',
              translatedCount: 0,
              running: false,
              contentReady: true,
            },
          }
        default:
          return { ok: true, data: {} }
      }
    },
  })
  dom = installDom('popup.html')
  await import('../../src/ui/popup/index.ts')
  await flush(10)
})

after(() => {
  dom.restore()
  installed.restore()
})

const byId = (id: string) => document.getElementById(id) as HTMLElement

describe('打开 popup 即判定（restricted-page）', () => {
  it('**未点翻译**就显示「暂无权限翻译当前页面」', () => {
    // 关键：这里没有任何 click，全靠 init 里的 applyPageGate()。
    assert.match(byId('status').textContent ?? '', /暂无权限翻译当前页面/)
  })

  it('提示是警告态（橙黄 #D0931D 对应 .warn 类，不是 .error）', () => {
    const status = byId('status')
    assert.ok(status.classList.contains('warn'), '应加 .warn 类')
    assert.equal(status.classList.contains('error'), false, '不应是普通错误态')
  })

  it('主按钮被禁用', () => {
    assert.equal((byId('translate') as HTMLButtonElement).disabled, true)
  })

  it('功能按钮组与主按钮行被隐藏（原版 `!errorMsg && …` 才渲染）', () => {
    assert.equal(byId('widgets').hidden, true, '功能按钮组应隐藏')
    const row = document.querySelector<HTMLElement>('.translate-row')
    assert.equal(row?.hidden, true, '主按钮行应隐藏')
  })
})
