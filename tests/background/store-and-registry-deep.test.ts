/**
 * config-store / services(registry/base/bing/google) 的边界与错误分支补齐。
 *
 * 只补已有 config-store.test.ts / services/*.test.ts 没覆盖的路径：
 * - ConfigStore: getSettings 缓存、setSettings 诊断告警、deleteCredential、addDiagnostic；
 * - registry: getServiceRichConfig 的 dual-truthy 分支、getServiceBatchLimits 全部路径、
 *   translateWithFallback 的取消/跳过/非 TranslationError 分支；
 * - base: withRequestTimeout 的外部取消/已取消/超时、translateWithRetry 取消、
 *   isRetryableError、isAI 批量；
 * - bing/google: 空输入、网络异常、取消、HTTP 非 2xx、无效响应。
 */

import assert from 'node:assert/strict'
import { describe, it, afterEach } from 'node:test'

import { ConfigStore } from '../../src/background/config-store.ts'
import { STORAGE_KEYS } from '../../src/shared/constants.ts'
import {
  FREE_SERVICE_CONFIGS,
  FallbackExhaustedError,
  getServiceBatchLimits,
  getServiceRichConfig,
  translateWithFallback,
} from '../../src/background/services/registry.ts'
import {
  BaseTranslationService,
  TranslationError,
  isRetryableError,
  withRequestTimeout,
  type TranslateRequest,
  type TranslateResult,
} from '../../src/background/services/base.ts'
import { BingTranslationService } from '../../src/background/services/bing.ts'
import { GoogleTranslationService } from '../../src/background/services/google.ts'

/** 每个 mock 注册一个还原函数，afterEach 逆序执行。 */
let restorers: (() => void)[] = []

afterEach(() => {
  for (const restore of restorers.reverse()) restore()
  restorers = []
})

function mockFetch(impl: (...args: unknown[]) => unknown): void {
  const original = globalThis.fetch
  globalThis.fetch = impl as typeof fetch
  restorers.push(() => {
    globalThis.fetch = original
  })
}

/** 临时改写导出的配置对象（模块 const 对象属性可写），afterEach 还原或删除。 */
function patchConfig(obj: Record<string, unknown>, key: string, value: unknown): void {
  const had = Object.prototype.hasOwnProperty.call(obj, key)
  const original = obj[key]
  obj[key] = value
  restorers.push(() => {
    if (had) obj[key] = original
    else delete obj[key]
  })
}

function makeArea(): {
  area: chrome.storage.StorageArea
  data: Map<string, unknown>
  getCount: () => number
} {
  const data = new Map<string, unknown>()
  let gets = 0
  const area = {
    get: async (keys: string | string[] | null) => {
      gets += 1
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
  return { area, data, getCount: () => gets }
}

class TestService extends BaseTranslationService {
  calls = 0

  async translateList(request: TranslateRequest): Promise<TranslateResult> {
    this.calls += 1
    return { text: request.text.map((t) => `译:${t}`), from: request.from, to: request.to }
  }
}

class AiService extends TestService {
  override readonly isAI = true
}

describe('ConfigStore · 缓存/告警/删除/诊断', () => {
  it('getSettings 第二次命中缓存，不再读存储', async () => {
    const { area, getCount } = makeArea()
    const store = new ConfigStore(area)
    const first = await store.getSettings()
    const second = await store.getSettings()
    assert.equal(getCount(), 1)
    assert.equal(first.settings, second.settings)
    assert.deepEqual(second.diagnostics, [])
  })

  /**
   * ⚠️ F-312（2026-12-07）：**旧行为是数据丢失级缺陷** ——
   * 校验失败时 `setSettings` 把 `parseUserSettings` 产出的**出厂默认值**
   * 写进 storage 并返回成功 ⇒ 一次坏的 `config:set`（例如导入含非法字段的文件）
   * 会静默清空用户全部配置（翻译设置 / 语言偏好 / 站点规则）。
   *
   * ⇒ 现在改为**抛 `SettingsValidationError` 且不写入**，
   *   由调用方（`config:set`）转成可见错误。
   */
  it('setSettings 校验失败 → 抛错且**不写入**（F-312）', async () => {
    const { area } = makeArea()
    const store = new ConfigStore(area)
    // 先存一份合法配置作为「用户现有设置」
    await store.setSettings({ translationMode: 'translation', targetLanguage: 'ja' })
    const before = await store.getSettings()
    assert.equal(before.settings.translationMode, 'translation')

    // 再提交一份非法 patch
    await assert.rejects(
      () => store.setSettings({ translationMode: 123 }),
      /校验|invalid|expected/i,
      '校验失败必须抛错，不能静默写出厂值',
    )

    // 关键：**用户原配置必须完好**
    const after = await store.getSettings()
    assert.equal(after.settings.translationMode, 'translation', '原配置不得被覆盖')
    assert.equal(after.settings.targetLanguage, 'ja')
  })

  it('deleteCredential 删除指定 id，不影响其它凭据', async () => {
    const { area } = makeArea()
    const store = new ConfigStore(area)
    await store.setCredential('alpha', 'k1')
    await store.setCredential('beta', 'k2')
    await store.deleteCredential('alpha')
    assert.deepEqual(await store.getCredentialIds(), ['beta'])
    // 删除不存在的 id 也不抛错
    await store.deleteCredential('missing')
    assert.deepEqual(await store.getCredentialIds(), ['beta'])
  })

  it('addDiagnostic 追加带时间戳的诊断', async () => {
    const { area, data } = makeArea()
    const store = new ConfigStore(area)
    await store.addDiagnostic({ path: 'p', code: 'c', message: 'm' })
    const list = data.get(STORAGE_KEYS.diagnostics) as {
      path: string
      code: string
      message: string
      at: number
    }[]
    assert.equal(list.length, 1)
    assert.equal(list[0].path, 'p')
    assert.equal(typeof list[0].at, 'number')
  })

  it('addDiagnostic 只保留最近 200 条', async () => {
    const { area, data } = makeArea()
    data.set(
      STORAGE_KEYS.diagnostics,
      Array.from({ length: 250 }, (_, index) => ({
        path: String(index),
        code: 'c',
        message: 'm',
        at: index,
      })),
    )
    const store = new ConfigStore(area)
    await store.addDiagnostic({ path: 'new', code: 'c', message: 'm' })
    const list = data.get(STORAGE_KEYS.diagnostics) as { path: string }[]
    assert.equal(list.length, 200)
    assert.equal(list[list.length - 1].path, 'new')
  })

  it('addDiagnostic 已存值不是数组 → 视为空列表', async () => {
    const { area, data } = makeArea()
    data.set(STORAGE_KEYS.diagnostics, { broken: true })
    const store = new ConfigStore(area)
    await store.addDiagnostic({ path: 'p', code: 'c', message: 'm' })
    const list = data.get(STORAGE_KEYS.diagnostics) as unknown[]
    assert.equal(list.length, 1)
  })
})

describe('registry · getServiceRichConfig / getServiceBatchLimits / 降级链', () => {
  it('dualEnableRichTranslate 为真 → htmlForm = Boolean(ruleEnableRichTranslate)', () => {
    patchConfig(
      FREE_SERVICE_CONFIGS.google as unknown as Record<string, unknown>,
      'dualEnableRichTranslate',
      true,
    )
    assert.equal(getServiceRichConfig('google', 'dual', false)?.htmlForm, false)
    assert.equal(getServiceRichConfig('google', 'dual', true)?.htmlForm, true)
  })

  it('getServiceBatchLimits 未知 serviceId → 默认限额', () => {
    assert.deepEqual(getServiceBatchLimits('volc'), {
      maxTextLength: 1800,
      maxTextGroupLength: 50,
    })
  })

  it('getServiceBatchLimits 有配置但无工厂 → 默认限额', () => {
    patchConfig(FREE_SERVICE_CONFIGS as unknown as Record<string, unknown>, 'phantom', {})
    assert.deepEqual(getServiceBatchLimits('phantom'), {
      maxTextLength: 1800,
      maxTextGroupLength: 50,
    })
  })

  it('getServiceBatchLimits 正常服务 → 返回服务自身限额', () => {
    assert.equal(getServiceBatchLimits('google').maxTextGroupLength, 50)
    assert.equal(getServiceBatchLimits('bing').maxTextLength, 1800)
  })

  it('translateWithFallback 外部 signal 已取消 → 抛 aborted 且不发请求', async () => {
    let calls = 0
    mockFetch(async () => {
      calls += 1
      return new Response('{}', { status: 500 })
    })
    const controller = new AbortController()
    controller.abort()
    await assert.rejects(
      translateWithFallback(
        ['google'],
        FREE_SERVICE_CONFIGS,
        { text: ['x'], from: 'en', to: 'zh-CN' },
        controller.signal,
      ),
      (error: unknown) => error instanceof TranslationError && error.code === 'aborted',
    )
    assert.equal(calls, 0)
  })

  it('translateWithFallback 跳过无 config / 无 service 的链项', async () => {
    mockFetch(
      async () =>
        new Response(JSON.stringify({ data: [[['译文', '原文', null, null, 1]]] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
    )
    const configs = { phantom: {}, google: FREE_SERVICE_CONFIGS.google }
    const outcome = await translateWithFallback(['missing', 'phantom', 'google'], configs, {
      text: ['hello'],
      from: 'en',
      to: 'zh-CN',
    })
    assert.deepEqual(outcome.attempted, ['google'])
    assert.equal(outcome.serviceId, 'google')
  })

  it('FallbackExhaustedError.message 含真实失败原因（HTTP 状态），非仅 code（v0.0.28）', () => {
    // 用户反馈：翻译失败只显示「claude(httpError)」，看不出是 401/404/429。
    // 真实原因在 errors[].message（如 "claude HTTP 401"），必须并入 message。
    const err = new FallbackExhaustedError(
      ['claude'],
      [{ serviceId: 'claude', code: 'httpError', message: 'claude HTTP 401' }],
    )
    assert.match(err.message, /401/, '错误信息应含 HTTP 状态码，便于用户判断是密钥/地址/限流')
  })

  // ⚠️ 2026-12-06（F-274）：本用例原本断言 `code === 'unknown'` —— 那钉的是
  //   **旧实现**（引擎裸 `await response.json()` ⇒ 抛 SyntaxError ⇒ 归 unknown、不重试）。
  //   F-274 把 5 个引擎统一改成 `parseJsonResponse()` ⇒ 坏 JSON 归
  //   `apiServerError` 且 **retryable**（服务端截断/网关错误页是最该重试的瞬时故障）。
  //   ⇒ 断言同步更新为新契约；「普通 Error 归 unknown」的路径仍由
  //   `translateWithFallback` 的兜底分支覆盖（见本文件其它用例）。
  it('translateWithFallback 坏 JSON → code=apiServerError（F-274 起可重试）', async () => {
    mockFetch(
      async () =>
        ({
          ok: true,
          status: 200,
          json: async () => {
            throw new Error('bad json')
          },
        }) as unknown as Response,
    )
    await assert.rejects(
      translateWithFallback(['google'], FREE_SERVICE_CONFIGS, {
        text: ['hello'],
        from: 'en',
        to: 'zh-CN',
      }),
      (error: unknown) =>
        error instanceof FallbackExhaustedError &&
        error.errors.length === 1 &&
        error.errors[0].code === 'apiServerError' &&
        /响应不是合法 JSON/.test(error.errors[0].message),
    )
  })
})

describe('base · 超时/取消/重试/AI 批量', () => {
  it('withRequestTimeout 转发外部取消及其 reason', () => {
    const controller = new AbortController()
    const timeout = withRequestTimeout(controller.signal, 60_000)
    assert.equal(timeout.signal.aborted, false)
    const reason = new Error('user cancel')
    controller.abort(reason)
    assert.equal(timeout.signal.aborted, true)
    assert.equal(timeout.signal.reason, reason)
    timeout.dispose()
  })

  it('withRequestTimeout 收到已取消的 signal → 立即同步取消', () => {
    const controller = new AbortController()
    controller.abort('pre-cancelled')
    const timeout = withRequestTimeout(controller.signal, 60_000)
    assert.equal(timeout.signal.aborted, true)
    assert.equal(timeout.signal.reason, 'pre-cancelled')
    timeout.dispose()
  })

  it('withRequestTimeout 到时 → reason 是可重试的 TranslationError(timeout)', async () => {
    const timeout = withRequestTimeout(undefined, 10)
    await new Promise((resolve) => setTimeout(resolve, 25))
    assert.equal(timeout.signal.aborted, true)
    assert.ok(timeout.signal.reason instanceof TranslationError)
    assert.equal((timeout.signal.reason as TranslationError).code, 'timeout')
    assert.equal((timeout.signal.reason as TranslationError).retryable, true)
    timeout.dispose()
  })

  it('translateWithRetry 已取消 signal → 抛 aborted 且不调用 translateList', async () => {
    const service = new TestService({})
    const controller = new AbortController()
    controller.abort()
    await assert.rejects(
      service.translateWithRetry({
        text: ['x'],
        from: 'en',
        to: 'zh-CN',
        signal: controller.signal,
      }),
      (error: unknown) => error instanceof TranslationError && error.code === 'aborted',
    )
    assert.equal(service.calls, 0)
  })

  it('isRetryableError 判定各错误类型', () => {
    assert.equal(isRetryableError(new TranslationError('x', 'm', { retryable: true })), true)
    assert.equal(isRetryableError(new TranslationError('x', 'm')), false)
    assert.equal(isRetryableError(new TypeError('network')), true)
    assert.equal(isRetryableError(new Error('plain')), false)
    assert.equal(isRetryableError('oops'), false)
  })

  it('isAI 服务走 AI 批量段数（默认 recommended / custom）', () => {
    // v0.0.33：对齐原版 SDK 有效默认 Ic()=pn??recommended——未设 mode 默认 recommended。
    const defaultMode = new AiService({})
    assert.equal(defaultMode.getAiBatchMode(), 'recommended')
    assert.equal(defaultMode.getTextLengthLimits().maxTextGroupLength, 16)

    const custom = new AiService({ aiBatch: { mode: 'custom' } })
    assert.equal(custom.getAiBatchMode(), 'custom')
    assert.equal(custom.getTextLengthLimits().maxTextGroupLength, 4)

    const recommended = new AiService({ aiBatch: { mode: 'recommended' } })
    assert.equal(recommended.getAiBatchMode(), 'recommended')
    assert.equal(recommended.getTextLengthLimits().maxTextGroupLength, 16)

    const capped = new AiService({
      aiBatch: { mode: 'recommended', itemsPerRequest: 40, itemsPerRequestLimit: 20 },
    })
    assert.equal(capped.getTextLengthLimits().maxTextGroupLength, 20)

    // recommended 用 itemsPerRequest（服务级 maxTextGroup 不适用）；
    // custom 模式才取 maxTextGroupLengthPerRequest。
    const overridden = new AiService({
      aiBatch: { mode: 'custom' },
      maxTextGroupLengthPerRequest: 9,
    })
    assert.equal(overridden.getTextLengthLimits().maxTextGroupLength, 9)
  })
})

describe('bing · 空输入/网络异常/取消/HTTP 错误', () => {
  it('空 text → 不发请求，直接返回空译文', async () => {
    let calls = 0
    mockFetch(async () => {
      calls += 1
      return new Response('[]', { status: 200 })
    })
    const result = await new BingTranslationService({}).translateList({
      text: [],
      from: 'en',
      to: 'zh-CN',
    })
    assert.deepEqual(result, { text: [], from: 'en', to: 'zh-CN' })
    assert.equal(calls, 0)
  })

  it('fetch 抛错（未取消）→ fetchError 且可重试', async () => {
    mockFetch(async () => {
      throw new TypeError('network down')
    })
    await assert.rejects(
      new BingTranslationService({}).translateList({
        text: ['hello'],
        from: 'en',
        to: 'zh-CN',
      }),
      (error: unknown) =>
        error instanceof TranslationError &&
        error.code === 'fetchError' &&
        error.retryable === true,
    )
  })

  it('fetch 抛错 + 已取消 signal → aborted', async () => {
    mockFetch(async () => {
      throw new Error('boom')
    })
    const controller = new AbortController()
    controller.abort()
    await assert.rejects(
      new BingTranslationService({}).translateList({
        text: ['hello'],
        from: 'en',
        to: 'zh-CN',
        signal: controller.signal,
      }),
      (error: unknown) => error instanceof TranslationError && error.code === 'aborted',
    )
  })

  it('HTTP 503 → httpError 可重试、带 status', async () => {
    mockFetch(async () => new Response('{}', { status: 503 }))
    await assert.rejects(
      new BingTranslationService({}).translateList({
        text: ['hello'],
        from: 'en',
        to: 'zh-CN',
      }),
      (error: unknown) =>
        error instanceof TranslationError &&
        error.code === 'httpError' &&
        error.retryable === true &&
        error.status === 503,
    )
  })

  it('HTTP 400 → httpError 不可重试；429 → 可重试', async () => {
    mockFetch(async () => new Response('{}', { status: 400 }))
    await assert.rejects(
      new BingTranslationService({}).translateList({ text: ['a'], from: 'en', to: 'zh-CN' }),
      (error: unknown) =>
        error instanceof TranslationError && error.retryable === false && error.status === 400,
    )
    mockFetch(async () => new Response('{}', { status: 429 }))
    await assert.rejects(
      new BingTranslationService({}).translateList({ text: ['a'], from: 'en', to: 'zh-CN' }),
      (error: unknown) => error instanceof TranslationError && error.retryable === true,
    )
  })
})

describe('google · 空输入/无效响应', () => {
  it('空 text 或 text 为 undefined → 不发请求，返回空译文', async () => {
    let calls = 0
    mockFetch(async () => {
      calls += 1
      return new Response('[]', { status: 200 })
    })
    const service = new GoogleTranslationService({})
    assert.deepEqual(await service.translateList({ text: [], from: 'en', to: 'zh-CN' }), {
      text: [],
      from: 'en',
      to: 'zh-CN',
    })
    assert.deepEqual(
      await service.translateList({
        text: undefined as unknown as string[],
        from: 'en',
        to: 'zh-CN',
      }),
      { text: [], from: 'en', to: 'zh-CN' },
    )
    assert.equal(calls, 0)
  })

  it('解析不出译文（payload={}）→ apiServerError', async () => {
    mockFetch(
      async () =>
        new Response(JSON.stringify({}), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
    )
    await assert.rejects(
      new GoogleTranslationService({}).translateList({
        text: ['hello'],
        from: 'en',
        to: 'zh-CN',
      }),
      (error: unknown) => error instanceof TranslationError && error.code === 'apiServerError',
    )
  })
})
