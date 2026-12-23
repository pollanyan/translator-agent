/**
 * D-027 loading 指示器（改造期 M-004）的 DOM 契约单测。
 *
 * 证据见 `src/content/loading.ts` 头部：原版 v1.34.4 `content_main.js`
 * 的 `Qm()` / `RL()` / `KNe()` / `NL()` 与常量定义。
 */

import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import { JSDOM } from 'jsdom'
import { insertAtAnchor, resolveInsertAnchor } from '../../src/content/dom-insert.ts'
import {
  clearAllLoading,
  clearLoadingByIds,
  createLoadingElement,
  LOADING_TEXT_CLASS,
  isLoadingElement,
  LOADING_ATTR,
  LOADING_SPINNER_CLASS,
  resetLoadingServed,
  showLoadingFor,
  TARGET_WRAPPER_CLASS,
} from '../../src/content/loading.ts'

/**
 * 捕获重复 wrapper 诊断日志。
 * ⚠️ 2026-12-21：`insertAtAnchor()` 改用 `console.debug` 且把载荷格式化进
 * 消息本身（`chrome://extensions/?errors=` 只收集 warn/error，且对象实参会被
 * 拼成 `[object Object]`）⇒ 这里抓 `console.debug`，断言读消息字符串。
 */
function captureWarnings(): {
  messages: string[]
  restore: () => void
} {
  const messages: string[] = []
  const original = console.debug
  console.debug = (...args: unknown[]) => {
    messages.push(args.map((a) => String(a)).join(' '))
  }
  return { messages, restore: () => (console.debug = original) }
}

let dom: JSDOM

beforeEach(() => {
  dom = new JSDOM('<!doctype html><body><main id="root"></main></body>')
  ;(globalThis as Record<string, unknown>).document = dom.window.document
  ;(globalThis as Record<string, unknown>).Element = dom.window.Element
  // ⚠️ F-365：「已插过 loading」的段落记录是**模块级**状态 ⇒ 每个用例要清干净，
  // 否则上一个用例的记录会让本例的 loading 完全不出现。
  resetLoadingServed()
})

/** 造 N 个段落容器（`rootNodes` = 容器里的子节点，对应原版 `paragraph.rootNodes`）。 */
function makeParagraphs(count: number): { id: number; container: Element; rootNodes: Node[] }[] {
  const root = dom.window.document.getElementById('root')!
  const paragraphs: { id: number; container: Element; rootNodes: Node[] }[] = []
  for (let i = 0; i < count; i += 1) {
    const container = dom.window.document.createElement('p')
    container.id = `p${i}`
    container.textContent = `paragraph ${i}`
    root.appendChild(container)
    paragraphs.push({ id: i, container, rootNodes: Array.from(container.childNodes) })
  }
  return paragraphs
}

const loadingCount = (): number => dom.window.document.querySelectorAll(`[${LOADING_ATTR}]`).length

describe('createLoadingElement：原版 Qm() 的 DOM 契约', () => {
  it('标签 / 类 / 属性逐项对齐', () => {
    const element = createLoadingElement('7', 'zh-CN')
    assert.equal(element.tagName, 'FONT')
    assert.ok(element.classList.contains('notranslate'))
    assert.ok(element.classList.contains(TARGET_WRAPPER_CLASS))
    assert.equal(element.getAttribute('translate'), 'no')
    assert.equal(element.getAttribute('lang'), 'zh-CN')
    assert.equal(element.getAttribute(LOADING_ATTR), '7')
    assert.equal(element.id, 'imt-loading-7')
  })

  it('内容含 NBSP 与 spinner（原版 RL / KNe）', () => {
    const element = createLoadingElement('1', 'zh-CN')
    assert.ok(element.textContent?.includes('\u00a0'))
    const spinner = element.querySelector(`.${LOADING_SPINNER_CLASS}`)
    assert.ok(spinner, '应有 spinner 子元素')
    assert.ok(spinner!.classList.contains('notranslate'))
    assert.equal(spinner!.tagName, 'FONT')
  })

  // 原版 `loadingTheme="text"`：元素带 `immersive-translate-loading-text` 类，
  // 三个点由 CSS `:before { content: "..." }` 生成（`styles/inject.css`），
  // **不是** DOM 文本节点。此前本项目直接塞 `'…'` 文本，类名与字符都不对。
  it('theme="text"：带 loading-text 类、由 CSS 生成三个点（不塞文本）', () => {
    const element = createLoadingElement('9', 'zh-CN', 'text')
    const text = element.querySelector(`.${LOADING_TEXT_CLASS}`)
    assert.ok(text, '应有 loading-text 子元素')
    assert.equal(text!.tagName, 'FONT')
    assert.ok(text!.classList.contains('notranslate'))
    assert.equal(text!.textContent, '', '三个点必须由 CSS 生成，DOM 里不该有文本')
  })

  it('theme="none"：只留 NBSP 占位，无 spinner / text 子元素', () => {
    const element = createLoadingElement('8', 'zh-CN', 'none')
    assert.ok(element.textContent?.includes('\u00a0'))
    assert.equal(element.querySelector(`.${LOADING_SPINNER_CLASS}`), null)
    assert.equal(element.querySelector(`.${LOADING_TEXT_CLASS}`), null)
  })

  it('isLoadingElement 只认带 loading 属性的元素', () => {
    assert.equal(isLoadingElement(createLoadingElement('1', 'zh-CN')), true)
    assert.equal(isLoadingElement(dom.window.document.createElement('font')), false)
    assert.equal(isLoadingElement(null), false)
  })
})

describe('showLoadingFor / clearLoadingByIds / clearAllLoading', () => {
  it('插在段落容器内部（原版 u1 + zp），不再插到容器外', () => {
    const paragraphs = makeParagraphs(2)
    showLoadingFor(paragraphs, 'zh-CN')
    assert.equal(loadingCount(), 2)
    const container = paragraphs[0]!.container
    assert.equal(
      container.querySelectorAll(`[${LOADING_ATTR}]`).length,
      1,
      'loading 落在段落容器内部（原版 commonAncestorContainer）',
    )
    // 原版 `u1()`：`after` ⇒ 锚点 = 最后一个 rootNode 的 nextSibling（此处为 null）
    // ⇒ `zp()` 的 else 分支 ⇒ 追加到容器末尾。
    assert.equal(container.lastElementChild?.getAttribute(LOADING_ATTR), '0')
    // 不再插到容器的下一个兄弟（原版是插进 commonAncestorContainer 内部）。
    const loading = container.querySelector(`[${LOADING_ATTR}]`)
    assert.equal(loading?.parentElement, container, 'loading 的父节点就是段落容器')
    assert.equal(
      dom.window.document.getElementById('root')?.querySelectorAll(`:scope > [${LOADING_ATTR}]`)
        .length ?? 0,
      0,
      '容器的父节点下没有直接挂载的 loading',
    )
  })

  it('before 位置：插到第一个 rootNode 之前（原版 u1）', () => {
    const paragraphs = makeParagraphs(1)
    showLoadingFor(paragraphs, 'zh-CN', 'spinner', 'before')
    const container = paragraphs[0]!.container
    // 原版 `u1()`：`before` ⇒ 锚点 = 第一个 rootNode 本身 ⇒ `zp()` 插到它之前。
    assert.equal(container.firstElementChild?.getAttribute(LOADING_ATTR), '0')
    assert.equal(container.children.length, 1, 'loading 是容器里唯一的元素节点')
    assert.equal(
      container.firstChild,
      container.firstElementChild,
      'loading 排在第一个 rootNode 之前',
    )
  })

  // 原版 `Af()` 开头有 `if (getByIdDeep(id)) continue` 等价的幂等判据
  // ⇒ 同一段落**连续两次** showLoadingFor 只能有一个 loading 元素。
  // 真机时序也验证过：30 段翻译全程 `both`（loading 与 wrapper 共存）= 0。
  it('幂等：同一段落连续两次 showLoadingFor 只留一个 loading', () => {
    const paragraphs = makeParagraphs(2)
    showLoadingFor(paragraphs, 'zh-CN')
    const first = loadingCount()
    showLoadingFor(paragraphs, 'zh-CN')
    assert.equal(first, 2)
    assert.equal(loadingCount(), 2, '第二次调用不得新增 loading')
    // 每段容器里恰好一个
    for (const paragraph of paragraphs) {
      assert.equal(paragraph.container.querySelectorAll(`[${LOADING_ATTR}]`).length, 1)
    }
  })

  it('容器末尾已有译文 wrapper 时跳过插入（原版 zp 的 o=true）', () => {
    const paragraphs = makeParagraphs(1)
    const container = paragraphs[0]!.container
    const wrapper = dom.window.document.createElement('font')
    wrapper.classList.add(TARGET_WRAPPER_CLASS)
    wrapper.textContent = '已有译文'
    container.appendChild(wrapper)
    const inserted = showLoadingFor(paragraphs, 'zh-CN')
    assert.equal(inserted.length, 0)
    assert.equal(container.querySelectorAll(`[${LOADING_ATTR}]`).length, 0)
  })

  it('锚点前已有译文 wrapper 时跳过插入（原版 zp 的 o=true）', () => {
    // 原版 `du(e, t)` **起点含 e 自身**：文本节点只要 `trim()` 非空就直接命中，
    // 所以「探针」只有在锚点是**纯空白**文本节点时才会沿兄弟链走到相邻节点。
    // 这里按原版真实语义构造：wrapper + 纯空白文本节点。
    const root = dom.window.document.getElementById('root')!
    const container = dom.window.document.createElement('p')
    const wrapper = dom.window.document.createElement('font')
    wrapper.classList.add(TARGET_WRAPPER_CLASS)
    wrapper.textContent = '已有译文'
    container.appendChild(wrapper)
    const blank = dom.window.document.createTextNode('  \n ')
    container.appendChild(blank)
    root.appendChild(container)

    const inserted = showLoadingFor(
      [{ id: 0, container, rootNodes: [blank] }],
      'zh-CN',
      'spinner',
      'before',
    )
    assert.equal(inserted.length, 0)
    assert.equal(container.querySelectorAll(`[${LOADING_ATTR}]`).length, 0)
  })

  it('幂等：同 id 重复调用不重复插', () => {
    const paragraphs = makeParagraphs(1)
    showLoadingFor(paragraphs, 'zh-CN')
    showLoadingFor(paragraphs, 'zh-CN')
    assert.equal(loadingCount(), 1)
  })

  it('按 id 精确清除，不影响其它批次', () => {
    const paragraphs = makeParagraphs(3)
    showLoadingFor(paragraphs, 'zh-CN')
    clearLoadingByIds(['0', '2'])
    assert.equal(loadingCount(), 1)
    assert.equal(
      dom.window.document.querySelector(`[${LOADING_ATTR}]`)?.getAttribute(LOADING_ATTR),
      '1',
    )
  })

  it('会话结束全清（原版 NL(document)）', () => {
    showLoadingFor(makeParagraphs(4), 'zh-CN')
    assert.equal(loadingCount(), 4)
    clearAllLoading()
    assert.equal(loadingCount(), 0)
  })

  it('没有 parentNode 的段落不抛错', () => {
    const orphan = dom.window.document.createElement('p')
    assert.doesNotThrow(() => showLoadingFor([{ id: 9, container: orphan }], 'zh-CN'))
    assert.equal(loadingCount(), 0)
  })
})

describe('Shadow DOM 内的 loading 清理（F-331）', () => {
  /**
   * 原版遍历器 `il()` 是自建 DFS、显式支持 `shadowRoot`，
   * 所以影子树里的 loading 照样能被 `NL()` 清掉。
   * ⚠️ `document.querySelectorAll` **不穿透**影子根 ⇒ 直接用它会让
   * shadow 内的 loading 永久残留（实测：开放影子根留下
   * `data-immersive-translate-loading-id="2"` 的空占位，wrapper 计数 2 vs 原版 1）。
   */
  function shadowParagraphs(count: number) {
    const host = dom.window.document.createElement('div')
    host.id = 'host'
    dom.window.document.body.appendChild(host)
    const shadow = host.attachShadow({ mode: 'open' })
    const paragraphs: { id: number; container: Element; rootNodes: Node[] }[] = []
    for (let i = 0; i < count; i += 1) {
      const container = dom.window.document.createElement('p')
      container.id = `sp${i}`
      container.textContent = `shadow paragraph ${i}`
      shadow.appendChild(container)
      paragraphs.push({ id: i, container, rootNodes: Array.from(container.childNodes) })
    }
    return { shadow, paragraphs }
  }

  const countInShadow = (shadow: ShadowRoot) => shadow.querySelectorAll(`[${LOADING_ATTR}]`).length

  it('影子树内的 loading 能被 clearLoadingByIds 按 id 移除', () => {
    const { shadow, paragraphs } = shadowParagraphs(2)
    showLoadingFor(paragraphs, 'zh-CN')
    assert.equal(countInShadow(shadow), 2, 'loading 应插进影子树')
    clearLoadingByIds(['0'])
    assert.equal(countInShadow(shadow), 1, '按 id 移除应穿透影子根生效')
    assert.equal(shadow.querySelector(`[${LOADING_ATTR}="1"]`) !== null, true)
  })

  it('影子树内的 loading 能被 clearAllLoading 全清', () => {
    const { shadow, paragraphs } = shadowParagraphs(3)
    showLoadingFor(paragraphs, 'zh-CN')
    assert.equal(countInShadow(shadow), 3)
    clearAllLoading()
    assert.equal(countInShadow(shadow), 0, '全清应穿透影子根')
  })

  it('幂等判据（id 已存在）也穿透影子根 —— 不重复插', () => {
    const { shadow, paragraphs } = shadowParagraphs(1)
    showLoadingFor(paragraphs, 'zh-CN')
    assert.equal(countInShadow(shadow), 1)
    // 再要求一次同一段落：应识别出影子树里已有同 id 的 loading，不再插
    showLoadingFor(paragraphs, 'zh-CN')
    assert.equal(countInShadow(shadow), 1, '不应插入第二个 loading')
  })
})

/**
 * ⚠️ F-365（2026-12-12）：**同一段落的 loading 只插一次**（原版 `Kv()` 的一次性语义）。
 *
 * 缺陷现场（用户截图）：页面控制台反复出现
 * `[imt-insert-skip] duplicate wrapper detected [object Object]`。
 *
 * 根因链：
 * 1. 原版 `Kv()`（`content_main.js` @2562700 附近）**一次拿到全部段落**，
 *    在**任何译文回来之前**为每个段落插一次 loading ⇒ 每段一辈子只插一次。
 * 2. 我方按**批次**推进 ⇒ 同一段落的**分片可能落在不同批次**
 *    （这正是 `partAccumulator` 存在的原因）⇒ 同一段落第二次进 `showLoadingFor()`。
 * 3. 此时批次 1 末尾的 `clearLoadingByIds()` 已把 loading 元素摘掉，
 *    页面上留下的是**译文 wrapper** —— 它同样带 `TARGET_WRAPPER_CLASS`
 *    （原版 `Af()` 对 loading 元素也 `classList.add("notranslate", jt)`）
 *    ⇒ `zp()` 的 `o=true` 重复检测**必然命中** ⇒ 打警告。
 * ⇒ 修法：按段落 id 记住「已插过 loading」，与原版的一次性语义对齐。
 */
describe('F-365：同一段落的 loading 只插一次（原版 Kv() 的一次性语义）', () => {
  it('第二批再传同一段落 ⇒ 不再插 loading，也不再打重复 wrapper 警告', () => {
    const paragraphs = makeParagraphs(1)
    const warn = captureWarnings()

    // 批次 1：插 loading
    const first = showLoadingFor(paragraphs, 'zh-CN')
    assert.equal(first.length, 1)
    assert.equal(loadingCount(), 1)

    // 批次 1 结束：译文渲染 → loading 被摘掉（页面上留下译文 wrapper）
    const container = paragraphs[0].container
    const translation = dom.window.document.createElement('font')
    translation.classList.add(TARGET_WRAPPER_CLASS)
    translation.textContent = '译文'
    container.appendChild(translation)
    clearLoadingByIds(['0'])
    assert.equal(loadingCount(), 0)
    assert.equal(container.querySelectorAll(`.${TARGET_WRAPPER_CLASS}`).length, 1)

    // 批次 2：同一段落的第二个分片再来 ⇒ 原版不会重复插（loading 只插一次）
    const second = showLoadingFor(paragraphs, 'zh-CN')
    assert.equal(second.length, 0, '同一段落不应再插 loading')
    assert.equal(loadingCount(), 0)
    assert.equal(
      warn.messages.filter((m) => m.includes('imt-insert-skip')).length,
      0,
      '不应再打 duplicate wrapper 警告',
    )
    warn.restore()
  })

  it('resetLoadingServed() 后可以重新插 loading（重译整页要能看到 loading）', () => {
    const paragraphs = makeParagraphs(1)
    assert.equal(showLoadingFor(paragraphs, 'zh-CN').length, 1)
    clearLoadingByIds(['0'])
    // 未 reset ⇒ 不再插（原版一轮只插一次）
    assert.equal(showLoadingFor(paragraphs, 'zh-CN').length, 0)
    resetLoadingServed()
    // reset 后 ⇒ 又能插（新一轮翻译）
    assert.equal(showLoadingFor(paragraphs, 'zh-CN').length, 1)
    assert.equal(loadingCount(), 1)
  })

  it('不同段落互不影响（记录按段落 id）', () => {
    const paragraphs = makeParagraphs(3)
    assert.equal(showLoadingFor(paragraphs, 'zh-CN').length, 3)
    assert.equal(loadingCount(), 3)
    // 只重传其中一段 ⇒ 不再插
    assert.equal(showLoadingFor([paragraphs[1]], 'zh-CN').length, 0)
    assert.equal(loadingCount(), 3)
  })

  it('重复检测命中时也标记「已服务」⇒ 下一轮不再重复告警', () => {
    const paragraphs = makeParagraphs(1)
    const container = paragraphs[0].container
    // 容器内已有译文 wrapper（上一轮遗留）⇒ 重复检测命中
    const wrapper = dom.window.document.createElement('font')
    wrapper.classList.add(TARGET_WRAPPER_CLASS)
    container.appendChild(wrapper)
    const warn = captureWarnings()

    const first = showLoadingFor(paragraphs, 'zh-CN')
    assert.equal(first.length, 0, '已有译文 wrapper ⇒ 不插 loading')
    assert.equal(warn.messages.filter((m) => m.includes('imt-insert-skip')).length, 1)

    // 同一段落进入下一轮 ⇒ 不应再次探测 / 再次告警
    const second = showLoadingFor(paragraphs, 'zh-CN')
    assert.equal(second.length, 0)
    assert.equal(
      warn.messages.filter((m) => m.includes('imt-insert-skip')).length,
      1,
      '不应重复告警',
    )
    warn.restore()
  })
})

/**
 * ⚠️ F-365：告警载荷与**原版同名同义**（此前我方给的是 `{anchor, probeDirection}`，
 * 字段名对不上 ⇒ 调试面板把对象显示成 `[object Object]`）。
 */
describe('F-365：duplicate wrapper 告警载荷对齐原版', () => {
  it('sibling 分支：载荷含 translationPosition / sibling / meaningfulSibling', () => {
    const container = dom.window.document.createElement('p')
    const wrapper = dom.window.document.createElement('font')
    wrapper.classList.add(TARGET_WRAPPER_CLASS)
    container.appendChild(wrapper)
    const blank = dom.window.document.createTextNode('  ')
    container.appendChild(blank)

    const warn = captureWarnings()
    const anchor = resolveInsertAnchor(container, [blank], 'before')
    assert.equal(
      insertAtAnchor(container, anchor, dom.window.document.createElement('font'), {
        checkDuplicate: true,
      }),
      false,
    )
    warn.restore()

    const call = warn.messages.find((m) => m.includes('imt-insert-skip'))
    assert.ok(call, '应打出警告')
    assert.ok(!call.includes('[object Object]'), '不应把对象实参拼成 [object Object]')
    const payload = JSON.parse(call.slice(call.indexOf('{')))
    assert.equal(typeof payload.translationPosition, 'string')
    assert.ok('sibling' in payload, 'sibling 分支应有 sibling 字段')
    assert.ok('meaningfulSibling' in payload, '应有 meaningfulSibling 字段')
    assert.match(String(payload.meaningfulSibling), /font/)
  })

  it('append 分支：载荷含 lastChild 字段', () => {
    const container = dom.window.document.createElement('p')
    const wrapper = dom.window.document.createElement('font')
    wrapper.classList.add(TARGET_WRAPPER_CLASS)
    container.appendChild(wrapper)

    const warn = captureWarnings()
    const anchor = resolveInsertAnchor(container, [], 'after')
    assert.equal(
      insertAtAnchor(container, anchor, dom.window.document.createElement('font'), {
        checkDuplicate: true,
      }),
      false,
    )
    warn.restore()

    const call = warn.messages.find((m) => m.includes('imt-insert-skip'))
    assert.ok(call, '应打出警告')
    assert.ok(!call.includes('[object Object]'), '不应把对象实参拼成 [object Object]')
    const payload = JSON.parse(call.slice(call.indexOf('{')))
    assert.ok('lastChild' in payload, 'append 分支应有 lastChild 字段')
    assert.match(String(payload.lastChild), /font/)
  })

  it('F-378：重复检测只走 console.debug，不调用 console.warn（不进入扩展错误页）', () => {
    const container = dom.window.document.createElement('p')
    const wrapper = dom.window.document.createElement('font')
    wrapper.classList.add(TARGET_WRAPPER_CLASS)
    container.appendChild(wrapper)
    const anchor = resolveInsertAnchor(container, [], 'after')

    const warnCalls: string[] = []
    const debugCalls: string[] = []
    const originalWarn = console.warn
    const originalDebug = console.debug
    console.warn = (...args: unknown[]) => warnCalls.push(args.map((a) => String(a)).join(' '))
    console.debug = (...args: unknown[]) => debugCalls.push(args.map((a) => String(a)).join(' '))
    try {
      assert.equal(
        insertAtAnchor(container, anchor, dom.window.document.createElement('font'), {
          checkDuplicate: true,
        }),
        false,
      )
    } finally {
      console.warn = originalWarn
      console.debug = originalDebug
    }

    assert.equal(warnCalls.length, 0, '不得用 console.warn —— chrome://extensions 错误页会收集它')
    assert.equal(debugCalls.filter((m) => m.includes('imt-insert-skip')).length, 1)
    assert.ok(debugCalls[0].includes('"translationPosition"'))
    assert.ok(!debugCalls[0].includes('[object Object]'))
  })
})
