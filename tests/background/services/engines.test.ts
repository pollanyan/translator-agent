/**
 * 三个免费引擎（Google / Bing / DeepL）的**请求形态与错误路径**单测。
 *
 * 此前 `tests/background/services/` 下只有 `ai-*.test.ts` / `base` / `protocol`
 * / `registry` / `resolver`，三个免费引擎**没有专项测试**（360 行代码无直接覆盖）。
 *
 * 这里只测「可观察的网络契约」——请求 URL / 方法 / 头 / 体，以及错误映射。
 * 证据见各服务文件头（`EP.js` / `k6.js` / `deepl` 默认配置）。
 */

import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it } from 'node:test'

import { BingTranslationService } from '../../../src/background/services/bing.ts'
import { DeeplTranslationService } from '../../../src/background/services/deepl.ts'
import { GoogleTranslationService } from '../../../src/background/services/google.ts'
import { TranslationError } from '../../../src/background/services/base.ts'

interface Captured {
  url: string
  method: string
  headers: Record<string, string>
  body: string
}

let captured: Captured[] = []
let responder: (req: Captured) => Response | Promise<Response> = () => json({})
const originalFetch = globalThis.fetch

function json(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function install(): void {
  captured = []
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const headers: Record<string, string> = {}
    const h = init?.headers
    if (h && typeof h === 'object' && !Array.isArray(h)) {
      for (const [k, v] of Object.entries(h as Record<string, string>)) headers[k.toLowerCase()] = v
    }
    const req: Captured = {
      url: String(typeof input === 'string' ? input : (input as URL).toString()),
      method: init?.method ?? 'GET',
      headers,
      body: String(init?.body ?? ''),
    }
    captured.push(req)
    return responder(req)
  }) as typeof fetch
}

beforeEach(() => install())
afterEach(() => {
  globalThis.fetch = originalFetch
})

describe('GoogleTranslationService（gtx 端点）', () => {
  it('POST 到 translate_a/t，带 client=gtx&dt=t&sl&tl 查询参数', async () => {
    responder = () => json([[['你好', 'Hello', null, null, 1]]])
    const svc = new GoogleTranslationService({})
    await svc.translateList({ text: ['Hello'], from: 'en', to: 'zh-CN' })
    assert.equal(captured.length, 1)
    const req = captured[0]
    assert.equal(req.method, 'POST')
    assert.ok(req.url.startsWith('https://translate.googleapis.com/translate_a/t?'))
    const qs = new URLSearchParams(req.url.split('?')[1])
    assert.equal(qs.get('client'), 'gtx')
    assert.equal(qs.get('dt'), 't')
    assert.equal(qs.get('sl'), 'en')
    assert.equal(qs.get('tl'), 'zh-CN')
    assert.equal(qs.get('format'), null, '非富文本不应带 format=html')
  })

  it('表单体为 q=<文本>（每段一条 q）', async () => {
    responder = () => json([[['A', 'one', null, null, 1]], [['B', 'two', null, null, 1]]])
    const svc = new GoogleTranslationService({})
    await svc.translateList({ text: ['one', 'two'], from: 'en', to: 'zh-CN' })
    const form = new URLSearchParams(captured[0].body)
    assert.deepEqual(form.getAll('q'), ['one', 'two'])
  })

  it('enableRichTranslate ⇒ 查询参数带 format=html', async () => {
    responder = () => json([[['x', 'x', null, null, 1]]])
    const svc = new GoogleTranslationService({ enableRichTranslate: true })
    await svc.translateList({ text: ['x'], from: 'en', to: 'zh-CN' })
    const qs = new URLSearchParams(captured[0].url.split('?')[1])
    assert.equal(qs.get('format'), 'html')
  })

  it('enableBrowserApi ⇒ 换端点、带 x-goog-api-key、体为两层数组', async () => {
    responder = () => json({ data: [['译文', 'src']] })
    const svc = new GoogleTranslationService({ enableBrowserApi: true })
    await svc.translateList({ text: ['Hi'], from: 'en', to: 'zh-CN' })
    const req = captured[0]
    assert.ok(req.url.startsWith('https://translate-pa.googleapis.com/v1/translateHtml'))
    assert.ok(req.headers['x-goog-api-key'], '浏览器 API 必须带 x-goog-api-key')
    assert.equal(req.headers['content-type'], 'application/json+protobuf')
    const body = JSON.parse(req.body)
    assert.ok(
      Array.isArray(body) && Array.isArray(body[0]) && Array.isArray(body[0][0]),
      '两层数组',
    )
    assert.equal(body[1], 'te_lib')
  })

  it('空文本列表 ⇒ 不发请求，原样返回空', async () => {
    const svc = new GoogleTranslationService({})
    const r = await svc.translateList({ text: [], from: 'en', to: 'zh-CN' })
    assert.deepEqual(r.text, [])
    assert.equal(captured.length, 0, '空输入不应发请求')
  })

  it('HTTP 500 ⇒ TranslationError(httpError) 且 retryable', async () => {
    responder = () => json({}, 500)
    const svc = new GoogleTranslationService({})
    await assert.rejects(
      () => svc.translateList({ text: ['x'], from: 'en', to: 'zh-CN' }),
      (err: unknown) => {
        assert.ok(err instanceof TranslationError, '应是 TranslationError')
        assert.equal(err.code, 'httpError')
        assert.equal(err.retryable, true, '5xx 应可重试')
        return true
      },
    )
  })

  it('HTTP 400 ⇒ retryable 为 false（4xx 不重试）', async () => {
    responder = () => json({}, 400)
    const svc = new GoogleTranslationService({})
    await assert.rejects(
      () => svc.translateList({ text: ['x'], from: 'en', to: 'zh-CN' }),
      (err: unknown) => {
        assert.ok(err instanceof TranslationError)
        assert.equal(err.retryable, false, '400 不应重试')
        return true
      },
    )
  })
})

describe('BingTranslationService（Edge 端点）', () => {
  it('POST 到 translate/translatetext，from/to 在查询参数里', async () => {
    responder = () => json([{ translations: [{ text: '你好' }] }])
    const svc = new BingTranslationService({})
    await svc.translateList({ text: ['Hello'], from: 'en', to: 'zh-CN' })
    const req = captured[0]
    assert.ok(req.url.startsWith('https://edge.microsoft.com/translate/translatetext'))
    const qs = new URLSearchParams(req.url.split('?')[1])
    assert.ok(qs.get('from'), 'from 必须有值')
    assert.ok(qs.get('to'), 'to 必须有值')
    assert.equal(qs.get('isEnterpriseClient'), 'false', '必须带 isEnterpriseClient=false')
    assert.equal(req.method, 'POST')
  })

  it('响应条数与请求一致时正常返回', async () => {
    responder = () => json([{ translations: [{ text: 'A' }] }, { translations: [{ text: 'B' }] }])
    const svc = new BingTranslationService({})
    const r = await svc.translateList({ text: ['one', 'two'], from: 'en', to: 'zh-CN' })
    assert.deepEqual(r.text, ['A', 'B'])
  })

  it('HTTP 429（限流）⇒ retryable', async () => {
    responder = () => json({}, 429)
    const svc = new BingTranslationService({})
    await assert.rejects(
      () => svc.translateList({ text: ['x'], from: 'en', to: 'zh-CN' }),
      (err: unknown) => {
        assert.ok(err instanceof TranslationError)
        assert.equal(err.retryable, true, '429 应可重试')
        return true
      },
    )
  })
})

describe('DeeplTranslationService', () => {
  it('POST 到 v2/translate，text 作为表单字段', async () => {
    responder = () => json({ translations: [{ text: '你好' }] })
    const svc = new DeeplTranslationService({})
    await svc.translateList({ text: ['Hello'], from: 'en', to: 'zh-CN' })
    const req = captured[0]
    assert.ok(req.url.startsWith('https://api-free.deepl.com/v2/translate'))
    assert.equal(req.method, 'POST')
    // DeepL 用 **JSON body**（不是表单）：{ text: [...], source_lang, target_lang }
    const body = JSON.parse(req.body) as {
      text: string[]
      source_lang: string
      target_lang: string
    }
    assert.deepEqual(body.text, ['Hello'])
    assert.equal(body.target_lang, 'ZH', 'target_lang 取主语言码大写')
    assert.equal(body.source_lang, 'EN', 'source_lang 取主语言码大写')
  })

  it('空文本列表 ⇒ 不发请求', async () => {
    const svc = new DeeplTranslationService({})
    await svc.translateList({ text: [], from: 'en', to: 'zh-CN' })
    assert.equal(captured.length, 0)
  })

  it('HTTP 456（配额用尽）⇒ TranslationError', async () => {
    responder = () => json({ message: 'quota exceeded' }, 456)
    const svc = new DeeplTranslationService({})
    await assert.rejects(
      () => svc.translateList({ text: ['x'], from: 'en', to: 'zh-CN' }),
      (err: unknown) => {
        assert.ok(err instanceof TranslationError)
        assert.equal(err.code, 'httpError')
        return true
      },
    )
  })
})

/**
 * 畸形 JSON 响应必须**可重试**（F-274）。
 *
 * 缺陷：5 个引擎都裸 `await response.json()` ⇒ 服务端返回截断 / 错误页 HTML 时
 * 抛 `SyntaxError`，而 `isRetryableError()` 只认 `TypeError`（fetch 网络错误）
 * ⇒ 该段落被归为 `unknown`、**不重试**。
 *
 * 但「服务端返回坏 JSON」正是最该重试的瞬时故障（CDN 截断、网关错误页）。
 * 原版 `Lr()` 按服务端错误处理 ⇒ 可重试。
 */
describe('畸形 JSON 响应（F-274）', () => {
  const engines = [
    ['Google', () => new GoogleTranslationService({})],
    ['Bing', () => new BingTranslationService({})],
    ['DeepL', () => new DeeplTranslationService({ apiKey: 'k' })],
  ] as const

  for (const [name, make] of engines) {
    it(`${name}：响应不是合法 JSON ⇒ TranslationError 且 retryable`, async () => {
      responder = () =>
        ({
          ok: true,
          status: 200,
          json: async () => {
            throw new SyntaxError('Unexpected token <')
          },
        }) as unknown as Response
      const svc = make()
      let caught: unknown
      try {
        await svc.translateList({ text: ['hi'], from: 'en', to: 'zh-CN' })
      } catch (error) {
        caught = error
      }
      assert.ok(caught, `${name} 应抛错`)
      assert.ok(
        caught instanceof TranslationError,
        `${name} 应抛 TranslationError，实为 ${String(caught)}`,
      )
      assert.equal((caught as TranslationError).retryable, true, `${name} 的坏 JSON 必须可重试`)
      assert.equal((caught as TranslationError).code, 'apiServerError')
    })
  }

  it('响应体为 HTML 错误页（网关故障）同样可重试', async () => {
    responder = () =>
      ({
        ok: false,
        status: 502,
        json: async () => {
          throw new SyntaxError('<html>502</html>')
        },
      }) as unknown as Response
    const svc = new GoogleTranslationService({})
    let caught: unknown
    try {
      await svc.translateList({ text: ['hi'], from: 'en', to: 'zh-CN' })
    } catch (error) {
      caught = error
    }
    assert.ok(caught instanceof TranslationError)
    assert.equal((caught as TranslationError).retryable, true)
  })
})
