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
import { AiTranslationService } from '../../src/background/services/ai.ts'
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

  it('AI 服务的单请求上限基线 = 1200（原版 AI 基类 `cd`），recommended 模式仍按 批段数×200', () => {
    // 2026-11-22 对齐：原版 AI 基类 `maxTextLength=1200; maxTextGroupLength=1`
    // （基类 `De` 是 1800/50 ⇒ 只 AI 服务覆写）。
    const config = getServiceConfig('openai')
    assert.ok(config)
    const merged = applyAiCommonSettings(config, defaults)
    const service = createService('openai', merged)
    assert.ok(service)
    const limits = service.getTextLengthLimits()
    // recommended：8 段 × 200 = 1600（不取 1200）
    assert.equal(limits.maxTextLength, 1600)
    assert.equal(limits.maxTextGroupLength, 8)

    // custom（自定义）模式：单请求上限就是基类默认 1200
    const customConfig = applyAiCommonSettings(config, {
      ...defaults,
      aiBatch: { ...defaults.aiBatch, mode: 'custom' },
    })
    const customService = createService('openai', customConfig)
    assert.ok(customService)
    const customLimits = customService.getTextLengthLimits()
    assert.equal(customLimits.maxTextLength, 1200, 'custom 模式单请求上限 = 1200（原版）')
    assert.equal(customLimits.maxTextGroupLength, 4, 'custom 模式每批段数 = 服务级 4')
  })

  it('**本项目已实现的 6 类服务**：单请求上限 / 每批段数与原版逐项一致（2026-11-22）', () => {
    // 原版逐类扫描（background.js）+ 服务配置覆盖规则：
    //   基类 De = 1800/50；AI 基类 cd = 1200/1；google 类 jy = 1200/25
    //   （google 服务配置声明 maxTextGroupLengthPerRequest=50 ⇒ 覆盖 25）。
    //
    // ⚠️ **AI 服务在 recommended 模式下，服务级的 `maxTextLengthPerRequest`
    // 会被覆盖**（原版 `getTextLengthLimits()`：recommended 分支算
    // `批段数 × textLengthPerItem`）⇒ 生产路径必须**带上 AI 通用设置**
    // （`applyAiCommonSettings`）才是有效值。
    const nonAi: Record<string, { len: number; group: number }> = {
      google: { len: 1200, group: 50 },
      bing: { len: 1800, group: 50 },
      deepl: { len: 1800, group: 50 },
    }
    for (const [id, want] of Object.entries(nonAi)) {
      const config = getServiceConfig(id)
      assert.ok(config, `${id} 应有内置配置`)
      const service = createService(id, config)
      assert.ok(service, `${id} 应能构造服务`)
      const limits = service.getTextLengthLimits()
      assert.equal(limits.maxTextLength, want.len, `${id} 单请求上限`)
      assert.equal(limits.maxTextGroupLength, want.group, `${id} 每批段数`)
    }

    // AI 服务（生产路径 = 合并了 AI 通用设置）：recommended ⇒ 8 段 × 200 = 1600
    for (const id of ['openai', 'claude', 'gemini']) {
      const config = getServiceConfig(id)
      assert.ok(config)
      const service = createService(id, applyAiCommonSettings(config, defaults))
      assert.ok(service)
      const limits = service.getTextLengthLimits()
      assert.equal(limits.maxTextLength, 1600, `${id} recommended 单请求上限`)
      assert.equal(limits.maxTextGroupLength, 8, `${id} recommended 每批段数`)
    }
  })

  it('⚠️ **未合并 AI 通用设置时**，AI 服务会落到原版代码兜底 16 段/批（= 3200 字符）', () => {
    // 原版 `iZ()`：recommended 分支 `itemsPerRequest ?? 16` ⇒ 16。
    // ⚠️ **3200 字符正是 v0.0.38 踩到的 MiniMax 单请求 hang 配置**
    // （v0.0.40 据此把出厂默认定成 8）。⇒ 生产路径必须始终带上
    // `applyAiCommonSettings`（默认 itemsPerRequest=8）⇒ 这里把风险显式钉住。
    const config = getServiceConfig('openai')
    assert.ok(config)
    const raw = createService('openai', config)
    assert.ok(raw)
    assert.equal(raw.getTextLengthLimits().maxTextGroupLength, 16, '裸配置的兜底 = 16（原版同）')
    assert.equal(raw.getTextLengthLimits().maxTextLength, 3200, '16 × 200 = 3200 字符')

    const merged = createService('openai', applyAiCommonSettings(config, defaults))
    assert.ok(merged)
    assert.equal(merged.getTextLengthLimits().maxTextGroupLength, 8, '生产路径 = 8')
    assert.equal(merged.getTextLengthLimits().maxTextLength, 1600, '8 × 200 = 1600 字符')
  })

  it('免费引擎的单请求上限：google = 1200（原版 google 类 `jy`）、bing = 1800', () => {
    // 2026-11-22 对齐：原版 google 类 `jy` 的类默认 `maxTextLength=1200`
    // （服务配置未声明 `maxTextLengthPerRequest`）；bing 的服务配置声明 1800。
    const google = createService('google', getServiceConfig('google')!)
    assert.ok(google)
    const googleLimits = google.getTextLengthLimits()
    assert.equal(googleLimits.maxTextLength, 1200)
    // 每批段数取服务配置的 `maxTextGroupLengthPerRequest=50`（覆盖类默认 25）
    assert.equal(googleLimits.maxTextGroupLength, 50)

    const bing = createService('bing', getServiceConfig('bing')!)
    assert.ok(bing)
    assert.equal(bing.getTextLengthLimits().maxTextLength, 1800)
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

// ————————————————————————————————————————————————————————————————
// F-384：AI 服务 HTML 形态的占位标签保留提示
// ————————————————————————————————————————————————————————————————

describe('F-384 · AI 请求体保留行内 HTML 占位标签的提示', () => {
  class ProbeAiService extends AiTranslationService {
    bodyFor(texts: string[]): Record<string, unknown> {
      return this.buildBody(texts, 'en', 'zh-CN')
    }
  }

  const service = () =>
    new ProbeAiService({
      ...getServiceConfig('openai')!,
      apiUrl: 'https://example.invalid/v1',
      apiKey: 'sk-test',
    })

  it('含 <a id=N> 占位标签时追加保留提示', () => {
    const body = service().bodyFor(['See <a id=0>the documentation</a> for details.'])
    const user = (body.messages as Array<{ role: string; content: string }>)[1].content
    assert.match(user, /Keep all inline HTML tags and their id attributes unchanged/)
    assert.match(user, /<a id=0>/)
  })

  it('纯文本段落不加提示（请求体逐字不变）', () => {
    const body = service().bodyFor(['Plain text without tags.'])
    const user = (body.messages as Array<{ role: string; content: string }>)[1].content
    assert.doesNotMatch(user, /Keep all inline HTML tags/)
    assert.match(user, /Plain text without tags\./)
  })
})
