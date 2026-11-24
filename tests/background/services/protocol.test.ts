/**
 * 翻译服务的**协议契约**测试。
 *
 * 口径：docs/delivery/DESIGN.md §4.2（Google）、§4.3（Bing）。
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/EP.js（Google 的 `fetchWithoutToken`）、
 *       recovery-v1.34.4-unpack/wakaru-unpack/content_main/k6.js（Bing 的 `PBe` 端点）。
 *
 * **为什么要有这层测试**：请求体形状、content-type、响应形状这几处细节，
 * 只看端点与密钥是推不出来的 —— 之前就是这里写错，只有联网对比才发现
 * （Google 整轮 0 译文）。断言请求的 URL / 头 / 体，比对端点更容易守住。
 */

import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'

import { BingTranslationService } from '../../../src/background/services/bing.ts'
import {
  GOOGLE_PUBLIC_KEY,
  GoogleTranslationService,
} from '../../../src/background/services/google.ts'

interface CapturedRequest {
  url: string
  method?: string
  headers: Record<string, string>
  body: string
}

const originalFetch = globalThis.fetch
const captured: CapturedRequest[] = []

/** 装一个记录请求、返回固定响应的 fetch。 */
function mockFetch(payload: unknown, status = 200): void {
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    const headers: Record<string, string> = {}
    for (const [key, value] of Object.entries((init?.headers ?? {}) as Record<string, string>)) {
      headers[key.toLowerCase()] = value
    }
    captured.push({
      url: String(url),
      method: init?.method,
      headers,
      body: String(init?.body ?? ''),
    })
    return new Response(JSON.stringify(payload), {
      status,
      headers: { 'content-type': 'application/json' },
    })
  }) as typeof fetch
}

afterEach(() => {
  globalThis.fetch = originalFetch
  captured.length = 0
})

describe('Google 免费引擎协议（EP.js）', () => {
  it('浏览器 API：URL、content-type、api-key 与两层请求体', async () => {
    mockFetch([['你好']])
    const service = new GoogleTranslationService({ enableBrowserApi: true })
    const result = await service.translateList({
      text: ['Hello'],
      from: 'en',
      to: 'zh-CN',
    })
    const request = captured[0]
    assert.equal(request.url, 'https://translate-pa.googleapis.com/v1/translateHtml')
    assert.equal(request.method, 'POST')
    assert.equal(request.headers['content-type'], 'application/json+protobuf')
    // 公开密钥取自实现侧（与原版内置的同一个），测试里不重复写字面量
    assert.equal(request.headers['x-goog-api-key'], GOOGLE_PUBLIC_KEY)
    // 原版：`[[[...q], sl, tl], "te_lib"]` —— **两层**
    assert.deepEqual(JSON.parse(request.body), [[['Hello'], 'en', 'zh-CN'], 'te_lib'])
    assert.deepEqual(result.text, ['你好'])
  })

  it('gtx 端点：查询参数 + 表单体', async () => {
    mockFetch(['你好世界'])
    const service = new GoogleTranslationService({ enableBrowserApi: false })
    const result = await service.translateList({
      text: ['Hello world'],
      from: 'en',
      to: 'zh-CN',
    })
    const request = captured[0]
    assert.match(request.url, /^https:\/\/translate\.googleapis\.com\/translate_a\/t\?/)
    assert.match(request.url, /client=gtx/)
    assert.match(request.url, /dt=t/)
    assert.match(request.url, /sl=en/)
    assert.match(request.url, /tl=zh-CN/)
    assert.equal(request.headers['content-type'], 'application/x-www-form-urlencoded')
    // 每段一个 q 参数
    assert.equal(request.body, 'q=Hello+world')
    // gtx 的响应是**扁平字符串数组**
    assert.deepEqual(result.text, ['你好世界'])
  })

  it('gtx 富文本：加 format=html', async () => {
    mockFetch(['<p>你好</p>'])
    const service = new GoogleTranslationService({
      enableBrowserApi: false,
      enableRichTranslate: true,
    })
    await service.translateList({ text: ['<p>Hello</p>'], from: 'en', to: 'zh-CN' })
    assert.match(captured[0].url, /format=html/)
  })

  it('浏览器 API：一批多段时响应是一个内层数组装全部译文', async () => {
    // 实测响应形态：`[["译文1","译文2"]]` —— 不是每段一个数组
    mockFetch([['你好，1', '你好，2']])
    const service = new GoogleTranslationService({ enableBrowserApi: true })
    const result = await service.translateList({
      text: ['Hello 1', 'Hello 2'],
      from: 'en',
      to: 'zh-CN',
    })
    assert.deepEqual(result.text, ['你好，1', '你好，2'])
  })

  it('响应解析：浏览器 API 的嵌套与 gtx 的扁平数组都能解出译文', async () => {
    mockFetch([['你好']])
    const browser = new GoogleTranslationService({ enableBrowserApi: true })
    const browserResult = await browser.translateList({
      text: ['Hello'],
      from: 'en',
      to: 'zh-CN',
    })
    assert.deepEqual(browserResult.text, ['你好'])

    captured.length = 0
    mockFetch(['你好', '再见'])
    const gtx = new GoogleTranslationService({ enableBrowserApi: false })
    const gtxResult = await gtx.translateList({
      text: ['Hello', 'Goodbye'],
      from: 'en',
      to: 'zh-CN',
    })
    assert.deepEqual(gtxResult.text, ['你好', '再见'])
  })
})

describe('Bing 免费引擎协议（k6.js）', () => {
  it('URL、参数与纯文本数组请求体', async () => {
    mockFetch([{ translations: [{ text: '你好，世界' }] }])
    const service = new BingTranslationService({})
    const result = await service.translateList({
      text: ['Hello world'],
      from: 'en',
      to: 'zh-CN',
    })
    const request = captured[0]
    assert.match(request.url, /^https:\/\/edge\.microsoft\.com\/translate\/translatetext\?/)
    assert.match(request.url, /from=en/)
    // 目标语言走 Bing 的语言表（证据：I6.js:25-355 的 `UBe`）：zh-CN → zh-Hans
    assert.match(request.url, /to=zh-Hans/)
    assert.equal(request.method, 'POST')
    assert.deepEqual(JSON.parse(request.body), ['Hello world'])
    assert.deepEqual(result.text, ['你好，世界'])
  })

  it('目标语言按 Bing 的语言表转换（zh-TW → zh-Hant）', async () => {
    mockFetch([{ translations: [{ text: '你好' }] }])
    const service = new BingTranslationService({})
    await service.translateList({ text: ['Hello world'], from: 'en', to: 'zh-TW' })
    assert.match(captured[0].url, /to=zh-Hant/)
  })

  it('条数与请求不一致时判为无效响应', async () => {
    mockFetch([{ translations: [{ text: '你好' }] }])
    const service = new BingTranslationService({})
    await assert.rejects(
      service.translateList({ text: ['a', 'b'], from: 'en', to: 'zh-CN' }),
      /bingInvalidResponse|translate/i,
    )
  })
})

describe('翻译请求超时（原版 qn.js:91-93 的 requestTimeout）', () => {
  it('引擎挂起时按超时中断，而不是永远挂住', async () => {
    // fetch 永不 resolve —— 复刻 2026-11-01 实测的卡死场景
    // （Chrome P4 仅译文×Bing 采集卡住 > 30 分钟）。
    globalThis.fetch = (async (_url: string, init?: RequestInit) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('aborted', 'AbortError'))
        })
      })) as typeof fetch

    const service = new GoogleTranslationService({ requestTimeout: 120 })
    await assert.rejects(
      service.translateList({ text: ['Hello world'], from: 'en', to: 'zh-CN' }),
      /NETWORK_ERROR|timeout|aborted/i,
    )
  })

  it('超时信号会被释放（不会留下悬挂的定时器）', async () => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify([['你好']]), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })) as typeof fetch

    const service = new GoogleTranslationService({ requestTimeout: 60_000 })
    const result = await service.translateList({
      text: ['Hello world'],
      from: 'en',
      to: 'zh-CN',
    })
    assert.deepEqual(result.text, ['你好'])
  })
})

/**
 * 源语言码的映射口径。
 *
 * 证据：
 * - Google：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/DP.js:505`
 *   `let o = e.langMap.get(from) || "auto";`（源语言未登记 ⇒ `auto`）
 *   与 `:506` `let a = e.langMap.get(to) || to;`（**目标**语言未登记 ⇒ 原样透传）。
 * - Bing：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/I6.js:396`
 *   `let o = HP.get(from) ?? "";` + `:399` `if (o && o !== "auto") s.searchParams.set("from", o);`
 *   （源语言未登记 ⇒ 空串 ⇒ **不写 `from` 参数**）。
 */
describe('源语言码的映射口径（DP.js:505 / I6.js:396）', () => {
  it('Google：源语言未登记 ⇒ auto（原版 `langMap.get(from) || "auto"`）', async () => {
    mockFetch([['你好']])
    const service = new GoogleTranslationService({ enableBrowserApi: true })
    await service.translateList({ text: ['Hello'], from: 'zh-SG', to: 'zh-CN' })
    assert.deepEqual(JSON.parse(captured[0].body), [[['Hello'], 'auto', 'zh-CN'], 'te_lib'])
  })

  it('Google：源语言按语言表映射（zh-HK ⇒ zh-TW）', async () => {
    mockFetch([['你好']])
    const service = new GoogleTranslationService({ enableBrowserApi: true })
    await service.translateList({ text: ['Hello'], from: 'zh-HK', to: 'en' })
    assert.deepEqual(JSON.parse(captured[0].body), [[['Hello'], 'zh-TW', 'en'], 'te_lib'])
  })

  it('Google：fil ⇒ tl（v1.34.4 `lre` 补齐项，原版 DP.js:19）', async () => {
    mockFetch([['你好']])
    const service = new GoogleTranslationService({ enableBrowserApi: true })
    await service.translateList({ text: ['Kumusta'], from: 'fil', to: 'zh-CN' })
    assert.deepEqual(JSON.parse(captured[0].body), [[['Kumusta'], 'tl', 'zh-CN'], 'te_lib'])
  })

  it('Google：目标语言未登记 ⇒ 原样透传（原版 `langMap.get(to) || to`）', async () => {
    mockFetch([['你好']])
    const service = new GoogleTranslationService({ enableBrowserApi: true })
    await service.translateList({ text: ['Hello'], from: 'en', to: 'xx-YY' })
    assert.deepEqual(JSON.parse(captured[0].body), [[['Hello'], 'en', 'xx-YY'], 'te_lib'])
  })

  it('Bing：源语言未登记 ⇒ 不写 from 参数（原版 `HP.get(from) ?? ""`）', async () => {
    mockFetch([{ translations: [{ text: '你好' }] }])
    const service = new BingTranslationService({})
    await service.translateList({ text: ['Hello world'], from: 'xx-YY', to: 'zh-CN' })
    assert.doesNotMatch(captured[0].url, /[?&]from=/)
  })

  it('Bing：源语言为 auto ⇒ 不写 from 参数（原版 `o !== "auto"`）', async () => {
    mockFetch([{ translations: [{ text: '你好' }] }])
    const service = new BingTranslationService({})
    await service.translateList({ text: ['Hello world'], from: 'auto', to: 'zh-CN' })
    assert.doesNotMatch(captured[0].url, /[?&]from=/)
  })

  it('Bing：源语言登记 ⇒ 写 from 参数（原版 `s.searchParams.set("from", o)`）', async () => {
    mockFetch([{ translations: [{ text: '你好' }] }])
    const service = new BingTranslationService({})
    await service.translateList({ text: ['Hello world'], from: 'zh-HK', to: 'zh-CN' })
    assert.match(captured[0].url, /from=zh-Hant/)
  })
})
