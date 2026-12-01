/**
 * 「设为默认」的模型才是翻译用的模型（用户 2026-11-29 要求 9）。
 *
 * 原版证据：服务配置里模型是**单值** `Dg.model`
 * （`recovery-v1.35.4-unpack/wakaru-unpack/background/entry.js:25064`），
 * 目录 `models` 只是候选清单 ⇒ 我们额外记一个 `model` 指向默认项。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { listConfiguredServices, resolveService } from '../../src/background/services/resolver.ts'
import type { CustomProvider } from '../../src/shared/schema/custom-provider.ts'

const noCreds = { credentials: {} }

describe('内置目录提供商：默认模型选取', () => {
  it('未设置 model ⇒ 回退目录首项', () => {
    const resolved = resolveService('deepseek', {
      customProviders: [],
      builtinOverrides: {},
      ...noCreds,
    })
    assert.equal(resolved?.config.model, 'deepseek-flash')
  })

  it('设置 model 为第二项 ⇒ 用它（不是首项）', () => {
    const resolved = resolveService('deepseek', {
      customProviders: [],
      builtinOverrides: {
        deepseek: {
          models: [{ modelId: 'deepseek-flash' }, { modelId: 'deepseek-v4-pro' }],
          model: 'deepseek-v4-pro',
        },
      },
      ...noCreds,
    })
    assert.equal(resolved?.config.model, 'deepseek-v4-pro')
  })

  it('model 指向目录外的 id ⇒ 回退首项（不留无效模型）', () => {
    const resolved = resolveService('deepseek', {
      customProviders: [],
      builtinOverrides: {
        deepseek: { models: [{ modelId: 'only-one' }], model: 'not-in-catalog' },
      },
      ...noCreds,
    })
    assert.equal(resolved?.config.model, 'only-one')
  })
})

describe('自定义提供商：默认模型选取', () => {
  const base = {
    providerId: 'acme',
    apiUrl: 'https://api.example.com/v1',
    apiProtocol: 'openai-chat-completions' as const,
  }

  it('未设置 model ⇒ 回退目录首项', () => {
    const provider: CustomProvider = {
      ...base,
      models: [{ modelId: 'model-a' }, { modelId: 'model-b' }],
    }
    const resolved = resolveService('acme', {
      customProviders: [provider],
      builtinOverrides: {},
      ...noCreds,
    })
    assert.equal(resolved?.config.model, 'model-a')
  })

  it('设置 model 为第二项 ⇒ 用它', () => {
    const provider: CustomProvider = {
      ...base,
      models: [{ modelId: 'model-a' }, { modelId: 'model-b' }],
      model: 'model-b',
    }
    const resolved = resolveService('acme', {
      customProviders: [provider],
      builtinOverrides: {},
      ...noCreds,
    })
    assert.equal(resolved?.config.model, 'model-b')
  })

  it('model 指向目录外的 id ⇒ 回退首项', () => {
    const provider: CustomProvider = {
      ...base,
      models: [{ modelId: 'model-a' }],
      model: 'ghost',
    }
    const resolved = resolveService('acme', {
      customProviders: [provider],
      builtinOverrides: {},
      ...noCreds,
    })
    assert.equal(resolved?.config.model, 'model-a')
  })
})

/**
 * 第三方模型提供商的「显示名称」（用户 2026-11-30 要求 3）。
 *
 * 原版每个服务都有可改的 `name`（`field.name` =「自定义翻译服务名称」，
 * `options_v2/jl.js:433-441`），翻译服务列表按它列出。
 */
describe('内置目录提供商：显示名称可自定义', () => {
  it('设置 displayName ⇒ resolveService 的 label 用它', () => {
    const resolved = resolveService('deepseek', {
      customProviders: [],
      builtinOverrides: { deepseek: { displayName: '我的 DeepSeek' } },
      ...noCreds,
    })
    assert.equal(resolved?.label, '我的 DeepSeek')
  })

  it('未设置或留空 ⇒ 回退目录名称', () => {
    for (const overrides of [{}, { deepseek: {} }, { deepseek: { displayName: '   ' } }]) {
      const resolved = resolveService('deepseek', {
        customProviders: [],
        builtinOverrides: overrides as never,
        ...noCreds,
      })
      assert.equal(resolved?.label, 'DeepSeek')
    }
  })

  it('listConfiguredServices 也按显示名称列出（「翻译服务」列表口径）', () => {
    const services = listConfiguredServices({
      customProviders: [],
      builtinOverrides: { deepseek: { displayName: '我的 DeepSeek' } },
      ...noCreds,
    })
    const row = services.find((s) => s.id === 'deepseek')
    assert.equal(row?.name, '我的 DeepSeek')
  })
})
