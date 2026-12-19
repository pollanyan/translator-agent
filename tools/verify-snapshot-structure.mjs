#!/usr/bin/env node
/**
 * 快照结果「结构可比性」校验（F-034 采集态波动的取证与防线）。
 *
 * 背景（2026-11-13）：原版插件在 Edge 仅译文×Bing 下会随机进入两种渲染态：
 *  - **可比态**：in-place 成功 → 正文标题元素保留 → P4 可见块 1110 / 标题 37；
 *  - **降级态**：大批量 classic replacement 把标题元素从 DOM 里摘掉 →
 *    可见块 1076~1078 / 标题 3~5、译文 wrapper 418~436。
 * 后者违反 DESIGN §8.1「两侧 DOM 不变」的前提：快照 HTML 逐字节相同，
 * 仅译文模式只应改文本、不应改内容块集合。把降级态与可比态放一起比对，
 * 会凭空产出 4 段「多译」（旧 F-034 / 旧「标题覆盖差异」定案即由此而来）。
 *
 * 本脚本**不参与达标判定**，不改归一化 / 比较器 / 阈值（F-029）：
 * 只检查落盘的**仅译文组（C3/C4）**是否满足「双侧可见块数一致」这一必要条件，
 * 不满足就报出应重采的组。双语组（C1/C2）两侧会各自插入译文 wrapper，
 * 内容块数天然不等（P4 实测我 1143 / 原 1110），不在本校验范围内。用法：
 *
 *   node tools/verify-snapshot-structure.mjs
 *
 * 退出码 0 = 全部可比；1 = 存在不可比样本（需按 DESIGN §8.1 重采后再跑报告）。
 */

import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const results = join(root, 'tests', 'comparison', 'results', 'snapshot')

const pages = ['P1', 'P2', 'P3', 'P4']
// 仅译文模式才会把译文写回原文本节点；双语模式两侧 wrapper 数量天然不同。
const combos = ['C3', 'C4']
const browsers = ['edge', 'chrome']

const read = (path) => JSON.parse(readFileSync(path, 'utf8'))
const headCount = (result) =>
  result.visible.filter((block) => /H[1-6]:nth-child/.test(block.path ?? '')).length

/**
 * ⚠️ 2026-12-06（F-271）：`tests/comparison/results/` 是**采集产物、不入库**
 * （`.gitignore` 忽略，SPEC §A.5）。而 `npm run check` 里包含本脚本 ⇒
 * **干净 clone 必然失败**（实测：删掉 results/ 后 check 报
 * 「已检查 0 组，结构不可比 16 组」）。
 *
 * ⇒ 与 `language-detect` 的 CLD golden 同策：**采集数据整体缺失时 skip**
 * （exit 0 并打印原因），部分缺失视为不一致（exit 1，那是采集中断，需要重采）。
 * 2026-12-19 修正：旧实现在 checked===0 时也 exit 0、且 missing>0 只打印“已忽略”，
 * 会让只采了 Chrome 8 组的残缺结果通过门禁（README 却声称 16 组）。
 */
if (!existsSync(results)) {
  console.log(
    `⏭️  跳过：${results} 不存在。\n` +
      '   `tests/comparison/results/` 是采集产物（不入库，SPEC §A.5）。\n' +
      '   需要跑 `npm run test:comparison` 重新采集后再验证。',
  )
  process.exit(0)
}

let invalid = 0
let checked = 0
let missing = 0

for (const browser of browsers) {
  for (const page of pages) {
    for (const combo of combos) {
      const oursPath = join(results, browser, `${page}-${combo}.ours.json`)
      const theirsPath = join(results, browser, `${page}-${combo}.original.json`)
      if (!existsSync(oursPath) || !existsSync(theirsPath)) {
        console.log(`⚠️  缺文件：${browser} ${page}-${combo}`)
        missing += 1
        continue
      }
      const ours = read(oursPath)
      const theirs = read(theirsPath)
      checked += 1
      const o = ours.visible.length
      const t = theirs.visible.length
      if (o !== t) {
        invalid += 1
        console.log(
          `❌ ${browser} ${page}-${combo} 结构不可比：可见块 我${o}/原${t}（差 ${o - t}）` +
            ` · 标题 我${headCount(ours)}/原${headCount(theirs)}` +
            ` · wrapper 我${ours.paragraphs.length}/原${theirs.paragraphs.length}` +
            ` ⇒ DESIGN §8.1 前提不成立，需重采`,
        )
      }
    }
  }
}

if (checked === 0) {
  console.log(
    `\n❌ 没有任何可比的采集组（缺 ${missing} 组）。` +
      'results/snapshot 目录已存在但为空/不完整，通常是采集中断 ⇒ 跑 `npm run test:comparison` 重采。',
  )
  process.exit(1)
}

console.log(
  `\n已检查 ${checked} 组${missing ? `（缺 ${missing} 组）` : ''}，` +
    `结构不可比 ${invalid} 组。${invalid || missing ? '需重采后再生成报告。' : '全部可比。'}`,
)
process.exit(invalid || missing ? 1 : 0)
