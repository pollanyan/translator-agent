/**
 * 悬停翻译（`src/content/mouse-hover/index.ts`）分支单测（对齐原版 v1.36.5）。
 *
 * 覆盖：挂载判定（holdKey/directOnHover/simple 模式/设备门槛）、`CWe` 三种 effect、
 * 修饰键 keyup 状态机（400ms 窗口 + restore 方向动作）、自定义组合键 `Alt+Z`、
 * `MouseHoldKeyPressHold` 长按（delay 非 number → 1000、falsy 禁用）、
 * `same_text` 失败跳过、排除选择器、`window.blur` 清理。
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
    translateResult?: boolean | string | null
    pressDelay?: number
    popupMode?: 'full' | 'simple'
    simpleDisabled?: string[]
    confirmSupportMouse?: boolean
    inspect?: Deps['inspectContainer']
    timeout?: number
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
      mouseModifierKeyPressTimeout: overrides.timeout ?? 60,
      popupMode: overrides.popupMode ?? 'full',
      simpleModeDisabledFeatures: overrides.simpleDisabled ?? [],
      confirmSupportMouse: overrides.confirmSupportMouse,
      generalRule: {
        mouseHoverHoldKey: overrides.holdKey ?? 'Auto',
        mouseHoverEffect: overrides.effect ?? 'translateRestore',
        mouseHoverExcludeSelectors: overrides.excludeSelectors ?? [],
        mousePressHoldTranslateDelay: overrides.pressDelay ?? 100,
      },
    }),
    translateContainer: async () => {
      log.translated += 1
      return overrides.translateResult === undefined ? true : overrides.translateResult
    },
    isTranslated: () => overrides.translated === true,
    restoreContainer: () => {
      log.restored += 1
    },
    inspectContainer:
      overrides.inspect ??
      ((container) => ({
        root: container,
        hasParagraphs: true,
        anyTranslated: overrides.translated === true,
        failed: false,
      })),
    isExcludedNode: () => false,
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
  hover.unmountMouseHover()
  hover.resetMouseHoverState()
  await Promise.resolve()
})

function target(): HTMLElement {
  return dom.window.document.getElementById('p') as HTMLElement
}

function move(x: number, y = x): void {
  dom.window.dispatchEvent(new dom.window.MouseEvent('mousemove', { clientX: x, clientY: y }))
}

async function wait(ms: number): Promise<void> {
  await new Promise((r) => setTimeout(r, ms))
}

describe('mountMouseHover（挂载判定，原版 MB）', () => {
  it('mouseHoverHoldKey=Off ⇒ 不启用', () => {
    const { deps } = makeDeps({ holdKey: 'Off' })
    hover.mountMouseHover(deps)
    assert.equal(hover.isMouseHoverEnabled(), false)
  })

  it('mouseHoverHoldKey=Auto ⇒ 启用', () => {
    const { deps } = makeDeps({ holdKey: 'Auto' })
    hover.mountMouseHover(deps)
    assert.equal(hover.isMouseHoverEnabled(), true)
  })

  it('mouseHoverHoldKey=Ctrl ⇒ 启用', () => {
    const { deps } = makeDeps({ holdKey: 'Ctrl' })
    hover.mountMouseHover(deps)
    assert.equal(hover.isMouseHoverEnabled(), true)
  })

  it('先 Off 后改 Auto（配置热更新先 unmount 再 mount）⇒ 能挂载', () => {
    hover.mountMouseHover(makeDeps({ holdKey: 'Off' }).deps)
    hover.unmountMouseHover()
    hover.mountMouseHover(makeDeps({ holdKey: 'Auto' }).deps)
    assert.equal(hover.isMouseHoverEnabled(), true)
  })

  it('simple 模式禁用 hover ⇒ 不挂载', () => {
    const { deps } = makeDeps({ holdKey: 'Auto', popupMode: 'simple', simpleDisabled: ['hover'] })
    hover.mountMouseHover(deps)
    assert.equal(hover.isMouseHoverEnabled(), false)
    dom.window.dispatchEvent(new dom.window.MouseEvent('mousemove', { clientX: 10, clientY: 10 }))
  })

  it('confirmSupportMouse=false ⇒ 不挂载', () => {
    const { deps } = makeDeps({ holdKey: 'Auto', confirmSupportMouse: false })
    hover.mountMouseHover(deps)
    assert.equal(hover.isMouseHoverEnabled(), false)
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

describe('toggleDirectOnHover（原版 l() / ky 切换）', () => {
  it('两次切换回到原状态', () => {
    hover.mountMouseHover(makeDeps({ holdKey: 'Off' }).deps)
    const a = hover.toggleDirectOnHover()
    const b = hover.toggleDirectOnHover()
    assert.notEqual(a, b)
  })

  it('未挂载时切换不抛错', () => {
    assert.doesNotThrow(() => hover.toggleDirectOnHover())
  })

  it('holdKey=Off 切到 directOnHover ⇒ 启用并允许 Auto 悬停', async () => {
    const { deps, log } = makeDeps({ holdKey: 'Off' })
    deps.locate = () => target()
    hover.mountMouseHover(deps)
    assert.equal(hover.isMouseHoverEnabled(), false)
    hover.toggleDirectOnHover()
    assert.equal(hover.isMouseHoverEnabled(), true)
    move(100)
    await wait(30)
    assert.equal(log.translated, 1, 'directOnHover 走 auto 悬停分支')
    hover.toggleDirectOnHover()
  })
})

describe('unmountMouseHover / 清理', () => {
  it('卸载后启用状态 false；重复卸载不抛错', () => {
    hover.mountMouseHover(makeDeps({ holdKey: 'Auto' }).deps)
    hover.unmountMouseHover()
    assert.equal(hover.isMouseHoverEnabled(), false)
    assert.doesNotThrow(() => hover.unmountMouseHover())
  })
})

describe('effect 决策（原版 CWe + j2）', () => {
  function mountAt(overrides: Parameters<typeof makeDeps>[0] = {}) {
    const { deps, log } = makeDeps(overrides)
    deps.locate = () => target()
    hover.mountMouseHover(deps)
    return { deps, log }
  }

  it('translateRestore + 未译（mousemove，t=false）⇒ 翻译', async () => {
    const { log } = mountAt({ effect: 'translateRestore', translated: false })
    move(100)
    await wait(30)
    assert.equal(log.translated, 1)
    assert.equal(log.restored, 0)
  })

  it('translateRestore + 已译（mousemove，t=false）⇒ skip（不还原）', async () => {
    const { log } = mountAt({ effect: 'translateRestore', translated: true })
    move(100)
    await wait(30)
    assert.equal(log.translated, 0)
    assert.equal(log.restored, 0)
  })

  it('translateOnly + 已译 ⇒ skip；未译 ⇒ 翻译', async () => {
    const a = mountAt({ effect: 'translateOnly', translated: true })
    move(100)
    await wait(30)
    assert.equal(a.log.translated, 0)
    assert.equal(a.log.restored, 0)
    hover.unmountMouseHover()
    hover.resetMouseHoverState()
    const b = mountAt({ effect: 'translateOnly', translated: false })
    move(200)
    await wait(30)
    assert.equal(b.log.translated, 1)
  })

  it('restoreOnly + 未译 ⇒ skip', async () => {
    const { log } = mountAt({ effect: 'restoreOnly', translated: false })
    move(100)
    await wait(30)
    assert.equal(log.translated, 0)
    assert.equal(log.restored, 0)
  })

  it('translateRestore + 已译：修饰键 keyup 动作（t=true）⇒ 还原', async () => {
    const { log } = mountAt({ holdKey: 'Ctrl', effect: 'translateRestore', translated: true })
    move(100)
    dom.window.dispatchEvent(
      new dom.window.KeyboardEvent('keydown', { keyCode: 17 } as KeyboardEventInit),
    )
    dom.window.dispatchEvent(
      new dom.window.KeyboardEvent('keyup', { keyCode: 17 } as KeyboardEventInit),
    )
    await wait(120)
    assert.equal(log.restored, 1, '已译段落被 keyup 动作还原')
    assert.equal(log.translated, 0)
  })

  it('translateRestore + 未译：修饰键 keyup 动作（t=true）⇒ 翻译', async () => {
    const { log } = mountAt({ holdKey: 'Ctrl', effect: 'translateRestore', translated: false })
    move(100)
    dom.window.dispatchEvent(
      new dom.window.KeyboardEvent('keydown', { keyCode: 17 } as KeyboardEventInit),
    )
    dom.window.dispatchEvent(
      new dom.window.KeyboardEvent('keyup', { keyCode: 17 } as KeyboardEventInit),
    )
    await wait(120)
    assert.equal(log.translated, 1)
    assert.equal(log.restored, 0)
  })

  it('restoreOnly + 已译：keyup 动作 ⇒ 还原', async () => {
    const { log } = mountAt({ holdKey: 'Ctrl', effect: 'restoreOnly', translated: true })
    move(100)
    dom.window.dispatchEvent(
      new dom.window.KeyboardEvent('keydown', { keyCode: 17 } as KeyboardEventInit),
    )
    dom.window.dispatchEvent(
      new dom.window.KeyboardEvent('keyup', { keyCode: 17 } as KeyboardEventInit),
    )
    await wait(120)
    assert.equal(log.restored, 1)
  })

  it('translateOnly + 已译：keyup 动作 t=true ⇒ 仍 skip（不清除/不还原）', async () => {
    const { log } = mountAt({ holdKey: 'Ctrl', effect: 'translateOnly', translated: true })
    move(100)
    dom.window.dispatchEvent(
      new dom.window.KeyboardEvent('keydown', { keyCode: 17 } as KeyboardEventInit),
    )
    dom.window.dispatchEvent(
      new dom.window.KeyboardEvent('keyup', { keyCode: 17 } as KeyboardEventInit),
    )
    await wait(120)
    assert.equal(log.translated, 0)
    assert.equal(log.restored, 0)
  })

  it('命中 mouseHoverExcludeSelectors ⇒ 完全不动作', async () => {
    const { log } = mountAt({
      effect: 'translateRestore',
      translated: false,
      excludeSelectors: ['#p'],
    })
    move(100)
    await wait(30)
    assert.equal(log.translated, 0)
    assert.equal(log.restored, 0)
  })

  it('locate 返回 null ⇒ 不动作', async () => {
    const { deps, log } = makeDeps({ effect: 'translateRestore' })
    deps.locate = () => null
    hover.mountMouseHover(deps)
    move(100)
    await wait(30)
    assert.equal(log.translated, 0)
  })

  it('translateContainer 失败（false/null）⇒ 不记已译，重新悬停可重试', async () => {
    const { deps, log } = makeDeps({ effect: 'translateRestore', translateResult: false })
    deps.locate = () => target()
    hover.mountMouseHover(deps)
    move(100)
    await wait(30)
    assert.equal(log.translated, 1)
    await wait(750)
    move(120)
    await wait(30)
    assert.equal(log.translated, 2, '未成功不缓存，重新悬停应重试')
  })

  it('Auto 模式下 same_text 失败段落 ⇒ 直接跳过', async () => {
    const { deps, log } = makeDeps({
      effect: 'translateRestore',
      inspect: (container) => ({
        root: container,
        hasParagraphs: true,
        anyTranslated: false,
        failed: true,
      }),
    })
    deps.locate = () => target()
    target().setAttribute('data-imt_insert_failed_reason', 'same_text')
    hover.mountMouseHover(deps)
    move(100)
    await wait(30)
    assert.equal(log.translated, 0, 'Auto 不应重试 same_text 段落')
  })

  it('失败标记 + t=true 且非 translateOnly ⇒ 清标记（restoreContainer）且本次不重试', async () => {
    let restored = 0
    const { deps } = makeDeps({
      holdKey: 'Ctrl',
      effect: 'translateRestore',
      inspect: (container) => ({
        root: container,
        hasParagraphs: true,
        anyTranslated: false,
        failed: true,
      }),
    })
    deps.restoreContainer = () => {
      restored += 1
    }
    deps.locate = () => target()
    hover.mountMouseHover(deps)
    move(100)
    dom.window.dispatchEvent(
      new dom.window.KeyboardEvent('keydown', { keyCode: 17 } as KeyboardEventInit),
    )
    dom.window.dispatchEvent(
      new dom.window.KeyboardEvent('keyup', { keyCode: 17 } as KeyboardEventInit),
    )
    await wait(120)
    assert.equal(restored, 1, 't=true 清除失败标记')
  })
})

describe('修饰键状态机（onKeyUp / onBlur / 组合键窗口）', () => {
  const key = (type: 'keydown' | 'keyup', code: number) =>
    dom.window.dispatchEvent(
      new dom.window.KeyboardEvent(type, { keyCode: code } as KeyboardEventInit),
    )

  it('Auto 模式不注册键盘监听（按键不抛错）', () => {
    const { deps } = makeDeps({ holdKey: 'Auto' })
    hover.mountMouseHover(deps)
    assert.doesNotThrow(() => {
      key('keydown', 17)
      key('keyup', 17)
    })
  })

  it('非修饰键 ⇒ 不触发且不进入就绪态', async () => {
    const { deps, log } = makeDeps({ holdKey: 'Ctrl', effect: 'translateRestore' })
    deps.locate = () => target()
    hover.mountMouseHover(deps)
    key('keydown', 65)
    key('keyup', 65)
    await wait(100)
    move(300)
    await wait(30)
    assert.equal(log.translated, 0)
  })

  it('单修饰键抬起后延迟触发一次动作；之后 mousemove 不再触发（原版 LWe 清 Hh）', async () => {
    const { deps, log } = makeDeps({ holdKey: 'Ctrl', timeout: 50 })
    deps.locate = () => target()
    hover.mountMouseHover(deps)
    key('keydown', 17)
    key('keyup', 17)
    await wait(100)
    assert.equal(log.translated, 1, 'keyup 超时后执行一次 c()')
    move(900)
    await wait(30)
    assert.equal(log.translated, 1, 'document 的 d 之后 window LWe 会清 Hh，mousemove 不应触发')
  })

  it('Shift 单修饰键：keyup 延迟触发一次，随后悬停不再直连翻译', async () => {
    const { deps, log } = makeDeps({ holdKey: 'Shift', timeout: 50 })
    deps.locate = () => target()
    hover.mountMouseHover(deps)
    key('keydown', 16)
    key('keyup', 16)
    await wait(100)
    assert.equal(log.translated, 1, 'Shift keyup 超时后应执行一次 c()')
    move(900)
    await wait(30)
    assert.equal(log.translated, 1, 'Shift 抬起后不应退化成直接悬停翻译')
  })

  it('组合键窗口内按过多键 ⇒ 取消本次触发', async () => {
    const { deps, log } = makeDeps({ holdKey: 'Ctrl', timeout: 80 })
    deps.locate = () => target()
    hover.mountMouseHover(deps)
    move(100)
    key('keydown', 17)
    key('keydown', 16)
    key('keyup', 16) // codes=[17,16] ⇒ multiKeyAt 记录、modifierHeld=false
    await wait(150)
    assert.equal(log.translated, 0, '多键组合窗口内不应触发单修饰键动作')
  })

  it('自定义组合键 Alt+Z ⇒ 立即以 restore 方向触发', async () => {
    const { deps, log } = makeDeps({
      holdKey: 'Alt+Z',
      effect: 'translateRestore',
      translated: true,
    })
    deps.locate = () => target()
    hover.mountMouseHover(deps)
    move(100)
    dom.window.dispatchEvent(
      new dom.window.KeyboardEvent('keydown', {
        key: 'z',
        altKey: true,
        keyCode: 90,
      } as KeyboardEventInit),
    )
    await wait(30)
    assert.equal(log.restored, 1, '自定义组合键触发 restore')
  })

  it('自定义组合键在输入框 / contenteditable 内被过滤（原版 hotkeys filter）', async () => {
    const { deps, log } = makeDeps({
      holdKey: 'Alt+Z',
      effect: 'translateRestore',
      translated: true,
    })
    deps.locate = () => target()
    hover.mountMouseHover(deps)
    move(100)
    const input = dom.window.document.createElement('input')
    input.type = 'text'
    dom.window.document.body.appendChild(input)
    input.dispatchEvent(
      new dom.window.KeyboardEvent('keydown', {
        key: 'z',
        altKey: true,
        keyCode: 90,
        bubbles: true,
      } as KeyboardEventInit),
    )
    const editable = dom.window.document.createElement('div')
    editable.setAttribute('contenteditable', 'true')
    dom.window.document.body.appendChild(editable)
    // jsdom 不计算 isContentEditable，这里模拟真实浏览器的可编辑继承态。
    Object.defineProperty(editable, 'isContentEditable', { value: true, configurable: true })
    editable.dispatchEvent(
      new dom.window.KeyboardEvent('keydown', {
        key: 'z',
        altKey: true,
        keyCode: 90,
        bubbles: true,
      } as KeyboardEventInit),
    )
    await wait(30)
    assert.equal(log.restored, 0, '可编辑目标不应触发悬停组合键')
    // 普通页面元素仍可触发
    dom.window.dispatchEvent(
      new dom.window.KeyboardEvent('keydown', {
        key: 'z',
        altKey: true,
        keyCode: 90,
      } as KeyboardEventInit),
    )
    await wait(30)
    assert.equal(log.restored, 1)
  })

  it('window blur 不抛错（Auto 取消节流 / 其他清 Hh）', () => {
    hover.mountMouseHover(makeDeps({ holdKey: 'Auto' }).deps)
    assert.doesNotThrow(() => dom.window.dispatchEvent(new dom.window.Event('blur')))
    hover.unmountMouseHover()
    hover.mountMouseHover(makeDeps({ holdKey: 'Ctrl' }).deps)
    assert.doesNotThrow(() => dom.window.dispatchEvent(new dom.window.Event('blur')))
  })
})

describe('长按鼠标触发（MouseHoldKeyPressHold / cFt）', () => {
  it('左键按住超过延迟且无选区 ⇒ 触发动作（restore 方向）', async () => {
    const { deps, log } = makeDeps({ holdKey: 'MouseHoldKeyPressHold', pressDelay: 50 })
    deps.locate = () => target()
    hover.mountMouseHover(deps)
    dom.window.getSelection()?.removeAllRanges()
    dom.window.dispatchEvent(
      new dom.window.MouseEvent('mousedown', { button: 0, clientX: 10, clientY: 10 }),
    )
    await wait(110)
    assert.equal(log.translated, 1)
    dom.window.dispatchEvent(new dom.window.MouseEvent('mouseup'))
  })

  it('有选区 ⇒ 不触发', async () => {
    const { deps, log } = makeDeps({ holdKey: 'MouseHoldKeyPressHold', pressDelay: 50 })
    deps.locate = () => target()
    hover.mountMouseHover(deps)
    const range = dom.window.document.createRange()
    range.selectNodeContents(target())
    dom.window.getSelection()!.removeAllRanges()
    dom.window.getSelection()!.addRange(range)
    dom.window.dispatchEvent(new dom.window.MouseEvent('mousedown', { button: 0 }))
    await wait(110)
    assert.equal(log.translated, 0)
    dom.window.dispatchEvent(new dom.window.MouseEvent('mouseup'))
  })

  it('右键不触发（只认 button 0）', async () => {
    const { deps, log } = makeDeps({ holdKey: 'MouseHoldKeyPressHold', pressDelay: 50 })
    deps.locate = () => target()
    hover.mountMouseHover(deps)
    dom.window.getSelection()?.removeAllRanges()
    dom.window.dispatchEvent(new dom.window.MouseEvent('mousedown', { button: 2 }))
    await wait(110)
    assert.equal(log.translated, 0)
  })

  it('mouseup 取消长按定时器', async () => {
    const { deps, log } = makeDeps({ holdKey: 'MouseHoldKeyPressHold', pressDelay: 50 })
    deps.locate = () => target()
    hover.mountMouseHover(deps)
    dom.window.getSelection()?.removeAllRanges()
    dom.window.dispatchEvent(new dom.window.MouseEvent('mousedown', { button: 0 }))
    dom.window.dispatchEvent(new dom.window.MouseEvent('mouseup'))
    await wait(110)
    assert.equal(log.translated, 0)
  })

  it('mousePressHoldTranslateDelay 为 falsy ⇒ 禁用长按', async () => {
    const { deps, log } = makeDeps({ holdKey: 'MouseHoldKeyPressHold', pressDelay: 0 })
    deps.locate = () => target()
    hover.mountMouseHover(deps)
    dom.window.getSelection()?.removeAllRanges()
    dom.window.dispatchEvent(new dom.window.MouseEvent('mousedown', { button: 0 }))
    await wait(110)
    assert.equal(log.translated, 0)
  })

  it('非 MouseHoldKeyPressHold 模式 ⇒ 左键不启动长按计时', async () => {
    const { deps, log } = makeDeps({ holdKey: 'Auto', pressDelay: 50 })
    deps.locate = () => target()
    hover.mountMouseHover(deps)
    dom.window.dispatchEvent(new dom.window.MouseEvent('mousedown', { button: 0 }))
    await wait(110)
    assert.equal(log.translated, 0)
  })
})

describe('decideHoverAction（CWe 纯函数）', () => {
  it('无段落 ⇒ parse（即使 effect=restoreOnly/translateOnly）', () => {
    assert.equal(hover.decideHoverAction(false, false, 'restoreOnly', false), 'parse')
    assert.equal(hover.decideHoverAction(false, true, 'restoreOnly', true), 'parse')
    assert.equal(hover.decideHoverAction(false, true, 'translateOnly', true), 'parse')
  })

  it('translateRestore：已译仅 t=true 才 restore；未译 parse', () => {
    assert.equal(hover.decideHoverAction(true, true, 'translateRestore', false), 'skip')
    assert.equal(hover.decideHoverAction(true, true, 'translateRestore', true), 'restore')
    assert.equal(hover.decideHoverAction(true, false, 'translateRestore', false), 'parse')
    assert.equal(hover.decideHoverAction(true, false, 'translateRestore', true), 'parse')
  })

  it('translateOnly：已译永远 skip；未译 parse', () => {
    assert.equal(hover.decideHoverAction(true, true, 'translateOnly', false), 'skip')
    assert.equal(hover.decideHoverAction(true, true, 'translateOnly', true), 'skip')
    assert.equal(hover.decideHoverAction(true, false, 'translateOnly', true), 'parse')
  })

  it('restoreOnly：仅已译且 t=true 才 restore', () => {
    assert.equal(hover.decideHoverAction(true, true, 'restoreOnly', true), 'restore')
    assert.equal(hover.decideHoverAction(true, true, 'restoreOnly', false), 'skip')
    assert.equal(hover.decideHoverAction(true, false, 'restoreOnly', true), 'skip')
    assert.equal(hover.decideHoverAction(true, false, 'restoreOnly', false), 'skip')
  })
})
