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
    send?: (message: {
      type: string
      payload?: Record<string, unknown>
    }) => unknown | Promise<unknown>
    pageLang?: string
    add?: Record<string, unknown>
    popupMode?: 'full' | 'simple'
    simpleDisabled?: string[]
    updateSelectionRule?: Deps['updateSelectionRule']
    getTranslatedParagraphInfo?: Deps['getTranslatedParagraphInfo']
    canOpenManualSelection?: Deps['canOpenManualSelection']
    tryOpenManualSelection?: Deps['tryOpenManualSelection']
  } = {},
): { deps: Deps; calls: { type: string; payload?: Record<string, unknown> }[] } {
  const calls: { type: string; payload?: Record<string, unknown> }[] = []
  const deps: Deps = {
    getSettings: () => ({
      targetLanguage: overrides.target ?? 'zh-CN',
      sourceLanguage: overrides.source ?? 'auto',
      translationService: overrides.service ?? 'google',
      selectionTranslationService: overrides.selectionService ?? 'google',
      popupMode: overrides.popupMode ?? 'full',
      simpleModeDisabledFeatures: overrides.simpleDisabled ?? [],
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
        ...(overrides.add ? { 'selectionTranslation.add': overrides.add } : {}),
      },
    }),
    getPageLanguage: () => overrides.pageLang ?? 'en',
    send: async <T>(message: { type: string; payload?: Record<string, unknown> }) => {
      calls.push(message)
      if (overrides.send) return (await overrides.send(message)) as { ok: true; data: T }
      return { ok: true as const, data: { text: '译文' } as T }
    },
    t: (key: string) => key,
    updateSelectionRule: overrides.updateSelectionRule,
    getTranslatedParagraphInfo: overrides.getTranslatedParagraphInfo,
    canOpenManualSelection: overrides.canOpenManualSelection,
    tryOpenManualSelection: overrides.tryOpenManualSelection,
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

function buttonEl(): HTMLElement | null {
  return (
    dom.window.document
      .getElementById('immersive-translate-selection-translation-button')
      ?.shadowRoot?.querySelector<HTMLElement>('.imt-selection-translation-button') ?? null
  )
}

function modalEl(): HTMLElement | null {
  return (
    dom.window.document
      .getElementById('immersive-translate-modal-selection-root')
      ?.shadowRoot?.querySelector<HTMLElement>('.immersive-translate-modal') ?? null
  )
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
    const modal = modalEl()
    assert.ok(modal, '应打开划词弹窗')
    assert.match(modal?.textContent ?? '', /你好/)
  })

  it('默认使用「免费划词翻译服务」，并合并后台返回的词典数据', async () => {
    const { deps, calls } = makeDeps({
      selectionService: 'free-selection',
      send: async (message) => {
        if (message.type === 'services:list') {
          return {
            ok: true as const,
            data: {
              services: [
                { id: 'free-selection', name: '免费划词翻译服务', group: 'free', isAI: false },
                { id: 'google', name: '谷歌翻译', group: 'free', isAI: false },
              ],
            },
          }
        }
        if (message.type === 'translate:selection') {
          return {
            ok: true as const,
            data: {
              text: '支持',
              isAI: false,
              dictionary: {
                phonetic: 'US /səˈpɔːrt/',
                definitions: [
                  {
                    pos: 'v.',
                    meaning: '支持，拥护',
                    example: { source: 'I support you.', target: '我支持你。' },
                  },
                ],
              },
            },
          }
        }
        return { ok: true as const, data: {} }
      },
    })
    selection.mountSelectionTranslation(deps)
    const { range } = selectText('support')
    await selection.runSelectionTranslation(captured('support', range, 'support'), 'mini')
    const call = calls.find((c) => c.type === 'translate:selection')
    assert.equal(call?.payload?.service, 'free-selection')
    assert.equal(call?.payload?.isWord, true)
    assert.equal(calls.find((c) => c.type === 'services:list')?.payload?.scene, 'selection')
    const modal = modalEl()
    assert.ok(modal)
    assert.equal(modal?.querySelector('.selection-translation-source-card'), null)
    assert.match(modal?.querySelector('.word-dictionary')?.textContent ?? '', /səˈpɔːrt/)
    assert.match(modal?.textContent ?? '', /支持，拥护/)
    assert.match(modal?.textContent ?? '', /我支持你/)
    assert.match(modal?.querySelector('.word-translation')?.textContent ?? '', /支持/)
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

  it('没有 keydown 记录的孤立 keyup（如焦点进入页面前按住的 Ctrl）⇒ 不触发', async () => {
    const { deps, calls } = makeDeps({ rule: { triggerMode: 'ctrl' } })
    selection.mountSelectionTranslation(deps)
    const { range } = selectText('orphan keyup should not open modal')
    const sel = dom.window.getSelection()!
    sel.removeAllRanges()
    sel.addRange(range)
    dom.window.document.dispatchEvent(
      new dom.window.MouseEvent('mouseup', { clientX: 1, clientY: 2 }),
    )
    await new Promise((r) => setTimeout(r, 350))
    const before = calls.length
    dom.window.document.dispatchEvent(
      new dom.window.KeyboardEvent('keyup', { keyCode: 17 } as KeyboardEventInit),
    )
    await new Promise((r) => setTimeout(r, 50))
    assert.equal(calls.length, before, '缺少 keydown 时不应按 keyup 兜底触发')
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

describe('dispatchByMode / showFloatingIcon（mouseup 驱动）', () => {
  /** 选中文本后派发一次 mouseup（触发 300ms 防抖 → dispatchByMode）。 */
  async function selectAndMouseUp(text: string) {
    const { range } = selectText(text)
    const sel = dom.window.getSelection()!
    sel.removeAllRanges()
    sel.addRange(range)
    dom.window.document.dispatchEvent(
      new dom.window.MouseEvent('mouseup', { clientX: 50, clientY: 60, bubbles: true }),
    )
    await new Promise((r) => setTimeout(r, 400))
  }

  it('triggerMode=direct ⇒ 直接翻译（不显示浮标）', async () => {
    const { deps, calls } = makeDeps({ rule: { triggerMode: 'direct' } })
    selection.mountSelectionTranslation(deps)
    await selectAndMouseUp('direct mode sentence to translate')
    assert.equal(calls.filter((c) => c.type === 'translate:selection').length, 1)
  })

  it('triggerMode=icon + triggerModeForIcon=click ⇒ 显示浮标但不自动翻译', async () => {
    const { deps, calls } = makeDeps({
      rule: { triggerMode: 'icon', triggerModeForIcon: 'click' },
    })
    selection.mountSelectionTranslation(deps)
    await selectAndMouseUp('icon mode sentence to translate')
    const btn = buttonEl()
    assert.ok(btn, '应显示浮标')
    assert.equal(
      calls.filter((c) => c.type === 'translate:selection').length,
      0,
      '点击模式不自动翻',
    )
  })

  it('点击浮标 ⇒ 发起翻译', async () => {
    const { deps, calls } = makeDeps({
      rule: { triggerMode: 'icon', triggerModeForIcon: 'click' },
    })
    selection.mountSelectionTranslation(deps)
    await selectAndMouseUp('click to translate this sentence now')
    const btn = buttonEl()!
    btn.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 80))
    assert.equal(calls.filter((c) => c.type === 'translate:selection').length, 1)
  })

  it('triggerModeForIcon=hover ⇒ 悬浮 200ms 后自动翻译', async () => {
    const { deps, calls } = makeDeps({
      rule: { triggerMode: 'icon', triggerModeForIcon: 'hover' },
    })
    selection.mountSelectionTranslation(deps)
    await selectAndMouseUp('hover over the icon to translate this')
    const btn = buttonEl()!
    btn.dispatchEvent(new dom.window.MouseEvent('mouseover', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 320))
    assert.equal(calls.filter((c) => c.type === 'translate:selection').length, 1)
  })

  it('hover 后立刻 mouseout ⇒ 取消定时器，不翻译', async () => {
    const { deps, calls } = makeDeps({
      rule: { triggerMode: 'icon', triggerModeForIcon: 'hover' },
    })
    selection.mountSelectionTranslation(deps)
    await selectAndMouseUp('hover then leave cancels the translation')
    const btn = buttonEl()!
    btn.dispatchEvent(new dom.window.MouseEvent('mouseover', { bubbles: true }))
    btn.dispatchEvent(new dom.window.MouseEvent('mouseout', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 320))
    assert.equal(calls.filter((c) => c.type === 'translate:selection').length, 0)
  })

  it('triggerMode=mini ⇒ 浮标用 mini-btn；触发方式取 triggerMode 本身（原版无 iconStyle）', async () => {
    const { deps } = makeDeps({ rule: { triggerMode: 'mini' } })
    selection.mountSelectionTranslation(deps)
    await selectAndMouseUp('mini mode shows the small dot button here')
    const btn = buttonEl()!
    assert.match(btn.className, /mini-btn/)
  })

  it('triggerMode=icon ⇒ 浮标用 icon-btn', async () => {
    const { deps } = makeDeps({
      rule: { triggerMode: 'icon', triggerModeForIcon: 'click' },
    })
    selection.mountSelectionTranslation(deps)
    await selectAndMouseUp('icon mode shows the logo button here')
    const btn = buttonEl()!
    assert.match(btn.className, /icon-btn/)
  })

  it('快捷键模式（ctrl）⇒ 只显示浮标，不自动翻译', async () => {
    const { deps, calls } = makeDeps({ rule: { triggerMode: 'ctrl' } })
    selection.mountSelectionTranslation(deps)
    await selectAndMouseUp('shortcut mode waits for keyup instead')
    assert.equal(calls.filter((c) => c.type === 'translate:selection').length, 0)
  })

  it('mouseup 后点别处（mousedown）⇒ 浮标移除', async () => {
    const { deps } = makeDeps({ rule: { triggerMode: 'icon', triggerModeForIcon: 'click' } })
    selection.mountSelectionTranslation(deps)
    await selectAndMouseUp('clicking elsewhere removes the floating icon')
    assert.ok(buttonEl())
    dom.window.document.dispatchEvent(new dom.window.MouseEvent('mousedown', { bubbles: true }))
    assert.equal(buttonEl(), null)
  })
})

describe('剩余分支：URL 子串匹配 / 无选区 / prompt 覆盖 / 自动朗读 / TTS 失败 / 检测回退', () => {
  it('excludeMatches 用子串（非锚定）也能命中', () => {
    // 主机名模式 `example.com` 命中 `https://example.com/page`
    const { deps } = makeDeps({
      rule: { urlPattern: { matches: [], excludeMatches: ['example.com'] } },
    })
    selection.mountSelectionTranslation(deps)
    assert.equal(selection.isSelectionEnabled(), false, '子串匹配应生效')
  })

  it('mouseup 但无选区 ⇒ 移除浮标且不报错', () => {
    const { deps } = makeDeps({ rule: { triggerMode: 'icon', triggerModeForIcon: 'click' } })
    selection.mountSelectionTranslation(deps)
    dom.window.getSelection()?.removeAllRanges()
    assert.doesNotThrow(() => {
      dom.window.document.dispatchEvent(
        new dom.window.MouseEvent('mouseup', { clientX: 1, clientY: 1, bubbles: true }),
      )
    })
    assert.equal(buttonEl(), null)
  })

  it('单词 + 配了 selectionSystemPrompt ⇒ 请求带 promptOverride', async () => {
    const { deps, calls } = makeDeps({
      rule: {
        prompts: {
          selectionSystemPrompt: 'You are a dictionary.',
          selectionPrompt: 'Translate {{text}}',
        },
      },
    })
    selection.mountSelectionTranslation(deps)
    const { range } = selectText('word')
    await selection.runSelectionTranslation(captured('word', range, 'word'), 'mini')
    const call = calls.find((c) => c.type === 'translate:selection')
    assert.ok(call?.payload?.promptOverride, '应带 promptOverride')
  })

  it('enableAutoRead=true 且有音标 ⇒ 英文单词优先有道美音，失败回退本地朗读原文单词', async () => {
    let spoke = 0
    let spokenText = ''
    Object.defineProperty(dom.window, 'speechSynthesis', {
      value: {
        cancel: () => {},
        speak: (utterance: { text: string }) => {
          spoke += 1
          spokenText = utterance.text
        },
      },
      configurable: true,
    })
    ;(globalThis as Record<string, unknown>).SpeechSynthesisUtterance = class {
      text: string
      lang = ''
      constructor(t: string) {
        this.text = t
      }
    }
    const sent: { type: string; payload?: Record<string, unknown> }[] = []
    const { deps } = makeDeps({
      rule: { enableAutoRead: true },
      send: async (msg) => {
        sent.push(msg)
        if (msg.type === 'youdao:fetch') {
          if (msg.payload?.kind === 'phonetics') {
            return {
              ok: true as const,
              data: { phonetics: { us_phonetic: 'US /həˈloʊ/', uk_phonetic: 'UK /həˈləʊ/' } },
            }
          }
          return { ok: false as const, error: { code: 'x', message: 'x' } }
        }
        return {
          ok: true as const,
          data: {
            text: JSON.stringify({ translation: '你好', phonetic: '/həˈləʊ/' }),
            isAI: true,
          },
        } as never
      },
    })
    selection.mountSelectionTranslation(deps)
    const { range } = selectText('hello')
    await selection.runSelectionTranslation(captured('hello', range, 'hello'), 'mini')
    // 微任务落定后再断言（有道 audio-us 失败 ⇒ 回退本地 TTS）
    await new Promise((r) => setTimeout(r, 10))
    assert.ok(sent.some((m) => m.type === 'youdao:fetch' && m.payload?.kind === 'audio-us'))
    assert.equal(spoke, 1, '有道失败应回退本地朗读一次')
    assert.equal(spokenText, 'hello', '原版自动朗读原文单词')
    // 美 / 英音标落进单词卡，供用户点播
    const hosts = [...dom.window.document.querySelectorAll('*')]
      .map((el) => el.shadowRoot)
      .filter(Boolean)
    const cardText = hosts
      .map((root) => root?.querySelector('.word-dictionary')?.textContent ?? '')
      .join('\n')
    assert.ok(cardText.includes('US /həˈloʊ/'), `应展示美音音标：${cardText}`)
    assert.ok(cardText.includes('UK /həˈləʊ/'), `应展示英音音标：${cardText}`)
  })

  it('speakTranslation 里 speechSynthesis 抛错 ⇒ 静默（不冒泡）', () => {
    Object.defineProperty(dom.window, 'speechSynthesis', {
      value: {
        speak: () => {
          throw new Error('not supported')
        },
      },
      configurable: true,
    })
    ;(globalThis as Record<string, unknown>).SpeechSynthesisUtterance = class {
      text: string
      lang = ''
      constructor(t: string) {
        this.text = t
      }
    }
    assert.doesNotThrow(() => selection.speakTranslation('会不会抛错'))
  })
})

describe('v1.36.5 完整流程补充（.add 合并 / 服务回退 / 弹窗交互 hooks）', () => {
  function modalEl(): HTMLElement | null {
    return (
      dom.window.document
        .getElementById('immersive-translate-modal-selection-root')
        ?.shadowRoot?.querySelector<HTMLElement>('.immersive-translate-modal') ?? null
    )
  }

  function click(el: Element | null): void {
    assert.ok(el, '目标元素应存在')
    el!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
  }

  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

  it('getEffectiveSelectionRule 合并 generalRule["selectionTranslation.add"]（含 urlPattern）', () => {
    const settings = {
      targetLanguage: 'zh-CN',
      sourceLanguage: 'auto',
      translationService: 'google',
      generalRule: {
        selectionTranslation: {
          enable: true,
          triggerMode: 'icon',
          enableAutoRead: false,
          urlPattern: { matches: [], excludeMatches: ['a.com'] },
        },
        'selectionTranslation.add': {
          triggerMode: 'direct',
          enableAutoRead: true,
          service: 'openai',
          urlPattern: { excludeMatches: ['b.com'] },
        },
      },
    } as unknown as NonNullable<ReturnType<Deps['getSettings']>>
    const rule = selection.getEffectiveSelectionRule(settings)
    assert.equal(rule.triggerMode, 'direct')
    assert.equal(rule.enableAutoRead, true)
    assert.equal(rule.service, 'openai')
    assert.deepEqual(rule.urlPattern?.excludeMatches, ['b.com'])
  })

  it('simple 模式禁用 selection ⇒ 不触发翻译', async () => {
    const { deps, calls } = makeDeps({ popupMode: 'simple', simpleDisabled: ['selection'] })
    selection.mountSelectionTranslation(deps)
    const { range } = selectText('simple mode blocks selection translation')
    await selection.runSelectionTranslation(
      captured('simple mode blocks selection translation', range),
      'icon',
    )
    assert.equal(calls.filter((c) => c.type === 'translate:selection').length, 0)
  })

  it('excludeSelectorMatches 命中选区祖先选择器 ⇒ 跳过', async () => {
    const { deps, calls } = makeDeps({
      rule: { urlPattern: { matches: [], excludeMatches: [], excludeSelectorMatches: ['p.skip'] } },
    })
    selection.mountSelectionTranslation(deps)
    const { range, node } = selectText('skip me please')
    node.parentElement!.className = 'skip'
    await selection.runSelectionTranslation(captured('skip me please', range), 'icon')
    assert.equal(calls.filter((c) => c.type === 'translate:selection').length, 0)
  })

  it('服务解析回退链（原版 IPe 非 Pro 分支）：inherit 页面服务 → 显式 → 免费组 → commonService', async () => {
    const defaultServices = [
      { id: 'google', name: 'Google', group: 'free' },
      { id: 'bing', name: 'Bing', group: 'free' },
      { id: 'openai', name: 'OpenAI', group: 'pro' },
      { id: 'zhipu', name: '智谱', group: 'pro' },
    ]
    const resolveWith = async (options: {
      rule?: Record<string, unknown>
      service?: string
      selectionService?: string
      services?: { id: string; name: string; group: string }[]
    }): Promise<string | undefined> => {
      const services = options.services ?? defaultServices
      selection.unmountSelectionTranslation()
      selection.resetSelectionTranslationState()
      const { deps, calls } = makeDeps({
        ...options,
        send: async <T>(message: { type: string }) => {
          if (message.type === 'services:list') {
            return { ok: true as const, data: { services } as unknown as T }
          }
          return { ok: true as const, data: { text: '译文' } as unknown as T }
        },
      })
      selection.mountSelectionTranslation(deps)
      const { range } = selectText('hello world')
      await selection.runSelectionTranslation(captured('hello world', range), 'icon')
      const call = calls.find((c) => c.type === 'translate:selection')
      return call?.payload?.service as string | undefined
    }

    // ① service='inherit' 且页面服务可用 ⇒ 页面服务（即使顶层 selectionTranslationService 另有值）
    assert.equal(
      await resolveWith({
        rule: { service: 'inherit' },
        service: 'bing',
        selectionService: 'openai',
      }),
      'bing',
    )
    // ② 显式服务可用 ⇒ 优先显式
    assert.equal(await resolveWith({ rule: { service: 'openai' }, service: 'google' }), 'openai')
    // ③ 显式服务不可用 ⇒ 不回退页面服务；非 Pro 分支走免费组
    assert.equal(
      await resolveWith({
        rule: { service: 'missing', commonService: { service: 'zhipu' } },
        service: 'bing',
      }),
      'google',
    )
    // ④ 无免费组 ⇒ commonService（可用时）
    assert.equal(
      await resolveWith({
        rule: { service: 'inherit', commonService: { service: 'zhipu' } },
        service: 'missing-page-service',
        services: [
          { id: 'openai', name: 'OpenAI', group: 'pro' },
          { id: 'zhipu', name: '智谱', group: 'pro' },
        ],
      }),
      'zhipu',
    )
    // ⑤ 无免费组且 commonService 不可用 ⇒ 首个非 custom 服务
    assert.equal(
      await resolveWith({
        rule: { service: 'inherit', commonService: { service: 'missing' } },
        service: 'missing-page-service',
        services: [
          { id: 'openai', name: 'OpenAI', group: 'pro' },
          { id: 'custom1', name: 'Custom', group: 'custom' },
        ],
      }),
      'openai',
    )
  })

  it('单词走 AI 词典提示词（promptOverride）并解析 JSON；句子不走提示词', async () => {
    const { deps, calls } = makeDeps({
      rule: {
        prompts: {
          selectionSystemPrompt:
            'SYS {{targetLanguage}} {{fromLanguage}} {{phoneticNotation}} {{pronunciationContract}}',
          selectionPrompt: '{{contextText}} {{originalText}} {{targetLanguage}}',
        },
      },
      send: async <T>(message: { type: string }) => {
        if (message.type === 'services:list') {
          return { ok: true as const, data: { services: [] } as unknown as T }
        }
        return {
          ok: true as const,
          data: {
            text: JSON.stringify({ translation: '你好', phonetic: '/həˈləʊ/' }),
            isAI: true,
          } as unknown as T,
        }
      },
    })
    selection.mountSelectionTranslation(deps)
    const { range } = selectText('hello')
    await selection.runSelectionTranslation(captured('hello', range, 'hello'), 'icon')
    const call = calls.find((c) => c.type === 'translate:selection')
    assert.ok(call?.payload?.promptOverride, '单词应带 promptOverride')
    assert.match(modalEl()?.textContent ?? '', /你好/)
    assert.match(modalEl()?.textContent ?? '', /həˈləʊ/)

    calls.length = 0
    selection.unmountSelectionTranslation()
    selection.resetSelectionTranslationState()
    selection.mountSelectionTranslation(deps)
    const sentence = selectText('hello world sentence')
    await selection.runSelectionTranslation(
      captured('hello world sentence', sentence.range),
      'icon',
    )
    const call2 = calls.find((c) => c.type === 'translate:selection')
    assert.equal(call2?.payload?.promptOverride, undefined, '句子不应带词典提示词')
  })

  it('弹窗「去设置」通过后台打开本扩展配置页（不 window.open 外部/原插件页）', async () => {
    const { deps, calls } = makeDeps({
      send: async <T>(message: { type: string; payload?: Record<string, unknown> }) => {
        if (message.type === 'services:list') {
          return { ok: true as const, data: { services: [] } as unknown as T }
        }
        return { ok: true as const, data: { text: '译文' } as unknown as T }
      },
    })
    selection.mountSelectionTranslation(deps)
    const { range } = selectText('open settings here')
    await selection.runSelectionTranslation(captured('open settings here', range), 'icon')
    click(modalEl()?.querySelector('[data-action="menu-toggle"]') ?? null)
    click(modalEl()?.querySelector('[data-action="open-options"]') ?? null)
    const openCall = calls.find((c) => c.type === 'ui:open-options')
    assert.ok(openCall, '应发送 ui:open-options 消息')
    assert.equal(openCall?.payload?.hash, 'selection-translation')
  })

  it('弹窗服务下拉切服务 ⇒ 重新请求并写入新 service', async () => {
    const persisted: Record<string, unknown>[] = []
    const { deps, calls } = makeDeps({
      updateSelectionRule: async (patch) => {
        persisted.push(patch)
        return true
      },
      send: async <T>(message: { type: string; payload?: Record<string, unknown> }) => {
        if (message.type === 'services:list') {
          return {
            ok: true as const,
            data: {
              services: [
                { id: 'google', name: 'Google', group: 'free' },
                { id: 'openai', name: 'OpenAI', group: 'pro' },
              ],
            } as unknown as T,
          }
        }
        return { ok: true as const, data: { text: '译文' } as unknown as T }
      },
    })
    selection.mountSelectionTranslation(deps)
    const { range } = selectText('switch service here')
    await selection.runSelectionTranslation(captured('switch service here', range), 'icon')
    assert.equal(calls.filter((c) => c.type === 'translate:selection').length, 1)
    click(modalEl()?.querySelector('[data-action="service-toggle"]') ?? null)
    click(modalEl()?.querySelector('[data-service-id="openai"]') ?? null)
    await sleep(0)
    const translateCalls = calls.filter((c) => c.type === 'translate:selection')
    assert.equal(translateCalls.length, 2)
    assert.equal(translateCalls[1]?.payload?.service, 'openai')
    assert.equal(persisted[0]?.service, 'openai', '切服务后应写回 selectionTranslation.add.service')
  })

  it('请求进行中切换服务 ⇒ 旧 loading 记录先收尾为错误态，不会遗留永久加载', async () => {
    const firstResponse: { resolve?: (value: unknown) => void } = {}
    let translateCount = 0
    const { deps } = makeDeps({
      send: async <T>(message: { type: string }) => {
        if (message.type === 'services:list') {
          return {
            ok: true as const,
            data: {
              services: [
                { id: 'google', name: 'Google', group: 'free' },
                { id: 'openai', name: 'OpenAI', group: 'pro' },
              ],
            } as unknown as T,
          }
        }
        translateCount += 1
        if (translateCount === 1) {
          return (await new Promise<unknown>((resolve) => {
            firstResponse.resolve = resolve
          })) as T
        }
        return { ok: true as const, data: { text: '新服务译文' } as unknown as T }
      },
    })
    selection.mountSelectionTranslation(deps)
    const { range } = selectText('switch while loading')
    const pending = selection.runSelectionTranslation(
      captured('switch while loading', range),
      'icon',
    )
    await sleep(10)
    assert.equal(selection.getSelectionRecords()[0]?.structure, 'loading')
    click(modalEl()?.querySelector('[data-action="service-toggle"]') ?? null)
    click(modalEl()?.querySelector('[data-service-id="openai"]') ?? null)
    await sleep(10)
    const recordsAfterSwitch = selection.getSelectionRecords()
    assert.equal(recordsAfterSwitch.length, 2)
    assert.equal(recordsAfterSwitch[0]?.structure, 'error', '旧 loading 应收尾为错误态')
    assert.equal(recordsAfterSwitch[1]?.structure, 'result')
    assert.match(recordsAfterSwitch[1]?.result?.translation ?? '', /新服务译文/)
    firstResponse.resolve?.({ ok: true, data: { text: '旧请求晚到译文' } })
    await pending
    assert.equal(selection.getSelectionRecords()[0]?.structure, 'error')
    assert.equal(
      selection.getSelectionRecords()[0]?.result,
      undefined,
      '后到达的旧响应不得改写已收尾记录',
    )
  })

  it('加载失败 ⇒ 弹窗错误态；点重试再次请求并成功', async () => {
    let attempts = 0
    const { deps, calls } = makeDeps({
      send: async <T>(message: { type: string }) => {
        if (message.type === 'services:list') {
          return { ok: true as const, data: { services: [] } as unknown as T }
        }
        attempts += 1
        if (attempts === 1) {
          return {
            ok: false as const,
            error: { code: 'provider_error', message: '服务失败' },
          } as unknown as T
        }
        return { ok: true as const, data: { text: '重试成功译文' } as unknown as T }
      },
    })
    selection.mountSelectionTranslation(deps)
    const { range } = selectText('retry me later')
    await selection.runSelectionTranslation(captured('retry me later', range), 'icon')
    assert.match(modalEl()?.textContent ?? '', /服务失败/)
    click(modalEl()?.querySelector('[data-action="retry"]') ?? null)
    await sleep(0)
    assert.equal(calls.filter((c) => c.type === 'translate:selection').length, 2)
    assert.match(modalEl()?.textContent ?? '', /重试成功译文/)
  })

  it('再次划词 ⇒ 弹窗追加历史记录并出现分页', async () => {
    const { deps } = makeDeps()
    selection.mountSelectionTranslation(deps)
    const a = selectText('first selected text')
    await selection.runSelectionTranslation(captured('first selected text', a.range), 'icon')
    const b = selectText('second selected text')
    await selection.runSelectionTranslation(captured('second selected text', b.range), 'icon')
    assert.equal(selection.getSelectionRecords().length, 2)
    assert.ok(modalEl()?.querySelector('.selection-history-pagination'))
  })

  it('禁用菜单：ban-forever 写 add.enable=false；ban-site 写 add.urlPattern.excludeMatches', async () => {
    const updates: { patch: Record<string, unknown>; target: string }[] = []
    const { deps } = makeDeps({
      updateSelectionRule: async (patch, target) => {
        updates.push({ patch, target })
        return true
      },
    })
    selection.mountSelectionTranslation(deps)
    const a = selectText('ban forever text')
    await selection.runSelectionTranslation(captured('ban forever text', a.range), 'icon')
    click(modalEl()?.querySelector('[data-action="menu-toggle"]') ?? null)
    click(modalEl()?.querySelector('[data-action="ban-toggle"]') ?? null)
    click(modalEl()?.querySelector('[data-action="ban-forever"]') ?? null)
    await sleep(0)
    assert.ok(
      updates.some((u) => u.target === 'add' && u.patch.enable === false),
      '应写 add.enable=false',
    )

    selection.unmountSelectionTranslation()
    selection.resetSelectionTranslationState()
    selection.mountSelectionTranslation(deps)
    const b = selectText('ban site text')
    await selection.runSelectionTranslation(captured('ban site text', b.range), 'icon')
    click(modalEl()?.querySelector('[data-action="menu-toggle"]') ?? null)
    click(modalEl()?.querySelector('[data-action="ban-toggle"]') ?? null)
    click(modalEl()?.querySelector('[data-action="ban-site"]') ?? null)
    await sleep(0)
    const siteUpdate = updates.find(
      (u) =>
        u.target === 'add' &&
        (u.patch.urlPattern as { excludeMatches?: string[] } | undefined)?.excludeMatches?.includes(
          'example.com',
        ),
    )
    assert.ok(siteUpdate, '应写 add.urlPattern.excludeMatches 含当前 hostname')
  })
  it('快捷键模式 Ctrl+Shift 先抬 Shift 再抬 Ctrl ⇒ 不误触发（keyup 后清空按键缓存）', async () => {
    const { deps, calls } = makeDeps({ rule: { triggerMode: 'Ctrl' } })
    selection.mountSelectionTranslation(deps)
    const { range } = selectText('shortcut residual key test')
    dom.window.document.dispatchEvent(
      new dom.window.MouseEvent('mouseup', { bubbles: true, button: 0, clientX: 10, clientY: 10 }),
    )
    await sleep(360)
    void range
    dom.window.document.dispatchEvent(
      new dom.window.KeyboardEvent('keydown', { keyCode: 17 } as KeyboardEventInit),
    )
    dom.window.document.dispatchEvent(
      new dom.window.KeyboardEvent('keydown', { keyCode: 16 } as KeyboardEventInit),
    )
    dom.window.document.dispatchEvent(
      new dom.window.KeyboardEvent('keyup', { keyCode: 16 } as KeyboardEventInit),
    )
    dom.window.document.dispatchEvent(
      dom.window.KeyboardEvent
        ? new dom.window.KeyboardEvent('keyup', { keyCode: 17 } as KeyboardEventInit)
        : new Event('keyup'),
    )
    await sleep(60)
    assert.equal(
      calls.filter((c) => c.type === 'translate:selection').length,
      0,
      '组合键抬起不应被当成单修饰键触发',
    )
  })

  it('自动朗读开关只发一次补丁（同步写 base+add，避免两次并发丢失更新）', async () => {
    const updates: { patch: Record<string, unknown>; target: string }[] = []
    const { deps } = makeDeps({
      updateSelectionRule: async (patch, target) => {
        updates.push({ patch, target })
        return true
      },
    })
    selection.mountSelectionTranslation(deps)
    const { range } = selectText('auto read toggle patch')
    await selection.runSelectionTranslation(captured('auto read toggle patch', range), 'icon')
    click(modalEl()?.querySelector('[data-action="menu-toggle"]') ?? null)
    click(modalEl()?.querySelector('[data-action="toggle-auto-read"]') ?? null)
    await sleep(0)
    const autoReadPatches = updates.filter((u) => u.patch.enableAutoRead === true)
    assert.equal(autoReadPatches.length, 1, '只应发一次 enableAutoRead 补丁')
  })

  it('快捷键过滤：keyup 发生在 INPUT/TEXTAREA/contenteditable 内不触发划词', async () => {
    const { deps, calls } = makeDeps({ rule: { triggerMode: 'ctrl' } })
    selection.mountSelectionTranslation(deps)
    const { range } = selectText('editable hotkey filtered text')
    const sel = dom.window.getSelection()!
    sel.removeAllRanges()
    sel.addRange(range)
    dom.window.document.dispatchEvent(
      new dom.window.MouseEvent('mouseup', { clientX: 1, clientY: 2 }),
    )
    await sleep(350)
    const input = dom.window.document.createElement('input')
    dom.window.document.body.appendChild(input)
    input.dispatchEvent(new dom.window.KeyboardEvent('keydown', { keyCode: 17, bubbles: true }))
    input.dispatchEvent(new dom.window.KeyboardEvent('keyup', { keyCode: 17, bubbles: true }))
    await sleep(50)
    assert.equal(calls.filter((c) => c.type === 'translate:selection').length, 0)

    dom.window.document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { keyCode: 17 }))
    dom.window.document.dispatchEvent(new dom.window.KeyboardEvent('keyup', { keyCode: 17 }))
    await sleep(50)
    assert.ok(calls.filter((c) => c.type === 'translate:selection').length >= 1)
  })

  it('请求进行中：跳过新选区捕获，外部点击不关闭弹窗；完成后恢复', async () => {
    let resolveTranslate: ((value: unknown) => void) | null = null
    const { deps } = makeDeps({
      send: async <T>(message: { type: string }) => {
        if (message.type === 'services:list') {
          return {
            ok: true as const,
            data: { services: [{ id: 'google', name: 'Google', group: 'free' }] },
          } as unknown as T
        }
        return (await new Promise<{ ok: true; data: T }>((resolve) => {
          resolveTranslate = (value) => resolve(value as { ok: true; data: T })
        })) as { ok: true; data: T }
      },
    })
    selection.mountSelectionTranslation(deps)
    const first = selectText('first in flight selection')
    const request = selection.runSelectionTranslation(
      captured('first in flight selection', first.range),
      'icon',
    )
    await sleep(20)
    assert.equal(selection.getSelectionRecords().length, 1)
    assert.ok(modalEl())
    const second = selectText('second selection while busy')
    const sel = dom.window.getSelection()!
    sel.removeAllRanges()
    sel.addRange(second.range)
    dom.window.document.dispatchEvent(
      new dom.window.MouseEvent('mouseup', { bubbles: true, clientX: 30, clientY: 30 }),
    )
    await sleep(350)
    assert.equal(selection.getSelectionRecords().length, 1, '进行中不应追加新记录')
    dom.window.document.body.dispatchEvent(
      new dom.window.MouseEvent('mousedown', { bubbles: true }),
    )
    assert.ok(modalEl(), '进行中外部点击不应关闭弹窗')
    ;(resolveTranslate as ((value: unknown) => void) | null)?.({
      ok: true,
      data: { text: '完成译文' },
    })
    await request
    await sleep(0)
    assert.match(modalEl()?.textContent ?? '', /完成译文/)
  })

  it('源恢复：选中已译文本 + AI 服务 ⇒ 反查原文并展示恢复卡', async () => {
    let resolveSource: ((value: unknown) => void) | null = null
    const { deps, calls } = makeDeps({
      service: 'openai',
      selectionService: 'openai',
      rule: { enableWhenSameLanguage: false },
      getTranslatedParagraphInfo: () => ({
        sourceText: 'The athletes broke the world records.',
        translatedText: '运动员们打破了世界纪录。',
        selectedTarget: '世界纪录',
        sourceLanguage: 'en',
      }),
      send: async <T>(message: { type: string; payload?: Record<string, unknown> }) => {
        if (message.type === 'services:list') {
          return {
            ok: true as const,
            data: {
              services: [{ id: 'openai', name: 'OpenAI', group: 'pro', isAI: true }],
            },
          } as unknown as T
        }
        return (await new Promise<{ ok: true; data: T }>((resolve) => {
          resolveSource = (value) => resolve(value as { ok: true; data: T })
        })) as { ok: true; data: T }
      },
    })
    selection.mountSelectionTranslation(deps)
    const target = selectText('世界纪录')
    await selection.runSelectionTranslation(captured('世界纪录', target.range), 'icon')
    assert.ok(modalEl()?.querySelector('.immersive-translate-loading'), '源应显示 loading')
    const call = calls.find((c) => c.type === 'translate:selection')
    assert.ok(call)
    assert.match(
      (call?.payload?.promptOverride as { systemPrompt?: string } | undefined)?.systemPrompt ?? '',
      /sourceParagraph/,
    )
    const userPrompt = (call?.payload?.promptOverride as { userPrompt?: string } | undefined)
      ?.userPrompt
    assert.match(userPrompt ?? '', /The athletes broke the world records\./)
    ;(resolveSource as ((value: unknown) => void) | null)?.({
      ok: true,
      data: { text: JSON.stringify({ sourceTerm: 'world records' }), isAI: true },
    })
    await sleep(20)
    assert.match(modalEl()?.textContent ?? '', /world records/)
    assert.equal(selection.getSelectionRecords().length, 1)
  })

  it('文章术语手动选区：icon 模式先出浮标，点击打开手动卡片而不发翻译请求', async () => {
    let opened = 0
    const { deps, calls } = makeDeps({
      rule: { triggerMode: 'icon', triggerModeForIcon: 'click' },
      canOpenManualSelection: () => true,
      tryOpenManualSelection: () => {
        opened += 1
        return true
      },
    })
    selection.mountSelectionTranslation(deps)
    const { range } = selectText('世界纪录')
    const sel = dom.window.getSelection()!
    sel.removeAllRanges()
    sel.addRange(range)
    dom.window.document.dispatchEvent(
      new dom.window.MouseEvent('mouseup', { bubbles: true, clientX: 30, clientY: 30 }),
    )
    await sleep(350)
    assert.ok(buttonEl(), '应显示划词浮标（延迟触发手动选区）')
    buttonEl()!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    assert.equal(opened, 1)
    assert.equal(calls.filter((c) => c.type === 'translate:selection').length, 0)
  })

  it('文章术语手动选区：direct 模式直接打开手动卡片并终止划词翻译', async () => {
    let opened = 0
    const { deps, calls } = makeDeps({
      rule: { triggerMode: 'direct' },
      canOpenManualSelection: () => true,
      tryOpenManualSelection: () => {
        opened += 1
        return true
      },
    })
    selection.mountSelectionTranslation(deps)
    const { range } = selectText('手动术语直接触发')
    await selection.runSelectionTranslation(captured('手动术语直接触发', range), 'direct')
    assert.equal(opened, 1)
    assert.equal(calls.filter((c) => c.type === 'translate:selection').length, 0)
  })

  it('源恢复：选中的是原文片段（preserved_source_selection）⇒ 走普通翻译并带原段落上下文', async () => {
    const { deps, calls } = makeDeps({
      service: 'openai',
      selectionService: 'openai',
      getTranslatedParagraphInfo: () => ({
        sourceText: 'The athletes broke the world records.',
        translatedText: '运动员们打破了世界纪录。',
        selectedTarget: 'world records',
        sourceLanguage: 'en',
      }),
      send: async <T>(message: { type: string }) => {
        if (message.type === 'services:list') {
          return {
            ok: true as const,
            data: {
              services: [{ id: 'openai', name: 'OpenAI', group: 'pro', isAI: true }],
            },
          } as unknown as T
        }
        return { ok: true as const, data: { text: '世界纪录' } as unknown as T }
      },
    })
    selection.mountSelectionTranslation(deps)
    const text = selectText('world records')
    await selection.runSelectionTranslation(captured('world records', text.range), 'icon')
    const call = calls.find((c) => c.type === 'translate:selection')
    assert.equal(call?.payload?.contextText, 'The athletes broke the world records.')
    assert.equal(call?.payload?.text, 'world records')
  })
})
