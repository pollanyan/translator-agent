#!/usr/bin/env node
/**
 * U-007 定案探针（第二十六轮，2026-11-08）。
 *
 * ⚠️ 本文件**第一版已废弃**：它用 Alt+W 触发原版整页翻译，但
 *   ① Alt+W 是开关，连按会反复切换；
 *   ② 无头模式下自动化按键不响应（见 tests/comparison/collect.ts 注释）；
 *   ③ 没配原版引擎 / 没清缓存 / 没重启扩展 / 没建上下文。
 * 结果曾给出「译文元素 0」的**假阴性**，差点误判 U-007 无冲突。
 *
 * 现在改为复用成熟的 `capture-original-network.mjs --page=u007 --offline`
 * 链路：同一个 `<table>` 里放三种 URL 形态 + 对照短词，一次翻译同时观测
 *  **① 请求体含不含该 URL**（第十八轮口径）
 *  **② 该行 DOM 有没有译文元素**（P2 快照口径）
 * 页面形态逐字复刻 P2.html 的
 *   `<span><span><a rel="mw:ExtLink" class="external free">URL</a></span></span>`
 *   `+ &nbsp; +` 编辑图片。
 *
 * 用法：NO_SANDBOX=1 node tools/probe-u007-dom.mjs [--engine=bing]
 * 输出：`tests/comparison/results/network/{original,ours}-<engine>-offline-u007.json`
 *
 * 定案结论（双侧 bing / offline）：
 * | 形态 | 原版请求体 | 原版 td 译文 | 我方（修复前） | 我方（修复后） |
 * |---|---|---|---|---|
 * | `<td>纯文本 URL</td>` | 无 | 0 | 无 / 0 | 无 / 0 |
 * | `<td><a>URL</a></td>` | 无 | 0 | 无 / 0 | 无 / 0 |
 * | `<td><a>URL</a>+&nbsp;+图片</td>` | **有** | **1** | 无 / 0 ❌ | **有 / 1** ✅ |
 * | `<td>JavaScript</td>` | 有 | 1 | 有 / 1 | 有 / 1 |
 */

import { spawnSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const engineArg = process.argv.slice(2).find((a) => a.startsWith('--engine='))
const engine = engineArg ? engineArg.split('=')[1] : 'bing'
const netDir = join(root, 'tests', 'comparison', 'results', 'network')
const baseArgs = [
  join(root, 'tools', 'capture-original-network.mjs'),
  '--offline',
  '--page=u007',
  '--paragraphs=12',
  `--engine=${engine}`,
]

const load = async (side) =>
  JSON.parse(
    await readFile(join(netDir, `${side}-${engine}-offline-u007.json`), 'utf8'),
  )

/**
 * ⚠️ 原版侧靠 Alt+W 触发，无头环境下**整轮都可能不响应**（实测本探针
 * 第一版、以及第二十六轮一次复跑都出现过 `innerTotal=0`）。
 * 若不校验结果有效性就直接比对，会输出「原版 no/0」的假不一致。
 * ⇒ 译文元素为 0 视为无效采集，最多重试 3 次。
 */
const collectSide = async (side) => {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    console.log(`\n[probe-u007] ===== ${side} 侧采集（第 ${attempt} 次） =====`)
    const result = spawnSync(process.execPath, [...baseArgs, `--side=${side}`], {
      cwd: root,
      stdio: 'inherit',
      env: { ...process.env, NO_SANDBOX: process.env.NO_SANDBOX ?? '1' },
    })
    if (result.status !== 0) {
      console.error(`[probe-u007] ${side} 侧采集失败（exit ${result.status}）`)
      process.exit(result.status ?? 1)
    }
    const data = await load(side)
    if ((data.probeDom?.innerTotal ?? 0) > 0) return data
    console.warn(
      `[probe-u007] ⚠️ ${side} 侧译文元素 0 —— 判定为未触发翻译，丢弃本次结果并重采`,
    )
  }
  throw new Error(`${side} 侧连续 3 次未触发翻译，无法定案`)
}

const original = await collectSide('original')
const ours = await collectSide('ours')

const cell = (data, key) => {
  const req = data.probeRequests?.[key]
  const row = data.probeDom?.rows?.find((r) => r.key === key)
  if (!req || !row) return null
  return {
    request: req.inRequestBodies,
    dom: row.tdInner > 0 || row.tdWrapper > 0,
    trInner: row.trInner,
  }
}

console.log(`\n[probe-u007] ===== 双观测面对比（engine=${engine}） =====`)
console.log('形态'.padEnd(20), '原版 请求体/DOM', '  ', '我方 请求体/DOM', '  ', '一致?')
const keys = Object.keys(original.probeRequests ?? {})
let allMatch = true
for (const key of keys) {
  const a = cell(original, key)
  const b = cell(ours, key)
  if (!a || !b) continue
  const same = a.request === b.request && a.dom === b.dom
  if (!same) allMatch = false
  const fmt = (x) => `${x.request ? 'YES' : 'no '}/${x.dom ? '1' : '0'}`
  console.log(key.padEnd(20), fmt(a).padEnd(16), '  ', fmt(b).padEnd(16), '  ', same ? '✅' : '❌')
}
console.log(
  `[probe-u007] 原版译文元素 ${original.probeDom?.innerTotal} / 我方 ${ours.probeDom?.innerTotal}`,
)
console.log(
  allMatch
    ? '[probe-u007] ✅ 四种形态的请求体与 DOM 行为完全对齐'
    : '[probe-u007] ❌ 仍有形态未对齐，见上表与 CHANGELOG.md 第二十六轮',
)
if (!allMatch) process.exitCode = 1
