#!/usr/bin/env node
/**
 * 比较**两次采集**的指标（不限哪一侧）。
 *
 * 用途：量出「同一侧两次跑的差异」—— 即指标的**噪声下限**。
 * 对比测试的阈值（如措辞 ≤ 10%）只有在超过这个下限时才有意义。
 *
 * 用法：
 *   node tools/compare-runs.mjs a.json b.json [--mode=dual|translation]
 */

import { readFileSync } from 'node:fs'
import { compare, toSideParagraphs } from '../tests/comparison/compare.ts'

const args = process.argv.slice(2)
const files = args.filter((a) => !a.startsWith('--'))
const modeArg = args.find((a) => a.startsWith('--mode='))
const mode = modeArg ? modeArg.split('=')[1] : 'dual'

const load = (path) => JSON.parse(readFileSync(path, 'utf8'))
const a = load(files[0])
const b = load(files[1])

// 仅译文模式下，源文本取自同页同引擎的双语采集结果；这里用「序号」回退
const sourceLookup = new Map()
for (const block of a.visible ?? []) sourceLookup.set(`#${block.index}`, block.text)

const left = toSideParagraphs(a, mode === 'translation' ? sourceLookup : undefined)
const right = toSideParagraphs(b, mode === 'translation' ? sourceLookup : undefined)
const m = compare(left, right, mode)

const pct = (n, d) => (d ? `${((n / d) * 100).toFixed(1)}%` : '-')
console.log(
  JSON.stringify(
    {
      files,
      mode,
      matched: m.matched,
      oursTotal: m.ourTotal,
      theirTotal: m.theirTotal,
      miss: `${m.missed.length}/${m.theirTotal} ${pct(m.missed.length, m.theirTotal)}`,
      extra: `${m.extra.length}/${m.ourTotal} ${pct(m.extra.length, m.ourTotal)}`,
      placement: `${m.placement.length}/${m.matched} ${pct(m.placement.length, m.matched)}`,
      echo: `${m.echo.length}/${m.ourTotal} ${pct(m.echo.length, m.ourTotal)}`,
      wording: `${m.wording.length}/${m.matched} ${pct(m.wording.length, m.matched)}`,
    },
    null,
    1,
  ),
)
