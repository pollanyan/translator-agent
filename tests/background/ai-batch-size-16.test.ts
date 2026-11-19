/**
 * v0.0.38：自定义 AI 服务每批条数出厂默认 8 → 16。
 *
 * 原版证据（用户 MiniMax 实测 20s vs 35s，请求数翻倍的根因）：
 * - `options/entry.js:1159878` `onAddCustomService`：自建服务只写
 *   `{type, extends, group, name}`，**不含 `aiBatch`**。
 * - `background/entry.js:781900` `iZ()`：recommended 分支
 *   `li(a?.itemsPerRequest) ?? 16` —— 无 `aiBatch` 时兜底 16。
 * - `content_main/mK_2.js:562018` `iBe()` 同值。
 * - `default_config.json` 里 `aiBatch.itemsPerRequest=8` 只适用于**内置 ai 服务**，
 *   不是用户自建服务。
 *
 * 本项目此前对所有 AI 服务一律套 8 ⇒ 请求数翻倍、翻译慢 ~50%。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  aiCommonSettingsSchema,
  aiBatchSettingsSchema,
} from '../../src/shared/schema/ai-common-settings.ts'
import {
  applyAiCommonSettings,
  getServiceConfig,
  batchLimitsFor,
} from '../../src/background/services/registry.ts'
import { createService } from '../../src/background/services/registry.ts'

const defaults = aiCommonSettingsSchema.parse({})

describe('自定义 AI 服务每批条数出厂默认 = 16（对齐原版自建服务）', () => {
  it('schema 出厂默认：每批 16、字幕 12、上限 32', () => {
    const aiBatch = aiBatchSettingsSchema.parse({})
    assert.equal(aiBatch.itemsPerRequest, 16)
    assert.equal(aiBatch.itemsPerRequestForSubtitle, 12)
    assert.equal(aiBatch.itemsPerRequestLimit, 32)
    assert.equal(defaults.maxTextGroupLengthPerRequest, 16)
  })

  it('applyAiCommonSettings 把出厂默认映射成 aiBatch.itemsPerRequest = 16', () => {
    const config = getServiceConfig('openai')
    assert.ok(config)
    const merged = applyAiCommonSettings(config, defaults)
    assert.equal(merged.aiBatch?.mode, 'recommended')
    assert.equal(merged.aiBatch?.itemsPerRequest, 16)
  })

  it('AI 服务的批次限额：16 段 × 200 字符 = 3200（原版 entry.js:787110）', () => {
    const config = getServiceConfig('openai')
    assert.ok(config)
    const merged = applyAiCommonSettings(config, defaults)
    const limits = batchLimitsFor('openai', merged)
    assert.equal(limits.maxTextGroupLength, 16)
    assert.equal(limits.maxTextLength, 3200)
    const service = createService('openai', merged)
    assert.ok(service)
    assert.equal(service.getTextLengthLimits().maxGroupTextLength, 3200)
  })

  it('16 段短文本应打成 1 批；旧默认 8 会打成 2 批', () => {
    const config = getServiceConfig('openai')
    assert.ok(config)
    const merged = applyAiCommonSettings(config, defaults)
    const service = createService('openai', merged)
    assert.ok(service)
    const texts = Array.from({ length: 16 }, (_, i) => `short paragraph ${i}`)
    const batches = service.splitIntoBatches(texts)
    assert.equal(batches.length, 1)
    assert.equal(batches[0].length, 16)
  })

  it('用户显式设置的每批条数仍生效（不被出厂默认覆盖）', () => {
    const config = getServiceConfig('openai')
    assert.ok(config)
    const merged = applyAiCommonSettings(config, {
      ...defaults,
      maxTextGroupLengthPerRequest: 6,
    })
    assert.equal(merged.aiBatch?.itemsPerRequest, 6)
    const limits = batchLimitsFor('openai', merged)
    assert.equal(limits.maxTextGroupLength, 6)
  })
})
