/**
 * 「扫描时隐藏的元素 → 变可见后重新处理」（2026-11-21）。
 *
 * 用户主诉：「滚到新视口后，新版不翻译 / 无圈圈（等 20s 也没有）；原版正常。」
 *
 * 根因（按原版 v1.34.4 源码取证）：
 *   - 原版扫描时把隐藏元素登记进 `ignoredElements`（`onIgnoreElement`，
 *     content_main.js @2312480），并挂 `ResizeObserver`（`GQe` @2371281）
 *     与 `style`/`class` 属性观察器（`qQe` @2371425）；
 *   - 元素**变可见**后 `bge()`（@2372000）重新处理它（`jp()` @2313214）
 *     ⇒ 它的段落被翻译。
 *   - 本项目此前**永久跳过**隐藏元素 ⇒ 滚动渐显页面（`.reveal{opacity:0}`
 *     → 进视口加 `.in`）的区块**永远不会被翻译**。
 *
 * 证据指针见 `src/content/ignored-elements.ts` 的模块头注释。
 */

import assert from 'node:assert/strict'
import { before, describe, it } from 'node:test'
import { JSDOM } from 'jsdom'

import {
  createIgnoredElementWatcher,
  watchedAncestors,
  type IgnoredElementObserverLike,
  type IntersectionObserverLike,
  type MutationObserverLike,
} from '../../src/content/ignored-elements.ts'
import { scanParagraphs } from '../../src/content/scanner.ts'

/** 假的 MutationObserver：记录 observe 的目标与选项。 */
class FakeMutationObserver implements MutationObserverLike {
  readonly observed: { target: Node; options: unknown }[] = []
  disconnected = false
  private readonly callback: () => void
  constructor(callback: () => void) {
    this.callback = callback
  }
  observe(target: Node, options: unknown): void {
    this.observed.push({ target, options })
  }
  disconnect(): void {
    this.disconnected = true
  }
  /** 触发回调。 */
  trigger(): void {
    this.callback()
  }
}

/** 假的 IntersectionObserver。 */
class FakeIntersectionObserver implements IntersectionObserverLike {
  readonly observed: Element[] = []
  private readonly callback: (
    entries: readonly { target: Element; isIntersecting: boolean }[],
  ) => void
  constructor(
    callback: (entries: readonly { target: Element; isIntersecting: boolean }[]) => void,
  ) {
    this.callback = callback
  }
  observe(target: Element): void {
    this.observed.push(target)
  }
  unobserve(): void {}
  disconnect(): void {}
  trigger(target: Element): void {
    this.callback([{ target, isIntersecting: true }])
  }
}

/** 假的 ResizeObserver。 */
class FakeResizeObserver implements IgnoredElementObserverLike {
  readonly observed: Element[] = []
  private readonly callback: (entries: readonly { target: Element }[]) => void
  constructor(callback: (entries: readonly { target: Element }[]) => void) {
    this.callback = callback
  }
  observe(target: Element): void {
    this.observed.push(target)
  }
  unobserve(target: Element): void {
    const index = this.observed.indexOf(target)
    if (index >= 0) this.observed.splice(index, 1)
  }
  disconnect(): void {}
  trigger(target: Element): void {
    this.callback([{ target }])
  }
}

before(() => {
  const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true })
  globalThis.document = dom.window.document
  globalThis.Node = dom.window.Node
  globalThis.Element = dom.window.Element
  globalThis.HTMLElement = dom.window.HTMLElement
  globalThis.MutationObserver = dom.window.MutationObserver
})

function makeElement(tag = 'div'): HTMLElement {
  const element = document.createElement(tag)
  document.body.appendChild(element)
  return element
}

describe('watchedAncestors（原版 `WQe()` @2371966）', () => {
  it('元素 + 最多 2 层祖先', () => {
    const root = makeElement('section')
    const mid = document.createElement('div')
    const leaf = document.createElement('span')
    root.appendChild(mid)
    mid.appendChild(leaf)
    assert.deepEqual(watchedAncestors(leaf), [leaf, mid, root])
  })

  it('祖先不足时只返回实际存在的链', () => {
    const leaf = makeElement('span')
    assert.deepEqual(watchedAncestors(leaf), [leaf, document.body, document.documentElement])
  })
})

describe('createIgnoredElementWatcher（原版 GQe + qQe + bge）', () => {
  it('登记后挂了属性观察器（style/class）与 Resize / Intersection 观察器', () => {
    const element = makeElement('section')
    const mutations: FakeMutationObserver[] = []
    const resizes: FakeResizeObserver[] = []
    const intersections: FakeIntersectionObserver[] = []
    const watcher = createIgnoredElementWatcher({
      isStillHidden: () => true,
      isRevealedAfterChange: () => false,
      onRevealed: () => {},
      createMutationObserver: (callback) => {
        const observer = new FakeMutationObserver(callback as () => void)
        mutations.push(observer)
        return observer
      },
      createResizeObserver: (callback) => {
        const observer = new FakeResizeObserver(
          callback as (entries: readonly { target: Element }[]) => void,
        )
        resizes.push(observer)
        return observer
      },
      createIntersectionObserver: (callback) => {
        const observer = new FakeIntersectionObserver(
          callback as (entries: readonly { target: Element; isIntersecting: boolean }[]) => void,
        )
        intersections.push(observer)
        return observer
      },
    })
    watcher.observe(element)
    assert.equal(watcher.size, 1)
    // 属性观察器：元素 + 2 层祖先 = 3 个
    assert.equal(mutations.length, 3)
    for (const observer of mutations) {
      const options = observer.observed[0]?.options as { attributeFilter?: string[] }
      assert.deepEqual(options.attributeFilter, ['style', 'class'])
    }
    assert.equal(resizes[0]?.observed.length, 1)
    assert.equal(intersections[0]?.observed.length, 1)
    watcher.dispose()
    assert.equal(watcher.size, 0)
  })

  it('class 变化后按「宽松判据」判定为已显现 ⇒ 重新处理并注销观察', () => {
    const element = makeElement('section')
    const mutations: FakeMutationObserver[] = []
    const revealed: Element[] = []
    let hidden = true
    const watcher = createIgnoredElementWatcher({
      isStillHidden: () => hidden,
      // 页面改了 class ⇒ 视为已显现（不再看 opacity）
      isRevealedAfterChange: () => !hidden,
      onRevealed: (target) => revealed.push(target),
      createMutationObserver: (callback) => {
        const observer = new FakeMutationObserver(callback as () => void)
        mutations.push(observer)
        return observer
      },
    })
    watcher.observe(element)
    hidden = false
    mutations[0]?.trigger()
    assert.deepEqual(revealed, [element])
    assert.equal(watcher.size, 0, '重新处理后应注销观察')
  })

  it('class 变化但仍无布局 ⇒ 不重新处理（保持观察）', () => {
    const element = makeElement('section')
    const mutations: FakeMutationObserver[] = []
    const revealed: Element[] = []
    const watcher = createIgnoredElementWatcher({
      isStillHidden: () => true,
      isRevealedAfterChange: () => false,
      onRevealed: (target) => revealed.push(target),
      createMutationObserver: (callback) => {
        const observer = new FakeMutationObserver(callback as () => void)
        mutations.push(observer)
        return observer
      },
    })
    watcher.observe(element)
    mutations[0]?.trigger()
    assert.deepEqual(revealed, [])
    assert.equal(watcher.size, 1, '仍隐藏 ⇒ 继续观察')
  })

  it('IntersectionObserver 命中时按**严格**判据复查（opacity 仍为 0 ⇒ 不重新处理）', () => {
    const element = makeElement('section')
    const intersections: FakeIntersectionObserver[] = []
    const revealed: Element[] = []
    const watcher = createIgnoredElementWatcher({
      isStillHidden: () => true,
      isRevealedAfterChange: () => true,
      onRevealed: (target) => revealed.push(target),
      createIntersectionObserver: (callback) => {
        const observer = new FakeIntersectionObserver(
          callback as (entries: readonly { target: Element; isIntersecting: boolean }[]) => void,
        )
        intersections.push(observer)
        return observer
      },
    })
    watcher.observe(element)
    intersections[0]?.trigger(element)
    assert.deepEqual(revealed, [], '严格判据下仍隐藏 ⇒ 不处理')
    assert.equal(watcher.size, 1)
  })

  it('元素脱离文档 ⇒ 注销观察', () => {
    const element = makeElement('section')
    const mutations: FakeMutationObserver[] = []
    const watcher = createIgnoredElementWatcher({
      isStillHidden: () => true,
      onRevealed: () => {},
      isConnected: () => false,
      createMutationObserver: (callback) => {
        const observer = new FakeMutationObserver(callback as () => void)
        mutations.push(observer)
        return observer
      },
    })
    watcher.observe(element)
    mutations[0]?.trigger()
    assert.equal(watcher.size, 0)
  })

  it('仍隐藏时会排一次延后复查（CSS 过渡下一帧才开始）', async () => {
    const element = makeElement('section')
    const scheduled: (() => void)[] = []
    const created: FakeMutationObserver[] = []
    const hidden = true
    const watcher = createIgnoredElementWatcher({
      isStillHidden: () => hidden,
      onRevealed: () => {},
      scheduleRecheck: (callback) => scheduled.push(callback),
      createMutationObserver: (callback) => {
        const observer = new FakeMutationObserver(callback as () => void)
        created.push(observer)
        return observer
      },
    })
    watcher.observe(element)
    // 只触发「元素自身」那个属性观察器（祖先观察器不在本用例范围）
    created[0]?.trigger()
    await Promise.resolve()
    assert.equal(scheduled.length, 1, '仍隐藏 ⇒ 排一次复查')

    // 下一帧元素已可见 ⇒ 复查触发重新处理
    const revealed: Element[] = []
    const created2: FakeMutationObserver[] = []
    const watcher2 = createIgnoredElementWatcher({
      isStillHidden: () => false,
      onRevealed: (target) => revealed.push(target),
      scheduleRecheck: (callback) => callback(),
      createMutationObserver: (callback) => {
        const observer = new FakeMutationObserver(callback as () => void)
        created2.push(observer)
        return observer
      },
    })
    watcher2.observe(element)
    created2[0]?.trigger()
    assert.deepEqual(revealed, [element])
  })
})

describe('scanParagraphs 的 onIgnoreElement 回调（原版 onIgnoreElement）', () => {
  it('命中隐藏元素时回调（登记，等它变可见后重新处理）', () => {
    const hidden = document.createElement('div')
    hidden.style.display = 'none'
    const text = document.createElement('span')
    text.textContent = '隐藏段落'
    hidden.appendChild(text)
    document.body.appendChild(hidden)

    const ignored: Element[] = []
    scanParagraphs({
      root: document.body,
      paragraphMinTextCount: 2,
      paragraphMinWordCount: 1,
      blockMinTextCount: 24,
      blockMinWordCount: 4,
      onIgnoreElement: (element) => ignored.push(element),
    })
    assert.ok(ignored.includes(hidden), '隐藏元素应被登记')
  })

  it('正常元素不回调', () => {
    document.body.innerHTML = ''
    const visible = document.createElement('p')
    visible.textContent = '可见段落'
    document.body.appendChild(visible)
    const ignored: Element[] = []
    scanParagraphs({
      root: document.body,
      paragraphMinTextCount: 2,
      paragraphMinWordCount: 1,
      blockMinTextCount: 24,
      blockMinWordCount: 4,
      onIgnoreElement: (element) => ignored.push(element),
    })
    assert.equal(ignored.length, 0)
  })
})

describe('不注入 observer 时走全局构造器分支', () => {
  it('全局有 ResizeObserver / IntersectionObserver ⇒ 用它们（不注入也能工作）', () => {
    const originalResize = (globalThis as Record<string, unknown>).ResizeObserver
    const originalIntersection = (globalThis as Record<string, unknown>).IntersectionObserver
    let resizeCalls = 0
    let intersectionCalls = 0
    ;(globalThis as Record<string, unknown>).ResizeObserver = class {
      constructor(cb: (entries: { target: Element }[]) => void) {
        resizeCalls += 1
        ;(this as { cb?: unknown }).cb = cb
      }
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    }
    ;(globalThis as Record<string, unknown>).IntersectionObserver = class {
      constructor(cb: (entries: { target: Element; isIntersecting: boolean }[]) => void) {
        intersectionCalls += 1
        ;(this as { cb?: unknown }).cb = cb
      }
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    }
    try {
      const element = makeElement()
      let revealed = 0
      const watcher = createIgnoredElementWatcher({
        isStillHidden: () => false,
        onRevealed: () => {
          revealed += 1
        },
        maxRechecks: 1,
      })
      watcher.observe(element)
      assert.ok(resizeCalls > 0, '应实例化全局 ResizeObserver')
      assert.ok(intersectionCalls > 0, '应实例化全局 IntersectionObserver')
      watcher.dispose()
      assert.equal(revealed, 0)
    } finally {
      ;(globalThis as Record<string, unknown>).ResizeObserver = originalResize
      ;(globalThis as Record<string, unknown>).IntersectionObserver = originalIntersection
    }
  })

  it('全局没有这两个构造器 ⇒ 降级为 null，仍能 observe / dispose', () => {
    const originalResize = (globalThis as Record<string, unknown>).ResizeObserver
    const originalIntersection = (globalThis as Record<string, unknown>).IntersectionObserver
    delete (globalThis as Record<string, unknown>).ResizeObserver
    delete (globalThis as Record<string, unknown>).IntersectionObserver
    try {
      const element = makeElement()
      const watcher = createIgnoredElementWatcher({
        isStillHidden: () => true,
        onRevealed: () => {},
      })
      assert.doesNotThrow(() => watcher.observe(element))
      assert.doesNotThrow(() => watcher.dispose())
    } finally {
      ;(globalThis as Record<string, unknown>).ResizeObserver = originalResize
      ;(globalThis as Record<string, unknown>).IntersectionObserver = originalIntersection
    }
  })
})
