/**
 * v0.0.40：自定义 AI 服务每批条数定稿 = 8（撤销 v0.0.38 的 16）。
 *
 * 原版证据：
 * - `default_config.json` → `translationServices.ai.aiBatch.itemsPerRequest = 8`（出厂值）
 * - 用户实测原插件每批 8。
 * - v0.0.38 曾据 `iZ()` 兜底 `?? 16` 推断自建服务有效值是 16——真浏览器
 *   （gpe.wikipedia + MiniMax-M3.1-Flash）证明 16 段/批会让请求体膨胀到 ~3200
 *   字符、MiniMax 偶发单请求 hang（101s 超时）⇒ 整页翻译被 Promise.all 拖死。
 *   回退到 8 后同一 URL 连续复测 19/19 请求全完成、108 段全部译出。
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
  createService,
} from '../../src/background/services/registry.ts'

const defaults = aiCommonSettingsSchema.parse({})

describe('自定义 AI 服务每批条数出厂默认 = 8（对齐原版出厂值）', () => {
  it('schema 出厂默认：每批 8、字幕 8、上限 32', () => {
    const aiBatch = aiBatchSettingsSchema.parse({})
    assert.equal(aiBatch.itemsPerRequest, 8)
    assert.equal(aiBatch.itemsPerRequestForSubtitle, 8)
    assert.equal(aiBatch.itemsPerRequestLimit, 32)
    assert.equal(defaults.maxTextGroupLengthPerRequest, 8)
  })

  it('applyAiCommonSettings 把出厂默认映射成 aiBatch.itemsPerRequest = 8', () => {
    const config = getServiceConfig('openai')
    assert.ok(config)
    const merged = applyAiCommonSettings(config, defaults)
    assert.equal(merged.aiBatch?.mode, 'recommended')
    assert.equal(merged.aiBatch?.itemsPerRequest, 8)
  })

  it('AI 服务批次限额：8 段 × 200 字符 = 1600（原版 entry.js:787110）', () => {
    const config = getServiceConfig('openai')
    assert.ok(config)
    const merged = applyAiCommonSettings(config, defaults)
    const limits = batchLimitsFor('openai', merged)
    assert.equal(limits.maxTextGroupLength, 8)
    assert.equal(limits.maxTextLength, 1600)
    const service = createService('openai', merged)
    assert.ok(service)
    assert.equal(service.getTextLengthLimits().maxGroupTextLength, 1600)
  })

  it('16 段短文本按 8/批打成 2 批（避免大批 hang）', () => {
    const config = getServiceConfig('openai')
    assert.ok(config)
    const merged = applyAiCommonSettings(config, defaults)
    const service = createService('openai', merged)
    assert.ok(service)
    const texts = Array.from({ length: 16 }, (_, i) => `short paragraph ${i}`)
    const batches = service.splitIntoBatches(texts)
    assert.equal(batches.length, 2)
    assert.equal(batches[0].length, 8)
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
