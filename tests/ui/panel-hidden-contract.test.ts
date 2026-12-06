/**
 * `[hidden]` 必须真的隐藏页面容器（F-304，v0.0.330）。
 *
 * ## 这个 BUG 有多严重
 *
 * `activate()` 用 `panel.hidden = panel.dataset.section !== sectionId` 切页。
 * 但若某条 CSS 用 `display: flex !important` 定了页面容器，它会**压过**
 * 浏览器的 `[hidden] { display: none }` ⇒ **切走了的页面仍然可见**。
 *
 * 实测（真实扩展上下文）：
 * ```
 * #about 页上 .settings-v2-panel[data-section="selection_translation"]
 *   hidden: true, display: "flex", 732 × 933, visible: true
 * ```
 * 用户在「关于」页看到「划词翻译」的整页内容压在上面。
 *
 * ## 历史：这是**第二次**踩同一个坑
 *
 * | 轮次 | 漏的地方 |
 * |---|---|
 * | F-222（v0.0.2xx）| `basic-page` 的子 panel（`display:contents !important`）|
 * | **F-304（v0.0.330）**| `selection-translation-page`（`display:flex !important`）|
 *
 * 两次都是「逐条补 `[hidden]` 例外」⇒ 必然漏。本轮补的是**通用兜底**：
 * `body.settings-v2-body .settings-v2-panel[data-section][hidden] { display:none !important }`
 *
 * ## 为什么用静态断言
 *
 * 真实浏览器测法已做过（`/tmp/allpages.mjs`，11 页全绿），但需要 CFT + 十几秒。
 * 这里钉的是**结构性契约**：通用兜底规则必须存在，且必须在 `!important` 覆盖
 * 规则之后（CSS 同级特异性下「后出现者胜」）。
 */

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it } from 'node:test'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const CSS = readFileSync(join(root, 'src', 'styles', 'options-modern.css'), 'utf8')

describe('[hidden] 必须真的隐藏页面容器（F-304）', () => {
  it('存在通用兜底规则 .settings-v2-panel[data-section][hidden]', () => {
    assert.match(
      CSS,
      /\.settings-v2-panel\[data-section\]\[hidden\]\s*\{[^}]*display:\s*none\s*!important/,
      '缺少通用 `[hidden]` 兜底 —— 任何 `display:* !important` 的页面容器都会泄漏到别的页',
    )
  })

  it('兜底规则出现在所有 display 覆盖之后（同特异性下后者胜）', () => {
    // ⚠️ 取**最后**一处 —— 文件里有两处匹配（554 行是 `basic-page` 的子选择器，
    //    5470 行才是通用兜底）。CSS 同特异性下后者胜，必须用最后一条判断。
    const matches = [...CSS.matchAll(/\.settings-v2-panel\[data-section\]\[hidden\]\s*\{/g)]
    const guard = matches.at(-1)?.index ?? -1
    assert.ok(guard > 0, '找不到兜底规则')
    // 收集所有「给 settings-v2 页面容器设 display 且带 !important」的位置
    const overrides = [
      ...CSS.matchAll(
        /\.settings-v2-panel\.settings-v2-[a-z-]+-page\s*\{[^}]*display:[^;]*!important/g,
      ),
    ].map((m) => m.index ?? 0)
    for (const idx of overrides) {
      assert.ok(
        guard > idx,
        `兜底规则（${guard}）必须出现在 display 覆盖（${idx}）之后，否则被压过`,
      )
    }
  })

  it('每个 `display: * !important` 的页面容器都有对应 [hidden] 例外', () => {
    // 找出所有 `display:...!important` 的 -page 容器
    const containers = [
      ...CSS.matchAll(
        /\.settings-v2-panel\.(settings-v2-[a-z-]+-page)\s*\{[^}]*display:[^;]*!important/g,
      ),
    ].map((m) => m[1])
    const missing = []
    for (const cls of containers) {
      // 要么有专属 [hidden] 例外，要么被通用兜底覆盖（通用兜底存在即可）
      const hasGeneric = /\.settings-v2-panel\[data-section\]\[hidden\]/.test(CSS)
      if (!hasGeneric && !new RegExp(`\\.${cls}\\[hidden\\]`).test(CSS)) missing.push(cls)
    }
    assert.deepEqual(missing, [], `以下容器会压过 [hidden]：${missing.join(', ')}`)
  })
})
