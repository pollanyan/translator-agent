/**
 * AI 通用设置接入翻译链路 + 新消息协议（SPEC §4.5 / §4.6）。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { applyAiCommonSettings, getServiceConfig } from '../../src/background/services/registry.ts'
import {
  aiCommonSettingsSchema,
  AI_SYSTEM_PROMPT,
  AI_PROMPT,
  DEFAULT_IGNORE_RES_REGEXS,
} from '../../src/shared/schema/ai-common-settings.ts'
import { messageSchema } from '../../src/shared/protocol/index.ts'

const defaults = aiCommonSettingsSchema.parse({})

describe('applyAiCommonSettings', () => {
  it('免费引擎原样返回（对比矩阵零回归）', () => {
    for (const id of ['google', 'bing']) {
      const config = getServiceConfig(id)
      assert.ok(config)
      assert.equal(applyAiCommonSettings(config, defaults), config)
    }
  })

  it('AI 服务覆盖提示词 / 限流 / 批量配置', () => {
    const config = getServiceConfig('openai')
    assert.ok(config)
    const merged = applyAiCommonSettings(config, {
      ...defaults,
      limit: 3,
      interval: 2000,
      systemPrompt: 'SYS',
      userPrompt: 'USR',
      enableRichTranslate: true,
      maxTextGroupLengthPerRequest: 16,
      ignoreResRegexs: ['^抱歉'],
      aiBatch: { ...defaults.aiBatch, mode: 'recommended' },
    })
    assert.equal(merged.systemPrompt, 'SYS')
    assert.equal(merged.multipleSystemPrompt, defaults.multipleSystemPrompt)
    assert.equal(merged.prompt, 'USR')
    assert.equal(merged.limit, 3)
    assert.equal(merged.interval, 2000)
    assert.equal(merged.enableRichTranslate, true)
    assert.deepEqual(merged.ignoreResRegexs, ['^抱歉'])
    assert.equal(merged.aiBatch?.mode, 'recommended')
    assert.equal(merged.aiBatch?.itemsPerRequest, 16)
    // 服务级字段保留
    assert.equal(merged.requestTimeout, config.requestTimeout)
    assert.equal(merged.model, config.model)
  })

  it('默认设置逐字使用原版系统/用户提示词', () => {
    const config = getServiceConfig('claude')
    assert.ok(config)
    const merged = applyAiCommonSettings(config, defaults)
    assert.equal(merged.systemPrompt, AI_SYSTEM_PROMPT)
    assert.equal(merged.prompt, AI_PROMPT)
    // AI 基类 `Dg.getDefaultRateLimit()` = 10/1300（background/entry.js:26334-26339）
    assert.equal(merged.limit, 10)
    assert.equal(merged.interval, 1300)
  })

  it('拒答正则默认用原版出厂 13 条，用户显式空数组时回退服务级配置', () => {
    // v0.0.33：schema default 从 [] 改为原版 13 条 ⇒ 默认用这 13 条（对齐原版 openai）。
    const config = { extends: 'ai', ignoreResRegexs: ['^原版'] }
    const merged = applyAiCommonSettings(config, defaults)
    assert.deepEqual(merged.ignoreResRegexs, DEFAULT_IGNORE_RES_REGEXS)
    // 用户显式给空数组（意图清空）时，applyAiCommonSettings 回退到服务级配置
    const emptied = aiCommonSettingsSchema.parse({ ignoreResRegexs: [] })
    assert.deepEqual(applyAiCommonSettings(config, emptied).ignoreResRegexs, ['^原版'])
  })
})

describe('消息协议 · SPEC §4 新增类型', () => {
  const validMessages: unknown[] = [
    { type: 'provider:list', payload: {} },
    {
      type: 'provider:create',
      payload: {
        provider: {
          providerId: 'acme-gateway',
          apiUrl: 'https://gateway.example/v1',
          apiProtocol: 'openai-chat-completions',
          models: [],
        },
      },
    },
    {
      type: 'provider:update',
      payload: {
        providerId: 'acme-gateway',
        provider: {
          providerId: 'acme-gateway',
          apiUrl: 'https://gateway.example/v1',
          apiProtocol: 'openai-responses',
          models: [{ modelId: 'm1' }],
        },
      },
    },
    { type: 'provider:delete', payload: { providerId: 'acme-gateway' } },
    {
      type: 'provider:fetch-models',
      payload: {
        apiUrl: 'https://gateway.example/v1',
        apiProtocol: 'openai-chat-completions',
        apiKey: 'sk-x',
      },
    },
    { type: 'ai-settings:get', payload: {} },
    { type: 'ai-settings:set', payload: { patch: { enableRichTranslate: true } } },
  ]

  it('全部可解析', () => {
    for (const message of validMessages) {
      const parsed = messageSchema.safeParse(message)
      assert.equal(parsed.success, true, `应可解析：${JSON.stringify(message).slice(0, 90)}`)
    }
  })

  it('自定义提供商允许空模型目录（修复「永远创建不了」的前提）', () => {
    const parsed = messageSchema.safeParse(validMessages[1])
    assert.equal(parsed.success, true)
  })

  it('Provider ID 非法与协议非法会被拒绝', () => {
    assert.equal(
      messageSchema.safeParse({
        type: 'provider:create',
        payload: {
          provider: {
            providerId: 'Bad ID',
            apiUrl: 'https://x.example/v1',
            apiProtocol: 'openai-chat-completions',
            models: [],
          },
        },
      }).success,
      false,
    )
    assert.equal(
      messageSchema.safeParse({
        type: 'provider:fetch-models',
        payload: { apiUrl: '', apiProtocol: '' },
      }).success,
      false,
    )
  })

  it('translate:page 支持 area 与 toPageEnd（popup 与快捷键等价）', () => {
    const parsed = messageSchema.safeParse({
      type: 'translate:page',
      payload: { area: 'main', toPageEnd: true, tabId: 1 },
    })
    assert.equal(parsed.success, true)
    assert.equal(
      messageSchema.safeParse({
        type: 'translate:page',
        payload: { area: 'unknown' },
      }).success,
      false,
    )
  })
})
