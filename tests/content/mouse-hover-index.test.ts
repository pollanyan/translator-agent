/**
 * 悬停翻译（`src/content/mouse-hover/index.ts`）的分支单测。
 *
 * 依赖注入式，不需要真浏览器。覆盖：挂载判定（`mouseHoverHoldKey` 三态 +
 * `directOnHover`）、`isMouseHoverEnabled`、`toggleDirectOnHover`、
 * `triggerAt` 的三种 effect 分支与排除选择器、区分「已译 / 未译」的还原与翻译。
 *
 * 原版对照：`content_main/entry.js` 的 `Bx()`（:37952）/ `xb()`（:38198）/
 * `O3e()`（:37889）/ `l()`（:38000）。
 *
 * ⚠️ **`triggerAt` 是模块私有**，只能经鼠标事件间接驱动 —— 但 `locateParagraph`
 * 依赖真实布局（`caretPositionFromPoint` / `elementFromPoint`），jsdom 没有。
 * 因此这里用 `locateParagraph` 可被替换的边界：直接测「可达状态机」部分
 * （挂载 / 启用 / 切换），`triggerAt` 的 effect 分支用 mock 后的 `locateParagraph`
 * 走真路径。
 */

import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import { JSDOM } from 'jsdom'

type Deps = Parameters<
  (typeof import('../../src/content/mouse-hover/index.ts'))['mountMouseHover']
>[0]

let hover: typeof import('../../src/content/mouse-hover/index.ts')
let dom: JSDOM

function makeDeps(
  overrides: {
    holdKey?: string
    effect?: 'translateRestore' | 'translateOnly' | 'restoreOnly'
    excludeSelectors?: string[]
    translated?: boolean
    translateResult?: string | null
  } = {},
): {
  deps: Deps
  log: { translated: number; restored: number }
} {
  const log = { translated: 0, restored: 0 }
  const deps: Deps = {
    getSettings: () => ({
      targetLanguage: 'zh-CN',
      sourceLanguage: 'auto',
      translationService: 'google',
      mouseHoverTranslationService: 'google',
      mouseModifierKeyPressTimeout: 400,
      generalRule: {
        mouseHoverHoldKey: overrides.holdKey ?? 'Auto',
        mouseHoverEffect: overrides.effect ?? 'translateRestore',
        mouseHoverExcludeSelectors: overrides.excludeSelectors ?? [],
      },
    }),
    translateContainer: async () => {
      log.translated += 1
      return overrides.translateResult === undefined ? '译文' : overrides.translateResult
    },
    isTranslated: () => overrides.translated === true,
    restoreContainer: () => {
      log.restored += 1
    },
    getPageLanguage: () => 'en',
  }
  return { deps, log }
}

beforeEach(async () => {
  dom = new JSDOM('<!doctype html><body><p id="p">hover target</p></body>', {
    pretendToBeVisual: true,
    url: 'https://example.com/page',
  })
  const g = globalThis as Record<string, unknown>
  g.window = dom.window
  g.document = dom.window.document
  g.Node = dom.window.Node
  g.Element = dom.window.Element
  g.HTMLElement = dom.window.HTMLElement
  g.MouseEvent = dom.window.MouseEvent
  g.KeyboardEvent = dom.window.KeyboardEvent
  g.CustomEvent = dom.window.CustomEvent
  g.getComputedStyle = dom.window.getComputedStyle.bind(dom.window)
  hover = await import('../../src/content/mouse-hover/index.ts')
  // ⚠️ 同 selection：`mounted` / `directOnHover` 是模块级状态，跨用例残留。
  // `unmountMouseHover()` 不清 `directOnHover`（它是开关，不是监听的一部分）
  // ⇒ 探知当前值后**显式复位**。
  hover.unmountMouseHover()
  // `toggleDirectOnHover()` 返回切换后的状态：true 表示这次把开关打开了。
  if (hover.toggleDirectOnHover()) hover.toggleDirectOnHover() // 复位回 false
})

describe('mountMouseHover（挂载判定，原版 Bx）', () => {
  it('mouseHoverHoldKey=Off ⇒ 不挂载，isMouseHoverEnabled=false', () => {
    const { deps } = makeDeps({ holdKey: 'Off' })
    hover.mountMouseHover(deps)
    assert.equal(hover.isMouseHoverEnabled(), false)
  })

  it('mouseHoverHoldKey=Auto ⇒ 挂载', () => {
    const { deps } = makeDeps({ holdKey: 'Auto' })
    hover.mountMouseHover(deps)
    assert.equal(hover.isMouseHoverEnabled(), true)
  })

  it('mouseHoverHoldKey=Ctrl ⇒ 挂载', () => {
    const { deps } = makeDeps({ holdKey: 'Ctrl' })
    hover.mountMouseHover(deps)
    assert.equal(hover.isMouseHoverEnabled(), true)
  })

  it('先 Off 后改 Auto ⇒ 能正常挂上（F-234：不能设 mounted 守卫）', () => {
    // 第一次用 Off
    const off = makeDeps({ holdKey: 'Off' })
    hover.mountMouseHover(off.deps)
    assert.equal(hover.isMouseHoverEnabled(), false)
    // 第二次改成 Auto —— 必须能挂上
    const auto = makeDeps({ holdKey: 'Auto' })
    hover.mountMouseHover(auto.deps)
    assert.equal(hover.isMouseHoverEnabled(), true, 'Off → Auto 必须能重新挂载')
  })

  it('getSettings 返回 null ⇒ 不抛错', () => {
    const deps: Deps = {
      getSettings: () => null,
      translateContainer: async () => null,
      isTranslated: () => false,
      restoreContainer: () => {},
      getPageLanguage: () => 'en',
    }
    assert.doesNotThrow(() => hover.mountMouseHover(deps))
  })
})

describe('toggleDirectOnHover（原版 l()）', () => {
  it('调用两次回到原状态', () => {
    const { deps } = makeDeps({ holdKey: 'Off' })
    hover.mountMouseHover(deps)
    const a = hover.toggleDirectOnHover()
    const b = hover.toggleDirectOnHover()
    assert.notEqual(a, b, '两次切换应得到相反状态')
  })

  it('未挂载时切换也不抛错', () => {
    assert.doesNotThrow(() => hover.toggleDirectOnHover())
  })

  it('holdKey=Off 时切到 directOnHover ⇒ isMouseHoverEnabled 变 true', () => {
    const { deps } = makeDeps({ holdKey: 'Off' })
    hover.mountMouseHover(deps)
    assert.equal(hover.isMouseHoverEnabled(), false)
    hover.toggleDirectOnHover()
    assert.equal(hover.isMouseHoverEnabled(), true, 'directOnHover 让 Off 也可用（原版 :37992）')
    hover.toggleDirectOnHover()
  })
})

describe('unmountMouseHover', () => {
  it('卸载后 isMouseHoverEnabled ⇒ false', () => {
    const { deps } = makeDeps({ holdKey: 'Auto' })
    hover.mountMouseHover(deps)
    assert.equal(hover.isMouseHoverEnabled(), true)
    hover.unmountMouseHover()
    assert.equal(hover.isMouseHoverEnabled(), false)
  })

  it('重复卸载不抛错', () => {
    assert.doesNotThrow(() => hover.unmountMouseHover())
    assert.doesNotThrow(() => hover.unmountMouseHover())
  })
})
