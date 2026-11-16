#!/usr/bin/env node
/**
 * D-025 形态判据公式验证工具（F-045 · 2026-11-16）。
 *
 * ## 定案公式
 *
 * ```
 * e.text = 原版发送文本中：
 *   ✅ 保留 `<cN>` / `</cN>` 变量占位符（计入字符数）
 *   ❌ 去掉所有其它标签（普通元素已被 Xd(_N()) 折叠为纯文本）
 *
 * inline = (e.text.split(" ").length <= 4)
 *        && (e.text.length <= 24)
 *        && (e.text.split("\n").length < 2)
 * ```
 *
 * 依据：`t1()` 的部件拼接（`entry.js:17995-18018`）——
 * 变量部件 `f += v.text.trim()`（`Rce()` 占位符串，计入），
 * 文本部件 `f += v.text`（已折叠为纯文本，标签不计入）。
 *
 * ## 实测（2026-11-16）
 *
 * | 页面 | 保留 `<cN>` 模型 | 去掉 `<cN>` 模型 |
 * |---|---|---|
 * | P1-C2 | 96/97 | 95/97 |
 * | P2-C1 | **76/76（100%）** | 75/76 |
 *
 * 唯一失败 `3.1.1. Numbers¶` 是同 `sourceText` 两形态的配对歧义
 * （抓包里同时有 33 字符与 14 字符两份，快照只记一份 kind）。
 *
 * ## 用法
 *
 * ```bash
 * node tools/verify-d025-shape-formula.mjs
 * node tools/verify-d025-shape-formula.mjs --page=P2 --combo=C1
 * ```
 *
 * ⚠️ 依赖抓包产物（`tests/comparison/results/network/`）与快照结果
 * （`tests/comparison/results/snapshot/edge/`）。抓包需加 `--scroll=N`
 * 才能覆盖首屏之外的段落。
 */

import { readFileSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const args = Object.fromEntries(
  process.argv
    .slice(2)
    .filter((a) => a.startsWith('--'))
    .map((a) => {
      const [k, v = 'true'] = a.slice(2).split('=')
      return [k, v]
    }),
)
const pages = args.page ? [args.page] : ['P1', 'P2']
const combos = args.combo ? [args.combo] : ['C1', 'C2']

const BLOCK_MIN_WORD_COUNT = 4
const BLOCK_MIN_TEXT_COUNT = 24

/** 模型 A：保留 `<cN>` / `</cN>`，去掉其它标签。 */
export function modelA(sentText) {
  return sentText.replace(/<(?!\/?c\d+>)[^>]+>/g, '').trim()
}

/** 模型 B（对照，已被证伪）：去掉所有 `<cN>` 标签。 */
export function modelB(sentText) {
  return sentText.replace(/<\/?c\d+>/g, '').trim()
}

/** 原版三条件（`entry.js:18090-18096`）。 */
export function inlineByText(text) {
  const words = text.split(' ').length
  const lines = text.split('\n').length
  return words <= BLOCK_MIN_WORD_COUNT && text.length <= BLOCK_MIN_TEXT_COUNT && lines < 2
}

/** 从抓包结果里取原版发给 Bing 的文本项。 */
function sentTexts(capture) {
  const out = []
  for (const call of capture.swCalls ?? []) {
    if (!String(call.url ?? '').includes('edge.microsoft.com/translate')) continue
    if (typeof call.body !== 'string') continue
    let obj
    try {
      obj = JSON.parse(call.body)
    } catch {
      continue
    }
    if (!Array.isArray(obj)) continue
    for (const item of obj) if (typeof item === 'string') out.push(item)
  }
  return out
}

/** 快照里 `sourceText` → `kind` 的映射（原版侧）。 */
function kinds(snapshot) {
  return new Map(snapshot.paragraphs.map((p) => [p.sourceText, p.kind]))
}

let totalA = 0
let totalB = 0
let total = 0

for (const page of pages) {
  for (const combo of combos) {
    const capturePath = join(
      root,
      'tests',
      'comparison',
      'results',
      'network',
      `original-bing-offline-${page.toLowerCase()}snapshot.json`,
    )
    const snapshotPath = join(
      root,
      'tests',
      'comparison',
      'results',
      'snapshot',
      'edge',
      `${page}-${combo}.original.json`,
    )
    let capture
    let snapshot
    try {
      capture = JSON.parse(readFileSync(capturePath, 'utf8'))
      snapshot = JSON.parse(readFileSync(snapshotPath, 'utf8'))
    } catch (error) {
      console.log(`${page}-${combo}: 跳过（${error.message}）`)
      continue
    }

    const kindMap = kinds(snapshot)
    const texts = sentTexts(capture)
    const results = { a: [0, 0], b: [0, 0] }
    const failures = []

    for (const sent of texts) {
      // 用「去掉所有 <cN> 标签后的文本」作为配对 key
      const key = sent.replace(/<\/?c\d+>/g, '').trim()
      const kind = kindMap.get(key)
      if (!kind) continue
      total++

      const a = modelA(sent)
      const b = modelB(sent)
      const predA = inlineByText(a) ? 'inline' : 'block'
      const predB = inlineByText(b) ? 'inline' : 'block'
      if (predA === kind) {
        results.a[0]++
        totalA++
      } else {
        results.a[1]++
        failures.push({
          key: key.slice(0, 48),
          kind,
          predA,
          lenA: a.length,
          sent: sent.slice(0, 70),
        })
      }
      if (predB === kind) {
        results.b[0]++
        totalB++
      } else {
        results.b[1]++
      }
    }

    console.log(
      `${page}-${combo}: 模型A ${results.a[0]}/${results.a[0] + results.a[1]} | 模型B ${results.b[0]}/${results.b[0] + results.b[1]}`,
    )
    for (const f of failures.slice(0, 5)) console.log('    ', JSON.stringify(f))
  }
}

console.log(`\n合计：模型A ${totalA}/${total} | 模型B ${totalB}/${total}`)
console.log('⚠️ 配对歧义：同一 sourceText 可能有两份形态不同的请求项（快照只记一份 kind）。')
