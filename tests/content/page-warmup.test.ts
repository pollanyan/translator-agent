import test from 'node:test'
import assert from 'node:assert/strict'
import {
  BLOCK_DESCENDANT_SELECTOR,
  collectViewportRoots,
  createPageTranslationWarmup,
  getWindowPosition,
  isVisibleInViewport,
  PARAGRAPH_ROOT_SELECTOR,
  WARMUP_DELAY_MS,
} from '../../src/content/page-warmup.ts'

interface TestNode {
  tagName: string
  rect: { top: number; bottom: number; left: number; right: number; width: number; height: number }
  children: TestNode[]
  parent: TestNode | null
  matches(selector: string): boolean
  getBoundingClientRect(): DOMRect
  get firstElementChild(): TestNode | null
}

function node(
  tagName: string,
  top = 0,
  bottom = 20,
  left = 0,
  right = 200,
  children: TestNode[] = [],
): TestNode {
  const rect = {
    top,
    bottom,
    left,
    right,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top),
  }
  const selectors = new Set([tagName.toLowerCase()])
  const self: TestNode = {
    tagName: tagName.toUpperCase(),
    rect,
    children,
    parent: null,
    matches(selector: string) {
      const list = selector.split(',').map((part) => part.trim().toLowerCase())
      return list.some((part) => selectors.has(part))
    },
    getBoundingClientRect() {
      return rect as unknown as DOMRect
    },
    get firstElementChild() {
      return children[0] ?? null
    },
  }
  for (const child of children) child.parent = self
  return self
}

function fakeWindow(width = 1000, height = 800) {
  const listeners = new Map<string, Set<(...args: unknown[]) => void>>()
  const location = { href: 'https://example.com/article' }
  const docListeners = new Map<string, Set<(...args: unknown[]) => void>>()
  const body = { tagName: 'BODY', children: [] as unknown[], nodeType: 1 }
  return {
    win: {
      scrollX: 0,
      scrollY: 0,
      innerWidth: width,
      innerHeight: height,
      location,
      addEventListener(type: string, listener: (...args: unknown[]) => void) {
        if (!listeners.has(type)) listeners.set(type, new Set())
        listeners.get(type)?.add(listener)
      },
      removeEventListener(type: string, listener: (...args: unknown[]) => void) {
        listeners.get(type)?.delete(listener)
      },
    },
    doc: {
      visibilityState: 'visible' as DocumentVisibilityState,
      readyState: 'complete' as DocumentReadyState,
      body,
      addEventListener(type: string, listener: (...args: unknown[]) => void) {
        if (!docListeners.has(type)) docListeners.set(type, new Set())
        docListeners.get(type)?.add(listener)
      },
      removeEventListener(type: string, listener: (...args: unknown[]) => void) {
        docListeners.get(type)?.delete(listener)
      },
    },
    emitWin(type: string) {
      for (const listener of listeners.get(type) ?? []) listener()
    },
    emitDoc(type: string) {
      for (const listener of docListeners.get(type) ?? []) listener()
    },
  }
}

test('getWindowPosition / isVisibleInViewport（原版 U9e / PA）', () => {
  assert.deepEqual(
    getWindowPosition({ scrollX: 10, scrollY: 20, innerWidth: 300, innerHeight: 400 }),
    [10, 20, 300, 400],
  )
  const viewport = { innerWidth: 500, innerHeight: 400 }
  const visible = node('P', 10, 40, 0, 100)
  const zeroHeight = node('P', 10, 10, 0, 100)
  const below = node('P', 500, 540, 0, 100)
  assert.equal(isVisibleInViewport(visible as unknown as Element, viewport), true)
  assert.equal(isVisibleInViewport(zeroHeight as unknown as Element, viewport), false)
  assert.equal(isVisibleInViewport(below as unknown as Element, viewport), false)
})

test('collectViewportRoots：只收视口内的叶段落元素（无块级子元素的 p/li/h*），跳过带 div 子元素的容器', () => {
  const win = {
    scrollX: 0,
    scrollY: 0,
    innerWidth: 1000,
    innerHeight: 800,
    location: { href: 'https://example.com/' },
  }
  const leafP = node('P', 10, 40)
  const leafH2 = node('H2', 50, 80)
  const containerWithBlockChild = node('DIV', 90, 200, 0, 500, [leafP])
  // 容器 div 内有 p（块级子元素）⇒ div 不当作叶段落，递归遍历内部
  const wrapper = node('DIV', 0, 300, 0, 500, [containerWithBlockChild])
  const containerLeaf = node('DIV', 310, 330, 0, 500)
  const liWithP = node('LI', 340, 420, 0, 500, [leafH2])
  const belowViewport = node('P', 900, 940, 0, 500)
  const root = node('BODY', 0, 2000, 0, 1000, [wrapper, containerLeaf, liWithP, belowViewport])
  // DIV 不在 PARAGRAPH_ROOT_SELECTOR，含 p 子元素 ⇒ 递归；p 命中且无块级子元素 ⇒ 收
  const roots = collectViewportRoots(root as unknown as Element, {
    win,
    isElement: (value): value is HTMLElement =>
      Boolean(value && typeof value === 'object' && 'tagName' in value),
  })
  // LI 的子元素 H2 不在块级选择器里 ⇒ LI 本身算叶段落（原版判定）
  assert.deepEqual(
    roots.map((el) => (el as unknown as TestNode).tagName),
    ['P', 'LI'],
  )
  // 确认选择器常量与实现一致
  assert.match(PARAGRAPH_ROOT_SELECTOR, /p, li/)
  assert.match(BLOCK_DESCENDANT_SELECTOR, /div/)
})

test('collectViewportRoots：过滤回调与最多 32 个根', () => {
  const win = {
    scrollX: 0,
    scrollY: 0,
    innerWidth: 1000,
    innerHeight: 2000,
    location: { href: 'https://example.com/' },
  }
  const children = Array.from({ length: 40 }, (_, index) => node('P', index * 10, index * 10 + 8))
  const root = node('BODY', 0, 2000, 0, 1000, children)
  const isElement = (value: unknown): value is HTMLElement =>
    Boolean(value && typeof value === 'object' && 'tagName' in value)
  const all = collectViewportRoots(root as unknown as Element, { win, isElement })
  assert.equal(all.length, 32)
  const filtered = collectViewportRoots(root as unknown as Element, {
    win,
    isElement,
    filter: (el) => (el as unknown as TestNode).rect.top >= 100,
  })
  assert.equal(filtered.length, 30)
  assert.equal((filtered[0] as unknown as TestNode).rect.top, 100)
})

test('createPageTranslationWarmup：75ms 后 idle 生成快照；位置/URL/root 变更后失效；滚动重置', () => {
  const { win, doc, emitWin, emitDoc } = fakeWindow(1000, 800)
  let enabled = true
  let canSnapshot = true
  const idleQueue: (() => void)[] = []
  let pending: (() => void) | null = null
  let lastDelay = 0
  let timerId = 0
  const runTimer = (): void => {
    const callback = pending
    pending = null
    callback?.()
  }
  const handle = createPageTranslationWarmup({
    win: win as never,
    doc: doc as never,
    isEnabled: () => enabled,
    canSnapshot: () => canSnapshot,
    requestIdle: (callback) => {
      idleQueue.push(callback)
      return idleQueue.length
    },
    cancelIdle: () => {},
    setTimer: (callback, ms) => {
      pending = callback
      lastDelay = ms
      timerId += 1
      return timerId
    },
    clearTimer: () => {
      pending = null
    },
  })
  // 注入 collectViewportRoots 走真实 DOM 分支需要 HTMLElement：这里 body 为空 ⇒ 仍生成快照
  handle.start()
  assert.ok(pending)
  assert.equal(lastDelay, WARMUP_DELAY_MS)
  runTimer()
  assert.equal(idleQueue.length, 1)
  // idle 回调前 disable ⇒ 不生成快照
  enabled = false
  idleQueue.shift()?.()
  assert.equal(handle.peek(), null)
  enabled = true
  // 重新排期（滚动触发）
  emitWin('scroll')
  assert.ok(pending)
  runTimer()
  idleQueue.shift()?.()
  assert.ok(handle.peek())
  assert.equal(handle.peek()?.url, 'https://example.com/article')
  assert.deepEqual(handle.peek()?.position, [0, 0, 1000, 800])
  // consume：root 不一致 / URL 不一致 / 位置变化 都返回 null
  const otherRoot = { tagName: 'MAIN' } as unknown as Element
  assert.equal(handle.consume(otherRoot), null)
  // 取快照前追加新快照再消费
  emitWin('resize')
  runTimer()
  idleQueue.shift()?.()
  assert.ok(handle.peek())
  const body = doc.body as unknown as Element
  const roots = handle.consume(body)
  assert.deepEqual(roots, [])
  // 消费后清空
  assert.equal(handle.peek(), null)

  // 位置变化 ⇒ 失效
  emitWin('scroll')
  runTimer()
  idleQueue.shift()?.()
  win.scrollY = 100
  assert.equal(handle.consume(body), null)

  // canSnapshot=false ⇒ 不生成
  emitWin('scroll')
  runTimer()
  idleQueue.shift()?.()
  canSnapshot = false
  emitWin('scroll')
  runTimer()
  idleQueue.shift()?.()
  assert.equal(handle.peek(), null)

  // visibilitychange 隐藏时不清空快照但阻止新排期；DOM 就绪监听在 loading 时挂载
  doc.visibilityState = 'hidden'
  emitWin('scroll')
  assert.equal(pending, null)
  doc.visibilityState = 'visible'
  emitDoc('visibilitychange')
  assert.ok(pending)
  handle.stop()
})
