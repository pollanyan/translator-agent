import test from 'node:test'
import assert from 'node:assert/strict'
import { IDBFactory } from 'fake-indexeddb'
import {
  createSiteParagraphCache,
  maxAgeMs,
  maxBytesOf,
  maxEntriesOf,
  normalizeSiteParagraphCacheState,
  siteParagraphCacheKey,
  stateBytes,
  type SiteParagraphCacheEntry,
  type SiteParagraphCacheState,
} from '../../src/content/site-paragraph-cache.ts'
import {
  queryParagraphCache,
  setParagraphCache,
  type ParagraphCacheFallbackEnv,
} from '../../src/content/paragraph-cache.ts'

function entry(id: string, createdAt: number, value = `v-${id}`): SiteParagraphCacheEntry {
  return { id, value, createdAt, accessAt: createdAt }
}

function stateOf(
  list: [string, number][],
  order?: string[],
  valueOf: (id: string) => string = (id) => `v-${id}`,
): SiteParagraphCacheState {
  const entries: Record<string, SiteParagraphCacheEntry> = {}
  for (const [id, createdAt] of list) entries[id] = entry(id, createdAt, valueOf(id))
  return {
    entries,
    meta: { key: 'snapshot', version: 1, order: order ?? list.map(([id]) => id) },
  }
}

test('limits 默认值与下限（原版 FTt/Yxe/Kxe）', () => {
  assert.equal(maxAgeMs({}), 30 * 24 * 60 * 60 * 1000)
  assert.equal(maxEntriesOf({}), 3000)
  assert.equal(maxEntriesOf({ maxEntries: 0 }), 3000)
  assert.equal(maxEntriesOf({ maxEntries: -5 }), 3000)
  assert.equal(maxBytesOf({}), 16384 * 1024)
  assert.equal(maxBytesOf({ maxKB: 1 }), 256 * 1024)
})

test('key 构造包含服务/语言对/原文哈希且稳定', () => {
  const a = siteParagraphCacheKey({
    originalText: 'hello world',
    from: 'en',
    to: 'zh-CN',
    service: 'bing',
  })
  const b = siteParagraphCacheKey({
    originalText: 'hello world',
    from: 'en',
    to: 'zh-CN',
    service: 'bing',
  })
  const c = siteParagraphCacheKey({
    originalText: 'hello world',
    from: 'en',
    to: 'ja',
    service: 'bing',
  })
  const d = siteParagraphCacheKey({
    originalText: 'hello world!',
    from: 'en',
    to: 'zh-CN',
    service: 'bing',
  })
  assert.equal(a, b)
  assert.match(a, /^bing@en->zh-CN:/)
  assert.notEqual(a, c)
  assert.notEqual(a, d)
})

test('normalize：按 order 去重、剔除过期（createdAt）、按 maxEntries 淘汰最旧', () => {
  const now = 1_000_000_000
  const stale = now - maxAgeMs({ maxAgeDay: 30 }) - 1
  const fresh = now - 1000
  const state: SiteParagraphCacheState = {
    entries: {
      a: entry('a', fresh),
      b: entry('b', stale),
      c: entry('c', fresh),
      d: entry('d', fresh),
    },
    meta: { key: 'snapshot', version: 1, order: ['a', 'a', 'missing', 'b', 'c'] },
  }
  const normalized = normalizeSiteParagraphCacheState(state, now, { maxEntries: 2 })
  // order：a（去重）、b 过期剔除、c；d 不在 order 里按 entries 顺序补到末尾
  // maxEntries=2 ⇒ 淘汰最旧（order 头部）的 a、c ⇒ 只剩 d？
  // 实际：补完顺序是 [a, c, d]，保留最后 2 个？原版从头部 shift ⇒ 保留 [c, d]。
  assert.deepEqual(normalized.meta.order, ['c', 'd'])
  assert.deepEqual(Object.keys(normalized.entries).sort(), ['c', 'd'])
  assert.equal(normalized.meta.version, 1)
  assert.equal(normalized.meta.key, 'snapshot')
})

test('normalize：按 JSON 字节数（length*2）淘汰最旧且至少保留 1 条', () => {
  const now = 1000
  // 每条约 300KB（UTF-16 length*2），3 条 > 256KB 下限 ⇒ 依次淘汰到只剩 1 条（至少保留 1 条）
  const bigValue = 'x'.repeat(150_000)
  const state = stateOf(
    [
      ['a', now],
      ['b', now],
      ['c', now],
    ],
    ['a', 'b', 'c'],
    () => bigValue,
  )
  const normalized = normalizeSiteParagraphCacheState(state, now, { maxKB: 1 })
  assert.equal(normalized.meta.order.length, 1)
  assert.deepEqual(normalized.meta.order, ['c'])
  assert.ok(stateBytes(state) > 256 * 1024)
})

test('站点 IndexedDB 回退缓存：写入/命中/刷新 LRU/未命中落盘，且按 host 隔离 DB', async () => {
  const factory = new IDBFactory()
  const cache = createSiteParagraphCache({
    host: 'example.test',
    factory,
    warn: () => {},
  })
  const item = { originalText: 'Hello', from: 'en', to: 'zh-CN', service: 'bing' }
  const now = 1_700_000_000_000
  assert.equal(await cache.get(item, { now }), null)
  assert.equal(await cache.set({ ...item, translatedText: '你好' }, { now }), true)
  assert.equal(await cache.get(item, { now: now + 10 }), '你好')
  // 覆盖写 + 另一条 + LRU 命中后顺序
  const item2 = { originalText: 'World', from: 'en', to: 'zh-CN', service: 'bing' }
  assert.equal(await cache.set({ ...item2, translatedText: '世界' }, { now: now + 20 }), true)
  const normalized = normalizeSiteParagraphCacheState(
    await readDb(factory, 'example.test'),
    now + 30,
    {},
  )
  assert.deepEqual(normalized.meta.order, [
    siteParagraphCacheKey(item),
    siteParagraphCacheKey(item2),
  ])
  // 命中 item 后移到队尾
  assert.equal(await cache.get(item, { now: now + 40 }), '你好')
  const afterHit = normalizeSiteParagraphCacheState(
    await readDb(factory, 'example.test'),
    now + 40,
    {},
  )
  assert.deepEqual(afterHit.meta.order, [siteParagraphCacheKey(item2), siteParagraphCacheKey(item)])
  assert.equal(afterHit.entries[siteParagraphCacheKey(item)].accessAt, now + 40)
  // 不同 host 互不可见
  const other = createSiteParagraphCache({ host: 'other.test', factory, warn: () => {} })
  assert.equal(await other.get(item, { now: now + 50 }), null)
  cache.close()
  other.close()
})

test('站点 IndexedDB 回退缓存：超出 maxEntries 淘汰最旧', async () => {
  const factory = new IDBFactory()
  const cache = createSiteParagraphCache({ host: 'cap.test', factory, warn: () => {} })
  const base = { from: 'en', to: 'zh-CN', service: 'bing' }
  for (let i = 0; i < 3; i += 1) {
    await cache.set(
      { ...base, originalText: `t${i}`, translatedText: `r${i}` },
      { now: 1000 + i, maxEntries: 2 },
    )
  }
  assert.equal(await cache.get({ ...base, originalText: 't0' }, { now: 2000, maxEntries: 2 }), null)
  assert.equal(await cache.get({ ...base, originalText: 't1' }, { now: 2000, maxEntries: 2 }), 'r1')
  assert.equal(await cache.get({ ...base, originalText: 't2' }, { now: 2000, maxEntries: 2 }), 'r2')
  cache.close()
})

async function readDb(factory: IDBFactory, host: string): Promise<SiteParagraphCacheState> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = factory.open(`immersive-translate-siteParagraphCache-${host}`, 1)
    request.onupgradeneeded = () => {
      const result = request.result
      if (!result.objectStoreNames.contains('cache')) {
        result.createObjectStore('cache', { keyPath: 'id' })
      }
      if (!result.objectStoreNames.contains('meta')) {
        result.createObjectStore('meta', { keyPath: 'key' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  const tx = db.transaction(['cache', 'meta'], 'readonly')
  const all = await new Promise<SiteParagraphCacheEntry[]>((resolve, reject) => {
    const request = tx.objectStore('cache').getAll()
    request.onsuccess = () => resolve(request.result as SiteParagraphCacheEntry[])
    request.onerror = () => reject(request.error)
  })
  const meta = await new Promise<SiteParagraphCacheState['meta'] | undefined>((resolve, reject) => {
    const request = tx.objectStore('meta').get('snapshot')
    request.onsuccess = () => resolve(request.result as SiteParagraphCacheState['meta'] | undefined)
    request.onerror = () => reject(request.error)
  })
  const entries: Record<string, SiteParagraphCacheEntry> = {}
  for (const item of all) entries[item.id] = item
  db.close()
  return {
    entries,
    meta: meta ?? { key: 'snapshot', version: 1, order: [] },
  }
}

test('queryParagraphCache：主缓存命中直接用；主缓存未命中且回退启用时查站点缓存', async () => {
  const factory = new IDBFactory()
  const siteCache = createSiteParagraphCache({ host: 'fallback.test', factory, warn: () => {} })
  const item = { text: 'A', from: 'en', to: 'zh-CN', service: 'bing' }
  const item2 = { text: 'B', from: 'en', to: 'zh-CN', service: 'bing' }
  await siteCache.set(
    { originalText: 'B', from: 'en', to: 'zh-CN', service: 'bing', translatedText: 'B-translated' },
    { now: 100 },
  )
  const env: ParagraphCacheFallbackEnv = {
    cacheEnabled: true,
    fallbackEnabled: true,
    limits: { now: 200 },
    siteCache,
    send: async () => ({ ok: true, data: { hits: ['A-translated', null] } }),
  }
  const hits = await queryParagraphCache([item, item2], env)
  assert.deepEqual(hits, ['A-translated', 'B-translated'])
  siteCache.close()
})

test('queryParagraphCache：回退关闭时不查站点缓存；cache 关闭时直接全空', async () => {
  const factory = new IDBFactory()
  const siteCache = createSiteParagraphCache({ host: 'nofallback.test', factory, warn: () => {} })
  const item = { text: 'A', from: 'en', to: 'zh-CN', service: 'bing' }
  await siteCache.set(
    { originalText: 'A', from: 'en', to: 'zh-CN', service: 'bing', translatedText: 'A-translated' },
    { now: 100 },
  )
  const base: ParagraphCacheFallbackEnv = {
    cacheEnabled: true,
    fallbackEnabled: false,
    limits: { now: 200 },
    siteCache,
    send: async () => ({ ok: true, data: { hits: [null] } }),
  }
  assert.deepEqual(await queryParagraphCache([item], base), [null])
  let called = false
  const disabled: ParagraphCacheFallbackEnv = {
    ...base,
    cacheEnabled: false,
    fallbackEnabled: true,
    send: async () => {
      called = true
      return { ok: true, data: { hits: [null] } }
    },
  }
  assert.deepEqual(await queryParagraphCache([item], disabled), [null])
  assert.equal(called, false)
  siteCache.close()
})

test('setParagraphCache：主缓存写入成功不写站点回退；主缓存失败时写回退缓存', async () => {
  const factory = new IDBFactory()
  const siteCache = createSiteParagraphCache({ host: 'write.test', factory, warn: () => {} })
  const item = {
    text: 'A',
    from: 'en',
    to: 'zh-CN',
    service: 'bing',
    translation: 'A-translated',
  }
  const okEnv: ParagraphCacheFallbackEnv = {
    cacheEnabled: true,
    fallbackEnabled: true,
    limits: { now: 300 },
    siteCache,
    send: async () => ({ ok: true, data: { stored: true } }),
  }
  await setParagraphCache([item], okEnv)
  assert.equal(
    await siteCache.get(
      { originalText: 'A', from: 'en', to: 'zh-CN', service: 'bing' },
      { now: 300 },
    ),
    null,
  )
  const failEnv: ParagraphCacheFallbackEnv = {
    ...okEnv,
    send: async () => {
      throw new Error('background unavailable')
    },
  }
  await setParagraphCache([item], failEnv)
  assert.equal(
    await siteCache.get(
      { originalText: 'A', from: 'en', to: 'zh-CN', service: 'bing' },
      { now: 300 },
    ),
    'A-translated',
  )
  siteCache.close()
})
