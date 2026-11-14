/**
 * 分批组成对账（取证工具，**不参与达标判定**）。
 *
 * 背景（2026-11-09 第三十三轮）：原版 v1.34.4 的
 * `t2()` @2337309 按 `bO()`/`YQe()` 视口观察器回调时机逐段 push 进
 * `paragraphQueue`，`a2()` @2338141 每次 flush 直接按队列顺序发一批；
 * 本项目此前在 `flush()` 里 `round.sort((a,b)=>a.id-b.id)` 强制 DOM 顺序，
 * 导致同样 36 段被切成分批不同的请求（原版 20/6/10，我方 26/1/8），
 * 引擎看到的上下文不同 ⇒ 措辞差异的上游可控因素。
 *
 * 本脚本只回答一个问题：**两侧的请求分批是否一致 / 是否收敛**。
 * 它不改比较器、不判阈值、不写报告、不替代真浏览器同口径复采。
 *
 * 用法：
 *   node tools/verify-batch-parity.mjs
 *   node tools/verify-batch-parity.mjs --ours=/tmp/after.json --original=<path>
 */
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const defaults = {
  original: join(root, 'tests/comparison/results/network/original-bing-offline.json'),
  ours: join(root, 'tests/comparison/results/network/ours-bing-offline.json'),
}

const args = { ...defaults }
for (const arg of process.argv.slice(2)) {
  const [key, value] = arg.replace(/^--/, '').split('=')
  if (key === 'original' || key === 'ours') args[key] = resolve(value)
}

/** 与 compare.ts::normalize 同口径（只用于集合匹配，不用于达标判定）。 */
function normalize(text) {
  return String(text)
    .normalize('NFKC')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(
      /[，。？！：；]/g,
      (c) => ({ '，': ',', '。': '.', '？': '?', '！': '!', '：': ':', '；': ';' })[c] ?? c,
    )
}
function squash(text) {
  return normalize(text).replace(/\s+/g, '')
}

/** 抽出真正的翻译请求体（跳过探针请求与非 JSON body）。 */
function batchesOf(file) {
  const data = JSON.parse(readFileSync(file, 'utf8'))
  const calls = data.swCalls ?? []
  const out = []
  let firstRealAt = null
  for (const call of calls) {
    if (call.method !== 'POST' || !call.body) continue
    let body
    try {
      body = JSON.parse(call.body)
    } catch {
      continue
    }
    if (!Array.isArray(body) || body.length === 0) continue
    if (body.length === 1 && body[0] === 'request-body probe') {
      firstRealAt = call.t ?? null
      continue
    }
    out.push({
      at: call.t ?? null,
      texts: body.map((x) => String(x)),
      chars: body.reduce((sum, x) => sum + String(x).length, 0),
    })
  }
  return { batches: out, firstRealAt }
}

function jaccard(a, b) {
  const sa = new Set(a)
  const sb = new Set(b)
  if (sa.size === 0 && sb.size === 0) return 1
  let inter = 0
  for (const x of sa) if (sb.has(x)) inter += 1
  return inter / (sa.size + sb.size - inter)
}

const original = batchesOf(args.original)
const ours = batchesOf(args.ours)

function show(label, side) {
  console.log(`\n${label}（${args[label === '原版' ? 'original' : 'ours']}）`)
  console.log(
    `  首个真实请求时间差：${side.firstRealAt === null ? 'n/a' : '基准 t=' + side.firstRealAt}`,
  )
  side.batches.forEach((batch, i) => {
    console.log(
      `  批${i + 1}: ${String(batch.texts.length).padStart(2)} 段 / ${String(batch.chars).padStart(4)} 字符` +
        ` · 首=${normalize(batch.texts[0]).slice(0, 42)}` +
        ` · 末=${normalize(batch.texts.at(-1)).slice(0, 42)}`,
    )
  })
  console.log(`  合计 ${side.batches.reduce((n, b) => n + b.texts.length, 0)} 段`)
}
show('原版', original)
show('我方', ours)

const allO = original.batches.flatMap((b) => b.texts.map(squash))
const allU = ours.batches.flatMap((b) => b.texts.map(squash))
console.log(
  `\n段落全集覆盖率：原版 ${allO.length} 段 / 我方 ${allU.length} 段` +
    ` · Jaccard ${(jaccard(allO, allU) * 100).toFixed(1)}%`,
)

const pairs = Math.min(original.batches.length, ours.batches.length)
console.log(`\n逐批对齐（按批序，仅取证）：`)
let weighted = 0
let total = 0
for (let i = 0; i < pairs; i += 1) {
  const a = original.batches[i].texts.map(squash)
  const b = ours.batches[i].texts.map(squash)
  const score = jaccard(a, b)
  weighted += score * a.length
  total += a.length
  console.log(
    `  批${i + 1}: 原 ${a.length} 段 / 我 ${b.length} 段 · Jaccard ${(score * 100).toFixed(1)}%`,
  )
}
if (original.batches.length !== ours.batches.length) {
  console.log(`  ⚠️ 批次数不同：原版 ${original.batches.length} / 我方 ${ours.batches.length}`)
}
console.log(`\n加权分批相似度：${total ? ((weighted / total) * 100).toFixed(1) : '0.0'}%`)
console.log('⚠️ 本脚本只报分批相似度，**不代表翻译达标 / 措辞已改善**；')
console.log('   措辞必须靠真浏览器同口径复采（P4-C2/C4 等）验证。')
