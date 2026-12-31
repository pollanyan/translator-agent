/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * Service Worker 入口。
 *
 * 证据：DESIGN §11 —— 消息协议为单对象 discriminated union（有意差异 D-003）。
 * 参见 docs/delivery/DESIGN.md §2、§4.6、§11。
 */

import { fail, messageSchema, ok, type Message, type Response } from '../shared/protocol/index.ts'
import { splitByLimits } from '../shared/batching.ts'
import { normalizeLangCode } from '../shared/lang.ts'
import { normalizeAiBatchPolicy } from '../shared/ai-batch-policy.ts'
import { normalizeShortcut, shortcutCompareKey } from '../shared/shortcut.ts'
import { ConfigStore, SettingsValidationError } from './config-store.ts'
import { applySiteRules, matchSiteRuleIds, matchSiteRules } from './site-rules.ts'
import {
  FallbackExhaustedError,
  translateWithFallback,
  getServiceBatchLimits,
  getServiceRichConfig,
  computeRichConfig,
  batchLimitsFor,
  applyAiCommonSettings,
  buildTermsPrompt,
  appendArticleTermsPrompt,
  createService,
  resolveConcurrencyLimit,
} from './services/registry.ts'
import { buildArticleTermPrompt, parseExtractedTerms } from './terms-extract.ts'
import { resolveAiSettings } from './services/ai-settings.ts'
import { applyLangOverrides } from '../shared/schema/ai-lang-overrides.ts'
import { applyAccurateToAiCommon, resolveAccuratePreset } from '../shared/accurate-config.ts'
import { resolveAssistantForService } from '../shared/assistant-resolve.ts'
import { applyAssistantToServiceConfig } from '../shared/assistant-projection.ts'
import { applyAssistantMatchesPatch, mergeAssistantLists } from '../shared/schema/ai-assistant.ts'
import { sortServicesByOrder } from '../shared/service-order.ts'
import { listConfiguredServices, resolveService } from './services/resolver.ts'
import { BUILTIN_PROVIDER_CATALOG } from '../shared/providers/catalog-data.ts'
import type { CustomProvider } from '../shared/schema/custom-provider.ts'
import type { ServiceConfig } from './services/base.ts'
import { fetchProviderModels } from './provider-models.ts'
import { lookupYoudaoDictionary, parseYoudaoPhonetics } from './services/free-dictionary.ts'
import { FREE_SELECTION_SERVICE_ID } from '../shared/constants.ts'
import { syncProviderHeaderRules } from './request-headers.ts'
import { aiCommonSettingsSchema } from '../shared/schema/ai-common-settings.ts'
import { normalizeDetectedLanguage } from '../content/language-detect.ts'
import {
  cacheKey,
  clearTranslationCache,
  getCachedTranslation,
  setCachedTranslation,
  translationCacheBytes,
  translationCacheSize,
} from './translation-cache.ts'

const store = new ConfigStore()

/**
 * 带并发上限的 map（2026-11-18 v0.0.34，对齐原版 lZ 的 Promise.allSettled 并发）。
 *
 * 原版把每个翻译批次作为任务 push 进数组后 `await Promise.allSettled(h)` 并发执行，
 * 用 getConcurrencyLimit 控制同时在途数 —— 这就是用户看到「很多圈圈在转」的原因。
 * 本项目此前 `for (const batch of batches) await ...` 严格串行，N 批耗时 N× 单请求
 * ⇒ 翻译奇慢（MiniMax 实测）。改为并发后按 index 归位，保证译文顺序不变。
 */
async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length)
  let next = 0
  const concurrency = Math.max(1, Math.min(limit, items.length))
  const runners = Array.from({ length: concurrency }, async () => {
    while (next < items.length) {
      const index = next++
      results[index] = await worker(items[index], index)
    }
  })
  await Promise.all(runners)
  return results
}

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

/** 右键菜单当前选区文本（原版 `Qm`：空串 = 无选区，菜单显示页面翻译标题）。 */
let contextMenuSelectionText = ''
/** 原版 `Bce`：500ms 内相同点击去重（键含 menuItemId/srcUrl/selectionText/editable/tabId）。 */
let lastContextMenuClick: { key: string; time: number } | null = null

/**
 * 把 AI 上下文追加到系统提示词末尾。
 *
 * 原版的 `{{title_prompt}}` / `{{summary_prompt}}` 占位符在提示词正文中间；
 * 本项目的提示词模板保留占位符但由 `interpolatePrompt()` 清空（无远端模板），
 * 因此这里把上下文**追加到末尾**，语义等价（模型能看到标题与摘要）。
 */
function appendContext(prompt: string | null | undefined, context: string): string {
  const base = String(prompt ?? '')
  return base ? `${base}${context}` : context
}

/**
 * 收集服务解析上下文（resolver 用）：自定义提供商、凭据与内置目录覆盖。
 * 2026-11-13：此前自定义提供商只存不用 —— 「配置了 AI 服务却选不到、
 * 用不了」的直接根因就是翻译链路从来没有消费这些数据。
 */
/**
 * 按**当前配置的**自定义提供商刷新请求头规则（删掉扩展 `Origin`）。
 *
 * 为什么需要（用户 2026-12-01 主诉）：扩展内 `fetch` 到第三方网关会带
 * `Origin: chrome-extension://<id>`，很多 WAF 直接回 403 —— 而
 * 「获取可用模型」用的 `GET /models` 恰好不带这个头 ⇒ 表现为
 * 「能拉到模型列表，但测速 403」，与原版行为一致（原版也是手写
 * `request_modifier_rule.json` 删这些头，见 `request-headers.ts` 顶部证据）。
 *
 * 调用点：① 启动时（SW 每次唤醒都会重跑）；② 提供商增删改后；
 * ③ 设置保存 / 重置 / 恢复历史后（内置目录提供商的 apiUrl 覆盖存在 settings 里）。
 *
 * 只管「已落盘的配置」；运行时尚未落盘的地址（表单测速、模型列表）由
 * `ensureProviderHeaderRule()` 在服务层发请求前统一保证（2026-12-24）。
 */
async function refreshProviderHeaderRules(): Promise<void> {
  const { providers } = await store.getCustomProviders()
  const urls = providers.map((p) => String(p.apiUrl ?? '')).filter(Boolean)
  // 内置目录里被用户改过 apiUrl 的提供商也要覆盖
  const { settings } = await store.getSettings()
  const overrides = (settings as Record<string, unknown>).builtinProviderOverrides
  if (overrides && typeof overrides === 'object') {
    for (const value of Object.values(overrides as Record<string, { apiUrl?: string }>)) {
      const url = value?.apiUrl
      if (typeof url === 'string' && url) urls.push(url)
    }
  }
  await syncProviderHeaderRules(urls)
}

async function collectResolveContext(): Promise<Parameters<typeof resolveService>[1]> {
  const { settings } = await store.getSettings()
  const { credentials } = await store.getCredentials()
  const { providers } = await store.getCustomProviders()
  const overrides = (settings as Record<string, unknown>).builtinProviderOverrides
  return {
    customProviders: providers,
    credentials,
    builtinOverrides:
      overrides && typeof overrides === 'object'
        ? (overrides as Parameters<typeof resolveService>[1]['builtinOverrides'])
        : {},
    // ⚠️ 2026-12-12（F-363）：服务级「启用富文本翻译」覆盖
    //   （原版 `translationServices.<id>.enableRichTranslate`）。
    serviceRichTranslate: settings.serviceRichTranslate ?? {},
  }
}

/**
 * 原版 `background.js` @1110560 `detectLanguage` handler 的 **Service Worker 内**逐字复刻。
 *
 * ```js
 * if(r==="detectLanguage"){let{text:a}=n;if(Y.i18n?.detectLanguage)try{
 *   let i=await hK(Y.i18n.detectLanguage(a),1500,{isReliable:!1,languages:[]});
 *   return i.languages.length>0?wr(i.languages[0].language):"auto"
 * }catch(i){return "auto"}else return"auto"}
 * ```
 * - 逐条 `chrome.i18n.detectLanguage(text)`（CLD），取 `languages[0].language` 经 `wr()`；
 * - `hK` 1500ms **软超时** resolve 空 `languages`（不是 reject、不 abort 原 promise），
 *   空 `languages` / 无 API / 异常一律 `"auto"`；
 * - 不再用 `chrome.scripting` 注入 MAIN world 的 `LanguageDetector`
 *   （本机无模型恒 `auto`，是第三十五轮逐段 `from` 回归的根因之一）。
 *
 * 证据：`recovery-v1.34.4-functions/trigram/CLD-PROBE.md` §1.3/§1.4。
 */
const CLD_SOFT_TIMEOUT_MS = 1500
const CLD_TIMEOUT_FALLBACK: chrome.i18n.LanguageDetectionResult = {
  isReliable: false,
  languages: [],
}

async function detectLanguageWithCld(text: string): Promise<string> {
  const i18n = chrome.i18n
  if (!i18n || typeof i18n.detectLanguage !== 'function') return 'auto'
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const timeout = new Promise<chrome.i18n.LanguageDetectionResult>((resolve) => {
      timer = setTimeout(() => resolve(CLD_TIMEOUT_FALLBACK), CLD_SOFT_TIMEOUT_MS)
    })
    const result = await Promise.race([i18n.detectLanguage(text), timeout])
    const top = result.languages?.[0]?.language
    return top ? normalizeDetectedLanguage(top) : 'auto'
  } catch {
    return 'auto'
  } finally {
    if (timer !== undefined) clearTimeout(timer)
  }
}

/**
 * 一次 `content:ping` 探活。
 *
 * `chrome.tabs.sendMessage` 在目标页**没有任何本扩展的 content 监听器**时
 * 会 reject（"Could not establish connection. Receiving end does not exist."）。
 */
async function pingContent(tabId: number): Promise<boolean> {
  try {
    const response = (await chrome.tabs.sendMessage(tabId, {
      type: 'content:ping',
      payload: {},
    })) as { ok?: boolean; stale?: boolean } | undefined
    // 2026-12-22：新协议同步回复 `{ok:true}`；旧版 content 不回复（undefined）
    // 或回复 stale ⇒ 视为不可用，走注入接管 / 刷新提示。
    return response?.ok === true
  } catch {
    return false
  }
}

/**
 * 探测页面里是否残留**旧版** content script（有 loaded 标记但没有清理函数）。
 * 旧版脚本的 DOM 监听无法被新副本拆除，继续注入会留下重复监听与
 * `Extension context invalidated` 噪音 ⇒ 交给上层提示用户刷新页面。
 */
async function hasLegacyContentScript(tabId: number): Promise<boolean> {
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => {
        const g = globalThis as Record<string, unknown>
        return (
          g.__imtAgentContentLoaded === true && typeof g.__imtAgentContentCleanup !== 'function'
        )
      },
    })
    return Array.isArray(results) && results.some((item) => item?.result === true)
  } catch {
    return false
  }
}

/** `ensureContentScript` 的在途去重（popup 打开时 status:query 可能连发多次）。 */
const ensureInFlight = new Map<number, Promise<boolean>>()

/**
 * 确保标签页里有可用的 content script；缺失时**按需注入并等它就绪**。
 *
 * 为什么需要：
 * - `content_scripts` 只在**页面加载时**注入。扩展被重新加载（开发期每次
 *   `npm run build` 后 reload）/ 刚安装时，**已经打开的标签页**里一个监听器都没有
 *   ⇒ popup 打开就是「插件未能连接当前页面，请刷新页面后重试」，用户被迫刷新。
 * - 注入后的监听器注册是**同步**的（`content.js` 顶层 `onMessage`），但页面可能
 *   正处在导航中，首个 ping 仍可能落空 ⇒ 短暂重试几次（3 × 100ms）。
 *
 * @param tabId 目标标签页
 * @param tabUrl 该标签页 URL（非 `http(s)` / `file` 的页面不可注入，直接放弃）
 */
async function ensureContentScript(tabId: number, tabUrl?: string): Promise<boolean> {
  if (await pingContent(tabId)) return true
  const cached = ensureInFlight.get(tabId)
  if (cached) return cached
  const task = (async (): Promise<boolean> => {
    // chrome:// / edge:// / 扩展页 / PDF 查看器等本来就不允许注入 ⇒ 不白试。
    if (tabUrl !== undefined && !/^(https?|file):/i.test(tabUrl)) return false
    // 旧版 content script 无法清理自己的 DOM 监听 ⇒ 不注入，让 popup 提示刷新。
    if (await hasLegacyContentScript(tabId)) return false
    try {
      await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] })
    } catch {
      return false
    }
    for (let attempt = 0; attempt < 3; attempt += 1) {
      if (await pingContent(tabId)) return true
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
    return false
  })()
  ensureInFlight.set(tabId, task)
  try {
    return await task
  } finally {
    ensureInFlight.delete(tabId)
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
  // 2026-11-17 回归加固：显式 tabId 也可能是扩展页自身（popup 在独立页/多窗口时
  // 误把它当 active tab 传进来）。给扩展页发 translate:start 没有 content 接收端。
  // 若是扩展页 ⇒ 忽略该 tabId，回退到下面的「活动网页标签」查找。
  if (typeof payload.tabId === 'number') {
    try {
      const tab = await chrome.tabs.get(payload.tabId)
      if (tab?.id !== undefined && !tab.url?.startsWith('chrome-extension://')) {
        return payload.tabId
      }
    } catch {
      // tab 不存在 ⇒ 落到下面的活动标签查找
    }
  }
  if (typeof sender.tab?.id === 'number' && !sender.tab.url?.startsWith('chrome-extension://')) {
    return sender.tab.id
  }

  // popup / options 发来的消息：查当前活动标签页
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  // 扩展页面自身不是目标页
  if (tab?.id !== undefined && !tab.url?.startsWith('chrome-extension://')) {
    return tab.id
  }
  return undefined
}

/** 内容脚本 `page:status` 的实时回答（popup 页面状态的唯一真源）。 */
interface PageStatusReport {
  translated?: boolean
  mode?: 'dual' | 'translation'
  translatedCount?: number
  running?: boolean
  errorCount?: number
  sourceLanguage?: string
}

/** 处理消息。 */
async function handleMessage(
  message: Message,
  sender: chrome.runtime.MessageSender,
): Promise<Response> {
  switch (message.type) {
    case 'shortcut:recorded': {
      // 原版录制快捷键 `Ijt()`（6 条非托管命令 / 指定翻译服务）：
      // `De({type:"content", name:"main", topFrame:true, forwardToSubFrames:true}, …)`
      // ⇒ 顶层帧执行后转发到所有子帧（`_De`），实际效果是**所有帧各执行一次**。
      // 这里直接 `tabs.sendMessage` 不带 `frameId` 广播给所有帧（与
      // `translate:start` 同一口径，见 content `translatePage()` 注释）。
      const tabId = sender.tab?.id
      if (tabId === undefined) return fail('no_tab', '无法确定目标标签页')
      const serviceId = message.payload.serviceId
      if (serviceId) {
        try {
          await chrome.tabs.sendMessage(tabId, {
            type: 'shortcut:service',
            payload: { serviceId },
          })
          return ok({ broadcast: true })
        } catch {
          return fail('content_unavailable', '内容脚本未就绪，无法执行快捷键')
        }
      }
      const command = message.payload.command
      if (!command || !SHORTCUT_COMMANDS.has(command)) {
        return fail('unsupported_command', '未知快捷键命令')
      }
      try {
        await chrome.tabs.sendMessage(tabId, {
          type: 'shortcut:command',
          payload: { command },
        })
        return ok({ broadcast: true })
      } catch {
        return fail('content_unavailable', '内容脚本未就绪，无法执行快捷键')
      }
    }

    case 'translate:page': {
      const tabId = await resolveTabId(message.payload, sender)
      if (tabId === undefined) {
        return fail('no_tab', '无法确定目标标签页')
      }
      const { settings } = await store.getSettings()
      const target = message.payload.to ?? settings.targetLanguage
      const source = message.payload.from ?? settings.sourceLanguage
      // ⚠️ 2026-12-21（F-370）：`area` **只**作为本次请求的页面级范围覆盖透传给
      // content（`translate:start` → `state.pageTranslationAreaOverride`），**不写回
      // 用户配置**。原版 popup 主按钮只发 `toggleTranslatePage`（popup.js:106154 /
      // 107825），content `W$e`（content_main/Cs.js:66-88）按当前配置开翻；
      // 整页开关才通过 `setSettings({translationArea})`（popup.js:102560-102590）
      // 持久化，再由 `translateTheWholePage` / `translateTheMainPage`
      // （content_main/entry.js:6768-6885）只改页内上下文。
      // 此前这里把 popup 主按钮带上的 `area: "body"` 持久化进配置 ⇒ 默认的
      // `translationArea: "main"` 被永久覆盖 ⇒ `applyInitialGlobalAttributes`
      // 不再给 header/nav 打 `default-translate="no"`，OpenAI 顶栏菜单被双语
      // 撑爆/隐藏（openai.com/business/learn/ 实测）。
      const area = message.payload.area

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

      // 通知 content script 开始翻译。
      // 2026-11-17 回归加固：更新扩展后，用户**已打开的旧标签页**不会重新注入
      // content script ⇒ sendMessage 报 "Receiving end does not exist"。
      // 2026-12-15：收敛到 `ensureContentScript()`（探活 → 注入 → 重试探活），
      // 与 `status:query` 共用同一套自愈逻辑。
      const startPayload = {
        to: target,
        from: source,
        // 2026-11-13：**本次请求的服务**。popup / 命令没指定时用配置里的
        // 服务（而不是 undefined），否则内容脚本会退回硬编码的 bing。
        service: message.payload.service ?? settings.translationService,
        ...(area ? { area } : {}),
        ...(message.payload.toPageEnd ? { toPageEnd: true, persistStartMode: true } : {}),
      }
      let tabUrl: string | undefined
      try {
        tabUrl = (await chrome.tabs.get(tabId))?.url
      } catch {
        tabUrl = undefined
      }
      const reachable = await ensureContentScript(tabId, tabUrl)
      if (!reachable) {
        sessions.delete(tabId)
        return fail(
          'content_unreachable',
          '内容脚本未响应：该页面无法注入（浏览器内部页或权限受限）',
        )
      }
      try {
        await chrome.tabs.sendMessage(tabId, { type: 'translate:start', payload: startPayload })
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
      session?.controller.abort('cancelled')
      if (session) {
        session.status.running = false
        sessions.delete(tabId)
      }
      // ⚠️ 走读发现的功能缺口：此前这里只 abort 后台会话就返回，
      // content 侧没有 `translate:cancel` 分支 ⇒ popup 点「取消翻译」
      // 后页面译文 / 标题译文 / loading 全部残留。原版 `Uc()` 是无条件
      // 还原，因此**即使没有在途会话**（上一次翻译已完成、session 已清理）
      // 也要把还原指令转发给内容脚本。
      let restored = false
      try {
        await chrome.tabs.sendMessage(tabId, { type: 'translate:cancel', payload: {} })
        restored = true
      } catch {
        // 非网页标签页 / 内容脚本未注入：忽略，交给 popup 提示
      }
      // ⚠️ 2026-12-01 用户报告「点显示原文后图标还挂着 ✅」：
      // 原版清徽标走 content 的 `ku()` ⇒ `vb("")` ⇒ 后台 `fK(tabId, "")`。
      // content 一旦不可达（页面刚换 / 脚本被卸载 / 翻译已被别处取消），
      // 这条链就断掉，图标永久停在 `badge-icons/*`。
      // ⇒ **后台无条件再清一次**（幂等：已清则只是重复设同一张图）。
      await setTabBadge(tabId, '')
      return ok({ cancelled: restored || session !== undefined })
    }

    case 'interactive:action': {
      // v0.0.82：交互式翻译（鼠标悬停开关 / 划词翻译）的转发。
      //
      // 原版证据：悬停开关走 content 侧的 document CustomEvent
      // （`content_main/entry.js:27800-27813`），划词走 content 侧的
      // `selectionTranslate`（`content_main/entry.js:117025-117045`）⇒
      // 两者都是「转发给内容脚本执行」。
      let tabId = message.payload.tabId ?? sender.tab?.id
      if (tabId === undefined) {
        // popup 作为独立页面打开时拿不到 `sender.tab` ⇒ 回退到当前活动标签页。
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true })
        const target = tabs.find(
          (t) => t.id !== undefined && t.url && !t.url.startsWith('chrome-extension://'),
        )
        tabId = target?.id
      }
      if (tabId === undefined) return fail('no_tab', '无法确定目标标签页')
      try {
        await chrome.tabs.sendMessage(tabId, {
          type: 'interactive:action',
          payload: {
            action: message.payload.action,
            ...(message.payload.trigger ? { trigger: message.payload.trigger } : {}),
          },
        })
        return ok({ action: message.payload.action })
      } catch {
        return fail('content_unavailable', '内容脚本未就绪，无法在该页面执行此操作')
      }
    }

    case 'toggle:mask': {
      // 「切换译文蒙层」（原版 `eI()` @4539567 / 快捷键 `k-mask`）。
      // ⚠️ 必须转发给 content：页面上下文才有 DOM（原版把
      // `toggleTranslationMask: eI` 挂在 content 暴露给 background 的 API 上，
      // 见 `v4e({...})` @4562894）。
      const tabId = await resolveTabId(message.payload, sender)
      if (tabId === undefined) return fail('no_tab', '无法确定目标标签页')
      try {
        await chrome.tabs.sendMessage(tabId, { type: 'toggle:mask', payload: {} })
        return ok({ toggled: true })
      } catch {
        return fail('content_unavailable', '内容脚本未就绪，无法在该页面执行此操作')
      }
    }

    case 'status:query': {
      const tabId = message.payload.tabId ?? sender.tab?.id
      if (tabId === undefined) return fail('no_tab', '无法确定目标标签页')
      /*
       * ⚠️ 2026-11-29（对齐原版 `isContentReady`）：
       * 原版 popup 用 `isContentReady` 决定**主按钮是否可用**
       * （popup.js:102973：`M = T && !!e.isContentReady && !e.isExtensionPage`）
       * ⇒ content script 没注入时（扩展刚装 / 页面没刷新）按钮是**禁用**的。
       *
       * 这里用 `ensureContentScript()` 探活（与 `translate:page` 分支同一手法，
       * popup.js:2528 的 `ping()`）⇒ 返回 `contentReady`。
       * ⚠️ **2026-12-15（用户反馈「新插件经常提示未能连接当前页面，需要刷新」）**：
       *   此前这里**只探活、不注入** —— 扩展 reload / 新装后，已打开的标签页里
       *   没有任何监听器 ⇒ popup 一打开就是「请刷新页面重试」，用户被迫刷新。
       *   现在与 `translate:page` 共用同一套自愈逻辑：缺失就按需注入；
       *   `http(s)` / `file` 之外（chrome://、扩展页、PDF 查看器）不白试。
       */
      let tabUrl: string | undefined
      try {
        tabUrl = (await chrome.tabs.get(tabId))?.url
      } catch {
        tabUrl = undefined
      }
      const contentReady = await ensureContentScript(tabId, tabUrl)
      /*
       * ⚠️ 2026-12-15（用户反馈「切模式后 popup 主按钮还是『翻译』，应为『显示原文』」）：
       * tab session 是 **Service Worker 内存态**：闲置回收 / content 自己发起翻译
       * （`mode:changed` → `translatePage()`）时都可能没有会话 ⇒ 只回 session
       * 会把**已翻译**的页面报成 `translated:false`。
       * 原版 popup 的 `getPageStatus()` 直接问**页面**（`popup.js:106095`，
       * 只问顶层 frame）⇒ 这里同样以 content 的实时回答为**唯一真源**，
       * 顺带回写 session（右键菜单标题也读它）。
       */
      let live: PageStatusReport | null = null
      if (contentReady) {
        try {
          // 2026-12-25：必须指定 `{ frameId: 0 }` 只问顶层帧。广播时页面里
          // 排在正文前的 iframe（隐藏广告/GTM/嵌入视频）会抢先应答 —— 子帧
          // 被 `shouldSkipInvisibleFrame` 跳过、`sessionActive` 恒为 false ⇒
          // popup 主按钮永远显示「翻译」。
          const answer = (await chrome.tabs.sendMessage(
            tabId,
            { type: 'page:status', payload: {} },
            { frameId: 0 },
          )) as PageStatusReport | undefined
          if (answer && typeof answer === 'object') live = answer
        } catch {
          live = null
        }
      }
      if (live && typeof live.translated === 'boolean') {
        const target = sessions.get(tabId)
        if (target) {
          target.status = { ...target.status, ...live }
        } else {
          sessions.set(tabId, {
            controller: new AbortController(),
            status: {
              translated: live.translated,
              mode: live.mode ?? 'dual',
              translatedCount: live.translatedCount ?? 0,
              running: live.running ?? false,
              errorCount: live.errorCount ?? 0,
              ...(live.sourceLanguage ? { sourceLanguage: live.sourceLanguage } : {}),
            },
          })
        }
        void updateMenuTitle(tabId)
      }
      return ok({
        ...(live?.translated !== undefined
          ? live
          : (sessions.get(tabId)?.status ?? {
              translated: false,
              mode: 'dual' as const,
              translatedCount: 0,
              running: false,
              errorCount: 0,
            })),
        contentReady,
      })
    }

    case 'context-menu:selection': {
      // 原版 `processContextMenuSelection`：`selectionchange` ⇒
      // `De("background",{method:"updateToggleTranslateContextMenu",data:{text}})`。
      // 后台把选区文本记进 `Qm` 并即时刷新菜单标题（`browser.translateText`）。
      await updateContextMenuSelection(message.payload.text, sender.tab?.id)
      return ok(null)
    }

    case 'badge:set': {
      // 图标角标（原版 `vb(text)` @`content_main.js:1325280` ⇒
      // `Ee("background",{method:"setBadge",data:{text}})`
      // ⇒ `handler` 里 `if(r==="setBadge"){…,fK(a,i),…}`。
      //
      // `fK(tabId, text)`：`text` 非空 ⇒ `action.setIcon({tabId, path:"badge-icons/*"})`，
      // 空 ⇒ 换回 `icons/*`（`background.js` 的 `ef("badge-icons",r)` 分支）。
      // 原版把 ✅ 画进图标位图（`badge-icons/32.png` 等），不是文字徽标。
      const tabId = message.payload.tabId ?? sender.tab?.id
      if (tabId === undefined) return fail('no_tab', '无法确定目标标签页')
      await setTabBadge(tabId, message.payload.text)
      return ok(null)
    }

    case 'status:changed': {
      /*
       * ⚠️ 2026-12-13（F-368）：标签页状态只接受**顶层 frame** 的上报。
       *
       * 原版 popup 的页面状态/页面语言都只问**顶层 frame**：
       * - `Jt()` 的寻址默认 `topFrame: true`（`popup.js:106446-106459`），
       *   `getPageStatus` / `getCurrentPageLanguage` 都走它（`popup.js:106095` / `:106149`）；
       * - 内容脚本的 `popup_res` 监听器也只在顶层注册
       *   （`content_main/entry.js:28275-28281`：`if (xP(location.href)) topFrame = false`）。
       *
       * 我方 `translate:start` 会广播到**所有帧**（`content/index.ts:2154` 已登记），
       * 每个子帧都会 `status:changed`。若子帧状态写进 tab session，**跨域 iframe
       * 的页面语言就会覆盖顶层**：实测 workbuddy 分享页（顶层 body 为空、
       * 文章在 `workbuddy-space-static.codebuddy.work` 子帧、正文 3996 阿拉伯字母 /
       * 1235 汉字）会让 popup 源语言从「自动检测」变成「阿拉伯语 (العربية) (自动检测)」，
       * 原版在同一页始终显示「自动检测」。
       */
      if ((sender.frameId ?? 0) !== 0) return ok(null)
      const tabId = await resolveTabId(message.payload, sender)
      if (tabId === undefined) return ok(null)
      // ⚠️ 2026-12-15（用户反馈「切模式后 popup 主按钮还是『翻译』，应为『显示原文』」）：
      // content 自己发起的翻译（`mode:changed` → `translatePage()`）**没有**后台会话，
      // 此前这里 `if (session)` 直接丢弃状态 ⇒ popup 的 `status:query` 永远回
      // `translated: false` ⇒ 已翻译的页面主按钮仍显示「翻译」。
      // ⇒ 没有会话时按上报内容建一个「状态会话」（controller 空闲，供取消时清理）。
      let session = sessions.get(tabId)
      if (!session) {
        session = {
          controller: new AbortController(),
          status: {
            translated: false,
            mode: message.payload.mode === 'translation' ? 'translation' : 'dual',
            translatedCount: 0,
            running: false,
            errorCount: 0,
          },
        }
        sessions.set(tabId, session)
      }
      session.status = { ...session.status, ...message.payload }
      // 右键菜单标题跟随页面翻译状态翻转（原插件单条菜单口径）。
      updateMenuTitle(tabId)
      return ok(null)
    }

    case 'config:get': {
      const { settings, diagnostics } = await store.getSettings()
      // 站点规则按当前页面合并（DESIGN §5.2–§5.3）：内容脚本拿到的
      // generalRule 已经含当前页命中的规则覆盖。
      // ⚠️ SPA：`sender.tab.url` 可能滞后于 `location.href`，内容脚本
      // 会显式传 `payload.url`（原版 `Ex(e.currentUrl)` 用页面自己的 URL）。
      const url = message.payload.url ?? sender.tab?.url
      const siteMerged = await applySiteRules(settings, url)
      // 站点精翻预设（原版 popup `zI()`）：启用时锁定该站点的翻译服务与
      // 服务配置（AI 上下文 / AI 专家 / 批量模式）。在按 URL 合并站点规则之后
      // 解析，命中的预设覆盖 `translationService`，下游 rich / batch / AI
      // 设置都按覆盖后的服务计算，保证内容脚本与后台口径一致。
      // ⚠️ 不能就地改 `siteMerged`：无 URL / 无命中时 `applySiteRules` 返回的
      // 可能就是 store 缓存的 settings 原对象，就地写会污染用户配置。
      const accuratePreset = resolveAccuratePreset(siteMerged, url ?? '')
      const merged = accuratePreset?.translationService
        ? { ...siteMerged, translationService: accuratePreset.translationService }
        : siteMerged
      if (message.payload.key) {
        const value = (merged as Record<string, unknown>)[message.payload.key]
        return ok({ value, diagnostics })
      }
      // 富文本占位符配置（DESIGN §4.4）：内容脚本需要当前服务的
      // `placeholderDelimiters` 才能构造/还原占位符。
      // 站点规则的 `enableRichTranslate` 参与判定（原版 `wc()` 的 `a`，
      // mK_2.js:18904）—— 例：github 规则把它设成 `false` 再用
      // `.add_v.[1.12.1]` 加回 `true`（合并后是数组 `[true]`，真值）。
      // SAFETY: `generalRule` 经 zod `looseObject` 解析，字段类型未收窄
      // （`enableRichTranslate` 可能是 boolean | undefined）⇒ 显式断言为记录后取值。
      const ruleEnableRichTranslate = (merged.generalRule as unknown as Record<string, unknown>)
        .enableRichTranslate
      // 2026-11-13：先走动态服务解析（自定义提供商 / 目录提供商），
      // 解析不到再回退内置服务表 —— 与 translate:with-service 同一条解析路径。
      const ctx = await collectResolveContext()
      const resolved = resolveService(merged.translationService, ctx)
      const rich = resolved
        ? computeRichConfig(resolved.config, merged.translationMode, ruleEnableRichTranslate)
        : getServiceRichConfig(
            merged.translationService,
            merged.translationMode,
            ruleEnableRichTranslate,
          )
      // F-384：同时下发两种模式的 htmlForm（原版 `xm()` 按当前页
      // `state.translationMode` 判定，Popup 切换模式时内容脚本据此判断
      // 「仅重渲染缓存译文」是否足够，避免 HTML 形态关闭→开启时链接永久丢失）。
      const richOtherMode = resolved
        ? computeRichConfig(
            resolved.config,
            merged.translationMode === 'dual' ? 'translation' : 'dual',
            ruleEnableRichTranslate,
          )
        : getServiceRichConfig(
            merged.translationService,
            merged.translationMode === 'dual' ? 'translation' : 'dual',
            ruleEnableRichTranslate,
          )
      // 批次限额（DESIGN §2.7）：内容脚本按它切批，保证**双方发给引擎的
      // 段落集合一致**（措辞差异指标的直接成因）。
      // 2026-11-18 修复（用户反馈 MiniMax 奇慢，对照原插件）：用**合并了
      // 用户 AI 设置（aiBatch.mode / maxTextGroupLengthPerRequest）后的 config**
      // 计算 batch。此前用未合并的 resolved.config（每批固定 4），而引擎侧
      // translate:with-service 拿到的是合并后配置（推荐模式可 16 段/批）
      // ⇒ 内容脚本按 4 段切成大量小批、逐批串行请求 ⇒ 慢到不可用。
      // 原插件 custom/recommended 模式都用用户配置值（qn.js iZ + aiBatch），
      // 规格 §4.5.3 曾称不复刻 recommended，但那会让新插件效率低于原版 ⇒ 按 CLAUDE.md
      // 铁律 #8 以原版为准并刷新规格。
      let batchConfig = resolved?.config
      if (resolved && resolved.config.extends === 'ai') {
        const { settings: globalAiForBatch } = await store.getAiSettings()
        const aiCommonForBatch = applyAccurateToAiCommon(
          resolveAiSettings(
            merged.translationService,
            globalAiForBatch,
            ctx.customProviders,
            ctx.builtinOverrides,
          ),
          accuratePreset,
        )
        batchConfig = applyAiCommonSettings(resolved.config, aiCommonForBatch)
      }
      const batch =
        resolved && batchConfig
          ? batchLimitsFor(resolved.factory, batchConfig)
          : getServiceBatchLimits(merged.translationService)
      // 规则指纹：内容脚本在 SPA URL 变化时用它决定要不要重建翻译会话
      // （原版 `rYe()` 比较 `n.rule.id != r?.id`）。
      const ruleIds = await matchSiteRuleIds(url)
      // AI 通用设置（`enableAIContext` 等）—— 内容脚本据此决定是否生成
      // AI 上下文（标题 + 摘要）并注入提示词（原版会员功能，本项目不设门槛）。
      const { settings: globalAi } = await store.getAiSettings()
      const aiCtx = await collectResolveContext()
      const aiCommon = applyAccurateToAiCommon(
        resolveAiSettings(
          merged.translationService,
          globalAi,
          aiCtx.customProviders,
          aiCtx.builtinOverrides,
        ),
        accuratePreset,
      )
      return ok({
        value: merged,
        diagnostics,
        rich,
        richOtherMode,
        batch,
        ruleIds,
        aiSettings: {
          enableAiContext: aiCommon.enableAiContext,
        },
      })
    }

    case 'config:set': {
      // ⚠️ 2026-12-07（F-312）：`setSettings` 现在会在**校验失败时抛错**
      //   （而不是把出厂值写进 storage）。必须转成可见的失败 ——
      //   否则导入一份坏配置会静默清空用户全部设置。
      let settings
      try {
        settings =
          message.payload.replace === true
            ? await store.replaceSettings(message.payload.patch)
            : await store.setSettings(message.payload.patch)
      } catch (error) {
        if (error instanceof SettingsValidationError) {
          return fail('invalid_settings', `配置校验失败，未写入：${error.message}`)
        }
        throw error
      }
      // 「进阶设置 → 启用右键菜单项」（原版 `isShowContextMenu`，
      // background/entry.js:48320-48338）。关掉时把唯一的菜单项隐藏，
      // 而不是留着点了没反应的入口。
      // ⚠️ 2026-11-17：菜单标题「翻译当前网页」不含目标语言（原版服务端文案），
      // 不再随 targetLanguage 变化 ⇒ 删去此前多余的标题刷新。
      const menuVisible = (settings as Record<string, unknown>).isShowContextMenu
      if (typeof menuVisible === 'boolean') {
        applyMenuVisibility(menuVisible)
      }
      // 内置目录提供商的 apiUrl 覆盖存在 settings 里 ⇒ 保存 / 导入后可能
      // 换了新域名，请求头规则必须重算（否则测速 / 翻译仍带扩展 Origin）。
      await refreshProviderHeaderRules()
      return ok({ value: settings })
    }

    case 'config:reset': {
      const settings = await store.resetSettings()
      // 重置会清掉 builtinProviderOverrides ⇒ 旧覆盖地址的规则必须收回。
      await refreshProviderHeaderRules()
      return ok({ value: settings })
    }

    // 本地配置历史（导入/导出页「历史与高级」，原版 `entry.js:119576-119600`）。
    case 'config-history:list': {
      const entries = await store.listHistory()
      return ok({ entries })
    }

    case 'config-history:restore': {
      // ⚠️ 2026-12-07（F-313）：快照可能已损坏（旧版本写的历史 / 手工改过的记录）。
      //   `restoreHistory` 现在会在校验失败时抛错 ⇒ 转成可见失败，**不动当前配置**。
      let settings
      try {
        settings = await store.restoreHistory(message.payload.id)
      } catch (error) {
        if (error instanceof SettingsValidationError) {
          return fail('invalid_settings', `该历史记录已损坏，未恢复：${error.message}`)
        }
        throw error
      }
      if (!settings) return fail('history_not_found', '找不到这条历史记录')
      // 恢复的历史可能带不同的内置提供商 apiUrl 覆盖 ⇒ 规则同步重算。
      await refreshProviderHeaderRules()
      return ok({ value: settings })
    }

    case 'config-history:delete': {
      await store.deleteHistory(message.payload.id)
      return ok(null)
    }

    // 清除翻译缓存（原版 general「清除缓存」→ cleanSuccess）。
    case 'cache:clear': {
      clearTranslationCache()
      return ok({ cleared: true })
    }

    // 查询缓存条目数（原版 More 抽屉「翻译缓存 (N Byte)」）。
    case 'cache:size': {
      return ok({ size: translationCacheSize(), bytes: translationCacheBytes() })
    }

    // 主段落缓存查询（原版 v1.36.5 background `queryParagraphCache`）。
    // 内容脚本在发翻译请求前按批查询；未命中且站点开启
    // `siteParagraphCacheFallback` 时降级到按站点隔离的 IndexedDB 缓存。
    case 'paragraph-cache:query': {
      const { settings } = await store.getSettings()
      const maxAgeDay = settings.cacheMaxAgeDay ?? 30
      const hits = message.payload.items.map((item) =>
        getCachedTranslation(cacheKey(item.text, item.from, item.to, item.service), maxAgeDay),
      )
      return ok({ hits })
    }

    // 主段落缓存写入（原版 v1.36.5 background `setParagraphCache`）。
    case 'paragraph-cache:set': {
      for (const item of message.payload.items) {
        setCachedTranslation(
          cacheKey(item.text, item.from, item.to, item.service),
          item.translation,
        )
      }
      return ok({ stored: true })
    }

    case 'ui:open-options': {
      const rawHash = String(message.payload.hash ?? '').replace(/^#/, '')
      const url = chrome.runtime.getURL(`options.html${rawHash ? `#${rawHash}` : ''}`)
      try {
        if (chrome.tabs?.create) {
          await chrome.tabs.create({ url })
        } else {
          chrome.runtime.openOptionsPage()
        }
        return ok({})
      } catch (error) {
        return fail(
          'open_options_failed',
          `打开设置页失败：${error instanceof Error ? error.message : String(error)}`,
        )
      }
    }
    case 'services:list': {
      // 2026-11-13：免费引擎 + 已配置的服务（目录提供商 / 内置 AI 服务 / 自定义提供商）。
      // 此前只返回 FREE_SERVICE_CONFIGS ⇒ 配置好的服务在 popup 永远选不到。
      const ctx = await collectResolveContext()
      const { settings } = await store.getSettings()
      const order = settings.defaultTranslationServicesOrder ?? []
      let services = sortServicesByOrder(listConfiguredServices(ctx), order)
      // 2026-11-27：**服务可见性**过滤。原版 `translationServices.<id>.visible`
      // 关闭后该服务不再出现在「功能选择器 / popup 服务下拉」
      // （原版 `popup/popup.js:51075` 读 `defaultVisible`；
      //  设置页开关文案 `settingsV2.services.visible`）。
      // `includeHidden: true` ⇒ 调用方要看到**全部**服务（设置页列表用）。
      if (!message.payload.includeHidden) {
        const hidden = new Set(settings.hiddenServices ?? [])
        services = services.filter((s) => !hidden.has(s.id))
      }
      if (message.payload.scene === 'selection') {
        // 原版划词默认的「免费划词翻译服务」：仅划词场景出现，不污染网页翻译/popup 下拉。
        services = [
          {
            id: FREE_SELECTION_SERVICE_ID,
            name: '免费划词翻译服务',
            requiresCredential: false,
            group: 'free',
            isAI: false,
          },
          ...services,
        ]
      }
      return ok({ services })
    }

    case 'service:test': {
      // 用户验收路径：配置完成后立即验证「这个服务真的能翻译」，
      // 而不是保存后靠猜。用一条最小请求走与整页翻译完全相同的
      // 解析 → 凭据注入 → 限流 → 响应解析链路。
      const baseCtx = await collectResolveContext()
      // ⚠️ 2026-12-08（F-327）：表单当前值优先（原版 `_0()` 用
      //   `ctx.config.rawUserConfig?.translationServices?.[id]`，即 UI 状态）。
      const formOverride = message.payload.override
      let ctx = baseCtx
      if (formOverride) {
        const id = message.payload.serviceId
        const customIndex = baseCtx.customProviders.findIndex((p) => p.providerId === id)
        const nextProviders = baseCtx.customProviders.slice()
        const nextOverrides: Record<string, (typeof baseCtx.builtinOverrides)[string]> = {
          ...baseCtx.builtinOverrides,
        }
        if (customIndex >= 0) {
          const base = baseCtx.customProviders[customIndex]
          nextProviders[customIndex] = {
            ...base,
            ...(formOverride.apiUrl ? { apiUrl: formOverride.apiUrl } : {}),
            ...(formOverride.apiProtocol
              ? { apiProtocol: formOverride.apiProtocol as typeof base.apiProtocol }
              : {}),
            ...(formOverride.model ? { model: formOverride.model } : {}),
            ...(formOverride.endpointPath ? { endpointPath: formOverride.endpointPath } : {}),
            ...(formOverride.models ? { models: formOverride.models } : {}),
          }
        } else if (!BUILTIN_PROVIDER_CATALOG.some((p) => p.id === id)) {
          // ⚠️ 2026-12-12（F-360）：**该 id 既不在已存的自定义提供商里、
          //   也不在目录里** ⇒ 它是「新建态的自定义提供商」。
          //   ⚠️ 判据必须是「**是否目录提供商**」，不能是「是否填了 apiUrl」——
          //   目录提供商（OpenAI / Claude …）也允许改 API 地址，
          //   按 apiUrl 判断会把它们误当成自定义 provider。
          //   原版口径：保存前就要能验证「这套配置真的能用」
          //   ⇒ 这里用**表单当前值**临时构造一个 provider，
          //     让 `resolveService` 能解析出它 ⇒ 测速不必先落盘。
          //   ⇒ 「先校验 → 再测速 → 测通了才保存并退出」才成立。
          if (!formOverride.apiUrl) {
            return fail(
              'unsupported_service',
              `服务不可用：${message.payload.serviceId} 未配置或不存在。`,
            )
          }
          nextProviders.push({
            providerId: id,
            apiUrl: formOverride.apiUrl,
            apiProtocol:
              (formOverride.apiProtocol as CustomProvider['apiProtocol']) ??
              'openai-chat-completions',
            // ⚠️ `customProviderSchema` 的 `models` 带 `.default([])`
            //   ⇒ 类型上是必填 ⇒ 临时 provider 也必须给（空目录）。
            models: formOverride.models ?? [],
            ...(formOverride.model ? { model: formOverride.model } : {}),
            ...(formOverride.endpointPath ? { endpointPath: formOverride.endpointPath } : {}),
          })
        } else {
          const base = baseCtx.builtinOverrides[id] ?? {}
          nextOverrides[id] = {
            ...base,
            ...(formOverride.apiUrl ? { apiUrl: formOverride.apiUrl } : {}),
            ...(formOverride.apiProtocol
              ? { apiProtocol: formOverride.apiProtocol as NonNullable<typeof base.apiProtocol> }
              : {}),
            ...(formOverride.model ? { model: formOverride.model } : {}),
            ...(formOverride.models ? { models: formOverride.models } : {}),
          }
        }
        ctx = {
          ...baseCtx,
          customProviders: nextProviders,
          builtinOverrides: nextOverrides,
          ...(formOverride.apiKey
            ? {
                credentials: {
                  ...baseCtx.credentials,
                  [id]: { ...(baseCtx.credentials[id] ?? {}), apiKey: formOverride.apiKey },
                },
              }
            : {}),
        }
      }
      const resolved = resolveService(message.payload.serviceId, ctx)
      if (!resolved) {
        return fail(
          'unsupported_service',
          `服务不可用：${message.payload.serviceId} 未配置或不存在。`,
        )
      }
      const { settings: globalAi } = await store.getAiSettings()
      // 服务级 AI 通用设置（2026-11-14）：测哪个服务就用哪个服务的设置。
      const aiCtx = await collectResolveContext()
      const aiCommon = resolveAiSettings(
        message.payload.serviceId,
        globalAi,
        aiCtx.customProviders,
        aiCtx.builtinOverrides,
      )
      const { settings: userSettings } = await store.getSettings()
      const termsPrompt = buildTermsPrompt(userSettings)
      const merged = applyAiCommonSettings(resolved.config, aiCommon)
      const config =
        resolved.config.extends === 'ai' && termsPrompt ? { ...merged, termsPrompt } : merged
      const service = createService(resolved.factory, config)
      if (!service) {
        return fail('unsupported_service', `服务协议不支持：${resolved.factory}`)
      }
      // 2026-12-24：未落盘 apiUrl 的 DNR 规则不再在各调用点手补 ——
      // 所有 AI / Gemini / DeepL / 模型列表请求都在发请求前由服务层
      // `ensureProviderHeaderRule()` 按实际请求 URL 统一保证。
      // 2026-11-30 用户主诉：「能获取到模型列表，但点测速始终不过」。
      //
      // 目录为空时**沿用原版兜底**（`this.model = t.model || "gpt-3.5-turbo-1106"`
      // —— 原版没有「目录为空」这个状态），但把失败消息补一句可操作提示：
      // 否则用户看到的是「The model `gpt-4o-mini` does not exist」这种
      // 与自己配置无关的文案，无从下手。
      const configuredModel = (config as { model?: string }).model
      const missingModel = config.extends === 'ai' && !String(configuredModel ?? '').trim()
      try {
        // 2026-11-27：测量**响应时间**（原版 `options_v2/entry.js:121731`：
        // `let Te = performance.now(); await _0(...); let De = Math.max(1, Math.round(performance.now() - Te));`
        // ⇒ 成功后显示 `${De} ms`）。原版在**发起请求前**取起点 ⇒ 含排队/限流等待。
        const startedAt = performance.now()
        const outcome = await service.translateWithRetry({
          text: ['Hello, world'],
          from: 'en',
          to: 'zh-CN',
        })
        const elapsed = Math.max(1, Math.round(performance.now() - startedAt))
        const sample = outcome.text[0] ?? ''
        if (!sample.trim()) {
          return fail('empty_response', '服务返回了空译文，请检查模型配置。')
        }
        return ok({
          serviceId: message.payload.serviceId,
          sample: sample.slice(0, 80),
          latencyMs: elapsed,
        })
      } catch (error) {
        const details = (error as { errors?: { message: string }[] }).errors
        const first = details?.[0]?.message
        const reason = first ?? (error instanceof Error ? error.message : String(error))
        return fail(
          'service_test_failed',
          missingModel
            ? `${reason}（这个服务还没有配置模型：请先点「获取可用模型」勾选并保存，或在模型列表里「设为默认」）`
            : reason,
        )
      }
    }

    case 'translate:selection': {
      // 划词翻译（v0.0.82）。
      //
      // 原版证据：请求由 content script 直接发给引擎
      // （`content_main/entry.js:43125` 的 `sendMessageStream`），
      // 请求体是 `messages: [system, user]`（`content_main/rc.js:1376-1436`），
      // **不带**批量标记协议 —— 这是划词与网页翻译的关键差别。
      //
      // 本项目 content 不直接发网络请求 ⇒ 由 background 代发，
      // 但 `promptOverride` **原样透传** ⇒ 请求体与原版同构。
      const ctx = await collectResolveContext()
      const requestedService = message.payload.service
      const isFreeSelection = requestedService === FREE_SELECTION_SERVICE_ID
      let resolved = resolveService(requestedService, ctx)
      if (!resolved && isFreeSelection) {
        // 免费划词服务底层复用免费引擎（默认跟随页面免费服务，否则微软翻译）。
        const { settings: selectionSettings } = await store.getSettings()
        const underlyingId = selectionSettings.translationService === 'google' ? 'google' : 'bing'
        resolved = resolveService(underlyingId, ctx) ?? resolveService('bing', ctx)
      }
      if (!resolved) {
        return fail('unsupported_service', `服务不可用：${requestedService} 未配置或不存在。`)
      }
      const { settings: globalAi } = await store.getAiSettings()
      const aiCommon = resolveAiSettings(
        requestedService,
        globalAi,
        ctx.customProviders,
        ctx.builtinOverrides,
      )
      const merged = applyAiCommonSettings(resolved.config, aiCommon)
      const service = createService(resolved.factory, merged)
      if (!service) {
        return fail('unsupported_service', `服务协议不支持：${resolved.factory}`)
      }
      // ⚠️ **非 AI 服务没有「词典式」能力** —— 原版对 `bing-free` 明确走
      // 普通翻译分支（`content_main/entry.js:43064`：
      // `if (translator.translationOptions.translationService === "bing-free" || !K2e(...))`）。
      // 免费引擎只回纯文本 ⇒ 用 `promptOverride` 请求会得到「加了提示词但没有 JSON」的响应。
      // ⇒ 这里告诉调用方该服务是否支持 AI，由调用方决定走不走词典分支。
      const isAI = service.isAI === true
      const canLookupDictionary =
        message.payload.isWord === true || /^[A-Za-z][A-Za-z'-]*$/.test(message.payload.text.trim())
      const dictionaryPromise =
        isFreeSelection && canLookupDictionary
          ? lookupYoudaoDictionary(message.payload.text).catch(() => null)
          : Promise.resolve(null)
      try {
        const outcome = await service.translateWithRetry({
          text: [message.payload.text],
          from: message.payload.from,
          to: message.payload.to,
          ...(message.payload.promptOverride && isAI
            ? { promptOverride: message.payload.promptOverride }
            : {}),
        })
        const result = outcome.text[0] ?? ''
        if (!result.trim()) {
          return fail('empty_response', '服务返回了空译文。')
        }
        const dictionary = isFreeSelection ? await dictionaryPromise : null
        return ok({
          text: result,
          serviceId: requestedService,
          isAI,
          ...(dictionary ? { dictionary } : {}),
        })
      } catch (error) {
        const details = (error as { errors?: { message: string }[] }).errors
        const first = details?.[0]?.message
        return fail(
          'selection_translate_failed',
          first ?? (error instanceof Error ? error.message : String(error)),
        )
      }
    }

    // 智能提取术语（原版 `articleTerminology`）：只在 AI 服务上执行，
    // 非 AI 直接返回空（不发任何网络请求，避免白跑一次整段翻译）。
    case 'terms:extract': {
      const ctx = await collectResolveContext()
      const resolved = resolveService(message.payload.service, ctx)
      if (!resolved) return ok({ terms: [], isAI: false })
      const { settings: globalAi } = await store.getAiSettings()
      const aiCommon = resolveAiSettings(
        message.payload.service,
        globalAi,
        ctx.customProviders,
        ctx.builtinOverrides,
      )
      const merged = applyAiCommonSettings(resolved.config, aiCommon)
      const service = createService(resolved.factory, merged)
      if (!service || service.isAI !== true) return ok({ terms: [], isAI: false })
      const prompt = buildArticleTermPrompt(message.payload.to, message.payload.text)
      // 提取是增强能力：给一个**远小于正常翻译**的硬超时（8s），
      // 避免慢服务 / 重试占着并发槽位；content 侧也不等待它（非阻塞）。
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 8000)
      try {
        const outcome = await service.translateWithRetry({
          text: [message.payload.text],
          from: message.payload.from,
          to: message.payload.to,
          promptOverride: prompt,
          signal: controller.signal,
        })
        return ok({ terms: parseExtractedTerms(outcome.text[0] ?? ''), isAI: true })
      } catch {
        // 提取失败不影响正常翻译（content 侧按空列表继续）。
        return ok({ terms: [], isAI: true })
      } finally {
        clearTimeout(timer)
      }
    }

    case 'credential:set': {
      await store.setCredential(message.payload.providerId, message.payload.apiKey)
      return ok({ providerId: message.payload.providerId })
    }

    case 'credential:delete': {
      await store.deleteCredential(message.payload.providerId)
      return ok({ providerId: message.payload.providerId })
    }

    // —— SPEC §4：AI 引擎配置界面 ——

    case 'provider:list': {
      const { providers, diagnostics } = await store.getCustomProviders()
      const credentialIds = await store.getCredentialIds()
      return ok({ providers, credentialIds, diagnostics })
    }

    case 'provider:replace': {
      const result = await store.setCustomProviders(message.payload.providers)
      if (result.diagnostics.length > 0) {
        return fail('invalid_provider', result.diagnostics.map((d) => d.message).join('；'))
      }
      await refreshProviderHeaderRules()
      return ok({ providers: result.providers })
    }

    case 'provider:create': {
      const { providers } = await store.getCustomProviders()
      const incoming = message.payload.provider
      if (providers.some((p) => p.providerId === incoming.providerId)) {
        return fail('duplicate_provider', `Provider ID 重复：${incoming.providerId}`)
      }
      const result = await store.setCustomProviders([...providers, incoming])
      if (result.diagnostics.length > 0) {
        return fail('invalid_provider', result.diagnostics.map((d) => d.message).join('；'))
      }
      // 新提供商可能指向新域名 ⇒ 立刻补上请求头规则（否则首次测速仍带扩展 Origin）
      await refreshProviderHeaderRules()
      return ok({ providers: result.providers })
    }

    case 'provider:update': {
      const { providers } = await store.getCustomProviders()
      const index = providers.findIndex((p) => p.providerId === message.payload.providerId)
      if (index < 0) {
        return fail('not_found', `找不到提供商：${message.payload.providerId}`)
      }
      const incoming = message.payload.provider
      if (
        incoming.providerId !== message.payload.providerId &&
        providers.some((p, i) => i !== index && p.providerId === incoming.providerId)
      ) {
        return fail('duplicate_provider', `Provider ID 重复：${incoming.providerId}`)
      }
      const next = providers.slice()
      next[index] = incoming
      const result = await store.setCustomProviders(next)
      if (result.diagnostics.length > 0) {
        return fail('invalid_provider', result.diagnostics.map((d) => d.message).join('；'))
      }
      // apiUrl 可能被改到新域名 ⇒ 重算规则
      await refreshProviderHeaderRules()
      return ok({ providers: result.providers })
    }

    case 'provider:delete': {
      const { providers } = await store.getCustomProviders()
      const result = await store.setCustomProviders(
        providers.filter((p) => p.providerId !== message.payload.providerId),
      )
      // 凭据随提供商一起删除（SPEC §4.7：凭据按 Provider ID 派生）
      await store.deleteCredential(message.payload.providerId)
      // 删掉提供商 ⇒ 它的规则也要一起消失（否则残留规则无主）
      await refreshProviderHeaderRules()
      return ok({ providers: result.providers })
    }

    case 'provider:fetch-models': {
      const payload = message.payload
      let apiKey = payload.apiKey
      if (!apiKey && payload.providerId) {
        const { credentials } = await store.getCredentials()
        apiKey = credentials[payload.providerId]?.apiKey
      }
      // 失败也用 ok 返回：UI 依据 `error` 提示，且**必须保留**已填模型目录
      const result = await fetchProviderModels({
        apiUrl: payload.apiUrl,
        apiProtocol: payload.apiProtocol,
        apiKey,
        endpointPath: payload.endpointPath,
      })
      return ok(result)
    }

    case 'ai-settings:get': {
      const { settings, diagnostics } = await store.getAiSettings()
      // 一并返回出厂默认值，供设置页「恢复默认」使用（UI 不引入 zod）
      return ok({
        value: settings,
        defaults: aiCommonSettingsSchema.parse({}),
        diagnostics,
      })
    }

    case 'ai-settings:set': {
      const { settings, diagnostics } = await store.setAiSettings(message.payload.patch)
      if (diagnostics.length > 0) {
        return fail(
          'invalid_ai_settings',
          diagnostics.map((d) => `${d.path}: ${d.message}`).join('；'),
        )
      }
      return ok({ value: settings })
    }

    case 'service-ai-settings:get': {
      // 服务级 AI 通用设置（2026-11-14）：读**指定服务**那一份。
      const { settings: globalAi } = await store.getAiSettings()
      const ctx = await collectResolveContext()
      const resolvedAi = resolveAiSettings(
        message.payload.serviceId,
        globalAi,
        ctx.customProviders,
        ctx.builtinOverrides,
      )
      // 返回**完整**设置（options 表单要回填全部字段）+ 出厂默认值
      return ok({
        value: resolvedAi,
        defaults: aiCommonSettingsSchema.parse({}),
        enableAiContext: resolvedAi.enableAiContext,
      })
    }

    case 'service-ai-settings:set': {
      // 写入**指定服务**的 AI 通用设置（2026-11-14 服务级改造）。
      // 原版 popup 的「启用 AI 精翻」写的就是 `translationServices[id].enableAIContext`
      // ⇒ 每个服务各存一份，互不影响。
      const { serviceId, patch } = message.payload
      const ctx = await collectResolveContext()
      const { settings: globalAi } = await store.getAiSettings()
      const base = resolveAiSettings(serviceId, globalAi, ctx.customProviders, ctx.builtinOverrides)
      // 用 zod 校验 patch：**只校验并取回调用方真正传入的键**。
      //
      // ⚠️ 不能用 `aiCommonSettingsSchema.partial()`：Zod v4 的 `.partial()`
      // 只把字段标成 optional，字段自身的 `.default(...)` 仍然生效 ⇒ 传
      // `{ limit: 9 }` 会解析出**全部 14 个键**（其余被填成出厂值），
      // 于是 `{ ...base, ...parsed.data }` 把用户已设的 `enableAiContext: true`
      // 重置成 `false`（实测，F-334）。这与「只改传入字段」的语义相反，
      // 且属于数据丢失级缺陷（同 F-311~315 一类）。
      //
      // ⇒ 按 `shape` 逐键校验：只对 patch 里出现的键做 `safeParse`，
      //    缺失的键保持 `base` 的原值。
      const shape = aiCommonSettingsSchema.shape as Record<
        string,
        {
          safeParse: (v: unknown) => {
            success: boolean
            data?: unknown
            error?: { issues: { path: PropertyKey[]; message: string }[] }
          }
        }
      >
      const accepted: Record<string, unknown> = {}
      const issues: string[] = []
      for (const [key, value] of Object.entries(patch ?? {})) {
        const field = shape[key]
        if (!field) continue // 未知字段 ⇒ 丢弃（与 looseObject 的宽容一致）
        const one = field.safeParse(value)
        if (one.success) accepted[key] = one.data
        else {
          for (const issue of one.error?.issues ?? []) {
            issues.push(`${[key, ...issue.path.map(String)].join('.')}: ${issue.message}`)
          }
        }
      }
      if (issues.length > 0) return fail('invalid_ai_settings', issues.join('；'))
      const next = { ...base, ...accepted }

      // 自定义提供商 ⇒ 写进它的 aiSettings
      const custom = ctx.customProviders.find((p) => p.providerId === serviceId)
      if (custom) {
        const providers = ctx.customProviders.map((p) =>
          p.providerId === serviceId ? { ...p, aiSettings: next } : p,
        )
        await store.setCustomProviders(providers)
        return ok({ serviceId, aiSettings: next })
      }

      // 内置目录提供商 ⇒ 写进 builtinProviderOverrides[serviceId].aiSettings
      const { settings: userSettings } = await store.getSettings()
      const overrides = (userSettings as Record<string, unknown>).builtinProviderOverrides
      const overridesObj =
        overrides && typeof overrides === 'object'
          ? (overrides as Record<string, Record<string, unknown>>)
          : {}
      await store.setSettings({
        builtinProviderOverrides: {
          ...overridesObj,
          [serviceId]: { ...(overridesObj[serviceId] ?? {}), aiSettings: next },
        },
      })
      return ok({ serviceId, aiSettings: next })
    }

    case 'detect:language': {
      // 逐段源语言检测（DESIGN §3.5）。在 **Service Worker 内**逐条跑 CLD，
      // 协议不变：`{ results: [{ text, lang }] }`，`lang` 已过 `wr()` 归一化。
      const results = await Promise.all(
        message.payload.texts.map(async (text) => ({
          text,
          lang: await detectLanguageWithCld(text),
        })),
      )
      return ok({ results })
    }

    // 原版 `toggleEnableEditTranslation`（content_main/entry.js:26402，More 抽屉 B6）：
    // 持久化开关 + 转发给当前标签页的 content（立即同步已有译文容器的可编辑态）。
    case 'edit:toggle': {
      const enabled = message.payload?.enabled === true
      await store.setSettings({ enableEditTranslation: enabled })
      const tabId = await resolveTabId(message.payload, sender)
      if (tabId !== undefined) {
        try {
          await chrome.tabs.sendMessage(tabId, {
            type: 'edit:state-changed',
            payload: { enabled },
          })
        } catch {
          // 页面未加载：忽略
        }
      }
      return ok({ enabled })
    }

    case 'toggle:mode': {
      // 原版 popup 的 `Qde()` / 抽屉 `X()`：**先写配置**，再
      // `sendMessageToContent("switchTranslationMode", …)` —— content 侧
      // 若页面未翻译会直接开翻，已翻译则用缓存重渲染。
      await store.setSettings({ translationMode: message.payload.mode })
      const tabId = await resolveTabId(message.payload, sender)
      if (tabId !== undefined) {
        // 与 translate:page 同一套自愈：扩展 reload 后已打开的标签页里没有
        // 监听器，此时模式切换同样要能注入并生效。
        let tabUrl: string | undefined
        try {
          tabUrl = (await chrome.tabs.get(tabId))?.url
        } catch {
          tabUrl = undefined
        }
        if (await ensureContentScript(tabId, tabUrl)) {
          try {
            await chrome.tabs.sendMessage(tabId, {
              type: 'mode:changed',
              payload: { mode: message.payload.mode },
            })
          } catch {
            // 页面正在导航：内容脚本会在新文档里重新初始化
          }
        }
      }
      // ⚠️ 此前返回的是 `settings.translationMode`（**写之前的旧值**），
      // popup 用它同步图标 ⇒ 图标永远慢一拍。返回本次目标模式。
      return ok({ mode: message.payload.mode })
    }

    case 'rule:match': {
      // 与 `applySiteRules` 共用同一份匹配算法（原先是空数组 stub）
      const result = await matchSiteRules(message.payload.url)
      return ok({
        ruleIds: result.matched.map((rule) => rule.id),
        total: result.total,
        matched: result.matched,
        // 站点建议的翻译模式（原版 `ctx.rule.translationMode`）：popup 的
        // 「双语/仅译文」按钮 tooltip 用它区分「站点建议 vs 用户设置」。
        translationMode: result.translationMode,
      })
    }

    case 'translate:with-service': {
      const { settings } = await store.getSettings()
      const pageUrl = message.payload.url ?? sender.tab?.url ?? ''
      const mergedForAccurate = await applySiteRules(settings, pageUrl)
      // 站点精翻预设（原版 popup `zI()`）：内容脚本可能未按覆盖后的服务发请求
      // （例如旧页面 / 快捷入口），后台再按页面 URL 解析一次，保证服务解析、
      // AI 通用设置与专家投影均使用预设服务。
      const accuratePreset = resolveAccuratePreset(mergedForAccurate, pageUrl)
      const effectiveServiceId =
        accuratePreset?.translationService ?? message.payload.service ?? settings.translationService
      // 2026-11-13：动态服务解析。此前 `isSupportedService()` 不认识
      // 自定义提供商 / 目录提供商 id ⇒ **静默降级**到免费引擎，
      // 用户配置的服务永远不生效。现在解析不到就明确报错。
      const resolveCtx = await collectResolveContext()
      const resolved = resolveService(effectiveServiceId, resolveCtx)
      if (!resolved) {
        return fail(
          'unsupported_service',
          `服务不可用：${effectiveServiceId} 未配置或不存在，请在设置页配置后再试。`,
        )
      }
      const chain = [resolved.factory]
      // 2026-11-13：`translateWithFallback` 用 chain 里的 id 作**工厂键**，
      // 动态服务（自定义提供商 / 目录提供商）的 id ≠ 工厂键 ⇒ 用 factory
      // 作链内标识，返回的 serviceId 再映射回用户服务 id。
      const SERVICE_ID_BACK = effectiveServiceId
      // 服务层 `Mb()`（中英空格后处理）需要「本次请求是否 HTML 形态」。
      // 原版传 `translationInstance.isRichTranslate`，即 `wc()` 按
      // 服务配置 + 站点规则 + 翻译模式算出的值；此前用裸
      // `enableRichTranslate`，站点规则覆盖时分支选错 ⇒ 措辞差异。
      // `config:get` 已经用同一套 `applySiteRules` 给 content 算过，
      // 这里保持一致，保证「请求体形态」与「译文后处理」用同一个标志。
      const mergedForRich = await applySiteRules(settings, pageUrl)
      // SAFETY: 同上：`generalRule` 字段类型未收窄 ⇒ 显式断言为记录后取值。
      const ruleEnableRich = (mergedForRich.generalRule as unknown as Record<string, unknown>)
        .enableRichTranslate
      const richConfig = computeRichConfig(
        resolved.config,
        mergedForRich.translationMode,
        ruleEnableRich,
      )
      // 服务配置（内置配置；服务端的**服务定义**与内置逐字段相同，
      // 差异只在站点规则 —— 见 registry 的 `getServiceConfig` 注释）。
      // 用户级 AI 通用设置（SPEC §4.5）只覆盖 `extends === 'ai'` 的服务，
      // 免费引擎保持原样 ⇒ 对比矩阵零回归。
      const ruleRecordForPolicy = mergedForAccurate.generalRule as unknown as Record<
        string,
        unknown
      >
      const aiBatchPolicy = normalizeAiBatchPolicy(ruleRecordForPolicy.aiBatchPolicy)
      const { settings: globalAi } = await store.getAiSettings()
      // AI 通用设置取**当前服务**那一份（2026-11-14 服务级改造）：
      // 原版挂在 `translationServices[id]` 下 ⇒ 不同服务互不影响
      // （popup 的「启用 AI 精翻」写的也是同一个字段）。
      const aiCommon = applyAccurateToAiCommon(
        resolveAiSettings(
          effectiveServiceId,
          globalAi,
          resolveCtx.customProviders,
          resolveCtx.builtinOverrides,
        ),
        accuratePreset,
      )
      const termsPrompt = appendArticleTermsPrompt(
        buildTermsPrompt(settings, pageUrl),
        message.payload.terms,
      )
      // 2026-11-13：AI 上下文（`enableAIContext`）—— 原版由服务端提示词填充
      // `{{title_prompt}}` / `{{summary_prompt}}`；本项目用 content 传来的
      // 页面标题 + 摘要本地等价注入。
      const context = message.payload.context
      const contextPrompt =
        context && aiCommon.enableAiContext
          ? `${context.titlePrompt ?? ''}${context.summaryPrompt ?? ''}`
          : ''
      // 2026-11-13：服务配置来自动态解析（含凭据注入），免费引擎保持原样。
      const serviceConfigs: Record<string, ServiceConfig> = {}
      {
        const merged = applyAiCommonSettings(resolved.config, aiCommon)
        serviceConfigs[resolved.factory] =
          resolved.config.extends === 'ai'
            ? {
                ...merged,
                ...(termsPrompt ? { termsPrompt } : {}),
                aiBatchPolicy,
              }
            : merged
      }
      // ⚠️ **源语言必须归一**（2026-11-03 修）：
      // 逐段语言检测可能返回 `und`（undetermined）——
      // 原样发给引擎 → Bing `?from=und` → **400** → 那一批段落一个都没译
      // （实测 Chrome P4：104 个请求里 9 个 400，全是 `from=und`）。
      // `normalizeLangCode` 把 `und` / 未知码统一归到 `auto`（引擎自测）。
      const from = normalizeLangCode(message.payload.from ?? settings.sourceLanguage)
      const to = message.payload.to

      // AI 专家（原版 `B6()` @1457044）。
      //
      // ⚠️ **顺序照原版逐字**（集成测试抓到过写反）：
      // ```js
      // if (u) { Object.assign(i, Vk(db({...u, env:d}, u.langOverrides, r), i.aiBatch)) }  // ① 专家投影
      // i = db(i, i.langOverrides, r)                                                     // ② 服务级分语言覆盖
      // u && (i.aiBatch = gb({ aiBatch: i.aiBatch }, s))                                  // ③ aiBatch 归一
      // ```
      // ⇒ **服务级 `langOverrides` 在专家投影之后** ⇒ 命中 `auto2zh-CN` 时
      // 「翻译为简体中文：」**覆盖**专家的 `prompt` / `systemPrompt`（原版行为）。
      //
      // `assistantId` 我方承载于 AI 通用设置（出厂 `common`）。
      {
        const assistantId = aiCommon.assistantId
        const fallbackAssistantId = (aiCommon as unknown as Record<string, unknown>)
          .fallbackAssistantId
        if (assistantId && assistantId !== 'common') {
          // ⚠️ **先合并、再套补丁**（原版 `content_main.js` @1462521 逐字顺序）：
          // ```js
          // let J = await Ti(), ee = mWe(J, r)
          // J.aiAssistants = pWe(ee, r)
          // ```
          // 补丁只含 `[+]x` / `[-]x` 增删 token，**不按 `order` 重排**（`order` 只服务设置页表单）。
          const candidates = applyAssistantMatchesPatch(
            mergeAssistantLists(settings.aiAssistants ?? [], settings.customAiAssistants ?? []),
            settings.aiAssistantsMatches,
          )
          for (const [key, config] of Object.entries(serviceConfigs)) {
            if (config.extends !== 'ai') continue
            const expert = resolveAssistantForService(
              {
                url: pageUrl,
                sourceLanguage: from,
                targetLanguage: to,
                translationService: effectiveServiceId,
              },
              candidates,
              assistantId,
              typeof fallbackAssistantId === 'string' ? fallbackAssistantId : null,
            )
            if (!expert) continue
            // 专家自身的分语言覆盖（原版 `db({...u, env:d}, u.langOverrides, r)`）。
            const withLangOverrides = applyLangOverrides(
              expert as unknown as Record<string, unknown>,
              { sourceLanguage: from, targetLanguage: to },
            )
            serviceConfigs[key] = applyAssistantToServiceConfig(
              config,
              withLangOverrides as typeof expert,
            )
          }
        }
      }

      // ⚠️ **分语言提示词**（原版 `F3()`，2026-11-22 真实 MiniMax 抓包取证）：
      // 原版按 `${源语言}2${目标语言}` 逐对换提示词（`auto2zh-CN` ⇒
      // 「翻译为简体中文：」）⇒ 请求体与通用提示词不同。
      // 必须在**注入上下文之前**套（原版 `F3()` 在拼 `env` 之前）。
      for (const [key, config] of Object.entries(serviceConfigs)) {
        if (config.extends !== 'ai') continue
        serviceConfigs[key] = applyLangOverrides(config, {
          sourceLanguage: from,
          targetLanguage: to,
        })
      }

      // AI 上下文注入提示词（仅 AI 服务；`{{title_prompt}}` / `{{summary_prompt}}`）
      //
      // ⚠️ **2026-11-21**：批量请求实际用的系统提示词是
      // `aiBatch.taskSystemPrompt`（原版 `_translate()`）⇒ 上下文必须注到
      // **它**上面，否则页面标题 / 摘要进不了请求（单测
      // `tests/entry/display-style.test.ts` 抓到了这个回归）。
      if (contextPrompt) {
        for (const [key, config] of Object.entries(serviceConfigs)) {
          if (config.extends !== 'ai') continue
          serviceConfigs[key] = {
            ...config,
            systemPrompt: appendContext(
              typeof config.systemPrompt === 'string' ? config.systemPrompt : '',
              contextPrompt,
            ),
            multipleSystemPrompt: appendContext(
              typeof config.multipleSystemPrompt === 'string' ? config.multipleSystemPrompt : '',
              contextPrompt,
            ),
            aiBatch: config.aiBatch
              ? {
                  ...config.aiBatch,
                  taskSystemPrompt: appendContext(
                    typeof config.aiBatch.taskSystemPrompt === 'string'
                      ? config.aiBatch.taskSystemPrompt
                      : '',
                    contextPrompt,
                  ),
                  // 批量路径的**用户**提示词也要带上下文
                  // （原版把标题 / 摘要放进 `{{title_prompt}}` 占位符）。
                  userPrompt: appendContext(
                    typeof config.aiBatch.userPrompt === 'string' ? config.aiBatch.userPrompt : '',
                    contextPrompt,
                  ),
                }
              : config.aiBatch,
          }
        }
      }
      // 批次限额（DESIGN §2.7）：内容脚本已按同一限额切批，
      // 这里再切一次是**幂等**兜底（防止调用方送整页）。
      // 2026-11-18（v0.0.32）：必须用**合并了 aiBatch 的服务配置**算限额 ——
      // 用未合并的 resolved.config 会把内容脚本送来的 16 段大批再切成 4 段小批，
      // 抵消前端切批优化 ⇒ 请求数翻 4 倍、MiniMax 奇慢（用户实测、对照原插件）。
      const effectiveConfig = serviceConfigs[resolved.factory] ?? resolved.config
      const limits = batchLimitsFor(resolved.factory, effectiveConfig)
      const batches = splitByLimits(message.payload.texts, limits)

      const texts: string[] = []
      const serviceIds: string[] = []
      const newTerms: Array<{ source: string; target: string }> = []
      let lastError: unknown
      // 原版 B5：相同（服务 / 语言对 / 文本）的译文直接复用缓存，不再发引擎。
      // 出厂 `cache.enabled = true`、`cacheMaxAgeDay = 30`。
      const cacheEnabled = settings.cache?.enabled !== false
      const maxAgeDay = settings.cacheMaxAgeDay ?? 30
      // 并发翻译各批（对齐原版 lZ 的 Promise.allSettled）：按 batch index 归位，
      // 保证 texts 顺序与输入一致（内容脚本按 index 回填）。
      // 并发上限严格对齐原版 getConcurrencyLimit()（`background/entry.js:18242`）：
      // 服务配了 `concurrencyLimit` 用它（原版 google/bing = 50），
      // 未配则用**服务类自己的默认值** —— 基类 `Re` 是 200（`:18239`），
      // AI 基类 `Dg`（`:25051-26912`）**未覆写** ⇒ 同为 200。
      // ⚠️ 2026-11-30 复核：此前这里与 `ais.ts` 的注释把 `:21237` 的 4 当成
      // AI 默认值，实际那是**浏览器翻译服务** `Mg`；AI 服务不该被压到 4。
      const concurrency = resolveConcurrencyLimit(resolved.factory, effectiveConfig)

      const batchResults = await mapWithConcurrency(batches, concurrency, async (batch) => {
        try {
          /** 缓存命中：按 batch 原下标放置译文；未命中为 null。 */
          const cached: (string | null)[] = batch.map((text) =>
            cacheEnabled
              ? getCachedTranslation(cacheKey(text, from, to, SERVICE_ID_BACK), maxAgeDay)
              : null,
          )
          const missIndex = batch.map((_, index) => index).filter((index) => cached[index] === null)
          if (missIndex.length === 0) {
            return {
              full: cached as string[],
              serviceId: SERVICE_ID_BACK,
              terms: [] as Array<{ source: string; target: string }>,
            }
          }
          const outcome = await translateWithFallback(chain, serviceConfigs, {
            text: missIndex.map((index) => batch[index]),
            from,
            to,
            rich: richConfig?.htmlForm ?? undefined,
          })
          // 写回缓存（原版 k9）：只缓存非空的译文。
          if (cacheEnabled) {
            missIndex.forEach((batchIndex, i) => {
              const translated = outcome.result.text[i]
              if (translated) {
                setCachedTranslation(
                  cacheKey(batch[batchIndex], from, to, SERVICE_ID_BACK),
                  translated,
                )
              }
            })
          }
          // 按原 batch 顺序组装：命中用缓存、未命中用新译文。
          const full: string[] = new Array(batch.length)
          const outcomeService =
            outcome.serviceId === resolved.factory ? SERVICE_ID_BACK : outcome.serviceId
          cached.forEach((value, index) => {
            full[index] = value ?? outcome.result.text[missIndex.indexOf(index)] ?? ''
          })
          return {
            full,
            serviceId: outcomeService,
            terms: outcome.result.terms ?? [],
          }
        } catch (error) {
          lastError = error
          // ⚠️ **必须记日志**：整批失败时这一批的段落**一个都不会被翻译**
          // （占位空串 = 未翻译），页面上表现为「整段漏译」，
          // 而页面侧（content script）看不到任何错误 ⇒ 极难定位。
          // 2026-12-22：上游/网络失败属预期错误（页面已有内联错误与重试），
          // 用 warn 记录，避免把每次失败都堆进扩展「错误」页。
          console.warn(
            '[background] 翻译批次失败：',
            error instanceof Error ? error.message : String(error),
            '段数：',
            batch.length,
            '首段：',
            JSON.stringify(batch[0] ?? '').slice(0, 120),
          )
          const details = (
            error as { errors?: { serviceId: string; code: string; message: string }[] }
          ).errors
          if (details?.length) {
            for (const item of details) {
              console.warn('[background]   引擎失败详情：', item.serviceId, item.code, item.message)
            }
          }
          // 单批失败不影响其它批：占位空串保持下标对齐（内容脚本按空串计错）
          return {
            full: batch.map(() => ''),
            serviceId: SERVICE_ID_BACK,
            terms: [] as Array<{ source: string; target: string }>,
          }
        }
      })
      // 按批次顺序展平（并发归位）
      for (const result of batchResults) {
        texts.push(...result.full)
        serviceIds.push(...result.full.map(() => result.serviceId))
        if (result.terms.length > 0) newTerms.push(...result.terms)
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
      return ok({
        serviceId: serviceIds[0] ?? effectiveServiceId,
        serviceIds,
        text: texts,
        ...(newTerms.length > 0 ? { newTerms } : {}),
      })
    }

    // F-385：有道公开词典 / 语音代理。内容脚本在第三方页面受 CORS 限制
    // （dict.youdao.com 不返回 Access-Control-Allow-Origin），原版通过
    // background 的 `fetchStream` 端口转发（content_main.js:3665872 →
    // background.js:1865395）；这里等价收口为一条消息，URL 白名单硬编码，
    // 不新增权限（已有 <all_urls> host_permissions）。
    case 'youdao:fetch': {
      const { kind, text } = message.payload
      const word = text.trim().replace(/^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/gu, '')
      if (!/^[A-Za-z][A-Za-z'-]*$/.test(word)) {
        return fail('invalid_text', '仅支持英文单词查询')
      }
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 3000)
      try {
        if (kind === 'phonetics') {
          // 浏览器扩展的 fetch 带 Origin: chrome-extension://...，有道 jsonapi_s
          // 对该 Origin 返回 403；GET jsonapi 与 dictvoice 一样允许（实测 200）。
          const res = await fetch(`https://dict.youdao.com/jsonapi?q=${encodeURIComponent(word)}`, {
            signal: controller.signal,
          })
          if (!res.ok) return fail('youdao_failed', `有道词典 HTTP ${res.status}`)
          return ok({ phonetics: parseYoudaoPhonetics(await res.json()) })
        }
        // 原版 `dIt()` @content_main.js:3305170：dictvoice type=2 美音、type=1 英音。
        const type = kind === 'audio-uk' ? '1' : '2'
        const res = await fetch(
          `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(word)}&type=${type}`,
          { signal: controller.signal },
        )
        if (!res.ok) return fail('youdao_failed', `有道语音 HTTP ${res.status}`)
        const bytes = new Uint8Array(await res.arrayBuffer())
        let binary = ''
        for (let i = 0; i < bytes.length; i += 0x8000) {
          binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
        }
        return ok({
          base64: btoa(binary),
          mimeType: res.headers.get('content-type') || 'audio/mpeg',
        })
      } catch {
        return fail('youdao_failed', '有道词典 / 语音请求失败')
      } finally {
        clearTimeout(timer)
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

/**
 * 快捷键（DESIGN §13.1：manifest 的 7 条 command）。
 *
 * 原版 `background.js` 的 `VM(command)` 把命令名原样转给 content 分发，
 * 由页面当前状态决定「翻译 / 切换范围 / 还原 / 切模式」。我方此前在这里
 * 统一改成 `translate:page` ⇒ 已翻译页面按 `toggle*` 只会反复重译，无法还原
 * （2026-12-17 修复）⇒ 现在与 popup 路径区分：popup 的「翻译」仍走
 * `translate:page`，键盘命令统一发 `shortcut:command` 给内容脚本执行。
 */

/**
 * 允许由 `chrome.commands.onCommand` 转发的命令白名单（与 manifest 的
 * 7 条 command 一一对应；未知命令一律拒绝，不再落进整页翻译）。
 *
 * ⚠️ 本表必须与 `public/manifest.json` 的 `commands` 一致 ——
 * 由 `tests/entry/background-entry.test.ts` 的「manifest 的 command 全部可派发」
 * 一例钉死。
 */
const SHORTCUT_COMMANDS = new Set([
  'toggleTranslatePage',
  'toggleTranslateTheWholePage',
  'toggleTranslateToThePageEndImmediately',
  'toggleTranslateTheMainPage',
  'toggleOnlyTransation',
  'toggleTranslationMask',
  'toggleMouseHoverTranslateDirectly',
])

/** 读取浏览器实际命令快捷键（原版 `xu()`：`chrome.commands.getAll()`）。 */
async function readBrowserCommandShortcuts(): Promise<Record<string, string>> {
  const commandsApi = (
    globalThis as {
      chrome?: {
        commands?: { getAll?: () => Promise<Array<{ name?: string; shortcut?: string }>> }
      }
    }
  ).chrome?.commands
  if (!commandsApi || typeof commandsApi.getAll !== 'function') return {}
  try {
    const list = await commandsApi.getAll()
    const map: Record<string, string> = {}
    for (const item of list ?? []) {
      if (!item?.name) continue
      map[item.name] = normalizeShortcut(item.shortcut ?? '')
    }
    return map
  } catch {
    return {}
  }
}

chrome.commands?.onCommand.addListener((command) => {
  void (async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    if (!tab?.id) return

    const { settings } = await store.getSettings()
    const shortcutOverrides = settings.shortcuts ?? {}
    let dispatchCommand = command
    // 原版 `wN()` + `Xue()` + `$ue()`：
    // `onCommand` 只说明某条浏览器命令被触发；原版先用 `chrome.commands.getAll()`
    // 拿该命令的**实际浏览器绑定键**，再去生效 shortcuts 里找同键的录制命令：
    // - 命中 ⇒ 派发命中命令（可能不是浏览器触发的那条）；
    // - 浏览器绑定为空/未命中，且该命令在 raw 配置里有显式 `shortcuts` 条目 ⇒
    //   忽略（配置录制值接管，由内容脚本 keydown 处理）；
    // - 否则 ⇒ 按浏览器命令本身派发。
    // 浏览器托管命令（原版 `ho()`：toggleTranslatePage/toggleSidePanel）直接派发。
    if (command !== 'toggleTranslatePage' && command !== 'toggleSidePanel') {
      const browserShortcuts = await readBrowserCommandShortcuts()
      const browserKey = shortcutCompareKey(browserShortcuts[command] ?? '')
      let matched: string | null = null
      if (browserKey) {
        for (const candidate of SHORTCUT_COMMANDS) {
          if (candidate === 'toggleTranslatePage') continue
          const overridden = Object.prototype.hasOwnProperty.call(shortcutOverrides, candidate)
          const value = overridden
            ? normalizeShortcut(shortcutOverrides[candidate] ?? '')
            : (browserShortcuts[candidate] ?? '')
          if (value && shortcutCompareKey(value) === browserKey) {
            matched = candidate
            break
          }
        }
      }
      if (matched) {
        dispatchCommand = matched
      } else if (Object.prototype.hasOwnProperty.call(shortcutOverrides, command)) {
        return
      }
    }

    // ⚠️ 2026-12-08（F-330）/ 2026-12-17：**未显式处理的命令不得落进整页翻译**。
    // 白名单与 `public/manifest.json` 的 7 条 command 一致；其余一律拒绝。
    if (!SHORTCUT_COMMANDS.has(dispatchCommand)) {
      console.warn(`[background] 未知快捷键命令「${dispatchCommand}」：已忽略（不翻译整页）`)
      return
    }

    // 原版 `background.js` 的 `VM(command)`：
    // ```js
    // function VM(e,t,r){ if(["toggleSidePanel"].includes(e)){...return}
    //   await xe("content",{method:e,data:{trigger:"shortcut"}}) }
    // ```
    // ⇒ 命令名**原样**转给 content 侧分发（由页面当前状态决定「翻译 / 切换范围 /
    // 还原 / 切模式」），而不是在这里统一 `translate:page` —— 后者会让已翻译
    // 页面上的 `toggle*` 命令反复重译，永远无法「再按一次还原原文」
    // （原版 `toggleTranslatePage` / `nXe` / `X$e` / `rXe` 都是 toggle）。
    let tabUrl: string | undefined
    try {
      tabUrl = (await chrome.tabs.get(tab.id))?.url
    } catch {
      tabUrl = undefined
    }
    if (!(await ensureContentScript(tab.id, tabUrl))) return
    try {
      // 原版 `gO()` → `Ee("content", {method,data})`：`Ee` 的 target 没有
      // `topFrame:true`（`BE` 得到 `targetTopFrame:false`）⇒ `dispatchMessage`
      // 里 `s = i ? {frameId:0} : void 0` 落到 `undefined` ⇒
      // `tabs.sendMessage(tabId, msg, undefined)` 广播给**所有帧**（顶层与 iframe
      // 各自的 content 都执行一次，和 `translate:start` 同口径）。
      // D-214 曾误以为这里带 `{frameId:0}`；实测/源码复核后改回广播。
      await chrome.tabs.sendMessage(tab.id, {
        type: 'shortcut:command',
        payload: { command: dispatchCommand },
      })
    } catch {
      // 页面未加载 / 正在导航 / 无 content 脚本：忽略（与其它命令同策）
    }
  })()
})

/**
 * 右键菜单（2026-11-17 · 按**原版 v1.34.4 源码 + 用户三张验收截图**重构；
 *  2026-11-29 · F-106 按原版 v1.35.4 补齐扩展按钮右键项）。
 *
 * 原版 `background/entry.js:7373-7400` 的 `const Mp` 数组注册 **4 条**：
 * ```js
 * const Mp = [
 *   { id: "toggleTranslatePage", contexts: ["page","frame","selection", ...contexts] },
 *   { id: ra, contexts: ["image"] },   // ra = translateMangaMenuId
 *   { id: v0, contexts },              // v0 = openOptionsPage
 *   { id: w0, contexts }               // w0 = translateLocalPdfFile
 * ];
 * // contexts = k$() ? ["action"] : ["browser_action", "page_action"]
 * //   （k$() = mn() && !isSafari()；Chrome/Edge 走 browser_action/page_action）
 * ```
 *
 * ⇒ **页面右键**（page/frame/selection）只有 `toggleTranslatePage` 一条，
 *   随状态翻转「翻译当前网页」⇄「显示原文」；用户 2026-11-17 三张验收图印证。
 * ⇒ **扩展按钮右键**（browser_action/page_action）另有 `openOptionsPage`
 *   「打开设置页」（`W("browser.openOptionsPage")`，entry.js:7561-7568）。
 *
 * ⚠️ **不做**的两条（SPEC §3.2 排除项）：
 * - `translateMangaMenuId`（contexts: image）⇒ 漫画/图片翻译；
 * - `translateLocalPdfFile`（contexts: action）⇒ PDF 翻译。
 *
 * ⚠️ **有意差异（工程例外，登记于 ALIGNMENT D-028 第 1 条）**：
 * ① **快捷键**：原版 `Alt+A` 会与本机原版扩展**全局冲突**，本项目改用
 *    `Alt+Shift+A`，标题动态读 manifest ⇒ 显示 `⌥+⇧+A`。
 * ② **菜单 ID**：原版 id `toggleTranslatePage` 与本机原版扩展同名，为避免
 *    Chrome 扩展间潜在的注册冲突，本项目用带前缀的 `imt-agent-toggle-page`。
 *
 * 与 popup / 快捷键走**同一条** `handleMessage()`，保证三入口行为等价。
 * ⚠️ MV3 Service Worker 每次唤醒都会重跑顶层代码 ⇒ 先 removeAll 再重建。
 */
const MENU_TOGGLE_ID = 'imt-agent-toggle-page'
/** 原版 `v0` = `openOptionsPage`（`background/le.js:241`）。 */
const MENU_OPEN_OPTIONS_ID = 'imt-agent-open-options'

/**
 * 「启用右键菜单项」开关（原版 `isShowContextMenu`，options/entry.js:48320-48338）。
 * 出厂 true；关闭时菜单项 `visible: false`。
 *
 * ⚠️ 2026-11-29（F-106）：原版 `Kb(e, t)`（`background/entry.js:7427-7432`）
 * ```js
 * async function Kb(e, t) {
 *   if (!t.isShowContextMenu) return false;   // ← 开关关 ⇒ 全部菜单项都不可见
 *   if (e !== ra) return true;                // ra = translateMangaMenuId（图片项另判）
 *   …
 * }
 * ```
 * ⇒ `isShowContextMenu = false` 时 `openOptionsPage` **也**要隐藏，
 *   不只是 `toggleTranslatePage`。
 */
function applyMenuVisibility(visible: boolean): void {
  // ⚠️ `chrome.contextMenus.update` 对不存在的 id 会抛错 —— 冷启动时
  //   菜单可能还没建好 ⇒ 静默忽略。
  //   ⚠️ 测试桩的 `update` 返回 `undefined`（不是 Promise）⇒ 不能直接
  //   `.catch()`，用 `Promise.resolve(...)` 包一层。
  void Promise.resolve(chrome.contextMenus?.update(MENU_TOGGLE_ID, { visible })).catch(() => {})
  void Promise.resolve(chrome.contextMenus?.update(MENU_OPEN_OPTIONS_ID, { visible })).catch(
    () => {},
  )
}

// Service Worker 冷启动后按已保存配置恢复菜单可见性（默认 true）。
void store
  .getSettings()
  .then(({ settings }) => {
    const flag = (settings as Record<string, unknown>).isShowContextMenu
    if (flag === false) applyMenuVisibility(false)
  })
  .catch(() => {})

/**
 * 快捷键标注（对齐 popup 的格式化逻辑，见 ui/popup/index.ts::formatShortcut）。
 *
 * 原版菜单标题里带快捷键（用户截图：「翻译为简体中文 (⌥+A)」）。
 */
const MENU_KEY_SYMBOLS: Record<string, string> = {
  Alt: '⌥',
  Command: '⌘',
  Ctrl: '⌃',
  Shift: '⇧',
}

/** 取 manifest 里某个命令的默认快捷键（格式化后）。 */
function commandShortcut(commandId: string): string {
  try {
    const manifest = chrome.runtime.getManifest()
    const commands = (manifest.commands ?? {}) as Record<
      string,
      { suggested_key?: { default?: string } }
    >
    const raw = commands[commandId]?.suggested_key?.default
    if (!raw) return ''
    const isMac = /Mac|iPhone|iPad/i.test(navigator.platform ?? navigator.userAgent ?? '')
    return raw
      .split('+')
      .map((p) => p.trim())
      .filter(Boolean)
      .map((part) => {
        const key = part === 'Command' && !isMac ? 'Ctrl' : part
        return MENU_KEY_SYMBOLS[key] ?? key
      })
      .join('+')
  } catch {
    return ''
  }
}

/** 给标题追加快捷键标注（如「翻译为简体中文 (⌥+A)」）。 */
function withShortcut(title: string, commandId: string): string {
  const shortcut = commandShortcut(commandId)
  return shortcut ? `${title} (${shortcut})` : title
}

/**
 * 未翻译态：原版 `Q("browser.toggleTranslatePage", {targetLanguage})`。
 * 用户图1（原版未翻译）显示「翻译当前网页」——这是服务端下发的文案
 * （本项目 i18n 不搬原版素材，直接以用户验收截图字面值为准）。
 */
/**
 * Service Worker 侧取词。
 *
 * ⚠️ 2026-12-06（F-265）：右键菜单与 popup 的错误提示此前是**硬编码中文**，
 * 界面语言切英文后仍是中文。
 *
 * SW 没有 DOM、也读不到 `_locales/<用户语言>/messages.json`，但
 * **`chrome.i18n.getMessage(key)` 一定会返回 `default_locale`（en）那一份** ——
 * 至少不会让英文用户看到中文。键名与原版 `locales/*.json` 完全一致
 * （`browser.toggleTranslatePage` / `show-original` / `browser.openOptionsPage`），
 * 因此这些键已加入 `tools/i18n-source.json` 并派生出 `_locales/en/messages.json`。
 *
 * `fallback` 是中文原文：manifest 未声明 `default_locale` / 单测桩缺 `i18n`
 * 时按它渲染，行为与改动前一致。
 */
function swText(key: string, fallback: string, ...args: string[]): string {
  try {
    const raw = chrome.i18n?.getMessage?.(key)
    if (!raw) return fallback
    return args.reduce<string>(
      (acc, arg, i) => acc.replace(new RegExp(`\\{${i + 1}\\}`, 'g'), arg),
      raw,
    )
  } catch {
    return fallback
  }
}

function menuTitleTranslate(targetLanguage?: string): string {
  // 原版标题带目标语言（en: `Translate to {targetLanguage}`；
  // zh-CN: 无插值的「翻译当前网页」）⇒ `swText` 统一处理插值。
  return withShortcut(
    swText('ui_08fd6352', '翻译当前网页', targetLanguage ?? ''),
    'toggleTranslatePage',
  )
}

/** 已翻译 / 在途态：原版 `Q("show-original")` = 「显示原文」（用户图2）。 */
function menuTitleRestore(): string {
  return withShortcut(swText('ui_1ecb4d10', '显示原文'), 'toggleTranslatePage')
}

/**
 * 有选区时的标题：原版 `J("browser.translateText",{text:t})`（无快捷键后缀）。
 * zh-CN：`翻译文本："..."`；en：`Translate "..."`。
 */
function menuTitleTranslateText(text: string): string {
  return swText('ui_a7382f96', `翻译文本："${text}"`, text)
}

/** 更新页面右键菜单项（原版 `y4("toggleTranslatePage", {title, visible})`）。 */
function updateToggleMenu(properties: { title?: string; visible?: boolean }): Promise<void> {
  try {
    return Promise.resolve(chrome.contextMenus?.update(MENU_TOGGLE_ID, properties)).then(
      () => undefined,
      () => undefined,
    )
  } catch {
    return Promise.resolve()
  }
}

/**
 * 原版 `Jm({targetLanguage, text, tabId})`：
 * - 有选区文本 ⇒ 记进 `Qm`，标题换成 `browser.translateText`；
 * - 无选区文本 ⇒ 清空 `Qm`，按标签页翻译状态恢复「翻译当前网页 / 显示原文」；
 * - 每次都把 `visible` 同步为配置的 `isShowContextMenu`。
 */
async function updateContextMenuSelection(text: string, tabId?: number): Promise<void> {
  let settings: Record<string, unknown> | undefined
  let targetLanguage: string | undefined
  try {
    const loaded = await store.getSettings()
    settings = loaded.settings as unknown as Record<string, unknown>
    targetLanguage = loaded.settings.targetLanguage
  } catch {
    // 配置读取失败：仍按现有状态更新标题
  }
  let title: string
  if (text) {
    contextMenuSelectionText = text
    title = menuTitleTranslateText(text)
  } else {
    contextMenuSelectionText = ''
    const status = tabId !== undefined ? sessions.get(tabId)?.status : undefined
    title =
      status?.translated || status?.running
        ? menuTitleRestore()
        : menuTitleTranslate(targetLanguage)
  }
  await updateToggleMenu({
    title,
    // 原版 `Jm` 总是把 `visible` 同步为 `n.isShowContextMenu`（出厂 true）。
    visible: settings?.isShowContextMenu !== false,
  })
}

/** 原版 `Bce(e,t)`：相同右键菜单点击 500ms 内只执行一次。 */
function shouldIgnoreContextMenuClick(
  info: {
    menuItemId: string | number
    srcUrl?: string
    selectionText?: string
    editable?: boolean
  },
  tabId?: number,
): boolean {
  const key = [
    String(info.menuItemId),
    info.srcUrl ?? '',
    info.selectionText ?? '',
    info.editable ? 'editable' : '',
    tabId ?? '',
  ].join('|')
  const now = Date.now()
  if (lastContextMenuClick?.key === key && now - lastContextMenuClick.time < 500) return true
  lastContextMenuClick = { key, time: now }
  return false
}

/**
 * 给某个标签页换图标（原版 `fK(tabId, text)` @`background.js`）。
 *
 * 原版行为：`text` 非空 ⇒ `action.setIcon({tabId, path:"badge-icons/*"})`，
 * 空串 ⇒ 换回 `icons/*`。也就是说 ✅ 是**画进图标位图**的，不是
 * `setBadgeText` 的文字徽标（原版全仓无 `setBadgeText` 调用）。
 *
 * ⚠️ 2026-12-01 用户三次报告「点显示原文后工具栏图标还是 ✅」的真根因：
 * 这里的路径表写了 `64: icons/64.png`，但当时 **`public/icons/` 里没有 64.png**
 * （只有 16/32/48/128）⇒ `setIcon()` 整次调用抛
 * `Failed to set icon 'icons/64.png': Failed to fetch`
 * ⇒ 图标**停在徽标版**，看起来像「没清掉」。实测（真机 setIcon 返回值）：
 * ```
 * badge -> ok
 * icons -> Error: Failed to set icon 'icons/64.png': Failed to fetch
 * ```
 * 原版 `Up()`（background.js）的路径表是 `32/48/64/128/256`，
 * 且 `icons/` 与 `badge-icons/` **每一档都真实存在**。
 * ⇒ 修法两步：① 补齐 `public/icons/64.png`（由 `icon.svg` 栅格化，
 * 与既有 16/32/48/128 同一管线、逐像素校验一致）；② 路径表恢复含 64。
 * 路径表**只列两套目录都有的档位**，避免再次出现「缺一档 ⇒ 整次失败」。
 */
async function setTabBadge(tabId: number, text: string): Promise<void> {
  const base = text ? 'icons/badge' : 'icons'
  // 只列 `public/icons/` 与 `public/icons/badge/` **同时存在**的尺寸
  // （当前两套都是 16/32/48/64/128；原版为 32/48/64/128/256，我们无 256 资产）。
  const sizes = [16, 32, 48, 64, 128] as const
  const path: Record<string, string> = {}
  for (const size of sizes) path[String(size)] = `${base}/${size}.png`
  try {
    await Promise.resolve(chrome.action?.setIcon({ tabId, path })).catch(() => {})
  } catch {
    // 标签页已关闭 / 非网页标签页：忽略（原版同样不报错）
  }
}

/** 按当前标签页状态翻转菜单标题（菜单是全局的，跟随最近一次状态上报）。 */
function updateMenuTitle(tabId: number): void {
  // 有选区时原版 Jm 只在选区变化 / 切标签页时刷新；页面状态上报不能覆盖选区标题。
  if (contextMenuSelectionText) {
    void updateToggleMenu({ title: menuTitleTranslateText(contextMenuSelectionText) })
    return
  }
  const status = sessions.get(tabId)?.status
  const title = status?.translated || status?.running ? menuTitleRestore() : menuTitleTranslate()
  // ⚠️ 同 `applyMenuVisibility`：测试桩返回 `undefined` ⇒ 用 `Promise.resolve` 包一层。
  void Promise.resolve(chrome.contextMenus?.update(MENU_TOGGLE_ID, { title })).catch(() => {})
}

// 启动即同步请求头规则：SW 每次唤醒都会重跑顶层代码 ⇒ 幂等替换。
// 必须在任何翻译请求之前（这里就是最早的可执行点）。
void refreshProviderHeaderRules().catch((error: unknown) => {
  // ⚠️ 2026-12-06（F-298）：此前是裸 `void refreshProviderHeaderRules()` ——
  //   `store.getCustomProviders()` / `getSettings()` 抛错（storage 配额、
  //   SW 被中断）时是**未处理 rejection**：Service Worker 控制台报错，
  //   请求头规则**没装上**，后续自定义提供商的鉴权头缺失 ⇒ 翻译 401。
  //   SW 顶层代码每次唤醒都会重跑，所以偶发失败会自动重试，但**必须可见**，
  //   否则「为什么某个提供商忽然 401」无从排查。
  console.error('[background] 请求头规则同步失败', error)
})

chrome.contextMenus?.removeAll(() => {
  // 原版 Mp 的 page/frame/selection 只有 toggleTranslatePage 一项 ⇒ 页面右键 1 条。
  // ⚠️ 2026-11-29（F-106）：原版的 contexts 还含 `...contexts`
  //   （= `browser_action` / `page_action`，Chrome/Edge 口径；
  //    `background/entry.js:7364-7369` 的 `const contexts = k$() ? ["action"] : ["browser_action","page_action"]`）
  //   ⇒ **扩展按钮右键**里也有「翻译当前网页」这一条。
  chrome.contextMenus.create({
    id: MENU_TOGGLE_ID,
    title: menuTitleTranslate(),
    contexts: ['page', 'frame', 'selection', 'browser_action', 'page_action'],
  })
  // ⚠️ 2026-11-29（F-106）：补上原版的**扩展按钮右键**项。
  // 原版 `Mp` 的 `v0` = `openOptionsPage`，contexts = `browser_action` /
  // `page_action`（Chrome/Edge 口径；Firefox 才是 `action`），
  // 标题 `W("browser.openOptionsPage")` = 「打开设置页」。
  // ⇒ 它**不出现在页面右键**里（contexts 不含 page/frame/selection），
  //   与 D-028 第 1 条「页面右键 1 条」不冲突。
  chrome.contextMenus.create({
    id: MENU_OPEN_OPTIONS_ID,
    title: swText('ui_00a954d3', '打开设置页'),
    contexts: ['browser_action', 'page_action'],
  })
})

chrome.contextMenus?.onClicked.addListener((info) => {
  void (async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    if (shouldIgnoreContextMenuClick(info, tab?.id)) return
    if (String(info.menuItemId) === MENU_OPEN_OPTIONS_ID) {
      // 原版 `onclick()`：`e.menuItemId === v0` ⇒ `Q.runtime.openOptionsPage()`
      // （background/entry.js:7606-7608）。
      await chrome.runtime.openOptionsPage()
      return
    }
    if (!tab?.id) return
    const sender = { tab } as chrome.runtime.MessageSender

    if (String(info.menuItemId) !== MENU_TOGGLE_ID) return

    // 原版 `J5(e,t)`：
    // ① 输入框选区 ⇒ `inputSelectedTextTranslate`（SPEC §3.2 排除，不执行）；
    // ② 普通选区 + `Qm` 有值 ⇒ `selectionTranslate`（trigger=right_menu）。
    if (info.selectionText && info.editable) return
    if (info.selectionText && contextMenuSelectionText) {
      await handleMessage(
        {
          type: 'interactive:action',
          payload: { action: 'selection-translate', trigger: 'right_menu', tabId: tab.id },
        },
        sender,
      )
      return
    }

    const status = sessions.get(tab.id)?.status
    if (status?.translated || status?.running) {
      // 已翻译 / 在途 ⇒ 还原（显示原文）；原版 `Uc()` 无条件还原。
      await handleMessage({ type: 'translate:cancel', payload: { tabId: tab.id } }, sender)
      return
    }
    // 与快捷键 / popup 等价（DESIGN §13.3）：统一走 handleMessage。
    await handleMessage({ type: 'translate:page', payload: { tabId: tab.id } }, sender)
  })()
})

// 原版 `DB()`：`tabs.onActivated.addListener(e => { Jm({}) ... })` ——
// 切标签页会清空选区态并重算页面翻译标题。
try {
  chrome.tabs?.onActivated?.addListener?.((activeInfo: { tabId: number }) => {
    void updateContextMenuSelection('', activeInfo.tabId)
  })
} catch {
  // 测试桩 / 旧浏览器无 event 时忽略
}

console.log('[background] 服务已启动')
