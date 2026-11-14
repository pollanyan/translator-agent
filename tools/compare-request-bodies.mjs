#!/usr/bin/env node
/**
 * 双侧请求体逐字符比对（D-026 / F-029 的定案工具）。
 *
 * 输入：`tools/capture-original-network.mjs --offline` 抓下的
 *   `tests/comparison/results/network/{original,ours}-<engine>-offline.json`。
 *
 * 为什么需要它：F-029 静态核对过原版 `t1()` / `Bre()` 与我们的实现逐条一致，
 * 但那只是**构造规则**一致，不等于**真实页面上发出的字符串**一致。
 * 逐字符比对才能回答「措辞差异是不是我们请求体里少的那一个空格」。
 *
 * 用法：
 *   node tools/compare-request-bodies.mjs --original=.../original-google-offline.json --ours=.../ours-google-offline.json
 *   node tools/compare-request-bodies.mjs --engine=google   # 用默认路径
 *
 * 输出：段落数、逐字符差异片段、去空白后相同的占比（F-029 的 75~82% 口径）。
 */

import { readFile } from 'node:fs/promises'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const netDir = join(root, 'tests', 'comparison', 'results', 'network')

function parseArgs(argv) {
  const args = { engine: 'google', original: '', ours: '', limit: 20 }
  for (const arg of argv) {
    const [key, value] = arg.replace(/^--/, '').split('=')
    if (key === 'engine') args.engine = value
    else if (key === 'original') args.original = value
    else if (key === 'ours') args.ours = value
    else if (key === 'limit') args.limit = Number(value) || 20
  }
  args.original ||= join(netDir, `original-${args.engine}-offline.json`)
  args.ours ||= join(netDir, `ours-${args.engine}-offline.json`)
  return args
}

/** 把一个请求体拆成「发给引擎的段落字符串」数组。 */
function parseSegments(body) {
  if (!body) return []
  if (body.includes('q=')) {
    const q = new URLSearchParams(body).getAll('q')
    if (q.length) return q
  }
  try {
    const parsed = JSON.parse(body)
    if (Array.isArray(parsed)) {
      // 浏览器 API：[[[...texts], sl, tl], "te_lib"]
      if (Array.isArray(parsed[0]) && Array.isArray(parsed[0][0])) {
        return parsed[0][0].filter((x) => typeof x === 'string')
      }
      // Bing：[{Text: "..."}, ...]
      if (parsed.every((x) => typeof x === 'string')) return parsed
      return parsed.map((x) => String(x?.Text ?? x?.text ?? x?.textContent ?? JSON.stringify(x)))
    }
    if (Array.isArray(parsed?.data?.[0])) {
      return parsed.data[0].filter((x) => typeof x === 'string')
    }
  } catch {
    // 表单 / 纯文本
  }
  return [body]
}

/** 只保留真正的翻译请求（排除配置、遥测、语言检测、连通性检查）。 */
const NON_TRANSLATION =
  /analytics|collect|lang-detect|predict|connectivity_check|config\.immersivetranslate|api2\.immersivetranslate|ai\.immersivetranslate|s\.immersivetranslate|campaign-info/i

function translationCalls(file) {
  const calls = [...(file.swCalls ?? []), ...(file.pageCalls ?? [])]
  return calls.filter(
    (c) =>
      /translate|microsofttranslator/i.test(c.url ?? '') &&
      c.body &&
      !NON_TRANSLATION.test(c.url ?? ''),
  )
}

function flatten(file) {
  const out = []
  for (const call of translationCalls(file)) {
    for (const segment of parseSegments(call.body)) out.push({ url: call.url, segment })
  }
  return out
}

/** 去掉所有空白（F-029 的「是否同义」粗判）。 */
const squash = (s) => s.replace(/\s+/g, '')

/** 找第一个不同字符，返回带上下文的片段。 */
function firstDiff(a, b) {
  let i = 0
  while (i < a.length && i < b.length && a[i] === b[i]) i += 1
  const from = Math.max(0, i - 32)
  return {
    at: i,
    a: a.slice(from, i + 32).replace(/\n/g, '\\n'),
    b: b.slice(from, i + 32).replace(/\n/g, '\\n'),
    prefix: ' '.repeat(Math.min(32, i - from)),
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const load = async (p) => JSON.parse(await readFile(p, 'utf8'))
  let original, ours
  try {
    ;[original, ours] = await Promise.all([load(args.original), load(args.ours)])
  } catch (error) {
    console.error(`读取失败：${String(error)}`)
    console.error(
      '先跑：node tools/capture-original-network.mjs --side=original --offline --engine=google',
    )
    console.error(
      '     node tools/capture-original-network.mjs --side=ours --offline --engine=google',
    )
    process.exitCode = 1
    return
  }

  const a = flatten(original)
  const b = flatten(ours)
  console.log(`原版请求 ${translationCalls(original).length} 条 / 段落 ${a.length}`)
  console.log(`我方请求 ${translationCalls(ours).length} 条 / 段落 ${b.length}`)
  console.log(
    `页面：${original.extensionPath ?? '(未记录)'} vs ${ours.extensionPath ?? '(未记录)'}`,
  )
  console.log('')

  // 按「去空白后完全相同」配对：先建哈希桶，再按出现顺序消耗，
  // 避免两侧批次顺序不同导致整体错位（与 compare.ts 的回退对齐同理）。
  const buckets = new Map()
  for (const item of b) {
    const key = squash(item.segment)
    const list = buckets.get(key) ?? []
    list.push(item)
    buckets.set(key, list)
  }
  const used = new Set()
  const pairs = []
  const unmatchedA = []
  for (const item of a) {
    const key = squash(item.segment)
    const pool = buckets.get(key) ?? []
    const hit = pool.find((x) => !used.has(x))
    if (hit) {
      used.add(hit)
      pairs.push([item, hit])
    } else {
      unmatchedA.push(item)
    }
  }
  const unmatchedB = b.filter((x) => !used.has(x))

  const exact = pairs.filter(([x, y]) => x.segment === y.segment).length
  const whitespaceOnly = pairs.filter(
    ([x, y]) => x.segment !== y.segment && squash(x.segment) === squash(y.segment),
  ).length
  const real = pairs.length - exact - whitespaceOnly

  console.log('=== 配对结果 ===')
  console.log(`  逐字符相同：${exact}`)
  console.log(`  仅空白差异：${whitespaceOnly}`)
  console.log(`  真实内容差异：${real}`)
  console.log(`  原版多出段落：${unmatchedA.length}`)
  console.log(`  我方多出段落：${unmatchedB.length}`)
  const differing = pairs.length - exact
  console.log(
    `  仅空白占比：${differing > 0 ? ((whitespaceOnly / differing) * 100).toFixed(1) : '0.0'}% （F-029 口径）`,
  )
  console.log('')

  console.log('=== 逐字符差异明细（前 N 条） ===')
  let shown = 0
  for (const [x, y] of pairs) {
    if (x.segment === y.segment || shown >= args.limit) continue
    const d = firstDiff(x.segment, y.segment)
    const kind = squash(x.segment) === squash(y.segment) ? '空白' : '内容'
    console.log(`[${kind}] @${d.at}`)
    console.log(`  原版: ${d.a}`)
    console.log(`  我方: ${d.b}`)
    console.log(`         ${d.prefix}^`)
    shown += 1
  }
  if (shown === 0) console.log('  （配对段落逐字符一致）')

  if (unmatchedA.length) {
    console.log('\n=== 原版多出的段落（前 8 条） ===')
    for (const item of unmatchedA.slice(0, 8)) console.log('  ', item.segment.slice(0, 160))
  }
  if (unmatchedB.length) {
    console.log('\n=== 我方多出的段落（前 8 条） ===')
    for (const item of unmatchedB.slice(0, 8)) console.log('  ', item.segment.slice(0, 160))
  }
}

await main()
