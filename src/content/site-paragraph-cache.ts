/**
 * 站点段落缓存回退层（原版 v1.36.5 `generalRule.siteParagraphCacheFallback`）。
 *
 * 原版证据：`content_main.js` @2030118-2032470（`Wxe` / `Qxe` / `Xxe` / `TY` /
 * `ewe` / `twe`）与 @2094456（`zwe` / `Hwe` / `Vwe` / `Dwe` / `Lwe` / `yvt`）：
 * - 主缓存（background 段落缓存）查询未命中或写入失败时，若规则开启
 *   `siteParagraphCacheFallback`（`enable !== false`），降级到**按站点隔离**的
 *   IndexedDB 缓存；
 * - DB 名 `immersive-translate-siteParagraphCache-${host}`（host 可被
 *   `globalThis.__IMT_SITE_PARAGRAPH_CACHE_HOST__` 覆盖，测试/采集用）；
 * - 两个 object store：`cache`（keyPath `id`）与 `meta`（keyPath `key`）；
 * - 条目 `{ id, value, createdAt, accessAt }`，id =
 *   `${service}@${from}->${to}:${hash(originalText)}`（原版 `Qxe(ki(text),…)`）；
 * - 规范化（`Xxe`）：按 `meta.order` 去重、剔除超过 `maxAgeDay` 的条目
 *   （按 `createdAt`）、按 `maxEntries` 淘汰最旧、按 `JSON.stringify` 字节数
 *   （`length * 2`）对比 `max(256KB, maxKB*1024)` 继续淘汰最旧（至少保留 1 条）；
 * - 写入（`TY`）：先按字节上限裁剪再事务写入；若事务失败（配额）则淘汰最旧
 *   并重试，直到成功或无可淘汰；
 * - 命中时更新 `accessAt` 并把 key 移到 `order` 末尾（LRU 访问序）。
 *
 * 本模块不依赖 zod / background，可在 SW 外的内容脚本直接使用；所有副作用
 * （IndexedDB 工厂、时间、host、告警）均可注入，便于单测。
 */

export interface SiteParagraphCacheLimits {
  maxAgeDay?: number
  maxEntries?: number
  maxKB?: number
  /** 当前时间（毫秒），默认 Date.now()。 */
  now?: number
}

export interface SiteParagraphCacheEntry {
  id: string
  value: string
  createdAt: number
  accessAt: number
}

export interface SiteParagraphCacheMeta {
  key: 'snapshot'
  version: 1
  order: string[]
}

export interface SiteParagraphCacheState {
  entries: Record<string, SiteParagraphCacheEntry>
  meta: SiteParagraphCacheMeta
}

export interface SiteParagraphCacheItem {
  originalText: string
  from: string
  to: string
  service: string
}

const DEFAULT_MAX_AGE_DAY = 30
const DEFAULT_MAX_ENTRIES = 3000
const DEFAULT_MAX_KB = 16384
const MIN_BYTES = 256 * 1024
const DAY_MS = 24 * 60 * 60 * 1000
const DB_STORE_CACHE = 'cache'
const DB_STORE_META = 'meta'
const META_KEY = 'snapshot'
const META_VERSION = 1

/** 轻量稳定字符串哈希（原版 `ki()` 的本地等价物，用于压缩超长原文 key）。 */
export function hashText(text: string): string {
  let h1 = 0x811c9dc5
  let h2 = 0x01000193
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ code, 16777619) >>> 0
    h2 = Math.imul(h2 + code, 2246822519) >>> 0
  }
  return `${h1.toString(36)}${h2.toString(36)}`
}

/** 原版 `Qxe(ki(originalText), from, to, service)`。 */
export function siteParagraphCacheKey(item: SiteParagraphCacheItem): string {
  return `${item.service}@${item.from}->${item.to}:${hashText(item.originalText)}`
}

/** 原版 `FTt`：有效期（毫秒，默认 30 天）。 */
export function maxAgeMs(limits: SiteParagraphCacheLimits): number {
  const days = limits.maxAgeDay && limits.maxAgeDay > 0 ? limits.maxAgeDay : DEFAULT_MAX_AGE_DAY
  return days * DAY_MS
}

/** 原版 `Yxe`：最大条目数（默认 3000，至少 1）。 */
export function maxEntriesOf(limits: SiteParagraphCacheLimits): number {
  const raw =
    limits.maxEntries && limits.maxEntries > 0 ? Math.floor(limits.maxEntries) : DEFAULT_MAX_ENTRIES
  return Math.max(1, raw)
}

/** 原版 `Kxe`：最大字节数（默认 16MB，至少 256KB）。 */
export function maxBytesOf(limits: SiteParagraphCacheLimits): number {
  const kb = limits.maxKB && limits.maxKB > 0 ? Math.floor(limits.maxKB) : DEFAULT_MAX_KB
  return Math.max(MIN_BYTES, kb * 1024)
}

/** 原版 `Zxe`。 */
export function stateBytes(state: SiteParagraphCacheState): number {
  return JSON.stringify(state).length * 2
}

export function emptySiteParagraphCacheState(): SiteParagraphCacheState {
  return { entries: {}, meta: { key: META_KEY, version: META_VERSION, order: [] } }
}

/** 原版 `Xxe`：规范化缓存状态（过期 / 去重 / 上限）。 */
export function normalizeSiteParagraphCacheState(
  state: SiteParagraphCacheState,
  now: number,
  limits: SiteParagraphCacheLimits,
): SiteParagraphCacheState {
  const age = maxAgeMs(limits)
  const maxEntries = maxEntriesOf(limits)
  const maxBytes = maxBytesOf(limits)
  const entries: Record<string, SiteParagraphCacheEntry> = {}
  const seen = new Set<string>()
  const order: string[] = []
  for (const id of state.meta.order) {
    if (seen.has(id)) continue
    seen.add(id)
    const entry = state.entries[id]
    if (!entry || now - entry.createdAt > age) continue
    entries[id] = entry
    order.push(id)
  }
  for (const [id, entry] of Object.entries(state.entries)) {
    if (seen.has(id)) continue
    if (now - entry.createdAt > age) continue
    entries[id] = entry
    order.push(id)
  }
  while (order.length > maxEntries) {
    const oldest = order.shift()
    if (!oldest) break
    delete entries[oldest]
  }
  const next: SiteParagraphCacheState = {
    entries,
    meta: { key: META_KEY, version: META_VERSION, order },
  }
  while (next.meta.order.length > 1 && stateBytes(next) > maxBytes) {
    const oldest = next.meta.order.shift()
    if (!oldest) break
    delete next.entries[oldest]
  }
  return next
}

/** 从 IDB 读出的业务快照（不含 store 细节）。 */
export interface SiteParagraphCachePersist {
  read(): Promise<SiteParagraphCacheState>
  write(state: SiteParagraphCacheState, limits: SiteParagraphCacheLimits): Promise<boolean>
  close(): void
}

export interface IdbFactoryLike {
  open(name: string, version?: number): IDBOpenDBRequest
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

/** 打开站点 DB 并返回读写封装（原版 `Jxe` / `$xe` / `TY`）。 */
export function createIndexedDbPersist(
  dbName: string,
  factory: IdbFactoryLike | undefined,
  warn: (...args: unknown[]) => void = console.warn,
): SiteParagraphCachePersist {
  let db: IDBDatabase | null = null
  const open = (): Promise<IDBDatabase> => {
    if (db) return Promise.resolve(db)
    const idb = factory ?? (globalThis.indexedDB as IdbFactoryLike | undefined)
    if (!idb) return Promise.reject(new Error('indexedDB unavailable'))
    return new Promise<IDBDatabase>((resolve, reject) => {
      const request = idb.open(dbName, 1)
      request.onupgradeneeded = () => {
        const result = request.result
        if (!result.objectStoreNames.contains(DB_STORE_CACHE)) {
          result.createObjectStore(DB_STORE_CACHE, { keyPath: 'id' })
        }
        if (!result.objectStoreNames.contains(DB_STORE_META)) {
          result.createObjectStore(DB_STORE_META, { keyPath: 'key' })
        }
      }
      request.onsuccess = () => {
        db = request.result
        resolve(request.result)
      }
      request.onerror = () => reject(request.error)
    })
  }
  return {
    async read(): Promise<SiteParagraphCacheState> {
      try {
        const handle = await open()
        const tx = handle.transaction([DB_STORE_CACHE, DB_STORE_META], 'readonly')
        const all = await requestToPromise(
          tx.objectStore(DB_STORE_CACHE).getAll() as IDBRequest<SiteParagraphCacheEntry[]>,
        )
        const meta = await requestToPromise(
          tx.objectStore(DB_STORE_META).get(META_KEY) as IDBRequest<
            SiteParagraphCacheMeta | undefined
          >,
        )
        const entries: Record<string, SiteParagraphCacheEntry> = {}
        for (const entry of all) {
          if (entry?.id) entries[entry.id] = entry
        }
        return {
          entries,
          meta:
            meta?.version === META_VERSION
              ? meta
              : { key: META_KEY, version: META_VERSION, order: [] },
        }
      } catch (error) {
        warn('[site-paragraph-cache] query failed', error)
        return emptySiteParagraphCacheState()
      }
    },
    async write(
      state: SiteParagraphCacheState,
      limits: SiteParagraphCacheLimits,
    ): Promise<boolean> {
      const maxBytes = maxBytesOf(limits)
      const next: SiteParagraphCacheState = {
        entries: { ...state.entries },
        meta: { key: META_KEY, version: META_VERSION, order: [...state.meta.order] },
      }
      while (next.meta.order.length > 1 && stateBytes(next) > maxBytes) {
        const oldest = next.meta.order.shift()
        if (!oldest) break
        delete next.entries[oldest]
      }
      try {
        const handle = await open()
        for (;;) {
          try {
            const tx = handle.transaction([DB_STORE_CACHE, DB_STORE_META], 'readwrite')
            const cacheStore = tx.objectStore(DB_STORE_CACHE)
            const metaStore = tx.objectStore(DB_STORE_META)
            const keep = new Set(Object.keys(next.entries))
            const existing = await requestToPromise(
              cacheStore.getAllKeys() as IDBRequest<IDBValidKey[]>,
            )
            for (const key of existing) {
              if (typeof key === 'string' && !keep.has(key)) cacheStore.delete(key)
            }
            for (const entry of Object.values(next.entries)) cacheStore.put(entry)
            metaStore.put(next.meta)
            await new Promise<void>((resolve, reject) => {
              tx.oncomplete = () => resolve()
              tx.onerror = () => reject(tx.error)
              tx.onabort = () => reject(tx.error)
            })
            return true
          } catch (error) {
            const oldest = next.meta.order.shift()
            if (!oldest) {
              warn('[site-paragraph-cache] persist state failed', error)
              return false
            }
            delete next.entries[oldest]
            warn('[site-paragraph-cache] indexedDB quota reached, evict oldest entry', oldest)
          }
        }
      } catch (error) {
        warn('[site-paragraph-cache] persist failed', error)
        return false
      }
    },
    close(): void {
      db?.close?.()
      db = null
    },
  }
}

export interface SiteParagraphCacheHandle {
  /** 读缓存（命中会刷新 accessAt / LRU 顺序并落盘；未命中会落盘规范化结果）。 */
  get(item: SiteParagraphCacheItem, limits?: SiteParagraphCacheLimits): Promise<string | null>
  /** 写缓存（写入后按上限规范化并落盘，配额不足时淘汰最旧重试）。 */
  set(
    item: SiteParagraphCacheItem & { translatedText: string },
    limits?: SiteParagraphCacheLimits,
  ): Promise<boolean>
  /** 关闭 DB 连接（测试用）。 */
  close(): void
}

/** 站点段落缓存句柄（与原版 `ewe` / `twe` 同流程）。 */
export function createSiteParagraphCache(options: {
  /** 站点 host（默认 `location.hostname` / 覆盖变量）。 */
  host?: string
  factory?: IdbFactoryLike
  warn?: (...args: unknown[]) => void
  dbNamePrefix?: string
}): SiteParagraphCacheHandle {
  const host = options.host?.trim()
  const dbName = host ? `immersive-translate-siteParagraphCache-${host}` : ''
  const persist = createIndexedDbPersist(
    dbName || 'immersive-translate-siteParagraphCache',
    options.factory,
    options.warn,
  )
  return {
    async get(item, limits = {}): Promise<string | null> {
      if (!dbName) return null
      const now = limits.now ?? Date.now()
      const state = normalizeSiteParagraphCacheState(await persist.read(), now, limits)
      const id = siteParagraphCacheKey(item)
      const hit = state.entries[id]
      if (hit) {
        hit.accessAt = now
        state.meta.order = state.meta.order.filter((key) => key !== id)
        state.meta.order.push(id)
        await persist.write(state, limits)
        return hit.value
      }
      await persist.write(state, limits)
      return null
    },
    async set(item, limits = {}): Promise<boolean> {
      if (!dbName) return false
      const now = limits.now ?? Date.now()
      const state = normalizeSiteParagraphCacheState(await persist.read(), now, limits)
      const id = siteParagraphCacheKey(item)
      state.entries[id] = {
        id,
        value: item.translatedText,
        createdAt: now,
        accessAt: now,
      }
      state.meta.order = state.meta.order.filter((key) => key !== id)
      state.meta.order.push(id)
      const maxEntries = maxEntriesOf(limits)
      while (state.meta.order.length > maxEntries) {
        const oldest = state.meta.order.shift()
        if (!oldest) break
        delete state.entries[oldest]
      }
      return persist.write(state, limits)
    },
    close(): void {
      persist.close()
    },
  }
}

/** 解析原版 `Wxe()` 的 DB host：覆盖变量优先，其次 location.hostname。 */
export function resolveSiteParagraphCacheHost(): string {
  try {
    const override = (globalThis as Record<string, unknown>).__IMT_SITE_PARAGRAPH_CACHE_HOST__
    if (typeof override === 'string' && override) return override
    return globalThis.location?.hostname ?? ''
  } catch {
    return ''
  }
}
