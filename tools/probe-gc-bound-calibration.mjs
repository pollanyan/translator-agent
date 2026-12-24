#!/usr/bin/env node
/**
 * 纯取证探针（**不修改任何产品代码**）：用**原版真实落点**校准
 * `GC(flatNodes, bound, filterRule)` 的 `bound`（上界）口径。
 *
 * 背景（docs/process/ALIGNMENT-ORIGINAL.md F-039 / docs/delivery/DESIGN.md §17.4）：
 * - 原版译文落点 = `VGe()` 的 `commonAncestorContainer` = `GC(flatNodes, bound)`；
 * - `GC()` 的 `bound` = 段落切段时由 `S()` 写入的容器（**覆盖式**），
 *   不是全局扫描根（`entry.js:17522-17529`、`17540-17544`、`mK_2.js:11488-11508`）；
 * - 本项目 `scanner.ts` 给 `resolveCommonAncestorContainer()` 传的是全局 `root`
 *   ⇒ 与原版不符。方案 §2.2.1 的必答项：「`scope` 是否逐点等价」须用单测/数据验证。
 *
 * 本探针的黄金数据：
 * `tests/comparison/results/snapshot/edge/P*.original.json` 的 `paragraphs[].anchorPath`
 * = 译文 wrapper 的**父节点**路径（采集器 `tests/comparison/collect.ts:169`
 * `anchorPath(container)`，`container = anchor.parentElement`）
 * ⇒ **就是原版 `zp()` 第三参 `n`** = 原版 `commonAncestorContainer` = `GC()` 结果。
 *
 * 本探针对每个段落尝试多种 `bound` 候选口径，看哪一种能**逐段复现原版落点**：
 *   A) `document.body`（当前实现：本项目传的 `root`）
 *   B) `scope`（本项目 `findBlockScope()` 的返回值 = 最近块级祖先）
 *   C) `null`（无上界，链一路走到 document）
 *   D) `paragraph.container`（本项目当前落点，作为上界）
 *
 * 判定：候选口径算出的公共祖先，其 `anchorPath` 必须等于原版记录的 anchorPath。
 *
 * ⚠️ 离线 jsdom 近似：没有真实布局，`isBlock()` 的计算样式分支退化为标签兜标，
 * 因此「段落切分」本身与真实浏览器有差异 ⇒ 数字用于**判断量级与口径优劣**，
 * **不能**当达标矩阵结论。
 *
 * 用法：node tools/probe-gc-bound-calibration.mjs
 */

import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { JSDOM } from 'jsdom'

import { scanParagraphs } from '../src/content/scanner.ts'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DEFAULT_CONFIG = join(
  ROOT,
  'recovery-v1.36.5-unpack',
  'original-1365',
  'default_config.content.json',
)
const SNAPSHOT_DIR = join(ROOT, 'tests/comparison/results/snapshot/edge')

const cfg = JSON.parse(readFileSync(DEFAULT_CONFIG, 'utf8')).generalRule
const num = (key, fallback) => (typeof cfg[key] === 'number' ? cfg[key] : fallback)
const arr = (key) => (Array.isArray(cfg[key]) ? cfg[key] : [])

/** 原版 `GC()` 的逐句等价物（mK_2.js:11488-11508）。 */
function gc(nodes, bound, atomicBlockSelectors) {
  if (!nodes.length) return null
  const chains = nodes.map((node) => {
    const chain = new Set()
    let current = node.parentNode
    while (current) {
      chain.add(current)
      if (current === bound) break
      current = current.parentNode
    }
    return chain
  })
  for (const candidate of chains[0]) {
    if (candidate.nodeType !== 1 && candidate.nodeType !== 11) continue
    if (
      atomicBlockSelectors.length &&
      atomicBlockSelectors.some((selector) => {
        try {
          return candidate.matches(selector)
        } catch {
          return false
        }
      })
    ) {
      continue
    }
    if (chains.every((chain) => chain.has(candidate))) return candidate
  }
  return null
}

/** 采集器口径的路径（tests/comparison/collect.ts:113-132）。 */
function anchorPath(el) {
  const parts = []
  let cur = el
  while (cur && cur !== document.body && cur.nodeType === 1) {
    const parent = cur.parentElement
    let index = 0
    if (parent) {
      for (const child of parent.children) {
        if (
          child.nodeType === 1 &&
          child.matches &&
          (child.matches('.immersive-translate-target-wrapper') ||
            child.matches(
              '.immersive-translate-target-translation-block-wrapper, .immersive-translate-target-translation-inline-wrapper',
            ) ||
            child.matches('mt-x, mt-para'))
        ) {
          continue
        }
        index += 1
        if (child === cur) break
      }
    }
    parts.unshift(cur.tagName + (index ? ':nth-child(' + index + ')' : ''))
    cur = parent
  }
  return parts.join('>')
}

const results = []
for (const page of ['P1', 'P2', 'P3', 'P4']) {
  const combo = 'C1'
  const originalPath = join(SNAPSHOT_DIR, `${page}-${combo}.original.json`)
  let original
  try {
    original = JSON.parse(readFileSync(originalPath, 'utf8'))
  } catch {
    continue
  }
  // 原版真实落点（anchorPath）→ 该路径对应的元素
  const html = readFileSync(join(ROOT, 'tests/comparison/snapshots', `${page}.html`), 'utf8')
  const dom = new JSDOM(html, { pretendToBeVisual: true })
  globalThis.document = dom.window.document
  globalThis.Node = dom.window.Node
  globalThis.Element = dom.window.Element
  globalThis.HTMLElement = dom.window.HTMLElement
  globalThis.getComputedStyle = dom.window.getComputedStyle

  const { paragraphs } = scanParagraphs({
    root: dom.window.document.body,
    blockMinWordCount: num('blockMinWordCount', 4),
    blockMinTextCount: num('blockMinTextCount', 24),
    paragraphMinTextCount: num('paragraphMinTextCount', 2),
    paragraphMinWordCount: num('paragraphMinWordCount', 1),
    allBlockTags: arr('allBlockTags').length ? arr('allBlockTags') : ['P', 'DIV'],
    stayOriginalTags: [...arr('stayOriginalTags'), ...arr('additionalStayOriginalTags')],
    stayOriginalSelectors: [
      ...arr('stayOriginalSelectors'),
      ...arr('additionalStayOriginalSelectors'),
    ],
    atomicBlockSelectors: arr('atomicBlockSelectors'),
    extraInlineSelectors: arr('extraInlineSelectors'),
    extraBlockSelectors: arr('extraBlockSelectors'),
    additionalInlineSelectors: arr('additionalInlineSelectors'),
    excludeTags: arr('excludeTags'),
    inlineTags: arr('inlineTags'),
    paragraphFirstLetterFontSize: num('paragraphFirstLetterFontSize', 0),
  })

  // 原版落点集合（按 sourceText 匹配，anchorPath 是权威）
  const originalByText = new Map()
  for (const item of original.paragraphs ?? []) {
    const key = (item.sourceText ?? '').replace(/\s+/g, ' ').trim()
    if (!key) continue
    if (!originalByText.has(key)) originalByText.set(key, [])
    originalByText.get(key).push(item)
  }

  const stats = {
    'A:document.body': { hit: 0, miss: 0, samples: [] },
    'B:scope(块级祖先)': { hit: 0, miss: 0, samples: [] },
    'C:null(无上界)': { hit: 0, miss: 0, samples: [] },
    'D:当前container': { hit: 0, miss: 0, samples: [] },
  }

  for (const paragraph of paragraphs) {
    const key = (paragraph.text ?? '').replace(/\s+/g, ' ').trim()
    const candidates = originalByText.get(key)
    if (!candidates || candidates.length === 0) continue
    // 文本相同但有多个原版段落时，取第一个（形态歧义，见 F-045）
    const expected = candidates[0].anchorPath

    const flatNodes = paragraph.parts.map((part) =>
      part.type === 'element' ? part.element : part.node,
    )
    const scope = paragraph.container // 段落创建时的 scope 占位（见 scanner.ts:901）
    const bounds = {
      'A:document.body': dom.window.document.body,
      'B:scope(块级祖先)': scope,
      'C:null(无上界)': null,
      'D:当前container': paragraph.container,
    }
    for (const [label, bound] of Object.entries(bounds)) {
      const result = gc(flatNodes, bound, arr('atomicBlockSelectors'))
      const actual = result ? anchorPath(result) : '(null)'
      const bucket = stats[label]
      if (actual === expected) {
        bucket.hit += 1
      } else {
        bucket.miss += 1
        if (bucket.samples.length < 3) {
          bucket.samples.push(
            `${paragraph.text.slice(0, 32)} | 期望 ${expected.slice(-48)} | 实得 ${actual.slice(-48)}`,
          )
        }
      }
    }
  }

  console.log(
    `\n=== ${page}-${combo} （可匹配段落 ${Object.values(stats)[0].hit + Object.values(stats)[0].miss}）===`,
  )
  for (const [label, bucket] of Object.entries(stats)) {
    const total = bucket.hit + bucket.miss
    const rate = total ? ((bucket.hit / total) * 100).toFixed(1) : '—'
    console.log(`  ${label.padEnd(20)} 命中 ${bucket.hit}/${total} (${rate}%)`)
    for (const sample of bucket.samples) console.log(`      ${sample}`)
  }
  results.push({ page, stats })
}

console.log('\n=== 汇总（各口径命中率）===')
const labels = ['A:document.body', 'B:scope(块级祖先)', 'C:null(无上界)', 'D:当前container']
for (const label of labels) {
  let hit = 0
  let total = 0
  for (const entry of results) {
    hit += entry.stats[label].hit
    total += entry.stats[label].hit + entry.stats[label].miss
  }
  const rate = total ? ((hit / total) * 100).toFixed(1) : '—'
  console.log(`  ${label.padEnd(20)} ${hit}/${total} (${rate}%)`)
}
console.log('\n⚠️ 离线 jsdom 近似，仅判断口径优劣与量级，不是达标矩阵结论')
