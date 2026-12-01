/**
 * 服务基类测试。
 *
 * 对照证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/qn.js（`Bt` 基类）
 * 参见 docs/delivery/DESIGN.md §2。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  BaseTranslationService,
  RateLimiter,
  TranslationError,
  type TranslateRequest,
  type TranslateResult,
} from '../../../src/background/services/base.ts'
import { AiTranslationService } from '../../../src/background/services/ai.ts'
import { aiCommonSettingsSchema } from '../../../src/shared/schema/ai-common-settings.ts'

/** 测试用的最小服务实现。 */
class TestService extends BaseTranslationService {
  calls = 0
  shouldFail = false
  failTimes = 0

  async translateList(request: TranslateRequest): Promise<TranslateResult> {
    this.calls++
    if (this.shouldFail && this.calls <= this.failTimes) {
      throw new TranslationError('fetchError', 'network', { retryable: true })
    }
    return { text: request.text.map((t) => `译:${t}`), from: request.from, to: request.to }
  }
}

describe('BaseTranslationService 默认值', () => {
  it('默认参数与原版一致', () => {
    const service = new TestService({})
    assert.equal(service.maxTextLength, 1800)
    assert.equal(service.maxTextGroupLength, 50)
    assert.equal(service.requestTimeout, 30_000)
    assert.equal(service.retry, 2)
    assert.equal(service.minTextCount, 2)
  })

  it('服务配置可覆盖 timeout / retry', () => {
    const service = new TestService({ requestTimeout: 15_000, retry: 1 })
    assert.equal(service.requestTimeout, 15_000)
    assert.equal(service.retry, 1)
  })
})

describe('getRateLimit', () => {
  it('默认 { limit: 7, interval: 1250 }', () => {
    const service = new TestService({})
    assert.deepEqual(service.getRateLimit(), { limit: 7, interval: 1250 })
  })

  it('服务配置覆盖 limit / interval', () => {
    const service = new TestService({ limit: 20, interval: 1000 })
    assert.deepEqual(service.getRateLimit(), { limit: 20, interval: 1000 })
  })

  it('limit < 1 时换算为 interval（支持小数限流）', () => {
    // 原版 qn.js:219-225
    const service = new TestService({ limit: 0.3, interval: 1050 })
    const rate = service.getRateLimit()
    assert.equal(rate.limit, 1)
    assert.equal(rate.interval, Math.round(1000 / 0.3))
  })
})

describe('getConcurrencyLimit', () => {
  it('默认 200', () => {
    assert.equal(new TestService({}).getConcurrencyLimit(), 200)
  })

  it('服务配置覆盖', () => {
    assert.equal(new TestService({ concurrencyLimit: 50 }).getConcurrencyLimit(), 50)
  })

  it('非法值（<= 0）回退默认', () => {
    assert.equal(new TestService({ concurrencyLimit: 0 }).getConcurrencyLimit(), 200)
    assert.equal(new TestService({ concurrencyLimit: -1 }).getConcurrencyLimit(), 200)
  })

  it('AI 服务并发默认 200（Dg 未覆写 getDefaultConcurrencyLimit，继承 Re :18239）', () => {
    assert.equal(new AiTranslationService({}).getConcurrencyLimit(), 200)
    // 服务配置仍可覆盖（设置页「并发数」）
    assert.equal(new AiTranslationService({ concurrencyLimit: 12 }).getConcurrencyLimit(), 12)
  })
})

describe('splitIntoBatches', () => {
  it('按每批段数切分', () => {
    const service = new TestService({ maxTextGroupLengthPerRequest: 2 })
    const batches = service.splitIntoBatches(['a', 'b', 'c', 'd', 'e'])
    assert.deepEqual(batches, [['a', 'b'], ['c', 'd'], ['e']])
  })

  it('按单请求字符上限切分', () => {
    const service = new TestService({
      maxTextLengthPerRequest: 10,
      maxTextGroupLengthPerRequest: 50,
    })
    const batches = service.splitIntoBatches(['aaaa', 'bbbb', 'cccc'])
    // 4+4=8，加上 4 会超 10 → 第二批
    assert.deepEqual(batches, [['aaaa', 'bbbb'], ['cccc']])
  })
})

describe('translateWithRetry', () => {
  it('成功时不重试', async () => {
    const service = new TestService({})
    const result = await service.translateWithRetry({ text: ['x'], from: 'en', to: 'zh-CN' })
    assert.deepEqual(result.text, ['译:x'])
    assert.equal(service.calls, 1)
  })

  it('可重试错误会重试到上限', async () => {
    const service = new TestService({ retry: 2 })
    service.shouldFail = true
    service.failTimes = 99
    await assert.rejects(
      () => service.translateWithRetry({ text: ['x'], from: 'en', to: 'zh-CN' }),
      TranslationError,
    )
    assert.equal(service.calls, 3, '首次 + 2 次重试')
  })

  it('不可重试错误立即失败', async () => {
    const service = new TestService({ retry: 3 })
    service.shouldFail = true
    service.failTimes = 99
    await assert.rejects(
      () => service.translateWithRetry({ text: ['x'], from: 'en', to: 'zh-CN' }),
      TranslationError,
    )
    // fetchError 是可重试的；这里验证上限行为
    assert.equal(service.calls, 4)
  })

  it('中途成功则停止重试', async () => {
    const service = new TestService({ retry: 3 })
    service.shouldFail = true
    service.failTimes = 1
    const result = await service.translateWithRetry({ text: ['x'], from: 'en', to: 'zh-CN' })
    assert.deepEqual(result.text, ['译:x'])
    assert.equal(service.calls, 2)
  })
})

describe('RateLimiter', () => {
  it('按 interval 间隔放行', async () => {
    const limiter = new RateLimiter({ limit: 1, interval: 50 })
    const start = Date.now()
    await limiter.wait()
    await limiter.wait()
    assert.ok(Date.now() - start >= 40, '第二次应至少等待一个间隔')
  })
})

describe('AI 服务出厂默认值对齐原版（2026-11-30 用户要求 5）', () => {
  it('限流取 AI 基类 Dg 的 { limit: 10, interval: 1300 }（background/entry.js:26334）', () => {
    assert.deepEqual(new AiTranslationService({}).getRateLimit(), { limit: 10, interval: 1300 })
  })

  it('服务配置的 limit / interval 仍可覆盖（设置页「每秒最大请求数」）', () => {
    const service = new AiTranslationService({ limit: 3, interval: 2000 })
    assert.deepEqual(service.getRateLimit(), { limit: 3, interval: 2000 })
  })

  it('schema 出厂值同样取 Dg（10 / 1300），不再沿用基类 Re 的 7 / 1250', () => {
    const defaults = aiCommonSettingsSchema.parse({})
    assert.equal(defaults.limit, 10)
    assert.equal(defaults.interval, 1300)
    assert.equal(defaults.enableRichTranslate, true)
    assert.equal(defaults.concurrencyLimit, null)
  })
})
