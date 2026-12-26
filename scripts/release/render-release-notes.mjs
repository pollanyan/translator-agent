/**
 * 渲染 GitHub Release 正文：把 `.github/release-notes.md` 模板里的
 * `{{VERSION}}` 替换为 `package.json` 的版本号，写出到 `--out` 指定路径。
 *
 * 用法：
 *   node scripts/release/render-release-notes.mjs --out dist-release/RELEASE_NOTES.md
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const args = process.argv.slice(2)
const outIndex = args.indexOf('--out')
const outPath = outIndex >= 0 ? args[outIndex + 1] : 'dist-release/RELEASE_NOTES.md'
if (!outPath) {
  console.error('[release-notes] 缺少 --out 的路径')
  process.exit(1)
}

const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const template = readFileSync(join(root, '.github', 'release-notes.md'), 'utf8')
const content = template.replaceAll('{{VERSION}}', String(pkg.version))

const target = join(process.cwd(), outPath)
mkdirSync(dirname(target), { recursive: true })
writeFileSync(target, content)
console.log(
  `[release-notes] 已写入 ${outPath}（v${pkg.version}，${content.length} 字符，${content.split('\n').length} 行）`,
)
