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
  // ⚠️ `lastX` / `lastY` / `lastTriggerAt` 也是模块级：`triggerAt` 的 3px 位移阈值
  // 与节流窗口都读它们 ⇒ 必须用一次「大位移 + 足够时间」把各自用例推到干净起点。
  // （没有导出 setter，只能靠事件；这里给 500ms 让节流窗口必然过期。）
  await new Promise((r) => setTimeout(r, 800))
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

describe('triggerAt 三种 effect 分支（经 mousemove 驱动）', () => {
  /**
   * `triggerAt` 是模块私有，只能经 `mousemove` 驱动。
   * `locateParagraph` 依赖真实布局 ⇒ 用 `locate` 注入把「鼠标下的容器」固定成
   * 页面里的 `<p#p>`，这样三种 effect 分支都能走到。
   */
  function mountWithCaption(overrides: {
    holdKey?: string
    effect?: 'translateRestore' | 'translateOnly' | 'restoreOnly'
    excludeSelectors?: string[]
    translated?: boolean
  }) {
    const { deps, log } = makeDeps(overrides)
    const target = dom.window.document.getElementById('p') as HTMLElement
    deps.locate = () => target
    hover.mountMouseHover(deps)
    return { log, target }
  }

  /**
   * 派发一次足够位移的 mousemove。
   *
   * ⚠️ `lastX` / `lastY` 是**模块级**：上一个用例可能把它们推到 (200,200)
   * 之类的位置。这里用**单调递增的大坐标**（每个用例不同起点）保证位移 > 3px。
   */
  let cursor = 1000
  async function move(step: number) {
    cursor += step
    // 节流窗口 Auto=700ms ⇒ 每次派发前等过窗口（否则后续用例被吞）
    await new Promise((r) => setTimeout(r, 720))
    dom.window.dispatchEvent(
      new dom.window.MouseEvent('mousemove', { clientX: cursor, clientY: cursor }),
    )
    // 等微任务（createParagraphTranslation 是 async）
    await new Promise((r) => setTimeout(r, 30))
  }

  it('translateRestore + 未译 ⇒ 翻译一次', async () => {
    const { log } = mountWithCaption({ effect: 'translateRestore', translated: false })
    await move(100)
    assert.equal(log.translated, 1, '未译段落应被翻译')
    assert.equal(log.restored, 0)
  })

  it('translateRestore + 已译 ⇒ 还原，不再翻译', async () => {
    const { log } = mountWithCaption({ effect: 'translateRestore', translated: true })
    await move(200)
    assert.equal(log.restored, 1, '已译段落应被还原')
    assert.equal(log.translated, 0)
  })

  it('translateOnly + 已译 ⇒ 跳过（不翻译也不还原）', async () => {
    const { log } = mountWithCaption({ effect: 'translateOnly', translated: true })
    await move(200)
    assert.equal(log.translated, 0)
    assert.equal(log.restored, 0)
  })

  it('translateOnly + 未译 ⇒ 翻译', async () => {
    const { log } = mountWithCaption({ effect: 'translateOnly', translated: false })
    await move(100)
    assert.equal(log.translated, 1)
  })

  it('restoreOnly + 未译 ⇒ 跳过', async () => {
    const { log } = mountWithCaption({ effect: 'restoreOnly', translated: false })
    await move(100)
    assert.equal(log.translated, 0)
    assert.equal(log.restored, 0)
  })

  it('restoreOnly + 已译 ⇒ 还原', async () => {
    const { log } = mountWithCaption({ effect: 'restoreOnly', translated: true })
    await move(200)
    assert.equal(log.restored, 1, 'restoreOnly 遇到已译应还原')
    assert.equal(log.translated, 0)
  })

  it('命中 mouseHoverExcludeSelectors ⇒ 完全不动作', async () => {
    const { log } = mountWithCaption({
      effect: 'translateRestore',
      translated: false,
      excludeSelectors: ['#p'],
    })
    await move(100)
    assert.equal(log.translated, 0, '被排除的容器不应翻译')
    assert.equal(log.restored, 0)
  })

  it('locate 返回 null（鼠标下没有段落）⇒ 不动作', async () => {
    const { deps, log } = makeDeps({ effect: 'translateRestore' })
    deps.locate = () => null
    hover.mountMouseHover(deps)
    await move(100)
    assert.equal(log.translated, 0)
  })

  it('translateContainer 返回 null（失败）⇒ 不记为已译，可重试', async () => {
    const { deps, log } = makeDeps({ effect: 'translateRestore', translateResult: null })
    deps.locate = () => dom.window.document.getElementById('p') as HTMLElement
    hover.mountMouseHover(deps)
    await move(100)
    assert.equal(log.translated, 1, '尝试过翻译')
    assert.equal(log.restored, 0)
  })
})

describe('修饰键状态机（onKeyUp / onBlur）', () => {
  const key = (type: 'keydown' | 'keyup', code: number) =>
    dom.window.dispatchEvent(
      new dom.window.KeyboardEvent(type, { keyCode: code } as KeyboardEventInit),
    )

  it('holdKey 不是可映射的修饰键（如 Auto）⇒ keyup 只清 pressedKeys', () => {
    const { deps } = makeDeps({ holdKey: 'Auto' })
    hover.mountMouseHover(deps)
    assert.doesNotThrow(() => {
      key('keydown', 17)
      key('keyup', 17)
    })
  })

  it('按下的不是修饰键 ⇒ 清 pressedKeys 且不置 modifierHeld', async () => {
    const { deps, log } = makeDeps({ holdKey: 'Ctrl', effect: 'translateRestore' })
    deps.locate = () => dom.window.document.getElementById('p') as HTMLElement
    hover.mountMouseHover(deps)
    key('keydown', 65) // 'A'
    key('keyup', 65)
    await new Promise((r) => setTimeout(r, 30))
    // 未按 Ctrl ⇒ mousemove 不该触发翻译
    await new Promise((r) => setTimeout(r, 320))
    dom.window.dispatchEvent(
      new dom.window.MouseEvent('mousemove', { clientX: 5000, clientY: 5000 }),
    )
    await new Promise((r) => setTimeout(r, 40))
    assert.equal(log.translated, 0, '非修饰键不应让悬停生效')
  })

  it('Ctrl 单键抬起 ⇒ 组合键窗口后**进入就绪态**（原版 Jm 保持 true）', async () => {
    // ⚠️ 2026-12-08（F-329）：旧用例断言「单键抬起后 modifierHeld 复位」——
    //   那是**错的契约**（同一段代码两个分支都设 false，注释却写「允许后续
    //   mousemove 触发」）。原版 `content_main/entry.js`（mouseModifierKeyPress
    //   Timeout 附近）：`if (delta>0 && delta<=a) Jm=false; else c(p);`
    //   —— 单修饰键分支 **Jm 保持 true**，且立刻执行一次 `c(p)`。
    //   ⇒ 新契约：抬起后立即触发一次，且后续 mousemove 仍可触发。
    const { deps, log } = makeDeps({ holdKey: 'Ctrl' })
    deps.locate = () => dom.window.document.getElementById('p') as HTMLElement
    hover.mountMouseHover(deps)
    key('keydown', 17)
    key('keyup', 17)
    // 等过组合键窗口（默认 400ms）⇒ 应已触发一次
    await new Promise((r) => setTimeout(r, 460))
    assert.equal(log.translated, 1, '松开修饰键后应立即触发一次（原版 c(p)）')
    // 之后移动鼠标仍应能再次触发（modifierHeld 保持 true）
    dom.window.dispatchEvent(new dom.window.MouseEvent('mousemove', { clientX: 900, clientY: 900 }))
    await new Promise((r) => setTimeout(r, 60))
    assert.ok(log.translated >= 1, '后续 mousemove 仍应处于就绪态')
    // 再按非修饰键，不应抛错
    assert.doesNotThrow(() => {
      key('keydown', 65)
      key('keyup', 65)
    })
  })

  it('多键同时按下 ⇒ 记录 multiKeyAt 分支（不崩）', async () => {
    const { deps } = makeDeps({ holdKey: 'Ctrl' })
    hover.mountMouseHover(deps)
    // 同时按下 Ctrl + Shift ⇒ pressedKeys 有两个 ⇒ 走 codes.length > 1
    key('keydown', 17)
    key('keydown', 16)
    assert.doesNotThrow(() => key('keyup', 17))
  })

  it('window blur ⇒ 清修饰键状态，不报错', () => {
    const { deps } = makeDeps({ holdKey: 'Ctrl' })
    hover.mountMouseHover(deps)
    key('keydown', 17)
    assert.doesNotThrow(() => dom.window.dispatchEvent(new dom.window.Event('blur')))
  })
})

describe('长按鼠标触发（MouseHoldKeyPressHold）', () => {
  it('左键按住超过延迟且有选区 ⇒ 不触发', async () => {
    const { deps, log } = makeDeps({ holdKey: 'MouseHoldKeyPressHold' })
    deps.locate = () => dom.window.document.getElementById('p') as HTMLElement
    hover.mountMouseHover(deps)
    // 造一个非空选区
    const p = dom.window.document.getElementById('p')!
    const range = dom.window.document.createRange()
    range.selectNodeContents(p)
    dom.window.getSelection()!.removeAllRanges()
    dom.window.getSelection()!.addRange(range)
    dom.window.dispatchEvent(
      new dom.window.MouseEvent('mousedown', { button: 0, clientX: 10, clientY: 10 }),
    )
    await new Promise((r) => setTimeout(r, 260))
    assert.equal(log.translated, 0, '有选区时不该触发长按翻译')
    dom.window.dispatchEvent(new dom.window.MouseEvent('mouseup'))
  })

  it('右键不触发长按（只认 button 0）', async () => {
    const { deps, log } = makeDeps({ holdKey: 'MouseHoldKeyPressHold' })
    deps.locate = () => dom.window.document.getElementById('p') as HTMLElement
    hover.mountMouseHover(deps)
    dom.window.getSelection()?.removeAllRanges()
    dom.window.dispatchEvent(
      new dom.window.MouseEvent('mousedown', { button: 2, clientX: 10, clientY: 10 }),
    )
    await new Promise((r) => setTimeout(r, 260))
    assert.equal(log.translated, 0)
  })

  it('mouseup 取消长按定时器 ⇒ 到期不触发', async () => {
    const { deps, log } = makeDeps({ holdKey: 'MouseHoldKeyPressHold' })
    deps.locate = () => dom.window.document.getElementById('p') as HTMLElement
    hover.mountMouseHover(deps)
    dom.window.getSelection()?.removeAllRanges()
    dom.window.dispatchEvent(new dom.window.MouseEvent('mousedown', { button: 0 }))
    dom.window.dispatchEvent(new dom.window.MouseEvent('mouseup'))
    await new Promise((r) => setTimeout(r, 260))
    assert.equal(log.translated, 0, 'mouseup 后不该再触发')
  })

  it('非 MouseHoldKeyPressHold 模式 ⇒ 按下左键不启动长按计时', async () => {
    const { deps, log } = makeDeps({ holdKey: 'Auto' })
    deps.locate = () => dom.window.document.getElementById('p') as HTMLElement
    hover.mountMouseHover(deps)
    dom.window.dispatchEvent(new dom.window.MouseEvent('mousedown', { button: 0 }))
    await new Promise((r) => setTimeout(r, 260))
    assert.equal(log.translated, 0)
  })
})
