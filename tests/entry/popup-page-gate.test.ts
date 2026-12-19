/**
 * popup 入口：**打开即判定**「当前页面能不能翻」。
 *
 * 用户报告（2026-11-29）：原版打开 popup 就判断当前业务是否支持翻译，
 * 不支持则直接提示「暂无权限翻译当前页面（可能的原因是：新标签页或浏览器特权页面等）」。
 *
 * 原版证据（v1.35.4）：
 * - 分类 `zF()` `popup.js:105529-105545`
 *   （local-file → extension-page → restricted-page → extension-disabled →
 *     site-disabled → reload-page）。
 * - 判定时机 `gt()` `popup.js:105915-105956`：content context 到达时就跑，
 *   **不等用户点翻译**。
 * - 渲染 `Vde()` `popup.js:103173-103204`：
 *   ```
 *   (!errorMsg || e.type === "popup" && !M) && f(K_, { …主按钮行… }),
 *   f(Wde, { message: errorMsg }),       // ← 错误卡片
 *   T && f(H0, …), !b && f(Fs, { children: f(XB, …) })   // ← 功能按钮组仍渲染
 *   ```
 *   其中 `M = T && !!e.isContentReady && !e.isExtensionPage`。
 *   受限页（扩展商店 / 新标签页）content 未注入 ⇒ `!M` ⇒ **主按钮行照常渲染**（禁用态）。
 * - 错误卡片样式 `Wde()` `popup.js:103317` → `div.error-message-container`
 *   （`popup.css:2267-2303`：1px `#f53f3f` 边 + 圆角 12 + `--error-bg` 底）。
 *   位置在**主按钮行之后、功能按钮组之前**（用户截图 2/3）。
 * - 文案 `noPermissionForThisPage` = 「暂无权限翻译当前页面（可能的原因是：新标签页或浏览器特权页面等）」
 *   （`original-1365/locales/zh-CN.json`）。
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
              // 扩展商店页 content script 无法注入 ⇒ 未就绪。
              contentReady: false,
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
  it('**未点翻译**就显示「此页面为浏览器内置页面」错误卡片', () => {
    // 关键：这里没有任何 click，全靠 init 里的 applyPageGate()。
    const card = byId('page-error')
    assert.equal(card.hidden, false, '错误卡片应可见')
    assert.equal(card.className, 'error-message-container')
    assert.match(byId('page-error-text').textContent ?? '', /此页面为浏览器内置页面/)
  })

  it('提示不再是底部橙色 #status.warn（原版是主按钮下方的红边卡片）', () => {
    const status = byId('status')
    assert.equal(status.classList.contains('warn'), false)
    assert.equal(status.textContent ?? '', '', '#status 不应承载 gate 提示')
  })

  it('错误卡片位于主按钮行之后、功能按钮组之前', () => {
    const row = document.querySelector<HTMLElement>('.translate-row')
    const card = byId('page-error')
    const widgets = byId('widgets')
    assert.ok(row && card && widgets)
    const order = [...document.querySelectorAll('.popup-content *')]
    // compareDocumentPosition：card 在主按钮行之后、widgets 之前。
    assert.ok(row!.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING)
    assert.ok(widgets.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_PRECEDING)
    void order
  })

  it('主按钮被禁用', () => {
    assert.equal((byId('mt-translate-button') as HTMLButtonElement).disabled, true)
  })

  it('主按钮行与功能按钮组仍渲染（原版 `!M` ⇒ `K_` 照常渲染）', () => {
    // 原版 `(!errorMsg || e.type === "popup" && !M) && f(K_, …)`：
    // 受限页 content 未注入 ⇒ `M` 为假 ⇒ 主按钮行照常渲染（只是禁用）。
    const row = document.querySelector<HTMLElement>('.translate-row')
    assert.equal(row?.hidden ?? false, false, '主按钮行应仍可见')
    assert.equal(byId('widgets').hidden, false, '功能按钮组应仍可见')
  })
})
