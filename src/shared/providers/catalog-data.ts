/**
 * 提供商目录的**类型与数据**（不含 zod）。
 *
 * 拆分原因：UI 侧（options 页）只需读取目录数据与类型，
 * 不需要运行时校验 —— 让 UI 引用本文件可避免把 zod 打进 options bundle。
 *
 * 证据：docs/DESIGN.md §7（2026-10-25 官方文档一手来源核实）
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
export type ApiProtocol =
  | 'openai-chat-completions'
  | 'openai-responses'
  | 'anthropic-messages'

/** 站点区域（MiniMax / Kimi 双域名）。DESIGN §7.3、§7.4。 */
export type ProviderRegion = 'global' | 'cn'

/** 内置提供商目录项。 */
export interface ProviderCatalogEntry {
  /** 提供商 id（小写字母开头，SPEC §4.2）。 */
  id: string
  /** UI 显示名。 */
  name: string
  /** 默认 base URL（不含协议路径）。 */
  baseUrl: string
  /** 默认可选协议；用户在 UI 中可切换到其它已支持协议。 */
  defaultProtocol: ApiProtocol
  /** 该提供商支持的协议集合。 */
  supportedProtocols: ApiProtocol[]
  /** 密钥环境变量名。 */
  apiKeyEnvVar: string
  /** 默认模型清单。 */
  defaultModels: string[]
  /** 是否支持「获取可用模型」。 */
  supportsModelListing: boolean
  /** 站点区域（双域名提供商需要）。 */
  region?: ProviderRegion
  /**
   * 覆盖协议推导的端点路径。
   *
   * OpenCode Zen 必需 —— 其模型按族分路径（DESIGN §7.1）。
   */
  endpointPath?: string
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
 * 证据来源逐项见 docs/DESIGN.md §7 的「来源」列。
 */
export const BUILTIN_PROVIDER_CATALOG: ProviderCatalogEntry[] = [
  {
    id: 'openrouter',
    name: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultProtocol: 'openai-chat-completions',
    supportedProtocols: ['openai-chat-completions'],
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
    name: 'OpenCode Zen',
    baseUrl: 'https://opencode.ai/inference',
    defaultProtocol: 'openai-chat-completions',
    supportedProtocols: ['openai-chat-completions', 'anthropic-messages'],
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
    name: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    defaultProtocol: 'openai-chat-completions',
    supportedProtocols: ['openai-chat-completions'],
    apiKeyEnvVar: 'DEEPSEEK_API_KEY',
    defaultModels: ['deepseek-flash', 'deepseek-v4-pro'],
    supportsModelListing: true,
    docsUrl: 'https://api.deepseek.com/models',
  },
  {
    id: 'minimax',
    name: 'MiniMax',
    baseUrl: 'https://api.minimax.io/v1',
    defaultProtocol: 'openai-chat-completions',
    supportedProtocols: ['openai-chat-completions', 'anthropic-messages'],
    apiKeyEnvVar: 'MINIMAX_API_KEY',
    defaultModels: ['MiniMax-M3.1-Flash', 'MiniMax-M3'],
    supportsModelListing: true,
    region: 'global',
    docsUrl: 'https://platform.minimax.io/docs/guides/text-generation',
  },
  {
    id: 'glm',
    name: 'GLM',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    defaultProtocol: 'openai-chat-completions',
    supportedProtocols: ['openai-chat-completions'],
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
    name: 'Kimi',
    baseUrl: 'https://api.moonshot.cn/v1',
    defaultProtocol: 'openai-chat-completions',
    supportedProtocols: [
      'openai-chat-completions',
      'openai-responses',
      'anthropic-messages',
    ],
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
    name: 'MiMo',
    baseUrl: 'https://api.xiaomimimo.com/v1',
    defaultProtocol: 'openai-chat-completions',
    supportedProtocols: ['openai-chat-completions'],
    apiKeyEnvVar: 'XIAOMIMIMO_API_KEY',
    defaultModels: ['mimo-v2.6-flash', 'mimo-v2.6-pro'],
    // 原版无对应服务；端点未在官方文档中确证 → 不提供「获取可用模型」
    supportsModelListing: false,
    docsUrl: 'https://api.xiaomimimo.com/v1',
  },
]

