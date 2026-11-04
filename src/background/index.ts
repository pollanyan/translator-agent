/**
 * Service Worker 入口。
 *
 * 证据：DESIGN §11 —— 消息协议为单对象 discriminated union（有意差异 D-003）。
 * 参见 docs/DESIGN.md §2、§4.6、§11。
 */

import { fail, messageSchema, ok, type Message, type Response } from '../shared/protocol/index.ts'
import { splitByLimits } from '../shared/batching.ts'
import { normalizeLangCode } from '../shared/lang.ts'
import { ConfigStore } from './config-store.ts'
import { applySiteRules } from './site-rules.ts'
import {
  FREE_ENGINE_FALLBACK_CHAIN,
  FREE_SERVICE_CONFIGS,
  FallbackExhaustedError,
  isSupportedService,
  translateWithFallback,
  getServiceBatchLimits,
  getServiceRichConfig,
  getServiceConfig,
} from './services/registry.ts'
import type { ServiceConfig } from './services/base.ts'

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
 * 在**页面主世界**里做逐段语言检测。
 *
 * 注入函数不能引用外部作用域（`chrome.scripting.executeScript` 的
 * `func` 会被序列化后独立执行），所以全部内联。
 *
 * 证据（Edge 155 实测）：
 *   - 内容脚本的隔离世界构造 `LanguageDetector` → `Illegal constructor`；
 *   - 页面主世界里 `new LanguageDetector()` 同样不可构造，
 *     只能用静态方法 `LanguageDetector.create()`；
 *   - 本机没有该模型 → `NotSupportedError: Model not available`，
 *     此时返回 `auto`，由内容脚本用脚本判定兜底。
 */
async function detectLanguagesInPage(
  texts: string[],
): Promise<{ text: string; lang: string }[]> {
  const fallback = texts.map((text) => ({ text, lang: 'auto' }))
  const api = (globalThis as {
    LanguageDetector?: {
      create?: (options?: unknown) => Promise<{
        detect(input: string | string[]): Promise<{ detectedLanguage: string }[]>
      }>
    }
  }).LanguageDetector
  if (!api?.create) return fallback
  let detector: {
    detect(input: string | string[]): Promise<{ detectedLanguage: string }[]>
  }
  try {
    detector = await api.create()
  } catch {
    return fallback
  }
  try {
    const samples = texts.map((text) => (text ?? '').trim().slice(0, 2000))
    const detected = await detector.detect(samples)
    return texts.map((text, index) => {
      const lang = detected?.[index]?.detectedLanguage
      return { text, lang: lang ? String(lang).toLowerCase() : 'auto' }
    })
  } catch {
    return fallback
  }
}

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
      // 站点规则的 `enableRichTranslate` 参与判定（原版 `wc()` 的 `a`，
      // mK_2.js:18904）—— 例：github 规则把它设成 `false` 再用
      // `.add_v.[1.12.1]` 加回 `true`（合并后是数组 `[true]`，真值）。
      const ruleEnableRichTranslate = (
        merged.generalRule as unknown as Record<string, unknown>
      ).enableRichTranslate
      const rich = getServiceRichConfig(
        merged.translationService,
        merged.translationMode,
        ruleEnableRichTranslate,
      )
      // 批次限额（DESIGN §2.7）：内容脚本按它切批，保证**双方发给引擎的
      // 段落集合一致**（措辞差异指标的直接成因）。
      const batch = getServiceBatchLimits(merged.translationService)
      return ok({ value: merged, diagnostics, rich, batch })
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
      // 逐段源语言检测（DESIGN §3.5）。
      //
      // **必须在页面的主世界里跑**：内容脚本的隔离世界构造不了
      // `LanguageDetector`（实测 `Illegal constructor`），
      // 而 background 有 `chrome.scripting` 权限 + `<all_urls>`。
      const tabId = sender.tab?.id
      if (tabId !== undefined) {
        try {
          const injected = await chrome.scripting.executeScript({
            target: { tabId },
            world: 'MAIN',
            func: detectLanguagesInPage,
            args: [message.payload.texts],
          })
          const value = injected?.[0]?.result
          if (Array.isArray(value) && value.length === message.payload.texts.length) {
            return ok({ results: value })
          }
        } catch {
          // 页面不可注入（chrome:// 页、已卸载的标签页）→ 落回 auto
        }
      }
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
      // 服务配置（内置配置；服务端的**服务定义**与内置逐字段相同，
      // 差异只在站点规则 —— 见 registry 的 `getServiceConfig` 注释）
      const serviceConfigs: Record<string, ServiceConfig> = {}
      for (const id of chain) {
        const config = getServiceConfig(id)
        if (config) serviceConfigs[id] = config
      }
      // ⚠️ **源语言必须归一**（2026-11-03 修）：
      // 逐段语言检测可能返回 `und`（undetermined）——
      // 原样发给引擎 → Bing `?from=und` → **400** → 那一批段落一个都没译
      // （实测 Chrome P4：104 个请求里 9 个 400，全是 `from=und`）。
      // `normalizeLangCode` 把 `und` / 未知码统一归到 `auto`（引擎自测）。
      const from = normalizeLangCode(message.payload.from ?? settings.sourceLanguage)
      const to = message.payload.to
      // 批次限额（DESIGN §2.7）：内容脚本已按同一限额切批，
      // 这里再切一次是**幂等**兜底（防止调用方送整页）。
      const limits = getServiceBatchLimits(message.payload.service)
      const batches = splitByLimits(message.payload.texts, limits)

      const texts: string[] = []
      const serviceIds: string[] = []
      let lastError: unknown
      for (const batch of batches) {
        try {
          const outcome = await translateWithFallback(chain, serviceConfigs, {
            text: batch,
            from,
            to,
          })
          texts.push(...outcome.result.text)
          serviceIds.push(outcome.serviceId)
        } catch (error) {
          lastError = error
          // ⚠️ **必须记日志**：整批失败时这一批的段落**一个都不会被翻译**
          // （占位空串 = 未翻译），页面上表现为「整段漏译」，
          // 而页面侧（content script）看不到任何错误 ⇒ 极难定位。
          // 现象：2026-11-04 Chrome P3-C1 实采，MDN 的第 6～8 节整段没译。
          // 两个候选原因（本日志 + 内容脚本的「条数不符」告警一起区分）：
          //   ① 整批请求失败（引擎 4xx/5xx、限流）；
          //   ② 请求成功但**返回条数少于请求条数**。
          console.error(
            '[background] 翻译批次失败：',
            error instanceof Error ? error.message : String(error),
            '段数：',
            batch.length,
            '首段：',
            JSON.stringify(batch[0] ?? '').slice(0, 120),
          )
          // `FallbackExhaustedError` 的摘要里只有 `serviceId(code)`，
          // **真正的 HTTP 状态码在 `errors[].message` 里** ⇒ 一并打出来。
          const details = (error as { errors?: { serviceId: string; code: string; message: string }[] })
            .errors
          if (details?.length) {
            for (const item of details) {
              console.error(
                '[background]   引擎失败详情：',
                item.serviceId,
                item.code,
                item.message,
              )
            }
          }
          // 单批失败不影响其它批：占位空串保持下标对齐（内容脚本按空串计错）
          texts.push(...batch.map(() => ''))
        }
      }
      if (texts.length === 0) {
        if (lastError instanceof FallbackExhaustedError) {
          return fail('all_engines_failed', lastError.message)
        }
        return fail(
          'translate_failed',
          lastError instanceof Error ? lastError.message : String(lastError),
        )
      }
      return ok({ serviceId: serviceIds[0] ?? message.payload.service, serviceIds, text: texts })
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
        // **翻译范围**随命令切换（原版）：
        //   - `toggleTranslateTheWholePage`（原版 Alt+W）→ `"body"`（整页：
        //     清空白名单与站点规则的排除项）；
        //   - `toggleTranslateTheMainPage`（原版 `translateTheMainPage()`，
        //     `entry.js:111119`）→ `"main"`（正文）；
        //   - 其余命令沿用当前值（默认 `"main"`，原版 `MG.js:71`）。
        const area =
          command === 'toggleTranslateTheWholePage'
            ? 'body'
            : command === 'toggleTranslateTheMainPage'
              ? 'main'
              : settings.translationArea
        if (area !== settings.translationArea) {
          await store.setSettings({ translationArea: area })
        }
        await chrome.tabs.sendMessage(tab.id, {
          type: 'translate:start',
          payload: {
            to: settings.targetLanguage,
            from: settings.sourceLanguage,
            area,
          },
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
