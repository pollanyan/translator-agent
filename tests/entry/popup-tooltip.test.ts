/**
 * popup 悬浮 tooltip（2026-11-29 用户报告「原插件鼠标停留在？上会弹框提示」）。
 *
 * 原版证据（`recovery-v1.35.4-unpack/wakaru-unpack/popup/popup.js`）：
 * - 组件 `hr` = `_ce` @`:96405`，`var hr = _ce;` @`:96750`
 * - 气泡样式 @`:96645`：`padding 6px 20px` / `background #000` / `color #fff` /
 *   `border-radius 8px` / `font-size 12px`；`multiple` ⇒ `max-width 200px` +
 *   `white-space normal`；`width` 直接覆盖
 * - 定位 @`:96500`：`position absolute` / `z-index 1000` / `bottom 100%` / `left 50%`
 * - 触发 @`:96727`：`onMouseEnter` 显示、`onMouseLeave` 隐藏；`role="tooltip"`
 * - AI `?`：`Gce()` @`:3575949` → `f(hr, { width: 300, multiple: true, text: popup.aiContextToolTip })`
 * - 双语切换：@`:103265-103300` → 3 种文案（Same / Diff / changeTo*）
 *   + `tipStyle { left: -20, transform: unset, fontSize: 13, whiteSpace: pre }`
 *
 * ⚠️ 功能按钮（悬停翻译 / 划词翻译）**不用** tooltip 组件，只有原生 `title`
 * （`u0e()` @`:98905` 的 `title: e.title`）⇒ 本文件也断言它们没有气泡。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

// jsdom 会把颜色归一化为 `rgb(...)`（真浏览器 `getComputedStyle` 同样是 rgb）。
const BASE_STYLE: Record<string, string> = {
  padding: '6px 20px',
  backgroundColor: 'rgb(0, 0, 0)',
  color: 'rgb(255, 255, 255)',
  borderRadius: '8px',
  fontSize: '12px',
}

// 站点建议：让它命中 `translation`，覆盖 Diff / Same 两个分支。
before(async () => {
  installed = installChromeMock({
    tabs: [{ id: 1, url: 'https://app.immersivetranslate.com/pdf/' }],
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
        case 'rule:match':
          // 原版 `ctx.rule.translationMode` 由站点规则合并得来。
          return { ok: true, data: { total: 1, matched: [], translationMode: 'translation' } }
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

function containerOf(trigger: Element): HTMLElement {
  const container = trigger.closest('.tooltip-container')
  assert.ok(container, '触发节点应在 .tooltip-container 内')
  return container as HTMLElement
}

/** 气泡（`role="tooltip"`，原版 `F` 样式）。 */
function bubbleOf(trigger: Element): HTMLElement {
  const bubble = containerOf(trigger).querySelector<HTMLElement>('[role="tooltip"]')
  assert.ok(bubble, '缺少 role="tooltip" 气泡')
  return bubble
}

/** 定位层（原版 `H` 样式，气泡的父节点）。 */
function anchorOf(trigger: Element): HTMLElement {
  const anchor = bubbleOf(trigger).parentElement
  assert.ok(anchor)
  return anchor
}

function fire(node: Element, type: string): void {
  node.dispatchEvent(new MouseEvent(type, { bubbles: false }))
}

describe('AI 精翻「?」：hover 气泡', () => {
  it('气泡默认隐藏，hover 显示 / 离开隐藏', () => {
    const dot = document.querySelector('#ai-context-info')
    assert.ok(dot, '缺少 #ai-context-info')
    const container = containerOf(dot)
    const anchor = anchorOf(dot)
    assert.equal(anchor.hidden, true, '默认应隐藏')
    fire(container, 'mouseenter')
    assert.equal(anchor.hidden, false, 'mouseenter 后应显示')
    fire(container, 'mouseleave')
    assert.equal(anchor.hidden, true, 'mouseleave 后应隐藏')
  })

  it('文案 = popup.aiContextToolTip', () => {
    const bubble = bubbleOf(document.querySelector('#ai-context-info') as Element)
    assert.match(bubble.textContent ?? '', /AI/)
    assert.match(bubble.textContent ?? '', /上下文/)
  })

  it('气泡样式照抄原版（黑底 / 白字 / 8px 圆角 / 12px 字）', () => {
    const bubble = bubbleOf(document.querySelector('#ai-context-info') as Element)
    for (const [prop, value] of Object.entries(BASE_STYLE)) {
      assert.equal(bubble.style[prop as never], value, `${prop} 应为 ${value}`)
    }
    // 原版 AI tooltip 传 `width: 300`。
    assert.equal(bubble.style.width, '300px')
    // `multiple: true` ⇒ 换行 + 200px 上限。
    assert.equal(bubble.style.whiteSpace, 'normal')
    assert.equal(bubble.style.maxWidth, '200px')
  })

  it('定位层照抄原版（absolute / z-index 1000 / padding 10 / bottom 100% / left 50%）', () => {
    const anchor = anchorOf(document.querySelector('#ai-context-info') as Element)
    assert.equal(anchor.style.position, 'absolute')
    assert.equal(anchor.style.zIndex, '1000')
    assert.equal(anchor.style.padding, '10px')
    assert.equal(anchor.style.whiteSpace, 'nowrap')
    assert.equal(anchor.style.bottom, '100%')
    assert.equal(anchor.style.left, '50%')
    assert.equal(anchor.style.transform, 'translate(-50%, 0px)')
  })

  it('不再有旧的点击展开小字（#ai-context-hint 已删除）', () => {
    assert.equal(document.querySelector('#ai-context-hint'), null)
    const dot = document.querySelector('#ai-context-info') as HTMLElement
    assert.equal(dot.getAttribute('aria-expanded'), null)
  })
})

describe('双语 / 仅译文按钮：动态 tooltip', () => {
  it('按钮被包进 tooltip 容器，气泡默认隐藏', () => {
    const btn = document.querySelector('#toggle-mode')
    assert.ok(btn)
    assert.equal(anchorOf(btn).hidden, true)
  })

  it('站点建议 translation + 当前 dual ⇒ 「仍切换」（Diff 分支）', () => {
    const bubble = bubbleOf(document.querySelector('#toggle-mode') as Element)
    const text = bubble.textContent ?? ''
    assert.match(text, /仅译文/, '应填入站点建议的模式名（仅译文）')
    assert.match(text, /仍切换/, '用户模式与建议不同 ⇒ Diff 文案')
    // 原版 `changeToOnlyTempTranslationMode` / `changeToDual…` 的两行文案不应出现。
    assert.doesNotMatch(text, /当前为双语对照/)
  })

  it('气泡固定样式不变；tipStyle 只改定位层（原版 `H` 的 `...xe`）', () => {
    const trigger = document.querySelector('#toggle-mode') as Element
    const bubble = bubbleOf(trigger)
    for (const [prop, value] of Object.entries(BASE_STYLE)) {
      assert.equal(bubble.style[prop as never], value, `${prop} 应为 ${value}`)
    }
    // ⚠️ 原版 `tipStyle.fontSize: 13` 落在**定位层**，气泡仍是 12px（原版真实行为）。
    assert.equal(bubble.style.fontSize, '12px')
    const anchor = anchorOf(trigger)
    assert.equal(anchor.style.left, '-20px')
    assert.equal(anchor.style.transform, 'unset')
    assert.equal(anchor.style.fontSize, '13px')
    assert.equal(anchor.style.whiteSpace, 'pre')
  })

  it('hover 显示 / 离开隐藏', () => {
    const btn = document.querySelector('#toggle-mode') as HTMLElement
    const container = containerOf(btn)
    const anchor = anchorOf(btn)
    fire(container, 'mouseenter')
    assert.equal(anchor.hidden, false)
    fire(container, 'mouseleave')
    assert.equal(anchor.hidden, true)
  })

  it('没有原生 title（原版只靠自绘气泡，避免双提示框）', () => {
    const btn = document.querySelector('#toggle-mode') as HTMLElement
    assert.equal(btn.getAttribute('title'), null)
    // 无障碍名由 aria-label 承载，单行版。
    assert.ok((btn.getAttribute('aria-label') ?? '').length > 0)
    assert.doesNotMatch(btn.getAttribute('aria-label') ?? '', /\n/)
  })
})

describe('功能按钮：只有原生 title，不弹气泡', () => {
  it('悬停翻译 / 划词翻译均无 tooltip 容器', () => {
    const widgets = [...document.querySelectorAll('.widget-item')]
    assert.ok(widgets.length > 0, '应有功能按钮')
    for (const widget of widgets) {
      assert.equal(
        widget.closest('.tooltip-container'),
        null,
        `${widget.getAttribute('title')} 不应被 tooltip 包裹`,
      )
      assert.ok(widget.getAttribute('title'), '功能按钮应有原生 title')
    }
  })

  it('只有悬停翻译与划词翻译两个按钮（SPEC §3.2 排除文档/文本翻译）', () => {
    const titles = [...document.querySelectorAll('.widget-item')].map((w) =>
      (w.getAttribute('title') ?? '').trim(),
    )
    assert.deepEqual(titles.sort(), ['划词翻译', '鼠标悬停'].sort())
  })
})
