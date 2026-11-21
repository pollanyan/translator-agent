/**
 * workbuddy 三语页 1:1 fixture（2026-11-21，供换 Agent 接手用）。
 *
 * 用途：把用户真实页面（中/英/阿三语、正文在跨域 sandbox iframe）做成可反复复现的
 * 本地 fixture，配合 chrome-devtools --categoryExtensions 自主验证，无需用户登录态。
 *
 * 真实 HTML 可直接 curl（55KB、免登录、HTTP 200）：
 *   https://workbuddy-space-static.codebuddy.work/page/UpyyRYvDkGg3Lxi24OZ0RI/xLX-_ujQYk4H/index.html
 *
 * 用法：
 *   node tools/probe-workbuddy-fixture.mjs --fetch     # 下载真实 inner.html 到 tools/.fixture/
 *   node tools/probe-workbuddy-fixture.mjs --serve     # 起两个 server（9877 父页 / 9878 跨域 iframe）
 *
 * 父页带 sandbox 属性以匹配真实页面：
 *   <iframe src="http://localhost:9878/inner.html" sandbox="allow-scripts allow-same-origin ...">
 */
import { createServer } from 'node:http'
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const DIR = join(HERE, '.fixture')
const INNER_URL =
  'https://workbuddy-space-static.codebuddy.work/page/UpyyRYvDkGg3Lxi24OZ0RI/xLX-_ujQYk4H/index.html'
const INNER = join(DIR, 'inner.html')
const PARENT = join(DIR, 'index.html')

const PARENT_HTML = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>资料库</title></head>
<body>
<nav>资料库 新建 最近 我的资料 团队空间 设置 帮助</nav>
<iframe src="http://localhost:9878/inner.html" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms allow-modals allow-downloads" style="width:100%;height:800px;border:0"></iframe>
</body></html>`

const mode = process.argv[2]
mkdirSync(DIR, { recursive: true })

if (mode === '--fetch') {
  const res = await fetch(INNER_URL)
  const html = await res.text()
  writeFileSync(INNER, html)
  console.log(`fetched ${html.length} bytes -> ${INNER} (HTTP ${res.status})`)
} else if (mode === '--serve') {
  if (!existsSync(INNER)) {
    console.error('缺少 inner.html，请先跑 --fetch')
    process.exit(1)
  }
  writeFileSync(PARENT, PARENT_HTML)
  createServer((q, s) => {
    s.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
    s.end(readFileSync(PARENT))
  }).listen(9877, '127.0.0.1', () => console.log('parent  http://127.0.0.1:9877/'))
  createServer((q, s) => {
    s.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
    s.end(readFileSync(INNER))
  }).listen(9878, '127.0.0.1', () => console.log('iframe  http://localhost:9878/inner.html'))
} else {
  console.log('用法: node tools/probe-workbuddy-fixture.mjs --fetch | --serve')
}
