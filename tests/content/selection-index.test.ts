/**
 * 划词翻译主流程（`src/content/selection/index.ts`）的分支单测。
 *
 * 该模块是**依赖注入**式（`SelectionDeps`），所以不需要真浏览器就能覆盖：
 * 开关判定、URL 屏蔽、触发模式分派、同语言跳过、单词/句子两条请求分支、
 * 失败与词典解析失败、自动朗读、服务回退。
 *
 * 原版对照：`content_main/entry.js` 的 `Gx()`（:47879-47990）/ `lxe()`（:47705）。
 */

import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import { JSDOM } from 'jsdom'

type Deps = Parameters<
  (typeof import('../../src/content/selection/index.ts'))['mountSelectionTranslation']
>[0]

let selection: typeof import('../../src/content/selection/index.ts')
let dom: JSDOM

/** 造一份默认依赖；`overrides` 可局部改写。 */
function makeDeps(
  overrides: {
    rule?: Record<string, unknown>
    target?: string
    source?: string
    service?: string
    selectionService?: string
    send?: Deps['send']
    pageLang?: string
  } = {},
): { deps: Deps; calls: { type: string; payload?: Record<string, unknown> }[] } {
  const calls: { type: string; payload?: Record<string, unknown> }[] = []
  const deps: Deps = {
    getSettings: () => ({
      targetLanguage: overrides.target ?? 'zh-CN',
      sourceLanguage: overrides.source ?? 'auto',
      translationService: overrides.service ?? 'google',
      selectionTranslationService: overrides.selectionService ?? 'google',
      generalRule: {
        selectionTranslation: {
          enable: true,
          triggerMode: 'icon',
          iconStyle: 'mini',
          triggerModeForIcon: 'click',
          enableAutoRead: false,
          urlPattern: { matches: [], excludeMatches: [] },
          ...overrides.rule,
        },
      },
    }),
    getPageLanguage: () => overrides.pageLang ?? 'en',
    send: async <T>(message: { type: string; payload?: Record<string, unknown> }) => {
      calls.push(message)
      if (overrides.send) return (await overrides.send(message)) as { ok: true; data: T }
      return { ok: true as const, data: { text: '译文' } as T }
    },
    t: (key: string) => key,
  }
  return { deps, calls }
}

/**
 * 造一个「已选中一段文字」的 DOM 并返回 range。
 *
 * ⚠️ jsdom **没有实现 `Range.getClientRects`**（`selectableRects` 依赖它算浮标位置）
 * ⇒ 这里打一个 stub，返回单个矩形。这不是「造功能」，只是补 jsdom 的布局空白；
 * 真实布局行为由 e2e 覆盖。
 */
function selectText(text: string): { range: Range; node: Text } {
  const p = dom.window.document.createElement('p')
  p.textContent = text
  dom.window.document.body.appendChild(p)
  const node = p.firstChild as Text
  const range = dom.window.document.createRange()
  range.selectNodeContents(node)
  const rect = {
    x: 10,
    y: 20,
    left: 10,
    top: 20,
    right: 110,
    bottom: 40,
    width: 100,
    height: 20,
    toJSON: () => ({}),
  } as unknown as DOMRect
  Object.defineProperty(range, 'getClientRects', {
    value: () => ({
      length: 1,
      item: () => rect,
      0: rect,
      [Symbol.iterator]: function* () {
        yield rect
      },
    }),
    configurable: true,
  })
  Object.defineProperty(range, 'getBoundingClientRect', { value: () => rect, configurable: true })
  return { range, node }
}

beforeEach(async () => {
  dom = new JSDOM('<!doctype html><body><main id="root"></main></body>', {
    pretendToBeVisual: true,
    url: 'https://example.com/page',
  })
  const g = globalThis as Record<string, unknown>
  g.window = dom.window
  g.document = dom.window.document
  g.Node = dom.window.Node
  g.Element = dom.window.Element
  g.HTMLElement = dom.window.HTMLElement
  // globalThis.navigator 只有 getter ⇒ 用 defineProperty 覆盖
  Object.defineProperty(globalThis, 'navigator', {
    value: dom.window.navigator,
    configurable: true,
  })
  Object.defineProperty(globalThis, 'location', { value: dom.window.location, configurable: true })
  g.getComputedStyle = dom.window.getComputedStyle.bind(dom.window)
  g.CustomEvent = dom.window.CustomEvent
  g.MouseEvent = dom.window.MouseEvent
  g.KeyboardEvent = dom.window.KeyboardEvent
  // jsdom 同样没有 `elementFromPoint`（`selectableRects` 用它过滤 user-select:none）
  ;(dom.window.document as unknown as Record<string, unknown>).elementFromPoint = () =>
    dom.window.document.body
  g.HTMLTextAreaElement = dom.window.HTMLTextAreaElement
  g.HTMLInputElement = dom.window.HTMLInputElement
  g.getSelection = () => dom.window.getSelection()
  g.scrollX = 0
  g.scrollY = 0
  g.innerWidth = 1280
  g.innerHeight = 800
  g.requestAnimationFrame = (cb: FrameRequestCallback) =>
    setTimeout(() => cb(0), 0) as unknown as number
  g.cancelAnimationFrame = (id: number) => clearTimeout(id)
  selection = await import('../../src/content/selection/index.ts')
  // ⚠️ `mounted` 是**模块级**状态，跨用例残留 ⇒ 必须先 unmount，
  // 否则后续 `mountSelectionTranslation()` 直接 `if (mounted) return`
  // ⇒ `deps` 停留在上一个用例的依赖上（实测：所有用例串味、全 fail）。
  selection.unmountSelectionTranslation()
  selection.resetSelectionTranslationState()
})

/** 构造一个完整的 `CapturedSelection`（`rect` 是必填字段）。 */
function captured(text: string, range: Range, contextText = '') {
  return {
    text,
    range,
    contextText,
    inTextField: false as const,
    rect: range.getBoundingClientRect(),
  }
}

describe('isSelectionEnabled（总开关 + URL 屏蔽）', () => {
  it('未挂载（无依赖）⇒ false', () => {
    assert.equal(selection.isSelectionEnabled(), false)
  })

  it('总开关关闭 ⇒ false', () => {
    const { deps } = makeDeps({ rule: { enable: false } })
    selection.mountSelectionTranslation(deps)
    assert.equal(selection.isSelectionEnabled(), false)
  })

  it('总开关打开且无 URL 屏蔽 ⇒ true', () => {
    const { deps } = makeDeps()
    selection.mountSelectionTranslation(deps)
    assert.equal(selection.isSelectionEnabled(), true)
  })

  it('命中 excludeMatches ⇒ false（原版只看 excludeMatches，不看 matches）', () => {
    const { deps } = makeDeps({ rule: { urlPattern: { matches: [], excludeMatches: ['*'] } } })
    selection.mountSelectionTranslation(deps)
    assert.equal(selection.isSelectionEnabled(), false)
  })

  it('只填 matches 不影响启用（matches 在划词场景被忽略）', () => {
    const { deps } = makeDeps({
      rule: { urlPattern: { matches: ['https://nowhere.example/*'], excludeMatches: [] } },
    })
    selection.mountSelectionTranslation(deps)
    assert.equal(selection.isSelectionEnabled(), true)
  })
})

describe('resolveSelectionService（划词服务回退）', () => {
  it('专用服务非空 ⇒ 用它', () => {
    assert.equal(selection.resolveSelectionService('deepl', 'google'), 'deepl')
  })

  it('专用服务为空 ⇒ 回退到网页翻译服务', () => {
    assert.equal(selection.resolveSelectionService('', 'bing'), 'bing')
  })

  it('两者都为空 ⇒ 返回自身（不抛错）', () => {
    assert.equal(selection.resolveSelectionService('', ''), '')
  })
})

describe('runSelectionTranslation（主流程分支）', () => {
  it('未启用 ⇒ 直接返回，不发请求', async () => {
    const { deps, calls } = makeDeps({ rule: { enable: false } })
    selection.mountSelectionTranslation(deps)
    const { range } = selectText('hello world')
    await selection.runSelectionTranslation(captured('hello world', range, 'hello world'), 'icon')
    assert.equal(calls.length, 0)
  })

  it('空白文本 ⇒ 不发请求', async () => {
    const { deps, calls } = makeDeps()
    selection.mountSelectionTranslation(deps)
    const { range } = selectText('x')
    await selection.runSelectionTranslation(captured('   ', range, ''), 'icon')
    assert.equal(calls.length, 0)
  })

  it('同语言且 enableWhenSameLanguage=false ⇒ 跳过', async () => {
    const { deps, calls } = makeDeps({
      target: 'en',
      source: 'en',
      pageLang: 'en',
      rule: { enableWhenSameLanguage: false },
    })
    selection.mountSelectionTranslation(deps)
    const { range } = selectText('hello')
    await selection.runSelectionTranslation(captured('hello', range, 'hello'), 'icon')
    assert.equal(calls.length, 0, '同语言应跳过，不发 translate:selection')
  })

  it('正常句子 ⇒ 发 translate:selection，payload 字段齐全', async () => {
    const { deps, calls } = makeDeps()
    selection.mountSelectionTranslation(deps)
    const { range } = selectText('this is a full sentence for translation')
    await selection.runSelectionTranslation(
      captured('this is a full sentence for translation', range, 'ctx'),
      'icon',
    )
    const call = calls.find((c) => c.type === 'translate:selection')
    assert.ok(call, '应发 translate:selection')
    assert.equal(call?.payload?.text, 'this is a full sentence for translation')
    assert.equal(call?.payload?.to, 'zh-CN')
    assert.equal(call?.payload?.service, 'google')
  })

  it('服务为空 ⇒ 回退到网页翻译服务', async () => {
    const { deps, calls } = makeDeps({ selectionService: '', service: 'bing' })
    selection.mountSelectionTranslation(deps)
    const { range } = selectText('some sentence to translate here')
    await selection.runSelectionTranslation(
      captured('some sentence to translate here', range, ''),
      'icon',
    )
    assert.equal(calls.find((c) => c.type === 'translate:selection')?.payload?.service, 'bing')
  })

  it('后台返回失败 ⇒ 不抛错（静默结束）', async () => {
    const { deps } = makeDeps({
      send: async () => ({ ok: false as const, error: { code: 'x', message: '失败' } }) as never,
    })
    selection.mountSelectionTranslation(deps)
    const { range } = selectText('a sentence that fails to translate')
    await assert.doesNotReject(() =>
      selection.runSelectionTranslation(
        captured('a sentence that fails to translate', range, ''),
        'icon',
      ),
    )
  })

  it('单词 + isAI=true + 词典 JSON ⇒ 走词典解析分支', async () => {
    const dict = JSON.stringify({
      translation: '你好',
      definitions: [{ partOfSpeech: 'int', meaning: '问候语' }],
    })
    const { deps, calls } = makeDeps({
      send: async () => ({ ok: true as const, data: { text: dict, isAI: true } }) as never,
    })
    selection.mountSelectionTranslation(deps)
    const { range } = selectText('hello')
    await selection.runSelectionTranslation(captured('hello', range, 'hello'), 'mini')
    assert.equal(calls.filter((c) => c.type === 'translate:selection').length, 1)
  })

  it('单词 + isAI=false（免费引擎）⇒ 降级为纯译文，不丢结果', async () => {
    const { deps } = makeDeps({
      send: async () => ({ ok: true as const, data: { text: '你好', isAI: false } }) as never,
    })
    selection.mountSelectionTranslation(deps)
    const { range } = selectText('hello')
    await assert.doesNotReject(() =>
      selection.runSelectionTranslation(captured('hello', range, 'hello'), 'mini'),
    )
    // 结果弹窗应存在（降级为纯译文也要显示）
    assert.ok(
      dom.window.document.querySelector(
        '#imt-selection-translation-modal, [class*="selection"][class*="modal"]',
      ),
    )
  })
})

describe('unmount / reset', () => {
  it('unmount 后 isSelectionEnabled ⇒ false', () => {
    const { deps } = makeDeps()
    selection.mountSelectionTranslation(deps)
    assert.equal(selection.isSelectionEnabled(), true)
    selection.unmountSelectionTranslation()
    assert.equal(selection.isSelectionEnabled(), false)
  })

  it('重复 mount 不抛错（幂等）', () => {
    const { deps } = makeDeps()
    selection.mountSelectionTranslation(deps)
    assert.doesNotThrow(() => selection.mountSelectionTranslation(deps))
  })

  it('resetSelectionTranslationState 可重复调用', () => {
    assert.doesNotThrow(() => selection.resetSelectionTranslationState())
    assert.doesNotThrow(() => selection.resetSelectionTranslationState())
  })
})

describe('triggerSelectionTranslation（popup 触发路径）', () => {
  it('无选区 ⇒ 不发请求', async () => {
    const { deps, calls } = makeDeps()
    selection.mountSelectionTranslation(deps)
    // 清掉 selection
    dom.window.getSelection()?.removeAllRanges()
    await selection.triggerSelectionTranslation()
    assert.equal(calls.length, 0)
  })

  it('有选区 ⇒ 走主流程（trigger=popup）', async () => {
    const { deps, calls } = makeDeps()
    selection.mountSelectionTranslation(deps)
    const { range } = selectText('a sentence for popup trigger path')
    const sel = dom.window.getSelection()!
    sel.removeAllRanges()
    sel.addRange(range)
    await selection.triggerSelectionTranslation()
    assert.equal(calls.filter((c) => c.type === 'translate:selection').length, 1)
  })
})

describe('speakTranslation（浏览器内置 TTS）', () => {
  it('空白文本 ⇒ 不调用 speechSynthesis', () => {
    let spoke = 0
    Object.defineProperty(dom.window, 'speechSynthesis', {
      value: {
        speak: () => {
          spoke += 1
        },
      },
      configurable: true,
    })
    selection.speakTranslation('   ')
    assert.equal(spoke, 0)
  })

  it('正常文本 ⇒ 调用一次 speak', () => {
    let spoke = 0
    Object.defineProperty(dom.window, 'speechSynthesis', {
      value: {
        speak: () => {
          spoke += 1
        },
      },
      configurable: true,
    })
    ;(globalThis as Record<string, unknown>).SpeechSynthesisUtterance = class {
      text: string
      lang = ''
      constructor(text: string) {
        this.text = text
      }
    }
    selection.speakTranslation('你好世界')
    assert.equal(spoke, 1)
  })

  it('没有 speechSynthesis ⇒ 静默返回不抛错', () => {
    Object.defineProperty(dom.window, 'speechSynthesis', { value: undefined, configurable: true })
    assert.doesNotThrow(() => selection.speakTranslation('abc'))
  })
})

describe('键盘触发（modifier 组合键）', () => {
  /** 派发一次 keydown+keyup 组合。 */
  const pressCombo = (codes: number[], upCode: number) => {
    for (const code of codes) {
      dom.window.document.dispatchEvent(
        new dom.window.KeyboardEvent('keydown', { keyCode: code } as KeyboardEventInit),
      )
    }
    dom.window.document.dispatchEvent(
      new dom.window.KeyboardEvent('keyup', { keyCode: upCode } as KeyboardEventInit),
    )
  }

  it('triggerMode=ctrl 且按下 Ctrl ⇒ 触发翻译', async () => {
    const { deps, calls } = makeDeps({ rule: { triggerMode: 'ctrl' } })
    selection.mountSelectionTranslation(deps)
    const { range } = selectText('keyboard triggered sentence')
    const sel = dom.window.getSelection()!
    sel.removeAllRanges()
    sel.addRange(range)
    // 先让 currentSelection 有值
    dom.window.document.dispatchEvent(
      new dom.window.MouseEvent('mouseup', { clientX: 1, clientY: 2 }),
    )
    await new Promise((r) => setTimeout(r, 350))
    pressCombo([17], 17)
    await new Promise((r) => setTimeout(r, 50))
    assert.ok(calls.filter((c) => c.type === 'translate:selection').length >= 1)
  })

  it('按了非修饰键 ⇒ 不触发', async () => {
    const { deps, calls } = makeDeps({ rule: { triggerMode: 'ctrl' } })
    selection.mountSelectionTranslation(deps)
    const { range } = selectText('nothing should happen here at all')
    const sel = dom.window.getSelection()!
    sel.removeAllRanges()
    sel.addRange(range)
    dom.window.document.dispatchEvent(
      new dom.window.MouseEvent('mouseup', { clientX: 1, clientY: 2 }),
    )
    await new Promise((r) => setTimeout(r, 350))
    const before = calls.length
    pressCombo([65], 65)
    await new Promise((r) => setTimeout(r, 50))
    assert.equal(calls.length, before, '按 A 键不应触发划词翻译')
  })

  it('triggerMode=icon 时按任何修饰键都不触发（mode 不映射修饰键）', async () => {
    const { deps, calls } = makeDeps({ rule: { triggerMode: 'icon' } })
    selection.mountSelectionTranslation(deps)
    const before = calls.length
    pressCombo([17], 17)
    await new Promise((r) => setTimeout(r, 50))
    assert.equal(calls.length, before)
  })
})
