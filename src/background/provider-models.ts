/**
 * 「获取可用模型」（SPEC §4.1 / §4.2）。
 *
 * 独立成模块的原因：background 消息分支只做调度，网络与响应解析逻辑
 * 可脱离 chrome 环境单测。
 *
 * 协议差异（DESIGN §10.0）：Anthropic Messages **没有** `/models` 列表端点，
 * 因此该协议下不发起请求，直接返回明确提示，由 UI 降级为「从内置清单选择」。
 *
 * 失败语义（SPEC §4.1）：任何失败都返回 `error` 且 `models` 为**空数组**，
 * UI 必须**保留用户已填写的模型目录**（不覆盖、不清空）。
 */

/** 拉取参数。 */
export interface FetchModelsParams {
  apiUrl: string
  apiProtocol: string
  apiKey?: string
  endpointPath?: string
  /** 注入 fetch 便于测试。 */
  fetchImpl?: typeof fetch
}

/** 拉取结果。 */
export interface FetchModelsResult {
  models: string[]
  /** 失败原因（已分类的中文提示）；成功时为空。 */
  error?: string
}

/** 请求超时（毫秒）。 */
const REQUEST_TIMEOUT_MS = 15_000

/**
 * 从 OpenAI 兼容的 `{base}/models` 解析模型 id 列表。
 *
 * 兼容三种常见响应：`{data:[{id}]}`、`{models:[{id}|string]}`、
 * 以及直接是数组。
 */
export function parseModelsResponse(payload: unknown): string[] {
  const collect = (input: unknown): string[] => {
    if (!Array.isArray(input)) return []
    const out: string[] = []
    for (const item of input) {
      if (typeof item === 'string' && item.trim()) out.push(item.trim())
      else if (item && typeof item === 'object') {
        const id = (item as Record<string, unknown>).id
        if (typeof id === 'string' && id.trim()) out.push(id.trim())
      }
    }
    return out
  }
  if (Array.isArray(payload)) return collect(payload)
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>
    const data = collect(record.data)
    if (data.length) return data
    const models = collect(record.models)
    if (models.length) return models
  }
  return []
}

/** 协议末端路径（DESIGN §7.1 的 OpenCode Zen 分支端点）。 */
const PROTOCOL_SUFFIXES = ['/chat/completions', '/responses', '/messages'] as const

/** 把 base URL 与 `/models` 拼接（去掉尾部斜杠，避免双斜杠）。 */
export function modelsEndpoint(apiUrl: string, endpointPath?: string): string {
  const base = apiUrl.trim().replace(/\/+$/, '')
  // endpointPath 是**完成端点**（如 `/openai/v1/chat/completions`）；
  // 需去掉整段协议末端再接 /models，只切最后一段会多留 `/chat`。
  if (endpointPath && endpointPath.includes('/')) {
    let root = endpointPath
    for (const suffix of PROTOCOL_SUFFIXES) {
      if (root.endsWith(suffix)) {
        root = root.slice(0, -suffix.length)
        break
      }
    }
    root = root.replace(/\/+$/, '')
    if (root) return `${base}${root}/models`
  }
  return `${base}/models`
}

/** 分类错误提示（SPEC §4.1 要求「明确提示」）。 */
export function classifyFetchError(status?: number, message?: string): string {
  if (status === 401 || status === 403) return 'API 密钥无效或没有权限（401/403），请检查密钥。'
  if (status === 404) return '该提供商不提供 /models 列表端点（404），请手动添加模型。'
  if (status === 429) return '请求过于频繁（429），请稍后重试。'
  if (typeof status === 'number' && status >= 500) {
    return `提供商服务端错误（${status}），请稍后重试。`
  }
  if (message && /timeout|timed out|abort/i.test(message)) {
    return '请求超时，请检查网络或 API 地址。'
  }
  if (message && /failed to fetch|network|load failed/i.test(message)) {
    return '网络请求失败，请检查 API 地址与网络连接。'
  }
  return message ? `获取模型失败：${message}` : '获取模型失败，请检查配置。'
}

/** 拉取可用模型。失败时返回 error，models 恒为空数组（不覆盖用户目录）。 */
export async function fetchProviderModels(
  params: FetchModelsParams,
): Promise<FetchModelsResult> {
  const { apiUrl, apiProtocol, apiKey, endpointPath, fetchImpl = fetch } = params

  if (apiProtocol === 'anthropic-messages') {
    return {
      models: [],
      error: 'Anthropic Messages 协议不提供模型列表端点，请从内置清单选择或手动添加模型。',
    }
  }
  if (!/^https?:\/\//.test(apiUrl.trim())) {
    return { models: [], error: 'API 地址不合法，请以 http(s):// 开头。' }
  }

  const headers: Record<string, string> = { Accept: 'application/json' }
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`

  try {
    const response = await fetchImpl(modelsEndpoint(apiUrl, endpointPath), {
      method: 'GET',
      headers,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
    if (!response.ok) {
      return { models: [], error: classifyFetchError(response.status) }
    }
    const payload: unknown = await response.json()
    const models = parseModelsResponse(payload)
    if (models.length === 0) {
      return {
        models: [],
        error: '提供商返回了空的模型列表，请手动添加模型或使用内置清单。',
      }
    }
    // 去重并保持原顺序
    return { models: [...new Set(models)] }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return { models: [], error: classifyFetchError(undefined, message) }
  }
}
