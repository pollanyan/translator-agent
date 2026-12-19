#!/usr/bin/env node
/**
 * 纯取证探针（**不修改任何产品代码**）：量化「把译文落点从
 * `commonAncestor(Text[])` 换成原版 `GC(flatNodes)` 口径」会影响多少段落。
 *
 * 依据（v1.34.4 原版逐行走读，见 docs/process/ALIGNMENT-ORIGINAL.md F-039）：
 * - `zp()` 第三参 `n` 是译文 wrapper 的插入父节点，渲染链传的是段落的
 *   `commonAncestorContainer`（`entry.js:22901-22962`、`23441-23444`）；
 * - `commonAncestorContainer = GC(flatNodes, bound, filterRule)`
 *   （`entry.js:17540-17544`、`17569`）；
 * - `GC()` 对 flatNodes 不做 TEXT_NODE 过滤（`mK_2.js:11488-11508`）；
 * - flatNodes 同时含文本节点（`x(D)`，`entry.js:17321`）与
 *   stayOriginal 元素节点（`x(G)`，`entry.js:17289-17294`）。
 *
 * 本项目 `src/content/scanner.ts` 的 `paragraph.container` 只用文本节点算，
 * 而 `paragraph.commonAncestorContainer` 已按 GC 口径算好（只用于稳定窗口）。
 * 本探针按原版语义，从 `paragraph.parts`（文本 + 元素部件）重算公共祖先，
 * 统计与当前落点不同的段落数 ⇒ 给「要不要接线」的方案提供硬数据。
 *
 * ⚠️ 这是**离线 jsdom 近似**：没有真实布局，`isBlock()` 的计算样式分支会
 * 退化为标签兜底，因此段落数与浏览器实采不完全一致。数字只用于判断
 * 「改动面是 1 条还是成百上千条」，**不能**当作达标矩阵结论。
 *
 * 用法：node tools/probe-gc-placement-impact.mjs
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
const cfg = JSON.parse(readFileSync(DEFAULT_CONFIG, 'utf8')).generalRule
const num = (key, fallback) => (typeof cfg[key] === 'number' ? cfg[key] : fallback)
const arr = (key) => (Array.isArray(cfg[key]) ? cfg[key] : [])

/** 原版 `GC()` 的逐句等价物（mK_2.js:11488-11508）。 */
function gc(nodes, bound) {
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
    if (chains.every((chain) => chain.has(candidate))) return candidate
  }
  return null
}

let total = 0
let totalDiff = 0
for (const page of ['P1', 'P2', 'P3', 'P4']) {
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

  let withElement = 0
  let diff = 0
  const samples = []
  for (const paragraph of paragraphs) {
    if (paragraph.parts.some((part) => part.type === 'element')) withElement++
    const nodes = paragraph.parts.map((part) =>
      part.type === 'element' ? part.element : part.node,
    )
    const original = gc(nodes, dom.window.document.body)
    if (original && original !== paragraph.container) {
      diff++
      if (samples.length < 3) {
        samples.push(
          `${paragraph.text.slice(0, 40)} | ${paragraph.container.tagName} -> ${original.tagName}`,
        )
      }
    }
  }
  total += paragraphs.length
  totalDiff += diff
  console.log(
    `${page}: 段落 ${paragraphs.length} · 含 stayOriginal 元素 ${withElement} · 落点口径不同 ${diff}`,
  )
  for (const sample of samples) console.log(`    ${sample}`)
}
console.log(`\n合计 ${total} 段，改用原版 GC 口径会改变 ${totalDiff} 段落点`)
console.log('⚠️ 离线 jsdom 近似，仅判断改动量级，不是达标矩阵结论（详见文件头说明）')
