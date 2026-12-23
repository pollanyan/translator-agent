/**
 * 把 PRIVACY.md 渲染成 GitHub Pages 可直接展示的 index.html。
 * 只处理本文件实际用到的 Markdown 语法（标题 / 段落 / 粗体 / 链接 / 列表），
 * 无第三方依赖，保证隐私政策在商店审核链接中可读（Pages workflow 不做 Jekyll 渲染）。
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = process.cwd()
const md = readFileSync(join(root, 'PRIVACY.md'), 'utf8')
const escape = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const inline = (s) =>
  escape(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2">$1</a>')

const html = []
for (const rawLine of md.split(/\r?\n/)) {
  const line = rawLine.trim()
  if (!line) continue
  const h = /^(#{1,4})\s+(.+)$/.exec(line)
  if (h) {
    html.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`)
  } else if (line.startsWith('- ')) {
    if (html.at(-1) !== '<ul>') html.push('<ul>')
    html.push(`<li>${inline(line.slice(2))}</li>`)
  } else {
    if (html.at(-1) === '<ul>') html.push('</ul>')
    html.push(`<p>${inline(line)}</p>`)
  }
}
if (html.at(-1) === '<ul>') html.push('</ul>')

const title = /^#\s+(.+)$/m.exec(md)?.[1] ?? 'Privacy Policy'
const page = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escape(title)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 760px; margin: 40px auto; padding: 0 20px; line-height: 1.65; color: #1f2328; }
    h1 { font-size: 1.8rem; }
    h2 { font-size: 1.25rem; margin-top: 2rem; }
    a { color: #0969da; }
    ul { padding-left: 1.4rem; }
  </style>
</head>
<body>
${html.join('\n')}
</body>
</html>
`
mkdirSync(join(root, '_site'), { recursive: true })
writeFileSync(join(root, '_site', 'index.html'), page, 'utf8')
console.log('[privacy] 已生成 _site/index.html')
