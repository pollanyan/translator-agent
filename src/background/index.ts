/**
 * Service Worker 入口。
 *
 * 证据：DESIGN §11 —— 消息协议为单对象 discriminated union（有意差异 D-003）。
 * 参见 docs/DESIGN.md §2、§4.6、§11。
 */

import { fail, messageSchema, ok, type Message, type Response } from '../shared/protocol/index.ts'
import { ConfigStore } from './config-store.ts'
import { applySiteRules } from './site-rules.ts'
import {
  FREE_ENGINE_FALLBACK_CHAIN,
  FREE_SERVICE_CONFIGS,
  FallbackExhaustedError,
  isSupportedService,
  translateWithFallback,
  getServiceRichConfig,
} from './services/registry.ts'

const store = new ConfigStore()

/** 各标签页的翻译会话。 */
interface TranslationSession {
  controller: AbortController
  status: {
    translated: boolean
    mode: 'dual' | 'translation'
    translatedCount: number
    sourceLanguage?: string
    targetLanguage?: string
    running: boolean
    errorCount: number
  }
}

const sessions = new Map<number, TranslationSession>()

/**
 * 解析消息的目标标签页。
 *
 * **为什么需要这个**：`sender.tab` 只在**内容脚本**发消息时才有值。
 * popup / options 页面发消息时 `sender.tab` 指向的是**扩展页面自己**，
 * 而不是用户正在看的网页 —— 直接用它会导致「点 popup 的翻译按钮」找不到目标页。
 *
 * 解析顺序：
 * 1. `payload.tabId`（显式指定，最高优先级）
 * 2. `sender.tab?.id`（内容脚本发来的消息）
 * 3. 当前活动标签页（popup / options 发来的消息）
 *
 * 证据：DESIGN §11.3 —— popup 与快捷键触发的动作必须等价（§13.3）。
 */
async function resolveTabId(
  payload: { tabId?: number },
  sender: chrome.runtime.MessageSender,
): Promise<number | undefined> {
  if (typeof payload.tabId === 'number') return payload.tabId
  if (typeof sender.tab?.id === 'number') return sender.tab.id

  // popup / options 发来的消息：查当前活动标签页
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  // 扩展页面自身不是目标页
  if (tab?.id !== undefined && !tab.url?.startsWith('chrome-extension://')) {
    return tab.id
  }
  return undefined
}

/** 处理消息。 */
async function handleMessage(message: Message, sender: chrome.runtime.MessageSender): Promise<Response> {
  switch (message.type) {
    case 'translate:page': {
      const tabId = await resolveTabId(message.payload, sender)
      if (tabId === undefined) {
        return fail('no_tab', '无法确定目标标签页')
      }
      const { settings } = await store.getSettings()
      const target = message.payload.to ?? settings.targetLanguage
      const source = message.payload.from ?? settings.sourceLanguage

      // 取消同标签页的在途翻译（DESIGN §2.4）
      sessions.get(tabId)?.controller.abort('restarted')

      const controller = new AbortController()
      const session: TranslationSession = {
        controller,
        status: {
          translated: true,
          mode: settings.translationMode,
          translatedCount: 0,
          targetLanguage: target,
          running: true,
          errorCount: 0,
        },
      }
      sessions.set(tabId, session)

      // 通知 content script 开始翻译
      try {
        await chrome.tabs.sendMessage(tabId, {
          type: 'translate:start',
          payload: { to: target, from: source, service: message.payload.service },
        })
      } catch (error) {
        sessions.delete(tabId)
        return fail('content_unreachable', `内容脚本未响应：${String(error)}`)
      }
      return ok({ started: true })
    }

    case 'translate:cancel': {
      const tabId = message.payload.tabId ?? sender.tab?.id
      if (tabId === undefined) return fail('no_tab', '无法确定目标标签页')
      const session = sessions.get(tabId)
      if (!session) return ok({ cancelled: false })
      session.controller.abort('cancelled')
      session.status.running = false
      sessions.delete(tabId)
      return ok({ cancelled: true })
    }

    case 'status:query': {
      const tabId = message.payload.tabId ?? sender.tab?.id
      if (tabId === undefined) return fail('no_tab', '无法确定目标标签页')
      const session = sessions.get(tabId)
      return ok(
        session?.status ?? {
          translated: false,
          mode: 'dual',
          translatedCount: 0,
          running: false,
          errorCount: 0,
        },
      )
    }

    case 'status:changed': {
      const tabId = await resolveTabId(message.payload, sender)
      if (tabId === undefined) return ok(null)
      const session = sessions.get(tabId)
      if (session) {
        session.status = { ...session.status, ...message.payload }
      }
      return ok(null)
    }

    case 'config:get': {
      const { settings, diagnostics } = await store.getSettings()
      // 站点规则按当前页面合并（DESIGN §5.2–§5.3）：内容脚本拿到的
      // generalRule 已经含当前页命中的规则覆盖
      const merged = await applySiteRules(settings, sender.tab?.url)
      if (message.payload.key) {
        const value = (merged as Record<string, unknown>)[message.payload.key]
        return ok({ value, diagnostics })
      }
      // 富文本占位符配置（DESIGN §4.4）：内容脚本需要当前服务的
      // `placeholderDelimiters` 才能构造/还原占位符。
      const rich = getServiceRichConfig(merged.translationService)
      return ok({ value: merged, diagnostics, rich })
    }

    case 'config:set': {
      const settings = await store.setSettings(message.payload.patch)
      return ok({ value: settings })
    }

    case 'services:list': {
      const services = Object.entries(FREE_SERVICE_CONFIGS)
        .filter(([id]) => isSupportedService(id))
        .map(([id, config]) => ({
          id,
          defaultVisible: true,
          requestTimeout: config.requestTimeout ?? null,
          limit: config.limit ?? null,
          concurrencyLimit: config.concurrencyLimit ?? null,
          maxTextGroupLengthPerRequest: config.maxTextGroupLengthPerRequest ?? null,
        }))
      return ok({ services })
    }

    case 'credential:set': {
      await store.setCredential(message.payload.providerId, message.payload.apiKey)
      return ok({ providerId: message.payload.providerId })
    }

    case 'credential:delete': {
      await store.deleteCredential(message.payload.providerId)
      return ok({ providerId: message.payload.providerId })
    }

    case 'detect:language': {
      // 本地检测：暂用 Intl.Segmenter 的粗判（DESIGN §3.3 的服务端检测尚未接入）
      const results = message.payload.texts.map((text) => ({ text, lang: 'auto' }))
      return ok({ results })
    }

    case 'toggle:mode': {
      const { settings } = await store.getSettings()
      await store.setSettings({ translationMode: message.payload.mode })
      const tabId = await resolveTabId(message.payload, sender)
      if (tabId !== undefined) {
        try {
          await chrome.tabs.sendMessage(tabId, {
            type: 'mode:changed',
            payload: { mode: message.payload.mode },
          })
        } catch {
          // 页面未加载：忽略
        }
      }
      return ok({ mode: settings.translationMode })
    }

    case 'rule:match': {
      return ok({ ruleIds: [] })
    }

    case 'translate:with-service': {
      const { settings } = await store.getSettings()
      const chain = isSupportedService(message.payload.service)
        ? [message.payload.service]
        : FREE_ENGINE_FALLBACK_CHAIN
      try {
        const outcome = await translateWithFallback(
          chain,
          FREE_SERVICE_CONFIGS,
          {
            text: message.payload.texts,
            from: message.payload.from ?? settings.sourceLanguage,
            to: message.payload.to,
          },
        )
        return ok({ serviceId: outcome.serviceId, text: outcome.result.text })
      } catch (error) {
        if (error instanceof FallbackExhaustedError) {
          return fail('all_engines_failed', error.message)
        }
        return fail('translate_failed', error instanceof Error ? error.message : String(error))
      }
    }
  }
}

/** 消息监听。 */
chrome.runtime.onMessage.addListener((raw, sender, sendResponse) => {
  const parsed = messageSchema.safeParse(raw)
  if (!parsed.success) {
    sendResponse(fail('invalid_message', '消息格式不合法'))
    return false
  }
  handleMessage(parsed.data, sender)
    .then((response) => sendResponse(response))
    .catch((error: unknown) => {
      sendResponse(fail('internal_error', error instanceof Error ? error.message : String(error)))
    })
  // 异步响应
  return true
})

/** 快捷键（DESIGN §13.1：5 条网页翻译命令）。 */
chrome.commands?.onCommand.addListener((command) => {
  void (async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    if (!tab?.id) return

    switch (command) {
      case 'toggleTranslatePage':
      case 'toggleTranslateTheWholePage':
      case 'toggleTranslateToThePageEndImmediately':
      case 'toggleTranslateTheMainPage': {
        const { settings } = await store.getSettings()
        await chrome.tabs.sendMessage(tab.id, {
          type: 'translate:start',
          payload: { to: settings.targetLanguage, from: settings.sourceLanguage },
        })
        break
      }
      case 'toggleOnlyTransation': {
        const { settings } = await store.getSettings()
        const next = settings.translationMode === 'dual' ? 'translation' : 'dual'
        await store.setSettings({ translationMode: next })
        try {
          await chrome.tabs.sendMessage(tab.id, { type: 'mode:changed', payload: { mode: next } })
        } catch {
          // 忽略
        }
        break
      }
    }
  })()
})

/** 右键菜单「翻译此页」。 */
chrome.contextMenus?.create({
  id: 'translate-page',
  title: '翻译此页',
  contexts: ['page', 'selection'],
})

chrome.contextMenus?.onClicked.addListener((info) => {
  if (info.menuItemId !== 'translate-page') return
  void (async () => {
    const tab = await chrome.tabs.query({ active: true, currentWindow: true })
    const tabId = tab[0]?.id
    if (tabId === undefined) return
    const { settings } = await store.getSettings()
    try {
      await chrome.tabs.sendMessage(tabId, {
        type: 'translate:start',
        payload: { to: settings.targetLanguage, from: settings.sourceLanguage },
      })
    } catch {
      // 忽略
    }
  })()
})

console.log('[background] 服务已启动')
