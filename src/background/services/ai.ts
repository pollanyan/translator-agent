/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * AI 引擎（OpenAI 兼容 / Anthropic Messages / Gemini）。
 *
 * 证据：
 *   - 请求体与端点：recovery-v1.34.4-unpack/original-default-config.json → `translationServices.ai`
 *     （`baseUrlApiPath` 默认 "/chat/completions"；claude 为 "/messages"）
 *   - 提示词与占位符：同文件 `ai.systemPrompt` / `ai.multipleSystemPrompt` 等
 *   - 响应解析：src/shared/schema/translate-response.ts
 * 参见 docs/delivery/DESIGN.md §4.5。
 */

import {
  AI_BATCH_PLAIN_TEXT_PROTOCOL_PROMPT,
  AI_BATCH_PROTOCOL_SYSTEM_PROMPT,
  AI_BATCH_TASK_SYSTEM_PROMPT,
  AI_BATCH_USER_PROMPT,
  AI_PROMPT,
} from '../../shared/schema/ai-common-settings.ts'
import {
  parseAnthropicResponse,
  parseOpenAiResponse,
} from '../../shared/schema/translate-response.ts'
import { PARAGRAPH_SEPARATOR } from '../../shared/constants.ts'
import { ensureProviderHeaderRule } from '../request-headers.ts'
import {
  AI_BATCH_TERMINOLOGY_PROMPT,
  buildMarkerBatchText,
  filterAiBatchTerms,
  hasMarkerCollision,
  parseMarkerBatchResponse,
  parseMarkerBatchTerms,
  type AiBatchItem,
} from './ai-batch-protocol.ts'
import {
  isSameTextFallbackActive,
  isSameTextResult,
  normalizeAiBatchPolicy,
} from '../../shared/ai-batch-policy.ts'

/**
 * 把 AI 服务返回的译文按 %% 切回多段（**旧协议的兼容路径**）。
 *
 * 2026-11-18（v0.0.29）对齐原版 normalize（entry.js:38662）：国产模型常返回
 * 「译A\n%%\n译B」或「译A%%译B」，%% 前后换行数不固定，先归一化成标准 SEP
 * 再切，避免整批合并成 1 段导致译文错位/漏译。
 *
 * ⚠️ **2026-11-21：本函数降级为「模型无视标记协议」的兼容路径**。
 * 主路径已改为原版的 `[[pN]]` 标记协议（见 `ai-batch-protocol.ts`）——
 * `%%` 分隔符对国产模型不可靠（丢分隔符 / 改换行 / 合并）⇒ 译文条数少于
 * 请求条数 ⇒ 内容脚本按下标回填时**批次尾部段落拿不到译文**
 * ⇒ 页面表现为「只有一部分段落被翻译」（用户 2026-11-21 实测主诉）。
 */
function splitTranslatedParts(content: string): string[] {
  const normalized = content.replace(/\s*%%\s*/g, `\n\n${PARAGRAPH_SEPARATOR}\n\n`)
  return normalized
    .split(`\n\n${PARAGRAPH_SEPARATOR}\n\n`)
    .map((p) => p.trim())
    .filter((p) => p.length > 0)
}
import {
  BaseTranslationService,
  TranslationError,
  withRequestTimeout,
  isRefusalResponse,
  type RateLimit,
  type ServiceConfig,
  type TranslateRequest,
  type TranslateResult,
  parseJsonResponse,
} from './base.ts'

/** AI 服务的公共字段（对应原版 `ai` 基类定义）。 */
export interface AiServiceConfig extends ServiceConfig {
  baseUrlApiPath?: string | null
  systemPrompt?: string | null
  multipleSystemPrompt?: string | null
  prompt?: string | null
  multiplePrompt?: string | null
  model?: string | null
  temperature?: number | null
  max_tokens?: number | null
  /** 由用户术语库生成的 `{{terms_prompt}}` 内容（未启用时为空串）。 */
  termsPrompt?: string | null
}

/**
 * 提示词占位符插值（纯函数，便于单测）。
 *
 * ⚠️ 原版 `ai.systemPrompt` 含 `{{title_prompt}}` / `{{summary_prompt}}` /
 * `{{terms_prompt}}` 等占位符（SPEC §4.5 占位符全集）。这些由上下文分析
 * 或服务端模板填充；本项目无该子系统（§3.2 排除项），对应值为空串。
 * 旧实现只替换 to/from/text ⇒ 请求体里残留字面量 `{{terms_prompt}}`。
 * 现在未提供的占位符一律清空。
 */
export function interpolatePrompt(
  template: string,
  vars: Record<string, string | undefined>,
): string {
  let result = template
  for (const [key, value] of Object.entries(vars)) {
    if (value === undefined) continue
    result = result.replaceAll(`{{${key}}}`, value)
  }
  return result.replace(/\{\{[a-zA-Z_]+\}\}/g, '')
}

/**
 * AI 翻译通用实现（OpenAI 兼容协议为默认）。
 *
 * 证据：DESIGN §4.5.1 —— 端点 `POST {base}/chat/completions`，
 * 分隔符 `%%`，每批段数取 `maxTextGroupLengthPerRequest`。
 */
export class AiTranslationService extends BaseTranslationService {
  /** AI 服务标记（影响批次计算逻辑）。 */
  override readonly isAI = true

  /**
   * ⚠️ **AI 基类的单请求上限是 1200，不是基类的 1800**（原版 `cd` 类：
   * `maxTextLength=1200; maxTextGroupLength=1`）。
   *
   * - **recommended（增强）模式**：单请求上限 = 批段数 × `textLengthPerItem`
   *   （8 × 200 = 1600）⇒ 本默认值不参与；
   * - **custom（自定义）模式**：单请求上限就是本值 ⇒ 原版 1200 / 我们此前 1800
   *   ⇒ **2026-11-22 对齐为 1200**（用户要求「默认值对齐」）。
   *
   * ⚠️ **只改 AI 服务**：原版的 google 类是 `maxTextLength=1200;
   * maxTextGroupLength=25`、bing 是服务配置里的 1800 —— 二者与 AI 基类无关，
   * 本轮**不动**（动 google 会移动快照矩阵基线，需单独一轮重采）。
   */
  override readonly maxTextLength = 1200
  /** 原版 AI 基类 `cd`：`maxTextGroupLength=1`（AI 路径实际用服务级配置值）。 */
  override readonly maxTextGroupLength = 1

  /**
   * AI 服务的默认限流 = `{ limit: 10, interval: 1300 }`。
   *
   * 证据：原版 AI 基类 `Dg.getDefaultRateLimit()`
   * （`background/entry.js:26334-26339`）—— 与基类 `Re` 的 7/1250 不同。
   * 服务配置的 `limit` / `interval` 仍可覆盖（设置页「每秒最大请求数」）。
   */
  protected override getDefaultRateLimit(): RateLimit {
    return { limit: 10, interval: 1300 }
  }

  protected readonly aiConfig: AiServiceConfig

  constructor(serviceConfig: ServiceConfig) {
    super(serviceConfig)
    this.aiConfig = serviceConfig as AiServiceConfig
  }

  /** API 基址（去掉尾部斜杠）。 */
  protected getBaseUrl(): string {
    const apiUrl = String(this.aiConfig.apiUrl ?? 'https://api.openai.com/v1')
    return apiUrl.replace(/\/+$/, '')
  }

  /** API 路径。 */
  protected getApiPath(): string {
    return this.aiConfig.baseUrlApiPath ?? '/chat/completions'
  }

  /** 完整端点。对齐原版 Ks()（entry.js:9927）：baseUrl（去尾斜杠）+ apiPath。
   * ⚠️ 原版不做「apiUrl 已含 apiPath」去重：apiUrl=/v1 + path=/v1/messages
   * ⇒ /v1/v1/messages 是原版行为（见 ai-translate.test.ts 的 claude 用例），
   * 用户配置时应填不含重复的 apiUrl。
   */
  getEndpoint(): string {
    return `${this.getBaseUrl()}${this.getApiPath()}`
  }

  /** 默认模型。 */
  protected getModel(): string {
    return String(this.aiConfig.model ?? 'gpt-4o-mini')
  }

  /**
   * 构建请求体。
   *
   * ⚠️ **2026-11-21 重大修正（用户主诉的直接成因）**：
   * 本项目此前用 `%%` 把多段拼成一段、用 `multipleSystemPrompt` /
   * `multiplePrompt` 发提示词；原版 v1.34.4 实际用的是**逐项编号的
   * `[[pN]]` 标记协议**（原版 `Bz()` / `Sh()` / `Uz()`）。
   *
   * 原版 `_translate()`（background.js @1364684）的提示词选择：
   * ```js
   * let l = this.aiBatchMode === "custom" ? this.prompt || "" : this.aiBatchUserPrompt,
   *     g = this.systemPrompt || "",
   *     y = u?.aiBatchMarkerProtocol === 1,     // ← 多项
   *     v = u?.aiBatchPlainTextProtocol === 1,  // ← 单条
   *     T = y || v;
   * if (T) { g = this.aiBatchTaskSystemPrompt; ... }
   * y ? R += `\n${this.replaceHolder(this.aiBatchProtocolSystemPrompt, P)}`
   *   : v && (R += l7);
   * ```
   * ⇒ **批量路径的系统提示词恒为 `aiBatch.taskSystemPrompt`**，
   * `systemPrompt` / `multipleSystemPrompt` 只在非批量路径用。
   */
  protected buildBody(
    texts: string[],
    from: string,
    to: string,
    promptOverride?: { systemPrompt: string; userPrompt: string },
  ): Record<string, unknown> {
    const vars = { to, from, target_language: to }
    const termsPrompt = String(this.aiConfig.termsPrompt ?? '')

    // ⚠️ **自定义提示词路径**（划词翻译，原版 `content_main/rc.js:1376-1436`）：
    // 原版划词请求体是 `messages: [system, user]`，**原样使用**提示词，
    // 不套批量标记协议、不追加纯文本协议（那是网页翻译的协议）。
    if (promptOverride) {
      const body: Record<string, unknown> = {
        model: this.getModel(),
        messages: [
          { role: 'system', content: promptOverride.systemPrompt },
          { role: 'user', content: promptOverride.userPrompt },
        ],
        temperature: this.aiConfig.temperature ?? 0,
        stream: false,
      }
      const maxTokens = this.aiConfig.max_tokens
      if (typeof maxTokens === 'number') body.max_tokens = maxTokens
      for (const [key, value] of Object.entries(this.aiConfig.bodyConfigs ?? {})) {
        body[key] = value
      }
      return body
    }

    const isMultiple = texts.length > 1
    const items: AiBatchItem[] = texts.map((text, index) => ({ id: `p${index}`, text }))
    // 原版 `Sh()`：多条且源文本**不含协议标记行** ⇒ 标记协议；
    // 单条 ⇒ 纯文本协议；多条且**冲突** ⇒ 原版抛错，本项目降级为纯文本。
    const useMarkers = isMultiple && !items.some((item) => hasMarkerCollision(item.text))

    // ⚠️ **优先级照原版 `_translate()`**（`background.js` @1470287 附近，逐字）：
    // ```js
    // let d = this.systemPrompt || ""
    // if (T) { d = this.aiBatchTaskSystemPrompt }                               // 协议生效（标记/纯文本）
    // !T && this.aiBatchMode !== "custom" && w.length === 1 && (d = this.aiBatchTaskSystemPrompt)
    // ```
    // ⇒ 我方两条路径（`useMarkers` 标记协议 / 纯文本协议）**都对应原版 `T`**
    // ⇒ 批量路径恒用 `aiBatch.taskSystemPrompt`（**包括 custom 模式**）。
    // ⚠️ 专家要改**批量**提示词，路径是专家的 `aiBatch.taskSystemPrompt` /
    // `aiBatch.userPrompt`（`Jf()` 的 `{...服务级, ...专家级}` 专家级覆盖），
    // **不是** `systemPrompt`（后者在批量路径不生效，原版如此）。
    const taskSystemPrompt = String(
      this.aiConfig.aiBatch?.taskSystemPrompt ??
        this.aiConfig.systemPrompt ??
        AI_BATCH_TASK_SYSTEM_PROMPT,
    )
    const protocolSystemPrompt = String(
      this.aiConfig.aiBatch?.protocolSystemPrompt ?? AI_BATCH_PROTOCOL_SYSTEM_PROMPT,
    )
    // 原版：`aiBatchMode === "custom"` 用服务级 `prompt`，否则用
    // `aiBatch.userPrompt`。
    const batchUserPrompt = String(
      this.aiConfig.aiBatch?.userPrompt ?? this.aiConfig.prompt ?? AI_BATCH_USER_PROMPT,
    )
    const userPromptTemplate =
      this.getAiBatchMode() === 'custom'
        ? String(this.aiConfig.prompt ?? AI_PROMPT)
        : batchUserPrompt

    // ⚠️ **只插值一次**：分两次插值会把第一次没提供的占位符（如
    // `{{terms_prompt}}`）提前清空，第二次就补不回来了。
    const systemPrompt = useMarkers
      ? `${taskSystemPrompt}\n${protocolSystemPrompt}`
      : `${taskSystemPrompt}${AI_BATCH_PLAIN_TEXT_PROTOCOL_PROMPT}`
    // 默认任务提示词明确「Keep code, placeholders... unchanged」，但未点名
    // `<a id=N>` 这类行内占位标签；AI 服务（如 TokenFree）常把标签当噪音删掉
    // ⇒ 译文超链接丢失（Google / 微软走 HTML 原生接口无此问题）。
    // 仅在请求含 `<a id=N>` / `<strong id=N>` 等占位标签时追加一条精简提示，
    // 保持纯文本段落的请求体逐字不变。
    const htmlTagHint = /<(?:[a-zA-Z][a-zA-Z0-9-]*)\s+id=/i.test(texts.join(''))
      ? '\n\nKeep all inline HTML tags and their id attributes unchanged (e.g. <a id=0>...</a>), translating only the text inside them.'
      : ''
    const userText =
      (useMarkers ? buildMarkerBatchText(items) : texts.join(`\n\n${PARAGRAPH_SEPARATOR}\n\n`)) +
      htmlTagHint

    const batchPolicy = normalizeAiBatchPolicy(this.aiConfig.aiBatchPolicy)
    const body: Record<string, unknown> = {
      model: this.getModel(),
      messages: [
        {
          role: 'system',
          content: this.interpolate(systemPrompt, {
            ...vars,
            terms_prompt: termsPrompt,
            ai_batch_terminology_prompt: batchPolicy.enableArticleTerminology
              ? AI_BATCH_TERMINOLOGY_PROMPT
              : '',
          }),
        },
        {
          role: 'user',
          content: this.interpolate(userPromptTemplate, { ...vars, text: userText }),
        },
      ],
      temperature: this.aiConfig.temperature ?? 0,
      stream: false,
    }
    const maxTokens = this.aiConfig.max_tokens
    if (typeof maxTokens === 'number') body.max_tokens = maxTokens

    // 合并 bodyConfigs（原版 `bodyConfigs`）
    for (const [key, value] of Object.entries(this.aiConfig.bodyConfigs ?? {})) {
      body[key] = value
    }
    return body
  }

  /** 提示词占位符插值（委托给纯函数 `interpolatePrompt`）。 */
  protected interpolate(template: string, vars: Record<string, string | undefined>): string {
    return interpolatePrompt(template, vars)
  }

  /** 请求头。 */
  protected buildHeaders(): Record<string, string> {
    const apiKey = this.aiConfig.apiKey
    return {
      'Content-Type': 'application/json',
      // OpenAI 兼容协议用 Bearer；密钥为空时不注入（免费网关场景）。
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      ...(this.aiConfig.headerConfigs ?? {}),
    }
  }

  /**
   * 发一次请求，拿回模型的**原始文本**。
   *
   * 拆出来是为了让「标记协议解析」与「恢复重试」共用同一条请求链。
   */
  protected async requestContent(
    texts: string[],
    from: string,
    to: string,
    signal?: AbortSignal,
    promptOverride?: { systemPrompt: string; userPrompt: string },
  ): Promise<string> {
    let response: Response
    // 请求超时（原版 `qn.js:91-93` 的 `requestTimeout`）
    const timeout = withRequestTimeout(signal, this.requestTimeout)
    try {
      const endpoint = this.getEndpoint()
      // 2026-12-24：发请求前确保该 URL 有移除 Origin/Referer 的动态规则
      // （覆盖未落盘表单、内置覆盖、历史恢复等所有路径，不再依赖调用点手调）。
      await ensureProviderHeaderRule(endpoint)
      response = await fetch(endpoint, {
        method: 'POST',
        headers: this.buildHeaders(),
        body: JSON.stringify(this.buildBody(texts, from, to, promptOverride)),
        signal: timeout.signal,
      })
    } catch (error) {
      if (signal?.aborted) {
        throw new TranslationError('aborted', '请求已取消')
      }
      throw new TranslationError('fetchError', `AI 服务 NETWORK_ERROR: ${String(error)}`, {
        retryable: true,
      })
    } finally {
      timeout.dispose()
    }

    if (!response.ok) {
      // ⚠️ **必须把提供商返回的错误正文带出来**（2026-11-30 用户主诉：
      // 「获取可用模型能成功，但点测速始终不过，API Key / baseURL 都是对的」）。
      //
      // 证据：原版非 2xx 分支（`background.js` 的
      // `}else{…let h;try{h=await f.text()}catch…;let b="";h&&(b=h.slice(0,500));
      //  …throw new F("fetchError", y)…}`）—— message 就是**响应体前 500 字**，
      // 不是 `HTTP 404` 这种壳文案。原版因此能把
      // `{"error":{"message":"No endpoints found for …"}}` 直接呈现给用户。
      let detail = ''
      try {
        detail = (await response.text()).slice(0, 500)
      } catch {
        // 响应体读不出来（连接中断等）⇒ 退回状态码文案
      }
      // 响应体常是 `{"error":{"message":"…"}}`：抽出 message 给用户看，
      // 抽不出来就整段截断（与原版一致）。
      let shown = detail.trim()
      try {
        const parsed = JSON.parse(shown) as {
          error?: { message?: unknown } | string
          message?: unknown
        }
        const message =
          (typeof parsed.error === 'object' &&
          parsed.error &&
          typeof parsed.error.message === 'string'
            ? parsed.error.message
            : undefined) ?? (typeof parsed.message === 'string' ? parsed.message : undefined)
        if (message) shown = message
      } catch {
        // 不是 JSON（HTML 网关错误页等）⇒ 保留原文
      }
      throw new TranslationError('httpError', shown || `AI 服务 HTTP ${response.status}`, {
        retryable: response.status >= 500 || response.status === 429,
        status: response.status,
      })
    }

    const payload = await parseJsonResponse(response)
    const content = this.parseResponsePayload(payload)
    if (content === null) {
      throw new TranslationError('parseResponseError', 'AI 服务响应解析失败')
    }
    return content
  }

  /**
   * 解析引擎响应体 → 译文文本（OpenAI 兼容；Claude 覆写）。
   */
  protected parseResponsePayload(payload: unknown): string | null {
    return parseOpenAiResponse(payload)
  }

  /**
   * 把模型响应映射回**与请求等长**的译文数组（**按 id**，不是按下标）。
   *
   * ⚠️ **这是本次修正的核心**：原版把译文存在 `Map<id, text>`，
   * 缺失的 id 记为「未解决」并走恢复；本项目此前按下标回填 ⇒ 模型少返回
   * 一条时，**后面所有段落全部错位**（拿到空串 ⇒ 不渲染 ⇒ 整段漏译）。
   */
  protected mapResponseToItems(content: string, count: number): string[] {
    // 原版 `jz()` 的 `single` 分支：单条请求时，**整段响应**就是这一条的译文。
    if (count === 1) return [content.trim()]
    const parsed = parseMarkerBatchResponse(content)
    if (parsed.length > 0) {
      const byId = new Map(parsed.map((item) => [item.id, item.text]))
      return Array.from({ length: count }, (_, index) => byId.get(`p${index}`) ?? '')
    }
    // 模型**无视了标记协议** ⇒ 退回 `%%` 切分（旧协议兼容路径）。
    const parts = splitTranslatedParts(content)
    if (parts.length === count) return parts
    return Array.from({ length: count }, (_, index) => parts[index] ?? '')
  }

  async translateList(request: TranslateRequest): Promise<TranslateResult> {
    const { text, from, to, signal, promptOverride } = request
    if (text.length === 0) {
      return { text: [], from, to }
    }

    const policy = normalizeAiBatchPolicy(this.aiConfig.aiBatchPolicy)
    // 同文回退（原版 `Bfe()` + `Die()`）：显式选择/划词走 `promptOverride`，
    // 不属于批量翻译路径 ⇒ 不套用。
    const sameTextMin =
      !promptOverride && isSameTextFallbackActive(policy, from, to)
        ? policy.sameTextMinCharacters
        : undefined
    const collectTerms = !promptOverride && policy.enableArticleTerminology
    const refusalRegexps = this.aiConfig.ignoreResRegexs ?? []
    const terms: Array<{ source: string; target: string }> = []

    const sanitize = (items: string[], sources: string[]): string[] =>
      items.map((original, index) => {
        if (!original) return original
        // 拒答过滤（原版 `ignoreResRegexs`，DESIGN §4.5.4）：
        // 模型回「抱歉，我无法翻译…」这类内容时不能当译文渲染。
        if (refusalRegexps.length > 0 && isRefusalResponse(original, refusalRegexps)) return ''
        // 同文回退：译文与原文相同且达到最小字符数 ⇒ 视为未译，进入重试。
        if (
          sameTextMin !== undefined &&
          isSameTextResult(sources[index] ?? '', original, sameTextMin)
        ) {
          return ''
        }
        return original
      })

    const collectAcceptedTerms = (
      content: string,
      sources: string[],
      translations: string[],
    ): void => {
      if (!collectTerms) return
      const parsedTerms = parseMarkerBatchTerms(content)
      if (parsedTerms.length === 0) return
      for (const term of filterAiBatchTerms(parsedTerms, sources, translations)) {
        if (!terms.some((item) => item.source === term.source && item.target === term.target)) {
          terms.push(term)
        }
      }
    }

    const content = await this.requestContent(text, from, to, signal, promptOverride)
    const parsed = parseMarkerBatchResponse(content)
    const translated = sanitize(this.mapResponseToItems(content, text.length), text)
    collectAcceptedTerms(content, text, translated)

    // ── 恢复（原版 `recoveryPolicy: "budgeted_fallback"`）──────────────
    // 原版：模型漏回某些 id ⇒ 那些条目「未解决」⇒ 按 `maxRecoveryNodeRequests`
    // 轮次把**缺失的条目**重新请求。原版的 fallback 是「换另一个服务」，
    // 本项目是「把缺失条目**合成一批**重发」（仍是标记协议）⇒ 一轮只多
    // **一个**请求，不会把请求数放大到 N。
    //
    // ⚠️ **模型完全无视协议时（响应里一个标记都没有）不重试** ——
    // 用同样的方式重发不会变好，只会白白多花请求（v0.0.40 记录过
    // 「请求体膨胀 ⇒ MiniMax 单请求 hang」的教训）。
    const maxRecovery = Number(this.aiConfig.aiBatch?.maxRecoveryNodeRequests ?? 0)
    const recoveryAllowed =
      this.aiConfig.aiBatch?.recoveryPolicy !== 'none' &&
      maxRecovery > 0 &&
      (text.length > 1 ? parsed.length > 0 : sameTextMin !== undefined)
    if (recoveryAllowed) {
      let missing = translated
        .map((value, index) => (value ? -1 : index))
        .filter((index) => index >= 0)
      for (let round = 0; round < maxRecovery && missing.length > 0; round++) {
        if (signal?.aborted) break
        try {
          const retrySources = missing.map((index) => text[index])
          const retryContent = await this.requestContent(retrySources, from, to, signal)
          // 缺失项可能只剩 1 条 ⇒ 那次重发走的是**单条纯文本协议**
          // （原版 `Sh()` 的 single 分支）⇒ 用同一个映射函数处理两种形态。
          const retryItems = sanitize(
            this.mapResponseToItems(retryContent, missing.length),
            retrySources,
          )
          collectAcceptedTerms(retryContent, retrySources, retryItems)
          if (retryItems.every((value) => !value)) break
          retryItems.forEach((value, position) => {
            if (value) translated[missing[position]] = value
          })
        } catch {
          break
        }
        missing = translated
          .map((value, index) => (value ? -1 : index))
          .filter((index) => index >= 0)
      }
    }

    return { text: translated, from, to, ...(terms.length > 0 ? { terms } : {}) }
  }
}
/**
 * Anthropic Messages 协议。
 *
 * 证据：default_config.json → `translationServices.claude`
 * - `baseUrlApiPath: "/messages"`
 * - `headerConfigs`: anthropic-version + anthropic-dangerous-direct-browser-access
 */
export class ClaudeTranslationService extends AiTranslationService {
  /** 缺省基址是 Anthropic 域名（对齐原版 Ks 默认值 `https://api.anthropic.com/v1/messages`）。 */
  protected override getBaseUrl(): string {
    const apiUrl = String(this.aiConfig.apiUrl ?? 'https://api.anthropic.com/v1')
    return apiUrl.replace(/\/+$/, '')
  }

  protected override getApiPath(): string {
    return this.aiConfig.baseUrlApiPath ?? '/messages'
  }

  protected override buildHeaders(): Record<string, string> {
    const apiKey = this.aiConfig.apiKey
    return {
      'Content-Type': 'application/json',
      // 原版 claude.headerConfigs（DESIGN §4.5.1）
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
      // Anthropic Messages 协议用 x-api-key 而非 Authorization。
      ...(apiKey ? { 'x-api-key': apiKey } : {}),
      ...(this.aiConfig.headerConfigs ?? {}),
    }
  }

  protected override buildBody(texts: string[], from: string, to: string): Record<string, unknown> {
    const body = super.buildBody(texts, from, to)
    // Anthropic 用 max_tokens 而非 max_completion_tokens
    const messages = body.messages as { role: string; content: string }[]
    const system = messages.find((m) => m.role === 'system')?.content ?? ''
    const user = messages.find((m) => m.role === 'user')?.content ?? ''
    delete body.messages
    delete body.temperature
    return {
      ...body,
      system,
      messages: [{ role: 'user', content: user }],
      max_tokens: this.aiConfig.max_tokens ?? 4096,
    }
  }

  /** Claude 用 Anthropic Messages 的响应结构。 */
  protected override parseResponsePayload(payload: unknown): string | null {
    return parseAnthropicResponse(payload)
  }
}
