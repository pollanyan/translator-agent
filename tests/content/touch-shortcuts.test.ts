/**
 * 触摸快捷键（F-315）——手势识别与配置解析。
 *
 * 证据：原版 `content_main.js` 的 `kdt` 手势注册表 + `Ddt()` 取值链
 * （`standard-tests` 不覆盖的触摸路径，这里用真实 `TouchEvent` 驱动）。
 */
import assert from 'node:assert/strict'
import { before, describe, it } from 'node:test'
import { JSDOM } from 'jsdom'

// ⚠️ 动态 import：本模块在加载时就会绑定 `document`（`bindSlide` / `bindFingers`
// 直接用全局 document）⇒ 必须等 `before` 装好 jsdom 全局之后再 import。
type TouchMod = typeof import('../../src/content/touch-shortcuts.ts')
let bindTouchShortcuts: TouchMod['bindTouchShortcuts']
let resolveTouchGesture: TouchMod['resolveTouchGesture']
let dom: JSDOM

before(async () => {
  dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true })
  const g = globalThis as unknown as Record<string, unknown>
  g.document = dom.window.document
  g.Node = dom.window.Node
  g.Event = dom.window.Event
  g.HTMLElement = dom.window.HTMLElement
  g.Element = dom.window.Element
  const mod = await import('../../src/content/touch-shortcuts.ts')
  bindTouchShortcuts = mod.bindTouchShortcuts
  resolveTouchGesture = mod.resolveTouchGesture
})

/** 在 jsdom 里构造一个 `Touch`（jsdom 默认没有 Touch 构造器）。 */
function touch(x: number, y: number, id = 1): Touch {
  return { identifier: id, clientX: x, clientY: y, target: document.body } as unknown as Touch
}

function fireTouch(
  type: 'touchstart' | 'touchend',
  options: { touches?: Touch[]; changed?: Touch[] },
): void {
  const event = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'touches', { value: options.touches ?? [] })
  Object.defineProperty(event, 'changedTouches', { value: options.changed ?? [] })
  document.dispatchEvent(event)
}

describe('resolveTouchGesture（原版 Ddt）', () => {
  it('直接配置优先', () => {
    assert.equal(
      resolveTouchGesture(
        { touchShortcutsToggleTranslatePage: 'slide.left' },
        'touchShortcutsToggleTranslatePage',
      ),
      'slide.left',
    )
  })

  it('fingerCountTo* 回退 ⇒ fingers.<n>', () => {
    // 出厂：touchShortcutsToggleTranslatePage = "fingers.4"，
    // 但若直接值缺失、只有 fingerCount 为 3 ⇒ 解析成 fingers.3
    assert.equal(
      resolveTouchGesture(
        { fingerCountToToggleTranslagePageWhenTouching: 3 },
        'touchShortcutsToggleTranslatePage',
      ),
      'fingers.3',
    )
  })

  it('出厂默认解析为 fingers.4（不是 Off）', () => {
    assert.equal(
      resolveTouchGesture(
        {
          touchShortcutsToggleTranslatePage: 'fingers.4',
          fingerCountToToggleTranslagePageWhenTouching: 4,
        },
        'touchShortcutsToggleTranslatePage',
      ),
      'fingers.4',
    )
  })

  it('非法值 ⇒ touchShortcutsOff', () => {
    assert.equal(
      resolveTouchGesture(
        { touchShortcutsToggleTranslatePage: 'bogus' },
        'touchShortcutsToggleTranslatePage',
      ),
      'touchShortcutsOff',
    )
    assert.equal(
      resolveTouchGesture(undefined, 'touchShortcutsInputTranslate'),
      'touchShortcutsOff',
    )
  })
})

describe('bindTouchShortcuts —— 手势触发', () => {
  it('关闭的手势不注册监听（出厂 4 条 Off）', () => {
    const hits: string[] = []
    const bindings = bindTouchShortcuts(
      {
        touchShortcutsToggleTranslatePage: 'touchShortcutsOff',
        touchShortcutsToggleTranslationMask: 'touchShortcutsOff',
        touchShortcutsToggleTranslatePageOnlyTranslation: 'touchShortcutsOff',
        touchShortcutsTouchElement: 'touchShortcutsOff',
        touchShortcutsInputTranslate: 'touchShortcutsOff',
      } as never,
      (c) => hits.push(c),
    )
    assert.equal(bindings.length, 0)
  })

  it('fingers.4：4 指触摸 200ms 后触发；3 指不触发', async () => {
    const hits: string[] = []
    const bindings = bindTouchShortcuts({ touchShortcutsToggleTranslatePage: 'fingers.4' }, (c) =>
      hits.push(c),
    )
    assert.equal(bindings.length, 1)

    // 3 指 ⇒ 不触发
    fireTouch('touchstart', { touches: [touch(1, 1, 1), touch(2, 2, 2), touch(3, 3, 3)] })
    await new Promise((r) => setTimeout(r, 260))
    assert.deepEqual(hits, [])

    // 4 指 ⇒ 200ms 后触发
    fireTouch('touchstart', {
      touches: [touch(1, 1, 1), touch(2, 2, 2), touch(3, 3, 3), touch(4, 4, 4)],
      changed: [touch(4, 4, 4)],
    })
    await new Promise((r) => setTimeout(r, 260))
    assert.deepEqual(hits, ['touchShortcutsToggleTranslatePage'])
    for (const b of bindings) b.unbind()
  })

  it('slide：横向 > 50px 触发，纵向偏移 > 50px 不触发', async () => {
    const hits: string[] = []
    const bindings = bindTouchShortcuts({ touchShortcutsToggleTranslatePage: 'slide.left' }, (c) =>
      hits.push(c),
    )
    // 原版语义：slide.left 判的是 clientX **增大**（手指向右拖）
    fireTouch('touchstart', { changed: [touch(100, 300)] })
    fireTouch('touchend', { changed: [touch(200, 300)] })
    await new Promise((r) => setTimeout(r, 30))
    assert.deepEqual(hits, ['touchShortcutsToggleTranslatePage'])

    // 纵向偏移 60px ⇒ 不算滑动
    hits.length = 0
    await new Promise((r) => setTimeout(r, 220)) // 越过 200ms 节流
    fireTouch('touchstart', { changed: [touch(100, 300)] })
    fireTouch('touchend', { changed: [touch(200, 360)] })
    await new Promise((r) => setTimeout(r, 30))
    assert.deepEqual(hits, [])
    for (const b of bindings) b.unbind()
  })

  it('200ms 全局节流：连续两次触发只算一次（原版 _dt 的 Oxe）', async () => {
    const hits: string[] = []
    const bindings = bindTouchShortcuts({ touchShortcutsToggleTranslatePage: 'slide.left' }, (c) =>
      hits.push(c),
    )
    for (let i = 0; i < 2; i += 1) {
      fireTouch('touchstart', { changed: [touch(100, 300)] })
      fireTouch('touchend', { changed: [touch(200, 300)] })
    }
    await new Promise((r) => setTimeout(r, 30))
    assert.equal(hits.length, 1, '同一 200ms 窗口内只触发一次')
    for (const b of bindings) b.unbind()
  })
})
