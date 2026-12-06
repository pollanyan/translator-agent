/**
 * popup 初始化失败时**必须可见**（F-296，v0.0.322）。
 *
 * ## 发现的经过
 *
 * 用真实浏览器打开 `file:///…/dist/popup.html`（无 `chrome`），发现：
 * - 「更多功能」按钮**点击无反应**（`#more-drawer` 仍 `hidden`）
 * - `#service` 下拉只有 **2** 个 option（应 100+ 语言）
 * - `#assistant` 只剩 **1** 个
 * - **页面上没有任何报错**
 *
 * 根因：`void init()` 是**裸调用**。`init()` 第一步
 * `applyConfiguredInterfaceLocale()` 读 `chrome.storage` 就抛错 ⇒
 * 后面**全部事件绑定**都不执行 ⇒ 用户看到一个「点了没反应」的 popup。
 *
 * 真实扩展里 `chrome` 一定存在，但 `chrome.storage` / `chrome.tabs`
 * 也可能因权限、配额、崩溃而抛错 —— **同样会半死**。
 *
 * ## 为什么用 dist/popup.html 而不是手写 HTML
 *
 * 入口模块**顶层**就有 `const pageStatusCompact = el('page-status-compact')` 等
 * 十余个 `el()` 调用（`index.ts:48-60`），缺任何一个都会在 import 阶段抛错 ——
 * 那比 `init()` 更早，测不到本用例要测的分支。
 * ⇒ 直接用构建产物里的真实 HTML，保证 `el()` 全部能找到元素。
 *
 * 前提：`npm run build` 已跑（`check` 会先构建；直接跑本文件需先 build）。
 */

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { after, before, describe, it } from 'node:test'

import { flush, installDom } from './mock-env.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const POPUP_HTML = join(root, 'dist', 'popup.html')

let dom: ReturnType<typeof installDom>

before(async () => {
  if (!existsSync(POPUP_HTML)) {
    // 未构建 ⇒ 本文件的断言无意义（不是失败）。直接返回，用例内 skip。
    return
  }
  // 从构建产物里取出 `<body>` 内容（去掉 script，避免二次执行）。
  const html = readFileSync(POPUP_HTML, 'utf8')
  const body = html
    .slice(html.indexOf('<body'), html.lastIndexOf('</body>'))
    .replace(/<script[\s\S]*?<\/script>/g, '')
  dom = installDom(body)
  // **不装 chrome mock** —— 让 `init()` 在第一步就抛。
  await import('../../src/ui/popup/index.ts')
  await flush()
})

after(() => {
  dom?.restore?.()
})

describe('popup 初始化失败可见（F-296）', () => {
  it('init 抛错时 #status 显示原因（不是静默半死）', (t) => {
    if (!dom) return t.skip('dist/popup.html 不存在（未构建）')
    const status = dom.window.document.getElementById('status')
    assert.ok(status, '页面应有 #status 元素')
    assert.equal(status.hidden, false, '#status 应变为可见')
    // ⚠️ 界面显示**固定文案**（不含内部错误详情）—— 见 F-213 与
    //   `tests/ui/no-raw-error-in-ui.test.ts`：`error.message` 只进控制台。
    // ⚠️ 无 `chrome.i18n` 时 `t()` 返回 key 本身（`i18n.ts:79` 的
    //   `if (!raw) return key` 是**设计行为**）⇒ 这里两种形态都接受：
    //   真实扩展里显示中文，本用例环境显示 `ui_275a83e3`。
    assert.match(
      status.textContent ?? '',
      /初始化失败|ui_275a83e3/,
      `应给出用户可读的提示（或降级为 key），实际：「${status.textContent}」`,
    )
    assert.ok(
      !/chrome|ReferenceError|undefined/i.test(status.textContent ?? ''),
      '不应把内部错误细节显示给用户',
    )
  })
})
