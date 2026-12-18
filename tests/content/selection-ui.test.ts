/**
 * 划词翻译 UI（Shadow DOM 浮标 + 弹窗）单测。
 *
 * 对齐原版 v1.36.5：
 * - 浮标 `jYe` / `MUt`：宿主 id `immersive-translate-selection-translation-button`，
 *   open ShadowRoot 内 `.imt-selection-translation-button.mini-btn|icon-btn`；
 * - 弹窗 `UYe` / `SUt`：宿主 id `immersive-translate-modal-selection-root`，
 *   `.immersive-translate-modal.selection-text-modal`，含标题栏历史分页、服务下拉、
 *   菜单（自动朗读 / 双语与仅译文 / 禁用子菜单）、原文卡、单词词典、句子卡、错误重试；
 * - `parseSelectionResult`（原版 `B8 / X2e / NB`）容错解析；
 * - 浮标定位 `computeSelectionButtonPosition`（原版 `ujt`）。
 */

import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import { JSDOM } from 'jsdom'

import {
  appendSelectionRecord,
  computeSelectionButtonPosition,
  getSelectionButtonElement,
  getSelectionModalElement,
  openSelectionModal,
  parseSelectionResult,
  removeSelectionButton,
  removeSelectionModal,
  showSelectionButton,
  updateSelectionRecord,
  type SelectionRecord,
} from '../../src/content/selection/ui.ts'

let dom: JSDOM
let document: Document
let window: Window

beforeEach(() => {
  dom = new JSDOM('<!doctype html><body><p>原文</p></body>', { url: 'https://example.com/page' })
  document = dom.window.document
  window = dom.window as unknown as Window
  const g = globalThis as Record<string, unknown>
  g.document = document
  g.window = window
  g.Node = dom.window.Node
  g.Element = dom.window.Element
  g.HTMLElement = dom.window.HTMLElement
  g.MouseEvent = dom.window.MouseEvent
  g.KeyboardEvent = dom.window.KeyboardEvent
  g.scrollX = 0
  g.scrollY = 0
  g.innerWidth = 1280
  g.innerHeight = 800
  g.localStorage = dom.window.localStorage
  removeSelectionButton()
  removeSelectionModal()
  try {
    dom.window.localStorage.clear()
  } catch {
    // ignore
  }
})

function buttonHost(): HTMLElement | null {
  return document.getElementById('immersive-translate-selection-translation-button')
}

function buttonElement(): HTMLElement | null {
  return (
    buttonHost()?.shadowRoot?.querySelector<HTMLElement>('.imt-selection-translation-button') ??
    null
  )
}

function modalHost(): HTMLElement | null {
  return document.getElementById('immersive-translate-modal-selection-root')
}

function modalElement(): HTMLElement | null {
  return modalHost()?.shadowRoot?.querySelector<HTMLElement>('.immersive-translate-modal') ?? null
}

function makeRecord(overrides: Partial<SelectionRecord> = {}): SelectionRecord {
  return {
    id: 1,
    originalText: 'hello world',
    contextText: '',
    selectionRect: null,
    source: 'icon',
    structure: 'result',
    result: { translation: '你好世界' },
    isWord: false,
    sourceLanguage: 'en',
    targetLanguage: 'zh-CN',
    ...overrides,
  }
}

describe('parseSelectionResult（原版 B8 / X2e / NB）', () => {
  it('标准 JSON：translation / phonetic / contextual_analysis / definitions', () => {
    const r = parseSelectionResult(
      JSON.stringify({
        translation: '你好',
        phonetic: '/həˈləʊ/',
        contextual_analysis: '用于问候',
        definitions: [{ pos: 'n.', meaning: '问候' }],
      }),
    )
    assert.equal(r.translation, '你好')
    assert.equal(r.phonetic, '/həˈləʊ/')
    assert.equal(r.contextual_analysis, '用于问候')
    assert.equal(r.definitions?.[0]?.meaning, '问候')
  })

  it('Markdown 围栏被剥掉', () => {
    assert.equal(parseSelectionResult('```json\n{"translation":"世界"}\n```').translation, '世界')
    assert.equal(parseSelectionResult('```\n{"translation":"测试"}\n```').translation, '测试')
  })

  it('JSON 前后带说明文字 ⇒ 容错抠出字段', () => {
    const r = parseSelectionResult('好的：\n{"translation":"苹果","phonetic":"/ˈæpl/"}\n希望有帮助')
    assert.equal(r.translation, '苹果')
    assert.equal(r.phonetic, '/ˈæpl/')
  })

  it('字段类型防御：非字符串 translation 不崩', () => {
    const r = parseSelectionResult('{"translation":123,"phonetic":"/x/"}')
    assert.equal(r.translation, '')
    assert.equal(r.phonetic, '/x/')
  })

  it('非 JSON 文本 ⇒ 当普通译文返回', () => {
    assert.equal(parseSelectionResult('普通译文').translation, '普通译文')
  })

  it('空输入 ⇒ 空 translation', () => {
    assert.equal(parseSelectionResult('').translation, '')
    assert.equal(parseSelectionResult('   ').translation, '')
  })

  it('只有 phonetic / contextual_analysis 也有效', () => {
    assert.equal(parseSelectionResult('{"phonetic":"/test/"}').phonetic, '/test/')
    assert.equal(
      parseSelectionResult('{"contextual_analysis":"仅上下文"}').contextual_analysis,
      '仅上下文',
    )
  })

  it('对象输入也可解析', () => {
    assert.equal(parseSelectionResult({ translation: '对象译文' }).translation, '对象译文')
  })
})

describe('computeSelectionButtonPosition（原版 ujt）', () => {
  const rect = (left: number, top: number, width: number, height: number) =>
    ({
      left,
      top,
      width,
      height,
      right: left + width,
      bottom: top + height,
      x: left,
      y: top,
      toJSON: () => ({}),
    }) as unknown as DOMRect

  it('无矩形且文本非空 ⇒ 鼠标坐标 + 偏移（icon 20 / mini 10）', () => {
    assert.deepEqual(
      computeSelectionButtonPosition({
        text: 'hi',
        rects: [],
        pointer: { x: 100, y: 200 },
        mode: 'icon',
      }),
      { x: 120, y: 220 },
    )
    assert.deepEqual(
      computeSelectionButtonPosition({
        text: 'hi',
        rects: [],
        pointer: { x: 100, y: 200 },
        mode: 'mini',
      }),
      { x: 110, y: 210 },
    )
  })

  it('无矩形且无文本 ⇒ null', () => {
    assert.equal(
      computeSelectionButtonPosition({
        text: '',
        rects: [],
        pointer: { x: 1, y: 1 },
        mode: 'icon',
      }),
      null,
    )
  })

  it('textarea 分支：pointer ⇒ (+20, +30)', () => {
    assert.deepEqual(
      computeSelectionButtonPosition({
        text: 'hi',
        rects: [],
        pointer: { x: 10, y: 20 },
        mode: 'icon',
        textareaRect: rect(0, 0, 100, 30),
      }),
      { x: 30, y: 50 },
    )
  })

  it('窄选区（<150px）⇒ 右下角', () => {
    const pos = computeSelectionButtonPosition({
      text: 'hi',
      rects: [rect(10, 20, 100, 20)],
      pointer: { x: 0, y: 0 },
      mode: 'icon',
    })
    assert.deepEqual(pos, { x: 110, y: 60 })
  })

  it('宽选区（≥150px）且 pointer < 中点 ⇒ 左上方', () => {
    const pos = computeSelectionButtonPosition({
      text: 'wide',
      rects: [rect(0, 10, 400, 20)],
      pointer: { x: 0, y: 0 },
      mode: 'icon',
    })
    assert.deepEqual(pos, { x: 0, y: -10 })
  })

  it('宽选区（≥150px）且 pointer ≥ 中点 ⇒ 右下方', () => {
    const pos = computeSelectionButtonPosition({
      text: 'wide',
      rects: [rect(0, 10, 400, 20)],
      pointer: { x: 300, y: 0 },
      mode: 'icon',
    })
    assert.deepEqual(pos, { x: 400, y: 50 })
  })

  it('多矩形取外接框（最右/最下）', () => {
    const pos = computeSelectionButtonPosition({
      text: 'multi',
      rects: [rect(0, 0, 50, 10), rect(100, 50, 400, 20)],
      pointer: { x: 500, y: 0 },
      mode: 'icon',
    })
    assert.deepEqual(pos, { x: 500, y: 90 })
  })

  it('包含滚动偏移（返回文档坐标）', () => {
    Object.defineProperty(dom.window, 'scrollX', { value: 30, configurable: true })
    Object.defineProperty(dom.window, 'scrollY', { value: 40, configurable: true })
    const pos = computeSelectionButtonPosition({
      text: 'scroll',
      rects: [rect(0, 10, 400, 20)],
      pointer: { x: 300, y: 0 },
      mode: 'icon',
    })
    assert.deepEqual(pos, { x: 430, y: 90 })
    Object.defineProperty(dom.window, 'scrollX', { value: 0, configurable: true })
    Object.defineProperty(dom.window, 'scrollY', { value: 0, configurable: true })
  })
})

describe('浮标（Shadow DOM）', () => {
  it('插入后宿主 + open ShadowRoot 内按钮存在', () => {
    showSelectionButton({
      x: 10,
      y: 20,
      mode: 'mini',
      triggerModeForIcon: 'click',
      showGuide: false,
      onClick: () => {},
    })
    assert.ok(buttonHost())
    assert.ok(buttonElement())
    assert.match(buttonElement()!.className, /mini-btn/)
    assert.equal(getSelectionButtonElement(), buttonElement())
  })

  it('icon 模式带 icon-btn 类并显示项目自有 Logo', () => {
    showSelectionButton({
      x: 10,
      y: 20,
      mode: 'icon',
      triggerModeForIcon: 'click',
      showGuide: false,
      onClick: () => {},
    })
    assert.match(buttonElement()!.className, /icon-btn/)
    const logo = buttonElement()!.querySelector('img.logo')
    assert.ok(logo)
    assert.match(logo!.getAttribute('src') ?? '', /icons\/icon\.svg$/)
  })

  it('mini 首次引导显示引导文案', () => {
    showSelectionButton({
      x: 10,
      y: 20,
      mode: 'mini',
      triggerModeForIcon: 'click',
      showGuide: true,
      onClick: () => {},
    })
    assert.match(buttonElement()!.textContent ?? '', /悬停小圆点翻译/)
  })

  it('click 模式点击触发 onClick', () => {
    let clicked = 0
    showSelectionButton({
      x: 10,
      y: 20,
      mode: 'mini',
      triggerModeForIcon: 'click',
      showGuide: false,
      onClick: () => {
        clicked += 1
      },
    })
    buttonElement()!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    assert.equal(clicked, 1)
  })

  it('hover 模式悬浮 200ms 后触发，mouseout 取消', async () => {
    let clicked = 0
    showSelectionButton({
      x: 10,
      y: 20,
      mode: 'icon',
      triggerModeForIcon: 'hover',
      showGuide: false,
      onClick: () => {
        clicked += 1
      },
    })
    buttonElement()!.dispatchEvent(new dom.window.MouseEvent('mouseover', { bubbles: true }))
    buttonElement()!.dispatchEvent(new dom.window.MouseEvent('mouseout', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 260))
    assert.equal(clicked, 0)
    buttonElement()!.dispatchEvent(new dom.window.MouseEvent('mouseover', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 260))
    assert.equal(clicked, 1)
  })

  it('悬浮后 200ms 内移除浮标 ⇒ 挂起的 hover 计时器被清掉，不触发 onClick', async () => {
    let clicked = 0
    showSelectionButton({
      x: 10,
      y: 20,
      mode: 'icon',
      triggerModeForIcon: 'hover',
      showGuide: false,
      onClick: () => {
        clicked += 1
      },
    })
    buttonElement()!.dispatchEvent(new dom.window.MouseEvent('mouseover', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 50))
    removeSelectionButton()
    await new Promise((r) => setTimeout(r, 260))
    assert.equal(clicked, 0, '浮标移除后不应再触发 onClick')
  })

  it('重复调用只保留一个宿主；remove 后消失', () => {
    const opts = {
      x: 0,
      y: 0,
      mode: 'mini' as const,
      triggerModeForIcon: 'click' as const,
      showGuide: false,
      onClick: () => {},
    }
    showSelectionButton(opts)
    showSelectionButton({ ...opts, x: 30 })
    assert.equal(
      document.querySelectorAll('#immersive-translate-selection-translation-button').length,
      1,
    )
    removeSelectionButton()
    assert.equal(buttonHost(), null)
  })
})

describe('弹窗（Shadow DOM）', () => {
  it('句子结果：原文卡 + 译文 + 标题栏按钮（无反馈栏）', () => {
    openSelectionModal({ record: makeRecord(), hooks: {} })
    const modal = modalElement()
    assert.ok(modal)
    assert.match(modal!.className, /selection-text-modal/)
    assert.ok(modal!.querySelector('.selection-translation-source-card'))
    assert.match(modal!.textContent ?? '', /hello world/)
    assert.match(modal!.textContent ?? '', /你好世界/)
    assert.ok(modal!.querySelector('[data-action="close"]'))
    assert.ok(modal!.querySelector('[data-action="menu-toggle"]'))
    assert.ok(modal!.querySelector('[data-action="toggle-pin"]'))
    assert.ok(modal!.querySelector('.selection-translation-resize-handle'))
    assert.equal(getSelectionModalElement(), modal)

    // 原版 v1.36.5 弹窗 DOM 层级（`KQe`）：
    // modal > [modal-title, selection-translation-content, resize-handle]
    const direct = [...modal!.children].map((child) => child.className)
    assert.match(direct[0], /immersive-translate-modal-title/)
    assert.match(direct[1], /selection-translation-content/)
    assert.match(direct[2], /selection-translation-resize-handle/)
    const content = modal!.querySelector('.selection-translation-content')!
    assert.equal(content.parentElement, modal)
    const directChild = (parent: Element, cls: string) =>
      [...parent.children].find((child) => child.classList.contains(cls)) ?? null
    const source = directChild(content, 'selection-translation-source-card')
    const body = directChild(content, 'immersive-translate-modal-body')
    assert.ok(source, '原文卡必须是 selection-translation-content 的直接子节点')
    assert.ok(body, 'modal-body 必须是 selection-translation-content 的直接子节点')
    // 双语句子模式无滚动区；底部反馈栏已按用户要求移除。
    assert.equal(
      body!.querySelector('.selection-translation-result-scroll-region'),
      null,
      '双语模式不应包滚动区',
    )
    assert.ok(body!.querySelector('.translation-result-container'))
    assert.ok(body!.querySelector('.sentences-translation .selection-translation-result-card'))
    assert.ok(
      body!.querySelector('.selection-translation-result-text > .sentences-translation-text'),
      '译文文字必须包在 sentences-translation-text 内（原版粗体排版）',
    )
    assert.equal(
      modal!.querySelectorAll('.selection-translation-card-layout').length,
      0,
      '双语模式不应加仅译文 card-layout 类',
    )
    assert.equal(body!.querySelector('.selection-translation-footer'), null, '不渲染底部反馈栏')
    assert.equal(body!.querySelectorAll('.feedback-action-icon').length, 0, '不渲染赞/踩/反馈按钮')
  })

  it('重渲染（菜单/服务下拉开合）必须保留弹窗 left/top/width/height', () => {
    openSelectionModal({ record: makeRecord(), hooks: {} })
    const modal = modalElement()!
    modal.style.left = '563px'
    modal.style.top = '143px'
    modal.style.width = '450px'
    modal.style.height = '300px'
    modal
      .querySelector<HTMLElement>('[data-action="menu-toggle"]')!
      .dispatchEvent(new MouseEvent('click', { bubbles: true }))
    assert.equal(modal.style.left, '563px', '菜单开合不得抹掉 left（否则弹窗跳到静态位置）')
    assert.equal(modal.style.top, '143px', '菜单开合不得抹掉 top')
    assert.equal(modal.style.width, '450px', '菜单开合不得抹掉 width')
    assert.equal(modal.style.height, '300px', '菜单开合不得抹掉 height')
  })

  it('单词结果：词典区（音标 + 定义 + 例句 + 上下文）', () => {
    openSelectionModal({
      record: makeRecord({
        isWord: true,
        originalText: 'hello',
        result: {
          translation: '你好',
          phonetic: '/həˈləʊ/',
          phonetic_source: 'ai',
          contexts: undefined,
          contextual_analysis: '问候语',
          definitions: [
            {
              pos: 'int.',
              meaning: '问候',
              example: { source: 'Hello there!', target: '你好呀！' },
            },
          ],
        } as never,
      }),
      hooks: {},
    })
    const modal = modalElement()!
    assert.ok(modal.querySelector('.word-dictionary'))
    // 原版单词划词不显示原文卡（原文在 `.word-original` 里），词典区与结果卡同级。
    assert.equal(modal.querySelector('.selection-translation-source-card'), null)
    const dictionary = modal.querySelector('.word-dictionary')!
    const translation = modal.querySelector('.word-translation')!
    assert.ok(translation)
    assert.equal(translation.parentElement?.className, 'translation-result-container')
    assert.equal(translation.previousElementSibling, dictionary)
    assert.equal(modal.querySelector('.selection-translation-footer'), null)
    assert.match(modal.textContent ?? '', /\/həˈləʊ\//)
    assert.match(modal.textContent ?? '', /AI/)
    assert.match(modal.textContent ?? '', /问候/)
    assert.ok(modal.querySelector('.word-example .highlight'))
    assert.match(modal.textContent ?? '', /问候语/)
  })

  it('单词结果没有音标/释义（谷歌/微软）时仍保持词典版式', () => {
    openSelectionModal({
      record: makeRecord({
        isWord: true,
        originalText: 'study',
        result: { translation: '学习', definitions: [] },
      }),
      hooks: {},
    })
    const modal = modalElement()!
    assert.equal(modal.querySelector('.selection-translation-source-card'), null)
    const dictionary = modal.querySelector('.word-dictionary')!
    assert.ok(dictionary, '无词典数据时仍保留单词抬头区')
    assert.ok(dictionary.querySelector('.word-original-text'))
    assert.match(dictionary.textContent ?? '', /study/)
    const translation = modal.querySelector('.word-translation')!
    assert.ok(translation, '单词译文应走 word-translation 卡片，而不是句子卡片')
    assert.equal(modal.querySelector('.sentences-translation'), null)
    assert.equal(translation.parentElement?.className, 'translation-result-container')
    assert.equal(translation.previousElementSibling, dictionary)
    assert.ok(translation.querySelector('.word-translation-text > span'))
    assert.equal(translation.querySelectorAll('.translation-action .icon-wrapper').length, 2)
    assert.equal(modal.querySelector('.selection-translation-footer'), null)
  })

  it('结果区不渲染赞/踩/反馈三个按钮与反馈功能', () => {
    openSelectionModal({ record: makeRecord(), hooks: {} })
    const modal = modalElement()!
    assert.equal(modal.querySelector('.selection-translation-footer'), null)
    assert.equal(modal.querySelector('.feedback-action'), null)
    assert.equal(modal.querySelectorAll('.feedback-action-icon').length, 0)
    assert.equal(modal.querySelector('[data-action^="feedback-"]'), null)
    assert.equal(modal.querySelector('.selection-translation-report-panel'), null)
    assert.equal(modal.querySelector('textarea[data-role="report-text"]'), null)
  })

  it('标题栏 logo 使用项目自有图标；禁用子菜单提示位于子菜单内', () => {
    openSelectionModal({ record: makeRecord(), hooks: {} })
    const logo = modalElement()!.querySelector('.immersive-translate-modal-title-left img.logo')
    assert.ok(logo)
    assert.match(logo!.getAttribute('src') ?? '', /icons\/icon\.svg$/)
    modalElement()!
      .querySelector<HTMLElement>('[data-action="menu-toggle"]')!
      .dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    const submenu = modalElement()!.querySelector('.immersive-translate-dropdown-submenu')!
    assert.ok(submenu)
    assert.ok(submenu.querySelector('[data-action="ban-once"]'))
    assert.ok(submenu.querySelector('[data-action="ban-site"]'))
    assert.ok(submenu.querySelector('[data-action="ban-forever"]'))
    assert.ok(submenu.querySelector('[data-action="open-options"]'))
    assert.equal(
      modalElement()!.querySelector(
        '.immersive-translate-dropdown-menu > [data-action="open-options"]',
      ),
      null,
      '「可在设置中重新开启」属于禁用子菜单，不属于主菜单',
    )
  })

  it('loading / error 结构：loading 转圈；error 可重试', () => {
    let retried = 0
    openSelectionModal({
      record: makeRecord({ structure: 'loading', result: undefined }),
      hooks: {
        onRetry: () => {
          retried += 1
        },
      },
    })
    let modal = modalElement()!
    assert.ok(modal.querySelector('.immersive-translate-loading'))
    updateSelectionRecord(1, { structure: 'error', errorMessage: '网络失败', result: undefined })
    modal = modalElement()!
    assert.ok(modal.querySelector('.immersive-translate-error'))
    assert.match(modal.textContent ?? '', /网络失败/)
    const retry = modal.querySelector<HTMLElement>('[data-action="retry"]')
    assert.ok(retry)
    retry!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    assert.equal(retried, 1)
  })

  it('自动朗读开关写入配置 hook；显示模式切换写 localStorage', () => {
    let autoRead = false
    openSelectionModal({
      record: makeRecord(),
      hooks: {
        getAutoRead: () => autoRead,
        onToggleAutoRead: (v) => {
          autoRead = v
        },
      },
    })
    const modal = modalElement()!
    modal
      .querySelector<HTMLElement>('[data-action="menu-toggle"]')!
      .dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    const toggle = modal.querySelector<HTMLElement>('[data-action="toggle-auto-read"]')
    assert.ok(toggle)
    toggle!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    assert.equal(autoRead, true)

    modalElement()!
      .querySelector<HTMLElement>('[data-action="menu-toggle"]')!
      .dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    modalElement()!
      .querySelector<HTMLElement>('[data-action="toggle-display-mode"]')!
      .dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    assert.equal(
      dom.window.localStorage.getItem('selectionTranslation:sentenceDisplayMode:v1'),
      'translation_only',
    )
  })

  it('复制按钮点击后 tooltip 在 2 秒内显示「已复制」（原版 mg）', () => {
    const hooks = { services: [] }
    openSelectionModal({ record: makeRecord(), hooks })
    const copy = modalElement()!.querySelector<HTMLElement>('[data-action="copy-target"]')!
    assert.equal(copy.title, '复制')
    copy.click()
    assert.equal(copy.title, '已复制')
    removeSelectionModal()
  })

  it('禁用子菜单回调 once / site / forever', () => {
    let once = 0
    let site = 0
    let forever = 0
    openSelectionModal({
      record: makeRecord(),
      hooks: {
        onBanOnce: () => {
          once += 1
        },
        onBanSite: () => {
          site += 1
        },
        onBanForever: () => {
          forever += 1
        },
      },
    })
    modalElement()!
      .querySelector<HTMLElement>('[data-action="menu-toggle"]')!
      .dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    modalElement()!
      .querySelector<HTMLElement>('[data-action="ban-toggle"]')!
      .dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    modalElement()!
      .querySelector<HTMLElement>('[data-action="ban-once"]')!
      .dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    assert.equal(once, 1)

    openSelectionModal({
      record: makeRecord({ id: 2 }),
      hooks: {
        onBanSite: () => {
          site += 1
        },
        onBanForever: () => {
          forever += 1
        },
      },
    })
    modalElement()!
      .querySelector<HTMLElement>('[data-action="menu-toggle"]')!
      .dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    modalElement()!
      .querySelector<HTMLElement>('[data-action="ban-toggle"]')!
      .dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    modalElement()!
      .querySelector<HTMLElement>('[data-action="ban-site"]')!
      .dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    assert.equal(site, 1)

    openSelectionModal({
      record: makeRecord({ id: 3 }),
      hooks: {
        onBanForever: () => {
          forever += 1
        },
      },
    })
    modalElement()!
      .querySelector<HTMLElement>('[data-action="menu-toggle"]')!
      .dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    modalElement()!
      .querySelector<HTMLElement>('[data-action="ban-toggle"]')!
      .dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    modalElement()!
      .querySelector<HTMLElement>('[data-action="ban-forever"]')!
      .dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    assert.equal(forever, 1)
  })

  it('历史分页：追加第二条记录后标题栏出现分页并能切换', () => {
    openSelectionModal({
      record: makeRecord({ id: 1, originalText: 'first', result: { translation: '第一' } }),
      hooks: {},
    })
    appendSelectionRecord(
      makeRecord({ id: 2, originalText: 'second', result: { translation: '第二' } }),
      { hooks: {} },
    )
    const modal = modalElement()!
    assert.match(modal.textContent ?? '', /第二/)
    const pagination = modal.querySelector('.selection-history-pagination')
    assert.ok(pagination)
    const prev = modal.querySelector<HTMLElement>('[data-action="history-prev"]')
    assert.ok(prev)
    prev!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    assert.match(modalElement()!.textContent ?? '', /第一/)
  })

  it('服务下拉：切换服务回调 onServiceChange', () => {
    let changed: string | null = null
    openSelectionModal({
      record: makeRecord({ service: 'google' }),
      hooks: {
        services: [
          { id: 'google', name: 'Google', group: 'free' },
          { id: 'openai', name: 'OpenAI', group: 'pro' },
        ],
        onServiceChange: (_record, id) => {
          changed = id
        },
      },
    })
    modalElement()!
      .querySelector<HTMLElement>('[data-action="service-toggle"]')!
      .dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    const item = modalElement()!.querySelector<HTMLElement>('[data-service-id="openai"]')
    assert.ok(item)
    item!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    assert.equal(changed, 'openai')
  })

  it('close 按钮 / Escape 关闭；pinned 时 Escape 不关闭', () => {
    let closed = 0
    openSelectionModal({
      record: makeRecord(),
      hooks: {
        onClose: () => {
          closed += 1
        },
      },
    })
    modalElement()!
      .querySelector<HTMLElement>('[data-action="close"]')!
      .dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    assert.equal(closed, 1)
    assert.equal(modalHost(), null)

    openSelectionModal({ record: makeRecord({ id: 4 }), hooks: {} })
    modalElement()!
      .querySelector<HTMLElement>('[data-action="toggle-pin"]')!
      .dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    document.dispatchEvent(
      new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
    assert.ok(modalHost())
    // 原版 close 按钮 `wg` 显式重置全局 pinned（否则后续弹窗会残留固定态）。
    modalElement()!
      .querySelector<HTMLElement>('[data-action="close"]')!
      .dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    assert.equal(modalHost(), null)
    openSelectionModal({ record: makeRecord({ id: 5 }), hooks: {} })
    document.dispatchEvent(
      new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
    assert.equal(modalHost(), null)
  })

  it('服务下拉按 free/pro/custom 分组、图标/aria-current，底部有默认模型入口', () => {
    let openedOptions = 0
    openSelectionModal({
      record: makeRecord({ service: 'google' }),
      hooks: {
        services: [
          { id: 'google', name: 'Google', group: 'free', isAI: false },
          { id: 'openai', name: 'OpenAI', group: 'pro', isAI: true },
          { id: 'my-gw', name: 'My Gateway', group: 'custom', isAI: true },
        ],
        onOpenOptions: () => {
          openedOptions += 1
        },
      },
    })
    const modal = modalElement()!
    const trigger = modal.querySelector<HTMLElement>('[data-action="service-toggle"]')!
    assert.equal(trigger.tagName, 'BUTTON')
    assert.equal(trigger.getAttribute('aria-expanded'), 'false')
    trigger.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    const openedTrigger = modalElement()!.querySelector<HTMLElement>(
      '[data-action="service-toggle"]',
    )!
    assert.equal(openedTrigger.getAttribute('aria-expanded'), 'true')
    const menu = modalElement()!.querySelector<HTMLElement>(
      '.immersive-translate-service-dropdown-menu',
    )!
    assert.match(menu.className, /has-footer/)
    const groupNames = Array.from(menu.querySelectorAll('.group-name')).map((el) => el.textContent)
    assert.deepEqual(groupNames, ['免费服务', 'AI 模型服务', '自定义服务'])
    const items = Array.from(menu.querySelectorAll<HTMLElement>('.service-item'))
    assert.equal(items.length, 3)
    assert.equal(items[0]!.tagName, 'BUTTON')
    assert.equal(items[0]!.getAttribute('aria-current'), 'true')
    assert.ok(items[0]!.querySelector('img.service-icon'))
    const footer = menu.querySelector<HTMLElement>('[data-action="open-default-model"]')
    assert.ok(footer)
    footer!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    assert.equal(openedOptions, 1)
  })

  it('翻译进行中：外部点击不关闭、历史分页被禁用', () => {
    let busy = true
    let closed = 0
    openSelectionModal({
      record: makeRecord({ id: 1, originalText: 'first', result: { translation: '第一' } }),
      hooks: {
        isBusy: () => busy,
        onClose: () => {
          closed += 1
        },
      },
    })
    appendSelectionRecord(
      makeRecord({ id: 2, originalText: 'second', result: { translation: '第二' } }),
      { hooks: {} },
    )
    const modal = modalElement()!
    modal
      .querySelector<HTMLElement>('[data-action="history-prev"]')!
      .dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    assert.match(modalElement()!.textContent ?? '', /第二/)
    document.body.dispatchEvent(new dom.window.MouseEvent('mousedown', { bubbles: true }))
    assert.equal(closed, 0)
    assert.ok(modalHost())
    busy = false
    document.body.dispatchEvent(new dom.window.MouseEvent('mousedown', { bubbles: true }))
    assert.equal(closed, 1)
    assert.equal(modalHost(), null)
  })

  it('源恢复：先显示 loading，AI 返回后原文卡显示恢复原文，复制/朗读用恢复文本', async () => {
    let resolveSource!: (value: string | undefined) => void
    const spoken: string[] = []
    const copied: string[] = []
    openSelectionModal({
      record: makeRecord({
        id: 8,
        originalText: '世界纪录',
        structure: 'result',
        result: { translation: '世界纪录' },
        displayOnlyTarget: true,
        sourceRecovery: {
          contextText: 'The athletes broke the world records.',
          resolveSource: () =>
            new Promise<string | undefined>((resolve) => {
              resolveSource = resolve
            }),
        },
      }),
      hooks: {
        services: [{ id: 'openai', name: 'OpenAI', group: 'pro', isAI: true }],
        onSpeak: (text) => {
          spoken.push(text)
        },
        onCopy: (text) => {
          copied.push(text)
        },
      },
    })
    assert.ok(
      modalElement()!.querySelector(
        '.selection-translation-source-card .immersive-translate-loading',
      ),
    )
    resolveSource('world records')
    await new Promise((resolve) => setTimeout(resolve, 0))
    assert.match(modalElement()!.textContent ?? '', /world records/)
    const modal = modalElement()!
    modal
      .querySelector<HTMLElement>('[data-action="copy-source"]')!
      .dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    modal
      .querySelector<HTMLElement>('[data-action="speak-source"]')!
      .dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    assert.deepEqual(copied, ['world records'])
    assert.deepEqual(spoken, ['world records'])
  })

  it('源恢复失败：通知 onSourceRecoveryFailure 回退普通翻译', async () => {
    let failedRecord: SelectionRecord | null = null
    openSelectionModal({
      record: makeRecord({
        id: 9,
        originalText: '世界纪录',
        structure: 'result',
        result: { translation: '世界纪录' },
        displayOnlyTarget: true,
        sourceRecovery: {
          contextText: 'The athletes broke the world records.',
          resolveSource: async () => undefined,
        },
      }),
      hooks: {
        onSourceRecoveryFailure: (record) => {
          failedRecord = record
        },
      },
    })
    await new Promise((resolve) => setTimeout(resolve, 0))
    assert.ok(failedRecord)
    assert.equal((failedRecord as SelectionRecord | null)?.id, 9)
  })

  it('removeSelectionModal 之后宿主消失', () => {
    openSelectionModal({ record: makeRecord(), hooks: {} })
    removeSelectionModal()
    assert.equal(modalHost(), null)
  })
})
