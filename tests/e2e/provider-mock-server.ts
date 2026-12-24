/**
 * 用户验收测试用的「AI 提供商」本地 mock（2026-11-13）。
 *
 * 模仿一个 OpenAI 兼容的 DeepSeek 式服务：
 *   POST /v1/chat/completions → 鉴权（Bearer）+ 按段返回可断言的译文
 *   GET  /v1/models           → 模型列表（「获取可用模型」按钮用）
 *
 * 鉴权是**验收的一部分**：凭据注入断链时请求不带 `Authorization`，
 * mock 返回 401 ⇒ 译文渲染不出来 ⇒ 验收用例失败。这样测试测的是
 * 「用户配置的服务真的能完成翻译」，而不是「桩返回了桩期待的东西」。
 */

import { createServer, type Server } from 'node:http'

/** 分段响应拼接用的分隔符（与 src/shared/constants.ts 的 PARAGRAPH_SEPARATOR 一致）。 */
const SEP = '\n\n%%\n\n'
/** 验收专用密钥（测试里注入凭据时使用）。 */
export const ACCEPT_TOKEN = 'Bearer sk-accept-123'

/** 服务记录到的请求（供测试断言鉴权头与请求体）。 */
export interface MockRequest {
  path: string
  authorization: string | null
  origin: string | null
  body: unknown
}

export interface ProviderMockOptions {
  /**
   * 模拟「WAF 拒绝扩展来源」的网关：请求带 `Origin` 头就回 403。
   * 用于验收 DNR 请求头规则链路（`src/background/request-headers.ts`）。
   */
  rejectOrigin?: boolean
}

export async function startProviderMock(options: ProviderMockOptions = {}): Promise<{
  url: string
  requests: MockRequest[]
  rejected: MockRequest[]
  close: () => Promise<void>
}> {
  const requests: MockRequest[] = []
  const rejected: MockRequest[] = []

  const server: Server = createServer((req, res) => {
    const chunks: Buffer[] = []
    req.on('data', (chunk: Buffer) => chunks.push(chunk))
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8')
      const record: MockRequest = {
        path: req.url ?? '/',
        authorization: req.headers.authorization ?? null,
        origin: req.headers.origin ?? null,
        body: raw ? JSON.parse(raw) : null,
      }
      requests.push(record)

      // 网关 WAF 口径：带 Origin（扩展来源）的请求一律 403 —— 只有 DNR
      // 规则移除了 Origin 才能通过。
      if (options.rejectOrigin && req.headers.origin) {
        rejected.push(record)
        res.writeHead(403, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: { message: `origin rejected: ${req.headers.origin}` } }))
        return
      }

      if (req.method === 'GET' && record.path.endsWith('/models')) {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ data: [{ id: 'acme-large' }, { id: 'acme-mini' }] }))
        return
      }

      if (req.method === 'POST' && record.path.endsWith('/chat/completions')) {
        // 鉴权失败：401（扩展的凭据注入断链会在这里现形）
        if (record.authorization !== ACCEPT_TOKEN) {
          res.writeHead(401, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: { message: 'invalid api key' } }))
          return
        }
        const body = record.body as { messages?: { role: string; content: string }[] }
        const user = body.messages?.find((m) => m.role === 'user')?.content ?? ''
        const match = /^Translate to .+ \(output translation only\):\n\n([\s\S]*)$/.exec(user)
        const segments = (match?.[1] ?? user).split(SEP)
        const translated = segments.map((_, index) => `验收译文${index + 1}`).join(SEP)
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({
            choices: [{ message: { role: 'assistant', content: translated } }],
          }),
        )
        return
      }

      res.writeHead(404).end('not found')
    })
  })

  await new Promise<void>((resolvePromise) => {
    server.listen(0, '127.0.0.1', resolvePromise)
  })
  const address = server.address()
  const port = typeof address === 'object' && address ? address.port : 0

  return {
    url: `http://127.0.0.1:${port}`,
    requests,
    rejected,
    close: () =>
      new Promise<void>((resolvePromise) => {
        server.close(() => resolvePromise())
      }),
  }
}
