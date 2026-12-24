/**
 * 自定义 AI 提供商的请求头修正（`declarativeNetRequest` 动态规则）。
 *
 * ## 为什么必须有这一层
 *
 * 扩展内 `fetch()` 到第三方域名时，Chromium 会带上
 *
 * ```
 * Origin: chrome-extension://<扩展 id>
 * ```
 *
 * 很多网关的 WAF / 反爬策略**直接拒绝**扩展来源（回 403）——
 * 用户 2026-12-01 的原话：「我配置的自定义模型 opentoken 始终测试不成功，
 * 返回 403」，而同一份 Key 用 curl / 其他客户端完全正常，原因就是
 * 那些客户端**根本不发 `Origin`**。
 *
 * 实测对照（本机 stub，`tools/_fake403.mjs`）：
 * - `GET /v1/models` ⇒ 服务 worker 发出的 fetch **不带** `Origin`
 *   ⇒ 200（所以「获取可用模型」能成功）
 * - `POST /v1/chat/completions` ⇒ 带 `Origin: chrome-extension://…`
 *   ⇒ 403（所以「测速」必失败）
 *
 * ## 原版怎么做（证据）
 *
 * 原版为**每个已知网关**手写规则，动作就是「删掉 / 改写 `Origin`、`Referer`」：
 * `~/translator-agent-original-plugin/request_modifier_rule.json`
 * ```json
 * { "id": 5, "action": { "type": "modifyHeaders", "requestHeaders": [
 *     { "header": "origin",  "operation": "remove" },
 *     { "header": "referer", "operation": "remove" } ] },
 *   "condition": { "urlFilter": "https://dict.youdao.com/jsonapi_s*",
 *                  "resourceTypes": ["xmlhttprequest"] } }
 *
 * { "id": 315, "action": { "type": "modifyHeaders", "requestHeaders": [
 *     { "header": "origin", "operation": "set", "value": "http://127.0.0.1:11434" } ] },
 *   "condition": { "urlFilter": "http://*:11434", "resourceTypes": ["xmlhttprequest"] } }
 * ```
 *
 * 原版是**枚举式**的（写死 32 条），因为它的提供商清单是内置的。
 * 本项目支持用户任意添加提供商 ⇒ 改为**按用户配置动态生成**同等规则：
 * 对每个自定义提供商的 `apiUrl` 加一条「移除 `Origin` / `Referer`」。
 * 语义与原版一致（都是为了让第三方网关收不到扩展来源），
 * 覆盖面比原版更准（用户配什么就修什么，不需要内置清单）。
 *
 * ## 为什么不用改写 `Origin` 而是移除
 *
 * 原版两种都用了：自家后端（DeepL / QQ / 火山）要「看起来像来自这些网站」，
 * 所以 `set` 成对应站点的来源；通用第三方网关只需要「不被识别成扩展」，
 * `remove` 更保守 —— 浏览器对跨域请求本来也不校验 `Origin` 是否缺失，
 * 缺失比伪造更容易被接受。
 */

/** 一条动态规则的最小形态（`chrome.declarativeNetRequest.Rule` 的子集）。 */
export interface HeaderRule {
  id: number
  priority: number
  action: {
    type: 'modifyHeaders'
    requestHeaders: { header: string; operation: 'remove' | 'set' | 'append'; value?: string }[]
  }
  condition: {
    urlFilter: string
    resourceTypes: ['xmlhttprequest']
  }
}

/**
 * 动态规则 id 段（原版静态规则占用 1-326）。
 *
 * 用 1000 起段，避免与静态规则冲突；上限 5000，够 4000 个自定义提供商。
 */
const RULE_ID_BASE = 1000

/** 由 `apiUrl` 推出规则里的 `urlFilter`（`origin` 通配 + 结尾 `*`）。 */
export function urlFilterForApiUrl(apiUrl: string): string | null {
  const trimmed = apiUrl.trim()
  if (!/^https?:\/\//i.test(trimmed)) return null
  let url: URL
  try {
    url = new URL(trimmed)
  } catch {
    return null
  }
  if (!url.hostname) return null
  // `urlFilter` 里 `|` = 起点锚、`||` = 域名锚、`*` = 通配。
  // 用 `||host/path*` 覆盖「同主机下的所有路径变体」（用户可能填 `/v1`、
  // 也可能填 `/v1/`，还可能服务端把请求重定向到 `/v1/chat/completions`）。
  const path = url.pathname.replace(/\/+$/, '')
  // ⚠️ 必须用 `url.host`（**含端口**）而不是 `hostname`：
  // `||127.0.0.1/v1*` 匹配不到 `http://127.0.0.1:18096/v1/...`
  // （`||` 域名锚之后紧跟的就是端口），本地网关 / 自建端口全部会失效。
  return `||${url.host}${path}*`
}

/**
 * 为所有自定义提供商生成规则。
 *
 * @param apiUrls 每个自定义提供商的 `apiUrl`（已落盘配置）
 * @returns 动态规则数组（去重后按顺序分配 id）
 */
export function buildProviderHeaderRules(apiUrls: readonly string[]): HeaderRule[] {
  const seen = new Set<string>()
  const rules: HeaderRule[] = []
  for (const apiUrl of apiUrls) {
    const filter = urlFilterForApiUrl(apiUrl)
    if (!filter || seen.has(filter)) continue
    seen.add(filter)
    rules.push({
      id: RULE_ID_BASE + rules.length,
      priority: 1,
      action: {
        type: 'modifyHeaders',
        requestHeaders: [
          { header: 'origin', operation: 'remove' },
          { header: 'referer', operation: 'remove' },
        ],
      },
      condition: { urlFilter: filter, resourceTypes: ['xmlhttprequest'] },
    })
  }
  return rules
}

/**
 * `urlFilter` 直接从**实际请求 URL** 推出（而不是从配置里的 apiUrl）。
 *
 * 2026-12-24：用户指出「测速 403」反复出现 —— 根因是规则同步只在若干个
 * 配置变更点手调，总有路径（表单未落盘、内置覆盖、历史恢复、模型列表…）
 * 漏掉。现在每次真正发请求前都调用 `ensureProviderHeaderRule()`，
 * 用请求 URL 的 `host+端口+路径目录` 生成过滤器，与请求配置从哪来无关。
 *
 * 取目录（去掉最后一段路径）以覆盖同前缀的兄弟路径：
 * `https://gw.example.com/v1/chat/completions` → `||gw.example.com/v1*`；
 * 根路径 `https://gw.example.com` → `||gw.example.com*`。
 */
export function urlFilterForRequestUrl(requestUrl: string): string | null {
  const trimmed = requestUrl.trim()
  if (!/^https?:\/\//i.test(trimmed)) return null
  let url: URL
  try {
    url = new URL(trimmed)
  } catch {
    return null
  }
  if (!url.hostname) return null
  const dir = url.pathname.replace(/\/[^/]*$/, '').replace(/\/+$/, '')
  return `||${url.host}${dir}*`
}

/** 所有 ensure/sync 串行执行，避免并发读-改-写丢规则。 */
let ruleMutationChain: Promise<unknown> = Promise.resolve()

/**
 * 发出请求前调用：保证**这个请求 URL** 有一条移除 `Origin`/`Referer` 的
 * 动态规则。已有同 filter 的规则时直接返回；否则追加一条（不影响已有规则）。
 *
 * 这是同类「403」问题的统一收口点：调用方不需要知道规则何时同步。
 */
export function ensureProviderHeaderRule(requestUrl: string): Promise<void> {
  const filter = urlFilterForRequestUrl(requestUrl)
  if (!filter) return Promise.resolve()
  const run = async (): Promise<void> => {
    // 单测 / 非扩展环境可能没有 chrome ⇒ 直接跳过（不影响请求）。
    const api = typeof chrome !== 'undefined' ? chrome.declarativeNetRequest : undefined
    if (!api?.updateDynamicRules || !api.getDynamicRules) return
    try {
      const existing = await api.getDynamicRules()
      const ours = existing.filter((rule) => rule.id >= RULE_ID_BASE)
      const already = ours.some(
        (rule) => (rule as { condition?: { urlFilter?: string } }).condition?.urlFilter === filter,
      )
      if (already) return
      const nextId = Math.max(RULE_ID_BASE - 1, ...ours.map((rule) => rule.id)) + 1
      await api.updateDynamicRules({
        addRules: [
          {
            id: nextId,
            priority: 1,
            action: {
              type: 'modifyHeaders',
              requestHeaders: [
                { header: 'origin', operation: 'remove' },
                { header: 'referer', operation: 'remove' },
              ],
            },
            condition: { urlFilter: filter, resourceTypes: ['xmlhttprequest'] },
          },
        ],
      })
    } catch (error) {
      // 权限被拒 / 规则格式不合法 ⇒ 请求照常发出，只是少了这层保护。
      console.warn('[background] 追加请求头规则失败：', error)
    }
  }
  const next = ruleMutationChain.then(run, run)
  ruleMutationChain = next
  return next
}

/**
 * 把动态规则同步到浏览器（先清掉本扩展的旧规则，再写新的）。
 *
 * ⚠️ MV3 Service Worker 每次唤醒都重跑顶层代码 ⇒ 这个函数必须**幂等**：
 * 每次都用 `updateDynamicRules({ removeRuleIds, addRules })` 一次性替换，
 * 不依赖上一次的状态。
 *
 * 仅负责「已落盘配置」的基础规则；请求前的兜底由 `ensureProviderHeaderRule()` 负责。
 *
 * @returns 实际生效的规则条数；失败返回 0（不抛错 —— 主流程不能因为
 *          「权限缺失 / API 不可用」而整体失败）。
 */
export function syncProviderHeaderRules(apiUrls: readonly string[]): Promise<number> {
  const run = async (): Promise<number> => {
    // 测试桩 / 老浏览器可能没有这个 API；缺了就当「没有规则」，不影响主流程。
    const api = typeof chrome !== 'undefined' ? chrome.declarativeNetRequest : undefined
    if (!api?.updateDynamicRules || !api.getDynamicRules) return 0
    try {
      const rules = buildProviderHeaderRules(apiUrls)
      const existing = await api.getDynamicRules()
      // 只清自己那一段 id（别人的 / 静态的规则不能动）。
      const removeRuleIds = existing.map((rule) => rule.id).filter((id) => id >= RULE_ID_BASE)
      await api.updateDynamicRules({ removeRuleIds, addRules: rules })
      return rules.length
    } catch (error) {
      // 权限被拒 / 规则格式不合法 ⇒ 记一条警告即可：请求仍然会发出去，
      // 只是没了这层保护（网关可能回 403，那是上游策略）。
      console.warn('[background] 同步请求头规则失败：', error)
      return 0
    }
  }
  const next = ruleMutationChain.then(run, run)
  ruleMutationChain = next
  return next
}
