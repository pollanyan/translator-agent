/**
 * 页面内快捷键命令的 toggle 语义（v1.36.5 原版 `content_main.js`）。
 *
 * 此前 `runRecordedShortcut()` 把所有整页类命令都转成 background 的
 * `translate:page` ⇒ 已翻译页面再按一次只会重新翻译，永远无法还原
 * （原版 `toggleTranslatePage` / `nXe` / `X$e` / `rXe` 都是 toggle）。
 *
 * 本文件用真实 content 入口 + jsdom 驱动 `shortcut:command` 与录制键 keydown。
 */

import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, it } from 'node:test'

import { DEFAULT_BATCH_LIMITS } from '../../src/shared/batching.ts'
import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import { flush, installChromeMock, installDom, type Installed, type MockState } from './mock-env.ts'

const PAGE_HTML = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>Original page title</title></head>
  <body>
    <main>
      <article>
        <h1>Shortcut heading</h1>
        <p>This is the first paragraph with enough words to be translated.</p>
        <p>Here is another paragraph that should also go through the pipeline.</p>
      </article>
    </main>
  </body>
</html>`

let installed: Installed
let dom: ReturnType<typeof installDom>
let state: MockState
let settings = parseUserSettings({ targetLanguage: 'zh-CN' }).settings
let translateCalls = 0
let configSetCalls = 0
let failTranslation = false
const translateServices: string[] = []
const statuses: Array<{ translated: boolean; translatedCount: number }> = []

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  switch (msg.type) {
    case 'config:get':
      return {
        ok: true,
        data: { value: settings, rich: null, batch: DEFAULT_BATCH_LIMITS, ruleIds: [] },
      }
    case 'config:set':
      configSetCalls++
      return { ok: true, data: null }
    case 'translate:with-service': {
      translateCalls++
      translateServices.push(String(msg.payload?.service ?? ''))
      if (failTranslation) return { ok: false, error: { code: 'x', message: '服务异常' } }
      const texts = (msg.payload?.texts as string[]) ?? []
      return { ok: true, data: { text: texts.map((t) => `译:${t}`), serviceIds: ['bing'] } }
    }
    case 'status:changed':
      statuses.push({
        translated: msg.payload?.translated === true,
        translatedCount: Number(msg.payload?.translatedCount ?? 0),
      })
      return { ok: true, data: null }
    case 'shortcut:recorded': {
      // 单测没有真实 background：把广播回执还原成主帧 `shortcut:command` /
      // `shortcut:service`。
      const listener = state.messageListeners[0]
      if (listener) {
        const serviceId = msg.payload?.serviceId
        listener(
          serviceId
            ? { type: 'shortcut:service', payload: { serviceId } }
            : { type: 'shortcut:command', payload: { command: msg.payload?.command } },
          {},
          () => {},
        )
      }
      return { ok: true, data: { broadcast: true } }
    }
    case 'detect:language':
      return {
        ok: true,
        data: {
          results: ((msg.payload?.texts as string[]) ?? []).map((text) => ({ text, lang: 'en' })),
        },
      }
    default:
      return { ok: true, data: {} }
  }
}

/** 轮询等待条件成立（内容脚本里有真实 setTimeout 的观察器等待）。 */
async function waitFor(predicate: () => boolean, label: string, timeoutMs = 2500): Promise<void> {
  const startedAt = Date.now()
  while (Date.now() - startedAt < timeoutMs) {
    if (predicate()) return
    await new Promise<void>((resolve) => setTimeout(resolve, 20))
    await flush(2)
  }
  assert.fail(`${label} 超时`)
}

async function waitForStatus(translated: boolean, timeoutMs = 2500): Promise<void> {
  await waitFor(
    () => statuses.at(-1)?.translated === translated,
    `status translated=${translated}（最后=${JSON.stringify(statuses.at(-1))}）`,
    timeoutMs,
  )
}

/** 让 jsdom 的 IntersectionObserver 立即报告「进入视口」（默认桩不回调）。 */
class VisibleIntersectionObserver {
  private readonly callback: IntersectionObserverCallback

  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback
  }

  observe(target: Element): void {
    queueMicrotask(() => {
      this.callback(
        [{ target, isIntersecting: true, intersectionRatio: 1 } as IntersectionObserverEntry],
        this as unknown as IntersectionObserver,
      )
    })
  }

  unobserve(): void {}
  disconnect(): void {}
  takeRecords(): IntersectionObserverEntry[] {
    return []
  }
}

const realSetTimeout = globalThis.setTimeout.bind(globalThis)
/** 把内容脚本的 500ms 观察器等待缩短到 5ms（其它短延时保持原值）。 */
const fastSetTimeout: typeof setTimeout = ((
  handler: TimerHandler,
  timeout?: number,
  ...args: unknown[]
) =>
  realSetTimeout(
    handler as (...a: unknown[]) => void,
    typeof timeout === 'number' && timeout >= 300 ? 5 : timeout,
    ...args,
  )) as unknown as typeof setTimeout

before(async () => {
  settings = parseUserSettings({
    targetLanguage: 'zh-CN',
    shortcuts: {
      toggleTranslateTheWholePage: 'Alt+Shift+Y',
      toggleTranslateTheMainPage: 'Alt+Shift+U',
      toggleTranslateToThePageEndImmediately: 'Alt+Shift+E',
      toggleOnlyTransation: 'Alt+Shift+O',
      toggleTranslationMask: 'Alt+Shift+M',
      toggleMouseHoverTranslateDirectly: 'Alt+Shift+H',
    },
    translationServiceShortcutItems: [
      { serviceId: 'google', shortcut: 'Alt+Shift+G' },
      { serviceId: 'bing', shortcut: 'Alt+Shift+B' },
    ],
  }).settings
  installed = installChromeMock({ sendMessage: respond })
  state = installed.state
  dom = installDom(PAGE_HTML)
  ;(globalThis as Record<string, unknown>).IntersectionObserver = VisibleIntersectionObserver
  ;(globalThis as Record<string, unknown>).setTimeout = fastSetTimeout
  await import('../../src/content/index.ts')
  await flush(8)
})

after(async () => {
  dispatch({ type: 'translate:cancel', payload: {} })
  await new Promise<void>((resolve) => realSetTimeout(resolve, 30))
  await flush(20)
  ;(globalThis as Record<string, unknown>).setTimeout = realSetTimeout
  dom.restore()
  installed.restore()
})

function dispatch(message: unknown): boolean | void {
  const listener = state.messageListeners[0]
  if (!listener) throw new Error('content 未注册 onMessage 监听器')
  return listener(message, {}, () => {})
}

beforeEach(async () => {
  // 重置到 Original 态（取消可能因本就未翻译而不再上报状态）
  dispatch({ type: 'translate:cancel', payload: {} })
  await flush(20)
  translateCalls = 0
  configSetCalls = 0
  failTranslation = false
  translateServices.length = 0
  statuses.length = 0
  document.getElementById('imt-toast')?.remove()
})

describe('快捷键命令 toggle 语义', () => {
  it('toggleTranslateTheWholePage：首次翻译，再按一次还原原文', async () => {
    dispatch({ type: 'shortcut:command', payload: { command: 'toggleTranslateTheWholePage' } })
    await waitForStatus(true)
    assert.ok(translateCalls >= 1, '首次应按整页开翻')
    assert.ok(document.querySelectorAll('[class*="target-wrapper"]').length > 0)

    const callsAfterFirst = translateCalls
    dispatch({ type: 'shortcut:command', payload: { command: 'toggleTranslateTheWholePage' } })
    await waitForStatus(false)
    assert.equal(translateCalls, callsAfterFirst, '再按不应重新翻译')
    assert.equal(document.querySelectorAll('[class*="target-wrapper"]').length, 0)
  })

  it('toggleTranslateTheMainPage：已翻译且范围不同 ⇒ 切到 main 重译；已是 main 再按 ⇒ 还原', async () => {
    dispatch({ type: 'shortcut:command', payload: { command: 'toggleTranslateTheWholePage' } })
    await waitForStatus(true)
    await waitFor(
      () => document.querySelectorAll('[class*="target-wrapper"]').length > 0,
      '首次应落译文',
    )
    const beforeSwitch = translateCalls

    // 当前是 body 范围的已翻译态 ⇒ 按 main 应重译（不还原）
    dispatch({ type: 'shortcut:command', payload: { command: 'toggleTranslateTheMainPage' } })
    await waitFor(() => translateCalls > beforeSwitch, '范围不同应重译')
    assert.equal(statuses.at(-1)?.translated, true, '重译后仍是 Translated')

    // 当前已是 main ⇒ 再按应还原
    const afterSwitch = translateCalls
    dispatch({ type: 'shortcut:command', payload: { command: 'toggleTranslateTheMainPage' } })
    await waitForStatus(false)
    assert.equal(translateCalls, afterSwitch, '范围相同再按不应重译')
    assert.equal(document.querySelectorAll('[class*="target-wrapper"]').length, 0)
  })

  it('toggleTranslateToThePageEndImmediately：首次立即翻译，再按还原', async () => {
    dispatch({
      type: 'shortcut:command',
      payload: { command: 'toggleTranslateToThePageEndImmediately' },
    })
    await waitForStatus(true)
    assert.ok(translateCalls >= 1)
    assert.ok(
      document.querySelectorAll('[class*="target-wrapper"]').length > 0,
      '立即翻译应同步落译文',
    )

    const callsAfterFirst = translateCalls
    dispatch({
      type: 'shortcut:command',
      payload: { command: 'toggleTranslateToThePageEndImmediately' },
    })
    await waitForStatus(false)
    assert.equal(translateCalls, callsAfterFirst)
    assert.equal(document.querySelectorAll('[class*="target-wrapper"]').length, 0)
  })

  it('toggleTranslatePage：首次翻译，再按还原', async () => {
    dispatch({ type: 'shortcut:command', payload: { command: 'toggleTranslatePage' } })
    await waitForStatus(true)
    assert.ok(translateCalls >= 1)

    const callsAfterFirst = translateCalls
    // 原版 `W$e` 有 100ms 防抖：等过防抖窗口再按第二次
    await new Promise<void>((resolve) => realSetTimeout(resolve, 120))
    dispatch({ type: 'shortcut:command', payload: { command: 'toggleTranslatePage' } })
    await waitForStatus(false)
    assert.equal(translateCalls, callsAfterFirst)
    assert.equal(document.querySelectorAll('[class*="target-wrapper"]').length, 0)
  })

  it('页面内录制的快捷键（config.shortcuts）keydown 命中并执行命令', async () => {
    const event = new KeyboardEvent('keydown', {
      key: 'Y',
      code: 'KeyY',
      altKey: true,
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    })
    document.dispatchEvent(event)
    await waitForStatus(true)
    assert.equal(event.defaultPrevented, true, '命中录制快捷键应 preventDefault')
    assert.ok(translateCalls >= 1, 'keydown 应触发整页翻译')

    const callsAfterFirst = translateCalls
    document.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Y',
        code: 'KeyY',
        altKey: true,
        shiftKey: true,
        bubbles: true,
        cancelable: true,
      }),
    )
    await waitForStatus(false)
    assert.equal(translateCalls, callsAfterFirst)
    assert.equal(document.querySelectorAll('[class*="target-wrapper"]').length, 0)
  })

  it('录制值等于 manifest 默认键且浏览器绑定已清空时仍由内容 keydown 响应', async () => {
    const previous = settings.shortcuts
    settings.shortcuts = {
      ...previous,
      toggleTranslateToThePageEndImmediately: 'Alt+E',
    }
    try {
      const event = new KeyboardEvent('keydown', {
        key: 'e',
        code: 'KeyE',
        altKey: true,
        bubbles: true,
        cancelable: true,
      })
      document.dispatchEvent(event)
      await waitForStatus(true)
      assert.equal(event.defaultPrevented, true, '命中录制快捷键应 preventDefault')
      assert.ok(translateCalls >= 1, '应按 manifest 默认键触发立即翻译')
    } finally {
      settings.shortcuts = previous
    }
  })

  it('toggleOnlyTransation：仅本页切换模式，不写用户配置', async () => {
    dispatch({ type: 'shortcut:command', payload: { command: 'toggleOnlyTransation' } })
    await waitForStatus(true)
    assert.equal(configSetCalls, 0, '不应写配置')
    assert.equal(settings.translationMode, 'dual', '配置模式保持原值')
    assert.equal(
      document.documentElement.getAttribute('imt-state'),
      'translation',
      '本页应切到仅译文',
    )

    dispatch({ type: 'shortcut:command', payload: { command: 'toggleOnlyTransation' } })
    await waitFor(
      () => document.documentElement.getAttribute('imt-state') === 'dual',
      '再按应切回双语',
    )
    assert.equal(configSetCalls, 0)
    assert.equal(settings.translationMode, 'dual')
  })

  it('toggleTranslationMask：未译页只切本页主题，不写用户配置', async () => {
    dispatch({ type: 'shortcut:command', payload: { command: 'toggleTranslationMask' } })
    await waitForStatus(true)
    await waitFor(
      () => document.querySelector('[class*="theme-mask"]') !== null,
      '应按蒙层主题渲染译文',
    )
    assert.equal(configSetCalls, 0, '不应写配置')
    assert.equal(settings.generalRule.translationTheme, 'none', '配置主题保持原值')

    dispatch({ type: 'shortcut:command', payload: { command: 'toggleTranslationMask' } })
    await waitFor(
      () =>
        document.body.getAttribute('data-immersive-translate-root-translation-theme') === 'none',
      '再按应把根主题置为 none',
    )
    assert.equal(configSetCalls, 0)
  })

  it('Shadow DOM 输入框内按键不触发快捷键（composedPath 判定）', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const shadow = host.attachShadow({ mode: 'open' })
    const input = document.createElement('input')
    shadow.appendChild(input)

    const inShadow = new KeyboardEvent('keydown', {
      key: 'Y',
      code: 'KeyY',
      altKey: true,
      shiftKey: true,
      bubbles: true,
      cancelable: true,
      composed: true,
    })
    input.dispatchEvent(inShadow)
    await flush(20)
    assert.equal(inShadow.defaultPrevented, false, '输入框内不应被快捷键拦截')
    assert.equal(statuses.length, 0, '输入框内不应触发翻译')
    host.remove()

    // 普通页面按键仍应触发
    const event = new KeyboardEvent('keydown', {
      key: 'Y',
      code: 'KeyY',
      altKey: true,
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    })
    document.dispatchEvent(event)
    await waitForStatus(true)
    assert.equal(event.defaultPrevented, true)
  })

  it('repeat / composing / 普通输入框按键不触发（且不 preventDefault）', async () => {
    const makeEvent = (init: KeyboardEventInit = {}) =>
      new KeyboardEvent('keydown', {
        key: 'Y',
        code: 'KeyY',
        altKey: true,
        shiftKey: true,
        bubbles: true,
        cancelable: true,
        ...init,
      })
    const repeatEvent = makeEvent()
    Object.defineProperty(repeatEvent, 'repeat', { value: true })
    document.dispatchEvent(repeatEvent)
    const composingEvent = makeEvent()
    Object.defineProperty(composingEvent, 'isComposing', { value: true })
    document.dispatchEvent(composingEvent)
    const input = document.createElement('input')
    document.body.appendChild(input)
    const inputEvent = makeEvent({ composed: true })
    input.dispatchEvent(inputEvent)
    input.remove()
    const modifierOnly = new KeyboardEvent('keydown', {
      key: 'Alt',
      code: 'AltLeft',
      altKey: true,
      bubbles: true,
      cancelable: true,
    })
    document.dispatchEvent(modifierOnly)
    await flush(20)
    assert.equal(repeatEvent.defaultPrevented, false)
    assert.equal(composingEvent.defaultPrevented, false)
    assert.equal(inputEvent.defaultPrevented, false, '普通输入框内按键不应被拦截')
    assert.equal(modifierOnly.defaultPrevented, false, '仅修饰键不应触发')
    assert.equal(statuses.length, 0, '以上按键都不应触发翻译')

    // 普通页面按键仍应正常触发（确认监听器未被上述事件破坏）
    const normal = makeEvent()
    document.dispatchEvent(normal)
    await waitForStatus(true)
    assert.equal(normal.defaultPrevented, true)
  })

  it('指定翻译服务快捷键：按指定服务翻译 / 同服务再按还原 / 换服务重译', async () => {
    const pressService = (key: string, code: string) =>
      document.dispatchEvent(
        new KeyboardEvent('keydown', {
          key,
          code,
          altKey: true,
          shiftKey: true,
          bubbles: true,
          cancelable: true,
        }),
      )
    pressService('g', 'KeyG')
    await waitForStatus(true)
    assert.equal(translateServices.at(-1), 'google', '应按快捷键绑定的 google 服务翻译')

    const callsAfterFirst = translateCalls
    pressService('g', 'KeyG')
    await waitForStatus(false)
    assert.equal(translateCalls, callsAfterFirst, '同服务再按不应重新翻译')
    assert.equal(document.querySelectorAll('[class*="target-wrapper"]').length, 0)

    pressService('g', 'KeyG')
    await waitForStatus(true)
    const callsBeforeSwitch = translateCalls
    pressService('b', 'KeyB')
    await waitFor(
      () => translateServices.at(-1) === 'bing' && translateCalls > callsBeforeSwitch,
      '已译页按另一服务快捷键应换服务重译',
    )
    assert.equal(statuses.at(-1)?.translated, true, '换服务后仍为已翻译')

    pressService('b', 'KeyB')
    await waitForStatus(false)
  })

  it('指定翻译服务快捷键切换时弹出「正在使用 {service} 翻译当前页面」', async () => {
    const previous = (settings as unknown as { translationServices?: unknown }).translationServices
    ;(settings as unknown as { translationServices?: unknown }).translationServices = {
      google: { name: '谷歌翻译' },
      bing: { name: '必应翻译' },
    }
    try {
      dispatch({ type: 'shortcut:service', payload: { serviceId: 'google' } })
      await waitForStatus(true)
      assert.equal(
        document.getElementById('imt-toast')?.textContent,
        '正在使用 谷歌翻译 翻译当前页面',
      )
    } finally {
      ;(settings as unknown as { translationServices?: unknown }).translationServices = previous
    }
  })

  it('全部失败（Error 状态）时蒙层快捷键不动作（原版 tF 只处理 Original/Translated）', async () => {
    failTranslation = true
    dispatch({ type: 'shortcut:command', payload: { command: 'toggleTranslateTheWholePage' } })
    await waitFor(() => translateCalls >= 1, '应发出翻译请求')
    await waitFor(
      () => document.querySelector('.immersive-translate-error') !== null,
      '失败应挂内联错误',
    )
    const callsAfterError = translateCalls
    dispatch({ type: 'shortcut:command', payload: { command: 'toggleTranslationMask' } })
    await flush(20)
    assert.equal(translateCalls, callsAfterError, 'Error 状态不应重新翻译')
    assert.equal(document.querySelector('[class*="theme-mask"]'), null, '不应切换蒙层主题')
  })

  it('录制快捷键按 config.shortcuts 插入顺序匹配（原版 KKe）', async () => {
    const previous = settings.shortcuts
    try {
      // 同一个按键映射两条命令：对象里先出现的命令胜出。
      settings.shortcuts = {
        toggleMouseHoverTranslateDirectly: 'Alt+Shift+Y',
        toggleTranslateTheWholePage: 'Alt+Shift+Y',
      } as unknown as typeof settings.shortcuts
      const first = new KeyboardEvent('keydown', {
        key: 'Y',
        code: 'KeyY',
        altKey: true,
        shiftKey: true,
        bubbles: true,
        cancelable: true,
      })
      document.dispatchEvent(first)
      await flush(20)
      assert.equal(translateCalls, 0, '排在前面的悬停命令应胜出，不触发整页翻译')

      settings.shortcuts = {
        toggleTranslateTheWholePage: 'Alt+Shift+Y',
        toggleMouseHoverTranslateDirectly: 'Alt+Shift+Y',
      } as unknown as typeof settings.shortcuts
      const second = new KeyboardEvent('keydown', {
        key: 'Y',
        code: 'KeyY',
        altKey: true,
        shiftKey: true,
        bubbles: true,
        cancelable: true,
      })
      document.dispatchEvent(second)
      await waitForStatus(true)
      assert.ok(translateCalls >= 1, '调换顺序后整页命令应胜出')
    } finally {
      settings.shortcuts = previous
    }
  })

  it('未知命令不改变页面状态', async () => {
    dispatch({ type: 'shortcut:command', payload: { command: 'someUnknownCommand' } })
    await flush(10)
    assert.equal(translateCalls, 0)
    assert.equal(statuses.length, 0)
  })
})
