/**
 * 阶段 3 接线件（`src/content/dynamic-rescan.ts`）的对照单测。
 *
 * 覆盖原版等价物的**可单测部分**：
 * - `splitRoot()`（原版 `S()` W:25607-25662）：dirty root 分解；
 * - `cleanTranslatedParagraph()` / `cleanRoot()`（原版 `Z9()` / `c2()`）：
 *   清理已译段落；
 * - `setSkipMark()` / `clearSkipMark()`（原版 `ige()` / `xO()`）；
 * - `findDirtyRoot()`（原版 `m()`）：向上找第一个块级元素。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { JSDOM } from 'jsdom'
import {
  cleanRoot,
  cleanTranslatedParagraph,
  clearSkipMark,
  createFoldRecord,
  DYNAMIC_SKIP_ATTR,
  setSkipMark,
  splitRoot,
  TRANSLATED_PARAGRAPH_SELECTOR,
} from '../../src/content/dynamic-rescan.ts'
import { TARGET_WRAPPER } from '../../src/shared/constants.ts'

function setup(html: string): Document {
  const dom = new JSDOM(`<!doctype html><html><body>${html}</body></html>`, {
    pretendToBeVisual: true,
  })
  globalThis.document = dom.window.document
  globalThis.Node = dom.window.Node
  globalThis.NodeFilter = dom.window.NodeFilter
  globalThis.Element = dom.window.Element
  globalThis.HTMLElement = dom.window.HTMLElement
  globalThis.ShadowRoot = dom.window.ShadowRoot as unknown as typeof ShadowRoot
  return dom.window.document
}

/** 造一个「已译段落」：带 data-imt-p 标记 + 译文 wrapper。 */
function markTranslated(doc: Document, selector: string): Element {
  const element = doc.querySelector(selector) as Element
  element.setAttribute('data-imt-p', '1')
  const wrapper = doc.createElement('div')
  wrapper.className = TARGET_WRAPPER
  wrapper.textContent = '译文'
  element.appendChild(wrapper)
  return element
}

describe('跳过标记（ige / xO，W:24273-24282）', () => {
  it('setSkipMark 写 data-imt-dynamic-skip', () => {
    const doc = setup('<div id="a"></div>')
    const element = doc.querySelector('#a') as Element
    setSkipMark(element, 'stable-window')
    assert.equal(element.getAttribute(DYNAMIC_SKIP_ATTR), 'stable-window')
  })

  it('clearSkipMark 移除该属性', () => {
    const doc = setup('<div id="a"></div>')
    const element = doc.querySelector('#a') as Element
    setSkipMark(element, 'stable-window')
    clearSkipMark(element)
    assert.equal(element.hasAttribute(DYNAMIC_SKIP_ATTR), false)
  })
})

describe('cleanTranslatedParagraph（原版 Z9()，W:24252-24272）', () => {
  it('删除容器内的译文 wrapper', () => {
    const doc = setup('<div id="p"><span>原文</span></div>')
    const p = doc.querySelector('#p') as Element
    markTranslated(doc, '#p')
    assert.equal(p.querySelectorAll(`.${TARGET_WRAPPER}`).length, 1)
    cleanTranslatedParagraph(p)
    assert.equal(p.querySelectorAll(`.${TARGET_WRAPPER}`).length, 0)
  })

  it('删除 data-imt-p 标记', () => {
    const doc = setup('<div id="p"><span>原文</span></div>')
    const p = doc.querySelector('#p') as Element
    markTranslated(doc, '#p')
    cleanTranslatedParagraph(p)
    assert.equal(p.hasAttribute('data-imt-p'), false)
  })

  it('**不动原文文本**（原版也只删译文）', () => {
    const doc = setup('<div id="p"><span id="src">原文内容</span></div>')
    const p = doc.querySelector('#p') as Element
    markTranslated(doc, '#p')
    cleanTranslatedParagraph(p)
    assert.equal(doc.querySelector('#src')?.textContent, '原文内容')
  })
})

describe('cleanRoot（原版 c2()，W:25839-25870）', () => {
  it('每个已译容器都要走成对的还原（否则译文永久丢失）', () => {
    const doc = setup('<div id="root"><div id="a"><span>原文</span></div></div>')
    const root = doc.querySelector('#root') as Element
    markTranslated(doc, '#a')
    const restored: Element[] = []
    cleanRoot(root, (container) => restored.push(container))
    assert.deepEqual(
      restored.map((c) => c.id),
      ['a'],
      '原版的「删译文 + 清段落记录」必须成对做',
    )
    assert.equal(root.querySelector('#a')?.hasAttribute('data-imt-p'), false)
  })

  it('root 自身带标记时也要还原', () => {
    const doc = setup('<div id="root"><span>原文</span></div>')
    const root = doc.querySelector('#root') as Element
    root.setAttribute('data-imt-p', '1')
    const restored: Element[] = []
    cleanRoot(root, (container) => restored.push(container))
    assert.deepEqual(
      restored.map((c) => c.id),
      ['root'],
    )
  })
})

/** 便捷：拿 reusedRoots。 */
function reusedRootsOf(root: Element): Element[] {
  return splitRoot(root).reusedRoots
}

describe('splitRoot（原版 S()，W:25607-25662）', () => {
  it('空 root ⇒ 两个集合都为空', () => {
    const doc = setup('<div id="root"></div>')
    const root = doc.querySelector('#root') as Element
    const { reusedRoots, pendingRoots } = splitRoot(root)
    assert.deepEqual(reusedRoots, [])
    assert.deepEqual(pendingRoots, [])
  })

  it('root 自身不参与分解（原版遍历的是后代）', () => {
    const doc = setup('<div id="root"><span>原文</span></div>')
    const root = doc.querySelector('#root') as Element
    const { reusedRoots, pendingRoots } = splitRoot(root)
    assert.deepEqual(reusedRoots, [])
    assert.deepEqual(pendingRoots, [])
  })

  it('已译段落**内部没有译文** ⇒ 记入 reusedRoots（该段落标记在但译文已丢，需要重翻）', () => {
    const doc = setup('<div id="root"><div id="p"><span>原文</span></div></div>')
    const root = doc.querySelector('#root') as Element
    const p = doc.querySelector('#p') as Element
    p.setAttribute('data-imt-p', '1')
    const { reusedRoots } = splitRoot(root)
    assert.ok(reusedRoots.includes(p), '原版 W:25631：`!F || F.querySelector(.Rt)` 才 continue')
  })

  it('已译段落**内部已有译文** ⇒ 不进 reusedRoots（原版 continue）', () => {
    const doc = setup('<div id="root"><div id="p"><span>原文</span></div></div>')
    const root = doc.querySelector('#root') as Element
    const p = doc.querySelector('#p') as Element
    p.setAttribute('data-imt-p', '1')
    const wrapper = doc.createElement('div')
    wrapper.className = TARGET_WRAPPER
    p.appendChild(wrapper)
    const { reusedRoots } = splitRoot(root)
    assert.equal(
      reusedRoots.includes(p),
      false,
      '原版 W:25631：`F.querySelector("."+Rt)` 命中 ⇒ continue，不复用',
    )
  })

  it('普通节点且父级已译 ⇒ 记入 pendingRoots', () => {
    const doc = setup(
      '<div id="root"><div id="p"><span>原文</span><em id="new">新内容</em></div></div>',
    )
    const root = doc.querySelector('#root') as Element
    const p = doc.querySelector('#p') as Element
    p.setAttribute('data-imt-p', '1')
    const { pendingRoots } = splitRoot(root)
    // 原版：先按「node 自身已标记」分支处理 `#p`（进 reusedRoots），
    // 且因 `#p` 带 data-imt-p ⇒ **不再下探**（W:25642 `if (!node.hasAttribute("data-imt-p"))`）
    // ⇒ `#new` 这一层不会被走到。
    assert.deepEqual(pendingRoots, [])
    assert.ok(reusedRootsOf(root).includes(p))
  })

  it('普通节点 ⇒ 不进任何集合', () => {
    const doc = setup('<div id="root"><div id="plain"><span>普通</span></div></div>')
    const root = doc.querySelector('#root') as Element
    const { reusedRoots, pendingRoots } = splitRoot(root)
    assert.deepEqual(reusedRoots, [])
    assert.deepEqual(pendingRoots, [])
  })

  it('已译段落选择器与原版一致', () => {
    assert.equal(TRANSLATED_PARAGRAPH_SELECTOR, '[data-imt-p="1"]')
  })
})

/**
 * 原版 `vge().g()` 的 record 折算（`XQe()` + `closest()` + `m()`）。
 *
 * F-072（2026-11-24）：`checkSelfUpdate && eYe(e)` 这道闸门此前**没接线**，
 * 而 loading 又被插在段落容器**外** ⇒ mutation 落在容器外 ⇒
 * `closest('[data-imt-p="1"]')` 命中更大的祖先 ⇒ `c2()` 把那一大片译文清掉
 * （实测 307 个 wrapper）⇒ 视口外段落永久丢译文。
 */
describe('createFoldRecord（原版 XQe() + g()，W:25393-25482）', () => {
  /** 造一份最小 deps。 */
  function deps(overrides: Partial<Parameters<typeof createFoldRecord>[0]> = {}) {
    const base = {
      rule: {},
      ignoreSelectors: [] as string[],
      isBlock: () => true,
      parseRoot: async () => {},
      checkUrlChange: async () => false,
      isCancelled: () => false,
      restoreContainer: () => {},
      isOwnTranslation: () => false,
      ...overrides,
    }
    return createFoldRecord(base as Parameters<typeof createFoldRecord>[0])
  }

  /** 造一条 childList mutation record。 */
  function record(target: Node, added: Node[] = [], removed: Node[] = []): MutationRecord {
    return {
      type: 'childList',
      target,
      addedNodes: added,
      removedNodes: removed,
    } as unknown as MutationRecord
  }

  it('增删节点全是自有节点 ⇒ 整条忽略（原版 eYe）', () => {
    const doc = setup('<div id="p"><span>原文</span></div>')
    const p = doc.querySelector('#p') as Element
    const own = doc.createElement('font')
    own.className = TARGET_WRAPPER
    const fold = deps({ isOwnTranslation: (node) => node === own })
    const result = fold(record(p, [own]), null, { mutationConfig: { checkSelfUpdate: true } })
    assert.equal(result.ignored, true)
  })

  it('checkSelfUpdate 关闭 ⇒ 不走 eYe 闸门（按原版开关语义）', () => {
    const doc = setup('<div id="p"><span>原文</span></div>')
    const p = doc.querySelector('#p') as Element
    const own = doc.createElement('font')
    own.className = TARGET_WRAPPER
    const fold = deps({ isOwnTranslation: (node) => node === own })
    const result = fold(record(p, [own]), null, { mutationConfig: { checkSelfUpdate: false } })
    assert.equal(result.ignored, false)
  })

  it('出厂（未配 mutationConfig）也走 eYe 闸门（原版 checkSelfUpdate 出厂 true）', () => {
    const doc = setup('<div id="p"><span>原文</span></div>')
    const p = doc.querySelector('#p') as Element
    const own = doc.createElement('font')
    own.className = TARGET_WRAPPER
    const fold = deps({ isOwnTranslation: (node) => node === own })
    const result = fold(record(p, [own]), null, {})
    assert.equal(result.ignored, true)
  })

  it('外部新增节点 ⇒ 归入待解析队列（pending）', () => {
    const doc = setup('<div id="root"><div id="p"><span>原文</span></div></div>')
    const p = doc.querySelector('#p') as Element
    const added = doc.createElement('em')
    const fold = deps()
    const result = fold(record(p, [added]), null, {})
    assert.equal(result.ignored, false)
    assert.ok(result.pending, '外部新增内容 ⇒ 走重扫队列')
  })

  it('落在已译容器里的 mutation ⇒ 归入已译队列（translated）', () => {
    const doc = setup('<div id="root"><div id="p"><span>原文</span></div></div>')
    const p = doc.querySelector('#p') as Element
    p.setAttribute('data-imt-p', '1')
    const added = doc.createElement('em')
    const fold = deps()
    const result = fold(record(p, [added]), null, {})
    assert.equal(result.ignored, false)
    assert.equal(result.translated, p)
  })
})
