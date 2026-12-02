#!/usr/bin/env node
/**
 * 纯取证探针（**不修改任何产品代码**）：测量「落点口径」各候选的**落点一致率**。
 *
 * 与 `probe-gc-bound-calibration.mjs` 的区别：那个按「段��文本 → 原版 anchorPath」
 * 逐段配对（对重复文本会配错，且与真实比对口径不同）；
 * 这个改成**落点集合口径**：把两侧的落点路径做成集合，比较
 *   - 原版有、我方无（漏落点）
 *   - 我方有、原版无（多落点）
 *   - 共有（一致）
 * 这才是快照矩阵「落点」维度的实际判定方式（`tests/comparison/compare.ts:362`）。
 *
 * 候选口径（每一项 = 「flatNodes 构成」×「bound 上界」）：
 *   构成 F1: 文本节点 + stayOriginal 元素节点（原版 flatNodes 语义）
 *   构成 F2: 仅文本节点（= 本项目 `commonAncestor(Text[])` 的近似）
 *   上界 B1: `document.body`（本项目当前传的 `root`）
 *   上界 B2: `scope`（最近块级祖先 = 本项目 `findBlockScope()`）
 *   上界 B3: `null`（无上界）
 *
 * 黄金数据：`tests/comparison/results/snapshot/edge/P*.original.json` 的
 * `paragraphs[].anchorPath` = 译文 wrapper 的父节点 = 原版 `zp()` 第三参 `n`
 * = 原版 `commonAncestorContainer` = `GC()` 结果。
 *
 * ⚠️ 离线 jsdom 近似：无真实布局，`isBlock()` 退化为标签兜底 ⇒
 * 段落切分本身与真实浏览器有差异。数字用于**判断口径优劣与量级**，
 * **不能**当达标矩阵结论。
 *
 * 用法：node tools/probe-gc-placement-calibration.mjs
 */

import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { JSDOM } from 'jsdom'

import { scanParagraphs } from '../src/content/scanner.ts'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DEFAULT_CONFIG = join(
  ROOT,
  'recovery-v1.35.4-unpack',
  'original-1354',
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

const VARIANTS = [
  { id: 'F1+B1', flat: 'full', bound: 'body', label: '原版flatNodes + body' },
  { id: 'F1+B2', flat: 'full', bound: 'scope', label: '原版flatNodes + scope' },
  { id: 'F1+B3', flat: 'full', bound: 'null', label: '原版flatNodes + 无上界' },
  { id: 'F2+B1', flat: 'text', bound: 'body', label: '仅文本节点 + body' },
  { id: 'F2+B2', flat: 'text', bound: 'scope', label: '仅文本节点 + scope' },
  { id: 'F2+B3', flat: 'text', bound: 'null', label: '仅文本节点 + 无上界' },
]

const totals = {}
for (const variant of VARIANTS) {
  totals[variant.id] = { same: 0, onlyOriginal: 0, onlyOurs: 0 }
}

for (const page of ['P1', 'P2', 'P3', 'P4']) {
  for (const combo of ['C1', 'C2']) {
    let original
    try {
      original = JSON.parse(
        readFileSync(join(SNAPSHOT_DIR, `${page}-${combo}.original.json`), 'utf8'),
      )
    } catch {
      continue
    }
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

    // 原版落点集合（anchorPath 去重）
    const originalSet = new Set(
      (original.paragraphs ?? [])
        .map((item) => item.anchorPath)
        .filter((value) => typeof value === 'string' && value.length > 0),
    )

    for (const variant of VARIANTS) {
      const oursSet = new Set()
      for (const paragraph of paragraphs) {
        const flatNodes =
          variant.flat === 'full'
            ? paragraph.parts.map((part) => (part.type === 'element' ? part.element : part.node))
            : paragraph.parts.filter((part) => part.type === 'text').map((part) => part.node)
        const bound =
          variant.bound === 'body'
            ? dom.window.document.body
            : variant.bound === 'scope'
              ? paragraph.container
              : null
        const result = gc(flatNodes, bound, arr('atomicBlockSelectors'))
        if (result) oursSet.add(anchorPath(result))
      }
      let same = 0
      let onlyOriginal = 0
      let onlyOurs = 0
      for (const path of originalSet) {
        if (oursSet.has(path)) same += 1
        else onlyOriginal += 1
      }
      for (const path of oursSet) {
        if (!originalSet.has(path)) onlyOurs += 1
      }
      const bucket = totals[variant.id]
      bucket.same += same
      bucket.onlyOriginal += onlyOriginal
      bucket.onlyOurs += onlyOurs
    }
  }
}

console.log('=== 落点集合一致率（各口径，原版 anchorPath 为黄金）===')
console.log(
  '口径'.padEnd(26) +
    '共有'.padStart(6) +
    '原版独有'.padStart(10) +
    '我方独有'.padStart(10) +
    '一致率'.padStart(10),
)
for (const variant of VARIANTS) {
  const bucket = totals[variant.id]
  const total = bucket.same + bucket.onlyOriginal + bucket.onlyOurs
  const rate = total ? ((bucket.same / total) * 100).toFixed(1) : '—'
  console.log(
    variant.label.padEnd(20) +
      String(bucket.same).padStart(8) +
      String(bucket.onlyOriginal).padStart(12) +
      String(bucket.onlyOurs).padStart(12) +
      (rate + '%').padStart(12),
  )
}
console.log('\n⚠️ 离线 jsdom 近似，仅判断口径优劣与量级，不是达标矩阵结论')
