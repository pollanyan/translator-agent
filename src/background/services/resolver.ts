/**
 * 动态服务解析器：把「用户配置好的服务」接入翻译执行链路。
 *
 * 2026-11-13（用户实测反馈）：此前 options 里配置的自定义提供商 / 内置目录
 * 提供商**只存不用** —— `services:list` 只返回免费引擎，`translate:with-service`
 * 对未知服务静默降级到 bing/google，AI 服务类也从不注入 API 密钥。
 * 本模块提供唯一的「服务 id → 可执行配置」解析入口，popup 服务下拉、
 * 富文本/批次计算、翻译执行三条链路都走它。
 *
 * 服务 id 语义（与原版对齐，见 recovery 里 translationServices.<id>）：
 * - `google` / `bing`：内置免费引擎（不需要密钥）。
 * - `deepl` / `openai` / `claude` / `gemini`：内置服务定义（registry）。
 * - 内置目录提供商（`deepseek` / `minimax` / `glm` / `kimi` / `mimo` /
 *   `openrouter` / `opencode-zen`）：按目录条目 + 用户覆盖 + 凭据动态构造
 *   AI 服务配置（对应原版「填入 API 密钥即可使用其模型」的模型页）。
 * - 其余 id：按自定义提供商（SPEC §4.2）的 providerId 匹配动态构造。
 */

import { BUILTIN_PROVIDER_CATALOG, type ApiProtocol } from '../../shared/providers/catalog-data.ts'
import type { CustomProvider } from '../../shared/schema/custom-provider.ts'
import type { ServiceConfig } from './base.ts'
import { FREE_SERVICE_CONFIGS, OTHER_SERVICE_CONFIGS } from './registry.ts'

/** 协议 → AI 工厂键（registry.SERVICE_FACTORIES 的键）。 */
const PROTOCOL_FACTORIES: Record<ApiProtocol, 'openai' | 'claude'> = {
  'openai-chat-completions': 'openai',
  'openai-responses': 'openai',
  'anthropic-messages': 'claude',
}

/** 协议 → 完成端点路径（AI 基类 `baseUrlApiPath` 默认值）。 */
const PROTOCOL_PATHS: Record<ApiProtocol, string> = {
  'openai-chat-completions': '/chat/completions',
  'openai-responses': '/responses',
  'anthropic-messages': '/messages',
}

/** 内置目录提供商的用户覆盖（options 页「保存」写入 settings）。 */
export interface BuiltinProviderOverride {
  /** 默认模型（用于翻译）。用户 2026-11-29 要求 9；未设置回退到目录首项。 */
  model?: string
  apiUrl?: string
  apiProtocol?: ApiProtocol
  models?: { modelId: string; displayName?: string }[]
  /** 服务显示名称（用户 2026-11-30 要求 3）；留空回退目录名称。 */
  displayName?: string
  region?: string
  /**
   * **该提供商自己的** AI 通用设置（2026-11-14 服务级改造）。
   *
   * 原版把 AI 通用字段挂在服务名下（`translationServices[id].*`）⇒ 每个服务
   * 互不影响；我们此前用全局 `aiCommonSettings`，与原版不符。
   */
  aiSettings?: Record<string, unknown>
}

import type { ServiceRichTranslateOverride } from '../../shared/schema/service-rich-translate.ts'

/**
 * **服务级「启用富文本翻译」覆盖**（原版 `translationServices.<id>.enableRichTranslate`）。
 *
 * 类型定义在 `src/shared/schema/service-rich-translate.ts`（UI 与 background 共用）。
 */
export type { ServiceRichTranslateOverride } from '../../shared/schema/service-rich-translate.ts'

/** 解析上下文（background 每次请求时收集）。 */
export interface ResolveContext {
  customProviders: readonly CustomProvider[]
  /** 凭据 id → 密钥（只读用途，不落日志）。 */
  credentials: Readonly<Record<string, { apiKey: string }>>
  builtinOverrides: Readonly<Record<string, BuiltinProviderOverride>>
  /**
   * **服务级「启用富文本翻译」覆盖**（原版 `translationServices.<id>.enableRichTranslate`）。
   *
   * 原版证据：`options_v2.js` 的 `qi.bing.allProps = [r$]`（`r$.name = "enableRichTranslate"`）
   * ⇒ 免费引擎唯一的可配字段；写 `translationServices.<id>.enableRichTranslate`。
   * ⚠️ **缺省 = 不覆盖**（用服务出厂值，bing / google 均 `true`）。
   */
  serviceRichTranslate?: Readonly<Record<string, ServiceRichTranslateOverride>>
}

/** 解析结果。 */
export interface ResolvedService {
  /** registry 工厂键（`google` / `bing` / `deepl` / `openai` / `claude` / `gemini`）。 */
  factory: string
  config: ServiceConfig
  /** UI 显示名（popup 下拉用）。 */
  label: string
  /** 是否需要凭据（免费引擎 false）。 */
  requiresCredential: boolean
}

/** 内置免费引擎的显示名（原版服务名：bing=微软、google=谷歌）。 */
const FREE_LABELS: Record<string, string> = { google: '谷歌翻译', bing: '微软翻译' }

/** 内置 AI 服务定义的显示名。 */
const BUILTIN_AI_LABELS: Record<string, string> = {
  deepl: 'DeepL',
  openai: 'OpenAI',
  claude: 'Claude',
  gemini: 'Gemini',
}

/**
/**
 * 把用户的「启用富文本翻译」覆盖合并进服务配置（**三态**）。
 *
 * 原版证据：
 * - 写入 `NDe()`（`options_v2.js` @4247526）：
 *   `{translationServices:{[id]:{[name]: value, [wSt(mode,name)]: value}}}` ⇒
 *   **同时写基础键 + 当前模式专属键**。
 * - 判定 `Ap()`（@1613423，`content_main.js` 的 `jd()` @1862811 同构）：
 *   模式专属键 `true` ⇒ 只看站点规则；`false` ⇒ 强制关；**缺失** ⇒ 回落基础键。
 *
 * ⚠️ **各键缺省 = 不覆盖**（保留服务出厂值）—— 这是三态语义的关键：
 *   若把「缺失」写成 `false`，会覆盖掉出厂的 `dualEnableRichTranslate: false`
 *   ⇒ 双语模式被误开。
 *
 * @param base 服务配置（含出厂值）
 * @param override 用户覆盖（三态）
 */
export function applyRichTranslateOverride(
  base: ServiceConfig,
  override: ServiceRichTranslateOverride | undefined,
): ServiceConfig {
  if (!override) return base
  const patch: Partial<ServiceConfig> = {}
  if (override.enableRichTranslate !== undefined) {
    patch.enableRichTranslate = override.enableRichTranslate
  }
  if (override.dualEnableRichTranslate !== undefined) {
    patch.dualEnableRichTranslate = override.dualEnableRichTranslate
  }
  if (override.translationEnableRichTranslate !== undefined) {
    patch.translationEnableRichTranslate = override.translationEnableRichTranslate
  }
  if (Object.keys(patch).length === 0) return base
  return { ...base, ...patch }
}

/** 解析服务 id 为可执行配置；未知或未配置的服务返回 null（调用方显式报错，
 * **不得**静默降级到免费引擎——那正是「配置了却不生效」的根因）。
 */
export function resolveService(serviceId: string, ctx: ResolveContext): ResolvedService | null {
  // 1) 内置免费引擎
  const free = FREE_SERVICE_CONFIGS[serviceId]
  if (free) {
    // ⚠️ 2026-12-12（F-363）：**服务级富文本覆盖**
    //   （原版 `translationServices.<id>.enableRichTranslate`）。
    //   原版免费引擎的唯一可配字段就是它（`qi.bing.allProps = [r$]`）。
    //   缺省 = 不覆盖 ⇒ 保持出厂值（bing / google 均 `true`）。
    //   ⚠️ 2026-12-12（F-363 续）：**三态**（原版每个翻译模式各存一份）⇒
    //   合并方式见 `applyRichTranslateOverride()`。
    const richOverride = ctx.serviceRichTranslate?.[serviceId]
    const config = applyRichTranslateOverride(free, richOverride)
    return {
      factory: serviceId,
      config,
      label: FREE_LABELS[serviceId] ?? serviceId,
      requiresCredential: false,
    }
  }

  const apiKey = ctx.credentials[serviceId]?.apiKey

  // 2) 内置服务定义（deepl / openai / claude / gemini）
  const builtin = OTHER_SERVICE_CONFIGS[serviceId]
  if (builtin) {
    return {
      factory: serviceId,
      config: { ...builtin, ...(apiKey ? { apiKey } : {}) },
      label: BUILTIN_AI_LABELS[serviceId] ?? serviceId,
      requiresCredential: builtin.extends === 'ai' || serviceId === 'deepl',
    }
  }

  // 3) 内置目录提供商（目录 id 即服务 id，原版「模型」页填密钥即用）
  const entry = BUILTIN_PROVIDER_CATALOG.find((p) => p.id === serviceId)
  if (entry) {
    const override = ctx.builtinOverrides[serviceId]
    const apiProtocol = override?.apiProtocol ?? entry.defaultProtocol
    const factory = PROTOCOL_FACTORIES[apiProtocol]
    if (!factory) return null
    const models = override?.models ?? entry.defaultModels.map((modelId) => ({ modelId }))
    // 默认模型优先（用户 2026-11-29 要求 9：只有「设为默认」的模型参与翻译）；
    // 未设置或不在目录里 ⇒ 回退到目录首项（原版 `models[0]` 的既有语义）。
    const picked = override?.model
    const defaultModel =
      picked && models.some((m) => m.modelId === picked) ? picked : models[0]?.modelId
    if (!defaultModel) return null
    // ⚠️ 2026-12-12（F-363）：服务级「启用富文本翻译」覆盖
    //   （原版 `translationServices.<id>.enableRichTranslate`）。
    //   原版 AI 服务的 `allProps = _f` 里也有这一项（`default: false`）。
    //   ⚠️ 2026-12-12（F-363 续）：**三态**（原版每个翻译模式各存一份）。
    const richOverride = ctx.serviceRichTranslate?.[serviceId]
    const config: ServiceConfig = {
      // AI 服务默认批参数（对齐 registry 里 openai/claude 的配置）
      extends: 'ai',
      requestTimeout: 101_000,
      maxTextGroupLengthPerRequest: 4,
      enableRichTranslate: true,
      dualEnableRichTranslate: false,
      translationEnableRichTranslate: true,
      placeholderDelimiters:
        apiProtocol === 'anthropic-messages' ? ['{{', '}}', 'code'] : ['{', '}'],
      apiUrl: override?.apiUrl ?? entry.baseUrl,
      baseUrlApiPath: entry.endpointPath ?? PROTOCOL_PATHS[apiProtocol],
      model: defaultModel,
      ...(apiProtocol === 'anthropic-messages'
        ? {
            headerConfigs: {
              'anthropic-version': '2023-06-01',
              'anthropic-dangerous-direct-browser-access': 'true',
            },
            bodyConfigs: { max_tokens: 4096 },
          }
        : {}),
      ...(apiKey ? { apiKey } : {}),
    }
    return {
      factory,
      config: applyRichTranslateOverride(config, richOverride),
      label: ctx.builtinOverrides[serviceId]?.displayName?.trim() || entry.name,
      requiresCredential: true,
    }
  }

  // 4) 自定义提供商（SPEC §4.2）
  const custom = ctx.customProviders.find((p) => p.providerId === serviceId)
  if (custom) {
    const factory = PROTOCOL_FACTORIES[custom.apiProtocol]
    if (!factory) return null
    // 默认模型优先（同上）；未设置或不在目录里 ⇒ 目录首项。
    const pickedCustom = custom.model
    const firstModel =
      pickedCustom && custom.models?.some((m) => m.modelId === pickedCustom)
        ? pickedCustom
        : custom.models?.[0]?.modelId
    // ⚠️ 2026-12-12（F-363）：服务级「启用富文本翻译」覆盖（同上）。
    //   ⚠️ 2026-12-12（F-363 续）：**三态**（原版每个翻译模式各存一份）。
    const richOverride = ctx.serviceRichTranslate?.[serviceId]
    const config: ServiceConfig = {
      extends: 'ai',
      requestTimeout: 101_000,
      maxTextGroupLengthPerRequest: 4,
      // 原版 `custom-ai`（`default_config.json` 的 `custom-ai` 条目）没有
      // 模式专属富文本键 ⇒ `xm()` 在双语 / 仅译文都会回落到
      // `enableRichTranslate`（用户界面「启用富文本翻译」开关）。
      // 这里不得写死 `dualEnableRichTranslate: false`：否则双语模式永远按
      // 纯文本发送（不含 `<a id=N>`），译文超链接丢失，且界面开关失效。
      enableRichTranslate: true,
      placeholderDelimiters:
        custom.apiProtocol === 'anthropic-messages' ? ['{{', '}}', 'code'] : ['{', '}'],
      apiUrl: custom.apiUrl,
      baseUrlApiPath: custom.endpointPath ?? PROTOCOL_PATHS[custom.apiProtocol],
      ...(firstModel ? { model: firstModel } : {}),
      ...(custom.apiProtocol === 'anthropic-messages'
        ? {
            headerConfigs: {
              'anthropic-version': '2023-06-01',
              'anthropic-dangerous-direct-browser-access': 'true',
            },
            bodyConfigs: { max_tokens: 4096 },
          }
        : {}),
      ...(apiKey ? { apiKey } : {}),
    }
    return {
      factory,
      config: applyRichTranslateOverride(config, richOverride),
      label: custom.displayName ?? custom.providerId,
      requiresCredential: true,
    }
  }

  return null
}

/** 收集「服务下拉」应展示的完整列表：免费引擎 + 已配置的服务。 */
export function listConfiguredServices(ctx: ResolveContext): {
  id: string
  name: string
  requiresCredential: boolean
  /** 分组（原版 popup 按 free / pro / custom 分组渲染）。 */
  group: 'free' | 'pro' | 'custom'
  /** 是否为可走通用提示词/对话的 AI 服务（原版 `service.isAI`）。 */
  isAI: boolean
  /** 实际用于翻译的模型（用户 2026-11-29 要求 9：服务行要能判断能否删除）。 */
  model?: string
}[] {
  const out: {
    id: string
    name: string
    requiresCredential: boolean
    group: 'free' | 'pro' | 'custom'
    isAI: boolean
  }[] = []
  for (const id of ['google', 'bing']) {
    out.push({
      id,
      name: FREE_LABELS[id] ?? id,
      requiresCredential: false,
      group: 'free',
      isAI: false,
    })
  }
  // 内置目录提供商：有凭据（或已有覆盖配置）才出现 —— 原版语义「填入密钥即可使用」。
  for (const entry of BUILTIN_PROVIDER_CATALOG) {
    const hasCredential = Boolean(ctx.credentials[entry.id]?.apiKey)
    const override = ctx.builtinOverrides[entry.id]
    if (hasCredential || override) {
      const models = override?.models ?? entry.defaultModels.map((modelId) => ({ modelId }))
      const picked = override?.model
      out.push({
        id: entry.id,
        // 用户 2026-11-30 要求 3：显示名称可自定义，列表以它列出
        name: override?.displayName?.trim() || entry.name,
        requiresCredential: true,
        group: 'pro',
        isAI: true,
        ...(picked && models.some((m) => m.modelId === picked)
          ? { model: picked }
          : models[0]?.modelId
            ? { model: models[0].modelId }
            : {}),
      })
    }
  }
  // 内置 AI 服务定义（openai / claude / gemini / deepl）：有凭据才出现。
  for (const [id, label] of Object.entries(BUILTIN_AI_LABELS)) {
    if (ctx.credentials[id]?.apiKey) {
      out.push({
        id,
        name: label,
        requiresCredential: true,
        group: 'pro',
        isAI: OTHER_SERVICE_CONFIGS[id]?.extends === 'ai',
      })
    }
  }
  // 自定义提供商：一律出现（没有密钥也能测试连通性，无鉴权网关同样合法）。
  for (const provider of ctx.customProviders) {
    const models = provider.models ?? []
    const picked = provider.model
    out.push({
      id: provider.providerId,
      name: provider.displayName ?? provider.providerId,
      requiresCredential: true,
      group: 'custom',
      isAI: true,
      ...(picked && models.some((m) => m.modelId === picked)
        ? { model: picked }
        : models[0]?.modelId
          ? { model: models[0].modelId }
          : {}),
    })
  }
  return out
}
