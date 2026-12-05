/**
 * ConfigStore 单测（2026-11-07 补齐 SPEC §4 配置闭环）。
 *
 * ConfigStore 通过构造参数注入 `chrome.storage.StorageArea`，
 * 因此这里用内存实现即可，不需要打桩 chrome 全局。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { ConfigStore } from '../../src/background/config-store.ts'
import { STORAGE_KEYS } from '../../src/shared/constants.ts'
import { AI_SYSTEM_PROMPT } from '../../src/shared/schema/ai-common-settings.ts'

/** 内存版 StorageArea。 */
function makeArea(): { area: chrome.storage.StorageArea; data: Map<string, unknown> } {
  const data = new Map<string, unknown>()
  const area = {
    get: async (keys: string | string[] | null) => {
      const list = keys === null ? [...data.keys()] : Array.isArray(keys) ? keys : [keys]
      const out: Record<string, unknown> = {}
      for (const key of list) if (data.has(key)) out[key] = data.get(key)
      return out
    },
    set: async (items: Record<string, unknown>) => {
      for (const [key, value] of Object.entries(items)) data.set(key, value)
    },
    remove: async (keys: string | string[]) => {
      for (const key of Array.isArray(keys) ? keys : [keys]) data.delete(key)
    },
  } as unknown as chrome.storage.StorageArea
  return { area, data }
}

const validProvider = {
  providerId: 'acme-gateway',
  displayName: 'Acme',
  apiUrl: 'https://gateway.example/v1',
  apiProtocol: 'openai-chat-completions',
  models: [{ modelId: 'model-a' }],
}

describe('ConfigStore · 自定义提供商持久化（SPEC §4.2）', () => {
  it('空存储时返回空列表、无诊断', async () => {
    const { area } = makeArea()
    const result = await new ConfigStore(area).getCustomProviders()
    assert.deepEqual(result.providers, [])
    assert.deepEqual(result.diagnostics, [])
  })

  it('创建后可再次读回（原先只存内存、刷新即丢）', async () => {
    const { area } = makeArea()
    const store = new ConfigStore(area)
    const written = await store.setCustomProviders([validProvider])
    assert.equal(written.diagnostics.length, 0)
    assert.equal(written.providers.length, 1)

    // 换一个实例读，模拟刷新页面
    const reloaded = await new ConfigStore(area).getCustomProviders()
    assert.equal(reloaded.providers[0].providerId, 'acme-gateway')
    assert.equal(reloaded.providers[0].models[0].modelId, 'model-a')
  })

  it('非法记录返回诊断且不落盘', async () => {
    const { area, data } = makeArea()
    const store = new ConfigStore(area)
    const result = await store.setCustomProviders([{ ...validProvider, apiUrl: 'not-a-url' }])
    assert.ok(result.diagnostics.length > 0)
    assert.equal(result.diagnostics[0].code, 'custom_provider_invalid')
    assert.equal(data.has(STORAGE_KEYS.customProviders), false)
  })

  it('重复 Provider ID 返回诊断且不落盘', async () => {
    const { area, data } = makeArea()
    const result = await new ConfigStore(area).setCustomProviders([validProvider, validProvider])
    assert.ok(result.diagnostics.some((d) => d.message.includes('重复')))
    assert.equal(data.has(STORAGE_KEYS.customProviders), false)
  })

  it('凭据只列出 id，不暴露密钥明文', async () => {
    const { area } = makeArea()
    const store = new ConfigStore(area)
    await store.setCredential('acme-gateway', 'sk-secret-123')
    const ids = await store.getCredentialIds()
    assert.deepEqual(ids, ['acme-gateway'])
    assert.ok(!JSON.stringify(ids).includes('sk-secret-123'))
  })
})

describe('ConfigStore · AI 通用设置（SPEC §4.5）', () => {
  it('默认值逐字保留原版系统提示词、limit=10 / interval=1300（AI 基类 Dg）', async () => {
    const { area } = makeArea()
    const { settings, diagnostics } = await new ConfigStore(area).getAiSettings()
    assert.equal(settings.systemPrompt, AI_SYSTEM_PROMPT)
    assert.equal(settings.limit, 10)
    assert.equal(settings.interval, 1300)
    assert.equal(settings.enableAiContext, false)
    assert.equal(settings.assistantId, 'common')
    // v0.0.33：对齐原版 SDK 有效默认 recommended（Ic=pn??recommended）
    assert.equal(settings.aiBatch.mode, 'recommended')
    assert.deepEqual(diagnostics, [])
  })

  it('patch 合并写回且跨实例可读', async () => {
    const { area } = makeArea()
    const store = new ConfigStore(area)
    const result = await store.setAiSettings({
      enableRichTranslate: true,
      maxTextGroupLengthPerRequest: 12,
      assistantId: 'paper',
      aiBatch: { mode: 'recommended' },
    })
    assert.equal(result.diagnostics.length, 0)
    const reloaded = await new ConfigStore(area).getAiSettings()
    assert.equal(reloaded.settings.enableRichTranslate, true)
    assert.equal(reloaded.settings.maxTextGroupLengthPerRequest, 12)
    assert.equal(reloaded.settings.assistantId, 'paper')
    assert.equal(reloaded.settings.aiBatch.mode, 'recommended')
    // 未 patch 的字段保留默认
    assert.equal(reloaded.settings.systemPrompt, AI_SYSTEM_PROMPT)
  })

  it('非法 patch 返回诊断且不覆盖已存值', async () => {
    const { area } = makeArea()
    const store = new ConfigStore(area)
    await store.setAiSettings({ assistantId: 'tech' })
    const result = await store.setAiSettings({ limit: 0 })
    assert.ok(result.diagnostics.length > 0)
    assert.equal(result.diagnostics[0].code, 'ai_settings_invalid')
    const reloaded = await new ConfigStore(area).getAiSettings()
    assert.equal(reloaded.settings.assistantId, 'tech')
    assert.equal(reloaded.settings.limit, 10)
  })

  it('损坏的已存值回退默认值并返回诊断', async () => {
    const { area, data } = makeArea()
    data.set(STORAGE_KEYS.aiCommonSettings, { limit: 'not-a-number' })
    const { settings, diagnostics } = await new ConfigStore(area).getAiSettings()
    assert.equal(settings.limit, 10)
    assert.ok(diagnostics.length > 0)
  })
})

describe('ConfigStore · userSettings 保留内置提供商覆盖配置', () => {
  it('looseObject 保留 builtinProviderOverrides 未知键', async () => {
    const { area } = makeArea()
    const store = new ConfigStore(area)
    const overrides = {
      openrouter: { apiUrl: 'https://custom.example/v1', models: [{ modelId: 'x' }] },
    }
    const saved = await store.setSettings({ builtinProviderOverrides: overrides })
    assert.deepEqual(
      (saved as unknown as Record<string, unknown>).builtinProviderOverrides,
      overrides,
    )
    const reloaded = await new ConfigStore(area).getSettings()
    assert.deepEqual(
      (reloaded.settings as unknown as Record<string, unknown>).builtinProviderOverrides,
      overrides,
    )
  })
})

describe('setSettings 的 generalRule 深合并（2026-12-05 防护）', () => {
  it('只传 generalRule 片段 ⇒ 不冲掉其余用户设置', async () => {
    const { area } = makeArea()
    const store = new ConfigStore(area)

    // 1) 用户先改一个非默认值
    await store.setSettings({ generalRule: { paragraphMinTextCount: 42 } })
    const step1 = await store.getSettings()
    assert.equal(step1.settings.generalRule.paragraphMinTextCount, 42, '应写入 42')

    // 2) 调用方**只传片段**（错误写法）—— 必须被存储层兜住
    await store.setSettings({ generalRule: { toastErrorMinTimes: 5 } })
    const step2 = await store.getSettings()

    assert.equal(step2.settings.generalRule.paragraphMinTextCount, 42, '用户值不得被重置')
    assert.equal(step2.settings.generalRule.toastErrorMinTimes, 5, '新值应写入')
  })

  it('传完整 generalRule ⇒ 正常整体覆盖（不影响既有语义）', async () => {
    const { area } = makeArea()
    const store = new ConfigStore(area)
    await store.setSettings({ generalRule: { paragraphMinTextCount: 42 } })
    const cur = (await store.getSettings()).settings.generalRule

    // 调用方展开全部字段后再传（UI 侧 5 处都是这个写法）
    await store.setSettings({
      generalRule: { ...cur, paragraphMinTextCount: 7 },
    })
    const after = (await store.getSettings()).settings
    assert.equal(after.generalRule.paragraphMinTextCount, 7)
    assert.equal(after.generalRule.toastErrorMinTimes, cur.toastErrorMinTimes, '其余字段保持')
  })
})
