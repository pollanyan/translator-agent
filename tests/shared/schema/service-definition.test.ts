/**
 * src/shared/schema/service-definition.ts 单测（此前未被任何测试加载）。
 *
 * 覆盖：每个导出 schema 的合法值 / 缺失可选字段 / 类型错误 / 边界值 /
 *      .parse 抛错 / .nullish() / .optional() / looseObject 透传；
 *      discriminatedUnion、registry 以及 parseServiceRegistry 的全部分支。
 * 断言以源码（zod v4）实际语义为准。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  bingServiceSchema,
  claudeServiceSchema,
  deeplServiceSchema,
  geminiServiceSchema,
  googleServiceSchema,
  openaiServiceSchema,
  parseServiceRegistry,
  placeholderDelimitersSchema,
  serviceDefinitionSchema,
  serviceRegistrySchema,
  unknownServiceSchema,
} from '../../../src/shared/schema/service-definition.ts'

describe('placeholderDelimitersSchema（z.array(z.string())）', () => {
  it('合法：字符串数组（含空数组）', () => {
    assert.equal(placeholderDelimitersSchema.safeParse(['{', '}']).success, true)
    assert.equal(placeholderDelimitersSchema.safeParse([]).success, true)
  })

  it('非法：元素非字符串 / 非数组 / null', () => {
    assert.equal(placeholderDelimitersSchema.safeParse([1]).success, false)
    assert.equal(placeholderDelimitersSchema.safeParse('{}').success, false)
    assert.equal(placeholderDelimitersSchema.safeParse(null).success, false)
    assert.throws(() => placeholderDelimitersSchema.parse(['{', 1]))
  })
})

describe('6 类服务 schema · type 判别与专属字段', () => {
  const cases = [
    { name: 'google', schema: googleServiceSchema, type: 'google', extra: { publicKey: 'KEY' } },
    { name: 'bing', schema: bingServiceSchema, type: 'bing', extra: { richTag: 'b' } },
    {
      name: 'deepl',
      schema: deeplServiceSchema,
      type: 'deepl',
      extra: { richIdName: 'id', richIdSymbol: '#', qualityMinTextLengthV3: 3 },
    },
    { name: 'openai', schema: openaiServiceSchema, type: 'openai', extra: {} },
    { name: 'claude', schema: claudeServiceSchema, type: 'claude', extra: {} },
    { name: 'gemini', schema: geminiServiceSchema, type: 'gemini', extra: {} },
  ] as const

  for (const { name, schema, type, extra } of cases) {
    it(`${name}：正确 type / 省略 type 合法，错误 type 失败`, () => {
      assert.equal(schema.safeParse({ type }).success, true)
      // type 是 .optional()，缺失也合法
      assert.equal(schema.safeParse({}).success, true)
      assert.equal(schema.safeParse({ type: 'volc' }).success, false)
      assert.throws(() => schema.parse({ type: 'volc' }))
    })

    it(`${name}：专属字段合法值透传`, () => {
      const parsed = schema.safeParse({ type, ...extra })
      assert.equal(parsed.success, true)
      if (parsed.success) {
        for (const key of Object.keys(extra)) {
          assert.deepEqual(
            (parsed.data as Record<string, unknown>)[key],
            (extra as Record<string, unknown>)[key],
          )
        }
      }
    })
  }

  it('各专属字段的类型错误被拒绝', () => {
    assert.equal(googleServiceSchema.safeParse({ publicKey: 123 }).success, false)
    assert.equal(bingServiceSchema.safeParse({ richTag: 1 }).success, false)
    assert.equal(deeplServiceSchema.safeParse({ richIdName: 1 }).success, false)
    assert.equal(deeplServiceSchema.safeParse({ richIdSymbol: false }).success, false)
    assert.equal(deeplServiceSchema.safeParse({ qualityMinTextLengthV3: 'x' }).success, false)
    assert.equal(deeplServiceSchema.safeParse({ qualityMinTextLengthV3: null }).success, true)
    assert.equal(deeplServiceSchema.safeParse({ qualityMinTextLengthV3: 1.5 }).success, true)
  })
})

describe('commonServiceFields · 合法值 / 边界 / 类型错误 / nullish', () => {
  it('完整合法对象（含所有常见字段）', () => {
    const parsed = googleServiceSchema.safeParse({
      type: 'google',
      maxTextGroupLengthPerRequest: 10,
      maxTextGroupLengthPerRequestForSubtitle: 5,
      maxTextLengthPerRequest: 4000,
      requestTimeout: 10_000,
      retry: 0,
      limit: 0.5, // 支持小数（正）
      interval: 1250,
      concurrencyLimit: 3,
      enableRichTranslate: false,
      placeholderDelimiters: ['{', '}'],
      defaultVisible: true,
      extends: 'base',
      group: 'free',
      provider: 'google',
      apiUrl: 'https://example.com/v1',
      baseUrlApiPath: '/translate',
      model: 'gpt',
      models: 'a|b',
      proModel: 'gpt-pro',
      headerConfigs: { 'X-Key': 'v' },
      bodyConfigs: { temperature: 0.2, nested: { a: 1 } },
      ignoreResRegexs: ['^ignore'],
      removeResRegexs: ['x'],
      enableAIContext: true,
      enableBrowserApi: false,
      aiBatch: { mode: 'recommended', itemsPerRequest: 8, itemsPerRequestForSubtitle: 4 },
    })
    assert.equal(parsed.success, true)
  })

  it('nullish 字段接受 null / undefined', () => {
    assert.equal(googleServiceSchema.safeParse({ limit: null }).success, true)
    assert.equal(
      googleServiceSchema.safeParse({ maxTextLengthPerRequest: undefined }).success,
      true,
    )
    assert.equal(googleServiceSchema.safeParse({ placeholderDelimiters: null }).success, true)
    assert.equal(googleServiceSchema.safeParse({ aiBatch: null }).success, true)
    assert.equal(googleServiceSchema.safeParse({ enableRichTranslate: null }).success, true)
  })

  it('边界：int / positive / min(0) 的合法与非法值', () => {
    assert.equal(googleServiceSchema.safeParse({ retry: 0 }).success, true) // min(0) 下界
    assert.equal(googleServiceSchema.safeParse({ retry: -1 }).success, false)
    assert.equal(googleServiceSchema.safeParse({ limit: 0.001 }).success, true)
    assert.equal(googleServiceSchema.safeParse({ limit: 0 }).success, false)
    assert.equal(googleServiceSchema.safeParse({ limit: -1 }).success, false)
    assert.equal(googleServiceSchema.safeParse({ maxTextGroupLengthPerRequest: 1 }).success, true)
    assert.equal(googleServiceSchema.safeParse({ maxTextGroupLengthPerRequest: 0 }).success, false)
    assert.equal(
      googleServiceSchema.safeParse({ maxTextGroupLengthPerRequest: 1.5 }).success,
      false,
    )
    assert.equal(googleServiceSchema.safeParse({ interval: 2.5 }).success, false)
    assert.equal(googleServiceSchema.safeParse({ concurrencyLimit: 0 }).success, false)
  })

  it('类型错误：boolean / 数组元素 / record 值 / 字符串字段', () => {
    assert.equal(googleServiceSchema.safeParse({ enableRichTranslate: 'yes' }).success, false)
    assert.equal(googleServiceSchema.safeParse({ placeholderDelimiters: [1] }).success, false)
    assert.equal(googleServiceSchema.safeParse({ headerConfigs: { k: 1 } }).success, false)
    assert.equal(googleServiceSchema.safeParse({ ignoreResRegexs: [1] }).success, false)
    assert.equal(googleServiceSchema.safeParse({ removeResRegexs: 'x' }).success, false)
    assert.equal(googleServiceSchema.safeParse({ extends: 1 }).success, false)
    assert.equal(googleServiceSchema.safeParse({ apiUrl: false }).success, false)
    assert.equal(googleServiceSchema.safeParse({ bodyConfigs: { k: 1 } }).success, true)
  })

  it('aiBatch 子对象：enum / positive / nullish', () => {
    assert.equal(googleServiceSchema.safeParse({ aiBatch: { mode: 'custom' } }).success, true)
    assert.equal(googleServiceSchema.safeParse({ aiBatch: { mode: 'recommended' } }).success, true)
    assert.equal(googleServiceSchema.safeParse({ aiBatch: { mode: 'bad' } }).success, false)
    assert.equal(googleServiceSchema.safeParse({ aiBatch: { itemsPerRequest: 0 } }).success, false)
    assert.equal(
      googleServiceSchema.safeParse({ aiBatch: { itemsPerRequest: 1.5 } }).success,
      false,
    )
    assert.equal(googleServiceSchema.safeParse({ aiBatch: 'x' }).success, false)
  })

  it('looseObject 透传未知键', () => {
    const parsed = googleServiceSchema.safeParse({ type: 'google', customFoo: 42 })
    assert.equal(parsed.success, true)
    if (parsed.success) {
      assert.equal((parsed.data as Record<string, unknown>).customFoo, 42)
    }
  })

  it('.parse 对非法值抛错', () => {
    assert.throws(() => googleServiceSchema.parse({ limit: -1 }))
  })
})

describe('serviceDefinitionSchema（discriminatedUnion）', () => {
  it('6 种合法 type 均通过', () => {
    for (const type of ['google', 'bing', 'deepl', 'openai', 'claude', 'gemini']) {
      assert.equal(serviceDefinitionSchema.safeParse({ type }).success, true, `${type} 应通过`)
    }
  })

  it('缺少判别字段 / 未知 type / 公共字段非法均失败', () => {
    assert.equal(serviceDefinitionSchema.safeParse({}).success, false)
    assert.equal(serviceDefinitionSchema.safeParse({ type: 'volc' }).success, false)
    assert.equal(serviceDefinitionSchema.safeParse({ type: 'google', limit: -1 }).success, false)
    assert.equal(serviceDefinitionSchema.safeParse('google').success, false)
    assert.throws(() => serviceDefinitionSchema.parse({}))
  })

  it('解析结果保留判别字段与公共字段', () => {
    const parsed = serviceDefinitionSchema.safeParse({ type: 'deepl', richIdName: 'rid' })
    assert.equal(parsed.success, true)
    if (parsed.success) {
      assert.equal(parsed.data.type, 'deepl')
    }
  })
})

describe('unknownServiceSchema（宽松承载）', () => {
  it('合法：空对象 / 带 id / 带任意字段（loose 透传）', () => {
    assert.equal(unknownServiceSchema.safeParse({}).success, true)
    assert.equal(unknownServiceSchema.safeParse({ id: 'x' }).success, true)
    const parsed = unknownServiceSchema.safeParse({ id: 'x', foo: 1 })
    assert.equal(parsed.success, true)
    if (parsed.success) {
      assert.equal((parsed.data as Record<string, unknown>).foo, 1)
    }
  })

  it('非法：id 非字符串 / 非对象', () => {
    assert.equal(unknownServiceSchema.safeParse({ id: 123 }).success, false)
    assert.equal(unknownServiceSchema.safeParse('x').success, false)
    assert.equal(unknownServiceSchema.safeParse(null).success, false)
    assert.throws(() => unknownServiceSchema.parse({ id: 123 }))
  })
})

describe('serviceRegistrySchema（record + union）', () => {
  it('合法：支持的服务 / 未支持服务由 unknownServiceSchema 承载', () => {
    assert.equal(serviceRegistrySchema.safeParse({ g: { type: 'google' } }).success, true)
    const parsed = serviceRegistrySchema.safeParse({ x: { type: 'volc', foo: 1 } })
    assert.equal(parsed.success, true)
    if (parsed.success) {
      assert.equal((parsed.data.x as Record<string, unknown>).type, 'volc')
    }
  })

  it('非法：值同时违反两个 union 成员 / 顶层非对象', () => {
    assert.equal(serviceRegistrySchema.safeParse({ x: { id: 123 } }).success, false)
    assert.equal(serviceRegistrySchema.safeParse('x').success, false)
    assert.equal(serviceRegistrySchema.safeParse(null).success, false)
    assert.throws(() => serviceRegistrySchema.parse({ x: { id: 123 } }))
  })
})

describe('parseServiceRegistry · 全分支', () => {
  it('非对象输入 → not_an_object 诊断（path 空串）', () => {
    for (const input of [null, undefined, 'str', 42, true, false]) {
      const result = parseServiceRegistry(input)
      assert.deepEqual(result.registry, {})
      assert.deepEqual(result.diagnostics, [
        { path: '', code: 'not_an_object', message: '服务注册表不是对象' },
      ])
    }
  })

  it('数组 / 空对象 → 空注册表、无诊断', () => {
    assert.deepEqual(parseServiceRegistry([]), { registry: {}, diagnostics: [] })
    assert.deepEqual(parseServiceRegistry({}), { registry: {}, diagnostics: [] })
  })

  it('支持的服务 → 进入 registry，无诊断', () => {
    const result = parseServiceRegistry({ google: { type: 'google', limit: 5 } })
    assert.deepEqual(result.registry.google, { limit: 5, type: 'google' })
    assert.deepEqual(result.diagnostics, [])
  })

  it('未支持类型 → unsupported_service 诊断', () => {
    const result = parseServiceRegistry({ volc: { type: 'volc', foo: 1 } })
    assert.equal(result.registry.volc.id, 'volc') // 注入了 id（来自 key）
    assert.equal(result.registry.volc.foo, 1)
    assert.equal(result.diagnostics.length, 1)
    assert.equal(result.diagnostics[0].path, 'volc')
    assert.equal(result.diagnostics[0].code, 'unsupported_service')
    assert.match(result.diagnostics[0].message, /未支持的服务类型，已跳过/)
  })

  it('公共字段非法 → 同样走 unsupported_service，消息带首个 issue', () => {
    const result = parseServiceRegistry({ g: { type: 'google', limit: 'no' } })
    assert.equal(result.diagnostics.length, 1)
    assert.equal(result.diagnostics[0].code, 'unsupported_service')
    assert.match(result.diagnostics[0].message, /expected number/)
  })

  it('值自带非法 id（覆盖 key 注入）→ invalid_service 且跳过', () => {
    const result = parseServiceRegistry({ bad: { id: 123 } })
    assert.deepEqual(result.registry, {})
    assert.deepEqual(result.diagnostics, [
      { path: 'bad', code: 'invalid_service', message: '服务定义无法解析，已跳过' },
    ])
  })

  it('混合：支持 / 未支持 / 非法 三类同时出现', () => {
    const result = parseServiceRegistry({
      a: { type: 'bing' },
      b: { type: 'volc' },
      c: { id: 9 },
    })
    assert.deepEqual(Object.keys(result.registry).sort(), ['a', 'b'])
    assert.equal(result.registry.a.type, 'bing')
    assert.equal(result.registry.b.type, 'volc')
    assert.deepEqual(
      result.diagnostics.map((d) => [d.path, d.code]),
      [
        ['b', 'unsupported_service'],
        ['c', 'invalid_service'],
      ],
    )
  })
})
