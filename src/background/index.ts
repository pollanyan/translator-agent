/**
 * Service Worker 入口。
 *
 * 证据：DESIGN §11 —— 消息协议为单对象 discriminated union（有意差异 D-003）。
 * 参见 docs/DESIGN.md §2、§4.6、§11。
 */

import { fail, messageSchema, ok, type Message, type Response } from '../shared/protocol/index.ts'
import { splitByLimits } from '../shared/batching.ts'
import { normalizeLangCode } from '../shared/lang.ts'
import { getMessage } from '../shared/i18n.ts'
import { ConfigStore } from './config-store.ts'
import { applySiteRules, matchSiteRuleIds, matchSiteRules } from './site-rules.ts'
import {
  FREE_ENGINE_FALLBACK_CHAIN,
  FREE_SERVICE_CONFIGS,
  FallbackExhaustedError,
  isSupportedService,
  translateWithFallback,
  getServiceBatchLimits,
  getServiceRichConfig,
  getServiceConfig,
  applyAiCommonSettings,
  buildTermsPrompt,
} from './services/registry.ts'
import type { ServiceConfig } from './services/base.ts'
import { fetchProviderModels } from './provider-models.ts'
import { aiCommonSettingsSchema } from '../shared/schema/ai-common-settings.ts'
import { normalizeDetectedLanguage } from '../content/language-detect.ts'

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
 * 证据：`recovery-v1.34.4/trigram/CLD-PROBE.md` §1.3/§1.4。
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
      // 命令/popup 指定范围时写回设置，保证「写回设置 + 透传」两条路径一致
      const area = message.payload.area
      if (area && area !== settings.translationArea) {
        await store.setSettings({ translationArea: area })
      }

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
          payload: {
            to: target,
            from: source,
            service: message.payload.service,
            ...(area ? { area } : {}),
            ...(message.payload.toPageEnd ? { toPageEnd: true } : {}),
          },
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
      return ok({ cancelled: restored || session !== undefined })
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
      // generalRule 已经含当前页命中的规则覆盖。
      // ⚠️ SPA：`sender.tab.url` 可能滞后于 `location.href`，内容脚本
      // 会显式传 `payload.url`（原版 `Ex(e.currentUrl)` 用页面自己的 URL）。
      const url = message.payload.url ?? sender.tab?.url
      const merged = await applySiteRules(settings, url)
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
      // 规则指纹：内容脚本在 SPA URL 变化时用它决定要不要重建翻译会话
      // （原版 `rYe()` 比较 `n.rule.id != r?.id`）。
      const ruleIds = await matchSiteRuleIds(url)
      return ok({ value: merged, diagnostics, rich, batch, ruleIds })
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

    // —— SPEC §4：AI 引擎配置界面 ——

    case 'provider:list': {
      const { providers, diagnostics } = await store.getCustomProviders()
      const credentialIds = await store.getCredentialIds()
      return ok({ providers, credentialIds, diagnostics })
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
      return ok({ providers: result.providers })
    }

    case 'provider:update': {
      const { providers } = await store.getCustomProviders()
      const index = providers.findIndex(
        (p) => p.providerId === message.payload.providerId,
      )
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
      return ok({ providers: result.providers })
    }

    case 'provider:delete': {
      const { providers } = await store.getCustomProviders()
      const result = await store.setCustomProviders(
        providers.filter((p) => p.providerId !== message.payload.providerId),
      )
      // 凭据随提供商一起删除（SPEC §4.7：凭据按 Provider ID 派生）
      await store.deleteCredential(message.payload.providerId)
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
      // 与 `applySiteRules` 共用同一份匹配算法（原先是空数组 stub）
      const result = await matchSiteRules(message.payload.url)
      return ok({
        ruleIds: result.matched.map((rule) => rule.id),
        total: result.total,
        matched: result.matched,
      })
    }

    case 'translate:with-service': {
      const { settings } = await store.getSettings()
      const chain = isSupportedService(message.payload.service)
        ? [message.payload.service]
        : FREE_ENGINE_FALLBACK_CHAIN
      // 服务层 `Mb()`（中英空格后处理）需要「本次请求是否 HTML 形态」。
      // 原版传 `translationInstance.isRichTranslate`，即 `wc()` 按
      // 服务配置 + 站点规则 + 翻译模式算出的值；此前用裸
      // `enableRichTranslate`，站点规则覆盖时分支选错 ⇒ 措辞差异。
      // `config:get` 已经用同一套 `applySiteRules` 给 content 算过，
      // 这里保持一致，保证「请求体形态」与「译文后处理」用同一个标志。
      const mergedForRich = await applySiteRules(settings, sender.tab?.url)
      const ruleEnableRich = (
        mergedForRich.generalRule as unknown as Record<string, unknown>
      ).enableRichTranslate
      const richConfig = getServiceRichConfig(
        chain[0] ?? mergedForRich.translationService,
        mergedForRich.translationMode,
        ruleEnableRich,
      )
      // 服务配置（内置配置；服务端的**服务定义**与内置逐字段相同，
      // 差异只在站点规则 —— 见 registry 的 `getServiceConfig` 注释）。
      // 用户级 AI 通用设置（SPEC §4.5）只覆盖 `extends === 'ai'` 的服务，
      // 免费引擎保持原样 ⇒ 对比矩阵零回归。
      const { settings: aiCommon } = await store.getAiSettings()
      const { settings: userSettings } = await store.getSettings()
      const termsPrompt = buildTermsPrompt(userSettings)
      const serviceConfigs: Record<string, ServiceConfig> = {}
      for (const id of chain) {
        const config = getServiceConfig(id)
        if (!config) continue
        const merged = applyAiCommonSettings(config, aiCommon)
        serviceConfigs[id] =
          config.extends === 'ai' && termsPrompt
            ? { ...merged, termsPrompt }
            : merged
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
            rich: richConfig?.htmlForm ?? undefined,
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

/**
 * 快捷键（DESIGN §13.1：5 条网页翻译命令）。
 *
 * ⚠️ **与 popup 等价**（DESIGN §13.3）：这里不再直接向 content 发
 * `translate:start`，而是与 popup 一样调用 `handleMessage()` 的
 * `translate:page` / `toggle:mode` 分支 —— 保证两条入口产生**同一条消息**，
 * 不会一边带 `area`/`toPageEnd`、一边不带。
 */
chrome.commands?.onCommand.addListener((command) => {
  void (async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    if (!tab?.id) return
    const sender = { tab } as chrome.runtime.MessageSender

    if (command === 'toggleOnlyTransation') {
      const { settings } = await store.getSettings()
      const next = settings.translationMode === 'dual' ? 'translation' : 'dual'
      await handleMessage(
        { type: 'toggle:mode', payload: { mode: next, tabId: tab.id } },
        sender,
      )
      return
    }

    // **翻译范围**随命令切换（原版）：
    //   - `toggleTranslateTheWholePage`（原版 Alt+W）→ `"body"`（整页：
    //     清空白名单与站点规则的排除项）；
    //   - `toggleTranslateTheMainPage`（`entry.js:111119`）→ `"main"`（正文）；
    //   - 其余命令沿用当前值（不写回设置）。
    const area =
      command === 'toggleTranslateTheWholePage'
        ? ('body' as const)
        : command === 'toggleTranslateTheMainPage'
          ? ('main' as const)
          : undefined
    await handleMessage(
      {
        type: 'translate:page',
        payload: {
          tabId: tab.id,
          ...(area ? { area } : {}),
          ...(command === 'toggleTranslateToThePageEndImmediately'
            ? { toPageEnd: true }
            : {}),
        },
      },
      sender,
    )
  })()
})

/**
 * 右键菜单（第三十六轮 · 按 SPEC §3.1 复刻网页翻译入口）。
 *
 * 与 popup / 快捷键走**同一条** `handleMessage()`，保证三条入口行为等价。
 * 菜单项只覆盖 SPEC §3.1 保留的网页翻译动作，不含 §3.2 排除项
 * （划词、输入框、字幕、漫画、PDF、Side Panel）。
 *
 * ⚠️ MV3 Service Worker 每次唤醒都会重跑顶层代码，直接 create 同一 id 会抛
 * `Cannot create item with duplicate id` ⇒ 先 removeAll 再重建。旧实现既漏了
 * 这步、又只有 1 个菜单项，是右键菜单偶发不出现 / 能力单薄的根因。
 */
/**
 * 右键菜单标题按浏览器界面语言本地化（原版同口径，22 语言包见
 * `public/_locales/`）。fallback 为中文，保证缺键/单测环境不出现空白菜单。
 */
const MENU_ITEMS: chrome.contextMenus.CreateProperties[] = [
  { id: 'translate-page', title: getMessage('menuTranslatePage', '翻译此页'), contexts: ['page'] },
  { id: 'translate-main', title: getMessage('menuTranslateMain', '翻译正文'), contexts: ['page'] },
  { id: 'translate-to-end', title: getMessage('menuTranslateToEnd', '翻译到页尾'), contexts: ['page'] },
  { id: 'menu-sep-1', type: 'separator', contexts: ['page'] },
  { id: 'toggle-mode', title: getMessage('menuToggleMode', '切换双语 / 仅译文'), contexts: ['page'] },
  { id: 'cancel-translate', title: getMessage('menuCancelTranslate', '取消翻译'), contexts: ['page'] },
  { id: 'menu-sep-2', type: 'separator', contexts: ['page'] },
  { id: 'open-options', title: getMessage('menuOpenOptions', '打开设置'), contexts: ['page'] },
]

chrome.contextMenus?.removeAll(() => {
  for (const item of MENU_ITEMS) chrome.contextMenus.create(item)
})

chrome.contextMenus?.onClicked.addListener((info) => {
  void (async () => {
    const id = String(info.menuItemId)
    if (id === 'open-options') {
      await chrome.runtime.openOptionsPage()
      return
    }
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    if (!tab?.id) return
    const sender = { tab } as chrome.runtime.MessageSender

    if (id === 'toggle-mode') {
      const { settings } = await store.getSettings()
      const next = settings.translationMode === 'dual' ? 'translation' : 'dual'
      await handleMessage(
        { type: 'toggle:mode', payload: { mode: next, tabId: tab.id } },
        sender,
      )
      return
    }
    if (id === 'cancel-translate') {
      await handleMessage(
        { type: 'translate:cancel', payload: { tabId: tab.id } },
        sender,
      )
      return
    }
    if (!['translate-page', 'translate-main', 'translate-to-end'].includes(id)) return

    // 与快捷键 / popup 等价（DESIGN §13.3）：统一走 handleMessage，
    // 不再直接给 content 发 translate:start。
    await handleMessage(
      {
        type: 'translate:page',
        payload: {
          tabId: tab.id,
          ...(id === 'translate-main' ? { area: 'main' as const } : {}),
          ...(id === 'translate-to-end' ? { toPageEnd: true } : {}),
        },
      },
      sender,
    )
  })()
})

console.log('[background] 服务已启动')
