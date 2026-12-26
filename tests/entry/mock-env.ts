/**
 * MV3 入口单测桩（chrome.* + jsdom DOM）。
 *
 * 背景：`src/background/index.ts`、`src/content/index.ts`、`src/ui/*\/index.ts`
 * 是立即执行的浏览器入口，单测环境下没有 chrome 全局，也无法被 import。
 * 这组桩让入口在 node:test 中可加载，并把注册的监听器暴露出来，
 * 从而能用**真实消息/点击事件**驱动分支，而不是只做「import 一下」的假覆盖。
 *
 * 约定：必须在 `await import('.../index.ts')` **之前**调用 `installChromeMock()`；
 * 每个测试文件是独立进程，模块缓存不会跨文件串扰。
 */

import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'

export type RuntimeListener = (
  raw: unknown,
  sender: unknown,
  sendResponse: (response: unknown) => void,
) => boolean | void

export interface MockState {
  messageListeners: RuntimeListener[]
  commandListeners: ((command: string) => void)[]
  menuClickedListeners: ((info: {
    menuItemId: string | number
    selectionText?: string
    editable?: boolean
    srcUrl?: string
  }) => void)[]
  /** `tabs.onActivated` 注册的监听器（用于测标签页切换时清空选区菜单标题）。 */
  tabActivatedListeners: ((activeInfo: { tabId: number; windowId?: number }) => void)[]
  createdMenus: Record<string, unknown>[]
  /** `action.setIcon()` 调用记录（翻译态图标 / ✅ 角标）。 */
  iconCalls: { tabId?: number; path?: Record<string, string> }[]
  /** `contextMenus.update()` 调用记录（菜单标题动态翻转）。 */
  menuUpdates: { id: string | number; props: Record<string, unknown> }[]
  tabMessages: { tabId: number; message: unknown; options?: { frameId?: number } }[]
  /** `tabs.create()` 调用记录（打开设置深链等）。 */
  createdTabs: { url?: string }[]
  runtimeMessages: unknown[]
  storageData: Record<string, unknown>
  openOptionsPageCalls: number
  fetchUrls: string[]
  /** 完整 fetch 调用（url + init），供集成测试断言请求头 / 请求体。 */
  fetchCalls: { url: string; init?: RequestInit }[]
  tabs: { id: number; url?: string }[]
  /** `chrome.commands.getAll()` 的返回映射（命令 id → 浏览器实际绑定键）。 */
  commandShortcuts: Record<string, string>
  /** `chrome.declarativeNetRequest.updateDynamicRules()` 的调用记录（请求头规则）。 */
  dnrRuleUpdates: {
    removeRuleIds?: number[]
    addRules?: { condition?: { urlFilter?: string } }[]
  }[]
  /** 当前生效的 DNR 规则（按真实 updateDynamicRules 语义累积/替换）。 */
  dnrRules: { id: number; condition?: { urlFilter?: string } }[]
}

export interface MockOptions {
  /** `chrome.runtime.sendMessage` 的返回值（可为 Promise）。 */
  sendMessage?: (message: unknown) => unknown
  /** `chrome.tabs.sendMessage` 的返回值；抛错可模拟内容脚本不可达。 */
  tabsSendMessage?: (tabId: number, message: unknown, sendOptions?: { frameId?: number }) => unknown
  /** `chrome.i18n.detectLanguage` 的返回值。 */
  detectLanguage?: (text: string) => unknown
  /** `chrome.runtime.getURL('site-rules.json')` 返回的规则数组。 */
  siteRules?: unknown[]
  /** 初始 storage.local 内容。 */
  storage?: Record<string, unknown>
  /** 当前活动标签页。 */
  tabs?: { id: number; url?: string }[]
  /** `chrome.i18n.getMessage` 返回值；默认从 zh_CN 文案表读取中文（模拟中文浏览器）。 */
  getMessage?: (key: string) => string
  /** 自定义非 site-rules.json 请求的 fetch 响应（可为 Response 或任意 JSON 值）。 */
  fetchImpl?: (url: string, init?: RequestInit) => unknown
}

export interface Installed {
  state: MockState
  restore: () => void
}

const DEFAULT_TABS = [{ id: 7, url: 'https://example.com/page' }]

/**
 * 单测默认按中文浏览器环境运行（2026-11-13 UI i18n 改造）：
 * popup/options 的文案已改为 `chrome.i18n.getMessage`，桩若返回空串，
 * 动态文案会退化成 `ui_xxxx` 键名，既有中文断言会全线失效。
 * 这里直接读 zh_CN 文案表，让默认行为等同改造前；需要验证英文时
 * 通过 `MockOptions.getMessage` 覆盖即可。
 */
const DEFAULT_MESSAGES = JSON.parse(
  readFileSync(new URL('../../public/_locales/zh_CN/messages.json', import.meta.url), 'utf8'),
) as Record<string, { message: string }>

/** 把若干 key 归一化成 storage.get 的返回对象。 */
function pickStorage(data: Record<string, unknown>, keys: unknown): Record<string, unknown> {
  if (keys === null || keys === undefined) return { ...data }
  if (typeof keys === 'string') return { [keys]: data[keys] }
  if (Array.isArray(keys)) {
    const out: Record<string, unknown> = {}
    for (const key of keys) out[String(key)] = data[String(key)]
    return out
  }
  if (typeof keys === 'object') {
    const defaults = keys as Record<string, unknown>
    const out: Record<string, unknown> = {}
    for (const [key, fallback] of Object.entries(defaults)) {
      out[key] = data[key] ?? fallback
    }
    return out
  }
  return { ...data }
}

/**
 * 安装 chrome 全局与 fetch 桩。返回 state 供断言，restore 用于清理。
 */
export function installChromeMock(options: MockOptions = {}): Installed {
  const state: MockState = {
    messageListeners: [],
    commandListeners: [],
    menuClickedListeners: [],
    tabActivatedListeners: [],
    createdMenus: [],
    iconCalls: [],
    menuUpdates: [],
    tabMessages: [],
    createdTabs: [],
    runtimeMessages: [],
    storageData: { ...(options.storage ?? {}) },
    openOptionsPageCalls: 0,
    fetchUrls: [],
    /** 完整 fetch 调用（url + init），供集成测试断言请求头 / 请求体。 */
    fetchCalls: [] as { url: string; init?: RequestInit }[],
    tabs: (options.tabs ?? DEFAULT_TABS).map((tab) => ({ ...tab })),
    commandShortcuts: {},
    dnrRuleUpdates: [],
    dnrRules: [],
  }

  const hadChrome = 'chrome' in globalThis
  const previousChrome = (globalThis as Record<string, unknown>).chrome
  const previousFetch = globalThis.fetch

  const storageArea = {
    get: async (keys: unknown) => pickStorage(state.storageData, keys),
    set: async (items: Record<string, unknown>) => {
      Object.assign(state.storageData, items)
    },
    remove: async (keys: string | string[]) => {
      for (const key of Array.isArray(keys) ? keys : [keys]) delete state.storageData[key]
    },
    clear: async () => {
      state.storageData = {}
    },
  }

  const chromeMock = {
    runtime: {
      id: 'translator-agent-test',
      getURL: (path: string) => `chrome-extension://test/${path}`,
      // 2026-11-14：popup / 右键菜单要读 manifest 的 `commands` 拿默认快捷键
      // （原版菜单标题带快捷键标注）⇒ 桩要提供 getManifest。
      getManifest: () => ({
        version: '0.0.10',
        name: '网页翻译',
        commands: {
          toggleTranslatePage: { suggested_key: { default: 'Alt+Shift+A' } },
          toggleTranslateToThePageEndImmediately: { suggested_key: { default: 'Alt+E' } },
          toggleOnlyTransation: { suggested_key: { default: 'Alt+D' } },
        },
      }),
      openOptionsPage: async () => {
        state.openOptionsPageCalls++
      },
      sendMessage: (message: unknown) => {
        state.runtimeMessages.push(message)
        return options.sendMessage?.(message)
      },
      onMessage: {
        addListener: (listener: RuntimeListener) => state.messageListeners.push(listener),
        removeListener: () => {},
      },
    },
    storage: { local: storageArea, sync: storageArea },
    tabs: {
      query: async () => state.tabs.slice(),
      // 2026-11-17：background 的 resolveTabId 加固会用 tabs.get 校验显式
      // tabId 是否为扩展页（chrome-extension://），mock 必须提供，否则走
      // 异常兜底路径，测不到真实分支。
      get: async (tabId: number) => state.tabs.find((tab) => tab.id === tabId),
      sendMessage: (tabId: number, message: unknown, sendOptions?: { frameId?: number }) => {
        state.tabMessages.push({ tabId, message, options: sendOptions })
        if (options.tabsSendMessage) return options.tabsSendMessage(tabId, message, sendOptions)
        // 2026-12-22：新协议 content:ping 同步回复 `{ok:true}`；默认桩模拟新 content。
        if ((message as { type?: string } | undefined)?.type === 'content:ping') return { ok: true }
        return undefined
      },
      // 原版 `DB()` 在标签页切换时重算右键菜单（清空选区态）。
      onActivated: {
        addListener: (listener: (activeInfo: { tabId: number; windowId?: number }) => void) =>
          state.tabActivatedListeners.push(listener),
        removeListener: () => {},
      },
      // 2026-11-13：popup 的「翻译服务设置」用 `tabs.create` 打开深链。
      create: async (props: { url?: string }) => {
        state.createdTabs.push(props ?? {})
        return { id: 99, url: props?.url ?? '' }
      },
    },
    i18n: {
      getMessage: (key: string) =>
        options.getMessage?.(key) ?? DEFAULT_MESSAGES[key]?.message ?? '',
      detectLanguage: (text: string) =>
        options.detectLanguage?.(text) ?? {
          isReliable: true,
          languages: [{ language: 'en', percentage: 100 }],
        },
    },
    commands: {
      onCommand: {
        addListener: (listener: (command: string) => void) => state.commandListeners.push(listener),
      },
      getAll: async () =>
        Object.entries(state.commandShortcuts).map(([name, shortcut]) => ({ name, shortcut })),
    },
    contextMenus: {
      removeAll: (callback: () => void) => callback(),
      create: (item: Record<string, unknown>) => {
        state.createdMenus.push(item)
      },
      // 2026-11-13：右键菜单改为原版口径的单条动态翻转菜单，
      // 后台会在状态变化时 `update()` 标题。
      update: (id: string | number, props: Record<string, unknown>) => {
        const target = state.createdMenus.find((item) => item.id === id)
        if (target) Object.assign(target, props)
        state.menuUpdates.push({ id, props })
      },
      onClicked: {
        addListener: (listener: (info: { menuItemId: string | number }) => void) =>
          state.menuClickedListeners.push(listener),
      },
    },
    scripting: { executeScript: async () => [] },
    // 请求头修正规则（`request-headers.ts` 的 syncProviderHeaderRules）：
    // 记录调用历史，供测试断言「哪些 apiUrl 被纳入了 DNR 规则」。
    declarativeNetRequest: {
      getDynamicRules: async () => state.dnrRules.map((rule) => ({ ...rule })),
      updateDynamicRules: async (opts: {
        removeRuleIds?: number[]
        addRules?: { id: number; condition?: { urlFilter?: string } }[]
      }) => {
        state.dnrRuleUpdates.push(opts)
        const remove = new Set(opts.removeRuleIds ?? [])
        state.dnrRules = state.dnrRules.filter((rule) => !remove.has(rule.id))
        state.dnrRules.push(...(opts.addRules ?? []).map((rule) => ({ ...rule })))
      },
    },
    // 工具栏图标切换（`badge:set` ⇒ `chrome.action.setIcon`）。
    // 原版 `fK(tabId, text)`：非空换 `badge-icons/*`、空换回 `icons/*`。
    action: {
      setIcon: async (details: { tabId?: number; path?: Record<string, string> }) => {
        state.iconCalls.push(details)
      },
      setBadgeText: async () => undefined,
    },
  }

  Object.assign(globalThis, { chrome: chromeMock })

  globalThis.fetch = ((input: string | URL | Request, init?: RequestInit) => {
    const url = String(input)
    state.fetchUrls.push(url)
    state.fetchCalls.push({ url, init })
    if (url.includes('site-rules.json')) {
      return Promise.resolve(new Response(JSON.stringify(options.siteRules ?? []), { status: 200 }))
    }
    // 翻译服务 / 模型列表等：默认给一个空响应，避免测试真的联网
    const custom = options.fetchImpl?.(url, init)
    return Promise.resolve(
      custom instanceof Response
        ? custom
        : new Response(JSON.stringify(custom ?? {}), { status: 200 }),
    )
  }) as typeof fetch

  return {
    state,
    restore: () => {
      globalThis.fetch = previousFetch
      if (hadChrome) Object.assign(globalThis, { chrome: previousChrome })
      else delete (globalThis as Record<string, unknown>).chrome
    },
  }
}

/** 让所有已排队的微任务/宏任务跑完（入口里大量 `void asyncFn()`）。 */
/**
 * 让内容脚本的视口观察器立即报告「进入视口」。
 *
 * D-219 起自动翻译沿用原版 `translationStartMode`（默认 `dynamic`），译文落位会
 * 登记视口观察；`installDom` 的默认桩只记录不回调，真浏览器则会回调 ⇒ 单测需显式启用。
 */
export function installVisibleIntersectionObserver(): void {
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
  ;(globalThis as Record<string, unknown>).IntersectionObserver = VisibleIntersectionObserver
}

export async function flush(times = 4): Promise<void> {
  for (let i = 0; i < times; i++) {
    await new Promise<void>((resolve) => setImmediate(resolve))
  }
}

/**
 * 用真实的 public/*.html 搭 DOM（保证所有 `el('id')` 都能取到元素）。
 * jsdom 不执行外部脚本，入口需测试自己 `await import(...)`。
 */
export function installDom(
  fileNameOrHtml: string,
  /** 可选：页面 URL（含 hash），用于测试 hash 路由等依赖 location 的行为。 */
  url = 'https://example.com/page',
): {
  window: Window & typeof globalThis
  restore: () => void
} {
  const html = fileNameOrHtml.includes('<')
    ? fileNameOrHtml
    : readFileSync(new URL(`../../public/${fileNameOrHtml}`, import.meta.url), 'utf8')
  const dom = new JSDOM(html, {
    url,
    pretendToBeVisual: true,
  })
  const win = dom.window

  // 防止 2s 轮询 / 防抖定时器挂住测试进程
  const noopTimer = () => 0
  Object.assign(win, {
    setInterval: noopTimer,
    clearInterval: () => {},
  })

  // jsdom 未实现的浏览器 API：给最小可用实现
  class IntersectionObserverStub {
    readonly options: unknown

    constructor(_callback: unknown, options?: unknown) {
      this.options = options
    }
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
    takeRecords(): unknown[] {
      return []
    }
  }
  class ResizeObserverStub {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  const matchMedia = (query: string) => ({
    // 桌面鼠标设备门槛（原版 `Eg` / `matchMedia("(pointer:fine)")`）：
    // 单测 jsdom 无真实指针，按桌面环境返回 true；其它查询（深色模式等）保持 false。
    matches: query.replace(/\s+/g, '').includes('(pointer:fine)'),
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })
  Object.assign(win, {
    IntersectionObserver: IntersectionObserverStub,
    ResizeObserver: ResizeObserverStub,
    matchMedia,
  })

  const keys = [
    'window',
    'document',
    'navigator',
    'location',
    // ⚠️ `options-modern/index.ts:1519-1525` 的 `readShellLocale()` 用**裸
    // `localStorage`**（原版两个 bundle 靠它做一次性传递）。不挂到全局时，
    // jsdom 里 `localStorage` 未定义 ⇒ catch 返回空串 ⇒ `applyShellLocale()`
    // 直接 return ⇒ **整条文案重建链（retranslateNav / retranslateRowCopies /
    // rebuildGeneralCardsForLocale）永不执行**，相应分支全成零覆盖。
    'localStorage',
    'sessionStorage',
    'self',
    'top',
    'parent',
    'frameElement',
    'HTMLElement',
    'HTMLInputElement',
    // `options/index.ts` 的 `createCatalogRow()` 用 `instanceof HTMLAnchorElement`
    // 判定 identity 是否 `<a>`；详情抽屉用 `HTMLDialogElement`。
    'HTMLAnchorElement',
    'HTMLDialogElement',
    'HTMLSelectElement',
    'HTMLButtonElement',
    'HTMLTextAreaElement',
    'HTMLTableSectionElement',
    'Element',
    'Node',
    'Text',
    'DocumentFragment',
    'Event',
    'CustomEvent',
    'MouseEvent',
    'KeyboardEvent',
    'DOMParser',
    'XMLSerializer',
    'MutationObserver',
    'IntersectionObserver',
    'ResizeObserver',
    'getComputedStyle',
    'requestAnimationFrame',
    'cancelAnimationFrame',
    'matchMedia',
  ] as const

  const saved = new Map<string, PropertyDescriptor | undefined>()
  for (const key of keys) {
    saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
    const value = (win as unknown as Record<string, unknown>)[key]
    Object.defineProperty(globalThis, key, {
      value,
      configurable: true,
      writable: true,
      enumerable: false,
    })
  }

  return {
    window: win as Window & typeof globalThis,
    restore: () => {
      for (const key of keys) {
        const previous = saved.get(key)
        if (previous) Object.defineProperty(globalThis, key, previous)
        else delete (globalThis as Record<string, unknown>)[key]
      }
      win.close()
    },
  }
}
