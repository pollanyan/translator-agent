/**
 * src/shared/schema/provider-catalog.ts 单测。
 *
 * 覆盖：apiProtocolSchema / providerRegionSchema / providerCatalogEntrySchema /
 * providerCatalogSchema 的成功与失败分支，.default() 默认值，以及
 * parseProviderCatalog 的成功返回与失败回退内置目录 + 诊断（此前 77-91 行未覆盖）。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  BUILTIN_PROVIDER_CATALOG,
  apiProtocolSchema,
  parseProviderCatalog,
  providerCatalogEntrySchema,
  providerCatalogSchema,
  providerRegionSchema,
} from '../../src/shared/schema/provider-catalog.ts'

const validEntry = {
  id: 'acme-gateway',
  name: 'Acme',
  baseUrl: 'https://gateway.example.com/v1',
  defaultProtocol: 'openai-chat-completions',
  supportedProtocols: ['openai-chat-completions'],
  apiKeyEnvVar: 'ACME_API_KEY',
}

describe('apiProtocolSchema / providerRegionSchema（enum）', () => {
  it('合法枚举值通过', () => {
    for (const p of ['openai-chat-completions', 'openai-responses', 'anthropic-messages']) {
      assert.equal(apiProtocolSchema.safeParse(p).success, true)
    }
    assert.equal(providerRegionSchema.safeParse('global').success, true)
    assert.equal(providerRegionSchema.safeParse('cn').success, true)
  })

  it('非法值失败并抛错', () => {
    assert.equal(apiProtocolSchema.safeParse('grpc').success, false)
    assert.equal(apiProtocolSchema.safeParse(1).success, false)
    assert.equal(providerRegionSchema.safeParse('us').success, false)
    assert.throws(() => providerRegionSchema.parse('us'))
  })
})

describe('providerCatalogEntrySchema · 成功 / default() / 失败', () => {
  it('最小合法对象通过，并应用 .default() 默认值', () => {
    const parsed = providerCatalogEntrySchema.safeParse(validEntry)
    assert.equal(parsed.success, true)
    if (parsed.success) {
      assert.deepEqual(parsed.data.defaultModels, [])
      assert.equal(parsed.data.supportsModelListing, true)
      assert.equal(parsed.data.region, undefined)
      assert.equal(parsed.data.endpointPath, undefined)
      assert.equal(parsed.data.docsUrl, undefined)
    }
  })

  it('显式提供可选 / 默认字段全部通过', () => {
    const parsed = providerCatalogEntrySchema.safeParse({
      ...validEntry,
      defaultModels: ['m1', 'm2'],
      supportsModelListing: false,
      region: 'cn',
      endpointPath: '/v1/chat/completions',
      docsUrl: 'https://docs.example.com',
      customLooseKey: 42,
    })
    assert.equal(parsed.success, true)
    if (parsed.success) {
      assert.deepEqual(parsed.data.defaultModels, ['m1', 'm2'])
      assert.equal(parsed.data.supportsModelListing, false)
      assert.equal(parsed.data.region, 'cn')
      assert.equal((parsed.data as Record<string, unknown>).customLooseKey, 42)
    }
  })

  it('id 小写规则 / baseUrl URL / 协议 / 各类型错误均失败', () => {
    assert.equal(providerCatalogEntrySchema.safeParse({ ...validEntry, id: 'Bad' }).success, false)
    assert.equal(providerCatalogEntrySchema.safeParse({ ...validEntry, id: '9x' }).success, false)
    assert.equal(
      providerCatalogEntrySchema.safeParse({ ...validEntry, baseUrl: 'not-a-url' }).success,
      false,
    )
    assert.equal(
      providerCatalogEntrySchema.safeParse({ ...validEntry, defaultProtocol: 'grpc' }).success,
      false,
    )
    assert.equal(
      providerCatalogEntrySchema.safeParse({ ...validEntry, supportedProtocols: [] }).success,
      false,
    )
    assert.equal(providerCatalogEntrySchema.safeParse({ ...validEntry, name: 1 }).success, false)
    assert.equal(
      providerCatalogEntrySchema.safeParse({ ...validEntry, apiKeyEnvVar: null }).success,
      false,
    )
    assert.equal(
      providerCatalogEntrySchema.safeParse({ ...validEntry, defaultModels: [1] }).success,
      false,
    )
    assert.equal(
      providerCatalogEntrySchema.safeParse({ ...validEntry, supportsModelListing: 'yes' }).success,
      false,
    )
    assert.equal(
      providerCatalogEntrySchema.safeParse({ ...validEntry, region: 'us' }).success,
      false,
    )
    assert.equal(providerCatalogEntrySchema.safeParse('x').success, false)
  })

  it('.parse 对非法条目抛错', () => {
    assert.throws(() => providerCatalogEntrySchema.parse({ ...validEntry, id: 'Bad' }))
  })
})

describe('providerCatalogSchema（z.array）', () => {
  it('合法数组（含空数组）通过', () => {
    assert.equal(providerCatalogSchema.safeParse([validEntry]).success, true)
    assert.equal(providerCatalogSchema.safeParse([]).success, true)
  })

  it('非数组 / 元素非法失败', () => {
    assert.equal(providerCatalogSchema.safeParse({}).success, false)
    assert.equal(providerCatalogSchema.safeParse([{ id: 1 }]).success, false)
  })
})

describe('parseProviderCatalog · 成功分支', () => {
  it('合法目录：原样返回解析结果、无诊断', () => {
    const result = parseProviderCatalog([validEntry])
    assert.equal(result.catalog.length, 1)
    assert.equal(result.catalog[0].id, 'acme-gateway')
    assert.deepEqual(result.catalog[0].defaultModels, [])
    assert.equal(result.catalog[0].supportsModelListing, true)
    assert.deepEqual(result.diagnostics, [])
  })

  it('空数组：返回空目录、无诊断', () => {
    assert.deepEqual(parseProviderCatalog([]), { catalog: [], diagnostics: [] })
  })

  it('内置目录本身可无诊断通过校验', () => {
    const result = parseProviderCatalog(BUILTIN_PROVIDER_CATALOG)
    assert.equal(result.catalog.length, 7)
    assert.deepEqual(result.diagnostics, [])
  })
})

describe('parseProviderCatalog · 失败回退分支', () => {
  it('非数组输入：回退内置目录并给出顶层诊断', () => {
    for (const input of ['x', null, 42, {}]) {
      const result = parseProviderCatalog(input)
      assert.equal(result.catalog, BUILTIN_PROVIDER_CATALOG)
      assert.ok(result.diagnostics.length > 0)
      assert.equal(result.diagnostics[0].path, '')
      assert.equal(typeof result.diagnostics[0].message, 'string')
    }
  })

  it('元素多字段非法：回退内置目录，诊断带字段路径', () => {
    const broken = [
      {
        id: 'Bad',
        name: 'x',
        baseUrl: 'not-url',
        defaultProtocol: 'zzz',
        supportedProtocols: [],
        apiKeyEnvVar: 'K',
      },
    ]
    const result = parseProviderCatalog(broken)
    assert.equal(result.catalog, BUILTIN_PROVIDER_CATALOG)
    const paths = result.diagnostics.map((d) => d.path)
    for (const p of ['0.id', '0.baseUrl', '0.defaultProtocol', '0.supportedProtocols']) {
      assert.ok(paths.includes(p), `应包含诊断路径 ${p}`)
    }
    for (const d of result.diagnostics) {
      assert.equal(typeof d.message, 'string')
      assert.ok(d.message.length > 0)
    }
  })
})
