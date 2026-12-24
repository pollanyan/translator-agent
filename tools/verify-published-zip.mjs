#!/usr/bin/env node
/**
 * 校验发布包与本地 dist/ 的 JS/manifest 完全一致（防止发布时夹带构建差异）。
 * 用法：node tools/verify-published-zip.mjs <path/to/extension.zip>
 *
 * 注意：只比对这些关键产物，且**要求全部命中**（缺文件视为失败，避免假阳性）。
 */
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const zipPath = process.argv[2]
if (!zipPath) {
  console.error('用法：node tools/verify-published-zip.mjs <extension.zip>')
  process.exit(1)
}
const shell = (cmd, args) =>
  execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })
const sha = (buf) => createHash('sha256').update(buf).digest('hex').slice(0, 16)

const KEYS = [
  'manifest.json',
  'background.js',
  'content.js',
  'popup.js',
  'options.js',
  'options-modern-shell.js',
]

// 用 Python zipfile 读取（无外部 zip 依赖）
const py = `
import zipfile,sys,json,base64
z=zipfile.ZipFile(sys.argv[1])
keys=${JSON.stringify(KEYS)}
print(json.dumps({k:base64.b64encode(z.read(k)).decode() for k in keys if k in z.namelist()}))
`
const packed = JSON.parse(shell('python3', ['-c', py, zipPath]))
let bad = 0
for (const name of KEYS) {
  const b64 = packed[name]
  if (!b64) {
    bad++
    console.log(`❌ ${name}: zip 中缺少该文件`)
    continue
  }
  const local = readFileSync(join(root, 'dist', name))
  const remote = Buffer.from(b64, 'base64')
  const ok = local.equals(remote)
  if (!ok) bad++
  console.log(`${ok ? '✅' : '❌'} ${name}: local=${sha(local)} zip=${sha(remote)}`)
}
console.log(bad ? `[verify] ${bad} 个文件不一致` : '[verify] 发布包与本地 dist 完全一致')
process.exit(bad ? 1 : 0)
