/**
 * 远端目录（AI 专家 / 术语库）的抓取、缓存与本地化
 * （`src/ui/options/catalog-source.ts`，221 行，此前零覆盖）。
 *
 * 原版证据（模块头）：`$i.js` 的 `e6()`（AI 专家 meta）、`entry.js` 的
 * `T0()`（术语库 meta）、`qSt()` / `GSt()`（缓存读写与校验）、
 * `U7()`（缓存先到先渲染，远端到了再覆盖）、`hK()`（语言回退）。
 *
 * 本文件钉两个最容易错的东西：
 * 1. **语言回退链**：`i18n[lang] → item.name → item.id`（三级，缺一不可）
 * 2. **loadCatalog 的时序**：缓存先回调、远端再覆盖；**刷新失败但有缓存时不调 onError**
 */

import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it } from 'node:test'

import {
  CATALOG_BASE_URL,
  CATALOG_STORAGE_KEYS,
  loadCatalog,
  resolveCatalogText,
  type CatalogItem,
} from '../../src/ui/options/catalog-source.ts'

/**
 * ⚠️ `parseCache()` 会校验 `record.source === catalogUrl(kind)`（`!=` 即丢弃）。
 * 我第一版写了个任意 `'x'` ⇒ 缓存被判定失效，`onCache` 不触发（实测 2 条失败）。
 * ⇒ 测试里必须用真实的 catalog URL。
 */
const AI_SOURCE = `${CATALOG_BASE_URL}api/plugins/meta.json`

interface StorageState {
  [k: string]: unknown
}
let store: StorageState
let fetchCalls: string[]
let fetchImpl: (url: string) => Promise<unknown>

beforeEach(() => {
  store = {}
  fetchCalls = []
  fetchImpl = async () => null
  const g = globalThis as unknown as Record<string, unknown>
  g.chrome = {
    storage: {
      local: {
        get: async (keys: string | string[]) => {
          const list = Array.isArray(keys) ? keys : [keys]
          const out: StorageState = {}
          for (const k of list) if (k in store) out[k] = store[k]
          return out
        },
        set: async (patch: StorageState) => {
          Object.assign(store, patch)
        },
      },
    },
  }
  g.fetch = async (url: string) => {
    fetchCalls.push(url)
    const body = await fetchImpl(url)
    if (body === null) return { ok: false, status: 500, json: async () => ({}) }
    return { ok: true, status: 200, json: async () => body }
  }
})

afterEach(() => {
  const g = globalThis as unknown as Record<string, unknown>
  delete g.chrome
  delete g.fetch
})

describe('resolveCatalogText（原版 hK() @128375）', () => {
  const item: CatalogItem = {
    id: 'fallback-id',
    name: 'Default name',
    description: 'Default desc',
    details: 'Default details',
    i18n: { 'zh-CN': { name: '中文名', description: '中文描述', details: '中文详情' } },
  }

  it('命中语言 ⇒ 用本地化名', () => {
    const out = resolveCatalogText(item, 'zh-CN')
    assert.equal(out.name, '中文名')
    assert.equal(out.description, '中文描述')
    assert.equal(out.details, '中文详情')
  })

  it('未命中语言 ⇒ 回退到默认字段', () => {
    const out = resolveCatalogText(item, 'ja')
    assert.equal(out.name, 'Default name')
    assert.equal(out.description, 'Default desc')
  })

  it('连默认字段都缺 ⇒ name 回退到 id，description/details 为空串', () => {
    const bare: CatalogItem = { id: 'only-id' }
    const out = resolveCatalogText(bare, 'en')
    assert.equal(out.name, 'only-id', 'name 三级回退的最后一档是 id')
    assert.equal(out.description, '')
    assert.equal(out.details, '')
  })

  it('本地化字段为空串 ⇒ 视为缺失，继续回退', () => {
    const partial: CatalogItem = {
      id: 'x',
      name: 'Fallback',
      i18n: { en: { name: '', description: 'has desc' } },
    }
    const out = resolveCatalogText(partial, 'en')
    assert.equal(out.name, 'Fallback', '空串应回退（|| 语义）')
    assert.equal(out.description, 'has desc', '有值就用')
  })
})

describe('loadCatalog（原版 U7() @129247 的时序）', () => {
  it('无缓存 + 刷新成功 ⇒ 只调 onRefresh，并写入缓存', async () => {
    fetchImpl = async () => ({ plugins: { a: { id: 'a', name: 'A' } } })
    const calls: string[] = []
    await loadCatalog('ai-assistants', {
      onCache: () => calls.push('cache'),
      onRefresh: () => calls.push('refresh'),
      onError: () => calls.push('error'),
    })
    assert.deepEqual(calls, ['refresh'], `无缓存时不应调 onCache，实际 ${calls.join(',')}`)
    assert.ok(store[CATALOG_STORAGE_KEYS['ai-assistants']], '应写入缓存')
  })

  it('有缓存 + 刷新成功 ⇒ 先 onCache 再 onRefresh', async () => {
    store[CATALOG_STORAGE_KEYS['ai-assistants']] = {
      version: 1,
      source: AI_SOURCE,
      items: [{ id: 'old', name: 'Old' }],
      updatedAt: 0,
    }
    fetchImpl = async () => ({ plugins: { b: { id: 'b', name: 'B' } } })
    const calls: string[] = []
    await loadCatalog('ai-assistants', {
      onCache: () => calls.push('cache'),
      onRefresh: () => calls.push('refresh'),
      onError: () => calls.push('error'),
    })
    assert.deepEqual(calls, ['cache', 'refresh'], `时序应与原版一致，实际 ${calls.join(',')}`)
  })

  it('有缓存 + 刷新失败 ⇒ **不调 onError**（沿用缓存）', async () => {
    store[CATALOG_STORAGE_KEYS['ai-assistants']] = {
      version: 1,
      source: AI_SOURCE,
      items: [{ id: 'old' }],
      updatedAt: 0,
    }
    fetchImpl = async () => null // 500
    const calls: string[] = []
    await loadCatalog('ai-assistants', {
      onCache: () => calls.push('cache'),
      onRefresh: () => calls.push('refresh'),
      onError: () => calls.push('error'),
    })
    assert.deepEqual(calls, ['cache'], `有缓存时刷新失败不应报错，实际 ${calls.join(',')}`)
  })

  it('无缓存 + 刷新失败 ⇒ 调 onError', async () => {
    fetchImpl = async () => null
    const calls: string[] = []
    await loadCatalog('terms', {
      onRefresh: () => calls.push('refresh'),
      onError: () => calls.push('error'),
    })
    assert.deepEqual(calls, ['error'])
  })

  it('isCurrent() 在缓存阶段返回 false ⇒ 整体中止（不抓取）', async () => {
    await loadCatalog('ai-assistants', {
      onRefresh: () => assert.fail('不应刷新'),
      onError: () => assert.fail('不应报错'),
      isCurrent: () => false,
    })
    assert.deepEqual(fetchCalls, [], '中止后不应发请求')
  })
})
