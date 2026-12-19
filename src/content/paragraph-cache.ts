/**
 * 内容脚本侧段落缓存访问层：主缓存（background 段落缓存）+ 站点回退缓存。
 *
 * 原版证据（v1.36.5）：
 * - `content_main.js` @2094456 `zwe()`：
 *   `e.rule.siteParagraphCacheFallback?.enable !== false` 决定是否启用回退层；
 * - `Vwe()` @2094694：先查主缓存（超时 `jwe`）；主缓存返回 `"error"` 哨兵 ⇒ null；
 *   主缓存**未命中**（falsy）且回退启用 ⇒ 查站点 IndexedDB 回退缓存；
 * - `Lwe()` @2094951：写主缓存（3s 超时）；写入返回假或抛错 ⇒ 写回退缓存。
 *
 * 本模块把消息发送 / 站点缓存句柄 / 超时 / 告警都做成可注入，便于单测；
 * 运行时由内容脚本装配 `chrome.runtime.sendMessage` 与站点 IndexedDB。
 */

import {
  createSiteParagraphCache,
  resolveSiteParagraphCacheHost,
  siteParagraphCacheKey,
  type SiteParagraphCacheHandle,
  type SiteParagraphCacheLimits,
} from './site-paragraph-cache.ts'

export interface ParagraphCacheItem {
  text: string
  from: string
  to: string
  service: string
}

export interface ParagraphCacheResponse {
  ok: boolean
  data?: { hits?: (string | null)[]; stored?: boolean }
}

export type ParagraphCacheSend = (
  message: Record<string, unknown>,
  timeoutMs: number,
) => Promise<ParagraphCacheResponse | null>

export interface ParagraphCacheFallbackEnv {
  /** 主缓存是否启用（`cache.enabled !== false`）。 */
  cacheEnabled: boolean
  /** 是否启用站点回退层（`siteParagraphCacheFallback.enable !== false`）。 */
  fallbackEnabled: boolean
  limits: SiteParagraphCacheLimits
  send: ParagraphCacheSend
  /** 站点回退缓存；未启用或不可用时传 null。 */
  siteCache: SiteParagraphCacheHandle | null
  warn?: (...args: unknown[]) => void
}

const QUERY_TIMEOUT_MS = 2500
const SET_TIMEOUT_MS = 3000

/**
 * 批查询段落缓存：返回与 items 等长的译文数组（未命中为 null）。
 * 主缓存失败/未命中时，若开启回退则继续查站点缓存。
 */
export async function queryParagraphCache(
  items: ParagraphCacheItem[],
  env: ParagraphCacheFallbackEnv,
): Promise<(string | null)[]> {
  if (items.length === 0) return []
  if (!env.cacheEnabled) return items.map(() => null)
  const hits: (string | null)[] = items.map(() => null)
  let primaryOk = false
  try {
    const response = await env.send(
      {
        type: 'paragraph-cache:query',
        payload: { items },
      },
      QUERY_TIMEOUT_MS,
    )
    if (response?.ok) {
      const list = response.data?.hits
      if (Array.isArray(list) && list.length === items.length) {
        primaryOk = true
        list.forEach((hit, index) => {
          if (typeof hit === 'string' && hit) hits[index] = hit
        })
      }
    }
  } catch (error) {
    env.warn?.('[paragraph-cache] query primary cache error', error)
  }
  if (!env.fallbackEnabled || !env.siteCache) return hits
  // 原版：主缓存返回 "error" 哨兵 ⇒ null 不再回退；其它未命中（falsy）才回退。
  // 本项目把响应失败视为不可用（继续回退），因为主缓存不可用时回退层才真正有意义。
  void primaryOk
  for (let index = 0; index < items.length; index += 1) {
    if (hits[index]) continue
    const item = items[index]
    try {
      const fallback = await env.siteCache.get(
        { originalText: item.text, from: item.from, to: item.to, service: item.service },
        env.limits,
      )
      if (fallback) hits[index] = fallback
    } catch (error) {
      env.warn?.('[paragraph-cache] query fallback cache error', error)
    }
  }
  return hits
}

/**
 * 批写入段落缓存：先写主缓存；主缓存失败（返回非 ok / 抛错）且开启回退时写站点缓存。
 */
export async function setParagraphCache(
  items: (ParagraphCacheItem & { translation: string })[],
  env: ParagraphCacheFallbackEnv,
): Promise<void> {
  if (items.length === 0) return
  if (!env.cacheEnabled) return
  let primaryStored = false
  try {
    const response = await env.send(
      {
        type: 'paragraph-cache:set',
        payload: { items },
      },
      SET_TIMEOUT_MS,
    )
    primaryStored = response?.ok === true && response.data?.stored !== false
  } catch (error) {
    env.warn?.('[paragraph-cache] set primary cache error', error)
  }
  if (primaryStored || !env.fallbackEnabled || !env.siteCache) return
  for (const item of items) {
    try {
      await env.siteCache.set(
        {
          originalText: item.text,
          from: item.from,
          to: item.to,
          service: item.service,
          translatedText: item.translation,
        },
        env.limits,
      )
    } catch (error) {
      env.warn?.('[paragraph-cache] set fallback cache error', error)
    }
  }
}

/** 当前页面的回退缓存句柄（懒创建；host 为空时返回 null）。 */
let runtimeSiteCache: SiteParagraphCacheHandle | null = null
let runtimeHost = ''

export function getRuntimeSiteParagraphCache(): SiteParagraphCacheHandle | null {
  const host = resolveSiteParagraphCacheHost()
  if (!host) return null
  if (!runtimeSiteCache || runtimeHost !== host) {
    runtimeSiteCache?.close()
    runtimeSiteCache = createSiteParagraphCache({ host })
    runtimeHost = host
  }
  return runtimeSiteCache
}

/** 供测试 / 重置用：释放运行时句柄。 */
export function resetRuntimeSiteParagraphCache(): void {
  runtimeSiteCache?.close()
  runtimeSiteCache = null
  runtimeHost = ''
}

/** 用 chrome.runtime.sendMessage 装配带超时的发送器（对应原版 `lx(promise, timeout)`）。 */
export function createRuntimeParagraphCacheSender(): ParagraphCacheSend {
  return async (message, timeoutMs) => {
    const sendPromise = chrome.runtime.sendMessage(message) as Promise<ParagraphCacheResponse>
    let timer: ReturnType<typeof setTimeout> | null = null
    const timeout = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), timeoutMs)
    })
    try {
      return await Promise.race([sendPromise, timeout])
    } finally {
      if (timer !== null) clearTimeout(timer)
    }
  }
}

/** 基于当前页面配置构造回退环境（主/回退开关、上限取合并后的站点规则）。 */
export function buildParagraphCacheEnv(settings: unknown): ParagraphCacheFallbackEnv {
  const record = (settings ?? {}) as Record<string, unknown>
  const generalRule = (record.generalRule ?? {}) as Record<string, unknown>
  const cache = (record.cache ?? {}) as Record<string, unknown>
  const fallback = (generalRule.siteParagraphCacheFallback ?? {}) as Record<string, unknown>
  const maxAgeDay =
    typeof record.cacheMaxAgeDay === 'number' && record.cacheMaxAgeDay > 0
      ? record.cacheMaxAgeDay
      : 30
  const fallbackEnabled = fallback.enable !== false
  return {
    cacheEnabled: cache.enabled !== false,
    fallbackEnabled,
    limits: {
      maxAgeDay,
      maxEntries: typeof fallback.maxEntries === 'number' ? fallback.maxEntries : undefined,
      maxKB: typeof fallback.maxKB === 'number' ? fallback.maxKB : undefined,
    },
    send: createRuntimeParagraphCacheSender(),
    siteCache: fallbackEnabled ? getRuntimeSiteParagraphCache() : null,
  }
}

/** 测试 / 调试用：导出 key 构造（与主缓存对齐）。 */
export const paragraphCacheKey = siteParagraphCacheKey
