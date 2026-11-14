/**
 * 延迟显示（原版 `W9/IWe/DWe/x9/gO/LWe/qde/Fc/Wde`）的行为测试。
 *
 * 用假的 IntersectionObserver 精确控制「进视口」时刻，锁定：
 * 渲染后立刻隐藏 → 进视口恢复 → 注销/还原/取消时全恢复。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { JSDOM } from 'jsdom'
import {
  DEFERRED_DISPLAY_ATTR,
  createDeferredRender,
  findDeferredObservationRoot,
  paragraphForDeferredRender,
  resolveObservationRoot,
  restoreDeferredDisplay,
  type DeferredParagraph,
} from '../../src/content/deferred-render.ts'

type Callback = (entries: { isIntersecting: boolean; target: Element }[]) => void

class FakeObserver {
  observed: Element[] = []
  unobserved: Element[] = []
  disconnects = 0
  callback: Callback
  options: { rootMargin: string }
  constructor(callback: Callback, options: { rootMargin: string }) {
    this.callback = callback
    this.options = options
  }
  observe(target: Element): void {
    this.observed.push(target)
  }
  unobserve(target: Element): void {
    this.unobserved.push(target)
  }
  disconnect(): void {
    this.disconnects += 1
  }
  intersect(target: Element): void {
    this.callback([{ isIntersecting: true, target }])
  }
}

function fixture(
  options: {
    displayOf?: (element: Element) => string
    hasClientRects?: (element: Element) => boolean
  } = {},
) {
  const dom = new JSDOM('<!doctype html><body><div id="root"><p id="p">Hello</p></div></body>')
  const document = dom.window.document
  const root = document.getElementById('root')!
  const paragraphNode = document.getElementById('p')!
  const observers: FakeObserver[] = []
  const controller = createDeferredRender({
    supportsObserver: true,
    observerFactory: (callback, opts) => {
      const observer = new FakeObserver(callback, opts)
      observers.push(observer)
      return observer
    },
    displayOf: options.displayOf ?? (() => 'block'),
    hasClientRects: options.hasClientRects ?? (() => true),
  })
  const paragraph: DeferredParagraph = {
    commonAncestorContainer: root,
    rootNodes: [paragraphNode],
    id: 7,
  }
  const wrapper = (): HTMLElement => {
    const element = document.createElement('font') as unknown as HTMLElement
    element.setAttribute('class', 'immersive-translate-target-wrapper')
    root.appendChild(element)
    return element
  }
  return { dom, document, root, paragraphNode, observers, controller, paragraph, wrapper }
}

const DEFAULT_MARGIN = '0% 0px 35% 0px'
const config = { deferredRenderRootMargin: DEFAULT_MARGIN, enableDeferredRender: true }

describe('deferred-render：W9 隐藏与进视口恢复', () => {
  it('注册后立刻 display:none，并把原值备份到 data-imt-deferred-display', () => {
    const { controller, paragraph, wrapper, observers, root } = fixture()
    const node = wrapper()
    node.style.display = 'inline-block'
    controller.register(paragraph, node, config)

    assert.equal(node.style.display, 'none')
    assert.equal(node.getAttribute(DEFERRED_DISPLAY_ATTR), 'inline-block')
    assert.equal(controller.hiddenCount(), 1)
    assert.equal(observers.length, 1)
    assert.equal(observers[0].options.rootMargin, DEFAULT_MARGIN)
    assert.deepEqual(observers[0].observed, [root])
  })

  it('进视口后恢复原 display、删属性、unobserve，hiddenCount 归零', () => {
    const { controller, paragraph, wrapper, observers, root } = fixture()
    const node = wrapper()
    node.style.display = 'inline'
    controller.register(paragraph, node, config)
    observers[0].intersect(root)

    assert.equal(node.style.display, 'inline')
    assert.equal(node.hasAttribute(DEFERRED_DISPLAY_ATTR), false)
    assert.equal(controller.hiddenCount(), 0)
    assert.deepEqual(observers[0].unobserved, [root])
  })

  it('原 display 为空串时恢复用 removeProperty，不写入 "none"', () => {
    const { controller, paragraph, wrapper, observers, root } = fixture()
    const node = wrapper()
    controller.register(paragraph, node, config)
    assert.equal(node.getAttribute(DEFERRED_DISPLAY_ATTR), '')
    observers[0].intersect(root)
    assert.equal(node.style.display, '')
    assert.equal(node.style.getPropertyValue('display'), '')
  })

  it('enableDeferredRender=false（r5）时完全不隐藏', () => {
    const { controller, paragraph, wrapper, observers } = fixture()
    const node = wrapper()
    controller.register(paragraph, node, { ...config, enableDeferredRender: false })
    assert.equal(node.style.display, '')
    assert.equal(node.hasAttribute(DEFERRED_DISPLAY_ATTR), false)
    assert.equal(controller.hiddenCount(), 0)
    assert.equal(observers.length, 0)
  })

  it('未连接的节点不注册（W9 第一道门禁）', () => {
    const { document, controller, paragraph } = fixture()
    const detached = document.createElement('font') as unknown as HTMLElement
    controller.register(paragraph, detached, config)
    assert.equal(detached.style.display, '')
    assert.equal(controller.hiddenCount(), 0)
  })

  it('同一 root 下多个节点只 observe 一次，进视口时一起恢复', () => {
    const { controller, paragraph, wrapper, observers, root } = fixture()
    const first = wrapper()
    const second = wrapper()
    controller.register(paragraph, first, config)
    controller.register(paragraph, second, config)
    assert.equal(observers[0].observed.length, 1)
    assert.equal(controller.hiddenCount(), 2)
    observers[0].intersect(root)
    assert.equal(first.style.display, '')
    assert.equal(second.style.display, '')
    assert.equal(controller.hiddenCount(), 0)
  })

  it('unregister（Fc）只摘掉对应节点，不影响同 root 的其它节点', () => {
    const { controller, paragraph, wrapper, observers, root } = fixture()
    const first = wrapper()
    const second = wrapper()
    controller.register(paragraph, first, config)
    controller.register(paragraph, second, config)
    controller.unregister(first)
    assert.equal(first.style.display, '')
    assert.equal(second.style.display, 'none')
    assert.equal(controller.hiddenCount(), 1)
    assert.equal(observers[0].unobserved.length, 0)
    observers[0].intersect(root)
    assert.equal(second.style.display, '')
  })

  it('revealAll（qde）恢复全部；dispose（Wde）额外 disconnect 并清空', () => {
    const { controller, paragraph, wrapper, observers } = fixture()
    const first = wrapper()
    const second = wrapper()
    controller.register(paragraph, first, config)
    controller.register(paragraph, second, config)
    controller.revealAll()
    assert.equal(first.style.display, '')
    assert.equal(second.style.display, '')

    const third = wrapper()
    controller.register(paragraph, third, config)
    controller.dispose()
    assert.equal(third.style.display, '')
    assert.equal(controller.hiddenCount(), 0)
    assert.equal(observers[0].disconnects, 1)
  })

  it('rootMargin 改变时按 IWe 断开旧观察器、恢复全部并重建', () => {
    const { controller, paragraph, wrapper, observers } = fixture()
    const first = wrapper()
    controller.register(paragraph, first, config)
    const second = wrapper()
    controller.register(paragraph, second, {
      ...config,
      deferredRenderRootMargin: '50% 0px 0px 0px',
    })

    assert.equal(observers.length, 2)
    assert.equal(observers[0].disconnects, 1)
    assert.equal(first.style.display, '')
    assert.equal(second.style.display, 'none')
    assert.equal(observers[1].options.rootMargin, '50% 0px 0px 0px')
  })

  it('没有 IntersectionObserver 时安全降级（不隐藏）', () => {
    const dom = new JSDOM('<!doctype html><body><div id="root"></div></body>')
    const root = dom.window.document.getElementById('root')!
    const node = dom.window.document.createElement('font') as unknown as HTMLElement
    root.appendChild(node)
    const controller = createDeferredRender({ supportsObserver: false })
    controller.register({ commonAncestorContainer: root, id: 1 }, node, config)
    assert.equal(node.style.display, '')
  })
})

describe('deferred-render：x9 / DWe 的观察目标选择', () => {
  it('普通元素原样返回；display:contents 时向上找有 rect 的祖先', () => {
    const dom = new JSDOM(
      '<!doctype html><body><div id="outer"><section id="mid"><span id="leaf">x</span></section></div></body>',
    )
    const d = dom.window.document
    const outer = d.getElementById('outer')!
    const mid = d.getElementById('mid')!
    const leaf = d.getElementById('leaf')!
    const displays = new Map<Element, string>([
      [leaf, 'contents'],
      [mid, 'none'],
      [outer, 'flex'],
    ])
    const displayOf = (element: Element): string => displays.get(element) ?? 'block'
    assert.equal(
      resolveObservationRoot(outer, displayOf, () => true),
      outer,
    )
    assert.equal(
      resolveObservationRoot(leaf, displayOf, () => true),
      outer,
    )
    assert.equal(
      resolveObservationRoot(leaf, displayOf, () => false),
      null,
    )
  })

  it('DWe 优先 commonAncestorContainer，未连接时回退 rootNodes 的 parentElement', () => {
    const dom = new JSDOM('<!doctype html><body><div id="root"><p id="p">Hello</p></div></body>')
    const d = dom.window.document
    const root = d.getElementById('root')!
    const text = d.getElementById('p')!.firstChild!
    const detached = d.createElement('div') as unknown as HTMLElement

    assert.equal(
      findDeferredObservationRoot(
        { commonAncestorContainer: root, rootNodes: [text], id: 1 },
        () => 'block',
        () => true,
      ),
      root,
    )
    assert.equal(
      findDeferredObservationRoot(
        { commonAncestorContainer: detached, rootNodes: [text], id: 1 },
        () => 'block',
        () => true,
      ),
      d.getElementById('p'),
    )
    assert.equal(findDeferredObservationRoot({ rootNodes: [], id: 1 }), null)
  })

  it('paragraphForDeferredRender 把 Paragraph 映射成 DWe 的形状', () => {
    const dom = new JSDOM('<!doctype html><body><div id="root"><p id="p">Hello</p></div></body>')
    const d = dom.window.document
    const root = d.getElementById('root')!
    const text = d.getElementById('p')!.firstChild!
    const mapped = paragraphForDeferredRender({ container: root, nodes: [text], id: 42 })
    assert.equal(mapped.commonAncestorContainer, root)
    assert.deepEqual(mapped.rootNodes, [text])
    assert.equal(mapped.id, 42)
    assert.deepEqual(paragraphForDeferredRender({ container: root, nodes: [], id: 1 }).rootNodes, [
      root,
    ])
  })

  it('gO：没有备份属性时返回 false', () => {
    const dom = new JSDOM('<!doctype html><body><div id="root"></div></body>')
    const node = dom.window.document.createElement('div') as unknown as HTMLElement
    assert.equal(restoreDeferredDisplay(node), false)
  })
})
