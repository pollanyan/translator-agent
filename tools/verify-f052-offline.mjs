/**
 * F-052 离线取证：按行分片接线后，请求体 item 数 / 行文本与原版一致。
 *
 * 不启浏览器 —— 直接读本地抓包，跑 splitSentenceParts()，逐条比对：
 * - 原版 `original-google-offline.json`：该段 3 个独立 item（无 `\n`）；
 * - 我方旧抓包 `ours-google-offline.json`：1 个 item（3 行用 `\n` 连着）。
 * ⇒ 接线后我方应拆成 3 个 item，逐行文本与原版逐字相同。
 *
 * 用法：node tools/verify-f052-offline.mjs
 */

import { readFileSync } from 'node:fs'
import { splitSentenceParts } from '../src/shared/batching.ts'

const DIR = new URL('../tests/comparison/results/network/', import.meta.url)
const NEEDLE = 'Many of the examples in this manual'
const LINE2 = 'prompt, include comments'
const LINE3 = 'extend to the end of the physical line'

function readEngine(side) {
  return JSON.parse(readFileSync(new URL(`${side}-google-offline.json`, DIR), 'utf8'))
}

/** 从抓包里找出含目标文本的翻译请求的**全部 item**。 */
function findItemArray(capture) {
  for (const call of capture.swCalls ?? []) {
    if (!call.body || !String(call.url).includes('translate')) continue
    let body
    try {
      body = JSON.parse(call.body)
    } catch {
      continue
    }
    const items = Array.isArray(body[0]) ? body[0][0] : body
    if (Array.isArray(items) && items.some((it) => String(it).includes(NEEDLE))) return items
  }
  return []
}

function plain(s) {
  return String(s)
    .replace(/<[^>]*>/g, '')
    .trim()
}

const originalItems = findItemArray(readEngine('original'))
const oursItems = findItemArray(readEngine('ours'))

// 原版：目标段的 3 行是相邻 item
const oStart = originalItems.findIndex((it) => String(it).includes(NEEDLE))
const originalLines = originalItems.slice(oStart, oStart + 3).map(plain)
const originalOk =
  originalLines.length === 3 &&
  originalLines[1].includes(LINE2) &&
  originalLines[2].includes(LINE3) &&
  originalLines.every((line) => !line.includes('\n'))

// 我方旧抓包：1 个 item，3 行用 `\n` 连着
const oursJoined = oursItems.find((it) => String(it).includes(NEEDLE))
const oursNew = splitSentenceParts([{ text: String(oursJoined) }], 1800).map((part) =>
  plain(part.text),
)

console.log('原版目标段行数:', originalLines.length, '(期望 3)')
console.log('我方接线后分片数:', oursNew.length, '(期望 3)')
let ok = originalOk && oursNew.length === 3
for (let i = 0; i < Math.min(originalLines.length, oursNew.length); i += 1) {
  const match = originalLines[i] === oursNew[i]
  console.log(
    `  行 ${i}: ${match ? '✅' : '❌'} 原版(${originalLines[i].length}字) ${originalLines[i].slice(0, 45)}…`,
  )
  if (!match) {
    console.log(`    我方(${oursNew[i].length}字) ${oursNew[i].slice(0, 45)}…`)
    ok = false
  }
}

// 硬判据：发给引擎的每个分片都不含换行
const parts = splitSentenceParts([{ text: String(oursJoined) }], 1800)
if (parts.some((part) => part.text.includes('\n'))) {
  console.log('❌ 分片文本仍含换行')
  ok = false
}

console.log(ok ? '\n✅ F-052 离线取证通过（逐行文本与原版逐字相同）' : '\n❌ F-052 离线取证失败')
process.exitCode = ok ? 0 : 1
