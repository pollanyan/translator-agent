/**
 * 把 dist/ 打包成商店可上传的 ZIP（不含 .DS_Store、源码、测试、解包资产）。
 *
 * 用法：node scripts/release/package-extension.mjs --out dist-release/extension.zip
 * 纯 Node 实现，无外部 zip 工具依赖；CI 与本地共用。
 */

import {
  createWriteStream,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
} from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { deflateRawSync } from 'node:zlib'

const root = resolve(import.meta.dirname, '..', '..')
const distDir = join(root, 'dist')
const argIndex = process.argv.indexOf('--out')
const outArg = argIndex >= 0 ? process.argv[argIndex + 1] : undefined
if (!outArg) {
  console.error('用法：node scripts/release/package-extension.mjs --out <zip-path>')
  process.exit(1)
}
const outPath = resolve(root, outArg)
if (!existsSync(join(distDir, 'manifest.json'))) {
  console.error('[package] dist/manifest.json 不存在，请先 npm run build')
  process.exit(1)
}

const crcTable = new Uint32Array(256)
for (let n = 0; n < 256; n++) {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  crcTable[n] = c >>> 0
}
const crc32 = (buf) => {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function dosDateTime(date) {
  const year = Math.max(1980, date.getFullYear()) - 1980
  const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1)
  const dosDate = (year << 9) | ((date.getMonth() + 1) << 5) | date.getDate()
  return { dosTime, dosDate }
}

function walk(dir) {
  const out = []
  for (const name of readdirSync(dir).sort()) {
    if (name === '.DS_Store' || name.endsWith('.tmp') || name.endsWith('.bak')) continue
    const full = join(dir, name)
    const st = statSync(full)
    if (st.isDirectory()) out.push(...walk(full))
    else if (st.isFile()) out.push(full)
  }
  return out
}

const files = walk(distDir)
mkdirSync(dirname(outPath), { recursive: true })
const stream = createWriteStream(outPath)
const { dosTime, dosDate } = dosDateTime(new Date())
let offset = 0
const central = []

for (const full of files) {
  const name = relative(distDir, full).split('\\').join('/')
  const nameBuf = Buffer.from(name, 'utf8')
  const raw = readFileSync(full)
  const compressed = deflateRawSync(raw, { level: 9 })
  const crc = crc32(raw)
  const local = Buffer.alloc(30)
  local.writeUInt32LE(0x04034b50, 0)
  local.writeUInt16LE(20, 4)
  local.writeUInt16LE(0x0800, 6) // UTF-8 文件名
  local.writeUInt16LE(8, 8) // deflate
  local.writeUInt16LE(dosTime, 10)
  local.writeUInt16LE(dosDate, 12)
  local.writeUInt32LE(crc, 14)
  local.writeUInt32LE(compressed.length, 18)
  local.writeUInt32LE(raw.length, 22)
  local.writeUInt16LE(nameBuf.length, 26)
  local.writeUInt16LE(0, 28)
  if (!stream.write(Buffer.concat([local, nameBuf, compressed]))) {
    await new Promise((r) => stream.once('drain', r))
  }
  const header = Buffer.alloc(46)
  header.writeUInt32LE(0x02014b50, 0)
  header.writeUInt16LE(20, 4)
  header.writeUInt16LE(20, 6)
  header.writeUInt16LE(0x0800, 8)
  header.writeUInt16LE(8, 10)
  header.writeUInt16LE(dosTime, 12)
  header.writeUInt16LE(dosDate, 14)
  header.writeUInt32LE(crc, 16)
  header.writeUInt32LE(compressed.length, 20)
  header.writeUInt32LE(raw.length, 24)
  header.writeUInt16LE(nameBuf.length, 28)
  header.writeUInt16LE(0, 30)
  header.writeUInt16LE(0, 32)
  header.writeUInt16LE(0, 34)
  header.writeUInt16LE(0, 36)
  header.writeUInt32LE(0, 38)
  header.writeUInt32LE(offset, 42)
  central.push(Buffer.concat([header, nameBuf]))
  offset += local.length + nameBuf.length + compressed.length
}

const centralSize = central.reduce((sum, b) => sum + b.length, 0)
const end = Buffer.alloc(22)
end.writeUInt32LE(0x06054b50, 0)
end.writeUInt16LE(0, 4)
end.writeUInt16LE(0, 6)
end.writeUInt16LE(files.length, 8)
end.writeUInt16LE(files.length, 10)
end.writeUInt32LE(centralSize, 12)
end.writeUInt32LE(offset, 16)
end.writeUInt16LE(0, 20)
stream.end(Buffer.concat([...central, end]))
await new Promise((r, rej) => {
  stream.on('finish', r)
  stream.on('error', rej)
})
console.log(`[package] ${files.length} 个文件 → ${relative(root, outPath)}`)
