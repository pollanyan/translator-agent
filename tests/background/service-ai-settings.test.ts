/**
 * **服务级** AI 通用设置（2026-11-14 服务级改造）的单元测试。
 *
 * 核心语义（对齐原版 `popup.js` 的 `eoe()`）：
 *  - popup 的「启用 AI 精翻」写的是 `translationServices[当前服务].enableAIContext`
 *    ⇒ **每个服务各存一份**，互不影响；
 *  - 未单独设置的服务回退到全局值（迁移兼容）。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { resolveAiSettings } from '../../src/background/services/ai-settings.ts'
import {
  aiCommonSettingsSchema,
  type AiCommonSettings,
} from '../../src/shared/schema/ai-common-settings.ts'

const globalSettings = aiCommonSettingsSchema.parse({ enableAiContext: false })

describe('resolveAiSettings（服务级）', () => {
  it('自定义提供商各自的 aiSettings 互不影响', () => {
    const customProviders = [
      {
        providerId: 'acme',
        displayName: 'Acme',
        apiUrl: 'https://a.example/v1',
        apiProtocol: 'openai-chat-completions' as const,
        models: [],
        aiSettings: aiCommonSettingsSchema.parse({ enableAiContext: true }),
      },
      {
        providerId: 'other',
        displayName: 'Other',
        apiUrl: 'https://b.example/v1',
        apiProtocol: 'openai-chat-completions' as const,
        models: [],
        aiSettings: aiCommonSettingsSchema.parse({ enableAiContext: false }),
      },
    ]
    const a = resolveAiSettings('acme', globalSettings, customProviders, {})
    const b = resolveAiSettings('other', globalSettings, customProviders, {})
    assert.equal(a.enableAiContext, true, 'acme 应为 true')
    assert.equal(b.enableAiContext, false, 'other 应为 false')
  })

  it('内置目录提供商从 builtinOverrides 取自己的 aiSettings', () => {
    const overrides = {
      deepseek: {
        aiSettings: aiCommonSettingsSchema.parse({ enableAiContext: true }),
      },
    }
    const resolved = resolveAiSettings('deepseek', globalSettings, [], overrides)
    assert.equal(resolved.enableAiContext, true)
  })

  it('未设置的服务回退到全局值（迁移兼容）', () => {
    const resolved = resolveAiSettings('unknown', globalSettings, [], {})
    assert.equal(resolved.enableAiContext, false)
    // 服务 id 为空时也用全局
    assert.equal(resolveAiSettings(undefined, globalSettings, [], {}).enableAiContext, false)
  })

  it('坏的 aiSettings 被忽略并回退全局（不崩溃）', () => {
    const bad = [
      {
        providerId: 'broken',
        apiUrl: 'https://x.example/v1',
        apiProtocol: 'openai-chat-completions' as const,
        models: [],
        aiSettings: { enableAiContext: 'not-a-boolean' } as unknown as AiCommonSettings,
      },
    ]
    const resolved = resolveAiSettings('broken', globalSettings, bad, {})
    assert.equal(resolved.enableAiContext, false, '非法值应回退全局')
  })
})
