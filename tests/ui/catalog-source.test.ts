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
 * 2. **目录策略**：`loadCachedCatalog` 只读缓存、零请求；
 *    `refreshCatalog` 手动刷新成功写缓存、失败不覆盖旧缓存（2026-12-13 用户裁决）。
 */

import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it } from 'node:test'

import {
  CATALOG_BASE_URL,
  CATALOG_STORAGE_KEYS,
  loadCachedCatalog,
  mergeAiCatalog,
  refreshCatalog,
  resolveCatalogText,
  termGlossaryUrls,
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

describe('loadCachedCatalog（打开设置页只读缓存 · 零第三方请求）', () => {
  it('有缓存 ⇒ 返回条目且**不发任何请求**', async () => {
    store[CATALOG_STORAGE_KEYS['ai-assistants']] = {
      version: 1,
      source: AI_SOURCE,
      items: [{ id: 'old', name: 'Old' }],
      updatedAt: 0,
    }
    const items = await loadCachedCatalog('ai-assistants')
    assert.deepEqual(items, [{ id: 'old', name: 'Old' }])
    assert.deepEqual(fetchCalls, [], '打开设置页不应发网络请求')
  })

  it('无缓存 ⇒ 返回 null，仍不发请求', async () => {
    const items = await loadCachedCatalog('terms')
    assert.equal(items, null)
    assert.deepEqual(fetchCalls, [])
  })

  it('缓存来源不匹配 ⇒ 视为无缓存（parseCache 校验）', async () => {
    store[CATALOG_STORAGE_KEYS['ai-assistants']] = {
      version: 1,
      source: 'https://example.com/other.json',
      items: [{ id: 'x' }],
      updatedAt: 0,
    }
    const items = await loadCachedCatalog('ai-assistants')
    assert.equal(items, null)
  })
})

describe('refreshCatalog（手动刷新）', () => {
  it('成功 ⇒ 返回新条目并写入缓存', async () => {
    fetchImpl = async () => ({ plugins: { a: { id: 'a', name: 'A' } } })
    const items = await refreshCatalog('ai-assistants')
    assert.equal(items?.[0]?.id, 'a')
    assert.ok(store[CATALOG_STORAGE_KEYS['ai-assistants']], '应写入缓存')
    assert.deepEqual(fetchCalls, [AI_SOURCE])
  })

  it('失败 ⇒ 返回 null，且**不覆盖旧缓存**', async () => {
    const old = {
      version: 1,
      source: AI_SOURCE,
      items: [{ id: 'old' }],
      updatedAt: 0,
    }
    store[CATALOG_STORAGE_KEYS['ai-assistants']] = old
    fetchImpl = async () => null // 500
    const items = await refreshCatalog('ai-assistants')
    assert.equal(items, null)
    assert.deepEqual(store[CATALOG_STORAGE_KEYS['ai-assistants']], old)
  })

  it('术语库是顶层数组 ⇒ 也能归一化并缓存', async () => {
    fetchImpl = async () => [{ id: 't', name: 'T' }]
    const items = await refreshCatalog('terms')
    assert.equal(items?.[0]?.id, 't')
    assert.ok(store[CATALOG_STORAGE_KEYS.terms])
  })
})

describe('mergeAiCatalog（原版 ew()：已安装优先 + priority 升序）', () => {
  it('已安装优先，其次 priority；已安装但不在目录也保留；自定义不补', () => {
    const catalog: CatalogItem[] = [
      { id: 'a', priority: 10 },
      { id: 'b', priority: 20 },
      { id: 'c', priority: 30 },
    ]
    const installed = [
      { id: 'b', priority: 20 },
      { id: 'd', priority: 5 },
      { id: 'e', priority: 1, custom: true },
    ]
    assert.deepEqual(
      mergeAiCatalog(catalog, installed).map((item) => item.id),
      ['d', 'b', 'a', 'c'],
    )
  })

  it('目录条目被已安装对象替换（用安装侧 priority 排序）', () => {
    const catalog: CatalogItem[] = [{ id: 'a', priority: 99 }]
    const installed = [{ id: 'a', priority: 1, name: 'Installed A' }]
    const merged = mergeAiCatalog(catalog, installed)
    assert.equal(merged.length, 1)
    assert.equal(merged[0]?.name, 'Installed A')
  })
})

describe('termGlossaryUrls（原版 SCe()）', () => {
  it('auto 词表 ⇒ <id>.csv；按目标语言 ⇒ <id>_<lang>.csv；不兼容 ⇒ 空', () => {
    assert.deepEqual(
      termGlossaryUrls(
        { id: 'access-control', langs: ['auto'], langsHash: { auto: 'h' } },
        'zh-CN',
      ),
      [
        {
          url: 'https://assets.immersivetranslate.cn/static/terms/glossaries/access-control.csv?hash=h',
          lang: 'auto',
        },
      ],
    )
    assert.deepEqual(
      termGlossaryUrls({ id: 'twitter', langs: ['zh-CN'], langsHash: { 'zh-CN': 'x' } }, 'zh-CN'),
      [
        {
          url: 'https://assets.immersivetranslate.cn/static/terms/glossaries/twitter_zh-CN.csv?hash=x',
          lang: 'zh-CN',
        },
      ],
    )
    assert.deepEqual(
      termGlossaryUrls({ id: 'twitter', langs: ['zh-TW'] }, 'zh-CN'),
      [],
      '目标语言不在 langs 里 ⇒ 该行本不该出现（ZSt 已过滤）',
    )
  })
})
