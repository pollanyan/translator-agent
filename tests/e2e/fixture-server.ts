/**
 * E2E 用的本地静态服务器。
 *
 * 为什么不直接用 `file://`：
 * Chrome/Edge 出于安全默认**不允许扩展注入 file:// 页面**
 * （需用户在扩展详情页手动开启「允许访问文件网址」）。
 * 而 `<all_urls>` 覆盖 http://，所以本地起一个 HTTP 服务器最可靠。
 *
 * 只服务 `tests/comparison/fixtures/` 目录，且只读、只绑定 127.0.0.1。
 */

import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { extname, join, normalize, resolve, sep } from 'node:path'

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.txt': 'text/plain; charset=utf-8',
}

/** 启动本地夹具服务器。 */
export async function startFixtureServer(
  fixtureDir: string,
): Promise<{ url: string; close: () => Promise<void> }> {
  const root = resolve(fixtureDir)

  const server: Server = createServer((req, res) => {
    const requested = decodeURIComponent((req.url ?? '/').split('?')[0])
    const relative = requested === '/' ? 'article.html' : requested.replace(/^\/+/, '')
    // 防目录穿越
    const target = resolve(join(root, normalize(relative)))
    if (!target.startsWith(root + sep) && target !== root) {
      res.writeHead(403).end('forbidden')
      return
    }
    if (!existsSync(target) || !statSync(target).isFile()) {
      res.writeHead(404).end('not found')
      return
    }
    res.writeHead(200, {
      'Content-Type': MIME[extname(target)] ?? 'application/octet-stream',
      'Cache-Control': 'no-store',
    })
    createReadStream(target).pipe(res)
  })

  await new Promise<void>((resolvePromise) => {
    server.listen(0, '127.0.0.1', resolvePromise)
  })

  const address = server.address()
  const port = typeof address === 'object' && address ? address.port : 0

  return {
    url: `http://127.0.0.1:${port}`,
    close: () =>
      new Promise<void>((resolvePromise) => {
        server.close(() => resolvePromise())
      }),
  }
}
