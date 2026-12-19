/**
 * 抽屉可拖拽调宽（2026-12-12 · F-363 续）。
 *
 * 原版证据（`recovery-v1.36.5-unpack/original-1365/options_v2.js`）：
 * - `hk(e)`（@2377849）：`max(480, e - 48)` ⇒ 最大宽度 = 视口宽 - 48。
 * - `yk(e,t)`（@2377890）：`min(hk(t), max(480, e))` ⇒ 钳制到 [480, 视口宽-48]。
 * - `N4e()`（@2377946）：从 `localStorage` 读；非有限数或 ≤0 ⇒ null。
 * - `gV()`（@2378083）：写 `String(Math.round(n))`。
 * - `Kn()`（@2379374）：宽度写在行内 style 的 CSS 变量
 *   `--settings-v2-drawer-width`；把手 `role="separator"`、
 *   `aria-valuemin=480` / `aria-valuemax=hk(innerWidth)`。
 * - 键盘 `G`：ArrowLeft/Right ±24（RTL 反向）、Home ⇒ 480、End ⇒ hk(innerWidth)；
 *   带 alt/ctrl/meta 时忽略。
 *
 * 本文件锁定：钳制边界、localStorage 读写、键盘步进、修饰键忽略。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { JSDOM } from 'jsdom'

import {
  DRAWER_MIN_WIDTH,
  clampDrawerWidth,
  drawerMaxWidth,
  readStoredDrawerWidth,
  setupDrawerResize,
  writeStoredDrawerWidth,
} from '../../src/ui/options/drawer-resize.ts'

/** 内存版 localStorage 桩。 */
function memoryStorage(
  initial: Record<string, string> = {},
): Storage & { map: Map<string, string> } {
  const map = new Map(Object.entries(initial))
  return {
    map,
    get length() {
      return map.size
    },
    clear() {
      map.clear()
    },
    getItem(key: string) {
      return map.has(key) ? (map.get(key) as string) : null
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null
    },
    removeItem(key: string) {
      map.delete(key)
    },
    setItem(key: string, value: string) {
      map.set(key, value)
    },
  } as Storage & { map: Map<string, string> }
}

describe('抽屉宽度钳制（原版 hk() / yk()）', () => {
  it('最小宽度 = 480', () => {
    assert.equal(DRAWER_MIN_WIDTH, 480)
    assert.equal(clampDrawerWidth(100, 1440), 480)
    assert.equal(clampDrawerWidth(0, 1440), 480)
    assert.equal(clampDrawerWidth(-999, 1440), 480)
  })

  it('最大宽度 = 视口宽 - 48', () => {
    assert.equal(drawerMaxWidth(1440), 1392)
    assert.equal(clampDrawerWidth(5000, 1440), 1392)
  })

  it('视口很窄 ⇒ 最大宽度也不低于 480', () => {
    assert.equal(drawerMaxWidth(400), 480)
    assert.equal(clampDrawerWidth(900, 400), 480)
  })

  it('区间内的值原样通过', () => {
    assert.equal(clampDrawerWidth(800, 1440), 800)
    assert.equal(clampDrawerWidth(480, 1440), 480)
    assert.equal(clampDrawerWidth(1392, 1440), 1392)
  })
})

describe('抽屉宽度持久化（原版 N4e() / gV()）', () => {
  it('读不到 ⇒ null', () => {
    assert.equal(readStoredDrawerWidth(memoryStorage(), 'k', 1440), null)
  })

  it('非有限数 ⇒ null（原版 `!Number.isFinite(r)`）', () => {
    assert.equal(readStoredDrawerWidth(memoryStorage({ k: 'abc' }), 'k', 1440), null)
    assert.equal(readStoredDrawerWidth(memoryStorage({ k: 'Infinity' }), 'k', 1440), null)
  })

  it('≤0 ⇒ null（原版 `r<=0`）', () => {
    assert.equal(readStoredDrawerWidth(memoryStorage({ k: '0' }), 'k', 1440), null)
    assert.equal(readStoredDrawerWidth(memoryStorage({ k: '-5' }), 'k', 1440), null)
  })

  it('正常值 ⇒ 读回（并过一遍钳制）', () => {
    assert.equal(readStoredDrawerWidth(memoryStorage({ k: '900' }), 'k', 1440), 900)
    assert.equal(
      readStoredDrawerWidth(memoryStorage({ k: '5000' }), 'k', 1440),
      1392,
      '存的值超出区间 ⇒ 钳制后读回',
    )
  })

  it('写入 ⇒ 四舍五入成整数字符串（原版 String(Math.round(n))）', () => {
    const storage = memoryStorage()
    writeStoredDrawerWidth(storage, 'k', 900.4)
    assert.equal(storage.getItem('k'), '900')
    writeStoredDrawerWidth(storage, 'k', 900.6)
    assert.equal(storage.getItem('k'), '901')
  })

  it('storage 为 null ⇒ 不抛错', () => {
    assert.doesNotThrow(() => writeStoredDrawerWidth(null, 'k', 900))
    assert.equal(readStoredDrawerWidth(null, 'k', 1440), null)
  })

  it('写失败（抛异常）⇒ 被吞掉（原版同样 catch）', () => {
    const broken = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota')
      },
    }
    assert.doesNotThrow(() => writeStoredDrawerWidth(broken, 'k', 900))
  })
})

// ————————————————————————————————————————————————————————————————
// DOM 层：拖拽 / 键盘
// ————————————————————————————————————————————————————————————————

describe('抽屉拖拽调宽（DOM 层）', () => {
  let dom: JSDOM
  let document: Document
  let localStorage: Storage

  before(() => {
    dom = new JSDOM(
      '<!doctype html><html><body>' +
        '<dialog class="settings-v2-drawer">' +
        '<div class="settings-v2-drawer-panel" id="panel"></div>' +
        '<div class="settings-v2-drawer-resize-handle" id="handle" role="separator"></div>' +
        '</dialog></body></html>',
      // ⚠️ 必须给 `url` ⇒ 否则 origin 是 opaque ⇒ `window.localStorage` 抛错。
      { url: 'https://example.com/' },
    )
    document = dom.window.document
    localStorage = dom.window.localStorage
    ;(globalThis as { document?: Document }).document = document
    ;(globalThis as { localStorage?: Storage }).localStorage = localStorage
  })

  after(() => {
    ;(globalThis as { document?: Document }).document = undefined
    ;(globalThis as { localStorage?: Storage }).localStorage = undefined
    dom.window.close()
  })

  /**
   * 挂一个抽屉，并**伪造**面板宽度（jsdom 无布局引擎）。
   *
   * ⚠️ 这里故意让 **panel 宽度 = 800**、**dialog 宽度 = 1000**：
   *   量错对象（量 dialog 而不是 panel）⇒ 起点就偏 200px。
   */
  function mount(
    panelWidth = 800,
    dialogWidth = 1000,
  ): {
    drawer: HTMLElement
    panel: HTMLElement
    handle: HTMLElement
    dispose: () => void
  } {
    const drawer = document.querySelector('.settings-v2-drawer') as HTMLElement
    const panel = document.getElementById('panel') as HTMLElement
    const handle = document.getElementById('handle') as HTMLElement
    // ⚠️ 每个用例都要**干净起点**：DOM 元素是共享的 ⇒ 上一个用例留下的
    //   CSS 变量 / localStorage 值会串进来。
    drawer.style.removeProperty('--settings-v2-drawer-width')
    drawer.classList.remove('is-resizing')
    localStorage.removeItem('test-width')
    handle.removeAttribute('aria-valuenow')
    // ⚠️ 面板宽度要**跟着 CSS 变量变**（真实浏览器就是这样：改了宽度 ⇒
    //   `getBoundingClientRect()` 跟着变）⇒ 桩里读当前变量。
    panel.getBoundingClientRect = () => {
      const w = Number(
        drawer.style.getPropertyValue('--settings-v2-drawer-width').replace('px', ''),
      )
      const width = Number.isFinite(w) && w > 0 ? w : panelWidth
      return {
        width,
        height: 1000,
        top: 0,
        left: 0,
        right: width,
        bottom: 1000,
      } as DOMRect
    }
    drawer.getBoundingClientRect = () =>
      ({
        width: dialogWidth,
        height: 1000,
        top: 0,
        left: 0,
        right: dialogWidth,
        bottom: 1000,
      }) as DOMRect
    const dispose = setupDrawerResize(drawer, panel, handle, 'test-width', () => 1400)
    return { drawer, panel, handle, dispose }
  }

  it('宽度基准是**面板**，不是 dialog（原版 F() 量 panel ref）', () => {
    const { dispose } = mount(800, 1000)
    try {
      const handle = document.getElementById('handle') as HTMLElement
      handle.dispatchEvent(
        new dom.window.PointerEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          pointerId: 1,
          clientX: 500,
          clientY: 300,
        }),
      )
      document.dispatchEvent(
        new dom.window.PointerEvent('pointermove', {
          bubbles: true,
          cancelable: true,
          pointerId: 1,
          clientX: 440,
          clientY: 300,
        }),
      )
      // 面板 800 ⇒ 拖左 60px ⇒ 860（若误量 dialog 1000 ⇒ 1060）。
      const cssVar = (
        document.querySelector('.settings-v2-drawer') as HTMLElement
      ).style.getPropertyValue('--settings-v2-drawer-width')
      assert.equal(cssVar, '860px', '必须以面板宽度为基准')
    } finally {
      dispose()
    }
  })

  it('向左拖 ⇒ 变宽；向右拖 ⇒ 变窄（面板在右侧）', () => {
    const { dispose } = mount(800, 1000)
    try {
      const handle = document.getElementById('handle') as HTMLElement
      const drawer = document.querySelector('.settings-v2-drawer') as HTMLElement
      const drag = (from: number, to: number) => {
        handle.dispatchEvent(
          new dom.window.PointerEvent('pointerdown', {
            bubbles: true,
            cancelable: true,
            pointerId: 1,
            clientX: from,
            clientY: 300,
          }),
        )
        document.dispatchEvent(
          new dom.window.PointerEvent('pointermove', {
            bubbles: true,
            cancelable: true,
            pointerId: 1,
            clientX: to,
            clientY: 300,
          }),
        )
        document.dispatchEvent(
          new dom.window.PointerEvent('pointerup', {
            bubbles: true,
            cancelable: true,
            pointerId: 1,
            clientX: to,
            clientY: 300,
          }),
        )
      }
      drag(500, 440)
      assert.equal(
        drawer.style.getPropertyValue('--settings-v2-drawer-width'),
        '860px',
        '向左拖 60px ⇒ 变宽 60px',
      )
      drag(440, 500)
      assert.equal(
        drawer.style.getPropertyValue('--settings-v2-drawer-width'),
        '800px',
        '向右拖 60px ⇒ 变窄 60px',
      )
    } finally {
      dispose()
    }
  })

  it('拖拽结束 ⇒ 宽度落盘（localStorage）', () => {
    localStorage.removeItem('test-width')
    const { dispose } = mount(800, 1000)
    try {
      const handle = document.getElementById('handle') as HTMLElement
      handle.dispatchEvent(
        new dom.window.PointerEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          pointerId: 1,
          clientX: 500,
          clientY: 300,
        }),
      )
      document.dispatchEvent(
        new dom.window.PointerEvent('pointermove', {
          bubbles: true,
          cancelable: true,
          pointerId: 1,
          clientX: 440,
          clientY: 300,
        }),
      )
      document.dispatchEvent(
        new dom.window.PointerEvent('pointerup', {
          bubbles: true,
          cancelable: true,
          pointerId: 1,
          clientX: 440,
          clientY: 300,
        }),
      )
      assert.equal(localStorage.getItem('test-width'), '860')
    } finally {
      dispose()
    }
  })

  it('键盘 ArrowLeft ⇒ +24px；ArrowRight ⇒ -24px', () => {
    const { dispose } = mount(800, 1000)
    try {
      const handle = document.getElementById('handle') as HTMLElement
      const drawer = document.querySelector('.settings-v2-drawer') as HTMLElement
      handle.dispatchEvent(
        new dom.window.KeyboardEvent('keydown', {
          bubbles: true,
          cancelable: true,
          key: 'ArrowLeft',
        }),
      )
      assert.equal(drawer.style.getPropertyValue('--settings-v2-drawer-width'), '824px')
      handle.dispatchEvent(
        new dom.window.KeyboardEvent('keydown', {
          bubbles: true,
          cancelable: true,
          key: 'ArrowRight',
        }),
      )
      assert.equal(drawer.style.getPropertyValue('--settings-v2-drawer-width'), '800px')
    } finally {
      dispose()
    }
  })

  it('键盘 Home ⇒ 480；End ⇒ 视口宽-48', () => {
    const { dispose } = mount(800, 1000)
    try {
      const handle = document.getElementById('handle') as HTMLElement
      const drawer = document.querySelector('.settings-v2-drawer') as HTMLElement
      handle.dispatchEvent(
        new dom.window.KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Home' }),
      )
      assert.equal(drawer.style.getPropertyValue('--settings-v2-drawer-width'), '480px')
      handle.dispatchEvent(
        new dom.window.KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'End' }),
      )
      assert.equal(drawer.style.getPropertyValue('--settings-v2-drawer-width'), '1352px')
    } finally {
      dispose()
    }
  })

  it('带修饰键的按键被忽略（原版 G 的首行判断）', () => {
    const { dispose } = mount(800, 1000)
    try {
      const handle = document.getElementById('handle') as HTMLElement
      const drawer = document.querySelector('.settings-v2-drawer') as HTMLElement
      handle.dispatchEvent(
        new dom.window.KeyboardEvent('keydown', {
          bubbles: true,
          cancelable: true,
          key: 'Home',
          ctrlKey: true,
        }),
      )
      assert.equal(
        drawer.style.getPropertyValue('--settings-v2-drawer-width'),
        '',
        '带 ctrl 的 Home 不该生效',
      )
    } finally {
      dispose()
    }
  })

  it('拖拽中加 .is-resizing，结束后移除（原版 is-resizing 类）', () => {
    const { drawer, dispose } = mount(800, 1000)
    try {
      const handle = document.getElementById('handle') as HTMLElement
      handle.dispatchEvent(
        new dom.window.PointerEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          pointerId: 1,
          clientX: 500,
          clientY: 300,
        }),
      )
      assert.ok(drawer.classList.contains('is-resizing'), '拖拽中应有 is-resizing')
      document.dispatchEvent(
        new dom.window.PointerEvent('pointerup', {
          bubbles: true,
          cancelable: true,
          pointerId: 1,
          clientX: 500,
          clientY: 300,
        }),
      )
      assert.ok(!drawer.classList.contains('is-resizing'), '结束后应移除 is-resizing')
    } finally {
      dispose()
    }
  })

  it('无存过宽度时 aria-valuenow 不存在（原版 `aria-valuenow: N ?? void 0`）', () => {
    localStorage.removeItem('test-width')
    const { handle, dispose } = mount(800, 1000)
    try {
      assert.equal(handle.getAttribute('aria-valuenow'), null)
      assert.equal(handle.getAttribute('aria-valuemin'), '480')
      assert.equal(handle.getAttribute('aria-valuemax'), '1352')
    } finally {
      dispose()
    }
  })

  it('已存过宽度 ⇒ 打开即应用（原版 Kn() 的初始 N）', () => {
    const { drawer, dispose } = mount(800, 1000)
    try {
      // ⚠️ `mount()` 会清掉 localStorage ⇒ 先挂再写，再重新挂一次读回。
      localStorage.setItem('test-width', '1000')
      const dispose2 = setupDrawerResize(
        drawer,
        document.getElementById('panel') as HTMLElement,
        document.getElementById('handle') as HTMLElement,
        'test-width',
        () => 1400,
      )
      assert.equal(
        drawer.style.getPropertyValue('--settings-v2-drawer-width'),
        '1000px',
        'localStorage 里的宽度应直接生效',
      )
      dispose2()
    } finally {
      dispose()
      localStorage.removeItem('test-width')
    }
  })
})
