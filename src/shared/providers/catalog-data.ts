/**
 * 提供商目录的**类型与数据**（不含 zod）。
 *
 * 拆分原因：UI 侧（options 页）只需读取目录数据与类型，
 * 不需要运行时校验 —— 让 UI 引用本文件可避免把 zod 打进 options bundle。
 *
 * 证据：docs/delivery/DESIGN.md §7（2026-10-25 官方文档一手来源核实）
 * 参见 SPEC §4.3、§4.4。
 */

/**
 * AI 专家预设 id（SPEC §4.5「AI 专家」下拉）。
 *
 * 逐字取自原版 `default_config.json` → 顶层 `aiAssistantIds`
 * （21 个唯一值，含重复项 `fiction`），另加各 AI 服务默认的 `common`。
 * 原版的**提示词正文由服务端下发**，本地配置只有 id 清单 ——
 * 本项目按 §3.2 不实现远端 prompts 子系统，故仅保存/透传 id，
 * 不擅自编造各专家的提示词文本（见 ALIGNMENT 登记）。
 */
export const AI_ASSISTANT_IDS: readonly string[] = Object.freeze([
  'common',
  'paraphrase',
  'plain-english',
  'paragraph-summarizer-expert',
  'twitter',
  'tech',
  'reddit',
  'paper',
  'news',
  'music',
  'medical',
  'legal',
  'github',
  'game',
  'ecommerce',
  'financial',
  'fiction',
  'ao3',
  'ebook',
  'design',
  'web3',
  'bilingual-mix',
])

/**
 * API 协议（SPEC §4.4）。
 *
 * - `openai-chat-completions`：`POST {base}/chat/completions`
 * - `openai-responses`：`POST {base}/responses`
 * - `anthropic-messages`：`POST {base}/messages`
 */
export type ApiProtocol = 'openai-chat-completions' | 'openai-responses' | 'anthropic-messages'

/** 三种协议（见上文「统一允许三种」）。 */
export const API_PROTOCOLS: readonly ApiProtocol[] = Object.freeze([
  'openai-chat-completions',
  'openai-responses',
  'anthropic-messages',
])

/** 站点区域（MiniMax / Kimi 双域名）。DESIGN §7.3、§7.4。 */
export type ProviderRegion = 'global' | 'cn'

/**
 * 三种 API 协议（用户 2026-11-29 裁决）。
 *
 * 原先逐家声明 `supportedProtocols` 时**多数提供商写错**（把只支持
 * OpenAI Chat Completions 的写成也支持 Anthropic Messages 等）。
 * 目前的这些网关都提供三套兼容端点（`/chat/completions`、`/responses`、
 * `/messages`），逐家甄别的收益远小于猜错的风险 ⇒ **统一允许三种**，
 * `defaultProtocol` 仍保留各家首选（决定初始值）。
 */

/** 内置提供商目录项。 */
export interface ProviderCatalogEntry {
  /** 提供商 id（小写字母开头，SPEC §4.2）。 */
  id: string
  /** UI 显示名。 */
  name: string
  /** 默认 base URL（不含协议路径）。 */
  baseUrl: string
  /** 默认协议（决定下拉初始值）。 */
  defaultProtocol: ApiProtocol
  /** 可选协议集合（2026-11-29 起统一为三种）。 */
  supportedProtocols: ApiProtocol[]
  /** 密钥环境变量名。 */
  apiKeyEnvVar: string
  /** 默认模型清单。 */
  defaultModels: string[]
  /** 是否支持「获取可用模型」。 */
  supportsModelListing: boolean
  /**
   * 站点区域（双域名提供商需要）。
   *
   * ⚠️ 2026-11-29（用户要求 4）：**不再有「站点区域」下拉**——区域直接体现在
   * 提供商名称与 API 地址上。`region` 只用于给选项名加「（国内站）/（国际站）」
   * 后缀，并从 `alternateBaseUrl` 给出另一站地址提示。
   */
  region?: ProviderRegion
  /** 另一站点的 base URL（区域提示用，不参与请求）。 */
  alternateBaseUrl?: string
  /**
   * 覆盖协议推导的端点路径。
   *
   * OpenCode Zen 必需 —— 其模型按族分路径（DESIGN §7.1）。
   */
  endpointPath?: string
  /**
   * 该提供商的出厂「每秒最大请求数」（原版 `translationServices.<id>.limit`）。
   *
   * 证据（`recovery-v1.36.5-unpack/original-1365/default_config.json`）：
   * openrouter=5、deepseek=10、kimi=10、glm(zhipu)=10、mimo=4。
   * 原版目录里**没有**本项目的 OpenCode Zen / MiniMax —— 二者按同类网关取
   * openrouter 的 5（同为多模型聚合中转）并在 DESIGN 登记。
   *
   * 缺省 ⇒ 回退 AI 基类 `Dg` 的 10（`background/entry.js:26334`）。
   */
  defaultLimit?: number
  /**
   * 该提供商的出厂「启用富文本翻译」（原版 `enableRichTranslate`）。
   *
   * 证据：openrouter=true、deepseek=false、kimi=false、glm(zhipu)=false、
   * mimo=true。OpenCode Zen / MiniMax 原版无对应项 ⇒ 取 ai 基类默认 true
   * （`options_v2/jl.js:43-51` 的 `default: true`）。
   */
  defaultEnableRichTranslate?: boolean
  /** 官方文档地址（证据来源）。 */
  docsUrl?: string
  /** 允许附加字段（与 zod `looseObject` 的索引签名兼容）。 */
  [key: string]: unknown
}

/**
 * 内置提供商目录（首批 7 家，SPEC §4.3）。
 *
 * **数据驱动**：新增提供商只需在此追加数据，不改代码路径（SPEC §4.3）。
 *
 * 证据来源逐项见 docs/delivery/DESIGN.md §7 的「来源」列。
 */
export const BUILTIN_PROVIDER_CATALOG: ProviderCatalogEntry[] = [
  {
    id: 'openrouter',
    defaultLimit: 5,
    defaultEnableRichTranslate: true,
    name: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultProtocol: 'openai-chat-completions',
    supportedProtocols: [...API_PROTOCOLS],
    apiKeyEnvVar: 'OPENROUTER_API_KEY',
    defaultModels: [
      'anthropic/claude-haiku-5.5',
      'openai/gpt-6-luna',
      'qwen/qwen3.8-flash',
      'deepseek/deepseek-v4.1-flash',
      'google/gemini-3.8-flash',
      'openai/gpt-6.1-sol',
      'anthropic/claude-sonnet-5.5',
      'openai/gpt-4o-mini',
    ],
    supportsModelListing: true,
    docsUrl: 'https://openrouter.ai/api/v1/models',
  },
  {
    id: 'opencode-zen',
    defaultLimit: 5,
    defaultEnableRichTranslate: true,
    name: 'OpenCode Zen',
    baseUrl: 'https://opencode.ai/inference',
    defaultProtocol: 'openai-chat-completions',
    supportedProtocols: [...API_PROTOCOLS],
    apiKeyEnvVar: 'OPENCODE_API_KEY',
    defaultModels: [
      'qwen3.8-max',
      'deepseek-v4-pro',
      'deepseek-v4.1-flash',
      'minimax-m3',
      'minimax-m2.7',
      'glm-5.3',
      'glm-5.2',
      'glm-5.1',
      'glm-5',
      'kimi-k2.6',
      'kimi-k3',
      'mistral-large-4',
      'claude-fable-5-1',
      'claude-opus-5-5',
      'claude-opus-5',
      'claude-opus-4-8',
      'claude-opus-4-7',
      'claude-opus-4-6',
      'claude-opus-4-5',
    ],
    supportsModelListing: true,
    // 模型按族分路径，base URL + 协议推不出端点（DESIGN §7.1）
    endpointPath: '/openai/v1/chat/completions',
    docsUrl: 'https://opencode.ai/docs/en/zen',
  },
  {
    id: 'deepseek',
    defaultLimit: 10,
    defaultEnableRichTranslate: false,
    name: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    defaultProtocol: 'openai-chat-completions',
    supportedProtocols: [...API_PROTOCOLS],
    apiKeyEnvVar: 'DEEPSEEK_API_KEY',
    defaultModels: ['deepseek-flash', 'deepseek-v4-pro'],
    supportsModelListing: true,
    docsUrl: 'https://api.deepseek.com/models',
  },
  {
    id: 'minimax',
    defaultLimit: 5,
    defaultEnableRichTranslate: true,
    name: 'MiniMax',
    baseUrl: 'https://api.minimax.io/v1',
    alternateBaseUrl: 'https://api.minimaxi.com/v1',
    defaultProtocol: 'openai-chat-completions',
    supportedProtocols: [...API_PROTOCOLS],
    apiKeyEnvVar: 'MINIMAX_API_KEY',
    defaultModels: ['MiniMax-M3.1-Flash', 'MiniMax-M3'],
    supportsModelListing: true,
    region: 'global',
    docsUrl: 'https://platform.minimax.io/docs/guides/text-generation',
  },
  {
    id: 'glm',
    defaultLimit: 10,
    defaultEnableRichTranslate: false,
    name: 'GLM',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    defaultProtocol: 'openai-chat-completions',
    supportedProtocols: [...API_PROTOCOLS],
    apiKeyEnvVar: 'GLM_API_KEY',
    defaultModels: [
      'GLM-5.3-Flash',
      'GLM-5.3-FlashX',
      'GLM-5.3',
      'GLM-5.2',
      'GLM-5.1',
      'GLM-5-Turbo',
      'GLM-5',
      'GLM-4.7',
      'GLM-4.6',
      'GLM-4.5',
      'glm-4',
    ],
    supportsModelListing: true,
    region: 'cn',
    docsUrl: 'https://open.bigmodel.cn/api/paas/v4',
  },
  {
    id: 'kimi',
    defaultLimit: 10,
    defaultEnableRichTranslate: false,
    name: 'Kimi',
    baseUrl: 'https://api.moonshot.cn/v1',
    alternateBaseUrl: 'https://api.moonshot.ai/v1',
    defaultProtocol: 'openai-chat-completions',
    supportedProtocols: [...API_PROTOCOLS],
    apiKeyEnvVar: 'MOONSHOT_API_KEY',
    defaultModels: [
      'kimi-k3.1-pro',
      'kimi-k3.1-pro-highspeed',
      'kimi-k3',
      'kimi-k2.7-code',
      'kimi-k2.6',
    ],
    supportsModelListing: true,
    region: 'cn',
    docsUrl: 'https://platform.kimi.com/docs/guide/start/quick-start',
  },
  {
    id: 'mimo',
    defaultLimit: 4,
    defaultEnableRichTranslate: true,
    name: 'MiMo',
    baseUrl: 'https://api.xiaomimimo.com/v1',
    defaultProtocol: 'openai-chat-completions',
    supportedProtocols: [...API_PROTOCOLS],
    apiKeyEnvVar: 'XIAOMIMIMO_API_KEY',
    defaultModels: ['mimo-v2.6-flash', 'mimo-v2.6-pro'],
    // 原版无对应服务；端点未在官方文档中确证 → 不提供「获取可用模型」
    supportsModelListing: false,
    docsUrl: 'https://api.xiaomimimo.com/v1',
  },
]
